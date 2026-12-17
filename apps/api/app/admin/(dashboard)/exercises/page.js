"use client";

import { useEffect, useState } from "react";

const NEXT_ACTIONS = {
  DRAFT: [{ label: "Send to Review", toStatus: "REVIEW" }, { label: "Archive", toStatus: "ARCHIVED" }],
  REVIEW: [{ label: "Approve", toStatus: "APPROVED" }, { label: "Return to Draft", toStatus: "DRAFT" }],
  APPROVED: [{ label: "Publish", toStatus: "PUBLISHED" }, { label: "Return to Draft", toStatus: "DRAFT" }],
  PUBLISHED: [{ label: "Archive", toStatus: "ARCHIVED" }],
  ARCHIVED: [{ label: "Restore to Draft", toStatus: "DRAFT" }],
};

function badgeClass(status) {
  return `badge badge-${String(status || "draft").toLowerCase()}`;
}

export default function AdminExercisesPage() {
  const [exercises, setExercises] = useState([]);
  const [combinations, setCombinations] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [previewExercise, setPreviewExercise] = useState(null);
  const [editingExercise, setEditingExercise] = useState(null);

  const [createForm, setCreateForm] = useState({
    combinationId: "",
    code: "",
    position: "1",
    label: "",
    prompt: "",
    answer: "",
    acceptedAnswers: "",
    recognitionAliases: "",
    difficulty: "1",
    audioUrl: "",
  });

  const [editForm, setEditForm] = useState({
    label: "",
    prompt: "",
    answer: "",
    acceptedAnswers: "",
    recognitionAliases: "",
    difficulty: "1",
    audioUrl: "",
    changeNote: "",
  });

  async function loadAll() {
    setError("");
    const [exRes, curRes] = await Promise.all([
      fetch("/api/v1/admin/exercises"),
      fetch("/api/v1/admin/curriculum"),
    ]);
    const exData = await exRes.json();
    const curData = await curRes.json();
    if (!exRes.ok) {
      setError(exData?.error?.message || "Failed to load exercises.");
      return;
    }
    setExercises(exData.exercises || []);
    setCombinations(curData.combinations || []);
    setCreateForm((prev) => ({
      ...prev,
      combinationId: prev.combinationId || curData.combinations?.[0]?.id || "",
    }));
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await fetch("/api/v1/admin/exercises", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...createForm,
        position: Number(createForm.position),
        difficulty: Number(createForm.difficulty),
        acceptedAnswers: createForm.acceptedAnswers.split("|").map((s) => s.trim()).filter(Boolean),
        recognitionAliases: createForm.recognitionAliases.split("|").map((s) => s.trim()).filter(Boolean),
        audioUrl: createForm.audioUrl || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data?.error?.message || "Could not create exercise.");
      return;
    }
    setCreateForm((prev) => ({ ...prev, code: "", label: "", prompt: "", answer: "", acceptedAnswers: "", recognitionAliases: "", audioUrl: "" }));
    setMessage("Draft exercise created (v1).");
    await loadAll();
  }

  async function transitionStatus(exerciseId, revisionId, toStatus) {
    setError("");
    setMessage("");
    const res = await fetch(`/api/v1/admin/exercises/${exerciseId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TRANSITION_STATUS", revisionId, toStatus }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data?.error?.message || "Status update failed.");
      return;
    }
    setMessage(`Revision transitioned to ${toStatus}.`);
    await loadAll();
  }

  function openEditModal(exercise) {
    const rev = exercise.revisions?.[0];
    setEditingExercise(exercise);
    setEditForm({
      label: rev?.label || "",
      prompt: rev?.prompt || "",
      answer: rev?.answer || "",
      acceptedAnswers: (rev?.acceptedAnswers || []).join(" | "),
      recognitionAliases: (rev?.recognitionAliases || []).join(" | "),
      difficulty: String(rev?.difficulty || 1),
      audioUrl: rev?.audioUrl || "",
      changeNote: "",
    });
  }

  async function handleNewRevision(e) {
    e.preventDefault();
    if (!editingExercise) return;
    setError("");
    setMessage("");
    const res = await fetch(`/api/v1/admin/exercises/${editingExercise.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "NEW_REVISION",
        label: editForm.label,
        prompt: editForm.prompt,
        answer: editForm.answer,
        acceptedAnswers: editForm.acceptedAnswers.split("|").map((s) => s.trim()).filter(Boolean),
        recognitionAliases: editForm.recognitionAliases.split("|").map((s) => s.trim()).filter(Boolean),
        difficulty: Number(editForm.difficulty),
        audioUrl: editForm.audioUrl || null,
        changeNote: editForm.changeNote || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data?.error?.message || "Could not create new revision.");
      return;
    }
    setEditingExercise(null);
    setMessage("New immutable draft revision created.");
    await loadAll();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Exercises & Content Versioning</h1>
          <p className="page-subtitle">Draft, review, approve, publish, and preview exercises without affecting student progress.</p>
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}
      {message ? <div className="alert alert-success">{message}</div> : null}

      <form className="card" style={{ marginBottom: 24 }} onSubmit={handleCreate}>
        <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Create Draft Exercise</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
          <div className="field">
            <label>Combination</label>
            <select className="select" required value={createForm.combinationId} onChange={(e) => setCreateForm({ ...createForm, combinationId: e.target.value })}>
              {combinations.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Code</label>
            <input className="input" required value={createForm.code} onChange={(e) => setCreateForm({ ...createForm, code: e.target.value })} placeholder="affirmative" />
          </div>
          <div className="field">
            <label>Position</label>
            <input className="input" type="number" min="1" required value={createForm.position} onChange={(e) => setCreateForm({ ...createForm, position: e.target.value })} />
          </div>
          <div className="field">
            <label>Label</label>
            <input className="input" required value={createForm.label} onChange={(e) => setCreateForm({ ...createForm, label: e.target.value })} placeholder="Affirmative" />
          </div>
          <div className="field">
            <label>Malayalam Prompt</label>
            <input className="input" required value={createForm.prompt} onChange={(e) => setCreateForm({ ...createForm, prompt: e.target.value })} placeholder="അവൻ വരും" />
          </div>
          <div className="field">
            <label>English Answer</label>
            <input className="input" required value={createForm.answer} onChange={(e) => setCreateForm({ ...createForm, answer: e.target.value })} placeholder="He will come." />
          </div>
          <div className="field">
            <label>Accepted Alternatives (| separated)</label>
            <input className="input" value={createForm.acceptedAnswers} onChange={(e) => setCreateForm({ ...createForm, acceptedAnswers: e.target.value })} placeholder="He'll come." />
          </div>
          <div className="field">
            <label>Audio URL (optional)</label>
            <input className="input" value={createForm.audioUrl} onChange={(e) => setCreateForm({ ...createForm, audioUrl: e.target.value })} placeholder="/audio/..." />
          </div>
        </div>
        <button type="submit" className="btn btn-primary btn-sm">Create Draft</button>
      </form>

      <div className="card">
        <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Exercises ({exercises.length})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Combination / Code</th>
                <th>Current Revision</th>
                <th>Malayalam Prompt</th>
                <th>English Answer</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {exercises.map((ex) => {
                const latest = ex.revisions?.[0];
                const actions = NEXT_ACTIONS[latest?.status || ex.status] || [];
                return (
                  <tr key={ex.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{ex.combination?.fluencyBox?.code?.toUpperCase()} L{ex.combination?.level} · {ex.code}</div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Pos {ex.position}</div>
                    </td>
                    <td>
                      v{latest?.version || 1} ({ex.revisions?.length || 1} total)
                    </td>
                    <td>{latest?.prompt}</td>
                    <td>{latest?.answer}</td>
                    <td>
                      <span className={badgeClass(latest?.status || ex.status)}>{latest?.status || ex.status}</span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button type="button" className="btn btn-sm" onClick={() => setPreviewExercise({ ex, rev: latest })}>
                          Preview
                        </button>
                        <button type="button" className="btn btn-sm" onClick={() => openEditModal(ex)}>
                          New Revision
                        </button>
                        {actions.map((act) => (
                          <button
                            key={act.toStatus}
                            type="button"
                            className={`btn btn-sm ${act.toStatus === "PUBLISHED" ? "btn-primary" : ""}`}
                            onClick={() => transitionStatus(ex.id, latest?.id, act.toStatus)}
                          >
                            {act.label}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {exercises.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ color: "var(--text-muted)" }}>No exercises created yet.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {previewExercise ? (
        <div className="modal-backdrop" onClick={() => setPreviewExercise(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Student Preview (Non-Persistent)</h2>
              <button type="button" className="btn btn-sm" onClick={() => setPreviewExercise(null)}>Close</button>
            </div>
            <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 0 }}>
              Approximates the mobile card layout. Previewing draft/approved content does not record student progress or test native microphone speech.
            </p>
            <div style={{ background: "#f8fafc", border: "1px solid var(--border)", borderRadius: 12, padding: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--primary)", marginBottom: 6 }}>
                {previewExercise.rev?.label} · v{previewExercise.rev?.version} ({previewExercise.rev?.status})
              </div>
              <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 12 }}>{previewExercise.rev?.prompt}</div>
              <div style={{ fontSize: 15, color: "#0f766e", fontWeight: 600 }}>Expected: {previewExercise.rev?.answer}</div>
              {previewExercise.rev?.acceptedAnswers?.length ? (
                <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 6 }}>
                  Accepted: {previewExercise.rev.acceptedAnswers.join(" · ")}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {editingExercise ? (
        <div className="modal-backdrop" onClick={() => setEditingExercise(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Create New Immutable Revision ({editingExercise.code})</h2>
            <form onSubmit={handleNewRevision}>
              <div className="field">
                <label>Label</label>
                <input className="input" required value={editForm.label} onChange={(e) => setEditForm({ ...editForm, label: e.target.value })} />
              </div>
              <div className="field">
                <label>Malayalam Prompt</label>
                <input className="input" required value={editForm.prompt} onChange={(e) => setEditForm({ ...editForm, prompt: e.target.value })} />
              </div>
              <div className="field">
                <label>English Answer</label>
                <input className="input" required value={editForm.answer} onChange={(e) => setEditForm({ ...editForm, answer: e.target.value })} />
              </div>
              <div className="field">
                <label>Accepted Alternatives (| separated)</label>
                <input className="input" value={editForm.acceptedAnswers} onChange={(e) => setEditForm({ ...editForm, acceptedAnswers: e.target.value })} />
              </div>
              <div className="field">
                <label>Change Note</label>
                <input className="input" value={editForm.changeNote} onChange={(e) => setEditForm({ ...editForm, changeNote: e.target.value })} placeholder="Reason for revision" />
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 16 }}>
                <button type="button" className="btn" onClick={() => setEditingExercise(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save New Draft Revision</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
