export const INITIAL_SUBJECTS = Object.freeze([
  { code: 'i', label: 'I', malayalamLabel: 'ഞാൻ', malayalamDative: 'എനിക്ക്', thirdPersonSingular: false, spokenAliases: [] },
  { code: 'we', label: 'We', malayalamLabel: 'ഞങ്ങൾ', malayalamDative: 'ഞങ്ങൾക്ക്', thirdPersonSingular: false, spokenAliases: [] },
  { code: 'you', label: 'You', malayalamLabel: 'നീ', malayalamDative: 'നിനക്ക്', thirdPersonSingular: false, spokenAliases: [] },
  { code: 'they', label: 'They', malayalamLabel: 'അവർ', malayalamDative: 'അവർക്ക്', thirdPersonSingular: false, spokenAliases: [] },
  { code: 'he', label: 'He', malayalamLabel: 'അവൻ', malayalamDative: 'അവന്', thirdPersonSingular: true, spokenAliases: [] },
  { code: 'she', label: 'She', malayalamLabel: 'അവൾ', malayalamDative: 'അവൾക്ക്', thirdPersonSingular: true, spokenAliases: [] },
  { code: 'it', label: 'It', malayalamLabel: 'അത്', malayalamDative: 'അതിന്', thirdPersonSingular: true, spokenAliases: [] },
  { code: 'john', label: 'John', malayalamLabel: 'ജോൺ', malayalamDative: 'ജോണിന്', thirdPersonSingular: true, spokenAliases: ['Jon'] },
  { code: 'mary', label: 'Mary', malayalamLabel: 'മേരി', malayalamDative: 'മേരിക്ക്', thirdPersonSingular: true, spokenAliases: ['Marie'] },
]);

export const INITIAL_VERBS = Object.freeze([
  {
    baseForm: 'come',
    malayalamMeaning: 'വരുക',
    willPos: 'വരും',
    willNeg: 'വരില്ല',
    willQ: 'വരുമോ?',
    shouldPos: 'വരണം',
    shouldNeg: 'വരരുത്',
    shouldQ: 'വരണോ?',
    needStem: 'വരേണ്ട കാര്യം',
    canInf: 'വരാൻ',
  },
  {
    baseForm: 'go',
    malayalamMeaning: 'പോകുക',
    willPos: 'പോകും',
    willNeg: 'പോകില്ല',
    willQ: 'പോകുമോ?',
    shouldPos: 'പോകണം',
    shouldNeg: 'പോകരുത്',
    shouldQ: 'പോകണോ?',
    needStem: 'പോകേണ്ട കാര്യം',
    canInf: 'പോകാൻ',
  },
  {
    baseForm: 'study',
    malayalamMeaning: 'പഠിക്കുക',
    willPos: 'പഠിക്കും',
    willNeg: 'പഠിക്കില്ല',
    willQ: 'പഠിക്കുമോ?',
    shouldPos: 'പഠിക്കണം',
    shouldNeg: 'പഠിക്കരുത്',
    shouldQ: 'പഠിക്കണോ?',
    needStem: 'പഠിക്കേണ്ട കാര്യം',
    canInf: 'പഠിക്കാൻ',
  },
  {
    baseForm: 'work',
    malayalamMeaning: 'ജോലി ചെയ്യുക',
    willPos: 'ജോലി ചെയ്യും',
    willNeg: 'ജോലി ചെയ്യില്ല',
    willQ: 'ജോലി ചെയ്യുമോ?',
    shouldPos: 'ജോലി ചെയ്യണം',
    shouldNeg: 'ജോലി ചെയ്യരുത്',
    shouldQ: 'ജോലി ചെയ്യണോ?',
    needStem: 'ജോലി ചെയ്യേണ്ട കാര്യം',
    canInf: 'ജോലി ചെയ്യാൻ',
  },
  {
    baseForm: 'play',
    malayalamMeaning: 'കളിക്കുക',
    willPos: 'കളിക്കും',
    willNeg: 'കളിക്കില്ല',
    willQ: 'കളിക്കുമോ?',
    shouldPos: 'കളിക്കണം',
    shouldNeg: 'കളിക്കരുത്',
    shouldQ: 'കളിക്കണോ?',
    needStem: 'കളിക്കേണ്ട കാര്യം',
    canInf: 'കളിക്കാൻ',
  },
  {
    baseForm: 'speak',
    malayalamMeaning: 'സംസാരിക്കുക',
    willPos: 'സംസാരിക്കും',
    willNeg: 'സംസാരിക്കില്ല',
    willQ: 'സംസാരിക്കുമോ?',
    shouldPos: 'സംസാരിക്കണം',
    shouldNeg: 'സംസാരിക്കരുത്',
    shouldQ: 'സംസാരിക്കണോ?',
    needStem: 'സംസാരിക്കേണ്ട കാര്യം',
    canInf: 'സംസാരിക്കാൻ',
  },
  {
    baseForm: 'write',
    malayalamMeaning: 'എഴുതുക',
    willPos: 'എഴുതും',
    willNeg: 'എഴുതില്ല',
    willQ: 'എഴുതുമോ?',
    shouldPos: 'എഴുതണം',
    shouldNeg: 'എഴുതരുത്',
    shouldQ: 'എഴുതണോ?',
    needStem: 'എഴുതേണ്ട കാര്യം',
    canInf: 'എഴുതാൻ',
  },
  {
    baseForm: 'read',
    malayalamMeaning: 'വായിക്കുക',
    willPos: 'വായിക്കും',
    willNeg: 'വായിക്കില്ല',
    willQ: 'വായിക്കുമോ?',
    shouldPos: 'വായിക്കണം',
    shouldNeg: 'വായിക്കരുത്',
    shouldQ: 'വായിക്കണോ?',
    needStem: 'വായിക്കേണ്ട കാര്യം',
    canInf: 'വായിക്കാൻ',
  },
  {
    baseForm: 'buy',
    malayalamMeaning: 'വാങ്ങുക',
    willPos: 'വാങ്ങും',
    willNeg: 'വാങ്ങില്ല',
    willQ: 'വാങ്ങുമോ?',
    shouldPos: 'വാങ്ങണം',
    shouldNeg: 'വാങ്ങരുത്',
    shouldQ: 'വാങ്ങണോ?',
    needStem: 'വാങ്ങേണ്ട കാര്യം',
    canInf: 'വാങ്ങാൻ',
  },
  {
    baseForm: 'eat',
    malayalamMeaning: 'കഴിക്കുക',
    willPos: 'കഴിക്കും',
    willNeg: 'കഴിക്കില്ല',
    willQ: 'കഴിക്കുമോ?',
    shouldPos: 'കഴിക്കണം',
    shouldNeg: 'കഴിക്കരുത്',
    shouldQ: 'കഴിക്കണോ?',
    needStem: 'കഴിക്കേണ്ട കാര്യം',
    canInf: 'കഴിക്കാൻ',
  },
  {
    baseForm: 'give',
    malayalamMeaning: 'കൊടുക്കുക',
    willPos: 'കൊടുക്കും',
    willNeg: 'കൊടുക്കില്ല',
    willQ: 'കൊടുക്കുമോ?',
    shouldPos: 'കൊടുക്കണം',
    shouldNeg: 'കൊടുക്കരുത്',
    shouldQ: 'കൊടുക്കണോ?',
    needStem: 'കൊടുക്കേണ്ട കാര്യം',
    canInf: 'കൊടുക്കാൻ',
  },
  {
    baseForm: 'take',
    malayalamMeaning: 'എടുക്കുക',
    willPos: 'എടുക്കും',
    willNeg: 'എടുക്കില്ല',
    willQ: 'എടുക്കുമോ?',
    shouldPos: 'എടുക്കണം',
    shouldNeg: 'എടുക്കരുത്',
    shouldQ: 'എടുക്കണോ?',
    needStem: 'എടുക്കേണ്ട കാര്യം',
    canInf: 'എടുക്കാൻ',
  },
  {
    baseForm: 'watch',
    malayalamMeaning: 'കാണുക',
    willPos: 'കാണും',
    willNeg: 'കാണില്ല',
    willQ: 'കാണുമോ?',
    shouldPos: 'കാണണം',
    shouldNeg: 'കാണരുത്',
    shouldQ: 'കാണണോ?',
    needStem: 'കാണേണ്ട കാര്യം',
    canInf: 'കാണാൻ',
  },
  {
    baseForm: 'learn',
    malayalamMeaning: 'പഠിച്ചെടുക്കുക',
    willPos: 'പഠിച്ചെടുക്കും',
    willNeg: 'പഠിച്ചെടുക്കില്ല',
    willQ: 'പഠിച്ചെടുക്കുമോ?',
    shouldPos: 'പഠിച്ചെടുക്കണം',
    shouldNeg: 'പഠിച്ചെടുക്കരുത്',
    shouldQ: 'പഠിച്ചെടുക്കണോ?',
    needStem: 'പഠിച്ചെടുക്കേണ്ട കാര്യം',
    canInf: 'പഠിച്ചെടുക്കാൻ',
  },
]);

export const INITIAL_BOXES = Object.freeze([
  {
    code: 'will',
    title: 'WILL Box',
    description: 'Future intention and prediction patterns using will.',
    auxiliaries: ['will'],
    sortOrder: 1,
    patternCount: 4,
    fixedDimensions: ['auxiliary', 'subject', 'verb'],
    shuffledDimensions: ['polarity', 'questionForm', 'whWords'],
    linguisticDimensions: {
      polarity: ['affirmative', 'negative'],
      questionForm: ['yes_no', 'wh_when'],
      whWords: ['when'],
      tenseAspect: 'future_simple',
    },
  },
  {
    code: 'should',
    title: 'SHOULD Box',
    description: 'Advice, obligation, and expectation patterns using should.',
    auxiliaries: ['should'],
    sortOrder: 2,
    patternCount: 4,
    fixedDimensions: ['auxiliary', 'subject', 'verb'],
    shuffledDimensions: ['polarity', 'questionForm', 'whWords'],
    linguisticDimensions: {
      polarity: ['affirmative', 'negative'],
      questionForm: ['yes_no', 'wh_when'],
      whWords: ['when'],
      tenseAspect: 'modal_obligation',
    },
  },
  {
    code: 'need',
    title: 'NEED Box',
    description: 'Necessity negation and question patterns using need.',
    auxiliaries: ['need'],
    sortOrder: 3,
    patternCount: 2,
    fixedDimensions: ['auxiliary', 'subject', 'verb'],
    shuffledDimensions: ['polarity', 'questionForm'],
    linguisticDimensions: {
      polarity: ['negative'],
      questionForm: ['yes_no'],
      tenseAspect: 'modal_necessity',
    },
  },
  {
    code: 'can',
    title: 'CAN Box',
    description: 'Ability and possibility patterns using can.',
    auxiliaries: ['can'],
    sortOrder: 4,
    patternCount: 4,
    fixedDimensions: ['auxiliary', 'subject', 'verb'],
    shuffledDimensions: ['polarity', 'questionForm', 'whWords'],
    linguisticDimensions: {
      polarity: ['affirmative', 'negative'],
      questionForm: ['yes_no', 'wh_when'],
      whWords: ['when'],
      tenseAspect: 'modal_ability',
    },
  },
]);

const WILL_LEVEL1_AUDIO = Object.freeze({
  'will-affirmative': '/audio/will-affirmative.mp3',
  'will-negative': '/audio/will-negative.mp3',
  'will-question': '/audio/will-question.mp3',
  'will-when-question': '/audio/will-when-question.mp3',
});

function buildAliases(answerList, subject) {
  if (!subject.spokenAliases?.length) return [];
  const aliases = [];
  const subPattern = new RegExp(`\\b${subject.label}\\b`, 'giu');
  for (const text of answerList) {
    for (const spoken of subject.spokenAliases) {
      aliases.push(text.replace(subPattern, spoken));
    }
  }
  return Array.from(new Set(aliases));
}

function buildExercisesForCombination({ boxCode, level, subject, verb }) {
  const sEn = subject.label;
  const sLower = subject.code === 'i' ? 'I' : subject.label.toLowerCase();
  const sNomMl = subject.malayalamLabel;
  const sDatMl = subject.malayalamDative;
  const v = verb.baseForm;
  const prefix = level === 1 ? boxCode : `${boxCode}-l${level}-${subject.code}-${v}`;
  const isAnchor = level === 1 && subject.code === 'he' && v === 'come';
  const subjectContext = isAnchor && (boxCode === 'need' || boxCode === 'can') ? 'HE' : null;

  const makeExercise = (suffix, position, label, prompt, answer, acceptedAnswers, extraMeta) => {
    const code = `${prefix}-${suffix}`;
    const allAccepted = [answer, ...acceptedAnswers];
    const recognitionAliases = buildAliases(allAccepted, subject);
    return {
      code,
      position,
      label,
      prompt,
      answer,
      acceptedAnswers,
      recognitionAliases,
      audioUrl: isAnchor ? WILL_LEVEL1_AUDIO[code] || null : null,
      metadata: {
        box: boxCode,
        auxiliary: boxCode,
        subject: subject.code,
        verb: v,
        minLevel: level,
        tier: level,
        subjectContext,
        ...extraMeta,
      },
    };
  };

  if (boxCode === 'will') {
    return [
      makeExercise(
        'affirmative',
        1,
        'Affirmative',
        `${sNomMl} ${verb.willPos}`,
        `${sEn} will ${v}.`,
        [`${sEn}'ll ${v}.`],
        { sentenceType: 'affirmative', polarity: 'positive', whWord: null },
      ),
      makeExercise(
        'negative',
        2,
        'Negative',
        `${sNomMl} ${verb.willNeg}`,
        `${sEn} won't ${v}.`,
        [`${sEn} will not ${v}.`],
        { sentenceType: 'negative', polarity: 'negative', whWord: null },
      ),
      makeExercise(
        'question',
        3,
        'Question',
        `${sNomMl} ${verb.willQ}`,
        `Will ${sLower} ${v}?`,
        [],
        { sentenceType: 'question', polarity: 'positive', whWord: null },
      ),
      makeExercise(
        'when-question',
        4,
        'When question',
        `${sNomMl} എപ്പോൾ ${verb.willPos}?`,
        `When will ${sLower} ${v}?`,
        [],
        { sentenceType: 'when-question', polarity: 'positive', whWord: 'when' },
      ),
    ];
  }

  if (boxCode === 'should') {
    return [
      makeExercise(
        'affirmative',
        1,
        'Affirmative',
        `${sNomMl} ${verb.shouldPos}`,
        `${sEn} should ${v}.`,
        [],
        { sentenceType: 'affirmative', polarity: 'positive', whWord: null },
      ),
      makeExercise(
        'negative',
        2,
        'Negative',
        `${sNomMl} ${verb.shouldNeg}`,
        `${sEn} shouldn't ${v}.`,
        [`${sEn} should not ${v}.`],
        { sentenceType: 'negative', polarity: 'negative', whWord: null },
      ),
      makeExercise(
        'question',
        3,
        'Question',
        `${sNomMl} ${verb.shouldQ}`,
        `Should ${sLower} ${v}?`,
        [],
        { sentenceType: 'question', polarity: 'positive', whWord: null },
      ),
      makeExercise(
        'when-question',
        4,
        'When question',
        `${sNomMl} എപ്പോൾ ${verb.shouldPos}?`,
        `When should ${sLower} ${v}?`,
        [],
        { sentenceType: 'when-question', polarity: 'positive', whWord: 'when' },
      ),
    ];
  }

  if (boxCode === 'need') {
    const negPrompt = isAnchor ? `${verb.needStem} ഇല്ല` : `${sDatMl} ${verb.needStem} ഇല്ല`;
    const qPrompt = isAnchor ? `${verb.needStem} ഉണ്ടോ?` : `${sDatMl} ${verb.needStem} ഉണ്ടോ?`;
    const doAux = subject.thirdPersonSingular ? 'does' : 'do';
    const doAuxCap = subject.thirdPersonSingular ? 'Does' : 'Do';
    const dontAux = subject.thirdPersonSingular ? "doesn't" : "don't";

    return [
      makeExercise(
        'negative',
        1,
        'Negative',
        negPrompt,
        `${sEn} needn't ${v}.`,
        [
          `${sEn} need not ${v}.`,
          `${sEn} ${dontAux} need to ${v}.`,
          `${sEn} ${doAux} not need to ${v}.`,
        ],
        { sentenceType: 'negative', polarity: 'negative', whWord: null },
      ),
      makeExercise(
        'question',
        2,
        'Question',
        qPrompt,
        `Need ${sLower} ${v}?`,
        [`${doAuxCap} ${sLower} need to ${v}?`],
        { sentenceType: 'question', polarity: 'positive', whWord: null },
      ),
    ];
  }

  // CAN Box (4 combinations)
  const mlPrefix = isAnchor ? '' : `${sDatMl} `;
  return [
    makeExercise(
      'affirmative',
      1,
      'Affirmative',
      `${mlPrefix}${verb.canInf} പറ്റും`,
      `${sEn} can ${v}.`,
      [],
      { sentenceType: 'affirmative', polarity: 'positive', whWord: null },
    ),
    makeExercise(
      'negative',
      2,
      'Negative',
      `${mlPrefix}${verb.canInf} പറ്റില്ല`,
      `${sEn} can't ${v}.`,
      [`${sEn} cannot ${v}.`, `${sEn} can not ${v}.`],
      { sentenceType: 'negative', polarity: 'negative', whWord: null },
    ),
    makeExercise(
      'question',
      3,
      'Question',
      `${mlPrefix}${verb.canInf} പറ്റുമോ?`,
      `Can ${sLower} ${v}?`,
      [],
      { sentenceType: 'question', polarity: 'positive', whWord: null },
    ),
    makeExercise(
      'when-question',
      4,
      'When question',
      `${mlPrefix}എപ്പോൾ ${verb.canInf} പറ്റും?`,
      `When can ${sLower} ${v}?`,
      [],
      { sentenceType: 'when-question', polarity: 'positive', whWord: 'when' },
    ),
  ];
}

export function buildInitialFourBoxCurriculum() {
  const subjectByCode = new Map(INITIAL_SUBJECTS.map((s) => [s.code, s]));
  const verbByBase = new Map(INITIAL_VERBS.map((v) => [v.baseForm, v]));
  const combinations = [];

  for (const box of INITIAL_BOXES) {
    // Level 1: HE + COME
    const he = subjectByCode.get('he');
    const come = verbByBase.get('come');
    combinations.push({
      boxCode: box.code,
      level: 1,
      subjectCode: he.code,
      verbBaseForm: come.baseForm,
      title: `${box.code.toUpperCase()} Level 1 — HE + COME`,
      exercises: buildExercisesForCombination({
        boxCode: box.code,
        level: 1,
        subject: he,
        verb: come,
      }),
    });

    // Level 2: Other 8 approved subjects + COME
    for (const subject of INITIAL_SUBJECTS) {
      if (subject.code === 'he') continue;
      combinations.push({
        boxCode: box.code,
        level: 2,
        subjectCode: subject.code,
        verbBaseForm: come.baseForm,
        title: `${box.code.toUpperCase()} Level 2 — ${subject.label.toUpperCase()} + COME`,
        exercises: buildExercisesForCombination({
          boxCode: box.code,
          level: 2,
          subject,
          verb: come,
        }),
      });
    }

    // Level 3: Approved combinations across all 14 verbs and varied subjects
    INITIAL_VERBS.forEach((verb, verbIdx) => {
      const primarySubject = INITIAL_SUBJECTS[verbIdx % INITIAL_SUBJECTS.length];
      const secondarySubject = INITIAL_SUBJECTS[(verbIdx + 4) % INITIAL_SUBJECTS.length];
      for (const subject of [primarySubject, secondarySubject]) {
        if (verb.baseForm === 'come') continue;
        combinations.push({
          boxCode: box.code,
          level: 3,
          subjectCode: subject.code,
          verbBaseForm: verb.baseForm,
          title: `${box.code.toUpperCase()} Level 3 — ${subject.label.toUpperCase()} + ${verb.baseForm.toUpperCase()}`,
          exercises: buildExercisesForCombination({
            boxCode: box.code,
            level: 3,
            subject,
            verb,
          }),
        });
      }
    });
  }

  return {
    subjects: INITIAL_SUBJECTS,
    verbs: INITIAL_VERBS,
    boxes: INITIAL_BOXES,
    combinations,
  };
}
