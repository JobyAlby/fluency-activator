import { z } from "zod";
import { requireApiAccess, jsonError, jsonOk } from "../../../../../lib/auth-guard.mjs";
import { recordAuditLog } from "../../../../../lib/audit.mjs";
import { db } from "../../../../../lib/db.mjs";

export const runtime = "nodejs";

const createExerciseSchema = z.object({
  combinationId: z.string().trim().min(1),
  code: z.string().trim().min(1).max(64).regex(/^[a-z0-9_-]+$/i),
  position: z.coerce.number().int().min(1).max(500),
  label: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(1).max(500),
  answer: z.string().trim().min(1).max(300),
  acceptedAnswers: z.array(z.string().trim().min(1).max(300)).default([]),
  recognitionAliases: z.array(z.string().trim().min(1).max(300)).default([]),
  difficulty: z.coerce.number().int().min(1).max(5).default(1),
  audioUrl: z.string().trim().max(2048).optional().nullable(),
  changeNote: z.string().trim().max(300).optional().nullable(),
});

export async function GET(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  const exercises = await db.exercise.findMany({
    orderBy: [{ combinationId: "asc" }, { position: "asc" }],
    include: {
      combination: {
        include: {
          fluencyBox: { select: { id: true, code: true, title: true } },
          subject: { select: { id: true, code: true, label: true } },
          verb: { select: { id: true, baseForm: true } },
        },
      },
      revisions: {
        orderBy: { version: "desc" },
      },
    },
  });

  return jsonOk({ exercises });
}

export async function POST(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  let body;
  try {
    body = createExerciseSchema.parse(await request.json());
  } catch (err) {
    return jsonError(400, "INVALID_INPUT", err instanceof z.ZodError ? err.issues[0]?.message || "Invalid exercise payload." : "Invalid JSON.");
  }

  try {
    const exercise = await db.$transaction(async (tx) => {
      const created = await tx.exercise.create({
        data: {
          combinationId: body.combinationId,
          code: body.code.toLowerCase(),
          position: body.position,
          status: "DRAFT",
        },
      });

      const revision = await tx.exerciseRevision.create({
        data: {
          exerciseId: created.id,
          version: 1,
          label: body.label,
          prompt: body.prompt,
          answer: body.answer,
          acceptedAnswers: body.acceptedAnswers,
          recognitionAliases: body.recognitionAliases,
          difficulty: body.difficulty,
          audioUrl: body.audioUrl || null,
          status: "DRAFT",
          changeNote: body.changeNote || "Initial draft",
          createdById: access.user.id,
        },
      });

      return tx.exercise.update({
        where: { id: created.id },
        data: { currentRevisionId: revision.id },
        include: { revisions: true },
      });
    });

    await recordAuditLog({
      actorId: access.user.id,
      action: "EXERCISE_CREATED",
      targetType: "Exercise",
      targetId: exercise.id,
      details: { code: exercise.code, combinationId: exercise.combinationId },
    });

    return jsonOk({ exercise }, 201);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return jsonError(409, "DUPLICATE_EXERCISE", "An exercise with this code already exists in this combination.");
    }
    return jsonError(400, "CREATE_FAILED", "Could not create exercise.");
  }
}
