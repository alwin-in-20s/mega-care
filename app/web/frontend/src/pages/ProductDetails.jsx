import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, inr } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import ProductCard from "../components/ProductCard";
import ProductRow from "../components/ProductRow";
import RoutineRow from "../components/RoutineRow";
import ProductImage from "../components/ProductImage";
import PageBackground from "../components/PageBackground";
import Reveal from "../components/Reveal";
import PageBar from "../components/PageBar";
import { Button, Section, SectionHeader, Skeleton } from "../components/ui";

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
          className={`text-3xl leading-none transition hover:scale-110 ${n <= shown ? "text-gold" : "text-neutral-300"}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

function Row({ tone, title, items, slide = false }) {
  if (!items?.length) return null;
  return (
    <Section tone={tone}>
      <Reveal><SectionHeader title={title} /></Reveal>
      {slide ? (
        <ProductRow items={items} />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 md:gap-5">
          {items.map((p, i) => (
            <Reveal key={p.product_id} delay={(i % 5) * 80}>
              <ProductCard p={p} />
            </Reveal>
          ))}
        </div>
      )}
    </Section>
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
  const [fresh, setFresh] = useState([]);
  useEffect(() => {
    setP(null); setError(""); setQty(1); setFresh([]);
    window.scrollTo(0, 0);
    if (isAuthed) api.view(id).catch(() => {});
    api.product(id)
      .then((d) => { setP(d); setLiked(!!d.liked); setRating(d.user_rating ?? null); })
      .catch((e) => setError(e.message));
    api.productNewArrivals(id)
      .then((d) => { setFresh(d); api.logImpressions(crypto.randomUUID(), "product_page", d); })
      .catch(() => {});
  }, [id, isAuthed]);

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
    const next = prev === n ? null : n;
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

  if (!p) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10 grid md:grid-cols-2 gap-10">
        <Skeleton className="aspect-square rounded-3xl" />
        <div className="space-y-4">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    );
  }

  const highlights = toList(p.highlights);
  const ingredients = toList(p.ingredients);

  return (
    <div>
      <PageBar crumbs={[{ label: "Home", to: "/home" },
        { label: p.subcategory, to: `/search?category=${encodeURIComponent(p.subcategory)}` }, { label: p.name }]} />
      <PageBackground variant="mesh">
        <div className="max-w-7xl mx-auto px-4 pt-6 pb-14">
          <p className="text-xs text-neutral-500">
            <Link to="/home" className="underline">Home</Link> /{" "}
            <Link to={`/search?category=${encodeURIComponent(p.subcategory || "")}`} className="underline">{p.subcategory}</Link>
          </p>

          <div className="grid md:grid-cols-2 gap-10 md:gap-14 mt-6">
            {/* image: stays in view while the details scroll */}
            <div className="md:sticky md:top-44 self-start">
              <Reveal>
                <div className="relative">
                  <ProductImage product={p} priority className="rounded-3xl shadow-xl ring-1 ring-white" />
                  {p.is_new_arrival && (
                    <span className="absolute top-4 left-4 bg-ink text-white text-[10px] tracking-widest uppercase px-3 py-1 rounded-full">
                      New arrival
                    </span>
                  )}
                </div>
              </Reveal>
            </div>

            {/* details card */}
            <Reveal delay={150}>
              <div className="bg-white/90 backdrop-blur rounded-3xl shadow-xl border border-white p-8 md:p-10">
                <p className="text-xs tracking-widest uppercase text-neutral-500">{p.brand}</p>
                <h1 className="font-serif text-3xl md:text-4xl mt-2">{p.name}</h1>
                {p.size && <p className="text-sm text-neutral-500 mt-1">{p.size}</p>}

                <p className="text-2xl mt-5">{inr(p.price_inr)}</p>

                <p className="text-sm text-neutral-500 mt-2">
                  {p.rating_count > 0
                    ? <><span className="text-gold">★</span> {p.rating_avg?.toFixed(1)} ({p.rating_count} rating{p.rating_count === 1 ? "" : "s"})</>
                    : "No ratings yet"}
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
                    <div className="flex items-center border border-neutral-200 rounded-full bg-white">
                      <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="px-4 py-3 hover:text-rosewood">−</button>
                      <span className="px-2 text-sm w-6 text-center">{qty}</span>
                      <button onClick={() => setQty((q) => Math.min(20, q + 1))} className="px-4 py-3 hover:text-rosewood">+</button>
                    </div>
                    <Button onClick={addToBag} className="flex-1 rounded-full py-3.5">
                      {added ? "Added ✓" : "Add to Bag"}
                    </Button>
                    <button
                      onClick={toggleLike}
                      aria-label="Like"
                      className={`w-12 h-12 rounded-full border border-neutral-200 bg-white text-xl hover:bg-blush transition ${liked ? "text-rosewood" : ""}`}
                    >
                      {liked ? "♥" : "♡"}
                    </button>
                  </div>
                )}
                {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
                {p.purchased && <p className="text-xs text-neutral-500 mt-3">You have purchased this before.</p>}

                {highlights.length > 0 && (
                  <div className="mt-8">
                    <h2 className="text-xs tracking-widest uppercase mb-3 font-sans">Highlights</h2>
                    <div className="flex flex-wrap gap-2">
                      {highlights.map((h) => (
                        <span key={h} className="bg-blush/70 rounded-full px-3 py-1 text-xs">{h}</span>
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
            </Reveal>
          </div>
        </div>
      </PageBackground>

      <RoutineRow key={id} tone="blush" load={(s) => api.routineForProduct(id, s)} />
      <Row tone="white" title="Similar products" items={p.similar} slide />
      <Row tone="blush" title="Customers also liked" items={p.also_liked} slide />
      <Row tone="white" title="New arrivals" items={fresh} slide />
    </div>
  );
}