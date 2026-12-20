"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2, CircleAlert, Loader2, PlugZap, Settings } from "lucide-react";
import { testActiveSiteWatchGuardConnection } from "@/actions/watchguard-settings";

type ParsedProbe = {
  label: string;
  status: "ok" | "fail" | "skip";
  code: string;
};

function parseProbeTokens(message: string): ParsedProbe[] | null {
  if (!message.includes(" · ")) return null;
  const tokens = message.split(" · ").map((t) => t.trim()).filter(Boolean);
  const probes: ParsedProbe[] = [];
  for (const token of tokens) {
    if (token.endsWith("=RO") || token.endsWith("=RW") || token.startsWith("RO:source=") || token.startsWith("RW:source=")) {
      continue;
    }
    const eqIdx = token.indexOf("=");
    if (eqIdx === -1) continue;
    const rawKey = token.slice(0, eqIdx).trim();
    const rawVal = token.slice(eqIdx + 1).trim();
    const status: ParsedProbe["status"] = rawVal.startsWith("OK")
      ? "ok"
      : rawVal.startsWith("SKIP")
        ? "skip"
        : "fail";
    const httpMatch = rawVal.match(/HTTP\s+(\d{3})/i);
    const kindMatch = rawVal.match(/kind=([a-z0-9_]+)/i);
    const code = httpMatch ? httpMatch[1]! : kindMatch ? kindMatch[1]! : status === "ok" ? "200" : status === "skip" ? "skip" : "err";
    probes.push({ label: rawKey, status, code });
  }
  return probes.length > 0 ? probes : null;
}

export default function CheckConnectionButton({
  label,
  locale,
  settingsHref = "/admin/settings/watchguard",
}: {
  label: string;
  locale?: string;
  settingsHref?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  const localizedSettingsHref = locale && !settingsHref.startsWith(`/${locale}/`)
    ? `/${locale}${settingsHref}`
    : settingsHref;

  const runCheck = () => {
    setResult(null);
    startTransition(async () => {
      try {
        const res = await testActiveSiteWatchGuardConnection();
        setResult({ ok: Boolean(res.ok), message: res.message });
      } catch {
        setResult({ ok: false, message: "Tes koneksi gagal. Periksa pengaturan WatchGuard." });
      }
    });
  };

  const probes = result ? parseProbeTokens(result.message) : null;

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={runCheck}
          disabled={pending}
          className="inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded border border-ops-border-strong bg-ops-surface px-2.5 text-xs font-medium text-ops-text transition-colors hover:border-ops-subtle/60 hover:bg-ops-surface-raised disabled:pointer-events-none disabled:opacity-55"
        >
          {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <PlugZap className="size-3.5" aria-hidden />}
          {label}
        </button>
        <Link
          href={localizedSettingsHref}
          className="inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded border border-ops-border bg-ops-surface px-2.5 text-xs font-medium text-ops-muted transition-colors hover:bg-ops-surface-raised hover:text-ops-text"
        >
          <Settings className="size-3.5" aria-hidden />
          Settings
        </Link>
      </div>
      {result && (
        probes ? (
          <div role="status" className="flex max-w-xl flex-wrap items-center justify-start gap-1.5 sm:justify-end">
            {probes.map((probe) => (
              <span
                key={probe.label}
                className={`inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 font-mono text-[11px] leading-tight ${
                  probe.status === "ok"
                    ? "border-ops-success/30 bg-ops-success-soft text-ops-success"
                    : probe.status === "skip"
                      ? "border-ops-border bg-ops-surface text-ops-muted"
                      : "border-ops-danger/30 bg-ops-danger-soft text-ops-danger"
                }`}
              >
                <span
                  aria-hidden
                  className={`size-1.5 rounded-full ${
                    probe.status === "ok" ? "bg-ops-success" : probe.status === "skip" ? "bg-ops-subtle" : "bg-ops-danger"
                  }`}
                />
                <span>{probe.label}</span>
                <span className="opacity-80">{probe.code}</span>
              </span>
            ))}
          </div>
        ) : (
          <p
            role="status"
            className={`flex max-w-md items-center gap-1.5 text-xs ${result.ok ? "text-ops-success" : "text-ops-danger"}`}
          >
            {result.ok ? <CheckCircle2 className="size-3.5 shrink-0" aria-hidden /> : <CircleAlert className="size-3.5 shrink-0" aria-hidden />}
            <span className="break-words">{result.message}</span>
          </p>
        )
      )}
    </div>
  );
}
