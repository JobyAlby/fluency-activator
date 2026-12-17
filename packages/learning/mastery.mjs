import { normalizeText } from './evaluate.mjs';

export const DEFAULT_MASTERY_POLICY = Object.freeze({
  level1Questions: 8,
  level2Questions: 12,
  level3Questions: 16,
  combinedQuestions: 18,
  overallAccuracyMin: 0.85,
  combinationAccuracyMin: 0.75,
  boxAccuracyMin: 0.75,
  requiredPassedAssessments: 2,
  minCategorySamples: 4,
  rollingEvidenceWindow: 4,
  requireSpokenForUnlock: false,
  rapidFireDefaultSeconds: 60,
});

export const INITIAL_BOX_CODES = Object.freeze(['will', 'should', 'need', 'can']);

export function levelScopeKey(boxCode, level) {
  return boxCode ? `box:${String(boxCode).toLowerCase()}:l${level}` : `combined:l${level}`;
}

function aggregateCategories(attempts, keyFn) {
  const map = new Map();
  for (const attempt of attempts) {
    const key = keyFn(attempt);
    if (!key) continue;
    const entry = map.get(key) || { samples: 0, correct: 0 };
    entry.samples += 1;
    if (attempt.correct) entry.correct += 1;
    map.set(key, entry);
  }

  const out = {};
  for (const [key, entry] of map.entries()) {
    out[key] = {
      samples: entry.samples,
      correct: entry.correct,
      accuracy: Number((entry.correct / entry.samples).toFixed(4)),
    };
  }
  return out;
}

/**
 * Evaluates a single completed formal assessment session.
 * Small-sample protection: categories with fewer than `policy.minCategorySamples`
 * do not fail a session individually (preventing 1-2 samples from forcing 100%).
 */
export function evaluateFormalAssessmentAttempt({ attempts = [], policy = DEFAULT_MASTERY_POLICY }) {
  const merged = { ...DEFAULT_MASTERY_POLICY, ...policy };
  const total = attempts.length;

  if (total === 0 || attempts.some((a) => a.modality === 'WORD_TILES')) {
    return {
      total,
      correct: 0,
      accuracy: 0,
      passed: false,
      modality: 'WORD_TILES',
      countsTowardSpoken: false,
      countsTowardTyped: false,
      combinationBreakdown: {},
      boxBreakdown: {},
    };
  }

  const correct = attempts.filter((a) => Boolean(a.correct)).length;
  const accuracy = Number((correct / total).toFixed(4));
  const combinationBreakdown = aggregateCategories(attempts, (a) => a.sentenceType || a.combinationKey);
  const boxBreakdown = aggregateCategories(attempts, (a) => a.boxCode || a.box);

  const overallPassed = accuracy >= merged.overallAccuracyMin;
  const combinationPassed = Object.values(combinationBreakdown).every(
    (stats) => stats.samples < merged.minCategorySamples || stats.accuracy >= merged.combinationAccuracyMin,
  );
  const boxKeys = Object.keys(boxBreakdown);
  const boxPassed =
    boxKeys.length <= 1 ||
    Object.values(boxBreakdown).every(
      (stats) => stats.samples < merged.minCategorySamples || stats.accuracy >= merged.boxAccuracyMin,
    );

  const passed = overallPassed && combinationPassed && boxPassed;
  const allSpoken = attempts.every((a) => a.modality === 'SPOKEN');
  const allTyped = attempts.every((a) => a.modality === 'TYPED');
  const modality = allSpoken ? 'SPOKEN' : allTyped ? 'TYPED' : 'MIXED';

  return {
    total,
    correct,
    accuracy,
    passed,
    modality,
    countsTowardSpoken: passed && modality === 'SPOKEN',
    countsTowardTyped: passed && modality !== 'SPOKEN',
    combinationBreakdown,
    boxBreakdown,
  };
}

/**
 * Evaluates cumulative level mastery across the rolling evidence window,
 * keeping spoken mastery strictly separate from typed mastery.
 */
export function evaluateLevelMastery({ recentFormalAssessments = [], policy = DEFAULT_MASTERY_POLICY }) {
  const merged = { ...DEFAULT_MASTERY_POLICY, ...policy };
  const window = recentFormalAssessments.slice(0, merged.rollingEvidenceWindow);

  let spokenPassedCount = 0;
  let typedPassedCount = 0;
  let totalPassedCount = 0;
  let bestAccuracy = null;
  const pooledAttempts = [];

  for (const assessment of window) {
    if (typeof assessment.accuracy === 'number') {
      bestAccuracy = bestAccuracy === null ? assessment.accuracy : Math.max(bestAccuracy, assessment.accuracy);
    }
    if (Array.isArray(assessment.attempts)) {
      pooledAttempts.push(...assessment.attempts);
    }
    if (assessment.passed) {
      totalPassedCount += 1;
      if (assessment.modality === 'SPOKEN') {
        spokenPassedCount += 1;
      } else if (assessment.modality !== 'WORD_TILES') {
        typedPassedCount += 1;
      }
    }
  }

  let rollingCoverageMet = true;
  if (pooledAttempts.length > 0) {
    const combStats = aggregateCategories(pooledAttempts, (a) => a.sentenceType || a.combinationKey);
    const boxStats = aggregateCategories(pooledAttempts, (a) => a.boxCode || a.box);

    rollingCoverageMet = Object.values(combStats).every(
      (s) => s.samples < merged.minCategorySamples || s.accuracy >= merged.combinationAccuracyMin,
    );
    if (Object.keys(boxStats).length > 1) {
      rollingCoverageMet =
        rollingCoverageMet &&
        Object.values(boxStats).every(
          (s) => s.samples < merged.minCategorySamples || s.accuracy >= merged.boxAccuracyMin,
        );
    }
  }

  const spokenMastered =
    spokenPassedCount >= merged.requiredPassedAssessments && rollingCoverageMet;
  const typedMastered =
    typedPassedCount >= merged.requiredPassedAssessments && rollingCoverageMet;

  const levelCompleted = merged.requireSpokenForUnlock
    ? spokenMastered
    : totalPassedCount >= merged.requiredPassedAssessments && rollingCoverageMet;

  const spokenMasteryPending = levelCompleted && !spokenMastered;

  return {
    spokenPassedCount,
    typedPassedCount,
    totalPassedCount,
    spokenMastered,
    typedMastered,
    spokenMasteryPending,
    levelCompleted,
    bestAccuracy,
    rollingCoverageMet,
  };
}

export function computeProgressionUnlocks({ progressByScope = {}, boxCodes = INITIAL_BOX_CODES }) {
  const unlocks = {};

  for (const boxCode of boxCodes) {
    const l1Key = levelScopeKey(boxCode, 1);
    const l2Key = levelScopeKey(boxCode, 2);
    const l3Key = levelScopeKey(boxCode, 3);

    unlocks[l1Key] = true;
    unlocks[l2Key] = Boolean(progressByScope[l1Key]?.levelCompleted);
    unlocks[l3Key] = Boolean(progressByScope[l2Key]?.levelCompleted);
  }

  const level4Unlocked = boxCodes.every((boxCode) => {
    const l1Done = Boolean(progressByScope[levelScopeKey(boxCode, 1)]?.levelCompleted);
    const l2Done = Boolean(progressByScope[levelScopeKey(boxCode, 2)]?.levelCompleted);
    const l3Done = Boolean(progressByScope[levelScopeKey(boxCode, 3)]?.levelCompleted);
    return l1Done && l2Done && l3Done;
  });

  unlocks['combined:l4'] = level4Unlocked;
  unlocks['combined:l5'] = Boolean(progressByScope['combined:l4']?.levelCompleted);
  unlocks['combined:l6'] = Boolean(progressByScope['combined:l5']?.levelCompleted);

  return unlocks;
}

export function buildWordTiles(answer, random = Math.random) {
  if (typeof answer !== 'string') return [];
  const cleaned = answer.trim().replace(/[.!?]+$/u, '').trim();
  if (!cleaned) return [];

  const original = cleaned.split(/\s+/u).filter(Boolean);
  if (original.length <= 1) return original;

  const shuffled = [...original];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const hasDistinctTokens = new Set(original).size > 1;
  if (hasDistinctTokens && shuffled.join(' ') === original.join(' ')) {
    [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
  }
  return shuffled;
}

/**
 * Honest word-match comparison for Listen and Repeat mode.
 * Does not claim speech-recognition confidence equals pronunciation accuracy.
 */
export function evaluateListenAndRepeat(transcript, expected) {
  const targetTokens = normalizeText(expected).split(' ').filter(Boolean);
  const spokenTokens = normalizeText(transcript).split(' ').filter(Boolean);

  if (spokenTokens.length === 0) {
    return {
      matched: false,
      matchedWords: [],
      missingWords: targetTokens,
      extraWords: [],
      wordMatchRatio: 0,
      message: 'Listen to the recording and repeat the full sentence.',
    };
  }

  const remainingSpoken = [...spokenTokens];
  const matchedWords = [];
  const missingWords = [];

  for (const word of targetTokens) {
    const idx = remainingSpoken.indexOf(word);
    if (idx !== -1) {
      matchedWords.push(word);
      remainingSpoken.splice(idx, 1);
    } else {
      missingWords.push(word);
    }
  }

  const extraWords = remainingSpoken;
  const wordMatchRatio =
    targetTokens.length > 0 ? Number((matchedWords.length / targetTokens.length).toFixed(4)) : 0;
  const matched =
    missingWords.length === 0 &&
    extraWords.length === 0 &&
    spokenTokens.join(' ') === targetTokens.join(' ');

  let message;
  if (matched) {
    message = 'All expected words matched.';
  } else if (missingWords.length > 0) {
    message = `Word check: missed "${missingWords.join(' ')}". Listen again and repeat.`;
  } else {
    message = `Word check: extra word(s) "${extraWords.join(' ')}" heard. Try again.`;
  }

  return {
    matched,
    matchedWords,
    missingWords,
    extraWords,
    wordMatchRatio,
    message,
  };
}
