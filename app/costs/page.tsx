"use client";

import { useEffect, useState } from "react";
import type { UsageDashboard } from "@/lib/metrics";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const countFormatter = new Intl.NumberFormat("en-US");

function formatDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  });
}

export default function CostsPage() {
  const [data, setData] = useState<UsageDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCosts() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch("/api/metrics", { signal: controller.signal });
        const result = await response.json() as UsageDashboard | { error: string };
        if (!response.ok || "error" in result) {
          throw new Error("error" in result ? result.error : "Cost data request failed.");
        }
        setData(result);
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name === "AbortError") return;
        setError(loadError instanceof Error ? loadError.message : "Cost data request failed.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadCosts();
    return () => controller.abort();
  }, [reloadKey]);

  const costs = data
    ? [...data.daily].sort((left, right) => right.date.localeCompare(left.date))
    : [];
  const averageDailyCost = data && data.daily.length > 0
    ? data.summary.costUsd / data.daily.length
    : 0;
  const highestCostDay = costs[0] ? [...costs].sort((left, right) => right.costUsd - left.costUsd)[0] : null;

  return (
    <main className="dashboard costs-page">
      <header className="page-header">
        <div>
          <span className="page-eyebrow">Financial operations</span>
          <h1>Cost breakdown</h1>
        </div>
        <a className="back-link" href="/">View usage</a>
      </header>

      {loading && <div className="state-message" role="status" aria-label="Loading costs"><span className="loading-label">Loading costs…</span></div>}
      {error && (
        <div className="state-message error-state" role="alert">
          <strong>Cost data unavailable</strong>
          <p>{error}</p>
          <button className="retry-button" type="button" onClick={() => setReloadKey((key) => key + 1)}>Try again</button>
        </div>
      )}
      {!loading && !error && data && data.recordCount === 0 && (
        <p className="state-message" role="status">No cost records are available.</p>
      )}

      {!loading && !error && data && data.recordCount > 0 && (
        <>
          <section className="cost-kpis" aria-label="Cost summary">
            <article className="cost-kpi primary">
              <span>Total cost</span>
              <strong>{currencyFormatter.format(data.summary.costUsd)}</strong>
              <small>{countFormatter.format(data.recordCount)} source records</small>
            </article>
            <article className="cost-kpi">
              <span>Daily average</span>
              <strong>{currencyFormatter.format(averageDailyCost)}</strong>
              <small>{data.daily.length} reporting days</small>
            </article>
            <article className="cost-kpi">
              <span>Highest-cost day</span>
              <strong>{highestCostDay ? currencyFormatter.format(highestCostDay.costUsd) : "$0.00"}</strong>
              <small>{highestCostDay ? formatDate(highestCostDay.date) : "Unavailable"}</small>
            </article>
          </section>
          <section className="cost-section full-cost-section" aria-labelledby="daily-cost-heading">
            <div className="section-heading">
              <div>
                <h2 id="daily-cost-heading">Daily spend</h2>
              </div>
              <span className="section-count">{costs.length} days</span>
            </div>
            <div className="table-scroll cost-table-wrap">
              <table className="cost-table">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Request volume</th>
                    <th scope="col">Cost</th>
                    <th scope="col">Share of total</th>
                  </tr>
                </thead>
                <tbody>
                  {costs.map((day) => {
                    const share = data.summary.costUsd === 0 ? 0 : (day.costUsd / data.summary.costUsd) * 100;
                    return (
                      <tr key={day.date}>
                        <th scope="row">{formatDate(day.date)}</th>
                        <td>{countFormatter.format(day.requests)}</td>
                        <td><strong>{currencyFormatter.format(day.costUsd)}</strong></td>
                        <td>
                          <div className="cost-share">
                            <span className="cost-share-track" aria-hidden="true">
                              <span style={{ width: `${Math.max(0, share)}%` }} />
                            </span>
                            <span>{share.toFixed(1)}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
