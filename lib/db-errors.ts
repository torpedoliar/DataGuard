/**
 * PostgreSQL failure inspection that survives Drizzle's error wrapper.
 *
 * Drizzle rethrows every failed statement as `DrizzleQueryError` and keeps the
 * driver error on `cause`, so `error.code` on the thrown object is undefined.
 * Checking the outer object would silently downgrade a unique violation to a
 * generic outage.
 */
export function sqlStateOf(failure: unknown): string | undefined {
  let current: unknown = failure;
  for (let depth = 0; current && depth < 5; depth += 1) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string") return code;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

/** True for unique_violation, including one wrapped by Drizzle or a transaction. */
export function isUniqueViolation(failure: unknown): boolean {
  return sqlStateOf(failure) === "23505";
}
