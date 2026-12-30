const test = require('node:test');
const assert = require('node:assert/strict');
const CJK = require('../extension/core/cjk.js');

test('detects Han characters and CJK punctuation accurately', () => {
  assert.equal(CJK.hasHan('hello world'), false);
  assert.equal(CJK.hasHan('你好'), true);
  assert.equal(CJK.hasCjkPunct('hello, world!'), false);
  assert.equal(CJK.hasCjkPunct('`foo`、`bar`？'), true);
  assert.equal(CJK.needsInputTranslation('`foo`、`bar`？'), true);
  assert.equal(CJK.needsInputTranslation('git status'), false);
  assert.equal(CJK.needsInputTranslation('hello——world'), true);
  assert.equal(CJK.needsInputTranslation('wait……'), true);
});

test('protects pure ASCII code/URL/math but keeps Chinese code inline for translation', () => {
  const mixed = '请检查 `config.json`（第 1、2 项），再运行 `git commit -m "修复登录，优化性能。"` 和 https://example.com/a?b=1。';
  const result = CJK.protectForTranslation(mixed, 'zh:en', ['Claude Prism']);
  assert.ok(result.tokens.includes('`config.json`'));
  assert.ok(result.tokens.includes('https://example.com/a?b=1'));
  assert.ok(!result.tokens.some(t => t.includes('修复登录')));
  assert.equal(result.hasTranslatableText, true);
  assert.ok(result.template.includes('修复登录，优化性能。'));
  const restored = CJK.restorePlaceholders(
    'Please check ⟦ CP0 ⟧ (items 1, 2), then run `git commit -m "fix login, optimize performance."` and ⟦CP1⟧.',
    result.tokens
  );
  assert.ok(restored.includes('`config.json`'));
  assert.ok(restored.includes('https://example.com/a?b=1'));
});

test('protects glossary terms and handles punctuation-only input', () => {
  const protectedRes = CJK.protectForTranslation('在 无锡格物 平台检查 `a`、`b`！', 'zh:en', ['Claude Prism']);
  assert.equal(protectedRes.hasTranslatableText, true);

  const punctOnly = CJK.protectForTranslation('`foo`、`bar`（测试无汉字）：？', 'zh:en');
  assert.equal(punctOnly.hasTranslatableText, true);

  const asciiWithPunct = CJK.protectForTranslation('`foo`、`bar`！', 'zh:en');
  assert.equal(asciiWithPunct.hasTranslatableText, false);
  const cleaned = CJK.sanitizeEnglishOutput(CJK.restorePlaceholders(asciiWithPunct.template, asciiWithPunct.tokens));
  assert.equal(cleaned, '`foo`, `bar`!');
  assert.deepEqual(CJK.verifyPureEnglish(cleaned), { ok: true, offenders: [] });
});

test('sanitizes fullwidth and Chinese punctuation deterministically', () => {
  const dirty = 'Hello，world！Please check（item 1、2）：【ok】《guide》“quoted”‘single’——fast……version３．１４￥100。';
  const cleaned = CJK.sanitizeEnglishOutput(dirty);
  assert.equal(CJK.verifyPureEnglish(cleaned).ok, true, `unexpected offenders: ${JSON.stringify(CJK.verifyPureEnglish(cleaned))}`);
  assert.ok(cleaned.includes('Hello, world!'));
  assert.ok(cleaned.includes('(item 1, 2):'));
  assert.ok(cleaned.includes('[ok]'));
  assert.ok(cleaned.includes('"guide"'));
  assert.ok(cleaned.includes('"quoted"'));
  assert.ok(cleaned.includes("'single'"));
  assert.ok(cleaned.includes('3.14'));
  assert.ok(cleaned.includes('CNY 100.'));
  assert.ok(!cleaned.includes('。'));
  assert.ok(!cleaned.includes('，'));
});

test('verifyPureEnglish blocks both Han characters and CJK punctuation', () => {
  assert.equal(CJK.verifyPureEnglish('All clear! Use `npm test`.').ok, true);
  assert.equal(CJK.verifyPureEnglish('All clear。').ok, false);
  assert.ok(CJK.verifyPureEnglish('All clear。').offenders.includes('。'));
  assert.equal(CJK.verifyPureEnglish('Check this 测试').ok, false);
  assert.equal(CJK.verifyPureEnglish('Check （this）').ok, false);
  assert.equal(CJK.verifyPureEnglish('Check　space').ok, false);
});

test('needsOutputTranslation skips pure Chinese and pure code', () => {
  assert.equal(CJK.needsOutputTranslation('这是一段纯中文回复。'), false);
  assert.equal(CJK.needsOutputTranslation('`const x = 1;`'), false);
  assert.equal(CJK.needsOutputTranslation('This is an English reply with `code`.'), true);
});

test('splitSentences breaks both Chinese and English sentences cleanly', () => {
  assert.deepEqual(
    CJK.splitSentences('First sentence. Second sentence! Third?'),
    ['First sentence.', 'Second sentence!', 'Third?']
  );
  assert.deepEqual(
    CJK.splitSentences('第一句。第二句！第三句？'),
    ['第一句。', '第二句！', '第三句？']
  );
});

test('blocks and converts Chinese brackets including 「」 【】 『』 《》 ﹁﹂ ｢｣ and strips residual Han in forcePureAsciiEnglish', () => {
  const brackets = ['「', '」', '【', '】', '『', '』', '《', '》', '﹁', '﹂', '｢', '｣', '“', '”', '——', '……'];
  for (const ch of brackets) {
    assert.equal(CJK.verifyPureEnglish(`Test ${ch}ok${ch}`).ok, false, `must block ${ch}`);
    assert.equal(CJK.hasForbiddenOutbound(`Test ${ch}ok${ch}`), true, `must flag ${ch}`);
  }
  const normalized = CJK.sanitizeEnglishOutput('Check 「alpha」 and 【beta】 and 『gamma』 and ｢delta｣——done……');
  assert.equal(CJK.verifyPureEnglish(normalized).ok, true);
  assert.ok(normalized.includes('"alpha"'));
  assert.ok(normalized.includes('[beta]'));
  assert.ok(normalized.includes("'gamma'"));
  assert.ok(normalized.includes('"delta"'));

  const mixedForced = CJK.forcePureAsciiEnglish('Please check 「测试」 【item1】！');
  assert.equal(CJK.verifyPureEnglish(mixedForced).ok, true);
  assert.ok(mixedForced.includes('Please check'));
  assert.ok(mixedForced.includes('[item1]!'));

  const onlyChineseForced = CJK.forcePureAsciiEnglish('纯中文「没有任何英文」【！】');
  assert.equal(CJK.verifyPureEnglish(onlyChineseForced).ok, true);
  assert.equal(onlyChineseForced, CJK.FALLBACK_EMPTY_EN);
});
