"use client";

import React, { useState } from "react";
import {
  EyeIcon,
  ShieldCheckIcon,
  ShoppingBagIcon,
  CheckCircleIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import { DashboardMetricGraph } from "./types";

interface MetricGraphCardProps {
  data: DashboardMetricGraph;
  loading?: boolean;
  rightSummary?: React.ReactNode;
  channelShares?: { label: string; ratio: number; color: string }[];
}

const COLOR_MAP = {
  blue: {
    text: "text-blue-700",
    bgCard: "bg-white",
    borderCard: "border-blue-150 hover:border-blue-300 shadow-sm hover:shadow-md",
    iconBg: "bg-blue-50 text-blue-600 border border-blue-200/80 shadow-2xs",
    tagBg: "bg-blue-50/80 text-blue-700 border border-blue-200",
    barFill: "#bfdbfe",
    barHover: "#93c5fd",
    lineStroke: "#2563eb",
    dotFill: "#2563eb",
    gridColor: "#f1f5f9",
    tooltipBg: "bg-white",
    tooltipBorder: "border-blue-200",
    tooltipShadow: "shadow-[0_12px_28px_rgba(37,99,235,0.18)]",
    tooltipBadgeBg: "bg-blue-50 text-blue-700 border-blue-200",
    tooltipCountColor: "text-blue-600",
    caretBorder: "border-r border-b border-blue-200 bg-white",
  },
  purple: {
    text: "text-purple-700",
    bgCard: "bg-white",
    borderCard: "border-purple-150 hover:border-purple-300 shadow-sm hover:shadow-md",
    iconBg: "bg-purple-50 text-purple-600 border border-purple-200/80 shadow-2xs",
    tagBg: "bg-purple-50/80 text-purple-700 border border-purple-200",
    barFill: "#e9d5ff",
    barHover: "#d8b4fe",
    lineStroke: "#9333ea",
    dotFill: "#9333ea",
    gridColor: "#f1f5f9",
    tooltipBg: "bg-white",
    tooltipBorder: "border-purple-200",
    tooltipShadow: "shadow-[0_12px_28px_rgba(147,51,234,0.18)]",
    tooltipBadgeBg: "bg-purple-50 text-purple-700 border-purple-200",
    tooltipCountColor: "text-purple-600",
    caretBorder: "border-r border-b border-purple-200 bg-white",
  },
  orange: {
    text: "text-amber-800",
    bgCard: "bg-white",
    borderCard: "border-amber-150 hover:border-amber-300 shadow-sm hover:shadow-md",
    iconBg: "bg-amber-50 text-amber-700 border border-amber-200/80 shadow-2xs",
    tagBg: "bg-amber-50/80 text-amber-800 border border-amber-200",
    barFill: "#fed7aa",
    barHover: "#fdba74",
    lineStroke: "#ea580c",
    dotFill: "#ea580c",
    gridColor: "#f1f5f9",
    tooltipBg: "bg-white",
    tooltipBorder: "border-orange-200",
    tooltipShadow: "shadow-[0_12px_28px_rgba(234,88,12,0.18)]",
    tooltipBadgeBg: "bg-orange-50 text-orange-700 border-orange-200",
    tooltipCountColor: "text-orange-600",
    caretBorder: "border-r border-b border-orange-200 bg-white",
  },
  green: {
    text: "text-emerald-800",
    bgCard: "bg-white",
    borderCard: "border-emerald-150 hover:border-emerald-300 shadow-sm hover:shadow-md",
    iconBg: "bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-2xs",
    tagBg: "bg-emerald-50/80 text-emerald-800 border border-emerald-200",
    barFill: "#a7f3d0",
    barHover: "#6ee7b7",
    lineStroke: "#059669",
    dotFill: "#059669",
    gridColor: "#f1f5f9",
    tooltipBg: "bg-white",
    tooltipBorder: "border-emerald-200",
    tooltipShadow: "shadow-[0_12px_28px_rgba(5,150,105,0.18)]",
    tooltipBadgeBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
    tooltipCountColor: "text-emerald-600",
    caretBorder: "border-r border-b border-emerald-200 bg-white",
  },
  indigo: {
    text: "text-indigo-800",
    bgCard: "bg-white",
    borderCard: "border-indigo-150 hover:border-indigo-300 shadow-sm hover:shadow-md",
    iconBg: "bg-indigo-50 text-indigo-700 border border-indigo-200/80 shadow-2xs",
    tagBg: "bg-indigo-50/80 text-indigo-800 border border-indigo-200",
    barFill: "#c7d2fe",
    barHover: "#a5b4fc",
    lineStroke: "#4f46e5",
    dotFill: "#4f46e5",
    gridColor: "#f1f5f9",
    tooltipBg: "bg-white",
    tooltipBorder: "border-indigo-200",
    tooltipShadow: "shadow-[0_12px_28px_rgba(79,70,229,0.18)]",
    tooltipBadgeBg: "bg-indigo-50 text-indigo-700 border-indigo-200",
    tooltipCountColor: "text-indigo-600",
    caretBorder: "border-r border-b border-indigo-200 bg-white",
  },
};

export default function MetricGraphCard({ data, loading, rightSummary, channelShares }: MetricGraphCardProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const colors = COLOR_MAP[data.color] || COLOR_MAP.blue;
  const trend = data.trend && data.trend.length > 0 ? data.trend : [];

  // Icon selector based on metric color/type
  const renderIcon = () => {
    switch (data.color) {
      case "blue":
        return <EyeIcon className="w-6 h-6 text-blue-600" />;
      case "purple":
        return <ShieldCheckIcon className="w-6 h-6 text-purple-600" />;
      case "orange":
        return <ShoppingBagIcon className="w-6 h-6 text-amber-700" />;
      case "green":
        return <CheckCircleIcon className="w-6 h-6 text-emerald-600" />;
      case "indigo":
        return <UserGroupIcon className="w-6 h-6 text-indigo-600" />;
    }
  };

  // Big, spacious SVG Chart Geometry for 2x2 layout
  const svgWidth = 640;
  const svgHeight = 250;
  const marginLeft = 45;
  const marginRight = 22;
  const marginTop = 24;
  const marginBottom = 36;

  const chartWidth = svgWidth - marginLeft - marginRight;
  const chartHeight = svgHeight - marginTop - marginBottom;

  // Maximum value for scaling (at least 5 for empty or small data)
  const maxDataVal = Math.max(...trend.map((t) => t.count), 0);
  const yMax = maxDataVal === 0 ? 5 : Math.ceil(maxDataVal * 1.25);
  const yMid = Math.round(yMax / 2);

  // Compute points and bar layout
  const n = trend.length;
  const step = n > 1 ? chartWidth / n : chartWidth;
  const barWidth = Math.max(14, Math.min(36, step * 0.58));

  const points = trend.map((t, idx) => {
    const x = marginLeft + (idx + 0.5) * step;
    const yRatio = t.count / yMax;
    const y = marginTop + chartHeight - yRatio * chartHeight;
    return { ...t, x, y, barHeight: Math.max(6, yRatio * chartHeight) };
  });

  // Smooth SVG Path generator (Catmull-Rom or Monotone curve)
  const getSmoothPath = (pts: { x: number; y: number }[]): string => {
    if (pts.length === 0) return "";
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    if (pts.length === 2) return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;

    let path = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(i - 1, 0)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(i + 2, pts.length - 1)];

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }
    return path;
  };

  const linePath = getSmoothPath(points);

  // Determine which X-axis labels to display so they never overlap
  const getLabelInterval = (count: number) => {
    if (count <= 7) return 1;
    if (count <= 14) return 2;
    if (count <= 21) return 3;
    return 5;
  };
  const labelInterval = getLabelInterval(n);

  return (
    <div
      className={`rounded-3xl border ${colors.bgCard} ${colors.borderCard} p-6 sm:p-8 transition-all duration-200 flex flex-col justify-between relative group text-left`}
    >
      {/* ── Top Header Row ── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`text-xs sm:text-sm font-black tracking-wider uppercase px-3 py-1 rounded-xl ${colors.tagBg}`}>
            {data.prefix} · {data.title}
          </span>
        </div>
        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${colors.iconBg}`}>
          {renderIcon()}
        </div>
      </div>

      {/* ── Metric Count & Optional Revenue Pill ── */}
      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          {loading ? (
            <div className="h-12 w-36 bg-gray-100 rounded-xl animate-pulse" />
          ) : (
            <div className="text-4xl sm:text-5xl font-black text-gray-900 tracking-tight leading-none">
              {data.count.toLocaleString("en-IN")}
            </div>
          )}
          <div className="text-xs sm:text-sm text-gray-500 font-semibold mt-1.5">{data.subtitle}</div>
        </div>

        {/* Custom Right Summary (e.g., Direct vs Social/Referral Views) */}
        {rightSummary}

        {/* Revenue & Puja/Homa Breakdown for Completed Orders */}
        {data.revenue !== undefined && (
          <div className="flex flex-wrap items-center gap-2">
            {(data as any).pujaBookings !== undefined && (
              <div className="bg-teal-50/90 border border-teal-200/90 rounded-2xl px-3.5 py-2 text-center shadow-2xs">
                <span className="text-[10px] font-extrabold text-teal-800 uppercase tracking-wider block">
                  Pujas ({(data as any).pujaBookings ?? 0})
                </span>
                <div className="text-sm font-black text-teal-700 font-mono mt-0.5">
                  ₹{((data as any).pujaRevenue ?? 0).toLocaleString("en-IN")}
                </div>
              </div>
            )}
            {(data as any).homaBookings !== undefined && (
              <div className="bg-indigo-50/90 border border-indigo-200/90 rounded-2xl px-3.5 py-2 text-center shadow-2xs">
                <span className="text-[10px] font-extrabold text-indigo-800 uppercase tracking-wider block">
                  Homas ({(data as any).homaBookings ?? 0})
                </span>
                <div className="text-sm font-black text-indigo-700 font-mono mt-0.5">
                  ₹{((data as any).homaRevenue ?? 0).toLocaleString("en-IN")}
                </div>
              </div>
            )}
            <div className="bg-emerald-50/90 border border-emerald-200/90 rounded-2xl px-4 py-2.5 text-right shadow-2xs">
              <span className="text-[10.5px] font-bold text-emerald-800 uppercase tracking-wider block">
                Total Revenue
              </span>
              <div className="text-xl sm:text-2xl font-black text-emerald-700 tracking-tight leading-tight mt-0.5 font-mono">
                ₹{(data.revenue ?? 0).toLocaleString("en-IN")}
              </div>
              {data.allTimeRevenue !== undefined && data.allTimeRevenue !== data.revenue && (
                <span className="text-[10px] font-medium text-emerald-600 block mt-0.5">
                  All-Time: ₹{data.allTimeRevenue.toLocaleString("en-IN")}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Login Breakdown Badges for Login Users */}
        {(data.newLoginsCount !== undefined || data.repeatLoginsCount !== undefined) && (
          <div className="flex items-center gap-2">
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-2 text-center shadow-2xs">
              <span className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-wider block">
                New Logins
              </span>
              <div className="text-base sm:text-lg font-black text-emerald-900 tracking-tight leading-tight mt-0.5 font-mono">
                {(data.newLoginsCount ?? 0).toLocaleString("en-IN")}
              </div>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-2xl px-3.5 py-2 text-center shadow-2xs">
              <span className="text-[10px] font-extrabold text-amber-700 uppercase tracking-wider block">
                Repeat Logins
              </span>
              <div className="text-base sm:text-lg font-black text-amber-900 tracking-tight leading-tight mt-0.5 font-mono">
                {(data.repeatLoginsCount ?? 0).toLocaleString("en-IN")}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Big Graph Section with Bar + Line Combination ── */}
      <div className="mt-6 relative w-full select-none">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-60 sm:h-64 lg:h-72 overflow-visible"
        >
          {/* Y-Axis Horizontal Gridlines */}
          <line
            x1={marginLeft}
            y1={marginTop}
            x2={svgWidth - marginRight}
            y2={marginTop}
            stroke="#f1f5f9"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
          <text
            x={marginLeft - 10}
            y={marginTop + 4}
            textAnchor="end"
            className="text-[11px] font-mono fill-gray-400 font-bold"
          >
            {yMax}
          </text>

          <line
            x1={marginLeft}
            y1={marginTop + chartHeight / 2}
            x2={svgWidth - marginRight}
            y2={marginTop + chartHeight / 2}
            stroke="#f1f5f9"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
          <text
            x={marginLeft - 10}
            y={marginTop + chartHeight / 2 + 4}
            textAnchor="end"
            className="text-[11px] font-mono fill-gray-400 font-bold"
          >
            {yMid}
          </text>

          <line
            x1={marginLeft}
            y1={marginTop + chartHeight}
            x2={svgWidth - marginRight}
            y2={marginTop + chartHeight}
            stroke="#e2e8f0"
            strokeWidth="1.5"
          />
          <text
            x={marginLeft - 10}
            y={marginTop + chartHeight + 4}
            textAnchor="end"
            className="text-[11px] font-mono fill-gray-400 font-bold"
          >
            0
          </text>

          {/* Vertical Bars */}
          {points.map((pt, idx) => {
            const isHovered = hoveredIndex === idx;
            const barY = marginTop + chartHeight - pt.barHeight;
            const pujaCnt = Number((pt as any).pujaCount || 0);
            const homaCnt = Number((pt as any).homaCount || 0);
            const hasServiceSplit = ((pt as any).pujaCount !== undefined || (pt as any).homaCount !== undefined) && pt.count > 0;
            const newCnt = Number((pt as any).newLoginsCount ?? (pt as any).newCount ?? 0);
            const repeatCnt = Number((pt as any).repeatLoginsCount ?? (pt as any).repeatCount ?? 0);
            const hasLoginSplit =
              ((pt as any).newLoginsCount !== undefined ||
                (pt as any).repeatLoginsCount !== undefined ||
                (pt as any).newCount !== undefined ||
                (pt as any).repeatCount !== undefined) &&
              pt.count > 0;
            const barSegments = hasServiceSplit
              ? [
                { label: "Pujas", ratio: pujaCnt / Math.max(1, pt.count), color: "#14b8a6" },
                { label: "Homas", ratio: homaCnt / Math.max(1, pt.count), color: "#6366f1" },
              ].filter((s) => s.ratio > 0)
              : hasLoginSplit
                ? [
                  { label: "New Logins", ratio: newCnt / Math.max(1, pt.count), color: "#10b981" },
                  { label: "Repeat Logins", ratio: repeatCnt / Math.max(1, pt.count), color: "#f59e0b" },
                ].filter((s) => s.ratio > 0)
                : channelShares;
            const hasShares = barSegments && barSegments.length > 0 && pt.count > 0;
            const clipId = `bar-clip-${data.prefix}-${idx}`;
            let currentY = barY + pt.barHeight;

            return (
              <g key={`bar-${pt.date}-${idx}`}>
                {hasShares ? (
                  <>
                    <defs>
                      <clipPath id={clipId}>
                        <rect
                          x={pt.x - barWidth / 2}
                          y={barY}
                          width={barWidth}
                          height={pt.barHeight}
                          rx="6"
                          ry="6"
                        />
                      </clipPath>
                    </defs>
                    <g clipPath={`url(#${clipId})`} opacity={isHovered ? 0.9 : 0.78}>
                      {barSegments!.map((seg, sIdx) => {
                        const segHeight =
                          sIdx === barSegments!.length - 1
                            ? Math.max(0, currentY - barY)
                            : Math.max(0, pt.barHeight * seg.ratio);
                        currentY -= segHeight;
                        return (
                          <rect
                            key={seg.label}
                            x={pt.x - barWidth / 2}
                            y={currentY}
                            width={barWidth}
                            height={segHeight}
                            fill={seg.color}
                          />
                        );
                      })}
                    </g>
                  </>
                ) : (
                  <rect
                    x={pt.x - barWidth / 2}
                    y={barY}
                    width={barWidth}
                    height={pt.barHeight}
                    rx="6"
                    ry="6"
                    fill={isHovered ? colors.barHover : colors.barFill}
                    className="transition-colors duration-150"
                  />
                )}

                {/* X-Axis Date Labels */}
                {(idx % labelInterval === 0 || idx === points.length - 1) && (
                  <text
                    x={pt.x}
                    y={svgHeight - 8}
                    textAnchor="middle"
                    className="text-[10.5px] font-semibold fill-gray-400"
                  >
                    {pt.label || (pt.date ? new Date(pt.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "")}
                  </text>
                )}

                {/* Transparent Hover Hit Area */}
                <rect
                  x={marginLeft + idx * step}
                  y={marginTop}
                  width={step}
                  height={chartHeight + marginBottom}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />
              </g>
            );
          })}

          {/* Smooth Overlay Line Graph (Thick & Vibrant) */}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke={colors.lineStroke}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none drop-shadow-xs"
            />
          )}

          {/* Interactive Highlight Dot */}
          {hoveredIndex !== null && points[hoveredIndex] && (
            <g className="pointer-events-none">
              <circle
                cx={points[hoveredIndex].x}
                cy={points[hoveredIndex].y}
                r="6"
                fill={colors.dotFill}
                stroke="#ffffff"
                strokeWidth="3"
                className="animate-in fade-in zoom-in-75 duration-150 drop-shadow-sm"
              />
            </g>
          )}
        </svg>

        {/* ── Interactive Floating Tooltip (Refined Glass Pill Design) ── */}
        {hoveredIndex !== null && points[hoveredIndex] && (
          <div
            className={`absolute z-30 pointer-events-none transform -translate-x-1/2 -translate-y-full ${colors.tooltipBg} ${colors.tooltipShadow} px-3.5 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2.5 whitespace-nowrap border ${colors.tooltipBorder} transition-all duration-100 ease-out`}
            style={{
              left: `${(points[hoveredIndex].x / svgWidth) * 100}%`,
              top: `${Math.max(10, (points[hoveredIndex].y / svgHeight) * 100 - 8)}%`,
            }}
          >
            {/* Little downward arrow caret matching border & background */}
            <div
              className={`absolute left-1/2 -bottom-1 -translate-x-1/2 w-2.5 h-2.5 ${colors.caretBorder} rotate-45`}
            />

            {/* Date Tag */}
            <span className="text-gray-500 font-semibold tracking-tight">
              {points[hoveredIndex].label || (points[hoveredIndex].date ? new Date(points[hoveredIndex].date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "")}
            </span>

            {/* Subtle separator */}
            <span className="w-1 h-1 rounded-full bg-gray-300" />
            {(points[hoveredIndex] as any).pujaCount !== undefined && (
              <div className="flex items-center gap-2 text-[11px] font-bold">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                  {(points[hoveredIndex] as any).pujaCount || 0} Pujas
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                  {(points[hoveredIndex] as any).homaCount || 0} Homas
                </span>
              </div>
            )}
            {((points[hoveredIndex] as any).newLoginsCount !== undefined ||
              (points[hoveredIndex] as any).repeatLoginsCount !== undefined ||
              (points[hoveredIndex] as any).newCount !== undefined ||
              (points[hoveredIndex] as any).repeatCount !== undefined) && (
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    {(points[hoveredIndex] as any).newLoginsCount ?? (points[hoveredIndex] as any).newCount ?? 0} New
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    {(points[hoveredIndex] as any).repeatLoginsCount ?? (points[hoveredIndex] as any).repeatCount ?? 0} Repeat
                  </span>
                </div>
              )}
            {(points[hoveredIndex] as any).segments && (points[hoveredIndex] as any).segments.length > 0 ? (
              <div className="flex items-center flex-wrap gap-1.5 text-[11px] font-bold">
                {(points[hoveredIndex] as any).segments
                  .filter((seg: any) => (seg.count || 0) > 0)
                  .map((seg: any, sIdx: number) => (
                    <span
                      key={sIdx}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-50 text-gray-700 border border-gray-200"
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color || "#3b82f6" }}
                      />
                      {seg.label} {seg.count}
                    </span>
                  ))}
              </div>
            ) : (
              (points[hoveredIndex] as any).pujaCount === undefined &&
              (points[hoveredIndex] as any).newLoginsCount === undefined &&
              (points[hoveredIndex] as any).repeatLoginsCount === undefined &&
              (points[hoveredIndex] as any).newCount === undefined &&
              (points[hoveredIndex] as any).repeatCount === undefined && (
                <span className={`text-sm font-extrabold ${colors.tooltipCountColor}`}>
                  {points[hoveredIndex].count ?? (points[hoveredIndex] as any).value ?? 0}
                </span>
              )
            )}

          </div>
        )}
      </div>

      {/* Bottom Channel Color Legend */}
      {channelShares && channelShares.length > 0 && (
        <div className="w-full flex flex-wrap items-center gap-x-5 gap-y-2.5 pt-3.5 pb-2 mt-3 border-t border-gray-100 text-[11px] sm:text-xs">
          {channelShares.map((seg) => (
            <div key={seg.label} className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <span className="font-bold text-gray-800">{seg.label}</span>
              <span className="text-gray-400 font-semibold">
                ({Math.round(seg.ratio * 100)}%)
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
