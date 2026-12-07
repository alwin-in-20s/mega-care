import os, re, json, time, requests
import pandas as pd
from dotenv import load_dotenv

load_dotenv()
TOKEN = os.getenv("BRIGHTDATA_API_TOKEN")
assert TOKEN, "BRIGHTDATA_API_TOKEN missing in .env"

DATASET_ID = "gd_mloyjmqz1ucoikm4ja"
H = {"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"}
BASE = "https://api.brightdata.com/datasets/v3"
OUT = "data/raw/product_images.jsonl"
BATCH = 500

ids = pd.read_csv("data/processed/products_clean.csv")["product_id"].tolist()

done = set()
if os.path.exists(OUT):
    with open(OUT, encoding="utf-8") as f:
        done = {json.loads(l)["product_id"] for l in f if l.strip()}
todo = [i for i in ids if i not in done]
print(f"{len(ids)} products, {len(done)} done, {len(todo)} to fetch")


def pid_of(rec):
    if rec.get("group_id"):
        return rec["group_id"]
    found = re.findall(r"P\d+", (rec.get("url") or "").split("?")[0])
    return found[-1] if found else None


def run_batch(batch):
    payload = [{"url": f"https://www.sephora.com/product/{i}", "all_variations": False} for i in batch]
    r = requests.post(f"{BASE}/trigger", params={"dataset_id": DATASET_ID, "format": "json"},
                      headers=H, json=payload)
    r.raise_for_status()
    snap = r.json()["snapshot_id"]
    start = time.time()
    while True:
        status = requests.get(f"{BASE}/progress/{snap}", headers=H).json().get("status")
        print("  status:", status)
        if status == "ready":
            break
        if status == "failed" or time.time() - start > 1800:
            raise SystemExit(f"batch stopped: {status} (snapshot {snap})")
        time.sleep(15)
    return requests.get(f"{BASE}/snapshot/{snap}", params={"format": "json"}, headers=H).json()


for n in range(0, len(todo), BATCH):
    batch = todo[n:n + BATCH]
    print(f"Batch {n // BATCH + 1}: {len(batch)} products")
    results = run_batch(batch)
    found = {}
    for rec in results:
        pid = pid_of(rec)
        if pid and rec.get("image_url"):
            found[pid] = rec["image_url"]
    with open(OUT, "a", encoding="utf-8") as f:
        for pid in batch:
            f.write(json.dumps({"product_id": pid, "image_url": found.get(pid)}) + "\n")
    print(f"  got {len(found)} of {len(batch)} images")

print("Done")