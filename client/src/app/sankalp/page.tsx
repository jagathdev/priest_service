"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import Navbar from "@/components/layout/Navbar";
import PromoCodeInput from "@/components/PromoCodeInput";
import LoginModal from "@/components/auth/LoginModal";
import { checkAuthStatus } from "@/lib/authCheck";
import { useUser } from "@/contexts/UserContext";
import { apiClient, getAuthToken } from "@/services/api";
import { getStartingPriceINR } from "@/lib/pricing";
import PriceTag from "@/components/ui/PriceTag";
import { ArrowLeft, CreditCard, QrCode, Calendar, Lock, Check, Video, UserCheck, Landmark, Sparkles } from "lucide-react";
import { getStoredUtmDetails, buildUtmQueryString } from "@/lib/utmTracker";
import { extract10DigitPhone } from "@/lib/phoneFormatter";
import { formatDayDateMonth } from "@/lib/dateFormatter";

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, callback: (data: unknown) => void) => void;
}

interface CustomWindow extends Window {
  Razorpay: new (options: Record<string, unknown>) => RazorpayInstance;
}

interface ParticipantItem {
  name: string;
  gotra: string;
  dontKnowGotra: boolean;
}

function SankalpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, setUser } = useUser();

  // Query Params preserved from Participate Now click
  const pujaId = searchParams?.get("pujaId") || searchParams?.get("id") || "";
  const slug = searchParams?.get("slug") || "";
  const pkgId = searchParams?.get("pkg") || searchParams?.get("packageId") || "";
  const queryAmount = searchParams?.get("amount") || "";
  const queryTitle = searchParams?.get("title") || "";
  const itemType = searchParams?.get("type") || "puja";
  const queryPromo = searchParams?.get("promo") || "";

  const [pujaData, setPujaData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Devotee details form state
  const [formData, setFormData] = useState({
    whatsapp: extract10DigitPhone(searchParams?.get("wa") || user?.whatsappNumber || user?.whatsapp || user?.mobileNumber || user?.phone || ""),
    gotra: "",
    dontKnowGotra: false,
    wish: "",
    participants: [
      { name: "", gotra: "", dontKnowGotra: false },
      { name: "", gotra: "", dontKnowGotra: false }
    ] as ParticipantItem[],
  });
  const [showErrors, setShowErrors] = useState(false);
  const [step, setStep] = useState(1);
  const [selectedOfferings, setSelectedOfferings] = useState<any[]>([]);
  // const [paymentMethod, setPaymentMethod] = useState("upi");
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState("");
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<{
    promoCode: string;
    promoId?: string;
    discountAmount: number;
    finalAmount: number;
  } | null>(null);

  const profileFetchedRef = React.useRef(false);

  const searchParamsWa = searchParams?.get("wa") || "";
  const searchParamsName = searchParams?.get("name") || "";
  const userId = user?.id || user?._id;
  const userWhatsapp = user?.whatsappNumber || user?.whatsapp || "";
  const userMobile = user?.mobileNumber || user?.phone || "";
  const userName = user?.name || "";

  // Auto-populate user details from UserContext / backend profile API
  useEffect(() => {
    async function loadUserProfile() {
      // Prioritize saved WhatsApp number first; if empty, fallback to user's mobile number
      let whatsappPhone = userWhatsapp || userMobile || searchParamsWa || "";
      let name = userName || searchParamsName || "";

      if (userId && !profileFetchedRef.current) {
        profileFetchedRef.current = true;
        try {
          const res = await apiClient(`/api/users/profile/${userId}`);
          if (res && res.success && res.data) {
            if (res.data.whatsappNumber) {
              whatsappPhone = res.data.whatsappNumber;
            } else if (res.data.mobileNumber) {
              whatsappPhone = res.data.mobileNumber;
            }
            if (res.data.name) name = res.data.name;
            setUser((prevUser: any) => ({ ...(prevUser || {}), ...res.data }));
          }
        } catch (err) {
          console.warn("Unable to fetch user profile:", err);
        }
      }

      setFormData((prev) => {
        const nextWhatsapp = extract10DigitPhone(whatsappPhone || prev.whatsapp || "");
        const nextParticipants = [...prev.participants];
        if (nextParticipants[0] && !nextParticipants[0].name.trim() && name) {
          nextParticipants[0] = { ...nextParticipants[0], name };
        } else if (!nextParticipants[0] && name) {
          nextParticipants[0] = { name, gotra: "", dontKnowGotra: false };
        }
        return {
          ...prev,
          whatsapp: nextWhatsapp,
          participants: nextParticipants,
        };
      });
    }

    loadUserProfile();
  }, [userId, userWhatsapp, userMobile, userName, searchParamsWa, searchParamsName, setUser]);

  const pujaFetchedRef = React.useRef(false);

  // Fetch Puja details by preserved Puja ID / Slug
  useEffect(() => {
    async function fetchPujaDetails() {
      if (!pujaId && !slug) {
        setError("No Puja specified for booking.");
        setLoading(false);
        return;
      }

      if (pujaFetchedRef.current) return;
      pujaFetchedRef.current = true;

      setLoading(true);
      setError(null);

      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";
      const targetId = pujaId || slug;

      try {
        const endpoint = itemType === "homa" ? `${baseUrl}/api/homas/${targetId}` : `${baseUrl}/api/pujas/${targetId}`;
        const res = await fetch(endpoint);
        const result = await res.json();

        if (res.ok && result?.success && result?.data) {
          setPujaData(result.data);
        } else {
          // Fallback: search all pujas/homas list
          const listEndpoint = itemType === "homa" ? `${baseUrl}/api/homas` : `${baseUrl}/api/pujas`;
          const listRes = await fetch(listEndpoint);
          const listData = await listRes.json();
          const items = Array.isArray(listData) ? listData : listData?.data || [];

          const match = items.find((item: any) =>
            item._id === targetId ||
            item.id === targetId ||
            item.slug === targetId ||
            item.slug === slug
          );

          if (match) {
            setPujaData(match);
          } else {
            // Keep fallback metadata if individual API returns 404
            setPujaData({
              _id: targetId,
              title: queryTitle || (itemType === "homa" ? "Vedic Homa Ritual" : "Sacred Vedic Puja"),
              imageUrl: "",
              packages: [],
            });
          }
        }
      } catch (err) {
        console.error("Error fetching Puja details for Order Summary:", err);
        setPujaData({
          _id: targetId,
          title: queryTitle || "Sacred Vedic Ritual",
          imageUrl: "",
          packages: [],
        });
      } finally {
        setLoading(false);
      }
    }

    fetchPujaDetails();
  }, [pujaId, slug, itemType, queryTitle]);

  const packagesList = React.useMemo(() => {
    if (pujaData?.packages && pujaData.packages.length > 0) {
      return pujaData.packages.map((pkg: any, idx: number) => {
        const pName = pkg.name || `Package ${idx + 1}`;
        const lowerName = pName.toLowerCase();
        let defaultDevotees = "1 Devotee";
        if (pkg.devoteeCount !== undefined && pkg.devoteeCount !== null) {
          const num = parseInt(String(pkg.devoteeCount), 10);
          if (!isNaN(num) && num > 0) {
            defaultDevotees = `${num} Devotee${num > 1 ? "s" : ""}`;
          }
        } else if (lowerName.includes("family")) {
          defaultDevotees = "4 Devotees";
        } else if (lowerName.includes("couple")) {
          defaultDevotees = "2 Devotees";
        } else if (lowerName.includes("individual")) {
          defaultDevotees = "1 Devotee";
        } else if (lowerName.includes("group")) {
          defaultDevotees = "1 Devotee";
        } else {
          defaultDevotees = idx === 0 ? "1 Devotee" : idx === 1 ? "2 Devotees" : idx === 2 ? "4 Devotees" : "Multiple Devotees";
        }
        return {
          ...pkg,
          id: pkg.id || pkg._id || `pkg-${idx + 1}`,
          name: pName,
          devoteeCount: pkg.devoteeCount ? (typeof pkg.devoteeCount === "number" ? `${pkg.devoteeCount} Devotee${pkg.devoteeCount > 1 ? "s" : ""}` : String(pkg.devoteeCount)) : (pkg.devotees || defaultDevotees),
          priceINR: pkg.priceINR ?? pkg.price ?? (queryAmount ? Number(queryAmount) : pujaData?.price || 501),
          listPriceINR: pkg.listPriceINR ?? pkg.listPrice,
        };
      });
    }
    // Fallback packages if missing from DB
    const bPrice = queryAmount ? Number(queryAmount) : (pujaData?.price || 501);
    const title = pujaData?.title || queryTitle || "Puja";
    return [
      { id: "pkg-1", name: `Individual ${title}`, devoteeCount: "1 Devotee", priceINR: bPrice },
      { id: "pkg-2", name: `Couple ${title}`, devoteeCount: "2 Devotees", priceINR: bPrice + 200 },
      { id: "pkg-3", name: `Family ${title}`, devoteeCount: "4 Devotees", priceINR: bPrice + 400 },
    ];
  }, [pujaData, queryTitle, queryAmount]);

  // Determine preserved package & price
  const selectedPackage = React.useMemo(() => {
    if (!packagesList || !Array.isArray(packagesList) || packagesList.length === 0) return null;
    if (!pkgId) return packagesList[0];

    const cleanPkgId = String(pkgId).trim().toLowerCase();

    // 1. Direct match by id or index
    const directMatch = packagesList.find((p: any, idx: number) => {
      const pId = String(p.id || p._id || "").toLowerCase();
      return pId === cleanPkgId || `pkg-${idx + 1}` === cleanPkgId;
    });

    if (directMatch) return directMatch;

    // 2. Search by package name or keyword match
    const nameMatch = packagesList.find((p: any) => {
      const pName = String(p.name || "").toLowerCase();
      if (cleanPkgId.includes("couple") && pName.includes("couple")) return true;
      if (cleanPkgId.includes("family") && pName.includes("family")) return true;
      if (cleanPkgId.includes("individual") && pName.includes("individual")) return true;
      if (cleanPkgId.includes("group") && pName.includes("group")) return true;
      return pName.includes(cleanPkgId);
    });

    return nameMatch || packagesList[0];
  }, [packagesList, pkgId]);

  const queryDevotees = React.useMemo(() => {
    const raw = searchParams?.get("devotees");
    if (!raw) return null;
    const num = parseInt(raw, 10);
    return !isNaN(num) && num > 0 ? num : null;
  }, [searchParams]);

  const defaultParticipantCount = React.useMemo(() => {
    // 1. If explicit devoteeCount was set in query param from detail page
    if (queryDevotees && queryDevotees > 0) return queryDevotees;

    if (!selectedPackage) return 1;
    // 2. If explicit devoteeCount was set by admin (e.g. 3, 4, etc.)
    const rawDevotees = selectedPackage.devoteeCount ?? selectedPackage.devotees;
    if (rawDevotees !== undefined && rawDevotees !== null) {
      const parsed = parseInt(String(rawDevotees).replace(/\D/g, ""), 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    const name = selectedPackage.name?.toLowerCase() || "";
    if (name.includes("family")) return 4;
    if (name.includes("couple") || name.includes("partner")) return 2;
    if (name.includes("individual")) return 1;
    if (name.includes("group")) return 1;
    return 1;
  }, [selectedPackage, queryDevotees]);

  // Exclusively detect Rameswaram Tarpanam ritual
  const isTarpanam = React.useMemo(() => {
    const s = String(slug || "").toLowerCase();
    const t = String(pujaData?.title || queryTitle || "").toLowerCase();
    return s.includes("tharpanam") || s.includes("tarpanam") || t.includes("tharpanam") || t.includes("tarpanam");
  }, [slug, pujaData?.title, queryTitle]);

  const targetParticipantCount = isTarpanam ? 2 : defaultParticipantCount;

  useEffect(() => {
    setFormData(prev => {
      const currentParticipants = prev.participants || [];
      // If count already matches, do nothing
      if (currentParticipants.length === targetParticipantCount) return prev;

      // When resizing (e.g. user selected package with 3 devotees), preserve existing entered names
      if (currentParticipants.length < targetParticipantCount) {
        const padded = [...currentParticipants];
        while (padded.length < targetParticipantCount) {
          padded.push({ name: "", gotra: "", dontKnowGotra: false });
        }
        return { ...prev, participants: padded };
      }

      // If user had empty default boxes and target is fewer (or only default empty values), trim
      const allEmpty = currentParticipants.every(p => !p.name.trim() && !p.gotra.trim());
      if (allEmpty) {
        return {
          ...prev,
          participants: Array.from({ length: targetParticipantCount }, () => ({
            name: "",
            gotra: "",
            dontKnowGotra: false
          }))
        };
      }
      return prev;
    });
  }, [targetParticipantCount]);

  const offeringsList = React.useMemo(() => {
    return pujaData?.offerings && pujaData.offerings.length > 0 ? pujaData.offerings : [];
  }, [pujaData]);

  const packageName = selectedPackage?.name || "Standard Seva Package";
  const basePrice = selectedPackage?.priceINR ?? selectedPackage?.price ?? (queryAmount ? Number(queryAmount) : getStartingPriceINR(pujaData) ?? 0);
  const extraParticipantCount = Math.max(0, formData.participants.length - (isTarpanam ? 2 : defaultParticipantCount));
  const extraParticipantFee = extraParticipantCount * 300;
  const offeringsTotal = selectedOfferings.reduce((sum, item) => sum + (Number(item.priceINR ?? item.price) || 0), 0);
  const finalPrice = basePrice + extraParticipantFee + offeringsTotal;

  // Total list price / MRP calculation:
  // (package list price or selling price) + Convenience (25) + Pandit (150) + Photo/Video (500) + extra participants + offerings list price
  const packageListPrice = Number(selectedPackage?.listPriceINR ?? selectedPackage?.listPrice) || basePrice;
  const offeringsListTotal = selectedOfferings.reduce((sum, item) => {
    const lPrice = Number(item.listPriceINR ?? item.listPrice);
    return sum + (lPrice && lPrice > 0 ? lPrice : (Number(item.priceINR ?? item.price) || 0));
  }, 0);
  const totalListPrice = packageListPrice + 25 + 150 + 500 + extraParticipantFee + offeringsListTotal;
  const totalActualAmount = appliedPromo ? appliedPromo.finalAmount : finalPrice;
  const totalSavings = totalListPrice > totalActualAmount ? (totalListPrice - totalActualAmount) : 0;

  const isPhoneValid = /^[6-9]\d{9}$/.test(formData.whatsapp.trim());
  const areParticipantsValid = formData.participants.length > 0 && formData.participants.every(p => {
    const isNameOk = p.name.trim().length > 0 && /^[a-zA-Z\s]+$/.test(p.name.trim());
    return isNameOk;
  });

  const handleProceedToStep2 = async () => {
    setShowErrors(true);
    if (!isPhoneValid || !areParticipantsValid) {
      return;
    }

    const { is_user } = await checkAuthStatus();
    if (!is_user && !user?.id && !user?._id) {
      setShowLoginModal(true);
      return;
    }

    const uId = user?.id || user?._id;
    const token = getAuthToken();
    if (uId && token) {
      const nameToSave = formData.participants[0]?.name.trim() || user?.name || "Devotee";
      apiClient('/api/users/updateProfile', {
        method: "PUT",
        body: JSON.stringify({
          userId: uId,
          name: nameToSave,
          email: user?.email || "",
          whatsappNumber: formData.whatsapp.trim(),
        }),
      })
        .then((resData: any) => {
          if (resData && resData.success && resData.data) {
            setUser({ ...user, ...resData.data, whatsappNumber: formData.whatsapp.trim() });
          }
        })
        .catch((err) => console.warn("Failed to update profile:", err));
    }

    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleFinalCheckout = async () => {
    setIsProcessing(true);
    setError(null);
    setLoadingMsg("Initializing secure payment gateway...");
    try {
      const backendUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";

      const userName = formData.participants[0]?.name?.trim() || user?.name || "Devotee";
      const userPhone = formData.whatsapp || user?.whatsapp || user?.mobileNumber || user?.phone || "";
      const mongoUserId = user?._id || user?.id || user?.customerId || null;
      const userEmail = user?.email || "";
      const userAddresses = user?.addresses || [];
      const defaultAddress = userAddresses.find((a: any) => a.isDefault) || userAddresses[0] || {};

      const userStreet = defaultAddress.addressLine1 || "N/A";
      const userCity = defaultAddress.city || "N/A";
      const userState = defaultAddress.state || "N/A";
      const userPincode = defaultAddress.pincode || "000000";
      const userCountry = defaultAddress.country || "India";

      const nameParts = userName.split(" ");
      const firstName = nameParts[0] || "";
      const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : "";

      const itemName = pujaData?.title || queryTitle || "Sacred Puja";

      const cleanWa = String(formData.whatsapp || userPhone || "").replace(/\D/g, "");
      const formattedWa = cleanWa.length === 10 ? `91${cleanWa}` : cleanWa;
      const paidAmount = appliedPromo ? appliedPromo.finalAmount : finalPrice;
      const discountAmt = appliedPromo ? appliedPromo.discountAmount : 0;
      const originalUserPhone = user?.mobileNumber || user?.phone || userPhone || "";

      const offeringsPayload = selectedOfferings.map((o: any) => ({
        name: o.name || o.title || "",
        priceINR: Number(o.priceINR ?? o.price) || 0,
        description: o.description || o.badge || "",
        imageUrl: o.imageUrl || o.image || ""
      }));

      const storedAttribution = getStoredUtmDetails();
      // 1. promoCode is strictly the discount coupon applied in checkout
      const discountCouponCode = appliedPromo?.promoCode || "";
      // 2. promo is the marketing query parameter (?promo=...)
      const trackingPromoParam = queryPromo || storedAttribution.promo || "";

      const orderDetailsPayload = {
        pooja: itemName,
        serviceId: pujaData?._id || pujaData?.id,
        serviceType: itemType === 'homa' ? 'Homa' : 'Pooja',
        packageName: packageName,
        customer: mongoUserId,
        customerName: userName,
        itemName: itemName,
        mobileNumber: originalUserPhone,
        whatsappNumber: formattedWa,
        participants: formData.participants
          .filter((p) => p.name.trim())
          .map((p, pIdx) => ({
            name: p.name.trim(),
            gotra: p.dontKnowGotra ? "" : p.gotra.trim(),
            doesNotKnowGotra: !!p.dontKnowGotra,
            role: isTarpanam ? (pIdx === 0 ? "karta" : "ancestor") : "participant",
            isAncestor: isTarpanam && pIdx > 0,
          })),
        isTarpanam: isTarpanam,
        pricing: {
          basePrice: basePrice,
          extraParticipantCount: !isTarpanam ? extraParticipantCount : 0,
          extraParticipantAmount: !isTarpanam ? extraParticipantFee : 0,
          extraAncestorCount: isTarpanam ? extraParticipantCount : 0,
          extraAncestorAmount: isTarpanam ? extraParticipantFee : 0,
          offeringsAmount: offeringsTotal,
          total: paidAmount,
        },
        gotra: formData.participants[0]?.dontKnowGotra ? "" : (formData.participants[0]?.gotra.trim() || formData.gotra.trim()),
        doesNotKnowGotra: formData.participants[0]?.dontKnowGotra || formData.dontKnowGotra,
        wish: formData.wish,
        promoCode: discountCouponCode,
        promoCodeId: appliedPromo?.promoId || null,
        packageId: selectedPackage?.id || selectedPackage?._id || selectedPackage?.name || pkgId,
        offerings: offeringsPayload,
        originalAmount: finalPrice,
        discountAmount: discountAmt,
        ...storedAttribution,
        promo: trackingPromoParam,
      };

      setLoadingMsg("Creating order securely...");
      const token = getAuthToken();
      const orderHeaders: Record<string, string> = { "Content-Type": "application/json" };
      if (token) orderHeaders["Authorization"] = `Bearer ${token}`;

      const orderRes = await fetch(`${backendUrl}/api/payments/create-order`, {
        method: "POST",
        headers: orderHeaders,
        credentials: "include",
        body: JSON.stringify({
          customerId: mongoUserId,
          currencyCode: "INR",
          shoppingCartId: 0,
          serviceId: pujaData?._id || pujaData?.id,
          packageId: selectedPackage?.id || pkgId,
          promoCode: appliedPromo?.promoCode || "",
          contactId: 1367254,
          localeId: 1,
          trackingCode1: "",
          trackingCode2: "",
          shippingpreferred: false,
          contactDetail: {
            CustomerId: mongoUserId,
            FirstName: firstName,
            LastName: lastName,
            ShopName: "AstroVed",
            Street: userStreet,
            City: userCity,
            State: userState,
            Country: userCountry,
            Pincode: userPincode,
            Phone: userPhone
          },
          totalamount: paidAmount,
          orderDetails: orderDetailsPayload
        })
      });

      const contentType = orderRes.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("Server returned an invalid HTML response. Please make sure the backend is running.");
      }

      const orderData = await orderRes.json();

      if (!orderRes.ok || (!orderData.data?.orderId && !orderData.orderId)) {
        throw new Error(orderData.message || "Failed to create order.");
      }

      const orderId = orderData.data?.orderId || orderData.orderId;
      const rzpKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || orderData.data?.keyId;

      if (!rzpKey) {
        throw new Error("Razorpay Key ID is missing.");
      }

      setLoadingMsg("Opening Razorpay...");

      const options: Record<string, unknown> = {
        key: rzpKey,
        name: "AstroVed",
        description: itemName,
        order_id: orderId,
        image: "https://www.astroved.com/Images/astroved-logo.jpg",
        prefill: {
          name: userName,
          contact: userPhone,
          email: userEmail
        },
        theme: {
          color: "#00B05F",
          image_padding: false
        },
        readonly: {
          name: true,
          contact: true,
          email: true,
        },
        handler: async function (response: RazorpayResponse) {
          setLoadingMsg("Verifying payment...");
          const targetOrderId = response.razorpay_order_id || orderId;
          try {
            const verifyToken = getAuthToken();
            const verifyHeaders: Record<string, string> = { "Content-Type": "application/json" };
            if (verifyToken) verifyHeaders["Authorization"] = `Bearer ${verifyToken}`;

            const verifyRes = await fetch(`${backendUrl}/api/payments/verify`, {
              method: "POST",
              headers: verifyHeaders,
              credentials: "include",
              body: JSON.stringify({
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
                orderDetails: orderDetailsPayload
              })
            });
            const verifyData = await verifyRes.json();
            const utmQuery = buildUtmQueryString();
            if (verifyData.success) {
              router.push(`/payment/success?razorpayOrderId=${encodeURIComponent(targetOrderId)}${utmQuery}`);
            } else {
              setError(verifyData?.message || "Payment was not successful. Please retry.");
              setIsProcessing(false);
              setLoadingMsg("");
              return;
            }
          } catch (err: any) {
            console.error("Payment verification caught error, redirecting to status page:", err);
            const utmQuery = buildUtmQueryString();
            router.push(`/payment/success?razorpayOrderId=${encodeURIComponent(targetOrderId)}${utmQuery}`);
          }
        },

        modal: {
          ondismiss: function () {
            setIsProcessing(false);
            setLoadingMsg("");
          },
          escape: true,
          backdropclose: false
        }
      };

      const loadRazorpayScript = () => {
        return new Promise((resolve) => {
          if (typeof window !== "undefined" && (window as unknown as CustomWindow).Razorpay) {
            resolve(true);
            return;
          }
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = () => resolve(true);
          script.onerror = () => resolve(false);
          document.body.appendChild(script);
        });
      };

      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded || !(window as unknown as CustomWindow).Razorpay) {
        throw new Error("Razorpay SDK failed to load. Please check your connection.");
      }

      const rzp = new (window as unknown as CustomWindow).Razorpay(options);
      rzp.on("payment.failed", function (response: any) {
        setIsProcessing(false);
        setLoadingMsg("");
        const desc = response?.error?.description || response?.error?.reason || "Payment was not successful. You can retry anytime.";
        setError(`Payment Failed: ${desc}`);
      });
      rzp.open();

    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message || "An error occurred during payment initialization");
      } else {
        setError("An error occurred during payment initialization");
      }
      setIsProcessing(false);
    }
  };

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-white pb-32 lg:pb-20 font-sans">
        {/* Header Bar */}
        <header className="bg-white py-2.5 sm:py-5 px-3 sm:px-12 flex items-center justify-between border-b border-stone-150 sticky top-[57px] sm:top-[65px] lg:top-[73px] z-30 mb-3 shadow-xs">
          <div className="w-16 sm:w-24 flex justify-start shrink-0">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-4 sm:py-2 rounded-full border border-stone-200 text-stone-600 hover:bg-stone-50 hover:text-stone-900 transition-colors bg-white shadow-sm text-xs sm:text-sm font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              Back
            </button>
          </div>
          <h1 className="text-sm min-[390px]:text-base sm:text-2xl lg:text-3xl font-serif font-bold text-stone-800 text-center flex-1 px-1 truncate">
            Fill your details for {itemType === "homa" || slug.toLowerCase().includes("homa") || (pujaData?.title && /homa|havan|fire/i.test(pujaData.title)) ? "Homa" : "Puja"}
          </h1>
          <div className="w-16 sm:w-24 shrink-0" /> {/* Balanced spacer matching the left back button container */}
        </header>

        <div className="max-w-5xl mx-auto px-4 sm:px-6 mt-2">
          {/* Stepper Bar */}
          <div className="max-w-xl mx-auto mb-10">
            <div className="flex items-center justify-between relative px-2 sm:px-4">
              {/* Line 1 (Step 1 to Step 2) */}
              <div className="absolute left-[18%] right-[52%] top-5 h-[3px] bg-[#e4dfd9] -z-0">
                <div
                  className="h-full bg-[#00B05F] transition-all duration-300"
                  style={{ width: step >= 2 ? "100%" : "0%" }}
                />
              </div>

              {/* Line 2 (Step 2 to Step 3) */}
              <div className="absolute left-[52%] right-[18%] top-5 h-[3px] bg-[#e4dfd9] -z-0">
                <div
                  className="h-full bg-[#00B05F] transition-all duration-300"
                  style={{ width: step >= 3 ? "100%" : "0%" }}
                />
              </div>

              {/* Step 1 */}
              <div
                className={`flex flex-col items-center gap-2 bg-white px-2 sm:px-3 z-10 ${step > 1 ? "cursor-pointer hover:opacity-80 transition-opacity" : ""}`}
                onClick={() => { if (step > 1) setStep(1); }}
              >
                <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-base transition-all ${step > 1
                  ? 'bg-[#00B05F] text-white shadow-sm'
                  : step === 1
                    ? 'bg-[#00B05F] text-white ring-4 ring-[#00B05F]/20'
                    : 'bg-white border-2 border-[#e4dfd9] text-stone-500'
                  }`}>
                  {step > 1 ? (
                    <Check className="w-5 h-5 stroke-[2.5]" />
                  ) : (
                    '1'
                  )}
                </div>
                <span className={`text-[13px] font-semibold text-center leading-tight ${step >= 1 ? 'text-[#00B05F]' : 'text-[#8b8276]'}`}>Devotee<br />Details</span>
              </div>

              {/* Step 2 */}
              <div className="flex flex-col items-center gap-2 bg-white px-2 sm:px-3 z-10">
                <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-base transition-all ${step > 2
                  ? 'bg-[#00B05F] text-white shadow-sm'
                  : step === 2
                    ? 'bg-[#00B05F] text-white ring-4 ring-[#00B05F]/20 shadow-sm'
                    : 'bg-white border-2 border-[#e4dfd9] text-stone-500'
                  }`}>
                  {step > 2 ? (
                    <Check className="w-5 h-5 stroke-[2.5]" />
                  ) : (
                    '2'
                  )}
                </div>
                <span className={`text-[13px] font-semibold text-center leading-tight ${step >= 2 ? 'text-[#00B05F]' : 'text-[#8b8276]'}`}>Review</span>
              </div>

              {/* Step 3 */}
              <div className="flex flex-col items-center gap-2 bg-white px-2 sm:px-3 z-10">
                <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-base transition-all ${step >= 3
                  ? 'bg-[#00B05F] text-white ring-4 ring-[#00B05F]/20 shadow-sm'
                  : 'bg-white border-2 border-[#e4dfd9] text-stone-500'
                  }`}>
                  3
                </div>
                <span className={`text-[13px] font-semibold text-center leading-tight ${step >= 3 ? 'text-[#00B05F]' : 'text-[#8b8276]'}`}>Payment</span>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-stone-600 font-serif text-base">
              <div className="w-10 h-10 border-4 border-[#00B05F] border-t-transparent rounded-full animate-spin mb-4" />
              Loading sacred order details...
            </div>
          ) : error ? (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center max-w-md mx-auto my-12 shadow-sm">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-xl font-bold">
                ✕
              </div>
              <h2 className="text-lg font-bold text-stone-900 mb-2">Payment Failed</h2>
              <p className="text-red-600 font-medium text-sm mb-6 leading-relaxed">{error}</p>
              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setStep(2);
                  }}
                  className="bg-[#00B05F] text-white font-bold py-2.5 px-6 rounded-full inline-block text-sm shadow-sm hover:opacity-90 transition-opacity"
                >
                  Retry Payment
                </button>
                <Link
                  href="/puja"
                  className="border border-stone-300 text-stone-700 font-bold py-2.5 px-6 rounded-full inline-block text-sm hover:bg-stone-50 transition-colors"
                >
                  Browse Pujas
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col-reverse lg:flex-row gap-8 items-start font-sans">
              {/* Left Column: Form Card with identical design, border, and shadows as Order Summary */}
              <div className="flex-1 w-full space-y-6">
                {step === 1 ? (
                  <>
                    <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-7 shadow-sm space-y-6 relative">
                      <h3 className="text-xl font-serif text-stone-900 pb-4 mb-2 border-b-2 border-stone-100 font-bold tracking-tight">
                        Devotee Information
                      </h3>

                      {/* WhatsApp */}
                      <div>
                        <label className="flex items-center gap-2 text-stone-900 font-bold text-sm mb-2.5">
                          Your WhatsApp Number
                          <i className="fa-brands fa-whatsapp text-base text-[#25D366]"></i>
                        </label>
                        <div className={`border rounded-xl flex items-center px-4 py-3 transition shadow-2xs ${showErrors && !isPhoneValid ? "border-red-400 focus-within:border-red-400 bg-red-50/20" : "border-stone-300 focus-within:border-[#00B05F] focus-within:ring-4 focus-within:ring-[#00B05F]/10 bg-[#fafafa] focus-within:bg-white"}`}>
                          <div className="flex items-center gap-2 pr-3 border-r border-stone-300 mr-3">
                            <span className="text-xs font-bold text-stone-600 tracking-wider">IN</span>
                            <span className="text-sm font-black text-stone-900">+91</span>
                          </div>
                          <input
                            type="tel"
                            maxLength={10}
                            value={formData.whatsapp}
                            onKeyDown={(e) => {
                              // If user already entered 10 digits and types another number, block it completely
                              if (formData.whatsapp.length >= 10 && /^\d$/.test(e.key) && !e.ctrlKey && !e.metaKey) {
                                const selection = window.getSelection()?.toString() || "";
                                if (!selection) {
                                  e.preventDefault();
                                }
                              }
                            }}
                            onChange={(e) => {
                              let val = e.target.value.replace(/\D/g, "");
                              // If pasted with country code (e.g. 12 digits like 919360270984)
                              if (val.length >= 12 && val.startsWith("91")) {
                                val = val.slice(-10);
                              }
                              // Limit strictly to 10 digits; never take an 11th digit
                              val = val.slice(0, 10);
                              // Only allow first digit 6, 7, 8, 9
                              if (val.length > 0 && !/^[6-9]/.test(val)) {
                                return;
                              }
                              setFormData({ ...formData, whatsapp: val });
                            }}
                            placeholder="9677391109"
                            className="w-full text-sm font-extrabold text-stone-900 outline-none bg-transparent"
                          />
                          <div className="shrink-0 flex items-center justify-center pl-2">
                            <div className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${isPhoneValid ? "bg-[#0084ff] text-white" : "border-2 border-stone-600 text-transparent"
                              }`}>
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </div>
                          </div>
                        </div>
                        {showErrors && !isPhoneValid && (
                          <p className="text-[10px] sm:text-[11px] text-red-500 mt-2 font-semibold">
                            {!formData.whatsapp.trim()
                              ? "Please enter your 10-digit WhatsApp number."
                              : "Please enter a valid 10-digit WhatsApp number starting with 6, 7, 8, or 9."}
                          </p>
                        )}
                        <p className="text-[11px] text-stone-500 mt-2 font-medium">
                          The puja video and blessing details will be sent to this number.
                        </p>
                      </div>

                      {/* Devotees / Ancestors Section */}
                      <div className="space-y-4">
                        <div>
                          <label className="block text-stone-900 font-bold text-sm mb-3">
                            {isTarpanam ? "Names of members participating in the ritual" : "Names of members participating in the puja"}
                          </label>

                          {/* 2-column Grid of Devotee Names */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {formData.participants.map((p, idx) => {
                              const isNameEmpty = !p.name.trim();
                              const isNameValidLetters = /^[a-zA-Z\s]+$/.test(p.name.trim());
                              const hasNameError = showErrors && (isNameEmpty || !isNameValidLetters);
                              const isExtraParticipant = formData.participants.length > (isTarpanam ? 2 : defaultParticipantCount) && idx >= (isTarpanam ? 2 : defaultParticipantCount);

                              return (
                                <div key={idx} className="relative">
                                  <div className="relative flex items-center">
                                    <input
                                      type="text"
                                      value={p.name}
                                      onChange={(e) => {
                                        const sanitized = e.target.value.replace(/[^a-zA-Z\s]/g, "");
                                        const newP = [...formData.participants];
                                        newP[idx] = { ...newP[idx], name: sanitized };
                                        setFormData({ ...formData, participants: newP });
                                      }}
                                      placeholder={
                                        isTarpanam
                                          ? (idx === 0 ? "Devotee Name 1" : `Ancestor Name ${idx}`)
                                          : `Devotee Name ${idx + 1}`
                                      }
                                      className={`w-full bg-white border rounded-xl py-3 pl-4 pr-11 text-sm font-semibold text-stone-900 outline-none transition placeholder:text-stone-400 placeholder:font-normal shadow-2xs ${hasNameError
                                        ? "border-red-400 bg-red-50/20"
                                        : "border-stone-300 focus:border-[#00B05F] focus:ring-4 focus:ring-[#00B05F]/10"
                                        }`}
                                    />

                                    {/* Right Icon: Remove 'x' button for extra participants, or user icon for base slots */}
                                    {isExtraParticipant ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const nextP = formData.participants.filter((_, pIdx) => pIdx !== idx);
                                          setFormData({ ...formData, participants: nextP });
                                        }}
                                        title="Remove participant"
                                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-red-500 transition-colors p-1"
                                      >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                      </button>
                                    ) : (
                                      <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                      </div>
                                    )}
                                  </div>

                                  {hasNameError && (
                                    <p className="text-[10px] sm:text-[11px] text-red-500 mt-1 font-semibold pl-1">
                                      {isNameEmpty ? "Please provide a name." : "Name must contain characters only."}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Add Participant / Extra Ancestor Button */}
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setFormData({
                                ...formData,
                                participants: [
                                  ...formData.participants,
                                  { name: "", gotra: formData.gotra, dontKnowGotra: formData.dontKnowGotra }
                                ]
                              })
                            }
                            className="text-sm font-bold text-[#00B05F] bg-white border border-dashed border-[#00B05F] rounded-full px-5 py-2.5 flex items-center gap-1.5 hover:bg-[#00B05F]/5 transition-colors shadow-2xs cursor-pointer"
                          >
                            <span>{isTarpanam ? "+ Add Extra Ancestor" : "+ Add participant"}</span>
                            <span className="font-extrabold">+₹300</span>
                          </button>
                          <p className="text-[11px] text-stone-500 mt-2 font-medium">
                            {isTarpanam
                              ? "Ancestor names will be chanted with reverence during the coastal Rameswaram Tharpanam ritual."
                              : "These names will be included in the sacred sankalpam during the puja."}
                          </p>
                        </div>

                        {/* Single Unified Gotra Field for all participants */}
                        <div className="pt-2">
                          <label className="block text-stone-900 font-bold text-sm mb-2">
                            Gotra
                          </label>
                          <input
                            type="text"
                            disabled={formData.dontKnowGotra}
                            value={formData.dontKnowGotra ? "" : formData.gotra}
                            onChange={(e) => {
                              const newGotra = e.target.value;
                              setFormData({
                                ...formData,
                                gotra: newGotra,
                                participants: formData.participants.map(p => ({
                                  ...p,
                                  gotra: newGotra,
                                  dontKnowGotra: false
                                }))
                              });
                            }}
                            placeholder="Enter gotra (e.g. Kashyapa)"
                            className={`w-full border rounded-xl px-4 py-3 text-sm font-semibold text-stone-900 outline-none transition shadow-2xs ${formData.dontKnowGotra
                              ? "bg-[#f4f2ee] text-stone-500 cursor-not-allowed border-stone-300"
                              : "border-stone-300 focus:border-[#00B05F] focus:ring-4 focus:ring-[#00B05F]/10 bg-white"
                              }`}
                          />
                          <label className="flex items-center gap-2.5 mt-2.5 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={formData.dontKnowGotra}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setFormData({
                                  ...formData,
                                  dontKnowGotra: checked,
                                  gotra: checked ? "" : formData.gotra,
                                  participants: formData.participants.map(p => ({
                                    ...p,
                                    dontKnowGotra: checked,
                                    gotra: checked ? "" : formData.gotra
                                  }))
                                });
                              }}
                              className="w-4 h-4 rounded border-stone-300 text-[#00B05F] focus:ring-[#00B05F]"
                            />
                            <span className="text-xs font-medium text-stone-600">
                              I do not know my gotra
                            </span>
                          </label>
                        </div>
                      </div>

                      {/* Prayer Wish */}
                      <div>
                        <label className="block text-stone-900 font-bold text-sm mb-2.5">
                          Add your wish <span className="text-stone-400 font-normal text-xs ml-1">(optional)</span>
                        </label>
                        <textarea
                          rows={4}
                          value={formData.wish}
                          onChange={(e) => setFormData({ ...formData, wish: e.target.value })}
                          className="w-full border border-stone-300 rounded-xl p-4 text-xs font-semibold text-stone-800 outline-none focus:border-[#00B05F] focus:ring-4 focus:ring-[#00B05F]/10 resize-none shadow-2xs bg-[#fafafa] focus:bg-white"
                          placeholder="e.g. Health, Prosperity, Family well-being"
                        />
                      </div>
                    </div>

                  </>
                ) : (
                  <>
                    {/* Payment Method */}
                    <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-sm">
                      <h3 className="text-base font-extrabold text-stone-900 mb-4">Payment Method</h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div
                          className="border border-stone-200 hover:border-[#00B05F] rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer transition-colors"
                        >
                          <CreditCard className="w-8 h-8 mb-2 text-stone-500" />
                          <span className="text-xs font-bold text-center text-stone-700">Cards / Netbanking / UPI</span>
                        </div>
                        <div
                          className="border border-stone-200 hover:border-[#00B05F] rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer transition-colors"
                        >
                          <QrCode className="w-8 h-8 mb-2 text-stone-500" />
                          <span className="text-xs font-bold text-center text-stone-700">Scan QR to Pay</span>
                        </div>
                      </div>
                    </div>

                    {/* Add prasadam & offerings (Only shown if puja has offerings configured) */}
                    {offeringsList && offeringsList.length > 0 && (
                      <div>
                        <h3 className="text-sm font-extrabold text-stone-900 mb-4">Add prasadam & offerings</h3>
                        <div className="space-y-3">
                          {offeringsList.map((offering: any, idx: number) => {
                            const offeringName = offering.name || offering.title;
                            const offeringImage = offering.imageUrl || offering.image;
                            const isAdded = selectedOfferings.find((o: any) => (o.name || o.title) === offeringName);
                            return (
                              <div key={idx} className="bg-white p-3 rounded-2xl border border-stone-100 flex items-center gap-3">
                                {offeringImage && offeringImage.trim() !== '' && (
                                  <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 bg-stone-100 border border-stone-200 relative">
                                    <Image
                                      src={offeringImage.startsWith("http") || offeringImage.startsWith("/") ? offeringImage : `/${offeringImage}`}
                                      alt={offeringName}
                                      width={48}
                                      height={48}
                                      unoptimized
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <h4 className="text-[12px] font-bold text-stone-800">{offeringName}</h4>
                                  <p className="text-[10px] text-stone-500 truncate">{offering.description || offering.badge}</p>
                                </div>
                                <div>
                                  <PriceTag
                                    sellingPrice={offering.priceINR || offering.price || 0}
                                    listPrice={offering.listPriceINR ?? offering.listPrice}
                                    sellingPriceClassName="font-extrabold text-[#f15a29] text-sm"
                                    listPriceClassName="text-xs font-bold text-stone-400 line-through decoration-red-500 decoration-1.5 mr-1.5"
                                    className="flex items-baseline gap-1 flex-wrap justify-end"
                                  />
                                </div>
                                <button
                                  onClick={() => {
                                    if (isAdded) setSelectedOfferings(prev => prev.filter((o: any) => (o.name || o.title) !== offeringName));
                                    else setSelectedOfferings(prev => [...prev, offering]);
                                  }}
                                  className={`text-[11px] font-bold px-5 py-2 rounded-full transition-colors shrink-0 flex items-center gap-1 ${isAdded
                                    ? "bg-red-50 text-red-600 border border-red-200"
                                    : "bg-[#00B05F] text-white hover:bg-[#008F4C]"
                                    }`}
                                >
                                  {isAdded ? "− Remove" : "+ Add"}
                                </button>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* Promocode */}
                    <PromoCodeInput
                      orderAmount={finalPrice}
                      serviceType={itemType === "homa" ? "HOMA" : "POOJA"}
                      packageId={selectedPackage?.id || pkgId}
                      userId={user?._id || user?.id}
                      onApplied={setAppliedPromo}
                      onRemoved={() => setAppliedPromo(null)}
                    />

                    {/* Trust Badges Box (Below Promo Code in Step 2) */}
                    <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-sm space-y-3.5">
                      <div className="flex items-center gap-3 text-xs sm:text-[13px] text-stone-700 font-medium">
                        <div className="w-5 h-5 rounded-full bg-[#00B05F]/10 flex items-center justify-center shrink-0">
                          <Video className="w-3 h-3 text-[#00B05F]" strokeWidth={2.5} />
                        </div>
                        Puja Video Delivered Within 48 Hours
                      </div>
                      <div className="flex items-center gap-3 text-xs sm:text-[13px] text-stone-700 font-medium">
                        <div className="w-5 h-5 rounded-full bg-[#00B05F]/10 flex items-center justify-center shrink-0">
                          <UserCheck className="w-3 h-3 text-[#00B05F]" strokeWidth={2.5} />
                        </div>
                        Verified & Experienced Pandits
                      </div>
                      <div className="flex items-center gap-3 text-xs sm:text-[13px] text-stone-700 font-medium">
                        <div className="w-5 h-5 rounded-full bg-[#00B05F]/10 flex items-center justify-center shrink-0">
                          <Landmark className="w-3 h-3 text-[#00B05F]" strokeWidth={2.5} />
                        </div>
                        Pujas Performed in Sacred Temples
                      </div>
                      <div className="flex items-center gap-3 text-xs sm:text-[13px] text-stone-700 font-medium">
                        <div className="w-5 h-5 rounded-full bg-[#00B05F]/10 flex items-center justify-center shrink-0">
                          <Sparkles className="w-3 h-3 text-[#00B05F]" strokeWidth={2.5} />
                        </div>
                        100% Authentic Vedic Rituals
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Right Column: Order Summary Card */}
              <div className="w-full lg:w-[400px] shrink-0 space-y-6">

                {/* Order Summary Box */}
                <div className="bg-white rounded-3xl border border-stone-200 p-6 shadow-sm relative">
                  <h3 className="text-xl font-serif text-stone-800 pb-4 mb-5 border-b-2 border-stone-100">
                    Order Summary
                  </h3>

                  {/* Puja Item */}
                  <div className="flex gap-4 items-center mb-6">
                    <Image
                      src={pujaData?.imageUrl}
                      alt={pujaData?.title || queryTitle || "Puja"}
                      width={84}
                      height={64}
                      unoptimized
                      className="w-[84px] h-[64px] rounded-lg object-cover border border-stone-200 shrink-0 shadow-sm"
                    />
                    <div>
                      <h4 className="text-[13px] font-extrabold text-stone-900 leading-snug">
                        {pujaData?.title || queryTitle || "Mahalaya Amavasya Special Sarva Pitru Dosh Shanti Mahapuja at Moksha Tirtha Gaya"}
                      </h4>
                      <p className="text-[11px] font-bold text-stone-600 mt-2 flex items-center gap-1.5">
                        {packageName} <span className="text-stone-400 text-[8px]">●</span> <span className="text-[#980000] font-extrabold">₹{finalPrice}</span>
                      </p>
                    </div>
                  </div>

                  {/* Date Box */}
                  <div className="bg-[#f0f4f8] border border-[#d6e2ed] rounded-xl px-4 py-2.5 flex items-center gap-3 text-xs font-bold text-[#00B05F] mb-6">
                    <Calendar className="w-4 h-4 text-[#00B05F]" />
                    <span>{formatDayDateMonth(pujaData?.date) || pujaData?.date || "Sunday, 6 December"}</span>
                  </div>

                  {/* Breakdown */}
                  <div className="space-y-4 text-xs text-stone-700 border-b-2 border-stone-100 pb-5 mb-5">
                    <div className="flex justify-between items-center">
                      <span className="font-medium">{packageName}</span>
                      <PriceTag
                        sellingPrice={basePrice}
                        listPrice={selectedPackage?.listPriceINR ?? selectedPackage?.listPrice}
                        sellingPriceClassName="font-extrabold text-[#980000]"
                        listPriceClassName="text-xs font-bold text-stone-400 line-through decoration-red-500 decoration-1.5 mr-1.5"
                        className="flex items-baseline gap-1 flex-wrap justify-end"
                      />
                    </div>
                    {extraParticipantCount > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="font-medium">
                          {isTarpanam ? `Extra Ancestors (${extraParticipantCount})` : `Extra Participants (${extraParticipantCount})`}
                        </span>
                        <span className="font-extrabold text-[#980000]">+₹{extraParticipantFee}</span>
                      </div>
                    )}
                    {selectedOfferings.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center text-[11px]">
                        <span className="font-medium text-stone-600 truncate max-w-[200px]">{item.name || item.title}</span>
                        <span className="font-extrabold text-[#980000]">+₹{item.priceINR || item.price || 0}</span>
                      </div>
                    ))}
                    <div className="flex justify-between items-center">
                      <span className="font-medium">Convenience Fee</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[#980000] line-through font-medium text-[11px]">₹25</span>
                        <span className="font-extrabold text-stone-900">Free</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="font-medium">Pandit Fee</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[#980000] line-through font-medium text-[11px]">₹150</span>
                        <span className="font-extrabold text-stone-900">Free</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="font-medium">Photo and video recording fee</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[#980000] line-through font-medium text-[11px]">₹500</span>
                        <span className="font-extrabold text-stone-900">Free</span>
                      </div>
                    </div>
                    {appliedPromo && (
                      <div className="flex justify-between items-center text-[#00B05F]">
                        <span className="font-medium">Promo ({appliedPromo.promoCode})</span>
                        <span className="font-extrabold">-₹{appliedPromo.discountAmount}</span>
                      </div>
                    )}
                    <div className="mt-3 flex flex-col border-t pt-3">
                      <div className="flex justify-between items-baseline text-sm font-bold">
                        <span className="text-stone-900 font-extrabold">Total</span>
                        <div className="flex items-baseline gap-2">
                          {totalListPrice > totalActualAmount && (
                            <span className="text-xs sm:text-sm font-bold text-stone-400 line-through decoration-red-500 decoration-1.5">
                              ₹{totalListPrice.toLocaleString("en-IN")}
                            </span>
                          )}
                          <span className="text-base sm:text-lg font-black text-stone-900">
                            ₹{totalActualAmount.toLocaleString("en-IN")}
                          </span>
                        </div>
                      </div>
                      {totalSavings > 0 && (
                        <div className="flex justify-end mt-1">
                          <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            You save ₹{totalSavings.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Continue Button */}
                  {isProcessing ? (
                    <div className="flex flex-col items-center justify-center py-3 mb-4 border border-stone-200 rounded-xl bg-stone-50">
                      <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-[#00B05F] mb-2"></div>
                      <span className="text-[11px] font-bold text-stone-600 animate-pulse">{loadingMsg}</span>
                    </div>
                  ) : (
                    <button
                      onClick={step === 1 ? handleProceedToStep2 : handleFinalCheckout}
                      className="w-full bg-[#00B05F] hover:bg-[#008F4C] active:scale-[0.99] text-white font-extrabold text-sm py-4 rounded-xl transition-all shadow-md mb-4"
                    >
                      {step === 1 ? "Continue" : "Continue with Payment"}
                    </button>
                  )}

                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-stone-600">
                    <Lock className="w-3.5 h-3.5 text-[#00B05F]" />
                    <span>100% Secure Payment</span>
                  </div>
                </div>

                {/* Trust Badges Box (Only in Step 1 below Order Summary) */}
                {step === 1 && (
                  <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-sm space-y-3.5">
                    <div className="flex items-center gap-3 text-xs sm:text-[13px] text-stone-700 font-medium">
                      <div className="w-5 h-5 rounded-full bg-[#00B05F]/10 flex items-center justify-center shrink-0">
                        <Video className="w-3 h-3 text-[#00B05F]" strokeWidth={2.5} />
                      </div>
                      Puja Video Delivered Within 48 Hours
                    </div>
                    <div className="flex items-center gap-3 text-xs sm:text-[13px] text-stone-700 font-medium">
                      <div className="w-5 h-5 rounded-full bg-[#00B05F]/10 flex items-center justify-center shrink-0">
                        <UserCheck className="w-3 h-3 text-[#00B05F]" strokeWidth={2.5} />
                      </div>
                      Verified & Experienced Pandits
                    </div>
                    <div className="flex items-center gap-3 text-xs sm:text-[13px] text-stone-700 font-medium">
                      <div className="w-5 h-5 rounded-full bg-[#00B05F]/10 flex items-center justify-center shrink-0">
                        <Landmark className="w-3 h-3 text-[#00B05F]" strokeWidth={2.5} />
                      </div>
                      Pujas Performed in Sacred Temples
                    </div>
                    <div className="flex items-center gap-3 text-xs sm:text-[13px] text-stone-700 font-medium">
                      <div className="w-5 h-5 rounded-full bg-[#00B05F]/10 flex items-center justify-center shrink-0">
                        <Sparkles className="w-3 h-3 text-[#00B05F]" strokeWidth={2.5} />
                      </div>
                      100% Authentic Vedic Rituals
                    </div>
                  </div>
                )}

              </div>
            </div>
          )}
        </div>
      </main>

      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onSuccess={() => {
          setShowLoginModal(false);
          setStep(2);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    </>
  );
}

export default function SankalpPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#fafafa] flex items-center justify-center font-serif text-base text-stone-600">
          Loading Sankalpam Page...
        </div>
      }
    >
      <SankalpContent />
    </Suspense>
  );
}
