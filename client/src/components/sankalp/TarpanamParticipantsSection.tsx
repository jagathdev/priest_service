"use client";

import React from "react";
import { SankalpFormData } from "./DevoteeDetailsSection";

interface TarpanamParticipantsSectionProps {
  formData: SankalpFormData;
  setFormData: React.Dispatch<React.SetStateAction<SankalpFormData>>;
  showErrors: boolean;
}

export default function TarpanamParticipantsSection({
  formData,
  setFormData,
  showErrors,
}: TarpanamParticipantsSectionProps) {
  return (
    <div className="space-y-6">
      {/* Devotees Section */}
      <div className="space-y-3">
        <div>
          <h4 className="text-sm font-bold text-stone-900">
            Devotee Name (Participant Name)
          </h4>
          <p className="text-xs text-stone-500 mt-0.5">
            Enter the name of the person offering Tharpanam.
          </p>
        </div>

        {/* 2-Column Grid for Devotees */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {formData.participants
            .map((p, idx) => ({ p, idx }))
            .filter(({ p }) => !p.isAncestor)
            .map(({ p, idx }, dIdx, devoteeList) => {
              const isNameEmpty = dIdx === 0 && !p.name.trim();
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
                        const updated = [...formData.participants];
                        updated[idx] = { ...updated[idx], name: val };
                        setFormData({ ...formData, participants: updated });
                      }}
                      placeholder={`Devotee Name ${dIdx + 1}`}
                      className={`w-full rounded-xl border px-4 py-3 pr-10 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 transition-all ${
                        hasNameError
                          ? "border-red-400 focus:ring-red-200 bg-red-50/30"
                          : "border-stone-200 focus:border-amber-400 focus:ring-amber-100 bg-white"
                      }`}
                    />
                    {dIdx === 0 ? (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                        </svg>
                      </span>
                    ) : devoteeList.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          const nextP = formData.participants.filter((_, pIdx) => pIdx !== idx);
                          setFormData({ ...formData, participants: nextP });
                        }}
                        title="Remove devotee"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-red-500 transition-colors p-0.5 cursor-pointer"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    ) : null}
                  </div>
                  {hasNameError && (
                    <p className="text-[11px] font-medium text-red-500 mt-1">
                      {isNameInvalid ? "Only letters and spaces allowed" : "Please enter devotee name"}
                    </p>
                  )}
                </div>
              );
            })}
        </div>
      </div>

      {/* Ancestors Section */}
      <div className="space-y-3">
        <div>
          <h4 className="text-sm font-bold text-stone-900">
            Ancestor Details (Departed Souls)
          </h4>
          <p className="text-xs text-stone-500 mt-0.5">
            Enter the name of the departed loved one.
          </p>
        </div>

        {/* 2-Column Grid for Ancestors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {formData.participants
            .map((p, idx) => ({ p, idx }))
            .filter(({ p }) => p.isAncestor)
            .map(({ p, idx }, aIdx, ancestorList) => {
              const isNameEmpty = aIdx === 0 && !p.name.trim();
              const isNameInvalid = p.name.trim() !== "" && !/^[a-zA-Z\s.\-]+$/.test(p.name.trim());
              const hasNameError = showErrors && (isNameEmpty || isNameInvalid);
              const canRemove = aIdx > 0 && ancestorList.length > 1;
              const ancestorNum = aIdx + 1;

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
                      placeholder={`Ancestor Name ${ancestorNum}`}
                      className={`w-full rounded-xl border px-4 py-3 pr-10 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 transition-all ${
                        hasNameError
                          ? "border-red-400 focus:ring-red-200 bg-red-50/30"
                          : "border-stone-200 focus:border-amber-400 focus:ring-amber-100 bg-white"
                      }`}
                    />
                    {canRemove && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextP = formData.participants.filter((_, pIdx) => pIdx !== idx);
                          setFormData({ ...formData, participants: nextP });
                        }}
                        title="Remove ancestor"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-red-500 transition-colors p-0.5 cursor-pointer"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    )}
                  </div>
                  {hasNameError && (
                    <p className="text-[11px] font-medium text-red-500 mt-1">
                      {isNameInvalid ? "Only letters and spaces allowed" : "Please enter ancestor name"}
                    </p>
                  )}
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
