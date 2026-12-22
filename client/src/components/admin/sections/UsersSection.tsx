"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  UserGroupIcon,
  CheckBadgeIcon,
  SparklesIcon,
  PencilSquareIcon,
  TrashIcon,
  CalendarDaysIcon,
  ClockIcon,
  ChevronDownIcon,
  XMarkIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  ArrowUturnLeftIcon,
} from "@heroicons/react/24/outline";
import CustomDateRangePicker from "@/components/admin/common/CustomDateRangePicker";
import { formatIndianPhoneNumber } from "@/lib/phoneFormatter";
import { CommonPagination, CommonSearchBar, CommonStatusBadge } from "@/components/admin/common";

interface DevoteeUser {
  _id: string;
  name: string;
  email: string;
  mobileNumber: string;
  whatsappNumber?: string;
  totalAmountSpent: number;
  totalOrdersCount?: number;
  status: "Active" | "Inactive";
  isVerified: boolean;
  isLoggedIn?: boolean;
  sessionStatus?: "Active" | "Offline";
  lastLoginAt?: string | null;
  sessionExpiresAt?: string | null;
  firstLoginAt?: string | null;
  utmSource?: string;
  utmCampaign?: string;
  referrer?: string;
  landingPage?: string;
  firstVisitedAt?: string | null;
  createdAt: string;
  deletedAt?: string | null;
  isDeleted?: boolean;
  addresses?: any[];
  orders?: any[];
}

interface StatsData {
  totalUsers: number;
  activeUsers: number;
  verifiedUsers?: number;
  currentlyLoggedIn?: number;
  trashUsers?: number;
  totalRevenue: number;
}

export default function UsersSection() {
  const router = useRouter();
  const [users, setUsers] = useState<DevoteeUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tabs: "active" (normal users) or "trash" (soft-deleted users)
  const [activeTab, setActiveTab] = useState<"active" | "trash">("active");

  // Selection state
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  // Stats
  const [stats, setStats] = useState<StatsData>({
    totalUsers: 0,
    activeUsers: 0,
    trashUsers: 0,
    totalRevenue: 0,
  });

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [sortBy, setSortBy] = useState("latest");
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  useEffect(() => {
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";
    fetch(`${baseUrl}/api/admin/me`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        setIsSuperAdmin((res?.data?.adminRole || "super_admin") === "super_admin");
      })
      .catch(() => setIsSuperAdmin(false));
  }, []);

  // Edit Modal State
  const [editingUser, setEditingUser] = useState<DevoteeUser | null>(null);
  const [editFormData, setEditFormData] = useState({
    name: "",
    email: "",
    mobileNumber: "",
    whatsappNumber: "",
    status: "Active",
  });
  const [savingUser, setSavingUser] = useState(false);
  const [modalError, setModalError] = useState("");

  // Create User Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createFormData, setCreateFormData] = useState({
    name: "",
    email: "",
    mobileNumber: "",
    whatsappNumber: "",
    isVerified: true,
  });
  const [creatingUser, setCreatingUser] = useState(false);
  const [createModalError, setCreateModalError] = useState("");

  const handleCreateUser = async () => {
    if (!createFormData.name.trim() || !createFormData.mobileNumber.trim()) {
      setCreateModalError("Name and mobile number are required");
      return;
    }
    setCreatingUser(true);
    setCreateModalError("");
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";
      const token = getAdminToken();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${baseUrl}/api/admin/users`, {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify(createFormData),
      });
      const resData = await res.json();
      if (!res.ok || !resData.success) {
        throw new Error(resData.message || "Failed to create user");
      }

      showToast("User created successfully!", "success");
      setIsCreateModalOpen(false);
      setCreateFormData({
        name: "",
        email: "",
        mobileNumber: "",
        whatsappNumber: "",
        isVerified: true,
      });
      fetchUsers();
    } catch (err: any) {
      setCreateModalError(err.message || "Failed to create user");
    } finally {
      setCreatingUser(false);
    }
  };

  // Confirmation Modal State (Soft Delete, Permanent Delete, Bulk Delete, Bulk Permanent Delete, Restore)
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    title: string;
    description: string;
    actionLabel: string;
    actionType: "soft-delete" | "permanent-delete" | "bulk-soft-delete" | "bulk-permanent-delete" | "restore" | "bulk-restore";
    targetUser?: DevoteeUser | null;
  }>({
    open: false,
    title: "",
    description: "",
    actionLabel: "",
    actionType: "soft-delete",
    targetUser: null,
  });
  const [modalProcessing, setModalProcessing] = useState(false);

  // Toast Notification
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const statusDropdownRef = useRef<HTMLDivElement>(null);
  const sortDropdownRef = useRef<HTMLDivElement>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(e.target as Node)) {
        setStatusDropdownOpen(false);
      }
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target as Node)) {
        setSortDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const getAdminToken = () => {
    try {
      const match = document.cookie.match(/(?:^|;\s*)adminToken=([^;]*)/);
      if (match) return match[1];
      return "";
    } catch {
      return "";
    }
  };

  // Fetch Users
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";
      const token = getAdminToken();
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: "10",
        search: search.trim(),
        sort: sortBy,
        trash: activeTab === "trash" ? "true" : "false",
      });
      if (statusFilter !== "All") {
        params.append("status", statusFilter);
      }
      if (fromDate) {
        params.append("fromDate", fromDate);
      }
      if (toDate) {
        params.append("toDate", toDate);
      }

      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${baseUrl}/api/admin/users?${params.toString()}`, {
        headers,
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error("Failed to load users list");
      }

      const resData = await res.json();
      if (resData.success && resData.data) {
        setUsers(resData.data.users || []);
        setTotalCount(resData.data.pagination?.total || 0);
        setTotalPages(resData.data.pagination?.totalPages || 1);
        if (resData.data.stats) {
          setStats(resData.data.stats);
        }
      }
    } catch (err: any) {
      setError(err.message || "Failed to fetch users");
    } finally {
      setLoading(false);
    }
  }, [currentPage, search, statusFilter, sortBy, fromDate, toDate, activeTab]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchUsers]);

  // Clear selections when changing tabs
  useEffect(() => {
    setSelectedUserIds([]);
    setCurrentPage(1);
  }, [activeTab]);

  // Selection handlers
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedUserIds(users.map((u) => u._id));
    } else {
      setSelectedUserIds([]);
    }
  };

  const handleSelectOne = (id: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const isAllSelected = users.length > 0 && selectedUserIds.length === users.length;
  const isPartiallySelected = selectedUserIds.length > 0 && selectedUserIds.length < users.length;

  // Open Edit Modal
  const handleOpenEdit = (user: DevoteeUser) => {
    setEditingUser(user);
    setEditFormData({
      name: user.name || "",
      email: user.email === "N/A" ? "" : user.email,
      mobileNumber: user.mobileNumber === "N/A" ? "" : user.mobileNumber,
      whatsappNumber: user.whatsappNumber || "",
      status: user.status || "Active",
    });
    setModalError("");
  };

  // Submit Edit
  const handleSaveEdit = async () => {
    if (!editingUser) return;
    if (!editFormData.name.trim()) {
      setModalError("User name is required");
      return;
    }
    if (!editFormData.mobileNumber.trim()) {
      setModalError("Mobile number is required");
      return;
    }

    setSavingUser(true);
    setModalError("");
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";
      const token = getAdminToken();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${baseUrl}/api/admin/users/${editingUser._id}`, {
        method: "PUT",
        headers,
        credentials: "include",
        body: JSON.stringify({
          name: editFormData.name.trim(),
          email: editFormData.email.trim(),
          mobileNumber: editFormData.mobileNumber.trim(),
          whatsappNumber: editFormData.whatsappNumber.trim(),
          isVerified: editFormData.status === "Active",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to update user");
      }

      showToast("User details updated successfully", "success");
      setEditingUser(null);
      fetchUsers();
    } catch (err: any) {
      setModalError(err.message || "Error updating user");
    } finally {
      setSavingUser(false);
    }
  };

  // Execute confirmation modal actions
  const handleExecuteModalAction = async () => {
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";
    const token = getAdminToken();
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    setModalProcessing(true);
    try {
      if (confirmModal.actionType === "soft-delete" && confirmModal.targetUser) {
        const res = await fetch(`${baseUrl}/api/admin/users/${confirmModal.targetUser._id}`, {
          method: "DELETE",
          headers,
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "Failed to move user to trash");
        showToast("User moved to trash successfully", "success");
      } else if (confirmModal.actionType === "bulk-soft-delete") {
        const res = await fetch(`${baseUrl}/api/admin/users/bulk-delete`, {
          method: "POST",
          headers,
          credentials: "include",
          body: JSON.stringify({ userIds: selectedUserIds }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "Failed to move selected users to trash");
        showToast(`${selectedUserIds.length} user(s) moved to trash`, "success");
        setSelectedUserIds([]);
      } else if (confirmModal.actionType === "restore" && confirmModal.targetUser) {
        const res = await fetch(`${baseUrl}/api/admin/users/${confirmModal.targetUser._id}/restore`, {
          method: "PUT",
          headers,
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "Failed to restore user");
        showToast("User restored successfully", "success");
      } else if (confirmModal.actionType === "bulk-restore") {
        const res = await fetch(`${baseUrl}/api/admin/users/bulk-restore`, {
          method: "POST",
          headers,
          credentials: "include",
          body: JSON.stringify({ userIds: selectedUserIds }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "Failed to restore users");
        showToast(`${selectedUserIds.length} user(s) restored successfully`, "success");
        setSelectedUserIds([]);
      } else if (confirmModal.actionType === "permanent-delete" && confirmModal.targetUser) {
        const res = await fetch(`${baseUrl}/api/admin/users/${confirmModal.targetUser._id}/permanent`, {
          method: "DELETE",
          headers,
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "Failed to permanently delete user");
        showToast("User permanently deleted", "success");
      } else if (confirmModal.actionType === "bulk-permanent-delete") {
        const res = await fetch(`${baseUrl}/api/admin/users/bulk-permanent-delete`, {
          method: "POST",
          headers,
          credentials: "include",
          body: JSON.stringify({ userIds: selectedUserIds }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "Failed to permanently delete users");
        showToast(`${selectedUserIds.length} user(s) permanently deleted`, "success");
        setSelectedUserIds([]);
      }

      setConfirmModal({ ...confirmModal, open: false });
      fetchUsers();
    } catch (err: any) {
      showToast(err.message || "Action failed", "error");
    } finally {
      setModalProcessing(false);
    }
  };

  const formatDate = (isoString?: string) => {
    if (!isoString) return { datePart: "N/A", timePart: "" };
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return { datePart: "N/A", timePart: "" };
    const datePart = d.toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const timePart = d.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).toLowerCase();
    return { datePart, timePart };
  };

  const formatReferrerDomain = (ref?: string): string => {
    if (!ref || ref === "-" || ref === "Direct") return "-";
    try {
      const url = new URL(ref);
      return url.hostname.replace(/^www\./, "");
    } catch {
      return ref.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0] || "-";
    }
  };

  const getAvatarBg = (name: string, index: number) => {
    const colors = [
      "bg-purple-100 text-purple-700",
      "bg-pink-100 text-pink-700",
      "bg-blue-100 text-blue-700",
      "bg-emerald-100 text-emerald-700",
      "bg-amber-100 text-amber-700",
      "bg-cyan-100 text-cyan-700",
      "bg-indigo-100 text-indigo-700",
    ];
    let code = 0;
    for (let i = 0; i < (name || "").length; i++) {
      code += name.charCodeAt(i);
    }
    return colors[(code + index) % colors.length];
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-xl text-xs font-bold text-white transition-all transform animate-in slide-in-from-bottom-5 ${toast.type === "success" ? "bg-emerald-600" : "bg-red-600"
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

      {/* Top Header & Search Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Search using CommonSearchBar */}
        <CommonSearchBar
          value={search}
          onChange={(val) => {
            setSearch(val);
            setCurrentPage(1);
          }}
          placeholder="Search by name, email, or mobile..."
        />

        {/* Action Controls & Tab Pills */}
        <div className="flex flex-wrap items-center gap-3 justify-end">
          <button
            type="button"
            onClick={() => {
              setCreateModalError("");
              setIsCreateModalOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
          >
            + Add User
          </button>
          {/* Active vs Trash Tab Toggle */}
          <div className="flex items-center bg-gray-100 p-1 rounded-xl border border-gray-200 shadow-2xs">
            <button
              type="button"
              onClick={() => setActiveTab("active")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === "active"
                ? "bg-white text-gray-900 shadow-xs"
                : "text-gray-600 hover:text-gray-900"
                }`}
            >
              All Users ({stats.totalUsers})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("trash")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === "trash"
                ? "bg-red-50 text-red-700 shadow-xs"
                : "text-gray-600 hover:text-red-600"
                }`}
            >
              <TrashIcon className="w-3.5 h-3.5" />
              <span>Trash ({stats.trashUsers || 0})</span>
            </button>
          </div>

          {/* Date Range Filter Button */}
          <CustomDateRangePicker
            startDate={fromDate}
            endDate={toDate}
            onChange={(start, end) => {
              setFromDate(start);
              setToDate(end);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      {/* Stats Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Currently Logged-in Users */}
        <div className="bg-white rounded-2xl border border-gray-150 p-5 flex items-center gap-4 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 relative">
            <UserGroupIcon className="w-6 h-6" />
            <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="block text-xs font-semibold text-gray-500">Currently Logged In</span>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded-full border border-emerald-200">
                7 Days Active
              </span>
            </div>
            <span className="text-2xl font-black text-gray-900 tracking-tight">
              {(stats.currentlyLoggedIn ?? 0).toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        {/* Verified Users */}
        <div className="bg-white rounded-2xl border border-gray-150 p-5 flex items-center gap-4 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckBadgeIcon className="w-6 h-6" />
          </div>
          <div>
            <span className="block text-xs font-semibold text-gray-500">Verified Users</span>
            <span className="text-2xl font-black text-gray-900 tracking-tight">
              {(stats.verifiedUsers ?? stats.activeUsers ?? stats.totalUsers ?? 0).toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        {/* Total Revenue (Super Admin Only) */}
        {isSuperAdmin && (
          <div className="bg-white rounded-2xl border border-gray-150 p-5 flex items-center gap-4 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              <SparklesIcon className="w-6 h-6" />
            </div>
            <div>
              <span className="block text-xs font-semibold text-gray-500">Total Revenue (All Users)</span>
              <span className="text-2xl font-black text-gray-900 tracking-tight">
                ₹ {stats.totalRevenue.toLocaleString("en-IN")}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-gray-150 shadow-xs overflow-hidden">
        {/* Filters Top Bar inside Card */}
        <div className="p-4 sm:px-6 sm:py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-gray-500">
              Showing {users.length > 0 ? (currentPage - 1) * 10 + 1 : 0} to{" "}
              {Math.min(currentPage * 10, totalCount)} of {totalCount}{" "}
              {activeTab === "trash" ? "trash users" : "users"}
            </span>
            {activeTab === "trash" && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-100 text-red-700">
                TRASH SECTION
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {/* Filter by Status */}
            <div className="relative" ref={statusDropdownRef}>
              <button
                type="button"
                onClick={() => setStatusDropdownOpen(!statusDropdownOpen)}
                className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3.5 py-1.5 text-xs font-bold text-gray-700 hover:border-gray-300 transition cursor-pointer"
              >
                <span>{statusFilter === "All" ? "All Users" : `${statusFilter} Users`}</span>
                <ChevronDownIcon className="w-3.5 h-3.5 text-gray-400" />
              </button>
              {statusDropdownOpen && (
                <div className="absolute right-0 mt-1 w-36 bg-white border border-gray-200 rounded-xl shadow-lg py-1.5 z-20">
                  {["All", "Active", "Inactive"].map((opt) => (
                    <button
                      key={opt}
                      onClick={() => {
                        setStatusFilter(opt);
                        setStatusDropdownOpen(false);
                        setCurrentPage(1);
                      }}
                      className={`w-full text-left px-3.5 py-1.5 text-xs font-semibold hover:bg-gray-50 cursor-pointer ${statusFilter === opt ? "text-emerald-600 bg-emerald-50/50" : "text-gray-700"
                        }`}
                    >
                      {opt === "All" ? "All Users" : opt}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Sort Dropdown */}
            <div className="relative" ref={sortDropdownRef}>
              <button
                type="button"
                onClick={() => setSortDropdownOpen(!sortDropdownOpen)}
                className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3.5 py-1.5 text-xs font-bold text-gray-700 hover:border-gray-300 transition cursor-pointer"
              >
                <span>
                  Sort by:{" "}
                  {sortBy === "latest"
                    ? "Latest"
                    : sortBy === "oldest"
                      ? "Oldest"
                      : sortBy === "name_asc"
                        ? "Name (A-Z)"
                        : "Name (Z-A)"}
                </span>
                <ChevronDownIcon className="w-3.5 h-3.5 text-gray-400" />
              </button>
              {sortDropdownOpen && (
                <div className="absolute right-0 mt-1 w-40 bg-white border border-gray-200 rounded-xl shadow-lg py-1.5 z-20">
                  {[
                    { id: "latest", label: "Latest" },
                    { id: "oldest", label: "Oldest" },
                    { id: "name_asc", label: "Name (A-Z)" },
                    { id: "name_desc", label: "Name (Z-A)" },
                  ].map((s) => (
                    <button
                      key={s.id}
                      onClick={() => {
                        setSortBy(s.id);
                        setSortDropdownOpen(false);
                        setCurrentPage(1);
                      }}
                      className={`w-full text-left px-3.5 py-1.5 text-xs font-semibold hover:bg-gray-50 cursor-pointer ${sortBy === s.id ? "text-emerald-600 bg-emerald-50/50" : "text-gray-700"
                        }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bulk Action Banner when one or more users are selected */}
        {selectedUserIds.length > 0 && (
          <div className="bg-emerald-50/80 border-b border-emerald-200/80 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-150">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-black">
                {selectedUserIds.length}
              </span>
              <span className="text-xs font-bold text-emerald-900">
                {selectedUserIds.length === 1 ? "1 user selected" : `${selectedUserIds.length} users selected`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedUserIds([])}
                className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 text-xs font-bold transition cursor-pointer"
              >
                Clear Selection
              </button>

              {activeTab === "active" ? (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmModal({
                      open: true,
                      title: `Move ${selectedUserIds.length} User(s) to Trash?`,
                      description: `Are you sure you want to move the selected ${selectedUserIds.length} user(s) to the Trash section? You can restore them anytime.`,
                      actionLabel: "Move to Trash",
                      actionType: "bulk-soft-delete",
                    })
                  }
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                  <span>Delete Selected ({selectedUserIds.length})</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmModal({
                        open: true,
                        title: `Restore ${selectedUserIds.length} User(s)?`,
                        description: `Restore the selected ${selectedUserIds.length} user(s) back to the active user list?`,
                        actionLabel: "Restore Users",
                        actionType: "bulk-restore",
                      })
                    }
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                  >
                    <ArrowUturnLeftIcon className="w-3.5 h-3.5" />
                    <span>Restore Selected ({selectedUserIds.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setConfirmModal({
                        open: true,
                        title: `Permanently Delete ${selectedUserIds.length} User(s)?`,
                        description: `WARNING: This will permanently delete the selected ${selectedUserIds.length} user(s) from the database. This action CANNOT be undone!`,
                        actionLabel: "Delete Permanently",
                        actionType: "bulk-permanent-delete",
                      })
                    }
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                  >
                    <TrashIcon className="w-3.5 h-3.5" />
                    <span>Delete Permanently ({selectedUserIds.length})</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Users Table */}
        <div className="w-full overflow-x-auto lg:overflow-x-hidden p-4">
          <table className="w-full min-w-[960px] lg:min-w-0 table-fixed text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/70 border-b border-gray-150 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                <th className="py-3.5 pl-5 pr-2 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = isPartiallySelected;
                    }}
                    onChange={handleSelectAll}
                    disabled={users.length === 0}
                    className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer disabled:cursor-not-allowed"
                  />
                </th>
                <th className="py-3.5 px-2 w-9 text-center">#</th>
                <th className="py-3.5 px-3 w-[19%]">User Name</th>
                <th className="py-3.5 px-3 w-[16%]">Email</th>
                <th className="py-3.5 px-3 w-[13%] whitespace-nowrap">Mobile Number</th>
                <th className="py-3.5 px-3 w-[20%] whitespace-nowrap">Source / Referral</th>
                <th className="py-3.5 px-3 w-[9%] whitespace-nowrap">Total Spent</th>
                <th className="py-3.5 px-3 w-[14%] whitespace-nowrap">
                  {activeTab === "trash" ? "Deleted On" : "Last Login"}
                </th>
                <th className="py-3.5 pr-5 pl-3 text-center w-20">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs font-medium text-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-gray-400">
                    <div className="inline-flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                      <span>Loading registered users...</span>
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-red-500">
                    {error}
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-gray-400">
                    {activeTab === "trash"
                      ? "Trash is empty. No deleted users found."
                      : "No users found matching the criteria."}
                  </td>
                </tr>
              ) : (
                users.map((u, idx) => {
                  const initial = (u.name || "D").charAt(0).toUpperCase();
                  const avatarColor = getAvatarBg(u.name, idx);
                  const rowNumber = (currentPage - 1) * 10 + idx + 1;
                  const isChecked = selectedUserIds.includes(u._id);

                  return (
                    <tr
                      key={u._id}
                      onClick={() => router.push(`/admin/users/${u._id}`)}
                      className={`hover:bg-emerald-50/40 transition-colors duration-150 cursor-pointer ${isChecked ? "bg-emerald-50/60" : ""
                        }`}
                    >
                      <td className="py-4 pl-6 pr-2 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleSelectOne(u._id)}
                          className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                      </td>

                      <td className="py-4 px-2 text-center text-gray-400 font-bold text-xs">
                        {rowNumber}
                      </td>

                      <td className="py-4 px-3">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${avatarColor}`}
                          >
                            {initial}
                          </div>
                          <div className="flex flex-col min-w-0 max-w-[180px]">
                            <div className="flex items-start gap-1.5 flex-wrap">
                              <span
                                className="font-bold text-gray-900 leading-snug break-all line-clamp-2"
                                title={u.name || ""}
                              >
                                {u.name || ""}
                              </span>
                              <CommonStatusBadge
                                status={u.isLoggedIn ? "Active" : "Offline"}
                              />
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-3 text-gray-600 break-words max-w-[170px]">
                        {u.email && u.email !== "N/A" ? (
                          <span className="break-all leading-tight">{u.email}</span>
                        ) : (
                          <span className="text-gray-400 italic">Not Provided</span>
                        )}
                      </td>

                      <td className="py-4 px-3 whitespace-nowrap">
                        <div className="font-semibold text-gray-800 whitespace-nowrap">
                          {u.mobileNumber && u.mobileNumber !== "N/A"
                            ? formatIndianPhoneNumber(u.mobileNumber)
                            : <span className="text-gray-400 italic">Not Provided</span>}
                        </div>
                        {(() => {
                          const mob = u.mobileNumber || "";
                          const wa = u.whatsappNumber || "";
                          const cleanMob = mob.replace(/\D/g, "");
                          const cleanWa = wa.replace(/\D/g, "");
                          const isSame = cleanMob && cleanWa && (cleanMob === cleanWa || cleanMob.endsWith(cleanWa) || cleanWa.endsWith(cleanMob));

                          if (!isSame && wa) {
                            return (
                              <div className="flex items-center gap-1 text-[11px] text-emerald-700 font-semibold mt-0.5 whitespace-nowrap">
                                <span className="text-[9px] bg-emerald-50 px-1 py-0.2 rounded border border-emerald-200 font-bold shrink-0">WA</span>
                                <span className="whitespace-nowrap">{formatIndianPhoneNumber(wa)}</span>
                              </div>
                            );
                          }
                          return null;
                        })()}
                      </td>

                      <td className="py-4 px-3 whitespace-nowrap">
                        {(() => {
                          const src = u.utmSource && u.utmSource !== "-" ? u.utmSource : "";
                          const refDomain = formatReferrerDomain(u.referrer);
                          const landing = u.landingPage && u.landingPage !== "-" ? u.landingPage : "";

                          let badgeStyle = "bg-gray-100 text-gray-700 border-gray-200";
                          if (src) {
                            const lower = src.toLowerCase();
                            if (lower.includes("google")) badgeStyle = "bg-blue-50 text-blue-700 border-blue-200";
                            else if (lower.includes("facebook") || lower.includes("fb")) badgeStyle = "bg-indigo-50 text-indigo-700 border-indigo-200";
                            else if (lower.includes("instagram")) badgeStyle = "bg-pink-50 text-pink-700 border-pink-200";
                            else if (lower.includes("whatsapp")) badgeStyle = "bg-emerald-50 text-emerald-700 border-emerald-200";
                            else if (lower.includes("youtube")) badgeStyle = "bg-red-50 text-red-700 border-red-200";
                          }

                          return (
                            <div className="space-y-1 max-w-[200px]">
                              <div className="flex items-center gap-1.5">
                                {src ? (
                                  <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${badgeStyle}`}>
                                    {src}
                                  </span>
                                ) : (
                                  <span className="text-gray-400 font-bold text-xs">-</span>
                                )}
                              </div>

                              <div className="flex items-center gap-1 text-[10.5px] text-gray-500" title={u.referrer && u.referrer !== "-" ? u.referrer : "No referrer"}>
                                <span className="text-gray-400 font-medium">Ref:</span>
                                {refDomain !== "-" ? (
                                  <span className="font-semibold text-gray-700 truncate max-w-[140px]">{refDomain}</span>
                                ) : (
                                  <span className="text-gray-400">-</span>
                                )}
                              </div>

                              <div className="flex items-start gap-1 text-[10px] text-gray-500 font-mono max-w-[200px]" title={landing || "No landing page recorded"}>
                                <span className="text-gray-400 font-medium font-sans shrink-0">Page:</span>
                                {landing ? (
                                  <span className="break-all text-gray-700 leading-tight line-clamp-3">{landing}</span>
                                ) : (
                                  <span className="text-gray-400">-</span>
                                )}
                              </div>

                              {u.utmCampaign && (
                                <div className="text-[10px] font-semibold text-gray-600 max-w-[150px] truncate" title={u.utmCampaign}>
                                  {u.utmCampaign}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </td>

                      <td className="py-4 px-3 font-extrabold text-gray-900 whitespace-nowrap">
                        ₹ {u.totalAmountSpent.toLocaleString("en-IN")}
                      </td>

                      <td className="py-4 px-3 text-gray-500 font-medium whitespace-nowrap">
                        {(() => {
                          const timeInfo = formatDate(activeTab === "trash" ? u.deletedAt || u.createdAt : (u.lastLoginAt || u.createdAt));
                          return (
                            <div className="space-y-0.5">
                              <div className="font-bold text-gray-900 flex items-center gap-1">
                                <CalendarDaysIcon className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                <span>{timeInfo.datePart}</span>
                              </div>
                              {timeInfo.timePart && (
                                <div className="text-[11px] font-semibold text-gray-500 flex items-center gap-1">
                                  <ClockIcon className="w-3 h-3 text-gray-400 shrink-0" />
                                  <span>{timeInfo.timePart}</span>
                                </div>
                              )}
                              {activeTab !== "trash" && u.createdAt && (
                                <div className="text-[10px] text-gray-400 pt-0.5">
                                  First: {formatDate(u.createdAt).datePart} {formatDate(u.createdAt).timePart}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </td>

                      <td className="py-4 pr-6 pl-3 text-center" onClick={(e) => e.stopPropagation()}>
                        {activeTab === "active" ? (
                          isSuperAdmin ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(u)}
                                title="Edit user"
                                className="w-8 h-8 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                              >
                                <PencilSquareIcon className="w-4 h-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmModal({
                                    open: true,
                                    title: "Move User to Trash?",
                                    description: `Are you sure you want to move ${u.name} to the Trash? Devotee account will be moved to trash and can be restored anytime.`,
                                    actionLabel: "Move to Trash",
                                    actionType: "soft-delete",
                                    targetUser: u,
                                  })
                                }
                                title="Move to trash"
                                className="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                              >
                                <TrashIcon className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs font-semibold text-gray-400">View Only</span>
                          )
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmModal({
                                  open: true,
                                  title: "Restore User?",
                                  description: `Restore devotee account for ${u.name}? They will be moved back to the active users list.`,
                                  actionLabel: "Restore User",
                                  actionType: "restore",
                                  targetUser: u,
                                })
                              }
                              title="Restore user"
                              className="w-8 h-8 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-600 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                            >
                              <ArrowUturnLeftIcon className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setConfirmModal({
                                  open: true,
                                  title: "Permanently Delete User?",
                                  description: `WARNING: Are you sure you want to permanently delete ${u.name}? This will remove all their records from the database and CANNOT be undone.`,
                                  actionLabel: "Delete Permanently",
                                  actionType: "permanent-delete",
                                  targetUser: u,
                                })
                              }
                              title="Delete permanently"
                              className="w-8 h-8 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Common Pagination Footer */}
        <CommonPagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalCount={totalCount}
          pageSize={10}
          itemName={activeTab === "trash" ? "trash users" : "users"}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-150 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-gray-150">
              <h3 className="text-base font-bold text-gray-900">Edit User Details</h3>
              <button
                onClick={() => setEditingUser(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition cursor-pointer"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {modalError}
              </div>
            )}

            <div className="mt-4 space-y-4 text-left">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  User Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editFormData.name}
                  onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500"
                  placeholder="Enter full name"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={editFormData.email}
                  onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500"
                  placeholder="user@example.com"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Mobile Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={editFormData.mobileNumber}
                  onChange={(e) => setEditFormData({ ...editFormData, mobileNumber: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500"
                  placeholder="10-digit mobile number"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Status
                </label>
                <select
                  value={editFormData.status}
                  onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500 bg-white"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 pt-3 border-t border-gray-150">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingUser}
                onClick={handleSaveEdit}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm disabled:opacity-60 cursor-pointer"
              >
                {savingUser ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal (Single & Bulk Delete/Restore) */}
      {confirmModal.open && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-150 text-center animate-in fade-in zoom-in-95 duration-200">
            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4 ${confirmModal.actionType.includes("restore")
                ? "bg-emerald-50 text-emerald-600"
                : "bg-red-50 text-red-600"
                }`}
            >
              {confirmModal.actionType.includes("restore") ? (
                <ArrowUturnLeftIcon className="w-6 h-6" />
              ) : (
                <TrashIcon className="w-6 h-6" />
              )}
            </div>
            <h3 className="text-base font-bold text-gray-900 mb-1.5">
              {confirmModal.title}
            </h3>
            <p className="text-xs text-gray-500 mb-6 leading-relaxed">
              {confirmModal.description}
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={modalProcessing}
                onClick={() => setConfirmModal({ ...confirmModal, open: false })}
                className="flex-1 px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 transition disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={modalProcessing}
                onClick={handleExecuteModalAction}
                className={`flex-1 px-4 py-2 rounded-xl text-white text-xs font-bold transition shadow-sm disabled:opacity-60 cursor-pointer ${confirmModal.actionType.includes("restore")
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-red-600 hover:bg-red-700"
                  }`}
              >
                {modalProcessing ? "Processing..." : confirmModal.actionLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create User Modal (Manual, No OTP) */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-gray-150">
            <div className="flex items-center justify-between pb-3 border-b border-gray-150">
              <div>
                <h3 className="text-base font-bold text-gray-900">Create New User</h3>
                <p className="text-[11px] text-gray-500 mt-0.5">Manual devotee registration without OTP</p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-lg font-bold cursor-pointer"
              >
                ×
              </button>
            </div>

            {createModalError && (
              <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {createModalError}
              </div>
            )}

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={createFormData.name}
                  onChange={(e) => setCreateFormData({ ...createFormData, name: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500"
                  placeholder="Enter full name"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Mobile Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={createFormData.mobileNumber}
                  onChange={(e) => setCreateFormData({ ...createFormData, mobileNumber: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500"
                  placeholder="10-digit mobile number"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">WhatsApp Number</label>
                <input
                  type="tel"
                  value={createFormData.whatsappNumber}
                  onChange={(e) => setCreateFormData({ ...createFormData, whatsappNumber: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500"
                  placeholder="Defaults to mobile number if blank"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">Email Address</label>
                <input
                  type="email"
                  value={createFormData.email}
                  onChange={(e) => setCreateFormData({ ...createFormData, email: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-900 outline-none focus:border-emerald-500"
                  placeholder="user@example.com"
                />
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={createFormData.isVerified}
                  onChange={(e) => setCreateFormData({ ...createFormData, isVerified: e.target.checked })}
                  className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-xs font-bold text-gray-700">Mark as Verified Account</span>
              </label>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 pt-3 border-t border-gray-150">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={creatingUser}
                onClick={handleCreateUser}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm disabled:opacity-60 cursor-pointer"
              >
                {creatingUser ? "Creating..." : "Create User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
