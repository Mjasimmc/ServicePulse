export interface ReportingRange {
  preset: string;
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
}

export interface Metric {
  key: string;
  label: string;
  basis: string;
  value: number;
  previous: number | null;
  deltaPct: number | null;
  trend?: number[];
}

export interface DashboardData {
  range: ReportingRange;
  metrics: Metric[];
}

export interface DashboardView {
  metrics: Metric[];
  highlights: Metric[];
}

const HIGHLIGHT_KEYS = new Set(["turnover", "receivables", "payables"]);

export class DashboardDataError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new DashboardDataError(`Expected ${field} to be a non-empty string.`);
  }
  return value;
}

function finiteNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new DashboardDataError(`Expected ${field} to be a finite number.`);
  }
  return value;
}

function nullableNumber(value: unknown, field: string): number | null {
  return value === null ? null : finiteNumber(value, field);
}

function dateString(value: unknown, field: string): string {
  const date = requiredString(value, field);
  const parsedDate = new Date(`${date}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
    || Number.isNaN(parsedDate.getTime())
    || parsedDate.toISOString().slice(0, 10) !== date
  ) {
    throw new DashboardDataError(`Expected ${field} to be a valid YYYY-MM-DD date.`);
  }
  return date;
}

export function normalizeDashboardData(input: unknown): DashboardData {
  if (!isRecord(input) || input.success !== true || !isRecord(input.data)) {
    throw new DashboardDataError("Expected a successful dashboard data response.");
  }

  const rawRange = input.data.range;
  if (!isRecord(rawRange)) {
    throw new DashboardDataError("Expected data.range to be an object.");
  }

  const range: ReportingRange = {
    preset: requiredString(rawRange.preset, "range.preset"),
    from: dateString(rawRange.from, "range.from"),
    to: dateString(rawRange.to, "range.to"),
    previousFrom: dateString(rawRange.previousFrom, "range.previousFrom"),
    previousTo: dateString(rawRange.previousTo, "range.previousTo")
  };

  if (range.from > range.to || range.previousFrom > range.previousTo) {
    throw new DashboardDataError("Reporting range start dates must not follow their end dates.");
  }

  if (!Array.isArray(input.data.metrics)) {
    throw new DashboardDataError("Expected data.metrics to be an array.");
  }

  const keys = new Set<string>();
  const metrics = input.data.metrics.map((rawMetric, index): Metric => {
    if (!isRecord(rawMetric)) {
      throw new DashboardDataError(`Expected metrics[${index}] to be an object.`);
    }

    const key = requiredString(rawMetric.key, `metrics[${index}].key`);
    if (keys.has(key)) {
      throw new DashboardDataError(`Duplicate metric key "${key}".`);
    }
    keys.add(key);

    let trend: number[] | undefined;
    if (rawMetric.trend !== undefined) {
      if (!Array.isArray(rawMetric.trend)) {
        throw new DashboardDataError(`Expected metrics[${index}].trend to be an array.`);
      }
      trend = rawMetric.trend.map((value, trendIndex) =>
        finiteNumber(value, `metrics[${index}].trend[${trendIndex}]`)
      );
    }

    return {
      key,
      label: requiredString(rawMetric.label, `metrics[${index}].label`),
      basis: requiredString(rawMetric.basis, `metrics[${index}].basis`),
      value: finiteNumber(rawMetric.value, `metrics[${index}].value`),
      previous: nullableNumber(rawMetric.previous, `metrics[${index}].previous`),
      deltaPct: nullableNumber(rawMetric.deltaPct, `metrics[${index}].deltaPct`),
      ...(trend === undefined ? {} : { trend })
    };
  });

  return { range, metrics };
}

export function calculateDashboardView(metrics: Metric[], metricKey: string | null): DashboardView {
  const filteredMetrics = metricKey === null
    ? metrics
    : metrics.filter((metric) => metric.key === metricKey);

  return {
    metrics: filteredMetrics,
    highlights: metricKey === null
      ? filteredMetrics.filter((metric) => HIGHLIGHT_KEYS.has(metric.key))
      : filteredMetrics
  };
}
