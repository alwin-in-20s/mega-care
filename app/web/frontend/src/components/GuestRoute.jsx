import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Logged-in users skip the landing page
export default function GuestRoute() {
  const { isAuthed } = useAuth();
  return isAuthed ? <Navigate to="/home" replace /> : <Outlet />;
}