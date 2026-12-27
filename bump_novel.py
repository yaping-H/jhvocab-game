"""小說網站：套完 patch_hom1_novel.zip 之後，把那 67 章頁面裡的 audio/X.mp3 改成 ?v=3，讓 7 天的舊快取失效。
用法：python3 bump_novel.py patch_hom1_novel.zip <小說網站資料夾>    可以重跑。"""
import sys,re,json,zipfile,pathlib
M=json.loads(zipfile.ZipFile(sys.argv[1]).read('m.json'));S=pathlib.Path(sys.argv[2]);n=0
for m in M:
    p=m['p'].encode();h=S/(pathlib.Path(m['p']).stem+'.html');s=h.read_bytes();q=re.escape(p)+rb'(\?v=\d+)?';assert re.search(q,s),h
    h.write_bytes(re.sub(q,p+b'?v=3',s));n+=1
print('改好',n,'頁')
