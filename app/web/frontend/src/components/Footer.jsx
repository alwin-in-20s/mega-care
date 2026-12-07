import { Link } from "react-router-dom";

const cols = [
  { title: "Shop", links: [["Moisturisers", "/search?category=Moisturizers"], ["Cleansers", "/search?category=Cleansers"], ["Sun care", "/search?category=Sunscreen"]] },
  { title: "About", links: [["Our story", "#"], ["Policies", "#"], ["FAQs", "#"]] },
  { title: "Quick links", links: [["Home", "/home"], ["My orders", "/orders"], ["My likes", "/likes"]] },
  { title: "Support", links: [["Contact us", "#"], ["Track my order", "/orders"]] },
];

export default function Footer() {
  return (
    <footer className="bg-gradient-to-b from-cream to-blush/80 border-t border-neutral-200 pb-24 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 pt-14 pb-10 grid grid-cols-2 md:grid-cols-5 gap-8">
        <div className="col-span-2 md:col-span-1">
          <p className="font-serif text-2xl tracking-[0.2em]">MEGA CARE</p>
          <p className="mt-3 text-sm text-neutral-600">Skincare that learns what you love.</p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h4 className="font-serif text-lg mb-4">{c.title}</h4>
            <ul className="space-y-3 text-xs tracking-widest uppercase">
              {c.links.map(([label, to]) => (
                <li key={label}>
                  <Link to={to} className="hover:text-rosewood transition">{label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="text-center text-xs text-neutral-500 pb-6">© Mega Care</div>
    </footer>
  );
}