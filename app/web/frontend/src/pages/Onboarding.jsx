import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import PageBackground from "../components/PageBackground";
import Reveal from "../components/Reveal";
import { Button } from "../components/ui";

const TINTS = [
  "from-rose-50 to-white", "from-amber-50 to-white", "from-emerald-50 to-white",
  "from-sky-50 to-white", "from-violet-50 to-white", "from-stone-100 to-white",
];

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
      nav("/home", { replace: true });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const skip = async () => {
    setBusy(true);
    try {
      await api.setOnboarding("skipped");
      nav("/home", { replace: true });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <PageBackground variant="glow" className="min-h-screen">
      <div className="max-w-5xl mx-auto px-4 pt-10 pb-32">
        <div className="text-center">
          <Link to="/home" className="font-serif text-xl tracking-[0.25em]">MEGA CARE</Link>
          <p className="mt-8 text-xs tracking-[0.3em] uppercase text-neutral-500">Step 1 of 1</p>
          <h1 className="font-serif text-4xl md:text-5xl mt-3">What are you looking for?</h1>
          <p className="mt-3 text-neutral-600">Pick a few categories to personalise your home page.</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5 mt-12">
          {cats.map((c, i) => {
            const on = picked.has(c.category);
            return (
              <Reveal key={c.category} delay={Math.min(i, 11) * 60}>
                <button
                  onClick={() => toggle(c.category)}
                  className={`relative w-full aspect-square rounded-2xl bg-gradient-to-br ${TINTS[i % TINTS.length]}
                    flex flex-col items-center justify-center border-2 shadow-sm transition duration-300
                    hover:-translate-y-1 hover:shadow-lg
                    ${on ? "border-rosewood ring-4 ring-petal/30 -translate-y-1 shadow-lg" : "border-white"}`}
                >
                  <span
                    className={`absolute top-3 right-3 w-6 h-6 rounded-full bg-rosewood text-white text-xs
                      flex items-center justify-center transition duration-300
                      ${on ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
                  >
                    ✓
                  </span>
                  <span className="font-serif text-5xl text-neutral-300">{c.category[0]}</span>
                  <span className="mt-3 text-xs tracking-widest uppercase px-3 text-center">{c.category}</span>
                </button>
              </Reveal>
            );
          })}
        </div>

        {error && <p className="text-sm text-red-600 text-center mt-6">{error}</p>}
      </div>

      {/* fixed action bar */}
      <div className="fixed bottom-0 inset-x-0 z-20 bg-white/90 backdrop-blur border-t border-neutral-200 px-4 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <button onClick={skip} disabled={busy} className="text-xs underline text-neutral-500">
            Skip for now
          </button>
          <Button onClick={save} disabled={!picked.size || busy} className="rounded-full px-10">
            {busy ? "Saving…" : `Continue (${picked.size})`}
          </Button>
        </div>
      </div>
    </PageBackground>
  );
}