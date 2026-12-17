import { z } from "zod";
import { requireApiAccess, jsonError, jsonOk } from "../../../../../../lib/auth-guard.mjs";
import { db } from "../../../../../../lib/db.mjs";
import { createRateLimiter, enforceRateLimit, getClientIp } from "../../../../../../lib/rate-limit.mjs";
import {
  ANSWER_MODALITIES,
  ServiceError,
  submitSessionAnswer,
} from "../../../../../../lib/session-service.mjs";

export const runtime = "nodejs";

const answerLimiter = createRateLimiter({ windowMs: 60_000, max: 120 });

const answerSchema = z.object({
  questionToken: z.string().trim().min(8).max(128),
  answer: z.string().trim().min(1).max(200),
  modality: z.enum(ANSWER_MODALITIES).default("TYPED"),
  responseTimeMs: z.coerce.number().int().min(0).max(600_000).optional().nullable(),
});

export async function POST(request, context) {
  const access = await requireApiAccess(request, { requireEnrollment: true });
  if (!access.ok) return access.response;

  const limited = enforceRateLimit(answerLimiter, `ans:${access.user.id}:${getClientIp(request)}`);
  if (limited) return limited;

  const { sessionId } = await context.params;
  let body;
  try {
    body = answerSchema.parse(await request.json());
  } catch (err) {
    return jsonError(
      400,
      "INVALID_ANSWER",
      err instanceof z.ZodError ? err.issues[0]?.message || "Invalid answer submission." : "Invalid JSON.",
    );
  }

  try {
    const result = await submitSessionAnswer({
      db,
      userId: access.user.id,
      sessionId,
      questionToken: body.questionToken,
      answer: body.answer,
      modality: body.modality,
      responseTimeMs: body.responseTimeMs ?? null,
    });
    return jsonOk(result);
  } catch (error) {
    if (error instanceof ServiceError) {
      return jsonError(error.status, error.code, error.message);
    }
    return jsonError(503, "SERVICE_UNAVAILABLE", "Could not submit your answer right now.");
  }
}
