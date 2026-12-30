const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');

function loadSettingsUi(initialSettings) {
  const html = fs.readFileSync(path.join(ROOT, 'extension/ui/popup.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'chrome-extension://test/ui/popup.html', runScripts: 'dangerously' });
  const { window } = dom;
  let stored = JSON.parse(JSON.stringify(initialSettings));

  window.chrome = {
    permissions: {
      request(_opts, cb) {
        cb(true);
      }
    },
    runtime: {
      lastError: null,
      openOptionsPage() {},
      sendMessage(msg, cb) {
        if (msg.type === 'CP_GET_STATE') {
          cb({ ok: true, settings: stored, stats: { segments: 3, originals: 1, total: 4 } });
        } else if (msg.type === 'CP_SAVE_SETTINGS') {
          stored = {
            ...stored,
            ...msg.patch,
            providerConfigs: {
              ...stored.providerConfigs,
              ...(msg.patch.providerConfigs || {})
            }
          };
          cb({ ok: true, settings: stored });
        } else if (msg.type === 'CP_PROBE_PROVIDER') {
          cb({
            ok: true,
            elapsedMs: 142,
            model: msg.providerConfig?.model || 'gtx',
            text: 'Hello, please check `config.json` (items 1, 2)!'
          });
        } else {
          cb({ ok: true });
        }
      }
    }
  };

  for (const rel of ['extension/core/providers.js', 'extension/ui/settings.js']) {
    window.eval(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  }

  return { window, document: window.document, getStored: () => stored };
}

test('re-hydrates saved API keys, toggles plaintext visibility, preserves keys across providers, and probes', async () => {
  const P = require('../extension/core/providers.js');
  const initial = P.mergeSettings({
    activeProvider: 'deepseek',
    providerConfigs: {
      deepseek: { apiKey: 'demo-ds-1234567890', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
      gemini: { apiKey: 'demo-gm-0987654321', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash' }
    }
  });

  const { document, window, getStored } = loadSettingsUi(initial);
  await new Promise(r => setTimeout(r, 30));

  const keyInput = document.getElementById('apiKeyInput');
  const badge = document.getElementById('keyStatusBadge');
  const toggleBtn = document.getElementById('toggleKeyBtn');
  const select = document.getElementById('providerSelect');

  assert.equal(keyInput.value, 'demo-ds-1234567890');
  assert.equal(keyInput.type, 'password');
  assert.match(badge.textContent, /已保存/);

  toggleBtn.click();
  assert.equal(keyInput.type, 'text');
  toggleBtn.click();
  assert.equal(keyInput.type, 'password');

  select.value = 'gemini';
  select.dispatchEvent(new window.Event('change'));
  assert.equal(keyInput.value, 'demo-gm-0987654321');
  assert.equal(getStored().providerConfigs.deepseek.apiKey, 'demo-ds-1234567890');

  document.getElementById('saveProbeBtn').click();
  await new Promise(r => setTimeout(r, 40));

  const statusBox = document.getElementById('probeStatus');
  assert.equal(statusBox.dataset.kind, 'ok');
  assert.match(statusBox.textContent, /142ms/);
  assert.match(statusBox.textContent, /零中文\/标点门禁通过/);
});
