function deleteFolder(f){
const to=parentOf(f);notes.forEach(n=>{if(n.f===f.id)n.f=to});folders.forEach(x=>{if(parentOf(x)===f.id)x.p=to});folders=folders.filter(x=>x!==f);selItems.delete('f'+f.id);open=open.filter(id=>notes.some(n=>n.id===id));if(cur===f.id)cur=to;save()
}
function item(ic,name,sub,date,fn,note,obj){
const w=el('div',null,grid?'card':'row'),b=btn(null,fn,'main');
if(obj&&obj.col){w.classList.add('fc');w.style.setProperty('--fc',obj.col)}
if(grid){const t=el('span',null,'ct');t.append(icon(ic),el('span',name,'nm'));b.append(t,el('small',sub))}else{b.append(icon(ic),el('span',name,'nm'),el('span',date,'meta'))}
w.append(b);if(grid){fxOn(w);/* a click anywhere on a tile opens it, except on its own buttons */w.addEventListener('click',e=>{if(e.target.closest('button,.acts2,a,input'))return;b.click()})}
if(obj&&obj.s)w.classList.add('st');
if(obj){
const ac=el('span',null,'acts2');
const pb=ibtn('palette','Icon color',()=>colorMenu(pb,obj,()=>{if(obj.col){w.classList.add('fc');w.style.setProperty('--fc',obj.col)}else{w.classList.remove('fc');w.style.removeProperty('--fc')}}),'ghost act');
const sb=ibtn('star',obj.s?'Remove star':'Star',()=>{
obj.s=!obj.s;sb.classList.toggle('on',obj.s);w.classList.toggle('st',obj.s);const ic=sb.firstChild;ic.setAttribute('fill',obj.s?'currentColor':'none');sb.title=obj.s?'Remove star':'Star';sb.setAttribute('aria-label',sb.title);
if(!still())popStar(ic);
save();if(starView&&!obj.s)setTimeout(()=>flip2(files),300)},'ghost act star nstar'+(obj.s?' on':''));
sb.firstChild.replaceWith(starSvg(!!obj.s));
ac.append(pb);
if(note)ac.append(ibtn('trash','Delete note',()=>ask('Delete "'+(note.title||'Untitled')+'"?','This note will be deleted. You can still undo it right afterwards.','Delete',()=>fadeOut(w,()=>remove(note))),'act'));
else ac.append(ibtn('trash','Delete folder (its notes and folders move up one level)',()=>ask('Delete "'+(obj.name||'Untitled')+'"?','The notes and folders inside it move up one level.','Delete',()=>fadeOut(w,()=>{const M=cardLooks();deleteFolder(obj);flip2(files);if(!still())cardsIn(M)})),'act'));
if(grid)w.append(ac,sb);else{ac.append(sb);w.append(ac)}}
return w
}
const parentOf=f=>f.p==null?null:f.p;
const kids=id=>folders.filter(f=>parentOf(f)===id);
const pathOf=f=>{const out=[];for(let x=f,n=0;x&&n<40;n++){out.unshift(x.name||'Untitled');x=folders.find(o=>o.id===parentOf(x))}return out.join(' / ')};
function items(){
const folder=folders.find(f=>f.id===cur),G=el('div',null,grid?'tiles':null);
const flat=kindView!=='all';
(flat?[]:starView?folders.filter(f=>f.s):kids(cur)).forEach(f=>{const nn=notes.filter(n=>n.f===f.id).length,nf=kids(f.id).length,t=nf?nf+nn:nn,s=t+(nf?(t===1?' item':' items'):(t===1?' note':' notes'));const w=item('folder',f.name||'Untitled',s,s,()=>go(f.id),null,f);w._it={t:'f',id:f.id};w.classList.add('isf');if(selItems.has('f'+f.id))w.classList.add('picked');G.append(w)});
notes.filter(n=>flat?(kindView==='v')===isVoice(n)&&(!starView||n.s):starView?n.s:n.f===cur).forEach(n=>{const w=item(isVoice(n)?'microphone':'file-text',n.title||(isVoice(n)?'Voice note':'Untitled'),noteSub(n),day(n.m),()=>openNote(n.id),n,n);if(isVoice(n))w.classList.add('vtile');w._it={t:'n',id:n.id};if(selItems.has('n'+n.id))w.classList.add('picked');G.append(w)});
if(!G.children.length){const m=el('div',kindView==='v'?(starView?'No starred voice notes.':'No voice notes yet. Use the microphone to record one.'):kindView==='n'?(starView?'No starred notes.':'No written notes yet.'):starView?'Nothing starred yet. Use the star on any note or folder.':'This folder is empty. Add a note to start.',null,'font-size:13px;color:var(--soft);grid-column:1/-1;width:100%');m.className='nothing';G.append(m);if(!still())m.animate([{opacity:0,transform:'translateY(-4px)'},{opacity:1,transform:'none'}],{duration:260,delay:60,easing:'cubic-bezier(.25,.8,.35,1)',fill:'backwards'})}
return G
}
/* the line under a note's name in My files */
const noteSub=n=>{const p=preview(n);if(!isVoice(n))return p||'Empty note';const d=n.a&&n.a.d?vnTime(n.a.d):'Not recorded yet';return p?d+' \u00b7 '+p:d};
let kindView='all';try{const k=localStorage.getItem('glassnote-kind');if(k==='n'||k==='v')kindView=k}catch(_){}
/* the one transition for everything that changes which notes are on screen (note type, starred, tiles/list, folders, back to My files):
   what's there blurs and fades out, then what's next blurs and fades in, tile by tile.
   The state changes right away and redraw() reads it, so a second press while the old notes are leaving just lands on the newest choice.
   whole: the toolbar is redrawn too, so its folder name and back button come and go with the tiles */
const SWAP_MAX=14,TILES='.card,.row,.nothing';
let swapping=null;
function swapNotes(redraw,whole){
const B=$('body');
if(still()){redraw();return}
if(swapping){if(whole||!swapping.whole){swapping.redraw=redraw;swapping.whole=whole}return}
const seen=q=>[...q].map(x=>[x,x.getBoundingClientRect()]).filter(([,r])=>r.height&&r.bottom>-40&&r.top<innerHeight+40).map(([x])=>x);
const bar=()=>B.querySelector('.nbar'),extras=b=>b?[...b.querySelectorAll('[data-drop],input')]:[],stay=b=>b?[b.querySelector('.cplus'),b.querySelector('.kseg')]:[];
const b0=bar(),old=seen(b0?B.querySelectorAll(TILES):B.children);
/* read everything first: a press while tiles are still arriving picks them up from where they are */
const from=old.map(x=>{const c=getComputedStyle(x);return{opacity:c.opacity,transform:c.transform,filter:c.filter==='none'?'blur(0px)':c.filter}});
old.forEach((x,i)=>{x.style.pointerEvents='none';x.animate([from[i],{opacity:0,transform:'scale(.96) translateY(-6px)',filter:'blur(6px)'}],{duration:150,delay:Math.min(i,SWAP_MAX-1)*14,easing:'ease-in',fill:'both'})});
if(whole)extras(b0).forEach(c=>c.animate([{opacity:1,transform:'none',filter:'blur(0px)'},{opacity:0,transform:'translateX(-8px) scale(.96)',filter:'blur(6px)'}],{duration:150,easing:'ease-in',fill:'forwards'}));
const me=swapping={redraw,whole,timer:setTimeout(()=>{
swapping=null;
const b1=bar(),was=stay(b1).map(c=>c&&c.getBoundingClientRect().left);
bodySwap(me.redraw);
const nb=bar();
if(nb&&nb!==b1){
if(b1){extras(nb).forEach(c=>c.animate([{opacity:0,transform:'translateX(-10px) scale(.96)',filter:'blur(6px)'},{opacity:1,transform:'none',filter:'blur(0px)'}],{duration:340,easing:spring}));
stay(nb).map((c,i)=>c&&was[i]!=null?[c,was[i]-c.getBoundingClientRect().left]:[c,0]).forEach(([c,d])=>{if(Math.abs(d)>1)c.animate([{transform:'translateX('+d+'px)'},{transform:'none'}],{duration:340,easing:spring})})}
else nb.animate([{opacity:0,filter:'blur(6px)'},{opacity:1,filter:'blur(0px)'}],{duration:380,easing:'ease-out'})}
const nw=seen(B.querySelectorAll(TILES)),to=nw.map(x=>getComputedStyle(x).opacity);
nw.forEach((x,i)=>x.animate([{opacity:0,transform:'translateY(14px) scale(.96)',filter:'blur(6px)'},{opacity:x.matches('.nothing')?1:to[i],transform:'none',filter:'blur(0px)'}],{duration:380,delay:Math.min(i,SWAP_MAX-1)*38,easing:spring,fill:'backwards'}))
},old.length?150+Math.min(old.length,SWAP_MAX)*14:0)}
}
/* the tab strip answers at once; the notes under it take the shared transition */
function showFiles(){tabStrip();swapNotes(notesBody,true)}
let tabNames={};
function files(){tabStrip();notesBody()}
function tabStrip(){
const T=$('tabs'),firstT=new Map();[...T.children].forEach(x=>{if(x.dataset.k&&x.offsetWidth)firstT.set(x.dataset.k,x.getBoundingClientRect().left)});T.textContent='';
const labels=tabNames={};
const home=el('div',null,'tab'+(active===null?' on':'')),h=btn(null,()=>go(null));h.dataset.drop='';h.append(icon('home'),' My files');home.append(h);home.dataset.k='home';T.append(home);
open.forEach(id=>{
const n=notes.find(x=>x.id===id),w=el('div',null,'tab'+(active===id?' on':''));w.dataset.k=String(id);
const t=btn(null,()=>openNote(id)),name=el('span',n.title||(isVoice(n)?'Voice note':'Untitled'));t.append(icon(isVoice(n)?'microphone':'file-text'),' ',name);labels[id]=name;
const x=btn('×',()=>fadeOut(w,()=>{const was=active===id;open=open.filter(o=>o!==id);if(was)active=null;if(was)showFiles();else files()}),'x');x.setAttribute('aria-label','Close tab');
w.append(t,x);T.append(w)});
/* My files always takes you to the top level; the tab strip's + always opens a new note */
{const pb=ibtn('plus','New note',newNote,'ghost');pb.dataset.k='plus';T.append(pb)}
pill();requestAnimationFrame(()=>ensureTab(true));
/* tabs that change place glide on the pill's own spring, so a name and the pill under it move as one */
if(!still()){const ease=getComputedStyle(T).getPropertyValue('--slide');[...T.children].forEach(x=>{const f=firstT.get(x.dataset.k);if(f===undefined)return;const d=f-x.getBoundingClientRect().left;if(Math.abs(d)>1)x.animate([{transform:'translateX('+d+'px)'},{transform:'none'}],{duration:420,easing:ease})})}
}
function notesBody(){
/* drawing the notes for any other reason replaces a switch that was still under way */
if(swapping){clearTimeout(swapping.timer);swapping=null}
const B=$('body');B.textContent='';
if(active===null){
const bar=el('div',null,'nbar','display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:12px');
const folder=starView?null:folders.find(f=>f.id===cur);
if(folder){
const name=el('input',null,null,'height:30px;padding:0 12px;width:140px');name.type='text';name.value=folder.name;name.setAttribute('aria-label','Folder name');name.oninput=()=>folder.name=name.value;
const up=folders.find(f=>f.id===parentOf(folder));
const bk=btn('‹ '+(up?(up.name||'Untitled'):'All files'),()=>go(up?up.id:null));bk.dataset.drop=up?String(up.id):'';
bar.append(bk,name)
}
/* one + that opens into folder, note and voice note (the add-a-task bubble's spring) */
const cg=el('span',null,'bgrp cplus');cg.setAttribute('role','group');cg.setAttribute('aria-label','Create');
{const cx=el('span',null,'cx'),pl=ibtn('plus','Create',()=>{if(!COARSE.matches&&!cg.classList.contains('open'))return;cset(!cg.classList.contains('open'))},'ghost cpb');
const nf=ibtn('folder-plus','New folder',()=>{const f={id:uid++,name:'New folder',p:cur};folders.push(f);go(f.id)},'ghost'),nn=ibtn('file-plus','New note',newNote,'ghost'),nv=ibtn('microphone-plus','New voice note',newVoice,'ghost');
cx.append(nf,nn,nv);cg.append(pl,cx);
let out=null;const cset=o=>{cg.classList.toggle('open',o);cx.style.width=o?Math.round(cx.lastElementChild.getBoundingClientRect().right-cx.firstElementChild.getBoundingClientRect().left)+'px':'';pl.setAttribute('aria-expanded',String(o));cx.querySelectorAll('button').forEach(b=>b.tabIndex=o?0:-1);if(out){document.removeEventListener('pointerdown',out);out=null}if(o&&COARSE.matches){out=e=>{if(!cg.contains(e.target))cset(false)};document.addEventListener('pointerdown',out)}};
pl.setAttribute('aria-expanded','false');cx.querySelectorAll('button').forEach(b=>b.tabIndex=-1);
cx.style.setProperty('--n','3');
if(!COARSE.matches){cg.onmouseenter=()=>cset(true);cg.onmouseleave=()=>{if(!cg.contains(document.activeElement)||!document.activeElement.matches(':focus-visible'))cset(false)}}
cg.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))cset(true)});cg.addEventListener('focusout',e=>{if(!cg.contains(e.relatedTarget)&&!cg.matches(':hover'))cset(false)})}
bar.append(cg);

let G=items();
const swapTiles=()=>{const next=items();G.replaceWith(next);G=next};
const setView=g=>{if(grid===g)return;grid=g;vset(true);swapNotes(swapTiles)};
/* one button flips between tiles and list; the icon shown is the view a press switches to, and the two turn into each other */
const vb=ibtn('layout-grid','',()=>setView(!grid),'ghost vbtn');vb.firstChild.remove();
const vg=icon('layout-grid'),vl=icon('list');vg.className+=' vi';vl.className+=' vi';vb.append(vg,vl);
const vset=an=>{const t=grid?'Switch to list view':'Switch to tile view';vb.title=t;vb.setAttribute('aria-label',t);
const show=grid?vl:vg,hide=grid?vg:vl;
if(!an||still()){show.style.cssText='opacity:1;transform:none';hide.style.cssText='opacity:0;transform:scale(.4) rotate('+(grid?-90:90)+'deg)';return}
show.getAnimations().forEach(x=>x.cancel());hide.getAnimations().forEach(x=>x.cancel());
/* each way turns the opposite way, so list-to-tile is the tile-to-list motion played in reverse */
const d=grid?1:-1,o={duration:380,easing:'cubic-bezier(.3,1.15,.5,1)',fill:'forwards'};
hide.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.4) rotate('+(-90*d)+'deg)'}],{...o,duration:220,easing:'ease-in'});
show.animate([{opacity:0,transform:'scale(.4) rotate('+(90*d)+'deg)'},{opacity:1,transform:'none'}],{...o,delay:60})};
vset(false);
/* toggling the star filter only swaps the tiles; the top bar stays put (unless a folder's own bar row must appear or go) */
const setStar=()=>{
starView=!starView;sv.classList.toggle('on',starView);sv.firstChild.replaceWith(starSvg(starView));
if(folders.some(f=>f.id===cur))swapNotes(notesBody,true);else swapNotes(swapTiles)
};
const sv=ibtn('star','Show only starred',()=>setStar(),'ghost star'+(starView?' on':''));sv.firstChild.replaceWith(starSvg(starView));
/* which kind of note to show: everything, written notes only, or voice notes only (the last two list every folder at once) */
/* only the tiles are swapped, so the sliding pill is never rebuilt (unless a selection has to be cleared) */
const kindPick=k=>{
kindView=k;try{k==='all'?localStorage.removeItem('glassnote-kind'):localStorage.setItem('glassnote-kind',k)}catch(_){}
if(selItems.size||nBarOn){selItems.clear();nBarOn=false;swapNotes(notesBody,true)}else swapNotes(swapTiles)
};
const ks=el('div',null,'seg kseg');ks.setAttribute('role','radiogroup');ks.setAttribute('aria-label','Show');ks.dataset.v={all:'a',n:'b',v:'c'}[kindView];ks.append(el('span',null,'kn'));
[['all','a','files','All notes and folders'],['n','b','file-text','Written notes'],['v','c','microphone','Voice notes']].forEach(([k,v,ic,lab])=>{const o=btn(null,()=>{if(kindView===k)return;haptic('toggle');ks.dataset.v=v;ks.querySelectorAll('.opt').forEach(x=>x.setAttribute('aria-checked',String(x===o)));kindPick(k)},'opt');o.setAttribute('role','radio');o.dataset.v=v;o.setAttribute('aria-checked',String(kindView===k));o.title=lab;o.setAttribute('aria-label',lab);o.append(icon(ic));if(PAGE.matches)o.append(' '+{all:'All',n:'Notes',v:'Voice'}[k]);ks.append(o)});
/* phones: the switch gets its own full-width row under the buttons, with words */
if(PAGE.matches){ks.classList.add('kfull');bar.append(el('span',null,null,'flex:1'),sv,vb,ks)}else{const L=el('span',null,'nside');while(bar.firstChild)L.append(bar.firstChild);const Rr=el('span',null,'nside nr');Rr.append(sv,vb);bar.append(L,ks,Rr)}
nsb=buildNSel();if(nBarOn)bar.classList.add('hid');/* a redraw while things are selected keeps the toolbar tucked away */B.append(bar,nsb,G);
return}
const n=notes.find(x=>x.id===active);
const voice=isVoice(n);
const title=el('input',null,null,'flex:1;min-width:0;width:100%;height:38px;padding:0 16px;font-size:16px');title.type='text';title.value=n.title;title.placeholder=voice?'Untitled voice note':'Untitled note';title.setAttribute('aria-label','Note title');
title.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();text.focus()}};
title.oninput=()=>{n.title=title.value;n.m=Date.now();const nm=tabNames[n.id];if(nm)nm.textContent=n.title||(voice?'Voice note':'Untitled');pill()};
const [tools,text]=editorFor(n);
const tw=el('div',null,'tw');tw.append(tools);
const th=el('div',null,'ntitle'),hide=ibtn('chevron-up','Hide or show formatting',()=>fmt(!fmtHide,true),'ghost fmtbtn');th.append(title,hide);
/* phones: picture and voice note sit beside the title, so they're one tap away even with formatting folded */
if(voice&&tools._media){tools._media[1].remove();tools._media.pop()}
if(PAGE.matches&&tools._media){const sp=tools._media[0].previousSibling;if(sp&&sp.classList.contains('sep'))sp.remove();tools._media.forEach(b=>{b.classList.add('nmedia');th.insertBefore(b,hide)})}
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
{const box=el0('div','richbox');box.append(text);if(voice){text.classList.add('vtext');B.append(th,voiceCard(n,()=>{save();prevMemo.delete(n)}),tw,box)}else B.append(th,tw,box)}if(text._grow)text._grow()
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
function tab(t){$('vT').style.display=t?'flex':'none';$('vN').style.display=t?'none':'block';$('tT').classList.toggle('on',t);$('tN').classList.toggle('on',!t);panelsIn([...$(t?'vT':'vN').children]);if(!t)pill()}
/* panels that show up surface out of a soft blur, like the logo's opening, only quicker */
/* a glass panel leaves the blur to what's inside it: blurring the glass itself makes the browser redraw the whole panel on every frame */
function panelsIn(cs,step){step=step||52;if(still())return;cs.forEach((c,i)=>{
const o={duration:437,delay:70+i*step,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'},glass=c.classList.contains('g'),inner=glass?[...c.children].filter(k=>k.offsetWidth&&!k.matches('.wash,.glow')):[];
[c,...inner].forEach(e=>e.getAnimations().forEach(a=>{if(a._pin)a.cancel()}));
const from={opacity:0,transform:'translateY(8px) scale(.985)'},to={opacity:getComputedStyle(c).opacity,transform:'none'};
if(!glass){from.filter='blur(6px)';to.filter='blur(0px)'}
c.animate([from,to],o)._pin=1;
inner.forEach(k=>{k.animate([{filter:'blur(6px)'},{filter:'blur(0px)'}],o)._pin=1})})}
$('tT').onclick=()=>{if(!$('tT').classList.contains('on'))haptic('thwip');tab(true)};$('tN').onclick=()=>{if(!$('tN').classList.contains('on'))haptic('thwip');tab(false)};
