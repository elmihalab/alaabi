// يخزّن الألعاب لتشتغل بدون نت بعد أول فتحة
const C='alaabi-v38';
const FILES=['./','index.html','tatfi.html','football.html','horror.html','tatfi-icon.png','football-icon.png','horror-icon.png','kontar.html','kontar-icon.png','jokhdar.html','jokhdar-icon.png','hurub.html','hurub-icon.png','hurub-map-s.webp','manifest.json'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k.startsWith('alaabi')).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{ const req=e.request; if(req.method!=='GET') return; const u=new URL(req.url);
  const font=/(fonts\.(googleapis|gstatic)|cdn\.jsdelivr\.net)$/.test(u.hostname);
  if(u.origin!==location.origin && !font) return;
  if(u.origin===location.origin && u.pathname.includes('/mahfaz/')) return;
  const net=fetch(req).then(r=>{ if(r && (r.ok||r.type==='opaque')){ const cp=r.clone(); caches.open(C).then(c=>c.put(req,cp)); } return r; });
  const hit=caches.match(req,{ignoreSearch:!font});
  // الصور والخطوط من المخزن فورًا وتُحدَّث في الخلفية، والصفحات من النت فإن تأخر ثانية ونصفًا فمن المخزن
  if(font || /\.(webp|png|jpe?g|svg|woff2?)$/.test(u.pathname)){ net.catch(()=>{}); e.respondWith(hit.then(m=>m||net)); return; }
  const slow=new Promise(r=>setTimeout(r,1500));
  e.respondWith(Promise.race([net.catch(()=>null),slow]).then(r=>r||hit.then(m=>m||net.catch(()=>req.mode==='navigate'?caches.match('index.html'):undefined))));
});
