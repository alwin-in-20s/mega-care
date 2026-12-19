"""
Product embeddings for semantic search.

Build once:   python -m src.embeddings [model_name]
Runtime:      load_embeddings(df) -> matrix aligned to df rows, or None if not built / stale
              embed_query(text)   -> normalised vector
"""
import hashlib
import json
import sys
import os
import threading
import time
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
DEFAULT_MODEL = "BAAI/bge-small-en-v1.5"

_models = {}


def _paths(model_name):
    if model_name == DEFAULT_MODEL:
        return MODELS_DIR / "product_embeddings.npy", MODELS_DIR / "product_embeddings_meta.json"
    slug = model_name.split("/")[-1]
    return MODELS_DIR / f"product_embeddings_{slug}.npy", MODELS_DIR / f"product_embeddings_{slug}_meta.json"


def _get_model(model_name):
    if model_name not in _models:
        from fastembed import TextEmbedding  # imported here so the app still starts without it
        _models[model_name] = TextEmbedding(model_name=model_name)
    return _models[model_name]


def _clean(v):
    return "" if v is None or (not isinstance(v, str) and pd.isna(v)) else str(v).strip()


def product_text(row) -> str:
    """What gets embedded: name, brand, category > subcategory, highlights (not ingredients)."""
    cat = " > ".join(x for x in (_clean(row["category"]), _clean(row["subcategory"])) if x)
    parts = [_clean(row["name"]), _clean(row["brand"]), cat, _clean(row["highlights"])]
    return ". ".join(p for p in parts if p)


def _hash(text):
    return hashlib.md5(text.encode("utf-8")).hexdigest()


def _normalise(m):
    m = np.asarray(m, dtype=np.float32)
    n = np.linalg.norm(m, axis=-1, keepdims=True)
    n[n == 0] = 1.0
    return m / n


_cache = {}                      # model_name -> {product_id: (text_hash, vector)}
_cache_lock = threading.Lock()   # guards _cache
_sync_lock = threading.Lock()    # only one sync at a time


def _read_disk(model_name):
    npy, meta_path = _paths(model_name)
    if not (npy.exists() and meta_path.exists()):
        return {}
    meta = json.loads(meta_path.read_text())
    if meta.get("model") != model_name:
        return {}
    vecs = np.load(npy)
    return {pid: (meta["text_hashes"].get(pid), vecs[i]) for i, pid in enumerate(meta["ids"])}


def _store(model_name):
    with _cache_lock:
        if model_name not in _cache:
            _cache[model_name] = _read_disk(model_name)
        return _cache[model_name]


def _write_disk(model_name, ids, entries):
    npy, meta_path = _paths(model_name)
    MODELS_DIR.mkdir(exist_ok=True)
    tmp_npy = npy.with_name(npy.stem + ".tmp.npy")
    tmp_meta = meta_path.with_name(meta_path.stem + ".tmp.json")
    np.save(tmp_npy, np.stack([entries[p][1] for p in ids]))
    tmp_meta.write_text(json.dumps({
        "model": model_name,
        "ids": ids,
        "text_hashes": {p: entries[p][0] for p in ids},
    }))
    os.replace(tmp_npy, npy)           # atomic: a crash never leaves a half-written file
    os.replace(tmp_meta, meta_path)


def sync_embeddings(df, model_name=DEFAULT_MODEL, force=False):
    """Embed only new/changed products, drop removed ones. Returns how many were embedded."""
    with _sync_lock:
        entries = {} if force else dict(_store(model_name))
        ids = list(df["product_id"])
        texts = [product_text(r) for _, r in df.iterrows()]
        hashes = [_hash(t) for t in texts]
        todo = [i for i, (pid, h) in enumerate(zip(ids, hashes))
                if pid not in entries or entries[pid][0] != h]
        removed = set(entries) - set(ids)
        if not todo and not removed:
            return 0
        if todo:
            new = _normalise(np.array(list(
                _get_model(model_name).embed([texts[i] for i in todo], batch_size=64))))
            for k, i in enumerate(todo):
                entries[ids[i]] = (hashes[i], new[k])
        for pid in removed:
            del entries[pid]
        _write_disk(model_name, ids, entries)
        with _cache_lock:
            _cache[model_name] = entries
        return len(todo)


def build_embeddings(df, model_name=DEFAULT_MODEL):
    """Full rebuild (kept for run_search_eval and --full)."""
    sync_embeddings(df, model_name, force=True)
    return load_embeddings(df, model_name)


def load_embeddings(df, model_name=DEFAULT_MODEL):
    """Matrix aligned to df rows. Products not embedded yet get a zero row (no semantic score)."""
    entries = _store(model_name)
    if not entries:
        print(f"[embeddings] nothing built yet for {model_name}; the watcher will build it.")
        return None
    zero = np.zeros(len(next(iter(entries.values()))[1]), dtype=np.float32)
    return np.stack([entries[p][1] if p in entries else zero for p in df["product_id"]])


def start_auto_sync(get_df, model_name=DEFAULT_MODEL, interval=None, on_update=None):
    """Background thread: every `interval` s, embed whatever is new/changed in the products table."""
    interval = interval or int(os.getenv("EMBED_SYNC_SECONDS", "1800"))

    def loop():
        last_sig = None
        while True:
            try:
                d = get_df()
                n = sync_embeddings(d, model_name)
                sig = hash(tuple(d["product_id"]))
                if on_update and (n or (last_sig is not None and sig != last_sig)):
                    on_update()
                last_sig = sig
                if n:
                    print(f"[embeddings] auto-embedded {n} new/changed products")
            except Exception as e:           # never let the watcher die
                print(f"[embeddings] auto-sync error: {e}")
            time.sleep(interval)
    t = threading.Thread(target=loop, daemon=True, name="embedding-watcher")
    t.start()
    return t


@lru_cache(maxsize=512)
def _embed_query_cached(model_name, text):
    model = _get_model(model_name)
    fn = getattr(model, "query_embed", model.embed)
    return _normalise(next(iter(fn([text]))))


def embed_query(text, model_name=DEFAULT_MODEL):
    return _embed_query_cached(model_name, text.strip().lower())


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
    from sqlalchemy import text as sql
    from src.database import engine
    args = sys.argv[1:]
    names = [a for a in args if not a.startswith("--")]
    name = names[0] if names else DEFAULT_MODEL
    d = pd.read_sql(sql("SELECT * FROM products"), engine)
    n = sync_embeddings(d, name, force="--full" in args)
    print(f"Embedded {n} products for {name}. Total {len(d)}.")