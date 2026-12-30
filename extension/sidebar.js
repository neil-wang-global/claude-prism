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
