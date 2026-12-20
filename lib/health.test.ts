import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

const mockQuery = vi.fn();
const mockPoolOn = vi.fn();
let poolConstructorCount = 0;

vi.mock("pg", () => {
  class Pool {
    query: (...args: unknown[]) => unknown;
    on: (...args: unknown[]) => void;
    constructor() {
      poolConstructorCount++;
      this.query = (...args: unknown[]) => mockQuery(...args);
      this.on = (...args: unknown[]) => mockPoolOn(...args);
    }
  }
  return { Pool };
});

vi.mock("@/lib/database-url", () => ({
  buildDatabaseUrl: () => "postgresql://test:test@localhost:5432/dccheck",
}));

import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns 200 with status=ok and db=ok when DB query succeeds", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ "?column?": 1 }] });

    const res = await GET();
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.db).toBe("ok");
    expect(typeof body.timestamp).toBe("string");
  });

  it("returns 503 with status=degraded and db=down when DB query fails", async () => {
    mockQuery.mockRejectedValueOnce(new Error("connection refused"));

    const res = await GET();
    expect(res.status).toBe(503);

    const body = await res.json();
    expect(body.status).toBe("degraded");
    expect(body.db).toBe("down");
    expect(body.error).toBe("db: down");
  });

  it("reuses a singleton Pool across multiple health checks", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] });
    const okRes = await GET();
    expect(okRes.status).toBe(200);

    mockQuery.mockRejectedValueOnce(new Error("boom"));
    const failRes = await GET();
    expect(failRes.status).toBe(503);

    expect(poolConstructorCount).toBe(1);
  });
});
