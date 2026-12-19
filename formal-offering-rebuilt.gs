/**
 * 試算表工具列按鈕
 */
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('🎓 班級總管工具')
    .addItem('📦 執行班級結業（下拉選單選取模式）', 'showGraduationDialog')
    .addItem('正式供養：經典與群組結業製表', 'showFormalGraduationDialog')
    .addItem('正式供養：檢查前日結算', 'settleFormalDaily')
    .addItem('正式供養：更新排行榜', 'refreshFormalRankings')
    .addToUi();
}

/**
 * 顯示帶有動態下拉選單的結業精靈視窗
 */
function showGraduationDialog() {
  const html = HtmlService.createHtmlOutput(
    `<!DOCTYPE html>
    <html>
      <head>
        <base target="_top">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 20px; color: #1E293B; background: #F8FAFC; }
          .form-group { margin-bottom: 16px; }
          label { display: block; font-weight: 800; margin-bottom: 6px; color: #475569; font-size: 14px; }
          select { width: 100%; padding: 10px; border-radius: 8px; border: 2px solid #CBD5E1; font-size: 15px; background: #FFFFFF; color: #0F172A; }
          select:focus { border-color: #D97706; outline: none; }
          .btn-container { display: flex; gap: 12px; margin-top: 24px; }
          button { flex: 1; padding: 12px; font-weight: 900; border-radius: 8px; border: none; cursor: pointer; font-size: 15px; }
          #btn-submit { background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%); color: #FFFFFF; box-shadow: 0 4px 12px rgba(217, 119, 6, 0.3); }
          #btn-submit:disabled { background: #CBD5E1; cursor: not-allowed; box-shadow: none; }
          #btn-cancel { background: #E2E8F0; color: #475569; }
          #loading { font-size: 13px; color: #64748B; margin-top: 4px; display: none; }
        </style>
      </head>
      <body>
        <h3 style="color: #D97706; margin-top: 0; margin-bottom: 16px;">🎓 班級結業與自動封存精靈</h3>
        
        <div class="form-group">
          <label>1. 選擇工作表 (經典)：</label>
          <select id="sheetSelect" onchange="loadGroups()">
            <option value="">載入中...</option>
          </select>
        </div>

        <div class="form-group">
          <label>2. 選擇結業群組名稱：</label>
          <select id="groupSelect">
            <option value="">-- 請先選擇工作表 --</option>
          </select>
          <div id="loading">正在掃描表格中的群組...</div>
        </div>

        <div class="btn-container">
          <button id="btn-cancel" onclick="google.script.host.close()">取消</button>
          <button id="btn-submit" onclick="submitGraduation()" disabled>確認結業並製表輸出</button>
        </div>

        <script>
          window.onload = function() {
            google.script.run.withSuccessHandler(function(sheets) {
              const select = document.getElementById('sheetSelect');
              select.innerHTML = '<option value="">-- 請選擇工作表 --</option>';
              sheets.forEach(s => {
                select.innerHTML += '<option value="' + s + '">' + s + '</option>';
              });
            }).getExistingSheets();
          };

          function loadGroups() {
            const sheetName = document.getElementById('sheetSelect').value;
            const groupSelect = document.getElementById('groupSelect');
            const submitBtn = document.getElementById('btn-submit');
            const loading = document.getElementById('loading');

            if (!sheetName) {
              groupSelect.innerHTML = '<option value="">請先選擇工作表</option>';
              submitBtn.disabled = true;
              return;
            }

            groupSelect.innerHTML = '<option value="">讀取中...</option>';
            loading.style.display = 'block';
            submitBtn.disabled = true;

            google.script.run.withSuccessHandler(function(groups) {
              loading.style.display = 'none';
              groupSelect.innerHTML = '<option value="">-- 請選擇群組名稱 --</option>';
              if (groups.length === 0) {
                groupSelect.innerHTML = '<option value="">此表目前無任何群組資料</option>';
                submitBtn.disabled = true;
              } else {
                groups.forEach(g => {
                  groupSelect.innerHTML += '<option value="' + g + '">' + g + '</option>';
                });
                submitBtn.disabled = false;
              }
            }).getGroupsForSheet(sheetName);
          }

          function submitGraduation() {
            const sheetName = document.getElementById('sheetSelect').value;
            const groupName = document.getElementById('groupSelect').value;
            if (!sheetName || !groupName) {
              alert('請完整選擇工作表與群組名稱！');
              return;
            }

            if (!confirm('確定要將群組【' + groupName + '】結業製表輸出，並自動從總表中刪除該群組資料嗎？')) {
              return;
            }

            const submitBtn = document.getElementById('btn-submit');
            submitBtn.disabled = true;
            submitBtn.textContent = '處理封存與刪除中...';

            google.script.run.withSuccessHandler(function(msg) {
              alert(msg);
              google.script.host.close();
            }).withFailureHandler(function(err) {
              alert('發生錯誤：' + err.message);
              submitBtn.disabled = false;
              submitBtn.textContent = '確認結業並製表輸出';
            }).executeGraduation(sheetName, groupName);
          }
        </script>
      </body>
    </html>`
  ).setWidth(440).setHeight(360);
  SpreadsheetApp.getUi().showModalDialog(html, '📦 執行班級結業與自動封存');
}

function getExistingSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheets().map(s => s.getName()).filter(name => !formalReserved(name) && !['經典上線','各班起跑總表'].includes(name));
}

function getGroupsForSheet(sheetName) {
  if (formalReserved(sheetName) || ['經典上線','各班起跑總表'].includes(sheetName)) return [];
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];

  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow <= 1) return [];

  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  let groupColIdx = headers.findIndex(h => /群組名稱|group/i.test(String(h)));
  if (groupColIdx === -1) groupColIdx = 5;

  const values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  const groupSet = new Set();

  values.forEach(row => {
    const val = String(row[groupColIdx] || '').trim();
    if (val) groupSet.add(val);
  });

  return Array.from(groupSet);
}

function executeGraduation(sheetName, groupName) {
  if (formalReserved(sheetName) || ['經典上線','各班起跑總表'].includes(sheetName)) throw new Error("正式供養請使用正式結業製表功能");
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('找不到工作表：' + sheetName);

  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow <= 1) throw new Error('工作表無資料可供結業');

  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const allRows = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();

  let groupColIdx = headers.findIndex(h => /群組名稱|group/i.test(String(h)));
  if (groupColIdx === -1) groupColIdx = 5;

  const matchedRows = [];
  const rowsToDelete = [];

  allRows.forEach((row, idx) => {
    if (String(row[groupColIdx]).trim() === groupName) {
      matchedRows.push(row);
      rowsToDelete.push(idx + 2);
    }
  });

  if (matchedRows.length === 0) {
    throw new Error('找不到群組【' + groupName + '】的紀錄。');
  }

  const dateStr = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMdd');
  let archiveSheetName = `封存_${sheetName}_${groupName}_${dateStr}`;
  let count = 1;
  while (ss.getSheetByName(archiveSheetName)) {
    archiveSheetName = `封存_${sheetName}_${groupName}_${dateStr}_(${count++})`;
  }

  const archiveSheet = ss.insertSheet(archiveSheetName);
  archiveSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  archiveSheet.getRange(2, 1, matchedRows.length, lastCol).setValues(matchedRows);
  archiveSheet.getRange(1, 1, 1, headers.length).setBackground('#E2E8F0').setFontWeight('bold');

  for (let i = rowsToDelete.length - 1; i >= 0; i--) {
    sheet.deleteRow(rowsToDelete[i]);
  }

  return `🎉 結業與製表輸出成功！\n\n• 已將群組【${groupName}】共 ${matchedRows.length} 筆人員資料獨立製表輸出至新分頁【${archiveSheetName}】。\n• 總表已自動清除該群組之對應資料。`;
}

/**
 * 處理前端請求 (JSONP doGet)
 */
function doGet(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const params = e.parameter || {};
    const action = params.action || '';
    const callback = params.callback || 'handleCloudResponse';
    const configured=PropertiesService.getScriptProperties().getProperty(FORMAL_SSID_KEY);
    const ss = configured?SpreadsheetApp.openById(configured):SpreadsheetApp.getActiveSpreadsheet();

    // 1. 動態取得「已上線」的經典清單
    if (action === 'getActives') {
      let sheet = ss.getSheetByName('經典上線');
      let activeList = [];
      if (sheet) {
        const lastRow = sheet.getLastRow();
        if (lastRow > 1) {
          const rows = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
          rows.forEach(r => {
            const chineseName = String(r[0] || '').trim();
            const codeId = String(r[1] || '').trim();
            const status = String(r[2] || '').trim();
            const totalDays = Number(r[4]) || 100; 
            if (status === '已上線' && chineseName && codeId) {
              activeList.push({ name: chineseName, id: codeId, days: totalDays });
            }
          });
        }
      }
      const result = { success: true, actives: activeList };
      const output = `${callback}(${JSON.stringify(result)})`;
      return ContentService.createTextOutput(output).setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

    const classId = (params.classId || '').trim();
    const userName = (params.userName || '').trim();
    const coins = parseInt(params.coins || '0', 10);
    const classicId = (params.classicId || 'er_sheng').trim();
    if (formalReserved(classicId) || (params.coins !== undefined && ['經典上線','各班起跑總表'].includes(classicId))) throw new Error('正式紀錄禁止由舊供養入口寫入');
    const startDate = (params.startDate || '').trim();
    const groupName = (params.groupName || '').trim();
    const teamName = (params.teamName || '').trim();
    const email = (params.email || '').trim();

    // V4.3.1：正式供養一律經由 doPost；舊 JSONP 供養不再建立個別經典分頁。
    if (coins > 0 || params.coins !== undefined) {
      const result={success:false,code:'upgrade',error:'請更新歡喜背書 V4.3.1 後再供養'};
      return ContentService.createTextOutput(`${callback}(${JSON.stringify(result)})`).setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

    // 3. 寫入「各班起跑總表」
    else {
      const totalSheet = ensureClassStartSheet(ss);
      const nextRow = totalSheet.getLastRow() + 1;

      totalSheet.appendRow([
        teamName,
        groupName,
        classicId,
        startDate,
        `=XLOOKUP(C${nextRow}, '經典上線'!B:B, '經典上線'!E:E, 100)`,
        `=IF(D${nextRow}="", "", TEXT(D${nextRow}+E${nextRow}-1, "yyyy-mm-dd"))`,
        userName,
        `=IF(F${nextRow}="", "", IF(F${nextRow}>=TODAY(), "進行中", "已結束"))`,
        email,
        `=HYPERLINK("https://stmllg.github.io/combin/index.html?classic=" & C${nextRow} & "&start=" & TEXT(D${nextRow},"yyyy-mm-dd") & "&group=" & B${nextRow}, "點擊前往")`
      ]);

      const result = { success: true };
      const output = `${callback}(${JSON.stringify(result)})`;
      return ContentService.createTextOutput(output).setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

  } catch (err) {
    const cb = (e && e.parameter && e.parameter.callback) ? e.parameter.callback : 'handleCloudResponse';
    const errorOutput = `${cb}(${JSON.stringify({ success: false, error: err.toString() })})`;
    return ContentService.createTextOutput(errorOutput).setMimeType(ContentService.MimeType.JAVASCRIPT);
  } finally {
    lock.releaseLock();
  }
}

/**
 * 🌟 升級版排行榜統計：
 * 1. 今日精進榜：依據群組名稱 (groupName) 過濾，顯示全名。
 * 2. 總累積功德榜：同一部經名全體成員加總，姓名中間字以 'O' 隱藏。
 */
function calculateLeaderboards(sheet, currentGroupName) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return { todayTop3: [], totalTop3: [] };

  const lastCol = sheet.getLastColumn();
  const values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  const todayDateStr = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy/MM/dd');

  const todayMap = {};
  const totalMap = {};

  values.forEach(row => {
    const rawTime = row[0];
    const cId = String(row[1] || '').trim(); // 班號
    const uName = String(row[2] || '').trim(); // 姓名
    const cVal = Number(row[3]) || 0;          // 幣數
    const rGroup = String(row[5] || '').trim(); // 第 6 欄為群組名稱
    if (!uName) return;

    let rowDateStr = '';
    if (rawTime instanceof Date) {
      rowDateStr = Utilities.formatDate(rawTime, 'Asia/Taipei', 'yyyy/MM/dd');
    } else {
      const timeStr = String(rawTime || '').trim();
      const match = timeStr.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
      if (match) {
        rowDateStr = match[1] + '/' + match[2].padStart(2, '0') + '/' + match[3].padStart(2, '0');
      } else {
        rowDateStr = timeStr; 
      }
    }

    const key = `${cId}__${uName}`;

    // 總累積榜：同一部經底下所有成員加總
    if (!totalMap[key]) totalMap[key] = { classId: cId, name: uName, coins: 0 };
    totalMap[key].coins += cVal;

    // 今日精進榜：必須符合「今天」且「群組名稱相符」
    if (rowDateStr === todayDateStr && (!currentGroupName || rGroup === currentGroupName)) {
      if (!todayMap[key]) todayMap[key] = { classId: cId, name: uName, coins: 0 };
      todayMap[key].coins += cVal;
    }
  });

  // 今日精進榜：取前三名，公告【全名】
  const todayTop3 = Object.values(todayMap)
    .sort((a, b) => b.coins - a.coins)
    .slice(0, 3)
    .map(item => ({
      classId: item.classId,
      maskName: item.name, // 公告全名
      coins: item.coins
    }));

  // 總累積功德榜：取前三名，姓名【中間字改 O】
  const totalTop3 = Object.values(totalMap)
    .sort((a, b) => b.coins - a.coins)
    .slice(0, 3)
    .map(item => ({
      classId: item.classId,
      maskName: maskNameWithO(item.name), // 中間字改 O
      coins: item.coins
    }));

  return {
    todayTop3: todayTop3,
    totalTop3: totalTop3
  };
}

/**
 * 姓名中間字以 'O' 顯示的遮蔽函式
 */
function maskNameWithO(name) {
  if (!name) return '同修';
  const str = String(name).trim();
  if (str.length <= 1) return str;
  if (str.length === 2) return str[0] + 'O';
  
  // 三字或以上：保留首尾，中間全部改 O
  let masked = str[0];
  for (let i = 1; i < str.length - 1; i++) {
    masked += 'O';
  }
  masked += str[str.length - 1];
  return masked;
}

// ===== 正式供養共用功能 =====

/** 正式供養 V1：同一試算表、全新正式紀錄；舊測試資料不讀取、不遷移、不刪除。 */
const FORMAL_API='formal-offering-v1';
const FORMAL_PROFILE_SHEET='正式_個人身分';
const FORMAL_LEDGER_SHEET='正式_供養明細';
const FORMAL_SNAPSHOT_SHEET='正式_系統統計';
const FORMAL_SSID_KEY='FORMAL_OFFERING_SPREADSHEET_ID';
const FORMAL_REVISION_KEY='FORMAL_RANK_REVISION';
const FORMAL31_PROFILE_REVISION='FORMAL31_PROFILE_REVISION';
const FORMAL31_RANK_TTL_MS=30000;
const FORMAL31_BATCH_LIMIT=500;
function formal31ProfileRevision(){return formal42Props().getProperty(FORMAL31_PROFILE_REVISION)||'0';}
// Small tables: one rectangular read, exact ID match. Large tables retain original indexed lookup.
function formal31Matching(sh,col,id,width){
  const n=sh.getLastRow()-1;if(n<=0)return [];
  if(n<=FORMAL31_BATCH_LIMIT)return diag292Time('小表批次讀取及比對',()=>sh.getRange(2,1,n,width).getValues().filter(v=>String(v[col-1])===id));
  return formalReadMatching(sh,formalFindRows(sh,col,id),width);
}
const FORMAL_RESET_KEY='FORMAL_RESET_GENERATION_V41';
const FORMAL_PROFILE_HEADERS=['個人ID','恢復碼雜湊','精進暱稱','真實班級','同意公開排名','建立時間','更新時間'];
const FORMAL_LEDGER_HEADERS=['供養交易ID','個人ID','雲端接收時間','背誦日期','福慧幣','來源','經典ID','群組名稱','開始日','批次ID清單(JSON)'];
function formalReserved(name){return String(name||'').startsWith('正式_')||String(name||'').startsWith('正式封存_');}
function ensureClassStartSheet(ss){
  const name='各班起跑總表';
  let sh=ss.getSheetByName(name);
  if(!sh)sh=ss.insertSheet(name);
  if(sh.getLastRow()===0){
    const headers=['團隊名稱','群組名稱','經典ID','開始日','總天數','結束日','聯絡人','目前狀態','Email','背書連結'];
    sh.getRange(1,1,1,headers.length).setValues([headers]).setFontWeight('bold').setBackground('#DCEFDC');
    sh.setFrozenRows(1);
    sh.getRange('D:D').setNumberFormat('yyyy/mm/dd');
  }
  return sh;
}

function formalRoleValidation(){return SpreadsheetApp.newDataValidation().requireValueInList(['一般','推廣示範'],true).setAllowInvalid(false).setHelpText('請選擇一般或推廣示範').build();}
function formalEnsureSheet(ss,name,headers){
  let sh=ss.getSheetByName(name);if(!sh)sh=ss.insertSheet(name);
  if(sh.getLastRow()===0){sh.getRange(1,1,1,headers.length).setValues([headers]).setFontWeight('bold').setBackground('#DCEFDC');sh.setFrozenRows(1);}
  else {const current=sh.getRange(1,1,1,headers.length).getValues()[0];if(headers.some((h,i)=>String(current[i])!==h))throw new Error('正式工作表表頭不相符：'+name);}
  return sh;
}

function formalResponse(...args){return diag292Time("封裝原始回應",()=>formalResponse292Original(...args));}
function formalResponse292Original(x){return ContentService.createTextOutput(JSON.stringify({api:FORMAL_API,...x})).setMimeType(ContentService.MimeType.JSON);}
function formalDay(){return Utilities.formatDate(new Date(),'Asia/Taipei','yyyy-MM-dd');}
function formalDate(v){return v instanceof Date?Utilities.formatDate(v,'Asia/Taipei','yyyy-MM-dd'):String(v||'').trim().replace(/\//g,'-');}
function formalHash(...args){return diag292Time("密碼雜湊",()=>formalHash292Original(...args));}
function formalHash292Original(id,secret){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,id+':'+secret,Utilities.Charset.UTF_8).map(b=>(b&255).toString(16).padStart(2,'0')).join('');}
function formalShortHash(...args){return diag292Time("短密碼雜湊",()=>formalShortHash292Original(...args));}
function formalShortHash292Original(id,secret){
  const props=PropertiesService.getScriptProperties();let pepper=props.getProperty('FORMAL_SHORT_PEPPER_V3');
  if(!pepper){pepper=Utilities.getUuid()+Utilities.getUuid();props.setProperty('FORMAL_SHORT_PEPPER_V3',pepper);}
  return formalHash(id,secret+':'+pepper);
}
function formalEqual(a,b){a=String(a);b=String(b);if(a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0;}
// COMBIN V02.8: count is the number of previously confirmed transactions.
function formalThreshold(count){return count<5?1:count<8?100:count<10?200:300;}
// L = old combined receipt; F/G classify a learning receipt without counting it twice.
function formal28ReceiptAliases(values){
  const tx=new Map();
  for(const v of values){const key=String(v[0]||'');if(!key)continue;let t=tx.get(key);if(!t){t={sources:new Set(),receipts:[]};tx.set(key,t);}t.sources.add(String(v[5]));t.receipts.push(...formalParseArray(v[9]));}
  const aliases=new Map();
  for(const [key,t] of tx){if(t.sources.size!==1)continue;const src=[...t.sources][0],prefix=src==='full'?'F:':src==='green'?'G:':null;if(!prefix)continue;const old=t.receipts.filter(x=>typeof x==='string'&&/^L:[0-9a-f]{32}$/.test(x));if(old.length===1)aliases.set(key,prefix+old[0].slice(2));}
  return aliases;
}
function formal28Counts(receipts){
  const full=new Set(),green=new Set(),assistant=new Set(),legacy=new Set();
  for(const x of receipts){if(typeof x!=='string'||!(/^[FLAG]:[0-9a-f]{32}$/).test(x))continue;const k=x.slice(2);if(x[0]==='F')full.add(k);else if(x[0]==='G')green.add(k);else if(x[0]==='A')assistant.add(k);else legacy.add(k);}
  // Never guess whether an already-settled combined L receipt was full or green.
  let unassigned=0;for(const k of legacy)if(!full.has(k)&&!green.has(k))unassigned++;
  for(const k of [...full])if(green.has(k)){full.delete(k);green.delete(k);unassigned++;}
  return {learn:full.size,green:green.size,check:assistant.size,unassigned};
}
function formal28RefreshCounts(p){const c=formal28Counts(p.accepted);p.programOfferingCounts={learn:c.learn,check:c.check,green:c.green};p.legacyUnassignedCount=Math.max(c.unassigned,Number(p.count||0)-c.learn-c.green-c.check);p.sourceCounts={learn:c.learn+c.green+c.unassigned,assistant:c.check};}
function formalSafeText(v){const s=String(v||'');return /^[=+\-@\t\r]/.test(s)?"'"+s:s;}
function formalProfileFields(req){const nickname=String(req.nickname||'').trim(),className=String(req.className||'').trim();if(!nickname||nickname.length>24||!className||className.length>40||/[\u0000-\u001f\u007f]/.test(nickname+className))throw new Error('profile_fields');return{nickname,className,consent:req.consent===true};}
function formalFindRows(...args){return diag292Time("搜尋工作表列",()=>formalFindRows292Original(...args));}
function formalFindRows292Original(sh,col,value,start=2){const n=sh.getLastRow()-start+1;if(n<=0)return[];return sh.getRange(start,col,n,1).createTextFinder(value).matchEntireCell(true).matchCase(true).useRegularExpression(false).findAll().map(r=>r.getRow()).sort((a,b)=>a-b);}
function formalReadMatching(...args){return diag292Time("讀取符合列",()=>formalReadMatching292Original(...args));}
function formalReadMatching292Original(sh,indices,width){const out=[];let i=0;while(i<indices.length){const start=indices[i];let end=start;while(i+1<indices.length&&indices[i+1]===end+1){i++;end++;}out.push(...sh.getRange(start,1,end-start+1,width).getValues());i++;}return out;}
function formalAccount(...args){return diag292Time("查詢帳號",()=>formalAccount292Original(...args));}
function formalAccount292Original(sh,id){const rows=formalFindRows(sh,1,id);if(rows.length>1)throw new Error('duplicate_account');if(!rows.length)return null;const v=sh.getRange(rows[0],1,1,10).getValues()[0];return{row:rows[0],id:String(v[0]),hash:String(v[1]),nickname:String(v[2]||''),className:String(v[3]||''),consent:v[4]===true||String(v[4]).toLowerCase()==='true',demo:String(v[9]||'').trim()==='推廣示範',authFailures:v[7],authUntil:v[8]};}
function formalParseArray(v){if(!v)return[];const a=JSON.parse(String(v));if(!Array.isArray(a))throw new Error('ledger_format');return a;}

function formalPublicProfile(a,p){return{id:a.id,nickname:a.nickname,className:a.className,consent:a.consent,count:p.count,sourceCounts:p.sourceCounts,programOfferingCounts:p.programOfferingCounts,legacyUnassignedCount:p.legacyUnassignedCount,splitOffering:true,offeringUIVersion:20,demo:a.demo===true};}
function formalValidateBatches(batches,today=formalDay()){
  if(!Array.isArray(batches)||!batches.length||batches.length>1000)throw new Error('batch_format');const seen=new Set();let size=0;
  return batches.map(b=>{if(!b||!/^([0-9a-f]{32})$/.test(String(b.id||''))||seen.has(b.id)||!Array.isArray(b.rows)||!b.rows.length)throw new Error('batch_format');seen.add(b.id);
    const rows=b.rows.map(r=>{if(!r||typeof r!=='object')throw new Error('record_format');const date=String(r.date||''),classic=String(r.classic||''),group=String(r.group||''),start=String(r.start||''),source=String(r.source||''),coins=Number(r.coins);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date||date>today||date<'2020-01-01')throw new Error('record_date');
      if(!['full','green','assistant'].includes(source)||!Number.isSafeInteger(coins)||coins<=0||coins>100000000||classic.length>100||group.length>100||start.length>50||/[\u0000-\u001f\u007f]/.test(classic+group+start))throw new Error('record_fields');
      if(source==='assistant'&&(classic||group||start))throw new Error('assistant_no_classic');if(source!=='assistant'&&!/^[A-Za-z0-9_-]+$/.test(classic))throw new Error('classic');size++;return{date,classic,group,start,source,coins};});return{id:b.id,rows};}).map(b=>{if(size>5000)throw new Error('too_many_records');return b;});
}
function formalAggregate(rows){const map=new Map();for(const r of rows){const key=JSON.stringify([r.date,r.classic,r.group,r.start,r.source]);if(map.has(key))map.get(key).coins+=r.coins;else map.set(key,{...r});}return [...map.values()];}
function formalGrow(sh,needed){const max=sh.getMaxRows();if(needed>max)sh.insertRowsAfter(max,Math.max(needed-max,256));}
function formalRevision(){return PropertiesService.getScriptProperties().getProperty(FORMAL_REVISION_KEY)||'0';}
// ===== V4.3.1：每日明細與持久累積；不再依各部經典建立工作表 =====
const FORMAL_PERSONAL_SHEET='正式_個人累積';
const FORMAL_CLASSIC_SHEET='正式_經典累積';
const FORMAL42_PENDING='FORMAL42_SETTLEMENT_PENDING';
const FORMAL42_DORMANCY_DAY='FORMAL42_DORMANCY_DAY';
const FORMAL42_PERSONAL_HEADERS=['個人ID','福慧幣供養總數','成功供養次數','最後成功供養時間','結算批次'];
const FORMAL42_CLASSIC_HEADERS=['統計鍵','個人ID','經典ID','群組名稱','開始日','累積福慧幣','結算批次'];
// A:D 是壓縮接收憑證（不含經文、日期、幣數明細）；F:I 是半小時快照。
const FORMAL42_SYSTEM_HEADERS=['驗證鍵','個人ID','已接收批次ID(JSON)','更新時間','分隔','統計鍵','資料(JSON)','更新時間','狀態'];
function formal42Props(){return PropertiesService.getScriptProperties();}
function formal42Key(...parts){return JSON.stringify(parts);}
function formal42Rows(...args){return diag292Time("讀取整張資料表",()=>formal42Rows292Original(...args));}
function formal42Rows292Original(sh,width){const n=sh.getLastRow()-1;return n>0?sh.getRange(2,1,n,width).getValues():[];}
function formal42Time(v){if(!v)return '';const d=v instanceof Date?v:new Date(v);if(!Number.isFinite(d.getTime()))throw new Error('invalid_time');return d.toISOString();}
function formal42ReceivedDay(v){return Utilities.formatDate(new Date(formal42Time(v)),'Asia/Taipei','yyyy-MM-dd');}
function formal42SafeAdd(a,b){const n=(Number(a)||0)+(Number(b)||0);if(!Number.isSafeInteger(n)||n<0)throw new Error('invalid_total');return n;}
function formal42Inc(m,k,n){m.set(k,formal42SafeAdd(m.get(k),n));}
function formal42Marker(){const s=formal42Props().getProperty(FORMAL42_PENDING);return s?JSON.parse(s):null;}
function formal42LastColumnRow(sh,col){for(let end=sh.getLastRow();end>1;end-=1000){const start=Math.max(2,end-999),a=sh.getRange(start,col,end-start+1,1).getValues();for(let i=a.length-1;i>=0;i--)if(a[i][0]!=='')return start+i;}return 1;}
function formal42ReplaceSheetName(ss,oldName,newName,derived){
  const old=ss.getSheetByName(oldName),current=ss.getSheetByName(newName);
  if(!old)return;
  if(current){if(!derived&&old.getLastRow()>1)throw new Error('新舊明細同時存在，請先核對，避免漏算：'+oldName);return;}
  if(derived){const h=old.getRange(1,1,1,2).getValues()[0];if(String(h[0])!=='統計資訊／個人ID'||String(h[1])!=='資料／今日福慧幣')throw new Error('舊快照表頭不符，未清除');}
  old.setName(newName);
}
function formal42SetupCore(ss){
  if(!ss.getSheetByName('經典上線'))throw new Error('缺少經典上線，請保留原始經典設定');
  ensureClassStartSheet(ss);formal42Props().setProperty(FORMAL_SSID_KEY,ss.getId());
  formal42ReplaceSheetName(ss,'正式_福慧幣紀錄',FORMAL_LEDGER_SHEET,false);
  formal42ReplaceSheetName(ss,'正式_每日統計及精進榜',FORMAL_SNAPSHOT_SHEET,true);
  const profiles=formalEnsureSheet(ss,FORMAL_PROFILE_SHEET,FORMAL_PROFILE_HEADERS);
  profiles.getRange(1,8,1,5).setValues([['登入失敗次數','限制期限毫秒','帳號權限','最近成功供養','休眠狀態']]).setFontWeight('bold');
  if(profiles.getMaxRows()<2)profiles.insertRowsAfter(1,1);
  profiles.getRange(2,10,profiles.getMaxRows()-1,1).setDataValidation(formalRoleValidation());
  const ledger=formalEnsureSheet(ss,FORMAL_LEDGER_SHEET,FORMAL_LEDGER_HEADERS);
  ledger.getRange('D:D').setNumberFormat('@');ledger.getRange('F:J').setNumberFormat('@');
  const personal=formalEnsureSheet(ss,FORMAL_PERSONAL_SHEET,FORMAL42_PERSONAL_HEADERS);personal.getRange('D:E').setNumberFormat('@');
  const classic=formalEnsureSheet(ss,FORMAL_CLASSIC_SHEET,FORMAL42_CLASSIC_HEADERS);classic.getRange('A:E').setNumberFormat('@');classic.getRange('G:G').setNumberFormat('@');
  // 舊排行只是可重建快照；先改名再重建表頭，初始化中斷後可安全重試。
  const oldCache=ss.getSheetByName(FORMAL_SNAPSHOT_SHEET);if(oldCache&&oldCache.getLastRow()>0){const h=oldCache.getRange(1,1,1,2).getValues()[0];if(String(h[0])==='統計資訊／個人ID'&&String(h[1])==='資料／今日福慧幣')oldCache.clearContents();}
  const system=formalEnsureSheet(ss,FORMAL_SNAPSHOT_SHEET,FORMAL42_SYSTEM_HEADERS);system.getRange('A:I').setNumberFormat('@');
  SpreadsheetApp.flush();
}
function setupFormalOffering(){
  const ss=SpreadsheetApp.getActiveSpreadsheet();if(!ss)throw new Error('請從原試算表開啟 Apps Script');
  const lock=LockService.getScriptLock();lock.waitLock(15000);
  try{formal42SetupCore(ss);
    const ts=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='formal42Maintenance');
    if(!ts.length)ScriptApp.newTrigger('formal42Maintenance').timeBased().everyMinutes(30).create();
    for(let i=1;i<ts.length;i++)ScriptApp.deleteTrigger(ts[i]);
    console.log('V4.3.1 七張主要工作表已確認；每30分鐘維護觸發器已建立。未清除正式帳號及供養紀錄。');
  }finally{lock.releaseLock();}
}
function formalSheets(...args){return diag292Time("開啟試算表及工作表",()=>formalSheets292Original(...args));}
function formalSheets292Original(){const id=formal42Props().getProperty(FORMAL_SSID_KEY);if(!id)throw new Error('請先執行 setupFormalOffering');const ss=SpreadsheetApp.openById(id),profiles=ss.getSheetByName(FORMAL_PROFILE_SHEET),ledger=ss.getSheetByName(FORMAL_LEDGER_SHEET),snapshot=ss.getSheetByName(FORMAL_SNAPSHOT_SHEET),personal=ss.getSheetByName(FORMAL_PERSONAL_SHEET),classic=ss.getSheetByName(FORMAL_CLASSIC_SHEET);if(!profiles||!ledger||!snapshot||!personal||!classic)throw new Error('V4.3.1 工作表尚未建立');return{ss,profiles,ledger,snapshot,personal,classic};}
// 讀取請求的顯示範圍。V4.1 舊請求（無 scope）維持全球統計回傳格式。
function formal42Scope(req){const s=req.scope;if(!s)return{source:'all',classic:'',group:''};const source=String(s.source||''),classic=String(s.classic||''),group=String(s.group||'');if(source==='assistant')return{source,classic:'',group:''};if(!['full','green'].includes(source)||!(/^[A-Za-z0-9_-]{1,100}$/).test(classic)||group.length>100||/[\u0000-\u001f\u007f]/.test(group))throw new Error('invalid_scope');const out={source,classic,group};if(Object.prototype.hasOwnProperty.call(s,'start')){const start=String(s.start||'');if(start&&!/^\d{4}-\d{2}-\d{2}$/.test(start))throw new Error('invalid_scope');out.start=start;}return out;}
function formal316InGroup(v,scope){return ['full','green'].includes(String(v[5]))&&String(v[6])===scope.classic&&String(v[7]||'')===scope.group&&(scope.start===undefined||formalScopeStart(v[8])===scope.start);}
function formalScopeStart(v){if(v instanceof Date)return formalDate(v);const s=String(v||'');return /^[A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2} \d{4} \d{2}:\d{2}:\d{2} GMT[+-]\d{4}/.test(s)&&!isNaN(new Date(s).getTime())?formalDate(new Date(s)):s;}
function formalScopedGroupKey(scope){return scope.start===undefined?formal42Key('group',scope.classic,scope.group):formal42Key('group-period',scope.classic,scope.group,scope.start);}
function formalScopeTeams(ss){const sh=ss.getSheetByName('各班起跑總表'),teams=new Map();if(!sh||sh.getLastRow()<2)return teams;for(const r of sh.getRange(2,1,sh.getLastRow()-1,4).getValues()){const team=String(r[0]||'').trim(),group=String(r[1]||'').trim(),classic=String(r[2]||'').trim(),start=formalScopeStart(r[3]);if(!team||!group||!classic||!start)continue;const key=formalScopedGroupKey({classic,group,start});if(!teams.has(key))teams.set(key,team);else if(teams.get(key)!==team)teams.set(key,'');}return teams;}
function formal42InScope(v,scope){if(scope.source==='assistant')return String(v[5])==='assistant';if(scope.source==='all')return true;return String(v[5])!=='assistant'&&String(v[6])===scope.classic;}
function formal42Names(...args){return diag292Time("讀取經典名稱",()=>formal42Names292Original(...args));}
function formal42Names292Original(ss){const sh=ss.getSheetByName('經典上線'),m=new Map();if(sh&&sh.getLastRow()>1)for(const r of sh.getRange(2,1,sh.getLastRow()-1,2).getValues())if(r[1])m.set(String(r[1]).trim(),String(r[0]||r[1]).trim());return m;}
function formalPersonal(...args){return diag292Time("讀取個人帳本及收據",()=>formalPersonal292Original(...args));}
function formalPersonal292Original(sheets,id,day,scope,needAccepted){
  const p={count:0,today:0,assistantToday:0,globalToday:0,groupToday:0,total:0,day,accepted:new Set(),lastTime:''};
  const old=formal31Matching(sheets.personal,1,id,5);if(old.length>1)throw new Error('duplicate_personal');
  if(old.length){const v=old[0];p.total=Number(v[1])||0;p.count=Number(v[2])||0;p.lastTime=formal42Time(v[3]);}
  const txs=new Set();
  const activeRows=formal31Matching(sheets.ledger,2,id,10);
  for(const alias of formal28ReceiptAliases(activeRows).values())p.accepted.add(alias);
  for(const v of activeRows){
    txs.add(String(v[0]));const n=Number(v[4])||0;p.total=formal42SafeAdd(p.total,n);
    if(formal42ReceivedDay(v[2])===day){p.globalToday=formal42SafeAdd(p.globalToday,n);if(formal316InGroup(v,scope))p.groupToday=formal42SafeAdd(p.groupToday,n);if(formal42InScope(v,scope))p.today=formal42SafeAdd(p.today,n);if(String(v[5])==='assistant')p.assistantToday=formal42SafeAdd(p.assistantToday,n);}
    const t=formal42Time(v[2]);if(t>p.lastTime)p.lastTime=t;
    for(const b of formalParseArray(v[9]))p.accepted.add(b);
  }
  p.count=formal42SafeAdd(p.count,txs.size);
  for(const v of formal31Matching(sheets.snapshot,2,id,4))for(const b of formalParseArray(v[2]))p.accepted.add(b);
  formal28RefreshCounts(p);
  return p;
}
// 批量寫入變動列。每列均為絕對值，不使用公式或增量寫入指令。
function formal42WriteChanges(sh,rows,changed,width,receipt=false){
  if(!changed.size)return;const sorted=[...changed].sort((a,b)=>a-b);formalGrow(sh,rows.length+1);
  const spans=[];let a=sorted[0],b=a;for(const i of sorted.slice(1)){if(i-b<=(receipt?3:24))b=i;else{spans.push([a,b]);a=b=i;}}spans.push([a,b]);
  const step=receipt?80:3000;
  for(const [lo,hi] of spans)for(let start=lo;start<=hi;start+=step){const end=Math.min(hi+1,start+step),range=sh.getRange(start+2,1,end-start,width);let vals=rows.slice(start,end);if(vals.some(v=>!v)){const prev=range.getValues();vals=vals.map((v,i)=>v||prev[i]);}range.setValues(vals.map(v=>width===7&&!receipt?[v[0],v[1],formalSafeText(v[2]),formalSafeText(v[3]),formalSafeText(v[4]),v[5],v[6]]:v));}
}
function formal42ApplyTotals(sh,delta,chunk,kind){
  const width=kind==='person'?5:7,markerCol=width-1,rows=formal42Rows(sh,width),idx=new Map(),changed=new Set();
  rows.forEach((v,i)=>{if(!v[0])return;if(idx.has(String(v[0])))throw new Error('duplicate_aggregate');idx.set(String(v[0]),i);});
  for(const [key,d] of delta){let i=idx.get(key);if(i===undefined){i=rows.length;idx.set(key,i);rows.push(kind==='person'?[key,0,0,'','']:[key,d.id,formalSafeText(d.classic),formalSafeText(d.group),formalSafeText(d.start),0,'']);}
    const v=rows[i].slice();if(String(v[markerCol])===chunk)continue;
    if(kind==='person'){v[1]=formal42SafeAdd(v[1],d.coins);v[2]=formal42SafeAdd(v[2],d.txs.size);v[3]=[formal42Time(v[3]),d.last].sort().pop();}
    else v[5]=formal42SafeAdd(v[5],d.coins);
    v[markerCol]=chunk;rows[i]=v;changed.add(i);
  }
  formal42WriteChanges(sh,rows,changed,width);SpreadsheetApp.flush();
}
// 隨機批次ID不能因每日清空而遺失。每列最多1000個ID；不保留歷史明細。
// 合併採集合聯集，因此中途失敗再執行也不會重複添加或漏掉憑證。
function formal42ApplyReceipts(sh,delta){
  const last=formal42LastColumnRow(sh,1),headers=last>1?sh.getRange(2,1,last-1,2).getValues():[],rows=Array(headers.length).fill(null),blocks=new Map(),changed=new Set(),wantedRows=[];
  headers.forEach((v,i)=>{if(!v[0])return;const id=String(v[1]);if(delta.has(id)){if(!blocks.has(id))blocks.set(id,[]);blocks.get(id).push(i);wantedRows.push(i);}});
  // 先讀窄欄索引，再按需要讀取相關帳號的憑證，避免每段結算搬動全部歷史憑證字串。
  for(let i=0;i<wantedRows.length;){let lo=wantedRows[i],hi=lo;i++;while(i<wantedRows.length&&wantedRows[i]-hi<=8&&wantedRows[i]-lo<80){hi=wantedRows[i];i++;}const a=sh.getRange(lo+2,1,hi-lo+1,4).getValues();a.forEach((v,j)=>rows[lo+j]=v);}
  for(const [id,wanted] of delta){const indices=blocks.get(id)||[],known=new Set();for(const i of indices)for(const x of formalParseArray(rows[i][2]))known.add(x);const fresh=[...wanted].filter(x=>!known.has(x));if(!fresh.length)continue;
    let i=indices.length?indices[indices.length-1]:-1,arr=i>=0?formalParseArray(rows[i][2]):[];
    if(i>=0&&arr.length<1000){const part=fresh.splice(0,1000-arr.length);arr.push(...part);rows[i]=[rows[i][0],id,JSON.stringify(arr),new Date().toISOString()];changed.add(i);}
    while(fresh.length){i=rows.length;rows.push(['R|'+id+'|'+Utilities.getUuid(),id,JSON.stringify(fresh.splice(0,1000)),new Date().toISOString()]);changed.add(i);}
  }
  formal42WriteChanges(sh,rows,changed,4,true);SpreadsheetApp.flush();
}
// 結算一段完整交易：先登記不可變批次，再逐表累積，最後刪除明細。
// 只選雲端接收時間早於今天的連續列；跨日補傳以雲端入帳日統計今日供養，原背誦日期仍保留。
function formalOfferingSum(sh,width,col){return formal42Rows(sh,width).reduce((n,v)=>v[0]?formal42SafeAdd(n,v[col]):n,0);}
function formalOfferingLedgerTotal(sheets){return formal42SafeAdd(formalOfferingSum(sheets.personal,5,1),formalOfferingSum(sheets.ledger,10,4));}
function formal42SettleChunk(sheets,today=formalDay()){
  const ledger=sheets.ledger,props=formal42Props();let m=formal42Marker();
  if(!m){const size=ledger.getLastRow()-1;if(size<=0)return false;const limit=Math.min(size,6501),values=ledger.getRange(2,1,limit,10).getValues();let n=0;while(n<values.length&&formal42ReceivedDay(values[n][2])<today){if(n>=1500&&String(values[n][0])!==String(values[n-1][0]))break;n++;}if(!n)return false;if(n===limit&&size>limit&&String(ledger.getRange(n+2,1).getValue())===String(values[n-1][0]))throw new Error('單筆交易超出結算上限');m={id:Utilities.getUuid(),n,first:String(values[0][0]),last:String(values[n-1][0]),phase:'apply',spreadsheetId:sheets.ss.getId(),ledgerId:ledger.getSheetId(),beforeTotal:formalOfferingLedgerTotal(sheets),movingTotal:values.slice(0,n).reduce((a,v)=>formal42SafeAdd(a,v[4]),0)};props.setProperty(FORMAL42_PENDING,JSON.stringify(m));}
  if(m.spreadsheetId!==sheets.ss.getId()||m.ledgerId!==ledger.getSheetId())throw new Error('結算中明細工作表已被更換，停止以保護資料');
  const first=String(ledger.getRange(2,1).getValue()||'');
  if(m.phase==='deleting'&&first!==m.first){if(formalFindRows(ledger,1,m.first).length||formalFindRows(ledger,1,m.last).length)throw new Error('結算明細位置遭變更，停止');if(m.beforeTotal!==undefined&&formalOfferingLedgerTotal(sheets)!==m.beforeTotal)throw new Error('結算後福慧幣總額異常，停止發布');props.deleteProperty(FORMAL42_PENDING);return true;}
  if(first!==m.first||ledger.getLastRow()<m.n+1||String(ledger.getRange(m.n+1,1).getValue())!==m.last)throw new Error('結算中的明細遭變更，未刪除');
  if(m.phase==='apply'){
    const values=ledger.getRange(2,1,m.n,10).getValues(),persons=new Map(),classics=new Map(),receipts=new Map();
    const aliases=formal28ReceiptAliases(values);
    for(const v of values){const tx=String(v[0]||''),id=String(v[1]||''),coins=Number(v[4]),last=formal42Time(v[2]);if(!tx||!id||!Number.isSafeInteger(coins)||coins<=0)throw new Error('無效明細，未結算');
      if(!persons.has(id))persons.set(id,{coins:0,txs:new Set(),last:''});const p=persons.get(id);p.coins=formal42SafeAdd(p.coins,coins);p.txs.add(tx);if(last>p.last)p.last=last;
      if(!receipts.has(id))receipts.set(id,new Set());for(const b of formalParseArray(v[9]))receipts.get(id).add(b);if(aliases.has(tx))receipts.get(id).add(aliases.get(tx));
      if(String(v[5])!=='assistant'&&v[6]){const classic=String(v[6]),group=String(v[7]||''),start=formalScopeStart(v[8]),key=formal42Key(id,classic,group,start);if(!classics.has(key))classics.set(key,{id,classic,group,start,coins:0});const d=classics.get(key);d.coins=formal42SafeAdd(d.coins,coins);}
    }
    formal42ApplyTotals(sheets.personal,persons,m.id,'person');formal42ApplyTotals(sheets.classic,classics,m.id,'classic');formal42ApplyReceipts(sheets.snapshot,receipts);
    SpreadsheetApp.flush();m.phase='deleting';props.setProperty(FORMAL42_PENDING,JSON.stringify(m));
  }
  // 保留標題與至少一列空白；整段只刪除一次。若已刪但尚未清除標記，下次會辨識。
  if(m.beforeTotal!==undefined&&formalOfferingLedgerTotal(sheets)!==formal42SafeAdd(m.beforeTotal,m.movingTotal))throw new Error('結算前後核對不符，保留明細並停止發布');
  if(ledger.getMaxRows()<=m.n+1)ledger.insertRowsAfter(ledger.getMaxRows(),1);
  ledger.deleteRows(2,m.n);SpreadsheetApp.flush();if(m.beforeTotal!==undefined&&formalOfferingLedgerTotal(sheets)!==m.beforeTotal)throw new Error('結算後福慧幣總額異常，停止發布');props.deleteProperty(FORMAL42_PENDING);return true;
}
function formal42People(...args){return diag292Time("讀取排行榜帳號",()=>formal42People292Original(...args));}
function formal42People292Original(sheets){const out=new Map();for(const v of formal42Rows(sheets.profiles,12)){if(!v[0])continue;out.set(String(v[0]),{nickname:String(v[2]||''),className:String(v[3]||''),consent:v[4]===true||String(v[4]).toLowerCase()==='true'});}return out;}
function formal42Rank(map,people){return [...map].filter(([id,n])=>n>0&&people.get(id)?.consent).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,5).map(([id,coins])=>({nickname:people.get(id).nickname,className:people.get(id).className,coins}));}
function formal42MapFor(m,k){if(!m.has(k))m.set(k,new Map());return m.get(k);}
function formal42ComputeStats(...args){return diag292Time("計算排行榜統計",()=>formal42ComputeStats292Original(...args));}
function formal42ComputeStats292Original(personal,classic,ledger,day){
  const all=new Map(),daily=new Map(),byClassic=new Map(),byGroup=new Map();
  for(const v of personal)if(v[0])formal42Inc(all,String(v[0]),Number(v[1])||0);
  for(const v of classic)if(v[0]&&v[2])formal42Inc(formal42MapFor(byClassic,String(v[2])),String(v[1]),Number(v[5])||0);
  for(const v of ledger){if(!v[0])continue;const id=String(v[1]),coins=Number(v[4])||0,cl=String(v[6]||''),group=String(v[7]||''),isClassic=String(v[5])!=='assistant'&&!!cl;
    formal42Inc(all,id,coins);if(isClassic)formal42Inc(formal42MapFor(byClassic,cl),id,coins);
    if(formal42ReceivedDay(v[2])===day){formal42Inc(daily,id,coins);if(isClassic){formal42Inc(formal42MapFor(byGroup,formal42Key('group',cl,group)),id,coins);formal42Inc(formal42MapFor(byGroup,formalScopedGroupKey({classic:cl,group,start:formalScopeStart(v[8])})),id,coins);}}
  }
  return{all,daily,byClassic,byGroup};
}
function formal42BuildSnapshot(...args){return diag292Time("建立排行榜快照",()=>formal42BuildSnapshot292Original(...args));}
function formal42BuildSnapshot292Original(sheets,local=null){
  if(formal42Marker())throw new Error('結算中');const day=formalDay(),updated=new Date().toISOString(),revision=formalRevision(),people=formal42People(sheets),names=formal42Names(sheets.ss),x=formal42ComputeStats(formal42Rows(sheets.personal,5),formal42Rows(sheets.classic,7),formal42Rows(sheets.ledger,10),day),sum=m=>[...m.values()].reduce((a,b)=>formal42SafeAdd(a,b),0);
  const global={day,updated,people:x.daily.size,today:sum(x.daily),total:sum(x.all),todayTop3:formal42Rank(x.daily,people),totalTop3:formal42Rank(x.all,people)};
  const data=[[formal42Key('global'),JSON.stringify(global),updated,'']];
  for(const [cl,m] of x.byClassic)data.push([formal42Key('classic',cl),JSON.stringify({classicName:names.get(cl)||cl,total:sum(m),totalTop3:formal42Rank(m,people)}),updated,'']);
  const teams=formalScopeTeams(sheets.ss);
  for(const [key,m] of x.byGroup)data.push([key,JSON.stringify({today:sum(m),people:m.size,todayTop3:formal42Rank(m,people),teamName:teams.get(key)||''}),updated,'']);
  for(const [key,teamName] of teams)if(!x.byGroup.has(key))data.push([key,JSON.stringify({today:0,people:0,todayTop3:[],teamName}),updated,'']);
  const sh=sheets.snapshot,old=local&&Object.prototype.hasOwnProperty.call(local,'oldMeta')?local.oldMeta:formal42ReadMeta(sh),oldCount=old?old.count:Math.max(0,formal42LastColumnRow(sh,6)-2),meta={day,updated,revision,profileRevision:formal31ProfileRevision(),count:data.length,rankVersion:8};
  const values=[['__meta__',JSON.stringify(meta),updated,'正常'],...data];while(values.length<oldCount+1)values.push(['','','','']);
  formalGrow(sh,values.length+1);diag292Time("寫入排行榜快照及 flush",()=>{sh.getRange(2,6,values.length,4).setValues(values);SpreadsheetApp.flush();});if(local){local.rows=new Map(data.map(r=>[r[0],JSON.parse(r[1])]));local.names=names;}return meta;
}
function formal42ReadMeta(...args){return diag292Time("讀取快照版本",()=>formal42ReadMeta292Original(...args));}
function formal42ReadMeta292Original(sh){try{const a=sh.getRange(2,6,1,2).getValues()[0],m=JSON.parse(String(a[1]||''));return a[0]==='__meta__'&&Number.isInteger(m.count)&&m.count>=1?m:null;}catch(e){return null;}}
function formal42ReadRank(...args){return diag292Time("讀取排行榜快照",()=>formal42ReadRank292Original(...args));}
function formal42ReadRank292Original(sh,key,meta){const n=meta.count,range=sh.getRange(3,6,n,1),r=range.createTextFinder(key).matchEntireCell(true).matchCase(true).useRegularExpression(false).findNext();if(!r)return null;return JSON.parse(String(sh.getRange(r.getRow(),7).getValue()));}
function formal42LiveClassicRanking(sheets,scope,day=formalDay()){
  const updated=new Date().toISOString(),people=formal42People(sheets),names=formal42Names(sheets.ss),sum=m=>[...m.values()].reduce((a,b)=>formal42SafeAdd(a,b),0);
  const x=formal42ComputeStats(formal42Rows(sheets.personal,5),formal42Rows(sheets.classic,7),formal42Rows(sheets.ledger,10),day);
  const groupKey=formalScopedGroupKey(scope),group=x.byGroup.get(groupKey)||new Map(),globalTotalTop3=formal42Rank(x.all,people);
  return {day,updated,scope:'classic',classicName:names.get(scope.classic)||scope.classic,groupName:scope.group||'未指定群組',teamName:formalScopeTeams(sheets.ss).get(groupKey)||'',todayTop3:formal42Rank(group,people),totalTop3:globalTotalTop3,globalTotalTop3,top3:formal42Rank(group,people),people:group.size,today:sum(group),total:sum(x.all)};
}
function formalAccountLookup(sheets,id){
  const account=formalAccount(sheets.profiles,id);
  if(!account)return{success:false,code:'notfound'};
  const day=formalDay(),overallScope={source:'all',classic:'',group:''};
  const overallP=formalPersonal(sheets,id,day,overallScope,false),profile=formalPublicProfile(account,overallP),personal=formal316Personal(overallP,overallScope);
  const names=formal42Names(sheets.ss),teams=formalScopeTeams(sheets.ss),scopes=new Map();
  for(const v of formal42Rows(sheets.classic,7)){
    if(String(v[1])!==id)continue;
    const classic=String(v[2]||'').trim(),group=String(v[3]||'').trim(),start=formalScopeStart(v[4]).trim();
    if(!classic||!group)continue;
    const scope={source:'full',classic,group,start};
    scopes.set(formalScopedGroupKey(scope),scope);
  }
  for(const v of formal42Rows(sheets.ledger,10)){
    if(String(v[1])!==id||String(v[5])==='assistant')continue;
    const classic=String(v[6]||'').trim(),group=String(v[7]||'').trim(),start=formalScopeStart(v[8]);
    if(!classic||!group)continue;
    const scope={source:'full',classic,group,start};
    scopes.set(formalScopedGroupKey(scope),scope);
  }
  const results=[];
  for(const scope of scopes.values()){
    const ranking=formal42LiveClassicRanking(sheets,scope,day),scopePersonal=formal316Personal(formalPersonal(sheets,id,day,scope,false),scope),key=formalScopedGroupKey(scope);
    results.push({
      classic:scope.classic,
      classicName:ranking.classicName||names.get(scope.classic)||scope.classic,
      group:scope.group,
      groupName:scope.group,
      start:scope.start||'',
      teamName:ranking.teamName||teams.get(key)||'',
      personal:scopePersonal,
      ranking,
      todayTop3:ranking.todayTop3||[],
      totalTop3:ranking.totalTop3||[]
    });
  }
  results.sort((a,b)=>(b.start||'').localeCompare(a.start||'')||(a.classicName+a.groupName).localeCompare(b.classicName+a.groupName));
  return{success:true,id,profile,personal,scopes:results};
}

function formalRankSnapshot(...args){return diag292Time("排行榜完整處理",()=>formalRankSnapshot292Original(...args));}
function formalRankSnapshot292Original(sheets,scope,forceIfEmpty=false,liveClassic=false,context=null){
  const lock=LockService.getScriptLock();let got=false;try{got=diag292Time("排行榜全域鎖等待",()=>lock.tryLock(3000));if(!got||formal42Marker())return null;
    const day=formalDay(),revision=formalRevision();
    // Reconcile personal data under the same ranking lock if a transaction intervened.
    if(context&&(context.day!==day||context.revision!==revision))context.result.personal=formal316Personal(formalPersonal(sheets,context.id,day,scope,false),scope);
    const local={};let m=formal42ReadMeta(sheets.snapshot);local.oldMeta=m;
    const age=m?Date.now()-Date.parse(m.updated):Infinity;
    // Shared snapshot for all three programs. Account/profile edits invalidate immediately.
    const reusable=!!m&&m.rankVersion===8&&m.day===day&&m.revision===revision&&m.profileRevision===formal31ProfileRevision()&&Number.isFinite(age)&&age>=0&&age<FORMAL31_RANK_TTL_MS;
    if(!reusable)m=formal42BuildSnapshot(sheets,local);
    else diag292Time('共用排行榜快照命中',()=>{if(m.count<=FORMAL31_BATCH_LIMIT){const rows=sheets.snapshot.getRange(3,6,m.count,2).getValues();local.rows=new Map(rows.map(r=>[String(r[0]),JSON.parse(String(r[1]))]));}});
    const read=key=>local.rows?local.rows.get(key)||null:formal42ReadRank(sheets.snapshot,key,m);
    let g=read(formal42Key('global'));if(!g)return null;
    if(scope.source==='assistant'||scope.source==='all')return{...g,snapshotReused:reusable,globalTotalTop3:g.totalTop3||[],top3:g.todayTop3,scope:'global'};
    // Global and group lists come from the same revision of the snapshot.
    let cl=read(formal42Key('classic',scope.classic)),group=read(formalScopedGroupKey(scope));
    return{day:m.day,updated:m.updated,snapshotReused:reusable,scope:'classic',classicName:cl?.classicName||(local.names||formal42Names(sheets.ss)).get(scope.classic)||scope.classic,groupName:scope.group||'未指定群組',teamName:group?.teamName||'',todayTop3:group?.todayTop3||[],totalTop3:g.totalTop3||[],globalTotalTop3:g.totalTop3||[],top3:group?.todayTop3||[],people:group?.people||0,today:group?.today||0,total:g.total||0};
  }finally{if(got)diag292Time("釋放排行榜全域鎖",()=>lock.releaseLock());}
}
function formal42Dormancy(sheets,today){
  if(formal42Props().getProperty(FORMAL42_DORMANCY_DAY)===today)return;
  const recent=new Map();for(const v of formal42Rows(sheets.personal,5))if(v[0]&&v[3])recent.set(String(v[0]),formal42Time(v[3]));for(const v of formal42Rows(sheets.ledger,10)){if(!v[0])continue;const id=String(v[1]),t=formal42Time(v[2]);if(t>(recent.get(id)||''))recent.set(id,t);}
  const rows=formal42Rows(sheets.profiles,12),now=Date.now(),vals=rows.map(v=>{if(!v[0])return['',''];const last=recent.get(String(v[0]))||'',base=last||formal42Time(v[5]);return[last,base&&now-Date.parse(base)>=180*86400000?'休眠':'正常'];});
  if(vals.length)sheets.profiles.getRange(2,11,vals.length,2).setValues(vals);SpreadsheetApp.flush();formal42Props().setProperty(FORMAL42_DORMANCY_DAY,today);
}
// Apps Script 時間觸發器非準點；每30分鐘檢查，台灣時間2點起處理前日明細。
// 每段釋放鎖，讓其他供養有機會進入；中斷時由下一次維護續跑。
function formal42RunMaintenance(force){
  const deadline=Date.now()+150000,today=formalDay(),hour=Number(Utilities.formatDate(new Date(),'Asia/Taipei','H'));let complete=false;
  if(force||hour>=2||formal42Marker())while(Date.now()<deadline){const lock=LockService.getScriptLock();if(!lock.tryLock(3000))break;try{const s=formalSheets();if(!formal42SettleChunk(s,today)){complete=true;break;}}finally{lock.releaseLock();}}
  const lock=LockService.getScriptLock();if(!lock.tryLock(3000))return;try{const s=formalSheets();if(!formal42Marker()){if(complete)formal42Dormancy(s,today);formal42BuildSnapshot(s);}}finally{lock.releaseLock();}
}
function formal42Maintenance(){formal42RunMaintenance(false);}
function settleFormalDaily(){formal42RunMaintenance(true);console.log('已執行前日明細結算檢查；大量資料若尚未完成，定時維護將繼續。');}
function refreshFormalRankings(){const lock=LockService.getScriptLock();lock.waitLock(15000);try{formal42BuildSnapshot(formalSheets());}finally{lock.releaseLock();}}

// V02.8.9.2: opt-in timing only; no credentials or ledger values in trace.
let diag292 = null;
function diag292Time(label, fn){
  if(!diag292)return fn();
  const t=Date.now();try{return fn();}finally{diag292.events.push({stage:label,at_ms:Date.now()-diag292.start,duration_ms:Date.now()-t});}
}
function doPost(e){
  // All ordinary requests retain original response and execution path.
  let enabled=false;try{const b=e&&e.postData&&e.postData.contents;if(b&&b.length<=700000)enabled=JSON.parse(b).diagnostic292===true;}catch(_){}
  if(!enabled)return doPost292Original(e);
  diag292={start:Date.now(),events:[],authorized:false};
  try{
    const output=doPost292Original(e);
    const result=JSON.parse(output.getContent());
    if(!diag292.authorized)return output;
    result.cloud_diagnostic={version:'V3.1.6',total_ms:Date.now()-diag292.start,events:diag292.events};
    return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
  }finally{diag292=null;}
}
function formal316Personal(p,scope){return {today:p.today,assistantToday:p.assistantToday,globalToday:p.globalToday,groupToday:p.groupToday,total:p.total,scope:scope.source==='assistant'?'assistant':scope.source==='all'?'global':'classic'};}
function doPost292Original(e){
  let req;try{const body=e&&e.postData&&e.postData.contents;if(!body||body.length>700000)return formalResponse({success:false,code:'request'});req=JSON.parse(body);}catch(err){return formalResponse({success:false,code:'request'});}
  const action=String(req?.action||''),rawId=String(req?.id||''),id=action==='accountLookup'?rawId.trim().toUpperCase():rawId,secret=String(req?.secret||'');
  if(action==='accountLookup'){
    if(!/^BS[0-9]{6}$/.test(id)&&!/^BS[0-9A-F]{12}$/.test(id))return formalResponse({success:false,code:'request'});
    const lookupLock=LockService.getScriptLock();let lookupAcquired=false;
    try{
      lookupAcquired=lookupLock.tryLock(8000);
      if(!lookupAcquired)return formalResponse({success:false,code:'busy'});
      const lookupSheets=formalSheets();
      if(formal42Marker())return formalResponse({success:false,code:'busy'});
      return formalResponse(formalAccountLookup(lookupSheets,id));
    }catch(err){
      console.error('唯讀帳號排行榜查詢失敗：'+String(err&&err.message||err));
      return formalResponse({success:false,code:'server'});
    }finally{
      if(lookupAcquired)lookupLock.releaseLock();
    }
  }
  const short=/^BS[0-9]{6}$/.test(id)&&/^[A-HJ-NP-Z2-9]{6}$/.test(secret),legacy=/^BS[0-9A-F]{12}$/.test(id)&&/^[0-9a-f]{32}$/.test(secret);
  if(!['register','login','update','offer','rank'].includes(action)||(!short&&!legacy))return formalResponse({success:false,code:'request'});
  const lock=LockService.getScriptLock();let acquired=false,result,sheets,scope,rankFresh=false,rankContext=null;
  try{
    acquired=diag292Time("供養／帳號全域鎖等待",()=>lock.tryLock(8000));if(!acquired)return formalResponse({success:false,code:'busy'});
    sheets=formalSheets();if(formal42Marker())return formalResponse({success:false,code:'busy'});scope=formal42Scope(req);let account=formalAccount(sheets.profiles,id);
    if(action==='register'&&!account&&legacy)return formalResponse({success:false,code:'upgrade'});
    const hash=short?formalShortHash(id,secret):formalHash(id,secret);
    // 每一現有短帳號的錯誤次數保存在試算表，跨裝置、重部署不會消失。
    if(account&&short){
      const sh=sheets.profiles,range=sh.getRange(account.row,8,1,2),v=[account.authFailures,account.authUntil],now=Date.now();
      const until=Number(v[1])||0,failures=until>now?(Number(v[0])||0):0;
      if(failures>=5)return formalResponse({success:false,code:'rate'});
      if(!formalEqual(account.hash,hash)){
        range.setValues([[failures+1,until>now?until:now+15*60*1000]]);SpreadsheetApp.flush();
        return formalResponse({success:false,code:failures+1>=5?'rate':action==='register'?'collision':'auth'});
      }
      if(failures||until)range.setValues([[0,0]]);
    }
    if(action==='register'){
      if(account&&!formalEqual(account.hash,hash))return formalResponse({success:false,code:'collision'});
      if(!account){const f=formalProfileFields(req),now=new Date();sheets.profiles.appendRow([id,hash,formalSafeText(f.nickname),formalSafeText(f.className),f.consent,now,now,0,0,'一般','','正常']);sheets.profiles.getRange(sheets.profiles.getLastRow(),10).setDataValidation(formalRoleValidation());SpreadsheetApp.flush();account=formalAccount(sheets.profiles,id);}
    }else if(!account||!formalEqual(account.hash,hash))return formalResponse({success:false,code:'auth'});
    if(diag292)diag292.authorized=account?.demo===true;
    if(action==='update'){
      const f=formalProfileFields(req);formal42Props().setProperty(FORMAL31_PROFILE_REVISION,Utilities.getUuid());sheets.profiles.getRange(account.row,3,1,3).setValues([[formalSafeText(f.nickname),formalSafeText(f.className),f.consent]]);sheets.profiles.getRange(account.row,7).setValue(new Date());
      PropertiesService.getScriptProperties().setProperty(FORMAL_REVISION_KEY,Utilities.getUuid());SpreadsheetApp.flush();account={...account,...f};
    }
    const transactionDay=formalDay(),p=formalPersonal(sheets,id,transactionDay,scope,action==='offer');
    if(action==='rank'){rankFresh=true;result={success:true,profile:formalPublicProfile(account,p),personal:formal316Personal(p,scope)};}else{
    if(action!=='offer')return formalResponse({success:true,accepted:Array.isArray(req.receiptIds)?req.receiptIds.filter(x=>typeof x==='string'&&/^[0-9a-f]{32}$/.test(x)&&p.accepted.has(x)):[],profile:formalPublicProfile(account,p),personal:formal316Personal(p,scope)});
    const empty=Array.isArray(req.batches)&&req.batches.length===0;
    if(empty&&!account.demo)return formalResponse({success:true,status:'below',accepted:[],profile:formalPublicProfile(account,p),personal:formal316Personal(p,scope)});
    const batches=empty?[]:diag292Time("驗證供養批次",()=>formalValidateBatches(req.batches,transactionDay)),already=batches.filter(b=>p.accepted.has(b.id)),fresh=batches.filter(b=>!p.accepted.has(b.id));
    const rows=formalAggregate(fresh.flatMap(b=>b.rows)),amount=rows.reduce((n,r)=>n+r.coins,0),accepted=already.map(b=>b.id);
    const kinds=new Set(rows.map(r=>r.source));
    const actual=[...kinds][0];const program=actual==='full'?'learn':actual==='assistant'?'check':actual==='green'?'green':null;
    const offerSource=String(req.offerSource||(actual==='assistant'?'assistant':'learn'));
    if(kinds.size>1||(fresh.length&&(!program||!((actual==='assistant'&&['assistant','check'].includes(offerSource))||(actual==='full'&&offerSource==='learn')||(actual==='green'&&['learn','green'].includes(offerSource))))))return formalResponse({success:false,code:'mixed_sources'});
    if(scope.start!==undefined&&['full','green'].includes(scope.source)&&rows.some(r=>r.source!==scope.source||r.classic!==scope.classic||r.group!==scope.group||r.start!==scope.start))return formalResponse({success:false,code:'mixed_scope'});
    if(fresh.length&&!account.demo&&amount<formalThreshold(p.programOfferingCounts[program]))return formalResponse({success:true,status:'below',accepted,profile:formalPublicProfile(account,p),personal:formal316Personal(p,scope)});
    if(fresh.length){
      const ids=fresh.map(b=>b.id),suffix=Utilities.getUuid().replace(/-/g,''),markers=program==='check'?['A:'+suffix]:['L:'+suffix,(program==='green'?'G:':'F:')+suffix],idsJson=JSON.stringify([...ids,...markers]);if(idsJson.length>49000||!Number.isSafeInteger(amount))return formalResponse({success:false,code:'batch_size'});
      const tx=Utilities.getUuid(),now=new Date(),first=sheets.ledger.getLastRow()+1;
      const vals=rows.map((r,i)=>[tx,id,now,r.date,r.coins,r.source,formalSafeText(r.classic),formalSafeText(r.group),formalSafeText(r.start),i===0?idsJson:'']);
      formalGrow(sheets.ledger,first+vals.length-1);diag292Time("寫入供養明細及 flush",()=>{sheets.ledger.getRange(first,1,vals.length,10).setValues(vals);SpreadsheetApp.flush();});
      accepted.push(...ids);for(const b of ids)p.accepted.add(b);p.count++;for(const marker of markers)p.accepted.add(marker);formal28RefreshCounts(p);p.total=formal42SafeAdd(p.total,amount);p.today=formal42SafeAdd(p.today,vals.filter(v=>formal42ReceivedDay(v[2])===p.day&&formal42InScope(v,scope)).reduce((n,v)=>n+Number(v[4]),0));
      p.globalToday=formal42SafeAdd(p.globalToday,vals.filter(v=>formal42ReceivedDay(v[2])===p.day).reduce((n,v)=>n+Number(v[4]),0));
      p.groupToday=formal42SafeAdd(p.groupToday,vals.filter(v=>formal42ReceivedDay(v[2])===p.day&&formal316InGroup(v,scope)).reduce((n,v)=>n+Number(v[4]),0));
      p.assistantToday=formal42SafeAdd(p.assistantToday,vals.filter(v=>formal42ReceivedDay(v[2])===p.day&&String(v[5])==='assistant').reduce((n,v)=>n+Number(v[4]),0));
      formal42Props().setProperty(FORMAL_REVISION_KEY,Utilities.getUuid());
      rankFresh=true;
      try{diag292Time("寫入帳號活動及 flush",()=>{sheets.profiles.getRange(account.row,11,1,2).setValues([[now,'正常']]);SpreadsheetApp.flush();});}catch(e){console.warn('帳號活動時間將於每日維護補正');}
    }
    if(accepted.length)rankFresh=true;
    result={success:true,status:'ok',creditedCoins:amount,previouslyAccepted:already.length,demoView:empty,accepted,profile:formalPublicProfile(account,p),personal:formal316Personal(p,scope)};
    }
    rankContext={id,day:transactionDay,revision:formalRevision(),result};
  }catch(err){console.error('正式供養處理失敗：'+String(err&&err.message||err));return formalResponse({success:false,code:'server'});}
  finally{if(acquired)diag292Time("釋放供養／帳號全域鎖",()=>lock.releaseLock());}
  try{result.ranking=formalRankSnapshot(sheets,scope,rankFresh,rankFresh&&scope.source!=='assistant'&&scope.source!=='all',rankContext);}catch(err){console.error('正式排行榜暫缺：'+String(err&&err.message||err));result.ranking=null;}
  return formalResponse(result);
}
/** 正式資料結業：只建立經典／群組報表，不刪除正式帳本。 */
function formal42ClassicTotals(s){
  const map=new Map();const add=(id,classic,group,start,n)=>{if(!classic)return;const key=formal42Key(id,classic,group,start);if(!map.has(key))map.set(key,{id,classic,group,start,coins:0});const d=map.get(key);d.coins=formal42SafeAdd(d.coins,n);};
  for(const v of formal42Rows(s.classic,7))if(v[0])add(String(v[1]),String(v[2]),String(v[3]||''),formalScopeStart(v[4]),Number(v[5])||0);
  for(const v of formal42Rows(s.ledger,10))if(v[0]&&String(v[5])!=='assistant')add(String(v[1]),String(v[6]||''),String(v[7]||''),formalScopeStart(v[8]),Number(v[4])||0);
  return [...map.values()];
}
function showFormalGraduationDialog(){
  const ui=SpreadsheetApp.getUi(),lock=LockService.getScriptLock();let combos=new Map();lock.waitLock(15000);
  try{if(formal42Marker())throw new Error('每日結算尚未完成，請稍後製表');for(const r of formal42ClassicTotals(formalSheets()))combos.set(formal42Key(r.classic,r.group),[r.classic,r.group]);}finally{lock.releaseLock();}
  if(!combos.size){ui.alert('目前沒有依經典分類的正式供養紀錄');return;}
  const choices=[...combos.values()].sort((a,b)=>a.join(' ').localeCompare(b.join(' '),'zh-TW'));
  const encoded=JSON.stringify(choices).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  const html=HtmlService.createHtmlOutput(`<!doctype html><html><head><base target="_top"><style>body{font-family:sans-serif;padding:18px;color:#194f2c}select,button{width:100%;font-size:18px;padding:10px;margin:8px 0}button{background:#286749;color:#fff;border:0;border-radius:8px}p{line-height:1.5}</style></head><body><h2>正式供養・結業製表</h2><p>選擇經典及群組。只建立封存報表，不扣除任何個人或全球福慧幣。</p><select id="choice"></select><button id="go">建立結業報表</button><p id="msg"></p><script>const choices=${encoded};const el=document.getElementById('choice');choices.forEach((a,i)=>{const o=document.createElement('option');o.value=i;o.textContent=a[0]+' ／ '+(a[1]||'未指定群組');el.append(o)});document.getElementById('go').onclick=()=>{const b=document.getElementById('go');b.disabled=true;const a=choices[Number(el.value)];document.getElementById('msg').textContent='製表中…';google.script.run.withSuccessHandler(m=>{document.getElementById('msg').textContent=m;b.disabled=false}).withFailureHandler(()=>{document.getElementById('msg').textContent='製表失敗，請稍後再試';b.disabled=false}).exportFormalGraduation(a[0],a[1]);};</script></body></html>`).setWidth(520).setHeight(350);ui.showModalDialog(html,'正式供養結業');
}
function exportFormalGraduation(classic,group){
  const active=SpreadsheetApp.getActiveSpreadsheet();if(!active)throw new Error('請由試算表管理介面操作');
  const lock=LockService.getScriptLock();lock.waitLock(15000);
  try{if(formal42Marker())throw new Error('每日結算尚未完成，請稍後製表');const s=formalSheets(),people=formal42People(s),rows=[];
    for(const d of formal42ClassicTotals(s)){if(d.classic!==String(classic)||d.group!==String(group||''))continue;const p=people.get(d.id)||{};rows.push([d.id,formalSafeText(p.nickname),formalSafeText(p.className),formalSafeText(d.classic),formalSafeText(d.group),formalSafeText(d.start),d.coins]);}
    if(!rows.length)throw new Error('找不到對應經典及群組');rows.sort((a,b)=>b[6]-a[6]||a[0].localeCompare(b[0]));const base=('正式封存_'+classic+'_'+(group||'無群組')+'_'+formalDay()).replace(/[\[\]:*?\/\\]/g,'_').slice(0,90);let name=base,k=1;while(s.ss.getSheetByName(name))name=base+'_'+k++;
    const sh=s.ss.insertSheet(name);formalGrow(sh,rows.length+1);sh.getRange(1,1,1,7).setValues([['個人ID','目前精進暱稱','目前真實班級','經典ID','群組名稱','開始日','累積福慧幣']]).setFontWeight('bold').setBackground('#DCEFDc');sh.getRange(2,1,rows.length,7).setValues(rows);sh.setFrozenRows(1);return '已建立 '+name+'（'+rows.length+' 筆累積成果）；個人及全球總數未刪除。';
  }finally{lock.releaseLock();}
}
// V4.3.1 不提供會清除正式資料的測試歸零按鍵；日常維護只刪已確認結算的舊明細。
