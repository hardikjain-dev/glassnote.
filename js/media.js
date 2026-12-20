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
const mUsed=()=>{const s=new Set();notes.forEach(n=>mRefs(n.body).forEach(x=>s.add(x)));try{mRefs(localStorage.getItem(BACKUP)).forEach(x=>s.add(x))}catch(e){}return s};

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
c.querySelectorAll('img').forEach(i=>{if(!MID.test(i.dataset.m||'')){i.remove();return}only(i,['data-m'])});
c.querySelectorAll('.vn').forEach(v=>{if(!MID.test(v.dataset.m||'')){v.remove();return}v.textContent='';only(v,['class','data-m','data-d','data-w']);v.className='vn'});
return c.innerHTML
}
/* shown: pictures get their file, voice notes get a player. Safe to run again after the HTML is replaced. */
function mediaShow(root){
root.querySelectorAll('img[data-m]').forEach(img=>{
img.alt='Image';img.draggable=false;img.decoding='async';
img.onload=()=>{const r=img.closest('.rich');if(r&&r._grow)r._grow()};
if(img.getAttribute('src'))return;
img.classList.add('mload');
mediaUrl(img.dataset.m).then(u=>{img.classList.remove('mload');if(u)img.src=u;else img.classList.add('mgone')})});
root.querySelectorAll('.vn[data-m]').forEach(v=>{if(!v._vn)vnPlayer(v)});
}
const vnTime=s=>{s=Math.max(0,Math.round(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const VBARS=40;
function vnBars(levels){const w=el('div',null,'vbars');for(let i=0;i<VBARS;i++){const b=el('i');b.style.height=Math.round(14+86*(levels[i]||0))+'%';w.append(b)}return w}
const vnLevels=v=>{const s=v.dataset.w||'';return Array.from({length:VBARS},(_,i)=>s[i]?parseInt(s[i],36)/35:.15)};

/* one voice note plays at a time */
let vnNow=null;
function vnStop(){if(!vnNow)return;const x=vnNow;vnNow=null;x.a.pause();cancelAnimationFrame(x.raf);x.v.classList.remove('playing');setIcon(x.pb.firstChild,'player-play');x.pb.title='Play';x.pb.setAttribute('aria-label','Play');x.paint(0);x.time.textContent=vnTime(+x.v.dataset.d)}
function vnPlayer(v){
v._vn=1;v.contentEditable='false';v.textContent='';
const d=+v.dataset.d||0;
const pb=ibtn('player-play','Play',()=>toggle(),'vplay'),bars=vnBars(vnLevels(v)),time=el('span',vnTime(d),'vtime'),del=ibtn('x','Delete voice note',()=>{if(vnNow&&vnNow.v===v)vnStop();const ed=v.closest('.rich');v.remove();if(ed&&ed._changed)ed._changed(true)},'ghost vdel');
[pb,del].forEach(b=>{b.onmousedown=e=>e.preventDefault();b.tabIndex=-1});
v.append(pb,bars,time,del);
const paint=f=>{const k=Math.round(f*VBARS);[...bars.children].forEach((b,i)=>b.classList.toggle('on',i<k))};
const toggle=async(at)=>{
if(vnNow&&vnNow.v===v&&at==null){vnStop();return}
vnStop();
const u=await mediaUrl(v.dataset.m);if(!u){time.textContent='Unavailable';return}
const a=new Audio(u),me={v,a,pb,time,paint,raf:0};vnNow=me;
v.classList.add('playing');setIcon(pb.firstChild,'player-pause');pb.title='Pause';pb.setAttribute('aria-label','Pause');
const tick=()=>{if(vnNow!==me)return;const dur=(isFinite(a.duration)&&a.duration)||d||1;paint(a.currentTime/dur);time.textContent=vnTime(a.currentTime);me.raf=requestAnimationFrame(tick)};
a.onended=()=>{if(vnNow===me)vnStop()};
const go=()=>{if(at!=null){const dur=(isFinite(a.duration)&&a.duration)||d;if(dur)a.currentTime=at*dur}a.play().then(tick).catch(()=>{if(vnNow===me)vnStop()})};
if(at!=null&&!(isFinite(a.duration)&&a.duration)&&!d)a.addEventListener('loadedmetadata',go,{once:true});else go()
};
bars.onpointerdown=e=>{e.preventDefault();const r=bars.getBoundingClientRect(),f=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width));
if(vnNow&&vnNow.v===v){const a=vnNow.a,dur=(isFinite(a.duration)&&a.duration)||d;if(dur)a.currentTime=f*dur}else toggle(f)};
}

/* ---- recording ---- */
let recNow=null;
const recType=()=>typeof MediaRecorder==='undefined'?null:['audio/webm;codecs=opus','audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'';
/* starts recording into chip v (already in the note). done(id,secs,levels) or fail(msg) */
async function recStart(v,done,fail){
if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||recType()===null){fail("This browser can't record audio.");return}
let stream;
try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}
catch(e){fail(e&&e.name==='NotAllowedError'?'Allow the microphone to record a voice note.':'No microphone found.');return}
if(!v.isConnected){stream.getTracks().forEach(t=>t.stop());return}
const type=recType(),mr=new MediaRecorder(stream,type?{mimeType:type,audioBitsPerSecond:32000}:{audioBitsPerSecond:32000}),parts=[];
let ac=null,an=null,buf=null;
try{ac=new (window.AudioContext||window.webkitAudioContext)();an=ac.createAnalyser();an.fftSize=1024;ac.createMediaStreamSource(stream).connect(an);buf=new Float32Array(an.fftSize)}catch(e){}
const peaks=[],t0=performance.now();
v.textContent='';v.contentEditable='false';v.classList.add('rec');
const sb=ibtn('player-stop','Stop and keep',()=>finish(true),'vplay vstop'),live=vnBars([]),time=el('span','0:00','vtime'),cancel=ibtn('x','Cancel recording',()=>finish(false),'ghost vdel');
[sb,cancel].forEach(b=>{b.onmousedown=e=>e.preventDefault();b.tabIndex=-1});
v.append(sb,live,time,cancel);
const lv=[];let raf=0,last=0;
const tick=now=>{
const secs=(now-t0)/1000;time.textContent=vnTime(secs);
let lvl=0;if(an){an.getFloatTimeDomainData(buf);let s=0;for(let i=0;i<buf.length;i+=4)s+=buf[i]*buf[i];lvl=Math.min(1,Math.sqrt(s/(buf.length/4))*4.5)}
if(now-last>60){last=now;peaks.push(lvl);lv.push(lvl);if(lv.length>VBARS)lv.shift();[...live.children].forEach((b,i)=>{const x=lv[i-(VBARS-lv.length)];b.style.height=Math.round(14+86*(x||0))+'%';b.classList.toggle('on',x!=null)})}
if(secs>=MREC_MAX||!v.isConnected){finish(true);return}
raf=requestAnimationFrame(tick)};
let ended=false;
const finish=keep=>{
if(ended)return;ended=true;recNow=null;cancelAnimationFrame(raf);
const secs=(performance.now()-t0)/1000;
mr.onstop=async()=>{
stream.getTracks().forEach(t=>t.stop());if(ac)ac.close().catch(()=>{});
if(!keep||secs<.4||!parts.length){done(null);return}
const blob=new Blob(parts,{type:(mr.mimeType||type||'audio/webm').split(';')[0]});
/* the waveform: 40 bars, each the loudest moment in its slice, scaled so the loudest bar is full */
const lev=Array.from({length:VBARS},(_,i)=>{const a=Math.floor(i*peaks.length/VBARS),b=Math.max(a+1,Math.floor((i+1)*peaks.length/VBARS));return Math.max(0,...peaks.slice(a,b))});
const top=Math.max(.05,...lev);
try{const id=await mAdd(blob);done(id,secs,lev.map(x=>Math.round(35*Math.min(1,x/top)).toString(36)).join(''))}catch(e){fail("Couldn't save the recording.")}
};
try{mr.state!=='inactive'?mr.stop():mr.onstop()}catch(e){mr.onstop()}
};
mr.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data)};
mr.start(1000);raf=requestAnimationFrame(tick);
recNow={v,finish};
haptic('tap')
}
