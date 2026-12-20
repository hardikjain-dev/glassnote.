/* ---------- app icon: follows the device's light/dark mode, glassnote's own theme, or a fixed look ----------
   Every look lives in APP_ICONS, so adding one later (colours, seasonal, custom) is one entry plus its images
   (make them with tools/icon-maker.html). The choice is kept per device.
   The browser tab icon changes at once. An installed web app gets the new icon when Chrome next checks its
   manifest (Chrome may ask before swapping it). The Android app listens for the "gn-appicon" event. */
const APP_ICONS={
light:{label:'Light',img:'icon-192.png',apple:'icon-180.png',manifest:'manifest.webmanifest'},
dark:{label:'Dark',img:'icon-dark-192.png',apple:'icon-dark-180.png',manifest:'manifest-dark.webmanifest'}
};
/* choices that pick a look for you: [id, label] */
const ICON_AUTO=[['auto','Device'],['theme','Theme']];
const IKEY='glassnote-icon',DEVDARK=matchMedia('(prefers-color-scheme: dark)');
let iconPick='auto';try{const v=localStorage.getItem(IKEY);if(v&&(APP_ICONS[v]||ICON_AUTO.some(a=>a[0]===v)))iconPick=v;else if(v)localStorage.removeItem(IKEY)}catch(e){}
function iconNow(){
if(APP_ICONS[iconPick])return iconPick;
const d=iconPick==='theme'?$('gn').classList.contains('dark'):DEVDARK.matches;
return d?'dark':'light'
}
let iconShown='';
function applyIcon(){
const k=iconNow(),I=APP_ICONS[k];
const put=(rel,v)=>{let l=document.querySelector('link[rel="'+rel+'"]');if(!l){l=document.createElement('link');l.rel=rel;document.head.append(l)}if(l.getAttribute('href')!==v)l.setAttribute('href',v)};
put('icon',I.img);put('apple-touch-icon',I.apple);put('manifest',I.manifest);
const ic=document.querySelector('link[rel="icon"]');if(ic)ic.type='image/png';
if(k!==iconShown){iconShown=k;document.dispatchEvent(new CustomEvent('gn-appicon',{detail:{choice:iconPick,icon:k}}))}
paintIcons()
}
function pickAppIcon(v){
if(v===iconPick)return;iconPick=v;haptic('select');
try{v==='auto'?localStorage.removeItem(IKEY):localStorage.setItem(IKEY,v)}catch(e){}
applyIcon();
const b=$('icons').querySelector('[data-v="'+v+'"] .ip');if(b&&!still())b.animate([{scale:'1'},{scale:'.88'},{scale:'1.06'},{scale:'1'}],{duration:380,easing:'ease-out'})
}
/* the picker in settings: the two "follow" choices show both looks split down the middle */
function paintIcons(){
const H=$('icons');if(!H)return;
if(!H.childElementCount){
const tile=(v,label,imgs)=>{const b=el('button',null,'itile');b.type='button';b.dataset.v=v;b.setAttribute('role','radio');
const p=el('span',null,'ip'+(imgs.length>1?' split':''));imgs.forEach(s=>{const i=el('img');i.src=s;i.alt='';i.draggable=false;p.append(i)});
b.append(p,el('span',label,'il'));b.onclick=()=>pickAppIcon(v);H.append(b)};
ICON_AUTO.forEach(([v,l])=>tile(v,l,[APP_ICONS.light.img,APP_ICONS.dark.img]));
Object.entries(APP_ICONS).forEach(([v,o])=>tile(v,o.label,[o.img]))
}
H.querySelectorAll('.itile').forEach(b=>{const on=b.dataset.v===iconPick;b.classList.toggle('on',on);b.setAttribute('aria-checked',String(on))})
}
DEVDARK.addEventListener('change',applyIcon);
new MutationObserver(()=>{if(iconPick==='theme')applyIcon()}).observe($('gn'),{attributes:true,attributeFilter:['class']});
applyIcon();
