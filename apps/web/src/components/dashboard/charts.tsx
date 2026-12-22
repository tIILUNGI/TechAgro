"use client";

import React from "react";

export type DonutSegment = {
  label: string;
  value: number;
  color: string;
};

type DonutProps = {
  segments: DonutSegment[];
  size?: number;
  thickness?: number;
  centerValue?: string;
  centerLabel?: string;
  centerSub?: string;
  trackColor?: string;
  centerClassName?: string;
};

export function DonutChart({
  segments,
  size = 168,
  thickness = 16,
  centerValue,
  centerLabel,
  centerSub,
  trackColor = "rgba(255,255,255,0.10)",
  centerClassName = "",
}: DonutProps) {
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={thickness}
        />
        {total > 0 &&
          segments
            .filter((s) => s.value > 0)
            .map((s) => {
              const frac = s.value / total;
              const len = Math.max(frac * circumference - 3, 0.6);
              const dash = `${len} ${circumference - len}`;
              const dashOffset = -offset * circumference;
              offset += frac;
              return (
                <circle
                  key={s.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={thickness}
                  strokeDasharray={dash}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
              );
            })}
      </svg>
      {(centerValue || centerLabel || centerSub) && (
        <div
          className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center ${centerClassName}`}
        >
          {centerValue && <span className="text-2xl font-semibold leading-none">{centerValue}</span>}
          {centerLabel && <span className="mt-1 text-[10px] text-white/65">{centerLabel}</span>}
          {centerSub && <span className="mt-0.5 text-[10px] font-medium text-brand-lime">{centerSub}</span>}
        </div>
      )}
    </div>
  );
}

export type TrendPoint = {
  label: string;
  value: number;
};

type TrendProps = {
  points: TrendPoint[];
  unit?: string;
  color?: string;
  height?: number;
  integerTicks?: boolean;
};

function smoothPath(pts: { x: number; y: number }[]) {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

export function TrendChart({ points, unit = "", color = "#A5D66F", height = 190, integerTicks = false }: TrendProps) {
  if (points.length === 0) return null;

  const W = 420;
  const H = 190;
  const padL = 34;
  const padR = 16;
  const padT = 24;
  const padB = 30;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const values = points.map((p) => p.value);
  const maxRaw = Math.max(...values, 0);
  const minRaw = Math.min(...values, 0);
  const looksLikeIndex = maxRaw <= 1.0001 && minRaw >= 0;
  let yMin = looksLikeIndex ? 0 : Math.min(0, minRaw);
  let yMax = looksLikeIndex ? 1 : maxRaw * 1.15 || 1;
  if (looksLikeIndex) yMax = Math.max(0.8, Math.min(1, maxRaw * 1.15));
  if (!looksLikeIndex && yMax <= yMin) yMax = yMin + 1;

  const yOf = (v: number) => padT + chartH - ((v - yMin) / (yMax - yMin)) * chartH;
  const xOf = (i: number) =>
    points.length === 1 ? padL + chartW / 2 : padL + (i / (points.length - 1)) * chartW;

  const coords = points.map((p, i) => ({ x: xOf(i), y: yOf(p.value) }));
  const line = smoothPath(coords);
  const area = `${line} L ${coords[coords.length - 1].x} ${padT + chartH} L ${coords[0].x} ${padT + chartH} Z`;

  const ticks = [0, 1, 2, 3].map((i) => yMin + ((yMax - yMin) * i) / 3);
  const labelStep = Math.max(1, Math.ceil(points.length / 5));
  const last = coords[coords.length - 1];
  const bubbleW = 58;
  const bubbleX = Math.min(Math.max(last.x - bubbleW / 2, 2), W - bubbleW - 2);
  const bubbleY = Math.max(last.y - 32, 2);
  const lastVal = points[points.length - 1].value;
  const bubbleText = `${Number.isInteger(lastVal) ? lastVal : lastVal.toFixed(2)}${unit}`;
  const gradientId = React.useId().replace(/:/g, "");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height }} preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id={`area-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>

      {ticks.map((t, i) => {
        const y = yOf(t);
        const label = integerTicks ? Math.round(t).toString() : t.toFixed(looksLikeIndex ? 1 : 0);
        return (
          <g key={i}>
            <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
            <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill="rgba(255,255,255,0.45)">
              {label}
            </text>
          </g>
        );
      })}

      <path d={area} fill={`url(#area-${gradientId})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" />

      {coords.map((c, i) => {
        const isLast = i === coords.length - 1;
        return (
          <g key={i}>
            {isLast && <circle cx={c.x} cy={c.y} r="7" fill={color} fillOpacity="0.2" />}
            <circle cx={c.x} cy={c.y} r={isLast ? 3.8 : 2.6} fill={isLast ? color : "#0e2a1b"} stroke={color} strokeWidth="1.6" />
          </g>
        );
      })}

      <g>
        <rect x={bubbleX} y={bubbleY} width={bubbleW} height="20" rx="6" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.14)" />
        <text x={bubbleX + bubbleW / 2} y={bubbleY + 13.5} textAnchor="middle" fontSize="10" fontWeight="600" fill="#ffffff">
          {bubbleText}
        </text>
      </g>

      {points.map((p, i) => {
        const show = i === 0 || i === points.length - 1 || i % labelStep === 0;
        if (!show) return null;
        return (
          <text
            key={i}
            x={coords[i].x}
            y={H - 8}
            textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}
            fontSize="9"
            fill="rgba(255,255,255,0.48)"
          >
            {p.label}
          </text>
        );
      })}
    </svg>
  );
}
