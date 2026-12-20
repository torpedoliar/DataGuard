import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

export default function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  // "Admin / Inventory" style eyebrows render as a quiet breadcrumb trail.
  const crumbs = eyebrow ? eyebrow.split("/").map((part) => part.trim()).filter(Boolean) : [];

  return (
    <div className="flex animate-enter flex-col gap-2.5 border-b border-ops-border/70 pb-3 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {crumbs.length > 0 && (
          <p className="mb-1 flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.06em] text-ops-subtle">
            {crumbs.map((crumb, index) => (
              <span key={`${crumb}-${index}`} className="flex items-center gap-1">
                {index > 0 && <ChevronRight className="size-3 text-ops-subtle" aria-hidden />}
                <span className={index === crumbs.length - 1 ? "text-ops-muted" : undefined}>{crumb}</span>
              </span>
            ))}
          </p>
        )}
        <h1 className="font-display text-[18px] font-semibold leading-tight tracking-[-0.02em] text-ops-text sm:text-[20px]">{title}</h1>
        {description && <p className="mt-0.5 max-w-[72ch] text-[12.5px] leading-snug text-ops-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-1.5">{actions}</div>}
    </div>
  );
}
