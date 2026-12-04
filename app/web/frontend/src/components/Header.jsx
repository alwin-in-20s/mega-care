import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function Header() {
  const [cats, setCats] = useState([]);   // [{category, subcategories: []}]
  const [open, setOpen] = useState(null);
  const [q, setQ] = useState("");
  const nav = useNavigate();
  const { isAuthed, logout } = useAuth();
  const { count: cartCount } = useCart();

  useEffect(() => {
    api.categories()
      .then((d) => setCats(Array.isArray(d) ? d : []))
      .catch(() => setCats([]));
  }, []);

  const submit = (e) => {
    e.preventDefault();
    if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <header className="sticky top-0 z-30 bg-white shadow-sm">
      <div className="bg-black text-white text-xs text-center py-2 tracking-wide">
        Mega Care · Skincare, personalised for you
      </div>

      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between gap-4 py-3">
          <form onSubmit={submit} className="order-2 md:order-1 w-full md:w-72">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search products, brands…"
              className="w-full border border-neutral-300 rounded-full px-4 py-2 text-sm focus:outline-none focus:border-black"
            />
          </form>

          <Link to="/" className="order-1 md:order-2 font-serif text-2xl tracking-widest text-center">
            MEGA CARE
          </Link>

          <nav className="hidden md:flex order-3 items-center gap-6 text-xs tracking-widest uppercase w-72 justify-end">
            <Link to="/likes">Likes</Link>
            {isAuthed ? (
              <button onClick={logout} className="uppercase">Logout</button>
            ) : (
              <Link to="/login">Account</Link>
            )}
            <Link to="/cart" className="relative">
              Bag
              <span className="ml-1 inline-flex items-center justify-center w-5 h-5 rounded-full bg-black text-white text-[10px]">
                {cartCount}
              </span>
            </Link>
          </nav>
        </div>

        {/* category row + mega-menu */}
        <div className="relative border-t border-neutral-200" onMouseLeave={() => setOpen(null)}>
          <ul className="flex gap-6 overflow-x-auto py-3 text-xs tracking-widest uppercase whitespace-nowrap md:justify-center">
            {cats.map((c) => (
              <li key={c.category} onMouseEnter={() => setOpen(c.category)}>
                <Link to={`/search?category=${encodeURIComponent(c.category)}`}>{c.category}</Link>
              </li>
            ))}
          </ul>

          {open && (
            <div className="hidden md:block absolute left-0 right-0 bg-white border-t shadow-lg p-8 z-40">
              <h3 className="text-sm font-semibold mb-4">Shop by Category</h3>
              <ul className="grid grid-cols-4 gap-x-8 gap-y-3 text-sm">
                {(cats.find((c) => c.category === open)?.subcategories || []).map((s) => (
                  <li key={s}>
                    <Link
                      onClick={() => setOpen(null)}
                      to={`/search?category=${encodeURIComponent(open)}&subcategory=${encodeURIComponent(s)}`}
                      className="hover:underline"
                    >
                      {s}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                onClick={() => setOpen(null)}
                to={`/search?category=${encodeURIComponent(open)}`}
                className="inline-block mt-6 text-xs tracking-widest uppercase underline"
              >
                View all products →
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}