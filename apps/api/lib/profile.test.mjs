import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_STUDENT_PREFERENCES,
  mergeStudentPreferences,
  studentPreferencesPatchSchema,
} from "./profile.mjs";

test("studentPreferencesPatchSchema validates valid preferences and rejects invalid options", () => {
  const valid = studentPreferencesPatchSchema.parse({
    name: "Ananya",
    theme: "dark",
    playbackSpeed: 0.75,
    recognitionLocale: "en-IN",
    largeText: true,
    reducedMotion: true,
  });
  assert.equal(valid.theme, "dark");
  assert.equal(valid.playbackSpeed, 0.75);

  assert.throws(() => studentPreferencesPatchSchema.parse({ theme: "neon" }));
  assert.throws(() => studentPreferencesPatchSchema.parse({ playbackSpeed: 2.5 }));
  assert.throws(() => studentPreferencesPatchSchema.parse({ recognitionLocale: "fr-FR" }));
});

test("mergeStudentPreferences preserves defaults and applies incremental patches", () => {
  const initial = mergeStudentPreferences(null, { theme: "dark", onboardingCompleted: true });
  assert.equal(initial.theme, "dark");
  assert.equal(initial.onboardingCompleted, true);
  assert.equal(initial.playbackSpeed, DEFAULT_STUDENT_PREFERENCES.playbackSpeed);

  const updated = mergeStudentPreferences(initial, { largeText: true });
  assert.equal(updated.theme, "dark");
  assert.equal(updated.onboardingCompleted, true);
  assert.equal(updated.largeText, true);
});
