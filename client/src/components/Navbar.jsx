import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ProfilePopover from "./ProfilePopover";
import "./Navbar.css";

function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileAnchorRef = useRef(null);
  const profilePopoverRef = useRef(null);

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 20);
    }
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!profileOpen) return;
    function onKey(e) {
      if (e.key === "Escape") setProfileOpen(false);
    }
    function onDocMouseDown(e) {
      const t = e.target;
      if (profileAnchorRef.current?.contains(t)) return;
      if (profilePopoverRef.current?.contains(t)) return;
      setProfileOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDocMouseDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDocMouseDown);
    };
  }, [profileOpen]);

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <nav className={`navbar${scrolled ? " navbar-glass" : ""}`}>
      <Link to="/" className="navbar-brand">
        <span>Hospital Quality Explorer</span>
      </Link>

      <div className="navbar-links">
        <Link to="/dashboard" className={`nav-pill ${location.pathname === "/dashboard" ? "active" : ""}`}>
          Dashboard
        </Link>
        <Link to="/search" className={`nav-pill ${location.pathname === "/search" ? "active" : ""}`}>
          Search
        </Link>

        {user?.role === "admin" && (
          <button className="nav-icon-btn" onClick={() => navigate("/admin")} aria-label="Admin Settings" title="Admin Dashboard">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
            </svg>
          </button>
        )}

        {user && (
          <button className="nav-icon-btn" onClick={handleLogout} aria-label="Logout" title="Logout">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        )}

        <div className="nav-profile-anchor" ref={profileAnchorRef}>
          <button
            type="button"
            className={`nav-avatar ${profileOpen ? "nav-avatar-open" : ""}`}
            onClick={() => setProfileOpen((o) => !o)}
            aria-label="Profile menu"
            aria-expanded={profileOpen}
            aria-haspopup="dialog"
            title="My Profile"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
              <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </button>
          {profileOpen && (
            <ProfilePopover
              anchorRef={profileAnchorRef}
              popoverRef={profilePopoverRef}
              onClose={() => setProfileOpen(false)}
            />
          )}
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
