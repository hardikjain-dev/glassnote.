function deleteFolder(f){
const to=parentOf(f);notes.forEach(n=>{if(n.f===f.id)n.f=to});folders.forEach(x=>{if(parentOf(x)===f.id)x.p=to});folders=folders.filter(x=>x!==f);selItems.delete('f'+f.id);open=open.filter(id=>notes.some(n=>n.id===id));if(cur===f.id)cur=to;save()
}
function item(ic,name,sub,date,fn,note,obj){
const w=el('div',null,grid?'card':'row'),b=btn(null,fn,'main');
if(obj&&obj.col){w.classList.add('fc');w.style.setProperty('--fc',obj.col)}
if(grid){const t=el('span',null,'ct');t.append(icon(ic),el('span',name,'nm'));b.append(t,el('small',sub))}else{b.append(icon(ic),el('span',name,'nm'),el('span',date,'meta'))}
w.append(b);
if(obj&&obj.s)w.classList.add('st');
if(obj){
const ac=el('span',null,'acts2');
const pb=ibtn('palette','Icon color',()=>colorMenu(pb,obj,()=>{if(obj.col){w.classList.add('fc');w.style.setProperty('--fc',obj.col)}else{w.classList.remove('fc');w.style.removeProperty('--fc')}}),'ghost act');
const sb=ibtn('star',obj.s?'Remove star':'Star',()=>{
obj.s=!obj.s;sb.classList.toggle('on',obj.s);w.classList.toggle('st',obj.s);const ic=sb.firstChild;ic.setAttribute('fill',obj.s?'currentColor':'none');sb.title=obj.s?'Remove star':'Star';sb.setAttribute('aria-label',sb.title);
if(!still())ic.animate([{transform:'scale(.55) rotate(-30deg)'},{transform:'scale(1.3) rotate(10deg)',offset:.55},{transform:'none'}],{duration:360,easing:'ease-out'});
save();if(starView&&!obj.s)setTimeout(()=>flip2(files),300)},'ghost act star nstar'+(obj.s?' on':''));
sb.firstChild.replaceWith(starSvg(!!obj.s));
ac.append(pb,sb);
if(note)ac.append(ibtn('trash','Delete note',()=>ask('Delete "'+(note.title||'Untitled')+'"?','This note will be deleted. You can still undo it right afterwards.','Delete',()=>fadeOut(w,()=>remove(note))),'act'));
else ac.append(ibtn('trash','Delete folder (its notes and folders move up one level)',()=>ask('Delete "'+(obj.name||'Untitled')+'"?','The notes and folders inside it move up one level.','Delete',()=>fadeOut(w,()=>{deleteFolder(obj);flip2(files)})),'act'));
w.append(ac)}
return w
}
const parentOf=f=>f.p==null?null:f.p;
const kids=id=>folders.filter(f=>parentOf(f)===id);
const pathOf=f=>{const out=[];for(let x=f,n=0;x&&n<40;n++){out.unshift(x.name||'Untitled');x=folders.find(o=>o.id===parentOf(x))}return out.join(' / ')};
function items(){
const folder=folders.find(f=>f.id===cur),G=el('div',null,grid?'tiles':null);
(starView?folders.filter(f=>f.s):kids(cur)).forEach(f=>{const nn=notes.filter(n=>n.f===f.id).length,nf=kids(f.id).length,t=nf?nf+nn:nn,s=t+(nf?(t===1?' item':' items'):(t===1?' note':' notes'));const w=item('folder',f.name||'Untitled',s,s,()=>go(f.id),null,f);w._it={t:'f',id:f.id};if(selItems.has('f'+f.id))w.classList.add('picked');G.append(w)});
notes.filter(n=>starView?n.s:n.f===cur).forEach(n=>{const w=item('file-text',n.title||'Untitled',preview(n)||'Empty note',day(n.m),()=>openNote(n.id),n,n);w._it={t:'n',id:n.id};if(selItems.has('n'+n.id))w.classList.add('picked');G.append(w)});
if(!G.children.length){const m=el('div',starView?'Nothing starred yet. Use the star on any note or folder.':'This folder is empty. Add a note to start.',null,'font-size:13px;color:var(--soft);grid-column:1/-1;width:100%');G.append(m);if(!still())m.animate([{opacity:0,transform:'translateY(-4px)'},{opacity:1,transform:'none'}],{duration:260,delay:60,easing:'cubic-bezier(.25,.8,.35,1)',fill:'backwards'})}
return G
}
function files(){
const T=$('tabs'),B=$('body'),firstT=new Map();[...T.children].forEach(x=>{if(x.dataset.k&&x.offsetWidth)firstT.set(x.dataset.k,x.getBoundingClientRect().left)});T.textContent='';B.textContent='';
const labels={};
const home=el('div',null,'tab'+(active===null?' on':'')),h=btn(null,()=>go(cur));h.dataset.drop='';h.append(icon('home'),' My files');home.append(h);home.dataset.k='home';T.append(home);
open.forEach(id=>{
const n=notes.find(x=>x.id===id),w=el('div',null,'tab'+(active===id?' on':''));w.dataset.k=String(id);
const t=btn(null,()=>openNote(id)),name=el('span',n.title||'Untitled');t.append(icon('file-text'),' ',name);labels[id]=name;
const x=btn('×',()=>fadeOut(w,()=>{const was=active===id;open=open.filter(o=>o!==id);if(was)active=null;if(was){bodySwap(files);anim($('body'),'up')}else files()}),'x');x.setAttribute('aria-label','Close tab');
w.append(t,x);T.append(w)});
/* the tab strip's + shows only while a note is open; My files has its own labeled New note button */
if(active!==null){const pb=ibtn('plus','New note',newNote,'ghost');pb.dataset.k='plus';T.append(pb)}
pill();requestAnimationFrame(()=>ensureTab(true));
if(!still())[...T.children].forEach(x=>{const f=firstT.get(x.dataset.k);if(f===undefined)return;const d=f-x.getBoundingClientRect().left;if(Math.abs(d)>1)x.animate([{transform:'translateX('+d+'px)'},{transform:'none'}],{duration:320,easing:spring})});
if(active===null){
const bar=el('div',null,'nbar','display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:12px');
const folder=starView?null:folders.find(f=>f.id===cur);
if(folder){
const name=el('input',null,null,'height:30px;padding:0 12px;width:140px');name.type='text';name.value=folder.name;name.setAttribute('aria-label','Folder name');name.oninput=()=>folder.name=name.value;
const up=folders.find(f=>f.id===parentOf(folder));
const bk=btn('‹ '+(up?(up.name||'Untitled'):'All files'),()=>go(up?up.id:null));bk.dataset.drop=up?String(up.id):'';
const fs=ibtn('star',folder.s?'Remove star':'Star folder',()=>{folder.s=!folder.s;fs.classList.toggle('on',folder.s);fs.firstChild.replaceWith(starSvg(!!folder.s));fs.title=folder.s?'Remove star':'Star folder';if(!still())fs.firstChild.animate([{transform:'scale(.55) rotate(-30deg)'},{transform:'scale(1.3) rotate(10deg)',offset:.55},{transform:'none'}],{duration:360,easing:'ease-out'});save()},'ghost star nstar'+(folder.s?' on':''));
fs.firstChild.replaceWith(starSvg(!!folder.s));
const pal=ibtn('palette','Icon color',()=>colorMenu(pal,folder,()=>{pal.style.color=folder.col||''}),'ghost');if(folder.col)pal.style.color=folder.col;
const dl=ibtn('trash','Delete folder (its notes and folders move up one level)',()=>ask('Delete "'+(folder.name||'Untitled')+'"?','The notes and folders inside it move up one level.','Delete',()=>{const to=parentOf(folder);deleteFolder(folder);go(to)}));
const fa=el('span',null,'bgrp');fa.setAttribute('role','group');fa.setAttribute('aria-label','This folder');fa.append(fs,pal,dl);
bar.append(bk,name,fa)
}
const cg=el('span',null,'bgrp');cg.setAttribute('role','group');cg.setAttribute('aria-label','Create');
{const nn=btn(' New note',newNote,'ghost'),nf=btn(' New folder',()=>{const f={id:uid++,name:'New folder',p:cur};folders.push(f);go(f.id)},'ghost');nn.prepend(icon('file-plus'));nf.prepend(icon('folder-plus'));nn.classList.add('lbl');nf.classList.add('lbl');cg.append(nn,nf)}
bar.append(cg);
let G=items();
const setView=g=>{
if(grid===g||swapBusy)return;grid=g;gb.classList.toggle('on',g);lb.classList.toggle('on',!g);
if(still()){const next=items();G.replaceWith(next);G=next;return}
const old=[...G.querySelectorAll('.card,.row')],h0=B.offsetHeight,G0=G;swapBusy=true;
old.slice(0,14).forEach((x,i)=>x.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.96) translateY(-6px)'}],{duration:150,delay:i*14,easing:'ease-in',fill:'forwards'}));
setTimeout(()=>{
swapBusy=false;if(!G0.isConnected||G!==G0)return;
const next=items();G.replaceWith(next);G=next;
const h1=B.offsetHeight;if(h0&&h1&&Math.abs(h0-h1)>1){const a=slide(B,h0,h1,300);if(a)a.onfinish=()=>B.style.overflow=''}
[...G.querySelectorAll('.card,.row')].slice(0,14).forEach((x,i)=>x.animate([{opacity:0,transform:'translateY(14px) scale(.96)'},{opacity:1,transform:'none'}],{duration:380,delay:i*38,easing:spring,fill:'backwards'}))
},150+Math.min(old.length,14)*14)
};
const gb=ibtn('layout-grid','Grid view',()=>setView(true),grid?'ghost on':'ghost'),lb=ibtn('list','List view',()=>setView(false),grid?'ghost':'ghost on');
const sv=ibtn('star','Show only starred',()=>starSwap(),'ghost star'+(starView?' on':''));sv.firstChild.replaceWith(starSvg(starView));
bar.append(el('span',null,null,'flex:1'),sv,gb,lb);
nsb=buildNSel();B.append(bar,nsb,G);
return}
const n=notes.find(x=>x.id===active);
const title=el('input',null,null,'flex:1;min-width:0;width:100%;height:38px;padding:0 16px;font-size:16px');title.type='text';title.value=n.title;title.placeholder='Untitled note';title.setAttribute('aria-label','Note title');
title.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();text.focus()}};
title.oninput=()=>{n.title=title.value;n.m=Date.now();labels[n.id].textContent=n.title||'Untitled';pill()};
const [tools,text]=editorFor(n);
const bar=el('div',null,'nbar');
const pick=el('select');pick.setAttribute('aria-label','Move to folder');
[{id:'',name:'All files'},...folders.map(f=>({id:f.id,name:pathOf(f)})).sort((a,b)=>a.name.localeCompare(b.name))].forEach(f=>{const o=el('option',f.name||'Untitled');o.value=f.id;pick.append(o)});
pick.value=n.f===null?'':n.f;pick.onchange=()=>{n.f=pick.value?Number(pick.value):null;cur=n.f};
const npal=ibtn('palette','Icon color',()=>colorMenu(npal,n,()=>{npal.style.color=n.col||''}),'ghost');if(n.col)npal.style.color=n.col;
bar.append(el('span','Folder:'),pick,npal,ibtn('trash','Delete note',()=>ask('Delete "'+(n.title||'Untitled')+'"?','This note will be deleted. You can still undo it right afterwards.','Delete',()=>fadeOut($('body'),()=>remove(n)))));
const tw=el('div',null,'tw');tw.append(tools);
const th=el('div',null,'ntitle'),hide=ibtn('chevron-up','Hide or show formatting',()=>fmt(!fmtHide,true),'ghost fmtbtn');th.append(title,hide);
/* the formatting row folds away; the choice is remembered for every note */
const fmt=(v,go)=>{
fmtHide=v;try{localStorage.setItem('glassnote-fmt',v?'1':'0')}catch(_){}
hide.classList.toggle('off',v);hide.setAttribute('aria-expanded',String(!v));
tw.getAnimations().forEach(a=>a.cancel());
const done=()=>{tw.style.overflow='';tw.style.display=v?'none':''};
if(!go||still()){done();return}
if(!v)tw.style.display='';
const h=tw.offsetHeight;tw.style.overflow='hidden';
const a=tw.animate([{height:(v?h:0)+'px',opacity:v?1:0},{height:(v?0:h)+'px',opacity:v?0:1}],{duration:240,easing:'cubic-bezier(.25,.8,.35,1)',fill:'forwards'});
a.onfinish=()=>{done();a.cancel()}
};
fmt(fmtHide,false);
B.append(th,tw,text,bar);if(text._grow)text._grow()
}

/* drag an open tab sideways to reorder it ("My files" always stays first) */
(()=>{
const T=$('tabs');
T.addEventListener('pointerdown',e=>{
if(sorting||e.button!==0||!e.isPrimary)return;
const w=e.target.closest('.tab');if(!w||!w.dataset.k||w.dataset.k==='home'||e.target.closest('button.x'))return;
const touch=e.pointerType!=='mouse',isAct=w.classList.contains('on');
const S=$('strip'),s={x0:e.clientX,x:e.clientX,left:w.offsetLeft,sl:S.scrollLeft,on:false,wait:touch,timer:0,raf:0,end:0};
const kids=()=>[...T.children].filter(c=>c.classList.contains('tab')&&c.dataset.k!=='home');
const begin=()=>{
s.on=true;s.wait=false;clearTimeout(s.timer);sorting=true;swallow=true;
w.style.transition='none';w.style.zIndex='30';w.style.scale='1.06';w.style.willChange='transform';
$('pill').style.transition='none';if(!isAct)w.classList.add('lifting');s.raf=requestAnimationFrame(loop);
const sel=getSelection();if(sel)sel.removeAllRanges();
try{document.documentElement.setPointerCapture(e.pointerId)}catch(_){}
haptic('lift')
};
const place=()=>{
const want=s.left+(s.x-s.x0)+(S.scrollLeft-s.sl),mid=want+w.offsetWidth/2;
const before=kids().filter(c=>c!==w).find(c=>c.offsetLeft+c.offsetWidth/2>mid),target=before||T.querySelector('[data-k=plus]');
if(target!==w.nextElementSibling){
const all=[...T.children].filter(c=>c!==w),first=all.map(c=>c.getBoundingClientRect().left);
all.forEach(c=>c.getAnimations().forEach(a=>a.cancel()));
T.insertBefore(w,target);
if(!still())all.forEach((c,i)=>{const d=first[i]-c.getBoundingClientRect().left;if(Math.abs(d)>.5)c.animate([{transform:'translateX('+d+'px)'},{transform:'none'}],{duration:320,easing:spring})})
}
w.style.transform='translateX('+(want-w.offsetLeft).toFixed(1)+'px)'
};
/* every frame: the glass bubble follows the selected tab wherever it really is, and the strip scrolls when you pull a tab to its edge */
const loop=()=>{
if(s.on&&!s.done){
const r=S.getBoundingClientRect(),z=44;
const v=s.x<r.left+z?-(r.left+z-s.x)/z:s.x>r.right-z?(s.x-(r.right-z))/z:0;
if(v){const before=S.scrollLeft;S.scrollLeft+=v*14;if(S.scrollLeft!==before)place()}
}
const a=T.querySelector('.tab.on');
if(a){const m=new DOMMatrix(getComputedStyle(a).transform);pillAt(a.offsetLeft+m.m41,a.offsetWidth)}
if(!s.done||performance.now()<s.end)s.raf=requestAnimationFrame(loop);else{$('pill').style.transition='';pill()}
};
const move=ev=>{
if(ev.pointerId!==e.pointerId)return;
s.x=ev.clientX;
if(!s.on){const d=Math.abs(s.x-s.x0);if(s.wait){if(d>8)stop();return}if(d<6)return;begin()}
place()
};
const block=ev=>{if(s.on||s.wait)ev.preventDefault()};
const stop=()=>{document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',up);document.removeEventListener('touchmove',block);clearTimeout(s.timer);try{document.documentElement.releasePointerCapture(e.pointerId)}catch(_){}};
function up(ev){
if(ev.pointerId!==e.pointerId)return;
stop();if(!s.on)return;
s.done=true;s.end=performance.now()+380;
setTimeout(()=>{swallow=false},80);
const tf=w.style.transform;
open=kids().map(c=>Number(c.dataset.k));
['transition','zIndex','scale','willChange','transform'].forEach(k=>w.style[k]='');w.classList.remove('lifting');
if(!still())w.animate([{transform:tf||'none',scale:'1.06'},{transform:'none',scale:'1'}],{duration:320,easing:spring});
sorting=false
}
document.addEventListener('pointermove',move);document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);
if(touch){document.addEventListener('touchmove',block,{passive:false});s.timer=setTimeout(()=>{s.wait=false;begin()},280)}
})
})();
function tab(t){$('vT').style.display=t?'flex':'none';$('vN').style.display=t?'none':'block';$('tT').classList.toggle('on',t);$('tN').classList.toggle('on',!t);[...$(t?'vT':'vN').children].forEach(c=>anim(c,'up'));if(!t)pill()}
$('tT').onclick=()=>{if(!$('tT').classList.contains('on'))haptic('thwip');tab(true)};$('tN').onclick=()=>{if(!$('tN').classList.contains('on'))haptic('thwip');tab(false)};
