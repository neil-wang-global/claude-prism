(() => {
  'use strict';

  const SEG_PREFIX = 'cp:v1:seg:';
  const ORIG_PREFIX = 'cp:v1:orig:';
  const MAX_SEGMENTS = 3000;
  const EVICT_COUNT = 500;

  function normalizeText(text) {
    return String(text || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').trim();
  }

  function normalizeOriginalKey(text) {
    return normalizeText(text).replace(/\s+/g, ' ');
  }

  async function sha256(value) {
    const data = new TextEncoder().encode(value);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function createCache(storageArea) {
    const area = storageArea || globalThis.chrome?.storage?.local;

    async function segmentKey(providerId, model, direction, text) {
      const hash = await sha256(JSON.stringify([providerId, model, direction, normalizeText(text)]));
      return `${SEG_PREFIX}${providerId}:${model}:${direction}:${hash}`;
    }

    async function originalKey(english) {
      const hash = await sha256(normalizeOriginalKey(english));
      return `${ORIG_PREFIX}${hash}`;
    }

    async function getSegments(providerId, model, direction, texts) {
      const keys = await Promise.all(texts.map(text => segmentKey(providerId, model, direction, text)));
      const stored = await area.get(keys);
      return keys.map(key => {
        const entry = stored[key];
        return entry && entry.state === 'done' && typeof entry.value === 'string' && entry.value.trim()
          ? entry.value
          : null;
      });
    }

    async function pruneIfNeeded() {
      const all = await area.get(null);
      const segEntries = Object.entries(all).filter(([key]) => key.startsWith(SEG_PREFIX));
      if (segEntries.length <= MAX_SEGMENTS) return 0;
      segEntries.sort((a, b) => (a[1]?.savedAt || 0) - (b[1]?.savedAt || 0));
      const toRemove = segEntries.slice(0, Math.min(EVICT_COUNT, segEntries.length - MAX_SEGMENTS + EVICT_COUNT)).map(([key]) => key);
      if (toRemove.length) await area.remove(toRemove);
      return toRemove.length;
    }

    async function putSegments(providerId, model, direction, items) {
      const payload = {};
      const now = Date.now();
      for (const item of items) {
        if (!item || typeof item.source !== 'string' || typeof item.value !== 'string') continue;
        if (!item.value.trim()) continue;
        const key = await segmentKey(providerId, model, direction, item.source);
        payload[key] = { state: 'done', value: item.value, savedAt: now };
      }
      if (!Object.keys(payload).length) return 0;
      await area.set(payload);
      await pruneIfNeeded();
      return Object.keys(payload).length;
    }

    async function rememberOriginal(english, original) {
      const normEn = normalizeOriginalKey(english);
      const normZh = normalizeText(original);
      if (!normEn || !normZh) return false;
      const key = await originalKey(normEn);
      await area.set({ [key]: { original: normZh, english: normEn, savedAt: Date.now() } });
      return true;
    }

    async function getOriginal(english) {
      const normEn = normalizeOriginalKey(english);
      if (!normEn) return null;
      const key = await originalKey(normEn);
      const stored = await area.get(key);
      return stored[key]?.original || null;
    }

    async function getStats() {
      const all = await area.get(null);
      let segments = 0;
      let originals = 0;
      for (const key of Object.keys(all)) {
        if (key.startsWith(SEG_PREFIX)) segments++;
        else if (key.startsWith(ORIG_PREFIX)) originals++;
      }
      return { segments, originals, total: segments + originals };
    }

    async function clearCache() {
      const all = await area.get(null);
      const keys = Object.keys(all).filter(key => key.startsWith(SEG_PREFIX) || key.startsWith(ORIG_PREFIX));
      if (keys.length) await area.remove(keys);
      return { removed: keys.length };
    }

    return {
      SEG_PREFIX,
      ORIG_PREFIX,
      MAX_SEGMENTS,
      segmentKey,
      originalKey,
      getSegments,
      putSegments,
      rememberOriginal,
      getOriginal,
      getStats,
      clearCache
    };
  }

  const api = { SEG_PREFIX, ORIG_PREFIX, MAX_SEGMENTS, normalizeText, normalizeOriginalKey, createCache };
  globalThis.ClaudePrismCache = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})();
