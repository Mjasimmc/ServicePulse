import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import {
  calculateUsageDashboard,
  normalizeUsageRecords,
  UsageDataError
} from "./metrics.ts";

async function loadSourceData(): Promise<unknown> {
  const source = await readFile(join(process.cwd(), "data", "service-usage.json"), "utf8");
  return JSON.parse(source) as unknown;
}

test("normalizes the supplied service usage records and reports source anomalies", async () => {
  const records = normalizeUsageRecords(await loadSourceData());
  const dashboard = calculateUsageDashboard(records);

  assert.equal(records.length, 241);
  assert.equal(dashboard.datasetRange.from, "2026-10-01");
  assert.equal(dashboard.datasetRange.to, "2026-10-30");
  assert.equal(dashboard.services.length, 8);
  assert.equal(dashboard.summary.requests, 44910249);
  assert.equal(dashboard.summary.errors, 168535);
  assert.equal(dashboard.summary.costUsd, 16822.04);
  assert.deepEqual(dashboard.dataQuality, {
    duplicateRecords: 1,
    caseVariantRecords: 1,
    missingLatencyRecords: 2,
    negativeCostRecords: 1,
    outOfOrderDateRecords: 1
  });
  assert.equal(dashboard.serviceUsage.find(({ service }) => service === "payments-api")?.records, 32);
});

test("aggregates service and date filters without hiding duplicate source rows", async () => {
  const records = normalizeUsageRecords(await loadSourceData());
  const dashboard = calculateUsageDashboard(records, {
    from: "2026-10-12",
    to: "2026-10-12",
    service: "PAYMENTS-API"
  });

  assert.equal(dashboard.recordCount, 2);
  assert.equal(dashboard.summary.requests, 185790);
  assert.equal(dashboard.summary.errors, 560);
  assert.equal(dashboard.summary.costUsd, 184.08);
  assert.deepEqual(dashboard.daily.map(({ date, requests }) => ({ date, requests })), [
    { date: "2026-10-12", requests: 185790 }
  ]);
  assert.deepEqual(dashboard.serviceUsage.map(({ service }) => service), ["payments-api"]);
});

test("rejects malformed records and invalid date ranges", async () => {
  const source = await loadSourceData();
  assert.ok(Array.isArray(source));
  const invalidRecords = structuredClone(source) as Array<Record<string, unknown>>;
  invalidRecords[0]!.errors = invalidRecords[0]!.requests as number + 1;
  assert.throws(() => normalizeUsageRecords(invalidRecords), UsageDataError);

  const records = normalizeUsageRecords(source);
  assert.throws(
    () => calculateUsageDashboard(records, { from: "2026-10-20", to: "2026-10-01" }),
    UsageDataError
  );
});
