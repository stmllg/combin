from pathlib import Path
import re, sys
CSS='''<style id="combin-zen-home-v1">
main[aria-label="歡喜學習共同入口"]{width:min(100%,1280px);}
main[aria-label="歡喜學習共同入口"]>.grid{gap:16px;}
main[aria-label="歡喜學習共同入口"] .aux{min-height:48px;padding:6px 8px;border:1.5px solid #ad9466;background:linear-gradient(#f5ecd7,#e7d6b2);color:#654a2d;line-height:1.25;touch-action:manipulation;}
main[aria-label="歡喜學習共同入口"] .video-aux{background:linear-gradient(#f5e7c5,#dfcca0);border-color:#a68b56;}
main[aria-label="歡喜學習共同入口"] .tile{touch-action:manipulation;}
main[aria-label="歡喜學習共同入口"] .aux:active{background:#cbb17e;transform:none;}
main[aria-label="歡喜學習共同入口"] .tile:active{filter:brightness(.9);transform:none;}
@media(orientation:landscape) and (max-height:550px){
main[aria-label="歡喜學習共同入口"]{width:min(100%,calc(max(100px,100dvh - 174px)*3.5556 + 16px));}
main[aria-label="歡喜學習共同入口"]>.grid{column-gap:16px;row-gap:12px;}
main[aria-label="歡喜學習共同入口"] .aux{min-height:48px;font-size:clamp(14px,4.5dvh,26px);}
main[aria-label="歡喜學習共同入口"] .subtitle{min-height:28px;}
}
</style>'''
JS='''<script id="combin-zen-home-guard-v1">
(()=>{
 const grid=document.querySelector('main[aria-label="歡喜學習共同入口"] > .grid');
 if(!grid)return;
 const target=e=>e.target instanceof Element?e.target.closest('a.tile,button.aux'):null;
 let gesture=null,last= -Infinity;
 const inside=(el,x,y)=>{const r=el.getBoundingClientRect();return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;};
 grid.addEventListener('pointerdown',e=>{const el=target(e);if(!el||!e.isPrimary||e.button!==0)return;gesture={el,id:e.pointerId,bad:false,ended:false};},true);
 window.addEventListener('pointermove',e=>{if(gesture&&gesture.id===e.pointerId&&!gesture.ended&&!inside(gesture.el,e.clientX,e.clientY))gesture.bad=true;},true);
 window.addEventListener('pointerup',e=>{if(gesture&&gesture.id===e.pointerId){gesture.bad ||= !inside(gesture.el,e.clientX,e.clientY);gesture.ended=true;}},true);
 window.addEventListener('pointercancel',e=>{if(gesture&&gesture.id===e.pointerId){gesture.bad=true;gesture.ended=true;}},true);
 grid.addEventListener('click',e=>{const el=target(e);if(!el)return;
   const bad=e.detail!==0&&gesture&&(gesture.bad||gesture.el!==el||!gesture.ended);
   gesture=null;
   if(bad||performance.now()-last<650){e.preventDefault();e.stopImmediatePropagation();return;}
   last=performance.now();
 },true);
})();
</script>'''
def update(s):
 if 'combin-zen-home-v1' in s: raise ValueError('已安裝，不重複修改')
 pat=r'(<main\s+aria-label="歡喜學習共同入口"><div class="grid">\s*)(<a id="learn"[^\n]*?</a>\s*)(<a id="check"[^\n]*?</a>\s*)(<button\b[^>]*\bid="teacher-front"[^>]*>[^<]*</button>\s*)(<button\b[^>]*\bid="teacher-dedication"[^>]*>[^<]*</button>\s*)'
 def reorder(m):
  return m[1]+re.sub(r'(?<=>)[^<]+(?=</button>)','▷ 老師領誦前行緣念',m[4])+re.sub(r'(?<=>)[^<]+(?=</button>)','▷ 老師恭誦大迴向',m[5])+m[2]+m[3]
 s,n=re.subn(pat,reorder,s)
 if n!=1 or s.count('</head>')!=1 or s.count('</body>')!=1: raise ValueError('首頁結構不同，停止修改，原檔不變')
 return s.replace('</head>',CSS+'\n</head>',1).replace('</body>',JS+'\n</body>',1)
if __name__=='__main__':
 p=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent/'index.html'
 try:
  raw=p.read_bytes(); s=raw.decode('utf-8'); out=update(s).encode('utf-8'); backup=p.with_name('index.before_zen_home.html.bak')
  if backup.exists(): raise ValueError('備份已存在，為保護原檔停止')
  backup.write_bytes(raw); p.write_bytes(out); print('完成，只修改首頁。備份：',backup)
 except Exception as e: print('停止：',e);sys.exit(1)
