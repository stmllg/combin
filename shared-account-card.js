/* COMBIN V3.1.7.6: existing account card recovery; no new account creation. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const SRC='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
let loading,active=false;
function library(){if(window.Tesseract?.createWorker)return Promise.resolve(window.Tesseract);if(!loading)loading=new Promise((ok,no)=>{const s=document.createElement('script');s.src=SRC;s.crossOrigin='anonymous';const t=setTimeout(()=>{s.remove();no(Error('下載辨識工具逾時'));},30000);s.onload=()=>{clearTimeout(t);window.Tesseract?.createWorker?ok(window.Tesseract):no(Error('辨識工具未載入'));};s.onerror=()=>{clearTimeout(t);s.remove();no(Error('無法下載辨識工具'));};document.head.append(s);}).catch(e=>{loading=null;throw e;});return loading;}
function deadline(p,ms){let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(Error('辨識逾時，請重試或手動登入')),ms);})]).finally(()=>clearTimeout(t));}
function crop(img,y0,y1){const c=document.createElement('canvas');const w=img.naturalWidth,h=img.naturalHeight;const sw=w*.84,sh=h*(y1-y0);c.width=1000;c.height=Math.round(1000*sh/sw);const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,w*.08,h*y0,sw,sh,0,0,c.width,c.height);const d=x.getImageData(0,0,c.width,c.height);for(let i=0;i<d.data.length;i+=4){const v=.299*d.data[i]+.587*d.data[i+1]+.114*d.data[i+2];d.data[i]=d.data[i+1]=d.data[i+2]=v<155?0:255;d.data[i+3]=255;}x.putImageData(d,0,0);return c;}
function normalize(s){return String(s||'').normalize('NFKC').toUpperCase().replace(/\s+/g,'');}
function parse(id,secret){id=normalize(id);secret=normalize(secret);if(/^BS[0-9]{6}$/.test(id)&&/^[A-HJ-NP-Z2-9]{6}$/.test(secret))return {id,secret};if(/^BS[0-9A-F]{12}$/.test(id)&&/^[0-9A-F]{32}$/.test(secret))return {id,secret:secret.toLowerCase()};return null;}
async function recognize(file,status){let worker,img,url,aborted=false;try{if(!file||file.size>25*1024*1024)throw Error('請選擇小於25MB的原始帳號卡圖片');url=URL.createObjectURL(file);img=new Image();img.src=url;await deadline(img.decode(),15000);const ratio=img.naturalWidth/img.naturalHeight,backup=Math.abs(ratio-.6)<.045;if(img.naturalWidth<300||img.naturalHeight<250||(!backup&&Math.abs(ratio-1.2)>.12))throw Error('請選擇完整的原始帳號卡，不要裁切');status('正在準備圖片辨識工具…');const lib=await library();const creation=lib.createWorker('eng',1,{workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js',logger:m=>{if(m.status==='recognizing text')status('正在辨識帳號卡…');}}).then(w=>{if(aborted){w.terminate();throw Error('已取消');}worker=w;return w;});await deadline(creation,90000);await deadline(worker.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'}),15000);const a=backup?crop(img,.326,.402):crop(img,.547,.626),b=backup?crop(img,.461,.537):crop(img,.704,.790);const r1=await deadline(worker.recognize(a),30000);const r2=await deadline(worker.recognize(b),30000);const cred=parse(r1.data.text,r2.data.text);a.width=b.width=0;if(!cred)throw Error('帳號卡文字未能完整辨識，請選擇清楚的原始卡片或手動登入');return cred;}finally{aborted=true;if(worker)try{await worker.terminate();}catch{}if(url)URL.revokeObjectURL(url);if(img)img.src='';}}
window.CombinCardRecovery=Object.freeze({recognize});
function install(){const check=!!$('co-login-fields');const ids=check?{fields:'co-login-fields',id:'co-id',secret:'co-secret',save:'co-save',hint:'co-message',panel:'co-account'}:{fields:'of-login-fields',id:'of-login-id',secret:'of-login-secret',save:'of-profile-save',hint:'of-profile-hint',panel:'of-profile-panel'};const fields=$(ids.fields);if(!fields)return;const b=document.createElement('button');b.type='button';b.id='combin-card-recover';b.textContent='讀取相簿帳號卡';b.style.cssText='grid-column:1/-1;width:100%;background:#287b40;color:white;border:1px solid #216538;border-radius:9px;padding:7px 10px;font:bold clamp(18px,5dvh,30px) system-ui;min-height:40px;';const f=document.createElement('input');f.type='file';f.accept='image/*';f.hidden=true;fields.prepend(b,f);const status=t=>{$(ids.hint).textContent=t;};const visible=()=>!fields.hidden&&!$(ids.panel).hidden&&fields.getClientRects().length>0;let revision=0;const watch=new MutationObserver(()=>{revision++;});watch.observe(fields,{attributes:true,attributeFilter:['hidden']});watch.observe($(ids.panel),{attributes:true,attributeFilter:['hidden']});b.onclick=()=>{if(active||$(ids.save).disabled||!visible())return;f.value='';f.click();};f.onchange=async()=>{const file=f.files?.[0];f.value='';if(!file||active||!visible()||$(ids.save).disabled)return;const start=revision;const still=()=>start===revision&&visible();active=true;b.disabled=true;try{const cred=await recognize(file,t=>{if(still())status(t);});if(!still()||$(ids.save).disabled)return;$(ids.id).value=cred.id;$(ids.secret).value=cred.secret;status('卡片已讀取，正在核對原有帳號…');$(ids.save).click();}catch(e){if(still())status(e.message||'無法讀取帳號卡，請手動登入');}finally{active=false;b.disabled=false;}};}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();

/* V3.1.7.24 — private offering backup card, independent of ledger and authentication. */
(()=>{'use strict';
const DAY=86400000;
const key=id=>'combin-offering-card-saved-v1:'+id;
const day=()=>Math.floor((Date.now()+8*3600000)/DAY);
function due(p){if(p.demo===true)return true;try{const raw=localStorage.getItem(key(p.id));return raw===null||!Number.isFinite(Number(raw))||day()-Number(raw)>=5;}catch{return true;}}
let active=false;
function make(p,source,coins){
 const c=document.createElement('canvas');c.width=720;c.height=1200;const x=c.getContext('2d');
 x.fillStyle='#FAF5E9';x.fillRect(0,0,720,1200);x.strokeStyle='#D4B878';x.lineWidth=4;x.strokeRect(15,15,690,1170);
 x.save();x.translate(360,88);for(let i=0;i<16;i++){x.rotate(Math.PI/8);x.beginPath();x.ellipse(0,-43,11,24,0,0,2*Math.PI);x.fillStyle=i%2?'#ECAF28':'#F6C341';x.fill();}x.beginPath();x.arc(0,0,30,0,2*Math.PI);x.fillStyle='#96612E';x.fill();x.restore();
 x.textAlign='center';x.textBaseline='middle';
 function text(t,y,n,color='#80612E',mono=false){t=String(t??'');x.fillStyle=color;do{x.font=`bold ${n}px ${mono?'monospace':'system-ui, sans-serif'}`;if(x.measureText(t).width<=630)break;n-=2;}while(n>18);x.fillText(t,360,y,630);}
 function line(y){x.strokeStyle='#D4B878';x.lineWidth=2;x.beginPath();x.moveTo(45,y);x.lineTo(675,y);x.stroke();}
 text(source+'・圓滿供養',180,43);text([p.nickname,p.className].filter(Boolean).join('・'),242,36,'#405D4B');line(286);
 text('學習帳號',340,37);text(p.id,437,p.id.length>10?58:76,'#374E39',true);
 text('學習密碼',502,37);text(p.secret,599,p.secret.length>16?32:76,'#374E39',true);line(661);
 text('歷來累積供養',708,38);text(Number.isSafeInteger(coins)?coins.toLocaleString('zh-TW')+' 枚':'—',785,62);text(new Date().toLocaleDateString('zh-TW',{timeZone:'Asia/Taipei',year:'numeric',month:'long',day:'numeric'}),853,34,'#405D4B');line(900);
 text('更換手機或帳號密碼遺失時',953,34,'#405D4B');text('可使用此卡恢復原有帳號',1001,34,'#405D4B');text('請妥善保存',1070,44,'#B91C1C');text('切勿轉傳或提供給他人',1130,35,'#B91C1C');
 return c;
}
function show(p,source,coins){
 if(active||!due(p))return;
 const current=window.CombinAccount?.profile();if(!current||current.id!==p.id||current.secret!==p.secret)return;
 const c=make(p,source,coins),url=c.toDataURL('image/jpeg',.9);c.width=c.height=0;
 const dialog=document.createElement('dialog');dialog.setAttribute('aria-label','供養身分備份卡');dialog.style.cssText='position:fixed;inset:0;margin:auto;width:min(94vw,900px);max-width:94vw;max-height:96dvh;overflow:auto;box-sizing:border-box;padding:8px;background:#FAF5E9;color:#405D4B;border:2px solid #D4B878;border-radius:12px;text-align:center;z-index:2147483647;';
 const img=document.createElement('img');img.src=url;img.alt='學習帳號及密碼備份卡';img.style.cssText='display:block;max-width:100%;max-height:65dvh;width:auto;height:auto;object-fit:contain;margin:auto;user-select:auto;-webkit-touch-callout:default;';
 const status=document.createElement('p');status.style.cssText='font:bold clamp(16px,4dvh,24px) system-ui;margin:4px;color:#405D4B';status.textContent='供養成功。按確認儲存備份卡，勿傳給他人。';
 const actions=document.createElement('div');actions.style.cssText='display:flex;flex-wrap:wrap;justify-content:center;gap:6px;';
 function btn(t,fn){const b=document.createElement('button');b.type='button';b.textContent=t;b.style.cssText='padding:8px 12px;font:bold clamp(16px,4dvh,24px) system-ui;border-radius:8px;background:#397B48;color:white;border:1px solid #397B48;';b.onclick=fn;actions.append(b);return b;}
 const filename='向日葵供養備份卡-'+new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'})+'.jpg';
 btn('確認',()=>{try{const a=document.createElement('a');a.href=url;a.download=filename;dialog.append(a);try{a.click();}finally{a.remove();}try{localStorage.setItem(key(p.id),String(day()));}catch{}dialog.close();}catch{status.textContent='無法直接儲存，請再按確認重試。';}});
 dialog.append(img,status,actions);dialog.addEventListener('close',()=>{active=false;img.removeAttribute('src');dialog.remove();},{once:true});
 (document.fullscreenElement||document.body).append(dialog);try{dialog.showModal();active=true;}catch{dialog.remove();active=false;}
}
// Only defer the existing card; no changes to the ledger, card or five-day rule.
const HOME_KEY='combin-offering-card-return-home-v1';
let pending=null;
function afterHome(item){
 if(!item)return;
 try{const p=window.CombinAccount?.profile();if(!p||p.id!==item.id||!due(p))return;
   const snapshot={id:p.id,secret:p.secret,nickname:p.nickname,className:p.className,demo:p.demo===true};
   setTimeout(()=>{try{show(snapshot,item.source,item.coins);}catch{}},0);
 }catch{}
}
window.CombinOfferingBackup=Object.freeze({
 success(p,source,coins){try{if(!p||!/^BS[0-9]{6}$|^BS[0-9A-F]{12}$/.test(p.id)||typeof p.secret!=='string'||!p.secret)return;pending={id:p.id,source,coins};}catch{}},
 home(){const item=pending;pending=null;afterHome(item);},
 transferHome(){try{const p=window.CombinAccount?.profile();if(pending&&p&&p.id===pending.id&&due(p))sessionStorage.setItem(HOME_KEY,JSON.stringify(pending));pending=null;}catch{}},
 receiveHome(){try{if(window.top!==window)return;const raw=sessionStorage.getItem(HOME_KEY);if(!raw)return;const item=JSON.parse(raw);sessionStorage.removeItem(HOME_KEY);afterHome(item);}catch{}}
});
})();
