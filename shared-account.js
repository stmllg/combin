/* COMBIN V02.8: persistent identity recovery; private ledgers remain independent. */
(function (g) {
  'use strict';
  const KEY = 'combin_shared_account_v1';
  const names = ['learn', 'check', 'green'];
  const ledgerKey = n => 'combin_'+n+'_formal_offering_v41_clean';
  const journalKey = n => 'combin_'+n+'_formal_earned_v41_clean:';
  const legacyKey = 'combin_joyful_formal_offering_v41_clean';
  const snapshots = new WeakMap();
  const encode = JSON.stringify;
  const read = key => { const raw=localStorage.getItem(key); return raw===null?null:JSON.parse(raw); };
  const safeRead=key=>{try{return read(key);}catch{return null;}};
  const valid = p => !!p && typeof p.id==='string' && typeof p.secret==='string' && ((/^BS[0-9]{6}$/.test(p.id)&&/^[A-HJ-NP-Z2-9]{6}$/.test(p.secret))||(/^BS[0-9A-F]{12}$/.test(p.id)&&/^[0-9a-f]{32}$/.test(p.secret)));
  function hasPending(n) {
    const s=read(ledgerKey(n));
    if(s && ((s.pending||[]).length || (s.frozen||[]).length)) return true;
    const applied=new Set(s?.applied||[]), prefix=journalKey(n);
    for(let i=0;i<localStorage.length;i++) {const k=localStorage.key(i); if(k?.startsWith(prefix)&&!applied.has(k.slice(prefix.length)))return true;}
    return false;
  }
  // Private data only. Never store identity in the public Service Worker caches.
  const DB='combin-private-account-v1', STORE='identity', FILE='identity.json';
  let current=null, initialized=false, startupError=null, pending=Promise.resolve(), resetAllowed=false;
  let backupStatus={local:false,indexedDB:false,opfs:false};
  const rev=x=>Number.isSafeInteger(x?.revision)&&x.revision>=0?x.revision:0;
  const validState=x=>!!x&&typeof x==='object'&&'profile'in x&&'draft'in x&&(!x.profile||valid(x.profile));
  const same=(a,b)=>a?.id===b?.id&&a?.secret===b?.secret;
  const validDraft=d=>!!d&&valid(d);
  function canReplace(old,next){
    if(!validState(old))return true;
    if(rev(old)>rev(next))return false;
    if(valid(old.profile)&&!valid(next.profile)&&next.reset!==true)return false;
    if(valid(old.profile)&&valid(next.profile)&&!same(old.profile,next.profile))return false;
    if(old.reset===true&&!old.profile&&rev(old)===rev(next)&&next.profile)return false;
    return rev(old)<rev(next)||encode(old)===encode(next);
  }
  const empty=()=>({profile:null,draft:null,conflict:false,greenOwner:null,revision:0});
  function bounded(p,ms=5000){return new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('帳號備份讀取逾時')),ms);Promise.resolve(p).then(x=>{clearTimeout(t);resolve(x);},e=>{clearTimeout(t);reject(e);});});}
  function dbOpen(){return new Promise((resolve,reject)=>{const r=g.indexedDB.open(DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE);};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('帳號資料庫暫時被鎖定'));});}
  async function dbRead(){const db=await dbOpen();try{return await new Promise((ok,no)=>{const t=db.transaction(STORE,'readonly'),r=t.objectStore(STORE).get(KEY);r.onsuccess=()=>ok(r.result??null);r.onerror=()=>no(r.error);t.onabort=()=>no(t.error);});}finally{db.close();}}
  async function dbWrite(record){const db=await dbOpen();try{await new Promise((ok,no)=>{const t=db.transaction(STORE,'readwrite'),st=t.objectStore(STORE),r=st.get(KEY);r.onsuccess=()=>{if(canReplace(r.result,record))st.put(record,KEY);else if(encode(r.result)!==encode(record))t.abort();};t.oncomplete=ok;t.onerror=()=>no(t.error);t.onabort=()=>no(t.error);});}finally{db.close();}}
  async function opfsDir(create){return (await g.navigator.storage.getDirectory()).getDirectoryHandle(DB,{create});}
  async function fileRead(){try{const dir=await opfsDir(false),h=await dir.getFileHandle(FILE);return JSON.parse(await (await h.getFile()).text());}catch(e){if(e.name==='NotFoundError')return null;if(e.name==='SyntaxError')return {corrupt:true};throw e;}}
  async function fileWrite(record){const dir=await opfsDir(true);let old=await fileRead();if(!canReplace(old,record))throw Error('帳號備份有較新或不同身分，已保留');const h=await dir.getFileHandle(FILE,{create:true}),w=await h.createWritable();try{await w.write(encode(record));await w.close();}catch(e){try{await w.abort();}catch{}throw e;}}
  async function readBackup(supported,fn){if(!supported)return {available:false,value:null};try{return {available:true,value:await bounded(fn())};}catch{return {available:true,failed:true,value:null};}}
  function legacyIdentity(){
    const candidates=[safeRead(ledgerKey('green'))?.profile,safeRead(legacyKey)?.profile,...names.map(n=>safeRead(ledgerKey(n))?.profile)].filter(valid);
    const a=candidates[0];if(!a)return empty();
    if(candidates.some(p=>!same(a,p)))return {...empty(),conflict:true,greenOwner:valid(safeRead(ledgerKey('green'))?.profile)?safeRead(ledgerKey('green')).profile.id:null};
    const p={...a,sourceCounts:{...a.sourceCounts}};for(const c of candidates){p.count=Math.max(Number(p.count||0),Number(c.count||0));for(const k of Object.keys(c.sourceCounts||{}))p.sourceCounts[k]=Math.max(Number(p.sourceCounts[k]||0),Number(c.sourceCounts[k]||0));}
    return {...empty(),profile:p};
  }
  function persistLocal(record){
    const old=safeRead(KEY);if(validState(old)&&!canReplace(old,record))throw Error('共用帳號已更新，停止覆蓋舊資料');
    try{localStorage.setItem(KEY,encode(record));backupStatus.local=true;}catch{backupStatus.local=false;}current=record;
  }
  function scheduleBackup(record){
    const snapshot=JSON.parse(encode(record));
    pending=pending.catch(()=>{}).then(()=>lock(KEY+':backup',async()=>{
      // An older page must never replace a newer account record.
      const live=safeRead(KEY);if(validState(live)&&!canReplace(live,snapshot))return;
      const tasks=[];
      if(g.indexedDB)tasks.push(bounded(dbWrite(snapshot)).then(()=>backupStatus.indexedDB=true,()=>backupStatus.indexedDB=false));
      if(g.navigator?.storage?.getDirectory)tasks.push(bounded(fileWrite(snapshot)).then(()=>backupStatus.opfs=true,()=>backupStatus.opfs=false));
      await Promise.all(tasks);
    }));return pending;
  }
  async function initialize(){
    const [idb,opfs]=await Promise.all([readBackup(!!g.indexedDB,dbRead),readBackup(!!g.navigator?.storage?.getDirectory,fileRead)]);
    let raw=null,localFailed=false;try{raw=read(KEY);}catch{localFailed=true;}
    const candidates=[raw,idb.value,opfs.value,current].filter(validState);
    const newest=candidates.slice().sort((a,b)=>rev(b)-rev(a))[0];
    // A blank legacy record must not hide a valid account. Only an explicit, newer reset may do that.
    const profiles=candidates.filter(x=>valid(x.profile));
    const reset=newest?.reset===true&&!newest.profile&&profiles.every(x=>rev(x)<rev(newest));
    let chosen=reset?newest:profiles.slice().sort((a,b)=>rev(b)-rev(a))[0]||newest;
    if(!reset&&profiles.some(x=>!same(x.profile,chosen?.profile))){throw Error('帳號備份出現不同身分，已停止覆蓋。請勿清除網站資料，請聯絡管理者。');}
    if(!chosen?.profile&&!reset){
      const old=legacyIdentity();if(old.profile||old.conflict)chosen=old;
      else{const drafts=candidates.filter(x=>validDraft(x.draft));if(drafts.length){const d=drafts.slice().sort((a,b)=>rev(b)-rev(a))[0];if(drafts.some(x=>!same(x.draft,d.draft)))throw Error('帳號建立備份出現不同身分，請勿清除網站資料');chosen=d;}}
    }
    if(!chosen?.profile&&!reset&&(idb.failed||opfs.failed||localFailed||[raw,idb.value,opfs.value].some(x=>x!==null&&!validState(x))))throw Error('帳號備份暫時無法確認，請重新開啟程式，勿建立新帳號。');
    chosen=chosen||empty();
    chosen={...chosen,revision:Math.max(Date.now(),rev(chosen)+1,...candidates.map(x=>rev(x)+1)),profile:chosen.profile||null,draft:chosen.draft||null};
    persistLocal(chosen);await scheduleBackup(chosen);
    if(!backupStatus.local&&!backupStatus.indexedDB&&!backupStatus.opfs)throw Error('無法保存個人帳號，請檢查瀏覽器儲存設定。');
    initialized=true;
  }
  function identity(){
    if(!initialized)throw startupError||Error('正在確認個人帳號備份，請稍後再試');
    const stored=safeRead(KEY);
    if(validState(stored)&&current?.profile&&stored.profile&&!same(current.profile,stored.profile))throw Error('共用帳號已變更，請重新開啟程式');
    if(validState(stored)&&rev(stored)===rev(current)&&encode(stored)!==encode(current)&&stored.profile&&current?.profile)throw Error('共用帳號同時更新，請重新開啟程式');
    if(validState(stored)&&rev(stored)>rev(current)&&(stored.profile||!current?.profile||stored.reset===true)){
      current=stored;
    }else if(!validState(stored)||encode(stored)!==encode(current)){
      // Empty/corrupt or stale localStorage must not overwrite a valid in-memory identity.
      if(validState(stored)&&!stored.profile&&current?.profile&&stored.reset!==true&&rev(stored)>=rev(current))current={...current,revision:Math.max(Date.now(),rev(stored)+1)};
      persistLocal(current);scheduleBackup(current);
    }
    return JSON.parse(encode(current));
  }
  function requestPersistence(){try{if(g.navigator?.storage?.persist)g.navigator.storage.persist().catch(()=>{});}catch{}}
  function commit(next){
    next={...next,revision:Math.max(Date.now(),rev(current)+1),reset:!next.profile&&(next.reset===true||resetAllowed)};
    if(next.profile)next.reset=false;
    persistLocal(next);scheduleBackup(next);if(next.profile)requestPersistence();
  }
  function ledger(key){
    const a=identity(), raw=read(key);
    const s=raw===null?{pending:[],frozen:[],session:{},applied:[]}:raw;
    if(!s||!Array.isArray(s.pending)||!Array.isArray(s.frozen)||!s.session)throw Error('福慧幣帳本資料異常');
    if(!Array.isArray(s.applied))s.applied=[];
    s.profile=a.profile;s.draft=a.draft;
    snapshots.set(s,{profile:encode(a.profile),draft:encode(a.draft)});
    return s;
  }
  function writeLedger(key,s){
    const a=identity(), old=snapshots.get(s);
    if(!old)throw Error('未知帳本狀態');
    const p=encode(s.profile),d=encode(s.draft);
    if(p!==old.profile||d!==old.draft){
      if(encode(a.profile)!==old.profile||encode(a.draft)!==old.draft)throw Error('共用帳號已變更，請重新開啟帳號設定');
      if(s.profile&&!valid(s.profile))throw Error('個人帳號或密碼格式異常');
      if(s.profile&&a.profile&&!same(s.profile,a.profile))throw Error('不可直接更換共用帳號');
      if(s.profile&&a.conflict&&a.greenOwner&&s.profile.id!==a.greenOwner&&hasPending('green'))throw Error('長青版尚有原帳號的福慧幣，請先登入該帳號完成供養');
      if(!s.profile&&a.profile){if(!resetAllowed)throw Error('禁止空白帳號覆蓋有效帳號');assertCanSwitch();}
      if(s.profile&&a.profile&&same(s.profile,a.profile)){
        s.profile.count=Math.max(Number(s.profile.count||0),Number(a.profile.count||0));
        for(const key of ['sourceCounts','programOfferingCounts'])if(a.profile[key]||s.profile[key]){
          const merged={...a.profile[key],...s.profile[key]};for(const k of Object.keys(merged))merged[k]=Math.max(Number(a.profile[key]?.[k]||0),Number(s.profile[key]?.[k]||0));s.profile[key]=merged;
        }
      }
      const next={...a,profile:s.profile,draft:s.draft};
      if(s.profile){next.conflict=false;next.greenOwner=null;}
      commit(next);
      snapshots.set(s,{profile:encode(s.profile),draft:d});
    }
    const {profile,draft,...privateLedger}=s;
    localStorage.setItem(key,encode(privateLedger));
  }
  function assertRegister(){const a=identity();if(a.profile)throw Error('已有共用帳號，請直接使用或登入原有帳號');if(a.conflict)throw Error('偵測到不同的舊帳號，請先登入要保留的原有帳號');}
  function assertLogin(id){const a=identity();if(a.profile&&a.profile.id!==id)throw Error('此瀏覽器已有共用帳號，請使用原有帳號');if(a.conflict&&a.greenOwner&&id!==a.greenOwner&&hasPending('green'))throw Error('長青版尚有原帳號的福慧幣，請先登入該帳號完成供養');}
  function assertCanSwitch(){if(names.some(hasPending))throw Error('三套程式仍有待供養福慧幣，請全部完成供養後再改用新帳號');}
  const queues=new Map();
  function lock(name,fn){
    if(g.navigator?.locks?.request)return g.navigator.locks.request(name,{mode:'exclusive'},fn);
    const prior=queues.get(name)||Promise.resolve();
    const work=prior.catch(()=>{}).then(fn);queues.set(name,work);
    return work.finally(()=>{if(queues.get(name)===work)queues.delete(name);});
  }
  const ready=lock(KEY+':state',initialize).catch(e=>{startupError=e;});
  async function ensureReady(){await ready;if(startupError)throw startupError;}
  async function flushBackup(){await ensureReady();await pending;if(!backupStatus.local&&!backupStatus.indexedDB&&!backupStatus.opfs)throw Error('個人帳號尚未成功保存，請勿關閉程式');}
  async function repair(){await ensureReady();return lock(KEY+':state',async()=>{const before=current;const local=safeRead(KEY);if(validState(local)&&rev(local)>rev(before)){identity();}else if(!validState(local)){await initialize();}else{identity();}await scheduleBackup(current);});}
  const stateLock=async fn=>{await ensureReady();return lock(KEY+':state',async()=>{try{return await fn();}finally{await flushBackup();}});};
  const actionLock=async fn=>{await ensureReady();return lock(KEY+':cloud-action',async()=>{try{return await fn();}finally{await flushBackup();}});};
  function explicitReset(key,s){resetAllowed=true;try{return writeLedger(key,s);}finally{resetAllowed=false;}};
  g.addEventListener('pageshow',()=>{if(initialized)repair().catch(()=>{});});
  g.addEventListener('storage',e=>{if(initialized&&(e.key===KEY||e.key===null))repair().catch(()=>{});});
  g.document?.addEventListener('visibilitychange',()=>{if(initialized&&g.document.visibilityState==='visible')repair().catch(()=>{});});
  const WARNING='請務必保存個人帳號卡。若日後遺失帳號或密碼，且無法找回，只能重新申請，無法復原原有資料及累積供養紀錄。';
  function cardCanvas(p){
    if(!valid(p))throw Error('目前沒有可用的原始帳號及密碼');
    const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=1000;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('無法製作圖片');
    ctx.fillStyle='#fff9e8';ctx.fillRect(0,0,1200,1000);ctx.strokeStyle='#bd9653';ctx.lineWidth=8;ctx.strokeRect(25,25,1150,950);
    ctx.save();ctx.translate(600,120);for(let i=0;i<16;i++){ctx.rotate(Math.PI/8);ctx.beginPath();ctx.ellipse(0,-59,15,32,0,0,Math.PI*2);ctx.fillStyle='#efbf39';ctx.fill();}ctx.beginPath();ctx.arc(0,0,42,0,Math.PI*2);ctx.fillStyle='#81542e';ctx.fill();ctx.restore();
    ctx.textAlign='center';ctx.textBaseline='middle';
    function text(t,y,size,color='#59482c',width=1050,weight='bold'){
      t=String(t??'');ctx.fillStyle=color;do{ctx.font=`${weight} ${size}px system-ui, sans-serif`;if(ctx.measureText(t).width<=width)break;size-=2;}while(size>20);ctx.fillText(t,600,y,width);
    }
    text('個人帳號卡',225,70,'#78552b');text('歡喜背書・歡喜驗誦・長青背書',300,35,'#78552b');
    text('姓名暱稱',380,34);text(p.nickname||'歡喜學員',437,51);
    text('個人帳號',522,34);text(p.id,590,78);
    text('個人密碼',680,34);text(p.secret,750,p.secret.length>16?46:85);
    text('請妥善保存，勿與他人分享。',855,43,'#a34432');text('精進學習　福慧增長',925,36,'#78552b');
    return canvas;
  }
  function showCard(p){
    const canvas=cardCanvas(p), url=canvas.toDataURL('image/png');
    const bytes=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0));
    const filename='個人帳號卡.png';const blob=new Blob([bytes],{type:'image/png'});
    const dialog=document.createElement('dialog');dialog.setAttribute('aria-label','個人帳號卡');
    dialog.style.cssText='position:fixed;inset:0;margin:auto;width:min(94vw,1000px);max-width:94vw;max-height:94dvh;overflow:auto;box-sizing:border-box;padding:12px;background:#fff9e8;color:#59482c;border:2px solid #bd9653;border-radius:15px;text-align:center;z-index:2147483647;';
    const title=document.createElement('h2');title.textContent='請務必保存個人帳號卡';title.style.cssText='font:bold clamp(22px,4.8dvh,34px) system-ui;margin:4px 0 8px;';
    const img=document.createElement('img');img.src=url;img.alt='含個人帳號及密碼的帳號卡';img.style.cssText='display:block;max-width:100%;width:auto;height:auto;max-height:49dvh;object-fit:contain;margin:auto;user-select:auto;-webkit-touch-callout:default;';
    const warning=document.createElement('p');warning.textContent=WARNING+' 請勿將帳號卡傳給他人或群組。';warning.style.cssText='font:bold clamp(16px,4.1dvh,24px) system-ui;line-height:1.35;color:#9b382a;margin:8px auto;max-width:900px;';
    const status=document.createElement('p');status.setAttribute('role','status');status.style.cssText='font:clamp(14px,3.6dvh,20px) system-ui;margin:5px 0;';
    status.textContent='可儲存圖片；Apple 手機也可長按圖片選擇儲存。';
    const actions=document.createElement('div');actions.style.cssText='display:flex;flex-wrap:wrap;justify-content:center;gap:8px;';
    function button(t,color){const b=document.createElement('button');b.type='button';b.textContent=t;b.style.cssText=`background:${color};color:white;border:0;border-radius:10px;padding:10px 16px;min-height:44px;font:bold clamp(17px,4.3dvh,26px) system-ui;cursor:pointer;`;return b;}
    const save=button('儲存我的個人帳號卡','#397b50'), close=button('返回','#765e42');
    function download(){const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();status.textContent='已送出圖片儲存要求，請確認相簿或下載資料夾內有帳號卡。';}
    save.addEventListener('click',async()=>{try{const file=typeof File==='function'?new File([blob],filename,{type:'image/png'}):null;if(file&&navigator.share&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});status.textContent='請確認已儲存至相簿或檔案，勿分享給其他人。';}else download();}catch(e){if(e.name==='AbortError'){status.textContent='尚未儲存，您可以再次按下儲存或長按圖片。';}else download();}});
    const dispose=()=>{img.removeAttribute('src');dialog.remove();};close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',dispose,{once:true});
    actions.append(close);dialog.append(save,title,img,warning,actions,status);save.style.width="100%";(document.fullscreenElement||document.body).append(dialog);dialog.showModal();
  }
  g.CombinAccount={profile:()=>identity().profile,ready:ensureReady,flushBackup,backupStatus:()=>({...backupStatus}),explicitReset,ledger,writeLedger,stateLock,actionLock,assertRegister,assertLogin,assertCanSwitch,showCard,warning:WARNING,hasConflict:()=>!!identity().conflict};
})(window);
