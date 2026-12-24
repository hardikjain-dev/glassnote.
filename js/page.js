/* ---- edge scrolling: holding anything near the top or bottom of the window scrolls the page, faster the closer you get ---- */
var marqOn=false;
{let lastPE=null,run=0,tPrev=0;
document.addEventListener('pointermove',e=>{if(!e.isTrusted)return;lastPE=e;if((sorting||marqOn)&&!run){tPrev=0;run=requestAnimationFrame(step)}},{capture:true,passive:true});
function step(t){run=0;if(!(sorting||marqOn)||!lastPE)return;
const y=lastPE.clientY,zone=Math.max(48,Math.min(90,innerHeight*.12));let dir=0,k=0;
if(y<zone){dir=-1;k=1-Math.max(0,y)/zone}else if(y>innerHeight-zone){dir=1;k=1-Math.max(0,innerHeight-y)/zone}
if(!dir)return;
const dt=tPrev?Math.min(40,t-tPrev):16.7;tPrev=t;
const before=scrollY;scrollBy(0,dir*(2+k*k*26)*dt/16.7);
if(scrollY!==before)document.dispatchEvent(new PointerEvent('pointermove',{pointerId:lastPE.pointerId,pointerType:lastPE.pointerType,isPrimary:lastPE.isPrimary,clientX:lastPE.clientX,clientY:lastPE.clientY,screenX:lastPE.screenX,screenY:lastPE.screenY,buttons:lastPE.buttons,ctrlKey:lastPE.ctrlKey,metaKey:lastPE.metaKey,shiftKey:lastPE.shiftKey,bubbles:true,cancelable:true}));
if((scrollY!==before)||dir)run=requestAnimationFrame(step)}}
/* ---- a soft shade along the bottom of the window while there is more page below ---- */
{const F=el0('div','pgfade');F.setAttribute('aria-hidden','true');$('gn').append(F);let raf=0,last='';
const upd=()=>{raf=0;const left=document.documentElement.scrollHeight-innerHeight-scrollY,v=left>2?(t=>t*t*(3-2*t))(Math.min(1,left/140)).toFixed(2):'0';if(v!==last){last=v;F.style.opacity=v}};
const q=()=>{if(!raf)raf=requestAnimationFrame(upd)};
addEventListener('scroll',q,{passive:true});addEventListener('resize',q);new ResizeObserver(q).observe($('gn'));q()}
/* ---- parallax background ---- */
const PX=el0('div','px'),PXI=el0('div','pxi');PX.append(PXI);$('gn').prepend(PX);
const pxMode=()=>{PX.classList.toggle('img',bg.type==='image'&&!!wall);pxPut()};
let pxr=0;
function pxPut(){pxr=0;PXI.style.transform=''}
{const pb=paintBg;paintBg=function(){pb();pxMode()}}
pxMode();
/* ---- the background as seen through the page's panels (.wash in overrides.css): a more colorful copy of it, held still behind each panel
   while the page scrolls. Where the panels are is only looked up when something changes size ---- */
let washPut=()=>{};
{const P=[...document.querySelectorAll('#vT>.g,#vN>.g')].map(g=>{const w=el0('i','wash'),k=el0('i','wcl'),m=el0('i','wm');w.setAttribute('aria-hidden','true');m.append(el0('i','wp'));k.append(m);w.append(k);g.append(w);return{g,m,x:0,y:0,s:'',t:''}});
washPut=()=>{const s=scrollY;P.forEach(o=>{if(!o.on)return;const t='translate('+-o.x+'px,'+(s-o.y).toFixed(2)+'px)';if(t!==o.t)o.m.style.transform=o.t=t})};
const fit=()=>{const w=PX.offsetWidth,h=PX.offsetHeight,s=w+'/'+h;P.forEach(o=>{o.on=!!o.g.offsetWidth;if(!o.on)return;o.x=o.g.offsetLeft;o.y=o.g.offsetTop;if(s!==o.s){o.s=s;o.m.style.width=w+'px';o.m.style.height=h+'px'}});washPut()};
const ro=new ResizeObserver(fit);[$('gn'),$('hdr'),PX,...P.map(o=>o.g)].forEach(e=>ro.observe(e));
addEventListener('scroll',()=>washPut(),{passive:true});fit()}

/* ---- size ---- */
function paintZoom(){$('zv').textContent=Math.round(Z*100)+'%';$('zm').disabled=Z*100<=ZSTEPS[0];$('zp').disabled=Z*100>=ZSTEPS[ZSTEPS.length-1]}
function setZoom(pc){
const was=zo.on;
Z=pc/100;try{pc===100?localStorage.removeItem(ZKEY):localStorage.setItem(ZKEY,String(Z))}catch(e){}
const h=document.documentElement;
if(!still()){h.style.transition='zoom .38s cubic-bezier(.3,1.1,.5,1),--z .38s cubic-bezier(.3,1.1,.5,1)';clearTimeout(setZoom.t);setZoom.t=setTimeout(()=>{h.style.transition='';zAnim=false;lenses.forEach((L,e)=>buildLens(e));dispatchEvent(new Event('resize'));pxPut()},440)}
clearTimeout(setZoom.c);zAnim=!still();
if(Z===1){h.style.removeProperty('zoom');h.style.removeProperty('--z');if(zAnim)setZoom.c=setTimeout(()=>h.classList.remove('zm'),460);else h.classList.remove('zm')}else{h.style.zoom=Z;h.style.setProperty('--z',Z);h.classList.add('zm')}
if(zo.on){zshim(false)}
zshim(Z!==1);
paintZoom();dispatchEvent(new Event('resize'));pxPut()
}
const zstep=d=>{const cur=Math.round(Z*100);let i=ZSTEPS.findIndex(v=>v>=cur);if(i<0)i=ZSTEPS.length-1;if(d>0){i=ZSTEPS[i]>cur?i:i+1}else{i=i-1}setZoom(ZSTEPS[Math.max(0,Math.min(ZSTEPS.length-1,i))])};
$('zm').onclick=()=>zstep(-1);$('zp').onclick=()=>zstep(1);$('zr').onclick=()=>setZoom(100);
paintZoom();
if(Z!==1)document.documentElement.classList.add('zm');

/* ---- back button / gesture ---- */
const nav=(()=>{
const ov=()=>[ $('gn').querySelector('.cfm:not([data-out])')?'cfm':'', $('gate')?'gate':'', cmenu?'cm':'', setOpen?'set':'', mvOpen?'mv':'' ].filter(Boolean).join();
const S=()=>({o:ov(),t:$('tT').classList.contains('on')?1:0,c:cur,a:active,v:starView?1:0,e:editing?1:0,s:stab});
const same=(a,b)=>!!a&&!!b&&JSON.stringify(a)===JSON.stringify(b);
let stk=[S()],idx=0,busy=false,exp=-1,rest=false;
try{history.replaceState({gn:0},'')}catch(e){}
function gateBack(){
const g=$('gate');if(!g)return;
const b=[...g.querySelectorAll('button')].find(x=>/^(cancel|back|continue without an account|use without syncing)/i.test(x.textContent.trim()));
if(b)b.click()
}
function restore(t){
const n=S();
if(n.o){
if(n.o.includes('cfm')&&cfmClose)cfmClose();
if(n.o.includes('gate'))gateBack();
if(n.o.includes('cm'))closeMenu();
if(n.o.includes('set'))settings(false);
if(n.o.includes('mv'))movePanel(false)
}
if(t.t!==n.t)tab(!!t.t);
if(!t.t&&(t.c!==n.c||t.a!==n.a||t.v!==n.v)){
cur=t.c;if(cur!=null&&!folders.some(x=>x.id===cur))cur=null;
starView=!!t.v;active=t.a;
if(active!=null){if(!notes.some(x=>x.id===active))active=null;else if(!open.includes(active))open.push(active)}
selItems.clear();if(active===null)showFiles();else{files();anim($('body'),'up')}
}
if(t.t&&t.e!==n.e)$('edc').click();
if(t.t&&simple&&t.s!==n.s){const b=$('st').querySelector('.opt[data-v="'+(t.s==='starred'?'b':'a')+'"]');if(b)b.click()}
}
function sync(){
if(busy||rest)return;
const n=S();
if(same(n,stk[idx]))return;
if(idx>0&&same(n,stk[idx-1])){busy=true;exp=idx-1;history.back();return}
stk.length=idx+1;stk.push(n);idx++;
try{history.pushState({gn:idx},'')}catch(e){}
}
addEventListener('popstate',e=>{
const j=e.state&&e.state.gn;
if(busy){busy=false;if(exp>=0){idx=exp;exp=-1}setTimeout(sync,0);return}
if(typeof j!=='number'||!stk[j])return;
idx=j;rest=true;
try{restore(stk[j])}finally{rest=false}
const n=S();
if(!same(n,stk[idx])){
if(n.o&&n.o!==stk[idx].o){stk.length=idx+1;stk.push(n);idx++;try{history.pushState({gn:idx},'')}catch(er){}}
else stk[idx]=n
}
});
new MutationObserver(()=>sync()).observe($('gn'),{childList:true});
['click','keyup','pointerup'].forEach(t=>addEventListener(t,()=>setTimeout(sync,0),true));
setInterval(()=>{if(!document.hidden)sync()},250);
return{sync}
})();

/* ---------- scroll shade: fades the edge where more content is hiding ---------- */
function shade(sc){
sc.classList.add('shade');
let raf=0,lu='',ld='';
const upd=()=>{raf=0;const max=sc.scrollHeight-sc.clientHeight,t=sc.scrollTop,u=max>1?Math.min(1,t/50).toFixed(3):'0',d=max>1?Math.min(1,(max-t)/50).toFixed(3):'0';if(u!==lu){lu=u;sc.style.setProperty('--su',u)}if(d!==ld){ld=d;sc.style.setProperty('--sd',d)}};
const q=()=>{if(!raf)raf=requestAnimationFrame(upd)};
sc.addEventListener('scroll',q,{passive:true});lensScroll(sc);
/* the fade follows the scroller and everything inside it as they change size, so it is right on every frame of an animation */
const ro=new ResizeObserver(q),watch=()=>{ro.disconnect();ro.observe(sc);[...sc.children].forEach(c=>ro.observe(c))};watch();
new MutationObserver(()=>{watch();q()}).observe(sc,{childList:true});
/* (no window resize listener: the observers above see every size change, and a listener kept each closed What's new in memory for good) */
q();return q
}
const setShade=shade($('setin'));
$('sb').addEventListener('click',()=>setTimeout(()=>{$('setin').scrollTop=0;setShade()},0));
/* ---- an open note's text fades out where it runs past the window's top or bottom, or past the edges of a note box you've made shorter, like settings does ---- */
{let raf=0,on=null;
const off=()=>{if(on){on.classList.remove('vshade');on=null}};
const upd=()=>{raf=0;const ed=document.querySelector('#body .rich');if(on&&on!==ed)off();if(!ed)return;
const z=typeof Z==='number'&&Z>0?Z:1,r=ed.getBoundingClientRect(),H=ed.offsetHeight,max=ed.scrollHeight-ed.clientHeight,st=ed.scrollTop;
const iu=max>1?Math.min(1,st/50):0,id=max>1?Math.min(1,(max-st)/50):0;
const pu=r.top<0?Math.min(1,-r.top/60):0,pd=r.bottom>innerHeight?Math.min(1,(r.bottom-innerHeight)/60):0;
let vt=0,u=iu,vb=H,d=id;
if(pu>0){vt=-r.top/z;u=Math.max(pu,iu)}
if(pd>0){vb=Math.min(H,(innerHeight-r.top)/z);d=Math.max(pd,id)}
if(!u&&!d){off();return}
on=ed;ed.classList.add('vshade');ed.style.setProperty('--vt',vt.toFixed(1)+'px');ed.style.setProperty('--vb',vb.toFixed(1)+'px');ed.style.setProperty('--vu',u.toFixed(3));ed.style.setProperty('--vd',d.toFixed(3))};
const q=()=>{if(!raf)raf=requestAnimationFrame(upd)};
addEventListener('scroll',q,{passive:true,capture:true});addEventListener('resize',q);const ro=new ResizeObserver(q);ro.observe($('body'));
new MutationObserver(()=>{const ed=document.querySelector('#body .rich');if(ed)ro.observe(ed);q()}).observe($('body'),{childList:true});
document.addEventListener('input',q,true);q()}
/* ---- while a dialog is up, each part of the page behind it is blurred: bk (a dialog is up), bkon (one is staying), bkout (one is closing), see overrides.css.
   bkw: the blur is there but too faint to see. The browser stalls when a part is blurred for the first time, so a sheet that is getting ready does that first.
   A plain or gradient background looks the same blurred, so it is left alone ---- */
{const G=$('gn'),seen=new WeakSet();let had=[];
const upd=()=>{const all=[...G.children].filter(c=>c.classList.contains('gate')),g=all.filter(c=>!c.classList.contains('warm')),out=g.some(c=>c.classList.contains('leaving')),on=g.some(c=>!c.classList.contains('leaving'));
all.forEach(c=>{if(!seen.has(c)){seen.add(c);new MutationObserver(upd).observe(c,{attributes:true,attributeFilter:['class']})}});
const now=all.length?[...G.children].flatMap(c=>c===$('vT')||c===$('vN')?[...c.children]:c.classList.contains('gate')||c.classList.contains('pgfade')||c.localName==='svg'||(c===PX&&G.classList.contains('smoothbg'))?[]:[c]):[];
/* refraction rests on everything behind a dialog and eases back in afterwards */
had.forEach(e=>{if(!now.includes(e)){const rested=e.classList.contains('bk');e.classList.remove('bk','bkw','bkon','bkout');if(rested&&lenses.has(e)&&e.offsetWidth&&!(e.id==='set'&&(!setOpen||setAnim)))lensIn(e)}});had=now;
now.forEach(e=>{e.classList.add('bkw');e.classList.toggle('bk',g.length>0);e.classList.toggle('bkon',on);e.classList.toggle('bkout',out)})};
new MutationObserver(upd).observe(G,{childList:true});upd()}
