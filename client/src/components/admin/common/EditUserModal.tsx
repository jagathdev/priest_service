"use client";

import { getAdminToken } from "@/features/dashboard/dashboardApi";
import React, { useEffect, useState } from "react";

interface EditUserFormData {
  name: string;
  email: string;
  mobileNumber: string;
  whatsappNumber: string;
  isVerified: boolean;
  status: "Active" | "Inactive";
  utmSource: string;
  referrer: string;
  landingPage: string;
}

interface EditUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  onSuccess: (updatedFields: EditUserFormData) => void;
  onAddAddress: () => void;
  onEditAddress: (idx: number, addr: any) => void;
  onDeleteAddress: (idx: number) => void;
}

export default function EditUserModal({
  isOpen,
  onClose,
  user,
  onSuccess,
  onAddAddress,
  onEditAddress,
  onDeleteAddress,
}: EditUserModalProps) {
  const [formData, setFormData] = useState<EditUserFormData>({
    name: "",
    email: "",
    mobileNumber: "",
    whatsappNumber: "",
    isVerified: false,
    status: "Active",
    utmSource: "",
    referrer: "",
    landingPage: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen && user) {
      setFormData({
        name: user.name || "",
        email: user.email || "",
        mobileNumber: user.mobileNumber || "",
        whatsappNumber: user.whatsappNumber || "",
        isVerified: Boolean(user.isVerified),
        status: user.status || "Active",
        utmSource: user.utmSource || "",
        referrer: user.referrer || "",
        landingPage: user.landingPage || "",
      });
      setError("");
    }
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const handleSave = async () => {
    if (!formData.name.trim() || !formData.mobileNumber.trim()) {
      setError("Name and mobile number are required");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";
      const token = getAdminToken();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${baseUrl}/api/admin/users/${user._id}`, {
        method: "PUT",
        headers,
        credentials: "include",
        body: JSON.stringify(formData),
      });

      const resData = await res.json();
      if (!res.ok || !resData.success) {
        throw new Error(resData.message || "Failed to update user details");
      }

      onSuccess(formData);
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to update user");
    } finally {
      setSaving(false);
    }
  };

  const addresses = user.addresses || [];

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl border border-gray-150 animate-in fade-in zoom-in-95 duration-200">
        {/* Sticky Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-150 shrink-0">
          <h3 className="text-base font-bold text-gray-900">Edit User Details</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-lg font-bold cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="px-6 py-4 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              User Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500"
              placeholder="Enter full name"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">Email Address</label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500"
              placeholder="user@example.com"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Mobile Number <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                value={formData.mobileNumber}
                onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
                className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500"
                placeholder="10-digit mobile number"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">WhatsApp Number</label>
              <input
                type="tel"
                value={formData.whatsappNumber}
                onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
                className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500"
                placeholder="10-digit WhatsApp number"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as "Active" | "Inactive" })}
                className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500 bg-white"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div className="flex items-end pb-1.5">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formData.isVerified}
                  onChange={(e) => setFormData({ ...formData, isVerified: e.target.checked })}
                  className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-xs font-bold text-gray-700">Verified Account</span>
              </label>
            </div>
          </div>

          <div className="pt-3 border-t border-gray-100 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Attribution &amp; First-Visit
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">UTM Source</label>
                <input
                  type="text"
                  value={formData.utmSource}
                  onChange={(e) => setFormData({ ...formData, utmSource: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500"
                  placeholder="e.g. Direct, google"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">Referral Source</label>
                <input
                  type="text"
                  value={formData.referrer}
                  onChange={(e) => setFormData({ ...formData, referrer: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500"
                  placeholder="https://..."
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">Landing Page</label>
              <input
                type="text"
                value={formData.landingPage}
                onChange={(e) => setFormData({ ...formData, landingPage: e.target.value })}
                className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500"
                placeholder="/homa"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-gray-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                Saved Addresses ({addresses.length})
              </p>
              <button
                type="button"
                onClick={onAddAddress}
                className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 cursor-pointer"
              >
                + Add Address
              </button>
            </div>

            {addresses.length > 0 ? (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {addresses.map((addr: any, idx: number) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-gray-200 bg-gray-50/70"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-800 truncate">
                        {addr.type || "Home"} {addr.name ? `• ${addr.name}` : ""}
                      </p>
                      <p className="text-[11px] text-gray-500 truncate">
                        {[addr.addressLine1, addr.city, addr.state].filter(Boolean).join(", ")}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditAddress(idx, addr)}
                        className="px-2 py-1 text-[11px] font-semibold text-gray-600 hover:text-emerald-600 bg-white border border-gray-200 rounded-lg cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAddress(idx)}
                        className="px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 bg-white border border-gray-200 rounded-lg cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-400 italic">No saved addresses yet.</p>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="px-6 py-4 border-t border-gray-150 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm disabled:opacity-60 cursor-pointer"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
