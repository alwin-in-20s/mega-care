import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, inr } from "../lib/api";

const RATE = 88;   // only used if the backend still returns USD totals; keep in sync with INR_PER_USD

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.orders()
      .then((d) => setOrders(Array.isArray(d) ? d : d.orders || []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const money = (o) =>
    o.total_inr ?? (o.total_usd != null ? Math.round(o.total_usd * RATE) : o.total != null ? Math.round(o.total * RATE) : null);

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <h1 className="text-3xl">Your orders</h1>
      {loading ? (
        <p className="text-sm text-neutral-400 mt-6">Loading…</p>
      ) : error ? (
        <p className="text-sm text-red-600 mt-6">{error}</p>
      ) : orders.length === 0 ? (
        <p className="text-sm text-neutral-500 mt-6">
          No orders yet. <Link to="/" className="underline">Start shopping</Link>
        </p>
      ) : (
        <ul className="mt-8 space-y-6">
          {orders.map((o) => {
            const id = o.order_id ?? o.id;
            const date = o.created_at ? new Date(o.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";
            return (
              <li key={id} className="border border-neutral-200 p-6">
                <div className="flex justify-between text-sm">
                  <span>Order #{id}</span>
                  <span className="text-neutral-500">{date}</span>
                </div>
                <ul className="mt-4 space-y-2 text-sm">
                  {(o.items || []).map((it, i) => (
                    <li key={i} className="flex justify-between gap-4">
                      <Link to={`/product/${it.product_id}`} className="underline">{it.name || it.product_id}</Link>
                      <span>× {it.quantity}</span>
                    </li>
                  ))}
                </ul>
                {money(o) != null && (
                  <p className="text-sm mt-4 pt-4 border-t border-neutral-200 flex justify-between">
                    <span>Total</span><span>{inr(money(o))}</span>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}