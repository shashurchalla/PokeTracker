import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import vercel from './vercel.json' with { type: 'json' };

// The local preview sends the same security headers as the live site.
const headers = Object.fromEntries(vercel.headers.flatMap((h) => h.headers.map(({ key, value }) => [key, value])));

// Runs in the browser, next to the site. Keeps the app's own files so it opens without a connection.
// It never sees what players save.
const worker = (cache: string, files: string[]) => `const CACHE = ${JSON.stringify(cache)};
const FILES = ${JSON.stringify(files)};
const PICTURES = 'pictures 2';
const ANY = { ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE && key !== PICTURES).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function picture(request) {
  const cache = await caches.open(PICTURES);
  const kept = await cache.match(request, ANY);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok && response.headers.get('content-type')?.startsWith('image/')) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/', ANY)));
  } else if (url.pathname.startsWith('/pokemon/')) {
    event.respondWith(picture(request));
  } else {
    event.respondWith(caches.match(request, ANY).then((kept) => kept ?? fetch(request)));
  }
});
`;

const STILL = [
  '/icon.svg',
  '/icon-192.png',
  '/apple-touch-icon.png',
  '/manifest.webmanifest',
  '/credits.txt',
  ...['michroma-latin', 'michroma-latin-ext', 'jost-latin', 'jost-latin-ext', 'jost-cyrillic'].map((font) => `/fonts/${font}.woff2`),
];

const offline = (): Plugin => ({
  name: 'offline',
  apply: 'build',
  enforce: 'post',
  generateBundle(_options, bundle) {
    const built = Object.keys(bundle).filter((file) => file.startsWith('assets/')).sort();
    // The main file's name changes whenever anything it uses does.
    const version = built.filter((file) => file.startsWith('assets/index-')).join(' ');
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker(`app ${version}`, ['/', ...STILL, ...built.map((file) => `/${file}`)]) });
  },
});

export default defineConfig({ plugins: [react(), offline()], server: { hmr: { overlay: false } }, preview: { headers } });
