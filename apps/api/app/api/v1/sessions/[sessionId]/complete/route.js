import { requireApiAccess, jsonError, jsonOk } from "../../../../../../lib/auth-guard.mjs";
import { db } from "../../../../../../lib/db.mjs";
import { completeSession, ServiceError } from "../../../../../../lib/session-service.mjs";

export const runtime = "nodejs";

export async function POST(request, context) {
  const access = await requireApiAccess(request, { requireEnrollment: true });
  if (!access.ok) return access.response;

  const { sessionId } = await context.params;
  try {
    const result = await completeSession({
      db,
      userId: access.user.id,
      sessionId,
    });
    return jsonOk(result);
  } catch (error) {
    if (error instanceof ServiceError) {
      return jsonError(error.status, error.code, error.message);
    }
    return jsonError(503, "SERVICE_UNAVAILABLE", "Could not complete the session.");
  }
}
