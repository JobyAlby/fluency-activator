import { z } from "zod";

export const DEFAULT_STUDENT_PREFERENCES = Object.freeze({
  onboardingCompleted: false,
  theme: "light",
  playbackSpeed: 1.0,
  recognitionLocale: "en-IN",
  preferredVoice: "Kore",
  autoPlayAudio: false,
  largeText: false,
  reducedMotion: false,
});

export const studentPreferencesPatchSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  onboardingCompleted: z.boolean().optional(),
  theme: z.enum(["light", "dark"]).optional(),
  playbackSpeed: z
    .number()
    .refine((val) => [0.75, 1, 1.25].includes(val), "Playback speed must be 0.75, 1, or 1.25.")
    .optional(),
  recognitionLocale: z.enum(["en-IN", "en-US", "en-GB"]).optional(),
  preferredVoice: z.enum(["Kore", "Puck", "Charon", "Fenrir", "Aoede"]).optional(),
  autoPlayAudio: z.boolean().optional(),
  largeText: z.boolean().optional(),
  reducedMotion: z.boolean().optional(),
});

export function mergeStudentPreferences(existing, patch = {}) {
  const base =
    existing && typeof existing === "object" && !Array.isArray(existing) ? existing : {};
  const merged = { ...DEFAULT_STUDENT_PREFERENCES };

  for (const key of Object.keys(DEFAULT_STUDENT_PREFERENCES)) {
    if (base[key] !== undefined) merged[key] = base[key];
    if (patch[key] !== undefined) merged[key] = patch[key];
  }
  return merged;
}
