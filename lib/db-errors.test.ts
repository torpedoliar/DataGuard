import { describe, expect, it } from "vitest";
import { isUniqueViolation, sqlStateOf } from "./db-errors";

describe("sqlStateOf", () => {
  it("reads a direct driver error", () => {
    expect(sqlStateOf(Object.assign(new Error("duplicate key"), { code: "23505" }))).toBe("23505");
  });

  it("reads the driver error Drizzle keeps on cause", () => {
    // db.transaction/query wraps the pg failure; the outer object has no code.
    const wrapped = new Error("Failed query", {
      cause: Object.assign(new Error("duplicate key value violates unique constraint"), { code: "23505" }),
    });
    expect(sqlStateOf(wrapped)).toBe("23505");
  });

  it("walks deeper wrappers", () => {
    const nested = new Error("outer", { cause: new Error("inner", { cause: { code: "23503" } }) });
    expect(sqlStateOf(nested)).toBe("23503");
  });

  it("returns undefined when no SQLSTATE is present", () => {
    expect(sqlStateOf(new Error("plain failure"))).toBeUndefined();
    expect(sqlStateOf(null)).toBeUndefined();
    expect(sqlStateOf("string failure")).toBeUndefined();
  });
});

describe("isUniqueViolation", () => {
  it("matches only unique_violation, wrapped or not", () => {
    expect(isUniqueViolation({ code: "23505" })).toBe(true);
    expect(isUniqueViolation(new Error("wrapped", { cause: { code: "23505" } }))).toBe(true);
    expect(isUniqueViolation({ code: "23503" })).toBe(false);
    expect(isUniqueViolation(new Error("plain"))).toBe(false);
  });
});
