import assert from "node:assert/strict";
import test from "node:test";
import { createHandlers } from "./handlers.mjs";

const fixtures = Array.from({ length: 4 }, (_, index) => ({
  id: `fixture-${index}`,
  label: `Label ${index}`,
  prompt: `Prompt ${index}`,
  answer: `Answer ${index}`,
  acceptedAnswers: [`Variant ${index}`],
  audioUrl: `/audio/fixture-${index}.mp3`,
}));
const handlers = createHandlers(async () => fixtures);

function grade(body, contentType = "application/json") {
  return handlers.grade(new Request("http://localhost/api/grade", {
    method: "POST",
    headers: { "Content-Type": contentType },
    body,
  }));
}

test("the lesson shows four examples without exposing accepted variants", async () => {
  const response = await handlers.lesson();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const { patterns } = await response.json();
  assert.equal(patterns.length, 4);
  assert.deepEqual(Object.keys(patterns[0]), ["id", "label", "prompt", "answer", "audioUrl"]);
});

test("practice returns two full cycles without consecutive duplicates or answer fields", async () => {
  const { questions } = await (await handlers.practice()).json();
  const ids = fixtures.map(({ id }) => id).sort();
  assert.deepEqual(questions.slice(0, 4).map(({ id }) => id).sort(), ids);
  assert.deepEqual(questions.slice(4).map(({ id }) => id).sort(), ids);
  assert.notEqual(questions[3].id, questions[4].id);
  for (const question of questions) assert.deepEqual(Object.keys(question), ["id", "prompt"]);
});

test("grading accepts configured variants and rejects a different answer", async () => {
  const response = await grade(JSON.stringify({ id: "fixture-0", answer: "Variant 0!" }));
  assert.deepEqual(await response.json(), {
    correct: true,
    code: "approved-alternative",
    message: "Correct. That form works too.",
    expected: "Answer 0",
    audioUrl: "/audio/fixture-0.mp3",
  });
  assert.equal((await (await grade(JSON.stringify({ id: "fixture-0", answer: "Answer 1" }))).json()).correct, false);
});

test("grading handles malformed, invalid, oversized, and unknown requests", async () => {
  assert.equal((await grade("{")).status, 400);
  assert.equal((await grade(JSON.stringify({ id: "fixture-0", answer: 123 }))).status, 400);
  assert.equal((await grade("x".repeat(2049))).status, 413);
  assert.equal((await grade("{}", "text/plain")).status, 415);
  assert.equal((await grade(JSON.stringify({ id: "missing", answer: "Answer 0" }))).status, 404);
});

test("missing curriculum and database failures return distinct safe responses", async () => {
  const empty = createHandlers(async () => []);
  const unavailable = createHandlers(async () => { throw new Error("private database URL"); });
  const withoutCurriculum = await empty.lesson();
  assert.equal(withoutCurriculum.status, 503);
  assert.equal((await withoutCurriculum.json()).error.code, "CURRICULUM_UNAVAILABLE");
  const withoutDatabase = await unavailable.practice();
  assert.equal(withoutDatabase.status, 503);
  assert.deepEqual((await withoutDatabase.json()).error, {
    code: "SERVICE_UNAVAILABLE",
    message: "The practice service is temporarily unavailable.",
  });
});
