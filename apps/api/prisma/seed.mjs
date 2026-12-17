import { readFile } from "node:fs/promises";
import { DEFAULT_BUDGET_POLICY } from "../lib/audio-budget.mjs";
import { db } from "../lib/db.mjs";
import { isPatternId, MAX_ANSWER_LENGTH, PATTERN_COUNT, WILL_LEVEL_ONE } from "../lib/curriculum.mjs";
import { isAudioKey } from "../lib/storage.mjs";

const nonEmpty = (value, max) => typeof value === "string" && Boolean(value.trim()) && value.length <= max;

function isAudioUrl(value) {
  if (!nonEmpty(value, 2048)) return false;
  if (/^\/audio\/[\w.-]+\.mp3$/i.test(value)) return true;
  if (value.startsWith("/api/audio/")) return isAudioKey(value.slice("/api/audio/".length));
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.hash;
  } catch {
    return false;
  }
}

function buildPatterns(input) {
  if (!Array.isArray(input) || input.length !== PATTERN_COUNT) throw new Error("Supply exactly four approved patterns.");

  const ids = new Set();
  return input.map((item, index) => {
    const { id, label, prompt, answer, acceptedAnswers, audioUrl } = item ?? {};
    if (!isPatternId(id) || ids.has(id) || !nonEmpty(label, 100) || !nonEmpty(prompt, 300) ||
        !nonEmpty(answer, MAX_ANSWER_LENGTH) || !Array.isArray(acceptedAnswers) ||
        !acceptedAnswers.every((value) => nonEmpty(value, MAX_ANSWER_LENGTH)) || !isAudioUrl(audioUrl)) {
      throw new Error(`Invalid approved pattern at position ${index + 1}.`);
    }

    ids.add(id);
    return { ...WILL_LEVEL_ONE, id, position: index + 1, label, prompt, answer, acceptedAnswers, audioUrl };
  });
}

async function syncNormalizedCurriculum(tx, patterns) {
  const boxGroup = await tx.boxGroup.upsert({
    where: { slug: "core-auxiliaries" },
    create: {
      slug: "core-auxiliaries",
      title: "Core Auxiliaries (Boxes 1–4)",
      description: "Foundational auxiliary fluency boxes for Malayalam-speaking learners.",
      sortOrder: 1,
    },
    update: {},
  });

  const fluencyBox = await tx.fluencyBox.upsert({
    where: { code: "will" },
    create: {
      boxGroupId: boxGroup.id,
      code: "will",
      title: "WILL Box",
      description: "Future intention and prediction patterns using will.",
      auxiliaries: ["will"],
      fixedDimensions: ["auxiliary", "subject", "verb"],
      shuffledDimensions: ["polarity", "questionForm", "whWords"],
      linguisticDimensions: {
        polarity: ["affirmative", "negative"],
        questionForm: ["yes_no", "wh_when"],
        whWords: ["when"],
        tenseAspect: "future_simple",
      },
      sortOrder: 1,
      status: "PUBLISHED",
    },
    update: {},
  });

  const subject = await tx.subject.upsert({
    where: { code: "he" },
    create: { code: "he", label: "He", malayalamLabel: "അവൻ" },
    update: {},
  });

  const verb = await tx.verb.upsert({
    where: { baseForm: "come" },
    create: { baseForm: "come", malayalamMeaning: "വരുക" },
    update: {},
  });

  const combination = await tx.boxCombination.upsert({
    where: {
      fluencyBoxId_level_subjectId_verbId: {
        fluencyBoxId: fluencyBox.id,
        level: 1,
        subjectId: subject.id,
        verbId: verb.id,
      },
    },
    create: {
      fluencyBoxId: fluencyBox.id,
      level: 1,
      subjectId: subject.id,
      verbId: verb.id,
      title: "WILL Level 1 — HE + COME",
      isActive: true,
    },
    update: {},
  });

  const now = new Date();
  for (const item of patterns) {
    const existing = await tx.exercise.findUnique({
      where: { combinationId_code: { combinationId: combination.id, code: item.id } },
    });

    if (!existing) {
      const createdExercise = await tx.exercise.create({
        data: {
          combinationId: combination.id,
          code: item.id,
          position: item.position,
          status: "PUBLISHED",
        },
      });
      const rev = await tx.exerciseRevision.create({
        data: {
          exerciseId: createdExercise.id,
          version: 1,
          label: item.label,
          prompt: item.prompt,
          answer: item.answer,
          acceptedAnswers: item.acceptedAnswers,
          recognitionAliases: [],
          difficulty: 1,
          audioUrl: item.audioUrl,
          status: "PUBLISHED",
          changeNote: "Seeded from approved WILL Level 1 curriculum",
          publishedAt: now,
        },
      });
      await tx.exercise.update({
        where: { id: createdExercise.id },
        data: { currentRevisionId: rev.id, publishedRevisionId: rev.id },
      });
    }
  }

  await tx.audioBudgetPolicy.upsert({
    where: { id: "default" },
    create: { ...DEFAULT_BUDGET_POLICY },
    update: {},
  });
}

try {
  const file = process.argv[2];
  if (!file) throw new Error("Pass the approved curriculum JSON path after --.");
  const patterns = buildPatterns(JSON.parse(await readFile(file, "utf8")));
  await db.$transaction(async (tx) => {
    await tx.pattern.deleteMany({ where: WILL_LEVEL_ONE });
    await tx.pattern.createMany({ data: patterns });
    await syncNormalizedCurriculum(tx, patterns);
  }, { isolationLevel: "Serializable" });
  console.log("Loaded all four approved WILL Level 1 patterns and synced normalized curriculum.");
} catch (error) {
  console.error(error instanceof Error && !("clientVersion" in error) ? error.message : "The database rejected the curriculum import.");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
