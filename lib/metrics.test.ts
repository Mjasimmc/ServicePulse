import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import {
  calculateDashboardView,
  DashboardDataError,
  normalizeDashboardData
} from "./metrics.ts";

async function loadSourceData(): Promise<unknown> {
  const source = await readFile(join(process.cwd(), "data", "service-usage.json"), "utf8");
  return JSON.parse(source) as unknown;
}

test("normalizes the supplied accounting snapshot and retains explicit nulls", async () => {
  const data = normalizeDashboardData(await loadSourceData());
  const grossProfit = data.metrics.find((metric) => metric.key === "gross_profit");
  const receivables = data.metrics.find((metric) => metric.key === "receivables");

  assert.equal(data.metrics.length, 12);
  assert.equal(grossProfit?.previous, -78267.38);
  assert.equal(grossProfit?.deltaPct, null);
  assert.equal(receivables?.previous, null);
  assert.equal(receivables?.deltaPct, null);
  assert.equal(data.metrics.find((metric) => metric.key === "total_sales")?.trend?.length, 11);
  assert.equal(data.metrics.find((metric) => metric.key === "gross_profit")?.trend, undefined);
});

test("calculates all-metric highlights and filters the breakdown and highlight together", async () => {
  const data = normalizeDashboardData(await loadSourceData());
  const allView = calculateDashboardView(data.metrics, null);

  assert.equal(allView.metrics.length, 12);
  assert.deepEqual(allView.highlights.map((metric) => metric.key), [
    "turnover",
    "receivables",
    "payables"
  ]);

  const filteredView = calculateDashboardView(data.metrics, "receivables");
  assert.deepEqual(filteredView.metrics.map((metric) => metric.key), ["receivables"]);
  assert.deepEqual(filteredView.highlights.map((metric) => metric.key), ["receivables"]);
  assert.equal(filteredView.highlights[0]?.value, 937221.01);
  assert.equal(filteredView.highlights[0]?.deltaPct, null);
});

test("rejects duplicate metric keys rather than silently overwriting one", async () => {
  const source = await loadSourceData();
  assert.ok(typeof source === "object" && source !== null);
  const duplicate = structuredClone(source) as {
    data: { metrics: unknown[] };
  };
  duplicate.data.metrics.push(duplicate.data.metrics[0]);

  assert.throws(() => normalizeDashboardData(duplicate), DashboardDataError);
});
