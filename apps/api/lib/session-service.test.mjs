import test from "node:test";
import assert from "node:assert/strict";
import {
  ServiceError,
  buildWeaknessWeights,
  createPracticeSession,
  sanitizeQuestionForMode,
  submitSessionAnswer,
} from "./session-service.mjs";

test("sanitizeQuestionForMode keeps Malayalam audio and hides answers, English audio, and structural labels in FORMAL_ASSESSMENT", () => {
  const item = {
    prompt: "അവൻ വരും",
    label: "Affirmative",
    answer: "He will come.",
    audioUrl: "/audio/will-affirmative.mp3",
    questionAudioUrl: "/audio/will-affirmative-ml.mp3",
  };
  const sanitized = sanitizeQuestionForMode(item, "FORMAL_ASSESSMENT", 1, "tok_123");
  assert.deepEqual(sanitized, {
    questionToken: "tok_123",
    position: 1,
    prompt: "അവൻ വരും",
    questionAudioUrl: "/audio/will-affirmative-ml.mp3",
  });
  assert.equal("answer" in sanitized, false);
  assert.equal("audioUrl" in sanitized, false);
  assert.equal("label" in sanitized, false);

  const tiles = sanitizeQuestionForMode(item, "WORD_TILES", 1, "tok_456");
  assert.ok(Array.isArray(tiles.tiles));
  assert.equal(tiles.tiles.length, 3);
});

test("createPracticeSession enforces Level 2 progression gate for students", async () => {
  const fakeDb = {
    userLevelProgress: { findMany: async () => [] },
    masteryPolicy: {
      upsert: async () => ({
        id: "default",
        level1Questions: 8,
        level2Questions: 12,
        level3Questions: 16,
        rapidFireDefaultSeconds: 60,
      }),
    },
    fluencyBox: {
      findFirst: async () => ({ id: "box1", code: "will", title: "WILL Box", auxiliaries: ["will"] }),
    },
    exercise: { findMany: async () => [] },
    userExerciseStats: { findMany: async () => [] },
  };

  await assert.rejects(
    () =>
      createPracticeSession({
        db: fakeDb,
        userId: "student-1",
        userRole: "STUDENT",
        mode: "SEE_AND_SPEAK",
        boxCode: "will",
        level: 2,
      }),
    (err) => err instanceof ServiceError && err.status === 403 && err.code === "LEVEL_LOCKED",
  );
});

test("submitSessionAnswer blocks duplicate submissions, cross-account access, and WORD_TILES in formal assessment", async () => {
  function makeDb({ sessionOverrides = {}, issuedOverrides = {} } = {}) {
    const session = {
      id: "sess-1",
      userId: "student-1",
      mode: "FORMAL_ASSESSMENT",
      boxCode: "will",
      level: 1,
      isFormalAssessment: true,
      status: "IN_PROGRESS",
      totalQuestions: 8,
      answeredQuestions: 0,
      correctCount: 0,
      ...sessionOverrides,
    };
    const issued = {
      id: "iq-1",
      opaqueToken: "tok-1",
      sessionId: "sess-1",
      exerciseId: "ex-1",
      exerciseRevisionId: "rev-1",
      answered: false,
      exerciseRevision: {
        answer: "He will come.",
        acceptedAnswers: ["He'll come."],
        recognitionAliases: [],
        audioUrl: "/audio/will-affirmative.mp3",
        metadata: { box: "will", sentenceType: "affirmative", subject: "he", verb: "come" },
        audioLinks: [],
      },
      ...issuedOverrides,
    };

    const tx = {
      practiceSession: { findUnique: async () => session },
      issuedSessionQuestion: { findUnique: async () => issued },
    };

    return {
      $transaction: async (fn) => fn(tx),
    };
  }

  await assert.rejects(
    () =>
      submitSessionAnswer({
        db: makeDb(),
        userId: "other-student",
        sessionId: "sess-1",
        questionToken: "tok-1",
        answer: "He will come.",
        modality: "TYPED",
      }),
    (err) => err.status === 403 && err.code === "FORBIDDEN",
  );

  await assert.rejects(
    () =>
      submitSessionAnswer({
        db: makeDb(),
        userId: "student-1",
        sessionId: "sess-1",
        questionToken: "tok-1",
        answer: "He will come.",
        modality: "WORD_TILES",
      }),
    (err) => err.status === 400 && err.code === "INVALID_MODALITY",
  );

  await assert.rejects(
    () =>
      submitSessionAnswer({
        db: makeDb({ issuedOverrides: { answered: true } }),
        userId: "student-1",
        sessionId: "sess-1",
        questionToken: "tok-1",
        answer: "He will come.",
        modality: "TYPED",
      }),
    (err) => err.status === 409 && err.code === "DUPLICATE_SUBMISSION",
  );
});

test("buildWeaknessWeights boosts exercises with lower accuracy and errors", () => {
  const weights = buildWeaknessWeights([
    { exerciseId: "e1", attempts: 4, correctCount: 1 },
    { exerciseId: "e2", attempts: 4, correctCount: 4 },
  ]);
  assert.ok(weights.e1 > 2);
  assert.equal(weights.e2, undefined);
});
