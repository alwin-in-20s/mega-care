import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, inr } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import ProductImage from "./ProductImage";
import { Skeleton } from "./ui";

export function ProductCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-neutral-100 overflow-hidden">
      <Skeleton className="aspect-square rounded-none" />
      <div className="p-4 space-y-2">
        <Skeleton className="h-3 w-1/2 mx-auto" />
        <Skeleton className="h-4 w-4/5 mx-auto" />
        <Skeleton className="h-4 w-1/3 mx-auto" />
      </div>
    </div>
  );
}

export default function ProductCard({ p, priority = false }) {
  const { qty, apply } = useCart();
  const [liked, setLiked] = useState(!!p.liked);
  const [added, setAdded] = useState(false);
  const { isAuthed } = useAuth();
  const nav = useNavigate();
  const inBag = qty[p.product_id] || 0;

  const toggleLike = async (e) => {
    e.preventDefault();
    if (!isAuthed) return nav("/login");
    const next = !liked;
    setLiked(next);
    try {
      await (next ? api.like(p.product_id) : api.unlike(p.product_id));
    } catch {
      setLiked(!next);
    }
  };

  const addToBag = async (e) => {
    e.preventDefault();
    if (!isAuthed) return nav("/login");
    try {
      apply(await api.addToCart(p.product_id, 1));   // backend returns the updated cart
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    } catch { /* ignore for now */ }
  };

  return (
    <Link
      to={`/product/${p.product_id}`}
      className="group flex flex-col h-full bg-white rounded-2xl border border-neutral-100 shadow-sm overflow-hidden
                 hover:shadow-xl hover:-translate-y-1 transition duration-300"
    >
      <div className="relative">
        <ProductImage product={p} priority={priority} />
        {p.is_new_arrival && (
          <span className="absolute top-3 left-3 bg-ink text-white text-[10px] tracking-widest uppercase px-2.5 py-1 rounded-full">
            New arrival
          </span>
        )}
        {inBag > 0 && (
          <span className="absolute bottom-3 left-3 bg-ink text-white text-[10px] tracking-widest uppercase px-2.5 py-1 rounded-full">
            {inBag} in bag
          </span>
        )}
        <button
          onClick={toggleLike}
          aria-label="Like"
          className={`absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 shadow flex items-center justify-center
                      text-lg hover:scale-110 transition ${liked ? "text-rosewood" : ""}`}
        >
          {liked ? "♥" : "♡"}
        </button>
      </div>

      <div className="px-4 pt-4 text-center flex-1">
        <p className="text-[11px] tracking-widest uppercase text-neutral-500 truncate">{p.brand}</p>
        <h3 className="text-sm mt-1 line-clamp-2 min-h-[2.5rem]">{p.name}</h3>
        <p className="text-xs text-neutral-500 mt-1 min-h-[1rem]">
          {p.rating_count > 0 && <><span className="text-gold">★</span> {p.rating_avg?.toFixed(1)} ({p.rating_count})</>}
        </p>
        <p className="text-sm font-medium mt-1">{inr(p.price_inr)}</p>
        <p className="text-[11px] text-neutral-400 mt-1 line-clamp-2 min-h-[1.75rem]">{p.reason}</p>
      </div>

      <div className="px-4 pb-4 pt-3">
        <button
          onClick={addToBag}
          className="w-full rounded-full border border-ink py-2 text-xs tracking-widest uppercase
                     hover:bg-ink hover:text-white transition active:scale-[.98]"
        >
          {added ? "Added ✓" : "Add to Bag"}
        </button>
      </div>
    </Link>
  );
}