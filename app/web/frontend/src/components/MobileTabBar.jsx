import { NavLink } from "react-router-dom";

const tabs = [["/home", "Home"], ["/search", "Search"], ["/likes", "Likes"], ["/cart", "Bag"], ["/orders", "Orders"]];

export default function MobileTabBar() {
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 flex bg-white/90 backdrop-blur border-t border-neutral-200 pb-[env(safe-area-inset-bottom)]">
      {tabs.map(([to, label]) => (
        <NavLink key={to} to={to} end className="flex-1 flex flex-col items-center py-3 text-xs">
          {({ isActive }) => (
            <>
              <span className={isActive ? "text-rosewood font-semibold" : "text-neutral-600"}>{label}</span>
              <span className={`mt-1 w-1 h-1 rounded-full transition ${isActive ? "bg-rosewood" : "bg-transparent"}`} />
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}