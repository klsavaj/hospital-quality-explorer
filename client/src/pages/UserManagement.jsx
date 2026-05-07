import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import "./UserManagement.css";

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

function UserManagement() {
  const { token } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({ username: "", email: "", password: "", role: "standard", institution: "", specialization: "" });
  const [addError, setAddError] = useState("");
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({ username: "", email: "", password: "", role: "", institution: "", specialization: "" });
  const [editError, setEditError] = useState("");

  function fetchUsers() {
    fetch("/api/admin/users", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        setUsers(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }

  useEffect(() => {
    fetchUsers();
  }, [token]);

  // client-side filtering
  const filtered = users.filter((u) => {
    const matchesSearch =
      !searchTerm ||
      u.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = !roleFilter || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  async function handleAddUser(e) {
    e.preventDefault();
    setAddError("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(addForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setAddError(data.error || "Failed to create user");
        return;
      }
      setShowAddModal(false);
      setAddForm({ username: "", email: "", password: "", role: "standard", institution: "", specialization: "" });
      fetchUsers();
    } catch {
      setAddError("Unable to connect to server");
    }
  }

  function openEditModal(user) {
    setEditForm({ username: user.username, email: user.email, password: "", role: user.role, institution: user.institution || "", specialization: user.specialization || "" });
    setEditError("");
    setShowEditModal(true);
  }

  async function handleEditUser(e) {
    e.preventDefault();
    setEditError("");
    const body = {};
    if (editForm.username !== selectedUser.username) body.username = editForm.username;
    if (editForm.email !== selectedUser.email) body.email = editForm.email;
    if (editForm.password) body.password = editForm.password;
    if (editForm.role !== selectedUser.role) body.role = editForm.role;
    if (editForm.institution !== (selectedUser.institution || "")) body.institution = editForm.institution;
    if (editForm.specialization !== (selectedUser.specialization || "")) body.specialization = editForm.specialization;

    try {
      const res = await fetch(`/api/admin/users/${selectedUser.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || "Failed to update user");
        return;
      }
      setShowEditModal(false);
      setSelectedUser(data);
      fetchUsers();
    } catch {
      setEditError("Unable to connect to server");
    }
  }

  async function handleDeleteUser(userId) {
    try {
      await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (selectedUser?.id === userId) setSelectedUser(null);
      fetchUsers();
    } catch {
      /* ignore */
    }
  }

  const totalUsers = users.length;
  const adminCount = users.filter((u) => u.role === "admin").length;
  const standardCount = users.filter((u) => u.role === "standard").length;

  function escapeCsvField(value) {
    if (value == null || value === "") return "";
    const s = String(value);
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  function exportUsersCSV() {
    if (filtered.length === 0) return;
    const headers = ["ID", "Username", "Email", "Role", "Institution", "Specialization", "Created"];
    const rows = filtered.map((u) => [
      u.id,
      escapeCsvField(u.username),
      escapeCsvField(u.email),
      u.role,
      escapeCsvField(u.institution || ""),
      escapeCsvField(u.specialization || ""),
      escapeCsvField(u.created_at ? new Date(u.created_at).toISOString().slice(0, 10) : ""),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `users_export_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="um-wrapper">
      <div className={`um-main ${selectedUser ? "um-main-shrink" : ""}`}>
        {/* header */}
        <div className="um-header">
          <div>
            <h1 className="admin-page-title">User Management</h1>
            <p className="admin-page-subtitle">
              Manage user accounts and data access permissions
            </p>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="um-kpi-row" role="region" aria-label="User statistics">
          <div className="um-kpi-card">
            <div className="um-kpi-card-inner">
              <div className="um-kpi-card-text">
                <span className="um-kpi-label">Total users</span>
                <span className="um-kpi-value" aria-live="polite">
                  {totalUsers.toLocaleString()}
                </span>
                <span className="um-kpi-sub">Accounts in this workspace</span>
              </div>
              <div className="um-kpi-icon um-kpi-icon-blue" aria-hidden>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
                  <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 00-3-3.87" />
                  <path d="M16 3.13a4 4 0 010 7.75" />
                </svg>
              </div>
            </div>
          </div>
          <div className="um-kpi-card">
            <div className="um-kpi-card-inner">
              <div className="um-kpi-card-text">
                <span className="um-kpi-label">Administrators</span>
                <span className="um-kpi-value" aria-live="polite">
                  {adminCount.toLocaleString()}
                </span>
                <span className="um-kpi-sub">
                  {totalUsers > 0 ? `${Math.round((adminCount / totalUsers) * 100)}% of total` : "—"}
                </span>
              </div>
              <div className="um-kpi-icon um-kpi-icon-purple" aria-hidden>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
              </div>
            </div>
          </div>
          <div className="um-kpi-card">
            <div className="um-kpi-card-inner">
              <div className="um-kpi-card-text">
                <span className="um-kpi-label">Standard users</span>
                <span className="um-kpi-value" aria-live="polite">
                  {standardCount.toLocaleString()}
                </span>
                <span className="um-kpi-sub">Default role · login access</span>
              </div>
              <div className="um-kpi-icon um-kpi-icon-green" aria-hidden>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
                  <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        <div className="um-section-header">
          <h2 className="um-section-title">Users</h2>
          <div className="um-header-actions">
            <button type="button" className="um-btn-outline" onClick={exportUsersCSV} disabled={filtered.length === 0}>
              Export
            </button>
            <button className="um-btn-primary" onClick={() => setShowAddModal(true)}>
              + Add User
            </button>
          </div>
        </div>

        {/* filters */}
        <div className="um-filters">
          <div className="um-search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="text"
              placeholder="Search by name or email"
              className="um-search-input"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <select
            className="um-filter-select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="">All Roles</option>
            <option value="admin">Admin</option>
            <option value="standard">Standard</option>
          </select>
        </div>

        {/* table */}
        <div className="um-table-wrap">
          <table className="um-table">
            <thead>
              <tr>
                <th>USER</th>
                <th>ROLE</th>
                <th>INSTITUTION</th>
                <th>CREATED</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="4" className="um-table-empty">Loading...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan="4" className="um-table-empty">No users found</td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr
                    key={u.id}
                    className={`um-row ${selectedUser?.id === u.id ? "um-row-selected" : ""}`}
                    onClick={() => setSelectedUser(u)}
                  >
                    <td>
                      <div className="um-user-cell">
                        <div
                          className="um-avatar"
                          style={{ background: getColor(u.username) }}
                        >
                          {getInitials(u.username)}
                        </div>
                        <div>
                          <div className="um-user-name">{u.username}</div>
                          <div className="um-user-email">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`um-role-badge ${u.role === "admin" ? "um-role-badge-admin" : "um-role-badge-std"}`}>
                        {u.role.toUpperCase()}
                      </span>
                    </td>
                    <td className="um-institution-cell">{u.institution || "—"}</td>
                    <td className="um-last-active">
                      {u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* detail sidebar */}
      {selectedUser && (
        <div className="um-sidebar">
          <button
            className="um-sidebar-close"
            onClick={() => setSelectedUser(null)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          {/* avatar */}
          <div className="um-sidebar-avatar-wrap">
            <div
              className="um-sidebar-avatar"
              style={{ background: getColor(selectedUser.username) }}
            >
              {getInitials(selectedUser.username)}
            </div>
          </div>

          <h2 className="um-sidebar-name">{selectedUser.username}</h2>
          <span className="um-sidebar-role">{selectedUser.role === "admin" ? "Administrator" : "Standard User"}</span>

          {/* info */}
          <div className="um-sidebar-info">
            <div className="um-sidebar-row">
              <span className="um-sidebar-label">Email</span>
              <span className="um-sidebar-value">{selectedUser.email}</span>
            </div>
            <div className="um-sidebar-row">
              <span className="um-sidebar-label">User ID</span>
              <span className="um-sidebar-value">USR-{String(selectedUser.id).padStart(4, "0")}</span>
            </div>
            <div className="um-sidebar-row">
              <span className="um-sidebar-label">Institution</span>
              <span className="um-sidebar-value">{selectedUser.institution || "—"}</span>
            </div>
            <div className="um-sidebar-row">
              <span className="um-sidebar-label">Specialization</span>
              <span className="um-sidebar-value">{selectedUser.specialization || "—"}</span>
            </div>
            <div className="um-sidebar-row">
              <span className="um-sidebar-label">Created</span>
              <span className="um-sidebar-value">
                {selectedUser.created_at ? new Date(selectedUser.created_at).toLocaleDateString() : "—"}
              </span>
            </div>
          </div>

          {/* management zone */}
          <div className="um-sidebar-section">
            <h3 className="um-sidebar-section-title" style={{ color: "#EF4444" }}>
              MANAGEMENT ZONE
            </h3>
            <div className="um-management-actions">
              <button
                className="um-edit-btn"
                onClick={() => openEditModal(selectedUser)}
              >
                Edit User
              </button>
              <button
                className="um-delete-btn"
                onClick={() => handleDeleteUser(selectedUser.id)}
              >
                Delete User
              </button>
            </div>
          </div>
        </div>
      )}

      {/* add user modal */}
      {showAddModal && (
        <div className="um-modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="um-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="um-modal-title">Add New User</h2>
            {addError && <div className="um-modal-error">{addError}</div>}
            <form onSubmit={handleAddUser} className="um-modal-form">
              <div className="um-modal-field">
                <label>Username</label>
                <input
                  type="text"
                  value={addForm.username}
                  onChange={(e) => setAddForm({ ...addForm, username: e.target.value })}
                  required
                />
              </div>
              <div className="um-modal-field">
                <label>Email</label>
                <input
                  type="email"
                  value={addForm.email}
                  onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                  required
                />
              </div>
              <div className="um-modal-field">
                <label>Password</label>
                <input
                  type="password"
                  value={addForm.password}
                  onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                  required
                />
              </div>
              <div className="um-modal-field">
                <label>Role</label>
                <select
                  value={addForm.role}
                  onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}
                >
                  <option value="standard">Standard</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="um-modal-field">
                <label>Institution</label>
                <input
                  type="text"
                  value={addForm.institution}
                  onChange={(e) => setAddForm({ ...addForm, institution: e.target.value })}
                  placeholder="e.g. Harvard Medical School"
                />
              </div>
              <div className="um-modal-field">
                <label>Specialization</label>
                <input
                  type="text"
                  value={addForm.specialization}
                  onChange={(e) => setAddForm({ ...addForm, specialization: e.target.value })}
                  placeholder="e.g. Cardiology"
                />
              </div>
              <div className="um-modal-actions">
                <button type="button" className="um-btn-outline" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="um-btn-primary">
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* edit user modal */}
      {showEditModal && selectedUser && (
        <div className="um-modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="um-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="um-modal-title">Edit User</h2>
            {editError && <div className="um-modal-error">{editError}</div>}
            <form onSubmit={handleEditUser} className="um-modal-form">
              <div className="um-modal-field">
                <label>Username</label>
                <input
                  type="text"
                  value={editForm.username}
                  onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                  required
                />
              </div>
              <div className="um-modal-field">
                <label>Email</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  required
                />
              </div>
              <div className="um-modal-field">
                <label>New Password (leave blank to keep current)</label>
                <input
                  type="password"
                  value={editForm.password}
                  onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                  placeholder="••••••••"
                />
              </div>
              <div className="um-modal-field">
                <label>Role</label>
                <select
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                >
                  <option value="standard">Standard</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="um-modal-field">
                <label>Institution</label>
                <input
                  type="text"
                  value={editForm.institution}
                  onChange={(e) => setEditForm({ ...editForm, institution: e.target.value })}
                  placeholder="e.g. Harvard Medical School"
                />
              </div>
              <div className="um-modal-field">
                <label>Specialization</label>
                <input
                  type="text"
                  value={editForm.specialization}
                  onChange={(e) => setEditForm({ ...editForm, specialization: e.target.value })}
                  placeholder="e.g. Cardiology"
                />
              </div>
              <div className="um-modal-actions">
                <button type="button" className="um-btn-outline" onClick={() => setShowEditModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="um-btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default UserManagement;
