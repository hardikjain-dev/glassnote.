/* ---------- drag to reorder ---------- */
let sorting=false,swallow=false;
const KEYL=c=>c._k||(c.classList.contains('chead')&&c.dataset.cid!=null?'h'+c.dataset.cid:null),KEYE=c=>c.dataset.cid;
const spring='cubic-bezier(.3,1.25,.45,1)';
/* rebuild a list but glide every surviving row from where it was to where it is now */
function flipped(root,keyOf,fn){
const looks=root===$('list')&&!still()?taskLooks():null,first=new Map();[...root.children].forEach(c=>{const k=keyOf(c);if(k)first.set(k,c.getBoundingClientRect().top)});
fn();
if(still())return;
[...root.children].map(c=>{const k=keyOf(c);return [c,k&&first.has(k)?first.get(k)-c.getBoundingClientRect().top:0]}).forEach(([c,d])=>{if(Math.abs(d)>.5)glideRow(c,d)});
if(looks)playTaskLooks(looks)
}
/* index of the first neighbour the dragged row should end up in front of */
function scanP(sibs,el,py){
for(let i=0;i<sibs.length;i++){
const n=sibs[i],t=n.offsetTop,h=n.offsetHeight,above=!!(n.compareDocumentPosition(el)&4);
if(above?py<t+h*.3:py<=t+h*.7)return i
}
return sibs.length
}
function scan(sibs,el,top,bottom){
for(let i=0;i<sibs.length;i++){
const n=sibs[i],mid=n.offsetTop+n.offsetHeight/2,above=!!(n.compareDocumentPosition(el)&4);
if(above?top<mid:bottom<=mid)return i
}
return sibs.length
}
document.addEventListener('click',e=>{if(swallow){e.stopPropagation();e.preventDefault()}},true);
/* corner shape (squircle or round) of a row, so its bubble starts with the same corners and eases them round */
const shapeOf=el=>getComputedStyle(el).cornerShape||'round';
/* the parts of a row that differ between a subtask and a full task */
const sizeOf=r=>{const c=getComputedStyle(r),x=r.querySelector('input.ck,.evt'),q=x&&getComputedStyle(x);
return {row:{height:r.offsetHeight+'px',minHeight:'0px',marginLeft:c.marginLeft,fontSize:c.fontSize},box:q&&{height:q.height,minWidth:q.minWidth,fontSize:q.fontSize,scale:q.scale==='none'?'1':q.scale}}};
/* grow a row from an earlier size to the one it has now; done before the drop's own glide (240ms) ends and the list is redrawn */
function growRow(r,from){
const to=sizeOf(r),t={duration:220,easing:'cubic-bezier(.25,.8,.35,1)'},x=r.querySelector('input.ck,.evt');
r.animate([from.row,to.row],t);if(x&&from.box)x.animate([from.box,to.box],t)
}
/* rows folded away during a drag open up again while the row that held them lands: they share its glide (from `drop` px away) and unfold
   one after another, from however far they had folded. `then` runs once all of them are fully open */
function unfoldRows(rows,drop,then){
let n=rows.length;if(!n){then();return}
const from=rows.map(r=>{const c=getComputedStyle(r);return{height:c.height,minHeight:'0px',opacity:c.opacity}});
rows.forEach(r=>r.getAnimations().forEach(a=>a.cancel()));
const full=rows.map(r=>r.offsetHeight+'px');
rows.forEach((r,i)=>{
r.style.overflow='hidden';
if(drop)r.animate([{translate:'0px '+drop+'px'},{translate:'0px 0px'}],{duration:240,easing:'cubic-bezier(.25,1.2,.4,1)'});
const a=r.animate([from[i],{height:full[i],minHeight:full[i],opacity:1}],{duration:260,delay:Math.min(i*24,96),easing:'cubic-bezier(.25,.8,.35,1)',fill:'backwards'});
let over=false;a.onfinish=a.oncancel=()=>{if(over)return;over=true;r.style.overflow='';if(!--n)then()}})
}
function sortable(root,o){
root.addEventListener('contextmenu',e=>{if(sorting)e.preventDefault()});
root.addEventListener('pointerdown',e=>{
if(sorting||e.button!==0||!e.isPrimary)return;
const el=o.pick(e.target);if(!el)return;
const touch=e.pointerType!=='mouse';
const st={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,grab:e.clientY-el.getBoundingClientRect().top,on:false,wait:touch&&!o.instant,h:0,timer:0,tok:false,g:null,raf:0,cx:0,cy:0,hot:null,grp:null,col:'#8794a8',cand:null,nest:null,dw:0,gen:0,sg:[],ex:[],pre:[],gr:[],sk:[],skRaf:0,wx:0,wr:0};
sorting=true;
const place=()=>{
if(!el.isConnected)return false;
const P=el.offsetParent.getBoundingClientRect().top,top=st.y-st.grab-P,bottom=top+st.h;
const before=o.slot(el,top,bottom,top+st.grab,st.grp);
/* subtasks folded under the held task stay right behind it, so they never hold a place of their own in the list */
const kids=[...root.children].filter(c=>c.classList.contains('tucked'));
let next=el.nextElementSibling;while(next&&kids.includes(next))next=next.nextElementSibling;
if(before!==next){
const sibs=[...root.children].filter(c=>c!==el&&!kids.includes(c)),first=sibs.map(c=>c.getBoundingClientRect().top);
sibs.forEach(c=>{if(!c.classList.contains('stkh'))c.getAnimations().forEach(a=>a.cancel())});
root.insertBefore(el,before);if(kids.length)el.after(...kids);
/* measure every row first, then animate: measuring in between made the browser redo the styles once per row */
if(!still())sibs.map((c,i)=>first[i]-c.getBoundingClientRect().top).forEach((d,i)=>{if(Math.abs(d)>.5)glideRow(sibs[i],d)})
}
el.style.transform='translateY('+(top-el.offsetTop)+'px)';
return true
};
const begin=()=>{
st.on=true;clearTimeout(st.timer);swallow=true;haptic('lift');st.h=el.offsetHeight;st.grp=o.group?o.group(el):null;
st.pre=o.kids&&!st.grp?o.kids(el):[];
if(o.begin&&!st.grp){o.begin(el);if(st.pre.length)mkStack(1+st.pre.length);const t0=performance.now(),keep=()=>{if(!st.on||st.tok||!el.isConnected)return;place();if(performance.now()-t0<320)requestAnimationFrame(keep)};requestAnimationFrame(keep)}
document.documentElement.classList.add('dragging');
el.classList.add('lifting');/* no refraction here: it is off during drags anyway, and building it held up the first frame */
if(st.grp){
/* several tasks: the others fold into a stack behind the one you hold */
st.gr=rowsOf();
const others=st.gr.filter(r=>r!==el);
const er=el.getBoundingClientRect();
others.forEach((r,j)=>{const rr=r.getBoundingClientRect(),dy=Math.max(-160,Math.min(160,er.top-rr.top)),dx=er.left-rr.left;
r.classList.add('stkh');r.style.overflow='hidden';r.style.pointerEvents='none';
if(still())r.style.display='none';else{const h=r.offsetHeight,sy=Math.sign(dy)*Math.min(14,Math.abs(dy)*.25);
r.animate([{opacity:1,transform:'none',filter:'blur(0)'},{opacity:0,transform:'translateY('+sy+'px) scale(.97)',filter:'blur(1px)'}],{duration:150,easing:'ease-in',fill:'forwards'});
r.animate([{height:h+'px',minHeight:h+'px'},{height:'0px',minHeight:'0px'}],{duration:260,delay:40,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'})}});
mkStack(st.gr.length);{const t0=performance.now(),keep=()=>{if(!st.on||st.tok||!el.isConnected)return;place();if(performance.now()-t0<360)requestAnimationFrame(keep)};requestAnimationFrame(keep)}
if(others.length){const b=el0('span','stn',st.gr.length);el.append(b);if(!still())b.animate([{transform:'scale(.3)',opacity:0},{transform:'scale(1.25)',opacity:1,offset:.6},{transform:'scale(1)',opacity:1}],{duration:320,delay:60,easing:'ease-out'})}
}
el.style.transition='scale .22s cubic-bezier(.3,1.7,.5,1),box-shadow .22s,background .2s,opacity .15s';
el.style.willChange='transform';el.style.scale='1.03';st.wr=requestAnimationFrame(wig);
const sel=getSelection();if(sel)sel.removeAllRanges();
try{if(el.hasPointerCapture&&el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);document.documentElement.setPointerCapture(e.pointerId)}catch(_){}
};
const killStack=(fly)=>{cancelAnimationFrame(st.skRaf);const sk=st.sk;st.sk=[];
if(fly&&!still()&&sk.length){const host=sk[0].e.parentNode,hr=host.getBoundingClientRect(),r=el.getBoundingClientRect(),cx=r.left+r.width/2-hr.left-host.clientLeft,cy=r.top+r.height/2-hr.top-host.clientTop;
/* each pane is drawn toward the centre of the held row (where the bubble forms), shrinking into it */
sk.forEach((L,j)=>{const e=L.e;e.getAnimations().forEach(a=>a.cancel());const w=e.offsetWidth,h=e.offsetHeight,t0=e.style.translate||'0px 0px';
e.animate([{translate:t0,rotate:e.style.rotate||'0deg',scale:'1',opacity:1},{translate:(cx-w/2).toFixed(1)+'px '+(cy-h/2).toFixed(1)+'px',rotate:'0deg',scale:'.12',opacity:0}],{duration:230,delay:j*30,easing:'cubic-bezier(.55,0,.35,1)',fill:'forwards'}).onfinish=()=>e.remove()})}
else sk.forEach(L=>L.e.remove())};
/* the stack behind a held group: up to two full task-shaped glass panes that trail the held row on springs and follow its tilt a beat later,
   the same feel as dragging several files (it stays light no matter how many are selected) */
const mkStack=total=>{
killStack();
const n=Math.min(2,(total||1)-1);if(n<1||still())return;
const host=el.closest('.g')||$('gn'),r0=el.getBoundingClientRect();
for(let i=n;i>=1;i--){const e=el0('div','stkg');host.append(e);st.sk.push({e,i,x:r0.left,y:r0.top,rot:0});
e.animate([{scale:'.6',opacity:0},{scale:'1',opacity:1}],{duration:260,delay:40+(i-1)*40,easing:'cubic-bezier(.3,1.5,.5,1)',fill:'backwards'})}
const K=[0,.3,.22],KR=[0,.16,.1],BASE=[0,.9,-.7];
const tick=()=>{
if(!st.sk.length)return;
const host=st.sk[0].e.parentNode,hr=host.getBoundingClientRect(),r=el.getBoundingClientRect();
/* the row's bounding box grows as it tilts, so take the untilted size back out of it; the centre is the same either way */
const deg=parseFloat(el.style.rotate)||0,q=Math.abs(deg)*Math.PI/180,w0=el.offsetWidth,h0=el.offsetHeight,sc=r.width/Math.max(1,w0*Math.cos(q)+h0*Math.sin(q)),w=w0*sc,h=h0*sc,left=r.left+(r.width-w)/2,top=r.top+(r.height-h)/2;
st.sk.forEach(L=>{
const tx=left+L.i*4,ty=top+L.i*6,a=fk(K[L.i]);
L.x+=(tx-L.x)*a;L.y+=(ty-L.y)*a;
L.rot+=(BASE[L.i]+deg-L.rot)*fk(KR[L.i]);
const e=L.e;
e.style.width=w.toFixed(1)+'px';e.style.height=h.toFixed(1)+'px';
e.style.translate=(L.x-hr.left-host.clientLeft).toFixed(1)+'px '+(L.y-hr.top-host.clientTop).toFixed(1)+'px';e.style.rotate=L.rot.toFixed(2)+'deg'
});
st.skRaf=requestAnimationFrame(tick)};
st.skRaf=requestAnimationFrame(tick)
};
/* a little sideways give, growing toward the panel edges: the hint that the task can be pulled out */
const wig=()=>{
if(!st.on||st.tok)return;
const z=o.zone?o.zone().getBoundingClientRect():null;
let t=0;
if(z){const p=Math.max(-1,Math.min(1,(st.x-(z.left+z.right)/2)/(z.width/2)));t=p*p*p*26}
t+=Math.max(-7,Math.min(7,(st.x-st.x0)*.05));
t=Math.max(-28,Math.min(28,t));
st.wx+=(t-st.wx)*fk(.2);
el.style.translate=st.wx.toFixed(2)+'px 0';el.style.rotate=(st.wx*.1).toFixed(2)+'deg';
st.wr=requestAnimationFrame(wig)};
const cellAt=(x,y)=>{const t=document.elementFromPoint(x,y);return t&&t.closest?t.closest('#cal button[data-d]'):null};
const arrowAt=(x,y)=>{const t=document.elementFromPoint(x,y);return t&&t.closest?t.closest('#prev,#next,#tod'):null};
/* holding the bubble on the calendar's up/down arrow turns the month after a short pause, then keeps turning slowly */
const flipHold=b=>{if(st.fb===b){if(b&&b.id==='tod'&&st.tc&&st.tc.isConnected)hot(st.tc);return}if(st.fb){st.fb.classList.remove('holdflip');clearTimeout(st.ft)}st.fb=b;st.tc=null;if(!b)return;b.classList.add('holdflip');haptic('tick');
if(b.id==='tod'){st.tc=window.calToday?window.calToday():null;if(st.tc)hot(st.tc);return}
const go=()=>{if(st.fb!==b||!st.tok)return;if(b.onclick)b.onclick();haptic('thwip');if(!still())b.animate([{scale:'1.1'},{scale:'.92'},{scale:'1.1'}],{duration:260,easing:'cubic-bezier(.3,1.4,.5,1)'});st.ft=setTimeout(go,750)};st.ft=setTimeout(go,550)};
const hot=c=>{if(st.hot===c)return;if(st.hot)st.hot.classList.remove('drop');st.hot=c;if(c){haptic('tick');c.style.setProperty('--dc',st.col);c.classList.add('drop')}};
const ctr=r=>[r.left+r.width/2,r.top+r.height/2];
const place0=(x,y)=>'translate('+x+'px,'+y+'px) translate(-50%,-50%)';
/* every row that travels: the selected tasks plus the subtasks of any selected parent */
const rowsOf=()=>st.grp?[...root.querySelectorAll('.task')].filter(r=>st.grp.includes(r._k)||(r._k.p!=null&&st.grp.some(g=>g.i!=null&&g.i===r._k.p&&g.d===r._k.d))):[el];
const dim=v=>rowsOf().forEach(r=>{r.style.opacity=v;r.style.visibility=v==='0'?'hidden':''});
const EASE='cubic-bezier(.22,.9,.28,1)';
const killSg=()=>{st.sg.forEach(x=>x.remove());st.sg=[]};
const clearEx=()=>{st.ex.forEach(x=>x.g.remove());st.ex=[]};
const colOf=k=>(cats.find(x=>x.id===k.c)||cat0()).color;
const mkTok=(label,color,r,rad,sh)=>{
const g=el0('div','tok'),pl=icon('plus');pl.classList.add('tp');
g.style.setProperty('--cbg',color);g.append(el0('span','tc'),el0('span','tl',label),pl);
g.style.width=r.width+'px';g.style.height=r.height+'px';g.style.borderRadius=rad;g.style.cornerShape=sh||'round';return g
};
const loop=()=>{
if(!st.g)return;
{const a=fk(.34);st.cx+=(st.x-st.cx)*a;st.cy+=(st.y-st.cy)*a}st.g.style.transform=place0(st.cx,st.cy);
const now=performance.now();
st.ex.forEach((x,i)=>{
if(now<x.t0)return;
const k=fk(Math.min(.5,.32+i*.03));
x.x+=(st.cx-x.x)*k;x.y+=(st.cy-x.y)*k;
const d=Math.hypot(st.cx-x.x,st.cy-x.y);
x.o+=((now<x.t0+200?1:Math.max(0,Math.min(1,(d-4)/30)))-x.o)*fk(.4);
x.g.style.transform=place0(x.x,x.y);x.g.style.opacity=x.o.toFixed(3)
});
st.raf=requestAnimationFrame(loop)};
/* glass <-> colour: the colour layer fades while the label and plus swap places */
const layers=(g,toCircle,ms,d0)=>{
const D=d0||0;
const q=(c,a,b,dur,delay)=>g.querySelector(c).animate([{opacity:a},{opacity:b}],{duration:dur,delay:D+(delay||0),fill:'forwards',easing:'ease'});
q('.tc',toCircle?0:1,toCircle?1:0,ms);
q('.tl',toCircle?1:0,toCircle?0:1,toCircle?ms*.5:ms*.6,toCircle?0:ms*.3);
q('.tp',toCircle?0:1,toCircle?1:0,toCircle?ms*.6:ms*.4,toCircle?ms*.35:0);
const n=g.querySelector('.tn');if(n)q('.tn',toCircle?0:1,toCircle?1:0,ms*.6,toCircle?ms*.4:0)
};
const enterTok=()=>{
killStack(true);cancelAnimationFrame(st.wr);el.style.translate='';el.style.rotate='';st.wx=0;
st.gen++;killSg();clearEx();
const ks=st.grp||[el._k],r=el.getBoundingClientRect(),rows=st.grp?rowsOf():[],total=st.grp?rows.length:1+st.pre.length;
const cols=[...new Set(ks.map(colOf))];
st.tok=true;st.col=cols.length===1?cols[0]:'#8794a8';
const cbg=cols.length===1?cols[0]:'conic-gradient(from 210deg,'+cols.concat(cols[0]).join(',')+')';
const rad=getComputedStyle(el).borderRadius,sh=shapeOf(el),size=st.grp?'52px':'46px';
const g=mkTok(st.grp?total+' tasks':ks[0].t,cbg,r,rad,sh);
if(total>1)g.append(el0('span','tn',total));
[st.cx,st.cy]=ctr(r);g.style.transform=place0(st.cx,st.cy);
/* the other selected rows, or the subtasks, ride along: each one becomes a bubble and joins the main one */
const extra=[];
if(!st.grp)st.pre.forEach(p=>extra.push({row:null,r:{left:r.left+p.dx,top:r.top+p.dy,width:p.w,height:p.h},k:p.k,rad:p.rad,sh:p.sh}));
extra.forEach((x,i)=>{
x.g=mkTok(x.k.t,colOf(x.k),x.r,x.rad,x.sh);x.g.classList.add('sec');
x.x=x.r.left+x.r.width/2;x.y=x.r.top+x.r.height/2;x.o=1;x.t0=performance.now()+40+i*45;
x.g.style.transform=place0(x.x,x.y);$('gn').append(x.g)
});
st.ex=extra;
$('gn').append(g);st.g=g;dim('0');
if(!still()){
g.animate([{width:r.width+'px',height:r.height+'px',borderRadius:rad,cornerShape:sh},{width:size,height:size,borderRadius:'50%',cornerShape:'round'}],{duration:280,easing:EASE,fill:'forwards'});layers(g,true,260);
st.ex.forEach((x,i)=>{const d=40+i*45;x.g.animate([{width:x.r.width+'px',height:x.r.height+'px',borderRadius:x.rad,cornerShape:x.sh||'round'},{width:size,height:size,borderRadius:'50%',cornerShape:'round'}],{duration:300,delay:d,easing:EASE,fill:'forwards'});layers(x.g,true,280,d)})
}else{
clearEx();
g.style.width=g.style.height=size;g.style.borderRadius='50%';g.style.cornerShape='round';g.querySelector('.tc').style.opacity=1;g.querySelector('.tl').style.opacity=0;g.querySelector('.tp').style.opacity=1;const n=g.querySelector('.tn');if(n)n.style.opacity=1}
st.raf=requestAnimationFrame(loop)
};
/* turn the token back into a glass row, gliding to wherever the row currently is */
const settle=(rectFn,then)=>{
const g=st.g,exs=st.ex;st.g=null;st.ex=[];cancelAnimationFrame(st.raf);hot(null);flipHold(null);killSg();
const gen=++st.gen;
if(!g||still()){if(g)g.remove();exs.forEach(x=>x.g.remove());dim('');then();return}
st.sg=[g,...exs.map(x=>x.g)];
const gr=g.getBoundingClientRect(),t0=rectFn(),ms=280,rad=getComputedStyle(el).borderRadius,sh=shapeOf(el),size=st.grp?'52px':'46px';
let cx=st.cx,cy=st.cy,shown=true;dim('');
g.animate([{width:gr.width+'px',height:gr.height+'px',borderRadius:'50%',cornerShape:'round',opacity:1},{width:t0.width+'px',height:t0.height+'px',borderRadius:rad,cornerShape:sh,opacity:0}],{duration:160,easing:EASE,fill:'forwards'});
exs.forEach((x,i)=>{
if(x.row){
const rr=x.row.getBoundingClientRect(),d=i*25;
x.g.animate([{opacity:x.o},{opacity:1}],{duration:120,fill:'forwards'});
x.g.animate([{width:size,height:size,borderRadius:'50%',cornerShape:'round'},{width:rr.width+'px',height:rr.height+'px',borderRadius:x.rad,cornerShape:x.sh||'round'}],{duration:ms,delay:d,easing:EASE,fill:'forwards'});
layers(x.g,false,ms,d)
}else x.g.animate([{opacity:x.o},{opacity:0}],{duration:150,fill:'forwards'})
});
const total=ms+exs.length*25,t=performance.now();
const step=now=>{
if(gen!==st.gen)return;
const k=Math.min(1,(now-t)/total),[tx,ty]=ctr(rectFn());
{const a=fk(.45);cx+=(tx-cx)*a;cy+=(ty-cy)*a}g.style.transform=place0(cx,cy);
exs.forEach(x=>{
if(x.row){const [ax,ay]=ctr(x.row.getBoundingClientRect());const a=fk(.35);x.x+=(ax-x.x)*a;x.y+=(ay-x.y)*a}else{const a=fk(.4);x.x+=(cx-x.x)*a;x.y+=(cy-x.y)*a}
x.g.style.transform=place0(x.x,x.y)
});
if(k>.5&&!shown){shown=true;dim('')}
if(k<1)requestAnimationFrame(step);else{killSg();dim('');then()}
};
requestAnimationFrame(step)
};
const leaveTok=()=>{st.tok=false;place();settle(()=>el.getBoundingClientRect(),()=>{});mkStack(st.grp?st.gr.length:1+st.pre.length);cancelAnimationFrame(st.wr);st.wr=requestAnimationFrame(wig)};
const block=ev=>{if(st.on||st.wait)ev.preventDefault()};
const stop=()=>{
document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',up);document.removeEventListener('touchmove',block);
clearTimeout(st.timer);clearTimeout(st.dw);cancelAnimationFrame(st.wr);try{document.documentElement.releasePointerCapture(e.pointerId)}catch(_){}
};
const setNest=T=>{if(st.nest===T)return;if(st.nest)st.nest.classList.remove('nesting');st.nest=T;if(T){T.classList.add('nesting');haptic('select')}el.style.scale=T?'.93':'1.03'};
const abort=()=>{stop();setNest(null);st.gen++;killSg();if(st.g){st.g.remove();st.g=null;cancelAnimationFrame(st.raf)}clearEx();hot(null);flipHold(null);dim('');st.gr.forEach(r=>{if(r!==el){r.getAnimations().forEach(a=>a.cancel());r.style.overflow='';r.style.pointerEvents='';r.style.display='';r.classList.remove('stkh')}});el.querySelectorAll('.stn').forEach(x=>x.remove());killStack();el.style.translate='';el.style.rotate='';swallow=false;sorting=false;document.documentElement.classList.remove('dragging')};
function move(ev){
if(ev.pointerId!==e.pointerId)return;
st.x=ev.clientX;st.y=ev.clientY;
if(!st.on){
const d=Math.hypot(st.x-st.x0,st.y-st.y0);
if(st.wait){if(d>8)abort();return}
if(d<5)return;
begin()
}
if(o.zone){
const z=o.zone().getBoundingClientRect(),m=14,out=st.x<z.left-m||st.x>z.right+m||st.y<z.top-m||st.y>z.bottom+m,deep=st.x>z.left+8&&st.x<z.right-8&&st.y>z.top+8&&st.y<z.bottom-8;
if(!st.tok&&out){setNest(null);clearTimeout(st.dw);st.cand=null;enterTok()}
else if(st.tok&&deep){leaveTok();if(!place())abort();return}
if(st.tok){const ar=arrowAt(st.x,st.y);if(!ar)hot(cellAt(st.x,st.y));else if(ar.id!=='tod')hot(null);flipHold(ar);return}
}
if(!place()){abort();return}
if(o.moved)o.moved(el,st.grp);
if(o.nestAt){
const T=o.nestAt(el,st.y-el.offsetParent.getBoundingClientRect().top,st.grp);
if(T!==st.cand){st.cand=T;clearTimeout(st.dw);setNest(null);if(T)st.dw=setTimeout(()=>{if(st.cand===T)setNest(T)},150)}
}
}
function up(ev){
if(ev.pointerId!==e.pointerId)return;
stop();
if(!st.on){sorting=false;return}
setTimeout(()=>{swallow=false},80);
document.documentElement.classList.remove('dragging');
let fromTok=false;
if(st.tok){
const cell=cellAt(st.x,st.y)||(st.fb&&st.fb.id==='tod'&&st.tc&&st.tc.isConnected?st.tc:null),d=cell&&cell.dataset.d,ks=st.grp||[el._k];
el.style.transition='none';el.style.scale='1';
if(cell&&o.drop&&ks.some(k=>k.d!==d)){
const g=st.g,exs=st.ex,cr=cell.getBoundingClientRect(),[tx,ty]=ctr(cr),grp=st.grp;st.g=null;st.ex=[];cancelAnimationFrame(st.raf);
hot(null);flipHold(null);
const land=()=>{if(g)g.remove();exs.forEach(x=>x.g.remove());sorting=false;o.drop(el,d,grp)};
if(!g||still()){land();return}
const fly=(g0,delay)=>{const gr=g0.getBoundingClientRect();return g0.animate([{transform:place0(gr.left+gr.width/2,gr.top+gr.height/2),width:gr.width+'px',height:gr.height+'px',opacity:g0.style.opacity||1},{transform:place0(tx,ty),width:'16px',height:'16px',opacity:.1}],{duration:270,delay,easing:'cubic-bezier(.5,0,.3,1)',fill:'forwards'})};
exs.forEach((x,i)=>fly(x.g,i*20));
const a=fly(g,0);
a.onfinish=a.oncancel=land;
return}
/* let go over nothing: the ghost is gone at once and the row is simply back */
st.gen++;killSg();if(st.g){st.g.remove();st.g=null}clearEx();cancelAnimationFrame(st.raf);hot(null);flipHold(null);dim('');st.tok=false;fromTok=true
}else if(st.sg.length){st.gen++;killSg();dim('')}
if(st.nest&&o.nest&&el.isConnected){const T=st.nest;clearTimeout(st.dw);st.nest=null;T.classList.remove('nesting');el.style.scale='1';sorting=false;killStack(true);el.style.translate='';el.style.rotate='';st.gr.forEach(r=>{if(r!==el){r.getAnimations().forEach(a=>a.cancel());r.style.overflow='';r.style.pointerEvents='';r.style.display='';r.classList.remove('stkh')}});o.nest(el,T,st.grp);return}
if(!el.isConnected||(!fromTok&&!place())){sorting=false;killStack();return}
const rest=st.gr.filter(r=>r!==el&&r.isConnected);
const tidy=()=>{['transform','transition','scale','willChange','zIndex','translate','rotate'].forEach(k=>el.style[k]='');el.classList.remove('lifting');el.querySelectorAll('.stn').forEach(x=>x.remove());rest.forEach(r=>{r.style.overflow='';r.style.pointerEvents='';r.style.display='';r.classList.remove('stkh')});sorting=false;if(el.isConnected)o.done(el)};
const wx=st.wx;st.wx=0;if(el.dataset.kids&&!still())el.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.6)'}],{pseudoElement:'::after',duration:140,easing:'ease-in',fill:'forwards'});
/* let go: the lift plays backwards, the row sinks back down and its shadow fades as it glides into place */
const sh1=getComputedStyle(el).boxShadow;
el.style.transition='none';el.style.scale='1';el.style.translate='';el.style.rotate='';
el.classList.remove('lifting');killStack(true);el.querySelectorAll('.stn').forEach(x=>x.remove());el.style.zIndex='3';
if(st.grp){
/* the whole stack is set down together, in its original order */
let after=el.nextElementSibling;while(after&&st.gr.includes(after))after=after.nextElementSibling;
st.gr.forEach(r=>{if(r.isConnected)root.insertBefore(r,after)})
}
/* a subtask that becomes a task of its own takes its full size as it lands, not after the list is redrawn */
const freed=o.frees?o.frees(el):[],from=freed.includes(el)&&!still()?sizeOf(el):null;
freed.forEach(r=>r.classList.remove('sub'));
if(from)growRow(el,from);
if(still()){tidy();return}
/* the other selected tasks, or the subtasks of the one you held, open up as it lands. The list is only redrawn when both are done */
let left=2;const landed=()=>{if(!--left)tidy()};
const folded=st.grp?rest:[...root.children].filter(c=>c.classList.contains('tucked'));
unfoldRows(folded,fromTok?0:new DOMMatrix(getComputedStyle(el).transform).m42,landed);
const a=el.animate([{transform:el.style.transform||'none',translate:wx.toFixed(1)+'px 0',rotate:(wx*.1).toFixed(2)+'deg',opacity:fromTok?0:1},{transform:'none',translate:'0px 0',rotate:'0deg',opacity:1}],{duration:240,easing:'cubic-bezier(.25,1.2,.4,1)'});
if(!fromTok){const sh0=getComputedStyle(el).boxShadow;el.animate([{scale:'1.03',boxShadow:sh1},{scale:'.985',offset:.55},{scale:'1',boxShadow:sh0}],{duration:300,easing:'cubic-bezier(.3,.6,.4,1)'})}
el.style.transform='none';
{let over=false;a.onfinish=a.oncancel=()=>{if(!over){over=true;landed()}}}
}
document.addEventListener('pointermove',move);document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);
if(touch)document.addEventListener('touchmove',block,{passive:false});
if(st.wait)st.timer=setTimeout(()=>{st.wait=false;if(!el.isConnected){abort();return}begin();if(!place())abort()},280)
})
}
/* the parent each listed task ends up with (null: a task of its own) once `row` is let go where it is now */
function parentsAt(row){
const m=new Map();let top=null;
[...$('list').children].forEach(c=>{
if(c.classList.contains('chead')){top=null;return}
const k=c._k;if(!k||c.classList.contains('tucked'))return;
let p=k.p;
if(p!=null&&!(top&&top.i===p)){
/* a subtask let go in between another task's subtasks joins them; anywhere else it becomes a task of its own */
const n=c.nextElementSibling;
p=c===row&&top&&top.i!=null&&n&&n._k&&n._k.p===top.i?top.i:null
}
if(p==null)top=k;
m.set(k,p)
});
return m
}
/* tasks: drag any task, even into another category */
sortable($('list'),{
zone:()=>$('list').closest('.g'),
group:row=>selTasks.size>1&&selTasks.has(row._k)?[...selTasks]:null,
begin:row=>{
const k=row._k;if(k.i==null)return;
const rows=[...$('list').children].filter(r=>r._k&&r.classList.contains('sub')&&r._k.p===k.i);if(!rows.length)return;
row.dataset.kids=rows.length;if(!still())row.animate([{opacity:0,transform:'scale(.4)'},{opacity:1,transform:'none'}],{pseudoElement:'::after',duration:300,delay:80,easing:'cubic-bezier(.3,1.5,.5,1)',fill:'backwards'});
rows.forEach((r,i)=>{r.classList.add('tucked');r.style.overflow='hidden';r.style.pointerEvents='none';if(still())r.style.display='none';else r.animate([{height:r.offsetHeight+'px',minHeight:r.offsetHeight+'px',opacity:1,transform:'none'},{height:'0px',minHeight:'0px',opacity:0,transform:'translateY(-10px) scale(.96)'}],{duration:230,delay:i*20,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'})})
},
kids:row=>{
const k=row._k;if(k.i==null)return[];
const er=row.getBoundingClientRect();
return [...$('list').children].filter(r=>r._k&&r.classList.contains('sub')&&r._k.p===k.i).map(r=>{const q=r.getBoundingClientRect();return{k:r._k,dx:q.left-er.left,dy:q.top-er.top,w:q.width,h:q.height,rad:getComputedStyle(r).borderRadius,sh:shapeOf(r)}})
},
moved:(row,grp)=>{if(simple)return;let h=row.previousElementSibling;while(h&&!h.classList.contains('chead'))h=h.previousElementSibling;const c=h&&cats.find(x=>x.id===Number(h.dataset.cid));if(!c)return;
const rows=grp?[...$('list').children].filter(r=>r._k&&grp.includes(r._k)):[row];rows.forEach(r=>{const x=r.querySelector('input.ck,.evt');if(x&&x.style.getPropertyValue('--c')!==c.color)x.style.setProperty('--c',c.color)})},
nestAt:(row,py,grp)=>{
if(simple&&stab==='starred')return null;
if(!grp&&subsOf(row._k).length)return null;
for(const n of $('list').children){
if(n===row||!n._k||(grp&&grp.includes(n._k))||n.classList.contains('stkh')||n.classList.contains('tucked')||n.classList.contains('sub')||(row._k.p!=null&&n._k.i===row._k.p))continue;
const t=n.offsetTop,h=n.offsetHeight;if(py>=t+h*.3&&py<=t+h*.7)return n
}
return null
},
nest:(row,T,grp)=>{
const ks=grp||[row._k],t=T._k,par=(t.p!=null?byId(t.p):null)||t;
if(ks.includes(par)){draw();return}
if(par.i==null)par.i=uid++;
const moving=[];ks.forEach(k=>{[k,...(k.i==null?[]:tasks.filter(x=>x.p===k.i))].forEach(x=>{if(!moving.includes(x))moving.push(x)})});
moving.forEach(x=>{x.p=par.i;x.c=par.c;x.d=par.d});
tasks=tasks.filter(x=>!moving.includes(x)).concat(moving);
selTasks.clear();
flipped($('list'),KEYL,draw);save()
},
drop:(row,d,grp)=>{const ks=relocate(grp||[row._k],d);tasks=tasks.filter(x=>!ks.includes(x)).concat(ks);selTasks.clear();flipped($('list'),KEYL,draw);save();
const cell=$('cal').querySelector('[data-d="'+d+'"]');if(cell&&!still())cell.animate([{transform:'scale(1)'},{transform:'scale(1.28)',offset:.4},{transform:'scale(1)'}],{duration:420,easing:'ease-out'})},
pick:t=>{const r=t.closest('.task');return r&&r._k&&!t.closest('button,input')?r:null},
slot:(el,top,bottom,py,grp)=>{
const L=$('list'),sibs=[...L.children].filter(c=>c!==el&&!c.classList.contains('tucked')&&!c.classList.contains('stkh'));
let i;
if(el.dataset.kids){
/* a task holding subtasks can't be nested, so it trades places with whole tasks (each with its own subtasks) at their middle */
i=sibs.length;
for(let a=0;a<sibs.length;){
let b=a+1;while(sibs[b]&&sibs[b].classList.contains('sub'))b++;
const t=sibs[a].offsetTop,z=sibs[b-1].offsetTop+sibs[b-1].offsetHeight;
if(py<(t+z)/2){i=a;break}
a=b
}
i=Math.max(1,i)
}else i=Math.max(1,scanP(sibs,el,py));
if(grp||!el.classList.contains('sub'))while(sibs[i]&&sibs[i].classList.contains('sub'))i++;
return sibs[i]||null
},
frees:row=>{const m=parentsAt(row);return [...$('list').children].filter(c=>c.classList.contains('sub')&&m.has(c._k)&&m.get(c._k)==null)},
done:row=>{
const order=[],ps=parentsAt(row);let cat=null;
[...$('list').children].forEach(c=>{
if(c.classList.contains('chead')){cat=Number(c.dataset.cid);return}
const k=c._k;if(!k)return;
if(c.classList.contains('tucked')){order.push(k);return}
if(k.p!=null)k.p=ps.get(k);
if(!simple)k.c=cat;
order.push(k)
});
tasks=tasks.filter(k=>!order.includes(k)).concat(order);
if(!simple)order.forEach(k=>{const rp=repOf(k);if(rp&&rp.c!==k.c&&k.p==null){const was=rp.c;rp.c=k.c;tasks.forEach(t=>{if(t!==k&&t.rid===rp.id&&t.rd>k.rd&&!t.done&&t.c===was&&t.p==null)t.c=k.c})}});
fixSubs();draw();keepHover();save()
}
});
/* categories: only inside the category menu, by their grip */
sortable($('ed'),{
instant:true,
pick:t=>{const g=t.closest('.grip');return g?g.closest('.cg'):null},
slot:(el,top,bottom)=>{const E=$('ed'),gs=[...E.children].filter(c=>c!==el&&c.classList.contains('cg')),i=scan(gs,el,top,bottom);return gs[i]||E.querySelector(':scope > input.add')},
done:()=>{
const ids=[...$('ed').children].filter(c=>c.classList.contains('cg')).map(c=>Number(c.dataset.cid));
cats=ids.map(id=>cats.find(c=>c.id===id)).filter(Boolean);
flipped($('list'),KEYL,list);editor();save()
}
});
/* keyboard: Alt + Up / Down moves a task within its category */
function moveTask(k,dir){
const sub=isSub(k),same=tasks.filter(o=>o.d===k.d&&(simple||o.c===k.c)&&(sub?o.p===k.p:!isSub(o))),o=same[same.indexOf(k)+dir];if(!o)return;
const a=tasks.indexOf(k),b=tasks.indexOf(o);[tasks[a],tasks[b]]=[tasks[b],tasks[a]];
flipped($('list'),KEYL,list);
const row=[...$('list').querySelectorAll('.task')].find(x=>x._k===k);if(row)row.querySelector('.tx').focus({preventScroll:true});
save()
}
const fadeOut=(e,then)=>{if(!e||still()){then();return}e.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.92)'}],{duration:170,easing:'ease-in'}).onfinish=then};
function move(s){view.setMonth(view.getMonth()+s);cal();anim($('cal'),s>0?'fromB':'fromT')}
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
$('tod').onclick=()=>{view=new Date(now.getFullYear(),now.getMonth(),1);sel=iso(now);draw();anim($('cal'),'up')};
window.calToday=()=>{const n=new Date(),v=new Date(n.getFullYear(),n.getMonth(),1);if(v.getTime()!==view.getTime()){const s=v>view?1:-1;view=v;cal();anim($('cal'),s>0?'fromB':'fromT')}return $('cal').querySelector('button[data-d="'+iso(n)+'"]')};
$('calBox').addEventListener('wheel',e=>{e.preventDefault();const t=Date.now();if(Math.abs(e.deltaY)>8&&t-last>500){last=t;move(e.deltaY>0?1:-1)}},{passive:false});
let startX=0;
$('cal').addEventListener('touchstart',e=>{startX=e.touches[0].clientX;startY=e.touches[0].clientY},{passive:true});
$('cal').addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-startX,dy=e.changedTouches[0].clientY-startY;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)move(dx<0?1:-1)});
