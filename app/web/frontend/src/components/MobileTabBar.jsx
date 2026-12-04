import { NavLink } from "react-router-dom";

const tabs = [["/", "Home"], ["/search", "Search"], ["/likes", "Likes"], ["/cart", "Bag"], ["/orders", "Orders"]];

export default function MobileTabBar() {
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t z-30 flex">
      {tabs.map(([to, label]) => (
        <NavLink
          key={to}
          to={to}
          end
          className={({ isActive }) =>
            `flex-1 text-center py-3 text-xs ${isActive ? "text-accent font-semibold" : "text-neutral-600"}`
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}