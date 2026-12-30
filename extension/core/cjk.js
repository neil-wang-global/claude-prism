(() => {
  'use strict';

  const HAN_RE = /[\p{Script=Han}\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/u;
  const HAN_GLOBAL_RE = /[\p{Script=Han}\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/gu;
  const STRICT_CJK_PUNCT_RE = /[\u3000-\u303F\uFE10-\uFE1F\uFE30-\uFE4F\uFF01-\uFF60\uFFE0-\uFFE6]/u;
  const STRICT_CJK_PUNCT_GLOBAL_RE = /[\u3000-\u303F\uFE10-\uFE1F\uFE30-\uFE4F\uFF01-\uFF60\uFFE0-\uFFE6]/gu;
  const TYPO_CJK_PUNCT_RE = /(?:——|……|[“”‘’·])/;
  const PLACEHOLDER_PREFIX = '⟦CP';
  const PLACEHOLDER_SUFFIX = '⟧';
  const PLACEHOLDER_RE = /⟦\s*CP(\d+)\s*⟧/g;
  const PROTECTED_TOKEN_RE = /(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`|https?:\/\/[^\s<>)\]\u3000-\u303F\uFE10-\uFE1F\uFE30-\uFE4F\uFF01-\uFF60\uFFE0-\uFFE6“”‘’—…]+|\$\$[\s\S]*?\$\$|\$(?!\d[\d,]*(?:\.\d+)?(?:\s+[A-Za-z]{2,}|[),.;:]|$))[^$\n]+\$(?!\d))/g;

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
    '『': '"',
    '』': '"',
    '“': '"',
    '”': '"',
    '‘': "'",
    '’': "'",
    '〜': '~',
    '～': '~',
    '·': '-',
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
    '．': '.'
  };

  function hasHan(text) {
    return HAN_RE.test(String(text || ''));
  }

  function hasCjkPunct(text) {
    return STRICT_CJK_PUNCT_RE.test(String(text || ''));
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

  function normalizePlainSegment(segment) {
    let out = segment
      .replace(/——/g, ' -- ')
      .replace(/—/g, ' - ')
      .replace(/……/g, '...')
      .replace(/…/g, '...')
      .replace(/．(?=\d)/g, '.');

    out = out.replace(/[\u3000-\u303F\uFE10-\uFE1F\uFE30-\uFE4F\uFF01-\uFF60\uFFE0-\uFFE6“”‘’～〜·￥—…]/g, ch => {
      if (Object.prototype.hasOwnProperty.call(FULLWIDTH_PUNCT_MAP, ch)) {
        return FULLWIDTH_PUNCT_MAP[ch];
      }
      const code = ch.charCodeAt(0);
      if (code >= 0xFF01 && code <= 0xFF5E) {
        return String.fromCharCode(code - 0xFEE0);
      }
      if (code === 0x3000) return ' ';
      return '';
    });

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
        return part.replace(/[\u3000-\u303F\uFE10-\uFE1F\uFE30-\uFE4F\uFF01-\uFF60\uFFE0-\uFFE6“”‘’]/g, ch => {
          if (ch === '\u3000') return ' ';
          if (ch === '，' || ch === '、') return ',';
          if (ch === '。' || ch === '．') return '.';
          if (ch === '！') return '!';
          if (ch === '？') return '?';
          if (ch === '；') return ';';
          if (ch === '：') return ':';
          if (ch === '（') return '(';
          if (ch === '）') return ')';
          if (ch === '【' || ch === '［') return '[';
          if (ch === '】' || ch === '］') return ']';
          if (ch === '“' || ch === '”' || ch === '「' || ch === '」' || ch === '『' || ch === '』' || ch === '《' || ch === '》') return '"';
          if (ch === '‘' || ch === '’') return "'";
          const code = ch.charCodeAt(0);
          return code >= 0xFF01 && code <= 0xFF5E ? String.fromCharCode(code - 0xFEE0) : '';
        });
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
    const matches = [
      ...(input.match(HAN_GLOBAL_RE) || []),
      ...(input.match(STRICT_CJK_PUNCT_GLOBAL_RE) || [])
    ];
    for (const ch of matches) {
      if (!offenders.includes(ch)) offenders.push(ch);
      if (offenders.length >= 5) break;
    }
    return { ok: offenders.length === 0, offenders };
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
    PLACEHOLDER_PREFIX,
    PLACEHOLDER_SUFFIX,
    PLACEHOLDER_RE,
    PROTECTED_TOKEN_RE,
    hasHan,
    hasCjkPunct,
    needsInputTranslation,
    needsOutputTranslation,
    protectForTranslation,
    restorePlaceholders,
    sanitizeEnglishOutput,
    verifyPureEnglish,
    splitSentences
  };

  globalThis.ClaudePrismCJK = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})();
