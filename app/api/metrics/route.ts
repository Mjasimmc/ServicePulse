import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import {
  calculateUsageDashboard,
  isValidDate,
  normalizeUsageRecords
} from "@/lib/metrics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const hasFrom = url.searchParams.has("from");
  const hasTo = url.searchParams.has("to");
  const hasService = url.searchParams.has("service");
  const from = url.searchParams.get("from") ?? undefined;
  const to = url.searchParams.get("to") ?? undefined;
  const service = url.searchParams.get("service") ?? undefined;

  if ((hasFrom && !from) || (hasTo && !to) || (hasService && !service?.trim())) {
    return NextResponse.json({ error: "Date and service filters cannot be empty." }, { status: 400 });
  }
  if (
    (from !== undefined && !isValidDate(from))
    || (to !== undefined && !isValidDate(to))
    || (from !== undefined && to !== undefined && from > to)
  ) {
    return NextResponse.json({ error: "The usage date range is invalid." }, { status: 400 });
  }

  try {
    const source = await readFile(join(process.cwd(), "data", "service-usage.json"), "utf8");
    const records = normalizeUsageRecords(JSON.parse(source) as unknown);
    if (service !== undefined && !records.some((record) => record.service.toLowerCase() === service.toLowerCase())) {
      return NextResponse.json(
        { error: `Unknown service "${service}". Choose one of: ${[...new Set(records.map(({ service: name }) => name.toLowerCase()))].sort().join(", ")}.` },
        { status: 400 }
      );
    }

    return NextResponse.json(calculateUsageDashboard(records, { from, to, service }));
  } catch (error) {
    console.error("Unable to load or normalize service usage data.", error);
    return NextResponse.json(
      { error: "Service usage data is unavailable or invalid. Check the server logs." },
      { status: 500 }
    );
  }
}
