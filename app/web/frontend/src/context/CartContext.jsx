import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "./AuthContext";

const CartCtx = createContext({ count: 0, qty: {}, refresh: () => {}, setCount: () => {}, apply: () => {} });
export const useCart = () => useContext(CartCtx);

export function CartProvider({ children }) {
  const { isAuthed } = useAuth();
  const { pathname } = useLocation();
  const [count, setCount] = useState(0);
  const [qty, setQty] = useState({});

  const apply = useCallback((c) => {
    setCount(c?.item_count || 0);
    setQty(Object.fromEntries((c?.items || []).map((i) => [i.product_id, i.quantity])));
  }, []);

  const refresh = useCallback(async () => {
    if (!isAuthed) return apply(null);
    try { apply(await api.cart()); } catch { apply(null); }
  }, [isAuthed, apply]);

  // refetch on every page change so card badges never go stale after cart edits
  useEffect(() => { refresh(); }, [refresh, pathname]);

  return <CartCtx.Provider value={{ count, qty, refresh, setCount, apply }}>{children}</CartCtx.Provider>;
}