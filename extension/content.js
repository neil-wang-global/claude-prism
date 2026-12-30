(() => {
  'use strict';

  if (globalThis.__claudePrismLoaded) return;
  globalThis.__claudePrismLoaded = true;

  // Self-contained CJK & Sidebar modules (zero cross-file global dependency)
  (() => {
    'use strict';
  
    const HAN_RE = /[\p{Script=Han}\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/u;
    const HAN_GLOBAL_RE = /[\p{Script=Han}\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/gu;
    const STRICT_CJK_PUNCT_RE = /[\u2E80-\u2FDF\u3000-\u303F\u3100-\u312F\u31A0-\u31EF\u3200-\u33FF\uFE10-\uFE1F\uFE30-\uFE6F\uFF00-\uFFEF]/u;
    const TYPO_CJK_PUNCT_RE = /(?:——|……|[“”‘’—―…⋯·・￥])/;
    const FORBIDDEN_OUTBOUND_RE = /[\p{Script=Han}\u2E80-\u2FDF\u3000-\u303F\u3100-\u312F\u31A0-\u31EF\u3200-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFE10-\uFE1F\uFE30-\uFE6F\uFF00-\uFFEF“”‘’—―…⋯·・￥]/u;
    const FORBIDDEN_OUTBOUND_GLOBAL_RE = /[\p{Script=Han}\u2E80-\u2FDF\u3000-\u303F\u3100-\u312F\u31A0-\u31EF\u3200-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFE10-\uFE1F\uFE30-\uFE6F\uFF00-\uFFEF“”‘’—―…⋯·・￥]/gu;
    const FALLBACK_EMPTY_EN = '[Message intercepted by local English-only guard: non-English characters were stripped.]';
    const PLACEHOLDER_PREFIX = '⟦CP';
    const PLACEHOLDER_SUFFIX = '⟧';
    const PLACEHOLDER_RE = /⟦\s*CP(\d+)\s*⟧/g;
    const PROTECTED_TOKEN_RE = /(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`|https?:\/\/[^\s<>)\]\u3000-\u303F\uFE10-\uFE1F\uFE30-\uFE6F\uFF00-\uFFEF“”‘’—―…⋯]+|\$\$[\s\S]*?\$\$|\$(?!\d[\d,]*(?:\.\d+)?(?:\s+[A-Za-z]{2,}|[),.;:]|$))[^$\n]+\$(?!\d))/g;
  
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
  
    function hasCjkPunct(text) {
      return STRICT_CJK_PUNCT_RE.test(String(text || ''));
    }
  
    function hasForbiddenOutbound(text) {
      return FORBIDDEN_OUTBOUND_RE.test(String(text || ''));
    }
  
    function needsInputTranslation(text) {
      const value = String(text || '');
      return hasHan(value) || hasCjkPunct(value) || TYPO_CJK_PUNCT_RE.test(value);
    }
  
    function needsOutputTranslation(text) {
      const stripped = String(text || '').replace(PROTECTED_TOKEN_RE, ' ');
      const hanCount = (stripped.match(HAN_GLOBAL_RE) || []).length;
      const latinCount = (stripped.match(/[A-Za-z]/g) || []).length;
      return latinCount >= 2 && latinCount > hanCount * 2;
    }
  
    function escapeRegExp(value) {
      return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  
    function normalizeGlossary(glossary) {
      if (!Array.isArray(glossary)) return [];
      return [...new Set(glossary.map(item => String(item || '').trim()).filter(Boolean))]
        .sort((a, b) => b.length - a.length);
    }
  
    function protectForTranslation(text, direction, glossary = []) {
      const input = String(text || '');
      const tokens = [];
      const reserve = value => {
        const id = tokens.push(value) - 1;
        return `${PLACEHOLDER_PREFIX}${id}${PLACEHOLDER_SUFFIX}`;
      };
  
      let template = input.replace(PROTECTED_TOKEN_RE, match => {
        if (direction === 'zh:en' && (hasHan(match) || hasCjkPunct(match))) {
          return match;
        }
        return reserve(match);
      });
  
      const terms = normalizeGlossary(glossary);
      for (const term of terms) {
        if (!template.includes(term)) continue;
        if (direction === 'zh:en' && (hasHan(term) || hasCjkPunct(term))) continue;
        const re = new RegExp(escapeRegExp(term), 'g');
        template = template.replace(re, match => reserve(match));
      }
  
      const withoutPlaceholders = template.replace(PLACEHOLDER_RE, '');
      const hasTranslatableText = direction === 'zh:en'
        ? hasHan(withoutPlaceholders)
        : needsOutputTranslation(withoutPlaceholders);
  
      return { template, tokens, hasTranslatableText };
    }
  
    function restorePlaceholders(text, tokens) {
      if (!Array.isArray(tokens) || !tokens.length) return String(text || '');
      return String(text || '').replace(PLACEHOLDER_RE, (match, index) => {
        const idx = Number(index);
        return Number.isInteger(idx) && idx >= 0 && idx < tokens.length ? tokens[idx] : match;
      });
    }
  
    function mapSingleChar(ch, compact = false) {
      if (Object.prototype.hasOwnProperty.call(FULLWIDTH_PUNCT_MAP, ch)) {
        const mapped = FULLWIDTH_PUNCT_MAP[ch];
        return compact ? mapped.trim() || ' ' : mapped;
      }
      const code = ch.charCodeAt(0);
      if (code >= 0xFF01 && code <= 0xFF5E) {
        return String.fromCharCode(code - 0xFEE0);
      }
      if (code === 0x3000) return ' ';
      return '';
    }
  
    function normalizePlainSegment(segment) {
      let out = segment
        .replace(/——/g, ' -- ')
        .replace(/—/g, ' - ')
        .replace(/……/g, '...')
        .replace(/…/g, '...')
        .replace(/．(?=\d)/g, '.');
  
      out = out.replace(/[\u2E80-\u2FDF\u3000-\u303F\u3100-\u312F\u31A0-\u31EF\u3200-\u33FF\uFE10-\uFE1F\uFE30-\uFE6F\uFF00-\uFFEF“”‘’—―…⋯·・￥]/g, ch => mapSingleChar(ch, false));
  
      out = out
        .replace(/[ \t]+([,.;:!?])/g, '$1')
        .replace(/\([ \t]+/g, '(')
        .replace(/[ \t]+\)/g, ')')
        .replace(/\)[ \t]+([,.;:!?])/g, ')$1')
        .replace(/\[[ \t]+/g, '[')
        .replace(/[ \t]+\]/g, ']')
        .replace(/"[ \t]+([^"\n]+?)[ \t]+"/g, '"$1"')
        .replace(/([A-Za-z0-9)\]])\(/g, '$1 (')
        .replace(/([,;:!?])([A-Za-z0-9("'])/g, '$1 $2')
        .replace(/\.(?=[A-Za-z])/g, '. ')
        .replace(/--[ \t]{2,}/g, '-- ')
        .replace(/[ \t]{2,}--/g, ' --')
        .replace(/[ \t]{2,}/g, ' ');
  
      return out;
    }
  
    function sanitizeEnglishOutput(text) {
      const input = String(text || '');
      const parts = input.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`)/g);
      const cleaned = parts.map((part, index) => {
        if (index % 2 === 1) {
          if (!hasCjkPunct(part) && !TYPO_CJK_PUNCT_RE.test(part)) return part;
          return part.replace(/[\u2E80-\u2FDF\u3000-\u303F\u3100-\u312F\u31A0-\u31EF\u3200-\u33FF\uFE10-\uFE1F\uFE30-\uFE6F\uFF00-\uFFEF“”‘’—―…⋯·・￥]/g, ch => mapSingleChar(ch, true));
        }
        return normalizePlainSegment(part);
      });
      return cleaned.join('')
        .replace(/^[ \t]+|[ \t]+$/gm, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    }
  
    function verifyPureEnglish(text) {
      const input = String(text || '');
      const offenders = [];
      const matches = input.match(FORBIDDEN_OUTBOUND_GLOBAL_RE) || [];
      for (const ch of matches) {
        if (!offenders.includes(ch)) offenders.push(ch);
        if (offenders.length >= 5) break;
      }
      return { ok: offenders.length === 0, offenders };
    }
  
    function forcePureAsciiEnglish(text) {
      const original = String(text || '');
      if (!original.trim()) return original;
      let out = sanitizeEnglishOutput(original);
      out = out
        .replace(FORBIDDEN_OUTBOUND_GLOBAL_RE, ' ')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/[ \t]+([,.;:!?])/g, '$1')
        .replace(/\([ \t]+/g, '(')
        .replace(/[ \t]+\)/g, ')')
        .replace(/\[[ \t]+/g, '[')
        .replace(/[ \t]+\]/g, ']')
        .replace(/^[ \t]+|[ \t]+$/gm, '')
        .trim();
      if (!/[A-Za-z0-9]/.test(out)) {
        return FALLBACK_EMPTY_EN;
      }
      return out;
    }
  
    function splitSentences(text) {
      const raw = String(text || '').trim();
      if (!raw) return [];
      const out = [];
      const re = /[^.。！？!?\n]+(?:[.。！？!?]+["'”’）)\]]*|$)/g;
      let match;
      while ((match = re.exec(raw)) !== null) {
        const piece = match[0].trim();
        if (piece) out.push(piece);
      }
      return out.length ? out : [raw];
    }
  
    const api = {
      HAN_RE,
      STRICT_CJK_PUNCT_RE,
      FORBIDDEN_OUTBOUND_RE,
      FALLBACK_EMPTY_EN,
      PLACEHOLDER_PREFIX,
      PLACEHOLDER_SUFFIX,
      PLACEHOLDER_RE,
      PROTECTED_TOKEN_RE,
      hasHan,
      hasCjkPunct,
      hasForbiddenOutbound,
      needsInputTranslation,
      needsOutputTranslation,
      protectForTranslation,
      restorePlaceholders,
      sanitizeEnglishOutput,
      verifyPureEnglish,
      forcePureAsciiEnglish,
      splitSentences
    };
  
    globalThis.ClaudePrismCJK = api;
    if (typeof module !== 'undefined' && module.exports) {
      module.exports = api;
    }
  })();
  (() => {
    'use strict';
  
    const SIDEBAR_SEL = 'aside[aria-label="Sidebar"], nav[aria-label="Sidebar"], [data-testid="sidebar"], .dframe-sidebar';
    const SKIP_SEL = 'svg, script, style, button, [role="button"], [aria-hidden="true"], [hidden], .sr-only, [data-cp-owned]';
    const records = new Map();
    let busy = false;
  
    function findTitleLinks() {
      const links = new Set();
      document.querySelectorAll(SIDEBAR_SEL).forEach(sidebar => {
        sidebar.querySelectorAll('a[href^="/chat/"], a[href*="/chat/"]').forEach(link => links.add(link));
      });
      return [...links];
    }
  
    function collectTextNodes(el) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const out = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.parentElement && node.parentElement.closest(SKIP_SEL)) continue;
        if (node.nodeValue && node.nodeValue.trim()) out.push(node);
      }
      return out;
    }
  
    function restoreRecord(record) {
      record.entries.forEach(entry => {
        if (entry.node.nodeValue === entry.translated) entry.node.nodeValue = entry.source;
      });
      if (record.prevTitle === null) record.link.removeAttribute('title');
      else if (record.link.getAttribute('title') === record.translatedTitle) {
        record.link.setAttribute('title', record.prevTitle);
      }
    }
  
    function restoreAll() {
      for (const record of records.values()) restoreRecord(record);
      records.clear();
    }
  
    function applyMode(mode) {
      for (const record of records.values()) {
        if (!record.translated) continue;
        const showZh = mode !== 'en';
        record.entries.forEach((entry, idx) => {
          if (showZh) entry.node.nodeValue = idx === 0 ? record.translated : '';
          else entry.node.nodeValue = entry.source;
        });
      }
    }
  
    async function scan(enabled, mode, translateFn) {
      const CJK = globalThis.ClaudePrismCJK;
      if (!enabled || !CJK) {
        restoreAll();
        return;
      }
      const links = findTitleLinks();
      const activeSet = new Set(links);
      for (const [link, record] of records) {
        if (!activeSet.has(link) || !link.isConnected) {
          restoreRecord(record);
          records.delete(link);
        }
      }
  
      const pending = [];
      for (const link of links) {
        if (records.has(link)) continue;
        const label = link.querySelector('[data-row-label], .truncate, .text-ellipsis') || link;
        const nodes = collectTextNodes(label);
        if (!nodes.length) continue;
        const entries = nodes.map(node => ({ node, source: node.nodeValue, translated: '' }));
        const source = entries.map(item => item.source).join('').trim();
        if (!source || source.length > 300 || !CJK.needsOutputTranslation(source)) continue;
        const record = {
          link,
          entries,
          source,
          translated: '',
          prevTitle: link.getAttribute('title'),
          translatedTitle: ''
        };
        records.set(link, record);
        pending.push(record);
      }
  
      if (!pending.length || busy) {
        applyMode(mode);
        return;
      }
  
      busy = true;
      const spinners = [];
      pending.forEach(record => {
        if (!record.link.isConnected) return;
        const spinner = document.createElement('span');
        spinner.className = 'cp-spinner cp-sidebar-spinner';
        spinner.setAttribute('data-cp-owned', 'sidebar-spinner');
        record.link.insertBefore(spinner, record.link.firstChild);
        spinners.push(spinner);
      });
      try {
        const translations = await translateFn(pending.map(item => item.source));
        pending.forEach((record, idx) => {
          const zh = translations[idx];
          if (typeof zh !== 'string' || !zh.trim() || !record.link.isConnected) return;
          record.translated = zh.trim();
          record.translatedTitle = `${zh.trim()} (${record.source})`;
          record.link.setAttribute('title', record.translatedTitle);
          record.entries.forEach((entry, i) => {
            entry.translated = i === 0 ? record.translated : '';
            if (mode !== 'en') entry.node.nodeValue = entry.translated;
          });
        });
      } catch {
      } finally {
        spinners.forEach(spinner => spinner.remove());
        busy = false;
      }
    }
  
    globalThis.ClaudePrismSidebar = { scan, restoreAll, applyMode };
  })();
  const CJK = globalThis.ClaudePrismCJK;
  const SETTINGS_KEY = 'cpSettings';
  const ASSISTANT_SEL = '[data-testid="assistant-message"], [data-message-author-role="assistant"], [data-message-role="assistant"], .font-claude-response, .font-claude-message, .standard-markdown, .progressive-markdown';
  const HIDDEN_PROSE_SEL = '.sr-only, .visually-hidden, [aria-hidden="true"], [hidden]';
  const USER_SEL = '[data-testid="user-message"], [data-message-author-role="user"], [data-message-role="user"], .font-user-message';
  const INTERACTIVE_SEL = 'pre, button, [role="button"], input, textarea, select, iframe, img, video, audio, svg, [data-testid*="tool"], [data-testid*="artifact"]';
  const REPLY_BTN_RE = /\b(reply|quote)\b|回复|引用/i;
  const SEND_BTN_SEL = 'button[data-testid="send-button"], button[data-testid="send-message-button"], button[aria-label*="send" i], [role="button"][aria-label*="send" i], button[aria-label*="save" i], button[aria-label*="submit" i], button[type="submit"], button[aria-label*="发送"], button[aria-label*="保存"]';
  const EXCLUDE_BTN_RE = /stop|cancel|close|copy|edit|retry|regenerate|delete|thumb|like|dislike|停止|取消|关闭|复制|编辑|重试|删除/i;
  const STOP_SEL = 'button[aria-label="Stop response"], button[aria-label="Stop generating"], button[aria-label="Stop"], button[aria-label="停止回复"], button[data-testid="stop-button"]';
  const SIDEBAR_SEL = 'aside[aria-label="Sidebar"], nav[aria-label="Sidebar"], [data-testid="sidebar"], .dframe-sidebar';
  const PROVIDER_LABELS = {
    google: 'Google',
    deepseek: 'DeepSeek',
    openai: 'OpenAI',
    gemini: 'Gemini',
    siliconflow: 'SiliconFlow',
    openrouter: 'OpenRouter',
    custom: 'Custom'
  };

  // Fail-closed defaults before async storage hydration completes
  const settings = {
    enabled: true,
    inputEnabled: true,
    outputEnabled: true,
    sidebarEnabled: true,
    autoSend: true,
    defaultViewMode: 'zh',
    showFloatingPill: true,
    activeProvider: 'google'
  };

  let globalMode = settings.defaultViewMode;
  let inFlightSend = false;
  let bypassSend = false;
  let inComposition = false;
  let toastTimer = 0;
  let scanTimer = 0;
  let pairCounter = 0;
  let floatingPill = null;
  let toastEl = null;

  const editorDrafts = new WeakMap();
  const messageStates = new WeakMap();
  const prosePairs = new Map();
  const pendingMsgs = new Set();
  const settleTimers = new WeakMap();
  const loadingNodes = new WeakMap();
  const activeLoadings = new Map();
  const composerLoadingNodes = new WeakMap();
  const surfaceRunIds = new WeakMap();
  const observedQuotes = new WeakSet();
  const attachedEditRestore = new WeakSet();

  function syncFirewallFlag() {
    if (document.documentElement) {
      document.documentElement.setAttribute('data-cp-firewall', settings.enabled && settings.inputEnabled ? '1' : '0');
    }
  }
  syncFirewallFlag();

  globalThis.addEventListener('message', event => {
    if (event.source && event.source !== globalThis) return;
    const data = event.data;
    if (!data || !data.__cpBridge) return;
    if (data.__cpBridge === 'CP_FIREWALL_TRIGGERED') {
      const msg = data.reason === 'translated'
        ? `🛡 兜底防火墙已拦截并紧急译为纯英文（${data.count || 1} 处）`
        : `🛡 兜底防火墙已剥离残留中文或中文标点（${data.count || 1} 处）`;
      showToast(msg, 'info', 4000);
      return;
    }
    if (data.__cpBridge === 'CP_EMERGENCY_REQ' && data.reqId && Array.isArray(data.texts)) {
      void (async () => {
        const out = [];
        for (const text of data.texts) {
          const res = await sendMessage({ type: 'CP_TRANSLATE_INPUT', text });
          out.push(res?.ok && typeof res.text === 'string' ? res.text : '');
        }
        try {
          globalThis.postMessage({ __cpBridge: 'CP_EMERGENCY_RES', reqId: data.reqId, texts: out }, globalThis.location?.origin || '*');
        } catch {
        }
      })();
    }
  });

  function nodeElement(target) {
    return target && target.nodeType === 3 ? target.parentElement : target;
  }

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    if (el.closest('[hidden], [aria-hidden="true"]')) return false;
    return el.getClientRects().length > 0;
  }

  function isExcludedMetaInput(el) {
    if (!el) return true;
    if (el.closest(SIDEBAR_SEL)) return true;
    if (el.tagName === 'INPUT') {
      const type = (el.getAttribute('type') || 'text').toLowerCase();
      if (type !== 'text') return true;
    }
    const placeholder = el.getAttribute('placeholder') || '';
    const aria = el.getAttribute('aria-label') || '';
    if (/search|rename|filter|搜索|重命名/i.test(`${placeholder} ${aria}`)) return true;
    return false;
  }

  function isPromptEditor(el) {
    if (!el || isExcludedMetaInput(el)) return false;
    if (el.closest('[data-cp-owned]')) return false;
    if (el.matches('.ProseMirror[contenteditable]:not([contenteditable="false"]), [data-testid="chat-input"][contenteditable]:not([contenteditable="false"]), textarea[data-testid="chat-input"], [role="textbox"][contenteditable]:not([contenteditable="false"])')) {
      return true;
    }
    if (el.matches('textarea, [contenteditable]:not([contenteditable="false"])')) {
      if (el.closest(USER_SEL)) return true;
      if (el.closest('[data-chat-input-container="true"], form, fieldset')) return true;
    }
    return false;
  }

  function findEditorFromEvent(event) {
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [event.target];
    for (const node of path) {
      const el = nodeElement(node);
      if (el && el.nodeType === 1 && isPromptEditor(el)) return el;
    }
    const targetEl = nodeElement(event.target);
    if (!targetEl || !targetEl.closest) return null;
    const candidate = targetEl.closest('.ProseMirror, [data-testid="chat-input"], [role="textbox"], textarea, [contenteditable]:not([contenteditable="false"])');
    return candidate && isPromptEditor(candidate) ? candidate : null;
  }

  function readEditor(el) {
    if (!el) return '';
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') return String(el.value || '').replace(/\r\n/g, '\n');
    const children = Array.from(el.childNodes);
    if (!children.length) return String(el.textContent || '').replace(/\r\n/g, '\n');
    const hasBlock = children.some(node => node.nodeType === 1 && /^(P|DIV|LI)$/.test(node.tagName));
    if (hasBlock) {
      return children.map(node => (node.nodeType === 3 ? node.textContent : node.textContent || '')).join('\n').replace(/\r\n/g, '\n');
    }
    return String(el.textContent || '').replace(/\r\n/g, '\n');
  }

  function writeEditor(el, text) {
    el.focus();
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
      if (descriptor && descriptor.set) descriptor.set.call(el, text);
      else el.value = text;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return readEditor(el).trim() === text.trim();
    }

    const selectAll = () => {
      const sel = globalThis.getSelection();
      if (!sel) return;
      const range = document.createRange();
      range.selectNodeContents(el);
      sel.removeAllRanges();
      sel.addRange(range);
    };

    selectAll();
    let ok = false;
    try {
      if (typeof document.execCommand === 'function') {
        ok = document.execCommand('insertText', false, text);
      }
    } catch {
      ok = false;
    }
    if (ok && readEditor(el).trim() === text.trim()) return true;

    try {
      selectAll();
      if (typeof DataTransfer !== 'undefined' && typeof ClipboardEvent !== 'undefined') {
        const dt = new DataTransfer();
        dt.setData('text/plain', text);
        const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
        el.dispatchEvent(ev);
        if (readEditor(el).trim() === text.trim()) return true;
      }
    } catch {
    }

    el.textContent = text;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return readEditor(el).trim() === text.trim();
  }

  function isSubmitButton(btn) {
    if (!btn || btn.tagName === 'A' || btn.closest('[data-cp-owned]')) return false;
    const meta = `${btn.getAttribute('aria-label') || ''} ${btn.getAttribute('data-testid') || ''} ${btn.getAttribute('title') || ''} ${btn.textContent || ''}`.trim();
    if (EXCLUDE_BTN_RE.test(meta)) return false;
    if (btn.matches(SEND_BTN_SEL)) return true;
    return /^(send|save|save\s*&\s*submit|update|submit|发送|保存|提交)$/i.test(meta);
  }

  function findSubmitButton(editor) {
    const scope = editor.closest(USER_SEL) || editor.closest('[data-chat-input-container="true"], form, fieldset') || editor.parentElement;
    if (!scope) return null;
    const candidates = Array.from(scope.querySelectorAll('button, [role="button"]')).filter(isSubmitButton);
    if (candidates.length) return candidates[0];
    if (scope.parentElement) {
      return Array.from(scope.parentElement.querySelectorAll('button, [role="button"]')).find(isSubmitButton) || null;
    }
    return null;
  }

  function findEditorForButton(btn) {
    const scope = btn.closest(USER_SEL) || btn.closest('[data-chat-input-container="true"], form, fieldset') || btn.parentElement;
    if (!scope) return null;
    const editors = Array.from(scope.querySelectorAll('.ProseMirror, [data-testid="chat-input"], [role="textbox"], textarea, [contenteditable]:not([contenteditable="false"])'))
      .filter(el => isPromptEditor(el));
    if (editors.length) return editors[0];
    if (scope.parentElement) {
      return Array.from(scope.parentElement.querySelectorAll('.ProseMirror, [data-testid="chat-input"], [role="textbox"], textarea, [contenteditable]:not([contenteditable="false"])'))
        .find(el => isPromptEditor(el)) || null;
    }
    return null;
  }

  function sendMessage(message) {
    return new Promise(resolve => {
      if (!globalThis.chrome?.runtime?.sendMessage) {
        resolve({ ok: false, code: 'NO_RUNTIME', error: '扩展连接已断开，请刷新页面' });
        return;
      }
      try {
        chrome.runtime.sendMessage(message, response => {
          if (chrome.runtime.lastError) {
            resolve({ ok: false, code: 'RUNTIME_ERROR', error: '扩展已重载，请刷新页面' });
            return;
          }
          resolve(response || { ok: false, code: 'EMPTY_RESPONSE', error: '后台未返回响应' });
        });
      } catch (error) {
        resolve({ ok: false, code: 'SEND_ERROR', error: error?.message || '通信失败' });
      }
    });
  }

  function showToast(text, kind = 'info', duration = 2600) {
    if (!document.body) return;
    if (!toastEl || !toastEl.isConnected) {
      toastEl = document.createElement('div');
      toastEl.className = 'cp-toast';
      toastEl.setAttribute('data-cp-owned', 'toast');
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    clearTimeout(toastTimer);
    toastEl.textContent = text;
    toastEl.dataset.kind = kind;
    toastEl.hidden = false;
    if (duration > 0) {
      toastTimer = setTimeout(() => {
        if (toastEl) toastEl.hidden = true;
      }, duration);
    }
  }

  function setSurfaceLoading(surface, text, isError = false, onRetry = null) {
    if (!surface || !surface.isConnected) return;
    let node = loadingNodes.get(surface);
    if (!node || !node.isConnected) {
      node = document.createElement('div');
      node.className = 'cp-msg-loading';
      node.setAttribute('data-cp-owned', 'loading');
      surface.after(node);
      loadingNodes.set(surface, node);
    }
    node.dataset.kind = isError ? 'error' : 'loading';
    node.textContent = '';
    if (!isError) {
      const spinner = document.createElement('span');
      spinner.className = 'cp-spinner';
      node.appendChild(spinner);
    }
    const label = document.createElement('span');
    label.textContent = text;
    node.appendChild(label);
    node.onclick = isError && typeof onRetry === 'function'
      ? ev => {
          ev.preventDefault();
          ev.stopPropagation();
          onRetry();
        }
      : null;

    activeLoadings.set(node, { surface, isError });

    const retryBtn = surface.querySelector('[data-cp-owned="toolbar"] .cp-retranslate-btn');
    if (retryBtn) {
      retryBtn.dataset.loading = String(!isError);
    }
  }

  function clearSurfaceLoading(surface) {
    const node = loadingNodes.get(surface);
    if (node) {
      activeLoadings.delete(node);
      node.remove();
      loadingNodes.delete(surface);
    }
    const retryBtn = surface?.querySelector?.('[data-cp-owned="toolbar"] .cp-retranslate-btn');
    if (retryBtn) delete retryBtn.dataset.loading;
  }

  function clearRelatedLoadings(surface) {
    for (const [node, entry] of activeLoadings) {
      const other = entry.surface;
      if (!other || !other.isConnected || other === surface || other.contains(surface) || surface.contains(other)) {
        clearSurfaceLoading(other);
        if (node.isConnected) node.remove();
        activeLoadings.delete(node);
      }
    }
  }

  function sweepOrphanLoadings() {
    for (const [node, entry] of activeLoadings) {
      if (entry.isError) continue;
      const s = entry.surface;
      if (!s || !s.isConnected || !node.isConnected) {
        activeLoadings.delete(node);
        node.remove();
        continue;
      }
      const hasDoneSelfOrRelated = s.hasAttribute('data-cp-mode')
        || Boolean(s.querySelector('[data-cp-mode]'))
        || Boolean(s.closest('[data-cp-mode]'));
      if (hasDoneSelfOrRelated) {
        clearSurfaceLoading(s);
        continue;
      }
      if (!isStreaming(s) && !pendingMsgs.has(s) && !settleTimers.has(s)) {
        clearSurfaceLoading(s);
      }
    }
  }

  function setComposerLoading(editor, visible, text = '正在译为纯英文…') {
    const host = editor.closest('[data-chat-input-container="true"], fieldset, form') || editor.parentElement;
    if (!host) return;
    if (!visible) {
      const existing = composerLoadingNodes.get(host);
      if (existing) {
        existing.remove();
        composerLoadingNodes.delete(host);
      }
      return;
    }
    if (globalThis.getComputedStyle) {
      const pos = globalThis.getComputedStyle(host).position;
      if (!pos || pos === 'static') host.style.position = 'relative';
    }
    let badge = composerLoadingNodes.get(host);
    if (!badge || !badge.isConnected) {
      badge = document.createElement('div');
      badge.className = 'cp-composer-loading';
      badge.setAttribute('data-cp-owned', 'composer-loading');
      host.appendChild(badge);
      composerLoadingNodes.set(host, badge);
    }
    badge.textContent = '';
    const spinner = document.createElement('span');
    spinner.className = 'cp-spinner';
    const label = document.createElement('span');
    label.textContent = text;
    badge.append(spinner, label);
  }

  function stopEvent(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  async function translateAndDispatch(editor, submitBtn) {
    if (inFlightSend) {
      showToast('正在翻译上一条消息，请稍候…', 'info', 1500);
      return;
    }
    const original = readEditor(editor).trim();
    if (!original || !CJK.needsInputTranslation(original)) return;

    inFlightSend = true;
    editor.setAttribute('data-cp-state', 'translating');
    setComposerLoading(editor, true, '正在译为纯英文…');
    showToast('正在译为纯英文（零中文标点门禁）…', 'info', 0);

    try {
      const response = await sendMessage({ type: 'CP_TRANSLATE_INPUT', text: original });
      if (!response?.ok || typeof response.text !== 'string' || !response.text.trim()) {
        throw new Error(response?.error || '翻译失败，已阻止发送中文');
      }
      const english = CJK.sanitizeEnglishOutput(response.text);
      const preCheck = CJK.verifyPureEnglish(english);
      if (!preCheck.ok) {
        throw new Error(`译文仍含中文或中文标点（${preCheck.offenders.join(' ')}），已物理阻断发送`);
      }

      await sendMessage({ type: 'CP_REMEMBER_ORIGINAL', english, original });

      const wrote = writeEditor(editor, english);
      if (!wrote) throw new Error('输入框回写失败，已阻止发送');

      editorDrafts.set(editor, { original, english });

      if (!settings.autoSend) {
        editor.removeAttribute('data-cp-state');
        editor.setAttribute('data-cp-draft', 'ready');
        showToast(`已译为纯英文（${response.elapsedMs || 0}ms）· 按 Enter 发送，Esc 撤回中文`, 'success', 4500);
        return;
      }

      // Final real-time DOM verification immediately before dispatching native click
      const liveText = readEditor(editor);
      const liveCheck = CJK.verifyPureEnglish(liveText);
      if (!liveCheck.ok) {
        writeEditor(editor, original);
        editorDrafts.delete(editor);
        throw new Error(`发送前实时复验拦截：检测到残留（${liveCheck.offenders.join(' ')}），已恢复中文原稿`);
      }

      editor.removeAttribute('data-cp-state');
      editor.removeAttribute('data-cp-draft');
      let btn = submitBtn || findSubmitButton(editor);
      for (let i = 0; i < 20 && btn && (btn.disabled || btn.getAttribute('aria-disabled') === 'true'); i++) {
        await new Promise(resolve => setTimeout(resolve, 20));
        btn = submitBtn || findSubmitButton(editor);
      }

      if (!btn || btn.disabled || btn.getAttribute('aria-disabled') === 'true') {
        editor.setAttribute('data-cp-draft', 'ready');
        showToast('纯英文已就绪，请点击发送按钮提交（Esc 可撤回中文）', 'info', 4000);
        return;
      }

      const finalCheck = CJK.verifyPureEnglish(readEditor(editor));
      if (!finalCheck.ok) {
        writeEditor(editor, original);
        editorDrafts.delete(editor);
        throw new Error(`发送前最终校验拦截：检测到中文或中文标点（${finalCheck.offenders.join(' ')}）`);
      }

      bypassSend = true;
      try {
        btn.click();
      } finally {
        bypassSend = false;
      }
      editorDrafts.delete(editor);
      const suffix = response.fallbackUsed ? '（Google 兜底）' : '';
      showToast(`✓ 纯英文已发送（${response.elapsedMs || 0}ms）${suffix}`, 'success', 2000);
    } catch (error) {
      editor.removeAttribute('data-cp-state');
      editor.removeAttribute('data-cp-draft');
      showToast(`⚠ ${error?.message || '翻译失败，已阻止发送'}`, 'error', 5500);
    } finally {
      setComposerLoading(editor, false);
      inFlightSend = false;
    }
  }

  function restoreDraft(editor) {
    const draft = editorDrafts.get(editor);
    if (!draft) return false;
    writeEditor(editor, draft.original);
    editorDrafts.delete(editor);
    editor.removeAttribute('data-cp-draft');
    editor.removeAttribute('data-cp-state');
    showToast('已撤回为中文原稿', 'info', 1800);
    return true;
  }

  function shouldInterceptSend(editor) {
    if (!settings.enabled || !settings.inputEnabled || bypassSend) return false;
    if (editor.getAttribute('data-cp-draft') === 'ready') {
      const live = readEditor(editor);
      const check = CJK.verifyPureEnglish(live);
      if (check.ok) {
        editor.removeAttribute('data-cp-draft');
        editorDrafts.delete(editor);
        return false;
      }
      return true;
    }
    return CJK.needsInputTranslation(readEditor(editor));
  }

  // ---- Reply quote selection remapping (100% pure English) ----
  function isReplyButton(target) {
    const el = nodeElement(target);
    if (!el || !el.closest) return null;
    const btn = el.closest('button, [role="button"]');
    if (!btn || btn.closest('[data-cp-owned]')) return null;
    const label = `${btn.getAttribute('aria-label') || ''} ${btn.getAttribute('data-testid') || ''} ${btn.textContent || ''}`.trim();
    return REPLY_BTN_RE.test(label) ? btn : null;
  }

  function findOwningProse(node) {
    const el = nodeElement(node);
    return el && el.closest ? el.closest('[data-cp-owned="prose"]') : null;
  }

  function rangeForEnglishNode(srcEl, selectedText, proseEl) {
    const range = document.createRange();
    const proseSentences = CJK.splitSentences(proseEl.textContent || '');
    const srcSentences = CJK.splitSentences(srcEl.textContent || '');
    const fullSelected = String(selectedText || '').trim();

    if (fullSelected && proseSentences.length > 1 && srcSentences.length === proseSentences.length) {
      const hitIdx = proseSentences.findIndex(sentence => sentence.includes(fullSelected) || fullSelected.includes(sentence));
      if (hitIdx !== -1) {
        const target = srcSentences[hitIdx];
        const walker = document.createTreeWalker(srcEl, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const tNode = walker.currentNode;
          const pos = (tNode.nodeValue || '').indexOf(target);
          if (pos !== -1) {
            range.setStart(tNode, pos);
            range.setEnd(tNode, pos + target.length);
            return range;
          }
        }
      }
    }

    range.selectNodeContents(srcEl);
    return range;
  }

  function remapSelectionToEnglish() {
    const sel = globalThis.getSelection && globalThis.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return false;
    const selectedText = sel.toString();
    const startProse = findOwningProse(sel.anchorNode);
    const endProse = findOwningProse(sel.focusNode);
    if (!startProse && !endProse && !CJK.needsInputTranslation(selectedText)) return false;

    const firstProse = startProse || endProse;
    const lastProse = endProse || startProse;
    const startPair = firstProse && prosePairs.get(firstProse.getAttribute('data-cp-pair-id'));
    const endPair = lastProse && prosePairs.get(lastProse.getAttribute('data-cp-pair-id'));
    if (!startPair?.src?.isConnected) return false;

    const revealList = [];
    const reveal = (node, isLeaf = false) => {
      if (!node || revealList.some(item => item.node === node)) return;
      const attr = isLeaf ? 'data-cp-temp-leaf-reveal' : 'data-cp-temp-reveal';
      node.setAttribute(attr, '1');
      revealList.push({ node, attr });
    };

    const nextRange = document.createRange();
    if (startPair === endPair || !endPair?.src?.isConnected) {
      reveal(startPair.src, startPair.isLeaf);
      if (startPair.isLeaf) {
        const textNode = Array.from(startPair.src.childNodes).find(n => n.nodeType === 3 && n.nodeValue.trim());
        if (textNode) {
          nextRange.setStart(textNode, 0);
          nextRange.setEnd(textNode, textNode.nodeValue.length);
        } else {
          nextRange.selectNodeContents(startPair.src);
        }
      } else {
        const mapped = rangeForEnglishNode(startPair.src, selectedText, startPair.prose);
        nextRange.setStart(mapped.startContainer, mapped.startOffset);
        nextRange.setEnd(mapped.endContainer, mapped.endOffset);
      }
    } else {
      reveal(startPair.src, startPair.isLeaf);
      reveal(endPair.src, endPair.isLeaf);
      nextRange.setStartBefore(startPair.src.firstChild || startPair.src);
      nextRange.setEndAfter(endPair.src.lastChild || endPair.src);
    }

    sel.removeAllRanges();
    sel.addRange(nextRange);

    const cleanup = () => {
      revealList.forEach(({ node, attr }) => node.removeAttribute(attr));
    };
    setTimeout(cleanup, 120);
    return true;
  }

  // ---- Capture-phase listeners (registered synchronously at document_start) ----
  globalThis.addEventListener('compositionstart', () => { inComposition = true; }, true);
  globalThis.addEventListener('compositionend', () => { inComposition = false; }, true);

  globalThis.addEventListener('pointerdown', event => {
    if (isReplyButton(event.target)) {
      remapSelectionToEnglish();
      return;
    }
    const el = nodeElement(event.target);
    const btn = el && el.closest && el.closest('button, [role="button"]');
    if (!btn || !isSubmitButton(btn)) return;
    const editor = findEditorForButton(btn);
    if (editor && shouldInterceptSend(editor)) {
      stopEvent(event);
      void translateAndDispatch(editor, btn);
    }
  }, true);

  globalThis.addEventListener('mousedown', event => {
    if (isReplyButton(event.target)) {
      remapSelectionToEnglish();
    }
  }, true);

  globalThis.addEventListener('keydown', event => {
    const editor = findEditorFromEvent(event);
    if (!editor || !settings.enabled || !settings.inputEnabled) return;

    if (event.key === 'Escape' && editor.getAttribute('data-cp-draft') === 'ready') {
      stopEvent(event);
      restoreDraft(editor);
      return;
    }

    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || inComposition || event.keyCode === 229) {
      return;
    }
    if (inFlightSend) {
      stopEvent(event);
      return;
    }
    if (shouldInterceptSend(editor)) {
      stopEvent(event);
      void translateAndDispatch(editor, null);
    }
  }, true);

  globalThis.addEventListener('beforeinput', event => {
    if (event.inputType !== 'insertParagraph') return;
    const editor = findEditorFromEvent(event);
    if (!editor || !shouldInterceptSend(editor)) return;
    stopEvent(event);
    void translateAndDispatch(editor, null);
  }, true);

  globalThis.addEventListener('click', event => {
    const el = nodeElement(event.target);
    const btn = el && el.closest && el.closest('button, [role="button"]');
    if (!btn || !isSubmitButton(btn)) return;
    const editor = findEditorForButton(btn);
    if (!editor || !shouldInterceptSend(editor)) return;
    stopEvent(event);
    void translateAndDispatch(editor, btn);
  }, true);

  globalThis.addEventListener('submit', event => {
    const form = event.target;
    if (!form || !form.querySelector) return;
    const editor = Array.from(form.querySelectorAll('.ProseMirror, [data-testid="chat-input"], [role="textbox"], textarea, [contenteditable]:not([contenteditable="false"])'))
      .find(el => isPromptEditor(el));
    if (!editor || !shouldInterceptSend(editor)) return;
    stopEvent(event);
    void translateAndDispatch(editor, null);
  }, true);

  // ---- Non-destructive twin prose rendering ----
  function collectAssistantSurfaces() {
    const all = Array.from(document.querySelectorAll(ASSISTANT_SEL)).filter(el => {
      if (el.closest('[data-cp-owned], [data-chat-input-container="true"], form, fieldset, [data-testid*="tool"]')) return false;
      if (el.closest(SIDEBAR_SEL)) return false;
      if (el.closest(USER_SEL)) return false;
      return true;
    });
    const refined = all.map(el => {
      const inner = el.querySelector('.standard-markdown, .progressive-markdown, .font-claude-response');
      return inner && !inner.closest('[data-cp-owned]') ? inner : el;
    });
    const unique = [...new Set(refined)];
    return unique.filter(el => !unique.some(parent => parent !== el && parent.contains(el)));
  }

  function isStreaming(surface) {
    if (surface.closest('[data-is-streaming="true"], [aria-busy="true"]')) return true;
    if (surface.querySelector('[data-is-streaming="true"], [aria-busy="true"]')) return true;
    const assistants = collectAssistantSurfaces();
    const last = assistants.length ? assistants[assistants.length - 1] : null;
    if (last && (last === surface || last.contains(surface) || surface.contains(last))) {
      return Array.from(document.querySelectorAll(STOP_SEL)).some(isVisible);
    }
    return false;
  }

  function extractPureProseBlocks(surface) {
    const candidates = Array.from(surface.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, blockquote, td, th'))
      .filter(el => {
        if (el.closest('[data-cp-owned], pre')) return false;
        if (el.matches(HIDDEN_PROSE_SEL) || el.closest(HIDDEN_PROSE_SEL)) return false;
        if (el.querySelector(INTERACTIVE_SEL)) return false;
        const owner = el.closest('[data-cp-mode]');
        if (owner && owner !== surface) return false;
        const text = (el.textContent || '').trim();
        return text.length > 0;
      });

    const topLevel = candidates.filter(el => !candidates.some(parent => parent !== el && parent.contains(el)));
    if (topLevel.length) return topLevel;
    if (!surface.matches(HIDDEN_PROSE_SEL) && !surface.closest(HIDDEN_PROSE_SEL) && !surface.querySelector(INTERACTIVE_SEL) && (surface.textContent || '').trim()) {
      return [surface];
    }
    return [];
  }

  function extractInlineParts(block) {
    const tokens = [];
    const clone = block.cloneNode(true);
    clone.querySelectorAll(HIDDEN_PROSE_SEL).forEach(node => node.remove());
    clone.querySelectorAll('code, a, kbd, samp').forEach(node => {
      const id = tokens.push(node.cloneNode(true)) - 1;
      node.replaceWith(`⟦CP${id}⟧`);
    });
    return { text: (clone.textContent || '').trim(), tokens };
  }

  function fillProseWithTokens(targetEl, translated, tokens) {
    const parts = String(translated || '').split(/(⟦\s*CP\d+\s*⟧)/g);
    targetEl.textContent = '';
    for (const part of parts) {
      const match = part.match(/^⟦\s*CP(\d+)\s*⟧$/);
      if (match) {
        const idx = Number(match[1]);
        if (tokens[idx]) {
          targetEl.appendChild(tokens[idx].cloneNode(true));
          continue;
        }
      }
      if (part) targetEl.appendChild(document.createTextNode(part));
    }
  }

  function resolveUserBubbleBox(surface) {
    let curr = surface;
    for (let depth = 0; depth < 4 && curr && curr !== document.body && curr !== document.documentElement; depth++) {
      if (globalThis.getComputedStyle) {
        const cs = globalThis.getComputedStyle(curr);
        const bg = cs.backgroundColor || '';
        const hasBg = bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)';
        const radius = parseFloat(cs.borderTopLeftRadius || cs.borderRadius || '0') || 0;
        if (hasBg && radius >= 8) return curr;
      }
      curr = curr.parentElement;
    }
    return surface;
  }

  function createMessageToolbar(surface, role, state, hasPureBadge) {
    let toolbar = state.toolbar;
    if (toolbar && toolbar.isConnected) {
      updateToolbarState(toolbar, state.mode, hasPureBadge);
      return toolbar;
    }
    toolbar = document.createElement('div');
    toolbar.className = 'cp-msg-toolbar';
    toolbar.setAttribute('data-cp-owned', 'toolbar');
    toolbar.setAttribute('data-cp-toolbar-role', role);

    if (role === 'user' && hasPureBadge) {
      const badge = document.createElement('span');
      badge.className = 'cp-badge-pure';
      badge.textContent = '✓ 纯英文';
      badge.title = '已确认发送纯英文（零中文与零中文标点）';
      toolbar.appendChild(badge);
    }

    const seg = document.createElement('div');
    seg.className = 'cp-segmented';
    [
      ['zh', '中'],
      ['en', 'EN'],
      ['bilingual', '双语']
    ].forEach(([mode, label]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.mode = mode;
      btn.textContent = label;
      btn.addEventListener('click', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        state.mode = mode;
        surface.setAttribute('data-cp-mode', mode);
        updateToolbarState(toolbar, mode, hasPureBadge);
      });
      seg.appendChild(btn);
    });
    toolbar.appendChild(seg);

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'cp-retranslate-btn';
    retryBtn.title = '重新翻译';
    retryBtn.setAttribute('aria-label', '重新翻译');
    retryBtn.textContent = '↻';
    retryBtn.addEventListener('click', ev => {
      ev.preventDefault();
      ev.stopPropagation();
      clearMessageTranslation(surface);
      void translateSurface(surface, role, true);
    });
    toolbar.appendChild(retryBtn);

    if (role === 'user') {
      const bubbleBox = resolveUserBubbleBox(surface);
      const parent = bubbleBox.parentElement;
      if (parent && globalThis.getComputedStyle) {
        const pcs = globalThis.getComputedStyle(parent);
        if (pcs.display.includes('flex') && pcs.flexDirection.startsWith('row')) {
          parent.style.flexWrap = 'wrap';
        }
      }
      bubbleBox.after(toolbar);
    } else {
      surface.insertBefore(toolbar, surface.firstChild);
    }
    state.toolbar = toolbar;
    updateToolbarState(toolbar, state.mode, hasPureBadge);
    return toolbar;
  }

  function updateToolbarState(toolbar, mode, hasPureBadge) {
    toolbar.querySelectorAll('.cp-segmented button').forEach(btn => {
      btn.dataset.active = String(btn.dataset.mode === mode);
    });
    const badge = toolbar.querySelector('.cp-badge-pure');
    if (badge) badge.hidden = !hasPureBadge;
  }

  function clearMessageTranslation(surface) {
    clearSurfaceLoading(surface);
    const state = messageStates.get(surface);
    if (state?.pairs) {
      state.pairs.forEach(({ pairId, src, prose }) => {
        prosePairs.delete(pairId);
        src.removeAttribute('data-cp-src');
        src.removeAttribute('data-cp-temp-reveal');
        prose.remove();
      });
      state.pairs = [];
    }
    state?.toolbar?.remove();
    surface.querySelectorAll('[data-cp-owned="prose"], [data-cp-owned="toolbar"]').forEach(el => el.remove());
    surface.querySelectorAll('[data-cp-src]').forEach(el => {
      el.removeAttribute('data-cp-src');
      el.removeAttribute('data-cp-temp-reveal');
    });
    surface.removeAttribute('data-cp-mode');
    surface.removeAttribute('data-cp-leaf');
    surface.removeAttribute('data-cp-role');
    surface.removeAttribute('data-cp-temp-leaf-reveal');
    if (surface.style) {
      surface.style.removeProperty('--cp-leaf-fs');
      surface.style.removeProperty('--cp-leaf-lh');
      surface.style.removeProperty('--cp-leaf-color');
    }
    messageStates.delete(surface);
  }

  function getSourceFingerprint(surface) {
    if (!surface) return '';
    if (!surface.querySelector || (!surface.querySelector('[data-cp-owned]') && !surface.querySelector(HIDDEN_PROSE_SEL))) {
      return (surface.textContent || '').replace(/\s+/g, ' ').trim();
    }
    const clone = surface.cloneNode(true);
    clone.querySelectorAll('[data-cp-owned]').forEach(el => el.remove());
    clone.querySelectorAll(HIDDEN_PROSE_SEL).forEach(el => el.remove());
    return (clone.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function isOnlyOwnedMutation(mutation) {
    if (nodeElement(mutation.target)?.closest('[data-cp-owned]')) return true;
    if (mutation.type === 'childList') {
      const changed = [...mutation.addedNodes, ...mutation.removedNodes];
      if (changed.length > 0 && changed.every(node => node.nodeType === 1 && node.hasAttribute && node.hasAttribute('data-cp-owned'))) {
        return true;
      }
    }
    return false;
  }

  async function translateSurface(surface, role, force = false) {
    if (!settings.enabled || !settings.outputEnabled || !surface.isConnected) {
      clearSurfaceLoading(surface);
      return;
    }
    if (!force && pendingMsgs.has(surface)) return;
    const prev = messageStates.get(surface);
    const fingerprint = getSourceFingerprint(surface);
    if (!fingerprint) {
      clearSurfaceLoading(surface);
      return;
    }
    if (!force && prev && prev.fingerprint === fingerprint && prev.done) {
      clearSurfaceLoading(surface);
      return;
    }

    const blocks = extractPureProseBlocks(surface);
    if (!blocks.length) {
      clearSurfaceLoading(surface);
      return;
    }

    const runId = (surfaceRunIds.get(surface) || 0) + 1;
    surfaceRunIds.set(surface, runId);
    pendingMsgs.add(surface);
    let failed = false;
    let loadingDelayTimer = 0;
    try {
      let userOriginal = null;
      if (role === 'user') {
        const origRes = await sendMessage({ type: 'CP_GET_ORIGINAL', english: fingerprint });
        if (surfaceRunIds.get(surface) !== runId) return;
        if (origRes?.ok && origRes.original) userOriginal = origRes.original;
      }

      const items = blocks.map(block => {
        const { text, tokens } = extractInlineParts(block);
        return { block, text, tokens, needs: userOriginal ? true : CJK.needsOutputTranslation(text) };
      });
      const toTranslate = items.filter(item => item.needs && !userOriginal);

      let translatedList = [];
      if (toTranslate.length) {
        if (force || loadingNodes.has(surface)) {
          setSurfaceLoading(surface, '正在翻译中文…', false);
        } else {
          loadingDelayTimer = setTimeout(() => {
            if (pendingMsgs.has(surface) && surface.isConnected) {
              setSurfaceLoading(surface, '正在翻译中文…', false);
            }
          }, 80);
        }
        const res = await sendMessage({
          type: 'CP_TRANSLATE_BATCH',
          direction: 'en:zh',
          texts: toTranslate.map(item => item.text)
        });
        clearTimeout(loadingDelayTimer);
        if (surfaceRunIds.get(surface) !== runId) return;
        if (!res?.ok || !Array.isArray(res.texts)) {
          failed = true;
          setSurfaceLoading(surface, '翻译失败，点击重试', true, () => void translateSurface(surface, role, true));
          return;
        }
        translatedList = res.texts;
      } else if (!userOriginal) {
        clearSurfaceLoading(surface);
        return;
      }

      if (!surface.isConnected || surfaceRunIds.get(surface) !== runId || (role === 'assistant' && isStreaming(surface))) return;
      clearMessageTranslation(surface);

      const state = {
        mode: globalMode,
        fingerprint: getSourceFingerprint(surface),
        done: true,
        toolbar: null,
        pairs: []
      };
      messageStates.set(surface, state);

      const userSentences = userOriginal ? CJK.splitSentences(userOriginal) : [];
      let cursor = 0;

      items.forEach((item, idx) => {
        let zhText = '';
        if (userOriginal) {
          if (items.length === 1) zhText = userOriginal;
          else if (userSentences.length === items.length) zhText = userSentences[idx];
          else if (idx === 0) zhText = userOriginal;
          else return;
        } else {
          if (!item.needs) return;
          zhText = translatedList[cursor++];
        }
        if (typeof zhText !== 'string' || !zhText.trim()) return;

        const pairId = `cp-${++pairCounter}`;
        const src = item.block;
        const isLeaf = src === surface;
        const prose = document.createElement(src.tagName === 'LI' ? 'span' : 'div');
        prose.setAttribute('data-cp-owned', 'prose');
        prose.setAttribute('data-cp-pair-id', pairId);
        fillProseWithTokens(prose, zhText, item.tokens);

        if (isLeaf) {
          if (globalThis.getComputedStyle) {
            const cs = globalThis.getComputedStyle(surface);
            if (cs.fontSize) surface.style.setProperty('--cp-leaf-fs', cs.fontSize);
            if (cs.lineHeight && cs.lineHeight !== 'normal') surface.style.setProperty('--cp-leaf-lh', cs.lineHeight);
            if (cs.color) surface.style.setProperty('--cp-leaf-color', cs.color);
          }
          surface.setAttribute('data-cp-leaf', '1');
          surface.appendChild(prose);
        } else {
          while (src.nextElementSibling && src.nextElementSibling.getAttribute && src.nextElementSibling.getAttribute('data-cp-owned') === 'prose') {
            src.nextElementSibling.remove();
          }
          src.setAttribute('data-cp-src', '1');
          src.after(prose);
        }
        prosePairs.set(pairId, { pairId, src, prose, isLeaf });
        state.pairs.push({ pairId, src, prose, isLeaf });
      });

      if (!state.pairs.length) {
        clearMessageTranslation(surface);
        return;
      }
      surface.setAttribute('data-cp-role', role);
      surface.setAttribute('data-cp-mode', state.mode);
      const hasPureBadge = role === 'user' && (Boolean(userOriginal) || CJK.verifyPureEnglish(state.fingerprint).ok);
      createMessageToolbar(surface, role, state, hasPureBadge);
      clearRelatedLoadings(surface);
    } finally {
      clearTimeout(loadingDelayTimer);
      pendingMsgs.delete(surface);
      if (!failed) clearSurfaceLoading(surface);
    }
  }

  function scheduleSurface(surface, role) {
    if (!settings.enabled || !settings.outputEnabled) {
      clearSurfaceLoading(surface);
      return;
    }
    if (role === 'assistant' && isStreaming(surface)) {
      setSurfaceLoading(surface, '等待输出完成后翻译…', false);
      clearTimeout(settleTimers.get(surface));
      settleTimers.set(surface, setTimeout(() => {
        settleTimers.delete(surface);
        scheduleSurface(surface, role);
      }, 260));
      return;
    }
    const existing = messageStates.get(surface);
    const fingerprint = getSourceFingerprint(surface);
    if (existing && existing.done && existing.fingerprint === fingerprint) {
      clearSurfaceLoading(surface);
      return;
    }
    clearTimeout(settleTimers.get(surface));
    settleTimers.set(surface, setTimeout(() => {
      settleTimers.delete(surface);
      void translateSurface(surface, role);
    }, 120));
  }

  // ---- Quote preview inside composer & Edit restore banner ----
  async function scanQuotePreviews() {
    if (!settings.enabled || !settings.outputEnabled) return;
    const quotes = Array.from(document.querySelectorAll('[data-chat-input-container="true"] blockquote, form blockquote, [data-testid*="quote" i]'))
      .filter(el => !el.closest('[data-cp-owned]') && !observedQuotes.has(el));
    for (const quote of quotes) {
      const text = (quote.textContent || '').trim();
      if (!text || !CJK.needsOutputTranslation(text)) continue;
      observedQuotes.add(quote);
      const preview = document.createElement('div');
      preview.setAttribute('data-cp-owned', 'quote-preview');
      preview.innerHTML = '<span class="cp-spinner"></span><span>正在翻译引用…</span>';
      quote.after(preview);
      const res = await sendMessage({ type: 'CP_TRANSLATE_BATCH', direction: 'en:zh', texts: [text] });
      if (!quote.isConnected) {
        preview.remove();
        continue;
      }
      if (!res?.ok || !res.texts?.[0]) {
        preview.remove();
        continue;
      }
      preview.textContent = `译文对照：${res.texts[0]}`;
    }
  }

  async function scanEditRestoreBanners() {
    const editors = Array.from(document.querySelectorAll(`:is(${USER_SEL}) textarea, :is(${USER_SEL}) [contenteditable="true"]`))
      .filter(el => !attachedEditRestore.has(el) && !el.closest('[data-cp-owned]'));
    for (const editor of editors) {
      const en = readEditor(editor).trim();
      if (!en || CJK.hasHan(en)) continue;
      attachedEditRestore.add(editor);
      const res = await sendMessage({ type: 'CP_GET_ORIGINAL', english: en });
      if (!res?.ok || !res.original || !editor.isConnected) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-cp-owned', 'edit-restore');
      btn.textContent = '填入原中文修改';
      btn.addEventListener('click', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        writeEditor(editor, res.original);
      });
      editor.before(btn);
    }
  }

  function applyGlobalMode(mode) {
    globalMode = mode;
    document.querySelectorAll('[data-cp-mode]').forEach(surface => {
      surface.setAttribute('data-cp-mode', mode);
      const state = messageStates.get(surface);
      if (state) {
        state.mode = mode;
        if (state.toolbar) updateToolbarState(state.toolbar, mode, Boolean(state.toolbar.querySelector('.cp-badge-pure')));
      }
    });
    if (floatingPill) {
      floatingPill.querySelectorAll('.cp-segmented button').forEach(btn => {
        btn.dataset.active = String(btn.dataset.mode === mode);
      });
    }
    globalThis.ClaudePrismSidebar?.applyMode(mode);
  }

  function ensureFloatingPill() {
    if (!document.body) return;
    if (!floatingPill || !floatingPill.isConnected) {
      floatingPill = document.createElement('div');
      floatingPill.className = 'cp-floating-pill';
      floatingPill.setAttribute('data-cp-owned', 'pill');
      floatingPill.innerHTML = `
        <span class="cp-pill-brand">Prism</span>
        <div class="cp-segmented">
          <button type="button" data-mode="zh">中</button>
          <button type="button" data-mode="en">EN</button>
          <button type="button" data-mode="bilingual">双语</button>
        </div>
        <button type="button" class="cp-pill-gear" title="打开设置">⚙</button>
      `;
      floatingPill.querySelectorAll('.cp-segmented button').forEach(btn => {
        btn.addEventListener('click', () => applyGlobalMode(btn.dataset.mode));
      });
      floatingPill.querySelector('.cp-pill-gear').addEventListener('click', () => {
        void sendMessage({ type: 'CP_OPEN_OPTIONS' });
      });
      document.body.appendChild(floatingPill);
    }
    floatingPill.hidden = !settings.enabled || !settings.showFloatingPill;
    floatingPill.querySelectorAll('.cp-segmented button').forEach(btn => {
      btn.dataset.active = String(btn.dataset.mode === globalMode);
    });
    const gear = floatingPill.querySelector('.cp-pill-gear');
    gear.title = `当前引擎：${PROVIDER_LABELS[settings.activeProvider] || settings.activeProvider}（点击打开设置）`;
  }

  function scanPage() {
    if (!document.body) return;
    ensureFloatingPill();
    if (!settings.enabled) return;

    const collectSurfaces = (selector, isAssistant) => {
      const all = Array.from(document.querySelectorAll(selector)).filter(el => {
        if (el.closest('[data-cp-owned], [data-chat-input-container="true"], form, fieldset, [data-testid*="tool"]')) return false;
        if (el.closest(SIDEBAR_SEL)) return false;
        if (isAssistant && el.closest(USER_SEL)) return false;
        return true;
      });
      if (isAssistant) {
        const refined = all.map(el => {
          const inner = el.querySelector('.standard-markdown, .progressive-markdown, .font-claude-response');
          return inner && !inner.closest('[data-cp-owned]') ? inner : el;
        });
        const unique = [...new Set(refined)];
        return unique.filter(el => !unique.some(parent => parent !== el && parent.contains(el)));
      }
      return all.filter(el => !all.some(parent => parent !== el && parent.contains(el)));
    };

    if (settings.outputEnabled) {
      collectSurfaces(USER_SEL, false).forEach(surface => scheduleSurface(surface, 'user'));
      collectAssistantSurfaces().forEach(surface => scheduleSurface(surface, 'assistant'));
      void scanQuotePreviews();
    }
    sweepOrphanLoadings();
    void scanEditRestoreBanners();

    globalThis.ClaudePrismSidebar?.scan(
      settings.sidebarEnabled && settings.outputEnabled,
      globalMode,
      async texts => {
        const res = await sendMessage({ type: 'CP_TRANSLATE_BATCH', direction: 'en:zh', texts });
        return res?.ok && Array.isArray(res.texts) ? res.texts : [];
      }
    );
  }

  function applySettings(raw) {
    if (!raw || typeof raw !== 'object') return;
    const prevMode = settings.defaultViewMode;
    Object.assign(settings, raw);
    syncFirewallFlag();
    if (prevMode !== settings.defaultViewMode) applyGlobalMode(settings.defaultViewMode);
    ensureFloatingPill();
    if (!settings.enabled || !settings.outputEnabled) {
      document.querySelectorAll('[data-cp-mode]').forEach(surface => clearMessageTranslation(surface));
      globalThis.ClaudePrismSidebar?.restoreAll();
    }
  }

  function boot() {
    if (globalThis.chrome?.storage?.local) {
      chrome.storage.local.get(SETTINGS_KEY, stored => {
        if (stored?.[SETTINGS_KEY]) {
          applySettings(stored[SETTINGS_KEY]);
          globalMode = settings.defaultViewMode;
        }
        scanPage();
      });
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes[SETTINGS_KEY]) {
          applySettings(changes[SETTINGS_KEY].newValue);
          scanPage();
        }
      });
    }
    const observer = new MutationObserver(mutations => {
      if (mutations.every(isOnlyOwnedMutation)) return;
      clearTimeout(scanTimer);
      scanTimer = setTimeout(scanPage, 160);
    });
    if (document.documentElement) {
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['data-is-streaming', 'aria-busy']
      });
    }
    setInterval(scanPage, 1500);
    scanPage();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  globalThis.__claudePrismDebug = {
    scanPage,
    applyGlobalMode,
    remapSelectionToEnglish,
    translateSurface,
    translateAndDispatch,
    shouldInterceptSend,
    readEditor,
    writeEditor,
    getGlobalMode: () => globalMode
  };
})();
