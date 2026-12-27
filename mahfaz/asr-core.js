/* التعرّف على التلاوة على الجهاز نفسه، بلا إنترنت.
   النموذج: HisnLabs/tajweed-v2 (رخصة Apache-2.0)، يكتب ما نُطق حرفًا حرفًا، وهو خفيف يناسب الجوال. */
(function(root){
'use strict';
const SR=16000,N=400,HOP=160,BINS=201;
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
function mel(pcm,FR){
  if(!FB)tables();
  const L=FR*HOP,y=new Float32Array(L+N);y.set(pcm.subarray(0,L),200);
  for(let i=0;i<200;i++)y[i]=y[400-i];
  const o=new Float32Array(80*FR),p=new Float32Array(BINS);let mx=-10;
  for(let f=0;f<FR;f++){const s=f*HOP;for(let i=0;i<N;i++)X[i]=y[s+i]*HAN[i];power(p);
    for(let m=0;m<80;m++){let v=0;const w=FB[m];for(let j=0;j<w.length;j++)v+=p[w[j][0]]*w[j][1];v=Math.log10(Math.max(v,1e-10));o[m*FR+f]=v;if(v>mx)mx=v}}
  const lo=mx-8;for(let i=0;i<o.length;i++)o[i]=(Math.max(o[i],lo)+4)/4;
  return o;
}
/* رموز النموذج الاثنان والأربعون. نحتفظ بالحروف والمدود، ونترك الحركات القصيرة والغنة والقلقلة */
const SYM='ءبتثجحخدذرزسشصضطظعغفقكلمنهويا\u06e6\u06e5\u064e\u064f\u0650\u06ea\u0640\u0672\u0687\u06ba\u06fe\u06dc\u0619',VOW='\u064e\u064f\u0650\u06ea',SK='\u0640\u0672\u0687\u06dc\u0619';
class Rec{
  constructor(ort){this.ort=ort}
  async load(b){this.s=await this.ort.InferenceSession.create(b,{executionProviders:['wasm'],graphOptimizationLevel:'all'})}
  /* يعيد ما سُمع حروفًا بلا حركات: {t: النص، p: ثقة كل حرف، f: زمنه بالثواني} */
  async run(pcm){
    const T=this.ort.Tensor,n=Math.max(20,Math.min(3000,Math.ceil(pcm.length/HOP/2)*2)),r=(await this.s.run({mel:new T('float32',mel(pcm,n),[1,80,n]),riwaya:new T('int64',BigInt64Array.of(0n),[1])})).logprobs,L=r.data,F=r.dims[1],K=r.dims[2];
    let t='',p=[],f=[],prev=0,last='';
    for(let i=0;i<F;i++){let b=0;for(let k=1;k<K;k++)if(L[i*K+k]>L[i*K+b])b=k;
      if(b&&b!==prev){let c=SYM[b-1];if(VOW.includes(c))last='';else if(!SK.includes(c)){if(c==='\u06ba')c='ن';if(c==='\u06fe')c='م';if(c!==last){t+=c;p.push(Math.exp(L[i*K+b]));f.push(i*.02);last=c}else p[p.length-1]=Math.max(p[p.length-1],Math.exp(L[i*K+b]))}}
      prev=b}
    return{t,p,f};
  }
}
/* تقطيع الصوت عند السكتات. feed يعيد المقاطع المكتملة: {pcm, cut} وcut تعني أن القارئ لم يسكت بعد */
const F=320;
class Seg{
  constructor(){this.buf=new Float32Array(SR*20);this.n=0;this.e=[];this.floor=.0005;this.top=.002;this.w=[];this.c=0;this.lvl=0;this.thr=.0007;this.rest=new Float32Array(0);this.sp=0;this.sil=0}
  drop(k){this.buf.copyWithin(0,k*F,this.n);this.n-=k*F;this.e.splice(0,k)}
  feed(x){
    const a=new Float32Array(this.rest.length+x.length);a.set(this.rest);a.set(x,this.rest.length);let p=0;const out=[];
    for(;p+F<=a.length;p+=F){
      const s=a.subarray(p,p+F);let r=0;for(let i=0;i<F;i++)r+=s[i]*s[i];r=Math.sqrt(r/F);
      this.buf.set(s,this.n);this.n+=F;this.e.push(r);
      // الحد يتبع الجهاز نفسه: هدوء المكان من أهدأ ما سُمع في ٣ ثوانٍ، وعلوّ القارئ من أعلاه، فيسمع الميكروفون الضعيف
      this.w.push(r);if(this.w.length>150)this.w.shift();this.top=Math.max(r,this.top*.9985);
      if(++this.c%5===0||this.c<20){const q=[...this.w].sort((x,y)=>x-y);this.floor=q[q.length>>4]}
      this.lvl=r;this.thr=Math.max(.0007,Math.min(this.floor*2,this.top*.3),this.top*.05);
      if(r>this.thr){this.sp++;this.sil=0}else this.sil++;
      if(!this.sp){if(this.e.length>15)this.drop(this.e.length-15);continue}
      if(this.sil>=28){if(this.sp>=14)out.push({pcm:this.buf.slice(0,this.n-F*14),cut:false});this.drop(this.e.length-10);this.sp=0;continue}
      if(this.e.length>=700){let b=560,m=9;for(let i=540;i<695;i++){const v=this.e[i-1]+this.e[i]+this.e[i+1<this.e.length?i+1:i];if(v<m){m=v;b=i}}
        out.push({pcm:this.buf.slice(0,b*F),cut:true});this.drop(b-110);this.sp=20}
    }
    this.rest=a.slice(p);return out;
  }
  end(){const o=this.sp>=14?[{pcm:this.buf.slice(0,this.n),cut:false}]:[];this.n=0;this.e=[];this.sp=0;this.sil=0;return o}
}
root.MZ={Rec,Seg,mel,SR};
})(typeof self!=='undefined'?self:globalThis);
