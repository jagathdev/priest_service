"use client";

import Image from "next/image";

interface DevoteeSocialProofStripProps {
  conductedCount?: string | number;
  ratingValue?: string | number;
  reviewsCount?: string | number;
  label?: string;
}

const AVATAR_URLS = [
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=80&h=80&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=80&h=80&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=80&h=80&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=80&h=80&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=80&h=80&fit=crop&crop=faces",
];

export default function DevoteeSocialProofStrip({
  conductedCount,
  ratingValue,
  reviewsCount,
  label = "pujas conducted",
}: DevoteeSocialProofStripProps) {
  return (
    <div className="py-2 flex items-center justify-between gap-4 pr-2 sm:pr-6">
      <div className="flex items-center gap-2">
        <div className="flex -space-x-2 shrink-0">
          {AVATAR_URLS.map((src, idx) => (
            <Image
              key={idx}
              src={src}
              alt={`Devotee ${idx + 1}`}
              width={24}
              height={24}
              className="w-6 h-6 rounded-full object-cover ring-2 ring-white shadow-xs"
            />
          ))}
        </div>
        <div className="text-left">
          <div className="text-sm font-black text-[#EA580C] leading-none">
            {(typeof conductedCount === "string" && conductedCount) || "10K+"}
          </div>
          <div className="text-[11px] text-stone-500 font-medium leading-tight mt-0.5">
            {label}
          </div>
        </div>
      </div>

      <div className="text-center shrink-0">
        <div className="text-[11px] sm:text-xs text-stone-600 font-semibold leading-none">Ratings</div>
        <div className="flex items-center gap-1.5 mt-1 border-b-2 border-dotted border-emerald-500 pb-0.5">
          <span className="text-amber-400 text-sm sm:text-base leading-none">★</span>
          <span className="text-sm sm:text-base font-black text-emerald-700 leading-none">
            {ratingValue ?? 4.9}
          </span>
          <span className="text-xs sm:text-sm font-bold text-stone-700 leading-none">
            ({reviewsCount || "20K+"})
          </span>
        </div>
      </div>
    </div>
  );
}
