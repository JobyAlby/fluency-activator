import test from "node:test";
import assert from "node:assert/strict";
import { buildInitialFourBoxCurriculum } from "../../../curriculum/initial-four-boxes.mjs";
import { createBoxHandlers } from "./box-handlers.mjs";

const { boxes, combinations } = buildInitialFourBoxCurriculum();

function createMockRepo() {
  return {
    async listPublishedBoxes() {
      return boxes.map((b) => ({
        code: b.code,
        title: b.title,
        description: b.description,
        auxiliaries: b.auxiliaries,
        patternCount: b.patternCount,
        levels: [1, 2, 3],
      }));
    },
    async getPublishedBoxExercises(boxCode, maxLevel) {
      const box = boxes.find((b) => b.code === boxCode.toLowerCase());
      if (!box) return null;
      const items = [];
      for (const combo of combinations) {
        if (combo.boxCode !== box.code || combo.level > maxLevel) continue;
        for (const ex of combo.exercises) {
          items.push({
            id: ex.code,
            position: ex.position,
            level: combo.level,
            minLevel: ex.metadata.minLevel,
            tier: ex.metadata.tier,
            label: ex.label,
            prompt: ex.prompt,
            answer: ex.answer,
            acceptedAnswers: ex.acceptedAnswers,
            recognitionAliases: ex.recognitionAliases,
            audioUrl: ex.audioUrl || "",
            published: true,
            metadata: ex.metadata,
          });
        }
      }
      return { box: { code: box.code, title: box.title, auxiliaries: box.auxiliaries }, items };
    },
  };
}

const gradeReq = (body, headers = { "content-type": "application/json" }) =>
  new Request("http://localhost/api/v1/boxes/will/levels/2/grade", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

test("lists all 4 Fluency Boxes with accurate pattern counts", async () => {
  const handlers = createBoxHandlers(createMockRepo());
  const res = await handlers.listBoxes();
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.deepEqual(
    data.boxes.map((b) => [b.code, b.patternCount]),
    [
      ["will", 4],
      ["should", 4],
      ["need", 2],
      ["can", 4],
    ],
  );
});

test("lesson hides acceptedAnswers/aliases and surfaces subjectContext on Level 1", async () => {
  const handlers = createBoxHandlers(createMockRepo());
  const res = await handlers.lesson("need", "1");
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.subjectContext, "HE");
  assert.equal(data.patterns.length, 2);
  for (const p of data.patterns) {
    assert.equal("acceptedAnswers" in p, false);
    assert.equal("recognitionAliases" in p, false);
  }
});

test("practice never exposes answer fields and rejects invalid level", async () => {
  const handlers = createBoxHandlers(createMockRepo());
  const bad = await handlers.practice("can", "9");
  assert.equal(bad.status, 400);

  const res = await handlers.practice("can", "3");
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.questions.length, 10);
  for (const q of data.questions) {
    assert.equal("answer" in q, false);
    assert.equal("acceptedAnswers" in q, false);
  }
});

test("grade enforces spoken vs typed alias rules and rejects oversized payloads", async () => {
  const handlers = createBoxHandlers(createMockRepo());

  const spokenRes = await handlers.grade(
    gradeReq({ id: "will-l2-john-come-negative", answer: "Jon won't come", inputMode: "spoken" }),
    "will",
    "2",
  );
  assert.equal(spokenRes.status, 200);
  assert.equal((await spokenRes.json()).correct, true);

  const typedRes = await handlers.grade(
    gradeReq({ id: "will-l2-john-come-negative", answer: "Jon won't come", inputMode: "typed" }),
    "will",
    "2",
  );
  assert.equal(typedRes.status, 200);
  assert.equal((await typedRes.json()).correct, false);

  const largeRes = await handlers.grade(
    gradeReq({ id: "will-affirmative", answer: "a".repeat(2050) }),
    "will",
    "1",
  );
  assert.equal(largeRes.status, 413);
});
