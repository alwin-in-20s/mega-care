import { createContext, useCallback, useContext, useState } from "react";

const Ctx = createContext(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, type = "ok") => {
    const id = Math.random().toString(36).slice(2);
    setItems((l) => [...l.slice(-2), { id, message, type }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 3000);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="fixed z-[60] bottom-20 left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:bottom-auto md:top-24 md:right-4 flex flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} role="status"
               className={`rounded-xl px-4 py-2 text-sm shadow-lg text-white ${t.type === "error" ? "bg-red-600" : "bg-black"}`}>
            {t.message}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}