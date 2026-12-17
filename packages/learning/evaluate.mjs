export const PROPER_NOUN_SPOKEN_ALIASES = Object.freeze({
  john: ['jon'],
  mary: ['marie'],
});

const SUBJECT_WORDS = new Set(['i', 'we', 'you', 'they', 'he', 'she', 'it', 'john', 'mary']);
const AUXILIARIES = ['will', 'should', 'need', 'can', 'does', 'do'];

export function normalizeText(text) {
  if (typeof text !== 'string') return '';
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[‘’]/gu, "'")
    .trim()
    .replace(/[.!?]+$/u, '')
    .trim()
    .replace(/\s+/gu, ' ');
}

/**
 * Expands approved English contractions while strictly preserving polarity.
 */
export function expandContractions(normalized) {
  return normalized
    .replace(/\bwon't\b/gu, 'will not')
    .replace(/\bshouldn't\b/gu, 'should not')
    .replace(/\bneedn't\b/gu, 'need not')
    .replace(/\bcan't\b/gu, 'can not')
    .replace(/\bcannot\b/gu, 'can not')
    .replace(/\bdoesn't\b/gu, 'does not')
    .replace(/\bdon't\b/gu, 'do not')
    .replace(/\b(i|we|you|they|he|she|it)'ll\b/gu, '$1 will');
}

/**
 * Only explicitly listed answer variants are accepted. Punctuation produced by
 * typing or speech recognition does not determine sentence correctness.
 */
export function gradeAnswer(answer, acceptedAnswers) {
  if (typeof answer !== 'string' || !Array.isArray(acceptedAnswers)) return false;
  const normalized = normalizeText(answer);
  return (
    normalized.length > 0 &&
    acceptedAnswers.some((expected) => normalizeText(expected) === normalized)
  );
}

function matchesWithContractions(studentNorm, expectedList) {
  const expandedStudent = expandContractions(studentNorm);
  return expectedList.some((candidate) => {
    const candNorm = normalizeText(candidate);
    if (!candNorm) return false;
    return candNorm === studentNorm || expandContractions(candNorm) === expandedStudent;
  });
}

function matchesPositionalSpokenAlias(studentNorm, expectedList) {
  const studentTokens = studentNorm.split(' ');
  for (const candidate of expectedList) {
    const candNorm = normalizeText(candidate);
    const candTokens = candNorm.split(' ');
    if (candTokens.length !== studentTokens.length) continue;

    let changed = false;
    let mismatch = false;
    const mappedTokens = studentTokens.map((token, idx) => {
      if (token === candTokens[idx]) return token;
      const aliases = PROPER_NOUN_SPOKEN_ALIASES[candTokens[idx]];
      if (aliases && aliases.includes(token)) {
        changed = true;
        return candTokens[idx];
      }
      mismatch = true;
      return token;
    });

    if (changed && !mismatch && mappedTokens.join(' ') === candNorm) {
      return true;
    }
  }
  return false;
}

const hasNegation = (tokens) =>
  tokens.includes('not') ||
  tokens.includes("won't") ||
  tokens.includes("shouldn't") ||
  tokens.includes("needn't") ||
  tokens.includes("can't") ||
  tokens.includes('cannot') ||
  tokens.includes("doesn't") ||
  tokens.includes("don't");

function findAuxiliary(tokens) {
  for (const aux of AUXILIARIES) {
    if (tokens.includes(aux)) return aux;
  }
  return null;
}

function auxToBox(aux, tokens) {
  if (!aux) return null;
  if (['will', 'should', 'need', 'can'].includes(aux)) return aux;
  if ((aux === 'do' || aux === 'does') && tokens.includes('need')) return 'need';
  return null;
}

function findSubject(tokens, metadata) {
  if (metadata?.subject && tokens.includes(String(metadata.subject).toLowerCase())) {
    return String(metadata.subject).toLowerCase();
  }
  return tokens.find((token) => SUBJECT_WORDS.has(token)) || null;
}

const IRREGULAR_PAST = Object.freeze({
  come: ['came'],
  go: ['went', 'gone'],
  speak: ['spoke', 'spoken'],
  write: ['wrote', 'written'],
  read: [],
  buy: ['bought'],
  eat: ['ate', 'eaten'],
  give: ['gave', 'given'],
  take: ['took', 'taken'],
});

function buildInflectedForms(baseVerb) {
  const forms = new Set([`${baseVerb}s`, `${baseVerb}es`, `${baseVerb}ing`, `${baseVerb}ed`]);
  if (baseVerb.endsWith('e')) {
    const stem = baseVerb.slice(0, -1);
    forms.add(`${stem}ing`);
    forms.add(`${stem}ed`);
  }
  if (baseVerb.endsWith('y')) {
    const stem = baseVerb.slice(0, -1);
    forms.add(`${stem}ies`);
    forms.add(`${stem}ied`);
  }
  for (const irreg of IRREGULAR_PAST[baseVerb] || []) {
    forms.add(irreg);
  }
  return forms;
}

function detectVerbFormIssue(studentExpandedTokens, targetExpandedTokens, metadata) {
  const baseVerb = metadata?.verb ? String(metadata.verb).toLowerCase() : null;
  if (!baseVerb) return false;

  const modalAux = ['will', 'should', 'can'].find((a) => targetExpandedTokens.includes(a));
  if (modalAux && studentExpandedTokens.includes(modalAux)) {
    const toInfinitive = studentExpandedTokens.indexOf('to');
    if (toInfinitive !== -1 && studentExpandedTokens[toInfinitive + 1] === baseVerb) {
      return true;
    }
    const inflected = buildInflectedForms(baseVerb);
    if (studentExpandedTokens.some((token) => inflected.has(token))) {
      return true;
    }
  }
  return false;
}

export function evaluateAnswer(answer, expected, alternatives = [], options = {}) {
  const originalTranscript = typeof answer === 'string' ? answer : '';
  const { inputMode = 'typed', recognitionAliases = [], metadata = null } = options;
  const safeAlternatives = Array.isArray(alternatives) ? alternatives : [];
  const normalized = normalizeText(originalTranscript);

  if (gradeAnswer(originalTranscript, [expected])) {
    return {
      correct: true,
      code: 'exact-match',
      categories: [],
      message: 'Correct.',
      originalTranscript,
    };
  }

  if (
    gradeAnswer(originalTranscript, safeAlternatives) ||
    matchesWithContractions(normalized, [expected, ...safeAlternatives])
  ) {
    return {
      correct: true,
      code: 'approved-alternative',
      categories: [],
      message: 'Correct. That form works too.',
      originalTranscript,
    };
  }

  if (inputMode === 'spoken' && normalized.length > 0) {
    const allAccepted = [expected, ...safeAlternatives];
    if (
      (Array.isArray(recognitionAliases) && gradeAnswer(originalTranscript, recognitionAliases)) ||
      matchesPositionalSpokenAlias(normalized, allAccepted)
    ) {
      return {
        correct: true,
        code: 'spoken-alias-match',
        categories: [],
        message: 'Correct.',
        originalTranscript,
      };
    }
  }

  const words = normalized ? normalized.split(' ') : [];
  const target = normalizeText(expected).split(' ');
  const expStudent = expandContractions(normalized).split(' ').filter(Boolean);
  const expTarget = expandContractions(normalizeText(expected)).split(' ').filter(Boolean);

  if (words.length < 3) {
    return {
      correct: false,
      code: 'incomplete',
      categories: ['incomplete'],
      message: 'Try saying the full sentence.',
      originalTranscript,
    };
  }

  const categories = [];
  let primaryMessage = '';
  const addCategory = (cat, msg) => {
    if (!categories.includes(cat)) {
      categories.push(cat);
      if (!primaryMessage) primaryMessage = msg;
    }
  };

  if (target[0] === 'when' && words[0] !== 'when') {
    addCategory('wh-word', 'Start with When to ask about the time.');
  }

  const targetStartsWithAux = AUXILIARIES.includes(target[0]);
  if (
    targetStartsWithAux &&
    SUBJECT_WORDS.has(expStudent[0]) &&
    AUXILIARIES.includes(expStudent[1])
  ) {
    const capAux = target[0][0].toUpperCase() + target[0].slice(1);
    addCategory('word-order', `For this question, start with ${capAux}, then say ${expStudent[0]}.`);
  } else if (
    !targetStartsWithAux &&
    target[0] !== 'when' &&
    AUXILIARIES.includes(expStudent[0]) &&
    SUBJECT_WORDS.has(expStudent[1])
  ) {
    addCategory('word-order', 'Start with the subject before the helping verb.');
  }

  const studentAux = findAuxiliary(expStudent);
  const targetAux = findAuxiliary(expTarget);
  const expectedBox = metadata?.box ? String(metadata.box).toLowerCase() : auxToBox(targetAux, expTarget);
  const answeredBox = auxToBox(studentAux, expStudent);
  const confusedWithBox =
    answeredBox && expectedBox && answeredBox !== expectedBox ? answeredBox : null;

  if (confusedWithBox) {
    addCategory(
      'auxiliary',
      `This sentence belongs to the ${expectedBox.toUpperCase()} box, not ${confusedWithBox.toUpperCase()}.`,
    );
  }

  const studentNeg = hasNegation(expStudent);
  const targetNeg = hasNegation(expTarget);

  if (studentAux && targetAux && studentAux === targetAux && studentNeg !== targetNeg) {
    const msg = targetNeg
      ? `Use the negative form with ${targetAux} not.`
      : 'Use the positive form here.';
    if (targetAux === 'will' && targetNeg) {
      addCategory('polarity', "Use won't or will not to make it negative.");
    } else {
      addCategory('polarity', msg);
    }
  } else if (studentNeg !== targetNeg) {
    addCategory('polarity', targetNeg ? 'Make this sentence negative.' : 'Use the positive form here.');
  }

  if (!confusedWithBox && studentAux && targetAux && studentAux !== targetAux) {
    const isAllowedNeedAlt =
      targetAux === 'need' && (studentAux === 'does' || studentAux === 'do') && expStudent.includes('need');
    if (!isAllowedNeedAlt) {
      addCategory('auxiliary', `Use "${targetAux}" for this Fluency Box.`);
    }
  }

  const targetSubject = findSubject(expTarget, metadata);
  const studentSubject = findSubject(expStudent, null);
  if (targetSubject && studentSubject && targetSubject !== studentSubject) {
    addCategory('subject', `Check the subject — use "${targetSubject}".`);
  }

  if (detectVerbFormIssue(expStudent, expTarget, metadata)) {
    addCategory('verb-form', `Use the base verb "${metadata.verb}" without "to" or endings.`);
  } else if (metadata?.verb) {
    const expectedVerb = String(metadata.verb).toLowerCase();
    if (!expStudent.includes(expectedVerb)) {
      addCategory('verb', `Use the verb "${expectedVerb}".`);
    }
  }

  if (categories.length === 0) {
    return {
      correct: false,
      code: 'review',
      categories: ['review'],
      message: 'Compare your answer with the example and try again.',
      originalTranscript,
      expectedBox,
      answeredBox,
      confusedWithBox,
    };
  }

  return {
    correct: false,
    code: categories[0],
    categories,
    message: primaryMessage,
    originalTranscript,
    expectedBox,
    answeredBox,
    confusedWithBox,
  };
}
