"use client";

import SubNav from "@/components/ui/sub-nav";

export default function SiemNav() {
  return (
    <SubNav
      label="SIEM Navigation"
      items={[
        { href: "/admin/siem", label: "Overview", exact: true },
        { href: "/admin/siem/findings", label: "Findings & Incidents" },
        { href: "/admin/siem/events", label: "Event Explorer" },
        { href: "/admin/siem/syslog", label: "Syslog" },
        { href: "/admin/siem/sources", label: "Sources" },
        { href: "/admin/siem/rules", label: "Rules" },
        { href: "/admin/siem/iocs", label: "IOC Watchlist" },
      ]}
    />
  );
}
