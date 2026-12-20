import { describe, expect, it } from "vitest";
import {
  accountSchema,
  dataEnvelopeSchema,
  deviceSchema,
  managedConfigurationSchema,
  protectionStatusSchema,
  securityEventSchema,
  taskJobStatusSchema,
  taskSchema,
  threatSyncActionSchema,
  threatSyncIncidentSchema,
  threatSyncListEnvelopeSchema,
  tokenResponseSchema,
  unmanagedDeviceSchema,
} from "./schemas";

import tokenFixture from "./fixtures/token.json";
import accountFixture from "./fixtures/account.json";
import devicesFixture from "./fixtures/devices.json";
import protectionFixture from "./fixtures/devices-protection-status.json";
import licensesFixture from "./fixtures/licenses.json";
import securityEventsFixture from "./fixtures/security-events.json";
import countersFixture from "./fixtures/security-event-counters.json";
import tasksFixture from "./fixtures/tasks.json";
import taskJobStatusFixture from "./fixtures/task-job-status.json";
import unmanagedFixture from "./fixtures/unmanaged-devices.json";
import managedConfigFixture from "./fixtures/managed-configurations.json";
import threatSyncIncidentsFixture from "./fixtures/threatsync-incidents.json";
import threatSyncIncidentFixture from "./fixtures/threatsync-incident.json";
import threatSyncActionFixture from "./fixtures/threatsync-incident-action.json";

describe("WatchGuard response schemas", () => {
  it("parse every checked-in fixture", () => {
    expect(tokenResponseSchema.safeParse(tokenFixture).success).toBe(true);
    expect(accountSchema.safeParse(accountFixture).success).toBe(true);
    expect(dataEnvelopeSchema.safeParse(devicesFixture).success).toBe(true);
    expect(deviceSchema.safeParse(devicesFixture.data[0]).success).toBe(true);
    expect(protectionStatusSchema.safeParse(protectionFixture.data[0]).success).toBe(true);
    expect(dataEnvelopeSchema.safeParse(licensesFixture).success).toBe(true);
    expect(securityEventSchema.safeParse(securityEventsFixture.data[0]).success).toBe(true);
    expect(dataEnvelopeSchema.safeParse(countersFixture).success).toBe(true);
    expect(taskSchema.safeParse(tasksFixture.data[0]).success).toBe(true);
    expect(taskJobStatusSchema.safeParse(taskJobStatusFixture.data[0]).success).toBe(true);
    expect(unmanagedDeviceSchema.safeParse(unmanagedFixture.data[0]).success).toBe(true);
    expect(managedConfigurationSchema.safeParse(managedConfigFixture.data[0]).success).toBe(true);
    expect(threatSyncListEnvelopeSchema.safeParse(threatSyncIncidentsFixture).success).toBe(true);
    expect(threatSyncIncidentSchema.safeParse(threatSyncIncidentFixture).success).toBe(true);
    expect(threatSyncActionSchema.safeParse(threatSyncActionFixture).success).toBe(true);
  });

  it("keeps unknown numeric enums as numbers instead of throwing", () => {
    const device = deviceSchema.safeParse({
      device_id: "x",
      device_type: 999,
      platform_id: 888,
      last_connection: "2026-11-09T00:00:00Z",
    });
    expect(device.success).toBe(true);
    if (device.success) {
      expect(device.data.device_type).toBe(999);
      expect(device.data.platform_id).toBe(888);
    }

    const status = protectionStatusSchema.safeParse({ device_id: "x", accumulated_protection_status: 99 });
    expect(status.success).toBe(true);
    if (status.success) expect(status.data.accumulated_protection_status).toBe(99);
  });

  it("preserves undocumented fields via passthrough", () => {
    const parsed = deviceSchema.safeParse({ device_id: "x", future_field: { nested: true } });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect((parsed.data as Record<string, unknown>).future_field).toEqual({ nested: true });
  });

  it("tolerates JSON null for optional fields across device, protection, unmanaged, event, and incident payloads", () => {
    const d = deviceSchema.parse({
      device_id: "dev-null",
      host_name: "OFFLINE-HOST",
      ip_address: null,
      platform_id: null,
      operating_system: null,
      device_type: null,
      agent_version: null,
      group_path: null,
      last_connection: null,
    });
    expect(d.ip_address).toBeUndefined();
    expect(d.platform_id).toBeUndefined();

    const p = protectionStatusSchema.parse({
      device_id: "dev-null",
      accumulated_protection_status: null,
      adaptive_defense_status: null,
      file_antivirus_status: null,
      firewall_status: null,
      protection_engine_update_status: null,
      knowledge_catalog_update_status: null,
      reboot_requested: null,
      reinstall_protection_requested: null,
      reinstall_agent_requested: null,
    });
    expect(p.reboot_requested).toBeUndefined();

    const u = unmanagedDeviceSchema.parse({
      unmanaged_device_id: "um-1",
      device_id: null,
      host_name: null,
      ip_address: null,
      status: null,
      installation_error: null,
      last_seen: null,
    });
    expect(u.status).toBeUndefined();

    const ev = securityEventSchema.parse({
      device_id: "dev-null",
      host_name: null,
      event_type: 1,
      threat_name: null,
      file_path: null,
      md5: null,
      detected_at: null,
    });
    expect(ev.threat_name).toBeUndefined();

    const inc = threatSyncIncidentSchema.parse({
      id: "inc-1",
      category: null,
      type: null,
      threatScore: null,
      severity: null,
      status: null,
      entities: null,
      recommended_actions: null,
      remediated: null,
    });
    expect(inc.entities).toBeUndefined();
    expect(inc.remediated).toBeUndefined();
  });
});