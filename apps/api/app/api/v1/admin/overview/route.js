import { requireApiAccess, jsonOk } from "../../../../../lib/auth-guard.mjs";
import { db } from "../../../../../lib/db.mjs";

export const runtime = "nodejs";

export async function GET(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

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
      take: 10,
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { name: true, email: true } } },
    }),
  ]);

  const exercisesByStatus = Object.fromEntries(
    exerciseGroups.map((row) => [row.status, row._count._all]),
  );

  return jsonOk({
    stats: {
      totalStudents,
      activeEnrollments,
      boxGroups,
      fluencyBoxes,
      exercisesByStatus,
    },
    recentAuditLogs,
  });
}
