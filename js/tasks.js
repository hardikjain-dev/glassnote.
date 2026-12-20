/* ---------- repeating tasks ----------
   A series lives in reps: {id,t,c,from,r:{u:'d'|'w'|'m'|'y',n,w:[weekdays]},until?,skip:[dates]}.
   Each day it lands on gets a real task (rid = series id, rd = the date it belongs to) the first time
   that day is shown, so ticking, starring, dragging and subtasks all work exactly like any task. */
let reps=[];
const EVF=['e','tm','te','rm'];
const cleanReps=a=>Array.isArray(a)?a.filter(r=>r&&r.r&&typeof r.from==='string'&&r.id!=null).map(r=>{if(!Array.isArray(r.skip))r.skip=[];return r}):[];
const isoN=s=>{const [y,m,d]=s.split('-').map(Number);return Date.UTC(y,m-1,d)/864e5};
const nIso=n=>new Date(n*864e5).toISOString().slice(0,10);
const prevDay=s=>nIso(isoN(s)-1);
const repOf=k=>k&&k.rid!=null?reps.find(r=>r.id===k.rid)||null:null;
function occurs(rp,d){
if(d<rp.from||(rp.until&&d>rp.until))return false;
const R=rp.r,a=isoN(rp.from),b=isoN(d),n=Math.max(1,R.n|0);
if(R.u==='d')return (b-a)%n===0;
if(R.u==='w'){const wd=(b+4)%7,days=R.w&&R.w.length?R.w:[(a+4)%7];if(!days.includes(wd))return false;return Math.round(((b-wd)-(a-(a+4)%7))/7)%n===0}
const [ya,ma,da]=rp.from.split('-').map(Number),[yb,mb,db]=d.split('-').map(Number),last=new Date(yb,mb,0).getDate();
if(R.u==='m'){const md=(yb-ya)*12+(mb-ma);return md%n===0&&db===Math.min(da,last)}
if(R.u==='y')return (yb-ya)%n===0&&mb===ma&&db===Math.min(da,last);
return false
}
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const ordn=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
function repLabel(rp){
const R=rp.r,n=Math.max(1,R.n|0),[y,m,d]=rp.from.split('-').map(Number),dt=new Date(y,m-1,d);
let t;
if(R.u==='d')t=n===1?'Every day':'Every '+n+' days';
else if(R.u==='w'){const w=(R.w&&R.w.length?R.w:[dt.getDay()]).slice().sort();
const days=w.join()==='1,2,3,4,5'?'weekdays':w.length===7?'every day':w.map(i=>WD[i]).join(', ');
t=n===1?(days==='weekdays'?'Every weekday':days==='every day'?'Every day':'Every week on '+days):'Every '+n+' weeks on '+days}
else if(R.u==='m')t=(n===1?'Every month':'Every '+n+' months')+' on the '+ordn(d);
else t=(n===1?'Every year':'Every '+n+' years')+' on '+dt.toLocaleDateString('en-US',{month:'short',day:'numeric'});
if(rp.until){const [uy,um,ud]=rp.until.split('-').map(Number);t+=', until '+new Date(uy,um-1,ud).toLocaleDateString('en-US',{month:'short',day:'numeric'})}
return t
}
/* give the shown day its own copy of every series that lands on it */
function spawnReps(d){
if(!reps.length)return;
const have=new Set(tasks.filter(k=>k.rid!=null).map(k=>k.rid+'|'+k.rd)),add=reps.filter(rp=>!have.has(rp.id+'|'+d)&&!rp.skip.includes(d)&&occurs(rp,d));
if(!add.length)return;
const clean=hist.snap&&hist.keyOf(hist.take())===hist.key;
add.forEach(rp=>{const k={t:rp.t,c:cats.some(c=>c.id===rp.c)?rp.c:cat0().id,d,done:false,rid:rp.id,rd:d};EVF.forEach(f=>{if(rp[f]!=null)k[f]=rp[f]});
let at=-1;tasks.forEach((x,i)=>{if(x.rid===rp.id&&x.p==null)at=i});
if(at<0)tasks.push(k);else tasks.splice(at+1,0,k)});
if(clean){hist.absorb();save()}
}
/* the days a series still owes, for the calendar marks (no tasks are made for them) */
function repDue(d,have,ev){let n=0;for(const rp of reps)if(!rp.e===!ev&&!have.has(rp.id+'|'+d)&&!rp.skip.includes(d)&&!isHid({c:rp.c})&&occurs(rp,d)){if(ev)return rp;n++}return ev?null:n}
/* deleting a copy means that day is skipped, so it never comes back */
function goneRep(ks){ks.forEach(k=>{const rp=repOf(k);if(rp&&k.rd&&!rp.skip.includes(k.rd))rp.skip.push(k.rd)})}
/* untouched upcoming copies are dropped so they can be made again from the series as it is now */
function dropAhead(rp,d,all){tasks=tasks.filter(t=>!(t.rid===rp.id&&t.rd>d&&(all||(!t.done&&!(t.i!=null&&tasks.some(x=>x.p===t.i))))))}
function endSeries(rp,d){rp.until=prevDay(d);if(rp.until<rp.from){reps=reps.filter(x=>x!==rp);tasks.forEach(t=>{if(t.rid===rp.id){delete t.rid;delete t.rd}})}}
function setRepeat(k,R,until){
let rp=repOf(k);
if(!R){if(!rp)return;const d=k.rd;dropAhead(rp,d);delete k.rid;delete k.rd;endSeries(rp,d);return}
const day=rp?k.rd:k.d;
if(rp&&day===rp.from){rp.r=R;if(until)rp.until=until;else delete rp.until;rp.skip=rp.skip.filter(x=>x<=day);dropAhead(rp,day);return}
if(rp){dropAhead(rp,day);endSeries(rp,day)}
const nr={id:uid++,t:k.t,c:k.c,from:day,r:R,skip:[]};if(until)nr.until=until;EVF.forEach(f=>{if(k[f]!=null)nr[f]=k[f]});
reps.push(nr);k.rid=nr.id;k.rd=day
}

const KEY='glassnote-v1';
let saved=null;
try{saved=JSON.parse(localStorage.getItem(KEY))}catch(e){}
let calPrev=new Map(),evPrev=new Map();
function cal(){
const nxt=new Map(),evNext=new Map(),C=$('cal'),W=$('calwrap'),h0=W.offsetHeight;W.getAnimations().forEach(a=>a.cancel());C.textContent='';
const y=view.getFullYear(),m=view.getMonth();
$('mon').textContent=view.toLocaleDateString('en-US',{month:'short'})+" '"+String(y).slice(-2);
$('tod').classList.toggle('off',sel!==iso(now));
['Su','Mo','Tu','We','Th','Fr','Sa'].forEach(x=>C.append(el('div',x)));
const lead=view.getDay(),cells=Math.ceil((lead+new Date(y,m+1,0).getDate())/7)*7,haveR=reps.length?new Set(tasks.filter(k=>k.rid!=null).map(k=>k.rid+'|'+k.rd)):null;
for(let n=0;n<cells;n++){
const date=new Date(y,m,n-lead+1),d=iso(date),out=date.getMonth()!==m;
const day=tasks.filter(k=>k.d===d&&!isHid(k)),all=day.filter(k=>!k.e),evs=day.filter(k=>k.e),left=all.filter(k=>!k.done).length+(haveR?repDue(d,haveR):0),done=all.length&&!left;
const b=el('button',null,(d===sel?'sel ':'')+(out?'out':''));b.setAttribute('aria-label',d+(done?', all done':''));b.dataset.d=d;if(mvOn&&mvPick===d)b.classList.add('mvt');
const prevC=calPrev.get(d),mk=el('span',left||'','mk'+(done?' dn':'')+(done&&prevC===false?' mkp':'')+(!done&&typeof prevC==='string'?' mku':''));
if(done){const cols=cats.filter(c=>all.some(k=>k.c===c.id)).map(c=>c.color);if(!cols.length)cols.push('#64748b');mk.style.setProperty('--c',cols[0]);if(cols.length>1)mk.style.setProperty('--cg','conic-gradient(from 210deg,'+cols.concat(cols[0]).join(',')+')')}
nxt.set(d,done?mk.style.getPropertyValue('--c'):false);
if(!done&&typeof prevC==='string'){mk.style.setProperty('--c',prevC);if(!still())mk.animate([{background:prevC,transform:'scale(1.18)'},{background:left?'rgba(148,163,184,.28)':'transparent',transform:'scale(1)'}],{duration:420,easing:'cubic-bezier(.3,1.4,.5,1)'})}
b.append(mk,el('span',date.getDate(),d===iso(now)?'today':''));
/* the event dot: one category's color, or a swirl of all of them; a change cross-fades from the old look */
{const rv=haveR?repDue(d,haveR,true):null,list0=rv?evs.concat(rv):evs,cols=[...new Set(list0.map(ev=>(cats.find(c=>c.id===ev.c)||cat0()).color))];
const bg=!cols.length?'':cols.length>1?'conic-gradient(from 210deg,'+cols.concat(cols[0]).join(',')+')':cols[0],was=evPrev.get(d);evNext.set(d,bg);
if(bg){const dt=el0('span','evd');dt.style.setProperty('--c',cols[0]);dt.style.background=bg;b.append(dt);b.setAttribute('aria-label',b.getAttribute('aria-label')+', has events');
if(!still()&&was!==undefined&&was!==bg){if(was){const o=el0('span','evd');o.style.background=was;b.append(o);o.animate([{opacity:1},{opacity:0}],{duration:420,easing:'ease-out',fill:'forwards'}).onfinish=()=>o.remove();dt.animate([{opacity:0},{opacity:1}],{duration:420,easing:'ease-out'})}
else dt.animate([{transform:'scale(0)'},{transform:'scale(1.3)',offset:.6},{transform:'none'}],{duration:380,easing:'cubic-bezier(.3,1.2,.5,1)'})}}
else if(was&&!still()){const o=el0('span','evd');o.style.background=was;b.append(o);o.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(0)'}],{duration:300,easing:'ease-in',fill:'forwards'}).onfinish=()=>o.remove()}}
b.onclick=()=>{if(mvOn){mvSelect(d);return}haptic('tick');if(sel===d)return;const s=date<view?-1:1;sel=d;if(out){view=new Date(date.getFullYear(),date.getMonth(),1);draw();anim(C,s>0?'fromB':'fromT');anim($('list'),'up');return}
C.querySelectorAll('button.sel').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');$('tod').classList.toggle('off',sel!==iso(new Date()));list();anim($('list'),'up');if(mvOn&&window.mvRefresh)mvRefresh()};
C.append(b)}
calPrev=nxt;evPrev=evNext;
if(window.calWeek)calWeek(C);
const h1=W.offsetHeight;
if(h0&&h1)slide(W,h0,h1,220)
}
function caretAt(node,e){
if(!e||!node.firstChild)return null;
if(document.caretPositionFromPoint){const c=document.caretPositionFromPoint(e.clientX,e.clientY);if(c&&c.offsetNode===node.firstChild)return c.offset}
if(document.caretRangeFromPoint){const r=document.caretRangeFromPoint(e.clientX,e.clientY);if(r&&r.startContainer===node.firstChild)return r.startOffset}
return null
}
/* after a rename the row's buttons slide back out over the text, the same way they do on hover, instead of popping in */
/* the text fade under the buttons only exists while it is needed: it comes on with the hover and goes once the fade has run back out */
function fxOn(r){let t=0;const on=()=>{clearTimeout(t);r.classList.add('fx')},off=()=>{clearTimeout(t);t=setTimeout(()=>{if(!r.matches(':hover')&&!r.contains(document.activeElement)&&!r.classList.contains('hov'))r.classList.remove('fx')},300)};
r.addEventListener('pointerenter',on);r.addEventListener('focusin',on);r.addEventListener('pointerleave',off);r.addEventListener('focusout',off)}
function buttonsBack(r){
if(!r||still()||!r.matches(':hover,.hov,:has(:focus-visible)'))return;
const ta=r.querySelector('.tacts'),s=r.querySelector('.tbody');if(!ta||!s)return;
const q=ta.getBoundingClientRect(),aw=Math.max(0,s.getBoundingClientRect().right-q.left+12);s.style.setProperty('--aw',aw.toFixed(1)+'px');
s.animate([{'--fd':'0px','--fk':'0px'},{'--fd':aw.toFixed(1)+'px','--fk':'20px'}],{duration:240,easing:'cubic-bezier(.25,.8,.35,1)'});
const bs=[...ta.children].reverse();bs.forEach((b,i)=>b.animate([{opacity:0,transform:'translateX(10px)'},{opacity:getComputedStyle(b).opacity,transform:'none'}],{duration:240,delay:i*28,easing:'cubic-bezier(.25,.8,.35,1)',fill:'backwards'}))}
function rename(k,body,e){
if(body.querySelector('input'))return;
const text=body.firstChild,at=caretAt(text,e),inp=el('input',null,'ren');inp.type='text';inp.value=k.t;inp.setAttribute('aria-label','Rename task');
let closed=false;
const close=save=>{if(closed)return;closed=true;const v=inp.value.trim();if(save&&v){const old=k.t;k.t=v;text.textContent=v;const rp=repOf(k);if(rp&&v!==old){rp.t=v;tasks.forEach(t=>{if(t!==k&&t.rid===rp.id&&t.rd>k.rd&&!t.done&&t.t===old)t.t=v})}}if(inp.parentNode===body&&body.isConnected){try{body.replaceChild(text,inp)}catch(err){}{const row=body.closest('.task');if(row)row.classList.remove('ren')}buttonsBack(body.closest('.task'))}};
inp.onkeydown=ev=>{if(ev.key==='Enter')close(true);if(ev.key==='Escape')close(false)};
inp.onblur=()=>close(true);
{const row=body.closest('.task');if(row)row.classList.add('ren')}body.replaceChild(inp,text);inp.focus({preventScroll:true});
/* the name pill sits as far from the row's right edge as from its top and bottom */
{const row=body.closest('.task');if(row)row.style.setProperty('--rp',Math.max(0,(row.clientHeight-inp.offsetHeight)/2).toFixed(1)+'px')}
const pos=at===null?inp.value.length:at;inp.setSelectionRange(pos,pos)
}
const byId=i=>i==null?null:tasks.find(t=>t.i===i);
const isHid=k=>!simple&&!!(cats.find(c=>c.id===k.c)||{}).h;
const isSub=k=>k.p!=null&&tasks.some(t=>t.i===k.p&&t.d===k.d&&t.p==null);
const subsOf=k=>k.i==null?[]:tasks.filter(t=>t.p===k.i&&t.d===k.d);
function fixSubs(){tasks.forEach(t=>{if(t.p!=null){const p=byId(t.p);if(!p||p===t||p.p!=null)t.p=null;else{t.c=p.c;t.d=p.d}}})}
/* move tasks to a day: subtasks ride along with their parent, lone subtasks break away */
function relocate(ks,d){
const set=new Set(ks);
tasks.forEach(t=>{if(t.p!=null&&set.has(byId(t.p)))set.add(t)});
set.forEach(t=>{if(t.p!=null&&!set.has(byId(t.p)))t.p=null;t.d=d});
return [...set]
}
const starSvg=on=>{const v=document.createElementNS(NS,'svg');[['viewBox','0 0 24 24'],['fill',on?'currentColor':'none'],['stroke','currentColor'],['stroke-width','2'],['stroke-linecap','round'],['stroke-linejoin','round'],['aria-hidden','true']].forEach(a=>v.setAttribute(a[0],a[1]));v.style.cssText='width:1em;height:1em;display:block';const q=document.createElementNS(NS,'path');q.setAttribute('d','M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873z');q.setAttribute('transform','translate(0 .5)');v.append(q);return v};
function taskRow(k,c,sub){
const r=el('div',null,'task'+(k.done?' done':'')+(sub?' sub':''));r.dataset.c=c.id;r._k=k;
let x;
if(k.e){r.classList.add('event');r.classList.remove('done');x=btn(null,()=>timeMenu(x,k),'evt');x.style.setProperty('--c',c.color);x.append(el('span',evLabel(k)));x.title=k.tm?'Event time: '+evLabel(k):'All-day event';x.setAttribute('aria-label',x.title+'. Change time')}
else{x=el('input',null,'ck');x.type='checkbox';x.checked=k.done;x.style.setProperty('--c',c.color);x.setAttribute('aria-label','Done: '+k.t);
x.onchange=()=>{haptic(x.checked?'done':'undone');k.done=x.checked;r.classList.toggle('done',k.done);cal()}}
const s=el('span',null,'tbody'),tx=el('span',k.t,'tx');tx.tabIndex=0;tx.setAttribute('role','button');tx.title='Double-click to rename';
tx.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();rename(k,s)}if(e.altKey&&(e.key==='ArrowUp'||e.key==='ArrowDown')){e.preventDefault();moveTask(k,e.key==='ArrowUp'?-1:1)}};
s.onmousedown=e=>{if(e.target.tagName!=='INPUT')e.preventDefault()};
s.ondblclick=e=>{if(e.target.tagName==='INPUT')return;if(selTasks.size===1&&selTasks.has(k))clearSel();rename(k,s,e)};s.append(tx);
const rp=repOf(k);
if(rp){const bd=el0('span','rbadge');bd.append(icon('repeat'));bd.title=repLabel(rp);bd.setAttribute('aria-label','Repeats: '+bd.title);s.append(bd);
bd.onclick=e=>{e.stopPropagation();repeatMenu(bd,k)};
if(k._pop){delete k._pop;if(!still())bd.animate([{transform:'scale(0) rotate(-180deg)',opacity:0},{transform:'scale(1.25) rotate(10deg)',opacity:1,offset:.6},{transform:'none',opacity:.6}],{duration:480,easing:'cubic-bezier(.3,1.3,.5,1)'})}}
if(k.rm!=null){const bl=el0('span','rbadge bbadge');bl.append(icon('bell'));bl.title='Reminder: '+rmLabel(k);bl.setAttribute('aria-label',bl.title);s.append(bl);bl.onclick=e=>{e.stopPropagation();remindMenu(bl,k)};
if(k._ring){delete k._ring;if(!still())bl.animate([{transform:'rotate(0)'},{transform:'rotate(-22deg)',offset:.2},{transform:'rotate(18deg)',offset:.4},{transform:'rotate(-12deg)',offset:.6},{transform:'rotate(6deg)',offset:.8},{transform:'none'}],{duration:620,easing:'ease-out'})}}
const del=ibtn('trash',k.e?'Delete event':'Delete task',()=>{
haptic('delete');const kids=subsOf(k),rq=repOf(k);
if(rq){ask('Delete repeating task?','\u201c'+k.t+'\u201d repeats '+repLabel(rq).replace(/^E/,'e')+'.','Only this one',()=>{
[...r.parentNode.children].filter(q=>q._k&&kids.includes(q._k)).forEach(q=>vanish(q,()=>{}));
vanish(r,()=>{goneRep([k,...kids]);tasks=tasks.filter(t=>t!==k&&!kids.includes(t));selTasks.delete(k);draw();save()})},
['This and upcoming',()=>{
[...r.parentNode.children].filter(q=>q._k&&kids.includes(q._k)).forEach(q=>vanish(q,()=>{}));
vanish(r,()=>{dropAhead(rq,k.rd,true);tasks=tasks.filter(t=>t!==k&&!kids.includes(t));endSeries(rq,k.rd);selTasks.delete(k);draw();save()})}]);return}
[...r.parentNode.children].filter(q=>q._k&&kids.includes(q._k)).forEach(q=>vanish(q,()=>{}));
vanish(r,()=>{goneRep([k,...kids]);tasks=tasks.filter(t=>t!==k&&!kids.includes(t));selTasks.delete(k);draw();save()})},'act');
r.append(x,s);const ta=el0('span','tacts');
if(k._kind!=null){const w0=k._kind;delete k._kind;if(!still()){
x.animate([{transform:'scale(.3) rotateY(90deg)',opacity:0},{transform:'scale(1.08)',opacity:1,offset:.6},{transform:'none',opacity:1}],{duration:380,easing:'cubic-bezier(.3,1.2,.5,1)'});
requestAnimationFrame(()=>{const dw=x.offsetWidth-w0;if(Math.abs(dw)>1)s.animate([{transform:'translateX('+(-dw)+'px)'},{transform:'none'}],{duration:360,easing:'cubic-bezier(.3,1.15,.45,1)'})})}}
{
const st=ibtn('star',k.s?'Remove star':'Star task',()=>{
haptic('toggle');k.s=!k.s;st.classList.toggle('on',k.s);r.classList.toggle('son',k.s);const ic=st.firstChild;ic.setAttribute('fill',k.s?'currentColor':'none');st.title=k.s?'Remove star':'Star task';st.setAttribute('aria-label',st.title);
if(!still())ic.animate([{transform:'scale(.55) rotate(-30deg)'},{transform:'scale(1.3) rotate(10deg)',offset:.55},{transform:'none'}],{duration:360,easing:'ease-out'});
if(simple&&stab==='starred'&&!k.s)setTimeout(()=>vanish(r,draw),200);
save()},'ghost act star'+(k.s?' on':''));
st.firstChild.replaceWith(starSvg(k.s));
const rb=ibtn('repeat',rp?'Repeats: '+repLabel(rp):'Repeat',()=>repeatMenu(rb,k),'ghost act rpt'+(rp?' on':''));
const bb=ibtn(k.rm!=null?'bell-ringing':'bell',k.rm!=null?'Reminder: '+rmLabel(k):'Remind me',()=>remindMenu(bb,k),'ghost act rmd'+(k.rm!=null?' on':''));const kb=ibtn(k.e?'checkbox':'calendar-event',k.e?'Turn into a task':'Turn into an event',()=>{haptic('toggle');setKind([k],!k.e);flipped($('list'),KEYL,draw);save()},'ghost act kind');
ta.append(kb,bb,rb,del,st)}
if(selTasks.has(k))r.classList.add('picked');if(k.s)r.classList.add('son');
if(cutSet.has(k))r.classList.add('cut');
/* phones: a visible way in to the task's actions (a tap on the row does the same) */
const mo=ibtn('dots-vertical','Actions for '+k.t,()=>toggleSel(r),'ghost more');
r.append(ta,mo);
/* the buttons float over the end of the text; the text fades out under them only while they show */
const aw=()=>{const q=ta.getBoundingClientRect();if(q.width)s.style.setProperty('--aw',Math.max(0,s.getBoundingClientRect().right-q.left+12).toFixed(1)+'px')};r.addEventListener('pointerenter',aw);r.addEventListener('focusin',aw);fxOn(r);return r
}
let listDay=null;
/* undo and redo animate the list themselves (histPlay), so list() keeps its own transitions out of the way */
var quietList=false;
function list(){
$('day').textContent=new Date(sel+'T00:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
$('mvb').disabled=!tasks.some(k=>k.d===sel&&!k.done&&!k.e);
spawnReps(sel);
const L=$('list'),h0=L.offsetHeight,oldK=new Set([...L.children].map(c=>KEYL(c)||c.dataset.k).filter(Boolean)),sameDay=listDay===sel;listDay=sel;
/* what is about to leave the list is remembered where it stood, so it can fade out instead of blinking away */
const leaving=sameDay&&!still()&&!sorting&&!quietList&&L.parentElement?(()=>{const pr=L.parentElement.getBoundingClientRect();return [...L.children].map(c=>{const k=KEYL(c)||c.dataset.k,q=c.getBoundingClientRect();return k&&q.height>2?{k,c,x:q.left-pr.left,y:q.top-pr.top,w:q.width,h:q.height}:null}).filter(Boolean)})():[];L.getAnimations().filter(a=>!a.animationName).forEach(a=>a.cancel());L.style.overflow='';L.textContent='';
const today=tasks.filter(k=>k.d===sel&&passF(k));
if(simple){
const head=el('div',null,'chead');
const i=bubble('add a task...','Add task or event',v=>{const nk=newItem(v,cat0().id,stab==='starred'?{s:true}:null);flipped(L,KEYL,draw);const made=[...L.querySelectorAll('.task')].find(x=>x._k===nk);if(made)anim(made,'up');const b=L.querySelector('input.add');if(b)b.focus({preventScroll:true})},true);
head.append(i,kindToggle(i));L.append(head);
const cof=k=>cats.find(c=>c.id===k.c)||cat0();
const shown=stab==='starred'?today.filter(k=>k.s):today.filter(k=>!isSub(k));
shown.forEach(k=>{L.append(taskRow(k,cof(k)));if(stab!=='starred')subsOf(k).filter(passF).forEach(q=>L.append(taskRow(q,cof(k),true)))});
if(stab==='starred'&&!shown.length){const m=el('div','Nothing starred on this day yet.',null,'font-size:13px;color:var(--soft);padding:4px 6px');m.dataset.k='msg-star';L.append(m)}
}else cats.forEach(c=>{
if(c.h)return;
const head=el('div',null,'chead');head.dataset.cid=c.id;
const i=bubble('add a task...','Add '+c.name+' task or event',v=>{const nk=newItem(v,c.id);flipped(L,KEYL,draw);const made=[...L.querySelectorAll('.task')].find(x=>x._k===nk);if(made)anim(made,'up');L.querySelector('input[data-c="'+c.id+'"]').focus({preventScroll:true})},true);
i.dataset.c=c.id;
head.append(el('span',c.name||'Untitled','cat','font-size:13px;font-weight:500;color:'+c.color),i,kindToggle(i));L.append(head);
today.filter(k=>k.c===c.id&&!isSub(k)).forEach(k=>{L.append(taskRow(k,c));subsOf(k).filter(passF).forEach(q=>L.append(taskRow(q,c,true)))})
});
if(!simple&&!cats.length){const m=el('div',null,null,'font-size:13px;color:var(--soft);padding:6px 6px;display:flex;align-items:center;gap:8px');m.append(el('span','Add a category to begin.'));m.dataset.k='msg-none';const go=bubble('add a category...','Add category',v=>{cats.push({id:uid++,name:v,color:nextSwatch()});draw();save()});m.append(go);L.append(m)}
else if(!simple&&cats.every(c=>c.h)){const m=el('div','All categories are hidden. Show them again from the category editor.',null,'font-size:13px;color:var(--soft);padding:10px 6px');m.dataset.k='msg-hid';L.append(m)}
if(tfOn()&&!L.querySelector('.task')&&tasks.some(k=>k.d===sel)){const m=el('div','Nothing on this day matches the filter.',null,'font-size:13px;color:var(--soft);padding:6px 6px 0');m.dataset.k='msg-flt';L.append(m)}
selSync();
const h1=L.offsetHeight;
if(h0&&h1&&!quietList){const a=slide(L,h0,h1,220);if(a)a.onfinish=()=>L.style.overflow=''}
if(leaving.length){const nk=new Set([...L.children].map(c=>KEYL(c)||c.dataset.k)),was=new Map(leaving.map(o=>[o.k,o.y])),pr=L.parentElement.getBoundingClientRect(),ph=L.parentElement.offsetHeight-L.offsetHeight+h1;
[...L.children].forEach(c=>{const k=KEYL(c)||c.dataset.k;if(!k||!was.has(k))return;const d=was.get(k)-(c.getBoundingClientRect().top-pr.top);if(Math.abs(d)>.5)glideRow(c,d)});
leaving.forEach(o=>{if(nk.has(o.k))return;const g=o.c.cloneNode(true);g.setAttribute('aria-hidden','true');g.classList.remove('picked');g.style.cssText+=';position:absolute;left:'+o.x+'px;top:'+o.y+'px;width:'+o.w+'px;margin:0;pointer-events:none;z-index:1;clip-path:inset(0 0 '+Math.min(o.h,Math.max(0,o.y+o.h-ph+10))+'px 0)';L.parentElement.append(g);g.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-4px) scale(.98)'}],{duration:180,easing:'ease-in',fill:'forwards'}).onfinish=()=>g.remove()})}
if(sameDay&&oldK.size&&!still()&&!quietList){let i=0;[...L.children].forEach(c=>{const k=KEYL(c)||c.dataset.k;if(k&&!oldK.has(k))c.animate([{opacity:0,transform:'translateY(-4px) scale(.98)'},{opacity:1,transform:'none'}],{duration:260,delay:Math.min(i++*22,140),easing:'cubic-bezier(.25,.8,.35,1)',fill:'backwards'})})}
}
let popFresh=null;
/* every task needs a category: one is made when there are none left */
function cat0(){if(!cats.length)cats.push({id:uid++,name:'Tasks',color:nextSwatch()});return cats[0]}
function closePick(){
const E=$('ed'),pop=E.querySelector('.pop'),go=()=>{picking=null;grow(E,editor)};
if(!pop||still()){go();return}
pop.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.94) translateY(-6px)'}],{duration:150,easing:'ease-in',fill:'forwards'}).onfinish=go
}
function editor(){
const E=$('ed');E.textContent='';
cats.forEach(c=>{
const g=el('div',null,'cg'+(c.h?' hid':''),'margin-top:8px');g.dataset.cid=c.id;
const r=el('div',null,null,'display:flex;gap:8px;align-items:center');
const dot=btn(null,()=>{if(picking===c.id){closePick();return}picking=c.id;popFresh=c.id;grow(E,editor)},'dot');dot.style.setProperty('background',c.color,'important');dot.setAttribute('aria-label','Category color');
const name=el('input',null,null,'flex:1;min-width:0;height:26px;padding:0 12px');name.type='text';name.value=c.name;name.setAttribute('aria-label','Category name');name.oninput=()=>{c.name=name.value;list()};
if(cats.length>1){
const grip=ibtn('grip-vertical','Reorder category (drag it, or use the up and down arrow keys)',()=>{},'ghost grip');
grip.onkeydown=e=>{
if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;e.preventDefault();
const i=cats.indexOf(c),j=i+(e.key==='ArrowUp'?-1:1);if(j<0||j>=cats.length)return;
[cats[i],cats[j]]=[cats[j],cats[i]];
flipped(E,KEYE,editor);flipped($('list'),KEYL,list);
const again=E.querySelector('.cg[data-cid="'+c.id+'"] .grip');if(again)again.focus({preventScroll:true})
};
r.append(grip)}
r.append(dot,name,ibtn(c.h?'eye-closed':'eye',c.h?'Show category':'Hide category (its tasks are kept)',()=>{c.h=!c.h;toggleHide(c)},'ghost'));
{const last=cats.length===1,gone=()=>{E.classList.add('busy');vanish(g,()=>{E.classList.remove('busy');cats=cats.filter(o=>o!==c);if(last){tasks=tasks.filter(k=>k.c!==c.id);reps=reps.filter(r=>r.c!==c.id)}else{tasks.forEach(k=>{if(k.c===c.id)k.c=cats[0].id});reps.forEach(r=>{if(r.c===c.id)r.c=cats[0].id})}grow(E,editor);draw();save()})};
r.append(ibtn('trash',last?'Delete category':'Delete category (tasks move to another)',()=>{const n=tasks.filter(k=>k.c===c.id).length;if(last&&(n||reps.some(r=>r.c===c.id)))ask('Delete "'+(c.name||'Untitled')+'"?','This is your last category, so its '+(n===1?'task':n?n+' tasks':'repeating tasks')+' will be deleted too. You can still undo it right afterwards.','Delete',gone);else gone()}))}
g.append(r);E.append(g);
if(picking===c.id){
const pop=el('div',null,'pop');
swatches.forEach(col=>{const s=btn(null,()=>{c.color=col;dot.style.setProperty('background',col,'important');draw();closePick()},'dot'+(c.color===col?' on':''));s.style.setProperty('background',col,'important');s.setAttribute('aria-label','Use color '+col);pop.append(s)});
const spec=el('label',null,'spec'),inp=el('input');inp.type='color';inp.value=c.color;inp.setAttribute('aria-label','Custom color from spectrum');spec.title='Spectrum';
inp.oninput=()=>{c.color=inp.value;dot.style.setProperty('background',c.color,'important');draw()};
spec.append(inp);pop.append(spec);g.append(pop);
if(popFresh===c.id){popFresh=null;if(!still()){pop.animate([{opacity:0,transform:'scale(.94) translateY(-6px)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.3,1.4,.5,1)'});[...pop.children].forEach((k,i)=>k.animate([{transform:'scale(.3)',opacity:0},{transform:'none',opacity:1}],{duration:260,delay:30+i*16,easing:'cubic-bezier(.3,1.5,.5,1)',fill:'backwards'}))}}}
});
E.classList.toggle('none',!cats.length);
const add=bubble('add a category...','Add category',v=>{cats.push({id:uid++,name:v,color:nextSwatch()});grow(E,editor);list();E.querySelector('input.add').focus()});
add.style.marginTop='8px';E.append(add);
/* the add bubble lines up under the last category's name pill */
const ni=[...E.querySelectorAll('.cg input[type=text]')].pop();if(ni){const er=E.getBoundingClientRect(),nr=ni.getBoundingClientRect();if(nr.width){add.style.marginLeft=(nr.left-er.left-E.clientLeft).toFixed(1)+'px';add.style.maxWidth=nr.width.toFixed(1)+'px'}}
}
$('edc').onclick=()=>{
const E=$('ed');E.getAnimations().forEach(a=>a.cancel());editing=!editing;$('edc').classList.toggle('on',editing);{const g=$('list').closest('.g');if(g)g.classList.toggle('edon',editing)}picking=null;
if(editing){E.style.display='flow-root';editor();const a=slide(E,0,E.offsetHeight,240);if(a)a.onfinish=()=>E.style.overflow=''}
else{const a=slide(E,E.offsetHeight,0,200);const end=()=>{E.style.display='none';E.style.overflow=''};if(a)a.onfinish=end;else end()}
};
var mvOn=false,mvPick=null;
function draw(){cal();list();if(mvOn&&window.mvRefresh)mvRefresh()}
function toggleHide(c){
const L=$('list'),mine=[...L.children].filter(x=>x.dataset.cid===String(c.id)||(x._k&&x._k.c===c.id));
editor();
if(c.h&&!simple&&cats.every(x=>x.h)){draw();return}
if(c.h&&mine.length&&!simple&&!still()){let n=mine.length;mine.forEach(x=>vanish(x,()=>{if(--n===0)draw()}));return}
const keys=new Set([...L.children].map(KEYL));
flipped(L,KEYL,draw);
if(!still())[...L.children].forEach(x=>{if(!keys.has(KEYL(x)))x.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'})})
}
/* shrink-and-fade something away, then do the real removal */
let glides=0;
function glideRow(c,d){const a=c.animate([{transform:'translateY('+d+'px)'},{transform:'none'}],{duration:300,easing:spring});glideOn();let o=false;a.onfinish=a.oncancel=()=>{if(!o){o=true;glideOff()}}}
const glideOn=()=>{glides++;$('gn').classList.add('gliding')};
const glideOff=()=>{glides=Math.max(0,glides-1);if(!glides)$('gn').classList.remove('gliding')};
function vanish(e,then){
if(!e||!e.isConnected||still()){then();return}
if(e.dataset.going)return;e.dataset.going='1';e.style.overflow='hidden';e.style.pointerEvents='none';
const c=getComputedStyle(e);
const a=e.animate([{height:e.offsetHeight+'px',minHeight:c.minHeight,marginTop:c.marginTop,marginBottom:c.marginBottom,paddingTop:c.paddingTop,paddingBottom:c.paddingBottom,opacity:1},{height:'0px',minHeight:'0px',marginTop:'0px',marginBottom:'0px',paddingTop:'0px',paddingBottom:'0px',opacity:0}],{duration:210,easing:'ease',fill:'forwards'});
glideOn();let fin=false;a.onfinish=a.oncancel=()=>{if(fin)return;fin=true;try{then()}finally{glideOff()}}
}
/* the category editor folds away after a press anywhere outside it (menus and dialogs it opened don't count) */
document.addEventListener('pointerdown',e=>{if(!editing||sorting)return;const t=e.target;if(!t.closest||t.closest('#ed,#edc,.cmenu,.cfm,.gate,#set,#sb'))return;$('edc').click()},true);
/* a redrawn list loses :hover until the pointer moves again, so the row under a dropped task keeps its hover look meanwhile */
let lastPt=null;document.addEventListener('pointermove',e=>{lastPt=[e.clientX,e.clientY]},{passive:true,capture:true});
function keepHover(){if(!lastPt)return;const t=document.elementFromPoint(lastPt[0],lastPt[1]),r=t&&t.closest?t.closest('#list .task'):null;if(!r)return;
const q=r.querySelector('.tacts'),s=r.querySelector('.tbody');if(q&&s){const a=q.getBoundingClientRect();if(a.width)s.style.setProperty('--aw',Math.max(0,s.getBoundingClientRect().right-a.left+12).toFixed(1)+'px')}
r.classList.add('hov','fx');
/* the first movement hands over to the browser's own hover */
const off=()=>{document.removeEventListener('pointermove',off,true);r.classList.remove('hov');r.dispatchEvent(new Event(r.matches(':hover')?'pointerenter':'pointerleave'))};document.addEventListener('pointermove',off,true)}
