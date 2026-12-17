/**
 * Google Apps Script 後端唯讀片段
 * 將 helper 放入現有正式供養 GAS。
 * 將最下方 accountLookup 分支插入 doPost292Original 中：
 * 既有 action/id/secret 宣告之後、action 白名單驗證之前。
 */
function formalAccountLookup(sheets, id) {
  const account = formalAccount(sheets.profiles, id);
  if (!account) return {success:false, code:'notfound'};

  const names = formal42Names(sheets.ss);
  const teams = formalScopeTeams(sheets.ss);
  const scopes = new Map();

  for (const v of formal42Rows(sheets.classic, 7)) {
    if (String(v[1]) !== id) continue;
    const classic = String(v[2] || '').trim();
    const group = String(v[3] || '').trim();
    const start = String(v[4] || '').trim();
    if (!classic || !group) continue;
    const scope = {source:'full', classic, group, start};
    scopes.set(formalScopedGroupKey(scope), scope);
  }

  for (const v of formal42Rows(sheets.ledger, 10)) {
    if (String(v[1]) !== id || String(v[5]) === 'assistant') continue;
    const classic = String(v[6] || '').trim();
    const group = String(v[7] || '').trim();
    const start = formalScopeStart(v[8]);
    if (!classic || !group) continue;
    const scope = {source:'full', classic, group, start};
    scopes.set(formalScopedGroupKey(scope), scope);
  }

  const results = [];
  for (const scope of scopes.values()) {
    const ranking = formal42LiveClassicRanking(sheets, scope);
    const key = formalScopedGroupKey(scope);
    results.push({
      classic: scope.classic,
      classicName: ranking.classicName || names.get(scope.classic) || scope.classic,
      group: scope.group,
      groupName: scope.group,
      start: scope.start || '',
      teamName: ranking.teamName || teams.get(key) || '',
      todayTop3: ranking.todayTop3 || [],
      totalTop3: ranking.totalTop3 || []
    });
  }

  results.sort((a,b) => (b.start || '').localeCompare(a.start || '') || (a.classicName+a.groupName).localeCompare(b.classicName+b.groupName));
  return {success:true, id, scopes:results};
}

/*
只插入以下分支；不要重複宣告 action 或 id。
原函式已有：
const action=String(req?.action||''),id=String(req?.id||''),secret=String(req?.secret||'');

請把分支放在這行之後、原 action 白名單與密碼格式驗證之前：

if(action==='accountLookup'){
  if(!/^BS[0-9]{6}$/.test(id)&&!/^BS[0-9A-F]{12}$/.test(id))
    return formalResponse({success:false,code:'request'});
  const lookupLock=LockService.getScriptLock();
  let lookupAcquired=false;
  try{
    lookupAcquired=lookupLock.tryLock(8000);
    if(!lookupAcquired)return formalResponse({success:false,code:'busy'});
    const lookupSheets=formalSheets();
    if(formal42Marker())return formalResponse({success:false,code:'busy'});
    return formalResponse(formalAccountLookup(lookupSheets,id));
  }catch(e){
    console.error('唯讀帳號排行榜查詢失敗：'+String(e&&e.message||e));
    return formalResponse({success:false,code:'server'});
  }finally{
    if(lookupAcquired)lookupLock.releaseLock();
  }
}

原有供養與帳號驗證程式保持不變。
*/
