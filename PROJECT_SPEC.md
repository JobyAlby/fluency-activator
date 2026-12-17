# FLUENCY ACTIVATOR
## The 100 Fluency Boxes Method
### Android-First Application — Master Development Specification

> **Implementation Status (as of 2026-12-17):** Android v1 **Milestones 1–8** are implemented in code and locally verified for authorized **Boxes 1–4 (`WILL`, `SHOULD`, `NEED`, `CAN`)** across **Levels 1–6** (`64/64` automated tests passing, Next.js production build verified, Android Expo JS bundle exported, PostgreSQL backup verified). Physical Android device QA on a fresh native build, live Dokploy deployment, Cloudflare R2 / live Gemini TTS credential validation, and Google Play release remain owner-gated. Boxes 5–100 and iOS remain deferred. See [`PROJECT_STATUS.md`](./PROJECT_STATUS.md) and [`docs/PRODUCTION_READINESS.md`](./docs/PRODUCTION_READINESS.md) for full details.

---

# 1. ROLE AND OBJECTIVE

Act as a senior mobile application engineer, full-stack architect, educational technology specialist, UI/UX designer and security engineer.

Build a premium, production-oriented English-speaking learning platform called:

**FLUENCY ACTIVATOR — THE 100 FLUENCY BOXES METHOD**

The application helps Malayalam-speaking students develop the ability to construct English sentences independently, accurately and automatically through a progressive, pattern-based learning methodology.

This is NOT:

- A conventional grammar-learning application.
- A vocabulary memorization application.
- A generic learning management system.
- A Duolingo clone.
- An AI chatbot disguised as an educational application.

The Fluency Box methodology is the central intellectual identity of the product.

The technology must support the teaching methodology rather than replace it.

---

# 2. SOURCE OF TRUTH

Before implementation:

- Inspect the current workspace.
- Read `phase1_specification.md` if present.
- Review any supplied original Fluency Activator teaching material.
- Treat original Malayalam expressions and approved box definitions as authoritative.
- Apply the final architectural and functional decisions in this master prompt.
- Update the existing specification in place where previous decisions conflict with this prompt.

The previously proposed student-facing Next.js PWA architecture is superseded by the Android-first React Native architecture described here.

Only Boxes 1–4 are authorized for initial implementation.

The remaining boxes will be supplied by the project owner later.

Do not automatically extract or implement additional boxes from reference PDFs.

Do not implement stories, reading passages, mind maps, phrasal verb lessons or supplementary material from the PDFs.

Concentrate exclusively on Fluency Boxes and their associated learning activities.

Do not invent the remaining curriculum.

---

# 3. PRODUCT ARCHITECTURE

Develop the platform as three coordinated components.

## A. Student Mobile Application

Build using React Native and Expo.

- Android-first development.
- Cross-platform-compatible architecture.
- Future iOS support without rewriting the application.
- Native speech recognition.
- Native audio playback.
- Mobile-first learning experience.
- APK distribution for early testing.
- Google Play distribution after production validation.

Do not build the student application as a WebView wrapper around a website.

## B. Administrator Web Application

Build using Next.js.

The administrator dashboard manages:

- Students.
- Course enrollment.
- Fluency Boxes.
- Sentence patterns.
- Subjects and verbs.
- Learning content.
- Audio generation.
- Assessment configuration.
- Student performance.
- Revision analytics.

## C. Shared Backend

The mobile app and administrator dashboard must communicate with one authoritative backend and database.

All curriculum rules, answer evaluation, progress calculations, assessment validation and authorization must remain server-controlled.

Do not duplicate the learning engine between mobile and web.

The mobile application must never connect directly to PostgreSQL or contain private Gemini credentials.

---

# 4. APPROVED TECHNOLOGY STACK

## Mobile Application

- React Native.
- Expo SDK.
- Expo Router.
- TypeScript with strict mode.
- React Native StyleSheet and a custom design-token system.
- NativeWind only if it provides a clear implementation benefit.
- React Native Reanimated.
- React Native Gesture Handler.
- expo-audio.
- expo-haptics.
- expo-secure-store.
- expo-font.
- expo-speech-recognition or another verified, compatible native speech recognition implementation.
- TanStack Query for server state.
- Zustand only where persistent application state requires it.
- expo-sqlite or another appropriate local caching solution when required.

The native speech recognition module must be validated before committing to the complete mobile implementation.

Use custom Expo development builds where native modules require them.

Do not assume that Expo Go supports all required native functionality.

## Administrator Web Application

- Next.js App Router.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Motion.
- Lucide icons.
- React Hook Form.
- Zod.
- Recharts.
- ExcelJS or an appropriate spreadsheet parsing library.

## Backend

- Next.js Route Handlers.
- REST API with versioned endpoints.
- Modular server-side service layer.
- Better Auth with verified React Native/Expo integration.
- PostgreSQL, maintaining compatibility with versions 15–17.
- Prisma ORM.
- Zod validation.
- Secure role-based authorization.

## Audio and Background Processing

- Google Gemini TTS.
- Official `@google/genai` SDK.
- FFmpeg.
- Cloudflare R2.
- S3-compatible storage abstraction.
- Local filesystem storage for development.
- pg-boss PostgreSQL-backed job queue.
- Dedicated Node.js worker process.

## Testing

- Vitest for shared learning logic and backend tests.
- React Native Testing Library for mobile components.
- Compatible mobile unit-testing framework.
- Playwright for the administrator dashboard.
- Maestro or another appropriate Android end-to-end testing framework.
- Physical Android device validation.
- Permanent curriculum regression tests.

## Infrastructure

- Docker.
- Docker Compose.
- Dokploy-compatible deployment.
- Ubuntu VPS.
- Traefik.
- Cloudflare DNS and CDN.
- Cloudflare R2.
- Better Stack-compatible monitoring.
- Automated off-site database backups.

Select and verify mutually compatible, supported dependency versions.

Pin versions in lockfiles.

Do not introduce unnecessary microservices, Redis, Kubernetes, LangChain, vector databases or mandatory AI agents.

### Reconciled Implementation Stack (Android v1, 2026-12-17)

The implemented v1 codebase adheres to the core platform boundaries above with the following verified choices:

- **Mobile (`apps/mobile`, `@fluency/mobile`):** JavaScript/ESM on Expo SDK `~54.0.0`, React `19.1.0`, React Native `0.81.5`, custom `StyleSheet` + Fluency Box Studio design-token system (`apps/mobile/src/theme.js`), 5-tab navigation + modal learning/speaking flows in `apps/mobile/App.js`, `expo-audio`, `expo-speech-recognition`, `expo-secure-store`, `expo-haptics`, `expo-font` (`NotoSansMalayalam.ttf`, `PlusJakartaSans.ttf`), and `@better-auth/expo`.
- **Backend & Admin Studio (`apps/api`, `@fluency/api`):** Next.js `16.5.0` App Router (`--webpack`), React `19.2.3`, Prisma `6.19.3`, PostgreSQL `16`, Better Auth `^1.7.30`, `pg-boss` `^12.42.1`, `exceljs` `^4.4.0` (with `.npmrc` `public-hoist-pattern[]=*readable-stream*`), `@google/genai`, `@aws-sdk/client-s3`, `lucide-react`, and `zod`.
- **Testing:** Built-in Node.js test runner (`node --test --test-isolation=none`) executing `64` automated learning, API, mobile helper, security, and curriculum golden regression tests. Playwright (Admin E2E) and Maestro (Android E2E) remain deferred until staging and physical-device QA.

---

# 5. MONOREPO ARCHITECTURE

Use a maintainable pnpm workspace monorepo.

Suggested structure:

```text
fluency-activator/
├── apps/
│   ├── mobile/
│   │   └── React Native + Expo
│   ├── web/
│   │   └── Next.js Admin Dashboard + API
│   └── worker/
│       └── Background Audio Processing
│
├── packages/
│   ├── learning-engine/
│   ├── database/
│   ├── api-contracts/
│   ├── validation/
│   ├── design-tokens/
│   └── configuration/
│
├── tests/
│   ├── curriculum/
│   ├── integration/
│   └── e2e/
│
├── phase1_specification.md
├── pnpm-workspace.yaml
├── docker-compose.yml
├── package.json
└── .env.example
```

This structure is a recommendation, not a requirement to create empty packages prematurely.

Create packages as functionality requires them.

Keep server-only modules inaccessible to mobile application bundles.

Share API contracts, validation schemas, public types and design tokens where appropriate.

> **Implemented Layout (2026-12-17):** `apps/api` (unified Next.js API + Admin Studio + Prisma schema/migrations + `scripts/audio-worker.mjs`), `apps/mobile` (Expo Android client), `packages/learning` (shared evaluation, controlled shuffling, and mastery logic), `curriculum` (authoritative Boxes 1–4 datasets and golden tests), `scripts/ops` (PostgreSQL backup/restore), and `docs` (`PRODUCTION_READINESS.md`).

---

# 6. ORIGINAL FLUENCY BOX METHODOLOGY

A Fluency Box contains a defined collection of Malayalam expressions and their corresponding English sentence construction patterns.

Students learn the relationship between these patterns and practise producing English sentences independently.

The objective is automatic sentence construction, not memorization of isolated answers.

## Malayalam Requirements

Use natural, everyday conversational Malayalam.

Preserve original teaching expressions such as:

- വരും
- വരില്ല
- വരുമോ?
- വരണം
- വരരുത്
- വരണോ?
- വരേണ്ട കാര്യം ഇല്ല
- വരേണ്ട കാര്യം ഉണ്ടോ?
- വരാൻ പറ്റും
- വരാൻ പറ്റില്ല
- വരാൻ പറ്റുമോ?

Do not unnecessarily replace conversational expressions with formal Malayalam equivalents.

Use administrator-approved content exclusively.

AI-generated Malayalam must never be automatically published.

---

# 7. INITIAL FOUR FLUENCY BOXES

## Box 1 — WILL

Four combinations:

| Malayalam | English |
|---|---|
| അവൻ വരും | He will come. |
| അവൻ വരില്ല | He won't come. |
| അവൻ വരുമോ? | Will he come? |
| അവൻ എപ്പോൾ വരും? | When will he come? |

## Box 2 — SHOULD

Four combinations:

| Malayalam | English |
|---|---|
| അവൻ വരണം | He should come. |
| അവൻ വരരുത് | He shouldn't come. |
| അവൻ വരണോ? | Should he come? |
| അവൻ എപ്പോൾ വരണം? | When should he come? |

## Box 3 — NEED

Two combinations:

| Malayalam | English |
|---|---|
| വരേണ്ട കാര്യം ഇല്ല | He needn't come. |
| വരേണ്ട കാര്യം ഉണ്ടോ? | Need he come? |

Support administrator-approved alternatives, including:

- He doesn't need to come.
- Does he need to come?

Do not force NEED into a four-combination structure.

## Box 4 — CAN

Four combinations:

| Malayalam | English |
|---|---|
| വരാൻ പറ്റും | He can come. |
| വരാൻ പറ്റില്ല | He can't come. |
| വരാൻ പറ്റുമോ? | Can he come? |
| എപ്പോൾ വരാൻ പറ്റും? | When can he come? |

During HE-only practice, preserve the original anchor expressions with clear session-level subject context.

During mixed-subject exercises, use explicit Malayalam subjects wherever required to eliminate ambiguity.

For example:

- എനിക്ക് വരാൻ പറ്റും — I can come.
- അവന് വരാൻ പറ്റും — He can come.
- അവൾക്ക് വരാൻ പറ്റും — She can come.

## Negative Questions

Negative questions are excluded from the currently approved four-box exercise curriculum.

However, the database and learning engine must support administrator-defined negative-question combinations in future content.

Do not permanently prohibit them at the architectural level.

## Future Boxes

Future boxes may contain:

- Multiple auxiliaries.
- Different numbers of sentence combinations.
- Subject-dependent constructions.
- Different verb forms.
- Objects.
- Adjectives.
- Locations.
- Quantities.
- Singular and plural structures.
- Connecting expressions.
- Multiple clauses.
- Combinations of previously learned patterns.

Do not assume every future Fluency Box represents exactly one auxiliary.

Do not implement the remaining boxes until their original content is supplied and approved.

---

# 8. SIX-LEVEL LEARNING SYSTEM

The following progression is final for the initial four boxes.

## LEVEL 1 — EASY

One subject + one verb + one box.

Fixed:

- Subject: HE.
- Main verb: COME.
- Selected Fluency Box.

Shuffle:

- Applicable sentence combinations.

Example for WILL:

- അവൻ വരും — He will come.
- അവൻ വരില്ല — He won't come.
- അവൻ വരുമോ? — Will he come?
- അവൻ എപ്പോൾ വരും? — When will he come?

The student learns the fundamental sentence patterns without additional complexity.

## LEVEL 2 — EASY PLUS

Different subjects + same verb + same box.

Fixed:

- Main verb: COME.
- Selected Fluency Box.

Shuffle:

- Subject.
- Applicable sentence combinations.

Approved initial subject bank:

- I.
- We.
- You.
- They.
- He.
- She.
- It.
- John.
- Mary.

Use natural subject-specific Malayalam forms.

Examples for WILL:

- ഞാൻ വരും — I will come.
- അവൾ വരുമോ? — Will she come?
- ജോൺ വരില്ല — John won't come.
- അവർ എപ്പോൾ വരും? — When will they come?

The student must adapt the pattern to different subjects.

## LEVEL 3 — INTERMEDIATE

Different subjects + different verbs + same box.

Fixed:

- Selected Fluency Box.

Shuffle:

- Subject.
- Main verb.
- Applicable sentence combinations.

Approved verbs may include:

- Come.
- Go.
- Study.
- Work.
- Play.
- Speak.
- Write.
- Read.
- Buy.
- Eat.
- Give.
- Take.
- Watch.
- Learn.

Only use administrator-approved combinations.

The student must independently apply the selected box to different actions.

## LEVEL 4 — DIFFICULT

Mixed boxes + same subject + same verb.

Fixed:

- Subject: HE.
- Main verb: COME.

Shuffle:

- Fluency Box.
- Auxiliary or applicable sentence pattern.
- Sentence combination.

Example sequence:

1. അവൻ വരും — He will come.
2. അവൻ വരണോ? — Should he come?
3. അവന് വരാൻ പറ്റില്ല — He can't come.
4. അവൻ എപ്പോൾ വരും? — When will he come?
5. അവന് വരേണ്ട കാര്യം ഇല്ല — He needn't come.
6. അവന് വരാൻ പറ്റുമോ? — Can he come?

Do not introduce different subjects at this level.

The purpose is to isolate the student's ability to distinguish between different Fluency Boxes.

Hide the box identity before the student answers.

## LEVEL 5 — ADVANCED

Mixed boxes + different subjects + same verb.

Fixed:

- Main verb: COME.

Shuffle:

- Subject.
- Fluency Box.
- Auxiliary or applicable sentence pattern.
- Sentence combination.

Example sequence:

1. ഞാൻ വരും — I will come.
2. അവൾ വരണോ? — Should she come?
3. ജോണിന് വരാൻ പറ്റില്ല — John can't come.
4. അവർ എപ്പോൾ വരും? — When will they come?
5. മേരിക്ക് വരേണ്ട കാര്യം ഇല്ല — Mary needn't come.
6. നിനക്ക് വരാൻ പറ്റുമോ? — Can you come?

The student must identify the appropriate subject, box and sentence structure independently.

Hide structural hints before answering.

## LEVEL 6 — MASTERY

Mixed boxes + different subjects + different verbs.

Shuffle:

- Subject.
- Fluency Box.
- Auxiliary or applicable sentence pattern.
- Main verb.
- Sentence combination.

Example sequence:

1. ഞാൻ പോകും — I will go.
2. അവൾ പഠിക്കണോ? — Should she study?
3. ജോണിന് കളിക്കാൻ പറ്റില്ല — John can't play.
4. അവർ എപ്പോൾ വരും? — When will they come?
5. മേരിക്ക് ജോലി ചെയ്യേണ്ട കാര്യം ഇല്ല — Mary needn't work.

Examples beyond the supplied anchor content require content approval before publication.

This is the highest difficulty level.

The student must construct complete English sentences without knowing which Fluency Box is required.

## Final Level Matrix

| Level | Subject | Box/Auxiliary | Verb | Sentence Type |
|---|---|---|---|---|
| Easy | HE only | Fixed | COME only | Shuffle |
| Easy Plus | Shuffle | Fixed | COME only | Shuffle |
| Intermediate | Shuffle | Fixed | Shuffle | Shuffle |
| Difficult | HE only | Shuffle | COME only | Shuffle |
| Advanced | Shuffle | Shuffle | COME only | Shuffle |
| Mastery | Shuffle | Shuffle | Shuffle | Shuffle |

This distinction must be preserved.

For future boxes with different linguistic structures, support configurable box-specific learning dimensions without altering the approved initial progression.

---

# 9. CONTROLLED QUESTION SHUFFLING ENGINE

Do not implement ordinary random selection as the complete question-selection strategy.

Build a reusable controlled-randomization engine.

Every eligible exercise may have metadata identifying:

- Box.
- Auxiliary.
- Sentence combination.
- Sentence type.
- Polarity.
- Subject.
- Verb.
- WH-word.
- Additional box-specific linguistic dimensions.

Only administrator-approved exercises can enter the question pool.

## Consecutive Question Rules

For Levels 4–6, avoid repeating the same Fluency Box or auxiliary consecutively whenever possible.

For all levels:

- Avoid identical consecutive prompts.
- Avoid consecutive repetition of the same sentence type where possible.

For Levels 2, 3, 5 and 6:

- Avoid repeating the same subject consecutively where possible.

For Levels 3 and 6:

- Avoid repeating the same verb consecutively where possible.

For Level 5, attempt to change the subject, auxiliary and sentence type simultaneously between consecutive questions.

For Level 6, attempt to change all applicable dimensions simultaneously.

For Level 4, never change the fixed HE subject or COME verb.

## Balanced Distribution

Do not let randomization produce disproportionate practice of one box or combination.

Ensure:

- Balanced box coverage.
- Balanced sentence-combination coverage.
- Appropriate subject distribution.
- Appropriate verb distribution.
- Weakness-aware revision.
- Controlled unpredictability.

Use randomized candidate selection with coverage tracking, recent-history penalties and bounded constraint relaxation.

Do not introduce a predictable repeating cycle.

## Constraint Priority

Apply constraints in the following order:

1. Content correctness and publication eligibility.
2. Current level restrictions.
3. Required curriculum coverage.
4. Identical-prompt repetition prevention.
5. Consecutive box and sentence-type diversity.
6. Subject and verb diversity.
7. Revision weighting.

If the eligible pool is too small, relax diversity preferences gracefully.

Never relax grammatical correctness, published-content eligibility or mandatory level restrictions.

The engine must terminate safely even when no candidate satisfies every preferred diversity condition.

## Cumulative Learning

Support `minLevel` eligibility.

Recommended practice quotas:

- Level 1: 100% foundation exercises.
- Level 2/5: approximately 75% expanded-subject exercises and 25% foundation revision.
- Level 3/6: approximately 65% expanded-verb exercises, 20% expanded-subject revision and 15% foundation revision.
- Level 4: balanced foundation exercises across the four boxes.

Quotas must account for limited pools and integer rounding.

Formal assessments may use separately configured distributions to ensure required coverage.

---

# 10. LEARNING MODES

## Mode 1 — Learn the Box

Display the original teaching patterns in an interactive bilingual format.

Include:

- Box number.
- Box title.
- Malayalam expressions.
- English equivalents.
- Approved examples.
- Audio playback.
- Accessible comparison of sentence structures.

Preserve the visual relationship between patterns shown in the original teaching boxes.

On mobile, use responsive stacked rows or a readable compact comparison layout rather than an excessively wide table.

## Mode 2 — See and Speak

The central learning experience.

Flow:

1. Display a Malayalam sentence.
2. Student activates the microphone.
3. Student speaks the English equivalent.
4. Native speech recognition captures the response.
5. Backend evaluates the transcript.
6. Display concise feedback.
7. Reveal the approved English answer.
8. Play cached educational audio when appropriate.
9. Continue to the next question.

Provide independent typed fallback.

## Mode 3 — Listen and Repeat

- Play cached English audio.
- Allow the student to repeat.
- Display honest word-match feedback.
- Support replay.
- Adjustable playback speed.
- Available voice selection.

Do not present speech-recognition confidence as pronunciation accuracy.

## Mode 4 — Rapid Fire

- Short, fast-moving exercises.
- Configurable time limit.
- Controlled question shuffling.
- Response-time tracking.
- Correct and incorrect answer counts.
- Session results.

Do not confuse network or transcription latency with student hesitation.

## Mode 5 — Random Practice

- Controlled randomized exercises.
- Current level restrictions.
- Balanced question coverage.
- Previously incorrect exercises.
- Revision recommendations.

## Mode 6 — Mixed Box Challenge

- Levels 4–6.
- Mixed eligible boxes.
- Hidden box identity.
- No answer-revealing colours or icons before submission.
- Post-answer explanation.
- Confusion-pattern tracking.

---

# 11. NATIVE SPEECH RECOGNITION

Native speech recognition is a critical product dependency.

Create a platform-independent `SpeechRecognitionProvider` abstraction.

Initial implementation:

- Android native SpeechRecognizer through a compatible Expo native module.
- Future iOS implementation through the Apple Speech framework.

Use device-provided speech recognition rather than a mandatory metered cloud API.

Native speech recognition may use the operating system's online recognition services. Offline support and availability vary by device.

Do not assume it always operates locally or offline.

## Recognition Features

Support:

- Microphone permission requests.
- Recognition-service availability detection.
- Start and stop listening.
- Partial transcription.
- Final transcription.
- Cancellation.
- No-speech timeout.
- Recognition failures.
- Network failures.
- Recognition retries.
- Independent typed fallback.

Test en-IN and en-US recognition locales with actual Malayalam-speaking students.

Select appropriate defaults based on measured results.

## Audio Session Coordination

Implement reliable half-duplex audio handling.

- Stop recognition before playing educational audio.
- Prevent microphone capture of the app's own playback.
- Release audio resources correctly.
- Handle Android audio focus.
- Handle interruptions and application backgrounding.
- Handle headphone connection changes where practical.
- Resume microphone readiness after playback.

## Recognition Failures

Never mark a student incorrect solely because:

- The recognition service failed.
- Microphone permissions were denied.
- No recognition provider is available.
- A network error occurred.
- The recognition operation was interrupted.

Allow retry or typed fallback.

## Honest Feedback

Native speech recognition provides a transcript, not verified pronunciation scoring.

Do not claim:

- Phoneme-level pronunciation accuracy.
- Verified accent quality.
- Tamper-proof live speech.
- Certified conversational fluency.

Advanced pronunciation assessment is deferred.

---

# 12. ANSWER EVALUATION ENGINE

Build a deterministic TypeScript evaluation engine.

All authoritative evaluation must run server-side.

Routine answers must not require Gemini or another paid AI model.

## Normalization

Support:

- Case differences.
- Whitespace differences.
- Smart apostrophes.
- Appropriate punctuation differences.
- Approved contractions.

Examples:

- He will come / He'll come.
- He will not come / He won't come.
- He cannot come / He can't come.
- He should not come / He shouldn't come.
- He need not come / He needn't come.

Never normalize away meaningful differences between positive and negative sentences.

## Evaluation Results

Return structured feedback for:

- Exact match.
- Approved alternative.
- Recognized valid meaning with a different target pattern.
- Incorrect box or auxiliary.
- Incorrect subject.
- Incorrect main verb.
- Incorrect polarity.
- Incorrect word order.
- Incorrect WH-word.
- Incorrect verb form.
- Incomplete response.
- Unclassifiable response.

Allow multiple error categories where appropriate.

Do not claim semantic equivalence when deterministic rules cannot establish it.

Use learner-friendly feedback.

Example:

Expected: Will he come?

Student: He will come.

Feedback: "For this question, start with Will."

Avoid unnecessary grammatical jargon.

## Speech Recognition Aliases

Support administrator-approved proper-noun aliases.

Examples:

- Mary / Marie.
- John / Jon.

Rules:

- Apply only to recognized spoken responses.
- Restrict aliases to the appropriate linguistic position.
- Preserve the original transcript.
- Do not use unrestricted fuzzy matching.
- Never permit incorrect polarity, subject or verb through overly permissive matching.

---

# 13. PRACTICE AND FORMAL ASSESSMENT

Separate three activities.

## Guided Practice

- Hints permitted.
- Audio replay permitted.
- Answer reveal permitted.
- Word-tile exercises permitted.
- Revision activities.

Does not count toward independent formal mastery.

## Self-Evaluation

Students may speak aloud and check answers themselves.

Useful for practice but does not count toward formal mastery.

## Formal Assessment

- Independent spoken or typed answers.
- No word tiles.
- No structural hints.
- No revealing answers before submission.
- Server-controlled scoring.
- Immutable assessment history.

## Modality Separation

Track:

- Typed mastery.
- Spoken mastery.
- Level completion.
- Spoken mastery pending.

Allow independent typed or spoken assessments to unlock subsequent levels by default.

Word-tile exercises must not unlock levels.

Provide an administrator setting to require spoken mastery for unlocking.

Do not allow typed proficiency to inflate spoken mastery metrics.

---

# 14. MASTERY AND PROGRESSION

Default formal assessment session lengths:

- Level 1: 8 questions.
- Level 2: 12 questions.
- Level 3: 16 questions.
- Levels 4–6: configurable 16–20 questions.

Default mastery policy:

- 85% overall accuracy.
- 75% minimum per required combination.
- 75% minimum per box during combined learning.
- Two passed formal assessments.
- Sufficient assessed samples for every required category.

Use rolling assessment evidence where needed to establish statistically meaningful coverage.

Do not calculate a 75% per-combination threshold from only one or two samples and unintentionally impose a 100% accuracy requirement.

Define:

- Rounding rules.
- Minimum sample requirements.
- Assessment evidence windows.
- Combination coverage requirements.
- Policy precedence.
- Repeat-attempt handling.
- Behaviour after mastery policy changes.

All thresholds must be administrator-configurable.

Response speed may be tracked as an automaticity indicator but must not block progress by default.

## Unlocking Rules

- Level 2 unlocks after Level 1 mastery.
- Level 3 unlocks after Level 2 mastery.
- Level 4 unlocks after completing Levels 1–3 of all four initial boxes.
- Level 5 unlocks after Level 4 mastery.
- Level 6 unlocks after Level 5 mastery.

Support configurable BoxGroups for future curriculum expansion.

Do not require completion of all 100 future boxes before allowing mixed practice.

---

# 15. ASSESSMENT INTEGRITY

When the backend issues an assessment question:

- Generate an opaque question identifier.
- Associate it with the correct student and session.
- Bind it to an immutable exercise revision.
- Store authoritative assessment state server-side.

Do not expose before submission:

- Expected answers.
- Accepted alternatives.
- Answer audio URLs.
- Hidden box identifiers.
- Structural metadata.
- Answer-revealing colours or labels.

The client must not control grading, completion status or mastery calculations.

Prevent:

- Duplicate submissions.
- Unauthorized access.
- Replayed submissions.
- Invalid session progression.
- Client-controlled scoring.
- Cross-account data access.

Acknowledge that a device-generated transcript can be fabricated by a modified client.

Treat spoken mastery as an educational progress metric rather than a secure certification mechanism.

---

# 16. DATABASE AND CURRICULUM ARCHITECTURE

Design a normalized relational database supporting:

- User.
- Authentication accounts.
- Sessions.
- Enrollment.
- BoxGroup.
- FluencyBox.
- BoxCombination.
- Subject.
- Verb.
- Exercise.
- AcceptedAnswer.
- ExerciseRevision.
- AudioAsset.
- ExerciseAudioLink.
- AudioGenerationJob or required business-level job records.
- ApiUsageLedger.
- MasteryPolicy.
- UserLevelProgress.
- PracticeSession.
- IssuedSessionQuestion.
- SessionAttempt.
- UserExerciseStats.
- ImportBatch.
- AdminAuditLog.

Model names may be refined during implementation.

Requirements:

- Flexible combination counts.
- Multiple auxiliaries per box.
- Nullable subject and verb references where appropriate.
- Validated extensible linguistic metadata.
- Generic individual and combined progress tracking.
- Immutable exercise versions.
- Historical assessment integrity.
- Appropriate indexes and constraints.
- Transactional assessment completion.
- Reusable audio assets.
- Data archival and deletion policies.

Do not require every exercise to follow a rigid subject–auxiliary–verb structure.

Do not guarantee that unknown future boxes can never require architectural changes.

---

# 17. ZERO MANDATORY PAID AI CALLS DURING STUDENT USAGE

This is a non-negotiable requirement.

Student practice must use:

- Native device speech recognition.
- Deterministic TypeScript answer evaluation.
- PostgreSQL-backed curriculum.
- Pre-generated audio.
- Local audio caching where appropriate.
- Rule-based revision.
- Database-backed progress tracking.

Do not:

- Invoke Gemini for every student answer.
- Generate audio automatically when a student requests playback.
- Silently fall back to metered speech recognition.
- Use paid AI for routine revision recommendations.
- Require paid external AI subscriptions for learning.

The application must remain usable when:

- Gemini is unavailable.
- API quota is exhausted.
- The Gemini API key is missing.
- Paid generation is disabled.

When speech recognition is unavailable, allow typed practice.

When audio is unavailable, display text and inform the administrator rather than automatically generating replacement audio.

Hosting, storage, network, app-store and email costs may still exist.

Do not claim that the entire platform has zero operating costs.

---

# 18. GEMINI AUDIO GENERATION

Use Gemini TTS to generate clear American English educational recordings.

Audio generation is primarily an administrator-side activity.

## Storage Adapters

Support:

- `STORAGE_DRIVER=local`
- `STORAGE_DRIVER=s3`

Local filesystem storage for development.

Cloudflare R2 for production.

## Audio Generation Pipeline

1. Administrator requests generation.
2. Validate authorization and spending limits.
3. Calculate a deterministic cache key.
4. Check for an existing audio asset.
5. Reuse cached audio if present.
6. Queue missing generation work.
7. Generate audio through Gemini TTS.
8. Convert the output to compressed MP3 using FFmpeg.
9. Save to the configured storage provider.
10. Link the reusable audio asset to the relevant approved content.
11. Make the asset available to students.

## Cache Key

Include all meaningful generation parameters:

- Original English generation text.
- TTS provider.
- Model.
- Voice.
- Language.
- Speaking style.
- Speaking rate where supported.
- Output format.
- Conversion settings.

Do not use answer normalization in a manner that changes intended audio pronunciation or punctuation.

## Cost Controls

Initial configurable limits:

- 10,000 TTS characters per day.
- 100,000 TTS characters per month.
- Two concurrent audio-generation jobs.
- Maximum three retries for transient failures.
- Paid generation disabled by default.

Track provider-reported usage, estimated costs and financial limits separately from character counts.

Reserve budgets atomically before initiating concurrent requests.

Character limits alone do not guarantee zero provider billing.

## Background Worker

Use pg-boss.

Run a dedicated Node.js worker process.

Support:

- Persistent jobs.
- Retry limits.
- Job expiration.
- Crash recovery.
- Heartbeat monitoring where supported.
- Graceful shutdown.
- Duplicate prevention.
- Cache verification.
- Administrator retry controls.

Account for the possibility that an interrupted external request may be billed again if generation succeeded before persistence.

## Mobile Audio Cache

Cache frequently used recordings on the device.

Support:

- Reuse of previously downloaded audio.
- Version-aware invalidation.
- Bounded storage usage.
- Cache eviction.
- Preloading upcoming audio only where it does not reveal formal assessment answers.

Do not implement a complex offline synchronization system in the initial milestone.

---

# 19. AUTHENTICATION AND STUDENT ENROLLMENT

Use Better Auth with a verified Expo-compatible integration.

Support:

- Email/password authentication.
- Email verification.
- Password recovery.
- Secure sessions.
- Logout.
- Session revocation.

Enable Google Sign-In when valid OAuth configuration is provided.

Do not make Google OAuth mandatory for development.

Use secure mobile credential storage through expo-secure-store or the supported authentication integration.

Do not store sensitive credentials in unencrypted general-purpose application storage.

Roles:

- STUDENT.
- ADMIN.

Separate registration from course access.

Administrators can:

- Grant enrollment.
- Revoke enrollment.
- Manage accounts.
- Monitor student progress.

Do not implement subscription billing or in-app purchases during v1.

Review applicable app-store payment rules before introducing commercial digital-course sales.

---

# 20. UI/UX — FLUENCY BOX STUDIO

The visual identity must be original, premium and recognizable.

Do not create another generic education application with repetitive rounded cards, standard navigation and predictable AI-generated layouts.

Combine four complementary design directions:

1. Modern Learning Studio.
2. Editorial and Swiss-inspired typography.
3. Tactile physical Fluency Boxes.
4. Immersive speaking and listening experiences.

Use restrained gamification without copying Duolingo.

## Design Philosophy

The Fluency Box is not merely a dashboard card.

It is a distinct visual learning object.

Students should feel that they are opening, exploring, practising and mastering a collection of meaningful sentence patterns.

The overall experience should feel:

- Premium.
- Modern.
- Focused.
- Confident.
- Tactile.
- Approachable.
- Sophisticated.
- Visually memorable.

Avoid childish illustrations unless the owner later identifies children as the primary audience.

## Visual Foundation

Suggested starting palette:

- Warm ivory: `#F5F2E9`
- Deep forest: `#193D32`
- Dark ink: `#212522`
- Soft sage: `#BCD98C`
- Warm sand: `#E6B68B`

Use the palette as art direction rather than a rigid constraint.

Develop an intentional colour system with accessible contrast.

## Box Identities

Give each initial box a distinct visual accent.

Suggested direction:

- WILL — Cobalt.
- SHOULD — Warm Amber.
- NEED — Deep Teal.
- CAN — Emerald.

Use accessible variants for backgrounds, typography, indicators and interactions.

Do not rely on colour alone to communicate meaning.

In mixed assessments, remove box-specific colours and styling before answering to avoid unintentionally revealing the correct box.

## Typography

English:

- Plus Jakarta Sans or another approved expressive contemporary sans-serif.

Malayalam:

- Noto Sans Malayalam.

Bundle required mobile fonts appropriately.

Malayalam typography is a central visual feature, not a secondary translation label.

Requirements:

- Large, readable Malayalam prompts.
- Generous Malayalam line height.
- Clear English sentence typography.
- Strong hierarchy.
- Distinctive box numbering.
- Comfortable accessibility scaling.
- No clipping of Malayalam conjunct characters.

Use editorial composition and whitespace rather than decorative complexity.

---

# 21. STUDENT MOBILE SCREEN DESIGN

## A. Onboarding

Create a short, visually sophisticated onboarding experience.

Introduce the methodology through a few simple concepts:

- Think in Malayalam.
- Construct in English.
- Learn one pattern at a time.
- Build speaking confidence.

Use meaningful transitions.

Avoid lengthy tutorials and excessive onboarding screens.

Allow users to proceed quickly.

## B. Student Home — The Fluency Studio

Do not resemble a corporate analytics dashboard.

Design the home screen around the student's learning journey.

Include:

- Personalized greeting.
- Current learning focus.
- A prominent Continue Learning action.
- Tactile Fluency Box objects.
- Overall curriculum progress.
- Recommended revision.
- Recent achievements.

Each Fluency Box should have:

- Large box number.
- Strong box typography.
- Distinct visual identity.
- Representative Malayalam expression.
- Subtle mastery indicators.
- Clear interaction affordance.

Explore asymmetric editorial compositions, tactile modules and intentional visual rhythm.

Avoid making every screen a uniform two-column card grid.

## C. Fluency Box Collection

Display the available approved boxes.

Each box may visually communicate:

- Not started.
- In progress.
- Completed.
- Spoken mastery achieved.

Future boxes must only appear when supplied and configured for display.

Do not invent labels or curriculum content for missing boxes.

## D. Opening a Box

Create a satisfying transition that feels like opening a physical learning object.

Use subtle scale, reveal and layout transitions.

The transition must be fast enough for repeated daily usage.

Inside a box, show:

- Original sentence patterns.
- Malayalam and English relationships.
- Audio controls.
- Levels 1–3.
- Continue learning action.
- Mastery progress.

Avoid decorative animations that delay access to learning.

## E. Learn the Box Screen

Translate the original printed table-based teaching method into an elegant mobile interface.

Visually align Malayalam patterns with English structures.

Allow the student to:

- Compare positive and negative statements.
- Compare statement and question structures.
- Listen to individual rows.
- Review examples.
- Start speaking practice.

Keep the original relationships visible.

Use responsive stacking where necessary.

## F. Immersive Speaking Stage

This is the most important screen in the application.

Use a minimal, edge-to-edge design.

Suggested visual structure:

- Small progress indicator at the top.
- Minimal exit navigation.
- Prominent Malayalam prompt in the central area.
- Clear speaking instruction.
- Thumb-accessible microphone control.
- Optional live audio waveform.
- Typed fallback.
- Immediate feedback after answering.

During active practice, hide unnecessary navigation, dashboard metrics, banners and menus.

The screen should support a rhythmic flow:

SEE → THINK → SPEAK → FEEDBACK → NEXT

Use subtle animation for listening and processing states.

Do not create an excessive glowing-microphone interface or decorative AI orb.

A waveform must reflect actual audio amplitude where supported. Do not represent fake animation as real microphone input.

## G. Speaking Feedback

Provide immediate, clear feedback.

Correct answer:

- Subtle positive colour.
- Gentle haptic feedback.
- Expected English sentence.
- Optional automatic cached audio playback.
- Clear next action.

Incorrect answer:

- Neutral, supportive feedback.
- Highlight relevant differences.
- Show the correct approved sentence.
- Give a concise explanation.
- Offer retry in practice mode.

Avoid harsh red full-screen failure states.

Do not interrupt the student with unnecessary dialogs.

## H. Mixed Box Challenge

Use a neutral visual theme that does not identify the correct box.

Before answering, display only:

- Malayalam prompt.
- Session progress.
- Input controls.
- Timer if relevant.

After answering, reveal:

- Correct English sentence.
- Associated box.
- Sentence pattern.
- Concise diagnostic feedback.

## I. Assessment Results

Create an expressive but restrained completion experience.

Show:

- Overall accuracy.
- Box coverage.
- Pattern strengths.
- Patterns requiring revision.
- Spoken or typed mastery status.
- Next recommended action.

Use purposeful completion animation and haptic feedback.

Do not use excessive confetti or superficial rewards.

## J. Revision Studio

Create a personalized revision area.

Display:

- Patterns frequently answered incorrectly.
- Previously missed sentences.
- Confusion between boxes.
- Due revision activities.
- Recommended short sessions.

The experience should encourage improvement rather than make students feel penalized for mistakes.

## K. Profile and Settings

Include:

- Account management.
- Preferred audio voice.
- Playback speed.
- Recognition locale.
- Theme.
- Accessibility preferences.
- Learning history.
- Privacy information.
- Logout.

---

# 22. MOBILE INTERACTION DESIGN

Use native interactions where they improve learning.

Examples:

- Light haptic feedback when opening a box.
- Distinct microphone activation feedback.
- Subtle success haptics.
- Smooth transitions between questions.
- Accessible gestures.
- Native scrolling.
- Appropriate Android back-button handling.
- Safe-area and edge-to-edge layout support.

Do not rely on gestures alone for important functionality.

Ensure every essential action has an accessible visible control.

Support:

- Light theme.
- Dark theme.
- Reduced-motion preferences.
- Screen readers.
- Accessible touch targets.
- Dynamic text sizing.
- Small Android screens.
- Larger devices.
- On-screen keyboard interactions.

Keep animations responsive and interruptible.

Prioritize smooth performance on inexpensive Android devices.

---

# 23. ADMINISTRATOR WEB DASHBOARD

The administrator experience must be visually coherent with the student brand but optimized for efficient content management.

Use a professional editorial dashboard rather than a decorative student-style interface.

Navigation may include:

- Overview.
- Curriculum.
- Fluency Boxes.
- Exercises.
- Subjects and Verbs.
- Audio Studio.
- Students.
- Assessments.
- Analytics.
- Settings.

## Curriculum Management

Administrators must be able to:

- Create new BoxGroups.
- Create new Fluency Boxes.
- Define combinations.
- Configure applicable linguistic dimensions.
- Define fixed and shuffled dimensions.
- Manage subjects.
- Manage verbs.
- Add Malayalam prompts.
- Add English answers.
- Add accepted alternatives.
- Add recognition aliases.
- Configure difficulty.
- Publish and archive learning content.

## Content Versioning

Support:

- Draft.
- Review.
- Approved.
- Published.
- Archived.

Maintain immutable exercise revisions and change history.

Existing assessment records must remain valid after content edits.

## Bulk Import

Support Excel and CSV.

Provide:

- Downloadable templates.
- File validation.
- Preview.
- Row-specific errors.
- Duplicate detection.
- Draft-only import.
- Explicit publication approval.

Preserve Malayalam Unicode.

Do not auto-publish imported content.

## Student Preview

Administrators must be able to preview approved and draft content.

Web previews may approximate the mobile layout, but must not falsely claim to reproduce native microphone behaviour.

Provide a safe mobile preview mechanism later if necessary.

Preview activity must not affect student progress.

## Audio Studio

Support:

- Individual audio generation.
- Bulk generation.
- Missing-audio detection.
- Voice selection.
- Audio preview.
- Manual recording upload.
- Regeneration.
- Download.
- Job monitoring.
- Failed-job retry.
- Storage and API usage.
- Budget configuration.

## Student Management

Support:

- Enrollment.
- Account status.
- Level progress.
- Spoken mastery.
- Typed mastery.
- Assessment history.
- Accuracy.
- Weak patterns.
- Revision recommendations.

---

# 24. REVISION AND ANALYTICS

Implement rule-based personalized revision.

Track weaknesses by:

- Box.
- Auxiliary.
- Sentence combination.
- Subject.
- Verb.
- Error category.

Use these observations to generate targeted practice from approved exercises.

Examples:

- Student repeatedly confuses SHOULD with NEED.
- Student struggles with negative sentences.
- Student struggles with WH-questions.
- Student performs well when typing but struggles during speech.
- Student has difficulty changing subjects.

Revision must remain independent of paid AI.

Avoid claiming the application can measure general conversational fluency from sentence-construction exercises alone.

---

# 25. PRIVACY AND SECURITY

Implement security throughout development.

Requirements:

- Server-side authentication.
- Role-based authorization.
- Resource ownership validation.
- Secure session management.
- Mobile token protection.
- Input validation.
- Rate limiting.
- Appropriate CSRF protection for web flows.
- Secure file uploads.
- File size limits.
- File content validation.
- Safe spreadsheet parsing.
- Least-privilege credentials.
- Private database networking.
- Server-side API secrets.
- Audit logging.
- Safe error messages.

Never commit production credentials.

Provide `.env.example`.

## Student Voice Privacy

Do not retain raw student voice recordings by default.

Native speech recognition may process audio through the device's recognition service.

Clearly communicate this to users.

Store only the transcripts and learning data required for evaluation, revision and progress.

Implement appropriate retention and account-deletion policies.

Review applicable privacy requirements before production, particularly if minors will use the platform.

---

# 26. TESTING STRATEGY

## Learning Engine Tests

Maintain a permanent golden regression suite.

Target at least 100 reviewed test cases across the initial four boxes by completion of the individual curriculum milestone.

Include:

- Correct answers.
- Approved alternatives.
- Contractions.
- Incorrect subjects.
- Incorrect verbs.
- Incorrect auxiliaries.
- Incorrect polarity.
- Incorrect word order.
- Incorrect WH-words.
- Recognition aliases.
- Incomplete answers.

Mark unreviewed generated test cases appropriately.

## Controlled Shuffling Tests

Verify:

- Fixed HE and COME constraints in Level 1.
- Fixed COME in Level 2.
- Fixed box in Level 3.
- Fixed HE and COME in Level 4.
- Subject, box and combination diversity in Level 5.
- Full applicable diversity in Level 6.
- Balanced coverage.
- Duplicate prevention.
- Small-pool behaviour.
- Constraint relaxation.
- No invalid combinations.
- No infinite selection loops.

## Integration Tests

Test:

- API contracts.
- Authorization.
- Assessment sessions.
- Revision binding.
- Grading.
- Progress calculations.
- Duplicate submissions.
- Content publishing.
- Audio caching.
- Job recovery.
- Budget enforcement.

## Mobile Tests

Test:

- Navigation.
- Malayalam text rendering.
- Native audio playback.
- Permission flows.
- Recognition states.
- Typed fallback.
- Interrupted sessions.
- Application backgrounding.
- Accessibility.
- Assessment completion.

## Physical Android Device Tests

Real-device testing is mandatory before claiming native speech reliability.

Test:

- Malayalam-accented English.
- Low-cost Android devices.
- Different Android versions.
- Microphone permissions.
- Recognition service availability.
- Network failures.
- Background noise.
- Audio playback and microphone handoff.
- Headphone usage.
- Application lifecycle interruptions.

Emulator tests and mocked recognition are insufficient to establish real speech compatibility.

Clearly report tests that could not be completed.

---

# 27. DEVELOPMENT MILESTONES

Follow vertical-slice development across Milestones 1–8. See [`PROJECT_STATUS.md`](./PROJECT_STATUS.md) for the verified implementation snapshot as of **2026-12-17**.

## MILESTONE 1 — ANDROID WILL BOX LEVEL 1 PROTOTYPE

> **Status:** **Completed & Locally Verified (2026-12-17)**. Historical Milestone 1 acceptance checklist retained below; native speech compatibility must be re-verified on physical Android hardware after Milestone 2–7 native module additions.

The objective is to validate the complete core learning interaction on a physical Android device.

Implement:

- pnpm workspace initialization.
- Expo Android application.
- Next.js API.
- Minimal PostgreSQL schema.
- Prisma migrations.
- Four approved WILL anchor exercises.
- Database-driven exercise retrieval.
- Deterministic answer evaluation.
- Learn the Box mobile screen.
- See and Speak mobile screen.
- Native speech recognition.
- Typed fallback.
- Native audio playback.
- Malayalam and English typography.
- Initial Fluency Box Studio visual language.
- Local and S3-compatible storage adapters.
- Developer-controlled audio generation.
- Cached MP3 playback.
- Essential automated tests.

Verify native-module compatibility early.

Create an installable Android development build or APK using an appropriate Expo/Android build workflow.

If local credentials or external integrations are unavailable, use clearly labelled fixtures for independent testing.

Do not present mock integrations as real completed functionality.

### Milestone 1 Acceptance Criteria

- Android app launches successfully.
- Mobile app connects to the shared backend.
- WILL Box Level 1 loads from PostgreSQL.
- All four approved sentence combinations are accessible.
- Students can see a Malayalam sentence and submit an English answer.
- Native speech recognition works on at least one compatible physical Android device before speech compatibility is declared verified.
- Typed fallback works independently.
- Correct answers are evaluated accurately.
- Incorrect answers receive meaningful feedback.
- Cached audio plays correctly.
- Replaying audio does not trigger Gemini generation.
- Learning remains functional without a Gemini API key.
- No student operation invokes a mandatory paid AI service.
- Malayalam typography renders without clipping.
- Basic mobile interactions feel polished.
- Relevant automated tests pass.
- Local setup and Android build instructions are documented.

Keep the prototype local or access-restricted until authentication is implemented.

Do not expose an unauthenticated prototype publicly.

## MILESTONE 2 — Authentication and Administrator Foundation

> **Status:** **Completed & Locally Verified (2026-12-17)** (`20261217002802_milestone2_auth_admin`).

Implement:

- Better Auth.
- Mobile-compatible sessions.
- Email/password authentication.
- Optional Google Sign-In.
- Student enrollment.
- Administrator dashboard.
- Curriculum CRUD.
- Content versioning.
- Bulk import.
- Secure publication workflows.

## MILESTONE 3 — Audio Studio and Curriculum Engine

> **Status:** **Completed & Locally Verified (2026-12-17)** (`20261217005410_milestone3_audio_studio`).

Implement:

- Dedicated pg-boss worker.
- Gemini TTS generation.
- FFmpeg processing.
- Cloudflare R2 integration.
- Audio deduplication.
- Bulk generation.
- Spending controls.
- Job recovery.
- Configurable curriculum metadata.

## MILESTONE 4 — Initial Four Boxes and Individual Levels

> **Status:** **Completed & Locally Verified (2026-12-17)** (`4` boxes, `9` subjects, `14` verbs, `140` combinations, `490` exercises seeded).

Implement:

- WILL.
- SHOULD.
- NEED.
- CAN.
- Levels 1–3.
- Approved subjects and verbs.
- Controlled shuffling.
- Cumulative practice.
- Recognition aliases.
- Expanded golden regression tests.

## MILESTONE 5 — Practice Modes and Assessments

> **Status:** **Completed & Locally Verified (2026-12-17)** (`20261217011418_milestone5_practice_assessments`).

Implement:

- Listen and Repeat.
- Rapid Fire.
- Random Practice.
- Word-tile guided practice.
- Formal assessment.
- Typed and spoken mastery.
- Configurable assessment policies.
- Progression gates.

## MILESTONE 6 — Combined Box Learning

> **Status:** **Completed & Locally Verified (2026-12-17)** (`20261217012430_milestone6_combined_boxes`).

Implement:

- Difficult — Level 4.
- Advanced — Level 5.
- Mastery — Level 6.
- Cross-box controlled shuffling.
- Hidden-answer protection.
- Confusion analytics.
- Personalized revision.

## MILESTONE 7 — Complete Student Experience

> **Status:** **Completed & Locally Verified (2026-12-17)** (`20261217021415_milestone7_student_preferences`).

Implement:

- Fluency Studio dashboard.
- Box collection.
- Learning roadmap.
- Revision Studio.
- Progress analytics.
- Profile.
- Settings.
- Accessibility.
- Audio caching.
- Native interaction refinements.

## MILESTONE 8 — Android Production Readiness

> **Status:** **Implemented & Locally Verified Pre-Deploy (2026-12-17)** — Security headers, rate limiting, production env guard, `/api/health`, `/privacy`, account deletion, Docker Compose, PostgreSQL backup/restore scripts, and Expo/EAS Android config completed; **pending physical Android device QA, live Dokploy deployment approval, live R2/Gemini verification, and Google Play release.**

Implement and verify:

- Security.
- Performance.
- Physical-device compatibility.
- Database backups and restoration.
- Production Docker configuration.
- Dokploy deployment.
- Cloudflare R2.
- Monitoring.
- APK and Android App Bundle builds.
- Google Play readiness.
- Privacy policy requirements.
- Production cost verification.

Do not publish or deploy without explicit approval.

## FUTURE MILESTONE — iOS

> **Status:** **Deferred (Post-Android v1)**.

Reuse the React Native architecture.

Validate iOS-specific:

- Native speech recognition.
- Permissions.
- Audio sessions.
- Authentication.
- Secure storage.
- App lifecycle.
- App Store requirements.

Do not claim iOS compatibility solely because React Native supports iOS.

---

# 28. DEFERRED FEATURES

Do not implement initially:

- Remaining Boxes 5–100.
- AI conversation partner.
- Paid cloud speech recognition.
- Advanced pronunciation assessment.
- Full offline curriculum synchronization.
- Teacher accounts.
- Institutional multi-tenancy.
- Student certificates.
- Subscription billing.
- In-app purchases.
- Social features.
- Leaderboards.
- Student-facing web application.
- iOS production release.
- Stories and supplementary reading lessons.

Design extensible boundaries without speculative feature implementation.

---

# 29. DEPLOYMENT REQUIREMENTS

Prepare for three isolated production services:

1. Fluency Activator Web/API.
2. Fluency Activator PostgreSQL.
3. Fluency Activator Background Worker.

The Android mobile application is distributed separately.

Use:

- Dedicated credentials.
- Private database networking.
- Isolated storage permissions.
- Resource limits.
- Health checks.
- Graceful shutdown.
- Safe migrations.
- Off-site backups.
- Secure production environment variables.

Do not modify existing SalesApp, Cataclysm or other production infrastructure.

Do not assume an existing VPS has sufficient capacity without measuring it.

Do not deploy to production without approval.

---

# 30. DEVELOPMENT AGENT EXECUTION RULES

At the start:

1. Inspect the workspace.
2. Read the existing specification.
3. Identify existing project files.
4. Verify Node.js, pnpm, Expo and Android development compatibility.
5. Verify native speech recognition dependency compatibility.
6. Update the specification with the final architecture.
7. Present a concise Milestone 1 execution plan.
8. Begin implementation.

Do not spend the entire execution creating documentation.

Do not create numerous speculative Markdown files.

Do not initialize unnecessary packages.

Do not ask questions for decisions already specified.

For unavailable credentials or services:

- Implement the correct integration boundary.
- Provide safe local alternatives.
- Continue independent development.
- Report the limitation honestly.

Do not fabricate test results.

Do not disable security controls to make tests pass.

Do not present incomplete functionality as production-ready.

At the end of every milestone, report:

- Implemented functionality.
- Files created and modified.
- Architecture decisions.
- Actual test commands and results.
- Android build status.
- Screenshots where available.
- Physical device test status.
- Actual API usage.
- Known limitations.
- Local run instructions.
- Outstanding tasks.

Clearly distinguish implemented, tested, mocked, unverified and deferred functionality.

## 30.1 MULTI-AGENT ORCHESTRATION

Act as the principal engineering orchestrator responsible for implementing Fluency Activator.

Read `PROJECT_SPEC.md` as the authoritative product specification.

Use native subagents or multi-agent orchestration capabilities where available. Run at most three native subagents concurrently. If native subagents are unavailable, execute the same workstreams sequentially in the staged order below and report the limitation. In sequential mode, complete QA as a separate review pass after integration and record that a separate reviewer was unavailable.

### Agent Responsibilities

#### Agent 1 — Mobile Engineering

- React Native and Expo architecture.
- Android development environment.
- Native speech recognition.
- Microphone permissions.
- Audio playback.
- Mobile API integration.
- Android development build.

#### Agent 2 — Backend and Database

- Next.js API.
- PostgreSQL and Prisma.
- Shared API contracts.
- Database-driven curriculum.
- Server-side answer validation.
- Local development environment.

#### Agent 3 — Learning Engine

- Fluency Box methodology.
- Approved Malayalam and English patterns.
- Six-level progression architecture.
- Controlled question shuffling.
- Deterministic answer evaluation.
- Curriculum regression tests.

#### Agent 4 — UI/UX Engineering

- Implement the approved Fluency Box Studio visual identity.
- Editorial typography.
- Tactile Fluency Box designs.
- Immersive speaking stage.
- Malayalam typography.
- Native interactions and animations.
- Accessibility and responsive mobile layouts.

#### Agent 5 — Independent QA and Security

- Review implementation independently.
- Execute automated tests.
- Verify API contracts.
- Validate learning methodology.
- Identify security vulnerabilities.
- Identify incomplete and mocked functionality.
- Verify acceptance criteria.

### Orchestrator Responsibilities

Before delegating implementation:

1. Inspect the workspace and existing files.
2. Verify development environment compatibility.
3. Verify Expo and native speech module compatibility.
4. Define shared API contracts.
5. Establish package boundaries.
6. Assign clear file ownership.
7. Identify task dependencies and record each workstream's owner, allowed files, dependencies, and handoff criteria.
8. Create a concise execution plan.

Use parallel execution only for independent tasks.

Prevent multiple agents from modifying the same files simultaneously.

The orchestrator exclusively controls:

- Root workspace configuration.
- Shared dependency versions.
- Database schema coordination.
- Shared API contracts.
- Integration decisions.
- Final code integration.

Use isolated Git worktrees or branches where supported and beneficial.

Do not allow independent agents to introduce conflicting architectures or duplicate functionality.

Do not create nested orchestration systems.

### Authorized Scope (Current State — 2026-12-17)

Milestones 1 through 8 for Android v1 (**Boxes 1–4: `WILL`, `SHOULD`, `NEED`, `CAN` across Levels 1–6**) are implemented and locally verified. See [`PROJECT_STATUS.md`](./PROJECT_STATUS.md) for the exact inventory and test results.

Any ongoing maintenance or release work remains strictly bounded by:

- **Boxes 1–4 Only:** Only the four approved boxes (`WILL`, `SHOULD`, `NEED`, `CAN`), 9 subjects, 14 verbs, and zero negative questions are authorized until the project owner supplies curriculum for Boxes 5–100.
- **No Unapproved Production Deployment:** Do not deploy to Dokploy VPS, touch existing production infrastructure (`SalesApp`, `Cataclysm`, etc.), or publish to Google Play without explicit owner approval.
- **Physical Device Verification Required:** Rebuild and verify native speech recognition, Better Auth session persistence, audio handoff, and Malayalam rendering on physical Android devices before marking production release ready.

### Constraints

- No mandatory paid AI calls during student practice.
- No invented curriculum (no Boxes 5–100 or Section 28 deferred features).
- No deployment or Google Play publication without explicit approval.
- No modification of existing production services.
- No fabricated test results; clearly report unverified physical-device or live-cloud checks.
- Do not weaken security controls to resolve development errors.

### Final Deliverables

At release / QA handoff, maintain:

- Working source code & database migrations.
- Android preview APK / production AAB build status.
- Actual automated test results (`pnpm.cmd test`, Next.js build, Expo export).
- Physical Android device QA & native speech recognition results.
- Known limitations & security review findings.
- Local setup & production deployment instructions (`README.md`, `docs/PRODUCTION_READINESS.md`, `PROJECT_STATUS.md`).

---

# FINAL EXECUTION STATUS & NEXT GATES

The Android-first Fluency Activator architecture, Fluency Box Studio visual direction, shared server-controlled learning engine, and all **8 Android v1 milestones** for **Boxes 1–4** are implemented and locally verified as of **2026-12-17**.

Before external release:

1. Build a fresh Android development client / EAS preview APK and complete physical Android device QA (including native speech recognition, offline audio replay, theme/font scaling, and navigation).
2. Obtain explicit owner approval before provisioning Dokploy / Cloudflare R2 / Better Stack and running live deployment or Google Play Console AAB submission.
3. Await owner-supplied curriculum before implementing any Boxes 5–100 work.