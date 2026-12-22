/* ---------- command palette + search across notes and tasks (Ctrl+K) ---------- */
const plainOf=(()=>{const m=new WeakMap();return n=>{let c=m.get(n);if(!c||c.b!==n.body){const b=String(n.body||'');c={b:n.body,t:(n.rich===false||!/[<&]/.test(b)?b:b.replace(/<\/(div|p|li|h\d)>|<br\s*\/?>/gi,' ').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&')).replace(/\s+/g,' ').trim()};m.set(n,c)}return c.t}})();
const wordsOf=q=>q.toLowerCase().split(/\s+/).filter(Boolean);
const scoreOf=(text,ws)=>{const t=text.toLowerCase();let sc=0;for(const w of ws){const i=t.indexOf(w);if(i<0)return -1;sc+=i===0?3:t[i-1]===' '?2:1}return sc};
const hlFrag=(text,ws)=>{const fr=document.createDocumentFragment();if(!ws.length){fr.append(text);return fr}
const re=new RegExp('('+ws.map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','gi');let i=0,m;
while((m=re.exec(text))){if(m.index>i)fr.append(text.slice(i,m.index));const k=document.createElement('mark');k.textContent=m[0];fr.append(k);i=m.index+m[0].length;if(!m[0].length)re.lastIndex++}
if(i<text.length)fr.append(text.slice(i));return fr};
const dayLabel=d=>{if(!d)return '';if(d===iso(new Date()))return 'Today';const x=new Date(d+'T00:00');return isNaN(x)?d:x.toLocaleDateString(undefined,{month:'short',day:'numeric'})};
function showTask(t){
if(!$('tT').classList.contains('on'))tab(true);
if(simple&&stab==='starred'&&!t.s){const b=$('st').querySelector('.opt[data-v="a"]');if(b)b.click()}
const d=new Date(t.d+'T00:00');if(!isNaN(d)){view=new Date(d.getFullYear(),d.getMonth(),1);sel=t.d}
draw();anim($('cal'),'up');
requestAnimationFrame(()=>requestAnimationFrame(()=>{const r=[...$('list').querySelectorAll('.task')].find(x=>x._k===t);if(!r)return;r.scrollIntoView({block:'center',behavior:still()?'auto':'smooth'});if(!still())r.animate([{boxShadow:'0 0 0 3px rgba(125,159,224,.9)'},{boxShadow:'0 0 0 3px rgba(125,159,224,0)'}],{duration:1400,easing:'ease-out'})}))
}
function showNote(n,ws){
if($('tT').classList.contains('on'))tab(false);
cur=folders.some(x=>x.id===n.f)?n.f:null;starView=false;selItems.clear();nBarOn=false;openNote(n.id);
if(ws&&ws.length&&window.Highlight&&CSS.highlights)setTimeout(()=>{
const ed=$('body').querySelector('.rich');if(!ed)return;
const w=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT);let nd,r=null;
while((nd=w.nextNode())){const i=nd.data.toLowerCase().indexOf(ws[0]);if(i>=0){r=document.createRange();r.setStart(nd,i);r.setEnd(nd,i+ws[0].length);break}}
if(!r)return;
const y=r.getBoundingClientRect().top;if(y<80||y>innerHeight-80)scrollBy({top:y-innerHeight/3,behavior:still()?'auto':'smooth'});
CSS.highlights.set('gnfind',new Highlight(r));setTimeout(()=>CSS.highlights.delete('gnfind'),2600)
},320)
}
const kbd=(...ks)=>{const s=el0('span','kb');ks.forEach(k=>s.append(el('kbd',k)));return s};
const goTasks=()=>{if(!$('tT').classList.contains('on'))tab(true)};
const catCmds=()=>{
if(simple)return [];
const open=then=>{goTasks();setTimeout(()=>{if(!editing)$('edc').click();if(then)setTimeout(then,380)},160)};
return [
{l:'Edit categories',ic:'category',k:'categories rename reorder manage',run:()=>open()},
{l:'Add a category',ic:'category-plus',k:'categories new create',run:()=>open(()=>{const i=$('ed').querySelector('input.add');if(i){i.scrollIntoView({block:'center'});i.focus()}})},
...cats.flatMap(c=>[
{l:'Change color of '+c.name,ic:'palette',col:c.color,k:'category colour',run:()=>open(()=>{picking=c.id;popFresh=c.id;editor()})},
{l:(c.h?'Show ':'Hide ')+c.name,ic:c.h?'eye':'eye-off',col:c.color,k:'category tasks visibility',run:()=>{goTasks();c.h=!c.h;toggleHide(c)}}])]};
const acctCmds=()=>{
const out=[];
if(user){out.push({l:'Sign out',ic:'logout',k:'account log out',run:()=>{settings(false);leave()}});
if(!user.emailVerified)out.push({l:'Verify email',ic:'mail-check',k:'account',run:()=>{settings(false);verifyGate()}});
out.push({l:'Delete account',ic:'user-x',k:'account data remove',run:()=>{settings(false);say('');confirmGate('delete')}})}
else out.push({l:'Sign in',ic:'login',k:'account log in google email sync',run:()=>{settings(false);say('');signInGate()}});
out.push({l:'Reset all data',ic:'refresh-alert',k:'erase clear wipe data',run:()=>{settings(false);say('');confirmGate('reset')}});
if($('inst')&&!$('inst').hidden)out.push({l:'Install glassnote',ic:'download',k:'app add to home screen',run:()=>$('instbtn').click()});
return out};
const cmdList=()=>[
{l:'New task',ic:'plus',k:'add todo create',run:()=>{if(!$('tT').classList.contains('on'))tab(true);setTimeout(()=>{const i=$('list').querySelector('input.add');if(i){i.scrollIntoView({block:'center'});i.focus()}},120)}},
{l:'New note',ic:'file-plus',k:'create document',run:()=>{if($('tT').classList.contains('on'))tab(false);newNote()}},
{l:'New folder',ic:'folder-plus',k:'create',run:()=>{if($('tT').classList.contains('on'))tab(false);const f={id:uid++,name:'New folder',p:cur};folders.push(f);go(f.id)}},
{l:'Go to tasks',ic:'checkbox',k:'to-do todo',run:()=>{if(!$('tT').classList.contains('on'))tab(true)}},
{l:'Go to notes',ic:'notes',k:'files',run:()=>{if($('tT').classList.contains('on'))tab(false)}},
{l:'Go to today',ic:'calendar',k:'calendar date',run:()=>{if(!$('tT').classList.contains('on'))tab(true);const n=new Date();view=new Date(n.getFullYear(),n.getMonth(),1);sel=iso(n);draw();anim($('cal'),'up')}},
{l:dark?'Switch to light theme':'Switch to dark theme',ic:dark?'sun':'moon',k:'theme mode appearance',run:()=>{const b=$('sw').querySelector('.opt[data-v="'+(dark?'light':'dark')+'"]');if(b)b.click()}},
{l:'Use system theme',ic:'device-desktop',k:'theme auto',run:()=>{const b=$('sw').querySelector('.opt[data-v="system"]');if(b)b.click()}},
{l:simple?'Switch to categorized view':'Switch to simple view',ic:'layout-list',k:'tasks mode',run:()=>setMode(!simple)},
{l:'Open settings',ic:'settings',k:'preferences options',run:()=>settings(true)},
{l:'Keyboard shortcuts',ic:'keyboard',k:'keys hotkeys shortcuts help list',run:()=>setTimeout(showKeys,230)},
{l:"What's new",ic:'sparkles',k:'whats new changelog updates version release notes history',run:()=>setTimeout(showChangelog,230)},
{l:'Undo',ic:'arrow-back-up',k:'ctrl z',sc:['Ctrl','Z'],run:()=>histPress(-1)},
{l:'Redo',ic:'arrow-forward-up',k:'ctrl y',sc:['Ctrl','Y'],run:()=>histPress(1)},
{l:autoMove?'Stop automatically moving unfinished tasks':'Automatically move unfinished tasks to the current day',ic:'calendar-repeat',k:'auto move rollover unfinished late overdue setting',run:()=>$('mvsw').click()},
{l:'Move unfinished tasks to another day',ic:'calendar-event',k:'reschedule overdue send',run:()=>{goTasks();setTimeout(()=>{const b=$('mvb');if(b&&!b.disabled)b.click()},220)}},
...(simple?[{l:stab==='starred'?'Show all tasks':'Show only starred tasks',ic:'star',k:'favorites favourites',run:()=>setTab(stab==='starred'?'all':'starred')}]:[]),
...catCmds(),
{l:'Export backup',ic:'download',k:'save download data',run:()=>exportBackup()},
{l:'Import backup',ic:'upload',k:'restore data file',run:()=>$('bkfile').click()},
{l:'Make everything bigger',ic:'zoom-in',k:'size zoom',run:()=>zstep(1)},
{l:'Make everything smaller',ic:'zoom-out',k:'size zoom',run:()=>zstep(-1)},
{l:'Reset size to 100%',ic:'zoom-reset',k:'size zoom',run:()=>setZoom(100)},
...acctCmds()
];
let palOpen=false;
function openPalette(){
if(palOpen||$('gate')||$('gn').querySelector('.cfm'))return;
palOpen=true;
const back=el0('div','gate cfm pal'),bx=el0('div','g'),inp=el('input'),prev=document.activeElement,box=el0('div','pin'),rs=el0('div','rs');
inp.type='text';inp.placeholder='Search notes and tasks, or type a command…';inp.setAttribute('aria-label','Search or run a command');inp.autocomplete='off';inp.spellcheck=false;
box.append(icon('search'),inp);
const hint=el0('div','hint'),hk=(ks,t)=>{const x=el0('span','hk');x.append(kbd(...ks),t);return x};hint.append(hk(['↑','↓'],'Navigate'),hk(['↵'],'Select'),hk(['Esc'],'Close'));
bx.setAttribute('role','dialog');bx.setAttribute('aria-modal','true');bx.setAttribute('aria-label','Search and commands');
bx.append(box,rs,hint);back.append(bx);
let rows=[],act=0;bx.onmouseleave=()=>rows.forEach(r=>r.el.classList.remove('on'));
const setAct=(i,scroll)=>{if(!rows.length)return;act=(i+rows.length)%rows.length;rows.forEach((r,j)=>r.el.classList.toggle('on',j===act));if(scroll)rows[act].el.scrollIntoView({block:'nearest'})};
const addRow=(parent,o)=>{
const b=btn(null,()=>pick(o),'res'),t=el0('span','rt'),a=el0('b'),c=el0('small');
if(o.dot){const d=el0('span','rd');d.style.background=o.dot;b.append(d)}else{const i=icon(o.ic);if(o.col){i.style.setProperty('color',o.col,'important');i.classList.add('tint')}b.append(i)}
a.append(o.title);c.append(o.sub||'');t.append(a);if(o.sub)t.append(c);b.append(t);
if(o.sc)b.append(kbd(...o.sc));else if(o.kind)b.append(el('span',o.kind,'rk'));
b.onmousemove=()=>{const i=rows.findIndex(r=>r.el===b);if(i>=0&&(i!==act||!b.classList.contains('on')))setAct(i)};
rows.push({el:b,o});parent.append(b)};
const head=t=>rs.append(el('div',t,'rh'));
function render(){
const q=inp.value.trim(),ws=wordsOf(q);rows=[];rs.textContent='';
const cm=cmdList().map(c=>({c,s:ws.length?scoreOf(c.l+' '+c.k,ws):0})).filter(x=>x.s>=0);
if(ws.length)cm.sort((a,b)=>b.s-a.s);
const cShow=cm.slice(0,ws.length?5:7).map(x=>x.c);
let nn=[],tt=[],ff=[];
if(ws.length){
nn=notes.map(n=>{const pl=plainOf(n),ti=n.title||'',s1=scoreOf(ti+' '+pl,ws);return s1<0?null:{n,pl,s:s1+(scoreOf(ti,ws)>=0?10:0)}}).filter(Boolean).sort((a,b)=>b.s-a.s||(b.n.m||0)-(a.n.m||0)).slice(0,8);
tt=tasks.map(t=>{const s1=scoreOf(t.t||'',ws);return s1<0?null:{t,s:s1-(t.done?2:0)}}).filter(Boolean).sort((a,b)=>b.s-a.s).slice(0,8);
ff=folders.map(f=>({f,s:scoreOf(f.name||'',ws)})).filter(x=>x.s>=0).sort((a,b)=>b.s-a.s).slice(0,4)
}else nn=[...notes].sort((a,b)=>(b.m||0)-(a.m||0)).slice(0,4).map(n=>({n,pl:plainOf(n)}));
if(cShow.length){head(ws.length?'Commands':'Quick commands');cShow.forEach(c=>addRow(rs,{ic:c.ic,col:c.col,title:hlFrag(c.l,ws),sc:c.sc,run:c.run}))}
if(nn.length){head(ws.length?'Notes':'Recent notes');nn.forEach(({n,pl})=>{let sn='';if(ws.length){const lo=pl.toLowerCase();let i=-1;for(const w of ws){i=lo.indexOf(w);if(i>=0)break}sn=i<0?'':(i>30?'…':'')+pl.slice(Math.max(0,i-30),i+70)+(pl.length>i+70?'…':'')}else sn=pl.slice(0,80);
const fo=folders.find(x=>x.id===n.f);
addRow(rs,{ic:isVoice(n)?'microphone':'file-text',col:n.col,title:hlFrag(n.title||(isVoice(n)?'Voice note':'Untitled'),ws),sub:sn?hlFrag(sn,ws):(fo?fo.name:'My files'),kind:fo?fo.name:isVoice(n)?'Voice note':'Note',run:()=>showNote(n,ws)})})}
if(ff.length){head('Folders');ff.forEach(({f})=>addRow(rs,{ic:'folder',col:f.col,title:hlFrag(f.name||'Untitled',ws),sub:pathOf(f),kind:'Folder',run:()=>{if($('tT').classList.contains('on'))tab(false);go(f.id)}}))}
if(tt.length){head('Tasks');tt.forEach(({t})=>{const c=cats.find(x=>x.id===t.c);addRow(rs,{col:c&&c.color,ic:t.e?'calendar-event':'checkbox',title:hlFrag(t.t||'',ws),sub:[c&&!simple?c.name:'',dayLabel(t.d),t.e?evLabel(t):'',t.done&&!t.e?'done':''].filter(Boolean).join(' · '),kind:t.e?'Event':'Task',run:()=>showTask(t)})})}
if(!rows.length)rs.append(el('div','No matches for “'+q+'”.','none'));
setAct(0)
}
const close=then=>{
if(back.dataset.out)return;back.dataset.out='1';cfmClose=null;palOpen=false;
document.removeEventListener('keydown',key,true);
if(prev&&prev.isConnected&&!then&&prev!==document.body)try{prev.focus({preventScroll:true})}catch(e){}
if(still()){lensOff(bx);back.remove();if(then)setTimeout(then,0);return}
back.classList.add('leaving');back._out=performance.now();back.animate([{opacity:1},{opacity:0}],{duration:300,easing:'cubic-bezier(.45,0,.4,1)',fill:'forwards',pseudoElement:'::before'});
bx.animate([{transform:'none',opacity:1},{transform:'scale(.95) translateY(-6px)',opacity:0}],{duration:180,easing:'ease-in',fill:'forwards'}).onfinish=()=>{lensOff(bx);blurGone(back)};
if(then)setTimeout(then,60)
};
const pick=o=>close(o.run);
const key=e=>{
if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
else if(e.key==='ArrowDown'){e.preventDefault();setAct(act+1,true)}
else if(e.key==='ArrowUp'){e.preventDefault();setAct(act-1,true)}
else if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();if(rows[act])pick(rows[act].o)}
else if(e.key==='Tab'){e.preventDefault();setAct(act+(e.shiftKey?-1:1),true)}
else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();e.stopPropagation();close()}
};
inp.oninput=render;
back.onpointerdown=e=>{if(e.target===back)close()};
document.addEventListener('keydown',key,true);cfmClose=()=>close();
shade(rs);render();$('gn').append(back);lensDialog(bx,310);
if(!still()){back.animate([{opacity:0},{opacity:1}],{duration:220,easing:'ease-out',pseudoElement:'::before'});bx.animate([{transform:'scale(.95) translateY(-8px)',opacity:0},{transform:'none',opacity:1}],{duration:300,easing:'cubic-bezier(.3,1.25,.45,1)'})}
inp.focus({preventScroll:true})
}
document.addEventListener('keydown',e=>{
if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='k'&&!palOpen){if($('gate')||$('gn').querySelector('.cfm'))return;e.preventDefault();e.stopPropagation();openPalette()}
},true);
$('palb').onclick=()=>{settings(false);setTimeout(openPalette,200)};
$('srb').onclick=()=>openPalette();if(typeof MOD==='string'&&MOD!=='Ctrl')$('srb').title='Search and commands ('+MOD+' K)';
