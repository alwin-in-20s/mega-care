import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";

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

  const field = "w-full border border-neutral-300 rounded px-3 py-3 text-sm focus:outline-none focus:border-black";
  return (
    <div className="max-w-sm mx-auto px-4 py-16">
      <h1 className="text-3xl text-center mb-8">Create account</h1>
      <form onSubmit={submit} className="space-y-4">
        <input className={field} placeholder="Username" value={username} onChange={(e) => setU(e.target.value)} required />
        <input type="password" className={field} placeholder="Password" value={password} onChange={(e) => setP(e.target.value)} required />
        <input type="password" className={field} placeholder="Confirm password" value={confirm} onChange={(e) => setC(e.target.value)} required />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="w-full bg-black text-white py-3 text-sm tracking-widest uppercase disabled:opacity-60">
          {busy ? "Creating…" : "Create account"}
        </button>
      </form>
      <p className="text-sm text-center mt-6 text-neutral-600">
        Already have an account? <Link to="/login" className="underline">Sign in</Link>
      </p>
    </div>
  );
}