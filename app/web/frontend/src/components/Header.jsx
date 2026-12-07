import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

const MAIN_ORDER = ["cleansers", "moisturizers", "treatments", "masks", "eye care", "sunscreen"];
const HIDE = ["skincare", "shop by concern"];
const low = (c) => c.category.toLowerCase();

export default function Header() {
  const [cats, setCats] = useState([]);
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

  const { main, more } = useMemo(() => {
    const visible = cats.filter((c) => !HIDE.includes(low(c)));
    const main = MAIN_ORDER.map((n) => visible.find((c) => low(c) === n)).filter(Boolean);
    return { main, more: visible.filter((c) => !main.includes(c)) };
  }, [cats]);

  const submit = (e) => {
    e.preventDefault();
    if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  const link = (c) => `/search?category=${encodeURIComponent(c.category)}`;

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

          <Link to={isAuthed ? "/home" : "/"} className="order-1 md:order-2 font-serif text-2xl tracking-widest text-center">
            MEGA CARE
          </Link>

          <nav className="hidden md:flex order-3 items-center gap-6 text-xs tracking-widest uppercase w-72 justify-end">
            <Link to="/likes">Likes</Link>
            <Link to="/orders">Orders</Link>
            <button onClick={() => { logout(); nav("/"); }} className="uppercase">Logout</button>
            <Link to="/cart" className="relative">
              Bag
              <span className="ml-1 inline-flex items-center justify-center w-5 h-5 rounded-full bg-black text-white text-[10px]">
                {cartCount}
              </span>
            </Link>
          </nav>
        </div>

        <div className="relative border-t border-neutral-200" onMouseLeave={() => setOpen(null)}>
          <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2 py-3 text-xs tracking-widest uppercase">
            {main.map((c) => (
              <li key={c.category} onMouseEnter={() => setOpen(c.category)}>
                <Link to={link(c)}>{c.category}</Link>
              </li>
            ))}

            {/* mobile: show the rest inline */}
            {more.map((c) => (
              <li key={c.category} className="md:hidden">
                <Link to={link(c)}>{c.category}</Link>
              </li>
            ))}

            {/* desktop: More dropdown */}
            {more.length > 0 && (
              <li className="hidden md:block cursor-default" onMouseEnter={() => setOpen("__more")}>
                More ▾
              </li>
            )}
          </ul>

          {open === "__more" && (
            <div className="hidden md:block absolute right-0 top-full bg-white border shadow-lg p-4 z-40 min-w-[240px]">
              <ul className="space-y-2 text-sm normal-case tracking-normal">
                {more.map((c) => (
                  <li key={c.category}>
                    <Link onClick={() => setOpen(null)} to={link(c)} className="hover:underline">
                      {c.category}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {open && open !== "__more" && (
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