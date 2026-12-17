# Fluency Activator — Production Readiness & Operations Guide

> **Deployment Safety:** Do not deploy or publish to production servers or Google Play without explicit project-owner approval. Keep existing production services (such as SalesApp or Cataclysm) completely untouched.

---

## 1. Architecture Summary (3 Isolated Services)

Per Section 29 of `PROJECT_SPEC.md`, production runs three isolated services defined in [`docker-compose.prod.yml`](../docker-compose.prod.yml):

1. **`fluency-web`** — Next.js App Router API + Admin Studio (`/admin`) behind Traefik TLS (`APP_DOMAIN`), exposing `/api/health`.
2. **`fluency-postgres`** — Dedicated `postgres:16-alpine` instance on an internal-only Docker network (`fluency_internal`), with no public host port.
3. **`fluency-worker`** — Dedicated Node.js `pg-boss` worker (`pnpm --filter @fluency/api worker:audio`) with graceful `SIGTERM` shutdown (`stop_grace_period: 20s`).

---

## 2. Production Security & Environment Verification

- Copy [`apps/api/.env.production.example`](../apps/api/.env.production.example) to `apps/api/.env.production` on the host.
- Generate a unique 64-character hex secret for `BETTER_AUTH_SECRET` (`openssl rand -hex 32`).
- Use `https://` for `BETTER_AUTH_URL` and `EXPO_PUBLIC_API_URL`.
- Never set `FLUENCY_ALLOW_LOCAL_HTTP=1` on release Android builds (`usesCleartextTraffic` defaults to `false`).
- Security headers (`X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`) are configured in [`apps/api/next.config.mjs`](../apps/api/next.config.mjs).
- Rate limiting is active on authentication (`/api/auth/[...all]`), session creation (`/api/v1/sessions`), and answer submission (`/api/v1/sessions/[sessionId]/answer`).

---

## 3. Production Cost Verification (Zero Mandatory Paid AI)

- Student practice and formal assessments use native Android speech recognition, deterministic rule evaluation (`packages/learning`), PostgreSQL curriculum, and pre-generated cached MP3 audio.
- Paid Gemini TTS is **disabled by default** (`ALLOW_PAID_TTS=0` and `AudioBudgetPolicy.paidTtsEnabled=false`).
- When admin TTS is enabled, `ApiUsageLedger` atomically enforces daily/monthly character limits and USD cost limits in `Serializable` transactions before invoking Gemini.

---

## 4. Cloudflare R2 Setup

1. Create a **private** R2 bucket (e.g., `fluency-audio-prod`). Do not enable public bucket listing.
2. Create an R2 API token scoped **only** to Object Read & Write on `fluency-audio-prod`.
3. Configure `STORAGE_DRIVER=s3`, `STORAGE_S3_BUCKET`, `STORAGE_S3_ENDPOINT`, `STORAGE_S3_REGION=auto`, `STORAGE_S3_FORCE_PATH_STYLE=1`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY`.

---

## 5. Dokploy Deployment Steps (Run Only When Approved)

1. Provision an isolated Dokploy Compose project pointing to this repository (`docker-compose.prod.yml`) on a VPS with measured capacity (>= 2 GB RAM recommended for Postgres + Next.js + Worker).
2. Configure `APP_DOMAIN`, `POSTGRES_PASSWORD`, and `apps/api/.env.production`.
3. Deploy the stack (`fluency-web` runs `prisma migrate deploy` automatically on startup).
4. Seed approved curriculum and bootstrap the initial admin:
   - `docker exec -it <web-container> pnpm --filter @fluency/api db:seed:boxes`
   - `docker exec -it <web-container> pnpm --filter @fluency/api admin:bootstrap`

---

## 6. Monitoring (Better Stack Compatible)

- Configure Better Stack Uptime monitor against `https://<APP_DOMAIN>/api/health` (expected HTTP `200`, JSON `"status":"ok"`).
- `GET /api/health` verifies PostgreSQL connectivity (`SELECT 1`), reports `dbLatencyMs`, and checks environment readiness without leaking secrets.

---

## 7. Database Backups & Disaster Recovery

- **Automated Backup (Linux/VPS):** Schedule [`scripts/ops/backup-postgres.sh`](../scripts/ops/backup-postgres.sh) via cron (e.g., daily at `02:00 UTC`), optionally setting `BACKUP_R2_S3_URI` for off-site Cloudflare R2 storage.
- **Restore Drill:** Test restoration regularly in a non-production container using [`scripts/ops/restore-postgres.sh`](../scripts/ops/restore-postgres.sh):
  ```bash
  ./scripts/ops/restore-postgres.sh /var/backups/fluency-activator/fluency-YYYYMMDDTHHMMSSZ.dump --confirm-restore
  ```

---

## 8. Android Release APK & AAB Builds

Configuration is defined in [`apps/mobile/app.config.js`](../apps/mobile/app.config.js) and [`apps/mobile/eas.json`](../apps/mobile/eas.json):

- **Internal Preview APK (physical device QA):**
  ```powershell
  $env:EXPO_PUBLIC_API_URL = 'https://api.fluencyactivator.example.com'
  pnpm.cmd --filter @fluency/mobile exec eas build --platform android --profile preview
  ```
- **Local Gradle Release AAB (or EAS Production AAB):**
  ```powershell
  $env:EXPO_PUBLIC_API_URL = 'https://api.fluencyactivator.example.com'
  pnpm.cmd --filter @fluency/mobile exec expo prebuild --platform android --no-install
  Set-Location apps/mobile/android; .\gradlew.bat bundleRelease
  ```
  *(Configure a release keystore in `apps/mobile/android/app/build.gradle` or use EAS managed credentials before Google Play upload.)*

---

## 9. Google Play Store Readiness Checklist

- **Privacy Policy URL:** Hosted at `https://<APP_DOMAIN>/privacy` ([`apps/api/app/privacy/page.js`](../apps/api/app/privacy/page.js)).
- **Account & Data Deletion:** Students can delete their account and associated learning data via authenticated `DELETE /api/v1/profile`.
- **Permissions Justification:** Only `RECORD_AUDIO` (user-triggered speaking practice via native Android speech recognition) and `INTERNET` (API & cached audio download).
- **Physical Device Verification:** Verify on at least two physical Android devices: microphone granted/denied flows, typed fallback, Malayalam Unicode rendering (`NotoSansMalayalam`), cached audio offline replay, dark/light themes, large text, and back-button navigation.
