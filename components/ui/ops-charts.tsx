"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";

export type OpsChartSeries = {
  key: string;
  label: string;
  color: string;
  values: number[];
};

export function formatMetricValue(value: number, unit: "count" | "percent" = "count"): string {
  if (!Number.isFinite(value)) return "0";
  if (unit === "percent") {
    return `${Math.round(value)}%`;
  }
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `${(value / 1_000).toFixed(1)}k`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/**
 * Fritsch-Carlson monotone cubic Hermite interpolation.
 * Guarantees smooth curves without overshoot or dipping below flat/zero bounds.
 */
export function buildMonotoneCubicPath(
  points: { x: number; y: number }[],
  baselineY: number,
): { linePath: string; areaPath: string } {
  if (points.length === 0) return { linePath: "", areaPath: "" };
  if (points.length === 1) {
    const p = points[0]!;
    const linePath = `M ${p.x.toFixed(2)},${p.y.toFixed(2)}`;
    return { linePath, areaPath: `${linePath} L ${p.x.toFixed(2)},${baselineY.toFixed(2)} Z` };
  }

  const n = points.length;
  const slopes: number[] = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    const dx = points[i + 1]!.x - points[i]!.x;
    const dy = points[i + 1]!.y - points[i]!.y;
    slopes[i] = Math.abs(dx) < 1e-6 ? 0 : dy / dx;
  }

  const tangents: number[] = new Array(n);
  tangents[0] = slopes[0]!;
  tangents[n - 1] = slopes[n - 2]!;
  for (let i = 1; i < n - 1; i++) {
    const s0 = slopes[i - 1]!;
    const s1 = slopes[i]!;
    if (s0 === 0 || s1 === 0 || (s0 > 0 && s1 < 0) || (s0 < 0 && s1 > 0)) {
      tangents[i] = 0;
    } else {
      tangents[i] = (2 * s0 * s1) / (s0 + s1);
    }
  }

  // Clamp tangents to preserve monotonicity strictly.
  for (let i = 0; i < n - 1; i++) {
    const s = slopes[i]!;
    if (Math.abs(s) < 1e-9) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i]! / s;
      const b = tangents[i + 1]! / s;
      const mag = Math.hypot(a, b);
      if (mag > 3) {
        const scale = 3 / mag;
        tangents[i] = scale * a * s;
        tangents[i + 1] = scale * b * s;
      }
    }
  }

  const cmds: string[] = [`M ${points[0]!.x.toFixed(2)},${points[0]!.y.toFixed(2)}`];
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[i]!;
    const p1 = points[i + 1]!;
    const dx = (p1.x - p0.x) / 3;
    const c1x = p0.x + dx;
    const c1y = p0.y + tangents[i]! * dx;
    const c2x = p1.x - dx;
    const c2y = p1.y - tangents[i + 1]! * dx;
    cmds.push(
      `C ${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p1.x.toFixed(2)},${p1.y.toFixed(2)}`,
    );
  }

  const linePath = cmds.join(" ");
  const first = points[0]!;
  const last = points[n - 1]!;
  const areaPath = `${linePath} L ${last.x.toFixed(2)},${baselineY.toFixed(2)} L ${first.x.toFixed(2)},${baselineY.toFixed(2)} Z`;
  return { linePath, areaPath };
}

function sampleAxisIndices(count: number, maxTicks = 6): number[] {
  if (count <= 0) return [];
  if (count <= maxTicks) return Array.from({ length: count }, (_, i) => i);
  const indices = new Set<number>([0, count - 1]);
  const step = (count - 1) / (maxTicks - 1);
  for (let k = 1; k < maxTicks - 1; k++) {
    indices.add(Math.round(k * step));
  }
  return Array.from(indices).sort((a, b) => a - b);
}

export function OpsSparkline({
  data,
  color = "var(--color-ops-accent)",
  height = 28,
  className,
}: {
  data: number[];
  color?: string;
  height?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const gradId = `spark-${uid}`;
  const w = 100;
  const h = 32;
  const padY = 3;
  const plotH = h - padY * 2;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = Math.max(max - min, 1);

  const pts = data.map((v, i) => ({
    x: data.length <= 1 ? w / 2 : (i / (data.length - 1)) * w,
    y: padY + plotH - ((v - min) / range) * plotH,
  }));
  const { linePath, areaPath } = buildMonotoneCubicPath(pts, h);
  const lastPt = pts[pts.length - 1];

  return (
    <div className={clsx("relative w-full", className)} style={{ height }}>
      <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.24" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke={color}
            strokeWidth="1.65"
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
      {lastPt && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-ops-surface"
          style={{
            left: `${(lastPt.x / w) * 100}%`,
            top: `${(lastPt.y / h) * 100}%`,
            backgroundColor: color,
          }}
        />
      )}
    </div>
  );
}

export function OpsAreaChart({
  series,
  labels,
  height = 160,
  unit = "count",
  yMaxOverride,
  emptyLabel = "No telemetry samples available.",
  showLegend = true,
  ariaLabel = "Telemetry trend chart",
}: {
  series: OpsChartSeries[];
  labels: string[];
  height?: number;
  unit?: "count" | "percent";
  yMaxOverride?: number;
  emptyLabel?: string;
  showLegend?: boolean;
  ariaLabel?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const w = 400;
  const h = 160;
  const padTop = 6;
  const padBottom = 2;
  const plotH = h - padTop - padBottom;

  const pointCount = useMemo(() => {
    return Math.max(labels.length, ...series.map((s) => s.values.length), 0);
  }, [labels.length, series]);

  const { maxVal, minVal, range } = useMemo(() => {
    const vals = series.flatMap((s) => s.values);
    const rawMax = vals.length > 0 ? Math.max(...vals) : 0;
    const rawMin = vals.length > 0 ? Math.min(...vals, 0) : 0;
    const top = yMaxOverride !== undefined ? Math.max(yMaxOverride, rawMax) : Math.max(rawMax, 1);
    const niceTop = unit === "percent" ? 100 : top;
    return { maxVal: niceTop, minVal: rawMin, range: Math.max(niceTop - rawMin, 1) };
  }, [series, unit, yMaxOverride]);

  const computedSeries = useMemo(() => {
    return series.map((s, idx) => {
      const len = s.values.length;
      const pts = s.values.map((v, i) => ({
        x: len <= 1 ? w / 2 : (i / (len - 1)) * w,
        y: padTop + plotH - ((v - minVal) / range) * plotH,
        value: v,
      }));
      const { linePath, areaPath } = buildMonotoneCubicPath(pts, h);
      return { ...s, pts, linePath, areaPath, gradId: `area-${uid}-${idx}` };
    });
  }, [series, minVal, range, plotH, uid]);

  const hasData = pointCount > 0 && series.some((s) => s.values.length > 0);
  const xTickIndices = useMemo(() => sampleAxisIndices(labels.length, 6), [labels.length]);

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (pointCount <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(rect.width, 1)));
    const idx = pointCount === 1 ? 0 : Math.round(relX * (pointCount - 1));
    setHoverIdx(Math.max(0, Math.min(pointCount - 1, idx)));
  };

  if (!hasData) {
    return (
      <div
        className="flex items-center justify-center rounded border border-dashed border-ops-border bg-ops-surface-raised/30 px-4 text-xs text-ops-muted"
        style={{ height: height + 24 }}
      >
        {emptyLabel}
      </div>
    );
  }

  const midVal = minVal + range / 2;
  const areaTopOpacity = series.length > 2 ? 0.1 : 0.18;
  const hoverPct = hoverIdx !== null ? (pointCount <= 1 ? 50 : (hoverIdx / (pointCount - 1)) * 100) : 0;

  return (
    <div className="select-none">
      <div className="flex gap-2">
        {/* Non-distorted monospace Y-axis scale */}
        <div
          className="flex w-8 shrink-0 flex-col justify-between text-right font-mono text-[10px] leading-none tabular-nums text-ops-subtle"
          style={{ height }}
        >
          <span>{formatMetricValue(maxVal, unit)}</span>
          <span>{formatMetricValue(midVal, unit)}</span>
          <span>{formatMetricValue(minVal, unit)}</span>
        </div>

        {/* Plot canvas */}
        <div
          role="img"
          aria-label={ariaLabel}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
          className="relative min-w-0 flex-1 cursor-crosshair"
          style={{ height }}
        >
          {/* Horizontal dashed reference gridlines */}
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={clsx("w-full border-t", i === 3 ? "border-ops-border" : "border-dashed border-ops-border/65")} />
            ))}
          </div>

          <svg
            viewBox={`0 0 ${w} ${h}`}
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            className="relative z-[1] block overflow-visible"
          >
            <defs>
              {computedSeries.map((s) => (
                <linearGradient key={s.gradId} id={s.gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={areaTopOpacity} />
                  <stop offset="100%" stopColor={s.color} stopOpacity="0.0" />
                </linearGradient>
              ))}
            </defs>
            {computedSeries.map((s) => (
              <g key={s.key}>
                {s.areaPath && <path d={s.areaPath} fill={`url(#${s.gradId})`} />}
                {s.linePath && (
                  <path
                    d={s.linePath}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="1.75"
                    vectorEffect="non-scaling-stroke"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </g>
            ))}
          </svg>

          {/* Interactive Crosshair + Crisp Circular Points + Tooltip */}
          {hoverIdx !== null && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 z-[2] w-px bg-ops-border-strong"
                style={{ left: `${hoverPct}%` }}
              />
              {computedSeries.map((s) => {
                const pt = s.pts[hoverIdx];
                if (!pt) return null;
                return (
                  <span
                    key={s.key}
                    aria-hidden="true"
                    className="pointer-events-none absolute z-[3] size-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-ops-surface"
                    style={{
                      left: `${(pt.x / w) * 100}%`,
                      top: `${(pt.y / h) * 100}%`,
                      backgroundColor: s.color,
                    }}
                  />
                );
              })}
              <div
                className={clsx(
                  "pointer-events-none absolute top-1 z-20 min-w-[128px] rounded border border-ops-border-strong bg-ops-surface/95 px-2.5 py-1.5 shadow-[var(--shadow-overlay)]",
                  hoverPct > 62 ? "right-2" : "left-2",
                )}
              >
                <p className="border-b border-ops-border pb-1 font-mono text-[10px] font-semibold text-ops-text">
                  {labels[hoverIdx] ?? `#${hoverIdx + 1}`}
                </p>
                <div className="mt-1 space-y-0.5">
                  {computedSeries.map((s) => {
                    const val = s.values[hoverIdx];
                    if (val === undefined) return null;
                    return (
                      <div key={s.key} className="flex items-center justify-between gap-3 text-[11px]">
                        <span className="flex items-center gap-1.5 text-ops-muted">
                          <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                          {s.label}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-ops-text">
                          {formatMetricValue(val, unit)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* X-axis Labels */}
      {xTickIndices.length > 0 && (
        <div className="mt-1.5 flex justify-between pl-10 font-mono text-[10px] tabular-nums text-ops-subtle">
          {xTickIndices.map((idx) => (
            <span key={idx}>{labels[idx]}</span>
          ))}
        </div>
      )}

      {/* Legend with Latest & Peak Readouts */}
      {showLegend && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ops-border/60 pt-2 pl-10">
          {series.map((s) => {
            const latest = s.values[s.values.length - 1];
            const peak = s.values.length > 0 ? Math.max(...s.values) : 0;
            return (
              <div key={s.key} className="flex items-center gap-1.5 text-[11px]">
                <span className="h-0.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                <span className="text-ops-muted">{s.label}</span>
                {latest !== undefined && (
                  <span className="font-mono text-[10.5px] tabular-nums text-ops-subtle">
                    ({formatMetricValue(latest, unit)} · max {formatMetricValue(peak, unit)})
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function OpsGroupedBarChart({
  labels,
  series,
  height = 220,
  emptyLabel = "No trend data available.",
}: {
  labels: string[];
  series: OpsChartSeries[];
  height?: number;
  emptyLabel?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxVal = useMemo(() => {
    const vals = series.flatMap((s) => s.values);
    return Math.max(...vals, 1);
  }, [series]);

  if (labels.length === 0 || series.every((s) => s.values.length === 0)) {
    return (
      <div
        className="flex items-center justify-center rounded border border-dashed border-ops-border bg-ops-surface-raised/30 px-4 text-xs text-ops-muted"
        style={{ height }}
      >
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="relative select-none">
      <div className="flex gap-2">
        <div
          className="flex w-8 shrink-0 flex-col justify-between text-right font-mono text-[10px] leading-none tabular-nums text-ops-subtle"
          style={{ height }}
        >
          <span>{formatMetricValue(maxVal)}</span>
          <span>{formatMetricValue(maxVal / 2)}</span>
          <span>0</span>
        </div>

        <div className="relative flex min-w-0 flex-1 items-end gap-1" style={{ height }}>
          {/* Gridlines */}
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
            {[0, 1, 2].map((i) => (
              <div key={i} className={clsx("w-full border-t", i === 2 ? "border-ops-border" : "border-dashed border-ops-border/65")} />
            ))}
          </div>

          {labels.map((label, idx) => {
            const isHovered = hoverIdx === idx;
            return (
              <div
                key={`${label}-${idx}`}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                className={clsx(
                  "relative z-[1] flex h-full flex-1 items-end justify-center gap-0.5 rounded-t px-0.5 transition-colors",
                  isHovered && "bg-ops-surface-raised/80",
                )}
              >
                {series.map((s) => {
                  const val = s.values[idx] ?? 0;
                  const pct = val > 0 ? Math.max((val / maxVal) * 100, 3) : 0;
                  return (
                    <div
                      key={s.key}
                      className="max-w-[14px] flex-1 rounded-t-[2px] transition-[height,opacity] duration-200"
                      style={{
                        height: `${pct}%`,
                        backgroundColor: s.color,
                        opacity: hoverIdx !== null && !isHovered ? 0.55 : 1,
                      }}
                    />
                  );
                })}

                {isHovered && (
                  <div
                    className={clsx(
                      "pointer-events-none absolute bottom-full z-20 mb-2 min-w-[130px] rounded border border-ops-border-strong bg-ops-surface/95 px-2.5 py-1.5 shadow-[var(--shadow-overlay)]",
                      idx > labels.length * 0.65 ? "right-0" : idx < labels.length * 0.2 ? "left-0" : "left-1/2 -translate-x-1/2",
                    )}
                  >
                    <p className="border-b border-ops-border pb-1 font-mono text-[10px] font-semibold text-ops-text">{label}</p>
                    <div className="mt-1 space-y-0.5">
                      {series.map((s) => (
                        <div key={s.key} className="flex items-center justify-between gap-3 text-[11px]">
                          <span className="flex items-center gap-1.5 text-ops-muted">
                            <span className="size-1.5 rounded-full" style={{ backgroundColor: s.color }} />
                            {s.label}
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-ops-text">
                            {formatMetricValue(s.values[idx] ?? 0)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-1.5 flex gap-1 pl-10">
        {labels.map((label, idx) => (
          <span key={`${label}-${idx}`} className="flex-1 truncate text-center font-mono text-[10px] tabular-nums text-ops-subtle">
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function OpsHorizontalBarList({
  items,
  unitLabel = "",
  emptyLabel = "No items recorded.",
}: {
  items: { key: string; label: string; sublabel?: string; value: number; color?: string; href?: string; badge?: string }[];
  unitLabel?: string;
  emptyLabel?: string;
}) {
  if (items.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded border border-dashed border-ops-border bg-ops-surface-raised/30 px-4 text-xs text-ops-muted">
        {emptyLabel}
      </div>
    );
  }

  const maxVal = Math.max(...items.map((i) => i.value), 1);
  const totalVal = Math.max(items.reduce((sum, i) => sum + i.value, 0), 1);

  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        const widthPct = (item.value / maxVal) * 100;
        const sharePct = Math.round((item.value / totalVal) * 100);
        const barColor = item.color ?? "var(--color-ops-accent)";
        const labelNode = item.href ? (
          <Link href={item.href} className="truncate text-xs font-medium text-ops-text hover:text-ops-accent hover:underline">
            {item.label}
          </Link>
        ) : (
          <span className="truncate text-xs font-medium text-ops-text">{item.label}</span>
        );

        return (
          <div key={item.key} className="space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {labelNode}
                {item.sublabel && <span className="truncate font-mono text-[10.5px] text-ops-subtle">{item.sublabel}</span>}
                {item.badge && (
                  <span className="shrink-0 rounded border border-ops-warning/30 bg-ops-warning-soft px-1 py-px text-[10px] font-medium text-ops-warning">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-ops-muted">
                <span className="font-semibold text-ops-text">{item.value.toLocaleString("en-US")}</span>
                {unitLabel ? ` ${unitLabel}` : ""}
                <span className="ml-1.5 text-ops-subtle">({sharePct}%)</span>
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-ops-surface-raised">
              <div
                className="h-full rounded-full transition-[width] duration-500 ease-out"
                style={{ width: `${Math.max(widthPct, item.value > 0 ? 3 : 0)}%`, backgroundColor: barColor }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
