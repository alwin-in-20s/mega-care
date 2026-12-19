import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, inr } from "../lib/api";
import PageShell, { Thumb, Empty } from "../components/PageShell";
import PageBar from "../components/PageBar";

const RATE = 88;   // only used if the backend still returns USD totals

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
    <PageShell title="Your orders" max="max-w-4xl">
      <PageBar crumbs={[{ label: "Home", to: "/home" }, { label: "My orders" }]} />
      {loading ? <p className="text-sm text-ink/40">Loading…</p>
        : error ? <p className="text-sm text-red-600">{error}</p>
        : orders.length === 0 ? <Empty text="No orders yet." to="/home" cta="Start shopping" />
        : (
        <ul className="space-y-5">
          {orders.map((o) => {
            const id = o.order_id ?? o.id;
            const date = o.created_at ? new Date(o.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";
            return (
              <li key={id} className="bg-white/90 rounded-2xl border border-petal/60 p-6">
                <div className="flex justify-between text-sm">
                  <span className="text-ink">Order #{id}</span>
                  <span className="text-ink/50">{date}</span>
                </div>
                <ul className="mt-4 space-y-3 text-sm">
                  {(o.items || []).map((it, i) => (
                    <li key={i} className="flex items-center gap-3">
                      <Thumb item={it} size="w-12 h-12" />
                      <Link to={`/product/${it.product_id}`} className="flex-1 min-w-0 truncate hover:underline">{it.name || it.product_id}</Link>
                      <span className="text-ink/60">× {it.quantity}</span>
                    </li>
                  ))}
                </ul>
                {money(o) != null && (
                  <p className="text-sm mt-4 pt-4 border-t border-petal/60 flex justify-between">
                    <span>Total</span><span>{inr(money(o))}</span>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </PageShell>
  );
}