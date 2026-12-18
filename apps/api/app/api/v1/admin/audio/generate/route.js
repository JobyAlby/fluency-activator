import { AUDIO_ROLES } from "../../../../../../lib/audio-role.mjs";
import { z } from "zod";
import { enqueueAudioGeneration, getSharedBoss } from "../../../../../../lib/audio-queue.mjs";
import { recordAuditLog } from "../../../../../../lib/audit.mjs";
import { requireApiAccess, jsonError, jsonOk } from "../../../../../../lib/auth-guard.mjs";
import { db } from "../../../../../../lib/db.mjs";

export const runtime = "nodejs";

const generateSchema = z.object({
  exerciseRevisionIds: z.array(z.string().trim().min(1)).min(1).max(200),
  role: z.enum(AUDIO_ROLES).default("PRIMARY"),
  provider: z.enum(["windows", "gemini"]).optional(),
  voice: z.string().trim().min(1).max(80).optional(),
  speakingStyle: z.string().trim().max(300).optional(),
  speakingRate: z.coerce.number().min(0.5).max(2.0).optional().nullable(),
  forceRegenerate: z.boolean().optional().default(false),
});

export async function POST(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  let body;
  try {
    body = generateSchema.parse(await request.json());
  } catch (err) {
    return jsonError(
      400,
      "INVALID_INPUT",
      err instanceof z.ZodError ? err.issues[0]?.message || "Invalid generation request." : "Invalid JSON.",
    );
  }

  let boss;
  try {
    boss = await getSharedBoss();
  } catch {
    return jsonError(503, "QUEUE_UNAVAILABLE", "The background audio queue is currently unavailable.");
  }

  const queued = [];
  const reused = [];
  const errors = [];

  for (const exerciseRevisionId of body.exerciseRevisionIds) {
    try {
      const result = await enqueueAudioGeneration({
        db,
        boss,
        exerciseRevisionId,
        provider: body.provider,
        role: body.role,
        voice: body.voice,
        speakingStyle: body.speakingStyle,
        speakingRate: body.speakingRate ?? null,
        forceRegenerate: body.forceRegenerate,
        requestedById: access.user.id,
      });
      if (result.status === "reused") {
        reused.push({ exerciseRevisionId, jobId: result.job.id, assetId: result.asset.id });
      } else {
        queued.push({ exerciseRevisionId, jobId: result.job.id });
      }
    } catch (error) {
      errors.push({
        exerciseRevisionId,
        code: error?.code || "ENQUEUE_FAILED",
        message: error instanceof Error ? error.message : "Could not enqueue audio job.",
      });
    }
  }

  await recordAuditLog({
    actorId: access.user.id,
    action: "AUDIO_GENERATION_REQUESTED",
    targetType: "AudioGenerationJob",
    targetId: queued[0]?.jobId || reused[0]?.jobId || "batch",
    details: {
      requestedCount: body.exerciseRevisionIds.length,
      queuedCount: queued.length,
      reusedCount: reused.length,
      errorCount: errors.length,
      provider: body.provider || "default",
      forceRegenerate: body.forceRegenerate,
      role: body.role,
    },
  });

  if (queued.length === 0 && reused.length === 0 && errors.length > 0) {
    return jsonError(400, errors[0].code, errors[0].message);
  }

  return jsonOk({ queued, reused, errors }, 202);
}
