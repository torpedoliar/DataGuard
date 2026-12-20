"use client";

import { generateSiemAiAnalysis } from "@/actions/siem-ai";
import { assignSiemFinding, addSiemFindingComment, getSiemFindingComments, type SiemFindingCommentRow } from "@/actions/siem-finding-case";
import SiemResponseActionsPanel from "@/components/admin/siem-response-actions-panel";
import { createIncidentFromSiemFinding, updateSiemFindingStatus } from "@/actions/siem-findings";
import ActionButton from "@/components/ui/action-button";
import {
  DataTable,
  DataTableBody,
  DataTableEmpty,
  DataTableFrame,
  DataTableHead,
} from "@/components/ui/data-table";
import StatusBadge from "@/components/ui/status-badge";
import { getIncidentSeverityTone } from "@/lib/ui/status";
import { formatWibDateTime } from "@/lib/ui/datetime";
import { ArrowUpRight, ChevronRight, Eye, ShieldCheck, Sparkles, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useActionState, useEffect, useState } from "react";
import clsx from "clsx";

export type SiemFindingRow = {
  id: number;
  title: string;
  summary: string;
  humanAnalysis: string | null;
  recommendedAction: string | null;
  aiAnalysis: Record<string, unknown> | null;
  aiGeneratedAt: Date | null;
  severity: "Low" | "Medium" | "High" | "Critical";
  status: "Open" | "Acknowledged" | "Resolved";
  eventCount: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
  sampleEventIds: number[];
  correlationKey: string;
  createdIncidentId: number | null;
  assignedToId: number | null;
  assigneeName: string | null;
  ruleKey: string | null;
  ruleName: string | null;
  ruleCategory: string | null;
  siteName: string | null;
  deviceId: number | null;
  deviceName: string | null;
  sourceName: string | null;
  sourceIp: string | null;
};

type AssignableUser = { id: number; username: string };

function statusTone(status: SiemFindingRow["status"]) {
  if (status === "Open") return "info";
  if (status === "Acknowledged") return "warning";
  return "success";
}

function formatDate(date: Date) {
  return formatWibDateTime(date);
}

function FindingStatusForm({ finding }: { finding: SiemFindingRow }) {
  const router = useRouter();
  const [state, action, isPending] = useActionState(updateSiemFindingStatus, undefined);
  const [status, setStatus] = useState(finding.status);

  useEffect(() => {
    if (state?.success) router.refresh();
  }, [state?.success, router]);

  return (
    <form action={action} className="flex items-center gap-1.5">
      <input type="hidden" name="id" value={finding.id} />
      <select
        name="status"
        value={status}
        onChange={(event) => setStatus(event.target.value as SiemFindingRow["status"])}
        className="ops-input h-8 flex-1 px-2 text-xs"
      >
        <option value="Open">Open</option>
        <option value="Acknowledged">Acknowledged</option>
        <option value="Resolved">Resolved</option>
      </select>
      <ActionButton type="submit" size="sm" variant="secondary" isPending={isPending}>
        Save
      </ActionButton>
    </form>
  );
}

function CreateIncidentForm({ finding }: { finding: SiemFindingRow }) {
  const router = useRouter();
  const [state, action, isPending] = useActionState(createIncidentFromSiemFinding, undefined);
  const disabled = !finding.deviceId || Boolean(finding.createdIncidentId);

  useEffect(() => {
    if (state?.success) router.refresh();
  }, [state?.success, router]);

  if (finding.createdIncidentId) {
    return (
      <Link
        href={`/admin/incidents/${finding.createdIncidentId}`}
        className="inline-flex h-8 w-full items-center justify-between rounded border border-ops-danger/30 bg-ops-danger-soft px-2.5 text-xs font-semibold text-ops-danger hover:brightness-110"
      >
        <span>Open Incident #{finding.createdIncidentId}</span>
        <ArrowUpRight className="size-3.5" />
      </Link>
    );
  }

  return (
    <div className="space-y-1.5">
      <form action={action}>
        <input type="hidden" name="id" value={finding.id} />
        <ActionButton
          type="submit"
          size="sm"
          className="w-full"
          disabled={disabled}
          isPending={isPending}
          icon={<ShieldCheck className="size-3.5" />}
        >
          Escalate to Incident
        </ActionButton>
      </form>
      {!finding.deviceId && (
        <p className="text-[11px] text-ops-warning">
          Source belum terpetakan ke device.{" "}
          <Link href="/admin/siem/sources" className="font-medium underline">
            Map source →
          </Link>
        </p>
      )}
      {state?.message && !state.success && <p className="text-xs text-ops-danger">{state.message}</p>}
    </div>
  );
}

function formatRelativeCooldown(aiGeneratedAt: Date | null) {
  if (!aiGeneratedAt) return "never";
  const ageSec = Math.max(0, Math.floor((Date.now() - aiGeneratedAt.getTime()) / 1000));
  if (ageSec < 60) return `${ageSec}s ago`;
  if (ageSec < 3600) return `${Math.floor(ageSec / 60)}m ago`;
  return `${Math.floor(ageSec / 3600)}h ago`;
}

function GenerateAiAnalysisForm({ finding }: { finding: SiemFindingRow }) {
  const router = useRouter();
  const [state, action, isPending] = useActionState(generateSiemAiAnalysis, undefined);
  const blocked = state && "cooldownRemainingSec" in state && typeof (state as { cooldownRemainingSec?: number }).cooldownRemainingSec === "number";
  const cooldownSec = (state as { cooldownSec?: number } | undefined)?.cooldownSec;
  const cooldownRemainingSec = (state as { cooldownRemainingSec?: number } | undefined)?.cooldownRemainingSec;
  const lastRegeneratedAt = (state as { lastRegeneratedAt?: string } | undefined)?.lastRegeneratedAt;

  useEffect(() => {
    if (state?.success) router.refresh();
  }, [state?.success, router]);

  return (
    <div className="space-y-1">
      <form action={action}>
        <input type="hidden" name="id" value={finding.id} />
        <ActionButton type="submit" size="sm" variant="secondary" isPending={isPending} icon={<Sparkles className="size-3.5" />}>
          {finding.aiAnalysis ? "Regenerate AI" : "Run AI Analysis"}
        </ActionButton>
      </form>
      {state?.message && !state.success && <p className="break-words text-xs text-ops-danger">{state.message}</p>}
      {blocked && (
        <p className="text-[11px] text-ops-warning" title={lastRegeneratedAt ? `Last regenerated ${lastRegeneratedAt}` : undefined}>
          Cooldown {cooldownSec ?? "?"}s (try in {cooldownRemainingSec ?? "?"}s · last {formatRelativeCooldown(finding.aiGeneratedAt)}).
        </p>
      )}
    </div>
  );
}

function AiAnalysisBlock({ analysis }: { analysis: Record<string, unknown> }) {
  const summary = typeof analysis.summary === "string" ? analysis.summary : null;
  const likelyCause = typeof analysis.likelyCause === "string" ? analysis.likelyCause : null;
  const impact = typeof analysis.impact === "string" ? analysis.impact : null;
  const actions = Array.isArray(analysis.recommendedActions) ? analysis.recommendedActions.filter((item): item is string => typeof item === "string") : [];

  return (
    <div className="space-y-1.5 rounded border border-ops-info/25 bg-ops-info-soft p-2.5 text-xs leading-relaxed text-ops-info">
      {summary && <p><span className="font-semibold">AI Summary:</span> {summary}</p>}
      {likelyCause && <p><span className="font-semibold">Likely cause:</span> {likelyCause}</p>}
      {impact && <p><span className="font-semibold">Impact:</span> {impact}</p>}
      {actions.length > 0 && <p><span className="font-semibold">Next steps:</span> {actions.join(" ")}</p>}
    </div>
  );
}

function AssignUserForm({ finding, users }: { finding: SiemFindingRow; users: AssignableUser[] }) {
  const router = useRouter();
  const [assignState, assignAction, assignPending] = useActionState(assignSiemFinding, undefined);
  const [selectedUser, setSelectedUser] = useState(finding.assignedToId ? String(finding.assignedToId) : "");

  useEffect(() => {
    if (assignState?.success) router.refresh();
  }, [assignState?.success, router]);

  return (
    <div className="space-y-1">
      <form action={assignAction} className="flex items-center gap-1.5">
        <input type="hidden" name="id" value={finding.id} />
        {users.length > 0 ? (
          <select
            name="assigneeId"
            value={selectedUser}
            onChange={(event) => setSelectedUser(event.target.value)}
            className="ops-input h-8 flex-1 px-2 text-xs"
          >
            <option value="">Unassigned</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                @{u.username}
              </option>
            ))}
          </select>
        ) : (
          <input
            name="assigneeId"
            type="number"
            min={1}
            defaultValue={finding.assignedToId ?? ""}
            placeholder="User ID"
            className="ops-input h-8 flex-1 px-2 text-xs"
          />
        )}
        <ActionButton type="submit" size="sm" variant="secondary" isPending={assignPending} icon={<UserPlus className="size-3.5" />}>
          Assign
        </ActionButton>
      </form>
      {assignState?.message && !assignState.success && <p className="text-xs text-ops-danger">{assignState.message}</p>}
    </div>
  );
}

function InvestigationNotes({ findingId }: { findingId: number }) {
  const router = useRouter();
  const [comments, setComments] = useState<SiemFindingCommentRow[] | null>(null);
  const [commentState, commentAction, commentPending] = useActionState(addSiemFindingComment, undefined);

  const [prevCommentState, setPrevCommentState] = useState(commentState);
  if (prevCommentState !== commentState) {
    setPrevCommentState(commentState);
    if (commentState?.success) {
      setComments(null);
    }
  }

  useEffect(() => {
    if (commentState?.success) router.refresh();
  }, [commentState?.success, router]);

  useEffect(() => {
    if (comments !== null) return;
    let active = true;
    void getSiemFindingComments(findingId).then((rows) => {
      if (active) setComments(rows);
    });
    return () => {
      active = false;
    };
  }, [comments, findingId]);

  return (
    <div className="space-y-2 border-t border-ops-border pt-3">
      <h4 className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ops-subtle">
        Investigation Notes
      </h4>
      {comments === null ? (
        <p className="text-xs text-ops-muted">Loading notes…</p>
      ) : comments.length === 0 ? (
        <p className="text-xs text-ops-muted">Belum ada catatan investigasi.</p>
      ) : (
        <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
          {comments.map((comment) => (
            <li key={comment.id} className="rounded border border-ops-border bg-ops-surface-raised/60 p-2">
              <div className="font-mono text-[10.5px] text-ops-subtle">
                {comment.authorName ?? "unknown"} · {comment.createdAt ? formatDate(comment.createdAt) : ""}
              </div>
              <p className="mt-0.5 whitespace-pre-wrap text-xs text-ops-text">{comment.body}</p>
            </li>
          ))}
        </ul>
      )}
      <form action={commentAction} className="flex items-start gap-1.5">
        <input type="hidden" name="id" value={findingId} />
        <textarea
          name="body"
          rows={2}
          maxLength={5000}
          required
          placeholder="Tambah catatan investigasi…"
          className="ops-input w-full px-2 py-1.5 text-xs"
        />
        <ActionButton type="submit" size="sm" isPending={commentPending}>Kirim</ActionButton>
      </form>
      {commentState?.errors && <p className="text-xs text-ops-danger">{Object.values(commentState.errors).flat().join(" ")}</p>}
    </div>
  );
}

export default function SiemFindingTable({
  findings,
  users = [],
  highlightId,
}: {
  findings: SiemFindingRow[];
  users?: AssignableUser[];
  highlightId?: number;
}) {
  const [expandedId, setExpandedId] = useState<number | null>(highlightId ?? null);

  useEffect(() => {
    if (highlightId === undefined) return;
    setExpandedId(highlightId);
    const row = document.querySelector(`tr[data-finding-id="${highlightId}"]`);
    row?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightId]);

  return (
    <DataTableFrame>
      <DataTable>
        <DataTableHead>
          <tr>
            <th>Finding</th>
            <th>Rule</th>
            <th>Asset / Source</th>
            <th>Severity</th>
            <th>Status &amp; Owner</th>
            <th>Last Seen</th>
            <th className="text-right">Actions</th>
          </tr>
        </DataTableHead>
        <DataTableBody>
          {findings.length === 0 ? (
            <DataTableEmpty colSpan={7} title="No SIEM findings" description="Rule worker findings appear here after parsed events match enabled rules." />
          ) : findings.map((finding) => {
            const isExpanded = expandedId === finding.id;
            const eventsHref = finding.sampleEventIds.length
              ? `/admin/siem/events?eventIds=${finding.sampleEventIds.join(",")}`
              : `/admin/siem/events?sourceIp=${finding.sourceIp ?? ""}`;

            return (
              <Fragment key={finding.id}>
                <tr
                  data-finding-id={finding.id}
                  className={clsx(
                    "transition-colors",
                    finding.id === highlightId && "bg-ops-warning-soft/40",
                    isExpanded && "bg-ops-surface-raised/70",
                  )}
                >
                  <td className="max-w-[420px]">
                    <button
                      type="button"
                      onClick={() => setExpandedId((cur) => (cur === finding.id ? null : finding.id))}
                      aria-expanded={isExpanded}
                      className="group flex w-full items-start gap-2 text-left"
                    >
                      <ChevronRight className={clsx("mt-0.5 size-3.5 shrink-0 text-ops-subtle transition-transform duration-150 group-hover:text-ops-text", isExpanded && "rotate-90 text-ops-accent")} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs text-ops-subtle">#{finding.id}</span>
                          <span className="font-semibold text-ops-text group-hover:text-ops-accent">{finding.title}</span>
                          <StatusBadge tone="neutral" className="font-mono">{finding.eventCount} evt</StatusBadge>
                          {finding.aiAnalysis && <StatusBadge tone="info">AI</StatusBadge>}
                          {finding.createdIncidentId && (
                            <StatusBadge tone="danger">incident #{finding.createdIncidentId}</StatusBadge>
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-xs text-ops-muted">
                          {finding.humanAnalysis || finding.summary}
                        </p>
                      </div>
                    </button>
                  </td>
                  <td>
                    <div className="text-xs font-medium text-ops-text">{finding.ruleName || finding.ruleKey || "Unknown rule"}</div>
                    <div className="text-[11px] text-ops-subtle">{finding.ruleCategory || "Uncategorized"}</div>
                  </td>
                  <td>
                    {finding.deviceName ? (
                      <div className="text-xs font-medium text-ops-text">{finding.deviceName}</div>
                    ) : (
                      <Link href="/admin/siem/sources" className="inline-flex items-center gap-1 rounded border border-ops-warning/30 bg-ops-warning-soft px-1.5 py-0.5 text-[10.5px] font-medium text-ops-warning hover:underline">
                        Unmapped
                      </Link>
                    )}
                    <div className="mt-0.5 font-mono text-[11px] text-ops-muted">{finding.sourceName || finding.sourceIp || "No source"}</div>
                  </td>
                  <td>
                    <StatusBadge tone={getIncidentSeverityTone(finding.severity)} dot>{finding.severity}</StatusBadge>
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge tone={statusTone(finding.status)}>{finding.status}</StatusBadge>
                      <span className="text-[11px] text-ops-muted">
                        {finding.assigneeName ? `@${finding.assigneeName}` : "Unassigned"}
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap font-mono text-xs tabular-nums text-ops-muted">
                    {formatDate(finding.lastSeenAt)}
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <div className="inline-flex items-center gap-1">
                      <ActionButton href={eventsHref} variant="ghost" size="sm" icon={<Eye className="size-3.5" />}>
                        Events
                      </ActionButton>
                      <ActionButton
                        type="button"
                        variant={isExpanded ? "primary" : "secondary"}
                        size="sm"
                        onClick={() => setExpandedId((cur) => (cur === finding.id ? null : finding.id))}
                      >
                        {isExpanded ? "Close" : "Triage"}
                      </ActionButton>
                    </div>
                  </td>
                </tr>

                {isExpanded && (
                  <tr className="bg-ops-surface-sunken/70 hover:bg-ops-surface-sunken/70">
                    <td colSpan={7} className="border-t border-ops-border p-4">
                      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                        {/* Col 1: Context & AI Triage */}
                        <div className="ops-panel space-y-3 p-3.5 xl:col-span-5">
                          <div className="flex items-center justify-between gap-2 border-b border-ops-border pb-2">
                            <h3 className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ops-subtle">
                              Detection Context &amp; AI Triage
                            </h3>
                            <GenerateAiAnalysisForm finding={finding} />
                          </div>
                          <p className="text-xs leading-relaxed text-ops-text">
                            {finding.humanAnalysis || finding.summary}
                          </p>
                          {finding.recommendedAction && (
                            <div className="rounded border border-ops-success/25 bg-ops-success-soft px-2.5 py-2 text-xs text-ops-success">
                              <span className="font-semibold">Recommended:</span> {finding.recommendedAction}
                            </div>
                          )}
                          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded border border-ops-border bg-ops-surface-raised/50 p-2.5 text-xs">
                            <div>
                              <dt className="text-[10.5px] uppercase text-ops-subtle">First Seen</dt>
                              <dd className="font-mono text-[11px] tabular-nums text-ops-text">{formatDate(finding.firstSeenAt)}</dd>
                            </div>
                            <div>
                              <dt className="text-[10.5px] uppercase text-ops-subtle">Events</dt>
                              <dd className="font-mono text-[11px] tabular-nums text-ops-text">{finding.eventCount} matched</dd>
                            </div>
                            <div className="col-span-2">
                              <dt className="text-[10.5px] uppercase text-ops-subtle">Correlation Key</dt>
                              <dd className="truncate font-mono text-[11px] text-ops-muted" title={finding.correlationKey}>{finding.correlationKey}</dd>
                            </div>
                          </dl>
                          {finding.aiAnalysis && <AiAnalysisBlock analysis={finding.aiAnalysis} />}
                        </div>

                        {/* Col 2: Case Management, Escalation & Notes */}
                        <div className="ops-panel space-y-3 p-3.5 xl:col-span-4">
                          <h3 className="border-b border-ops-border pb-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ops-subtle">
                            Case Management &amp; Escalation
                          </h3>
                          <div className="space-y-2.5">
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-ops-muted">Workflow Status</label>
                              <FindingStatusForm finding={finding} />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-ops-muted">Assignee</label>
                              <AssignUserForm finding={finding} users={users} />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-ops-muted">Remediation Incident</label>
                              <CreateIncidentForm finding={finding} />
                            </div>
                          </div>
                          <InvestigationNotes findingId={finding.id} />
                        </div>

                        {/* Col 3: Response Actions */}
                        <div className="ops-panel space-y-2.5 p-3.5 xl:col-span-3">
                          <h3 className="border-b border-ops-border pb-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ops-subtle">
                            Automated Response (Two-Person Rule)
                          </h3>
                          <SiemResponseActionsPanel findingId={finding.id} embedded />
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </DataTableBody>
      </DataTable>
    </DataTableFrame>
  );
}
