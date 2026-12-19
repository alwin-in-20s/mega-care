import { useEffect, useRef, useState } from "react";
import ProductCard, { ProductCardSkeleton } from "./ProductCard";

const W = "w-[11.5rem] sm:w-52 md:w-56";   // fixed width = equal card sizes

function Arrow({ dir, onClick }) {
  return (
    <button
      onClick={onClick}
      aria-label={dir < 0 ? "Scroll left" : "Scroll right"}
      className={`hidden md:flex absolute top-1/2 -translate-y-1/2 z-10 w-10 h-10 items-center justify-center
                  rounded-full bg-white shadow-lg border border-neutral-200 hover:bg-ink hover:text-white transition
                  ${dir < 0 ? "left-1" : "right-1"}`}
    >
      {dir < 0 ? "‹" : "›"}
    </button>
  );
}

export default function ProductRow({ items = [], loading = false, priority = false, dim = false }) {
  const ref = useRef(null);
  const [edge, setEdge] = useState({ l: false, r: false });

  const measure = () => {
    const el = ref.current;
    if (!el) return;
    setEdge({ l: el.scrollLeft > 4, r: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.scrollLeft = 0;                       // new items: start from the left
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [items, loading]);

  const go = (dir) =>
    ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.9, behavior: "smooth" });

  return (
    <div className="relative">
      {edge.l && <Arrow dir={-1} onClick={() => go(-1)} />}
      {edge.r && <Arrow dir={1} onClick={() => go(1)} />}
      <div
        ref={ref}
        onScroll={measure}
        className={`flex gap-4 md:gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth pt-2 pb-6 -mx-4 px-4
                    [scrollbar-width:none] [&::-webkit-scrollbar]:hidden transition-opacity
                    ${dim ? "opacity-50" : ""}`}
      >
        {loading
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={`${W} shrink-0 flex [&>*]:w-full`}><ProductCardSkeleton /></div>
            ))
          : items.map((p, i) => (
              <div key={p.product_id} className={`${W} shrink-0 snap-start flex [&>*]:w-full`}>
                <ProductCard p={p} priority={priority && i < 4} />
              </div>
            ))}
      </div>
    </div>
  );
}