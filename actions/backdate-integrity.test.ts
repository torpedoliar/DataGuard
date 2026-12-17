import { describe, it, expect, vi, beforeEach } from "vitest";
import bcrypt from "bcryptjs";

const mocks = vi.hoisted(() => ({
  requireActiveSiteAction: vi.fn(),
  hasAdminAccess: vi.fn(),
  logAudit: vi.fn(),
  revalidatePath: vi.fn(),
  dbSelect: vi.fn(),
  dbInsert: vi.fn(),
  dbTransaction: vi.fn(),
  dbQueryChecklistEntriesFindFirst: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/action-auth", () => ({ requireActiveSiteAction: mocks.requireActiveSiteAction }));
vi.mock("@/lib/site-access", () => ({ hasAdminAccess: mocks.hasAdminAccess }));
vi.mock("@/lib/audit", () => ({ logAudit: mocks.logAudit }));
vi.mock("@/lib/upload", () => ({
  validateUpload: vi.fn(),
  saveUploadFile: vi.fn(),
  deleteUploadFile: vi.fn(),
  resolveStoredUploadPath: vi.fn(),
  UploadValidationError: class UploadValidationError extends Error {},
}));
vi.mock("@/actions/incidents", () => ({ createIncidentsForChecklistItems: vi.fn().mockResolvedValue([]) }));
vi.mock("@/db", () => ({
  db: {
    select: mocks.dbSelect,
    insert: mocks.dbInsert,
    transaction: mocks.dbTransaction,
    query: {
      checklistEntries: { findFirst: mocks.dbQueryChecklistEntriesFindFirst },
    },
  },
}));

import { submitChecklist } from "./checklist";

describe("submitChecklist backdate integrity control", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireActiveSiteAction.mockResolvedValue({
      ok: true,
      activeSiteId: 1,
      session: { userId: 10, username: "operator1", role: "staff" },
    });
  });

  it("rejects backdated submission when operator password is missing", async () => {
    const fd = new FormData();
    fd.set("checkDate", "2020-01-01");
    fd.set("checkTime", "08:00");
    fd.set("shift", "Pagi");
    fd.append("deviceId", "1");

    const res = await submitChecklist(undefined, fd);
    expect(res).toEqual({ message: "Password operator wajib diisi untuk audit backdate." });
    expect(mocks.dbTransaction).not.toHaveBeenCalled();
  });

  it("rejects backdated submission when operator password is wrong", async () => {
    const hash = await bcrypt.hash("correct-secret", 4);
    mocks.dbSelect.mockReturnValueOnce({
      from: () => ({
        where: () => ({
          limit: async () => [{ username: "operator1", passwordHash: hash }],
        }),
      }),
    });

    const fd = new FormData();
    fd.set("checkDate", "2020-01-01");
    fd.set("checkTime", "08:00");
    fd.set("shift", "Pagi");
    fd.set("backdatePassword", "wrong-password");
    fd.append("deviceId", "1");

    const res = await submitChecklist(undefined, fd);
    expect(res).toEqual({ message: "Password operator tidak sesuai. Verifikasi backdate ditolak." });
    expect(mocks.dbTransaction).not.toHaveBeenCalled();
  });
});
