/* Gradient Forms without a connection. build.js fills in FILES (path -> fingerprint) and writes this beside index.html.

   The page itself: the newest one whenever the site answers, and the kept copy when it doesn't or takes too long.
   Fonts, icons and the rest: kept under their fingerprint, so a new version downloads only what changed.
   While this is in charge, the page's request for the Google Fonts list is answered with our own copies. */
'use strict';
const FILES = '@@FILES@@';
const CACHE = 'gradient-forms', PAGES = ['index.html', 'help.html'], WAIT_MS = 4000;   // every site on this github.io address shares one store: touch only this name
const BASE = new URL('./', self.location.href), urlOf = name => new URL(name, BASE).href, keyOf = f => urlOf(`${f}?v=${FILES[f]}`);
const REST = Object.keys(FILES).filter(f => !PAGES.includes(f));
const timeout = (ms, value) => new Promise(r => setTimeout(() => r(value), ms));

// the newest copy of a page, checked with the site and kept
async function newest(name){
  const r = await fetch(urlOf(name), {cache: 'no-cache', signal: AbortSignal.timeout(60000)});   // a request that hangs would hold up the next visit's
  if(!r.ok) throw new Error(`${name}: ${r.status}`);
  const body = await r.blob(), copy = () => new Response(body, {headers: {'Content-Type': 'text/html; charset=utf-8'}});
  await caches.open(CACHE).then(c => c.put(urlOf(name), copy())).catch(() => {});   // a full disk doesn't stop the page
  return copy();
}
async function openPage(name, fresh, request){
  const kept = await (await caches.open(CACHE)).match(urlOf(name));
  if(!kept) return fresh.catch(() => fetch(request));
  if(navigator.onLine === false) return kept;
  return Promise.race([fresh, timeout(WAIT_MS, kept)]).catch(() => kept);
}
// everything else, a few files at a time; true when all of it is here
async function fill(){
  const c = await caches.open(CACHE), queue = REST.slice(); let all = true;
  await Promise.all(Array.from({length: 6}, async () => {
    for(let f; (f = queue.shift());){
      try{
        if(await c.match(keyOf(f))) continue;
        const r = await fetch(keyOf(f)); if(!r.ok) throw new Error(`${f}: ${r.status}`);
        await c.put(keyOf(f), r);
      }catch(e){ all = false; }
    }
  }));
  return all;
}
async function kept(request){
  const c = await caches.open(CACHE), hit = await c.match(request.url); if(hit) return hit;
  return fetch(request).catch(async e => { const old = await c.match(request.url, {ignoreSearch: true}); if(old) return old; throw e; });
}
// our own font list, its addresses made whole because it stands in for one from another site
async function fontList(request){
  const hit = await (await caches.open(CACHE)).match(keyOf('fonts.css')); if(!hit) return fetch(request);
  return new Response((await hit.text()).replaceAll('url(fonts/', `url(${BASE.href}fonts/`), {headers: {'Content-Type': 'text/css; charset=utf-8'}});
}

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(Promise.all(PAGES.map(async p => { await newest(p); if(!await (await caches.open(CACHE)).match(urlOf(p))) throw new Error('no room to keep ' + p); }))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE), want = new Set([...PAGES.map(urlOf), ...REST.map(keyOf)]);
  for(const r of await c.keys()) if(!want.has(r.url)) await c.delete(r);
})()));
// the page asks for the rest once it has settled, and hears whether everything is here
self.addEventListener('message', e => { if(e.data === 'fill') e.waitUntil(fill().then(all => e.ports[0].postMessage(all))); });
self.addEventListener('fetch', e => {
  const {request} = e, url = new URL(request.url); if(request.method !== 'GET') return;
  if(url.hostname === 'fonts.googleapis.com'){ e.respondWith(fontList(request)); return; }
  if(url.origin !== BASE.origin || !url.pathname.startsWith(BASE.pathname)) return;
  const name = url.pathname.slice(BASE.pathname.length) || 'index.html';
  if(request.mode === 'navigate' && PAGES.includes(name)){ const fresh = newest(name); e.waitUntil(fresh.catch(() => {})); e.respondWith(openPage(name, fresh, request)); }
  else if(REST.includes(name)) e.respondWith(kept(request));
});
