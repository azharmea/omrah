/* অফলাইন ব্যবস্থা: অ্যাপের সব ফাইল প্রথমবারেই ফোনে জমা হয়।
   নতুন সংস্করণ দিলে VERSION বদলান — পুরনো জমা ফাইল মুছে নতুনগুলো আসবে। */
const VERSION = "sathi-v2.0.0";
const CORE = ["./","index.html","css/app.css","js/app.js","js/data/base.js","js/i18n/lang-bn.js","js/i18n/lang-en.js","js/i18n/lang-ar.js","js/data/quran.js","js/data/audio-list.js","js/vendor/adhan.umd.min.js","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png",
 "fonts/hind-siliguri-bengali-400-normal.woff2","fonts/hind-siliguri-bengali-600-normal.woff2","fonts/hind-siliguri-bengali-700-normal.woff2","fonts/hind-siliguri-latin-400-normal.woff2","fonts/hind-siliguri-latin-700-normal.woff2",
 "fonts/noto-serif-bengali-bengali-700-normal.woff2","fonts/noto-serif-bengali-bengali-800-normal.woff2","fonts/amiri-arabic-400-normal.woff2","fonts/amiri-arabic-700-normal.woff2","fonts/amiri-quran-arabic-400-normal.woff2","fonts/noto-naskh-arabic-arabic-400-normal.woff2","fonts/noto-naskh-arabic-arabic-700-normal.woff2","fonts/manrope-latin-400-normal.woff2","fonts/manrope-latin-600-normal.woff2","fonts/manrope-latin-800-normal.woff2"];
importScripts("js/data/audio-list.js");
self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(CORE);
    // দোয়ার অডিও — কোনোটি না পেলেও অ্যাপ বসে যাবে
    await Promise.all((self.DUA_AUDIO_LIST||[]).map(f => c.add("audio/"+f).catch(()=>{})));
    self.skipWaiting();
  })());
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("sathi-v") && k !== VERSION) await caches.delete(k);
    self.clients.claim();
  })());
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.includes("/audio/")) return;          // অডিও অ্যাপ নিজে সামলায়
  if (u.pathname.includes("/download/")) return;       // APK সরাসরি সার্ভার থেকে
  e.respondWith((async () => {
    const hit = await caches.match(e.request, {ignoreSearch:true});
    if (hit) return hit;
    try { return await fetch(e.request) } catch (err) {
      if (e.request.mode === "navigate") return caches.match("index.html");
      throw err;
    }
  })());
});
