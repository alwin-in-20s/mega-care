import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "data" / "raw" / "snapshot_batch1.json"
OUT = ROOT / "data" / "raw" / "new_products_raw.jsonl"

txt = SRC.read_text(encoding="utf-8").strip()
try:
    data = json.loads(txt)
    if isinstance(data, dict):
        data = [data]
except json.JSONDecodeError:
    data = [json.loads(l) for l in txt.splitlines() if l.strip()]

with open(OUT, "a", encoding="utf-8") as f:
    for rec in data:
        if isinstance(rec, dict):
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
print("saved", len(data), "| with title", sum(1 for x in data if isinstance(x, dict) and x.get("title")))