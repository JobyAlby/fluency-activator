import { z } from "zod";
import { getOrCreateBudgetPolicy } from "../../../../../../lib/audio-budget.mjs";
import { recordAuditLog } from "../../../../../../lib/audit.mjs";
import { requireApiAccess, jsonError, jsonOk } from "../../../../../../lib/auth-guard.mjs";
import { db } from "../../../../../../lib/db.mjs";

export const runtime = "nodejs";

const budgetPatchSchema = z.object({
  paidTtsEnabled: z.boolean().optional(),
  dailyCharLimit: z.coerce.number().int().min(0).max(5_000_000).optional(),
  monthlyCharLimit: z.coerce.number().int().min(0).max(50_000_000).optional(),
  dailyCostLimitUsd: z.coerce.number().min(0).max(10_000).optional(),
  monthlyCostLimitUsd: z.coerce.number().min(0).max(100_000).optional(),
  maxConcurrentJobs: z.coerce.number().int().min(1).max(5).optional(),
  maxRetries: z.coerce.number().int().min(0).max(5).optional(),
  defaultProvider: z.enum(["windows", "gemini"]).optional(),
  defaultVoice: z.string().trim().min(1).max(80).optional(),
});

export async function PATCH(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  let body;
  try {
    body = budgetPatchSchema.parse(await request.json());
  } catch (err) {
    return jsonError(
      400,
      "INVALID_INPUT",
      err instanceof z.ZodError ? err.issues[0]?.message || "Invalid budget policy." : "Invalid JSON.",
    );
  }

  await getOrCreateBudgetPolicy(db);
  const policy = await db.audioBudgetPolicy.update({
    where: { id: "default" },
    data: {
      ...body,
      updatedById: access.user.id,
    },
  });

  await recordAuditLog({
    actorId: access.user.id,
    action: "AUDIO_BUDGET_UPDATED",
    targetType: "AudioBudgetPolicy",
    targetId: "default",
    details: body,
  });

  return jsonOk({ policy });
}
