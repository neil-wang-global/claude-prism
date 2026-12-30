const test = require('node:test');
const assert = require('node:assert/strict');
const { createCache, SEG_PREFIX } = require('../extension/core/cache.js');

function createMemoryStorage() {
  const data = {};
  return {
    data,
    async get(keys) {
      if (keys === null) return { ...data };
      if (typeof keys === 'string') return keys in data ? { [keys]: data[keys] } : {};
      const out = {};
      for (const k of keys) {
        if (k in data) out[k] = data[k];
      }
      return out;
    },
    async set(payload) {
      Object.assign(data, payload);
    },
    async remove(keys) {
      for (const k of Array.isArray(keys) ? keys : [keys]) delete data[k];
    }
  };
}

test('stores and hits successful segments without persisting failures', async () => {
  const storage = createMemoryStorage();
  const cache = createCache(storage);

  await cache.putSegments('deepseek', 'deepseek-chat', 'en:zh', [
    { source: 'Hello world', value: '你好，世界' },
    { source: 'Broken item', value: '   ' }
  ]);
  const hit = await cache.getSegments('deepseek', 'deepseek-chat', 'en:zh', ['Hello world', 'Broken item', 'Missing']);
  assert.deepEqual(hit, ['你好，世界', null, null]);
  assert.equal(Object.keys(storage.data).length, 1);
  assert.ok(Object.keys(storage.data)[0].startsWith(SEG_PREFIX));
});

test('remembers and matches original Chinese prompt ignoring harmless whitespace', async () => {
  const storage = createMemoryStorage();
  const cache = createCache(storage);

  await cache.rememberOriginal('Please review\nthis function.', '请帮我审查\n这个函数。');
  assert.equal(await cache.getOriginal('Please review   this function.'), '请帮我审查\n这个函数。');
  assert.equal(await cache.getOriginal('Different text'), null);
});

test('reports stats and clears only cache keys leaving settings intact', async () => {
  const storage = createMemoryStorage();
  storage.data.cpSettings = { activeProvider: 'deepseek' };
  const cache = createCache(storage);

  await cache.putSegments('google', 'gtx', 'en:zh', [{ source: 'Hi', value: '嗨' }]);
  await cache.rememberOriginal('Hi', '嗨');
  assert.deepEqual(await cache.getStats(), { segments: 1, originals: 1, total: 2 });

  const cleared = await cache.clearCache();
  assert.equal(cleared.removed, 2);
  assert.deepEqual(storage.data.cpSettings, { activeProvider: 'deepseek' });
  assert.deepEqual(await cache.getStats(), { segments: 0, originals: 0, total: 0 });
});
