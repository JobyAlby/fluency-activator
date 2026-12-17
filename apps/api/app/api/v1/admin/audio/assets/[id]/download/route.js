import { requireApiAccess, jsonError } from "../../../../../../../../lib/auth-guard.mjs";
import { db } from "../../../../../../../../lib/db.mjs";
import { configuredAudioStorage, isAudioKey } from "../../../../../../../../lib/storage.mjs";

export const runtime = "nodejs";

export async function GET(request, context) {
  const access = await requireApiAccess(request, { requireRole: "ADMIN" });
  if (!access.ok) return access.response;

  const { id } = await context.params;
  const asset = await db.audioAsset.findUnique({ where: { id } });
  if (!asset || !isAudioKey(asset.storageKey)) {
    return jsonError(404, "ASSET_NOT_FOUND", "Audio asset not found.");
  }

  const storage = await configuredAudioStorage();
  const bytes = await storage.get(asset.storageKey);
  if (!bytes) {
    return jsonError(404, "FILE_MISSING", "Audio file is missing from storage.");
  }

  return new Response(bytes, {
    status: 200,
    headers: {
      "Content-Type": "audio/mpeg",
      "Content-Length": String(bytes.length),
      "Content-Disposition": `attachment; filename="${asset.cacheKey}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
