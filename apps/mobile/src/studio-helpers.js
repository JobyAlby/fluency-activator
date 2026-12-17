export const DEFAULT_PREFERENCES = Object.freeze({
  onboardingCompleted: false,
  theme: 'light',
  playbackSpeed: 1.0,
  recognitionLocale: 'en-IN',
  preferredVoice: 'Kore',
  autoPlayAudio: false,
  largeText: false,
  reducedMotion: false,
});

export function mergePreferences(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    ...DEFAULT_PREFERENCES,
    ...(typeof src.onboardingCompleted === 'boolean' ? { onboardingCompleted: src.onboardingCompleted } : {}),
    ...(src.theme === 'light' || src.theme === 'dark' ? { theme: src.theme } : {}),
    ...([0.75, 1, 1.25].includes(Number(src.playbackSpeed)) ? { playbackSpeed: Number(src.playbackSpeed) } : {}),
    ...(['en-IN', 'en-US', 'en-GB'].includes(src.recognitionLocale)
      ? { recognitionLocale: src.recognitionLocale }
      : {}),
    ...(['Kore', 'Puck', 'Charon', 'Fenrir', 'Aoede'].includes(src.preferredVoice)
      ? { preferredVoice: src.preferredVoice }
      : {}),
    ...(typeof src.autoPlayAudio === 'boolean' ? { autoPlayAudio: src.autoPlayAudio } : {}),
    ...(typeof src.largeText === 'boolean' ? { largeText: src.largeText } : {}),
    ...(typeof src.reducedMotion === 'boolean' ? { reducedMotion: src.reducedMotion } : {}),
  };
}

export function getBoxMasteryStatus(boxCode, scopes = []) {
  const boxScopes = (scopes || []).filter((s) => s.boxCode === boxCode);
  const completedLevels = boxScopes.filter((s) => s.levelCompleted).length;
  const spokenCount = boxScopes.filter((s) => s.spokenMastered).length;
  const totalAttempts = boxScopes.reduce((sum, s) => sum + (s.totalPassedCount || 0), 0);

  if (completedLevels === 3 && spokenCount === 3) {
    return { status: 'spoken-mastered', label: 'Spoken Mastered', completedLevels, totalLevels: 3 };
  }
  if (completedLevels === 3) {
    return { status: 'completed', label: 'Completed', completedLevels, totalLevels: 3 };
  }
  if (completedLevels > 0 || totalAttempts > 0 || boxScopes.some((s) => s.bestAccuracy !== null)) {
    return { status: 'in-progress', label: 'In Progress', completedLevels, totalLevels: 3 };
  }
  return { status: 'not-started', label: 'Not Started', completedLevels: 0, totalLevels: 3 };
}

export function computeOverallProgress(scopes = [], combinedScopes = []) {
  const all = [...(scopes || []), ...(combinedScopes || [])];
  const totalLevels = all.length || 15;
  const completedLevels = all.filter((s) => s.levelCompleted).length;
  const spokenMasteredCount = all.filter((s) => s.spokenMastered).length;
  const spokenPendingCount = all.filter((s) => s.spokenMasteryPending).length;
  const percent = totalLevels > 0 ? Math.round((completedLevels / totalLevels) * 100) : 0;

  return {
    completedLevels,
    totalLevels,
    percent,
    spokenMasteredCount,
    spokenPendingCount,
  };
}

export function computeNextRecommendedAction({
  boxes = [],
  scopes = [],
  combinedScopes = [],
  isAdmin = false,
} = {}) {
  for (const box of boxes || []) {
    for (const level of [1, 2, 3]) {
      const sc = (scopes || []).find((s) => s.boxCode === box.code && s.level === level);
      const unlocked = isAdmin || level === 1 || Boolean(sc?.unlocked);
      if (unlocked && !sc?.levelCompleted) {
        return {
          kind: 'box',
          boxCode: box.code,
          level,
          title: `${box.code.toUpperCase()} · Level ${level}`,
          subtitle: level === 1 ? 'Learn patterns & complete formal check' : `Continue Level ${level} speaking practice`,
        };
      }
    }
  }

  for (const level of [4, 5, 6]) {
    const sc = (combinedScopes || []).find((s) => s.level === level);
    const unlocked = isAdmin || Boolean(sc?.unlocked);
    if (unlocked && !sc?.levelCompleted) {
      return {
        kind: 'combined',
        boxCode: null,
        level,
        title: `Combined Challenge · Level ${level}`,
        subtitle: 'Practise distinguishing mixed Fluency Boxes',
      };
    }
  }

  return {
    kind: 'box',
    boxCode: boxes?.[0]?.code || 'will',
    level: 1,
    title: `${(boxes?.[0]?.code || 'will').toUpperCase()} · Level 1`,
    subtitle: 'Review anchor patterns and build fluency',
  };
}

export function computeAchievements({ scopes = [], combinedScopes = [], recentAssessments = [] } = {}) {
  const achievements = [];
  const passedAny = (recentAssessments || []).some((a) => a.passed);
  const completedBoxes = ['will', 'should', 'need', 'can'].filter(
    (code) => getBoxMasteryStatus(code, scopes).completedLevels === 3,
  );
  const spokenAny = [...(scopes || []), ...(combinedScopes || [])].some((s) => s.spokenMastered);
  const combinedUnlocked = (combinedScopes || []).some((s) => s.level === 4 && s.unlocked);

  if (passedAny) {
    achievements.push({ id: 'first-pass', title: 'First Assessment Passed' });
  }
  if (completedBoxes.length > 0) {
    achievements.push({
      id: 'box-mastered',
      title: `${completedBoxes[0].toUpperCase()} Box Completed`,
    });
  }
  if (spokenAny) {
    achievements.push({ id: 'spoken-mastery', title: 'Spoken Mastery Achieved' });
  }
  if (combinedUnlocked) {
    achievements.push({ id: 'mixed-unlocked', title: 'Combined Challenge Unlocked' });
  }

  return achievements;
}
