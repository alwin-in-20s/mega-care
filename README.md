# Mega Care: Skincare Recommendation System

A full-stack skincare shop with a **hybrid recommender** (content-based + collaborative), **semantic search**, and a simulated cart and checkout. Products come from the Sephora catalog (2,002 skincare items), prices are shown in rupees, and every recommendation is learned from the real users of the app.

## Features

- **Personalised "Recommended for you":** starts from the categories picked at signup, then adapts to likes, ratings and purchases.
- **Top choices:** ranked only by real app users' engagement, never by Sephora's own likes or ratings.
- **Similar products and "People also liked"** on every product page.
- **Semantic search:** keyword and embedding search combined, with price and brand parsing (for example "serum under ₹2000").
- **Instant likes and star ratings**, with no save button.
- **Cart, Indian-format checkout, order history** (simulated payment, no money taken).
- **Mega Care web UI** (React) and a **Streamlit** app for quick testing.

## How the recommender works

| Part | File | What it does |
|---|---|---|
| Content-based | `src/content_model.py` | Turns product text (name, brand, highlights, ingredients) into TF-IDF vectors; similar text means similar products. Works for new users and new products. |
| Collaborative | `src/collaborative_model.py` | Item-item cosine similarity with shrinkage on user behaviour: "users who liked A also liked B". |
| Hybrid | `src/hybrid.py` | Blends both lists by weighted rank fusion. |
| Popularity | `src/popularity.py` | Community "Top choices" built from real user engagement. |
| Search | `src/search.py`, `src/embeddings.py` | Keyword match + semantic similarity (BGE-small embeddings), plus a light personal boost. |

**Interaction weights:** purchase = 3, like = 2, view = 0.5. Ratings of 3, 4 and 5 count as 1, 2 and 3. Ratings of 1 or 2 are dislikes, and the product is hidden for that user.

**Hybrid weight:** `alpha = 0.7 × min(1, user's interactions / 10) × min(1, active users / 20)`
A new user has alpha near 0, so content and community results dominate. Collaborative results take over as the user and the community grow.

**What a user sees** (`/api/recommendations` modes):
1. `onboarding`: random products from the chosen categories
2. `browse`: a random mix before any signal exists
3. `community`: top choices from other users
4. `personal`: the full hybrid blend

## Tech stack

- **Backend:** FastAPI, SQLAlchemy, JWT auth
- **Database:** PostgreSQL
- **ML / search:** scikit-learn (TF-IDF), fastembed (BAAI/bge-small-en-v1.5), NumPy, pandas
- **Frontend:** React, Vite, Tailwind CSS v4, react-router
- **Testing UI:** Streamlit
- **Deployment:** Render (web service, static site, Postgres)

## Project structure

```
Skincare recommendation/
├── app/
│   ├── streamlit_app.py          # Streamlit test UI
│   └── web/
│       ├── backend/main.py       # FastAPI app (all /api routes)
│       └── frontend/             # React + Vite + Tailwind UI
├── src/
│   ├── config.py                 # settings from .env
│   ├── database.py               # SQLAlchemy engine
│   ├── auth.py                   # password hashing, JWT
│   ├── clean_catalog.py          # raw CSV -> cleaned CSV
│   ├── content_model.py          # TF-IDF similarity
│   ├── collaborative_model.py    # item-item collaborative model
│   ├── hybrid.py                 # blend of both
│   ├── popularity.py             # community top choices
│   ├── embeddings.py             # semantic vectors
│   ├── search.py                 # hybrid keyword + semantic search
│   ├── interactions.py           # likes, ratings, purchases
│   ├── orders.py                 # cart and checkout
│   └── evaluation.py             # search and recommender evaluation
├── db/
│   ├── migrations/               # 001 ... 009 SQL files
│   ├── migrate.py                # runs migrations
│   ├── load_catalog.py           # loads products
│   ├── update_catalog_fields.py  # extra product fields
│   ├── fetch_images.py           # collects image URLs
│   └── load_images.py            # stores image URLs
├── data/raw/product_info.csv     # raw dataset (not in git)
├── data/processed/               # cleaned data (not in git)
├── models/                       # embeddings, TF-IDF (small files are committed)
├── notebooks/                    # EDA, model comparison
├── tests/
├── requirements.txt
└── .env                          # secrets (never commit)
```

## Run it locally

### 1. Setup

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

Create `.env` in the project root:

```
DATABASE_URL=postgresql://user:password@localhost:5432/dbname
JWT_SECRET=<long random string>
CORS_ORIGINS=http://localhost:5173
INR_PER_USD=88
```

Old-style `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_NAME` still work if `DATABASE_URL` is not set.

### 2. Build the database and models (once)

Put the raw dataset at `data/raw/product_info.csv`, then run in order:

```powershell
python src/clean_catalog.py
python db/migrate.py
python db/load_catalog.py
python db/update_catalog_fields.py
python db/load_images.py
python -m src.embeddings
python -c "from src import content_model; content_model.build()"
```

`db/load_images.py` needs `data/raw/product_images.jsonl`, which `db/fetch_images.py` produces.

### 3. Start the app

```powershell
# terminal 1: backend
uvicorn app.web.backend.main:app --reload --port 8000

# terminal 2: frontend
cd app/web/frontend
npm install
npm run dev
```

Open `http://localhost:5173`. API docs are at `http://localhost:8000/docs`.

Streamlit test UI (optional):

```powershell
streamlit run app/streamlit_app.py
```

### 4. Tests

```powershell
pytest
```

## Deploy on Render

1. **Database:** create a Postgres instance (Singapore region). Load the data from your PC using its **External** URL as `DATABASE_URL` (run the Step 2 database scripts), then restore your local `.env`.
2. **Backend:** create a Web Service from this repo.
   - Build: `pip install -r requirements.txt`
   - Start: `uvicorn app.web.backend.main:app --host 0.0.0.0 --port $PORT`
   - Environment: `DATABASE_URL` (**Internal** URL), `JWT_SECRET`, `INR_PER_USD`, `PYTHON_VERSION`, `CORS_ORIGINS`
3. **Frontend:** create a Static Site.
   - Root directory: `app/web/frontend`
   - Build: `npm install && npm run build`
   - Publish directory: `dist`
   - Rewrite rules, in this order: `/api/*` to `https://<backend>.onrender.com/api/*`, then `/*` to `/index.html`
4. Put the frontend URL into the backend's `CORS_ORIGINS`.

`models/product_embeddings.npy`, `models/product_embeddings_meta.json` and `models/tfidf_vectorizer.pkl` must be committed (`git add -f`), because `models/` is in `.gitignore` and Render's filesystem is not persistent.

## API overview

All routes start with `/api`.

| Area | Routes |
|---|---|
| Auth | register, login (returns `token`) |
| Catalog | `/categories`, `/products/search`, `/products/top`, product detail |
| Personalisation | `/recommendations`, `/me/categories`, `/me/likes` |
| Actions | `/likes/{id}`, `/ratings/{id}` |
| Shopping | `/cart`, `/checkout`, `/orders` |

Full details with request and response shapes are on `/docs`.

## Status

- Catalog, auth, content model, collaborative model, hybrid blend, semantic search, web UI, cart, checkout and orders are built.
- Deployed on Render (free tier).

## Known limitations

- Only **760 of 2,002** products have images. The rest are discontinued on Sephora and show a placeholder.
- The collaborative model needs real users. With few accounts, results are mostly content-based and community-based.
- Render free tier: the backend sleeps after 15 minutes idle (the first request takes about a minute), and free Postgres expires after 30 days.
- Search tuning (`SEM_MIN`, weights, TF-IDF vs embeddings for similar products) is still pending.

## Roadmap

- Leave-one-out hit@10 evaluation (popularity vs content vs collaborative vs hybrid) and `tests/test_hybrid.py`
- Indian skincare catalog as a second catalog
- Move embeddings to pgvector
- Recommended / Top choices tuning with more real users