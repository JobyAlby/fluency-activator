import { requireApiAccess } from "../../../../lib/auth-guard.mjs";
import { createBoxHandlers, createBoxRepo } from "../../../../lib/box-handlers.mjs";
import { db } from "../../../../lib/db.mjs";

export const runtime = "nodejs";

const handlers = createBoxHandlers(createBoxRepo(db));

export async function GET(request) {
  const access = await requireApiAccess(request, { requireEnrollment: true });
  if (!access.ok) return access.response;
  return handlers.listBoxes();
}
