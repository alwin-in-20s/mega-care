import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, inr } from "../lib/api";
import { useCart } from "../context/CartContext";
import PageShell, { Thumb, Empty } from "../components/PageShell";
import PageBar from "../components/PageBar";

const STATES = [
  "Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana",
  "Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur",
  "Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana",
  "Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu","Delhi","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry",
];

const EMPTY = { name: "", phone: "", pincode: "", line1: "", line2: "", landmark: "", city: "", state: "" };

function validate(a) {
  const e = {};
  if (!a.name.trim()) e.name = "Enter your full name";
  if (!/^[6-9]\d{9}$/.test(a.phone)) e.phone = "Enter a valid 10-digit mobile number";
  if (!/^[1-9]\d{5}$/.test(a.pincode)) e.pincode = "Enter a valid 6-digit PIN code";
  if (!a.line1.trim()) e.line1 = "Enter flat / house no. / building";
  if (!a.line2.trim()) e.line2 = "Enter area / street";
  if (!a.city.trim()) e.city = "Enter city";
  if (!a.state) e.state = "Select state";
  return e;
}

function Field({ label, error, children }) {
  return (
    <label className="block text-sm">
      <span className="text-xs tracking-widest uppercase text-ink/60">{label}</span>
      {children}
      {error && <span className="block text-xs text-red-600 mt-1">{error}</span>}
    </label>
  );
}

const input = "mt-1 w-full border border-petal rounded-xl bg-white px-3 py-3 text-sm focus:outline-none focus:border-rosewood";
const card = "bg-white/90 rounded-2xl border border-petal/60 p-6";

export default function Checkout() {
  const [cart, setCart] = useState(null);
  const [step, setStep] = useState("address");        // address | review | done
  const [addr, setAddr] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);
  const { refresh } = useCart();

  useEffect(() => { api.cart().then(setCart).catch((e) => setError(e.message)); }, []);

  const set = (k) => (e) => setAddr((a) => ({ ...a, [k]: e.target.value }));

  const toReview = (e) => {
    e.preventDefault();
    const v = validate(addr);
    setErrors(v);
    if (!Object.keys(v).length) setStep("review");
  };

  const place = async () => {
    setBusy(true); setError("");
    try { setOrder(await api.checkout()); setStep("done"); refresh(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  if (!cart) {
    return <PageShell title="Checkout"><PageBar crumbs={[{ label: "Home", to: "/home" }, { label: "Checkout" }]} /><p className="text-sm text-ink/40">{error || "Loading…"}</p></PageShell>;
  }

  if (step === "done") {
    const id = order?.order_id ?? order?.id;
    return (
      <PageShell title="Thank you for your order" current={3} max="max-w-2xl">
        <PageBar crumbs={[{ label: "Home", to: "/home" }, { label: "Checkout" }]} />
        <div className={`${card} text-center`}>
          {id && <p className="text-sm text-ink/60">Order #{id}</p>}
          <p className="text-sm text-ink/60 mt-2">This is a simulated checkout, so no payment was taken.</p>
          <div className="mt-8 flex justify-center gap-3 flex-wrap">
            <Link to="/orders" className="bg-rosewood text-white rounded-full px-8 py-3 text-xs tracking-widest uppercase">My orders</Link>
            <Link to="/home" className="border border-rosewood text-rosewood rounded-full px-8 py-3 text-xs tracking-widest uppercase">Keep shopping</Link>
          </div>
        </div>
      </PageShell>
    );
  }

  if (cart.items.length === 0) {
    return <PageShell title="Checkout"><PageBar crumbs={[{ label: "Home", to: "/home" }, { label: "Checkout" }]} /><Empty text="Your bag is empty." to="/home" cta="Continue shopping" /></PageShell>;
  }

  const summary = (
    <aside className={`${card} h-fit md:sticky md:top-24`}>
      <h2 className="text-xs tracking-widest uppercase text-ink/60">Order summary</h2>
      <ul className="mt-4 space-y-3 text-sm">
        {cart.items.map((it) => (
          <li key={it.product_id} className="flex items-center gap-3">
            <Thumb item={it} size="w-12 h-12" />
            <span className="flex-1 min-w-0 truncate">{it.name} × {it.quantity}</span>
            <span>{inr((it.price_inr || 0) * it.quantity)}</span>
          </li>
        ))}
      </ul>
      <div className="flex justify-between text-base mt-4 pt-4 border-t border-petal/60">
        <span>Total</span><span>{inr(cart.total_inr)}</span>
      </div>
    </aside>
  );

  return (
    <PageShell title="Checkout" current={step === "address" ? 1 : 2}>
      <PageBar crumbs={[{ label: "Home", to: "/home" }, { label: "Checkout" }]} />
      <div className="grid md:grid-cols-3 gap-8">
        <div className="md:col-span-2">
          {step === "address" ? (
            <form onSubmit={toReview} className={`${card} grid grid-cols-1 sm:grid-cols-2 gap-4`}>
              <div className="sm:col-span-2"><Field label="Full name" error={errors.name}>
                <input className={input} value={addr.name} onChange={set("name")} autoComplete="name" /></Field></div>
              <Field label="Mobile number" error={errors.phone}>
                <input className={input} value={addr.phone} onChange={set("phone")} inputMode="numeric" maxLength={10} autoComplete="tel-national" /></Field>
              <Field label="PIN code" error={errors.pincode}>
                <input className={input} value={addr.pincode} onChange={set("pincode")} inputMode="numeric" maxLength={6} autoComplete="postal-code" /></Field>
              <div className="sm:col-span-2"><Field label="Flat / House no. / Building" error={errors.line1}>
                <input className={input} value={addr.line1} onChange={set("line1")} /></Field></div>
              <div className="sm:col-span-2"><Field label="Area / Street / Locality" error={errors.line2}>
                <input className={input} value={addr.line2} onChange={set("line2")} /></Field></div>
              <div className="sm:col-span-2"><Field label="Landmark (optional)">
                <input className={input} value={addr.landmark} onChange={set("landmark")} /></Field></div>
              <Field label="Town / City" error={errors.city}>
                <input className={input} value={addr.city} onChange={set("city")} /></Field>
              <Field label="State" error={errors.state}>
                <select className={input} value={addr.state} onChange={set("state")}>
                  <option value="">Select state</option>
                  {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select></Field>
              <button className="sm:col-span-2 bg-rosewood text-white rounded-full py-3 text-xs tracking-widest uppercase">
                Continue to review
              </button>
            </form>
          ) : (
            <div className="space-y-6">
              <section className={card}>
                <div className="flex justify-between items-start">
                  <h2 className="text-xs tracking-widest uppercase text-ink/60">Deliver to</h2>
                  <button onClick={() => setStep("address")} className="text-xs underline">Edit</button>
                </div>
                <p className="text-sm mt-3 leading-relaxed">
                  {addr.name} · {addr.phone}<br />
                  {addr.line1}, {addr.line2}{addr.landmark && `, ${addr.landmark}`}<br />
                  {addr.city}, {addr.state} {addr.pincode}
                </p>
              </section>
              <section className={card}>
                <h2 className="text-xs tracking-widest uppercase text-ink/60">Payment</h2>
                <p className="text-sm text-ink/60 mt-3">Simulated checkout: no payment is taken.</p>
              </section>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button
                onClick={place}
                disabled={busy}
                className="w-full bg-rosewood text-white rounded-full py-3 text-xs tracking-widest uppercase disabled:opacity-60"
              >
                {busy ? "Placing order…" : `Place order · ${inr(cart.total_inr)}`}
              </button>
            </div>
          )}
        </div>
        {summary}
      </div>
    </PageShell>
  );
}