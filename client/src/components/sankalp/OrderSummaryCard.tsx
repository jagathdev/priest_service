"use client";

import React from "react";
import Image from "next/image";
import { Calendar, Lock, ShieldCheck } from "lucide-react";
import PriceTag from "@/components/ui/PriceTag";
import { formatDayDateMonth } from "@/lib/dateFormatter";

interface OrderSummaryCardProps {
  pujaData: any;
  queryTitle: string;
  packageName: string;
  finalPrice: number;
  basePrice: number;
  selectedPackage: any;
  extraParticipantCount: number;
  extraParticipantFee: number;
  isTarpanam: boolean;
  selectedOfferings: any[];
  appliedPromo: any;
  totalListPrice: number;
  totalActualAmount: number;
  totalSavings: number;
  isProcessing: boolean;
  loadingMsg: string;
  step: number;
  onContinue: () => void;
}

export default function OrderSummaryCard({
  pujaData,
  queryTitle,
  packageName,
  finalPrice,
  basePrice,
  selectedPackage,
  extraParticipantCount,
  extraParticipantFee,
  isTarpanam,
  selectedOfferings,
  appliedPromo,
  totalListPrice,
  totalActualAmount,
  totalSavings,
  isProcessing,
  loadingMsg,
  step,
  onContinue,
}: OrderSummaryCardProps) {
  return (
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
            {pujaData?.title || queryTitle || "Sacred Vedic Puja"}
          </h4>
          <p className="text-[11px] font-bold text-stone-600 mt-2 flex items-center gap-1.5">
            {packageName} <span className="text-stone-400 text-[8px]">●</span>{" "}
            <span className="text-[#980000] font-extrabold">₹{finalPrice}</span>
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
              {isTarpanam
                ? `Extra Ancestors (${extraParticipantCount})`
                : `Extra Participants (${extraParticipantCount})`}
            </span>
            <span className="font-extrabold text-[#980000]">+₹{extraParticipantFee}</span>
          </div>
        )}
        {selectedOfferings.map((item, idx) => (
          <div key={idx} className="flex justify-between items-center text-[11px]">
            <span className="font-medium text-stone-600 truncate max-w-[200px]">
              {item.name || item.title}
            </span>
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
          onClick={onContinue}
          className="w-full bg-[#00B05F] hover:bg-[#008F4C] active:scale-[0.99] text-white font-extrabold text-sm py-4 rounded-xl transition-all shadow-md mb-4"
        >
          {step === 1 ? "Continue" : "Continue with Payment"}
        </button>
      )}

      <div className="flex items-center justify-center gap-3 text-xs font-bold text-stone-600">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-[#00B05F]" />
          100% Secure Payment
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#00B05F]" />
          Safe Checkout
        </span>
      </div>
    </div>
  );
}
