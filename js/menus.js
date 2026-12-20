const PAL=['#e5534b','#f08c35','#e6b422','#4caf7a','#2bb3a3','#4a8df0','#6b6ee0','#a55eea','#e86aa8','#a0785a','#7b8794','#2f3a4a'];
let cmenu=null,cfmClose=null;
function closeMenu(){const m=cmenu;if(!m)return;cmenu=null;document.removeEventListener('pointerdown',m._o,true);document.removeEventListener('keydown',m._k,true);if(still()){m.remove();return}m.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.92) translateY(-4px)'}],{duration:140,easing:'ease-in',fill:'forwards'}).onfinish=()=>m.remove()}
/* f can be one note/folder or a list of them (the selection bar) */
function colorMenu(a,f0,after){
const had=cmenu&&cmenu._a===a;closeMenu();if(had)return;
const fs=Array.isArray(f0)?f0:[f0],f={col:fs.every(x=>x.col===fs[0].col)?fs[0].col:undefined},set=c=>{f.col=c;fs.forEach(x=>{if(c)x.col=c;else delete x.col})};
const m=el0('div','g cmenu');m._a=a;
const done=()=>{if(after)after();else flip2(files)};
const pickC=c=>{set(c);save();closeMenu();done()};
swatches.forEach(c=>{const b=btn(null,()=>pickC(c),'dot'+(f.col===c?' on':''));b.style.setProperty('background',c,'important');b.setAttribute('aria-label','Icon color '+c);m.append(b)});
const spec=el('label',null,'spec'+(f.col&&!swatches.includes(f.col)?' on':'')),inp=el('input');inp.type='color';inp.value=/^#[0-9a-f]{6}$/i.test(f.col||'')?f.col:'#4f7cac';inp.setAttribute('aria-label','Custom color from spectrum');spec.title='Spectrum';
inp.oninput=()=>{set(inp.value);save();spec.classList.add('on');m.querySelectorAll('.dot.on').forEach(d=>d.classList.remove('on'));done()};
spec.append(inp);m.append(spec);
const no=btn(null,()=>pickC(null),'dot none'+(fs.every(x=>!x.col)?' on':''));no.title='No color';no.setAttribute('aria-label','No color');m.append(no);
$('gn').append(m);
const r=a.getBoundingClientRect(),w=m.offsetWidth;
m.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px';m.style.top=(r.bottom+8)+'px';
cmenu=m;
if(!still()){m.animate([{opacity:0,transform:'scale(.9) translateY(-6px)'},{opacity:1,transform:'none'}],{duration:220,easing:'cubic-bezier(.3,1.4,.5,1)'});[...m.children].forEach((c,i)=>c.animate([{transform:'scale(.3)',opacity:0},{transform:'none',opacity:1}],{duration:260,delay:30+i*16,easing:'cubic-bezier(.3,1.5,.5,1)',fill:'backwards'}))}
m._o=e=>{if(!m.contains(e.target)&&!a.contains(e.target))closeMenu()};
m._k=e=>{if(e.key==='Escape'){e.stopPropagation();closeMenu()}};
document.addEventListener('pointerdown',m._o,true);document.addEventListener('keydown',m._k,true)
}
/* the repeat menu: quick choices for the task's day, plus a custom rule */
/* k can be one task or a list of them; with several, "every week/month/year" keeps each task's own day */
function repeatMenu(a,k0){
const had=cmenu&&cmenu._a===a;closeMenu();if(had)return;
const ks=Array.isArray(k0)?k0:[k0],k=ks[0],many=ks.length>1;
const rp0=repOf(k),sameRp=ks.every(x=>{const r=repOf(x);return !r===!rp0&&(!r||JSON.stringify(r.r)===JSON.stringify(rp0.r))}),rp=sameRp?rp0:null;
const day=rp0?k.rd:k.d,[y,mo,d]=day.split('-').map(Number),dt=new Date(y,mo-1,d),dow=dt.getDay();
const m=el0('div','g cmenu rmenu');m._a=a;m.setAttribute('role','menu');
const same=R=>rp&&JSON.stringify({u:rp.r.u,n:rp.r.n||1,w:(rp.r.w||[]).slice().sort()})===JSON.stringify({u:R.u,n:R.n||1,w:(R.w||[]).slice().sort()});
const dowOf=t=>{const[y2,m2,d2]=(repOf(t)?t.rd:t.d).split('-').map(Number);return new Date(y2,m2-1,d2).getDay()};
const pick=(R,until)=>{closeMenu();ks.forEach(t=>{let R2=R;if(R&&R._own)R2={u:'w',n:1,w:[dowOf(t)]};setRepeat(t,R2,until);if(R2)t._pop=true});haptic('select');flipped($('list'),KEYL,draw);save()};
const opts=[['repeat-off',"Doesn't repeat",null],['calendar-repeat','Every day',{u:'d',n:1}],['briefcase','Every weekday',{u:'w',n:1,w:[1,2,3,4,5]}],
many?['calendar-week','Every week',{u:'w',n:1,_own:1}]:['calendar-week','Every week on '+dt.toLocaleDateString('en-US',{weekday:'long'}),{u:'w',n:1,w:[dow]}],
['calendar-month',many?'Every month':'Every month on the '+ordn(d),{u:'m',n:1}],['calendar-event',many?'Every year':'Every year on '+dt.toLocaleDateString('en-US',{month:'short',day:'numeric'}),{u:'y',n:1}]];
let marked=false;
m.append(el0('div','rhead','Repeat'));
opts.forEach(([ic,label,R])=>{const on=R?!R._own&&same(R):!rp0&&sameRp;if(on)marked=true;const b=btn(null,()=>pick(R),'ghost ropt'+(on?' on':''));b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',on);b.append(icon(ic),el('span',label));if(on)b.append(icon('check'));m.append(b)});
if(!sameRp)marked=true;
const cb=btn(null,()=>openCustom(),'ghost ropt'+(rp&&!marked?' on':''));cb.append(icon('adjustments-horizontal'),el('span',rp&&!marked?repLabel(rp):'Custom\u2026'));m.append(cb);
const cu=el0('div','rcus');
const openCustom=()=>{
if(cu.isConnected)return;
const R0=rp?rp.r:{u:'w',n:1,w:[dow]};
const row1=el0('div','rrow'),num=el('input');num.type='number';num.min=1;num.max=99;num.value=R0.n||1;num.setAttribute('aria-label','How often');
const un=el('select');[['d','day'],['w','week'],['m','month'],['y','year']].forEach(([v,t])=>{const o=el('option',t);o.value=v;un.append(o)});un.value=R0.u;un.setAttribute('aria-label','Unit');
const plural=()=>{[...un.options].forEach(o=>{o.textContent=o.textContent.replace(/s$/,'')+(Number(num.value)>1?'s':'')})};plural();
row1.append(el('span','Every'),num,un);
const days=el0('div','rdays'),picked=new Set(R0.u==='w'&&R0.w&&R0.w.length?R0.w:[dow]);
['S','M','T','W','T','F','S'].forEach((t,i)=>{const b=btn(t,()=>{if(picked.has(i)&&picked.size>1)picked.delete(i);else picked.add(i);b.classList.toggle('on',picked.has(i));b.setAttribute('aria-pressed',picked.has(i));if(!still())b.animate([{transform:'scale(.8)'},{transform:'none'}],{duration:220,easing:'cubic-bezier(.3,1.6,.5,1)'})},'rday'+(picked.has(i)?' on':''));b.setAttribute('aria-label',WD[i]);b.setAttribute('aria-pressed',picked.has(i));days.append(b)});
const row3=el0('div','rrow'),ends=el('select');[['','Never ends'],['on','Ends on']].forEach(([v,t])=>{const o=el('option',t);o.value=v;ends.append(o)});ends.setAttribute('aria-label','Ends');
const ud=el('input');ud.type='date';ud.min=day;ud.setAttribute('aria-label','End date');ud.value=rp&&rp.until?rp.until:nIso(isoN(day)+30);
if(rp&&rp.until)ends.value='on';
const showEnd=()=>{ud.style.display=ends.value?'':'none'};showEnd();
ends.onchange=()=>{showEnd();if(ends.value&&!still())ud.animate([{opacity:0,transform:'translateX(-6px)'},{opacity:1,transform:'none'}],{duration:200,easing:'ease-out'})};
row3.append(ends,ud);
const go=btn('Done',()=>{const n=Math.max(1,Math.min(99,parseInt(num.value,10)||1)),u=un.value,R={u,n};if(u==='w')R.w=[...picked].sort();pick(R,ends.value&&ud.value>=day?ud.value:undefined)},'rgo');
const syncDays=()=>{const want=un.value==='w';if(want===!!days.isConnected)return;if(want){row1.after(days);if(!still())days.animate([{opacity:0,height:'0px'},{opacity:1,height:days.offsetHeight+'px'}],{duration:220,easing:'cubic-bezier(.3,.8,.4,1)'})}else days.remove()};
num.oninput=plural;un.onchange=()=>{plural();syncDays()};
cu.append(row1,row3,go);if(R0.u==='w'||!rp)row1.after(days);if(un.value!=='w'&&days.isConnected)days.remove();
const h0=m.offsetHeight;m.append(cu);place();
if(!still()){m.animate([{height:h0+'px'},{height:m.offsetHeight+'px'}],{duration:260,easing:'cubic-bezier(.3,1.1,.4,1)'});cu.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:240,delay:40,easing:'ease-out',fill:'backwards'})}
num.focus({preventScroll:true});num.select()};
$('gn').append(m);
const place=()=>{const r=a.getBoundingClientRect(),w=m.offsetWidth,h=m.offsetHeight;m.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';m.style.top=(r.bottom+8+h>innerHeight-8&&r.top-8-h>8?r.top-8-h:r.bottom+8)+'px'};
place();cmenu=m;
if(!still()){m.style.transformOrigin='top right';m.animate([{opacity:0,transform:'scale(.9) translateY(-6px)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.3,1.3,.5,1)'});[...m.children].forEach((c,i)=>c.animate([{opacity:0,transform:'translateY(-4px)'},{opacity:getComputedStyle(c).opacity,transform:'none'}],{duration:220,delay:20+i*18,easing:'ease-out',fill:'backwards'}))}
m._o=e=>{if(!m.contains(e.target)&&!a.contains(e.target))closeMenu()};
m._k=e=>{if(e.key==='Escape'){e.stopPropagation();closeMenu()}else if(e.key==='Enter'&&cu.isConnected&&cu.contains(document.activeElement)&&document.activeElement.tagName!=='BUTTON'){e.preventDefault();cu.querySelector('.rgo').click()}};
document.addEventListener('pointerdown',m._o,true);document.addEventListener('keydown',m._k,true)
}
/* a confirmation that fades in and out */
function ask(title,text,ok,fn,alt){
if($('gn').querySelector('.cfm'))return;
const back=el0('div','gate cfm'),bx=el0('div','g'),acts=el0('div','acts');
bx.setAttribute('role','alertdialog');bx.setAttribute('aria-modal','true');
const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}else if(e.key==='Enter'&&!e.repeat&&document.activeElement!==no){e.preventDefault();e.stopPropagation();close(fn)}};
const close=then=>{
if(back.dataset.out)return;back.dataset.out='1';cfmClose=null;
document.removeEventListener('keydown',key,true);
if(then)then();
if(still()){lensOff(bx);back.remove();return}
back.classList.add('leaving');back._out=performance.now();back.animate([{opacity:1},{opacity:0}],{duration:300,easing:'cubic-bezier(.45,0,.4,1)',fill:'forwards',pseudoElement:'::before'});
bx.animate([{transform:'none',opacity:1},{transform:'scale(.92)',opacity:0}],{duration:200,easing:'ease-in',fill:'forwards'}).onfinish=()=>{lensOff(bx);blurGone(back)}
};
const no=btn('Cancel',()=>close(),'ghost'),yes=btn(ok,()=>close(fn),'dl');
acts.append(no);if(alt){const b2=btn(alt[0],()=>close(alt[1]),'dl alt');acts.append(b2);acts.classList.add('three')}acts.append(yes);bx.append(el('h3',title),el('p',text),acts);back.append(bx);
back.onpointerdown=e=>{if(e.target===back)close()};
document.addEventListener('keydown',key,true);cfmClose=()=>close();
$('gn').append(back);lensOn(bx);
if(!still()){back.animate([{opacity:0},{opacity:1}],{duration:260,easing:'ease-out',pseudoElement:'::before'});bx.animate([{transform:'scale(.9) translateY(10px)',opacity:0},{transform:'none',opacity:1}],{duration:340,easing:'cubic-bezier(.3,1.25,.45,1)'})}
yes.focus({preventScroll:true})
}
