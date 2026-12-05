"use client";

import React from "react";
import Image from "next/image";
import { CreditCard, QrCode } from "lucide-react";
import PromoCodeInput from "@/components/admin/common/PromoCodeInput";
import PriceTag from "@/components/ui/PriceTag";
import TrustBadgesCard from "@/components/sankalp/TrustBadgesCard";

interface ReviewSectionProps {
  offeringsList: any[];
  selectedOfferings: any[];
  setSelectedOfferings: React.Dispatch<React.SetStateAction<any[]>>;
  finalPrice: number;
  itemType: string;
  packageId: string;
  userId?: string;
  setAppliedPromo: (promo: any) => void;
}

export default function ReviewSection({
  offeringsList,
  selectedOfferings,
  setSelectedOfferings,
  finalPrice,
  itemType,
  packageId,
  userId,
  setAppliedPromo,
}: ReviewSectionProps) {
  return (
    <>
      {/* Payment Method */}
      <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-sm">
        <h3 className="text-base font-extrabold text-stone-900 mb-4">Payment Method</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="border border-stone-200 hover:border-[#00B05F] rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer transition-colors">
            <CreditCard className="w-8 h-8 mb-2 text-stone-500" />
            <span className="text-xs font-bold text-center text-stone-700">Cards / Netbanking / UPI</span>
          </div>
          <div className="border border-stone-200 hover:border-[#00B05F] rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer transition-colors">
            <QrCode className="w-8 h-8 mb-2 text-stone-500" />
            <span className="text-xs font-bold text-center text-stone-700">Scan QR to Pay</span>
          </div>
        </div>
      </div>

      {/* Add prasadam & offerings (Only shown if puja has offerings configured) */}
      {offeringsList && offeringsList.length > 0 && (
        <div>
          <h3 className="text-sm font-extrabold text-stone-900 mb-4">Add prasadam &amp; offerings</h3>
          <div className="space-y-3">
            {offeringsList.map((offering: any, idx: number) => {
              const offeringName = offering.name || offering.title;
              const offeringImage = offering.imageUrl || offering.image;
              const isAdded = selectedOfferings.find((o: any) => (o.name || o.title) === offeringName);
              return (
                <div key={idx} className="bg-white p-3 rounded-2xl border border-stone-100 flex items-center gap-3">
                  {offeringImage && offeringImage.trim() !== "" && (
                    <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 bg-stone-100 border border-stone-200 relative">
                      <Image
                        src={
                          offeringImage.startsWith("http") || offeringImage.startsWith("/")
                            ? offeringImage
                            : `/${offeringImage}`
                        }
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
                    type="button"
                    onClick={() => {
                      if (isAdded) {
                        setSelectedOfferings((prev) =>
                          prev.filter((o: any) => (o.name || o.title) !== offeringName)
                        );
                      } else {
                        setSelectedOfferings((prev) => [...prev, offering]);
                      }
                    }}
                    className={`text-[11px] font-bold px-5 py-2 rounded-full transition-colors shrink-0 flex items-center gap-1 ${
                      isAdded
                        ? "bg-red-50 text-red-600 border border-red-200"
                        : "bg-[#00B05F] text-white hover:bg-[#008F4C]"
                    }`}
                  >
                    {isAdded ? "− Remove" : "+ Add"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Promocode */}
      <PromoCodeInput
        orderAmount={finalPrice}
        serviceType={itemType === "homa" ? "HOMA" : "POOJA"}
        packageId={packageId}
        userId={userId}
        onApplied={setAppliedPromo}
        onRemoved={() => setAppliedPromo(null)}
      />

      {/* Trust Badges below Promo Code on Desktop only */}
      <div className="hidden lg:block">
        <TrustBadgesCard isHoma={itemType === "homa"} />
      </div>
    </>
  );
}
