(() => {
  'use strict';

  importScripts('core/cjk.js', 'core/providers.js', 'core/cache.js');

  const CJK = globalThis.ClaudePrismCJK;
  const Providers = globalThis.ClaudePrismProviders;
  const cache = globalThis.ClaudePrismCache.createCache(chrome.storage.local);
  const SETTINGS_KEY = 'cpSettings';
  const PROBE_SAMPLE = '你好，请检查 `config.json`（第 1、2 项）是否正常！';
  const BATCH_WINDOW_MS = 60;
  const MAX_BATCH_CHARS = 5000;
  const MAX_BATCH_ITEMS = 60;

  const inFlight = new Map();
  const batchQueues = new Map();

  async function loadSettings() {
    const stored = await chrome.storage.local.get(SETTINGS_KEY);
    return Providers.mergeSettings(stored[SETTINGS_KEY]);
  }

  async function saveSettings(patch) {
    const current = await loadSettings();
    const next = Providers.mergeSettings({
      ...current,
      ...patch,
      providerConfigs: {
        ...current.providerConfigs,
        ...(patch?.providerConfigs || {})
      }
    });
    await chrome.storage.local.set({ [SETTINGS_KEY]: next });
    return next;
  }

  function translateSingleProtected(template, tokens, direction, config, options) {
    return Providers.translateWithProvider([template], direction, config, options).then(results => {
      const restored = CJK.restorePlaceholders(results[0], tokens);
      return direction === 'zh:en' ? CJK.sanitizeEnglishOutput(restored) : restored.trim();
    });
  }

  async function translateInput(text, settings, overrideProviderId) {
    const started = Date.now();
    const source = String(text || '');
    const protectedData = CJK.protectForTranslation(source, 'zh:en', settings.glossary);
    if (!protectedData.hasTranslatableText) {
      const cleaned = CJK.sanitizeEnglishOutput(CJK.restorePlaceholders(protectedData.template, protectedData.tokens));
      const check = CJK.verifyPureEnglish(cleaned);
      if (!check.ok) {
        return { ok: false, code: 'CJK_REMAINING', error: `仍残留中文字符或标点：${check.offenders.join(' ')}`, offenders: check.offenders };
      }
      return {
        ok: true,
        text: cleaned,
        provider: 'local',
        model: 'punctuation-normalizer',
        elapsedMs: Date.now() - started,
        fallbackUsed: false,
        pureEnglish: true
      };
    }

    const activeConfig = Providers.resolveProviderConfig(settings, overrideProviderId);
    const googleConfig = Providers.resolveProviderConfig(settings, 'google');
    let usedConfig = activeConfig;
    let fallbackUsed = false;

    const runWithConfig = async config => {
      let candidate = await translateSingleProtected(protectedData.template, protectedData.tokens, 'zh:en', config, { strict: false });
      let check = CJK.verifyPureEnglish(candidate);
      if (!check.ok && config.kind !== 'google-gtx') {
        candidate = await translateSingleProtected(protectedData.template, protectedData.tokens, 'zh:en', config, { strict: true });
        check = CJK.verifyPureEnglish(candidate);
      }
      return { candidate, check };
    };

    try {
      const { candidate, check } = await runWithConfig(activeConfig);
      if (!check.ok) {
        if (settings.fallbackToGoogle && activeConfig.id !== 'google' && !overrideProviderId) {
          usedConfig = googleConfig;
          fallbackUsed = true;
          const fb = await runWithConfig(googleConfig);
          if (!fb.check.ok) {
            return { ok: false, code: 'CJK_REMAINING', error: `译文仍含中文或中文标点（${fb.check.offenders.join(' ')}），已拦截发送`, offenders: fb.check.offenders };
          }
          return {
            ok: true,
            text: fb.candidate,
            provider: usedConfig.id,
            model: usedConfig.model,
            elapsedMs: Date.now() - started,
            fallbackUsed: true,
            pureEnglish: true
          };
        }
        return { ok: false, code: 'CJK_REMAINING', error: `译文仍含中文或中文标点（${check.offenders.join(' ')}），已拦截发送`, offenders: check.offenders };
      }
      return {
        ok: true,
        text: candidate,
        provider: usedConfig.id,
        model: usedConfig.model,
        elapsedMs: Date.now() - started,
        fallbackUsed,
        pureEnglish: true
      };
    } catch (error) {
      if (settings.fallbackToGoogle && activeConfig.id !== 'google' && !overrideProviderId) {
        try {
          usedConfig = googleConfig;
          fallbackUsed = true;
          const fb = await runWithConfig(googleConfig);
          if (!fb.check.ok) {
            return { ok: false, code: 'CJK_REMAINING', error: `主引擎失败且兜底译文仍含中文（${fb.check.offenders.join(' ')}），已拦截发送`, offenders: fb.check.offenders };
          }
          return {
            ok: true,
            text: fb.candidate,
            provider: usedConfig.id,
            model: usedConfig.model,
            elapsedMs: Date.now() - started,
            fallbackUsed: true,
            primaryError: error.message,
            pureEnglish: true
          };
        } catch (fbError) {
          return { ok: false, code: fbError.code || 'TRANSLATE_FAILED', error: `${error.message}；Google 兜底失败：${fbError.message}` };
        }
      }
      return { ok: false, code: error.code || 'TRANSLATE_FAILED', error: error.message || '翻译请求失败' };
    }
  }

  function chunkBatch(items) {
    const groups = [];
    let current = [];
    let chars = 0;
    for (const item of items) {
      const len = item.template.length;
      if (current.length && (current.length >= MAX_BATCH_ITEMS || chars + len > MAX_BATCH_CHARS)) {
        groups.push(current);
        current = [];
        chars = 0;
      }
      current.push(item);
      chars += len;
    }
    if (current.length) groups.push(current);
    return groups;
  }

  async function flushBatchQueue(queueKey) {
    const queue = batchQueues.get(queueKey);
    batchQueues.delete(queueKey);
    if (!queue || !queue.items.length) return;
    const { config, direction, fallbackToGoogle, items } = queue;
    const googleConfig = Providers.resolveProviderConfig(await loadSettings(), 'google');
    const groups = chunkBatch(items);

    await Promise.all(groups.map(async group => {
      const templates = group.map(item => item.template);
      try {
        let translated;
        let usedConfig = config;
        try {
          translated = await Providers.translateWithProvider(templates, direction, config);
        } catch (error) {
          if (fallbackToGoogle && config.id !== 'google') {
            usedConfig = googleConfig;
            translated = await Providers.translateWithProvider(templates, direction, googleConfig);
          } else {
            throw error;
          }
        }
        const toCache = [];
        group.forEach((item, idx) => {
          const restored = CJK.restorePlaceholders(translated[idx], item.tokens);
          const finalText = direction === 'zh:en' ? CJK.sanitizeEnglishOutput(restored) : restored.trim();
          toCache.push({ source: item.source, value: finalText });
          item.resolve({ text: finalText, provider: usedConfig.id, model: usedConfig.model });
        });
        await cache.putSegments(usedConfig.id, usedConfig.model, direction, toCache);
      } catch (error) {
        group.forEach(item => item.reject(error));
      } finally {
        group.forEach(item => inFlight.delete(item.flightKey));
      }
    }));
  }

  function enqueueBatchItem(item, config, direction, fallbackToGoogle) {
    const queueKey = `${config.id}|${config.model}|${direction}`;
    let queue = batchQueues.get(queueKey);
    if (!queue) {
      queue = { config, direction, fallbackToGoogle, items: [] };
      batchQueues.set(queueKey, queue);
      setTimeout(() => void flushBatchQueue(queueKey), BATCH_WINDOW_MS);
    }
    queue.items.push(item);
  }

  async function translateBatch(texts, direction, settings) {
    const dir = direction === 'zh:en' ? 'zh:en' : 'en:zh';
    const config = Providers.resolveProviderConfig(settings);
    const cached = await cache.getSegments(config.id, config.model, dir, texts);
    const results = new Array(texts.length);
    const waits = [];
    let hits = 0;

    texts.forEach((source, index) => {
      if (!source || !String(source).trim()) {
        results[index] = source;
        return;
      }
      if (cached[index] != null) {
        hits++;
        results[index] = cached[index];
        return;
      }
      const protectedData = CJK.protectForTranslation(source, dir, settings.glossary);
      if (!protectedData.hasTranslatableText) {
        results[index] = dir === 'zh:en'
          ? CJK.sanitizeEnglishOutput(CJK.restorePlaceholders(protectedData.template, protectedData.tokens))
          : source;
        return;
      }
      const flightKey = `${config.id}|${config.model}|${dir}|${source}`;
      if (inFlight.has(flightKey)) {
        waits.push(inFlight.get(flightKey).then(res => { results[index] = res.text; }));
        return;
      }
      let resolve;
      let reject;
      const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
      inFlight.set(flightKey, promise);
      waits.push(promise.then(res => { results[index] = res.text; }));
      enqueueBatchItem({ source, template: protectedData.template, tokens: protectedData.tokens, flightKey, resolve, reject }, config, dir, settings.fallbackToGoogle);
    });

    await Promise.all(waits);
    return { ok: true, texts: results, provider: config.id, model: config.model, cacheHits: hits };
  }

  async function probeProvider(message) {
    const current = await loadSettings();
    const providerId = message.providerId || current.activeProvider;
    const tempConfigs = { ...current.providerConfigs };
    if (providerId !== 'google' && message.providerConfig) {
      tempConfigs[providerId] = {
        ...tempConfigs[providerId],
        ...message.providerConfig
      };
    }
    const probeSettings = Providers.mergeSettings({
      ...current,
      activeProvider: providerId,
      fallbackToGoogle: false,
      providerConfigs: tempConfigs
    });
    const res = await translateInput(PROBE_SAMPLE, probeSettings, providerId);
    if (!res.ok) return { ...res, sample: PROBE_SAMPLE };
    return { ...res, sample: PROBE_SAMPLE };
  }

  async function handleMessage(message) {
    switch (message?.type) {
      case 'CP_GET_STATE': {
        const settings = await loadSettings();
        const stats = await cache.getStats();
        return { ok: true, settings, stats };
      }
      case 'CP_SAVE_SETTINGS': {
        const settings = await saveSettings(message.patch || {});
        return { ok: true, settings };
      }
      case 'CP_PROBE_PROVIDER': {
        return probeProvider(message);
      }
      case 'CP_TRANSLATE_INPUT': {
        const settings = await loadSettings();
        return translateInput(message.text, settings);
      }
      case 'CP_TRANSLATE_BATCH': {
        const settings = await loadSettings();
        const texts = Array.isArray(message.texts) ? message.texts : [];
        return translateBatch(texts, message.direction || 'en:zh', settings);
      }
      case 'CP_REMEMBER_ORIGINAL': {
        await cache.rememberOriginal(message.english, message.original);
        return { ok: true };
      }
      case 'CP_GET_ORIGINAL': {
        const original = await cache.getOriginal(message.english);
        return { ok: true, original };
      }
      case 'CP_CACHE_STATS': {
        const stats = await cache.getStats();
        return { ok: true, stats };
      }
      case 'CP_CACHE_CLEAR': {
        const result = await cache.clearCache();
        return { ok: true, ...result };
      }
      case 'CP_OPEN_OPTIONS': {
        await chrome.runtime.openOptionsPage();
        return { ok: true };
      }
      default:
        return { ok: false, code: 'UNKNOWN_MESSAGE', error: '未知消息类型' };
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message.type !== 'string' || !message.type.startsWith('CP_')) return false;
    handleMessage(message).then(sendResponse, error => {
      sendResponse({ ok: false, code: error?.code || 'INTERNAL', error: error?.message || '后台处理异常' });
    });
    return true;
  });
})();
