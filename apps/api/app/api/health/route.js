import { db } from "../../../lib/db.mjs";
import { validateProductionEnv } from "../../../lib/env-check.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  const headers = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };

  try {
    await db.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - startedAt;
    const envReport = validateProductionEnv(process.env);

    return Response.json(
      {
        status: "ok",
        service: "fluency-activator-api",
        timestamp: new Date().toISOString(),
        checks: {
          database: "ok",
          dbLatencyMs,
          storageDriver: process.env.STORAGE_DRIVER || "local",
          envValid: envReport.ok,
        },
      },
      { status: 200, headers },
    );
  } catch {
    return Response.json(
      {
        status: "degraded",
        service: "fluency-activator-api",
        timestamp: new Date().toISOString(),
        checks: {
          database: "error",
        },
      },
      { status: 503, headers },
    );
  }
}
