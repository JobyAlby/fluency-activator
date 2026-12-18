import { randomBytes } from "node:crypto";
import {
  DEFAULT_MASTERY_POLICY,
  INITIAL_BOX_CODES,
  LEVEL_MAX_TIER,
  buildWordTiles,
  computeProgressionUnlocks,
  evaluateAnswer,
  evaluateFormalAssessmentAttempt,
  evaluateLevelMastery,
  evaluateListenAndRepeat,
  levelScopeKey,
  selectControlledQuestions,
} from "../../../packages/learning/index.mjs";

export const SESSION_MODES = Object.freeze([
  "SEE_AND_SPEAK",
  "LISTEN_AND_REPEAT",
  "RAPID_FIRE",
  "RANDOM_PRACTICE",
  "WORD_TILES",
  "FORMAL_ASSESSMENT",
  "MIXED_BOX_CHALLENGE",
]);

export const ANSWER_MODALITIES = Object.freeze(["SPOKEN", "TYPED", "WORD_TILES"]);

export class ServiceError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function getOrCreateMasteryPolicy(prisma) {
  return prisma.masteryPolicy.upsert({
    where: { id: "default" },
    create: { ...DEFAULT_MASTERY_POLICY },
    update: {},
  });
}

export function buildWeaknessWeights(statsRows = []) {
  const weights = {};
  for (const row of statsRows) {
    if (!row?.exerciseId || !row.attempts) continue;
    const incorrect = Math.max(0, row.attempts - (row.correctCount || 0));
    const accuracy = (row.correctCount || 0) / row.attempts;
    const errorBonus = incorrect * 0.5 + (accuracy < 0.75 ? 1.5 : 0);
    if (errorBonus > 0) {
      weights[row.exerciseId] = Number(errorBonus.toFixed(2));
    }
  }
  return weights;
}

import { formatCombinedPrompt } from "./audio-role.mjs";
export { formatCombinedPrompt };

export function sanitizeQuestionForMode(item, mode, position, opaqueToken, level = 1) {
  const questionAudio = mode !== "LISTEN_AND_REPEAT" && item.questionAudioUrl
    ? { questionAudioUrl: item.questionAudioUrl }
    : {};
  if (mode === "FORMAL_ASSESSMENT" || mode === "MIXED_BOX_CHALLENGE" || level >= 4) {
    return {
      questionToken: opaqueToken,
      position,
      prompt: item.prompt,
      ...questionAudio,
    };
  }
  if (mode === "WORD_TILES") {
    return {
      questionToken: opaqueToken,
      position,
      prompt: item.prompt,
      ...questionAudio,
      label: item.label,
      tiles: buildWordTiles(item.answer),
    };
  }
  if (mode === "LISTEN_AND_REPEAT") {
    return {
      questionToken: opaqueToken,
      position,
      prompt: item.prompt,
      label: item.label,
      targetText: item.answer,
      audioUrl: item.audioUrl || "",
    };
  }
  return {
    questionToken: opaqueToken,
    position,
    prompt: item.prompt,
    ...questionAudio,
    label: item.label,
  };
}

async function loadBoxPool(prisma, boxCode, maxLevel) {
  const box = await prisma.fluencyBox.findFirst({
    where: { code: boxCode.toLowerCase(), status: "PUBLISHED" },
    select: { id: true, code: true, title: true, auxiliaries: true },
  });
  if (!box) {
    throw new ServiceError(404, "BOX_NOT_FOUND", "Fluency Box not found.");
  }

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
            where: { isActive: true },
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
      const linkedUrl = rev.audioLinks.find((link) => link.role === "PRIMARY")?.audioAsset?.url;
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
        exerciseId: ex.id,
        exerciseRevisionId: rev.id,
        level: ex.combination.level,
        minLevel: meta.minLevel ?? ex.combination.level,
        tier: meta.tier ?? ex.combination.level,
        label: rev.label,
        prompt: rev.prompt,
        questionAudioUrl: rev.audioLinks.find((link) => link.role === "QUESTION")?.audioAsset?.url,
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
}

async function loadCombinedPool(prisma, level) {
  const maxTier = LEVEL_MAX_TIER[level] ?? 3;
  const exercises = await prisma.exercise.findMany({
    where: {
      status: "PUBLISHED",
      publishedRevisionId: { not: null },
      combination: {
        isActive: true,
        level: { lte: maxTier },
        fluencyBox: {
          status: "PUBLISHED",
          code: { in: [...INITIAL_BOX_CODES] },
        },
      },
    },
    orderBy: [{ combination: { level: "asc" } }, { position: "asc" }],
    include: {
      combination: {
        select: {
          level: true,
          fluencyBox: { select: { code: true, auxiliaries: true } },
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
            where: { isActive: true },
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
      const boxCode = ex.combination.fluencyBox.code;
      const linkedUrl = rev.audioLinks.find((link) => link.role === "PRIMARY")?.audioAsset?.url;
      const meta =
        rev.metadata && typeof rev.metadata === "object"
          ? rev.metadata
          : {
              box: boxCode,
              auxiliary: ex.combination.fluencyBox.auxiliaries[0] || boxCode,
              subject: ex.combination.subject?.code || "",
              verb: ex.combination.verb?.baseForm || "",
              sentenceType: ex.code,
              minLevel: ex.combination.level,
              tier: ex.combination.level,
            };

      return {
        id: ex.code,
        exerciseId: ex.id,
        exerciseRevisionId: rev.id,
        level: ex.combination.level,
        minLevel: meta.minLevel ?? ex.combination.level,
        tier: meta.tier ?? ex.combination.level,
        label: rev.label,
        prompt: formatCombinedPrompt(rev.prompt, meta),
        questionAudioUrl: rev.audioLinks.find((link) => link.role === (
          formatCombinedPrompt(rev.prompt, meta) === rev.prompt ? "QUESTION" : "COMBINED_QUESTION"
        ))?.audioAsset?.url,
        answer: rev.answer,
        acceptedAnswers: rev.acceptedAnswers,
        recognitionAliases: rev.recognitionAliases,
        audioUrl: linkedUrl || rev.audioUrl || "",
        published: true,
        metadata: meta,
      };
    })
    .filter(Boolean);

  return { box: null, items };
}

async function getUnlockMapForUser(prisma, userId) {
  const rows = await prisma.userLevelProgress.findMany({
    where: { userId },
  });
  const progressByScope = Object.fromEntries(rows.map((r) => [r.scopeKey, r]));
  const unlocks = computeProgressionUnlocks({ progressByScope });
  return { progressByScope, unlocks };
}

export async function createPracticeSession({
  db,
  userId,
  userRole = "STUDENT",
  mode,
  boxCode,
  level,
  timeLimitSeconds = null,
}) {
  if (!SESSION_MODES.includes(mode)) {
    throw new ServiceError(400, "INVALID_MODE", "Unsupported practice or assessment mode.");
  }
  const parsedLevel = Number(level);
  if (!Number.isSafeInteger(parsedLevel) || parsedLevel < 1 || parsedLevel > 6) {
    throw new ServiceError(400, "INVALID_LEVEL", "Level must be an integer between 1 and 6.");
  }

  const isCombined = parsedLevel >= 4;
  const rawBox = String(boxCode || "").trim().toLowerCase();
  const cleanBox = isCombined ? null : rawBox;

  if (!isCombined && (!cleanBox || cleanBox === "combined")) {
    throw new ServiceError(400, "INVALID_BOX", "Levels 1–3 require a valid Fluency Box.");
  }
  if (isCombined && rawBox && rawBox !== "combined") {
    throw new ServiceError(400, "INVALID_BOX", "Levels 4–6 run across all combined Fluency Boxes.");
  }

  const [{ unlocks }, policy, { box, items }, statsRows] = await Promise.all([
    getUnlockMapForUser(db, userId),
    getOrCreateMasteryPolicy(db),
    isCombined ? loadCombinedPool(db, parsedLevel) : loadBoxPool(db, cleanBox, parsedLevel),
    db.userExerciseStats.findMany({ where: { userId } }),
  ]);

  const scopeKey = levelScopeKey(cleanBox, parsedLevel);
  if (parsedLevel > 1 && userRole !== "ADMIN" && !unlocks[scopeKey]) {
    const lockMsg =
      parsedLevel === 4
        ? "Complete Levels 1–3 of WILL, SHOULD, NEED, and CAN to unlock Level 4."
        : `Complete Level ${parsedLevel - 1} formal assessments to unlock Level ${parsedLevel}.`;
    throw new ServiceError(403, "LEVEL_LOCKED", lockMsg);
  }

  let pool = items;
  if (mode === "LISTEN_AND_REPEAT") {
    const withAudio = items.filter((item) => Boolean(item.audioUrl));
    if (withAudio.length > 0) pool = withAudio;
  }

  if (pool.length === 0) {
    throw new ServiceError(503, "CURRICULUM_UNAVAILABLE", "No published exercises are available for this level.");
  }

  const isFormalAssessment = mode === "FORMAL_ASSESSMENT";
  const count = isFormalAssessment
    ? isCombined
      ? policy.combinedQuestions
      : parsedLevel === 1
        ? policy.level1Questions
        : parsedLevel === 2
          ? policy.level2Questions
          : policy.level3Questions
    : mode === "MIXED_BOX_CHALLENGE"
      ? 14
      : mode === "RAPID_FIRE"
        ? 12
        : parsedLevel === 1
          ? 8
          : 10;

  const weaknessWeights =
    mode === "RANDOM_PRACTICE" || mode === "MIXED_BOX_CHALLENGE"
      ? buildWeaknessWeights(statsRows)
      : {};
  const selected = selectControlledQuestions(pool, {
    level: parsedLevel,
    count,
    weaknessWeights,
  });

  const resolvedTimeLimit =
    mode === "RAPID_FIRE"
      ? Math.max(20, Math.min(180, Number(timeLimitSeconds || policy.rapidFireDefaultSeconds)))
      : null;

  const issuedData = selected.map((item, idx) => ({
    item,
    position: idx + 1,
    opaqueToken: randomBytes(18).toString("base64url"),
  }));

  const session = await db.$transaction(async (tx) => {
    const created = await tx.practiceSession.create({
      data: {
        userId,
        mode,
        boxCode: box ? box.code : null,
        level: parsedLevel,
        isFormalAssessment,
        timeLimitSeconds: resolvedTimeLimit,
        totalQuestions: issuedData.length,
        policySnapshot: isFormalAssessment ? policy : null,
        status: "IN_PROGRESS",
      },
    });

    await tx.issuedSessionQuestion.createMany({
      data: issuedData.map(({ item, position, opaqueToken }) => ({
        opaqueToken,
        sessionId: created.id,
        exerciseId: item.exerciseId,
        exerciseRevisionId: item.exerciseRevisionId,
        position,
      })),
    });

    return created;
  });

  const subjectContext =
    !isFormalAssessment && !isCombined && parsedLevel === 1
      ? selected.find((e) => e.metadata?.subjectContext)?.metadata?.subjectContext || "HE"
      : null;

  return {
    session: {
      id: session.id,
      mode: session.mode,
      boxCode: session.boxCode,
      level: session.level,
      isFormalAssessment: session.isFormalAssessment,
      timeLimitSeconds: session.timeLimitSeconds,
      totalQuestions: session.totalQuestions,
      subjectContext,
    },
    questions: issuedData.map(({ item, position, opaqueToken }) =>
      sanitizeQuestionForMode(item, mode, position, opaqueToken, parsedLevel),
    ),
  };
}

async function recomputeProgressForScope(tx, { userId, boxCode, level, policy }) {
  const scopeKey = levelScopeKey(boxCode, level);
  const recentSessions = await tx.practiceSession.findMany({
    where: {
      userId,
      boxCode,
      level,
      isFormalAssessment: true,
      status: "COMPLETED",
    },
    orderBy: { completedAt: "desc" },
    take: policy.rollingEvidenceWindow,
    include: {
      attempts: {
        include: {
          exerciseRevision: { select: { metadata: true } },
        },
      },
    },
  });

  const normalizedAssessments = recentSessions.map((s) => ({
    passed: Boolean(s.passed),
    modality: s.modality,
    accuracy: s.accuracy,
    attempts: s.attempts.map((a) => ({
      correct: a.correct,
      modality: a.modality,
      sentenceType: a.exerciseRevision?.metadata?.sentenceType || null,
      boxCode: a.exerciseRevision?.metadata?.box || boxCode,
    })),
  }));

  const mastery = evaluateLevelMastery({
    recentFormalAssessments: normalizedAssessments,
    policy,
  });

  const saved = await tx.userLevelProgress.upsert({
    where: { userId_scopeKey: { userId, scopeKey } },
    create: {
      userId,
      scopeKey,
      boxCode,
      level,
      unlocked: true,
      typedPassedCount: mastery.typedPassedCount,
      spokenPassedCount: mastery.spokenPassedCount,
      totalPassedCount: mastery.totalPassedCount,
      typedMastered: mastery.typedMastered,
      spokenMastered: mastery.spokenMastered,
      spokenMasteryPending: mastery.spokenMasteryPending,
      levelCompleted: mastery.levelCompleted,
      bestAccuracy: mastery.bestAccuracy,
      lastAssessedAt: new Date(),
    },
    update: {
      typedPassedCount: mastery.typedPassedCount,
      spokenPassedCount: mastery.spokenPassedCount,
      totalPassedCount: mastery.totalPassedCount,
      typedMastered: mastery.typedMastered,
      spokenMastered: mastery.spokenMastered,
      spokenMasteryPending: mastery.spokenMasteryPending,
      levelCompleted: mastery.levelCompleted,
      bestAccuracy: mastery.bestAccuracy,
      lastAssessedAt: new Date(),
    },
  });

  if (mastery.levelCompleted) {
    if (boxCode && level < 3) {
      const nextScope = levelScopeKey(boxCode, level + 1);
      await tx.userLevelProgress.upsert({
        where: { userId_scopeKey: { userId, scopeKey: nextScope } },
        create: { userId, scopeKey: nextScope, boxCode, level: level + 1, unlocked: true },
        update: { unlocked: true },
      });
    } else if (boxCode && level === 3) {
      const allRows = await tx.userLevelProgress.findMany({ where: { userId } });
      const byScope = Object.fromEntries(allRows.map((r) => [r.scopeKey, r]));
      const unlocks = computeProgressionUnlocks({ progressByScope: byScope });
      if (unlocks["combined:l4"]) {
        await tx.userLevelProgress.upsert({
          where: { userId_scopeKey: { userId, scopeKey: "combined:l4" } },
          create: { userId, scopeKey: "combined:l4", boxCode: null, level: 4, unlocked: true },
          update: { unlocked: true },
        });
      }
    } else if (!boxCode && level >= 4 && level < 6) {
      const nextScope = levelScopeKey(null, level + 1);
      await tx.userLevelProgress.upsert({
        where: { userId_scopeKey: { userId, scopeKey: nextScope } },
        create: { userId, scopeKey: nextScope, boxCode: null, level: level + 1, unlocked: true },
        update: { unlocked: true },
      });
    }
  }

  return saved;
}

export async function submitSessionAnswer({
  db,
  userId,
  sessionId,
  questionToken,
  answer,
  modality = "TYPED",
  responseTimeMs = null,
}) {
  if (!ANSWER_MODALITIES.includes(modality)) {
    throw new ServiceError(400, "INVALID_MODALITY", "Modality must be SPOKEN, TYPED, or WORD_TILES.");
  }
  if (typeof answer !== "string" || !answer.trim() || answer.length > 200) {
    throw new ServiceError(400, "INVALID_ANSWER", "Provide a non-empty answer up to 200 characters.");
  }

  return db.$transaction(async (tx) => {
    const session = await tx.practiceSession.findUnique({ where: { id: sessionId } });
    if (!session) {
      throw new ServiceError(404, "SESSION_NOT_FOUND", "Session not found.");
    }
    if (session.userId !== userId) {
      throw new ServiceError(403, "FORBIDDEN", "You cannot submit answers to another student's session.");
    }
    if (session.status !== "IN_PROGRESS") {
      throw new ServiceError(409, "SESSION_CLOSED", "This session has already ended.");
    }
    if (session.isFormalAssessment && modality === "WORD_TILES") {
      throw new ServiceError(400, "INVALID_MODALITY", "Word tiles are not allowed during formal assessments.");
    }

    const issued = await tx.issuedSessionQuestion.findUnique({
      where: { opaqueToken: questionToken },
      include: {
        exerciseRevision: {
          include: {
            audioLinks: {
              where: { isActive: true },
              include: { audioAsset: { select: { url: true } } },
            },
          },
        },
      },
    });

    if (!issued || issued.sessionId !== sessionId) {
      throw new ServiceError(404, "QUESTION_NOT_FOUND", "Invalid session question token.");
    }
    if (issued.answered) {
      throw new ServiceError(409, "DUPLICATE_SUBMISSION", "This question has already been answered.");
    }

    const rev = issued.exerciseRevision;
    const effectiveAudioUrl = rev.audioLinks.find((link) => link.role === "PRIMARY")?.audioAsset?.url || rev.audioUrl || "";

    let evalResult;
    let wordMatch = null;

    if (session.mode === "LISTEN_AND_REPEAT") {
      wordMatch = evaluateListenAndRepeat(answer, rev.answer);
      evalResult = {
        correct: wordMatch.matched,
        code: wordMatch.matched ? "word-match" : "word-mismatch",
        categories: wordMatch.matched ? [] : ["word-match"],
        message: wordMatch.message,
      };
    } else {
      evalResult = evaluateAnswer(answer, rev.answer, rev.acceptedAnswers, {
        inputMode: modality === "SPOKEN" ? "spoken" : "typed",
        recognitionAliases: rev.recognitionAliases,
        metadata: rev.metadata,
      });
    }

    const now = new Date();
    const expectedBox = rev.metadata?.box ? String(rev.metadata.box).toLowerCase() : session.boxCode || null;
    const answeredBox = evalResult.correct
      ? expectedBox
      : evalResult.answeredBox || null;

    await tx.issuedSessionQuestion.update({
      where: { id: issued.id },
      data: { answered: true, answeredAt: now },
    });

    await tx.sessionAttempt.create({
      data: {
        sessionId: session.id,
        issuedQuestionId: issued.id,
        userId,
        exerciseId: issued.exerciseId,
        exerciseRevisionId: issued.exerciseRevisionId,
        modality,
        submittedText: answer,
        correct: evalResult.correct,
        evaluationCode: evalResult.code,
        errorCategories: evalResult.categories || [],
        expectedBox,
        answeredBox,
        responseTimeMs: Number.isSafeInteger(responseTimeMs) && responseTimeMs >= 0 ? responseTimeMs : null,
      },
    });

    const isSpoken = modality === "SPOKEN";
    const isTyped = modality === "TYPED";
    const existingStat = await tx.userExerciseStats.findUnique({
      where: { userId_exerciseId: { userId, exerciseId: issued.exerciseId } },
    });

    await tx.userExerciseStats.upsert({
      where: { userId_exerciseId: { userId, exerciseId: issued.exerciseId } },
      create: {
        userId,
        exerciseId: issued.exerciseId,
        attempts: 1,
        correctCount: evalResult.correct ? 1 : 0,
        spokenAttempts: isSpoken ? 1 : 0,
        spokenCorrect: isSpoken && evalResult.correct ? 1 : 0,
        typedAttempts: isTyped ? 1 : 0,
        typedCorrect: isTyped && evalResult.correct ? 1 : 0,
        consecutiveCorrect: evalResult.correct ? 1 : 0,
        lastErrorCategories: evalResult.categories || [],
        lastAttemptAt: now,
      },
      update: {
        attempts: { increment: 1 },
        correctCount: { increment: evalResult.correct ? 1 : 0 },
        spokenAttempts: { increment: isSpoken ? 1 : 0 },
        spokenCorrect: { increment: isSpoken && evalResult.correct ? 1 : 0 },
        typedAttempts: { increment: isTyped ? 1 : 0 },
        typedCorrect: { increment: isTyped && evalResult.correct ? 1 : 0 },
        consecutiveCorrect: evalResult.correct ? (existingStat?.consecutiveCorrect || 0) + 1 : 0,
        lastErrorCategories: evalResult.categories || [],
        lastAttemptAt: now,
      },
    });

    const nextAnswered = session.answeredQuestions + 1;
    const nextCorrect = session.correctCount + (evalResult.correct ? 1 : 0);
    const completed = nextAnswered >= session.totalQuestions;

    let summary = null;
    if (completed) {
      if (session.isFormalAssessment) {
        const policy = await getOrCreateMasteryPolicy(tx);
        const attempts = await tx.sessionAttempt.findMany({
          where: { sessionId: session.id },
          include: { exerciseRevision: { select: { metadata: true } } },
        });
        const attemptSummary = evaluateFormalAssessmentAttempt({
          attempts: attempts.map((a) => ({
            correct: a.correct,
            modality: a.modality,
            sentenceType: a.exerciseRevision?.metadata?.sentenceType || null,
            boxCode: a.exerciseRevision?.metadata?.box || session.boxCode,
          })),
          policy,
        });

        await tx.practiceSession.update({
          where: { id: session.id },
          data: {
            answeredQuestions: nextAnswered,
            correctCount: nextCorrect,
            accuracy: attemptSummary.accuracy,
            passed: attemptSummary.passed,
            modality: attemptSummary.modality,
            policySnapshot: policy,
            status: "COMPLETED",
            completedAt: now,
          },
        });

        const levelProgress = await recomputeProgressForScope(tx, {
          userId,
          boxCode: session.boxCode,
          level: session.level,
          policy,
        });

        summary = {
          answeredQuestions: nextAnswered,
          totalQuestions: session.totalQuestions,
          correctCount: nextCorrect,
          accuracy: attemptSummary.accuracy,
          passed: attemptSummary.passed,
          modality: attemptSummary.modality,
          levelProgress,
        };
      } else {
        const accuracy = Number((nextCorrect / nextAnswered).toFixed(4));
        await tx.practiceSession.update({
          where: { id: session.id },
          data: {
            answeredQuestions: nextAnswered,
            correctCount: nextCorrect,
            accuracy,
            status: "COMPLETED",
            completedAt: now,
          },
        });
        summary = {
          answeredQuestions: nextAnswered,
          totalQuestions: session.totalQuestions,
          correctCount: nextCorrect,
          accuracy,
        };
      }
    } else {
      await tx.practiceSession.update({
        where: { id: session.id },
        data: {
          answeredQuestions: nextAnswered,
          correctCount: nextCorrect,
        },
      });
    }

    const explanation = {
      boxCode: expectedBox,
      boxTitle: expectedBox ? `${expectedBox.toUpperCase()} Box` : null,
      auxiliary: rev.metadata?.auxiliary || expectedBox || null,
      sentenceType: rev.metadata?.sentenceType || rev.label || null,
      subject: rev.metadata?.subject || null,
      verb: rev.metadata?.verb || null,
      confusedWithBox: evalResult.confusedWithBox || null,
      note: evalResult.confusedWithBox
        ? `Expected ${expectedBox?.toUpperCase()} Box (${rev.label}), not ${evalResult.confusedWithBox.toUpperCase()}.`
        : expectedBox
          ? `${expectedBox.toUpperCase()} Box · ${rev.label}`
          : rev.label,
    };

    return {
      correct: evalResult.correct,
      code: evalResult.code,
      categories: evalResult.categories || [],
      message: evalResult.message,
      expected: rev.answer,
      audioUrl: effectiveAudioUrl,
      explanation,
      ...(wordMatch ? { wordMatch } : {}),
      sessionCompleted: completed,
      summary,
    };
  });
}

export async function completeSession({ db, userId, sessionId }) {
  const session = await db.practiceSession.findUnique({ where: { id: sessionId } });
  if (!session) {
    throw new ServiceError(404, "SESSION_NOT_FOUND", "Session not found.");
  }
  if (session.userId !== userId) {
    throw new ServiceError(403, "FORBIDDEN", "You cannot complete another student's session.");
  }
  if (session.status !== "IN_PROGRESS") {
    return { session };
  }

  const now = new Date();
  if (session.isFormalAssessment && session.answeredQuestions < session.totalQuestions) {
    const abandoned = await db.practiceSession.update({
      where: { id: session.id },
      data: {
        status: "ABANDONED",
        passed: false,
        completedAt: now,
      },
    });
    return { session: abandoned };
  }

  const accuracy =
    session.answeredQuestions > 0
      ? Number((session.correctCount / session.answeredQuestions).toFixed(4))
      : 0;
  const completed = await db.practiceSession.update({
    where: { id: session.id },
    data: {
      status: "COMPLETED",
      accuracy,
      completedAt: now,
    },
  });
  return { session: completed };
}

export async function getStudentProgressAndRevision({ db, userId }) {
  const [{ progressByScope, unlocks }, statsRows, recentAssessments, confusionRows, policy] = await Promise.all([
    getUnlockMapForUser(db, userId),
    db.userExerciseStats.findMany({
      where: { userId },
      orderBy: { lastAttemptAt: "desc" },
      take: 40,
      include: {
        exercise: {
          include: {
            combination: { include: { fluencyBox: { select: { code: true } } } },
            revisions: {
              where: { status: "PUBLISHED" },
              orderBy: { version: "desc" },
              take: 1,
              select: { prompt: true, answer: true, label: true },
            },
          },
        },
      },
    }),
    db.practiceSession.findMany({
      where: { userId, isFormalAssessment: true, status: "COMPLETED" },
      orderBy: { completedAt: "desc" },
      take: 10,
      select: {
        id: true,
        boxCode: true,
        level: true,
        modality: true,
        totalQuestions: true,
        correctCount: true,
        accuracy: true,
        passed: true,
        completedAt: true,
      },
    }),
    db.sessionAttempt.findMany({
      where: {
        userId,
        correct: false,
        expectedBox: { not: null },
        answeredBox: { not: null },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { expectedBox: true, answeredBox: true },
    }),
    getOrCreateMasteryPolicy(db),
  ]);

  const categoryCounts = new Map();
  let spokenTotal = 0;
  let spokenOk = 0;
  let typedTotal = 0;
  let typedOk = 0;

  for (const row of statsRows) {
    spokenTotal += row.spokenAttempts;
    spokenOk += row.spokenCorrect;
    typedTotal += row.typedAttempts;
    typedOk += row.typedCorrect;
    for (const cat of row.lastErrorCategories || []) {
      categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);
    }
  }

  const confusionMap = new Map();
  for (const row of confusionRows) {
    if (!row.expectedBox || !row.answeredBox || row.expectedBox === row.answeredBox) continue;
    const key = `${row.expectedBox}::${row.answeredBox}`;
    confusionMap.set(key, (confusionMap.get(key) || 0) + 1);
  }

  const confusionMatrix = [...confusionMap.entries()]
    .map(([key, count]) => {
      const [expectedBox, answeredBox] = key.split("::");
      return { expectedBox, answeredBox, count };
    })
    .sort((a, b) => b.count - a.count);

  const recommendations = [];
  for (const item of confusionMatrix.slice(0, 2)) {
    recommendations.push({
      type: "box-confusion",
      category: "auxiliary",
      message: `You confused ${item.expectedBox.toUpperCase()} with ${item.answeredBox.toUpperCase()} (${item.count}x). Practise Mixed Box Challenge.`,
    });
  }

  const topCategories = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  for (const [cat, count] of topCategories) {
    recommendations.push({
      type: "error-pattern",
      category: cat,
      message: `Review "${cat}" patterns (${count} recent exercise(s) flagged) via Random Practice.`,
    });
  }

  if (typedTotal >= 5 && spokenTotal >= 5) {
    const typedAcc = typedOk / typedTotal;
    const spokenAcc = spokenOk / spokenTotal;
    if (typedAcc - spokenAcc >= 0.2) {
      recommendations.push({
        type: "modality-gap",
        category: "spoken",
        message: "Your typed accuracy is higher than your spoken accuracy. Try Listen and Repeat.",
      });
    }
  }

  const targetedExercises = statsRows
    .filter((row) => row.attempts > 0 && row.correctCount < row.attempts)
    .sort((a, b) => a.correctCount / a.attempts - b.correctCount / b.attempts)
    .slice(0, 5)
    .map((row) => ({
      exerciseId: row.exerciseId,
      boxCode: row.exercise?.combination?.fluencyBox?.code || "",
      level: row.exercise?.combination?.level || 1,
      prompt: row.exercise?.revisions?.[0]?.prompt || "",
      answer: row.exercise?.revisions?.[0]?.answer || "",
      label: row.exercise?.revisions?.[0]?.label || "",
      accuracy: Number((row.correctCount / row.attempts).toFixed(2)),
      lastErrorCategories: row.lastErrorCategories || [],
    }));

  const scopes = [];
  for (const boxCode of INITIAL_BOX_CODES) {
    for (const level of [1, 2, 3]) {
      const key = levelScopeKey(boxCode, level);
      const saved = progressByScope[key];
      scopes.push({
        scopeKey: key,
        boxCode,
        level,
        unlocked: Boolean(unlocks[key]),
        typedPassedCount: saved?.typedPassedCount ?? 0,
        spokenPassedCount: saved?.spokenPassedCount ?? 0,
        totalPassedCount: saved?.totalPassedCount ?? 0,
        typedMastered: Boolean(saved?.typedMastered),
        spokenMastered: Boolean(saved?.spokenMastered),
        spokenMasteryPending: Boolean(saved?.spokenMasteryPending),
        levelCompleted: Boolean(saved?.levelCompleted),
        bestAccuracy: saved?.bestAccuracy ?? null,
      });
    }
  }

  const combinedScopes = [4, 5, 6].map((level) => {
    const key = levelScopeKey(null, level);
    const saved = progressByScope[key];
    return {
      scopeKey: key,
      boxCode: null,
      level,
      unlocked: Boolean(unlocks[key]),
      typedPassedCount: saved?.typedPassedCount ?? 0,
      spokenPassedCount: saved?.spokenPassedCount ?? 0,
      totalPassedCount: saved?.totalPassedCount ?? 0,
      typedMastered: Boolean(saved?.typedMastered),
      spokenMastered: Boolean(saved?.spokenMastered),
      spokenMasteryPending: Boolean(saved?.spokenMasteryPending),
      levelCompleted: Boolean(saved?.levelCompleted),
      bestAccuracy: saved?.bestAccuracy ?? null,
    };
  });

  return {
    scopes,
    combinedScopes,
    unlocks,
    recentAssessments,
    confusionMatrix,
    targetedExercises,
    recommendations,
    policy: {
      requiredPassedAssessments: policy.requiredPassedAssessments,
      overallAccuracyMin: policy.overallAccuracyMin,
      requireSpokenForUnlock: policy.requireSpokenForUnlock,
    },
  };
}

export async function getAdminAnalytics({ db }) {
  const attempts = await db.sessionAttempt.findMany({
    orderBy: { createdAt: "desc" },
    take: 2000,
    select: {
      correct: true,
      modality: true,
      errorCategories: true,
      expectedBox: true,
      answeredBox: true,
      session: { select: { boxCode: true, level: true, mode: true } },
    },
  });

  const totalAttempts = attempts.length;
  const totalCorrect = attempts.filter((a) => a.correct).length;
  const overallAccuracy = totalAttempts > 0 ? Number((totalCorrect / totalAttempts).toFixed(4)) : 0;

  const spokenAttempts = attempts.filter((a) => a.modality === "SPOKEN");
  const typedAttempts = attempts.filter((a) => a.modality === "TYPED");
  const spokenStats = {
    attempts: spokenAttempts.length,
    accuracy:
      spokenAttempts.length > 0
        ? Number((spokenAttempts.filter((a) => a.correct).length / spokenAttempts.length).toFixed(4))
        : 0,
  };
  const typedStats = {
    attempts: typedAttempts.length,
    accuracy:
      typedAttempts.length > 0
        ? Number((typedAttempts.filter((a) => a.correct).length / typedAttempts.length).toFixed(4))
        : 0,
  };

  const confusionMap = new Map();
  const errorMap = new Map();
  const scopeMap = new Map();

  for (const a of attempts) {
    if (!a.correct && a.expectedBox && a.answeredBox && a.expectedBox !== a.answeredBox) {
      const k = `${a.expectedBox}::${a.answeredBox}`;
      confusionMap.set(k, (confusionMap.get(k) || 0) + 1);
    }
    for (const cat of a.errorCategories || []) {
      errorMap.set(cat, (errorMap.get(cat) || 0) + 1);
    }
    const scope = `${a.session?.boxCode || "combined"}:L${a.session?.level || 1}`;
    const entry = scopeMap.get(scope) || { scope, attempts: 0, correct: 0 };
    entry.attempts += 1;
    if (a.correct) entry.correct += 1;
    scopeMap.set(scope, entry);
  }

  const confusionMatrix = [...confusionMap.entries()]
    .map(([key, count]) => {
      const [expectedBox, answeredBox] = key.split("::");
      return { expectedBox, answeredBox, count };
    })
    .sort((a, b) => b.count - a.count);

  const errorCategoryBreakdown = [...errorMap.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const accuracyByBoxAndLevel = [...scopeMap.values()]
    .map((entry) => ({
      ...entry,
      accuracy: Number((entry.correct / entry.attempts).toFixed(4)),
    }))
    .sort((a, b) => a.scope.localeCompare(b.scope));

  return {
    totalAttempts,
    overallAccuracy,
    spokenStats,
    typedStats,
    confusionMatrix,
    errorCategoryBreakdown,
    accuracyByBoxAndLevel,
  };
}
