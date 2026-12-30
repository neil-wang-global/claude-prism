const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');

function loadExtensionDom(html, mockHandler) {
  const dom = new JSDOM(html, {
    url: 'https://claude.ai/project/abc-123',
    runScripts: 'dangerously',
    pretendToBeVisual: true
  });
  const { window } = dom;
  const storageData = {
    cpSettings: {
      enabled: true,
      inputEnabled: true,
      outputEnabled: true,
      sidebarEnabled: true,
      autoSend: true,
      defaultViewMode: 'zh',
      showFloatingPill: true,
      activeProvider: 'deepseek'
    }
  };
  const listeners = [];

  window.HTMLElement.prototype.getClientRects = function () {
    return this.hidden ? [] : [{ width: 100, height: 20 }];
  };

  window.chrome = {
    storage: {
      local: {
        get(key, cb) {
          const result = typeof key === 'string' ? { [key]: storageData[key] } : { ...storageData };
          if (cb) setTimeout(() => cb(result), 0);
          return Promise.resolve(result);
        },
        set(patch, cb) {
          const changes = {};
          for (const [k, v] of Object.entries(patch)) {
            changes[k] = { oldValue: storageData[k], newValue: v };
            storageData[k] = v;
          }
          if (cb) cb();
          listeners.forEach(fn => fn(changes, 'local'));
          return Promise.resolve();
        }
      },
      onChanged: {
        addListener(fn) {
          listeners.push(fn);
        }
      }
    },
    runtime: {
      lastError: null,
      sendMessage(msg, cb) {
        Promise.resolve(mockHandler(msg)).then(res => cb(res));
      }
    }
  };

  for (const rel of ['extension/core/cjk.js', 'extension/sidebar.js', 'extension/content.js']) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    window.eval(code);
  }

  return { dom, window, document: window.document, storageData };
}

test('translates Chinese + punctuation on non-chat route and sends pure English', async () => {
  const sent = [];
  const { window, document } = loadExtensionDom(`
    <body>
      <form data-chat-input-container="true">
        <div class="ProseMirror" contenteditable="true" data-testid="chat-input">请帮我优化这段代码，谢谢！</div>
        <button type="button" data-testid="send-button" aria-label="Send message">Send</button>
      </form>
    </body>
  `, msg => {
    if (msg.type === 'CP_TRANSLATE_INPUT') {
      return { ok: true, text: 'Please help me optimize this code, thank you!', elapsedMs: 120, pureEnglish: true };
    }
    if (msg.type === 'CP_REMEMBER_ORIGINAL') return { ok: true };
    return { ok: true, texts: [] };
  });

  const editor = document.querySelector('[data-testid="chat-input"]');
  const sendBtn = document.querySelector('[data-testid="send-button"]');
  sendBtn.addEventListener('click', () => sent.push(editor.textContent));

  const enterEvent = new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  editor.dispatchEvent(enterEvent);
  await new Promise(r => setTimeout(r, 80));

  assert.equal(enterEvent.defaultPrevented, true);
  assert.deepEqual(sent, ['Please help me optimize this code, thank you!']);
});

test('blocks sending when translated output still contains Han characters', async () => {
  const sent = [];
  const { window, document } = loadExtensionDom(`
    <body>
      <form data-chat-input-container="true">
        <div class="ProseMirror" contenteditable="true" data-testid="chat-input">测试拦截门禁。</div>
        <button type="button" data-testid="send-button" aria-label="Send message">Send</button>
      </form>
    </body>
  `, msg => {
    if (msg.type === 'CP_TRANSLATE_INPUT') {
      return { ok: true, text: 'Test block gate 测试残留', elapsedMs: 90, pureEnglish: false };
    }
    return { ok: true };
  });

  const editor = document.querySelector('[data-testid="chat-input"]');
  const sendBtn = document.querySelector('[data-testid="send-button"]');
  sendBtn.addEventListener('click', () => sent.push(editor.textContent));

  editor.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 80));

  assert.equal(sent.length, 0);
  assert.equal(editor.textContent, '测试拦截门禁。');
  assert.match(document.querySelector('.cp-toast').textContent, /阻断/);
});

test('renders [中|EN|双语] toolbar, preserves code copy & artifact buttons, and remaps Reply selection to pure English', async () => {
  let copyClicked = false;
  let artifactClicked = false;
  let replySelection = '';

  const { window, document } = loadExtensionDom(`
    <body>
      <div data-testid="assistant-message">
        <p id="p1">First English sentence. Second English sentence.</p>
        <div class="code-wrap"><pre><code>const x = 1;</code></pre><button id="copy-code" type="button">Copy code</button></div>
        <button id="open-artifact" type="button" data-testid="artifact-card">Open Artifact</button>
      </div>
      <button id="reply-btn" type="button" aria-label="Reply to selection">Reply</button>
    </body>
  `, msg => {
    if (msg.type === 'CP_TRANSLATE_BATCH') {
      return { ok: true, texts: ['第一句中文。第二句中文。'] };
    }
    return { ok: true };
  });

  document.getElementById('copy-code').addEventListener('click', () => { copyClicked = true; });
  document.getElementById('open-artifact').addEventListener('click', () => { artifactClicked = true; });
  document.getElementById('reply-btn').addEventListener('click', () => {
    replySelection = window.getSelection().toString();
  });

  const msgEl = document.querySelector('[data-testid="assistant-message"]');
  await window.__claudePrismDebug.translateSurface(msgEl, 'assistant', true);

  assert.equal(msgEl.getAttribute('data-cp-mode'), 'zh');
  const toolbar = msgEl.querySelector('.cp-msg-toolbar');
  assert.ok(toolbar);
  assert.equal(toolbar.querySelectorAll('.cp-segmented button').length, 3);

  // Code copy & artifact remain in place and clickable
  document.getElementById('copy-code').click();
  document.getElementById('open-artifact').click();
  assert.equal(copyClicked, true);
  assert.equal(artifactClicked, true);

  // Switch between EN and bilingual
  toolbar.querySelector('[data-mode="en"]').click();
  assert.equal(msgEl.getAttribute('data-cp-mode'), 'en');
  toolbar.querySelector('[data-mode="bilingual"]').click();
  assert.equal(msgEl.getAttribute('data-cp-mode'), 'bilingual');
  toolbar.querySelector('[data-mode="zh"]').click();
  assert.equal(msgEl.getAttribute('data-cp-mode'), 'zh');

  // Select Chinese sentence inside prose and click Reply -> selection must be pure English
  const prose = msgEl.querySelector('[data-cp-owned="prose"]');
  const range = document.createRange();
  range.setStart(prose.firstChild, 0);
  range.setEnd(prose.firstChild, 6); // "第一句中文。"
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);

  const replyBtn = document.getElementById('reply-btn');
  replyBtn.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
  replyBtn.click();

  assert.equal(replySelection, 'First English sentence.');
});

test('inline edit message offers Chinese restore button and gates Save & submit', async () => {
  let savedText = '';
  const { window, document } = loadExtensionDom(`
    <body>
      <div data-testid="user-message">
        <textarea id="edit-box">Original English prompt.</textarea>
        <button id="save-edit" type="button">Save &amp; submit</button>
      </div>
    </body>
  `, msg => {
    if (msg.type === 'CP_GET_ORIGINAL') return { ok: true, original: '原始中文提问。' };
    if (msg.type === 'CP_TRANSLATE_INPUT') return { ok: true, text: 'Updated English prompt!', elapsedMs: 60 };
    if (msg.type === 'CP_REMEMBER_ORIGINAL') return { ok: true };
    return { ok: true };
  });

  window.__claudePrismDebug.scanPage();
  await new Promise(r => setTimeout(r, 40));

  const restoreBtn = document.querySelector('[data-cp-owned="edit-restore"]');
  assert.ok(restoreBtn);
  restoreBtn.click();
  const editBox = document.getElementById('edit-box');
  assert.equal(editBox.value, '原始中文提问。');

  const saveBtn = document.getElementById('save-edit');
  saveBtn.addEventListener('click', () => { savedText = editBox.value; });
  editBox.value = '修改后的中文问题！';
  saveBtn.click();
  await new Promise(r => setTimeout(r, 80));

  assert.equal(savedText, 'Updated English prompt!');
});
