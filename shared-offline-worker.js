/* COMBIN V02.6 共用離線資源 V1. 只處理公開教材與靜態檔案；不碰帳號、供養、進度。 */
'use strict';
const BASE = self.COMBIN_ROOT;
const SHARED = 'combin-shared-public-assets-v1';
const SHELL = 'combin-shared-program-shell-v1';
const META = 'combin-shared-public-metadata-v1';
const LEGACY = 'combin-green-folder-offline-v021';
const CHECK_INTERVAL = 24*60*60*1000;
const jobs = new Map();
function classify(input) {
  const u = new URL(input, BASE);
  if(u.origin===BASE.origin && u.pathname.startsWith(BASE.pathname)) {
    const p=u.pathname.slice(BASE.pathname.length);
    if(/^(?:cards\/cards_manifest\.json|classic\/[\w-]+_sentences\.json|classic\/[\w-]+_video\.mp4|Z_[\w-]+\.mp4|(?:images|cards)\/[^/]+\.(?:webp|png|jpe?g)|learn\/(?:images_config|images_text|teacher_text)\.json|check\/pinyin\.json|icon-[\w-]+\.png)$/i.test(p)) return 'asset';
    if(/^(?:index\.html|manifest\.webmanifest|entry-sw\.js|shared-offline-(?:client|worker)\.js|shared-account(?:-card)?\.js|entry-account\.js|shared-offering-ui\.js|classic-discovery\.js|learn\/index\.html|green\/(?:green_index\.html|green_manifest\.webmanifest|green-sw\.js)|check\/(?:index\.html|ui\.css|android\.css|apple\.css|platform\.js|recite-core\.js|app\.js|offering\.js|offering\.css|panel\.js|worker\.js|pcm-worklet\.js|aspiration\.webp|manifest\.webmanifest|icon\.svg)|speech_models\/(?:model-loader-worker\.js|model-manager\.js|model-manifest\.json))$/.test(p)) return 'shell';
    if(p===''||p==='learn/'||p==='check/') return 'shell';
  }
  if((u.origin==='https://cdn.jsdelivr.net'&&/^\/npm\/pdfjs-dist@2\.16\.105\/build\/(?:pdf|pdf\.worker)\.min\.js$/.test(u.pathname))||(u.origin==='https://cdnjs.cloudflare.com'&&u.pathname==='/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'))return 'asset';
  return '';
}
function canonical(input) {
  const u=new URL(input,BASE);
  if(u.origin===BASE.origin&&u.pathname.startsWith(BASE.pathname)){
    if(u.pathname===BASE.pathname||u.pathname===BASE.pathname+'learn/'||u.pathname===BASE.pathname+'check/')u.pathname+='index.html';
  }
  u.search='';u.hash='';return u.href;
}
function lock(k,fn){const before=jobs.get(k)||Promise.resolve();const work=before.catch(()=>{}).then(()=>self.navigator.locks?.request?self.navigator.locks.request('combin-public-v1:'+k,fn):fn());jobs.set(k,work);return work.finally(()=>{if(jobs.get(k)===work)jobs.delete(k);});}
async function getStamp(k){try{const r=await (await caches.open(META)).match(k);return r?Number(await r.text())||0:0;}catch{return 0;}}
async function stamp(k){try{await (await caches.open(META)).put(k,new Response(String(Date.now())));}catch{}}
function sameValidator(a,b){const x=a.headers.get('ETag'),y=b.headers.get('ETag');if(x&&y)return x===y;const m=a.headers.get('Last-Modified'),n=b.headers.get('Last-Modified');if(m&&n)return m===n;return null;}
async function fetchFull(k,opts={}){return fetch(k,{method:'GET',cache:opts.cache||'no-cache',credentials:new URL(k).origin===BASE.origin?'same-origin':'omit'});}
async function lookup(c,k){let r=await c.match(k);if(r)return {r,source:'shared'};if(await caches.has(LEGACY)){const old=await caches.open(LEGACY);r=await old.match(k,{ignoreSearch:true});if(r&&r.status===200&&r.type!=='opaque'){try{await c.put(k,r.clone());await stamp(k);await old.delete(k,{ignoreSearch:true});return {r,source:'reused'};}catch{ return {r,source:'legacy'};}}}return {r:null,source:''};}
async function asset(k,{force=false}={}) {
  return lock(k,async()=>{
    const c=await caches.open(SHARED);let {r:saved,source}=await lookup(c,k);
    const oldStamp=await getStamp(k);
    if(saved&&!force&&Date.now()-oldStamp<(/\.json$/i.test(new URL(k).pathname)?60000:CHECK_INTERVAL))return {response:saved,source,bytes:0};
    if(saved){
      try{
        // 已有檔案只查版本；沒有可靠版本標記時保留大型資源，避免盲目重下載。
        const h=await fetch(k,{method:'HEAD',cache:'no-store',credentials:new URL(k).origin===BASE.origin?'same-origin':'omit'});
        if(!h.ok)throw Error('HEAD '+h.status);
        const same=sameValidator(saved,h);
        if(same===true||(same===null&&!/\.json$/i.test(new URL(k).pathname))){await stamp(k);return {response:saved,source,bytes:0};}
      }catch{ return {response:saved,source,bytes:0}; }
    }
    try{
      const r=await fetchFull(k);if(!r.ok||r.status!==200||r.type==='opaque')throw Error('HTTP '+r.status);
      const sizeHeader=r.headers.get('Content-Length');
      try{await c.put(k,r.clone());await stamp(k);if(saved&&/_sentences\.json$/.test(k)){try{await (await caches.open(META)).delete(k.replace(/_sentences\.json$/,'_video.mp4'));}catch{}}}catch(e){return {response:r,source:'uncached',bytes:sizeHeader?Number(sizeHeader):null,error:String(e)};}
      // Only the stored response body size is reported. It is not the compressed wire size.
      let bytes=sizeHeader?Number(sizeHeader):null;
      if(bytes===null||!Number.isFinite(bytes)){try{bytes=(await (await c.match(k)).blob()).size;}catch{bytes=null;}}
      return {response:r,source:'downloaded',bytes};
    }catch(e){if(saved)return {response:saved,source,bytes:0};throw e;}
  });
}
async function shell(k,request,checkNetwork=true){
 const c=await caches.open(SHELL),saved=await c.match(k);
 if(!checkNetwork&&saved)return {response:saved,source:'shell',bytes:0};
 try{const r=await fetchFull(k);if(!r.ok||r.status!==200||r.type==='opaque')throw Error('HTTP '+r.status);try{await c.put(k,r.clone());}catch{}return {response:r,source:'shell-network',bytes:null};}catch(e){if(saved)return {response:saved,source:'shell',bytes:0};throw e;}
}
function rangeResponse(saved,range){return saved.blob().then(blob=>{
 const m=/^bytes=(\d*)-(\d*)$/.exec(range||'');const bad=()=>new Response(null,{status:416,headers:{'Content-Range':`bytes */${blob.size}`}});
 if(!m||(!m[1]&&!m[2]))return bad();const a=m[1]?Number(m[1]):Math.max(0,blob.size-Number(m[2]));const b=m[1]&&m[2]?Math.min(blob.size-1,Number(m[2])):blob.size-1;
 if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<0||a>b||a>=blob.size)return bad();return new Response(blob.slice(a,b+1),{status:206,headers:{'Content-Type':saved.headers.get('Content-Type')||'video/mp4','Content-Range':`bytes ${a}-${b}/${blob.size}`,'Content-Length':String(b-a+1),'Accept-Ranges':'bytes'}});
});}
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const req=e.request;if(req.method!=='GET')return;const kind=classify(req.url);if(!kind)return;const k=canonical(req.url);
 e.respondWith((async()=>{
   if(kind==='shell')return (await shell(k,req,true)).response;
   // A complete MP4 is shared by both players; cached ranges never cause another network GET.
   const range=req.headers.get('Range');
   try{const a=await asset(k);if(range)return await rangeResponse(a.response,range);return a.response;}
   catch(e){return fetch(req);}
 })());
});
self.addEventListener('message',e=>{
 const p=e.ports?.[0];if(!p||e.data?.type!=='COMBIN_OFFLINE_GET_V1')return;
 e.waitUntil((async()=>{try{const kind=classify(e.data.url);if(!kind)throw Error('非共用資源');const k=canonical(e.data.url);const a=kind==='asset'?await asset(k,{force:!!e.data.force}):await shell(k,null,!!e.data.force);const response=a.response;
 // Do not hold unused streams in memory after a prefetch.
 try{void response.body?.cancel().catch(()=>{});}catch{}
 const c=await caches.open(kind==='asset'?SHARED:SHELL);const exists=!!(await c.match(k));p.postMessage({ok:exists,url:k,source:a.source,bytes:a.bytes,error:exists?'':(a.error||'未能寫入離線儲存')});
 }catch(err){p.postMessage({ok:false,error:String(err)});}})());
});
