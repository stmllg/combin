/* COMBIN: public asset cache coordination. No credentials or private ledger data. */
(()=>{
'use strict';
const base=new URL('./',document.currentScript.src), loc=new URL(location.href), rel=loc.pathname.slice(base.pathname.length), group=rel.startsWith('green/')?'green':rel.startsWith('learn/')?'learn':rel.startsWith('check/')?'check':'root';
const originalFetch=window.fetch.bind(window);
const publicCache='combin-shared-public-assets-v1',shellCache='combin-shared-program-shell-v1';
const line=/\bLine\//i.test(navigator.userAgent);
const can=!line&&'serviceWorker'in navigator&&'caches'in window;
const lib=['https://cdn.jsdelivr.net/npm/pdfjs-dist@2.16.105/build/pdf.min.js','https://cdn.jsdelivr.net/npm/pdfjs-dist@2.16.105/build/pdf.worker.min.js','https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'];
const rootShell=['index.html','manifest.webmanifest','entry-sw.js','shared-offline-client.js','shared-offline-worker.js','shared-account.js'];
const modelShell=['speech_models/model-loader-worker.js','speech_models/model-manager.js','speech_models/model-manifest.json'];
const checkShell=['check/index.html','check/ui.css','check/android.css','check/apple.css','check/platform.js','check/recite-core.js','classic-discovery.js','check/app.js','check/offering.js','check/offering.css','check/panel.js','check/worker.js','check/pcm-worklet.js','check/aspiration.webp','check/pinyin.json','check/icon.svg','check/manifest.webmanifest'];
const greenShell=['green/green_index.html','green/green_manifest.webmanifest','green/green-sw.js','shared-offline-client.js','shared-offline-worker.js','shared-account.js'];
const icons=['icon-180.png','icon-192.png','icon-512.png','icon-maskable-512.png'];
const unique=a=>[...new Set(a)];
const own=()=>group==='green'?greenShell:group==='learn'?[...rootShell,'learn/index.html',...lib]:group==='check'?[...rootShell,...checkShell]:rootShell;
let reg=null;
async function waitWorker(w){if(!w||w.state==='activated')return;await new Promise((ok,no)=>{let t=setTimeout(()=>done(Error('離線服務啟動逾時')),15000);function done(e){clearTimeout(t);w.removeEventListener('statechange',changed);e?no(e):ok();}function changed(){if(w.state==='activated')done();else if(w.state==='redundant')done(Error('離線服務更新失敗'));}w.addEventListener('statechange',changed);changed();});}
const ready=can?(async()=>{try{
 const scope=new URL(group==='root'?'./':group+'/',base).href;
 const script=new URL(group==='green'?'green/green-sw.js':'entry-sw.js',base).href;
 reg=await navigator.serviceWorker.register(script,{scope,updateViaCache:'none'});
 const w=reg.installing||reg.waiting||reg.active;if(w&&w.state!=='activated')await waitWorker(w);
 return reg.active||w;
 }catch(e){console.warn('[COMBIN 共用離線]',e);try{const existing=await navigator.serviceWorker.getRegistration(location.href);return existing?.active||null;}catch{return null;}}})():Promise.resolve(null);
async function get(path,{force=false,timeout=180000}={}){
 const w=await ready;if(!w)throw Error('離線服務尚未啟動');const url=new URL(path,base).href;
 return new Promise((resolve,reject)=>{const channel=new MessageChannel();const timer=setTimeout(()=>{channel.port1.close();reject(Error('下載逾時：'+url));},timeout);channel.port1.onmessage=({data})=>{clearTimeout(timer);channel.port1.close();data?.ok?resolve(data):reject(Error(data?.error||'資源儲存失敗'));};try{w.postMessage({type:'COMBIN_OFFLINE_GET_V1',url,force},[channel.port2]);}catch(e){clearTimeout(timer);channel.port1.close();reject(e);}});
}
function isSharedJSON(u){if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return false;return /^(?:classic\/[\w-]+_sentences\.json|learn\/(?:images_config|images_text|teacher_text)\.json|check\/pinyin\.json)$/.test(u.pathname.slice(base.pathname.length));}
// Early requests may run before the first worker takes control. Route only public JSON GETs through the shared cache.
// All account/offer POSTs, GitHub discovery, audio, PDF verification and other fetches retain the original implementation.
if(can)window.fetch=async function(input,options){
 let u;try{u=new URL(input instanceof Request?input.url:String(input),location.href);}catch{return originalFetch(input,options);}
 const method=(options?.method||(input instanceof Request?input.method:'GET')).toUpperCase();
 if(method!=='GET'||!isSharedJSON(u))return originalFetch(input,options);
 if(options?.signal?.aborted)return originalFetch(input,options);
 try{const result=await get(u.href,{timeout:15000});if(options?.signal?.aborted)throw new DOMException('Aborted','AbortError');const r=await (await caches.open(publicCache)).match(result.url);if(r)return r;}catch(e){if(options?.signal?.aborted)throw e;console.warn('[共用 JSON 回退]',e);}
 return originalFetch(input,options);
};
let primePromise=null;
function prime(){if(primePromise)return primePromise;primePromise=(async()=>{if(!can)return;await ready;for(const p of unique([...own(),...icons,...(group==='root'?[]:modelShell)])){try{await get(p);}catch(e){console.warn('[離線程式資源]',p,e.message);}}})();return primePromise;}
// Only public program files are primed; no blanket download of all textbooks or backgrounds at startup.
if(can)window.addEventListener('load',()=>{void prime();},{once:true});
function report(){return {shared:0,reused:0,downloaded:0,bytes:0,unknown:0,shell:0,failed:[]};}
function add(stat,r){if(r.source==='downloaded'){stat.downloaded++;if(Number.isFinite(r.bytes))stat.bytes+=r.bytes;else stat.unknown++;}else if(r.source==='reused'||r.source==='legacy')stat.reused++;else if(r.source==='shared')stat.shared++;else stat.shell++;}
async function batch(paths,stat,onProgress){const all=unique(paths);for(let i=0;i<all.length;i++){const p=all[i];try{add(stat,await get(p));}catch(e){stat.failed.push(p);console.warn('[離線資源]',p,e);}onProgress?.(stat,i+1,all.length);}}
async function legacyPdf(path){try{if(!await caches.has('combin-green-folder-offline-v021'))return null;const c=await caches.open('combin-green-folder-offline-v021');const r=await c.match(new URL(path,location.href).href,{ignoreSearch:true});return r?.ok?await r.arrayBuffer():null;}catch{return null;}}
async function removeLegacyPdf(path){try{if(await caches.has('combin-green-folder-offline-v021'))await (await caches.open('combin-green-folder-offline-v021')).delete(new URL(path,location.href).href,{ignoreSearch:true});}catch{}}
async function hasPublic(path){try{return !!(await (await caches.open(publicCache)).match(new URL(path,location.href).href,{ignoreSearch:true}));}catch{return false;}}
window.CombinOffline={ready,prime,get,batch,report,add,base,own,icons,lib,modelShell,legacyPdf,removeLegacyPdf,hasPublic,originalFetch,can,group};
})();
