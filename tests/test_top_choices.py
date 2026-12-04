import numpy as np, pandas as pd
from src.top_choices import top_choices, add_weighted_rating
from db.update_catalog_fields import build_updates

df = pd.DataFrame({
    "product_id": list("ABCDEF"),
    "category": ["Moisturizers","Moisturizers","Cleansers","Cleansers","Moisturizers","Cleansers"],
    "rating": [5.0, 4.9, 4.4, np.nan, 4.8, 4.7],
    "reviews_count": [3, 8000, 500, 0, 2000, 900],
    "loves_count": [10, 90000, 20000, 5, 50000, 30000],
    "is_out_of_stock": [False, False, False, False, True, False],
})
w = add_weighted_rating(df).set_index("product_id")["weighted_rating"]
assert w["B"] > w["A"], w
assert w["A"] < 4.8, w  # 5.0 from 3 reviews is pulled toward the catalog mean
r = top_choices(df, "Top rated", n=10)
assert "D" not in set(r.product_id)
assert "E" not in set(top_choices(df, "Most loved", n=10).product_id)
assert "E" not in set(r.product_id)
assert list(top_choices(df, "Most loved", n=3).product_id) == ["B","F","C"]
assert set(top_choices(df, "Most loved", "Cleansers", 10).product_id) <= {"C","D","F"}
assert len(top_choices(df.drop(columns="is_out_of_stock"), "Most loved", n=2)) == 2

raw = pd.DataFrame({"product_id":["A","B","Z"], "size":["1 oz", np.nan, "x"], "new":[1,0,0],
    "limited_edition":[0,0,0], "out_of_stock":[0,1,0], "sephora_exclusive":[np.nan,1,0], "online_only":[0,0,1]})
ups = build_updates(raw, {"A","B","C"})
assert [u["product_id"] for u in ups] == ["A","B"]
assert ups[0]["is_new"] is True and ups[1]["is_out_of_stock"] is True
assert ups[1]["size"] is None and ups[0]["is_sephora_exclusive"] is False
try:
    build_updates(raw.drop(columns="size"), {"A"}); assert False
except ValueError as e:
    assert "size" in str(e)
print("all top_choices / update tests passed")