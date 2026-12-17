import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_BUDGET_POLICY,
  estimateTtsCostUsd,
  evaluateBudgetCheck,
} from "./audio-budget.mjs";

test("blocks Gemini TTS when paid generation is disabled in policy or env", () => {
  const usage = { dailyChars: 0, dailyCostUsd: 0, monthlyChars: 0, monthlyCostUsd: 0 };

  const policyDisabled = evaluateBudgetCheck({
    policy: { ...DEFAULT_BUDGET_POLICY, paidTtsEnabled: false },
    usage,
    provider: "gemini",
    characters: 20,
    envAllowPaid: true,
  });
  assert.equal(policyDisabled.ok, false);
  assert.equal(policyDisabled.code, "PAID_TTS_DISABLED");

  const envDisabled = evaluateBudgetCheck({
    policy: { ...DEFAULT_BUDGET_POLICY, paidTtsEnabled: true },
    usage,
    provider: "gemini",
    characters: 20,
    envAllowPaid: false,
  });
  assert.equal(envDisabled.ok, false);
  assert.equal(envDisabled.code, "PAID_TTS_DISABLED");
});

test("enforces daily/monthly character limits and USD cost limits separately", () => {
  const policy = {
    ...DEFAULT_BUDGET_POLICY,
    paidTtsEnabled: true,
    dailyCharLimit: 1000,
    monthlyCharLimit: 5000,
    dailyCostLimitUsd: 0.01,
    monthlyCostLimitUsd: 0.05,
  };

  const dailyCharBlock = evaluateBudgetCheck({
    policy,
    usage: { dailyChars: 990, dailyCostUsd: 0.001, monthlyChars: 990, monthlyCostUsd: 0.001 },
    provider: "gemini",
    characters: 20,
    envAllowPaid: true,
  });
  assert.equal(dailyCharBlock.ok, false);
  assert.equal(dailyCharBlock.code, "DAILY_CHAR_LIMIT_EXCEEDED");

  const dailyCostBlock = evaluateBudgetCheck({
    policy,
    usage: { dailyChars: 100, dailyCostUsd: 0.0099, monthlyChars: 100, monthlyCostUsd: 0.0099 },
    provider: "gemini",
    characters: 50,
    envAllowPaid: true,
  });
  assert.equal(dailyCostBlock.ok, false);
  assert.equal(dailyCostBlock.code, "DAILY_COST_LIMIT_EXCEEDED");

  const allowed = evaluateBudgetCheck({
    policy,
    usage: { dailyChars: 100, dailyCostUsd: 0.001, monthlyChars: 100, monthlyCostUsd: 0.001 },
    provider: "gemini",
    characters: 20,
    envAllowPaid: true,
  });
  assert.equal(allowed.ok, true);
  assert.equal(allowed.estimatedCostUsd, estimateTtsCostUsd("gemini", 20));
});

test("allows local Windows TTS without requiring paid flags", () => {
  const result = evaluateBudgetCheck({
    policy: DEFAULT_BUDGET_POLICY,
    usage: { dailyChars: 999999, dailyCostUsd: 999, monthlyChars: 999999, monthlyCostUsd: 999 },
    provider: "windows",
    characters: 20,
    envAllowPaid: false,
  });
  assert.equal(result.ok, true);
  assert.equal(result.estimatedCostUsd, 0);
});
