"use client";

import React, { useState } from "react";

export interface AddressFormData {
  type: string;
  name: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

interface AddressModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialAddress?: Partial<AddressFormData> | null;
  title?: string;
  submitLabel?: string;
  saving?: boolean;
  onSave: (data: AddressFormData) => Promise<void> | void;
}

const EMPTY_ADDRESS: AddressFormData = {
  type: "Home",
  name: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  pincode: "",
  country: "India",
};

export default function AddressModal({
  isOpen,
  onClose,
  initialAddress,
  title = "Add New Address",
  submitLabel = "Save Address",
  saving = false,
  onSave,
}: AddressModalProps) {
  const [form, setForm] = useState<AddressFormData>(() =>
    initialAddress
      ? {
        type: initialAddress.type || "Home",
        name: initialAddress.name || "",
        phone: (initialAddress.phone || "").replace(/\D/g, "").slice(-10),
        addressLine1: initialAddress.addressLine1 || "",
        addressLine2: initialAddress.addressLine2 || "",
        city: initialAddress.city || "",
        state: initialAddress.state || "",
        pincode: initialAddress.pincode || "",
        country: initialAddress.country || "India",
      }
      : EMPTY_ADDRESS
  );
  const [citySuggestions, setCitySuggestions] = useState<any[]>([]);
  const [isLoadingCities, setIsLoadingCities] = useState(false);
  const [showCitySuggestions, setShowCitySuggestions] = useState(false);

  const handleCitySearch = async (term: string) => {
    const cleanTerm = term.trim();
    if (cleanTerm.length < 3) {
      setCitySuggestions([]);
      setShowCitySuggestions(false);
      return;
    }
    setIsLoadingCities(true);
    try {
      const countryTarget = form.country || "India";
      const res = await fetch(
        `https://webservice.astroved.com/Api/Panchang/PopulateCityBycountry/${encodeURIComponent(
          countryTarget
        )}/${encodeURIComponent(cleanTerm)}`
      );
      const data = await res.json();
      if (Array.isArray(data)) {
        setCitySuggestions(data);
        setShowCitySuggestions(data.length > 0);
      } else {
        setCitySuggestions([]);
        setShowCitySuggestions(false);
      }
    } catch {
      setCitySuggestions([]);
      setShowCitySuggestions(false);
    } finally {
      setIsLoadingCities(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 pt-5 pb-3 shrink-0">
          <h2 className="text-lg font-serif font-black text-gray-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#FDF3E7] text-stone-600 hover:bg-[#fae8d2] flex items-center justify-center transition cursor-pointer"
          >
            <span className="text-xs font-bold">✕</span>
          </button>
        </div>

        <div className="px-6 pb-4 space-y-3.5 overflow-y-auto flex-1">
          <div className="flex items-center gap-2 pt-1">
            {["Home", "Work", "Other"].map((labelType) => (
              <button
                key={labelType}
                type="button"
                onClick={() => setForm({ ...form, type: labelType })}
                className={`px-4 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${form.type === labelType
                  ? "bg-[#00B05F] text-white border-[#00B05F] shadow-xs"
                  : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                  }`}
              >
                {labelType}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-800 mb-1">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Recipient name"
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#00B05F]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-800 mb-1">
                Phone <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={form.phone}
                onChange={(e) => {
                  let digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                  if (digits.length > 0 && !/^[6-9]/.test(digits)) digits = "";
                  setForm({ ...form, phone: digits });
                }}
                placeholder="9876543210"
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#00B05F]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-800 mb-1">
              Address <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.addressLine1}
              onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
              placeholder="Flat / House no. / Building / Street"
              className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#00B05F]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-800 mb-1">
              Landmark <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={form.addressLine2}
              onChange={(e) => setForm({ ...form, addressLine2: e.target.value })}
              placeholder="Nearby landmark / area"
              className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#00B05F]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="relative">
              <label className="block text-xs font-bold text-gray-800 mb-1">
                City <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm({ ...form, city: val });
                  handleCitySearch(val);
                }}
                onFocus={() => {
                  if (citySuggestions.length > 0) setShowCitySuggestions(true);
                }}
                placeholder="Type city (min 3 chars)"
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#00B05F]"
              />
              {isLoadingCities && (
                <span className="absolute right-2.5 top-8 text-[10px] text-gray-400">...</span>
              )}
              {showCitySuggestions && citySuggestions.length > 0 && (
                <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-44 overflow-y-auto">
                  {citySuggestions.map((item: any, idx: number) => {
                    const cityName = item.CityName || item.City || item.city || item.cityName || item.name || "";
                    const stateKey = Object.keys(item || {}).find((k) => /state|region|province/i.test(k));
                    const stateName =
                      (stateKey ? String(item[stateKey] || "").trim() : "") ||
                      (cityName.toLowerCase().includes("chennai") ? "Tamil Nadu" : "");
                    const countryName = item.CountryName || item.Country || item.country || item.countryName || "India";
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          const resolvedState =
                            stateName ||
                            (cityName.toLowerCase() === "chennai" ? "Tamil Nadu" : form.state);
                          setForm({
                            ...form,
                            city: cityName,
                            state: resolvedState,
                            country: countryName || form.country,
                          });
                          setShowCitySuggestions(false);
                        }}
                        className="w-full text-left px-3 py-2 text-xs hover:bg-emerald-50 flex items-center justify-between gap-2 border-b border-gray-100 last:border-b-0 cursor-pointer"
                      >
                        <span className="font-bold text-gray-900">{cityName}</span>
                        <span className="text-[11px] text-gray-500 text-right">
                          {[stateName, countryName].filter(Boolean).join(", ")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-800 mb-1">
                State <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                disabled
                value={form.state}
                placeholder="Auto-selected from city"
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-gray-50 text-gray-600 text-xs cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-800 mb-1">Pincode</label>
              <input
                type="text"
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#00B05F]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-800 mb-1">Country</label>
              <input
                type="text"
                disabled
                value={form.country || "India"}
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-gray-50 text-gray-600 text-xs cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-gray-100 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(form)}
            className="px-5 py-2 rounded-full bg-[#00B05F] hover:bg-[#009952] disabled:opacity-60 text-white text-xs font-bold shadow-sm cursor-pointer"
          >
            {saving ? "Saving..." : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
