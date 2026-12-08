"""
Collaborative model: item-item collaborative filtering on implicit + explicit feedback,
plus community "top choices" built only from real users' activity.

Input DataFrame columns: user_id, product_id, type, value
  type: 'like' | 'purchase' | 'view' | 'rating'   (value = 1-5 for ratings, else NULL)
"""
import numpy as np
import pandas as pd
from scipy import sparse

TYPE_WEIGHTS = {"purchase": 3.0, "like": 2.0, "view": 0.5}
RATING_WEIGHTS = {3: 1.0, 4: 2.0, 5: 3.0}   # ratings 1-2 = negative: no affinity, hidden for that user
SHRINK = 2.0          # similarity from few shared users is unreliable
RATING_PRIOR = 3      # ratings needed before a product's average is trusted


def load_interactions(conn) -> pd.DataFrame:
    return pd.read_sql("SELECT user_id, product_id, type, value FROM interactions", conn)


class CollaborativeModel:
    def __init__(self, shrink: float = SHRINK, weights: dict = None):
        self.shrink = shrink
        self.weights = weights or TYPE_WEIGHTS
        self.fitted = False

    # ---------- build ----------
    def fit(self, interactions: pd.DataFrame):
        df = interactions[["user_id", "product_id", "type"] + (["value"] if "value" in interactions else [])].copy()
        if "value" not in df:
            df["value"] = np.nan

        # --- display stats (distinct users per product) ---
        self.like_cnt = df[df["type"] == "like"].groupby("product_id")["user_id"].nunique()
        self.purchase_cnt = df[df["type"] == "purchase"].groupby("product_id")["user_id"].nunique()

        # --- ratings: one per user/product (latest row wins) ---
        rt = df[(df["type"] == "rating") & df["value"].notna()].drop_duplicates(["user_id", "product_id"], keep="last")
        self.rating_cnt = rt.groupby("product_id")["value"].count()
        self.rating_mean = rt.groupby("product_id")["value"].mean()
        self.global_rating = float(rt["value"].mean()) if len(rt) else 0.0

        self.disliked = {}
        for u, p in zip(rt.loc[rt["value"] <= 2, "user_id"], rt.loc[rt["value"] <= 2, "product_id"]):
            self.disliked.setdefault(u, set()).add(p)

        # --- affinity weights ---
        base = df[df["type"].isin(self.weights)].copy()
        base["w"] = base["type"].map(self.weights)
        pos = rt[rt["value"] >= 3].copy()
        pos["w"] = pos["value"].astype(int).map(RATING_WEIGHTS)
        w = pd.concat([base[["user_id", "product_id", "w"]], pos[["user_id", "product_id", "w"]]], ignore_index=True)
        # keep the strongest signal per user/product, not the sum
        w = w.groupby(["user_id", "product_id"], as_index=False)["w"].max()

        if w.empty:
            self.user_ids = np.array([])
            self.product_ids = np.array([])
            self.u_idx, self.p_idx = {}, {}
            self.R = sparse.csr_matrix((0, 0))
            self.sim = np.zeros((0, 0), dtype=np.float32)
            self.n_users_per_product = np.array([])
            self.fitted = True
            return self

        self.user_ids = w["user_id"].unique()
        self.product_ids = w["product_id"].unique()
        self.u_idx = {u: i for i, u in enumerate(self.user_ids)}
        self.p_idx = {p: i for i, p in enumerate(self.product_ids)}

        rows = w["user_id"].map(self.u_idx).to_numpy()
        cols = w["product_id"].map(self.p_idx).to_numpy()
        self.R = sparse.csr_matrix((w["w"].to_numpy(), (rows, cols)),
                                   shape=(len(self.user_ids), len(self.product_ids)))

        # item-item cosine; heavy users (e.g. 50 purchases) are down-weighted by 1/sqrt(items)
        per_user = np.maximum(np.diff(self.R.indptr), 1).astype(float)
        Ru = (sparse.diags(1.0 / np.sqrt(per_user)) @ self.R).tocsr()
        norms = np.sqrt(Ru.multiply(Ru).sum(axis=0)).A1
        norms[norms == 0] = 1.0
        Rn = Ru.multiply(1.0 / norms).tocsr()
        sim = (Rn.T @ Rn).toarray()

        B = (self.R > 0).astype(np.float32)
        common = (B.T @ B).toarray()
        sim = sim * common / (common + self.shrink)
        np.fill_diagonal(sim, 0.0)

        self.sim = sim.astype(np.float32)
        self.n_users_per_product = np.asarray(B.sum(axis=0)).ravel()
        self.fitted = True
        return self

    # ---------- per user ----------
    def n_interactions(self, user_id) -> int:
        if user_id not in self.u_idx:
            return 0
        return int(self.R[self.u_idx[user_id]].nnz)

    def seen(self, user_id) -> set:
        """Products the user already interacted with positively, plus ones they rated 1-2."""
        s = set(self.disliked.get(user_id, set()))
        if user_id in self.u_idx:
            s |= {self.product_ids[j] for j in self.R[self.u_idx[user_id]].indices}
        return s

    def similar_products(self, product_id, n=10):
        """'Customers who liked this also liked'."""
        if product_id not in self.p_idx:
            return []
        s = self.sim[self.p_idx[product_id]]
        top = np.argsort(-s)[:n]
        return [(self.product_ids[k], float(s[k])) for k in top if s[k] > 0]

    def recommend(self, user_id, n=10, exclude=None, explain=False):
        """[(product_id, score)] or [(product_id, score, because_product_id)]. [] for users with no signal."""
        if user_id not in self.u_idx:
            return []
        user_vec = self.R[self.u_idx[user_id]].toarray().ravel()
        seen = user_vec > 0
        if not seen.any():
            return []

        scores = user_vec @ self.sim
        scores[seen] = -np.inf
        for p in set(exclude or []) | self.disliked.get(user_id, set()):
            if p in self.p_idx:
                scores[self.p_idx[p]] = -np.inf

        out = []
        for k in np.argsort(-scores)[:n]:
            if not np.isfinite(scores[k]) or scores[k] <= 0:
                break
            if explain:
                because = self.product_ids[int(np.argmax(user_vec * self.sim[:, k]))]
                out.append((self.product_ids[k], float(scores[k]), because))
            else:
                out.append((self.product_ids[k], float(scores[k])))
        return out

    # ---------- community ----------
    def stats(self, pid) -> dict:
        cnt = int(self.rating_cnt.get(pid, 0))
        return {"likes": int(self.like_cnt.get(pid, 0)),
                "purchases": int(self.purchase_cnt.get(pid, 0)),
                "ratings": cnt,
                "avg": float(self.rating_mean.get(pid)) if cnt else None}

    def top_products(self, n=12, sort="engagement", allowed=None, min_users=1):
        """
        Community top choices from real users only. Empty until users have acted.
          sort='engagement': summed signal strength (like 2, purchase 3, rating 1-3) over distinct users
          sort='rated'     : average user rating, pulled toward the overall average when ratings are few
        allowed: optional set of product_ids to include (e.g. in-stock, in a category).
        """
        scored = []
        if sort == "rated":
            for pid, cnt in self.rating_cnt.items():
                mean = float(self.rating_mean[pid])
                if cnt < min_users or mean < 3.0:
                    continue
                score = (cnt / (cnt + RATING_PRIOR)) * mean + (RATING_PRIOR / (cnt + RATING_PRIOR)) * self.global_rating
                scored.append((pid, score, int(cnt)))
        else:
            if len(self.product_ids) == 0:
                return []
            totals = np.asarray(self.R.sum(axis=0)).ravel()
            for j, pid in enumerate(self.product_ids):
                if self.n_users_per_product[j] >= min_users:
                    scored.append((pid, float(totals[j]), int(self.n_users_per_product[j])))
        if allowed is not None:
            scored = [s for s in scored if s[0] in allowed]
        scored.sort(key=lambda s: (s[1], s[2]), reverse=True)
        return [(pid, score) for pid, score, _ in scored[:n]]