import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";

const COLS = ["views", "likes", "ratings", "purchases", "orders"];

export default function Users() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api.adminUsers().then(setRows).catch((e) => setError(e.message)); }, []);
  if (error) return <p className="text-red-600">{error}</p>;
  if (!rows) return <p className="text-neutral-500">Loading…</p>;

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl">Users <span className="text-neutral-400 text-xl">({rows.length})</span></h1>
      <div className="bg-white border border-neutral-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs uppercase tracking-widest text-neutral-500 text-left">
            <tr>
              <th className="p-3">ID</th><th className="p-3">Username</th><th className="p-3">Onboarding</th>
              {COLS.map((c) => <th key={c} className="p-3 text-right">{c}</th>)}
              <th className="p-3">Joined</th><th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.user_id} className="border-t border-neutral-100 hover:bg-neutral-50">
                <td className="p-3">{r.user_id}</td>
                <td className="p-3 font-medium">{r.username}</td>
                <td className="p-3">{r.onboarding}</td>
                {COLS.map((c) => <td key={c} className="p-3 text-right">{r[c]}</td>)}
                <td className="p-3 text-neutral-500">{r.created_at ? new Date(r.created_at).toLocaleDateString() : ""}</td>
                <td className="p-3"><Link to={`/admin/users/${r.user_id}`} className="text-rosewood underline">Inspect</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}