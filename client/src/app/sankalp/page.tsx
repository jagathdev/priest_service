"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import LoginModal from "@/components/auth/LoginModal";
import DevoteeDetailsSection from "@/components/sankalp/DevoteeDetailsSection";
import ReviewSection from "@/components/sankalp/ReviewSection";
import SankalpStepper from "@/components/sankalp/SankalpStepper";
import OrderSummaryCard from "@/components/sankalp/OrderSummaryCard";
import TrustBadgesCard from "@/components/sankalp/TrustBadgesCard";
import CheckoutErrorCard from "@/components/sankalp/CheckoutErrorCard";
import { checkAuthStatus } from "@/lib/authCheck";
import { useUser } from "@/contexts/UserContext";
import { apiClient, getAuthToken } from "@/services/api";
import { getStartingPriceINR } from "@/lib/pricing";
import { ArrowLeft } from "lucide-react";
import { getStoredUtmDetails, buildUtmQueryString } from "@/lib/utmTracker";
import { extract10DigitPhone } from "@/lib/phoneFormatter";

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
  isAncestor?: boolean;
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
  const [error, setError] = useState<string | null>(searchParams?.get("error") || null);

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
    return s.includes("tarpanam") || s.includes("tharpanam") || t.includes("tarpanam") || t.includes("tharpanam");
  }, [slug, pujaData?.title, queryTitle]);

  const ancestorCount = React.useMemo(() => {
    if (!isTarpanam) return 0;
    const raw = selectedPackage?.ancestorCount;
    if (raw) {
      const parsed = parseInt(String(raw), 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    return 1;
  }, [isTarpanam, selectedPackage]);

  const targetParticipantCount = isTarpanam
    ? (defaultParticipantCount + ancestorCount)
    : defaultParticipantCount;

  useEffect(() => {
    setFormData(prev => {
      const currentParticipants = prev.participants || [];
      // If count already matches, do nothing
      if (currentParticipants.length === targetParticipantCount) return prev;

      // When resizing (e.g. user selected package with 3 devotees), preserve existing entered names
      if (currentParticipants.length < targetParticipantCount) {
        const padded = currentParticipants.map((p, i) => ({
          ...p,
          isAncestor: isTarpanam ? (p.isAncestor ?? i >= defaultParticipantCount) : false,
        }));
        while (padded.length < targetParticipantCount) {
          padded.push({
            name: "",
            gotra: "",
            dontKnowGotra: false,
            isAncestor: isTarpanam ? padded.length >= defaultParticipantCount : false,
          });
        }
        return { ...prev, participants: padded };
      }

      // If user had empty default boxes and target is fewer (or only default empty values), trim
      const allEmpty = currentParticipants.every(p => !p.name.trim() && !p.gotra.trim());
      if (allEmpty) {
        return {
          ...prev,
          participants: Array.from({ length: targetParticipantCount }, (_, i) => ({
            name: "",
            gotra: "",
            dontKnowGotra: false,
            isAncestor: isTarpanam ? i >= defaultParticipantCount : false,
          }))
        };
      }
      return prev;
    });
  }, [targetParticipantCount, defaultParticipantCount, isTarpanam]);

  const offeringsList = React.useMemo(() => {
    return pujaData?.offerings && pujaData.offerings.length > 0 ? pujaData.offerings : [];
  }, [pujaData]);

  const packageName = selectedPackage?.name || "Standard Seva Package";
  const basePrice = selectedPackage?.priceINR ?? selectedPackage?.price ?? (queryAmount ? Number(queryAmount) : getStartingPriceINR(pujaData) ?? 0);
  const extraParticipantCount = isTarpanam
    ? Math.max(0, formData.participants.filter((p) => p.isAncestor).length - ancestorCount)
    : Math.max(0, formData.participants.length - targetParticipantCount);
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
  const firstAncestorIdx = isTarpanam ? formData.participants.findIndex((p) => p.isAncestor) : -1;
  const areParticipantsValid = formData.participants.length > 0 && formData.participants.every((p, idx) => {
    const trimmed = p.name.trim();
    if (idx === 0 || Boolean((p as any).isExtra) || (isTarpanam && idx === firstAncestorIdx)) {
      return trimmed.length > 0 && /^[a-zA-Z\s.\-]+$/.test(trimmed);
    }
    return trimmed === "" || /^[a-zA-Z\s.\-]+$/.test(trimmed);
  });

  const handleProceedToStep2 = async () => {
    setShowErrors(true);
    if (!isPhoneValid) {
      const waInput = document.getElementById("sankalp-whatsapp-input") as HTMLInputElement | null;
      if (waInput) {
        waInput.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => waInput.focus({ preventScroll: true }), 250);
      }
      return;
    }
    if (!areParticipantsValid) {
      const firstInvalidIdx = formData.participants.findIndex(
        (p, idx) =>
          ((idx === 0 || Boolean((p as any).isExtra) || (isTarpanam && idx === firstAncestorIdx)) && !p.name.trim()) ||
          (p.name.trim() !== "" && !/^[a-zA-Z\s.\-]+$/.test(p.name.trim()))
      );
      if (firstInvalidIdx !== -1) {
        const targetInput = document.querySelector(
          `[data-participant-idx="${firstInvalidIdx}"]`
        ) as HTMLInputElement | null;
        if (targetInput) {
          targetInput.scrollIntoView({ behavior: "smooth", block: "center" });
          setTimeout(() => targetInput.focus({ preventScroll: true }), 250);
        }
      }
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
      const nameToSave = formData.participants[0]?.name.trim() || user?.name || "";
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

      const userName = formData.participants[0]?.name?.trim() || user?.name || "";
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
          .map((p) => ({
            name: p.name.trim(),
            gotra: p.dontKnowGotra ? "" : p.gotra.trim(),
            doesNotKnowGotra: !!p.dontKnowGotra,
            role: isTarpanam ? (p.isAncestor ? "ancestor" : "karta") : "participant",
            isAncestor: isTarpanam && !!p.isAncestor,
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
              router.push(`/payment?razorpayOrderId=${encodeURIComponent(targetOrderId)}${utmQuery}`);
            } else {
              setError(verifyData?.message || "Payment was not successful. Please retry.");
              setIsProcessing(false);
              setLoadingMsg("");
              return;
            }
          } catch (err: any) {
            console.error("Payment verification caught error, redirecting to status page:", err);
            const utmQuery = buildUtmQueryString();
            router.push(`/payment?razorpayOrderId=${encodeURIComponent(targetOrderId)}${utmQuery}`);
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
          <SankalpStepper step={step} onStepChange={setStep} />

          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-stone-600 font-serif text-base">
              <div className="w-10 h-10 border-4 border-[#00B05F] border-t-transparent rounded-full animate-spin mb-4" />
              Loading sacred order details...
            </div>
          ) : error ? (
            <CheckoutErrorCard
              error={error}
              itemType={itemType}
              onRetry={() => {
                setError("");
                setStep(2);
              }}
            />
          ) : (
            <div className="flex flex-col lg:flex-row gap-8 items-start font-sans">
              {/* Left Column: Step 1 (Devotee Details) or Step 2 (Review & Payment) */}
              <div className="flex-1 w-full space-y-6">
                {step === 1 ? (
                  <DevoteeDetailsSection
                    formData={formData}
                    setFormData={setFormData}
                    showErrors={showErrors}
                    isPhoneValid={isPhoneValid}
                    baseDevoteeLimit={targetParticipantCount}
                    isTarpanam={isTarpanam}
                    isHoma={itemType === "homa" || slug.toLowerCase().includes("homa") || Boolean(pujaData?.title && /homa|havan|fire/i.test(pujaData.title))}
                  />
                ) : (
                  <ReviewSection
                    offeringsList={offeringsList}
                    selectedOfferings={selectedOfferings}
                    setSelectedOfferings={setSelectedOfferings}
                    finalPrice={finalPrice}
                    itemType={itemType}
                    packageId={selectedPackage?.id || pkgId}
                    userId={user?._id || user?.id}
                    setAppliedPromo={setAppliedPromo}
                  />
                )}
              </div>

              {/* Right Column: Order Summary & Trust Badges */}
              <div className="w-full lg:w-[400px] shrink-0 space-y-6">
                <OrderSummaryCard
                  pujaData={pujaData}
                  queryTitle={queryTitle}
                  packageName={packageName}
                  finalPrice={finalPrice}
                  basePrice={basePrice}
                  selectedPackage={selectedPackage}
                  extraParticipantCount={extraParticipantCount}
                  extraParticipantFee={extraParticipantFee}
                  isTarpanam={isTarpanam}
                  selectedOfferings={selectedOfferings}
                  appliedPromo={appliedPromo}
                  totalListPrice={totalListPrice}
                  totalActualAmount={totalActualAmount}
                  totalSavings={totalSavings}
                  isProcessing={isProcessing}
                  loadingMsg={loadingMsg}
                  step={step}
                  onContinue={step === 1 ? handleProceedToStep2 : handleFinalCheckout}
                />
                <div className={step === 2 ? "lg:hidden" : ""}>
                  <TrustBadgesCard
                    isHoma={itemType === "homa" || slug.toLowerCase().includes("homa") || Boolean(pujaData?.title && /homa|havan|fire/i.test(pujaData.title))}
                  />
                </div>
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
