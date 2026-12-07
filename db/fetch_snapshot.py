import os, json, requests
from dotenv import load_dotenv

load_dotenv()
H = {"Authorization": f"Bearer {os.getenv('BRIGHTDATA_API_TOKEN')}"}
BASE = "https://api.brightdata.com/datasets/v3"
SNAP = "sd_mxc67so31a67spqam7"

s = requests.get(f"{BASE}/progress/{SNAP}", headers=H).json()
print("Status:", s.get("status"))

if s.get("status") == "ready":
    data = requests.get(f"{BASE}/snapshot/{SNAP}", params={"format": "json"}, headers=H).json()
    print(json.dumps(data, indent=2)[:4000])