import os, time, json, requests
import pandas as pd
from dotenv import load_dotenv

load_dotenv()
TOKEN = os.getenv("BRIGHTDATA_API_TOKEN")
assert TOKEN, "BRIGHTDATA_API_TOKEN missing in .env"

DATASET_ID = "gd_mloyjmqz1ucoikm4ja"  # replace with the ID from step 3 if different
H = {"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"}
BASE = "https://api.brightdata.com/datasets/v3"

df = pd.read_csv("data/processed/products_clean.csv")
ids = df["product_id"].head(3).tolist()
print("Testing:", ids)

payload = [{"url": f"https://www.sephora.com/product/{i}", "all_variations": False} for i in ids]

r = requests.post(f"{BASE}/trigger",
                  params={"dataset_id": DATASET_ID, "format": "json"},
                  headers=H, json=payload)
print("Trigger:", r.status_code, r.text[:300])
r.raise_for_status()
snap = r.json()["snapshot_id"]

while True:
    status = requests.get(f"{BASE}/progress/{snap}", headers=H).json().get("status")
    print("Status:", status)
    if status == "ready":
        break
    if status == "failed":
        raise SystemExit("Run failed")
    time.sleep(10)

data = requests.get(f"{BASE}/snapshot/{snap}", params={"format": "json"}, headers=H).json()
print(json.dumps(data, indent=2)[:4000])