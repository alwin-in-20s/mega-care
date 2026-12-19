import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import AuthShell, { FIELD } from "../components/AuthShell";
import PasswordInput from "../components/PasswordInput";
import { Button } from "../components/ui";

export default function Login() {
  const [username, setU] = useState("");
  const [password, setP] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState(() => {
    const n = sessionStorage.getItem("notice");
    sessionStorage.removeItem("notice");
    return n || "";
  });
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      await login(username, password, remember);
      const s = await api.myOnboarding().catch(() => ({ status: "done" }));
      nav(s.status === "pending" ? "/onboarding" : "/home", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to see your personalised picks."
      footer={
        <div className="space-y-2">
          <p>New to Mega Care? <Link to="/register" className="underline text-rosewood">Create an account</Link></p>
          <p className="text-xs text-ink/50">
            Store admin? <Link to="/admin/login" className="underline">Admin sign in</Link>
          </p>
        </div>
      }
    >
      <form onSubmit={submit} className="space-y-4">
          <input className={FIELD} placeholder="Username or email" value={username}
                 onChange={(e) => setU(e.target.value)} required maxLength={100} autoComplete="username" />
          <PasswordInput placeholder="Password" value={password} onChange={(e) => setP(e.target.value)}
                         required maxLength={64} autoComplete="current-password" />
        <label className="flex items-center gap-2 text-sm text-ink/70">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Keep me signed in
        </label>
        {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <Button disabled={busy} className="w-full rounded-xl">{busy ? "Signing in…" : "Sign in"}</Button>
      </form>
    </AuthShell>
  );
}