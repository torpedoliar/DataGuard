"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import type { EpdrOverview } from "@/actions/epdr-overview";
import { useEpdrTimeZone } from "./time-zone-provider";
import { formatEpdrDateTime } from "@/lib/epdr/time-zone";

export default function OperationsOverview({ data, locale }: { data: EpdrOverview; locale: string }) {
  const t = useTranslations("Epdr.overview");
  const { timeZone } = useEpdrTimeZone();
  const c = data.counts;
  const number = (value: number) => new Intl.NumberFormat(locale).format(value);
  const endpoint = (filter: string) => `/admin/epdr/endpoints?filter=${filter}`;
  const queue = c ? [
    { key: "highScore", count: c.highScore, href: "/admin/epdr/threats?scoreMode=range&minScore=7&maxScore=10&sort=scoreHigh" },
    ...(data.isAdmin ? [
      // "Needs attention" is a provider-request state group on the Actions page;
      // the ledger's normalized status vocabulary has no equivalent single value.
      { key: "review", count: c.review, href: "/admin/epdr/approvals?group=review" },
      { key: "pending", count: c.pending, href: "/admin/epdr/approvals?group=approval" },
    ] : []),
    ...(["disabled", "error", "install_error", "no_license", "outdated", "unknown", "offline", "unknown_contact"] as const)
      .map((key) => ({ key, count: c[key], href: endpoint(key === "unknown_contact" ? "unknown_contact" : key) })),
  ].filter((item) => item.count > 0) : [];
  return <div className="flex flex-col gap-3.5">
    <section className="ops-panel p-4" aria-labelledby="overview-confidence">
      <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 id="overview-confidence" className="text-[13.5px] font-semibold text-ops-text">{t("confidenceTitle")}</h2>
        <p className="text-xs text-ops-muted">{t("confidenceDescription")}</p>
      </div>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
        {data.sources.map((source) => {
          const dotColor =
            source.state === "current"
              ? "bg-ops-success"
              : source.state === "partial"
                ? "bg-ops-danger"
                : source.state === "stale"
                  ? "bg-ops-warning"
                  : source.state === "unverified"
                    ? "bg-ops-info"
                    : "bg-ops-subtle";
          return (
            <div key={source.source} className="rounded border border-ops-border bg-ops-surface-raised/40 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-ops-text">{t(`sources.${source.source}`)}</h3>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ops-muted">
                  <span aria-hidden className={`size-1.5 rounded-full ${dotColor}`} />
                  {t(`states.${source.state}`)}
                </span>
              </div>
              <p className="mt-1 font-mono text-[11px] tabular-nums text-ops-subtle">
                {source.lastSyncAt ? formatEpdrDateTime(source.lastSyncAt, timeZone, locale) : t("neverSynced")}
              </p>
              {source.errorCode && (
                <code className="mt-1 inline-block rounded border border-ops-warning/25 bg-ops-warning-soft px-1.5 py-0.5 font-mono text-[10.5px] text-ops-warning">
                  {source.errorCode}
                </code>
              )}
            </div>
          );
        })}
      </div>
    </section>
    {!data.available || !c ? <section className="ops-panel p-4 text-xs text-ops-muted" role="status">{t("unavailable")}</section> : <>
      <section className="ops-panel grid grid-cols-1 divide-y divide-ops-border overflow-hidden sm:grid-cols-2 xl:grid-cols-4 xl:divide-x xl:divide-y-0" aria-label={t("metrics")}>
        {[
          { key: "total", value: c.total, href: "/admin/epdr/endpoints" },
          { key: "protected", value: c.protected, href: endpoint("protected") },
          { key: "threats", value: c.threats, href: "/admin/epdr/threats" },
          { key: "unknown", value: c.unknown, href: endpoint("unknown") },
        ].map((item) => <Link key={item.key} href={item.href} className="p-3.5 transition-colors hover:bg-ops-surface-raised/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ops-accent">
          <p className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ops-muted">{t(`metricsLabels.${item.key}`)}</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold leading-none tabular-nums text-ops-text">{number(item.value)}</p>
          <p className="mt-1.5 text-[11px] text-ops-subtle">{t(item.key === "threats" ? "threatWindow" : "currentBinding")}</p>
        </Link>)}
      </section>
      <section className="ops-panel overflow-hidden" aria-labelledby="overview-queue">
        <div className="border-b border-ops-border px-4 py-3">
          <h2 id="overview-queue" className="text-[13.5px] font-semibold text-ops-text">{t("queueTitle")}</h2>
          <p className="mt-0.5 text-xs text-ops-muted">{t("queueDescription")}</p>
        </div>
        {queue.length ? <ul className="divide-y divide-ops-border">{queue.map((item, index) => <li key={item.key}>
          <Link href={item.href} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-ops-surface-raised/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ops-accent">
            <span className="font-mono text-[11px] tabular-nums text-ops-subtle">{String(index + 1).padStart(2, "0")}</span>
            <span className="min-w-0 flex-1 text-[13px] font-medium text-ops-text">{t(`queue.${item.key}`)}</span>
            <span className="font-mono text-[13px] font-semibold tabular-nums text-ops-text">{number(item.count)}</span>
            <span aria-hidden="true" className="text-xs text-ops-muted">→</span>
          </Link>
        </li>)}</ul> : <p className="p-4 text-xs text-ops-muted">{t("emptyQueue")}</p>}
      </section>
    </>}
  </div>;
}
