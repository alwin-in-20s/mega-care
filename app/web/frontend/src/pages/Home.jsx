import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import ProductCard, { ProductCardSkeleton } from "../components/ProductCard";
import PageBackground from "../components/PageBackground";
import Parallax from "../components/Parallax";
import Reveal from "../components/Reveal";
import { Section, EmptyState } from "../components/ui";

function Row({ tone, title, subtitle, items, loading, empty, right, priority = false }) {
  return (
    <Section tone={tone}>
      <Reveal>
        <div className="flex items-end justify-between gap-4 flex-wrap mb-8">
          <div>
            <h2 className="font-serif text-3xl">{title}</h2>
            {subtitle && <p className="mt-1 text-neutral-500">{subtitle}</p>}
          </div>
          {right}
        </div>
      </Reveal>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
          {Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)}
        </div>
      ) : items.length === 0 ? (
        <EmptyState title="Nothing here yet" text={empty} />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
          {items.map((p, i) => (
            <Reveal key={p.product_id} delay={(i % 4) * 80}>
              <ProductCard p={p} priority={priority && i < 4} />
            </Reveal>
          ))}
        </div>
      )}
    </Section>
  );
}

export default function Home() {
  const [q, setQ] = useState("");
  const viewId = useRef(crypto.randomUUID());
  const [nw, setNw] = useState({ for_you: [], browse: [] });
  const [nwLoading, setNwLoading] = useState(true);
  const [cats, setCats] = useState([]);
  const [rec, setRec] = useState({ mode: "community", items: [] });
  const [recLoading, setRecLoading] = useState(true);
  const [sort, setSort] = useState("engagement");
  const [top, setTop] = useState([]);
  const [topLoading, setTopLoading] = useState(true);
  const [bannerOff, setBannerOff] = useState(false);
  const nav = useNavigate();
  const { key } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setRecLoading(true);
    api.categories().then((d) => setCats(Array.isArray(d) ? d : [])).catch(() => {});
    api.recommended(12).then(setRec).catch(() => {}).finally(() => setRecLoading(false));
  }, [key]);

  useEffect(() => {
    viewId.current = crypto.randomUUID();
    setNwLoading(true);
    api.newArrivals().then((d) => {
      setNw(d);
      api.logImpressions(viewId.current, "for_you", d.for_you);
      api.logImpressions(viewId.current, "browse", d.browse);
    }).catch(() => {}).finally(() => setNwLoading(false));
  }, [key]);

  useEffect(() => {
    if (!recLoading) api.logImpressions(viewId.current, "recommended", rec.items);
  }, [recLoading, rec.items]);

  useEffect(() => {
    setTopLoading(true);
    api.top(sort).then((d) => setTop(Array.isArray(d) ? d : [])).catch(() => setTop([])).finally(() => setTopLoading(false));
  }, [sort, key]);

  const submit = (e) => {
    e.preventDefault();
    if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  const TITLES = {
    community: ["Popular right now", "Loved by our community"],
    discover: ["Discover", "A little of everything. Pick your interests for personal picks."],
    onboarding: ["Recommended for you", "Picked from the categories you chose"],
    personal: ["Recommended for you", "Based on what you like"],
  };
  const [recTitle, recSub] = TITLES[rec.mode] || TITLES.community;

  return (
    <div>
      {/* hero */}
      <PageBackground variant="glow">
        <section className="max-w-3xl mx-auto px-4 py-16 md:py-20 text-center relative">
          <Parallax speed={0.1} className="absolute right-4 top-6 hidden md:block pointer-events-none">
            <div className="w-24 h-24 rounded-full border border-rosewood/30 animate-float" />
          </Parallax>

          <Reveal>
            <p className="text-xs tracking-[0.3em] uppercase text-neutral-500 mb-4">Personalised skincare</p>
            <h1 className="font-serif text-4xl md:text-6xl leading-tight">Skincare, chosen for you</h1>
            <p className="text-neutral-600 mt-4">
              Search by product, brand or need, e.g. “serum under ₹2000”.
            </p>
          </Reveal>

          <Reveal delay={150}>
            <form onSubmit={submit} className="mt-8">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                maxLength={100}
                placeholder="What are you looking for?"
                className="w-full bg-white/90 backdrop-blur border border-neutral-200 rounded-full px-6 py-4 text-sm
                           shadow-md placeholder:text-neutral-400 focus:outline-none focus:border-rosewood
                           focus:ring-4 focus:ring-petal/30 transition"
              />
            </form>
          </Reveal>

          <Reveal delay={300}>
            <div className="flex flex-wrap justify-center gap-2 mt-6">
              {cats.map((c) => (
                <Link
                  key={c.category}
                  to={`/search?category=${encodeURIComponent(c.category)}`}
                  className="bg-white/80 border border-neutral-200 rounded-full px-4 py-1.5 text-xs tracking-widest uppercase
                             hover:bg-ink hover:text-white hover:border-ink transition"
                >
                  {c.category}
                </Link>
              ))}
            </div>
          </Reveal>
        </section>
      </PageBackground>

      {rec.mode === "discover" && !bannerOff && (
        <div className="bg-blush border-y border-neutral-200">
          <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-4 text-sm">
            <p className="text-neutral-700">Tell us what you love and we'll personalise this page.</p>
            <div className="flex items-center gap-4 shrink-0">
              <Link to="/onboarding" className="underline text-rosewood">Choose interests</Link>
              <button onClick={() => setBannerOff(true)} aria-label="Dismiss" className="text-neutral-400 hover:text-neutral-700">✕</button>
            </div>
          </div>
        </div>
      )}

      <Row
        tone="blush"
        title={recTitle}
        subtitle={recSub}
        items={rec.items}
        loading={recLoading}
        empty="Nothing to show yet."
        priority
      />

      {nw.for_you.length >= 5 && (
        <Row tone="white" title="New for you" subtitle="Fresh arrivals that match your taste"
             items={nw.for_you} loading={false} empty="" />
      )}
      {(nwLoading || nw.browse.length > 0) && (
        <Row tone="blush" title="New arrivals" subtitle="Just added to Mega Care"
             items={nw.browse} loading={nwLoading} empty="" />
      )}

      <Row
        tone="white"
        title="Top choices"
        subtitle="Ranked by real Mega Care shoppers"
        items={top}
        loading={topLoading}
        empty="No community picks yet. Like, rate or buy products to build this list."
        right={
          <div className="flex text-xs tracking-widest uppercase bg-white border border-neutral-200 rounded-full overflow-hidden shadow-sm">
            {[["engagement", "Most liked"], ["rated", "Top rated"]].map(([v, label]) => (
              <button
                key={v}
                onClick={() => setSort(v)}
                className={`px-5 py-2.5 transition ${sort === v ? "bg-ink text-white" : "hover:bg-blush"}`}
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