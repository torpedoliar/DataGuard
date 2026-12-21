import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AppLogo from "./app-logo";

describe("AppLogo", () => {
  it("renders the configured logo image when logoPath is provided", () => {
    const html = renderToStaticMarkup(
      React.createElement(AppLogo, {
        logoPath: "/uploads/settings/logo.png",
        appName: "CODEX-INFRA",
        size: "lg",
      }),
    );
    expect(html).toContain("<img");
    expect(html).toContain('src="/uploads/settings/logo.png"');
    expect(html).toContain('alt="CODEX-INFRA"');
  });

  it("renders the fallback icon container when logoPath is missing", () => {
    const html = renderToStaticMarkup(
      React.createElement(AppLogo, {
        logoPath: null,
        appName: "CODEX-INFRA",
        size: "sm",
      }),
    );
    expect(html).not.toContain("<img");
    expect(html).toContain("<svg");
    expect(html).toContain("bg-ops-accent");
  });
});
