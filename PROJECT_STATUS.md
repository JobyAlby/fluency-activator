# Fluency Activator — Present Project Condition & Implementation Status

**Last Verified:** 2026-12-17  
**Specification Reference:** [`PROJECT_SPEC.md`](./PROJECT_SPEC.md)  
**Production Runbook:** [`docs/PRODUCTION_READINESS.md`](./docs/PRODUCTION_READINESS.md)  
**Local Setup Guide:** [`README.md`](./README.md)

---

## 1. Executive Summary

All **8 of 8 Android v1 milestones** defined in [`PROJECT_SPEC.md`](./PROJECT_SPEC.md) are **implemented in source code and locally verified** for the four authorized Fluency Boxes (**WILL**, **SHOULD**, **NEED**, **CAN**) across **Levels 1–6**.

| Area | Present Condition | Details |
| :--- | :--- | :--- |
| **Milestones 1–7** | **Completed & Locally Verified** | Core learning flow, Auth/Admin Studio, Audio Studio + `pg-boss` worker, Boxes 1–4 (L1–L3), Practice Modes & Formal Assessments, Combined Boxes (L4–L6), and Complete Student Studio UX are implemented and covered by automated unit/regression tests. |
| **Milestone 8** | **Implemented & Locally Verified (Pre-Deploy)** | Security headers, rate limiting, production env check, `/api/health`, `/privacy`, `DELETE /api/v1/profile`, Docker + `docker-compose.prod.yml`, PostgreSQL backup/restore scripts, and Expo/EAS Android release config (`usesCleartextTraffic: false` default) are complete and locally verified. |
| **Physical Android Device QA** | **Pending Owner Action** | Previous Milestone 1 check ran on device before Milestones 2–7 added `expo-secure-store`, `expo-haptics`, and `@better-auth/expo` peers; `adb devices` last showed `Ucamera001` offline. Fresh native rebuild + live speech QA on physical Android hardware is still required. |
| **Live Deployment & Google Play** | **Owner-Gated (Not Executed)** | Production Dokploy deployment, Traefik HTTPS routing, Cloudflare R2 bucket credentials, live Gemini TTS verification, and Google Play keystore signing / AAB upload are intentionally unexecuted awaiting explicit owner approval. |
| **Boxes 5–100 & Future iOS** | **Deferred (By Rule)** | Boxes 5–100 are not implemented (awaiting owner-supplied curriculum); iOS remains deferred to the post-Android milestone; Section 28 deferred features are untouched. |

---

## 2. Implemented Monorepo & Technology Stack

Workspace uses **pnpm `10.13.1`** (`pnpm-workspace.yaml`) on **Node `v24.19.0`**. `.npmrc` includes `public-hoist-pattern[]=*readable-stream*` (paired with `readable-stream@3.6.2` in `@fluency/api`) so `exceljs@4.4.0` resolves cleanly under pnpm. Note: the workspace is not yet initialized as a Git repository.

| Package / Directory | Purpose & Actual Stack |
| :--- | :--- |
| `apps/api` (`@fluency/api`) | Next.js `16.5.0` App Router (`--webpack`), React `19.2.3`, Prisma ORM `6.19.3`, PostgreSQL `16` (Docker), Better Auth `^1.7.30` + `@better-auth/expo`, `pg-boss` `^12.42.1`, `exceljs` `^4.4.0`, `@google/genai` `3.7.0`, `@aws-sdk/client-s3` `3.1184.0`, `lucide-react`, `zod` `^4.6.7`. Serves both the REST `/api/*` backend (`38` route handlers) and the `/admin` web studio + `/privacy` page. |
| `apps/mobile` (`@fluency/mobile`) | Expo SDK `~54.0.0`, React `19.1.0`, React Native `0.81.5`, custom JS/StyleSheet Fluency Box Studio design-token system (`apps/mobile/src/theme.js`), 5-tab navigation in `apps/mobile/App.js`, `expo-audio`, `expo-speech-recognition`, `expo-secure-store`, `expo-haptics`, `expo-font` (`NotoSansMalayalam.ttf`, `PlusJakartaSans.ttf`), `@better-auth/expo`. |
| `packages/learning` | Shared ESM domain logic (`evaluate.mjs`, `shuffle.mjs`, `mastery.mjs`, `index.mjs`) used by server-side evaluation and regression tests. |
| `curriculum` | Authoritative curriculum definitions (`will-level-1.json`, `initial-four-boxes.mjs`) covering Boxes 1–4 only plus golden regression test suites. |
| `scripts/ops` | Production PostgreSQL backup and restore tooling (`backup-postgres.sh`, `restore-postgres.sh`, `backup-postgres.ps1`). |
| `docs` | Production deployment and operations runbook (`docs/PRODUCTION_READINESS.md`). |
| Root Deploy Files | `Dockerfile`, `docker-compose.prod.yml`, `.dockerignore`, `apps/api/.env.production.example`. |

---

## 3. Database & Seeded Curriculum State

- **Local Database:** Docker PostgreSQL container `fluency-activator-postgres` running at `127.0.0.1:55439`.
- **Applied Prisma Migrations (6 total):**
  1. `20261203000000_initial` — Core curriculum and exercise schema.
  2. `20261217002802_milestone2_auth_admin` — `User`, `Session`, `Account`, `Verification`, `Enrollment`, `BoxGroup`, `FluencyBox`, `Subject`, `Verb`, `BoxCombination`, `Exercise`, `ExerciseRevision`, `ImportBatch`, `AdminAuditLog`.
  3. `20261217005410_milestone3_audio_studio` — `AudioJobStatus`, `AudioAsset`, `ExerciseAudioLink`, `AudioGenerationJob`, `AudioBudgetPolicy`, `ApiUsageLedger`, plus linguistic metadata on `FluencyBox`, `BoxCombination`, and `ExerciseRevision`.
  4. `20261217011418_milestone5_practice_assessments` — `SessionMode`, `SessionStatus`, `AnswerModality`, `MasteryPolicy`, `PracticeSession`, `IssuedSessionQuestion`, `SessionAttempt`, `UserExerciseStats`, `UserLevelProgress`.
  5. `20261217012430_milestone6_combined_boxes` — `MIXED_BOX_CHALLENGE` mode and `expectedBox` / `answeredBox` confusion tracking on `SessionAttempt`.
  6. `20261217021415_milestone7_student_preferences` — `preferences Json?` on `User`.
- **Authoritative Seeded Data (`prisma/seed-boxes.mjs` & `prisma/seed.mjs`):**
  - **4 Fluency Boxes:** `WILL` (4 anchor combinations), `SHOULD` (4 combinations), `NEED` (2 combinations — affirmative & negative only), `CAN` (4 combinations).
  - **9 Subjects** & **14 Verbs** across Levels 1–3.
  - **140 Box Combinations** and **490 Exercises** seeded in PostgreSQL.
  - **Strictly zero negative questions** in the approved 4-box curriculum; Boxes 5–100 are not seeded or invented.

---

## 4. Milestone-by-Milestone Condition

### Milestone 1 — Android WILL Box Level 1 Prototype *(Completed & Locally Verified)*
- Monorepo setup, WILL Level 1 anchor curriculum (`will-level-1.json`), local + S3-compatible immutable storage adapters (`apps/api/lib/storage.mjs`), developer audio seeding (`apps/api/scripts/generate-audio.mjs`), and initial mobile Learn & Speaking prototype screens.

### Milestone 2 — Authentication & Administrator Foundation *(Completed & Locally Verified)*
- Better Auth + `@better-auth/expo` integration (`apps/api/lib/auth.mjs`, `apps/api/lib/auth-guard.mjs`, `apps/api/app/api/auth/[...all]/route.js`).
- Student registration separated from course enrollment (Admin approval workflow via `Enrollment` and `AdminAuditLog`).
- Full Admin Studio UI under `/admin/*` (`/admin`, `/admin/login`, `/admin/students`, `/admin/curriculum`, `/admin/exercises`, `/admin/import`, `/admin/audit`) supporting `Draft -> Review -> Approved -> Published -> Archived` versioning and CSV/XLSX bulk import (`apps/api/lib/curriculum-admin.mjs`).
- Mobile authentication screens (`apps/mobile/src/auth.js`, `apps/mobile/src/api.js`, Sign In / Sign Up / Forgot Password / Pending Enrollment in `apps/mobile/App.js`).

### Milestone 3 — Audio Studio & Curriculum Engine *(Completed & Locally Verified)*
- PostgreSQL-backed `pg-boss` v12 audio worker (`apps/api/lib/audio-queue.mjs`, `apps/api/scripts/audio-worker.mjs`) with FFmpeg normalization, content-addressed MP3 deduplication, and job retry/recovery (`apps/api/lib/audio-pipeline.mjs`).
- Double-gated Gemini TTS cost enforcement (`ALLOW_PAID_TTS=1` + `AudioBudgetPolicy.paidTtsEnabled=true` + `Serializable` `ApiUsageLedger` limits in `apps/api/lib/audio-budget.mjs`).
- Normalized curriculum metadata rules (`apps/api/lib/curriculum-engine.mjs`) and `/admin/audio` dashboard page + APIs (`/api/v1/admin/audio/*`).

### Milestone 4 — Initial Four Boxes & Individual Levels *(Completed & Locally Verified)*
- Full authoritative 4-box dataset (`curriculum/initial-four-boxes.mjs`) for `WILL`, `SHOULD`, `NEED`, `CAN` across Levels 1–3 with 100+ golden regression test cases.
- Controlled cumulative tier shuffler (`packages/learning/shuffle.mjs`) preventing adjacent subject/verb repeats while respecting NEED's 2-combination pool and L1/L2/L3 tier quotas.
- Deterministic answer evaluator (`packages/learning/evaluate.mjs`) with irregular verb / silent-`e` / consonant-`y` morphology checks and separate spoken vs. typed alias handling.
- Normalized endpoints under `/api/v1/boxes` and `/api/v1/boxes/[boxCode]/levels/[level]/{lesson,practice,grade}` (`apps/api/lib/box-handlers.mjs`).

### Milestone 5 — Practice Modes & Assessments *(Completed & Locally Verified)*
- Session orchestration and server-authoritative mastery engine (`packages/learning/mastery.mjs`, `apps/api/lib/session-service.mjs`):
  - **Practice Modes:** Standard Practice, Listen & Repeat, Rapid Fire, Random Practice, Word-Tile Guided Practice, and Personalized Revision.
  - **Formal Assessment:** >=85% threshold enforcement, progression gating for Levels 2/3/4, typed proficiency never inflating spoken mastery, Word Tiles excluded from formal mastery.
- Student endpoints (`/api/v1/sessions`, `/api/v1/sessions/[sessionId]/{answer,complete}`, `/api/v1/progress`) and Admin `/admin/assessments` + policy APIs.

### Milestone 6 — Combined Box Learning (Levels 4–6) *(Completed & Locally Verified)*
- **Level 4 (Difficult):** Strictly mixes `HE + COME` across all 4 boxes (with explicit Malayalam subject context `അവന്` on `NEED`/`CAN` prompts to disambiguate).
- **Level 5 (Advanced):** Mixes all 4 boxes and all 9 subjects strictly with verb `COME`.
- **Level 6 (Mastery):** Mixes all 4 boxes, 9 subjects, and 14 verbs via `MIXED_BOX_CHALLENGE` mode.
- **Hidden-Answer Protection:** Strips box identity, labels, answers, and pre-answer audio hints on Levels 4–6 and Formal Assessments before submission; returns structured post-answer box explanations afterward.
- **Confusion Analytics:** Tracks cross-box confusions (`expectedBox` -> `answeredBox`) and serves `/admin/analytics` + Personalized Revision weakness weighting.

### Milestone 7 — Complete Student Experience *(Completed & Locally Verified)*
- Student preferences persistence (`apps/api/lib/profile.mjs`, `/api/v1/profile`).
- Mobile Fluency Box Studio UI (`apps/mobile/src/screens/*`, `apps/mobile/src/components/StudioPrimitives.js`, `apps/mobile/src/haptics.js`, `apps/mobile/src/studio-helpers.js`):
  - 4-step Onboarding (`OnboardingScreen.js`).
  - 5-tab bottom navigation hidden during active speaking sessions:
    1. **Home** (`StudioHomeScreen.js`) — Hero continuation card, streak & goal pacing, recent mistake review, quick practice actions.
    2. **Boxes** (`CollectionRoadmapScreen.js`) — Boxes 1–4 status, upcoming locked Boxes 5–100 preview cards, Levels 1–6 interactive roadmap.
    3. **Revise** (`RevisionStudioScreen.js`) — Targeted weak patterns, confused boxes, starred items, missed questions.
    4. **Progress** (`ProgressAnalyticsScreen.js`) — Box completion, typed vs. spoken accuracy, recent session logs, milestone achievements.
    5. **Profile** (`ProfileSettingsScreen.js`) — Daily goal, light/dark theme, Malayalam script scale, speech hints, audio autoplay/playback rate, haptic toggle, cache management, sign out / account deletion.
  - Enhanced **Learn the Box** (`Compare All` side-by-side matrix) and **Immersive Speaking Stage** supporting all modes and Levels 1–6, backed by offline lesson audio preloading (`apps/mobile/src/audio.js`).

### Milestone 8 — Android Production Readiness *(Implemented & Locally Verified Pre-Deploy)*
- **Security & Privacy:** Security headers (`apps/api/next.config.mjs`), in-memory rate limiting (`apps/api/lib/rate-limit.mjs`), strict production env validator (`apps/api/lib/env-check.mjs`), self-service student deletion (`DELETE /api/v1/profile`), public Privacy Policy (`apps/api/app/privacy/page.js`).
- **Infrastructure & Ops:** Multi-stage `Dockerfile`, 3-service isolated `docker-compose.prod.yml` (`fluency-web`, `fluency-postgres`, `fluency-worker`), `/api/health` + `scripts/healthcheck.mjs`, `apps/api/.env.production.example`, and backup/restore scripts (`scripts/ops/*`).
- **Mobile Release Configuration:** `apps/mobile/app.config.js` (`versionCode: 1`, minimal permissions `RECORD_AUDIO` & `INTERNET`, `usesCleartextTraffic` defaulting to `false`) and `apps/mobile/eas.json` (`development`, `preview`, `production` profiles).

---

## 5. Observed Automated Verification Results

All automated checks below were executed cleanly against the current codebase:

| Check | Command | Observed Result |
| :--- | :--- | :--- |
| **Full Automated Test Suite** | `pnpm.cmd test` | **64 / 64 passed** (`0` failed, `0` skipped) covering `packages/learning/*.test.mjs`, `apps/api/lib/*.test.mjs`, `apps/mobile/src/*.test.mjs`, and `curriculum/*.test.mjs`. |
| **Next.js Production Build** | `pnpm.cmd --filter @fluency/api build` | **Compiled cleanly (0 errors)** across **37 Next.js routes** (`next build --webpack`). *(Note: 38 `route.js` files exist on disk alongside Next App Router pages; verify latest build output if routes change.)* |
| **Android Expo JS Export** | `pnpm.cmd --filter @fluency/mobile export:android` | **Succeeded** — bundled **772 modules**, `NotoSansMalayalam.ttf`, `PlusJakartaSans.ttf`, and Hermes bytecode (`.hbc`). |
| **Audio Worker Sanity Check** | `node --env-file-if-exists=apps/api/.env apps/api/scripts/audio-worker.mjs --check` | **`Check OK`** — queue startup and DB connectivity check passed. |
| **PostgreSQL Backup Drill** | `.\scripts\ops\backup-postgres.ps1` | **Verified** `.verification/fluency-20261217T024535Z.dump` via `pg_restore --list` and SHA-256 checksum. |

---

## 6. Remaining Items, Known Limitations & Owner Gates

1. **Physical Android Device Rebuild & End-to-End QA (Required Before Release):**
   - Native packages (`expo-secure-store`, `expo-haptics`, and `@better-auth/expo` native peers) were added in Milestones 2–7 after the initial Milestone 1 check, and `adb devices` last reported `Ucamera001` offline.
   - Must build a fresh Android dev client or EAS preview APK and verify live on physical Android devices: Better Auth sign-in/session persistence, `RECORD_AUDIO` permission grant/deny handling, native speech recognition + typed fallback, audio playback handoff, Malayalam font rendering, dark/light themes, large text scaling, and Android back button navigation.
2. **Owner-Gated Production Deployment:**
   - Must not deploy to Dokploy VPS or touch existing production services (`SalesApp`, `Cataclysm`, etc.) without explicit owner authorization.
   - Requires measuring target VPS RAM/disk capacity, provisioning Cloudflare R2 private bucket credentials, setting production `BETTER_AUTH_SECRET` / `DATABASE_URL` / TLS domain, and running a controlled live Gemini TTS budget verification if paid TTS is enabled.
3. **Google Play Store Submission (Owner-Gated):**
   - Requires Android upload keystore configuration (EAS managed credentials or local `build.gradle` signing config), release AAB generation, Play Console Data Safety declaration, and privacy URL (`https://<APP_DOMAIN>/privacy`).
4. **Testing & Tooling Notes:**
   - Automated tests currently use Node's built-in `node:test` runner (`64` unit/API/learning/curriculum regression tests). Playwright (Admin Studio E2E) and Maestro (Android UI E2E) suites are deferred until staging/device QA.
   - Workspace does not yet have a `.git` repository initialized.
   - Future curriculum (**Boxes 5–100**) and **Future Milestone — iOS** remain intentionally deferred.

---

## 7. Quick Local Run Reference

```powershell
# Start / verify API + Admin Studio locally
pnpm.cmd --filter @fluency/api db:migrate
pnpm.cmd --filter @fluency/api db:seed:boxes
pnpm.cmd --filter @fluency/api admin:bootstrap
pnpm.cmd --filter @fluency/api dev

# Background pg-boss audio worker (optional locally)
pnpm.cmd --filter @fluency/api worker:audio

# Run all 64 automated tests
pnpm.cmd test

# Mobile dev server / Android APK bundle check
pnpm.cmd --filter @fluency/mobile start
pnpm.cmd --filter @fluency/mobile export:android

# Local database backup drill
.\scripts\ops\backup-postgres.ps1
```
