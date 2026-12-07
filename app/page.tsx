"use client";

import { useEffect, useState } from "react";
import type { UsageDashboard } from "@/lib/metrics";

const countFormatter = new Intl.NumberFormat("en-US");
const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});
const latencyFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0
});

function formatDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  });
}

function formatLatency(value: number | null): string {
  return value === null ? "Unavailable" : `${latencyFormatter.format(value)} ms`;
}

export default function DashboardPage() {
  const [service, setService] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<UsageDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rangeError, setRangeError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    if (from && to && from > to) {
      setLoading(false);
      setError(null);
      setRangeError("The start date must be on or before the end date.");
      return () => controller.abort();
    }
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (service !== "all") params.set("service", service);
    const query = params.size > 0 ? `?${params.toString()}` : "";

    async function loadDashboard() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/metrics${query}`, { signal: controller.signal });
        const result = await response.json() as UsageDashboard | { error: string };
        if (!response.ok || "error" in result) {
          throw new Error("error" in result ? result.error : "Service usage request failed.");
        }
        setData(result);
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name === "AbortError") return;
        setError(loadError instanceof Error ? loadError.message : "Service usage request failed.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadDashboard();
    return () => controller.abort();
  }, [from, service, to]);

  const maxDailyRequests = Math.max(...(data?.daily.map(({ requests }) => requests) ?? [0]), 1);
  const activeServices = data?.serviceUsage ?? [];
  const latestCosts = data
    ? [...data.daily].sort((left, right) => right.date.localeCompare(left.date)).slice(0, 6)
    : [];
  const anomalyCount = data
    ? Object.values(data.dataQuality).reduce((total, count) => total + count, 0)
    : 0;

  return (
    <main className="dashboard">
      <header className="page-header" id="dashboard-overview">
        <div className="page-title-row">
          <h1>Service usage</h1>
          <div className="header-period">
            <span>Reporting period</span>
            <strong>
              {data ? `${formatDate(data.range.from)} – ${formatDate(data.range.to)}` : "Loading…"}
            </strong>
          </div>
        </div>
        <div className="header-controls">
          <section className="controls" aria-label="Usage filters">
            <div className="filter-field">
              <label htmlFor="from-filter">From</label>
              <div className={`date-filter-wrap${from ? "" : " empty"}`}>
                <input
                  id="from-filter"
                  type="date"
                  min={data?.datasetRange.from}
                  max={data?.datasetRange.to}
                  value={from}
                  onChange={(event) => {
                    const value = event.target.value;
                    setFrom(value);
                    setRangeError(to && value > to ? "The start date must be on or before the end date." : null);
                  }}
                  aria-describedby={rangeError ? "range-filter-error" : undefined}
                  aria-invalid={rangeError ? "true" : undefined}
                />
                {!from && <span className="date-filter-placeholder" aria-hidden="true">--/--/--</span>}
              </div>
            </div>
            <div className="filter-field">
              <label htmlFor="to-filter">To</label>
              <div className={`date-filter-wrap${to ? "" : " empty"}`}>
                <input
                  id="to-filter"
                  type="date"
                  min={data?.datasetRange.from}
                  max={data?.datasetRange.to}
                  value={to}
                  onChange={(event) => {
                    const value = event.target.value;
                    setTo(value);
                    setRangeError(from && value < from ? "The end date must be on or after the start date." : null);
                  }}
                  aria-describedby={rangeError ? "range-filter-error" : undefined}
                  aria-invalid={rangeError ? "true" : undefined}
                />
                {!to && <span className="date-filter-placeholder" aria-hidden="true">--/--/--</span>}
              </div>
            </div>
            <div className="filter-field">
              <label htmlFor="service-filter">Service</label>
              <div className="filter-select-wrap">
                <select
                  id="service-filter"
                  value={service}
                  onChange={(event) => setService(event.target.value)}
                >
                  <option value="all">All services</option>
                  {(data?.services ?? []).map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
                <svg className="filter-select-arrow" aria-hidden="true" viewBox="0 0 16 16" fill="none">
                  <path d="m4 6 4 4 4-4" />
                </svg>
              </div>
            </div>
            {(from || to || service !== "all") && (
              <button
                className="reset-filters"
                type="button"
                onClick={() => {
                  setFrom("");
                  setTo("");
                  setService("all");
                  setRangeError(null);
                }}
              >
                Reset
              </button>
            )}
            {rangeError && <p className="range-filter-error" id="range-filter-error" role="alert">{rangeError}</p>}
          </section>
          {data && anomalyCount > 0 && (
            <a className="page-alert-badge" href="/alerts">
              <span className="alert-pulse" aria-hidden="true" />
              {anomalyCount} anomalies
            </a>
          )}
        </div>
      </header>

      {loading && (
        <div className="loading-state" role="status" aria-label="Loading service usage">
          <span className="skeleton-line" />
          <div className="metric-cards skeleton-cards" aria-hidden="true">
            {[0, 1, 2, 3].map((item) => <div className="metric-card skeleton-card" key={item} />)}
          </div>
        </div>
      )}
      {!loading && error && (
        <div className="state-message error-state" role="alert">
          <strong>Service usage unavailable</strong>
          <p>{error}</p>
        </div>
      )}
      {!loading && !error && data && data.recordCount === 0 && (
        <p className="state-message" role="status">No records match these filters.</p>
      )}

      {!error && data && data.recordCount > 0 && (
        <>
          <section className="summary-section" id="insights" aria-labelledby="summary-heading">
            <div className="section-heading">
              <div>
                <h2 id="summary-heading">At a glance</h2>
              </div>
              <span className="section-count">{countFormatter.format(data.recordCount)} records · {activeServices.length} services</span>
            </div>
            <div className="metric-cards">
              <article className="metric-card requests-card">
                <span className="metric-label">Total requests</span>
                <strong className="metric-value">{countFormatter.format(data.summary.requests)}</strong>
              </article>
              <article className="metric-card errors-card">
                <span className="metric-label">Errors</span>
                <strong className="metric-value">{countFormatter.format(data.summary.errors)}</strong>
              </article>
              <article className="metric-card latency-card">
                <span className="metric-label">Mean reported p95 latency</span>
                <strong className="metric-value">{formatLatency(data.summary.meanP95Ms)}</strong>
              </article>
              <article className="metric-card cost-card">
                <span className="metric-label">Total cost</span>
                <strong className="metric-value">{currencyFormatter.format(data.summary.costUsd)}</strong>
              </article>
            </div>
          </section>

          <section className="service-section" aria-labelledby="service-heading">
            <div className="section-heading">
              <div>
                <h2 id="service-heading">Service health</h2>
              </div>
              <span className="section-count">{activeServices.length} services</span>
            </div>
            <div className="table-scroll">
              <table className="service-table">
                <thead>
                  <tr>
                    <th scope="col">Service</th>
                    <th scope="col">Requests</th>
                    <th scope="col">Error rate</th>
                    <th scope="col">P95 latency</th>
                    <th scope="col">Cost</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {[...activeServices].sort((left, right) => right.requests - left.requests).map((service) => {
                    const errorRate = service.requests === 0 ? 0 : (service.errors / service.requests) * 100;
                    const needsAttention = errorRate >= 1 || (service.meanP95Ms !== null && service.meanP95Ms >= 500);
                    return (
                      <tr key={service.service}>
                        <th scope="row">
                          <span className="service-name-cell"><span className={`service-indicator${needsAttention ? " warning" : ""}`} />{service.service}</span>
                        </th>
                        <td>{countFormatter.format(service.requests)}</td>
                        <td>{errorRate.toFixed(2)}%</td>
                        <td>{formatLatency(service.meanP95Ms)}</td>
                        <td>{currencyFormatter.format(service.costUsd)}</td>
                        <td>
                          <span className={`status-badge${needsAttention ? " warning" : " healthy"}`}>
                            {needsAttention ? "Attention" : "Healthy"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="trend-section" id="request-volume" aria-labelledby="trend-heading">
            <div className="section-heading">
              <div>
                <h2 id="trend-heading">Request volume</h2>
              </div>
              <span className="trend-total">{data.daily.length} days</span>
            </div>
            <div className="chart-scroll">
              <div className="chart-bars" role="list" aria-label="Daily request volume">
                {data.daily.map((day) => {
                  const height = Math.max(2, (day.requests / maxDailyRequests) * 100);
                  return (
                    <div className="chart-column" key={day.date} role="listitem" tabIndex={0} aria-label={`${formatDate(day.date)}, ${countFormatter.format(day.requests)} requests`}>
                      <span className="chart-tooltip" role="tooltip">
                        {formatDate(day.date)} · {countFormatter.format(day.requests)} requests
                      </span>
                      <div className="chart-bar-track">
                        <div className="chart-bar" style={{ height: `${height}%` }} />
                      </div>
                      <span className="chart-date">{day.date.slice(8)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="chart-axis">
              <span>{data.daily[0] ? formatDate(data.daily[0].date) : ""}</span>
              <span>
                {data.daily.length > 0 ? formatDate(data.daily[data.daily.length - 1].date) : ""}
              </span>
            </div>
          </section>

          <section className="cost-section" id="cost-breakdown" aria-labelledby="cost-heading">
            <div className="section-heading">
              <div>
                <h2 id="cost-heading">Cost breakdown</h2>
              </div>
              <a className="show-more-link" href="/costs">Show more</a>
            </div>
            <div className="cost-list" role="list">
              {latestCosts.map((day) => (
                <div className="cost-row" role="listitem" key={day.date}>
                  <span className="cost-date">{formatDate(day.date)}</span>
                  <span className="cost-requests">{countFormatter.format(day.requests)} requests</span>
                  <strong className="cost-value">{currencyFormatter.format(day.costUsd)}</strong>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
