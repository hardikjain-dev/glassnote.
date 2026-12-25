let folders=[{id:1,name:'School'},{id:2,name:'Work'},{id:4,name:'Personal'}];
let notes=[{id:3,title:'Welcome',body:'Open a folder or make a new note.',f:null,m:Date.now()}];
let open=[],active=null,cur=null,grid=true,undoTimer=0,undoAnim=null,starView=false,fmtHide=false;
try{fmtHide=localStorage.getItem('glassnote-fmt')==='1'}catch(_){}
const DAYF=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric'}),day=t=>DAYF.format(new Date(t));
function ensureTab(smooth){
const S=$('strip'),a=$('tabs').querySelector('.tab.on')||$('tabs').querySelector('.tab'),pl=$('tabs').querySelector('[data-k=plus]');
if(!S||!a||!S.clientWidth)return;
const need=pl?pl.offsetWidth+14:14;
let to=S.scrollLeft;
if(a.offsetLeft-8<to)to=a.offsetLeft-8;
else if(a.offsetLeft+a.offsetWidth+need>to+S.clientWidth)to=a.offsetLeft+a.offsetWidth+need-S.clientWidth;
if(pl&&pl.dataset.want){to=Math.max(to,pl.offsetLeft+pl.offsetWidth+8-S.clientWidth)}
to=Math.max(0,Math.min(to,S.scrollWidth-S.clientWidth));
if(Math.abs(to-S.scrollLeft)>1)S.scrollTo({left:to,behavior:smooth&&!still()?'smooth':'auto'})
}
/* the pill moves with transform (composited, so it stays smooth at 120Hz) instead of left */
function pillAt(x,w){const P=$('pill');P.style.transform='translateX('+x.toFixed(1)+'px)';P.style.width=w+'px'}
function pill(){const a=$('tabs').querySelector('.tab.on');if(a&&a.offsetWidth)pillAt(a.offsetLeft,a.offsetWidth)}
/* switching what the notes panel shows: it grows or shrinks to the new content instead of jumping */
function bodySwap(fn){const B=$('body'),h0=B.offsetHeight;fn();B.getAnimations().forEach(a=>{if(a._sw){a.cancel();B.style.overflow=''}});const h1=B.offsetHeight;const a=slide(B,h0,h1,280);if(a){a._sw=1;a.onfinish=()=>B.style.overflow=''}}
function openNote(id){const fresh=!open.includes(id);if(fresh)open.push(id);active=id;bodySwap(files);anim($('body'),'up');if(fresh){const t=$('tabs').querySelector('.tab.on');if(t)anim(t,'up')}}
function go(f){
/* already there: nothing to animate */
if(cur===f&&!starView&&active===null){if(selItems.size||nBarOn){selItems.clear();nBarOn=false;files()}return}
cur=f;starView=false;active=null;selItems.clear();nBarOn=false;showFiles()}
function newNote(){const n={id:uid++,title:'',body:'',rich:true,f:cur,m:Date.now()};notes.push(n);openNote(n.id);const pl=$('tabs').querySelector('[data-k=plus]');if(pl){pl.dataset.want='1';ensureTab(true);delete pl.dataset.want}}
function clearUndo(){clearTimeout(undoTimer);if(undoAnim){undoAnim.onfinish=null;undoAnim.cancel();undoAnim=null}const U=$('undo');U.textContent='';U.style.overflow=''}
function fadeUndo(){
const U=$('undo');
if(U.matches(':hover')||U.matches(':focus-within')){undoTimer=setTimeout(fadeUndo,1500);return}
if(still()){clearUndo();return}
U.style.overflow='hidden';
undoAnim=U.animate([{opacity:1,height:U.offsetHeight+'px',marginTop:'10px'},{opacity:0,height:U.offsetHeight+'px',marginTop:'10px',transform:'translateY(4px)',offset:.6},{opacity:0,height:'0px',marginTop:'0px',transform:'translateY(4px)'}],{duration:500,easing:'ease'});
undoAnim.onfinish=clearUndo
}
function remove(n){
const was=active===n.id;notes=notes.filter(x=>x!==n);open=open.filter(o=>o!==n.id);if(was)active=null;if(was)showFiles();else flip2(files);
clearUndo();
const U=$('undo');
U.append(el('span','Deleted "'+(n.title||'Untitled')+'"'),ibtn('arrow-back-up','Undo',()=>{if(!folders.some(f=>f.id===n.f))n.f=null;const M=cardLooks();notes.push(n);flip2(files);if(!still())cardsIn(M);fadeOut(U,clearUndo)},'ghost'));
anim(U,'up');
undoTimer=setTimeout(fadeUndo,5000)
}
const esc=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const rich=n=>{if(!n.rich){n.body=esc(n.body).replace(/\n/g,'<br>');n.rich=true}return n.body};
const OK=['B','STRONG','I','EM','U','S','STRIKE','H2','P','DIV','BR','UL','OL','LI'];
function clean(html){
const doc=new DOMParser().parseFromString(html,'text/html'),out=document.createElement('div');
const walk=(from,to)=>from.childNodes.forEach(x=>{
if(x.nodeType===3){to.append(x.textContent);return}
if(x.nodeType!==1||/^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT|TITLE)$/i.test(x.tagName))return;
let tag=x.tagName.toUpperCase();
/* pictures and voice notes keep only their reference (see media.js) */
if(tag==='IMG'){if(MID.test(x.getAttribute('data-m')||'')){const e=document.createElement('img');e.setAttribute('data-m',x.getAttribute('data-m'));
const sz=Math.round(+x.getAttribute('data-s'));if(sz>=12&&sz<100)e.setAttribute('data-s',String(sz));const al=x.getAttribute('data-a');if(al==='c'||al==='r')e.setAttribute('data-a',al);const px=+x.getAttribute('data-x');if(e.hasAttribute('data-s')&&x.hasAttribute('data-x')&&px>=0&&px<=100)e.setAttribute('data-x',String(px));to.append(e)}return}
if(tag==='DIV'&&x.classList.contains('vn')){const m=x.getAttribute('data-m')||'';if(MID.test(m)){const e=document.createElement('div');e.className='vn';e.setAttribute('data-m',m);
const d=parseFloat(x.getAttribute('data-d'));if(d>0)e.setAttribute('data-d',String(Math.round(d*10)/10));
const w=x.getAttribute('data-w')||'';if(/^[0-9a-z]{1,64}$/.test(w))e.setAttribute('data-w',w);to.append(e)}return}if(/^H[1-6]$/.test(tag))tag='H2';
if(!OK.includes(tag)){walk(x,to);return}
const e=document.createElement(tag);
if(tag==='UL'&&x.classList.contains('checks'))e.className='checks';
if(tag==='LI'&&x.hasAttribute('data-done'))e.setAttribute('data-done','');
const ta=((x.style&&x.style.textAlign)||x.getAttribute('align')||'').toLowerCase();
if(/^(center|right|justify)$/.test(ta)&&/^(DIV|P|H2|LI|UL|OL)$/.test(tag))e.style.textAlign=ta;
walk(x,e);to.append(e)});
walk(doc.body,out);return out.innerHTML
}
/* a note's plain-text preview is worked out once per version of its text */
const prevMemo=new WeakMap();
const preview=n=>{const m=prevMemo.get(n);if(m&&m[0]===n.body&&m[1]===n.rich)return m[2];const v=preview0(n);prevMemo.set(n,[n.body,n.rich,v]);return v};
const preview0=n=>preview1(n)||(/<img\b/i.test(n.body)?'Image':/class="vn"/.test(n.body)?'Voice note':'');
const preview1=n=>new DOMParser().parseFromString(clean(rich(n)).replace(/<(br|img|\/div|\/p|\/li|\/h2|div|ul|ol)\b[^>]*>/gi,' $&'),'text/html').body.textContent.replace(/\s+/g,' ').trim();
let syncTools=()=>{};
let stq=0,stT=0;document.addEventListener('selectionchange',()=>{if(stq)return;const wait=Math.max(0,stT+90-performance.now());stq=setTimeout(()=>requestAnimationFrame(()=>{stq=0;stT=performance.now();syncTools()}),wait)});
function editorFor(n){
const ed=el('div',null,'rich');ed.contentEditable='true';ed.setAttribute('role','textbox');ed.setAttribute('aria-multiline','true');ed.setAttribute('aria-label','Note text');
ed.innerHTML=clean(rich(n));mediaShow(ed);
const empty=()=>ed.classList.toggle('empty',!ed.textContent&&!ed.querySelector('li,h2,img,.vn'));
/* the page grows as you type, so a long note never needs a manual expand */
let lastH=0;
let gAnim=null;
const grow=()=>{if(!ed.isConnected)return;
const cur=ed.offsetHeight;if(gAnim){gAnim.cancel();gAnim=null}ed.style.overflow='';
const h=ed.offsetHeight;
if(lastH&&Math.abs(h-cur)>1&&!still()){
ed.style.overflow='hidden';
const an=gAnim=ed.animate([{height:cur+'px'},{height:h+'px'}],{duration:150,easing:'cubic-bezier(.3,.7,.3,1)'});
const pin=()=>{if(gAnim!==an)return;ed.scrollTop=0;requestAnimationFrame(pin)};pin();
an.onfinish=an.oncancel=()=>{if(gAnim===an){gAnim=null;ed.style.overflow=''}}}
lastH=h};
ed._grow=grow;
const changed=()=>{n.body=mediaStore(ed);n.m=Date.now();empty();U.last=snap();grow()};
/* a picture or voice note removed with its own button is an undo step too */
ed._changed=step=>{if(step){U.u.push(U.last);U.r.length=0;U.grp=null}changed();save()};
/* undo that works in whole typed runs, like Google Docs */
const U={u:[],r:[],last:null,grp:null,mute:false};
const offs=()=>{const q=getSelection();if(!q.rangeCount||!ed.contains(q.anchorNode)||!ed.contains(q.focusNode))return null;const pos=(nd,o)=>{const r=document.createRange();r.setStart(ed,0);r.setEnd(nd,o);return r.toString().length};return [pos(q.anchorNode,q.anchorOffset),pos(q.focusNode,q.focusOffset)]};
const snap=()=>({h:mediaStore(ed),s:offs()});
const at=k=>{const w=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT);let c=0,nd;while(nd=w.nextNode()){const l=nd.data.length;if(k<=c+l)return [nd,k-c];c+=l}return [ed,ed.childNodes.length]};
const setSel=x=>{if(!x)return;const [a,ao]=at(x[0]),[f,fo]=at(x[1]);getSelection().setBaseAndExtent(a,ao,f,fo)};
U.last=snap();
const pushU=()=>{U.u.push(U.last);let tot=0;for(let i=U.u.length-1;i>=0;i--){tot+=(U.u[i]&&U.u[i].h?U.u[i].h.length:0);if(tot>3e6){U.u.splice(0,i+1);break}}if(U.u.length>200)U.u.shift();U.r.length=0};
const load=x=>{if(ed._imgClose)ed._imgClose();if(recNow&&ed.contains(recNow.v))recNow.finish(false);vnStop();
/* pictures and voice notes that a step brings back fade in, and resized ones glide to their size */
const med=()=>[...ed.querySelectorAll('[data-m]')],was=new Map(med().map(e=>[e.getAttribute('data-m'),e.offsetWidth]));
ed.innerHTML=x.h;mediaShow(ed);
if(!still())med().forEach(e=>{const w0=was.get(e.getAttribute('data-m')),w=e.offsetWidth;if(w0==null)e.animate([{opacity:0,transform:'scale(.96)'},{opacity:1,transform:'none'}],{duration:260,easing:'cubic-bezier(.25,.8,.35,1)'});else if(w0&&w&&Math.abs(w-w0)>1)e.animate([{width:w0+'px'},{width:w+'px'}],{duration:260,easing:'cubic-bezier(.25,.8,.35,1)'})});
setSel(x.s);U.grp=null;n.body=mediaStore(ed);n.m=Date.now();empty();U.last=snap();grow();syncTools()};
const undo=()=>{const c=snap();let x;while((x=U.u.pop())&&x.h===c.h);if(!x)return;U.r.push(c);load(x)};
const redo=()=>{const c=snap();let x;while((x=U.r.pop())&&x.h===c.h);if(!x)return;U.u.push(c);load(x)};
const kind=t=>/^insert(Text|CompositionText)$/.test(t)?'ins':/^delete(Content|Word|Soft|Hard)(Backward|Forward)$/.test(t)?'del':null;
ed.addEventListener('beforeinput',e=>{
const t=e.inputType;
if(t==='historyUndo'||t==='historyRedo'){e.preventDefault();t==='historyUndo'?undo():redo();return}
if(U.mute)return;
const k=kind(t),now=performance.now();
if(k&&U.grp&&U.grp.k===k&&now-U.grp.t<1100)U.grp.t=now;
else{pushU();U.grp=k?{k,t:now}:null}
});
/* a formatting action is always its own undo step */
const act=fn=>{pushU();U.grp=null;U.mute=true;try{fn()}finally{U.mute=false}changed()};
const exec=(c,v)=>{document.execCommand('styleWithCSS',false,false);document.execCommand(c,false,v)};
const jus=c=>{document.execCommand('styleWithCSS',false,true);document.execCommand(c);document.execCommand('styleWithCSS',false,false)};
const here=sel=>{const s=getSelection();if(!s.rangeCount)return null;let x=s.anchorNode;if(x&&x.nodeType===3)x=x.parentNode;const hit=x&&x.closest(sel);return hit&&ed.contains(hit)&&hit!==ed?hit:null};
const isCheck=()=>{const u=here('ul,ol');return !!u&&u.classList.contains('checks')};
const bullets=check=>{
const u=here('ul,ol');
if(u&&u.tagName==='UL'){
if(u.classList.contains('checks')===check)exec('insertUnorderedList');
else{u.classList.toggle('checks',check);u.querySelectorAll('li').forEach(l=>l.removeAttribute('data-done'))}
}else{exec('insertUnorderedList');const made=here('ul');if(made)made.classList.toggle('checks',check)}
};
const tools=el('div',null,'tools');
const defs=[
['bold','Bold (Ctrl+B)',()=>exec('bold'),()=>document.queryCommandState('bold')],
['italic','Italic (Ctrl+I)',()=>exec('italic'),()=>document.queryCommandState('italic')],
['underline','Underline (Ctrl+U)',()=>exec('underline'),()=>document.queryCommandState('underline')],
['strikethrough','Strikethrough (Ctrl+Shift+X)',()=>exec('strikeThrough'),()=>document.queryCommandState('strikeThrough')],
null,
['heading','Heading',()=>exec('formatBlock',here('h2')?'div':'h2'),()=>!!here('h2')],
['list','Bulleted list (Ctrl+Shift+8)',()=>bullets(false),()=>!!here('ul')&&!isCheck()],
['list-numbers','Numbered list (Ctrl+Shift+7)',()=>exec('insertOrderedList'),()=>!!here('ol')],
['list-check','Checklist (Ctrl+Shift+9)',()=>bullets(true),isCheck],
null,
['align-left','Align left (Ctrl+Shift+L)',()=>jus('justifyLeft'),()=>document.queryCommandState('justifyLeft')],
['align-center','Center (Ctrl+Shift+E)',()=>jus('justifyCenter'),()=>document.queryCommandState('justifyCenter')],
['align-right','Align right (Ctrl+Shift+R)',()=>jus('justifyRight'),()=>document.queryCommandState('justifyRight')],
['align-justified','Justify (Ctrl+Shift+J)',()=>jus('justifyFull'),()=>document.queryCommandState('justifyFull')],
null,
['indent-increase','Indent (Tab)',()=>exec('indent'),null],
['indent-decrease','Outdent (Shift+Tab)',()=>exec('outdent'),null],
['clear-formatting','Clear formatting (Ctrl+\\)',()=>{exec('removeFormat');if(here('h2'))exec('formatBlock','div')},null]];
const states=[];
/* pictures and voice notes go where the caret was when the button was pressed */
let keep=null;
const mark=()=>{const q=getSelection();keep=q.rangeCount&&ed.contains(q.getRangeAt(0).commonAncestorContainer)?q.getRangeAt(0).cloneRange():null};
const put=node=>{
let r=keep&&ed.contains(keep.commonAncestorContainer)?keep:null;keep=null;
if(!r){r=document.createRange();r.selectNodeContents(ed);r.collapse(false)}
act(()=>{
r.deleteContents();
/* a voice note is a block of its own: it goes after the line the caret is on, not into the middle of it */
if(node.classList.contains('vn')){let b=r.startContainer;if(b.nodeType===3)b=b.parentNode;while(b&&b!==ed&&b.parentNode!==ed)b=b.parentNode;
if(b&&b!==ed&&!(b.closest&&b.closest('li')))b.after(node);else if(b&&b!==ed){r.insertNode(node)}else{let c=r.startContainer===ed?ed.childNodes[r.startOffset]:null;ed.insertBefore(node,c||null)}}
else r.insertNode(node);
if(!node.nextSibling||node.nextSibling.nodeName==='DIV'&&node.nextSibling.classList.contains('vn'))node.after(document.createElement('br'));
const q=getSelection(),c=document.createRange();c.setStartAfter(node);c.collapse(true);q.removeAllRanges();q.addRange(c)});
save()};
ed._put=put;
const pick=el('input');pick.type='file';pick.accept='image/*';pick.multiple=true;pick.hidden=true;
const addImages=async files=>{
for(const f of [...files].filter(f=>/^image\//.test(f.type))){
try{const b=await shrinkImage(f),id=await mAdd(b),img=document.createElement('img');img.setAttribute('data-m',id);put(img);mediaShow(ed);if(ed.isConnected)ed.focus()}catch(e){}}
};
ed._addImages=addImages;
pick.onchange=()=>{const f=[...pick.files];pick.value='';addImages(f)};
const recBtn=ibtn('microphone','Record a voice note',()=>{
if(recNow){recNow.finish(true);return}
mark();
const v=el('div',null,'vn');put(v);
recBtn.classList.add('on','recon');recBtn.title='Stop recording';
const off=()=>{recBtn.classList.remove('on','recon');recBtn.title='Record a voice note'};
recStart(v,(id,secs,lev)=>{off();
/* the note was closed or redrawn while recording: the voice note is added to the end of its text */
if(!ed.isConnected){if(id){n.body=(n.body||'')+'<div class="vn" data-m="'+id+'" data-d="'+(Math.round(secs*10)/10)+'" data-w="'+lev+'"></div>';n.m=Date.now();save()}return}
if(!id){if(v.isConnected){const nx=v.nextSibling;v.remove();if(nx&&nx.nodeName==='BR'&&(!nx.previousSibling||nx.previousSibling.nodeName==='BR'))nx.remove()}changed();save();return}
v.textContent='';v.classList.remove('rec');v._vn=0;v.dataset.m=id;v.dataset.d=String(Math.round(secs*10)/10);v.dataset.w=lev;mediaShow(ed);
/* the caret goes on the line under the voice note, ready to keep writing */
let nx=v.nextSibling;if(!nx){nx=document.createElement('br');v.after(nx)}
if(!ed.contains(document.activeElement)||document.activeElement===ed){ed.focus({preventScroll:true});const q=getSelection(),c=document.createRange();c.setStartBefore(nx);c.collapse(true);q.removeAllRanges();q.addRange(c)}
changed();save()},
msg=>{off();v.classList.remove('rec');v.textContent='';v.contentEditable='false';v.classList.add('vmsg');v.append(el('span',msg));setTimeout(()=>{fadeOut(v,()=>{v.remove();changed()})},3200)})
},'ghost');
recBtn.onmousedown=e=>{e.preventDefault()};
const imgBtn=ibtn('photo','Add a picture',()=>{mark();pick.click()},'ghost');
imgBtn.onmousedown=e=>{e.preventDefault()};
defs.forEach(d=>{
if(!d){tools.append(el('span',null,'sep'));return}
const b=ibtn(d[0],d[1],()=>{if(!ed.contains(getSelection().anchorNode))ed.focus();act(d[2]);syncTools()},'ghost');
b.onmousedown=e=>e.preventDefault();
if(d[3])states.push([b,d[3]]);
if(/^align-/.test(d[0]))b.classList.add('al');
if(/^list/.test(d[0]))b.classList.add('ls');
tools.append(b)});
/* one sliding bubble per group of either-or buttons (alignment, list type). It is the active button's
   own background: round like the button, under its icon, and the button itself draws none. */
const mkBub=cls=>{const bub=el('span',null,'albub');tools.prepend(bub);let at=null;
return()=>{const a=tools.querySelector('.'+cls+'.on');
if(!a||!a.offsetWidth){if(at){bub.getAnimations().forEach(x=>x.cancel());bub.animate([{opacity:1,scale:'1'},{opacity:0,scale:'.6'}],{duration:160,easing:'ease-in',fill:'forwards'});at=null}return}
const x=a.offsetLeft,y=a.offsetTop;bub.style.width=a.offsetWidth+'px';bub.style.height=a.offsetHeight+'px';
const from=at;at=[x,y];
if(!from||still()){bub.getAnimations().forEach(q=>q.cancel());bub.style.opacity=1;bub.style.transition='none';bub.style.transform='translate('+x+'px,'+y+'px)';if(!from&&!still()){bub.animate([{opacity:0,scale:'.6'},{opacity:1,scale:'1'}],{duration:220,easing:'cubic-bezier(.3,1.3,.5,1)'})}void bub.offsetWidth;bub.style.transition='';return}
bub.style.opacity=1;bub.style.transform='translate('+x+'px,'+y+'px)'}};
tools.append(el('span',null,'sep'),imgBtn,recBtn,pick);tools._media=[imgBtn,recBtn];
const bubs=[mkBub('al'),mkBub('ls')],moveBub=()=>bubs.forEach(f=>f());
syncTools=()=>{if(!ed.isConnected)return;const inside=ed.contains(getSelection().anchorNode);states.forEach(([b,on])=>{const v=inside&&on();b.classList.toggle('on',v);b.setAttribute('aria-pressed',v)});moveBub()};
ed.oninput=e=>{if(e.inputType==='insertParagraph'){const li=here('li');if(li)li.removeAttribute('data-done')}changed()};
let plain=false;
/* "- ", "1. ", "[] " and "# " at the start of a line turn into a list or heading */
const auto=()=>{
const q=getSelection();if(!q.rangeCount||!q.isCollapsed)return false;
const nd=q.anchorNode;if(!nd||nd.nodeType!==3||!ed.contains(nd))return false;
const par=nd.parentNode;if(par!==ed&&!/^(DIV|P)$/.test(par.nodeName))return false;
const prev=nd.previousSibling;if(prev&&prev.nodeName!=='BR')return false;
const pre=nd.data.slice(0,q.anchorOffset);
const rules=[[/^[-*]$/,()=>bullets(false)],[/^\d+[.)]$/,()=>exec('insertOrderedList')],[/^\[\s?\]$/,()=>bullets(true)],[/^#{1,3}$/,()=>exec('formatBlock','h2')]];
const r=rules.find(x=>x[0].test(pre));if(!r)return false;
const caret=(c,o)=>{const g=document.createRange();g.setStart(c,o);g.collapse(true);q.removeAllRanges();q.addRange(g)};
act(()=>{
const rest=nd.data.slice(q.anchorOffset);
if(rest){nd.data=rest;caret(nd,0)}else{const br=document.createElement('br');par.replaceChild(br,nd);caret(par,[...par.childNodes].indexOf(br))}
r[1]()});
return true
};
ed.onkeydown=e=>{
const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
if(/^(Arrow|Home|End|Page)/.test(e.key))U.grp=null;
if(mod&&!e.altKey){
if(k==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
if(k==='y'){e.preventDefault();redo();return}
const al={l:'justifyLeft',e:'justifyCenter',r:'justifyRight',j:'justifyFull'}[k];
if(e.shiftKey&&al){e.preventDefault();act(()=>jus(al));syncTools();return}
if(e.shiftKey&&k==='x'){e.preventDefault();act(()=>exec('strikeThrough'));syncTools();return}
if(e.shiftKey&&e.code==='Digit7'){e.preventDefault();act(()=>exec('insertOrderedList'));syncTools();return}
if(e.shiftKey&&e.code==='Digit8'){e.preventDefault();act(()=>bullets(false));syncTools();return}
if(e.shiftKey&&e.code==='Digit9'){e.preventDefault();act(()=>bullets(true));syncTools();return}
if(e.shiftKey&&k==='v'){plain=true;setTimeout(()=>plain=false,600)}
if(e.key==='\\'){e.preventDefault();act(()=>{exec('removeFormat');if(here('h2'))exec('formatBlock','div')});syncTools();return}
}
if(mod&&e.altKey&&(e.code==='Digit1'||e.code==='Digit0')){e.preventDefault();act(()=>exec('formatBlock',e.code==='Digit1'&&!here('h2')?'h2':'div'));syncTools();return}
if(e.key==='Tab'&&here('li')){e.preventDefault();act(()=>exec(e.shiftKey?'outdent':'indent'));return}
if(e.key===' '&&!mod&&!e.shiftKey&&!e.altKey&&auto()){e.preventDefault()}
};
ed.onpointerdown=e=>{
U.grp=null;
const li=e.target.closest('ul.checks>li');
if(li&&e.clientX<li.getBoundingClientRect().left){e.preventDefault();act(()=>li.toggleAttribute('data-done'))}
};
ed.onpaste=e=>{
e.preventDefault();
const only=plain;plain=false;
const imgs=[...(e.clipboardData.files||[])].filter(f=>/^image\//.test(f.type));
if(imgs.length&&!e.clipboardData.getData('text/html')){keep=getSelection().rangeCount?getSelection().getRangeAt(0).cloneRange():null;addImages(imgs);return}
const h=e.clipboardData.getData('text/html'),t=e.clipboardData.getData('text/plain');
act(()=>{if(h&&!only)exec('insertHTML',clean(h));else exec('insertText',t)})
};
ed.ondrop=e=>{e.preventDefault();
const imgs=[...(e.dataTransfer&&e.dataTransfer.files||[])].filter(f=>/^image\//.test(f.type));if(!imgs.length)return;
let r=null;if(document.caretRangeFromPoint)r=document.caretRangeFromPoint(e.clientX,e.clientY);else if(document.caretPositionFromPoint){const p=document.caretPositionFromPoint(e.clientX,e.clientY);if(p){r=document.createRange();r.setStart(p.offsetNode,p.offset)}}
keep=r&&ed.contains(r.startContainer)?r:null;addImages(imgs)};
ed.ondragover=e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files'))e.preventDefault()};
imgEdit(ed);
empty();
return [tools,ed]
}
