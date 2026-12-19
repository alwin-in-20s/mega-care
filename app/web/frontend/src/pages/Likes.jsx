import { useEffect, useState } from "react";
import { api } from "../lib/api";
import ProductCard from "../components/ProductCard";
import PageShell, { Empty } from "../components/PageShell";
import PageBar from "../components/PageBar";

export default function Likes() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.myLikes()
      .then((d) => setItems(Array.isArray(d) ? d : []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <PageShell title="Your likes" subtitle={items.length ? `${items.length} saved` : "Products you've saved"} max="max-w-7xl">
      <PageBar crumbs={[{ label: "Home", to: "/home" }, { label: "My likes" }]} />
      {loading ? <p className="text-sm text-ink/40">Loading…</p>
        : error ? <p className="text-sm text-red-600">{error}</p>
        : items.length === 0 ? <Empty text="Nothing saved yet. Tap ♡ on any product." to="/home" cta="Browse products" />
        : <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-8">
            {items.map((p) => <ProductCard key={p.product_id} p={p} />)}
          </div>}
    </PageShell>
  );
}