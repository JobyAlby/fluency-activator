import { randomUUID } from "node:crypto";
import { link, mkdir, open, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

export const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
export const isAudioKey = (key) => typeof key === "string" && /^[a-f0-9]{64}\.mp3$/.test(key);
export const managedAudioUrl = (key) => `/api/audio/${validateKey(key)}`;

function validateKey(key) {
  if (!isAudioKey(key)) throw new Error("Invalid audio asset key.");
  return key;
}

function validateSize(size) {
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_AUDIO_BYTES) {
    throw new Error("Audio asset is empty or larger than 8 MiB.");
  }
}

export function createLocalAudioStorage(directory) {
  const folder = resolve(directory);
  return {
    async get(key) {
      const file = join(folder, validateKey(key));
      let handle;
      try {
        handle = await open(file, "r");
        const stats = await handle.stat();
        if (!stats.isFile()) throw new Error("Invalid audio asset.");
        validateSize(stats.size);
        const bytes = Buffer.alloc(stats.size);
        for (let offset = 0; offset < bytes.length;) {
          const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset, offset);
          if (bytesRead === 0) throw new Error("Audio asset was truncated.");
          offset += bytesRead;
        }
        return bytes;
      } catch (error) {
        if (error.code === "ENOENT") return null;
        throw error;
      } finally {
        await handle?.close();
      }
    },

    async put(key, bytes) {
      const file = join(folder, validateKey(key));
      validateSize(bytes.length);
      await mkdir(folder, { recursive: true });
      const draft = join(folder, `.${randomUUID()}.tmp`);
      await writeFile(draft, bytes, { flag: "wx" });
      try {
        await link(draft, file);
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
      } finally {
        await unlink(draft);
      }
    },
  };
}

async function readS3Audio(body, contentLength) {
  try {
    validateSize(contentLength);
    const chunks = [];
    let size = 0;
    for await (const chunk of body) {
      size += chunk.length;
      validateSize(size);
      chunks.push(chunk);
    }
    if (size !== contentLength) throw new Error("Audio asset was truncated.");
    return Buffer.concat(chunks, size);
  } finally {
    body?.destroy?.();
  }
}

export function createS3AudioStorage(client, commands, bucket) {
  return {
    async get(key) {
      try {
        const item = await client.send(new commands.GetObjectCommand({ Bucket: bucket, Key: validateKey(key) }));
        return await readS3Audio(item.Body, item.ContentLength);
      } catch (error) {
        if (error.name === "NoSuchKey" || error.$metadata?.httpStatusCode === 404) return null;
        throw error;
      }
    },

    async put(key, bytes) {
      validateSize(bytes.length);
      try {
        await client.send(new commands.PutObjectCommand({
          Bucket: bucket,
          Key: validateKey(key),
          Body: bytes,
          ContentType: "audio/mpeg",
          CacheControl: "public, max-age=31536000, immutable",
          IfNoneMatch: "*",
        }));
      } catch (error) {
        if (error.$metadata?.httpStatusCode !== 412) throw error;
      }
    },
  };
}

export async function configuredAudioStorage(env = process.env) {
  const driver = env.STORAGE_DRIVER ?? "local";
  if (driver === "local") return createLocalAudioStorage(env.AUDIO_LOCAL_DIR ?? ".audio");
  if (driver !== "s3") throw new Error("STORAGE_DRIVER must be local or s3.");
  if (!env.STORAGE_S3_BUCKET?.trim()) throw new Error("Configure STORAGE_S3_BUCKET.");

  const sdk = await import("@aws-sdk/client-s3");
  const client = new sdk.S3Client({
    endpoint: env.STORAGE_S3_ENDPOINT || undefined,
    region: env.STORAGE_S3_REGION || "auto",
    forcePathStyle: env.STORAGE_S3_FORCE_PATH_STYLE === "1",
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return createS3AudioStorage(client, sdk, env.STORAGE_S3_BUCKET);
}
