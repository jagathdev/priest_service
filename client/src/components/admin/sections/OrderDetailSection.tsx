"use client";

import React, { useEffect, useState, useCallback, use } from "react";
import ManualOrderModal from "@/components/admin/common/ManualOrderModal";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftIcon,
  CalendarDaysIcon,
  CreditCardIcon,
  CheckCircleIcon,
  UserIcon,
  SparklesIcon,

  ClockIcon,
  ArrowPathIcon,
  PrinterIcon,
  CheckIcon,
  ShieldCheckIcon,
  VideoCameraIcon,
  XMarkIcon,
  EnvelopeIcon,
  PlayIcon,
  ArrowTopRightOnSquareIcon,
  PencilSquareIcon,
} from "@heroicons/react/24/outline";
import { formatIndianPhoneNumber } from "@/lib/phoneFormatter";
import CustomDropdown from "@/components/admin/common/CustomDropdown";
import CustomSingleDatePicker from "@/components/admin/common/CustomSingleDatePicker";

const STATUS_CONFIG: Record<
  string,
  { label: string; bg: string; text: string; dot: string; border: string }
> = {
  created: {
    label: "Created",
    bg: "bg-slate-50",
    text: "text-slate-700",
    dot: "bg-slate-400",
    border: "border-slate-200",
  },
  confirmed: {
    label: "Confirmed",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    dot: "bg-emerald-500",
    border: "border-emerald-200",
  },
  scheduled: {
    label: "Puja Scheduled",
    bg: "bg-amber-50",
    text: "text-amber-700",
    dot: "bg-amber-500",
    border: "border-amber-200",
  },
  performed: {
    label: "Performed",
    bg: "bg-indigo-50",
    text: "text-indigo-700",
    dot: "bg-indigo-500",
    border: "border-indigo-200",
  },
  completed: {
    label: "Completed",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    dot: "bg-emerald-500",
    border: "border-emerald-200",
  },
  cancelled: {
    label: "Cancelled",
    bg: "bg-rose-50",
    text: "text-rose-700",
    dot: "bg-rose-500",
    border: "border-rose-200",
  },
  refunded: {
    label: "Refunded",
    bg: "bg-purple-50",
    text: "text-purple-700",
    dot: "bg-purple-500",
    border: "border-purple-200",
  },
};

export default function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const orderId = resolvedParams.id;
  const router = useRouter();

  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Video preview modal
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);

  // Helper to convert YouTube or Drive links to embeddable preview URLs
  const getEmbedVideoUrl = (rawUrl: string): { type: "youtube" | "drive" | "direct" | "unknown"; embedUrl: string } => {
    if (!rawUrl) return { type: "unknown", embedUrl: "" };
    const trimmed = rawUrl.trim();

    // YouTube: youtu.be/<id> or youtube.com/watch?v=<id> or youtube.com/embed/<id>
    const ytMatch = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|live\/|shorts\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    if (ytMatch && ytMatch[1]) {
      return { type: "youtube", embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0` };
    }

    // Google Drive: drive.google.com/file/d/<id>/view or drive.google.com/open?id=<id>
    const driveMatch = trimmed.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/);
    if (driveMatch && driveMatch[1]) {
      return { type: "drive", embedUrl: `https://drive.google.com/file/d/${driveMatch[1]}/preview` };
    }

    // Direct video file (mp4, webm, etc.)
    if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(trimmed)) {
      return { type: "direct", embedUrl: trimmed };
    }

    return { type: "unknown", embedUrl: trimmed };
  };

  // Status updating state
  const [isEditingControls, setIsEditingControls] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<string>("created");
  const [scheduledDate, setScheduledDate] = useState<string>("");
  const [videoLink, setVideoLink] = useState<string>("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [isResendingEmail, setIsResendingEmail] = useState(false);
  const [fullEditOpen, setFullEditOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToastMsg({ message, type });
    setTimeout(() => setToastMsg(null), 3500);
  };

  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  useEffect(() => {
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";
    fetch(`${baseUrl}/api/admin/me`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        setIsSuperAdmin((res?.data?.adminRole || "super_admin") === "super_admin");
      })
      .catch(() => setIsSuperAdmin(false));
  }, []);

  const getAdminToken = () => {
    try {
      const match = document.cookie.match(/(?:^|;\s*)adminToken=([^;]*)/);
      if (match) return match[1];
      return "";
    } catch {
      return "";
    }
  };

  const fetchOrderDetails = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";
      const token = getAdminToken();
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${baseUrl}/api/admin/orders/${orderId}`, {
        headers,
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error("Failed to load order details");
      }

      const resData = await res.json();
      if (resData.success && resData.data) {
        const ord = resData.data;
        setOrder(ord);
        setSelectedStatus(ord.orderStatus || "created");
        if (ord.scheduledDate) {
          setScheduledDate(new Date(ord.scheduledDate).toISOString().split("T")[0]);
        }
        setVideoLink(ord.videoLink || "");
      }
    } catch (err: any) {
      setError(err.message || "Could not retrieve order details");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    fetchOrderDetails();
  }, [fetchOrderDetails]);

  const handleUpdateOrder = async () => {
    setIsUpdating(true);
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";
      const token = getAdminToken();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${baseUrl}/api/admin/orders/${order._id}`, {
        method: "PUT",
        headers,
        credentials: "include",
        body: JSON.stringify({
          orderStatus: selectedStatus,
          scheduledDate: scheduledDate || null,
          videoLink: videoLink.trim(),
        }),
      });

      const resData = await res.json();
      if (!res.ok || !resData.success) {
        throw new Error(resData.message || "Failed to update order");
      }

      showToast("Order status & video link updated successfully!", "success");
      setOrder(resData.data);
      setIsEditingControls(false);
    } catch (err: any) {
      showToast(err.message || "Failed to update order", "error");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleResendNotificationEmail = async () => {
    if (!order?._id) return;
    setIsResendingEmail(true);
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";
      const token = getAdminToken();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${baseUrl}/api/admin/orders/${order._id}/resend-email`, {
        method: "POST",
        headers,
        credentials: "include",
      });

      const resData = await res.json();
      if (res.ok && resData.success) {
        showToast(resData.message || "Email notification dispatched successfully!");
      } else {
        showToast(resData.message || "Failed to dispatch email", "error");
      }
    } catch (err: any) {
      console.error("Resend email error:", err);
      showToast(err.message || "Failed to trigger email", "error");
    } finally {
      setIsResendingEmail(false);
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "Not Scheduled";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "Not Scheduled";
    return d.toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatTime = (dateStr?: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  if (loading) {
    return (
      <div className="p-6 md:p-12 flex flex-col items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mb-3" />
        <span className="text-xs font-bold text-gray-500">Loading order details...</span>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="p-6 md:p-12 max-w-xl mx-auto text-center space-y-4">
        <div className="w-12 h-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto">
          <ClockIcon className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-gray-900">Order Not Found</h2>
        <p className="text-xs text-gray-500">{error || "The requested order details could not be found."}</p>
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-sm hover:bg-emerald-700 transition"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          Back to Orders
        </Link>
      </div>
    );
  }

  const currentStatusObj = STATUS_CONFIG[selectedStatus.toLowerCase()] || STATUS_CONFIG.created;
  const serviceName = order.serviceName || order.itemName || "Navagraha Shanti Puja";
  const devoteeName = order.devoteeName || order.customerName || "";
  const basePrice = order.pricing?.basePrice || order.originalAmount || 0;
  const extraParticipantAmount = order.pricing?.extraParticipantAmount || 0;
  const extraParticipantCount = order.pricing?.extraParticipantCount || 0;
  const totalAmount = order.pricing?.total || 0;
  const isPaid = order.paymentStatus === "paid" || order.paymentStatus === "captured" || order.paymentStatus === "successful";
  const displayScheduledDate = scheduledDate || order.scheduledDate;

  return (
    <div className="space-y-5 max-w-[1550px] mx-auto min-h-screen">
      {/* Toast Notification */}
      {toastMsg && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-xs font-bold transition-all ${toastMsg.type === "success"
            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
            : "bg-red-50 text-red-800 border-red-200"
            }`}
        >
          <CheckCircleIcon className="w-4 h-4 text-emerald-600" />
          <span>{toastMsg.message}</span>
        </div>
      )}

      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-50 shadow-2xs mb-2 transition print:hidden"
          >
            <ArrowLeftIcon className="w-3.5 h-3.5" />
            Back
          </button>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Order Details</h1>
          <p className="text-xs text-gray-500 mt-0.5 print:hidden">
            View complete order information and share with the service team.
          </p>
        </div>

        {/* Action Buttons: Edit Order, Resend Email & Print */}
        <div className="flex items-center gap-2.5 print:hidden">
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setFullEditOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold shadow-2xs transition active:scale-95 cursor-pointer"
            >
              <PencilSquareIcon className="w-4 h-4 text-emerald-600" />
              <span>Edit Order</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleResendNotificationEmail}
            disabled={isResendingEmail}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-bold shadow-2xs transition active:scale-95 disabled:opacity-50 cursor-pointer"
            title="Resend confirmation email to configured recipient team"
          >
            <EnvelopeIcon className="w-4 h-4 text-purple-600" />
            <span>{isResendingEmail ? "Sending..." : "Resend Email"}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="w-9 h-9 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 flex items-center justify-center text-gray-600 shadow-2xs transition active:scale-95"
            title="Print order"
          >
            <PrinterIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 5-Column Metric Header Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        {/* Card 1: Order ID */}
        <div className="bg-white rounded-2xl border border-gray-150 p-4 shadow-xs">
          <div className="flex items-center gap-2 text-gray-400 mb-2">
            <span className="w-5 h-5 rounded-md bg-blue-50 text-blue-600 flex items-center justify-center text-[10px] font-bold">#</span>
            <span className="text-[11px] font-semibold text-gray-500">Order ID</span>
          </div>
          <span className="font-mono font-bold text-gray-900 text-xs sm:text-sm block truncate mb-1.5">
            {order.orderNumber}
          </span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${currentStatusObj.bg} ${currentStatusObj.text} border ${currentStatusObj.border}`}
          >
            {currentStatusObj.label}
          </span>
        </div>

        {/* Card 2: Order Date */}
        <div className="bg-white rounded-2xl border border-gray-150 p-4 shadow-xs">
          <div className="flex items-center gap-2 text-gray-400 mb-2">
            <CalendarDaysIcon className="w-4 h-4 text-blue-500" />
            <span className="text-[11px] font-semibold text-gray-500">Order Date</span>
          </div>
          <span className="font-bold text-gray-900 text-xs sm:text-sm block">
            {formatDate(order.createdAt)}
          </span>
          <span className="text-[10px] text-gray-400 font-medium block mt-0.5">
            {formatTime(order.createdAt)}
          </span>
        </div>

        {/* Card 3: Payment Status & Method */}
        <div className="bg-white rounded-2xl border border-gray-150 p-4 shadow-xs">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <div className="flex items-center gap-1.5">
              <CreditCardIcon className="w-4 h-4 text-emerald-500" />
              <span className="text-[11px] font-semibold text-gray-500">Payment Status</span>
            </div>
            {order.paymentDetails?.paymentMethod && (
              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                {order.paymentDetails.paymentMethod}
              </span>
            )}
          </div>
          <span className="font-bold text-emerald-700 text-xs sm:text-sm block capitalize">
            {isPaid ? "Paid" : (order.paymentStatus || "Pending")}
          </span>
          <span className="text-[11px] font-extrabold text-gray-800 block mt-0.5">
            ₹ {totalAmount.toLocaleString("en-IN")}
          </span>
          {order.paymentDetails?.transactionId && (
            <span
              className="text-[9.5px] font-mono text-gray-400 block truncate mt-1 pt-1 border-t border-gray-100"
              title={order.paymentDetails.transactionId}
            >
              Txn: {order.paymentDetails.transactionId}
            </span>
          )}
        </div>

        {/* Card 4: Booking Type */}
        <div className="bg-white rounded-2xl border border-gray-150 p-4 shadow-xs">
          <div className="flex items-center gap-2 text-gray-400 mb-2">
            <SparklesIcon className="w-4 h-4 text-purple-500" />
            <span className="text-[11px] font-semibold text-gray-500">Booking Type</span>
          </div>
          <span className="font-bold text-gray-900 text-xs sm:text-sm block">
            {order.serviceType || "Puja"}
          </span>
          <span className="text-[10px] text-gray-500 font-medium block mt-0.5">
            ({order.packageId || "Individual"})
          </span>
        </div>

        {/* Card 5: Total Amount */}
        <div className="bg-white rounded-2xl border border-gray-150 p-4 shadow-xs col-span-2 md:col-span-1">
          <span className="text-[11px] font-semibold text-gray-500 block mb-2">Total Amount</span>
          <span className="text-xl sm:text-2xl font-black text-emerald-700 tracking-tight block">
            ₹ {totalAmount.toLocaleString("en-IN")}
          </span>
        </div>
      </div>

      {/* Row 2: 3 Cards (User Info, Order Summary, Important Details) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* User Information */}
        <div className="bg-white rounded-2xl border border-gray-150 p-5 shadow-xs">
          <div className="flex items-center gap-2 pb-3 mb-3 border-b border-gray-100 text-gray-900 font-bold text-xs sm:text-sm">
            <UserIcon className="w-4 h-4 text-blue-600" />
            <span>User Information</span>
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-500">Name</span>
              <span className="font-bold text-gray-900">{devoteeName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Email</span>
              <span className="font-medium text-gray-900">{order.customer?.email || ""}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Mobile Number</span>
              <span className="font-bold text-gray-900">
                {formatIndianPhoneNumber(order.mobileNumber)}
              </span>
            </div>
            {(() => {
              const mob = order.mobileNumber || "";
              const wa = order.whatsappNumber || order.customer?.whatsappNumber || "";
              const cleanMob = mob.replace(/\D/g, "");
              const cleanWa = wa.replace(/\D/g, "");
              const isSame = cleanMob && cleanWa && (cleanMob === cleanWa || cleanMob.endsWith(cleanWa) || cleanWa.endsWith(cleanMob));

              if (!isSame && wa) {
                return (
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500 flex items-center gap-1">
                      <span>WhatsApp</span>
                      <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">WA</span>
                    </span>
                    <span className="font-bold text-emerald-800">{formatIndianPhoneNumber(wa)}</span>
                  </div>
                );
              }
              return null;
            })()}
            <div className="flex justify-between items-center">
              <span className="text-gray-500">User ID</span>
              <span className="font-mono text-gray-800 text-[11px] font-bold">
                {order.customer?._id || order.customer}
              </span>
            </div>
            {/* User Address */}
            <div className="pt-2 border-t border-gray-100">
              <span className="text-gray-500 block mb-1">User Address</span>
              {(() => {
                const addrs = order.customer?.addresses;
                const defAddr = Array.isArray(addrs) && addrs.length > 0 ? (addrs.find((a: any) => a.isDefault) || addrs[0]) : null;
                if (!defAddr) {
                  return <span className="text-gray-400 italic">No saved address</span>;
                }
                const parts = [
                  defAddr.addressLine1,
                  defAddr.addressLine2,
                  defAddr.city,
                  defAddr.state,
                  defAddr.pincode,
                  defAddr.country
                ].filter(Boolean);
                return (
                  <span className="text-gray-800 font-medium leading-relaxed block text-[11px]">
                    {parts.join(", ")}
                  </span>
                );
              })()}
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <div className="bg-white rounded-2xl border border-gray-150 p-5 shadow-xs">
          <div className="flex items-center gap-2 pb-3 mb-3 border-b border-gray-100 text-gray-900 font-bold text-xs sm:text-sm">
            <SparklesIcon className="w-4 h-4 text-purple-600" />
            <span>Order Summary</span>
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between items-start gap-2">
              <span className="text-gray-500 shrink-0">Puja Name</span>
              <span className="font-bold text-gray-900 text-right truncate max-w-[200px]">{serviceName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Temple / Venue</span>
              <span className="font-medium text-gray-800">{order.templeLocation || "Tamil Nadu"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Puja Date</span>
              <span className="font-bold text-emerald-700">
                {order.scheduledDate ? formatDate(order.scheduledDate) : "To Be Scheduled"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Participants</span>
              <span className="font-bold text-gray-900">
                {order.participants?.length || 1} (Additional: {extraParticipantCount})
              </span>
            </div>
          </div>
        </div>

        {/* Important Details */}
        <div className="bg-white rounded-2xl border border-gray-150 p-5 shadow-xs">
          <div className="flex items-center gap-2 pb-3 mb-3 border-b border-gray-100 text-gray-900 font-bold text-xs sm:text-sm">
            <ShieldCheckIcon className="w-4 h-4 text-emerald-600" />
            <span>Important Details</span>
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Payment Method</span>
              <span className="font-bold text-gray-900">
                {order.paymentDetails?.paymentMethod ||
                  (order.paymentMethod === "upi"
                    ? "UPI"
                    : order.paymentMethod === "bank_transfer"
                      ? "Bank Transfer"
                      : order.paymentMethod === "cash"
                        ? "Cash"
                        : order.paymentMethod === "manual"
                          ? "Manual"
                          : order.paymentMethod) ||
                  "Razorpay"}
              </span>
            </div>
            {order.paymentDetails?.transactionId && (
              <div className="flex justify-between items-center gap-2">
                <span className="text-gray-500 shrink-0">Transaction ID</span>
                <span className="font-mono text-[11px] font-bold text-emerald-700 truncate max-w-[170px]" title={order.paymentDetails.transactionId}>
                  {order.paymentDetails.transactionId}
                </span>
              </div>
            )}
            {order.razorpayOrderId && (
              <div className="flex justify-between items-center gap-2">
                <span className="text-gray-500 shrink-0">Razorpay Order ID</span>
                <span className="font-mono text-[11px] font-semibold text-gray-700 truncate max-w-[170px]" title={order.razorpayOrderId}>
                  {order.razorpayOrderId}
                </span>
              </div>
            )}
            {order.promoCode && (
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Discount Coupon</span>
                <span className="font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded text-[11px] border border-orange-200">
                  {order.promoCode}
                </span>
              </div>
            )}
            {(order.promo || (order as any).promo) && (
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Marketing Promo Param</span>
                <span className="font-mono font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded text-[11px] border border-purple-200">
                  {order.promo || (order as any).promo}
                </span>
              </div>
            )}
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Traffic / UTM Source</span>
              <span className="font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded text-[11px] border border-emerald-200">
                {order.utmSource || "-"}
              </span>
            </div>
            {order.utmCampaign && (
              <div className="flex justify-between items-center">
                <span className="text-gray-500">UTM Campaign</span>
                <span className="font-semibold text-gray-800 text-[11px] truncate max-w-[170px]" title={order.utmCampaign}>
                  {order.utmCampaign}
                </span>
              </div>
            )}
            {order.utmMedium && (
              <div className="flex justify-between items-center">
                <span className="text-gray-500">UTM Medium</span>
                <span className="font-semibold text-gray-700 text-[11px]">
                  {order.utmMedium}
                </span>
              </div>
            )}
            <div className="flex justify-between items-center gap-2">
              <span className="text-gray-500 shrink-0">Referral Source</span>
              <span className="font-semibold text-gray-700 text-[11px] truncate max-w-[170px]" title={order.referrer || "No referrer recorded"}>
                {order.referrer || "-"}
              </span>
            </div>
            <div className="flex flex-col gap-1.5 pt-1 border-t border-gray-100">
              <span className="text-gray-500 shrink-0 text-xs">Initial Landing Page</span>
              {order.landingPage && order.landingPage !== "-" ? (
                <div className="flex items-center gap-1.5">
                  <a
                    href={order.landingPage}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-w-0 font-mono text-emerald-800 text-[11px] font-semibold bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 rounded-lg border border-emerald-200 transition inline-flex items-center gap-1.5"
                    title={order.landingPage}
                  >
                    <span className="truncate">{order.landingPage}</span>
                    <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(order.landingPage);
                    }}
                    title="Copy landing page URL"
                    className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-bold transition shrink-0 cursor-pointer"
                  >
                    Copy
                  </button>
                </div>
              ) : (
                <span className="text-gray-400 font-bold text-xs">-</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Participants / Ancestors Details Table */}
      {(() => {
        const isOrderTarpanam = Boolean(
          order.isTarpanam ||
          order.pooja?.toLowerCase().includes("tarpanam") ||
          order.pooja?.toLowerCase().includes("tarpanam") ||
          order.itemName?.toLowerCase().includes("tarpanam") ||
          order.itemName?.toLowerCase().includes("tarpanam")
        );

        return (
          <div className="bg-white rounded-2xl border border-gray-150 shadow-xs overflow-hidden">
            <div className="p-4 sm:px-6 sm:py-3.5 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserIcon className="w-4 h-4 text-blue-600" />
                <h3 className="text-xs sm:text-sm font-bold text-gray-900">
                  {isOrderTarpanam ? "Sankalpam: Devotee (Karta) & Ancestors (Pitrus)" : "Participants Details"}
                </h3>
              </div>
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${isOrderTarpanam
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                }`}>
                {isOrderTarpanam ? "Rameswaram Tarpanam" : `${order.participants?.length || 1} Participant${(order.participants?.length || 1) > 1 ? "s" : ""}`}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50/70 border-b border-gray-150 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 pl-6 pr-3 w-12">#</th>
                    <th className="py-3 px-4">{isOrderTarpanam ? "Role" : "Type"}</th>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Gotra</th>
                    <th className="py-3 px-4">Do Not Know Gotra</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                  {order.participants && order.participants.length > 0 ? (
                    order.participants.map((p: any, idx: number) => {
                      const isAncestor = isOrderTarpanam ? (p.isAncestor || p.role === "ancestor" || idx > 0) : false;
                      const roleLabel = isOrderTarpanam
                        ? (isAncestor ? (idx === 1 ? "Primary Ancestor" : `Extra Ancestor ${idx - 1}`) : "Devotee (Karta)")
                        : "Participant";

                      return (
                        <tr key={idx} className={`transition ${isAncestor ? "bg-amber-50/30 hover:bg-amber-50/50" : "hover:bg-gray-50/60"}`}>
                          <td className="py-3.5 pl-6 pr-3 font-bold text-gray-400">{idx + 1}</td>
                          <td className="py-3.5 px-4">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${isAncestor
                              ? "bg-amber-100 text-amber-800 border-amber-300"
                              : "bg-blue-50 text-blue-800 border-blue-200"
                              }`}>
                              {roleLabel}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-gray-900">{p.name}</td>
                          <td className="py-3.5 px-4 font-semibold text-gray-800">
                            {p.doesNotKnowGotra ? "—" : (p.gotra || order.gotra || "Not specified")}
                          </td>
                          <td className="py-3.5 px-4">
                            {p.doesNotKnowGotra ? (
                              <span className="text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded-md">Yes</span>
                            ) : (
                              <span className="text-gray-500">No</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr className="hover:bg-gray-50/60 transition">
                      <td className="py-3.5 pl-6 pr-3 font-bold text-gray-400">1</td>
                      <td className="py-3.5 px-4">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                          {isOrderTarpanam ? "Devotee (Karta)" : "Participant"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-gray-900">{devoteeName}</td>
                      <td className="py-3.5 px-4 font-semibold text-gray-800">{order.gotra || "—"}</td>
                      <td className="py-3.5 px-4">{order.doesNotKnowGotra ? "Yes" : "No"}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* Sankalpam Prayer Wish Card (Displayed cleanly below Participants & Gotra) */}
      <div className="bg-white rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/40 via-white to-white p-4 sm:p-5 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
            <SparklesIcon className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <h4 className="text-xs sm:text-sm font-bold text-gray-900 tracking-tight">
                Sankalpam Prayer Wish / Special Request
              </h4>
              <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                Priest Chanting Note
              </span>
            </div>
            <p className="text-xs sm:text-[13px] text-gray-800 leading-relaxed italic bg-white/80 p-3 rounded-xl border border-amber-100">
              {order.wish && order.wish.trim() ? (
                <span>&ldquo;{order.wish.trim()}&rdquo;</span>
              ) : (
                <span className="text-gray-400 not-italic">
                  No special Sankalpam wish provided by devotee. (Universal prayers for health, peace, and prosperity will be recited).
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Row 4: Order Items & Charges + Order Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Order Items & Charges Table (2 Cols) */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-150 shadow-xs overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-4 sm:px-6 sm:py-3.5 border-b border-gray-100 flex items-center gap-2">
              <CreditCardIcon className="w-4 h-4 text-purple-600" />
              <h3 className="text-xs sm:text-sm font-bold text-gray-900">Order Items &amp; Charges</h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50/70 border-b border-gray-150 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 pl-6 pr-4">Item</th>
                    <th className="py-3 px-4 text-center">Qty</th>
                    <th className="py-3 px-4 text-right">Price</th>
                    <th className="py-3 pr-6 pl-4 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                  {/* Base Puja Item */}
                  <tr className="hover:bg-gray-50/50">
                    <td className="py-3.5 pl-6 pr-4 font-bold text-gray-900">{serviceName}</td>
                    <td className="py-3.5 px-4 text-center">1</td>
                    <td className="py-3.5 px-4 text-right">₹ {basePrice.toLocaleString("en-IN")}</td>
                    <td className="py-3.5 pr-6 pl-4 text-right font-bold text-gray-900">
                      ₹ {basePrice.toLocaleString("en-IN")}
                    </td>
                  </tr>

                  {/* Extra Participants Fee */}
                  {extraParticipantAmount > 0 && (
                    <tr className="hover:bg-gray-50/50">
                      <td className="py-3.5 pl-6 pr-4 text-gray-800">
                        Extra Participants Fee ({extraParticipantCount})
                      </td>
                      <td className="py-3.5 px-4 text-center">{extraParticipantCount}</td>
                      <td className="py-3.5 px-4 text-right">₹ 300</td>
                      <td className="py-3.5 pr-6 pl-4 text-right font-bold text-gray-900">
                        ₹ {extraParticipantAmount.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  )}

                  {/* Offerings */}
                  {order.offerings && order.offerings.map((off: any, idx: number) => (
                    <tr key={idx} className="hover:bg-gray-50/50">
                      <td className="py-3.5 pl-6 pr-4 text-gray-800">{off.name}</td>
                      <td className="py-3.5 px-4 text-center">1</td>
                      <td className="py-3.5 px-4 text-right">₹ {(off.priceINR || 0).toLocaleString("en-IN")}</td>
                      <td className="py-3.5 pr-6 pl-4 text-right font-bold text-gray-900">
                        ₹ {(off.priceINR || 0).toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))}

                  {/* Free Pandit & Recording Fee standard lines */}
                  <tr className="hover:bg-gray-50/50 text-gray-500">
                    <td className="py-3 pl-6 pr-4">Pooja / Homa Video Recording Fee</td>
                    <td className="py-3 px-4 text-center">1</td>
                    <td className="py-3 px-4 text-right">₹ 500</td>
                    <td className="py-3 pr-6 pl-4 text-right font-semibold text-emerald-600">Free</td>
                  </tr>
                  <tr className="hover:bg-gray-50/50 text-gray-500">
                    <td className="py-3 pl-6 pr-4">Pandit &amp; Convenience Fee</td>
                    <td className="py-3 px-4 text-center">1</td>
                    <td className="py-3 px-4 text-right">₹ 175</td>
                    <td className="py-3 pr-6 pl-4 text-right font-semibold text-emerald-600">Free</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-4 sm:px-6 bg-gray-50/70 border-t border-gray-150 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm font-extrabold text-gray-900">
            <div>
              <span>Total Amount</span>
              <span className="text-emerald-700 text-base ml-2">₹ {totalAmount.toLocaleString("en-IN")}</span>
            </div>
            {order.paymentDetails?.transactionId && (
              <div className="flex items-center gap-1.5 text-[11px] font-normal text-gray-500 font-mono">
                <span className="font-semibold text-gray-600">Payment:</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-100/70 text-emerald-800 font-bold">
                  {order.paymentDetails.paymentMethod || "Razorpay"}
                </span>
                <span className="text-gray-400">•</span>
                <span className="truncate max-w-[200px]" title={order.paymentDetails.transactionId}>
                  Txn ID: {order.paymentDetails.transactionId}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Order Timeline (1 Col) - 5 Distinct Step Progression or Cancellation & Refund Status */}
        <div className="bg-white rounded-2xl border border-gray-150 p-5 shadow-xs flex flex-col justify-between">
          <div>
            {(() => {
              const normStatus = (selectedStatus || order.orderStatus || "").toLowerCase();
              const isCancelled = normStatus === "cancelled" || normStatus === "refunded" || normStatus === "refund";
              const isRefunded = normStatus === "refunded" || order.paymentStatus === "refunded" || (order as any).refundStatus === "refunded" || (order as any).refundStatus === "completed";
              const isConfirmed = normStatus !== "created" && !isCancelled;
              const isScheduled = normStatus === "scheduled" || normStatus === "performed" || normStatus === "completed" || Boolean(displayScheduledDate);
              const isPerformed = normStatus === "performed" || normStatus === "completed";
              const isVideoDelivered = normStatus === "completed" || Boolean(videoLink || order.videoLink);
              const refundAmount = (order as any).refundAmount || (order as any).refundedAmount || order.totalAmount || order.amount;

              if (isCancelled) {
                return (
                  <div>
                    {/* Header */}
                    <div className="flex items-center gap-2 pb-3 mb-4 border-b border-gray-100">
                      <div className="w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0">
                        <XMarkIcon className="w-3.5 h-3.5 stroke-[3]" />
                      </div>
                      <span className="text-gray-900 font-bold text-xs sm:text-sm">Cancellation &amp; Refund Status</span>
                    </div>

                    {/* Cancellation & Refund Timeline */}
                    <div className="space-y-4 relative pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-4 before:w-0.5 before:bg-red-400">
                      {/* Step 1: Booking Confirmed */}
                      <div className="relative">
                        <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-[#1c2c5c] text-white flex items-center justify-center shadow-xs">
                          <CheckIcon className="w-3 h-3 stroke-[3]" />
                        </div>
                        <div className="p-3 border border-gray-150 rounded-xl bg-gray-50/70">
                          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Step 1</span>
                          <h4 className="text-xs font-bold text-gray-900">Booking Confirmed</h4>
                          <p className="text-[10px] text-gray-500 mt-0.5">{formatDate(order.createdAt)} • Payment received</p>
                        </div>
                      </div>

                      {/* Step 2: Booking Cancelled */}
                      <div className="relative">
                        <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow-xs">
                          <XMarkIcon className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                        <div className="p-3 border border-red-200 rounded-xl bg-red-50/50">
                          <span className="text-[10px] font-bold text-red-600 uppercase tracking-wider block">Step 2</span>
                          <h4 className="text-xs font-bold text-red-900">Booking Cancelled</h4>
                          <p className="text-[10px] text-red-600 mt-0.5">{(order as any).cancellationReason || "Booking cancelled upon request"}</p>
                        </div>
                      </div>

                      {/* Step 3: Refund Status */}
                      <div className="relative">
                        <div className={`absolute -left-6 top-1 w-5 h-5 rounded-full text-white flex items-center justify-center shadow-xs ${isRefunded ? "bg-emerald-600" : "bg-amber-500"}`}>
                          {isRefunded ? (
                            <CheckIcon className="w-3 h-3 stroke-[3]" />
                          ) : (
                            <ArrowPathIcon className="w-3 h-3 stroke-[2.5] animate-spin" />
                          )}
                        </div>
                        <div className={`p-3 border rounded-xl ${isRefunded ? "border-emerald-200 bg-emerald-50/60" : "border-amber-200 bg-amber-50/50"}`}>
                          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Step 3</span>
                          <h4 className={`text-xs font-bold flex items-center gap-1.5 ${isRefunded ? "text-emerald-900" : "text-amber-900"}`}>
                            <span>{isRefunded ? "Refund Successful" : "Refund in Progress"}</span>
                            {isRefunded && refundAmount && (
                              <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded">
                                ₹{refundAmount.toLocaleString("en-IN")}
                              </span>
                            )}
                          </h4>
                          <p className={`text-[10px] mt-0.5 ${isRefunded ? "text-emerald-700" : "text-amber-700"}`}>
                            {isRefunded
                              ? "Refund has been processed and successfully credited to your account."
                              : "Refund is initiated and will be credited to your original payment method in 3—5 business days."}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div>
                  <div className="flex items-center gap-2 pb-3 mb-4 border-b border-gray-100 text-gray-900 font-bold text-xs sm:text-sm">
                    <ClockIcon className="w-4 h-4 text-blue-600" />
                    <span>Order Timeline</span>
                  </div>

                  <div className="space-y-4 relative pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-200">
                    {/* Step 1: Booking Confirmed */}
                    <div className="relative">
                      <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-[#1c2c5c] text-white flex items-center justify-center shadow-xs">
                        <CheckIcon className="w-3 h-3 stroke-[3]" />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Step 1</span>
                        <h4 className="text-xs font-bold text-gray-900">Booking Confirmed</h4>
                        <p className="text-[10px] text-gray-500">{formatDate(order.createdAt)} • Payment received</p>
                      </div>
                    </div>

                    {/* Step 2: Sankalpam Details Submitted */}
                    <div className="relative">
                      <div className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full flex items-center justify-center text-white shadow-xs ${isConfirmed ? "bg-[#1c2c5c]" : "bg-gray-200 text-gray-400"
                        }`}>
                        {isConfirmed ? (
                          <CheckIcon className="w-3 h-3 stroke-[3]" />
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                        )}
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Step 2</span>
                        <h4 className={`text-xs font-bold ${isConfirmed ? "text-gray-900" : "text-gray-400"}`}>
                          Sankalpam Details Submitted
                        </h4>
                        <p className="text-[10px] text-gray-500">Devotee names &amp; gotra noted</p>
                      </div>
                    </div>

                    {/* Step 3: Puja Scheduled */}
                    <div className="relative">
                      <div className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full flex items-center justify-center text-white shadow-xs ${isScheduled ? "bg-amber-500" : "bg-gray-200 text-gray-400"
                        }`}>
                        {isScheduled ? (
                          <CheckIcon className="w-3 h-3 stroke-[3]" />
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                        )}
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Step 3</span>
                        <h4 className={`text-xs font-bold ${isScheduled ? "text-gray-900" : "text-gray-400"}`}>
                          Puja Scheduled
                        </h4>
                        <p className={`text-[10px] font-medium ${isScheduled ? "text-amber-700 font-bold" : "text-gray-400"}`}>
                          {displayScheduledDate ? `Muhurat: ${formatDate(displayScheduledDate)}` : "Date to be scheduled"}
                        </p>
                      </div>
                    </div>

                    {/* Step 4: Puja Performed */}
                    <div className="relative">
                      <div className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full flex items-center justify-center text-white shadow-xs ${isPerformed ? "bg-indigo-600" : "bg-gray-200 text-gray-400"
                        }`}>
                        {isPerformed ? (
                          <CheckIcon className="w-3 h-3 stroke-[3]" />
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                        )}
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Step 4</span>
                        <h4 className={`text-xs font-bold ${isPerformed ? "text-gray-900" : "text-gray-400"}`}>
                          Puja Performed
                        </h4>
                        <p className="text-[10px] text-gray-500">
                          {isPerformed ? "Sacred rituals completed by priests" : "Rituals to be performed by Vedic pandits"}
                        </p>
                      </div>
                    </div>

                    {/* Step 5: Video Delivered */}
                    <div className="relative">
                      <div className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full flex items-center justify-center text-white shadow-xs ${isVideoDelivered ? "bg-emerald-600" : "bg-gray-200 text-gray-400"
                        }`}>
                        {isVideoDelivered ? (
                          <CheckIcon className="w-3 h-3 stroke-[3]" />
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Step 5</span>
                            <h4 className={`text-xs font-bold ${isVideoDelivered ? "text-gray-900" : "text-gray-400"}`}>
                              Video Delivered
                            </h4>
                          </div>
                          {(videoLink || order.videoLink) && (
                            <button
                              type="button"
                              onClick={() => setIsVideoModalOpen(true)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition shadow-xs active:scale-95 cursor-pointer"
                            >
                              <PlayIcon className="w-3 h-3 fill-current" />
                              <span>Watch Video</span>
                            </button>
                          )}
                        </div>
                        <p className={`text-[10px] font-medium mt-0.5 ${isVideoDelivered ? "text-emerald-700 font-bold" : "text-gray-400"}`}>
                          {isVideoDelivered ? "Recording link delivered" : "Available after puja is performed"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Row 5: Admin Controls (Status, Puja Scheduled Date, Puja Video / Photos Link) */}
      <div className="bg-white rounded-2xl border border-gray-150 p-5 sm:p-6 shadow-xs print:hidden relative z-20">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-gray-100">
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <SparklesIcon className="w-4 h-4 text-emerald-600" />
            <span>Admin Controls &amp; Video Delivery Link</span>
          </h3>

          {!isEditingControls ? (
            <button
              type="button"
              onClick={() => setIsEditingControls(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition shadow-2xs active:scale-95 cursor-pointer"
            >
              <PencilSquareIcon className="w-4 h-4" />
              <span>Edit Details</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  // Cancel edits and reset to current order values
                  setSelectedStatus(order.orderStatus || "created");
                  setScheduledDate(
                    order.scheduledDate ? new Date(order.scheduledDate).toISOString().split("T")[0] : ""
                  );
                  setVideoLink(order.videoLink || "");
                  setIsEditingControls(false);
                }}
                className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {!isEditingControls ? (
          /* Read-only view when not editing */
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 py-1">
            {/* Current Status Display */}
            <div className="bg-gray-50/80 rounded-xl p-3.5 border border-gray-200/80">
              <span className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Order Status
              </span>
              <div className="flex items-center gap-2 mt-1">
                <span className={`w-2.5 h-2.5 rounded-full ${currentStatusObj.dot}`} />
                <span className="text-xs font-extrabold text-gray-900">{currentStatusObj.label}</span>
              </div>
            </div>

            {/* Scheduled Date Display */}
            <div className="bg-gray-50/80 rounded-xl p-3.5 border border-gray-200/80">
              <span className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Scheduled Puja Date
              </span>
              <div className="flex items-center gap-2 mt-1 text-xs font-bold text-gray-900">
                <CalendarDaysIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {order.scheduledDate ? formatDate(order.scheduledDate) : "Not Scheduled Yet"}
                </span>
              </div>
            </div>

            {/* Video Link Display */}
            <div className="bg-gray-50/80 rounded-xl p-3.5 border border-gray-200/80 flex flex-col justify-between">
              <span className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Puja Video &amp; Photos Link
              </span>
              {order.videoLink ? (
                <div className="flex items-center justify-between gap-2 mt-1">
                  <span className="text-xs text-gray-700 truncate max-w-[150px] font-mono" title={order.videoLink}>
                    {order.videoLink}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsVideoModalOpen(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800 bg-white hover:bg-emerald-50 px-2 py-1 rounded-md border border-gray-200 shadow-2xs transition shrink-0"
                  >
                    <PlayIcon className="w-3 h-3 fill-current" />
                    <span>Watch</span>
                  </button>
                </div>
              ) : (
                <span className="text-xs text-gray-400 italic mt-1">No video link attached</span>
              )}
            </div>
          </div>
        ) : (
          /* Edit Form */
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Status Selection */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-2">Order Status</label>
                <CustomDropdown
                  value={selectedStatus}
                  onChange={(val) => setSelectedStatus(val)}
                  options={[
                    { value: "created", label: "Created" },
                    { value: "confirmed", label: "Confirmed" },
                    { value: "scheduled", label: "Puja Scheduled" },
                    { value: "performed", label: "Performed" },
                    { value: "completed", label: "Completed" },
                    { value: "cancelled", label: "Cancelled" },
                    { value: "refunded", label: "Refunded" },
                  ]}
                  placeholder="Order Status"
                  className="w-full"
                />
              </div>

              {/* Scheduled Date */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-2">Scheduled Puja Date</label>
                <CustomSingleDatePicker
                  value={scheduledDate}
                  onChange={(newDate) => {
                    setScheduledDate(newDate);
                    // Do NOT auto-advance status; user manually chooses status or leaves it
                  }}
                  placeholder="Select Scheduled Date"
                  className="w-full"
                />
              </div>

              {/* Video Link */}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-gray-700 flex items-center gap-1.5">
                    <VideoCameraIcon className="w-4 h-4 text-purple-600" />
                    Puja Video &amp; Photos Link
                  </label>
                  {(videoLink || order?.videoLink) && (
                    <button
                      type="button"
                      onClick={() => setIsVideoModalOpen(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-md transition"
                    >
                      <PlayIcon className="w-3 h-3 fill-current" />
                      <span>Preview Video</span>
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={videoLink}
                  onChange={(e) => setVideoLink(e.target.value)}
                  placeholder="https://drive.google.com/... or https://youtube.com/..."
                  className="w-full bg-gray-50/80 hover:bg-white focus:bg-white border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500 shadow-2xs transition"
                />
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between">
              <p className="text-[11px] text-gray-500">
                Note: Changes will only take effect after clicking <strong>Apply Updates</strong>.
              </p>
              <button
                type="button"
                disabled={isUpdating}
                onClick={handleUpdateOrder}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                <ArrowPathIcon className={`w-4 h-4 ${isUpdating ? "animate-spin" : ""}`} />
                {isUpdating ? "Saving Changes..." : "Apply Updates"}
              </button>
            </div>
          </>
        )}
      </div>

      {/* For Service Team Footer Callout */}
      <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-start gap-3">
        <span className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center text-xs font-bold shrink-0">!</span>
        <div className="text-xs">
          <span className="font-bold text-amber-900 block mb-0.5">For Service Team</span>
          <p className="text-amber-800">
            Please share the above details (User Name, Participant Name, Gotra, Order Details, Puja Date, etc.) with the service team for smooth execution of the puja.
          </p>
        </div>
      </div>

      {/* Video Preview Modal */}
      {isVideoModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 transition-all"
          onClick={() => setIsVideoModalOpen(false)}
        >
          <div
            className="bg-[#121214] text-white rounded-3xl max-w-2xl w-full shadow-2xl border border-white/10 overflow-hidden animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Top Bar */}
            <div className="px-5 py-4 bg-[#1a1a1e] border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <div>
                  <h3 className="text-sm font-bold text-white tracking-tight">
                    {order.pooja || order.itemName || "Puja Recording"}
                  </h3>
                  <p className="text-[11px] text-gray-400">Order #{order.orderNumber}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={videoLink || order.videoLink || "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition"
                >
                  <span>Full Video</span>
                  <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setIsVideoModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Video Player / Embed View */}
            <div className="relative bg-black w-full aspect-video flex items-center justify-center overflow-hidden">
              {(() => {
                const targetLink = (videoLink || order.videoLink || "").trim();
                const parsed = getEmbedVideoUrl(targetLink);

                if (!targetLink) {
                  return (
                    <div className="text-center p-6 text-gray-400 text-xs">
                      <VideoCameraIcon className="w-8 h-8 mx-auto mb-2 text-gray-500" />
                      <span>No video link provided yet. Add a video link in Admin Controls and click Apply Updates.</span>
                    </div>
                  );
                }

                if (parsed.type === "youtube" || parsed.type === "drive") {
                  return (
                    <iframe
                      src={parsed.embedUrl}
                      title="Puja Video Preview"
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  );
                }

                if (parsed.type === "direct") {
                  return (
                    <video
                      src={parsed.embedUrl}
                      controls
                      autoPlay
                      className="w-full h-full object-contain"
                    >
                      Your browser does not support the video tag.
                    </video>
                  );
                }

                // Generic link / fallback (cloud links, dropbox, external pages)
                return (
                  <div className="text-center p-6 max-w-md">
                    <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-4">
                      <PlayIcon className="w-8 h-8 fill-current" />
                    </div>
                    <h4 className="text-sm font-bold text-white mb-1">External Video Stream / Drive Link</h4>
                    <p className="text-xs text-gray-400 mb-4 truncate px-2" title={targetLink}>
                      {targetLink}
                    </p>
                    <a
                      href={targetLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-lg"
                    >
                      <span>Open &amp; Watch Video</span>
                      <ArrowTopRightOnSquareIcon className="w-4 h-4" />
                    </a>
                  </div>
                );
              })()}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 bg-[#151518] border-t border-white/10 flex items-center justify-between text-xs">
              <span className="text-gray-400 text-[11px]">Priest Services Sacred Ritual Recording</span>
              <a
                href={videoLink || order.videoLink || "#"}
                target="_blank"
                rel="noreferrer"
                className="text-emerald-400 hover:text-emerald-300 font-bold inline-flex items-center gap-1 transition"
              >
                <span>Watch Full Video</span>
                <span>▶</span>
              </a>
            </div>
          </div>
        </div>
      )}
      <ManualOrderModal
        isOpen={fullEditOpen}
        onClose={() => setFullEditOpen(false)}
        editOrder={order}
        onSuccess={() => window.location.reload()}
        showToast={(msg) => console.log(msg)}
      />
    </div>
  );
}
