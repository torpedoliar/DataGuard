import { beforeEach, describe, expect, it, vi } from "vitest";
import path from "node:path";

const mocks = vi.hoisted(() => ({
  verifySession: vi.fn(),
  findFirst: vi.fn(),
  readFile: vi.fn(),
}));

vi.mock("@/lib/session", () => ({
  verifySession: (...args: unknown[]) => mocks.verifySession(...args),
}));

vi.mock("@/db", () => ({
  db: {
    query: {
      globalSettings: {
        findFirst: (...args: unknown[]) => mocks.findFirst(...args),
      },
    },
  },
}));

vi.mock("node:fs/promises", () => ({
  default: {
    readFile: (...args: unknown[]) => mocks.readFile(...args),
  },
}));

import { GET } from "./route";

const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);

function callGet(segments: string[]) {
  return GET(new Request("http://localhost/api/uploads/" + segments.join("/")) as never, {
    params: Promise.resolve({ path: segments }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.verifySession.mockResolvedValue(null);
  mocks.findFirst.mockResolvedValue({ logoPath: "/uploads/settings/logo.png", faviconPath: "/uploads/settings/favicon.png" });
  mocks.readFile.mockResolvedValue(PNG_BYTES);
});

describe("GET /api/uploads/[...path]", () => {
  it("rejects unauthenticated access to private upload files", async () => {
    const res = await callGet(["devices", "rack-photo.png"]);
    expect(res.status).toBe(401);
    expect(mocks.readFile).not.toHaveBeenCalled();
  });

  it("allows unauthenticated access only to active branding logo/favicon", async () => {
    const res = await callGet(["settings", "logo.png"]);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("public");
    expect(mocks.readFile).toHaveBeenCalledWith(path.resolve(process.cwd(), "public", "uploads", "settings", "logo.png"));
  });

  it("allows authenticated access to private uploads with private Cache-Control", async () => {
    mocks.verifySession.mockResolvedValue({ userId: 1, username: "staff", role: "staff" });
    const res = await callGet(["devices", "rack-photo.png"]);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, max-age=3600");
  });
});
