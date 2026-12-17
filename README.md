# Fluency Activator — The 100 Fluency Boxes Method

Android-first English-speaking learning platform for Malayalam-speaking learners, featuring:
- **Student Android App (`apps/mobile`)**: React Native / Expo app with Fluency Studio, Box Collection, 6-Level Roadmap, Revision Studio, Progress Analytics, Profile & Settings, native Android speech recognition, typed fallback, Word Tiles, Listen & Repeat, Rapid Fire, Random Practice, Mixed Box Challenge (Levels 4–6), and Formal Assessments.
- **Shared Learning Engine (`packages/learning`)**: Controlled question shuffling, deterministic multi-category answer evaluation, spoken proper-noun alias handling, and typed/spoken mastery progression.
- **Shared Backend & Admin Studio (`apps/api`)**: Next.js App Router API + Editorial Admin Dashboard (`/admin`), Better Auth (`@better-auth/expo` + `expo-secure-store`), curriculum versioning, CSV/XLSX bulk import, Audio Studio (`pg-boss` worker + FFmpeg + local/R2 storage + spending controls), and confusion analytics.

## Run Tests

Use Node.js 24 and pnpm 10.13.1. From the repository root:

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd test
```

## Local Development Setup

This workspace uses Docker PostgreSQL `fluency-activator-postgres` at `127.0.0.1:55439` (`docker start fluency-activator-postgres`). Copy `apps/api/.env.example` to `apps/api/.env` for a new workspace, then from `apps/api`:

```powershell
pnpm.cmd db:generate
pnpm.cmd db:migrate
pnpm.cmd db:seed ../../curriculum/will-level-1.json
pnpm.cmd db:seed:boxes
pnpm.cmd admin:bootstrap
pnpm.cmd dev
```

In a second terminal, run the background audio worker if generating audio from `/admin/audio`:

```powershell
pnpm.cmd --filter @fluency/api worker:audio
```

## Run on a Physical Android Device

With Android Studio, Android SDK Platform 36, JDK 17, and `adb` configured, connect a device with USB debugging enabled and run from `apps/mobile`:

```powershell
adb reverse tcp:3000 tcp:3000
$env:EXPO_PUBLIC_API_URL = 'http://127.0.0.1:3000'
$env:FLUENCY_ALLOW_LOCAL_HTTP = '1'
pnpm.cmd exec expo prebuild --platform android --no-install
pnpm.cmd android
```

## Production Readiness

See [docs/PRODUCTION_READINESS.md](docs/PRODUCTION_READINESS.md), [Dockerfile](Dockerfile), [docker-compose.prod.yml](docker-compose.prod.yml), and [scripts/ops/](scripts/ops/backup-postgres.sh). Do not deploy or publish to Google Play without explicit approval.
