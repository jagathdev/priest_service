"use client";

import React, { useEffect, useState } from "react";

interface ProcedureStep {
  title: string;
  description: string;
}

interface ProcedureTimelineProps {
  steps: ProcedureStep[];
}

export default function ProcedureTimeline({ steps }: ProcedureTimelineProps) {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (!steps || steps.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % (steps.length + 1));
    }, 2200);
    return () => clearInterval(timer);
  }, [steps]);

  if (!steps || steps.length === 0) return null;

  const progressPct =
    steps.length > 1
      ? Math.min(100, (activeIdx / (steps.length - 1)) * 100)
      : 100;

  return (
    <div className="relative pl-1 sm:pl-2">
      {/* Vertical Connecting Track */}
      {steps.length > 1 && (
        <div
          className="absolute left-[23px] sm:left-[27px] top-6 bottom-6 w-[2.5px] bg-[#ECD9C3] rounded-full"
          aria-hidden="true"
        >
          {/* Smooth Snake Fill */}
          <div
            className="w-full bg-[#D45500] rounded-full transition-all duration-1000 ease-in-out"
            style={{ height: `${progressPct}%` }}
          />
          {/* Traveling Orb */}
          <div
            className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-[#D45500] ring-4 ring-[#FFF3E6] shadow-sm transition-all duration-1000 ease-in-out"
            style={{ top: `${progressPct}%` }}
          />
        </div>
      )}

      <div className="space-y-4">
        {steps.map((step, idx) => {
          const isActive = idx === activeIdx;
          const isPassed = idx < activeIdx;

          return (
            <div
              key={idx}
              onClick={() => setActiveIdx(idx)}
              className="relative flex items-start gap-4 sm:gap-5 cursor-pointer group"
            >
              {/* Step Node Circle */}
              <div
                className={`relative z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center shrink-0 font-bold text-xs sm:text-sm transition-all duration-700 ease-out ${isActive
                    ? "bg-[#D45500] text-white scale-105 ring-4 ring-[#FFF3E6] shadow-sm"
                    : isPassed
                      ? "bg-emerald-600 text-white ring-2 ring-emerald-200"
                      : "bg-[#FAF6F0] border border-[#ECD9C3] text-[#9A3412] group-hover:border-[#D45500]/50"
                  }`}
              >
                {String(idx + 1).padStart(2, "0")}
                {isActive && (
                  <span className="absolute inset-0 rounded-full animate-ping bg-[#D45500]/25 pointer-events-none" />
                )}
              </div>

              {/* Step Content Card */}
              <div
                className={`flex-1 min-w-0 rounded-2xl p-4 sm:p-5 border transition-all duration-700 ease-out ${isActive
                    ? "bg-[#FAF6F0] border-[#D45500]/50 shadow-xs"
                    : isPassed
                      ? "bg-emerald-50/25 border-emerald-200/80 shadow-2xs"
                      : "bg-white border-[#ECD9C3]/90 shadow-2xs group-hover:border-[#D45500]/30"
                  }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h3
                    className={`font-serif font-bold text-sm sm:text-base leading-snug transition-colors duration-500 ${isActive ? "text-[#9A3412]" : "text-[#1f1a17]"
                      }`}
                  >
                    {step.title}
                  </h3>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full shrink-0 transition-colors duration-500 ${isActive
                        ? "bg-[#D45500] text-white"
                        : isPassed
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-[#FFF3E6] text-[#9A3412]"
                      }`}
                  >
                    Step {idx + 1}
                  </span>
                </div>
                <p className="text-stone-600 text-xs sm:text-sm leading-relaxed">
                  {step.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
