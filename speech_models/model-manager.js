/* COMBIN V01 stage 2: worker-only shared model storage. No recognition logic. */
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
 async function valid(blob,f){return blob.size===f.size&&await hash(await blob.arrayBuffer())===f.sha256;}
 async function prepareInner(notify){
  const begin=performance.now();let downloaded=0,done=0;
  if(!navigator.storage?.getDirectory)throw Error('瀏覽器不支援 OPFS');
  const root=await navigator.storage.getDirectory();let manifest;
  try{const r=await fetch(new URL('model-manifest.json',base),{cache:'no-store'});if(!r.ok)throw Error('模型清單 HTTP '+r.status);manifest=validate(await r.json());}
  catch(e){try{manifest=validate(JSON.parse(await (await (await root.getFileHandle(key)).getFile()).text()));}catch{throw Error('無法取得有效模型清單：'+e.message);}}
  const dir=await root.getDirectoryHandle(prefix+manifest.version,{create:true});
  const files=[],total=manifest.files.reduce((a,f)=>a+f.size,0);
  for(const name of names){
   const f=manifest.files.find(x=>x.name===name),target=await dir.getFileHandle(name,{create:true});
   let blob=await target.getFile();
   if(!await valid(blob,f)){
    const writer=await target.createSyncAccessHandle();
    try{let offset=0;for(const p of f.parts){let b=null;
     if(writer.getSize()>=offset+p.size){const candidate=new Uint8Array(p.size);if(writer.read(candidate,{at:offset})===p.size&&await hash(candidate)===p.sha256)b=candidate;}
     if(!b){notify('status',{text:'下載模型：'+p.name,progress:(done+offset)/total});const r=await fetch(new URL(p.name,base),{cache:'no-store'});if(!r.ok||r.status!==200)throw Error('下載失敗 '+p.name);b=new Uint8Array(await r.arrayBuffer());downloaded+=b.length;if(b.length!==p.size||await hash(b)!==p.sha256)throw Error('SHA-256 不符 '+p.name);if(writer.write(b,{at:offset})!==b.length)throw Error('模型寫入不完整');writer.flush();}
     offset+=p.size;
    }writer.truncate(f.size);writer.flush();}finally{writer.close();}
    blob=await target.getFile();if(!await valid(blob,f))throw Error('本機寫入驗證失敗 '+name);
   }
   files.push(blob);done+=f.size;
  }
  // Only commit a manifest after all seven files have been verified.
  const h=await (await root.getFileHandle(key,{create:true})).createSyncAccessHandle();
  try{const b=new TextEncoder().encode(JSON.stringify(manifest));h.truncate(0);if(h.write(b,{at:0})!==b.length)throw Error('模型清單寫入失敗');h.flush();}finally{h.close();}
  notify('storage',{downloaded,ms:performance.now()-begin});return {manifest,names:[...names],files};
 }
 async function prepare(notify=()=>{}){return navigator.locks?.request ? navigator.locks.request('combin-model-storage-v1',()=>prepareInner(notify)) : prepareInner(notify);}
 return {prepare};
})();
