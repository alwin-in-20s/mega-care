import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api, clearToken, getToken, setToken, tokenInfo } from "../lib/api";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

const WARN_MS = 60 * 1000;        // warning before it

export function AuthProvider({ children }) {
  const [token, setTok] = useState(() => {
    const i = tokenInfo();
    // drop expired tokens and old pre-update tokens (no "rem" flag) kept in localStorage
    if (!i || i.exp <= Date.now() || (localStorage.getItem("token") && !i.remember)) clearToken();
    return getToken();
  });
  const [ready, setReady] = useState(() => !getToken());
  const [warn, setWarn] = useState(false);
  const last = useRef(Date.now());
  const warnRef = useRef(false);

  const logout = useCallback((notice) => {
    clearToken();
    setTok(null);
    warnRef.current = false;
    setWarn(false);
    if (typeof notice === "string") sessionStorage.setItem("notice", notice);
  }, []);

  // verify the stored token with the server once on load
  useEffect(() => {
    if (!token) { setReady(true); return; }
    api.me().catch(() => {}).finally(() => setReady(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // api.js clears the token on any 401; sync the state
  useEffect(() => {
    const h = () => setTok(null);
    window.addEventListener("auth:expired", h);
    return () => window.removeEventListener("auth:expired", h);
  }, []);

  // token expiry + idle timeout
  useEffect(() => {
    if (!token) return;
    const info = tokenInfo(token);
    const IDLE_MS = info?.admin ? 10 * 60 * 1000 : 30 * 60 * 1000;
    const bump = () => { if (!warnRef.current) last.current = Date.now(); };
    const evs = ["mousemove", "mousedown", "keydown", "scroll", "touchstart"];
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const tick = () => {
      if (info && Date.now() >= info.exp) return logout("Your session expired. Please sign in again.");
      if (info?.remember) return;
      const idle = Date.now() - last.current;
      if (idle >= IDLE_MS) return logout(`You were signed out after ${IDLE_MS / 60000} minutes of inactivity.`);
      const w = idle >= IDLE_MS - WARN_MS;
      warnRef.current = w;
      setWarn(w);
    };
    const id = setInterval(tick, 10000);
    return () => { clearInterval(id); evs.forEach((e) => window.removeEventListener(e, bump)); };
  }, [token, logout]);

  const saveSession = (r, remember) => {
    if (!r.token) throw new Error("Login failed: no token returned");
    setToken(r.token, remember);
    last.current = Date.now();
    setTok(r.token);
  };

  const login = async (u, p, remember = false) => saveSession(await api.login(u, p, remember), remember);
  const register = async (u, e, p, remember = false) => saveSession(await api.register(u, e, p, remember), remember);

  const stay = () => { warnRef.current = false; last.current = Date.now(); setWarn(false); };

  if (!ready) return <div className="min-h-screen" />;

  return (
    <AuthCtx.Provider value={{
      isAuthed: !!token,
      isAdmin: !!tokenInfo(token)?.admin,
      username: tokenInfo(token)?.username,
      login, register, logout: () => logout(),
    }}>
      {children}
      {warn && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-black text-white text-sm rounded-xl px-4 py-3 shadow-lg flex items-center gap-4">
          <span>You'll be signed out in 1 minute due to inactivity.</span>
          <button onClick={stay} className="underline font-medium">Stay signed in</button>
        </div>
      )}
    </AuthCtx.Provider>
  );
}