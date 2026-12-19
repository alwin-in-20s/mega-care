import { useEffect, useState } from "react";
import { api } from "../lib/api";
import ProductRow from "./ProductRow";
import Reveal from "./Reveal";
import { Section } from "./ui";

export default function RoutineRow({ load, tone, title = "Complete your routine" }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [shuffle, setShuffle] = useState(0);

  useEffect(() => {
    let off = false;
    setBusy(true);
    load(shuffle)
      .then((d) => {
        if (off) return;
        const list = Array.isArray(d) ? d : [];
        setItems(list);
        api.logImpressions(crypto.randomUUID(), "routine", list);
      })
      .catch(() => { if (!off && shuffle === 0) setItems([]); })
      .finally(() => { if (!off) { setLoading(false); setBusy(false); } });
    return () => { off = true; };
    // eslint-disable-next-line
  }, [shuffle]);

  if (!loading && items.length === 0) return null;

  const body = (
    <>
      <Reveal>
        <div className="flex items-end justify-between gap-4 mb-4">
          <h2 className="font-serif text-2xl md:text-3xl">{title}</h2>
          <button
            onClick={() => setShuffle((s) => s + 1)}
            disabled={busy}
            className="text-xs tracking-widest uppercase border border-neutral-200 bg-white rounded-full px-4 py-2
                       hover:bg-ink hover:text-white transition disabled:opacity-40"
          >
            ↻ Refresh
          </button>
        </div>
      </Reveal>
      <ProductRow items={items} loading={loading} dim={busy && !loading} />
    </>
  );

  return tone ? <Section tone={tone}>{body}</Section> : <section className="mt-12">{body}</section>;
}