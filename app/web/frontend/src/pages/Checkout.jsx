import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, inr } from "../lib/api";
import { useCart } from "../context/CartContext";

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
      <span className="text-xs tracking-widest uppercase text-neutral-500">{label}</span>
      {children}
      {error && <span className="block text-xs text-red-600 mt-1">{error}</span>}
    </label>
  );
}

const input = "mt-1 w-full border border-neutral-300 rounded px-3 py-3 text-sm focus:outline-none focus:border-black";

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
    try {
      const res = await api.checkout();
      setOrder(res);
      setStep("done");
      refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!cart) return <div className="max-w-4xl mx-auto px-4 py-16 text-sm text-neutral-400">{error || "Loading…"}</div>;

  if (step === "done") {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="text-3xl">Thank you for your order</h1>
        {(order?.order_id ?? order?.id) && (
          <p className="text-sm text-neutral-500 mt-3">Order #{order.order_id ?? order.id}</p>
        )}
        <p className="text-sm text-neutral-500 mt-2">This is a simulated checkout, so no payment was taken.</p>
        <div className="mt-8 flex justify-center gap-4">
          <Link to="/orders" className="bg-black text-white px-8 py-3 text-sm tracking-widest uppercase">My orders</Link>
          <Link to="/" className="border border-black px-8 py-3 text-sm tracking-widest uppercase">Keep shopping</Link>
        </div>
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center text-sm text-neutral-500">
        Your bag is empty. <Link to="/" className="underline">Continue shopping</Link>
      </div>
    );
  }

  const Summary = (
    <aside className="border border-neutral-200 p-6 h-fit">
      <h2 className="text-xs tracking-widest uppercase">Order summary</h2>
      <ul className="mt-4 space-y-3 text-sm">
        {cart.items.map((it) => (
          <li key={it.product_id} className="flex justify-between gap-4">
            <span>{it.name} × {it.quantity}</span>
            <span>{inr((it.price_inr || 0) * it.quantity)}</span>
          </li>
        ))}
      </ul>
      <div className="flex justify-between text-base mt-4 pt-4 border-t border-neutral-200">
        <span>Total</span><span>{inr(cart.total_inr)}</span>
      </div>
    </aside>
  );

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="text-3xl">Checkout</h1>
      <p className="text-xs tracking-widest uppercase text-neutral-500 mt-2">
        {step === "address" ? "1. Delivery address" : "2. Review your order"}
      </p>

      <div className="grid md:grid-cols-3 gap-10 mt-8">
        <div className="md:col-span-2">
          {step === "address" ? (
            <form onSubmit={toReview} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              <button className="sm:col-span-2 bg-black text-white py-3 text-sm tracking-widest uppercase">
                Continue to review
              </button>
            </form>
          ) : (
            <div className="space-y-8">
              <section className="border border-neutral-200 p-6">
                <div className="flex justify-between items-start">
                  <h2 className="text-xs tracking-widest uppercase">Deliver to</h2>
                  <button onClick={() => setStep("address")} className="text-xs underline">Edit</button>
                </div>
                <p className="text-sm mt-3 leading-relaxed">
                  {addr.name} · {addr.phone}<br />
                  {addr.line1}, {addr.line2}{addr.landmark && `, ${addr.landmark}`}<br />
                  {addr.city}, {addr.state} {addr.pincode}
                </p>
              </section>
              <section className="border border-neutral-200 p-6">
                <h2 className="text-xs tracking-widest uppercase">Payment</h2>
                <p className="text-sm text-neutral-500 mt-3">Simulated checkout: no payment is taken.</p>
              </section>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button
                onClick={place}
                disabled={busy}
                className="w-full bg-black text-white py-3 text-sm tracking-widest uppercase disabled:opacity-60"
              >
                {busy ? "Placing order…" : `Place order · ${inr(cart.total_inr)}`}
              </button>
            </div>
          )}
        </div>
        {Summary}
      </div>
    </div>
  );
}