/* يعمل في خلفية الصفحة: يستقبل صوت الميكروفون ويعيد ما سُمع من التلاوة */
let R=null,S=null,Q=[],busy=false,gen=0;
self.onmessage=async e=>{const m=e.data;
  if(m.t==='load'){try{
    if(typeof WebAssembly==='undefined')throw new Error('nowasm');
    ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
    ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':URL.createObjectURL(new Blob([m.wasm],{type:'application/wasm'}))};
    R=new MZ.Rec(ort,m.tok);await R.load(new Uint8Array(m.enc),new Uint8Array(m.cross),new Uint8Array(m.dec));postMessage({t:'ready'})
  }catch(x){postMessage({t:'fail',m:String(x&&x.message||x)})}return}
  if(m.t==='start'){S=new MZ.Seg();Q=[];gen=m.g;return}
  if(m.t==='pcm'&&S&&m.g===gen){push(S.feed(m.a));return}
  if(m.t==='stop'&&S&&m.g===gen){push(S.end());S=null;if(!busy&&!Q.length)postMessage({t:'done',g:gen})}
};
function push(a){for(const s of a)Q.push([gen,s]);pump()}
async function pump(){if(busy)return;busy=true;
  while(Q.length){const[g,s]=Q.shift();postMessage({t:'busy',g});try{const r=await R.run(s.pcm),sec=s.pcm.length/16000;if(r.conf<.5||(r.conf<.86&&sec<2.2))r.text='';postMessage({t:'heard',g,text:r.text,conf:r.conf,cut:s.cut,sec:s.pcm.length/16000})}catch(x){postMessage({t:'heard',g,text:'',conf:0,cut:false})}}
  busy=false;if(!S)postMessage({t:'done',g:gen})}
