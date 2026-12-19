import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import ProductCard, { ProductCardSkeleton } from "../components/ProductCard";
import PageBackground from "../components/PageBackground";
import Reveal from "../components/Reveal";
import PageBar from "../components/PageBar";
import { Button, EmptyState } from "../components/ui";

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
    <span className="inline-flex items-center gap-2 bg-white border border-neutral-200 rounded-full px-3 py-1 text-xs shadow-sm">
      {label}
      {onRemove && (
        <button onClick={onRemove} aria-label={`Remove ${label}`} className="text-neutral-400 hover:text-rosewood">×</button>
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
    setBrands(new Set());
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
      if (newOnly && !p.is_new_arrival) return false;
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
                <input type="radio" name="band" className="accent-rosewood" checked={band === id} onChange={() => setBand(id)} />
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
                <input type="checkbox" className="accent-rosewood" checked={brands.has(b)} onChange={() => toggleBrand(b)} />
                {b}
              </label>
            </li>
          ))}
        </ul>
      </div>

      <label className="flex items-center gap-2 cursor-pointer">
        <input type="checkbox" className="accent-rosewood" checked={newOnly} onChange={(e) => setNewOnly(e.target.checked)} />
        New arrivals only
      </label>
    </div>
  );

  return (
    <div>
      <PageBar crumbs={[{ label: "Home", to: "/home" }, { label: category && category !== "All" ? category : "Search" }]} />
      {/* header strip */}
      <PageBackground variant="mesh">
        <div className="max-w-7xl mx-auto px-4 py-12 md:py-16">
          <Reveal>
            <p className="text-xs tracking-[0.3em] uppercase text-neutral-500 mb-3">{q ? "Search results" : "Browse"}</p>
            <h1 className="font-serif text-4xl md:text-5xl">
              {q ? <>“{q}”</> : category !== "All" ? category : "All products"}
            </h1>
            {!loading && (
              <p className="mt-3 text-neutral-600">
                {shown.length} product{shown.length === 1 ? "" : "s"}
              </p>
            )}
          </Reveal>
        </div>
      </PageBackground>

      {/* results */}
      <div className="bg-cream dots-bg">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {q && <Chip label={`Search: ${q}`} onRemove={() => setParam("q", "")} />}
              {category !== "All" && <Chip label={category} onRemove={() => setParam("category", "")} />}
              {Object.entries(applied).map(([k, v]) => (
                <Chip key={k} label={`${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`} />
              ))}
              {band !== "any" && <Chip label={bandLabel} onRemove={() => setBand("any")} />}
              {[...brands].map((b) => <Chip key={b} label={b} onRemove={() => toggleBrand(b)} />)}
              {newOnly && <Chip label="New arrivals" onRemove={() => setNewOnly(false)} />}
              {hasFilters && (
                <button onClick={clearAll} className="text-xs underline text-neutral-500">Clear filters</button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowFilters(true)}
                className="md:hidden bg-white border border-neutral-200 rounded-full px-4 py-2 text-xs tracking-widest uppercase shadow-sm"
              >
                Filters
              </button>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="bg-white border border-neutral-200 rounded-full px-4 py-2 text-xs tracking-widest uppercase shadow-sm"
              >
                {Object.entries(SORTS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </div>
          </div>

          <div className="flex gap-8 mt-8 items-start">
            {/* desktop filter card */}
            <aside className="hidden md:block w-60 shrink-0 sticky top-44 bg-white rounded-2xl border border-neutral-100 shadow-sm p-6">
              {Filters}
            </aside>

            {/* mobile filter panel */}
            {showFilters && (
              <div className="md:hidden fixed inset-0 z-50 bg-white p-6 overflow-y-auto">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="font-serif text-2xl">Filters</h2>
                  <button onClick={() => setShowFilters(false)} className="text-3xl leading-none">×</button>
                </div>
                {Filters}
                <Button onClick={() => setShowFilters(false)} className="mt-8 w-full rounded-full">
                  Show {shown.length} products
                </Button>
              </div>
            )}

            <div className="flex-1 min-w-0">
              {loading ? (
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
                  {Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)}
                </div>
              ) : error ? (
                <p className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-3">{error}</p>
              ) : shown.length === 0 ? (
                <div>
                  <EmptyState
                    title="No products match"
                    text="Try a different search or loosen your filters."
                    to="/home"
                    action="Back to home"
                  />
                  {hasFilters && (
                    <div className="text-center -mt-10 pb-10">
                      <button onClick={clearAll} className="text-sm underline text-neutral-500">Clear filters</button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
                  {shown.map((p, i) => (
                    <Reveal key={p.product_id} delay={(i % 4) * 70}>
                      <ProductCard p={p} priority={i < 4} />
                    </Reveal>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}