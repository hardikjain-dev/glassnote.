/* size setting: CSS zoom on the page, with the position helpers corrected so dragging and menus still line up */
const ZKEY='glassnote-zoom',ZSTEPS=[70,80,90,100,110,125,150,175];
let Z=1;try{const z=+localStorage.getItem(ZKEY);if(z>=.7&&z<=1.75)Z=z}catch(e){}
const zo={on:false,d:[]};
function zshim(on){
if(on===zo.on)return;zo.on=on;
const def=(o,n,d)=>{zo.d.push([o,n,Object.getOwnPropertyDescriptor(o,n)]);Object.defineProperty(o,n,d)};
if(!on){zo.d.reverse().forEach(([o,n,d])=>{if(d)Object.defineProperty(o,n,d);else delete o[n]});zo.d=[];return}
const rect=r=>new DOMRect(r.x/Z,r.y/Z,r.width/Z,r.height/Z);
const wrap=(o,n,fn)=>{const g=o[n];def(o,n,{value:function(...a){return fn(g.apply(this,a),a,this)},writable:true,configurable:true})};
wrap(Element.prototype,'getBoundingClientRect',r=>rect(r));
wrap(Element.prototype,'getClientRects',l=>[...l].map(rect));
wrap(Range.prototype,'getBoundingClientRect',r=>rect(r));
wrap(Range.prototype,'getClientRects',l=>[...l].map(rect));
const ev=(proto,names)=>names.forEach(n=>{const d=Object.getOwnPropertyDescriptor(proto,n);if(!d||!d.get)return;def(proto,n,{get(){return d.get.call(this)/Z},configurable:true,enumerable:true})});
ev(MouseEvent.prototype,['clientX','clientY','pageX','pageY','x','y']);
if(window.Touch)ev(Touch.prototype,['clientX','clientY','pageX','pageY']);
['innerWidth','innerHeight','scrollX','scrollY','pageXOffset','pageYOffset'].forEach(n=>{const d=Object.getOwnPropertyDescriptor(window,n);if(!d||!d.get)return;def(window,n,{get(){return d.get.call(window)/Z},set:d.set,configurable:true,enumerable:true})});
const pt=(o,n)=>{const g=o[n];def(o,n,{value:function(x,y){return g.call(this,x*Z,y*Z)},writable:true,configurable:true})};
pt(Document.prototype,'elementFromPoint');pt(Document.prototype,'elementsFromPoint');
['scrollTo','scrollBy','scroll'].forEach(n=>{const g=window[n];def(window,n,{value:function(a,b){if(a&&typeof a==='object'){const o={...a};if(o.left!=null)o.left*=Z;if(o.top!=null)o.top*=Z;return g.call(window,o)}return g.call(window,a*Z,b*Z)},writable:true,configurable:true})})
}
if(Z!==1)zshim(true);
const $=i=>document.getElementById(i);
const openLink=u=>window.open(u,'_blank','noopener');
const p=x=>String(x).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
const el=(tag,text,cls,css)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;if(css)e.style.cssText=css;return e};
const el0=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text!=null)e.textContent=text;return e};
/* haptics: named patterns (on, off, on, off... in ms), so each kind of action has its own feel.
   The Android app can map the same names onto native haptics later. */
const COARSE=matchMedia('(pointer:coarse)'),PAGE=matchMedia('(max-width:600px)');
const HAPTICS={
tick:5,          /* a light tap: calendar days, small toggles */
tap:8,           /* any button */
select:[12,28,6],/* picking a task or note */
thwip:[10,14,6,14,3],/* a fading swish: switching tabs and views */
toggle:[7,22,11],/* switches and segmented choices */
open:[6,18,10],  /* a panel or page opening */
close:[9,18,5],  /* ...and closing */
lift:14,         /* picking something up to drag */
drop:[6,26,12],  /* setting it down */
done:[8,40,18],  /* ticking a task off */
undone:6,
delete:[16,30,26],/* removing something */
warn:[22,45,22,45,22],/* something can't be done */
snap:9           /* a swipe crossing its point of no return */
};
let hapticAt=0;
const haptic=ms=>{try{const v=typeof ms==='string'?HAPTICS[ms]:ms;if(v!=null&&COARSE.matches&&navigator.vibrate){navigator.vibrate(v);hapticAt=performance.now()}}catch(e){}};
const icon=n=>{const i=el('i',null,'ti ti-'+n);i.setAttribute('aria-hidden','true');return i};
const btn=(text,fn,cls)=>{const b=el('button',text,cls);b.onclick=fn;return b};
const can='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="lid"><path d="M4 7h16M9 7V4h6v3"/></g><path d="M6 10l1 10h10l1-10M10 11v5M14 11v5"/></svg>';
const ibtn=(n,label,fn,cls)=>{const b=btn(null,fn,'ib '+(cls||''));if(n==='trash'){b.classList.add('trash','ghost');b.innerHTML=can}else b.append(icon(n));b.title=label;b.setAttribute('aria-label',label);return b};
const animQ=new Map();const anim=(e,a)=>{if(!animQ.size)queueMicrotask(()=>{const q=[...animQ];animQ.clear();q.forEach(([x])=>x.style.animation='none');if(q.length)q[0][0].offsetWidth;q.forEach(([x,y])=>x.style.animation=y+' .3s ease')});animQ.set(e,a)};
let _ft=-1,_dt=16.667;const fk=k=>{const t=document.timeline.currentTime;if(t!==_ft){_dt=_ft<0?16.667:Math.min(33,Math.max(4,t-_ft));_ft=t}return 1-Math.pow(1-k,_dt/16.667)};
const RMQ=matchMedia('(prefers-reduced-motion:reduce)'),still=()=>RMQ.matches;
/* on touch screens a panel marked data-snap skips the height glide: growing a glass panel frame by frame re-blurs it every frame,
   which is what made the notes view stutter on phones. Its content still springs in. */
const slide=(e,h0,h1,ms)=>{if(h0===h1||still()||(COARSE.matches&&e.dataset.snap))return null;e.style.overflow='hidden';return e.animate([{height:h0+'px'},{height:h1+'px'}],{duration:ms,easing:'cubic-bezier(.25,.8,.35,1)'})};
const grow=(e,fn)=>{const h0=e.offsetHeight;fn();const a=slide(e,h0,e.offsetHeight,240);if(a)a.onfinish=()=>e.style.overflow=''};
const ctx=document.createElement('canvas').getContext('2d');
function bubble(label,aria,onEnter,small){
const i=el('input',null,'add'+(small?' sm':''));i.type='text';i.placeholder='+';i.setAttribute('aria-label',aria);
let over=false;
const set=()=>{const o=over||document.activeElement===i||!!i.value,lb=i._lab||label;i.classList.toggle('open',o);i.placeholder=o?lb:'+';
if(o){const s=getComputedStyle(i);ctx.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;i.style.width=Math.ceil(Math.max(ctx.measureText(lb).width,ctx.measureText(i.value).width))+(small?24:32)+'px'}else i.style.width=''};
i.onmouseenter=()=>{over=true;set()};i.onmouseleave=()=>{over=false;set()};i.onfocus=set;i.onblur=set;i.oninput=()=>{i.style.transition='none';set();i.offsetWidth;i.style.transition=''};
i.enterKeyHint='enter';
/* phone keyboards don't always send a clean Enter keydown (mid-word suggestions swallow it), so keyup is a backup */
let sent=0;const fire=()=>{const v=i.value.trim();if(!v||performance.now()-sent<350)return;sent=performance.now();onEnter(v)};
i.onkeydown=e=>{if((e.key==='Enter'||e.keyCode===13)&&!e.isComposing)fire()};
i.onkeyup=e=>{if(e.key==='Enter'||e.keyCode===13)fire()};
i._send=fire;i._set=set;
return i
}
const NS='http://www.w3.org/2000/svg';
function logo(){
const L=$('logo');L.textContent='';
const s=document.createElementNS(NS,'svg');s.setAttribute('height','62');s.setAttribute('aria-hidden','true');L.append(s);
let x=3;
[...'glassnote.'].forEach(c=>{const g=document.createElementNS(NS,'g'),w=document.createElementNS(NS,'g'),t=document.createElementNS(NS,'text');t.textContent=c;t.setAttribute('x',x);t.setAttribute('y',43);w.setAttribute('filter','url(#lg)');w.append(t);const glint=t.cloneNode(true);glint.setAttribute('class','gl');g.append(w,glint);s.append(g);x+=(t.getComputedTextLength()||24)+1});
s.setAttribute('width',x+4);s.setAttribute('viewBox','0 0 '+(x+4)+' 62');
if(typeof gateLogo==='function')gateLogo()
}
logo();
if(document.fonts)document.fonts.load("900 46px 'Playfair Display'").then(logo,logo);
function wave(svg,e){
if(!svg||svg.dataset.busy||still())return;svg.dataset.busy='1';
const letters=[...svg.children];
let from=0,best=Infinity;
letters.forEach((s,n)=>{const r=s.getBoundingClientRect(),d=Math.abs(e.clientX-(r.left+r.width/2));if(d<best){best=d;from=n}});
const runs=letters.map((s,n)=>{const delay=Math.abs(n-from)*35;
s.lastChild.animate([{opacity:0},{opacity:.9,offset:.45},{opacity:0}],{duration:dark?380:520,delay,easing:'ease-in-out'});
return s.animate([{transform:'translateY(0)'},{transform:'translateY(-3px)',offset:.45},{transform:'translateY(0)'}],{duration:300,delay,easing:'ease-out'}).finished});
Promise.all(runs).finally(()=>delete svg.dataset.busy)
}
$('logo').addEventListener('mouseenter',e=>wave($('logo').firstChild,e));
/* touch never "leaves" the logo, so mouseenter only fires once: wave on every tap instead */
$('logo').addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'){haptic('thwip');wave($('logo').firstChild,e)}});
function gateLogo(){
const old=document.querySelector('#gate svg');if(!old)return;
const copy=$('logo').firstChild.cloneNode(true);delete copy.dataset.busy;
copy.addEventListener('mouseenter',e=>wave(copy,e));
old.replaceWith(copy)
}
let cats=[{id:1,name:'School',color:'#4f7cac'},{id:2,name:'Work',color:'#4d8f83'},{id:3,name:'Personal',color:'#9a6d92'}];
const swatches=['#4f7cac','#4d8f83','#9a6d92','#8fa8cf','#8dbfae','#b7a4d6','#d79bb0','#d9a089','#c9ae72','#9bb58a','#8e9aaf','#b08f8f'];
const now=new Date();
let uid=10,nextColor=3,sel=iso(now),view=new Date(now.getFullYear(),now.getMonth(),1),last=0,startY=0,picking=null,editing=false,dark=false;
let tasks=[{t:'Try checking me off',c:1,d:sel,done:false}];
