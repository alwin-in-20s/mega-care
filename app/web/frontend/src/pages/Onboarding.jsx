import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";

const TINTS = ["bg-rose-50", "bg-amber-50", "bg-emerald-50", "bg-sky-50", "bg-violet-50", "bg-stone-100"];

export default function Onboarding() {
  const [cats, setCats] = useState([]);
  const [picked, setPicked] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nav = useNavigate();

  useEffect(() => { api.categories().then(setCats).catch((e) => setError(e.message)); }, []);

  const toggle = (c) =>
    setPicked((prev) => {
      const next = new Set(prev);
      next.has(c) ? next.delete(c) : next.add(c);
      return next;
    });

  const save = async () => {
    setBusy(true);
    try {
      await api.saveCategories([...picked]);
      nav("/", { replace: true });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <h1 className="text-3xl text-center">What are you looking for?</h1>
      <p className="text-center text-neutral-500 mt-2 text-sm">Pick a few categories to personalise your home page.</p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8">
        {cats.map((c, i) => {
          const on = picked.has(c.category);
          return (
            <button
              key={c.category}
              onClick={() => toggle(c.category)}
              className={`aspect-square rounded-lg ${TINTS[i % TINTS.length]} flex flex-col items-center justify-center border-2 transition ${on ? "border-accent" : "border-transparent"}`}
            >
              <span className="font-serif text-4xl text-neutral-400">{c.category[0]}</span>
              <span className="mt-2 text-xs tracking-widest uppercase px-2 text-center">{c.category}</span>
              {on && <span className="mt-1 text-accent text-sm">✓ Selected</span>}
            </button>
          );
        })}
      </div>

      {error && <p className="text-sm text-red-600 text-center mt-4">{error}</p>}

      <div className="flex flex-col items-center gap-3 mt-10">
        <button
          onClick={save}
          disabled={!picked.size || busy}
          className="bg-black text-white px-10 py-3 text-sm tracking-widest uppercase disabled:opacity-40"
        >
          {busy ? "Saving…" : `Continue (${picked.size})`}
        </button>
        <button onClick={() => nav("/")} className="text-xs underline text-neutral-500">Skip for now</button>
      </div>
    </div>
  );
}