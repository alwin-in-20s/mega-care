import { Link } from "react-router-dom";

export function Button({ variant = "primary", className = "", ...props }) {
  const v = {
    primary: "bg-ink text-white hover:bg-neutral-800",
    outline: "border border-ink text-ink hover:bg-ink hover:text-white",
    soft: "bg-blush text-ink hover:bg-petal/60",
  }[variant];
  return (
    <button
      className={`px-6 py-3 text-xs tracking-widest uppercase transition active:scale-[.98] disabled:opacity-50 ${v} ${className}`}
      {...props}
    />
  );
}

export function Card({ className = "", ...props }) {
  return (
    <div
      className={`bg-white rounded-2xl border border-neutral-100 shadow-sm hover:shadow-lg hover:-translate-y-1 transition duration-300 ${className}`}
      {...props}
    />
  );
}

// tone: "cream" | "white" | "blush"
export function Section({ tone = "cream", className = "", children }) {
  const t = {
    cream: "bg-cream",
    white: "bg-white",
    blush: "bg-gradient-to-b from-blush/70 to-cream",
  }[tone];
  return (
    <section className={`${t} py-14 ${className}`}>
      <div className="max-w-7xl mx-auto px-4">{children}</div>
    </section>
  );
}

export function SectionHeader({ title, sub, className = "" }) {
  return (
    <div className={`mb-8 ${className}`}>
      <h2 className="font-serif text-3xl">{title}</h2>
      {sub && <p className="mt-1 text-neutral-500">{sub}</p>}
    </div>
  );
}

export function Skeleton({ className = "" }) {
  return (
    <div className={`relative overflow-hidden bg-neutral-200/60 rounded-xl ${className}`}>
      <div className="absolute inset-0 animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-white/60 to-transparent" />
    </div>
  );
}

export function EmptyState({ title, text, to, action }) {
  return (
    <div className="text-center py-20">
      <div className="mx-auto w-16 h-16 rounded-full bg-blush flex items-center justify-center text-2xl">♡</div>
      <h3 className="mt-5 font-serif text-2xl">{title}</h3>
      {text && <p className="mt-2 text-neutral-500">{text}</p>}
      {to && action && (
        <Link to={to} className="inline-block mt-6 px-6 py-3 bg-ink text-white text-xs tracking-widest uppercase">
          {action}
        </Link>
      )}
    </div>
  );
}