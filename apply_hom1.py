"""把同形字更正套到現有的 mp3 上（只換念錯那幾句的格子，其餘位元組照抄）。
用法：python3 apply_hom1.py patch_hom1.zip <單字術根目錄>          ← 單字術
      python3 apply_hom1.py patch_hom1_novel.zip <小說網站資料夾>   ← 小說網站（之後再跑 bump_novel.py）
先核對每個舊檔的 sha256，全部相符才開始寫；已經是新檔的會跳過，可以重跑。加 check 只核對不寫。"""
import sys,json,zipfile,hashlib,pathlib
z=zipfile.ZipFile(sys.argv[1]);R=pathlib.Path(sys.argv[2]);M=json.loads(z.read('m.json'));B=z.read('blob.bin');H=lambda b:hashlib.sha256(b).hexdigest();pos=0;W=[];bad=[];skip=0
for m in M:
    n=sum(l for a,l in m['ops'] if a<0);d=B[pos:pos+n];pos+=n;f=R/m['p']
    if not f.exists():bad.append((m['p'],'沒有這個檔'));continue
    a=f.read_bytes();h=H(a)
    if h==m['new']:skip+=1;continue
    if h!=m['old']:bad.append((m['p'],'舊檔和線上不同'));continue
    W.append((f,m,d))
print('要換',len(W),'已是新檔',skip,'不符',len(bad));[print(*b) for b in bad[:20]]
if bad:sys.exit('有檔案不符，什麼都沒寫。請告訴「修正朗讀念錯的同形字」那串。')
if 'check' not in sys.argv:
    for f,m,d in W:
        a=f.read_bytes();o=[];k=0
        for s,l in m['ops']:
            if s<0:o.append(d[k:k+l]);k+=l
            else:o.append(a[s:s+l])
        b=b''.join(o);assert H(b)==m['new'],m['p'];f.write_bytes(b)
    print('寫好',len(W))
