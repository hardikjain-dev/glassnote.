/* ---------- turn highlighted note text into Today tasks ---------- */
const SEL=el0('button','seltk');SEL.type='button';SEL.setAttribute('aria-label','Add the highlighted text to Today as a task');
const selLabel=el('span','Add to Today');SEL.append(icon('calendar-plus'),selLabel);$('gn').append(SEL);
['mousedown'].forEach(t=>SEL.addEventListener(t,e=>e.preventDefault()));SEL.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
let selGone=0,selDoneKey='',selShown=false,selBusy=false,selDown=false,selRaf=0,selAnim=null;
const selLines=()=>{const q=getSelection();if(!q||!q.rangeCount||q.isCollapsed)return null;
const r=q.getRangeAt(0),n=r.commonAncestorContainer,e=n.nodeType===1?n:n.parentElement,ed=e&&e.closest&&e.closest('.rich');
if(!ed)return null;
const ls=q.toString().split(/\n+/).map(x=>x.replace(/^\s*(?:[-*•▪◦☐☑✓]|\[[ xX]?\]|\d+[.)])\s+/,'').trim()).filter(Boolean).map(x=>x.slice(0,300));
return ls.length?{ls:ls.slice(0,25),r}:null};
function selHide(now){
if(!selShown)return;selShown=false;
if(selAnim){selAnim.cancel();selAnim=null}
if(now||still()){SEL.style.display='none';return}
const a=SEL.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.9) translateY(4px)'}],{duration:140,easing:'ease-in',fill:'forwards'});selAnim=a;a.onfinish=()=>{a.cancel();if(!selShown)SEL.style.display='none';if(selAnim===a)selAnim=null}
}
function selUpdate(){
selRaf=0;
if(selBusy||selDown)return;
const x=selLines();
if(!x){selDoneKey=''}
if(x&&!$('gn').querySelector('.cfm')&&x.ls.join('\n')!==selDoneKey){clearTimeout(selGone);selGone=0}
else{clearTimeout(selGone);selGone=0;if(selShown)selHide();return}
const rects=[...x.r.getClientRects()].filter(r=>r.width>0&&r.height>0),first=rects[0]||x.r.getBoundingClientRect(),last=rects[rects.length-1]||first;
const touch=matchMedia('(hover:none)').matches;
SEL.style.display='flex';
const w=SEL.offsetWidth,h=SEL.offsetHeight;
let left=Math.max(8,Math.min(innerWidth-w-8,(touch?last.left+last.width/2:first.left+first.width/2)-w/2));
let top=touch?last.bottom+34:first.top-h-10;
if(top<8)top=last.bottom+10;
top=Math.min(top,innerHeight-h-8);
SEL.style.left=left+'px';SEL.style.top=top+'px';
selLabel.textContent=x.ls.length>1?'Add '+x.ls.length+' lines to Today as tasks':'Add to Today as a task';
if(!selShown){selShown=true;SEL.getAnimations().forEach(x=>x.cancel());selAnim=null;if(!still())SEL.animate([{opacity:0,transform:'scale(.9) translateY(4px)'},{opacity:1,transform:'none'}],{duration:220,easing:'cubic-bezier(.3,1.4,.5,1)'})}
}
const selQueue=()=>{if(!selRaf)selRaf=requestAnimationFrame(selUpdate)};
document.addEventListener('selectionchange',selQueue);
addEventListener('scroll',selQueue,{passive:true});addEventListener('resize',selQueue);
document.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('.rich'))selDown=true},true);
document.addEventListener('pointerup',()=>{if(selDown){selDown=false;setTimeout(selQueue,0)}},true);
document.addEventListener('pointercancel',()=>{selDown=false;selQueue()},true);
SEL.onclick=()=>{
const x=selLines();if(!x||selBusy)return;
const day=iso(new Date()),c=(cats.find(k=>!k.h)||cats[0]).id;
x.ls.forEach(t=>tasks.push({t,c,d:day,done:false}));
save();draw();selDoneKey=x.ls.join('\n');
selBusy=true;selLabel.textContent=x.ls.length>1?'Added '+x.ls.length+' tasks to Today':'Added to Today';
const ic=SEL.firstChild;ic.className='ti ti-check';
if(!still())SEL.animate([{transform:'scale(1)'},{transform:'scale(1.12)',offset:.4},{transform:'scale(1)'}],{duration:320,easing:'ease-out'});
setTimeout(()=>{selBusy=false;ic.className='ti ti-calendar-plus';selHide()},2200)
};
/* clicking anywhere outside the note's panel lets go of highlighted note text */
document.addEventListener('pointerdown',e=>{
const q=getSelection();if(!q||!q.rangeCount||q.isCollapsed)return;
const n=q.anchorNode,ed=n&&(n.nodeType===1?n:n.parentElement).closest('.rich');if(!ed)return;
const t=e.target,pane=ed.closest('.g');
if(!t.closest||(pane&&pane.contains(t))||t.closest('.seltk,.cmenu,.gate,.cfm'))return;
q.removeAllRanges();if(document.activeElement===ed)ed.blur()
},true);
