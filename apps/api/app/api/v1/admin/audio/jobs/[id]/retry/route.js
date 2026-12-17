import { AUDIO_QUEUE_NAME, getSharedBoss } from "../../../../../../../../lib/audio-queue.mjs";
import { recordAuditLog } from "../../../../../../../../lib/audit.mjs";
import { requireApiAccess, jsonError, jsonOk } from "../../../../../../../../lib/auth-guard.mjs";
import { db } from "../../../../../../../../lib/db.mjs";

export const runtime = "nodejs";

export async function POST(request, context) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  const { id } = await context.params;
  const job = await db.audioGenerationJob.findUnique({ where: { id } });
  if (!job) {
    return jsonError(404, "JOB_NOT_FOUND", "Audio generation job not found.");
  }
  if (job.status !== "FAILED") {
    return jsonError(400, "INVALID_JOB_STATE", "Only FAILED jobs can be retried.");
  }

  const boss = await getSharedBoss();
  const updated = await db.audioGenerationJob.update({
    where: { id: job.id },
    data: {
      status: "QUEUED",
      errorMessage: null,
    },
  });

  const pgBossJobId = await boss.send(
    AUDIO_QUEUE_NAME,
    { jobRecordId: job.id },
    {
      retryLimit: job.maxAttempts,
      expireInSeconds: 300,
    },
  );
  if (pgBossJobId) {
    await db.audioGenerationJob.update({
      where: { id: job.id },
      data: { pgBossJobId },
    });
  }

  await recordAuditLog({
    actorId: access.user.id,
    action: "AUDIO_JOB_RETRIED",
    targetType: "AudioGenerationJob",
    targetId: job.id,
    details: { cacheKey: job.cacheKey },
  });

  return jsonOk({ job: updated });
}
