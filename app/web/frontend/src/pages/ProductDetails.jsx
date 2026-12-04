import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, inr } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import ProductCard from "../components/ProductCard";

// Sephora text fields often look like "['Vegan', 'Good for: Dryness']"
const toList = (s) => {
  if (!s) return [];
  return String(s).replace(/^\[|\]$/g, "").split(/',\s*'|",\s*"/).map((x) => x.replace(/^['"]|['"]$/g, "").trim()).filter(Boolean);
};

function Stars({ value, onPick }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value || 0;
  return (
    <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          onMouseEnter={() => setHover(n)}
          onClick={() => onPick(n)}
          aria-label={`Rate ${n}`}
          className={`text-2xl leading-none ${n <= shown ? "text-black" : "text-neutral-300"}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

function Row({ title, items }) {
  if (!items?.length) return null;
  return (
    <section className="mt-14">
      <h2 className="text-2xl mb-6">{title}</h2>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-x-4 gap-y-8">
        {items.map((p) => <ProductCard key={p.product_id} p={p} />)}
      </div>
    </section>
  );
}

export default function ProductDetails() {
  const { id } = useParams();
  const { isAuthed } = useAuth();
  const { refresh } = useCart();
  const nav = useNavigate();
  const [p, setP] = useState(null);
  const [error, setError] = useState("");
  const [liked, setLiked] = useState(false);
  const [rating, setRating] = useState(null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setP(null); setError(""); setQty(1);
    window.scrollTo(0, 0);
    api.product(id)
      .then((d) => { setP(d); setLiked(!!d.liked); setRating(d.user_rating ?? null); })
      .catch((e) => setError(e.message));
  }, [id]);

  const needLogin = () => { nav("/login"); return false; };

  const toggleLike = async () => {
    if (!isAuthed) return needLogin();
    const next = !liked;
    setLiked(next);
    try { await (next ? api.like(id) : api.unlike(id)); } catch { setLiked(!next); }
  };

  const pickRating = async (n) => {
    if (!isAuthed) return needLogin();
    const prev = rating;
    const next = prev === n ? null : n;      // click the same star again to remove
    setRating(next);
    try { await (next ? api.rate(id, next) : api.unrate(id)); } catch { setRating(prev); }
  };

  const addToBag = async () => {
    if (!isAuthed) return needLogin();
    try {
      await api.addToCart(id, qty);
      refresh();
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    } catch (e) { setError(e.message); }
  };

  if (error && !p) return <div className="max-w-3xl mx-auto px-4 py-16 text-red-600 text-sm">{error}</div>;
  if (!p) return <div className="max-w-3xl mx-auto px-4 py-16 text-sm text-neutral-400">Loading…</div>;

  const highlights = toList(p.highlights);
  const ingredients = toList(p.ingredients);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <p className="text-xs text-neutral-500">
        <Link to="/" className="underline">Home</Link> /{" "}
        <Link to={`/search?category=${encodeURIComponent(p.subcategory || "")}`} className="underline">{p.subcategory}</Link>
      </p>

      <div className="grid md:grid-cols-2 gap-10 mt-6">
        <div className="relative aspect-square bg-neutral-100 flex items-center justify-center">
          <span className="font-serif text-8xl text-neutral-300">{(p.brand || "?")[0]}</span>
          {p.is_new && <span className="absolute top-3 left-3 bg-black text-white text-[10px] tracking-widest uppercase px-2 py-1">New</span>}
        </div>

        <div>
          <p className="text-xs tracking-widest uppercase text-neutral-500">{p.brand}</p>
          <h1 className="text-3xl mt-2">{p.name}</h1>
          {p.size && <p className="text-sm text-neutral-500 mt-1">{p.size}</p>}

          <p className="text-xl mt-4">{inr(p.price_inr)}</p>

          <p className="text-sm text-neutral-500 mt-2">
            {p.rating_count > 0 ? <>★ {p.rating_avg?.toFixed(1)} ({p.rating_count} rating{p.rating_count === 1 ? "" : "s"})</> : "No ratings yet"}
            {p.likes > 0 && <> · {p.likes} like{p.likes === 1 ? "" : "s"}</>}
          </p>

          <div className="mt-6">
            <p className="text-xs tracking-widest uppercase mb-2">{rating ? "Your rating" : "Rate this product"}</p>
            <Stars value={rating} onPick={pickRating} />
          </div>

          {!p.in_stock ? (
            <p className="mt-6 text-sm text-red-600">Out of stock</p>
          ) : (
            <div className="flex items-center gap-3 mt-8">
              <div className="flex items-center border border-neutral-300">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="px-3 py-3">−</button>
                <span className="px-3 text-sm">{qty}</span>
                <button onClick={() => setQty((q) => Math.min(20, q + 1))} className="px-3 py-3">+</button>
              </div>
              <button onClick={addToBag} className="flex-1 bg-black text-white py-3 text-sm tracking-widest uppercase">
                {added ? "Added ✓" : "Add to Bag"}
              </button>
              <button onClick={toggleLike} aria-label="Like" className="w-12 h-12 border border-neutral-300 text-xl">
                {liked ? "♥" : "♡"}
              </button>
            </div>
          )}
          {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
          {p.purchased && <p className="text-xs text-neutral-500 mt-3">You have purchased this before.</p>}

          {highlights.length > 0 && (
            <div className="mt-8">
              <h2 className="text-xs tracking-widest uppercase mb-3">Highlights</h2>
              <div className="flex flex-wrap gap-2">
                {highlights.map((h) => (
                  <span key={h} className="border border-neutral-300 rounded-full px-3 py-1 text-xs">{h}</span>
                ))}
              </div>
            </div>
          )}

          {ingredients.length > 0 && (
            <details className="mt-8 border-t border-neutral-200 pt-4">
              <summary className="text-xs tracking-widest uppercase cursor-pointer">Ingredients</summary>
              <p className="text-sm text-neutral-600 mt-3 leading-relaxed">{ingredients.join(", ")}</p>
            </details>
          )}
        </div>
      </div>

      <Row title="Similar products" items={p.similar} />
      <Row title="Customers also liked" items={p.also_liked} />
    </div>
  );
}