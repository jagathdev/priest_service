"use client";

import React from "react";
import { Check } from "lucide-react";
import TarpanamParticipantsSection from "./TarpanamParticipantsSection";
import RegularParticipantsSection from "./RegularParticipantsSection";

export interface ParticipantItem {
  name: string;
  gotra: string;
  dontKnowGotra: boolean;
  isAncestor?: boolean;
  isExtra?: boolean;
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
            <TarpanamParticipantsSection
              formData={formData}
              setFormData={setFormData}
              showErrors={showErrors}
            />
          ) : (
            <RegularParticipantsSection
              formData={formData}
              setFormData={setFormData}
              showErrors={showErrors}
            />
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
                  { name: "", gotra: formData.gotra, dontKnowGotra: formData.dontKnowGotra, isAncestor: isTarpanam, isExtra: true },
                ],
              })
            }
            className="text-sm font-bold text-[#00B05F] bg-white border border-dashed border-[#00B05F] rounded-full px-5 py-2.5 flex items-center gap-1.5 hover:bg-[#00B05F]/5 transition-colors shadow-2xs cursor-pointer"
          >
            <span>{isTarpanam ? "+ Add Extra Ancestor" : "+ Add participant"}</span>
            <span className="font-extrabold">+ ₹300</span>
          </button>
          <p className="text-[11px] text-stone-500 mt-2 font-medium">
            {isTarpanam
              ? "Ancestor names will be chanted with reverence during the coastal Rameswaram Tarpanam ritual."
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
              const newGotra = e.target.value.replace(/[^a-zA-Z\s.\-]/g, "");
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
