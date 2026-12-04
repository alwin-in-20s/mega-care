import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "./AuthContext";

const CartCtx = createContext({ count: 0, refresh: () => {}, setCount: () => {} });
export const useCart = () => useContext(CartCtx);

export function CartProvider({ children }) {
  const { isAuthed } = useAuth();
  const [count, setCount] = useState(0);

  const refresh = useCallback(async () => {
    if (!isAuthed) return setCount(0);
    try {
      const c = await api.cart();
      setCount(c.item_count || 0);
    } catch {
      setCount(0);
    }
  }, [isAuthed]);

  useEffect(() => { refresh(); }, [refresh]);

  return <CartCtx.Provider value={{ count, refresh, setCount }}>{children}</CartCtx.Provider>;
}