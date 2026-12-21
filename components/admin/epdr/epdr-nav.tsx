"use client";

import { useTranslations } from "next-intl";
import SubNav from "@/components/ui/sub-nav";
import { TimeZoneSelector } from "./time-zone-selector";

export default function EpdrNav({ isAdmin = false }: { isAdmin?: boolean } = {}) {
  const t = useTranslations("Epdr.playbooksV2.nav");
  return <SubNav label={t("label")} trailing={<TimeZoneSelector />} items={[
    { href: "/admin/epdr", label: t("summary"), exact: true },
    { href: "/admin/epdr/endpoints", label: t("endpoints") },
    { href: "/admin/epdr/threats", label: t("threats") },
    ...(isAdmin ? [
      { href: "/admin/epdr/playbooks", label: t("playbooks") },
      { href: "/admin/epdr/approvals", label: t("approvals") },
      { href: "/admin/epdr/activity", label: t("activity") },
      { href: "/admin/epdr/settings", label: t("settings") },
    ] : []),
  ]} />;
}
