/* ---------- images and voice notes inside notes ----------
   A note's text only holds a reference (<img data-m="id"> or <div class="vn" data-m="id">). The picture or
   recording itself is kept in this browser's IndexedDB, so notes stay small enough for localStorage and the
   synced document. Signed in, each file is also copied to Firestore next to the main document
   (users/<uid>/data/m-<id>-<part>, up to ~900 KB a part) so other devices can fetch it when they open the note. */
const MDB='glassnote-media',MCHUNK=900000,MIMG=1600,MREC_MAX=15*60;
let mdbP=null;
const mdb=()=>mdbP||(mdbP=new Promise((ok,no)=>{const r=indexedDB.open(MDB,1);r.onupgradeneeded=()=>r.result.createObjectStore('m');r.onsuccess=()=>ok(r.result);r.onerror=()=>{mdbP=null;no(r.error)}}));
const mtx=async(mode,fn)=>{const db=await mdb();return new Promise((ok,no)=>{const t=db.transaction('m',mode),r=fn(t.objectStore('m'));t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>no(t.error)})};
const mGet=id=>mtx('readonly',s=>s.get(id)),mPut=(id,v)=>mtx('readwrite',s=>s.put(v,id)),mDel=id=>mtx('readwrite',s=>s.delete(id)),mKeys=()=>mtx('readonly',s=>s.getAllKeys());
const mId=()=>'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const MID=/^m[a-z0-9]{6,24}$/;
const mRefs=html=>{const s=new Set();String(html||'').replace(/data-m="(m[a-z0-9]+)"/g,(_,id)=>s.add(id));return s};
const mUsed=()=>{const s=new Set();notes.forEach(n=>{mRefs(n.body).forEach(x=>s.add(x));if(n.a&&n.a.m)s.add(n.a.m)});try{const b=localStorage.getItem(BACKUP)||'';mRefs(b).forEach(x=>s.add(x));b.replace(/"m":"(m[a-z0-9]+)"/g,(_,x)=>s.add(x))}catch(e){}return s};

/* object URLs, made once per file */
const mUrls=new Map(),mWait=new Map();
function mediaUrl(id){
if(mUrls.has(id))return Promise.resolve(mUrls.get(id));
if(mWait.has(id))return mWait.get(id);
const p=(async()=>{
let rec=null;try{rec=await mGet(id)}catch(e){}
let b=rec&&rec.b;
if(!b)b=await mFetch(id);
if(!b)return null;
const u=URL.createObjectURL(b);mUrls.set(id,u);return u
})().finally(()=>mWait.delete(id));
mWait.set(id,p);return p
}
async function mAdd(blob){const id=mId();await mPut(id,{b:blob,t:blob.type,up:''});mUrls.set(id,URL.createObjectURL(blob));mediaUp();return id}

/* ---- sync: Firestore documents beside the main one ---- */
const mDoc=(uid,id,i)=>fb.doc(fb.db,'users',uid,'data','m-'+id+'-'+i);
let mUpRun=null,mUpAgain=false,mWarned=false;
function mediaUp(){
if(mUpRun){mUpAgain=true;return mUpRun}
mUpRun=(async()=>{
do{mUpAgain=false;
if(typeof fb==='undefined'||!fb||!user||!user.emailVerified||!fb.Bytes)return;
const who=user,used=mUsed();let keys=[];try{keys=await mKeys()}catch(e){return}
for(const id of keys){
if(!used.has(id)||user!==who)continue;
const rec=await mGet(id).catch(()=>null);if(!rec||rec.up===who.uid)continue;
const buf=new Uint8Array(await rec.b.arrayBuffer()),n=Math.max(1,Math.ceil(buf.length/MCHUNK));
try{
for(let i=0;i<n;i++)await fb.setDoc(mDoc(who.uid,id,i),{b:fb.Bytes.fromUint8Array(buf.subarray(i*MCHUNK,(i+1)*MCHUNK)),n,t:rec.t||''});
rec.up=who.uid;await mPut(id,rec)
}catch(e){
if(!mWarned){mWarned=true;say(e&&e.code==='permission-denied'?"Notes synced, but images and voice notes can't sync yet (the account's Firestore rules don't allow them).":"Couldn't sync some images or voice notes. They're still on this device.")}
return}
}}while(mUpAgain)
})().finally(()=>{mUpRun=null});
return mUpRun
}
async function mFetch(id){
if(typeof fb==='undefined'||!fb||!user||!fb.getDoc)return null;
const uid=user.uid;
try{
const d0=await fb.getDoc(mDoc(uid,id,0));if(!d0.exists())return null;
const f=d0.data(),parts=[f.b.toUint8Array()];
for(let i=1;i<f.n;i++){const d=await fb.getDoc(mDoc(uid,id,i));if(!d.exists())return null;parts.push(d.data().b.toUint8Array())}
const blob=new Blob(parts,{type:f.t||''});
mPut(id,{b:blob,t:f.t||'',up:uid}).catch(()=>{});
return blob
}catch(e){return null}
}
/* files no note points to any more are dropped once per visit, after the notes are settled (synced, or a guest) */
let mGcDone=false;
async function mediaGc(){
if(mGcDone)return;mGcDone=true;
const used=mUsed();let keys=[];try{keys=await mKeys()}catch(e){return}
for(const id of keys){
if(used.has(id))continue;
const rec=await mGet(id).catch(()=>null);
await mDel(id).catch(()=>{});
if(rec&&rec.up&&fb&&user&&rec.up===user.uid&&rec.b){const n=Math.max(1,Math.ceil(rec.b.size/MCHUNK));for(let i=0;i<n;i++)fb.deleteDoc(mDoc(user.uid,id,i)).catch(()=>{})}
}
}
setTimeout(()=>{if(!(typeof user!=='undefined'&&user))mediaGc()},6000);
/* erase this device's copies (reset, delete account) and, best effort, the account's */
async function mediaWipe(uid){
if(uid&&fb){const keys=await mKeys().catch(()=>[]);for(const id of keys){const rec=await mGet(id).catch(()=>null);const n=rec&&rec.b?Math.max(1,Math.ceil(rec.b.size/MCHUNK)):1;for(let i=0;i<n;i++)await fb.deleteDoc(mDoc(uid,id,i)).catch(()=>{})}}
try{const db=await mdb();db.close()}catch(e){}
mdbP=null;try{indexedDB.deleteDatabase(MDB)}catch(e){}
}
/* backups carry the files too, as base64 */
async function mediaPack(){
const out={};
for(const id of mUsed()){
let rec=await mGet(id).catch(()=>null),b=rec&&rec.b;if(!b)b=await mFetch(id);if(!b)continue;
const u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
out[id]={t:b.type,d:btoa(s)}}
return out
}
async function mediaUnpack(m){
if(!m||typeof m!=='object')return;
for(const id of Object.keys(m)){
if(!MID.test(id)||!m[id]||typeof m[id].d!=='string')continue;
try{const s=atob(m[id].d),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);await mPut(id,{b:new Blob([u],{type:m[id].t||''}),t:m[id].t||'',up:''})}catch(e){}
}
mediaUp()
}

/* ---- pictures: shrunk to 1600px on the long side, WebP (JPEG where WebP can't be made) ---- */
async function shrinkImage(file){
if(file.type==='image/gif'&&file.size<2e6)return file;
let bmp;
try{bmp=await createImageBitmap(file,{imageOrientation:'from-image'})}
catch(e){bmp=await new Promise((ok,no)=>{const i=new Image(),u=URL.createObjectURL(file);i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=()=>{URL.revokeObjectURL(u);no(e)};i.src=u})}
const w0=bmp.width,h0=bmp.height,k=Math.min(1,MIMG/Math.max(w0,h0)),w=Math.max(1,Math.round(w0*k)),h=Math.max(1,Math.round(h0*k));
const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(bmp,0,0,w,h);if(bmp.close)bmp.close();
const to=(t,q)=>new Promise(ok=>c.toBlob(ok,t,q));
let b=await to('image/webp',.82);
if(!b||b.type!=='image/webp')b=await to('image/jpeg',.85);
return k===1&&/^image\/(jpeg|webp|png)$/.test(file.type)&&file.size<=b.size?file:b
}

/* ---- note HTML: what's stored vs. what's shown ---- */
/* stored: <img data-m> with no src, and an empty <div class="vn" data-m data-d data-w>. */
function mediaStore(ed){
if(!ed.querySelector('img,.vn'))return ed.innerHTML;
const c=ed.cloneNode(true);
const only=(x,keep)=>[...x.attributes].forEach(a=>{if(!keep.includes(a.name))x.removeAttribute(a.name)});
c.querySelectorAll('img').forEach(i=>{if(!MID.test(i.dataset.m||'')){i.remove();return}only(i,['data-m','data-s','data-a','data-x'])});
c.querySelectorAll('.vn').forEach(v=>{if(!MID.test(v.dataset.m||'')){v.remove();return}v.textContent='';only(v,['class','data-m','data-d','data-w']);v.className='vn'});
return c.innerHTML
}
/* a picture's size (data-s, % of the text width) and, when dropped freely, its spot across the line (data-x, % of the room beside it) */
function imgSize(img){const s=+img.dataset.s,x=img.dataset.x;img.style.width=s?s+'%':'';
img.style.marginLeft=x!=null&&s?((100-s)*Math.min(100,Math.max(0,+x))/100)+'%':''}
/* shown: pictures get their file, voice notes get a player. Safe to run again after the HTML is replaced. */
function mediaShow(root){
root.querySelectorAll('img[data-m]').forEach(img=>{
img.alt='Image';img.draggable=false;img.decoding='async';imgSize(img);
img.onload=()=>{const r=img.closest('.rich');if(r&&r._grow)r._grow()};
if(img.getAttribute('src'))return;
img.classList.add('mload');const t0=performance.now();
mediaUrl(img.dataset.m).then(u=>{img.classList.remove('mload');if(u){img.src=u;/* one that kept you waiting fades in */if(performance.now()-t0>80&&!still())img.decode().catch(()=>{}).then(()=>img.animate([{opacity:0},{opacity:1}],{duration:280,easing:'ease-out'}))}else img.classList.add('mgone')})});
root.querySelectorAll('.vn[data-m]').forEach(v=>{if(!v._vn)vnPlayer(v)});
}
const vnTime=s=>{s=Math.max(0,Math.round(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const VBARS=40;
function vnBars(levels,n=VBARS,cls='vbars'){const w=el('div',null,cls);for(let i=0;i<n;i++){const b=el('i');b.style.height=Math.round(14+86*(levels[i]||0))+'%';w.append(b)}return w}
const vnLevels=v=>{const s=v.dataset.w||'';return Array.from({length:VBARS},(_,i)=>s[i]?parseInt(s[i],36)/35:.15)};

/* ---- playback: one recording plays at a time ---- */
let vnNow=null,vnRate=1;
function vnStop(){if(!vnNow)return;const x=vnNow;vnNow=null;x.a.pause();cancelAnimationFrame(x.raf);x.reset()}
/* plays file id; ui = {pb (button), paint(f), time(secs,dur), on(playing), d (seconds stored)} */
async function vnPlay(id,ui,at){
if(vnNow&&vnNow.id===id&&vnNow.ui===ui&&at==null){vnStop();return}
if(vnNow&&vnNow.id===id&&vnNow.ui===ui){const a=vnNow.a,dur=(isFinite(a.duration)&&a.duration)||ui.d;if(dur)a.currentTime=at*dur;return}
vnStop();
const u=await mediaUrl(id);if(!u){ui.time(-1);return}
const a=new Audio(u);a.playbackRate=vnRate;
const me={id,ui,a,raf:0,reset:()=>{ui.on(false);ui.paint(0);ui.time(null)}};vnNow=me;ui.on(true);
const dur=()=>(isFinite(a.duration)&&a.duration)||ui.d||1;
const tick=()=>{if(vnNow!==me)return;ui.paint(a.currentTime/dur());ui.time(a.currentTime,dur());me.raf=requestAnimationFrame(tick)};
a.onended=()=>{if(vnNow===me)vnStop()};
const go=()=>{if(at!=null)a.currentTime=at*dur();a.play().then(tick).catch(()=>{if(vnNow===me)vnStop()})};
if(at!=null&&!(isFinite(a.duration)&&a.duration)&&!ui.d)a.addEventListener('loadedmetadata',go,{once:true});else go()
}
const playIcon=(pb,on)=>{setIcon(pb.firstChild,on?'player-pause':'player-play');pb.title=on?'Pause':'Play';pb.setAttribute('aria-label',pb.title)};
const seekOn=(bars,fn)=>{bars.onpointerdown=e=>{e.preventDefault();const r=bars.getBoundingClientRect();fn(Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)))}};
const paintBars=bars=>f=>{const k=Math.round(f*bars.children.length);[...bars.children].forEach((b,i)=>b.classList.toggle('on',i<k))};

/* a voice note inside a written note: a small glass pill */
function vnPlayer(v){
v._vn=1;v.contentEditable='false';v.textContent='';
const d=+v.dataset.d||0;
const pb=ibtn('player-play','Play',()=>vnPlay(v.dataset.m,ui),'vplay'),bars=vnBars(vnLevels(v)),time=el('span',vnTime(d),'vtime'),del=ibtn('x','Delete voice note',()=>{if(vnNow&&vnNow.ui===ui)vnStop();const ed=v.closest('.rich');v.remove();if(ed&&ed._changed)ed._changed(true)},'ghost vdel');
[pb,del].forEach(b=>{b.onmousedown=e=>e.preventDefault();b.tabIndex=-1});
v.append(pb,bars,time,del);
const ui={pb,d,paint:paintBars(bars),on:x=>{v.classList.toggle('playing',x);playIcon(pb,x)},time:(s,du)=>{time.textContent=s===-1?'Unavailable':s==null?vnTime(d):vnTime(s)}};
seekOn(bars,f=>vnPlay(v.dataset.m,ui,f));
}

/* ---- recording engine ---- */
let recNow=null;
const recType=()=>typeof MediaRecorder==='undefined'?null:['audio/webm;codecs=opus','audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'';
/* levels string: n bars, each the loudest moment in its slice, scaled so the loudest is full (base 36 digits) */
const levelsOf=(peaks,n)=>{const lev=Array.from({length:n},(_,i)=>{const a=Math.floor(i*peaks.length/n),b=Math.max(a+1,Math.floor((i+1)*peaks.length/n));return Math.max(0,...peaks.slice(a,b))});const top=Math.max(.05,...lev);return lev.map(x=>Math.round(35*Math.min(1,x/top)).toString(36)).join('')};
/* o: {host (element that must stay on the page), tick(secs,level), done(id,secs,peaks) (id null if dropped), fail(msg)} */
async function recEngine(o){
if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||recType()===null){o.fail("This browser can't record audio.");return}
let stream;
try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}
catch(e){o.fail(e&&e.name==='NotAllowedError'?'Allow the microphone to record a voice note.':'No microphone found.');return}
if(!o.host.isConnected){stream.getTracks().forEach(t=>t.stop());o.done(null);return}
if(recNow)recNow.finish(true);
vnStop();
const type=recType(),mr=new MediaRecorder(stream,type?{mimeType:type,audioBitsPerSecond:32000}:{audioBitsPerSecond:32000}),parts=[];
let ac=null,an=null,buf=null;
try{ac=new (window.AudioContext||window.webkitAudioContext)();an=ac.createAnalyser();an.fftSize=1024;ac.createMediaStreamSource(stream).connect(an);buf=new Float32Array(an.fftSize)}catch(e){}
const peaks=[],t0=performance.now();let raf=0,last=0,ended=false;
const tick=now=>{
const secs=(now-t0)/1000;
let lvl=0;if(an){an.getFloatTimeDomainData(buf);let s=0;for(let i=0;i<buf.length;i+=4)s+=buf[i]*buf[i];lvl=Math.min(1,Math.sqrt(s/(buf.length/4))*4.5)}
if(now-last>60){last=now;peaks.push(lvl);o.tick(secs,lvl)}
if(secs>=MREC_MAX||!o.host.isConnected){finish(true);return}
raf=requestAnimationFrame(tick)};
const finish=keep=>{
if(ended)return;ended=true;if(recNow&&recNow.finish===finish)recNow=null;cancelAnimationFrame(raf);
const secs=(performance.now()-t0)/1000;
mr.onstop=async()=>{
stream.getTracks().forEach(t=>t.stop());if(ac)ac.close().catch(()=>{});
if(!keep||secs<.4||!parts.length){o.done(null);return}
const blob=new Blob(parts,{type:(mr.mimeType||type||'audio/webm').split(';')[0]});
try{const id=await mAdd(blob);o.done(id,secs,peaks)}catch(e){o.fail("Couldn't save the recording.")}
};
try{mr.state!=='inactive'?mr.stop():mr.onstop()}catch(e){mr.onstop()}
};
mr.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data)};
mr.start(1000);raf=requestAnimationFrame(tick);
recNow={v:o.host,finish};
haptic('tap')
}
/* a recording chip inside a written note. done(id,secs,levels) or fail(msg) */
function recStart(v,done,fail){
v.textContent='';v.contentEditable='false';v.classList.add('rec');
const sb=ibtn('player-stop','Stop and keep',()=>recNow&&recNow.v===v&&recNow.finish(true),'vplay vstop'),live=vnBars([]),time=el('span','0:00','vtime'),cancel=ibtn('x','Cancel recording',()=>recNow&&recNow.v===v?recNow.finish(false):done(null),'ghost vdel');
[sb,cancel].forEach(b=>{b.onmousedown=e=>e.preventDefault();b.tabIndex=-1});
v.append(sb,live,time,cancel);
const lv=[];
recEngine({host:v,
tick:(secs,lvl)=>{time.textContent=vnTime(secs);lv.push(lvl);if(lv.length>VBARS)lv.shift();[...live.children].forEach((b,i)=>{const x=lv[i-(VBARS-lv.length)];b.style.height=Math.round(14+86*(x||0))+'%';b.classList.toggle('on',x!=null)})},
done:(id,secs,peaks)=>done(id,secs,id?levelsOf(peaks,VBARS):''),fail})
}

/* ---- voice notes: a note of its own kind (n.k==='v'), its recording in n.a = {m,d,w} ---- */
const isVoice=n=>!!n&&n.k==='v';
const VPB=56;
function voiceCard(n,onChange){
const card=el('div',null,'vcard g');
const draw=()=>{
if(vnNow&&vnNow.ui&&vnNow.ui.card===card)vnStop();
card.textContent='';card.classList.remove('rec','has','playing');
const a=n.a&&MID.test(n.a.m||'')?n.a:null;
if(!a){idle();return}
card.classList.add('has');
const lev=Array.from({length:VPB},(_,i)=>a.w&&a.w[i]?parseInt(a.w[i],36)/35:.12);
const pb=ibtn('player-play','Play',()=>vnPlay(a.m,ui),'vbig'),bars=vnBars(lev,VPB,'vbars vbig2'),cur=el('span','0:00','vcur'),tot=el('span',vnTime(a.d),'vtot');
const sp=btn(vnRate+'\u00d7',()=>{vnRate=vnRate===1?1.5:vnRate===1.5?2:vnRate===2?.75:1;sp.textContent=vnRate+'\u00d7';if(vnNow)vnNow.a.playbackRate=vnRate},'ghost vspeed');sp.title='Playback speed';
const again=ibtn('refresh','Record again',()=>ask('Record again?','The current recording will be replaced. You can undo it right afterwards.','Record again',()=>{record()}),'ghost');
const del=ibtn('trash','Delete recording',()=>ask('Delete the recording?','The note stays, without its recording.','Delete',()=>{n.a=null;n.m=Date.now();onChange();draw()}),'ghost');
const row=el('div',null,'vrow'),meta=el('div',null,'vmeta'),acts=el('div',null,'vacts');
meta.append(cur,el('span','/','vslash'),tot);acts.append(sp,again,del);
row.append(pb,bars);card.append(row,el('div',null,'vfoot'));card.lastChild.append(meta,acts);
const ui={card,pb,d:a.d,paint:paintBars(bars),on:x=>{card.classList.toggle('playing',x);playIcon(pb,x)},time:(s,du)=>{cur.textContent=s===-1?'Unavailable':vnTime(s||0)}};
seekOn(bars,f=>vnPlay(a.m,ui,f));
};
const idle=()=>{
const rb=ibtn('microphone','Record',()=>record(),'vbig vrecb'),bars=vnBars([],VPB,'vbars vbig2 vflat');
const hint=el('div','Tap to record','vhint');
const row=el('div',null,'vrow');row.append(rb,bars);card.append(row,hint)};
const record=()=>{
card.textContent='';card.classList.remove('has');card.classList.add('rec');
const sb=ibtn('player-stop','Stop',()=>recNow&&recNow.v===card&&recNow.finish(true),'vbig vstopb'),live=vnBars([],VPB,'vbars vbig2'),time=el('span','0:00','vcur vlive'),cancel=btn('Cancel',()=>{if(recNow&&recNow.v===card)recNow.finish(false);else draw()},'ghost vcancel');
const row=el('div',null,'vrow');row.append(sb,live);const foot=el('div',null,'vfoot'),dot=el('span',null,'vdot'),m=el('div',null,'vmeta');m.append(dot,time);foot.append(m,cancel);card.append(row,foot);
const lv=[];
recEngine({host:card,
tick:(secs,lvl)=>{time.textContent=vnTime(secs);lv.push(lvl);if(lv.length>VPB)lv.shift();[...live.children].forEach((b,i)=>{const x=lv[i-(VPB-lv.length)];b.style.height=Math.round(10+90*(x||0))+'%';b.classList.toggle('on',x!=null)})},
done:(id,secs,peaks)=>{
if(id){n.a={m:id,d:Math.round(secs*10)/10,w:levelsOf(peaks,VPB)};n.m=Date.now();onChange()}
if(card.isConnected)draw()},
fail:msg=>{draw();const h=card.querySelector('.vhint');if(h){h.textContent=msg;h.classList.add('err')}}})
};
draw();card._record=record;
return card
}
function newVoice(){
const n={id:uid++,title:'',body:'',rich:true,f:cur,k:'v',a:null,m:Date.now()};notes.push(n);openNote(n.id);
const pl=$('tabs').querySelector('[data-k=plus]');if(pl){pl.dataset.want='1';ensureTab(true);delete pl.dataset.want}
}

/* ---- pictures in a note: click one to resize it from its corners, crop it, line it up left, center or right,
   or drag it anywhere in the text: the picture is held by its top-left corner and lands where that corner is let go ---- */
const IMG_MIN=12;
function imgEdit(ed){
let img=null,ov=null,bar=null,mode='',drag=null,crop=null;
const zoom=()=>parseFloat(getComputedStyle(document.documentElement).zoom)||1;
const box=()=>ed.parentNode;
const posOf=x=>{let l=0,t=0,e=x;const b=box();while(e&&e!==b){l+=e.offsetLeft;t+=e.offsetTop;e=e.offsetParent}return [l-ed.scrollLeft,t-ed.scrollTop]};
const place=()=>{if(!img||!ov)return;if(!img.isConnected||!ed.isConnected){close();return}const [l,t]=posOf(img);ov.style.transform='translate('+l+'px,'+t+'px)';ov.style.width=img.offsetWidth+'px';ov.style.height=img.offsetHeight+'px';
if(!bar)return;
/* the bar is a glass menu like the filter menu: fixed on the page, centered over the picture (inside its top edge when there's no room above) */
const r=img.getBoundingClientRect(),er=ed.getBoundingClientRect(),w=bar.offsetWidth,h=bar.offsetHeight;
bar.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px';
bar.style.top=(r.top-h-10>=er.top?r.top-h-10:Math.max(r.top,er.top)+10)+'px';
bar.style.visibility=r.bottom<er.top+10||r.top>er.bottom-10?'hidden':''};
const step=()=>{if(ed._changed)ed._changed(true)};
const tbtn=(ic,lab,fn,cls)=>{const b=ibtn(ic,lab,fn,'ghost'+(cls?' '+cls:''));b.onmousedown=e=>e.preventDefault();b.tabIndex=-1;return b};
const align=a=>{if(!img)return;img.removeAttribute('data-x');if(a==='l')img.removeAttribute('data-a');else img.dataset.a=a;imgSize(img);paintBar();step();requestAnimationFrame(place)};
const paintBar=()=>{if(!bar)return;const a=img&&img.dataset.x!=null?'':img&&img.dataset.a||'l';bar.querySelectorAll('[data-al]').forEach(b=>b.classList.toggle('on',b.dataset.al===a))};
function open(x){
if(img===x&&ov)return;close();img=x;mode='';
if(getComputedStyle(box()).position==='static')box().style.position='relative';
ov=el('div',null,'imgov');ov.setAttribute('aria-hidden','true');
['nw','ne','sw','se'].forEach(c=>{const h=el('span',null,'ih ih-'+c);h.dataset.c=c;ov.append(h)});
bar=el('div',null,'imgbar g cmenu');bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Picture');
[['l','align-left','Line up left'],['c','align-center','Center'],['r','align-right','Line up right']].forEach(([a,ic,lab])=>{const b=tbtn(ic,lab,()=>align(a));b.dataset.al=a;bar.append(b)});
bar.append(el('span',null,'sep'),tbtn('crop','Crop',startCrop),tbtn('trash','Delete picture',()=>{const x=img;close();x.remove();step()}));
box().append(ov);$('gn').append(bar);paintBar();place();
if(!still()){ov.animate([{opacity:0},{opacity:1}],{duration:140,easing:'ease-out'});
bar.animate([{opacity:0,transform:'scale(.9) translateY(6px)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.3,1.3,.5,1)'});[...bar.children].forEach((c,i)=>c.animate([{opacity:0,transform:'translateY(4px)'},{opacity:getComputedStyle(c).opacity,transform:'none'}],{duration:220,delay:20+i*18,easing:'ease-out',fill:'backwards'}))}
ov.onpointerdown=down;ov.ondblclick=e=>{e.preventDefault();if(mode!=='crop'&&!e.target.dataset.c)startCrop()};
}
function close(){if(ov){ov.remove();ov=null}
if(bar){const b=bar;if(still())b.remove();else b.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.92) translateY(4px)'}],{duration:140,easing:'ease-in',fill:'forwards'}).onfinish=()=>b.remove()}
bar=null;img=null;mode='';drag=null;crop=null}
ed._imgClose=close;
/* pointer work: corner = resize, crop box = crop, anywhere else = move */
function down(e){
if(e.button!==0)return;
e.preventDefault();e.stopPropagation();
const Z=zoom(),c=e.target.dataset.c,x0=e.clientX,y0=e.clientY;
if(mode==='crop'){if(!cropDown(e,Z))return}
else if(c){
const w0=img.offsetWidth,W=ed.clientWidth-parseFloat(getComputedStyle(ed).paddingLeft)-parseFloat(getComputedStyle(ed).paddingRight),sgn=/w/.test(c)?-1:1,two=img.dataset.a==='c'?2:1;
drag={move:ev=>{const w=Math.max(40,Math.min(W,w0+sgn*two*(ev.clientX-x0)/Z));const pct=Math.max(IMG_MIN,Math.min(100,Math.round(w/W*100)));img.dataset.s=pct;imgSize(img);place()},
up:()=>{if(+img.dataset.s>=100){img.removeAttribute('data-s');img.removeAttribute('data-x');imgSize(img)}step()}};
}else{
let ghost=null,mark=null,target=null;
drag={move:ev=>{
if(!ghost){if(Math.hypot(ev.clientX-x0,ev.clientY-y0)<5)return;
const r=img.getBoundingClientRect();ghost=img.cloneNode();ghost.removeAttribute('data-m');ghost.className='imgghost';ghost.style.width=(r.width/Z)+'px';ghost.style.margin='0';$('gn').append(ghost);
mark=el('div',null,'imgmark');box().append(mark);ov.style.opacity='0';if(bar)bar.style.opacity='0';img.classList.add('moving');haptic('select');
/* the picture is held by its top-left corner: it glides from where it was to the pointer */
if(!still())ghost.animate([{translate:((r.left-ev.clientX)/Z)+'px '+((r.top-ev.clientY)/Z)+'px'},{translate:'0 0'}],{duration:160,easing:'cubic-bezier(.3,1,.5,1)'})}
ghost.style.transform='translate('+(ev.clientX/Z)+'px,'+(ev.clientY/Z)+'px)';
target=null;let r=null;const px=ev.clientX+1,py=ev.clientY+1;
if(document.caretRangeFromPoint)r=document.caretRangeFromPoint(px,py);else if(document.caretPositionFromPoint){const p=document.caretPositionFromPoint(px,py);if(p){r=document.createRange();r.setStart(p.offsetNode,p.offset)}}
if(r&&ed.contains(r.startContainer)&&!img.contains(r.startContainer)){
let n=r.startContainer;if(n===ed||n.nodeType===1&&n.childNodes[r.startOffset]===img)n=null;
target=r;const rr=r.getClientRects()[0]||(r.startContainer.nodeType===1&&r.startContainer.childNodes[r.startOffset]&&r.startContainer.childNodes[r.startOffset].getBoundingClientRect?r.startContainer.childNodes[r.startOffset].getBoundingClientRect():null);
if(rr){const b=box().getBoundingClientRect();mark.style.transform='translate('+((rr.left-b.left)/Z)+'px,'+((rr.top-b.top)/Z)+'px)';mark.style.height=Math.max(16,rr.height/Z)+'px';mark.style.opacity='1'}
}else if(mark)mark.style.opacity='0';
const er=ed.getBoundingClientRect();if(ev.clientY<er.top+30)ed.scrollTop-=12;else if(ev.clientY>er.bottom-30)ed.scrollTop+=12},
up:ev=>{
if(!ghost)return;
ghost.remove();mark.remove();img.classList.remove('moving');ov.style.opacity='';if(bar)bar.style.opacity='';
if(target){
/* never split a word: move to the nearest space */
const tn=target.startContainer;if(tn.nodeType===3){const t=tn.data,o=target.startOffset;if(o>0&&o<t.length&&/\S/.test(t[o-1])&&/\S/.test(t[o])){let a=o,b=o;while(a>0&&/\S/.test(t[a-1]))a--;while(b<t.length&&/\S/.test(t[b]))b++;target.setStart(tn,o-a<=b-o?a:b);target.collapse(true)}}
/* across the line: the corner's spot within the room beside the picture (it never sticks out past the text) */
const cs=getComputedStyle(ed),cl=ed.getBoundingClientRect().left+(parseFloat(cs.paddingLeft)+ed.clientLeft)*Z,W=ed.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
const iw=img.offsetWidth,pct=Math.max(IMG_MIN,Math.min(100,Math.round(iw/W*100))),room=W-iw,f=room>2?Math.min(1,Math.max(0,((ev.clientX-cl)/Z)/room)):0;
img.remove();target.insertNode(img);img.removeAttribute('data-a');
if(pct<100&&f>.005){img.dataset.s=pct;img.dataset.x=Math.round(f*1000)/10}else img.removeAttribute('data-x');
imgSize(img);
/* let go below the last line: empty lines fill the gap, so the picture sits where its corner was */
const lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.5,gap=(ev.clientY-img.getBoundingClientRect().top)/Z;
let blk=img;while(blk.parentNode!==ed)blk=blk.parentNode;
const after=n=>{for(let x=n.nextSibling;x;x=x.nextSibling)if(x.textContent.trim()||x.nodeType===1&&x.querySelector&&x.querySelector('img,.vn'))return true;return false};
if(gap>lh*.6&&!after(blk)&&(blk===img||!after(img))){if(blk!==img){blk.after(img);blk=img}for(let i=Math.round(gap/lh);i>0;i--){const d=document.createElement('div');d.append(document.createElement('br'));img.before(d)}}
paintBar();step();if(!still())img.animate([{transform:'scale(.94)',opacity:.6},{transform:'none',opacity:1}],{duration:260,easing:'cubic-bezier(.3,1.3,.5,1)'})}
requestAnimationFrame(place)}};
}
const mv=ev=>{if(drag)drag.move(ev)},up=ev=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);const d=drag;drag=null;if(d&&d.up)d.up(ev)};
addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);
}
/* crop: a box over the picture with corner handles; the outside dims. Apply makes a new, cropped file. */
function startCrop(){
if(!img)return;mode='crop';ov.classList.add('crop');
const cr=el('div',null,'crect');['nw','ne','sw','se'].forEach(c=>{const h=el('span',null,'ch ch-'+c);h.dataset.k=c;cr.append(h)});
ov.querySelectorAll('.ih').forEach(h=>h.hidden=true);const cw=el('div',null,'cwrap');cw.append(cr);ov.prepend(cw);
crop={el:cr,x:0,y:0,w:1,h:1};paintCrop();
bar.textContent='';bar.append(tbtn('check','Apply crop',applyCrop,'on'),tbtn('x','Cancel crop',endCrop));place();
}
const paintCrop=()=>{const c=crop;c.el.style.left=c.x*100+'%';c.el.style.top=c.y*100+'%';c.el.style.width=c.w*100+'%';c.el.style.height=c.h*100+'%'};
function cropDown(e,Z){
const k=e.target.dataset.k,c0={...crop},W=img.offsetWidth,H=img.offsetHeight,x0=e.clientX,y0=e.clientY,mn=24;
if(!k&&!e.target.closest('.crect'))return false;
drag={move:ev=>{const dx=(ev.clientX-x0)/Z/W,dy=(ev.clientY-y0)/Z/H,mw=mn/W,mh=mn/H;let {x,y,w,h}=c0;
if(!k){x=Math.min(1-w,Math.max(0,x+dx));y=Math.min(1-h,Math.max(0,y+dy))}
else{if(/w/.test(k)){const nx=Math.min(x+w-mw,Math.max(0,x+dx));w+=x-nx;x=nx}if(/e/.test(k))w=Math.min(1-x,Math.max(mw,w+dx));if(/n/.test(k)){const ny=Math.min(y+h-mh,Math.max(0,y+dy));h+=y-ny;y=ny}if(/s/.test(k))h=Math.min(1-y,Math.max(mh,h+dy))}
Object.assign(crop,{x,y,w,h});paintCrop()},up:null};
return true}
function endCrop(){const x=img;close();if(x)open(x)}
async function applyCrop(away){
const c=crop,x=img;if(!c||!x)return;
if(c.w>.995&&c.h>.995){away===true?close():endCrop();return}
const u=await mediaUrl(x.dataset.m);if(!u){endCrop();return}
const im=new Image();im.src=u;try{await im.decode()}catch(e){endCrop();return}
const sx=Math.round(c.x*im.naturalWidth),sy=Math.round(c.y*im.naturalHeight),sw=Math.max(1,Math.round(c.w*im.naturalWidth)),sh=Math.max(1,Math.round(c.h*im.naturalHeight));
const cv=document.createElement('canvas');cv.width=sw;cv.height=sh;cv.getContext('2d').drawImage(im,sx,sy,sw,sh,0,0,sw,sh);
let b=await new Promise(ok=>cv.toBlob(ok,'image/webp',.85));if(!b||b.type!=='image/webp')b=await new Promise(ok=>cv.toBlob(ok,'image/jpeg',.88));
const id=await mAdd(b);close();x.dataset.m=id;x.src=mUrls.get(id);step();
if(away!==true)x.addEventListener('load',()=>{if(ed.isConnected)open(x)},{once:true})
}
const pic=e=>{const x=e.target.closest&&e.target.closest('img');return x&&ed.contains(x)&&x.dataset.m?x:null};
/* pressing a picture selects it and can drag it straight away; a double click opens crop */
ed.addEventListener('pointerdown',e=>{const x=pic(e);if(!x||e.button!==0||(img===x&&mode==='crop'))return;open(x);down(e)});
ed.addEventListener('click',e=>{const x=pic(e);if(x)open(x)});
ed.addEventListener('dblclick',e=>{const x=pic(e);if(!x)return;e.preventDefault();open(x);if(mode!=='crop')startCrop()});
ed.addEventListener('scroll',place,{passive:true});
ed.addEventListener('input',()=>{if(img)requestAnimationFrame(place)});
ed.addEventListener('keydown',e=>{if(!img)return;if((e.key==='Backspace'||e.key==='Delete')&&mode!=='crop'){e.preventDefault();const x=img;close();x.remove();step();return}if(e.key==='Escape'){e.stopPropagation();mode==='crop'?endCrop():close();return}if(mode!=='crop')close()},true);
const outside=e=>{if(!ed.isConnected){close();document.removeEventListener('pointerdown',outside,true);removeEventListener('resize',place);return}if(!ov||ov.contains(e.target)||e.target===img||bar&&bar.contains(e.target))return;
/* clicking anywhere else keeps the crop */
if(mode==='crop'){applyCrop(true);return}close()};
document.addEventListener('pointerdown',outside,true);addEventListener('resize',place);
}
