"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Image from "next/image";
import { getYouTubeEmbedUrl, isYouTubeUrl } from "@/lib/videoUtils";
import {
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
  EyeIcon,
  Bars3Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  CheckIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
  ArrowUpTrayIcon,
  LinkIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  VideoCameraIcon,
} from "@heroicons/react/24/outline";
import CustomAdminDateTimePicker from "./common/CustomAdminDateTimePicker";
import { CommonPagination } from "./common";

export const getAdminBaseApiUrl = (): string => {
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8564";
    }
  }
  return process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";
};

function getSectionIcon(section: string): string {
  switch (section) {
    case "Basic & Header Info":
      return "⚡";
    case "Media & Banners":
      return "🖼️";
    case "Trust & Assurances":
    case "Trust & Highlights":
    case "Trust Badges":
      return "🛡️";
    case "Schedule & Muhurat":
      return "⏳";
    case "Temple & Location":
      return "🛕";
    case "Packages & Pricing":
      return "₹";
    case "About & Sacred Details":
      return "📖";
    case "Vedic Filters":
      return "🕉️";
    case "FAQs & Layout":
      return "❓";
    default:
      return "📝";
  }
}

interface SectionTheme {
  gradient: string;
  iconBg: string;
  badgeBg: string;
  badgeText: string;
  borderColor: string;
  hoverBorder: string;
  cardBg: string;
  pillHover: string;
}

const UNIFIED_SECTION_THEME: SectionTheme = {
  gradient: "from-primary via-[#6c5ce7] to-[#5657e8]",
  iconBg: "bg-gradient-to-br from-primary to-[#5657e8] shadow-md shadow-primary/25",
  badgeBg: "bg-primary/10",
  badgeText: "text-primary",
  borderColor: "border-slate-200/90",
  hoverBorder: "hover:border-primary/40",
  cardBg: "bg-white",
  pillHover: "hover:border-primary hover:bg-primary/5 hover:text-primary",
};

function getSectionTheme(_section?: string): SectionTheme {
  return UNIFIED_SECTION_THEME;
}

interface SubField {
  name: string;
  label: string;
  type: "text" | "textarea" | "url" | "number" | "select" | "checkbox";
  placeholder?: string;
  options?: string[];
}

interface Field {
  name: string;
  label: string;
  type:
  | "text"
  | "textarea"
  | "url"
  | "video"
  | "number"
  | "date"
  | "date-ddmmyyyy"
  | "datetime-local"
  | "checkbox"
  | "json"
  | "array-string"
  | "array-object"
  | "reference-array"
  | "section-order"
  | "select";
  required?: boolean;
  placeholder?: string;
  options?: string[];
  objectSchema?: SubField[];
  referenceEndpoint?: string;
  referenceLabelField?: string;
  section?: string;
}

interface ContentManagerProps {
  type: string;
  title: string;
  fields: Field[];
  searchFields?: string[];
  filterGroups?: {
    label: string;
    options: { value: string; keywords?: string[] }[];
  }[];
  /** Build Location filter options from saved puja rows (new locations appear automatically) */
  dynamicPujaLocationFromItems?: boolean;
  /** Review-only mode: hide Add/Edit, show Approve/Unapprove */
  reviewMode?: boolean;
  hideAddButton?: boolean;
}

/** Stable empty default — avoid new [] each render (breaks useMemo + causes setState loops). */
const EMPTY_FILTER_GROUPS: NonNullable<ContentManagerProps["filterGroups"]> = [];

function filtersRecordEqual(a: Record<string, string>, b: Record<string, string>): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => a[k] === b[k]);
}

const PAGE_SIZE = 10;

export default function ContentManager({
  type,
  title,
  fields,
  searchFields = [],
  filterGroups = EMPTY_FILTER_GROUPS,
  // dynamicPujaLocationFromItems = false,
  reviewMode = false,
  hideAddButton = false,
}: ContentManagerProps) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<any>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [referenceData, setReferenceData] = useState<Record<string, any[]>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>({});
  const [draggedItemIndex, setDraggedItemIndex] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [viewingReview, setViewingReview] = useState<any | null>(null);
  const [currencyRates] = useState<{ usd: number; myr: number } | null>(null);

  const [customOptionsState, setCustomOptionsState] = useState<Record<string, string[]>>({});
  const [excludedOptionsState, setExcludedOptionsState] = useState<Record<string, string[]>>({});
  const [addingCustomField, setAddingCustomField] = useState<string | null>(null);
  const [customInputText, setCustomInputText] = useState("");
  const [openSelectDropdown, setOpenSelectDropdown] = useState<string | null>(null);
  const [dropdownSearchQuery, setDropdownSearchQuery] = useState<Record<string, string>>({});
  const [urlInputMode, setUrlInputMode] = useState<Record<string, "link" | "upload">>({});
  const [uploadingFields, setUploadingFields] = useState<Record<string, boolean>>({});
  const [uploadErrors, setUploadErrors] = useState<Record<string, string | null>>({});

  const [replaceConflict, setReplaceConflict] = useState<{
    file: File;
    key: string;
    label: string;
    filename: string;
    onSuccess: (url: string) => void;
  } | null>(null);

  // Toast feedback state
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const uploadImageFile = async (
    file: File,
    key: string,
    label: string,
    options?: { overwrite?: boolean; isVideo?: boolean; onSuccess?: (url: string) => void }
  ): Promise<string | null> => {
    if (!file) return null;

    const isVideo = Boolean(options?.isVideo || file.type.startsWith("video/") || key.toLowerCase().includes("video"));
    const MAX_FILE_SIZE = isVideo ? 20 * 1024 * 1024 : 3 * 1024 * 1024; // 20MB for video, 3MB for image
    if (file.size > MAX_FILE_SIZE) {
      const limitMsg = isVideo
        ? "Max 20 MB video only allowed to upload. Please choose a video smaller than 20 MB."
        : "Max 3 MB image only allowed to upload. Please choose an image smaller than 3 MB.";
      setUploadErrors((prev) => ({
        ...prev,
        [key]: limitMsg,
      }));
      return null;
    }

    // 1. Get concise item initials (e.g., "Ganapati Homam" -> "gh", "Durga Puja" -> "dp", or first 3-4 chars)
    const words = (formData.title || formData.name || "item")
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    const initials = words.length > 1
      ? words.map((w: string) => w[0]).join("").slice(0, 5)
      : (formData.title || formData.name || "img").trim().toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 4) || "img";

    // 2. Map field/purpose label to short purpose keyword
    let purpose = label.toLowerCase();
    if (purpose.includes("banner") || purpose.includes("imageurl")) {
      purpose = "banner";
    } else if (purpose.includes("gallery")) {
      purpose = "gallery";
    } else if (purpose.includes("thumbnail") || purpose.includes("thumb")) {
      purpose = "thumb";
    } else if (purpose.includes("offering")) {
      purpose = "offering";
    } else {
      purpose = label
        .replace(/([A-Z])/g, "-$1")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 10);
    }

    const cleanBaseName = `${initials}-${purpose}`;

    const uploadFormData = new FormData();
    uploadFormData.append("image", file);
    uploadFormData.append("customName", cleanBaseName);
    if (options?.overwrite) {
      uploadFormData.append("overwrite", "true");
    }

    setUploadingFields((prev) => ({ ...prev, [key]: true }));
    setUploadErrors((prev) => ({ ...prev, [key]: null }));

    try {
      let expressBase = getAdminBaseApiUrl();
      if (!expressBase.endsWith("/api")) {
        expressBase += "/api";
      }

      const uploadUrl = options?.overwrite
        ? `${expressBase}/upload?overwrite=true`
        : `${expressBase}/upload`;

      const res = await fetch(uploadUrl, {
        method: "POST",
        headers: {
          ...getAdminAuthHeaders(),
        },
        body: uploadFormData,
      });

      const data = await res.json().catch(() => ({}));

      // If file already exists and overwrite was not set, prompt replacement modal
      if (res.status === 409 && data.code === "FILE_ALREADY_EXISTS") {
        setReplaceConflict({
          file,
          key,
          label,
          filename: data.filename || `${cleanBaseName}.${file.name.split(".").pop()}`,
          onSuccess: options?.onSuccess || (() => { }),
        });
        return null;
      }

      if (res.ok && data.url) {
        // Ensure absolute URL with host is saved so Vercel does not load locally
        let savedUrl = data.url;
        if (savedUrl.startsWith("/")) {
          const apiBase = getAdminBaseApiUrl();
          savedUrl = `${apiBase}${savedUrl}`;
        }
        if (options?.onSuccess) {
          options.onSuccess(savedUrl);
        }
        return savedUrl;
      } else {
        const errorMsg =
          res.status === 413 || data.code === "LIMIT_FILE_SIZE"
            ? "Max 3 MB image only allowed to upload. Please upload an image under 3 MB."
            : data.message || `Upload failed with status ${res.status}`;
        setUploadErrors((prev) => ({
          ...prev,
          [key]: errorMsg,
        }));
        return null;
      }
    } catch (err: any) {
      console.error("Upload error:", err);
      setUploadErrors((prev) => ({
        ...prev,
        [key]: err.message || "Failed to upload image to server.",
      }));
      return null;
    } finally {
      setUploadingFields((prev) => ({ ...prev, [key]: false }));
    }
  };

  const deleteImageFile = async (url: string) => {
    if (!url) return;
    const filename = url.split("/").pop();
    if (filename && !url.startsWith("data:")) {
      try {
        let expressBase = getAdminBaseApiUrl();
        if (!expressBase.endsWith("/api")) {
          expressBase += "/api";
        }

        await fetch(`${expressBase}/upload/${encodeURIComponent(filename)}`, {
          method: "DELETE",
          headers: {
            ...getAdminAuthHeaders(),
          },
        }).catch(() => { });
      } catch (e) {
        console.error("Failed to delete physical file:", e);
      }
    }
  };

  // Close custom select dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest("[data-custom-select]")) {
        setOpenSelectDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const effectiveFilterGroups = useMemo(() => {
    // If not puja or homa, return default filterGroups
    if (type !== "puja" && type !== "homa") {
      return filterGroups;
    }

    const fieldMapping: Record<string, string> = {
      Deity: "deity",
      Tithis: "tithis",
      Dosha: "dosha",
      Benefits: "benefit",
      Benefit: "benefit",
      Location: "filterLocation",
    };

    return filterGroups.map((group) => {
      const fieldName = fieldMapping[group.label];
      // Collect values from items
      const map = new Map<string, { value: string; keywords?: string[] }>();

      // First add static default options (except 'All')
      group.options.forEach((opt) => {
        if (opt.value && opt.value !== "All") {
          map.set(opt.value.trim().toLowerCase(), opt);
        }
      });

      // Next add custom entered options in memory
      if (fieldName && customOptionsState[fieldName]) {
        customOptionsState[fieldName].forEach((customVal) => {
          const trimmed = customVal.trim();
          if (trimmed) {
            const lower = trimmed.toLowerCase();
            if (!map.has(lower)) {
              map.set(lower, { value: trimmed, keywords: [lower] });
            }
          }
        });
      }

      // Next aggregate values from saved items
      if (group.label === "Location") {
        items.forEach((item) => {
          const parts = [
            item.filterLocation,
            item.location,
            item.templeLocation,
            item.templeVenue,
            item.details && typeof item.details === "object" && item.details !== null
              ? (item.details as { templeLocation?: string }).templeLocation
              : undefined,
          ].filter(Boolean) as string[];

          parts.forEach((s) => {
            const trimmed = s.trim();
            if (trimmed) {
              const lower = trimmed.toLowerCase();
              if (!map.has(lower)) {
                map.set(lower, { value: trimmed, keywords: [lower] });
              }
            }
            trimmed.split(/[,|;]/).forEach((chunk) => {
              const t = chunk.trim();
              if (t) {
                const lower = t.toLowerCase();
                if (!map.has(lower)) {
                  map.set(lower, { value: t, keywords: [lower] });
                }
              }
            });
          });
        });
      } else if (fieldName) {
        items.forEach((item) => {
          const val = item[fieldName];
          if (typeof val === "string" && val.trim()) {
            const trimmed = val.trim();
            const lower = trimmed.toLowerCase();
            if (!map.has(lower)) {
              map.set(lower, { value: trimmed, keywords: [lower] });
            }
          }
        });
      }

      const excludedList = fieldName ? (excludedOptionsState[fieldName] || []) : [];
      const excludedLower = new Set(excludedList.map((x) => x.toLowerCase()));

      const sortedOptions = Array.from(map.values())
        .filter((opt) => !excludedLower.has(opt.value.trim().toLowerCase()))
        .sort((a, b) => a.value.localeCompare(b.value));
      return {
        ...group,
        options: [{ value: "All" }, ...sortedOptions],
      };
    });
  }, [type, items, filterGroups, customOptionsState, excludedOptionsState]);

  useEffect(() => {
    setActiveFilters((prev) => {
      const next: Record<string, string> = {};
      effectiveFilterGroups.forEach((g) => {
        const previous = prev[g.label];
        const optionValues = new Set(g.options.map((o) => o.value));
        next[g.label] =
          previous !== undefined && optionValues.has(previous) ? previous : "All";
      });
      // Avoid infinite loops: new `{}` is never referentially equal; bail out if values unchanged.
      if (filtersRecordEqual(prev, next)) return prev;
      return next;
    });
  }, [effectiveFilterGroups]);

  const getAdminAuthHeaders = useCallback((): Record<string, string> => {
    if (typeof window === "undefined") return {};
    const adminCookieMatch = document.cookie.match(/(?:^|;\s*)adminToken=([^;]+)/);
    const adminCookieToken = adminCookieMatch ? decodeURIComponent(adminCookieMatch[1]) : null;

    const userCookieMatch = document.cookie.match(/(?:^|;\s*)token=([^;]+)/);
    const userCookieToken = userCookieMatch ? decodeURIComponent(userCookieMatch[1]) : null;
    const userLocalToken = localStorage.getItem("token");

    const token = adminCookieToken || userCookieToken || userLocalToken;
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, []);

  const getEndpoint = useCallback((itemType: string, id?: string | null): string => {
    let expressBase = getAdminBaseApiUrl();
    if (!expressBase.endsWith('/api')) {
      expressBase += '/api';
    }
    if (itemType === "puja") {
      return id ? `${expressBase}/pujas/${id}` : `${expressBase}/pujas`;
    }
    if (itemType === "homa") {
      return id ? `${expressBase}/homas/${id}` : `${expressBase}/homas`;
    }
    if (itemType === "hero-banner" || itemType === "home-banner" || itemType === "heroBanner") {
      return id ? `${expressBase}/hero-banners/${id}` : `${expressBase}/hero-banners?all=true`;
    }
    return id ? `/api/admin/content?type=${itemType}&id=${id}` : `/api/admin/content?type=${itemType}`;
  }, []);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = getEndpoint(type);
      const res = await fetch(endpoint, {
        headers: {
          ...getAdminAuthHeaders(),
        },
        credentials: "include",
      });
      if (!res.ok) {
        console.error(`Failed to fetch items for ${type}: HTTP ${res.status}`);
        return;
      }
      const text = await res.text();
      if (!text) return;
      const data = JSON.parse(text);
      const list = Array.isArray(data) ? data : (data && Array.isArray(data.data) ? data.data : []);
      if (Array.isArray(list)) {
        setItems(list);
      }
    } catch (error) {
      console.error("Failed to fetch items:", error);
    } finally {
      setLoading(false);
    }
  }, [type, getEndpoint, getAdminAuthHeaders]);

  useEffect(() => {
    fetchItems();

    // Fetch any reference data
    fields.forEach(async (f) => {
      if (f.type === "reference-array" && f.referenceEndpoint) {
        try {
          const res = await fetch(f.referenceEndpoint);
          if (!res.ok) return;
          const text = await res.text();
          if (!text) return;
          const data = JSON.parse(text);
          const list = Array.isArray(data) ? data : (data && Array.isArray(data.data) ? data.data : []);
          if (Array.isArray(list)) {
            setReferenceData((prev) => ({ ...prev, [f.name]: list }));
          }
        } catch (error) {
          console.error(`Failed to fetch reference data for ${f.name}:`, error);
        }
      }
    });
  }, [fetchItems, fields]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const target = e.target as HTMLInputElement;
    const name = target.name;
    const value = target.type === "checkbox" ? target.checked : target.value;
    setFormData((prev: any) => {
      const next = { ...prev, [name]: value };

      // Auto-calculate currencies
      if (currencyRates && name.endsWith("INR")) {
        const baseName = name.replace(/INR$/, "");
        const valNum = Number(value);
        if (!isNaN(valNum) && valNum > 0) {
          const usdField = baseName + "USD";
          const myrField = baseName + "MYR";

          if (fields.some(f => f.name === usdField)) {
            next[usdField] = (valNum * currencyRates.usd).toFixed(2);
          }
          if (fields.some(f => f.name === myrField)) {
            next[myrField] = (valNum * currencyRates.myr).toFixed(2);
          }
        }
      }

      return next;
    });
  };

  const handleArrayChange = (fieldName: string, index: number, value: any, subField?: string) => {
    setFormData((prev: any) => {
      const arr = Array.isArray(prev[fieldName]) ? [...prev[fieldName]] : [];
      if (subField) {
        const itemObj = { ...arr[index], [subField]: value };

        // Auto-calculate for array objects (e.g. packages)
        if (fieldName === "packages" && subField === "name") {
          const lowerName = String(value || "").toLowerCase();
          if (lowerName.includes("family")) {
            itemObj.imageUrl = "/images/package_family.png";
            itemObj.devoteeCount = "4 Devotees";
            itemObj.devotees = 4;
          } else if (lowerName.includes("couple") || lowerName.includes("partner")) {
            itemObj.imageUrl = "/images/package_couple.webp";
            itemObj.devoteeCount = "2 Devotees";
            itemObj.devotees = 2;
          } else if (lowerName.includes("individual")) {
            itemObj.imageUrl = "/images/package_individual.webp";
            itemObj.devoteeCount = "1 Devotee";
            itemObj.devotees = 1;
          }
        }

        if (currencyRates && subField.endsWith("INR")) {
          const baseName = subField.replace(/INR$/, "");
          const valNum = Number(value);
          if (!isNaN(valNum) && valNum > 0) {
            itemObj[baseName + "USD"] = (valNum * currencyRates.usd).toFixed(2);
            itemObj[baseName + "MYR"] = (valNum * currencyRates.myr).toFixed(2);
          }
        }

        arr[index] = itemObj;
      } else {
        arr[index] = value;
      }
      return { ...prev, [fieldName]: arr };
    });
  };

  const addArrayItem = (fieldName: string, type: "array-string" | "array-object") => {
    setFormData((prev: any) => {
      const arr = Array.isArray(prev[fieldName]) ? [...prev[fieldName]] : [];
      if (type === "array-string") {
        arr.push("");
      } else {
        const newItem: any = {};
        if (fieldName === "whenToDo") {
          const defaultItems = [
            { title: "Obstacles & Negative Influences", description: "Efforts blocked, and a feeling that something is holding you back." },
            { title: "Stress & Anxiety", description: "A restless mind, constant worry and little peace." },
            { title: "Delayed Plans", description: "Important decisions and goals that keep getting postponed." },
            { title: "Tension at Home", description: "Worry about the health, harmony and peace of your family." },
          ];
          const idx = arr.length;
          const def = defaultItems[idx] || { title: `Sign / Occasion ${idx + 1}`, description: "" };
          newItem.title = def.title;
          newItem.description = def.description;
        } else if (fieldName === "howToBook") {
          const defaultSteps = [
            { stepNumber: 1, title: "Choose", description: "Pick your package and preferred date, such as a birthday." },
            { stepNumber: 2, title: "Book", description: "Pay securely online and share your name, nakshatra and gotra." },
            { stepNumber: 3, title: "We perform", description: "Our priests perform the homa with your sankalpam at the temple." },
            { stepNumber: 4, title: "You receive", description: "Photos and video of the homa on WhatsApp, with prasad and sacred ash by courier." },
          ];
          const idx = arr.length;
          const def = defaultSteps[idx] || { stepNumber: idx + 1, title: `Step ${idx + 1}`, description: "" };
          newItem.stepNumber = def.stepNumber;
          newItem.title = def.title;
          newItem.description = def.description;
        } else if (fieldName === "packages") {
          const idx = arr.length;
          if (idx === 0) {
            newItem.name = "Individual Homa";
            newItem.imageUrl = "/images/package_individual.webp";
            newItem.devoteeCount = "1 Devotee";
          } else if (idx === 1) {
            newItem.name = "Couple Homa";
            newItem.imageUrl = "/images/package_couple.webp";
            newItem.devoteeCount = "2 Devotees";
          } else if (idx === 2) {
            newItem.name = "Family Homa";
            newItem.imageUrl = "/images/package_family.png";
            newItem.devoteeCount = "4 Devotees";
          }
        }
        arr.push(newItem);
      }
      return { ...prev, [fieldName]: arr };
    });
  };

  const removeArrayItem = (fieldName: string, index: number, itemLabel = "item") => {
    if (!window.confirm(`Are you sure you want to delete this ${itemLabel}?`)) return;
    setFormData((prev: any) => {
      const arr = Array.isArray(prev[fieldName]) ? [...prev[fieldName]] : [];
      arr.splice(index, 1);
      return { ...prev, [fieldName]: arr };
    });
  };

  const resetForm = () => {
    setFormData({});
    setFormError(null);
    setEditingId(null);
    setIsAdding(false);
  };

  const handleOpenAdd = () => {
    if (isAdding) {
      resetForm();
      return;
    }

    const initialDraft: Record<string, unknown> = {};
    if (fields.some((f) => f.name === "trustBadges")) {
      initialDraft.trustBadges = [
        type === "homa" ? "Homa Video Delivered Within 48 hours" : "Puja Video Delivered Within 48 hours",
        "Verified & Experienced Pandits",
        type === "homa" ? "Homa Performed in Sacred Temples" : "Puja Performed in Sacred Temples",
        "100% Authentic Vedic Rituals",
      ];
    }
    setFormData(initialDraft);
    setFormError(null);
    setEditingId(null);
    setIsAdding(true);
  };

  const handleEdit = (item: Record<string, any>) => {
    const draft: Record<string, unknown> = {};

    fields.forEach((field) => {
      let raw = item[field.name];
      if (field.name === "ctaText" && item.cta && typeof item.cta === "object") {
        raw = item.cta.text;
      } else if (field.name === "ctaUrl" && item.cta && typeof item.cta === "object") {
        raw = item.cta.url;
      } else if (field.name === "isActive" && item.isActive !== undefined) {
        raw = String(item.isActive);
      }

      if (field.type === "json") {
        draft[field.name] = raw === undefined || raw === null ? "" : JSON.stringify(raw, null, 2);
        return;
      }
      if (field.type === "array-string" || field.type === "array-object" || field.type === "reference-array" || field.type === "section-order") {
        if (field.name === "trustBadges" && (!Array.isArray(raw) || raw.length === 0)) {
          draft[field.name] = [
            type === "homa" ? "Homa Video Delivered Within 48 hours" : "Puja Video Delivered Within 48 hours",
            "Verified & Experienced Pandits",
            type === "homa" ? "Homa Performed in Sacred Temples" : "Puja Performed in Sacred Temples",
            "100% Authentic Vedic Rituals",
          ];
          return;
        }
        draft[field.name] = Array.isArray(raw) && raw.length > 0 ? raw : (field.type === "section-order" ? field.options || [] : []);
        return;
      }

      draft[field.name] = raw ?? "";
    });

    setFormData(draft);
    setFormError(null);
    setEditingId(String(item._id));
    setIsAdding(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const payload: Record<string, unknown> = { ...formData };
    for (const field of fields) {
      const rawValue = formData[field.name];

      if (field.type === "number") {
        if (rawValue === "" || rawValue === undefined || rawValue === null) {
          continue;
        }

        const numericValue = Number(rawValue);
        if (Number.isNaN(numericValue)) {
          setFormError(`${field.label} must be a valid number.`);
          return;
        }

        payload[field.name] = numericValue;
      }

      if (field.type === "json") {
        if (typeof rawValue !== "string" || rawValue.trim() === "") {
          payload[field.name] = field.required ? {} : undefined;
          continue;
        }

        try {
          payload[field.name] = JSON.parse(rawValue);
        } catch {
          setFormError(`${field.label} must be valid JSON.`);
          return;
        }
      }

      if (field.type === "array-string") {
        payload[field.name] = (formData[field.name] || []).filter((v: string) => typeof v === "string" && v.trim().length > 0);
        continue;
      }

      if (field.type === "array-object") {
        payload[field.name] = (formData[field.name] || []).filter((v: any) =>
          v && typeof v === "object" && Object.values(v).some(val => val !== "" && val !== null && val !== undefined)
        );
        continue;
      }

      if (field.type === "reference-array") {
        payload[field.name] = Array.isArray(formData[field.name]) ? formData[field.name] : [];
        continue;
      }

      if (field.type === "section-order") {
        payload[field.name] = formData[field.name] || field.options || [];
        continue;
      }
    }

    if (type === "puja" && !payload.status) {
      payload.status = "active";
    }

    if (type === "hero-banner" || type === "home-banner" || type === "heroBanner") {
      payload.cta = {
        text: String(formData.ctaText || "Book Puja Now").trim(),
        url: String(formData.ctaUrl || "/puja").trim(),
      };
      if (formData.isActive !== undefined) {
        payload.isActive = String(formData.isActive) !== "false";
      }
    }

    setSubmitting(true);
    try {
      let expressBase = getAdminBaseApiUrl();
      if (!expressBase.endsWith('/api')) {
        expressBase += '/api';
      }
      const endpoint = editingId
        ? getEndpoint(type, editingId)
        : (type === "hero-banner" || type === "home-banner" || type === "heroBanner"
          ? `${expressBase}/hero-banners`
          : getEndpoint(type));

      const res = await fetch(endpoint, {
        method: editingId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAdminAuthHeaders(),
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const itemNoun = title ? title.replace(/s$/, "") : "Item";
        const successMessage = editingId
          ? `${itemNoun} updated successfully!`
          : `${itemNoun} created successfully!`;
        showToast(successMessage, "success");
        resetForm();
        fetchItems();
      } else {
        const errorData = await res.json().catch(() => ({}));
        const msg = errorData.message || errorData.error || `Failed to save (Status ${res.status})`;
        setFormError(msg);
        showToast(msg, "error");
      }
    } catch (error: any) {
      console.error("Failed to save item:", error);
      const msg = error?.message || "Failed to save item.";
      setFormError(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this item?")) return;

    try {
      const endpoint = getEndpoint(type, id);
      const res = await fetch(endpoint, {
        method: "DELETE",
        headers: {
          ...getAdminAuthHeaders(),
        },
        credentials: "include",
      });
      if (res.ok) {
        const itemNoun = title ? title.replace(/s$/, "") : "Item";
        showToast(`${itemNoun} deleted successfully!`, "success");
        fetchItems();
      } else {
        const errorData = await res.json().catch(() => ({}));
        const msg = errorData.message || `Failed to delete (Status ${res.status})`;
        showToast(msg, "error");
      }
    } catch (error: any) {
      console.error("Failed to delete item:", error);
      showToast(error?.message || "Failed to delete item.", "error");
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const query = searchQuery.trim().toLowerCase();
      if (query) {
        const haystack = searchFields
          .map((field) => String(item[field] ?? ""))
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      for (const group of effectiveFilterGroups) {
        const selected = activeFilters[group.label];
        if (!selected || selected === "All") continue;
        const option = group.options.find((opt) => opt.value === selected);
        if (!option) continue;

        const fieldMapping: Record<string, string> = {
          Deity: "deity",
          Tithis: "tithis",
          Dosha: "dosha",
          Benefits: "benefit",
          Location: "filterLocation",
        };
        const fieldName = fieldMapping[group.label];
        const savedValue = fieldName ? item[fieldName] : undefined;

        let matches = false;
        if (typeof savedValue === "string" && savedValue.trim()) {
          matches = savedValue.trim().toLowerCase() === selected.toLowerCase();
        } else {
          const textToMatch = [
            ...searchFields.map((field) => String(item[field] ?? "")),
            JSON.stringify(item),
          ]
            .join(" ")
            .toLowerCase();

          const keywords =
            "keywords" in option && Array.isArray(option.keywords) && option.keywords.length > 0
              ? option.keywords
              : [option.value.toLowerCase()];
          matches = keywords.some((kw) => textToMatch.includes(kw.toLowerCase()));
        }

        if (!matches) return false;
      }

      return true;
    });
  }, [items, searchQuery, searchFields, effectiveFilterGroups, activeFilters]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const pagedItems = filteredItems.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Reset to page 1 whenever filters/search change
  const prevFilterKey = useMemo(() => searchQuery + JSON.stringify(activeFilters), [searchQuery, activeFilters]);
  useEffect(() => { setCurrentPage(1); }, [prevFilterKey]);

  const sectionGroups = useMemo(() => {
    const groups: { name: string; fields: Field[] }[] = [];
    const map = new Map<string, Field[]>();

    fields.forEach((field) => {
      const secName = field.section || "General Information";
      if (!map.has(secName)) {
        map.set(secName, []);
        groups.push({ name: secName, fields: map.get(secName)! });
      }
      map.get(secName)!.push(field);
    });

    return groups;
  }, [fields]);

  const navScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScrollability = useCallback(() => {
    const el = navScrollRef.current;
    if (!el) return;
    const hasOverflow = el.scrollWidth > el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 10);
    setCanScrollRight(hasOverflow && el.scrollLeft + el.clientWidth < el.scrollWidth - 10);
  }, []);

  useEffect(() => {
    if (!isAdding) return;
    const t1 = setTimeout(checkScrollability, 100);
    const t2 = setTimeout(checkScrollability, 400);
    window.addEventListener("resize", checkScrollability);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("resize", checkScrollability);
    };
  }, [isAdding, checkScrollability, sectionGroups]);

  const scrollNav = (direction: "left" | "right") => {
    const el = navScrollRef.current;
    if (!el) return;
    const distance = 260;
    el.scrollBy({ left: direction === "left" ? -distance : distance, behavior: "smooth" });
    setTimeout(checkScrollability, 300);
  };

  const renderField = (field: Field) => {
    const isPrice =
      field.type === "number" ||
      field.name.toLowerCase().includes("price") ||
      field.name.toLowerCase().includes("inr");

    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor={field.name} className="block text-xs font-bold uppercase tracking-wider text-slate-700">
            {field.label} {field.required && <span className="text-red-500 font-bold">*</span>}
          </label>
          {field.type === "url" && formData[field.name] && (
            <a
              href={String(formData[field.name])}
              target="_blank"
              rel="noreferrer"
              className="text-[11px] text-primary hover:underline font-bold inline-flex items-center gap-1"
            >
              View link ↗
            </a>
          )}
        </div>

        {field.type === "date-ddmmyyyy" || field.type === "date" ? (
          <div>
            <CustomAdminDateTimePicker
              mode="date"
              id={field.name}
              name={field.name}
              required={field.required}
              placeholder={field.placeholder || "Select Date"}
              value={formData[field.name] || ""}
              onChange={(newVal) => {
                setFormData((prev: Record<string, unknown>) => ({
                  ...prev,
                  [field.name]: newVal,
                }));
              }}
            />
          </div>
        ) : field.type === "datetime-local" ? (
          <div>
            <CustomAdminDateTimePicker
              mode="datetime"
              id={field.name}
              name={field.name}
              required={field.required}
              placeholder={field.placeholder || "Select Date & Time"}
              value={formData[field.name] || ""}
              onChange={(newVal) => {
                setFormData((prev: Record<string, unknown>) => ({
                  ...prev,
                  [field.name]: newVal,
                }));
              }}
            />
          </div>
        ) : field.type === "reference-array" ? (
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {referenceData[field.name]?.map((item: any) => {
                const isChecked = (formData[field.name] || []).includes(String(item._id));
                return (
                  <label
                    key={item._id}
                    className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-sm cursor-pointer transition-all ${isChecked
                      ? "border-primary bg-gradient-to-r from-primary/10 via-indigo-50/60 to-white text-primary font-bold shadow-xs"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300"
                      }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormData((prev: any) => {
                          const arr = prev[field.name] || [];
                          if (checked) {
                            return { ...prev, [field.name]: [...arr, String(item._id)] };
                          }
                          return { ...prev, [field.name]: arr.filter((id: string) => id !== String(item._id)) };
                        });
                      }}
                      className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary accent-primary"
                    />
                    <span className="truncate">{item[field.referenceLabelField || "name"] || item.title}</span>
                  </label>
                );
              })}
              {!referenceData[field.name] && <div className="text-sm text-slate-400 py-2">Loading options...</div>}
              {referenceData[field.name]?.length === 0 && <div className="text-sm text-slate-400 py-2">No items available.</div>}
            </div>
          </div>
        ) : field.type === "section-order" ? (
          <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
            <p className="text-xs text-slate-500 mb-2">Drag and drop the cards below to change the live page section sequence:</p>
            {(Array.isArray(formData[field.name]) && formData[field.name].length > 0 ? formData[field.name] : field.options || []).map((item: string, idx: number) => (
              <div
                key={item}
                draggable
                onDragStart={() => setDraggedItemIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedItemIndex === null || draggedItemIndex === idx) return;
                  const currentOrder = Array.isArray(formData[field.name]) && formData[field.name].length > 0 ? formData[field.name] : field.options || [];
                  const newOrder = [...currentOrder];
                  const [draggedItem] = newOrder.splice(draggedItemIndex, 1);
                  newOrder.splice(idx, 0, draggedItem);
                  setFormData((prev: any) => ({ ...prev, [field.name]: newOrder }));
                  setDraggedItemIndex(null);
                }}
                className="flex items-center gap-3 p-3.5 bg-white border border-slate-200/90 rounded-xl cursor-grab active:cursor-grabbing hover:border-primary hover:shadow-md transition-all"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-indigo-600 text-xs font-bold text-white shadow-xs">
                  {idx + 1}
                </span>
                <Bars3Icon className="h-5 w-5 text-slate-400" />
                <span className="font-bold text-slate-800 capitalize text-sm">{item.replace(/-/g, " ")}</span>
              </div>
            ))}
          </div>
        ) : field.type === "array-string" ? (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
            {(Array.isArray(formData[field.name]) && formData[field.name].length > 0 ? formData[field.name] : []).map((val: string, idx: number) => {
              const isImageField = field.name.toLowerCase().includes("image") || field.name.toLowerCase().includes("gallery");
              const itemKey = `${field.name}-${idx}`;
              const isUploading = Boolean(uploadingFields[itemKey]);
              const uploadError = uploadErrors[itemKey] || null;

              return (
                <div key={idx} className="space-y-2 rounded-xl border border-slate-200/80 bg-white p-3 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600 shadow-2xs">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={val}
                      onChange={(e) => handleArrayChange(field.name, idx, e.target.value)}
                      placeholder={field.placeholder || "Enter image URL or link"}
                      className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-gray-900 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10 shadow-2xs"
                    />
                    {isImageField && (
                      <label
                        className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-primary/20 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold cursor-pointer transition-all shadow-2xs ${isUploading ? "opacity-60 cursor-wait" : ""
                          }`}
                        title="Upload image from computer"
                      >
                        <input
                          type="file"
                          disabled={isUploading}
                          accept="image/png, image/jpeg, image/webp, image/jpg"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              await uploadImageFile(file, itemKey, `${field.name}-${idx + 1}`, {
                                onSuccess: (uploadedUrl) => {
                                  handleArrayChange(field.name, idx, uploadedUrl);
                                },
                              });
                            }
                          }}
                          className="hidden"
                        />
                        {isUploading ? (
                          <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                        ) : (
                          <ArrowUpTrayIcon className="h-3.5 w-3.5 stroke-[2.5]" />
                        )}
                        <span>{isUploading ? "Uploading..." : "Upload"}</span>
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        if (isImageField && val && !val.startsWith("data:")) {
                          deleteImageFile(val);
                        }
                        removeArrayItem(field.name, idx, field.label);
                      }}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-500 hover:text-white transition-all shadow-2xs"
                      title="Remove item"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>

                  {uploadError && (
                    <p className="text-[11px] font-semibold text-red-600 pl-9">{uploadError}</p>
                  )}

                  {isImageField && Boolean(val) && (
                    <div className="flex items-center gap-2 pl-9">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={val}
                        alt="Preview"
                        className="h-10 w-10 rounded-lg object-cover border border-slate-200 bg-white shrink-0 shadow-2xs"
                        onError={(e) => { (e.target as HTMLElement).style.display = "none"; }}
                      />
                      <span className="text-[11px] font-mono text-slate-500 truncate max-w-sm sm:max-w-md">{val}</span>
                    </div>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => addArrayItem(field.name, "array-string")}
              className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500/10 via-primary/15 to-indigo-500/10 border-2 border-primary/30 px-4 py-2.5 text-xs font-bold text-primary hover:from-primary hover:to-[#5657e8] hover:text-white hover:border-transparent transition-all duration-200 shadow-xs w-full justify-center"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white group-hover:bg-white group-hover:text-primary transition-colors shadow-xs">
                <PlusIcon className="h-3.5 w-3.5 stroke-[3]" />
              </span>
              <span>Add Item to {field.label}</span>
            </button>
          </div>
        ) : field.type === "array-object" ? (
          <div className="space-y-4">
            {(Array.isArray(formData[field.name]) ? formData[field.name] : []).map((val: any, idx: number) => {
              const itemTitle = val.name || val.title || val.question || `${field.label} #${idx + 1}`;
              const hasPrice = val.priceINR !== undefined && val.priceINR !== "" && !isNaN(Number(val.priceINR));
              const isPackageOrOffering = field.name === "packages" || field.name === "offerings";

              return (
                <div
                  key={idx}
                  className={`relative rounded-2xl border ${isPackageOrOffering
                    ? "border-amber-300/80 bg-gradient-to-br from-amber-50/50 via-white to-orange-50/30 hover:border-amber-400"
                    : "border-slate-200/90 bg-gradient-to-br from-slate-50/50 via-white to-indigo-50/20 hover:border-primary/40"
                    } p-5 shadow-xs hover:shadow-md transition-all duration-200`}
                >
                  <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-gray-100">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-lg ${isPackageOrOffering
                          ? "bg-gradient-to-br from-amber-500 to-orange-600 text-white"
                          : "bg-gradient-to-br from-primary to-indigo-600 text-white"
                          } text-[11px] font-bold shadow-xs`}
                      >
                        #{idx + 1}
                      </span>
                      <span className="text-sm font-bold text-gray-900">
                        {itemTitle}
                      </span>
                      {hasPrice && (
                        <span className="inline-flex items-center rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 px-3 py-0.5 text-xs font-bold shadow-2xs">
                          ₹{Number(val.priceINR).toLocaleString("en-IN")}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeArrayItem(field.name, idx, field.label)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-500 hover:text-white border border-red-200/60 transition-all"
                    >
                      <TrashIcon className="h-4 w-4" /> Delete
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {field.objectSchema?.map((sub) => {
                      const isSubPrice = sub.name.toLowerCase().includes("price") || sub.name.toLowerCase().includes("inr");
                      const isFullSpan = sub.type === "textarea" || sub.name === "description" || sub.name === "answer";

                      return (
                        <div key={sub.name} className={isFullSpan ? "sm:col-span-2" : ""}>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            {sub.label}
                          </label>
                          {sub.type === "textarea" ? (
                            <textarea
                              value={val[sub.name] || ""}
                              onChange={(e) => handleArrayChange(field.name, idx, e.target.value, sub.name)}
                              rows={2}
                              placeholder={sub.placeholder}
                              className="block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10 shadow-2xs"
                            />
                          ) : sub.type === "select" ? (
                            (() => {
                              const subStateKey = `${field.name}.${sub.name}`;
                              const subItemKey = `${field.name}.${idx}.${sub.name}`;
                              const curSubVal = String(val[sub.name] || "").trim();

                              // Aggregate options:
                              // 1. Defined options
                              const optMap = new Map<string, string>();
                              (sub.options || []).forEach((opt) => {
                                if (opt && opt.trim()) {
                                  optMap.set(opt.trim().toLowerCase(), opt.trim());
                                }
                              });

                              // 2. Custom options added for this subfield in current session
                              if (customOptionsState[subStateKey]) {
                                customOptionsState[subStateKey].forEach((opt) => {
                                  if (opt && opt.trim()) {
                                    optMap.set(opt.trim().toLowerCase(), opt.trim());
                                  }
                                });
                              }

                              // 3. Options present in existing items across DB
                              items.forEach((it) => {
                                const arr = it[field.name];
                                if (Array.isArray(arr)) {
                                  arr.forEach((subObj) => {
                                    const v = subObj?.[sub.name];
                                    if (typeof v === "string" && v.trim()) {
                                      optMap.set(v.trim().toLowerCase(), v.trim());
                                    }
                                  });
                                }
                              });

                              // 4. Options in current form state's array
                              const currentArr = Array.isArray(formData[field.name]) ? formData[field.name] : [];
                              currentArr.forEach((subObj: any) => {
                                const v = subObj?.[sub.name];
                                if (typeof v === "string" && v.trim()) {
                                  optMap.set(v.trim().toLowerCase(), v.trim());
                                }
                              });

                              // 5. Currently selected value if not in map
                              if (curSubVal && !optMap.has(curSubVal.toLowerCase())) {
                                optMap.set(curSubVal.toLowerCase(), curSubVal);
                              }

                              // Excluded options
                              const excludedList = excludedOptionsState[subStateKey] || [];
                              const excludedSet = new Set(excludedList.map((x) => x.toLowerCase()));

                              const dynamicOptions = Array.from(optMap.values())
                                .filter((opt) => !excludedSet.has(opt.toLowerCase()))
                                .sort((a, b) => a.localeCompare(b));

                              const isAddingCustomThisSub = addingCustomField === subItemKey;
                              const isOpen = openSelectDropdown === subItemKey;
                              const searchVal = (dropdownSearchQuery[subItemKey] || "").toLowerCase().trim();
                              const filteredDynamicOptions = searchVal
                                ? dynamicOptions.filter((opt) => opt.toLowerCase().includes(searchVal))
                                : dynamicOptions;

                              const handleAddCustomSub = () => {
                                const trimmed = customInputText.trim();
                                if (!trimmed) {
                                  setAddingCustomField(null);
                                  setCustomInputText("");
                                  return;
                                }

                                const lower = trimmed.toLowerCase();
                                const existingMatch = dynamicOptions.find((o) => o.toLowerCase() === lower);
                                const canonicalValue = existingMatch || trimmed;

                                // Un-exclude if previously deleted
                                setExcludedOptionsState((prev) => ({
                                  ...prev,
                                  [subStateKey]: (prev[subStateKey] || []).filter((x) => x.toLowerCase() !== lower),
                                }));

                                setCustomOptionsState((prev) => {
                                  const currentList = prev[subStateKey] || [];
                                  if (currentList.some((o) => o.toLowerCase() === lower)) {
                                    return prev;
                                  }
                                  return { ...prev, [subStateKey]: [...currentList, canonicalValue] };
                                });

                                handleArrayChange(field.name, idx, canonicalValue, sub.name);
                                setAddingCustomField(null);
                                setCustomInputText("");
                              };

                              const handleDeleteSubOption = (optToDelete: string) => {
                                if (!optToDelete) return;
                                if (!confirm(`Are you sure you want to delete "${optToDelete}" from ${sub.label}?`)) return;

                                const lower = optToDelete.toLowerCase();

                                setExcludedOptionsState((prev) => {
                                  const current = prev[subStateKey] || [];
                                  if (current.some((x) => x.toLowerCase() === lower)) return prev;
                                  return { ...prev, [subStateKey]: [...current, optToDelete] };
                                });

                                setCustomOptionsState((prev) => {
                                  const current = prev[subStateKey] || [];
                                  return {
                                    ...prev,
                                    [subStateKey]: current.filter((x) => x.toLowerCase() !== lower),
                                  };
                                });

                                if (curSubVal.toLowerCase() === lower) {
                                  handleArrayChange(field.name, idx, "", sub.name);
                                }
                              };

                              return (
                                <div className="space-y-2">
                                  <div className="flex items-center gap-2">
                                    {/* Custom Dropdown exactly like DOSHA with chevron */}
                                    <div className={`relative flex-1 ${isOpen ? "z-50" : "z-10"}`} data-custom-select>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenSelectDropdown((prev) => {
                                            const next = prev === subItemKey ? null : subItemKey;
                                            if (!next) {
                                              setDropdownSearchQuery((q) => ({ ...q, [subItemKey]: "" }));
                                            }
                                            return next;
                                          });
                                        }}
                                        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-black focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10 shadow-2xs transition-all cursor-pointer text-left"
                                      >
                                        <span className={curSubVal ? "font-semibold text-black" : "text-gray-400"}>
                                          {curSubVal || `-- Select ${sub.label} --`}
                                        </span>
                                        <ChevronDownIcon
                                          className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${isOpen ? "rotate-180 text-primary" : ""}`}
                                        />
                                      </button>

                                      {/* Dropdown Options Popup with search & delete */}
                                      {isOpen && (
                                        <div className="absolute left-0 top-full z-[100] mt-1.5 w-full min-w-[220px] rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl shadow-slate-900/20 max-h-72 flex flex-col animate-[fadeIn_0.15s_ease-out]">
                                          {/* Search input inside dropdown */}
                                          <div className="relative mb-1.5 shrink-0 px-1 pt-1">
                                            <input
                                              type="text"
                                              autoFocus
                                              value={dropdownSearchQuery[subItemKey] || ""}
                                              onChange={(e) =>
                                                setDropdownSearchQuery((prev) => ({
                                                  ...prev,
                                                  [subItemKey]: e.target.value,
                                                }))
                                              }
                                              placeholder={`Search ${sub.label.toLowerCase()}...`}
                                              className="w-full rounded-xl border border-slate-200 bg-slate-50/90 pl-8 pr-7 py-1.5 text-xs font-medium text-black placeholder:text-gray-400 focus:bg-white focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                                            />
                                            <MagnifyingGlassIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400 pointer-events-none" />
                                            {Boolean(dropdownSearchQuery[subItemKey]) && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setDropdownSearchQuery((prev) => ({ ...prev, [subItemKey]: "" }))
                                                }
                                                className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-black rounded"
                                              >
                                                <XMarkIcon className="h-3.5 w-3.5" />
                                              </button>
                                            )}
                                          </div>

                                          {/* Options List */}
                                          <div className="overflow-y-auto custom-scrollbar space-y-0.5 flex-1 pr-0.5">
                                            <div
                                              onClick={() => {
                                                handleArrayChange(field.name, idx, "", sub.name);
                                                setOpenSelectDropdown(null);
                                              }}
                                              className="flex items-center justify-between rounded-xl px-3 py-2 text-xs text-gray-500 hover:bg-slate-100/70 cursor-pointer transition-colors"
                                            >
                                              <span>-- Select {sub.label} --</span>
                                              {!curSubVal && <CheckIcon className="h-4 w-4 text-primary" />}
                                            </div>

                                            {filteredDynamicOptions.length === 0 ? (
                                              <div className="px-3 py-3 text-center text-xs text-slate-400">
                                                {searchVal ? `No matching "${searchVal}"` : `No options available.`}
                                              </div>
                                            ) : (
                                              filteredDynamicOptions.map((opt) => {
                                                const isSelected = curSubVal.toLowerCase() === opt.toLowerCase();
                                                return (
                                                  <div
                                                    key={opt}
                                                    className={`group/item flex items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors cursor-pointer ${isSelected
                                                      ? "bg-blue-100/80 text-blue-950 font-bold"
                                                      : "text-black hover:bg-blue-50/90 hover:text-blue-900 font-medium"
                                                      }`}
                                                    onClick={() => {
                                                      handleArrayChange(field.name, idx, opt, sub.name);
                                                      setOpenSelectDropdown(null);
                                                      setDropdownSearchQuery((q) => ({ ...q, [subItemKey]: "" }));
                                                    }}
                                                  >
                                                    <div className="flex items-center gap-2 truncate pr-2">
                                                      {isSelected && <CheckIcon className="h-4 w-4 shrink-0 text-blue-700" />}
                                                      <span className="truncate">{opt}</span>
                                                    </div>

                                                    <button
                                                      type="button"
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleDeleteSubOption(opt);
                                                      }}
                                                      title={`Delete "${opt}"`}
                                                      className="shrink-0 p-1.5 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50 transition-all cursor-pointer"
                                                    >
                                                      <TrashIcon className="h-4 w-4 stroke-[2] text-red-500 hover:text-red-700" />
                                                    </button>
                                                  </div>
                                                );
                                              })
                                            )}
                                          </div>
                                        </div>
                                      )}
                                    </div>

                                    {/* Dedicated + Add New button with exact same style as Dosha/Deity */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (isAddingCustomThisSub) {
                                          setAddingCustomField(null);
                                          setCustomInputText("");
                                        } else {
                                          setAddingCustomField(subItemKey);
                                          setCustomInputText("");
                                          setOpenSelectDropdown(null);
                                        }
                                      }}
                                      title={`Add new ${sub.label}`}
                                      className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-emerald-300/80 bg-emerald-50 hover:bg-emerald-100/80 text-emerald-700 text-xs font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                                    >
                                      {isAddingCustomThisSub ? (
                                        <>
                                          <XMarkIcon className="h-4 w-4" />
                                          <span>Cancel</span>
                                        </>
                                      ) : (
                                        <>
                                          <PlusIcon className="h-4 w-4 stroke-[2.5]" />
                                          <span>+ Add New</span>
                                        </>
                                      )}
                                    </button>
                                  </div>

                                  {/* Inline Add Custom Option Input Form */}
                                  {isAddingCustomThisSub && (
                                    <div className="flex items-center gap-2 p-2.5 rounded-xl border border-primary/30 bg-primary/[0.03] animate-[fadeIn_0.15s_ease-out]">
                                      <input
                                        type="text"
                                        autoFocus
                                        value={customInputText}
                                        onChange={(e) => setCustomInputText(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter") {
                                            e.preventDefault();
                                            handleAddCustomSub();
                                          } else if (e.key === "Escape") {
                                            setAddingCustomField(null);
                                            setCustomInputText("");
                                          }
                                        }}
                                        placeholder={`Enter new ${sub.label.toLowerCase()} name...`}
                                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-inner"
                                      />
                                      <button
                                        type="button"
                                        onClick={handleAddCustomSub}
                                        className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#5657e8] transition-all cursor-pointer"
                                      >
                                        Save
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAddingCustomField(null);
                                          setCustomInputText("");
                                        }}
                                        className="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-600 hover:bg-slate-50 transition-all cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })()
                          ) : isSubPrice ? (
                            <div className="relative rounded-xl shadow-2xs">
                              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-bold shadow-xs">₹</span>
                              </div>
                              <input
                                type="number"
                                value={val[sub.name] ?? ""}
                                onChange={(e) => handleArrayChange(field.name, idx, e.target.value, sub.name)}
                                placeholder={sub.placeholder || "Price in INR (₹)"}
                                className="block w-full rounded-xl border border-slate-200 bg-white pl-11 pr-3.5 py-2 text-sm text-gray-900 focus:border-amber-500 focus:outline-none focus:ring-4 focus:ring-amber-500/15 shadow-2xs"
                              />
                            </div>
                          ) : sub.type === "url" ? (
                            (() => {
                              const subKey = `${field.name}-${idx}-${sub.name}`;
                              const curSubUrl = String(val[sub.name] || "").trim();
                              const isSubUploading = Boolean(uploadingFields[subKey]);
                              const subError = uploadErrors[subKey] || null;

                              return (
                                <div className="space-y-2">
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      value={curSubUrl}
                                      onChange={(e) => handleArrayChange(field.name, idx, e.target.value, sub.name)}
                                      placeholder={sub.placeholder || "Image URL or upload"}
                                      className="block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10 shadow-2xs"
                                    />
                                    <label
                                      className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-primary/20 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold cursor-pointer transition-all shadow-2xs ${isSubUploading ? "opacity-60 cursor-wait" : ""
                                        }`}
                                      title="Upload image from computer"
                                    >
                                      <input
                                        type="file"
                                        disabled={isSubUploading}
                                        accept="image/png, image/jpeg, image/webp, image/jpg"
                                        onChange={async (e) => {
                                          const file = e.target.files?.[0];
                                          if (file) {
                                            await uploadImageFile(file, subKey, `${val.name || "offering"}-${sub.name}`, {
                                              onSuccess: (uploadedUrl) => {
                                                handleArrayChange(field.name, idx, uploadedUrl, sub.name);
                                              },
                                            });
                                          }
                                        }}
                                        className="hidden"
                                      />
                                      {isSubUploading ? (
                                        <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                                      ) : (
                                        <ArrowUpTrayIcon className="h-3.5 w-3.5 stroke-[2.5]" />
                                      )}
                                      <span>{isSubUploading ? "..." : "Upload"}</span>
                                    </label>
                                    {curSubUrl && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          deleteImageFile(curSubUrl);
                                          handleArrayChange(field.name, idx, "", sub.name);
                                        }}
                                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-500 hover:text-white transition-all shadow-2xs"
                                        title="Clear and delete image"
                                      >
                                        <TrashIcon className="h-4 w-4" />
                                      </button>
                                    )}
                                  </div>
                                  {subError && (
                                    <p className="text-[11px] font-semibold text-red-600">{subError}</p>
                                  )}
                                  {Boolean(curSubUrl) && (
                                    <div className="flex items-center gap-2">
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={curSubUrl}
                                        alt="Preview"
                                        className="h-8 w-8 rounded-lg object-cover border border-slate-200 shadow-2xs"
                                        onError={(e) => { (e.target as HTMLElement).style.display = "none"; }}
                                      />
                                      <span className="text-[11px] text-slate-400 truncate max-w-xs">{curSubUrl}</span>
                                    </div>
                                  )}
                                </div>
                              );
                            })()
                          ) : (
                            <div>
                              <input
                                type={sub.type}
                                value={val[sub.name] || ""}
                                onChange={(e) => handleArrayChange(field.name, idx, e.target.value, sub.name)}
                                placeholder={sub.placeholder}
                                className="block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10 shadow-2xs"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => addArrayItem(field.name, "array-object")}
              className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-primary via-[#6c5ce7] to-[#5657e8] px-5 py-3 text-xs font-bold text-white hover:brightness-110 active:scale-[0.99] transition-all shadow-md shadow-primary/25 w-full justify-center"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/25 text-white group-hover:rotate-90 transition-transform">
                <PlusIcon className="h-3.5 w-3.5 stroke-[3]" />
              </span>
              <span>Add New {field.label}</span>
            </button>
          </div>
        ) : field.type === "textarea" || field.type === "json" ? (
          <textarea
            id={field.name}
            name={field.name}
            required={field.required}
            placeholder={field.placeholder}
            value={formData[field.name] || ""}
            onChange={handleInputChange}
            rows={field.type === "json" ? 8 : (field.name === "about" || field.name === "description" ? 4 : 3)}
            className="block w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10 shadow-2xs transition-all"
          />
        ) : field.type === "select" ? (
          (() => {
            // Aggregate static options + customOptionsState + options found in existing items
            const optMap = new Map<string, string>();
            (field.options || []).forEach((opt) => {
              if (opt && opt.trim()) {
                optMap.set(opt.trim().toLowerCase(), opt.trim());
              }
            });
            if (customOptionsState[field.name]) {
              customOptionsState[field.name].forEach((opt) => {
                if (opt && opt.trim()) {
                  optMap.set(opt.trim().toLowerCase(), opt.trim());
                }
              });
            }
            items.forEach((item) => {
              const val = item[field.name];
              if (typeof val === "string" && val.trim()) {
                optMap.set(val.trim().toLowerCase(), val.trim());
              }
            });
            // If current form has a value not in list yet, include it
            const curVal = String(formData[field.name] || "").trim();
            if (curVal && !optMap.has(curVal.toLowerCase())) {
              optMap.set(curVal.toLowerCase(), curVal);
            }

            // Filter out any explicitly deleted/excluded options
            const excludedList = excludedOptionsState[field.name] || [];
            const excludedSet = new Set(excludedList.map((x) => x.toLowerCase()));

            const dynamicOptions = Array.from(optMap.values())
              .filter((opt) => !excludedSet.has(opt.toLowerCase()))
              .sort((a, b) => a.localeCompare(b));
            const isAddingCustomThisField = addingCustomField === field.name;

            const handleAddCustom = () => {
              const trimmed = customInputText.trim();
              if (!trimmed) {
                setAddingCustomField(null);
                setCustomInputText("");
                return;
              }
              // Prevent duplicates (case-insensitive check)
              const lower = trimmed.toLowerCase();
              const existingMatch = dynamicOptions.find((o) => o.toLowerCase() === lower);
              const canonicalValue = existingMatch || trimmed;

              // Un-exclude if it was previously deleted
              setExcludedOptionsState((prev) => ({
                ...prev,
                [field.name]: (prev[field.name] || []).filter((x) => x.toLowerCase() !== lower),
              }));

              setCustomOptionsState((prev) => {
                const currentList = prev[field.name] || [];
                if (currentList.some((o) => o.toLowerCase() === lower)) {
                  return prev;
                }
                return { ...prev, [field.name]: [...currentList, canonicalValue] };
              });

              setFormData((prev: any) => ({
                ...prev,
                [field.name]: canonicalValue,
              }));

              setAddingCustomField(null);
              setCustomInputText("");
            };

            const handleDeleteOption = (optToDelete: string) => {
              if (!optToDelete) return;
              if (!confirm(`Are you sure you want to delete "${optToDelete}" from ${field.label}?`)) return;

              const lower = optToDelete.toLowerCase();

              // Add to excluded options so it won't show in the dropdown
              setExcludedOptionsState((prev) => {
                const current = prev[field.name] || [];
                if (current.some((x) => x.toLowerCase() === lower)) return prev;
                return { ...prev, [field.name]: [...current, optToDelete] };
              });

              // Remove from customOptionsState if present
              setCustomOptionsState((prev) => {
                const current = prev[field.name] || [];
                return {
                  ...prev,
                  [field.name]: current.filter((x) => x.toLowerCase() !== lower),
                };
              });

              // If currently selected in the form, reset/clear it
              if (curVal.toLowerCase() === lower) {
                setFormData((prev: any) => ({
                  ...prev,
                  [field.name]: "",
                }));
              }
            };

            const isOpen = openSelectDropdown === field.name;
            const searchVal = (dropdownSearchQuery[field.name] || "").toLowerCase().trim();
            const filteredDynamicOptions = searchVal
              ? dynamicOptions.filter((opt) => opt.toLowerCase().includes(searchVal))
              : dynamicOptions;

            return (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  {/* Custom Dropdown with Delete Icons inside each option */}
                  <div className={`relative flex-1 ${isOpen ? "z-50" : "z-10"}`} data-custom-select>
                    <button
                      type="button"
                      id={field.name}
                      onClick={() => {
                        setOpenSelectDropdown((prev) => {
                          const next = prev === field.name ? null : field.name;
                          if (!next) {
                            setDropdownSearchQuery((q) => ({ ...q, [field.name]: "" }));
                          }
                          return next;
                        });
                      }}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-black focus:bg-white focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10 shadow-2xs transition-all cursor-pointer text-left"
                    >
                      <span className={curVal ? "font-semibold text-black" : "text-gray-400"}>
                        {curVal || `-- Select ${field.label} --`}
                      </span>
                      <ChevronDownIcon
                        className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${isOpen ? "rotate-180 text-primary" : ""}`}
                      />
                    </button>

                    {/* Dropdown Options Popup */}
                    {isOpen && (
                      <div className="absolute left-0 top-full z-[100] mt-1.5 w-full min-w-[220px] rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl shadow-slate-900/20 max-h-72 flex flex-col animate-[fadeIn_0.15s_ease-out]">
                        {/* Search input inside dropdown */}
                        <div className="relative mb-1.5 shrink-0 px-1 pt-1">
                          <input
                            type="text"
                            autoFocus
                            value={dropdownSearchQuery[field.name] || ""}
                            onChange={(e) =>
                              setDropdownSearchQuery((prev) => ({
                                ...prev,
                                [field.name]: e.target.value,
                              }))
                            }
                            placeholder={`Search ${field.label.toLowerCase()}...`}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50/90 pl-8 pr-7 py-1.5 text-xs font-medium text-black placeholder:text-gray-400 focus:bg-white focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                          />
                          <MagnifyingGlassIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400 pointer-events-none" />
                          {Boolean(dropdownSearchQuery[field.name]) && (
                            <button
                              type="button"
                              onClick={() =>
                                setDropdownSearchQuery((prev) => ({ ...prev, [field.name]: "" }))
                              }
                              className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-black rounded"
                            >
                              <XMarkIcon className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        {/* Options List */}
                        <div className="overflow-y-auto custom-scrollbar space-y-0.5 flex-1 pr-0.5">
                          {/* Clear/Placeholder Option */}
                          <div
                            onClick={() => {
                              setFormData((prev: any) => ({ ...prev, [field.name]: "" }));
                              setOpenSelectDropdown(null);
                            }}
                            className="flex items-center justify-between rounded-xl px-3 py-2 text-xs text-gray-500 hover:bg-slate-100/70 cursor-pointer transition-colors"
                          >
                            <span>-- Select {field.label} --</span>
                            {!curVal && <CheckIcon className="h-4 w-4 text-primary" />}
                          </div>

                          {filteredDynamicOptions.length === 0 ? (
                            <div className="px-3 py-3 text-center text-xs text-slate-400">
                              {searchVal ? `No matching "${searchVal}"` : `No options available.`}
                            </div>
                          ) : (
                            filteredDynamicOptions.map((opt) => {
                              const isSelected = curVal.toLowerCase() === opt.toLowerCase();
                              return (
                                <div
                                  key={opt}
                                  className={`group/item flex items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors cursor-pointer ${isSelected
                                    ? "bg-blue-100/80 text-blue-950 font-bold"
                                    : "text-black hover:bg-blue-50/90 hover:text-blue-900 font-medium"
                                    }`}
                                  onClick={() => {
                                    setFormData((prev: any) => ({ ...prev, [field.name]: opt }));
                                    setOpenSelectDropdown(null);
                                    setDropdownSearchQuery((q) => ({ ...q, [field.name]: "" }));
                                  }}
                                >
                                  <div className="flex items-center gap-2 truncate pr-2">
                                    {isSelected && <CheckIcon className="h-4 w-4 shrink-0 text-blue-700" />}
                                    <span className="truncate">{opt}</span>
                                  </div>

                                  {/* Delete Icon directly inside dropdown row: prominent red icon */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteOption(opt);
                                    }}
                                    title={`Delete "${opt}"`}
                                    className="shrink-0 p-1.5 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50 transition-all cursor-pointer"
                                  >
                                    <TrashIcon className="h-4 w-4 stroke-[2] text-red-500 hover:text-red-700" />
                                  </button>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Button to toggle custom input */}
                  <button
                    type="button"
                    onClick={() => {
                      if (isAddingCustomThisField) {
                        setAddingCustomField(null);
                        setCustomInputText("");
                      } else {
                        setAddingCustomField(field.name);
                        setCustomInputText("");
                        setOpenSelectDropdown(null);
                      }
                    }}
                    title={`Add new ${field.label}`}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-2.5 rounded-xl border border-primary/20 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                  >
                    {isAddingCustomThisField ? (
                      <>
                        <XMarkIcon className="h-4 w-4" />
                        <span>Cancel</span>
                      </>
                    ) : (
                      <>
                        <PlusIcon className="h-4 w-4 stroke-[2.5]" />
                        <span>+ Add New</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Inline Add Custom Option Input Form */}
                {isAddingCustomThisField && (
                  <div className="flex items-center gap-2 p-2.5 rounded-xl border border-primary/30 bg-primary/[0.03] animate-[fadeIn_0.15s_ease-out]">
                    <input
                      type="text"
                      autoFocus
                      value={customInputText}
                      onChange={(e) => setCustomInputText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddCustom();
                        } else if (e.key === "Escape") {
                          setAddingCustomField(null);
                          setCustomInputText("");
                        }
                      }}
                      placeholder={`Enter new ${field.label.toLowerCase()} name...`}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-inner"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustom}
                      disabled={!customInputText.trim()}
                      className="px-3.5 py-1.5 rounded-lg bg-primary text-white text-xs font-bold hover:brightness-110 active:scale-95 disabled:opacity-50 transition-all cursor-pointer shadow-xs"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingCustomField(null);
                        setCustomInputText("");
                      }}
                      className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/50 transition-colors"
                      title="Cancel"
                    >
                      <XMarkIcon className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {/* Selected Pill with clear option */}
                {curVal && (
                  <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-100/80 border border-slate-200/70 rounded-lg px-2.5 py-1.5 w-fit">
                    <span className="font-medium text-slate-500">Selected:</span>
                    <span className="font-bold text-primary">{curVal}</span>
                    <button
                      type="button"
                      onClick={() => setFormData((prev: any) => ({ ...prev, [field.name]: "" }))}
                      title="Clear selection"
                      className="text-slate-400 hover:text-slate-700 transition-colors ml-1 cursor-pointer"
                    >
                      <XMarkIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })()
        ) : field.type === "checkbox" ? (
          <label className="flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60 hover:bg-white hover:border-primary/40 cursor-pointer shadow-2xs transition-all">
            <input
              type="checkbox"
              id={field.name}
              name={field.name}
              checked={formData[field.name] !== undefined ? Boolean(formData[field.name]) : true}
              onChange={handleInputChange}
              className="h-5 w-5 rounded-md border-slate-300 text-primary focus:ring-primary cursor-pointer accent-primary"
            />
            <div className="flex-1">
              <span className="text-sm font-bold text-slate-800">{field.label}</span>
              {field.placeholder && <p className="text-xs text-slate-500 mt-0.5">{field.placeholder}</p>}
            </div>
          </label>
        ) : isPrice ? (
          <div className="relative rounded-xl shadow-2xs">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-bold shadow-xs">₹</span>
            </div>
            <input
              type="number"
              id={field.name}
              name={field.name}
              required={field.required}
              placeholder={field.placeholder || "0"}
              value={formData[field.name] ?? ""}
              onChange={handleInputChange}
              className="block w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-11 pr-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-amber-500 focus:outline-none focus:ring-4 focus:ring-amber-500/15 shadow-2xs transition-all"
            />
          </div>
        ) : field.type === "video" ? (
          (() => {
            const curUrl = String(formData[field.name] || "").trim();
            const activeMode = (urlInputMode[field.name] || (curUrl ? "link" : "upload"));
            const isUploading = Boolean(uploadingFields[field.name]);
            const uploadError = uploadErrors[field.name] || null;

            const handleFileSelected = async (file: File) => {
              await uploadImageFile(file, field.name, field.name, {
                isVideo: true,
                onSuccess: (url) => {
                  setFormData((prev: any) => ({
                    ...prev,
                    [field.name]: url,
                  }));
                },
              });
            };

            const handleDeleteVideo = async () => {
              if (!confirm(`Are you sure you want to remove this video and delete it from server storage?`)) return;
              await deleteImageFile(curUrl);
              setFormData((prev: any) => ({ ...prev, [field.name]: "" }));
            };

            return (
              <div className="space-y-3">
                {/* Dual Mode Switch: Video Link or Upload Video */}
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100/90 w-fit border border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => setUrlInputMode((prev) => ({ ...prev, [field.name]: "link" }))}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeMode === "link"
                      ? "bg-white text-primary shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    <LinkIcon className="h-3.5 w-3.5" />
                    <span>Add Video Link</span>
                    {curUrl && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setUrlInputMode((prev) => ({ ...prev, [field.name]: "upload" }))}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeMode === "upload"
                      ? "bg-white text-primary shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    <VideoCameraIcon className="h-3.5 w-3.5" />
                    <span>Upload Video (Max 20 MB)</span>
                  </button>
                </div>

                {uploadError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-600">
                    {uploadError}
                  </div>
                )}

                {/* Option 1: Direct Video Link / YouTube / Embed */}
                {activeMode === "link" ? (
                  <div className="relative">
                    <input
                      type="text"
                      id={field.name}
                      name={field.name}
                      required={field.required}
                      placeholder={field.placeholder || "https://www.youtube.com/watch?v=... or .mp4 URL"}
                      value={formData[field.name] || ""}
                      onChange={handleInputChange}
                      className="block w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10 shadow-2xs transition-all"
                    />
                    {curUrl && (
                      <button
                        type="button"
                        onClick={() => setFormData((prev: any) => ({ ...prev, [field.name]: "" }))}
                        title="Clear video link"
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-red-500 rounded-lg transition-colors cursor-pointer"
                      >
                        <XMarkIcon className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ) : (
                  /* Option 2: Upload Video (MP4 / WebM up to 20 MB) */
                  <div className="relative">
                    <label className={`flex flex-col items-center justify-center border-2 border-dashed ${isUploading ? "border-primary bg-primary/5 opacity-70 cursor-wait" : "border-slate-300 hover:border-primary/60 bg-slate-50/60 hover:bg-white cursor-pointer"} rounded-2xl p-5 transition-all duration-200 group text-center`}>
                      <input
                        type="file"
                        disabled={isUploading}
                        accept="video/mp4,video/webm,video/quicktime"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileSelected(file);
                        }}
                        className="hidden"
                      />
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary group-hover:scale-105 transition-transform mb-2">
                        {isUploading ? (
                          <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                        ) : (
                          <VideoCameraIcon className="h-5 w-5 stroke-[2.5]" />
                        )}
                      </div>
                      <p className="text-xs font-bold text-slate-700">
                        {isUploading ? "Uploading video to server..." : (
                          <>Drag and drop video or <span className="text-primary underline">browse file</span></>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">MP4 or WebM (Maximum 20 MB - fast streaming optimized)</p>
                    </label>
                  </div>
                )}

                {/* Live Video Preview Player */}
                {curUrl && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                          <VideoCameraIcon className="h-3.5 w-3.5" />
                        </span>
                        <span className="text-xs font-bold text-slate-800">Attached Video</span>
                        <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold">Ready</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleDeleteVideo}
                        title="Remove video"
                        className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200/70 transition-all cursor-pointer shadow-2xs"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 font-mono truncate">{curUrl}</p>
                    <div className="relative aspect-video max-w-md rounded-xl overflow-hidden bg-black/90 border border-slate-200">
                      {isYouTubeUrl(curUrl) ? (
                        <iframe
                          src={getYouTubeEmbedUrl(curUrl, false) || ""}
                          title="Video Preview"
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : (
                        <video
                          src={curUrl}
                          controls
                          preload="metadata"
                          playsInline
                          className="w-full h-full object-contain"
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()
        ) : field.type === "url" ? (
          (() => {
            const curUrl = String(formData[field.name] || "").trim();
            // Automatically determine mode: if image link exists, default to 'link' mode; otherwise default to 'upload'
            const activeMode = (urlInputMode[field.name] || (curUrl ? "link" : "upload"));

            const isUploading = Boolean(uploadingFields[field.name]);
            const uploadError = uploadErrors[field.name] || null;

            const handleFileSelected = async (file: File) => {
              await uploadImageFile(file, field.name, field.name, {
                onSuccess: (url) => {
                  setFormData((prev: any) => ({
                    ...prev,
                    [field.name]: url,
                  }));
                },
              });
            };

            const handleDeleteImage = async () => {
              if (!confirm(`Are you sure you want to delete this image from ${field.label} and server storage?`)) return;
              await deleteImageFile(curUrl);
              setFormData((prev: any) => ({ ...prev, [field.name]: "" }));
            };

            return (
              <div className="space-y-3">
                {/* 2 Tabs: "Add Image Link" or "Upload Image" */}
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100/90 w-fit border border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => setUrlInputMode((prev) => ({ ...prev, [field.name]: "link" }))}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeMode === "link"
                      ? "bg-white text-primary shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    <LinkIcon className="h-3.5 w-3.5" />
                    <span>Add Image Link</span>
                    {curUrl && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setUrlInputMode((prev) => ({ ...prev, [field.name]: "upload" }))}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeMode === "upload"
                      ? "bg-white text-primary shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    <ArrowUpTrayIcon className="h-3.5 w-3.5" />
                    <span>Upload Image</span>
                  </button>
                </div>

                {uploadError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-600">
                    {uploadError}
                  </div>
                )}

                {/* Option 1: Direct Image Link Input */}
                {activeMode === "link" ? (
                  <div className="relative">
                    <input
                      type="text"
                      id={field.name}
                      name={field.name}
                      required={field.required}
                      placeholder={field.placeholder}
                      value={formData[field.name] || ""}
                      onChange={handleInputChange}
                      className="block w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10 shadow-2xs transition-all"
                    />
                    {curUrl && (
                      <button
                        type="button"
                        onClick={() => setFormData((prev: any) => ({ ...prev, [field.name]: "" }))}
                        title="Clear link"
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-red-500 rounded-lg transition-colors cursor-pointer"
                      >
                        <XMarkIcon className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ) : (
                  /* Option 2: Drag & Drop / Upload Image */
                  <div className="relative">
                    <label className={`flex flex-col items-center justify-center border-2 border-dashed ${isUploading ? "border-primary bg-primary/5 opacity-70 cursor-wait" : "border-slate-300 hover:border-primary/60 bg-slate-50/60 hover:bg-white cursor-pointer"} rounded-2xl p-5 transition-all duration-200 group text-center`}>
                      <input
                        type="file"
                        disabled={isUploading}
                        accept="image/png, image/jpeg, image/webp, image/jpg"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileSelected(file);
                        }}
                        className="hidden"
                      />
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary group-hover:scale-105 transition-transform mb-2">
                        {isUploading ? (
                          <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                        ) : (
                          <ArrowUpTrayIcon className="h-5 w-5 stroke-[2.5]" />
                        )}
                      </div>
                      <p className="text-xs font-bold text-slate-700">
                        {isUploading ? "Uploading image to server..." : (
                          <>Drag and drop or <span className="text-primary underline">browse file</span></>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">PNG, JPG, or WEBP (Max 3 MB - auto short-named)</p>
                    </label>
                  </div>
                )}

                {/* Live Preview & Delete / Clear Action */}
                {curUrl && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={curUrl}
                        alt={field.label}
                        className="h-12 w-12 rounded-xl object-cover border border-slate-200 bg-slate-50 shrink-0 shadow-2xs"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = "none";
                        }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-800">Attached Image</span>
                          <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.2 text-[10px] font-bold">Uploaded</span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate font-mono mt-0.5 max-w-sm sm:max-w-md">
                          {curUrl}
                        </p>
                      </div>
                    </div>

                    {/* Delete button: clears form and deletes physical file from server storage */}
                    <button
                      type="button"
                      onClick={handleDeleteImage}
                      title="Delete image from server"
                      className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200/70 transition-all cursor-pointer shadow-2xs"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })()
        ) : (
          <div>
            <input
              type={field.type}
              id={field.name}
              name={field.name}
              required={field.required}
              placeholder={field.placeholder}
              value={formData[field.name] || ""}
              onChange={handleInputChange}
              list={field.options ? `${field.name}-options` : undefined}
              className="block w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10 shadow-2xs transition-all"
            />
            {field.options && (
              <datalist id={`${field.name}-options`}>
                {field.options.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
            )}
          </div>
        )
        }
      </div >
    );
  };

  return (
    <div className="min-h-full">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl text-xs font-bold text-white transition-all transform animate-in slide-in-from-bottom-5 ${toast.type === "success" ? "bg-emerald-600 shadow-emerald-600/30" : "bg-red-600 shadow-red-600/30"
            }`}
        >
          {toast.type === "success" ? (
            <CheckCircleIcon className="w-5 h-5 shrink-0" />
          ) : (
            <ExclamationCircleIcon className="w-5 h-5 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Sticky Header Bar: Flush at top:0 with zero gap/hole */}
      <div className="sticky top-0 z-30 w-full bg-[#f3f0ff] border-b border-[#e8e2ff] px-4 md:px-6 py-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-brand-ink">
              {isAdding
                ? (editingId ? (formData.title || title.slice(0, -1)) : `Add New ${title.slice(0, -1)}`)
                : title}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {isAdding && (
              <button
                form="content-manager-form"
                type="submit"
                disabled={submitting}
                className="flex items-center rounded-xl bg-gradient-to-r from-primary to-[#5657e8] px-5 py-2 text-sm font-bold text-white hover:brightness-110 active:scale-[0.99] disabled:opacity-50 shadow-md shadow-primary/25 transition-all"
              >
                {submitting ? "Saving..." : editingId ? "Update Item" : "Save Item"}
              </button>
            )}
            {(!hideAddButton || isAdding) && (
              <button
                onClick={handleOpenAdd}
                className={`flex items-center rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-xs transition-all ${isAdding
                  ? "bg-gray-600 hover:bg-gray-700"
                  : "bg-primary hover:bg-[#5657e8]"
                  }`}
              >
                {isAdding ? "Cancel" : <><PlusIcon className="mr-1.5 h-4 w-4 stroke-[3]" /> Add New</>}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Page Content Body with padding */}
      <div className="p-4 md:p-6 space-y-6">

        {!isAdding && (
          <div className="rounded-lg border border-[#e8e2ff] bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${title.toLowerCase()}...`}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary focus:outline-none focus:ring-ink sm:max-w-sm"
              />
              {effectiveFilterGroups.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsFilterOpen((prev) => !prev)}
                  className="rounded-md border border-[#d8ceff] bg-white px-4 py-2 text-sm font-medium text-[#000000] hover:bg-[#f3f0ff]"
                >
                  Filter
                </button>
              )}
            </div>

            {isFilterOpen && effectiveFilterGroups.length > 0 && (
              <div className="mt-4 rounded-md border border-gray-200 bg-gray-50 p-4">
                <div className="flex flex-wrap items-end gap-3">
                  {effectiveFilterGroups.map((group) => (
                    <label key={group.label} className="min-w-40 flex-1 text-sm text-gray-700 sm:max-w-56">
                      <span className="mb-1 block font-medium">{group.label}</span>
                      <select
                        value={activeFilters[group.label] ?? "All"}
                        onChange={(e) =>
                          setActiveFilters((prev) => ({ ...prev, [group.label]: e.target.value }))
                        }
                        className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-ink"
                      >
                        {group.options.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.value}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const cleared: Record<string, string> = {};
                      effectiveFilterGroups.forEach((g) => {
                        cleared[g.label] = "All";
                      });
                      setActiveFilters(cleared);
                    }}
                    className="shrink-0 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Clear filters
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {isAdding && (
          <div className="space-y-8 pt-2">
            {/* Quick Jump Pill Navigation with Scroll Arrows */}
            {sectionGroups.length > 1 && (
              <div className="sticky top-16 z-20 -mx-2 flex items-center rounded-2xl border border-gray-200/90 bg-white/95 px-2 py-2 backdrop-blur-md shadow-xs">
                {/* Left Arrow Button */}
                {canScrollLeft && (
                  <button
                    type="button"
                    onClick={() => scrollNav("left")}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-100 hover:text-primary transition-all shadow-xs mr-1.5"
                    title="Scroll sections left"
                    aria-label="Scroll left"
                  >
                    <ChevronLeftIcon className="h-4 w-4 stroke-[2.5]" />
                  </button>
                )}

                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 pl-2 pr-1 shrink-0">
                  Sections:
                </span>

                {/* Scrollable Container */}
                <div
                  ref={navScrollRef}
                  onScroll={checkScrollability}
                  className="flex items-center gap-2 overflow-x-auto scroll-smooth py-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden flex-1"
                >
                  {sectionGroups.map((group, idx) => {
                    const theme = getSectionTheme(group.name);
                    return (
                      <button
                        key={group.name}
                        type="button"
                        onClick={() => {
                          const el = document.getElementById(`section-${idx}`);
                          if (el) {
                            el.scrollIntoView({ behavior: "smooth", block: "start" });
                          }
                        }}
                        className={`inline-flex shrink-0 items-center gap-2 rounded-xl border border-gray-200/80 bg-white px-3.5 py-1.5 text-xs font-semibold text-gray-700 ${theme.pillHover} hover:shadow-xs transition-all duration-150`}
                      >
                        <span className="text-sm">{getSectionIcon(group.name)}</span>
                        <span>{group.name}</span>
                        <span className={`rounded-full ${theme.badgeBg} ${theme.badgeText} px-2 py-0.5 text-[10px] font-bold`}>
                          {group.fields.length}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Right Arrow Button when required */}
                {canScrollRight && (
                  <button
                    type="button"
                    onClick={() => scrollNav("right")}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-primary to-[#5657e8] text-white shadow-md shadow-primary/30 hover:brightness-110 active:scale-95 transition-all ml-1.5 animate-pulse hover:animate-none"
                    title="More sections"
                    aria-label="Scroll right"
                  >
                    <ChevronRightIcon className="h-4 w-4 stroke-[3]" />
                  </button>
                )}
              </div>
            )}

            {/* Form with Unique Colorful Sections and Top Spacing */}
            <form id="content-manager-form" onSubmit={handleSubmit} className="space-y-8 pt-2">
              {formError ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700 shadow-xs">
                  {formError}
                </div>
              ) : null}

              {sectionGroups.map((group, groupIdx) => {
                const theme = getSectionTheme(group.name);
                return (
                  <div
                    key={group.name}
                    id={`section-${groupIdx}`}
                    className={`group relative overflow-visible rounded-2xl border ${theme.borderColor} ${theme.cardBg} shadow-xs hover:shadow-md ${theme.hoverBorder} transition-all duration-300 scroll-mt-44`}
                  >
                    {/* Top Colorful Gradient Header Accent Line */}
                    <div className={`h-1.5 w-full bg-gradient-to-r ${theme.gradient} rounded-t-2xl`} />

                    <div className="p-7 md:p-8 pt-8">
                      {/* Section Header */}
                      <div className="flex items-start justify-between pb-5 mb-7 border-b border-gray-100 pt-1">
                        <div className="flex items-center gap-3.5">
                          <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${theme.iconBg} text-xl text-white shadow-md transition-transform group-hover:scale-105 duration-200`}>
                            {getSectionIcon(group.name)}
                          </span>
                          <div>
                            <h3 className="text-lg font-bold text-gray-900">{group.name}</h3>
                          </div>
                        </div>
                      </div>

                      {/* Grid of Fields */}
                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        {group.fields.map((field) => {
                          const isFullSpan =
                            field.type === "textarea" ||
                            field.type === "json" ||
                            field.type === "array-string" ||
                            field.type === "array-object" ||
                            field.type === "reference-array" ||
                            field.type === "section-order";

                          return (
                            <div key={field.name} className={isFullSpan ? "sm:col-span-2" : ""}>
                              {renderField(field)}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Form Actions Row (Inline at bottom of form, non-floating) */}
              <div className="flex items-center justify-end gap-3 pt-6 pb-12 border-t border-gray-200/80">
                <button
                  type="button"
                  onClick={handleOpenAdd}
                  className="rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors shadow-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-gradient-to-r from-primary via-[#6c5ce7] to-[#5657e8] px-7 py-2.5 text-sm font-bold text-white hover:brightness-110 active:scale-[0.99] disabled:opacity-50 transition-all shadow-md shadow-primary/30 flex items-center gap-2"
                >
                  {submitting ? "Saving..." : editingId ? "Update Changes" : "Save Entry"}
                </button>
              </div>
            </form>
          </div>
        )}

        {!isAdding && (
          <div className="overflow-x-auto rounded-lg border border-[#e8e2ff] bg-white shadow-sm">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-3 text-center text-xs font-bold uppercase tracking-wider text-gray-500 w-12">
                    #
                  </th>
                  <th className="px-3 py-3 text-left text-xs font-bold uppercase tracking-wider text-gray-500 w-16">
                    Preview
                  </th>
                  {reviewMode ? (
                    <>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">User Name</th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Service</th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Rating</th>
                    </>
                  ) : (
                    fields.slice(0, 2).map((field) => (
                      <th key={field.name} className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                        {field.label}
                      </th>
                    ))
                  )}
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 whitespace-nowrap">Last Updated</th>
                  <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500 min-w-[200px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {loading ? (
                  <tr><td colSpan={6} className="px-6 py-4 text-center text-sm text-gray-500">Loading...</td></tr>
                ) : pagedItems.length === 0 ? (
                  <tr><td colSpan={6} className="px-6 py-4 text-center text-sm text-gray-500">No items found.</td></tr>
                ) : (
                  pagedItems.map((item, index) => {
                    const rowNumber = (currentPage - 1) * PAGE_SIZE + index + 1;
                    const previewImg =
                      item.imageUrl ||
                      item.image ||
                      item.bannerImage ||
                      (Array.isArray(item.additionalImages) && item.additionalImages[0]) ||
                      (Array.isArray(item.gallery) && item.gallery[0]) ||
                      item.templeImage ||
                      null;

                    return (
                      <tr key={item._id}>
                        {/* S.No */}
                        <td className="px-3 py-4 text-center text-xs font-bold text-gray-400 w-12">
                          {rowNumber}
                        </td>

                        {/* Image Preview */}
                        <td className="px-3 py-4 text-left w-16">
                          {previewImg ? (
                            <div className="relative h-11 w-11 rounded-lg overflow-hidden border border-gray-200 bg-gray-50 shrink-0 shadow-2xs">
                              <Image
                                src={previewImg}
                                alt={item.title || "Preview"}
                                fill
                                unoptimized
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div className="h-11 w-11 rounded-lg border border-dashed border-gray-200 bg-gray-50 flex items-center justify-center text-[10px] font-bold text-gray-400 shrink-0">
                              No Img
                            </div>
                          )}
                        </td>

                        {reviewMode ? (
                          <>
                            <td className="px-6 py-4 text-sm text-gray-900">
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{item.name}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-700 max-w-[180px] truncate">{item.service || item.type || "—"}</td>
                            <td className="px-6 py-4 text-sm text-gray-700">{item.rating ? `${'★'.repeat(Number(item.rating))} (${item.rating})` : "—"}</td>
                          </>
                        ) : (
                          fields.slice(0, 2).map((field) => (
                            <td key={field.name} className="whitespace-nowrap px-6 py-4 text-sm text-gray-900 max-w-[200px] truncate">
                              {field.type === "url" && item[field.name] ? (
                                <div className="flex items-center">
                                  <Image src={item[field.name]} alt="" width={32} height={32} unoptimized className="h-8 w-8 rounded object-cover mr-2" />
                                  <span className="truncate max-w-[150px]">{item[field.name]}</span>
                                </div>
                              ) : (
                                <span className="whitespace-normal break-words max-w-[260px] block leading-snug" title={String(item[field.name] ?? "")}>{item[field.name]}</span>
                              )}
                            </td>
                          ))
                        )}
                        <td className="whitespace-nowrap px-6 py-4 text-xs text-gray-600">
                          {item.updatedAt || item.createdAt ? (
                            <div className="flex flex-col leading-tight">
                              {(type === "puja" || type === "homa") && item.lastModifiedBy && (
                                <span
                                  className="text-[11px] font-bold text-emerald-700 mb-0.5"
                                  title={item.lastModifiedByEmail || item.lastModifiedBy}
                                >
                                  {item.lastModifiedBy}
                                </span>
                              )}
                              <span className="font-semibold text-gray-800">
                                {new Date(item.updatedAt || item.createdAt).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </span>
                              <span className="text-[11px] text-gray-400 mt-0.5">
                                {new Date(item.updatedAt || item.createdAt).toLocaleTimeString("en-IN", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                  hour12: true,
                                })}
                              </span>
                            </div>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-right text-sm font-medium min-w-[200px]">
                          <div className="flex items-center justify-end gap-3">
                            {reviewMode ? (
                              <>
                                <button
                                  onClick={() => setViewingReview(item)}
                                  className="text-[#000000] hover:text-[#4647c4]"
                                  title="View review"
                                >
                                  <EyeIcon className="h-5 w-5" />
                                </button>
                                <button
                                  onClick={async () => {
                                    const nextStatus = item.approved ? false : true;
                                    const payload = { ...item, approved: nextStatus };
                                    delete payload._id;
                                    const res = await fetch(`/api/admin/content?type=${type}&id=${item._id}`, {
                                      method: "PUT",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify(payload),
                                    });
                                    if (res.ok) fetchItems();
                                  }}
                                  className={`rounded-md border px-2 py-1 text-xs font-semibold ${item.approved
                                    ? "border-red-300 text-red-600 hover:bg-red-50"
                                    : "border-green-400 text-green-700 hover:bg-green-50"
                                    }`}
                                >
                                  {item.approved ? "Unapprove" : "Approve"}
                                </button>
                                <button onClick={() => handleEdit(item)} className="text-[#000000] hover:text-[#4647c4]" aria-label="Edit review" title="Edit review">
                                  <PencilSquareIcon className="h-5 w-5" />
                                </button>
                                <button onClick={() => handleDelete(item._id)} className="text-red-600 hover:text-red-900" aria-label="Delete" title="Delete review">
                                  <TrashIcon className="h-5 w-5" />
                                </button>
                              </>
                            ) : (
                              <>
                                {(type === "puja" || type === "homa" || type === "home-banner" || type === "hero-banner" || type === "heroBanner") && (
                                  <>
                                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${item.status === "inactive" || item.isActive === false ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>
                                      {item.status === "inactive" || item.isActive === false ? "Inactive" : "Active"}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const isCurrentActive = item.isActive !== false && item.status !== "inactive";
                                        const nextStatus = isCurrentActive ? false : true;
                                        const payload = {
                                          ...item,
                                          isActive: nextStatus,
                                          status: isCurrentActive ? "inactive" : "active",
                                        };
                                        delete payload._id;
                                        delete payload.createdAt;
                                        delete payload.updatedAt;
                                        delete payload.__v;

                                        try {
                                          const res = await fetch(getEndpoint(type, item._id), {
                                            method: "PUT",
                                            headers: {
                                              "Content-Type": "application/json",
                                              ...getAdminAuthHeaders(),
                                            },
                                            credentials: "include",
                                            body: JSON.stringify(payload),
                                          });

                                          if (res.ok) {
                                            showToast(
                                              `Marked as ${isCurrentActive ? "Inactive" : "Active"} successfully!`,
                                              "success"
                                            );
                                            fetchItems();
                                          } else {
                                            const err = await res.json().catch(() => ({}));
                                            showToast(err.message || "Failed to update status", "error");
                                          }
                                        } catch (error: any) {
                                          showToast(error?.message || "Failed to update status", "error");
                                        }
                                      }}
                                      className="rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50 cursor-pointer"
                                    >
                                      Mark {item.isActive !== false && item.status !== "inactive" ? "Inactive" : "Active"}
                                    </button>
                                    {(type === "puja" || type === "homa") && (
                                      <a href={`/${type}/${item.slug || String(item.title || "").toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-")}`} target="_blank" rel="noreferrer" className="text-[#000000] hover:text-[#4647c4]" title={`View ${type}`}>
                                        <EyeIcon className="h-5 w-5" />
                                      </a>
                                    )}
                                  </>
                                )}
                                {type === "chadhava" && (
                                  <a href={`/chadhava/${item.slug || String(item.title || "").toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-")}`} target="_blank" rel="noreferrer" className="text-[#000000] hover:text-[#4647c4]" title="View chadhava">
                                    <EyeIcon className="h-5 w-5" />
                                  </a>
                                )}
                                <button onClick={() => handleEdit(item)} className="text-[#000000] hover:text-[#4647c4]" aria-label="Edit item">
                                  <PencilSquareIcon className="h-5 w-5" />
                                </button>
                                <button onClick={() => handleDelete(item._id)} className="text-red-600 hover:text-red-900" aria-label="Delete item">
                                  <TrashIcon className="h-5 w-5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            {/* Pagination */}
            <CommonPagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalCount={filteredItems.length}
              pageSize={PAGE_SIZE}
              itemName="entries"
              onPageChange={setCurrentPage}
            />
          </div>
        )}

      </div>

      {/* Review Detail Modal */}
      {viewingReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setViewingReview(null)}>
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div>
                  <p className="font-bold text-gray-900">{viewingReview.name}</p>
                  <p className="text-xs text-gray-500">{viewingReview.service || viewingReview.pujaName || viewingReview.type || ""}</p>
                </div>
              </div>
              <button onClick={() => setViewingReview(null)} className="text-gray-400 hover:text-gray-600 text-xl font-bold">×</button>
            </div>
            {viewingReview.rating && (
              <p className="text-yellow-500 text-lg mb-2">{'★'.repeat(Number(viewingReview.rating))}{'☆'.repeat(5 - Number(viewingReview.rating))}</p>
            )}
            {viewingReview.videoUrl ? (
              <video src={viewingReview.videoUrl} controls className="w-full rounded-lg mb-3" />
            ) : null}
            <p className="text-gray-700 text-sm leading-relaxed mb-4 whitespace-pre-wrap">{viewingReview.content}</p>
            <div className="flex items-center justify-between">
              <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${viewingReview.approved ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>
                {viewingReview.approved ? "Approved" : "Pending Approval"}
              </span>
              <button
                onClick={async () => {
                  const nextStatus = viewingReview.approved ? false : true;
                  const payload = { ...viewingReview, approved: nextStatus }; delete payload._id;
                  const res = await fetch(`${getAdminBaseApiUrl()}/api/admin/content?type=${type}&id=${viewingReview._id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
                  if (res.ok) { fetchItems(); setViewingReview({ ...viewingReview, approved: nextStatus }); }
                }}
                className={`rounded-md border px-4 py-1.5 text-sm font-semibold ${viewingReview.approved ? "border-red-300 text-red-600 hover:bg-red-50" : "border-green-400 text-green-700 hover:bg-green-50"
                  }`}
              >
                {viewingReview.approved ? "Unapprove" : "Approve"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Replace Confirmation Modal */}
      {replaceConflict && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 transform transition-all"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3.5 mb-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200/60">
                <ArrowPathIcon className="h-6 w-6 stroke-2" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Replace Existing Image?</h3>
                <p className="text-xs text-gray-500 font-medium">Image with this name already exists</p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 mb-5 space-y-2 text-xs">
              <div className="flex justify-between items-center text-gray-600">
                <span className="font-semibold text-gray-500">Target File:</span>
                <span className="font-mono font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                  {replaceConflict.filename}
                </span>
              </div>
              <p className="text-slate-600 leading-relaxed pt-1 border-t border-slate-200/60">
                Replacing this will overwrite the old image file directly on the server and update database records without creating any duplicate images.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setReplaceConflict(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const conflict = replaceConflict;
                  setReplaceConflict(null);
                  if (conflict) {
                    await uploadImageFile(conflict.file, conflict.key, conflict.label, {
                      overwrite: true,
                      onSuccess: conflict.onSuccess,
                    });
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 active:scale-95 rounded-xl shadow-sm transition-all"
              >
                <ArrowPathIcon className="h-4 w-4 stroke-2" />
                Yes, Replace Image
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


