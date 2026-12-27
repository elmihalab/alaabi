// «المحفظ»: يفتح بلا نت، ويقرأ تلاوة الشيخ المحفوظة من الجهاز
const C='mahfaz-app-5',A='mahfaz-audio';
const V='?v=5',FILES=['./','offline.js'+V,'session.js'+V,'hdr.woff2','icon.png','icon-192.png','icon-512.png','manifest.json'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())); });
// نسخة جديدة: تُحذف القديمة، وتُفتح الصفحات المفتوحة من جديد لأن تطبيق الآيفون يبقى على القديمة أيامًا. الصفحات الأحدث تحدّث نفسها (app-5 وما بعدها)
self.addEventListener('activate',e=>{ e.waitUntil((async()=>{
  const old=(await caches.keys()).filter(k=>(k.startsWith('mahfaz-app-')||/^mahfaz-v\d+$/.test(k))&&k!==C), stale=old.some(k=>!/^mahfaz-app-([5-9]|\d\d)/.test(k));
  await Promise.all(old.map(k=>caches.delete(k))); await self.clients.claim();
  if(stale) for(const c of await self.clients.matchAll({type:'window'})) c.navigate(c.url.split('#')[0]).catch(()=>{});   // بلا انتظار، وإلا توقّف كلٌّ ينتظر الآخر
})()); });
// الآيفون يطلب الصوت قطعًا، فلا بد من الرد بالقطعة المطلوبة
async function audio(req){
  const hit=await (await caches.open(A)).match(req.url); if(!hit) return new Response(null,{status:404});
  const b=await hit.arrayBuffer(), n=b.byteLength, h={'content-type':'audio/mpeg','accept-ranges':'bytes'};
  const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range')||'');
  if(!m||(!m[1]&&!m[2])) return new Response(b,{headers:{...h,'content-length':String(n)}});
  let s=m[1]?+m[1]:Math.max(0,n-+m[2]), z=m[1]&&m[2]?Math.min(+m[2],n-1):n-1;
  if(s>=n||s>z) return new Response(null,{status:416,headers:{'content-range':'bytes */'+n}});
  return new Response(b.slice(s,z+1),{status:206,headers:{...h,'content-length':String(z-s+1),'content-range':`bytes ${s}-${z}/${n}`}});
}
self.addEventListener('fetch',e=>{ const r=e.request; if(r.method!=='GET') return; const u=new URL(r.url), base=new URL('./',location.href).pathname;
  if(u.origin!==location.origin||!u.pathname.startsWith(base)) return; const p=u.pathname.slice(base.length);
  if(p.startsWith('a/')){ e.respondWith(audio(r)); return; }
  if(p.startsWith('wt/')){ e.respondWith((async()=>{ const c=await caches.open(A), h=await c.match(r.url); if(h) return h; const x=await fetch(r); if(x.ok) await c.put(r.url,x.clone()); return x; })()); return; }
  if(p.startsWith('f/')||p.startsWith('m/')||p==='sw.js') return;
  const key=r.mode==='navigate'?new URL('./',location.href).href:r;
  // المحفوظ أولًا فيفتح فورًا، ثم يُحدَّث في الخلفية للمرة القادمة
  e.respondWith((async()=>{ const c=await caches.open(C), hit=await c.match(key);
    const net=fetch(key,{cache:'no-cache'}).then(async x=>{ if(x&&x.ok&&!x.redirected) await c.put(key,x.clone()); return x; });
    if(hit){ e.waitUntil(net.catch(()=>{})); return hit; }
    return net; })());
});
