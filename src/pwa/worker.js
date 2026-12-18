// The build embeds the exact allowlist, independent of network or HTTP cache.
const { buildId, assets } = CORE_MANIFEST;
const scope = self.registration.scope;
const prefix = 'earthquest-core-' + new URL(scope).pathname + '-';
const cacheName = prefix + buildId;
const urls = new Map(assets.map((asset) => [new URL(asset.path, scope).href, asset]));
const shell = new URL('index.html', scope).href;
async function valid(response, asset) {
  if (!response || response.status !== 200 || response.redirected) return false;
  const type = response.headers.get('Content-Type')?.split(';')[0].toLowerCase().trim();
  if (
    type !== asset.contentType &&
    !(asset.contentType === 'text/javascript' && type === 'application/javascript') &&
    !(asset.contentType === 'application/manifest+json' && type === 'application/json')
  )
    return false;
  const body = await response.clone().arrayBuffer();
  if (body.byteLength !== asset.bytes) return false;
  const hash = await crypto.subtle.digest('SHA-256', body);
  return (
    Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('') === asset.sha256
  );
}
async function restore(cache, url, asset) {
  const response = await fetch(url, { cache: 'no-store', redirect: 'error', mode: 'same-origin' });
  if (!(await valid(response, asset))) throw Error('Wrong build or response: ' + url);
  await cache.put(url, response);
}
async function inspect(repair = false) {
  const cache = await caches.open(cacheName);
  const missingAssets = [];
  for (const [url, asset] of urls) {
    try {
      if (await valid(await cache.match(url), asset)) continue;
      if (repair) {
        await restore(cache, url, asset);
        if (await valid(await cache.match(url), asset)) continue;
      }
    } catch {
      /* Count failed or unreadable assets as missing. */
    }
    missingAssets.push(asset.path);
  }
  return {
    buildId,
    cacheName,
    expectedCount: urls.size,
    cachedCount: urls.size - missingAssets.length,
    missingAssets,
    ready: !missingAssets.length,
  };
}
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      // A unique content-addressed cache is staged until the browser accepts install.
      try {
        if (!(await inspect(true)).ready) throw Error('Incomplete EarthQuest install');
      } catch (error) {
        await caches.delete(cacheName);
        throw error;
      }
    })(),
  ),
);
// Browser activation waits for ALL old clients to leave. Never force a reload.
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      const result = await inspect(true);
      if (result.ready) {
        for (const key of await caches.keys()) {
          if (
            key.startsWith(prefix) &&
            key !== cacheName &&
            /^[a-f0-9]{32}$/.test(key.slice(prefix.length))
          )
            await caches.delete(key);
        }
      }
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('message', (event) => {
  const type = event.data?.type;
  if(type==='SKIP_WAITING'){self.skipWaiting();return;} if (!event.ports[0] || !['CHECK_OFFLINE_READY', 'REPAIR_CORE'].includes(type)) return;
  event.waitUntil(
    inspect(type === 'REPAIR_CORE').then(
      (result) => event.ports[0].postMessage(result),
      () => event.ports[0].postMessage(null),
    ),
  );
});
async function notify() {
  for (const client of await self.clients.matchAll())
    client.postMessage({ type: 'CORE_CHANGED', buildId });
}
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const parsed = new URL(req.url);
  if (parsed.origin !== self.location.origin) return;
  const url = req.mode === 'navigate' ? shell : parsed.origin + parsed.pathname;
  const asset = urls.get(url);
  if (!asset) return;
  event.respondWith(
    (async () => {
      try {
        const cache = await caches.open(cacheName);
        const hit = await cache.match(url);
        if (await valid(hit, asset)) return hit;
        await restore(cache, url, asset);
        const fixed = await cache.match(url);
        if (await valid(fixed, asset)) {
          await notify();
          return fixed;
        }
      } catch {
        /* A different online build must not be mixed with this shell. */
      }
      await notify();
      if (url === shell)
        return new Response(BOOT_HTML, {
          status: 503,
          headers: { 'Content-Type': 'text/html;charset=utf-8' },
        });
      return Response.error();
    })(),
  );
});
