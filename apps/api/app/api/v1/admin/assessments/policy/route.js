import { z } from "zod";
import { recordAuditLog } from "../../../../../../lib/audit.mjs";
import { requireApiAccess, jsonError, jsonOk } from "../../../../../../lib/auth-guard.mjs";
import { db } from "../../../../../../lib/db.mjs";
import { getOrCreateMasteryPolicy } from "../../../../../../lib/session-service.mjs";

export const runtime = "nodejs";

const policyPatchSchema = z.object({
  level1Questions: z.coerce.number().int().min(4).max(30).optional(),
  level2Questions: z.coerce.number().int().min(4).max(30).optional(),
  level3Questions: z.coerce.number().int().min(4).max(30).optional(),
  combinedQuestions: z.coerce.number().int().min(8).max(30).optional(),
  overallAccuracyMin: z.coerce.number().min(0.5).max(1.0).optional(),
  combinationAccuracyMin: z.coerce.number().min(0.5).max(1.0).optional(),
  boxAccuracyMin: z.coerce.number().min(0.5).max(1.0).optional(),
  requiredPassedAssessments: z.coerce.number().int().min(1).max(10).optional(),
  minCategorySamples: z.coerce.number().int().min(2).max(20).optional(),
  rollingEvidenceWindow: z.coerce.number().int().min(1).max(12).optional(),
  requireSpokenForUnlock: z.boolean().optional(),
  rapidFireDefaultSeconds: z.coerce.number().int().min(20).max(180).optional(),
});

export async function PATCH(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  let body;
  try {
    body = policyPatchSchema.parse(await request.json());
  } catch (err) {
    return jsonError(
      400,
      "INVALID_INPUT",
      err instanceof z.ZodError ? err.issues[0]?.message || "Invalid assessment policy." : "Invalid JSON.",
    );
  }

  await getOrCreateMasteryPolicy(db);
  const policy = await db.masteryPolicy.update({
    where: { id: "default" },
    data: {
      ...body,
      updatedById: access.user.id,
    },
  });

  await recordAuditLog({
    actorId: access.user.id,
    action: "MASTERY_POLICY_UPDATED",
    targetType: "MasteryPolicy",
    targetId: "default",
    details: body,
  });

  return jsonOk({ policy });
}
