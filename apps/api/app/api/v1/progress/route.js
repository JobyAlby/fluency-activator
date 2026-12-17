import { requireApiAccess, jsonError, jsonOk } from "../../../../lib/auth-guard.mjs";
import { db } from "../../../../lib/db.mjs";
import { getStudentProgressAndRevision } from "../../../../lib/session-service.mjs";

export const runtime = "nodejs";

export async function GET(request) {
  const access = await requireApiAccess(request, { requireEnrollment: true });
  if (!access.ok) return access.response;

  try {
    const progress = await getStudentProgressAndRevision({
      db,
      userId: access.user.id,
    });
    return jsonOk(progress);
  } catch {
    return jsonError(503, "SERVICE_UNAVAILABLE", "Could not load student progress.");
  }
}
