import { z } from "zod";
import { requireApiAccess, jsonError, jsonOk } from "../../../../../../lib/auth-guard.mjs";
import { recordAuditLog } from "../../../../../../lib/audit.mjs";
import { assertValidTransition, CONTENT_STATUSES } from "../../../../../../lib/curriculum-admin.mjs";
import { db } from "../../../../../../lib/db.mjs";

export const runtime = "nodejs";

const patchExerciseSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("NEW_REVISION"),
    label: z.string().trim().min(1).max(120),
    prompt: z.string().trim().min(1).max(500),
    answer: z.string().trim().min(1).max(300),
    acceptedAnswers: z.array(z.string().trim().min(1).max(300)).default([]),
    recognitionAliases: z.array(z.string().trim().min(1).max(300)).default([]),
    difficulty: z.coerce.number().int().min(1).max(5).default(1),
    audioUrl: z.string().trim().max(2048).optional().nullable(),
    changeNote: z.string().trim().max(300).optional().nullable(),
  }),
  z.object({
    action: z.literal("TRANSITION_STATUS"),
    revisionId: z.string().trim().min(1).optional(),
    toStatus: z.enum(CONTENT_STATUSES),
  }),
]);

export async function GET(request, context) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  const { id } = await context.params;
  const exercise = await db.exercise.findUnique({
    where: { id },
    include: {
      combination: {
        include: {
          fluencyBox: true,
          subject: true,
          verb: true,
        },
      },
      revisions: { orderBy: { version: "desc" } },
    },
  });

  if (!exercise) {
    return jsonError(404, "EXERCISE_NOT_FOUND", "Exercise not found.");
  }

  return jsonOk({ exercise });
}

export async function PATCH(request, context) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  const { id } = await context.params;
  let body;
  try {
    body = patchExerciseSchema.parse(await request.json());
  } catch (err) {
    return jsonError(400, "INVALID_INPUT", err instanceof z.ZodError ? err.issues[0]?.message || "Invalid update payload." : "Invalid JSON.");
  }

  const exercise = await db.exercise.findUnique({
    where: { id },
    include: { revisions: { orderBy: { version: "desc" } } },
  });

  if (!exercise) {
    return jsonError(404, "EXERCISE_NOT_FOUND", "Exercise not found.");
  }

  if (body.action === "NEW_REVISION") {
    const nextVersion = (exercise.revisions[0]?.version ?? 0) + 1;

    const updated = await db.$transaction(async (tx) => {
      const revision = await tx.exerciseRevision.create({
        data: {
          exerciseId: id,
          version: nextVersion,
          label: body.label,
          prompt: body.prompt,
          answer: body.answer,
          acceptedAnswers: body.acceptedAnswers,
          recognitionAliases: body.recognitionAliases,
          difficulty: body.difficulty,
          audioUrl: body.audioUrl || null,
          status: "DRAFT",
          changeNote: body.changeNote || `Revision v${nextVersion}`,
          createdById: access.user.id,
        },
      });

      return tx.exercise.update({
        where: { id },
        data: {
          currentRevisionId: revision.id,
          ...(exercise.publishedRevisionId ? {} : { status: "DRAFT" }),
        },
        include: { revisions: { orderBy: { version: "desc" } } },
      });
    });

    await recordAuditLog({
      actorId: access.user.id,
      action: "EXERCISE_REVISION_CREATED",
      targetType: "Exercise",
      targetId: id,
      details: { version: nextVersion, changeNote: body.changeNote || null },
    });

    return jsonOk({ exercise: updated });
  }

  const targetRevision =
    exercise.revisions.find((rev) => rev.id === (body.revisionId || exercise.currentRevisionId)) ||
    exercise.revisions[0];

  if (!targetRevision) {
    return jsonError(404, "REVISION_NOT_FOUND", "No revision found to transition.");
  }

  try {
    assertValidTransition(targetRevision.status, body.toStatus);
  } catch (err) {
    return jsonError(400, "INVALID_TRANSITION", err.message);
  }

  const now = new Date();
  const updated = await db.$transaction(async (tx) => {
    await tx.exerciseRevision.update({
      where: { id: targetRevision.id },
      data: {
        status: body.toStatus,
        ...(body.toStatus === "APPROVED" ? { approvedById: access.user.id } : {}),
        ...(body.toStatus === "PUBLISHED" ? { publishedAt: now } : {}),
      },
    });

    return tx.exercise.update({
      where: { id },
      data: {
        status: body.toStatus,
        ...(body.toStatus === "PUBLISHED" ? { publishedRevisionId: targetRevision.id } : {}),
      },
      include: { revisions: { orderBy: { version: "desc" } } },
    });
  });

  await recordAuditLog({
    actorId: access.user.id,
    action: "EXERCISE_STATUS_CHANGED",
    targetType: "ExerciseRevision",
    targetId: targetRevision.id,
    details: { exerciseId: id, from: targetRevision.status, to: body.toStatus, version: targetRevision.version },
  });

  return jsonOk({ exercise: updated });
}
