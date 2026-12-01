"use client";

import React from "react";
import { Check } from "lucide-react";

export interface ParticipantItem {
  name: string;
  gotra: string;
  dontKnowGotra: boolean;
}

export interface SankalpFormData {
  whatsapp: string;
  participants: ParticipantItem[];
  gotra: string;
  dontKnowGotra: boolean;
  wish: string;
}

interface DevoteeDetailsSectionProps {
  formData: SankalpFormData;
  setFormData: React.Dispatch<React.SetStateAction<SankalpFormData>>;
  showErrors: boolean;
  isPhoneValid: boolean;
  baseDevoteeLimit: number;
  isTarpanam: boolean;
  isHoma?: boolean;
}

export default function DevoteeDetailsSection({
  formData,
  setFormData,
  showErrors,
  isPhoneValid,
  baseDevoteeLimit,
  isTarpanam,
  isHoma = false,
}: DevoteeDetailsSectionProps) {
  return (
    <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-7 shadow-sm space-y-6 relative">
      <h3 className="text-xl font-serif text-stone-900 pb-4 mb-2 border-b-2 border-stone-100 font-bold tracking-tight">
        Devotee Information
      </h3>

      {/* WhatsApp */}
      <div>
        <label className="flex items-center gap-2 text-stone-900 font-bold text-sm mb-2.5">
          Your WhatsApp Number
          <i className="fa-brands fa-whatsapp text-base text-[#25D366]"></i>
        </label>
        <div
          className={`border rounded-xl flex items-center px-4 py-3 transition shadow-2xs ${showErrors && !isPhoneValid
            ? "border-red-400 focus-within:border-red-400 bg-red-50/20"
            : "border-stone-300 focus-within:border-[#00B05F] focus-within:ring-4 focus-within:ring-[#00B05F]/10 bg-[#fafafa] focus-within:bg-white"
            }`}
        >
          <div className="flex items-center gap-2 pr-3 border-r border-stone-300 mr-3">
            <span className="text-xs font-bold text-stone-600 tracking-wider">IN</span>
            <span className="text-sm font-black text-stone-900">+91</span>
          </div>
          <input
            id="sankalp-whatsapp-input"
            type="tel"
            maxLength={10}
            value={formData.whatsapp}
            onKeyDown={(e) => {
              if (formData.whatsapp.length >= 10 && /^\d$/.test(e.key) && !e.ctrlKey && !e.metaKey) {
                const selection = window.getSelection()?.toString() || "";
                if (!selection) {
                  e.preventDefault();
                }
              }
            }}
            onChange={(e) => {
              let val = e.target.value.replace(/\D/g, "");
              if (val.length >= 12 && val.startsWith("91")) {
                val = val.slice(-10);
              }
              val = val.slice(0, 10);
              if (val.length > 0 && !/^[6-9]/.test(val)) {
                return;
              }
              setFormData({ ...formData, whatsapp: val });
            }}
            placeholder="9677391109"
            className="w-full text-sm font-extrabold text-stone-900 outline-none bg-transparent"
          />
          <div className="shrink-0 flex items-center justify-center pl-2">
            <div
              className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${isPhoneValid ? "bg-[#0084ff] text-white" : "border-2 border-stone-600 text-transparent"
                }`}
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </div>
          </div>
        </div>
        {showErrors && !isPhoneValid && (
          <p className="text-[10px] sm:text-[11px] text-red-500 mt-2 font-semibold">
            {!formData.whatsapp.trim()
              ? "Please enter your 10-digit WhatsApp number."
              : "Please enter a valid 10-digit WhatsApp number starting with 6, 7, 8, or 9."}
          </p>
        )}
        <p className="text-[11px] text-stone-500 mt-2 font-medium">
          {isHoma
            ? "The homa video and blessing details will be sent to this number."
            : "The puja video and blessing details will be sent to this number."}
        </p>
      </div>

      {/* Participating Members */}
      <div className="space-y-4">
        <div>
          <label className="block text-stone-900 font-bold text-sm mb-3">
            {isTarpanam
              ? "Devotee & Ancestor Names (for Sankalpam)"
              : isHoma
              ? "Names of members participating in the homa"
              : "Names of members participating in the puja"}
          </label>

          {/* Participant / Ancestor Inputs */}
          {isTarpanam ? (
            <div className="space-y-4">
              {formData.participants.map((p, idx) => {
                const isNameEmpty = !p.name.trim();
                const isNameInvalid = p.name.trim() !== "" && !/^[a-zA-Z\s.\-]+$/.test(p.name.trim());
                const hasNameError = showErrors && (isNameEmpty || isNameInvalid);
                const canRemove = idx >= 1 && formData.participants.length > 1;
                const isDevotee = idx === 0;

                return (
                  <div
                    key={idx}
                    className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 shadow-2xs space-y-3.5 relative"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 border ${isDevotee
                            ? "bg-stone-50 border-stone-300 text-stone-700"
                            : "bg-amber-50 border-amber-300 text-amber-700"
                            }`}
                        >
                          {idx + 1}
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-stone-900">
                            {isDevotee
                              ? "Devotee Name (Participant Name)"
                              : `Ancestor ${idx} (Departed Soul)`}
                          </h4>
                          <p className="text-xs text-stone-500 mt-0.5">
                            {isDevotee
                              ? "Enter the name of the person offering Tharpanam."
                              : "Enter the name of the departed loved one."}
                          </p>
                        </div>
                      </div>

                      {canRemove && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextP = formData.participants.filter((_, pIdx) => pIdx !== idx);
                            setFormData({ ...formData, participants: nextP });
                          }}
                          title="Remove ancestor"
                          className="text-stone-400 hover:text-red-500 transition-colors p-1"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                    </div>

                    <div>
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
                        placeholder={isDevotee ? "Enter devotee name" : "Enter departed ancestor name"}
                        className={`w-full bg-white border rounded-xl py-2.5 px-4 text-sm font-semibold text-stone-900 outline-none transition placeholder:text-stone-400 placeholder:font-normal shadow-2xs ${hasNameError
                          ? "border-red-400 bg-red-50/20"
                          : "border-stone-300 focus:border-[#00B05F] focus:ring-4 focus:ring-[#00B05F]/10"
                          }`}
                      />
                      {hasNameError && (
                        <p className="text-[10px] sm:text-[11px] text-red-500 mt-1 font-semibold pl-1">
                          {isNameEmpty ? "Please provide a name." : "Name must contain characters only."}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* 2-Column Grid for Regular Puja/Homa Participant Names */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {formData.participants.map((p, idx) => {
                const isNameEmpty = !p.name.trim();
                const isNameInvalid = p.name.trim() !== "" && !/^[a-zA-Z\s.\-]+$/.test(p.name.trim());
                const hasNameError = showErrors && (isNameEmpty || isNameInvalid);
                const isExtraParticipant = idx >= baseDevoteeLimit;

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
                        placeholder={
                          isTarpanam
                            ? idx === 0
                              ? "Devotee Name 1"
                              : `Ancestor Name ${idx}`
                            : `Devotee Name ${idx + 1}`
                        }
                        className={`w-full bg-white border rounded-xl py-3 pl-4 pr-11 text-sm font-semibold text-stone-900 outline-none transition placeholder:text-stone-400 placeholder:font-normal shadow-2xs ${hasNameError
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
          )}
        </div>

        {/* Add Participant / Extra Ancestor Button */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() =>
              setFormData({
                ...formData,
                participants: [
                  ...formData.participants,
                  { name: "", gotra: formData.gotra, dontKnowGotra: formData.dontKnowGotra },
                ],
              })
            }
            className="text-sm font-bold text-[#00B05F] bg-white border border-dashed border-[#00B05F] rounded-full px-5 py-2.5 flex items-center gap-1.5 hover:bg-[#00B05F]/5 transition-colors shadow-2xs cursor-pointer"
          >
            <span>{isTarpanam ? "+ Add Extra Ancestor" : "+ Add participant"}</span>
            <span className="font-extrabold">+₹300</span>
          </button>
          <p className="text-[11px] text-stone-500 mt-2 font-medium">
            {isTarpanam
              ? "Ancestor names will be chanted with reverence during the coastal Rameswaram Tharpanam ritual."
              : isHoma
              ? "These names will be included in the sacred sankalpam during the homa."
              : "These names will be included in the sacred sankalpam during the puja."}
          </p>
        </div>

        {/* Single Unified Gotra Field for all participants */}
        <div className="pt-2">
          <label className="block text-stone-900 font-bold text-sm mb-2">
            Gotra
          </label>
          <input
            type="text"
            disabled={formData.dontKnowGotra}
            value={formData.dontKnowGotra ? "" : formData.gotra}
            onChange={(e) => {
              const newGotra = e.target.value;
              setFormData({
                ...formData,
                gotra: newGotra,
                participants: formData.participants.map((p) => ({
                  ...p,
                  gotra: newGotra,
                  dontKnowGotra: false,
                })),
              });
            }}
            placeholder="Enter gotra (e.g. Kashyapa)"
            className={`w-full border rounded-xl px-4 py-3 text-sm font-semibold text-stone-900 outline-none transition shadow-2xs ${formData.dontKnowGotra
              ? "bg-[#f4f2ee] text-stone-500 cursor-not-allowed border-stone-300"
              : "border-stone-300 focus:border-[#00B05F] focus:ring-4 focus:ring-[#00B05F]/10 bg-white"
              }`}
          />
          <label className="flex items-center gap-2.5 mt-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={formData.dontKnowGotra}
              onChange={(e) => {
                const checked = e.target.checked;
                setFormData({
                  ...formData,
                  dontKnowGotra: checked,
                  gotra: checked ? "" : formData.gotra,
                  participants: formData.participants.map((p) => ({
                    ...p,
                    dontKnowGotra: checked,
                    gotra: checked ? "" : formData.gotra,
                  })),
                });
              }}
              className="w-4 h-4 rounded border-stone-300 text-[#00B05F] focus:ring-[#00B05F]"
            />
            <span className="text-xs font-medium text-stone-600">
              I do not know my gotra
            </span>
          </label>
        </div>
      </div>

      {/* Prayer Wish */}
      <div>
        <label className="block text-stone-900 font-bold text-sm mb-2.5">
          Add your wish <span className="text-stone-400 font-normal text-xs ml-1">(optional)</span>
        </label>
        <textarea
          rows={4}
          value={formData.wish}
          onChange={(e) => setFormData({ ...formData, wish: e.target.value })}
          className="w-full border border-stone-300 rounded-xl p-4 text-xs font-semibold text-stone-800 outline-none focus:border-[#00B05F] focus:ring-4 focus:ring-[#00B05F]/10 resize-none shadow-2xs bg-[#fafafa] focus:bg-white"
          placeholder="e.g. Health, Prosperity, Family well-being"
        />
      </div>
    </div>
  );
}
