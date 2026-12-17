import { configuredAudioStorage, isAudioKey } from "../../../../lib/storage.mjs";

export const runtime = "nodejs";
let storagePromise;

export async function GET(_request, { params }) {
  const { key } = await params;
  if (!isAudioKey(key)) return new Response(null, { status: 404 });
  try {
    storagePromise ??= configuredAudioStorage().catch((error) => {
      storagePromise = undefined;
      throw error;
    });
    const storage = await storagePromise;
    const asset = await storage.get(key);
    if (!asset) return new Response(null, { status: 404 });
    return new Response(asset, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(asset.length),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
