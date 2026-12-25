/* 接答案（2026-12-23 使用者的朋友 KATE 的點子；文法的遊戲版，看英選中也能用）
   題目固定在上面，四個答案撐著小紙傘慢慢飄下來，左右移動用竹簍接對的那個。三顆心；接錯或漏接都先停下來看講解和法卡。
   獨立模組：畫面蓋在最上層，不讀不寫任何存檔。金幣由外面的 earn 發，沒給 earn 就不顯示金幣（一般版）。
   CatchGame.run(容器或 null, { title, items, hero, earn, say, hush, onResult, onDone, onQuit })
     items：[{ key, q: 'She ___ to school.', opts: [正解, 錯, 錯, 錯], why, card: { n, p, ex: [[英, 中]] }, again }]
       q 沒有 ___ 也可以（看英選中：q＝英文，opts＝中文）；again＝以前接過，金幣固定 200
     drop(連對數) → 掉寶的說明文字（連對到了才回傳，沒有就空字串），畫面會跳出來
     earn(item, 金額) → 真的入帳的金幣（題目第一次就接對才會叫）
     onSave(結果)＝關掉網頁前叫一次，讓外面先記分數
     onResult(結果)＝成績出來時馬上叫一次；onDone(結果)＝看完成績按「回去」；onQuit(結果)＝中途離開（quit: true）
     結果：{ win, quit, score, right, n, best, coins, items: [{ key, ok, seen }], left: [還沒玩到的 key] }，ok＝第一次就接對；score＝分數，right＝一次就接對幾題，n＝幾題，best＝最長連對
     best（傳進來的）＝這一課以前的最高分；note＝開始畫面的一行字；remake(結果) → 再玩一次要換掉的設定 { items, note, … }；onResult 可以回傳一段 HTML 放在成績下面
   CatchGame.stop()：直接關掉（不叫 onDone／onQuit）
   CatchGame.fromGram(Gram, [[招 id, 第幾式], …] 或 招 id, 題數)、CatchGame.fromWords(這組的字, 干擾用的字, 題數) → items */
/* FG_20261225：free＝當測驗用（沒有愛心、接錯不重出、need＝幾題過關、noEnd＝不出成績頁）、alt＝{ label, fn } 開始畫面的小按鈕、onAnswer(題, 對不對)＝每題第一次有結果時叫 */
window.CatchGame = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const LS = 'cnr-catch', RM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion:reduce)').matches, pref = (() => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { return {}; } })();
  if (pref.nofx == null && RM) pref.nofx = true;
  if (!(pref.v >= 1 && pref.v <= 5)) pref.v = pref.sp === 'slow' ? 1 : 3;   // 速度 1–5（慢、略慢、中、快、極快），沒選過的人用中
  const keep = () => { try { localStorage.setItem(LS, JSON.stringify(pref)); } catch (e) { /* */ } };
  const VN = ['', '慢', '略慢', '中', '快', '極快'], FALL = [0, 6.6, 5.6, 4.6, 3.6, 2.6], READ = [0, 0, 1.15, 1, 0.9, 0.75], MUL = [0, 1, 1.2, 1.5, 2, 2.5], HEARTS = 3;   // 各速度：幾秒落地、看題時間的倍數（1＝自己按才掉）、分數倍數
  const durOf = () => Math.max(1.5, FALL[pref.v] * Math.max(0.5, 1 - G.streak * 0.06));
  const readOf = () => { const it = G.it, len = it.q.length + it.opts.join('').length; return ((hasGap(it) ? 2.6 : 1.6) + len * 0.055 + (G.at || G.o._now ? 0 : 2)) * 0.9 * READ[pref.v]; };
  function setV(v) {   // 正在掉的時候也能換：位置不跳，只有接下來變快變慢
    v = Math.max(1, Math.min(5, v)); if (v === pref.v) return; pref.v = v; keep(); const g = G; if (!g) return; hudV();
    if (g.state === 'fall') { const d = durOf(); g.t *= d / g.dur; g.dur = d; g.gap = d * 0.17; }
    if (g.state === 'read') { const k = g.read ? g.t / g.read : 0; g.read = readOf(); g.t = k * g.read; if (g.bar) g.bar.style.display = g.read ? '' : 'none'; }
  }
  function hudV() { const x = G.$('.cg-vs'); x.querySelector('b').textContent = '速度：' + VN[pref.v]; x.querySelector('[data-v="-1"]').disabled = pref.v <= 1; x.querySelector('[data-v="1"]').disabled = pref.v >= 5; }
  const pay = (streak, again) => (again ? 200 : Math.min(1400, 800 + 200 * Math.floor(streak / 3)));
  let G = null;   // 目前這一局

  /* ---------- 出題 ---------- */
  // 這幾題選項裡不只一個說得通，不拿來搶時間接（2026-12-23 試玩找到的）
  const SKIP = ["I don't like this hat. Show me ___.", 'He ate one cookie and then ___.', "It's important ___ us to drink water."];
  const okQ = q => q[0] === 'mc' && !SKIP.includes(q[1]) && q[1].includes('___') && !/[\u3400-\u9fff]/.test(q[1].replace(/^（[^）]*）/, '')) && q[1].split('___').length === 2 && q[1].length <= 52 &&
    q[2].length >= 3 && q[2].every(o => o && o[0] !== "'" && o.length <= 16 && o.split(' ').every(w => w.length <= 10));
  function fromGram(Gr, sel, n = 10) {
    const list = (typeof sel === 'string' ? (Gr.MOVES.find(m => m.id === sel) || { forms: [] }).forms.map((_, i) => [sel, i]) : sel);
    const by = [];
    for (const [id, i] of list) {
      const m = Gr.MOVES.find(x => x.id === id), f = m && m.forms[i];
      if (!f || f.nogen) continue;   // nogen：錯的選項只是意思不對，不適合搶時間接
      const qs = shuf([...f.q, f.r].filter(okQ)); if (qs.length) by.push(qs.map(q => ({ key: 'g|' + id + ':' + i + '|' + q[1], id, fi: i, q: q[1], opts: q[2].slice(0, 4), why: q[3], card: { n: f.n, p: f.p, ex: f.ex } })));
    }
    const out = [], seen = new Set();   // 每一式輪流各拿一題
    for (let k = 0; out.length < n && by.some(b => b.length > k); k++) for (const b of shuf(by)) if (b[k] && out.length < n && !seen.has(b[k].q)) { seen.add(b[k].q); out.push(b[k]); }
    return shuf(out);
  }
  const zh1 = z => String(z || '').split(/\n|；|;/)[0].replace(/^(\[?[a-z]+\.\]?\s*[\/&,]?\s*)+/i, '').split(/[，,、]/).slice(0, 2).join('、').trim();
  const senses = z => String(z || '').replace(/\[?[a-z]+\.\]?/gi, '').split(/[\n；;，,、\s（）()\/]+/).map(s => s.replace(/的$/, '')).filter(Boolean);
  const posOf = w => w.ps || ((/^\s*\[?([a-z]+)\./i.exec(w.zh || '') || [])[1] || '').toLowerCase();
  // words、pool：[{ id, w, zh, ps?, lv? }]，pool 請先挑好（同一課和前後附近的字）；干擾項同詞性優先、離得近的優先、意思重疊的不用
  function fromWords(words, pool, n = 99) {
    return shuf(words).slice(0, n).map(w => {
      const mine = senses(w.zh), a = zh1(w.zh), used = new Set([a]), c = [];
      const idx = pool.findIndex(x => x.w === w.w);
      const cand = shuf(pool.map((x, i) => ({ x, d: idx < 0 ? 0 : Math.abs(i - idx) }))).filter(({ x }) => x.w !== w.w && x.zh && !senses(x.zh).some(s => mine.some(t => s === t || (s.length > 1 && t.includes(s)) || (t.length > 1 && s.includes(t)))));
      cand.sort((p, q) => (posOf(q.x) === posOf(w)) - (posOf(p.x) === posOf(w)) || Math.floor(p.d / 25) - Math.floor(q.d / 25));
      for (const { x } of cand) { const z = zh1(x.zh); if (!z || z.length > 9 || used.has(z)) continue; used.add(z); c.push(z); if (c.length === 3) break; }
      return { key: w.id != null ? w.id : w.w, q: w.w, opts: [a, ...c], why: `${w.w}＝${a}`, say: w.w, card: w.ex ? { n: w.w, p: esc(a), ex: [[w.ex, w.exzh || '']] } : null };
    }).filter(x => x.opts.length >= 3 && x.opts[0]);
  }

  /* ---------- 圖 ---------- */
  const HEART = '<svg viewBox="0 0 24 22"><path d="M12 21C5 15.500 1.500 11.800 1.500 7.300 1.500 4 4 1.700 7 1.700c2.100 0 4 1.200 5 3.100 1-1.900 2.900-3.100 5-3.100 3 0 5.500 2.300 5.500 5.600 0 4.500-3.500 8.200-10.500 13.700z"/></svg>';
  const UMB = [['#c8553d', '#e07a5f'], ['#2f7f79', '#4aa39b'], ['#7a5aa6', '#9d7fc6'], ['#c98a1b', '#e6ab3f']];
  const umb = ([a, b]) => `<svg class="cg-um" viewBox="0 0 100 62"><path d="M50 40V61" stroke="#6b4a2b" stroke-width="3"/><path d="M50 4C24 4 6 20 3 42c8-6 16-6 23.500 0 7.500-6 16-6 23.500 0 7.500-6 16-6 23.500 0C81 36 89 36 97 42 94 20 76 4 50 4z" fill="${a}"/><path d="M50 4C38 8 28 24 26.500 42c7.500-6 16-6 23.500 0 7.500-6 16-6 23.500 0C72 24 62 8 50 4z" fill="${b}"/><path d="M50 4v38M50 4C38 8 28 24 26.500 42M50 4c12 4 22 20 23.500 38" fill="none" stroke="#fff6" stroke-width="1.500"/><circle cx="50" cy="4" r="3.500" fill="#6b4a2b"/></svg>`;
  const BASKET = `<g><path d="M14 20h92l-11 33a6 6 0 0 1-6 4H31a6 6 0 0 1-6-4z" fill="#c99549"/><path d="M18 31h84M21.500 42h77" stroke="#9c6b28" stroke-width="3"/><path d="M34 22l5 34M51 22l2 35M69 22l-2 35M86 22l-5 34" stroke="#e6bd78" stroke-width="4"/><rect x="9" y="14" width="102" height="10" rx="5" fill="#8a5a1f"/><path d="M14 17.500h92" stroke="#d9a65a" stroke-width="2" stroke-dasharray="7 5"/></g>`;
  const KID = `<svg class="cg-kid" viewBox="0 0 120 142"><g class="cg-legs"><path class="l1" d="M50 122v13" stroke="#4a3b30" stroke-width="9" stroke-linecap="round"/><path class="l2" d="M70 122v13" stroke="#4a3b30" stroke-width="9" stroke-linecap="round"/></g>
    <path d="M44 98h32l9 27a3 3 0 0 1-3 4H38a3 3 0 0 1-3-4z" fill="#3f8f7a"/><path d="M52 98l8 12 8-12" fill="#f7f1e1"/><path d="M38.500 114h43l2 6.500h-47z" fill="#e8b84a"/><path d="M43 103C33 96 26 78 27 56M77 103c10-7 17-25 16-47" fill="none" stroke="#3f8f7a" stroke-width="11" stroke-linecap="round"/>
    <circle cx="60" cy="80" r="23" fill="#ffe0bd"/><path d="M36.500 82C34 62 46 54 60 54s26 8 23.500 28c-3-9-8-13-13-15-7 5-18 6-24 3-4 2-7 6-10 12z" fill="#3a2a22"/><circle cx="37" cy="66" r="7.500" fill="#3a2a22"/><circle cx="83" cy="66" r="7.500" fill="#3a2a22"/><path d="M30.500 70.500l13-9M76.500 61.500l13 9" stroke="#d8553d" stroke-width="3.500" stroke-linecap="round"/>
    <g class="f0"><circle cx="51" cy="84" r="3.200" fill="#2b211c"/><circle cx="69" cy="84" r="3.200" fill="#2b211c"/><path d="M55.500 92q4.500 4 9 0" fill="none" stroke="#8c4a35" stroke-width="2.500" stroke-linecap="round"/></g>
    <g class="f1"><path d="M47 85q4-5 8 0M65 85q4-5 8 0" fill="none" stroke="#2b211c" stroke-width="3" stroke-linecap="round"/><path d="M53 90q7 10 14 0z" fill="#b8442f"/></g>
    <g class="f2"><path d="M47 82l7 4-7 4M73 82l-7 4 7 4" fill="none" stroke="#2b211c" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/><path d="M55 96q5-4 10 0" fill="none" stroke="#8c4a35" stroke-width="2.500" stroke-linecap="round"/></g>
    <circle cx="45" cy="91" r="4" fill="#f7a58c" opacity=".7"/><circle cx="75" cy="91" r="4" fill="#f7a58c" opacity=".7"/>${BASKET}<circle cx="27" cy="54" r="6.500" fill="#ffe0bd"/><circle cx="93" cy="54" r="6.500" fill="#ffe0bd"/></svg>`;
  const SCENE = `<svg class="cg-sc" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="cgS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe0e2"/><stop offset=".6" stop-color="#e9f0dc"/><stop offset="1" stop-color="#f8ecd0"/></linearGradient><linearGradient id="cgM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fffaf0" stop-opacity=".85"/></linearGradient></defs>
    <rect width="1200" height="700" fill="url(#cgS)"/><circle cx="600" cy="250" r="90" fill="#fff6da" opacity=".8"/>
    <path d="M0 470 130 330 220 400 360 260 470 390 560 330 700 440 820 290 930 400 1060 300 1200 430V700H0z" fill="#a9cdc8"/><rect y="330" width="1200" height="200" fill="url(#cgM)"/>
    <path d="M0 560 160 450 300 530 420 470 560 560 740 480 900 550 1040 460 1200 540V700H0z" fill="#7fb0a2"/><rect y="450" width="1200" height="150" fill="url(#cgM)"/>
    <g class="cg-gd"><rect width="1200" height="700" fill="#ffb95e" opacity=".34"/></g><path d="M0 620q150-50 300-14t300 0 300 0 300-10V700H0z" fill="#8fb06a"/><path d="M0 652h1200v48H0z" fill="#d9c79c"/><path d="M0 652h1200" stroke="#b9a26c" stroke-width="5"/><path d="M110 652l-22 48M290 652l-14 48M470 652l-6 48M650 652l3 48M830 652l12 48M1010 652l20 48" stroke="#c0ab78" stroke-width="4"/><g class="cg-la">${[430, 520, 680, 770].map((x, i) => `<g class="n${i % 2}"><path d="M${x} 652V566h${i < 2 ? 20 : -20}v8" fill="none" stroke="#6b4a2b" stroke-width="5"/><circle cx="${x + (i < 2 ? 20 : -20)}" cy="592" r="34" fill="#ffd45e" opacity=".4"/><rect x="${x + (i < 2 ? 20 : -20) - 12}" y="575" width="24" height="32" rx="10" fill="#e4573d"/><path d="M${x + (i < 2 ? 20 : -20) - 6} 575h12M${x + (i < 2 ? 20 : -20) - 6} 607h12" stroke="#ffd45e" stroke-width="5"/></g>`).join('')}</g></svg>`;

  function css() {
    if (document.getElementById('cgCss')) return;
    const s = document.createElement('style'); s.id = 'cgCss';
    s.textContent = `#cgOv{position:fixed;inset:0;z-index:9990;display:flex;flex-direction:column;overflow:hidden;color:#23302c;background:#e9f0dc;font:18px/1.5 "PingFang TC","Microsoft JhengHei","Noto Sans TC","WenQuanYi Zen Hei",system-ui,sans-serif;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;overscroll-behavior:none}
#cgOv *{box-sizing:border-box}:where(#cgOv) button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}#cgOv button:focus-visible{outline:3px solid #1c5fc4;outline-offset:2px}#cgOv p{margin:0}
.cg-sc{position:absolute;inset:0;width:100%;height:100%}
.cg-hud{position:relative;z-index:3;display:flex;align-items:center;gap:8px;padding:calc(6px + env(safe-area-inset-top)) 10px 6px;max-width:900px;width:100%;margin:0 auto}
.cg-hud button{width:46px;height:46px;border-radius:23px;border:2px solid #b9a26c;background:#fffaf0;padding:9px;flex:none}.cg-hud button svg{display:block;width:100%;height:100%}
.cg-pg{font-weight:800;font-size:18px;white-space:nowrap;font-variant-numeric:tabular-nums}.cg-ht{display:flex;gap:4px;margin-left:auto}.cg-ht svg{width:28px;height:26px;fill:#d8432f;transition:transform .3s}.cg-ht svg.x{fill:#fffaf0;stroke:#9a8a66;stroke-width:1.500;transform:scale(.82)}
.cg-co i{position:absolute;left:0;bottom:0;height:6px;width:100%;background:#2f9e6b;transform:scaleX(0);transform-origin:0 50%;transition:transform .4s}.cg-co.near{border-color:#c98a1b;background:#ffe9a3}.cg-co.near i{background:#d8432f}
.cg-co{position:relative;overflow:hidden;display:flex;align-items:center;gap:5px;font-weight:800;min-width:78px;font-variant-numeric:tabular-nums;background:#fffaf0;border:2px solid #b9a26c;border-radius:23px;height:46px;padding:0 12px 0 8px}.cg-co svg{width:24px;height:24px}
.cg-q{position:relative;z-index:3;width:calc(100% - 20px);max-width:820px;margin:0 auto;background:#fffaf0;border:3px solid #8a5a1f;border-radius:16px;padding:12px 16px;text-align:center}
.cg-qt{font:700 clamp(25px,6.400vw,38px)/1.35 "Segoe UI",Roboto,"Helvetica Neue","PingFang TC","Microsoft JhengHei","WenQuanYi Zen Hei",sans-serif;text-wrap:balance}.cg-qt.w{font-size:clamp(34px,9vw,54px)}
.cg-gap{display:inline-block;min-width:2.600em;border-bottom:4px solid #c8553d;line-height:1}.cg-gap.ok{color:#17693f;border-color:#17693f;min-width:0;padding:0 .1em}
.cg-qt .cg-cue{display:block;font-size:.62em;font-weight:600;color:#5a6660}
.cg-f{position:relative;z-index:2;flex:1;min-height:0;width:100%;max-width:820px;margin:0 auto;cursor:grab}
.cg-a{position:absolute;left:0;top:0;display:flex;flex-direction:column;align-items:center;will-change:transform;pointer-events:none;transition:opacity .35s}
.cg-um{display:block;margin-bottom:-2px}.cg-sl{background:#fffdf6;border:2.500px solid #6b4a2b;border-radius:9px;padding:6px 7px;text-align:center;font-weight:800;line-height:1.200;color:#1f2a27;box-shadow:0 3px 0 #6b4a2b33;max-width:100%}
.cg-a.ok .cg-sl{background:#c9efd3;border-color:#17693f}.cg-a.no .cg-sl{background:#ffd9d1;border-color:#b3301c}.cg-a.gone{opacity:0}
.cg-p{position:absolute;left:0;bottom:0;will-change:transform;pointer-events:none}.cg-p>div{transform-origin:50% 100%}.cg-kid,.cg-bk{display:block;width:100%;height:auto;overflow:visible}.cg-p.hero .cg-bk{position:relative;z-index:1}.cg-hero{display:flex;justify-content:center;margin-top:-8%}
.cg-kid .f1,.cg-kid .f2,.cg-p.joy .f0,.cg-p.ouch .f0{display:none}.cg-p.joy .f1,.cg-p.ouch .f2{display:block}.cg-p.joy>div{animation:cgJ .45s ease-out}.cg-p.ouch>div{animation:cgO .4s}.cg-p.run .l1{animation:cgL .28s infinite alternate}.cg-p.run .l2{animation:cgL .28s infinite alternate-reverse}
@keyframes cgJ{40%{transform:translateY(-20px)}}@keyframes cgO{25%{transform:rotate(-7deg)}75%{transform:rotate(7deg)}}@keyframes cgL{from{transform:translateY(0)}to{transform:translateY(-7px)}}
.cg-go{position:absolute;left:50%;top:56%;transform:translate(-50%,-50%);z-index:4;white-space:nowrap;min-height:58px;padding:0 24px;border-radius:30px;border:3px solid #8a5a1f;background:#ffd45e;font-size:21px;font-weight:800;overflow:hidden}.cg-go i{position:absolute;left:0;bottom:0;height:6px;width:100%;background:#c8553d;transform-origin:0 50%}
.cg-tip{position:absolute;left:0;right:0;top:calc(56% + 42px);text-align:center;font-weight:700;font-size:18px;z-index:3;pointer-events:none}.cg-tip span{background:#fffaf0e6;border-radius:14px;padding:4px 14px}
.cg-fx{position:absolute;z-index:5;transform:translate(-50%,0);font-weight:900;font-size:28px;color:#8a5200;white-space:nowrap;pointer-events:none;animation:cgU 1.500s ease-out forwards;text-align:center;line-height:1.200;text-shadow:0 0 6px #fffaf0,0 0 6px #fffaf0,0 0 3px #fffaf0}.cg-fx small{display:block;font-size:19px;color:#17693f}@keyframes cgU{0%{opacity:0;margin-top:12px}18%,70%{opacity:1;margin-top:0}100%{opacity:0;margin-top:-26px}}
.cg-cv{position:absolute;inset:0;pointer-events:none}.cg-gd,.cg-la .n0,.cg-la .n1{opacity:0;transition:opacity .8s}[data-lv="1"] .cg-la .n0,[data-lv="2"] .cg-la g,[data-lv="3"] .cg-la g,[data-lv="3"] .cg-gd{opacity:1}[data-lv="2"] .cg-gd{opacity:.5}
#cgOv.shk .cg-f{animation:cgK .3s}@keyframes cgK{20%{transform:translateX(-7px)}45%{transform:translateX(6px)}70%{transform:translateX(-3px)}}
.cg-tg{display:flex;gap:8px;margin:8px 0 4px}.cg-tg button{flex:1;min-height:50px;border:2px solid #b9a26c;border-radius:25px;background:#fff;font-weight:700;font-size:17px;padding:0 4px;white-space:nowrap}.cg-tg button[aria-pressed=true]{border-color:#17693f;background:#dcf2e1}
.cg-lo{display:block;background:#fff0bf;border:3px solid #c98a1b;border-radius:16px;padding:8px 18px;font-size:24px;color:#5c3b00}
.cg-bx{position:absolute;inset:0;z-index:8;background:#26332ecc;display:flex;align-items:center;justify-content:center;padding:14px}.cg-bi{background:#fffaf0;border-radius:20px;border:3px solid #8a5a1f;width:100%;max-width:560px;max-height:100%;display:flex;flex-direction:column;overflow:hidden}
.cg-bd{overflow:auto;padding:18px 18px 8px;touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}.cg-bi.fin .cg-ft{padding-top:14px;border-top:1px solid #d8c48a}.cg-bi.fin .cg-ft button{flex:0 1 92px;min-height:66px}.cg-bi.fin .cg-ft .p{flex:1 1 150px;font-size:26px}.cg-ft{display:flex;flex-wrap:wrap;gap:10px;padding:12px 18px 16px}.cg-ft button{flex:1 1 130px;min-height:58px;border-radius:29px;border:2px solid #b9a26c;background:#fff;font-weight:800;font-size:20px;padding:0 12px}#cgOv .cg-ft .p{background:#17693f;border-color:#17693f;color:#fff}
.cg-h{font-size:27px;font-weight:900;line-height:1.300}.cg-c{text-align:center}.cg-s{font:700 24px/1.400 "Segoe UI",Roboto,"PingFang TC","Microsoft JhengHei","WenQuanYi Zen Hei",sans-serif;margin:6px 0!important}.cg-you{font-size:19px;color:#9b2a18;font-weight:700}.cg-why{font-size:21px;font-weight:700;margin:8px 0 14px!important;background:#fff0bf;border-radius:12px;padding:8px 14px}
.cg-card{border:2px solid #e0b84a;border-radius:14px;background:#fff;padding:12px 14px;margin:0 0 10px}.cg-card h4{margin:0 0 4px;font-size:21px;line-height:1.350}.cg-card .r{font-size:19px;line-height:1.600}.cg-card .r b{color:#b42318}.cg-card .e{border-top:1px dashed #d8c48a;margin-top:8px;padding-top:8px;font-size:20px;font-weight:600;line-height:1.400}.cg-card .e small{display:block;color:#5a6660;font-size:17px;font-weight:400}
.cg-spk{border:2px solid #b9a26c!important;border-radius:24px;background:#fff;min-height:48px;padding:0 18px;font-weight:800;margin:4px 0 12px}
.cg-sp{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}.cg-sp button{min-width:0;min-height:54px;border-radius:14px;border:2px solid #b9a26c;background:#fff;font-weight:800;font-size:20px;padding:0;white-space:nowrap}.cg-spn{text-align:center;font-size:17px;line-height:1.45;margin:8px 0 4px!important}
.cg-vs{position:relative;z-index:4;display:flex;align-items:center;justify-content:center;gap:6px;margin:6px auto 0}.cg-vs b{min-width:116px;text-align:center;font-size:18px;background:#fffaf0;border-radius:14px;padding:3px 8px}.cg-vs button{width:52px;height:42px;border-radius:21px;border:2px solid #b9a26c;background:#fffaf0;font-weight:900;font-size:22px;line-height:1;padding:0}.cg-vs button:disabled{opacity:.4;cursor:default}.cg-sp button[aria-pressed=true]{border-color:#17693f;background:#dcf2e1;box-shadow:inset 0 0 0 2px #17693f}
.cg-st{display:flex;justify-content:center;gap:20px;margin:12px 0 14px}.cg-st div{text-align:center;font-size:17px}.cg-st div{white-space:nowrap}.cg-st b{display:block;font-size:34px;line-height:1.200;font-weight:900;font-variant-numeric:tabular-nums}
.cg-li{border-top:1px solid #d8c48a;padding:12px 0}.cg-li .cg-s{font-size:21px;margin:0!important}
@media (max-width:420px){.cg-hud{gap:6px;padding-left:8px;padding-right:8px}.cg-hud button{width:42px;height:42px;padding:8px}.cg-pg{font-size:16px}.cg-ht{gap:2px}.cg-ht svg{width:23px;height:22px}.cg-co{min-width:0;padding:0 9px;height:42px;font-size:16px}.cg-st{gap:12px}.cg-st b{font-size:25px}.cg-st div{font-size:16px}}
@media (max-height:480px){.cg-vs{position:absolute;top:calc(3px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);margin:0}.cg-vs button{height:38px;width:46px}.cg-hud{padding-top:4px;padding-bottom:3px}.cg-hud button,.cg-co{height:38px}.cg-hud button{width:38px;padding:7px}.cg-q{padding:3px 14px;border-width:2px}.cg-qt{font-size:23px!important}.cg-qt .cg-cue{display:inline;margin-right:.5em;font-size:.8em}.cg-tip{display:none}.cg-go{min-height:48px;top:48%}.cg-bd{padding-top:10px}.cg-ft{padding:6px 14px 8px}.cg-ft button{min-height:46px}}
@media (min-width:700px) and (min-height:600px){.cg-ht svg{width:34px;height:32px}.cg-pg{font-size:21px}.cg-tip{font-size:21px}}
@media (prefers-reduced-motion:reduce){.cg-p>div,.cg-p .l1,.cg-p .l2{animation:none!important}}`;
    document.head.appendChild(s);
  }

  /* ---------- 聲音：自己合成，沒有用任何音檔 ---------- */
  let AC = null;
  function tone(f, t, d, v, type) { try { const o = AC.createOscillator(), g = AC.createGain(), T = AC.currentTime + t; o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, T + d); o.connect(g).connect(AC.destination); o.start(T); o.stop(T + d + 0.05); } catch (e) { /* */ } }
  const PEN = [523, 587, 659, 784, 880, 1047, 1175, 1319];
  function snd(k, n = 0) {
    if (pref.mute || !AC) return;
    if (k === 'ok') { tone(150, 0, 0.12, 0.22); const b = Math.min(n, 5); [0, 1, 2].forEach(i => { tone(PEN[Math.min(7, b + i)], i * 0.075, 0.5, 0.13); tone(PEN[Math.min(7, b + i)] * 2, i * 0.075, 0.25, 0.04); }); }
    if (k === 'no') { tone(196, 0, 0.35, 0.16, 'triangle'); tone(147, 0.13, 0.5, 0.16, 'triangle'); }
    if (k === 'miss') { tone(262, 0, 0.2, 0.12, 'triangle'); tone(196, 0.1, 0.25, 0.12, 'triangle'); tone(110, 0.22, 0.4, 0.2); }
    if (k === 'drop') tone(330, 0, 0.18, 0.05);
    if (k === 'win') [0, 2, 4, 5, 7].forEach((p, i) => tone(PEN[p], i * 0.13, 0.7, 0.12));
    if (k === 'end') [4, 2, 1, 0].forEach((p, i) => tone(PEN[p] / 2, i * 0.18, 0.6, 0.12));
  }
  function talk(parts) {   // [[文字, 語言]…]，一段接一段念；回傳念完的 Promise
    const g = G; if (!g || pref.mute) return Promise.resolve();
    hush(); const my = ++g.tk;
    return (async () => {
      for (const [t, l] of parts) { if (G !== g || g.tk !== my) return;
        if (l === 'en' && g.o.say) { try { await g.o.say(t, g.it); } catch (e) { /* */ } continue; }
        if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
        await new Promise(res => { const u = new SpeechSynthesisUtterance(t); u.lang = l === 'en' ? 'en-US' : 'zh-TW'; u.rate = l === 'en' ? 0.85 : 1; const z = setTimeout(res, 1500 + t.length * (l === 'en' ? 130 : 330)); u.onend = u.onerror = () => { clearTimeout(z); res(); }; G.utt = u; try { speechSynthesis.speak(u); } catch (e) { res(); } }); }
    })();
  }
  function hush() { if (G) G.tk++; try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* */ } try { if (G && G.o.hush) G.o.hush(); } catch (e) { /* */ } }

  /* ---------- 手機返回鍵：只關掉遊戲，回到原本那一頁 ----------
     開局多放一格歷史紀錄；window 上先攔（capture），網站自己的返回處理就不會跟著跳走 */
  let back = '';   // 'eat'＝這次返回是我們自己收尾，不要讓網站看到；'pass'＝跳過重新整理留下的空格
  const onCg = () => { try { return !!(history.state && history.state.cg); } catch (e) { return false; } };
  const hAdd = () => { if (!back && !onCg()) try { history.pushState({ cg: 1 }, ''); } catch (e) { /* */ } };
  const hDrop = () => setTimeout(() => { if (!G && !back && onCg()) { back = 'eat'; history.back(); } }, 0);
  // FG_20261225：window 上的事件是照登記的先後叫的（capture 沒用），網站的返回處理會先跑 → 它先來問 CatchGame.pop(e)，true＝這次返回是遊戲的
  const popH = e => {
    if (e.cgDone != null) return e.cgDone; e.cgDone = false;
    if (back) { const b = back; back = ''; if (G) hAdd(); return (e.cgDone = b === 'eat'); }
    if (e.state && e.state.cg) { if (!G) { back = 'pass'; history.back(); } return (e.cgDone = true); }
    if (G) { quit(true); return (e.cgDone = true); }
    return false;
  };
  window.addEventListener('popstate', e => { if (popH(e)) e.stopImmediatePropagation(); }, true);

  /* ---------- 一局 ---------- */
  function run(el, o) {
    stop(); css();
    const items = (o.items || []).filter(x => x && x.opts && x.opts.length > 1);
    if (!items.length) { if (o.onQuit) o.onQuit({ win: false, quit: true, score: 0, coins: 0, items: [], left: [] }); return false; }
    const ov = document.createElement('div'); ov.id = 'cgOv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '接答案'); ov.tabIndex = -1;
    ov.innerHTML = `${SCENE}<div class="cg-hud"><button data-c="quit" aria-label="離開"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button><button data-c="pause" aria-label="暫停"><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg></button><span class="cg-pg"></span><span class="cg-ht" role="img"></span><span class="cg-co"><span>0</span>&nbsp;分${o.best > 0 ? '<i></i>' : ''}</span></div><div class="cg-q" aria-live="polite"><div class="cg-qt"></div></div><div class="cg-vs"><button data-v="-1" aria-label="慢一點">－</button><b aria-live="polite"></b><button data-v="1" aria-label="快一點">＋</button></div><div class="cg-f"></div>`;
    (el || document.body).appendChild(ov);
    const $ = s => ov.querySelector(s);
    G = { o, ov, $, all: items, queue: items.slice(), at: 0, done: new Map(), hearts: HEARTS, streak: 0, best: 0, coins: 0, pts: 0, pt: [], lv: 0, mids: 0, hold: 0, state: 'intro', px: 0, tx: null, key: 0, ans: [], tk: 0, lane: [], wrong: [], got: 0 };
    $('.cg-f').innerHTML = `<canvas class="cg-cv" aria-hidden="true"></canvas><div class="cg-p${o.hero ? ' hero' : ''}"><div>${o.hero ? `<svg class="cg-bk" viewBox="4 10 112 50">${BASKET}</svg><div class="cg-hero">${o.hero}</div>` : KID}</div></div>`;
    G.pl = $('.cg-p'); G.cv = $('.cg-cv'); G.cx = G.cv.getContext('2d'); ov.dataset.lv = 0; hud(); hudV(); bind(); size(); G.px = G.W / 2; place(0); intro();
    if (o._now) { shut(); ask(); } G.last = performance.now(); G.raf = requestAnimationFrame(tick); ov.focus();
    return true;
  }
  function size() {
    const f = G.$('.cg-f'), W = f.clientWidth, H = f.clientHeight, n = (G.ans.length || 4);
    G.W = W; G.H = H; if (G.cv.width !== W || G.cv.height !== H) { G.cv.width = W; G.cv.height = H; } G.lw = W / n; G.short = H < 330;
    G.pw = Math.max(64, Math.min(130, W / 4 * 0.96, H * (G.short ? 0.36 : 0.24))); G.pl.style.width = G.pw + 'px';
    G.gr = Math.min(26, H * 0.04); G.pl.style.bottom = G.gr + 'px';
    G.rim = H - G.gr - (G.pl.offsetHeight || G.pw * 1.18) + G.pw * 0.13;   // 竹簍口的高度
  }
  function hud() {
    const { $ } = G; $('.cg-pg').textContent = `${Math.min(G.at + 1, G.queue.length)} / ${G.queue.length}`;
    if (G.o.free) { $('.cg-ht').innerHTML = `<b style="font-size:17px;white-space:nowrap">對 ${G.got} 題${G.o.need ? `（${G.o.need} 題過關）` : ''}</b>`; $('.cg-co').style.display = 'none'; return; }
    $('.cg-ht').innerHTML = [0, 1, 2].map(i => HEART.replace('<svg', `<svg class="${i < G.hearts ? '' : 'x'}"`)).join(''); $('.cg-ht').setAttribute('aria-label', `還有 ${G.hearts} 顆心`);
    const c = $('.cg-co span'); if (c) c.textContent = G.pts.toLocaleString();
    const b = $('.cg-co i'); if (b) { b.style.transform = `scaleX(${Math.min(1, G.pts / G.o.best)})`; $('.cg-co').classList.toggle('near', G.pts >= G.o.best * 0.8); }
  }
  const qHtml = (it, a) => { const m = /^（([^）]*)）\s*(.*)$/.exec(it.q), cue = m ? `<span class="cg-cue">${esc(m[1])}</span>` : '', t = m ? m[2] : it.q;
    return cue + esc(t).replace('___', a ? `<span class="cg-gap ok">${esc(a)}</span>` : '<span class="cg-gap">&nbsp;</span>'); };
  const full = it => it.say || it.q.replace(/^（[^）]*）\s*/, '').replace('___', it.opts[0]).replace(/\s*—\s*/, '. ');
  const hasGap = it => it.q.includes('___');

  function ask() {
    const it = G.it = G.queue[G.at], g = G; G.state = 'read'; G.t = 0; hud();
    const qt = G.$('.cg-qt'); qt.className = 'cg-qt' + (hasGap(it) ? '' : ' w'); qt.innerHTML = qHtml(it);
    G.ov.querySelectorAll('.cg-a,.cg-go,.cg-tip').forEach(x => x.remove());
    const n = it.opts.length; let ord; do ord = shuf(it.opts.map((_, i) => i)); while (n > 2 && G.lane.length > 1 && G.lane.slice(-2).every(l => l === ord.indexOf(0)));
    G.lane.push(ord.indexOf(0));
    const cols = shuf(UMB), seq = shuf(ord.map((_, i) => i)); G.ans = ord.map((k, l) => ({ k, l, t: it.opts[k], d: seq.indexOf(l), ph: Math.random() * 6 })); size();
    // 四個答案字一樣大：最長的字放得進一條路就好
    const mx = G.lw * 0.96 - 22, cv = size.cv || (size.cv = document.createElement('canvas').getContext('2d')); cv.font = '800 100px "Segoe UI",Roboto,"PingFang TC","Microsoft JhengHei","WenQuanYi Zen Hei",sans-serif';
    const longest = Math.max(...it.opts.flatMap(o => (/[\u3400-\u9fff]/.test(o) ? [o.slice(0, Math.min(4, o.length))] : o.split(' '))).map(w => cv.measureText(w).width));
    const fs = Math.max(15, Math.min(G.short ? 22 : G.W > 600 ? 32 : 27, mx / longest * 100 * 0.97));
    for (const a of G.ans) { const d = document.createElement('div'); d.className = 'cg-a'; d.style.width = G.lw * 0.96 + 'px'; d.innerHTML = umb(cols[a.l % 4]) + `<div class="cg-sl" style="font-size:${fs}px">${esc(a.t)}</div>`; d.querySelector('svg').style.width = Math.min(G.lw * 0.8, G.short ? 58 : G.W > 600 ? 120 : 82) + 'px'; G.$('.cg-f').appendChild(d); a.el = d; a.h = d.offsetHeight; a.y = 6; }
    G.read = readOf();   // 「慢」：看完自己按才開始掉
    const b = document.createElement('button'); b.className = 'cg-go'; b.innerHTML = '看完了，開始掉<i></i>'; b.onclick = drop; G.$('.cg-f').appendChild(b); G.bar = b.querySelector('i'); if (!G.read) G.bar.style.display = 'none';
    if (G.at < 2) { const t = document.createElement('div'); t.className = 'cg-tip'; t.innerHTML = `<span>${matchMedia('(pointer:coarse)').matches ? '手指左右滑，用竹簍接' : '按 ← → 移動，用竹簍接'}</span>`; G.$('.cg-f').appendChild(t); }
    G.pl.classList.remove('joy', 'ouch'); draw(); void g;
  }
  function drop() {
    if (!G || G.state !== 'read') return; try { if (AC && AC.state !== 'running') AC.resume(); } catch (e) { /* */ } G.state = 'fall'; G.t = 0; G.ov.querySelectorAll('.cg-go,.cg-tip').forEach(x => x.remove());
    G.dur = durOf(); G.gap = G.dur * 0.17; snd('drop'); G.ov.focus();
  }
  const X = a => (a.l + 0.5) * G.lw;
  function draw() { const tm = performance.now() / 1000; for (const a of G.ans) { if (!a.el || a.stop) continue; const sw = Math.sin(tm * 1.7 + a.ph) * Math.min(5, G.lw * 0.05); a.el.style.transform = `translate3d(${a.l * G.lw + G.lw * 0.02 + sw}px,${a.y}px,0) rotate(${sw * 0.4}deg)`; } }
  /* 粒子：一張小畫布，最多 70 顆，沒有東西在飛就不畫；手機跑不動會自己減量 */
  function perf(g, ms) { g.slowN = ms > 30 && ms < 200 ? (g.slowN || 0) + 1 : Math.max(0, (g.slowN || 0) - 0.5); if (g.slowN > 40) { g.lite = true; g.ov.classList.add('lite'); } }
  const PET = ['#f2a0a8', '#ffd45e', '#fff3c4', '#e07a5f', '#8fd0b0'];
  const fxOn = () => !pref.nofx;
  const buzz = p => { if (!pref.nobz) try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* */ } };
  function burst(x, y, n, up, cols) { const g = G; if (!fxOn()) return; if (g.lite) n = Math.ceil(n / 3); for (let i = 0; i < n && g.pt.length < 70; i++) { const a = Math.PI * (1.12 + 0.76 * Math.random()), v = up * (0.45 + Math.random() * 0.75); g.pt.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 3 + Math.random() * 5, s: Math.random() * 6, w: (Math.random() - 0.5) * 12, l: 0.7 + Math.random() * 0.6, c: cols[i % cols.length], g: 620 }); } }
  function dust(g, dt) {
    if (g.lv > 0 && fxOn() && !g.lite && Math.random() < dt * (g.lv * 1.6) && g.pt.length < 40) g.pt.push({ x: Math.random() * g.W, y: -8, vx: 14 + Math.random() * 24, vy: 40 + Math.random() * 30, r: 3 + Math.random() * 3, s: 0, w: 2, l: 9, c: PET[Math.floor(Math.random() * 3)], g: 0 });
    if (!g.pt.length) { if (g.cl) return; g.cl = true; } else g.cl = false;
    const c = g.cx; c.clearRect(0, 0, g.W, g.H);
    g.pt = g.pt.filter(p => { p.l -= dt; if (p.l <= 0 || p.y > g.H) return false; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.s += p.w * dt; c.globalAlpha = Math.min(1, p.l * 2.5); c.fillStyle = p.c; c.beginPath(); c.ellipse(p.x, p.y, p.r, p.r * 0.55, p.s, 0, 7); c.fill(); return true; }); c.globalAlpha = 1;
  }
  function mood() { const l = G.streak >= 8 ? 3 : G.streak >= 5 ? 2 : G.streak >= 3 ? 1 : 0; if (l !== G.lv) { G.lv = l; G.ov.dataset.lv = l; } }
  function place(v) { G.pl.style.transform = `translate3d(${G.px - G.pw / 2}px,0,0) rotate(${Math.max(-6, Math.min(6, v * 0.008))}deg)`; G.pl.classList.toggle('run', Math.abs(v) > 30); }
  function tick(now) {
    if (!G) return; const g = G; if (g.last) perf(g, now - g.last); const dt = Math.max(0, Math.min(0.05, (now - g.last) / 1000)); g.last = now; g.raf = requestAnimationFrame(tick);
    if (g.box) return; if (g.hold > 0) { g.hold -= dt; return; } dust(g, dt);
    // 小徒弟
    const sp = Math.max(420, g.W * 1.15), old = g.px; let tx = g.key ? g.px + g.key * sp * dt : g.tx; if (g.key) g.tx = null;
    if (tx != null) { tx = Math.max(g.pw * 0.42, Math.min(g.W - g.pw * 0.42, tx)); g.px += g.key ? tx - g.px : (tx - g.px) * (1 - Math.exp(-dt * 26)); }
    place((g.px - old) / Math.max(dt, 0.001));
    if (g.state === 'read') { g.t += dt; if (g.read) { if (g.bar) g.bar.style.transform = `scaleX(${Math.max(0, 1 - g.t / g.read)})`; if (g.t >= g.read) drop(); } draw(); return; }
    if (g.state !== 'fall') return draw();
    g.t += dt;
    for (const a of g.ans) {
      if (a.stop) continue; const t = g.t - a.d * g.gap; if (t < 0) continue;
      const was = a.y + a.h, rim = Math.max(g.rim, 6 + a.h + 20); a.y = 6 + (rim - 6 - a.h) * (t / g.dur);
      if (was < rim && a.y + a.h >= rim && Math.abs(X(a) - g.px) < g.lw * 0.42) { a.k === 0 ? good(a) : bad(a); if (g.state !== 'fall') break; continue; }
      if (a.y + a.h > g.H - g.gr + 4) { a.stop = true; if (a.k === 0) { bad(null); break; } a.el.classList.add('gone'); }
    }
    draw();
  }
  function fx(html, x, y) { const d = document.createElement('div'); d.className = 'cg-fx'; d.innerHTML = html; G.$('.cg-f').appendChild(d); const h = d.offsetWidth / 2 + 6; d.style.left = Math.max(h, Math.min(G.W - h, x)) + 'px'; d.style.top = y + 'px'; setTimeout(() => d.remove(), 1550); }
  function good(a) {
    const g = G, it = g.it; g.state = 'show'; a.stop = true; a.el.classList.add('ok'); g.ans.forEach(b => { if (b !== a) b.el.classList.add('gone'); });
    const first = !g.done.has(it.key), mid = Math.abs(X(a) - g.px) < g.lw * 0.12; let c = 0; g.streak++; g.best = Math.max(g.best, g.streak);
    const p = first ? Math.round((100 + 20 * Math.min(10, g.streak - 1) + (mid ? 50 : 0)) * MUL[pref.v]) : 20; if (mid) g.mids++; if (fxOn()) g.hold = g.streak >= 5 ? 0.09 : 0.06; g.pts += p;   // 分數：連對越多越高，速度越快倍數越高；再接一次的題 20 分
    if (first) { g.done.set(it.key, true); g.got++; if (g.o.onAnswer) try { g.o.onAnswer(it, true); } catch (e) { /* */ } if (g.o.earn) { try { c = +g.o.earn(it, pay(g.streak, it.again)) || 0; } catch (e) { /* */ } g.coins += c; } }
    snd('ok', g.streak - 1 + (mid ? 2 : 0)); buzz(g.streak >= 5 ? [18, 30, 18] : 18); mood(); burst(g.px, g.rim + 6, (mid ? 24 : 9) + Math.min(16, g.streak * 2), 300 + Math.min(160, g.streak * 20), PET); g.pl.classList.add('joy'); hud();
    const rec = g.o.best > 0 && !g.rec && g.pts > g.o.best; if (rec) g.rec = true;
    fx((mid ? '<small style="color:#b3301c;font-size:23px">正中！</small>' : '') + (g.o.free ? '對了！' : `+${p} 分`) + (g.streak > 1 ? `<small>連對 ${g.streak} 題${g.o.drop && g.o.goal && g.o.goal(g.streak) || ''}</small>` : '') + (c ? `<small style="color:#8a5200">金幣 +${c.toLocaleString()}</small>` : ''), g.short ? g.px + (g.px > g.W / 2 ? -1 : 1) * g.lw * 0.95 : g.px, g.short ? Math.max(2, g.rim - 95) : Math.max(4, g.rim - a.h - 112));
    if (rec) setTimeout(() => { if (G === g) fx('<span class="cg-lo">破紀錄了！</span>', g.W / 2, g.H * 0.12); }, 350);
    if (g.o.drop) { let t = ''; try { t = g.o.drop(g.streak) || ''; } catch (e) { /* */ } if (t) { g.loot = t; setTimeout(() => { if (G === g) { fx(`<span class="cg-lo">${t}</span>`, g.W / 2, g.H * 0.3); snd('win'); buzz([30, 40, 30, 40, 60]); burst(g.W / 2, g.H * 0.45, 30, 380, ['#ffd45e', '#fff3c4', '#e6ab3f']); } }, 650); } }
    if (hasGap(it)) g.$('.cg-qt').innerHTML = qHtml(it, it.opts[0]);
    setTimeout(() => { if (G === g && a.el) { a.el.style.transition = 'transform .35s ease-in,opacity .35s'; a.el.style.transform += ' translateY(34px) scale(.55)'; a.el.classList.add('gone'); } }, 420);
    const min = new Promise(r => setTimeout(r, pref.v > 4 ? 750 : pref.v > 1 ? 950 : 1500)), cap = new Promise(r => setTimeout(r, pref.v > 4 ? 750 : pref.v > 1 ? 950 : 5000));
    const at = g.at; Promise.all([min, Promise.race([cap, talk([[full(it), 'en']])])]).then(() => { const go = () => { if (G !== g || g.at !== at || g.state !== 'show') return; if (g.box) return setTimeout(go, 300); next(); }; go(); });
  }
  function bad(a) {
    const g = G, it = g.it; g.state = 'card'; g.streak = 0; if (!g.o.free) g.hearts--; snd(a ? 'no' : 'miss'); buzz(a ? [60, 40, 60] : 90); mood(); if (fxOn()) { g.ov.classList.remove('shk'); void g.ov.offsetWidth; g.ov.classList.add('shk'); } { const y = g.ans.find(b => b.k === 0); if (!a && y) burst(X(y), g.H - g.gr, 12, 150, ['#c0ab78', '#e8dcb8']); } g.pl.classList.add('ouch'); if (a) { a.stop = true; a.el.classList.add('no'); }
    g.ans.forEach(b => { if (b.k === 0) b.el.classList.add('ok'); });
    if (!g.done.has(it.key)) { g.done.set(it.key, false); g.wrong.push({ it, got: a ? a.t : '' }); if (g.o.onAnswer) try { g.o.onAnswer(it, false); } catch (e) { /* */ } }
    if (g.hearts > 0 && !it._re && !g.o.free) g.queue.push(Object.assign({}, it, { _re: 1 }));   // 接錯的題最後再來一次
    hud(); setTimeout(() => { if (G === g) explain(it, a ? a.t : ''); }, 900);
  }
  function next() { G.at++; if (G.at >= G.queue.length) return end(true); ask(); }

  /* ---------- 小視窗 ---------- */
  function box(body, btns, cls) {
    const g = G; shut(); const b = g.box = document.createElement('div'); b.className = 'cg-bx'; b.innerHTML = `<div class="cg-bi ${cls || ''}"><div class="cg-bd">${body}</div><div class="cg-ft">${btns.map((x, i) => `<button data-b="${i}" class="${x[2] || ''}">${x[0]}</button>`).join('')}</div></div>`;
    g.ov.appendChild(b); const t0 = performance.now(); btns.forEach((x, i) => (b.querySelector(`[data-b="${i}"]`).onclick = () => { if (performance.now() - t0 < 350) return; x[1](); }));
    g.pri = () => { const p = b.querySelector('.cg-ft .p'); if (p) p.click(); }; return b;
  }
  function shut() { if (G && G.box) { G.box.remove(); G.box = null; G.pri = null; G.last = performance.now(); if (G.redo) { G.redo = false; if (G.state === 'read') { G.lane.pop(); ask(); } } } }
  const TG = `<div class="cg-tg"><button data-t="mute">聲音</button>${typeof navigator !== 'undefined' && navigator.vibrate ? '<button data-t="nobz">震動</button>' : ''}<button data-t="nofx">特效</button></div>`;
  function togs(b) { const L = { mute: '聲音', nobz: '震動', nofx: '特效' }; b.querySelectorAll('[data-t]').forEach(x => { const k = x.dataset.t, d = () => { x.setAttribute('aria-pressed', String(!pref[k])); x.textContent = L[k] + (pref[k] ? ' 關' : ' 開'); }; d(); x.onclick = () => { pref[k] = !pref[k]; keep(); d(); if (k === 'mute' && pref.mute) hush(); if (k === 'nofx' && pref.nofx) { G.pt = []; G.cx.clearRect(0, 0, G.W, G.H); } if (k === 'nobz') buzz(30); }; }); }
  function intro() {
    const b = box(`<p class="cg-h cg-c">接答案</p>${G.o.title ? `<p class="cg-c">${esc(G.o.title)}</p>` : ''}${G.o.best ? `<p class="cg-c" style="font-weight:700">最高分 ${(+G.o.best).toLocaleString()}</p>` : ''}${G.o.note ? `<p class="cg-c">${esc(G.o.note)}</p>` : ''}<p style="margin-top:12px">先看題目，再左右移動，用竹簍接住<b>對的答案</b>，${G.o.rule || '接得越正分數越高。接錯或漏接，會少一顆心。'}</p><p style="margin:14px 0 6px;font-weight:800">掉落速度</p><div class="cg-sp">${[1, 2, 3, 4, 5].map(n => `<button data-s="${n}">${VN[n]}</button>`).join('')}</div><p class="cg-spn"></p>${TG}${G.o.alt ? `<button data-alt style="display:block;margin:6px auto 0;border:0;background:none;text-decoration:underline;font-size:18px;min-height:46px;padding:0 12px">${esc(G.o.alt.label)}</button>` : ''}`, [['離開', () => quit(true)], ['開始', () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); } catch (e) { /* */ } shut(); ask(); G.ov.focus(); }, 'p']]);
    { const x = b.querySelector('[data-alt]'); if (x) x.onclick = () => { const f = G.o.alt.fn; stop(); f(); }; }
    const dr = () => { b.querySelectorAll('[data-s]').forEach(x => x.setAttribute('aria-pressed', String(pref.v === +x.dataset.s))); b.querySelector('.cg-spn').innerHTML = (pref.v === 1 ? '看完題目自己按才開始掉' : '時間到自動掉') + (G.o.free ? '' : `，分數 ×${MUL[pref.v]}`) + '<br>玩到一半也可以按 ＋、－ 換速度'; };
    b.querySelectorAll('[data-s]').forEach(x => (x.onclick = () => { setV(+x.dataset.s); dr(); })); dr(); togs(b);
  }
  const plain = h => String(h).replace(/<br\s*\/?>/g, '。').replace(/<[^>]+>/g, '').replace(/⚠️/g, '注意，').replace(/→/g, '，變成，').replace(/＋/g, '加').replace(/＝/g, '，等於，').replace(/…/g, '');
  function explain(it, got) {
    const c = it.card, last = G.hearts <= 0;
    const read = () => talk([[full(it), 'en'], [plain(it.why || ''), 'zh'], ...(c && c.p && hasGap(it) ? [[plain(c.n), 'zh']] : [])]);
    const b = box(`<p class="cg-you">${got ? `你接到的是 <b>${esc(got)}</b>` : '對的答案掉到地上了'}</p><p class="cg-s">${hasGap(it) ? qHtml(it, it.opts[0]) : `${esc(it.q)} <span class="cg-gap ok">${esc(it.opts[0])}</span>`}</p><p class="cg-why">${esc(it.why || '')}</p><button class="cg-spk" data-r>🔊 念給我聽</button>
      ${c ? `<div class="cg-card"><h4>${esc(c.n)}</h4><div class="r">${c.p || ''}</div>${(c.ex || []).slice(0, 2).map(e => `<div class="e">${esc(e[0])}<small>${esc(e[1])}</small></div>`).join('')}</div>` : ''}`,
    [[last ? '看結果' : '我懂了，繼續', () => { hush(); shut(); last ? end(false) : next(); G && G.ov.focus(); }, 'p']]);
    b.querySelector('[data-r]').onclick = read; read();
  }
  function pause() { if (!G || G.box || G.state === 'end') return; hush(); togs(box('<p class="cg-h cg-c" style="margin-bottom:12px">先休息一下</p>' + TG, [['離開', () => quit(true)], ['繼續', () => { shut(); G.ov.focus(); }, 'p']])); }
  function quit(sure) {
    if (!G) return; if (!sure && G.state !== 'intro') { if (G.box) return; hush(); return void box('<p class="cg-h cg-c">要離開嗎？</p><p class="cg-c" style="margin-top:8px">' + (G.o.quitTip || '已經接對的題會算，還沒玩到的下次再接。') + '</p>', [['離開', () => quit(true)], ['繼續玩', () => { shut(); G.ov.focus(); }, 'p']]); }
    const r = result(false); r.quit = true; const f = G.o.onQuit; stop(); if (f) f(r);
  }
  function result(win) { return { win, quit: false, score: G.pts, right: G.got, n: G.all.length, best: G.best, coins: G.coins, items: G.all.map(x => ({ key: x.key, ok: G.done.get(x.key) === true, seen: G.done.has(x.key) })), left: G.all.filter(x => !G.done.has(x.key)).map(x => x.key) }; }
  function end(win) {
    if (G.o.noEnd) { const r = result(win), f = G.o.onDone; stop(); if (f) f(r); return; }
    G.state = 'end'; G.ov.querySelectorAll('.cg-a,.cg-go,.cg-tip').forEach(x => x.remove()); G.ans = []; snd(win ? 'win' : 'end');
    const r = result(win), o = G.o; let extra = ''; try { extra = (o.onResult && o.onResult(r)) || ''; } catch (e) { /* */ }
    const again = () => { stop(); run(null, Object.assign({}, o, { _now: true, best: Math.max(+o.best || 0, r.score), items: shuf(o.items) }, o.remake ? o.remake(r) : {})); };
    const btns = [[o.doneLabel || '回去', () => { stop(); if (o.onDone) o.onDone(r); }, o.noAgain ? 'p' : '']]; if (!o.noAgain) btns.push(['再一局', again, 'p']);
    box(`<p class="cg-h cg-c">${win ? (G.wrong.length ? '全部接完了！' : '一題都沒接錯！') : '三顆心用完了'}</p>${o.best != null || r.score ? `<p class="cg-c" style="font-size:44px;font-weight:900;line-height:1.2;margin-top:6px">${r.score.toLocaleString()} 分</p><p class="cg-c" style="font-weight:700">${!r.score ? '' : r.score > (+o.best || 0) ? (o.best ? `新紀錄！比上次多 ${(r.score - o.best).toLocaleString()} 分` : '第一個紀錄！') : r.score === +o.best ? '追平最高分！再多 1 分就破紀錄' : `最高分 ${(+o.best).toLocaleString()}，差 ${(o.best - r.score + 1).toLocaleString()} 分破紀錄`}</p>` : ''}<div class="cg-st"><div><b>${r.right}<span style="font-size:.6em"> / ${G.all.length}</span></b>一次就接對</div><div><b>${G.best}</b>最長連對</div><div><b>${G.mids}</b>正中</div>${o.earn ? `<div><b>${r.coins.toLocaleString()}</b>金幣</div>` : ''}</div>${extra}
      ${G.wrong.length ? `<p class="cg-h" style="font-size:21px;margin-bottom:6px">再看一次接錯的題</p>${G.wrong.map(({ it, got }) => `<div class="cg-li"><p class="cg-s">${hasGap(it) ? qHtml(it, it.opts[0]) : `${esc(it.q)} <span class="cg-gap ok">${esc(it.opts[0])}</span>`}</p><p class="cg-you">${got ? `你接到 ${esc(got)}` : '漏接了'}</p><p>${esc(it.why || '')}</p></div>`).join('')}` : ''}`, btns, 'fin');
    if (win && fxOn()) { G.pt = []; } if (r.score > (+o.best || 0)) buzz([30, 40, 30, 40, 80]);
  }

  /* ---------- 操作 ---------- */
  function bind() {
    const g = G, f = g.$('.cg-f'), at = e => { g.tx = e.clientX - f.getBoundingClientRect().left; };
    g.kd = e => {
      if (G !== g || e.metaKey || e.ctrlKey || e.altKey) return; if (!g.ov.contains(document.activeElement)) g.ov.focus();
      const k = e.key, L = k === 'ArrowLeft' || k === 'a' || k === 'A', R = k === 'ArrowRight' || k === 'd' || k === 'D';
      if (k === 'Shift') return; if (k === 'Tab') { const l = [...(g.box || g.ov).querySelectorAll('button')], i = l.indexOf(document.activeElement); e.preventDefault(); e.stopImmediatePropagation(); if (l.length) l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus(); return; } e.stopImmediatePropagation();
      if (g.box) { if (k === 'Enter' && !(document.activeElement && g.box.contains(document.activeElement))) { e.preventDefault(); if (!e.repeat && g.pri) g.pri(); } return; }
      if (L || R) { e.preventDefault(); g.key = L ? -1 : 1; }
      else if (k >= '1' && k <= '4' && +k <= g.ans.length) { g.key = 0; g.tx = (+k - 0.5) * g.lw; }
      else if (k === 'ArrowDown' || k === ' ' || k === 'Enter') { if (k === 'Enter' && document.activeElement && document.activeElement.matches('#cgOv .cg-hud button')) return; e.preventDefault(); if (!e.repeat) drop(); }
      else if (k === '+' || k === '=' || k === '-') { e.preventDefault(); setV(pref.v + (k === '-' ? -1 : 1)); }
      else if (k === 'Escape' || k === 'p') pause();
    };
    g.ku = e => { if (/^(ArrowLeft|a|A)$/.test(e.key) && g.key < 0) g.key = 0; if (/^(ArrowRight|d|D)$/.test(e.key) && g.key > 0) g.key = 0; };
    g.vis = () => { if (document.hidden) { g.key = 0; if (g.state === 'read' || g.state === 'fall') pause(); } };
    g.bl = () => { g.key = 0; g.dn = false; }; g.ph = () => { if (G === g && g.at && g.state !== 'end' && g.o.onSave) try { g.o.onSave(result(false)); } catch (e) { /* */ } };
    window.addEventListener('blur', g.bl); hAdd(); window.addEventListener('pagehide', g.ph);
    g.rs = () => { if (G !== g) return; const r = g.px / (g.W || 1); if (g.state === 'read' && !g.box) { size(); g.px = r * g.W; g.lane.pop(); return ask(); } size(); g.px = r * g.W; if (g.state === 'read') g.redo = true; for (const a of g.ans) if (a.el) a.el.style.width = g.lw * 0.96 + 'px'; place(0); };
    window.addEventListener('keydown', g.kd, true); window.addEventListener('keyup', g.ku, true); document.addEventListener('visibilitychange', g.vis); window.addEventListener('resize', g.rs);
    f.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; g.dn = true; at(e); try { f.setPointerCapture(e.pointerId); } catch (x) { /* */ } }); f.addEventListener('pointermove', e => { if (g.dn) at(e); }); ['pointerup', 'pointercancel'].forEach(n => f.addEventListener(n, () => { g.dn = false; }));
    g.ov.querySelectorAll('[data-v]').forEach(x => (x.onclick = () => { setV(pref.v + +x.dataset.v); g.ov.focus(); }));
    g.ov.querySelector('[data-c=quit]').onclick = () => quit(); g.ov.querySelector('[data-c=pause]').onclick = pause;
  }
  function stop() { if (!G) return; const g = G; hush(); G = null; cancelAnimationFrame(g.raf); window.removeEventListener('keydown', g.kd, true); window.removeEventListener('keyup', g.ku, true); document.removeEventListener('visibilitychange', g.vis); window.removeEventListener('resize', g.rs); window.removeEventListener('blur', g.bl); window.removeEventListener('pagehide', g.ph); g.ov.remove(); hDrop(); }
  return { run, stop, pop: popH, fromGram, fromWords, playing: () => !!G, _g: () => G };
})();
