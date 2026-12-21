"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import type { ReactNode } from "react";

export type SubNavItem = {
  href: string;
  label: string;
  icon?: ReactNode;
  /** Match only the exact path (for index routes like /admin/siem). */
  exact?: boolean;
};

/**
 * Underlined tab strip for sibling routes inside one feature area
 * (SIEM, NCM, admin inventory). Active state is derived from the pathname,
 * so it works with locale-prefixed URLs too.
 */
export default function SubNav({
  items,
  className,
  label = "Section",
  trailing,
}: {
  items: SubNavItem[];
  className?: string;
  label?: string;
  trailing?: ReactNode;
}) {
  const pathname = usePathname();
  const path = pathname.replace(/^\/(en|id)(?=\/|$)/, "") || "/";

  const isActive = (item: SubNavItem) =>
    item.exact ? path === item.href : path === item.href || path.startsWith(`${item.href}/`);

  const navList = (
    <ul className="flex min-w-max items-center gap-1 px-1">
      {items.map((item) => {
        const active = isActive(item);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "relative flex h-9 items-center gap-1.5 rounded-t px-2.5 text-[12.5px] font-medium transition-colors [&_svg]:size-3.5",
                active ? "text-ops-text" : "text-ops-muted hover:text-ops-text",
              )}
            >
              {item.icon}
              {item.label}
              <span
                aria-hidden
                className={clsx(
                  "absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-ops-accent transition-opacity duration-200",
                  active ? "opacity-100" : "opacity-0",
                )}
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );

  if (trailing) {
    return (
      <div className={clsx("-mx-1 flex flex-wrap items-center justify-between gap-2 border-b border-ops-border px-1", className)}>
        <nav aria-label={label} className="min-w-0 overflow-x-auto">
          {navList}
        </nav>
        <div className="shrink-0 py-1">{trailing}</div>
      </div>
    );
  }

  return (
    <nav aria-label={label} className={clsx("-mx-1 overflow-x-auto border-b border-ops-border", className)}>
      {navList}
    </nav>
  );
}
