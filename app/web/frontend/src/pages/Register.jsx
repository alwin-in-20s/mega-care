import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import AuthShell, { FIELD } from "../components/AuthShell";
import PasswordInput from "../components/PasswordInput";
import { Button } from "../components/ui";

export default function Register() {
  const [username, setU] = useState("");
  const [email, setE] = useState("");
  const [password, setP] = useState("");
  const [confirm, setC] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const u = username.trim();
    const em = email.trim();
    if (!/^[A-Za-z0-9_.]{3,20}$/.test(u)) return setError("Username: 3-20 letters, numbers, _ or .");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return setError("Enter a valid email address.");
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))
      return setError("Password: 8+ characters with at least one letter and one number.");
    if (password !== confirm) return setError("Passwords do not match.");
    setBusy(true);
    try {
      await api.register(u, em, password);
      await login(u, password);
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
        <input className={FIELD} placeholder="Username" value={username} onChange={(e) => setU(e.target.value)}
               required minLength={3} maxLength={20} autoComplete="username" />
        <input type="email" className={FIELD} placeholder="Email" value={email} onChange={(e) => setE(e.target.value)}
               required maxLength={100} autoComplete="email" />
        <PasswordInput placeholder="Password (8+ characters, letter and number)" value={password}
                       onChange={(e) => setP(e.target.value)} required minLength={8} maxLength={64}
                       autoComplete="new-password" />
        <PasswordInput placeholder="Confirm password" value={confirm}
                       onChange={(e) => setC(e.target.value)} required maxLength={64}
                       autoComplete="new-password" />
        {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <Button disabled={busy} className="w-full rounded-xl">{busy ? "Creating…" : "Create account"}</Button>
      </form>
    </AuthShell>
  );
}