"use client";

import React, { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";

import UserLoginPage from "@/components/auth/UserLoginPage";
import AdminLogin from "@/components/auth/AdminLogin";
import SignupSection from "@/components/auth/SignupSection";
import OtpSection from "@/components/auth/OtpSection";

const AUTH_ROUTES: { path: string; component: React.ComponentType }[] = [
  { path: "login", component: UserLoginPage },
  { path: "admin-login", component: AdminLogin },
  { path: "signup", component: SignupSection },
  { path: "otp", component: OtpSection },
];

function AuthPageContent() {
  const searchParams = useSearchParams();
  const params = useParams();
  const slugParam = params?.slug;
  const slugPath = Array.isArray(slugParam) ? slugParam.join("/") : slugParam;
  const tab = slugPath || searchParams.get("tab") || "login";
  const matchedRoute = AUTH_ROUTES.find((r) => r.path === tab) || AUTH_ROUTES[0];
  const ActiveComponent = matchedRoute.component;

  return <ActiveComponent />;
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs font-bold text-gray-500">Loading...</div>}>
      <AuthPageContent />
    </Suspense>
  );
}
