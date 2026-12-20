/* ---------- phones: the mobile web layout, meant to feel like the Android app ---------- */
(()=>{
const D=document.documentElement,TOUCH=e=>e.pointerType&&e.pointerType!=='mouse';
let lastPT='mouse';addEventListener('pointerdown',e=>{lastPT=e.pointerType||'mouse'},true);

/* ---- touch screens: hover looks stay stuck after a tap, so drop every :hover rule (a press shows with :active instead) ---- */
if(matchMedia('(hover:none)').matches){
const split=s=>{const out=[];let d=0,cur='';for(const ch of s){if(ch==='('||ch==='[')d++;else if(ch===')'||ch===']')d--;if(ch===','&&!d){out.push(cur);cur=''}else cur+=ch}out.push(cur);return out};
const strip=rules=>{for(let i=rules.length-1;i>=0;i--){const r=rules[i];
if(r.cssRules&&!(r instanceof CSSStyleRule)){strip(r.cssRules);continue}
if(!(r instanceof CSSStyleRule)||!r.selectorText.includes(':hover'))continue;
/* nothing is ever hovered here, so :not(:hover) always holds: drop just that part and keep the rule (the at-rest looks, e.g. a lit star with no circle) */
const keep=split(r.selectorText.replace(/:not\(:hover\)/g,'')).filter(x=>x.trim()&&!x.includes(':hover'));
try{if(keep.length)r.selectorText=keep.join(',');else r.parentRule?r.parentRule.deleteRule(i):r.parentStyleSheet.deleteRule(i)}catch(e){}}};
[...document.styleSheets].forEach(s=>{try{if(s.href&&new URL(s.href).origin===location.origin)strip(s.cssRules)}catch(e){}})
}

/* ---- haptics: anything tappable that didn't already buzz gets a light tap ---- */
document.addEventListener('click',e=>{
if(lastPT==='mouse'||performance.now()-hapticAt<90||!e.target.closest)return;
const t=e.target.closest('button,[role=switch],[role=radio],input[type=checkbox],select,.tab,.card,.row');if(!t||t.disabled)return;
haptic(t.closest('.seg,#sw')?'thwip':t.matches('[role=switch]')?'toggle':'tap')
});

/* ---- notes: no frame-by-frame height glide on the panel when the view or the starred filter changes ---- */
$('body').dataset.snap='1';

/* ---- settings page: back arrow ---- */
$('setx').onclick=()=>{haptic('close');settings(false)};

/* ---- calendar: a one-week strip by default; tap the arrow or swipe down for the month ---- */
const box=$('calBox'),W=$('calwrap'),X=$('calx');
let calOpen=false,autoOpen=false;
const wk=()=>PAGE.matches&&!calOpen;
const paintCal=()=>{box.classList.toggle('wk',wk());X.setAttribute('aria-expanded',String(!wk()));X.title=X.ariaLabel=wk()?'Show the whole month':'Show one week';
/* the arrows say what they do: a week at a time in the strip, a month at a time in the full calendar */
const u=wk()?'week':'month';[['prev','Previous '],['next','Next ']].forEach(([id,w])=>{const b=$(id);b.setAttribute('aria-label',w+u);b.title=w+u})};
window.calWeek=C=>{
const bs=[...C.querySelectorAll('button')],i=bs.findIndex(b=>b.dataset.d===sel),row=i<0?-1:Math.floor(i/7);
bs.forEach((b,n)=>b.classList.toggle('ow',row>=0&&Math.floor(n/7)!==row));
paintCal()
};
function setCal(open){
if(open===calOpen)return;
const h0=W.offsetHeight;calOpen=open;
if(!open){const v=new Date(sel+'T00:00');v.setDate(1);if(v.getTime()!==view.getTime()){view=v;cal()}}
paintCal();
const a=slide(W,h0,W.offsetHeight,open?300:240);if(a)a.onfinish=()=>W.style.overflow='';
if(!still())X.firstChild.animate([{scale:'1'},{scale:'1.25'},{scale:'1'}],{duration:260,easing:'ease-out'})
}
X.onclick=()=>{haptic(calOpen?'close':'open');setCal(!calOpen)};
$('mon').addEventListener('click',()=>{if(PAGE.matches){haptic(calOpen?'close':'open');setCal(!calOpen)}});
/* one week at a time: the same weekday, a week earlier or later */
function wkMove(s){
const d=new Date(sel+'T00:00');d.setDate(d.getDate()+7*s);sel=iso(d);view=new Date(d.getFullYear(),d.getMonth(),1);
haptic('thwip');draw();anim($('cal'),s>0?'wkR':'wkL');anim($('list'),'up')
}
['prev','next'].forEach((id,n)=>{const b=$(id),f=b.onclick;b.onclick=function(){if(wk())wkMove(n?1:-1);else f.call(this)}});
let tx=0,ty=0;
box.addEventListener('touchstart',e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true,capture:true});
box.addEventListener('touchend',e=>{
if(!wk()||sorting)return;
const dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;
if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5){e.stopPropagation();wkMove(dx<0?1:-1)}
else if(dy>40&&dy>Math.abs(dx)*1.5){e.stopPropagation();haptic('open');setCal(true)}
},true);
/* picking a day in the month view folds it back to its week */
$('cal').addEventListener('click',e=>{const b=e.target.closest('button[data-d]');if(!b||!PAGE.matches)return;calWeek($('cal'));if(calOpen&&!mvOn&&!autoOpen)setTimeout(()=>setCal(false),220)});
/* moving unfinished tasks needs the whole month to pick from */
new MutationObserver(()=>{const m=box.classList.contains('mvpick');if(m&&!calOpen&&PAGE.matches){autoOpen=true;setCal(true)}else if(!m&&autoOpen){autoOpen=false;setCal(false)}}).observe(box,{attributes:true,attributeFilter:['class']});
PAGE.addEventListener('change',()=>{calOpen=false;cal()});
paintCal();if(PAGE.matches)cal();

/* ---- keep whatever you're typing in above the keyboard ---- */
const vv=window.visualViewport;
function keep(smooth){
if(!COARSE.matches||!inField())return;
const a=document.activeElement;let r=a.getBoundingClientRect();
if(a.isContentEditable||a.tagName==='TEXTAREA'){const s=getSelection();if(s&&s.rangeCount){const q=s.getRangeAt(0).getClientRects();if(q.length)r=q[q.length-1]}}
const top=vv?vv.offsetTop:0,bot=top+(vv?vv.height:innerHeight),pad=a.matches('input.add,input.ren')?96:56;
let d=0;if(r.bottom>bot-pad)d=r.bottom-(bot-pad);else if(r.top<top+12)d=r.top-top-12;
if(Math.abs(d)>2)window.scrollBy({top:d,behavior:smooth&&!still()?'smooth':'auto'})
}
let kt=0;const keepSoon=(ms,sm)=>{clearTimeout(kt);kt=setTimeout(()=>keep(sm),ms)};
document.addEventListener('focusin',()=>keepSoon(320,true));
if(vv)vv.addEventListener('resize',()=>keepSoon(60,true));
document.addEventListener('keyup',e=>{if(e.key==='Enter'||e.keyCode===13)keepSoon(60,true)});
document.addEventListener('input',()=>keepSoon(30,false));

/* ---- a send button next to the box you're typing a task into ---- */
let sendB=null;
const sendFor=i=>{
if(sendB)sendB.remove();
const b=ibtn('arrow-up','Add',e=>{
if(e)e.stopPropagation();haptic('tap');
if(i._send)i._send();else i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',keyCode:13,bubbles:true}))
},'sendb');
b.tabIndex=-1;b.addEventListener('pointerdown',e=>e.preventDefault());b.addEventListener('mousedown',e=>e.preventDefault());
const paint=()=>b.classList.toggle('on',!!i.value.trim());paint();i.addEventListener('input',paint);
i.after(b);sendB=b;if(!still())b.animate([{opacity:0,scale:'.5'},{opacity:1,scale:'1'}],{duration:220,easing:'cubic-bezier(.3,1.5,.5,1)'})
};
document.addEventListener('focusin',e=>{const i=e.target;if(COARSE.matches&&i.matches&&i.matches('#gn input.add,#gn input.ren'))sendFor(i)});
document.addEventListener('focusout',e=>{const b=sendB;if(b&&e.target===b.previousElementSibling)setTimeout(()=>{if(sendB===b&&document.activeElement!==b.previousElementSibling){b.remove();sendB=null}},0)});

/* ---- selecting tasks by touch: hold a task and let go (without dragging) to select it;
        while anything is selected, a tap adds or removes a task ---- */
const L=$('list');
const pickRow=(k,on)=>{
if(on==null)on=!selTasks.has(k);
if(on){selTasks.add(k);rsT.pick(k)}else selTasks.delete(k);
L.querySelectorAll('.task').forEach(r=>{if(r._k===k)r.classList.toggle('picked',on)});
haptic('select');paintSel()
};
let hold=null;
L.addEventListener('pointerdown',e=>{
hold=null;if(!TOUCH(e)||!e.isPrimary)return;
const r=e.target.closest('.task');if(!r||!r._k||e.target.closest('button,input'))return;
hold={k:r._k,x:e.clientX,y:e.clientY,t:performance.now(),id:e.pointerId,moved:false}
});
document.addEventListener('pointermove',e=>{if(hold&&e.pointerId===hold.id&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>10)hold.moved=true},true);
document.addEventListener('pointerup',e=>{
const h=hold;hold=null;if(!h||e.pointerId!==h.id||h.moved||performance.now()-h.t<300)return;
setTimeout(()=>pickRow(h.k),0)
},true);
document.addEventListener('pointercancel',()=>{hold=null},true);
document.addEventListener('click',e=>{
if(lastPT==='mouse'||!selTasks.size||swallow||!e.target.closest)return;
const r=e.target.closest('#list .task');if(!r||!r._k||e.target.closest('button,input'))return;
e.preventDefault();e.stopPropagation();pickRow(r._k)
},true);

/* ---- swipe a task: left to delete, right to select ---- */
let sw=null;
const thr=r=>Math.min(120,r.offsetWidth*.34);
L.addEventListener('touchstart',e=>{
sw=null;if(e.touches.length!==1)return;
const r=e.target.closest('.task');if(!r||!r._k||r.dataset.going||r.querySelector('input.ren')||e.target.closest('input'))return;
sw={r,x0:e.touches[0].clientX,y0:e.touches[0].clientY,dx:0,on:false,dead:false,past:false}
},{passive:true});
const put=(r,dx)=>{r.style.setProperty('--sx',dx.toFixed(1)+'px');r.style.setProperty('--sw',Math.abs(dx).toFixed(1)+'px')};
document.addEventListener('touchmove',e=>{
if(!sw||sw.dead)return;
const t=e.touches[0],dx=t.clientX-sw.x0,dy=t.clientY-sw.y0;
if(!sw.on){
if(sorting&&D.classList.contains('dragging')){sw.dead=true;return}
if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.4){sw.on=true;sw.x0+=Math.sign(dx)*12;hold=null;sw.r.classList.add('swiping');sw.r.getAnimations().forEach(a=>a.cancel())}
else{if(Math.abs(dy)>12)sw.dead=true;return}
}
if(e.cancelable)e.preventDefault();
const raw=t.clientX-sw.x0,T=thr(sw.r),lim=raw>0?T*1.15:sw.r.offsetWidth;
/* a little resistance past the point where letting go would act */
const d=Math.abs(raw)<=T?raw:Math.sign(raw)*Math.min(lim,T+(Math.abs(raw)-T)*.45);
sw.dx=d;put(sw.r,d);sw.r.classList.toggle('swl',d<0);sw.r.classList.toggle('swr',d>0);
const past=Math.abs(raw)>=T;if(past!==sw.past){sw.past=past;sw.r.classList.toggle('arm',past);haptic(past?'snap':'tick')}
},{passive:false});
const back=r=>{
const d=parseFloat(r.style.getPropertyValue('--sx'))||0;
const end=()=>{r.classList.remove('swiping','swl','swr','arm');r.style.removeProperty('--sx');r.style.removeProperty('--sw')};
if(still()||!d){end();return}
const t0=performance.now(),go=now=>{const k=Math.min(1,(now-t0)/260),v=d*Math.pow(1-k,3);put(r,v);if(k<1&&r.classList.contains('swiping'))requestAnimationFrame(go);else end()};requestAnimationFrame(go)
};
const finish=()=>{
const s=sw;sw=null;if(!s||!s.on)return;
const r=s.r,k=r._k;
if(s.past&&s.dx<0){
const rq=repOf(k),bin=r.querySelector('button.trash');
if(rq||!bin){back(r);if(bin)bin.click();return}
const w=r.offsetWidth,d0=s.dx;
const out=()=>{bin.click();setTimeout(()=>toast('Task deleted'),260)};
if(still()){out();return}
const t0=performance.now(),go=now=>{const q=Math.min(1,(now-t0)/170);put(r,d0+(-w-d0)*q*q);if(q<1)requestAnimationFrame(go);else out()};requestAnimationFrame(go);
return}
if(s.past&&s.dx>0)pickRow(k,!selTasks.has(k));
back(r)
};
document.addEventListener('touchend',finish);document.addEventListener('touchcancel',()=>{if(sw&&sw.on){const r=sw.r;sw=null;back(r)}else sw=null});
/* a swipe that turned sideways should never also count as a tap */
L.addEventListener('click',e=>{const r=e.target.closest&&e.target.closest('.task');if(r&&e.isTrusted&&r.classList.contains('swiping')){e.stopPropagation();e.preventDefault()}},true);

/* ---- phones: rows keep only the checkbox (or event time), the name and its badges; reminder and
        repeat live in the selection bar (main.js), for one task or many ---- */

/* ---- undo toast after deleting tasks by touch ---- */
let tEl=null,tT=0;
function toast(msg){
clearTimeout(tT);if(tEl)tEl.remove();
const t=el('div',null,'mtoast g');t.setAttribute('role','status');
const u=btn('Undo',()=>{haptic('tap');histPress(-1);hide()},'ghost');
t.append(el('span',msg),u);$('gn').append(t);tEl=t;
if(!still())t.animate([{opacity:0,transform:'translate(-50%,16px) scale(.96)'},{opacity:1,transform:'translate(-50%,0)'}],{duration:260,easing:'cubic-bezier(.3,1.3,.5,1)'});
const hide=()=>{clearTimeout(tT);if(tEl!==t)return;tEl=null;if(still()){t.remove();return}t.animate([{opacity:1},{opacity:0,transform:'translate(-50%,10px)'}],{duration:180,easing:'ease-in',fill:'forwards'}).onfinish=()=>t.remove()};
tT=setTimeout(hide,4500)
}
/* ---- a one-time hint on phones, the first time there's a task to act on ---- */
{const HK='glassnote-hint-tasks';let seen=true;try{seen=!!localStorage.getItem(HK)}catch(e){}
if(!seen){const iv=setInterval(()=>{
if(!PAGE.matches||$('gate')||$('gn').querySelector('.mtoast')||$('vT').style.display==='none'||!$('list').querySelector('.task'))return;
clearInterval(iv);try{localStorage.setItem(HK,'1')}catch(e){}
const t=el('div',null,'mtoast hint g');t.setAttribute('role','status');
const go=()=>{if(!t.isConnected)return;if(still()){t.remove();return}t.animate([{opacity:1},{opacity:0,transform:'translate(-50%,10px)'}],{duration:180,easing:'ease-in',fill:'forwards'}).onfinish=()=>t.remove()};
t.append(el('span','Tip: tap a task or its \u22ee button for actions. Hold to select, swipe left to delete.'),btn('Got it',()=>{haptic('tap');go()},'ghost'));
$('gn').append(t);if(!still())t.animate([{opacity:0,transform:'translate(-50%,16px) scale(.96)'},{opacity:1,transform:'translate(-50%,0)'}],{duration:260,easing:'cubic-bezier(.3,1.3,.5,1)'});
setTimeout(go,14000)},1500)}}
{const b=$('sdel');if(b){const f=b.onclick;b.onclick=function(){const n=selTasks.size;f.call(this);if(n&&lastPT!=='mouse')setTimeout(()=>toast(n>1?n+' tasks deleted':'Task deleted'),260)}}}
})();
