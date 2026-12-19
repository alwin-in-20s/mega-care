import { Link, useLocation, useNavigate } from "react-router-dom";

export default function PageBar({ crumbs = [], fallback = "/home" }) {
  const nav = useNavigate();
  const { key } = useLocation();
  const back = () => (key !== "default" ? nav(-1) : nav(fallback));   // no history (new tab) goes to Home
  return (
    <div className="max-w-7xl mx-auto px-4 pt-4 flex items-center gap-3 text-sm text-neutral-600">
      <button onClick={back} className="shrink-0 border border-neutral-300 rounded-full px-3 py-1 hover:bg-neutral-50">
        ← Back
      </button>
      <nav aria-label="Breadcrumb" className="min-w-0 truncate">
        {crumbs.map((c, i) => (
          <span key={i}>
            {i > 0 && <span className="mx-2">/</span>}
            {c.to ? <Link to={c.to} className="hover:underline">{c.label}</Link> : <span className="text-ink">{c.label}</span>}
          </span>
        ))}
      </nav>
    </div>
  );
}