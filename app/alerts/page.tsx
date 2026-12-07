"use client";

import { useEffect, useState } from "react";
import type { UsageDashboard } from "@/lib/metrics";

type Anomaly = {
  title: string;
  description: string;
  severity: "High" | "Medium";
  count: number;
};

export default function AlertsPage() {
  const [data, setData] = useState<UsageDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadAlerts() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch("/api/metrics", { signal: controller.signal });
        const result = await response.json() as UsageDashboard | { error: string };
        if (!response.ok || "error" in result) throw new Error("error" in result ? result.error : "Alerts request failed.");
        setData(result);
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name === "AbortError") return;
        setError(loadError instanceof Error ? loadError.message : "Alerts request failed.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadAlerts();
    return () => controller.abort();
  }, [reloadKey]);

  const anomalies: Anomaly[] = data ? [
    {
      title: "Duplicate records",
      description: "The source contains repeated rows with identical values.",
      severity: "Medium" as const,
      count: data.dataQuality.duplicateRecords
    },
    {
      title: "Case variants",
      description: "Service names use inconsistent capitalization.",
      severity: "Medium" as const,
      count: data.dataQuality.caseVariantRecords
    },
    {
      title: "Missing latency",
      description: "Records have no reported p95 latency value.",
      severity: "Medium" as const,
      count: data.dataQuality.missingLatencyRecords
    },
    {
      title: "Negative costs",
      description: "Cost fields contain negative values.",
      severity: "High" as const,
      count: data.dataQuality.negativeCostRecords
    },
    {
      title: "Out-of-order dates",
      description: "Records are not ordered chronologically in the source.",
      severity: "Medium" as const,
      count: data.dataQuality.outOfOrderDateRecords
    }
  ].filter((anomaly) => anomaly.count > 0) : [];

  const anomalyCount = anomalies.reduce((total, anomaly) => total + anomaly.count, 0);

  return (
    <main className="dashboard alerts-page">
      <header className="page-header">
        <div>
          <span className="page-eyebrow">Data quality</span>
          <h1>Alerts</h1>
        </div>
        {data && <a className={`page-alert-badge${anomalyCount === 0 ? " clear" : ""}`} href="#detected-anomalies">{anomalyCount} anomalies</a>}
      </header>

      {loading && <div className="state-message" role="status" aria-label="Loading anomalies"><span className="loading-label">Loading anomalies…</span></div>}
      {error && (
        <div className="state-message error-state" role="alert">
          <strong>Alerts unavailable</strong>
          <p>{error}</p>
          <button className="retry-button" type="button" onClick={() => setReloadKey((key) => key + 1)}>Try again</button>
        </div>
      )}
      {!loading && !error && data && (
        <section className="alerts-section" id="detected-anomalies" aria-label="Detected anomalies">
          {anomalies.length === 0 ? (
            <div className="empty-alerts">
              <span className="empty-alert-icon" aria-hidden="true">✓</span>
              <h2>No anomalies detected</h2>
              <p>The source data passed all current quality checks.</p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="alerts-table">
                <thead>
                  <tr>
                    <th scope="col">Alert</th>
                    <th scope="col">Severity</th>
                    <th scope="col">Affected</th>
                    <th scope="col">Source detail</th>
                  </tr>
                </thead>
                <tbody>
                  {anomalies.map((anomaly) => (
                    <tr key={anomaly.title}>
                      <th scope="row">
                        <span className="alert-title"><span className={`alert-severity-dot ${anomaly.severity.toLowerCase()}`} />{anomaly.title}</span>
                      </th>
                      <td><span className={`severity-badge ${anomaly.severity.toLowerCase()}`}>{anomaly.severity}</span></td>
                      <td><strong className="affected-count">{anomaly.count}</strong></td>
                      <td>{anomaly.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
