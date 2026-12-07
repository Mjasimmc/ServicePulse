export interface UsageRecord {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95Ms: number | null;
  costUsd: number;
}

export interface UsageFilters {
  from?: string;
  to?: string;
  service?: string;
}

export interface UsageSummary {
  requests: number;
  errors: number;
  errorRatePct: number;
  meanP95Ms: number | null;
  costUsd: number;
}

export interface DailyUsage {
  date: string;
  requests: number;
  errors: number;
  costUsd: number;
}

export interface ServiceUsage extends UsageSummary {
  service: string;
  regions: string[];
  records: number;
}

export interface DataQuality {
  duplicateRecords: number;
  caseVariantRecords: number;
  missingLatencyRecords: number;
  negativeCostRecords: number;
  outOfOrderDateRecords: number;
}

export interface UsageDashboard {
  datasetRange: { from: string; to: string };
  range: { from: string; to: string };
  services: string[];
  recordCount: number;
  summary: UsageSummary;
  daily: DailyUsage[];
  serviceUsage: ServiceUsage[];
  dataQuality: DataQuality;
}

export class UsageDataError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new UsageDataError(`Expected ${field} to be a non-empty string.`);
  }
  return value;
}

function finiteNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new UsageDataError(`Expected ${field} to be a finite number.`);
  }
  return value;
}

export function isValidDate(value: string): boolean {
  const parsedDate = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(parsedDate.getTime())
    && parsedDate.toISOString().slice(0, 10) === value;
}

function dateString(value: unknown, field: string): string {
  const date = requiredString(value, field);
  if (!isValidDate(date)) {
    throw new UsageDataError(`Expected ${field} to be a valid YYYY-MM-DD date.`);
  }
  return date;
}

function nonNegativeInteger(value: unknown, field: string): number {
  const number = finiteNumber(value, field);
  if (!Number.isInteger(number) || number < 0) {
    throw new UsageDataError(`Expected ${field} to be a non-negative integer.`);
  }
  return number;
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function summarize(records: UsageRecord[]): UsageSummary {
  const requests = records.reduce((total, record) => total + record.requests, 0);
  const errors = records.reduce((total, record) => total + record.errors, 0);
  const latencyValues = records.flatMap(({ p95Ms }) => p95Ms === null ? [] : [p95Ms]);
  const meanP95Ms = latencyValues.length === 0
    ? null
    : latencyValues.reduce((total, latency) => total + latency, 0) / latencyValues.length;

  return {
    requests,
    errors,
    errorRatePct: requests === 0 ? 0 : (errors / requests) * 100,
    meanP95Ms,
    costUsd: roundCurrency(records.reduce((total, record) => total + record.costUsd, 0))
  };
}

export function normalizeUsageRecords(input: unknown): UsageRecord[] {
  if (!Array.isArray(input)) {
    throw new UsageDataError("Expected service usage data to be an array.");
  }

  return input.map((rawRecord, index): UsageRecord => {
    if (!isRecord(rawRecord)) {
      throw new UsageDataError(`Expected records[${index}] to be an object.`);
    }

    const requests = nonNegativeInteger(rawRecord.requests, `records[${index}].requests`);
    const errors = nonNegativeInteger(rawRecord.errors, `records[${index}].errors`);
    if (errors > requests) {
      throw new UsageDataError(`Expected records[${index}].errors not to exceed requests.`);
    }

    const rawLatency = rawRecord.p95_ms;
    const p95Ms = rawLatency === null ? null : finiteNumber(rawLatency, `records[${index}].p95_ms`);
    if (p95Ms !== null && p95Ms < 0) {
      throw new UsageDataError(`Expected records[${index}].p95_ms not to be negative.`);
    }

    return {
      date: dateString(rawRecord.date, `records[${index}].date`),
      service: requiredString(rawRecord.service, `records[${index}].service`),
      region: requiredString(rawRecord.region, `records[${index}].region`),
      requests,
      errors,
      p95Ms,
      costUsd: finiteNumber(rawRecord.cost_usd, `records[${index}].cost_usd`)
    };
  });
}

function getDataQuality(records: UsageRecord[]): DataQuality {
  const seenRecords = new Set<string>();
  let duplicateRecords = 0;
  let outOfOrderDateRecords = 0;

  records.forEach((record, index) => {
    const signature = JSON.stringify(record);
    if (seenRecords.has(signature)) duplicateRecords += 1;
    seenRecords.add(signature);
    const previousRecord = records[index - 1];
    if (previousRecord && record.date < previousRecord.date) {
      outOfOrderDateRecords += 1;
    }
  });

  return {
    duplicateRecords,
    caseVariantRecords: records.filter((record) => record.service !== record.service.toLowerCase()).length,
    missingLatencyRecords: records.filter((record) => record.p95Ms === null).length,
    negativeCostRecords: records.filter((record) => record.costUsd < 0).length,
    outOfOrderDateRecords
  };
}

export function calculateUsageDashboard(
  records: UsageRecord[],
  filters: UsageFilters = {}
): UsageDashboard {
  const sortedDates = records.map(({ date }) => date).sort();
  if (sortedDates.length === 0) {
    throw new UsageDataError("Service usage data must contain at least one record.");
  }

  const datasetRange = {
    from: sortedDates[0],
    to: sortedDates[sortedDates.length - 1]
  };
  const from = filters.from ?? datasetRange.from;
  const to = filters.to ?? datasetRange.to;
  if (!isValidDate(from) || !isValidDate(to) || from > to) {
    throw new UsageDataError("The usage date range is invalid.");
  }

  const services = [...new Set(records.map(({ service }) => service.toLowerCase()))].sort();
  const selectedService = filters.service?.toLowerCase();
  const filteredRecords = records.filter((record) =>
    record.date >= from
    && record.date <= to
    && (selectedService === undefined || record.service.toLowerCase() === selectedService)
  );

  const byDate = new Map<string, UsageRecord[]>();
  const byService = new Map<string, UsageRecord[]>();
  for (const record of filteredRecords) {
    const dateRecords = byDate.get(record.date) ?? [];
    dateRecords.push(record);
    byDate.set(record.date, dateRecords);

    const serviceRecords = byService.get(record.service.toLowerCase()) ?? [];
    serviceRecords.push(record);
    byService.set(record.service.toLowerCase(), serviceRecords);
  }

  const daily = [...byDate.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, dateRecords]) => ({
      date,
      requests: dateRecords.reduce((total, record) => total + record.requests, 0),
      errors: dateRecords.reduce((total, record) => total + record.errors, 0),
      costUsd: roundCurrency(dateRecords.reduce((total, record) => total + record.costUsd, 0))
    }));

  const serviceUsage = [...byService.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([service, serviceRecords]) => ({
      service,
      regions: [...new Set(serviceRecords.map(({ region }) => region))].sort(),
      records: serviceRecords.length,
      ...summarize(serviceRecords)
    }));

  return {
    datasetRange,
    range: { from, to },
    services,
    recordCount: filteredRecords.length,
    summary: summarize(filteredRecords),
    daily,
    serviceUsage,
    dataQuality: getDataQuality(records)
  };
}
