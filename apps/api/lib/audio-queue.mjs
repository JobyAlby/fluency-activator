import { PgBoss } from "pg-boss";
import {
  commitAudioBudget,
  evaluateBudgetCheck,
  getOrCreateBudgetPolicy,
  getUsageSummary,
  releaseAudioBudget,
  reserveAudioBudget,
} from "./audio-budget.mjs";
import {
  buildAudioCacheConfig,
  computeAudioCacheKey,
  synthesizeAudioToMp3,
} from "./audio-pipeline.mjs";
import { managedAudioUrl } from "./storage.mjs";

export const AUDIO_QUEUE_NAME = "audio-generation";

export async function createBoss(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to initialize pg-boss.");
  }
  const boss = new PgBoss(connectionString);
  boss.on("error", (error) => {
    console.error("[pg-boss]", error instanceof Error ? error.message : error);
  });
  await boss.start();
  await boss.createQueue(AUDIO_QUEUE_NAME, {
    retryLimit: 3,
    expireInSeconds: 300,
    heartbeatSeconds: 30,
  });
  return boss;
}

export function getSharedBoss(connectionString = process.env.DATABASE_URL) {
  if (!globalThis.fluencyBossPromise) {
    globalThis.fluencyBossPromise = createBoss(connectionString).catch((error) => {
      globalThis.fluencyBossPromise = undefined;
      throw error;
    });
  }
  return globalThis.fluencyBossPromise;
}

export async function linkAssetToRevision(prisma, { exerciseRevisionId, audioAsset }) {
  if (!exerciseRevisionId || !audioAsset) return;

  await prisma.exerciseAudioLink.upsert({
    where: { exerciseRevisionId_role: { exerciseRevisionId, role: "PRIMARY" } },
    create: {
      exerciseRevisionId,
      audioAssetId: audioAsset.id,
      role: "PRIMARY",
      isActive: true,
    },
    update: {
      audioAssetId: audioAsset.id,
      isActive: true,
    },
  });

  const revision = await prisma.exerciseRevision.update({
    where: { id: exerciseRevisionId },
    data: { audioUrl: audioAsset.url },
    include: {
      exercise: {
        include: {
          combination: {
            include: {
              fluencyBox: { select: { code: true } },
              subject: { select: { code: true } },
              verb: { select: { baseForm: true } },
            },
          },
        },
      },
    },
  });

  const ex = revision.exercise;
  if (ex?.publishedRevisionId === exerciseRevisionId && ex.combination?.subject && ex.combination?.verb) {
    await prisma.pattern.updateMany({
      where: {
        box: ex.combination.fluencyBox.code.toUpperCase(),
        level: ex.combination.level,
        subject: ex.combination.subject.code.toUpperCase(),
        verb: ex.combination.verb.baseForm.toUpperCase(),
        id: ex.code,
      },
      data: { audioUrl: audioAsset.url },
    });
  }
}

export async function enqueueAudioGeneration({
  db,
  boss,
  exerciseRevisionId,
  provider,
  model,
  voice,
  language = "en-US",
  speakingStyle,
  speakingRate = null,
  forceRegenerate = false,
  requestedById = null,
  env = process.env,
}) {
  const revision = await db.exerciseRevision.findUnique({
    where: { id: exerciseRevisionId },
    select: { id: true, answer: true },
  });
  if (!revision) {
    const err = new Error("Exercise revision not found.");
    err.code = "REVISION_NOT_FOUND";
    throw err;
  }

  const policy = await getOrCreateBudgetPolicy(db);
  const resolvedProvider = provider || policy.defaultProvider || "windows";
  const resolvedVoice =
    voice || (resolvedProvider === "gemini" ? policy.defaultVoice || "Kore" : undefined);

  const config = buildAudioCacheConfig({
    text: revision.answer,
    provider: resolvedProvider,
    model,
    voice: resolvedVoice,
    language,
    speakingStyle,
    speakingRate,
    env,
  });
  const cacheKey = computeAudioCacheKey(config);

  if (!forceRegenerate) {
    const existingAsset = await db.audioAsset.findUnique({ where: { cacheKey } });
    if (existingAsset) {
      await linkAssetToRevision(db, { exerciseRevisionId, audioAsset: existingAsset });
      const now = new Date();
      const job = await db.audioGenerationJob.create({
        data: {
          exerciseRevisionId,
          cacheKey,
          text: config.text,
          provider: config.provider,
          model: config.model,
          voice: config.voice,
          language: config.language,
          speakingStyle: config.style,
          speakingRate: config.speakingRate,
          status: "COMPLETED",
          attempts: 0,
          maxAttempts: policy.maxRetries,
          reusedCache: true,
          audioAssetId: existingAsset.id,
          requestedById,
          startedAt: now,
          completedAt: now,
        },
      });
      return { status: "reused", job, asset: existingAsset };
    }
  }

  const usage = await getUsageSummary(db);
  const check = evaluateBudgetCheck({
    policy,
    usage,
    provider: config.provider,
    characters: config.text.length,
    envAllowPaid: env.ALLOW_PAID_TTS === "1",
    env,
  });
  if (!check.ok) {
    const err = new Error(check.message);
    err.code = check.code;
    throw err;
  }

  const job = await db.audioGenerationJob.create({
    data: {
      exerciseRevisionId,
      cacheKey,
      text: config.text,
      provider: config.provider,
      model: config.model,
      voice: config.voice,
      language: config.language,
      speakingStyle: config.style,
      speakingRate: config.speakingRate,
      status: "QUEUED",
      maxAttempts: policy.maxRetries,
      requestedById,
    },
  });

  if (boss) {
    const pgBossJobId = await boss.send(
      AUDIO_QUEUE_NAME,
      { jobRecordId: job.id },
      {
        singletonKey: `${exerciseRevisionId}:${cacheKey}`,
        retryLimit: policy.maxRetries,
        expireInSeconds: 300,
      },
    );
    if (pgBossJobId) {
      await db.audioGenerationJob.update({
        where: { id: job.id },
        data: { pgBossJobId },
      });
    }
  }

  return { status: "queued", job };
}

export async function processAudioJob({
  db,
  storage,
  jobRecordId,
  env = process.env,
  synthesizeFn = synthesizeAudioToMp3,
}) {
  const job = await db.audioGenerationJob.findUnique({ where: { id: jobRecordId } });
  if (!job) return { skipped: true, reason: "missing" };
  if (job.status === "COMPLETED" || job.status === "CANCELLED") {
    return { skipped: true, reason: job.status.toLowerCase() };
  }

  await db.audioGenerationJob.update({
    where: { id: job.id },
    data: {
      status: "PROCESSING",
      startedAt: job.startedAt || new Date(),
      attempts: { increment: 1 },
      errorMessage: null,
    },
  });

  let providerInvoked = false;
  try {
    const existingAsset = await db.audioAsset.findUnique({ where: { cacheKey: job.cacheKey } });
    if (existingAsset) {
      const existingBytes = await storage.get(job.cacheKey);
      if (existingBytes) {
        if (job.exerciseRevisionId) {
          await linkAssetToRevision(db, {
            exerciseRevisionId: job.exerciseRevisionId,
            audioAsset: existingAsset,
          });
        }
        await db.audioGenerationJob.update({
          where: { id: job.id },
          data: {
            status: "COMPLETED",
            reusedCache: true,
            audioAssetId: existingAsset.id,
            completedAt: new Date(),
          },
        });
        return { reusedCache: true, asset: existingAsset };
      }
    }

    const config = buildAudioCacheConfig({
      text: job.text,
      provider: job.provider,
      model: job.model,
      voice: job.voice,
      language: job.language,
      speakingStyle: job.speakingStyle ?? undefined,
      speakingRate: job.speakingRate,
      env,
    });

    await reserveAudioBudget(db, {
      jobId: job.id,
      provider: config.provider,
      model: config.model,
      characters: config.text.length,
      envAllowPaid: env.ALLOW_PAID_TTS === "1",
      env,
    });

    providerInvoked = true;
    const { bytes, byteSize } = await synthesizeFn(config, env);
    await storage.put(job.cacheKey, bytes);
    await commitAudioBudget(db, job.id);

    const url = managedAudioUrl(job.cacheKey);
    const asset = await db.audioAsset.upsert({
      where: { cacheKey: job.cacheKey },
      create: {
        cacheKey: job.cacheKey,
        storageDriver: env.STORAGE_DRIVER ?? "local",
        storageKey: job.cacheKey,
        url,
        sourceType: "GENERATED",
        provider: config.provider,
        model: config.model,
        voice: config.voice,
        language: config.language,
        speakingStyle: config.style,
        speakingRate: config.speakingRate,
        text: config.text,
        mimeType: "audio/mpeg",
        byteSize,
        createdById: job.requestedById,
      },
      update: {
        byteSize,
        url,
      },
    });

    if (job.exerciseRevisionId) {
      await linkAssetToRevision(db, {
        exerciseRevisionId: job.exerciseRevisionId,
        audioAsset: asset,
      });
    }

    await db.audioGenerationJob.update({
      where: { id: job.id },
      data: {
        status: "COMPLETED",
        audioAssetId: asset.id,
        completedAt: new Date(),
      },
    });

    return { reusedCache: false, asset };
  } catch (error) {
    if (!providerInvoked) {
      await releaseAudioBudget(db, job.id).catch(() => {});
    }
    const safeMessage =
      error instanceof Error ? error.message.slice(0, 400) : "Audio generation failed.";
    await db.audioGenerationJob.update({
      where: { id: job.id },
      data: {
        status: "FAILED",
        errorMessage: safeMessage,
      },
    });
    throw error;
  }
}
