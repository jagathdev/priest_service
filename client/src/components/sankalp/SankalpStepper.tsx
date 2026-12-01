"use client";

import React from "react";
import { Check } from "lucide-react";

interface SankalpStepperProps {
  step: number;
  onStepChange: (step: number) => void;
}

export default function SankalpStepper({ step, onStepChange }: SankalpStepperProps) {
  return (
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
          className={`flex flex-col items-center gap-2 bg-white px-2 sm:px-3 z-10 ${step > 1 ? "cursor-pointer hover:opacity-80 transition-opacity" : ""
            }`}
          onClick={() => {
            if (step > 1) onStepChange(1);
          }}
        >
          <div
            className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-base transition-all ${step > 1
              ? "bg-[#00B05F] text-white shadow-sm"
              : step === 1
                ? "bg-[#00B05F] text-white ring-4 ring-[#00B05F]/20"
                : "bg-white border-2 border-[#e4dfd9] text-stone-500"
              }`}
          >
            {step > 1 ? <Check className="w-5 h-5 stroke-[2.5]" /> : "1"}
          </div>
          <span
            className={`text-[13px] font-semibold text-center leading-tight ${step >= 1 ? "text-[#00B05F]" : "text-[#8b8276]"
              }`}
          >
            Devotee
            <br />
            Details
          </span>
        </div>

        {/* Step 2 */}
        <div className="flex flex-col items-center gap-2 bg-white px-2 sm:px-3 z-10">
          <div
            className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-base transition-all ${step > 2
              ? "bg-[#00B05F] text-white shadow-sm"
              : step === 2
                ? "bg-[#00B05F] text-white ring-4 ring-[#00B05F]/20 shadow-sm"
                : "bg-white border-2 border-[#e4dfd9] text-stone-500"
              }`}
          >
            {step > 2 ? <Check className="w-5 h-5 stroke-[2.5]" /> : "2"}
          </div>
          <span
            className={`text-[13px] font-semibold text-center leading-tight ${step >= 2 ? "text-[#00B05F]" : "text-[#8b8276]"
              }`}
          >
            Review
          </span>
        </div>

        {/* Step 3 */}
        <div className="flex flex-col items-center gap-2 bg-white px-2 sm:px-3 z-10">
          <div
            className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-base transition-all ${step >= 3
              ? "bg-[#00B05F] text-white ring-4 ring-[#00B05F]/20 shadow-sm"
              : "bg-white border-2 border-[#e4dfd9] text-stone-500"
              }`}
          >
            3
          </div>
          <span
            className={`text-[13px] font-semibold text-center leading-tight ${step >= 3 ? "text-[#00B05F]" : "text-[#8b8276]"
              }`}
          >
            Payment
          </span>
        </div>
      </div>
    </div>
  );
}
