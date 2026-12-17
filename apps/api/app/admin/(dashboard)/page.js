import { db } from "../../../lib/db.mjs";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [
    totalStudents,
    activeEnrollments,
    boxGroups,
    fluencyBoxes,
    exerciseGroups,
    recentAuditLogs,
  ] = await Promise.all([
    db.user.count({ where: { role: "STUDENT" } }),
    db.enrollment.count({ where: { status: "ACTIVE" } }),
    db.boxGroup.count(),
    db.fluencyBox.count(),
    db.exercise.groupBy({ by: ["status"], _count: { _all: true } }),
    db.adminAuditLog.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { name: true, email: true } } },
    }),
  ]);

  const counts = Object.fromEntries(exerciseGroups.map((g) => [g.status, g._count._all]));
  const totalExercises = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="page-subtitle">Platform status, enrollments, and curriculum publication summary.</p>
        </div>
      </div>

      <div className="card-grid">
        <div className="card">
          <div className="stat-label">Registered Students</div>
          <div className="stat-value">{totalStudents}</div>
        </div>
        <div className="card">
          <div className="stat-label">Active Enrollments</div>
          <div className="stat-value">{activeEnrollments}</div>
        </div>
        <div className="card">
          <div className="stat-label">Box Groups / Boxes</div>
          <div className="stat-value">
            {boxGroups} / {fluencyBoxes}
          </div>
        </div>
        <div className="card">
          <div className="stat-label">Published / Total Exercises</div>
          <div className="stat-value">
            {counts.PUBLISHED || 0} / {totalExercises}
          </div>
        </div>
      </div>

      <div className="card">
        <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Recent Admin Activity</h2>
        {recentAuditLogs.length === 0 ? (
          <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 14 }}>No administrative actions recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Actor</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {recentAuditLogs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <span className="badge">{log.action}</span>
                    </td>
                    <td>
                      {log.targetType} ({log.targetId})
                    </td>
                    <td>{log.actor?.email || "System"}</td>
                    <td>{new Date(log.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
