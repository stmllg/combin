/* COMBIN V02.8.2: OPFS transient-state recovery; shared model storage. No recognition logic. */
'use strict';
self.CombinModels=(()=>{
 const base=new URL('../speech_models/',self.location.href);
 const key='combin-model-active-v1.json', prefix='combin-model-';
 const names=['encoder-epoch-99-avg-1.onnx','decoder-epoch-99-avg-1.onnx','joiner-epoch-99-avg-1.onnx','tokens.txt','sherpa-onnx-asr.js','sherpa-onnx-wasm-main-asr.js','sherpa-onnx-wasm-main-asr.wasm'];
 const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
 const hash=async b=>hex(await crypto.subtle.digest('SHA-256',b));
 const safe=n=>typeof n==='string'&&/^[a-zA-Z0-9_.-]+$/.test(n)&&n!=='.'&&n!=='..';
 const sha=n=>typeof n==='string'&&/^[a-f0-9]{64}$/.test(n);
 function validate(m){
  if(!m||!sha(m.version)||!Array.isArray(m.files)||m.files.length!==names.length)throw Error('模型清單格式錯誤');
  const seen=new Set();
  for(const f of m.files){if(!names.includes(f.name)||seen.has(f.name)||!sha(f.sha256)||!Number.isSafeInteger(f.size)||f.size<=0||!Array.isArray(f.parts)||!f.parts.length||f.parts.some(p=>!safe(p.name)||!sha(p.sha256)||!Number.isSafeInteger(p.size)||p.size<=0)||f.parts.reduce((a,p)=>a+p.size,0)!==f.size)throw Error('模型檔案清單錯誤');seen.add(f.name);}
  for(const [i,k] of ['encoder','decoder','joiner','tokens'].entries())if(m.roles?.[k]!==names[i])throw Error('模型角色不符 '+k);
  return m;
 }
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 // A File from OPFS is a snapshot, not a live handle. If invalidated, reopen it.
 const transient=e=>['InvalidStateError','NotReadableError','NoModificationAllowedError','NotFoundError'].includes(e?.name)||/state cached|state had changed|file.*(?:changed|modified)|access handle.*(?:lock|open)|not readable/i.test(String(e?.message||e));
 async function retryState(task,notify=()=>{}){
  for(let attempt=0;;attempt++){
   try{return await task();}catch(e){if(attempt>=3||!transient(e))throw e;notify('status',{text:'本機模型檔案重新確認（'+(attempt+1)+'/3）'});await delay(200*Math.pow(2,attempt));}
  }
 }
 async function checkedFile(target,f){return retryState(async()=>{const blob=await target.getFile();if(blob.size!==f.size)return {bytes:null,ok:false};const bytes=await blob.arrayBuffer();return {bytes,ok:await hash(bytes)===f.sha256};});}
 async function readActive(root){return retryState(async()=>validate(JSON.parse(await (await (await root.getFileHandle(key)).getFile()).text())));}

 async function prepareInner(notify,storageOnly){
  const begin=performance.now();let downloaded=0,done=0;
  if(!navigator.storage?.getDirectory)throw Error('瀏覽器不支援 OPFS');
  const root=await navigator.storage.getDirectory();let manifest;
  try{const r=await fetch(new URL('model-manifest.json',base),{cache:'no-store'});if(!r.ok)throw Error('模型清單 HTTP '+r.status);manifest=validate(await r.json());}
  catch(e){try{manifest=await readActive(root);}catch{throw Error('無法取得有效模型清單：'+e.message);}}
  const dir=await root.getDirectoryHandle(prefix+manifest.version,{create:true});
  const files=[],total=manifest.files.reduce((a,f)=>a+f.size,0);
  for(const name of names){
   const f=manifest.files.find(x=>x.name===name),target=await dir.getFileHandle(name,{create:true});
   let {bytes,ok}=await checkedFile(target,f);
   if(!ok){
    const writer=await target.createSyncAccessHandle();
    try{let offset=0;for(const p of f.parts){let b=null;
     if(writer.getSize()>=offset+p.size){const candidate=new Uint8Array(p.size);if(writer.read(candidate,{at:offset})===p.size&&await hash(candidate)===p.sha256)b=candidate;}
     if(!b){notify('status',{text:'下載模型：'+p.name,progress:(done+offset)/total});const r=await fetch(new URL(p.name,base),{cache:'no-store'});if(!r.ok||r.status!==200)throw Error('下載失敗 '+p.name);b=new Uint8Array(await r.arrayBuffer());downloaded+=b.length;if(b.length!==p.size||await hash(b)!==p.sha256)throw Error('SHA-256 不符 '+p.name);if(writer.write(b,{at:offset})!==b.length)throw Error('模型寫入不完整');writer.flush();}
     offset+=p.size;
    }writer.truncate(f.size);writer.flush();}finally{writer.close();}
    const checked=await checkedFile(target,f);bytes=checked.bytes;if(!checked.ok)throw Error('本機寫入驗證失敗 '+name);
   }
   // Return an immutable memory-backed File, never a live OPFS snapshot.
   if(!storageOnly)files.push(new File([bytes],name,{type:name.endsWith('.wasm')?'application/wasm':'application/octet-stream'}));done+=f.size;
  }
  // Only commit a manifest after all seven files have been verified.
  // Do not rewrite the active manifest when unchanged; another tab may be reading it.
  let active=null;try{active=await readActive(root);}catch(e){if(transient(e)&&e.name!=='NotFoundError')throw e;}
  if(!active||JSON.stringify(active)!==JSON.stringify(manifest)){
   const h=await (await root.getFileHandle(key,{create:true})).createSyncAccessHandle();
   try{const b=new TextEncoder().encode(JSON.stringify(manifest));if(h.write(b,{at:0})!==b.length)throw Error('模型清單寫入失敗');h.truncate(b.length);h.flush();}finally{h.close();}
  }
  notify('storage',{downloaded,ms:performance.now()-begin});return {manifest,names:[...names],files};
 }
 async function prepare(notify=()=>{},options={}){
  const task=()=>retryState(()=>prepareInner(notify,options.storageOnly===true),notify);
  // Keep the existing cross-tab lock; when unavailable, serialize via an OPFS handle.
  if(navigator.locks?.request)return navigator.locks.request('combin-model-storage-v1',task);
  if(!navigator.storage?.getDirectory)return task();
  const root=await navigator.storage.getDirectory();
  const lockFile=await root.getFileHandle('combin-model-prepare-lock-v1',{create:true});
  let lock;
  for(let i=0;;i++){
   try{lock=await lockFile.createSyncAccessHandle();break;}catch(e){if(!transient(e)||i>=119)throw e;await delay(1000);}
  }
  try{return await task();}finally{lock.close();}
 }
 return {prepare};
})();
