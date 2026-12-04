import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import ProductCard from "../components/ProductCard";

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
    <div className="max-w-7xl mx-auto px-4 py-10">
      <h1 className="text-3xl">Your likes</h1>
      {loading ? (
        <p className="text-sm text-neutral-400 mt-6">Loading…</p>
      ) : error ? (
        <p className="text-sm text-red-600 mt-6">{error}</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-neutral-500 mt-6">
          Nothing here yet. <Link to="/" className="underline">Browse products</Link> and tap ♡ to save them.
        </p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-8 mt-8">
          {items.map((p) => <ProductCard key={p.product_id} p={p} />)}
        </div>
      )}
    </div>
  );
}