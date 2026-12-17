import { evaluateAnswer, selectControlledQuestions } from "../../../packages/learning/index.mjs";
import { MAX_ANSWER_LENGTH } from "./curriculum.mjs";

const MAX_BODY_BYTES = 2048;
const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const json = (data, status = 200) => Response.json(data, { status, headers });
const error = (status, code, message) => json({ error: { code, message } }, status);

const LEVEL_LABELS = Object.freeze({
  1: "Level 1 · Easy",
  2: "Level 2 · Easy Plus",
  3: "Level 3 · Intermediate",
});

const isValidBoxCode = (value) => typeof value === "string" && /^[a-z0-9-]{1,64}$/i.test(value);
const isValidExerciseCode = (value) => typeof value === "string" && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(value);

function parseLevel(raw) {
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num < 1 || num > 3) return null;
  return num;
}

async function readBoxGradeRequest(request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return error(415, "UNSUPPORTED_MEDIA_TYPE", "Send the answer as JSON.");
  }

  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) {
    return error(413, "PAYLOAD_TOO_LARGE", "The answer request is too large.");
  }
  if (!request.body) {
    return error(400, "INVALID_ANSWER", "Provide a question ID and a non-empty answer.");
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let body = "";

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => {});
        return error(413, "PAYLOAD_TOO_LARGE", "The answer request is too large.");
      }
      body += decoder.decode(value, { stream: true });
    }

    const input = JSON.parse(body + decoder.decode());
    if (
      !isValidExerciseCode(input?.id) ||
      typeof input.answer !== "string" ||
      !input.answer.trim() ||
      input.answer.length > MAX_ANSWER_LENGTH
    ) {
      return error(400, "INVALID_ANSWER", "Provide a question ID and a non-empty answer.");
    }

    const inputMode = input.inputMode === "spoken" ? "spoken" : "typed";
    return { id: input.id, answer: input.answer, inputMode };
  } catch {
    return error(400, "INVALID_ANSWER", "Provide a question ID and a non-empty answer.");
  } finally {
    reader.releaseLock();
  }
}

export function createBoxRepo(prisma) {
  return {
    async listPublishedBoxes() {
      const boxes = await prisma.fluencyBox.findMany({
        where: { status: "PUBLISHED" },
        orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
        include: {
          combinations: {
            where: { level: 1, isActive: true },
            include: {
              _count: { select: { exercises: { where: { status: "PUBLISHED" } } } },
            },
          },
        },
      });

      return boxes.map((box) => {
        const metaCount =
          box.metadata && typeof box.metadata === "object" && "patternCount" in box.metadata
            ? Number(box.metadata.patternCount)
            : null;
        const level1Count = box.combinations[0]?._count?.exercises ?? 0;
        return {
          code: box.code,
          title: box.title,
          description: box.description,
          auxiliaries: box.auxiliaries,
          patternCount: metaCount || level1Count || 4,
          levels: [1, 2, 3],
        };
      });
    },

    async getPublishedBoxExercises(boxCode, maxLevel) {
      const box = await prisma.fluencyBox.findFirst({
        where: { code: boxCode.toLowerCase(), status: "PUBLISHED" },
        select: { id: true, code: true, title: true, auxiliaries: true },
      });
      if (!box) return null;

      const exercises = await prisma.exercise.findMany({
        where: {
          status: "PUBLISHED",
          publishedRevisionId: { not: null },
          combination: {
            fluencyBoxId: box.id,
            isActive: true,
            level: { lte: maxLevel },
          },
        },
        orderBy: [{ combination: { level: "asc" } }, { position: "asc" }],
        include: {
          combination: {
            select: {
              level: true,
              subject: { select: { code: true } },
              verb: { select: { baseForm: true } },
            },
          },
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
      });

      const items = exercises
        .map((ex) => {
          const rev = ex.revisions[0];
          if (!rev) return null;
          const linkedUrl = rev.audioLinks[0]?.audioAsset?.url ?? null;
          const meta =
            rev.metadata && typeof rev.metadata === "object"
              ? rev.metadata
              : {
                  box: box.code,
                  auxiliary: box.auxiliaries[0] || box.code,
                  subject: ex.combination.subject?.code || "",
                  verb: ex.combination.verb?.baseForm || "",
                  sentenceType: ex.code,
                  minLevel: ex.combination.level,
                  tier: ex.combination.level,
                };

          return {
            id: ex.code,
            position: ex.position,
            level: ex.combination.level,
            minLevel: meta.minLevel ?? ex.combination.level,
            tier: meta.tier ?? ex.combination.level,
            label: rev.label,
            prompt: rev.prompt,
            answer: rev.answer,
            acceptedAnswers: rev.acceptedAnswers,
            recognitionAliases: rev.recognitionAliases,
            audioUrl: linkedUrl || rev.audioUrl || "",
            published: true,
            metadata: meta,
          };
        })
        .filter(Boolean);

      return { box, items };
    },
  };
}

export function createBoxHandlers(repo) {
  return {
    async listBoxes() {
      try {
        const boxes = await repo.listPublishedBoxes();
        return json({ boxes });
      } catch {
        return error(503, "SERVICE_UNAVAILABLE", "Could not load Fluency Boxes right now.");
      }
    },

    async lesson(rawBoxCode, rawLevel) {
      if (!isValidBoxCode(rawBoxCode)) return error(404, "BOX_NOT_FOUND", "Fluency Box not found.");
      const level = parseLevel(rawLevel);
      if (!level) return error(400, "INVALID_LEVEL", "Level must be 1, 2, or 3.");

      try {
        const result = await repo.getPublishedBoxExercises(rawBoxCode, level);
        if (!result) return error(404, "BOX_NOT_FOUND", "Fluency Box not found.");

        const atLevel = result.items.filter((item) => item.level === level);
        const examples = (atLevel.length > 0 ? atLevel : result.items).slice(0, 8);
        if (examples.length === 0) {
          return error(503, "CURRICULUM_UNAVAILABLE", "Published exercises for this level are not available yet.");
        }

        const subjectContext =
          level === 1 ? examples.find((e) => e.metadata?.subjectContext)?.metadata?.subjectContext || "HE" : null;

        return json({
          box: result.box,
          level,
          levelLabel: LEVEL_LABELS[level],
          subjectContext,
          patterns: examples.map(({ id, label, prompt, answer, audioUrl }) => ({
            id,
            label,
            prompt,
            answer,
            audioUrl,
          })),
        });
      } catch {
        return error(503, "SERVICE_UNAVAILABLE", "Could not load this lesson.");
      }
    },

    async practice(rawBoxCode, rawLevel) {
      if (!isValidBoxCode(rawBoxCode)) return error(404, "BOX_NOT_FOUND", "Fluency Box not found.");
      const level = parseLevel(rawLevel);
      if (!level) return error(400, "INVALID_LEVEL", "Level must be 1, 2, or 3.");

      try {
        const result = await repo.getPublishedBoxExercises(rawBoxCode, level);
        if (!result) return error(404, "BOX_NOT_FOUND", "Fluency Box not found.");
        if (result.items.length === 0) {
          return error(503, "CURRICULUM_UNAVAILABLE", "Published exercises for this level are not available yet.");
        }

        const count = level === 1 ? Math.max(4, result.items.length * 2) : 10;
        const selected = selectControlledQuestions(result.items, { level, count });
        const subjectContext =
          level === 1 ? result.items.find((e) => e.metadata?.subjectContext)?.metadata?.subjectContext || "HE" : null;

        return json({
          box: result.box,
          level,
          levelLabel: LEVEL_LABELS[level],
          subjectContext,
          questions: selected.map(({ id, prompt, label }) => ({ id, prompt, label })),
        });
      } catch {
        return error(503, "SERVICE_UNAVAILABLE", "Could not load practice questions.");
      }
    },

    async grade(request, rawBoxCode, rawLevel) {
      if (!isValidBoxCode(rawBoxCode)) return error(404, "BOX_NOT_FOUND", "Fluency Box not found.");
      const level = parseLevel(rawLevel);
      if (!level) return error(400, "INVALID_LEVEL", "Level must be 1, 2, or 3.");

      const input = await readBoxGradeRequest(request);
      if (input instanceof Response) return input;

      try {
        const result = await repo.getPublishedBoxExercises(rawBoxCode, level);
        if (!result) return error(404, "BOX_NOT_FOUND", "Fluency Box not found.");

        const target = result.items.find((item) => item.id === input.id);
        if (!target) {
          return error(404, "QUESTION_NOT_FOUND", "This question is unavailable.");
        }

        const evaluation = evaluateAnswer(input.answer, target.answer, target.acceptedAnswers, {
          inputMode: input.inputMode,
          recognitionAliases: target.recognitionAliases,
          metadata: target.metadata,
        });

        return json({
          ...evaluation,
          expected: target.answer,
          audioUrl: target.audioUrl,
        });
      } catch {
        return error(503, "SERVICE_UNAVAILABLE", "The grading service is temporarily unavailable.");
      }
    },
  };
}
