import { requireApiAccess } from "../../../lib/auth-guard.mjs";
import { routes } from "../../../lib/routes.mjs";

export const runtime = "nodejs";

export async function POST(request) {
  const access = await requireApiAccess(request, { requireEnrollment: true });
  if (!access.ok) return access.response;
  return routes.grade(request);
}
