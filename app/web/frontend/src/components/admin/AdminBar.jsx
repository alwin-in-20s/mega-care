import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function AdminBar() {
  const { logout, username } = useAuth();
  const nav = useNavigate();

  const signOut = () => {
    logout();
    nav("/");
  };

  return (
    <div className="h-12 px-5 bg-black text-white flex items-center justify-between text-xs">
      <Link to="/home" className="tracking-widest uppercase">MEGA CARE</Link>
      <div className="flex items-center gap-4">
        {username && <span className="text-white/70">{username}</span>}
        <button onClick={signOut} className="tracking-widest uppercase hover:text-neutral-300">Logout</button>
      </div>
    </div>
  );
}
