// Let the first recording finish, then leave a short pause before the next.
export function waitForAudioTransition(player, { gapMs = 350, timeoutMs = 30000 } = {}) {
  let settle;
  const finished = new Promise((resolve) => { settle = resolve; });
  let subscription;
  let timer = setTimeout(() => finish(false), timeoutMs);
  let settled = false;

  function finish(result) {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    subscription?.remove();
    settle(result);
  }

  subscription = player.addListener('playbackStatusUpdate', (status) => {
    if (!status.didJustFinish || settled) return;
    subscription.remove();
    subscription = undefined;
    clearTimeout(timer);
    timer = setTimeout(() => finish(true), gapMs);
  });

  return { finished, cancel: () => finish(false) };
}
