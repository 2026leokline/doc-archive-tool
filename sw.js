const C='doc-archive-v4';const ASSETS=['.','index.html','manifest.json','css/style.css','js/app.js','js/db.js','js/parser.js','js/archive.js','js/export.js','lib/jszip.min.js','lib/pdf.min.js','lib/pdf.worker.min.js','lib/xlsx.full.min.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request))));
