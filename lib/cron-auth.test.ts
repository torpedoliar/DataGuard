import { afterEach, describe, expect, it } from "vitest";
import { isAuthorizedCronRequest } from "./cron-auth";

const originalCronSecret = process.env.CRON_SECRET;

afterEach(() => {
  if (originalCronSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalCronSecret;
});

function makeRequest(auth?: string): Request {
  const headers = new Headers();
  if (auth !== undefined) headers.set("authorization", auth);
  return new Request("http://localhost/api/cron/test", { headers });
}

describe("isAuthorizedCronRequest", () => {
  it("rejects when CRON_SECRET is unset or blank (fail-closed)", () => {
    delete process.env.CRON_SECRET;
    expect(isAuthorizedCronRequest(makeRequest())).toBe(false);
    expect(isAuthorizedCronRequest(makeRequest("Bearer anything"))).toBe(false);

    process.env.CRON_SECRET = "   ";
    expect(isAuthorizedCronRequest(makeRequest("Bearer    "))).toBe(false);
  });

  it("rejects missing or mismatched Bearer tokens", () => {
    process.env.CRON_SECRET = "super-secret-cron-token";
    expect(isAuthorizedCronRequest(makeRequest())).toBe(false);
    expect(isAuthorizedCronRequest(makeRequest("super-secret-cron-token"))).toBe(false);
    expect(isAuthorizedCronRequest(makeRequest("Bearer wrong-token"))).toBe(false);
  });

  it("accepts exact Bearer token when CRON_SECRET is configured", () => {
    process.env.CRON_SECRET = "super-secret-cron-token";
    expect(isAuthorizedCronRequest(makeRequest("Bearer super-secret-cron-token"))).toBe(true);
  });
});
