import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";

const LEVELS = {
  good:   { label: "Matches taste", bar: "border-l-emerald-500", badge: "bg-emerald-100 text-emerald-800" },
  mixed:  { label: "Mixed",         bar: "border-l-amber-400",   badge: "bg-amber-100 text-amber-800" },
  weak:   { label: "Weak match",    bar: "border-l-red-500",     badge: "bg-red-100 text-red-800" },
  early:  { label: "Too early",     bar: "border-l-neutral-300", badge: "bg-neutral-100 text-neutral-600" },
  nodata: { label: "No data yet",   bar: "border-l-neutral-200", badge: "bg-neutral-100 text-neutral-500" },
};

function Hide({ h }) {
  if (!h) return <p className="text-xs text-neutral-400">Hide test: not run yet (open Proof) or this user has fewer than 2 likes or purchases.</p>;
  return (
    <p className="text-xs">
      <span className="text-neutral-500">Hide test: we hid </span>
      <span className="font-medium">{h.held_out}</span>
      <span className="text-neutral-500"> and then </span>
      {h.hit ? <span className="text-emerald-700 font-medium">✅ found it again at rank {h.rank}</span>
             : <span className="text-red-600 font-medium">❌ did not find it again</span>}
    </p>
  );
}

function UserCard({ u }) {
  const L = LEVELS[u.level];
  const mine = new Set(u.did_subs);
  const c = u.counts;
  return (
    <div className={`bg-white border border-neutral-200 border-l-4 ${L.bar} rounded-2xl p-5 space-y-4`}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="font-serif text-xl">{u.username} <span className="text-neutral-400 text-base">#{u.user_id}</span></h3>
          <p className="text-sm text-neutral-600 mt-1">{u.verdict}</p>
        </div>
        <span className={`text-xs px-3 py-1 rounded-full ${L.badge}`}>{L.label}</span>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div>
          <p className="text-xs tracking-widest uppercase text-neutral-500 mb-2">What this user did</p>
          <p className="text-xs text-neutral-400 mb-2">
            {c.like} likes · {c.purchase} purchases · {c.rating} ratings · {c.view} views
          </p>
          {u.did.length === 0 ? <p className="text-sm text-neutral-400">Nothing yet.</p> : (
            <ul className="space-y-1.5 text-sm">
              {u.did.map((d, i) => (
                <li key={i}><span className="text-neutral-400">{d.what}</span> {d.name}
                  <span className="text-xs text-neutral-400"> · {d.sub}</span></li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="text-xs tracking-widest uppercase text-neutral-500 mb-2">What we recommend now</p>
          {u.recs.length === 0 ? <p className="text-sm text-neutral-400">No personal recommendations yet.</p> : (
            <ol className="space-y-1.5 text-sm">
              {u.recs.map((r, i) => (
                <li key={r.product_id}>
                  <span className={mine.has(r.subcategory) ? "text-emerald-600" : "text-neutral-300"}>●</span>{" "}
                  {r.name}
                  <span className="text-xs text-neutral-400"> · {r.subcategory} · {r.source}</span>
                  {r.because && <span className="block text-xs text-neutral-400 ml-4">because of {r.because}</span>}
                </li>
              ))}
            </ol>
          )}
          {u.recs.length > 0 && <p className="text-xs text-neutral-400 mt-2">● green = a category this user already likes</p>}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap border-t border-neutral-100 pt-3">
        <Hide h={u.holdout} />
        <Link to={`/admin/users/${u.user_id}`} className="text-sm text-rosewood underline">Full report →</Link>
      </div>
    </div>
  );
}

export default function Overview() {
  const [d, setD] = useState(null);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  useEffect(() => { api.adminReports().then(setD).catch((e) => setError(e.message)); }, []);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!d) return <p className="text-neutral-500">Building reports for every user…</p>;

  const shown = d.users.filter((u) => filter === "all" || u.level === filter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl">User reports</h1>
        <p className="text-sm text-neutral-500 mt-1 max-w-2xl">
          One report per user: what they did, what we recommend to them now, and whether the two match.
          For the overall verdict, open <Link to="/admin/proof" className="underline text-rosewood">Proof</Link>.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[["all", `All (${d.users.length})`], ...Object.keys(LEVELS).map((k) => [k, `${LEVELS[k].label} (${d.summary[k]})`])].map(([k, label]) => (
          <button key={k} onClick={() => setFilter(k)}
                  className={`text-xs px-4 py-1.5 rounded-full border ${filter === k ? "bg-ink text-white border-ink" : "bg-white border-neutral-200"}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {shown.map((u) => <UserCard key={u.user_id} u={u} />)}
        {shown.length === 0 && <p className="text-neutral-400">No users in this group.</p>}
      </div>
    </div>
  );
}