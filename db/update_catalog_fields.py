"""
Fill the new columns (migration 005) for the existing 2002 products
from data/raw/product_info.csv. Matches on product_id; no rows are added or removed.

Run:  python db/update_catalog_fields.py
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pandas as pd
from sqlalchemy import text

RAW = Path(__file__).resolve().parent.parent / "data" / "raw" / "product_info.csv"

# raw column -> DB column
FLAG_COLS = {
    "new": "is_new",
    "limited_edition": "is_limited_edition",
    "out_of_stock": "is_out_of_stock",
    "sephora_exclusive": "is_sephora_exclusive",
    "online_only": "is_online_only",
}
REQUIRED = ["product_id", "size", *FLAG_COLS]


def build_updates(raw: pd.DataFrame, existing_ids: set) -> list[dict]:
    missing = [c for c in REQUIRED if c not in raw.columns]
    if missing:
        raise ValueError(f"Raw file is missing columns {missing}. Available: {list(raw.columns)}")
    raw = raw[raw["product_id"].isin(existing_ids)].drop_duplicates("product_id")
    rows = []
    for _, r in raw.iterrows():
        row = {"product_id": r["product_id"],
               "size": None if pd.isna(r["size"]) else str(r["size"]).strip()}
        for raw_col, db_col in FLAG_COLS.items():
            v = r[raw_col]
            row[db_col] = bool(v) if pd.notna(v) else False
        rows.append(row)
    return rows


def main():
    from src.database import engine  # adjust if your engine lives elsewhere

    raw = pd.read_csv(RAW)
    with engine.begin() as conn:
        existing = {r[0] for r in conn.execute(text("SELECT product_id FROM products"))}
        rows = build_updates(raw, existing)
        conn.execute(text("""
            UPDATE products SET size=:size, is_new=:is_new,
              is_limited_edition=:is_limited_edition, is_out_of_stock=:is_out_of_stock,
              is_sephora_exclusive=:is_sephora_exclusive, is_online_only=:is_online_only
            WHERE product_id=:product_id
        """), rows)
        oos = conn.execute(text("SELECT COUNT(*) FROM products WHERE is_out_of_stock")).scalar()
    print(f"Updated {len(rows)} of {len(existing)} products; {oos} out of stock.")
    if len(rows) != len(existing):
        print("WARNING: some products were not found in the raw file.")


if __name__ == "__main__":
    main()