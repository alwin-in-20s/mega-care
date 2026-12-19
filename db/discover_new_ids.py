import re, pathlib
import pandas as pd
import requests

ROOT = pathlib.Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
SITEMAP_URL = "https://www.sephora.com/sitemaps/products-sitemap.xml"
LOCAL = RAW / "products-sitemap.xml"   # or save it here manually from your browser

GAP = ["sunscreen", "spf", "sun-", "toner", "acne", "blemish", "salicylic",
       "eye-mask", "eye-patch", "under-eye", "eye-gel"]
GENERAL = ["serum", "moisturizer", "cleanser", "face-wash", "cream", "lotion",
           "essence", "mist", "face-oil", "exfoliat", "peel", "retinol",
           "vitamin-c", "hyaluronic", "niacinamide", "ceramide", "balm",
           "mask", "eye-cream", "gel-cream"]

if LOCAL.exists():
    xml = LOCAL.read_text(encoding="utf-8")
else:
    r = requests.get(SITEMAP_URL, timeout=60,
                     headers={"User-Agent": "Mozilla/5.0"})
    r.raise_for_status()
    xml = r.text
    LOCAL.write_text(xml, encoding="utf-8")

urls = re.findall(r"<loc>(.*?)</loc>", xml)
known = set(pd.read_csv(RAW / "product_info.csv", usecols=["product_id"])["product_id"])

rows, seen = [], set()
for u in urls:
    m = re.search(r"-(P\d+)", u)
    if not m:
        continue
    pid = m.group(1)
    if pid in seen:
        continue
    seen.add(pid)
    if pid in known:
        continue
    base = u.split("?")[0]
    slug = base.lower()
    grp = ("gap" if any(k in slug for k in GAP)
           else "general" if any(k in slug for k in GENERAL) else None)
    if grp:
        rows.append({"product_id": pid, "url": base, "grp": grp})

out = pd.DataFrame(rows)
out.to_csv(RAW / "new_candidates.csv", index=False)
print("sitemap urls:", len(urls), "| unique ids:", len(seen), "| already known:", len(seen & known))
print(out["grp"].value_counts())
print("est. cost for all candidates: $%.2f" % (len(out) * 0.0015))
for g in ("gap", "general"):
    print(g, out[out.grp == g]["url"].head(10).tolist())