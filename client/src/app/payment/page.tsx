"use client";

import React, { useEffect, useState, Suspense, useRef } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Check,
  Copy,
  FileText,
  Home,
  PlayCircle,
  Gift,
  MapPin,
  Calendar,
  Phone,
  User,
  CheckCircle2,
  Truck,
  Sparkles,
  Globe,
  Loader2,
  Video,
  UserCheck,
  Landmark,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import { clearUtmAttribution } from "@/lib/utmTracker";
import { useUser } from "@/contexts/UserContext";
import { getAuthToken } from "@/services/api";

type StatusState = "loading" | "pending" | "paid" | "failed" | "timeout" | "not_found";

interface DeliveryAddress {
  fullName?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  country?: string;
  city?: string;
  state?: string;
  pincode?: string;
  landmark?: string;
}

interface OrderStatusData {
  paymentStatus: string;
  orderStatus: string;
  orderNumber?: string;
  itemName?: string;
  amount?: number;
  serviceType?: string;
  isHoma?: boolean;
  deliveryAddress?: DeliveryAddress | null;
  hasDeliveryAddress?: boolean;
}

interface AstrovedCity {
  City: string;
  StateorProvince: string;
  Country: string;
}

function SuccessContent() {
  const searchParams = useSearchParams();
  const razorpayOrderId = searchParams?.get("razorpayOrderId") || searchParams?.get("orderId") || "";

  const { user, setUser } = useUser();

  const [statusState, setStatusState] = useState<StatusState>(() => {
    return !razorpayOrderId ? "not_found" : "loading";
  });
  const [orderData, setOrderData] = useState<OrderStatusData | null>(null);

  // Address Modal State
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [hasDismissedModal, setHasDismissedModal] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressSuccessToast, setAddressSuccessToast] = useState(false);

  // Address Form State (Country default to India)
  const [formData, setFormData] = useState<DeliveryAddress>({
    fullName: "",
    phone: "",
    country: "India",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    pincode: "",
    landmark: "",
  });

  // AstroVed City auto-suggest state
  const [citySuggestions, setCitySuggestions] = useState<AstrovedCity[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const cityInputRef = useRef<HTMLDivElement>(null);

  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";

  // Close suggestions on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (cityInputRef.current && !cityInputRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Poll Order status
  useEffect(() => {
    if (!razorpayOrderId) {
      return;
    }

    let isMounted = true;
    let timer: NodeJS.Timeout;
    const startTime = Date.now();
    const maxPollMs = 60 * 1000; // 60 seconds max

    const checkStatus = async () => {
      try {
        const res = await fetch(`${baseUrl}/api/orders/status?razorpayOrderId=${encodeURIComponent(razorpayOrderId)}`, {
          cache: "no-store",
        });
        if (!isMounted) return;

        if (res.status === 404) {
          if (Date.now() - startTime < maxPollMs) {
            timer = setTimeout(checkStatus, 3000);
          } else {
            setStatusState("not_found");
          }
          return;
        }

        const data = await res.json();
        if (data.success && data.data) {
          const ord = data.data as OrderStatusData;
          setOrderData(ord);
          const payStatus = ord.paymentStatus;

          if (payStatus === "paid") {
            setStatusState("paid");

            // Populate form defaults if order or user has existing address
            if (ord.deliveryAddress) {
              setFormData((prev) => ({
                ...prev,
                fullName: ord.deliveryAddress?.fullName || prev.fullName,
                phone: ord.deliveryAddress?.phone || prev.phone,
                country: ord.deliveryAddress?.country || "India",
                addressLine1: ord.deliveryAddress?.addressLine1 || prev.addressLine1,
                addressLine2: ord.deliveryAddress?.addressLine2 || prev.addressLine2,
                city: ord.deliveryAddress?.city || prev.city,
                state: ord.deliveryAddress?.state || prev.state,
                pincode: ord.deliveryAddress?.pincode || prev.pincode,
                landmark: ord.deliveryAddress?.landmark || prev.landmark,
              }));
            } else if (user) {
              const defaultAddr = (user.addresses || []).find((a: any) => a.isDefault) || (user.addresses || [])[0];
              if (defaultAddr) {
                setFormData((prev) => ({
                  ...prev,
                  fullName: defaultAddr.name || user.name || prev.fullName,
                  phone: defaultAddr.phone || user.mobileNumber || user.whatsappNumber || prev.phone,
                  country: defaultAddr.country || "India",
                  addressLine1: defaultAddr.addressLine1 || prev.addressLine1,
                  addressLine2: defaultAddr.addressLine2 || defaultAddr.landmark || prev.addressLine2,
                  city: defaultAddr.city || prev.city,
                  state: defaultAddr.state || prev.state,
                  pincode: defaultAddr.pincode || prev.pincode,
                  landmark: defaultAddr.landmark || prev.landmark,
                }));
              } else {
                setFormData((prev) => ({
                  ...prev,
                  fullName: user.name || prev.fullName,
                  phone: user.mobileNumber || user.whatsappNumber || prev.phone,
                }));
              }
            }

            // If it is a HOMA and no delivery address is saved, trigger modal
            const isHomaOrder = Boolean(
              ord.isHoma ||
              ord.serviceType?.toLowerCase() === "homa" ||
              ord.itemName?.toLowerCase().includes("homa")
            );

            if (isHomaOrder && !ord.hasDeliveryAddress && !hasDismissedModal) {
              setIsAddressModalOpen(true);
            }

            // GTM analytics
            try {
              if (typeof window !== "undefined") {
                const w = window as any;
                w.dataLayer = w.dataLayer || [];
                const orderVal = Number(ord.amount ?? 0);
                const orderNum = String(ord.orderNumber || razorpayOrderId);

                w.dataLayer.push({
                  event: "purchase",
                  ecommerce: {
                    transaction_id: orderNum,
                    value: orderVal,
                    currency: "INR",
                    items: [
                      {
                        item_name: ord.itemName || "Puja Service",
                        price: orderVal,
                        quantity: 1,
                      },
                    ],
                  },
                  value: orderVal,
                  currency: "INR",
                  order_id: orderNum,
                });

                if (typeof w.fbq === "function") {
                  w.fbq("track", "Purchase", {
                    value: orderVal,
                    currency: "INR",
                    content_name: ord.itemName || "Puja Service",
                    order_id: orderNum,
                  });
                }
              }
            } catch (err) {
              console.warn("[SuccessPage] Error emitting purchase analytics:", err);
            }

            clearUtmAttribution();
            return;
          } else if (payStatus === "failed") {
            setStatusState("failed");
            return;
          } else {
            if (Date.now() - startTime >= maxPollMs) {
              setStatusState("timeout");
            } else {
              setStatusState("pending");
              timer = setTimeout(checkStatus, 3000);
            }
          }
        } else {
          if (Date.now() - startTime < maxPollMs) {
            timer = setTimeout(checkStatus, 3000);
          } else {
            setStatusState("timeout");
          }
        }
      } catch {
        if (Date.now() - startTime < maxPollMs) {
          timer = setTimeout(checkStatus, 3000);
        } else {
          setStatusState("timeout");
        }
      }
    };

    checkStatus();

    return () => {
      isMounted = false;
      if (timer) clearTimeout(timer);
    };
  }, [razorpayOrderId, hasDismissedModal, user, baseUrl]);

  // AstroVed City Search with 300ms Debounce
  const handleCityInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setFormData((prev) => ({ ...prev, city: query }));

    if (query.trim().length >= 3) {
      setLoadingSuggestions(true);
      setShowSuggestions(true);

      const countryParam = formData.country || "India";
      const apiUrl = `https://webservice.astroved.com/Api/Panchang/PopulateCityBycountry/${encodeURIComponent(countryParam)}/${encodeURIComponent(query.trim())}`;

      fetch(apiUrl)
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) {
            // Deduplicate cities by City + State
            const seen = new Set();
            const unique = data.filter((item: AstrovedCity) => {
              const key = `${item.City}-${item.StateorProvince}`.toLowerCase();
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            });
            setCitySuggestions(unique.slice(0, 8));
          } else {
            setCitySuggestions([]);
          }
        })
        .catch((err) => {
          console.error("AstroVed City API error:", err);
          setCitySuggestions([]);
        })
        .finally(() => {
          setLoadingSuggestions(false);
        });
    } else {
      setCitySuggestions([]);
      setShowSuggestions(false);
    }
  };

  // Select City suggestion -> Auto fill City & State
  const handleSelectCity = (suggestion: AstrovedCity) => {
    setFormData((prev) => ({
      ...prev,
      city: suggestion.City,
      state: suggestion.StateorProvince || prev.state,
      country: suggestion.Country || prev.country || "India",
    }));
    setShowSuggestions(false);
  };

  // Save via /api/users/updateProfile ONLY
  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.addressLine1?.trim() || !formData.pincode?.trim()) {
      alert("Please provide at least your street address and pincode.");
      return;
    }

    setSavingAddress(true);
    try {
      const token = getAuthToken();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      // Format new address according to user.addresses schema
      const newAddressItem = {
        type: "Home",
        name: (formData.fullName || user?.name || "Devotee").trim(),
        phone: (formData.phone || user?.mobileNumber || user?.whatsappNumber || "").trim(),
        addressLine1: formData.addressLine1.trim(),
        addressLine2: (formData.addressLine2 || formData.landmark || "").trim(),
        city: (formData.city || "").trim(),
        state: (formData.state || "").trim(),
        pincode: (formData.pincode || "").trim(),
        country: (formData.country || "India").trim(),
        landmark: (formData.landmark || "").trim(),
        isDefault: true,
      };

      // Set existing addresses to non-default
      const existingAddresses = (user?.addresses || []).map((a: any) => ({
        ...a,
        isDefault: false,
      }));

      // Prepend or add new default address
      const updatedAddresses = [newAddressItem, ...existingAddresses];

      const payload = {
        userId: user?._id || user?.id,
        name: user?.name || formData.fullName,
        mobileNumber: user?.mobileNumber || formData.phone,
        addresses: updatedAddresses,
      };

      const res = await fetch(`${baseUrl}/api/users/updateProfile`, {
        method: "PUT",
        headers,
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const result = await res.json();
      if (result.success && result.data) {
        // Update user state so My Account immediately reflects it
        if (setUser) {
          setUser((prev) => ({
            ...(prev || {}),
            ...result.data,
            addresses: updatedAddresses,
          }));
        }

        // Update local orderData view
        setOrderData((prev) =>
          prev
            ? {
              ...prev,
              deliveryAddress: newAddressItem,
              hasDeliveryAddress: true,
            }
            : null
        );

        setIsAddressModalOpen(false);
        setAddressSuccessToast(true);
        setTimeout(() => setAddressSuccessToast(false), 4500);
      } else {
        alert(result.message || "Failed to save address to profile.");
      }
    } catch (err) {
      console.error("Save profile address error:", err);
      alert("An error occurred while saving your address. Please try again.");
    } finally {
      setSavingAddress(false);
    }
  };

  // Derived state values from server only
  const displayTitle = orderData?.itemName || "Puja Seva";
  const displayAmount = orderData?.amount !== undefined ? String(orderData.amount) : "0";
  const displayOrderNumber = orderData?.orderNumber || razorpayOrderId;
  const isHoma = Boolean(
    orderData?.isHoma ||
    orderData?.serviceType?.toLowerCase() === "homa" ||
    orderData?.itemName?.toLowerCase().includes("homa")
  );

  // View: Pending / Confirming state
  if (statusState === "loading" || statusState === "pending") {
    return (
      <div className="h-screen overflow-hidden flex flex-col bg-gradient-to-b from-amber-50/70 via-white to-stone-50">
        <Navbar />
        <style>{`footer, [data-global-chrome="assistant"] { display: none !important; }`}</style>
        <div className="flex-1 flex items-center justify-center px-3 sm:px-4 py-3 sm:py-6">
          <div className="w-full max-w-[360px] sm:max-w-md rounded-2xl sm:rounded-3xl border border-amber-200/80 bg-white/95 p-5 sm:p-8 shadow-xl shadow-amber-900/5 flex flex-col items-center text-center space-y-4 sm:space-y-5 relative overflow-hidden">
            <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-amber-400 via-orange-500 to-emerald-500" />

            {/* Dual-ring spinner with crisp ShieldCheck icon */}
            <div className="relative w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center mt-1">
              <div className="absolute inset-0 rounded-full bg-amber-400/15 animate-ping" />
              <div className="absolute inset-0 rounded-full border-[3.5px] border-amber-100 border-t-amber-500 border-r-orange-400 animate-spin" />
              <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-md shadow-amber-500/25 text-white">
                <svg className="w-6 h-6 sm:w-7 sm:h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                </svg>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                Processing Transaction
              </span>
              <h1 className="text-xl sm:text-2xl font-serif font-bold text-stone-900 pt-0.5">
                Confirming Your Sacred Booking
              </h1>
              <p className="text-stone-500 text-xs sm:text-sm max-w-sm mx-auto leading-relaxed">
                We are verifying your payment with the bank and preparing your sacred Sankalpam confirmation.
              </p>
            </div>

            {/* Step indicators */}
            <div className="w-full space-y-2 text-left">
              <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200/70 text-xs font-semibold text-emerald-800">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span>Payment received securely</span>
              </div>
              <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs font-semibold text-amber-900">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                <span>Verifying bank confirmation...</span>
              </div>
              <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200/70 text-xs font-medium text-stone-400">
                <span className="w-2 h-2 rounded-full bg-stone-300 shrink-0" />
                <span>Generating booking receipt</span>
              </div>
            </div>

            <p className="text-[11px] text-stone-400 font-medium">
              Please do not close or refresh this window.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // View: Failed state
  if (statusState === "failed") {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <style>{`footer, [data-global-chrome="assistant"] { display: none !important; }`}</style>
        <div className="mx-auto max-w-xl px-4 py-24 flex flex-col items-center text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 text-2xl font-bold">
            ✕
          </div>
          <h1 className="text-2xl md:text-3xl font-serif text-stone-900">Payment Unsuccessful</h1>
          <p className="text-stone-500 text-sm max-w-sm">
            Your payment could not be processed. If money was debited from your account, it will automatically refund within 5–7 business days.
          </p>
          <div className="pt-4 flex gap-4">
            <Link
              href="/"
              className="bg-stone-900 hover:bg-stone-800 text-white font-bold text-sm px-6 py-3 rounded-xl transition"
            >
              Try Again
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // View: Timeout / Not found
  if (statusState === "timeout" || statusState === "not_found") {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <style>{`footer, [data-global-chrome="assistant"] { display: none !important; }`}</style>
        <div className="mx-auto max-w-xl px-4 py-24 flex flex-col items-center text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 text-2xl font-bold">
            !
          </div>
          <h1 className="text-2xl md:text-3xl font-serif text-stone-900">Order Verification Taking Longer</h1>
          <p className="text-stone-500 text-sm max-w-sm">
            We received your payment request. Your booking confirmation and WhatsApp updates will arrive shortly.
          </p>
          <div className="pt-4 flex gap-4">
            <Link
              href="/account?tab=bookings"
              className="bg-stone-900 hover:bg-stone-800 text-white font-bold text-sm px-6 py-3 rounded-xl transition"
            >
              Check My Bookings
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // View: Success (paid)
  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <style>{`footer, [data-global-chrome="assistant"] { display: none !important; }`}</style>

      {/* ── Toast for Address Submission ─────────────────────────────── */}
      {addressSuccessToast && (
        <div className="fixed top-20 right-5 z-50 bg-emerald-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-emerald-700 flex items-center gap-3 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <div>
            <p className="text-xs font-bold">Address Saved to My Account!</p>
            <p className="text-[11px] text-emerald-200">Prasadam will be dispatched to your postal address.</p>
          </div>
        </div>
      )}

      <div className="min-h-screen bg-[#FDFBF7] py-10 px-4 sm:px-6">
        <div className="mx-auto max-w-2xl space-y-8 flex flex-col items-center">
          {/* Top Success Header */}
          <div className="flex flex-col items-center text-center space-y-3.5">
            <div className="mb-2">
              <div className="w-20 h-20 rounded-full bg-emerald-100/70 flex items-center justify-center animate-in zoom-in-75 duration-300">
                <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-[#00A859] to-[#00C86E] flex items-center justify-center shadow-lg shadow-emerald-500/25 ring-4 ring-white">
                  <Check className="w-7 h-7 text-white stroke-[3]" />
                </div>
              </div>
            </div>

            <h1 className="text-3xl sm:text-4xl font-serif font-black text-stone-900 tracking-tight">
              {isHoma ? "Homa Booking Successful" : "Booking Successful"}
            </h1>
            <p className="text-stone-600 text-xs sm:text-sm max-w-md mx-auto leading-relaxed">
              {isHoma
                ? "Your sacred Homa is booked. Our Pandits will prepare your sankalpam and invoke divine blessings at the temple."
                : "Your sacred puja is booked. Our Pandits will begin the preparations — blessings are on their way to you."}
            </p>

            {/* Booking ID Badge */}
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-stone-600 bg-white px-4 py-2 rounded-full border border-stone-200/90 shadow-2xs mt-1">
              <Copy className="w-3.5 h-3.5 text-stone-400" />
              <span>Booking ID</span>
              <span className="text-[#980000] font-black font-mono tracking-wider">{displayOrderNumber}</span>
            </div>
          </div>

          {/* ── HOMA PRASADAM DELIVERY ADDRESS CARD (Only for Homas) ───────────────── */}
          {isHoma && (
            <div className="w-full bg-gradient-to-br from-amber-50/80 via-[#FFFBF5] to-emerald-50/40 border-2 border-amber-200/80 rounded-3xl p-6 sm:p-7 shadow-xs relative overflow-hidden">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-white flex items-center justify-center shrink-0 shadow-md">
                    <Gift className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-serif font-black text-stone-900 text-base sm:text-lg">
                        Sacred Prasad &amp; Energized sacred Ash Delivery
                      </h3>
                      <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                        Included
                      </span>
                    </div>
                    <p className="text-stone-600 text-xs sm:text-[13px] font-medium mt-1 leading-relaxed max-w-xl">
                      In this homa, sanctified prasad and energized sacred ash will be delivered directly to your doorstep by courier.
                    </p>

                    {/* Confirmed Address Preview */}
                    {orderData?.hasDeliveryAddress && orderData.deliveryAddress ? (
                      <div className="mt-3.5 bg-white/95 border border-amber-200 rounded-xl p-3 text-xs text-stone-700 space-y-0.5">
                        <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Delivery Address Confirmed</span>
                        </div>
                        <p className="font-semibold text-stone-900 pt-1">
                          {orderData.deliveryAddress.fullName || "Devotee"} ({orderData.deliveryAddress.phone})
                        </p>
                        <p className="text-stone-600">
                          {orderData.deliveryAddress.addressLine1}
                          {orderData.deliveryAddress.addressLine2 ? `, ${orderData.deliveryAddress.addressLine2}` : ""}
                          , {orderData.deliveryAddress.city}, {orderData.deliveryAddress.state} - {orderData.deliveryAddress.pincode}
                          {orderData.deliveryAddress.country ? ` (${orderData.deliveryAddress.country})` : ""}
                        </p>
                        {orderData.deliveryAddress.landmark && (
                          <p className="text-stone-400 text-[11px]">Landmark: {orderData.deliveryAddress.landmark}</p>
                        )}
                      </div>
                    ) : (
                      <p className="text-amber-800 text-xs font-semibold mt-2 flex items-center gap-1.5">
                        <Truck className="w-4 h-4 text-amber-600 shrink-0" />
                        Please submit your delivery address so we can ship the prasadam.
                      </p>
                    )}
                  </div>
                </div>

                {/* Action Button */}
                <button
                  type="button"
                  onClick={() => setIsAddressModalOpen(true)}
                  className="w-full sm:w-auto shrink-0 bg-[#00B05F] hover:bg-[#008F4C] text-white font-extrabold text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-sm hover:shadow transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MapPin className="w-4 h-4" />
                  <span>{orderData?.hasDeliveryAddress ? "Update Address" : "Enter Delivery Address"}</span>
                </button>
              </div>
            </div>
          )}

          {/* ── Order Summary Card ─────────────────────────────────────── */}
          <div className="w-full bg-white rounded-3xl border border-stone-200 shadow-sm p-6 sm:p-8">
            <div className="flex justify-between items-start mb-6 pb-6 border-b border-stone-100">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#00B05F]">
                  {isHoma ? "Sacred Homa" : "Sacred Ritual"}
                </span>
                <h2 className="text-lg sm:text-xl font-serif font-black text-stone-900 leading-snug">
                  {displayTitle}
                </h2>
              </div>
              <div className="text-right shrink-0 pl-4">
                <p className="text-[10px] text-stone-400 font-bold uppercase tracking-wider mb-0.5">Amount Paid</p>
                <p className="text-2xl font-black text-[#00B05F]">₹{displayAmount}</p>
              </div>
            </div>

            {/* Inclusions Box */}
            <div className="bg-[#FAF8F5] rounded-2xl p-5 border border-stone-100">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-700 mb-3 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00B05F]" />
                {isHoma ? "Homa Inclusions" : "Puja Inclusions"}
              </h3>
              <div className="space-y-3.5">
                <div className="flex items-start gap-3 text-xs sm:text-sm text-stone-700 font-medium">
                  <div className="w-6 h-6 rounded-full bg-emerald-50 border border-emerald-200 text-[#00B05F] flex items-center justify-center shrink-0 mt-0.5">
                    <Video className="w-3.5 h-3.5" strokeWidth={2.5} />
                  </div>
                  <span className="leading-relaxed">
                    A complete video recording of the ritual will be sent to your WhatsApp within 48 hours.
                  </span>
                </div>
                <div className="flex items-start gap-3 text-xs sm:text-sm text-stone-700 font-medium">
                  <div className="w-6 h-6 rounded-full bg-emerald-50 border border-emerald-200 text-[#00B05F] flex items-center justify-center shrink-0 mt-0.5">
                    <UserCheck className="w-3.5 h-3.5" strokeWidth={2.5} />
                  </div>
                  <span className="leading-relaxed">
                    A personalized Sankalp taken using your name and Gotra.
                  </span>
                </div>
                <div className="flex items-start gap-3 text-xs sm:text-sm text-stone-700 font-medium">
                  <div className="w-6 h-6 rounded-full bg-emerald-50 border border-emerald-200 text-[#00B05F] flex items-center justify-center shrink-0 mt-0.5">
                    <Landmark className="w-3.5 h-3.5" strokeWidth={2.5} />
                  </div>
                  <span className="leading-relaxed">
                    {isHoma
                      ? "Sanctified Homa energized sacred ash and blessed Prasadam couriered to your home."
                      : "Puja is an authentic Vedic worship performed to seek divine blessings."}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Timeline ─────────────────────────────────────── */}
          <div className="w-full bg-white rounded-3xl border border-stone-200 p-6 sm:p-7 shadow-sm">
            <h3 className="text-sm font-serif font-black text-stone-900 pb-4 mb-5 border-b border-stone-100 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#00B05F]" />
              What Happens Next?
            </h3>

            <div className="space-y-6 relative before:absolute before:left-[17px] before:top-3 before:bottom-3 before:w-[2px] before:bg-gradient-to-b before:from-[#00B05F] via-emerald-300 before:to-stone-200">
              <div className="relative flex items-start gap-4">
                <div className="w-9 h-9 rounded-full bg-emerald-50 border-2 border-[#00B05F] text-[#00B05F] flex items-center justify-center shrink-0 shadow-2xs z-10">
                  <FileText className="w-4 h-4" strokeWidth={2.2} />
                </div>
                <div className="pt-0.5">
                  <h4 className="text-sm font-bold text-stone-900">Sankalpam prepared</h4>
                  <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                    Our purohit prepares your sankalpam using the devotee names and gotra you provided.
                  </p>
                </div>
              </div>

              <div className="relative flex items-start gap-4">
                <div className="w-9 h-9 rounded-full bg-emerald-50 border-2 border-[#00B05F] text-[#00B05F] flex items-center justify-center shrink-0 shadow-2xs z-10">
                  <Home className="w-4 h-4" strokeWidth={2.2} />
                </div>
                <div className="pt-0.5">
                  <h4 className="text-sm font-bold text-stone-900">
                    {isHoma ? "Homa performed at the temple" : "Puja performed at the temple"}
                  </h4>
                  <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                    Your ritual is performed live by verified Pandits at the sacred temple.
                  </p>
                </div>
              </div>

              <div className="relative flex items-start gap-4">
                <div className="w-9 h-9 rounded-full bg-emerald-50 border-2 border-[#00B05F] text-[#00B05F] flex items-center justify-center shrink-0 shadow-2xs z-10">
                  <PlayCircle className="w-4 h-4" strokeWidth={2.2} />
                </div>
                <div className="pt-0.5">
                  <h4 className="text-sm font-bold text-stone-900">Video &amp; Prasad delivered</h4>
                  <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                    {isHoma
                      ? "Your video arrives on WhatsApp and sacred prasad is couriered to your address."
                      : "Your puja video arrives on WhatsApp within 48 hours."}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* ── Action Buttons */}
          <div className="flex flex-col items-center space-y-4 w-full pt-2">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full max-w-md sm:max-w-none">
              <Link
                href="/account?tab=bookings"
                className="bg-[#00B05F] hover:bg-[#008F4C] active:scale-[0.99] text-white font-extrabold text-sm px-8 py-3.5 rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 text-center"
              >
                <Calendar className="w-4 h-4 shrink-0" />
                <span>View Bookings</span>
              </Link>
              <Link
                href="/"
                className="bg-white border border-stone-200 text-stone-700 hover:border-stone-300 hover:bg-stone-50 active:scale-[0.99] font-bold text-sm px-8 py-3.5 rounded-xl transition-all shadow-2xs flex items-center justify-center gap-2 text-center"
              >
                <Home className="w-4 h-4 text-stone-500 shrink-0" strokeWidth={2.2} />
                <span>Back to Home</span>
              </Link>
            </div>

            <p className="text-xs font-semibold text-stone-600 flex items-center justify-center text-center gap-2 pt-1">
              <i className="fa-brands fa-whatsapp text-base text-[#25D366]"></i>
              <span>A confirmation message with order details has been sent to your WhatsApp.</span>
            </p>
          </div>
        </div>
      </div>

      {/* ── PRASADAM DELIVERY ADDRESS MODAL (Homa Only) ───────────────── */}
      {isAddressModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-stone-100 overflow-hidden max-h-[92vh] sm:max-h-[85vh] flex flex-col">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-amber-600 via-[#E65100] to-orange-600 p-4 sm:p-6 text-white relative shrink-0">
              {/* <button
                type="button"
                onClick={() => {
                  setIsAddressModalOpen(false);
                  setHasDismissedModal(true);
                }}
                className="absolute top-3.5 right-3.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-all cursor-pointer"
              >
                <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button> */}

              <div className="flex flex-col items-center text-center gap-2 mb-2">
                <span className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 shadow-xs">
                  <Gift className="w-5 h-5 text-white" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-serif font-black text-base sm:text-lg text-white leading-tight">
                    Prasad Delivery Address
                  </h3>
                  <span className="text-[10px] sm:text-[11px] text-amber-100 font-semibold uppercase tracking-wider block mt-0.5">
                    Sacred Homa Ash &amp; Prasad
                  </span>
                </div>
              </div>

              <p className="text-[11px] sm:text-xs text-amber-50 leading-relaxed font-medium text-center max-w-md mx-auto">
                Your booking is successful! In this homa, our priests will send sanctified prasad and raksha ash to your doorstep. Please share your delivery address:
              </p>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveAddress} className="p-4 sm:p-6 space-y-3 sm:space-y-4 overflow-y-auto flex-1">
              {/* Country Selection (Default India) */}
              <div>
                <label className="block text-[11px] sm:text-xs font-bold text-stone-700 mb-1">
                  Country <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Globe className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    required
                    disabled
                    value={formData.country || "India"}
                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                    placeholder="Country (e.g. India)"
                    className="w-full text-xs font-medium pl-8 sm:pl-9 pr-3 py-2 sm:py-2.5 rounded-xl border border-stone-200 focus:outline-hidden focus:border-[#00B05F] focus:ring-1 focus:ring-[#00B05F]"
                  />
                </div>
              </div>

              {/* Recipient Name & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <div>
                  <label className="block text-[11px] sm:text-xs font-bold text-stone-700 mb-1">
                    Recipient Full Name <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. Ramesh Sharma"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className="w-full text-xs font-medium pl-8 sm:pl-9 pr-3 py-2 sm:py-2.5 rounded-xl border border-stone-200 focus:outline-hidden focus:border-[#00B05F] focus:ring-1 focus:ring-[#00B05F]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] sm:text-xs font-bold text-stone-700 mb-1">
                    Delivery Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="tel"
                      inputMode="numeric"
                      required
                      maxLength={10}
                      pattern="[6-9][0-9]{9}"
                      title="Please enter a valid mobile number"
                      placeholder="10-digit mobile"
                      value={(formData.phone || "").replace(/\D/g, "").slice(-10)}
                      onChange={(e) => {
                        let digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                        if (digits.length > 0 && !/^[6-9]/.test(digits)) {
                          digits = "";
                        }
                        setFormData({ ...formData, phone: digits });
                      }}
                      className="w-full text-xs font-medium pl-8 sm:pl-9 pr-3 py-2 sm:py-2.5 rounded-xl border border-stone-200 focus:outline-hidden focus:border-[#00B05F] focus:ring-1 focus:ring-[#00B05F]"
                    />
                  </div>
                </div>
              </div>

              {/* Address Line 1 */}
              <div>
                <label className="block text-[11px] sm:text-xs font-bold text-stone-700 mb-1">
                  Flat / House No., Building, Street <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 102, Gokul Dham Apartments, 4th Main"
                  value={formData.addressLine1}
                  onChange={(e) => setFormData({ ...formData, addressLine1: e.target.value })}
                  className="w-full text-xs font-medium px-3 py-2 sm:py-2.5 rounded-xl border border-stone-200 focus:outline-hidden focus:border-[#00B05F] focus:ring-1 focus:ring-[#00B05F]"
                />
              </div>

              {/* Address Line 2 */}
              <div>
                <label className="block text-[11px] sm:text-xs font-bold text-stone-700 mb-1">
                  Area, Colony, Sector (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Indiranagar, Near BDA Complex"
                  value={formData.addressLine2}
                  onChange={(e) => setFormData({ ...formData, addressLine2: e.target.value })}
                  className="w-full text-xs font-medium px-3 py-2 sm:py-2.5 rounded-xl border border-stone-200 focus:outline-hidden focus:border-[#00B05F] focus:ring-1 focus:ring-[#00B05F]"
                />
              </div>

              {/* City with AstroVed Suggestion Dropdown & State */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                {/* City with Auto-suggest */}
                <div className="relative" ref={cityInputRef}>
                  <label className="block text-[11px] sm:text-xs font-bold text-stone-700 mb-1 flex items-center justify-between">
                    <span>City <span className="text-red-500">*</span></span>
                    {loadingSuggestions && (
                      <span className="text-[10px] text-amber-600 font-normal flex items-center gap-1">
                        <Loader2 className="w-3 h-3 animate-spin" /> Searching...
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="off"
                    placeholder="Type 3+ letters (e.g. Chennai)"
                    value={formData.city}
                    onChange={handleCityInputChange}
                    onFocus={() => {
                      if (citySuggestions.length > 0) setShowSuggestions(true);
                    }}
                    className="w-full text-xs font-medium px-3 py-2 sm:py-2.5 rounded-xl border border-stone-200 focus:outline-hidden focus:border-[#00B05F] focus:ring-1 focus:ring-[#00B05F]"
                  />

                  {/* AstroVed City Auto-suggest Dropdown */}
                  {showSuggestions && citySuggestions.length > 0 && (
                    <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-stone-200 rounded-xl shadow-xl max-h-48 overflow-y-auto divide-y divide-stone-100">
                      {citySuggestions.map((item, idx) => (
                        <button
                          key={`${item.City}-${item.StateorProvince}-${idx}`}
                          type="button"
                          onClick={() => handleSelectCity(item)}
                          className="w-full text-left px-3 py-2 hover:bg-emerald-50 text-xs transition-colors flex items-center justify-between cursor-pointer"
                        >
                          <span className="font-bold text-stone-800">{item.City}</span>
                          <span className="text-[10.5px] font-medium text-emerald-700 bg-emerald-50/80 px-2 py-0.5 rounded border border-emerald-200/50">
                            {item.StateorProvince}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* State (Auto-populated from AstroVed City) */}
                <div>
                  <label className="block text-[11px] sm:text-xs font-bold text-stone-700 mb-1">
                    State <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    disabled
                    required
                    placeholder="State (e.g. Tamil Nadu)"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="w-full text-xs font-medium px-3 py-2 sm:py-2.5 rounded-xl border border-stone-200 focus:outline-hidden focus:border-[#00B05F] focus:ring-1 focus:ring-[#00B05F]"
                  />
                </div>
              </div>

              {/* Pincode & Landmark */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <div>
                  <label className="block text-[11px] sm:text-xs font-bold text-stone-700 mb-1">
                    Pincode <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    placeholder="6-digit pincode"
                    value={formData.pincode}
                    onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                    className="w-full text-xs font-medium px-3 py-2 sm:py-2.5 rounded-xl border border-stone-200 focus:outline-hidden focus:border-[#00B05F] focus:ring-1 focus:ring-[#00B05F]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] sm:text-xs font-bold text-stone-700 mb-1">
                    Landmark (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Opposite Shiva Temple"
                    value={formData.landmark}
                    onChange={(e) => setFormData({ ...formData, landmark: e.target.value })}
                    className="w-full text-xs font-medium px-3 py-2 sm:py-2.5 rounded-xl border border-stone-200 focus:outline-hidden focus:border-[#00B05F] focus:ring-1 focus:ring-[#00B05F]"
                  />
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 sm:pt-3 flex flex-row items-center justify-between gap-2 sm:gap-3 border-t border-stone-100">

                <button
                  type="submit"
                  disabled={savingAddress}
                  className="bg-[#00B05F] hover:bg-[#009644] text-white px-3 sm:px-6 py-2 sm:py-2.5 rounded-xl font-bold text-[11px] sm:text-xs shadow-md transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer disabled:opacity-50"
                >
                  {savingAddress ? (
                    <span>Saving...</span>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                      <span>Save Address &amp; Confirm</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f5f5f5] flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#59a031]" />
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}
