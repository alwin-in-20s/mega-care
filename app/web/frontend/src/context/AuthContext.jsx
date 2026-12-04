import { createContext, useContext, useState } from "react";
import { api, getToken, setToken } from "../lib/api";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [token, setTok] = useState(getToken());

  const saveSession = (r) => {
    const t = r.token;               // backend returns { token, user }
    if (!t) throw new Error("Login failed: no token returned");
    setToken(t);
    setTok(t);
  };

  const login = async (u, p) => saveSession(await api.login(u, p));
  const register = async (u, p) => saveSession(await api.register(u, p));

  const logout = () => {
    setToken(null);
    setTok(null);
  };

  return (
    <AuthCtx.Provider value={{ isAuthed: !!token, login, register, logout }}>
      {children}
    </AuthCtx.Provider>
  );
}