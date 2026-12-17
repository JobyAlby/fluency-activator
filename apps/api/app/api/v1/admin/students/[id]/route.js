import { z } from "zod";
import { requireApiAccess, jsonError, jsonOk } from "../../../../../../lib/auth-guard.mjs";
import { recordAuditLog } from "../../../../../../lib/audit.mjs";
import { db } from "../../../../../../lib/db.mjs";

export const runtime = "nodejs";

const updateUserSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  role: z.enum(["STUDENT", "ADMIN"]).optional(),
});

export async function PATCH(request, context) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  const { id } = await context.params;
  let body;
  try {
    body = updateUserSchema.parse(await request.json());
  } catch {
    return jsonError(400, "INVALID_INPUT", "Provide a valid status or role update.");
  }

  if (!body.status && !body.role) {
    return jsonError(400, "INVALID_INPUT", "No update fields were provided.");
  }

  if (id === access.user.id && body.status === "SUSPENDED") {
    return jsonError(400, "CANNOT_SUSPEND_SELF", "You cannot suspend your own administrator account.");
  }

  const existing = await db.user.findUnique({ where: { id }, select: { id: true, role: true, status: true } });
  if (!existing) {
    return jsonError(404, "USER_NOT_FOUND", "User not found.");
  }

  const updated = await db.user.update({
    where: { id },
    data: {
      ...(body.status ? { status: body.status } : {}),
      ...(body.role ? { role: body.role } : {}),
    },
    select: { id: true, name: true, email: true, role: true, status: true },
  });

  await recordAuditLog({
    actorId: access.user.id,
    action: "USER_UPDATED",
    targetType: "User",
    targetId: id,
    details: { before: existing, after: { role: updated.role, status: updated.status } },
  });

  return jsonOk({ user: updated });
}
