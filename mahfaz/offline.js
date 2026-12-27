/* «المحفظ» بلا إنترنت: تنزيل التلاوات والاستماع إليها من الجهاز، والتسميع بالصوت على الجهاز نفسه */
window.MHOff=(()=>{
'use strict';
const AC='mahfaz-audio',VC='mahfaz-voice-2',$=s=>document.querySelector(s),pad3=n=>String(n).padStart(3,'0');
const HAS='caches' in window&&'serviceWorker' in navigator&&window.isSecureContext;
const EA='https://everyayah.com/data/';
/* كل قارئ: [مجلد النسخة الأصغر، بايت لكل حرف في الأصل، وفي الأصغر] — الأحجام تقديرية قيست على ٤٥ آية */
const REC={MaherAlMuaiqly128kbps:['Maher_AlMuaiqly_64kbps',3571,1806],Husary_128kbps:['Husary_64kbps',7795,3874],Husary_Muallim_128kbps:[0,8210],Husary_128kbps_Mujawwad:['Husary_Mujawwad_64kbps',9744,5112],Minshawy_Murattal_128kbps:[0,4830],Minshawy_Mujawwad_192kbps:['Minshawy_Mujawwad_64kbps',14554,5169],Abdul_Basit_Murattal_192kbps:['Abdul_Basit_Murattal_64kbps',8059,2702],Alafasy_128kbps:['Alafasy_64kbps',5163,2597],'Abdurrahmaan_As-Sudais_192kbps':['Abdurrahmaan_As-Sudais_64kbps',5620,1874],'Saood_ash-Shuraym_128kbps':['Saood_ash-Shuraym_64kbps',3144,1587],Ghamadi_40kbps:[0,1321],'Yasser_Ad-Dussary_128kbps':[0,4362],Muhammad_Ayyoub_128kbps:['Muhammad_Ayyoub_64kbps',5600,2815],Hudhaify_128kbps:['Hudhaify_64kbps',5332,2625],'Abu_Bakr_Ash-Shaatree_128kbps':['Abu_Bakr_Ash-Shaatree_64kbps',4301,2203],Nasser_Alqatami_128kbps:[0,3304],Abdullah_Basfar_192kbps:['Abdullah_Basfar_64kbps',7784,2598],Muhammad_Jibreel_128kbps:['Muhammad_Jibreel_64kbps',4483,2251]};
let B=null,LEN=null;                       // B جسر إلى دوال التطبيق، LEN أحرف كل آية
const have=new Map(),ref=g=>pad3(B.sura(g))+pad3(B.aya(g));
const set=r=>{if(!have.has(r))have.set(r,new Set());return have.get(r)};
const key=(r,k)=>new URL(`a/${r}/${k}.mp3`,location.href).href;
const ready=(async()=>{if(!HAS)return;try{for(const q of await(await caches.open(AC)).keys()){const m=/\/a\/([^/]+)\/(\d{6})\.mp3$/.exec(q.url);if(m)set(decodeURIComponent(m[1])).add(m[2])}}catch(e){}})();
/* الصفحة تحت خدمة المحفظ نفسه، لا خدمة الموقع الذي يحتويه */
const own=()=>{const c=HAS&&navigator.serviceWorker.controller;return !!c&&c.scriptURL===new URL('sw.js',location.href).href};
const saved=(r,g)=>have.has(r)&&have.get(r).has(ref(g));
/* عنوان الآية: من الجهاز إن كانت محفوظة، وإلا من الإنترنت */
const url=(r,g)=>saved(r,g)&&own()?`a/${r}/${ref(g)}.mp3`:`${EA}${r}/${ref(g)}.mp3`;
/* احتياط: إن لم يقبل المتصفح الصوت من الخدمة الخلفية نقرؤه من الجهاز مباشرة */
const blobURL=async(r,g)=>{const h=HAS&&await(await caches.open(AC)).match(key(r,ref(g)));return h?URL.createObjectURL(await h.blob()):null};
async function prep(){if(!LEN){const t=await B.search();LEN=t.map(x=>x.replace(/[^\u0621-\u064a]/g,'').length)}}
const mb=b=>{const m=b/1048576;return m>=1000?B.AR((m/1024).toFixed(1)).replace('.','٫')+' غيغابايت':B.AR(m<10?Math.max(.1,m).toFixed(1):Math.round(m)).replace('.','٫')+' ميغابايت'};
const est=(r,a,b,light)=>{const q=REC[r]||[0,4000];let n=0;for(let g=a;g<=b;g++)n+=LEN[g-1];return n*(light&&q[0]?q[2]:q[1])};
/* ===== تنزيل التلاوة ===== */
/* ينزل ملفًا. لا مهلة ما دام يصل منه شيء، فالإنترنت البطيء لا يُعدّ انقطاعًا */
const LIVE=new Set();
async function get1(u,idle=25000,on,sig){const c=new AbortController(),end=()=>c.abort();LIVE.add(c);if(sig)sig.addEventListener('abort',end);let t;const beat=()=>{clearTimeout(t);t=setTimeout(()=>c.abort(),idle)};beat();
  try{const r=await fetch(u,{signal:c.signal});if(r.status===404)return null;if(!r.ok)throw new Error(r.status);const rd=r.body.getReader(),a=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;a.push(value);n+=value.length;beat();if(on)on(n)}
    const w=+r.headers.get('content-length');if(n<500||(w&&!r.headers.get('content-encoding')&&n<w))throw new Error('short');const x=new Uint8Array(n);let o=0;for(const v of a){x.set(v,o);o+=v.length}return x.buffer}
  finally{clearTimeout(t);LIVE.delete(c);if(sig)sig.removeEventListener('abort',end)}}
/* انتظار قبل إعادة المحاولة، ويُقطع فور عودة الإنترنت أو الرجوع إلى التطبيق */
const pause=ms=>new Promise(ok=>{const f=()=>{clearTimeout(t);removeEventListener('online',f);document.removeEventListener('visibilitychange',v);ok()},v=()=>{if(document.visibilityState==='visible')f()},t=setTimeout(f,ms);addEventListener('online',f);document.addEventListener('visibilitychange',v)});
/* الآيفون يجمّد التنزيل حين يُترك التطبيق: عند الرجوع يُترك ما تجمّد ويُطلب من جديد */
{let h=0;document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')h=Date.now();else if(h&&Date.now()-h>4000){h=0;for(const c of[...LIVE])c.abort()}})}
/* قائمة التنزيل محفوظة على الجهاز: لا تنتهي إلا بالاكتمال أو بزر «إيقاف»، وتُكمل وحدها بعد إغلاق التطبيق */
let job=null;const QK='mz-q',qget=()=>{try{return JSON.parse(localStorage.getItem(QK)||'[]')}catch(e){return[]}},qset=q=>q.length?localStorage.setItem(QK,JSON.stringify(q)):localStorage.removeItem(QK);
const ALLR=()=>B.RECITERS.map(x=>x[0]),who=r=>r==='*'?ALLR():[r],lite=r=>B.ST.light!==false&&REC[r]&&REC[r][0];
// البسملة في أول السور هي الآية الأولى من الفاتحة
const need=(r,a,b)=>{const o=[];if(!saved(r,1))o.push([r,1]);for(let g=a;g<=b;g++)if(g!==1&&!saved(r,g))o.push([r,g]);return o};
async function download(r,a,b,name,on){
  await prep();const todo=who(r).flatMap(x=>need(x,a,b));
  if(!todo.length){B.toast('محفوظة كلها على جهازك ✓');return}
  if(navigator.onLine===false&&!on){B.toast('التنزيل يحتاج الإنترنت، وبعده يعمل من غيره');return}
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
  try{const s=await navigator.storage.estimate(),z=todo.reduce((n,[x,g])=>n+est(x,g,g,lite(x)),0);if(s.quota&&s.quota-s.usage<z*1.05){B.toast(`يحتاج نحو ${mb(z)}، والمتاح في جهازك نحو ${mb(Math.max(0,s.quota-s.usage))}`,6000);return}}catch(e){}
  const q=qget();if(!q.some(x=>x.r===r&&x.a===a&&x.b===b)){q.push({r,a,b,n:name});qset(q)}
  if(job){if(!on){B.toast('أُضيفت إلى قائمة التنزيل، وتبدأ بعد الحالي');draw();return}job.on=on;while(job)await new Promise(k=>setTimeout(k,500));return}
  await run(on)}
async function run(on){
  if(job||!HAS)return;await Promise.all([ready,prep()]);if(job)return;let msg='';
  for(let q=qget();q.length;q=qget()){const{r,a,b,n}=q[0],todo=who(r).flatMap(x=>need(x,a,b)),j=job={r,name:n+(r==='*'?' بكل الأصوات':''),n:todo.length,done:0,fail:0,on,stop:false,full:false,wait:false,back:0,more:q.length-1};draw();B.wake();
    for(const x of who(r))fetch('wt/'+x+'.json').catch(()=>{});   // توقيت الكلمات لإضاءتها دون إنترنت
    const c=await caches.open(AC);
    const work=async()=>{while(todo.length&&!j.stop){const it=todo.shift(),[x,g]=it,k=ref(g),l=lite(x);try{
        const d=(l&&await get1(`${EA}${l}/${k}.mp3`))||await get1(`${EA}${x}/${k}.mp3`);if(!d){j.fail++;continue}
        await c.put(key(x,k),new Response(d,{headers:{'content-type':'audio/mpeg','content-length':String(d.byteLength)}}));set(x).add(k);j.done++;j.back=0;j.wait=false;
      }catch(e){if(e&&e.name==='QuotaExceededError'){j.full=j.stop=true;break}
        // رفضه الموقع مرارًا (لا انقطاع): يُترك
        if(e&&/^(\d+|short)$/.test(e.message)&&(it[2]=(it[2]||0)+1)>6){j.fail++;continue}
        todo.unshift(it);if(j.stop)break;j.back=Math.min(j.back+1,8);j.wait=j.back>2||navigator.onLine===false;bar();await pause(navigator.onLine===false?20000:700*j.back+Math.random()*600)}
      bar();if(j.on)j.on(j.done,j.n,j.wait)}};
    await Promise.all(Array.from({length:12},work));
    msg=j.full?'امتلأت مساحة الجهاز، فتوقّف التنزيل. ما نزل محفوظ.':j.stop?'أوقفتَ التنزيل. ما نزل محفوظ.':j.fail?`نزلت ${n}، وبقيت ${B.AR(j.fail)} آية غير متاحة`:`حُفظت ${n} ${r==='*'?'بكل الأصوات':'بصوت '+B.recName(r)} ✓`;
    if(j.stop){qset([]);break}qset(qget().filter(x=>!(x.r===r&&x.a===a&&x.b===b)));B.toast(msg,4500);msg=''}
  job=null;B.wake();if(msg)B.toast(msg,4500);draw()}
async function remove(r0,a,b){const c=await caches.open(AC);for(const r of who(r0))for(let g=a;g<=b;g++){const k=ref(g);if(set(r).has(k)&&!(g===1&&b!==6236)){await c.delete(key(r,k));set(r).delete(k)}}draw()}
/* ===== الصفحة ===== */
let tab='surah',all=false;const cur=()=>all?'*':B.ST.reciter;
const count=(r0,a,b)=>{let n=0;for(const r of who(r0)){const s=have.get(r);if(s)for(let g=a;g<=b;g++)if(s.has(ref(g)))n++}return n};
const size=(r0,a,b)=>who(r0).reduce((n,r)=>n+est(r,a,b,B.ST.light!==false),0);
const row=(i,t,a,b)=>{const r=cur(),n=count(r,a,b),tot=(b-a+1)*who(r).length,full=n===tot,some=n>(a===1?who(r).length:0),wait=qget().some(x=>x.r===r&&x.a===a&&x.b===b);
  return`<div class="row" style="cursor:default"><span class="mid"><div class="t1">${t}</div><div class="t2">${full?'محفوظة على جهازك ✓':(some?`محفوظ ${B.AR(n)} من ${B.AR(tot)} · `:'')+'نحو '+mb(size(r,a,b))}</div></span><button class="btn ${full?'':'pri'}" style="flex:none;min-width:84px;min-height:44px" ${wait&&!full?'disabled':''} data-off="${full?'del':'get'}" data-a1="${a}" data-b1="${b}" data-nm="${t}">${full?'حذف':wait?'ينزل…':some?'إكمال':'تنزيل'}</button></div>`};
function bar(){const j=job,x=$('#offJob');if(!x)return;x.style.display=j?'':'none';if(!j)return;$('#offJobT').textContent=`${j.name}: ${B.AR(j.done)} من ${B.AR(j.n)} آية${j.more?` · بعدها ${B.AR(j.more)}`:''}${j.wait?' · بانتظار الإنترنت، ويُكمل وحده':''}`;$('#offJobB').style.width=(100*j.done/j.n).toFixed(1)+'%'}
function draw(){const L=$('#offList');if(!L)return;const r=cur(),M=B.META;let h='';
  document.querySelectorAll('[data-otab]').forEach(b=>b.classList.toggle('on',b.dataset.otab===tab));
  if(tab==='all')h=row(0,'القرآن كاملًا',1,6236);
  else if(tab==='juz')for(let i=1;i<=30;i++){const[a,b]=B.juz(i);h+=row(i,'الجزء '+B.AR(i),a,b)}
  else{let g=1;M.surahs.forEach((s,i)=>{h+=row(i,'سورة '+s[0],g,g+s[1]-1);g+=s[1]})}
  L.innerHTML=h;const l=$('#offLight');if(l)l.style.display=r==='*'||REC[r]&&REC[r][0]?'':'none';bar();voiceUI()}
async function open(){
  B.panel('العمل دون إنترنت',HAS?`
    <div class="set-g"><h3>صفحات المصحف</h3><div class="list" style="padding:12px"><div id="embStat" style="font-size:13.5px;line-height:1.8">…</div><div class="prog"><i id="embBar"></i></div><button class="btn pri" id="embBtn" style="width:100%">حفظ صفحات المصحف على هذا الجهاز</button><div class="off-n">نحو ١٠٠ ميغابايت، مرة واحدة. وبغيرها تظهر الآيات دون إنترنت بخط أميري.</div></div></div>
    <div class="set-g"><h3>التسميع بصوتك</h3><div class="list" style="padding:12px"><div id="offV" style="font-size:13.5px;line-height:1.8"></div><div class="prog" id="offVP"><i id="offVB"></i></div><button class="btn pri" id="offVBtn" style="width:100%"></button><div class="off-n">يسمع تلاوتك ويكشف الكلمات معك وأنت بلا إنترنت، ولا يخرج صوتك من جهازك. ينبّهك إلى الكلمة الناقصة أو المختلفة، ولا يحكم على التجويد والحركات.</div></div></div>
    <div class="set-g"><h3>صوت الشيخ</h3><select class="sel" id="offRec"><option value="*" ${all?'selected':''}>كل المشايخ (${B.AR(B.RECITERS.length)} صوتًا)</option>${B.RECITERS.map(([k,n])=>`<option value="${k}" ${!all&&k===B.ST.reciter?'selected':''}>${n}</option>`).join('')}</select>
    <button class="sw-row" id="offLight" style="width:100%"><span class="lbl">نسخة أصغر حجمًا</span><span class="sw ${B.ST.light!==false?'on':''}"></span></button>
    <div id="offJob" class="list" style="padding:12px;display:none;position:sticky;top:0;z-index:2"><div id="offJobT" style="font-size:14px"></div><div class="prog"><i id="offJobB"></i></div><button class="btn" id="offStop" style="width:100%">إيقاف</button><div class="off-n">إن انقطع الإنترنت أو أُغلق التطبيق يُكمل وحده من مكانه. والآيفون لا ينزّل إلا والتطبيق مفتوح.</div></div>
    <div class="seg" style="margin:10px 0"><button data-otab="surah">سورة</button><button data-otab="juz">جزء</button><button data-otab="all">القرآن كاملًا</button></div>
    <div class="list" id="offList"><div class="row">…</div></div></div>`:'<div class="set-g"><p>هذا المتصفح لا يسمح بالحفظ على الجهاز. افتح المحفظ من Chrome أو Safari.</p></div>');
  if(!HAS)return;
  B.fonts();await Promise.all([ready,prep()]);draw();
  $('#offRec').onchange=e=>{all=e.target.value==='*';if(!all){B.ST.reciter=e.target.value;B.save();B.playerUI()}draw()};
  $('#offLight').onclick=()=>{B.ST.light=B.ST.light===false;B.save();$('#offLight .sw').classList.toggle('on',B.ST.light);draw()};
  $('#offStop').onclick=()=>{if(job)job.stop=true};
  document.querySelectorAll('[data-otab]').forEach(b=>b.onclick=e=>{e.stopPropagation();tab=b.dataset.otab;draw()});
  $('#offList').onclick=e=>{const b=e.target.closest('[data-off]');if(!b)return;const r=cur(),x=+b.dataset.a1,y=+b.dataset.b1;
    if(b.dataset.off==='get')download(r,x,y,b.dataset.nm);else if(b.dataset.sure)remove(r,x,y);else{b.dataset.sure=1;b.textContent='تأكيد الحذف'}};
}
/* ===== التسميع على الجهاز ===== */
/* النموذج ستّ قطع: تنزل معًا، وما نزل لا يُعاد إذا انقطع الإنترنت */
const PARTS=[0,1,2,3,4,5].map(i=>['m/asr1-'+i+'.bin',i<5?3900000:23174019-5*3900000]);
const VF=[...PARTS,['m/ort.wasm',10551547],['m/ort.js',57828],['m/ph-ref.json',713708],['asr-core.js?v=7',0],['asr-worker.js?v=7',0]],VT=VF.reduce((a,x)=>a+x[1],0);
let vjob=null,W=null,wait=null,vok=false;
const vkey=p=>new URL(p,location.href).href;
const vready=(async()=>{if(!HAS)return;try{caches.delete('mahfaz-voice-1');const c=await caches.open(VC);
  // من نزّله قطعة واحدة في إصدار سابق لا ينزّله ثانية
  {const u=vkey('m/asr.bin'),h=await c.match(u);if(h){const b=await h.blob();if(b.size===23174019)for(let i=0;i<6;i++)await c.put(vkey(PARTS[i][0]),new Response(b.slice(i*3900000,(i+1)*3900000)));await c.delete(u)}}
  const a=await Promise.all(VF.map(f=>c.match(vkey(f[0]))));vok=a.every(Boolean);
  // نزل النموذج في نسخة سابقة: يكفي تحديث الملفين الصغيرين
  if(!vok&&a.every((x,i)=>x||!VF[i][1])){for(const f of VF)if(!f[1]){const r=await fetch(f[0]);if(!r.ok)return;await c.put(vkey(f[0]),r)}vok=true}
  }catch(e){}})();
function voiceUI(){const t=$('#offV');if(!t)return;const b=$('#offVBtn');$('#offVP').style.display=vjob?'':'none';
  if(vjob){t.textContent=`جارٍ التنزيل: ${B.AR(Math.min(99,Math.round(100*vjob.got/VT)))}٪`;$('#offVB').style.width=(100*vjob.got/VT)+'%';b.textContent='إيقاف';b.className='btn'}
  else if(vok){t.textContent='محفوظ على جهازك، ويعمل دون إنترنت ✓';b.textContent=b.dataset.sure?'تأكيد الحذف':'حذف';b.className='btn'}
  else{t.textContent='ينزل مرة واحدة: نحو '+mb(VT);b.textContent='تنزيل';b.className='btn pri'}
  b.onclick=()=>{if(vjob){vjob.c.abort();return}if(!vok){voiceGet();return}if(!b.dataset.sure){b.dataset.sure=1;voiceUI();return}delete b.dataset.sure;localStorage.setItem('mz-vno','1');caches.delete(VC).then(()=>{vok=false;if(W){W.terminate();W=null}voiceUI()})}}
async function voiceGet(on,quiet){
  if(!quiet)localStorage.removeItem('mz-vno');
  if(vok)return true;if(vjob)return vjob.p;
  if(navigator.onLine===false){B.toast('التنزيل يحتاج الإنترنت مرة واحدة');return false}
  const j=vjob={got:0,c:new AbortController()};voiceUI();
  j.p=(async()=>{try{const c=await caches.open(VC);
    const todo=[...VF],n={},sum=()=>{j.got=Object.values(n).reduce((a,x)=>a+x,0);voiceUI();if(on)on(j.got/VT)};
    const work=async()=>{while(todo.length){const[p,z]=todo.shift();if(await c.match(vkey(p))){n[p]=z;continue}
      for(let i=1;;i++){try{n[p]=0;const d=await get1(p,25000,k=>{n[p]=Math.min(k,z);sum()},j.c.signal);if(!d||z&&d.byteLength!==z)throw new Error('size');
          await c.put(vkey(p),new Response(d));break}
        catch(e){const http=e&&/^(\d+|size|short)$/.test(e.message);if(j.c.signal.aborted||(e&&e.name==='QuotaExceededError')||http&&i>=5){todo.length=0;throw e}await pause(navigator.onLine===false?20000:Math.min(12000,1000*i))}}}};
    await Promise.all([work(),work(),work(),work()]);
    vok=true;try{navigator.storage.persist()}catch(e){}return true}
  catch(e){if(j.c.signal.aborted)localStorage.setItem('mz-vno','1');if(!quiet||j.c.signal.aborted)B.toast(j.c.signal.aborted?'أُوقف التنزيل':e&&e.name==='QuotaExceededError'?'مساحة الجهاز لا تكفي':'انقطع التنزيل، تأكّد من الإنترنت وأعد المحاولة',4500);return false}
  finally{vjob=null;voiceUI()}})();return j.p}
/* ينزل وحده في الخلفية، إلا إذا أوقفه صاحبه أو حذفه. وما انقطع يُكمل حين يعود الإنترنت */
const voiceAuto=async()=>{await vready;if(HAS&&!vok&&!vjob&&!localStorage.getItem('mz-vno')&&navigator.onLine!==false){try{const q=await navigator.storage.estimate();if(q.quota&&q.quota-q.usage<6e7)return}catch(e){}await voiceGet(null,true)}};
addEventListener('online',()=>setTimeout(voiceAuto,2000));
function engine(){if(wait)return wait;return wait=(async()=>{
  const c=await caches.open(VC),g=async p=>{const r=await c.match(vkey(p));if(!r){vok=false;throw new Error('missing')}return r};
  const js=[];for(const p of['m/ort.js','asr-core.js?v=7','asr-worker.js?v=7'])js.push(await(await g(p)).text(),'\n;\n');
  const[wasm,...bs]=await Promise.all(['m/ort.wasm',...PARTS.map(x=>x[0])].map(async p=>(await g(p)).arrayBuffer()));
  const all=new Uint8Array(23174019);{let o=0;for(const b of bs){all.set(new Uint8Array(b),o);o+=b.byteLength}if(o!==all.length)throw new Error('missing')}const asr=all.buffer;
  const w=new Worker(URL.createObjectURL(new Blob(js,{type:'text/javascript'})));
  await new Promise((ok,no)=>{const t=setTimeout(()=>no(new Error('slow')),90000);w.onerror=e=>{clearTimeout(t);no(new Error(e.message))};w.onmessage=e=>{clearTimeout(t);e.data.t==='ready'?ok():no(new Error(e.data.m))};w.postMessage({t:'load',asr,wasm},[asr,wasm])});
  W=w;return w})().catch(e=>{wait=null;throw e})}
/* لفظ المصحف حرفًا حرفًا، للمقارنة: من الجهاز إن نزل، وإلا من الموقع */
const refText=async()=>{const h=HAS&&await(await caches.open(VC)).match(vkey('m/ph-ref.json'));const r=h||await fetch('m/ph-ref.json');if(!r.ok)throw new Error(r.status);return r.json()};
/* الميكروفون */
const CAP="registerProcessor('mz-cap',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(1024);this.n=0}process(i){const x=i[0]&&i[0][0];if(x)for(let k=0;k<x.length;k++){this.b[this.n++]=x[k];if(this.n===1024){this.port.postMessage(this.b,[this.b.buffer]);this.b=new Float32Array(1024);this.n=0}}return true}})";
let mic=null,gen=0;
async function listen(cb){
  const D=navigator.mediaDevices;if(!D||!D.getUserMedia)throw Object.assign(new Error('nomedia'),{name:'NoMedia'});
  // الصوت والإذن داخل اللمسة نفسها، لأن الآيفون يشترط ذلك
  const X=window.AudioContext||window.webkitAudioContext,mk=()=>{let c;try{c=new X({sampleRate:16000})}catch(e){c=new X()}try{const p=c.resume();if(p)p.catch(()=>{})}catch(e){}return c};
  let ctx=mk(),st;
  try{try{st=await D.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}catch(e){if(e&&/NotAllowed|Security|NotFound/.test(e.name))throw e;st=await D.getUserMedia({audio:true})}}catch(e){ctx.close().catch(()=>{});throw e}
  const me={g:++gen,got:0,doubt(id,at,min){if(W)W.postMessage({t:'doubt',g:this.g,id,at,min})},stop(){if(this.off)return;this.off=true;clearInterval(dog);unplug();st.getTracks().forEach(t=>t.stop());ctx.close().catch(()=>{});if(W)W.postMessage({t:'stop',g:this.g});if(mic===me)mic=null}};
  mic=me;let nodes=[],pend=[],pos=0,last=0,quiet=0,since=Date.now(),old=false,tries=0;
  const unplug=()=>{nodes.forEach(n=>{try{if(n.port)n.port.onmessage=null;n.onaudioprocess=null;n.disconnect()}catch(e){}});nodes=[]};
  const send=a=>{if(W&&pend===null)W.postMessage({t:'pcm',g:me.g,a},[a.buffer]);else if(pend){pend.push(a);if(pend.length>400)pend.shift()}};
  const take=(x,rate)=>{if(me.off)return;me.got++;let r=0;for(let i=0;i<x.length;i++)r+=x[i]*x[i];r=Math.sqrt(r/x.length);
    if(r>.0004)quiet=0;else quiet+=x.length/rate;cb({t:'lvl',v:Math.min(1,Math.max(0,(20*Math.log10(r+1e-6)+62)/46)),quiet});
    if(rate===16000){send(new Float32Array(x));return}
    const k=rate/16000,o=[];for(;pos<x.length;pos+=k){const i=Math.floor(pos),f=pos-i,a=i?x[i-1]:last;o.push(a+(x[i]-a)*f)}pos-=x.length;last=x[x.length-1];send(Float32Array.from(o))};
  const plug=async()=>{unplug();const rate=ctx.sampleRate;let src;try{src=ctx.createMediaStreamSource(st)}catch(e){const o=ctx;ctx=new X();o.close().catch(()=>{});return plug()}
    const lp=ctx.createBiquadFilter(),mute=ctx.createGain();lp.type='lowpass';lp.frequency.value=Math.min(7400,rate*.46);mute.gain.value=0;let n=null;
    if(ctx.audioWorklet&&!old)try{const u=URL.createObjectURL(new Blob([CAP],{type:'text/javascript'}));await ctx.audioWorklet.addModule(u);URL.revokeObjectURL(u);n=new AudioWorkletNode(ctx,'mz-cap');n.port.onmessage=e=>take(e.data,rate)}catch(e){n=null}
    if(!n){n=ctx.createScriptProcessor(2048,1,1);n.onaudioprocess=e=>take(e.inputBuffer.getChannelData(0),rate)}
    if(rate>16000){src.connect(lp);lp.connect(n)}else src.connect(n);n.connect(mute);mute.connect(ctx.destination);nodes=[src,lp,n,mute]};
  // إن لم يصل صوت أصلًا أعدنا التوصيل بطريقة أخرى قبل أن نقول «متوقف»
  const dog=setInterval(async()=>{if(me.off)return;if(ctx.state!=='running')ctx.resume().catch(()=>{});
    if(me.got!==me.seen){me.seen=me.got;since=Date.now();return}if(Date.now()-since<1800)return;since=Date.now();
    if(tries++<2){old=tries===2||old;const o=ctx;ctx=tries===1?mk():new X();o.close().catch(()=>{});try{await ctx.resume()}catch(e){}pos=0;await plug().catch(()=>{})}else{me.stop();cb({t:'silent'})}},600);
  st.getAudioTracks()[0].onended=()=>{if(!me.off){me.stop();cb({t:'ended'})}};
  try{await plug();cb({t:'mic'});const w=await engine();if(me.off)return me;w.onerror=()=>{};w.onmessage=e=>{if(e.data.g===me.g)cb(e.data)};w.postMessage({t:'start',g:me.g});for(const a of pend)w.postMessage({t:'pcm',g:me.g,a},[a.buffer]);pend=null}catch(e){me.stop();throw e}
  return me}
return{init(b){B=b},own,url,blobURL,saved,open,ready,vready,voiceGet,voiceAuto,get:(a,b,n)=>download(B.ST.reciter,a,b,n),getAll:(on,every)=>download(every?'*':B.ST.reciter,1,6236,'القرآن كاملًا',on),resume:()=>{if(qget().length)run()},get queued(){return qget().length},stopAll(){if(job)job.stop=true;if(vjob)vjob.c.abort()},whole:async every=>{await ready;await prep();const r=every?'*':B.ST.reciter;return{n:count(r,1,6236),all:6236*who(r).length,size:mb(size(r,1,6236))}},get getting(){return vjob?Math.min(99,Math.round(100*vjob.got/VT)):null},get busy(){return !!job},listen,refText,warm:()=>{if(vok)engine().catch(()=>{})},HAS,get voice(){return vok},get size(){return mb(VT)},LISTENING:()=>!!mic};
})();
