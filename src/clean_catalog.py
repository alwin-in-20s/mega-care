import pandas as pd

RAW = r"A:\Codework\Skincare recommendation\data\raw\product_info.csv"
OUT = r"A:\Codework\Skincare recommendation\data\processed\products_clean.csv"

df = pd.read_csv(RAW)
print("start:", len(df))

def step(label, d):
    print(f"{label:<45}{len(d)}")
    return d

# 1. Keep skincare only (face + body skincare, men's skincare)
is_skincare = (
    (df["primary_category"] == "Skincare")
    | ((df["primary_category"] == "Men") & (df["secondary_category"] == "Skincare"))
    | ((df["primary_category"] == "Bath & Body")
       & (df["secondary_category"].isin(["Body Moisturizers", "Sunscreen"])))
)
df = step("1. skincare only", df[is_skincare])

# 2. Remove sets, devices, supplements, minis (by category)
bad_sub = ["Value & Gift Sets", "High Tech Tools", "Wellness", "Mini Size"]
df = step("2. no sets/tools/wellness/minis", df[~df["secondary_category"].isin(bad_sub)])

# 3. Remove mini products (by name)
df = step("3. no 'Mini ...' names", df[~df["product_name"].str.match(r"(?i)^mini\b", na=False)])

# 4. Remove out-of-stock products
df = step("4. in stock only", df[df["out_of_stock"] != 1])

# 5. Remove products with no text for the content model
no_text = df["ingredients"].isna() & df["highlights"].isna()
df = step("5. has ingredients or highlights", df[~no_text])

# 6. Remove duplicates (same name + brand): keep the one with most reviews
df = df.sort_values("reviews", ascending=False)
df = step("6. no duplicate name+brand", df.drop_duplicates(["product_name", "brand_name"]))

# 7. Rename, select, fill counts
df = df.rename(columns={
    "product_name": "name", "brand_name": "brand",
    "primary_category": "category", "secondary_category": "subcategory",
    "reviews": "reviews_count",
})
cols = ["product_id", "name", "brand", "category", "subcategory", "ingredients",
        "highlights", "price_usd", "rating", "loves_count", "reviews_count"]
df = df[cols].copy()
df["loves_count"] = df["loves_count"].fillna(0).astype(int)
df["reviews_count"] = df["reviews_count"].fillna(0).astype(int)

df.to_csv(OUT, index=False)
print("\nsaved:", df.shape)
print(df.groupby(["category", "subcategory"]).size().sort_values(ascending=False))