import assert from 'node:assert/strict';
import test from 'node:test';

process.env.EXPO_PUBLIC_API_URL = 'http://127.0.0.1:3000';
const { audioUrl, request, setAuthCookieProvider } = await import('./api.js');

test('audio URLs preserve versions and resolve content-addressed recordings locally', () => {
  assert.equal(audioUrl('/audio/will-question.mp3?v=2'),
    'http://127.0.0.1:3000/audio/will-question.mp3?v=2');
  const generated = '/api/audio/' + 'a'.repeat(64) + '.mp3';
  assert.equal(audioUrl(generated), 'http://127.0.0.1:3000' + generated);
  assert.equal(audioUrl('https://media.example.com/recording.mp3?version=3'),
    'https://media.example.com/recording.mp3?version=3');
});

test('audio URLs reject unsafe protocols, malformed keys and path traversal', () => {
  for (const value of [
    '//example.com/file.mp3',
    'http://example.com/file.mp3',
    'https://name@example.com/file.mp3',
    '/audio/../file.mp3',
    '/api/audio/not-a-content-key.mp3',
  ]) {
    assert.throws(() => audioUrl(value), /invalid audio address/);
  }
});

test('request awaits async cookie providers and sends the resolved Cookie header', async () => {
  const originalFetch = globalThis.fetch;
  let capturedHeaders = null;
  globalThis.fetch = async (_url, init) => {
    capturedHeaders = init.headers;
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  };
  try {
    setAuthCookieProvider(async () => 'better-auth.session_token=abc123');
    const result = await request('/api/v1/profile');
    assert.deepEqual(result, { ok: true });
    assert.equal(capturedHeaders.Cookie, 'better-auth.session_token=abc123');
  } finally {
    setAuthCookieProvider(null);
    globalThis.fetch = originalFetch;
  }
});
