(() => {
  'use strict';

  const P = globalThis.ClaudePrismProviders;
  const $ = id => document.getElementById(id);

  let state = P.cloneDefaults();
  let keyVisible = false;

  const providerSelect = $('providerSelect');
  const llmConfigFields = $('llmConfigFields');
  const baseUrlInput = $('baseUrlInput');
  const modelInput = $('modelInput');
  const modelChips = $('modelChips');
  const apiKeyInput = $('apiKeyInput');
  const toggleKeyBtn = $('toggleKeyBtn');
  const keyStatusBadge = $('keyStatusBadge');
  const providerDocsLink = $('providerDocsLink');
  const saveProbeBtn = $('saveProbeBtn');
  const clearKeyBtn = $('clearKeyBtn');
  const probeStatus = $('probeStatus');
  const cacheStatsText = $('cacheStatsText');
  const glossaryInput = $('glossaryInput');

  function sendMsg(message) {
    return new Promise(resolve => {
      chrome.runtime.sendMessage(message, response => {
        if (chrome.runtime.lastError) {
          resolve({ ok: false, error: chrome.runtime.lastError.message || '后台无响应' });
          return;
        }
        resolve(response || { ok: false, error: '后台未返回响应' });
      });
    });
  }

  function showStatus(text, kind = 'info') {
    probeStatus.textContent = text;
    probeStatus.dataset.kind = kind;
    probeStatus.hidden = false;
  }

  function updateViewModeButtons(mode) {
    document.querySelectorAll('#viewModeSeg button').forEach(btn => {
      btn.dataset.active = String(btn.dataset.mode === mode);
    });
  }

  function updateKeyBadge(providerId) {
    const preset = P.PROVIDER_PRESETS[providerId];
    if (!preset || preset.id === 'google') {
      keyStatusBadge.textContent = '✓ 免 Key 开箱即用';
      keyStatusBadge.dataset.empty = 'false';
      clearKeyBtn.hidden = true;
      return;
    }
    const cfg = state.providerConfigs[providerId] || {};
    if (cfg.apiKey) {
      keyStatusBadge.textContent = `✓ 已保存 ${P.maskApiKey(cfg.apiKey)}`;
      keyStatusBadge.dataset.empty = 'false';
      clearKeyBtn.hidden = false;
    } else {
      keyStatusBadge.textContent = '未配置密钥';
      keyStatusBadge.dataset.empty = 'true';
      clearKeyBtn.hidden = true;
    }
  }

  function renderProviderFields(providerId) {
    const preset = P.PROVIDER_PRESETS[providerId] || P.PROVIDER_PRESETS.google;
    const isGoogle = preset.id === 'google';
    llmConfigFields.hidden = isGoogle;
    updateKeyBadge(preset.id);

    if (isGoogle) return;

    const cfg = state.providerConfigs[preset.id] || {};
    baseUrlInput.value = cfg.baseUrl || preset.baseUrl || '';
    baseUrlInput.placeholder = preset.baseUrl || 'https://your-gateway.example.com/v1';
    modelInput.value = cfg.model || preset.defaultModel || '';
    modelInput.placeholder = preset.defaultModel || '输入模型名称';
    apiKeyInput.value = cfg.apiKey || '';
    apiKeyInput.type = keyVisible ? 'text' : 'password';

    if (providerDocsLink) {
      if (preset.docsUrl) {
        providerDocsLink.href = preset.docsUrl;
        providerDocsLink.hidden = false;
      } else {
        providerDocsLink.hidden = true;
      }
    }

    modelChips.innerHTML = '';
    for (const modelName of preset.models || []) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'cp-chip';
      chip.textContent = modelName;
      chip.addEventListener('click', () => {
        modelInput.value = modelName;
        persistCurrentProviderDraft();
      });
      modelChips.appendChild(chip);
    }
  }

  function populateProviderSelect() {
    providerSelect.innerHTML = '';
    Object.values(P.PROVIDER_PRESETS).forEach(preset => {
      const opt = document.createElement('option');
      opt.value = preset.id;
      opt.textContent = preset.name;
      providerSelect.appendChild(opt);
    });
  }

  function syncCheckboxes() {
    ['enabled', 'inputEnabled', 'outputEnabled', 'autoSend', 'sidebarEnabled', 'showFloatingPill', 'fallbackToGoogle'].forEach(id => {
      const el = $(id);
      if (el) el.checked = Boolean(state[id]);
    });
    updateViewModeButtons(state.defaultViewMode);
    if (glossaryInput) glossaryInput.value = (state.glossary || []).join('\n');
  }

  async function savePatch(patch) {
    const res = await sendMsg({ type: 'CP_SAVE_SETTINGS', patch });
    if (res?.ok && res.settings) state = P.mergeSettings(res.settings);
    return state;
  }

  function readProviderDraft(providerId) {
    if (providerId === 'google') return null;
    return {
      baseUrl: baseUrlInput.value.trim(),
      model: modelInput.value.trim(),
      apiKey: apiKeyInput.value.trim()
    };
  }

  function persistCurrentProviderDraft() {
    const id = providerSelect.value;
    if (id === 'google') return;
    const draft = readProviderDraft(id);
    state.providerConfigs[id] = { ...state.providerConfigs[id], ...draft };
    updateKeyBadge(id);
    void savePatch({ providerConfigs: { [id]: state.providerConfigs[id] } });
  }

  async function refreshCacheStats() {
    if (!cacheStatsText) return;
    const res = await sendMsg({ type: 'CP_CACHE_STATS' });
    if (res?.ok && res.stats) {
      cacheStatsText.textContent = `已缓存 ${res.stats.segments} 条译文段 · ${res.stats.originals} 条用户原稿`;
    } else {
      cacheStatsText.textContent = '无法读取缓存统计';
    }
  }

  function bindEvents() {
    const openOptionsBtn = $('openOptionsBtn');
    if (openOptionsBtn) {
      openOptionsBtn.addEventListener('click', () => chrome.runtime.openOptionsPage());
    }

    ['enabled', 'inputEnabled', 'outputEnabled', 'autoSend', 'sidebarEnabled', 'showFloatingPill', 'fallbackToGoogle'].forEach(id => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('change', () => {
        state[id] = el.checked;
        void savePatch({ [id]: el.checked });
      });
    });

    document.querySelectorAll('#viewModeSeg button').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.mode;
        state.defaultViewMode = mode;
        updateViewModeButtons(mode);
        void savePatch({ defaultViewMode: mode });
      });
    });

    providerSelect.addEventListener('change', () => {
      const id = providerSelect.value;
      state.activeProvider = id;
      probeStatus.hidden = true;
      renderProviderFields(id);
      void savePatch({ activeProvider: id });
    });

    [baseUrlInput, modelInput, apiKeyInput].forEach(input => {
      input.addEventListener('change', persistCurrentProviderDraft);
    });

    toggleKeyBtn.addEventListener('click', () => {
      keyVisible = !keyVisible;
      apiKeyInput.type = keyVisible ? 'text' : 'password';
      toggleKeyBtn.textContent = keyVisible ? '🙈' : '👁';
    });

    clearKeyBtn.addEventListener('click', async () => {
      const id = providerSelect.value;
      if (id === 'google') return;
      apiKeyInput.value = '';
      state.providerConfigs[id] = { ...state.providerConfigs[id], apiKey: '' };
      await savePatch({ providerConfigs: { [id]: state.providerConfigs[id] } });
      updateKeyBadge(id);
      showStatus(`已清除 ${P.PROVIDER_PRESETS[id].shortName} 的 API Key`, 'info');
    });

    // Trigger optional host permission synchronously inside user gesture BEFORE any await!
    saveProbeBtn.addEventListener('click', () => {
      const id = providerSelect.value;
      const draft = readProviderDraft(id);
      let permissionPromise = Promise.resolve(true);

      if (id === 'custom' && draft?.baseUrl && globalThis.chrome?.permissions?.request) {
        try {
          const origin = P.originPatternOf(draft.baseUrl);
          permissionPromise = new Promise(resolve => {
            chrome.permissions.request({ origins: [origin] }, granted => resolve(Boolean(granted)));
          });
        } catch {
          showStatus('自定义网关地址无效，请以 https:// 或 http:// 开头', 'error');
          return;
        }
      }

      saveProbeBtn.disabled = true;
      showStatus('正在保存并测试连通性与零中文标点门禁…', 'info');

      void (async () => {
        try {
          const granted = await permissionPromise;
          if (!granted) {
            showStatus('未授予自定义网关域名权限，无法发起请求', 'error');
            return;
          }
          const patch = { activeProvider: id };
          if (draft) patch.providerConfigs = { [id]: draft };
          await savePatch(patch);
          updateKeyBadge(id);

          const res = await sendMsg({ type: 'CP_PROBE_PROVIDER', providerId: id, providerConfig: draft });
          if (!res?.ok) {
            showStatus(`✕ 连通失败：${res?.error || '未知错误'}`, 'error');
            return;
          }
          showStatus(
            `✓ 连通成功（${res.elapsedMs}ms · 零中文/标点门禁通过）\n模型：${res.model}\n译文：${res.text}`,
            'ok'
          );
        } finally {
          saveProbeBtn.disabled = false;
        }
      })();
    });

    const saveGlossaryBtn = $('saveGlossaryBtn');
    if (saveGlossaryBtn && glossaryInput) {
      saveGlossaryBtn.addEventListener('click', async () => {
        const list = glossaryInput.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        await savePatch({ glossary: list });
        showStatus(`已保存 ${list.length} 条保护词条`, 'ok');
      });
    }

    const clearCacheBtn = $('clearCacheBtn');
    if (clearCacheBtn) {
      clearCacheBtn.addEventListener('click', async () => {
        const res = await sendMsg({ type: 'CP_CACHE_CLEAR' });
        await refreshCacheStats();
        showStatus(`已清空 ${res?.removed || 0} 条缓存记录（引擎配置未受影响）`, 'info');
      });
    }
  }

  async function init() {
    populateProviderSelect();
    bindEvents();
    const res = await sendMsg({ type: 'CP_GET_STATE' });
    if (res?.ok && res.settings) {
      state = P.mergeSettings(res.settings);
    }
    providerSelect.value = state.activeProvider;
    syncCheckboxes();
    renderProviderFields(state.activeProvider);
    await refreshCacheStats();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => void init(), { once: true });
  } else {
    void init();
  }
})();
