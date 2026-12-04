// src/App.jsx
import { Routes, Route, Outlet } from "react-router-dom";
import Header from "./components/Header";
import Footer from "./components/Footer";
import MobileTabBar from "./components/MobileTabBar";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Onboarding from "./pages/Onboarding";
import Search from "./pages/Search";
import ProductDetails from "./pages/ProductDetails";
import Likes from "./pages/Likes";

const Stub = ({ name }) => (
  <div className="max-w-7xl mx-auto px-4 py-16 text-center text-neutral-500">{name} (coming next)</div>
);

function Layout() {
  return (
    <>
      <Header />
      <main className="min-h-[60vh]"><Outlet /></main>
      <Footer />
      <MobileTabBar />
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* public */}
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<Search />} />
        <Route path="/product/:id" element={<ProductDetails />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* requires login */}
        <Route element={<ProtectedRoute />}>
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/likes" element={<Likes />} />
          <Route path="/cart" element={<Stub name="Cart" />} />
          <Route path="/checkout" element={<Stub name="Checkout" />} />
          <Route path="/orders" element={<Stub name="Orders" />} />
        </Route>
      </Route>
    </Routes>
  );
}