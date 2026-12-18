import { formatCombinedPrompt } from "../../../../../lib/audio-role.mjs";
import { getOrCreateBudgetPolicy, getUsageSummary } from "../../../../../lib/audio-budget.mjs";
import { AVAILABLE_VOICES } from "../../../../../lib/audio-pipeline.mjs";
import { requireApiAccess, jsonOk } from "../../../../../lib/auth-guard.mjs";
import { db } from "../../../../../lib/db.mjs";

export const runtime = "nodejs";

export async function GET(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  const [exercises, assets, jobs, policy, usage, storageAgg] = await Promise.all([
    db.exercise.findMany({
      orderBy: [{ combinationId: "asc" }, { position: "asc" }],
      include: {
        combination: {
          include: {
            fluencyBox: { select: { code: true, title: true } },
            subject: { select: { label: true } },
            verb: { select: { baseForm: true } },
          },
        },
        revisions: {
          where: { status: { not: "ARCHIVED" } },
          orderBy: [{ status: "desc" }, { version: "desc" }],
          take: 1,
          include: {
            audioLinks: {
              where: { isActive: true },
              include: {
                audioAsset: {
                  select: {
                    id: true,
                    cacheKey: true,
                    url: true,
                    sourceType: true,
                    provider: true,
                    voice: true,
                    byteSize: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    db.audioAsset.findMany({
      take: 100,
      orderBy: { createdAt: "desc" },
    }),
    db.audioGenerationJob.findMany({
      take: 50,
      orderBy: { createdAt: "desc" },
    }),
    getOrCreateBudgetPolicy(db),
    getUsageSummary(db),
    db.audioAsset.aggregate({
      _count: { _all: true },
      _sum: { byteSize: true },
    }),
  ]);

  const items = exercises
    .map((ex) => {
      const rev = ex.revisions[0];
      if (!rev) return null;
      const assetsByRole = Object.fromEntries(rev.audioLinks.map((link) => [link.role, link.audioAsset]));
      const primaryAsset = assetsByRole.PRIMARY ?? null;
      const effectiveAudioUrl = primaryAsset?.url || rev.audioUrl || null;
      return {
        exerciseId: ex.id,
        revisionId: rev.id,
        version: rev.version,
        exerciseCode: ex.code,
        boxTitle: ex.combination?.fluencyBox?.title || ex.combination?.fluencyBox?.code || "",
        level: ex.combination?.level ?? 1,
        label: rev.label,
        prompt: rev.prompt,
        answer: rev.answer,
        status: rev.status,
        audioUrl: effectiveAudioUrl,
        missingAudio: !effectiveAudioUrl,
        asset: primaryAsset,
        assetsByRole,
        combinedPrompt: formatCombinedPrompt(rev.prompt, rev.metadata),
      };
    })
    .filter(Boolean);

  return jsonOk({
    items,
    assets,
    jobs,
    policy,
    usage,
    storage: {
      driver: process.env.STORAGE_DRIVER ?? "local",
      assetCount: storageAgg._count._all,
      totalBytes: storageAgg._sum.byteSize ?? 0,
    },
    envStatus: {
      allowPaidTts: process.env.ALLOW_PAID_TTS === "1",
      hasGeminiApiKey: Boolean(process.env.GEMINI_API_KEY),
      geminiModel: process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts",
    },
    availableVoices: AVAILABLE_VOICES,
  });
}
