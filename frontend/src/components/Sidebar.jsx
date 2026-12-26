import {
  BookOpen,
  LayoutGrid,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  UserRound
} from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";

import { useAuth } from "../services/auth.jsx";

const navigation = [
  { label: "Overview", to: "/dashboard", icon: LayoutDashboard },
  { label: "All subjects", to: "/subjects", icon: LayoutGrid },
  { label: "Video library", to: "/library", icon: BookOpen },
  { label: "Submit presentation", to: "/submit", icon: PlusCircle },
  { label: "My profile", to: "/profile", icon: UserRound }
];

export default function Sidebar({ onNavigate }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  function signOut() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <nav className="sidebar-nav" aria-label="Main navigation">
      <span className="sidebar-nav__label">WORKSPACE</span>
      {navigation.map(({ label, to, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) => `sidebar-link${isActive ? " sidebar-link--active" : ""}`}
        >
          <Icon size={18} strokeWidth={1.9} />
          <span>{label}</span>
          {to === "/library" && <span className="sidebar-link__dot" />}
        </NavLink>
      ))}
      <div className="sidebar-nav__bottom">
        <button className="sidebar-link sidebar-link--button" type="button" onClick={signOut}>
          <LogOut size={18} />
          <span>Sign out</span>
        </button>
      </div>
    </nav>
  );
}
