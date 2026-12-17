import { requireApiAccess, jsonOk } from "../../../../../lib/auth-guard.mjs";
import { db } from "../../../../../lib/db.mjs";

export const runtime = "nodejs";

export async function GET(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  const users = await db.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      role: true,
      status: true,
      createdAt: true,
      enrollments: {
        select: {
          id: true,
          scopeKey: true,
          boxGroupId: true,
          status: true,
          notes: true,
          grantedAt: true,
          revokedAt: true,
        },
      },
    },
  });

  return jsonOk({ users });
}
