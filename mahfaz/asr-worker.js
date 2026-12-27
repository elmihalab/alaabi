/* يعمل في خلفية الصفحة: يستقبل صوت الميكروفون ويعيد ما سُمع من التلاوة حرفًا حرفًا */
let R=null,S=null,Q=[],busy=false,gen=0,look=0,cost=0;   // look: طول الصوت عند آخر نظرة، cost: زمنها بالثواني
self.onmessage=async e=>{const m=e.data;
  if(m.t==='load'){try{
    if(typeof WebAssembly==='undefined')throw new Error('nowasm');
    ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.logLevel='error';
    ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':URL.createObjectURL(new Blob([m.wasm],{type:'application/wasm'}))};
    R=new MZ.Rec(ort);await R.load(new Uint8Array(m.asr));await R.run(new Float32Array(16000));postMessage({t:'ready'})
  }catch(x){postMessage({t:'fail',m:String(x&&x.message||x)})}return}
  if(m.t==='start'){S=new MZ.Seg();Q=[];gen=m.g;look=0;return}
  if(m.t==='pcm'&&S&&m.g===gen){push(S.feed(m.a));live();return}
  if(m.t==='stop'&&S&&m.g===gen){push(S.end());S=null;if(!busy&&!Q.length)postMessage({t:'done',g:gen})}
};
function push(a){for(const s of a){Q.push([gen,s]);look=0}pump()}
async function pump(){if(busy)return;busy=true;
  while(Q.length){const[g,s]=Q.shift();let h={t:'',p:[]};try{h=await R.run(s.pcm)}catch(x){}postMessage({t:'heard',g,h:{t:h.t,p:h.p},cut:s.cut})}
  busy=false;if(!S)postMessage({t:'done',g:gen})}
/* نظرة كل ثانية تقريبًا أثناء القراءة، فتظهر الكلمات فور نطقها. الجهاز البطيء ينظر على مهل */
async function live(){if(busy||Q.length||!S||!R||S.sp<12||S.sil>14)return;if(S.n<look)look=0;if(S.n-look<Math.max(.8,cost*1.5)*16000)return;
  busy=true;look=S.n;const g=gen,t=Date.now();try{const h=await R.run(S.buf.slice(0,S.n));const d=(Date.now()-t)/1000;cost=cost?(cost+d)/2:d;if(g===gen&&S&&!Q.length)postMessage({t:'live',g,h:{t:h.t,p:h.p}})}catch(x){}
  busy=false;if(Q.length)pump();else if(!S)postMessage({t:'done',g:gen})}
