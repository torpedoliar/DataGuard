import { NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/cron-auth";
import { runExecutionRetention } from "@/lib/epdr/retention";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await runExecutionRetention({ batchSize: 500 });
    return NextResponse.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      result,
    });
  } catch {
    // Never surface raw DB errors in the response.
    return NextResponse.json(
      { status: "error", error: "epdr_retention_failed" },
      { status: 500 },
    );
  }
}
