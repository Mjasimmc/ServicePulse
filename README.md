# SafeAI accounting dashboard

A read-only Next.js dashboard backed only by `data/service-usage.json`. The supplied JSON is an accounting snapshot, not service-usage data, so the dashboard filters by metric rather than service.

## Setup

Install Node.js 22.6 or newer, then install dependencies:

```bash
npm install
```

Start the app with one command:

```bash
npm run dev
```

Open the local URL printed by Next.js. The dashboard data is served by `GET /api/metrics`; use `?metric=receivables` to filter it. Unknown or empty filter values return HTTP 400 with an explanation.

## Tests and production build

```bash
npm test
npm run build
```

## Metrics and data handling

The three all-metrics highlights are turnover for the reporting period, customer receivables, and vendor bills outstanding. They call out booked revenue and the two stated outstanding balances. The breakdown retains all 12 source metrics. Reporting and comparison date windows are displayed as supplied; currency is not specified in the data, so values are shown without a currency symbol.

The source contains 12 metrics with unique keys and finite numeric current values. `previous` is explicitly `null` for receivables and payables, and `deltaPct` is `null` for gross profit, net profit, operating expenses, receivables, and payables. These remain unavailable in the UI; the dashboard never substitutes zero or calculates replacement percentages. The `trend` arrays are present only for sales and purchases and have no time labels, so they are excluded from display rather than assigned invented dates. No source metrics are excluded from the breakdown. Invalid fields and duplicate metric keys fail normalization with an explicit server error.
