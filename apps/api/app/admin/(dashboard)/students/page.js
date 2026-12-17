"use client";

import { useEffect, useState } from "react";

export default function AdminStudentsPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadUsers() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/students");
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || "Could not load users.");
      setUsers(data.users || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function toggleEnrollment(userId, currentlyActive) {
    setError("");
    setMessage("");
    const action = currentlyActive ? "REVOKE" : "GRANT";
    const res = await fetch(`/api/v1/admin/students/${userId}/enrollment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data?.error?.message || "Failed to update enrollment.");
      return;
    }
    setMessage(`Enrollment ${action === "GRANT" ? "granted" : "revoked"}.`);
    await loadUsers();
  }

  async function toggleStatus(userId, currentStatus) {
    setError("");
    setMessage("");
    const nextStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    const res = await fetch(`/api/v1/admin/students/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data?.error?.message || "Failed to update account status.");
      return;
    }
    setMessage(`Account status updated to ${nextStatus}.`);
    await loadUsers();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Students & Enrollment</h1>
          <p className="page-subtitle">Manage registered accounts and grant or revoke course access.</p>
        </div>
        <button type="button" className="btn" onClick={loadUsers}>
          Refresh
        </button>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}
      {message ? <div className="alert alert-success">{message}</div> : null}

      <div className="card">
        {loading ? (
          <p style={{ margin: 0, color: "var(--text-muted)" }}>Loading accounts...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Account Status</th>
                  <th>Course Enrollment</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const hasActiveEnrollment = user.enrollments?.some((e) => e.status === "ACTIVE");
                  return (
                    <tr key={user.id}>
                      <td>{user.name}</td>
                      <td>{user.email}</td>
                      <td>
                        <span className="badge">{user.role}</span>
                      </td>
                      <td>
                        <span className={`badge ${user.status === "ACTIVE" ? "badge-active" : "badge-suspended"}`}>
                          {user.status}
                        </span>
                      </td>
                      <td>
                        {user.role === "ADMIN" ? (
                          <span className="badge badge-approved">Admin Access</span>
                        ) : (
                          <span className={`badge ${hasActiveEnrollment ? "badge-active" : "badge-revoked"}`}>
                            {hasActiveEnrollment ? "ENROLLED" : "NOT ENROLLED"}
                          </span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          {user.role !== "ADMIN" ? (
                            <button
                              type="button"
                              className={`btn btn-sm ${hasActiveEnrollment ? "btn-danger" : "btn-primary"}`}
                              onClick={() => toggleEnrollment(user.id, hasActiveEnrollment)}
                            >
                              {hasActiveEnrollment ? "Revoke Enrollment" : "Grant Enrollment"}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => toggleStatus(user.id, user.status)}
                          >
                            {user.status === "ACTIVE" ? "Suspend" : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ color: "var(--text-muted)" }}>
                      No users registered yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
