import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { MAX_AUDIO_BYTES } from "./storage.mjs";

const run = promisify(execFile);

export const MP3_CODEC_ARGS = Object.freeze(["-ac", "1", "-codec:a", "libmp3lame", "-q:a", "4"]);
export const DEFAULT_GEMINI_STYLE =
  "In clear American English, read only the sentence after this instruction in a neutral educational voice.";

export const AVAILABLE_VOICES = Object.freeze({
  gemini: ["Kore", "Puck", "Charon", "Fenrir", "Aoede"],
  windows: ["Microsoft Zira Desktop", "Microsoft David Desktop"],
});

const ALLOWED_UPLOAD_EXTENSIONS = new Set([".mp3", ".wav", ".m4a", ".ogg", ".aac", ".webm"]);

export function buildAudioCacheConfig({
  text,
  provider = "windows",
  model,
  voice,
  language = "en-US",
  speakingStyle,
  speakingRate = null,
  env = process.env,
}) {
  if (typeof text !== "string" || !text.trim() || text.length > 500) {
    throw new Error("Audio text must be a non-empty string up to 500 characters.");
  }
  if (!["windows", "gemini"].includes(provider)) {
    throw new Error("TTS provider must be windows or gemini.");
  }

  const resolvedModel =
    model || (provider === "gemini" ? env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts" : "windows-sapi");
  const resolvedVoice =
    voice ||
    (provider === "gemini"
      ? env.GEMINI_TTS_VOICE || "Kore"
      : env.WINDOWS_TTS_VOICE || "Microsoft Zira Desktop");
  const resolvedStyle =
    speakingStyle !== undefined
      ? speakingStyle
      : provider === "gemini"
        ? DEFAULT_GEMINI_STYLE
        : "default";

  const parsedRate =
    speakingRate === null || speakingRate === undefined || speakingRate === ""
      ? null
      : Number(speakingRate);
  if (parsedRate !== null && (!Number.isFinite(parsedRate) || parsedRate < 0.5 || parsedRate > 2.0)) {
    throw new Error("Speaking rate must be between 0.5 and 2.0.");
  }

  // Keep original text verbatim so punctuation and phrasing remain intact for TTS pronunciation.
  return {
    provider,
    model: resolvedModel,
    voice: resolvedVoice,
    language,
    text,
    style: resolvedStyle,
    speakingRate: parsedRate,
    converter: { format: "mp3", args: [...MP3_CODEC_ARGS] },
  };
}

export function computeAudioCacheKey(config) {
  const digest = createHash("sha256").update(JSON.stringify(config)).digest("hex");
  return `${digest}.mp3`;
}

async function synthesizeGemini(config, folder, env) {
  if (env.ALLOW_PAID_TTS !== "1" || !env.GEMINI_API_KEY) {
    throw new Error("Uncached Gemini generation requires ALLOW_PAID_TTS=1 and GEMINI_API_KEY.");
  }

  const { GoogleGenAI } = await import("@google/genai");
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  const rateHint =
    config.speakingRate && config.speakingRate !== 1
      ? ` Speak at approximately ${config.speakingRate}x speed.`
      : "";

  let response;
  try {
    response = await ai.models.generateContent({
      model: config.model,
      contents: `${config.style}${rateHint}\n${config.text}`,
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: config.voice } } },
      },
    });
  } catch {
    throw new Error("The speech provider could not complete the request.");
  }

  const part = response.candidates?.[0]?.content?.parts?.find((item) => item.inlineData?.data)?.inlineData;
  if (!part) throw new Error("Gemini returned no audio.");
  const raw = Buffer.from(part.data, "base64");
  const type = part.mimeType?.toLowerCase() ?? "";
  const input = join(folder, type.startsWith("audio/wav") ? "source.wav" : "source.pcm");
  await writeFile(input, raw);
  if (type.startsWith("audio/wav")) return ["-i", input];
  if (!/^audio\/l16(?:;|$)/.test(type)) throw new Error("Gemini returned an unsupported audio format.");
  const sampleRate = type.match(/(?:^|;)\s*rate=(\d+)(?:;|$)/)?.[1] ?? "24000";
  const channels = type.match(/(?:^|;)\s*channels=(\d+)(?:;|$)/)?.[1] ?? "1";
  return ["-f", "s16le", "-ar", sampleRate, "-ac", channels, "-i", input];
}

async function synthesizeWindows(config, folder, env) {
  if (process.platform !== "win32") throw new Error("The local speech provider requires Windows.");
  const input = join(folder, "source.wav");
  await run(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-STA",
      "-File",
      fileURLToPath(new URL("../scripts/windows-speech.ps1", import.meta.url)),
    ],
    {
      timeout: 30_000,
      env: {
        ...env,
        FLUENCY_TTS_VOICE: config.voice,
        FLUENCY_TTS_TEXT: config.text,
        FLUENCY_TTS_TEMP_FILE: input,
      },
    },
  );
  return ["-i", input];
}

export async function synthesizeAudioToMp3(config, env = process.env) {
  const folder = await mkdtemp(join(tmpdir(), "fluency-audio-"));
  try {
    const input =
      config.provider === "gemini"
        ? await synthesizeGemini(config, folder, env)
        : await synthesizeWindows(config, folder, env);
    const output = join(folder, "asset.mp3");
    await run("ffmpeg", ["-nostdin", "-v", "error", ...input, ...MP3_CODEC_ARGS, output], {
      timeout: 30_000,
    });
    const bytes = await readFile(output);
    return { bytes, byteSize: bytes.length };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

function validateAudioMagicBytes(buffer, ext) {
  if (ext === ".mp3") {
    const isId3 = buffer.length >= 3 && buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33;
    const isSync = buffer.length >= 2 && buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0;
    if (!isId3 && !isSync) throw new Error("Uploaded MP3 file failed header validation.");
  } else if (ext === ".wav") {
    const riff = buffer.subarray(0, 4).toString("ascii");
    const wave = buffer.subarray(8, 12).toString("ascii");
    if (riff !== "RIFF" || wave !== "WAVE") throw new Error("Uploaded WAV file failed header validation.");
  }
}

export async function normalizeUploadedAudioToMp3(buffer, filename) {
  if (!Buffer.isBuffer(buffer) || buffer.byteLength < 1 || buffer.byteLength > MAX_AUDIO_BYTES) {
    throw new Error("Uploaded audio file must be between 1 byte and 8 MiB.");
  }

  const ext = extname(String(filename || "")).toLowerCase();
  if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
    throw new Error("Supported audio formats: .mp3, .wav, .m4a, .ogg, .aac, .webm.");
  }

  validateAudioMagicBytes(buffer, ext);

  const folder = await mkdtemp(join(tmpdir(), "fluency-upload-"));
  try {
    const input = join(folder, `upload${ext}`);
    const output = join(folder, "normalized.mp3");
    await writeFile(input, buffer);
    await run("ffmpeg", ["-nostdin", "-v", "error", "-i", input, ...MP3_CODEC_ARGS, output], {
      timeout: 30_000,
    });
    const bytes = await readFile(output);
    if (bytes.byteLength < 1 || bytes.byteLength > MAX_AUDIO_BYTES) {
      throw new Error("Converted MP3 exceeded the 8 MiB limit.");
    }
    const cacheKey = `${createHash("sha256").update(bytes).digest("hex")}.mp3`;
    return { cacheKey, bytes, byteSize: bytes.byteLength };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
