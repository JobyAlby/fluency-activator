import { z } from "zod";
import { requireApiAccess, jsonError, jsonOk } from "../../../../../../../lib/auth-guard.mjs";
import { recordAuditLog } from "../../../../../../../lib/audit.mjs";
import { db } from "../../../../../../../lib/db.mjs";

export const runtime = "nodejs";

const enrollmentActionSchema = z.object({
  action: z.enum(["GRANT", "REVOKE"]),
  boxGroupId: z.string().trim().min(1).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export async function POST(request, context) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  const { id } = await context.params;
  let body;
  try {
    body = enrollmentActionSchema.parse(await request.json());
  } catch {
    return jsonError(400, "INVALID_INPUT", "Provide a valid enrollment action (GRANT or REVOKE).");
  }

  const student = await db.user.findUnique({ where: { id }, select: { id: true, email: true } });
  if (!student) {
    return jsonError(404, "USER_NOT_FOUND", "Student not found.");
  }

  const scopeKey = body.boxGroupId || "ALL";
  const now = new Date();

  const enrollment = await db.enrollment.upsert({
    where: { userId_scopeKey: { userId: id, scopeKey } },
    create: {
      userId: id,
      scopeKey,
      boxGroupId: body.boxGroupId || null,
      status: body.action === "GRANT" ? "ACTIVE" : "REVOKED",
      notes: body.notes || null,
      grantedById: access.user.id,
      grantedAt: now,
      revokedAt: body.action === "REVOKE" ? now : null,
    },
    update: {
      status: body.action === "GRANT" ? "ACTIVE" : "REVOKED",
      notes: body.notes ?? undefined,
      grantedById: access.user.id,
      ...(body.action === "GRANT" ? { grantedAt: now, revokedAt: null } : { revokedAt: now }),
    },
  });

  await recordAuditLog({
    actorId: access.user.id,
    action: body.action === "GRANT" ? "ENROLLMENT_GRANTED" : "ENROLLMENT_REVOKED",
    targetType: "Enrollment",
    targetId: enrollment.id,
    details: { studentId: id, scopeKey, notes: body.notes || null },
  });

  return jsonOk({ enrollment });
}
