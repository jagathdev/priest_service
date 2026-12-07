"use client";

import React, { useState } from "react";
import { MapPin, Building, Phone, Edit2, Trash2, Plus, Check, Loader2, X } from "lucide-react";
import { useUser } from "@/contexts/UserContext";
import AddressModal from "@/components/common/AddressModal";

export interface Address {
  _id?: string;
  id?: string;
  type?: string;
  name?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  address?: string;
  landmark?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country?: string;
  isDefault?: boolean;
}

interface SavedAddressTabProps {
  loadingAddresses: boolean;
}

export default function SavedAddressTab({ loadingAddresses }: SavedAddressTabProps) {
  const { user, setUser } = useUser();
  const addresses: Address[] = user?.addresses || [];

  const [showAddressModal, setShowAddressModal] = useState(false);
  const [addressFormData, setAddressFormData] = useState({
    _id: "",
    type: "Home",
    fullName: "",
    phone: "",
    address: "",
    landmark: "",
    city: "",
    state: "",
    pincode: "",
    country: "India",
    isDefault: false,
  });
  const [addressErrors, setAddressErrors] = useState<Record<string, string>>({});
  const [citySuggestions, setCitySuggestions] = useState<Array<{ City: string; State?: string; StateorProvince?: string; Country: string }>>([]);
  const [isLoadingCities, setIsLoadingCities] = useState(false);
  const [showCitySuggestions, setShowCitySuggestions] = useState(false);

  const getUserAuthHeaders = (): Record<string, string> => {
    if (typeof window === "undefined") return {};
    const match = document.cookie.match(/(?:^|;\s*)(?:token|adminToken)=([^;]+)/);
    const cookieToken = match ? decodeURIComponent(match[1]) : null;
    const localToken = localStorage.getItem("token");
    const token = cookieToken || localToken;
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const handleCitySearch = async (term: string) => {
    const cleanTerm = term.trim();
    if (cleanTerm.length < 3) {
      setCitySuggestions([]);
      setShowCitySuggestions(false);
      return;
    }

    setIsLoadingCities(true);
    try {
      const countryTarget = addressFormData.country || "India";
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
    } catch (err) {
      console.error("Error fetching cities from AstroVed:", err);
      setCitySuggestions([]);
      setShowCitySuggestions(false);
    } finally {
      setIsLoadingCities(false);
    }
  };

  const validateAddressForm = () => {
    const errors: Record<string, string> = {};
    const trimmedName = addressFormData.fullName.trim();
    const cleanPhone = addressFormData.phone.replace(/\D/g, "");
    const trimmedAddress = addressFormData.address.trim();
    const trimmedCity = addressFormData.city.trim();
    const trimmedState = addressFormData.state.trim();
    const cleanPincode = addressFormData.pincode.replace(/\D/g, "");
    const trimmedCountry = addressFormData.country.trim();

    if (!trimmedName) {
      errors.fullName = "Full name is required";
    } else if (!/^[A-Za-z\s]+$/.test(trimmedName)) {
      errors.fullName = "Name must contain only letters";
    }

    if (!cleanPhone) {
      errors.phone = "Phone number is required";
    } else if (cleanPhone.length !== 10) {
      errors.phone = "Enter a valid 10-digit mobile number";
    } else if (!["6", "7", "8", "9"].includes(cleanPhone[0])) {
      errors.phone = "Mobile number must start with 6, 7, 8, or 9";
    }

    if (!trimmedAddress) {
      errors.address = "Address is required";
    }

    if (!trimmedCity) {
      errors.city = "City is required";
    } else if (!/^[A-Za-z\s]+$/.test(trimmedCity)) {
      errors.city = "City must contain only letters";
    }

    if (!trimmedState) {
      errors.state = "State is required";
    } else if (!/^[A-Za-z\s]+$/.test(trimmedState)) {
      errors.state = "State must contain only letters";
    }

    if (!cleanPincode) {
      errors.pincode = "Pincode is required";
    } else if (!/^\d{6}$/.test(cleanPincode)) {
      errors.pincode = "Enter a valid 6-digit pincode";
    }

    if (!trimmedCountry) {
      errors.country = "Country is required";
    } else if (!/^[A-Za-z\s]+$/.test(trimmedCountry)) {
      errors.country = "Country must contain only letters";
    }

    setAddressErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveAddress = async () => {
    if (!user) return;
    if (!validateAddressForm()) return;
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";

      const newAddress = {
        type: addressFormData.type,
        name: addressFormData.fullName.trim(),
        phone: addressFormData.phone.trim(),
        addressLine1: addressFormData.address.trim(),
        addressLine2: addressFormData.landmark.trim(),
        city: addressFormData.city.trim(),
        state: addressFormData.state.trim(),
        pincode: addressFormData.pincode.trim(),
        country: addressFormData.country.trim(),
        isDefault: addressFormData.isDefault,
      };

      let updatedAddresses = [...(user.addresses || [])];

      if (newAddress.isDefault) {
        updatedAddresses = updatedAddresses.map((a: Address) => ({ ...a, isDefault: false }));
      } else if (updatedAddresses.length === 0) {
        newAddress.isDefault = true;
      }

      if (addressFormData._id) {
        const index = updatedAddresses.findIndex((a: Address) => a._id === addressFormData._id);
        if (index > -1) {
          updatedAddresses[index] = { ...updatedAddresses[index], ...newAddress };
        }
      } else {
        updatedAddresses.push({ ...newAddress });
      }

      const payload = {
        userId: user.id || user._id,
        name: user.name || "",
        email: user.email || "",
        mobileNumber: user.mobileNumber || "",
        addresses: updatedAddresses,
      };

      const res = await fetch(`${baseUrl}/api/users/updateProfile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...getUserAuthHeaders(),
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        const updatedUser = { ...user, ...data.data };
        setUser(updatedUser);
        setShowAddressModal(false);
      } else {
        alert(data.message || "Failed to save address");
      }
    } catch (error) {
      console.error("Error saving address:", error);
      alert("Error saving address");
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (!user) return;
    if (!window.confirm("Are you sure to delete the address?")) return;

    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";

      const updatedAddresses = (user.addresses || []).filter(
        (a: Address) => a._id !== addressId && a.id !== addressId
      );

      if (updatedAddresses.length > 0 && !updatedAddresses.some((a: Address) => a.isDefault)) {
        updatedAddresses[0].isDefault = true;
      }

      const payload = {
        userId: user.id || user._id,
        name: user.name || "",
        email: user.email || "",
        mobileNumber: user.mobileNumber || "",
        addresses: updatedAddresses,
      };
      const res = await fetch(`${baseUrl}/api/users/updateProfile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...getUserAuthHeaders(),
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        const updatedUser = { ...user, ...data.data };
        setUser(updatedUser);
      } else {
        alert(data.message || "Failed to delete address");
      }
    } catch (error) {
      console.error("Error deleting address:", error);
      alert("Error deleting address");
    }
  };

  const openEditAddressModal = (addr: Address) => {
    setAddressErrors({});
    setShowCitySuggestions(false);
    setAddressFormData({
      _id: addr._id || addr.id || "",
      type: addr.type || "Home",
      fullName: addr.name || "",
      phone: addr.phone || "",
      address: addr.addressLine1 || addr.address || "",
      landmark: addr.addressLine2 || addr.landmark || "",
      city: addr.city || "",
      state: addr.state || "",
      pincode: addr.pincode || "",
      country: addr.country || "India",
      isDefault: addr.isDefault || false,
    });
    setShowAddressModal(true);
  };

  const openAddAddressModal = () => {
    setAddressErrors({});
    setShowCitySuggestions(false);
    setAddressFormData({
      _id: "",
      type: "Home",
      fullName: "",
      phone: "",
      address: "",
      landmark: "",
      city: "",
      state: "",
      pincode: "",
      country: "India",
      isDefault: false,
    });
    setShowAddressModal(true);
  };

  return (
    <div className="animate-fade-in w-full">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[10px] bg-danger text-white flex items-center justify-center shrink-0 shadow-sm">
            <MapPin className="w-5 h-5" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold font-serif text-[#333] flex items-center gap-1.5">
            <span>Saved Address</span>
            {loadingAddresses ? (
              <span className="inline-flex items-center text-sm text-gray-400 font-normal">
                <Loader2 className="animate-spin h-4 w-4 text-gray-500 inline mr-0.5" />
              </span>
            ) : (
              <span className="text-gray-500 font-medium text-lg">({addresses.length})</span>
            )}
          </h1>
        </div>
        {addresses.length > 0 && !loadingAddresses && (
          <button
            onClick={openAddAddressModal}
            className="bg-primary text-white text-xs sm:text-sm font-bold px-4 py-2 sm:px-5 sm:py-2.5 rounded-full flex items-center gap-1.5 hover:bg-[#008F4C] transition cursor-pointer"
          >
            <span>+</span> Add New Address
          </button>
        )}
      </div>

      {loadingAddresses ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={`addr-skel-${i}`} className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 animate-pulse">
              <div className="flex justify-between items-center">
                <div className="h-4 w-20 bg-stone-200 rounded" />
                <div className="h-4 w-12 bg-stone-100 rounded" />
              </div>
              <div className="h-4 w-40 bg-stone-200 rounded" />
              <div className="h-3 w-56 bg-stone-100 rounded" />
              <div className="h-3 w-32 bg-stone-100 rounded" />
            </div>
          ))}
        </div>
      ) : addresses.length === 0 ? (
        <div className="border border-dashed border-[#dca3a3] bg-[#fdfaf8] rounded-2xl p-10 flex flex-col items-center justify-center text-center">
          <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center shadow-sm mb-4">
            <MapPin className="w-6 h-6 text-danger" />
          </div>
          <h3 className="text-lg font-serif font-bold text-gray-800 mb-1">No saved addresses yet</h3>
          <p className="text-[13px] text-gray-500 font-medium mb-6">Add a delivery address to check out faster next time.</p>
          <button
            onClick={openAddAddressModal}
            className="bg-primary text-white text-[13px] font-bold px-6 py-2.5 rounded-full flex items-center gap-1.5 hover:bg-[#008F4C] transition cursor-pointer"
          >
            <span>+</span> Add New Address
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
            {addresses.map((addr: Address, idx: number) => (
              <div key={addr._id || addr.id || idx} className="bg-white border border-gray-150 rounded-2xl p-5 shadow-sm">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className="flex items-center gap-1.5 bg-[#fdf2f0] text-danger text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wide">
                    <Building className="w-3 h-3" />
                    {addr.type || "Home"}
                  </span>
                  {addr.isDefault && (
                    <span className="bg-[#F1F5F9] text-primary text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wide">
                      Default
                    </span>
                  )}
                </div>
                <h4 className="text-[15px] font-bold text-gray-900 mb-1">{addr.name}</h4>
                <div className="flex items-center gap-2 text-[12px] sm:text-[13px] text-gray-700 font-medium mb-2.5">
                  <Phone className="w-3.5 h-3.5 text-red-500 shrink-0" />
                  <span>{addr.phone}</span>
                </div>
                <div className="text-[12px] sm:text-[13px] text-gray-600 leading-relaxed mb-4 bg-stone-50/70 p-2.5 rounded-xl border border-stone-100 space-y-1">
                  <p className="font-medium text-stone-800">
                    {addr.addressLine1 || addr.address || "Address"}
                    {addr.addressLine2 ? `, ${addr.addressLine2}` : ""}
                  </p>
                  {addr.landmark && (
                    <p className="text-[11px] text-stone-500">
                      <span className="font-semibold text-stone-600">Landmark:</span> {addr.landmark}
                    </p>
                  )}
                  <p className="text-stone-700 font-medium">
                    {[addr.city, addr.state].filter(Boolean).join(", ")}
                    {addr.pincode ? ` - ${addr.pincode}` : ""}
                    {addr.country ? ` (${addr.country})` : ""}
                  </p>
                </div>
                <hr className="border-gray-150 mb-4" />
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => openEditAddressModal(addr)}
                    className="flex items-center gap-1.5 px-4 py-1.5 border border-gray-200 rounded-full text-[12px] font-bold text-gray-700 hover:bg-gray-50 transition cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteAddress((addr._id || addr.id) as string)}
                    className="flex items-center gap-1.5 px-4 py-1.5 border border-gray-200 rounded-full text-[12px] font-bold text-gray-700 hover:bg-gray-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}

            <div
              onClick={openAddAddressModal}
              className="border border-dashed border-[#a3e3c6] bg-[#e8fbf1] rounded-2xl p-5 flex flex-col items-center justify-center cursor-pointer hover:bg-[#d8f5e6] transition text-center min-h-[220px]"
            >
              <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm mb-3 text-primary">
                <Plus className="w-5 h-5" />
              </div>
              <span className="text-primary text-[14px] font-bold">Add a New Address</span>
            </div>
          </div>

          <div className="bg-[#F1F5F9] text-primary text-[12px] font-bold px-4 py-3 rounded-xl flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" strokeWidth={3} />
            Your saved addresses are protected and securely stored.
          </div>
        </>
      )}

      <AddressModal
        key={showAddressModal ? (addressFormData._id || "new") : "closed"}
        isOpen={showAddressModal}
        onClose={() => setShowAddressModal(false)}
        initialAddress={addressFormData}
        title={addressFormData._id ? 'Edit Address' : 'Add New Address'}
        submitLabel={addressFormData._id ? 'Save Changes' : 'Add Address'}
        saving={false}
        onSave={async (data) => {
          setAddressFormData((prev: any) => ({ ...prev, ...data }));
          await handleSaveAddress();
        }}
      />
    </div>
  );
}
