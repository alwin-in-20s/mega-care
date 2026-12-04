import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, inr } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function ProductCard({ p }) {
  const { refresh } = useCart();
  const [liked, setLiked] = useState(!!p.liked);
  const [added, setAdded] = useState(false);
  const { isAuthed } = useAuth();
  const nav = useNavigate();

  const toggleLike = async (e) => {
    e.preventDefault();
    if (!isAuthed) return nav("/login");
    const next = !liked;
    setLiked(next);                       // instant UI update
    try {
      await (next ? api.like(p.product_id) : api.unlike(p.product_id));
    } catch {
      setLiked(!next);                    // roll back on failure
    }
  };

  const addToBag = async (e) => {
    e.preventDefault();
    if (!isAuthed) return nav("/login");
    try {
      await api.addToCart(p.product_id, 1);
      refresh();
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    } catch { /* ignore for now */ }
  };

  return (
    <Link to={`/product/${p.product_id}`} className="group block">
      <div className="relative aspect-square bg-neutral-100 flex items-center justify-center">
        <span className="font-serif text-5xl text-neutral-300">{(p.brand || "?")[0]}</span>
        {p.is_new && (
          <span className="absolute top-2 left-2 bg-black text-white text-[10px] tracking-widest uppercase px-2 py-1">New</span>
        )}
        <button
          onClick={toggleLike}
          aria-label="Like"
          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center text-lg"
        >
          {liked ? "♥" : "♡"}
        </button>
      </div>

      <div className="pt-3 text-center">
        <p className="text-[11px] tracking-widest uppercase text-neutral-500">{p.brand}</p>
        <h3 className="text-sm mt-1 line-clamp-2 min-h-[2.5rem]">{p.name}</h3>
        {p.rating_count > 0 && (
          <p className="text-xs text-neutral-500 mt-1">★ {p.rating_avg?.toFixed(1)} ({p.rating_count})</p>
        )}
        <p className="text-sm mt-1">{inr(p.price_inr)}</p>
        {p.reason && <p className="text-[11px] text-neutral-400 mt-1 line-clamp-2">{p.reason}</p>}
      </div>

      <button
        onClick={addToBag}
        className="mt-3 w-full border border-black py-2 text-xs tracking-widest uppercase hover:bg-black hover:text-white transition"
      >
        {added ? "Added ✓" : "Add to Bag"}
      </button>
    </Link>
  );
}