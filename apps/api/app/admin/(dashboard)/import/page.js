"use client";

import { useState } from "react";

export default function AdminImportPage() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function runImport(mode) {
    if (!file) {
      setError("Choose a .csv or .xlsx file first.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("mode", mode);

      const res = await fetch("/api/v1/admin/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || "Import failed.");
        return;
      }

      if (mode === "preview") {
        setPreview(data);
      } else {
        setMessage(`Imported ${data.importedCount} draft exercises. Review and publish them under Exercises.`);
        setPreview(null);
      }
    } catch {
      setError("Could not upload file.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Bulk Import</h1>
          <p className="page-subtitle">Import CSV or Excel (.xlsx) exercises as Drafts. Malayalam Unicode is preserved; nothing is auto-published.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <a className="btn" href="/api/v1/admin/import/template?format=csv">Download CSV Template</a>
          <a className="btn" href="/api/v1/admin/import/template?format=xlsx">Download XLSX Template</a>
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}
      {message ? <div className="alert alert-success">{message}</div> : null}

      <div className="card" style={{ marginBottom: 24 }}>
        <div className="field">
          <label htmlFor="importFile">Select Spreadsheet (.csv or .xlsx, max 5 MB)</label>
          <input
            id="importFile"
            type="file"
            accept=".csv,.xlsx"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null);
              setPreview(null);
              setError("");
              setMessage("");
            }}
          />
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button type="button" className="btn" disabled={busy || !file} onClick={() => runImport("preview")}>
            {busy ? "Validating..." : "Validate & Preview"}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || !preview || preview.validCount === 0}
            onClick={() => runImport("commit")}
          >
            Import Valid Rows as Drafts
          </button>
        </div>
      </div>

      {preview ? (
        <div className="card">
          <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>
            Preview: {preview.validCount} valid / {preview.errorCount} errors (Total {preview.totalRows})
          </h2>

          {preview.errors?.length > 0 ? (
            <div className="alert alert-error">
              <strong>Row Errors:</strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {preview.errors.map((err, idx) => (
                  <li key={idx}>
                    Row {err.rowNumber}: {err.messages.join("; ")}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Box / Level</th>
                  <th>Subject + Verb</th>
                  <th>Code</th>
                  <th>Malayalam Prompt</th>
                  <th>English Answer</th>
                </tr>
              </thead>
              <tbody>
                {preview.validRows.map((row) => (
                  <tr key={row.rowNumber}>
                    <td>{row.rowNumber}</td>
                    <td>{row.boxCode} L{row.level}</td>
                    <td>{row.subjectCode} + {row.verbBaseForm}</td>
                    <td>{row.code}</td>
                    <td>{row.prompt}</td>
                    <td>{row.answer}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
