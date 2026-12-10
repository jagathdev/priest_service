"use client";

import React, { useEffect, useState } from "react";

interface HowToBookStep {
  stepNumber?: number;
  title: string;
  description: string;
}

interface HowToBookTimelineProps {
  steps: HowToBookStep[];
}

export default function HowToBookTimeline({ steps }: HowToBookTimelineProps) {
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
    <div className="relative">
      {/* Vertical Connecting Track (Mobile/Tablet) */}
      {steps.length > 1 && (
        <div
          className="lg:hidden absolute left-[23px] top-6 bottom-6 w-[2.5px] bg-[#ECD9C3] rounded-full"
          aria-hidden="true"
        >
          <div
            className="w-full bg-[#D45500] rounded-full transition-all duration-1000 ease-in-out"
            style={{ height: `${progressPct}%` }}
          />
        </div>
      )}

      {/* Horizontal Connecting Track (Desktop) */}
      {steps.length > 1 && (
        <div
          className="hidden lg:block absolute top-6 left-[12.5%] right-[12.5%] h-[2.5px] bg-[#ECD9C3] rounded-full"
          aria-hidden="true"
        >
          <div
            className="h-full bg-[#D45500] rounded-full transition-all duration-1000 ease-in-out"
            style={{ width: `${progressPct}%` }}
          />
          <div
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-[#D45500] ring-4 ring-[#FFF3E6] shadow-sm transition-all duration-1000 ease-in-out"
            style={{ left: `${progressPct}%` }}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {steps.map((step, idx) => {
          const stepNum = step.stepNumber || idx + 1;
          const formattedNum = String(stepNum).padStart(2, "0");
          const isActive = idx === activeIdx;
          const isPassed = idx < activeIdx;

          return (
            <div
              key={idx}
              onClick={() => setActiveIdx(idx)}
              className="relative flex flex-row items-start text-left lg:flex-col lg:items-center lg:text-center gap-3.5 lg:gap-0 cursor-pointer group"
            >
              {/* Step Node Circle */}
              <div
                className={`relative z-10 w-12 h-12 rounded-full flex items-center justify-center shrink-0 font-bold text-sm lg:mb-3 transition-all duration-700 ease-out ${isActive
                  ? "bg-[#D45500] text-white scale-110 ring-4 ring-[#FFF3E6] shadow-sm"
                  : isPassed
                    ? "bg-emerald-600 text-white ring-2 ring-emerald-200"
                    : "bg-[#FAF6F0] border border-[#ECD9C3] text-[#9A3412] group-hover:border-[#D45500]/50"
                  }`}
              >
                {formattedNum}
                {isActive && (
                  <span className="absolute inset-0 rounded-full animate-ping bg-[#D45500]/25 pointer-events-none" />
                )}
              </div>

              {/* Card */}
              <div
                className={`w-full flex-1 rounded-2xl p-4 border transition-all duration-700 ease-out ${isActive
                  ? "bg-[#FAF6F0] border-[#D45500]/50 shadow-xs"
                  : isPassed
                    ? "bg-emerald-50/25 border-emerald-200/80 shadow-2xs"
                    : "bg-white border-[#ECD9C3]/90 shadow-2xs group-hover:border-[#D45500]/30"
                  }`}
              >
                <span
                  className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full mb-2 transition-colors duration-500 ${isActive
                    ? "bg-[#D45500] text-white"
                    : isPassed
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-[#FFF3E6] text-[#9A3412]"
                    }`}
                >
                  Step {stepNum}
                </span>
                <h3
                  className={`font-serif font-bold text-base mb-1.5 leading-snug transition-colors duration-500 ${isActive ? "text-[#9A3412]" : "text-[#1f1a17]"
                    }`}
                >
                  {step.title}
                </h3>
                <p className="text-stone-600 text-xs leading-relaxed">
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
