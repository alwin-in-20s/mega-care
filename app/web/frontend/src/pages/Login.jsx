import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";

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
      nav(cats.length ? "/" : "/onboarding", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-sm mx-auto px-4 py-16">
      <h1 className="text-3xl text-center mb-8">Sign in</h1>
      <form onSubmit={submit} className="space-y-4">
        <input className="w-full border border-neutral-300 rounded px-3 py-3 text-sm focus:outline-none focus:border-black"
          placeholder="Username" value={username} onChange={(e) => setU(e.target.value)} required />
        <input type="password" className="w-full border border-neutral-300 rounded px-3 py-3 text-sm focus:outline-none focus:border-black"
          placeholder="Password" value={password} onChange={(e) => setP(e.target.value)} required />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="w-full bg-black text-white py-3 text-sm tracking-widest uppercase disabled:opacity-60">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="text-sm text-center mt-6 text-neutral-600">
        New to Mega Care? <Link to="/register" className="underline">Create an account</Link>
      </p>
    </div>
  );
}