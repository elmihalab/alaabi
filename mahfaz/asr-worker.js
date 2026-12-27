/* يعمل في خلفية الصفحة: يستقبل صوت الميكروفون ويعيد ما سُمع من التلاوة حرفًا حرفًا */
let R=null,S=null,Q=[],busy=false,gen=0,look=0,cost=0,id=0,D=[],V=null;const old=new Map();   // look: طول الصوت عند آخر نظرة، cost: زمنها بالثواني
self.onmessage=async e=>{const m=e.data;
  if(m.t==='load'){try{
    if(typeof WebAssembly==='undefined')throw new Error('nowasm');
    ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.logLevel='error';
    ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':URL.createObjectURL(new Blob([m.wasm],{type:'application/wasm'}))};
    R=new MZ.Rec(ort);V=new MZ.Live(R);await R.load(new Uint8Array(m.asr));await R.run(new Float32Array(16000));postMessage({t:'ready'})
  }catch(x){postMessage({t:'fail',m:String(x&&x.message||x)})}return}
  if(m.t==='start'){S=new MZ.Seg();Q=[];gen=m.g;look=0;V.P=null;return}
  if(m.t==='pcm'&&S&&m.g===gen){push(S.feed(m.a));live();return}
  if(m.t==='doubt'){D.push(m);pump();return}
  if(m.t==='stop'&&S&&m.g===gen){push(S.end());S=null;if(!busy&&!Q.length)postMessage({t:'done',g:gen})}
};
function push(a){for(const s of a){Q.push([gen,s]);look=0;V.P=null}pump()}
async function pump(){if(busy)return;busy=true;
  while(Q.length||D.length){
    // كلمات شكّ فيها الحَكَم: نوازن في صوتها نفسه بين المتوقَّع والمسموع قبل أن تُحسب خطأ
    if(D.length){const d=D.shift(),o=old.get(d.id);let s=d.at.map(()=>null);if(o)try{s=await MZ.weigh(o.m,d.at,d.min,async q=>(await R.run(MZ.pace(o.pcm,q))).m)}catch(x){}postMessage({t:'judged',g:d.g,id:d.id,s});continue}
    const[g,s]=Q.shift();let h={t:'',p:[],fi:[],alt:[]};try{h=await R.run(s.pcm);old.set(++id,{pcm:s.pcm,m:h.m});old.delete(id-3)}catch(x){}postMessage({t:'heard',g,id,h:{t:h.t,p:h.p,f:h.fi,alt:h.alt},cut:s.cut})}
  busy=false;if(!S)postMessage({t:'done',g:gen})}
/* نظرة كل ربع ثانية تقريبًا أثناء القراءة، فتظهر الكلمة فور نطقها. الجهاز البطيء ينظر على قدر طاقته */
async function live(){if(busy||Q.length||D.length||!S||!R||S.sp<12||S.sil>26)return;if(S.n<look){look=0;V.P=null}if(S.n-look<Math.max(.24,cost*1.1)*16000)return;
  busy=true;look=S.n;const g=gen,t=Date.now();try{const h=await V.look(S.buf.slice(0,S.n));const d=(Date.now()-t)/1000;cost=cost?(cost+d)/2:d;if(g===gen&&S&&!Q.length)postMessage({t:'live',g,h:{t:h.t,p:h.p,f:h.fi,alt:h.alt}})}catch(x){}
  busy=false;if(Q.length||D.length)pump();else if(!S)postMessage({t:'done',g:gen})}
