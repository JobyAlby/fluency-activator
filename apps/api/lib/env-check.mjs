const DEV_DEFAULT_SECRET = "dev-only-secret-change-in-production-32chars";

export function validateProductionEnv(env = process.env) {
  const errors = [];
  const warnings = [];
  const isProd = env.NODE_ENV === "production";

  if (!env.DATABASE_URL || !/^postgres(ql)?:\/\//i.test(env.DATABASE_URL)) {
    errors.push("DATABASE_URL must be a valid PostgreSQL connection URL.");
  }

  const secret = env.BETTER_AUTH_SECRET || "";
  if (secret.length < 32 || secret === DEV_DEFAULT_SECRET || secret.includes("REPLACE_WITH")) {
    const msg = "BETTER_AUTH_SECRET must be a unique random string of at least 32 characters.";
    if (isProd) errors.push(msg);
    else warnings.push(msg);
  }

  const authUrl = env.BETTER_AUTH_URL || "";
  if (isProd) {
    if (!authUrl.startsWith("https://")) {
      errors.push("BETTER_AUTH_URL must use https:// in production.");
    }
  } else if (!authUrl) {
    warnings.push("BETTER_AUTH_URL is unset; defaulting to http://127.0.0.1:3000 in development.");
  }

  const driver = env.STORAGE_DRIVER || "local";
  if (driver === "s3") {
    const requiredS3 = [
      "STORAGE_S3_BUCKET",
      "STORAGE_S3_ENDPOINT",
      "AWS_ACCESS_KEY_ID",
      "AWS_SECRET_ACCESS_KEY",
    ];
    for (const key of requiredS3) {
      if (!env[key]?.trim()) {
        errors.push(`${key} is required when STORAGE_DRIVER=s3.`);
      }
    }
  } else if (isProd) {
    warnings.push("STORAGE_DRIVER=local is active in production; Cloudflare R2 (STORAGE_DRIVER=s3) is recommended.");
  }

  if (env.ALLOW_PAID_TTS === "1") {
    if (!env.GEMINI_API_KEY?.trim()) {
      errors.push("GEMINI_API_KEY is required when ALLOW_PAID_TTS=1.");
    }
    if (!env.GEMINI_TTS_MODEL?.trim()) {
      errors.push("GEMINI_TTS_MODEL is required when ALLOW_PAID_TTS=1.");
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
  };
}
