import { Fragment, type ReactNode } from "react";
import { getAuditGridData, type DailyCheck } from "@/actions/grid";
import GridFilters from "@/components/grid/grid-filters";
import GridExportButton from "@/components/grid/grid-export-button";
import PageHeader from "@/components/ui/page-header";
import DraggableScroll from "@/components/ui/draggable-scroll";
import { verifySession } from "@/lib/session";
import { CheckCircle2, Circle, Grid3X3, Thermometer, XCircle } from "lucide-react";
import { redirect } from "next/navigation";
import clsx from "clsx";

export default async function AuditGridPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await verifySession();
  if (!session) redirect("/login");

  const params = await searchParams;
  const startDate = params.startDate as string | undefined;
  const endDate = params.endDate as string | undefined;
  const statusFilter = params.status as string | undefined;

  const { dates, gridData, roomTempByDate } = await getAuditGridData(startDate, endDate);
  const todayIso = new Date().toISOString().split("T")[0];
  const rangeLabel = dates.length > 0 ? `${dates[0]} to ${dates[dates.length - 1]}` : "No date range";

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const dayName = date.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase();
    const dateMonth = date.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit" });
    return { dayName, dateMonth };
  };

  const filteredGridData = statusFilter && statusFilter !== "All"
    ? gridData.filter((device) => {
        return dates.some((date) => {
          const checks = device.statusHistory[date] || [];
          return checks.some((check) => check.status === statusFilter);
        });
      })
    : gridData;

  const groupedData = filteredGridData.reduce((acc, device) => {
    const categoryName = device.categoryName || "Uncategorized";
    if (!acc[categoryName]) {
      acc[categoryName] = {
        color: device.categoryColor || "var(--color-ops-accent)",
        devices: [],
      };
    }
    acc[categoryName].devices.push(device);
    return acc;
  }, {} as Record<string, { color: string; devices: typeof gridData }>);

  let totalChecks = 0;
  let okChecks = 0;
  let notOkChecks = 0;
  let devicesWithIssue = 0;

  filteredGridData.forEach((device) => {
    let hasIssue = false;
    dates.forEach((date) => {
      const checks = device.statusHistory[date] || [];
      checks.forEach((c) => {
        totalChecks++;
        if (c.status === "OK") okChecks++;
        else if (c.status === "NOT OK") {
          notOkChecks++;
          hasIssue = true;
        }
      });
    });
    if (hasIssue) devicesWithIssue++;
  });

  const totalPossibleChecks = filteredGridData.length * Math.max(1, dates.length);
  const coveragePct = totalPossibleChecks > 0 ? Math.round((totalChecks / totalPossibleChecks) * 100) : 0;

  return (
    <div className="flex w-full flex-col lg:h-[calc(100dvh-80px)] lg:overflow-hidden">
      <header className="flex-none border-b border-ops-border bg-ops-surface px-4 py-3 lg:px-6">
        <div className="mx-auto max-w-[1920px]">
          <PageHeader
            eyebrow="Operate / Audit Grid"
            title="Audit grid"
            description={`Sticky matrix for ${rangeLabel}. Drag horizontally to inspect daily device checks.`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <GridFilters />
                <GridExportButton />
              </div>
            }
          />
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="ops-panel grid flex-1 grid-cols-2 divide-x divide-y divide-ops-border overflow-hidden sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0">
              {[
                { label: "Devices", value: filteredGridData.length, dot: "bg-ops-info" },
                { label: "Checks", value: totalChecks, dot: "bg-ops-subtle" },
                { label: "OK", value: okChecks, dot: "bg-ops-success", meta: `${totalChecks > 0 ? Math.round((okChecks / totalChecks) * 100) : 0}%` },
                { label: "NOT OK", value: notOkChecks, dot: notOkChecks > 0 ? "bg-ops-danger" : "bg-ops-subtle" },
                { label: "Coverage", value: `${coveragePct}%`, dot: "bg-ops-accent" },
                { label: "With Issue", value: devicesWithIssue, dot: devicesWithIssue > 0 ? "bg-ops-warning" : "bg-ops-subtle" },
              ].map((stat) => (
                <div key={stat.label} className="px-3 py-1.5">
                  <div className="flex items-center gap-1.5">
                    <span aria-hidden className={`size-1.5 rounded-full ${stat.dot}`} />
                    <span className="text-[10.5px] font-medium uppercase tracking-[0.04em] text-ops-muted">{stat.label}</span>
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-1.5">
                    <span className="font-mono text-[15px] font-semibold leading-tight tabular-nums text-ops-text">{stat.value}</span>
                    {stat.meta && <span className="font-mono text-[10.5px] tabular-nums text-ops-muted">{stat.meta}</span>}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex shrink-0 items-center gap-2.5 text-[11px] text-ops-muted">
              <LegendItem icon={<CheckCircle2 className="size-3.5 text-ops-success" />} label="OK" />
              <LegendItem icon={<XCircle className="size-3.5 text-ops-danger" />} label="NOT OK" />
              <LegendItem icon={<Circle className="size-3.5 text-ops-muted" />} label="No check" />
            </div>
          </div>
        </div>
      </header>

      <DraggableScroll className="relative flex-1 overflow-auto px-4 lg:px-6">
        <div className="inline-block min-w-full align-middle">
          <table className="min-w-full border-collapse text-left text-sm">
            <thead className="bg-ops-surface-raised text-xs font-medium text-ops-muted">
              <tr>
                <th className="sticky left-0 top-0 z-40 min-w-[300px] border-b border-r border-ops-border bg-ops-surface py-3 pl-5 pr-3 shadow-[4px_0_16px_rgba(0,0,0,0.32)]">
                  Device Name
                </th>
                {dates.map((date) => {
                  const { dayName, dateMonth } = formatDate(date);
                  const isToday = date === todayIso;

                  return (
                    <th
                      key={date}
                      className={clsx(
                        "sticky top-0 z-30 min-w-[104px] border-b border-r border-ops-border px-3 py-3 text-center",
                        isToday ? "border-t-2 border-t-ops-accent bg-ops-accent/10" : "bg-ops-surface",
                      )}
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className={clsx("text-[11px]", isToday ? "text-ops-accent" : "text-ops-muted")}>
                          {dayName}
                        </span>
                        <span className="font-mono text-ops-muted">{dateMonth}</span>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-ops-border/55">
              {Object.entries(groupedData).length === 0 ? (
                <tr>
                  <td colSpan={dates.length + 1} className="px-5 py-12 text-center">
                    <Grid3X3 className="mx-auto size-8 text-ops-muted" />
                    <p className="mt-3 font-semibold text-ops-text">No grid data found</p>
                    <p className="mt-1 text-sm text-ops-muted">Change the date range or status filter.</p>
                  </td>
                </tr>
              ) : (
                Object.entries(groupedData).map(([categoryName, { color, devices }]) => (
                  <Fragment key={categoryName}>
                    <tr className="bg-ops-surface">
                      <td
                        colSpan={dates.length + 1}
                        className="sticky left-0 z-20 border-b border-r border-ops-border bg-ops-surface py-2 pl-5 pr-3 shadow-[4px_0_16px_rgba(0,0,0,0.32)]"
                      >
                        <div className="flex items-center gap-2">
                          <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
                          <span className="text-xs font-medium text-ops-muted">
                            {categoryName}
                          </span>
                          <span className="font-mono text-[11px] text-ops-muted">({devices.length})</span>
                        </div>
                      </td>
                    </tr>

                    {devices.map((device) => (
                      <tr key={device.id} className="group transition-colors hover:bg-ops-surface">
                        <td className="sticky left-0 z-10 whitespace-nowrap border-r border-ops-border bg-ops-bg py-2.5 pl-8 pr-3 shadow-[4px_0_16px_rgba(0,0,0,0.32)] group-hover:bg-ops-surface">
                          <div className="flex flex-col">
                            <span className="text-sm font-medium text-ops-text">{device.name}</span>
                            <span className="font-mono text-[11px] text-ops-muted">{device.locationName || "-"}</span>
                          </div>
                        </td>
                        {dates.map((date) => {
                          const checks: DailyCheck[] = device.statusHistory[date] || [];
                          const isToday = date === todayIso;

                          return (
                            <td
                              key={date}
                              className={clsx(
                                "whitespace-nowrap border-r border-ops-border/45 px-2 py-2 text-center align-top transition-colors hover:bg-white/[0.03]",
                                isToday && "bg-ops-accent/[0.045]",
                              )}
                            >
                              {checks.length === 0 ? (
                                <div className="flex min-h-8 items-center justify-center">
                                  <Circle className="size-3.5 text-ops-muted" />
                                </div>
                              ) : (
                                <div className="flex flex-col items-center justify-center gap-1">
                                  {checks.map((check, index) => (
                                    <GridStatusPill key={`${check.time}-${index}`} check={check} />
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </Fragment>
                ))
              )}
              {Object.keys(roomTempByDate ?? {}).length > 0 && (
                <tr className="border-t-2 border-ops-border bg-ops-surface-raised font-medium">
                  <td className="sticky left-0 z-20 border-r border-ops-border bg-ops-surface-raised py-2 pl-5 pr-3 shadow-[4px_0_16px_rgba(0,0,0,0.32)]">
                    <div className="flex items-center gap-2">
                      <Thermometer className="size-4 text-ops-accent" />
                      <span className="text-xs font-medium text-ops-text">Suhu ruangan</span>
                    </div>
                  </td>
                  {dates.map((date) => {
                    const temps = roomTempByDate?.[date] || [];
                    return (
                      <td key={date} className="border-r border-ops-border/45 px-2 py-2 text-center text-xs">
                        {temps.length === 0 ? (
                          <span className="text-ops-muted">-</span>
                        ) : (
                          <div className="flex flex-col gap-1">
                            {temps.map((t, idx) => (
                              <span
                                key={idx}
                                className={clsx(
                                  "rounded px-1.5 py-0.5 text-[10px] font-mono",
                                  t.includes("⚠")
                                    ? "bg-ops-warning-soft text-ops-warning font-semibold"
                                    : "bg-ops-bg text-ops-text"
                                )}
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </DraggableScroll>
    </div>
  );
}

function LegendItem({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-ops-border bg-ops-bg px-2.5 py-1">
      {icon}
      <span>{label}</span>
    </div>
  );
}

function GridStatusPill({ check }: { check: DailyCheck }) {
  const icon = check.status === "OK"
    ? <CheckCircle2 className="size-3.5 text-ops-success" />
    : <XCircle className="size-3.5 text-ops-danger" />;

  return (
    <div
      className={clsx(
        "group/tooltip relative flex items-center gap-1 rounded-full border px-2 py-0.5",
        check.status === "OK" && "border-ops-success/25 bg-ops-success-soft",
        check.status === "NOT OK" && "border-ops-danger/25 bg-ops-danger-soft",
      )}
      title={`${check.shift} Shift @ ${check.time}`}
    >
      <span className="max-w-[54px] truncate text-[10px] font-semibold text-ops-muted">{check.username}</span>
      {icon}
      <div className="pointer-events-none absolute -top-8 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-md border border-ops-border bg-ops-surface-raised px-2.5 py-1 text-[10px] text-ops-text opacity-0 transition-opacity group-hover/tooltip:opacity-100">
        {check.shift} | {check.time}
      </div>
    </div>
  );
}
