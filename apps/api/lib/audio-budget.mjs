export const DEFAULT_BUDGET_POLICY = Object.freeze({
  id: "default",
  paidTtsEnabled: false,
  dailyCharLimit: 10_000,
  monthlyCharLimit: 100_000,
  dailyCostLimitUsd: 5.0,
  monthlyCostLimitUsd: 50.0,
  maxConcurrentJobs: 2,
  maxRetries: 3,
  defaultProvider: "windows",
  defaultVoice: "Kore",
});

export function estimateTtsCostUsd(provider, characters, env = process.env) {
  if (provider !== "gemini") return 0;
  const perChar = Number(env.GEMINI_TTS_USD_PER_CHAR ?? "0.000016");
  const safeRate = Number.isFinite(perChar) && perChar >= 0 ? perChar : 0.000016;
  return Number((characters * safeRate).toFixed(6));
}

export function evaluateBudgetCheck({
  policy,
  usage,
  provider,
  characters,
  envAllowPaid = false,
  env = process.env,
}) {
  const estimatedCostUsd = estimateTtsCostUsd(provider, characters, env);

  if (provider !== "gemini") {
    return { ok: true, estimatedCostUsd: 0 };
  }

  if (!envAllowPaid || !policy.paidTtsEnabled) {
    return {
      ok: false,
      code: "PAID_TTS_DISABLED",
      message: "Paid Gemini TTS generation is disabled. Enable it in Audio Studio policy and set ALLOW_PAID_TTS=1.",
      estimatedCostUsd,
    };
  }

  if (usage.dailyChars + characters > policy.dailyCharLimit) {
    return {
      ok: false,
      code: "DAILY_CHAR_LIMIT_EXCEEDED",
      message: `Daily TTS character limit (${policy.dailyCharLimit}) would be exceeded.`,
      estimatedCostUsd,
    };
  }

  if (usage.monthlyChars + characters > policy.monthlyCharLimit) {
    return {
      ok: false,
      code: "MONTHLY_CHAR_LIMIT_EXCEEDED",
      message: `Monthly TTS character limit (${policy.monthlyCharLimit}) would be exceeded.`,
      estimatedCostUsd,
    };
  }

  if (usage.dailyCostUsd + estimatedCostUsd > policy.dailyCostLimitUsd) {
    return {
      ok: false,
      code: "DAILY_COST_LIMIT_EXCEEDED",
      message: `Daily estimated TTS budget ($${policy.dailyCostLimitUsd.toFixed(2)}) would be exceeded.`,
      estimatedCostUsd,
    };
  }

  if (usage.monthlyCostUsd + estimatedCostUsd > policy.monthlyCostLimitUsd) {
    return {
      ok: false,
      code: "MONTHLY_COST_LIMIT_EXCEEDED",
      message: `Monthly estimated TTS budget ($${policy.monthlyCostLimitUsd.toFixed(2)}) would be exceeded.`,
      estimatedCostUsd,
    };
  }

  return { ok: true, estimatedCostUsd };
}

export async function getOrCreateBudgetPolicy(prisma) {
  return prisma.audioBudgetPolicy.upsert({
    where: { id: "default" },
    create: { ...DEFAULT_BUDGET_POLICY },
    update: {},
  });
}

export async function getUsageSummary(prisma, now = new Date()) {
  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const [dailyAgg, monthlyAgg] = await Promise.all([
    prisma.apiUsageLedger.aggregate({
      where: {
        createdAt: { gte: startOfDay },
        status: { in: ["RESERVED", "COMMITTED"] },
      },
      _sum: { characters: true, estimatedCostUsd: true },
    }),
    prisma.apiUsageLedger.aggregate({
      where: {
        createdAt: { gte: startOfMonth },
        status: { in: ["RESERVED", "COMMITTED"] },
      },
      _sum: { characters: true, estimatedCostUsd: true },
    }),
  ]);

  return {
    dailyChars: dailyAgg._sum.characters ?? 0,
    dailyCostUsd: Number((dailyAgg._sum.estimatedCostUsd ?? 0).toFixed(6)),
    monthlyChars: monthlyAgg._sum.characters ?? 0,
    monthlyCostUsd: Number((monthlyAgg._sum.estimatedCostUsd ?? 0).toFixed(6)),
  };
}

export async function reserveAudioBudget(
  prisma,
  { jobId, provider, model, characters, envAllowPaid = process.env.ALLOW_PAID_TTS === "1", env = process.env },
) {
  return prisma.$transaction(
    async (tx) => {
      const policy = await getOrCreateBudgetPolicy(tx);
      const usage = await getUsageSummary(tx);
      const check = evaluateBudgetCheck({ policy, usage, provider, characters, envAllowPaid, env });

      if (!check.ok) {
        const err = new Error(check.message);
        err.code = check.code;
        throw err;
      }

      const existing = jobId
        ? await tx.apiUsageLedger.findUnique({ where: { jobId } })
        : null;
      if (existing) return existing;

      return tx.apiUsageLedger.create({
        data: {
          jobId: jobId || null,
          provider,
          model,
          characters,
          estimatedCostUsd: check.estimatedCostUsd,
          status: "RESERVED",
        },
      });
    },
    { isolationLevel: "Serializable" },
  );
}

export async function commitAudioBudget(prisma, jobId, providerReportedUnits = null) {
  if (!jobId) return null;
  return prisma.apiUsageLedger.updateMany({
    where: { jobId, status: "RESERVED" },
    data: {
      status: "COMMITTED",
      ...(providerReportedUnits !== null ? { providerReportedUnits } : {}),
    },
  });
}

export async function releaseAudioBudget(prisma, jobId) {
  if (!jobId) return null;
  return prisma.apiUsageLedger.updateMany({
    where: { jobId, status: "RESERVED" },
    data: { status: "RELEASED" },
  });
}
