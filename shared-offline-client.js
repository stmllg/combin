/* COMBIN V02.6.2: first-download error diagnostics; 21 companion cards. COMBIN: public asset cache coordination. No credentials or private ledger data. */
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
const own=()=>unique([...rootShell,...greenShell,...checkShell,'learn/index.html',...lib]);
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
// V02.6: unified preparation is started by the active entry, after setup guides.
function report(){return {shared:0,reused:0,downloaded:0,bytes:0,unknown:0,shell:0,failed:[]};}
function add(stat,r){if(r.source==='downloaded'){stat.downloaded++;if(Number.isFinite(r.bytes))stat.bytes+=r.bytes;else stat.unknown++;}else if(r.source==='reused'||r.source==='legacy')stat.reused++;else if(r.source==='shared')stat.shared++;else stat.shell++;}
async function batch(paths,stat,onProgress){const all=unique(paths);for(let i=0;i<all.length;i++){const p=all[i];try{add(stat,await get(p));}catch(e){stat.failed.push(p);console.warn('[離線資源]',p,e);}onProgress?.(stat,i+1,all.length);}}
async function legacyPdf(path){try{if(!await caches.has('combin-green-folder-offline-v021'))return null;const c=await caches.open('combin-green-folder-offline-v021');const r=await c.match(new URL(path,location.href).href,{ignoreSearch:true});return r?.ok?await r.arrayBuffer():null;}catch{return null;}}
async function removeLegacyPdf(path){try{if(await caches.has('combin-green-folder-offline-v021'))await (await caches.open('combin-green-folder-offline-v021')).delete(new URL(path,location.href).href,{ignoreSearch:true});}catch{}}
async function hasPublic(path){try{return !!(await (await caches.open(publicCache)).match(new URL(path,location.href).href,{ignoreSearch:true}));}catch{return false;}}
window.CombinOffline={ready,prime,get,batch,report,add,base,own,icons,lib,modelShell,legacyPdf,removeLegacyPdf,hasPublic,originalFetch,can,group};

// COMBIN V02.6: first-time preparation only; existing network-first update policy remains unchanged.
const sharedFiles=unique([...own(),...icons,...modelShell,'learn/images_config.json','learn/images_text.json','learn/teacher_text.json','cards/cards_manifest.json','Z_reciting_buddha_name.mp4','Z_merit_dedication.mp4']);
async function cached(path){const k=new URL(path,base).href;for(const name of [shellCache,publicCache]){const r=await (await caches.open(name)).match(k);if(r?.ok)return r;}return null;}
const releaseFiles=new Set(['index.html','learn/index.html','green/green_index.html','check/app.js','shared-offline-client.js','shared-offline-worker.js']);
async function present(path){const r=await cached(path);return !!r&&(!releaseFiles.has(path)||(await r.text()).includes('COMBIN V02.6'));}
async function jsonCached(path){const r=await cached(path);return r?await r.json():null;}
function safeName(n){return typeof n==='string'&&/^[a-zA-Z0-9_-]+$/.test(n);}
async function plans(id){
 const bg=await jsonCached('learn/images_config.json'),cards=await jsonCached('cards/cards_manifest.json');
 const first=Number(/^bg_(\d+)\.webp$/.exec(bg?.first||'')?.[1]),last=Number(/^bg_(\d+)\.webp$/.exec(bg?.last||'')?.[1]);
 if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||last-first>1000)throw Error('背景圖庫清單不完整');
 if(!Array.isArray(cards?.cards)||!cards.cards.length||cards.cards.some(x=>!/^card_\d+\.webp$/.test(x.file)))throw Error('陪伴卡清單不完整');
 return unique([...sharedFiles,...Array.from({length:last-first+1},(_,i)=>'images/bg_'+String(first+i).padStart(2,'0')+'.webp'),...Array.from({length:21},(_,i)=>'cards/card_'+String(i+1).padStart(3,'0')+'.webp'),'classic/'+id+'_sentences.json','classic/'+id+'_video.mp4']);
}
async function hash(data){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');}
async function pdfState(id,download=false){
 const meta=await jsonCached('classic/'+id+'_sentences.json');const sha=meta?.pdf_sha256;
 if(!/^[a-f0-9]{64}$/i.test(sha||''))return false;
 const key='pdf_file_v2_'+sha.slice(0,16),path='classic/'+id+'_pdf.pdf';
 const task=async()=>{const db=await new Promise((ok,no)=>{const r=indexedDB.open('COMBIN_HappyReciteDB_'+id,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('app_offline_files'))r.result.createObjectStore('app_offline_files');};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
 try{const saved=await new Promise((ok,no)=>{const r=db.transaction('app_offline_files').objectStore('app_offline_files').get(key);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
 if(saved?.data&&await hash(saved.data)===sha.toLowerCase())return true;
 if(!download)return false;
 let data=null;try{const old=await legacyPdf(new URL(path,base).href);if(old&&await hash(old)===sha.toLowerCase())data=old;}catch{}
 if(!data){const r=await originalFetch(new URL(path,base),{cache:'no-store'});if(!r.ok)throw Error('PDF HTTP '+r.status);data=await r.arrayBuffer();}
 if(await hash(data)!==sha.toLowerCase())throw Error('PDF 與經文版本不符');
 await new Promise((ok,no)=>{const tx=db.transaction('app_offline_files','readwrite');tx.oncomplete=ok;tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error);tx.objectStore('app_offline_files').put({data,tag:'shared_pdf_verified',validator:sha},key);});
 await removeLegacyPdf(new URL(path,base).href);return true;
 }finally{db.close();}};
 return navigator.locks?.request?navigator.locks.request('combin-public-pdf:'+id+':'+key,task):task();
}
async function modelPresent(){try{const root=await navigator.storage.getDirectory();const active=JSON.parse(await (await (await root.getFileHandle('combin-model-active-v1.json')).getFile()).text());const manifest=await jsonCached('speech_models/model-manifest.json');if(!manifest||active.version!==manifest.version||!Array.isArray(manifest.files)||manifest.files.length!==7)return false;const dir=await root.getDirectoryHandle('combin-model-'+manifest.version);for(const f of manifest.files){if((await (await dir.getFileHandle(f.name)).getFile()).size!==f.size)return false;}return true;}catch{return false;}}
function prepareModel(progress){return new Promise((ok,no)=>{let worker;let timer;const finish=e=>{clearTimeout(timer);worker?.terminate();e?no(e):ok();};try{worker=new Worker(new URL('speech_models/model-loader-worker.js',base));timer=setTimeout(()=>finish(Error('模型下載逾時')),30*60*1000);worker.onerror=e=>finish(Error(e.message||'模型載入失敗'));worker.onmessage=({data})=>{if(data.type==='status')progress(data.text);if(data.type==='error')finish(Error(data.text));if(data.type==='files')finish();};worker.postMessage({type:'prepare'});}catch(e){finish(e);}});}
function showPanel(){const panel=document.createElement('div');panel.id='combin-first-prepare';panel.style.cssText='position:fixed;inset:0;z-index:2147482999;background:#141d2e;color:#fff;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;font-family:system-ui,sans-serif';panel.innerHTML='<div style="width:min(96%,850px);max-height:100%;overflow:auto;text-align:center"><h2 style="color:#efc36e;font-size:clamp(24px,5vw,44px);margin:0 0 12px">首次學習準備</h2><div data-status role="status" style="font-size:clamp(18px,4vw,30px);overflow-wrap:anywhere">正在準備離線學習資源</div><progress style="width:95%;height:24px;margin:16px 0" value="0" max="1"></progress><div style="font-size:clamp(16px,3vw,24px)">下載完成後，即可離線學習。</div><div data-errors hidden style="text-align:left;font-size:clamp(14px,2.5vw,20px);white-space:pre-wrap;overflow-wrap:anywhere;max-height:30vh;overflow:auto;margin:8px 0;color:#ffd79a"></div><button data-retry hidden style="font-size:22px;margin:12px;padding:10px">重新下載</button><button data-continue hidden style="font-size:22px;margin:12px;padding:10px">先進入程式</button></div>';document.body.append(panel);return panel;}
function waitGuide(){return new Promise(ok=>{const check=()=>{const blocked=['entry-guide','entry-rotate'].some(id=>{const el=document.getElementById(id);return el&&!el.hidden&&getComputedStyle(el).display!=='none';});if(blocked)return;observer.disconnect();ok();};const observer=new MutationObserver(check);observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden','style','class']});check();});}
let unifiedPromise=null;
function prepareAll(id){if(!can||!safeName(id))return Promise.resolve(false);if(unifiedPromise)return unifiedPromise;
 unifiedPromise=(async()=>{await waitGuide();if(!await ready)return false;
 const task=async()=>{let files=null;try{files=await plans(id);}catch{};
 if(files){const hits=await Promise.all(files.map(present));if(hits.every(Boolean)&&await pdfState(id).catch(()=>false)&&await modelPresent())return true;}
 if(navigator.onLine===false)return false;
 const panel=showPanel(),status=panel.querySelector('[data-status]'),bar=panel.querySelector('progress');const retry=panel.querySelector('[data-retry]'),skip=panel.querySelector('[data-continue]'),details=panel.querySelector('[data-errors]');
 for(;;){const failures=[];retry.hidden=skip.hidden=details.hidden=true;details.textContent="";try{
 const ensure=async path=>{if(!await present(path)){await get(path,{timeout:600000,force:releaseFiles.has(path)});if(!await present(path))throw Error('未取得完整 V02.6 資源：'+path);}};
 for(const path of ['learn/images_config.json','cards/cards_manifest.json']){try{await ensure(path);}catch(e){throw Error(path+'：'+(e.message||String(e)));}}
 files=await plans(id);let i=0;bar.max=files.length+2;bar.value=0;
 for(const path of files){status.textContent='準備資源 '+(i+1)+' / '+files.length;try{await ensure(path);}catch(e){failures.push(path+'：'+(e.message||String(e)));console.warn('[COMBIN V02.6]',path,e);}++i;bar.value=i-failures.length;}
 status.textContent='準備經典 PDF';try{if(!await pdfState(id,true))throw Error('PDF 清單缺少');}catch(e){failures.push('classic/'+id+'_pdf.pdf：'+(e.message||String(e)));console.warn(e);}++i;bar.value=i-failures.length;
 status.textContent='準備語音小模型';try{if(!await modelPresent())await prepareModel(t=>status.textContent=t);if(!await modelPresent())throw Error('模型本機清單或檔案未通過檢查');}catch(e){failures.push('語音小模型：'+(e.message||String(e)));console.warn(e);}++i;bar.value=i-failures.length;
 if(!failures.length){panel.remove();return true;}throw Error('尚有 '+failures.length+' 項未完成');
 }catch(e){status.textContent='離線準備未完成：'+e.message;details.textContent=failures.length?failures.map((f,i)=>(i+1)+'. '+f).join('\n'):String(e.message||e);details.hidden=false;retry.hidden=skip.hidden=false;const again=await new Promise(ok=>{retry.onclick=()=>ok(true);skip.onclick=()=>ok(false);});if(!again){panel.remove();return false;}}}
 };return navigator.locks?.request?navigator.locks.request('combin-first-prepare-v026',task):task();
 })().catch(e=>{console.warn('[COMBIN V02.6]',e);document.getElementById('combin-first-prepare')?.remove();return false;});return unifiedPromise;}
window.CombinOffline.prepareAll=prepareAll;
})();
