/* جلسة التسميع: تتبع القارئ في المصحف كله كلمة كلمة، وتحكم على كل كلمة. لا واجهة هنا ولا صوت. */
(function(root){
'use strict';
const norm=s=>(s||'').replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u08d3-\u08ff]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/[^\u0627-\u064a]/g,'').replace(/^([وفب]{0,2})اليل$/,'$1الليل');
const words=t=>(t||'').split(/\s+/).map(norm).filter(Boolean);
const soft=s=>s.replace(/(?!^)[اويء]/g,'');
function lev(a,b){const m=a.length,n=b.length;if(!m||!n)return m+n;let p=Array.from({length:n+1},(_,j)=>j);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
/* درجة التشابه: 1 مطابقة. ما اختلف بحرف مدّ في وسطه يُعدّ مطابقًا لأنه من رسم الكلمة (ولكن/ولاكن)،
   إلا إن كان المسموع كلمة أخرى من كلمات المصحف (قل/قال) */
const SC=new Map();let VOC=null;
function sim(a,b){if(a===b)return 1;const k=a+'|'+b;let v=SC.get(k);if(v!==undefined)return v;
  const x=soft(a),y=soft(b);v=x===y&&x.length>1&&a[0]===b[0]?(VOC&&VOC.has(a)?.8:.97):1-lev(a,b)/Math.max(a.length,b.length);if(SC.size>60000)SC.clear();SC.set(k,v);return v}
const OK=.9,NEAR=.6;
/* محاذاة المسموع H بالمنتظر E. البداية والنهاية في E حرّتان إن طُلب. تعيد العمليات والدرجة */
function align(H,E,free){
  const m=H.length,n=E.length,J=n+1,s=new Float64Array((m+1)*J),b=new Uint8Array((m+1)*J),G=.5,X=.45;
  for(let j=1;j<=n;j++){s[j]=free?0:-G*j;b[j]=1}
  for(let i=1;i<=m;i++){for(let j=0;j<=n;j++){let v=s[(i-1)*J+j]-X,k=2;
    if(j){let t=s[i*J+j-1]-G;if(t>v){v=t;k=1}const q=sim(H[i-1],E[j-1]);t=s[(i-1)*J+j-1]+(q>=OK?1:q>=NEAR?q*.75:-.7);if(t>v){v=t;k=3}
      if(j>1&&H[i-1]===E[j-2]+E[j-1]){t=s[(i-1)*J+j-2]+1.8;if(t>v){v=t;k=5}}
      if(i>1&&H[i-2]+H[i-1]===E[j-1]){t=s[(i-2)*J+j-1]+1;if(t>v){v=t;k=6}}}
    s[i*J+j]=v;b[i*J+j]=k}}
  let e=0,mx=-1e9;for(let j=0;j<=n;j++)if(s[m*J+j]>mx+1e-9){mx=s[m*J+j];e=j}
  const ops=[];let i=m,j=e;while(i>0||(j>0&&!free)){const k=i?b[i*J+j]:1;if(k===1){ops.push({t:'d',e:j-1});j--}else if(k===2){ops.push({t:'i',h:i-1});i--}else if(k===3){ops.push({t:'s',e:j-1,h:i-1,q:sim(H[i-1],E[j-1])});i--;j--}else if(k===5){ops.push({t:'s',e:j-1,h:i-1,q:1},{t:'s',e:j-2,h:i-1,q:1});i--;j-=2}else{ops.push({t:'s',e:j-1,h:i-1,q:1});i-=2;j--}}
  ops.reverse();return{ops,score:mx,from:j,to:e}
}
const BASM=['بسم','الله','الرحمن','الرحيم'],AUDH=['اعوذ','بالله'];
class Session{
  /* W: كلمات المصحف كلها بعد norm. o.pos: موضع البداية أو null ليبحث عنه. o.near: موضع الصفحة المفتوحة */
  constructor(W,o={}){this.W=W;if(Session.vw!==W){VOC=new Set(W);Session.vw=W;SC.clear()}this.pos=o.pos??null;this.near=o.near||0;this.hadr=!!o.hadr;this.read=!!o.read;this.marks=new Map();this.buf=[];this.lost=0;this.grace=0;this.tail=null;this.start=this.pos;this.at=null}
  want(a,b){const r=[];for(let p=a;p<b&&p<this.W.length;p++)r.push(this.W[p]);return r}
  strip(h,p){let k=h.findIndex((x,i)=>x===AUDH[0]&&h[i+1]===AUDH[1]);if(k===0)h=h.slice(Math.min(h.length,h[4]==='الرجيم'?5:h.indexOf('الرجيم')>0?h.indexOf('الرجيم')+1:2));
    if(BASM.every((x,i)=>h[i]===x)&&(p==null||(this.W[p]!=='بسم'&&this.W[this.start]!=='بسم')))h=h.slice(4);return h}
  /* البحث عن الموضع: في الجوار أولًا، ثم في المصحف كله بفهرس الكلمات الثنائية */
  locate(h){
    if(h.length<3)return null;
    const tryAt=(a,b)=>{const r=align(h,this.want(a,b),true),n=r.ops.filter(o=>o.t==='s'&&o.q>=OK).length,first=r.ops.find(o=>o.t==='s'&&o.q>=OK);return first&&n>=Math.max(3,h.length*.6)?{p:a+first.e,n,sc:r.score,h:first.h}:null};
    const nr=tryAt(Math.max(0,this.near-20),this.near+320);
    if(nr&&nr.n>=h.length*.75)return nr;
    if(!Session.ix||Session.ixW!==this.W){const ix=new Map();for(let p=0;p+1<this.W.length;p++){const k=this.W[p]+' '+this.W[p+1];const a=ix.get(k);a?a.push(p):ix.set(k,[p])}Session.ix=ix;Session.ixW=this.W}
    const votes=new Map();for(let i=0;i+1<h.length;i++){const a=Session.ix.get(h[i]+' '+h[i+1]);if(a&&a.length<400)for(const p of a){const q=p-i>>2;votes.set(q,(votes.get(q)||0)+1/Math.sqrt(a.length));}}
    const top=[...votes].sort((x,y)=>y[1]-x[1]).slice(0,8),res=[];for(const[q]of top){const r=tryAt(Math.max(0,q*4-8),q*4+h.length*2+12);if(r&&!res.some(x=>Math.abs(x.p-r.p)<12))res.push(r)}
    if(nr&&!res.some(x=>Math.abs(x.p-nr.p)<12))res.push(nr);
    res.sort((x,y)=>y.sc-x.sc||Math.abs(x.p-this.near)-Math.abs(y.p-this.near));
    if(!res.length||res[0].n<h.length*.6)return null;
    if(res[1]&&res[1].sc>res[0].sc-.6&&h.length<12&&!(Math.abs(res[0].p-this.near)<320))return null;   // موضعان متشابهان: ننتظر كلمات أكثر
    return res[0]
  }
  set(p,k){const o=this.marks.get(p);if(o===k||(o==='hint'&&k))return;if(k==null)this.marks.delete(p);else this.marks.set(p,k);if(this.onMark)this.onMark(p,k)}
  tailOnly(a,b){const x=a.replace(/[اوي]+$/,''),y=b.replace(/[اوي]+$/,'');return x.length>1&&x===y}
  kind(p,q,conf,h,edge){                       // حكم كلمة سُمعت في موضعها
    if(q>=OK)return'ok';
    if(edge)return'soft';                 // عند موضع قصّ الصوت لا يُجزم بالخطأ
    if(this.tailOnly(h,this.W[p]))return'soft';   // المدّ الأخير يسقط لفظًا قبل الساكن (ضلّوا السبيل)
    if(this.hadr)return q>=.34||conf<.9?'soft':'bad';
    return conf<.9||(q>=.75&&h.length>=6&&h[0]===this.W[p][0]&&h[h.length-1]===this.W[p][this.W[p].length-1])?'soft':'bad'
  }
  /* نص مقطع. cut: لم يسكت القارئ بعده، فآخر كلمة قد تكون ناقصة */
  feed(text,{cut=false,conf=1}={}){
    let h=words(text),fresh=false;const cutBefore=this.cutPrev;this.cutPrev=cut;if(!h.length)return{st:'none'};
    if(this.pos==null){h=this.strip(this.buf.concat(h),null).slice(-40);this.buf=h;const r=this.locate(h);if(!r)return{st:'wait'};
      this.buf=[];this.pos=this.start=r.p;h=h.slice(r.h);fresh=true;this.grace=r.p+5;if(this.onLocate)this.onLocate(r.p)}
    else h=this.strip(h,this.pos);
    if(!h.length)return{st:'ok'};
    // يجوز أن يرجع القارئ إلى ما قبل موضعه ليعيده
    const back=fresh?0:Math.min(40,this.pos-Math.max(0,this.start));let best=null;
    for(let k=0;k<=back;k++){const a=this.pos-k,r=align(h,this.want(a,a+h.length*2+14),false),sc=r.score-(k?.35+k*.01:0);if(!best||sc>best.sc+1e-9)best={r,a,sc}}
    const{r,a}=best,hit=r.ops.filter(o=>o.t==='s'&&o.q>=OK).length;
    if(hit<Math.max(1,h.length*.4)){
      this.lost++;this.buf=this.buf.concat(h).slice(-40);
      // انتقل إلى موضع آخر من المصحف
      if(this.buf.length>=5){const near=this.near;this.near=this.pos;const l=this.locate(this.buf);this.near=near;if(l&&l.n>=Math.max(4,this.buf.length*.7)&&Math.abs(l.p-this.pos)>2){const from=this.pos;this.buf=[];this.lost=0;const t=h;this.pos=l.p;this.start=Math.min(this.start,l.p);this.grace=l.p+3;if(this.onJump)this.onJump(from,l.p);const s0=this.start;this.start=l.p;const z=this.feed(t.join(' '),{cut,conf});this.start=Math.min(s0,l.p);return{...z,jump:true}}}
      if(h.length<3||hit===0)return{st:'unclear'};
    }else{this.lost=0;this.buf=[]}
    // نهاية المقطع: لا يُحكم على ما بعد آخر كلمة سُمعت صحيحة إن كان الصوت مقطوعًا
    let last=-1;r.ops.forEach((o,i)=>{if(o.t==='s'&&o.q>=OK)last=i});
    let ops=r.ops;
    if(cut){const l=ops.map(o=>o.t).lastIndexOf('s');if(l>=0&&!(ops[l].q>=OK&&ops[l].h===h.length-1&&h[h.length-1]===this.W[a+ops[l].e]))ops=ops.slice(0,Math.min(l,last+1))}
    else if(last>=0){while(ops.length&&ops[ops.length-1].t==='d')ops=ops.slice(0,-1)}
    let end=a-1;const gap=[],firstOk=ops.findIndex(o=>o.t==='s'&&o.q>=OK);let ix=-1;
    for(const o of ops){ix++;if(o.t==='i')continue;const edge=cutBefore&&ix<firstOk;const p=a+o.e;end=Math.max(end,p);const old=this.marks.get(p);let k;
      if(o.t==='d')k='miss';else k=this.kind(p,o.q,conf,h[o.h],edge);
      if(p<this.pos){                       // أعاد كلمة مرّ بها
        if(k==='ok'&&(old==='bad'||old==='miss'||old==='soft'))this.set(p,'fix');continue}
      if(k==='miss'){if(edge&&p>=this.pos&&firstOk<=2){this.set(p,'soft');continue}gap.push(p);continue}
      if(p<this.grace&&k!=='ok')k='ok';     // أول الكلمات لمعرفة الموضع فقط
      this.set(p,k==='soft'&&this.read?'ok':k)}
    // ترك آية كاملة أو أكثر في الحدر والقراءة لا يُحسب إلا مجتمعًا
    for(const p of gap){if(p>=this.pos&&p<=end){if(p<this.grace)this.set(p,'soft');else if(this.hadr&&gap.length<2)this.set(p,'soft');else this.set(p,'miss')}}
    if(end+1>this.pos)this.pos=end+1;
    return{st:'ok',hit}
  }
  /* نظرة سريعة أثناء القراءة: الكلمات التي سُمعت صحيحة متتابعة من الموضع، بلا حكم */
  peek(text){if(this.pos==null)return[];let h=this.strip(words(text),this.pos);h=h.slice(0,-1);if(!h.length)return[];const r=align(h,this.want(this.pos,this.pos+h.length+8),false),o=[];for(const x of r.ops){if(x.t==='s'&&x.q>=OK)o.push(this.pos+x.e);else if(x.t!=='i')break}return o}
  hint(){if(this.pos==null||this.pos>=this.W.length)return null;const p=this.pos++;this.set(p,'hint');return p}
  stats(){const c={ok:0,bad:0,miss:0,soft:0,fix:0,hint:0};for(const k of this.marks.values())c[k]++;return c}
}
root.MZS={Session,norm,words,sim,align,OK};
})(typeof self!=='undefined'?self:globalThis);
