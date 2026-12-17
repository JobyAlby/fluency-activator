import { requireApiAccess, jsonOk } from "../../../../../lib/auth-guard.mjs";
import { db } from "../../../../../lib/db.mjs";
import { getAdminAnalytics } from "../../../../../lib/session-service.mjs";

export const runtime = "nodejs";

export async function GET(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  const analytics = await getAdminAnalytics({ db });
  return jsonOk(analytics);
}
