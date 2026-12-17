import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { gradeAnswer } from '../packages/learning/index.mjs';

const patterns = JSON.parse(await readFile(new URL('./will-level-1.json', import.meta.url)));
const approvedForms = [
  ['അവൻ വരും', 'He will come.'],
  ['അവൻ വരില്ല', "He won't come."],
  ['അവൻ വരുമോ?', 'Will he come?'],
  ['അവൻ എപ്പോൾ വരും?', 'When will he come?'],
];

test('WILL HE + COME has the four teaching forms with distinct answers', () => {
  assert.deepEqual(patterns.map(({ prompt, answer }) => [prompt, answer]), approvedForms);
  assert.equal(new Set(patterns.map(({ id }) => id)).size, 4);
  for (const pattern of patterns) {
    const answers = [pattern.answer, ...pattern.acceptedAnswers];
    assert.ok(gradeAnswer(pattern.answer, answers));
    for (const other of patterns.filter(({ id }) => id !== pattern.id)) {
      assert.equal(gradeAnswer(other.answer, answers), false);
    }
  }
});

test('accepts approved WILL variants and rejects the excluded negative question', () => {
  const answersFor = (id) => {
    const { answer, acceptedAnswers } = patterns.find((pattern) => pattern.id === id);
    return [answer, ...acceptedAnswers];
  };
  assert.ok(gradeAnswer("He’ll come", answersFor('will-affirmative')));
  assert.ok(gradeAnswer('He will not come', answersFor('will-negative')));
  assert.equal(gradeAnswer("Won't he come?", answersFor('will-when-question')), false);
});

test('every WILL pattern references a distinct local MP3', async () => {
  assert.equal(new Set(patterns.map(({ audioUrl }) => audioUrl)).size, 4);
  for (const { audioUrl } of patterns) {
    assert.match(audioUrl, /^\/audio\/[a-z-]+\.mp3$/u);
    const contents = await readFile(new URL('../apps/api/public' + audioUrl, import.meta.url));
    assert.ok(contents.length > 100);
    assert.ok(contents.subarray(0, 3).toString() === 'ID3' ||
      (contents[0] === 0xff && (contents[1] & 0xe0) === 0xe0));
  }
});
