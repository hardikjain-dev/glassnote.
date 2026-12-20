/* ---------- Android app (Capacitor) ---------- */
// Only does anything inside the Android app. On the website NATIVE is false.
const NATIVE=!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform());
const NP=NATIVE?Capacitor.Plugins:{};

// Google blocks its sign-in page inside apps, so the app signs in with Android's own
// account picker and hands the result to the same Firebase login the website uses.
async function nativeGoogleSignIn(){
const r=await NP.FirebaseAuthentication.signInWithGoogle({skipNativeAuth:true});
const t=r&&r.credential&&r.credential.idToken;
if(!t)throw{code:'auth/missing-id-token'};
return fb.signInWithCredential(fb.auth,fb.GoogleAuthProvider.credential(t));
}

if(NATIVE){
document.documentElement.classList.add('native');

// Status bar icons: dark on light themes, light on dark ones, following theme-color.
const bars=()=>{
const m=document.querySelector('meta[name=theme-color]'),h=m&&m.content.trim();
if(!NP.SystemBars||!/^#[0-9a-f]{6}$/i.test(h||''))return;
const n=parseInt(h.slice(1),16),lum=(.299*(n>>16)+.587*(n>>8&255)+.114*(n&255))/255;
NP.SystemBars.setStyle({style:lum>.6?'LIGHT':'DARK'}).catch(()=>{});
};
const tm=document.querySelector('meta[name=theme-color]');
if(tm)new MutationObserver(bars).observe(tm,{attributes:true});
bars();

// App icon: js/appicon.js says which look (light or dark) the launcher icon should have.
// The switch happens natively when the app next leaves the screen.
document.addEventListener('gn-appicon',e=>{if(NP.AppIcon)NP.AppIcon.set({icon:e.detail.icon}).catch(()=>{})});

// Back button: close whatever is open (the same as pressing Escape).
// If nothing on screen changed, there was nothing to close, so leave the app.
if(NP.App)NP.App.addListener('backButton',()=>{
let changed=false;const mo=new MutationObserver(()=>changed=true);
mo.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','open','hidden']});
const a=document.activeElement,t=a&&a!==document.body&&document.getElementById('gn').contains(a)?a:document.getElementById('gn');
t.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true,cancelable:true}));
setTimeout(()=>{mo.disconnect();if(!changed)NP.App.minimizeApp()},60);
});
}
