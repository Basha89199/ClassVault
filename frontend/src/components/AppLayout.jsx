import { Menu, Search, Upload, X } from "lucide-react";
import { useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";

import Brand from "./Brand.jsx";
import Sidebar from "./Sidebar.jsx";
import { getDisplayName } from "../services/library.js";
import { useAuth } from "../services/auth.jsx";

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { user } = useAuth();
  const navigate = useNavigate();
  const displayName = getDisplayName(user);

  function submitSearch(event) {
    event.preventDefault();
    const query = search.trim();
    navigate(query ? `/library?search=${encodeURIComponent(query)}` : "/library");
  }

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <button
          className="sidebar-scrim"
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        />
      )}
      <aside className={`app-sidebar${sidebarOpen ? " app-sidebar--open" : ""}`}>
        <div className="app-sidebar__brand">
          <Brand light />
          <button
            className="icon-button sidebar-close"
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X size={19} />
          </button>
        </div>
        <Sidebar onNavigate={() => setSidebarOpen(false)} />
        <div className="sidebar-help">
          <div className="sidebar-help__icon"><Upload size={16} /></div>
          <strong>Share what you know</strong>
          <span>Add a Google Drive link to share your presentation.</span>
          <button type="button" onClick={() => { navigate("/submit"); setSidebarOpen(false); }}>
            Submit a presentation <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="sidebar-profile">
          <span className="avatar avatar--small">{initials(displayName)}</span>
          <span className="sidebar-profile__copy">
            <strong>{displayName}</strong>
            <small>Student account</small>
          </span>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button
            className="icon-button menu-button"
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={21} />
          </button>
          <form className="topbar-search" role="search" onSubmit={submitSearch}>
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search presentations, subjects…"
              aria-label="Search presentations and subjects"
            />
            <kbd>↵</kbd>
          </form>
          <button className="topbar-user" type="button" onClick={() => navigate("/profile")}>
            <span className="avatar">{initials(displayName)}</span>
            <span className="topbar-user__name">{displayName}</span>
          </button>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}
