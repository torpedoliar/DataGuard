import { timingSafeEqual } from "node:crypto";

/**
 * Verify `Authorization: Bearer <CRON_SECRET>` in fail-closed mode.
 * If `CRON_SECRET` is unset or empty, all external cron requests are rejected.
 */
export function isAuthorizedCronRequest(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) return false;

  const authHeader = request.headers.get("authorization");
  if (!authHeader) return false;

  const expected = `Bearer ${cronSecret}`;
  const a = Buffer.from(authHeader, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
