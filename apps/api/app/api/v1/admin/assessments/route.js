import { requireApiAccess, jsonOk } from "../../../../../lib/auth-guard.mjs";
import { db } from "../../../../../lib/db.mjs";
import { getOrCreateMasteryPolicy } from "../../../../../lib/session-service.mjs";

export const runtime = "nodejs";

export async function GET(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  const [policy, assessments, levelProgress] = await Promise.all([
    getOrCreateMasteryPolicy(db),
    db.practiceSession.findMany({
      where: { isFormalAssessment: true },
      orderBy: { startedAt: "desc" },
      take: 50,
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    }),
    db.userLevelProgress.findMany({
      orderBy: [{ updatedAt: "desc" }],
      take: 50,
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    }),
  ]);

  return jsonOk({ policy, assessments, levelProgress });
}
