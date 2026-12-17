import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  requireActiveSiteAction: vi.fn(),
  hasAdminAccess: vi.fn(),
  dbSelect: vi.fn(),
  dbInsert: vi.fn(),
}));

vi.mock("@/lib/action-auth", () => ({ requireActiveSiteAction: mocks.requireActiveSiteAction }));
vi.mock("@/lib/site-access", () => ({ hasAdminAccess: mocks.hasAdminAccess }));
vi.mock("@/db", () => ({
  db: {
    select: mocks.dbSelect,
    insert: mocks.dbInsert,
  },
}));

import { getNotifications, markNotificationRead } from "./notifications";

describe("notifications actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty feed when unauthorized", async () => {
    mocks.requireActiveSiteAction.mockResolvedValue({ ok: false, message: "Unauthorized" });
    const res = await getNotifications();
    expect(res).toEqual({
      items: [],
      counts: { all: 0, unread: 0, action: 0, audit: 0, system: 0 },
    });
  });

  it("persists read state via markNotificationRead", async () => {
    mocks.requireActiveSiteAction.mockResolvedValue({
      ok: true,
      activeSiteId: 1,
      session: { userId: 7, username: "vian", role: "superadmin" },
    });
    const onConflictDoUpdate = vi.fn().mockResolvedValue(undefined);
    mocks.dbInsert.mockReturnValue({
      values: () => ({ onConflictDoUpdate }),
    });

    const res = await markNotificationRead("incident:12:Open");
    expect(res).toEqual({ ok: true });
    expect(onConflictDoUpdate).toHaveBeenCalledOnce();
  });
});
