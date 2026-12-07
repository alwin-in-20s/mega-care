import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))  # project root

from sqlalchemy import text
from src.database import engine

SRC = Path("data/raw/product_images.jsonl")

rows = []
with open(SRC, encoding="utf-8") as f:
    for line in f:
        rec = json.loads(line)
        if rec.get("image_url"):
            rows.append({"pid": rec["product_id"], "url": rec["image_url"]})

with engine.begin() as c:
    c.execute(text("UPDATE products SET image_url = :url WHERE product_id = :pid"), rows)

with engine.connect() as c:
    total = c.execute(text("SELECT COUNT(*) FROM products")).scalar()
    have = c.execute(text("SELECT COUNT(*) FROM products WHERE image_url IS NOT NULL")).scalar()
print(f"{have} of {total} products now have an image")