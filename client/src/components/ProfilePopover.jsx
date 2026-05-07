import { useState, useEffect, useCallback, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../context/AuthContext";
import "../pages/ProfilePage.css";
import "./ProfilePopover.css";

const SHEET_MQ = "(max-width: 640px)";

function isSheetLayout() {
  return typeof window !== "undefined" && window.matchMedia(SHEET_MQ).matches;
}

const AVATAR_COLORS = ["#4361ee", "#F59E0B", "#05CD99", "#EF4444", "#8B5CF6", "#EC4899"];

function getInitials(name) {
  return name
    .split(/[\s._-]+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function getColor(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function ProfilePopover({ onClose, anchorRef, popoverRef }) {
  const { token, updateUser } = useAuth();
  const [placement, setPlacement] = useState(() => {
    if (typeof window === "undefined") return { type: "sheet" };
    if (isSheetLayout()) return { type: "sheet" };
    return { type: "dropdown", top: 72, left: 12, width: Math.min(440, window.innerWidth - 24) };
  });
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ username: "", email: "", institution: "", specialization: "", password: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchProfile = useCallback(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch("/api/auth/profile", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((data) => {
        if (data?.username) setProfile(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [token]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  useLayoutEffect(() => {
    if (!anchorRef?.current) return;

    function measure() {
      const anchor = anchorRef.current;
      if (!anchor) return;

      if (isSheetLayout()) {
        setPlacement({ type: "sheet" });
        return;
      }

      const rect = anchor.getBoundingClientRect();
      const width = Math.min(440, window.innerWidth - 24);
      const maxLeft = window.innerWidth - width - 12;
      const left = Math.min(Math.max(12, rect.right - width), maxLeft);
      setPlacement({ type: "dropdown", top: rect.bottom + 10, left, width });
    }

    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [anchorRef]);

  useEffect(() => {
    if (placement?.type !== "sheet") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [placement?.type]);

  function startEditing() {
    setForm({
      username: profile.username,
      email: profile.email,
      institution: profile.institution || "",
      specialization: profile.specialization || "",
      password: "",
    });
    setError("");
    setSuccess("");
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
    setError("");
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const body = {};
    if (form.username !== profile.username) body.username = form.username;
    if (form.email !== profile.email) body.email = form.email;
    if (form.institution !== (profile.institution || "")) body.institution = form.institution;
    if (form.specialization !== (profile.specialization || "")) body.specialization = form.specialization;
    if (form.password) body.password = form.password;

    if (Object.keys(body).length === 0) {
      setEditing(false);
      setSaving(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update profile");
        setSaving(false);
        return;
      }
      setProfile(data);
      setEditing(false);
      setSuccess("Profile updated successfully");
      setTimeout(() => setSuccess(""), 3000);
      updateUser({
        id: data.id,
        username: data.username,
        role: data.role,
        email: data.email,
      });
    } catch {
      setError("Unable to connect to server");
    }
    setSaving(false);
  }

  const initials = profile ? getInitials(profile.username) : "";
  const color = profile ? getColor(profile.username) : "#4361ee";

  const popoverInner = (
    <div
      ref={popoverRef}
      className={`profile-popover ${placement?.type === "sheet" ? "profile-popover--sheet" : "profile-popover--dropdown"}`}
      style={
        placement?.type === "dropdown"
          ? { top: placement.top, left: placement.left, width: placement.width }
          : undefined
      }
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-popover-title"
    >
      <div className="profile-popover-inner">
        <div className="profile-popover-toolbar">
          <h2 id="profile-popover-title" className="profile-popover-title">
            My profile
          </h2>
          <button type="button" className="profile-popover-close" onClick={onClose} aria-label="Close profile">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {loading ? (
          <div className="profile-loading profile-popover-loading">Loading profile...</div>
        ) : !profile ? (
          <div className="profile-loading profile-popover-loading">Unable to load profile.</div>
        ) : (
          <div className="profile-card profile-popover-card">
            <div className="profile-header">
              <div className="profile-avatar" style={{ background: color }}>
                {initials}
              </div>
              <div className="profile-header-info">
                <h1 className="profile-name">{profile.username}</h1>
                <span className={`profile-role-badge ${profile.role === "admin" ? "profile-role-admin" : "profile-role-std"}`}>
                  {profile.role === "admin" ? "Administrator" : "Researcher"}
                </span>
              </div>
              {!editing && (
                <button type="button" className="profile-edit-btn" onClick={startEditing}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                  Edit Profile
                </button>
              )}
            </div>

            {success && <div className="profile-success">{success}</div>}
            {error && <div className="profile-error">{error}</div>}

            {editing ? (
              <form className="profile-form profile-form--popover" onSubmit={handleSave}>
                <div className="profile-form-grid profile-form-grid--popover">
                  <div className="profile-form-field">
                    <label>Username</label>
                    <input type="text" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
                  </div>
                  <div className="profile-form-field">
                    <label>Email</label>
                    <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                  </div>
                  <div className="profile-form-field">
                    <label>Institution</label>
                    <input
                      type="text"
                      value={form.institution}
                      onChange={(e) => setForm({ ...form, institution: e.target.value })}
                      placeholder="e.g. Harvard Medical School"
                    />
                  </div>
                  <div className="profile-form-field">
                    <label>Specialization</label>
                    <input
                      type="text"
                      value={form.specialization}
                      onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                      placeholder="e.g. Cardiology"
                    />
                  </div>
                  <div className="profile-form-field profile-form-full">
                    <label>New Password (leave blank to keep current)</label>
                    <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
                  </div>
                </div>
                <div className="profile-form-actions profile-popover-form-actions">
                  <button type="button" className="profile-cancel-btn profile-popover-btn-secondary" onClick={cancelEditing}>
                    Cancel
                  </button>
                  <button type="submit" className="profile-save-btn profile-popover-btn-primary" disabled={saving}>
                    {saving ? "Saving…" : "Save changes"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="profile-details">
                <div className="profile-section">
                  <h2 className="profile-section-title">Account Information</h2>
                  <div className="profile-grid">
                    <div className="profile-field">
                      <span className="profile-label">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                          <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                          <circle cx="12" cy="7" r="4" />
                        </svg>
                        Username
                      </span>
                      <span className="profile-value">{profile.username}</span>
                    </div>
                    <div className="profile-field">
                      <span className="profile-label">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                          <polyline points="22,6 12,13 2,6" />
                        </svg>
                        Email
                      </span>
                      <span className="profile-value">{profile.email}</span>
                    </div>
                    <div className="profile-field">
                      <span className="profile-label">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                          <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                          <path d="M16 21V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v16" />
                        </svg>
                        User ID
                      </span>
                      <span className="profile-value">USR-{String(profile.id).padStart(4, "0")}</span>
                    </div>
                    <div className="profile-field">
                      <span className="profile-label">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                          <circle cx="12" cy="12" r="10" />
                          <polyline points="12 6 12 12 16 14" />
                        </svg>
                        Member Since
                      </span>
                      <span className="profile-value">
                        {profile.created_at ? new Date(profile.created_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "—"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="profile-section">
                  <h2 className="profile-section-title">Professional Information</h2>
                  <div className="profile-grid">
                    <div className="profile-field">
                      <span className="profile-label">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                          <path d="M12 2L2 7l10 5 10-5-10-5z" />
                          <path d="M2 17l10 5 10-5" />
                          <path d="M2 12l10 5 10-5" />
                        </svg>
                        Institution
                      </span>
                      <span className="profile-value">{profile.institution || "Not specified"}</span>
                    </div>
                    <div className="profile-field">
                      <span className="profile-label">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                        </svg>
                        Specialization
                      </span>
                      <span className="profile-value">{profile.specialization || "Not specified"}</span>
                    </div>
                    <div className="profile-field">
                      <span className="profile-label">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        </svg>
                        Role
                      </span>
                      <span className="profile-value">{profile.role === "admin" ? "Administrator" : "Standard User"}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(
    <>
      {placement.type === "sheet" && (
        <button
          type="button"
          className="profile-popover-backdrop"
          aria-label="Close profile"
          onClick={onClose}
        />
      )}
      {popoverInner}
    </>,
    document.body
  );
}

export default ProfilePopover;
