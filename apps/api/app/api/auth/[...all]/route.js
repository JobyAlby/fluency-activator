import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "../../../../lib/auth.mjs";
import { createRateLimiter, enforceRateLimit, getClientIp } from "../../../../lib/rate-limit.mjs";

export const runtime = "nodejs";

const handlers = toNextJsHandler(auth);
const authLimiter = createRateLimiter({ windowMs: 60_000, max: 20 });

export const GET = handlers.GET;

export async function POST(request) {
  const limited = enforceRateLimit(authLimiter, `auth:${getClientIp(request)}`);
  if (limited) return limited;
  return handlers.POST(request);
}
