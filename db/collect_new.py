import os, re, json, time, pathlib
import pandas as pd, requests
from dotenv import load_dotenv

load_dotenv()
ROOT = pathlib.Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = RAW / "new_products_raw.jsonl"

DS = "gd_mloyjmqz1ucoikm4ja"
KEY = os.getenv("BRIGHTDATA_API_KEY") or os.getenv("BRIGHTDATA_API_TOKEN")
H = {"Authorization": f"Bearer {KEY}",
     "Content-Type": "application/json"}
BASE = "https://api.brightdata.com/datasets/v3"

BATCH = 500
MAX_URLS = 1000      # total URLs this run; lower it to spend less
MAX_BATCHES = 999

EXCL = ["hair", "scalp", "fragrance", "perfume", "shampoo", "conditioner",
        "nail", "blush", "bronzer", "mascara", "brush", "body-mist",
        "lip", "lipstick", "foundation", "concealer", "eyeshadow", "eyeliner",
        "brow", "palette", "highlighter", "setting-spray", "makeup", "candle",
        "deodorant", "body-wash", "bath", "gypsy", "cologne", "eau-de",
        "tool", "sponge", "razor", "lash", "contour", "powder", "primer",
        "tint", "gloss", "liner", "pencil", "kit", "gift", "holiday",
        "tools", "brushes", "lipsticks", "sets", "kits"]
GAP = ["sunscreen", "spf", "sun", "toner", "acne", "blemish", "salicylic",
       "eye-mask", "eye-patch", "under-eye", "eye-gel"]
SKIN = ["serum", "moisturizer", "cleanser", "face-wash", "cream", "lotion",
        "essence", "face-oil", "exfoliat", "peel", "retinol", "vitamin-c",
        "hyaluronic", "niacinamide", "ceramide", "balm", "mask", "eye-cream",
        "gel-cream", "treatment", "oil", "patch", "gel", "wash", "scrub",
        "repair", "hydrat", "glow", "barrier", "renew", "firming", "dark-spot",
        "pore", "clay", "mist", "ampoule", "booster", "elixir", "skin"]


def get(url):
    for _ in range(8):
        try:
            return requests.get(url, headers=H, timeout=120)
        except requests.exceptions.ConnectionError:
            print("  network issue, retrying in 15s...")
            time.sleep(15)
    raise SystemExit("network down, rerun later")


def post(url, body):
    for _ in range(8):
        try:
            return requests.post(url, headers=H, json=body, timeout=120)
        except requests.exceptions.ConnectionError:
            print("  network issue, retrying in 15s...")
            time.sleep(15)
    raise SystemExit("network down, rerun later")


def download(sid):
    for _ in range(20):
        try:
            data = get(f"{BASE}/snapshot/{sid}?format=json").json()
        except Exception:
            data = None
        if isinstance(data, list):
            return data
        print("  not ready yet:", str(data)[:120])
        time.sleep(30)
    raise SystemExit("download not ready, recover snapshot " + sid)


def has(slug, words):
    toks = "-" + slug.rsplit("/", 1)[-1] + "-"
    return any(f"-{w}-" in toks for w in words)


# ids already known (old data) or already requested
known = set(pd.read_csv(RAW / "product_info.csv", usecols=["product_id"])["product_id"])
done = set()
requested = RAW / "requested_ids.txt"
if requested.exists():
    done |= set(requested.read_text().split())
if OUT.exists():
    for line in OUT.read_text(encoding="utf-8").splitlines():
        try:
            rec = json.loads(line)
        except Exception:
            continue
        if isinstance(rec, dict):
            m = re.search(r"P\d+", str(rec.get("url", "")))
            if m:
                done.add(m.group())
# every URL already sent in earlier runs
old = RAW / "new_candidates.csv"
if old.exists():
    done |= set(pd.read_csv(old)["product_id"])

xml = (RAW / "products-sitemap.xml").read_text(encoding="utf-8")
rows, seen = [], set()
for u in re.findall(r"<loc>(.*?)</loc>", xml):
    m = re.search(r"-(P\d+)", u)
    if not m or m.group(1) in seen:
        continue
    pid = m.group(1)
    seen.add(pid)
    if pid in known or pid in done:
        continue
    slug = u.split("?")[0].lower()
    if has(slug, EXCL):
        continue
    tier = 0 if has(slug, GAP) else 1 if has(slug, SKIN) else 2
    rows.append({"product_id": pid, "url": u.split("?")[0], "tier": tier})

df = pd.DataFrame(rows).sort_values("tier")
print("candidates by tier:", df["tier"].value_counts().to_dict())
todo = df[df["tier"] <= 1].head(MAX_URLS)
print("sending:", len(todo), "URLs | roughly", int(len(todo) * 2.7), "records")

n = 0
for i in range(0, len(todo), BATCH):
    if n >= MAX_BATCHES:
        break
    n += 1
    chunk = todo.iloc[i:i + BATCH]
    body = [{"url": u, "all_variations": False} for u in chunk["url"]]
    r = post(f"{BASE}/trigger?dataset_id={DS}&include_errors=true", body)
    print("  HTTP", r.status_code, "|", r.text[:300])
    try:
        resp = r.json()
    except Exception:
        raise SystemExit("trigger returned non-JSON, send me the line above")
    if "snapshot_id" not in resp:
        print("TRIGGER FAILED:", resp)
        raise SystemExit("stopped, send me the line above")
    sid = resp["snapshot_id"]
    print("batch", n, "snapshot", sid)

    while True:
        time.sleep(20)
        st = get(f"{BASE}/progress/{sid}").json().get("status")
        print("  status:", st)
        if st == "ready":
            break
        if st == "failed":
            raise SystemExit("snapshot failed, snapshot id: " + sid)

    recs = download(sid)
    with open(OUT, "a", encoding="utf-8") as f:
        for rec in recs:
            if isinstance(rec, dict):
                f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    with open(requested, "a") as f:        # remember these IDs only after data is saved
        f.write("\n".join(chunk["product_id"]) + "\n")
    print("  received", len(recs), "| with title", sum(1 for x in recs if isinstance(x, dict) and x.get("title")))

print("done ->", OUT)