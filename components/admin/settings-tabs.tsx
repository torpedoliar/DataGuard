"use client";

import clsx from "clsx";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";

type SettingsTabKey = "general" | "siem" | "ncm" | "epdr";
type SettingsTabItem = { key: SettingsTabKey; label: string; content: ReactNode };

export default function SettingsTabs({
  general,
  siem,
  ncm,
  epdr,
}: {
  general: ReactNode;
  siem?: ReactNode;
  ncm?: ReactNode;
  epdr?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tabs = useMemo(() => {
    const candidates: Array<SettingsTabItem | null> = [
      { key: "general", label: "General & Alerts", content: general },
      siem ? { key: "siem", label: "SIEM & AI", content: siem } : null,
      ncm ? { key: "ncm", label: "NCM & Network Docs", content: ncm } : null,
      epdr ? { key: "epdr", label: "Endpoint Security", content: epdr } : null,
    ];
    return candidates.filter((t): t is SettingsTabItem => t !== null);
  }, [general, siem, ncm, epdr]);

  const paramTab = searchParams.get("tab") as SettingsTabKey | null;
  const initialTab = paramTab && tabs.some((t) => t.key === paramTab) ? paramTab : "general";
  const [activeTab, setActiveTab] = useState<SettingsTabKey>(initialTab);

  const currentTab = tabs.some((t) => t.key === activeTab) ? activeTab : "general";
  const activeItem = tabs.find((t) => t.key === currentTab) ?? tabs[0];

  const selectTab = (key: SettingsTabKey) => {
    setActiveTab(key);
    const next = new URLSearchParams(searchParams.toString());
    if (key === "general") next.delete("tab");
    else next.set("tab", key);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Settings categories" className="-mx-1 overflow-x-auto border-b border-ops-border">
        <div className="flex min-w-max items-center gap-1 px-1">
          {tabs.map((tab) => {
            const active = tab.key === currentTab;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectTab(tab.key)}
                className={clsx(
                  "relative flex h-9 items-center rounded-t px-3 text-[12.5px] font-medium transition-colors",
                  active ? "text-ops-text" : "text-ops-muted hover:text-ops-text",
                )}
              >
                {tab.label}
                <span
                  aria-hidden
                  className={clsx(
                    "absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-ops-accent transition-opacity duration-200",
                    active ? "opacity-100" : "opacity-0",
                  )}
                />
              </button>
            );
          })}
        </div>
      </div>
      <div role="tabpanel" className="space-y-5">
        {activeItem?.content}
      </div>
    </div>
  );
}
