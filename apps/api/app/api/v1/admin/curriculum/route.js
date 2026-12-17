import { z } from "zod";
import { requireApiAccess, jsonError, jsonOk } from "../../../../../lib/auth-guard.mjs";
import { recordAuditLog } from "../../../../../lib/audit.mjs";
import {
  curriculumPatchSchema,
  validateBoxConfiguration,
} from "../../../../../lib/curriculum-engine.mjs";
import { db } from "../../../../../lib/db.mjs";

export const runtime = "nodejs";

const createSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("boxGroup"),
    slug: z.string().trim().min(1).max(64).regex(/^[a-z0-9-]+$/i),
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).optional().nullable(),
    sortOrder: z.coerce.number().int().min(0).default(0),
  }),
  z.object({
    kind: z.literal("fluencyBox"),
    boxGroupId: z.string().trim().min(1),
    code: z.string().trim().min(1).max(64).regex(/^[a-z0-9-]+$/i),
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).optional().nullable(),
    auxiliaries: z.array(z.string().trim().min(1).max(64)).default([]),
    sortOrder: z.coerce.number().int().min(0).default(0),
  }),
  z.object({
    kind: z.literal("subject"),
    code: z.string().trim().min(1).max(64).regex(/^[a-z0-9_-]+$/i),
    label: z.string().trim().min(1).max(80),
    malayalamLabel: z.string().trim().min(1).max(120),
  }),
  z.object({
    kind: z.literal("verb"),
    baseForm: z.string().trim().min(1).max(64),
    malayalamMeaning: z.string().trim().min(1).max(120),
  }),
  z.object({
    kind: z.literal("combination"),
    fluencyBoxId: z.string().trim().min(1),
    level: z.coerce.number().int().min(1).max(6).default(1),
    subjectId: z.string().trim().min(1).optional().nullable(),
    verbId: z.string().trim().min(1).optional().nullable(),
    title: z.string().trim().min(1).max(160),
  }),
]);

export async function GET(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  const [boxGroups, fluencyBoxes, subjects, verbs, combinations] = await Promise.all([
    db.boxGroup.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    db.fluencyBox.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: { boxGroup: { select: { id: true, slug: true, title: true } } },
    }),
    db.subject.findMany({ orderBy: { code: "asc" } }),
    db.verb.findMany({ orderBy: { baseForm: "asc" } }),
    db.boxCombination.findMany({
      orderBy: [{ level: "asc" }, { createdAt: "asc" }],
      include: {
        fluencyBox: { select: { id: true, code: true, title: true } },
        subject: { select: { id: true, code: true, label: true, malayalamLabel: true } },
        verb: { select: { id: true, baseForm: true, malayalamMeaning: true } },
      },
    }),
  ]);

  return jsonOk({ boxGroups, fluencyBoxes, subjects, verbs, combinations });
}

export async function POST(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  let body;
  try {
    body = createSchema.parse(await request.json());
  } catch (err) {
    return jsonError(400, "INVALID_INPUT", err instanceof z.ZodError ? err.issues[0]?.message || "Invalid input." : "Invalid JSON.");
  }

  try {
    let created;
    if (body.kind === "boxGroup") {
      created = await db.boxGroup.create({
        data: {
          slug: body.slug.toLowerCase(),
          title: body.title,
          description: body.description || null,
          sortOrder: body.sortOrder,
        },
      });
    } else if (body.kind === "fluencyBox") {
      created = await db.fluencyBox.create({
        data: {
          boxGroupId: body.boxGroupId,
          code: body.code.toLowerCase(),
          title: body.title,
          description: body.description || null,
          auxiliaries: body.auxiliaries,
          sortOrder: body.sortOrder,
          status: "DRAFT",
        },
      });
    } else if (body.kind === "subject") {
      created = await db.subject.create({
        data: {
          code: body.code.toLowerCase(),
          label: body.label,
          malayalamLabel: body.malayalamLabel,
        },
      });
    } else if (body.kind === "verb") {
      created = await db.verb.create({
        data: {
          baseForm: body.baseForm.toLowerCase(),
          malayalamMeaning: body.malayalamMeaning,
        },
      });
    } else {
      created = await db.boxCombination.create({
        data: {
          fluencyBoxId: body.fluencyBoxId,
          level: body.level,
          subjectId: body.subjectId || null,
          verbId: body.verbId || null,
          title: body.title,
        },
      });
    }

    await recordAuditLog({
      actorId: access.user.id,
      action: `CURRICULUM_${body.kind.toUpperCase()}_CREATED`,
      targetType: body.kind,
      targetId: created.id,
      details: body,
    });

    return jsonOk({ item: created }, 201);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return jsonError(409, "DUPLICATE_RECORD", "A curriculum item with that identifier already exists.");
    }
    return jsonError(400, "CREATE_FAILED", "Could not create curriculum item.");
  }
}

export async function PATCH(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  let body;
  try {
    const raw = curriculumPatchSchema.parse(await request.json());
    body = raw.kind === "fluencyBox" ? validateBoxConfiguration(raw) : raw;
  } catch (err) {
    const message =
      err instanceof z.ZodError
        ? err.issues[0]?.message || "Invalid metadata update."
        : err instanceof Error
          ? err.message
          : "Invalid JSON.";
    return jsonError(400, "INVALID_INPUT", message);
  }

  try {
    let updated;
    if (body.kind === "fluencyBox") {
      const { kind: _kind, id, ...fields } = body;
      updated = await db.fluencyBox.update({
        where: { id },
        data: fields,
      });
    } else {
      const { kind: _kind, id, ...fields } = body;
      updated = await db.boxCombination.update({
        where: { id },
        data: fields,
      });
    }

    await recordAuditLog({
      actorId: access.user.id,
      action: `CURRICULUM_${body.kind.toUpperCase()}_UPDATED`,
      targetType: body.kind,
      targetId: updated.id,
      details: body,
    });

    return jsonOk({ item: updated });
  } catch {
    return jsonError(404, "NOT_FOUND", "Curriculum item not found.");
  }
}
