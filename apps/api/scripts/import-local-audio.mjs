import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { buildInitialFourBoxCurriculum } from "../../../curriculum/initial-four-boxes.mjs";
import { audioTextForRole } from "../lib/audio-role.mjs";
import { linkAssetToRevision } from "../lib/audio-queue.mjs";
import { configuredAudioStorage, managedAudioUrl, MAX_AUDIO_BYTES } from "../lib/storage.mjs";

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const mappingKey = (exerciseCode, role) => JSON.stringify([exerciseCode, role]);

function expectedMappings() {
  const mappings = new Map();
  for (const combination of buildInitialFourBoxCurriculum().combinations) {
    for (const exercise of combination.exercises) {
      const roles = ["PRIMARY", "QUESTION"];
      if (audioTextForRole(exercise, "QUESTION") !== audioTextForRole(exercise, "COMBINED_QUESTION")) {
        roles.push("COMBINED_QUESTION");
      }
      for (const role of roles) {
        mappings.set(mappingKey(exercise.code, role), {
          text: audioTextForRole(exercise, role),
          voice: role === "PRIMARY" ? "en-US-BrianNeural" : "ml-IN-SobhanaNeural",
        });
      }
    }
  }
  return mappings;
}

async function validateManifest(path) {
  const rows = JSON.parse(await readFile(path, "utf8"));
  const expected = expectedMappings();
  if (!Array.isArray(rows) || rows.length !== expected.size) {
    throw new Error("Manifest must contain all " + expected.size + " curriculum mappings.");
  }
  const files = new Map();
  for (const row of rows) {
    const key = mappingKey(row.exerciseCode, row.role);
    const item = expected.get(key);
    if (!item || row.text !== item.text || row.voice !== item.voice || row.status !== "done"
      || !/^clips\/[a-f0-9]{64}\.mp3$/.test(row.file)
      || !/^[a-f0-9]{64}$/.test(row.sha256)
      || !Number.isFinite(row.durationSeconds) || row.durationSeconds <= 0) {
      throw new Error("Invalid or incomplete mapping: " + key);
    }
    expected.delete(key);
    if (!files.has(row.file)) files.set(row.file, await readFile(resolve(dirname(path), row.file)));
    const bytes = files.get(row.file);
    if (!bytes.length || bytes.length > MAX_AUDIO_BYTES || hash(bytes) !== row.sha256) {
      throw new Error("Invalid MP3 size or checksum: " + row.file);
    }
  }
  return { rows, files };
}

async function resolveRevisions(db, rows) {
  const records = await db.exercise.findMany({
    where: { code: { in: [...new Set(rows.map((row) => row.exerciseCode))] }, publishedRevisionId: { not: null } },
    select: { code: true, publishedRevisionId: true, revisions: {
      select: { id: true, prompt: true, answer: true, metadata: true },
    } },
  });
  const revisions = new Map();
  for (const record of records) {
    if (revisions.has(record.code)) throw new Error("Ambiguous published exercise: " + record.code);
    revisions.set(record.code, record.revisions.find((revision) => revision.id === record.publishedRevisionId));
  }
  return rows.map((row) => {
    const revision = revisions.get(row.exerciseCode);
    if (!revision || audioTextForRole(revision, row.role) !== row.text) {
      throw new Error("Published revision is missing or differs from manifest: " + row.exerciseCode + " " + row.role);
    }
    return { ...row, revisionId: revision.id };
  });
}

async function importRecord(db, storage, driver, row, bytes, replace) {
  const storageKey = row.sha256 + ".mp3";
  const cacheKey = hash(JSON.stringify(["edge-tts", driver, row.voice, row.role, row.text, row.sha256])) + ".mp3";
  const where = { exerciseRevisionId_role: { exerciseRevisionId: row.revisionId, role: row.role } };
  const existing = await db.exerciseAudioLink.findUnique({ where });
  if (existing?.isActive && !replace) return "preserved";

  let persisted = await storage.get(storageKey);
  if (!persisted) {
    await storage.put(storageKey, bytes);
    persisted = await storage.get(storageKey);
  }
  if (!persisted || hash(persisted) !== row.sha256) throw new Error("Storage verification failed: " + storageKey);

  return db.$transaction(async (tx) => {
    const current = await tx.exerciseAudioLink.findUnique({ where });
    if (current?.isActive && !replace) return "preserved";
    const asset = await tx.audioAsset.upsert({
      where: { cacheKey },
      create: {
        cacheKey, storageDriver: driver, storageKey, url: managedAudioUrl(storageKey),
        provider: "edge-tts", model: "edge-neural", voice: row.voice,
        language: row.role === "PRIMARY" ? "en-US" : "ml-IN", text: row.text,
        byteSize: bytes.length, durationMs: Math.round(row.durationSeconds * 1000),
      },
      update: {},
    });
    if (current?.isActive && current.audioAssetId === asset.id) return "preserved";
    await linkAssetToRevision(tx, { exerciseRevisionId: row.revisionId, audioAsset: asset, role: row.role });
    return "linked";
  }, { isolationLevel: "Serializable" });
}

async function main() {
  const { values } = parseArgs({ options: {
    manifest: { type: "string" }, apply: { type: "boolean" }, "verify-files": { type: "boolean" },
    "dry-run": { type: "boolean" }, replace: { type: "boolean" },
  } });
  if (!values.manifest || (values.apply && (values["dry-run"] || values["verify-files"]))
    || (values.replace && !values.apply)) throw new Error("Pass --manifest PATH and optionally --verify-files, --dry-run, or --apply [--replace].");
  const { rows, files } = await validateManifest(resolve(values.manifest));
  console.log("Verified " + rows.length + " mappings and " + files.size + " MP3 checksums.");
  if (values["verify-files"]) return;
  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient();
  try {
    const resolved = await resolveRevisions(db, rows);
    console.log("Matched " + resolved.length + " mappings to published revisions.");
    if (!values.apply) return;
    const driver = process.env.STORAGE_DRIVER ?? "local";
    const storage = await configuredAudioStorage();
    const counts = { linked: 0, preserved: 0 };
    for (const row of resolved) {
      counts[await importRecord(db, storage, driver, row, files.get(row.file), values.replace)]++;
    }
    console.log(counts);
  } finally {
    await db.$disconnect();
  }
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
