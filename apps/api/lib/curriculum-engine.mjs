import { z } from "zod";
import { CONTENT_STATUSES } from "./curriculum-admin.mjs";

export const DIMENSION_KEYS = [
  "polarity",
  "questionForm",
  "whWords",
  "tenseAspect",
  "register",
  "subject",
  "verb",
  "auxiliary",
];

export const linguisticDimensionsSchema = z
  .object({
    polarity: z.array(z.string().trim().min(1).max(64)).optional(),
    questionForm: z.array(z.string().trim().min(1).max(64)).optional(),
    whWords: z.array(z.string().trim().min(1).max(64)).optional(),
    tenseAspect: z.string().trim().min(1).max(64).optional(),
    register: z.string().trim().min(1).max(64).optional(),
    attributes: z.record(z.string().trim().min(1).max(64), z.union([z.string(), z.number(), z.boolean()])).optional(),
  })
  .strict();

export const boxMetadataPatchSchema = z.object({
  kind: z.literal("fluencyBox"),
  id: z.string().trim().min(1),
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  auxiliaries: z.array(z.string().trim().min(1).max(64)).optional(),
  fixedDimensions: z.array(z.string().trim().min(1).max(64)).optional(),
  shuffledDimensions: z.array(z.string().trim().min(1).max(64)).optional(),
  linguisticDimensions: linguisticDimensionsSchema.optional().nullable(),
  metadata: z.record(z.string().trim().min(1).max(64), z.unknown()).optional().nullable(),
  status: z.enum(CONTENT_STATUSES).optional(),
});

export const combinationMetadataPatchSchema = z.object({
  kind: z.literal("combination"),
  id: z.string().trim().min(1),
  title: z.string().trim().min(1).max(160).optional(),
  isActive: z.boolean().optional(),
  metadata: z.record(z.string().trim().min(1).max(64), z.unknown()).optional().nullable(),
});

export const curriculumPatchSchema = z.discriminatedUnion("kind", [
  boxMetadataPatchSchema,
  combinationMetadataPatchSchema,
]);

export function validateBoxConfiguration(input) {
  const parsed = boxMetadataPatchSchema.parse(input);

  const fixed = new Set((parsed.fixedDimensions ?? []).map((item) => item.toLowerCase()));
  const shuffled = new Set((parsed.shuffledDimensions ?? []).map((item) => item.toLowerCase()));

  for (const dim of fixed) {
    if (shuffled.has(dim)) {
      throw new Error(`Dimension "${dim}" cannot appear in both fixedDimensions and shuffledDimensions.`);
    }
  }

  if (parsed.auxiliaries) {
    const uniqueAux = new Set(parsed.auxiliaries.map((a) => a.toLowerCase()));
    if (uniqueAux.size !== parsed.auxiliaries.length) {
      throw new Error("Auxiliaries must not contain duplicate entries.");
    }
  }

  return parsed;
}

export async function loadPublishedPatternsForCombination(
  prisma,
  { boxCode, level = 1, subjectCode = null, verbBaseForm = null },
) {
  const combination = await prisma.boxCombination.findFirst({
    where: {
      level,
      isActive: true,
      fluencyBox: { code: boxCode.toLowerCase() },
      ...(subjectCode ? { subject: { code: subjectCode.toLowerCase() } } : {}),
      ...(verbBaseForm ? { verb: { baseForm: verbBaseForm.toLowerCase() } } : {}),
    },
    include: {
      exercises: {
        where: { status: "PUBLISHED", publishedRevisionId: { not: null } },
        orderBy: { position: "asc" },
        include: {
          revisions: {
            where: { status: "PUBLISHED" },
            orderBy: { version: "desc" },
            take: 1,
            include: {
              audioLinks: {
                where: { isActive: true, role: "PRIMARY" },
                include: { audioAsset: { select: { url: true } } },
              },
            },
          },
        },
      },
    },
  });

  if (!combination) return [];

  return combination.exercises
    .map((exercise) => {
      const rev = exercise.revisions[0];
      if (!rev) return null;
      const linkedUrl = rev.audioLinks[0]?.audioAsset?.url ?? null;
      return {
        id: exercise.code,
        position: exercise.position,
        label: rev.label,
        prompt: rev.prompt,
        answer: rev.answer,
        acceptedAnswers: rev.acceptedAnswers,
        recognitionAliases: rev.recognitionAliases,
        difficulty: rev.difficulty,
        audioUrl: linkedUrl || rev.audioUrl || "",
      };
    })
    .filter(Boolean);
}
