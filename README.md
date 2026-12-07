# ServicePulse Dashboard

ServicePulse is a read-only observability dashboard built with Next.js, React,
and TypeScript. It turns the local service usage dataset in
`data/service-usage.json` into an application-style operations interface for
reviewing traffic, reliability, latency, costs, and source-data quality.

## What was implemented

### Application views

- **Overview** (`/`) displays request volume, errors, mean reported p95 latency,
  total cost, service health, daily request volume, and recent cost summaries.
- **Alerts** (`/alerts`) lists anomalies derived only from the existing metrics
  and source records. No separate or simulated alert dataset is used.
- **Costs** (`/costs`) provides a dedicated cost workspace with total cost,
  daily average, highest-cost day, and a complete daily cost table.

### Navigation and notifications

- The sidebar contains only the three working application areas:
  Overview, Alerts, and Costs.
- The Alerts navigation item and notification bell show the total number of
  detected source anomalies.
- The notification menu summarizes each anomaly type and links to the Alerts
  page.
- The sidebar supports collapse and mobile drawer behaviour.
- The top bar stays fixed while browsing and is designed to operate across the
  full available workspace width.

### Dashboard experience

- The overview title, reporting period, date controls, service filter, reset
  action, and anomaly badge share the top workspace area.
- Filters update the dashboard without leaving the page.
- Invalid date ranges are explained inline.
- Service health highlights services that need attention based on error rate or
  p95 latency.
- Tables and charts remain responsive and support horizontal scrolling on
  smaller screens.
- Loading, empty, and error states are displayed for API and data failures.
- The interface uses a consistent slate/indigo palette, compact spacing, clear
  section boundaries, accessible focus states, and reduced-motion support.

## Screens

| Route | Purpose |
| --- | --- |
| `/` | Filtered service usage overview |
| `/alerts` | Source-data anomaly listing |
| `/costs` | Full cost breakdown |
| `/api/metrics` | Aggregated dashboard and data-quality JSON |

## Technology

- Next.js 15 App Router
- React 19
- TypeScript
- Plain CSS and inline SVG icons
- Node.js file-based data source
- Native `Intl` formatters for numbers, currency, and dates

No UI framework or additional chart dependency is required.

## Data source

The application reads `data/service-usage.json`. Each source record contains:

```json
{
  "date": "2026-10-01",
  "service": "auth-api",
  "region": "ap-south-1",
  "requests": 179502,
  "errors": 263,
  "p95_ms": 89,
  "cost_usd": 39.13
}
```

The API normalizes the JSON records and calculates:

- Dataset and selected reporting ranges
- Available service names
- Filtered record count
- Total requests and errors
- Mean p95 latency from available values
- Total cost in USD
- Daily request, error, and cost aggregates
- Per-service request, error, latency, cost, region, and record totals
- Data-quality anomaly counts

All source records are retained for aggregation. Negative costs and exact
duplicates are not discarded. Service names are grouped case-insensitively,
while source anomalies retain the original-quality information.

## Data-quality anomalies

An anomaly means that a quality rule detected an issue in the source records:

| Anomaly | Detection |
| --- | --- |
| Duplicate records | An identical record has already appeared in the source order |
| Case variants | The service name differs from its lowercase form |
| Missing latency | The `p95_ms` value is `null` |
| Negative costs | `cost_usd` is less than zero |
| Out-of-order dates | A record date is earlier than the previous source record |

These counts are returned by `dataQuality` and reused by the Alerts page,
sidebar badge, page badge, and notification menu.

## Metrics API

### Request

```text
GET /api/metrics
GET /api/metrics?from=2026-10-01&to=2026-10-15
GET /api/metrics?service=search
GET /api/metrics?from=2026-10-01&to=2026-10-15&service=search
```

### Filters

- `from` is an inclusive lower date bound in `YYYY-MM-DD` format.
- `to` is an inclusive upper date bound in `YYYY-MM-DD` format.
- `service` is matched case-insensitively.
- `from` must be on or before `to`.
- Empty filter values and unknown services return HTTP 400.
- Missing or invalid source data returns HTTP 500.

### Response shape

The response includes:

- `datasetRange`
- `range`
- `services`
- `recordCount`
- `summary`
- `daily`
- `serviceUsage`
- `dataQuality`

## Measurement notes

- Errors are the sum of the `errors` field across included records.
- Error rate is `errors / requests * 100`.
- Mean p95 latency is the unweighted arithmetic mean of available p95 values.
  Records with missing latency values are excluded from that mean.
- Costs are rounded to two decimal places in USD aggregates.
- Daily and service totals are calculated from the filtered records.
- Data-quality counts are calculated from the complete source dataset, not only
  the currently selected date or service range.

## Local setup

### Requirements

- Node.js 22.6 or newer
- npm or pnpm

### Install and run

Using npm:

```bash
npm install
npm run dev
```

Using pnpm:

```bash
pnpm install
pnpm dev
```

Open the local URL printed by Next.js, typically
`http://localhost:3000`.

## Available commands

```bash
npm run dev        # Start the development server
npm run typecheck  # Check TypeScript types
npm run build      # Create a production build
npm run start      # Run the production build
npm test           # Run the existing metrics test suite
```

## Project structure

```text
app/
  alerts/page.tsx              # Anomaly listing view
  costs/page.tsx               # Cost breakdown view
  components/dashboard-shell.tsx
  api/metrics/route.ts         # Metrics and filtering API
  page.tsx                     # Service usage overview
  globals.css                  # Shared application styles
  layout.tsx                   # Root layout and shell
data/
  service-usage.json           # Source usage records
lib/
  metrics.ts                   # Validation and aggregation logic
```

## Production build

```bash
npm run typecheck
npm run build
npm run start
