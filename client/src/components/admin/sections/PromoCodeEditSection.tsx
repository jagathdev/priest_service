"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PromoCodeForm from "@/components/admin/common/PromoCodeForm";
import type { PromoCode } from "@/types/promoCode";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function PromoCodeEditSection({ params }: PageProps) {
  const { id } = use(params);
  const [promo, setPromo] = useState<PromoCode | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    const fetchPromo = async () => {
      try {
        const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://priestservices.astroved.com";
        const res = await fetch(`${baseUrl}/api/admin/promo-codes/${id}`, {
          credentials: "include",
        });
        if (res.ok) {
          const data = await res.json();
          setPromo(data?.data || data?.promo || data);
        }
      } catch (err) {
        console.error("Failed to fetch promo code:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchPromo();
  }, [id]);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[300px]">
        <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl">
      <div className="mb-8">
        <Link
          href="/admin/promo-codes"
          className="flex items-center text-sm font-bold text-gray-500 hover:text-success transition-colors w-fit"
        >
          <ArrowLeft className="w-4 h-4 mr-1" strokeWidth={2} />
          Back to Promo Codes
        </Link>
        <h1 className="mt-4 text-2xl font-bold text-[#2d2a6e]">Edit Promo Code</h1>
        <p className="mt-1 text-sm font-medium text-gray-500">
          Update promotional discount details.
        </p>
      </div>
      {promo ? (
        <PromoCodeForm promo={promo} />
      ) : (
        <div className="p-6 bg-white rounded-2xl border border-gray-200 text-sm text-gray-500">
          Promo code not found.
        </div>
      )}
    </div>
  );
}
