/* COMBIN V02.01: only identity is shared; each application owns its ledger. */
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
  const valid = p => !!p && typeof p.id==='string' && typeof p.secret==='string' && ((/^BS[0-9]{6}$/.test(p.id)&&/^[A-HJ-NP-Z2-9]{6}$/.test(p.secret))||(/^BS[0-9A-F]{12}$/.test(p.id)&&/^[0-9a-f]{32}$/.test(p.secret)));
  function hasPending(n) {
    const s=read(ledgerKey(n));
    if(s && ((s.pending||[]).length || (s.frozen||[]).length)) return true;
    const applied=new Set(s?.applied||[]), prefix=journalKey(n);
    for(let i=0;i<localStorage.length;i++) {const k=localStorage.key(i); if(k?.startsWith(prefix)&&!applied.has(k.slice(prefix.length)))return true;}
    return false;
  }
  function identity() {
    const stored=read(KEY);
    if(stored!==null) {
      if(typeof stored!=='object'||!('profile' in stored)||!('draft' in stored)|| (stored.profile&&!valid(stored.profile)))throw Error('共用帳號資料異常，請勿清除網站資料');
      return stored;
    }
    // Read old identity only, never migrate the old joyful ledger or its earning journal.
    const green=read(ledgerKey('green'))?.profile, joyful=read(legacyKey)?.profile;
    const a=valid(green)?green:null,b=valid(joyful)?joyful:null;
    const conflict=!!(a&&b&&(a.id!==b.id||a.secret!==b.secret));
    let profile=conflict?null:(a||b||null);
    if(profile&&a&&b){profile={...profile,count:Math.max(Number(a.count||0),Number(b.count||0)),sourceCounts:{...b.sourceCounts,...a.sourceCounts}};for(const k of Object.keys(profile.sourceCounts))profile.sourceCounts[k]=Math.max(Number(a.sourceCounts?.[k]||0),Number(b.sourceCounts?.[k]||0));}
    const initial={profile,draft:null,conflict,greenOwner:conflict?a.id:null};
    localStorage.setItem(KEY,encode(initial));
    return initial;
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
      if(s.profile&&a.profile&&s.profile.id!==a.profile.id)throw Error('不可直接更換共用帳號');
      if(s.profile&&a.conflict&&a.greenOwner&&s.profile.id!==a.greenOwner&&hasPending('green'))throw Error('長青版尚有原帳號的福慧幣，請先登入該帳號完成供養');
      if(!s.profile&&a.profile)assertCanSwitch();
      const next={...a,profile:s.profile,draft:s.draft};
      if(s.profile){next.conflict=false;next.greenOwner=null;}
      localStorage.setItem(KEY,encode(next));
      snapshots.set(s,{profile:p,draft:d});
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
  const stateLock=fn=>lock(KEY+':state',fn);
  const actionLock=fn=>lock(KEY+':cloud-action',fn);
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
    actions.append(save,close);dialog.append(title,img,warning,actions,status);(document.fullscreenElement||document.body).append(dialog);dialog.showModal();
  }
  g.CombinAccount={ledger,writeLedger,stateLock,actionLock,assertRegister,assertLogin,assertCanSwitch,showCard,warning:WARNING,hasConflict:()=>!!identity().conflict};
})(window);
