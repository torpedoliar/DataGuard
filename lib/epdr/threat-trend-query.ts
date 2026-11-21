import { sql } from "drizzle-orm";

/**
 * Daily detection counts grouped by the viewer's display calendar day.
 *
 * `detected_at` is a legacy UTC `timestamp without time zone`, so it is
 * interpreted as UTC before converting into the display zone.
 *
 * Exported so isolated PostgreSQL checks run the exact statement. `GROUP BY 1`
 * must reference the selected output column: PostgreSQL does not treat a
 * re-bound copy of the same parameterized `AT TIME ZONE` expression as equal
 * and rejects the query with SQLSTATE 42803 (grouped-columns violation).
 */
export function threatDailyQuery(siteId: number, since: Date, until: Date, timeZone: string) {
  return sql`
    SELECT to_char((detected_at AT TIME ZONE 'UTC') AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS date,
      category, count(*)::int AS total
    FROM epdr_detections
    WHERE site_id = ${siteId} AND ignored_reason IS NULL
      AND detected_at >= ${since} AND detected_at <= ${until}
    GROUP BY 1, category
    ORDER BY 1`;
}
