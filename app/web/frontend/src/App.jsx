import { Routes, Route, Outlet } from "react-router-dom";
import { lazy, Suspense } from "react";
import Header from "./components/Header";
import Footer from "./components/Footer";
import MobileTabBar from "./components/MobileTabBar";
import ProtectedRoute from "./components/ProtectedRoute";
import GuestRoute from "./components/GuestRoute";
import AdminRoute from "./components/AdminRoute";
import ScrollManager from "./components/ScrollManager";
import { ToastProvider } from "./context/ToastContext";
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
import NotFound from "./pages/NotFound";

const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const Overview = lazy(() => import("./pages/admin/Overview"));
const Proof = lazy(() => import("./pages/admin/Proof"));
const Users = lazy(() => import("./pages/admin/Users"));
const UserDetail = lazy(() => import("./pages/admin/UserDetail"));
const Recsys = lazy(() => import("./pages/admin/Recsys"));
const Simulator = lazy(() => import("./pages/admin/Simulator"));
const NewArrivals = lazy(() => import("./pages/admin/NewArrivals"));

function ShopLayout() {
  return (
    <>
      <Header />
      <main className="min-h-[60vh] pb-20 md:pb-0"><Outlet /></main>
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
    <ToastProvider>
      <ScrollManager />
      <Routes>
        <Route element={<GuestRoute />}>
          <Route path="/" element={<Landing />} />
        </Route>

        <Route element={<PlainLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/onboarding" element={<Onboarding />} />
          </Route>
        </Route>

        {/* admin: its own login, outside the shop's ProtectedRoute */}
        <Route path="/admin/login" element={<Suspense fallback={null}><AdminLogin /></Suspense>} />
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<Suspense fallback={null}><AdminLayout /></Suspense>}>
            <Route index element={<Overview />} />
            <Route path="proof" element={<Proof />} />
            <Route path="users" element={<Users />} />
            <Route path="users/:id" element={<UserDetail />} />
            <Route path="recsys" element={<Recsys />} />
            <Route path="simulator" element={<Simulator />} />
            <Route path="new-arrivals" element={<NewArrivals />} />
          </Route>
        </Route>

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

        <Route path="*" element={<NotFound />} />
      </Routes>
    </ToastProvider>
  );
}