import { Suspense } from "react";
import { NavLink, Outlet } from "react-router-dom";
import AdminBar from "../../components/admin/AdminBar";

const LINKS = [
  { to: "/admin", label: "User reports", end: true },
  { to: "/admin/proof", label: "Proof (start here)" },
  { to: "/admin/users", label: "Users" },
  { to: "/admin/recsys", label: "Recommender" },
  { to: "/admin/simulator", label: "Simulator" },
  { to: "/admin/new-arrivals", label: "New arrivals" },
];

export default function AdminLayout() {
  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col">
      <AdminBar />
      <div className="flex-1 md:flex">
        <aside className="md:w-56 bg-white border-b md:border-b-0 md:border-r border-neutral-200 p-5">
          <p className="font-serif text-lg tracking-[0.2em]">MEGA CARE</p>
          <p className="text-xs tracking-widest uppercase text-neutral-400 mt-1">Admin</p>
          <nav className="mt-6 flex flex-wrap md:block gap-x-4">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end}
                className={({ isActive }) =>
                  `block py-2 text-sm ${isActive ? "text-rosewood font-medium" : "text-neutral-600 hover:text-ink"}`}>
                {l.label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <main className="flex-1 p-5 md:p-10 max-w-6xl">
          <Suspense fallback={<p className="text-neutral-500">Loading…</p>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}