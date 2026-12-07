import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import AuthShell, { FIELD } from "../components/AuthShell";
import { Button } from "../components/ui";

export default function Register() {
  const [username, setU] = useState("");
  const [password, setP] = useState("");
  const [confirm, setC] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) return setError("Password must be at least 6 characters.");
    if (password !== confirm) return setError("Passwords do not match.");
    setBusy(true);
    try {
      await api.register(username, password);
      await login(username, password);
      nav("/onboarding", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="It takes a few seconds. Then pick what you love."
      footer={<>Already have an account? <Link to="/login" className="underline text-rosewood">Sign in</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <input className={FIELD} placeholder="Username" value={username}
               onChange={(e) => setU(e.target.value)} required />
        <input type="password" className={FIELD} placeholder="Password (6+ characters)" value={password}
               onChange={(e) => setP(e.target.value)} required />
        <input type="password" className={FIELD} placeholder="Confirm password" value={confirm}
               onChange={(e) => setC(e.target.value)} required />
        {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <Button disabled={busy} className="w-full rounded-xl">{busy ? "Creating…" : "Create account"}</Button>
      </form>
    </AuthShell>
  );
}