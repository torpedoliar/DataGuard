"use client";

import { approveSiemResponseAction, cancelSiemResponseAction, listSiemResponseActions, requestSiemResponseAction, type SiemResponseActionRow } from "@/actions/siem-response-actions";
import ActionButton from "@/components/ui/action-button";
import StatusBadge from "@/components/ui/status-badge";
import type { UiTone } from "@/lib/ui/status";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";

const STATUS_TONE: Record<string, UiTone> = {
  pending_approval: "warning",
  approved: "info",
  executed: "success",
  failed: "danger",
  cancelled: "neutral",
};

export default function SiemResponseActionsPanel({
  findingId,
  embedded = false,
}: {
  findingId: number;
  embedded?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(embedded);
  // Lazy-loaded on expand (same pattern as the Notes panel); nulled after a
  // successful mutation so the next open refetches fresh status.
  const [actions, setActions] = useState<SiemResponseActionRow[] | null>(null);
  const [requestState, requestAction, requestPending] = useActionState(requestSiemResponseAction, undefined);
  const [approveState, approveAction, approvePending] = useActionState(approveSiemResponseAction, undefined);
  const [cancelState, cancelAction, cancelPending] = useActionState(cancelSiemResponseAction, undefined);

  // Clear the cached list once per successful mutation so the next open
  // refetches (render-phase adjustment, the sanctioned replacement for
  // setState-in-effect). Server data refresh stays in the effect below.
  const [prevMutationStates, setPrevMutationStates] = useState({ requestState, approveState, cancelState });
  if (
    prevMutationStates.requestState !== requestState ||
    prevMutationStates.approveState !== approveState ||
    prevMutationStates.cancelState !== cancelState
  ) {
    setPrevMutationStates({ requestState, approveState, cancelState });
    if (requestState?.success || approveState?.success || cancelState?.success) {
      setActions(null);
    }
  }

  useEffect(() => {
    if (requestState?.success || approveState?.success || cancelState?.success) router.refresh();
  }, [requestState?.success, approveState?.success, cancelState?.success, router]);

  useEffect(() => {
    if (!open || actions !== null) return;
    let active = true;
    void listSiemResponseActions(findingId).then((rows) => {
      if (active) setActions(rows);
    });
    return () => {
      active = false;
    };
  }, [open, actions, findingId]);

  async function toggle() {
    setOpen((prev) => !prev);
    if (actions === null) setActions(await listSiemResponseActions(findingId));
  }

  const message = [requestState?.message, approveState?.message, cancelState?.message].find((value) => value && !(requestState?.success || approveState?.success || cancelState?.success));

  const body = (
    <div className={embedded ? "space-y-3" : "ops-panel-subtle w-full max-w-xl space-y-3 p-3"}>
      {actions === null ? (
        <p className="text-xs text-ops-muted">Loading respons…</p>
      ) : actions.length === 0 ? (
        <p className="text-xs text-ops-muted">Belum ada aksi respons diajukan.</p>
      ) : (
        <ul className="space-y-1.5">
          {actions.map((action) => (
            <li key={action.id} className="flex items-center justify-between gap-2 rounded border border-ops-border/70 bg-ops-surface p-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-ops-text">{action.actionType}</span>
                  <StatusBadge tone={STATUS_TONE[action.status] ?? "neutral"}>{action.status}</StatusBadge>
                </div>
                <div className="truncate text-[11px] text-ops-muted">
                  {action.webhookUrl} · oleh {action.requestedByName ?? "?"}{action.approvedByName ? ` · disetujui ${action.approvedByName}` : ""}
                  {action.responseStatus ? ` · HTTP ${action.responseStatus}` : ""}{action.error ? ` · ${action.error}` : ""}
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                {action.status === "pending_approval" && (
                  <form action={approveAction}>
                    <input type="hidden" name="id" value={action.id} />
                    <ActionButton type="submit" size="sm" variant="secondary" isPending={approvePending}>Approve</ActionButton>
                  </form>
                )}
                {action.status !== "executed" && action.status !== "cancelled" && (
                  <form action={cancelAction}>
                    <input type="hidden" name="id" value={action.id} />
                    <ActionButton type="submit" size="sm" variant="ghost" isPending={cancelPending}>Cancel</ActionButton>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <form action={requestAction} className="space-y-2 border-t border-ops-border/60 pt-2">
        <input type="hidden" name="findingId" value={findingId} />
        <div className="grid gap-1.5 sm:grid-cols-3">
          <select name="actionType" className="ops-input h-8 px-2 text-xs">
            <option value="block_ip">block_ip</option>
            <option value="disable_port">disable_port</option>
            <option value="isolate_host">isolate_host</option>
            <option value="custom">custom</option>
          </select>
          <input name="webhookUrl" required placeholder="https://fw-api.example/block" className="ops-input h-8 px-2 font-mono text-xs sm:col-span-2" />
        </div>
        <textarea name="payload" rows={2} placeholder='{"ip":"203.0.113.9"} (JSON opsional)' className="ops-input w-full px-2 py-1.5 font-mono text-xs" />
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-ops-muted">Eksekusi butuh approval admin lain (two-person rule).</p>
          <ActionButton type="submit" size="sm" isPending={requestPending}>Ajukan</ActionButton>
        </div>
      </form>
      {message && <p className="text-xs text-ops-danger">{message}</p>}
      {requestState?.errors && <p className="text-xs text-ops-danger">{Object.values(requestState.errors).flat().join(" ")}</p>}
    </div>
  );

  if (embedded) return body;

  return (
    <div className="space-y-2 text-left">
      <ActionButton type="button" size="sm" variant="ghost" onClick={() => void toggle()}>
        Respons{actions ? ` (${actions.length})` : ""}
      </ActionButton>
      {open && body}
    </div>
  );
}
