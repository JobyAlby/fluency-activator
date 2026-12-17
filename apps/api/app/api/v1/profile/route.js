import { z } from "zod";
import { getServerAuthContext, jsonError, jsonOk } from "../../../../lib/auth-guard.mjs";
import { db } from "../../../../lib/db.mjs";
import {
  mergeStudentPreferences,
  studentPreferencesPatchSchema,
} from "../../../../lib/profile.mjs";

export const runtime = "nodejs";

export async function GET(request) {
  const context = await getServerAuthContext(request.headers);
  if (!context) {
    return jsonError(401, "UNAUTHORIZED", "Sign in to continue.");
  }

  const user = await db.user.findUnique({
    where: { id: context.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      emailVerified: true,
      preferences: true,
    },
  });

  if (!user) {
    return jsonError(404, "USER_NOT_FOUND", "User account not found.");
  }

  return jsonOk({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified,
    },
    hasActiveEnrollment: user.role === "ADMIN" || context.hasActiveEnrollment,
    preferences: mergeStudentPreferences(user.preferences),
  });
}

export async function PATCH(request) {
  const context = await getServerAuthContext(request.headers);
  if (!context) {
    return jsonError(401, "UNAUTHORIZED", "Sign in to continue.");
  }
  if (context.user.status === "SUSPENDED") {
    return jsonError(403, "ACCOUNT_SUSPENDED", "Your account has been suspended.");
  }

  let body;
  try {
    body = studentPreferencesPatchSchema.parse(await request.json());
  } catch (err) {
    return jsonError(
      400,
      "INVALID_INPUT",
      err instanceof z.ZodError ? err.issues[0]?.message || "Invalid profile update." : "Invalid JSON.",
    );
  }

  const existing = await db.user.findUnique({
    where: { id: context.user.id },
    select: { preferences: true },
  });
  if (!existing) {
    return jsonError(404, "USER_NOT_FOUND", "User account not found.");
  }

  const { name, ...prefPatch } = body;
  const nextPreferences = mergeStudentPreferences(existing.preferences, prefPatch);

  const updated = await db.user.update({
    where: { id: context.user.id },
    data: {
      ...(name ? { name } : {}),
      preferences: nextPreferences,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      emailVerified: true,
      preferences: true,
    },
  });

  return jsonOk({
    user: {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      status: updated.status,
      emailVerified: updated.emailVerified,
    },
    preferences: mergeStudentPreferences(updated.preferences),
  });
}

export async function DELETE(request) {
  const context = await getServerAuthContext(request.headers);
  if (!context) {
    return jsonError(401, "UNAUTHORIZED", "Sign in to continue.");
  }
  if (context.user.role === "ADMIN") {
    return jsonError(403, "FORBIDDEN", "Administrator accounts must be managed through an admin console.");
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_INPUT", "Confirm deletion by sending { confirmDelete: true }.");
  }

  if (body?.confirmDelete !== true) {
    return jsonError(400, "CONFIRMATION_REQUIRED", "Set confirmDelete to true to delete your account.");
  }

  await db.user.delete({ where: { id: context.user.id } });
  return jsonOk({ deleted: true });
}
