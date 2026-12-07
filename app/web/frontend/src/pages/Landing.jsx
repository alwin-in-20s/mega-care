import { Link } from "react-router-dom";

const CATEGORIES = ["Cleansers", "Moisturizers", "Treatments", "Masks", "Eye Care", "Sunscreen"];

const STEPS = [
  { n: "01", t: "Create your account", d: "Sign up in a few seconds." },
  { n: "02", t: "Pick what you love", d: "Choose the product types you care about." },
  { n: "03", t: "Get recommendations", d: "Suggestions improve as you like, rate and buy." },
];

export default function Landing() {
  const serif = { fontFamily: '"Playfair Display", serif' };
  return (
    <div className="min-h-screen bg-[#FBF8F5] text-neutral-900">
      <div className="bg-black text-white text-center text-xs tracking-wide py-2">
        Mega Care · Skincare, personalised for you
      </div>

      <header className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <span style={serif} className="text-2xl tracking-[0.2em]">MEGA CARE</span>
        <nav className="flex items-center gap-3 text-sm">
          <Link to="/login" className="px-4 py-2 tracking-widest uppercase hover:underline">Log in</Link>
          <Link to="/register" className="px-5 py-2 bg-black text-white tracking-widest uppercase hover:bg-neutral-800">Sign up</Link>
        </nav>
      </header>

      <section className="relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-rose-200/50 blur-3xl" />
        <div className="absolute top-10 -right-24 w-96 h-96 rounded-full bg-amber-100/70 blur-3xl" />
        <div className="relative max-w-3xl mx-auto px-6 py-24 text-center">
          <p className="text-xs tracking-[0.3em] uppercase text-neutral-500 mb-5">Personalised skincare</p>
          <h1 style={serif} className="text-5xl md:text-6xl leading-tight">
            Skincare, chosen for you
          </h1>
          <p className="mt-6 text-lg text-neutral-600">
            Tell us what you love. Mega Care learns from your likes, ratings and purchases
            to recommend products you will actually use.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link to="/register" className="px-8 py-3 bg-black text-white tracking-widest uppercase text-sm hover:bg-neutral-800">
              Get started
            </Link>
            <Link to="/login" className="px-8 py-3 border border-black tracking-widest uppercase text-sm hover:bg-black hover:text-white transition">
              I have an account
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="max-w-6xl mx-auto px-6">
          <h2 style={serif} className="text-3xl text-center mb-10">How it works</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-2xl border border-neutral-200 p-8 shadow-sm hover:shadow-md transition">
                <div style={serif} className="text-3xl text-rose-300">{s.n}</div>
                <h3 className="mt-3 text-lg font-medium">{s.t}</h3>
                <p className="mt-2 text-neutral-600 text-sm">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h2 style={serif} className="text-3xl mb-8">Shop by category</h2>
          <div className="flex flex-wrap justify-center gap-3">
            {CATEGORIES.map((c) => (
              <span key={c} className="px-6 py-3 rounded-full bg-rose-50 border border-rose-100 text-sm tracking-widest uppercase">
                {c}
              </span>
            ))}
          </div>
          <p className="mt-8 text-sm text-neutral-500">Create a free account to start browsing.</p>
        </div>
      </section>

      <footer className="border-t border-neutral-200 py-8 text-center text-xs text-neutral-500 tracking-wide">
        © Mega Care
      </footer>
    </div>
  );
}