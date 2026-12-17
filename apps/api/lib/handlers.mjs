import { shufflePatterns, evaluateAnswer } from "../../../packages/learning/index.mjs";
import { isPatternId, MAX_ANSWER_LENGTH, PATTERN_COUNT } from "./curriculum.mjs";

const MAX_BODY_BYTES = 2048;
const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const json = (data, status = 200) => Response.json(data, { status, headers });
const error = (status, code, message) => json({ error: { code, message } }, status);
const invalidAnswer = () => error(400, "INVALID_ANSWER", "Provide a question ID and a non-empty answer.");
const bodyTooLarge = () => error(413, "PAYLOAD_TOO_LARGE", "The answer request is too large.");

async function readGradeRequest(request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return error(415, "UNSUPPORTED_MEDIA_TYPE", "Send the answer as JSON.");
  }

  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return bodyTooLarge();
  if (!request.body) return invalidAnswer();

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let body = "";

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => {});
        return bodyTooLarge();
      }
      body += decoder.decode(value, { stream: true });
    }
    const input = JSON.parse(body + decoder.decode());
    if (!isPatternId(input?.id) || typeof input.answer !== "string" ||
        !input.answer.trim() || input.answer.length > MAX_ANSWER_LENGTH) return invalidAnswer();
    return { id: input.id, answer: input.answer };
  } catch {
    return invalidAnswer();
  } finally {
    reader.releaseLock();
  }
}

const publicQuestion = ({ id, prompt }) => ({ id, prompt });
const publicLesson = ({ id, label, prompt, answer, audioUrl }) => ({ id, label, prompt, answer, audioUrl });

export function createHandlers(getPatterns) {
  const withCurriculum = (handle) => async (input) => {
    try {
      const patterns = await getPatterns();
      if (patterns.length !== PATTERN_COUNT) {
        return error(503, "CURRICULUM_UNAVAILABLE", "The approved WILL Level 1 curriculum has not been loaded.");
      }
      return handle(patterns, input);
    } catch {
      return error(503, "SERVICE_UNAVAILABLE", "The practice service is temporarily unavailable.");
    }
  };

  const lesson = withCurriculum((patterns) => json({ patterns: patterns.map(publicLesson) }));
  const practice = withCurriculum((patterns) => json({ questions: shufflePatterns(patterns).map(publicQuestion) }));
  const evaluate = withCurriculum((patterns, { id, answer }) => {
    const pattern = patterns.find((item) => item.id === id);
    if (!pattern) return error(404, "QUESTION_NOT_FOUND", "This question is unavailable.");

    const { correct, code, message } = evaluateAnswer(answer, pattern.answer, pattern.acceptedAnswers);
    return json({
      correct,
      code,
      message,
      expected: pattern.answer,
      audioUrl: pattern.audioUrl,
    });
  });

  return {
    lesson,
    practice,
    async grade(request) {
      const input = await readGradeRequest(request);
      return input instanceof Response ? input : evaluate(input);
    },
  };
}
