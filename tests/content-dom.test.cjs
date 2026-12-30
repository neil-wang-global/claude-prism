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

  const code = fs.readFileSync(path.join(ROOT, 'extension/content.js'), 'utf8');
  window.eval(code);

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

test('places user toolbar neatly outside rounded bubble and supports mode switching', async () => {
  const { window, document } = loadExtensionDom(`
    <body>
      <div class="bubble-row">
        <div class="grey-bubble" style="background-color: rgb(240, 238, 230); border-radius: 16px;">
          <div data-testid="user-message">Hahahaha, hello!</div>
        </div>
      </div>
    </body>
  `, msg => {
    if (msg.type === 'CP_GET_ORIGINAL') return { ok: true, original: '哈哈哈哈，你好！' };
    return { ok: true, texts: [] };
  });

  const userEl = document.querySelector('[data-testid="user-message"]');
  const bubble = document.querySelector('.grey-bubble');
  await window.__claudePrismDebug.translateSurface(userEl, 'user', true);

  assert.equal(userEl.getAttribute('data-cp-leaf'), '1');
  assert.equal(userEl.getAttribute('data-cp-role'), 'user');
  assert.equal(userEl.getAttribute('data-cp-mode'), 'zh');
  assert.equal(userEl.querySelector('[data-cp-owned="toolbar"]'), null);
  const toolbar = bubble.nextElementSibling;
  assert.ok(toolbar && toolbar.getAttribute('data-cp-owned') === 'toolbar');
  assert.equal(toolbar.getAttribute('data-cp-toolbar-role'), 'user');
  assert.equal(toolbar.querySelector('.cp-badge-pure').textContent, '✓ 纯英文');
  const prose = userEl.querySelector(':scope > [data-cp-owned="prose"]');
  assert.ok(prose);
  assert.equal(prose.textContent, '哈哈哈哈，你好！');

  toolbar.querySelector('[data-mode="bilingual"]').click();
  assert.equal(userEl.getAttribute('data-cp-mode'), 'bilingual');
  toolbar.querySelector('[data-mode="en"]').click();
  assert.equal(userEl.getAttribute('data-cp-mode'), 'en');
});

test('shows in-place spinner during message and composer translation and removes it on completion', async () => {
  let resolveBatch;
  let resolveInput;
  const { window, document } = loadExtensionDom(`
    <body>
      <div class="font-claude-response"><p>Hello, Neil! What are you up to today?</p></div>
      <form data-chat-input-container="true">
        <div class="ProseMirror" contenteditable="true" data-testid="chat-input">帮我看看这个问题！</div>
        <button type="button" data-testid="send-button" aria-label="Send message">Send</button>
      </form>
    </body>
  `, msg => {
    if (msg.type === 'CP_TRANSLATE_BATCH') {
      return new Promise(res => { resolveBatch = () => res({ ok: true, texts: ['你好，Neil！你今天在忙什么？'] }); });
    }
    if (msg.type === 'CP_TRANSLATE_INPUT') {
      return new Promise(res => { resolveInput = () => res({ ok: true, text: 'Help me check this issue!', elapsedMs: 55 }); });
    }
    return { ok: true };
  });

  const msgEl = document.querySelector('.font-claude-response');
  const msgPromise = window.__claudePrismDebug.translateSurface(msgEl, 'assistant', true);
  await new Promise(r => setTimeout(r, 10));
  assert.ok(document.querySelector('.cp-msg-loading .cp-spinner'));
  resolveBatch();
  await msgPromise;
  assert.equal(document.querySelector('.cp-msg-loading'), null);
  assert.equal(msgEl.querySelector('[data-cp-owned="prose"]').textContent, '你好，Neil！你今天在忙什么？');

  const editor = document.querySelector('[data-testid="chat-input"]');
  const sendPromise = window.__claudePrismDebug.translateAndDispatch(editor, null);
  await new Promise(r => setTimeout(r, 10));
  assert.ok(document.querySelector('.cp-composer-loading .cp-spinner'));
  resolveInput();
  await sendPromise;
  assert.equal(document.querySelector('.cp-composer-loading'), null);
});

test('does not re-translate or flash loading spinner on repeated scanPage sweeps after completion', async () => {
  let batchCalls = 0;
  const { window, document } = loadExtensionDom(`
    <body>
      <div class="standard-markdown"><p>Yes, I think it can work because it asks a real question.</p></div>
    </body>
  `, msg => {
    if (msg.type === 'CP_TRANSLATE_BATCH') {
      batchCalls++;
      return { ok: true, texts: ['是的，我认为它可以，因为它提出了一个真实的问题。'] };
    }
    return { ok: true };
  });

  window.__claudePrismDebug.scanPage();
  await new Promise(r => setTimeout(r, 220));
  assert.equal(batchCalls, 1);
  const firstProseNode = document.querySelector('[data-cp-owned="prose"]');
  assert.ok(firstProseNode);

  window.__claudePrismDebug.scanPage();
  window.__claudePrismDebug.scanPage();
  await new Promise(r => setTimeout(r, 260));

  assert.equal(batchCalls, 1);
  assert.equal(document.querySelector('.cp-msg-loading'), null);
  assert.equal(document.querySelector('[data-cp-owned="prose"]'), firstProseNode);
});

test('recognizes .standard-markdown inside assistant wrapper with action bar SVGs', async () => {
  const { window, document } = loadExtensionDom(`
    <body>
      <div data-testid="assistant-message">
        <div class="standard-markdown"><p>Hahaha, hello, Neil! You have arrived in a good mood.</p></div>
        <div class="actions"><button type="button" aria-label="Copy"><svg></svg></button></div>
      </div>
    </body>
  `, msg => {
    if (msg.type === 'CP_TRANSLATE_BATCH') {
      return { ok: true, texts: ['哈哈哈，你好，Neil！你看起来心情不错。'] };
    }
    return { ok: true };
  });

  window.__claudePrismDebug.scanPage();
  await new Promise(r => setTimeout(r, 220));
  const md = document.querySelector('.standard-markdown');
  assert.equal(md.getAttribute('data-cp-mode'), 'zh');
  assert.equal(md.querySelector('[data-cp-owned="prose"]').textContent, '哈哈哈，你好，Neil！你看起来心情不错。');
  assert.ok(document.querySelector('button[aria-label="Copy"]'));
});

test('ignores .sr-only accessibility nodes and prevents duplicate prose under concurrent calls', async () => {
  const { window, document } = loadExtensionDom(`
    <body>
      <div data-testid="assistant-message">
        <span class="sr-only">Claude replied: Glad it is useful.</span>
        <div class="standard-markdown">
          <p class="font-claude-response-body">Glad it is useful. Start with the ID mapping.</p>
        </div>
        <div class="actions"><button type="button" aria-label="Copy"><svg></svg></button></div>
      </div>
    </body>
  `, msg => {
    if (msg.type === 'CP_TRANSLATE_BATCH') {
      return new Promise(res => setTimeout(() => res({
        ok: true,
        texts: msg.texts.map(() => '很高兴它有用。从 ID 映射开始。')
      }), 20));
    }
    return { ok: true };
  });

  const md = document.querySelector('.standard-markdown');
  await Promise.all([
    window.__claudePrismDebug.translateSurface(md, 'assistant', true),
    window.__claudePrismDebug.translateSurface(md, 'assistant', true)
  ]);

  const proseNodes = document.querySelectorAll('[data-cp-owned="prose"]');
  assert.equal(proseNodes.length, 1);
  assert.equal(proseNodes[0].textContent, '很高兴它有用。从 ID 映射开始。');
  assert.ok(!document.body.textContent.includes('克劳德回答'));
});

test('standalone content.js exposes full CJK API matching core/cjk.js without preloaded scripts', () => {
  const coreCjk = require('../extension/core/cjk.js');
  const { window } = loadExtensionDom('<body></body>', () => ({ ok: true }));
  assert.ok(window.ClaudePrismCJK);
  for (const key of Object.keys(coreCjk)) {
    assert.equal(typeof window.ClaudePrismCJK[key], typeof coreCjk[key], `missing or mismatched CJK.${key}`);
  }
});

test('clears outer streaming spinner when inner .standard-markdown mounts and finishes translation', async () => {
  const { window, document } = loadExtensionDom(`
    <body>
      <div id="outer" data-testid="assistant-message" data-is-streaming="true">
        <p>Hi Neil!</p>
        <div class="actions"><button type="button" aria-label="Copy"><svg></svg></button></div>
      </div>
      <button id="stop" type="button" aria-label="Stop response">Stop</button>
    </body>
  `, msg => {
    if (msg.type === 'CP_TRANSLATE_BATCH') {
      return { ok: true, texts: ['你好，尼尔！今天我能为您提供什么帮助？'] };
    }
    return { ok: true };
  });

  window.__claudePrismDebug.scanPage();
  assert.ok(document.querySelector('.cp-msg-loading'));

  const outer = document.getElementById('outer');
  outer.removeAttribute('data-is-streaming');
  document.getElementById('stop').hidden = true;
  outer.innerHTML = '<div class="standard-markdown"><p>Hi Neil! How can I help you today?</p></div><div class="actions"><button type="button" aria-label="Copy"><svg></svg></button></div>';

  window.__claudePrismDebug.scanPage();
  await new Promise(r => setTimeout(r, 260));
  window.__claudePrismDebug.scanPage();

  assert.equal(document.querySelectorAll('.cp-msg-loading').length, 0);
  assert.equal(document.querySelector('.standard-markdown').getAttribute('data-cp-mode'), 'zh');
});
