/**
 * Response schemas for the WatchGuard Cloud APIs.
 *
 * All object schemas use `.passthrough()` and keep unknown enum/status values
 * as their raw numeric/string form — a new provider value must never throw and
 * is later treated as "needs review" by higher tickets. Column names are the
 * documented provider field names; dc-check's own snake_case DB columns are
 * mapped later in T03/T05, not here.
 */
import { z } from "zod";

const optStr = z.string().nullish().transform((v) => v ?? undefined);
const optInt = z.number().int().nullish().transform((v) => v ?? undefined);
const optNum = z.number().nullish().transform((v) => v ?? undefined);
const optBool = z.boolean().nullish().transform((v) => v ?? undefined);
const optId = z.union([z.string(), z.number()]).nullish().transform((v) => v ?? undefined);

// ---- Token (OAuth client-credentials) -------------------------------------

export const tokenResponseSchema = z
  .object({
    access_token: z.string(),
    token_type: optStr,
    expires_in: optNum,
  })
  .passthrough();

// ---- Accounts ---------------------------------------------------------------

export const accountSchema = z
  .object({
    id: optStr,
    account_id: optStr,
    name: optStr,
    account_type: optInt,
  })
  .passthrough();

// ---- Endpoint Security: devices / protection / tasks ------------------------

export const deviceSchema = z
  .object({
    device_id: optStr,
    host_name: optStr,
    ip_address: optStr,
    platform_id: optInt,
    operating_system: optStr,
    device_type: optInt,
    agent_version: optStr,
    group_path: optStr,
    last_connection: optStr,
  })
  .passthrough();

export const protectionStatusSchema = z
  .object({
    device_id: optStr,
    accumulated_protection_status: optInt,
    adaptive_defense_status: optInt,
    file_antivirus_status: optInt,
    firewall_status: optInt,
    protection_engine_update_status: optInt,
    knowledge_catalog_update_status: optInt,
    reboot_requested: optBool,
    reinstall_protection_requested: optBool,
    reinstall_agent_requested: optBool,
  })
  .passthrough();

export const unmanagedDeviceSchema = z
  .object({
    unmanaged_device_id: optStr,
    device_id: optStr,
    host_name: optStr,
    ip_address: optStr,
    status: optInt,
    installation_error: z.string().nullable().optional(),
    last_seen: optStr,
  })
  .passthrough();

export const managedConfigurationSchema = z
  .object({
    config_id: optStr,
    type: optInt,
    name: optStr,
  })
  .passthrough();

export const securityEventSchema = z
  .object({
    device_id: optStr,
    host_name: optStr,
    event_type: optInt,
    threat_name: optStr,
    file_path: optStr,
    md5: optStr,
    detected_at: optStr,
  })
  .passthrough();

/**
 * The live tasks list returns `id`, `name` and an object `status`
 * (`{ enabled, delivery_state, last_job_date }`); older documentation shows
 * `task_id`, `task_name` and a numeric status. Both are accepted and
 * normalized to `task_id`/`task_name` so callers read one shape.
 */
export const taskSchema = z
  .object({
    id: optId,
    task_id: optId,
    type: optInt,
    name: optStr,
    task_name: optStr,
    status: z.union([z.number().int(), z.object({}).passthrough()]).nullable().optional(),
    created_at: optStr,
  })
  .passthrough()
  .transform((task) => ({
    ...task,
    task_id: task.task_id ?? task.id,
    task_name: task.task_name ?? task.name,
  }));

export const taskJobStatusSchema = z
  .object({
    job_id: optStr,
    device_id: optStr,
    status: optInt,
    affected_items: z.number().int().nullable().optional(),
    start_time: optStr,
    finish_time: optStr,
  })
  .passthrough();

// ---- ThreatSync -------------------------------------------------------------

export const threatSyncIncidentSchema = z
  .object({
    id: optStr,
    category: optStr,
    type: optStr,
    threatScore: optInt,
    threat_score: optInt,
    severity: optStr,
    status: optStr,
    entities: z.union([
      z.array(z.unknown()),
      z.record(z.string(), z.object({}).passthrough()).transform((entities) =>
        Object.entries(entities).map(([entityId, entity]) => ({ ...entity, entityId })),
      ),
    ]).nullish().transform((v) => v ?? undefined),
    recommended_actions: z.array(z.unknown()).nullish().transform((v) => v ?? undefined),
    remediated: optBool,
  })
  .passthrough()
  .transform((incident) => ({
    ...incident,
    threat_score: incident.threatScore ?? incident.threat_score,
  }));

export const threatSyncActionSchema = z
  .object({
    id: optStr,
    action_id: optStr,
    status: optStr,
    command: optStr,
    entity_id: optStr,
  })
  .passthrough();

// ---- Envelopes --------------------------------------------------------------

/** `{ data: [...], total_items: n }` list envelope (devices, tasks, …). */
export const dataEnvelopeSchema = z
  .object({
    data: z.array(z.unknown()),
    total_items: z.number().int().nullable().optional(),
  })
  .passthrough();

/** ThreatSync field reference uses items; the published example uses groups._default. */
export const threatSyncListEnvelopeSchema = z.union([
  z.object({
    items: z.array(z.unknown()),
    count: z.number().int().nonnegative().nullable().optional(),
  }).passthrough(),
  z.object({
    groups: z.object({ _default: z.array(z.unknown()) }).passthrough(),
    count: z.number().int().nonnegative().nullable().optional(),
  }).passthrough(),
]);

export type DeviceRecord = z.infer<typeof deviceSchema>;
export type ProtectionStatusRecord = z.infer<typeof protectionStatusSchema>;
export type SecurityEventRecord = z.infer<typeof securityEventSchema>;
export type TaskRecord = z.infer<typeof taskSchema>;
export type TaskJobStatusRecord = z.infer<typeof taskJobStatusSchema>;
export type ThreatSyncIncidentRecord = z.infer<typeof threatSyncIncidentSchema>;