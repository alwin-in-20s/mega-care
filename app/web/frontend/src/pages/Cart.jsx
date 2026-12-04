import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, inr } from "../lib/api";
import { useCart } from "../context/CartContext";

export default function Cart() {
  const [cart, setCart] = useState({ items: [], total_inr: 0, item_count: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { setCount } = useCart();
  const nav = useNavigate();

  const apply = (c) => { setCart(c); setCount(c.item_count || 0); };

  useEffect(() => {
    api.cart().then(apply).catch((e) => setError(e.message)).finally(() => setLoading(false));
    // eslint-disable-next-line
  }, []);

  const run = async (fn) => {
    try { apply(await fn()); } catch (e) { setError(e.message); }
  };

  if (loading) return <div className="max-w-4xl mx-auto px-4 py-16 text-sm text-neutral-400">Loading…</div>;

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="text-3xl">Your bag</h1>
      {error && <p className="text-sm text-red-600 mt-4">{error}</p>}

      {cart.items.length === 0 ? (
        <p className="text-sm text-neutral-500 mt-6">
          Your bag is empty. <Link to="/" className="underline">Continue shopping</Link>
        </p>
      ) : (
        <div className="grid md:grid-cols-3 gap-10 mt-8">
          <ul className="md:col-span-2 divide-y divide-neutral-200">
            {cart.items.map((it) => (
              <li key={it.product_id} className="flex gap-4 py-5">
                <Link to={`/product/${it.product_id}`} className="w-24 h-24 bg-neutral-100 flex items-center justify-center shrink-0">
                  <span className="font-serif text-3xl text-neutral-300">{(it.brand || "?")[0]}</span>
                </Link>
                <div className="flex-1">
                  <p className="text-[11px] tracking-widest uppercase text-neutral-500">{it.brand}</p>
                  <Link to={`/product/${it.product_id}`} className="text-sm">{it.name}</Link>
                  <p className="text-sm mt-1">{inr(it.price_inr)}</p>
                  <div className="flex items-center gap-4 mt-3">
                    <div className="flex items-center border border-neutral-300 text-sm">
                      <button className="px-3 py-1" onClick={() => run(() => api.setQty(it.product_id, Math.max(1, it.quantity - 1)))}>−</button>
                      <span className="px-3">{it.quantity}</span>
                      <button className="px-3 py-1" onClick={() => run(() => api.setQty(it.product_id, Math.min(20, it.quantity + 1)))}>+</button>
                    </div>
                    <button className="text-xs underline text-neutral-500" onClick={() => run(() => api.removeFromCart(it.product_id))}>
                      Remove
                    </button>
                  </div>
                </div>
                <p className="text-sm">{inr((it.price_inr || 0) * it.quantity)}</p>
              </li>
            ))}
          </ul>

          <aside className="border border-neutral-200 p-6 h-fit">
            <h2 className="text-xs tracking-widest uppercase">Order summary</h2>
            <div className="flex justify-between text-sm mt-4">
              <span>Items ({cart.item_count})</span>
              <span>{inr(cart.total_inr)}</span>
            </div>
            <div className="flex justify-between text-base mt-4 pt-4 border-t border-neutral-200">
              <span>Total</span>
              <span>{inr(cart.total_inr)}</span>
            </div>
            <button
              onClick={() => nav("/checkout")}
              className="mt-6 w-full bg-black text-white py-3 text-sm tracking-widest uppercase"
            >
              Checkout
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}