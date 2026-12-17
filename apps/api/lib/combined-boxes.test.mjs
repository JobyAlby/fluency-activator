import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAnswer } from "../../../packages/learning/index.mjs";
import {
  ServiceError,
  createPracticeSession,
  formatCombinedPrompt,
  sanitizeQuestionForMode,
} from "./session-service.mjs";

test("formatCombinedPrompt adds explicit Malayalam subject for Level 4 HE anchors", () => {
  assert.equal(
    formatCombinedPrompt("വരാൻ പറ്റില്ല", { box: "can", subject: "he" }),
    "അവന് വരാൻ പറ്റില്ല",
  );
  assert.equal(
    formatCombinedPrompt("വരേണ്ട കാര്യം ഇല്ല", { box: "need", subject: "he" }),
    "അവന് വരേണ്ട കാര്യം ഇല്ല",
  );
  assert.equal(
    formatCombinedPrompt("അവന് വരാൻ പറ്റില്ല", { box: "can", subject: "he" }),
    "അവന് വരാൻ പറ്റില്ല",
  );
  assert.equal(
    formatCombinedPrompt("അവൻ വരും", { box: "will", subject: "he" }),
    "അവൻ വരും",
  );
});

test("sanitizeQuestionForMode hides box identity and hints in MIXED_BOX_CHALLENGE and Levels 4-6", () => {
  const item = {
    prompt: "അവന് വരാൻ പറ്റില്ല",
    label: "Negative",
    answer: "He can't come.",
    audioUrl: "/audio/can-negative.mp3",
  };
  const mixed = sanitizeQuestionForMode(item, "MIXED_BOX_CHALLENGE", 1, "tok_m1", 4);
  assert.deepEqual(mixed, {
    questionToken: "tok_m1",
    position: 1,
    prompt: "അവന് വരാൻ പറ്റില്ല",
  });
  assert.equal("label" in mixed, false);
  assert.equal("answer" in mixed, false);
  assert.equal("audioUrl" in mixed, false);

  const l5Random = sanitizeQuestionForMode(item, "RANDOM_PRACTICE", 2, "tok_m2", 5);
  assert.equal("label" in l5Random, false);
});

test("evaluateAnswer tracks box confusions between SHOULD, NEED, WILL, and CAN", () => {
  const shouldVsNeed = evaluateAnswer("He needn't come.", "He shouldn't come.", ["He should not come."], {
    metadata: { box: "should", subject: "he", verb: "come" },
  });
  assert.equal(shouldVsNeed.correct, false);
  assert.equal(shouldVsNeed.expectedBox, "should");
  assert.equal(shouldVsNeed.answeredBox, "need");
  assert.equal(shouldVsNeed.confusedWithBox, "need");
  assert.ok(shouldVsNeed.categories.includes("auxiliary"));

  const willVsCan = evaluateAnswer("Can he come?", "Will he come?", [], {
    metadata: { box: "will", subject: "he", verb: "come" },
  });
  assert.equal(willVsCan.correct, false);
  assert.equal(willVsCan.expectedBox, "will");
  assert.equal(willVsCan.answeredBox, "can");
  assert.equal(willVsCan.confusedWithBox, "can");
});

test("createPracticeSession blocks Level 4 until all 4 boxes L1-L3 are completed", async () => {
  const partialProgress = [
    { scopeKey: "box:will:l1", levelCompleted: true },
    { scopeKey: "box:will:l2", levelCompleted: true },
    { scopeKey: "box:will:l3", levelCompleted: true },
  ];

  const fakeDb = {
    userLevelProgress: { findMany: async () => partialProgress },
    masteryPolicy: { upsert: async () => ({ combinedQuestions: 18, rapidFireDefaultSeconds: 60 }) },
    exercise: { findMany: async () => [] },
    userExerciseStats: { findMany: async () => [] },
  };

  await assert.rejects(
    () =>
      createPracticeSession({
        db: fakeDb,
        userId: "student-1",
        userRole: "STUDENT",
        mode: "MIXED_BOX_CHALLENGE",
        boxCode: null,
        level: 4,
      }),
    (err) => err instanceof ServiceError && err.status === 403 && err.code === "LEVEL_LOCKED",
  );
});
