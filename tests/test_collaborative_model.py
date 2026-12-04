import numpy as np, pandas as pd, time
from src.collaborative_model import CollaborativeModel

# ---- 1. Hand-made sanity test ----
rows = [
 (1,"A","like"),(1,"B","like"),(1,"C","purchase"),
 (2,"A","like"),(2,"B","like"),(2,"D","like"),
 (3,"A","like"),(3,"D","purchase"),
 (4,"X","like"),(4,"Y","like"),
 (5,"A","view"),(5,"A","like"),(5,"A","purchase"),  # duplicate types on one product
]
m = CollaborativeModel().fit(pd.DataFrame(rows, columns=["user_id","product_id","type"]))
print("user1 recs:", m.recommend(1, 5, explain=True))   # expect D (via A/B), never A/B/C, never X/Y
print("similar to A:", m.similar_products("A", 5))
print("new user:", m.recommend(999), "| n_inter(1):", m.n_interactions(1), "| n_inter(999):", m.n_interactions(999))
assert all(p not in ("A","B","C") for p,*_ in m.recommend(1,5))
assert m.recommend(999) == []
assert m.R[m.u_idx[5], m.p_idx["A"]] == 3.0  # strongest type kept, not summed
assert "X" not in [p for p,_ in m.recommend(1,10)]  # disconnected taste cluster not leaked

# ---- 2. Synthetic realistic evaluation: taste clusters, leave-one-out ----
rng = np.random.default_rng(0)
def simulate(n_users, n_items=2002, n_clusters=8, per_user=12, noise=0.25):
    cl = rng.integers(0, n_clusters, n_items)
    pop = rng.pareto(1.5, n_items) + 1            # popularity skew
    data = []
    for u in range(n_users):
        c = rng.integers(0, n_clusters)
        p = np.where(cl == c, 1.0, noise * 0.1) * pop
        p /= p.sum()
        items = rng.choice(n_items, per_user, replace=False, p=p)
        for i in items: data.append((u, f"P{i}", "like"))
    return pd.DataFrame(data, columns=["user_id","product_id","type"])

def evaluate(n_users, k=10):
    df = simulate(n_users)
    # hold out one like per user
    held = df.groupby("user_id").sample(1, random_state=1)
    train = df.drop(held.index)
    m = CollaborativeModel().fit(train)
    popularity = train.groupby("product_id").size().sort_values(ascending=False)
    hit_cf = hit_pop = covered = 0
    for _, r in held.iterrows():
        recs = [p for p,_ in m.recommend(r.user_id, k)]
        if recs: covered += 1
        hit_cf += r.product_id in recs
        seen = set(train[train.user_id==r.user_id].product_id)
        pop_recs = [p for p in popularity.index if p not in seen][:k]
        hit_pop += r.product_id in pop_recs
    n = len(held)
    return n_users, round(hit_cf/n,3), round(hit_pop/n,3), round(covered/n,3)

print("\nusers | CF hit@10 | popularity hit@10 | coverage")
for nu in (20, 50, 200, 1000):
    print(*evaluate(nu), sep=" | ")

# ---- 3. Speed at scale ----
df = simulate(1000)
t=time.time(); m=CollaborativeModel().fit(df); print("\nfit 1000 users x 2002 items: %.2fs"%(time.time()-t))
t=time.time(); m.recommend(5,10,explain=True); print("recommend: %.4fs"%(time.time()-t))