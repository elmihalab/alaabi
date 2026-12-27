/* جلسة التسميع: تقارن ما نُطق حرفًا حرفًا بلفظ المصحف، وتحكم على كل كلمة. لا واجهة هنا ولا صوت. */
(function(root){
'use strict';
const LONG='ا\u06e6\u06e5',NEAR=['سص','صز','تط','طد','دض','ضظ','ذظ','ذز','زظ','ثس','ثذ','هح','ءع','قك','كت','غخ','حخ','ءه','نم','لن','رل','وم','جش','بم','فث','دت','ي\u06e6','و\u06e5','سش','ذد','جد','فو'];
const near=new Set();for(const s of NEAR){near.add(s);near.add(s[1]+s[0])}
const wt=c=>LONG.includes(c)?.5:c==='ء'?.6:1;
/* المرجع: لفظ كل كلمة بلا حركات قصيرة، والمصحف كله حروف متتابعة */
class Ref{
  constructor(ayat,audh){this.W=ayat.flat();this.audh=audh;this.O=new Int32Array(this.W.length+1);let s=[],n=0;this.W.forEach((w,i)=>{this.O[i]=n;n+=w.length;s.push(w)});this.O[this.W.length]=n;this.S=s.join('');this.P=new Int32Array(n);this.W.forEach((w,i)=>this.P.fill(i,this.O[i],this.O[i+1]));this.basm=ayat[0].join('')}
  index(){if(this.ix)return this.ix;const m=new Map(),K=6;for(let i=0;i+K<=this.S.length;i++){const k=this.S.substr(i,K),a=m.get(k);a?a.push(i):m.set(k,[i])}return this.ix=m}
}
/* محاذاة المسموع h بالمرجع e. init(j): درجة البدء من الحرف j */
function align(h,e,init,back){   // back(j): أيجوز أن يرجع القارئ إلى الحرف j ليعيد من عنده
  const m=h.length,n=e.length,J=n+1,B=-1e6,M=new Float32Array((m+1)*J),D=new Float32Array((m+1)*J).fill(B),b=new Uint8Array((m+1)*J),d=new Uint8Array((m+1)*J),G=back?new Int32Array((m+1)*J):null;
  for(let j=0;j<=n;j++)M[j]=init(j);
  const wh=[...h].map(wt),we=[...e].map(wt);
  for(let i=1;i<=m;i++){const r=i*J,q=r-J;for(let j=0;j<=n;j++){
    let v=M[q+j]-.55*wh[i-1],k=2;
    if(j){const o=M[r+j-1]-.35-.55*we[j-1],x=D[r+j-1]-.28*we[j-1];if(x>o){D[r+j]=x;d[r+j]=1}else D[r+j]=o;   // حذف متصل أرخص من حذف متفرق
      if(D[r+j]>v){v=D[r+j];k=1}
      const a=h[i-1],c=e[j-1],t=M[q+j-1]+(a===c?wh[i-1]:near.has(a+c)?-.15:-.9);if(t>=v){v=t;k=3}}
    M[r+j]=v;b[r+j]=k}
    if(back&&i>3){let bk=-1,bv=B;for(let j=n;j>=0;j--){const v=M[r+j];if(bk>=0&&back(j)&&bv-1.7>v&&bk-j>2){M[r+j]=bv-1.7;b[r+j]=4;G[r+j]=bk}else if(v>bv){bv=v;bk=j}}}}
  let j=0,mx=B;for(let k=0;k<=n;k++)if(M[m*J+k]>mx+1e-6){mx=M[m*J+k];j=k}
  const ops=[],end=j;let i=m;while(i>0){const r=i*J+j,k=b[r];if(k===3){ops.push([h[i-1]===e[j-1]?'=':'s',i-1,j-1]);i--;j--}else if(k===2){ops.push(['i',i-1,j]);i--}else if(k===4){ops.push(['b',i,j]);j=G[r]}else{let g=1;while(g){g=d[i*J+j];ops.push(['d',i,j-1]);j--}}}
  return{ops:ops.reverse(),score:mx,from:j,to:end};
}
const gain=h=>[...h].reduce((s,c)=>s+wt(c),0);
const SURE=24;
const WRONG=k=>k==='bad'||k==='miss';
class Session{
  constructor(ref,o={}){this.R=ref;this.pos=o.pos??null;this.near=o.near||0;this.hadr=!!o.hadr;this.read=!!o.read;this.marks=new Map();this.start=this.pos;this.hold='';this.seg=null;this.grace=-1;this.lost=0}
  /* ما يسبق التلاوة من الاستعاذة والبسملة لا يُحسب */
  strip(h){let n=0;const b=this.seg?this.seg.base:this.pos;for(const[x,on]of[[this.R.audh,true],[this.R.basm,b==null||(this.R.W[b]!=='بسم'&&b!==0)]]){if(!on)continue;const t=h.t.slice(n);if(t.length<x.length*.6)continue;const r=align(x,t.slice(0,x.length+8),j=>j<4?-.2*j:-1e6);if(r.score>gain(x)*.7&&(x!==this.R.audh||/[ذضظدز]/.test(t.slice(0,6))&&/ش/.test(t.slice(0,16))))n+=r.to}
    return n?{...h,t:h.t.slice(n),p:h.p.slice(n),f:h.f&&h.f.slice(n),n}:h}
  /* البحث في المصحف كله بمقاطع من ستة أحرف */
  locate(t){
    if(gain(t)<6)return null;const S=this.R.S,ix=this.R.index(),V=new Map();
    for(let i=0;i+6<=t.length;i++){const a=ix.get(t.substr(i,6));if(a&&a.length<900)for(const p of a){const k=p-i>>4,w=1/Math.sqrt(a.length);V.set(k,(V.get(k)||0)+w);V.set(k-1,(V.get(k-1)||0)+w*.5)}}
    const c=[...V].sort((x,y)=>y[1]-x[1]).slice(0,10).map(x=>x[0]*16),nr=this.R.O[this.near]||0,res=[];
    for(const a0 of c){const a=Math.max(0,a0-14),r=align(t,S.slice(a,a+t.length+44),()=>0);const f=a+r.from;if(!res.some(x=>Math.abs(x.f-f)<10))res.push({f,to:a+r.to,sc:r.score,d:Math.abs(f-nr)})}
    {const a=Math.max(0,nr-60),r=align(t,S.slice(a,nr+1500),()=>0),f=a+r.from;if(!res.some(x=>Math.abs(x.f-f)<10))res.push({f,to:a+r.to,sc:r.score,d:0})}
    const g=gain(t);for(const x of res)x.k=x.sc+(x.f>=nr-60&&x.f<nr+1500?1.6:0);res.sort((x,y)=>y.k-x.k||x.d-y.d);
    if(!res.length||res[0].sc<g*.62)return null;
    if(res[1]&&res[1].k>res[0].k-.9&&t.length<60)return res[0].d>1500||res[1].d<1500?null:res[0];   // موضعان متشابهان: ننتظر كلمات أكثر
    return res[0]}
  /* h: {t,p}. final: سكت القارئ. cut: قُطع الصوت والقارئ مسترسل */
  /* الحكم بالخطأ لا يكون من سمعة واحدة: hear تعلّم الكلمة «غير واضحة» وتعيد r.doubt، ثم يوازن العامل (asr-worker) بين المتوقَّع والمسموع في الصوت نفسه بثلاث سرعات، ويثبته judge أو يتركه */
  hear(h,o={}){
    if(o.final===false||this.raw){const r=this.hear1(h,o);if(!this.raw)this.hush();return r}
    const fix=new Set([...this.marks].filter(x=>WRONG(x[1])).map(x=>x[0])),r=this.hear1(h,o);
    const d=[...this.marks].filter(([w,k])=>WRONG(k)&&!fix.has(w)).map(x=>x[0]);
    if(d.length){r.doubt={words:new Map(d.map(w=>[w,this.marks.get(w)])),at:d.map(w=>this.where(w))};for(const w of d)this.set(w,'soft')}
    return r}
  /* أين تقع الكلمة في الصوت: الحروف المتوقعة e والمسموعة h مع ثلاثة أحرف سليمة من كل جهة، والإطاران a وb */
  where(w){const A=this.al;if(!A||!A.f)return null;const O=A.ops,R=this.R,isW=z=>O[z][0]!=='i'&&O[z][0]!=='b'&&R.P[A.a+O[z][2]]===w;let y=O.length-1;while(y>=0&&!isW(y))y--;
    // تجاوز كلمات عدة ثم قرأ بوضوح: ترك لا شك فيه
    if(y<0){if(w<A.base||w>=A.first)return null;let u=w,v=w;while(u>A.base&&this.marks.get(u-1)==='miss')u--;while(v<A.first-1&&this.marks.get(v+1)==='miss')v++;return v===A.first-1&&gain(R.W.slice(u,v+1).join(''))>=8?{sure:true}:null}let x=y;while(x>0&&O[x-1][0]!=='b'&&(isW(x-1)||O[x-1][0]==='i'))x--;
    for(let n=0;x>0&&n<3&&O[x-1][0]!=='b';x--)if(O[x-1][0]==='=')n++;for(let n=0;y<O.length-1&&n<3&&O[y+1][0]!=='b';y++)if(O[y+1][0]==='=')n++;
    let e='',h='',i0=-1,i1=-1;for(let z=x;z<=y;z++){const[o,i,j]=O[z];if(o!=='i')e+=R.S[A.a+j];if(o!=='d'){h+=A.t[i];if(i0<0)i0=i;i1=i}}
    if(i0<0)return null;return{e,h,a:x?Math.max(i0?A.f[i0-1]+1:0,A.f[i0]-3):0,b:i1+1<A.f.length?Math.min(A.f[i1+1],A.f[i1]+6):1e6}}
  hush(){const old=this.seg&&this.seg.old;for(const[w,k]of this.marks)if(WRONG(k)&&this.seg&&this.seg.now&&this.seg.now.has(w)&&!(old&&WRONG(old.get(w))))this.set(w,'soft')}
  /* s: لكل كلمة أقلُّ ما فاق به المسموعُ المتوقَّعَ في السمعات الثلاث (MZ.over). يثبت الخطأ من SURE فما فوق، وتُقبل الكلمة إن لم يفقه بشيء. تعيد ما ثبت */
  judge(d,s){const keep=[];[...d.words].forEach(([w,k],i)=>{if(this.marks.get(w)!=='soft')return;const v=s[i],n=v==null?null:v>=SURE?k:v<=2?'ok':null;if(!n)return;
      if(this.seg&&this.seg.old.has(w))this.seg.old.set(w,n);this.set(w,n);if(n===k)keep.push(w)});
    return keep}
  hear1(h,{final=true,cut=false}={}){
    const R=this.R,edge=!!this.cutPrev;let out={st:'ok'};
    if(final)this.cutPrev=cut;
    if(!edge)h=this.strip(h);
    if(this.pos==null){
      const t=(this.hold+h.t).slice(-90),l=this.locate(t);
      if(!l){if(final)this.hold=t;return{st:t.length<6?'none':'wait'}}
      let w=R.P[Math.min(l.f,R.P.length-1)];if(R.O[w]<l.f-1)w++;
      this.pos=this.start=w;this.grace=w+2;this.auto=true;this.seg={base:w,old:new Map()};
      if(this.hold){const n=this.hold.length;h={t:(this.hold+h.t).slice(-90),p:Array(n).fill(.9).concat(h.p).slice(-90)}}
      if(final)this.hold='';if(this.onLocate)this.onLocate(w);this.fresh=true;
    }
    if(!this.seg)this.seg={base:this.pos,old:new Map()};
    const base=this.seg.base;
    if(!h.t.length||gain(h.t)<1.4){if(final)this.close();return{st:'none'}}
    // نافذة من قبل الموضع (ليعيد ما قرأ) إلى ما بعده
    const lo=Math.max(Math.min(this.start,base),base-45),a=R.O[lo],b0=R.O[base],E=R.S.slice(a,b0+Math.round(h.t.length*1.5)+240),k0=b0-a;
    const r=align(h.t,E,j=>{const w=R.P[Math.min(a+j,R.P.length-1)],at=a+j===R.O[w]?0:-.45,x=j-k0;return at+(x===0?0:x<0?-(.9+Math.min(1.2,-x*.012)):-Math.min(7,.5+x*.24))},j=>j===0||R.P[a+j]!==R.P[a+j-1]);
    const g=gain(h.t);
    if(r.score<g*(this.fresh?.45:.42)){
      if(!final)return{st:'unclear'};
      this.lost++;const t=(this.miss||'')+h.t;this.miss=t.slice(-90);
      const nr=this.near;this.near=this.pos;const l=this.locate(this.miss);this.near=nr;
      if(l&&l.sc>gain(this.miss)*.7&&gain(this.miss)>9){let w=R.P[l.f];if(R.O[w]<l.f-1)w++;if(Math.abs(w-this.pos)>2){const from=this.pos;this.close();const redo=this.auto&&this.marks.size<16;if(redo){for(const w of[...this.marks.keys()])this.set(w)}this.pos=w;this.start=w;this.grace=w+1;const mt=this.miss;this.miss='';this.lost=0;if(redo){if(this.onLocate)this.onLocate(w)}else if(this.onJump)this.onJump(from,w);this.seg={base:w,old:new Map()};this.fresh=true;this.hear1({t:mt,p:Array(mt.length).fill(.9)},{final:true,cut});return{st:'ok',jump:true}}}
      this.unc=true;this.close();return{st:'unclear'}}
    this.miss='';this.lost=0;
    this.al={ops:r.ops,a,t:h.t,f:h.f,base,first:R.P[Math.min(a+r.from,R.P.length-1)]};
    // جمع نتيجة كل كلمة
    let C=new Map();const passes=[C],first=Math.min(R.P[a+r.from],...r.ops.filter(o=>o[0]==='b').map(o=>R.P[a+o[2]])),get=w=>{let c=C.get(w);if(!c){c={ok:0,n:gain(R.W[w]),hard:0,soft:0,tail:0,ins:0};C.set(w,c)}return c};
    let lastW=first,lastOk=first-1;
    // هل كاد الحرف المتوقَّع يُسمع في موضعه؟ عندئذ لا نجزم بالخطأ
    const near2=(i,e,del)=>{if(!h.alt||!h.f)return 0;const a=del?(i?h.f[i-1]:-9):i>1?h.f[i-2]:-9,b=del?(i<h.f.length?h.f[i]:1e9):i+2<h.f.length?h.f[i+2]:1e9;let m=0;for(const[t,c,v]of h.alt)if(t>=a&&t<=b&&(c===e||near.has(c+e))&&v>m)m=v;return m},EV=.008;
    for(const[o,i,j]of r.ops){if(o==='b'){C=new Map();passes.push(C);lastW=Math.max(lastW,0);continue}const p=Math.min(a+j,R.P.length-1),w=o==='i'?(j&&a+j===R.O[R.P[p]]?R.P[p]-1:R.P[p]):R.P[p],c=get(Math.max(w,first));lastW=Math.max(lastW,w);
      const e=R.S[p],q=h.p[Math.min(i,h.p.length-1)],end=p===R.O[w+1]-1;
      if(o==='=') {c.ok+=wt(e);lastOk=w}
      else if(o==='s'){if(LONG.includes(e)||LONG.includes(h.t[i])||e==='ء'||q<.8)c.soft++;else if(near.has(h.t[i]+e)){if(end&&(e==='ت'||e==='ن'||e==='م'))c.tail++;else if(q>.97)c.near=(c.near||0)+1;else c.soft++}else if(end)c.tail++;else if(near2(i,e)>EV)c.soft++,c.ev=(c.ev||0)+1;else if('عحهء'.includes(e))c.weak=(c.weak||0)+1;else c.hard++}
      else if(o==='d'){if(wt(e)<1)c.soft+=.5;else if(end)c.tail++;else if(near2(i,e,1)>EV)c.soft++,c.ev=(c.ev||0)+1;else if('عحهء'.includes(e))c.weak=(c.weak||0)+1;else c.hard+=.8}
      else{const x=h.t[i];if(wt(x)<1||q<.85)c.soft+=.3;else c.ins++}}
    // كلمة أعادها: يُعتمد أصح مرّاتها
    const ends=passes.map(P=>Math.max(...P.keys())),endW=ends[ends.length-1];C=new Map();passes.forEach((P,z)=>P.forEach((c,w)=>{const o=C.get(w);if(!o||c.ok/Math.max(.5,c.n)-(c.hard+c.ins)*.1>o.ok/Math.max(.5,o.n)-(o.hard+o.ins)*.1)C.set(w,c);C.get(w).cutPass=z<passes.length-1&&w===ends[z]&&(!o||C.get(w)===c)}));
    // آخر المقطع: لا يُحكم على الكلمة حتى يُسمع ما بعدها
    const N=[...C.keys()].sort((x,y)=>x-y),stop=final&&!cut?lastW:lastW-(final?1:2),M=new Map();
    // جودة ما سُمع في بقية المقطع: إن كان السمع كله مشوشًا فالكلمة «غير واضحة» لا «خطأ»
    let gs=0,go=0;for(const[w,c]of C){if(!c.n||w>=lastW)continue;gs+=c.n;go+=Math.min(c.ok,c.n)}
    let gk=0,bk=0;for(const[w,k]of this.marks)if(w<base)k==='ok'||k==='fix'?gk++:bk++;
    const trust=gk>=8&&bk<=gk*.15;   // قارئ يُسمع بوضوح من أول الجلسة
    const clear=c=>{const n=gs-c.n,o=go-Math.min(c.ok,c.n);return n>=(trust?2:7)&&o/n>=.86};
    let end=Math.min(stop,lastOk);
    // آخر كلمتين تظهران فور اكتمال حروفهما، ولا يُنتظر ما بعدهما
    const now=w=>{const c=C.get(w);return !!c&&!c.cutPass&&c.ok>=c.n-.01&&!(c.hard||c.near||c.ins||c.weak||c.tail)};
    for(const w of N){if(w>stop){if(R.W[w]&&(final&&!cut||!now(w)))break;if(R.W[w])M.set(w,'ok');if(end===w-1)end=w;continue}const c=C.get(w);if(!R.W[w])continue;const rt=c.ok/Math.max(.5,c.n);let k;
      const E1=w===first&&(edge||!this.fresh&&w<base),last=w===lastW||w===endW||c.cutPass;
      if(!c.n)k='ok';else if(c.ok===0||rt<.2)k=c.n<1.1&&(w===lastW||!c.hard)?'soft':(c.hard+c.near+c.ins>0&&c.ins>1?'bad':'miss');
      else{const bad=c.hard+(c.weak||0)*(rt<.6?.8:.4)+(c.near||0)*.35+(c.ins>=2?1:c.ins*.4)+(c.tail&&!last?.35:0);
        k=bad>=1.7||(bad>=.75&&rt<.86&&c.n>=1.6)?'bad':bad>=.75||rt<.55?'soft':'ok'}
      if(k==='miss'&&((c.ev||0)>=c.n*.5||c.n<1.6))k='soft';
      if(k==='bad'&&!clear(c)||w===this.start&&k!=='ok')k='soft';
      if((E1||this.unc&&w<=base+1)&&k!=='ok')k='soft';
      if(final&&!cut&&last&&k!=='ok'&&rt<.75&&c.n>1.5&&k!=='bad')k='soft';
      if(w<this.grace&&k!=='ok')k='soft';
      if(this.hadr&&k==='bad'&&rt>=.4)k='soft';
      M.set(w,k)}
    // خطأ بجوار كلمة لم تُسمع بوضوح، أو في آخر كلمة: لا يُجزم به
    const K=[...M.keys()],wrong=k=>k==='bad'||k==='miss';
    for(let z=0;z<K.length;z++)if(wrong(M.get(K[z]))){let y=z;while(y+1<K.length&&wrong(M.get(K[y+1])))y++;
      const a=z?M.get(K[z-1]):'ok',b=y+1<K.length?M.get(K[y+1]):'ok',tail=K[y]===lastW&&(C.get(lastW).ok<C.get(lastW).n*.5);
      if(a==='soft'||b==='soft'||tail)for(let q=z;q<=y;q++)M.set(K[q],'soft');z=y}
    for(const w of[...M.keys()])if(w>stop&&w>end)M.delete(w);this.apply(M,base,end+1,first,final);out.fresh=this.fresh;
    if(final){this.fresh=false;this.unc=false;this.close()}
    return out}
  apply(M,base,to,first,final){const S=this.seg;
    // نبدأ من حال ما قبل المقطع كل مرة، فالنظرة الأخيرة أصدق
    const T=new Map(S.old);
    for(let w=base;w<Math.max(to,base);w++){if(!M.has(w)&&this.R.W[w])M.set(w,w<this.grace?'soft':'miss')}
    for(const[w,k]of M){if(w>=Math.max(to,base)&&w>=base)continue;const was=S.old.has(w)?S.old.get(w):w<base?this.marks.get(w):undefined;
      if(w<base){if(k==='ok'&&(was==='bad'||was==='miss'||was==='soft'))T.set(w,was==='soft'?'ok':'fix');continue}
      if(this.hint0&&this.hint0.has(w)){T.set(w,'hint');continue}
      T.set(w,this.read&&k==='soft'?'ok':k)}
    for(const w of S.now||[])if(!T.has(w))this.set(w,S.old.get(w));
    for(const[w,k]of T){if(w<base&&!S.old.has(w))S.old.set(w,this.marks.get(w));this.set(w,k)}
    S.now=new Set([...T.keys()]);
    this.pos=Math.max(base,to,this.hintPos||0)}
  close(){this.seg=null;this.hintPos=0}
  set(p,k){const o=this.marks.get(p);if(o===k)return;if(k==null)this.marks.delete(p);else this.marks.set(p,k);if(this.onMark)this.onMark(p,k)}
  /* كلمة كشفها القارئ بيده */
  tap(p){(this.hint0=this.hint0||new Set()).add(p);this.set(p,'hint')}
  hint(){if(this.pos==null||this.pos>=this.R.W.length)return null;const p=this.pos++;(this.hint0=this.hint0||new Set()).add(p);this.hintPos=this.pos;this.set(p,'hint');return p}
  stats(){const c={ok:0,bad:0,miss:0,soft:0,fix:0,hint:0};for(const k of this.marks.values())if(k in c)c[k]++;return c}
}
root.MZS={SURE,Session,Ref,align};
})(typeof self!=='undefined'?self:globalThis);
