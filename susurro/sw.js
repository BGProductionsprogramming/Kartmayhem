// Two jobs. It lets the translator use several processor cores: browsers only allow that on pages
// sent with special headers, which GitHub's site can't send, so this adds them. And it keeps a copy
// of the app on the phone, so Susurro opens without internet.
const SAVED = 'susurro-app';
const FILES = ['./', 'app.js', 'ears.js', 'translate.js', 'english.js', 'logic.js', 'pieces.js', 'gemini.js', 'who.js', 'capture.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png',
  'engine/mt/model.1', 'engine/mt/model.2', 'engine/mt/model.3', 'engine/mt/model.4', 'engine/mt/vocab.spm',
  'engine/sus.js', 'engine/sus.wasm', 'engine/sus.worker.js', 'engine/one.js', 'engine/one.wasm', 'engine/vad.bin', 'engine/voice.bin'];

addEventListener('install', e => {
  skipWaiting();
  e.waitUntil(caches.open(SAVED).then(c => Promise.all(FILES.map(async f =>
    f.includes('/mt/') && await c.match(new URL(f, location.href).href) || c.add(new Request(f, { cache: 'no-cache' }))))));
});
addEventListener('activate', e => e.waitUntil(clients.claim()));

addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const cache = await caches.open(SAVED), plain = url.origin + url.pathname;
    let answer = plain.includes('/engine/mt/') && await cache.match(plain);     // large, and never changes
    if (!answer) try {
      // Newest version first, but don't wait long on a bad connection when there's a saved copy.
      const saved = await cache.match(plain);
      const late = new AbortController(), timer = saved && setTimeout(() => late.abort(), 4000);
      answer = await fetch(plain, { cache: 'no-cache', signal: late.signal });
      const body = await answer.arrayBuffer();
      clearTimeout(timer);
      answer = new Response(body, { status: answer.status, headers: answer.headers });
      if (answer.ok) await cache.put(plain, answer.clone());
      else if (saved) answer = saved;
    } catch {
      answer = await cache.match(plain);
      if (!answer) return Response.error();
    }
    const headers = new Headers(answer.headers);
    headers.set('Cross-Origin-Opener-Policy', 'same-origin');
    headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
    headers.set('Cross-Origin-Resource-Policy', 'same-origin');
    return new Response(answer.body, { status: answer.status, headers });
  })());
});
