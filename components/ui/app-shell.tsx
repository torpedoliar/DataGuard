"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { routing } from "@/i18n/routing";
import {
  Boxes,
  Building2,
  Cable,
  CalendarClock,
  ChartColumn,
  Check,
  ChevronRight,
  ChevronsUpDown,
  CircleAlert,
  ClipboardCheck,
  Download,
  FolderTree,
  Grid3X3,
  History,
  Languages,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  PanelTop,
  QrCode,
  Router,
  ScrollText,
  Search,
  Server,
  ServerCog,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SunMoon,
  Tag,
  User,
  Users,
  Waypoints,
  X,
  type LucideIcon,
} from "lucide-react";
import clsx from "clsx";
import { logout, switchSite } from "@/actions/auth";
import { getAppNavigation, type NavGroup, type NavItem } from "@/lib/ui/navigation";
import { ThemeToggle, applyTheme } from "@/components/ui/theme-toggle";
import CommandPalette, { type CommandItem } from "@/components/ui/command-palette";
import NotificationCenter from "@/components/ui/notification-center";
import NcmFleetNavBadge from "@/components/admin/ncm-fleet-nav-badge";

type SiteInfo = { id: number; name: string; code: string };
type NavMode = "rail" | "accordion";

type AppShellProps = {
  user: { username: string; role: string; photoPath?: string | null };
  activeSite: { id: number | null; name: string | null };
  userSites: SiteInfo[];
  appSettings: { appName: string; logoPath: string | null };
  children: React.ReactNode;
};

const iconMap: Record<string, LucideIcon> = {
  "layout-dashboard": LayoutDashboard,
  "clipboard-check": ClipboardCheck,
  "qr-code": QrCode,
  "grid-3x3": Grid3X3,
  "circle-alert": CircleAlert,
  "chart-column": ChartColumn,
  server: Server,
  "server-cog": ServerCog,
  boxes: Boxes,
  "panel-top": PanelTop,
  network: Network,
  cable: Cable,
  router: Router,
  waypoints: Waypoints,
  tag: Tag,
  "folder-tree": FolderTree,
  "map-pin": MapPin,
  history: History,
  "scroll-text": ScrollText,
  mail: Mail,
  users: Users,
  "building-2": Building2,
  settings: Settings,
  "shield-alert": ShieldAlert,
  "shield-check": ShieldCheck,
  download: Download,
  "calendar-clock": CalendarClock,
};

const domainIconMap: Record<string, LucideIcon> = {
  Operate: LayoutDashboard,
  Resolve: CircleAlert,
  Security: Shield,
  Infrastructure: Server,
  Network: Network,
  Records: ScrollText,
  Global: Settings,
};

const NAV_MODE_KEY = "dg.nav.mode";
const OPEN_GROUPS_KEY = "dg.nav.openGroups";

function getInitials(username: string) {
  return username.slice(0, 2).toUpperCase();
}

/** Strip a locale prefix ("/en/admin" -> "/admin") so matching works for every locale. */
function stripLocale(pathname: string) {
  for (const loc of routing.locales) {
    if (pathname === `/${loc}`) return "/";
    if (pathname.startsWith(`/${loc}/`)) return pathname.slice(loc.length + 1);
  }
  return pathname;
}

export default function AppShell({
  user,
  activeSite,
  userSites,
  appSettings,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();
  const tNav = useTranslations("Nav");
  const tAdmin = useTranslations("AdminMenu");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [siteOpen, setSiteOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [navMode, setNavMode] = useState<NavMode>("rail");
  const [flyoutGroup, setFlyoutGroup] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [isPending, startTransition] = useTransition();
  const navigation = getAppNavigation(user.role);
  const path = stripLocale(pathname);

  useEffect(() => {
    // Restore nav preferences after hydration so SSR markup stays stable.
    const storedMode = window.localStorage.getItem(NAV_MODE_KEY);
    if (storedMode === "rail" || storedMode === "accordion") {
      setNavMode(storedMode);
    }
    try {
      const storedGroups = window.localStorage.getItem(OPEN_GROUPS_KEY);
      if (storedGroups) {
        const parsed = JSON.parse(storedGroups) as Record<string, boolean>;
        if (parsed && typeof parsed === "object") setOpenGroups(parsed);
      }
    } catch {
      // Ignore corrupt localStorage entries.
    }
  }, []);

  const switchNavMode = (nextMode: NavMode) => {
    setNavMode(nextMode);
    setFlyoutGroup(null);
    window.localStorage.setItem(NAV_MODE_KEY, nextMode);
  };

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => {
      const next = { ...prev, [label]: !prev[label] };
      window.localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const itemLabel = useCallback(
    (item: NavItem) => (item.labelKey ? (item.ns === "AdminMenu" ? tAdmin(item.labelKey) : tNav(item.labelKey)) : item.label),
    [tAdmin, tNav],
  );

  const groupLabel = useCallback((group: NavGroup) => (group.labelKey ? tNav(group.labelKey) : group.label), [tNav]);

  const switchLocale = (nextLocale: (typeof routing.locales)[number]) => {
    if (nextLocale === locale) return;
    let nextPath = stripLocale(pathname);
    if (nextLocale !== routing.defaultLocale) {
      nextPath = nextPath === "/" ? `/${nextLocale}` : `/${nextLocale}${nextPath}`;
    }
    const search = typeof window !== "undefined" ? window.location.search : "";
    router.push(`${nextPath}${search}`);
  };
  const otherLocale = routing.locales.find((loc) => loc !== locale) ?? routing.defaultLocale;

  useEffect(() => {
    if (!siteOpen && !userOpen && !mobileOpen && !flyoutGroup) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setSiteOpen(false);
      setUserOpen(false);
      setMobileOpen(false);
      setFlyoutGroup(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [siteOpen, userOpen, mobileOpen, flyoutGroup]);

  useEffect(() => {
    setMobileOpen(false);
    setFlyoutGroup(null);
  }, [pathname]);

  const allItems = useMemo(() => navigation.flatMap((group) => group.items), [navigation]);

  // Longest matching href wins, so /admin/ncm/fleet does not also light up /admin/ncm.
  const activeHref = useMemo(() => {
    let best: string | null = null;
    for (const item of allItems) {
      const match = item.href === "/admin" ? path === "/admin" : path === item.href || path.startsWith(`${item.href}/`);
      if (match && (!best || item.href.length > best.length)) best = item.href;
    }
    return best;
  }, [allItems, path]);

  const activeGroup = useMemo(() => {
    return navigation.find((group) => group.items.some((entry) => entry.href === activeHref)) ?? navigation[0] ?? null;
  }, [navigation, activeHref]);

  // Auto-open the active group inside Mode B accordion navigation.
  useEffect(() => {
    if (!activeGroup) return;
    setOpenGroups((prev) => (prev[activeGroup.label] ? prev : { ...prev, [activeGroup.label]: true }));
  }, [activeGroup]);

  const breadcrumb = useMemo(() => {
    for (const group of navigation) {
      const item = group.items.find((entry) => entry.href === activeHref);
      if (item) return { group: groupLabel(group), item: itemLabel(item) };
    }
    return null;
  }, [navigation, activeHref, groupLabel, itemLabel]);

  const handleSwitchSite = (siteId: number) => {
    startTransition(async () => {
      await switchSite(siteId);
      setSiteOpen(false);
      window.location.reload();
    });
  };

  const commands: CommandItem[] = useMemo(() => {
    const pages: CommandItem[] = navigation.flatMap((group) =>
      group.items.map((item) => {
        const Icon = iconMap[item.icon] || Server;
        return {
          id: `nav:${item.href}`,
          label: itemLabel(item),
          group: tNav("pages"),
          hint: groupLabel(group),
          keywords: `${item.href} ${item.label}`,
          icon: <Icon />,
          run: () => router.push(item.href),
        };
      }),
    );
    const actions: CommandItem[] = [
      { id: "act:audit", label: tNav("newAudit"), group: tNav("quickActions"), icon: <ClipboardCheck />, run: () => router.push("/audit/new") },
      { id: "act:scan", label: tNav("qrScanner"), group: tNav("quickActions"), icon: <QrCode />, run: () => router.push("/audit/scan") },
      {
        id: "act:navmode",
        label: navMode === "rail" ? "Switch to Accordion Sidebar" : "Switch to Domain Rail + Tabs",
        group: tNav("quickActions"),
        keywords: "navigation layout rail sidebar accordion",
        icon: navMode === "rail" ? <PanelLeftOpen /> : <PanelLeftClose />,
        run: () => switchNavMode(navMode === "rail" ? "accordion" : "rail"),
      },
      {
        id: "act:theme",
        label: "Toggle theme",
        group: tNav("quickActions"),
        keywords: "dark light mode tema",
        icon: <SunMoon />,
        run: () => applyTheme(!document.documentElement.classList.contains("dark")),
      },
      { id: "act:locale", label: tNav("switchLocale"), group: tNav("quickActions"), hint: otherLocale.toUpperCase(), icon: <Languages />, run: () => switchLocale(otherLocale) },
      { id: "act:profile", label: tNav("profileSettings"), group: tNav("quickActions"), icon: <User />, run: () => router.push("/profile") },
      ...(userSites.length > 1
        ? userSites
            .filter((site) => site.id !== activeSite.id)
            .map((site) => ({
              id: `site:${site.id}`,
              label: `${tNav("switchSite")}: ${site.name}`,
              group: tNav("quickActions"),
              hint: site.code,
              icon: <Building2 />,
              run: () => handleSwitchSite(site.id),
            }))
        : []),
      { id: "act:logout", label: tNav("logOut"), group: tNav("quickActions"), icon: <LogOut />, run: () => logout() },
    ];
    return [...actions, ...pages];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, itemLabel, groupLabel, tNav, router, otherLocale, userSites, activeSite.id, navMode]);

  const brandMark = (
    <Link href="/checklist" className="flex min-w-0 items-center gap-2" title={appSettings.appName}>
      {appSettings.logoPath ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={appSettings.logoPath} alt={appSettings.appName} className="size-6 shrink-0 rounded object-contain" />
      ) : (
        <span className="flex size-6 shrink-0 items-center justify-center rounded bg-ops-accent text-ops-accent-fg">
          <Server className="size-3.5" />
        </span>
      )}
    </Link>
  );

  // Mode A: 52px Datadog Domain Rail + Hover/Click Flyout
  const domainRail = (
    <aside
      onMouseLeave={() => setFlyoutGroup(null)}
      className="flex h-full min-h-0 flex-col items-center border-r border-ops-border bg-ops-surface"
    >
      <div className="flex h-11 w-full items-center justify-center border-b border-ops-border">
        {brandMark}
      </div>

      <nav aria-label="Domains" className="flex w-full flex-1 flex-col items-center gap-1 py-2.5">
        {navigation.map((group) => {
          const Icon = domainIconMap[group.label] || Server;
          const isGroupActive = activeGroup?.label === group.label;
          const isFlyoutOpen = flyoutGroup === group.label;
          const label = groupLabel(group);
          return (
            <div
              key={group.label}
              onMouseEnter={() => setFlyoutGroup(group.label)}
              className="relative flex w-full justify-center"
            >
              <button
                type="button"
                onClick={() => setFlyoutGroup((cur) => (cur === group.label ? null : group.label))}
                aria-label={label}
                aria-expanded={isFlyoutOpen}
                title={label}
                className={clsx(
                  "relative flex size-9 items-center justify-center rounded transition-colors",
                  isGroupActive
                    ? "bg-ops-accent-soft text-ops-accent"
                    : isFlyoutOpen
                      ? "bg-ops-surface-raised text-ops-text"
                      : "text-ops-muted hover:bg-ops-surface-raised hover:text-ops-text",
                )}
              >
                {isGroupActive && (
                  <span aria-hidden className="absolute -left-[7px] top-1.5 bottom-1.5 w-0.5 rounded-r bg-ops-accent" />
                )}
                <Icon className="size-4" />
              </button>

              {isFlyoutOpen && (
                <div
                  role="region"
                  aria-label={label}
                  className="absolute left-full top-0 z-50 ml-1 w-52 animate-scale-in rounded-md border border-ops-border-strong bg-ops-surface p-1.5 shadow-[var(--shadow-overlay)]"
                >
                  <div className="border-b border-ops-border px-2 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ops-subtle">
                    {label}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {group.items.map((item) => {
                      const ItemIcon = iconMap[item.icon] || Server;
                      const isActive = activeHref === item.href;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setFlyoutGroup(null)}
                          className={clsx(
                            "flex h-7 items-center gap-2 rounded px-2 text-[12.5px] font-medium transition-colors",
                            isActive
                              ? "bg-ops-accent-soft text-ops-accent"
                              : "text-ops-muted hover:bg-ops-surface-raised hover:text-ops-text",
                          )}
                        >
                          <ItemIcon className="size-3.5 shrink-0" />
                          <span className="truncate">{itemLabel(item)}</span>
                          {item.href === "/admin/ncm/fleet" && <NcmFleetNavBadge />}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="flex w-full flex-col items-center gap-1 border-t border-ops-border py-2">
        <button
          type="button"
          onClick={() => switchNavMode("accordion")}
          aria-label={tNav("expandSidebar")}
          title={`${tNav("expandSidebar")} (Mode B Accordion)`}
          className="flex size-8 items-center justify-center rounded text-ops-subtle transition-colors hover:bg-ops-surface-raised hover:text-ops-text"
        >
          <PanelLeftOpen className="size-4" />
        </button>
      </div>
    </aside>
  );

  // Mode B (and Mobile Drawer): 208px Cloudflare Collapsible Accordion Sidebar
  const accordionSidebar = (isMobile: boolean) => (
    <aside className="flex h-full min-h-0 flex-col border-r border-ops-border bg-ops-surface">
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-ops-border px-3">
        <Link href="/checklist" className="flex min-w-0 items-center gap-2" title={appSettings.appName}>
          {appSettings.logoPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={appSettings.logoPath} alt={appSettings.appName} className="size-6 shrink-0 rounded object-contain" />
          ) : (
            <span className="flex size-6 shrink-0 items-center justify-center rounded bg-ops-accent text-ops-accent-fg">
              <Server className="size-3.5" />
            </span>
          )}
          <span className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-ops-text">{appSettings.appName}</span>
        </Link>
        {!isMobile ? (
          <button
            type="button"
            onClick={() => switchNavMode("rail")}
            aria-label={tNav("collapseSidebar")}
            title={`${tNav("collapseSidebar")} (Mode A Rail)`}
            className="hidden size-7 items-center justify-center rounded text-ops-subtle transition-colors hover:bg-ops-surface-raised hover:text-ops-text lg:flex"
          >
            <PanelLeftClose className="size-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label={tNav("closeNavigation")}
            className="flex size-7 items-center justify-center rounded text-ops-muted hover:bg-ops-surface-raised hover:text-ops-text"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <nav aria-label="Main" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 py-2.5">
        {navigation.map((group) => {
          const isGroupActive = activeGroup?.label === group.label;
          const isOpen = openGroups[group.label] ?? isGroupActive;
          const GroupIcon = domainIconMap[group.label] || Server;
          return (
            <div key={group.label} className="rounded">
              <button
                type="button"
                onClick={() => toggleGroup(group.label)}
                aria-expanded={isOpen}
                className={clsx(
                  "flex h-7 w-full items-center gap-1.5 rounded px-1.5 text-left text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors",
                  isGroupActive ? "text-ops-text" : "text-ops-subtle hover:bg-ops-surface-raised/60 hover:text-ops-muted",
                )}
              >
                <ChevronRight className={clsx("size-3 shrink-0 transition-transform duration-150", isOpen && "rotate-90")} />
                <GroupIcon className={clsx("size-3 shrink-0", isGroupActive ? "text-ops-accent" : "text-ops-subtle")} />
                <span className="flex-1 truncate">{groupLabel(group)}</span>
                {!isOpen && <span className="font-mono text-[10px] text-ops-subtle">{group.items.length}</span>}
              </button>
              {isOpen && (
                <div className="mt-0.5 space-y-0.5 pb-1 pl-2">
                  {group.items.map((item) => (
                    <NavLink
                      key={item.href}
                      item={item}
                      label={itemLabel(item)}
                      active={activeHref === item.href}
                    >
                      {item.href === "/admin/ncm/fleet" && <NcmFleetNavBadge />}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-ops-border p-2">
        <Link
          href="/profile"
          className="flex items-center gap-2 rounded px-2 py-1.5 transition-colors hover:bg-ops-surface-raised"
        >
          <Avatar user={user} className="size-6 text-[10px]" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-medium text-ops-text">{user.username}</span>
            <span className="block text-[10.5px] capitalize text-ops-subtle">{user.role}</span>
          </span>
        </Link>
      </div>
    </aside>
  );

  return (
    <div className="min-h-dvh text-ops-text">
      {/* Desktop Left Navigation (Mode A 52px Rail vs Mode B 208px Accordion) */}
      <div
        className={clsx(
          "hidden transition-[width] duration-150 ease-out lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:block",
          navMode === "rail" ? "lg:w-[52px]" : "lg:w-52",
        )}
      >
        {navMode === "rail" ? domainRail : accordionSidebar(false)}
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label={tNav("closeNavigation")}
            className="absolute inset-0 animate-fade-in bg-black/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative h-full w-[min(16.5rem,86vw)] animate-slide-in-left shadow-[var(--shadow-overlay)]">
            {accordionSidebar(true)}
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className={clsx("min-h-dvh transition-[padding] duration-150 ease-out", navMode === "rail" ? "lg:pl-[52px]" : "lg:pl-52")}>
        <header className="sticky top-0 z-30 border-b border-ops-border bg-ops-surface/95 backdrop-blur-md supports-[backdrop-filter]:bg-ops-surface/85">
          {/* 44px Compact Top Bar */}
          <div className="flex h-11 items-center justify-between gap-2 px-3 lg:px-5">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="flex size-7 items-center justify-center rounded border border-ops-border bg-ops-surface text-ops-muted lg:hidden"
                aria-label={tNav("openNavigation")}
              >
                <Menu className="size-4" />
              </button>

              {navMode === "rail" && (
                <Link href="/checklist" className="hidden items-center gap-1.5 pr-1 text-[13px] font-semibold tracking-[-0.01em] text-ops-text lg:flex">
                  <span className="truncate max-w-[140px]">{appSettings.appName}</span>
                </Link>
              )}

              {/* Active Site Switcher Pill (moved to top header for both modes) */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setSiteOpen((value) => !value)}
                  disabled={isPending || userSites.length <= 1}
                  aria-haspopup="listbox"
                  aria-expanded={siteOpen}
                  aria-controls="site-switcher-menu"
                  title={activeSite.name || tNav("noSiteSelected")}
                  className="inline-flex h-7 items-center gap-1.5 rounded border border-ops-border bg-ops-surface-raised px-2 text-xs font-medium text-ops-text transition-colors enabled:hover:border-ops-border-strong disabled:cursor-default"
                >
                  <span className="size-1.5 shrink-0 rounded-full bg-ops-success" aria-hidden />
                  <span className="max-w-[150px] truncate">{activeSite.name || tNav("noSiteSelected")}</span>
                  {userSites.length > 1 && <ChevronsUpDown className="size-3 shrink-0 text-ops-subtle" />}
                </button>

                {siteOpen && userSites.length > 1 && (
                  <>
                    <div role="presentation" className="fixed inset-0 z-40" onClick={() => setSiteOpen(false)} />
                    <div
                      id="site-switcher-menu"
                      role="listbox"
                      className="absolute left-0 top-full z-50 mt-1.5 w-64 origin-top-left animate-scale-in overflow-hidden rounded-md border border-ops-border-strong bg-ops-surface shadow-[var(--shadow-overlay)]"
                    >
                      <div className="border-b border-ops-border px-2.5 py-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ops-subtle">
                        {tNav("switchSite")}
                      </div>
                      <div className="max-h-64 overflow-y-auto p-1">
                        {userSites.map((site) => {
                          const current = site.id === activeSite.id;
                          return (
                            <button
                              key={site.id}
                              type="button"
                              role="option"
                              aria-selected={current}
                              onClick={() => handleSwitchSite(site.id)}
                              disabled={isPending || current}
                              className={clsx(
                                "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors",
                                current ? "bg-ops-accent-soft text-ops-text" : "text-ops-muted hover:bg-ops-surface-raised hover:text-ops-text",
                              )}
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-medium">{site.name}</span>
                                <span className="block font-mono text-[10.5px] text-ops-subtle">{site.code}</span>
                              </span>
                              {current && <Check className="size-3.5 shrink-0 text-ops-accent" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {breadcrumb && (
                <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1 text-xs md:flex">
                  <ChevronRight className="size-3.5 shrink-0 text-ops-subtle" aria-hidden />
                  <span className="truncate text-ops-muted">{breadcrumb.group}</span>
                  <ChevronRight className="size-3.5 shrink-0 text-ops-subtle" aria-hidden />
                  <span className="truncate font-medium text-ops-text" aria-current="page">{breadcrumb.item}</span>
                </nav>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label={tNav("search")}
                className="flex h-7 items-center gap-2 rounded border border-ops-border bg-ops-surface-raised px-2 text-xs text-ops-subtle transition-colors hover:border-ops-border-strong hover:text-ops-muted md:w-48 lg:w-56"
              >
                <Search className="size-3.5 shrink-0" />
                <span className="hidden flex-1 truncate text-left md:inline">{tNav("search")}…</span>
                <kbd className="hidden rounded border border-ops-border bg-ops-surface px-1 font-mono text-[10px] text-ops-muted md:inline">⌘K</kbd>
              </button>

              {/* Quick 1-click toggle between Mode A (Domain Rail) & Mode B (Accordion Sidebar) */}
              <button
                type="button"
                onClick={() => switchNavMode(navMode === "rail" ? "accordion" : "rail")}
                aria-label={navMode === "rail" ? "Switch to Accordion Sidebar" : "Switch to Domain Rail"}
                title={navMode === "rail" ? "Mode A: Domain Rail + Tabs (Click for Sidebar)" : "Mode B: Accordion Sidebar (Click for Rail)"}
                className="hidden h-7 items-center gap-1.5 rounded border border-ops-border bg-ops-surface px-2 text-[11px] font-medium text-ops-muted transition-colors hover:border-ops-border-strong hover:bg-ops-surface-raised hover:text-ops-text lg:inline-flex"
              >
                {navMode === "rail" ? <PanelLeftOpen className="size-3.5" /> : <PanelLeftClose className="size-3.5" />}
                <span className="hidden xl:inline">{navMode === "rail" ? "Rail" : "Sidebar"}</span>
              </button>

              <button
                type="button"
                onClick={() => switchLocale(otherLocale)}
                aria-label={tNav("switchLocale")}
                title={tNav("switchLocale")}
                className="hidden h-7 w-7 items-center justify-center rounded font-mono text-[11px] font-medium text-ops-muted transition-colors hover:bg-ops-surface-raised hover:text-ops-text sm:flex"
              >
                {otherLocale.toUpperCase()}
              </button>

              <ThemeToggle />

              <NotificationCenter
                username={user.username}
                activeSiteId={activeSite.id}
                label={tNav("notifications")}
              />

              <div className="mx-0.5 hidden h-4 w-px bg-ops-border sm:block" aria-hidden />

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserOpen((value) => !value)}
                  aria-haspopup="menu"
                  aria-expanded={userOpen}
                  aria-controls="user-menu"
                  className="flex h-7 items-center gap-1.5 rounded px-1 transition-colors hover:bg-ops-surface-raised"
                  title={user.username}
                >
                  <Avatar user={user} className="size-6 text-[10px]" />
                  <span className="hidden max-w-[96px] truncate text-xs font-medium text-ops-text xl:inline">{user.username}</span>
                </button>

                {userOpen && (
                  <>
                    <div role="presentation" className="fixed inset-0 z-40" onClick={() => setUserOpen(false)} />
                    <div
                      id="user-menu"
                      role="menu"
                      className="absolute right-0 top-full z-50 mt-1.5 w-56 origin-top-right animate-scale-in overflow-hidden rounded-md border border-ops-border-strong bg-ops-surface p-1 shadow-[var(--shadow-overlay)]"
                    >
                      <div className="flex items-center gap-2 px-2 py-1.5">
                        <Avatar user={user} className="size-7 text-[11px]" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-ops-text">{user.username}</p>
                          <p className="text-[11px] capitalize text-ops-muted">{user.role}</p>
                        </div>
                      </div>
                      <div className="my-1 h-px bg-ops-border" />
                      <Link
                        href="/profile"
                        role="menuitem"
                        onClick={() => setUserOpen(false)}
                        className="flex items-center gap-2 rounded px-2 py-1.5 text-xs text-ops-muted transition-colors hover:bg-ops-surface-raised hover:text-ops-text"
                      >
                        <User className="size-3.5" />
                        {tNav("profileSettings")}
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setUserOpen(false);
                          setPaletteOpen(true);
                        }}
                        className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs text-ops-muted transition-colors hover:bg-ops-surface-raised hover:text-ops-text"
                      >
                        <Search className="size-3.5" />
                        <span className="flex-1">{tNav("search")}</span>
                        <kbd className="font-mono text-[10px] text-ops-subtle">⌘K</kbd>
                      </button>
                      <div className="my-1 h-px bg-ops-border" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setUserOpen(false);
                          logout();
                        }}
                        className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs text-ops-danger transition-colors hover:bg-ops-danger-soft"
                      >
                        <LogOut className="size-3.5" />
                        {tNav("logOut")}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Mode A: 36px Horizontal Contextual Sub-Tab Bar for sibling routes of active domain */}
          {navMode === "rail" && activeGroup && (
            <nav
              aria-label={groupLabel(activeGroup)}
              className="hidden h-9 items-center gap-1 overflow-x-auto border-t border-ops-border/70 bg-ops-bg/60 px-5 lg:flex"
            >
              <span className="mr-2 shrink-0 border-r border-ops-border pr-3 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ops-subtle">
                {groupLabel(activeGroup)}
              </span>
              <div className="flex min-w-max items-center gap-0.5">
                {activeGroup.items.map((item) => {
                  const Icon = iconMap[item.icon] || Server;
                  const active = activeHref === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={clsx(
                        "relative flex h-9 items-center gap-1.5 px-2.5 text-[12.5px] font-medium transition-colors",
                        active ? "text-ops-text" : "text-ops-muted hover:text-ops-text",
                      )}
                    >
                      <Icon className={clsx("size-3.5 shrink-0", active ? "text-ops-accent" : "text-ops-subtle")} />
                      <span>{itemLabel(item)}</span>
                      {item.href === "/admin/ncm/fleet" && <NcmFleetNavBadge />}
                      {active && (
                        <span aria-hidden className="absolute inset-x-2 bottom-0 h-0.5 rounded-t bg-ops-accent" />
                      )}
                    </Link>
                  );
                })}
              </div>
            </nav>
          )}
        </header>

        <main id="main-content" className={navMode === "rail" ? "min-h-[calc(100dvh-80px)]" : "min-h-[calc(100dvh-44px)]"}>
          {children}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={commands}
        placeholder={tNav("searchPlaceholder")}
        emptyLabel={tNav("noResults")}
      />
    </div>
  );
}

function Avatar({ user, className }: { user: AppShellProps["user"]; className?: string }) {
  return (
    <span
      className={clsx(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-ops-border bg-ops-surface-raised font-semibold text-ops-muted",
        className,
      )}
    >
      {user.photoPath ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.photoPath} alt="" className="h-full w-full object-cover" />
      ) : (
        getInitials(user.username)
      )}
    </span>
  );
}

function NavLink({
  item,
  label,
  active,
  children,
}: {
  item: NavItem;
  label: string;
  active: boolean;
  children?: React.ReactNode;
}) {
  const Icon = iconMap[item.icon] || Server;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={clsx(
        "group relative flex h-[30px] items-center gap-2 rounded px-2 text-[12.5px] font-medium transition-colors",
        active ? "bg-ops-accent-soft text-ops-text" : "text-ops-muted hover:bg-ops-surface-raised/70 hover:text-ops-text",
      )}
    >
      {active && <span aria-hidden className="absolute -left-1 top-1.5 bottom-1.5 w-0.5 rounded-full bg-ops-accent" />}
      <Icon className={clsx("size-3.5 shrink-0 transition-colors", active ? "text-ops-accent" : "text-ops-subtle group-hover:text-ops-muted")} />
      <span className="truncate">{label}</span>
      {children}
    </Link>
  );
}
