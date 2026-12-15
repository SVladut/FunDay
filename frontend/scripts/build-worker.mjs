import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../dist/', import.meta.url);
const paths = (await readdir(root, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name !== 'sw.js')
  .map((entry) => relative(fileURLToPath(root), join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
  .sort();
const hash = createHash('sha256');
for (const path of paths) {
  hash.update(path);
  hash.update(await readFile(new URL(path, root)));
}
const files = ['./', ...paths.map((path) => `./${path}`)];
const script = `
const scope = self.registration.scope;
const prefix = 'diana-quest-' + new URL(scope).pathname + '-';
const cacheName = prefix + '${hash.digest('hex').slice(0, 16)}';
const files = ${JSON.stringify(files)};
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) =>
    cache.addAll(files.map((file) => new Request(new URL(file, scope), { cache: 'reload' })))));
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(prefix) && name !== cacheName).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', (event) => {
  if (event.data === 'APPLY_UPDATE') event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || !url.href.startsWith(scope) || url.pathname.includes('/api/v1/')) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (event.request.mode === 'navigate') return await cache.match(new URL('./index.html', scope)) ?? fetch(event.request);
    // Every cached URL is a public static file. Its bytes do not vary with Origin or Accept.
    return await cache.match(event.request, { ignoreVary: true }) ?? fetch(event.request);
  })());
});
`;
await writeFile(new URL('sw.js', root), script.trimStart());
