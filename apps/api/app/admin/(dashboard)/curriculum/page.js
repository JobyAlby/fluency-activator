"use client";

import { useEffect, useState } from "react";

export default function AdminCurriculumPage() {
  const [data, setData] = useState({
    boxGroups: [],
    fluencyBoxes: [],
    subjects: [],
    verbs: [],
    combinations: [],
  });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [groupForm, setGroupForm] = useState({ slug: "", title: "", description: "" });
  const [boxForm, setBoxForm] = useState({ boxGroupId: "", code: "", title: "", auxiliaries: "" });
  const [subjectForm, setSubjectForm] = useState({ code: "", label: "", malayalamLabel: "" });
  const [verbForm, setVerbForm] = useState({ baseForm: "", malayalamMeaning: "" });
  const [comboForm, setComboForm] = useState({ fluencyBoxId: "", level: "1", subjectId: "", verbId: "", title: "" });
  const [boxConfigForm, setBoxConfigForm] = useState({
    id: "",
    auxiliaries: "",
    fixedDimensions: "",
    shuffledDimensions: "",
  });

  async function loadCurriculum() {
    setError("");
    const res = await fetch("/api/v1/admin/curriculum");
    const json = await res.json();
    if (!res.ok) {
      setError(json?.error?.message || "Failed to load curriculum.");
      return;
    }
    setData(json);
    setBoxForm((prev) => ({ ...prev, boxGroupId: prev.boxGroupId || json.boxGroups?.[0]?.id || "" }));
    setComboForm((prev) => ({
      ...prev,
      fluencyBoxId: prev.fluencyBoxId || json.fluencyBoxes?.[0]?.id || "",
      subjectId: prev.subjectId || json.subjects?.[0]?.id || "",
      verbId: prev.verbId || json.verbs?.[0]?.id || "",
    }));
    const firstBox = json.fluencyBoxes?.[0];
    if (firstBox) {
      setBoxConfigForm((prev) =>
        prev.id
          ? prev
          : {
              id: firstBox.id,
              auxiliaries: (firstBox.auxiliaries || []).join(", "),
              fixedDimensions: Array.isArray(firstBox.fixedDimensions) ? firstBox.fixedDimensions.join(", ") : "",
              shuffledDimensions: Array.isArray(firstBox.shuffledDimensions) ? firstBox.shuffledDimensions.join(", ") : "",
            },
      );
    }
  }

  useEffect(() => {
    loadCurriculum();
  }, []);

  async function submitKind(payload, onReset) {
    setError("");
    setMessage("");
    const res = await fetch("/api/v1/admin/curriculum", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json?.error?.message || "Could not save item.");
      return;
    }
    onReset();
    setMessage("Curriculum item created.");
    await loadCurriculum();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Curriculum Structure</h1>
          <p className="page-subtitle">Manage Box Groups, Fluency Boxes, Subjects, Verbs, and Level Combinations.</p>
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}
      {message ? <div className="alert alert-success">{message}</div> : null}

      <div className="card-grid">
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            submitKind({ kind: "boxGroup", ...groupForm }, () => setGroupForm({ slug: "", title: "", description: "" }));
          }}
        >
          <h2 style={{ margin: "0 0 12px", fontSize: 15 }}>New Box Group</h2>
          <div className="field">
            <label>Slug</label>
            <input className="input" required value={groupForm.slug} onChange={(e) => setGroupForm({ ...groupForm, slug: e.target.value })} placeholder="core-auxiliaries" />
          </div>
          <div className="field">
            <label>Title</label>
            <input className="input" required value={groupForm.title} onChange={(e) => setGroupForm({ ...groupForm, title: e.target.value })} placeholder="Core Auxiliaries (Boxes 1–4)" />
          </div>
          <button type="submit" className="btn btn-primary btn-sm">Add Box Group</button>
        </form>

        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            submitKind(
              {
                kind: "fluencyBox",
                boxGroupId: boxForm.boxGroupId,
                code: boxForm.code,
                title: boxForm.title,
                auxiliaries: boxForm.auxiliaries.split(",").map((s) => s.trim()).filter(Boolean),
              },
              () => setBoxForm((prev) => ({ ...prev, code: "", title: "", auxiliaries: "" })),
            );
          }}
        >
          <h2 style={{ margin: "0 0 12px", fontSize: 15 }}>New Fluency Box</h2>
          <div className="field">
            <label>Box Group</label>
            <select className="select" required value={boxForm.boxGroupId} onChange={(e) => setBoxForm({ ...boxForm, boxGroupId: e.target.value })}>
              {data.boxGroups.map((g) => (
                <option key={g.id} value={g.id}>{g.title}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Code</label>
            <input className="input" required value={boxForm.code} onChange={(e) => setBoxForm({ ...boxForm, code: e.target.value })} placeholder="will" />
          </div>
          <div className="field">
            <label>Title</label>
            <input className="input" required value={boxForm.title} onChange={(e) => setBoxForm({ ...boxForm, title: e.target.value })} placeholder="WILL Box" />
          </div>
          <div className="field">
            <label>Auxiliaries (comma-separated)</label>
            <input className="input" value={boxForm.auxiliaries} onChange={(e) => setBoxForm({ ...boxForm, auxiliaries: e.target.value })} placeholder="will" />
          </div>
          <button type="submit" className="btn btn-primary btn-sm">Add Fluency Box</button>
        </form>

        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            submitKind({ kind: "subject", ...subjectForm }, () => setSubjectForm({ code: "", label: "", malayalamLabel: "" }));
          }}
        >
          <h2 style={{ margin: "0 0 12px", fontSize: 15 }}>New Subject</h2>
          <div className="field">
            <label>Code</label>
            <input className="input" required value={subjectForm.code} onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })} placeholder="he" />
          </div>
          <div className="field">
            <label>English Label</label>
            <input className="input" required value={subjectForm.label} onChange={(e) => setSubjectForm({ ...subjectForm, label: e.target.value })} placeholder="He" />
          </div>
          <div className="field">
            <label>Malayalam Label</label>
            <input className="input" required value={subjectForm.malayalamLabel} onChange={(e) => setSubjectForm({ ...subjectForm, malayalamLabel: e.target.value })} placeholder="അവൻ" />
          </div>
          <button type="submit" className="btn btn-primary btn-sm">Add Subject</button>
        </form>

        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            submitKind({ kind: "verb", ...verbForm }, () => setVerbForm({ baseForm: "", malayalamMeaning: "" }));
          }}
        >
          <h2 style={{ margin: "0 0 12px", fontSize: 15 }}>New Verb</h2>
          <div className="field">
            <label>Base Form</label>
            <input className="input" required value={verbForm.baseForm} onChange={(e) => setVerbForm({ ...verbForm, baseForm: e.target.value })} placeholder="come" />
          </div>
          <div className="field">
            <label>Malayalam Meaning</label>
            <input className="input" required value={verbForm.malayalamMeaning} onChange={(e) => setVerbForm({ ...verbForm, malayalamMeaning: e.target.value })} placeholder="വരുക" />
          </div>
          <button type="submit" className="btn btn-primary btn-sm">Add Verb</button>
        </form>
      </div>

      <form
        className="card"
        style={{ marginBottom: 24 }}
        onSubmit={(e) => {
          e.preventDefault();
          submitKind(
            {
              kind: "combination",
              fluencyBoxId: comboForm.fluencyBoxId,
              level: Number(comboForm.level),
              subjectId: comboForm.subjectId || null,
              verbId: comboForm.verbId || null,
              title: comboForm.title,
            },
            () => setComboForm((prev) => ({ ...prev, title: "" })),
          );
        }}
      >
        <h2 style={{ margin: "0 0 12px", fontSize: 15 }}>New Box Combination</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
          <div className="field">
            <label>Fluency Box</label>
            <select className="select" required value={comboForm.fluencyBoxId} onChange={(e) => setComboForm({ ...comboForm, fluencyBoxId: e.target.value })}>
              {data.fluencyBoxes.map((b) => (
                <option key={b.id} value={b.id}>{b.title} ({b.code})</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Level (1–6)</label>
            <input className="input" type="number" min="1" max="6" required value={comboForm.level} onChange={(e) => setComboForm({ ...comboForm, level: e.target.value })} />
          </div>
          <div className="field">
            <label>Subject</label>
            <select className="select" value={comboForm.subjectId} onChange={(e) => setComboForm({ ...comboForm, subjectId: e.target.value })}>
              <option value="">(Optional)</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.label} ({s.malayalamLabel})</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Verb</label>
            <select className="select" value={comboForm.verbId} onChange={(e) => setComboForm({ ...comboForm, verbId: e.target.value })}>
              <option value="">(Optional)</option>
              {data.verbs.map((v) => (
                <option key={v.id} value={v.id}>{v.baseForm} ({v.malayalamMeaning})</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Title</label>
            <input className="input" required value={comboForm.title} onChange={(e) => setComboForm({ ...comboForm, title: e.target.value })} placeholder="WILL L1 — HE + COME" />
          </div>
        </div>
        <button type="submit" className="btn btn-primary btn-sm">Add Combination</button>
      </form>

      <div className="card" style={{ marginBottom: 24 }}>
        <h2 style={{ margin: "0 0 12px", fontSize: 15 }}>Configure Fluency Box Dimensions & Auxiliaries</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            setMessage("");
            const splitList = (val) => val.split(",").map((s) => s.trim()).filter(Boolean);
            const res = await fetch("/api/v1/admin/curriculum", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                kind: "fluencyBox",
                id: boxConfigForm.id,
                auxiliaries: splitList(boxConfigForm.auxiliaries),
                fixedDimensions: splitList(boxConfigForm.fixedDimensions),
                shuffledDimensions: splitList(boxConfigForm.shuffledDimensions),
              }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
              setError(json?.error?.message || "Failed to update Fluency Box metadata.");
              return;
            }
            setMessage("Fluency Box linguistic dimensions updated.");
            await loadCurriculum();
          }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
            <div className="field">
              <label>Fluency Box</label>
              <select
                className="select"
                required
                value={boxConfigForm.id}
                onChange={(e) => {
                  const box = data.fluencyBoxes.find((b) => b.id === e.target.value);
                  setBoxConfigForm({
                    id: e.target.value,
                    auxiliaries: (box?.auxiliaries || []).join(", "),
                    fixedDimensions: Array.isArray(box?.fixedDimensions) ? box.fixedDimensions.join(", ") : "",
                    shuffledDimensions: Array.isArray(box?.shuffledDimensions) ? box.shuffledDimensions.join(", ") : "",
                  });
                }}
              >
                {data.fluencyBoxes.map((b) => (
                  <option key={b.id} value={b.id}>{b.title} ({b.code})</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Auxiliaries (comma-separated)</label>
              <input className="input" value={boxConfigForm.auxiliaries} onChange={(e) => setBoxConfigForm({ ...boxConfigForm, auxiliaries: e.target.value })} placeholder="will" />
            </div>
            <div className="field">
              <label>Fixed Dimensions</label>
              <input className="input" value={boxConfigForm.fixedDimensions} onChange={(e) => setBoxConfigForm({ ...boxConfigForm, fixedDimensions: e.target.value })} placeholder="auxiliary, subject, verb" />
            </div>
            <div className="field">
              <label>Shuffled Dimensions</label>
              <input className="input" value={boxConfigForm.shuffledDimensions} onChange={(e) => setBoxConfigForm({ ...boxConfigForm, shuffledDimensions: e.target.value })} placeholder="polarity, questionForm, whWords" />
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={!boxConfigForm.id}>Save Dimensions</button>
        </form>
      </div>

      <div className="card">
        <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Existing Combinations ({data.combinations.length})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Box</th>
                <th>Level</th>
                <th>Subject</th>
                <th>Verb</th>
              </tr>
            </thead>
            <tbody>
              {data.combinations.map((c) => (
                <tr key={c.id}>
                  <td>{c.title}</td>
                  <td>{c.fluencyBox?.title}</td>
                  <td>Level {c.level}</td>
                  <td>{c.subject ? `${c.subject.label} (${c.subject.malayalamLabel})` : "—"}</td>
                  <td>{c.verb ? `${c.verb.baseForm} (${c.verb.malayalamMeaning})` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
