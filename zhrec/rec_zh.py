"""中文第 1～13 課錄音（家裡電腦跑）。讀 list.txt（#課次；每行「角色 文字」，W＝單字），輸出 n/<編號>.mp3（正常）、s/<編號>.mp3（慢速，只有句子）。
編號＝list.txt 裡扣掉 # 行以後的第幾行（從 0 起，四位數）。錄過的跳過，可以中斷再跑。免費 F0：每分鐘最多 20 次。
get_key() 請改成這台電腦現有 tts.py 讀金鑰的方式；金鑰不要印、不要寫進檔案。"""
import pathlib, time, urllib.request, urllib.error, sys, re
H = pathlib.Path(__file__).parent
def get_key(): raise SystemExit('請接上現有 tts.py 的讀法，回傳 (金鑰, 區域)')
C, Y, J = 'zh-TW-HsiaoChenNeural', 'zh-TW-HsiaoYuNeural', 'zh-TW-YunJheNeural'
V = dict(W=(C, 0), m=(C, 0), b=(Y, 6), e=(Y, 22), g=(Y, 12), s=(Y, 14), a=(C, -8), p=(J, -12), d=(J, -4), k=(J, 14), x=(J, 0), o=(J, 5), w=(C, 6), u=(Y, 28))
BPMF = {'的': 'ㄉㄜ˙', '嗎': 'ㄇㄚ˙', '了': 'ㄌㄜ˙', '呢': 'ㄋㄜ˙', '和': 'ㄏㄜˊ', '還': 'ㄏㄨㄢˊ', '長': 'ㄔㄤˊ', '重': 'ㄓㄨㄥˋ', '都': 'ㄉㄡ', '會': 'ㄏㄨㄟˋ', '背': 'ㄅㄟˋ', '把': 'ㄅㄚˇ', '轉': 'ㄓㄨㄢˋ', '像': 'ㄒㄧㄤˋ', '不': 'ㄅㄨˋ', '一': 'ㄧ', '隻': 'ㄓ'}
if __name__ == '__main__':
    key, reg = get_key(); L = [l for l in (H/'list.txt').read_text('utf-8').splitlines() if l and l[0] != '#']; last = 0
    for d in 'ns': (H/d).mkdir(exist_ok=True)
    jobs = [(i, l, 'n', '-15%') for i, l in enumerate(L)] + [(i, l, 's', '-50%') for i, l in enumerate(L) if l[0] != 'W']
    jobs.sort(key=lambda j: j[0]); bad = 0
    for i, l, d, rate in jobs:
        f = H/d/f'{i:04d}.mp3'
        if f.exists() and f.stat().st_size > 2000: continue
        r, t = l.split(' ', 1); v, p = V[r]
        body = f'<phoneme alphabet="sapi" ph="{BPMF[t]}">{t}</phoneme>' if r == 'W' and t in BPMF else t
        x = f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="zh-TW"><voice name="{v}"><prosody rate="{rate}" pitch="{p:+d}%">{body}</prosody></voice></speak>'
        for k in range(6):
            time.sleep(max(0, last + 3.1 - time.time())); last = time.time()
            try:
                q = urllib.request.Request(f'https://{reg}.tts.speech.microsoft.com/cognitiveservices/v1', x.encode(), {'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-96kbitrate-mono-mp3', 'User-Agent': 'tts'})
                b = urllib.request.urlopen(q, timeout=60).read(); assert len(b) > 2000, len(b); f.write_bytes(b); break
            except Exception as e:
                time.sleep(20 if getattr(e, 'code', 0) == 429 else 4)
                if k == 5: bad += 1; print('失敗', i, l, d, repr(e)[:120], flush=True)
        if i % 50 == 0: print(i, len(L), flush=True)
    print('完成', len(list((H/'n').glob('*.mp3'))), len(list((H/'s').glob('*.mp3'))), '失敗', bad)
