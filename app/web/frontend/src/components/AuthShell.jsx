import { Link } from "react-router-dom";
import Reveal from "./Reveal";

export const FIELD =
  "w-full bg-white border border-neutral-200 rounded-xl px-4 py-3 text-sm placeholder:text-neutral-400 " +
  "focus:outline-none focus:border-rosewood focus:ring-4 focus:ring-petal/30 transition";

const PERKS = [
  "Recommendations that improve as you like, rate and buy",
  "Search in plain words, like “serum under ₹2000”",
  "Every price shown in rupees",
];

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen grid md:grid-cols-2">
      {/* brand panel (desktop) */}
      <div className="relative hidden md:flex mesh-bg overflow-hidden items-center justify-center p-14">
        <div className="absolute -top-20 -left-20 w-80 h-80 rounded-full bg-petal/40 blur-3xl animate-float" />
        <div className="absolute bottom-0 right-0 w-96 h-96 rounded-full bg-amber-100/80 blur-3xl animate-float"
             style={{ animationDelay: "2s" }} />
        <div className="absolute top-1/3 right-16 w-24 h-24 rounded-full border border-rosewood/30 animate-float"
             style={{ animationDelay: "1s" }} />

        <div className="relative max-w-md">
          <Link to="/home" className="font-serif text-2xl tracking-[0.25em]">MEGA CARE</Link>
          <h2 className="font-serif text-5xl leading-tight mt-12">
            Skincare that learns what you love.
          </h2>
          <ul className="mt-10 space-y-4">
            {PERKS.map((p, i) => (
              <Reveal as="li" key={p} delay={200 + i * 150} className="flex items-start gap-3 text-neutral-700">
                <span className="mt-1.5 w-2 h-2 rounded-full bg-rosewood shrink-0" />
                {p}
              </Reveal>
            ))}
          </ul>
        </div>
      </div>

      {/* form panel */}
      <div className="relative flex flex-col items-center justify-center bg-cream dots-bg px-4 py-12 overflow-hidden">
        <div className="md:hidden absolute inset-0 mesh-bg opacity-80" />
        <Link to="/home" className="md:hidden relative font-serif text-2xl tracking-[0.25em] mb-8">MEGA CARE</Link>

        <Reveal className="relative w-full max-w-md bg-white/90 backdrop-blur rounded-3xl shadow-xl border border-white p-8 md:p-10">
          <h1 className="font-serif text-3xl">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-neutral-500">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </Reveal>

        <div className="relative mt-6 text-sm text-neutral-600">{footer}</div>
      </div>
    </div>
  );
}