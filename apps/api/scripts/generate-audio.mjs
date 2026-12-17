import {
  buildAudioCacheConfig,
  computeAudioCacheKey,
  synthesizeAudioToMp3,
} from "../lib/audio-pipeline.mjs";
import { configuredAudioStorage, managedAudioUrl } from "../lib/storage.mjs";

async function main() {
  const text = process.argv[2];
  if (!text?.trim() || text.length > 200 || process.argv.length !== 3) {
    throw new Error("Pass one quoted approved English sentence, up to 200 characters.");
  }

  const provider = process.env.AUDIO_TTS_PROVIDER ?? "windows";
  if (provider === "gemini" && !process.env.GEMINI_TTS_MODEL) {
    throw new Error("Configure GEMINI_TTS_MODEL.");
  }

  const config = buildAudioCacheConfig({ text, provider, env: process.env });
  const key = computeAudioCacheKey(config);
  const storage = await configuredAudioStorage();

  if (!(await storage.get(key))) {
    const { bytes } = await synthesizeAudioToMp3(config, process.env);
    await storage.put(key, bytes);
  }

  console.log(managedAudioUrl(key));
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
