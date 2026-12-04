"use client";

import React from "react";

interface AdminSkeletonProps {
  variant?: "dashboard" | "table";
}

export default function AdminSkeleton({ variant = "table" }: AdminSkeletonProps) {
  return (
    <div className="p-4 md:p-6 space-y-6 animate-pulse">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-56 bg-gray-200 rounded-lg" />
          <div className="h-3.5 w-72 bg-gray-200/80 rounded-md" />
        </div>
        <div className="flex items-center gap-3">
          <div className="h-9 w-28 bg-gray-200 rounded-xl" />
          <div className="h-9 w-28 bg-gray-200 rounded-xl" />
        </div>
      </div>

      {/* KPI Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 bg-gray-200 rounded" />
              <div className="w-9 h-9 bg-gray-100 rounded-xl" />
            </div>
            <div className="h-8 w-16 bg-gray-200 rounded-lg" />
            <div className="h-3 w-24 bg-gray-100 rounded" />
          </div>
        ))}
      </div>

      {variant === "dashboard" ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {[1, 2].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-gray-200 p-6 flex items-center justify-between">
                <div className="space-y-2.5">
                  <div className="h-3 w-28 bg-gray-200 rounded" />
                  <div className="h-8 w-14 bg-gray-200 rounded-lg" />
                  <div className="h-3 w-32 bg-gray-100 rounded" />
                </div>
                <div className="w-11 h-11 bg-gray-100 rounded-xl" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3.5">
                <div className="h-3 w-28 bg-gray-200 rounded" />
                <div className="h-8 w-14 bg-gray-200 rounded-lg" />
                <div className="h-3 w-36 bg-gray-100 rounded" />
              </div>
            ))}
          </div>
        </>
      ) : (
        /* Table Skeleton */
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-4">
            <div className="h-9 w-64 bg-gray-100 rounded-xl" />
            <div className="flex items-center gap-2">
              <div className="h-9 w-28 bg-gray-100 rounded-xl" />
              <div className="h-9 w-28 bg-gray-100 rounded-xl" />
            </div>
          </div>
          <div className="divide-y divide-gray-100">
            {[1, 2, 3, 4, 5, 6].map((row) => (
              <div key={row} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-gray-100" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-36 bg-gray-200 rounded" />
                    <div className="h-3 w-24 bg-gray-100 rounded" />
                  </div>
                </div>
                <div className="h-3.5 w-28 bg-gray-100 rounded hidden sm:block" />
                <div className="h-6 w-20 bg-gray-100 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
