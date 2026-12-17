"use client";

import { useEffect, useState } from "react";

function badgeClass(passed, status) {
  if (status === "ABANDONED") return "badge badge-suspended";
  if (status === "IN_PROGRESS") return "badge badge-review";
  return passed ? "badge badge-active" : "badge badge-revoked";
}

export default function AdminAssessmentsPage() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadAssessments() {
    setError("");
    const res = await fetch("/api/v1/admin/assessments");
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json?.error?.message || "Could not load assessments.");
      return;
    }
    setData(json);
    if (!form && json.policy) {
      setForm({
        level1Questions: String(json.policy.level1Questions),
        level2Questions: String(json.policy.level2Questions),
        level3Questions: String(json.policy.level3Questions),
        combinedQuestions: String(json.policy.combinedQuestions),
        overallAccuracyMin: String(json.policy.overallAccuracyMin),
        combinationAccuracyMin: String(json.policy.combinationAccuracyMin),
        boxAccuracyMin: String(json.policy.boxAccuracyMin),
        requiredPassedAssessments: String(json.policy.requiredPassedAssessments),
        minCategorySamples: String(json.policy.minCategorySamples),
        rollingEvidenceWindow: String(json.policy.rollingEvidenceWindow),
        requireSpokenForUnlock: Boolean(json.policy.requireSpokenForUnlock),
        rapidFireDefaultSeconds: String(json.policy.rapidFireDefaultSeconds),
      });
    }
  }

  useEffect(() => {
    loadAssessments();
  }, []);

  async function handleSavePolicy(e) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/v1/admin/assessments/policy", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          level1Questions: Number(form.level1Questions),
          level2Questions: Number(form.level2Questions),
          level3Questions: Number(form.level3Questions),
          combinedQuestions: Number(form.combinedQuestions),
          overallAccuracyMin: Number(form.overallAccuracyMin),
          combinationAccuracyMin: Number(form.combinationAccuracyMin),
          boxAccuracyMin: Number(form.boxAccuracyMin),
          requiredPassedAssessments: Number(form.requiredPassedAssessments),
          minCategorySamples: Number(form.minCategorySamples),
          rollingEvidenceWindow: Number(form.rollingEvidenceWindow),
          requireSpokenForUnlock: form.requireSpokenForUnlock,
          rapidFireDefaultSeconds: Number(form.rapidFireDefaultSeconds),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json?.error?.message || "Failed to save mastery policy.");
        return;
      }
      setMessage("Assessment and mastery policy updated.");
      await loadAssessments();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Assessments & Mastery Policy</h1>
          <p className="page-subtitle">
            Configure formal assessment thresholds, spoken-mastery progression gates, and review student results.
          </p>
        </div>
        <button type="button" className="btn" onClick={loadAssessments} disabled={busy}>
          Refresh
        </button>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}
      {message ? <div className="alert alert-success">{message}</div> : null}

      {form ? (
        <form className="card" style={{ marginBottom: 24 }} onSubmit={handleSavePolicy}>
          <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Mastery & Assessment Policy</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 12 }}>
            <div className="field">
              <label>Level 1 Questions</label>
              <input className="input" type="number" min="4" max="30" value={form.level1Questions} onChange={(e) => setForm({ ...form, level1Questions: e.target.value })} />
            </div>
            <div className="field">
              <label>Level 2 Questions</label>
              <input className="input" type="number" min="4" max="30" value={form.level2Questions} onChange={(e) => setForm({ ...form, level2Questions: e.target.value })} />
            </div>
            <div className="field">
              <label>Level 3 Questions</label>
              <input className="input" type="number" min="4" max="30" value={form.level3Questions} onChange={(e) => setForm({ ...form, level3Questions: e.target.value })} />
            </div>
            <div className="field">
              <label>Combined (L4–L6) Questions</label>
              <input className="input" type="number" min="8" max="30" value={form.combinedQuestions} onChange={(e) => setForm({ ...form, combinedQuestions: e.target.value })} />
            </div>
            <div className="field">
              <label>Overall Accuracy Min (0–1)</label>
              <input className="input" type="number" step="0.01" min="0.5" max="1" value={form.overallAccuracyMin} onChange={(e) => setForm({ ...form, overallAccuracyMin: e.target.value })} />
            </div>
            <div className="field">
              <label>Combination Min (0–1)</label>
              <input className="input" type="number" step="0.01" min="0.5" max="1" value={form.combinationAccuracyMin} onChange={(e) => setForm({ ...form, combinationAccuracyMin: e.target.value })} />
            </div>
            <div className="field">
              <label>Required Passed Assessments</label>
              <input className="input" type="number" min="1" max="10" value={form.requiredPassedAssessments} onChange={(e) => setForm({ ...form, requiredPassedAssessments: e.target.value })} />
            </div>
            <div className="field">
              <label>Min Category Samples</label>
              <input className="input" type="number" min="2" max="20" value={form.minCategorySamples} onChange={(e) => setForm({ ...form, minCategorySamples: e.target.value })} />
            </div>
            <div className="field">
              <label>Rolling Evidence Window</label>
              <input className="input" type="number" min="1" max="12" value={form.rollingEvidenceWindow} onChange={(e) => setForm({ ...form, rollingEvidenceWindow: e.target.value })} />
            </div>
            <div className="field">
              <label>Rapid Fire Default (sec)</label>
              <input className="input" type="number" min="20" max="180" value={form.rapidFireDefaultSeconds} onChange={(e) => setForm({ ...form, rapidFireDefaultSeconds: e.target.value })} />
            </div>
            <div className="field">
              <label>Unlock Requirement</label>
              <select
                className="select"
                value={form.requireSpokenForUnlock ? "1" : "0"}
                onChange={(e) => setForm({ ...form, requireSpokenForUnlock: e.target.value === "1" })}
              >
                <option value="0">Typed or Spoken Mastery (Default)</option>
                <option value="1">Require Spoken Mastery to Unlock</option>
              </select>
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
            Save Policy
          </button>
        </form>
      ) : null}

      <div className="card" style={{ marginBottom: 24 }}>
        <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Recent Formal Assessments ({data?.assessments?.length || 0})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Box / Level</th>
                <th>Modality</th>
                <th>Score</th>
                <th>Status</th>
                <th>Completed</th>
              </tr>
            </thead>
            <tbody>
              {(data?.assessments || []).map((a) => (
                <tr key={a.id}>
                  <td>{a.user?.name || a.user?.email}</td>
                  <td>{String(a.boxCode || "combined").toUpperCase()} · L{a.level}</td>
                  <td><span className="badge">{a.modality}</span></td>
                  <td>{a.correctCount} / {a.totalQuestions} ({a.accuracy !== null ? `${Math.round(a.accuracy * 100)}%` : "—"})</td>
                  <td>
                    <span className={badgeClass(a.passed, a.status)}>
                      {a.status === "COMPLETED" ? (a.passed ? "PASSED" : "NOT PASSED") : a.status}
                    </span>
                  </td>
                  <td>{a.completedAt ? new Date(a.completedAt).toLocaleString() : "In progress"}</td>
                </tr>
              ))}
              {!data?.assessments?.length ? (
                <tr>
                  <td colSpan={6} style={{ color: "var(--text-muted)" }}>No formal assessments recorded yet.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Student Mastery Progress ({data?.levelProgress?.length || 0})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Scope</th>
                <th>Typed Passes</th>
                <th>Spoken Passes</th>
                <th>Mastery</th>
              </tr>
            </thead>
            <tbody>
              {(data?.levelProgress || []).map((p) => (
                <tr key={p.id}>
                  <td>{p.user?.name || p.user?.email}</td>
                  <td>{p.scopeKey}</td>
                  <td>{p.typedPassedCount} {p.typedMastered ? "(Mastered)" : ""}</td>
                  <td>{p.spokenPassedCount} {p.spokenMastered ? "(Mastered)" : p.spokenMasteryPending ? "(Pending)" : ""}</td>
                  <td>
                    <span className={`badge ${p.levelCompleted ? "badge-active" : "badge-review"}`}>
                      {p.levelCompleted ? "COMPLETED" : p.unlocked ? "UNLOCKED" : "LOCKED"}
                    </span>
                  </td>
                </tr>
              ))}
              {!data?.levelProgress?.length ? (
                <tr>
                  <td colSpan={5} style={{ color: "var(--text-muted)" }}>No mastery progress recorded yet.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
