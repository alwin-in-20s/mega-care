import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import ProductCard from "../components/ProductCard";

function Row({ title, subtitle, items, loading, empty, right }) {
  return (
    <section className="max-w-7xl mx-auto px-4 py-10">
      <div className="flex items-end justify-between mb-6">
        <div>
          <h2 className="text-2xl">{title}</h2>
          {subtitle && <p className="text-sm text-neutral-500 mt-1">{subtitle}</p>}
        </div>
        {right}
      </div>
      {loading ? (
        <p className="text-sm text-neutral-400">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-neutral-500">{empty}</p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-8">
          {items.map((p) => <ProductCard key={p.product_id} p={p} />)}
        </div>
      )}
    </section>
  );
}

export default function Home() {
  const [q, setQ] = useState("");
  const [cats, setCats] = useState([]);
  const [rec, setRec] = useState({ mode: "community", items: [] });
  const [recLoading, setRecLoading] = useState(true);
  const [sort, setSort] = useState("engagement");
  const [top, setTop] = useState([]);
  const [topLoading, setTopLoading] = useState(true);
  const nav = useNavigate();

  useEffect(() => {
    api.categories().then((d) => setCats(Array.isArray(d) ? d : [])).catch(() => {});
    api.recommended(12).then(setRec).catch(() => {}).finally(() => setRecLoading(false));
  }, []);

  useEffect(() => {
    setTopLoading(true);
    api.top(sort).then((d) => setTop(Array.isArray(d) ? d : [])).catch(() => setTop([])).finally(() => setTopLoading(false));
  }, [sort]);

  const submit = (e) => {
    e.preventDefault();
    if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  const recTitle = rec.mode === "community" ? "Popular right now" : "Recommended for you";
  const recSub =
    rec.mode === "onboarding" ? "Picked from the categories you chose"
    : rec.mode === "personal" ? "Based on what you like"
    : "Loved by our community";

  return (
    <div>
      {/* hero: plain text, search, category chips */}
      <section className="max-w-3xl mx-auto px-4 py-14 text-center">
        <h1 className="text-4xl md:text-5xl">Skincare, chosen for you</h1>
        <p className="text-neutral-500 mt-3">Search by product, brand or need, e.g. “serum under ₹2000”.</p>
        <form onSubmit={submit} className="mt-6">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="What are you looking for?"
            className="w-full border border-neutral-300 rounded-full px-5 py-3 text-sm focus:outline-none focus:border-black"
          />
        </form>
        <div className="flex flex-wrap justify-center gap-2 mt-5">
          {cats.map((c) => (
            <Link
              key={c.category}
              to={`/search?category=${encodeURIComponent(c.category)}`}
              className="border border-neutral-300 rounded-full px-4 py-1.5 text-xs tracking-widest uppercase hover:border-black"
            >
              {c.category}
            </Link>
          ))}
        </div>
      </section>

      <Row
        title={recTitle}
        subtitle={recSub}
        items={rec.items}
        loading={recLoading}
        empty="Nothing to show yet."
      />

      <Row
        title="Top choices"
        subtitle="Ranked by real Mega Care shoppers"
        items={top}
        loading={topLoading}
        empty="No community picks yet. Like, rate or buy products to build this list."
        right={
          <div className="flex text-xs tracking-widest uppercase border border-neutral-300 rounded-full overflow-hidden">
            {[["engagement", "Most liked"], ["rated", "Top rated"]].map(([v, label]) => (
              <button
                key={v}
                onClick={() => setSort(v)}
                className={`px-4 py-2 ${sort === v ? "bg-black text-white" : "bg-white"}`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />
    </div>
  );
}