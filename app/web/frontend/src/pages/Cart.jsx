import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, inr } from "../lib/api";
import { useCart } from "../context/CartContext";
import PageShell, { Thumb, Empty } from "../components/PageShell";
import RoutineRow from "../components/RoutineRow";
import PageBar from "../components/PageBar";

export default function Cart() {
  const [cart, setCart] = useState({ items: [], total_inr: 0, item_count: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { setCount, count } = useCart();
  const nav = useNavigate();

  const apply = (c) => { setCart(c); setCount(c.item_count || 0); };

  useEffect(() => {
    api.cart().then(apply).catch((e) => setError(e.message)).finally(() => setLoading(false));
    // eslint-disable-next-line
  }, []);

  // Refetch the bag if something was added from a card below (count changes elsewhere).
  useEffect(() => {
    if (count != null && count !== cart.item_count) api.cart().then(apply).catch((e) => setError(e.message));
    // eslint-disable-next-line
  }, [count]);

  const ids = cart.items.map((i) => i.product_id).join(",");

  const run = async (fn) => { try { apply(await fn()); } catch (e) { setError(e.message); } };

  return (
    <PageShell title="Your bag" current={0}>
      <PageBar crumbs={[{ label: "Home", to: "/home" }, { label: "Bag" }]} />
      {error && <p className="text-sm text-red-600 mb-4">{error}</p>}
      {loading ? <p className="text-sm text-ink/40">Loading…</p>
        : cart.items.length === 0 ? <Empty text="Your bag is empty." to="/home" cta="Continue shopping" />
        : (
        <>
          <div className="grid md:grid-cols-3 gap-8">
            <ul className="md:col-span-2 space-y-4">
              {cart.items.map((it) => (
                <li key={it.product_id} className="flex gap-4 p-4 bg-white/80 rounded-2xl border border-petal/60">
                  <Link to={`/product/${it.product_id}`}><Thumb item={it} /></Link>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] tracking-widest uppercase text-ink/50">{it.brand}</p>
                    <Link to={`/product/${it.product_id}`} className="text-sm text-ink line-clamp-2">{it.name}</Link>
                    <p className="text-sm text-ink/70 mt-1">{inr(it.price_inr)}</p>
                    <div className="flex items-center gap-4 mt-3">
                      <div className="flex items-center border border-petal rounded-full text-sm bg-white">
                        <button className="px-3 py-1" onClick={() => run(() => api.setQty(it.product_id, Math.max(1, it.quantity - 1)))}>−</button>
                        <span className="px-2">{it.quantity}</span>
                        <button className="px-3 py-1" onClick={() => run(() => api.setQty(it.product_id, Math.min(20, it.quantity + 1)))}>+</button>
                      </div>
                      <button className="text-xs underline text-ink/50" onClick={() => run(() => api.removeFromCart(it.product_id))}>Remove</button>
                    </div>
                  </div>
                  <p className="text-sm text-ink">{inr((it.price_inr || 0) * it.quantity)}</p>
                </li>
              ))}
            </ul>

            <aside className="bg-white/90 rounded-2xl border border-petal/60 p-6 h-fit md:sticky md:top-24">
              <h2 className="text-xs tracking-widest uppercase text-ink/60">Order summary</h2>
              <div className="flex justify-between text-sm mt-4"><span>Items ({cart.item_count})</span><span>{inr(cart.total_inr)}</span></div>
              <div className="flex justify-between text-base mt-4 pt-4 border-t border-petal/60"><span>Total</span><span>{inr(cart.total_inr)}</span></div>
              <button onClick={() => nav("/checkout")}
                className="mt-6 w-full bg-rosewood text-white rounded-full py-3 text-xs tracking-widest uppercase">Checkout</button>
            </aside>
          </div>

          <RoutineRow key={ids} load={(s) => api.routineForCart(s)} />
        </>
      )}
    </PageShell>
  );
}