import { NextResponse } from "next/server";
import { Pool } from "pg";
import { buildDatabaseUrl } from "@/lib/database-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let _healthPool: Pool | null = null;

function getHealthPool(): Pool {
  if (!_healthPool) {
    const pool = new Pool({
      connectionString: buildDatabaseUrl(),
      max: 1,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 2_000,
    });
    pool.on("error", (err) => {
      console.error("[HEALTH] Pool error:", err);
    });
    _healthPool = pool;
  }
  return _healthPool;
}

export async function GET() {
  try {
    await getHealthPool().query("SELECT 1");
    return NextResponse.json({
      status: "ok",
      db: "ok",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    // Public, unauthenticated probe route — never leak internal error
    // details. Log server-side, return a sanitized status string.
    console.error("[HEALTH] DB check failed:", error);
    return NextResponse.json(
      {
        status: "degraded",
        db: "down",
        error: "db: down",
      },
      { status: 503 },
    );
  }
}
