"use client";

import React, { useEffect, useState, useCallback } from "react";
import { apiClient } from "@/services/api";

interface AdminUser {
  _id: string;
  name: string;
  email: string;
  adminRole: "super_admin" | "admin";
  permissions: string[];
  isActive: boolean;
  lastLoginAt?: string;
}

const SECTION_OPTIONS = [
  { key: "dashboard", label: "Dashboard" },
  { key: "orders", label: "Orders & Bookings" },
  { key: "service-dispatch", label: "Service Dispatch" },
  { key: "pujas", label: "Pujas" },
  { key: "homas", label: "Homas" },
  { key: "users", label: "Users" },
  { key: "promo-codes", label: "Promo Codes" },
  { key: "visitors", label: "Visitors / Analytics" },
  { key: "pre-orders", label: "Pre-Orders" },
  { key: "feedback", label: "Feedback" },
];

export default function AdminsSection() {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminRole, setAdminRole] = useState<"admin" | "super_admin">("admin");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  const fetchAdmins = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiClient("/api/admin/admins", { method: "GET" });
      setAdmins(Array.isArray(res?.data) ? res.data : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load admins");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  const togglePermission = (key: string) => {
    setPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setEmail("");
    setPassword("");
    setAdminRole("admin");
    setPermissions([]);
  };

  const handleStartEdit = (admin: AdminUser) => {
    setError("");
    setEditingId(admin._id);
    setName(admin.name || "");
    setEmail(admin.email || "");
    setPassword("");
    setAdminRole(admin.adminRole || "admin");
    setPermissions(Array.isArray(admin.permissions) ? admin.permissions : []);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim() || (!editingId && (!email.trim() || password.length < 6))) {
      setError("Name, email, and a password (min 6 chars) are required.");
      return;
    }
    if (editingId && password && password.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await apiClient(`/api/admin/admins/${editingId}`, {
          method: "PUT",
          body: JSON.stringify({
            name: name.trim(),
            adminRole,
            permissions: adminRole === "super_admin" ? [] : permissions,
            ...(password ? { password } : {}),
          }),
        });
      } else {
        await apiClient("/api/admin/admins", {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            password,
            adminRole,
            permissions: adminRole === "super_admin" ? [] : permissions,
            isActive: true,
          }),
        });
      }
      resetForm();
      await fetchAdmins();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : editingId ? "Failed to update admin" : "Failed to create admin");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (admin: AdminUser) => {
    setError("");
    try {
      await apiClient(`/api/admin/admins/${admin._id}`, {
        method: "PUT",
        body: JSON.stringify({ isActive: !admin.isActive }),
      });
      await fetchAdmins();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update admin");
    }
  };

  const handleDelete = async (id: string) => {
    setError("");
    try {
      await apiClient(`/api/admin/admins/${id}`, { method: "DELETE" });
      await fetchAdmins();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete admin");
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
        <h2 className="text-lg font-bold text-gray-900 mb-4">
          {editingId ? "Edit Admin Access" : "Create New Admin"}
        </h2>
        {error && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Admin Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl border border-gray-200 px-3.5 py-2 text-sm focus:outline-none focus:border-emerald-500"
              required
            />
            <input
              type="email"
              placeholder="Admin Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={Boolean(editingId)}
              className="rounded-xl border border-gray-200 px-3.5 py-2 text-sm focus:outline-none focus:border-emerald-500 disabled:bg-gray-100 disabled:text-gray-500"
              required
            />
            <input
              type="password"
              placeholder={editingId ? "New Password (optional)" : "Password (min 6 chars)"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-xl border border-gray-200 px-3.5 py-2 text-sm focus:outline-none focus:border-emerald-500"
              required={!editingId}
            />
            <select
              value={adminRole}
              onChange={(e) => setAdminRole(e.target.value as "admin" | "super_admin")}
              className="rounded-xl border border-gray-200 px-3.5 py-2 text-sm bg-white focus:outline-none focus:border-emerald-500"
            >
              <option value="admin">Limited Admin</option>
              <option value="super_admin">Super Admin (All Access)</option>
            </select>
          </div>

          {adminRole === "admin" && (
            <div>
              <p className="text-xs font-bold text-gray-600 mb-2">Allowed Sections</p>
              <div className="flex flex-wrap gap-2">
                {SECTION_OPTIONS.map((opt) => {
                  const checked = permissions.includes(opt.key);
                  return (
                    <label
                      key={opt.key}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                        checked
                          ? "bg-emerald-50 border-emerald-400 text-emerald-700"
                          : "bg-gray-50 border-gray-200 text-gray-600"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePermission(opt.key)}
                        className="accent-emerald-600"
                      />
                      {opt.label}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold disabled:opacity-50 cursor-pointer transition"
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Save Changes"
                  : "+ Create Admin"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 text-sm font-bold cursor-pointer transition"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-gray-900">
            Admin Accounts ({admins.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Allowed Sections</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-gray-400">
                    Loading admins...
                  </td>
                </tr>
              ) : admins.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-gray-400">
                    No admin accounts found.
                  </td>
                </tr>
              ) : (
                admins.map((a) => (
                  <tr key={a._id} className="hover:bg-gray-50/60">
                    <td className="px-5 py-3 font-semibold text-gray-900">{a.name}</td>
                    <td className="px-5 py-3 text-gray-600">{a.email}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                          a.adminRole === "super_admin"
                            ? "bg-purple-50 text-purple-700"
                            : "bg-blue-50 text-blue-700"
                        }`}
                      >
                        {a.adminRole === "super_admin" ? "Super Admin" : "Admin"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-gray-600">
                      {a.adminRole === "super_admin"
                        ? "All Sections"
                        : a.permissions?.length
                          ? a.permissions.join(", ")
                          : "None"}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                          a.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {a.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right space-x-2">
                      <button
                        onClick={() => handleStartEdit(a)}
                        className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleToggleActive(a)}
                        className="text-xs font-bold text-amber-600 hover:underline cursor-pointer"
                      >
                        {a.isActive ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        onClick={() => handleDelete(a._id)}
                        className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
