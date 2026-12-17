import { z } from "zod";
import { requireApiAccess, jsonError, jsonOk } from "../../../../lib/auth-guard.mjs";
import { db } from "../../../../lib/db.mjs";
import { createRateLimiter, enforceRateLimit, getClientIp } from "../../../../lib/rate-limit.mjs";
import {
  createPracticeSession,
  ServiceError,
  SESSION_MODES,
} from "../../../../lib/session-service.mjs";

export const runtime = "nodejs";

const sessionLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });

const createSessionSchema = z.object({
  mode: z.enum(SESSION_MODES),
  boxCode: z.string().trim().max(64).optional().nullable(),
  level: z.coerce.number().int().min(1).max(6),
  timeLimitSeconds: z.coerce.number().int().min(20).max(180).optional().nullable(),
});

export async function POST(request) {
  const access = await requireApiAccess(request, { requireEnrollment: true });
  if (!access.ok) return access.response;

  const limited = enforceRateLimit(sessionLimiter, `sess:${access.user.id}:${getClientIp(request)}`);
  if (limited) return limited;

  let body;
  try {
    body = createSessionSchema.parse(await request.json());
  } catch (err) {
    return jsonError(
      400,
      "INVALID_INPUT",
      err instanceof z.ZodError ? err.issues[0]?.message || "Invalid session parameters." : "Invalid JSON.",
    );
  }

  try {
    const result = await createPracticeSession({
      db,
      userId: access.user.id,
      userRole: access.user.role,
      mode: body.mode,
      boxCode: body.boxCode,
      level: body.level,
      timeLimitSeconds: body.timeLimitSeconds ?? null,
    });
    return jsonOk(result, 201);
  } catch (error) {
    if (error instanceof ServiceError) {
      return jsonError(error.status, error.code, error.message);
    }
    return jsonError(503, "SERVICE_UNAVAILABLE", "Could not start the session right now.");
  }
}
