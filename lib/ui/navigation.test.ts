import { describe, expect, it } from "vitest";
import { getAppNavigation } from "./navigation";

describe("app navigation", () => {
  it("shows operator, resolve and read-only EPDR security groups to staff", () => {
    const groups = getAppNavigation("staff");
    expect(groups.map((group) => group.label)).toEqual(["Operate", "Resolve", "Security"]);
    const hrefs = groups.flatMap((group) => group.items.map((item) => item.href));
    expect(hrefs).toContain("/audit/new");
    expect(hrefs).toContain("/admin/epdr");
    expect(hrefs).not.toContain("/admin/epdr/threats");
    expect(hrefs).not.toContain("/admin/users");
    expect(hrefs).not.toContain("/admin/siem"); // SIEM stays admin-only
  });

  it("shows admin management items to admins", () => {
    const hrefs = getAppNavigation("admin").flatMap((group) => group.items.map((item) => item.href));
    expect(hrefs).toContain("/admin");
    expect(hrefs).toContain("/admin/incidents");
    expect(hrefs).toContain("/admin/device-groups");
    expect(hrefs).toContain("/admin/ncm");
    expect(hrefs).not.toContain("/admin/settings"); // global settings are superadmin-only
    expect(hrefs).not.toContain("/admin/sites");
    expect(hrefs).not.toContain("/admin/backup");
  });

  it("shows global management items to superadmins", () => {
    const hrefs = getAppNavigation("superadmin").flatMap((group) => group.items.map((item) => item.href));
    expect(hrefs).toContain("/admin/users");
    expect(hrefs).toContain("/admin/sites");
    expect(hrefs).toContain("/admin/settings");
    expect(hrefs).toContain("/admin/backup");
    expect(hrefs).toContain("/admin/update");
  });
});
