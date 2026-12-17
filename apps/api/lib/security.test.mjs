import test from "node:test";
import assert from "node:assert/strict";
import { validateProductionEnv } from "./env-check.mjs";
import { createRateLimiter, enforceRateLimit } from "./rate-limit.mjs";

test("rate limiter enforces threshold, returns 429 with Retry-After, and resets after window", async () => {
  let fakeNow = 1000;
  const limiter = createRateLimiter({ windowMs: 10_000, max: 2, nowFn: () => fakeNow });

  assert.equal(enforceRateLimit(limiter, "ip:1"), null);
  assert.equal(enforceRateLimit(limiter, "ip:1"), null);

  const blocked = enforceRateLimit(limiter, "ip:1");
  assert.ok(blocked instanceof Response);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get("Retry-After"), "10");
  const body = await blocked.json();
  assert.equal(body.error.code, "RATE_LIMITED");

  fakeNow += 10_001;
  assert.equal(enforceRateLimit(limiter, "ip:1"), null);
});

test("validateProductionEnv rejects insecure production configs and accepts valid ones", () => {
  const invalid = validateProductionEnv({
    NODE_ENV: "production",
    DATABASE_URL: "mysql://bad",
    BETTER_AUTH_SECRET: "short",
    BETTER_AUTH_URL: "http://example.com",
    STORAGE_DRIVER: "s3",
    ALLOW_PAID_TTS: "1",
  });

  assert.equal(invalid.ok, false);
  assert.ok(invalid.errors.some((e) => e.includes("DATABASE_URL")));
  assert.ok(invalid.errors.some((e) => e.includes("BETTER_AUTH_SECRET")));
  assert.ok(invalid.errors.some((e) => e.includes("https://")));
  assert.ok(invalid.errors.some((e) => e.includes("STORAGE_S3_BUCKET")));
  assert.ok(invalid.errors.some((e) => e.includes("GEMINI_API_KEY")));

  const valid = validateProductionEnv({
    NODE_ENV: "production",
    DATABASE_URL: "postgresql://fluency:pw@fluency-postgres:5432/fluency_activator",
    BETTER_AUTH_SECRET: "a".repeat(64),
    BETTER_AUTH_URL: "https://api.fluencyactivator.example.com",
    STORAGE_DRIVER: "s3",
    STORAGE_S3_BUCKET: "fluency-audio-prod",
    STORAGE_S3_ENDPOINT: "https://acc.r2.cloudflarestorage.com",
    AWS_ACCESS_KEY_ID: "key",
    AWS_SECRET_ACCESS_KEY: "secret",
    ALLOW_PAID_TTS: "0",
  });

  assert.equal(valid.ok, true);
  assert.equal(valid.errors.length, 0);
});
