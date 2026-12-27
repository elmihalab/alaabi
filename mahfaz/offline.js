/* «المحفظ» بلا إنترنت: تنزيل التلاوات والاستماع إليها من الجهاز، والتسميع بالصوت على الجهاز نفسه */
window.MHOff=(()=>{
'use strict';
const AC='mahfaz-audio',VC='mahfaz-voice-1',$=s=>document.querySelector(s),pad3=n=>String(n).padStart(3,'0');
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
let job=null;
async function pull(u,tries=3){for(let i=1;;i++){try{const c=new AbortController(),t=setTimeout(()=>c.abort(),60000);try{const r=await fetch(u,{signal:c.signal});if(r.status===404)return null;if(!r.ok)throw new Error(r.status);const b=await r.arrayBuffer();if(b.byteLength<500)throw new Error('short');return b}finally{clearTimeout(t)}}catch(e){if(i>=tries)throw e;await new Promise(r=>setTimeout(r,800*i))}}}
async function download(r,a,b,name){
  if(job){B.toast('انتظر حتى ينتهي التنزيل الحالي أو أوقفه');return}
  if(navigator.onLine===false){B.toast('التنزيل يحتاج الإنترنت، وبعده يعمل من غيره');return}
  const todo=[],light=B.ST.light!==false&&REC[r]&&REC[r][0];
  // البسملة في أول السور هي الآية الأولى من الفاتحة
  if(!saved(r,1))todo.push(1);for(let g=a;g<=b;g++)if(g!==1&&!saved(r,g))todo.push(g);
  if(!todo.length){B.toast('محفوظة كلها على جهازك ✓');return}
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
  try{const s=await navigator.storage.estimate();if(s.quota&&s.quota-s.usage<est(r,a,b,light)*1.05){B.toast('المساحة الفارغة في جهازك لا تكفي',4500);return}}catch(e){}
  if(job)return;const j=job={r,name,n:todo.length,done:0,fail:0,stop:false,full:false};draw();
  fetch('wt/'+r+'.json').catch(()=>{});   // توقيت الكلمات لإضاءتها دون إنترنت
  const c=await caches.open(AC);
  const work=async()=>{while(todo.length&&!j.stop){const g=todo.shift(),k=ref(g);try{
      const x=(light&&await pull(`${EA}${light}/${k}.mp3`))||await pull(`${EA}${r}/${k}.mp3`);if(!x)throw new Error('404');
      await c.put(key(r,k),new Response(x,{headers:{'content-type':'audio/mpeg','content-length':String(x.byteLength)}}));set(r).add(k);j.done++;
    }catch(e){if(e&&e.name==='QuotaExceededError'){j.full=j.stop=true}else{j.fail++;if(j.fail>=12&&j.fail>j.done)j.stop=j.net=true}}
    bar()}};
  await Promise.all([1,2,3,4,5].map(work));job=null;
  B.toast(j.full?'امتلأت مساحة الجهاز، فتوقّف التنزيل. ما نزل محفوظ.':j.net?'انقطع الإنترنت. ما نزل محفوظ، وتستطيع الإكمال لاحقًا.':j.stop?'أوقفتَ التنزيل. ما نزل محفوظ.':j.fail?`بقيت ${B.AR(j.fail)} آية لم تنزل، اضغط «إكمال»`:`حُفظت ${name} بصوت ${B.recName(r)} ✓`,4500);draw();
}
async function remove(r,a,b){const c=await caches.open(AC);for(let g=a;g<=b;g++){const k=ref(g);if(set(r).has(k)&&!(g===1&&b!==6236)){await c.delete(key(r,k));set(r).delete(k)}}draw()}
/* ===== الصفحة ===== */
let tab='surah';
const count=(r,a,b)=>{let n=0;const s=have.get(r);if(s)for(let g=a;g<=b;g++)if(s.has(ref(g)))n++;return n};
const row=(i,t,a,b)=>{const r=B.ST.reciter,n=count(r,a,b),all=b-a+1,full=n===all;
  return`<div class="row" style="cursor:default"><span class="mid"><div class="t1">${t}</div><div class="t2">${full?'محفوظة على جهازك ✓':(n>(a===1?1:0)?`محفوظ ${B.AR(n)} من ${B.AR(all)} · `:'')+'نحو '+mb(est(r,a,b,B.ST.light!==false))}</div></span><button class="btn ${full?'':'pri'}" style="flex:none;min-width:84px;min-height:44px" data-off="${full?'del':'get'}" data-a1="${a}" data-b1="${b}" data-nm="${t}">${full?'حذف':n>(a===1?1:0)?'إكمال':'تنزيل'}</button></div>`};
function bar(){const j=job,x=$('#offJob');if(!x)return;x.style.display=j?'':'none';if(!j)return;$('#offJobT').textContent=`${j.name}: ${B.AR(j.done)} من ${B.AR(j.n)} آية`;$('#offJobB').style.width=(100*j.done/j.n).toFixed(1)+'%'}
function draw(){const L=$('#offList');if(!L)return;const r=B.ST.reciter,M=B.META;let h='';
  document.querySelectorAll('[data-otab]').forEach(b=>b.classList.toggle('on',b.dataset.otab===tab));
  if(tab==='all')h=row(0,'القرآن كاملًا',1,6236);
  else if(tab==='juz')for(let i=1;i<=30;i++){const[a,b]=B.juz(i);h+=row(i,'الجزء '+B.AR(i),a,b)}
  else{let g=1;M.surahs.forEach((s,i)=>{h+=row(i,'سورة '+s[0],g,g+s[1]-1);g+=s[1]})}
  L.innerHTML=h;const l=$('#offLight');if(l)l.style.display=REC[r]&&REC[r][0]?'':'none';bar();voiceUI()}
async function open(){
  B.panel('العمل دون إنترنت',HAS?`
    <div class="set-g"><h3>صفحات المصحف</h3><div class="list" style="padding:12px"><div id="embStat" style="font-size:13.5px;line-height:1.8">…</div><div class="prog"><i id="embBar"></i></div><button class="btn pri" id="embBtn" style="width:100%">حفظ صفحات المصحف على هذا الجهاز</button><div class="off-n">نحو ١٠٠ ميغابايت، مرة واحدة. وبغيرها تظهر الآيات دون إنترنت بخط أميري.</div></div></div>
    <div class="set-g"><h3>التسميع بصوتك</h3><div class="list" style="padding:12px"><div id="offV" style="font-size:13.5px;line-height:1.8"></div><div class="prog" id="offVP"><i id="offVB"></i></div><button class="btn pri" id="offVBtn" style="width:100%"></button><div class="off-n">يسمع تلاوتك ويكشف الكلمات معك وأنت بلا إنترنت، ولا يخرج صوتك من جهازك. ينبّهك إلى الكلمة الناقصة أو المختلفة، ولا يحكم على التجويد والحركات.</div></div></div>
    <div class="set-g"><h3>صوت الشيخ</h3><select class="sel" id="offRec">${B.RECITERS.map(([k,n])=>`<option value="${k}" ${k===B.ST.reciter?'selected':''}>${n}</option>`).join('')}</select>
    <button class="sw-row" id="offLight" style="width:100%"><span class="lbl">نسخة أصغر حجمًا</span><span class="sw ${B.ST.light!==false?'on':''}"></span></button>
    <div id="offJob" class="list" style="padding:12px;display:none;position:sticky;top:0;z-index:2"><div id="offJobT" style="font-size:14px"></div><div class="prog"><i id="offJobB"></i></div><button class="btn" id="offStop" style="width:100%">إيقاف</button><div class="off-n">اترك هذه الصفحة مفتوحة حتى ينتهي.</div></div>
    <div class="seg" style="margin:10px 0"><button data-otab="surah">سورة</button><button data-otab="juz">جزء</button><button data-otab="all">القرآن كاملًا</button></div>
    <div class="list" id="offList"><div class="row">…</div></div></div>`:'<div class="set-g"><p>هذا المتصفح لا يسمح بالحفظ على الجهاز. افتح المحفظ من Chrome أو Safari.</p></div>');
  if(!HAS)return;
  B.fonts();await Promise.all([ready,prep()]);draw();
  $('#offRec').onchange=e=>{B.ST.reciter=e.target.value;B.save();B.playerUI();draw()};
  $('#offLight').onclick=()=>{B.ST.light=B.ST.light===false;B.save();$('#offLight .sw').classList.toggle('on',B.ST.light);draw()};
  $('#offStop').onclick=()=>{if(job)job.stop=true};
  document.querySelectorAll('[data-otab]').forEach(b=>b.onclick=e=>{e.stopPropagation();tab=b.dataset.otab;draw()});
  $('#offList').onclick=e=>{const b=e.target.closest('[data-off]');if(!b)return;const r=B.ST.reciter,x=+b.dataset.a1,y=+b.dataset.b1;
    if(b.dataset.off==='get')download(r,x,y,b.dataset.nm);else if(b.dataset.sure)remove(r,x,y);else{b.dataset.sure=1;b.textContent='تأكيد الحذف'}};
}
/* ===== التسميع على الجهاز ===== */
const VF=[['m/enc.bin',21581519],['m/cross.bin',3176398],['m/dec.bin',22987301],['m/ort.wasm',10551547],['m/ort.js',57828],['m/tok.json',5978],['asr-core.js?v=3',0],['asr-worker.js?v=3',0]],VT=VF.reduce((a,x)=>a+x[1],0);
let vjob=null,W=null,wait=null,vok=false;
const vkey=p=>new URL(p,location.href).href;
const vready=(async()=>{if(!HAS)return;try{const c=await caches.open(VC);const a=await Promise.all(VF.map(f=>c.match(vkey(f[0]))));vok=a.every(Boolean);
  // نزل النموذج في نسخة سابقة: يكفي تحديث الملفين الصغيرين
  if(!vok&&a.every((x,i)=>x||!VF[i][1])){for(const f of VF)if(!f[1]){const r=await fetch(f[0]);if(!r.ok)return;await c.put(vkey(f[0]),r)}vok=true}}catch(e){}})();
function voiceUI(){const t=$('#offV');if(!t)return;const b=$('#offVBtn');$('#offVP').style.display=vjob?'':'none';
  if(vjob){t.textContent=`جارٍ التنزيل: ${B.AR(Math.min(99,Math.round(100*vjob.got/VT)))}٪`;$('#offVB').style.width=(100*vjob.got/VT)+'%';b.textContent='إيقاف';b.className='btn'}
  else if(vok){t.textContent='محفوظ على جهازك، ويعمل دون إنترنت ✓';b.textContent=b.dataset.sure?'تأكيد الحذف':'حذف';b.className='btn'}
  else{t.textContent='ينزل مرة واحدة: نحو '+mb(VT);b.textContent='تنزيل';b.className='btn pri'}
  b.onclick=()=>{if(vjob){vjob.c.abort();return}if(!vok){voiceGet();return}if(!b.dataset.sure){b.dataset.sure=1;voiceUI();return}delete b.dataset.sure;caches.delete(VC).then(()=>{vok=false;if(W){W.terminate();W=null}voiceUI()})}}
async function voiceGet(on){
  if(vok)return true;if(vjob)return vjob.p;
  if(navigator.onLine===false){B.toast('التنزيل يحتاج الإنترنت مرة واحدة');return false}
  const j=vjob={got:0,c:new AbortController()};voiceUI();
  j.p=(async()=>{try{const c=await caches.open(VC);
    for(const[p,z]of VF){if(await c.match(vkey(p))){j.got+=z;continue}
      const from=j.got;for(let i=1;;i++){try{j.got=from;const r=await fetch(p,{signal:j.c.signal});if(!r.ok)throw new Error(r.status);const rd=r.body.getReader(),a=[];let n=0;
          for(;;){const{done,value}=await rd.read();if(done)break;a.push(value);n+=value.length;j.got=from+Math.min(n,z);voiceUI();if(on)on(j.got/VT)}
          if(z&&n!==z)throw new Error('size');await c.put(vkey(p),new Response(new Blob(a)));break}
        catch(e){if(j.c.signal.aborted||i>=4||(e&&e.name==='QuotaExceededError'))throw e;await new Promise(r=>setTimeout(r,1000*i))}}}
    vok=true;try{navigator.storage.persist()}catch(e){}return true}
  catch(e){B.toast(j.c.signal.aborted?'أُوقف التنزيل':e&&e.name==='QuotaExceededError'?'مساحة الجهاز لا تكفي':'انقطع التنزيل، تأكّد من الإنترنت وأعد المحاولة',4500);return false}
  finally{vjob=null;voiceUI()}})();return j.p}
function engine(){if(wait)return wait;return wait=(async()=>{
  const c=await caches.open(VC),g=async p=>{const r=await c.match(vkey(p));if(!r){vok=false;throw new Error('missing')}return r};
  const js=[];for(const p of['m/ort.js','asr-core.js?v=3','asr-worker.js?v=3'])js.push(await(await g(p)).text(),'\n;\n');
  const[enc,cross,dec,wasm]=await Promise.all(['m/enc.bin','m/cross.bin','m/dec.bin','m/ort.wasm'].map(async p=>(await g(p)).arrayBuffer())),tok=await(await g('m/tok.json')).json();
  const w=new Worker(URL.createObjectURL(new Blob(js,{type:'text/javascript'})));
  await new Promise((ok,no)=>{const t=setTimeout(()=>no(new Error('slow')),90000);w.onerror=e=>{clearTimeout(t);no(new Error(e.message))};w.onmessage=e=>{clearTimeout(t);e.data.t==='ready'?ok():no(new Error(e.data.m))};w.postMessage({t:'load',enc,cross,dec,wasm,tok},[enc,cross,dec,wasm])});
  W=w;return w})().catch(e=>{wait=null;throw e})}
/* الميكروفون: 16 كيلوهرتز بعد ترشيح ما فوق ٧ كيلوهرتز */
let mic=null,gen=0;
async function listen(cb){
  // الإذن والصوت داخل اللمسة نفسها، لأن الآيفون يشترط ذلك
  const X=window.AudioContext||window.webkitAudioContext,ctx=new X();ctx.resume&&ctx.resume();
  let st;try{st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:true,autoGainControl:true}})}catch(e){ctx.close();throw e}
  const me={g:++gen,stop(){if(this.off)return;this.off=true;try{sp.disconnect();src.disconnect();lp.disconnect()}catch(e){}st.getTracks().forEach(t=>t.stop());try{ctx.close()}catch(e){}if(W)W.postMessage({t:'stop',g:this.g});if(mic===me)mic=null}};
  const src=ctx.createMediaStreamSource(st),lp=ctx.createBiquadFilter(),sp=ctx.createScriptProcessor(4096,1,1);lp.type='lowpass';lp.frequency.value=7000;
  const k=ctx.sampleRate/16000;let pos=0,last=0,pend=[];mic=me;
  sp.onaudioprocess=e=>{const x=e.inputBuffer.getChannelData(0),o=[];for(;pos<x.length;pos+=k){const i=Math.floor(pos),f=pos-i,a=i?x[i-1]:last;o.push(a+(x[i]-a)*f)}pos-=x.length;last=x[x.length-1];
    const a=Float32Array.from(o);if(W&&pend===null)W.postMessage({t:'pcm',g:me.g,a},[a.buffer]);else if(pend)pend.push(a)};
  src.connect(lp);lp.connect(sp);sp.connect(ctx.destination);
  try{const w=await engine();if(me.off)return me;w.onerror=()=>{};w.onmessage=e=>{if(e.data.g===me.g)cb(e.data)};w.postMessage({t:'start',g:me.g});for(const a of pend)w.postMessage({t:'pcm',g:me.g,a},[a.buffer]);pend=null}catch(e){me.stop();throw e}
  setTimeout(()=>{if(!me.off&&ctx.state==='suspended'){me.stop();cb({t:'silent'})}},1500);
  st.getAudioTracks()[0].onended=()=>{if(!me.off){me.stop();cb({t:'ended'})}};
  return me}
return{init(b){B=b},own,url,blobURL,saved,open,ready,vready,voiceGet,get:(a,b,n)=>download(B.ST.reciter,a,b,n),get getting(){return vjob?Math.min(99,Math.round(100*vjob.got/VT)):null},listen,HAS,get voice(){return vok},get size(){return mb(VT)},LISTENING:()=>!!mic};
})();
