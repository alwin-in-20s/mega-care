import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Bar, BarChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../../lib/api";

const Stat = ({ label, value }) => (
  <div className="bg-white border border-neutral-200 rounded-2xl p-4">
    <p className="text-xs tracking-widest uppercase text-neutral-500">{label}</p>
    <p className="font-serif text-2xl mt-1">{value ?? "n/a"}</p>
  </div>
);

export default function UserDetail() {
  const { id } = useParams();
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setD(null);
    api.adminUser(id).then(setD).catch((e) => setError(e.message));
  }, [id]);
  if (error) return <p className="text-red-600">{error}</p>;
  if (!d) return <p className="text-neutral-500">Loading…</p>;

  const POS = new Set(["like", "purchase", "view"]);
  const bySub = {};
  const slot = (k) => (bySub[k] ??= { sub: k, "User did": 0, "We recommend": 0 });
  d.activity.forEach((a) => {
    if (POS.has(a.type) || (a.type === "rating" && a.value >= 3)) slot(a.subcategory || "Other")["User did"]++;
  });
  d.recs.forEach((r) => slot(r.subcategory || "Other")["We recommend"]++);
  const chart = Object.values(bySub).sort((a, b) => b["User did"] + b["We recommend"] - a["User did"] - a["We recommend"]);
  const overlap = d.recs.filter((r) => (bySub[r.subcategory || "Other"]?.["User did"] || 0) > 0).length;

  return (
    <div className="space-y-6">
      <Link to="/admin/users" className="text-sm text-neutral-500 underline">← All users</Link>
      <h1 className="font-serif text-3xl">{d.user.username} <span className="text-neutral-400 text-xl">#{d.user.user_id}</span></h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="Home shows" value={d.live_mode} />
        <Stat label="Positive signals" value={d.signals} />
        <Stat label="Collaborative weight" value={d.alpha} />
        <Stat label="Taste match" value={d.taste_match == null ? null : `${Math.round(d.taste_match * 100)}%`} />
      </div>
      <p className="text-xs text-neutral-500">
        Taste match = share of recommendations in a subcategory the user already reacted to.
        Chosen categories: {d.categories.length ? d.categories.join(", ") : "none"} · Onboarding: {d.user.onboarding}
      </p>

      <div className="bg-white border border-neutral-200 rounded-2xl p-5">
        <h3 className="font-serif text-xl">What the user did vs what we recommend</h3>
        <p className="text-sm text-neutral-500 mb-3">
          {d.recs.length
            ? `${overlap} of ${d.recs.length} recommendations are in categories this user already showed interest in. Good recommenders also suggest related categories, so below 100% is normal.`
            : "No recommendations yet for this user."}
        </p>
        <div style={{ height: Math.max(180, chart.length * 44) }}>
          <ResponsiveContainer>
            <BarChart data={chart} layout="vertical">
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="sub" width={130} tick={{ fontSize: 11 }} />
              <Tooltip /><Legend />
              <Bar dataKey="User did" fill="#cbd5e1" />
              <Bar dataKey="We recommend" fill="#f472b6" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 overflow-x-auto">
          <h3 className="font-serif text-xl mb-3">Recommendations (live)</h3>
          {d.recs.length === 0 ? <p className="text-sm text-neutral-400">No personal recommendations yet.</p> : (
            <table className="w-full text-sm">
              <thead className="text-xs uppercase tracking-widest text-neutral-500 text-left">
                <tr><th className="py-2">#</th><th>Product</th><th>Source</th><th>Because of</th></tr>
              </thead>
              <tbody>
                {d.recs.map((r, i) => (
                  <tr key={r.product_id} className="border-t border-neutral-100 align-top">
                    <td className="py-2 pr-2">{i + 1}</td>
                    <td className="pr-2"><span className="font-medium">{r.name}</span>
                      <span className="block text-xs text-neutral-400">{r.brand} · {r.subcategory}</span></td>
                    <td className="pr-2">{r.source}</td>
                    <td className="text-neutral-500">{r.because || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-5 overflow-x-auto">
          <h3 className="font-serif text-xl mb-3">Activity (latest 300)</h3>
          {d.activity.length === 0 ? <p className="text-sm text-neutral-400">No activity.</p> : (
            <table className="w-full text-sm">
              <thead className="text-xs uppercase tracking-widest text-neutral-500 text-left">
                <tr><th className="py-2">Type</th><th>Product</th><th>Date</th></tr>
              </thead>
              <tbody>
                {d.activity.map((a, i) => (
                  <tr key={i} className="border-t border-neutral-100 align-top">
                    <td className="py-2 pr-2">{a.type}{a.value ? ` ${a.value}★` : ""}</td>
                    <td className="pr-2"><span className="font-medium">{a.name}</span>
                      <span className="block text-xs text-neutral-400">{a.brand} · {a.subcategory}</span></td>
                    <td className="text-neutral-500">{a.created_at ? new Date(a.created_at).toLocaleDateString() : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}