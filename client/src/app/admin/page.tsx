"use client";

import React, { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";

import DashboardSection from "@/components/admin/sections/DashboardSection";
import UsersSection from "@/components/admin/sections/UsersSection";
import VisitorsSection from "@/components/admin/sections/VisitorsSection";
import OrdersSection from "@/components/admin/sections/OrdersSection";
import ServiceDispatchSection from "@/components/admin/sections/ServiceDispatchSection";
import PreOrdersSection from "@/components/admin/sections/PreOrdersSection";
import PujasSection from "@/components/admin/sections/PujasSection";
import HomasSection from "@/components/admin/sections/HomasSection";
import HomeBannersSection from "@/components/admin/sections/HomeBannersSection";
import PaymentsSection from "@/components/admin/sections/PaymentsSection";
import PromoCodesSection from "@/components/admin/sections/PromoCodesSection";
import PromoCodeCreateSection from "@/components/admin/sections/PromoCodeCreateSection";
import PromoCodeEditSection from "@/components/admin/sections/PromoCodeEditSection";
import OrderDetailSection from "@/components/admin/sections/OrderDetailSection";
import UserDetailSection from "@/components/admin/sections/UserDetailSection";
import FeedbackSection from "@/components/admin/sections/FeedbackSection";
import CustomerQueriesSection from "@/components/admin/sections/CustomerQueriesSection";
import NotificationsSection from "@/components/admin/sections/NotificationsSection";
import ImagesSection from "@/components/admin/sections/ImagesSection";
import ProfileSection from "@/components/admin/sections/ProfileSection";
import AdminLoginSection from "@/components/auth/AdminLogin";
import AdminSkeleton from "@/components/admin/common/AdminSkeleton";

const ADMIN_ROUTES: { path: string; component: React.ComponentType }[] = [
  { path: "dashboard", component: DashboardSection },
  { path: "users", component: UsersSection },
  { path: "visitors", component: VisitorsSection },
  { path: "orders", component: OrdersSection },
  { path: "service-dispatch", component: ServiceDispatchSection },
  { path: "pre-orders", component: PreOrdersSection },
  { path: "pujas", component: PujasSection },
  { path: "homas", component: HomasSection },
  { path: "home-banners", component: HomeBannersSection },
  { path: "payments", component: PaymentsSection },
  { path: "promo-codes", component: PromoCodesSection },
  { path: "promo-codes/create", component: PromoCodeCreateSection },
  { path: "feedback", component: FeedbackSection },
  { path: "customer-queries", component: CustomerQueriesSection },
  { path: "notifications", component: NotificationsSection },
  { path: "images", component: ImagesSection },
  { path: "profile", component: ProfileSection },
  { path: "login", component: AdminLoginSection },
];

function AdminPageContent() {
  const searchParams = useSearchParams();
  const params = useParams();
  const slugParam = params?.slug;
  const slugPath = Array.isArray(slugParam) ? slugParam.join("/") : slugParam;
  const tab = slugPath || searchParams.get("tab") || "dashboard";

  if (/^orders\/[^/]+$/.test(tab)) {
    const id = tab.split("/")[1];
    return <OrderDetailSection params={Promise.resolve({ id })} />;
  }
  if (/^users\/[^/]+$/.test(tab)) {
    const id = tab.split("/")[1];
    return <UserDetailSection params={Promise.resolve({ id })} />;
  }
  if (/^promo-codes\/[^/]+\/edit$/.test(tab)) {
    const id = tab.split("/")[1];
    return <PromoCodeEditSection params={Promise.resolve({ id })} />;
  }

  const matchedRoute = ADMIN_ROUTES.find((r) => r.path === tab) || ADMIN_ROUTES[0];
  const ActiveComponent = matchedRoute.component;
  return <ActiveComponent />;
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminSkeleton variant="table" />}>
      <AdminPageContent />
    </Suspense>
  );
}
