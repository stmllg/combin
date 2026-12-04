# -*- coding: utf-8 -*-
"""Place this file and touch-pointer.js in the current COMBIN root. Python 3."""
from pathlib import Path
import sys, re
ROOT=Path(__file__).resolve().parent
TARGETS={'index.html':'./touch-pointer.js','learn/index.html':'../touch-pointer.js','check/index.html':'../touch-pointer.js','green/green_index.html':'../touch-pointer.js'}

def main():
    mode=sys.argv[1] if len(sys.argv)>1 else input('1 = 安裝小手指，2 = 移除小手指：').strip()
    if mode not in ('1','2'): raise ValueError('請輸入 1 或 2')
    if mode=='1' and not (ROOT/'touch-pointer.js').is_file(): raise FileNotFoundError('缺少 touch-pointer.js')
    changes=[]
    for name,src in TARGETS.items():
        path=ROOT/name
        original=path.read_bytes()
        tag=f'<script src="{src}" data-combin-touch-demo="v1"></script>'.encode('ascii')
        count=original.count(tag)
        if count>1: raise ValueError(f'{name} 外掛引用重複，已停止')
        if mode=='1' and count==0:
            if b'data-combin-touch-demo' in original: raise ValueError(f'{name} 已有不同外掛引用，已停止')
            head=re.search(br'<head(?:\s[^>]*)?>',original,re.I)
            if not head: raise ValueError(f'{name} 找不到 head，已停止')
            updated=original[:head.end()]+tag+original[head.end():]
        elif mode=='2': updated=original.replace(tag,b'',1)
        else: updated=original
        if updated!=original: changes.append((path,original,updated,tag))
    # Verify all inputs before writing; store original copies outside the project tree.
    if changes:
        from datetime import datetime
        backup=ROOT.parent/(ROOT.name+'-pointer-backup-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
        for path,original,updated,tag in changes:
            dest=backup/path.relative_to(ROOT);dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(original)
            assert (updated.replace(tag,b'',1)==original if mode=='1' else original.replace(tag,b'',1)==updated)
        written=[]
        try:
            for path,original,updated,tag in changes:
                written.append((path,original));path.write_bytes(updated)
                assert path.read_bytes()==updated
                print('完成：',path.relative_to(ROOT))
        except Exception:
            for path,original in written: path.write_bytes(original)
            raise
        print('備份位置：',backup)
    else: print('無需修改，已是指定狀態。')
    if mode=='2': print('已移除 HTML 引用；可自行刪除 touch-pointer.js 及本工具。')
    else: print('錄影網址：https://stmllg.github.io/combin/index.html?demo=1')

if __name__=='__main__':
    try: main()
    except Exception as e:
        print('停止：',e);sys.exit(1)
