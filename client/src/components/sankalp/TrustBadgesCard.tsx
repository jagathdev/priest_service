"use client";

import React from "react";
import { Video, UserCheck, Landmark, Sparkles } from "lucide-react";

interface TrustBadgesCardProps {
  isHoma?: boolean;
}

export default function TrustBadgesCard({ isHoma = false }: TrustBadgesCardProps) {
  return (
    <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-sm space-y-3.5">
      <div className="flex items-center gap-3 text-xs sm:text-[13px] text-stone-700 font-medium">
        <div className="w-5 h-5 rounded-full bg-[#00B05F]/10 flex items-center justify-center shrink-0">
          <Video className="w-3 h-3 text-[#00B05F]" strokeWidth={2.5} />
        </div>
        {isHoma ? "Homa Video Delivered Within 48 Hours" : "Puja Video Delivered Within 48 Hours"}
      </div>
      <div className="flex items-center gap-3 text-xs sm:text-[13px] text-stone-700 font-medium">
        <div className="w-5 h-5 rounded-full bg-[#00B05F]/10 flex items-center justify-center shrink-0">
          <UserCheck className="w-3 h-3 text-[#00B05F]" strokeWidth={2.5} />
        </div>
        Verified &amp; Experienced Pandits
      </div>
      <div className="flex items-center gap-3 text-xs sm:text-[13px] text-stone-700 font-medium">
        <div className="w-5 h-5 rounded-full bg-[#00B05F]/10 flex items-center justify-center shrink-0">
          <Landmark className="w-3 h-3 text-[#00B05F]" strokeWidth={2.5} />
        </div>
        {isHoma ? "Homas Performed in Sacred Temples" : "Pujas Performed in Sacred Temples"}
      </div>
      <div className="flex items-center gap-3 text-xs sm:text-[13px] text-stone-700 font-medium">
        <div className="w-5 h-5 rounded-full bg-[#00B05F]/10 flex items-center justify-center shrink-0">
          <Sparkles className="w-3 h-3 text-[#00B05F]" strokeWidth={2.5} />
        </div>
        100% Authentic Vedic Rituals
      </div>
    </div>
  );
}
