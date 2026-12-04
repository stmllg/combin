/* COMBIN V02.8.5 — shared offering presentation and first-use gate. */
(function(){'use strict';
const $=id=>document.getElementById(id),check=!!$('co-dialog');
const style=document.createElement('style');style.textContent=`
.c84-surface{background:#f3f0e4!important;color:#345740!important;box-sizing:border-box!important;font-family:system-ui,"Microsoft JhengHei",sans-serif!important;}
#offering-modal-overlay .offering-card,#leaderboard-modal-overlay .leaderboard-card,#co-dialog{width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;margin:0!important;border:0!important;border-radius:0!important;padding:max(5px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(5px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left))!important;overflow:auto!important;box-sizing:border-box!important;gap:4px!important;}
#co-dialog{position:fixed!important;inset:0!important;width:100vw!important;height:100dvh!important;text-align:center;}
#co-dialog[open]{display:flex;flex-direction:column;}
#offering-modal-overlay,#leaderboard-modal-overlay{padding:0!important;background:#f3f0e4!important;}
.c84-entry{flex:1;min-height:0;display:flex!important;flex-direction:column;justify-content:space-between!important;gap:.28em!important;font-size:var(--entry-size,20px)!important;line-height:1.15!important;}
.c84-entry[hidden],.c84-grid[hidden],.c84-success[hidden]{display:none!important;}
.c84-entry-title,.c84-entry-title strong{font-size:1.12em!important;font-weight:800!important;color:#80632c!important;text-align:center;justify-content:center!important;line-height:1.15!important;}
.c84-user{display:flex!important;justify-content:space-between!important;align-items:center;gap:.35em!important;flex-wrap:wrap!important;}
.c84-user button{font-size:1em!important;line-height:1.2!important;min-height:0!important;padding:.25em .45em!important;max-width:100%;}
.c84-identity{background:transparent!important;border:0!important;color:#345740!important;text-align:left;white-space:normal!important;overflow-wrap:anywhere!important;}
.c84-count{flex:1;min-height:0;display:flex!important;flex-direction:column!important;justify-content:center!important;align-items:center!important;text-align:center!important;gap:.2em!important;background:#fffdf6!important;border:1px solid #cdbd98!important;border-radius:10px;padding:.25em!important;width:100%!important;max-width:none!important;box-sizing:border-box!important;font-size:1em!important;}
.c84-count section{border:0!important;background:none!important;width:100%!important;padding:0!important;font-size:inherit!important;}
.c84-count strong,.c84-count b{display:block!important;font-size:2.35em!important;line-height:1.1!important;color:#80632c!important;margin:.1em 0!important;}
.c84-threshold{font-size:.78em!important;color:#345740!important;}
.c84-actions{display:grid!important;grid-template-columns:1fr 1fr!important;gap:.35em!important;width:100%!important;max-width:none!important;margin:0!important;align-self:stretch!important;}
.c84-actions button,.c84-main,.c84-light{font-family:inherit!important;font-size:1.05em!important;font-weight:800!important;border-radius:9px!important;min-height:0!important;padding:.4em .5em!important;line-height:1.1!important;}
.c84-main{background:#355d46!important;color:white!important;border:1px solid #355d46!important;}
.c84-light{background:#f8fcf5!important;color:#345740!important;border:1px solid #8ba38c!important;}
.c84-entry [role=status],#co-message{font-size:.75em!important;margin:0!important;line-height:1.2!important;min-height:0!important;white-space:normal!important;}
.c84-entry [role=status]:empty,#co-message:empty,#co-rank-time:empty,.of-result-status:empty{display:none!important;}
.c84-head{display:flex!important;flex-wrap:nowrap!important;align-items:center!important;justify-content:space-between!important;gap:.35em!important;white-space:nowrap!important;min-height:0!important;flex:0 0 auto!important;background:transparent!important;font-size:var(--header-size,16px)!important;line-height:1.1!important;margin:0!important;}
.c84-head[hidden]{display:none!important;}
.c84-head>*{font-size:1em!important;font-weight:800!important;white-space:nowrap!important;flex:0 0 auto!important;overflow:visible!important;text-overflow:clip!important;min-width:0!important;line-height:1.1!important;}
.c84-head b{font-size:inherit!important;font-weight:inherit!important;display:inline!important;margin:0!important;}
.c84-head>*:first-child{color:#80632c!important;}.c84-head>*:nth-child(2){color:#8c3346!important;}.c84-head button{padding:.32em .48em!important;min-height:0!important;background:#355d46!important;color:white!important;border:0!important;border-radius:7px!important;}
.c84-success{display:flex!important;flex-direction:column!important;flex:1;min-height:0;gap:4px;}
#co-result{flex:1;min-height:0;display:flex;flex-direction:column;}#co-result[hidden]{display:none!important;}
.c84-grid{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;min-height:0!important;flex:1!important;gap:4px!important;font-size:var(--grid-size,16px)!important;}
.c84-grid section{background:#fffdf6!important;border:1px solid #cdbd98!important;border-radius:8px!important;color:#345740!important;padding:.22em!important;min-height:0!important;min-width:0!important;display:flex!important;flex-direction:column!important;gap:.14em!important;text-align:center;overflow:hidden!important;}
.c84-grid h2,.c84-grid h3{font-size:1em!important;font-weight:800!important;line-height:1.15!important;margin:0!important;padding:0 0 .14em!important;white-space:nowrap!important;border-bottom:1px solid #d3c5a3!important;color:#345740!important;}
.c84-grid .of-stat-pair,.c84-grid section>p{flex:1;min-height:0;display:flex!important;flex-direction:column;justify-content:center;align-items:center;font-size:.9em!important;line-height:1.1!important;gap:0!important;margin:0!important;}
.c84-grid .of-stat-pair span{font-size:1em!important;}.c84-grid .of-stat-pair b,.c84-grid section>p b{font-size:1.65em!important;color:#80632c!important;line-height:1.04!important;margin:0!important;white-space:nowrap!important;}
.c84-grid .ach-stack{flex:1;min-height:0;--ach-size:clamp(10px,3.5dvh,25px);padding:0!important;gap:1px!important;}
.c84-grid .ach-row{min-height:0!important;flex:1;}.c84-grid .ach-icon{height:min(var(--ach-size),100%)!important;}
.c84-grid #today-rank-list,.c84-grid #total-rank-list,.c84-grid #co-today-rank,.c84-grid #co-total-rank{display:grid!important;grid-template-rows:repeat(5,minmax(0,1fr))!important;flex:1!important;min-height:0!important;gap:0!important;}
.c84-grid .of-rank-item,.c84-grid .co-rank{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:.18em!important;padding:0!important;min-height:0!important;min-width:0!important;font-size:1em!important;line-height:1.05!important;border-color:#ded7c4!important;}
:is(#leaderboard-modal-overlay,#co-dialog) .c84-grid .of-rank-name,:is(#leaderboard-modal-overlay,#co-dialog) .c84-grid .of-rank-count,:is(#leaderboard-modal-overlay,#co-dialog) .c84-grid .co-rank span,:is(#leaderboard-modal-overlay,#co-dialog) .c84-grid .co-rank b{font-size:inherit!important;font-weight:800!important;line-height:1.05!important;white-space:nowrap!important;max-width:none!important;margin:0!important;}
.c84-grid .of-rank-name,.c84-grid .co-rank span{color:#345740!important;flex:1;min-width:0;text-align:left!important;overflow:visible!important;text-overflow:clip!important;}
.c84-grid .of-rank-count,.c84-grid .co-rank b{color:#80632c!important;flex:none;overflow:visible!important;text-overflow:clip!important;}
.c84-foot{flex:0 0 auto!important;min-height:0!important;margin:0!important;gap:0!important;padding:0!important;}
.c84-foot:has(>span:empty):not(:has(button)){display:none!important;}
#co-dialog #co-header{font-size:1.12em!important;}#co-dialog #co-message{flex:none;}
#co-dialog #co-account{flex:1;overflow:auto;}
#co-account-card,#of-account-card{width:100%!important;background:#355d46!important;color:white!important;font-weight:800!important;order:-1;}
#c84-welcome{position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;border:0;padding:max(6px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(6px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));box-sizing:border-box;background:#f3f0e4;color:#345740;overflow:auto;font:700 var(--welcome-size,18px)/1.25 system-ui,"Microsoft JhengHei",sans-serif;}
#c84-welcome::backdrop{background:#f3f0e4;}#c84-welcome .c84-welcome-inner{display:flex;flex-direction:column;gap:.35em;min-height:100%;}#c84-welcome h1{font-size:1.3em;line-height:1.15;margin:0;text-align:center;color:#80632c;}#c84-welcome p{font-size:1em;margin:0;padding:.26em 0;border-bottom:1px solid #d4ccb2;}#c84-welcome article{flex:1;display:flex;flex-direction:column;justify-content:space-evenly;border:1px solid #cdbd98;border-radius:10px;padding:.3em .5em;background:#fffdf6;}#c84-welcome button{font-family:inherit;font-weight:800;font-size:1.05em;line-height:1.1;min-height:0;padding:.4em;border-radius:8px;white-space:normal;}#c84-welcome .c84-save{width:100%;}#c84-welcome [role=status]{font-size:.85em;color:#9b382a;}#c84-welcome [role=status]:empty{display:none;}

/* V02.8.5: natural-height rows; never shrink a text box below its contents. */
:is(#offering-modal-overlay,#co-dialog) .c84-entry:not([hidden]){display:flex!important;flex:1 0 auto!important;min-height:min-content!important;justify-content:flex-start!important;gap:.16em!important;align-items:stretch!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry>*{position:static!important;float:none!important;transform:none!important;flex:0 0 auto!important;min-width:0!important;max-width:100%!important;margin:0!important;box-sizing:border-box!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry .c84-count{flex:1 0 auto!important;min-height:min-content!important;max-height:none!important;display:flex!important;flex-direction:column!important;gap:.12em!important;padding:.16em!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-count>*{position:static!important;transform:none!important;flex:0 0 auto!important;max-width:100%!important;min-height:min-content!important;margin:0!important;line-height:1.32!important;overflow-wrap:anywhere!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-count section{display:flex!important;flex-direction:column!important;align-items:center!important;gap:.12em!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-count strong,:is(#offering-modal-overlay,#co-dialog) .c84-count b{font-size:1.95em!important;line-height:1.32!important;display:block!important;position:static!important;margin:0!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry .c84-entry-title,:is(#offering-modal-overlay,#co-dialog) .c84-entry .c84-entry-title strong{font-size:1.08em!important;line-height:1.32!important;white-space:normal!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry .c84-user{justify-content:center!important;min-height:min-content!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry button{font-size:1em!important;line-height:1.15!important;padding:.24em .35em!important;min-height:0!important;height:auto!important;max-height:none!important;white-space:normal!important;overflow-wrap:anywhere!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry .c84-actions{gap:.28em!important;flex:0 0 auto!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry [hidden]{display:none!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry [role=status]:empty{display:none!important;}
#co-dialog #co-entry .c84-count section{padding:0!important;border:0!important;}
#co-dialog #co-entry #co-identity{margin:0!important;}
#co-dialog #co-entry .c84-actions button{margin:0!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry-title strong{font-size:1em!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry .c84-count .c84-threshold{font-size:.85em!important;line-height:1.32!important;}
#co-dialog #co-message{font-size:var(--entry-size,16px)!important;line-height:1.15!important;flex:0 0 auto!important;margin:0!important;}

/* V3.1.6: confirmed landscape ranking layout only. */
.c84-head:has(.v316-today)>.of-id,.c84-head.co-success-header:has(.v316-today)>strong:first-child{display:none!important}
.c84-head .v316-today{color:#80632c!important}
.c84-head [data-ofdiag291]{background:#405747!important;border-color:#405747!important;color:white!important}
.v316-grid .of-rank-item,.v316-grid .co-rank{display:grid!important;grid-template-columns:auto minmax(0,1fr) auto;gap:3px!important;align-items:center!important;overflow:hidden;box-sizing:border-box}
#co-dialog .v316-grid .co-rank .v316-rank-no,#co-dialog .v316-grid .co-rank .v316-coins{line-height:1.36!important;overflow:hidden!important;font-variant-numeric:tabular-nums;letter-spacing:0!important}
#co-dialog .v316-grid .co-rank .v316-coins{font-weight:900!important}
.v316-grid .v316-class[hidden]{display:none!important}
.v316-grid .v316-who{min-width:0;display:flex;flex-direction:column;justify-content:center;overflow:hidden;text-align:left;line-height:1.05}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .v316-rank-no,:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .v316-name,:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .v316-class,:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .v316-coins{font-size:var(--v316-font,12px)!important;line-height:1.36!important;white-space:nowrap!important;max-width:none!important;min-width:0!important;margin:0!important;display:block!important;flex:none!important;overflow:hidden!important;text-overflow:clip!important;font-variant-numeric:tabular-nums;letter-spacing:0!important;width:auto!important}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .v316-name{font-weight:900!important;color:#405747!important}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .v316-class{font-weight:650!important;color:#52735d!important}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .v316-rank-no{color:#405747!important;text-align:left!important}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .v316-coins{color:#80632c!important;font-weight:900!important;text-align:right!important}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid section:first-child .of-stat-pair,:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid section:first-child>p{flex:0 0 auto!important;gap:0!important;line-height:1.05!important}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid section:first-child .of-stat-pair b,:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid section:first-child>p b{font-size:var(--v316-font,1.65em)!important;line-height:1.36!important;white-space:nowrap!important;max-width:none!important;overflow:visible!important;letter-spacing:0!important}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .ach-stack{flex:1!important;display:grid!important;grid-template-rows:repeat(4,minmax(0,1fr))!important;gap:1px!important;min-height:0!important;padding:0!important;overflow:hidden}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .ach-row{display:flex!important;align-items:center;gap:2px!important;min-height:0!important;min-width:0;overflow:hidden;width:100%;height:100%}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .ach-icon{display:flex!important;flex:0 0 calc((100% - 8px)/5)!important;width:calc((100% - 8px)/5)!important;height:100%!important;max-height:100%!important;align-items:center;justify-content:center}
.v316-grid .ach-icon svg{width:100%;height:100%;overflow:visible}
.v316-grid .ach-gray{filter:grayscale(1);opacity:.45}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .ach-mult{font-size:var(--v316-font,12px)!important;white-space:nowrap;line-height:1.05!important;flex:none!important;color:#805d28}
@media(orientation:landscape){#leaderboard-modal-overlay .leaderboard-card:has(.v316-today){padding:max(4px,env(safe-area-inset-top)) max(4px,env(safe-area-inset-right)) max(4px,env(safe-area-inset-bottom)) max(4px,env(safe-area-inset-left))!important}#co-dialog:has(.v316-today):has(#co-success:not([hidden])){padding:max(4px,env(safe-area-inset-top)) max(4px,env(safe-area-inset-right)) max(4px,env(safe-area-inset-bottom)) max(4px,env(safe-area-inset-left))!important}}

/* V3.1.6.1: restore the approved full-height ranking layout. */
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid{gap:4px!important;flex:1 1 0!important;min-height:0!important;}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid section{padding:2px 4px!important;gap:0!important;min-height:0!important;}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid :is(h2,h3){flex:0 0 auto!important;line-height:1.15!important;padding:2px 0 3px!important;margin:0!important;}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .of-stat-pair,:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid section>p{font-weight:750!important;line-height:1.05!important;padding:1px 0 0!important;gap:0!important;}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .of-stat-pair b,:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid section>p b{line-height:1.05!important;overflow-wrap:normal!important;letter-spacing:0!important;}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .of-rank-item,:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .co-rank{grid-template-columns:auto minmax(0,1fr) auto!important;gap:3px!important;min-height:0!important;}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid :is(.v316-name,.v316-class,.v316-coins,.v316-rank-no){line-height:1.05!important;}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .v316-who{min-height:0!important;gap:0!important;}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .ach-stack{flex:1 1 0!important;min-height:0!important;align-items:stretch!important;justify-content:initial!important;grid-template-columns:minmax(0,1fr)!important;}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .ach-row{height:auto!important;min-height:0!important;align-items:stretch!important;justify-content:flex-start!important;}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .ach-icon{height:auto!important;min-height:0!important;align-self:stretch!important;}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .ach-icon svg{display:block!important;width:100%!important;height:100%!important;max-height:none!important;max-width:none!important;}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .ach-gray{opacity:.45!important;}
:is(#leaderboard-modal-overlay,#co-dialog) .v316-grid .ach-mult{align-self:center!important;}
#co-dialog:has(#co-success:not([hidden])) #co-footer:not(:has(button:not([hidden]))){display:none!important;}

/* V3.1.7.26: offering entry only; keep account and result panels unchanged. */
:is(#offering-modal-overlay,#co-dialog) .c84-entry .v726-top{display:flex!important;align-items:center!important;justify-content:center!important;gap:.6em!important;flex-wrap:nowrap!important;white-space:nowrap!important;min-width:0!important;}
:is(#offering-modal-overlay,#co-dialog) .v726-top .c84-entry-title{flex:0 0 auto!important;margin:0!important;white-space:nowrap!important;font-size:1em!important;}
:is(#offering-modal-overlay,#co-dialog) .v726-top .c84-entry-title strong{white-space:nowrap!important;font-size:1em!important;}
:is(#offering-modal-overlay,#co-dialog) .v726-top .c84-user{flex:0 0 auto!important;flex-wrap:nowrap!important;gap:.2em!important;margin:0!important;}
:is(#offering-modal-overlay,#co-dialog) .v726-top .c84-identity{white-space:nowrap!important;font-size:.88em!important;padding:0!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry .c84-count{flex:1 0 auto!important;gap:.06em!important;padding:.16em!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry .c84-count :is(strong,b){font-size:1.72em!important;line-height:1.32!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry .c84-count :is(#display-coins-count,#co-pending)::after{content:'福慧幣';}
:is(#offering-modal-overlay,#co-dialog) .c84-entry .v726-actions{display:grid!important;grid-template-columns:max(44px,2.4em) minmax(0,1fr) max(44px,2.4em)!important;align-items:center!important;gap:.4em!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry .v726-actions>button{width:100%!important;height:max(44px,4.2em)!important;min-height:44px!important;padding:.2em!important;writing-mode:vertical-rl;text-orientation:upright;letter-spacing:.14em;display:flex;align-items:center;justify-content:center;font-size:1em!important;}
:is(#offering-modal-overlay,#co-dialog) .c84-entry .v726-reminder{min-width:0;text-align:center;color:#345740;font-weight:800;line-height:1.3;display:flex;flex-direction:column;gap:.15em;}
.c84-entry .c84-threshold:empty{display:none!important;}
#co-dialog .v726-top #co-header{font-size:1em!important;}
.v726-reminder h3{font-size:1em!important;color:#80632c!important;margin:0!important;line-height:1.3!important;}
.v726-reminder p{font-size:1.05em!important;margin:0!important;line-height:1.3!important;white-space:normal!important;overflow-wrap:anywhere!important;}
`;document.head.append(style);
const add=(n,c)=>n?.classList.add(...c.split(' '));
let entry,head,grid,foot,header,entryHost,threshold,home,dialog;
function init(){
 if(check){entry=$('co-entry');entryHost=$('co-dialog');header=$('co-header');head=entryHost.querySelector('.co-success-header');grid=entryHost.querySelector('.co-grid');foot=$('co-footer');home=$('co-home');add($('co-success'),'c84-success');add(entryHost,'c84-surface');
  const user=document.createElement('div');user.className='c84-user';user.append($('co-identity'),$('co-account-open'));entry.prepend(user);entry.prepend(header);add(header,'c84-entry-title');add($('co-identity'),'c84-identity');add($('co-account-open'),'c84-light');add(entry.querySelector('.co-counters'),'c84-count');add(entry.querySelector('.co-actions'),'c84-actions');add($('co-return-entry'),'c84-light');add($('co-confirm'),'c84-main');
  // Existing header visibility is maintained by offering.js; header belongs to entry only.
  const recovery=$('co-recovery');recovery.prepend($('co-account-card'));head.firstElementChild.textContent='供養圓滿';
 }else{entry=$('of-entry-panel');entryHost=$('offering-modal-overlay').querySelector('.offering-card');header=entry.querySelector('.of-entry-header');head=$('of-success-header');grid=$('of-result-grid');foot=$('of-result-footer');home=$('btn-rejoice-close');add(entryHost,'c84-surface');add($('leaderboard-modal-overlay').querySelector('.leaderboard-card'),'c84-surface');add(header,'c84-entry-title');add(entry.querySelector('.of-entry-user'),'c84-user');add($('of-entry-name'),'c84-identity');add($('of-profile-open'),'c84-light');add(entry.querySelector('.of-entry-count'),'c84-count');add(entry.querySelector('.of-entry-actions'),'c84-actions');add($('btn-cancel-offering'),'c84-light');add($('btn-confirm-offering'),'c84-main');head.firstElementChild.textContent='供養圓滿';}
 add(entry,'c84-entry');add(head,'c84-head');add(grid,'c84-grid');add(foot,'c84-foot');if(head.querySelector('.v316-today'))add(grid,'v316-grid');
 // Reuse original controls and their listeners; rearrange the entry presentation only.
 const top=document.createElement('div');top.className='v726-top';entry.prepend(top);top.append(header,entry.querySelector('.c84-user'));
 const count=entry.querySelector('.c84-count');const countLabel=check?count.querySelector('section').firstChild:count.querySelector('span');countLabel.textContent='這次學習所累積的資糧';
 const actions=entry.querySelector('.c84-actions');actions.classList.add('v726-actions');
 const confirm=$(check?'co-confirm':'btn-confirm-offering');const back=$(check?'co-return-entry':'btn-cancel-offering');
 const reminder=document.createElement('div');reminder.className='v726-reminder';
 for(const [tag,t] of [['p','福慧幣是善巧方便，並非修學目的。'],['p','了知一切法無自性，以三輪體空之心供養。'],['p','用心體會法義，時時觀照自心。'],['p','內心成長，才是真正的修學收穫。']]){const e=document.createElement(tag);e.textContent=t;reminder.append(e);}
 actions.insertBefore(reminder,confirm);confirm.textContent='確認';
 threshold=document.createElement('div');threshold.className='c84-threshold';entry.querySelector('.c84-count').append(threshold);
 // Preserve original login and supply operations, including all existing node IDs.
 const name=check?'check':location.pathname.includes('/green/')?'green':'learn';
 const original=header.querySelector('strong')||header;original.textContent=({check:'歡喜驗誦',green:'長青背書',learn:'歡喜背書'})[name]+'・圓滿供養';
 function updateThreshold(){try{const p=CombinAccount.profile();if(!p){if(threshold.textContent)threshold.textContent='';return;}const n=p.programOfferingCounts?.[name];if(n===undefined){if(threshold.textContent)threshold.textContent='';return;}const v=n<5?1:n<8?100:n<10?200:300;const t=v===1?'':('為節省網站資源，請累積'+v+'枚後再操作。');const raw=($(check?'co-pending':'display-coins-count')?.textContent||'').replace(/[,，]/g,'');const match=raw.match(/\d+/);const insufficient=v>1&&p.demo!==true&&match!==null&&Number(match[0])<v;const full=t+(insufficient?' 請先返回':'');if(threshold.textContent!==full){threshold.textContent=t;if(insufficient){const warning=document.createElement('span');warning.style.cssText='color:#B91C1C!important;font-weight:800!important';warning.textContent=' 請先返回';threshold.append(warning);}}}catch{if(threshold.textContent)threshold.textContent='';}}
 let frame=0;function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(confirm.textContent==='確認供養')confirm.textContent='確認';updateThreshold();fit();});}
 const mo=new MutationObserver(schedule);for(const n of [entry,entryHost,head,grid,foot,check?$('co-message'):$('leaderboard-modal-overlay')])if(n)mo.observe(n,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','class','open']});
 // Visibility changes use inline display; watch only actual modal roots to avoid fit feedback loops.
 if(!check)for(const n of [$('offering-modal-overlay'),$('leaderboard-modal-overlay')])mo.observe(n,{attributes:true,attributeFilter:['style']});
 window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);document.addEventListener('fullscreenchange',schedule);if(window.ResizeObserver)new ResizeObserver(schedule).observe(entryHost);document.fonts?.ready.then(schedule);schedule();
}
function visible(n){return n&&n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0;}
function maxFit(n,varName,lo,hi,test){if(!visible(n))return;let a=lo,b=hi;for(let k=0;k<12;k++){const m=(a+b)/2;n.style.setProperty(varName,m+'px');if(test())a=m;else b=m;}n.style.setProperty(varName,Math.floor(a*10)/10+'px');}
function fit(){
 if(visible(entry)&&visible(entryHost)){
  const h=entryHost.clientHeight,w=entryHost.clientWidth;
  // Actual intrinsic overflow determines the maximum size, not a device-specific constant.
  maxFit(entryHost,'--entry-size',6,Math.max(7,Math.min(h,w)/2),()=>{
   if(entryHost.scrollHeight>entryHost.clientHeight+1||entryHost.scrollWidth>entryHost.clientWidth+1)return false;
   const bounds=entryHost.getBoundingClientRect();const rows=[...entry.children].filter(visible);let previous=null;
   for(const e of rows){const r=e.getBoundingClientRect();if(previous&&r.top<previous.bottom-1)return false;if(r.bottom>bounds.bottom+1||r.top<bounds.top-1||r.left<bounds.left-1||r.right>bounds.right+1)return false;previous=r;}
   return [...entry.querySelectorAll('button,strong,b,.c84-count,section,.c84-user,.c84-actions,.c84-threshold,.v726-top,.v726-reminder,.v726-reminder p,.v726-reminder h3')].filter(visible).every(e=>e.scrollWidth<=e.clientWidth+2&&e.scrollHeight<=e.clientHeight+5);
  });
 }
 if(visible(head))maxFit(head,'--header-size',5,Math.max(6,Math.min(innerHeight*.16,innerWidth)),()=>head.scrollWidth<=head.clientWidth+1&&[...head.children].filter(visible).every(e=>e.getBoundingClientRect().right<=head.getBoundingClientRect().right+1));
 if(visible(grid)&&grid.classList.contains('v316-grid'))fitRanking(grid); else if(visible(grid)){
  const measured=document.createElement('canvas').getContext('2d');
  maxFit(grid,'--grid-size',6,Math.max(7,Math.min(grid.clientHeight,grid.clientWidth)/3),()=>{
   for(const row of grid.querySelectorAll('.of-rank-item,.co-rank')){if(!visible(row))continue;const [a,b]=row.children;if(!a||!b)continue;const ca=getComputedStyle(a),cb=getComputedStyle(b);measured.font=`${ca.fontWeight} ${ca.fontSize} ${ca.fontFamily}`;const x=measured.measureText(a.textContent).width;measured.font=`${cb.fontWeight} ${cb.fontSize} ${cb.fontFamily}`;const y=measured.measureText(b.textContent).width; if(x+y+parseFloat(getComputedStyle(row).gap||0)>row.clientWidth+1||parseFloat(ca.fontSize)*1.08>row.clientHeight+1)return false;}
   return [...grid.querySelectorAll('section,h2,h3,.of-stat-pair,section>p')].every(e=>e.scrollHeight<=e.clientHeight+2&&e.scrollWidth<=e.clientWidth+2);
  });
 }

}

const v316Shapes=[`<path d="M12 1 C16 6 15 8 12 9 C8 8 8 5 12 1Z" fill="#f5a52c" stroke="#8d4c22" stroke-width=".6"/><rect x="9" y="9" width="6" height="12" rx="1" fill="#fff0c3" stroke="#54402e" stroke-width="1"/><path d="M6 22H18" stroke="#54402e" stroke-width="1.6" stroke-linecap="round"/>`, `<path d="M12 21 2.7 11C-2 3 7 -1 12 6C17 -1 26 3 21.3 11Z" fill="#ed273c" stroke="#481820" stroke-width="1.2"/><path d="M4 7Q5 3 8 5" stroke="#fff" stroke-width="1.2" fill="none"/>`, `<path d="M12 21 2.7 11C-2 3 7 -1 12 6C17 -1 26 3 21.3 11Z" fill="#ffdf32" stroke="#55451b" stroke-width="1.2"/><path d="M4 7Q5 3 8 5" stroke="#fff" stroke-width="1.2" fill="none"/>`, `<path d="M2 8 6 2H18L22 8 12 22Z" fill="#42c9ef" stroke="#173c61" stroke-width="1.2"/><path d="M2 8H22M6 2 9 8 12 22 15 8 18 2M9 8 12 2 15 8" fill="none" stroke="#176d9d" stroke-width=".8"/><path d="M6 3H12L9 7H4Z" fill="#d8faff"/>`];
function rankRows(node,list,rowClass){
 node.replaceChildren();for(let i=0;i<5;i++){const item=list?.[i],row=document.createElement('div');row.className=rowClass;const no=document.createElement('span'),who=document.createElement('div'),name=document.createElement('strong'),cls=document.createElement('small'),num=document.createElement('b');no.className='v316-rank-no';who.className='v316-who';name.className='v316-name';cls.className='v316-class';num.className='v316-coins';no.textContent=(i+1)+'.';name.textContent=item?.nickname||'—';cls.textContent=item?.className||'';if(!item||!cls.textContent)cls.hidden=true;who.title=item?[item.nickname,item.className].filter(Boolean).join('・'):'';num.textContent=item&&Number.isSafeInteger(item.coins)?(node.id.includes('today')?String(item.coins):item.coins.toLocaleString('zh-TW')):'—';row.append(no,who,num);who.append(name,cls);node.append(row);}
}
function achievements(node,total){
 const valid=Number.isSafeInteger(total)&&total>=0;
 const counts=valid?[Math.floor(total/1000)%10,Math.floor(total/10000)%10,Math.floor(total/100000)%10,Math.floor(total/1000000)]:[0,0,0,0],names=['燭光','紅心','金心','金剛心'];
 if(node._achievementObserver){node._achievementObserver.disconnect();node._achievementObserver=null;}
 node.replaceChildren();counts.forEach((n,i)=>{const row=document.createElement('div');row.className='ach-row';row.title=names[i]+'：'+n.toLocaleString('zh-TW')+' 個';row.setAttribute('aria-label',row.title);for(let k=0;k<(n>5?1:Math.max(n,1));k++){const icon=document.createElement('span');icon.className='ach-icon'+(n===0?' ach-gray':'');icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+v316Shapes[i]+'</svg>';row.append(icon);}if(n>5){const mult=document.createElement('b');mult.className='ach-mult';mult.textContent='×'+n.toLocaleString('zh-TW');row.append(mult);}node.append(row);});
}
const v316Measure=document.createElement('canvas').getContext('2d');
function textWidth(el,size){const cs=getComputedStyle(el);v316Measure.font=`${cs.fontWeight} ${size}px ${cs.fontFamily}`;return v316Measure.measureText(el.textContent||'').width;}
function fitText(el,max,w){let a=0.5,b=Math.max(.5,max);for(let i=0;i<12;i++){const m=(a+b)/2;if(textWidth(el,m)<=Math.max(1,w))a=m;else b=m;}el.style.setProperty('font-size',Math.max(.5,Math.floor(a*10)/10)+'px','important');}
function fitRanking(grid){
 const h=grid.clientHeight;if(!h)return;
 // Match the approved ranking_test proportions, then fit each independent cell.
 const panels=[...grid.querySelectorAll('section')];
 let base=Math.min(h*.075, ...panels.map(p=>p.clientWidth/7));
 grid.style.setProperty('--grid-size',Math.max(4,base)+'px');
 for(const panel of panels){
  const heading=panel.querySelector('h2,h3');if(heading)fitText(heading,Math.min(h*.075,panel.clientWidth/7),heading.clientWidth-2);
  for(const label of panel.querySelectorAll('.of-stat-pair span'))fitText(label,Math.min(h*.061,panel.clientWidth/7),panel.clientWidth-8);
  for(const stat of panel.querySelectorAll('section>p'))stat.style.setProperty('font-size',Math.min(h*.061,panel.clientWidth/7)+'px','important');
  for(const n of panel.querySelectorAll('.of-stat-pair b,section>p b'))fitText(n,h*.105,panel.clientWidth-8);
  for(const row of panel.querySelectorAll('.of-rank-item,.co-rank')){
   const no=row.querySelector('.v316-rank-no'),who=row.querySelector('.v316-who'),name=row.querySelector('.v316-name'),cls=row.querySelector('.v316-class'),coins=row.querySelector('.v316-coins');if(!no||!who||!name||!cls||!coins)continue;
   const rh=row.clientHeight,rw=row.clientWidth;if(rh<=0||rw<=0)continue;
   fitText(no,rh*.40,rw*.10);
   // Reserve enough room for three large Chinese characters; shorten only the number if necessary.
   const idealName=rh*.58, reserve=Math.min(rw*.51,textWidth(name,idealName));
   fitText(coins,rh*.43,Math.max(rw*.26,rw-reserve-no.getBoundingClientRect().width-8));
   const w=Math.max(1,who.clientWidth-1);
   fitText(name,idealName,w);fitText(cls,rh*.30,w);
   // Browser font metrics vary; enforce height after measuring the real boxes.
   for(let j=0;j<16 && name.offsetHeight+cls.offsetHeight>rh;j++){
    const target=cls.offsetHeight&&parseFloat(getComputedStyle(cls).fontSize)>rh*.20?cls:name;
    const fs=parseFloat(getComputedStyle(target).fontSize);target.style.setProperty('font-size',Math.max(.5,fs-.5)+'px','important');
   }
  }
  for(const mult of panel.querySelectorAll('.ach-mult')){const r=mult.parentElement,ic=r.querySelector('.ach-icon');fitText(mult,r.clientHeight*.72,r.clientWidth-(ic?.clientWidth||0)-4);}
 }
}

function result(success){if(!head||!home)return; if(success){head.append(home);home.hidden=false;}else{foot.append(home);}requestAnimationFrame(fit);}
let gatePromise,resolveGate,launch,active=false;
const paragraphs=[
 '本站為非營利、免費的學習服務，純粹為了協助大家歡喜背書、精進學習。',
 '請勿輸入真實姓名、身分證字號、電話、住址等個人資料。本站僅保存虛擬福慧幣供養功能所需的帳號、暱稱與相關紀錄。',
 '若因程式、網站維護或其他因素而無法繼續運作，本站可能暫停或終止服務，敬請體諒。',
 '本程式由眾多善緣和合而成，承蒙一群善友無私護持、用心陪伴學習，共同成辦師長志業。願以此微薄之力，讓更多人歡喜背書、親近經典、增長福慧。',
 '感恩所有無私分享知識與技術的開發者，感恩科技進步所帶來的便利，也感恩每一位參與測試與提供建議的善友。'
];
function welcome(){if(!dialog){dialog=document.createElement('dialog');dialog.id='c84-welcome';dialog.setAttribute('aria-label','初次使用');dialog.innerHTML='<div class="c84-welcome-inner"><button type="button" class="c84-main c84-save">儲存我的個人帳號卡</button><h1>歡喜背書・初次使用</h1><div class="c84-actions"><button type="button" class="c84-light" data-mode="register">建立新帳號</button><button type="button" class="c84-light" data-mode="login">登入原有帳號</button></div><article></article><div role="status"></div></div>';for(const text of paragraphs){const p=document.createElement('p');p.textContent=text;dialog.querySelector('article').append(p);}dialog.querySelector('.c84-save').onclick=()=>{try{const p=CombinAccount.profile();if(p)CombinAccount.showCard(p);else dialog.querySelector('[role=status]').textContent='請先建立或登入帳號，再儲存個人帳號卡。';}catch(e){dialog.querySelector('[role=status]').textContent=e.message;}};for(const b of dialog.querySelectorAll('[data-mode]'))b.onclick=()=>{dialog.close();try{launch(b.dataset.mode);}catch(e){welcome();dialog.querySelector('[role=status]').textContent=e.message;}};dialog.addEventListener('cancel',e=>e.preventDefault());document.body.append(dialog);}
 if(!dialog.open)dialog.showModal();const fitWelcome=()=>maxFit(dialog,'--welcome-size',10,Math.max(11,Math.min(dialog.clientHeight,dialog.clientWidth)/3),()=>dialog.scrollHeight<=dialog.clientHeight+1&&dialog.scrollWidth<=dialog.clientWidth+1);requestAnimationFrame(fitWelcome);if(!dialog._resize){dialog._resize=fitWelcome;window.addEventListener('resize',fitWelcome);} }
async function waitGuide(){const g=$('entry-guide'),r=$('entry-rotate');if(!g&&!r)return;while((g&&!g.hidden)||(r&&!r.hidden))await new Promise(resolve=>setTimeout(resolve,200));}
async function begin(){await waitGuide();try{await CombinAccount.ready();if(CombinAccount.profile()&&!CombinAccount.hasConflict()){resolveGate(true);return;}active=true;welcome();}catch(e){active=true;welcome();dialog.querySelector('[role=status]').textContent='帳號備份尚未確認：'+e.message+'。請勿清除網站資料。';}}
function gate(fn){if(gatePromise)return gatePromise;launch=fn;gatePromise=new Promise(resolve=>{resolveGate=resolve;});void begin();return gatePromise;}
async function complete(){if(!active)return;try{await CombinAccount.flushBackup();if(!CombinAccount.profile()||CombinAccount.hasConflict())throw Error('帳號尚未確認');active=false;if(dialog?.open)dialog.close();resolveGate(true);}catch(e){welcome();dialog.querySelector('[role=status]').textContent=e.message;}}
async function back(){try{if(CombinAccount.profile()&&!CombinAccount.hasConflict()){await complete();return;}}catch{}welcome();}
window.CombinOfferingUI={gate,complete,back,pending:()=>active,result,rankRows,achievements};init();
})();

/* V02.8.6: shared semantic button palette. No layout or account changes. */
(function(){'use strict';
const palette={home:['#DF913C','#ffffff'],offering:['#FFD633','#62491D'],confirm:['#397B48','#ffffff'],back:['#FFFFFF','#345740']};
const original=new WeakMap();
function kind(b){const t=(b.textContent||'').replace(/\s+/g,'').trim();if(t==='返回首頁')return 'home';if(/^(背書供養|圓滿供養|福慧幣供養)$/.test(t))return 'offering';if(/^(確定|確認)(?!.*取消)/.test(t))return 'confirm';if(/^(返回|取消|取消[／/]返回|返回[／/]取消)$/.test(t))return 'back';return null;}
function apply(b){const k=kind(b);const props=['background','color','text-shadow'];if(!k){if(original.has(b)){for(const [p,v,q] of original.get(b)){if(v)b.style.setProperty(p,v,q);else b.style.removeProperty(p);}original.delete(b);}return;}if(!original.has(b))original.set(b,props.map(p=>[p,b.style.getPropertyValue(p),b.style.getPropertyPriority(p)]));const [bg,fg]=palette[k];b.style.setProperty('background',bg,'important');b.style.setProperty('color',fg,'important');b.style.setProperty('text-shadow','none','important');}
let queued=false;function update(){queued=false;document.querySelectorAll('button').forEach(apply);}function schedule(){if(!queued){queued=true;requestAnimationFrame(update);}}
new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,characterData:true});update();
})();
