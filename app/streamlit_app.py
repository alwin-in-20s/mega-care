import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))  # so `from src...` works

import pandas as pd
import streamlit as st
from src import auth, hybrid, interactions
from src.collaborative_model import CollaborativeModel, load_interactions
from src.content_model import build, recommend_from_likes
from src.database import engine                      # adjust module name if different
from src.embeddings import load_embeddings
from src.popularity import load_products
from src.search import hybrid_search, search

st.set_page_config(page_title="Skincare Recommender", layout="wide")

EXTRA_COLS = ["size", "is_new", "is_limited_edition", "is_out_of_stock",
              "is_sephora_exclusive", "is_online_only"]
SORTS = {"Most liked & purchased": "engagement", "Top rated by users": "rated"}
MIN_USERS_TOP = 1   # raise to 2-3 later so one user's click can't make a "top choice"


@st.cache_resource
def get_data():
    df, matrix = build(load_products())
    missing = [c for c in EXTRA_COLS if c not in df.columns]
    if missing:
        extras = pd.read_sql(f"SELECT product_id, {', '.join(missing)} FROM products", engine)
        df = df.merge(extras, on="product_id", how="left")
    for c in EXTRA_COLS[1:]:
        df[c] = df[c].fillna(False).astype(bool)
    return df, matrix


@st.cache_resource
def get_embeddings(_df):
    return load_embeddings(_df)       # None until you run: python -m src.embeddings


df, matrix = get_data()
EMB = get_embeddings(df)
OUT_OF_STOCK = set(df.loc[df["is_out_of_stock"], "product_id"])
IN_STOCK = set(df["product_id"]) - OUT_OF_STOCK
uid = st.session_state.get("user_id")

# One fit per run, so every tab sees the latest likes / ratings / purchases from all users.
model = CollaborativeModel().fit(load_interactions(engine))


# ---------- recommendations ----------
def hybrid_recs(user_id, liked_list, n=12):
    """Calls src/hybrid.py. Returns (ids, notes, counts by source)."""
    names = df.set_index("product_id")["name"]

    def content_fn(seeds, k):
        return list(recommend_from_likes(seeds, df, matrix, n=k)["product_id"])

    recs = hybrid.recommend(model, user_id, liked_list, content_fn, n=n, exclude=OUT_OF_STOCK)
    ids, notes, counts = [], {}, {}
    for r in recs:
        pid, src = r["product_id"], r["source"]
        if pid not in names.index:
            continue
        ids.append(pid)
        if src in ("collaborative", "both"):
            b = names.get(r["because"], "a product you liked")
            notes[pid] = f"Users with similar taste liked this · because of: {b}"
            key = "from users with similar taste"
        elif src == "content":
            notes[pid] = "Similar to products you liked"
            key = "content-based"
        else:
            notes[pid] = "Popular with our users"
            key = "popular with our users"
        counts[key] = counts.get(key, 0) + 1
    return ids, notes, counts


# ---------- sidebar: auth ----------
def sidebar():
    st.sidebar.title("Account")
    if uid:
        st.sidebar.write(f"Logged in as **{st.session_state['username']}**")
        if st.sidebar.button("Log out"):
            st.session_state.clear()
            st.rerun()
        return
    mode = st.sidebar.radio("Mode", ["Login", "Register"], horizontal=True,
                            label_visibility="collapsed")
    u = st.sidebar.text_input("Username")
    p = st.sidebar.text_input("Password", type="password")
    if st.sidebar.button(mode):
        try:
            if mode == "Register":
                new_id = auth.register(u, p)
            else:
                new_id = auth.login(u, p)
                if new_id is None:
                    st.sidebar.error("Invalid username or password")
                    return
            st.session_state.update(user_id=new_id, username=u.strip().lower())
            st.rerun()
        except ValueError as e:
            st.sidebar.error(str(e))


# ---------- product cards ----------
def stat_line(pid):
    s = model.stats(pid)
    rating = f"⭐ {s['avg']:.1f} ({s['ratings']})" if s["ratings"] else "⭐ no ratings yet"
    return f"❤️ {s['likes']} · 🛒 {s['purchases']} · {rating}"


def fmt(r):
    price = f"${r['price_usd']:.2f}" if pd.notna(r["price_usd"]) else "price n/a"
    return f"**{r['name']}**  \n{r['brand']} · {r['subcategory']} · {price} · {stat_line(r['product_id'])}"


def open_details(pid):
    """Button callback: runs before the next rerun, so it may set the Details selectbox."""
    st.session_state["detail_select"] = pid
    st.toast("Opened in the Details tab")


def render(items: pd.DataFrame, liked: set, prefix: str, notes: dict = None, hide_oos: bool = True):
    if hide_oos and not items.empty and "is_out_of_stock" in items.columns:
        items = items[~items["is_out_of_stock"].fillna(False).astype(bool)]
    if items.empty:
        st.info("Nothing to show.")
        return
    for _, r in items.iterrows():
        pid = r["product_id"]
        with st.container(border=True):
            left, right = st.columns([6, 1])
            left.markdown(fmt(r))
            if notes and pid in notes:
                left.caption(notes[pid])
            right.button("Details", key=f"{prefix}_d_{pid}", on_click=open_details, args=(pid,))
            if not uid:
                right.caption("Login to like")
                continue
            is_liked = pid in liked
            if right.button("Unlike" if is_liked else "Like", key=f"{prefix}_{pid}"):
                (interactions.unlike if is_liked else interactions.add)(uid, pid)
                st.rerun()


def full_rows(ids):
    return df.set_index("product_id").loc[list(ids)].reset_index()


# ---------- details tab ----------
def render_details(pid, liked, purchased):
    r = df[df["product_id"] == pid].iloc[0]
    st.subheader(r["name"])
    st.caption(f"{r['brand']} · {r['category']} › {r['subcategory']}")

    badges = [label for col, label in [("is_new", "New"), ("is_limited_edition", "Limited edition"),
                                       ("is_sephora_exclusive", "Sephora exclusive"),
                                       ("is_online_only", "Online only")] if r[col]]
    if r["is_out_of_stock"]:
        st.warning("Out of stock")
    if badges:
        st.write(" · ".join(f"`{b}`" for b in badges))

    s = model.stats(pid)
    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Price", f"${r['price_usd']:.2f}" if pd.notna(r["price_usd"]) else "n/a")
    c2.metric("User rating", f"{s['avg']:.1f} ⭐ ({s['ratings']})" if s["ratings"] else "No ratings yet")
    c3.metric("Likes", s["likes"])
    c4.metric("Purchases", s["purchases"])
    if pd.notna(r["size"]) and r["size"]:
        st.write(f"**Size:** {r['size']}")

    # --- user actions ---
    if uid:
        a, b = st.columns(2)
        is_liked = pid in liked
        if a.button("Unlike" if is_liked else "Like", key=f"detail_like_{pid}"):
            (interactions.unlike if is_liked else interactions.add)(uid, pid)
            st.rerun()
        is_bought = pid in purchased
        if b.button("Remove purchase" if is_bought else "Mark as purchased", key=f"detail_buy_{pid}"):
            (interactions.unpurchase if is_bought else interactions.purchase)(uid, pid)
            st.rerun()

        cur = interactions.user_rating(uid, pid)
        val = st.radio("Your rating", [1, 2, 3, 4, 5], index=cur - 1 if cur else None,
                       horizontal=True, key=f"rate_{pid}_{cur}")
        d, e = st.columns(2)
        if d.button("Save rating", key=f"save_rate_{pid}", disabled=val is None):
            interactions.rate(uid, pid, val)
            st.rerun()
        if cur and e.button("Remove rating", key=f"clear_rate_{pid}"):
            interactions.unrate(uid, pid)
            st.rerun()
    else:
        st.caption("Log in to like, rate or buy this product.")

    st.markdown("**Highlights**")
    st.write(r["highlights"] if pd.notna(r["highlights"]) and r["highlights"] else "Not available for this product.")
    with st.expander("Ingredients"):
        st.write(r["ingredients"] if pd.notna(r["ingredients"]) and r["ingredients"] else "Not available for this product.")

    st.markdown("**Similar products**")
    sim = recommend_from_likes([pid], df, matrix, n=6)
    sim_ids = [p for p in sim["product_id"] if p != pid][:5]
    render(full_rows(sim_ids), liked, f"sim_{pid}")

    st.markdown("**Customers who liked this also liked**")
    catalog = set(df["product_id"])
    also = [p for p, _ in model.similar_products(pid, 10) if p in catalog][:5]
    if also:
        render(full_rows(also), liked, f"also_{pid}")
    else:
        st.caption("Not enough user activity yet.")


# ---------- main ----------
sidebar()
st.title("Skincare Recommender")

liked_list = interactions.liked_product_ids(uid) if uid else []
liked = set(liked_list)
purchased = set(interactions.purchased_ids(uid)) if uid else set()

tab_rec, tab_top, tab_search, tab_likes, tab_details = st.tabs(
    ["Recommended for you", "Top choices", "Search", "My likes", "Details"])

with tab_rec:
    ids, notes, counts = hybrid_recs(uid, liked_list, n=12) if uid else ([], {}, {})
    if ids:
        st.caption(" · ".join(f"{v} {k}" for k, v in counts.items()))
        render(full_rows(ids), liked, "rec", notes)
    else:
        top = model.top_products(12, "engagement", IN_STOCK, MIN_USERS_TOP)
        if top:
            st.caption("Popular with our users" + ("" if uid else " — log in and like, rate or buy products to personalise"))
            render(full_rows([p for p, _ in top]), liked, "pop")
        else:
            st.info("No user activity yet. Use Search to find products, then like, rate or buy them. "
                    "Recommendations appear as users interact.")

with tab_top:
    st.caption("Built only from our users' likes, ratings and purchases")
    col_a, col_b = st.columns(2)
    sort_by = col_a.radio("Sort by", list(SORTS), horizontal=True)
    cat_t = col_b.selectbox("Category", ["All"] + sorted(df["category"].dropna().unique()), key="top_cat")
    allowed = IN_STOCK if cat_t == "All" else IN_STOCK & set(df.loc[df["category"] == cat_t, "product_id"])
    top = model.top_products(12, SORTS[sort_by], allowed, MIN_USERS_TOP)
    if top:
        render(full_rows([p for p, _ in top]), liked, "top")
    else:
        st.info("No top choices yet. They appear as users like, rate and purchase products.")

with tab_search:
    q = st.text_input("Search by product, concern or ingredient (e.g. 'serum under $30', 'retinol')")
    if q:
        if EMB is not None:
            seeds = list(liked | (model.seen(uid) - model.disliked.get(uid, set()))) if uid else []
            ids, applied = hybrid_search(df, EMB, q, n=20, exclude_ids=OUT_OF_STOCK, seeds=seeds)
            chips = []
            if applied.get("brand"):
                chips.append(f"brand: {applied['brand']}")
            if applied.get("min_price") is not None:
                chips.append(f"over ${applied['min_price']:g}")
            if applied.get("max_price") is not None:
                chips.append(f"under ${applied['max_price']:g}")
            if chips:
                st.caption("Filters applied: " + ", ".join(chips))
            if ids:
                render(full_rows(ids), liked, "search")
            else:
                st.info("No good matches. Try describing the product type or concern.")
        else:
            st.caption("Keyword search only. Run `python -m src.embeddings` to enable semantic search.")
            render(search(df, q, 20), liked, "search")

with tab_likes:
    if not uid:
        st.info("Log in to see your likes.")
    else:
        render(df[df["product_id"].isin(liked)], liked, "likes", hide_oos=False)

with tab_details:
    names = df.set_index("product_id")["name"] + " — " + df.set_index("product_id")["brand"]
    pid = st.selectbox("Choose a product (type to search)", list(names.index),
                       format_func=lambda p: names[p], index=None, key="detail_select",
                       placeholder="Click Details on any card, or search here")
    if pid:
        render_details(pid, liked, purchased)
    else:
        st.info("Click **Details** on any product card, or pick a product above.")