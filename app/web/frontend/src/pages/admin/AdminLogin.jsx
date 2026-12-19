import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import AuthShell, { FIELD } from "../../components/AuthShell";
import PasswordInput from "../../components/PasswordInput";
import { Button } from "../../components/ui";

export default function AdminLogin() {
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [error, setError] = useState(() => {
    const n = sessionStorage.getItem("notice");
    sessionStorage.removeItem("notice");
    return n || "";
  });
  const [busy, setBusy] = useState(false);
  const { login, logout, isAdmin } = useAuth();
  const nav = useNavigate();

  useEffect(() => { if (isAdmin) nav("/admin", { replace: true }); }, [isAdmin, nav]);

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      await login(id, pw, false);
      try {
        await api.adminMe();
        nav("/admin", { replace: true });
      } catch {
        logout();
        setError("This account does not have admin access.");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Admin sign in" subtitle="Restricted area. Sessions end after 15 minutes.">
      <form onSubmit={submit} className="space-y-4">
        <input className={FIELD} placeholder="Username or email" value={id}
               onChange={(e) => setId(e.target.value)} required maxLength={100} autoComplete="username" />
        <PasswordInput placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)}
                       required maxLength={64} autoComplete="current-password" />
        {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <Button disabled={busy} className="w-full rounded-xl">{busy ? "Signing in…" : "Sign in"}</Button>
      </form>
    </AuthShell>
  );
}