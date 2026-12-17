import { db } from "../../../../lib/db.mjs";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  const logs = await db.adminAuditLog.findMany({
    take: 100,
    orderBy: { createdAt: "desc" },
    include: { actor: { select: { name: true, email: true } } },
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Audit Log</h1>
          <p className="page-subtitle">Immutable record of enrollment, curriculum, and publication actions.</p>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Target</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td>{new Date(log.createdAt).toLocaleString()}</td>
                  <td>{log.actor?.email || "System"}</td>
                  <td>
                    <span className="badge">{log.action}</span>
                  </td>
                  <td>
                    {log.targetType}: <code>{log.targetId}</code>
                  </td>
                  <td>
                    <code style={{ fontSize: 11 }}>{log.details ? JSON.stringify(log.details) : "—"}</code>
                  </td>
                </tr>
              ))}
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ color: "var(--text-muted)" }}>
                    No audit entries yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
