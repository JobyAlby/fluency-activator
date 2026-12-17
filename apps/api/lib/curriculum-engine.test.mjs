import test from "node:test";
import assert from "node:assert/strict";
import { validateBoxConfiguration } from "./curriculum-engine.mjs";

test("validates FluencyBox linguistic metadata and rejects overlapping fixed/shuffled dimensions", () => {
  const valid = validateBoxConfiguration({
    kind: "fluencyBox",
    id: "box-1",
    auxiliaries: ["will"],
    fixedDimensions: ["auxiliary", "subject", "verb"],
    shuffledDimensions: ["polarity", "questionForm", "whWords"],
    linguisticDimensions: {
      polarity: ["affirmative", "negative"],
      questionForm: ["yes_no", "wh_when"],
      whWords: ["when"],
      tenseAspect: "future_simple",
    },
  });

  assert.deepEqual(valid.auxiliaries, ["will"]);

  assert.throws(
    () =>
      validateBoxConfiguration({
        kind: "fluencyBox",
        id: "box-1",
        fixedDimensions: ["subject", "polarity"],
        shuffledDimensions: ["polarity", "questionForm"],
      }),
    /cannot appear in both fixedDimensions and shuffledDimensions/,
  );

  assert.throws(
    () =>
      validateBoxConfiguration({
        kind: "fluencyBox",
        id: "box-1",
        auxiliaries: ["will", "WILL"],
      }),
    /duplicate entries/,
  );
});
