import { buildInitialFourBoxCurriculum } from "../../../curriculum/initial-four-boxes.mjs";
import { DEFAULT_BUDGET_POLICY } from "../lib/audio-budget.mjs";
import { db } from "../lib/db.mjs";

async function main() {
  const { subjects, verbs, boxes, combinations } = buildInitialFourBoxCurriculum();
  const now = new Date();

  const boxGroup = await db.boxGroup.upsert({
    where: { slug: "core-auxiliaries" },
    create: {
      slug: "core-auxiliaries",
      title: "Core Auxiliaries (Boxes 1–4)",
      description: "Foundational auxiliary fluency boxes for Malayalam-speaking learners.",
      sortOrder: 1,
    },
    update: {},
  });

  const boxMap = new Map();
  for (const box of boxes) {
    const row = await db.fluencyBox.upsert({
      where: { code: box.code },
      create: {
        boxGroupId: boxGroup.id,
        code: box.code,
        title: box.title,
        description: box.description,
        auxiliaries: box.auxiliaries,
        fixedDimensions: box.fixedDimensions,
        shuffledDimensions: box.shuffledDimensions,
        linguisticDimensions: box.linguisticDimensions,
        metadata: { patternCount: box.patternCount },
        sortOrder: box.sortOrder,
        status: "PUBLISHED",
      },
      update: {
        title: box.title,
        description: box.description,
        auxiliaries: box.auxiliaries,
        fixedDimensions: box.fixedDimensions,
        shuffledDimensions: box.shuffledDimensions,
        linguisticDimensions: box.linguisticDimensions,
        metadata: { patternCount: box.patternCount },
        sortOrder: box.sortOrder,
        status: "PUBLISHED",
      },
    });
    boxMap.set(box.code, row);
  }

  const subjectMap = new Map();
  for (const subject of subjects) {
    const row = await db.subject.upsert({
      where: { code: subject.code },
      create: {
        code: subject.code,
        label: subject.label,
        malayalamLabel: subject.malayalamLabel,
        metadata: {
          malayalamDative: subject.malayalamDative,
          thirdPersonSingular: subject.thirdPersonSingular,
          spokenAliases: subject.spokenAliases,
        },
      },
      update: {
        label: subject.label,
        malayalamLabel: subject.malayalamLabel,
        metadata: {
          malayalamDative: subject.malayalamDative,
          thirdPersonSingular: subject.thirdPersonSingular,
          spokenAliases: subject.spokenAliases,
        },
      },
    });
    subjectMap.set(subject.code, row);
  }

  const verbMap = new Map();
  for (const verb of verbs) {
    const row = await db.verb.upsert({
      where: { baseForm: verb.baseForm },
      create: {
        baseForm: verb.baseForm,
        malayalamMeaning: verb.malayalamMeaning,
      },
      update: {
        malayalamMeaning: verb.malayalamMeaning,
      },
    });
    verbMap.set(verb.baseForm, row);
  }

  let exerciseCount = 0;

  for (const combo of combinations) {
    const box = boxMap.get(combo.boxCode);
    const subject = subjectMap.get(combo.subjectCode);
    const verb = verbByBaseOrThrow(verbMap, combo.verbBaseForm);

    const dbCombo = await db.boxCombination.upsert({
      where: {
        fluencyBoxId_level_subjectId_verbId: {
          fluencyBoxId: box.id,
          level: combo.level,
          subjectId: subject.id,
          verbId: verb.id,
        },
      },
      create: {
        fluencyBoxId: box.id,
        level: combo.level,
        subjectId: subject.id,
        verbId: verb.id,
        title: combo.title,
        isActive: true,
      },
      update: {
        title: combo.title,
        isActive: true,
      },
    });

    for (const ex of combo.exercises) {
      exerciseCount += 1;
      const existing = await db.exercise.findUnique({
        where: { combinationId_code: { combinationId: dbCombo.id, code: ex.code } },
      });

      if (!existing) {
        const created = await db.exercise.create({
          data: {
            combinationId: dbCombo.id,
            code: ex.code,
            position: ex.position,
            status: "PUBLISHED",
          },
        });
        const rev = await db.exerciseRevision.create({
          data: {
            exerciseId: created.id,
            version: 1,
            label: ex.label,
            prompt: ex.prompt,
            answer: ex.answer,
            acceptedAnswers: ex.acceptedAnswers,
            recognitionAliases: ex.recognitionAliases,
            difficulty: combo.level,
            audioUrl: ex.audioUrl,
            metadata: ex.metadata,
            status: "PUBLISHED",
            changeNote: "Seeded from initial four-box curriculum",
            publishedAt: now,
          },
        });
        await db.exercise.update({
          where: { id: created.id },
          data: { currentRevisionId: rev.id, publishedRevisionId: rev.id },
        });
      } else if (existing.publishedRevisionId) {
        await db.exerciseRevision.updateMany({
          where: { id: existing.publishedRevisionId, metadata: { equals: null } },
          data: {
            metadata: ex.metadata,
            recognitionAliases: ex.recognitionAliases,
          },
        });
      }
    }
  }

  await db.audioBudgetPolicy.upsert({
    where: { id: "default" },
    create: { ...DEFAULT_BUDGET_POLICY },
    update: {},
  });

  console.log(
    `Seeded ${boxes.length} boxes, ${subjects.length} subjects, ${verbs.length} verbs, ${combinations.length} combinations, and ${exerciseCount} exercises.`,
  );
}

function verbByBaseOrThrow(map, baseForm) {
  const found = map.get(baseForm);
  if (!found) throw new Error(`Missing verb ${baseForm}`);
  return found;
}

try {
  await main();
} catch (error) {
  console.error("Four-box seed failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
