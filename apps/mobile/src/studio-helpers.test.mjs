import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAchievements,
  computeNextRecommendedAction,
  computeOverallProgress,
  getBoxMasteryStatus,
  mergePreferences,
} from './studio-helpers.js';

test('mergePreferences falls back cleanly on invalid values', () => {
  const prefs = mergePreferences({ theme: 'dark', playbackSpeed: 1.25, recognitionLocale: 'bad' });
  assert.equal(prefs.theme, 'dark');
  assert.equal(prefs.playbackSpeed, 1.25);
  assert.equal(prefs.recognitionLocale, 'en-IN');
});

test('getBoxMasteryStatus and computeOverallProgress summarize box & curriculum progress', () => {
  const scopes = [
    { boxCode: 'will', level: 1, unlocked: true, levelCompleted: true, spokenMastered: true, totalPassedCount: 2 },
    { boxCode: 'will', level: 2, unlocked: true, levelCompleted: true, spokenMastered: true, totalPassedCount: 2 },
    { boxCode: 'will', level: 3, unlocked: true, levelCompleted: true, spokenMastered: true, totalPassedCount: 2 },
    { boxCode: 'should', level: 1, unlocked: true, levelCompleted: false, spokenMastered: false, totalPassedCount: 1 },
  ];
  assert.equal(getBoxMasteryStatus('will', scopes).status, 'spoken-mastered');
  assert.equal(getBoxMasteryStatus('should', scopes).status, 'in-progress');
  assert.equal(getBoxMasteryStatus('need', scopes).status, 'not-started');

  const overall = computeOverallProgress(scopes, [{ level: 4, unlocked: false, levelCompleted: false }]);
  assert.equal(overall.completedLevels, 3);
  assert.equal(overall.spokenMasteredCount, 3);
});

test('computeNextRecommendedAction picks first unlocked incomplete level and achievements', () => {
  const boxes = [{ code: 'will' }, { code: 'should' }];
  const scopes = [
    { boxCode: 'will', level: 1, unlocked: true, levelCompleted: true },
    { boxCode: 'will', level: 2, unlocked: true, levelCompleted: false },
  ];
  const next = computeNextRecommendedAction({ boxes, scopes, combinedScopes: [] });
  assert.equal(next.boxCode, 'will');
  assert.equal(next.level, 2);

  const achievements = computeAchievements({
    scopes,
    combinedScopes: [],
    recentAssessments: [{ passed: true }],
  });
  assert.ok(achievements.some((a) => a.id === 'first-pass'));
});
