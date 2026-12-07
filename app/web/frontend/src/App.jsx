import { Routes, Route, Outlet } from "react-router-dom";
import Header from "./components/Header";
import Footer from "./components/Footer";
import MobileTabBar from "./components/MobileTabBar";
import ProtectedRoute from "./components/ProtectedRoute";
import GuestRoute from "./components/GuestRoute";
import Landing from "./pages/Landing";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Onboarding from "./pages/Onboarding";
import Search from "./pages/Search";
import ProductDetails from "./pages/ProductDetails";
import Likes from "./pages/Likes";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import Orders from "./pages/Orders";

// Full shop layout (logged-in pages)
function ShopLayout() {
  return (
    <>
      <Header />
      <main className="min-h-[60vh]"><Outlet /></main>
      <Footer />
      <MobileTabBar />
    </>
  );
}

function PlainLayout() {
  return <Outlet />;
}

export default function App() {
  return (
    <Routes>
      {/* landing: logged-out only */}
      <Route element={<GuestRoute />}>
        <Route path="/" element={<Landing />} />
      </Route>

      {/* auth pages */}
      <Route element={<PlainLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/onboarding" element={<Onboarding />} />
        </Route>
      </Route>

      {/* everything else needs login */}
      <Route element={<ProtectedRoute />}>
        <Route element={<ShopLayout />}>
          <Route path="/home" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/product/:id" element={<ProductDetails />} />
          <Route path="/likes" element={<Likes />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/orders" element={<Orders />} />
        </Route>
      </Route>
    </Routes>
  );
}