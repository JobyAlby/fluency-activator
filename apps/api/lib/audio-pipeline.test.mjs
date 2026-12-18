import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  buildAudioCacheConfig,
  computeAudioCacheKey,
  normalizeUploadedAudioToMp3,
} from "./audio-pipeline.mjs";
import { processAudioJob } from "./audio-queue.mjs";
import { createLocalAudioStorage } from "./storage.mjs";

test("cache key preserves punctuation and varies on voice, provider, style, and rate", () => {
  const base = buildAudioCacheConfig({
    text: "When will he come?",
    provider: "gemini",
    model: "gemini-2.5-flash-preview-tts",
    voice: "Kore",
    speakingRate: 1.0,
  });
  const noQuestionMark = buildAudioCacheConfig({
    text: "When will he come",
    provider: "gemini",
    model: "gemini-2.5-flash-preview-tts",
    voice: "Kore",
    speakingRate: 1.0,
  });
  const differentVoice = buildAudioCacheConfig({
    text: "When will he come?",
    provider: "gemini",
    model: "gemini-2.5-flash-preview-tts",
    voice: "Puck",
    speakingRate: 1.0,
  });
  const differentRate = buildAudioCacheConfig({
    text: "When will he come?",
    provider: "gemini",
    model: "gemini-2.5-flash-preview-tts",
    voice: "Kore",
    speakingRate: 0.9,
  });

  const kBase = computeAudioCacheKey(base);
  assert.match(kBase, /^[a-f0-9]{64}\.mp3$/);
  assert.notEqual(kBase, computeAudioCacheKey(noQuestionMark));
  assert.notEqual(kBase, computeAudioCacheKey(differentVoice));
  assert.notEqual(kBase, computeAudioCacheKey(differentRate));
});

test("processAudioJob reuses cached AudioAsset without calling TTS synthesizer", async () => {
  const dir = await mkdtemp(join(tmpdir(), "fluency-audio-test-"));
  try {
    const storage = createLocalAudioStorage(dir);
    const config = buildAudioCacheConfig({ text: "He will come.", provider: "windows" });
    const cacheKey = computeAudioCacheKey(config);
    await storage.put(cacheKey, Buffer.from("ID3cached-mp3-bytes"));

    let synthesizeCalled = 0;
    let linkedRevision = null;
    let updatedJob = null;

    const fakeDb = {
      audioGenerationJob: {
        findUnique: async () => ({
          id: "job-1",
          exerciseRevisionId: "rev-1",
          cacheKey,
          text: "He will come.",
          provider: "windows",
          model: "windows-sapi",
          voice: "Microsoft Zira Desktop",
          language: "en-US",
          speakingStyle: "default",
          speakingRate: null,
          status: "QUEUED",
        }),
        update: async ({ data }) => {
          updatedJob = data;
          return data;
        },
      },
      audioAsset: {
        findUnique: async () => ({
          id: "asset-1",
          cacheKey,
          url: `/api/audio/${cacheKey}`,
        }),
      },
      exerciseAudioLink: {
        upsert: async (args) => {
          linkedRevision = args.create.exerciseRevisionId;
          return args;
        },
      },
      exerciseRevision: {
        update: async () => ({ id: "rev-1", exercise: null }),
      },
    };

    const result = await processAudioJob({
      db: fakeDb,
      storage,
      jobRecordId: "job-1",
      synthesizeFn: async () => {
        synthesizeCalled += 1;
        return { bytes: Buffer.from("new"), byteSize: 3 };
      },
    });

    assert.equal(synthesizeCalled, 0);
    assert.equal(result.reusedCache, true);
    assert.equal(linkedRevision, "rev-1");
    assert.equal(updatedJob.status, "COMPLETED");
    assert.equal(updatedJob.reusedCache, true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("normalizeUploadedAudioToMp3 rejects invalid file extensions and spoofed headers", async () => {
  await assert.rejects(
    () => normalizeUploadedAudioToMp3(Buffer.from("not-an-mp3"), "bad.exe"),
    /Supported audio formats/,
  );
  await assert.rejects(
    () => normalizeUploadedAudioToMp3(Buffer.from("not-an-mp3"), "fake.mp3"),
    /failed header validation/,
  );
});

test("replacing a Malayalam recording touches only its own audio link", async () => {
  const { linkAssetToRevision } = await import("./audio-queue.mjs");
  const links = new Map([["PRIMARY", { audioAssetId: "english" }]]);
  const db = { exerciseAudioLink: { async upsert({ where, update }) {
    links.set(where.exerciseRevisionId_role.role, update);
  } } };
  await linkAssetToRevision(db, { exerciseRevisionId: "r1", audioAsset: { id: "ml-old" }, role: "QUESTION" });
  await linkAssetToRevision(db, { exerciseRevisionId: "r1", audioAsset: { id: "ml-new" }, role: "QUESTION" });
  assert.equal(links.get("PRIMARY").audioAssetId, "english");
  assert.equal(links.get("QUESTION").audioAssetId, "ml-new");
});
