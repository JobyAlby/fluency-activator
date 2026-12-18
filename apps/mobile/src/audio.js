import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { audioUrl } from './api';
import { waitForAudioTransition } from './audio-transition.mjs';

const maxTrackBytes = 8 * 1024 * 1024;
const maxCacheBytes = 12 * 1024 * 1024;
const maxCacheFiles = 24;
let cacheQueue = Promise.resolve();

function pruneCache(cache, protectedTrack) {
  const candidates = cache.list().filter((entry) => entry instanceof File && entry.uri !== protectedTrack.uri);
  candidates.sort((a, b) => (b.modificationTime ?? 0) - (a.modificationTime ?? 0));
  let bytes = protectedTrack.size;
  let count = 1;
  for (const entry of candidates) {
    if (entry.name.endsWith('.download') || !entry.size ||
      count === maxCacheFiles || bytes + entry.size > maxCacheBytes) {
      entry.delete();
    } else {
      bytes += entry.size;
      count += 1;
    }
  }
}

async function fetchCachedTrack(path) {
  const source = audioUrl(path);
  const cache = new Directory(Paths.cache, 'practice-audio');
  cache.create({ idempotent: true, intermediates: true });
  // The source URL includes the optional asset version. A new version gets a different key.
  const key = await digestStringAsync(CryptoDigestAlgorithm.SHA256, source);
  const extension = source.split(/[?#]/, 1)[0].match(/\.(mp3|m4a|wav|ogg|aac)$/i)?.[0] || '';
  const track = new File(cache, key + extension);
  if (track.exists && track.size > 0 && track.size <= maxTrackBytes) {
    pruneCache(cache, track);
    return track.uri;
  }
  if (track.exists) track.delete();

  const temporary = new File(cache, randomUUID() + '.download');
  try {
    await File.downloadFileAsync(source, temporary);
    if (!temporary.size || temporary.size > maxTrackBytes) throw new Error('Invalid audio size');
    temporary.move(track);
    pruneCache(cache, track);
  } finally {
    // A moved File changes its URI to the destination.
    if (temporary.uri !== track.uri && temporary.exists) temporary.delete();
  }
  return track.uri;
}

function cachedTrack(path) {
  const pending = cacheQueue.then(() => fetchCachedTrack(path));
  cacheQueue = pending.catch(() => {});
  return pending;
}

export async function preloadLessonAudio(urls = []) {
  for (const url of urls) {
    if (!url) continue;
    await cachedTrack(url).catch(() => {});
  }
}

export function getAudioCacheStats() {
  try {
    const cache = new Directory(Paths.cache, 'practice-audio');
    if (!cache.exists) return { fileCount: 0, totalBytes: 0 };
    const files = cache.list().filter((entry) => entry instanceof File && !entry.name.endsWith('.download'));
    const totalBytes = files.reduce((sum, entry) => sum + (entry.size || 0), 0);
    return { fileCount: files.length, totalBytes };
  } catch {
    return { fileCount: 0, totalBytes: 0 };
  }
}

export function clearAudioCache() {
  try {
    const cache = new Directory(Paths.cache, 'practice-audio');
    if (!cache.exists) return;
    for (const entry of cache.list()) {
      if (entry instanceof File) entry.delete();
    }
  } catch {
    // Ignore cache clear failure.
  }
}

export function useLessonAudio() {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const sequence = useRef(0);
  const transition = useRef(null);
  const [pending, setPending] = useState(false);
  const [audioError, setAudioError] = useState('');

  useEffect(() => () => {
    sequence.current += 1;
    transition.current?.cancel();
  }, []);

  const stop = useCallback(() => {
    sequence.current += 1;
    transition.current?.cancel();
    player.pause();
    setPending(false);
    setAudioError('');
  }, [player]);

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'background') stop();
    });
    return () => listener.remove();
  }, [stop]);

  const playSequence = useCallback(async (paths, options = {}) => {
    const tracks = paths.filter(Boolean);
    if (tracks.length === 0) return;

    const rate = typeof options.rate === 'number' ? options.rate : 1.0;
    stop();
    const attempt = sequence.current;
    setPending(true);
    let playbackFailed = false;
    try {
      for (const [index, path] of tracks.entries()) {
        if (attempt !== sequence.current) return;
        let uri;
        try {
          uri = await cachedTrack(path);
        } catch {
          playbackFailed = true;
          continue;
        }
        if (attempt !== sequence.current) return;
        await setAudioModeAsync({ interruptionMode: 'doNotMix', shouldPlayInBackground: false });
        if (attempt !== sequence.current) return;

        player.replace({ uri });
        player.setPlaybackRate?.(rate);

        if (index < tracks.length - 1) {
          const next = waitForAudioTransition(player);
          transition.current = next;
          player.play();
          const completed = await next.finished;
          if (attempt !== sequence.current) return;
          transition.current = null;
          if (!completed) playbackFailed = true;
        } else {
          player.play();
        }
      }
    } catch {
      playbackFailed = true;
    } finally {
      if (attempt === sequence.current) {
        transition.current?.cancel();
        transition.current = null;
        if (playbackFailed) setAudioError('Some audio could not be played. Try again.');
        setPending(false);
      }
    }
  }, [player, stop]);

  const play = useCallback((path, options) => playSequence([path], options), [playSequence]);

  return { play, playSequence, stop, pending, playing: status.playing, audioError };
}
