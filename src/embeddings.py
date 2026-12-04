"""
Product embeddings for semantic search.

Build once:   python -m src.embeddings [model_name]
Runtime:      load_embeddings(df) -> matrix aligned to df rows, or None if not built / stale
              embed_query(text)   -> normalised vector
"""
import hashlib
import json
import sys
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


def build_embeddings(df, model_name=DEFAULT_MODEL):
    texts = [product_text(r) for _, r in df.iterrows()]
    vecs = _normalise(np.array(list(_get_model(model_name).embed(texts, batch_size=64))))
    npy, meta = _paths(model_name)
    MODELS_DIR.mkdir(exist_ok=True)
    np.save(npy, vecs)
    meta.write_text(json.dumps({
        "model": model_name,
        "ids": list(df["product_id"]),
        "text_hashes": {pid: _hash(t) for pid, t in zip(df["product_id"], texts)},
    }))
    return vecs


def load_embeddings(df, model_name=DEFAULT_MODEL):
    """Matrix whose rows line up with df rows. None (with a message) if missing or out of date."""
    npy, meta_path = _paths(model_name)
    if not npy.exists() or not meta_path.exists():
        print(f"[embeddings] not built for {model_name}. Run: python -m src.embeddings {model_name}")
        return None
    meta = json.loads(meta_path.read_text())
    vecs = np.load(npy)
    pos = {pid: i for i, pid in enumerate(meta["ids"])}
    rows, stale = [], 0
    for pid, (_, r) in zip(df["product_id"], df.iterrows()):
        if pid not in pos or meta["text_hashes"].get(pid) != _hash(product_text(r)):
            stale += 1
        else:
            rows.append(pos[pid])
    if stale:
        print(f"[embeddings] {stale} products are new or changed. Rebuild: python -m src.embeddings {model_name}")
        return None
    return vecs[rows]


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
    name = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_MODEL
    d = pd.read_sql(sql("SELECT * FROM products"), engine)
    v = build_embeddings(d, name)
    print(f"Saved {v.shape[0]} x {v.shape[1]} embeddings for {name} to {_paths(name)[0]}")