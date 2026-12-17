import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateAnswer, gradeAnswer, shufflePatterns } from './index.mjs';

const patterns = ['a', 'b', 'c', 'd'].map((id) => ({ id }));

test('every cycle covers all four patterns without adjacent repeats', () => {
  for (const random of [() => 0, () => 0.25, () => 0.5, () => 0.999]) {
    const ids = shufflePatterns(patterns, 12, random).map(({ id }) => id);
    assert.equal(ids.length, 48);
    for (let index = 0; index < ids.length; index += 4) {
      assert.deepEqual(ids.slice(index, index + 4).sort(), ['a', 'b', 'c', 'd']);
    }
    assert.ok(ids.slice(1).every((id, index) => id !== ids[index]));
    assert.deepEqual(patterns.map(({ id }) => id), ['a', 'b', 'c', 'd']);
  }
});

test('handles empty input and rejects duplicate IDs and invalid cycle counts', () => {
  assert.deepEqual(shufflePatterns([]), []);
  assert.throws(() => shufflePatterns([patterns[0], patterns[0]]), TypeError);
  assert.throws(() => shufflePatterns(patterns, 1.5), RangeError);
});

test('grades normalized exact matches and explicit variants only', () => {
  const accepted = ["We won't leave", 'We will not leave'];
  assert.equal(gradeAnswer(' WE  WON’T  LEAVE! ', accepted), true);
  assert.equal(gradeAnswer('WE WILL NOT LEAVE.', accepted), true);
  assert.equal(gradeAnswer('Will we not leave?', accepted), false);
  assert.equal(gradeAnswer('We will leave', accepted), false);
  assert.equal(gradeAnswer('?', ['?']), false);
  assert.equal(gradeAnswer(null, accepted), false);
});

test('provides targeted feedback for the WILL patterns', () => {
  assert.equal(evaluateAnswer("He'll come.", 'He will come.', ["He'll come."]).code, 'approved-alternative');
  assert.equal(evaluateAnswer('He will come.', 'Will he come?', []).code, 'word-order');
  assert.equal(evaluateAnswer('Will he come?', 'When will he come?', []).code, 'wh-word');
  assert.equal(evaluateAnswer('He will come.', "He won't come.", []).code, 'polarity');
  assert.equal(evaluateAnswer('Will he', 'Will he come?', []).code, 'incomplete');
  assert.equal(evaluateAnswer('Will she come?', 'Will he come?', []).correct, false);
});
