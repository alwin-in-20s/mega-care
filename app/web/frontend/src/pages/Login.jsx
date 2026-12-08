import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import AuthShell, { FIELD } from "../components/AuthShell";
import { Button } from "../components/ui";

export default function Login() {
  const [username, setU] = useState("");
  const [password, setP] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      await login(username, password);
      const cats = await api.myCategories().catch(() => []);
      nav(cats.length ? "/home" : "/onboarding", { replace: true });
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
      footer={<>New to Mega Care? <Link to="/register" className="underline text-rosewood">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
          <input className={FIELD} placeholder="Username or email" value={username}
                 onChange={(e) => setU(e.target.value)} required maxLength={100} autoComplete="username" />
          <input type="password" className={FIELD} placeholder="Password" value={password}
                 onChange={(e) => setP(e.target.value)} required maxLength={64} autoComplete="current-password" />
        {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <Button disabled={busy} className="w-full rounded-xl">{busy ? "Signing in…" : "Sign in"}</Button>
      </form>
    </AuthShell>
  );
}