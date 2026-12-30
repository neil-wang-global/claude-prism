const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../extension/core/providers.js');

test('masks API keys safely without revealing middle secret', () => {
  assert.equal(P.maskApiKey(''), '');
  assert.equal(P.maskApiKey('sk-1234567890abcdef'), 'sk-12••••cdef');
  assert.equal(P.maskApiKey('short'), 'sh••••');
});

test('preserves independent provider configs across mergeSettings', () => {
  const merged = P.mergeSettings({
    activeProvider: 'openai',
    providerConfigs: {
      deepseek: { apiKey: 'ds-key-demo-1111', model: 'deepseek-chat' },
      openai: { apiKey: 'oa-key-demo-2222', model: 'gpt-4.1-mini' },
      gemini: { apiKey: 'gm-key-demo-3333', model: 'gemini-2.5-flash' }
    }
  });
  assert.equal(merged.activeProvider, 'openai');
  assert.equal(merged.providerConfigs.deepseek.apiKey, 'ds-key-demo-1111');
  assert.equal(merged.providerConfigs.openai.apiKey, 'oa-key-demo-2222');
  assert.equal(merged.providerConfigs.gemini.apiKey, 'gm-key-demo-3333');
  assert.equal(merged.providerConfigs.siliconflow.baseUrl, 'https://api.siliconflow.cn/v1');
});

test('strips <think> blocks and markdown fences in parseBatchResponse', () => {
  const raw = '<think>reasoning here</think>\n```json\n{"translations":["你好","世界"]}\n```';
  assert.deepEqual(P.parseBatchResponse(raw, 2), ['你好', '世界']);
  assert.deepEqual(P.parseBatchResponse('["one","two"]', 2), ['one', 'two']);
  assert.equal(P.parseBatchResponse('["only-one"]', 2), null);
});

test('supports OpenAI-compatible single fast path and JSON fallback retry', async () => {
  const calls = [];
  const mockFetch = async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push({ url, body });
    if (body.response_format) {
      return { ok: false, status: 400, json: async () => ({}) };
    }
    const content = body.messages.length === 2 && !options.body.includes('texts array')
      ? 'Hello, please check config.json.'
      : '{"translations":["你好","再见"]}';
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) };
  };

  const config = {
    id: 'deepseek',
    name: 'DeepSeek',
    kind: 'openai',
    requiresKey: true,
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    apiKey: 'dummy-test-key'
  };

  const fast = await P.translateWithProvider(['你好，请检查 config.json。'], 'zh:en', config, { fetchImpl: mockFetch });
  assert.deepEqual(fast, ['Hello, please check config.json.']);
  assert.equal(calls[0].body.response_format, undefined);

  const batch = await P.translateWithProvider(['Hello', 'Bye'], 'en:zh', config, { fetchImpl: mockFetch });
  assert.deepEqual(batch, ['你好', '再见']);
  assert.equal(calls.length, 3);
});

test('supports Gemini native generateContent adapter with thinkingConfig fallback', async () => {
  let attempt = 0;
  const mockFetch = async (url, options) => {
    attempt++;
    assert.ok(url.includes('/models/gemini-2.5-flash:generateContent?key='));
    const body = JSON.parse(options.body);
    if (body.generationConfig.thinkingConfig) {
      return { ok: false, status: 400, json: async () => ({}) };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ candidates: [{ content: { parts: [{ text: 'Check the config file.' }] } }] })
    };
  };
  const config = {
    id: 'gemini',
    name: 'Google Gemini',
    kind: 'gemini',
    requiresKey: true,
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.5-flash',
    apiKey: 'dummy-gemini-key'
  };
  const res = await P.translateWithProvider(['检查配置文件。'], 'zh:en', config, { fetchImpl: mockFetch });
  assert.deepEqual(res, ['Check the config file.']);
  assert.equal(attempt, 2);
});

test('supports Google GTX free endpoint', async () => {
  const mockFetch = async url => {
    assert.ok(url.includes('translate.googleapis.com/translate_a/single'));
    return {
      ok: true,
      status: 200,
      json: async () => [[['Hello ', '你好'], ['world.', '世界。']]]
    };
  };
  const config = P.resolveProviderConfig(P.cloneDefaults(), 'google');
  const res = await P.translateWithProvider(['你好世界。'], 'zh:en', config, { fetchImpl: mockFetch });
  assert.deepEqual(res, ['Hello world.']);
});
