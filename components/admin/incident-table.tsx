import Link from "next/link";
import {
  DataTable,
  DataTableBody,
  DataTableEmpty,
  DataTableFrame,
  DataTableHead,
} from "@/components/ui/data-table";
import StatusBadge from "@/components/ui/status-badge";
import { getIncidentTargetLabel } from "@/lib/incidents";
import { getIncidentSeverityTone, getIncidentStatusTone, type UiTone } from "@/lib/ui/status";

type IncidentRow = {
  id: number;
  title: string;
  severity: string;
  status: string;
  dueDate: Date | null;
  deviceName: string | null;
  epdrHostName: string | null;
  assignee: string | null;
  isRecurring: boolean;
};

function formatDueDate(date: Date | null) {
  if (!date) return "-";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getDueTone(date: Date | null, status: string): UiTone {
  if (!date || status === "Verified") return "neutral";
  const due = new Date(date).getTime();
  const now = Date.now();
  if (due < now) return "danger";
  if (new Date(date).toDateString() === new Date().toDateString()) return "warning";
  return "neutral";
}

export default function IncidentTable({ incidents }: { incidents: IncidentRow[] }) {
  return (
    <DataTableFrame>
      <DataTable className="whitespace-nowrap">
        <DataTableHead>
          <tr>
            <th>Incident</th>
            <th>Device</th>
            <th>Severity</th>
            <th>Status</th>
            <th>Assignee</th>
            <th>Due</th>
            <th className="text-right">Action</th>
          </tr>
        </DataTableHead>
        <DataTableBody>
          {incidents.length === 0 ? (
            <DataTableEmpty
              colSpan={7}
              title="No incidents found"
              description="Change filters or wait for checklist Warning and Error items to create incidents."
            />
          ) : incidents.map((incident) => (
            <tr key={incident.id} className="transition-colors">
              <td>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-ops-subtle">#{incident.id}</span>
                  <span className="max-w-[360px] truncate font-medium text-ops-text">{incident.title}</span>
                  {incident.isRecurring && (
                    <span className="inline-flex items-center rounded border border-ops-warning/25 bg-ops-warning-soft px-1.5 py-0.5 text-[10.5px] font-medium leading-none text-ops-warning">
                      Recurring
                    </span>
                  )}
                </div>
              </td>
              <td className="text-xs text-ops-muted">{getIncidentTargetLabel({ deviceName: incident.deviceName, epdrHostName: incident.epdrHostName })}</td>
              <td>
                <StatusBadge tone={getIncidentSeverityTone(incident.severity)} dot>
                  {incident.severity}
                </StatusBadge>
              </td>
              <td>
                <StatusBadge tone={getIncidentStatusTone(incident.status)}>{incident.status}</StatusBadge>
              </td>
              <td className="text-xs text-ops-muted">{incident.assignee ?? "Unassigned"}</td>
              <td>
                <StatusBadge tone={getDueTone(incident.dueDate, incident.status)} className="font-mono">
                  {formatDueDate(incident.dueDate)}
                </StatusBadge>
              </td>
              <td className="text-right">
                <Link
                  href={`/admin/incidents/${incident.id}`}
                  className="inline-flex h-7 items-center justify-center rounded border border-ops-border bg-ops-surface px-2.5 text-xs font-medium text-ops-accent transition-colors hover:border-ops-accent/50 hover:bg-ops-surface-raised"
                >
                  Open
                </Link>
              </td>
            </tr>
          ))}
        </DataTableBody>
      </DataTable>
    </DataTableFrame>
  );
}
