const noStoreHeaders = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

export const jsonError = (status, code, message) =>
  Response.json({ error: { code, message } }, { status, headers: noStoreHeaders });

export const jsonOk = (data, status = 200) =>
  Response.json(data, { status, headers: noStoreHeaders });

/**
 * Pure authorization evaluator for unit-testing and route guards.
 * Expects { session, user, hasActiveEnrollment } from the server session lookup.
 */
export function evaluateAccess(context, options = {}) {
  const { requireRole, requireEnrollment = false } = options;

  if (!context?.session || !context?.user) {
    return { ok: false, response: jsonError(401, "UNAUTHORIZED", "Sign in to continue.") };
  }

  if (context.user.status === "SUSPENDED") {
    return { ok: false, response: jsonError(403, "ACCOUNT_SUSPENDED", "Your account has been suspended.") };
  }

  if (requireRole && context.user.role !== requireRole) {
    return { ok: false, response: jsonError(403, "FORBIDDEN", "You do not have permission to perform this action.") };
  }

  if (requireEnrollment && context.user.role !== "ADMIN" && !context.hasActiveEnrollment) {
    return {
      ok: false,
      response: jsonError(
        403,
        "ENROLLMENT_REQUIRED",
        "Your account is registered, but course enrollment has not been granted yet.",
      ),
    };
  }

  return { ok: true, user: context.user, session: context.session };
}

export async function getServerAuthContext(requestHeaders) {
  const { auth } = await import("./auth.mjs");
  const { db } = await import("./db.mjs");

  const result = await auth.api.getSession({ headers: requestHeaders });
  if (!result?.session || !result?.user) return null;

  const activeEnrollment = await db.enrollment.findFirst({
    where: { userId: result.user.id, status: "ACTIVE" },
    select: { id: true, scopeKey: true, boxGroupId: true },
  });

  return {
    session: result.session,
    user: result.user,
    hasActiveEnrollment: Boolean(activeEnrollment),
    activeEnrollment,
  };
}

export async function requireApiAccess(request, options = {}) {
  const context = await getServerAuthContext(request.headers);
  return evaluateAccess(context, options);
}
