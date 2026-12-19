import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";

const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : "n/a");
const TONES = {
  green: "bg-emerald-50 border-emerald-200 text-emerald-900",
  amber: "bg-amber-50 border-amber-200 text-amber-900",
  red: "bg-red-50 border-red-200 text-red-900",
};

function verdict(s) {
  if (!s || s.tested < 5)
    return { tone: "amber", text: "Not enough data to judge yet. We need at least 5 users with 2 or more likes or purchases." };
  const h = s.hybrid_hits / s.tested, p = s.popularity_hits / s.tested, c = s.category_hits / s.tested;
  if (h > p && c >= 0.5)
    return { tone: "green", text: `Working. The recommender brought back the hidden product for ${pct(s.hybrid_hits, s.tested)} of users, against ${pct(s.popularity_hits, s.tested)} for "just show popular products", and ${pct(s.category_hits, s.tested)} of users got the right category.` };
  if (c >= 0.5)
    return { tone: "amber", text: `Partly working. It finds the right category for ${pct(s.category_hits, s.tested)} of users, but it does not clearly beat popularity at finding the exact product. This is normal with few users.` };
  return { tone: "red", text: "Not working well. Recommendations often miss the user's categories. Open a user in the Users page to see why." };
}

const Stat = ({ label, value, help }) => (
  <div className="bg-white border border-neutral-200 rounded-2xl p-4">
    <p className="text-xs tracking-widest uppercase text-neutral-500">{label}</p>
    <p className="font-serif text-2xl mt-1">{value}</p>
    <p className="text-xs text-neutral-400 mt-1">{help}</p>
  </div>
);

export default function Proof() {
  const [latest, setLatest] = useState(null);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = () =>
    api.adminProofLatest().then((r) => { setLatest(r.latest); setHistory(r.history); }).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const run = () => {
    setBusy(true); setError("");
    api.adminProofRun().then(load).catch((e) => setError(e.message)).finally(() => setBusy(false));
  };

  const s = latest?.summary;
  const v = verdict(s);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="font-serif text-3xl">Proof: does it work?</h1>
        <button onClick={run} disabled={busy} className="bg-ink text-white rounded-full px-6 py-2.5 text-sm disabled:opacity-50">
          {busy ? "Testing, please wait…" : latest ? "Run the test again" : "Run the test"}
        </button>
      </div>

      <div className="bg-white border border-neutral-200 rounded-2xl p-5 text-sm text-neutral-600 space-y-1">
        <p className="font-medium text-ink">How the test works</p>
        <p>1. For each user with at least 2 likes or purchases, we secretly hide their newest one.</p>
        <p>2. We rebuild their recommendations using only the rest of their history.</p>
        <p>3. We check whether the hidden product shows up in their top 12. If it does, the system guessed their taste correctly.</p>
        <p>4. We compare with a lazy baseline that shows everyone the most popular products. A real recommender should beat it.</p>
        <p className="text-neutral-400">Nothing is changed in your data. Only the result is saved, so you can see progress over time.</p>
      </div>

      {error && <p className="text-red-600">{error}</p>}
      {!latest && !error && <p className="text-neutral-500">No test has been run yet. Click "Run the test".</p>}

      {latest && (
        <>
          <div className={`border rounded-2xl p-5 text-sm ${TONES[v.tone]}`}>{v.text}</div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Stat label="Users tested" value={s.tested} help="Users with 2+ likes or purchases" />
            <Stat label="Hidden product found" value={`${s.hybrid_hits} (${pct(s.hybrid_hits, s.tested)})`} help="Our recommender, top 12" />
            <Stat label="Popularity baseline" value={`${s.popularity_hits} (${pct(s.popularity_hits, s.tested)})`} help="Everyone gets the same popular items" />
            <Stat label="Right category" value={`${s.category_hits} (${pct(s.category_hits, s.tested)})`} help="At least one rec in the hidden product's category" />
          </div>
          <p className="text-xs text-neutral-400">
            Pure luck would find the hidden product about {(s.random_expected * 100).toFixed(1)}% of the time. With few users, treat results as a hint, not a final answer.
            Last run: {new Date(latest.created_at).toLocaleString()}
          </p>

          <div className="bg-white border border-neutral-200 rounded-2xl p-5 overflow-x-auto">
            <h3 className="font-serif text-xl mb-3">Results per user</h3>
            <table className="w-full text-sm">
              <thead className="text-xs uppercase tracking-widest text-neutral-500 text-left">
                <tr><th className="py-2">User</th><th>Hidden product</th><th>Found?</th><th>Recs in same category</th><th>Popularity found it?</th><th /></tr>
              </thead>
              <tbody>
                {latest.users.map((u) => (
                  <tr key={u.user_id} className="border-t border-neutral-100 align-top">
                    <td className="py-2 pr-2 font-medium">{u.username}</td>
                    <td className="pr-2">{u.held_out}<span className="block text-xs text-neutral-400">{u.held_sub}</span></td>
                    <td className="pr-2">{u.hit ? `✅ rank ${u.rank}` : "❌ no"}</td>
                    <td className="pr-2">{u.same_cat} of {u.recs}</td>
                    <td className="pr-2">{u.pop_hit ? "✅" : "❌"}</td>
                    <td><Link to={`/admin/users/${u.user_id}`} className="text-rosewood underline">Inspect</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {history.length > 1 && (
            <div className="bg-white border border-neutral-200 rounded-2xl p-5 overflow-x-auto">
              <h3 className="font-serif text-xl mb-3">Earlier runs</h3>
              <table className="w-full text-sm">
                <thead className="text-xs uppercase tracking-widest text-neutral-500 text-left">
                  <tr><th className="py-2">When</th><th>Users</th><th>Found</th><th>Popularity</th><th>Right category</th></tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.id} className="border-t border-neutral-100">
                      <td className="py-2">{new Date(h.created_at).toLocaleString()}</td>
                      <td>{h.summary.tested}</td>
                      <td>{pct(h.summary.hybrid_hits, h.summary.tested)}</td>
                      <td>{pct(h.summary.popularity_hits, h.summary.tested)}</td>
                      <td>{pct(h.summary.category_hits, h.summary.tested)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}