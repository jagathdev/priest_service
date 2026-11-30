"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X, ChevronDown, ArrowRight } from "lucide-react";
import { authService } from "@/services/auth.service";
import { useUser } from "@/contexts/UserContext";
import { getStoredUtmDetails } from "@/lib/utmTracker";

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function LoginModal({ isOpen, onClose, onSuccess }: LoginModalProps) {
  const { setUser } = useUser();
  const [step, setStep] = useState<"input" | "otp">("input");
  const [mobileNumber, setMobileNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(30);
  const [waitTimer, setWaitTimer] = useState(0);

  const phoneInputRef = useRef<HTMLInputElement>(null);
  const otpInputRef = useRef<HTMLInputElement>(null);

  // Focus input on mount / step change
  useEffect(() => {
    if (isOpen) {
      if (step === "input") {
        setTimeout(() => phoneInputRef.current?.focus(), 100);
      } else if (step === "otp") {
        setTimeout(() => otpInputRef.current?.focus(), 100);
      }
    }
  }, [isOpen, step]);

  // Resend OTP countdown timer
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isOpen && step === "otp" && resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isOpen, step, resendTimer]);

  // Wait timer for rate limit on input step
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isOpen && step === "input" && waitTimer > 0) {
      interval = setInterval(() => {
        setWaitTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isOpen, step, waitTimer]);

  // Prevent background body scrolling when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Reset modal state on close
  const handleClose = () => {
    setStep("input");
    setMobileNumber("");
    setOtp("");
    setError("");
    setLoading(false);
    setResendTimer(30);
    setWaitTimer(0);
    onClose();
  };

  // ── Step 1: Send OTP handler ──
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNumber = mobileNumber.replace(/\D/g, "");
    if (cleanNumber.length !== 10) {
      setError("Please enter a valid 10-digit mobile number");
      return;
    }

    setError("");
    setLoading(true);

    try {
      await authService.sendOtpLegacy({
        method: "whatsapp",
        country: { isoCode: "IN", dialCode: "+91", name: "India" } as any,
        number: cleanNumber,
      } as any);

      setStep("otp");
      setResendTimer(30);
    } catch (err: any) {
      const msg = err.message || "";
      const match = msg.match(/wait (\d+) seconds before requesting another OTP/i);
      if (match) {
        setWaitTimer(parseInt(match[1], 10));
        setError("");
      } else {
        setError(msg || "Failed to send OTP. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  // ── Step 2: Verify OTP handler ──
  const handleVerifyOtp = async (e?: React.FormEvent, otpToVerify?: string) => {
    if (e) e.preventDefault();
    const cleanOtp = (otpToVerify || otp).trim();
    if (cleanOtp.length !== 4) {
      setError("Please enter the 4-digit verification OTP");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const utm = getStoredUtmDetails();
      const verifyRes = await authService.verifyOtpLegacy({
        method: "whatsapp",
        country: { isoCode: "IN", dialCode: "+91", name: "India" } as any,
        number: mobileNumber.replace(/\D/g, ""),
        otp: cleanOtp,
        utmSource: utm?.utmSource || "Direct",
        utmMedium: utm?.utmMedium || "",
        utmCampaign: utm?.utmCampaign || "",
      } as any);

      if (verifyRes.data && verifyRes.data.user) {
        const u = verifyRes.data.user;
        const authToken = verifyRes.data.token || (verifyRes as any).token;
        if (authToken) {
          localStorage.setItem("token", authToken);
          document.cookie = `token=${authToken}; path=/; max-age=604800;`;
        }
        document.cookie = "userLogin=true; path=/; max-age=604800;";
        localStorage.setItem("mockUser", JSON.stringify(u));
        setUser(u);
        handleClose();
        if (onSuccess) onSuccess();
      } else {
        throw new Error("Invalid response from server");
      }
    } catch (err: any) {
      setError(err.message || "Error verifying OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // ── Resend OTP handler ──
  const handleResendOtp = async () => {
    if (resendTimer > 0) return;
    setError("");
    setLoading(true);
    try {
      await authService.sendOtpLegacy({
        method: "whatsapp",
        country: { isoCode: "IN", dialCode: "+91", name: "India" } as any,
        number: mobileNumber.replace(/\D/g, ""),
      } as any);

      setResendTimer(30);
      setOtp("");
      setError("OTP resent successfully!");
    } catch (err: any) {
      setError(err.message || "Failed to resend OTP.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs transition-opacity duration-300"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      {/* Modal Dialog Box matching exact screenshot mockup */}
      <div className="relative w-full max-w-[420px] bg-white rounded-3xl p-6 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.2)] transform transition-all duration-300 animate-[fadeIn_0.2s_ease-out]">
        {/* Close Button (X) */}
        <button
          onClick={handleClose}
          aria-label="Close login modal"
          className="absolute top-5 right-5 text-gray-400 hover:text-gray-700 w-8 h-8 rounded-full flex items-center justify-center bg-gray-100/70 hover:bg-gray-100 transition-colors"
        >
          <X className="w-5 h-5" strokeWidth={2.5} />
        </button>

        {step === "input" ? (
          <div>
            {/* Modal Title */}
            <h2 className="text-2xl font-serif font-semibold text-center text-[#232323] mb-6 tracking-tight">
              Login or signup
            </h2>

            <form onSubmit={handleSendOtp} className="space-y-4">
              {/* Phone Input Box matching screenshot */}
              <div className="border border-stone-300 focus-within:border-emerald-600 rounded-2xl flex items-center px-4 py-3.5 bg-white transition-all shadow-2xs">
                {/* Flag + Country Code badge */}
                <div className="flex items-center gap-1.5 shrink-0 pr-3 border-r border-stone-200 mr-3">
                  <span className="text-lg leading-none select-none">🇮🇳</span>
                  <span className="text-sm font-bold text-gray-800">+91</span>
                  <ChevronDown className="w-3 h-3 text-gray-500 ml-0.5" />
                </div>

                {/* Mobile Number Input */}
                <input
                  ref={phoneInputRef}
                  type="tel"
                  inputMode="numeric"
                  placeholder="Mobile number"
                  maxLength={10}
                  value={mobileNumber}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "");
                    setMobileNumber(digits.slice(0, 10));
                  }}
                  className="w-full text-base font-medium text-gray-900 outline-none bg-transparent placeholder:text-stone-400 font-sans"
                  autoComplete="tel"
                />
              </div>

              {error && !waitTimer && (
                <p className="text-xs text-red-500 font-semibold text-center mt-1">
                  {error}
                </p>
              )}

              {waitTimer > 0 && (
                <p className="text-xs text-stone-500 font-medium text-center mt-2">
                  Please wait <span className="font-bold text-success">{waitTimer}s</span> before requesting another OTP.
                </p>
              )}

              {/* Continue Button with Right Arrow */}
              <button
                type="submit"
                disabled={mobileNumber.length !== 10 || loading || waitTimer > 0}
                className="w-full bg-success hover:bg-[#009644] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-base py-3.5 px-6 rounded-full flex items-center justify-center relative shadow-md transition-all mt-6"
              >
                <span>{loading ? "Sending..." : "Continue"}</span>
                <div className="absolute right-3.5 w-8 h-8 rounded-full bg-white text-success flex items-center justify-center shadow-xs">
                  <ArrowRight className="w-4 h-4" strokeWidth={2.8} />
                </div>
              </button>

              {/* Footer Terms text matching screenshot */}
              <p className="text-[12px] text-stone-500 text-center leading-relaxed pt-2">
                By tapping &quot;Continue&quot;, you agree to receive notifications, and our{" "}
                <Link href="/terms" onClick={handleClose} className="text-blue-600 underline font-medium hover:text-blue-700">
                  terms and conditions
                </Link>
                .
              </p>
            </form>
          </div>
        ) : (
          <div>
            {/* OTP Verification Header */}
            <h2 className="text-2xl font-serif font-semibold text-center text-[#232323] mb-2 tracking-tight">
              Enter OTP
            </h2>
            <p className="text-xs text-stone-600 text-center mb-6">
              OTP sent to <span className="font-bold text-gray-900">+91 {mobileNumber}</span>{" "}
              <button
                type="button"
                onClick={() => setStep("input")}
                className="text-success font-bold underline ml-1 hover:text-emerald-700"
              >
                Change
              </button>
            </p>

            <form onSubmit={handleVerifyOtp} className="space-y-4">
              {/* 4 Segmented OTP Input Boxes */}
              <div className="relative">
                <input
                  ref={otpInputRef}
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={otp}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "");
                    setOtp(val);
                    if (val.length === 4) {
                      handleVerifyOtp(undefined, val);
                    }
                  }}
                  autoFocus
                  className="absolute inset-0 w-full h-full opacity-0 z-20 cursor-pointer caret-transparent"
                />

                <div className="grid grid-cols-4 gap-3">
                  {[0, 1, 2, 3].map((index) => {
                    const char = otp[index] || "";
                    const isFocused = otp.length === index;
                    return (
                      <div
                        key={index}
                        className={`h-14 sm:h-16 rounded-2xl border-2 flex items-center justify-center text-xl sm:text-2xl font-bold font-mono transition-all duration-200 relative bg-white shadow-2xs ${isFocused
                          ? "border-emerald-600 ring-4 ring-emerald-500/10 bg-green-50/30"
                          : char
                            ? "border-emerald-600 text-stone-900 bg-green-50/20"
                            : "border-stone-200 text-stone-400"
                          }`}
                      >
                        {char ? (
                          <span>{char}</span>
                        ) : isFocused ? (
                          <div className="w-0.5 h-6 bg-emerald-600 animate-pulse rounded-full" />
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="text-center">
                {resendTimer > 0 ? (
                  <span className="text-xs text-stone-500 font-medium">
                    Resend OTP in <span className="text-success font-bold">{resendTimer}s</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={loading}
                    className="text-xs text-success font-bold underline hover:text-emerald-700"
                  >
                    Resend OTP
                  </button>
                )}
              </div>

              {error && (
                <p className="text-xs text-red-500 font-semibold text-center mt-1">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={otp.length !== 4 || loading}
                className="w-full bg-success hover:bg-[#009644] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-base py-3.5 px-6 rounded-full flex items-center justify-center relative shadow-md transition-all mt-4"
              >
                <span>{loading ? "Verifying..." : "Verify & Continue"}</span>
                <div className="absolute right-3.5 w-8 h-8 rounded-full bg-white text-success flex items-center justify-center shadow-xs">
                  <ArrowRight className="w-4 h-4" strokeWidth={2.8} />
                </div>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
