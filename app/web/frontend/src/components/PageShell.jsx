import { useState } from "react";

const dots = {
  backgroundImage: "radial-gradient(rgba(190,120,130,.18) 1px, transparent 1px)",
  backgroundSize: "22px 22px",
};

export function Thumb({ item, size = "w-24 h-24" }) {
  const [bad, setBad] = useState(false);
  return (
    <div className={`${size} shrink-0 rounded-xl bg-blush/60 overflow-hidden flex items-center justify-center`}>
      {item.image_url && !bad ? (
        <img src={item.image_url} alt={item.name || ""} loading="lazy" onError={() => setBad(true)}
             className="w-full h-full object-contain mix-blend-multiply" />
      ) : (
        <span className="font-serif text-3xl text-rosewood/40">{(item.brand || "?")[0]}</span>
      )}
    </div>
  );
}

const LABELS = ["Bag", "Address", "Review"];

export function Steps({ current }) {
  return (
    <ol className="flex items-center gap-2 text-xs tracking-widest uppercase mt-5">
      {LABELS.map((l, i) => {
        const done = i < current, active = i === current;
        return (
          <li key={l} className="flex items-center gap-2">
            <span className={`w-6 h-6 rounded-full grid place-items-center text-[11px] ${
              done || active ? "bg-rosewood text-white" : "bg-white text-ink/40 border border-petal"}`}>
              {done ? "✓" : i + 1}
            </span>
            <span className={active ? "text-ink" : "text-ink/50"}>{l}</span>
            {i < LABELS.length - 1 && <span className="w-8 h-px bg-petal" />}
          </li>
        );
      })}
    </ol>
  );
}

export default function PageShell({ title, subtitle, current, max = "max-w-5xl", children }) {
  return (
    <div className="min-h-screen bg-cream" style={dots}>
      <div className="bg-gradient-to-r from-blush via-cream to-blush/70 border-b border-petal/60">
        <div className={`${max} mx-auto px-4 py-10`}>
          <h1 className="font-serif text-3xl md:text-4xl text-ink">{title}</h1>
          {subtitle && <p className="text-sm text-ink/60 mt-2">{subtitle}</p>}
          {current !== undefined && <Steps current={current} />}
        </div>
      </div>
      <div className={`${max} mx-auto px-4 py-10`}>{children}</div>
    </div>
  );
}

export function Empty({ text, to, cta }) {
  return (
    <div className="text-center py-20 bg-white/70 rounded-3xl border border-petal/60">
      <div className="text-4xl text-rosewood/50">✦</div>
      <p className="text-sm text-ink/60 mt-3">{text}</p>
      <a href={to} className="inline-block mt-6 bg-rosewood text-white rounded-full px-8 py-3 text-xs tracking-widest uppercase">{cta}</a>
    </div>
  );
}