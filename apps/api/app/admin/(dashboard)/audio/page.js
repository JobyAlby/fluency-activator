"use client";

import { useEffect, useState } from "react";

function badgeClass(status) {
  const s = String(status || "").toLowerCase();
  if (s === "completed") return "badge badge-active";
  if (s === "failed" || s === "cancelled") return "badge badge-suspended";
  if (s === "processing") return "badge badge-review";
  return "badge badge-approved";
}

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AdminAudioStudioPage() {
  const [studio, setStudio] = useState(null);
  const [role, setRole] = useState("PRIMARY");
  const [filter, setFilter] = useState("all");
  const [provider, setProvider] = useState("windows");
  const [voice, setVoice] = useState("Microsoft Zira Desktop");
  const [speakingRate, setSpeakingRate] = useState("1.0");
  const [budgetForm, setBudgetForm] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadStudio() {
    setError("");
    const res = await fetch("/api/v1/admin/audio");
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json?.error?.message || "Failed to load Audio Studio.");
      return;
    }
    setStudio(json);
    if (!budgetForm && json.policy) {
      setBudgetForm({
        paidTtsEnabled: Boolean(json.policy.paidTtsEnabled),
        dailyCharLimit: String(json.policy.dailyCharLimit),
        monthlyCharLimit: String(json.policy.monthlyCharLimit),
        dailyCostLimitUsd: String(json.policy.dailyCostLimitUsd),
        monthlyCostLimitUsd: String(json.policy.monthlyCostLimitUsd),
        maxConcurrentJobs: String(json.policy.maxConcurrentJobs),
        maxRetries: String(json.policy.maxRetries),
        defaultProvider: json.policy.defaultProvider || "windows",
        defaultVoice: json.policy.defaultVoice || "Kore",
      });
      const initialProvider = json.policy.defaultProvider || "windows";
      setProvider(initialProvider);
      setVoice(
        initialProvider === "gemini"
          ? json.policy.defaultVoice || "Kore"
          : json.availableVoices?.windows?.[0] || "Microsoft Zira Desktop",
      );
    }
  }

  useEffect(() => {
    loadStudio();
  }, []);

  async function handleProviderChange(nextProvider) {
    setProvider(nextProvider);
    const list = studio?.availableVoices?.[nextProvider] || [];
    if (list.length > 0) setVoice(list[0]);
  }

  async function triggerGeneration(revisionIds, forceRegenerate = false) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      let queued = 0;
      let reused = 0;
      let failed = 0;
      for (let start = 0; start < revisionIds.length; start += 25) {
        const res = await fetch("/api/v1/admin/audio/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            exerciseRevisionIds: revisionIds.slice(start, start + 25),
            provider,
            role,
            voice,
            speakingRate: Number(speakingRate) || 1.0,
            forceRegenerate,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          await loadStudio();
          if (queued || reused) setMessage("Queued " + queued + " and reused " + reused + " before stopping.");
          setError(data?.error?.message || "Could not queue audio generation.");
          return;
        }
        queued += data.queued?.length || 0;
        reused += data.reused?.length || 0;
        failed += data.errors?.length || 0;
      }
      setMessage("Queued " + queued + " job(s), reused " + reused + " cached asset(s), " + failed + " error(s).");
      await loadStudio();
    } finally {
      setBusy(false);
    }
  }

  async function handleUpload(revisionId, file) {
    if (!file) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const formData = new FormData();
      formData.append("exerciseRevisionId", revisionId);
      formData.append("file", file);
      formData.append("role", role);
      const res = await fetch("/api/v1/admin/audio/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error?.message || "Audio upload failed.");
        return;
      }
      setMessage("Manual recording normalized to MP3 and linked.");
      await loadStudio();
    } catch {
      setError("Could not upload the recording. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRetryJob(jobId) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/v1/admin/audio/jobs/${jobId}/retry`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error?.message || "Failed to retry job.");
        return;
      }
      setMessage("Job re-queued for background worker processing.");
      await loadStudio();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveBudget(e) {
    e.preventDefault();
    if (!budgetForm) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/v1/admin/audio/budget", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paidTtsEnabled: budgetForm.paidTtsEnabled,
          dailyCharLimit: Number(budgetForm.dailyCharLimit),
          monthlyCharLimit: Number(budgetForm.monthlyCharLimit),
          dailyCostLimitUsd: Number(budgetForm.dailyCostLimitUsd),
          monthlyCostLimitUsd: Number(budgetForm.monthlyCostLimitUsd),
          maxConcurrentJobs: Number(budgetForm.maxConcurrentJobs),
          maxRetries: Number(budgetForm.maxRetries),
          defaultProvider: budgetForm.defaultProvider,
          defaultVoice: budgetForm.defaultVoice,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error?.message || "Could not update budget policy.");
        return;
      }
      setMessage("Audio budget and concurrency policy saved.");
      await loadStudio();
    } finally {
      setBusy(false);
    }
  }

  const items = (studio?.items || []).filter((item) => (
    role !== "COMBINED_QUESTION" || item.combinedPrompt !== item.prompt
  )).map((item) => {
    if (role === "PRIMARY") return item;
    const asset = item.assetsByRole?.[role] ?? null;
    return { ...item, asset, audioUrl: asset?.url, missingAudio: !asset?.url };
  });
  const filteredItems = filter === "missing" ? items.filter((i) => i.missingAudio) : items;
  const missingIds = items.filter((i) => i.missingAudio).map((i) => i.revisionId);
  const voiceOptions = studio?.availableVoices?.[provider] || [voice];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Audio Studio</h1>
          <p className="page-subtitle">
            Generate, upload, preview, and monitor cached educational MP3 recordings with strict spending controls.
          </p>
        </div>
        <button type="button" className="btn" onClick={loadStudio} disabled={busy}>
          Refresh
        </button>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}
      {message ? <div className="alert alert-success">{message}</div> : null}

      {studio ? (
        <>
          <div className="card-grid">
            <div className="card">
              <div className="stat-label">Daily Usage</div>
              <div className="stat-value">
                {studio.usage.dailyChars} / {studio.policy.dailyCharLimit}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Est. ${studio.usage.dailyCostUsd.toFixed(4)} / ${studio.policy.dailyCostLimitUsd.toFixed(2)}
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Monthly Usage</div>
              <div className="stat-value">
                {studio.usage.monthlyChars} / {studio.policy.monthlyCharLimit}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Est. ${studio.usage.monthlyCostUsd.toFixed(4)} / ${studio.policy.monthlyCostLimitUsd.toFixed(2)}
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Cached Audio Storage</div>
              <div className="stat-value">{studio.storage.assetCount} files</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {studio.storage.driver.toUpperCase()} · {formatBytes(studio.storage.totalBytes)}
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Paid Gemini Gate</div>
              <div className="stat-value" style={{ fontSize: 20 }}>
                {studio.policy.paidTtsEnabled && studio.envStatus.allowPaidTts ? "ENABLED" : "LOCKED (SAFE)"}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Env ALLOW_PAID_TTS={studio.envStatus.allowPaidTts ? "1" : "0"} · Key{" "}
                {studio.envStatus.hasGeminiApiKey ? "Present" : "Missing"}
              </div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 16 }}>
                Exercise Audio Coverage ({items.length - missingIds.length}/{items.length} ready)
              </h2>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <select aria-label="Recording type" className="select" style={{ width: "auto" }} value={role} onChange={(e) => {
                  setRole(e.target.value);
                  if (e.target.value !== "PRIMARY") handleProviderChange("gemini");
                }}>
                  <option value="PRIMARY">English model answer</option>
                  <option value="QUESTION">Malayalam question</option>
                  <option value="COMBINED_QUESTION">Malayalam question with subject context</option>
                </select>
                <select className="select" style={{ width: "auto" }} value={filter} onChange={(e) => setFilter(e.target.value)}>
                  <option value="all">All Exercises ({items.length})</option>
                  <option value="missing">Missing Audio ({missingIds.length})</option>
                </select>
                <select className="select" style={{ width: "auto" }} value={provider} onChange={(e) => handleProviderChange(e.target.value)}>
                  <option value="windows" disabled={role !== "PRIMARY"}>Local Windows SAPI (Free)</option>
                  <option value="gemini">Gemini TTS (Paid Policy)</option>
                </select>
                <select className="select" style={{ width: "auto" }} value={voice} onChange={(e) => setVoice(e.target.value)}>
                  {voiceOptions.map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
                <input
                  className="input"
                  style={{ width: 82 }}
                  type="number"
                  step="0.1"
                  min="0.5"
                  max="2.0"
                  value={speakingRate}
                  onChange={(e) => setSpeakingRate(e.target.value)}
                  title="Speaking rate"
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy || missingIds.length === 0}
                  onClick={() => triggerGeneration(missingIds, false)}
                >
                  Bulk Generate Missing ({missingIds.length})
                </button>
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Exercise</th>
                    <th>Recording text</th>
                    <th>Preview</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => (
                    <tr key={item.revisionId}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{item.boxTitle} L{item.level} · {item.exerciseCode}</div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{item.label} (v{item.version})</div>
                      </td>
                      <td>
                        <div>{role === "PRIMARY" ? item.answer : role === "COMBINED_QUESTION" ? item.combinedPrompt : item.prompt}</div>
                      </td>
                      <td>
                        {item.audioUrl ? (
                          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                            <audio controls preload="none" src={item.audioUrl} style={{ height: 32, maxWidth: 220 }} />
                            <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                              {item.asset ? `${item.asset.sourceType} · ${item.asset.voice} · ${formatBytes(item.asset.byteSize)}` : item.audioUrl}
                            </span>
                          </div>
                        ) : (
                          <span className="badge badge-revoked">Missing Audio</span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            disabled={busy}
                            onClick={() => triggerGeneration([item.revisionId], Boolean(item.audioUrl))}
                          >
                            {item.audioUrl ? "Regenerate" : "Generate"}
                          </button>
                          <label className="btn btn-sm" style={{ cursor: "pointer" }}>
                            {item.audioUrl ? "Replace recording" : "Upload recording"}
                            <input
                              type="file"
                              accept=".mp3,.wav,.m4a,.ogg,.aac,.webm"
                              style={{ display: "none" }}
                              disabled={busy}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = "";
                                handleUpload(item.revisionId, file);
                              }}
                            />
                          </label>
                          {item.asset?.id ? (
                            <a className="btn btn-sm" href={`/api/v1/admin/audio/assets/${item.asset.id}/download`}>
                              Download
                            </a>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={4} style={{ color: "var(--text-muted)" }}>
                        No exercises match the selected filter.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card" style={{ marginBottom: 24 }}>
            <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Background Audio Jobs ({studio.jobs.length})</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Text</th>
                    <th>Provider / Voice</th>
                    <th>Status</th>
                    <th>Attempts</th>
                    <th>Detail</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {studio.jobs.map((job) => (
                    <tr key={job.id}>
                      <td>{job.text}</td>
                      <td>{job.provider} · {job.voice}</td>
                      <td>
                        <span className={badgeClass(job.status)}>{job.status}</span>
                        {job.reusedCache ? <span className="badge" style={{ marginLeft: 6 }}>CACHE HIT</span> : null}
                      </td>
                      <td>{job.attempts} / {job.maxAttempts}</td>
                      <td style={{ fontSize: 12, color: "var(--text-muted)" }}>
                        {job.errorMessage || (job.completedAt ? new Date(job.completedAt).toLocaleString() : "Queued")}
                      </td>
                      <td>
                        {job.status === "FAILED" ? (
                          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => handleRetryJob(job.id)}>
                            Retry
                          </button>
                        ) : "—"}
                      </td>
                    </tr>
                  ))}
                  {studio.jobs.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ color: "var(--text-muted)" }}>No background jobs queued yet.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>

          {budgetForm ? (
            <form className="card" onSubmit={handleSaveBudget}>
              <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Budget & Worker Policy</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
                <div className="field">
                  <label>Paid Gemini TTS</label>
                  <select
                    className="select"
                    value={budgetForm.paidTtsEnabled ? "1" : "0"}
                    onChange={(e) => setBudgetForm({ ...budgetForm, paidTtsEnabled: e.target.value === "1" })}
                  >
                    <option value="0">Disabled (Safe Default)</option>
                    <option value="1">Enabled (Requires ALLOW_PAID_TTS=1)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Daily Char Limit</label>
                  <input className="input" type="number" min="0" value={budgetForm.dailyCharLimit} onChange={(e) => setBudgetForm({ ...budgetForm, dailyCharLimit: e.target.value })} />
                </div>
                <div className="field">
                  <label>Monthly Char Limit</label>
                  <input className="input" type="number" min="0" value={budgetForm.monthlyCharLimit} onChange={(e) => setBudgetForm({ ...budgetForm, monthlyCharLimit: e.target.value })} />
                </div>
                <div className="field">
                  <label>Daily Cost Limit (USD)</label>
                  <input className="input" type="number" step="0.1" min="0" value={budgetForm.dailyCostLimitUsd} onChange={(e) => setBudgetForm({ ...budgetForm, dailyCostLimitUsd: e.target.value })} />
                </div>
                <div className="field">
                  <label>Monthly Cost Limit (USD)</label>
                  <input className="input" type="number" step="0.5" min="0" value={budgetForm.monthlyCostLimitUsd} onChange={(e) => setBudgetForm({ ...budgetForm, monthlyCostLimitUsd: e.target.value })} />
                </div>
                <div className="field">
                  <label>Max Concurrent Jobs</label>
                  <input className="input" type="number" min="1" max="5" value={budgetForm.maxConcurrentJobs} onChange={(e) => setBudgetForm({ ...budgetForm, maxConcurrentJobs: e.target.value })} />
                </div>
                <div className="field">
                  <label>Max Retries</label>
                  <input className="input" type="number" min="0" max="5" value={budgetForm.maxRetries} onChange={(e) => setBudgetForm({ ...budgetForm, maxRetries: e.target.value })} />
                </div>
              </div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Save Policy</button>
            </form>
          ) : null}
        </>
      ) : (
        <div className="card">Loading Audio Studio...</div>
      )}
    </div>
  );
}
