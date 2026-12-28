"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HomeIcon,
  SparklesIcon,
  FireIcon,
  ShoppingBagIcon,
  ArrowLeftOnRectangleIcon,
  UserCircleIcon,
  Bars3Icon,
  XMarkIcon,
  PhotoIcon,
  TagIcon,
  UserGroupIcon,
  UserPlusIcon,
  ChatBubbleBottomCenterTextIcon,
  ArrowDownTrayIcon,
  EnvelopeIcon,
  GlobeAltIcon,
  ArrowTopRightOnSquareIcon,
} from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { apiClient } from "@/services/api";

const menuItems = [
  { name: "Dashboard", href: "/admin", icon: HomeIcon, key: "dashboard" },
  { name: "Users", href: "/admin/users", icon: UserGroupIcon, key: "users" },
  { name: "Media Gallery", href: "/admin/images", icon: PhotoIcon, key: "media" },
  { name: "Home Banners", href: "/admin/home-banners", icon: PhotoIcon, key: "banners" },
  { name: "Pujas", href: "/admin/pujas", icon: SparklesIcon, key: "pujas" },
  { name: "Homas", href: "/admin/homas", icon: FireIcon, key: "homas" },
  { name: "Orders & Bookings", href: "/admin/orders", icon: ShoppingBagIcon, key: "orders" },
  { name: "Pre-Orders / Interest", href: "/admin/pre-orders", icon: UserPlusIcon, key: "pre-orders" },
  // { name: "Visitor Analytics", href: "/admin/visitors", icon: ChartBarIcon, key: "visitors" },
  { name: "Promo Codes", href: "/admin/promo-codes", icon: TagIcon, key: "promo-codes" },
  { name: "Service Dispatch", href: "/admin/service-dispatch", icon: ArrowDownTrayIcon, key: "service-dispatch" },
  { name: "Email Alerts", href: "/admin/notifications", icon: EnvelopeIcon, key: "notifications" },
  { name: "Customer Queries", href: "/admin/customer-queries", icon: ChatBubbleBottomCenterTextIcon, key: "customer-queries" },
  { name: "Feedbacks", href: "/admin/feedback", icon: ChatBubbleBottomCenterTextIcon, key: "feedback" },
  { name: "Admin Users", href: "/admin/admins", icon: UserCircleIcon, key: "admins", superAdminOnly: true },
];

function getAdminClaims(): { adminRole: string; permissions: string[] } {
  if (typeof window === "undefined") {
    return { adminRole: "super_admin", permissions: [] };
  }
  try {
    let token = localStorage.getItem("adminToken") || "";
    if (!token && document.cookie) {
      const m = document.cookie.match(/(?:^|;\s*)adminToken=([^;]+)/);
      if (m) token = decodeURIComponent(m[1]);
    }
    if (!token) return { adminRole: "super_admin", permissions: [] };
    const parts = token.split(".");
    if (parts.length < 2) return { adminRole: "super_admin", permissions: [] };
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    return {
      adminRole: payload.adminRole || "super_admin",
      permissions: Array.isArray(payload.permissions) ? payload.permissions : [],
    };
  } catch {
    return { adminRole: "super_admin", permissions: [] };
  }
}

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [claims, setClaims] = useState<{
    adminRole: string;
    permissions: string[];
    name: string;
    email: string;
    loaded: boolean;
  }>({
    adminRole: "admin",
    permissions: [],
    name: "",
    email: "",
    loaded: false,
  });

  useEffect(() => {
    apiClient("/api/admin/me", { method: "GET" })
      .then((res) => {
        if (res?.data) {
          const role = res.data.adminRole || "super_admin";
          const perms: string[] = Array.isArray(res.data.permissions) ? res.data.permissions : [];
          setClaims({
            adminRole: role,
            permissions: perms,
            name: res.data.name || "",
            email: res.data.email || "",
            loaded: true,
          });
          if (role !== "super_admin") {
            const currentItem = menuItems.find(
              (item) => item.href !== "/admin" && pathname.startsWith(item.href)
            );
            const isAllowed =
              pathname === "/admin"
                ? perms.includes("dashboard")
                : !currentItem ||
                  (!(currentItem as { superAdminOnly?: boolean }).superAdminOnly &&
                    perms.includes(currentItem.key));
            if (!isAllowed) {
              const firstAllowed = menuItems.find(
                (item) => !(item as { superAdminOnly?: boolean }).superAdminOnly && perms.includes(item.key)
              );
              if (firstAllowed) router.replace(firstAllowed.href);
            }
          }
        } else {
          setClaims({ ...getAdminClaims(), name: "", email: "", loaded: true });
        }
      })
      .catch(() => {
        setClaims({ ...getAdminClaims(), name: "", email: "", loaded: true });
      });
  }, [pathname, router]);

  const visibleMenuItems = menuItems.filter((item) => {
    if (!claims.loaded) return false;
    if (claims.adminRole === "super_admin") return true;
    if ((item as { superAdminOnly?: boolean }).superAdminOnly) return false;
    return claims.permissions.includes(item.key);
  });

  const handleLogout = () => {
    document.cookie = "adminToken=; path=/; max-age=0; SameSite=Lax";
    try {
      localStorage.removeItem("adminToken");
    } catch { }
    router.push("/admin/login");
  };

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="md:hidden flex items-center justify-between bg-success px-4 py-3 text-white shadow-md z-40 relative">
        <span className="font-bold text-lg">Admin Panel</span>
        <button onClick={() => setIsOpen(true)} className="p-1 hover:bg-white/10 rounded-md transition-colors">
          <Bars3Icon className="h-7 w-7" />
        </button>
      </div>

      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden transition-opacity"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <div className={`fixed inset-y-0 left-0 z-50 flex h-full w-64 flex-col border-r border-gray-200 bg-white transform transition-transform duration-300 ease-in-out md:static md:translate-x-0 ${isOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="relative">
          <div className="flex flex-col items-center justify-center border-b border-gray-100 bg-success py-6 px-4 text-center">
            <div className="bg-white/20 p-2 rounded-full mb-2">
              <UserCircleIcon className="h-10 w-10 text-white" />
            </div>
            <span className="text-base font-extrabold text-white tracking-wide truncate max-w-full">
              {claims.name || "Admin"}
            </span>
            {claims.email && (
              <span className="text-[11px] text-white/85 font-medium truncate max-w-full">
                {claims.email}
              </span>
            )}
          </div>

          <button
            className="md:hidden absolute top-3 right-3 p-1.5 text-white/80 hover:bg-white/20 hover:text-white rounded-md transition-colors"
            onClick={() => setIsOpen(false)}
          >
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-4 overflow-y-auto">
          {visibleMenuItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setIsOpen(false)}
                className={`group flex items-center rounded-xl px-3 py-3 text-xs sm:text-sm font-bold transition-all ${isActive
                  ? "bg-[#e8f5e9] text-success"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  }`}
              >
                <item.icon
                  className={`mr-3 h-5 w-5 shrink-0 ${isActive ? "text-success" : "text-gray-400 group-hover:text-gray-600"
                    }`}
                  aria-hidden="true"
                />
                {item.name}
              </Link>
            );
          })}

          <button
            onClick={handleLogout}
            className="w-full group flex items-center rounded-xl px-3 py-3 text-xs sm:text-sm font-bold text-red-600 hover:bg-red-50 transition-colors mt-4"
          >
            <ArrowLeftOnRectangleIcon
              className="mr-3 h-5 w-5 shrink-0 text-red-500 group-hover:text-red-600"
              aria-hidden="true"
            />
            Logout
          </button>
        </nav>
        <div className="border-t border-gray-150 p-3 bg-gray-50/50">
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:border-emerald-500 hover:text-emerald-700 hover:shadow-xs transition-all duration-150 group"
          >
            <div className="flex items-center gap-2">
              <GlobeAltIcon className="w-4 h-4 text-emerald-600 group-hover:scale-110 transition-transform" />
              <span>Visit Website</span>
            </div>
            <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5 text-gray-400 group-hover:text-emerald-600 transition-colors" />
          </Link>
        </div>
      </div>
    </>
  );
}
