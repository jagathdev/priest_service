"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, XCircle, RefreshCw, ArrowLeft } from "lucide-react";

interface CheckoutErrorCardProps {
  error: string;
  itemType: string;
  onRetry: () => void;
}

export default function CheckoutErrorCard({
  error,
  itemType,
  onRetry,
}: CheckoutErrorCardProps) {
  const isPriceMismatch = /price|amount|mismatch/i.test(error);
  const isHoma = itemType === "homa";

  return (
    <div className="max-w-lg mx-auto my-8 sm:my-12 bg-white rounded-3xl border border-stone-200 shadow-sm overflow-hidden">
      {/* Top Accent Bar */}
      <div
        className={`h-1.5 w-full ${
          isPriceMismatch
            ? "bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500"
            : "bg-gradient-to-r from-red-500 via-rose-500 to-red-600"
        }`}
      />

      <div className="p-6 sm:p-8 text-center">
        {/* Icon */}
        <div
          className={`w-16 h-16 mx-auto mb-5 rounded-full flex items-center justify-center ring-8 ${
            isPriceMismatch
              ? "bg-amber-50 text-amber-600 ring-amber-50/50"
              : "bg-red-50 text-red-600 ring-red-50/50"
          }`}
        >
          {isPriceMismatch ? (
            <AlertTriangle className="w-8 h-8" strokeWidth={2.2} />
          ) : (
            <XCircle className="w-8 h-8" strokeWidth={2.2} />
          )}
        </div>

        {/* Title */}
        <h2 className="text-xl sm:text-2xl font-serif font-bold text-stone-900 mb-2">
          {isPriceMismatch ? "Price Updated" : "Payment Could Not Be Completed"}
        </h2>

        {/* Subtitle */}
        <p className="text-xs sm:text-sm text-stone-500 mb-5 leading-relaxed max-w-sm mx-auto">
          {isPriceMismatch
            ? "The package or offering price was updated on the server. Please review the latest amount before continuing."
            : "Don't worry — your devotee details are saved. You can retry the payment right away."}
        </p>

        {/* Error Detail Box */}
        <div className="bg-stone-50 border border-stone-200/80 rounded-2xl px-4 py-3 mb-6 text-left">
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400 mb-1">
            Details
          </p>
          <p className="text-xs sm:text-sm font-semibold text-stone-800 break-words leading-relaxed">
            {error}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="bg-[#00B05F] hover:bg-[#008F4C] active:scale-[0.99] text-white font-extrabold py-3.5 px-6 rounded-xl text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{isPriceMismatch ? "Review & Retry" : "Retry Payment"}</span>
          </button>

          <Link
            href={isHoma ? "/homa" : "/puja"}
            className="bg-white border border-stone-200 hover:bg-stone-50 hover:border-stone-300 text-stone-700 font-bold py-3.5 px-6 rounded-xl text-sm transition-all flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-4 h-4 text-stone-500" />
            <span>{isHoma ? "Browse Homas" : "Browse Pujas"}</span>
          </Link>
        </div>

        {/* Reassurance Note */}
        <p className="text-[11px] text-stone-400 font-medium mt-6 leading-relaxed">
          If any amount was debited, it will be automatically refunded within 5–7 business days.
        </p>
      </div>
    </div>
  );
}
