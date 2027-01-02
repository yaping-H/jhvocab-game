"""產生 sw.js（版本號＝所有檔案內容的雜湊）。執行：python build_sw.py"""
import hashlib, json, os
SITE = os.path.dirname(os.path.abspath(__file__))
core = ['./', 'index.html', 'app.js', 'sync.js', 'game.js', 'fish.js', 'pron.js', 'pron.css', 'compass.js', 'cnnread.js', 'practice.js', 'battle.js', 'gift.js', 'pvp.js', 'report.js', 'growth.js', 'placement_bank.js', 'placement.js', 'style.css', 'game.css', 'words.js', 'textbooks.js', 'audio_index.js',
        'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
        'bossdemo/', 'bossdemo/index.html', 'bossdemo/boss.js', 'bossdemo/boss.css']   # 互動魔王試玩（2026-12-21）
if os.path.exists(os.path.join(SITE, 'cnn.js')):
    core.append('cnn.js')
packs = sorted(f for f in os.listdir(os.path.join(SITE, 'audio')) if f.endswith('.bin') or (f.startswith('deck_') and f.endswith('.js'))) if os.path.isdir(os.path.join(SITE, 'audio')) else []
h = hashlib.sha1()
for c in core[1:]:
    if c.endswith('/'): continue   # bossdemo/ 是資料夾網址（快取給導航用），不算雜湊
    h.update(open(os.path.join(SITE, c), 'rb').read())
h.update(json.dumps(packs).encode())
ver = h.hexdigest()[:10]
tpl = open(os.path.join(SITE, 'sw_template.js'), encoding='utf-8').read()
out = tpl.replace('__VERSION__', ver).replace('__CORE__', json.dumps(core)).replace('__PACKS__', json.dumps(['audio/' + p for p in packs]))
open(os.path.join(SITE, 'sw.js'), 'w', encoding='utf-8').write(out)
print('sw version', ver, 'packs', len(packs))
