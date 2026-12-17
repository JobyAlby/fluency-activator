import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateAnswer } from '../packages/learning/index.mjs';
import {
  buildInitialFourBoxCurriculum,
  INITIAL_BOXES,
  INITIAL_SUBJECTS,
  INITIAL_VERBS,
} from './initial-four-boxes.mjs';

const curriculum = buildInitialFourBoxCurriculum();
const allExercises = curriculum.combinations.flatMap((combo) =>
  combo.exercises.map((ex) => ({ ...ex, combo })),
);
const findExercise = (code) => {
  const found = allExercises.find((ex) => ex.code === code);
  assert.ok(found, `Missing exercise ${code}`);
  return found;
};

test('initial four boxes preserve exact structural rules (NEED has 2 combinations, 9 subjects, 14 verbs, zero negative questions)', () => {
  assert.deepEqual(
    INITIAL_BOXES.map((b) => [b.code, b.patternCount]),
    [
      ['will', 4],
      ['should', 4],
      ['need', 2],
      ['can', 4],
    ],
  );
  assert.equal(INITIAL_SUBJECTS.length, 9);
  assert.equal(INITIAL_VERBS.length, 14);

  const l1Counts = Object.fromEntries(
    INITIAL_BOXES.map((box) => {
      const l1 = curriculum.combinations.find((c) => c.boxCode === box.code && c.level === 1);
      return [box.code, l1.exercises.length];
    }),
  );
  assert.deepEqual(l1Counts, { will: 4, should: 4, need: 2, can: 4 });

  for (const ex of allExercises) {
    assert.ok(!/^(won't|shouldn't|needn't|can't|doesn't|don't)\b/i.test(ex.answer), `Negative question found: ${ex.answer}`);
    if (ex.combo.level >= 2) {
      const sub = INITIAL_SUBJECTS.find((s) => s.code === ex.combo.subjectCode);
      assert.ok(
        ex.prompt.includes(sub.malayalamLabel) || ex.prompt.includes(sub.malayalamDative),
        `Level ${ex.combo.level} prompt must include explicit Malayalam subject: ${ex.prompt}`,
      );
    }
  }
});

test('golden regression suite: 100+ evaluated answer cases across WILL, SHOULD, NEED, CAN and Levels 1-3', () => {
  const cases = [
    // --- WILL Level 1 (anchor HE + COME) ---
    { code: 'will-affirmative', input: 'He will come.', expectCorrect: true },
    { code: 'will-affirmative', input: "He'll come.", expectCorrect: true },
    { code: 'will-affirmative', input: 'he   will   come', expectCorrect: true },
    { code: 'will-affirmative', input: 'He won’t come.', expectCorrect: false, expectCategory: 'polarity' },
    { code: 'will-affirmative', input: 'Will he come?', expectCorrect: false, expectCategory: 'word-order' },
    { code: 'will-affirmative', input: 'He can come.', expectCorrect: false, expectCategory: 'auxiliary' },
    { code: 'will-affirmative', input: 'She will come.', expectCorrect: false, expectCategory: 'subject' },
    { code: 'will-affirmative', input: 'He will comes.', expectCorrect: false, expectCategory: 'verb-form' },
    { code: 'will-affirmative', input: 'He will go.', expectCorrect: false, expectCategory: 'verb' },

    { code: 'will-negative', input: "He won't come.", expectCorrect: true },
    { code: 'will-negative', input: 'He will not come.', expectCorrect: true },
    { code: 'will-negative', input: 'He will come.', expectCorrect: false, expectCategory: 'polarity' },
    { code: 'will-negative', input: "Won't he come?", expectCorrect: false },

    { code: 'will-question', input: 'Will he come?', expectCorrect: true },
    { code: 'will-question', input: 'He will come.', expectCorrect: false, expectCategory: 'word-order' },
    { code: 'will-question', input: "Won't he come?", expectCorrect: false, expectCategory: 'polarity' },
    { code: 'will-question', input: 'When will he come?', expectCorrect: false },

    { code: 'will-when-question', input: 'When will he come?', expectCorrect: true },
    { code: 'will-when-question', input: 'Will he come?', expectCorrect: false, expectCategory: 'wh-word' },
    { code: 'will-when-question', input: 'When he will come?', expectCorrect: false },

    // --- SHOULD Level 1 ---
    { code: 'should-affirmative', input: 'He should come.', expectCorrect: true },
    { code: 'should-affirmative', input: 'He should to come.', expectCorrect: false, expectCategory: 'verb-form' },
    { code: 'should-affirmative', input: 'He will come.', expectCorrect: false, expectCategory: 'auxiliary' },
    { code: 'should-affirmative', input: "He shouldn't come.", expectCorrect: false, expectCategory: 'polarity' },

    { code: 'should-negative', input: "He shouldn't come.", expectCorrect: true },
    { code: 'should-negative', input: 'He should not come.', expectCorrect: true },
    { code: 'should-negative', input: 'He should come.', expectCorrect: false, expectCategory: 'polarity' },
    { code: 'should-negative', input: "Shouldn't he come?", expectCorrect: false },

    { code: 'should-question', input: 'Should he come?', expectCorrect: true },
    { code: 'should-question', input: 'He should come.', expectCorrect: false, expectCategory: 'word-order' },
    { code: 'should-question', input: "Shouldn't he come?", expectCorrect: false, expectCategory: 'polarity' },

    { code: 'should-when-question', input: 'When should he come?', expectCorrect: true },
    { code: 'should-when-question', input: 'Should he come?', expectCorrect: false, expectCategory: 'wh-word' },

    // --- NEED Level 1 (2 combinations + approved alternatives) ---
    { code: 'need-negative', input: "He needn't come.", expectCorrect: true },
    { code: 'need-negative', input: 'He need not come.', expectCorrect: true },
    { code: 'need-negative', input: "He doesn't need to come.", expectCorrect: true },
    { code: 'need-negative', input: 'He does not need to come.', expectCorrect: true },
    { code: 'need-negative', input: 'He need come.', expectCorrect: false, expectCategory: 'polarity' },
    { code: 'need-negative', input: "Needn't he come?", expectCorrect: false },
    { code: 'need-negative', input: 'She needn’t come.', expectCorrect: false, expectCategory: 'subject' },

    { code: 'need-question', input: 'Need he come?', expectCorrect: true },
    { code: 'need-question', input: 'Does he need to come?', expectCorrect: true },
    { code: 'need-question', input: 'He need come.', expectCorrect: false, expectCategory: 'word-order' },
    { code: 'need-question', input: "Doesn't he need to come?", expectCorrect: false, expectCategory: 'polarity' },

    // --- CAN Level 1 ---
    { code: 'can-affirmative', input: 'He can come.', expectCorrect: true },
    { code: 'can-affirmative', input: "He can't come.", expectCorrect: false, expectCategory: 'polarity' },
    { code: 'can-affirmative', input: 'He can coming.', expectCorrect: false, expectCategory: 'verb-form' },
    { code: 'can-affirmative', input: 'He should come.', expectCorrect: false, expectCategory: 'auxiliary' },

    { code: 'can-negative', input: "He can't come.", expectCorrect: true },
    { code: 'can-negative', input: 'He cannot come.', expectCorrect: true },
    { code: 'can-negative', input: 'He can not come.', expectCorrect: true },
    { code: 'can-negative', input: 'He can come.', expectCorrect: false, expectCategory: 'polarity' },
    { code: 'can-negative', input: "Can't he come?", expectCorrect: false },

    { code: 'can-question', input: 'Can he come?', expectCorrect: true },
    { code: 'can-question', input: 'He can come.', expectCorrect: false, expectCategory: 'word-order' },
    { code: 'can-question', input: "Can't he come?", expectCorrect: false, expectCategory: 'polarity' },

    { code: 'can-when-question', input: 'When can he come?', expectCorrect: true },
    { code: 'can-when-question', input: 'Can he come?', expectCorrect: false, expectCategory: 'wh-word' },

    // --- Level 2 (9 subjects + COME + spoken aliases Jon/Marie) ---
    { code: 'will-l2-i-come-affirmative', input: 'I will come.', expectCorrect: true },
    { code: 'will-l2-i-come-affirmative', input: "I'll come.", expectCorrect: true },
    { code: 'will-l2-we-come-negative', input: "We won't come.", expectCorrect: true },
    { code: 'will-l2-we-come-negative', input: 'We will not come.', expectCorrect: true },
    { code: 'will-l2-you-come-question', input: 'Will you come?', expectCorrect: true },
    { code: 'will-l2-they-come-when-question', input: 'When will they come?', expectCorrect: true },
    { code: 'will-l2-she-come-question', input: 'Will she come?', expectCorrect: true },
    { code: 'will-l2-it-come-affirmative', input: 'It will come.', expectCorrect: true },
    { code: 'will-l2-john-come-negative', input: "John won't come.", expectCorrect: true },
    { code: 'will-l2-john-come-negative', input: "Jon won't come", inputMode: 'spoken', expectCorrect: true },
    { code: 'will-l2-john-come-negative', input: "Jon won't come", inputMode: 'typed', expectCorrect: false },
    { code: 'will-l2-john-come-negative', input: 'Jon will come', inputMode: 'spoken', expectCorrect: false },
    { code: 'will-l2-mary-come-affirmative', input: 'Mary will come.', expectCorrect: true },
    { code: 'will-l2-mary-come-affirmative', input: 'Marie will come', inputMode: 'spoken', expectCorrect: true },
    { code: 'will-l2-mary-come-affirmative', input: 'Marie will come', inputMode: 'typed', expectCorrect: false },

    { code: 'should-l2-she-come-question', input: 'Should she come?', expectCorrect: true },
    { code: 'should-l2-john-come-negative', input: "John shouldn't come.", expectCorrect: true },
    { code: 'should-l2-john-come-negative', input: "Jon shouldn't come", inputMode: 'spoken', expectCorrect: true },
    { code: 'should-l2-mary-come-when-question', input: 'When should Mary come?', expectCorrect: true },
    { code: 'should-l2-mary-come-when-question', input: 'When should Marie come', inputMode: 'spoken', expectCorrect: true },

    { code: 'need-l2-i-come-negative', input: "I needn't come.", expectCorrect: true },
    { code: 'need-l2-i-come-negative', input: "I don't need to come.", expectCorrect: true },
    { code: 'need-l2-i-come-negative', input: "I doesn't need to come.", expectCorrect: false },
    { code: 'need-l2-we-come-question', input: 'Need we come?', expectCorrect: true },
    { code: 'need-l2-we-come-question', input: 'Do we need to come?', expectCorrect: true },
    { code: 'need-l2-you-come-question', input: 'Do you need to come?', expectCorrect: true },
    { code: 'need-l2-they-come-negative', input: "They don't need to come.", expectCorrect: true },
    { code: 'need-l2-she-come-question', input: 'Does she need to come?', expectCorrect: true },
    { code: 'need-l2-mary-come-negative', input: "Mary doesn't need to come.", expectCorrect: true },
    { code: 'need-l2-mary-come-negative', input: "Marie doesn't need to come", inputMode: 'spoken', expectCorrect: true },
    { code: 'need-l2-mary-come-negative', input: "Marie doesn't need to come", inputMode: 'typed', expectCorrect: false },

    { code: 'can-l2-i-come-affirmative', input: 'I can come.', expectCorrect: true },
    { code: 'can-l2-we-come-negative', input: "We can't come.", expectCorrect: true },
    { code: 'can-l2-you-come-question', input: 'Can you come?', expectCorrect: true },
    { code: 'can-l2-they-come-when-question', input: 'When can they come?', expectCorrect: true },
    { code: 'can-l2-john-come-negative', input: 'John cannot come.', expectCorrect: true },
    { code: 'can-l2-john-come-negative', input: 'Jon cannot come', inputMode: 'spoken', expectCorrect: true },
    { code: 'can-l2-mary-come-question', input: 'Can Mary come?', expectCorrect: true },

    // --- Level 3 (14 verbs across boxes) ---
    { code: 'will-l3-we-go-affirmative', input: 'We will go.', expectCorrect: true },
    { code: 'will-l3-we-go-affirmative', input: "We'll go.", expectCorrect: true },
    { code: 'will-l3-we-go-affirmative', input: 'We will come.', expectCorrect: false, expectCategory: 'verb' },
    { code: 'should-l3-you-study-question', input: 'Should you study?', expectCorrect: true },
    { code: 'should-l3-you-study-question', input: 'Should you studied?', expectCorrect: false, expectCategory: 'verb-form' },
    { code: 'need-l3-they-work-negative', input: "They don't need to work.", expectCorrect: true },
    { code: 'need-l3-they-work-negative', input: "They needn't work.", expectCorrect: true },
    { code: 'can-l3-he-play-negative', input: "He can't play.", expectCorrect: true },
    { code: 'can-l3-he-play-negative', input: 'He cannot play.', expectCorrect: true },
    { code: 'will-l3-she-speak-affirmative', input: 'She will speak.', expectCorrect: true },
    { code: 'should-l3-it-write-affirmative', input: 'It should write.', expectCorrect: true },
    { code: 'can-l3-john-read-question', input: 'Can John read?', expectCorrect: true },
    { code: 'can-l3-john-read-question', input: 'Can Jon read', inputMode: 'spoken', expectCorrect: true },
    { code: 'will-l3-mary-buy-when-question', input: 'When will Mary buy?', expectCorrect: true },
    { code: 'will-l3-mary-buy-when-question', input: 'When will Marie buy', inputMode: 'spoken', expectCorrect: true },
    { code: 'should-l3-i-eat-negative', input: "I shouldn't eat.", expectCorrect: true },
    { code: 'need-l3-we-give-question', input: 'Do we need to give?', expectCorrect: true },
    { code: 'can-l3-you-take-affirmative', input: 'You can take.', expectCorrect: true },
    { code: 'will-l3-they-watch-question', input: 'Will they watch?', expectCorrect: true },
    { code: 'should-l3-he-learn-affirmative', input: 'He should learn.', expectCorrect: true },

    // --- Incomplete & malformed ---
    { code: 'will-affirmative', input: 'He will', expectCorrect: false, expectCategory: 'incomplete' },
    { code: 'can-question', input: 'Can he', expectCorrect: false, expectCategory: 'incomplete' },
  ];

  assert.ok(cases.length >= 100, `Expected at least 100 golden cases, got ${cases.length}`);

  for (const tc of cases) {
    const ex = findExercise(tc.code);
    const result = evaluateAnswer(tc.input, ex.answer, ex.acceptedAnswers, {
      inputMode: tc.inputMode || 'typed',
      recognitionAliases: ex.recognitionAliases,
      metadata: ex.metadata,
    });
    assert.equal(
      result.correct,
      tc.expectCorrect,
      `Case failed for ${tc.code} with "${tc.input}" (${tc.inputMode || 'typed'}): got ${JSON.stringify(result)}`,
    );
    if (tc.expectCategory) {
      assert.ok(
        result.categories.includes(tc.expectCategory),
        `Expected category ${tc.expectCategory} for "${tc.input}", got ${JSON.stringify(result.categories)}`,
      );
    }
  }
});
