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
/* a closing popup stays until the page behind it has fully un-blurred (the .leaving transition), so the blur never snaps off */
function blurGone(back){setTimeout(()=>back.remove(),Math.max(0,320-(performance.now()-(back._out||0))))}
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
   moves through the letters as a single band. See logoForm (opening), sweep and logoPlay (hover, click or tap). */
let logoIntro=false,logoAt=0;
const LOGOKEY='glassnote-logo';
let logoHidden=false;try{logoHidden=localStorage.getItem(LOGOKEY)==='off'}catch(e){}

/* each letter stands where it would in the word set as one piece (the font's own widths and kerning), plus a hair
   for the glass rim. Measured again whenever a font arrives: letters placed with the stand-in font sit unevenly */
function logoLayout(s){
const gs=s.querySelectorAll('g.lt');if(!gs.length)return;
const p=document.createElementNS(NS,'text');p.textContent='glassnote.';p.setAttribute('x',3);p.setAttribute('visibility','hidden');s.append(p);
const full=p.getComputedTextLength();
if(full){gs.forEach((g,i)=>{const x=(p.getStartPositionOfChar(i).x+i*.8).toFixed(2);g.querySelectorAll('text').forEach(t=>t.setAttribute('x',x))});
const w=Math.ceil(3+full+gs.length*.8+4);s.setAttribute('width',w);s.setAttribute('viewBox','0 0 '+w+' 62')}
p.remove()}
const logoRelayout=()=>document.querySelectorAll('#logo svg,#gate svg').forEach(logoLayout);
if(document.fonts&&document.fonts.addEventListener)document.fonts.addEventListener('loadingdone',logoRelayout);
/* a logo built while the page was hidden has nothing to measure until it shows */
if(window.ResizeObserver)new ResizeObserver(logoRelayout).observe($('logo'));
function logo(intro){
const L=$('logo');L.textContent='';
const s=document.createElementNS(NS,'svg');s.setAttribute('height','62');s.setAttribute('aria-hidden','true');L.append(s);
const defs=document.createElementNS(NS,'defs'),gr=document.createElementNS(NS,'linearGradient');gr.id='lgsw';gr.setAttribute('gradientUnits','userSpaceOnUse');gr.setAttribute('x1','-90');gr.setAttribute('x2','0');gr.setAttribute('y1','0');gr.setAttribute('y2','18');
/* a white core with faint blue and violet edges, like light split by glass */
[[0,0,'#9db7ee'],[.3,.45,'#9db7ee'],[.5,1,'#fff'],[.7,.45,'#c3adf0'],[1,0,'#c3adf0']].forEach(([o,a,c])=>{const st=document.createElementNS(NS,'stop');st.setAttribute('offset',o);st.setAttribute('stop-color',c);st.setAttribute('stop-opacity',a);gr.append(st)});
defs.append(gr);s.append(defs);
[...'glassnote.'].forEach(c=>{const g=document.createElementNS(NS,'g'),w=document.createElementNS(NS,'g'),t=document.createElementNS(NS,'text');t.textContent=c;t.setAttribute('y',43);w.setAttribute('filter','url(#lg)');w.append(t);const glint=t.cloneNode(true);glint.setAttribute('class','gl');glint.style.fill='url(#lgsw)';g.setAttribute('class','lt');g.append(w,glint);s.append(g)});
logoLayout(s);
logoBind(s);
if(typeof gateLogo==='function')gateLogo();
/* the opening plays on every load. The logo is redrawn a few times while the page starts (theme, fonts, saved settings),
   so a redraw during the opening picks it up where it was instead of cutting it off */
if(logoHidden){s.classList.add('off');return}
if(still())return;
if(intro&&!logoIntro){logoIntro=true;logoAt=performance.now();logoForm(s,0)}
else if(logoAt&&performance.now()-logoAt<1600)logoForm(s,performance.now()-logoAt)
}
logo();
if(document.fonts)document.fonts.load("900 46px 'Playfair Display'").then(()=>logo(true),()=>logo(true));
/* the word forms: each letter surfaces out of frosted blur and settles with a slow, even glide (no
   bounce), one after another, then a long band of light passes through the finished glass */
function logoForm(svg,e){
if(still()||!svg)return;e=e||0;
const gs=[...svg.querySelectorAll('g.lt')],n=gs.length,D=800,G=40;svg._busy=1;
gs.forEach((g,i)=>{g.style.transform='';
g.animate([{opacity:0,filter:'blur(8px)',transform:'translateY(10px) scale(.96)'},{opacity:1,filter:'blur(0px)',transform:'none'}],{duration:D,delay:100+i*G-e,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'})});
const at=100+(n-1)*G+D*.5-e;if(at>-200)setTimeout(()=>{if(svg.isConnected)sweep(svg,1,1100,()=>logoDone(svg));else logoDone(svg)},Math.max(0,at));else logoDone(svg)}
/* only one logo animation at a time: the opening (with its light), the ripple and the fade never overlap.
   A click that lands while one is playing waits for it to end */
function logoDone(svg){svg._busy=0;if(svg._pend){svg._pend=0;logoToggle()}}
/* a band of light glides across the word (dir 1: left to right) */
function sweep(svg,dir,ms,end){
const gr=svg.querySelector('linearGradient');if(!gr||svg._sw||still()){if(end)end();return}svg._sw=1;
const W=(svg.viewBox&&svg.viewBox.baseVal&&svg.viewBox.baseVal.width)||300,D=ms||900,t0=performance.now(),ease=k=>-(Math.cos(Math.PI*k)-1)/2;
svg.querySelectorAll('text.gl').forEach(t=>t.style.opacity=dark?.6:1);
const step=now=>{const k=Math.min(1,(now-t0)/D),p=ease(k),off=dir>0?-80+p*(W+160):W+80-p*(W+160);
gr.setAttribute('gradientTransform','translate('+off.toFixed(1)+' 0)');
if(k<1&&svg.isConnected)requestAnimationFrame(step);else{svg._sw=0;if(!svg._hov)svg.querySelectorAll('text.gl').forEach(t=>t.style.opacity='');if(end)end()}};
requestAnimationFrame(step)}
/* hovering, clicking or tapping plays one quick ripple that starts where the pointer touches the word:
   the letter under it rises and brightens first, and the lift travels out to both ends of the word. */
/* the logo wave: a bell-shaped crest travels out from where the pointer is. Every letter gets the full lift as the crest passes it,
   and because neighbours overlap in time, at any moment the lift across the word is a bell curve that moves along */
const BELL=(()=>{const k=[];for(let i=0;i<=12;i++){const t=i/12,z=(t-.5)/.17;k.push({offset:t,v:Math.exp(-z*z/2)})}return k})();
function logoPlay(svg,x){
if(still()||!svg||svg._busy||svg.classList.contains('off'))return;svg._busy=1;
const gs=[...svg.querySelectorAll('g.lt')],R=svg.getBoundingClientRect(),W=(svg.viewBox.baseVal&&svg.viewBox.baseVal.width)||R.width;
const mx=x==null?0:(x-R.left)*W/R.width,D=330,step=W/gs.length,LAG=34;let end=0;
gs.forEach(g=>{const b=g.getBBox(),d=Math.abs(b.x+b.width/2-mx)/step*LAG,gl=g.querySelector('text.gl');end=Math.max(end,d);
g.animate(BELL.map(k=>({offset:k.offset,transform:'translateY('+(-4.5*k.v).toFixed(2)+'px)'})),{duration:D,delay:d,easing:'linear'});
/* each letter's own shimmer brightens with the crest */
if(gl){gl._f=gl._f||gl.style.fill;gl.style.fill='url(#glint)';gl.animate(BELL.map(k=>({offset:k.offset,opacity:k.v.toFixed(3)})),{duration:D,delay:d,easing:'linear',fill:'backwards'})}});
setTimeout(()=>{gs.forEach(g=>{const gl=g.querySelector('text.gl');if(gl&&gl._f!=null)gl.style.fill=gl._f});logoDone(svg)},end+D+20)}
function logoBind(svg){
svg.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')logoPlay(svg,e.clientX)});
/* a click or tap fades the word away, and another brings it back with the opening (remembered on this device) */
svg.addEventListener('click',()=>{if(e2(svg))return;haptic('thwip');logoToggle()})}
const e2=svg=>!!(svg.closest&&svg.closest('.gate'));
function logoToggle(){
const svg=$('logo').querySelector('svg');if(!svg)return;
if(svg._busy){svg._pend=!svg._pend;return}
logoHidden=!logoHidden;try{if(logoHidden)localStorage.setItem(LOGOKEY,'off');else localStorage.removeItem(LOGOKEY)}catch(e){}
const gs=[...svg.querySelectorAll('g.lt')];
if(!logoHidden){svg.classList.remove('off');logoForm(svg,0);return}
if(still()){svg.classList.add('off');return}
/* the opening played backwards: letters sink into frosted blur, from the last one to the first */
svg._busy=1;const n=gs.length,D=420,G=30;
gs.forEach((g,i)=>g.animate([{opacity:1,filter:'blur(0px)',transform:'none'},{opacity:0,filter:'blur(8px)',transform:'translateY(10px) scale(.96)'}],{duration:D,delay:(n-1-i)*G,easing:'cubic-bezier(.5,0,.75,0)',fill:'forwards'}));
setTimeout(()=>{svg.classList.add('off');gs.forEach(g=>g.getAnimations().forEach(a=>a.cancel()));logoDone(svg)},D+(n-1)*G+20)}
function gateLogo(){
const old=document.querySelector('#gate svg');if(!old)return;
const copy=$('logo').firstChild.cloneNode(true);delete copy.dataset.busy;copy.classList.remove('off');
const g2=copy.querySelector('linearGradient');if(g2){g2.id='lgsw2';copy.querySelectorAll('text.gl').forEach(t=>t.style.fill='url(#lgsw2)')}
logoBind(copy);
old.replaceWith(copy)
}
let cats=[{id:1,name:'School',color:'#7898c0'},{id:2,name:'Work',color:'#6ba38b'},{id:3,name:'Personal',color:'#a988b0'}];
/* one palette for categories, notes and folders: soft pastel hues around the wheel at the same lightness and strength (OKLCH 67%, 0.07), plus slate */
const swatches=['#7898c0','#679eb8','#5ea3a6','#6ba38b','#839f74','#a39563','#b18e66','#bb8775','#b7849b','#a988b0','#948ebe','#8b939f'];
/* new categories take colors in this order, so neighbours never look alike */
const pickOrder=[0,3,9,5,2,8,1,7,10,4,6,11],nextSwatch=()=>swatches[pickOrder[nextColor++%pickOrder.length]];
/* the old palette's colors move to their nearest new ones */
const OLDPAL={'#5988c4':'#7898c0','#3291b9':'#679eb8','#03999f':'#5ea3a6','#3b9a76':'#6ba38b','#6a9452':'#839f74','#9a8532':'#a39563','#ae7a38':'#b18e66','#bb6f54':'#bb8775','#b56b8f':'#b7849b','#a271ad':'#a988b0','#857bc1':'#948ebe','#7d8696':'#8b939f','#4f7cac':'#7898c0','#4d8f83':'#6ba38b','#9a6d92':'#a988b0','#8fa8cf':'#679eb8','#8dbfae':'#5ea3a6','#b7a4d6':'#948ebe','#d79bb0':'#b7849b','#d9a089':'#bb8775','#c9ae72':'#a39563','#9bb58a':'#839f74','#8e9aaf':'#8b939f','#b08f8f':'#b18e66'};
function newPalette(){const m=c=>c&&OLDPAL[String(c).toLowerCase()];cats.forEach(c=>{const n=m(c.color);if(n)c.color=n});[...notes,...folders].forEach(o=>{const n=m(o.col);if(n)o.col=n})}
const now=new Date();
let uid=10,nextColor=3,sel=iso(now),view=new Date(now.getFullYear(),now.getMonth(),1),last=0,startY=0,picking=null,editing=false,dark=false;
let tasks=[{t:'Try checking me off',c:1,d:sel,done:false}];
