// يخزّن الألعاب لتشتغل بدون نت بعد أول فتحة
const C='alaabi-v24';
const FILES=['./','index.html','tatfi.html','football.html','horror.html','tatfi-icon.png','football-icon.png','horror-icon.png','kontar.html','kontar-icon.png','jokhdar.html','jokhdar-icon.png','tukhum.html','tukhum-icon.png','manifest.json'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k.startsWith('alaabi')).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{ const req=e.request; if(req.method!=='GET') return; const u=new URL(req.url);
  const font=/(fonts\.(googleapis|gstatic)|cdn\.jsdelivr\.net)$/.test(u.hostname);
  if(u.origin!==location.origin && !font) return;
  if(u.origin===location.origin && u.pathname.includes('/mahfaz/')) return;
  e.respondWith(fetch(req).then(r=>{ if(r && (r.ok||r.type==='opaque')){ const cp=r.clone(); caches.open(C).then(c=>c.put(req,cp)); } return r; })
    .catch(()=>caches.match(req,{ignoreSearch:true}).then(m=>m||(req.mode==='navigate'?caches.match('index.html'):undefined))));
});
