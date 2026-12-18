import { AUDIO_ROLES, audioTextForRole } from "../../../../../../lib/audio-role.mjs";
import { normalizeUploadedAudioToMp3 } from "../../../../../../lib/audio-pipeline.mjs";
import { linkAssetToRevision } from "../../../../../../lib/audio-queue.mjs";
import { recordAuditLog } from "../../../../../../lib/audit.mjs";
import { requireApiAccess, jsonError, jsonOk } from "../../../../../../lib/auth-guard.mjs";
import { db } from "../../../../../../lib/db.mjs";
import { configuredAudioStorage, MAX_AUDIO_BYTES, managedAudioUrl } from "../../../../../../lib/storage.mjs";

export const runtime = "nodejs";

export async function POST(request) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError(400, "INVALID_FORM", "Upload the audio recording using multipart/form-data.");
  }

  const file = formData.get("file");
  const exerciseRevisionId = String(formData.get("exerciseRevisionId") || "").trim();

  const role = String(formData.get("role") || "PRIMARY");
  if (!AUDIO_ROLES.includes(role)) return jsonError(400, "INVALID_ROLE", "Choose a valid recording type.");

  if (!exerciseRevisionId) {
    return jsonError(400, "MISSING_REVISION", "Select an exercise revision for this recording.");
  }
  if (!file || typeof file === "string") {
    return jsonError(400, "MISSING_FILE", "Choose an audio file to upload.");
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return jsonError(413, "FILE_TOO_LARGE", "Audio upload exceeds the 8 MiB limit.");
  }

  const revision = await db.exerciseRevision.findUnique({
    where: { id: exerciseRevisionId },
    select: { id: true, answer: true, prompt: true, metadata: true },
  });
  if (!revision) {
    return jsonError(404, "REVISION_NOT_FOUND", "Exercise revision not found.");
  }

  let normalized;
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    normalized = await normalizeUploadedAudioToMp3(buffer, file.name);
  } catch (error) {
    return jsonError(400, "INVALID_AUDIO_FILE", error instanceof Error ? error.message : "Invalid audio file.");
  }

  try {
    const storage = await configuredAudioStorage();
    if (!(await storage.get(normalized.cacheKey))) {
      await storage.put(normalized.cacheKey, normalized.bytes);
    }

    const url = managedAudioUrl(normalized.cacheKey);
    const asset = await db.audioAsset.upsert({
      where: { cacheKey: normalized.cacheKey },
      create: {
        cacheKey: normalized.cacheKey,
        storageDriver: process.env.STORAGE_DRIVER ?? "local",
        storageKey: normalized.cacheKey,
        url,
        sourceType: "MANUAL_UPLOAD",
        provider: "manual",
        model: "manual-upload",
        voice: "human",
        language: role === "PRIMARY" ? "en-US" : "ml-IN",
        text: audioTextForRole(revision, role),
        mimeType: "audio/mpeg",
        byteSize: normalized.byteSize,
        createdById: access.user.id,
      },
      update: {
        byteSize: normalized.byteSize,
        url,
      },
    });

    await linkAssetToRevision(db, { exerciseRevisionId, audioAsset: asset, role });

    await recordAuditLog({
      actorId: access.user.id,
      action: "AUDIO_MANUAL_UPLOADED",
      targetType: "AudioAsset",
      targetId: asset.id,
      details: { exerciseRevisionId, role, filename: file.name, byteSize: normalized.byteSize },
    });

    return jsonOk({ asset }, 201);
  } catch (error) {
    return jsonError(500, "UPLOAD_FAILED", error instanceof Error ? error.message : "Could not store uploaded audio.");
  }
}
