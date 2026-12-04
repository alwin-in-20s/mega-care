import { Link } from "react-router-dom";

const cols = [
  { title: "Shop", links: [["Moisturisers", "/search?category=Moisturizers"], ["Cleansers", "/search?category=Cleansers"], ["Sun care", "/search?category=Sunscreen"]] },
  { title: "About", links: [["Our story", "#"], ["Policies", "#"], ["FAQs", "#"]] },
  { title: "Quick links", links: [["My account", "/login"], ["My orders", "/orders"], ["My likes", "/likes"]] },
  { title: "Support", links: [["Contact us", "#"], ["Track my order", "/orders"]] },
];

export default function Footer() {
  return (
    <footer className="bg-neutral-100 mt-16 pb-24 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-2 md:grid-cols-4 gap-8">
        {cols.map((c) => (
          <div key={c.title}>
            <h4 className="font-serif text-lg mb-4">{c.title}</h4>
            <ul className="space-y-3 text-xs tracking-widest uppercase">
              {c.links.map(([label, to]) => (
                <li key={label}><Link to={to}>{label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="text-center text-xs text-neutral-500 pb-6">© Mega Care</div>
    </footer>
  );
}