export const WILL_LEVEL_ONE = Object.freeze({
  box: "WILL",
  level: 1,
  subject: "HE",
  verb: "COME",
});

export const PATTERN_COUNT = 4;
export const MAX_ANSWER_LENGTH = 200;
export const isPatternId = (value) => typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
