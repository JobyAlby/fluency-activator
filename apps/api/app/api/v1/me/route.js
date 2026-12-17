import { isGoogleOAuthConfigured } from "../../../../lib/auth.mjs";
import { getServerAuthContext, jsonError, jsonOk } from "../../../../lib/auth-guard.mjs";

export const runtime = "nodejs";

export async function GET(request) {
  const context = await getServerAuthContext(request.headers);
  if (!context) {
    return jsonError(401, "UNAUTHORIZED", "Sign in to continue.");
  }

  return jsonOk({
    user: {
      id: context.user.id,
      name: context.user.name,
      email: context.user.email,
      role: context.user.role,
      status: context.user.status,
      emailVerified: context.user.emailVerified,
    },
    hasActiveEnrollment: context.user.role === "ADMIN" || context.hasActiveEnrollment,
    googleOAuthEnabled: isGoogleOAuthConfigured(),
  });
}
