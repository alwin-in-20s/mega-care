import { useState } from "react";

export default function ProductImage({ product, priority = false, className = "" }) {
  const [failed, setFailed] = useState(false);
  const src = product.image_url;

  return (
    <div className={`relative aspect-square overflow-hidden bg-gradient-to-br from-blush/60 to-white ${className}`}>
      {src && !failed ? (
        <img
          src={src}
          alt={product.name}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="absolute inset-0 w-full h-full object-contain p-5 pointer-events-none select-none mix-blend-multiply
                     transition duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center font-serif text-5xl text-petal">
          {(product.brand || "?").charAt(0).toUpperCase()}
        </div>
      )}
    </div>
  );
}