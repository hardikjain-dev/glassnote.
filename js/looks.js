/* ---------- changes that happen inside a row or a note tile ----------
   A redraw makes every row and tile anew, so a new star, color, name, badge or time would just be there. These remember how each one
   looked before the redraw and play the difference after it. flipped() and flip2() call them, and every action and its undo and redo
   go through those two, so they all animate the same way. */
const popBadge=b=>b.animate([{transform:'scale(0) rotate(-180deg)',opacity:0},{transform:'scale(1.25) rotate(10deg)',opacity:1,offset:.6},{transform:'none',opacity:.6}],{duration:480,easing:'cubic-bezier(.3,1.3,.5,1)'});
const ringBell=b=>b.animate([{transform:'rotate(0)'},{transform:'rotate(-22deg)',offset:.2},{transform:'rotate(18deg)',offset:.4},{transform:'rotate(-12deg)',offset:.6},{transform:'rotate(6deg)',offset:.8},{transform:'none'}],{duration:620,easing:'ease-out'});
const popStar=i=>i.animate([{transform:'scale(.55) rotate(-30deg)'},{transform:'scale(1.3) rotate(10deg)',offset:.55},{transform:'none'}],{duration:360,easing:'ease-out'});
/* the old words fade out over the new ones fading in */
function crossText(e,old){
const g=e.cloneNode(false),box=e.offsetParent,own=e.parentElement;g.textContent=old;g.removeAttribute('tabindex');g.setAttribute('aria-hidden','true');
if(getComputedStyle(own).position==='static')own.style.position='relative';
const a=e.getBoundingClientRect(),b=own.getBoundingClientRect();
g.style.cssText+=';position:absolute;margin:0;pointer-events:none;left:'+(a.left-b.left-own.clientLeft).toFixed(1)+'px;top:'+(a.top-b.top-own.clientTop).toFixed(1)+'px;'+(own.matches('.tbody')?'width:'+own.clientWidth+'px':'white-space:nowrap');
own.append(g);
g.animate([{opacity:1,filter:'blur(0px)'},{opacity:0,filter:'blur(3px)'}],{duration:180,easing:'ease-in',fill:'forwards'}).onfinish=()=>g.remove();
e.animate([{opacity:0},{opacity:1}],{duration:260,delay:60,easing:'ease-out',fill:'backwards'})
}
const crossField=i=>i.animate([{opacity:.25},{opacity:getComputedStyle(i).opacity}],{duration:280,easing:'ease-out'});
/* list of [element, old, new]: shows the old state for a moment that is never drawn, then the new one, so the usual css transitions run
   between them. Transitions are off while going back (.asis), or that step would start one of its own and cancel out the real one */
function replay(list){if(!list.length)return;
list.forEach(([e,old])=>{e.classList.add('asis');old()});
list.forEach(([e])=>getComputedStyle(e).color);$('gn').offsetWidth;
list.forEach(([e,,now])=>{e.classList.remove('asis');now()})}
const starTo=(w,b,cls,on)=>{w.classList.toggle(cls,on);b.classList.toggle('on',on);b.firstChild.setAttribute('fill',on?'currentColor':'none')};

const boxOf=r=>r.querySelector('input.ck,.evt'),labelOf=x=>x&&x.matches('.evt')?x.textContent:null;
function taskLooks(){
const T=new Map(),H=new Map();
[...$('list').children].forEach(r=>{
if(r._ghost)return;
if(r.classList.contains('chead')){const n=r.querySelector('.cat');if(n)H.set(r.dataset.cid,{t:n.textContent,c:n.style.getPropertyValue('--cc')});return}
if(!r._k)return;const x=boxOf(r);
T.set(r._k,{sub:r.classList.contains('sub'),size:sizeOf(r),t:r.querySelector('.tx')?r.querySelector('.tx').textContent:null,son:r.classList.contains('son'),c:x&&x.style.getPropertyValue('--c'),w:x?x.offsetWidth:0,label:labelOf(x),badges:[...r.querySelectorAll('.rbadge')]})});
return{T,H}
}
function playTaskLooks({T,H}){
const later=[];
[...$('list').children].forEach(r=>{
if(r._ghost)return;
if(r.classList.contains('chead')){
const o=H.get(r.dataset.cid),n=r.querySelector('.cat');if(!o||!n)return;
const c=n.style.getPropertyValue('--cc');if(o.c!==c)later.push([n,()=>n.style.setProperty('--cc',o.c),()=>n.style.setProperty('--cc',c)]);
if(o.t!==n.textContent)crossText(n,o.t);return}
const o=r._k&&T.get(r._k);if(!o)return;
const x=boxOf(r),s=r.querySelector('.tbody'),tx=r.querySelector('.tx'),lb=labelOf(x),c=x.style.getPropertyValue('--c');
if(o.sub!==r.classList.contains('sub'))growRow(r,o.size);
if(o.c&&o.c!==c)later.push([x,()=>x.style.setProperty('--c',o.c),()=>x.style.setProperty('--c',c)]);
/* checkbox to time pill or back: the new one turns into place and the name slides over */
if((o.label==null)!==(lb==null)){
x.animate([{transform:'scale(.3) rotateY(90deg)',opacity:0},{transform:'scale(1.08)',opacity:1,offset:.6},{transform:'none',opacity:1}],{duration:380,easing:'cubic-bezier(.3,1.2,.5,1)'});
const dw=x.offsetWidth-o.w;if(Math.abs(dw)>1)s.animate([{transform:'translateX('+(-dw)+'px)'},{transform:'none'}],{duration:360,easing:'cubic-bezier(.3,1.15,.45,1)'})
}else if(lb!==o.label){
const w=x.offsetWidth;crossText(x.firstElementChild,o.label);
if(Math.abs(w-o.w)>1)x.animate([{width:o.w+'px',minWidth:'0px'},{width:w+'px',minWidth:'0px'}],{duration:260,easing:'cubic-bezier(.25,.8,.35,1)'})}
if(o.t!=null&&tx&&o.t!==tx.textContent)crossText(tx,o.t);
const st=r.querySelector('button.star'),son=r.classList.contains('son');
if(st&&o.son!==son){later.push([r,()=>starTo(r,st,'son',o.son),()=>starTo(r,st,'son',son)]);popStar(st.firstChild)}
/* badges: a new or changed one pops in (unless it already does), one that is gone shrinks away */
const kind=b=>b.classList.contains('bbadge'),now=[...r.querySelectorAll('.rbadge')];
now.forEach(b=>{const was=o.badges.find(q=>kind(q)===kind(b));if((!was||was.title!==b.title)&&!b.getAnimations().length)(kind(b)&&was?ringBell:popBadge)(b)});
o.badges.forEach(b=>{if(now.some(q=>kind(q)===kind(b)))return;
b.getAnimations().forEach(a=>a.cancel());b.onclick=null;b.style.pointerEvents='none';b.setAttribute('aria-hidden','true');s.append(b);
b.animate([{transform:'none',opacity:.6},{transform:'scale(0) rotate(-90deg)',opacity:0}],{duration:240,easing:'ease-in',fill:'forwards'}).onfinish=()=>b.remove()})
});
replay(later)
}

function cardLooks(){
const M=new Map();
$('body').querySelectorAll('.card,.row').forEach(x=>{if(!x._it||x._ghost)return;const n=x.querySelector('.nm');M.set(nkey(x._it),{st:x.classList.contains('st'),c:x.classList.contains('fc')?x.style.getPropertyValue('--fc'):'',t:n&&n.textContent})});
return M
}
function playCardLooks(M){
const later=[],tint=(x,c)=>{x.classList.toggle('fc',!!c);if(c)x.style.setProperty('--fc',c);else x.style.removeProperty('--fc')};
$('body').querySelectorAll('.card,.row').forEach(x=>{
const o=x._it&&!x._ghost&&M.get(nkey(x._it));if(!o)return;
const c=x.classList.contains('fc')?x.style.getPropertyValue('--fc'):'',st=x.classList.contains('st'),b=x.querySelector('button.star'),n=x.querySelector('.nm');
if(c!==o.c)later.push([x,()=>tint(x,o.c),()=>tint(x,c)]);
if(b&&st!==o.st){later.push([x,()=>starTo(x,b,'st',o.st),()=>starTo(x,b,'st',st)]);popStar(b.firstChild)}
if(n&&o.t!=null&&n.textContent!==o.t)crossText(n,o.t)});
replay(later)
}
/* tiles that weren't there before grow into place */
function cardsIn(M){
$('body').querySelectorAll('.card,.row').forEach(c=>{if(c._it&&!M.has(nkey(c._it)))c.animate([{transform:'scale(.9) translateY(10px)',opacity:0},{transform:'none',opacity:1}],{duration:340,easing:'cubic-bezier(.3,1.25,.45,1)'})})
}
/* the category editor after undo or redo: categories glide to their new places, colors and names fade over, new ones fade in and gone ones out */
function editorLooks(){
const E=$('ed'),er=E.getBoundingClientRect(),was=new Map();
[...E.children].forEach(g=>{if(!g.dataset.cid||g._ghost)return;const d=g.querySelector('button.dot'),q=g.getBoundingClientRect();was.set(g.dataset.cid,{g,c:d.style.backgroundColor,t:g.querySelector('input[type=text]').value,h:g.classList.contains('hid'),x:q.left-er.left-E.clientLeft,y:q.top-er.top-E.clientTop,w:q.width})});
grow(E,()=>flipped(E,KEYE,editor));
if(still())return;
const later=[],here=new Set();
E.querySelectorAll('.cg').forEach(g=>{
const o=was.get(g.dataset.cid);here.add(g.dataset.cid);
if(!o){g.animate([{opacity:0,transform:'translateY(-6px) scale(.98)'},{opacity:1,transform:'none'}],{duration:260,easing:'cubic-bezier(.25,.8,.35,1)'});return}
const d=g.querySelector('button.dot'),n=g.querySelector('input[type=text]'),c=d.style.backgroundColor;
if(c!==o.c)later.push([d,()=>d.style.setProperty('background',o.c,'important'),()=>{d.style.transition='background-color .3s ease';d.style.setProperty('background',c,'important')}]);
if(n.value!==o.t)crossField(n);
const h=g.classList.contains('hid');if(h!==o.h)later.push([g,()=>g.classList.toggle('hid',o.h),()=>g.classList.toggle('hid',h)])});
was.forEach((o,id)=>{if(here.has(id))return;const g=o.g;g._ghost=1;g.setAttribute('aria-hidden','true');
g.style.cssText+=';position:absolute;pointer-events:none;margin:0;left:'+o.x+'px;top:'+o.y+'px;width:'+o.w+'px';E.style.position='relative';E.append(g);
g.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-4px) scale(.98)'}],{duration:180,easing:'ease-in',fill:'forwards'}).onfinish=()=>g.remove()});
replay(later)
}
