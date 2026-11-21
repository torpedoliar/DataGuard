import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ auth: vi.fn(), insert: vi.fn(), audit: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/action-auth", () => ({ requireActiveSiteAdminAction: mocks.auth }));
vi.mock("@/lib/audit", () => ({ logAudit: mocks.audit }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("@/db", () => ({ db: { insert: mocks.insert } }));

import { createSiemIoc } from "./siem-iocs";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockResolvedValue({ ok: true, activeSiteId: 3, session: { userId: 9 } });
  mocks.audit.mockResolvedValue(undefined);
});

function form(): FormData {
  const data = new FormData();
  data.set("type", "ip");
  data.set("value", "203.0.113.9");
  data.set("severity", "High");
  return data;
}

describe("createSiemIoc duplicate handling", () => {
  it("returns the friendly duplicate message for a wrapped unique violation", async () => {
    // Drizzle rethrows the pg error on cause; the outer object has no SQLSTATE.
    mocks.insert.mockReturnValue({
      values: vi.fn().mockRejectedValue(Object.assign(new Error("Failed query"), {
        cause: Object.assign(new Error("duplicate key value violates unique constraint"), { code: "23505" }),
      })),
    });
    await expect(createSiemIoc(null, form())).resolves.toEqual({
      message: "IOC dengan type dan value ini sudah ada.",
    });
    expect(mocks.audit).not.toHaveBeenCalled();
  });

  it("still surfaces unrelated failures to the caller", async () => {
    mocks.insert.mockReturnValue({
      values: vi.fn().mockRejectedValue(Object.assign(new Error("Failed query"), {
        cause: Object.assign(new Error("connection terminated"), { code: "57P01" }),
      })),
    });
    await expect(createSiemIoc(null, form())).rejects.toThrow("Failed query");
  });

  it("records an audit entry on success", async () => {
    mocks.insert.mockReturnValue({ values: vi.fn().mockResolvedValue(undefined) });
    await expect(createSiemIoc(null, form())).resolves.toEqual({ success: true });
    expect(mocks.audit).toHaveBeenCalledOnce();
  });
});
