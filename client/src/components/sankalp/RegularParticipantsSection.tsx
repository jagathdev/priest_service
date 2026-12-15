"use client";

import React from "react";
import { SankalpFormData } from "./DevoteeDetailsSection";

interface RegularParticipantsSectionProps {
  formData: SankalpFormData;
  setFormData: React.Dispatch<React.SetStateAction<SankalpFormData>>;
  showErrors: boolean;
  baseDevoteeLimit?: number;
}

export default function RegularParticipantsSection({
  formData,
  setFormData,
  showErrors,
  baseDevoteeLimit = 1,
}: RegularParticipantsSectionProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      {formData.participants.map((p, idx) => {
        const isExtra = Boolean((p as any).isExtra);
        const isNameEmpty = (idx === 0 || isExtra) && !p.name.trim();
        const isNameInvalid = p.name.trim() !== "" && !/^[a-zA-Z\s.\-]+$/.test(p.name.trim());
        const hasNameError = showErrors && (isNameEmpty || isNameInvalid);

        return (
          <div key={idx} className="relative">
            <div className="relative">
              <input
                data-participant-idx={idx}
                type="text"
                value={p.name}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^a-zA-Z\s.\-]/g, "");
                  const nextP = [...formData.participants];
                  nextP[idx] = { ...nextP[idx], name: val };
                  setFormData({ ...formData, participants: nextP });
                }}
                placeholder={`Devotee Name ${idx + 1}`}
                className={`w-full bg-white border rounded-xl py-3 pl-4 pr-11 text-sm font-semibold text-stone-900 outline-none transition placeholder:text-stone-400 placeholder:font-normal shadow-2xs ${
                  hasNameError
                    ? "border-red-400 bg-red-50/20"
                    : "border-stone-300 focus:border-[#00B05F] focus:ring-4 focus:ring-[#00B05F]/10"
                }`}
              />

              {/* Right Icon: Remove 'x' button for any slot after the first, or user icon for slot 1 */}
              {idx >= 1 && formData.participants.length > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    const nextP = formData.participants.filter((_, pIdx) => pIdx !== idx);
                    setFormData({ ...formData, participants: nextP });
                  }}
                  title="Remove participant"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-red-500 transition-colors p-1"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              ) : (
                <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.8"
                      d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
              )}
            </div>

            {hasNameError && (
              <p className="text-[10px] sm:text-[11px] text-red-500 mt-1 font-semibold pl-1">
                {isNameEmpty ? "Please provide a name." : "Name must contain characters only."}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
