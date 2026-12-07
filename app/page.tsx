"use client";

import { useEffect, useState } from "react";
import type { DashboardData, Metric } from "@/lib/metrics";

interface DashboardResponse extends DashboardData {
  availableMetrics: Array<Pick<Metric, "key" | "label">>;
  highlights: Metric[];
}

const numberFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const percentFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "always"
});

const signalGuidance: Record<string, { title: string; action: string }> = {
  total_liabilities: {
    title: "Liabilities are moving up",
    action: "Review payment timing against expected collections."
  },
  receivables: {
    title: "Collections need a date",
    action: "Confirm expected collection dates before relying on this balance."
  },
  payables: {
    title: "Outstanding bills need a timeline",
    action: "Check bill due dates and schedule upcoming payments."
  }
};

function formatDateRange(from: string, to: string): string {
  const formatDate = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  });
  return `${formatDate(from)} – ${formatDate(to)}`;
}

function formatAmount(value: number): string {
  return numberFormatter.format(value);
}

function formatPercent(value: number): string {
  return `${percentFormatter.format(value)}%`;
}

export default function DashboardPage() {
  const [filter, setFilter] = useState("all");
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const query = filter === "all" ? "" : `?metric=${encodeURIComponent(filter)}`;

    async function loadDashboard() {
      setLoading(true);
      setError(null);
      setData(null);

      try {
        const response = await fetch(`/api/metrics${query}`, { signal: controller.signal });
        const result = await response.json() as DashboardResponse | { error: string };
        if (!response.ok) {
          throw new Error("error" in result ? result.error : "Dashboard request failed.");
        }
        if ("error" in result) {
          throw new Error(result.error);
        }
        setData(result);
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name === "AbortError") {
          return;
        }
        setError(loadError instanceof Error ? loadError.message : "Dashboard request failed.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();
    return () => controller.abort();
  }, [filter]);

  const dateRange = data
    ? formatDateRange(data.range.from, data.range.to)
    : null;
  const previousRange = data
    ? formatDateRange(data.range.previousFrom, data.range.previousTo)
    : null;

  return (
    <main className="dashboard" id="dashboard-overview">
      <header className="page-header">
        <div>
          <p className="eyebrow">SafeAI · Read-only dashboard</p>
          <h1>Accounting overview</h1>
          <p className="page-description">
            A quick view of booked activity, cash exposure, and balance-sheet position.
          </p>
        </div>
        <div className="snapshot-tag">Local data snapshot</div>
      </header>

      <section className="controls" id="reporting-controls" aria-label="Dashboard controls">
        <div className="range-copy">
          <span className="control-label">Reporting period</span>
          <strong>{dateRange ?? (loading ? "Loading reporting period…" : "Unavailable")}</strong>
          {previousRange && <span className="muted">Comparison period: {previousRange}</span>}
        </div>
        <div className="filter-field">
          <label htmlFor="metric-filter">Filter by metric</label>
          <select
            id="metric-filter"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="all">All metrics</option>
            {(data?.availableMetrics ?? []).map((metric) => (
              <option key={metric.key} value={metric.key}>{metric.label}</option>
            ))}
          </select>
        </div>
      </section>

      {loading && (
        <p className="state-message" role="status" aria-live="polite">
          Loading accounting metrics…
        </p>
      )}

      {!loading && error && (
        <div className="state-message error-state" role="alert">
          <strong>Dashboard unavailable</strong>
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && data && data.metrics.length === 0 && (
        <p className="state-message" role="status">No metrics are available for this view.</p>
      )}

      {!loading && !error && data && data.metrics.length > 0 && (
        <>
          <section className="summary-section" id="insights" aria-labelledby="summary-heading">
            <div className="section-heading">
              <div>
                <h2 id="summary-heading">{filter === "all" ? "Operational signals" : "Selected metric"}</h2>
                <p>
                  A decision-ready view of the latest reported numbers. Currency is not specified.
                  {filter === "all" ? ` Period: ${dateRange}.` : ""}
                </p>
              </div>
              <span className="section-count">{data.highlights.length} shown</span>
            </div>
            <div className="metric-cards">
              {data.highlights.map((metric) => (
                <article className="metric-card" key={metric.key}>
                  <div className="metric-card-heading">
                    <h3>{metric.label}</h3>
                    <span className="metric-period">
                      {metric.key === "receivables" || metric.key === "payables"
                        ? "As stated in source: today"
                        : dateRange}
                    </span>
                  </div>
                  <p className="metric-value">{formatAmount(metric.value)}</p>
                  <p className="metric-delta">
                    {metric.deltaPct === null
                      ? "Change not available"
                      : `${formatPercent(metric.deltaPct)} vs comparison period`}
                  </p>
                  <p className="metric-basis">{metric.basis}</p>
                </article>
              ))}
            </div>
          </section>

          {filter === "all" && (
            <section className="outlook-section" aria-labelledby="outlook-heading">
              <div className="outlook-header">
                <div>
                  <p className="outlook-kicker">Forward visibility · owner briefing</p>
                  <h2 id="outlook-heading">See what’s building before it lands.</h2>
                  <p>Early signals from reported balances, with the limits of this snapshot made clear.</p>
                </div>
                <span className="visibility-badge">
                  <span aria-hidden="true" />
                  Forecast inputs missing
                </span>
              </div>

              <div className="outlook-grid">
                <article className="forecast-readiness">
                  <div className="readiness-topline">
                    <span className="readiness-icon" aria-hidden="true">↗</span>
                    <span className="readiness-label">Near-term outlook</span>
                  </div>
                  <h3>Not forecastable from this snapshot</h3>
                  <p>
                    Current balances can flag pressure, but without dated cash movements they cannot
                    tell you what will be due or collected next.
                  </p>
                  <div className="forecast-needs">
                    <span>To unlock a reliable forecast</span>
                    <p>Invoice due dates <i /> Scheduled payments <i /> Payroll &amp; tax dates</p>
                  </div>
                </article>

                <div className="watchlist" aria-label="Signals to watch">
                  <div className="watchlist-heading">
                    <h3>Signals to watch</h3>
                    <span>Based on reported values</span>
                  </div>
                  {["total_liabilities", "receivables", "payables"].map((key) => {
                    const metric = data.metrics.find((item) => item.key === key);
                    const guidance = signalGuidance[key];
                    if (!metric || !guidance) return null;

                    return (
                      <article className="watch-item" key={metric.key}>
                        <div className="watch-copy">
                          <span className="watch-metric">{metric.label}</span>
                          <h4>{guidance.title}</h4>
                          <p>{guidance.action}</p>
                        </div>
                        <div className="watch-value">
                          <strong>{formatAmount(metric.value)}</strong>
                          <span className={metric.deltaPct === null ? "watch-status neutral" : "watch-status"}>
                            {metric.deltaPct === null
                              ? "No comparison"
                              : `${formatPercent(metric.deltaPct)} vs prior`}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
              <p className="outlook-footnote">
                These are monitoring prompts, not predictions. The source provides no dated trend
                history or cash-flow schedule.
              </p>
            </section>
          )}

          <section className="breakdown-section" id="metric-breakdown" aria-labelledby="breakdown-heading">
            <div className="section-heading">
              <div>
                <h2 id="breakdown-heading">Metric breakdown</h2>
                <p>
                  Current values and source-reported changes. Previous values compare against {previousRange};
                  currency is unspecified.
                </p>
              </div>
              <span className="section-count">{data.metrics.length} metrics</span>
            </div>
            <div className="metric-breakdown-grid">
              {data.metrics.map((metric) => (
                <article className="breakdown-card" key={metric.key}>
                  <div className="breakdown-card-heading">
                    <h3>{metric.label}</h3>
                    <span>Current value</span>
                  </div>
                  <p className="breakdown-value">{formatAmount(metric.value)}</p>
                  <dl className="breakdown-comparison">
                    <div>
                      <dt>Previous value</dt>
                      <dd>{metric.previous === null ? "Not provided" : formatAmount(metric.previous)}</dd>
                    </div>
                    <div>
                      <dt>Reported change</dt>
                      <dd>{metric.deltaPct === null ? "Not available" : formatPercent(metric.deltaPct)}</dd>
                    </div>
                  </dl>
                  <div className="breakdown-basis">
                    <span>Basis</span>
                    <p>{metric.basis}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <p className="data-note">
            Figures and comparison percentages are reported by the source. Trend arrays are not shown
            because the source provides no time labels for their values.
          </p>
        </>
      )}
    </main>
  );
}
