"use client";

import { useEffect, useState } from "react";

export default function AdminAnalyticsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  async function loadAnalytics() {
    setError("");
    const res = await fetch("/api/v1/admin/analytics");
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json?.error?.message || "Could not load analytics.");
      return;
    }
    setData(json);
  }

  useEffect(() => {
    loadAnalytics();
  }, []);

  const totalConfusions = (data?.confusionMatrix || []).reduce((sum, item) => sum + item.count, 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics & Confusion Matrix</h1>
          <p className="page-subtitle">
            Monitor box confusion patterns, error categories, and spoken vs typed accuracy across all levels.
          </p>
        </div>
        <button type="button" className="btn" onClick={loadAnalytics}>
          Refresh
        </button>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      {data ? (
        <>
          <div className="card-grid">
            <div className="card">
              <div className="stat-label">Total Attempts</div>
              <div className="stat-value">{data.totalAttempts}</div>
            </div>
            <div className="card">
              <div className="stat-label">Overall Accuracy</div>
              <div className="stat-value">{Math.round(data.overallAccuracy * 100)}%</div>
            </div>
            <div className="card">
              <div className="stat-label">Spoken vs Typed Accuracy</div>
              <div className="stat-value" style={{ fontSize: 20 }}>
                {Math.round(data.spokenStats.accuracy * 100)}% ({data.spokenStats.attempts}) vs{" "}
                {Math.round(data.typedStats.accuracy * 100)}% ({data.typedStats.attempts})
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Box Confusions</div>
              <div className="stat-value">{totalConfusions}</div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: 24 }}>
            <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Box Confusion Matrix</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Expected Box</th>
                    <th>Student Answered With</th>
                    <th>Occurrences</th>
                    <th>Share of Confusions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.confusionMatrix.map((row, idx) => (
                    <tr key={idx}>
                      <td><span className="badge badge-approved">{row.expectedBox.toUpperCase()}</span></td>
                      <td><span className="badge badge-revoked">{row.answeredBox.toUpperCase()}</span></td>
                      <td>{row.count}</td>
                      <td>{totalConfusions ? `${Math.round((row.count / totalConfusions) * 100)}%` : "0%"}</td>
                    </tr>
                  ))}
                  {data.confusionMatrix.length === 0 ? (
                    <tr>
                      <td colSpan={4} style={{ color: "var(--text-muted)" }}>No cross-box confusion events recorded yet.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card-grid">
            <div className="card">
              <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Accuracy by Box & Level</h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Scope</th>
                      <th>Attempts</th>
                      <th>Accuracy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.accuracyByBoxAndLevel.map((row) => (
                      <tr key={row.scope}>
                        <td>{row.scope}</td>
                        <td>{row.attempts}</td>
                        <td>{Math.round(row.accuracy * 100)}%</td>
                      </tr>
                    ))}
                    {data.accuracyByBoxAndLevel.length === 0 ? (
                      <tr>
                        <td colSpan={3} style={{ color: "var(--text-muted)" }}>No attempts recorded yet.</td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Top Error Categories</h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Occurrences</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.errorCategoryBreakdown.map((row) => (
                      <tr key={row.category}>
                        <td><span className="badge">{row.category}</span></td>
                        <td>{row.count}</td>
                      </tr>
                    ))}
                    {data.errorCategoryBreakdown.length === 0 ? (
                      <tr>
                        <td colSpan={2} style={{ color: "var(--text-muted)" }}>No error categories recorded yet.</td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="card">Loading analytics...</div>
      )}
    </div>
  );
}
