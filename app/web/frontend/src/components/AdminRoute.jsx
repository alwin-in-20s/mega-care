import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api, getToken } from "../lib/api";

export default function AdminRoute() {
  const { isAuthed } = useAuth();
  const [state, setState] = useState("checking");

  useEffect(() => {
    if (!isAuthed) return;
    let live = true;
    api.adminMe()
      .then(() => live && setState("ok"))
      .catch(() => { if (live && getToken()) setState("no"); });   // no token = expired, handled below
    return () => { live = false; };
  }, [isAuthed]);

  if (!isAuthed) return <Navigate to="/admin/login" replace />;
  if (state === "checking") return <div className="min-h-screen" />;
  if (state === "no") return <Navigate to="/home" replace />;
  return <Outlet />;
}