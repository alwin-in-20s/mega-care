import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";

const PARTS = [["recommended", "Recommended for you"], ["similar", "Similar products"], ["also", "Customers also liked"],
  ["top", "Top choices"], ["routine", "Complete your routine"], ["new", "New arrivals"]];
const COLORS = { collaborative: "bg-rosewood", content: "bg-gold", popularity: "bg-ink", boost: "bg-petal", position: "bg-neutral-300" };
const DEFAULTS = { alpha: null, purchase: 3, like: 2, view: 0.5, shrink: 2, content: "live", new_slots: 2, boost: 1.3 };
const SLIDERS = [
  ["purchase", "Purchase weight", 0.1, 10, 0.1], ["like", "Like weight", 0.1, 10, 0.1], ["view", "View weight", 0.1, 10, 0.1],
  ["shrink", "Caution with few shared users", 0, 20, 0.5], ["new_slots", "New-arrival slots", 0, 6, 1, "routine"],
  ["boost", "Chosen-category boost", 1, 2, 0.05, "new"],
];
const field = "border border-neutral-200 rounded-lg px-3 py-2 text-sm bg-white w-full";

function Panel({ name, users, part, category }) {
  const [userId, setUserId] = useState("");
  const [picks, setPicks] = useState([]);
  const [cfg, setCfg] = useState(DEFAULTS);
  const [q, setQ] = useState("");
  const [found, setFound] = useState([]);
  const [view, setView] = useState({ res: null, before: {} });
  const [open, setOpen] = useState(null);
  const [error, setError] = useState("");
  const last = useRef({});

  const body = JSON.stringify({ ...cfg, part, category, user_id: userId ? Number(userId) : null,
    picks: picks.map((p) => ({ product_id: p.product_id, type: p.type })) });

  useEffect(() => { last.current = {}; }, [part, category, userId]);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      api.adminLab(JSON.parse(body)).then((res) => {
        if (!live) return;
        setView({ res, before: last.current });
        last.current = Object.fromEntries(res.items.map((x, i) => [x.product_id, i]));
        setError("");
      }).catch((e) => live && setError(e.message));
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [body]);

  const set = (k, v) => setCfg((c) => ({ ...c, [k]: v }));
  const search = (e) => {
    e.preventDefault();
    if (q.trim()) api.search(`q=${encodeURIComponent(q.trim())}&limit=6`).then((r) => setFound(r.items)).catch((x) => setError(x.message));
  };
  const { res, before } = view;
  const total = (x) => Object.values(x.parts).reduce((s, v) => s + v, 0);
  const max = Math.max(1e-9, ...(res?.items || []).map(total));

  return (
    <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3 min-w-0">
      <p className="font-medium">Panel {name}</p>
      <select className={field} value={userId} onChange={(e) => setUserId(e.target.value)}>
        <option value="">Made-up user</option>
        {users.map((u) => <option key={u.user_id} value={u.user_id}>{u.username}</option>)}
      </select>

      <form onSubmit={search} className="flex gap-2">
        <input className={field} value={q} onChange={(e) => setQ(e.target.value)}
               placeholder={userId ? "Pick a product to view from" : "Add products this user used"} />
        <button className="bg-ink text-white rounded-lg px-3 text-sm">Find</button>
      </form>
      {found.map((p) => (
        <button key={p.product_id} className="block w-full text-left text-xs hover:text-rosewood"
                onClick={() => { setPicks((x) => [...x.filter((y) => y.product_id !== p.product_id), { ...p, type: "like" }].slice(-20)); setFound([]); }}>
          + {p.name} ({p.subcategory})
        </button>
      ))}
      {picks.map((p) => (
        <div key={p.product_id} className="flex gap-2 items-center text-xs">
          <span className="flex-1 truncate">{p.name}</span>
          {!userId && (
            <select value={p.type} onChange={(e) => setPicks(picks.map((x) => x === p ? { ...x, type: e.target.value } : x))}>
              <option value="like">liked</option><option value="purchase">bought</option><option value="view">viewed</option>
            </select>
          )}
          <button onClick={() => setPicks(picks.filter((x) => x !== p))} aria-label="Remove">✕</button>
        </div>
      ))}

      <details open className="text-xs space-y-2">
        <summary className="cursor-pointer uppercase tracking-widest text-neutral-500">Controls</summary>
        {part === "recommended" && (
          <div>
            <label><input type="checkbox" checked={cfg.alpha === null} onChange={(e) => set("alpha", e.target.checked ? null : 0.5)} /> Automatic collaborative weight ({res?.alpha ?? "-"})</label>
            {cfg.alpha !== null && (
              <label className="block">Collaborative {cfg.alpha} · Content {(1 - cfg.alpha).toFixed(2)}
                <input type="range" className="w-full" min="0" max="1" step="0.05" value={cfg.alpha} onChange={(e) => set("alpha", Number(e.target.value))} />
              </label>
            )}
          </div>
        )}
        {SLIDERS.filter((s) => !s[5] || s[5] === part).map(([k, label, lo, hi, step]) => (
          <label key={k} className="block">{label}: {cfg[k]}
            <input type="range" className="w-full" min={lo} max={hi} step={step} value={cfg[k]} onChange={(e) => set(k, Number(e.target.value))} />
          </label>
        ))}
        <select className={field} value={cfg.content} onChange={(e) => set("content", e.target.value)}>
          <option value="live">Content model: as live</option><option value="tfidf">TF-IDF</option><option value="embeddings">Embeddings</option>
        </select>
        <button className="underline" onClick={() => setCfg(DEFAULTS)}>Reset to live settings</button>
      </details>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {res && (
        <div className="space-y-2">
          <p className="text-xs text-neutral-500">{res.counts.signals} history signals · {res.counts.users} users in model · {res.counts.final} shown</p>
          {res.history.length > 0 && <p className="text-xs text-neutral-500">History: {res.history.join(", ")}</p>}
          {res.anchor && ["similar", "also", "routine"].includes(part) && <p className="text-xs">Based on: {res.anchor}</p>}
          {res.message && <p className="text-sm text-rosewood">{res.message}</p>}
          {res.items.map((x, i) => {
            const was = before[x.product_id];
            const move = !Object.keys(before).length ? "" : was === undefined ? "new" : was > i ? `▲${was - i}` : was < i ? `▼${i - was}` : "";
            return (
              <button key={x.product_id} className="block w-full text-left" onClick={() => setOpen(open === x.product_id ? null : x.product_id)}>
                <p className="text-sm truncate">{i + 1}. {x.name} <span className="text-xs text-neutral-400">{x.sub}</span> <span className="text-xs text-rosewood">{move}</span></p>
                <div className="flex h-2.5 bg-neutral-100 rounded-full overflow-hidden">
                  {Object.entries(x.parts).map(([k, v]) => (
                    <div key={k} className={`${COLORS[k]} transition-all duration-500`} style={{ width: `${Math.max(0, v / max) * 100}%` }} />
                  ))}
                </div>
                {open === x.product_id && (
                  <p className="text-xs text-neutral-600 mt-1">{x.brand}. {Object.entries(x.parts).map(([k, v]) => `${k}: ${v}`).join(" · ")}{x.note ? `. ${x.note}` : ""}</p>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function Simulator() {
  const [users, setUsers] = useState([]);
  const [cats, setCats] = useState([]);
  const [part, setPart] = useState("recommended");
  const [category, setCategory] = useState("All");

  useEffect(() => {
    api.adminUsers().then(setUsers).catch(() => {});
    api.categories().then(setCats).catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="font-serif text-3xl">Recommendation lab</h1>
      <p className="text-sm text-neutral-500">Preview only. Move a slider and watch the ranking change. Nothing is saved.</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <select className={field} value={part} onChange={(e) => setPart(e.target.value)}>
          {PARTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select className={field} value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="All">All categories</option>
          {cats.map((c) => <option key={c.category} value={c.category}>{c.category}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap gap-3 text-xs">
        {Object.entries(COLORS).map(([k, c]) => <span key={k} className="flex items-center gap-1"><i className={`w-3 h-3 rounded-full ${c}`} />{k}</span>)}
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        {["A", "B"].map((n) => <Panel key={n} name={n} users={users} part={part} category={category} />)}
      </div>
    </div>
  );
}