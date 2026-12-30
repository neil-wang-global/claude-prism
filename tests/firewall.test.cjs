const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const CJK = require('../extension/core/cjk.js');

const ROOT = path.resolve(__dirname, '..');

function loadFirewallWindow(onOrigFetch, onOrigXhrSend) {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://claude.ai/chat/abc-123',
    runScripts: 'dangerously'
  });
  const { window } = dom;
  window.fetch = async (input, init) => {
    onOrigFetch(input, init);
    return { ok: true, status: 200 };
  };
  window.XMLHttpRequest.prototype.open = function () {};
  window.XMLHttpRequest.prototype.send = function (body) {
    if (onOrigXhrSend) onOrigXhrSend(body);
  };
  window.eval(fs.readFileSync(path.join(ROOT, 'extension/core/firewall.js'), 'utf8'));
  return window;
}

test('firewall intercepts fetch, uses emergency translation, and guarantees zero Han or 「」 【】', async () => {
  const captured = [];
  const window = loadFirewallWindow((_url, init) => captured.push(init.body));

  window.addEventListener('message', event => {
    if (event.data?.__cpBridge === 'CP_EMERGENCY_REQ') {
      window.postMessage({
        __cpBridge: 'CP_EMERGENCY_RES',
        reqId: event.data.reqId,
        texts: event.data.texts.map(() => 'Emergency translated text 「still」 【dirty】！')
      }, 'https://claude.ai');
    }
  });

  await window.fetch('/api/organizations/1/chat_conversations/2/completion', {
    method: 'POST',
    body: JSON.stringify({
      prompt: '万一漏发中文「测试」【重要】！',
      attachments: [{ extracted_content: '引用「中文」' }]
    })
  });

  assert.equal(captured.length, 1);
  assert.equal(CJK.verifyPureEnglish(captured[0]).ok, true, `leaked forbidden chars: ${captured[0]}`);
  const parsed = JSON.parse(captured[0]);
  assert.ok(parsed.prompt.includes('Emergency translated text'));
  assert.ok(!parsed.prompt.includes('「'));
  assert.ok(!parsed.prompt.includes('【'));
});

test('firewall strips Chinese and 「」 【】 synchronously when emergency bridge fails or times out', () => {
  let xhrSent = '';
  const window = loadFirewallWindow(() => {}, body => { xhrSent = body; });

  const xhr = new window.XMLHttpRequest();
  xhr.open('POST', '/api/organizations/1/chat_conversations/2/completion');
  xhr.send(JSON.stringify({ prompt: '极端故障直发「测试」【严重】！' }));

  assert.ok(xhrSent);
  assert.equal(CJK.verifyPureEnglish(xhrSent).ok, true, `leaked in XHR: ${xhrSent}`);
  const parsed = JSON.parse(xhrSent);
  assert.equal(parsed.prompt, CJK.FALLBACK_EMPTY_EN);
});

test('firewall skips GET requests and telemetry endpoints', async () => {
  const captured = [];
  const window = loadFirewallWindow((url, init) => captured.push({ url, body: init?.body }));

  await window.fetch('/api/event_logging/batch', {
    method: 'POST',
    body: JSON.stringify({ event: '测试遥测「无妨」' })
  });
  await window.fetch('/api/organizations/1/chat', { method: 'GET' });

  assert.equal(captured.length, 2);
  assert.ok(captured[0].body.includes('测试遥测'));
});

test('manifest content_scripts do not duplicate any JS file across worlds', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'extension/manifest.json'), 'utf8'));
  const seen = new Set();
  for (const entry of manifest.content_scripts) {
    for (const file of entry.js || []) {
      assert.equal(seen.has(file), false, `duplicate JS file across content_scripts: ${file}`);
      seen.add(file);
    }
  }
});
