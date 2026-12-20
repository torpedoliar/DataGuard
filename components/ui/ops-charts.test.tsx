import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  buildMonotoneCubicPath,
  formatMetricValue,
  OpsAreaChart,
  OpsGroupedBarChart,
  OpsHorizontalBarList,
  OpsSparkline,
} from "./ops-charts";

describe("OpsCharts telemetry primitives", () => {
  it("formats large counts and percentages cleanly", () => {
    expect(formatMetricValue(42)).toBe("42");
    expect(formatMetricValue(12500)).toBe("12.5k");
    expect(formatMetricValue(1_500_000)).toBe("1.5M");
    expect(formatMetricValue(94.6, "percent")).toBe("95%");
  });

  it("builds monotone cubic paths without NaN or bounds overshoot", () => {
    expect(buildMonotoneCubicPath([], 160)).toEqual({ linePath: "", areaPath: "" });
    const single = buildMonotoneCubicPath([{ x: 50, y: 80 }], 160);
    expect(single.linePath).toContain("M 50.00,80.00");

    const spike = buildMonotoneCubicPath(
      [
        { x: 0, y: 150 },
        { x: 100, y: 150 },
        { x: 200, y: 20 },
        { x: 300, y: 150 },
      ],
      160,
    );
    expect(spike.linePath).toContain("C ");
    expect(spike.linePath).not.toContain("NaN");
    expect(spike.areaPath).toContain("L 300.00,160.00 L 0.00,160.00 Z");
  });

  it("renders OpsSparkline, OpsAreaChart, OpsGroupedBarChart, and OpsHorizontalBarList", () => {
    const spark = renderToStaticMarkup(<OpsSparkline data={[0, 4, 2, 8]} />);
    expect(spark).toContain("<svg");
    expect(spark).toContain("linearGradient");

    const area = renderToStaticMarkup(
      <OpsAreaChart
        labels={["14 Dec", "15 Dec", "16 Dec"]}
        series={[
          { key: "raw", label: "Raw", color: "var(--color-ops-info)", values: [12, 48, 30] },
          { key: "parsed", label: "Parsed", color: "var(--color-ops-success)", values: [10, 44, 28] },
        ]}
      />,
    );
    expect(area).toContain("14 Dec");
    expect(area).toContain("16 Dec");
    expect(area).toContain("Raw");
    expect(area).toContain("Parsed");

    const grouped = renderToStaticMarkup(
      <OpsGroupedBarChart
        labels={["Jan", "Feb"]}
        series={[
          { key: "ok", label: "Healthy", color: "var(--color-ops-success)", values: [100, 120] },
          { key: "err", label: "Faulty", color: "var(--color-ops-danger)", values: [2, 1] },
        ]}
      />,
    );
    expect(grouped).toContain("Jan");
    expect(grouped).toContain("Feb");

    const bars = renderToStaticMarkup(
      <OpsHorizontalBarList
        items={[{ key: "net", label: "Network", value: 12 }, { key: "srv", label: "Server", value: 4 }]}
        unitLabel="incidents"
      />,
    );
    expect(bars).toContain("Network");
    expect(bars.replace(/<[^>]+>/g, "")).toContain("12 incidents");
    expect(bars).toContain("75%");
  });

  it("renders explicit empty states cleanly", () => {
    const emptyArea = renderToStaticMarkup(<OpsAreaChart labels={[]} series={[]} emptyLabel="No snapshots" />);
    expect(emptyArea).toContain("No snapshots");

    const emptyBars = renderToStaticMarkup(<OpsGroupedBarChart labels={[]} series={[]} emptyLabel="Empty bars" />);
    expect(emptyBars).toContain("Empty bars");
  });
});
