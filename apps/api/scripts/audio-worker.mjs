import { getOrCreateBudgetPolicy } from "../lib/audio-budget.mjs";
import { AUDIO_QUEUE_NAME, createBoss, processAudioJob } from "../lib/audio-queue.mjs";
import { db } from "../lib/db.mjs";
import { configuredAudioStorage } from "../lib/storage.mjs";

const isCheckMode = process.argv.includes("--check");

async function recoverStaleJobs() {
  const cutoff = new Date(Date.now() - 5 * 60 * 1000);
  const recovered = await db.audioGenerationJob.updateMany({
    where: {
      status: "PROCESSING",
      updatedAt: { lt: cutoff },
    },
    data: {
      status: "FAILED",
      errorMessage: "Worker restarted before job completion. Retry to regenerate.",
    },
  });
  if (recovered.count > 0) {
    console.info(`[audio-worker] Recovered ${recovered.count} stale PROCESSING job(s).`);
  }
}

async function main() {
  const boss = await createBoss(process.env.DATABASE_URL);
  const policy = await getOrCreateBudgetPolicy(db);
  const storage = await configuredAudioStorage(process.env);
  await recoverStaleJobs();

  if (isCheckMode) {
    console.info(`[audio-worker] Check OK (queue=${AUDIO_QUEUE_NAME}, concurrency=${policy.maxConcurrentJobs}).`);
    await boss.stop({ graceful: true, timeout: 5000 });
    await db.$disconnect();
    return;
  }

  const concurrency = Math.max(1, Math.min(5, policy.maxConcurrentJobs || 2));
  await boss.work(
    AUDIO_QUEUE_NAME,
    {
      localConcurrency: concurrency,
      batchSize: 1,
      heartbeatRefreshSeconds: 15,
    },
    async (jobs) => {
      for (const item of jobs) {
        const jobRecordId = item?.data?.jobRecordId;
        if (!jobRecordId) continue;
        await processAudioJob({ db, storage, jobRecordId, env: process.env });
      }
    },
  );

  console.info(`[audio-worker] Listening on ${AUDIO_QUEUE_NAME} (concurrency=${concurrency}).`);

  let stopping = false;
  const shutdown = async (signal) => {
    if (stopping) return;
    stopping = true;
    console.info(`[audio-worker] Received ${signal}, shutting down gracefully...`);
    await boss.stop({ graceful: true, timeout: 15_000 }).catch(() => {});
    await db.$disconnect().catch(() => {});
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch(async (error) => {
  console.error("[audio-worker] Fatal error:", error instanceof Error ? error.message : error);
  await db.$disconnect().catch(() => {});
  process.exit(1);
});
