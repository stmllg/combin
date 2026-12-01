(()=>{
'use strict';
const APPS_SCRIPT_URL='https://script.google.com/macros/s/AKfycbzKop9lC3br5VKWaIkT27kfv_bCpKtpZCxTFAJNLl4yeegqFhVA-RwCwN2h0WrfJ6qo/exec';
const OFFERING_STATE_KEY = 'combin_check_formal_offering_v41_clean';
const OFFERING_JOURNAL_PREFIX = 'combin_check_formal_earned_v41_clean:';
const OFFERING_SOURCE = 'assistant';
const OFFERING_SCOPE = {source:'assistant',classic:'',group:''};
function ofSessionKey(row){return JSON.stringify([row.source,row.classic||'']);}
let offeringBusy = false;
let offeringProfileMode = 'register';
let offeringDraft = null;
const ofEl = id => document.getElementById(id);
const ofFmt = n => Number(n || 0).toLocaleString('zh-TW');
function ofCompact(n) {
  n = Number(n || 0);
  if (n < 10000) return ofFmt(n);
  const divisor = n >= 100000000 ? 100000000 : 10000;
  return (Math.floor(n / divisor * 100) / 100).toLocaleString('zh-TW', {maximumFractionDigits:2}) + (divisor === 10000 ? '萬' : '億');
}
function ofDay() {
  const p = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-');
}
function ofRandom(bytes=16) { return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), x=>x.toString(16).padStart(2,'0')).join(''); }
// 6 位數字帳號尾碼與 6 位無混淆字元密碼，使用安全亂數及拒絕取樣。
function ofCredentialChars(alphabet,n){let value='';const limit=256-256%alphabet.length;while(value.length<n){for(const b of crypto.getRandomValues(new Uint8Array(16))){if(b<limit)value+=alphabet[b%alphabet.length];if(value.length===n)break;}}return value;}
function ofNewCredentials(){return {id:'BS'+ofCredentialChars('0123456789',6),secret:ofCredentialChars('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',6)};}
function ofValidCredentials(id,secret){return (/^BS[0-9]{6}$/.test(id)&&/^[A-HJ-NP-Z2-9]{6}$/.test(secret))||(/^BS[0-9A-F]{12}$/.test(id)&&/^[0-9a-f]{32}$/.test(secret));}
function ofRead() { return CombinAccount.ledger(OFFERING_STATE_KEY); }
function ofWrite(s) { CombinAccount.writeLedger(OFFERING_STATE_KEY,s); }
function ofTotal(rows) { return rows.reduce((a,r)=>a+Number(r.coins||0),0); }
function ofJournal(s=ofRead()) {
  const applied=new Set(s.applied||[]),keys=[];
  for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith(OFFERING_JOURNAL_PREFIX))keys.push(k);}
  const rows=[];for(const k of keys){const id=k.slice(OFFERING_JOURNAL_PREFIX.length);if(applied.has(id))continue;const raw=localStorage.getItem(k);if(raw===null)continue;const row=JSON.parse(raw);if(!row||!Number.isSafeInteger(row.coins)||row.coins<=0)throw new Error('journal');rows.push({id,row});}return rows;
}
// V02.01：共用帳號、獨立帳本；保留原有雲端分類與批次保護。
const SPLIT_KIND=OFFERING_SOURCE==='assistant'?'assistant':'learn';
function splitKind(row){return row.source==='assistant'?'assistant':'learn';}
function splitOwn(row){return row.source===OFFERING_SOURCE;}
function splitMixed(b){return new Set(b.rows.map(splitKind)).size>1;}
function splitBatchOwn(b){return b.rows.length>0&&b.rows.every(splitOwn);}
function ofPendingAll(s=ofRead()){return ofTotal(s.pending)+s.frozen.reduce((a,b)=>a+ofTotal(b.rows),0)+ofTotal(ofJournal(s).map(x=>x.row));}
function ofPending(s=ofRead()){return ofTotal(s.pending.filter(splitOwn))+s.frozen.reduce((a,b)=>a+ofTotal(b.rows.filter(splitOwn)),0)+ofTotal(ofJournal(s).map(x=>x.row).filter(splitOwn));}
function splitFreeze(s){const rows=s.pending.filter(splitOwn);if(rows.length){s.frozen.push({id:ofRandom(16),rows});s.pending=s.pending.filter(r=>!splitOwn(r));ofWrite(s);}return s.frozen.filter(splitBatchOwn);}
function splitPrepare(send){return ofDiag291.run("供養前帳號準備",()=>splitPrepare291Original(send));}
async function splitPrepare291Original(send){
  // 登入查詢不入帳。舊後端不支援時停止供養，保留所有本機幣。
  return await ofStateLock(async()=>{let s=ofRead();if(!s.profile)return null;
    const mixed=s.frozen.filter(splitMixed),p=s.profile;
    // V3.0: normal offers authenticate and read the authoritative ledger in the offer request itself.
    // Legacy/incomplete profiles and mixed frozen receipts still require the original reconciliation.
    const counts=p.programOfferingCounts;
    // V3.0.1: a locally blocked positive balance may reflect an outdated demo role or count.
    const pending=ofPending(s);
    const needsRoleCheck=p.demo!==true&&pending>0&&pending<ofTarget(s)&&!s.frozen.some(splitBatchOwn);
    if(!needsRoleCheck&&typeof p.demo==='boolean'&&!mixed.length&&ofValidCredentials(p.id,p.secret)&&p.splitOffering===true&&p.offeringUIVersion===20&&p.sourceCounts&&counts&&['learn','check','green'].every(k=>Number.isSafeInteger(counts[k])&&counts[k]>=0))return s;
    const d=await send({action:'login',id:p.id,secret:p.secret,receiptIds:mixed.map(b=>b.id)});
    if(!d.success||!d.profile||d.profile.splitOffering!==true||d.profile.offeringUIVersion!==20||!d.profile.sourceCounts||!Array.isArray(d.accepted))throw Error('請先更新共用供養雲端程式，或重新確認帳號；福慧幣仍保留。');
    s=ofRead();if(s.profile?.id!==p.id)throw Error('帳號已變更');
    const checked=new Set(mixed.map(b=>b.id)),accepted=new Set(d.accepted),next=[];
    for(const batch of s.frozen){if(!checked.has(batch.id)){next.push(batch);continue;}
      if(accepted.has(batch.id)){for(const row of batch.rows){const k=ofSessionKey(row);s.session[k]=Math.max(0,Number(s.session[k]||0)-row.coins);}continue;}
      next.push(batch); // 未確認舊混合批次不換 ID，避免舊請求延遲後重複入帳。
    }
    s.frozen=next;s.profile={...d.profile,secret:p.secret};ofWrite(s);return s;
  });
}
function ofStateLock(fn){return CombinAccount.stateLock(fn);}
function ofMergeJournal(s){
  const rows=ofJournal(s);
  for(const {id,row} of rows){ofUpdateEntry(s,row);const key=ofSessionKey(row);s.session[key]=(s.session[key]||0)+row.coins;s.applied.push(id);}
  if(rows.length)ofWrite(s); // 先永久保存合併結果及已合併 ID，才移除逐次入帳紀錄。
  if(s.applied.length){for(const id of s.applied)localStorage.removeItem(OFFERING_JOURNAL_PREFIX+id);s.applied=[];ofWrite(s);}
  return s;
}
function ofThreshold(count) { return count < 5 ? 1 : count < 8 ? 100 : count < 10 ? 200 : 300; }
function ofTarget(s){return s.profile?.programOfferingCounts ? ofThreshold(ofCount(s)) : (ofCount(s)<3?1:ofCount(s)===3?100:ofCount(s)===4?200:300);}
function ofCount(s) { const key=OFFERING_SOURCE==='assistant'?'check':OFFERING_SOURCE==='green'?'green':'learn';return Math.max(0,Number(s.profile?.programOfferingCounts?.[key]??s.profile?.sourceCounts?.[SPLIT_KIND]??0)); }
function ofUpdateEntry(s,row) {
  const same=s.pending.find(r=>['date','classic','group','start','source'].every(k=>r[k]===row[k]));
  if(same) same.coins+=row.coins; else s.pending.push(row);
}

// Omitting scope selects the existing server's global personal/ranking view.
// Ledger rows still identify the assistant source, with no classic/group/start.
let unsaved=[],busy=false;
const el=id=>document.getElementById('co-'+id), set=(id,v)=>{el(id).textContent=String(v)};
function flush(){for(const item of unsaved.slice()){localStorage.setItem(OFFERING_JOURNAL_PREFIX+item.id,JSON.stringify(item.row));unsaved.shift();}}
function credit(){const item={id:ofRandom(),row:{date:ofDay(),source:'assistant',classic:'',group:'',start:'',coins:1}};unsaved.push(item);try{flush();}catch(e){console.warn('福慧幣暫未保存',e);const node=document.getElementById('setupStatus');if(node)node.textContent='福慧幣儲存異常，請勿關閉頁面；圓滿供養時將重試。';}}
function pendingAssistant(s){return Number(s.session[ofSessionKey(OFFERING_SCOPE)]||0)+ofJournal(s).filter(x=>x.row.source==='assistant').reduce((n,x)=>n+x.row.coins,0);}

// V02.8.9.2 diagnostic only: no credentials, payloads or response bodies recorded.
const ofDiag291=(()=>{
 let active=null; const history=[]; let owner=null;
 function permitted(){try{const p=ofRead().profile;if(p?.demo!==true||!p.id){history.length=0;owner=null;active=null;return false;}if(owner!==p.id){history.length=0;active=null;owner=p.id;}return true;}catch(_){history.length=0;owner=null;active=null;return false;}}
 const clock=()=>performance.now();
 const stamp=(r,label,t,extra={})=>{if(!r)return;try{r.events.push({stage:label,at_ms:Math.round(clock()-r.start),...(t===undefined?{}:{duration_ms:Math.round(clock()-t)}),...extra});}catch(_){} };
 function begin(){if(!permitted())return null;const r={started_at:new Date().toISOString(),start:clock(),events:[]};history.push(r);if(history.length>10)history.shift();active=r;stamp(r,'確認供養按鍵');return r;}
 function finish(r){if(r)stamp(r,'主流程結束',r.start);if(active===r)active=null;install();}
 function run(label,fn){const r=active,t=clock();if(!r)return fn();stamp(r,label+' 開始');let p;try{p=fn();}catch(e){stamp(r,label+' 異常',t);throw e;}return Promise.resolve(p).then(v=>{stamp(r,label+' 結束',t);return v;},e=>{stamp(r,label+' 異常',t);throw e;});}
 function request(payload,fn){const r=active,t=clock();const a=['login','offer','rank'].includes(payload.action)?payload.action:'other';if(!r||!permitted())return fn(null);const label='網路 '+a;stamp(r,label+' 開始');const ctx={mark:(s,extra)=>stamp(r,label+' '+s,t,extra)};return fn(ctx).then(v=>{ctx.mark('完成',{success:v?.success===true,has_ranking:!!v?.ranking});const d=v?.cloud_diagnostic;if(d&&typeof d.version==='string'&&Number.isFinite(d.total_ms)&&d.total_ms>=0&&Array.isArray(d.events)&&d.events.every(e=>e&&typeof e.stage==='string'&&Number.isFinite(e.at_ms)&&Number.isFinite(e.duration_ms))){ctx.mark('雲端分段計時',{cloud_version:d.version,cloud_total_ms:d.total_ms,cloud_events:d.events.map(e=>({stage:String(e.stage),at_ms:Number(e.at_ms),duration_ms:Number(e.duration_ms)})),client_minus_cloud_ms:Math.round(clock()-t)-Number(d.total_ms)});}else{ctx.mark('雲端計時未回傳');}return v;},e=>{ctx.mark('異常',{aborted:e?.name==='AbortError'});throw e;});}
 function display(kind,fn){const r=active,t=clock();stamp(r,'結果畫面開始',undefined,{kind});try{return fn();}finally{stamp(r,'結果 DOM 完成',t);if(r)requestAnimationFrame(()=>requestAnimationFrame(()=>stamp(r,'結果畫面繪製機會',t)));install();}}
 function report(){return JSON.stringify({version:'V3.1.2',program:'check',unit:'ms',sessions:history.map(({start,...r})=>r)},null,2);}
 function show(){if(!permitted())return;const d=document.createElement('dialog');d.style.cssText='width:min(90vw,720px);max-height:85vh;padding:16px;background:white;color:#173c28;border:2px solid #397b48;border-radius:12px;z-index:2147483647';const title=document.createElement('h2');title.textContent='供養耗時檢測報告';const ta=document.createElement('textarea');ta.readOnly=true;ta.value=report();ta.style.cssText='display:block;width:100%;height:40vh;font-size:16px;box-sizing:border-box';const info=document.createElement('p');info.textContent='可下載 TXT 或複製內容交給檢查人員。';const btn=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='font-size:20px;padding:10px;margin:4px';b.onclick=fn;return b;};d.append(title,info,ta,btn('下載檢測 TXT',()=>{const u=URL.createObjectURL(new Blob([report()],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='COMBIN_供養檢測_check_'+Date.now()+'.txt';d.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);}),btn('複製報告',async()=>{try{await navigator.clipboard.writeText(report());info.textContent='已複製';}catch(_){ta.focus();ta.select();info.textContent='請長按選取文字後複製';}}),btn('關閉',()=>d.close()));d.addEventListener('close',()=>d.remove());(document.fullscreenElement||document.body).append(d);d.showModal();}
 async function shareReport(){
  if(!permitted()||!history.length)return;
  try{
   const file=new File([report()], 'COMBIN_供養檢測_check_'+Date.now()+'.txt',{type:'text/plain'});
   if(typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[file]})){
    await navigator.share({files:[file],title:'COMBIN 供養耗時檢測'});return;
   }
  }catch(e){if(e?.name==='AbortError')return;}
  show();
 }
 function install(){try{if(!permitted()||!history.length){document.querySelectorAll('[data-ofdiag291]').forEach(b=>b.remove());return;}const target=document.getElementById('co-home');if(!target||!target.parentElement)return;const host=target.closest('dialog,#leaderboard-modal-overlay');if(!host)return;let b=host.querySelector('[data-ofdiag291]');if(!b){b=document.createElement('button');b.type='button';b.dataset.ofdiag291='1';b.textContent='分享檢測報告至 LINE';b.style.cssText='background:#06C755;color:#FFFFFF;border:1px solid #06C755;border-radius:8px;padding:6px 10px;font-size:clamp(14px,3vh,20px);font-weight:bold';b.onclick=shareReport;}if(b.parentElement!==target.parentElement)target.parentElement.append(b);}catch(_){} }
 return {begin,finish,run,request,display,install};
})();

function request(payload){return ofDiag291.request(payload,ctx=>request291Original(payload,ctx));}
async function request291Original(payload,diagCtx){const c=new AbortController(),t=setTimeout(()=>c.abort(),22000);try{const r=await fetch(APPS_SCRIPT_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(diagCtx?{...payload,diagnostic292:true}:payload),credentials:'omit',redirect:'follow',signal:c.signal,cache:'no-store'});diagCtx?.mark('收到 HTTP 回應',{http_status:r.status});if(!r.ok)throw Error('network');const d=await r.json();diagCtx?.mark('JSON 讀取完成');if(d.api!=='formal-offering-v1')throw Error('protocol');return d;}finally{clearTimeout(t);}}
function lock(fn){return ofDiag291.run("本機資料鎖與處理（可能含連線）",()=>lock291Original(fn));}
function lock291Original(fn){return ofStateLock(fn);}
function setBusy(v){busy=v;for(const b of el('dialog').querySelectorAll('button'))b.disabled=v;el('confirm').textContent=v?'處理中…':'確認供養';}
function panel(name){for(const id of ['entry','account','result'])el(id).hidden=id!==name;el('header').hidden=name==='result';el('footer').hidden=name!=='result';}
function message(t){set('message',t);}
function refresh(){const s=ofRead();set('identity',s.profile?s.profile.nickname+'　'+s.profile.className+(s.profile.demo===true?'・推廣示範':''):'尚未建立或登入精進帳號');set('pending',ofFmt(ofPending(s))+' 枚');el('identity').disabled=!s.profile;el('identity').title=s.profile?'點選查看個人帳號資訊':'';el('account-open').hidden=!!s.profile;}
async function open(){if(busy)return;try{await CombinAccount.ready();flush();refresh();panel('entry');message('');}catch(e){panel('entry');el('account-open').hidden=true;el('identity').disabled=true;el('confirm').disabled=true;message(e.message||'手機儲存異常，請勿清除網站資料或關閉頁面。');}if(!el('dialog').open)el('dialog').showModal();}
let mode='login';
function account(m){const s=ofRead();if(m==='register'&&(s.profile||CombinAccount.hasConflict()))m=s.profile?'edit':'login';mode=m;el('back').textContent='返回';panel('account');message(CombinAccount.hasConflict()?'偵測到不同的舊帳號，請登入要保留的原有帳號。':'');el('login-fields').hidden=m!=='login';el('register-fields').hidden=m==='login';el('register').hidden=!!s.profile||CombinAccount.hasConflict();el('edit').hidden=!s.profile;el('recovery').hidden=true;el('save').hidden=false;el('nickname').value=s.profile?.nickname||s.draft?.nickname||'';el('class').value=s.profile?.className||s.draft?.className||'';el('consent').checked=s.profile?.consent??s.draft?.consent??true;el('id').value=s.profile?.id||'';el('secret').value='';set('account-title',m==='login'?'登入原有精進帳號':m==='edit'?'個人帳號設定':'建立共用精進帳號');if(m==='edit'){el('recovery').hidden=false;set('recovery-id','ID：'+s.profile.id);set('recovery-secret','••••••');} }
function save(){if(busy)return;return CombinAccount.actionLock(saveLocked).catch(e=>message(e.message||'帳號處理失敗'));}
async function saveLocked(){if(busy)return;setBusy(true);message('正在確認帳號…');try{let cred,req;await lock(()=>{const s=ofRead();if(mode==='login'){const id=el('id').value.trim().toUpperCase(),raw=el('secret').value.trim().replace(/\s+/g,'');cred={id,secret:id.length===8?raw.toUpperCase():raw.toLowerCase()};if(!ofValidCredentials(cred.id,cred.secret))throw Error('請輸入正確 ID 及密碼');CombinAccount.assertLogin(id);req={action:'login',...cred};}else{const nickname=el('nickname').value.trim(),className=el('class').value.trim(),consent=el('consent').checked;if(!nickname||!className||nickname.length>24||className.length>40)throw Error('請填寫精進暱稱及學習班級（可用代稱）');if(mode==='edit'){if(!s.profile)throw Error('請先登入');cred={id:s.profile.id,secret:s.profile.secret};}else{CombinAccount.assertRegister();cred=s.draft&&ofValidCredentials(s.draft.id,s.draft.secret)?{id:s.draft.id,secret:s.draft.secret}:ofNewCredentials();s.draft={...cred,nickname,className,consent};ofWrite(s);}req={action:mode==='edit'?'update':'register',...cred,nickname,className,consent};}});await CombinAccount.flushBackup();const d=await request(req);if(!d.success||!d.profile){if(d.code==='collision'&&mode==='register')await lock(()=>{const s=ofRead();if(s.draft?.id===cred.id){s.draft=null;ofWrite(s);}});throw Error(d.code==='auth'?'帳號或密碼不正確':d.code==='collision'?'ID 建立衝突，請再試一次':'帳號暫時無法確認，請稍後再試');}await lock(()=>{const s=ofRead();if(s.profile&&s.profile.id!==cred.id)throw Error('帳號已變更');s.profile={...d.profile,secret:cred.secret,count:Math.max(Number(s.profile?.count||0),Number(d.profile.count||0))};s.draft=null;ofWrite(s);});await CombinAccount.flushBackup();if(mode==='register'){el('back').textContent=window.CombinOfferingUI?.pending()?'已儲存，開始下載':'返回';el('recovery').hidden=false;set('recovery-id','ID：'+cred.id);set('recovery-secret',cred.secret);el('save').hidden=true;message(CombinAccount.warning);try{CombinAccount.showCard(ofRead().profile);}catch(e){message(CombinAccount.warning+' 可按儲存帳號卡重試。');}}else{refresh();panel('entry');message('帳號已確認');if(window.CombinOfferingUI?.pending()){el('dialog').close();await CombinOfferingUI.complete();}}}catch(e){message(e.message||'帳號連線或保存未完成');}finally{setBusy(false);}}
    function triggerOfferingCoinRain(targetCanvas) {
      const canvas = targetCanvas || document.getElementById('flowerCanvas');
      if (!canvas) return;
      const generation = (canvas._rainGeneration || 0) + 1;
      canvas._rainGeneration = generation;
      canvas.style.display = 'block';
      const ctx = canvas.getContext('2d');
      if (!ctx) { canvas.style.display = 'none'; return; }
      canvas.width = canvas.clientWidth || window.innerWidth;
      canvas.height = canvas.clientHeight || window.innerHeight;

      const coins = [];
      const labels = ['福', '慧'];
      
      for (let i = 0; i < 55; i++) {
        coins.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height - canvas.height,
          radius: Math.random() * 12 + 14,
          speedY: Math.random() * 1.5 + 0.8,
          speedX: (Math.random() - 0.5) * 0.8,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.04,
          label: labels[i % labels.length],
          opacity: 1
        });
      }

      let startTime = performance.now();
      const duration = 5500;

      function animateCoinRain(now) {
        if (canvas._rainGeneration !== generation) return;
        if (!canvas.isConnected || !canvas.getClientRects().length || canvas.closest('dialog:not([open])')) {
          ctx.clearRect(0, 0, canvas.width, canvas.height); canvas.style.display = 'none'; return;
        }
        let elapsed = now - startTime;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        coins.forEach(c => {
          c.y += c.speedY;
          c.x += c.speedX + Math.sin(c.y / 50) * 0.5;
          c.rotation += c.rotationSpeed;

          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rotation);
          ctx.globalAlpha = c.opacity;

          const grad = ctx.createRadialGradient(-2, -2, 2, 0, 0, c.radius);
          grad.addColorStop(0, '#FFF08A');
          grad.addColorStop(0.5, '#E7A500');
          grad.addColorStop(1, '#985800');

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, c.radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#FEF3C7';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, c.radius * 0.82, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = `bold ${Math.floor(c.radius * 0.9)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(c.label, 0, 1);

          ctx.restore();

          if (c.y > canvas.height + 40) {
            c.y = -40;
            c.x = Math.random() * canvas.width;
          }
        });

        if (elapsed < duration) {
          requestAnimationFrame(animateCoinRain);
        } else {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          canvas.style.display = 'none';
        }
      }

      requestAnimationFrame(animateCoinRain);
    }
function playCheckOfferingRain(){
  const dialog=el('dialog');let canvas=el('rain');
  if(!canvas){canvas=document.createElement('canvas');canvas.id='co-rain';canvas.setAttribute('aria-hidden','true');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:none;pointer-events:none;z-index:100;opacity:1;';dialog.append(canvas);}
  triggerOfferingCoinRain(canvas);
}
function renderOfferingAchievements(node,total){
  const ok=Number.isSafeInteger(total)&&total>=0;
  const counts=ok?[Math.floor(total/1000)%10,Math.floor(total/10000)%10,Math.floor(total/100000)%10,Math.floor(total/1000000)]:[0,0,0,0];
  const names=['燭光','紅心','金心','金剛心'], colors=['#e8a32a','#d92d43','#d4a024','#70acd5'];
  if(node._achievementObserver)node._achievementObserver.disconnect();
  node.replaceChildren();
  function icon(type,gray){const d=document.createElement('span');d.className='ach-icon'+(gray?' ach-gray':'');d.setAttribute('aria-hidden','true');
    const heart='<path d="M24 45 C12 36 2 25 2 15 C2 2 17 0 24 12 C31 0 46 2 46 15 C46 25 36 36 24 45Z" fill="'+colors[type]+'"/>';
    const facet='<path d="M2 15 L13 7 L24 12 L35 7 L46 15 L35 27 L24 45 L13 27 Z M13 7 V27 H35 V7 M24 12 L13 27 M24 12 L35 27 M2 15 L24 45 L46 15" stroke="#fff" fill="none" stroke-width="1.5"/>';
    d.innerHTML='<svg viewBox="0 0 48 48">'+(type===0?'<rect x="15" y="23" width="18" height="23" rx="3" fill="#e7cb89"/><path d="M24 1 C39 17 32 23 24 23 C14 23 10 16 24 1Z" fill="#e9a32c"/><path d="M24 11 Q33 23 24 21 Q17 22 24 11" fill="#fff1b7"/>':heart+(type===3?facet:'<path d="M8 15 Q9 7 17 9" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>'))+'</svg>';return d;}
  const rows=counts.map((n,i)=>{const row=document.createElement('div');row.className='ach-row';row.setAttribute('aria-label',names[i]+' '+n);row.title=names[i]+'：'+n.toLocaleString('zh-TW')+' 個';node.append(row);return row;});
  function draw(){rows.forEach((row,i)=>{const n=counts[i];row.replaceChildren();if(!n){row.append(icon(i,true));return;}
    function add(k,m){row.replaceChildren();for(let z=0;z<k;z++)row.append(icon(i,false));if(m>1){const t=document.createElement('b');t.className='ach-mult';t.textContent='×'+m.toLocaleString('zh-TW');row.append(t);}}
    if(i===3){add(1,n);return;}add(n,1);
    // Only compress if actual icon widths and gaps exceed available row width.
    const fits=()=>{const a=[...row.children],gap=parseFloat(getComputedStyle(row).columnGap)||0;return a.reduce((t,e)=>t+e.getBoundingClientRect().width,0)+gap*Math.max(0,a.length-1)<=row.clientWidth+0.5;};
    if(row.clientWidth>0&&!fits())for(let k=n-1;k>=1;k--){add(k,n-k+1);if(fits()||k===1)break;}
  });}
  draw();if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(draw);ro.observe(node);node._achievementObserver=ro;}else requestAnimationFrame(draw);
}
function ranks(id,list){const node=el(id);node.replaceChildren();for(let i=0;i<5;i++){const r=list?.[i],div=document.createElement('div');div.className='co-rank';const name=document.createElement('span'),num=document.createElement('b');name.textContent=`${i+1}. ${r?.nickname||'—'}`;name.title=r?[r.nickname,r.className].filter(Boolean).join('・'):'';num.textContent=r?ofFmt(r.coins):'—';div.append(name,num);node.append(div);}}
let of289ResultSerial=0;
function result(kind,...args){return ofDiag291.display(kind,()=>result291Original(kind,...args));}
function result291Original(kind,d={}){++of289ResultSerial;panel('result');const ok=kind==='ok';CombinOfferingUI.result(ok);el('success').hidden=!ok;el('simple').hidden=ok;el('result-title').hidden=ok;el('cancel').hidden=ok;el('home').hidden=!ok;
  set('result-title',kind==='below'||kind==='empty'?'歡喜精進・福慧累積':'供養尚未確認');
  if(ok){set('uploaded-session',Number.isSafeInteger(d.creditedCoins)?ofFmt(d.creditedCoins)+'枚':'—');set('today',Number.isSafeInteger(d.personal?.assistantToday)?ofFmt(d.personal.assistantToday)+' 枚':'—');set('total',Number.isSafeInteger(d.personal?.total)?ofFmt(d.personal.total)+' 枚':'—');renderOfferingAchievements(el('hearts'),d.personal?.total);const rank=d.ranking?.scope==='global'?d.ranking:null;ranks('today-rank',rank?.todayTop3);ranks('total-rank',rank?.globalTotalTop3||rank?.totalTop3);set('rank-time',rank?.updated?(rank.snapshotReused?'共用榜單（30秒內更新）':''):'排行榜暫時無法取得');el('rank-time').title=rank?.updated?'榜單更新：'+new Date(rank.updated).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}):'';message(d.demoView?'推廣示範・查看':d.previouslyAccepted?'已確認先前批次；上方為本次新增入帳':rank?.snapshotReused?'共用排行榜（30秒內更新）':'');}
  else{const s=ofRead(),n=ofPending(s),target=ofTarget(s);set('simple',`目前已累積 ${ofFmt(n)} 枚福慧幣\n\n`+(kind==='below'?`為減少網路使用量，\n請累積滿${target}枚再上傳。\n請繼續返回精進。`:kind==='empty'?'目前尚無待供養福慧幣。\n請繼續返回精進。':'福慧幣紀錄保留，請勿清除網站資料。\n下次可安全重試。'));message('');}}
function confirmOffer(){if(busy)return;const diagRun=ofDiag291.begin();return ofDiag291.run("供養主流程（含操作鎖）",()=>CombinAccount.actionLock(()=>ofDiag291.run("取得操作鎖後",confirmOfferLocked))).finally(()=>ofDiag291.finish(diagRun)).catch(e=>message(e.message||'供養處理失敗'));}
async function confirmOfferLocked(){if(busy)return;setBusy(true);message('');try{flush();if(ofPending()<=0&&ofRead().profile?.demo!==true){message('目前尚無待供養福慧幣，請繼續精進。');return;}await splitPrepare(request);const a=await lock(()=>{let s=ofRead();if(!s.profile)return{kind:'profile'};s=ofMergeJournal(s);if(s.frozen.some(splitMixed))throw Error("舊混合供養批次尚待管理者查核，請勿清除網站資料。");const n=ofTotal(s.pending.filter(splitOwn))+s.frozen.filter(splitBatchOwn).reduce((a,b)=>a+ofTotal(b.rows),0),session=Number(s.session[ofSessionKey(OFFERING_SCOPE)]||0);if(!n&&s.profile.demo!==true)return{kind:'empty'};if(n<ofTarget(s)&&!s.profile.demo&&!s.frozen.some(splitBatchOwn))return{kind:'below'};const batches=splitFreeze(s);return{kind:'upload',profile:s.profile,batches,ids:batches.map(b=>b.id),session};});if(a.kind==='profile'){account('login');return;}if(a.kind==='empty'){message('目前尚無待供養福慧幣，請繼續精進。');return;}if(a.kind!=='upload'){result(a.kind);return;}const d=await request({action:'offer',id:a.profile.id,secret:a.profile.secret,batches:a.batches,offerSource:SPLIT_KIND});if(!d.success||!d.profile||!Array.isArray(d.accepted)){if(d.code==='auth'){message('帳號需要重新確認，福慧幣仍保留');return;}throw Error('unconfirmed');}const accepted=new Set(d.accepted.filter(x=>a.ids.includes(x)));await lock(()=>{const s=ofRead();if(s.profile?.id!==a.profile.id)throw Error('account_changed');for(const b of s.frozen.filter(b=>accepted.has(b.id)))for(const r of b.rows){const k=ofSessionKey(r);s.session[k]=Math.max(0,Number(s.session[k]||0)-r.coins);}s.frozen=s.frozen.filter(b=>!accepted.has(b.id));s.profile={...d.profile,secret:a.profile.secret,count:Math.max(Number(s.profile.count||0),Number(d.profile.count||0))};ofWrite(s);});if(d.status==='below'){if(!a.ids.length){refresh();message('目前尚無待供養福慧幣，請繼續精進。');return;}result('below');return;}if(d.status!=='ok'||accepted.size!==a.ids.length)throw Error('unconfirmed');result('ok',d,a.session);try{playCheckOfferingRain();}catch(e){console.warn('福慧幣動畫未完成',e);}if(!Array.isArray(d.ranking?.globalTotalTop3)&&d.profile.programOfferingCounts){const serial=of289ResultSerial;void(async()=>{try{const r=await request({action:'rank',id:a.profile.id,secret:a.profile.secret});if(serial!==of289ResultSerial||!el('dialog').open||el('result').hidden||ofRead().profile?.id!==a.profile.id||!r.success||!r.ranking)return;const rank=r.ranking.scope==='global'?r.ranking:null;ranks('today-rank',rank?.todayTop3);ranks('total-rank',rank?.globalTotalTop3||rank?.totalTop3);set('rank-time',rank?.updated?(rank.snapshotReused?'共用榜單（30秒內更新）':''):'排行榜暫時無法取得');el('rank-time').title=rank?.updated?'榜單更新：'+new Date(rank.updated).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}):'';}catch(e){console.warn('排行榜補查未完成',e);}})();}}catch(e){try{result('failure');message(e.message||'供養尚未確認');}catch{message('儲存異常，請勿清除網站資料。');}}finally{setBusy(false);}}
el('identity').onclick=()=>{if(!busy&&ofRead().profile)account('edit');};el('account-open').onclick=()=>account(ofRead().profile?'edit':'login');el('login').onclick=()=>account('login');el('register').onclick=()=>account('register');el('edit').onclick=()=>account('edit');el('save').onclick=save;el('back').onclick=()=>{if(busy)return;if(window.CombinOfferingUI?.pending()){el('dialog').close();void CombinOfferingUI.back();return;}refresh();panel('entry');message('');};el('reveal').onclick=()=>{const s=ofRead();if(s.profile)set('recovery-secret',el('recovery-secret').textContent===s.profile.secret?'••••••':s.profile.secret);};el('account-card').onclick=()=>{if(busy)return;try{CombinAccount.showCard(ofRead().profile);}catch(e){message(e.message||'無法製作帳號卡');}};el('confirm').onclick=confirmOffer;el('return-entry').onclick=()=>{if(!busy)el('dialog').close();};el('cancel').onclick=()=>{if(!busy)el('dialog').close();};el('home').onclick=()=>{if(!busy)location.href='../index.html';};el('dialog').addEventListener('cancel',e=>{if(busy||window.CombinOfferingUI?.pending())e.preventDefault();});window.CheckOffering={credit,open,flushPending:flush,onboard(m){account(m);if(!el('dialog').open)el('dialog').showModal();}};
})();
