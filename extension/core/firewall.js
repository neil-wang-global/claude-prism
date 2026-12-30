(() => {
  'use strict';

  if (globalThis.__claudePrismFirewallLoaded) return;
  globalThis.__claudePrismFirewallLoaded = true;

  const HAN_RE = /[\p{Script=Han}\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/u;
  const STRICT_CJK_PUNCT_RE = /[\u2E80-\u2FDF\u3000-\u303F\u3100-\u312F\u31A0-\u31EF\u3200-\u33FF\uFE10-\uFE1F\uFE30-\uFE6F\uFF00-\uFFEF]/u;
  const TYPO_CJK_PUNCT_RE = /(?:——|……|[“”‘’—―…⋯·・￥])/;
  const FORBIDDEN_OUTBOUND_RE = /[\p{Script=Han}\u2E80-\u2FDF\u3000-\u303F\u3100-\u312F\u31A0-\u31EF\u3200-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFE10-\uFE1F\uFE30-\uFE6F\uFF00-\uFFEF“”‘’—―…⋯·・￥]/u;
  const FORBIDDEN_OUTBOUND_GLOBAL_RE = /[\p{Script=Han}\u2E80-\u2FDF\u3000-\u303F\u3100-\u312F\u31A0-\u31EF\u3200-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFE10-\uFE1F\uFE30-\uFE6F\uFF00-\uFFEF“”‘’—―…⋯·・￥]/gu;
  const FALLBACK_EMPTY_EN = '[Message intercepted by local English-only guard: non-English characters were stripped.]';

  const FULLWIDTH_PUNCT_MAP = {
    '\u3000': ' ',
    '，': ', ',
    '、': ', ',
    '。': '. ',
    '！': '! ',
    '？': '? ',
    '；': '; ',
    '：': ': ',
    '（': ' (',
    '）': ') ',
    '【': '[',
    '】': ']',
    '〔': '[',
    '〕': ']',
    '〖': '[',
    '〗': ']',
    '〘': '[',
    '〙': ']',
    '〚': '[',
    '〛': ']',
    '［': '[',
    '］': ']',
    '｛': '{',
    '｝': '}',
    '《': '"',
    '》': '"',
    '〈': '<',
    '〉': '>',
    '「': '"',
    '」': '"',
    '﹁': '"',
    '﹂': '"',
    '｢': '"',
    '｣': '"',
    '『': "'",
    '』': "'",
    '﹃': "'",
    '﹄': "'",
    '︻': '[',
    '︼': ']',
    '﹇': '[',
    '﹈': ']',
    '︵': '(',
    '︶': ')',
    '︷': '{',
    '︸': '}',
    '︹': '[',
    '︺': ']',
    '︽': '"',
    '︾': '"',
    '︿': '<',
    '﹀': '>',
    '〝': '"',
    '〞': '"',
    '〟': '"',
    '“': '"',
    '”': '"',
    '‘': "'",
    '’': "'",
    '〜': '~',
    '～': '~',
    '·': '-',
    '・': '-',
    '―': ' - ',
    '⋯': '...',
    '￥': 'CNY ',
    '＂': '"',
    '＇': "'",
    '｀': '`',
    '／': '/',
    '＼': '\\',
    '｜': '|',
    '＋': '+',
    '－': '-',
    '＝': '=',
    '＜': '<',
    '＞': '>',
    '＆': '&',
    '＃': '#',
    '％': '%',
    '＠': '@',
    '＊': '*',
    '＾': '^',
    '＿': '_',
    '．': '.',
    '｡': '. ',
    '､': ', ',
    '︐': ', ',
    '︑': ', ',
    '︒': '. ',
    '︓': ': ',
    '︔': '; ',
    '︕': '! ',
    '︖': '? '
  };

  function hasHan(text) {
    return HAN_RE.test(String(text || ''));
  }

  function hasForbiddenOutbound(text) {
    return FORBIDDEN_OUTBOUND_RE.test(String(text || ''));
  }

  function mapSingleChar(ch, compact) {
    if (Object.prototype.hasOwnProperty.call(FULLWIDTH_PUNCT_MAP, ch)) {
      const mapped = FULLWIDTH_PUNCT_MAP[ch];
      return compact ? mapped.trim() || ' ' : mapped;
    }
    const code = ch.charCodeAt(0);
    if (code >= 0xFF01 && code <= 0xFF5E) return String.fromCharCode(code - 0xFEE0);
    if (code === 0x3000) return ' ';
    return '';
  }

  function normalizeSegment(segment, compact) {
    let out = segment
      .replace(/——/g, compact ? '--' : ' -- ')
      .replace(/—/g, compact ? '-' : ' - ')
      .replace(/……/g, '...')
      .replace(/…/g, '...')
      .replace(/．(?=\d)/g, '.');
    out = out.replace(FORBIDDEN_OUTBOUND_GLOBAL_RE, ch => (HAN_RE.test(ch) ? ch : mapSingleChar(ch, compact)));
    if (compact) return out;
    return out
      .replace(/[ \t]+([,.;:!?])/g, '$1')
      .replace(/\([ \t]+/g, '(')
      .replace(/[ \t]+\)/g, ')')
      .replace(/\)[ \t]+([,.;:!?])/g, ')$1')
      .replace(/\[[ \t]+/g, '[')
      .replace(/[ \t]+\]/g, ']')
      .replace(/"[ \t]+([^"\n]+?)[ \t]+"/g, '"$1"')
      .replace(/([,;:!?])([A-Za-z0-9("'])/g, '$1 $2')
      .replace(/[ \t]{2,}/g, ' ');
  }

  function forcePureAsciiEnglish(text) {
    const original = String(text || '');
    if (!original.trim()) return original;
    const parts = original.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`)/g);
    let out = parts.map((part, idx) => {
      if (idx % 2 === 1) {
        if (!STRICT_CJK_PUNCT_RE.test(part) && !TYPO_CJK_PUNCT_RE.test(part) && !HAN_RE.test(part)) return part;
        return normalizeSegment(part, true);
      }
      return normalizeSegment(part, false);
    }).join('');
    out = out
      .replace(FORBIDDEN_OUTBOUND_GLOBAL_RE, ' ')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/[ \t]+([,.;:!?])/g, '$1')
      .replace(/\([ \t]+/g, '(')
      .replace(/[ \t]+\)/g, ')')
      .replace(/\[[ \t]+/g, '[')
      .replace(/[ \t]+\]/g, ']')
      .replace(/^[ \t]+|[ \t]+$/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return /[A-Za-z0-9]/.test(out) ? out : FALLBACK_EMPTY_EN;
  }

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
        if (typeof item === 'string' && hasForbiddenOutbound(item)) {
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
        if (typeof val === 'string' && hasForbiddenOutbound(val)) {
          refs.push({ container: node, key, value: val });
        } else if (val && typeof val === 'object') {
          collectForbiddenStrings(val, refs);
        }
      });
    }
  }

  function purifyPayloadStringSync(rawBody) {
    if (typeof rawBody !== 'string' || !hasForbiddenOutbound(rawBody)) {
      return { changed: false, body: rawBody, count: 0 };
    }
    try {
      const parsed = JSON.parse(rawBody);
      const refs = [];
      collectForbiddenStrings(parsed, refs);
      if (!refs.length) return { changed: false, body: rawBody, count: 0 };
      refs.forEach(ref => {
        ref.container[ref.key] = forcePureAsciiEnglish(ref.value);
      });
      return { changed: true, body: JSON.stringify(parsed), count: refs.length };
    } catch {
      return { changed: true, body: forcePureAsciiEnglish(rawBody), count: 1 };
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
    if (typeof rawBody !== 'string' || !hasForbiddenOutbound(rawBody)) {
      return { changed: false, body: rawBody, count: 0, translated: false };
    }
    let parsed;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return { changed: true, body: forcePureAsciiEnglish(rawBody), count: 1, translated: false };
    }

    const refs = [];
    collectForbiddenStrings(parsed, refs);
    if (!refs.length) return { changed: false, body: rawBody, count: 0, translated: false };

    const hanIndices = [];
    const hanTexts = [];
    refs.forEach((ref, idx) => {
      if (hasHan(ref.value)) {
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
      ref.container[ref.key] = forcePureAsciiEnglish(ref.value);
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

      if (typeof rawBody !== 'string' || !hasForbiddenOutbound(rawBody)) {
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
      if (meta && shouldGuardUrl(meta.url, meta.method) && typeof body === 'string' && hasForbiddenOutbound(body)) {
        const result = purifyPayloadStringSync(body);
        if (result.changed) notifyTriggered('stripped', result.count);
        return origXhrSend.call(this, result.body);
      }
      return origXhrSend.call(this, body);
    };
  }

  if (origSendBeacon) {
    globalThis.navigator.sendBeacon = function guardedSendBeacon(url, data) {
      if (shouldGuardUrl(String(url || ''), 'POST') && typeof data === 'string' && hasForbiddenOutbound(data)) {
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
