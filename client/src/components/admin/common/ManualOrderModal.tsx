"use client";

import React, { useEffect, useState, useMemo } from "react";
import { XMarkIcon } from "@heroicons/react/24/outline";

interface PackageItem {
  name?: string;
  title?: string;
  priceINR?: number;
  listPriceINR?: number;
  price?: number;
  discountedPrice?: number;
  devotees?: number;
  maxParticipants?: number;
  extraParticipantPrice?: number;
  extraAncestorPrice?: number;
}

interface ServiceItem {
  _id: string;
  name?: string;
  title?: string;
  priceINR?: number;
  price?: number;
  extraParticipantPrice?: number;
  extraAncestorPrice?: number;
  packages?: PackageItem[];
}

interface ParticipantRow {
  name: string;
  gotra: string;
}

interface ManualOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  showToast: (message: string, type?: "success" | "error") => void;
  editOrder?: any;
}

const DEFAULT_PARTICIPANTS: ParticipantRow[] = [
  { name: "", gotra: "" },
  { name: "", gotra: "" },
  { name: "", gotra: "" },
  { name: "", gotra: "" },
];

export default function ManualOrderModal({
  isOpen,
  onClose,
  onSuccess,
  showToast,
  editOrder,
}: ManualOrderModalProps) {
  const [saving, setSaving] = useState(false);
  const [pujasList, setPujasList] = useState<ServiceItem[]>([]);
  const [homasList, setHomasList] = useState<ServiceItem[]>([]);
  const [manualAmountOverride, setManualAmountOverride] = useState(false);

  const [form, setForm] = useState({
    customerName: "",
    whatsappNumber: "",
    email: "",
    serviceType: "Pooja" as "Pooja" | "Homa",
    serviceId: "",
    itemName: "",
    packageName: "",
    amount: "",
    gotra: "",
    prayerWishes: "",
    scheduledDate: "",
    paymentStatus: "paid",
    paymentMethod: "cash",
    transactionId: "",
    orderStatus: "confirmed",
    participants: DEFAULT_PARTICIPANTS.map((p) => ({ ...p })),
    ancestors: [{ name: "", gotra: "" }],
  });

  useEffect(() => {
    if (!isOpen) return;
    if (editOrder) {
      setManualAmountOverride(true);
      const rawParticipants = Array.isArray(editOrder.participants) ? editOrder.participants : [];
      const nonAncestors = rawParticipants.filter((p: any) => !p.isAncestor && p.role !== "ancestor");
      const ancestorList = rawParticipants.filter((p: any) => p.isAncestor || p.role === "ancestor");
      setForm({
        customerName: editOrder.customerName || editOrder.customer?.name || "",
        whatsappNumber: (editOrder.whatsappNumber || editOrder.mobileNumber || editOrder.customer?.mobileNumber || "").replace(/\D/g, "").slice(-10),
        email: editOrder.customer?.email || "",
        serviceType: /hom/i.test(editOrder.serviceType || "") ? "Homa" : "Pooja",
        serviceId: editOrder.serviceId || "",
        itemName: editOrder.itemName || editOrder.pooja || "",
        packageName: editOrder.packageName || "",
        amount: String(editOrder.pricing?.total ?? editOrder.amount ?? ""),
        gotra: editOrder.gotra || "",
        prayerWishes: editOrder.wish || editOrder.prayerWishes || "",
        scheduledDate: editOrder.scheduledDate ? new Date(editOrder.scheduledDate).toISOString().split("T")[0] : "",
        paymentStatus: editOrder.paymentStatus || "paid",
        paymentMethod: editOrder.paymentMethod || editOrder.paymentDetails?.paymentMethod || "cash",
        transactionId: editOrder.transactionId || editOrder.paymentId || editOrder.paymentDetails?.transactionId || "",
        orderStatus: editOrder.orderStatus || "confirmed",
        participants: nonAncestors.length > 0
          ? nonAncestors.map((p: any) => ({ name: p.name || "", gotra: p.gotra || "" }))
          : DEFAULT_PARTICIPANTS.map((p) => ({ ...p })),
        ancestors: ancestorList.length > 0
          ? ancestorList.map((a: any) => ({ name: a.name || "", gotra: a.gotra || "" }))
          : [{ name: "", gotra: "" }],
      });
    }
  }, [isOpen, editOrder]);

  useEffect(() => {
    if (!isOpen || (pujasList.length > 0 && homasList.length > 0)) return;
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000";
    Promise.all([
      fetch(`${baseUrl}/api/pujas`, { credentials: "include" }).then((r) => r.json()).catch(() => null),
      fetch(`${baseUrl}/api/homas`, { credentials: "include" }).then((r) => r.json()).catch(() => null),
    ]).then(([pRes, hRes]) => {
      if (pRes) setPujasList(Array.isArray(pRes) ? pRes : pRes.pujas || pRes.data || []);
      if (hRes) setHomasList(Array.isArray(hRes) ? hRes : hRes.homas || hRes.data || []);
    });
  }, [isOpen, pujasList.length, homasList.length]);

  const activeList = form.serviceType === "Homa" ? homasList : pujasList;
  const selectedService = useMemo(
    () => activeList.find((item) => (item.name || item.title) === form.itemName),
    [activeList, form.itemName]
  );
  const packages = useMemo(() => selectedService?.packages || [], [selectedService]);
  const selectedPkg = useMemo(
    () => packages.find((p) => (p.name || p.title) === form.packageName),
    [packages, form.packageName]
  );

  const isTharpanam = /tarpanam|tharpanam/i.test(form.itemName || "");

  // Dynamic pricing calculation matching user /sankalp flow
  useEffect(() => {
    if (!isOpen) return;
    if (editOrder) {
      setManualAmountOverride(true);
      const rawParticipants = Array.isArray(editOrder.participants) ? editOrder.participants : [];
      const nonAncestors = rawParticipants.filter((p: any) => !p.isAncestor && p.role !== "ancestor");
      const ancestorList = rawParticipants.filter((p: any) => p.isAncestor || p.role === "ancestor");
      setForm({
        customerName: editOrder.customerName || editOrder.customer?.name || "",
        whatsappNumber: (editOrder.whatsappNumber || editOrder.mobileNumber || editOrder.customer?.mobileNumber || "").replace(/\D/g, "").slice(-10),
        email: editOrder.customer?.email || "",
        serviceType: /hom/i.test(editOrder.serviceType || "") ? "Homa" : "Pooja",
        serviceId: editOrder.serviceId || "",
        itemName: editOrder.itemName || editOrder.pooja || "",
        packageName: editOrder.packageName || "",
        amount: String(editOrder.pricing?.total ?? editOrder.amount ?? ""),
        gotra: editOrder.gotra || "",
        prayerWishes: editOrder.wish || editOrder.prayerWishes || "",
        scheduledDate: editOrder.scheduledDate ? new Date(editOrder.scheduledDate).toISOString().split("T")[0] : "",
        paymentStatus: editOrder.paymentStatus || "paid",
        paymentMethod: editOrder.paymentMethod || editOrder.paymentDetails?.paymentMethod || "cash",
        transactionId: editOrder.transactionId || editOrder.paymentId || editOrder.paymentDetails?.transactionId || "",
        orderStatus: editOrder.orderStatus || "confirmed",
        participants: nonAncestors.length > 0
          ? nonAncestors.map((p: any) => ({ name: p.name || "", gotra: p.gotra || "" }))
          : DEFAULT_PARTICIPANTS.map((p) => ({ ...p })),
        ancestors: ancestorList.length > 0
          ? ancestorList.map((a: any) => ({ name: a.name || "", gotra: a.gotra || "" }))
          : [{ name: "", gotra: "" }],
      });
    }
  }, [isOpen, editOrder]);

  useEffect(() => {
    if (manualAmountOverride || !selectedService) return;
    const isEditingSameService = Boolean(
      editOrder && form.itemName === (editOrder.itemName || editOrder.pooja || "")
    );
    const basePrice = isEditingSameService
      ? Number(editOrder.pricing?.total ?? editOrder.amount ?? 0)
      : selectedPkg
      ? Number(selectedPkg.priceINR ?? selectedPkg.discountedPrice ?? selectedPkg.price ?? 0)
      : Number(selectedService.priceINR ?? selectedService.price ?? 0);

    const includedParticipants = selectedPkg?.devotees || selectedPkg?.maxParticipants || 4;
    const extraParticipantFee = Number(
      selectedPkg?.extraParticipantPrice ?? selectedService.extraParticipantPrice ?? 300
    );
    const extraParticipantsCount = Math.max(0, form.participants.length - includedParticipants);

    const extraAncestorFee = Number(
      selectedPkg?.extraAncestorPrice ?? selectedService.extraAncestorPrice ?? 300
    );
    const extraAncestorsCount = isTharpanam ? Math.max(0, form.ancestors.length - 1) : 0;

    const total =
      basePrice +
      extraParticipantsCount * extraParticipantFee +
      extraAncestorsCount * extraAncestorFee;

    setForm((prev) => ({ ...prev, amount: total > 0 ? String(total) : prev.amount }));
  }, [
    selectedService,
    selectedPkg,
    form.participants.length,
    form.ancestors.length,
    isTharpanam,
    manualAmountOverride,
  ]);

  const resetForm = () => {
    setManualAmountOverride(false);
    setForm({
      customerName: "",
      whatsappNumber: "",
      email: "",
      serviceType: "Pooja",
      serviceId: "",
      itemName: "",
      packageName: "",
      amount: "",
      gotra: "",
      prayerWishes: "",
      scheduledDate: "",
      paymentStatus: "paid",
      paymentMethod: "cash",
      transactionId: "",
      orderStatus: "confirmed",
      participants: DEFAULT_PARTICIPANTS.map((p) => ({ ...p })),
      ancestors: [{ name: "", gotra: "" }],
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = form.whatsappNumber.replace(/\D/g, "");
    if (!form.customerName.trim() || !form.itemName.trim() || !form.amount || !form.transactionId.trim()) {
      showToast("Please fill in customer name, service name, amount, and transaction ID.", "error");
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      showToast("Please enter a valid 10-digit mobile number.", "error");
      return;
    }
    setSaving(true);
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000";
      const combinedParticipants = [
        ...form.participants
          .filter((p) => p.name.trim())
          .map((p) => ({ ...p, isAncestor: false, role: "participant" })),
        ...(isTharpanam
          ? form.ancestors
              .filter((a) => a.name.trim())
              .map((a) => ({ ...a, isAncestor: true, role: "ancestor" }))
          : []),
      ];

      const url = editOrder
        ? `${baseUrl}/api/admin/orders/${editOrder._id}`
        : `${baseUrl}/api/admin/orders/manual`;
      const res = await fetch(url, {
        method: editOrder ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...form,
          wish: form.prayerWishes,
          amount: Number(form.amount),
          participants: combinedParticipants,
        }),
      });
      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.message || (editOrder ? "Failed to update order" : "Failed to create manual order"));
      }
      showToast(editOrder ? "Order updated successfully!" : "Manual order created successfully!", "success");
      resetForm();
      onSuccess();
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to create manual order", "error");
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-gray-100 bg-gray-50/60 shrink-0">
          <div>
            <h2 className="text-base font-black text-gray-900">{editOrder ? "Edit Order Details" : "Create Manual Order"}</h2>
            <p className="text-xs text-gray-500">{editOrder ? "Update devotee, payment, or sankalpam details." : "Add an offline/phone booking directly to the orders list."}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200/70 transition cursor-pointer"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        <form id="manual-order-form" onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Devotee Name *</label>
              <input
                type="text"
                required
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                placeholder="e.g. Ramesh Sharma"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Phone / WhatsApp (10 digits) *</label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                required
                value={form.whatsappNumber}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 10);
                  setForm({ ...form, whatsappNumber: digitsOnly });
                }}
                placeholder="e.g. 9876543210"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Service Type *</label>
              <select
                value={form.serviceType}
                onChange={(e) => {
                  setManualAmountOverride(false);
                  setForm({
                    ...form,
                    serviceType: e.target.value as "Pooja" | "Homa",
                    serviceId: "",
                    itemName: "",
                    packageName: "",
                    amount: "",
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="Pooja">Puja</option>
                <option value="Homa">Homa</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Total Amount (INR)</label>
              <div className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/60 text-sm font-black text-emerald-700">
                {form.amount ? `₹${Number(form.amount).toLocaleString("en-IN")}` : "₹0"}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Service / Ritual Name *</label>
            <select
              required
              value={form.itemName}
              onChange={(e) => {
                setManualAmountOverride(false);
                const selectedName = e.target.value;
                const found = activeList.find((item) => (item.name || item.title) === selectedName);
                const firstPkg = found?.packages && found.packages.length > 0 ? found.packages[0] : null;
                const pkgPrice = firstPkg ? (firstPkg.priceINR ?? firstPkg.discountedPrice ?? firstPkg.price) : (found?.priceINR ?? found?.price);
                setForm({
                  ...form,
                  itemName: selectedName,
                  serviceId: found?._id || "",
                  packageName: firstPkg ? (firstPkg.name || firstPkg.title || "") : "",
                  amount: pkgPrice !== undefined ? String(pkgPrice) : "",
                });
              }}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">-- Select {form.serviceType === "Homa" ? "Homa" : "Puja"} --</option>
              {activeList.map((item) => {
                const label = item.name || item.title || "";
                const itemPrice = item.priceINR ?? item.price;
                return (
                  <option key={item._id} value={label}>
                    {label} {itemPrice ? `(₹${itemPrice})` : ""}
                  </option>
                );
              })}
            </select>
          </div>

          {packages.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Package</label>
              <select
                value={form.packageName}
                onChange={(e) => {
                  setManualAmountOverride(false);
                  setForm({ ...form, packageName: e.target.value });
                }}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {packages.map((p, i) => {
                  const pLabel = p.name || p.title || `Package ${i + 1}`;
                  const pPrice = p.priceINR ?? p.discountedPrice ?? p.price;
                  return (
                    <option key={i} value={pLabel}>
                      {pLabel} {pPrice !== undefined ? `(₹${pPrice})` : ""}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Gotra (Optional)</label>
            <input
              type="text"
              value={form.gotra}
              onChange={(e) => setForm({ ...form, gotra: e.target.value })}
              placeholder="e.g. Bharadwaja"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Payment Method</label>
              <select
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="manual">Manual</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Payment Status</label>
              <select
                value={form.paymentStatus}
                onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Transaction ID *</label>
            <input
              type="text"
              required
              value={form.transactionId}
              onChange={(e) => setForm({ ...form, transactionId: e.target.value })}
              placeholder="e.g. UPI Ref / Bank Txn ID"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-gray-700">Participants (Optional)</label>
              <button
                type="button"
                onClick={() => {
                  setManualAmountOverride(false);
                  setForm({
                    ...form,
                    participants: [...form.participants, { name: "", gotra: "" }],
                  });
                }}
                className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 cursor-pointer"
              >
                + Add Participant
              </button>
            </div>
            <div className="space-y-2">
              {form.participants.map((p, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={p.name}
                    onChange={(e) => {
                      const updated = [...form.participants];
                      updated[idx] = { ...updated[idx], name: e.target.value };
                      setForm({ ...form, participants: updated });
                    }}
                    placeholder={`Participant ${idx + 1} Name`}
                    className="flex-1 px-3 py-1.5 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <input
                    type="text"
                    value={p.gotra}
                    onChange={(e) => {
                      const updated = [...form.participants];
                      updated[idx] = { ...updated[idx], gotra: e.target.value };
                      setForm({ ...form, participants: updated });
                    }}
                    placeholder="Gotra"
                    className="w-32 px-3 py-1.5 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  {form.participants.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setManualAmountOverride(false);
                        const updated = form.participants.filter((_, i) => i !== idx);
                        setForm({ ...form, participants: updated });
                      }}
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 cursor-pointer"
                    >
                      <XMarkIcon className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {isTharpanam && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-gray-700">Ancestors (Optional)</label>
                <button
                  type="button"
                  onClick={() => {
                    setManualAmountOverride(false);
                    setForm({
                      ...form,
                      ancestors: [...form.ancestors, { name: "", gotra: "" }],
                    });
                  }}
                  className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                >
                  + Add Ancestor
                </button>
              </div>
              <div className="space-y-2">
                {form.ancestors.map((a, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={a.name}
                      onChange={(e) => {
                        const updated = [...form.ancestors];
                        updated[idx] = { ...updated[idx], name: e.target.value };
                        setForm({ ...form, ancestors: updated });
                      }}
                      placeholder={`Ancestor ${idx + 1} Name`}
                      className="flex-1 px-3 py-1.5 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <input
                      type="text"
                      value={a.gotra}
                      onChange={(e) => {
                        const updated = [...form.ancestors];
                        updated[idx] = { ...updated[idx], gotra: e.target.value };
                        setForm({ ...form, ancestors: updated });
                      }}
                      placeholder="Gotra"
                      className="w-32 px-3 py-1.5 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    {form.ancestors.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setManualAmountOverride(false);
                          const updated = form.ancestors.filter((_, i) => i !== idx);
                          setForm({ ...form, ancestors: updated });
                        }}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 cursor-pointer"
                      >
                        <XMarkIcon className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Prayer Wishes / Notes (Optional)</label>
            <textarea
              rows={2}
              value={form.prayerWishes}
              onChange={(e) => setForm({ ...form, prayerWishes: e.target.value })}
              placeholder="Any special sankalpam or notes..."
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

        </form>

        <div className="flex items-center justify-end gap-2.5 px-5 sm:px-6 py-3.5 border-t border-gray-100 bg-gray-50/60 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-600 hover:bg-gray-50 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="manual-order-form"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-sm transition cursor-pointer"
          >
            {saving ? (editOrder ? "Saving..." : "Creating...") : (editOrder ? "Save Changes" : "Create Order")}
          </button>
        </div>
      </div>
    </div>
  );
}
