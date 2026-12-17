import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_MASTERY_POLICY,
  buildWordTiles,
  computeProgressionUnlocks,
  evaluateFormalAssessmentAttempt,
  evaluateLevelMastery,
  evaluateListenAndRepeat,
  levelScopeKey,
} from './index.mjs';

test('evaluateFormalAssessmentAttempt enforces 85% overall accuracy and protects small category samples', () => {
  const attempts = [
    { correct: true, modality: 'TYPED', sentenceType: 'affirmative', boxCode: 'will' },
    { correct: true, modality: 'TYPED', sentenceType: 'affirmative', boxCode: 'will' },
    { correct: true, modality: 'TYPED', sentenceType: 'negative', boxCode: 'will' },
    { correct: true, modality: 'TYPED', sentenceType: 'negative', boxCode: 'will' },
    { correct: true, modality: 'TYPED', sentenceType: 'question', boxCode: 'will' },
    { correct: true, modality: 'TYPED', sentenceType: 'question', boxCode: 'will' },
    { correct: true, modality: 'TYPED', sentenceType: 'when-question', boxCode: 'will' },
    // Only 2 samples for when-question (50% accuracy), protected because minCategorySamples is 4
    { correct: false, modality: 'TYPED', sentenceType: 'when-question', boxCode: 'will' },
  ];

  const result = evaluateFormalAssessmentAttempt({ attempts, policy: DEFAULT_MASTERY_POLICY });
  assert.equal(result.accuracy, 0.875);
  assert.equal(result.passed, true);
  assert.equal(result.modality, 'TYPED');
  assert.equal(result.countsTowardTyped, true);
  assert.equal(result.countsTowardSpoken, false);

  const wordTileAttempt = evaluateFormalAssessmentAttempt({
    attempts: [{ correct: true, modality: 'WORD_TILES', sentenceType: 'affirmative', boxCode: 'will' }],
  });
  assert.equal(wordTileAttempt.passed, false);
});

test('evaluateLevelMastery separates typed and spoken mastery and honors requireSpokenForUnlock', () => {
  const twoTypedPasses = [
    { passed: true, modality: 'TYPED', accuracy: 0.9, attempts: [] },
    { passed: true, modality: 'TYPED', accuracy: 0.875, attempts: [] },
  ];

  const defaultPolicy = evaluateLevelMastery({
    recentFormalAssessments: twoTypedPasses,
    policy: { ...DEFAULT_MASTERY_POLICY, requireSpokenForUnlock: false },
  });
  assert.equal(defaultPolicy.typedMastered, true);
  assert.equal(defaultPolicy.spokenMastered, false);
  assert.equal(defaultPolicy.spokenPassedCount, 0);
  assert.equal(defaultPolicy.levelCompleted, true);
  assert.equal(defaultPolicy.spokenMasteryPending, true);

  const strictSpokenPolicy = evaluateLevelMastery({
    recentFormalAssessments: twoTypedPasses,
    policy: { ...DEFAULT_MASTERY_POLICY, requireSpokenForUnlock: true },
  });
  assert.equal(strictSpokenPolicy.levelCompleted, false);

  const twoSpokenPasses = [
    { passed: true, modality: 'SPOKEN', accuracy: 0.9, attempts: [] },
    { passed: true, modality: 'SPOKEN', accuracy: 0.875, attempts: [] },
  ];
  const spokenDone = evaluateLevelMastery({
    recentFormalAssessments: twoSpokenPasses,
    policy: { ...DEFAULT_MASTERY_POLICY, requireSpokenForUnlock: true },
  });
  assert.equal(spokenDone.spokenMastered, true);
  assert.equal(spokenDone.spokenMasteryPending, false);
  assert.equal(spokenDone.levelCompleted, true);
});

test('computeProgressionUnlocks gates Levels 2, 3, and 4 properly', () => {
  const initial = computeProgressionUnlocks({ progressByScope: {} });
  assert.equal(initial[levelScopeKey('will', 1)], true);
  assert.equal(initial[levelScopeKey('will', 2)], false);
  assert.equal(initial['combined:l4'], false);

  const allCompleted = {};
  for (const box of ['will', 'should', 'need', 'can']) {
    for (const lvl of [1, 2, 3]) {
      allCompleted[levelScopeKey(box, lvl)] = { levelCompleted: true };
    }
  }
  const unlocked = computeProgressionUnlocks({ progressByScope: allCompleted });
  assert.equal(unlocked[levelScopeKey('need', 3)], true);
  assert.equal(unlocked['combined:l4'], true);
  assert.equal(unlocked['combined:l5'], false);
});

test('buildWordTiles preserves contractions and shuffles order', () => {
  const tiles = buildWordTiles("He won't come.", () => 0.1);
  assert.deepEqual([...tiles].sort(), ['He', 'come', "won't"].sort());
  assert.notDeepEqual(tiles, ['He', "won't", 'come']);
});

test('evaluateListenAndRepeat reports honest word matches without pronunciation claims', () => {
  const match = evaluateListenAndRepeat('He will come', 'He will come.');
  assert.equal(match.matched, true);
  assert.equal(match.wordMatchRatio, 1);

  const partial = evaluateListenAndRepeat('He come', 'He will come.');
  assert.equal(partial.matched, false);
  assert.deepEqual(partial.missingWords, ['will']);
});
