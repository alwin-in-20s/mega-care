import Parallax from "./Parallax";

function Glow() {
  return (
    <>
      <Parallax speed={0.12} className="absolute -top-24 -left-24 pointer-events-none">
        <div className="w-72 h-72 md:w-96 md:h-96 rounded-full bg-rose-200/50 blur-3xl animate-float" />
      </Parallax>
      <Parallax speed={0.25} className="absolute top-10 -right-24 pointer-events-none">
        <div className="w-72 h-72 md:w-96 md:h-96 rounded-full bg-amber-100/70 blur-3xl animate-float"
             style={{ animationDelay: "2s" }} />
      </Parallax>
    </>
  );
}

// variant: "glow" | "mesh" | "dots" | "cream"
export default function PageBackground({ variant = "glow", className = "", children }) {
  const base = { glow: "bg-cream", mesh: "mesh-bg", dots: "bg-cream dots-bg", cream: "bg-cream" }[variant];
  return (
    <div className={`relative overflow-hidden ${base} ${className}`}>
      {variant === "glow" && <Glow />}
      <div className="relative z-10">{children}</div>
    </div>
  );
}