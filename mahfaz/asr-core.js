/* التعرّف على التلاوة على الجهاز نفسه، بلا إنترنت.
   النموذج: tarteel-ai/whisper-base-ar-quran (رخصة Apache-2.0)، مضغوط ومقصور على الحروف العربية وعلى مقاطع حتى ١٥ ثانية. */
(function(root){
'use strict';
const SR=16000,N=400,HOP=160,WIN=15,FR=WIN*100,BINS=201;
let COS,SIN,HAN,FB;
function tables(){
  HAN=new Float32Array(N);for(let i=0;i<N;i++)HAN[i]=.5-.5*Math.cos(2*Math.PI*i/N);
  COS=new Float32Array(N);SIN=new Float32Array(N);for(let i=0;i<N;i++){COS[i]=Math.cos(2*Math.PI*i/N);SIN[i]=Math.sin(2*Math.PI*i/N)}
  const f2m=f=>f<1000?f*3/200:15+Math.log(f/1000)/(Math.log(6.4)/27),m2f=m=>m<15?m*200/3:1000*Math.exp((m-15)*Math.log(6.4)/27);
  const mx=f2m(SR/2),p=[];for(let i=0;i<82;i++)p.push(m2f(mx*i/81));
  FB=[];for(let m=0;m<80;m++){const a=p[m],b=p[m+1],c=p[m+2],s=2/(c-a),w=[];for(let k=0;k<BINS;k++){const f=k*SR/N,v=Math.max(0,Math.min((f-a)/(b-a),(c-f)/(c-b)));if(v>0)w.push([k,v*s])}FB.push(w)}
}
/* N=400=16×25: تحويل على مرحلتين أسرع بكثير من المباشر */
const re=new Float32Array(N),im=new Float32Array(N),X=new Float32Array(N);
function power(out){
  const A=16,B=25;
  for(let b=0;b<B;b++)for(let k=0;k<A;k++){let r=0,i=0;for(let a=0;a<A;a++){const t=(a*k*B)%N,v=X[a*B+b];r+=v*COS[t];i-=v*SIN[t]}re[b*A+k]=r;im[b*A+k]=i}
  for(let k=0;k<BINS;k++){let r=0,i=0;const q=k%A;for(let b=0;b<B;b++){const t=(b*k)%N,c=COS[t],s=SIN[t],x=re[b*A+q],y=im[b*A+q];r+=x*c+y*s;i+=y*c-x*s}out[k]=r*r+i*i}
}
function mel(pcm){
  if(!FB)tables();
  const L=WIN*SR,y=new Float32Array(L+N);y.set(pcm.subarray(0,L),200);
  for(let i=0;i<200;i++){y[i]=y[400-i]}
  const o=new Float32Array(80*FR).fill(-10),p=new Float32Array(BINS),nf=Math.min(FR,Math.ceil(Math.min(pcm.length,L)/HOP)+2);let mx=-10;
  for(let f=0;f<nf;f++){const s=f*HOP;for(let i=0;i<N;i++)X[i]=y[s+i]*HAN[i];power(p);
    for(let m=0;m<80;m++){let v=0;const w=FB[m];for(let j=0;j<w.length;j++)v+=p[w[j][0]]*w[j][1];v=Math.log10(Math.max(v,1e-10));o[m*FR+f]=v;if(v>mx)mx=v}}
  const lo=mx-8;for(let i=0;i<o.length;i++)o[i]=(Math.max(o[i],lo)+4)/4;
  return o;
}
class Rec{
  constructor(ort,tok){this.ort=ort;this.tok=tok.t.map(b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0)));this.S=tok.sp;this.space=this.tok.findIndex(t=>t.length===1&&t[0]===32)}
  async load(enc,cross,dec){const o={executionProviders:['wasm'],graphOptimizationLevel:'all'};this.e=await this.ort.InferenceSession.create(enc,o);this.x=await this.ort.InferenceSession.create(cross,o);this.d=await this.ort.InferenceSession.create(dec,o)}
  async run(pcm){
    const T=this.ort.Tensor,S=this.S,h=await this.e.run({input_features:new T('float32',mel(pcm),[1,80,FR])});
    const c=await this.x.run({encoder_hidden_states:h.last_hidden_state}),f={};
    for(const k in c)f[k.replace('present','past_key_values')]=c[k];
    for(let i=0;i<6;i++)for(const k of['key','value'])f[`past_key_values.${i}.decoder.${k}`]=new T('float32',new Float32Array(0),[1,8,0,64]);
    const q=[S+1,S+2,S+3,S+4],out=[],lim=Math.min(200,30+Math.ceil(pcm.length/SR*16));let t=q.shift(),sum=0;
    for(;;){f.input_ids=new T('int64',BigInt64Array.of(BigInt(t)),[1,1]);const r=await this.d.run(f);
      for(const k in r)if(k!=='logits')f[k.replace('present','past_key_values')]=r[k];
      if(q.length){t=q.shift();continue}
      const l=r.logits.data;let b=-1,bv=-1e9,z=0;for(let i=0;i<=S;i++){if(!out.length&&(i===S||i===this.space))continue;if(l[i]>bv){bv=l[i];b=i}}
      for(let i=0;i<=S;i++)z+=Math.exp(l[i]-bv);sum-=Math.log(z);
      if(b===S||out.length>=lim)break;out.push(b);t=b}
    let n=0;for(const i of out)n+=this.tok[i].length;const u=new Uint8Array(n);n=0;for(const i of out){u.set(this.tok[i],n);n+=this.tok[i].length}
    return{text:new TextDecoder().decode(u).trim(),conf:Math.exp(sum/(out.length+1))};
  }
}
/* تقطيع الصوت عند السكتات. feed يعيد المقاطع المكتملة: {pcm, cut} وcut تعني أن القارئ لم يسكت بعد */
const F=320;
class Seg{
  constructor(){this.buf=new Float32Array(SR*20);this.n=0;this.e=[];this.floor=.004;this.rest=new Float32Array(0);this.sp=0;this.sil=0}
  drop(k){this.buf.copyWithin(0,k*F,this.n);this.n-=k*F;this.e.splice(0,k)}
  feed(x){
    const a=new Float32Array(this.rest.length+x.length);a.set(this.rest);a.set(x,this.rest.length);let p=0;const out=[];
    for(;p+F<=a.length;p+=F){
      const s=a.subarray(p,p+F);let r=0;for(let i=0;i<F;i++)r+=s[i]*s[i];r=Math.sqrt(r/F);
      this.buf.set(s,this.n);this.n+=F;this.e.push(r);
      this.floor=r<this.floor?this.floor*.8+r*.2:Math.min(.03,this.floor*1.002+1e-6);
      if(r>Math.max(.006,this.floor*3)){this.sp++;this.sil=0}else this.sil++;
      if(!this.sp){if(this.e.length>15)this.drop(this.e.length-15);continue}
      if(this.sil>=28){if(this.sp>=14)out.push({pcm:this.buf.slice(0,this.n-F*14),cut:false});this.drop(this.e.length-10);this.sp=0;continue}
      if(this.e.length>=700){let b=560,m=9;for(let i=540;i<695;i++){const v=this.e[i-1]+this.e[i]+this.e[i+1<this.e.length?i+1:i];if(v<m){m=v;b=i}}
        out.push({pcm:this.buf.slice(0,b*F),cut:true});this.drop(b-110);this.sp=20}
    }
    this.rest=a.slice(p);return out;
  }
  end(){const o=this.sp>=14?[{pcm:this.buf.slice(0,this.n),cut:false}]:[];this.n=0;this.e=[];this.sp=0;this.sil=0;return o}
}
/* مطابقة المسموع بالكلمات المنتظرة: want هياكل الكلمات المخفية، heard هياكل المسموع.
   تعيد لكل كلمة مطلوبة حتى آخر ما وُصل إليه: 1 سُمعت، 0 لم تُسمع. */
function sim(a,b){
  if(a===b)return 1;const m=a.length,n=b.length;if(!m||!n)return 0;
  let p=Array.from({length:n+1},(_,j)=>j);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}
  return 1-p[n]/Math.max(m,n);
}
function match(want,heard){
  const W=Math.min(want.length,heard.length*2+6),H=heard.length;if(!W||!H)return[];
  const J=W+1,s=new Float64Array((H+1)*J).fill(-1e9),b=new Uint8Array((H+1)*J);
  for(let j=0;j<J;j++){s[j]=-j*.55;b[j]=1}
  const ok=(x,y)=>x===y?1:Math.min(x.length,y.length)<=2?0:(sim(x,y)>=.6?sim(x,y):0);
  for(let i=1;i<=H;i++)for(let j=0;j<J;j++){let v=s[(i-1)*J+j]-.35,k=2;
    if(j){const u=s[i*J+j-1]-.55;if(u>v){v=u;k=1}const q=ok(heard[i-1],want[j-1]);if(q){const t=s[(i-1)*J+j-1]+q;if(t>v){v=t;k=3}}
      else{const t=s[(i-1)*J+j-1]-.8;if(t>v){v=t;k=4}}}
    if(j>1){const q=ok(heard[i-1],want[j-2]+want[j-1]);if(q){const t=s[(i-1)*J+j-2]+(q===1?1.6:q-.3);if(t>v){v=t;k=5}}}
    if(i>1&&j){const q=ok(heard[i-2]+heard[i-1],want[j-1]);if(q){const t=s[(i-2)*J+j-1]+q;if(t>v){v=t;k=6}}}
    s[i*J+j]=v;b[i*J+j]=k}
  let e=0,m=-1e9;for(let j=0;j<J;j++)if(s[H*J+j]>m+1e-9){m=s[H*J+j];e=j}
  const r=new Array(e).fill(0);let i=H,j=e,used=0;while(i>0||j>0){const k=i?b[i*J+j]:1;if(k===1)j--;else if(k===2)i--;else if(k===3){used=used||i;r[j-1]=1;i--;j--}else if(k===4){i--;j--}else if(k===5){used=used||i;r[j-1]=r[j-2]=1;i--;j-=2}else{used=used||i;r[j-1]=1;i-=2;j--}}
  while(r.length&&!r[r.length-1])r.pop();
  r.used=used;return r;
}
/* مقطع قُصّ والقارئ مسترسل: آخر كلمة فيه قد تكون ناقصة، فلا تُحسب إلا إن طابقت تمامًا */
function matchSeg(want,heard,cut){
  if(!cut||!heard.length)return match(want,heard);
  const r=match(want,heard);if(r.length&&heard[heard.length-1]===want[r.length-1])return r;
  return match(want,heard.slice(0,-1));
}
root.MZ={Rec,Seg,match,matchSeg,mel,SR};
})(typeof self!=='undefined'?self:globalThis);
