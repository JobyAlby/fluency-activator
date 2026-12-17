export const LEVEL_QUOTAS = Object.freeze({
  1: Object.freeze({ 1: 1.0 }),
  2: Object.freeze({ 2: 0.75, 1: 0.25 }),
  3: Object.freeze({ 3: 0.65, 2: 0.2, 1: 0.15 }),
  4: Object.freeze({ 1: 1.0 }),
  5: Object.freeze({ 2: 0.75, 1: 0.25 }),
  6: Object.freeze({ 3: 0.65, 2: 0.2, 1: 0.15 }),
});

export const LEVEL_MAX_TIER = Object.freeze({
  1: 1,
  2: 2,
  3: 3,
  4: 1,
  5: 2,
  6: 3,
});

/**
 * Each cycle includes every available pattern once. At the boundary, choose
 * uniformly among the patterns other than the previous cycle's last pattern.
 */
export function shufflePatterns(patterns, cycles = 2, random = Math.random) {
  if (!Number.isSafeInteger(cycles) || cycles < 1) {
    throw new RangeError('cycles must be a positive integer');
  }
  if (new Set(patterns.map(({ id }) => id)).size !== patterns.length) {
    throw new TypeError('Pattern IDs must be unique');
  }

  const sequence = [];
  for (let cycle = 0; cycle < cycles && patterns.length > 0; cycle++) {
    const remaining = [...patterns];
    const previous = sequence.at(-1);
    if (previous && remaining.length > 1) {
      const eligible = remaining.filter(({ id }) => id !== previous.id);
      const first = eligible[Math.floor(random() * eligible.length)];
      sequence.push(remaining.splice(remaining.indexOf(first), 1)[0]);
    }
    while (remaining.length > 0) {
      const index = Math.floor(random() * remaining.length);
      sequence.push(remaining.splice(index, 1)[0]);
    }
  }
  return sequence;
}

const normalizePrompt = (prompt) =>
  typeof prompt === 'string' ? prompt.normalize('NFC').trim().toLowerCase() : '';

function computeTierNeeds(eligible, level, count) {
  const byTier = new Map();
  for (const item of eligible) {
    const tier = item.tier ?? item.level ?? item.minLevel ?? 1;
    if (!byTier.has(tier)) byTier.set(tier, []);
    byTier.get(tier).push(item);
  }

  const ratios = LEVEL_QUOTAS[level] || LEVEL_QUOTAS[1];
  const needs = new Map();
  let assigned = 0;

  const entries = Object.entries(ratios)
    .map(([tierStr, ratio]) => [Number(tierStr), ratio])
    .sort((a, b) => b[0] - a[0]);

  for (const [tier, ratio] of entries) {
    if (!byTier.get(tier)?.length) {
      needs.set(tier, 0);
      continue;
    }
    const target = Math.min(count - assigned, Math.round(count * ratio));
    needs.set(tier, Math.max(0, target));
    assigned += Math.max(0, target);
  }

  const activeTiers = entries.map(([tier]) => tier).filter((tier) => (byTier.get(tier)?.length ?? 0) > 0);
  let idx = 0;
  while (assigned < count && activeTiers.length > 0) {
    const tier = activeTiers[idx % activeTiers.length];
    needs.set(tier, (needs.get(tier) || 0) + 1);
    assigned += 1;
    idx += 1;
  }

  return needs;
}

function getItemMeta(item) {
  const meta = item.metadata || item;
  return {
    tier: item.tier ?? item.level ?? meta.minLevel ?? item.minLevel ?? 1,
    box: meta.box ?? item.box ?? '',
    auxiliary: meta.auxiliary ?? item.auxiliary ?? '',
    sentenceType: meta.sentenceType ?? item.sentenceType ?? item.label ?? '',
    subject: meta.subject ?? item.subject ?? '',
    verb: meta.verb ?? item.verb ?? '',
  };
}

/**
 * Controlled randomization engine implementing Section 9 constraint priority,
 * cumulative level quotas, coverage tracking, and bounded constraint relaxation.
 */
export function selectControlledQuestions(pool, options = {}) {
  const {
    level = 1,
    count = 8,
    random = Math.random,
    weaknessWeights = {},
  } = options;

  if (!Number.isSafeInteger(level) || level < 1 || level > 6) {
    throw new RangeError('level must be an integer between 1 and 6');
  }
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new RangeError('count must be a non-negative integer');
  }
  if (!Array.isArray(pool) || pool.length === 0 || count === 0) {
    return [];
  }

  // Strictly enforce publication eligibility and level/tier ceilings (never relaxed).
  const maxTier = LEVEL_MAX_TIER[level] ?? level;
  const eligible = pool.filter((item) => {
    if (!item || item.published === false) return false;
    const minLevel = item.minLevel ?? item.level ?? 1;
    const itemTier = item.tier ?? item.level ?? minLevel;
    return minLevel <= level && itemTier <= maxTier;
  });

  if (eligible.length === 0) return [];

  const tierNeeds = computeTierNeeds(eligible, level, count);
  const initialNeeds = new Map(tierNeeds);
  const itemCounts = new Map();
  const boxCounts = new Map();
  const typeCounts = new Map();
  const subjectCounts = new Map();
  const verbCounts = new Map();

  const inc = (map, key) => map.set(key, (map.get(key) || 0) + 1);
  const get = (map, key) => map.get(key) || 0;

  const sequence = [];

  for (let step = 0; step < count; step += 1) {
    const prev = sequence.at(-1) || null;
    const prevMeta = prev ? getItemMeta(prev) : null;
    const prevPrompt = prev ? normalizePrompt(prev.prompt) : '';

    const passesIdentity = (item) => {
      if (!prev) return true;
      return item.id !== prev.id && normalizePrompt(item.prompt) !== prevPrompt;
    };

    const passesBoxAndType = (item) => {
      if (!prevMeta) return true;
      const meta = getItemMeta(item);
      if (level >= 4) {
        if (meta.box && prevMeta.box && meta.box === prevMeta.box) return false;
        if (meta.auxiliary && prevMeta.auxiliary && meta.auxiliary === prevMeta.auxiliary) return false;
      }
      if (meta.sentenceType && prevMeta.sentenceType && meta.sentenceType === prevMeta.sentenceType) {
        return false;
      }
      return true;
    };

    const passesSubjectAndVerb = (item) => {
      if (!prevMeta) return true;
      const meta = getItemMeta(item);
      if ([2, 3, 5, 6].includes(level)) {
        if (meta.subject && prevMeta.subject && meta.subject === prevMeta.subject) return false;
      }
      if ([3, 6].includes(level)) {
        if (meta.verb && prevMeta.verb && meta.verb === prevMeta.verb) return false;
      }
      return true;
    };

    const needCandidates = eligible.filter((item) => (tierNeeds.get(getItemMeta(item).tier) || 0) > 0);
    const primaryPool = needCandidates.length > 0 ? needCandidates : eligible;

    const ladders = [
      (list) => list.filter((i) => passesIdentity(i) && passesBoxAndType(i) && passesSubjectAndVerb(i)),
      (list) => list.filter((i) => passesIdentity(i) && passesBoxAndType(i)),
      (list) => list.filter((i) => passesIdentity(i)),
      (list) => list,
    ];

    let candidates = [];
    for (const filterFn of ladders) {
      const found = filterFn(primaryPool);
      if (found.length > 0) {
        candidates = found;
        break;
      }
    }
    if (candidates.length === 0) {
      for (const filterFn of ladders) {
        const found = filterFn(eligible);
        if (found.length > 0) {
          candidates = found;
          break;
        }
      }
    }

    // Rank candidates by balanced coverage + proportional tier pacing + weakness weight.
    let bestScore = Infinity;
    let bestGroup = [];

    for (const item of candidates) {
      const meta = getItemMeta(item);
      const weight = 1 + Math.max(0, Number(weaknessWeights[item.id] || 0));
      const initialNeed = initialNeeds.get(meta.tier) || 1;
      const needFraction = (tierNeeds.get(meta.tier) || 0) / initialNeed;
      const boxWeight = level >= 4 ? 16 : 4;
      const coveragePenalty =
        get(itemCounts, item.id) * 100 +
        get(boxCounts, meta.box) * boxWeight +
        get(typeCounts, meta.sentenceType) * 3 +
        get(subjectCounts, meta.subject) * 2 +
        get(verbCounts, meta.verb) * 2 -
        needFraction * 80;
      const score = coveragePenalty / weight;

      if (score < bestScore - 1e-9) {
        bestScore = score;
        bestGroup = [item];
      } else if (Math.abs(score - bestScore) <= 1e-9) {
        bestGroup.push(item);
      }
    }

    const chosen = bestGroup[Math.floor(random() * bestGroup.length)] || candidates[0];
    const chosenMeta = getItemMeta(chosen);

    sequence.push(chosen);
    inc(itemCounts, chosen.id);
    if (chosenMeta.box) inc(boxCounts, chosenMeta.box);
    if (chosenMeta.sentenceType) inc(typeCounts, chosenMeta.sentenceType);
    if (chosenMeta.subject) inc(subjectCounts, chosenMeta.subject);
    if (chosenMeta.verb) inc(verbCounts, chosenMeta.verb);

    const remainingNeed = tierNeeds.get(chosenMeta.tier) || 0;
    if (remainingNeed > 0) {
      tierNeeds.set(chosenMeta.tier, remainingNeed - 1);
    }
  }

  return sequence;
}
