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
const icon=n=>{const i=el('i');setIcon(i,n);i.setAttribute('aria-hidden','true');return i};
const btn=(text,fn,cls)=>{const b=el('button',text,cls);b.onclick=fn;return b};
const can='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="lid"><path d="M4 7h16M9 7V4h6v3"/></g><path d="M6 10l1 10h10l1-10M10 11v5M14 11v5"/></svg>';
const ibtn=(n,label,fn,cls)=>{const b=btn(null,fn,'ib '+(cls||''));if(n==='trash'){b.classList.add('trash','ghost');if(!ibtn.can){const h=document.createElement('template');h.innerHTML=can;ibtn.can=h.content.firstChild}b.append(ibtn.can.cloneNode(true))}else b.append(icon(n));b.title=label;b.setAttribute('aria-label',label);return b};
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
/* ---------- the logo ----------
   Each letter is glass (the #lg filter). The light is one gradient laid across the whole word, so it
   moves through the letters as a single band. See logoForm (opening), sweep and logoLive (hover). */
let logoIntro=false;
function logo(intro){
const L=$('logo');L.textContent='';
const s=document.createElementNS(NS,'svg');s.setAttribute('height','62');s.setAttribute('aria-hidden','true');L.append(s);
const defs=document.createElementNS(NS,'defs'),gr=document.createElementNS(NS,'linearGradient');gr.id='lgsw';gr.setAttribute('gradientUnits','userSpaceOnUse');gr.setAttribute('x1','-90');gr.setAttribute('x2','0');gr.setAttribute('y1','0');gr.setAttribute('y2','18');
/* a white core with faint blue and violet edges, like light split by glass */
[[0,0,'#9db7ee'],[.3,.45,'#9db7ee'],[.5,1,'#fff'],[.7,.45,'#c3adf0'],[1,0,'#c3adf0']].forEach(([o,a,c])=>{const st=document.createElementNS(NS,'stop');st.setAttribute('offset',o);st.setAttribute('stop-color',c);st.setAttribute('stop-opacity',a);gr.append(st)});
defs.append(gr);s.append(defs);
let x=3;
[...'glassnote.'].forEach(c=>{const g=document.createElementNS(NS,'g'),w=document.createElementNS(NS,'g'),t=document.createElementNS(NS,'text');t.textContent=c;t.setAttribute('x',x);t.setAttribute('y',43);w.setAttribute('filter','url(#lg)');w.append(t);const glint=t.cloneNode(true);glint.setAttribute('class','gl');glint.style.fill='url(#lgsw)';g.setAttribute('class','lt');g.append(w,glint);s.append(g);x+=(t.getComputedTextLength()||24)+1});
s.setAttribute('width',x+4);s.setAttribute('viewBox','0 0 '+(x+4)+' 62');s._w=x+4;
logoBind(s);
if(typeof gateLogo==='function')gateLogo();
if(intro&&!logoIntro&&!still()){logoIntro=true;logoForm(s)}
}
logo();
if(document.fonts)document.fonts.load("900 46px 'Playfair Display'").then(()=>logo(true),()=>logo(true));
/* the word forms: each letter condenses out of a soft blur, falls into place on a spring, and the
   full stop lands last with a drop; then a slow band of light crosses the finished word */
function logoForm(svg){
if(still()||!svg)return;
const gs=[...svg.querySelectorAll('g.lt')],n=gs.length;svg._busy=1;
gs.forEach((g,i)=>{g.style.transform='';
if(i===n-1)g.animate([{opacity:0,transform:'translateY(-34px) scale(.6)'},{opacity:1,transform:'translateY(0) scale(1.25,.7)',offset:.55},{transform:'translateY(-7px) scale(.92,1.1)',offset:.75},{transform:'translateY(0) scale(1.05,.95)',offset:.9},{opacity:1,transform:'none'}],{duration:900,delay:260+i*75,easing:'cubic-bezier(.45,0,.4,1)',fill:'backwards'});
else g.animate([{opacity:0,filter:'blur(7px)',transform:'translateY(-16px) rotate('+(i%2?6:-6)+'deg) scale(1.3)'},{opacity:1,filter:'blur(0px)',offset:.5},{transform:'translateY(2px) rotate(0deg) scale(.97,1.04)',offset:.72},{opacity:1,filter:'blur(0px)',transform:'none'}],{duration:980,delay:120+i*75,easing:'cubic-bezier(.2,.75,.25,1)',fill:'backwards'})});
const end=260+(n-1)*75+900;
setTimeout(()=>{svg._busy=0;sweep(svg,1,1300)},end-250)}
/* a band of light glides across the word (dir 1: left to right) */
function sweep(svg,dir,ms){
const gr=svg.querySelector('linearGradient');if(!gr||svg._sw||still())return;svg._sw=1;
const W=(svg.viewBox&&svg.viewBox.baseVal&&svg.viewBox.baseVal.width)||300,D=ms||900,t0=performance.now(),ease=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
svg.querySelectorAll('text.gl').forEach(t=>t.style.opacity=dark?.6:1);
const step=now=>{const k=Math.min(1,(now-t0)/D),p=ease(k),off=dir>0?-80+p*(W+160):W+80-p*(W+160);
gr.setAttribute('gradientTransform','translate('+off.toFixed(1)+' 0)');
if(k<1&&svg.isConnected)requestAnimationFrame(step);else{svg._sw=0;if(!svg._hov)svg.querySelectorAll('text.gl').forEach(t=>t.style.opacity='')}};
requestAnimationFrame(step)}
/* hovering: the word becomes a liquid surface under the cursor. Letters near it rise, swell and lean
   toward it on springs, the light follows the cursor through the glass, and everything settles with a
   soft wobble when you leave. Touch: a finger-width swell travels across the word. */
function logoLive(svg){
if(svg._live)return svg._live;
const gs=[...svg.querySelectorAll('g.lt')],gr=svg.querySelector('linearGradient'),gl=[...svg.querySelectorAll('text.gl')];
const st=gs.map(()=>({y:0,vy:0,s:0,vs:0,r:0,vr:0})),L={mx:null,raf:0,cx:[],lightX:null,lv:0};
const measure=()=>{const R=svg.getBoundingClientRect(),W=(svg.viewBox.baseVal&&svg.viewBox.baseVal.width)||R.width,k=W/R.width;L.k=k;L.left=R.left;L.cx=gs.map(g=>{const b=g.getBBox();return b.x+b.width/2})};
let last=0;
const frame=now=>{L.raf=0;const dt=Math.min(32,last?now-last:16)/16.667;last=now;let moving=false;
const mx=L.mx;
gs.forEach((g,i)=>{const o=st[i];let ty=0,ts=0,tr=0;
if(mx!=null){const d=(L.cx[i]-mx)/34,f=Math.exp(-d*d);ty=-7*f;ts=.09*f;tr=Math.max(-1,Math.min(1,d))*-5*f}
/* springs: a little bouncy, settle in about half a second */
const K=.16*dt,C=Math.pow(.74,dt);
o.vy=(o.vy+(ty-o.y)*K)*C;o.y+=o.vy*dt;o.vs=(o.vs+(ts-o.s)*K)*C;o.s+=o.vs*dt;o.vr=(o.vr+(tr-o.r)*K)*C;o.r+=o.vr*dt;
if(Math.abs(o.vy)+Math.abs(ty-o.y)>.02||Math.abs(o.vs)+Math.abs(ts-o.s)>.0005||Math.abs(o.vr)+Math.abs(tr-o.r)>.02)moving=true;
g.style.transform=(Math.abs(o.y)<.01&&Math.abs(o.s)<.0005&&Math.abs(o.r)<.01)?'':'translateY('+o.y.toFixed(2)+'px) rotate('+o.r.toFixed(2)+'deg) scale('+(1+o.s*.6).toFixed(4)+','+(1+o.s).toFixed(4)+')'});
/* the light: rides with the cursor, fades in and out */
const want=mx!=null&&!svg._sw?1:0;L.lv+=(want-L.lv)*Math.min(1,.15*dt);if(Math.abs(want-L.lv)>.01)moving=true;
if(!svg._sw){if(mx!=null)L.lightX=L.lightX==null?mx:L.lightX+(mx-L.lightX)*Math.min(1,.22*dt);if(L.lightX!=null){gr.setAttribute('gradientTransform','translate('+(L.lightX+45).toFixed(1)+' 0)');if(mx!=null&&Math.abs(mx-L.lightX)>.3)moving=true}
const op=(L.lv*(dark?.6:1)).toFixed(3);gl.forEach(t=>t.style.opacity=op)}
if(moving&&svg.isConnected)L.raf=requestAnimationFrame(frame);else last=0};
L.kick=()=>{if(!L.raf){last=0;L.raf=requestAnimationFrame(frame)}};
L.at=x=>{L.mx=(x-L.left)*L.k;L.kick()};
L.measure=measure;svg._live=L;return L}
function logoBind(svg){
svg.addEventListener('pointerenter',e=>{if(e.pointerType!=='mouse'||still()||svg._busy)return;const L=logoLive(svg);L.measure();svg._hov=1;L.lightX=null;L.at(e.clientX)});
svg.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||!svg._hov)return;svg._live.at(e.clientX)});
svg.addEventListener('pointerleave',e=>{if(!svg._live||e.pointerType!=='mouse')return;svg._hov=0;svg._live.mx=null;svg._live.kick()});
/* a click plays the whole forming animation again */
svg.addEventListener('click',()=>{if(svg._busy||still())return;svg._hov=0;if(svg._live){svg._live.mx=null}haptic('thwip');svg.querySelectorAll('g.lt').forEach(g=>g.style.transform='');logoForm(svg)});
/* touch never hovers: a swell runs across the word under a tap */
svg.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||still()||svg._busy||svg._run)return;haptic('thwip');const L=logoLive(svg);L.measure();svg._run=1;const R=svg.getBoundingClientRect(),t0=performance.now(),D=900;
const go=now=>{const k=Math.min(1,(now-t0)/D);L.at(R.left-20+(R.width+40)*(k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2));if(k<1)requestAnimationFrame(go);else{svg._run=0;L.mx=null;L.kick()}};requestAnimationFrame(go)})}
function gateLogo(){
const old=document.querySelector('#gate svg');if(!old)return;
const copy=$('logo').firstChild.cloneNode(true);delete copy.dataset.busy;
const g2=copy.querySelector('linearGradient');if(g2){g2.id='lgsw2';copy.querySelectorAll('text.gl').forEach(t=>t.style.fill='url(#lgsw2)')}
logoBind(copy);
old.replaceWith(copy)
}
let cats=[{id:1,name:'School',color:'#4f7cac'},{id:2,name:'Work',color:'#4d8f83'},{id:3,name:'Personal',color:'#9a6d92'}];
const swatches=['#4f7cac','#4d8f83','#9a6d92','#8fa8cf','#8dbfae','#b7a4d6','#d79bb0','#d9a089','#c9ae72','#9bb58a','#8e9aaf','#b08f8f'];
const now=new Date();
let uid=10,nextColor=3,sel=iso(now),view=new Date(now.getFullYear(),now.getMonth(),1),last=0,startY=0,picking=null,editing=false,dark=false;
let tasks=[{t:'Try checking me off',c:1,d:sel,done:false}];
