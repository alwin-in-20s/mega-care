import re, json, pathlib
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUTDIR = ROOT / "data" / "processed"
OUTDIR.mkdir(parents=True, exist_ok=True)

d = pd.read_json(RAW / "new_products_raw.jsonl", lines=True)
print("raw rows:", len(d))

d = d[d["title"].notna() & d["product_category"].notna()].copy()
d["product_id"] = d["group_id"].fillna(d["url"].str.extract(r"(P\d+)")[0])
d = d[d["product_id"].notna()]

top = d["product_category"].str.split(" > ").str[0]
keep = (top == "Skincare") | d["product_category"].str.contains("Sunscreen", na=False)
d = d[keep].copy()

known = set(pd.read_csv(RAW / "product_info.csv", usecols=["product_id"])["product_id"])
d = d[~d["product_id"].isin(known)]

cat = d["product_category"].fillna("")
bad_cat = cat.str.contains(
    r"Sets|Gift|Tools|Devices|Wellness|Mini Size|Travel Size|Shop by Concern|Supplement",
    case=False, regex=True)
bad_name = d["title"].str.contains(
    r"\bmini\b|\bset\b|\bkit\b|\bduo\b|\btrio\b|\bvalue\b|travel size|\bsample\b|refill|gift",
    case=False, regex=True)
d = d[~bad_cat & ~bad_name]

d["_stock"] = (d["availability"] == "in_stock").astype(int)
d["_img"] = d["image_url"].notna().astype(int)
d = (d.sort_values(["_stock", "_img"], ascending=False)
       .drop_duplicates("product_id", keep="first"))
d = d[d["availability"] == "in_stock"]


def num(p):
    m = re.search(r"[\d,]+\.?\d*", str(p))
    return float(m.group().replace(",", "")) if m else None


def flat_highlights(x):
    try:
        return ", ".join(h["highlight"] for h in json.loads(x))
    except Exception:
        return ""


def flat_about(x):
    try:
        return " | ".join(f'{a["title"]}: {a["value"]}' for a in json.loads(x))
    except Exception:
        return ""


parts = d["product_category"].str.split(" > ")
out = pd.DataFrame({
    "product_id": d["product_id"],
    "product_name": d["title"],
    "brand_name": d["brand"],
    "price_usd": d["price"].apply(num),
    "primary_category": parts.str[0],
    "secondary_category": parts.str[1],
    "tertiary_category": parts.str[2],
    "rating": d["star_rating"],
    "reviews": d["review_count"],
    "ingredients": d["ingredients"].fillna(""),
    "highlights": d["highlights"].apply(flat_highlights),
    "how_to_use": d["how_to_use"].fillna(""),
    "about_the_product": d["about_the_product"].apply(flat_about),
    "image_url": d["image_url"],
    "product_url": d["url"].str.split("?").str[0],
})
out = out[out["price_usd"].notna() & (out["ingredients"].str.len() > 20)]
out = out.drop_duplicates(["product_name", "brand_name"], keep="first")
out.to_csv(OUTDIR / "new_products_clean.csv", index=False)

print("clean unique products:", len(out))
print(out.groupby(["secondary_category", "tertiary_category"]).size()
        .sort_values(ascending=False).head(25))