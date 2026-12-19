import { useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../../lib/api";

const Stat = ({ label, value, hint }) => (
  <div className="bg-white border border-neutral-200 rounded-2xl p-4">
    <p className="text-xs tracking-widest uppercase text-neutral-500">{label}</p>
    <p className="font-serif text-2xl mt-1">{value ?? "n/a"}</p>
    {hint && <p className="text-xs text-neutral-400 mt-1">{hint}</p>}
  </div>
);

const Chart = ({ title, data, x, y, color }) => (
  <div className="bg-white border border-neutral-200 rounded-2xl p-5">
    <h3 className="font-serif text-xl mb-3">{title}</h3>
    <div className="h-48">
      <ResponsiveContainer>
        <BarChart data={data}>
          <XAxis dataKey={x} tick={{ fontSize: 12 }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip />
          <Bar dataKey={y} fill={color} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  </div>
);

export default function Recsys() {
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = () => {
    setBusy(true); setError("");
    api.adminRecsys().then(setD).catch((e) => setError(e.message)).finally(() => setBusy(false));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="font-serif text-3xl">Recommender health</h1>
        <button onClick={run} disabled={busy} className="bg-ink text-white rounded-full px-6 py-2.5 text-sm disabled:opacity-50">
          {busy ? "Running…" : d ? "Run again" : "Run check"}
        </button>
      </div>
      <p className="text-sm text-neutral-500">Builds the live recommendations for every user with signals and summarises them.</p>
      {error && <p className="text-red-600">{error}</p>}

      {d && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Stat label="Users evaluated" value={d.users_evaluated} />
            <Stat label="Catalog coverage" value={`${Math.round(d.coverage.share * 100)}%`}
                  hint={`${d.coverage.distinct} of ${d.coverage.in_stock} in-stock products`} />
            <Stat label="Avg taste match" value={d.avg_taste_match == null ? null : `${Math.round(d.avg_taste_match * 100)}%`} />
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <Chart title="Where recommendations come from" data={d.source_mix} x="source" y="recs" color="#1a1a1a" />
            <Chart title="Users by number of signals" data={d.signal_buckets} x="signals" y="users" color="#f472b6" />
          </div>

          <div className="bg-white border border-neutral-200 rounded-2xl p-5 overflow-x-auto">
            <h3 className="font-serif text-xl mb-1">Most recommended products</h3>
            <p className="text-xs text-neutral-400 mb-3">If one product tops most users' lists, the system is leaning on popularity.</p>
            <table className="w-full text-sm">
              <tbody>
                {d.top_recommended.map((r) => (
                  <tr key={r.product_id} className="border-t border-neutral-100">
                    <td className="py-2 pr-2 font-medium">{r.name}</td>
                    <td className="pr-2 text-neutral-500">{r.subcategory}</td>
                    <td className="text-right">{r.users} users</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white border border-neutral-200 rounded-2xl p-5 overflow-x-auto">
            <h3 className="font-serif text-xl mb-3">Per user</h3>
            <table className="w-full text-sm">
              <thead className="text-xs uppercase tracking-widest text-neutral-500 text-left">
                <tr><th className="py-2">User</th><th>Signals</th><th>Weight</th><th>Taste match</th><th>Recs</th><th /></tr>
              </thead>
              <tbody>
                {d.per_user.map((u) => (
                  <tr key={u.user_id} className="border-t border-neutral-100">
                    <td className="py-2">{u.username}</td><td>{u.signals}</td><td>{u.alpha}</td>
                    <td>{u.taste_match == null ? "-" : `${Math.round(u.taste_match * 100)}%`}</td><td>{u.recs}</td>
                    <td><Link to={`/admin/users/${u.user_id}`} className="text-rosewood underline">Inspect</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}