import os, json, time, pathlib
import requests
from dotenv import load_dotenv

load_dotenv()
ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "raw" / "new_products_raw.jsonl"
H = {"Authorization": f"Bearer {os.getenv('BRIGHTDATA_API_KEY')}"}
BASE = "https://api.brightdata.com/datasets/v3"
SID = "sd_mxhack398pe5ewbe8"

for _ in range(20):
    try:
        r = requests.get(f"{BASE}/snapshot/{SID}", params={"format": "jsonl"},
                         headers=H, timeout=300)
        print("HTTP", r.status_code, "| bytes", len(r.content), "|", r.headers.get("content-type"))
        data = [json.loads(l) for l in r.text.splitlines() if l.strip()]
    except Exception as e:
        print("retry:", e)
        time.sleep(30)
        continue
    if isinstance(data, list):
        break
    print("not ready yet:", str(data)[:120])
    time.sleep(30)
else:
    raise SystemExit("still not ready, try again in a few minutes")

with open(OUT, "a", encoding="utf-8") as f:
    for rec in data:
        if isinstance(rec, dict):
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
print("saved", len(data), "| with title", sum(1 for x in data if isinstance(x, dict) and x.get("title")))