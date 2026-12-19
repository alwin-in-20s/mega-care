import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";

const SOURCE = {
  browse: "New arrivals row (Home)",
  for_you: "New for you row (Home)",
  routine: "Complete your routine",
  recommended: "Recommended for you",
  product_page: "Product page (new arrivals row)",
};

export default function NewArrivals() {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [only, setOnly] = useState("all");

  useEffect(() => { api.adminNewArrivals().then(setD).catch((e) => setError(e.message)); }, []);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!d) return <p className="text-neutral-500">Loading…</p>;

  const list = d.products.filter((p) =>
    only === "all" ? true : only === "shown" ? p.impressions > 0 : p.impressions === 0);
  const shown = d.products.length - d.never_shown;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl">New arrivals</h1>
        <p className="text-neutral-600 mt-2 max-w-2xl">
          Do new products get seen, and do people like them once they see them? A like rate is the share of
          shoppers who liked or bought the product after it was first shown to them.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-neutral-200 p-5">
          <p className="text-3xl font-serif">{d.products.length}</p>
          <p className="text-sm text-neutral-600 mt-1">new products in the catalog</p>
        </div>
        <div className="bg-white rounded-2xl border border-neutral-200 p-5">
          <p className="text-3xl font-serif">{shown}</p>
          <p className="text-sm text-neutral-600 mt-1">have been shown to at least one shopper</p>
        </div>
        <div className="bg-white rounded-2xl border border-neutral-200 p-5">
          <p className="text-3xl font-serif">{d.never_shown}</p>
          <p className="text-sm text-neutral-600 mt-1">never shown yet</p>
        </div>
      </div>

      <section>
        <h2 className="text-xs tracking-widest uppercase text-neutral-500 mb-3">Where they were shown</h2>
        {d.by_source.length === 0
          ? <p className="text-sm text-neutral-500">Nothing logged yet. Open Home as a shopper to generate views.</p>
          : (
          <table className="w-full text-sm bg-white rounded-2xl border border-neutral-200 overflow-hidden">
            <thead className="text-left text-xs uppercase tracking-widest text-neutral-500">
              <tr><th className="p-3">Place</th><th className="p-3">Times shown</th><th className="p-3">Different products</th></tr>
            </thead>
            <tbody>
              {d.by_source.map((s) => (
                <tr key={s.source} className="border-t border-neutral-100">
                  <td className="p-3">{SOURCE[s.source] || s.source}</td>
                  <td className="p-3">{s.impressions}</td>
                  <td className="p-3">{s.products}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs tracking-widest uppercase text-neutral-500">Each new product</h2>
          <select value={only} onChange={(e) => setOnly(e.target.value)}
                  className="bg-white border border-neutral-200 rounded-full px-3 py-1.5 text-xs">
            <option value="all">All</option>
            <option value="shown">Shown</option>
            <option value="never">Never shown</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm bg-white rounded-2xl border border-neutral-200 overflow-hidden">
            <thead className="text-left text-xs uppercase tracking-widest text-neutral-500">
              <tr>
                <th className="p-3">Product</th><th className="p-3">Type</th><th className="p-3">Added</th>
                <th className="p-3">Times shown</th><th className="p-3">Shoppers reached</th>
                <th className="p-3">Liked or bought</th><th className="p-3">Like rate</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.product_id} className="border-t border-neutral-100">
                  <td className="p-3">
                    <Link to={`/product/${p.product_id}`} className="underline">{p.name}</Link>
                    <span className="block text-xs text-neutral-500">{p.brand}</span>
                  </td>
                  <td className="p-3">{p.product_type || "–"}</td>
                  <td className="p-3">{p.arrived_at ? String(p.arrived_at).slice(0, 10) : "–"}</td>
                  <td className="p-3">{p.impressions}</td>
                  <td className="p-3">{p.users_exposed}</td>
                  <td className="p-3">{p.converted}</td>
                  <td className="p-3">{p.like_rate == null ? "–" : `${Math.round(p.like_rate * 100)}%`}</td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr><td colSpan={7} className="p-6 text-center text-neutral-500">Nothing to show.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-neutral-500 mt-3">
          A dash means nobody has seen it yet. Rates from only a few shoppers are not reliable.
        </p>
      </section>
    </div>
  );
}