import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
      <p className="font-serif text-6xl">404</p>
      <p className="mt-3 text-neutral-600">We couldn't find that page.</p>
      <Link to="/home" className="mt-6 underline text-sm">Go to Home</Link>
    </div>
  );
}