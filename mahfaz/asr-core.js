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
/* احتمالات الحروف وحدها في كل إطار (الحركات والقلقلة تُضم إلى الفراغ)، مضغوطة في بايت: -8×لوغاريتم */
const LET='ءبتثجحخدذرزسشصضطظعغفقكلمنهويا\u06e6\u06e5',C=LET.length+1;
function fold(L,F,K){const q=new Uint8Array(F*C),v=new Float32Array(C);for(let i=0;i<F;i++){v.fill(0);for(let k=0;k<K;k++){let c=k?SYM[k-1]:'';c=c==='\u06ba'?'ن':c==='\u06fe'?'م':c;v[c?LET.indexOf(c)+1:0]+=Math.exp(L[i*K+k])}for(let k=0;k<C;k++)q[i*C+k]=Math.min(255,Math.round(-8*Math.log(v[k]+1e-14)))}return{F,q}}
/* احتمال أن يكون المنطوق بين الإطارين a وb هو الحروف s (CTC) */
function like(m,s,a,b){s=s.replace(/(.)\1+/g,'$1');a=Math.max(0,a|0);b=Math.min(m.F,Math.ceil(b));const n=s.length*2+1,B=-1e9;if(b-a<s.length)return B;let x=new Float64Array(n).fill(B);const add=(u,v)=>u<v?v+Math.log1p(Math.exp(u-v)):u+Math.log1p(Math.exp(v-u));
  x[0]=0;for(let i=a;i<b;i++){const y=new Float64Array(n).fill(B);for(let j=0;j<n;j++){let v=x[j];if(j&&(i>a||j===1))v=add(v,x[j-1]);if(j>1&&j&1&&i>a)v=add(v,x[j-2]);y[j]=v-m.q[i*C+(j&1?LET.indexOf(s[j>>1])+1:0)]/8}x=y}
  return n>1?add(x[n-1],x[n-2]):x[0]}
class Rec{
  constructor(ort){this.ort=ort}
  async load(b){this.s=await this.ort.InferenceSession.create(b,{executionProviders:['wasm'],graphOptimizationLevel:'all'})}
  /* يعيد ما سُمع حروفًا بلا حركات: {t: النص، p: ثقة كل حرف، f: زمنه بالثواني} */
  async run(pcm){
    const T=this.ort.Tensor,n=Math.max(20,Math.min(3000,Math.ceil(pcm.length/HOP/2)*2)),r=(await this.s.run({mel:new T('float32',mel(pcm,n),[1,80,n]),riwaya:new T('int64',BigInt64Array.of(0n),[1])})).logprobs,L=r.data,F=r.dims[1],K=r.dims[2];
    let t='',p=[],f=[],prev=0,last='';const alt=[];   // alt: ما كاد يُسمع: [الإطار، الحرف، احتماله]
    for(let i=0;i<F;i++){let b=0;for(let k=1;k<K;k++)if(L[i*K+k]>L[i*K+b])b=k;
      for(let k=1;k<K;k++)if(k!==b&&L[i*K+k]>-6){let c=SYM[k-1];if(VOW.includes(c)||SK.includes(c))continue;c=c==='\u06ba'?'ن':c==='\u06fe'?'م':c;const v=Math.exp(L[i*K+k]);let o=null;for(let z=alt.length-1;z>=0&&alt[z][0]>=i-4;z--)if(alt[z][1]===c){o=alt[z];break}if(o)o[2]=Math.max(o[2],v);else alt.push([i,c,v])}
      if(b&&b!==prev){let c=SYM[b-1];if(VOW.includes(c))last='';else if(!SK.includes(c)){if(c==='\u06ba')c='ن';if(c==='\u06fe')c='م';if(c!==last){t+=c;p.push(Math.exp(L[i*K+b]));f.push(i*.02);last=c}else p[p.length-1]=Math.max(p[p.length-1],Math.exp(L[i*K+b]))}}
      prev=b}
    return{t,p,f,fi:f.map(x=>Math.round(x*50)),alt,m:fold(L,F,K)};   // fi: رقم إطار كل حرف
  }
}
/* نظرات متتابعة أثناء القراءة: يُسمع آخر ٤ ثوانٍ ونصف فقط ويوصل بما سُمع قبلها عند أوسع فراغ بين حرفين، فتظهر الكلمة فور نطقها ولو طال النفَس */
class Live{
  constructor(R){this.R=R;this.P=null}
  async look(x){const F0=Math.floor(x.length/320),ws=Math.max(0,F0-225)&~1,h=await this.R.run(ws?x.subarray(ws*320):x),P=this.P,N={t:h.t,p:h.p,fi:h.fi.map(f=>f+ws),alt:h.alt.map(a=>[a[0]+ws,a[1],a[2]])};
    if(ws&&P){let sm=ws+60,g=-1;for(let i=0;i<=P.fi.length;i++){const a=i?P.fi[i-1]:0,b=i<P.fi.length?P.fi[i]:F0,m=(a+b)/2;if(m>=ws+40&&m<=ws+100&&b-a>g){g=b-a;sm=m}}
      const n=P.fi.filter(f=>f<sm).length;let k=N.fi.findIndex(f=>f>=sm);if(k<0)k=N.fi.length;if(n&&k<N.fi.length&&P.t[n-1]===N.t[k]&&N.fi[k]-P.fi[n-1]<5)k++;
      N.t=P.t.slice(0,n)+N.t.slice(k);N.p=P.p.slice(0,n).concat(N.p.slice(k));N.fi=P.fi.slice(0,n).concat(N.fi.slice(k));N.alt=P.alt.filter(a=>a[0]<sm).concat(N.alt.filter(a=>a[0]>=sm))}
    return this.P=N}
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
      this.lvl=r;this.thr=Math.max(.0007,Math.min(this.floor*2,this.top*.12),this.top*.03);
      if(r>this.thr){this.sp++;this.sil=0}else this.sil++;
      if(!this.sp){if(this.e.length>25)this.drop(this.e.length-25);continue}
      // كلمة قصيرة قبل سكتة لا تُرمى، بل تنتظر ما بعدها؛ والهمسة العابرة تُترك
      if(this.sil>=28){if(this.sp>=14)out.push({pcm:this.buf.slice(0,this.n-F*14),cut:false});else if(this.sp>=5&&this.sil<150)continue;this.drop(this.e.length-(this.sp>=14?14:25));this.sp=0;continue}
      if(this.e.length>=700){let b=560,m=9;for(let i=540;i<695;i++){const v=this.e[i-1]+this.e[i]+this.e[i+1<this.e.length?i+1:i];if(v<m){m=v;b=i}}
        out.push({pcm:this.buf.slice(0,b*F),cut:true});this.drop(b-110);this.sp=20}
    }
    this.rest=a.slice(p);return out;
  }
  end(){const o=this.sp>=14?[{pcm:this.buf.slice(0,this.n),cut:false}]:[];this.n=0;this.e=[];this.sp=0;this.sil=0;return o}
}
/* الصوت نفسه بسرعة أخرى، ليُسمع مرة ثانية */
const pace=(x,k)=>{const n=Math.floor((x.length-1)/k),y=new Float32Array(n);for(let i=0;i<n;i++){const t=i*k,j=Math.floor(t),f=t-j;y[i]=x[j]*(1-f)+x[j+1]*f}return y},AGAIN=[.93,1.08];
/* كم يفوق ما سُمع (h) المتوقَّعَ (e)؟ كلما كبر الرقم ثبت الخطأ */
const over=(m,d,k=1)=>like(m,d.h,d.a/k,d.b/k)-like(m,d.e,d.a/k,d.b/k);
/* أقل ما فاق به المسموع في السمعات الثلاث، لكل كلمة. again(q): احتمالات الصوت نفسه بالسرعة q، ولا يُعاد السماع إلا عند الحاجة */
async function weigh(m,at,min,again){const s=at.map(d=>!d?null:d.sure?1e3:over(m,d));for(const q of AGAIN){if(!s.some((v,i)=>v>=min&&!at[i].sure))break;const n=await again(q);at.forEach((d,i)=>{if(d&&!d.sure&&s[i]>=min)s[i]=Math.min(s[i],over(n,d,q))})}return s}
root.MZ={Live,weigh,over,Rec,Seg,mel,SR,pace,AGAIN};
})(typeof self!=='undefined'?self:globalThis);
