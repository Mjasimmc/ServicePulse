import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import {
  calculateDashboardView,
  normalizeDashboardData
} from "@/lib/metrics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const hasFilter = url.searchParams.has("metric");
  const metricKey = hasFilter ? url.searchParams.get("metric") : null;

  try {
    const source = await readFile(join(process.cwd(), "data", "service-usage.json"), "utf8");
    const data = normalizeDashboardData(JSON.parse(source) as unknown);
    const availableMetrics = data.metrics.map(({ key, label }) => ({ key, label }));

    if (hasFilter && (!metricKey || metricKey.trim() === "")) {
      return NextResponse.json({ error: "The metric filter cannot be empty." }, { status: 400 });
    }
    if (metricKey !== null && !data.metrics.some((metric) => metric.key === metricKey)) {
      return NextResponse.json(
        {
          error: `Unknown metric "${metricKey}". Choose one of: ${availableMetrics.map(({ key }) => key).join(", ")}.`
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      range: data.range,
      availableMetrics,
      ...calculateDashboardView(data.metrics, metricKey)
    });
  } catch (error) {
    console.error("Unable to load or normalize accounting dashboard data.", error);
    return NextResponse.json(
      { error: "Dashboard data is unavailable or invalid. Check the server logs." },
      { status: 500 }
    );
  }
}
