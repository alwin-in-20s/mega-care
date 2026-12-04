import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import ProductCard from "../components/ProductCard";

const PRICE_BANDS = [
  ["any", "Any price", 0, Infinity],
  ["u1000", "Under ₹1,000", 0, 1000],
  ["1to3", "₹1,000 – ₹3,000", 1000, 3000],
  ["3to6", "₹3,000 – ₹6,000", 3000, 6000],
  ["o6000", "Over ₹6,000", 6000, Infinity],
];

const SORTS = {
  relevance: "Relevance",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
  rating: "Top rated",
  name: "Name A–Z",
};

function Chip({ label, onRemove }) {
  return (
    <span className="inline-flex items-center gap-2 border border-neutral-300 rounded-full px-3 py-1 text-xs">
      {label}
      {onRemove && (
        <button onClick={onRemove} aria-label={`Remove ${label}`} className="text-neutral-500 hover:text-black">×</button>
      )}
    </span>
  );
}

export default function Search() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const category = params.get("category") || "All";

  const [items, setItems] = useState([]);
  const [applied, setApplied] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [sort, setSort] = useState("relevance");
  const [band, setBand] = useState("any");
  const [brands, setBrands] = useState(new Set());
  const [newOnly, setNewOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError("");
    const qs = new URLSearchParams({ q, category, limit: "60" }).toString();
    api.search(qs)
      .then((d) => { setItems(d.items || []); setApplied(d.applied || {}); })
      .catch((e) => { setItems([]); setError(e.message); })
      .finally(() => setLoading(false));
    setBrands(new Set());   // new search resets the brand filter
  }, [q, category]);

  const allBrands = useMemo(
    () => [...new Set(items.map((p) => p.brand).filter(Boolean))].sort(),
    [items]
  );

  const shown = useMemo(() => {
    const [, , lo, hi] = PRICE_BANDS.find((b) => b[0] === band);
    let out = items.filter((p) => {
      const price = p.price_inr ?? 0;
      if (price < lo || price >= hi) return false;
      if (brands.size && !brands.has(p.brand)) return false;
      if (newOnly && !p.is_new) return false;
      return true;
    });
    const by = {
      price_asc: (a, b) => (a.price_inr ?? 0) - (b.price_inr ?? 0),
      price_desc: (a, b) => (b.price_inr ?? 0) - (a.price_inr ?? 0),
      rating: (a, b) => (b.rating_avg ?? 0) - (a.rating_avg ?? 0),
      name: (a, b) => String(a.name).localeCompare(String(b.name)),
    }[sort];
    return by ? [...out].sort(by) : out;
  }, [items, band, brands, newOnly, sort]);

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    setParams(next);
  };
  const toggleBrand = (b) =>
    setBrands((prev) => {
      const n = new Set(prev);
      n.has(b) ? n.delete(b) : n.add(b);
      return n;
    });
  const clearAll = () => { setBand("any"); setBrands(new Set()); setNewOnly(false); };

  const bandLabel = PRICE_BANDS.find((b) => b[0] === band)[1];
  const hasFilters = band !== "any" || brands.size > 0 || newOnly;

  const Filters = (
    <div className="space-y-8 text-sm">
      <div>
        <h3 className="text-xs tracking-widest uppercase mb-3">Price</h3>
        <ul className="space-y-2">
          {PRICE_BANDS.map(([id, label]) => (
            <li key={id}>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="band" checked={band === id} onChange={() => setBand(id)} />
                {label}
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="text-xs tracking-widest uppercase mb-3">Brand</h3>
        <ul className="space-y-2 max-h-64 overflow-y-auto pr-2">
          {allBrands.map((b) => (
            <li key={b}>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={brands.has(b)} onChange={() => toggleBrand(b)} />
                {b}
              </label>
            </li>
          ))}
        </ul>
      </div>

      <label className="flex items-center gap-2 cursor-pointer">
        <input type="checkbox" checked={newOnly} onChange={(e) => setNewOnly(e.target.checked)} />
        New arrivals only
      </label>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl">
            {q ? <>Results for “{q}”</> : category !== "All" ? category : "All products"}
          </h1>
          {!loading && <p className="text-sm text-neutral-500 mt-1">{shown.length} product{shown.length === 1 ? "" : "s"}</p>}
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowFilters((s) => !s)}
            className="md:hidden border border-neutral-300 rounded-full px-4 py-2 text-xs tracking-widest uppercase"
          >
            Filters
          </button>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="border border-neutral-300 rounded-full px-4 py-2 text-xs tracking-widest uppercase bg-white"
          >
            {Object.entries(SORTS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </div>
      </div>

      {/* applied-filter chips */}
      <div className="flex flex-wrap items-center gap-2 mt-4">
        {q && <Chip label={`Search: ${q}`} onRemove={() => setParam("q", "")} />}
        {category !== "All" && <Chip label={category} onRemove={() => setParam("category", "")} />}
        {Object.entries(applied).map(([k, v]) => (
          <Chip key={k} label={`${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`} />
        ))}
        {band !== "any" && <Chip label={bandLabel} onRemove={() => setBand("any")} />}
        {[...brands].map((b) => <Chip key={b} label={b} onRemove={() => toggleBrand(b)} />)}
        {newOnly && <Chip label="New" onRemove={() => setNewOnly(false)} />}
        {hasFilters && (
          <button onClick={clearAll} className="text-xs underline text-neutral-500">Clear filters</button>
        )}
      </div>

      <div className="flex gap-10 mt-8">
        {/* desktop sidebar */}
        <aside className="hidden md:block w-56 shrink-0">{Filters}</aside>

        {/* mobile filter panel */}
        {showFilters && (
          <div className="md:hidden fixed inset-0 z-50 bg-white p-6 overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl">Filters</h2>
              <button onClick={() => setShowFilters(false)} className="text-2xl leading-none">×</button>
            </div>
            {Filters}
            <button
              onClick={() => setShowFilters(false)}
              className="mt-8 w-full bg-black text-white py-3 text-sm tracking-widest uppercase"
            >
              Show {shown.length} products
            </button>
          </div>
        )}

        <div className="flex-1">
          {loading ? (
            <p className="text-sm text-neutral-400">Loading…</p>
          ) : error ? (
            <p className="text-sm text-red-600">{error}</p>
          ) : shown.length === 0 ? (
            <div className="text-sm text-neutral-500">
              <p>No products match.</p>
              {hasFilters && <button onClick={clearAll} className="underline mt-2">Clear filters</button>}
              <p className="mt-2"><Link to="/" className="underline">Back to home</Link></p>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8">
              {shown.map((p) => <ProductCard key={p.product_id} p={p} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}