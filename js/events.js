/* ---------- events and reminders ----------
   An event is a task with e:1: it lives in a category like any task but can't be ticked off.
   tm is its start ('HH:MM'; none means all day) and te its optional end.
   rm is a reminder in minutes before the event's start, or before midnight of the day for tasks and
   all-day events (so -540 is 9 AM on the day and 360 is 6 PM the day before).
   A repeating series carries the same fields and hands them to each day's copy. */
const hm=s=>{const [h,m]=s.split(':').map(Number);return h*60+m};
const mh=n=>{n=((n%1440)+1440)%1440;return String(n/60|0).padStart(2,'0')+':'+String(n%60).padStart(2,'0')};
function fmtT(s){const n=typeof s==='number'?s:hm(s),h=(n/60|0)%24,m=n%60;return (h%12||12)+(m?':'+String(m).padStart(2,'0'):'')+' '+(h<12?'AM':'PM')}
function evLabel(k){
if(!k.tm)return 'All day';
if(!k.te)return fmtT(k.tm);
const a=fmtT(k.tm),b=fmtT(k.te);
return (a.slice(-2)===b.slice(-2)?a.slice(0,-3):a)+'\u2013'+b
}
const plu=(n,w)=>n+' '+w+(n===1?'':'s');
const fmtDur=m=>m%1440===0?plu(m/1440,'day'):m%60===0?plu(m/60,'hour'):plu(m,'minute');
function rmLabel(k){
const m=k.rm;if(m==null)return '';
if(k.e&&k.tm)return m===0?'At start':m<0?fmtDur(-m)+' after start':fmtDur(m)+' before';
const x=-m,off=Math.floor(x/1440),tod=x-off*1440;
return off===0?fmtT(tod)+' on the day':off===-1?'Day before at '+fmtT(tod):-off+' days before at '+fmtT(tod)
}

/* "Dentist 3pm", "Standup at 9:30", "Lunch 12-1pm", "9am gym": the time comes off the title */
function parseWhen(v){
const T='(noon|midnight|\\d{1,2}(?::\\d{2})?\\s*(?:am|pm|a\\.?m?\\.?|p\\.?m?\\.?)?)',R=T+'(?:\\s*(?:-|\\u2013|to)\\s*'+T+')?';
const one=(s,hint)=>{
s=s.toLowerCase().replace(/\./g,'').trim();if(s==='noon')return 720;if(s==='midnight')return 0;
const m=s.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?$/);if(!m)return null;
let h=+m[1];const mi=m[2]?+m[2]:0,ap=m[3]||hint;if(mi>59||h>23)return null;
if(ap){if(h>12||h===0)return null;h=h%12+(ap[0]==='p'?12:0)}else if(!m[2]&&h>=1&&h<=6)h+=12;
return h*60+mi};
const sure=s=>/[ap]|:|noon|midnight/i.test(s);
const tryM=(m,pre,rest)=>{
if(!m)return null;
const a=m[2],b=m[3],apB=b&&(b.match(/[ap]/i)||[])[0],apA=(a.match(/[ap]/i)||[])[0];
if(!pre&&!sure(a)&&!(b&&sure(b)))return null;
const s=one(a,apA?null:apB&&apB.toLowerCase()),e=b?one(b,apB?null:apA&&apA.toLowerCase()):null;
if(s==null||(b&&e==null))return null;
const t=rest(m).trim();if(!t)return null;
const o={t,tm:mh(s)};if(e!=null&&e>s)o.te=mh(e);return o};
const end=v.match(new RegExp('(\\s(at\\s+|@\\s*)?)'+R+'\\s*$','i'));
const r1=end&&tryM([end[0],end[2],end[3],end[4]],!!end[2],()=>v.slice(0,end.index));
if(r1)return r1;
const st=v.match(new RegExp('^((at\\s+|@\\s*)?)'+R+'\\s+','i'));
return st?tryM([st[0],st[2],st[3],st[4]],!!st[2],()=>{const r=v.slice(st[0].length);return r.charAt(0).toUpperCase()+r.slice(1)}):null
}

/* the add box in each category can make either kind; the choice sticks until it's switched back */
let addEv=false;
function kindToggle(i){
const b=el0('button','kind ghost');b.type='button';
const paint=()=>{b.textContent='';b.append(icon(addEv?'calendar-event':'checkbox'),el('span',addEv?'Event':'Task'));b.classList.toggle('on',addEv);
b.title=addEv?'Adding events. Click to add tasks instead':'Adding tasks. Click to add events instead';b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',addEv);
i._lab=addEv?'add an event... (try \u201clunch 1pm\u201d)':'add a task...';if(i._set)i._set()};
b.onpointerdown=e=>e.preventDefault();
b.onclick=()=>{addEv=!addEv;haptic(8);$('list').querySelectorAll('.chead .kind').forEach(x=>x._paint());i.focus({preventScroll:true});
if(!still())b.firstChild.animate([{transform:'scale(.5) rotate(-40deg)'},{transform:'scale(1.2)',offset:.6},{transform:'none'}],{duration:320,easing:'ease-out'})};
b._paint=paint;paint();return b
}
/* a new task or event from the add box */
function newItem(v,c,extra){
let k={t:v,c,d:sel,done:false};
if(addEv){const w=parseWhen(v);k.e=1;if(w){k.t=w.t;k.tm=w.tm;if(w.te)k.te=w.te}}
Object.assign(k,extra||{});tasks.push(k);if(k.e)placeEvent(k);return k
}
/* events sit above the tasks of their category, all-day first, then by start time */
function placeEvent(k){
if(k.p!=null)return;const i0=tasks.indexOf(k);if(i0<0)return;tasks.splice(i0,1);
const key=x=>x.tm?hm(x.tm):-1,mine=key(k),grp=x=>x.d===k.d&&x.p==null&&!isHid(x)&&(simple||x.c===k.c);
const at=tasks.findIndex(x=>grp(x)&&(!x.e||key(x)>mine));
if(at<0)tasks.push(k);else tasks.splice(at,0,k)
}
/* a change to one day's copy of a repeating item also goes to the series and its untouched upcoming copies */
function evSync(k,f){f(k);const rp=repOf(k);if(!rp)return;f(rp);tasks.forEach(t=>{if(t!==k&&t.rid===rp.id&&t.rd>k.rd&&!t.done)f(t)})}
/* changing the start keeps a reminder at the same clock time when the event gains or loses a time */
function setTime(k,tm,te){
evSync(k,o=>{const was=o.tm;if(o.rm!=null){if(was&&!tm)o.rm-=hm(was);else if(!was&&tm)o.rm+=hm(tm)}
if(tm)o.tm=tm;else delete o.tm;if(tm&&te&&te>tm)o.te=te;else delete o.te});
placeEvent(k)
}
function setKind(ks,toEv){
/* remember how wide the checkbox or time pill was, so the redrawn row can morph from it */
const L=$('list');if(L)L.querySelectorAll('.task').forEach(r=>{if(ks.includes(r._k)){const x=r.querySelector('input.ck,.evt');r._k._kind=x?x.offsetWidth:0}});
ks.forEach(k=>evSync(k,o=>{if(toEv){o.e=1;if('done' in o)o.done=false}else{if(o.tm&&o.rm!=null)o.rm-=hm(o.tm);delete o.e;delete o.tm;delete o.te}}));
if(toEv)ks.forEach(placeEvent)
}

/* menus for an event's time and for reminders, in the same style as the repeat menu */
function menuAt(a,m,onEnter){
$('gn').append(m);
const place=()=>{const r=a.getBoundingClientRect(),w=m.offsetWidth,h=m.offsetHeight;m.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px';m.style.top=(r.bottom+8+h>innerHeight-8&&r.top-8-h>8?r.top-8-h:r.bottom+8)+'px'};
place();cmenu=m;m._place=place;
if(!still()){m.animate([{opacity:0,transform:'scale(.9) translateY(-6px)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.3,1.3,.5,1)'});[...m.children].forEach((c,i)=>c.animate([{opacity:0,transform:'translateY(-4px)'},{opacity:1,transform:'none'}],{duration:220,delay:20+i*18,easing:'ease-out',fill:'backwards'}))}
m._o=e=>{if(!m.contains(e.target)&&!a.contains(e.target))closeMenu()};
m._k=e=>{if(e.key==='Escape'){e.stopPropagation();closeMenu()}else if(e.key==='Enter'&&onEnter&&m.contains(document.activeElement)&&document.activeElement.tagName!=='BUTTON'){e.preventDefault();onEnter()}};
document.addEventListener('pointerdown',m._o,true);document.addEventListener('keydown',m._k,true)
}
const mOpt=(m,ic,label,on,fn)=>{const b=btn(null,fn,'ghost ropt'+(on?' on':''));b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',!!on);b.append(icon(ic),el('span',label));if(on)b.append(icon('check'));m.append(b);return b};
function timeMenu(a,k){
const had=cmenu&&cmenu._a===a;closeMenu();if(had)return;
const m=el0('div','cmenu rmenu');m._a=a;m.setAttribute('role','menu');
const done=()=>{haptic(8);flipped($('list'),KEYL,draw);save()};
m.append(el0('div','rhead','Event time'));
mOpt(m,'sun','All day',!k.tm,()=>{closeMenu();setTime(k,null,null);quietPast(k);done()});
const cu=el0('div','rcus'),r1=el0('div','rrow'),r2=el0('div','rrow');
const s=el('input');s.type='time';s.value=k.tm||'09:00';s.setAttribute('aria-label','Starts');
const e=el('input');e.type='time';e.value=k.te||'';e.setAttribute('aria-label','Ends (optional)');
r1.append(el('span','Starts','rlab'),s);r2.append(el('span','Ends','rlab'),e);
const go=()=>{if(!s.value)return;closeMenu();setTime(k,s.value,e.value||null);quietPast(k);done()};
cu.append(r1,r2,btn(k.tm?'Save':'Set time',go,'rgo'));m.append(cu);
const tk=mOpt(m,'checkbox','Turn into a task',false,()=>{closeMenu();setKind([k],false);done()});tk.classList.add('rsep');
menuAt(a,m,go)
}
const RM_TIMED=[[0,'At start'],[5,'5 minutes before'],[15,'15 minutes before'],[30,'30 minutes before'],[60,'1 hour before'],[1440,'1 day before']];
const RM_DAY=[[-540,'9 AM on the day'],[-720,'12 PM on the day'],[-1080,'6 PM on the day'],[360,'Day before at 6 PM']];
function rmNote(){
if(!('Notification' in window))return 'Reminders pop up in glassnote while it\u2019s open.';
if(Notification.permission==='denied')return 'Notifications are blocked for this site, so reminders only pop up inside glassnote while it\u2019s open.';
return 'Reminders arrive while glassnote is open, even in a background tab.'
}
function askNotify(){try{if('Notification' in window&&Notification.permission==='default'){const p=Notification.requestPermission();if(p&&p.catch)p.catch(()=>{})}}catch(e){}}
/* k can be one task or a list of them (the selection bar); the menu shows their shared choice */
function remindMenu(a,k0){
const had=cmenu&&cmenu._a===a;closeMenu();if(had)return;
const ks=Array.isArray(k0)?k0:[k0],same=ks.every(x=>x.rm===ks[0].rm),k=Object.assign(Object.create(ks[0]),{rm:same?ks[0].rm:undefined});
const timed=ks.every(x=>x.e&&x.tm),list0=timed?RM_TIMED:RM_DAY;
const m=el0('div','cmenu rmenu');m._a=a;m.setAttribute('role','menu');
const pick=v=>{closeMenu();ks.forEach(t=>{evSync(t,o=>{if(v==null)delete o.rm;else o.rm=v});if(v!=null){t._ring=true;quietPast(t)}});if(v!=null)askNotify();haptic(8);flipped($('list'),KEYL,draw);save()};
m.append(el0('div','rhead','Remind me'));
mOpt(m,'bell-off','No reminder',k.rm==null&&same,()=>pick(null));
let marked=k.rm==null;
list0.forEach(([v,l])=>{const on=k.rm===v;if(on)marked=true;mOpt(m,timed?'bell':'clock',l,on,()=>pick(v))});
const cb=mOpt(m,'adjustments-horizontal',!marked?rmLabel(k):'Custom\u2026',!marked,()=>openCustom());
const cu=el0('div','rcus');let go=null;
const openCustom=()=>{
if(cu.isConnected)return;
const row=el0('div','rrow');
if(timed){
const cur=k.rm!=null&&k.rm>0?k.rm:30,u=cur%1440===0?1440:cur%60===0?60:1;
const n=el('input');n.type='number';n.min=1;n.max=999;n.value=cur/u;n.setAttribute('aria-label','How long before');
const un=el('select');[[1,'minutes'],[60,'hours'],[1440,'days']].forEach(([v,t])=>{const o=el('option',t);o.value=v;un.append(o)});un.value=u;un.setAttribute('aria-label','Unit');
row.append(n,un,el('span','before'));
go=()=>pick(Math.max(1,Math.min(999,parseInt(n.value,10)||1))*Number(un.value))
}else{
const x=k.rm!=null?-k.rm:540,off=Math.floor(x/1440),tod=x-off*1440;
const t=el('input');t.type='time';t.value=mh(tod);t.setAttribute('aria-label','Time');
const dd=el('select');[[0,'on the day'],[1,'the day before'],[2,'2 days before'],[7,'a week before']].forEach(([v,tx])=>{const o=el('option',tx);o.value=v;dd.append(o)});dd.value=[0,1,2,7].includes(-off)?-off:0;dd.setAttribute('aria-label','Which day');
row.append(el('span','At','rlab'),t,dd);
go=()=>{if(!t.value)return;pick(-(hm(t.value)-Number(dd.value)*1440))}
}
cu.append(row,btn('Set reminder',()=>go(),'rgo'));
const h0=m.offsetHeight;cb.after(cu);m._place();
if(!still()){m.animate([{height:h0+'px'},{height:m.offsetHeight+'px'}],{duration:260,easing:'cubic-bezier(.3,1.1,.4,1)'});cu.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:240,delay:40,easing:'ease-out',fill:'backwards'})}
const f=cu.querySelector('input');if(f){f.focus({preventScroll:true});if(f.select)try{f.select()}catch(e){}}};
m.append(el0('div','rnote',rmNote()));
menuAt(a,m,()=>{if(go)go()})
}

/* ---------- ringing reminders ----------
   The web can't wake a closed page, so reminders are checked while glassnote is open (also in a
   background tab, where a system notification shows if it's allowed). Each device remembers what it
   already rang so nothing rings twice; anything missed in the last 6 hours rings when glassnote opens. */
const RFK='glassnote-rung',RSK='glassnote-snooze';
const rget=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}};
const rput=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
function fireAt(o,d){const [y,m,dd]=d.split('-').map(Number);return new Date(y,m-1,dd,0,(o.e&&o.tm?hm(o.tm):0)-o.rm).getTime()}
function dueList(){
const out=[];
tasks.forEach(k=>{if(k.rm==null||(!k.e&&k.done))return;out.push({k,rid:k.rid,d:k.d,rd:k.rid!=null?k.rd:k.d,o:k})});
if(reps.some(r=>r.rm!=null)){
const t=new Date(),days=[-1,0,1,2,7].map(n=>iso(new Date(t.getFullYear(),t.getMonth(),t.getDate()+n))),have=new Set(tasks.filter(k=>k.rid!=null).map(k=>k.rid+'|'+k.rd));
reps.forEach(rp=>{if(rp.rm==null)return;days.forEach(d=>{if(!have.has(rp.id+'|'+d)&&!rp.skip.includes(d)&&occurs(rp,d))out.push({k:null,rid:rp.id,d,rd:d,o:rp})})})}
return out
}
const rKey=(x,at)=>(x.rid!=null?'r'+x.rid:'t'+x.o.t)+'|'+(x.rd||x.d)+'|'+at;
/* setting a reminder whose time already passed today shouldn't ring straight away */
function quietPast(k){if(k.rm==null)return;const x={k,rid:k.rid,d:k.d,rd:k.rid!=null?k.rd:k.d,o:k},at=fireAt(k,k.d);if(at<=Date.now()){const r=rget(RFK,{});r[rKey(x,at)]=Date.now();rput(RFK,r)}}
let remBusy=false;
function checkRem(){
if(remBusy||wipingNow())return;remBusy=true;
try{
const now=Date.now(),rung=rget(RFK,{});let ch=false;
dueList().forEach(x=>{const at=fireAt(x.o,x.d);if(at>now||now-at>6*36e5)return;const key=rKey(x,at);if(rung[key])return;rung[key]=now;ch=true;ring(x)});
for(const key in rung)if(now-rung[key]>4*864e5){delete rung[key];ch=true}
if(ch)rput(RFK,rung);
const sn=rget(RSK,[]),due=sn.filter(s=>s.at<=now);
if(due.length){rput(RSK,sn.filter(s=>s.at>now));due.forEach(s=>{const k=s.rid!=null?tasks.find(t=>t.rid===s.rid&&t.rd===s.d):tasks.find(t=>t.t===s.t&&t.d===s.d)||null;
if(k&&!k.e&&k.done)return;const rp=s.rid!=null?reps.find(r=>r.id===s.rid):null;if(!k&&!rp&&s.rid!=null)return;
ring({k,rid:s.rid,d:s.d,o:k||rp||{t:s.t,e:s.e,tm:s.tm,te:s.te}})})}
}finally{remBusy=false}
}
const wipingNow=()=>typeof wiping!=='undefined'&&wiping;
const dayWord=d=>{const t=new Date(),f=n=>iso(new Date(t.getFullYear(),t.getMonth(),t.getDate()+n));return d===f(0)?'Today':d===f(1)?'Tomorrow':d===f(-1)?'Yesterday':new Date(d+'T00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})};
function ring(x){
const o=x.o,title=o.t||'Reminder',sub=(o.e?(o.tm?evLabel(o):'All day'):'Task')+' \u00b7 '+dayWord(x.d);
haptic([40,70,40]);
let W=$('rmd');if(!W){W=el0('div','');W.id='rmd';W.setAttribute('role','status');W.setAttribute('aria-live','polite');$('gn').append(W)}
const T=el0('div','g rtoast'),txt=el0('button','rtx ghost');txt.type='button';
const ic=icon(o.e?'calendar-event':'bell');ic.classList.add('rbell');
txt.append(el('b',title),el('span',sub));
const acts=el0('div','racts');
const close=()=>{if(T.dataset.out)return;T.dataset.out='1';lensOff(T);if(still()){T.remove();return}T.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-10px) scale(.96)'}],{duration:180,easing:'ease-in',fill:'forwards'}).onfinish=()=>T.remove()};
const find=()=>{if(x.k&&tasks.includes(x.k))return x.k;if(x.rid!=null){spawnReps(x.d);return tasks.find(t=>t.rid===x.rid&&t.rd===(x.rd||x.d))||null}return tasks.find(t=>t.t===o.t&&t.d===x.d)||null};
txt.onclick=()=>{const k=find();close();if(k&&typeof showTask==='function')showTask(k)};
if(!o.e)acts.append(btn('Done',()=>{const k=find();if(k){k.done=true;haptic(12);draw();save()}close()},'rdone'));
acts.append(btn('Snooze',()=>{const sn=rget(RSK,[]);sn.push({at:Date.now()+10*6e4,t:o.t,d:x.d,rid:x.rid,e:o.e,tm:o.tm,te:o.te});rput(RSK,sn);haptic(6);close()},'ghost'));
const xb=ibtn('x','Dismiss',close,'ghost');acts.append(xb);
T.append(ic,txt,acts);W.append(T);lensOn(T);
if(!still())T.animate([{opacity:0,transform:'translateY(-16px) scale(.94)'},{opacity:1,transform:'none'}],{duration:380,easing:'cubic-bezier(.3,1.3,.5,1)'});
if(document.hidden||!document.hasFocus())sysNote(title,sub+' \u00b7 snooze it in glassnote',T);
}
function sysNote(title,body){
if(!('Notification' in window)||Notification.permission!=='granted')return;
const o={body,tag:'glassnote-'+title+'|'+body};
const plain=()=>{try{const n=new Notification(title,o);n.onclick=()=>{try{focus()}catch(e){}n.close()}}catch(e){}};
try{if(navigator.serviceWorker&&navigator.serviceWorker.controller){navigator.serviceWorker.ready.then(r=>r.showNotification(title,o)).catch(plain);return}}catch(e){}
plain()
}
setInterval(checkRem,15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkRem()});
addEventListener('load',()=>setTimeout(checkRem,900));

/* ---------- filter the day's tasks ----------
   Ticks in one group widen it (Tasks + Events shows both); ticks in different groups narrow it
   (Starred + Events shows starred events). Kept per device. */
const TF={ty:new Set(),st:new Set(),fl:new Set(),cs:new Set()};
try{const v=JSON.parse(localStorage.getItem('glassnote-filter')||'null');if(v)['ty','st','fl','cs'].forEach(g=>(v[g]||[]).forEach(x=>TF[g].add(x)))}catch(e){}
const tfOn=()=>TF.ty.size+TF.st.size+TF.fl.size+TF.cs.size>0;
function passF(k){
if(!tfOn())return true;
if(TF.ty.size&&!TF.ty.has(k.e?'e':'t'))return false;
if(TF.st.size&&!TF.st.has(k.done&&!k.e?'done':'open'))return false;
if(TF.fl.has('s')&&!k.s)return false;
if(TF.fl.has('r')&&k.rid==null)return false;
if(TF.fl.has('m')&&k.rm==null)return false;
if(TF.cs.size&&!TF.cs.has(k.c))return false;
return true}
function paintF(){const b=$('flb');if(!b)return;b.classList.toggle('on',tfOn());b.title=tfOn()?'Filter tasks (on)':'Filter tasks';b.setAttribute('aria-label',b.title)}
function filterMenu(a){
const had=cmenu&&cmenu._a===a;closeMenu();if(had)return;
const m=el0('div','cmenu rmenu fmenu');m._a=a;m.setAttribute('role','menu');
const store=()=>{try{localStorage.setItem('glassnote-filter',JSON.stringify({ty:[...TF.ty],st:[...TF.st],fl:[...TF.fl],cs:[...TF.cs]}))}catch(e){}};
const apply=()=>{store();paintF();clr.disabled=!tfOn();flipped($('list'),KEYL,draw)};
const opt=(g,v,ic,label,col)=>{const on=TF[g].has(v),b=btn(null,()=>{const now=!TF[g].has(v);if(now)TF[g].add(v);else TF[g].delete(v);b.classList.toggle('on',now);b.setAttribute('aria-checked',now);
if(!still())ck.animate(now?[{transform:'scale(.4)',opacity:0},{transform:'none',opacity:1}]:[{transform:'none',opacity:1},{transform:'scale(.4)',opacity:0}],{duration:200,easing:'cubic-bezier(.3,1.4,.5,1)',fill:'forwards'});else ck.style.opacity=now?1:0;haptic('select');apply()},'ghost ropt fopt'+(on?' on':''));
b.setAttribute('role','menuitemcheckbox');b.setAttribute('aria-checked',on);const i=icon(ic);if(col)i.style.setProperty('color',col,'important');const ck=icon('check');ck.classList.add('fck');ck.style.opacity=on?1:0;b.append(i,el('span',label),ck);m.append(b)};
m.append(el0('div','rhead','Show'));
opt('ty','t','checkbox','Tasks');opt('ty','e','calendar-event','Events');
m.append(el0('div','rhead rsep2','Status'));
opt('st','open','square','Not done');opt('st','done','checks','Done');
opt('fl','s','star','Starred');opt('fl','r','repeat','Repeating');opt('fl','m','bell','With a reminder');
if(!simple&&cats.length>1){m.append(el0('div','rhead rsep2','Categories'));cats.forEach(c=>opt('cs',c.id,'tag',c.name||'Untitled',c.color))}
const clr=btn('Clear filters',()=>{['ty','st','fl','cs'].forEach(g=>TF[g].clear());m.querySelectorAll('.fopt').forEach(b=>{b.classList.remove('on');b.setAttribute('aria-checked',false);const c=b.querySelector('.fck');if(c){c.getAnimations().forEach(x=>x.cancel());c.style.opacity=0}});apply()},'rgo fclr');clr.disabled=!tfOn();m.append(clr);
menuAt(a,m)
}
