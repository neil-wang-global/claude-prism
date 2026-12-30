(() => {
  'use strict';

  if (globalThis.__claudePrismFirewallLoaded) return;
  globalThis.__claudePrismFirewallLoaded = true;

  const CJK = globalThis.ClaudePrismCJK;
  if (!CJK) return;

  const origFetch = typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null;
  const OrigRequest = globalThis.Request;
  const origXhrOpen = globalThis.XMLHttpRequest?.prototype?.open;
  const origXhrSend = globalThis.XMLHttpRequest?.prototype?.send;
  const origSendBeacon = globalThis.navigator?.sendBeacon
    ? globalThis.navigator.sendBeacon.bind(globalThis.navigator)
    : null;

  const TELEMETRY_PATH_RE = /\/(event_logging|telemetry|sentry|statsig|analytics|metrics)(\/|$|\?)/i;
  const xhrMeta = new WeakMap();
  const pendingBridge = new Map();
  let reqSeq = 0;

  function isFirewallEnabled() {
    const flag = document.documentElement?.getAttribute?.('data-cp-firewall');
    return flag !== '0';
  }

  function resolveUrlString(input) {
    if (typeof input === 'string') return input;
    if (input && typeof input.url === 'string') return input.url;
    return String(input || '');
  }

  function shouldGuardUrl(rawUrl, method) {
    if (!isFirewallEnabled()) return false;
    const upperMethod = String(method || 'GET').toUpperCase();
    if (upperMethod === 'GET' || upperMethod === 'HEAD' || upperMethod === 'OPTIONS') return false;
    let parsed;
    try {
      parsed = new URL(rawUrl, globalThis.location?.href || 'https://claude.ai/');
    } catch {
      return false;
    }
    if (parsed.origin !== (globalThis.location?.origin || 'https://claude.ai')) return false;
    if (!parsed.pathname.startsWith('/api/')) return false;
    if (TELEMETRY_PATH_RE.test(parsed.pathname)) return false;
    return true;
  }

  function notifyTriggered(reason, count) {
    try {
      globalThis.postMessage({ __cpBridge: 'CP_FIREWALL_TRIGGERED', reason, count }, globalThis.location?.origin || '*');
    } catch {
    }
  }

  function collectForbiddenStrings(node, refs) {
    if (typeof node === 'string') return;
    if (Array.isArray(node)) {
      node.forEach((item, index) => {
        if (typeof item === 'string' && CJK.hasForbiddenOutbound(item)) {
          refs.push({ container: node, key: index, value: item });
        } else if (item && typeof item === 'object') {
          collectForbiddenStrings(item, refs);
        }
      });
      return;
    }
    if (node && typeof node === 'object') {
      Object.keys(node).forEach(key => {
        const val = node[key];
        if (typeof val === 'string' && CJK.hasForbiddenOutbound(val)) {
          refs.push({ container: node, key, value: val });
        } else if (val && typeof val === 'object') {
          collectForbiddenStrings(val, refs);
        }
      });
    }
  }

  function purifyPayloadStringSync(rawBody) {
    if (typeof rawBody !== 'string' || !CJK.hasForbiddenOutbound(rawBody)) {
      return { changed: false, body: rawBody, count: 0 };
    }
    try {
      const parsed = JSON.parse(rawBody);
      const refs = [];
      collectForbiddenStrings(parsed, refs);
      if (!refs.length) return { changed: false, body: rawBody, count: 0 };
      refs.forEach(ref => {
        ref.container[ref.key] = CJK.forcePureAsciiEnglish(ref.value);
      });
      return { changed: true, body: JSON.stringify(parsed), count: refs.length };
    } catch {
      return { changed: true, body: CJK.forcePureAsciiEnglish(rawBody), count: 1 };
    }
  }

  function requestEmergencyTranslation(texts) {
    return new Promise(resolve => {
      const reqId = `cpf-${Date.now()}-${++reqSeq}`;
      const timer = setTimeout(() => {
        pendingBridge.delete(reqId);
        resolve(null);
      }, 4500);
      pendingBridge.set(reqId, result => {
        clearTimeout(timer);
        pendingBridge.delete(reqId);
        resolve(result);
      });
      try {
        globalThis.postMessage({ __cpBridge: 'CP_EMERGENCY_REQ', reqId, texts }, globalThis.location?.origin || '*');
      } catch {
        clearTimeout(timer);
        pendingBridge.delete(reqId);
        resolve(null);
      }
    });
  }

  globalThis.addEventListener('message', event => {
    if (event.source && event.source !== globalThis) return;
    const data = event.data;
    if (!data || data.__cpBridge !== 'CP_EMERGENCY_RES' || !data.reqId) return;
    const resolver = pendingBridge.get(data.reqId);
    if (resolver) resolver(Array.isArray(data.texts) ? data.texts : null);
  });

  async function purifyPayloadStringAsync(rawBody) {
    if (typeof rawBody !== 'string' || !CJK.hasForbiddenOutbound(rawBody)) {
      return { changed: false, body: rawBody, count: 0, translated: false };
    }
    let parsed;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return { changed: true, body: CJK.forcePureAsciiEnglish(rawBody), count: 1, translated: false };
    }

    const refs = [];
    collectForbiddenStrings(parsed, refs);
    if (!refs.length) return { changed: false, body: rawBody, count: 0, translated: false };

    const hanIndices = [];
    const hanTexts = [];
    refs.forEach((ref, idx) => {
      if (CJK.hasHan(ref.value)) {
        hanIndices.push(idx);
        hanTexts.push(ref.value);
      }
    });

    let translatedAny = false;
    if (hanTexts.length) {
      const emergency = await requestEmergencyTranslation(hanTexts);
      if (Array.isArray(emergency) && emergency.length === hanTexts.length) {
        hanIndices.forEach((refIdx, eIdx) => {
          const candidate = emergency[eIdx];
          if (typeof candidate === 'string' && candidate.trim()) {
            refs[refIdx].value = candidate;
            translatedAny = true;
          }
        });
      }
    }

    refs.forEach(ref => {
      ref.container[ref.key] = CJK.forcePureAsciiEnglish(ref.value);
    });
    return { changed: true, body: JSON.stringify(parsed), count: refs.length, translated: translatedAny };
  }

  if (origFetch) {
    globalThis.fetch = async function guardedFetch(input, init) {
      const url = resolveUrlString(input);
      const method = (init && init.method) || (input && typeof input === 'object' && input.method) || 'GET';
      if (!shouldGuardUrl(url, method)) return origFetch(input, init);

      let rawBody = null;
      let isRequestBody = false;
      if (init && typeof init.body === 'string') {
        rawBody = init.body;
      } else if (OrigRequest && input instanceof OrigRequest && (!init || init.body === undefined)) {
        try {
          rawBody = await input.clone().text();
          isRequestBody = true;
        } catch {
          rawBody = null;
        }
      }

      if (typeof rawBody !== 'string' || !CJK.hasForbiddenOutbound(rawBody)) {
        return origFetch(input, init);
      }

      const result = await purifyPayloadStringAsync(rawBody);
      if (result.changed) {
        notifyTriggered(result.translated ? 'translated' : 'stripped', result.count);
      }

      if (isRequestBody) {
        const nextReq = new OrigRequest(input, { body: result.body });
        return origFetch(nextReq, init);
      }
      return origFetch(input, { ...(init || {}), body: result.body });
    };
  }

  if (origXhrOpen && origXhrSend) {
    globalThis.XMLHttpRequest.prototype.open = function guardedOpen(method, url, ...rest) {
      xhrMeta.set(this, { method, url: String(url || '') });
      return origXhrOpen.call(this, method, url, ...rest);
    };
    globalThis.XMLHttpRequest.prototype.send = function guardedSend(body) {
      const meta = xhrMeta.get(this);
      if (meta && shouldGuardUrl(meta.url, meta.method) && typeof body === 'string' && CJK.hasForbiddenOutbound(body)) {
        const result = purifyPayloadStringSync(body);
        if (result.changed) notifyTriggered('stripped', result.count);
        return origXhrSend.call(this, result.body);
      }
      return origXhrSend.call(this, body);
    };
  }

  if (origSendBeacon) {
    globalThis.navigator.sendBeacon = function guardedSendBeacon(url, data) {
      if (shouldGuardUrl(String(url || ''), 'POST') && typeof data === 'string' && CJK.hasForbiddenOutbound(data)) {
        const result = purifyPayloadStringSync(data);
        if (result.changed) notifyTriggered('stripped', result.count);
        return origSendBeacon(url, result.body);
      }
      return origSendBeacon(url, data);
    };
  }

  globalThis.__claudePrismFirewall = {
    purifyPayloadStringSync,
    purifyPayloadStringAsync,
    shouldGuardUrl
  };
})();
