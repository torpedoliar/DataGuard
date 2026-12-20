"use client";

import { useEffect, useState } from "react";
import { getDeviceHealthHistory, DailyHealth } from "@/actions/analytics";
import { Loader2, Activity } from "lucide-react";
import clsx from "clsx";

export default function DeviceHealthTrend({ deviceId, days = 30 }: { deviceId: number, days?: number }) {
    const requestKey = `${deviceId}:${days}`;
    const [result, setResult] = useState<{ key: string; history: DailyHealth[] } | null>(null);
    const history = result?.history ?? [];
    const isLoading = result?.key !== requestKey;

    useEffect(() => {
        let cancelled = false;
        getDeviceHealthHistory(deviceId, days).then((data) => {
            if (!cancelled) setResult({ key: requestKey, history: data });
        }).catch((err) => {
            console.error("Failed to load device health history:", err);
            if (!cancelled) setResult({ key: requestKey, history: [] });
        });
        return () => {
            cancelled = true;
        };
    }, [deviceId, days, requestKey]);

    if (isLoading) {
        return (
            <div className="ops-panel-subtle flex items-center justify-center p-6">
                <Loader2 className="size-5 animate-spin text-ops-muted" />
                <span className="ml-3 text-[13px] text-ops-muted">Loading health history…</span>
            </div>
        );
    }

    // Colors mapping
    const getStatusColor = (status: DailyHealth["status"]) => {
        switch (status) {
            case "OK": return "bg-ops-success";
            case "NOT OK": return "bg-ops-danger";
            case "Unchecked": return "bg-ops-surface-raised";
        }
    };

    const getStatusText = (status: DailyHealth["status"]) => {
        switch (status) {
            case "OK": return "Healthy";
            case "NOT OK": return "Not OK";
            case "Unchecked": return "No Data";
        }
    };

    // Calculate summary statistics
    let okCount = 0;
    let notOkCount = 0;

    for (const h of history) {
        if (h.status === "OK") okCount++;
        if (h.status === "NOT OK") notOkCount++;
    }

    const totalChecks = okCount + notOkCount;
    const uptimeRatio = totalChecks > 0 ? ((okCount / totalChecks) * 100).toFixed(1) : "0.0";

    const firstLabel = history[0]?.date
        ? new Date(history[0].date).toLocaleDateString("en-GB", { month: "short", day: "numeric" })
        : "";
    const lastLabel = history[history.length - 1]?.date
        ? new Date(history[history.length - 1]!.date).toLocaleDateString("en-GB", { month: "short", day: "numeric" })
        : "";

    return (
        <div className="ops-panel mt-4 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <span className="flex size-6 items-center justify-center rounded border border-ops-border bg-ops-surface-raised text-ops-info">
                        <Activity className="size-3.5" />
                    </span>
                    <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-ops-text">
                        Device health history ({days}d)
                    </h3>
                </div>
                {totalChecks > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded border border-ops-border bg-ops-surface-raised px-2 py-0.5 font-mono text-[11px] text-ops-muted">
                        Reliability
                        <span className={clsx("font-semibold tabular-nums", Number(uptimeRatio) > 90 ? "text-ops-success" : "text-ops-warning")}>
                            {uptimeRatio}%
                        </span>
                    </span>
                )}
            </div>

            {/* Cloudflare Statuspage / SLO Uptime Telemetry Strip */}
            <div className="flex h-8 w-full items-stretch gap-[2px] rounded border border-ops-border bg-ops-surface-sunken p-1">
                {history.map((day, idx) => (
                    <div
                        key={idx}
                        className={clsx(
                            "group relative flex-1 cursor-pointer rounded-[1.5px] transition-all hover:scale-y-110 hover:brightness-115",
                            day.status === "Unchecked" ? "bg-ops-border/70" : getStatusColor(day.status),
                        )}
                    >
                        <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded border border-ops-border-strong bg-ops-surface px-2 py-1 font-mono text-[11px] text-ops-text opacity-0 shadow-[var(--shadow-overlay)] transition-opacity group-hover:opacity-100">
                            {new Date(day.date).toLocaleDateString("en-GB", { month: "short", day: "numeric" })} · {getStatusText(day.status)}
                        </div>
                    </div>
                ))}
            </div>

            {/* Axis + Legend */}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-[11px] text-ops-muted">
                <span className="font-mono text-[10px] text-ops-subtle">
                    {firstLabel && lastLabel ? `${firstLabel} — ${lastLabel}` : `${days} days`}
                </span>
                <div className="flex items-center gap-3.5">
                    <span className="flex items-center gap-1.5">
                        <span className="size-2 rounded-[1px] bg-ops-success" />
                        OK <span className="font-mono tabular-nums text-ops-text">({okCount})</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="size-2 rounded-[1px] bg-ops-danger" />
                        Fault <span className="font-mono tabular-nums text-ops-text">({notOkCount})</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="size-2 rounded-[1px] bg-ops-border" />
                        Unchecked
                    </span>
                </div>
            </div>
        </div>
    );
}
