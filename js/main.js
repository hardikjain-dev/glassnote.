/* lens warp: bends whatever sits behind the rim of each panel (Chromium browsers only) */
const canWarp=/Chrome\//.test(navigator.userAgent)&&!matchMedia('(pointer:coarse)').matches;
const lenses=new Map();
let lensRef=0,lensId=0,lensSvg=null;
/* the refraction map, modelled on a real glass slab: a flat middle and a rounded (squircle) rim.
   Each point on the rim bends light by Snell's law (glass n=1.5), so the bend is strongest at the edge,
   eases off smoothly and is exactly zero once the rim ends. Only the rim is computed: four corner tiles
   and four one-pixel edge strips that the filter stretches, cached by corner shape and shared by every panel. */
const LB=34,LRAMP=3;
const lensLUT=(()=>{const n=512,o=new Float32Array(n+1),dev=t=>{const u=1-t,b=1-u*u*u*u;if(b<=0)return Math.PI/2-Math.asin(1/1.5);
const sl=Math.pow(b,-.75)*u*u*u,th=Math.atan(sl);return th-Math.asin(Math.sin(th)/1.5)},m=Math.tan(dev(0));
for(let i=0;i<=n;i++)o[i]=Math.tan(dev(i/n))/m;return o})();
function lensP(dist,B){if(dist<=0)return 0;const t=dist/B;if(t>=1)return 0;const f=t*512,i=f|0,v=lensLUT[i]+(lensLUT[Math.min(512,i+1)]-lensLUT[i])*(f-i);
const rr=Math.min(1,dist/LRAMP);return v*rr*rr*(3-2*rr)}
function lensPx(d,o,vx,vy){d[o]=Math.round(128+127*Math.max(-1,Math.min(1,vx)));d[o+1]=Math.round(128+127*Math.max(-1,Math.min(1,vy)));d[o+2]=128;d[o+3]=255}
/* a w x h block of the map for a rounded rect of size W x H, radius r, starting at (ox,oy).
   n is the corner's superellipse exponent: 2 is a circle, about 2.46 our smooth corners (see theme.css) */
function lensBlock(W,H,r,B,ox,oy,w,h,n=2){
const c=document.createElement('canvas');c.width=w;c.height=h;const x2=c.getContext('2d'),img=x2.createImageData(w,h),d=img.data,hw=W/2,hh=H/2;
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
const px=ox+x+.5-hw,py=oy+y+.5-hh,qx=Math.abs(px)-(hw-r),qy=Math.abs(py)-(hh-r);
let dist,nx=0,ny=0;
if(qx>0&&qy>0){const l=n===2?Math.hypot(qx,qy):Math.pow(Math.pow(qx,n)+Math.pow(qy,n),1/n),gx=Math.pow(qx,n-1),gy=Math.pow(qy,n-1),gl=Math.hypot(gx,gy)||1;dist=r-l;nx=gx/gl;ny=gy/gl}else if(qx>qy){dist=r-qx;nx=1}else{dist=r-qy;ny=1}
const k=lensP(dist,B);lensPx(d,(y*w+x)*4,-Math.sign(px)*nx*k,-Math.sign(py)*ny*k)}
x2.putImageData(img,0,0);return c.toDataURL()}
const lensTiles=new Map();
function lensParts(w,h,r,n=2){
const B=Math.min(LB,w/2,h/2),C=Math.ceil(Math.max(r,B))+1;
if(w<2*C+2||h<2*C+2)return [{href:lensBlock(w,h,r,B,0,0,w,h,n),x:0,y:0,w,h}];
const key=r.toFixed(1)+'/'+B.toFixed(1)+'/'+n.toFixed(2);let T=lensTiles.get(key);
if(!T){const S=4*C+4;/* a stand-in rect big enough that each tile sees only its own corner and edge */
T={tl:lensBlock(S,S,r,B,0,0,C,C,n),tr:lensBlock(S,S,r,B,S-C,0,C,C,n),bl:lensBlock(S,S,r,B,0,S-C,C,C,n),br:lensBlock(S,S,r,B,S-C,S-C,C,C,n),
t:lensBlock(S,S,r,B,2*C,0,1,C,n),b:lensBlock(S,S,r,B,2*C,S-C,1,C,n),l:lensBlock(S,S,r,B,0,2*C,C,1,n),r:lensBlock(S,S,r,B,S-C,2*C,C,1,n)};
lensTiles.set(key,T)}
return [{href:T.tl,x:0,y:0,w:C,h:C},{href:T.tr,x:w-C,y:0,w:C,h:C},{href:T.bl,x:0,y:h-C,w:C,h:C},{href:T.br,x:w-C,y:h-C,w:C,h:C},
{href:T.t,x:C,y:0,w:w-2*C,h:C},{href:T.b,x:C,y:h-C,w:w-2*C,h:C},{href:T.l,x:0,y:C,w:C,h:h-2*C},{href:T.r,x:w-C,y:C,w:C,h:h-2*C}]
}
/* the page's own panels only ever sit over the page background. Unless that is a picture, it is one smooth wash of color, where
   blurring and refracting change nothing you can see, yet the browser redid both on every frame that anything on a panel moved.
   So there they only keep the saturation (overrides.css, #gn.smoothbg). Popups pass over text, so they keep the full glass. */
const onSmooth=e=>$('gn').classList.contains('smoothbg')&&e.matches('#vT>.g,#vN>.g');
function buildLens(e){
const L=lenses.get(e);
if(!lensRef||onSmooth(e)){e.style.backdropFilter='';return}
const w=e.offsetWidth,h=e.offsetHeight;
if(!w||!h){if(L.f){L.disp.setAttribute('scale',(36*lensRef).toFixed(1));lensRegion(L,L.w,L.h);e.style.backdropFilter='url(#'+L.id+') blur(var(--blur)) saturate(var(--sat))'}return}
if(L.w!==w||L.h!==h){
L.w=w;L.h=h;
const cs=getComputedStyle(e),r=Math.min(parseFloat(cs.borderRadius)||0,w/2,h/2),sk=/superellipse\(([\d.]+)\)/.exec(cs.cornerShape||''),n=sk?Math.pow(2,+sk[1]):cs.cornerShape==='squircle'?4:2;
const make=(n,a)=>{const x=document.createElementNS(NS,n);for(const k in a)x.setAttribute(k,a[k]);return x};
const f=make('filter',{id:L.id,x:0,y:0,width:w,height:h,filterUnits:'userSpaceOnUse',primitiveUnits:'userSpaceOnUse','color-interpolation-filters':'sRGB'});
f.append(make('feFlood',{'flood-color':'rgb(128,128,128)','flood-opacity':1,result:'neutral'}));
f.append(make('feGaussianBlur',{in:'SourceGraphic',stdDeviation:.7,result:'pre'}));const disp=make('feDisplacementMap',{in:'pre',in2:'map',xChannelSelector:'R',yChannelSelector:'G'});
const parts=lensParts(w,h,r,n),sig=parts.map(p=>p.href.length+p.href.slice(-24)).join();
if(L.f&&L.sig===sig&&L.imgs){parts.forEach((p,n)=>{const im=L.imgs[n];im.setAttribute('x',p.x);im.setAttribute('y',p.y);im.setAttribute('width',p.w);im.setAttribute('height',p.h)})}else{
parts.forEach((p,n)=>f.append(make('feImage',{href:p.href,x:p.x,y:p.y,width:p.w,height:p.h,preserveAspectRatio:'none',result:'m'+n})));
{const mg=make('feMerge',{result:'map'});mg.append(make('feMergeNode',{in:'neutral'}));parts.forEach((p,n)=>mg.append(make('feMergeNode',{in:'m'+n})));f.append(mg)}
L.disp=disp;f.append(disp);L.imgs=[...f.querySelectorAll('feImage')];L.sig=sig;
if(L.f)L.f.replaceWith(f);else lensSvg.append(f);L.f=f}}
L.disp.setAttribute('scale',(36*lensRef).toFixed(1));
lensRegion(L,w,h);
e.style.backdropFilter='url(#'+L.id+') blur(var(--blur)) saturate(var(--sat))'
}
/* the filter region reaches past the panel by the blur's reach, so the blur never runs into an empty edge */
function lensRegion(L,w,h){const b=(parseFloat($('gn').style.getPropertyValue('--blur'))||14)*1.15,M=Math.ceil(b*2.6)+10,f=L.f;f.setAttribute('x',-M);f.setAttribute('y',-M);f.setAttribute('width',w+2*M);f.setAttribute('height',h+2*M)}
function lensOn(e){if(!canWarp||!lensRef||!lensSvg||lenses.has(e))return;lenses.set(e,{id:'lens'+(++lensId)});lensWatch.observe(e);buildLens(e)}
/* (no pause on scroll: switching the refraction off and on was the flicker) */
function lensOff(e){const L=lenses.get(e);if(!L)return;lensWatch.unobserve(e);clearTimeout(L.t);if(L.f)L.f.remove();lenses.delete(e);e.style.backdropFilter=''}
let zAnim=false;
(()=>{try{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),im=x.createImageData(128,128),d=im.data;for(let i=0;i<d.length;i+=4){const v=Math.random()*255|0;d[i]=d[i+1]=d[i+2]=v;d[i+3]=3}x.putImageData(im,0,0);document.getElementById('gn').style.setProperty('--grain','url('+c.toDataURL()+')')}catch(e){}})();
const lensWatch=new ResizeObserver(list=>list.forEach(({target})=>{const L=lenses.get(target);if(!L||zAnim)return;clearTimeout(L.t);buildLens(target)}));
let sliding=false;/* the clearness slider is moving */
function warp(ref){
if(!canWarp)return;
lensRef=ref<.02?0:ref;
if(!lensSvg){
lensSvg=document.createElementNS(NS,'svg');lensSvg.setAttribute('width','0');lensSvg.setAttribute('height','0');lensSvg.setAttribute('aria-hidden','true');lensSvg.style.position='absolute';$('gn').append(lensSvg);
document.querySelectorAll('#gn .g').forEach(e=>{lenses.set(e,{id:'lens'+(++lensId)});lensWatch.observe(e)})}
if(sliding){/* mid-slide only a visible refracting panel (settings) needs its new strength; the rest catch up once, when the slide ends */
lenses.forEach((L,e)=>{if(L.f&&L.w&&lensRef&&!onSmooth(e)&&(e.id!=='set'||setOpen)){L.disp.setAttribute('scale',(36*lensRef).toFixed(1));lensRegion(L,L.w,L.h)}});return}
lenses.forEach((L,e)=>buildLens(e));
(window.requestIdleCallback||setTimeout)(prebuildHidden,{timeout:1500})
}
/* the tab that is not showing gets its glass ready now, so switching shows it instantly */
/* paint the settings glass once, invisibly, so the first real open has nothing left to prepare */
function warmSet(){const P=$('set');if(!P||P.dataset.warm||setOpen||P.style.display==='block')return;P.dataset.warm='1';P.style.opacity='.002';P.style.pointerEvents='none';P.style.display='block';
requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!setOpen&&!setAnim){P.style.display='none';P.style.pointerEvents=''}P.style.opacity=''}))}
setTimeout(()=>(window.requestIdleCallback||setTimeout)(warmSet,{timeout:2500}),1200);
function prebuildHidden(){
if(!lensRef)return;
{const P=$('set');if(P&&P.style.display!=='block'&&lenses.has(P)&&!lenses.get(P).f){P.style.visibility='hidden';P.style.display='block';buildLens(P);P.style.display='none';P.style.visibility=''}}
[['vT','flex'],['vN','block']].forEach(([id,disp])=>{
const v=$(id);if(!v||v.style.display!=='none')return;
const need=[...lenses.keys()].filter(e=>v.contains(e)&&!lenses.get(e).f&&!onSmooth(e));if(!need.length)return;
v.style.visibility='hidden';v.style.display=disp;
need.forEach(e=>buildLens(e));
v.style.display='none';v.style.visibility=''
})
}
const T=[0,.25,.4,.55,.7,.85,1],BL=[36,22,13,7,4,2.4,1.5];
let pos=1,level=1,raf=0;
/* the logo's shimmer is a specular highlight, and its shape follows the glass like real light does:
   smooth, clear glass gives a thin, hard, bright streak (with faint warm and cool dispersion fringes and a weaker second streak);
   frosted glass scatters the same light into a broad, soft, dimmer lobe. t: 0 frosted ... 1 clear */
function glintFor(t){
const G=document.getElementById('glint');if(!G)return;
const r=Math.max(0,Math.min(1,1-(t-.25)/.75)),L=(a,b)=>a+(b-a)*r,pk=dark?L(.95,.4):L(1,.5);
const w=L(.05,.22),f=w*L(.9,.4),fo=L(.5,0),c=.5,s=c+w+f+.05,sw=L(.012,.05),sp=pk*L(.45,0);
const st=[[c-w-f,'#fff',0],[c-w,'#ffe2b8',Math.max(fo,pk*r*.5)],[c-w*.35,'#fff',pk*L(.92,.8)],[c,'#fff',pk],[c+w*.35,'#fff',pk*L(.92,.8)],[c+w,'#bfe0ff',Math.max(fo,pk*r*.5)],[c+w+f,'#fff',0],[s-sw,'#fff',0],[s,'#fff',sp],[s+sw,'#fff',0]];
if(G.children.length!==st.length){G.textContent='';st.forEach(()=>G.append(document.createElementNS(NS,'stop')))}
st.forEach(([o,col,op],i)=>{const e=G.children[i];e.removeAttribute('class');e.setAttribute('offset',Math.max(0,Math.min(1,o)).toFixed(3));e.style.stopColor=col;e.style.stopOpacity=Math.max(0,Math.min(1,op)).toFixed(3)})
}
/* The eased, iPhone-like corner of the glass rim. The whole rim is one drawing of two rings, each one screen pixel wide
   (two on 2x screens), the inner one as strong as the glass is clear (bx). overrides.css cuts that drawing into corners and
   straight sides and stretches only the sides, so a corner and the line it runs into always match in width, brightness
   and position. It is an SVG, so it also stays sharp when the page is pinch-zoomed. The panel's own corner has the same
   radius and curve (--r * --sqg and --csg in theme.css), so R and N here change together with those. */
let rimKey='',rimBx=.3;
function easeRim(bx){
rimBx=bx=Math.round(bx*10)/10;
if(!CSS.supports('corner-shape','superellipse(2)')||!CSS.supports('-webkit-mask-box-image','none'))return;
const d=devicePixelRatio||1,key=d+'/'+bx;if(key===rimKey)return;rimKey=key;
const R=40,S=84,N=Math.pow(2,1.6),w=Math.max(1,Math.floor(d+.01))/d;
const ring=t=>{const r=R-t,q=[],f=v=>+v.toFixed(3);
for(let i=0;i<=24;i++){const a=i*Math.PI/48;q.push([R-r*Math.pow(Math.cos(a),2/N),R-r*Math.pow(Math.sin(a),2/N)])}
const z=[...q].reverse(),m=(l,x,y)=>l.map(p=>f(x?S-p[0]:p[0])+' '+f(y?S-p[1]:p[1]));
return 'M'+[...m(q,0,0),...m(z,1,0),...m(q,1,1),...m(z,0,1)].join('L')+'Z'};
const path=(t,u,o)=>'<path fill-rule="evenodd" fill-opacity="'+o+'" d="'+ring(t)+ring(u)+'"/>';
const p=new Image();p.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+S+'" height="'+S+'">'+/* the inner ring starts under the outer one, or a hairline showed between them */path(w/2,2*w,bx)+path(0,w,1)+'</svg>');
/* swap only once the new drawing is decoded, so the rim never blinks while the slider moves */
p.decode().then(()=>{if(key!==rimKey)return;const G=$('gn');G.style.setProperty('--rimpic','url("'+p.src+'")');G.classList.add('easerim')}).catch(()=>{})
}
addEventListener('resize',()=>easeRim(rimBx));
/* panels rise under the mouse by a whole number of screen pixels: on 125% or 150% screens 1px lands between two pixels,
   which smears the rim's thin top line into a dimmer, wider one */
function panelLift(){const d=devicePixelRatio||1;$('gn').style.setProperty('--lift',(-Math.max(1,Math.round(d))/d).toFixed(4)+'px')}
addEventListener('resize',panelLift);panelLift();
/* the logo's edges are as thick as the panels' rim: fine on frosted glass, a little heavier on clear (bx 0 to 1) */
function logoEdges(bx){
const f=document.getElementById('lg'),L=(a,b)=>(a+(b-a)*bx).toFixed(2);if(!f)return;
f.querySelector('feMorphology').setAttribute('radius',L(.5,.7));
const o=f.querySelectorAll('feOffset'),set=(e,x,y)=>{e.setAttribute('dx',x);e.setAttribute('dy',y)};
set(o[0],L(.5,.85),L(.6,1));set(o[1],-L(.5,.85),-L(.6,1));set(o[2],L(.8,1.2),L(1.2,2))
}
function paint(){
const i=Math.min(5,Math.floor(pos)),f=pos-i,lerp=a=>a[i]+(a[i+1]-a[i])*f,t=lerp(T),G=$('gn').style;
const mix=(a,b,c)=>t<=.25?a+(b-a)*(t/.25):b+(c-b)*((t-.25)/.75);
const v=dark?{p1:[.17,.09,0],p2:[.1,.03,0],btn:[.13,.07,.04],hi:[.2,.17,.11],hov:[.14,.12,.08],lf:[.26,.15,.04],mf:[.3,.26,.14]}:{p1:[.8,.55,0],p2:[.55,.22,0],btn:[.75,.55,.13],hi:[.94,.92,.38],hov:[.72,.66,.28],lf:[.84,.6,.14],mf:[.8,.78,.32]};
for(const k in v)G.setProperty('--'+k,'rgba(255,255,255,'+mix(...v[k]).toFixed(3)+')');
/* things lifted inside a panel already see the panel's own glass behind them, so they only add the difference */
G.setProperty('--lfi','rgba(255,255,255,'+Math.max(dark?.03:.06,mix(...v.lf)-mix(...v.p1)*.9).toFixed(3)+')');
const blur=lerp(BL).toFixed(1)+'px',ref=mix(.2,.3,1);
G.setProperty('--blur',blur);
G.setProperty('--fblur',(parseFloat(blur)*1.15).toFixed(1)+'px');
G.setProperty('--sat',mix(180,180,100).toFixed(0)+'%');
G.setProperty('--bx',mix(0,.3,1).toFixed(2));
easeRim(+mix(0,.3,1).toFixed(2));
logoEdges(mix(0,.3,1));
G.setProperty('--ref',ref.toFixed(2));
/* border shine: glossy (clear) glass has bright rims, frosted glass is a flatter pane with quiet ones */
G.setProperty('--bsh','rgba(255,255,255,'+(dark?mix(.07,.2,.3):mix(.32,.7,1)).toFixed(3)+')');G.setProperty('--bsm',mix(.3,.7,1).toFixed(3));
G.setProperty('--s1',(ref*(dark?.06:.34)).toFixed(3));
G.setProperty('--s2',(ref*(dark?.035:.22)).toFixed(3));
G.setProperty('--ol',(ref*(dark?0:.24)).toFixed(3));
G.setProperty('--halo',(dark?'rgba(20,22,28,':'rgba(255,255,255,')+ref.toFixed(2)+')');
glintFor(t);
$('lgt').style.floodOpacity=(dark?mix(.35,.07,0):mix(.8,.28,0)).toFixed(3);
warp(ref);
if(!sliding)thumbAt(pos)
}
function thumbAt(v){$('thumb').style.left='calc((100% - 18px) * '+(v/6)+')';$('fill').style.width='calc((100% - 18px) * '+(v/6)+' + 9px)'}
function setLevel(n){
n=Math.max(0,Math.min(6,n));if(n===level)return;level=n;$('glass').setAttribute('aria-valuenow',n+1);
cancelAnimationFrame(raf);
if(still()){pos=n;paint();return}
/* the thumb glides on its own (transform animations, so it stays smooth however busy the page is). The glass follows as often as
   this computer can manage: every step restyles the whole page, so a slow step is followed by a pause as long as the step took */
const G=$('gn'),w=slideW||(slideW=S.clientWidth),X=v=>(w-18)*v/6,from=pos,shown=slideAt?slideAt(performance.now()):pos,t0=performance.now();
slideAt=now=>shown+(n-shown)*slideEase((now-t0)/350);
if(!sliding){sliding=true;G.classList.add('sliding')}
thumbAt(n);
const o={duration:350,easing:'cubic-bezier(.33,1,.68,1)'};
slideAn.forEach(a=>a.cancel());
slideAn=[$('thumb').animate([{transform:'translateX('+(X(shown)-X(n)).toFixed(2)+'px)'},{transform:'none'}],o),
$('fill').animate([{transform:'scaleX('+((X(shown)+9)/(X(n)+9)).toFixed(4)+')'},{transform:'none'}],o)];
const step=now=>{
if(slideMark){slideNext=now+Math.min(120,Math.max(0,now-slideMark-20));slideMark=0}
const k=Math.max(0,Math.min(1,(now-t0)/350));
if(k<1){raf=requestAnimationFrame(step);if(now>=slideNext){pos=from+(n-from)*slideEase(k);paint();slideMark=now}return}
pos=n;sliding=false;slideAt=null;slideW=0;slideMark=slideNext=0;paint();G.classList.remove('sliding')};
raf=requestAnimationFrame(step)
}
let slideAt=null,slideAn=[],slideW=0,slideMark=0,slideNext=0;
const slideEase=k=>1-Math.pow(1-Math.max(0,Math.min(1,k)),3);
const S=$('glass');
let slideR=null;/* measured once per press: measuring on every move forced the restyle early */
const at=e=>{const r=slideR||(slideR=S.getBoundingClientRect());setLevel(Math.round((e.clientX-r.left-9)/(r.width-18)*6))};
S.onpointerdown=e=>{S.setPointerCapture(e.pointerId);slideR=null;at(e)};
S.onpointermove=e=>{if(S.hasPointerCapture(e.pointerId))at(e)};
S.onkeydown=e=>{const k={ArrowLeft:level-1,ArrowDown:level-1,ArrowRight:level+1,ArrowUp:level+1,Home:0,End:6}[e.key];if(k!==undefined){e.preventDefault();setLevel(k)}};
/* background: preset, custom color or your own picture */
const WALL='glassnote-wall';
const PRESETS=[
{id:'default',name:'Default',dot:['#bdd7fb','#84aeef']},
{id:'blush',name:'Blush',dot:['#f7bdcb','#eb9ab4','#d5b0e2'],light:['#f5f3f4','#f2d3dc','#f1e0d6','#e8ddee'],dark:['#1d1a1e','#47303a','#403330','#352c42']},
{id:'sage',name:'Sage',dot:['#b5e0c1','#85c5a3','#9ccdd4'],light:['#f2f4f2','#cde3d4','#e2e8cf','#d6e8ea'],dark:['#191e1d','#29403a','#343b29','#273a42']},
{id:'sand',name:'Sand',dot:['#f5d8a7','#e8b783','#d6cc9b'],light:['#f5f3ef','#eedfc2','#f0d9cd','#e6e4d2'],dark:['#1e1c19','#423a29','#43302b','#37362a']},
{id:'lilac',name:'Lilac',dot:['#ccbcf2','#a8a6e6','#e3b5d8'],light:['#f4f3f6','#dbd0f0','#d2dcf4','#eed9ea'],dark:['#1c1a22','#383052','#2b3452','#432f42']},
{id:'gray',name:'Plain gray',dot:['#d6dae1','#a9b0bd'],light:['#eef0f2'],dark:['#1a1c22']}];
let bg={type:'default'},wall='';
try{wall=localStorage.getItem(WALL)||''}catch(e){}
const mixHex=(a,b,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.substr(i,2),16)*k+parseInt(b.substr(i,2),16)*(1-k)).toString(16).padStart(2,'0')).join('');
const softStop=c=>dark?mixHex(c,'#1a1c22',.5):mixHex(c,'#ffffff',.8),gPrev=a=>a.map(softStop);
/* swatches show each background's own hues, a few shades stronger than the page so they read without shouting */
const presetDot=p=>'linear-gradient(135deg,'+p.dot.join(',')+')';
let lastBgType='';
function paintBg(){
const G=$('gn').style;
['--wc','--wi','background-color','background-image','background-size','background-position','background-attachment'].forEach(k=>G.removeProperty(k));
document.body.style.background='';document.documentElement.style.background='';
let base='';
if(bg.type==='preset'){
const p=PRESETS.find(x=>x.id===bg.id),c=p&&(dark?p.dark:p.light);
if(c){base=c[0];G.setProperty('--wi',c.length>1?'radial-gradient(circle at 12% 18%,'+c[1]+' 0,transparent 42%),radial-gradient(circle at 88% 78%,'+c[3]+' 0,transparent 42%),radial-gradient(circle at 60% 10%,'+c[2]+' 0,transparent 35%)':'none')}
}else if(bg.type==='color'){
base=dark?mixHex(bg.color,'#1a1c22',.28):mixHex(bg.color,'#ffffff',.55);G.setProperty('--wi','none')
}else if(bg.type==='grad'&&Array.isArray(bg.stops)&&bg.stops.length>=2){
const ok=bg.stops.filter(c=>/^#[0-9a-f]{6}$/i.test(c)).slice(0,3);
if(ok.length>=2){const st=ok.map(softStop);base=st[0];const fresh=lastBgType!=='grad';
if(fresh)G.transition='none';
G.setProperty('--ga',st[0]);G.setProperty('--gb',st[1]);G.setProperty('--gc',st[2]||st[1]);G.setProperty('--gang',((+bg.ang)%360||0)+'deg');
G.setProperty('--wi','linear-gradient(var(--gang),var(--ga),var(--gb),var(--gc))');
if(fresh){void $('gn').offsetWidth;G.transition='--ga .4s ease,--gb .4s ease,--gc .4s ease,--gang .4s ease'}}
}else if(bg.type==='image'&&wall){
const veil=dark?'rgba(12,14,20,.45)':'rgba(255,255,255,.15)';
G.backgroundImage='linear-gradient('+veil+','+veil+'),url("'+wall+'")';
G.backgroundSize='cover';G.backgroundPosition='center';G.backgroundAttachment='fixed'
}
{const sm=!(bg.type==='image'&&wall),g=$('gn');if(g.classList.contains('smoothbg')!==sm){g.classList.toggle('smoothbg',sm);lenses.forEach((L,e)=>buildLens(e))}}
if(base){G.setProperty('--wc',base);document.body.style.background=base;document.documentElement.style.background=base}
const tc=document.querySelector('meta[name=theme-color]');if(tc)tc.content=base||(dark?'#1a1c22':'#f3f4f6');
if(bg.type!=='grad'){G.transition='';['--ga','--gb','--gc','--gang'].forEach(k=>G.removeProperty(k))}
lastBgType=bg.type
}
function fadeBg(){
if(still()||$('gn').classList.contains('still'))return;
const c=getComputedStyle($('gn')),l=el('div',null,'bgfade');
['backgroundColor','backgroundImage','backgroundSize','backgroundPosition','backgroundAttachment'].forEach(k=>l.style[k]=c[k]);
/* the panels' own copies of the background (.wash) fade along */
const ls=[l,...document.querySelectorAll('#gn .wp')].map((h,i)=>{const f=i?l.cloneNode():l;(i?h:$('gn')).append(f);return f});
ls.forEach(f=>f.animate([{opacity:1},{opacity:0}],{duration:450,easing:'ease',fill:'forwards'}).onfinish=()=>f.remove())
}
/* a picture is read in full before the old background starts to fade, so it never pops in halfway */
let bgTurn=0;
function setBg(next){
const me=++bgTurn,go=()=>{if(me!==bgTurn)return;fadeBg();bg=next;paintBg();bgPicker();save()};$('bgmsg').textContent='';
if(next.type!=='image'||!wall){go();return}
const i=new Image();i.src=wall;i.decode().then(go,go)
}
function bgPicker(){
const P=$('bgs'),h0=P.offsetHeight;queueMicrotask(()=>{if(h0)slide(P,h0,P.offsetHeight,220)});P.textContent='';
const swatch=(label,fill,on,fn)=>{const b=btn(null,fn,'dot'+(on?' on':''));b.style.setProperty('background',fill,'important');b.title=label;b.setAttribute('aria-label',label+' background');b.setAttribute('aria-pressed',on);P.append(b)};
PRESETS.forEach(p=>swatch(p.name,presetDot(p),p.id==='default'?bg.type==='default':bg.type==='preset'&&bg.id===p.id,()=>setBg(p.id==='default'?{type:'default'}:{type:'preset',id:p.id})));
const spec=el('label',null,'spec'+(bg.type==='color'?' on':'')),inp=el('input');inp.type='color';inp.value=bg.color||'#b9cdea';inp.setAttribute('aria-label','Custom background color');spec.title='Custom color';
inp.oninput=()=>{bg={type:'color',color:inp.value};paintBg();spec.classList.add('on');P.querySelectorAll('.dot').forEach(d=>d.classList.remove('on'))};
inp.onchange=()=>bgPicker();
spec.append(inp);P.append(spec);
const GR=[['#f2b8d2','#b8cdf2'],['#ffd8a8','#f4a6c6'],['#a8e6cf','#a8c8f0'],['#c9b6f2','#f2b8d2'],['#fbe3a1','#f6a5a5'],['#9ec5f0','#c6f0e0','#f0d9f6']];
const gk=Array.isArray(bg.stops)?bg.stops:GR[0];
swatch('Gradient','linear-gradient(135deg,'+gk.slice(0,3).join(',')+')',bg.type==='grad',()=>setBg({type:'grad',stops:gk.slice(0,3),ang:bg.ang==null?135:bg.ang}));
P.lastChild.classList.add('vivid');
if(wall)swatch('Your picture','url("'+wall+'") center/cover',bg.type==='image',()=>setBg({type:'image',t:bg.t||1}));
P.append(ibtn('photo-plus','Upload a picture',()=>$('file').click(),'ghost'));
if(wall)P.append(ibtn('trash','Remove your picture',()=>{wall='';try{localStorage.removeItem(WALL)}catch(e){}setBg(bg.type==='image'?{type:'default'}:bg)}));
gradEditor(GR)
}
let gedOpen=false;
function gradEditor(GR){
const host=$('bgg'),on=bg.type==='grad';
if(!on){if(host.firstChild){const h=host.offsetHeight,a=host.animate([{height:h+'px',opacity:1},{height:'0px',opacity:0}],{duration:200,easing:'ease'});host.style.overflow='hidden';a.onfinish=()=>{host.textContent='';host.style.overflow=''}}return}
const had=!!host.firstChild;host.textContent='';host.dataset.k=bg.stops.length;
const box=el0('div','gedit'),stops=el0('div',null);stops.style.cssText='display:flex;gap:8px;align-items:center';
const upd=()=>{paintBg();save()};
bg.stops.forEach((c,i)=>{
const g=el('label',null,'gs'),inp=el('input');inp.type='color';inp.value=c;inp.setAttribute('aria-label','Gradient color '+(i+1));g.style.background=c;
inp.oninput=()=>{bg.stops[i]=inp.value;g.style.background=inp.value;paintBg();paintGrad(host)};inp.onchange=()=>save();g.append(inp);stops.append(g)});
if(bg.stops.length<3){const a=ibtn('plus','Add a third color',()=>{bg.stops.splice(1,0,mixHex(bg.stops[0],bg.stops[1],.5));gradEditor(GR);paintBg();save()},'ghost');stops.append(a)}
else{const r=ibtn('minus','Remove the middle color',()=>{bg.stops.splice(1,1);gradEditor(GR);paintBg();save()},'ghost');stops.append(r)}
const gp=el0('div','gp');
GR.forEach(p=>{const d=btn(null,()=>{bg.stops=p.slice();gradEditor(GR);paintBg();save();paintGrad(host)},'dot');d.style.setProperty('background','linear-gradient(135deg,'+p.join(',')+')','important');d.classList.add('vivid');d.title='Preset';d.setAttribute('aria-label','Gradient preset');gp.append(d)});
const ang=el0('label','ang'),rg=el('input');rg.type='range';rg.min=0;rg.max=360;rg.step=5;rg.value=bg.ang==null?135:bg.ang;rg.setAttribute('aria-label','Gradient angle');
const av=el('span',rg.value+'°',null,'min-width:34px;text-align:right');
rg.oninput=()=>{bg.ang=+rg.value;av.textContent=rg.value+'°';paintBg();paintGrad(host)};rg.onchange=()=>save();
ang.append(el('span','Angle'),rg,av);
box.append(stops,gp,ang);host.append(box);
if(!had&&!still()){const h=box.offsetHeight;host.style.overflow='hidden';const a=host.animate([{height:'0px',opacity:0},{height:h+'px',opacity:1}],{duration:260,easing:'cubic-bezier(.25,.8,.35,1)'});a.onfinish=()=>host.style.overflow=''}
paintGrad(host)
}
function paintGrad(host){
const sw=document.querySelector('#bgs button.dot[aria-label="Gradient background"]');
if(sw)sw.style.setProperty('background','linear-gradient('+(bg.ang==null?135:bg.ang)+'deg,'+bg.stops.join(',')+')','important')
}
$('file').onchange=()=>{
const file=$('file').files[0];$('file').value='';if(!file)return;
const url=URL.createObjectURL(file),img=new Image();
const fail=()=>{URL.revokeObjectURL(url);$('bgmsg').textContent="Couldn't use that picture. Try a JPG or PNG."};
img.onerror=fail;
img.onload=()=>{
const shrink=(max,q)=>{const k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q)};
let data=shrink(2200,.85);
if(data.length>1500000)data=shrink(1600,.75);
URL.revokeObjectURL(url);
wall=data;
let kept=true;
try{localStorage.setItem(WALL,data)}catch(e){kept=false}
setBg({type:'image',t:Date.now()});
if(!kept)$('bgmsg').textContent="Showing it now, but there isn't room to save it."
};
img.src=url
};
let theme='system',autoMove=true,simple=false,stab='all';
const selTasks=new Set(),selItems=new Set(),cutSet=new Set();let barOn=false,nBarOn=false,nsb=null;
const mq=matchMedia('(prefers-color-scheme: dark)');
function showTheme(){
/* remembered in a tiny key, so the page can start in the right theme before anything else loads (see index.html) */
try{localStorage.setItem('glassnote-mode',theme)}catch(e){}
const w=$('sw');w.dataset.theme=theme;
w.querySelectorAll('.opt').forEach(b=>b.setAttribute('aria-checked',b.dataset.v===theme))
}
function applyTheme(){
const next=theme==='dark'||(theme==='system'&&mq.matches);
showTheme();
if(next===dark)return;dark=next;
requestAnimationFrame(()=>requestAnimationFrame(()=>{fadeBg();$('gn').classList.toggle('dark',dark);document.documentElement.classList.toggle('dark',dark);paint();paintBg();bgPicker();logo()}))
}
$('sw').querySelectorAll('.opt').forEach(b=>b.onclick=()=>{
theme=b.dataset.v;applyTheme();
const i=b.querySelector('i');
if(!still())i.animate(theme==='dark'?[{transform:'rotate(0)'},{transform:'rotate(-35deg) scale(1.25)',offset:.4},{transform:'rotate(15deg)',offset:.75},{transform:'rotate(0)'}]:theme==='light'?[{transform:'rotate(-180deg) scale(.6)'},{transform:'rotate(0) scale(1)'}]:[{transform:'scale(.6)'},{transform:'scale(1.25)',offset:.6},{transform:'scale(1)'}],{duration:450,easing:'ease-out'})
});
mq.addEventListener('change',()=>{if(theme==='system')applyTheme()});
showTheme();
let setOpen=false,setAnim=null;
/* the edge refraction rests while settings moves (redoing it on a moving panel cost the most), then eases in from nothing, so there is no pop.
   A late frame moves the fade on by at most 34ms: when the browser is held up, the fade waits too instead of skipping to its end */
const LENS_IN=380;
function lensIn(P){const L=lenses.get(P);if(L)cancelAnimationFrame(L.r);if(!L||!L.f||!lensRef||still()){P.classList.remove('lenshold');return}
let last=0,t=0;const step=now=>{if(last)t+=Math.min(34,Math.max(0,now-last));last=now;const k=Math.min(1,t/LENS_IN);L.disp.setAttribute('scale',(36*lensRef*k*k*(3-2*k)).toFixed(1));P.classList.remove('lenshold');if(k<1&&L.f.isConnected)L.r=requestAnimationFrame(step)};
step(performance.now())}
/* and it eases away before it rests */
function lensOut(P){const L=lenses.get(P);if(!L||!L.f||!lensRef||still()||P.classList.contains('lenshold')){lensRest(P);return}
cancelAnimationFrame(L.r);const s0=+L.disp.getAttribute('scale')||0,t0=performance.now(),step=now=>{const k=Math.max(0,Math.min(1,(now-t0)/110));L.disp.setAttribute('scale',(s0*(1-k*k*(3-2*k))).toFixed(1));if(k<1)L.r=requestAnimationFrame(step);else P.classList.add('lenshold')};
step(t0)}
/* the page's panels do the same around a drag (they only refract over a picture background) */
{const H=document.documentElement;let on=false,held=[];
new MutationObserver(()=>{const d=H.classList.contains('dragging');if(d===on)return;on=d;
if(d){held=[...lenses].filter(([e,L])=>L.f&&e.offsetWidth&&!onSmooth(e)&&e.id!=='set'&&!e.matches('.lenshold,.bk')).map(([e])=>e);held.forEach(lensOut)}
else{held.forEach(e=>{if(e.isConnected&&!e.closest('.leaving'))lensIn(e)});held=[]}}).observe(H,{attributes:true,attributeFilter:['class']})}
function lensRest(P){const L=lenses.get(P);if(L)cancelAnimationFrame(L.r);P.classList.add('lenshold')}
/* Scrolling inside a glass panel redraws its glass on every frame, and the refraction is the dearest part of that. So it eases
   away as the scrolling starts and back in once it stops. Panels whose refraction is already resting are left alone */
function lensScroll(sc){
let P=null,tm=0;
sc.addEventListener('scroll',()=>{
if(!P){const g=sc.closest('.g'),L=lenses.get(g);if(!L||!L.f||!lensRef||still()||g.classList.contains('lenshold')||(g.id==='set'&&setGlass)||g.closest('.warm,.leaving'))return;
P=g;lensOut(g)}
clearTimeout(tm);tm=setTimeout(()=>{const g=P;P=null;if(g.isConnected&&!g.closest('.leaving')&&!(g.id==='set'&&(!setOpen||setAnim)))lensIn(g)},200)
},{passive:true})}
/* a dialog that has just been added: refraction waits until its opening animation is done */
function lensDialog(bx,ms){lensOn(bx);if(still())return;lensRest(bx);setTimeout(()=>{if(bx.isConnected&&!bx.closest('.leaving'))lensIn(bx)},ms)}
/* While settings springs open or closed, its glass is this separate pane behind it, which never changes size: only its outline moves.
   Scaling the glass itself made the browser re-blur the page at a new size on every frame, and everything behind settings flickered. */
const GP=40;/* how far the pane reaches past the panel, room for the wobble */
let setGlass=null,setShape=null,setRaf=0;
/* sets one thing about settings (its scale, say) for this frame, through a paused animation. Plain inline styles, or an animation
   that also holds a clip-path, made the browser draw the whole panel again on every frame, and the bounce stuttered */
let setHeld={};
function setHold(P,k,v){const f=[{[k]:v},{[k]:v}],a=setHeld[k];if(a)a.effect.setKeyframes(f);else(setHeld[k]=P.animate(f,{duration:1e3,fill:'both'})).pause()}
function setDrop(){for(const k in setHeld)setHeld[k].cancel();setHeld={}}
/* the pane goes, and settings shows its own glass at full strength */
function setSettle(P){cancelAnimationFrame(setRaf);const L=lenses.get(P);if(L&&L.f)L.f.querySelector('feGaussianBlur').setAttribute('stdDeviation',.7);
setDrop();P.style.backdropFilter='';if(L)buildLens(P);if(setGlass){setGlass.remove();setGlass=null}P.classList.remove('morph')}
/* once settings has landed, its own glass (sharper at the rim, and refracting) takes over from the pane without a visible switch:
   it builds up from nothing over the pane, then the pane fades out from under it. Blurring twice looks like blurring once, but color
   would double, so the two share the saturation: what one gains the other gives up */
function setFade(P){
P.classList.remove('morph','lenshold');
const L=lenses.get(P);if(L)cancelAnimationFrame(L.r);
const ez=k=>{k=Math.max(0,Math.min(1,k));return k*k*(3-2*k)},sat=(parseFloat($('gn').style.getPropertyValue('--sat'))||100)/100;let t0=0,bent=-1;
const step=now=>{t0=t0||now;const t=now-t0,k=ez(t/260),bend=L&&L.f&&lensRef;
if(t>=560){setSettle(P);return}
/* a new bend redraws the panel, so it only moves on in steps of a pixel */
const v=k<1?Math.floor(36*lensRef*k):36*lensRef;
if(bend&&v!==bent){bent=v;L.disp.setAttribute('scale',v.toFixed(1));L.f.querySelector('feGaussianBlur').setAttribute('stdDeviation',(.7*v/(36*lensRef)).toFixed(2))}
setHold(P,'backdropFilter',(bend?'url(#'+L.id+') ':'')+'blur(calc(var(--blur)*'+k.toFixed(3)+')) saturate('+Math.pow(sat,k).toFixed(3)+')');
setGlass.style.backdropFilter='blur(var(--blur)) saturate('+Math.pow(sat,1-k).toFixed(3)+')';
setGlass.style.opacity=(1-ez((t-260)/300)).toFixed(3);
setRaf=requestAnimationFrame(step)};
step(0)}
function settings(o){
if(o===setOpen)return;setOpen=o;
const P=$('set'),B=$('sb');if(o)$('setin').scrollTop=0;B.classList.toggle('on',o);B.setAttribute('aria-expanded',o);
const fromT=setAnim?getComputedStyle(P).transform:null;
const mix=(a,b,k)=>{const m={};for(const j in a)m[j]=a[j]+(b[j]-a[j])*k;return m};
/* turned around halfway: the shape it has right now is where the way back starts */
const from=setAnim?setShape:null;setSettle(P);
if(setAnim){setAnim.onfinish=null;setAnim.cancel();setAnim=null}
const IN=$('setin');IN.getAnimations().forEach(a=>a.cancel());
P.style.display='block';P.style.pointerEvents=o?'':'none';lensRest(P);
const done=()=>{setAnim=null;if(setOpen)lensIn(P);else P.classList.remove('lenshold');if(!setOpen){P.style.display='none';document.documentElement.classList.remove('setpage')}};
/* phones: settings is its own page that slides in from the right (transform only, so nothing behind it repaints) */
if(PAGE.matches){
if(o)document.documentElement.classList.add('setpage');
if(still()){done();return}
const t0=fromT&&fromT!=='none'?fromT:o?'translateX(100%)':'none';
setAnim=P.animate([{transform:t0},{transform:o?'none':'translateX(100%)'}],{duration:o?380:260,easing:o?'cubic-bezier(.2,.9,.25,1)':'cubic-bezier(.45,0,.75,.4)',fill:'forwards'});
if(o)IN.animate([{opacity:0},{opacity:1}],{duration:260,delay:60,easing:'ease-out',fill:'backwards'});
setAnim.onfinish=()=>{const a=setAnim;done();a.cancel()};
return}
if(still()){done();return}
/* liquid glass: the panel springs out of the settings button like a drop of glass. Its outline grows
   from the button's circle while the panel stretches on two springs (width a touch ahead of height),
   so it lands with a soft jelly wobble. Closing pulls it back into the button. */
const pr=P.getBoundingClientRect(),br=B.getBoundingClientRect(),W=P.offsetWidth,H=P.offsetHeight,cs=getComputedStyle(P),R=(parseFloat(cs.borderTopLeftRadius)||20)*(/^superellipse\((?!1\))/.test(cs.cornerShape)?.71:1);/* the pane's outline can only have round corners: .71 is the circle closest to the panel's eased corner */
const ox=br.left+br.width/2-pr.left,oy=br.top+br.height/2-pr.top;
P.style.transformOrigin=ox+'px '+oy+'px';
/* the shape as numbers: insets of the drop's four sides, its corner radius, and the stretch */
const small={t:br.top-pr.top,r:pr.right-br.right,b:pr.bottom-br.bottom,l:br.left-pr.left,rad:br.width/2,x:.55,y:.42,o:0},full={t:-GP,r:-GP,b:-GP,l:-GP,rad:R+GP,x:1,y:1,o:1};
let at,ms;/* at(t): the shape t milliseconds in */
if(o){
ms=560;const cl=setSpring(260,26,9),sx=setSpring(220,19,7),sy=setSpring(160,17,6),s0=from||{...small,o:1},T=ms/1000;
/* the last stretch eases into exactly 1: a spring cut off early left the panel a few pixels too big, and it snapped into place */
const land=(f,t)=>f(t)+(1-f(T))*Math.pow(t/T,3);
at=q=>{const t=q/1000,m=mix(s0,full,Math.min(1,cl(t)));m.x=s0.x+(1-s0.x)*land(sx,t);m.y=s0.y+(1-s0.y)*land(sy,t);return m};
IN.animate([{opacity:0,transform:'translateY(-10px) scale(.97)'},{opacity:1,transform:'none'}],{duration:340,delay:90,easing:'cubic-bezier(.2,.9,.3,1)',fill:'backwards'});
B.animate([{scale:'1'},{scale:'.86',offset:.25},{scale:'1.08',offset:.6},{scale:'1'}],{duration:420,easing:'ease-out'})
}else{
ms=360;const s0=from||full,mid={t:Math.max(-10,small.t*.4),r:small.r*.35,b:small.b*.55,l:small.l*.35,rad:R+6,x:Math.min(s0.x,.9),y:Math.min(s0.y,.82),o:s0.o};
/* cubic-bezier(.3,.2,.55,.85) */
const ease=x=>{let a=0,b=1;const B3=(p,q,u)=>3*p*u*(1-u)*(1-u)+3*q*u*u*(1-u)+u*u*u;for(let i=0;i<16;i++){const u=(a+b)/2;if(B3(.3,.55,u)<x)a=u;else b=u}return B3(.2,.85,(a+b)/2)};
at=q=>{const k=ease(q/ms)*2,m=k<1?mix(s0,mid,k):mix(mid,small,k-1);m.o=s0.o*Math.min(1,Math.max(0,(2-k)/.25));return m};
IN.animate([{opacity:1},{opacity:0,transform:'translateY(-6px) scale(.98)'}],{duration:220,easing:'ease-in',fill:'forwards'});
B.animate([{scale:'1'},{scale:'1.14',offset:.85},{scale:'1'}],{duration:480,easing:'ease-out'})
}
setGlass=el('div');setGlass.id='setgl';setGlass.style.cssText='left:'+(P.offsetLeft-GP)+'px;top:'+(P.offsetTop-GP)+'px;width:'+(W+2*GP)+'px;height:'+(H+2*GP)+'px';
P.before(setGlass);P.classList.add('morph');
/* panel and pane are moved together, frame by frame. As two browser animations they drifted apart by a frame or two,
   and on closing the late one flashed as a small ghost of the panel */
/* both are cut to plain rounded boxes, which the graphics card clips by itself. Any other outline is a picture the browser has to
   draw again on every frame, and that made the bounce stutter */
const px=v=>v.toFixed(2)+'px ';
const put=s=>{setShape=s;const t=Math.max(0,s.t),r=Math.max(0,s.r),b=Math.max(0,s.b),l=Math.max(0,s.l),q=Math.min(s.rad,R);
if(t||r||b||l)setHold(P,'clipPath','inset('+px(t)+px(r)+px(b)+px(l)+'round '+px(q)+')');else if(setHeld.clipPath){setHeld.clipPath.cancel();delete setHeld.clipPath}
setHold(P,'scale',s.x.toFixed(4)+' '+s.y.toFixed(4));setHold(P,'opacity',s.o);
setGlass.style.opacity=s.o.toFixed(3);
const x0=ox+(l-ox)*s.x,x1=ox+(W-r-ox)*s.x,y0=oy+(t-oy)*s.y,y1=oy+(H-b-oy)*s.y;
setGlass.style.clipPath=x1>x0&&y1>y0?'inset('+px(GP+y0)+px(GP+W-x1)+px(GP+H-y1)+px(GP+x0)+'round '+px(q*(s.x+s.y)/2)+')':'inset(50%)'};
/* a late frame moves on by at most 34ms, so a hiccup never eats a piece of the animation */
let last=0,t=0;
const step=now=>{if(last)t+=Math.min(34,Math.max(0,now-last));last=now;
if(t<ms){put(at(t));setRaf=requestAnimationFrame(step);return}
setAnim=null;setShape=null;
if(o){setDrop();setFade(P)}
else{P.style.display='none';P.classList.remove('lenshold');setSettle(P);IN.getAnimations().forEach(x=>x.cancel())}};
setAnim={cancel(){cancelAnimationFrame(setRaf);setDrop()}};
put(at(0));setRaf=requestAnimationFrame(step)
}
/* a damped spring from 0 to 1, as a function of time in seconds */
/* v0 is the starting speed (in full distances per second), so the panel leaves the button already moving */
function setSpring(k,d,v0=0){const w=Math.sqrt(k),z=d/(2*w);
if(z<1){const wd=w*Math.sqrt(1-z*z);return t=>1-Math.exp(-z*w*t)*(Math.cos(wd*t)+(z*w-v0)/wd*Math.sin(wd*t))}
return t=>1-Math.exp(-w*t)*(1+(w-v0)*t)}
$('sb').onclick=()=>{haptic(setOpen?'close':'open');settings(!setOpen)};
$('gn').addEventListener('pointerdown',e=>{if(!$('set').contains(e.target)&&!$('sb').contains(e.target))settings(false)});
$('gn').addEventListener('keydown',e=>{if(e.key==='Escape')settings(false)});
paint();
/* the soft glow under the mouse: moved with a transform only, so the panel under it is never drawn again (see .glow in overrides.css) */
document.querySelectorAll('#gn .g').forEach(g=>{
const w=el0('i','glow'),d=el0('i'),c={x:0,y:0,tx:0,ty:0,raf:0};w.setAttribute('aria-hidden','true');w.append(d);g.append(w);g.classList.add('lit');
const put=()=>{d.style.transform='translate('+c.x.toFixed(1)+'px,'+c.y.toFixed(1)+'px)'};
const tick=()=>{const a=fk(.14);c.x+=(c.tx-c.x)*a;c.y+=(c.ty-c.y)*a;put();c.raf=Math.abs(c.tx-c.x)+Math.abs(c.ty-c.y)>.4?requestAnimationFrame(tick):0};
const at=e=>{const now=e.timeStamp;if(!c.r||now-c.rt>250){c.r=g.getBoundingClientRect();c.rt=now}c.tx=e.clientX-c.r.left;c.ty=e.clientY-c.r.top};
g.addEventListener('mouseenter',e=>{c.r=null;at(e);c.x=c.tx;c.y=c.ty;put()});
g.addEventListener('mousemove',e=>{at(e);if(still()){c.x=c.tx;c.y=c.ty;put()}else if(!c.raf)c.raf=requestAnimationFrame(tick)})
});
if(document.fonts)document.fonts.ready.then(pill);
/* an empty add box has nothing of its own to undo, so Ctrl+Z there undoes the last action (like adding the task you just typed) */
function emptyAdd(){const a=document.activeElement;return !!a&&a.matches&&a.matches('input.add')&&!a.value}
function inField(){const a=document.activeElement;return !!a&&a!==document.body&&a.matches('input:not([type=checkbox]):not([type=button]):not([type=submit]),textarea,select,[contenteditable=true],[contenteditable=""]')}
const hist={u:[],r:[],snap:null,key:'',t:0,
take(){const m=this.jm||(this.jm=new WeakMap()),j=o=>{const s=JSON.stringify(o),c=m.get(o);if(c&&c[1]===s)return c;const v=[o,s];m.set(o,v);return v};return{c:cats.map(j),t:tasks.map(j),r:reps.map(j),f:folders.map(j),n:notes.map(o=>[o,o.f,o.col,o.s]),uid}},
keyOf(x){return x.c.map(a=>a[1]).join('|')+'\u0001'+x.t.map(a=>a[1]).join('|')+'\u0001'+(x.r||[]).map(a=>a[1]).join('|')+'\u0001'+x.f.map(a=>a[1]).join('|')+'\u0001'+x.n.map(a=>a[0].id+':'+a[1]+':'+a[2]+':'+(a[3]?1:0)).join('|')},
check(){
const x=this.take(),k=this.keyOf(x);
if(this.snap===null){this.snap=x;this.key=k;return}
if(k===this.key)return;
const now=Date.now();
if(!(inField()&&!emptyAdd()&&now-this.t<900&&this.u.length&&x.t.length===this.snap.t.length&&x.c.length===this.snap.c.length)){this.u.push(this.snap);if(this.u.length>100)this.u.shift()}
this.r.length=0;this.snap=x;this.key=k;this.t=now
},
absorb(){this.snap=this.take();this.key=this.keyOf(this.snap)},
reset(){this.u.length=0;this.r.length=0;this.snap=null}
};
function snapshot(){return JSON.stringify({cats,tasks,reps,notes,folders,uid,nextColor,theme,level,grid,bg,autoMove,simple})}
let lastSaved='',wiping=false,onSaved=null;
/* saving (and the undo snapshot) runs just after an action, not inside it, so several changes in one go are written once
   and taps and animations aren't held up; anything pending is written at once when the page is hidden or closed */
let saveT=0;
function save(){if(wiping||saveT)return;saveT=setTimeout(saveNow,80)}
addEventListener('pagehide',()=>saveNow());document.addEventListener('visibilitychange',()=>{if(document.hidden)saveNow()});
function saveNow(){
clearTimeout(saveT);saveT=0;
if(wiping)return;
hist.check();
const s=snapshot();if(s===lastSaved)return;
try{localStorage.setItem(KEY,s);lastSaved=s}catch(e){}
if(onSaved)onSaved()
}
const FACTORY=snapshot();
if(saved&&Array.isArray(saved.tasks)&&Array.isArray(saved.cats)&&Array.isArray(saved.notes)&&Array.isArray(saved.folders)){
({cats,tasks,notes,folders,uid,nextColor,grid}=saved);reps=cleanReps(saved.reps);newPalette();
autoMove=saved.autoMove===true;simple=saved.simple===true;
theme=['light','dark','system'].includes(saved.theme)?saved.theme:saved.dark?'dark':'system';
/* one time: guests still on the old "light" default move to System */
try{if(theme==='light'&&!localStorage.getItem('glassnote-sync')&&!localStorage.getItem('glassnote-theme-v2'))theme='system'}catch(e){}
dark=theme==='dark'||(theme==='system'&&mq.matches);
level=pos=Number.isInteger(saved.level)?saved.level:1;
$('gn').classList.add('still');
$('gn').classList.toggle('dark',dark);document.documentElement.classList.toggle('dark',dark);
showTheme();
$('glass').setAttribute('aria-valuenow',level+1);
if(saved.bg&&typeof saved.bg.type==='string')bg=saved.bg;
paint();
/* a picture background fades in over the plain one once it is ready, instead of appearing late */
if(bg.type==='image'&&wall&&!still()){const l=el('div',null,'bgfade');l.style.background=getComputedStyle($('gn')).background;$('gn').append(l);const i=new Image(),go=()=>{l.animate([{opacity:1},{opacity:0}],{duration:350,easing:'ease',fill:'forwards'}).onfinish=()=>l.remove()};i.src=wall;i.decode().then(go,go)}
paintBg();logo();
requestAnimationFrame(()=>requestAnimationFrame(()=>$('gn').classList.remove('still')))
}
else{
dark=mq.matches;
$('gn').classList.add('still');
$('gn').classList.toggle('dark',dark);document.documentElement.classList.toggle('dark',dark);
showTheme();paint();paintBg();logo();
requestAnimationFrame(()=>requestAnimationFrame(()=>$('gn').classList.remove('still')))
}
try{localStorage.setItem('glassnote-theme-v2','1')}catch(e){}
draw();files();bgPicker();$('gn').classList.remove('boot');
if(!still())[...$('vT').children].forEach((pane,i)=>pane.animate(
[{opacity:0,transform:'translateY(26px) scale(.97)',clipPath:'inset(0 0 100% 0 round 20px)'},{opacity:1,transform:'none',clipPath:'inset(0 0 0 0 round 20px)'}],
{duration:600,delay:i*90,easing:'cubic-bezier(.2,.9,.25,1)',fill:'backwards'}));
['click','input','change','keyup','pointerup','focusout'].forEach(t=>document.addEventListener(t,()=>setTimeout(save),true));
let saveDirty=true,saveAt=0;['input','change','pointerup','keyup','drop','paste','cut'].forEach(t=>addEventListener(t,()=>{saveDirty=true},true));
let saveIdle=0;setInterval(()=>{if(document.hidden)return;const n=Date.now();if((saveDirty||n-saveAt>10000)&&!saveIdle){saveDirty=false;saveAt=n;saveIdle=(window.requestIdleCallback||setTimeout)(()=>{saveIdle=0;save()},{timeout:800})}},1000);
addEventListener('pagehide',save);
lastSaved=saved?snapshot():'';save();
addEventListener('storage',e=>{if(e.key===KEY)location.reload()});

/* ---------- account sign-in and syncing (Firebase) ---------- */
const firebaseConfig={
apiKey:'AIzaSyC21dasqP0Rh8L0kafzG00Ukc5R5brP3mE',
/* on the live site, Google sign-in runs through glassnote's own address (vercel.json passes /__/auth on to Firebase),
   so browsers that block third-party storage still finish signing in, and Google names glassnote-web.vercel.app */
authDomain:location.hostname==='glassnote-web.vercel.app'?location.hostname:'glassnote-dev.firebaseapp.com',
projectId:'glassnote-dev',
storageBucket:'glassnote-dev.firebasestorage.app',
messagingSenderId:'95055732779',
appId:'1:95055732779:web:4de505fb88e12ba6ee8a6e'
};
const FB='https://www.gstatic.com/firebasejs/13.4.0/firebase-';
const META='glassnote-sync',SKIP='glassnote-skip',BACKUP='glassnote-backup';
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
let fb=null,user=null,ref=null,stop=null,ready=false,sent=null,pushTimer=0,waiting=null,status='',accountNote=location.protocol==='file:'?'Sign-in works on the website, not on a downloaded file.':'Loading sign-in...';
const meta=()=>{try{return JSON.parse(store.get(META))||{}}catch(e){return{}}};
const setBase=json=>{if(user)store.set(META,JSON.stringify({uid:user.uid,base:json}))};

let bkMsg='',bkT=0;
const bkSay=t=>{bkMsg=t;clearTimeout(bkT);bkT=setTimeout(()=>{bkMsg='';accountUI()},6000);accountUI()};
function accountUI(){
const A=$('acct'),h0=A.offsetHeight;
queueMicrotask(()=>queueMicrotask(()=>{if(h0&&Math.abs(A.offsetHeight-h0)>2){const a=slide(A,h0,A.offsetHeight,240);if(a)a.onfinish=()=>A.style.overflow=''}}));A.textContent='';
const danger=()=>{
const row=el('div',null,'danger');
row.append(btn('Reset data',()=>{settings(false);say('');confirmGate('reset')},'ghost'));
if(user)row.append(btn('Delete account',()=>{settings(false);say('');confirmGate('delete')},'ghost red'));
A.append(row)};
queueMicrotask(()=>{if(A.querySelector('.bkrow'))return;const r=el('div',null,'bkrow');if(bkMsg)r.append(el('div',bkMsg,null,'flex:0 0 100%;font-size:12px;color:var(--soft);margin-bottom:2px'));const ex=btn(' Export backup',exportBackup,'ghost'),im=btn(' Import backup',()=>$('bkfile').click(),'ghost');ex.prepend(icon('download'));im.prepend(icon('upload'));r.append(ex,im);A.append(r)});
queueMicrotask(()=>{if(!A.querySelector('.danger'))danger()});
const info=el('div',null,'ainfo'),line=t=>{if(!info.parentNode)A.prepend(info);info.append(el('div',t,null,'font-size:12px;color:var(--soft);overflow-wrap:anywhere'))};
if(accountNote){line(accountNote);return}
if(user){line(user.email||'Signed in');if(status)line(status);const ar=el('div',null,'acrow');ar.append(btn('Sign out',()=>leave()));if(!user.emailVerified)ar.append(btn('Verify email',()=>{settings(false);verifyGate()},'ghost'));A.append(ar)}
else{if(status)line(status);const ar=el('div',null,'acrow');ar.append(btn('Sign in',()=>{settings(false);say('');signInGate()}));A.append(ar)}
}
function say(t){status=t;accountUI();const m=$('gatemsg');if(m&&m.textContent!==t){m.textContent=t;if(t)anim(m,'up')}}

/* glass card shown over the page. It stays up between screens and resizes to fit. */
/* everything behind the card goes inert while it's up, so Tab can't wander off to the page underneath */
const lock=on=>[...$('gn').children].forEach(e=>{if(e.classList.contains('gate'))return;if(on){if(!e.inert){e.inert=true;e.dataset.gl='1'}}else if(e.dataset.gl){e.inert=false;delete e.dataset.gl}});
const gateTabs=c=>[...c.querySelectorAll('#gatein button,#gatein input,#gatein [tabindex]')].filter(x=>!x.disabled&&!x.hidden&&x.tabIndex>=0&&x.offsetParent!==null);
function closeGate(){
const g=$('gate');if(!g)return;
lock(false);g.removeAttribute('id');g.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));g.classList.add('leaving');g.inert=true;
if(still()){g.remove();return}
g.firstChild.animate([{transform:'scale(1)',opacity:1},{transform:'scale(.92)',opacity:0}],{duration:200,easing:'ease-in',fill:'forwards'});
g.animate([{opacity:1},{opacity:0}],{duration:300,easing:'cubic-bezier(.45,0,.4,1)',fill:'forwards',pseudoElement:'::before'}).onfinish=()=>g.remove()
}
const sizer=new ResizeObserver(list=>list.forEach(({target})=>{const card=target.parentNode;if(card&&target.offsetHeight){const cs=getComputedStyle(card);card.style.height=(target.offsetHeight+parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom))+'px'}}));
function openGate(text,actions){
let wrap=$('gate');const fresh=!wrap;
let card,old=null;
if(fresh){wrap=el('div',null,'gate');wrap.id='gate';card=el('div',null,'g gcard');card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');wrap.append(card);
/* Tab and Shift+Tab go round the card's own buttons and fields */
card.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const f=gateTabs(card);if(!f.length){e.preventDefault();return}
const i=f.indexOf(document.activeElement),n=e.shiftKey?(i<=0?f.length-1:i-1):(i<0||i===f.length-1?0:i+1);e.preventDefault();f[n].focus()})}
else{card=wrap.firstChild;card.querySelectorAll('.ghosted').forEach(e=>e.remove());old=$('gatein');old._at=[old.offsetLeft,old.offsetTop,old.offsetWidth];sizer.unobserve(old);old.removeAttribute('id');old.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'))}
card.setAttribute('aria-label',text||'Sign in');
const inner=el('div',null,'gatein'),msg=el('div');inner.id='gatein';msg.id='gatemsg';msg.setAttribute('role','status');
inner.append(document.createElementNS(NS,'svg'));
if(text)inner.append(el('p',text));
actions.forEach(([label,fn,cls])=>inner.append(btn(label,fn,cls)));
inner.append(msg);card.prepend(inner);
if(fresh)$('gn').append(wrap);
lock(true);gateLogo();sizer.observe(inner);
/* the card itself takes focus (no highlight on any button), so Tab starts at its first choice; the email screens then focus their first field */
if(!inner.contains(document.activeElement)){card.tabIndex=-1;card.style.outline='none';card.focus({preventScroll:true})}
if(old){
/* the old screen is pinned exactly where it stood, so nothing in it shifts while it fades */
{const [ol,ot,ow]=old._at;old.classList.add('ghosted');{const lg=old.querySelector('svg');if(lg)lg.style.visibility='hidden'}/* the new logo already stands in the same spot: two at once would glow brighter */old.style.cssText+=';left:'+ol+'px;top:'+ot+'px;width:'+ow+'px;right:auto'}old.inert=true;card.append(old);
if(still())old.remove();else{
/* like switching starred files: the old buttons and fields lift away one after another,
   then the new ones drop into place in a quick cascade */
const parts=box=>[...box.children].slice(1).flatMap(c=>c.tagName==='FORM'?[...c.children]:[c]).filter(c=>c.offsetHeight&&c.id!=='gatemsg');
const out=parts(old).slice(0,10);
out.forEach((c,i)=>c.animate([{opacity:getComputedStyle(c).opacity,transform:'none'},{opacity:0,transform:'translateY(-4px)'}],{duration:110,delay:i*6,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'}));
setTimeout(()=>old.remove(),130+out.length*6);
/* the new pieces start while the old ones are still fading, so the card is never blank */
const wait=Math.min(90,55+out.length*4);
/* the email screens add their form right after this, so gather the pieces once they're in */
queueMicrotask(()=>{parts(inner).forEach((c,n)=>c.animate([{opacity:0,transform:'translateY(8px)'},{opacity:getComputedStyle(c).opacity,transform:'none'}],{duration:300,delay:wait+Math.min(n,8)*26,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'}))})}
}else if(!still()){
wrap.animate([{opacity:0},{opacity:1}],{duration:260,easing:'ease-out',pseudoElement:'::before'});
card.animate([{transform:'scale(.9) translateY(10px)',opacity:0},{transform:'none',opacity:1}],{duration:340,easing:'cubic-bezier(.3,1.25,.45,1)'})
}
}
const small=(label,fn)=>{const b=btn(label,fn,'ghost small');b.type='button';return b};
/* a back arrow in the card's top-left corner, like the calendar's arrows */
const gateBack=fn=>{const b=ibtn('chevron-left','Back',()=>{say('');fn()},'ghost gback');b.type='button';$('gatein').append(b);return b};
const skip=()=>{store.set(SKIP,'1');closeGate()};
const signInGate=()=>{openGate('Sign in to keep your tasks and notes on every device.',[['Continue with Google',signIn,'on'],['Use email and password',()=>{say('');emailGate(false)}],['Continue without an account',skip]]);const first=$('gatein').querySelector('button');first.prepend(icon('brand-google'));$('gatein').classList.add('choices')};

/* glassnote account: email + password (Firebase stores the password, this page never keeps it) */
const authText=c=>({
'auth/invalid-email':"That email address doesn't look right.",
'auth/invalid-credential':'Wrong email or password.',
'auth/wrong-password':'Wrong email or password.',
'auth/user-not-found':'Wrong email or password.',
'auth/email-already-in-use':'That email already has an account. Sign in, use Google, or reset the password.',
'auth/weak-password':'Pick a longer password.',
'auth/password-does-not-meet-requirements':"That password doesn't meet the requirements.",
'auth/too-many-requests':'Too many tries. Wait a few minutes.',
'auth/network-request-failed':'No connection. Try again.',
'auth/operation-not-allowed':"Email sign-in isn't turned on in Firebase yet."}[c]||"That didn't work. "+(c||''));
/* each field keeps a visible label above it, so it still says what it's for once you've typed in it */
function field(form,type,label,auto){const w=el('label',null,'fl'),i=el('input');i.type=type;i.autocomplete=auto;w.append(el('span',label),type==='password'?pwEye(i):i);form.append(w);return i}
/* every password box has an eye to show or hide what you typed (the same open and closed eye as hiding a category) */
function pwEye(i){const w=el0('span','pw'),b=ibtn('eye','Show password',()=>{const show=i.type==='password';i.type=show?'text':'password';setIcon(b.firstChild,show?'eye-closed':'eye');b.title=show?'Hide password':'Show password';b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(show))},'ghost peye');b.type='button';b.setAttribute('aria-pressed','false');b.onpointerdown=e=>e.preventDefault();w.append(i,b);return w}
function gateForm(){const form=el('form');form.noValidate=true;$('gatein').insertBefore(form,$('gatemsg'));return form}
function submit(form,label,cls){const b=el('button',label,cls||'on');b.type='submit';form.append(b);return b}
function emailGate(create,typed){
openGate(create?'Create your account':'',[]);
const form=gateForm();
const email=field(form,'email','Email','email'),pass=field(form,'password',create?'Password (8+ characters)':'Password',create?'new-password':'current-password');
const again=create?field(form,'password','Confirm password','new-password'):null;
email.value=typed||'';
if(!create){const f=small('Forgot password?',()=>{say('');forgotGate(email.value)});f.classList.add('forgot');form.append(f)}
const go=submit(form,create?'Create account':'Sign in');
const links=el('div',null,'links');
links.append(small(create?'I already have an account':'Create an account',()=>{say('');emailGate(!create,email.value)}));
gateBack(()=>signInGate());
form.append(links);
form.onsubmit=async e=>{
e.preventDefault();
const to=email.value.trim(),pw=pass.value;
if(!to||!pw){say('Enter your email and password.');return}
if(create&&pw.length<8){say('Use at least 8 characters.');return}
if(create&&pw!==again.value){say("The passwords don't match.");return}
go.disabled=true;say('');
try{
if(create){const made=await fb.createUserWithEmailAndPassword(fb.auth,to,pw);await fb.sendEmailVerification(made.user)}
else await fb.signInWithEmailAndPassword(fb.auth,to,pw)
}catch(err){say(authText(err.code));go.disabled=false}
};
email.focus({preventScroll:true})
}
function forgotGate(typed){
openGate("Reset your password. We'll email you a link to choose a new one.",[]);
const form=gateForm(),email=field(form,'email','Email','email');email.value=typed||'';
const go=submit(form,'Send reset link');
gateBack(()=>emailGate(false,email.value));
form.onsubmit=async e=>{
e.preventDefault();
const to=email.value.trim();if(!to){say('Type your email first.');return}
go.disabled=true;say('');
try{await fb.sendPasswordResetEmail(fb.auth,to)}catch(err){say(authText(err.code));go.disabled=false;return}
openGate('Check your email. If '+to+' has an account, a link is on its way. Look in spam too.',[['Back to sign in',()=>emailGate(false,to),'on']])
};
email.focus({preventScroll:true})
}
/* screens opened by the links in Firebase's emails */
const linkQuery=new URLSearchParams(location.search);
const linkMode=linkQuery.get('mode'),linkCode=linkQuery.get('oobCode');
let acting=!!(linkCode&&(linkMode==='resetPassword'||linkMode==='verifyEmail'));
function finishLink(){history.replaceState(null,'',location.pathname);location.reload()}
const dead=()=>openGate('That link has expired or was already used. Ask for a new one.',[['Continue to glassnote',finishLink,'on']]);
async function handleLink(){
openGate('One moment...',[]);
if(linkMode==='verifyEmail'){
try{await fb.applyActionCode(fb.auth,linkCode)}catch(e){dead();return}
openGate('Your email is verified. You can sync now.',[['Continue to glassnote',finishLink,'on']]);return}
let address;
try{address=await fb.verifyPasswordResetCode(fb.auth,linkCode)}catch(e){dead();return}
openGate('Choose a new password for '+address,[]);
const form=gateForm();
const hidden=field(form,'email','Email','username');hidden.value=address;hidden.parentNode.hidden=true;
const pass=field(form,'password','New password (8+ characters)','new-password'),again=field(form,'password','Confirm new password','new-password');
const go=submit(form,'Save new password');
form.append(small('Cancel',finishLink));
form.onsubmit=async e=>{
e.preventDefault();
if(pass.value.length<8){say('Use at least 8 characters.');return}
if(pass.value!==again.value){say("The passwords don't match.");return}
go.disabled=true;say('');
try{await fb.confirmPasswordReset(fb.auth,linkCode,pass.value)}catch(err){if(/action-code/.test(err.code))dead();else{say(authText(err.code));go.disabled=false}return}
openGate('Password changed. Sign in with your new password.',[['Continue to glassnote',()=>{store.del(SKIP);finishLink()},'on']])
};
pass.focus({preventScroll:true})
}
let watcher=0;
function verifyGate(){
openGate('We sent a link to '+user.email+'. Open it to verify your email, then come back.',[
["I've verified it",()=>checkVerified(true),'on'],
['Send the link again',async()=>{try{await fb.sendEmailVerification(user);say('Sent.')}catch(e){say(authText(e.code))}}],
['Use without syncing for now',()=>{clearInterval(watcher);closeGate()},'ghost'],
['Sign out',()=>leave(),'ghost']]);
$('gatein').classList.add('choices');
clearInterval(watcher);watcher=setInterval(()=>checkVerified(false),4000)
}
/* also runs by itself, so the panel moves on once the link has been opened */
async function checkVerified(asked){
const who=user;if(!who){clearInterval(watcher);return}
try{await who.reload();
if(!who.emailVerified){if(asked)say('Not verified yet. Check your inbox and spam.');return}
await who.getIdToken(true);if(user!==who)return;clearInterval(watcher);closeGate();connect()
}catch(e){if(asked)say(authText(e.code))}
}
function connect(){
if(stop)stop();say('Connecting...');
ref=fb.doc(fb.db,'users',user.uid,'data','main');
stop=fb.onSnapshot(ref,{includeMetadataChanges:true},snap=>{
if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
const remote=snap.exists()?snap.data().data:null;
if(ready&&(remote===meta().base||remote===sent))return;
receive(remote)
},syncError)
}

function signIn(){
if(!fb)return;say('');
const provider=new fb.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
fb.signInWithPopup(fb.auth,provider).catch(e=>{
const c=e&&e.code||'';
if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return;
say(c==='auth/popup-blocked'?'Your browser blocked the sign-in window. Allow pop-ups and try again.'
:c==='auth/unauthorized-domain'?"This website isn't in Firebase's authorized domains yet."
:c==='auth/operation-not-allowed'||c==='auth/configuration-not-found'?"Google sign-in isn't turned on in Firebase yet."
:"Couldn't sign in. "+c)
})
}
async function leave(sure){
if(meta().uid!==user.uid){
try{await fb.signOut(fb.auth);closeGate()}catch(e){say("Couldn't sign out. Try again.")}
return}
if(snapshot()!==meta().base&&sure!==true){
settings(false);openGate("Some changes haven't synced yet and will be lost if you sign out.",[['Sign out anyway',()=>leave(true),'red'],['Cancel',closeGate,'on']]);$('gatein').classList.add('choices');return}
wiping=true;
if(stop)stop();
try{await fb.signOut(fb.auth)}catch(e){wiping=false;say("Couldn't sign out. Try again.");return}
[KEY,META,WALL,SKIP,BACKUP].forEach(store.del);
location.reload()
}

/* this device's own settings (size, scroll bars, app icon, filters, note toolbar, reminder state): a reset clears them too */
const PREFS=[ZKEY,'glassnote-kind','glassnote-mode','glassnote-logo','glassnote-nosb','glassnote-icon','glassnote-filter','glassnote-fmt','glassnote-rung','glassnote-snooze'];
function wipeDevice(keys){wiping=true;keys.forEach(store.del);Promise.race([mediaWipe(),new Promise(r=>setTimeout(r,800))]).finally(()=>location.reload())}
function confirmGate(kind){
const del=kind==='delete',signed=!!user;
if(signed&&!fb)return;
const byPassword=signed&&user.providerData.some(p=>p.providerId==='password');
openGate(del?'Delete your account? Your account and everything saved in it will be permanently erased.'
:'Reset everything? All tasks, categories, notes, folders and settings will be permanently erased'+(signed?' from your account and synced devices, and this device\u2019s size, scroll bar and app icon settings go back to normal.':' from this browser, including its size, scroll bar and app icon settings.'),[]);
const form=el('form');form.noValidate=true;
let input=null;
if(!signed||byPassword){
input=el('input');input.type=signed?'password':'text';input.autocomplete=signed?'current-password':'off';
input.placeholder=signed?'Your password':'Type RESET to confirm';input.setAttribute('aria-label',input.placeholder);form.append(signed?pwEye(input):input)
}else form.append(el('div',"Google will ask you to sign in again to confirm it's you.",'fine'));
const go=el('button',del?'Delete my account':'Reset everything','red');go.type='submit';
const cancel=btn('Cancel',()=>{say('');closeGate()},'ghost');cancel.type='button';
form.append(go,cancel);
form.onsubmit=async e=>{
e.preventDefault();say('');
if(!signed){
if(input.value.trim().toUpperCase()!=='RESET'){say('Type RESET to confirm.');return}
wipeDevice([KEY,META,WALL,BACKUP,...PREFS]);return}
if(!navigator.onLine){say('You need to be online for this.');return}
if(byPassword&&!input.value){say('Enter your password.');return}
if(!del&&!user.emailVerified){say('Verify your email first.');return}
go.disabled=cancel.disabled=true;
const who=user;
try{
if(byPassword)await fb.reauthenticateWithCredential(who,fb.EmailAuthProvider.credential(who.email,input.value));
else await fb.reauthenticateWithPopup(who,new fb.GoogleAuthProvider());
say(del?'Deleting...':'Resetting...');
if(stop){stop();stop=null}
clearTimeout(pushTimer);ready=false;
const target=fb.doc(fb.db,'users',who.uid,'data','main');
await mediaWipe(who.uid);
if(del){
await fb.deleteDoc(target);
wiping=true;
await fb.deleteUser(who);
wipeDevice([KEY,META,WALL,SKIP,BACKUP,...PREFS])
}else{
await fb.setDoc(target,{data:FACTORY,updatedAt:fb.serverTimestamp()});
wiping=true;
store.set(KEY,FACTORY);store.set(META,JSON.stringify({uid:who.uid,base:FACTORY}));
wipeDevice([WALL,BACKUP,...PREFS])
}
}catch(err){
const c=err&&err.code||'';
wiping=false;go.disabled=cancel.disabled=false;
if(!stop&&user&&user.emailVerified)connect();
say(c==='auth/user-mismatch'?'That was a different Google account.':c==='auth/popup-closed-by-user'?'':c==='permission-denied'?"Firebase didn't allow that. Check the Firestore rules.":authText(c))
}
};
$('gatein').insertBefore(form,$('gatemsg'));if(input)input.focus({preventScroll:true})
}

/* load account data into the page without reloading it */
function apply(json){
let d;try{d=JSON.parse(json)}catch(e){return}
if(!d||!Array.isArray(d.tasks)||!Array.isArray(d.cats)||!Array.isArray(d.notes)||!Array.isArray(d.folders))return;
({cats,tasks,notes,folders,uid,nextColor,grid}=d);reps=cleanReps(d.reps);newPalette();
autoMove=d.autoMove===true;simple=d.simple===true;stab='all';rollOver();paintMove();paintMode(true);
open=open.filter(id=>notes.some(n=>n.id===id));if(!open.includes(active))active=null;
if(!folders.some(f=>f.id===cur))cur=null;
hist.reset();cutSet.clear();clearUndo();draw();files();if(editing)editor();
if(['light','dark','system'].includes(d.theme)){theme=d.theme;applyTheme()}
if(Number.isInteger(d.level))setLevel(d.level);
if(d.bg&&typeof d.bg.type==='string'){bg=d.bg;paintBg();bgPicker()}
save()
}
/* a brand-new device only holds the sample content, which is safe to replace */
function isStarter(json){
const d=JSON.parse(json);
return d.tasks.every(k=>k.t==='Try checking me off')&&d.notes.every(n=>n.title==='Welcome'&&n.body==='Open a folder or make a new note.')&&d.folders.length<=3&&d.cats.length===3
}
const typing=()=>{const a=document.activeElement;return !!a&&$('gn').contains(a)&&a.matches('input[type=text],textarea,.rich')};
function useAccount(json){store.set(BACKUP,snapshot());apply(json);setBase(snapshot());ready=true;say('Synced');push()}
function useDevice(json){store.set(BACKUP,json);setBase(json);ready=true;push()}

/* decide which copy wins when the account's data arrives */
function receive(remote){
if(wiping||!user)return;
if(typing()){waiting=remote;return}
waiting=null;save();
const local=snapshot(),m=meta(),mine=m.uid===user.uid,other=m.uid&&!mine;
if(other&&remote===null){[KEY,META,WALL,BACKUP].forEach(store.del);wiping=true;location.reload();return}
if(remote===null&&mine&&m.base){
ready=false;
user.getIdToken(true).then(()=>say("This account's online data was deleted. Sign out, then sign in again.")).catch(()=>wipeDevice([KEY,META,WALL,SKIP,BACKUP]));
return}
if(remote===null){ready=true;push();return}
if(remote===local){setBase(local);ready=true;say('Synced');return}
if(mine&&remote===sent){setBase(remote);ready=true;push();return}
if(mine&&m.base===local){useAccount(remote);return}
if(mine&&m.base===remote){ready=true;push();return}
if(!mine&&(other||isStarter(local))){useAccount(remote);return}
ready=false;
openGate('This device and your account have different tasks and notes. Which should we keep?',[
['Keep my account',()=>{closeGate();useAccount(remote)},'on'],
["Keep this device's",()=>{closeGate();useDevice(remote)}]])
}
document.addEventListener('focusout',()=>setTimeout(()=>{if(waiting!==null&&!typing())receive(waiting)},200));

function push(){
clearTimeout(pushTimer);
if(!ready||!user||wiping)return;
if(snapshot()===meta().base){say('Synced');mediaGc();return}
say(navigator.onLine?'Syncing...':'Offline. Changes will sync later.');
pushTimer=setTimeout(async()=>{
const json=snapshot(),who=user;
if(!who||wiping)return;
/* pictures and voice notes go up first, so another device never sees a note whose files aren't there yet */
await mediaUp().catch(()=>{});
if(user!==who||wiping)return;
if(new Blob([json]).size>900000){say('Too much data to sync. Delete or shorten some notes.');return}
sent=json;
try{
await fb.setDoc(ref,{data:json,updatedAt:fb.serverTimestamp()});
if(user!==who||wiping)return;
setBase(json);if(snapshot()===json){say('Synced');mediaGc()}
}catch(e){syncError(e)}
},800)
}
function syncError(e){
say(e&&e.code==='permission-denied'?"Signed in, but this account isn't allowed to sync. Check the Firestore rules.":"Couldn't sync. Your changes are still saved on this device.")
}
onSaved=push;
addEventListener('online',push);

async function startAccount(){
accountUI();
if(location.protocol==='file:')return;
try{
const [a,b,c]=await Promise.all([import(FB+'app.js'),import(FB+'auth.js'),import(FB+'firestore.js')]);
const app=a.initializeApp(firebaseConfig);
fb={...b,...c,auth:b.getAuth(app),db:c.getFirestore(app)}
}catch(e){accountNote="Sign-in couldn't load. Check your connection and refresh.";accountUI();return}
accountNote='';
if(acting)handleLink();
fb.onAuthStateChanged(fb.auth,async u=>{
if(wiping)return;
clearInterval(watcher);
if(stop){stop();stop=null}
clearTimeout(pushTimer);user=u;ready=false;sent=null;waiting=null;status='';
if(acting){accountUI();return}
if(!u){accountUI();if(!store.get(SKIP))signInGate();return}
store.del(SKIP);
if(!u.emailVerified){try{await u.reload();if(u.emailVerified)await u.getIdToken(true)}catch(e){}if(user!==u)return}
if(u.emailVerified)closeGate();
if(!u.emailVerified){say('Verify your email to start syncing.');verifyGate();return}
connect()
})
}
startAccount();

/* ---------- installable app ---------- */
let installEvt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;$('inst').hidden=false});
addEventListener('appinstalled',()=>{installEvt=null;$('inst').hidden=true});
$('instbtn').onclick=async()=>{if(!installEvt)return;const e=installEvt;installEvt=null;$('inst').hidden=true;try{await e.prompt()}catch(err){}};
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));

/* ---------- move unfinished tasks ---------- */
let mvOpen=false,mvAnim=null;
$('gn').appendChild($('mv'));
function movePanel(o){
if(o===mvOpen)return;mvOpen=o;
const P=$('mv'),B=$('mvb');B.classList.toggle('on',o);B.setAttribute('aria-expanded',o);
mvOn=o;$('calBox').classList.toggle('mvpick',o);
if(o){mvPick=null;mvRefresh()}else{mvPick=null;$('cal').querySelectorAll('button.mvt').forEach(x=>x.classList.remove('mvt'))}
const from=mvAnim?{transform:getComputedStyle(P).transform,opacity:getComputedStyle(P).opacity}:null;
if(mvAnim){mvAnim.onfinish=null;mvAnim.cancel();mvAnim=null}
P.style.display='flex';P.style.pointerEvents=o?'':'none';
if(o){const gr=$('gn').getBoundingClientRect(),br0=B.getBoundingClientRect();P.style.left=Math.max(8,Math.min(br0.right-gr.left-P.offsetWidth+4,gr.width-P.offsetWidth-8))+'px';P.style.top=(br0.bottom-gr.top+8)+'px'}
const fin=()=>{mvAnim=null;if(!mvOpen)P.style.display='none'};
if(still()){fin();return}
const pr=P.getBoundingClientRect(),br=B.getBoundingClientRect();
P.style.transformOrigin=(br.left+br.width/2-pr.left)+'px '+(br.top+br.height/2-pr.top)+'px';
const sm={transform:'scale(.12)',opacity:0},fu={transform:'scale(1)',opacity:1};
mvAnim=P.animate([from||(o?sm:fu),o?fu:sm],{duration:o?320:220,easing:o?'cubic-bezier(.3,1.25,.45,1)':'cubic-bezier(.5,0,.75,.4)',fill:'forwards'});
mvAnim.onfinish=()=>{const a=mvAnim;fin();a.cancel()}
}
const dayName=d=>new Date(d+'T00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
/* the same tasks the calendar badge counts: events keep their day */
function mvRefresh(){
const n=tasks.filter(k=>k.d===sel&&!k.done&&!k.e&&!isHid(k)).length,ev=tasks.some(k=>k.d===sel&&k.e&&!isHid(k));
$('mvn').textContent=n+' unfinished task'+(n===1?'':'s')+' on this day'+(ev?'. Events stay on their day.':'');
const t=$('mvto');
if(mvPick===sel)mvPick=null;
t.classList.toggle('empty',!mvPick);t.textContent=mvPick?'Move to '+dayName(mvPick):(n?'Pick a day on the calendar':'Nothing to move here');
$('mvg').disabled=!mvPick||!n;$('mvt').disabled=!n||sel===iso(new Date())
}
function mvSelect(d){
if(d===sel){const t=$('mvto');t.textContent='Pick a different day';t.classList.add('empty');if(!still())t.animate([{transform:'translateX(0)'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'translateX(0)'}],{duration:260});return}
mvPick=d;
$('cal').querySelectorAll('button.mvt').forEach(x=>x.classList.remove('mvt'));
const c=$('cal').querySelector('button[data-d="'+d+'"]');if(c){c.classList.add('mvt');if(!still())c.animate([{transform:'scale(.9)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:300,easing:'ease-out'})}
mvRefresh();
const t=$('mvto');if(!still())t.animate([{opacity:.3,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:220,easing:'ease-out'})
}
/* the tasks lift off the list as bubbles and fly into the chosen day, like a dragged task does */
function flyTasks(ks,to,done){
const rows=[...$('list').querySelectorAll('.task')].filter(r=>ks.includes(r._k));
const cell=$('cal').querySelector('button[data-d="'+to+'"]')||$('tod');
if(still()||!rows.length||!cell){done();return}
const cr=cell.getBoundingClientRect(),tx=cr.left+cr.width/2,ty=cr.top+cr.height/2;
const at=(x,y)=>'translate('+x+'px,'+y+'px) translate(-50%,-50%)',col=k=>(cats.find(x=>x.id===k.c)||cat0()).color;
const T=660,gap=70,bubbles=[];
const cols=[...new Set(ks.map(col))];
cell.style.setProperty('--dc',cols.length===1?cols[0]:'#8794a8');cell.classList.add('drop');
rows.forEach((r,i)=>{
const rr=r.getBoundingClientRect(),cs0=getComputedStyle(r),rad=cs0.borderRadius,csh=cs0.cornerShape||'round',d=Math.min(i*gap,560),sx=rr.left+rr.width/2,sy=rr.top+rr.height/2;
const g=el0('div','tok'),pl=icon('plus');pl.classList.add('tp');
g.style.setProperty('--cbg',col(r._k));g.append(el0('span','tc'),el0('span','tl',r._k.t),pl);
g.style.width=rr.width+'px';g.style.height=rr.height+'px';g.style.borderRadius=rad;g.style.cornerShape=csh;g.style.transform=at(sx,sy);
$('gn').append(g);bubbles.push(g);
const o={delay:d,duration:T,fill:'both'};
g.animate([{width:rr.width+'px',height:rr.height+'px',borderRadius:rad,cornerShape:csh,offset:0},{width:'46px',height:'46px',borderRadius:'50%',cornerShape:'round',offset:.36},{width:'46px',height:'46px',borderRadius:'50%',cornerShape:'round',offset:.78},{width:'16px',height:'16px',borderRadius:'50%',cornerShape:'round',offset:1}],{...o,easing:'cubic-bezier(.22,.9,.28,1)'});
g.animate([{transform:at(sx,sy),offset:0,easing:'cubic-bezier(.3,1.2,.5,1)'},{transform:at(sx,sy-20),offset:.3,easing:'cubic-bezier(.55,0,.25,1)'},{transform:at(tx,ty),offset:1}],o);
g.animate([{opacity:1,offset:0},{opacity:1,offset:.86},{opacity:.15,offset:1}],o);
const q=(c,a,b,dur,dl)=>g.querySelector(c).animate([{opacity:a},{opacity:b}],{duration:dur,delay:d+(dl||0),fill:'both',easing:'ease'});
q('.tc',0,1,260);q('.tl',1,0,130);q('.tp',0,1,170,90);
r.animate([{opacity:1},{opacity:0}],{duration:140,delay:d,fill:'forwards'});
setTimeout(()=>{if(!cell.isConnected)return;cell.animate([{transform:'scale(1.12)'},{transform:'scale(1.22)'},{transform:'scale(1.12)'}],{duration:240,easing:'ease-out'})},d+T-60)
});
const total=Math.min((rows.length-1)*gap,560)+T;
setTimeout(()=>{bubbles.forEach(g=>g.remove());cell.classList.remove('drop');done()},total+30)
}
function moveUnfinished(to){
if(!/^\d{4}-\d{2}-\d{2}$/.test(to)||to===sel)return;
const mv=tasks.filter(k=>k.d===sel&&!k.done&&!k.e&&!isHid(k)&&!(repOf(k)&&occurs(repOf(k),to)));if(!mv.length)return;
const from=sel;
movePanel(false);
flyTasks(mv,to,()=>{
const moved=relocate(mv,to);
tasks=tasks.filter(k=>!moved.includes(k)).concat(moved);
const d=new Date(to+'T00:00');sel=to;view=new Date(d.getFullYear(),d.getMonth(),1);
draw();anim($('cal'),'up');anim($('list'),'up');save()
})
}
$('mvb').onclick=()=>movePanel(!mvOpen);
$('mvt').onclick=()=>moveUnfinished(iso(new Date()));
$('mvg').onclick=()=>{if(mvPick)moveUnfinished(mvPick)};
$('gn').addEventListener('pointerdown',e=>{if(!$('mv').contains(e.target)&&!$('mvb').contains(e.target)&&!(e.target.closest&&e.target.closest('#cal button[data-d],#prev,#next')))movePanel(false)});
$('gn').addEventListener('keydown',e=>{if(e.key==='Escape')movePanel(false)});

/* ---------- auto-move unfinished tasks ---------- */
function paintMove(){const b=$('mvsw');if(b)b.setAttribute('aria-checked',autoMove)}
function rollOver(){
if(!autoMove)return false;
const today=iso(new Date()),late=tasks.filter(k=>!k.done&&!k.e&&k.d<today&&!(repOf(k)&&occurs(repOf(k),today)));
if(!late.length)return false;
const moved=relocate(late,today);
tasks=tasks.filter(k=>!moved.includes(k)).concat(moved);
return true
}
function tick(){if(autoMove&&!typing()&&rollOver()){hist.absorb();draw();save()}}
{const SBK='glassnote-nosb',paintSb=on=>{document.documentElement.classList.toggle('nosb',on);$('sbsw').setAttribute('aria-checked',!on)};/* the switch reads Show scroll bars: on unless hidden */let sbOn=false;try{sbOn=localStorage.getItem(SBK)==='1'}catch(e){}paintSb(sbOn);
$('sbsw').onclick=()=>{sbOn=!sbOn;haptic('toggle');paintSb(sbOn);try{sbOn?localStorage.setItem(SBK,'1'):localStorage.removeItem(SBK)}catch(e){}}}
$('flb').onclick=()=>filterMenu($('flb'));paintF();
sheetButton($('wnbtn'),WN_SHEET,showChangelog);paintWn();sheetButton($('kbbtn'),KEY_SHEET,showKeys);
$('mvsw').onclick=()=>{autoMove=!autoMove;paintMove();if(autoMove&&rollOver()){hist.absorb();draw()}save()};
paintMove();
setInterval(()=>{if(!document.hidden)tick()},30000);
document.addEventListener('visibilitychange',()=>{if(document.hidden){try{save()}catch(_){}}else tick()});
addEventListener('pagehide',()=>{try{save()}catch(_){}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
tick();

/* ---------- simple vs categorized ---------- */
function paintMode(instant){
const S=$('stabs'),E=$('edc');
$('vw').dataset.v=simple?'b':'a';$('vw').querySelectorAll('.opt').forEach(b=>b.setAttribute('aria-checked',(b.dataset.v==='b')===simple));
$('st').dataset.v=stab==='starred'?'b':'a';$('st').querySelectorAll('.opt').forEach(b=>b.setAttribute('aria-checked',(b.dataset.v==='b')===(stab==='starred')));
const show=simple;
const sgrow=(h0,h1,m0,m1,ms)=>{S.style.overflow='hidden';return S.animate([{height:h0+'px',marginTop:m0+'px'},{height:h1+'px',marginTop:m1+'px'}],{duration:ms,easing:'cubic-bezier(.25,.8,.35,1)'})};
if(instant||still()){S.style.display=show?'block':'none';E.style.display=show?'none':'';return}
S.getAnimations().forEach(a=>a.cancel());E.getAnimations().forEach(a=>a.cancel());
if(show){
S.style.display='block';const a=sgrow(0,S.offsetHeight,0,12,240);a.onfinish=()=>S.style.overflow='';
E.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.6)'}],{duration:180,fill:'forwards'}).onfinish=function(){E.style.display='none';this.cancel()}
}else{
E.style.display='';E.animate([{opacity:0,transform:'scale(.6)'},{opacity:1,transform:'none'}],{duration:240,easing:'ease-out'});
const a=sgrow(S.offsetHeight,0,12,0,200),end=()=>{S.style.display='none';S.style.overflow=''};a.onfinish=end
}
}
function setMode(on){
if(simple===on)return;
if(on&&editing)$('edc').click();
simple=on;stab='all';paintMode();
flipped($('list'),KEYL,list);save()
}
function setTab(t){if(stab===t)return;stab=t;paintMode(true);flipped($('list'),KEYL,list)}
$('vw').querySelectorAll('.opt').forEach(b=>b.onclick=()=>setMode(b.dataset.v==='b'));
$('st').querySelectorAll('.opt').forEach(b=>b.onclick=()=>setTab(b.dataset.v==='b'?'starred':'all'));
paintMode(true);

/* ---------- selecting several tasks ---------- */

/* range selection like Google Drive: an anchor stays put, the other end moves */
function rangeSel(c){
let a=null,f=null,base=null,last=null;
const idx=(R,k)=>R.findIndex(r=>c.key(r)===k);
const apply=(R,i,j)=>{const lo=Math.min(i,j),hi=Math.max(i,j);c.set.clear();base.forEach(k=>c.set.add(k));for(let n=lo;n<=hi;n++)c.set.add(c.key(R[n]));c.paint()};
return{
pick(k){last=k;a=f=null;base=null},
reset(){a=f=base=last=null},
click(k){
const R=c.rows(),li=last==null?-1:idx(R,last),ci=idx(R,k);
if(li<0||ci<0||!c.set.has(last)&&!c.set.size)return false;
base=new Set(c.set);a=last;f=k;apply(R,li,ci);return true
},
press(step){
const R=c.rows();if(!R.length)return;
let ai=a==null||!c.set.size?-1:idx(R,a),fi=f==null||!c.set.size?-1:idx(R,f);
if(ai<0||fi<0){
const li=last==null?-1:idx(R,last);
if(c.set.size&&li>=0&&c.set.has(last)){ai=fi=li;base=new Set([...c.set].filter(k=>k!==last))}
else if(c.set.size){const ids=R.map((r,n)=>c.set.has(c.key(r))?n:-1).filter(n=>n>=0);if(!ids.length)return;ai=fi=step>0?ids[ids.length-1]:ids[0];base=new Set([...c.set].filter(k=>k!==c.key(R[ai])))}
else{ai=fi=step>0?0:R.length-1;base=new Set();apply(R,ai,fi);a=f=c.key(R[ai]);last=a;R[ai].scrollIntoView({block:'nearest',behavior:'smooth'});return}
}
fi=Math.max(0,Math.min(R.length-1,fi+step));
apply(R,ai,fi);a=c.key(R[ai]);f=c.key(R[fi]);
R[fi].scrollIntoView({block:'nearest',behavior:'smooth'})
}}
}
const rsT=rangeSel({rows:()=>[...$('list').querySelectorAll('.task')].filter(r=>r._k&&!r.classList.contains('tucked')&&!r.classList.contains('stkh')),key:r=>r._k,set:selTasks,paint:()=>{$('list').querySelectorAll('.task').forEach(r=>r.classList.toggle('picked',selTasks.has(r._k)));paintSel()}});
function chosen(){return [...selTasks]}
function selSync(){
const here=new Set([...$('list').querySelectorAll('.task')].map(r=>r._k));
[...selTasks].forEach(k=>{if(!here.has(k))selTasks.delete(k)});
paintSel()
}
function paintSel(){$('list').classList.toggle('selmode',selTasks.size>0);
const n=selTasks.size,B=$('sbar');
$('scount').textContent=n+' selected';
if($('sdone')){
const tk=chosen().filter(k=>!k.e),all=tk.length&&tk.every(k=>k.done);$('sdone').disabled=n>0&&!tk.length;
$('sdone').title=all?'Mark not done':'Mark done';$('sdone').setAttribute('aria-label',$('sdone').title);}
if($('sev')&&n){const al=chosen().every(k=>k.e),b=$('sev');b.title=al?'Turn into tasks':'Turn into events';b.setAttribute('aria-label',b.title);setIcon(b.firstChild,al?'checkbox':'calendar-event')}
if($('srmd')&&n){const ks=chosen(),al=ks.every(k=>k.rm!=null),rb=$('srmd'),pb=$('srpt'),rp=ks.every(k=>repOf(k));
rb.classList.toggle('on',al);rb.title=al&&ks.length===1?'Reminder: '+rmLabel(ks[0]):al?'Change reminders':'Remind me';rb.setAttribute('aria-label',rb.title);setIcon(rb.firstChild,al?'bell-ringing':'bell');
pb.classList.toggle('on',rp);pb.title=rp&&ks.length===1?'Repeats: '+repLabel(repOf(ks[0])):rp?'Change repeat':'Repeat';pb.setAttribute('aria-label',pb.title)}
if($('sstar')&&n){const al=chosen().every(k=>k.s),b=$('sstar');b.classList.toggle('on',al);if(b.firstChild.getAttribute&&b.firstChild.getAttribute('fill')!==(al?'currentColor':'none'))b.firstChild.setAttribute('fill',al?'currentColor':'none');b.title=al?'Remove star from selected':'Star selected';b.setAttribute('aria-label',b.title)}
if((n>0)===barOn)return;
barOn=n>0;
/* the bar floats over the day header, so the list never shifts under the cursor */
B.getAnimations().forEach(a=>a.cancel());$('dhead').classList.toggle('hid',barOn);
if(barOn){B.style.display='block';if(!still())selIn(B)}
else{const end=()=>{if(!barOn)B.style.display='none'};if(still())end();else selOut(B).onfinish=end}
}
/* selection bars drop in from above while the header under them sinks away, and rise back out */
function selIn(B){return B.animate([{opacity:0,transform:'translateY(-10px) scale(.985)',filter:'blur(3px)'},{opacity:1,transform:'none',filter:'blur(0px)'}],{duration:300,easing:'cubic-bezier(.2,.8,.2,1)'})}
function selOut(B){return B.animate([{opacity:1,transform:'none',filter:'blur(0px)'},{opacity:0,transform:'translateY(-8px) scale(.985)',filter:'blur(3px)'}],{duration:200,easing:'cubic-bezier(.4,0,1,1)'})}
function clearSel(){rsT.reset();selTasks.clear();$('list').querySelectorAll('.task.picked').forEach(r=>r.classList.remove('picked'));paintSel()}
function toggleSel(r){haptic('select');const k=r._k;if(selTasks.has(k))selTasks.delete(k);else selTasks.add(k);r.classList.toggle('picked',selTasks.has(k));if(selTasks.has(k))rsT.pick(k);paintSel()}
(()=>{
const bar=$('sbar').firstChild;
const mk=(id,ic,label,fn)=>{const b=ibtn(ic,label,fn,'ghost');b.id=id;bar.append(b);return b};
mk('sdone','checks','Mark done',()=>{
const ks=chosen().filter(k=>!k.e),to=!ks.every(k=>k.done),rows=[...$('list').querySelectorAll('.task')].filter(r=>ks.includes(r._k));if(!ks.length)return;
ks.forEach(k=>k.done=to);
rows.forEach((r,i)=>{const go=()=>{const x=r.querySelector('input.ck');if(x)x.checked=to;r.classList.toggle('done',to)};if(still())go();else setTimeout(go,Math.min(i*18,160))});
ks.filter(k=>!rows.some(r=>r._k===k)).length&&draw();
cal();$('mvb').disabled=!tasks.some(k=>k.d===sel&&!k.done&&!k.e);paintSel();save()});
mk('sev','calendar-event','Turn into events',()=>{const ks=chosen();if(!ks.length)return;const to=!ks.every(k=>k.e);setKind(ks,to);haptic(10);flipped($('list'),KEYL,draw);paintSel();save()});
mk('srmd','bell','Remind me',()=>{const ks=chosen();if(ks.length)remindMenu($('srmd'),ks)});
mk('srpt','repeat','Repeat',()=>{const ks=chosen();if(ks.length)repeatMenu($('srpt'),ks)});
{const sb=mk('sstar','star','Star or unstar',()=>{
const ks=chosen(),to=!ks.every(k=>k.s),rows=[...$('list').querySelectorAll('.task')].filter(r=>ks.includes(r._k));
ks.forEach(k=>k.s=to);
const pop=(ic,on)=>{if(still())return;ic.animate(on?[{transform:'scale(.55) rotate(-30deg)'},{transform:'scale(1.3) rotate(10deg)',offset:.55},{transform:'none'}]:[{transform:'scale(1.15)'},{transform:'scale(.6) rotate(20deg)',opacity:.6},{transform:'none'}],{duration:360,easing:'ease-out'})};
sb.classList.toggle('on',to);sb.firstChild.replaceWith(starSvg(to));pop(sb.firstChild,to);
rows.forEach((r,i)=>{const go=()=>{const b=r.querySelector('button.star');if(!b)return;const ic=b.firstChild;
if(to){b.classList.add('on');r.classList.add('son');b.title='Remove star';b.setAttribute('aria-label',b.title);ic.setAttribute('fill','currentColor');pop(ic,true)}
else{r.classList.add('flash');const fin=()=>{b.classList.remove('on');r.classList.remove('son');b.title='Star task';b.setAttribute('aria-label',b.title);ic.setAttribute('fill','none');r.classList.remove('flash')};
if(still())fin();else{const a=ic.animate([{transform:'none',opacity:1},{transform:'scale(.3) rotate(30deg)',opacity:0}],{duration:240,easing:'ease-in',fill:'forwards'});a.onfinish=()=>{fin();a.cancel()}}}};
if(still())go();else setTimeout(go,Math.min(i*18,160))});
if(simple&&stab==='starred'&&!to)setTimeout(draw,Math.min(rows.length*18,160)+380);
paintSel();save()});
sb.classList.add('star');sb.firstChild.replaceWith(starSvg(false))}
mk('sdel','trash','Delete selected',()=>{
const ks=chosen(),rows=[...$('list').querySelectorAll('.task')].filter(r=>selTasks.has(r._k));if(!rows.length)return;
let n=rows.length;
const gone=new Set(ks);tasks.forEach(t=>{if(t.p!=null&&gone.has(byId(t.p)))gone.add(t)});
rows.forEach(r=>vanish(r,()=>{if(--n===0){goneRep([...gone]);tasks=tasks.filter(k=>!gone.has(k));selTasks.clear();draw();save()}}))
});
bar.append($('sstar'));/* the star sits last, so nothing shifts under it */
bar.prepend(mk('sx','x','Clear selection',clearSel));
})();
$('list').addEventListener('click',e=>{
const r=e.target.closest('.task');if(!r||!r._k||e.target.closest('button,input.ck'))return;
if(e.shiftKey&&rsT.click(r._k)){e.preventDefault();e.stopPropagation();return}
if(e.target.closest('input'))return;
e.preventDefault();e.stopPropagation();
/* Ctrl/Cmd+click adds or removes one task; a plain click selects just that task (double-click renames it) */
if(e.ctrlKey||e.metaKey){toggleSel(r);return}
if(e.detail>1)return;
if(selTasks.size===1&&selTasks.has(r._k)){toggleSel(r);return}
rsT.reset();selTasks.clear();$('list').querySelectorAll('.task.picked').forEach(q=>q.classList.remove('picked'));toggleSel(r)
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&selTasks.size&&!typing())clearSel()});
/* anything other than the selected tasks and their bar lets go of the selection: another task (its
   checkbox, buttons or a drag), a menu, the calendar... (touch keeps tap-to-add-more) */
document.addEventListener('pointerdown',e=>{if(!selTasks.size||sorting||e.ctrlKey||e.metaKey||e.shiftKey)return;
const r=e.target.closest('#list .task');
if(r?(e.pointerType==='mouse'&&r._k&&!selTasks.has(r._k)):!e.target.closest('#sbar,#set,#mv,#sb,.cfm,.cmenu'))clearSel()},true);
paintSel();

/* ---------- notes: select several, drag into folders ---------- */
const nkey=it=>it.t+it.id;
const rsN=rangeSel({rows:()=>[...$('body').querySelectorAll('.card,.row')].filter(x=>x._it),key:r=>nkey(r._it),set:selItems,paint:()=>paintNSel()});
const folderOf=id=>folders.find(f=>f.id===id);
const inside=(fid,anc)=>{for(let x=folderOf(fid),n=0;x&&n<60;n++){if(x.id===anc)return true;x=folderOf(parentOf(x))}return false};
function selData(){return [...selItems].map(k=>({t:k[0],id:Number(k.slice(1))}))}
function canMoveTo(its,id){return its.every(it=>it.t==='n'||(it.id!==id&&!(id!=null&&inside(id,it.id))))}
function flip2(fn){
const B=$('body'),first=new Map(),h0=B.offsetHeight,looks=still()?null:cardLooks();
B.querySelectorAll('.card,.row').forEach(x=>{if(x._it)first.set(nkey(x._it),x.getBoundingClientRect())});
fn();
if(still())return;
const h1=B.offsetHeight;if(h0&&h1&&Math.abs(h0-h1)>1){const a=slide(B,h0,h1,320);if(a)a.onfinish=()=>B.style.overflow=''}
[...B.querySelectorAll('.card,.row')].filter(x=>x._it&&first.has(nkey(x._it))).map(x=>[x,first.get(nkey(x._it)),x.getBoundingClientRect()]).forEach(([x,f,r])=>{
const dx=f.left-r.left,dy=f.top-r.top;
if(Math.abs(dx)+Math.abs(dy)>1)x.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],{duration:340,easing:spring})
});
playCardLooks(looks)
}
function applyMove(its,id){
its.forEach(it=>{if(it.t==='n'){const n=notes.find(x=>x.id===it.id);if(n)n.f=id}else{const f=folderOf(it.id);if(f)f.p=id}});
selItems.clear();nBarOn=false
}
function buildNSel(){
const w=el('div',null,'nsel','display:none'),bar=el('div',null,'selbar');
const cnt=el('span',null,'cnt'),sp=el('span',null,'sp'),pick=btn(null,()=>moveMenu(pick),'mvto');pick.type='button';pick.setAttribute('aria-label','Move selected to');pick.setAttribute('aria-haspopup','menu');pick.append(el('span','Move to'),icon('chevron-down'));
const objs=()=>selData().map(i=>i.t==='f'?folders.find(f=>f.id===i.id):notes.find(n=>n.id===i.id)).filter(Boolean);
/* same actions, in the same order, as on a single note or folder: color, delete, star */
const col=ibtn('palette','Icon color',()=>{const os=objs();if(os.length)colorMenu(col,os)},'ghost');
const st=ibtn('star','Star or unstar',()=>{const os=objs();if(!os.length)return;const to=!os.every(o=>o.s);os.forEach(o=>o.s=to);save();
st.firstChild.replaceWith(starSvg(to));st.classList.toggle('on',to);if(!still())st.firstChild.animate(to?[{transform:'scale(.55) rotate(-30deg)'},{transform:'scale(1.3) rotate(10deg)',offset:.55},{transform:'none'}]:[{transform:'scale(1.15)'},{transform:'scale(.6) rotate(20deg)',opacity:.6},{transform:'none'}],{duration:360,easing:'ease-out'});
setTimeout(()=>flip2(files),starView&&!to?300:0)},'ghost star');st.firstChild.replaceWith(starSvg(false));
const del=ibtn('trash','Delete selected',delSel),x=ibtn('x','Clear selection',clearNSel,'ghost');
bar.append(x,cnt,sp,pick,col,del,st);w.append(bar);w._st=st;
w.style.display=selItems.size?'block':'none';nBarOn=selItems.size>0;
w._cnt=cnt;w._pick=pick;
setTimeout(paintNSel,0);
return w
}
function paintNSel(){
const n=selItems.size,B=$('body');
B.querySelectorAll('.card,.row').forEach(x=>{if(x._it){x.classList.toggle('picked',selItems.has(nkey(x._it)));x.classList.toggle('cut',ncut.has(nkey(x._it)))}});
if(!nsb||!nsb.isConnected)return;
nsb._cnt.textContent=n+' selected';
if(n&&nsb._st){const os=selData().map(i=>i.t==='f'?folders.find(f=>f.id===i.id):notes.find(x=>x.id===i.id)).filter(Boolean),al=os.length&&os.every(o=>o.s),b=nsb._st;if(b.classList.contains('on')!==!!al){b.classList.toggle('on',!!al);b.firstChild.setAttribute('fill',al?'currentColor':'none')}b.title=al?'Remove star from selected':'Star selected';b.setAttribute('aria-label',b.title)}
if(n){
const its=selData();nsb._pick.disabled=!canMoveTo(its,null)&&!folders.some(f=>canMoveTo(its,f.id))
}
$('body').classList.toggle('selmode',n>0);
const hb=nsb.previousElementSibling;
if((n>0)===nBarOn&&(nsb.style.display!=='none')===(n>0))return;
nBarOn=n>0;
/* like the tasks bar: it floats over the notes toolbar and pushes it out, so nothing below moves */
nsb.getAnimations().forEach(a=>a.cancel());if(hb&&hb.classList.contains('nbar'))hb.classList.toggle('hid',nBarOn);
if(n>0){nsb.style.display='block';if(!still())selIn(nsb)}
else{const end=()=>{if(!nBarOn)nsb.style.display='none'};if(still())end();else selOut(nsb).onfinish=end}
}
function clearNSel(){rsN.reset();selItems.clear();paintNSel()}
/* ---------- drag to select: sweep a box from anywhere on the page, like Notion ---------- */
(()=>{
const SKIP='input,textarea,select,a,label,[contenteditable],.task,.card,.row,.rich,.tools,#strip,.tab,.bub,#set,.gate,.cmenu,#mv,.pop,.seltk,.tok,#glass,.grip';
let pend=false;document.addEventListener('selectstart',e=>{if(pend)e.preventDefault()},true);
const zones=[
{on:()=>$('vT').style.display!=='none',ref:()=>$('list'),rows:()=>[...$('list').querySelectorAll('.task')].filter(r=>r._k&&!r.classList.contains('tucked')&&r.offsetHeight),key:r=>r._k,set:selTasks,apply:rows=>{rows.forEach(r=>r.classList.toggle('picked',selTasks.has(r._k)));paintSel()},reset:()=>rsT.reset()},
{on:()=>$('vN').style.display!=='none',ref:()=>$('body'),rows:()=>[...$('body').querySelectorAll('.card,.row')].filter(x=>x._it&&x.offsetHeight),key:x=>nkey(x._it),set:selItems,apply:()=>paintNSel(),reset:()=>rsN.reset()}];
document.addEventListener('pointerdown',e=>{
if(e.button!==0||e.pointerType!=='mouse'||sorting||!(e.target===document.documentElement||e.target===document.body||$('gn').contains(e.target))||(e.target.closest&&e.target.closest(SKIP)))return;
const z=zones.find(z=>z.on());if(!z)return;pend=true;
const add=e.ctrlKey||e.metaKey||e.shiftKey,base=add?new Set(z.set):new Set(),x0=e.clientX,y0=e.clientY;
let on=false,box=null,raf=0,cx=x0,cy=y0,cache=null,lastL=-1,lastT=-1,lastW=-1,lastH=-1;const RF=z.ref(),ry0=RF.getBoundingClientRect().top;let cyL=y0-ry0;
/* row positions are read once, relative to the list, so each frame only does arithmetic */
const measure=()=>{const ry=RF.getBoundingClientRect().top;cache=z.rows().map(w=>{const q=w.getBoundingClientRect();return{w,k:z.key(w),l:q.left,r:q.right,t:q.top-ry,b:q.bottom-ry}})};
const frame=()=>{raf=0;if(!box)return;const ry=RF.getBoundingClientRect().top,ya=y0+ry-ry0,yb=cyL+ry;
const L0=Math.min(x0,cx),R0=Math.max(x0,cx),T0=Math.min(ya,yb),B0=Math.max(ya,yb),l=Math.max(0,L0),r=Math.min(innerWidth,R0),t=Math.max(0,T0),b=Math.min(innerHeight,B0);
if(l!==lastL||t!==lastT){lastL=l;lastT=t;box.style.transform='translate3d('+l+'px,'+t+'px,0)'}
if(r-l!==lastW){lastW=r-l;box.style.width=lastW+'px'}if(b-t!==lastH){lastH=b-t;box.style.height=lastH+'px'}
const hit=new Set(base),tt=T0-ry,bb=B0-ry;
for(const c of cache)if(c.r>L0&&c.l<R0&&c.b>tt&&c.t<bb)hit.add(c.k);
let same=hit.size===z.set.size;if(same)for(const k of hit)if(!z.set.has(k)){same=false;break}
if(!same){z.set.clear();hit.forEach(k=>z.set.add(k));z.apply(cache.map(c=>c.w))}};
const tick=()=>{if(!box)return;if(!raf)frame();requestAnimationFrame(tick)};
const move=ev=>{if(ev.pointerId!==e.pointerId)return;cx=ev.clientX;cy=ev.clientY;cyL=cy-RF.getBoundingClientRect().top;
if(!on){if(Math.hypot(cx-x0,cy-y0)<5)return;on=true;marqOn=true;z.reset();measure();
try{getSelection().removeAllRanges()}catch(_){}
document.documentElement.style.userSelect='none';
box=document.createElement('div');box.setAttribute('aria-hidden','true');
const dk=$('gn').classList.contains('dark');
box.style.cssText='position:fixed;left:0;top:0;width:0;height:0;z-index:2147483000;pointer-events:none;border-radius:calc(7px * var(--sq,1));corner-shape:var(--cs,round);contain:strict;background:'+(dk?'rgba(140,170,230,.16)':'rgba(100,140,215,.13)')+';border:1px solid '+(dk?'rgba(160,190,240,.55)':'rgba(90,130,210,.5)')+';box-shadow:inset 0 0 0 .5px rgba(255,255,255,.3);will-change:transform';
document.body.append(box);if(!still())box.animate([{opacity:0},{opacity:1}],{duration:120});requestAnimationFrame(tick)}
if(!raf)raf=requestAnimationFrame(frame)};
const up=ev=>{if(ev.pointerId!==e.pointerId)return;pend=false;
document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',up);
marqOn=false;if(!on)return;cancelAnimationFrame(raf);raf=0;frame();if(cache)z.apply(cache.map(c=>c.w));document.documentElement.style.userSelect='';
const bx=box;box=null;if(still())bx.remove();else bx.animate([{opacity:1},{opacity:0}],{duration:160,easing:'ease-out'}).onfinish=()=>bx.remove();
const eat=c=>{c.stopPropagation();c.preventDefault()};document.addEventListener('click',eat,true);setTimeout(()=>document.removeEventListener('click',eat,true),0)};
document.addEventListener('pointermove',move,{passive:true});document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up)
});
})();
function delSel(){
const its=selData();if(!its.length)return;
const nF=its.filter(i=>i.t==='f').length;
ask(its.length===1?'Delete 1 item?':'Delete '+its.length+' items?',nF?'Folders are removed, but the notes and folders inside them move up one level.':'The selected notes will be deleted.','Delete',()=>delNow(its))
}
function delNow(its0){
const its=its0||selData();if(!its.length)return;
const gone=new Set(its.map(i=>i.t+i.id));
const els=[...$('body').querySelectorAll('.card,.row')].filter(x=>x._it&&gone.has(nkey(x._it)));
let left=els.length||1;
const finish=()=>flip2(()=>{
its.filter(i=>i.t==='n').forEach(i=>{open=open.filter(o=>o!==i.id);notes=notes.filter(n=>n.id!==i.id)});
const depth=f=>{let d=0;for(let x=f;x&&d<60;d++)x=folderOf(parentOf(x));return d};
its.filter(i=>i.t==='f').map(i=>folderOf(i.id)).filter(Boolean).sort((a,b)=>depth(b)-depth(a)).forEach(fo=>{
const to=parentOf(fo);notes.forEach(n=>{if(n.f===fo.id)n.f=to});folders.forEach(g=>{if(parentOf(g)===fo.id)g.p=to});folders=folders.filter(g=>g!==fo)
});
if(cur!=null&&!folderOf(cur))cur=null;
selItems.clear();nBarOn=false;files()
});
if(!els.length){finish();return}
els.forEach(x=>fadeOut(x,()=>{if(--left===0)finish()}))
}
(()=>{
const B=$('body');
B.addEventListener('click',e=>{
if(active!==null)return;
const w=e.target.closest('.card,.row');if(!w||!w._it||e.target.closest('.act'))return;
const k=nkey(w._it);
if(e.shiftKey&&rsN.click(k)){e.preventDefault();e.stopPropagation();return}
if(e.ctrlKey||e.metaKey||selItems.size){e.preventDefault();e.stopPropagation();if(selItems.has(k))selItems.delete(k);else{selItems.add(k);rsN.pick(k)}paintNSel()}
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&selItems.size&&!typing())clearNSel()});
document.addEventListener('pointerdown',e=>{if(!selItems.size||sorting||e.ctrlKey||e.metaKey||e.shiftKey)return;
const x=e.target.closest('#body .card,#body .row');
if(x?(e.pointerType==='mouse'&&x._it&&!selItems.has(nkey(x._it))):!e.target.closest('.selbar,#set,#sb,[data-drop],.cfm,.cmenu'))clearNSel()},true);
B.addEventListener('pointerdown',e=>{
if(sorting||e.button!==0||!e.isPrimary||active!==null)return;
const w=e.target.closest('.card,.row');if(!w||!w._it||e.target.closest('.act'))return;
const touch=e.pointerType!=='mouse';
const st={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,px:e.clientX,on:false,wait:false,timer:0,tgt:null,hot:null,L:[],raf:0,v:0};
let els=[w];sorting=true;
const all=()=>[...B.querySelectorAll('.card,.row')].filter(x=>x._it);
const hot=t=>{const c=t&&t.el;if(st.hot&&st.hot!==c)st.hot.classList.remove('dropin');if(c)c.classList.add('dropin');st.hot=c||null;st.tgt=t||null};
const its=()=>els.map(x=>x._it);
const ctr=r=>[r.left+r.width/2,r.top+r.height/2];
const tf=(x,y,r,k)=>'translate('+x+'px,'+y+'px) translate(-50%,-50%) rotate('+r+'deg) scale('+k+')';
const frame=()=>{
/* every card rides a spring: the front one is stiff, so it stays close to the pointer but still swings and tilts as it lags,
   and the cards behind trail a little more */
st.L.forEach((l,i)=>{
{const a=fk(l.k);l.x+=(st.x+l.ox-l.x)*a;l.y+=(st.y+l.oy-l.y)*a}
const lag=l.x-(st.x+l.ox),rot=l.rot+Math.max(-12,Math.min(12,-lag*.2));
l.s+=((st.tgt?.88:1)-l.s)*fk(.2);
l.e.style.transform=tf(l.x,l.y,rot,l.s)
});
st.raf=requestAnimationFrame(frame)
};
const begin=()=>{
st.on=true;clearTimeout(st.timer);swallow=true;
els=selItems.has(nkey(w._it))&&selItems.size>1?all().filter(x=>selItems.has(nkey(x._it))):[w];
document.documentElement.classList.add('dragging');
const n=els.length,isF=w._it.t==='f',label=w.querySelector('.nm').textContent,layers=Math.min(n,3);
for(let i=layers-1;i>=0;i--){
const h=el0('div','ngh'+(i?' back':'')),c=el0('div','ngc');
c.append(icon(isF?'folder':w.classList.contains('vtile')?'microphone':'file-text'),el0('span','nl',label));if(w.classList.contains('fc')){c.classList.add('fc');c.style.setProperty('--fc',w.style.getPropertyValue('--fc'))}h.append(c);
if(!i&&n>1){const b=el0('span','ngn',n);h.append(b);if(!still())b.animate([{transform:'scale(.3)',opacity:0},{transform:'scale(1.25)',opacity:1,offset:.6},{transform:'scale(1)',opacity:1}],{duration:320,delay:60,easing:'ease-out',fill:'backwards'})}
h.style.transform=tf(st.x,st.y,0,1);$('gn').append(h);
st.L[i]={e:h,x:st.x,y:st.y,ox:i*7,oy:i*7,k:[.55,.36,.26][i],rot:[0,3.5,-3][i],s:1};
if(!still())c.animate([{transform:'scale(.6)',opacity:0},{transform:'none',opacity:1}],{duration:240,easing:'cubic-bezier(.3,1.5,.5,1)'})
}
els.forEach(x=>{x.style.transition='opacity .2s';x.style.opacity='.35'});
const sel=getSelection();if(sel)sel.removeAllRanges();
try{document.documentElement.setPointerCapture(e.pointerId)}catch(_){}
haptic('lift');
st.raf=requestAnimationFrame(frame)
};
const move=ev=>{
if(ev.pointerId!==e.pointerId)return;
st.x=ev.clientX;st.y=ev.clientY;
if(!st.on){const d=Math.hypot(st.x-st.x0,st.y-st.y0);if(st.wait){if(d>8)finish();return}if(d<6)return;begin()}
const t=document.elementFromPoint(st.x,st.y),c=t&&t.closest?t.closest('.card,.row,[data-drop]'):null;
let tg=null;
if(c){
if(c.dataset&&c.dataset.drop!==undefined){const id=c.dataset.drop===''?null:Number(c.dataset.drop);if(id!==cur&&canMoveTo(its(),id))tg={el:c,id}}
else if(c._it&&c._it.t==='f'&&!els.includes(c)&&canMoveTo(its(),c._it.id))tg={el:c,id:c._it.id}
}
hot(tg)
};
const cleanup=()=>{
cancelAnimationFrame(st.raf);st.L.forEach(l=>l.e.remove());st.L=[];
els.forEach(x=>{['transform','transition','scale','willChange','opacity','pointerEvents'].forEach(q=>x.style[q]='');x.classList.remove('lifting')});
if(st.hot){st.hot.classList.remove('dropin');st.hot=null}
document.documentElement.classList.remove('dragging');sorting=false
};
const block=ev=>{if(st.on||st.wait)ev.preventDefault()};
const stop=()=>{document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',up);document.removeEventListener('touchmove',block);clearTimeout(st.timer);try{document.documentElement.releasePointerCapture(e.pointerId)}catch(_){}};
function finish(){stop();if(!st.on){sorting=false;return}cleanup()}
function up(ev){
if(ev.pointerId!==e.pointerId)return;
stop();
if(!st.on){sorting=false;return}
setTimeout(()=>{swallow=false},80);
document.documentElement.classList.remove('dragging');
cancelAnimationFrame(st.raf);
const tg=ev.type==='pointercancel'?null:st.tgt;
if(tg){
const data=its(),[tx,ty]=ctr(tg.el.getBoundingClientRect()),sameBar=!!tg.el.closest('#tabs'),isBtn=tg.el.matches('button');
const arrive=()=>{
st.L.forEach(l=>l.e.remove());st.L=[];
flip2(()=>{
if(st.hot){st.hot.classList.remove('dropin');st.hot=null}
applyMove(data,tg.id);files()
});
sorting=false;
if(still())return;
let again=null;
if(isBtn)again=document.querySelector((sameBar?'#tabs':'#body')+' [data-drop="'+(tg.id==null?'':tg.id)+'"]');
else again=all().find(x=>x._it.t==='f'&&x._it.id===tg.id);
if(again){
again.animate([{scale:'1'},{scale:'1.12',offset:.35},{scale:'1'}],{duration:380,easing:'ease-out'});
if(!again.classList.contains('row'))again.animate([{boxShadow:'0 0 0 0 rgba(125,159,224,.75)'},{boxShadow:'0 0 0 12px rgba(125,159,224,0)'}],{duration:480,easing:'ease-out'})
}
};
if(still()){st.L.forEach(l=>l.e.remove());st.L=[];arrive();return}
let pend=st.L.length;
st.L.forEach((l,i)=>{
const a=l.e.animate([{transform:l.e.style.transform,opacity:1},{transform:tf(l.x+(tx-l.x)*.55,l.y+(ty-l.y)*.55,l.rot*.5,.7),opacity:1,offset:.55},{transform:tf(tx,ty,0,.18),opacity:0}],{duration:340,delay:i*35,easing:'cubic-bezier(.5,0,.35,1)',fill:'forwards'});
a.onfinish=()=>{if(--pend===0)arrive()}
});
els.forEach(x=>x.animate([{opacity:.35,scale:'1'},{opacity:0,scale:'.88'}],{duration:260,easing:'ease-in',fill:'forwards'}));
return
}
/* nowhere to drop: the stack flies back to where it came from */
if(still()){cleanup();return}
const [hx,hy]=ctr(w.getBoundingClientRect());
let pend=st.L.length;
st.L.forEach((l,i)=>{
const a=l.e.animate([{transform:l.e.style.transform,opacity:1},{transform:tf(hx,hy,0,.9),opacity:1,offset:.6},{transform:tf(hx,hy,0,.8),opacity:0}],{duration:340,delay:i*20,easing:'cubic-bezier(.3,1.15,.5,1)',fill:'forwards'});
a.onfinish=a.oncancel=()=>{if(--pend===0)cleanup()}
});
els.forEach(x=>{x.style.opacity=''})
}
document.addEventListener('pointermove',move);document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);
if(touch)document.addEventListener('touchmove',block,{passive:false});
if(touch)st.wait=true,st.timer=setTimeout(()=>{st.wait=false;begin()},280)
})
})();

/* the selection bar's Move to: a glass dropdown of the places the selection can go */
function moveMenu(a){
const had=cmenu&&cmenu._a===a;closeMenu();if(had)return;
const its=selData();if(!its.length)return;
const m=el0('div','g cmenu rmenu mvmenu');m._a=a;m.setAttribute('role','menu');
const here=id=>its.every(it=>it.t==='n'?(notes.find(n=>n.id===it.id)||{}).f==id:(folders.find(f=>f.id===it.id)||{}).p==id),ok=id=>canMoveTo(its,id)&&!here(id);
const go=id=>{closeMenu();if(canMoveTo(selData(),id))flip2(()=>{applyMove(selData(),id);files()})};
if(ok(null))mOpt(m,'home','All files',false,()=>go(null));
folders.filter(f=>ok(f.id)).map(f=>({f,name:pathOf(f)||'Untitled'})).sort((x,y)=>x.name.localeCompare(y.name)).forEach(({f,name})=>{const b=mOpt(m,'folder',name,false,()=>go(f.id));if(f.col){const i=b.querySelector('.ti');if(i)i.style.setProperty('color',f.col,'important')}});
if(!m.children.length)return;
a.classList.add('open');a.setAttribute('aria-expanded','true');
menuAt(a,m);
const obs=new MutationObserver(()=>{if(!m.isConnected||cmenu!==m){a.classList.remove('open');a.setAttribute('aria-expanded','false');obs.disconnect()}});obs.observe($('gn'),{childList:true});
}
/* ---------- undo and redo for everything you add, move or delete ---------- */
function histGo(dir){
hist.check();
const from=dir<0?hist.u:hist.r,to=dir<0?hist.r:hist.u;
if(!from.length)return;
const now=hist.take(),x=from.pop();to.push(now);
const L=$('list'),wasOpen=open.join(),calm=still();
/* where everything sits now, so undo and redo can play the action backwards from here */
const olds=[...L.children].filter(c=>!c._ghost),first=new Map();olds.forEach(c=>{const k=KEYL(c);if(k)first.set(k,c.getBoundingClientRect().top)});
const doneWas=new Map(tasks.map(k=>[k,k.done])),looks=calm?null:taskLooks(),wasActive=active,wasCur=cur,barWas=nBarOn&&selItems.size,fname=()=>$('body').querySelector('.nbar input[aria-label="Folder name"]'),name0=fname()&&fname().value;
const B=$('body'),br=B.getBoundingClientRect(),cards=new Map();if(!calm)B.querySelectorAll('.card,.row').forEach(c=>{if(c._it)cards.set(nkey(c._it),[c,c.getBoundingClientRect()])});
const put=(o,j)=>{const d=JSON.parse(j);Object.keys(o).forEach(k=>delete o[k]);return Object.assign(o,d)};
const sig=()=>notes.map(n=>n.id+(n.col||'')+(n.s?1:0)).join()+'|'+folders.map(f=>f.id+(f.col||'')+(f.s?1:0)).join(),sig0=sig();
cats=x.c.map(([o,j])=>put(o,j));tasks=x.t.map(([o,j])=>put(o,j));reps=(x.r||[]).map(([o,j])=>put(o,j));folders=x.f.map(([o,j])=>put(o,j));
notes=x.n.map(([o,f,c,st])=>{o.f=f;if(c===undefined)delete o.col;else o.col=c;if(st)o.s=st;else delete o.s;return o});
uid=Math.max(uid,x.uid);hist.snap=x;hist.key=hist.keyOf(x);hist.t=0;
selTasks.clear();cutSet.clear();selItems.clear();nBarOn=false;picking=null;
open=open.filter(id=>notes.some(n=>n.id===id));
if(!notes.some(n=>n.id===active))active=null;
if(cur!=null&&!folders.some(f=>f.id===cur))cur=null;
quietList=true;try{draw()}finally{quietList=false}
if(!calm){histPlay(L,olds,first,doneWas);playTaskLooks(looks)}
if(editing)editorLooks();
/* an open note or folder that this step takes away: the usual switch to what's shown instead */
if(active!==wasActive||cur!==wasCur)showFiles();
else if(active===null||open.join()!==wasOpen||sig()!==sig0){
const M=cardLooks();flip2(files);
if(!calm&&active===null){
cardsIn(M);
if(fname()&&name0!==fname().value)crossField(fname());
/* the selection is let go by this step: its bar leaves the way it does on Escape */
if(barWas&&nsb){nsb.style.display='block';const hb=nsb.previousElementSibling;hb.classList.add('hid');hb.offsetWidth;paintNSel()}
const B2=$('body'),b2=B2.getBoundingClientRect(),here=new Set();
B2.querySelectorAll('.card,.row').forEach(c=>{if(!c._it)return;here.add(nkey(c._it))});
/* notes and folders the step takes away shrink out where they were */
if(B2===B)cards.forEach(([c,r],k)=>{if(here.has(k)||!r.width)return;
c._ghost=1;c.classList.remove('picked','dropin');Object.assign(c.style,{position:'absolute',left:(r.left-b2.left-B2.clientLeft)+'px',top:(r.top-b2.top-B2.clientTop)+'px',width:r.width+'px',height:r.height+'px',margin:'0',pointerEvents:'none',zIndex:'0'});B2.append(c);
c.animate([{transform:'none',opacity:1},{transform:'scale(.92)',opacity:0}],{duration:200,easing:'ease-in',fill:'forwards'}).onfinish=()=>c.remove()})}
}
save()
}
/* every press acts at once: a step still playing jumps to its end, and the next one starts from there */
const HIST_FADE=140,HIST_FOLD=200;
function histPress(d){histFlush();histGo(d)}
function histFlush(){
[...$('list').children,...$('ed').children].forEach(c=>{if(c._ghost)c.remove();else c.getAnimations().forEach(a=>{try{a.finish()}catch(e){}})});
$('body').querySelectorAll('.card,.row').forEach(c=>{if(c._ghost)c.remove();else c.getAnimations().forEach(a=>{try{a.finish()}catch(e){}})})}
/* undo and redo play the change backwards: rows that come back unfold, rows that go fold away, moved rows glide, ticks untick */
function histPlay(L,olds,first,doneWas){
const now=new Map();[...L.children].forEach(c=>{const k=KEYL(c);if(k)now.set(k,c)});
/* rows the step removes go back in where they were, to fold away */
const ghosts=[];let prev=null;
olds.forEach(c=>{const k=KEYL(c);if(!k)return;if(now.has(k)){prev=now.get(k);return}
c._ghost=1;c.classList.remove('hov','fx','sel');if(prev)prev.after(c);else L.prepend(c);prev=c;ghosts.push(c)});
/* rows the step brings back start folded, so the rest only glide if they really moved */
const fresh=[...now.values()].filter(c=>!first.has(KEYL(c)));
const FOLD0={height:'0px',minHeight:'0px',marginTop:'0px',marginBottom:'0px',paddingTop:'0px',paddingBottom:'0px'};
const FOLD={height:'0px',minHeight:'0px',marginTop:'0px',marginBottom:'0px',paddingTop:'0px',paddingBottom:'0px',opacity:'0',overflow:'hidden'};
const full=fresh.map(c=>{const s=getComputedStyle(c);return{height:c.offsetHeight+'px',minHeight:s.minHeight,marginTop:s.marginTop,marginBottom:s.marginBottom,paddingTop:s.paddingTop,paddingBottom:s.paddingBottom,opacity:1}});
fresh.forEach(c=>Object.assign(c.style,FOLD));
[...now].map(([k,c])=>[c,first.has(k)?first.get(k)-c.getBoundingClientRect().top:0]).forEach(([c,d])=>{if(Math.abs(d)>.5)glideRow(c,d)});
fresh.forEach((c,i)=>{Object.keys(FOLD).forEach(p=>c.style[p]='');c.style.overflow='hidden';const f=full[i];delete f.opacity;
c.animate([FOLD0,f],{duration:HIST_FOLD,easing:'cubic-bezier(.4,0,.2,1)'}).onfinish=()=>{c.style.overflow=''};
c.animate([{opacity:0},{opacity:1}],{duration:HIST_FADE+40,delay:HIST_FOLD,easing:'ease-out',fill:'backwards'})});
/* going rows fade out fully first, and only then does the gap close; coming rows open their gap first, then fade in */
const box=c=>{const s=getComputedStyle(c);return{height:c.offsetHeight+'px',minHeight:s.minHeight,marginTop:s.marginTop,marginBottom:s.marginBottom,paddingTop:s.paddingTop,paddingBottom:s.paddingBottom}};
ghosts.forEach(c=>{c.style.animation='none';c.style.pointerEvents='none';c.style.overflow='hidden';const f=box(c);
c.animate([{opacity:1},{opacity:0}],{duration:HIST_FADE,easing:'ease-in',fill:'forwards'});
c.animate([f,FOLD0],{duration:HIST_FOLD,delay:HIST_FADE,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'}).onfinish=()=>c.remove()});
/* ticked or unticked tasks run their checkbox the other way */
const flips=[];L.querySelectorAll('.task').forEach(r=>{const k=r._k;if(!k||r._ghost||!doneWas.has(k)||doneWas.get(k)===!!k.done)return;const x=r.querySelector('input.ck');if(!x)return;const to=v=>()=>{x.checked=v;r.classList.toggle('done',v)};flips.push([r,to(!k.done),to(!!k.done)])});
replay(flips)
}
document.addEventListener('keydown',e=>{
if(!(e.ctrlKey||e.metaKey)||e.altKey||$('gate'))return;
const k=e.key.toLowerCase();
if((k==='z'||k==='y')&&(!inField()||emptyAdd())){e.preventDefault();histPress(k==='y'||e.shiftKey?1:-1)}
});

/* ---------- copy, cut and paste tasks ---------- */
let clip=null;
function copyTasks(cut){
const set=new Set(selTasks);[...set].forEach(k=>{if(k.p==null)subsOf(k).forEach(q=>set.add(q))});
const ks=[...set].sort((a,b)=>tasks.indexOf(a)-tasks.indexOf(b));if(!ks.length)return;
clip={items:ks.map(k=>{const rp=repOf(k);return{t:k.t,c:k.c,done:!!k.done,s:!!k.s,x:EVF.reduce((o,f)=>{if(k[f]!=null)o[f]=k[f];return o},{}),o:k.i==null?null:k.i,p:k.p!=null&&set.has(byId(k.p))?k.p:null,r:rp?JSON.parse(JSON.stringify(rp.r)):null,until:rp&&rp.until||null,rid:rp?rp.id:null}}),text:ks.map(k=>k.t).join('\n'),cut:cut?ks:null,fresh:true};
cutSet.clear();if(cut)ks.forEach(k=>cutSet.add(k));
$('list').querySelectorAll('.task').forEach(r=>{
r.classList.toggle('cut',cutSet.has(r._k));
if(set.has(r._k)&&!still())r.animate([{scale:'1'},{scale:'.97'},{scale:'1'}],{duration:240,easing:'ease-out'})
});
try{navigator.clipboard.writeText(clip.text).catch(()=>{})}catch(_){}
}
/* the category you last clicked in (anywhere in its part of the list) is where pasted tasks go; nothing is shown for it */
var pasteCat=null;
document.addEventListener('pointerdown',e=>{const L=$('list'),g=L&&L.closest('.g');if(!g||!tasksOn())return;
/* anywhere in the task panel counts, and so does the empty page below it (same columns), but not other panels or popups */
if(!g.contains(e.target)){const r=g.getBoundingClientRect(),o=e.target.closest&&e.target.closest('.g,.pop,.cmenu,dialog,#set,.gate');if(o||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top)return}
let c=null;for(const h of L.querySelectorAll('.chead[data-cid]')){const pr=h.previousElementSibling,top=h.getBoundingClientRect().top,edge=pr?(pr.getBoundingClientRect().bottom+top)/2:top;if(edge<=e.clientY)c=Number(h.dataset.cid);else break}
if(c!=null)pasteCat=c},true);
function pasteTasks(items,cut){
const made=[],ids=new Map();
if(cut){
const gone=new Set(cut.filter(k=>tasks.includes(k)));
tasks.forEach(t=>{if(t.p!=null&&gone.has(byId(t.p))&&!gone.has(t))t.p=null});
goneRep([...gone]);tasks=tasks.filter(k=>!gone.has(k))
}
const hasKid=it=>it.o!=null&&items.some(x=>x.p===it.o);
items.forEach(it=>{if(hasKid(it))ids.set(it.o,uid++)});
const byO=new Map(),merged=[];
items.forEach(it=>{
const par=it.p!=null?byO.get(it.p)||null:null;
const k={t:it.t,c:par?par.c:cats.some(c=>c.id===pasteCat)?pasteCat:(cats.some(c=>c.id===it.c)?it.c:cat0().id),d:sel,done:!!it.done};if(it.x)Object.assign(k,it.x);
if(it.s)k.s=true;
/* a repeating task stays repeating. On a day its own series already lands on, it becomes (or merges into) that day's copy;
   elsewhere a cut one keeps its series and just changes day, and a copy starts its own series from here */
if(it.r&&!par){const own=reps.find(r=>r.id===it.rid);
if(own&&occurs(own,sel)){const ex=tasks.find(t=>t.rid===own.id&&t.rd===sel&&!made.includes(t));
if(ex){if(it.s)ex.s=true;if(hasKid(it)){if(ex.i==null)ex.i=uid++;}byO.set(it.o,ex);merged.push(ex);return}
k.rid=own.id;k.rd=sel;own.skip=own.skip.filter(x=>x!==sel)}
else if(cut&&own&&!tasks.some(t=>t.rid===own.id&&t.rd===sel)){k.rid=own.id;k.rd=sel}
else{const nr={id:uid++,t:it.t,c:k.c,from:sel,r:it.r,skip:[]};if(it.x)Object.assign(nr,it.x);if(it.until&&it.until>=sel)nr.until=it.until;reps.push(nr);k.rid=nr.id;k.rd=sel}}
if(hasKid(it))k.i=ids.get(it.o);
if(par)k.p=par.i;
if(it.o!=null)byO.set(it.o,k);
made.push(k)
});
tasks.push(...made);cutSet.clear();if(clip)clip.cut=null;
flipped($('list'),KEYL,draw);
if(!still())[...$('list').querySelectorAll('.task')].forEach(r=>{if(made.includes(r._k)||merged.includes(r._k))r.animate([{opacity:0,transform:'translateY(8px) scale(.96)'},{opacity:1,transform:'none'}],{duration:300,easing:'ease-out'})});
save()
}
const tasksOn=()=>$('vT').style.display!=='none'&&!$('gate');
/* Backspace or Delete removes whatever is selected (Ctrl+Z brings it back) */
document.addEventListener('keydown',e=>{
if((e.key!=='Backspace'&&e.key!=='Delete')||e.ctrlKey||e.metaKey||e.altKey||inField()||$('gate'))return;
if(tasksOn()){if(selTasks.size){e.preventDefault();$('sdel').click()}}
else if(active===null&&selItems.size){e.preventDefault();delSel()}
});
document.addEventListener('keydown',e=>{
if(!e.shiftKey||e.ctrlKey||e.metaKey||e.altKey||inField()||$('gate'))return;
const d={ArrowDown:1,ArrowUp:-1,ArrowRight:1,ArrowLeft:-1}[e.key];if(!d)return;
const vert=e.key==='ArrowDown'||e.key==='ArrowUp';
if(tasksOn()){if(!vert)return;e.preventDefault();rsT.press(d);return}
if($('vN').style.display!=='none'&&active===null){
if(!vert&&!grid)return;
const cols=()=>{if(!grid)return 1;const t=[...$('body').querySelectorAll('.card')];if(!t.length)return 1;const y=t[0].getBoundingClientRect().top;return Math.max(1,t.filter(x=>Math.abs(x.getBoundingClientRect().top-y)<8).length)};
e.preventDefault();rsN.press(vert?d*cols():d)}
});
document.addEventListener('keydown',e=>{
if(!(e.ctrlKey||e.metaKey)||e.altKey||inField()||$('gate'))return;
const k=e.key.toLowerCase();
if(!tasksOn()){
if(k==='a'&&$('vN').style.display!=='none'&&active===null){e.preventDefault();rsN.reset();$('body').querySelectorAll('.card,.row').forEach(x=>{if(x._it)selItems.add(nkey(x._it))});paintNSel()}
else if((k==='c'||k==='x')&&$('vN').style.display!=='none'&&active===null&&selItems.size){e.preventDefault();copyFiles(k==='x')}
else if(k==='v'&&$('vN').style.display!=='none'&&active===null&&nclip){e.preventDefault();pasteFiles()}
return}
if(k==='a'){e.preventDefault();$('list').querySelectorAll('.task').forEach(r=>{selTasks.add(r._k);r.classList.add('picked')});paintSel()}
else if((k==='c'||k==='x')&&selTasks.size)copyTasks(k==='x')
});
/* ---- notes and folders: copy, cut and paste, like Google Drive ---- */
let nclip=null;const ncut=new Set();
function copyFiles(cut){
const its=selData().filter(it=>it.t==='n'?notes.some(n=>n.id===it.id):!!folderOf(it.id));if(!its.length)return;
nclip={its,cut};ncut.clear();if(cut)its.forEach(it=>ncut.add(nkey(it)));
const names=its.map(it=>it.t==='n'?(notes.find(n=>n.id===it.id).title||'Untitled'):(folderOf(it.id).name||'Untitled'));
try{navigator.clipboard.writeText(names.join('\n')).catch(()=>{})}catch(_){}
haptic(8);
$('body').querySelectorAll('.card,.row').forEach(x=>{if(!x._it)return;const on=ncut.has(nkey(x._it));x.classList.toggle('cut',on);
if(selItems.has(nkey(x._it))&&!still())x.animate([{scale:'1'},{scale:'.96'},{scale:'1'}],{duration:240,easing:'ease-out'})})
}
function pasteFiles(){
if(!nclip)return;
const its=nclip.its.filter(it=>it.t==='n'?notes.some(n=>n.id===it.id):!!folderOf(it.id));if(!its.length){nclip=null;return}
const made=[];
if(nclip.cut){
if(!canMoveTo(its,cur)){haptic('warn');const b=$('body');if(!still())b.animate([{transform:'translateX(0)'},{transform:'translateX(-6px)'},{transform:'translateX(5px)'},{transform:'translateX(-3px)'},{transform:'none'}],{duration:300});return}
its.forEach(it=>made.push(nkey(it)));
flip2(()=>{applyMove(its,cur);files()});nclip=null;ncut.clear()
}else{
const same=it=>it.t==='n'?notes.find(n=>n.id===it.id).f===cur:parentOf(folderOf(it.id))===cur;
const clone=o=>JSON.parse(JSON.stringify(o));
const copyNote=(n,f,rename)=>{const c=clone(n);c.id=uid++;c.f=f;c.m=Date.now();if(rename)c.title='Copy of '+(n.title||'Untitled');notes.push(c);return c};
const copyFolder=(F,p,rename)=>{const kidsF=folders.filter(x=>parentOf(x)===F.id),kidsN=notes.filter(n=>n.f===F.id);
const c=clone(F);c.id=uid++;c.p=p;if(rename)c.name='Copy of '+(F.name||'Untitled');folders.push(c);
kidsN.forEach(n=>copyNote(n,c.id,false));kidsF.forEach(x=>copyFolder(x,c.id,false));return c};
const add=[];
its.forEach(it=>{if(it.t==='n'){const c=copyNote(notes.find(n=>n.id===it.id),cur,same(it));add.push({t:'n',id:c.id})}else{const c=copyFolder(folderOf(it.id),cur,same(it));add.push({t:'f',id:c.id})}});
add.forEach(it=>made.push(nkey(it)));
flip2(files)
}
haptic(10);
selItems.clear();made.forEach(k=>selItems.add(k));
$('body').querySelectorAll('.card,.row').forEach(x=>{if(x._it&&made.includes(nkey(x._it))&&!nclip?.cut&&!still())x.animate([{opacity:0,transform:'translateY(8px) scale(.96)'},{opacity:1,transform:'none'}],{duration:300,easing:'cubic-bezier(.3,1.2,.5,1)'})});
paintNSel();save()
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&ncut.size&&!inField()){ncut.clear();if(nclip)nclip.cut=false,nclip=null;$('body').querySelectorAll('.card.cut,.row.cut').forEach(x=>x.classList.remove('cut'))}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&cutSet.size&&!inField()){cutSet.clear();if(clip)clip.cut=null;$('list').querySelectorAll('.task.cut').forEach(r=>r.classList.remove('cut'))}});
const onCopy=e=>{
if(inField())return;
if(clip&&clip.fresh&&e.clipboardData){e.clipboardData.setData('text/plain',clip.text);e.clipboardData.setData('application/x-glassnote-tasks',JSON.stringify(clip.items));e.preventDefault();clip.fresh=false}
else if(!(getSelection()+'')&&clip&&!clip.fresh){}
else clip=null
};
document.addEventListener('copy',onCopy);document.addEventListener('cut',onCopy);
document.addEventListener('paste',e=>{
if(inField()||!tasksOn()||!e.clipboardData)return;
const raw=e.clipboardData.getData('application/x-glassnote-tasks'),text=e.clipboardData.getData('text/plain');
let items=null,cut=null;
if(raw){try{items=JSON.parse(raw)}catch(_){}}
if(Array.isArray(items)&&items.every(i=>i&&typeof i.t==='string')){if(clip&&clip.cut&&clip.text===text)cut=clip.cut}
else{
items=null;
if(clip&&(!text||text===clip.text)){items=clip.items;cut=clip.cut}
else if(text){const vis=cats.find(c=>!c.h)||cat0();items=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,30).map(t=>({t:t.slice(0,300),c:vis.id,done:false,s:false,o:null,p:null}))}
}
if(!items||!items.length)return;
e.preventDefault();pasteTasks(items,cut)
});

/* ---- backup: export / import ---- */
async function exportBackup(){
const d=new Date(),name='glassnote-backup-'+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'.json';
/* pictures and voice notes ride along in a "media" field */
let s=snapshot(),m={};try{m=await mediaPack()}catch(e){}
if(Object.keys(m).length)s=s.slice(0,-1)+',"media":'+JSON.stringify(m)+'}';
const url=URL.createObjectURL(new Blob([s],{type:'application/json'})),a=document.createElement('a');
a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
bkSay('Backup downloaded.')
}
$('bkfile').onchange=async()=>{
const file=$('bkfile').files[0];$('bkfile').value='';if(!file)return;
let text='',d=null;
try{text=await file.text();d=JSON.parse(text)}catch(e){}
if(!d||!Array.isArray(d.tasks)||!Array.isArray(d.cats)||!Array.isArray(d.notes)||!Array.isArray(d.folders)){bkSay("That file isn't a glassnote backup.");return}
settings(false);
ask('Import this backup?','This replaces everything in glassnote on this device with the backup ('+d.tasks.length+' task'+(d.tasks.length===1?'':'s')+', '+d.notes.length+' note'+(d.notes.length===1?'':'s')+'). A safety copy of your current data is kept on this device.','Import',async()=>{store.set(BACKUP,snapshot());await mediaUnpack(d.media).catch(()=>{});apply(text);bkSay('Backup imported.')})
};

/* ---------- small global keys: theme swap, Escape everywhere ---------- */
document.addEventListener('keydown',e=>{
if((e.ctrlKey||e.metaKey)&&e.shiftKey&&!e.altKey&&e.code==='KeyL'&&!e.repeat&&!e.defaultPrevented){
e.preventDefault();const b=$('sw').querySelector('.opt[data-v="'+(dark?'light':'dark')+'"]');if(b)b.click()}
});
/* Escape closes the topmost popup; afterwards the button that opened it shouldn't light up with a focus ring */
window.addEventListener('keydown',e=>{
if(e.key!=='Escape')return;
const g=$('gate');
if(g&&!$('gn').querySelector('.cfm:not([data-out])')&&!cmenu){const b=[...g.querySelectorAll('button')].find(x=>/^(cancel|back)\b/i.test(x.textContent.trim()));if(b){e.preventDefault();b.click()}}
const drop=()=>{const a=document.activeElement;if(a&&a!==document.body&&!a.matches('input,textarea,select,[contenteditable],[contenteditable] *'))a.blur()};
drop();requestAnimationFrame(drop);setTimeout(drop,60);
},true);
/* spam-clicking while the page is busy makes the browser replay every queued click afterwards.
   A click that waited in that queue for a long time (and came right after another click) is dropped. */
{let lastClick=0;
const stale=e=>{const now=performance.now(),late=now-e.timeStamp,prev=lastClick;
if(e.type==='click')lastClick=now;
if(late>200&&now-prev<1000){e.stopImmediatePropagation();e.preventDefault()}};
['click','dblclick'].forEach(t=>window.addEventListener(t,stale,true))}
