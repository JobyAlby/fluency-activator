import assert from 'node:assert/strict';
import test from 'node:test';
import { waitForAudioTransition } from './audio-transition.mjs';

function fakePlayer() {
  let listener;
  return {
    addListener(event, callback) {
      assert.equal(event, 'playbackStatusUpdate');
      listener = callback;
      return { remove: () => { listener = undefined; } };
    },
    emit(status) { listener?.(status); },
    isListening() { return Boolean(listener); },
  };
}

test('waits for recording completion and removes the listener before the gap', async () => {
  const player = fakePlayer();
  const transition = waitForAudioTransition(player, { gapMs: 1 });
  player.emit({ didJustFinish: false });
  assert.equal(player.isListening(), true);
  player.emit({ didJustFinish: true });
  assert.equal(player.isListening(), false);
  assert.equal(await transition.finished, true);
});

test('cancelling during the gap prevents the English recording from starting', async () => {
  const player = fakePlayer();
  const transition = waitForAudioTransition(player);
  player.emit({ didJustFinish: true });
  transition.cancel();
  assert.equal(await transition.finished, false);
});

test('a missing completion event releases the listener after the timeout', async () => {
  const player = fakePlayer();
  const transition = waitForAudioTransition(player, { timeoutMs: 1 });
  assert.equal(await transition.finished, false);
  assert.equal(player.isListening(), false);
});

