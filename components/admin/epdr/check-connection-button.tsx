"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2, CircleAlert, Loader2, PlugZap, Settings } from "lucide-react";
import { testActiveSiteWatchGuardConnection } from "@/actions/watchguard-settings";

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

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={runCheck}
          disabled={pending}
          className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md border border-ops-border-strong bg-ops-surface px-3 text-[13px] font-medium text-ops-text shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-colors hover:border-ops-subtle/60 hover:bg-ops-surface-raised disabled:pointer-events-none disabled:opacity-55"
        >
          {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <PlugZap className="size-3.5" aria-hidden />}
          {label}
        </button>
        <Link
          href={localizedSettingsHref}
          className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md border border-ops-border bg-ops-surface/70 px-2.5 text-[12px] font-medium text-ops-muted transition-colors hover:bg-ops-surface-raised hover:text-ops-text"
        >
          <Settings className="size-3.5" aria-hidden />
          Settings
        </Link>
      </div>
      {result && (
        <p
          role="status"
          className={`flex max-w-md items-center gap-1.5 text-xs ${result.ok ? "text-ops-success" : "text-ops-danger"}`}
        >
          {result.ok ? <CheckCircle2 className="size-3.5 shrink-0" aria-hidden /> : <CircleAlert className="size-3.5 shrink-0" aria-hidden />}
          <span className="break-words">{result.message}</span>
        </p>
      )}
    </div>
  );
}
