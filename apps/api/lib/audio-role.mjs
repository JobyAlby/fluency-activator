export function formatCombinedPrompt(prompt, metadata) {
  if (typeof prompt !== "string") return "";
  const box = String(metadata?.box || "").toLowerCase();
  const subject = String(metadata?.subject || "").toLowerCase();
  if ((box === "need" || box === "can") && subject === "he" && !prompt.startsWith("അവന് ")) {
    return `അവന് ${prompt}`;
  }
  return prompt;
}

export const AUDIO_ROLES = ["PRIMARY", "QUESTION", "COMBINED_QUESTION"];

export function audioTextForRole(revision, role) {
  if (role === "PRIMARY") return revision.answer;
  if (role === "COMBINED_QUESTION") return formatCombinedPrompt(revision.prompt, revision.metadata);
  return revision.prompt;
}
