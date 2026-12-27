'use strict';
/* CNN 跟讀複習：照「加字日期」分批，第 1、2、4、7、15 個學習日各讀一次；每 10 個字一組。
   每個字：念 2 次 → 播影片原句（YouTube 嵌入，只播那一句）→ 停 0.5 秒 → 下一個字；一組讀完自動接下一組。
   進度存在瀏覽器（localStorage「<版本>:cnnread」），有登入代號時會跟著雲端存檔同步到其他裝置。
   只用到 CNN 的字，不影響會考／康軒／翰林。需要 app.js 的 screen、Speech、CNN_WORDS 等。 */
(function () {
  // 版本＝sync.js 的 data-ver（和雲端同步、growth.js 同一個）；以前看網址，單字術的遊戲頁 /play/ 網址沒有 jhvocab-game → 讀錯存檔，角色頁變 Lv.1（2026-12-19）
  const VER = (window.SITE && window.SITE.ver) || ((document.querySelector('script[data-ver]') || {}).dataset || {}).ver || (location.pathname.includes('jhvocab-game') ? 'jhvocab-game' : 'jhvocab');   // 自製影片網站接冒險版的存檔
  const KEY = VER + ':cnnread';
  // 自製影片網站（單字術-影音互動）：index.html 設 window.SITE = { own: true }。影片、字幕、回播句子都是自己的（vid/*.json，不加密、不用登入）；
  // 別的影片（CNN、課本影片）的回播片段在這裡不播（只留字）
  const OWN = !!(window.SITE && window.SITE.own);
  let _ownYt = null;
  const ownYt = () => _ownYt || (_ownYt = new Set((window.CNN && window.CNN.ownyt) || []));
  const OFFSETS = [0, 1, 3, 6, 14];   // 第 1、2、4、7、15 個學習日
  const SIZE = 10;
  const pad = n => String(n).padStart(2, '0');
  const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const kkS = (w, k) => (window.kkShow ? window.kkShow(w, k) : (k ? '[' + k + ']' : ''));   // 兩種念法：[A] / [B]（words.js 的 KK_ALT）

  /* ---------- 🔧 發音不對：只有管理員看得到（2026-12-14） ----------
     管理員＝雲端 worker 的 ADMIN_IDS 裡的代號（名單不寫在網頁裡）。用 /pron-usage 的 stats 問一次，
     結果記在 localStorage，沒確認之前一律藏起來；body 加上 cnr-admin 才顯示字卡和測驗題上的 🔧。 */
  (function adminFix() {
    const st = document.createElement('style');
    st.textContent = 'body:not(.cnr-admin) #cnrFix, body:not(.cnr-admin) .pr-fix { display: none !important; }';
    document.head.appendChild(st);
    let a = null;
    try { a = JSON.parse(localStorage.getItem('jhvocab-sync') || 'null'); } catch (e) { a = null; }
    if (!a || !a.id || !a.pw) return;
    const CK = 'cnr-admin';
    let c = null;
    try { c = JSON.parse(localStorage.getItem(CK) || 'null'); } catch (e) { c = null; }
    const apply = ok => document.body && document.body.classList.toggle('cnr-admin', !!ok);
    if (c && c.id === a.id) apply(c.ok);
    if (c && c.id === a.id && Date.now() - (c.t || 0) < 86400000) return;   // 一天問一次
    fetch('https://jhvocab-pron.s41335.workers.dev/pron-usage', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ act: 'stats', id: a.id, pw: a.pw }) })
      .then(r => {
        if (r.ok || r.status === 401 || r.status === 403) {   // 網路斷線時不改上次的結果
          localStorage.setItem(CK, JSON.stringify({ id: a.id, ok: r.ok, t: Date.now() }));
          apply(r.ok);
        }
      }).catch(() => {});
  })();

  /* ---------- 進度 ---------- */
  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    return Object.assign({ days: [], done: {} }, s || {});
  }
  function save(s) {
    // 只留 60 天內的完成紀錄
    const cut = ymd(new Date(Date.now() - 60 * 86400000));
    try { rvFold(s, cut); } catch (e) { /* */ }
    try { wcFold(s, cut); } catch (e) { /* */ }   // 每組複習時鐘：清掉以前先記下做過幾次（2026-12-22）
    for (const k of Object.keys(s.done)) if (k.slice(0, 10) < cut) delete s.done[k];
    if (s.wco) for (const k of Object.keys(s.wco)) if (k < cut) delete s.wco[k];   // WCLOCK_20261225
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { localStorage.removeItem(KEY + '-prewc'); localStorage.setItem(KEY, JSON.stringify(s)); }   // 放不下：先丟掉換算前的備份
    ysSoon();   // 龜石、御時術、御字術：存檔一變就看看有沒有新的（2026-12-21）
  }
  const words = () => allW().filter(w => w.added);
  /* ---------- 太簡單、不再複習的字（第一天的新單字清單裡劃掉的）----------
     s.skip = { 字: [1＝略過 / 0＝救回來, 改的時間(ms)] }，誰後改用誰的（跟著代號同步，電腦版也不排） */
  const skipSet = s => new Set(Object.entries((s || load()).skip || {}).filter(([, v]) => v && +v[0]).map(([k]) => k));
  function setSkip(lemmas, on) {
    const s = load(), t = Date.now(), m = (s.skip = s.skip || {});
    for (const l of lemmas) m[l] = [on ? 1 : 0, t];
    save(s);
    if (window.Sync && Sync.on && Sync.push) Sync.push(false).catch(() => {});   // 馬上存上雲端，電腦版也不排
  }
  /* ---------- 內建字庫（雅思…）：和電腦版一樣先篩「認得／不認得」，不認得的才加進來背 ----------
     s.decks = { 代號: { add: {字: 加入日期}, known: {字: 日期} } }（跟著代號同步，電腦版也會加進生字庫）
     CNN.decks = { 代號: { name, tag, audio, words:[{id,w,kk,zh,ex,exzh,form,a,ax}] } }（編號和電腦版加進來以後一樣） */
  let _hyd = false;
  const _bz = new WeakSet(), _jx = new WeakSet();
  // 國中例句（2026-12-22 使用者「把網站做齊全」）：翰林／康軒沒有課文影片原句的字，用 AI 例句（用字不超過那一課；tools/make_jhex.py 產生）
  const JHEX_FILE = 'audio/jhex_2225719c.js';
  const BADZH = { nigger: 'n. 黑人（極度侮辱的歧視字）', negro: 'n. 黑人（過時的舊稱，會冒犯人）' };   // 歧視字的中文寫清楚（說明在下面 BADW）
  // PUB1_20261227 使用者：分類名稱改成「翰練」這種（怕被誤以為是出版社官方）。要換名字改這張表；字庫 id、存檔不動
  const PUBN = { '翰林': '翰練', '康軒': '康練', '南一': '南練', '龍騰': '龍練', '三民': '三練', '東大': '東練' }, pubN = s => String(s == null ? "" : s).replace(/翰林|康軒|南一|龍騰|三民|東大/g, m => PUBN[m]);
  const PUBNOTE = '<p class="muted" style="font-size:12px;line-height:1.4;margin:0 0 6px;text-align:center">本站與各出版社無關，版本只用來對照課次</p>';
  const DECKS = () => {
    const D = (window.CNN && window.CNN.decks) || {};
    for (const d of Object.values(D)) if (d && typeof d.name === 'string') d.name = pubN(d.name.replace(/（對應(.+?)版(.*?)）/, '($1$2)'));   // DN1_20261225 使用者：「國中(翰林)」
    // 大字庫（托福、雅思）的字放在另外的檔案（audio/deck_*.js，loadDecks 載入）
    if (window.CNN_DECKS) for (const [k, v] of Object.entries(window.CNN_DECKS)) if (D[k] && !(D[k].words || []).length && !dkMiss(k)) D[k].words = v;
    if (!_hyd && window.WORDS) {   // 國中的字：音標、中文用單字王本來的資料（words.js），cnn.js 只放編號和課次
      _hyd = true;
      const J = new Map([...(window.WORDS || []), ...(window.EXTRA_WORDS || [])].map(w => [w.id, w]));
      for (const d of Object.values(D)) for (const x of d.words || []) {
        const w = x.j && J.get(x.j);
        if (w) { if (x.kk == null) x.kk = wfO(w, 'kk') || ''; if (x.zh == null) x.zh = wfO(w, 'zh') || ''; if (x.pos == null) x.pos = wfO(w, 'pos') || ''; }   // 原本的值（單字修正表另外套）
      }
    }
    if (window.CNN && (!D.exs || !!D.exs.pt !== !wcDecks)) D.exs = { ...(wcDecks ? {} : { pt: 1 }), id: 'exs', name: '段考補充字', hide: 1, audio: '', noax: 1, words: wcDecks ? lmExsAll() : (_exsPt = _exsPt || lmExsAll().map(x => (dkXI[x.w] ? { ...x, id: dkXI[x.w][0] } : x)).concat({ id: 12071, w: 'thanksgiving', kk: '', pos: 'n.', zh: '感恩節', ex: '', exzh: '', form: 'thanksgiving', les: '' })) };   // 國中地圖 -4（2026-12-23）
    wfAll();   // 單字修正表（2026-12-21）
    if (window.JHEX) for (const [k, d] of Object.entries(D)) {
      const E = window.JHEX[k]; if (!E || !d.words || !d.words.length || _jx.has(d.words)) continue;
      _jx.add(d.words);
      for (const x of d.words) { const e = E[x.w]; if (e && !x.ex) { x.ex = e[0]; x.exzh = e[1]; if (e[2]) x.ax = e[2]; else x._nax = 1; } }
    }
    for (const d of Object.values(D)) if (d.words && d.words.length && !_bz.has(d.words)) { _bz.add(d.words); for (const x of d.words) if (BADZH[x.w]) x.zh = BADZH[x.w]; }   // 每個字庫只掃一次
    return D;
  };
  // 大字庫的檔案：檔名含內容雜湊，放在 audio/（離線快取跨版本保留，內容沒變就不用重新下載）
  let deckP = null;
  /* RSM1226 字庫分兩段載（2026-12-26 使用者測試：慢網路按「開始」約 1 分鐘沒反應）：
     先載「現在要用的」（選的字庫、加過字的字庫、地圖那一課的字庫），背過的字都認得出來就可以開始；其他的一個一個在背景載。
     還沒全部載好以前（wcDecks＝false）：DECKS() 只看得到 dkOn 裡的字庫，中途不會一直變；全部載好才一次放進來。
     背過的字有任何一個認不出來（電腦版分組、很久以前的字庫）→ 繼續載，直到認得出來或全部載完，才會排複習。 */
  let wcDecks = false;   // 大字庫全部載好了沒（還沒載好就不知道哪些字劃掉了，複習時鐘先不要存，除非 dkFit）
  const dkLow = m => { if (!wcDecks) { const c = localStorage.getItem('cnnDeck'); m.set('thanksgiving', c === 'jhh' || c === 'jhk' ? 12071 : 26885); } return m; };
  let _exsPt = null;
  const dkOn = new Set(), dkQ = {}, dkJs = () => (window.CNN && window.CNN.deckjs) || {};
  const dkMiss = k => !wcDecks && !!dkJs()[k] && !dkOn.has(k);   // 這個字庫還在路上
  const dkReset = () => { _hyd = false; _dw = null; _aw = null; _ap = null; };
  const dkScript = (f, low) => new Promise(res => {
    const sc = document.createElement('script'); if (low) try { sc.fetchPriority = 'low'; } catch (e) { /* */ }
    sc.src = f; sc.onload = sc.onerror = () => res(); document.head.appendChild(sc);
  });
  const dkGet = (k, low) => dkQ[k] || (dkQ[k] = (window.CNN_DECKS || {})[k] || !dkJs()[k] ? Promise.resolve() : dkScript(dkJs()[k], low));   // sync.js 可能已經載好了
  const dkUse = ks => { let n = 0; for (const k of ks) if (dkJs()[k] && (window.CNN_DECKS || {})[k] && !dkOn.has(k)) { dkOn.add(k); n++; } if (n) dkReset(); };
  const dkMate = k => (isTfn(k) ? ['toefl'] : /^jh/.test(k) ? [k, 'cap'] : k === 'hsg' ? [k, 'ceec'] : [k]);   // 課本字庫的「會考加強／學測加強」組用會考、學測字庫的字
  // 國中「段考考過」的字，有些也在別的字庫（編號用那邊的）。那些字庫還沒載好時，先照這張表用同一個編號：{ 字: [編號, 字庫] }（12-26 線上字庫算出來的）
  const dkXI = {"hurry up":[28286,"hst"],"cry out":[27725,"hsb"],"heat up":[28127,"hsg"],"believe it or not":[27206,"hsa"],"throw away":[28265,"hst"],"look on the bright side":[28373,"hst"],"after all":[27166,"hsa"],"on one's own":[27825,"hsg"],"in need":[28266,"hst"],"believe in":[28282,"hst"],"in total":[28242,"hst"],"tell A from B":[28222,"hst"],"further":[17546,"ceec"],"software":[13029,"ceec"],"laundry":[15924,"ceec"],"sincerely":[17386,"hsb"],"cheerful":[14341,"ceec"],"infection":[12967,"ceec"],"suddenly":[14885,"hst"],"instead":[12635,"ceec"],"float":[13892,"ceec"],"career":[12640,"ceec"],"tourist":[13982,"ceec"],"suppose":[13686,"ceec"],"turn to":[27800,"hsg"],"appearance":[13440,"ceec"],"set off":[27611,"hsb"],"scream":[13883,"ceec"],"pride":[13160,"ceec"],"on purpose":[27400,"hsa"],"turn out":[27812,"hsg"],"role model":[27642,"hsb"],"vision":[14912,"ceec"],"come in":[27850,"hsg"],"fall for":[28142,"hsg"],"come across":[27813,"hsg"],"crossroads":[26587,"hst"],"faraway":[26601,"jhn"],"break out":[27385,"hsa"],"run out of":[27975,"hsg"],"depend on":[28057,"hsg"],"make up":[28149,"hsg"],"turn down":[27961,"hsg"],"pay off":[27538,"hsb"],"hairy":[26589,"jhn"],"fall in love with":[27986,"hsg"],"miss out on":[28279,"hst"],"display":[14198,"ceec"],"stay away from":[28290,"hst"],"manners":[26802,"hsj"]};
  let dkB = null, dkBOK = false;
  const dkBase = () => dkB || (dkB = Promise.all([window.JHEX ? 0 : dkScript(JHEX_FILE), supAuto()]).then(() => { dkBOK = true; dkReset(); }));
  const dkMapD = s => { const c = ((s.lmap || {}).cur || {}).d, d0 = localStorage.getItem('cnnDeck'); return LM_DECKS[c] || isTfn(c) ? c : LM_DECKS[d0] ? d0 : 'jhh'; };
  function dkWant(tab) {   // 現在要用的字庫
    const s = load(), W = new Set(), add = k => { if (k) for (const x of dkMate(k)) if (dkJs()[x]) W.add(x); }, c = localStorage.getItem('cnnDeck');
    add(c || (c == null && guideStep() ? 'cap' : ''));
    const ng = ngList(s).sort((x, z) => z[1][2] - x[1][2])[0]; if (ng) add(ng[0]);   // 別台最後選的
    for (const [k, v] of Object.entries(s.decks || {})) if (Object.keys((v || {}).add || {}).length) add(k);
    if (!c) { add(((s.lmap || {}).cur || {}).d); add(localStorage.getItem('cnnDeckLast')); }
    if (tab === 'map') add(dkMapD(s));
    return [...W];
  }
  let dkFitK = '', dkFitV = false;
  function dkFit(s) {   // 背過的字都認得出來了嗎（認不出來就不能排複習、存時鐘）
    if (wcDecks) return true;
    if (!dkBOK) return false;
    s = s || load();
    const L = s.studio ? studioBatches(s).out : (s.learn || {}), k = [dkOn.size, s.studio ? 1 : 0, Object.entries(L).map(([d, a]) => d + ':' + (a || []).join()).join('|')].join('#');
    if (k === dkFitK) return dkFitV;
    const I = new Set(allP().map(w => w.id)), S = new Set(Object.values(L).flat().filter(Boolean));
    let v = [...S].every(id => I.has(id));
    if (v) {   // CNN 生字表的字要知道是不是「只有 CNN 才有」（cnnOff）
      const cb = ((window.CNN || {}).words || []).filter(w => S.has(w.id));
      if (cb.length) { const D = new Set(); for (const d of Object.values(DECKS())) for (const x of d.words || []) D.add(x.w); v = cb.every(w => D.has(w.w)); }
    }
    dkFitK = k; dkFitV = v; return v;
  }
  const dkOK = tab => wcDecks || (!/^(novel|gram|exam)$/.test(tab || '') && !(tab === 'map' && isTfn(dkMapD(load()))) && dkBOK && !dkWant(tab).some(dkMiss) && dkFit());   // 閱讀、文法、段考、托福故事地圖：照舊等全部
  async function dkNeed(ks, step) {   // 載 ks（＋認得出背過的字要的）；step(好了幾個, 一共幾個)
    let n = 0; const go = ks.filter(dkMiss), up = () => { if (step) step(n, go.length); };
    up(); await Promise.all([dkBase(), ...go.map(k => dkGet(k).then(() => { n++; up(); }))]); dkUse(go);
    if (dkFit()) return;
    const s = load(), more = [...Object.keys(ngObj(s.ngp)), ...Object.keys(localStorage).map(k => (/^cnr(?:JhLes|GrpAt|PackPick2):(.+)$/.exec(k) || [])[1]), 'ceec', 'toefl', 'ielts', 'toeic', ...Object.keys(dkJs())];
    for (const k of new Set(more)) { if (!k || !dkMiss(k)) continue; go.push(k); up(); await dkGet(k); n++; dkUse([k]); up(); if (dkFit()) return; }
  }
  function loadDecks() {   // 全部載好（先載要用的，其他的一個一個來，不搶聲音的網路）
    return deckP || (deckP = Promise.resolve().then(async () => {
      try { await dkNeed(dkWant()); } catch (e) { console.warn('dkNeed', e); }
      for (const k of Object.keys(dkJs())) if (dkMiss(k)) await dkGet(k, 1);
      await dkBase(); dkReset(); wcDecks = true; dkReset();
      if (depth) todayPing();   // 載入中就做完的：重算今天的任務
      const sel = document.getElementById('cnrDeck'); if (sel) { const I = new Map(deckInfo().map(d => [d.id, d])); for (const o of sel.options) if (o.dataset.w && I.get(o.value)) { o.textContent = dkOptTx(I.get(o.value)); delete o.dataset.w; } }
    }));
  }
  const dkOptTx = d => (DECKS()[d.id] || {}).opt || `${String(d.name).replace(/・(.+)$/, '（$1）')}${dkMiss(d.id) ? '' : `（共 ${d.total} 字）`}`;   // TFBOPT_20261227 手機 360px 放得下：有 opt（托福小說）就用短名
  // 打開清單時要用的字庫還沒好：馬上換成「載入中」，好了自己接著開。回傳 true＝先不要畫
  let dkTok = 0;
  function dkHold(msg, tab) {
    const me = ++dkTok;
    if (dkOK(tab)) { loadDecks(); return false; }
    screen(`<div class="card center stack" id="dkLoad" style="margin-top:24px"><div class="start-icon">📚</div><h2 style="margin:0">載入中…</h2>
      <div style="height:12px;border-radius:99px;background:rgba(127,140,170,.25);overflow:hidden"><u id="dkBar" style="display:block;height:100%;width:4%;border-radius:99px;background:#2f6fe4;transition:width .4s"></u></div>
      <p class="muted" id="dkTx" style="margin:0">正在準備你的單字</p><div id="dkSlow"></div>${dkOK('today') ? '<button class="btn" id="dkGo">先去「今日」</button>' : ''}</div>`, { crumb: '看影片學單字' });
    { const b = document.getElementById('dkGo'); if (b) b.onclick = () => showList('', 'today'); }   // 閱讀、文法、段考要等全部載好：可以先去做別的
    const t0 = Date.now(), at = { n: 0, m: 1, t: t0 }, el = id => document.getElementById(id), on = () => me === dkTok && !!el('dkLoad');
    const step = (n, m) => { if (n !== at.n) at.t = Date.now(); at.n = n; at.m = m; };
    const tm = setInterval(() => {
      if (!on()) return clearInterval(tm);
      const f = (at.n + (at.n < at.m ? 0.9 * (1 - Math.exp(-(Date.now() - at.t) / 9000)) : 0)) / Math.max(1, at.m);
      el('dkBar').style.width = Math.max(4, Math.min(98, f * 100)).toFixed(0) + '%';
      el('dkTx').textContent = `正在準備你的單字${at.m > 1 ? `（${Math.min(at.n + 1, at.m)} / ${at.m}）` : ''}`;
      const sec = (Date.now() - t0) / 1000, sl = el('dkSlow');
      if (sec > 6 && !sl.firstChild) sl.innerHTML = '<p class="muted small" style="margin:0">網路比較慢，第一次要等一下，下次打開就快了。</p>';
      if (sec > 60 && !sl.querySelector('button')) { sl.insertAdjacentHTML('beforeend', '<button class="btn" style="margin-top:10px">🔄 重新整理</button>'); sl.querySelector('button').onclick = () => location.reload(); }
    }, 200);
    const all = /^(novel|gram|exam)$/.test(tab || '') || (tab === 'map' && isTfn(dkMapD(load())));
    (async () => {
      try {
        if (all) { const T = Object.keys(dkJs()), c = setInterval(() => step(T.filter(k => (window.CNN_DECKS || {})[k]).length, T.length), 200); await loadDecks(); clearInterval(c); }
        else { loadDecks(); await dkNeed(dkWant(tab), step); }
        if (on() && !dkOK(tab)) await loadDecks();   // 有檔案沒載到（斷線）：照舊等全部試過，有什麼用什麼
      } catch (e) { console.warn('dkHold', e); await loadDecks(); }
      clearInterval(tm); if (on()) showList(msg, tab);
    })();
    return true;
  }
  let _aw = null, _awRaw = null, _awBase = null, _dw = null, JCLIP = null, _awJ = null, jclipTry = '';
  // 同一個字好幾個字庫都有：先用「現在選的字庫」那一份（分課字庫的例句配合那一課的主題，2026-12-18）
  const deckList = () => { const e = Object.entries(DECKS()), k = localStorage.getItem('cnnDeck') || ''; return e.sort((a, b) => (b[0] === k) - (a[0] === k)); };
  let _dwK = null;
  // 指定字庫裡的那一筆（跟 deckWord 同樣的欄位）
  const _dwIn = {};
  function deckWordIn(did, lemma) {
    const d = DECKS()[did]; if (!d || !d.words) return null;
    let c = _dwIn[did];
    if (!c || c.a !== d.words) { c = _dwIn[did] = { a: d.words, m: new Map() }; for (const x of d.words) if (!c.m.has(x.w)) c.m.set(x.w, x); }
    const x = c.m.get(lemma); if (!x) return null;
    const u = (f, dflt) => /^https?:/.test(f || '') ? f : d.audio + (f || dflt);
    return { did, x, au: x.j || x.t ? '' : u(x.a, x.w + '.mp3'), ax: x._nax || !x.ex || (x.j && !x.ax) || (did === 'sup' && !x.ax) || (d.noax && !x.ax) ? '' : u(x.ax, x.w + '_ex.mp3'), j: x.j || 0, tts: x.t ? 1 : 0 };
  }
  function deckWord(lemma) {
    DECKS();   // 先套好單字修正表（DECKS 裡會 wfAll），下面建 _dw 的時候就不會被清掉
    if (_dw && _dwK !== (localStorage.getItem('cnnDeck') || '')) _dw = null;
    if (!_dw) {
      _dw = new Map(); _dwK = localStorage.getItem('cnnDeck') || '';
      for (const [did, d] of deckList()) for (const x of d.words || []) if (!_dw.has(x.w)) {
        const u = (f, dflt) => /^https?:/.test(f || '') ? f : d.audio + (f || dflt);   // 補充包：發音直接指到別的字庫的檔
        _dw.set(x.w, { did, x, au: x.j || x.t ? '' : u(x.a, x.w + '.mp3'), ax: x._nax || !x.ex || (x.j && !x.ax) || (d.id === 'sup' && !x.ax) || (d.noax && !x.ax) ? '' : u(x.ax, x.w + '_ex.mp3'), j: x.j || 0, tts: x.t ? 1 : 0 });
      }
      // 國中（沒選字庫、或選的是國中課本字庫）：同一個字別的字庫也有時，中文用國中課本那一份（2026-12-22 使用者試玩：block 在八上第 5 課是「街區」，會考字庫寫「大塊」）
      if (!_dwK || isJH(_dwK)) {
        const JD = DECKS(), jo = [_dwK, 'jhh', 'jhk', 'jhn'].filter((k, i, a) => k && isJH(k) && JD[k] && a.indexOf(k) === i), seen = new Set();
        for (const k of jo) for (const x of JD[k].words || []) {
          if (seen.has(x.w) || !x.zh) continue; seen.add(x.w);
          const e = _dw.get(x.w); if (e && !isJH(e.did) && e.x.zh !== x.zh) _dw.set(x.w, { ...e, x: { ...e.x, zh: x.zh, pos: x.pos || '' } });
        }
      }
    }
    return _dw.get(lemma);
  }
  // 所有的字＝CNN 的字＋在手機版從字庫加的字（電腦版還沒同步上來的）
  function allW() {
    wfAll();
    const base = (window.CNN && window.CNN.words) || [];
    const raw = localStorage.getItem(KEY) || '';
    if (_aw && raw === _awRaw && base === _awBase && _awJ === JCLIP) return _aw;
    const s = load(), have = new Set(base.map(w => w.w));
    const lrn = new Set(Object.values(s.learn || {}).flat());   // 已經背過的編號（複習照這些排）
    const zm = s.zhm || {};   // 我的翻譯（手機版或電腦版改的，誰後改用誰的）
    const myZh = w => { const m = zm[w.w]; return m && m[0] ? { ...w, zh: m[0], pos: '' } : w; };
    const out = base.map(w => { const d = (w.deck || (SUPD && SUPD.has(w.w))) && deckWord(w.w); return myZh(d ? { ...w, au: d.au || w.au, ax: d.did === 'sup' && !w.deck ? w.ax : d.ax, j: d.j || w.j, ...(d.did === 'sup' ? { ex2: d.x.ex, ex2zh: d.x.exzh } : {}) } : w); });
    for (const [did, v] of Object.entries(s.decks || {})) {
      for (const [lem, date] of Object.entries(v.add || {}).sort((a, b) => (a[1] || '').localeCompare(b[1] || ''))) {
        const dA = deckWordIn(did, lem), dB = deckWord(lem);   // 2026-12-23：用加進來的那個字庫的編號，換選別的字庫也不會變
        const d = dB && lrn.has(dB.x.id) && !(dA && lrn.has(dA.x.id)) ? dB : dA || dB;   // 舊存檔：當初記成哪個編號就用哪個
        if (!d || have.has(lem)) continue;
        have.add(lem);
        out.push(myZh({ id: d.x.id, w: lem, kk: d.x.kk, pos: d.x.pos || '', zh: d.x.zh, ex: d.x.ex, exzh: d.x.exzh, form: d.x.form, added: date, deck: did, au: d.au, ax: d.ax, j: d.j, tts: d.tts, ex2: d.x.ex2 || '', ex2zh: d.x.ex2zh || '' }));
      }
    }
    // 在「看影片學生字」加的字（電腦版還沒同步上來的）：用影片那一句當例句、播那一段
    for (const [lem, v] of Object.entries(s.vadd || {}).sort((a, b) => (a[1].d || '').localeCompare(b[1].d || ''))) {
      if (have.has(lem) || !v.id) continue;
      have.add(lem);
      const vo = OWN && v.yt && !ownYt().has(v.yt) ? { ...v, yt: '', t0: 0, t1: 0, ex: '', exzh: '' } : v;   // 自製影片網站：別的影片的片段不播
      out.push(myZh({ id: vo.id, w: lem, kk: vo.kk, pos: vo.pos || '', zh: vo.zh, ex: vo.ex, exzh: vo.exzh, form: vo.form, yt: vo.yt, t0: vo.t0, t1: vo.t1, added: vo.d, tts: 1 }));
    }
    // 翰林影片的句子（只有自己和朋友名單看得到）：還沒有影片原句的字，複習時回播那一句
    if (JCLIP) for (let i = 0; i < out.length; i++) {
      const w = out[i], c = !w.yt && jclipOf(w.w, w.deck);
      if (c) out[i] = { ...w, yt: c[0], t0: c[1], t1: c[2], ex: c[3], exzh: c[4], form: c[5] || w.w, ax: '' };
    }
    _aw = out; _awRaw = raw; _awBase = base; _awJ = JCLIP;
    return out;
  }
  // 課本影片的回播句子：康軒字庫的字先找康軒影片（Vimeo）那一句，沒有再用一般的（翰林）
  function jclipOf(w, did) { return (did === 'jhk' && JCLIP.__jk && JCLIP.__jk[w]) || JCLIP[w]; }
  // 國中字庫（康軒、翰林）：不用篩字，全部的字都當成選好的生字，照課每 10 個一組
  const isJH = did => /^jh/.test(did || '');
  // 照課次分組的字庫：國中（不用篩字）＋高中翰林（照課次，也可以篩字）
  const hasLes = did => isJH(did) || /^hs[a-z]$/.test(did || '') || did === 'sup' || did === 'ele' || did === 'tfb';   // 托福・另一個林雨安：照小說課次（2026-12-27）   // 國小基礎字：年段＋主題（2026-12-18）   // 高中各版本分課字庫（hsa、hsb…）也照課次（2026-12-18）
  // 內建字庫（國中、托福、雅思…）都照字庫順序先分好組，點了就背；國中照課次，其他每 50 字一段
  const isFix = did => !!did;
  const EX_PER = 50;
  const lesOf = (x, i, n) => x.les || `第 ${Math.floor(i / EX_PER) * EX_PER + 1}–${Math.min(n, Math.floor(i / EX_PER) * EX_PER + EX_PER)} 字`;
  let _ap = null, _apW = null, _apK = null;
  /* FX7_DKL_20261226 同一個字好幾個字庫都有（can：康軒「罐頭」、會考「能；可以」）：正在背的那一課（地圖、課次組）的字庫有這個字，
     中文、例句、發音就用那一課字庫的。只換顯示的內容，編號、字庫標記（記在 s.decks 哪個字庫）都不變，背過的紀錄、複習排程不會分家。 */
  let _dkP = '';
  const dkCtx = (p, g) => (g && g.b && g.b.jh && g.b.deck) || (p && p.lm && p.lm.d) || '';
  function dkOv(w, P, zm) {
    if (!w.deck || w.deck === P) return w;
    const e = deckWordIn(P, w.w); if (!e) return w;
    const c0 = w.yt && JCLIP && jclipOf(w.w, w.deck); if (w.yt && !(c0 && c0[0] === w.yt)) return w;   // 自己的影片句子：不動
    const x = e.x, m = zm[w.w];
    let o = { ...w, kk: x.kk || w.kk, pos: x.pos || '', zh: x.zh || w.zh, ex: x.ex || '', exzh: x.exzh || '', form: x.form || w.w, au: e.au, ax: e.ax, j: e.j || w.j, tts: e.tts, ex2: x.ex2 || '', ex2zh: x.ex2zh || '', c: x.c || w.c || '', yt: '', t0: 0, t1: 0 };
    const c = JCLIP && jclipOf(w.w, P);
    if (c) o = { ...o, yt: c[0], t0: c[1], t1: c[2], ex: c[3], exzh: c[4], form: c[5] || w.w, ax: '' };
    if (m && m[0]) { o.zh = m[0]; o.pos = ''; }   // 我的翻譯還是優先
    return o;
  }
  // 段考考過的補充字（段考題那串整理、老師審過）：{課: [[編號, 字, 詞性, 中文, 例句, 例句中文]]}；h＝翰林、k＝康軒；cut＝該版課本教過、從會考加強扣掉的字
  const LM_EXS = {"h7a-01":[[7700001,"people person","n.","善於和人相處的人","My cousin is really a people person.","我表姊真的很會和人相處。"],[7700002,"no wonder","phr.","難怪","It is one o'clock. No wonder I'm hungry.","已經一點了，難怪我餓了。"]],"h7a-02":[[7700003,"have a cold","phr.","感冒","My favorite uncle has a cold today.","我最喜歡的叔叔今天感冒了。"]],"h7a-03":[[7700004,"hurry up","phr.","快一點","Hurry up! The bus is here.","快一點！公車來了。"],[7700005,"wait for","phr.","等候","Please wait for me at the museum.","請在博物館等我。"],[7700006,"watch out","phr.","小心","Watch out! The table is wet.","小心！桌子是濕的。"]],"h7a-04":[[7700007,"can eat a horse","phr.","非常餓","I'm so hungry. I can eat a horse!","我好餓，餓到吃得下一匹馬！"],[7700008,"swimming pool","n.","游泳池","Let's go to the swimming pool this Saturday.","我們這星期六去游泳池吧。"],[7700009,"soft","adj.","柔軟的","This new sofa is very soft.","這張新沙發很柔軟。"]],"h7a-05":[[7700010,"think about","phr.","考慮","We are thinking about a birthday party.","我們正在考慮辦生日派對。"],[7700011,"prepare for","phr.","為…做準備","Dad is preparing for Thanksgiving dinner.","爸爸正在準備感恩節晚餐。"],[7700012,"Christmas Eve","n.","聖誕夜；平安夜","We watch a movie on Christmas Eve.","我們在平安夜看電影。"],[7700013,"night market","n.","夜市","Let's eat at the night market this Friday.","這週五我們去夜市吃東西吧。"],[7700014,"in bed","phr.","在床上（睡覺、休息）","It's ten o'clock, and he is in bed.","現在十點，他在床上睡覺。"],[7700015,"work out","phr.","健身；運動","He is working out in the gym now.","他現在正在健身房運動。"],[7700016,"chat","v.","聊天","They are chatting in the living room.","他們正在客廳聊天。"]],"h7a-06":[[7700017,"show around","phr.","帶人參觀","Can you show me around the zoo?","你可以帶我參觀動物園嗎？"],[7700018,"in danger","phr.","有危險","Some tigers are in danger now.","有些老虎現在有危險。"],[7700019,"cry out","phr.","大叫","\"Help! A bear!\" the boy is crying out.","「救命！有熊！」男孩正大聲喊叫。"],[7700020,"find one's feet","phr.","（到新環境後）漸漸適應","He is finding his feet in his new class.","他正在漸漸適應新班級。"],[7700021,"help ... with","phr.","幫忙某人做…","Please help me with my report.","請幫我做報告。"],[7700022,"a group of","phr.","一群","I see a group of monkeys in the tree.","我看見樹上有一群猴子。"],[7700023,"sports field","n.","運動場","We are playing baseball on the sports field now.","我們現在正在運動場上打棒球。"]],"h7b-01":[[7700024,"only child","n.","獨生子女","Amy is an only child, so she plays with her dog every day.","艾咪是獨生女，所以每天都和她的狗玩。"],[7700025,"on the team","phr.","是隊上的一員","Three tall girls are on the team.","有三個高個子女生在隊上。"],[7700026,"play sports","phr.","做運動；打球","We like to play sports after school.","我們放學後喜歡做運動。"]],"h7b-02":[[7700027,"take a bath","phr.","泡澡；洗澡","I usually take a bath at night.","我通常晚上泡澡。"],[7700028,"get in trouble","phr.","惹上麻煩","He is always late and often gets in trouble.","他老是遲到，常常惹上麻煩。"],[7700029,"break the habit","phr.","改掉習慣","I go to bed late, but I want to break the habit.","我很晚睡，但我想改掉這個習慣。"],[7700030,"seat belt","n.","安全帶","Always wear your seat belt in the car.","在車上一定要繫安全帶。"]],"h7b-03":[[7700031,"play a part","phr.","扮演角色；有影響","Water plays a big part in our lives.","水在我們的生活中很重要。"],[7700032,"hundreds of","phr.","數百個；好幾百","There are hundreds of flowers in the park.","公園裡有好幾百朵花。"],[7700033,"away from","phr.","離…（有一段距離）","The shop is five minutes away from my house.","那家店離我家五分鐘。"],[7700034,"My treat.","phr.","我請客。","Let's have some ice cream. My treat!","我們去吃冰淇淋吧，我請客！"],[7700035,"have a lot in common","phr.","有很多共同點","My sister and I have a lot in common.","我和姊姊有很多共同點。"],[7700036,"full moon","n.","滿月","Look! There is a full moon in the sky.","你看！天空中有一輪滿月。"],[7700037,"on holiday","phr.","度假中","My aunt is on holiday in Japan.","我阿姨正在日本度假。"]],"h7b-04":[[7700038,"at the last minute","phr.","在最後一刻","He always does his homework at the last minute.","他總是在最後一刻才寫功課。"],[7700039,"have a sweet tooth","phr.","愛吃甜食","I have a sweet tooth, so I love candy.","我愛吃甜食，所以很愛糖果。"],[7700040,"heat up","phr.","加熱","Dad is heating up the soup for me.","爸爸正在幫我把湯加熱。"],[7700041,"believe it or not","phr.","信不信由你","Believe it or not, my cat likes toast.","信不信由你，我的貓喜歡吐司。"],[7700042,"make a choice","phr.","做選擇","Pie or pizza? It's not easy to make a choice.","派還是披薩？要選擇真不容易。"],[7700043,"a piece of","phr.","一片；一塊；一張","I want a piece of toast with cheese.","我想要一片加起司的吐司。"]],"h7b-05":[[7700044,"hunt","v.","打獵；獵食","Lions hunt other animals for food.","獅子獵捕其他動物當食物。"],[7700045,"leftovers","n.","剩菜","Dad put the leftovers in a box.","爸爸把剩菜放進盒子裡。"],[7700046,"break the law","phr.","犯法","Those people broke the law and sold tigers.","那些人犯法賣老虎。"],[7700047,"throw away","phr.","丟掉","Don't throw away the bottles. We can use them.","別把瓶子丟掉，我們可以用。"],[7700048,"happen to","phr.","發生在…身上","What happened to the trees on the hill?","山丘上的那些樹怎麼了？"],[7700049,"burn down","phr.","燒毀","The old house burned down two years ago.","那棟老房子兩年前燒毀了。"],[7700050,"make a change","phr.","帶來改變","Little things can make a change in the world.","小事也能為世界帶來改變。"]],"h7b-06":[[7700051,"keep quiet","phr.","保持安靜","Please keep quiet in the theater.","在戲院裡請保持安靜。"],[7700052,"take a rest","phr.","休息一下","We were tired, so we took a rest.","我們累了，所以休息了一下。"],[7700053,"surf the Internet","phr.","上網","He surfs the Internet on the train.","他在火車上上網。"],[7700054,"look on the bright side","phr.","往好處想","I always look on the bright side of things.","我凡事總是往好處想。"],[7700055,"lose one's life","phr.","喪命","Two people lost their lives in the river.","有兩個人在河裡喪命。"],[7700056,"suitcase","n.","行李箱","My suitcase is too small for this trip.","我的行李箱對這趟旅行來說太小了。"],[7700057,"on one's way to","phr.","在去…的路上","I lost my key on my way to the station.","我在去車站的路上弄丟了鑰匙。"]],"h8a-01":[[7700058,"under the weather","phr.","身體不舒服","I feel under the weather, so I want to rest.","我身體不舒服，所以想休息。"],[7700059,"have a frog in one's throat","phr.","喉嚨沙啞","Drink some water. You have a frog in your throat.","喝點水吧，你的喉嚨沙啞了。"],[7700060,"on cloud nine","phr.","非常開心","She was on cloud nine during her trip.","她旅行時開心極了。"],[7700061,"take medicine","phr.","吃藥","Take your medicine after breakfast every day.","每天早餐後要吃藥。"],[7700062,"from head to toe","phr.","從頭到腳","The baby was dirty from head to toe.","寶寶從頭到腳都髒兮兮的。"]],"h8a-02":[[7700063,"call it a day","phr.","今天到此為止；收工","We are all tired. Let's call it a day.","我們都累了，今天就到這裡吧。"],[7700064,"after all","phr.","畢竟","Don't be sad. It's just a game after all.","別難過，畢竟只是一場比賽。"],[7700065,"on one's own","phr.","獨自；靠自己","My little brother can take the bus on his own.","我弟弟會自己搭公車。"],[7700066,"at the end of","phr.","在…的盡頭；在…結束時","There is a big tree at the end of the road.","路的盡頭有一棵大樹。"]],"h8a-03":[[7700067,"leave ... alone","phr.","別打擾；讓…獨處","Leave the dog alone. It's sleeping.","別吵那隻狗，牠在睡覺。"],[7700068,"in need","phr.","需要幫助的","We give old clothes to people in need.","我們把舊衣服送給需要幫助的人。"],[7700069,"back and forth","phr.","來來回回","He walked back and forth in his room.","他在房間裡走來走去。"]],"h8a-04":[[7700070,"cheer ... on","phr.","為…加油","We went to the game to cheer our team on.","我們去看比賽，為我們的隊伍加油。"],[7700071,"amazing","adj.","令人驚奇的；很棒的","The lawyer told us an amazing story.","那位律師告訴我們一個驚人的故事。"],[7700072,"believe in","phr.","信任；相信…的能力","My parents always believe in me.","我爸媽總是相信我。"],[7700073,"one another","phr.","互相；彼此","The farmers here often help one another.","這裡的農夫常常互相幫忙。"]],"h8a-05":[[7700074,"ground floor","n.","一樓（英式說法）","The toy shop is on the ground floor.","玩具店在一樓。"],[7700075,"get lost","phr.","迷路","I got lost because I didn't have a map.","我因為沒有地圖而迷路了。"],[7700076,"parking space","n.","停車位","There is no parking space near the bank.","銀行附近沒有停車位。"],[7700077,"turn back","phr.","往回走；折返","This is the wrong way. Let's turn back.","走錯路了，我們折返吧。"],[7700078,"tour","n.","旅行；遊覽","We took a wonderful tour of the island.","我們參加了一趟很棒的島上之旅。"]],"h8a-06":[[7700079,"the public","n.","大眾；民眾","The pool will open to the public tomorrow.","游泳池明天將對民眾開放。"],[7700080,"in total","phr.","總共","The dress and the hat cost 900 dollars in total.","洋裝和帽子總共九百元。"],[7700081,"hand in","phr.","繳交","Please hand in your homework before Friday.","請在星期五以前交作業。"],[7700082,"have a sale","phr.","舉辦特賣","The shoe shop is having a big sale.","那家鞋店正在大特賣。"]],"h8b-01":[[7700083,"on display","phr.","展示中","Many foreign knives are on display in the museum.","博物館裡展示著許多外國刀具。"],[7700084,"kill time","phr.","打發時間","I read the menu again to kill time.","我又看了一次菜單來打發時間。"],[7700085,"power bank","n.","行動電源","I always bring a power bank on trips.","我旅行時總會帶行動電源。"],[7700086,"washing machine","n.","洗衣機","The washing machine is older than my sister.","這台洗衣機比我妹妹還老。"],[7700087,"fashion","n.","流行；時尚","Tall hats were in fashion a hundred years ago.","高帽子在一百年前很流行。"],[7700088,"take a break","phr.","休息一下","The waiter took a break after lunch.","服務生在午餐後休息了一下。"]],"h8b-02":[[7700089,"tell A from B","phr.","分辨 A 和 B","Can you tell a spider from an insect?","你能分辨蜘蛛和昆蟲嗎？"],[7700090,"crosswalk","n.","斑馬線；行人穿越道","Look left and right before you use the crosswalk.","走斑馬線前要先看左右。"],[7700091,"at most","phr.","最多","Each circle can have ten insects at most.","每個圓圈裡最多可以有十隻昆蟲。"],[7700092,"further","adj.","進一步的","We need further information about this insect.","我們需要關於這種昆蟲的進一步資訊。"],[7700093,"software","n.","軟體","This new software is slow on my computer.","這個新軟體在我電腦上跑得很慢。"],[7700094,"laundry","n.","洗衣；待洗的衣物","Mom does the laundry every Sunday morning.","媽媽每週日早上洗衣服。"],[7700095,"full of","phr.","充滿；裝滿","The deep lake is full of small fish.","這座深湖裡有很多小魚。"]],"h8b-03":[[7700096,"pick up","phr.","接（人）","Dad will pick me up at the station.","爸爸會到車站接我。"],[7700097,"dig in","phr.","開動；開始吃","The vegetable soup is ready. Let's dig in!","蔬菜湯好了，我們開動吧！"],[7700098,"impolite","adj.","不禮貌的","It is impolite to talk loudly here.","在這裡大聲說話很不禮貌。"]],"h8b-04":[[7700099,"set up","phr.","架設；搭起；擺設","We set up a tent near the river.","我們在河邊搭了一個帳篷。"],[7700100,"sincerely","adv.","真誠地","He sincerely said sorry for the noise.","他為噪音真誠地道歉。"]],"h8b-05":[[7700101,"elevator","n.","電梯","My knee hurts, so I should take the elevator.","我膝蓋痛，所以應該搭電梯。"],[7700102,"unsafe","adj.","不安全的","It is unsafe to stand on that chair.","站在那張椅子上不安全。"],[7700103,"flood","v.","淹沒；淹水","The river flooded the whole city last summer.","去年夏天河水淹沒了整座城市。"],[7700104,"fall off","phr.","從…掉落、摔下","The cup fell off the table and broke.","杯子從桌上掉下來，破了。"],[7700105,"in the pink","phr.","身體健康","He was sick, but now he's in the pink.","他之前生病，但現在很健康。"],[7700106,"cheerful","adj.","開朗的；愉快的","She is always cheerful although she is busy.","她雖然很忙，卻總是很開朗。"],[7700107,"infection","n.","感染","The doctor found an infection in his ear.","醫生發現他的耳朵感染了。"],[7700108,"go under the knife","phr.","動手術","Grandpa went under the knife for his bad knee.","爺爺因為膝蓋不好動了手術。"],[7700109,"suddenly","adv.","突然","Suddenly, I had a terrible headache.","我突然頭痛得很厲害。"],[7700110,"instead","adv.","作為替代；反而","Don't drink coffee. Have some honey tea instead.","別喝咖啡，改喝點蜂蜜茶吧。"]],"h8b-06":[[7700111,"float","v.","漂浮","Look! Your hat is floating on the lake.","你看！你的帽子漂在湖面上。"],[7700112,"back out","phr.","（臨時）退出、反悔","He said yes but backed out before the meeting.","他答應了，卻在會議前反悔。"],[7700113,"cheerleader","n.","啦啦隊員","The cheerleaders shouted for our group.","啦啦隊員們為我們這組吶喊。"],[7700114,"career","n.","職業；生涯","She began her career as a singer at twenty.","她二十歲開始歌手生涯。"],[7700115,"end up","phr.","最後（處於某種情況）","We took the wrong bus and ended up at the beach.","我們搭錯公車，最後到了海邊。"],[7700116,"tourist","n.","觀光客","Many tourists visit this small island in summer.","很多觀光客夏天造訪這座小島。"],[7700117,"suppose","v.","猜想；認為","I suppose our group will win the game.","我猜我們這組會贏得比賽。"],[7700118,"blow over","phr.","（風波）平息、過去","My friends had a fight, but it soon blew over.","我的朋友們吵了一架，但很快就沒事了。"],[7700119,"the last straw","phr.","壓垮人的最後一根稻草","I failed again, and it was the last straw.","我又失敗了，這成了最後一根稻草。"],[7700120,"turn to","phr.","向…求助","You can turn to me when you need help.","你需要幫忙時可以找我。"]],"h9a-01":[[7700121,"set a good example","phr.","樹立好榜樣","Parents should set a good example for their children.","父母應該為孩子樹立好榜樣。"],[7700122,"make a habit of","phr.","養成…的習慣","He has made a habit of walking to work.","他養成了走路上班的習慣。"],[7700123,"couch potato","n.","整天看電視不動的人","My brother has been a couch potato since summer.","我弟弟從夏天起就整天窩著看電視。"],[7700124,"a pain in the neck","phr.","討厭的人或事","That noisy dog is a pain in the neck.","那隻吵鬧的狗真討厭。"],[7700125,"hairdryer","n.","吹風機","My hair is wet. Can I use your hairdryer?","我頭髮濕了，可以借用你的吹風機嗎？"],[7700126,"location","n.","地點；位置","This gym is in a very good location.","這家健身房的位置非常好。"],[7700127,"stick","n.","棍子；樹枝","The dog picked up a stick and ran to me.","那隻狗叼起一根樹枝，跑到我身邊。"],[7700128,"appearance","n.","外表","Some teenagers worry about their appearance.","有些青少年會擔心自己的外表。"],[7700129,"fat chance","phr.","不可能；機會渺茫","Will Dad buy me a car? Fat chance!","爸爸會買車給我嗎？想得美！"]],"h9a-02":[[7700130,"delivery","n.","送貨；運送","The delivery of the new sofa took three days.","新沙發花了三天才送到。"],[7700131,"set off","phr.","出發；施放（煙火）","We set off early to visit the old castle.","我們一早出發去參觀古堡。"],[7700132,"be proud of","phr.","以…為榮","The actor is proud of his new movie.","這位演員以他的新電影為榮。"],[7700133,"discount","n.","折扣","Students can get a discount on these tickets.","學生買這些票可以打折。"],[7700134,"put out","phr.","推出；發行","The singer has put out several songs this year.","這位歌手今年推出了好幾首歌。"],[7700135,"scream","v.","尖叫","He screamed when he saw a bat.","他看到蝙蝠時尖叫了。"],[7700136,"tap","v.","輕觸；輕點","Tap the picture to download the book.","輕點圖片就可以下載這本書。"],[7700137,"trick ... into","phr.","騙某人去做…","He tricked me into buying a fake ticket.","他騙我買了一張假票。"]],"h9a-03":[[7700138,"helpless","adj.","無助的","The helpless puppy was crying in the yard.","那隻無助的小狗在院子裡哀叫。"],[7700139,"blow away","phr.","吹走；使驚嘆","The wind blew away my notes.","風把我的筆記吹走了。"],[7700140,"pride","n.","驕傲；自豪","She talked about her son with pride.","她自豪地談起她的兒子。"],[7700141,"by accident","phr.","不小心；意外地","I dropped the pot by accident.","我不小心把鍋子弄掉了。"],[7700142,"on purpose","phr.","故意地","She dropped the note on purpose.","她故意把紙條弄掉。"],[7700143,"gender","n.","性別","Anyone can play tennis. Gender doesn't matter.","任何人都能打網球，性別不重要。"]],"h9a-04":[[7700144,"turn out","phr.","結果是","The new program turned out to be very useful.","那個新程式結果很有用。"],[7700145,"in my opinion","phr.","依我看","In my opinion, this cellphone is too big.","依我看，這支手機太大了。"],[7700146,"combine","v.","結合","The machine combines a clock and a lamp.","這台機器結合了時鐘和檯燈。"],[7700147,"take a moment","phr.","花一點時間","Take a moment to read the list again.","花點時間把清單再看一遍。"],[7700148,"be filled with","phr.","充滿；裝滿","The refrigerator is filled with fruit and juice.","冰箱裡裝滿了水果和果汁。"],[7700149,"role model","n.","榜樣","My science teacher is a role model for me.","我的自然老師是我的榜樣。"],[7700150,"be surprised at","phr.","對…感到驚訝","I was surprised at the price of the couch.","我對沙發的價格感到驚訝。"]],"h9a-05":[[7700151,"common knowledge","n.","眾所皆知的事","It is common knowledge that the earth is round.","地球是圓的，這是大家都知道的事。"],[7700152,"take over","phr.","接管；接手","The new teacher will take over our class next month.","新老師下個月會接手我們班。"],[7700153,"promotion","n.","促銷；宣傳","The bookstore has a promotion on dictionaries.","那家書店的字典正在促銷。"],[7700154,"profit","n.","利潤","The shop has many customers, but its profit is small.","這家店客人很多，利潤卻很少。"],[7700155,"product","n.","產品","Their products are popular with foreigners.","他們的產品很受外國人歡迎。"],[7700156,"pass up","phr.","錯過；放棄（機會）","Don't pass up the chance to win the prize.","別放棄贏得獎品的機會。"]],"h9a-06":[[7700157,"ahead of","phr.","在…前面","Two people were ahead of me in line.","排隊時有兩個人在我前面。"],[7700158,"vision","n.","視力","The blind man lost his vision at five.","那位盲人五歲時失去視力。"],[7700159,"go blank","phr.","（腦中）一片空白","My mind went blank when I saw the visitor.","我看到訪客時，腦中一片空白。"],[7700160,"come in","phr.","有（某種顏色、尺寸）","This tape comes in six different colors.","這種膠帶有六種不同的顏色。"],[7700161,"come to think of it","phr.","仔細一想；這才想到","Come to think of it, I forgot to invite Amy.","仔細一想，我忘了邀請艾咪。"],[7700162,"fall for","phr.","上…的當","Don't fall for his jokes on April Fools' Day.","愚人節別被他的玩笑騙了。"],[7700163,"bring up","phr.","提起（話題）","Please don't bring up money at dinner.","晚餐時請不要提到錢。"]],"h9b-01":[[7700164,"come across","phr.","偶然遇見","I came across my old neighbor at the hot spring.","我在溫泉巧遇以前的鄰居。"],[7700165,"hopefully","adv.","希望；但願","Hopefully, the hot spring will be open tomorrow.","希望溫泉明天會開。"],[7700166,"crossroads","n.","人生的關鍵時刻；十字路口","After high school, she was at a crossroads.","高中畢業後，她站在人生的十字路口。"],[7700167,"faraway","adj.","遙遠的","The queen came from a faraway country.","那位皇后來自遙遠的國家。"],[7700168,"feel lost","phr.","感到迷惘","I felt lost on my first day at work.","我上班第一天感到很迷惘。"],[7700169,"out of sight, out of mind","phr.","眼不見，心不念","I moved, and he forgot me. Out of sight, out of mind.","我搬走後他就忘了我，真是眼不見，心不念。"],[7700170,"head for","phr.","前往","The ship is heading for a small island.","那艘船正前往一座小島。"],[7700171,"world-class","adj.","世界級的","The city built a world-class hotel near the sea.","這座城市在海邊蓋了一間世界級的飯店。"]],"h9b-02":[[7700172,"put up with","phr.","忍受","I can't put up with this terrible smell.","我受不了這個可怕的味道。"],[7700173,"get out of","phr.","逃避（該做的事）","He always tries to get out of doing the dishes.","他總是想逃避洗碗。"],[7700174,"source","n.","來源","Books are a good source of new ideas.","書本是新點子的好來源。"],[7700175,"headline","n.","（新聞）標題","I only read the headline, not the whole story.","我只看了標題，沒看整篇報導。"],[7700176,"make headlines","phr.","成為頭條新聞","The young queen's visit made headlines.","那位年輕女王的到訪成了頭條新聞。"],[7700177,"break out","phr.","（火災、戰爭等）爆發","A war broke out between the two countries.","那兩個國家之間爆發了戰爭。"],[7700178,"put down","phr.","貶低；羞辱","Don't put down people because of their language.","不要因為別人的語言而貶低他們。"],[7700179,"roll","v.","打滾；滾動","The dog likes to roll on the blanket.","那隻狗喜歡在毯子上打滾。"]],"h9b-03":[[7700180,"knock down","phr.","撞倒；擊倒","The strong wind knocked down two trees.","強風吹倒了兩棵樹。"],[7700181,"run into","phr.","偶然遇到","I ran into my cousin while I was shopping.","我購物時巧遇我表哥。"],[7700182,"stand by","phr.","支持；陪伴","My sister always stands by me when I fail.","我失敗時，姊姊總是支持我。"],[7700183,"run out of","phr.","用完","We ran out of milk, so I bought some.","我們的牛奶喝完了，所以我買了一些。"],[7700184,"depend on","phr.","取決於；依靠","The price depends on the size of the case.","價格取決於箱子的大小。"],[7700185,"make up","phr.","編造","He made up a story about a ghost.","他編了一個鬼故事。"],[7700186,"pick on","phr.","欺負；找碴","Don't pick on your little brother.","別欺負你弟弟。"],[7700187,"stand ... up","phr.","放某人鴿子","She stood me up on my birthday.","她在我生日那天放我鴿子。"],[7700188,"see red","phr.","非常生氣","Dad saw red when I broke his camera.","我弄壞爸爸的相機時，他氣炸了。"]],"h9b-04":[[7700189,"make a deal","phr.","約定；達成協議","Let's make a deal. You cook, and I'll clean.","我們說好，你煮飯，我打掃。"],[7700190,"a great deal of","phr.","大量的","The club spent a great deal of time on the vote.","社團花了很多時間在投票上。"],[7700191,"turn down","phr.","拒絕","She turned down the job because of the pay.","她因為薪水拒絕了那份工作。"],[7700192,"risk","n.","風險；危險","If you drive too fast, there is a risk of death.","如果你開車太快，就有死亡的風險。"],[7700193,"go hand in hand with","phr.","與…密切相關","Good health goes hand in hand with good habits.","好健康與好習慣息息相關。"],[7700194,"pass down","phr.","傳承；流傳下來","The story was passed down by the old people in town.","這個故事由鎮上的老人流傳下來。"],[7700195,"pay off","phr.","有回報；取得成功","Your hard work will pay off one day.","你的努力總有一天會有回報。"],[7700196,"pocket money","n.","零用錢","I save some of my pocket money every week.","我每週存一些零用錢。"],[7700197,"yearbook","n.","畢業紀念冊；年刊","My picture is on the last page of the yearbook.","我的照片在紀念冊的最後一頁。"]],"k7a-01":[[7700198,"on foot","phr.","步行","My uncle goes to work on foot.","我叔叔走路去上班。"],[7700199,"have a cold","phr.","感冒","My son has a cold and is in bed.","我兒子感冒了，躺在床上。"]],"k7a-02":[[7700200,"hairy","adj.","毛茸茸的","The big bear is very hairy.","這隻大熊毛很多。"]],"k7a-03":[[7700201,"swimming pool","n.","游泳池","The swimming pool is next to our school.","游泳池在我們學校旁邊。"],[7700202,"wait for","phr.","等待","Please wait for me in the living room.","請在客廳等我。"]],"k7a-04":[[7700203,"around the corner","phr.","快到了、即將來臨","Summer is around the corner, and I am excited.","夏天快到了，我好興奮。"],[7700204,"music video","n.","音樂影片（MV）","I like the song in this music video.","我喜歡這支 MV 裡的歌。"]],"k7a-05":[[7700205,"thanks to","phr.","多虧、幸虧","Thanks to my dad, I am not late today.","多虧爸爸，我今天沒有遲到。"],[7700206,"in bed","phr.","在床上（睡覺、休息）","It is noon, but my brother is in bed.","已經中午了，我弟弟卻在床上。"],[7700207,"prepare for","phr.","為…做準備","We are preparing for her birthday party.","我們正在準備她的生日派對。"],[7700208,"night market","n.","夜市","We eat at the night market on Fridays.","我們每週五在夜市吃東西。"],[7700209,"a group of","phr.","一群","A group of students is playing basketball.","一群學生正在打籃球。"]],"k7a-06":[[7700210,"think about","phr.","考慮、想著","I am thinking about lunch in class.","我上課時在想午餐。"],[7700211,"clean up","phr.","打掃乾淨","Please clean up the gym after school.","放學後請把體育館打掃乾淨。"],[7700212,"in danger","phr.","有危險","The cat on the road is in danger.","馬路上的那隻貓有危險。"],[7700213,"cry out","phr.","大叫、大喊","The girl on the swing is crying out.","盪鞦韆的女孩正在大叫。"],[7700214,"help ... with","phr.","幫忙某人做…","I help my classmate with his math.","我幫同學學數學。"]],"k7b-01":[[7700215,"take a bath","phr.","洗澡、泡澡","I take a bath after soccer practice.","足球練習後我會洗澡。"],[7700216,"make trouble","phr.","惹麻煩、搗蛋","Please do not make trouble in class.","上課請不要搗蛋。"],[7700217,"on the team","phr.","是隊上的一員","Three girls are on the baseball team.","棒球隊上有三個女生。"],[7700218,"play sports","phr.","做運動","My friends play sports after school every day.","我的朋友每天放學後都運動。"]],"k7b-02":[[7700219,"only child","n.","獨生子女","I am an only child, but I have three dogs.","我是獨生子，但我有三隻狗。"],[7700220,"seat belt","n.","安全帶","Always wear your seat belt in the car.","在車上一定要繫安全帶。"],[7700221,"get in trouble","phr.","惹上麻煩、被罵","He often gets in trouble at school.","他在學校常惹上麻煩。"],[7700222,"stand out","phr.","顯眼、突出","Her red hat always stands out on the street.","她的紅帽子在街上總是很顯眼。"]],"k7b-03":[[7700223,"play a part","phr.","起作用、有影響","Music plays a big part in my life.","音樂在我的生活中很重要。"],[7700224,"at the last minute","phr.","在最後一刻","He always does his homework at the last minute.","他總是最後一刻才寫作業。"],[7700225,"hundreds of","phr.","數以百計的","Hundreds of people come here in December.","十二月有好幾百人來這裡。"],[7700226,"full moon","n.","滿月","We can see a full moon tonight.","我們今晚看得到滿月。"],[7700227,"have a lot in common","phr.","有很多共同點","My sister and I have a lot in common.","我和姊姊有很多共同點。"]],"k7b-04":[[7700228,"fruit salad","n.","水果沙拉","I need two apples for the fruit salad.","我做水果沙拉需要兩顆蘋果。"],[7700229,"my treat","phr.","我請客","Let's have some pancakes. It's my treat!","我們吃鬆餅吧，我請客！"],[7700230,"heat up","phr.","把…加熱","Please heat up the soup for me.","請幫我把湯加熱。"],[7700231,"each other","phr.","彼此、互相","The two cooks often help each other.","這兩位廚師常互相幫忙。"],[7700232,"make a choice","phr.","做選擇","Pie or cake? Please make a choice.","派還是蛋糕？請選一個。"],[7700233,"believe it or not","phr.","信不信由你","Believe it or not, my dog likes salt.","信不信由你，我的狗喜歡鹽。"]],"k7b-05":[[7700234,"keep quiet","phr.","保持安靜","Please keep quiet in the museum.","在博物館請保持安靜。"],[7700235,"little by little","phr.","一點一點地、漸漸地","I am learning science little by little.","我正一點一點地學科學。"],[7700236,"happen to","phr.","發生在…身上","What happened to your computer yesterday?","你的電腦昨天怎麼了？"],[7700237,"fall in love with","phr.","愛上","He fell in love with a girl at camp.","他在營隊愛上了一個女孩。"],[7700238,"on one's way to","phr.","在去…的路上","I saw a cat on my way to school.","我上學途中看到一隻貓。"],[7700239,"make a change","phr.","做出改變","Kids can make a change in the world, too.","孩子也能改變世界。"]],"k7b-06":[[7700240,"take a rest","phr.","休息一下","We took a rest by the river.","我們在河邊休息了一下。"],[7700241,"break the law","phr.","犯法、違法","Good people do not break the law.","好人不會犯法。"],[7700242,"look on the bright side","phr.","往好處想","You lost, but look on the bright side.","你輸了，但往好處想吧。"],[7700243,"lose one's life","phr.","喪命","Many animals lost their lives on the beach.","許多動物在海灘上喪命。"],[7700244,"burn down","phr.","燒毀","The old house by the lake burned down.","湖邊的老房子燒毀了。"],[7700245,"make money","phr.","賺錢","She makes money at the airport shop.","她在機場的商店賺錢。"],[7700246,"be famous for","phr.","以…出名","This island is famous for its beaches.","這座島以海灘出名。"]],"k8a-01":[[7700247,"make up one's mind","phr.","下定決心、決定","I can't make up my mind about the umbrella.","我沒辦法決定要哪把傘。"],[7700248,"call it a day","phr.","今天到此為止、收工","It is dark now. Let's call it a day.","天黑了，今天就到這裡吧。"],[7700249,"on cloud nine","phr.","非常開心","Mom was on cloud nine after the good news.","聽到好消息後，媽媽開心極了。"],[7700250,"after all","phr.","畢竟","Take a coat. It is winter after all.","帶件外套，畢竟是冬天了。"],[7700251,"on one's own","phr.","靠自己、獨自","The fisherman built the house on his own.","漁夫靠自己蓋了這間房子。"],[7700252,"hot spring","n.","溫泉","We often go to a hot spring in winter.","我們冬天常去泡溫泉。"],[7700253,"miss out on","phr.","錯過（好機會）","Don't miss out on this sunny weather!","別錯過這晴朗的天氣！"]],"k8a-02":[[7700254,"under the weather","phr.","身體不舒服","I stayed home because I felt under the weather.","我因為身體不舒服待在家。"],[7700255,"have a frog in one's throat","phr.","喉嚨沙啞","The teacher can't talk loudly because she has a frog in her throat.","老師喉嚨沙啞，沒辦法大聲說話。"],[7700256,"take medicine","phr.","吃藥","Take your medicine after dinner every day.","每天晚餐後要吃藥。"],[7700257,"pull one's leg","phr.","開某人玩笑","You have ten cats? Are you pulling my leg?","你有十隻貓？你在開我玩笑嗎？"],[7700258,"sign up","phr.","報名","Many students signed up for the health class.","很多學生報名了健康課。"],[7700259,"from head to toe","phr.","從頭到腳、全身","My dog was dirty from head to toe.","我的狗從頭到腳都髒兮兮的。"],[7700260,"at the end of","phr.","在…的盡頭、在…結束時","The hospital is at the end of this street.","醫院在這條街的盡頭。"]],"k8a-03":[[7700261,"leave ... alone","phr.","不要打擾、別管","Leave the duck alone. It is sleeping.","別打擾那隻鴨子，牠在睡覺。"],[7700262,"fall asleep","phr.","睡著","The baby fell asleep on my back.","寶寶在我背上睡著了。"],[7700263,"give up","phr.","放棄","The little ant did not give up.","小螞蟻沒有放棄。"],[7700264,"in need","phr.","有困難的、需要幫助的","She always helps people in need.","她總是幫助有困難的人。"]],"k8a-04":[[7700265,"cheer ... on","phr.","為…加油","We went to the game and cheered him on.","我們去看比賽，為他加油。"],[7700266,"mail carrier","n.","郵差","The mail carrier brings us letters every morning.","郵差每天早上送信給我們。"],[7700267,"take it easy","phr.","放輕鬆、別緊張","Take it easy. The test is not important.","放輕鬆，這次考試不重要。"],[7700268,"in time","phr.","及時","The singer got to the show in time.","歌手及時趕到表演現場。"],[7700269,"believe in","phr.","相信、信任（某人的能力）","My parents believe in me and my dream.","我爸媽相信我和我的夢想。"]],"k8a-05":[[7700270,"ground floor","n.","（英式）一樓","The bakery is on the ground floor.","麵包店在一樓。"],[7700271,"the public","n.","大眾、民眾","The old temple is open to the public.","這座古廟開放民眾參觀。"],[7700272,"what's more","phr.","而且、更重要的是","The hotel is clean. What's more, it is quiet.","這家旅館很乾淨，而且很安靜。"],[7700273,"in total","phr.","總共","We spent two thousand dollars in total.","我們總共花了兩千元。"],[7700274,"have a sale","phr.","舉行特賣","The department store is having a sale now.","百貨公司現在正在特賣。"]],"k8a-06":[[7700275,"come off","phr.","脫落、掉下來","The sign on the truck is coming off.","卡車上的標誌快掉下來了。"],[7700276,"go surfing","phr.","去衝浪","We went surfing in the east of Taiwan.","我們去台灣東部衝浪。"],[7700277,"hand in","phr.","繳交","You must hand in your homework today.","你今天必須交作業。"],[7700278,"get off","phr.","下（車、飛機）","Let's get off the bus at this corner.","我們在這個轉角下公車吧。"],[7700279,"get lost","phr.","迷路","The visitor got lost near the station.","那位遊客在車站附近迷路了。"],[7700280,"turn back","phr.","折返、往回走","The road is broken, so we must turn back.","路壞了，我們得折返。"]],"k8b-01":[[7700281,"display","n.","展示、陳列","The new dresses are on display in the shop.","新洋裝在店裡展示。"],[7700282,"at most","phr.","至多、最多","These socks cost fifty dollars at most.","這些襪子最多五十元。"],[7700283,"laundry","n.","洗衣；待洗衣物","Dad does the laundry every Sunday.","爸爸每週日洗衣服。"]],"k8b-02":[[7700284,"stay away from","phr.","遠離、不要靠近","Stay away from the washing machine, kids.","孩子們，離洗衣機遠一點。"],[7700285,"further","adj.","進一步的","Call this number for further information.","想知道進一步資訊，請打這個電話。"],[7700286,"software","n.","軟體","This free software is a scam.","這個免費軟體是騙局。"],[7700287,"take a break","phr.","休息一下","Turn off the screen and take a break.","關掉螢幕，休息一下。"]],"k8b-03":[[7700288,"sincerely","adv.","真誠地、由衷地","I sincerely thank you for your help.","我由衷感謝你的幫忙。"]],"k8b-04":[[7700289,"bow to","phr.","向…鞠躬","The dancers smiled and bowed to us.","舞者微笑著向我們鞠躬。"],[7700290,"count on","phr.","依靠、指望","You can count on me for the picnic.","野餐的事你可以靠我。"]],"k8b-05":[[7700291,"unsafe","adj.","不安全的","The elevator is unsafe during an earthquake.","地震時電梯不安全。"],[7700292,"suppose","v.","猜想、認為","I suppose the typhoon is coming tonight.","我猜颱風今晚會來。"],[7700293,"cheerful","adj.","開朗的、高興的","Her cheerful smile made us feel good.","她開朗的笑容讓我們心情很好。"],[7700294,"suddenly","adv.","突然","The apartment suddenly became dark.","公寓突然變暗了。"],[7700295,"count in","phr.","把…算進去、算某人一份","You are going abroad? Count me in!","你們要出國？算我一份！"]],"k8b-06":[[7700296,"float","v.","漂浮","A plastic bag was floating in the ocean.","海上漂著一個塑膠袋。"],[7700297,"career","n.","職業、事業","He started his career as a businessman.","他的職業生涯從經商開始。"],[7700298,"in the pink","phr.","身體很健康","Grandpa jogs every day and is in the pink.","爺爺每天慢跑，身體很健康。"],[7700299,"tourist","n.","觀光客","Many tourists come here to see the turtles.","很多觀光客來這裡看海龜。"],[7700300,"the last straw","phr.","壓垮人的最後一件事","His third mistake was the last straw.","他第三次犯錯，讓人忍無可忍。"],[7700301,"turn to","phr.","向…求助","I always turn to my sister when I have problems.","我有問題時總是找姊姊幫忙。"],[7700302,"go under the knife","phr.","動手術","Grandma went under the knife last week.","奶奶上週動了手術。"]],"k9a-01":[[7700303,"set a good example","phr.","樹立好榜樣","Parents should set a good example for their children.","父母應該為孩子樹立好榜樣。"],[7700304,"make a habit of","phr.","養成…的習慣","Don't make a habit of eating candy at night.","不要養成晚上吃糖果的習慣。"],[7700305,"set off","phr.","出發；施放（煙火）","We set off for the island early in the morning.","我們一大早就出發去島上。"],[7700306,"scream","v.","尖叫","People often scream at Halloween parties.","大家在萬聖節派對上常尖叫。"],[7700307,"a pain in the neck","phr.","討厭的人或事","My noisy brother is a pain in the neck.","我吵鬧的弟弟真煩人。"]],"k9a-02":[[7700308,"appearance","n.","外表","We can't know people only by their appearance.","我們不能只憑外表認識一個人。"],[7700309,"put out","phr.","推出、發行、出版","The writer put out two books last year.","那位作家去年出了兩本書。"],[7700310,"couch potato","n.","整天看電視的懶人","My uncle is a couch potato on weekends.","我叔叔週末都窩在沙發上看電視。"],[7700311,"fat chance","phr.","不可能、想得美","Me, get up at five? Fat chance!","我五點起床？不可能！"],[7700312,"stay in shape","phr.","保持身材、維持健康","Dad swims every morning to stay in shape.","爸爸每天早上游泳維持身材。"],[7700313,"trick ... into","phr.","騙某人去做…","The app tricked him into paying more money.","那個應用程式騙他多付了錢。"]],"k9a-03":[[7700314,"show up","phr.","出現、露面","We waited for an hour, but he didn't show up.","我們等了一小時，他卻沒出現。"],[7700315,"in my opinion","phr.","依我看、我認為","In my opinion, the ending is quite stupid.","我認為這個結局很蠢。"],[7700316,"pride","n.","驕傲、自豪","She talked about her brave son with pride.","她自豪地談起勇敢的兒子。"],[7700317,"manners","n.","禮貌","It is good manners to say thank you.","說謝謝是有禮貌的。"],[7700318,"role model","n.","榜樣、模範","The brave engineer is my role model.","那位勇敢的工程師是我的榜樣。"]],"k9a-04":[[7700319,"turn out","phr.","結果是、原來是","The strange man turned out to be an actor.","那個奇怪的人原來是個演員。"],[7700320,"take a moment","phr.","花一點時間","Take a moment to read this sentence again.","花點時間再讀一次這個句子。"],[7700321,"blow up","phr.","爆炸、爆開","The old car blew up on the farm.","那輛舊車在農場爆炸了。"],[7700322,"on the other hand","phr.","另一方面","I am tired. On the other hand, the work is fun.","我很累，但另一方面，這工作很有趣。"],[7700323,"on purpose","phr.","故意地","He broke my glasses on purpose.","他故意弄壞我的眼鏡。"]],"k9a-05":[[7700324,"common knowledge","n.","眾所皆知的事、常識","It is common knowledge that candy hurts your teeth.","大家都知道糖果傷牙齒。"],[7700325,"take over","phr.","接管、接手","She took over the company from her father.","她從父親手中接管公司。"],[7700326,"go blank","phr.","（腦袋）一片空白","My mind went blank during the interview.","面試時我腦袋一片空白。"],[7700327,"bring up","phr.","提起（話題）","Don't bring up money at the dinner table.","吃晚餐時別提到錢。"]],"k9a-06":[[7700328,"ahead of","phr.","在…前面、領先","There are two shopkeepers ahead of me in line.","排在我前面的是兩位店主。"],[7700329,"vision","n.","視力","Carrots are good for your vision.","紅蘿蔔對你的視力好。"],[7700330,"come in","phr.","有…（顏色、尺寸）可選","This wallet comes in gray and brown.","這款皮夾有灰色和棕色。"],[7700331,"fall for","phr.","上…的當","I will never fall for that trick again.","我再也不會上那個當。"]],"k9b-01":[[7700332,"world-class","adj.","世界級的","Our country has many world-class players.","我國有許多世界級的選手。"],[7700333,"come across","phr.","偶然遇見、發現","I came across an old kite in the yard.","我在院子裡偶然發現一個舊風箏。"],[7700334,"crossroads","n.","人生抉擇點；十字路口","He lost his job, and now he is at a crossroads.","他失業了，現在站在人生的十字路口。"],[7700335,"make headlines","phr.","登上頭條","The giant bee made headlines in China.","那隻巨大的蜜蜂在中國登上頭條。"],[7700336,"faraway","adj.","遙遠的","She often dreams about faraway countries.","她常夢想著遙遠的國家。"],[7700337,"break out","phr.","（火災、戰爭）突然發生","A fire broke out in my neighbor's house.","我鄰居家突然失火。"],[7700338,"act on","phr.","依照…行動","We should act on the doctor's advice.","我們應該照醫生的建議做。"]],"k9b-02":[[7700339,"get out of","phr.","逃避（該做的事）","He always gets out of doing the dishes.","他總是逃避洗碗。"],[7700340,"test the water","phr.","先試水溫、試探反應","Sell a few first to test the water.","先賣幾個試試水溫。"],[7700341,"take a course","phr.","修課","I am taking a cooking course this summer.","我今年夏天在上烹飪課。"],[7700342,"feel lost","phr.","感到迷惘","I felt lost and lonely in the new school.","我在新學校感到迷惘又孤單。"],[7700343,"out of sight, out of mind","phr.","眼不見，心不念","He forgot me. Out of sight, out of mind.","他忘了我，真是眼不見心不念。"],[7700344,"cheer up","phr.","（使）高興、振作起來","A funny movie can cheer up a lonely person.","好笑的電影能讓孤單的人開心起來。"],[7700345,"head for","phr.","前往","We are heading for the beach now.","我們現在正前往海灘。"]],"k9b-03":[[7700346,"run into","phr.","偶然遇見","I ran into my old teacher at the pool.","我在游泳池巧遇以前的老師。"],[7700347,"make a deal","phr.","達成協議、說定","Let's make a deal. You cook, and I clean.","說定了，你煮飯，我打掃。"],[7700348,"run out of","phr.","用完、耗盡","We ran out of stamps and envelopes.","我們的郵票和信封用完了。"],[7700349,"turn down","phr.","拒絕","She turned down the job because of the risk.","她因為風險拒絕了那份工作。"],[7700350,"point out","phr.","指出","He pointed out a mistake on the blackboard.","他指出黑板上的一個錯誤。"],[7700351,"see red","phr.","大怒、火冒三丈","His rude words made me see red.","他無禮的話讓我火冒三丈。"],[7700352,"pocket money","n.","零用錢","I bought this ring with my pocket money.","我用零用錢買了這枚戒指。"],[7700353,"election","n.","選舉","Our class leader won the election again.","我們班長又贏了選舉。"]],"k9b-04":[[7700354,"stand by","phr.","支持、陪在身旁","Good friends stand by you forever.","好朋友永遠支持你。"],[7700355,"depend on","phr.","視…而定、取決於","The price depends on the size of the plant.","價錢取決於植物的大小。"],[7700356,"a great deal of","phr.","大量的","Roses need a great deal of water.","玫瑰需要大量的水。"],[7700357,"make up","phr.","編造（故事）","My brother made up a ghost story.","我弟弟編了一個鬼故事。"],[7700358,"pick on","phr.","欺負、找…的碴","Don't pick on your little brother.","不要欺負你弟弟。"],[7700359,"pass down","phr.","傳承、流傳下去","The old people passed down these songs to us.","老人家把這些歌傳承給我們。"],[7700360,"pay off","phr.","（努力）有回報","His hard work paid off, and he won a prize.","他的努力有了回報，得了獎。"]]};
  const LM_CAPCUT = {"h":["ability","about","according to","act","ahead","all","alphabet","although","another","anybody","bean","belong","blow","bridge","brush","burst","button","castle","catch","cloud","club","code","cough","course","crazy","dead","diet","dig","dish","encourage","end","example","excuse","factory","fat","few","file","fill","flu pandemic","follow","full","gas","gentle","glad","glue","grape","guess","hang","hide","high","history","in return","internet","job","kiss","knock","knock out","latest","leave","little","machine","magic","menu","metro","missing","mission","movie","myself","new","next","note","outer space","over","pair","papaya","pass away","patient","pay attention to","person","pick","power","pray","proud","public","puppy","queen","rescue","right","robot","scientist","sea","shelter","shoe","show","slim","slow","snow","space","speed","stairs","station","step by step","stomachache","store","strawberry","string","sweep","technology","theater","themselves","thirsty","throw","toy","translate","travel","use","vote","watermelon","wide","wind","wisdom","youth"],"k":["add","again","airplane","among","ant","anyone","away","beginning","bicycle","boat","bother","brave","bridge","building","butterfly","cash","center","century","chart","china","clap","company","count","create","customer","cut","danger","design","diary","dragon","driver","energetic","farm","fashionable","feeling","fool","forest","form","fry","gas","god","halloween","hold","homework","hop","housework","human","ice","information","jog","law","leader","level","local","mark","married","match","meaning","message","metal","meter","mix","moment","monster","mouse","natural","ocean","opinion","other","owner","ox","pain","pan","parent","people","perfect","possible","potato","protect","pull","pumpkin","quick","recycle","road","sail","salad","sample","scene","secret","shelf","shout","song","spot","stay","step","stomach","straw","style","success","therefore","though","truck","truth","umbrella","vacation","value","vendor","voice","waste","weight","word"]};
  let _exsAll = null;
  function lmExsAll() { return _exsAll || (_exsAll = Object.entries(LM_EXS).flatMap(([k, a]) => a.map(x => ({ id: x[0], w: x[1], kk: '', pos: x[2], zh: x[3], ex: x[4], exzh: x[5], form: x[1], les: k, ...lmXw(x[1], x[4]) })))); }
  const LM_XW = {"people person":"b1430633a2bc","My cousin is really a people person.":"54585be2227e","no wonder":"c02ee636c44b","It is one o'clock. No wonder I'm hungry.":"809946bce096","have a cold":"0747a1d9879a","My favorite uncle has a cold today.":"b833a3c67a15","hurry up":"18c72034453a","Hurry up! The bus is here.":"1e62b198eee4","wait for":"0e695da0e2c6","Please wait for me at the museum.":"3eca31aba95a","watch out":"df9dbaaf1546","Watch out! The table is wet.":"2d6c1916ba96","can eat a horse":"b1b2611a8b13","I'm so hungry. I can eat a horse!":"44d0d6539471","swimming pool":"a0b8c7b810d2","Let's go to the swimming pool this Saturday.":"a1bf61235af7","soft":"edd9212c478f","This new sofa is very soft.":"3598bd28a6dd","think about":"3c21429a96e1","We are thinking about a birthday party.":"9c65734d27d9","prepare for":"3864735db12d","Dad is preparing for Thanksgiving dinner.":"3b34e5cf83f5","Christmas Eve":"5f4500a55a2a","We watch a movie on Christmas Eve.":"1889e7ba5c13","night market":"193c4295ad33","Let's eat at the night market this Friday.":"171bac3e5710","in bed":"f04fe6520a1b","It's ten o'clock, and he is in bed.":"301b467a06e5","work out":"64c2c1968fff","He is working out in the gym now.":"dd31239fce0a","chat":"98ba1058b9fe","They are chatting in the living room.":"158e57eb56d6","show around":"55e870a0c95d","Can you show me around the zoo?":"7dee75207868","in danger":"30d2790fef85","Some tigers are in danger now.":"c3d038c680bb","cry out":"ac7f43549c50","\"Help! A bear!\" the boy is crying out.":"27be92f5d28f","find one's feet":"2bb441e0bfd6","He is finding his feet in his new class.":"93e5e74cd4a4","help ... with":"1102f727933e","Please help me with my report.":"becd8cd2ba12","a group of":"2989cfedf494","I see a group of monkeys in the tree.":"df7c598f7d9a","sports field":"999cea184c40","We are playing baseball on the sports field now.":"35b3c9216ad8","only child":"a44027eae405","Amy is an only child, so she plays with her dog every day.":"f8d9e76ba3f0","on the team":"6856e10fd988","Three tall girls are on the team.":"12b82f1e1f5a","play sports":"e40793d8f0f2","We like to play sports after school.":"f861b16d0130","take a bath":"cccb105eb13a","I usually take a bath at night.":"ef309e298fc6","get in trouble":"4d31b8d0399d","He is always late and often gets in trouble.":"2f440f0b69e3","break the habit":"c0e6c2a29687","I go to bed late, but I want to break the habit.":"924df47fa038","seat belt":"faf106770bd1","Always wear your seat belt in the car.":"d3265c6a9999","play a part":"9c376b2010c0","Water plays a big part in our lives.":"35f6a7069228","hundreds of":"8006df089dbd","There are hundreds of flowers in the park.":"9f212b51456d","away from":"52908ff557c5","The shop is five minutes away from my house.":"f692f759e94e","My treat.":"ed36bcd2b377","Let's have some ice cream. My treat!":"545b4d034f40","have a lot in common":"41471fdfd914","My sister and I have a lot in common.":"80ea04f6b5d8","full moon":"3f9a154d64ff","Look! There is a full moon in the sky.":"96704264ad30","on holiday":"8f78f54c31a1","My aunt is on holiday in Japan.":"9ffcad665f89","at the last minute":"3a40c33d8e2c","He always does his homework at the last minute.":"5e30434d6ecf","have a sweet tooth":"195f6ba6342b","I have a sweet tooth, so I love candy.":"3368c3d80801","heat up":"5458b3a9221d","Dad is heating up the soup for me.":"0ea08d123eed","believe it or not":"73f17fb57aa1","Believe it or not, my cat likes toast.":"698d24a900f5","make a choice":"8512a2fc8da6","Pie or pizza? It's not easy to make a choice.":"0465771d6709","a piece of":"09696e1d3d19","I want a piece of toast with cheese.":"f705ff2cab80","hunt":"d0c528176cf1","Lions hunt other animals for food.":"cf7fa7ae4c1a","leftovers":"d5be76b28da1","Dad put the leftovers in a box.":"78f7254dd883","break the law":"184d581f8803","Those people broke the law and sold tigers.":"e327854f92bf","throw away":"767ec73f5ac5","Don't throw away the bottles. We can use them.":"9332c908c0eb","happen to":"21b1234f4ff6","What happened to the trees on the hill?":"a4557720cd96","burn down":"8bac6daf5e0f","The old house burned down two years ago.":"c7f172b6af04","make a change":"78b9ed394f26","Little things can make a change in the world.":"ffabfc6ee98c","keep quiet":"b75052fd322e","Please keep quiet in the theater.":"bf7f78a5d6f4","take a rest":"72de5a4318fb","We were tired, so we took a rest.":"a57e346d28d1","surf the Internet":"4dc9bb677980","He surfs the Internet on the train.":"f4974dee46bd","look on the bright side":"c126cd924b11","I always look on the bright side of things.":"66369e11bc26","lose one's life":"06977f0ec4a7","Two people lost their lives in the river.":"6807809d387e","suitcase":"2bb2fdf5ca12","My suitcase is too small for this trip.":"1170f4bf90b1","on one's way to":"50a5696a67c8","I lost my key on my way to the station.":"d5624aaf4321","under the weather":"652df5997855","I feel under the weather, so I want to rest.":"911287964aba","have a frog in one's throat":"0bf29a7f920a","Drink some water. You have a frog in your throat.":"3674bba5ee99","on cloud nine":"5a8362f81766","She was on cloud nine during her trip.":"0b835884ce24","take medicine":"29f9411d6ddf","Take your medicine after breakfast every day.":"c53f37c20d9c","from head to toe":"7f8ae182f3d4","The baby was dirty from head to toe.":"248c1a70c76f","call it a day":"bd0dffd6d4f4","We are all tired. Let's call it a day.":"9a13c6b278cc","after all":"306c9ce1caa2","Don't be sad. It's just a game after all.":"84ee3def5ea0","on one's own":"ead3b5ee153f","My little brother can take the bus on his own.":"4832d8182a32","at the end of":"99a75000c7f2","There is a big tree at the end of the road.":"f38337f7c1ab","leave ... alone":"dacf4dc28155","Leave the dog alone. It's sleeping.":"c0076cdee779","in need":"54772d840b0e","We give old clothes to people in need.":"9d8bfb5855a0","back and forth":"c86eef84a660","He walked back and forth in his room.":"af8868bdfea5","cheer ... on":"d367305ddf1a","We went to the game to cheer our team on.":"046576c9f644","amazing":"f86483e6cf98","The lawyer told us an amazing story.":"f73539557e0f","believe in":"ac5a7a58643b","My parents always believe in me.":"cee95c6aca60","one another":"d409ba7e01e2","The farmers here often help one another.":"975e097e649c","ground floor":"ecfddc38ef8d","The toy shop is on the ground floor.":"1ce69b7db7a3","get lost":"c47f41bec5d3","I got lost because I didn't have a map.":"bbf0f6115a6e","parking space":"892e253f17ff","There is no parking space near the bank.":"3d671e731b98","turn back":"28543124bd4e","This is the wrong way. Let's turn back.":"be7786cbc65d","tour":"b8f8953e0e28","We took a wonderful tour of the island.":"43b7d07743c3","the public":"64fc52a33eda","The pool will open to the public tomorrow.":"3a547132d5fb","in total":"0af079267aeb","The dress and the hat cost 900 dollars in total.":"f18a12520416","hand in":"12dfdaf57c37","Please hand in your homework before Friday.":"0074dd47d53f","have a sale":"02b4ff7e0f0e","The shoe shop is having a big sale.":"f28e92d13a41","on display":"deb8a589d9ee","Many foreign knives are on display in the museum.":"f1054132e936","kill time":"d0254658d0b8","I read the menu again to kill time.":"4deb75c27ed6","power bank":"32c4fb49590e","I always bring a power bank on trips.":"5575bfecccb2","washing machine":"6641dc7a71cc","The washing machine is older than my sister.":"eaf1f9c43f71","fashion":"5db3777c5f10","Tall hats were in fashion a hundred years ago.":"90a5e4471f1a","take a break":"caab15c5e8d2","The waiter took a break after lunch.":"182474fd30c4","tell A from B":"241cabd93ead","Can you tell a spider from an insect?":"29eb42b5a40f","crosswalk":"90d4e5c0e52c","Look left and right before you use the crosswalk.":"3758e892ed6b","at most":"c6930440dc78","Each circle can have ten insects at most.":"28ab992bae1f","further":"67e93a0b5b97","We need further information about this insect.":"45240623ea26","software":"ff84ac91517f","This new software is slow on my computer.":"679fecec3333","laundry":"b429e482fc1f","Mom does the laundry every Sunday morning.":"a76bd2cf30d7","full of":"20ee1964eb10","The deep lake is full of small fish.":"476beb0b56d8","pick up":"30b20b19253e","Dad will pick me up at the station.":"31cb2bc87ff0","dig in":"f861c883df34","The vegetable soup is ready. Let's dig in!":"703b57f283b3","impolite":"bf51069c9401","It is impolite to talk loudly here.":"61cc688524d8","set up":"6d0fd59358e5","We set up a tent near the river.":"e3cad4ba203f","sincerely":"63b2d45a42c5","He sincerely said sorry for the noise.":"c380844c5fe3","elevator":"9f4b474598e2","My knee hurts, so I should take the elevator.":"57c8f8199b53","unsafe":"8169940064b4","It is unsafe to stand on that chair.":"0ccc8af219e9","flood":"151c56fbe54f","The river flooded the whole city last summer.":"380dd2c77700","fall off":"9301765beb1f","The cup fell off the table and broke.":"f96be5f92125","in the pink":"ee4c3c1cebf8","He was sick, but now he's in the pink.":"f8794c10b263","cheerful":"5d4d1ef53130","She is always cheerful although she is busy.":"3e95fb7b6bb0","infection":"aac97aa263c7","The doctor found an infection in his ear.":"9da161c8936a","go under the knife":"99ee8b2c72ac","Grandpa went under the knife for his bad knee.":"7485d1519c31","suddenly":"277f7407fee4","Suddenly, I had a terrible headache.":"89609590eee5","instead":"4934bff65fb9","Don't drink coffee. Have some honey tea instead.":"ea2bbc6599c7","float":"d3ccfa4906a3","Look! Your hat is floating on the lake.":"7dcb321faf22","back out":"6878971fb6cd","He said yes but backed out before the meeting.":"42b902875e4b","cheerleader":"197131e051e5","The cheerleaders shouted for our group.":"df5a3b9014fc","career":"ed4729aaa8a4","She began her career as a singer at twenty.":"5d3f13507728","end up":"24ec7af880c0","We took the wrong bus and ended up at the beach.":"a0eb66e76987","tourist":"671ed0db269d","Many tourists visit this small island in summer.":"6f1d8021e0a2","suppose":"ac85de2e4177","I suppose our group will win the game.":"4de68cc2c369","blow over":"bb0ad81de640","My friends had a fight, but it soon blew over.":"3751f3260d34","the last straw":"8122d59bf8ae","I failed again, and it was the last straw.":"3536e3289d6e","turn to":"e368286fe457","You can turn to me when you need help.":"8a279087bb2c","set a good example":"c88921b8f354","Parents should set a good example for their children.":"6cc846291406","make a habit of":"3c25b0458b8d","He has made a habit of walking to work.":"8c2f9dbc9a78","couch potato":"93fd0d6f3e4a","My brother has been a couch potato since summer.":"f134cb088313","a pain in the neck":"526b4be174e6","That noisy dog is a pain in the neck.":"6becd2b62cd1","hairdryer":"34cdafbe2e45","My hair is wet. Can I use your hairdryer?":"73820f8f350f","location":"8300e12b8e18","This gym is in a very good location.":"270829418cda","stick":"61f4a1982a77","The dog picked up a stick and ran to me.":"a2423d0e280a","appearance":"d3ea49b084bc","Some teenagers worry about their appearance.":"bd4c5c563223","fat chance":"6850cbd56109","Will Dad buy me a car? Fat chance!":"37a6b60e8078","delivery":"cb33bf89c198","The delivery of the new sofa took three days.":"d4f9088b6567","set off":"14b419204f2e","We set off early to visit the old castle.":"3dd5e6496022","be proud of":"af9c91119110","The actor is proud of his new movie.":"ddeb58ba27a7","discount":"6bd8116c059a","Students can get a discount on these tickets.":"bc1ed7b89cc9","put out":"3f938f71fc98","The singer has put out several songs this year.":"eecaee129b9f","scream":"10d8676de789","He screamed when he saw a bat.":"7a3de50869bd","tap":"79914de18751","Tap the picture to download the book.":"3320fb660869","trick ... into":"9872e9275466","He tricked me into buying a fake ticket.":"8dbfb2750972","helpless":"1e18dd095afe","The helpless puppy was crying in the yard.":"34c1d3523b4d","blow away":"bc32ba7c3736","The wind blew away my notes.":"218cde7f55c0","pride":"cc92f3408118","She talked about her son with pride.":"11f4e937eba3","by accident":"04f5f615f077","I dropped the pot by accident.":"3917d6a70d73","on purpose":"75bf1c74eade","She dropped the note on purpose.":"14f173a1824f","gender":"c5d2cf266ca1","Anyone can play tennis. Gender doesn't matter.":"621887cf9932","turn out":"4a940dd2e71b","The new program turned out to be very useful.":"ea6cde3e4cd8","in my opinion":"6172b308852c","In my opinion, this cellphone is too big.":"1b818f925aa0","combine":"41a982f25468","The machine combines a clock and a lamp.":"0e0b6e74bd52","take a moment":"12266c4033a1","Take a moment to read the list again.":"80c24664c1e3","be filled with":"1742f4d0ba86","The refrigerator is filled with fruit and juice.":"5d84e249ac96","role model":"f379a61c4fb4","My science teacher is a role model for me.":"ec69168dd647","be surprised at":"677c2adb378c","I was surprised at the price of the couch.":"9eb72193d681","common knowledge":"3cd9604522d4","It is common knowledge that the earth is round.":"c00d69c3bbe8","take over":"31c7de51ae7b","The new teacher will take over our class next month.":"2f30473cc008","promotion":"2806ac2e21d7","The bookstore has a promotion on dictionaries.":"bae277e9961b","profit":"b8853b56557d","The shop has many customers, but its profit is small.":"44b7af0f353d","product":"531fed79c3ea","Their products are popular with foreigners.":"bc2e534df57b","pass up":"d935b27dee70","Don't pass up the chance to win the prize.":"358e2c5b66b8","ahead of":"0eec7b23c1aa","Two people were ahead of me in line.":"b7bbf5f10f77","vision":"6cba284842ee","The blind man lost his vision at five.":"d459787f2555","go blank":"265ba58b536d","My mind went blank when I saw the visitor.":"13e1052f6f36","come in":"6c029027da94","This tape comes in six different colors.":"b7dfd9a6292a","come to think of it":"759830f058fd","Come to think of it, I forgot to invite Amy.":"b17df2c69aa9","fall for":"03ec4e168d5a","Don't fall for his jokes on April Fools' Day.":"a442f186f879","bring up":"0c7b7c66e833","Please don't bring up money at dinner.":"a750a4fb668b","come across":"6ffa19487388","I came across my old neighbor at the hot spring.":"bb7be8c6912e","hopefully":"4dd877ace049","Hopefully, the hot spring will be open tomorrow.":"408d92d5d93e","crossroads":"2337972d24ac","After high school, she was at a crossroads.":"fc4694029b1f","faraway":"e3272c1ebf69","The queen came from a faraway country.":"d89fc3ea0788","feel lost":"c4f9a9e6fa2e","I felt lost on my first day at work.":"bec63c35c1e5","out of sight, out of mind":"718801346895","I moved, and he forgot me. Out of sight, out of mind.":"d619b7e5e2eb","head for":"7f073393242d","The ship is heading for a small island.":"a7fdc20be4d3","world-class":"e470c462ba60","The city built a world-class hotel near the sea.":"1be40478cb7a","put up with":"74417a9354ec","I can't put up with this terrible smell.":"468a0e68b8ee","get out of":"3d8ed3119fd7","He always tries to get out of doing the dishes.":"c41016d988e4","source":"25b429bb5782","Books are a good source of new ideas.":"9b5be5488d64","headline":"f78697ebfa2b","I only read the headline, not the whole story.":"f9acc74a61ed","make headlines":"5440b343ece7","The young queen's visit made headlines.":"194e78a8bbc8","break out":"888037622d87","A war broke out between the two countries.":"0eb0458b10f9","put down":"9ae3145c6cac","Don't put down people because of their language.":"4455fc525055","roll":"055b4dc3a4dd","The dog likes to roll on the blanket.":"b356c7718126","knock down":"ea0284d56eda","The strong wind knocked down two trees.":"a0a0bc295122","run into":"9ce6d448780b","I ran into my cousin while I was shopping.":"add757488d12","stand by":"6cdbf7ba5518","My sister always stands by me when I fail.":"67431f48a294","run out of":"d2153e4705ca","We ran out of milk, so I bought some.":"7cf9999dcb24","depend on":"301435cc11b9","The price depends on the size of the case.":"df39baa29fff","make up":"5ef24c2942dd","He made up a story about a ghost.":"6018804162a7","pick on":"3cf44912641d","Don't pick on your little brother.":"01c23140462f","stand ... up":"480a6956b604","She stood me up on my birthday.":"236e24d9657d","see red":"379350222930","Dad saw red when I broke his camera.":"3dd1b71e9cfd","make a deal":"ca736f443088","Let's make a deal. You cook, and I'll clean.":"be927e3e7649","a great deal of":"b425e0e9e5c9","The club spent a great deal of time on the vote.":"5c586534c6c4","turn down":"5aafd5e87a68","She turned down the job because of the pay.":"e55d2454fcc9","risk":"4a36fe6535ca","If you drive too fast, there is a risk of death.":"fceecf6ba867","go hand in hand with":"e801cf8749e8","Good health goes hand in hand with good habits.":"9c3834ce1dce","pass down":"ee861e737a25","The story was passed down by the old people in town.":"321ce2dbcd2f","pay off":"1f0abfd8626e","Your hard work will pay off one day.":"5a402a8d9b7d","pocket money":"866f4ba50d81","I save some of my pocket money every week.":"4310aa385101","yearbook":"3e5e72da467b","My picture is on the last page of the yearbook.":"ce4000e1e3f0","on foot":"c2371d0ac2bc","My uncle goes to work on foot.":"5592a16d8587","My son has a cold and is in bed.":"2b185134c113","hairy":"3926f5c29eb3","The big bear is very hairy.":"a308110ef3f1","The swimming pool is next to our school.":"5b21f7490276","Please wait for me in the living room.":"ada83fd47ae1","around the corner":"c20586962ad6","Summer is around the corner, and I am excited.":"44acedbf790d","music video":"7284314e5907","I like the song in this music video.":"bebfe29ab99b","thanks to":"8b316846e44a","Thanks to my dad, I am not late today.":"47293154adbf","It is noon, but my brother is in bed.":"307b0a42d4a7","We are preparing for her birthday party.":"bcfa684fb3d2","We eat at the night market on Fridays.":"2d0168474e8e","A group of students is playing basketball.":"ddce6312244a","I am thinking about lunch in class.":"5cf7c51f0cc5","clean up":"c79b24cded26","Please clean up the gym after school.":"dbe58cd38319","The cat on the road is in danger.":"6b5d1dffabd4","The girl on the swing is crying out.":"10bab3164172","I help my classmate with his math.":"e75dec423972","I take a bath after soccer practice.":"0c518602d24d","make trouble":"94bf9de4127d","Please do not make trouble in class.":"ebc72201d9de","Three girls are on the baseball team.":"d9b354d0b7a0","My friends play sports after school every day.":"1d24d3126405","I am an only child, but I have three dogs.":"adf65b3d3a70","He often gets in trouble at school.":"d4ee0bc83e15","stand out":"8283b0ecb346","Her red hat always stands out on the street.":"749e97a3036e","Music plays a big part in my life.":"c97f9d426551","Hundreds of people come here in December.":"1f69144cc5a9","We can see a full moon tonight.":"81ecec279dab","fruit salad":"e688abae004d","I need two apples for the fruit salad.":"1f5f46ff87d2","my treat":"ed36bcd2b377","Let's have some pancakes. It's my treat!":"bea39993b439","Please heat up the soup for me.":"edfa4686b617","each other":"11ffdd1a7646","The two cooks often help each other.":"d22d2d886938","Pie or cake? Please make a choice.":"0cfa4f979dc1","Believe it or not, my dog likes salt.":"b196be88abbf","Please keep quiet in the museum.":"a25a31b04c13","little by little":"cea94428ed98","I am learning science little by little.":"96bf5c624beb","What happened to your computer yesterday?":"3c72fd02acb4","fall in love with":"2ec09144735c","He fell in love with a girl at camp.":"28feede662ad","I saw a cat on my way to school.":"c5fb084c2091","Kids can make a change in the world, too.":"bf90531ad0a0","We took a rest by the river.":"1867ed64ef1e","Good people do not break the law.":"fbb3ea0ced9a","You lost, but look on the bright side.":"1164bb03885b","Many animals lost their lives on the beach.":"11ff9cdb41c0","The old house by the lake burned down.":"acec73a1e0a7","make money":"435c6314cca4","She makes money at the airport shop.":"9ba6dc7e7b82","be famous for":"0765a7590a5f","This island is famous for its beaches.":"09bb56369aa2","make up one's mind":"de116065056d","I can't make up my mind about the umbrella.":"3d71f9910fe1","It is dark now. Let's call it a day.":"65e219e47453","Mom was on cloud nine after the good news.":"228deea07cdf","Take a coat. It is winter after all.":"c5f4540083b7","The fisherman built the house on his own.":"d8b5f5484293","hot spring":"afbde308d213","We often go to a hot spring in winter.":"a2acc5791adb","miss out on":"ecd800d062ed","Don't miss out on this sunny weather!":"0a7915adbb0f","I stayed home because I felt under the weather.":"ef94d9340359","The teacher can't talk loudly because she has a frog in her throat.":"fc5cfb316a4a","Take your medicine after dinner every day.":"7aaf9539ce32","pull one's leg":"76cebae950c7","You have ten cats? Are you pulling my leg?":"2d696c1b96bd","sign up":"998476af14cd","Many students signed up for the health class.":"f34d3f743edc","My dog was dirty from head to toe.":"b96b743bf81b","The hospital is at the end of this street.":"a07023b954e5","Leave the duck alone. It is sleeping.":"e404ddd3d888","fall asleep":"6eb7148fb782","The baby fell asleep on my back.":"ef6553baba0e","give up":"7380bbed6a9b","The little ant did not give up.":"9d244690b26f","She always helps people in need.":"804c4485b137","We went to the game and cheered him on.":"fb1afc5d573b","mail carrier":"003b46432a5f","The mail carrier brings us letters every morning.":"b6ef38d1eee5","take it easy":"d4fbe6597780","Take it easy. The test is not important.":"2196ca31964d","in time":"ef2da9a9cf97","The singer got to the show in time.":"c9583bcad584","My parents believe in me and my dream.":"a0dcb8ef7a57","The bakery is on the ground floor.":"3db0871db068","The old temple is open to the public.":"de885f78ede3","what's more":"7491c75dbb74","The hotel is clean. What's more, it is quiet.":"c5fbad25d74e","We spent two thousand dollars in total.":"c199f6ee7f8a","The department store is having a sale now.":"2319e186ff99","come off":"83859ae5a838","The sign on the truck is coming off.":"867b756b1856","go surfing":"2ab0acf32412","We went surfing in the east of Taiwan.":"0c01815bc1e2","You must hand in your homework today.":"311db16e031a","get off":"0f5cfcbcce84","Let's get off the bus at this corner.":"a98231969282","The visitor got lost near the station.":"adb4cb958ed0","The road is broken, so we must turn back.":"d08ce8b1ac8b","display":"6cf2f50058e4","The new dresses are on display in the shop.":"8e4ce98688b1","These socks cost fifty dollars at most.":"a1f7f880c871","Dad does the laundry every Sunday.":"c45ca26a4f49","stay away from":"19bad8f2c390","Stay away from the washing machine, kids.":"3701dd0a49cb","Call this number for further information.":"f18cab140e07","This free software is a scam.":"480e3aad2290","Turn off the screen and take a break.":"c9e7d059d1b6","I sincerely thank you for your help.":"3f4e7bfaa53a","bow to":"ae078ff9ab7c","The dancers smiled and bowed to us.":"377437986f3e","count on":"75e2b0f1cf68","You can count on me for the picnic.":"9c3075ecdfd5","The elevator is unsafe during an earthquake.":"254e0efbd22a","I suppose the typhoon is coming tonight.":"1ccb755be300","Her cheerful smile made us feel good.":"b0f702dcf134","The apartment suddenly became dark.":"687997de42fb","count in":"ee9eebfff641","You are going abroad? Count me in!":"fffd918ee1d1","A plastic bag was floating in the ocean.":"fc20b679e77d","He started his career as a businessman.":"1eca6cb92d1f","Grandpa jogs every day and is in the pink.":"e2b2828d03be","Many tourists come here to see the turtles.":"9ea5b3282f3f","His third mistake was the last straw.":"30993ba425fb","I always turn to my sister when I have problems.":"c19fa7c59ba0","Grandma went under the knife last week.":"9449a5f15ecb","Don't make a habit of eating candy at night.":"b7d267b2d1a4","We set off for the island early in the morning.":"2e2ff51fa95c","People often scream at Halloween parties.":"b5a0b556c798","My noisy brother is a pain in the neck.":"2254e3d07991","We can't know people only by their appearance.":"396ac9a345f9","The writer put out two books last year.":"b82733d3c724","My uncle is a couch potato on weekends.":"d49f286fa654","Me, get up at five? Fat chance!":"d96c7c3a5f33","stay in shape":"8a48558e12fa","Dad swims every morning to stay in shape.":"bbc723574834","The app tricked him into paying more money.":"e610f87e5b06","show up":"91289bacbe39","We waited for an hour, but he didn't show up.":"e0a535b807dc","In my opinion, the ending is quite stupid.":"7cd930cd5828","She talked about her brave son with pride.":"9653f8e5fde1","manners":"a1990c8936c0","It is good manners to say thank you.":"817f7f0e8fd9","The brave engineer is my role model.":"2eb237b0a033","The strange man turned out to be an actor.":"5597db6b1c7f","Take a moment to read this sentence again.":"3ee3b376a377","blow up":"0ac025db9474","The old car blew up on the farm.":"72525f13853b","on the other hand":"278cad6ebb9b","I am tired. On the other hand, the work is fun.":"29cdb7620af9","He broke my glasses on purpose.":"f3e023e6474b","It is common knowledge that candy hurts your teeth.":"6c8b7ec08258","She took over the company from her father.":"e4443cdd446a","My mind went blank during the interview.":"019fa8d620f3","Don't bring up money at the dinner table.":"4a7c1479d93c","There are two shopkeepers ahead of me in line.":"4f28c7b5209f","Carrots are good for your vision.":"8348a2e98747","This wallet comes in gray and brown.":"1e0bea579784","I will never fall for that trick again.":"54e02fe427e7","Our country has many world-class players.":"d83190addc31","I came across an old kite in the yard.":"e5725ea3ee53","He lost his job, and now he is at a crossroads.":"3cd3b5dba96f","The giant bee made headlines in China.":"d47834e1f447","She often dreams about faraway countries.":"73c961ebc523","A fire broke out in my neighbor's house.":"eec72ecd56a8","act on":"0c456ce35ff3","We should act on the doctor's advice.":"0926d7526267","He always gets out of doing the dishes.":"18abfcb7513f","test the water":"2cb05d219b70","Sell a few first to test the water.":"314de0ab14eb","take a course":"3f0d8a7d3068","I am taking a cooking course this summer.":"ab610c9b29b3","I felt lost and lonely in the new school.":"1f364b159263","He forgot me. Out of sight, out of mind.":"d2117f66a296","cheer up":"ca94faf4b541","A funny movie can cheer up a lonely person.":"be6726bdd3b6","We are heading for the beach now.":"367a27a7bb19","I ran into my old teacher at the pool.":"d79014308a0a","Let's make a deal. You cook, and I clean.":"b2e7826aa5c1","We ran out of stamps and envelopes.":"5890b519f0d8","She turned down the job because of the risk.":"5189f5494324","point out":"7a5fb0564c95","He pointed out a mistake on the blackboard.":"e362218e1798","His rude words made me see red.":"561c0d0c0cf9","I bought this ring with my pocket money.":"db5e87d8fc71","election":"7ed9cd10c70d","Our class leader won the election again.":"4b58a93c3884","Good friends stand by you forever.":"d859a2e9a18f","The price depends on the size of the plant.":"b2b9a8f6e059","Roses need a great deal of water.":"c630f1031586","My brother made up a ghost story.":"09c3cb3e88ab","The old people passed down these songs to us.":"b53dd198a064","His hard work paid off, and he won a prize.":"58f1dee3bb7a"};   // 字或例句 → 音檔（段考題庫那串錄的，2026-12-23）
  function lmXw(w, ex) { const B = 'https://pub-22c00cc491ed4533b43d9a9dd9638eed.r2.dev/exam/xw/', a = LM_XW[w], b = ex && LM_XW[ex]; return a ? { a: B + a + '.mp3', ...(b ? { ax: B + b + '.mp3' } : {}) } : { t: 1 }; }
  /* JHMAP_20261225 國中三個版本的地圖走同一條路線：跟讀 → 單字 → 今日複習 → 文法 → 閱讀測驗（2026-12-25 使用者「讓他們一致」）
     LM_JT['字庫|課']＝"（v＝有自製影片）分幾天#第幾天:字/字/…;…"：字照短文出現的順序，短文沒有的字補在後面，一個都不少。 */
  const LM_JT = {"jhn|七上 第 1 課":"3#1:picture/show/bee/but/strong/mice/zebra/young/hippo/ant/goose;2:elephant/favorite/winner/dirty/footprint/brown/angry/point/monkey/lion/geese;3:more/frog/mouse/forest/goat/clean/birthday/fruit/hairy/bear","jhn|七上 第 2 課":"3#1:park/clerk/theme/great/husband/year/daughter/father/easy/family;2:star/beautiful/famous/actress/world/hard/cartoon/founder/postcard/place;3:cute/wonderful/tomorrow/farmer/housewife/still/son/wife/late/junior","jhn|七上 第 3 課":"3#1:halloween/party/plan/menu/noodles/beef/something;1:everyone/please/bring/invite/bowl/glass;2:chopsticks/knife/spoon/fork/guys/just/plate/country/put/corner/mail/any;3:join/delicious/use/try/hand/let/dish/around/talk/wear/fun/house","jhn|七上 第 4 課":"3#1:thanksgiving/lunch/surprise/inside/gift/behind/sofa/bathroom/hunt/bedroom/fan/again;2:kitchen/garden/swimming/pool/love/near/window/dining/busy/living/working/animal;3:china/kind/between/smart/so/panda/room/bamboo/garage/pin/jacket/shoulder","jhn|七上 第 5 課":"3#1:sunny/concert/snack/night/bridge/breakfast/ticket/restaurant/paint/picnic/artwork;2:shop/many/line/people/outside/also/meadow/grass/enjoy/market/museum;3:kid/video/aunt/camera/joy/feed/puppy/call/art/showroom/selfie","jhn|七上 第 6 課":"3#1:ice/queen/super/sun/island/melt/rise/sea/save/lose/lake;2:anything/mountain/trouble/fast/problem/ocean/flash/member/river/danger/earth;3:dear/freeze/safe/moon/speaker/rainbow/tell/move/even/level/attack","jhn|七下 第 1 課":"3#1:monday/letter/charity/every/hungry/saturday/event;1:million/enough/thousand/weekend/vegetable/hunger;2:money/free/hour/over/almost/only/hundred;2:same/throw/thursday/week/fight/waste;3:know/give/or/wednesday/tuesday/ton/sunday;3:principal/meat/time/friday/water/taiwan","jhn|七下 第 2 課":"3#1:cold/rainy/everything/warm/find/dry/special;1:season/spring/fall/winter/summer/different/taste;2:snowy/look/check/gone/carry/hotel/salty/robot/cloudy/weather/build/trip;3:face/else/key/rain/style/salt/book/visit/windy/then/scan/chat","jhn|七下 第 3 課":"3#1:second/january/clothes/when/wash/luck/february;1:holiday/april/month/excuse/wish/october/example;2:date/festival/celebrate/thing/start/celebration/colorful;2:underwear/powder/other/full/september/july;3:march/each/common/third/august/december/street;3:mark/may/june/november/health/peace","jhn|七下 第 4 課":"3#1:pumpkin/pie/make/much/need/stinky/gas;1:garbage/walk/bread/choice/pork/screen/tour;2:poop/believe/slice/piece/dozen/kilometer/paper;2:fired/human/chicken/coffee/bucket/boil;3:half/get/after/area/which/useful/power;3:mean/work/rice/guide/tank/collect","jhn|七下 第 5 課":"3#1:tug/war/senior/win/always/trophy/train;1:twice/often/never/athlete/jump/hurt/sport;2:team/another/early/rope/notice/ask/homework/sometimes/during/usually/sick;3:seldom/stop/cheer/reporter/swim/life/care/question/effort/once/pay","jhn|七下 第 6 課":"3#1:station/metro/woman/cross/road/lost/bakery;1:straight/block/turn/bank/left/across/library;2:way/boat/ride/horse/idea/map/foot;2:hospital/movie/hike/sure/weekday/right/will;3:wrong/back/wait/stand/minute/theater/mate;3:feet/along/fair/sleigh/nothing/dangerous","jhn|八上 第 1 課":"3#1:death/was/candy/last/lively/remember/later;1:must/story/ghost/music/were/jog;2:candle/few/meal/circle/dress/costume/ago;2:touching/relative/pass/sweet/fear/plant;3:memory/together/share/remind/dead/watch/parents/yesterday/flower/tomb/sweep/study","jhn|八上 第 2 課":"3#1:computer/poor/shoe/sell/test/cry/break/because/pick/pair/choose/without;2:arm/happen/hit/ending/guess/terrible/chocolate/anymore/buy/age/marriage/scared;3:curious/married/well/why/nobody/baby/become/finish/math/children/action/ever","jhn|八上 第 3 課":"3#1:king/deaf/beside/toad/laugh/wet/before/hen/surprised/possible/cellphone;2:deep/hole/snake/die/suddenly/hear/tired/helpless/bat/fox/spider;3:rat/finally/climb/butterfly/bottom/mud/sheep/message/difficult/type/arrive","jhn|八上 第 4 課":"3#1:beach/fresh/air/clear/turtle/fisherman/dollar;1:live/should/camp/begin/beginning/salesman/experience;2:job/waiter/as/want/kidding/lesson/surf;2:thanks/understand/worker/farm/factory/sail;3:reef/coral/keep/prepare/sunset/amazing/travel;3:waitress/end/unhappy/cousin/spend/practice","jhn|八上 第 5 課":"3#1:store/town/foreigner/visitor/little/draw/think/pray/temple/take/besides/koala;2:scenery/worry/convenience/convenient/department/foreign/have/somebody/friendly/someone/most/umbrella;3:restroom/stay/photo/come/city/comfortable/proud/anywhere/careful/far/course","jhn|八上 第 6 課":"3#1:violin/forget/dinner/guitar/learn/internet/expensive/cost/price/low/dream;2:actually/chain/honey/pizza/hamburger/design/true/print/uncle/would/serious;3:tonight/heart/cent/cheap/case/own/makeup/lamp/printer/net","jhn|八下 第 1 課":"3#1:wind/hat/blow/shirt/skirt/pants/sweater/pretty/salad/fat/bath/paw;2:maybe/already/snow/hers/thin/belt/towel/glove/tie/sock/shorts;3:sandwich/soup/quiet/miss/lonely/coat/than/can/trash/jeans/side","jhn|八下 第 2 課":"3#1:village/ham/cheese/popcorn/square/toast/smell;1:steak/butter/seller/held/shout/agree;2:feel/hot/shake/hands/deal/ring/sound;2:smile/buyer/bean/display/tomato/cookie;3:clap/cream/bell/stomach/touch/bun/traditional;3:hold/main/knock/cut/fries/dog","jhn|八下 第 3 課":"3#1:brush/newspaper/leave/neighbor/noisy/giant/shine;1:tail/bench/hide/important/chance/oil;2:loudly/brave/tuna/slowly/plastic/bottle/breathe;2:basket/somewhere/classmate/straw/sincerely/while;3:wastewater/used/mask/rock/pot/alone/kill/count/grow/trick/lucky/button","jhn|八下 第 4 課":"3#1:popular/watermelon/quarter/seed/several/climate/improve/sugar/america/successfully;2:send/juice/strawberry/mouth/supermarket/create/lemon/papaya/abroad/leader;3:grape/peach/pear/paradise/grew/skillful/excellent/mango/guava","jhn|八下 第 5 課":"3#1:science/all/tip/yourself/leg/scale/both/head/tooth/shape/knee/sign;2:body/neck/noise/strange/shark/cover/change/copy/lip/swimsuit/sharp/beak;3:through/tunnel/nose/answer/nature/hair/skin/borrow/nail/anyone/ourselves","jhn|八下 第 6 課":"3#1:legend/stair/dark/if/however/perhaps/voice;1:writer/comic/vacation/kingdom/ear/driver;2:although/actor/quite/high/ground/carrier/crow;2:history/able/belong/uniform/though/public;3:follow/order/wall/part/ugly/tradition/raven;3:healthy/honor/keeper/protector/engineer/interesting","jhn|九上 第 1 課":"3#1:christmas/eve/secretary/band/raise/office/person/lie;1:past/speak/shopkeeper/hate/future/cheat/lead;2:lawyer/rich/businessman/truck/close/appear/funny;2:singer/yet/treat/polite/boss/loving/present;3:since/donate/mad/song/soccer/character/dentist;3:weak/lovely/player/wise/boarding/lazy/kick","jhn|九上 第 2 課":"3#1:race/pe/mile/medal/flag/sore/rest;1:prize/exciting/run/soon/pull/kite/sky;2:alive/bug/scream/airplane/insect/badminton/above/large/light/sidewalk/comb;3:thirsty/kiss/honest/tennis/drum/burn/wallet/baseball/piano/firework","jhn|九上 第 3 課":"3#1:boring/bored/purple/toe/search/website/fever/headache;1:throat/headline/report/pound/trusted/below/interest;2:medicine/sale/crazy/real/moment/keyword/god;2:inch/drop/handsome/habit/dig/fact/club;3:fake/fool/heavy/kilogram/finger/excited/tool;3:teach/centimeter/slim/rose/news/total/steal","jhn|九上 第 4 課":"3#1:film/topic/upload/director/wonder/interview/program;1:comment/mind/land/group/height/sight/civil;2:glad/pond/hill/cloud/roll/born/ahead;2:pride/motorcycle/taxi/scooter/meeting/expect;3:drive/airport/list/such/damage/hope/national;3:correct/service/wave/helicopter/view/ship","jhn|九上 第 5 課":"3#1:radio/host/bright/east/blind/reason/pet/south/degree/campfire/energy;2:slide/seesaw/swing/gray/pipe/blanket/angle/vision/visual/push/cape;3:quickly/bull/allow/round/row/smoke/movement/north/west/elementary","jhn|九上 第 6 課":"3#1:tape/notebook/drawer/blackboard/whose/shy/whole;1:stupid/glue/playground/chalk/quiz/grade/pack;2:hurry/teenager/probably/afraid/explain/nap/except;2:diary/pop/stick/bookstore/chinese/dictionary;3:envelope/pleasure/sticky/workbook/machine/vocabulary/helpful;3:subject/exchange/hang/church/gym/post","jhn|九下 第 1 課":"3#1:rule/stranger/stove/refrigerator/fry/fill/medium/heat/building/tidy;2:sir/firefighter/balcony/either/safety/exam/lid/mistake/cause/replace;3:thick/repeat/enter/floor/appliance/mop/neither/shower/strength","jhn|九下 第 2 課":"3#1:class/exercise/racket/electronic/top/brand/microchip/widely;2:download/file/product/traffic/middle/device/local/decide;3:error/crash/space/string/item/glasses/quality","jhn|九下 第 3 課":"2#1:reach/package/mysterious/faraway/stamp/size/dot/language/note/sentence/paste;2:business/guest/easter/ancestor/culture/respect/center","jhn|九下 第 4 課":"3#1:knowledge/define/blank/fail/board/gate/graduate/bulletin/bake/weird;2:joke/support/bow/pocket/hobby/bite;3:seat/until/fix/root/matter/gram","jhk|七上 第 1 課":"3#1:class/nice/nice to meet you./cousin/too/family/man;1:farmer/nurse/warm/wife/son/senior high school;2:problem/cook/woman/doctor/again/young/cute/daughter/news/beautiful/uncle/pe;3:parent/child/pet/handsome/our/really/classroom/same/strict/husband/aunt/junior high school","jhk|七上 第 2 課":"3#1:energetic/very/animal/smart/picture/horse/lion;1:tiger/zebra/goat/size/sheep/movie theater;2:different/their/only/true/meter/but/monkey;2:ox/dragon/rooster/lifespan/mouse/people person;3:no wonder/people/bear/what about...?/or/sign/rat/rabbit/snake/elephant/fox/chinese","jhk|七上 第 3 課":"3#1:smartphone/expensive/house/step/around/let's.../living room;1:behind/between/bedroom/blanket/soft/ice/next to;2:bathroom/kitchen/dining room/wait/idea/photo/get;2:tool/choose/theme/question/world/near;3:in fact/please/inside/i see./quiet/style/some;3:upload/type/with/hard/beside/in front of","jhk|七上 第 4 課":"3#1:sidewalk/song/listen/special/voice/noise/ground/warn/lane/any/early/take a photo;2:guess what?/download/crosswalk/road/watch out/cross/design/oncoming/way/talk/stand up/check out;3:can't/traffic lights/make/all the time/noisy/real/user/also/other/late/sit down/the usa","jhk|七上 第 5 課":"3#1:friday/group/chat/everyone/say/birthday/party/join/wednesday/saturday/wake up/p.m.;2:noon/shine/meeting/prepare/o'clock/sun/dinner/monday/basketball/sunday/look for/a.m.;3:by the way/tonight/life/day/city/rise/week/tuesday/thursday/weekend/hurry up.","jhk|七上 第 6 課":"3#1:gate/after school/still/worry/sports field/building/large/gym/thing/garden/rest/show ... around;2:library/shelf/a lot of/playground/swing/slide/feet/hungry/however/seesaw/meaning/work out;3:restroom/sandwich/classmate/put/outside/wear/find/think/friendly/basket/basketball court/find one's feet","jhk|七下 第 1 課":"3#1:every/exercise/homework/player/soccer/team/win;1:video game/study/ticket/happen/touch/baseball/get up;2:fast/move/must/ask/point/last/together;2:side/then/badminton/fun/breakfast/hundred/how much;3:hit/face/teeth/enjoy/practice/know/grade;3:test/either/tennis/lose/bath/dollar","jhk|七下 第 2 課":"3#1:housework/month/once/usually/mop/floor/always;1:clean/place/terrible/often/how often/never/may;2:work/trash/twice/toilet seat/time/cellphone/town;2:seldom/break/dirty/following/answer/kill/do the dishes;3:market/sometimes/germ/more/finger/street/anytime;3:habit/sure/believe/change/free/set/for example","jhk|七下 第 3 課":"3#1:first/december/letter/whose/dear/busy/miss/christmas/love/date/holiday/play the role of...;2:away/second/third/everything/february/april/july/september/november/halloween/over there;3:race/when/runner/january/march/june/august/october/easter/thanksgiving/take care of","jhk|七下 第 4 課":"3#1:pancake/easy/need/flour/bowl/glass/salt;1:sugar/a little/heat/butter/both/rice/gram;2:can/help/bottle/which/of course/add/round;2:brown/piece/water/yummy/delicious/plate/kilogram;3:batter/how many/give/food/pie/enough/teach;3:difficult/mix/pan/until/ready/noodle/a few","jhk|七下 第 5 課":"3#1:science/visit/museum/yesterday/just/snack/explain/minute/hide-and-seek/ago/story;2:even/later/hour/should/save/share/kid/wise/camp/computer/surf the internet;3:in the end/lazy/so/learn/wrong/climb/leftovers/hunt/art/before","jhk|七下 第 6 課":"3#1:beach/bright/swim/plastic/guy/island/poor/bring/package/million/lake/begin;2:buy/kind/through/hill/elementary school/river/hate/program/stop/lead/pond/throw... away;3:keep/amazing/start/collect/airport/suitcase/law/hospital/half/mountain/hike/one of a kind","jhk|八上 第 1 課":"3#1:spring/weather/report/sunny/sky/dark/above;1:common/afraid/season/snowy/winter/lead to;2:heavy/shower/wet/umbrella/cry/live/far/safe/protect/rainy/summer/become;3:fisherman/feel/air/danger/forget/windy/fix/build/nature/cloudy/autumn/sea level","jhk|八上 第 2 課":"3#1:body/too bad/speak/why/because/sore throat/country;1:treat/medicine/coat/as/arm/neck/catch a cold;2:head/shoulder/knee/toe/serious/try/health;2:ice cream/as for/sick/clothes/hand/headache/put on;3:fever/maybe/message/send/healthy/strong/hurt;3:stomach/call/stay/hair/leg/mask","jhk|八上 第 3 課":"3#1:clear/jar/map/shout/past/duck/cow;1:forest/reach/goose/middle/ugly/pick up;2:quarter/beak/back/back and forth/rock/anything/drop;2:pool/fly/top/joy/frog/be proud of;3:finally/dry/pass/good job!/chicken/along/something/into/close/finish/ant/beginning","jhk|八上 第 4 課":"3#1:famous/singer/star/dream/plan/important/funny;1:fight/sadly/housewife/actor/police officer/team up with;2:exciting/camera/teenager/reporter/drum/guitar/have to;2:money/waiter/mailman/actress/factory worker/stay up;3:interesting/popular/music/future/gift/tell/without/train/waitress/secretary/writer/one another","jhk|八上 第 5 課":"3#1:trip/during/vacation/wonderful/careful/cash/thousand;1:spend/tomorrow/price/restaurant/bakery/department store/flower shop;2:stall/hotel/vendor/boat/sell/almost/cost;2:each/decide/temple/bank/bridge/metro station/leave for;3:will/fan/remember/low/own/local/tour;3:pay/quick/supermarket/church/bookstore/post office","jhk|八上 第 6 課":"3#1:beef/clerk/bicycle/ride/sir/excuse me./west/straight/block/turn left/across from/row;2:parking space/mistake/corner/taxi/broken/convenient/drive/airplane/scooter/ship/south/shake hands;3:pocket/bottom/rule/favorite/monster/visitor/cheap/truck/motorcycle/north/east","jhk|八下 第 1 課":"3#1:recycle/earth/business/customer/fashionable/pants/jacket;1:shirt/tie/dress/sock/glove/take off/fitting room;2:on sale/sweater/skirt/belt/mean/fashion/agree;2:planet/owner/shorts/cap/a pair of/be full of/turn (...) into...;3:than/fresh/jeans/light/already/medium/comfortable;3:actually/item/ring/wallet/try on/as... as...","jhk|八下 第 2 課":"3#1:strange/out of order/secret/scam/fake/useful/anymore;1:tip/lamp/refrigerator/tape/turn on/stop by;2:sentence/sofa/used to/stranger/most/deal/billion;2:information/piano/violin/screen/turn off/tell... from...;3:sweet/trick/joke/concert/envelope/seller/part/word/radio/bow/washing machine/power bank","jhk|八下 第 3 課":"3#1:bean soup/taste/smell/soon/ham/cheese/vegetable/probably/coffee/pizza/meat;2:sound/notice/wall/meal/oil/weight/invite/bite/steak/bun/bread;3:salad/hamburger/fried chicken/dig in/stand for/order/besides/matter/pork/toast/french fries","jhk|八下 第 4 課":"3#1:festival/anyone/else/loudly/dancing queen/slowly/count/laugh;1:gently/heart/line/boil/moon/make a fire/be able to;2:picnic/grass/hop/circle/pack/smile/diary;2:area/pot/unhappy/shape/towel/hold/hang out;3:clap/cheer/well/bug/perfect/experience/arrive;3:successfully/burn/shy/lucky/lie/set up/string lights","jhk|八下 第 5 課":"3#1:dozen/cookie/abroad/drawer/several/someone/angry/apartment;1:except/land/sight/fool/pull/real-life/fall off;2:push/window/scary/quite/hear/scared/candle/leading;2:typhoon/grow/surprise/elevator/rich/smoke alarm/go out;3:nothing/moment/earthquake/dangerous/cover/cut/scene;3:ever/lesson/gray/flood/raise/deep/hold on","jhk|八下 第 6 課":"3#1:garbage/metal/spoon/chopsticks/instead of/feed/if;1:wish/fork/paper/newspaper/workbook/take action/no longer;2:baby/gladly/bother/die/straw/carry/service;2:somewhere/choice/stair/postcard/knife/break down;3:turtle/though/correct/perhaps/ocean/jellyfish/excellent;3:enter/possible/jog/businessman/end up/crazy about","jhk|九上 第 1 課":"3#1:topic/christmas eve/yet/since/thick/chocolate/candy/pumpkin/bake;2:american/nobody/century/king/hairdryer/stick/main/celebrate/freeze;3:subject/fry/wave/inch/potato/soldier/language/national/successful","jhk|九上 第 2 課":"3#1:boring/app/discount/at least/location/tap/driver/interested/excited;2:tired/surprising/bored/delivery/mind/list/age/reason/surprised;3:uniform/tiring/couch/interest/chance/among/chart/helpful/such as","jhk|九上 第 3 課":"3#1:spider/brave/weak/gender/stereotype/born/helpless/limited/ending/put oneself in sb's shoes;2:engineer/thank goodness/powerful/expect/lovely/allow/value/present/blow... away;3:couldn't help but.../stupid/opinion/honest/hope/lawyer/modern/pretty/be filled with","jhk|九上 第 4 課":"3#1:dictionary/whether/create/notebook/pain/pleasure/salesman/bat;2:farm/butterfly/trouble/combine/lip/e-mail/hen/prayer;3:mad/glasses/case/form/define/interview/blind/by accident","jhk|九上 第 5 課":"3#1:company/boss/school fair/lollipop/pink/purple/knowledge/popcorn/belong to;2:natural/foreign/leader/married/grown-up/simple/fail/pop/deal with;3:dentist/success/center/mark/hard-working/repeat/fulfill/have a sweet tooth","jhk|九上 第 6 課":"3#1:promotion/superglue/cheat/sample/centimeter/shopkeeper/pound/lemon/paste/jump rope;2:appear/understand/product/cent/height/below/peach/tomato/marker/pass up;3:total/profit/come to think of it/level/therefore/waste/pear/pin/paint","jhk|九下 第 1 課":"3#1:while/headline/attack/bee/giant/source/trusted/website/over-the-top/neighbor/as long as;2:yard/as soon as/spot/angle/copy/smoke/chalk/china/bench;3:sharp/honey/truth/error/foreigner/kite/insect/balcony","jhk|九下 第 2 課":"3#1:relative/neither/polite/tidy/mud/lend/put down;2:lonely/borrow/go ahead/widely/hobby/god/be all ears;3:traffic/feeling/turn/member/roll/neither... nor.../either... or...","jhk|九下 第 3 課":"2#1:hopefully/bell/blank/nail/stamp/match/pipe;2:dot/risk/human/blackboard/comb/gas","jhk|九下 第 4 課":"3#1:yearbook/quiz/tail/forever/square/ghost/slim down;2:prize/rose/band/mile/seed/sail/knock... down;3:root/kick/notes/plant/death/rainbow/put up with","jhh|七上 第 1 課":"v3#1:new/classmate/cousin/very/handsome/too/really;2:family/uncle/singer/young/woman/aunt/writer/beautiful/baby;3:husband/wife/housewife/dear/son/daughter;3:nice to meet you./years old/i see./office worker/police officer/elementary school/junior high school","jhh|七上 第 2 課":"v3#1:house/purple/wall/favorite/color/brown/kitchen/gray/parents/but/cookie;2:maybe/mice/near/table/behind/sofa/above/inside/bathroom/between/hungry;3:bedroom/gift/special/person/notebook/marker/brush/enough/right;3:living room/dining room/pencil case/in front of/each other","jhh|七上 第 3 課":"v3#1:magic/guy/place/use/with/can/many/sure/careful/class/please;2:museum/sign/rule/talk/quiet/wait/hurry/turn/safe/follow;3:time/now/wash/fight/or/see/hand/man;3:let's.../wake up/oh my!/turn off/after class","jhh|七上 第 4 課":"v3#1:cute/band/all/great/free/weekend/day/saturday/o'clock/together/ready/today/monday;2:tuesday/study/english/wednesday/thursday/friday/week/movie/report/party;3:everyone/popular/fan/sunday;3:music video/take a look/p.m./a.m./take a walk/take a picture/shake hands","jhh|七上 第 5 課":"v3#1:when/birthday/march/third/january/first/may/second/important/date/december/month;2:november/thanksgiving/fourth/dinner/christmas/also/holiday/before/february/april/june/july/august/september/october/think;3:cow/animal/lucky/only/around/next;3:how about...?/new year's eve","jhh|七上 第 6 課":"v3#1:lion/king/some/elephant/so/any/tiger/zebra/back/monkey;2:fox/horse/bear/rat/food/help;3:full/world/clean/example/healthy/bug;3:over there/clean up/thanks to","jhh|七下 第 1 課":"v3#1:like/sport/much/team/player/join/practice/every/height/hundred/centimeter/leg/top/arm/strong/know;2:different/swim/paint/eye/hair/large/nose/ear/thick/lip/mouth/body/then/piano/guitar;3:into;3:you can say that again!/fly a kite/make a cake/the usa/put one's all/a lot of/stand out/on the other hand/make up for...","jhh|七下 第 2 課":"v3#1:early/usually/late/seldom/sometimes/never/always/tired/breakfast/face/minute;2:library/once/twice/question/about/trouble/hour/answer/work/computer;3:shower/walk/often/exercise/love/even/lunch/real/life;3:get up/do one's homework/by the way/check out/i can't help it./how often/brush one's teeth","jhh|七下 第 3 課":"v3#1:coffee/shop/by/street/painting/flower/clerk/art/dark/which/sky/thirsty/want;2:hot/chocolate/hamburger/soup/sandwich/anything/else/sweet/milk/tea/juice/dollar/treat;3:show/part/bright/later;3:of course/for here/to go/here you are./chicken rice/ice cream","jhh|七下 第 4 課":"v3#1:why/wear/mask/because/sick/candy/popcorn/get/glass/water/still/need/snack/something/meal/easy;2:pie/flour/bowl/sugar/salt/thing/cup/enjoy/yummy/each;3:kid/pizza/cheese/bread/toast/plate/bottle/last;3:a little/all right/back off/fruit salad/milk shake/turn into","jhh|七下 第 5 課":"v3#1:sea/beach/warm/camp/island/visit/trash/live/dead/die/stop/picnic;2:ago/happen/sell/oil/burn/rainforest/little/busy/plant/hill/way;3:yesterday/river/lake/hike/climb/mountain/miss/playground/change/everything;3:a few/how come?/row a boat/make money/little by little","jhh|七下 第 6 課":"v3#1:train/trip/travel/cold/rest/just/station/cool/try;2:hotel/take/bookstore/buy/story/market/restaurant/famous/temple/plane/airport/besides/learn/during/theater;3:hide/build/age/lose/cry/sadly;3:the sights/the other day/department store/fall in love","jhh|八上 第 1 課":"v3#1:weather/taiwan/send/postcard/snow/fun/hate/borrow/glove/lend/jacket/kind/lovely/give/heavy;2:season/spring/sun/sunny/rainy/cloud/autumn/windy/wind/winter/snowy/cloudy;3:order/mean/strange/speak/soon/another/mad;3:summer vacation/in fact/rd.","jhh|八上 第 2 課":"v3#1:club/science/interesting/subject/hear/same/call/tell/camera/end/whose/mine/poor;2:math/wrong/soccer/chinese/history/violin/robot/health/pe/lesson/engineer;3:difficult/teach/start/own/finish/festival/choice;3:make up one's mind/pull one's leg/what's up?/sign up/hold on/look for/ms./not... at all/miss out","jhh|八上 第 3 課":"3#1:past/quarter/terrible/take it easy/problem/leave/sweep/floor;1:mop/wipe/window/hang/clothes/fix/drawer/half;2:city/dream/through/someone/save/close/catch/finally/almost/dry/however/fall asleep;3:nothing/remember/do the dishes/break/feed/pet/stairs/move/scared/tip/cool down","jhh|八上 第 4 課":"v3#1:plan/future/hope/lawyer/job/reporter/worry/keep/idea/interview;2:dentist/factory/fisherman/secretary/boss/salesman/farmer/grow/country/soldier/drive;3:decide/act/grade/believe/relative/find/become/successful;3:get butterflies in one's stomach/put on/mail carrier/truck driver/all over/make fun of/give up","jhh|八上 第 5 課":"v3#1:metro/lost/map/ask/sir/straight/along/block/corner;2:taxi/bike/motorcycle/scooter/toy/bank/supermarket/ship/pool/hospital;3:bell/play/fly/sound/hit/ground/wonderful/experience;3:excuse me./turn left/across from/on foot/get off/fire station/post office/go jogging/go sailing/go surfing/bus stop/go biking/go shopping","jhh|八上 第 6 課":"v3#1:tonight/will/sweater/coat/hat/cap/tie/shorts/belt/funny/ugly/shirt/jeans/dress/skirt/pants/shoe/pair/sock;2:price/thousand/expensive/cheap/cost/glasses/ring/high/most/low/total/pay/spend;3:fast/hurt/tomorrow;3:t-shirt/on sale/would like/take off/what's more/come off","jhh|八下 第 1 課":"v3#1:menu/steak/beef/noodle/than/smell/knife/fork/taste/delicious/more;2:waiter/waitress/fries/medium/dish/bun/butter/strawberry;3:convenient/pack/ham/pork/meat/chopsticks/fill/bring/foreign/friendly/smile/earth/rock/shape/clear/land/comfortable/feel;2:spoon/as... as.../get around/fried chicken","jhh|八下 第 2 課":"v3#1:grass/dangerous/bite/death/kick/themselves/kill/agree/circle/myself;2:nature/snake/wet/scary/deep/true/spider/gram/insect/bee/inch/wide/kilogram;3:far/mile/traffic/slow/light/cross/smart/air/feet/appear/below;1:red fire ant/stay away from.../give... a hand/sea level","jhh|八下 第 3 課":"v3#1:hen/loudly/goose/duck/goat/sheep/dirty/hard/weak/without/well/quickly/share/turtle;2:vegetable/grape/peach/pear/watermelon/american/papaya/pound/guava/tomato/bean/cent/pick/choose/chance/million;3:celebrate/make/over/cheer/service/bow/wise/have;3:web page","jhh|八下 第 4 課":"v3#1:radio/latest/news/typhoon/must/prepare/rose/balcony/should/blow/if/candle;2:noise/noisy/earthquake/giant/bravely/sharp/times/size/reach/wave/as;3:shine/rainbow/pretty/garden/frog/pond/space/star;3:have to/go out/try one's best/turn on","jhh|八下 第 5 課":"v3#1:matter/cough/explain/probably/medicine/noon/honey/lemon/useful/stand/both;2:headache/stomachache/fever/head/knee/neck/shoulder/nail/finger;3:bakery/root/although/helpful/common/actually/reason;3:sore throat/take care of/feel like/runny nose/power up","jhh|八下 第 6 課":"3#1:test/around the corner/group/pass/win/member/fail/afraid/excuse/begin/meeting/be able to;2:until/point/mistake/few/expect/allow/honest/excellent/picture/come on/keep in mind/as for;3:throw/forget/fresh/simple/angle/laugh/push/define/count... in/hold back/lead to/to the full","jhh|九上 第 1 課":"v3#1:photo/slim/diet/crazy/ever/habit/yet/already/since/type;2:gym/race/lately/cheat/copy/understand/pop/drum/angry/serious/joy;3:letter/abroad/teenager/envelope/stamp/interest/garbage/unhappy/wish;3:as...as possible/take action/be all ears/at least/you got it./stay in shape/senior high school/talk... into","jhh|九上 第 2 課":"v3#1:ticket/online/exciting/ghost/castle/boring/bored/guess/actor/several/actress/interested/download/internet/excited;2:anybody/nobody/bat/fake/touch/towel/heart/surprising/surprise/comb/surprised/hard-working;3:newspaper/post/piece/book/sentence/spell/trick/dig/set/lie/proud;3:i'll pass./right away","jhh|九上 第 3 課":"v3#1:puppy/middle/carry/pray/attack/toe/drop/note/pocket/pleasure;2:yard/area/bench/tool/glue/paste/pipe/slide/seesaw/swing/badminton/tennis;3:bake/boil/pot/seed/basket/knock/stranger;3:senior center/blow up/in time/show up;+1:shelter/rescue/missing/bridge/gas/patient/burst/gentle/pass away/pay attention to","jhh|九上 第 4 課":"v3#1:gate/quiz/file/screen/error/upload/whether/button/enter/blackboard/chalk;2:machine/list/refrigerator/dozen/e-mail/program/key/couch/lamp;3:outside/shopkeeper/collect/modern/wallet/cellphone;3:wake word/not... anymore/voice assistant/the cloud/cross that bridge when one comes to it/stand for;+2:code/ability/translate/fat","jhh|九上 第 5 課":"v3#1:arrive/planet/line/restroom/uniform/tail/notice/bottom/belong/main/lead/bath;2:square/round/dot/string/pin;3:neighbor/foreigner/businessman/business/dictionary/workbook/born/hobby/topic/knowledge/prize/public;2:go on/be no stranger to","jhh|九上 第 6 課":"v3#1:joke/tape/paper/draw/beside/seat/present/glad/perhaps/polite;2:invite/apartment/town/somewhere/ahead/side/sidewalk/mud/cover/smoke/rise/heat/kiss/except;3:visitor/lazy/blind/blank/rich;3:used to/april fools' day/have bigger fish to fry","jhh|九下 第 1 課":"v3#1:correct/shy/lonely/north/south/neither/east/course/national;2:part-time/deal/row/west/either/power/quite/queen;3:get married/cheer up/even though/keep in touch/class leader/hot spring/as soon as/test the water/act on","jhh|九下 第 2 課":"2#1:blanket/count on/item/tidy/package/sight/neither... nor.../have nothing to do with.../stay up;2:stupid/store/mind/park/repeat/language/either... or.../not only... but also.../to put it simply","jhh|九下 第 3 課":"1#1:case/while/point out;+1:mission/scientist/speed/technology/flu pandemic/according to/in return/knock out","jhh|九下 第 4 課":"1#1:election/raise/vote/following/deal with/check in/leave for;+1:alphabet/encourage/wisdom/youth/outer space/step by step"};
  LM_CAPCUT.n = "able/across/action/after/again/ahead/airplane/alive/all/alone/although/america/another/ant/anyone/anywhere/bean/beginning/belong/blow/board/boat/brave/bridge/brush/bucket/building/butterfly/button/care/cartoon/cause/center/character/check/china/clap/climate/cloud/club/colorful/comic/comment/count/course/crazy/cream/create/culture/curious/cut/damage/danger/dead/deaf/degree/department/design/diary/dig/dish/driver/effort/end/energy/eve/event/exam/example/excuse/fact/factory/fair/farm/fat/fear/few/file/fill/film/flag/follow/fool/forest/fry/full/garage/gas/glad/glue/god/grape/guess/guest/guide/halloween/hang/helicopter/hers/hide/high/history/hold/hole/homework/host/human/hunger/ice/improve/internet/job/jog/kilometer/kingdom/kiss/knock/leader/leave/left/let/level/lid/little/local/machine/mail/mango/mark/married/memory/menu/message/metro/moment/mouse/movement/movie/net/note/ocean/office/other/ourselves/over/pair/panda/papaya/peace/people/person/pick/possible/powder/power/pray/principal/print/printer/proud/public/pull/pumpkin/puppy/queen/rain/remind/respect/right/road/robot/room/rope/safety/sail/salad/sale/scenery/sea/search/shake/shark/shoe/shout/show/skillful/skin/slice/slim/snow/somebody/song/sore/space/speaker/station/stay/steal/stomach/store/stove/straw/strawberry/string/style/such/super/support/surf/sweep/swimsuit/tank/theater/thirsty/though/throat/throw/tradition/traditional/travel/truck/tunnel/umbrella/underwear/use/vacation/video/village/vocabulary/voice/war/waste/watermelon/weekday/whole/wind/winner/worker/would/yourself".split('/');   // 會考加強扣掉南一教過的字
  const LM_CAPN = {"七上 第 1 課":["american"],"七上 第 2 課":["apartment"],"七上 第 3 課":["autumn"],"七上 第 4 課":["couch"],"七上 第 5 課":["earthquake"],"七上 第 6 課":["first"],"七下 第 1 課":["flour"],"七下 第 2 課":["guy"],"七下 第 3 課":["hard-working"],"七下 第 4 課":["help"],"七下 第 5 課":["interested"],"七下 第 6 課":["into"],"八上 第 1 課":["lend"],"八上 第 2 課":["modern"],"八上 第 3 課":["noodle"],"八上 第 4 課":["noon"],"八上 第 5 課":["planet"],"八上 第 6 課":["ready"],"八下 第 1 課":["really"],"八下 第 2 課":["set"],"八下 第 3 課":["simple"],"八下 第 4 課":["soldier"],"八下 第 5 課":["successful"],"八下 第 6 課":["too"],"九上 第 1 課":["typhoon"],"九上 第 2 課":["whether"],"九上 第 3 課":["with"],"九上 第 4 課":["yard"]};   // 康軒、翰林都教、南一沒教的會考字
  const LM_NX = {"七上 第 1 課":"jhk|k7a-01","七上 第 2 課":"jhk|k7a-03","七上 第 3 課":"jhk|k7a-03","七上 第 4 課":"jhk|k7a-06","七上 第 5 課":"jhk|k7a-05","七上 第 6 課":"jhk|k7a-04","七下 第 1 課":"jhk|k7b-01","七下 第 2 課":"jhh|h7b-05","七下 第 3 課":"jhh|h7a-05","七下 第 4 課":"jhh|h7b-03","七下 第 5 課":"jhh|h7b-02","七下 第 6 課":"jhk|k7a-03","八上 第 1 課":"jhk|k7b-05","八上 第 2 課":"jhh|h7b-06","八上 第 3 課":"jhk|k8a-03","八上 第 4 課":"jhh|h8a-04","八上 第 5 課":"jhh|h8a-04","八上 第 6 課":"jhh|h8a-06","八下 第 1 課":"jhk|k8b-01","八下 第 2 課":"jhk|k8b-02","八下 第 3 課":"jhk|k8b-04","八下 第 4 課":"jhh|h8b-03","八下 第 5 課":"jhh|h8b-05","八下 第 6 課":"jhk|k8b-05","九上 第 1 課":"jhh|h9a-01","九上 第 2 課":"jhk|k9a-03","九上 第 3 課":"jhk|k8a-02","九上 第 4 課":"jhk|k9a-04","九上 第 5 課":"jhk|k8a-06","九上 第 6 課":"jhh|h9a-04","九下 第 1 課":"jhh|h9b-02","九下 第 2 課":"jhk|k9b-02","九下 第 3 課":"jhk|k9a-01","九下 第 4 課":"jhk|k9a-04"};   // 南一沒有自己的段考題庫：本課測驗借單字、文法最接近的那一課
  /* HSMAP_20261225 高中地圖和國中同一條路線（使用者 12-24「國中高中 第一點是跟讀 文法完之後是閱讀測驗 都是同篇」）
     LM_JTH['字庫|課']＝"短文編號#第幾天:字~字;…"：每課三天，字照短文出現的順序，短文沒有的字補在後面，一個都不少。 */
  const LM_JTH = {"hsg|高一上 第 1 課":"ltshort_b1_l01#1:presentation~perfect~recall~yell~reply~accidentally~ruin;1:failure~skip~memorable~depressed~upset~fortunately~pajamas;2:embarrassed~traditional~reflect~realize~quizlet~remind~alien~seoul;2:kimchi~crash-and-burn~k-pop~the rest of~the rest (of)~let...down~let down;3:take...seriously~take seriously~in person~filter~dress up~put...first~put first~make sure~Kahoot!~South Korea","hsg|高一上 第 2 課":"ltshort_b1_l02#1:message~throughout~communicate~relationship~connect~introduce~satisfying~inspire~romantic~ignore;2:attention~app~update~respond~line~instagram~focus;2:refresh~terribly~personally~in fact~disappointed~deny;3:hang out~turn to~take…personally~take personally~go through~in case~in addition~facebook","hsg|高一上 第 3 課":"ltshort_b1_l03#1:therefore~avoid~nap~wonder~amazing~float~surface~average~breathe;2:creature~expert~variety~paw~flight~africa~hibernate~awake;2:journey~distance~curl~hold on to~mammal~predator~impressive~survive;3:sea otter~migratory bird~Alpine swift~for example~up to~according to~be on the lookout for~look out for","hsg|高一上 第 4 課":"ltshort_b1_l04#1:infected~disease~locate~accomplish~item~keen~sensitive~detect~ability~reward;2:diabetes~predict~onset~create~chemical~odor~alert~above-mentioned~expose;2:specific~behave~official~behavior~perform~manage~complete~assign~sniff;3:due to~brown root rot disease~all of a sudden~come across~turn out~turn out (to be)~blood sugar~sniffer dog~carry out","hsg|高一上 第 5 課":"ltshort_b1_l05#1:crowded~surround~obviously~envy~drift~plastic~product;1:convenience~eagerly~tunnel~decompose~pinch~nutritious;2:swallow~howl~poisonous~substance~littering~consume~chamber;2:misuse~harm~environment~current~tongs~recycling~properly;3:recycling plant~pack...up~pack up~come along~for a while~on one’s own~on one's own~end up","hsg|高一上 第 6 課":"ltshort_b1_l06#1:statue~landmark~tourist~globe~attraction~monument~freedom~ancient~slavery;1:unfair~treatment~independence~sculptor~represent~symbolize~firmly~celebration~remove;2:chain~copper~reddish-brown~oxidize~layer~tablet~crown~spike;2:torch~as always~goddess~robe~the Statue of Liberty~pay a visit to~New York City;3:Frédéric Auguste Bartholdi~libertas~roman~Great Britain~over time~Liberty Island~Bedloe’s Island~close to~heavenly~even though~divine","hsg|高一上 第 7 課":"ltshort_b1_l07#1:concert~barely~instrument~triumph~encouragement~apply~receive;1:somehow~invaluable~slum~glaring~unload~tons of~screech;2:paraguay~orchestra~overseas~scream~dizzy~pursue~potential~faith~determination~harmoniously~dazzle;3:look for~make a living~come out of~as soon as~be/get carried away~get carried away~look forward to~Cateura landfill","hsg|高一上 第 8 課":"ltshort_b1_l08#1:purchase~strategy~visible~similarly~urge~profitable~familiar;1:aim~invitingly~seating~beverage~goody~within (...) reach~within reach;2:offer~eye-catching~display~impulse~trap~clever~be likely to...~be likely to~eventually~advantage~customer~aware;3:set up~eye level~cash register~take advantage of~line up~start off","hsg|高一上 第 9 課":"ltshort_b1_l09#1:horror~mess~opinion~innocence~violence~contrast~express;1:detailed~square~visual~sketch~spray-paint~outline;2:banksy~permission~graffiti~tagging~destructive~scribble~associate~criminal~community~pollution~effort;3:get rid of~when it comes to...~when it comes to~come in~nothing but~stand for~Los Angeles","hsg|高一上 Review 1":"ltshort_b1_r01#1:grab~disappear~afterward~valuable~astonish~greeting~custom~culture;2:daily~schedule~include~except for~difference~embrace~sacred~forever;3:for a start~get off (work)~be known as~all the way~hand...over (...)~on the other hand~come to realize","hsg|高一上 Review 2":"ltshort_b1_r02#1:pedestrian~intersection~booth~signal~positive~actually~routine~improve;2:spark~ordinary~twist~escalator~goal~motivate~experiment~conduct;3:thanks to~for the better~put up~promote~activity~take action~rather than","hsg|高一上 Review 3":"ltshort_b1_r03#1:capture~documentary~director~photographer~proof~industry~damage~conservation~effect;2:scenery~masterpiece~impact~disaster~prevent~tragedy~bury~record~shed;3:no longer~damage to...~tear at one’s heart~pay off~grateful~give up~on the contrary~start out","hsg|高一下 第 1 課":"ltshort_b2_l01#1:pain~immediately~collapse~medical~staff~dedication~success;1:champion~medal~injury~limb~stadium~spectator;2:admiration~courage~have one’s heart set on~have one's heart set on~bang~take off~speed (...) up~speed up~strength;2:pride~hamstring~unbearable~struggle~stand~emotional~respect~support;3:security guard~rise to one’s feet~rise to one's feet~the Olympics~Derek Redmond~carry...through~carry through","hsg|高一下 第 2 課":"ltshort_b2_l02#1:announcement~passenger~normally~ingredient~accurately~blame~research~indicate~pressure;1:conditions~affect~function~distinguish~flavor~solution~warn~distract;2:comparison~recipe~altitude~humidity~provide~pleasant~cabin~remain~airplane mode;3:stuffy~nasal spray~British Airways~be used to~organ~bland~believe it or not~savory;3:mushroom~come up with~spinach~in comparison with~needless to say~cuisine~regardless of","hsg|高一下 第 3 課":"ltshort_b2_l03#1:restore~grace~desperately~hardly~rage~explain~scientific~frustration~concentration;1:stubborn~faint~shiver~trace~sincerity~confess~reluctantly~describe~fade;2:laboratory~seclude~depart~bride~nightmare~regret~birthmark;2:imperfection~journal~formula~potion~mixture~fly into a rage;3:put aside~for one thing~subject…to~tend to~slip away~be filled with~be/become filled with~from then on~miraculously~all the more~come around","hsg|高一下 第 4 課":"ltshort_b2_l04#1:principal~threaten~region~forbid~female~education~equal~annoy~control~continue;2:surgery~drip~sign~recover~honor~persuade~pakistan~taliban~adopt~policy~blow up~advocate;3:britain~take notice (of...)~take notice~establish~empower~ensure~weapon~Malala Yousafzai;3:the BBC~the UN~the Nobel Peace Prize~Malala Fund~speak out~take away~call for","hsg|高一下 第 5 課":"ltshort_b2_l05#1:parade~deliver~request~dare~passion~consistently~entertain~hardship~poverty;1:imaginative~weave~convey~career~extreme~disadvantage~overcome~achieve~rescue;2:obstacle~challenge~mulan~animation~zootopia~fulfill~animated;2:pinocchio~attitude~Walt Disney~meet with~Disney Brothers Cartoon Studio~bunny;3:never-say-die~spring into action~Mickey Mouse~in turn~theme park~ever since~opening credits;3:gender-related~for instance~in other words~in addition to~consistent~wits","hsg|高一下 第 6 課":"ltshort_b2_l06#1:overhear~stare~purposely~cruel~awful~incident~tease;1:rude~scary~whisper~flashlight~hallway~abruptly;2:costume~fit in~hall~approach~contagious~dude~pretend~bully;2:knuckle-punch~gradually~defend~absolutely~apologize~genuinely~taboo~ceremony;3:apart from~sick to one’s stomach~sick to one's stomach~around the corner~Bleeding Scream~make peace~make fun of~at least~...not...anymore","hsg|高一下 第 7 課":"ltshort_b2_l07#1:audience~celebrity~launch~foundation~conference~organizer~numerous~field~technology;1:series~broad~range~collection~worth~philosophy~seek~fascination~increasingly;2:slogan~fiction~chef~insight~discuss~method~platform~upload~aliens~James Cameron;3:TED Talks~for free~broaden one's horizon~broaden one’s horizons~Jamie Oliver~as well as~Bill Gates~co-founder~microsoft;3:ebola~at present~increase~avatar~social networking site~blockbuster~give...a try~give a try","hsg|高一下 第 8 課":"ltshort_b2_l08#1:occupy~exchange~expect~vehicle~temporary~shelter~fierce~assistant~curious~tent~event;2:ban-doh~neighborhood~cooperate~banquet~arrange~aspect~authentic~utensil;2:container~relax~platter~elder~stroll~originate~spirit;3:hand out~leftovers~folks~take place~come about~help (...) out~help out~take part in","hsg|高一下 第 9 課":"ltshort_b2_l09#1:gossip~brand~chase~derive~feature~image~release~general;1:reveal~paparazzi~constantly~italian~plural~paparazzo~eponym;2:photoshop~software~edit~digitally~usage~widespread~verb~existing~combine~modify~standard~alternative;3:think up~La Dolce Vita~in the beginning~play a/an...role (in)~too...to...~too to~take on~later on~Adobe Inc.","hsg|高一下 Review 1":"ltshort_b2_r01#1:typically~engagement~delightful~spread~host~quality~disagree~affair;2:exquisite~agriculture~starving~fundamental~characteristic~luxurious~energy;3:make it to~hear of~invite sb over~restricted~ask for~as…as possible~refer to","hsg|高一下 Review 2":"ltshort_b2_r02#1:column~system~propose~gain~professor~technique~require~summary;2:abbreviation~information~reserve~blank~guide~recite~involve;3:review~process~make use of~break...up~frequent~on a/an...basis~fill in","hsg|高一下 Review 3":"ltshort_b2_r03#1:powdered~liquid~tend~regularly~gravity~vision~astronaut~gather;2:decrease~circulation~physical~sweat~limit~maintain~otherwise~bump;3:out of this world~iss~work out~work up a sweat~furthermore~have a lie-down~sacrifice","hsg|高二上 第 1 課":"ltshort_b3_l01#1:contact~tremendously~corporation~employ~laughter~germ~frighten;1:illness~terminal~suffer~confine~prompt~cheer...up~cheer up;2:santa~wig~hesitate~sparkle~pass on...to...~pass on to~hug~warmth~stretch;2:pale~frail~drowsy~refuse~confide~reasoning~empathy~heartfelt;3:pass away~be about to~make a difference~after all~Ronald McDonald~turn...down~turn down","hsg|高二上 第 2 課":"ltshort_b3_l02#1:architect~structure~innovative~material~collaborate~capable~mention;1:promise~construct~marshmallow~kindergartener~outperform~ceo;2:slightly~stability~graduate~explore~route~adjust~rely~feedback~rank~element~unique;3:roll up one’s sleeves~roll up one's sleeves~get down to...~get down to~in charge~trial and error~figure out~Tom Wujec","hsg|高二上 第 3 課":"ltshort_b3_l03#1:upright~fur~generous~distribution~conflict~universe~prometheus~humankind;1:enable~slaughter~benefit~titan~offering~zeus~underneath;2:olympian~furious~punish~epimetheus~beast~freeze~miserable;2:hollow~stalk~civilization~theft~banish~torture~victim;3:feed on~liver~run out (of...)~gnaw~as a result~fall victim to~fennel~make up for~set the stage for~mecone~run out of","hsg|高二上 第 4 課":"ltshort_b3_l04#1:dawn~joyous~reunion~anticipate~arrival~mock~grave~sorrow~participate~accompany;1:mourn~occasion~reception~feast~essential~preference~concept~decorate~transform~resemble;2:annual~recognize~mexican~deceased~afterlife~await~inevitable~cycle;2:escape~graveyard~merry~venue~altar~marigold~skeleton;3:scare...to death~scare to death~skull~aztec~in honor of~die out~cemetery~in advance (of...)~in advance~make one’s hair stand on end~make one's hair stand on end","hsg|高二上 第 5 課":"ltshort_b3_l05#1:capital~landscape~breathtaking~blossom~rustle~previously~splendor~leisurely~historic;1:distinctive~boast~literature~elegant~delicate~stunning~magnificent~entrance~appearance;2:deliberate~crystal-clear~destination~kyoto~kimono~cherry~maple~shrine~turn...into...~turn into~geisha~kyomai;3:lipstick~hairpin~stand out~Kinkaku-ji, Golden Pavilion Temple~shimmering~bronze~phoenix~feast one’s eyes on~feast one's eyes on~must-see~fall in love with~face to face","hsg|高二上 第 6 課":"ltshort_b3_l06#1:intimately~for sb's sake~for sth’s sake~outsider~pity~adapt~cliff~crop~peculiar~smoothness~path~skillfully;1:navigate~tumble~slope~bruised~superior~cling~awe~twinkle~confront~dilemma~opposition;2:gaze~mountaineer~ecuador~envision~flee~nevertheless~alongside;2:unevenly~dazed~for sb.’s sake/for the sake of sb.~lose one’s footing~cling to~worst of all;3:in return (for)~in return~set off~come upon~orb~lay eyes on~daydream~delusion~well-defined~behold~care for~sightless","hsg|高二上 第 7 課":"ltshort_b3_l07#1:exhibit~psychology~theory~conscious~gesture~interpret~demonstrate~stiff~scratch;1:moreover~observe~initially~outward~telltale~falsehood~automatically~subconsciously;2:significant~adore~affection~fellow~meaningful~glance~interact~reverse~circumstance~track~telling;3:Albert Mehrabian~in the case of...~in the case of~account for~under the circumstances~follow suit~as well~best of all~aside from","hsg|高二上 第 8 課":"ltshort_b3_l08#1:herd~operator~brutal~highlight~illegally~lure~economy~demand~abuse;2:trapper~calf~bullhook~flesh~vulnerable~tame~obedient~complex~adequate;2:strike~commit~intelligent~exhaustion~spine~permanent~roam~mercilessly;3:go about~illegal~what’s more~what's more~take pleasure in~worse still~deal with~lead to","hsg|高二上 第 9 課":"ltshort_b3_l09#1:throng~pavement~blessing~exaggeration~pilgrimage~unify~undoubtedly~enthusiastically~cast;1:devotion~kneel~exact~pierce~hospitality~explosive~authorities~emerge;2:religious~mazu~accommodations~facilities~designate~heritage~ritual~humanity;3:lunar calendar~firecracker~horn~sedan chair~Zhenlan Temple~all manner of~send…off~send off;3:festivity~mania~set out~in the meantime~be looking to...~be looking to~firework~wane","hsg|高二上 Review 1":"ltshort_b3_r01#1:artificial~equip~electronic~ridiculous~temperature~relatively~flex;2:texture~habitat~reduce~erect~balance~precious~protect;3:coral reef~give...a hand~individual~cost an arm and a leg~build on~assemble~map out","hsg|高二上 Review 2":"ltshort_b3_r02#1:phenomenon~mystery~harsh~evidence~contribute~resource~shrink~factor;2:pesticide~pollinate~dairy~thrive~reproduce~supply~deserve~credit;3:colony collapse disorder~in no time~in the long run~result from~on top of~nowhere to be found~leave...behind","hsg|高二上 Review 3":"ltshort_b3_r03#1:decade~stylish~fashion~access~dominate~devastating~trend~affordable;2:manufacture~dye~toxic~minimal~discard~regulation~exploit~responsible;3:situation~wage~sustainably~do one’s part~at the drop of a hat~have one’s roots in~so as to~make one’s way to","hsg|高二下 第 1 課":"ltshort_b4_l01#1:claim~insist~debate~penalty~imprisonment~property~prison~companion~devour~mental;2:rumor~volume~tobacco~ruble~sentence~outrageous~self-discipline~enrichment;2:disgust~worldly~worship~wealthy~intention~acquire~vain~murder;3:guilt~profound~surrender~abandon~wear on~back and forth~cross one’s mind;3:by no means~mortal~the fruit(s) of…~on the brink of ruin~make clear~around the clock","hsg|高二下 第 2 課":"ltshort_b4_l02#1:arched~muddy~sufficient~nutrition~session~issue~hygiene~appropriate~practical;1:productivity~project~promising~income~install~solar~panel~resistant~flood;2:severe~barrier~indeed~financial~geographical~risk~opportunity~bangladesh~monsoon~beam;3:at a time~at risk (of)~at risk of~dock~Mohammed Rezwan~weatherproof~multimedia;3:year-round~rise above~make waves~nigeria~the Philippines~base...on...~base on","hsg|高二下 第 3 課":"ltshort_b4_l03#1:transport~urban~spare~identity~endanger~progress~campaign~development~replace;1:situated~relieve~conclude~glimpse~drown~preservation~abundance~treasure~priceless;2:resident~enormous~submerge~crucial~urgent~mission~fond~egypt;2:unesco~in need of~the Aswan High Dam~the Nile~Abu Simbel~strike a balance~in the end;3:as a whole~on track~identify~clear out~congestion~demolish~make way for~make way (for)~replacement~all in all~depend on","hsg|高二下 第 4 課":"ltshort_b4_l04#1:multiple~indigenous~tribe~span~private~appeal~elaborate~species~harvest;1:harmony~plentiful~prosperous~guideline~sample~spoil~adventurous~shallow~guarantee;2:lanyu~inhabitant~alibangbang~wisdom~disturb~consequence~dive;2:endless~net~scaly~scores~snorkel~long-held;3:uninvited~a fish out of water~in the same boat~the Pacific~the Tao~Mid-Autumn Festival~to come;3:under one’s wing~under one's wing~come with~onward~spread one’s wings~spread one's wings~be engraved in one’s heart","hsg|高二下 第 5 課":"ltshort_b4_l05#1:sigh~seal~isolated~starvation~sack~burst~agent~seize~recruit~colleague;1:suitcase~ambulance~convince~smuggle~obtain~courageous~execution~compassionate~sneak~arrest;2:fake~document~polish~mattress~bravery~admit~warsaw~gestapo~selfless~orphanage~stretcher;3:Irena Sendler~the Holocaust~nazi~jew~ghetto~heart-wrenching~convent~take in...;3:take in~keep a record~to this day~from top to bottom~breathe a sigh of relief~drown out...~drown out~slip","hsg|高二下 第 6 課":"ltshort_b4_l06#1:enterprise~rate~transaction~network~roughly~suburb~merely;1:commute~efficiency~accuracy~classic~scheme~retrace;2:swiftly~illiterate~code~mumbai~india~dabbawala~cramped~rightful;2:flawless~sort~load~massive~excellence~handle~tactic~particular;3:relay race~on time~in large part~courier~fedex~Harvard Business School~Nutan Mumbai Tiffin Box Suppliers Association~without a doubt~bring back","hsg|高二下 第 7 課":"ltshort_b4_l07#1:democratic~council~domestic~chore~additionally~nursery~discrimination~population~gender;1:gap~majority~anniversary~protest~injustice~paralyze~ban~chaos;2:bold~tough~strict~salary~marvelous~certificate~eliminate;2:revolutionary~nordic~iceland~(take...) day off~look after~take to the streets~come to a standstill;3:take care of~wonderland~take (...) steps~take steps~World Economic Forum~index~in this regard~role model~act~take day off","hsg|高二下 第 8 課":"ltshort_b4_l08#1:flock~invasion~expansion~extent~dramatically~decline~complaint;1:overflow~narrow~concentrate~measure~landlord~tenant~rent;2:overtourism~strive~barcelona~overrun~thoughtless~urinate~airbnb;2:thorough~in question~license~negative~option~partial;3:throw up~double-edged sword~be fed up (with)~be fed up~to such an extent that...~to such an extent that~Sagrada Família~take down","hsg|高二下 第 9 課":"ltshort_b4_l09#1:jury~appoint~sheriff~accuse~assault~sin~despise~sensible~version;1:sway~widowed~despair~alcohol~meanwhile~instinctively~comfort~criticism~moral;2:empathetic~drunkard~verdict~definitely~maycomb~alabama~victory~To Kill a Mockingbird~sing one’s heart out~come on to~courthouse~testimony;3:stand up for~have high hopes~courtroom~hold one’s head up~hold one's head up~scare…off~scare off~glimmer~come over~encourage~nigger","hsg|高二下 Review 1":"ltshort_b4_r01#1:perfume~fertile~vegetation~tan~cradle~primary~scent~ideal;2:reputation~status~specialized~soak~precise~talented~remarkable~professional;3:household name~spring up~glorious~come to mind~more or less~be blessed with~guardian~by chance","hsg|高二下 Review 2":"ltshort_b4_r02#1:virtual~personality~manipulation~participant~amuse~survey~account~leak;2:monitor~presidential~election~advertiser~browse~violate~analysis~sign in;3:log in~watch out~fall into the wrong hands~tracker blocker~to one’s heart’s content~ultimately","hsg|高二下 Review 3":"ltshort_b4_r03#1:competitor~outlet~stress~nationality~legend~atmosphere~witness~solidarity~excess;2:endurance~confidence~addicted~digest~carbohydrate~protein~greasy~hydrated;3:work one’s way up~heat up~keep in shape~sign up~get cold feet~push…to the limit~go the extra mile~before long","hsg|高三上 第 1 課":"ltshort_b5_l01#1:renowned~publish~outstanding~contemporary~plain~penetrating~complicated;1:comment~compose~indecision~depict~solitary~encounter~diverge;2:undergrowth~tread~metaphor~declaration~unconventional~stanza~prediction~justify;2:compelling~essence~uncertainty~beloved~simplicity~exemplify~acceptance;3:Robert Frost~stem from~Edward Thomas~strike a chord (with sb.)~irreversible~timeless~walk of life~get at~lay out","hsg|高三上 第 2 課":"ltshort_b5_l02#1:mainstream~panic~political~candidate~flawed~prior~shatter~attempt~deceive;1:journalism~define~extensive~illustrate~subsequent~truthful~evaluate~necessity~misleading;2:sloppy~objective~mindset~cite~verify~notable~biography~credibility~validity~prior to~provocative~autism;3:MMR vaccine~small-scale~fall for~due diligence~inclusion~trustworthiness~last but not least;3:hypermarket~stock up~mistake...for...~mistake for~coverage~imminent~hike","hsg|高三上 第 3 課":"ltshort_b5_l03#1:crew~sailor~exceptional~possess~stark~valley~stream~core~lively;1:cattle~densely~opposite~settle~soar~differ~considerably~majestic~strategic;2:lush~mighty~gorgeous~agricultural~exceed~mountainous~bustling~formosa;2:argentina~portuguese~asian~namesake~South America~equator~antipodal~penetrate;3:be worlds apart~by contrast~grassland~marshland~dense~investigate~from far and wide~make for~make up~take a look at","hsg|高三上 第 4 課":"ltshort_b5_l04#1:toll~primitive~infrastructure~quantity~tissue~livestock~torment~unethical~genetically~vitamin;1:mineral~fiber~concern~substantial~induce~latter~recent~estimate~switch~provoke;2:somewhat~start-up~scale~alter~comprehensive~suit~slaughterhouse~patty~allergic~reaction~take a...toll~take a ... toll;3:connective tissue~have...at heart~have ... at heart~forward-thinking~stem cell~Petri dish~better still~greenhouse gas~FAO (Food and Agriculture Organization of the United Nations);3:in theory~composition~far-reaching~jump to conclusions~at a price~rest assured~genetically modified~keep an eye on~keep a(n) (...) eye on...","hsg|高三上 第 5 課":"ltshort_b5_l05#1:melt~vast~tranquil~beneath~literally~solid~polar~commerce~elevation~tide;1:overall~contend~likelihood~accelerate~surge~shift~prominent~fuel~excessive~sustain;2:sweep~generation~confirm~incidence~curb~outlook~acknowledge~joint~venice~extraordinary~canal~set apart from;3:lagoon~acqua alta~Adriatic Plate~Apennine Mountains~result in~subsidence~owing to~fossil fuel~carbon dioxide;3:grim~far from~set…apart (from…)~mose~as a matter of fact~contend with~in consequence~cease","hsg|高三上 第 6 課":"ltshort_b5_l06#1:wither~segregation~racism~shameful~captivity~fatigue~midst~oppression~rob~dignity~vicious;1:civil~march~memorial~mobility~cripple~grant~flame~exile~decisive~negro;2:sear~swelter~oasis~symphony~languish~lodging~manacle~jangle~warrior;2:interposition~conscience~exalt~governor~lord~decree~rhetorical~crooked;2:eloquence~momentous~nullification~righteousness~wallow~creed~hew~beacon;3:almighty~join hands (with)~join hands~have yet to~as long as~condone~live out~discord~hamlet~be heavy with;3:go down in history~Martin Luther King, Jr.~Lincoln Memorial~Washington, DC~Emancipation Proclamation~mississippi~georgia~gentile~protestant~catholic","hst|高一上 第 1 課":"ddshort_b1_l01#1:nervous~thus~hint~message~offer~feeling~conversation~refuse~confuse;2:app~online~perfect~couple~single~crush~mention~reply;2:express~fantastic~acceptable~positive~attitude~invitation~accept;3:get along (with sb)~to one’s surprise~break up~of course~Net pal~turn down~relationship~carry on","hst|高一上 第 2 課":"ddshort_b1_l02#1:travel~valuable~result~beg~pity~value~continue~realize~occur~cause;2:similar~taiwanese~india~kenya~ordinary~backpack~beverage;2:clean-up~in addition~donate~receive~give…away~similarity~come across;3:make a difference~as a result~come on~pick up~make it~count sb in~come along","hst|高一上 第 3 課":"ddshort_b1_l03#1:therefore~tourist~government~region~promote~hometown~govern~creation~create;1:attract~creative~attractive~worldwide~behavior~character~event~tour~behave;2:mascot~japan~kumamoto~cheek~japanese~follower~tourism;2:increase~prayer~set~sticker~chubby~curly~describe;3:charming~silly~for example~and so on~tell A from B~pick out~by the way~pose~definitely~turn out","hst|高一上 第 4 課":"ddshort_b1_l04#1:direction~immediate~available~nowadays~charge~function~beat;1:direct~immediately~shocked~accident~monster~danger;2:surroundings~unknowingly~shock~hot~battery~prefer~sci-fi;2:puzzle~handy~strategy~likely~greedily~struggle~surround;3:such as~bubble~turn (…) into~You bet!~would rather~mobile gaming~instead of~all the time","hst|高一上 第 5 課":"ddshort_b1_l05#1:missing~miss~search~illegal~drug~legal~serve;1:sense~human~relation~guide~form~energy~at first;2:furry~buddy~herding dog~detection dog~train~physical~examination;2:parrot~certainly~focus~adopt~recommend~characteristic~certain;3:thanks to~look after~look for~fill out~rather than~go for~in fact~get into~show...around","hst|高一上 第 6 課":"ddshort_b1_l06#1:familiar~artist~achieve~achievement~post~article~social~attention~view;1:instant~technology~awesome~selfie~well-known~blogger~website~viral;2:virus~spread~whole~praise~talent~latest~trend;2:fame~advantage~disadvantage~discuss~discussion~cover;3:as soon as~big name~live streamer~social networking site~no longer~take advantage of~end up~make one’s day~appreciate~come out","hst|高一上 第 7 課":"ddshort_b1_l07#1:while~material~educational~hug;2:trampoline~activity~opinion~bounce;3:skill~add~meaningful~what’s more","hst|高一下 第 1 課":"ddshort_b2_l01#1:attraction~local~fair~unfairly~plain~counter~pleased~mood~observe~euro~amaze;2:amazed~seem~secret~observation~earn~reveal~customer~bacon~café;3:nationality~sweetness~stand out~burst out~right away~pay off~have nothing to do with","hst|高一下 第 2 課":"ddshort_b2_l02#1:iron~custom~rural~outdoors~ingredient~chop~plastic~decorate~outdoor~stage~perform;1:deliver~grab~discover~discovery~meaning~performance~delivery~guest~encourage~decoration;2:stool~tent~firecracker~impression~platter~banquet~generous~impress~comment~all of a sudden;3:hospitality~traditional~blessing~leftovers~a number of~buffet~stewed~taro~mullet roe;3:juicy~in total~durian~on a diet~dessert~sticky rice pudding~have a sweet tooth~set off","hst|高一下 第 3 課":"ddshort_b2_l03#1:wild~appearance~reality~involve~effective~effect~scary~inform~involved~information~mirror~appear;2:edit~filter~adjust~image~frame~extra~feature~develop~curiosity;2:augmented~digital~object~curious~headset~virtual~explore~scene~development;3:try on~give...a try~outer space~for instance~as for~on the other hand~crop~blur~text","hst|高一下 第 4 課":"ddshort_b2_l04#1:consider~situation~including~tend~daily~include~crowd;1:suddenly~consideration~gesture~rapidly~rapid~pressure~besides;2:mall~stall~cutlet~percent~discount~unfortunately~herd~bully;2:isolate~drama~vendor~fortunate~fit~peer~harmful~harm;3:refund~exchange~sell out~be known as~(all) on one’s own~wrap~stick to~dressing room~poker face~in contrast","hst|高一下 第 5 課":"ddshort_b2_l05#1:costume~ability~anger~weakness~normal~depressed~personal;1:depress~crime~murder~superhero~hero~childhood;2:mess~female~pilot~widow~high-tech~extraordinary~destroy~weapon;2:protection~emotional~negative~emotion~protect~respect~encouragement;3:control~relax~believe it or not~deal with~make A into B~get...down~chin~get over~give up","hst|高一下 第 6 課":"ddshort_b2_l06#1:explode~explosion~bargain~instead~improve~quality~company~injury;1:injure~career~pottery~potter~ceramics~mug~demand;2:insistence~press~clay~handle~gentle~flock~supply;2:kilometer~product~process~improvement~glaze~productive~succeed;3:fire~harden~finished~design~pass by~rain or shine~scare...away~take...seriously~figure out","hst|高一下 第 7 課":"ddshort_b2_l07#1:arrange~economy~invention~laundry~preference~laptop;2:industry~tomb~sweep~ancestor~click~possibility;3:action figure~in person~when it comes to~task~turn on~on time","hst|高二上 第 1 課":"ddshort_b3_l01#1:apparent~avoid~expert~apologize~expression~apology~plenty;1:ancient~apparently~peacefully~popsicle~dodgeball~jaw~rude;2:resident~deny~influence~society~peace~anyway~significant~phenomenon;2:usage~nonstop~formal~confucius~significance~forgive~owe~trust;3:in a hurry~bump into~build up~necessary~fault~point out~mean it~all right~more or less","hst|高二上 第 2 課":"ddshort_b3_l02#1:distribute~grocery~odd~carrot~celebrity~tough~education~advice~solve~issue;1:weird~invest~solution~prevent~hunger~educate~investment~advise~assist~support;2:twin~assistant~cucumber~treasure~checkout~eventually~eventual~crayon~novel~suggest~make use of;3:imperfect~not...at all~edible~after all~set meal~concert~in need~part-time~partner~throw away~cancel","hst|高二上 第 3 課":"ddshort_b3_l03#1:will~organization~research~goal~failure~organize~gather~amuse;1:amusing~insist~display~sweden~frozen~toothpaste~flavor;2:mix~diarrhea~particularly~bug~chip~contest~freeze~hit;2:period~particular~embrace~represent~willing~link~path;3:behind the times~go out of business~light bulb~Rubik’s Cube~have...in common~code~due to~in the first place~go over~get/be tired of","hst|高二上 第 4 課":"ddshort_b3_l04#1:creature~breathe~breath~painful~float~pollute~environment~pollution~incident~pain;1:annoying~annoy~reduce~swallow~survival~urge~survive~reduction~urgent~disaster;2:meanwhile~currently~wonder~angel~ban~crisis~stick;2:poke~effort~hooray~nostril~throw up~tableware~by accident;3:inconvenient~password~stadium~marathon~break down~damage~coral reef;3:from now on~had better~cut down on~fashion~suit~miss out on~persuade","hst|高二上 第 5 課":"ddshort_b3_l05#1:misunderstanding~policy~complicate~term~understanding~risky~variety~balanced~contain;1:amount~digest~various~film~plot~complicated~creator~doubt~balance;2:frequent~risk~newcomer~overview~shorten~simplify~belief~savior;2:frequency~cross one’s mind~survey~bitter~spicy~temperature~umami;3:source~suppose~count on~check up on~catch up on~further~tell...apart~without (a) doubt~keep in mind~rely on~believe in~faith","hst|高二上 第 6 課":"ddshort_b3_l06#1:unique~staff~schedule~interact~interaction~fee~souvenir~retire~retired~university~tunnel~last;2:aquarium~confirmation~marine~biology~behind-the-scenes~penguin~starfish~budget~tax~seal;2:whale~crab~pillow~adventure~memory~unforgettable~sea cucumber~generation~contact;3:hurry up~double~operation~fall asleep~watch over~reserve~agency~credit card~used to","hst|高二上 第 7 課":"ddshort_b3_l07#1:comfort~regret~pimple~dude;2:seek~dynasty~anxious~embarrassed;3:distant~hilarious~make friends with~stay away from","hst|高二下 第 1 課":"ddshort_b4_l01#1:record~routine~typical~rearrange~ideal~advance~electronic~broadcast~overseas;1:global~individual~sufficient~seize~equipment~professional~equip~intensive;2:e-sports~imagine~full-time~tournament~sacrifice~teamwork~imagination~hearthstone~arena~come round~complain~Arena of Valor;3:valor~Resident Evil~series~stand for~as a matter of fact~make a living~key to~friendship~require~have no choice but to~make it up to sb~at least","hst|高二下 第 2 課":"ddshort_b4_l02#1:remain~nevertheless~content~concept~pronounce~pronunciation~atmosphere~fascinate~remaining~rough~stuff~style;2:roughly~stubborn~sigh~passive~denmark~frustration~encounter~danish;2:lifestyle~devote~fascinating~devoted~frustrate~spill~respond;3:let go of sth~put…into practice~try out~do one’s best~trip~look forward to~in other words~be done for","hst|高二下 第 3 課":"ddshort_b4_l03#1:starving~starve~advertisement~scientist~replace~suspiciously~fake;1:advertise~approach~suspicious~claim~disease~gradual~consume;2:convince~substitute~emission~climate~rancher~veggie~bold~attempt;2:gradually~switch~favor~convinced~consumer~brand~production;3:squeeze~in one's view~debate~take steps~for the sake of sth~as well~greenhouse gas~in one's opinion~in favor of","hst|高二下 第 4 課":"ddshort_b4_l04#1:offense~criticism~upset~extremely~delete~punishment~identity~rumor~punish~target;1:embarrass~community~offend~satisfy~satisfied~criticize~tragic~tragedy~offensive~satisfaction;2:hairdresser~comedy~comedian~stocking~toad~account~netizen~cruel~private~troll;2:spite~cyberbullying~victim~seemingly~affect~harsh~demonstrate~engage~mean~air-conditioner;3:data~fill sth with sth~jar~horrible~turn to~nasty~remark~make fun of~mind;3:set an example~EQ (emotional quotient)~reservation~come at~keep away~back up~take...too far~give (sb) a hand","hst|高二下 第 5 課":"ddshort_b4_l05#1:stable~announce~elderly~announcement~appeal~likewise~signal~concerned~electricity;1:option~electric~bill~method~reward~appealing~especially~concern;2:benefit~burden~withdraw~opponent~enable~connect~connection~europe~go in for~check~tap~out of order;3:invoice~receipt~for short~transaction~theft~debit card~QR code~scan~fingerprint~so far~hacker~be used to","hst|高二下 第 6 課":"ddshort_b4_l06#1:remote~international~carve~carving~championship~head~pursue~diligence~diligent~relatively;1:outstanding~champion~volunteer~establish~fulfill~principal~relate~related~pursuit;2:arouse~passionate~enroll~vocational~michelin~france~european;2:french~passion~set up~agricultural~sow~above all;3:absolutely~madam~military service~day in, day out~in spite of~station chef~make up one’s mind;3:seasonal~township~cuisine~no wonder~goblet~aside from","hst|高二下 第 7 課":"ddshort_b4_l07#1:field~conflict~poster~patient~aids~youngster;2:title~description~turkey~eastern~western;3:ever since~wheelchair~reach out to...~check out~bulletin board~appointment","hst|高三上 第 1 課":"ddshort_b5_l01#1:construct~enormous~episode~launch~journey~coastline~spot~sculpture~destination;1:combine~combination~brilliant~crispy~adapt~deserve~detail~construction~collapse;2:reflect~reflection~challenge~recent~contribute~contribution~climax~subscribe~lord;3:shipbuilder~set sth on fire~plague~be meant to~play a role in~oyster~oyster omelet~recommendation;3:milkfish~belly~congee~sashimi~channel~set out~find out","hst|高三上 第 2 課":"ddshort_b5_l02#1:exhausted~awful~occupy~remove~property~removal~procedure~troublesome~threat~threaten;1:witness~circumstance~assistance~furthermore~recall~stress~mental~depend~occasion~exhaust;2:occasional~counselor~counsel~grief~heal~overcome~grieve~relief;2:relieve~trauma~pass away~detective~suicide~stain~fluid~bacterium;3:bacteria~wage~insurance~take pride in sb/sth~humanity~go through~talk sth over~beloved~cherish~from the (bottom of one's) heart~come to mind","hst|高三上 第 3 課":"ddshort_b5_l03#1:constant~miserable~tribe~native~yell~violation~scold~legend~legendary~harmony;1:violate~religion~religious~violent~complete~severely~weep~misery~violence;2:severe~barely~moreover~promptly~adequate~alcohol~prompt~haunt~bare~nightmare;3:preserve~turn...upside down~speaking of~canada~indigenous~nun~look down on~Great Spirit~erase;3:escape~frostbite~quite a few~survivor~canadian~acknowledge~privacy~come to one's aid","hst|高三上 第 4 課":"ddshort_b5_l04#1:dominate~admit~ambitious~ambition~ranking~register~rank~rate~envy;1:release~mission~organic~rotten~dominant~accomplish~accomplishment~overall~guarantee;2:intend~intention~mislead~misleading~exaggerated~exaggerate~expose;2:remind~rot~warn~beware~excessive~exposure~foodie;3:excess~little by little~lobster~cherry~cocktail~gap~detergent~play a trick on~wildlife~made-up~trap~make sure","hst|高三上 第 5 課":"ddshort_b5_l05#1:employ~transmit~employee~suspect~cooperate~investigate~infection~symptom~diagnosis;1:infectious~employer~diagnose~infect~persist~accusation~suspicion~investigation~accuse;2:caution~fatal~illness~isolation~authority~arrest~cooperation~awareness~suffering;2:cautious~ill~vital~fertile~suffer~measure~aware~essential~notify;3:typhoid fever~call sb in~specialty~raw~typhoid~germ~lead to~put on~respirator;3:bodily~nauseous~flu~all over~last but not least~recover~sanitation~cluster~put an end to sth","hst|高三上 第 6 課":"ddshort_b5_l06#1:convention~citizen~efficient~conventional~household~district~base~junk~dump;1:ton~import~empty~capacity~generate~billion~mountainous~efficiency~basis;2:sort~reliable~classification~classify~recyclable~accustomed~accustom;2:alternative~recycle~panel~proper~landfill~incinerator~as long as;3:quite the contrary~methane~carbon dioxide~for the time being~fill up~run out (of sth)~have a long way to go~resource~utilize~in general~decline~battle","hst|高三上 第 7 課":"ddshort_b5_l07#1:college~await~applicant~conscious~modest~flip-flop~awkward;2:convey~confidence~settle on~read on~reference~come up~seek out;3:show up~résumé~show sb the door~tank top~on hand~just in case~no doubt","hst|高三下 第 1 課":"ddshort_b6_l01#1:absorb~enthusiasm~consequently~clarify~memorable~clarification~dare~ambiguous~ambiguity~murmur;1:confess~ashamed~consequent~dismiss~consequence~favorable~despite~professor~enthusiastic;2:tremendous~reluctant~ignorant~utter~ignorance~estimate~motivate~contrast;2:underestimate~growl~greek~greece~era~literature~insight;3:prior to~be all ears~make sense of~out of the blue~from an early age~stand in line~queue~astonished~upbringing~opposite~bring about~profound","hst|高三下 第 2 課":"ddshort_b6_l02#1:slash~disciplined~tutor~multiple~instructor~discipline~instruct~flexible~perspective~intense;1:capable~split~specific~specify~diversity~innovation~potential~promotion~innovative~diverse;2:expand~strength~technique~temporarily~possess~transform~possession;2:temporary~qualify~millennial~freelance~photographer~deadline;3:multitasking~photography~illustration~engineering~put in~take...by storm~read over;3:controversial~weigh up~pros and cons~by a...margin~reverse~customize~not to mention","hst|高三下 第 3 課":"ddshort_b6_l03#1:senior~responsible~boredom~boom~decade~request~recruit~technician~project~license;1:annual~software~dramatic~desire~certificate~ensure~responsibility~optimistic~anxiety~optimism;2:clinic~consultation~consult~salary~clinical~mechanic~appliance;2:mechanical~device~admission~buzzword~expectancy~care for;3:sensor~locator~in reality~psychological~loneliness~tidy up~nursing;3:apart from~caregiver~hire~challenging~candidate~needless to say~look on the bright side","hst|高三下 第 4 課":"ddshort_b6_l04#1:dazzle~landmark~transport~numerous~transportation~vibrate~assemble;1:assembly~access~crucial~underneath~maze~outdated~insane;2:suburb~commute~suburban~logo~fabulous~route~authentic~notable;2:reputation~pandemic~asset~infrastructure~inevitable~evolve~evolution~cease;3:crossroads~it stands to reason~live up to~regardless of~metropolitan~cattle~boulevard~in comparison to~transfer","hst|高三下 第 5 課":"ddshort_b6_l05#1:belongings~emergency~contaminate~thankful~precaution~shelter;2:sturdy~indoors~quake~unpredictable~alert~kit~in time;3:first of all~bear in mind~hold on to~every so often~at once~safe and sound","hst|高三下 第 6 課":"ddshort_b6_l06#1:greeting~etiquette~chat~supervisor~communication;2:abbreviation~misinterpret~emoji~inappropriate~be about to~outcome;3:take one's mind off~turn off~look into~make certain~at times","hsj|高一上 第 1 課":"hlshort_b1_l01#1:advice~breathe~appreciate~argue~captain~argument~breath~appreciation~advise~relations~emphasize~emotion;2:related~influencer~mention~effect~emotional~effective~destruction;2:conflict~emphasis~responsibility~destroy~relationship~promise;3:upset~solution~vlog~stressful~stress~solve~worth~responsible","hsj|高一上 第 2 課":"hlshort_b1_l02#1:accept~acceptance~acceptable~create~stand~consideration~consider~creative~work~badly~creation~curiosity;2:curious~original~originally~poverty~disease~evil~punish~punishment~heal~release;3:wound~sting~unlock~suffer~suffering~warn~result~warning","hsj|高一上 第 3 課":"hlshort_b1_l03#1:airline~loaded~load~last~mass~contain~container~decay~abnormal~match;2:productive~scientific~normal~process~pressure~product~produce~processed~production~provide;3:shine~shiny~surface~sensitive~scientist~waste~state~solid~store~source","hsj|高一上 第 4 課":"hlshort_b1_l04#1:celebrity~fierce~creature~deserve~cruelty~beast~cruel~eagerness~gentle~eager;2:long~leap~illegal~legal~part~lick~longing~local~online;3:touching~reunion~wrap~touched~plain~suit~suitable~place~touch","hsj|高一上 第 5 課":"hlshort_b1_l05#1:device~cigarette~browse~alcoholic~alcohol~delay~disturb~brilliant~luxury~label~luxurious~impress;2:image~identify~facial~identification~impressive~efficient~intelligent~disturbing~prefer~intelligence~impression~efficiency;3:weird~vehicle~recognition~recognize~range~unexpected~preference~proper","hsj|高一上 第 6 課":"hlshort_b1_l06#1:block~account~comment~confident~confidence~bullying~depress~depressed;1:defend~defense~bully~permit~include~included~permission;2:optimism~post~harm~depression~horrible~negative~harmful;2:optimistic~horror~presence~including~horrify~further;3:response~prevention~typical~typically~prevent~present~respond~regain~target","hsj|高一上 第 7 課":"hlshort_b1_l07#1:afford~electric~affordable~blackout~frequent~electricity~bulb~electrical~depend~dependent;2:mechanic~furniture~mechanical~mend~invent~invention~operate~install~installation~hardship~technology;3:project~plastic~ray~reflect~reflection~operation~remote~repair~technological","hsj|高一上 第 8 課":"hlshort_b1_l08#1:determined~arrange~achieve~arrangement~attitude~dare~achievement;1:determine~determination~disability~limb~disabled~obvious~obviously;2:imperfect~energetic~passion~inspiring~inspire~motivational~motivation~organize;2:organization~passionate~inspiration~overcome~encourage~energy~encouragement;3:rare~religious~religion~struggle~persuasive~persuade~wonder~recall~realize","hsj|高一上 第 9 課":"hlshort_b1_l09#1:confuse~confused~confusing~attract~attraction~constant~connect;1:connection~attractive~confusion~fascinating~fascinate~patience;2:invisible~mysterious~explorer~dull~explore~field~mystery~discovery;2:fascinated~depart~misunderstand~departure~misunderstanding~essential~discover~constantly;3:patient~stunned~sort~tame~stun~visible~unique~reminder~remind","hsj|高一下 第 1 課":"hlshort_b2_l01#1:apparent~effort~effortless~abroad~dine~apparently~embarrass;1:diner~embarrassed~host~researcher~research~etiquette;2:mindful~manners~insult~ignorance~ignorant~serve~leftovers;2:embarrassing~embarrassment~familiar~manner~hint~regard~leftover;3:taboo~various~stab~vary~tend~tendency~varied~server~stuff","hsj|高一下 第 2 課":"hlshort_b2_l02#1:circumstance~advertisement~cartoon~advertise~advertiser~aware~awareness~conclude~conclusion~frown~honest;2:honesty~influence~exposure~focus~force~particularly~experiment~expose;2:environment~environmental~influential~missing~particular~probably~probable;3:rarely~staff~trigger~suggest~spot~retailer~retail~suggestion","hsj|高一下 第 3 課":"hlshort_b2_l03#1:awe~combination~combine~delight~delightful~appropriate~compare~comparison~appeal~appealing;2:observation~observe~magnificent~descend~flood~mental~imagery~observant~expression;3:thunderstorm~tremble~thrilling~sensory~somehow~theme~vivid~vividly~picture","hsj|高一下 第 4 課":"hlshort_b2_l04#1:greasy~claim~grease~cell~moisture~moisturizer~moisturize~benefit~dependable;2:reduce~separate~pop~squeeze~myth~scar~occur~reduction~positive~occurrence;3:worsen~severity~specialist~swell~survey~severe~trap","hsj|高一下 第 5 課":"hlshort_b2_l05#1:awake~dawn~crush~charming~enchant~charm~appear~appearance~awaken;2:fairy~quarrel~monstrous~exit~mock~mistake~herb~faithful~plead~scream;3:vision~reason~reject~rejection~seek~spell~undo","hsj|高一下 第 6 課":"hlshort_b2_l06#1:anxiety~evident~anxious~drug~immigrant~immigration~composer~compose~improve;1:evidence~decrease~boost~circulation~composition~circulate~harmony~harmonious~afterwards;2:performance~improvement~participant~participate~numerous~measure~measurement;2:perform~volume~regular~split~respectively~respective;3:precise~procedure~precision~undergo~relieve~precisely~relief~performer~relieved~therapy~stimulate","hsj|高一下 第 7 課":"hlshort_b2_l07#1:deprivation~dedicate~dedicated~campaign~committee~bold~dedication~award~bless~blessing;2:fund~optional~necessity~deprive~occasional~formula~humble~occasion~precious;2:excel~paradise~oppose~frightened~opposition~option~pity~frightening~frighten;3:thirst~victim~prior~remain~thirsty~recovery~recover~stubborn~priority","hsj|高一下 第 8 課":"hlshort_b2_l08#1:harsh~hell~concern~instrument~concert~establishment~establish~concerned~documentary~drive;2:recyclable~recycle~involved~involvement~major~majority~orchestra~involve~magically~magical;3:transformation~transform~technician~subject~tour~site~recycled~treasure~wild","hsj|高一下 第 9 課":"hlshort_b2_l09#1:athletic~echo~athlete~exhaust~bleed~challenge~conquer~conqueror;1:civilization~challenging~extremely~surgeon~region~surgery~regional;2:overwhelming~opportunity~exhausted~surgical~isolated~extreme~loneliness;2:overwhelm~isolation~pursue~massive~isolate~lonely;3:surround~wealthy~wealth~vast~victor~tough~victorious~surroundings~victory","hsj|高一下 第 10 課":"hlshort_b2_l10#1:decade~construct~cement~grill~constructive~construction~donate~donor~fake~auto;2:industrial~media~manufacturer~increasing~layer~increasingly~increase~ingredient~industry~manufacture;3:nowadays~transplant~organ~website~robotic~robot~revolutionary~model~revolution~resource","hsj|高二上 第 1 課":"hlshort_b3_l01#1:average~biology~ancestor~crash~conscious~biological~consciousness~convince~convinced~disbelief~professional~profession;2:disbelieve~phenomenon~fatigue~physical~fatal~react~disastrous;2:reaction~recommend~neglect~flush~machinery~disaster;3:sniff~refresh~recommendation~temper~toxic~toxin~situation~longterm~shortterm","hsj|高二上 第 2 課":"hlshort_b3_l02#1:administrator~behave~admiration~describe~apologize~behavior~arise~condition~apology~admire;2:graduate~description~enormous~disorder~development~graduation~eventual~develop~eventually;3:qualify~interview~offer~qualification~tease~supervise~principal~instill~obstacle","hsj|高二上 第 3 課":"hlshort_b3_l03#1:alien~approach~amazed~affect~amazing~ablaze~blaze~chaos;1:chaotic~historian~historical~fleet~countless~orbit~journey;2:exist~speculate~speculation~consequence~existence~possess~possession~restrict~contact~demonstrate~restriction;3:witness~theory~voyage~theoretically~theorize~undoubtedly~threaten~threat","hsj|高二上 第 4 課":"hlshort_b3_l04#1:marvelous~blossom~faint~impractical~lean~jewel~clasp~breast~fling;2:pierce~meanwhile~practical~mutter~philosophy~mere~miserable~merely~pluck;3:weep~sincerity~style~sorrow~sincere~prove~sorrowful~sacrifice~ungrateful","hsj|高二上 第 5 課":"hlshort_b3_l05#1:commit~confine~commitment~abduct~assistance~assist~abduction;1:concept~adopt~correspondence~demand~enlist~extend;2:indigenous~extension~nonviolence~oppress~consume~consumption~murder;2:confinement~confront~justice~issue~injustice~dramatic~confrontation;3:superstition~violent~remarkable~plea~oppression~violence~superstitious~solitary","hsj|高二上 第 6 課":"hlshort_b3_l06#1:adventure~adventurous~endurance~embrace~definitely~definite~barrier~acquire~bargain~adapt;2:odor~endure~indication~fantastic~massage~outlook~indicate~occupy~fashionable~fashionably;3:stall~sticky~speciality~portion~specify~relatively~peculiar~relative~rumble~urge","hsj|高二上 第 7 課":"hlshort_b3_l07#1:appetite~exhibit~enclosure~captive~capture~companion~companionship;1:enclose~captivity~private~exhibition~marine~mammal~fur;2:overweight~injure~furry~pace~repeated~gradual~privacy~gradually~landscape~imprison~imprisonment;3:repeatedly~reproduction~roam~stimulation~survive~reproduce~survival~stare","hsj|高二上 第 8 課":"hlshort_b3_l08#1:attach~comic~choke~declaration~declare~complicate~complicated~candidate~attachment;2:goods~lifestyle~glance~disposal~discard~drown~eruption~erupt~enhance;3:outline~remove~overload~sigh~simplify~mess~notion~meaningful","hsj|高二上 第 9 課":"hlshort_b3_l09#1:amazement~exceed~blend~amaze~acquaint~complex~crawl~acquaintance~complexity;2:indoors~fondly~firework~fond~indoor~excess~forehead~expectation~extraordinary;3:ritual~lie~significance~resolution~specific~reward~regret~significant~unfold","hsj|高二上 第 10 課":"hlshort_b3_l10#1:attack~belongings~access~burden~concrete~bandit~consistent~adequate~balance;2:faucet~pollute~pollution~convenient~convenience~rock~fetch~rocky~inadequate;3:steep~supposed~shortage~volunteer~suppose~spring~shelter~supply~strive","hsj|高二下 第 1 課":"hlshort_b4_l01#1:courteous~applicable~conduct~atmosphere~contemplate~analyze~anticipation;1:analysis~anticipate~encounter~nasty~offensive~immediately;2:fury~enrage~frustration~manifest~courtesy~offensively~offend;2:furious~intrigued~potential~intrigue~keen~frustrate~imply;3:rage~rash~reluctantly~remark~reluctant~reactive~proactive~potentially~stroll","hsj|高二下 第 2 課":"hlshort_b4_l02#1:collapse~craft~entertain~assignment~assemble~engineer~engineering~elsewhere~employ~employment;2:location~feature~feasible~fairly~handicraft~insert~locate~launch~entertainment~genuine;3:structure~technique~solar~shift~telescope~panel~satellite~technical~version","hsj|高二下 第 3 課":"hlshort_b4_l03#1:ceremony~commemorate~defeat~combat~despair~bounce~accuracy~accurate~astonish~astonishment;2:mischievous~mischief~pretend~hurl~missile~mercy~flee~misery~ensure~internal;3:warrior~wicked~terrorize~tribe~torment~suspect~summon~terror~retreat~suspicion","hsj|高二下 第 4 課":"hlshort_b4_l04#1:career~chef~clarify~closure~clarity~cuisine~element~complement~horizon~peak;2:fruitful~flavor~purify~expand~identity~firmly~interpret;2:mission~firm~horizontal~pure~interpretation~expansion~purity;3:texture~risky~risk~seasoning~trade~reputation~widespread","hsj|高二下 第 5 課":"hlshort_b4_l05#1:discontented~blame~curse~accountable~cooperate~contract~contrast~cape~cooperation;2:fertile~infertile~generation~grant~newborn~obtain~notable~overlook~lighthearted;3:remaining~strand~quest~thrill~tragic~provoke~tragedy~reverse","hsj|高二下 第 6 課":"hlshort_b4_l06#1:critical~decompose~comfort~current~activist~biologist~assess~assessment~active~navigate~litter~patch;2:distress~extract~digest~digestive~percent~discomfort~extent;2:dump~float~floating~extraction~extensive~equivalent~immeasurable;3:starve~starving~percentage~sneeze~poison~scale~ultimate~ultimately","hsj|高二下 第 7 課":"hlshort_b4_l07#1:authority~classify~classification~ambulance~deadly~concentrate~concentration~brutal~deputy~destination;2:frame~minor~intended~intend~fragile~heritage~invade~invasion~humanity~lengthen;3:whereabouts~vertically~vertical~requisition~van~transport~transportation~valuable~regarding~regime","hsj|高二下 第 8 課":"hlshort_b4_l08#1:audience~content~academy~academic~disadvantage~drawback~devote;1:devotion~earnings~glittering~enthusiastic~famous~liberating~edit;2:editor~occupation~fulfilling~fame~promote~previous~following;2:enthusiasm~fulfill~indulge~glitter~outweigh~liberate;3:stability~promotion~stable~revenue~script~subscribe~subscriber~thunderstruck~upload","hsj|高二下 第 9 課":"hlshort_b4_l09#1:breathtaking~geography~chilly~geographical~formation~forge~distinct~distinction~convert~distinctive;2:pebble~glacial~incredibly~glacier~iceberg~melt~glimpse~nickname~incredible~mineral;3:sightseeing~trail~volcano~volcanic~pillar~spray~stunning~splash~statue~toss","hsj|高二下 第 10 課":"hlshort_b4_l10#1:attempt~ashamed~accuse~criticize~communicate~aggressive~aggression~criticism~infinite~desperately~diagnose~lethal;2:desperate~miracle~dignity~dignified~nightmare~dignify~diagnosis~infinity~literature~fantasy~mouthwatering~fit;3:vomit~sullen~sympathize~sympathy~whisper~terrify~terminal~urgent","hsj|高三上 第 1 課":"hlshort_b5_l01#1:addictive~addicted~crave~linguist~grief~grieve~linguistics~psychology~trauma~psyche;1:mechanism~interaction~interact~craving~sophisticated~seductively~sensual~seduce~addiction~seductive;2:delicacy~delicate~sear~savory~unobtrusively~additional~sin~sociologist~sociology;2:status~finance~compensation~commensurate~instruct~instruction~long-winded~multisyllabic~instructive;2:distinguishing~metaphor~vague~negation~distinguish~financial~presuppose~implicit~compensate;3:fluorescent~oyako~tonnarelli~choclo~bastilla~entrée~foie gras~persillade~computational linguistics;3:Stanford University~Carnegie Mellon University~Pierre Bourdieu~by extension~in question~by no means~seize the day~put the blame on~distance oneself from ...","hsj|高三上 第 2 課":"hlshort_b5_l02#1:utter~cite~citation~mar~utterance~gender~rural~adverse;1:adversity~renowned~aspire~aspiration~thriving~enterprise~entrepreneur;2:grim~abuse~enforce~enforcement~permanently~permanent~attribute~attribution~trait~stricken~stride~thrive;3:back and forth~turn one's life around~ordeal~contend with~empathy~break free/loose from~resilient~resilience~make the most of","hsj|高三上 第 3 課":"hlshort_b5_l03#1:ceaseless~congregate~lottery~preceding~splinter~cling~nag~beckon~murmur;1:ceaselessly~precede~shabby~amiable~nagging~discreet~cease~discretion;2:proclaim~clutch~fuss~inspect~inspection~grin~inhabitant~inhabit~tag along~get sth. over with~inhabitable~abandon;3:nonsense~protest~move in on sb./sth.~simultaneously~simultaneous~frantically~frantic~fade away~preside over~scrap~dismiss~disregard","hsj|高三上 第 4 課":"hlshort_b5_l04#1:scrutinize~diversify~zeal~accomplishment~accomplish~attain~endeavor~diverse~diversity~vital;2:surmount~objective~disturbance~maintenance~exceptional~license~drift;2:breakthrough~minuscule~slash~colossal~fuel~windshield~triumph;3:hold ... in place~from scratch~daunt~pessimist~set one's mind to~have ... in common~pessimistic","hsj|高三上 第 5 課":"hlshort_b5_l05#1:narrate~stigma~excerpt~narrative~intense~community~collective~bond;1:equality~narration~intensity~forbidden~journal~journalist~harass;2:economics~economic~hatred~racist~tackle~nurture~racism~grounded;2:forbid~swipe~harassment~defiance~defy~worship~worshipper;3:intuition~intuitive~be consumed by~swipe left~set (one's) expectations (for)~lift sb up~capacity~legacy~testament","hsa|高一上 第 1 課":"smshort_b1_l01#1:unfamiliar~tradition~senior~challenge~scary~empty~schedule~attention~eastern;1:replace~exchange~award~indeed~activity~definitely~concern~following~method;2:hallway~perform~ceremony~arizona~michigan~celebrity~encourage;2:footstep~due to . . .~red carpet~lyrics~pop~New Zealand~haka;3:raise one's spirits~india~for instance~monsoon~russia~likewise~europe~california~after all~fit in","hsa|高一上 第 2 課":"smshort_b1_l02#1:smooth~firmly~deliver~community~grasp~elderly~shoot~slip~forgiveness~result;2:guilty~calculate~repair~creep~greet~relieved~immediately~crash~escape~no longer;3:meteorite~missile~turn into . . .~randomly~route~make up one's mind~can't wait~think of . . .","hsa|高一上 第 3 課":"smshort_b1_l03#1:profession~relax~nevertheless~citizen~rescue~society~duty~responsibility~normally~patient~vet~occur;2:blame~actual~situation~require~ambulance~instead~civic~daily~reluctant~rush~legal~arise;3:come across . . .~take on sth~rely on . . .~even though~lend a helping hand~walk away~make a difference","hsa|高一上 第 4 課":"smshort_b1_l04#1:apply~effect~appetite~indicate~affect~colorful~attract~environment~influence;2:imagine~mcdonald's~weekday~diet~brain~associate~describe~decorate;2:natural~variety~aware~meaning~therefore~symbolic~besides~red-hot;3:in/by comparison (with . . . )~calm down (sb)~what's more~traffic lights~cheer up (sb)~Golden Arches~spice up sth~as for . . .","hsa|高一上 第 5 課":"smshort_b1_l05#1:access~information~competitive~awake~plenty~average~expert;1:necessity~sufficient~struggle~nutritious~limit~medical;2:confine~field~consequence~percent~ignore~life-and-death~admit~around-the-clock;2:pilot~consistently~shift~sleepless~fatigue~injure~confess;3:energy drink~in the short term~long-term~overweight~heart disease~blood alcohol content~when it comes to (doing) sth~come to mind~in spite of sth","hsa|高一上 第 6 課":"smshort_b1_l06#1:plastic~litter~float~tide~lay~disaster~starve~contain~chemical~product;1:harmful~substance~drain~moreover~consume~household~pollute~recycle~support;2:volunteer~organization~government~rainwater~toothpaste~manufacturer~discard~bead~scrub~microplastics~fiber;3:marine~mistake . . . for . . .~digestive system~biologist~fall victim to . . .~in addition (to . . . )~bottled water~end up . . .;3:pay a/the price (for doing sth)~owing to . . .~overuse~throw away sth~end to end~un~call on/upon . . .~reuse","hsa|高一上 第 7 課":"smshort_b1_l07#1:remove~impress~stubborn~crisp~jar~powder~absorb~prevent;1:exactly~difficulty~laboratory~secret~peel~squeeze~acid~citrus;2:peanut~organic~content~disappear~gently~cloth~gradually~stain~amazingly~tissue~moisture~realize;3:eye-catching~correction fluid~by accident~wipe up (sth)~come off~potato chip~sugar cube~believe it or not~break down (sth)","hsa|高一上 第 8 課":"smshort_b1_l08#1:trust~custom~culture~routine~sort~vary~western~protect~illness;1:religious~express~belief~remain~related~represent~connection~logic~proof;2:bride~desire~purity~superstition~groom~behavior~avoid;2:event~put on sth~bible~Number of the Beast~license plate~satan;3:devil~grow out of sth~on the other hand~wedding gown~(go) hand in hand~mix up . . .~layout~understanding~sneeze~bless you~deal with sth","hsa|高一上 第 9 課":"smshort_b1_l09#1:explorer~tropical~native~grind~bitter~conquer~harvest~develop~transport~create;2:brownie~sip~cacao~pod~ancient~mayan~century~improve~flavor~valuable;2:tax~discovery~spread~demand~series~colony~nowadays~grasshopper~consider~especially;3:aztec~as well (as . . . )~spanish~Atlantic Ocean~british~ever since~love affair~worldwide~be crazy about . . .~Valentine's Day","hsa|高一上 第 10 課":"smshort_b1_l10#1:hero~title~grave~alive~expectation~scientist~steal;1:experiment~complete~monster~horror~frankenstein~enthusiastic;2:passion~creature~succeed~appearance~miserable~threat~female;2:destroy~half-finished~murder~tragic~misfortune~regret;3:or else~hunt down sb~North Pole~turn out . . .~Mary Shelley~science fiction~change one's mind~turn up","hsa|高一下 第 1 課":"smshort_b2_l01#1:reputation~apparently~customer~appreciation~clumsy~outstanding~characteristic~originally~audience;1:herd~earn~confident~fortune~cruelty~authority~specific~violence~loyalty;2:spot~wolf~flock~simile~include~pride~imagery~dare~mall~circus~crowd into sth~jumbo jet;3:peacock~refer to . . .~trait~be (of) no use (to sb)~diligence~without (a) doubt~play a part (in sth)~useless~coward~proverb~leopard~aside from . . .","hsa|高一下 第 2 課":"smshort_b2_l02#1:involve~goal~career~artist~photographer~project~display;1:neighborhood~participate~accept~poverty~education~overcome~obstacle;2:accomplishment~motivate~convince~disadvantage~jordan~billboard~literacy;2:courageous~gain~independent~financial~document~equality;3:Laura Boushnak~kuwaiti~palestinian~arab~work toward sth~illiterate~egypt~tunisia~Umm Ahmad;3:fayza~yemen~grow up~drop out (of sth)~twice-divorced~in one’s way~bachelor’s degree~carry out sth","hsa|高一下 第 3 課":"smshort_b2_l03#1:fortunately~provide~issue~desperately~affordable~port~solution~creatively~launch~imagination~steel;2:company~unconventional~construction~recent~amsterdam~netherlands~housing~keetwonen~compare;2:material~low-cost~benefit~mobile~elsewhere~adequate~ideal~clinic;3:shipping container~ukraine~inexpensively~lego~refer to . . . as sth~at least~come up with sth~work out (sth)~balcony","hsa|高一下 第 4 課":"smshort_b2_l04#1:geography~climate~temperature~crop~region~gather~wealth~major~factor~contrast;1:tend~protein~classic~adapt~similarly~regard~essential~role~perfect~satisfaction;2:complex~korea~well-known~french~disgust~delicacy~greece~roast;2:unique~opportunity~seaweed soup~dumpling~specialty~yuanbao~coin;3:dig in~turn down . . .~put up with . . .~keep . . . in mind~inuit~blubber~australia;3:vegemite~think of . . . as . . .~dig into sth~millet~staple~flourish","hsa|高一下 第 5 課":"smshort_b2_l05#1:entertainment~observe~form~joint~teenage~designer~researcher~survey~achieve~memory~argue;2:gaming~teen~online~berlin~cooperate~individual~task~criticism~beneficial~acquire;2:problem-solving~quality~urgent~optimism~faith~willing~scan~extremely~blissful;3:have sth to offer (sb)~Jane McGonigal~World of Warcraft~productivity~virtuoso gamer~epic~quest~come together~real-world","hsa|高一下 第 6 課":"smshort_b2_l06#1:incident~annoy~afterward~rough~roar~lean~forward;1:childhood~cabinet~asleep~pain~forehead~soothe~drift;2:mid-seventies~involuntarily~apologize~hesitantly~seize~recall~ungratefully;2:haunt~remedy~upset~regretful~complain~occasion;3:scrape~time after time~tuck sb in~eyebrow~in/at the back of one’s mind~nowhere to be found~forgive and forget~take care of . . .","hsa|高一下 第 7 課":"smshort_b2_l07#1:cough~mood~stage~host~recognize~judge~rude~invention~committee;1:physics~chemistry~whenever~annually~peace~honor~damage~spirit~unusual;2:tease~humor~revolution~breakthrough~category~investigation~grab~non-functional~life-changing;2:drag on~long-running~Ig Nobel Prize~Nobel Prize~Albert Einstein~skull~woodpecker~beak~karaoke;3:Miss Sweetie Poo~look for . . .~good-natured~seemingly~in reality~anything but~hand out sth~in keeping (with sth)~unthinkable","hsa|高一下 第 8 課":"smshort_b2_l08#1:insert~clothing~style~aim~conditions~increase~profit;1:effort~wage~violate~marked~majority~vast~constantly;2:charity~minor~sympathy~cycle~frequently~refuse~process;2:risk~hypothesis~demonstrate~germany~industry~euro~intentionally;3:vending machine~purchase~donate~brand name~landfill~turn sth around~put forward sth~in turn~be meant to do sth","hsa|高一下 第 9 課":"smshort_b2_l09#1:silent~adventure~cope~fellow~policy~honesty~virtue~reveal;1:manage~possess~wound~encounter~reaction~motive~awful~loss;2:particular~marketing~circumstance~pinocchio~embarrassment~determine~truth;2:maintain~irresponsible~ego~negative~expose~relationship~rethink;3:cover up sth~so as to do sth~save face~would rather . . . (than . . .)~white lie~spare one’s feelings~stay up~make up sth~keep (sb) out of sth","hsa|高一下 第 10 課":"smshort_b2_l10#1:wonder~personality~detail~exist~brilliant~remarkable~eventually~keen;1:detective~publish~analyze~accent~significant~mystery~musician;2:clever~flee~deny~Sherlock Holmes~narrate~fictional~emotion;2:reasoning~attractive~Sir Arthur Conan Doyle~scotland~admire~lecture~tattoo;3:221B Baker Street~Dr. John Watson~A Study in Scarlet~take off sth~all along~Dr. Joseph Bell~University of Edinburgh~of all time~put pen to paper","hsa|高二上 第 1 課":"smshort_b3_l01#1:tough~athlete~appointment~emphasis~contact~flexible~arrange~junior~tight;1:adopted~search~machinery~estimate~survive~patiently~pattern~loose~distance;2:concept~severely~punish~furious~barely~altogether~mongolia;2:wrestle~quit~take place~outdoors~punch in~show up;3:oversleep~scold~socialize~specify~beat the clock~run deep~sumo~Land of the Rising Sun~Kyokushūzan Noboru~viva la vida~lose track of . . .~idle","hsa|高二上 第 2 課":"smshort_b3_l02#1:balance~overnight~awkward~disappointed~interact~message~technology~text~chat;1:conversation~comment~post~review~comfort~further~remind~surf;2:accurate~aspect~stare~positive~advertisement~facebook~monitor~reflect~stingy~in case~tailor;3:social media~log in~manga~anime~selfie~instagram~Big Data;3:the pros and cons~virtual~face to face~take advantage of sth~speechless~in person","hsa|高二上 第 3 課":"smshort_b3_l03#1:permanently~metal~unpleasant~pale~strike~operation~surgery~internal~organ~unappealing;1:sacrifice~drill~pursue~accident~fatal~gap~waist~restrict~dumb~guarantee;2:multiple~rod~proper~skinny~cheerful~measure~advantage;2:consumption~strengthen~lengthen~rib~sore~ken~Pixee Fox;3:in brief~what's the use (of doing sth)~come first~lead~cosmetics~make-up~barbie~stick to sth;3:be dying to do sth~side effect~cripple~infertility~go to extremes~understandable~regrettably","hsa|高二上 第 4 課":"smshort_b3_l04#1:freedom~pour~march~cure~numerous~curious~political~pioneer~campaign~justice;1:establish~democracy~promote~harsh~consciousness~shock~urge~strict~appeal~active;2:despite~celebration~contest~skillful~generous~oppress~parliament;2:tokyo~leaflet~awaken~feast~Japan Aeronautic Association~Spirit of Taipei;3:Hsieh Wen-ta~first-ever~aviator~donation~yen~petition~Chiang Wei-shui~in the face of sth;3:perseverance~speak for sb~set up sth~needless to say~heart-to-heart~cry out for sth~plead~in honor of . . .","hsa|高二上 第 5 課":"smshort_b3_l05#1:prison~generation~slave~housework~laundry~intolerable~racial;1:settlement~slight~separate~commit~ashamed~scale~labor;2:indigenous~institution~servant~suffer~enormously~sexual~abuse~impact;2:depressed~beloved~mental~suicide~respect~unfair~implement;3:canada~tear apart . . .~lingering~discriminatory~result in sth~ensure~regardless of . . .~beyond belief~Sheila Humphries","hsa|高二上 第 6 課":"smshort_b3_l06#1:announce~decade~forecast~progress~rate~handle~attempt~prehistoric~structure~fossil;1:wild~species~forever~plot~reality~entirely~advance~probable~capable~furthermore;2:debate~extinct~dna~thunder~proceed~battle~vanish;2:inappropriate~weaken~preserve~die off~migrate~on the way~Stewart Brand;3:habitat~passenger pigeon~bring . . . back~Pyrenean ibex~gastric brooding frog~woolly mammoth~crowd out . . .~conservation;3:poacher~endanger~put . . . to rights~revive~Jurassic Park~in-depth~caution~flap","hsa|高二上 第 7 課":"smshort_b3_l07#1:switch~curtain~nervously~await~channel~dominate~basis~giggle~anxious~praise;1:dump~glimpse~work on sth~northern~fetch~meanwhile~fold~apron~sweep~attitude;2:claim~single~insist~absolutely~domestic~amusing~unless;2:gynaikratia~reverse~take over sth~supervisory~put aside sth~headscarf;3:breadwinner~daughter-in-law~chore~take part (in sth)~gender~look after . . .~diaper~help out sb~athens~devote . . . to . . .~the opposite sex~squarely","hsa|高二上 第 8 課":"smshort_b3_l08#1:irregular~convey~refugee~crisis~slogan~meaningful~bunch;1:extraordinary~doubt~pop-up~ingredient~equipment~aid~underprivileged;2:local~chill~shelter~offer~gesture~deserve~model;2:border~seek~feature~overlook~genuine~abandon;3:think through sth~pass on sth (to sb)~persecution~at home~thanks to . . .~day-to-day~cater to . . .~United Kingdom~Choose Love","hsa|高二上 第 9 課":"smshort_b3_l09#1:tourist~rural~countryside~vehicle~firework~trace~nearby~dust~lung;1:frame~wire~poisonous~swallow~release~surrounding~contribute~spoil;2:international~economy~decrease~ruin~practical~approach~pingxi~retain;3:sky lantern~year after year~Lunar New Year~set off sth~skyscraper~TAIPEI 101~give off sth~toxic;3:CO₂~greenhouse effect~sustainable~take root~call off sth~led~consist of . . .~twinkle","hsa|高二上 第 10 課":"smshort_b3_l10#1:capture~armed~declare~command~rage~revenge~quarrel~dispute~quotation~conflict;1:wisdom~hint~wooden~hollow~spark~persuade~offend~promise~assure~fulfill;2:pretend~defeat~victory~prompt~drag~ilium~helen~paris~suppose~immortal~turn to . . .;3:mythology~zeus~hera~athena~aphrodite~sparta~run off (with sb)~sow the seeds of sth~Trojan War;3:break out~odysseus~in the dead of night~ally~burn down (sth)~Doctor Faustus~chess piece~in the hands of sb","hsa|高二下 第 1 課":"smshort_b4_l01#1:privacy~reservation~fault~crush~request~genius~advice~obviously~assume~delight;1:commercial~reply~illustrate~romance~range~mend~indulge~pity~assist;2:charge~triple~partner~affections~sincere~suit~beforehand~whatever~shallow;3:Dr. Amo~blog~subscribe~candlelit~slip one's mind/memory~iceland~come down with sth~cash in (on sth)~equate;3:shout-out~mess up (sth)~adore~win . . . back~overflow~put (sth) behind sb~look forward to (doing) sth~discuss~last-minute","hsa|高二下 第 2 課":"smshort_b4_l02#1:coupon~disease~headline~article~potentially~tempting~frighten~confusion~browse~fake;1:omit~quantity~conduct~thorough~various~conclude~exaggerate~confirm~deceive~scandal;2:elect~outcome~accuse~function~alert~misleading~additionally;2:website~tackle~vaccine~autism~viral~fall for . . .~victim;3:clickbait~propaganda~bias~be on (one’s) guard~bbc~The Washington Post~third-party;3:fact-checking service~highlight~on purpose~trick sb into (doing) sth~sway~breathe a sigh of relief","hsa|高二下 第 3 課":"smshort_b4_l03#1:mention~dynamic~instructor~brief~tear~pile~lump~gene~absence;1:wrap~mount~snap~gaze~beneath~bronze~infinite~tremendous~sample;2:publication~notable~permission~halt~reproduce~eager~deed;2:reject~consent~jet~biography~Henrietta Lacks~cervical cancer~pass away;3:whereas~Petri dish~HeLa cells~cloning~give rise to sth~span~exploit~hit on/upon sth~ebony~patch together sth~nightmare","hsa|高二下 第 4 課":"smshort_b4_l04#1:wander~exhausted~hostile~courtesy~arrival~arouse~suspicion~glance~convict~inquire;1:temporary~submit~arrest~jail~criminal~depart~palace~shiver~identity~precious;2:belongings~hatred~dismiss~disturb~stun~gloom~evil~stamp~mercy~somehow~the talk of sth~look sb up and down;3:bishop~Jean Valjean~loaf~parole~digne~accommodations~inn~drive out . . . (of sth)~humiliation;3:reach out to sb~silverware~candlestick~solemnly~belong to . . .~sink into sth~all at once~cast out . . .","hsa|高二下 第 5 課":"smshort_b4_l05#1:speed~anchor~flood~distressing~agriculture~log~figure~global~atmosphere;1:identify~resist~recover~evidence~defense~oxygen~generate~excess~harmony;2:ecosystem~devise~flame~formula~ban~pose~vital~reduce;2:comic strip~Amazon rainforest~brazil~cut down sth~mining~livestock~hectare;3:approximately~indonesia~Democratic Republic of the Congo~deforestation~take its toll on . . .~emission~go up~speed up sth~engage in sth","hsa|高二下 第 6 課":"smshort_b4_l06#1:funding~immense~resource~employ~typically~witness~facility~massive~torture~agony;1:sustain~burden~endure~terminally~considerable~dose~contemplate~opposing~undoubtedly;2:staff~corrupt~principle~sacred~interference~sin~extend~strain;2:healer~go by~coma~use up sth~medication~dependent~take sb off sth;3:unbearable~let sb go~euthanasia~legalize~incurable~physician~intensive care unit~point of view~compassionately~ethical~go down~with all one’s heart","hsa|高二下 第 7 課":"smshort_b4_l07#1:efficient~contemporary~urban~inferior~rent~substantial~deposit~brake~companionship;1:friendship~initially~astonishingly~engage~odd~exceptional~acknowledge~propose~embrace;2:stall~resident~bond~worthwhile~tenant~participant~ample;2:mutually~alicante~co-living~side by side~in one’s twenties~in return (for sth)~check on . . .;3:intergenerational~disconnected~widespread~singapore~multi-generational~stereotype~exceed~budget~alternative~year in, year out","hsa|高二下 第 8 課":"smshort_b4_l08#1:beam~portray~translate~label~hence~negotiate~dialogue~stuff;1:disapprove~peek~virus~cement~neglect~decay~sensitive;2:object~reliable~contract~grant~bonus~bribe~welfare;2:shortage~merit~dilemma~conscience~moral~forbid;3:blanket~attending physician~token~in advance (of sth)~win-win~on the contrary~oiling money~get hold of sth~take up sth","hsa|高二下 第 9 課":"smshort_b4_l09#1:pronunciation~grammar~outline~mainstream~adjustment~executive~technique~recruit~enthusiastically;1:background~candidate~asset~favorable~recommend~stiff~strategy~prefer~response;2:trap~peak~attain~savings~steadily~panic~psychology~frustrated;3:tutor~trend~Marci Alboher~slash career~marvelous~pick up sth~put in sth~set in;3:compromise~stability~mindset~corporate ladder~embark on/upon sth~primary~in the long run~all in all","hsa|高二下 第 10 課":"smshort_b4_l10#1:rob~brutal~occupy~slaughter~haul~backpack~grip~seal~secure;1:conceal~terror~prospect~dreadful~duration~compel~badge~sow~restore;2:chew~freezing~ache~hunger~cease~betray~calmly~isolation;2:sole~Anne Frank~jew~holland~nazi~every penny~round up . . .~throughout;3:Secret Annex~passer-by~nowhere in sight~The Allies~in time~gestapo~concentration camp~holocaust~intact","hsa|高三上 第 1 課":"smshort_b5_l01#1:universally~rotten~splash~constitute~ton~innovation~bacteria~digest~convert~electricity;1:battery~frost~stimulate~accelerate~cultivation~juvenile~property~obtain~procedure~current;2:presume~simultaneous~boost~output~relatively~accumulate~purify~raw~foul~platter~italian~taste bud;3:florida~Walt Disney World Resort~wasteful~truckload~methane~fuel cell~electron~circuit;3:to date~eco-friendly~investment~along with . . .~dispose of . . .~odor~make it","hsa|高三上 第 2 課":"smshort_b5_l02#1:outbreak~deadly~capacity~grief~invasion~kidnap~chaos~forth~hygiene;1:resolve~attach~shudder~humanity~surrender~reside~offspring~ancestor~antibody;2:spike~coronavirus~latin~mankind~reign~dynasty~empire~collapse~combat;2:infect~symptom~beware~troop~realm~thrive~decline~signal;3:droplet~breathe in sth~social distancing~epidemic~sars~COVID-19~pandemic~bring . . . to one's knees;3:in vain~fight off . . .~immune~fend off . . .~dwell~warrior~ferret~destiny","hsa|高三上 第 3 課":"smshort_b5_l03#1:captivity~chain~midst~drip~oasis~capital~prosperity~exile~shameful~discrimination;1:version~oppression~liberty~vicious~heir~condense~default~bankrupt~shadow~transform;2:swelter~sear~withering~languish~creed~manacle~flesh~momentous~decree~beacon;2:segregation~interposition~nullification~vault~lord~despair~glory~symphony~exalt~negro;3:Martin Luther King, Jr.~Emancipation Proclamation~promissory note~insofar as~live out sth~crooked~hew~jangling~discord~hamlet;3:My country, ’tis of thee~pilgrim~gentile~protestant~catholic~almighty~go down in history~stand up for . . .~join (with) sb (in doing sth)~join hands (with sb)","hsa|高三上 第 4 課":"smshort_b5_l04#1:imply~penalty~stir~casual~scheme~transfer~assessment~pause;1:profound~manipulate~obligation~consult~colleague~pressure~wreck~obedience;2:theory~perspective~overwhelm~noticeably~confront~cautious~assert~guidance~fuel~chapter;3:impose~emotional blackmail~give in (to . . . )~tantalizer~compensate~clean up one’s act~integrity~stand by sb","hsa|高三上 第 5 課":"smshort_b5_l05#1:inhabitant~tribe~continental~dialect~fascinating~available~correspond~predict~congratulations~aggressive;1:dominant~evolution~passport~status~civilized~prominent~originate~enhance~emerge;2:location~particle~utilize~elaborate~variation~applicable~distinct~diverse~academic~cinema~communicate;3:A.D.~angle~saxon~jute~germanic~norman~printing press~Industrial Revolution;3:maori~malay~hokkien~in part~over the course of sth~multicultural~considering~unifying","hsa|高三上 第 6 課":"smshort_b5_l06#1:previous~stroll~trail~spectacular~scenery~mostly~manifest~prime~credit;1:sigh~verse~depict~literature~legendary~murmur~magnificent~inspire~fundamental;2:overall~narrator~episode~trigger~option~inner~poetic~hardship~ultimately~decisive~in effect~John F. Kennedy;3:at a crossroads~college~at random~Robert Frost~Pulitzer Prize~diverge~undergrowth;3:crucial~tread~look back (on sth)~at any rate~bequeath~imperishable","hsb|高一上 第 1 課":"syshort_b1_l01#1:challenge~stage~former~focus~express~communication~survey~relationship~concern;1:similar~advice~organize~effective~method~management~urgent~solution;2:message~freshman~counselor~interpersonal~relation~solve~advise~valuable~get along (with sb);3:two-way street~have a lot on one's plate~in addition (to . . . )~organization~homeroom teacher~manage~Eisenhower Matrix~deal with sth;3:matrix~effect~communicate~expression~value~in the near future~counsel","hsb|高一上 第 2 課":"syshort_b1_l02#1:introduce~society~tender~diverse~variety~view~democracy~political~issue~exchange;1:quality~demonstration~rank~impressive~respect~mature~surface~temperature~natural~breathe;2:cliff~scenery~introduction~marble~various~donggang~georgia~tuna~social~breath~impress;3:scene~Liwu River~gorge~Taroko Gorge~diversity~oyster~omelet~oyster omelet;3:National Health Insurance~insurance~in fact~georgian~look forward to sth~democratic~politics~politician","hsb|高一上 第 3 課":"syshort_b1_l03#1:average~limit~location~positive~advertisement~preference~including~pop~predict~aware;1:data~activity~search~information~negative~opinion~efficient~thus~isolated~isolate;2:isolation~feed~personalized~algorithm~prefer~prediction~advertise~avoid~active;2:inform~include~efficiency~browse~browser~digital~digital footprint~footprint;3:echo~lead to sth~personalize~filter~filter bubble~bubble~as a result~echo chamber;3:chamber~bring about sth~base sth on sth~build up sth~on the other hand~browser cookie~personal","hsb|高一上 第 4 課":"syshort_b1_l04#1:greet~annual~thanksgiving~religious~holy~local~charity~community~feature~traditional;1:serve~pain~strength~dependence~accomplishment~recent~observe~remind~duty~fast;2:tourism~forum~muslim~ramadan~islamic~ketupat~feast~worship;2:allah~besides~grateful~mosque~arabic~blessed~ritual~well-being;3:painful~observation~depend~accomplish~take part in sth~bless~what's more~tradition~get to know . . .;3:strengthen~Eid al-Fitr~refer to . . . as~tour~nasi kuning~arab~islam~religion","hsb|高一上 第 5 課":"syshort_b1_l05#1:population~rate~respond~medical~dose~absorb~mental~support~evidence~increase;1:necessary~scientific~trial~improve~general~participant~developer~proper~background~meaningful;2:depression~disorder~clinical~participate~vaccine~goal~ensure~gender~under-representation~subgroup;3:blood pressure~side effect~blood~depress~be of no use~response~scientist~representation~for instance~development;3:develop~clinic~keep . . . out of~necessity~pressure~improvement~evident~go through sth~meaning~after all","hsb|高一上 第 6 課":"syshort_b1_l06#1:talent~minority~adapt~mission~honor~freedom~attention~opportunity~calculate~figure;1:achieve~recognize~career~especially~contribution~encourage~receive~despite~determined~succeed;2:effort~field~african-american~mathematician~slavery~nasa~frontier~astronaut~inferiority;3:flight path~achievement~recognition~presidential~medal~Presidential Medal of Freedom~West Virginia~determination~pay off;3:encouragement~regardless of~minor~success~determine~contribute~push the limits~go all out","hsb|高一上 第 7 課":"syshort_b1_l07#1:electric~urge~suggest~electricity~provide~plenty~bill~reasonable;1:solar~solar panel~dust~produce~battery~sustainable~install~saving;2:consider~significant~impact~complex~degree~advantage~monitor~panel~committee;2:upfront~long-term~maintenance~detail~electrical~grid~backup~usage;3:air conditioning~power outage~do the trick~a case in point~in case of sth~outage~make the most of sth~in light of sth;3:suggestion~consideration~production~balance out~product~fill sb in~significance","hsb|高一上 第 8 課":"syshort_b1_l08#1:poverty~crop~earn~survive~profit~economic~situation;1:function~lack~environmental~damage~conditions~infrastructure;2:brew~brand~smallholder~quantity~pesticide~moreover~middleman~retail~economy;2:organic~environment~benefit~eco-friendly~fairtrade~survival~specifically~return;3:set out to do sth~in the long run~condition~vicious~vicious circle~survivor~let alone~specific~to date~cut out sb","hsb|高一上 第 9 課":"syshort_b1_l09#1:blame~threaten~refuse~essay~behavior~application~request~manipulate~approach;1:struggle~owe~apology~realize~anxious~responsibility~selfish~emotional;2:hindsight~regret~badly~deadline~charged~boundary~distress~promise~put . . . to the test~behave~can't help but do sth;3:blackmail~emotional blackmail~emotion~get one's (own) way~point out~apologize~responsible;3:make amends for (doing) sth~threat~apply~charge~come to one's senses~anxiety","hsb|高一下 第 1 課":"syshort_b2_l01#1:horn~jam~mile~transportation~system~century~construction~subway~propose~project;1:guide~accept~attitude~track~trace~unique~tunnel~drip~explore;2:tick~commuter~graffiti~cincinnati~inflation~option~revive;2:streetcar~mode~New York City~rush hour~boiling hot~commute;3:construct~white elephant~pull the plug (on sth)~ups and downs~cincinnatian~frozen in time~proposal~turn . . . into . . .;3:turn . . . into . .~transport~acceptable~exploration~come to an end~look for . . .~follow in one’s footsteps","hsb|高一下 第 2 課":"syshort_b2_l02#1:defend~heal~position~disagreement~argument~debate~remain~conflict~attempt;1:handle~describe~sensitive~convince~division~decision~spin~couple;2:delay~judgment~brexit~uncertainty~breakdown~resolve~mindfulness;2:mutual~the European Union~agree to disagree~disagree~british~argue;3:be like talking to a brick wall~union~thrive~divide~judge~description~lose one’s cool~tension~as if~tear . . . apart~shed light on sth","hsb|高一下 第 3 課":"syshort_b2_l03#1:escape~perspective~colorful~sculpture~relax~regularly~structure~reflect~similarity;1:design~worthy~artistic~connect~recently~urban~cultural~peaceful~wonder;2:denmark~cycle~cemetery~grave~whereas~artist~headstone~worth;2:inspirational~Hans Christian Andersen~dane~Assistens Cemetery~pass away~danish~fairy tale;3:fairy~tale~hustle and bustle~peace~all at once~change one’s mind~culture~graveyard~connection~regular~as well (as . . .)~Cherry Orchard Cemetery","hsb|高一下 第 4 課":"syshort_b2_l04#1:stressful~maintain~daily~continue~stuck~state~native~northern~bathe~ski;1:cope~factor~psychological~expand~seek~inner~enable~conduct~additionally;2:incredible~norway~arctic~mindset~resilience~alaskan~exemplify~aspect~hardship;2:Tromsø~polar night~winter blues~growth~growth mindset~setback~alaska~every cloud has a silver lining;3:halve~give up~endure~resilient~stand tall~interaction~statement~stress~additional~tune in to","hsb|高一下 第 5 課":"syshort_b2_l05#1:commit~opponent~guarantee~truth~actually~illustrate~spot~authority~version~reference;1:proof~account~relevant~shift~expert~technology~therefore~appeal~majority~conclusion;2:bandwagon~assert~occur~expertise~tendency~distort~mislead~ever-present;2:accurate~invalid~carry weight~instead of~illustration~refer~keep/steer/stay clear (of . . . );3:straw man~logical fallacy~actual~rather than~on one’s radar~accuracy~prove~valid;3:validity~conclude~truthful~be on (one’s) guard~tend~technological~major","hsb|高一下 第 6 課":"syshort_b2_l06#1:bone~guilt~burden~following~master~suffer~disease~donation~surgery~schedule~kidney;2:marrow~leukemia~transplant~fumble~savior~obligation~ethics~morals~confess;2:alive~organ~process~donate~admit~accident~ripple~supportive;3:stand by sth~follower~(in) black and white~guilty~moral~ethic~donor~every now and then~make (one's) peace with sb~make (one’s) peace with sb","hsb|高一下 第 7 課":"syshort_b2_l07#1:trust~advance~equip~keen~hands-on~swallow~speech~force~sympathetic~professional~license;1:examine~critical~assess~patient~personality~separate~barrier~creative~essential~skill;2:stuttering~cognitive~trait~left-handed~audiology~internship~roadblock~require;2:purpose~The King's Speech~The King’s Speech~King George VI~stutter~break down sth~at least;3:speech-language pathologist~pathologist~profession~put sth into action~intern~requirement~pathology~examination;3:assessment~create~equipment~patience~separation~right-handed~Ministry of Examination","hsb|高一下 第 8 課":"syshort_b2_l08#1:hardly~attraction~barely~cracked~branch~witness~protect;1:desert~landscape~precious~morocco~satisfy~appetite~attractive;2:pulpy~spit~excrete~win-win~partnership~source~income~attract;2:herder~spread~affect~prop~dehydrated~seedling~protection~government;3:step in~argan tree~moroccan~govern~eat up sth~satisfied~satisfactory~set off~protective","hsb|高一下 第 9 課":"syshort_b2_l09#1:container~vertical~industrial~tough~harvest~declining~import~domestic~agricultural~steep;1:prevent~recycle~reduce~precisely~citizen~gap~operation~ease~address~partner;2:singapore~city-state~upward~rotary~rack~rainfall~computerize;2:irrigation~micro-sprinkler~biotechnology~rely on/upon . . .~rotate~precise~at/with the push/touch of a button;3:one by one~contain~aside from . . .~sprinkler~operate~water rationing~vertical farming;3:reduction~scale up sth~copenhagen~agriculture~industry~prevention~decline","hsb|高二上 第 1 課":"syshort_b3_l01#1:vision~access~facility~admission~equal~education~concept~remotely~resident;1:evolve~accommodate~insight~consult~distribute~route~integrate~warn~emergency;2:evolution~summary~vital~component~congested~adjust~streamline~evenly~flourish;2:enhance~prioritize~establish~educational~aid~crucial~overestimate~strategic~congestion;3:integration~remote~educate~equality~in terms of~in turn~consultant~adjustment;3:in line with~summarize~estimate~streamlined~accommodations~establishment~distribution","hsb|高二上 第 2 課":"syshort_b3_l02#1:danger~transform~journey~acquire~sacrifice~assistant~analyze~risk~conventional~capability;1:sector~security~instant~feedback~productivity~term~prompt~progress~technique;2:convention~ignore~after-school~rapidly~on-call~repetitive~interactive~identify~capable;2:embrace~assist~productive~automated~dual~cybersecurity~alarm~expectation~assistance;3:rapid~repetition~secure~around/round the clock~ever since~analysis~identification~artificial;3:artificial intelligence~intelligence~guard against sth~intelligent~level up~fire alarm~all in all","hsb|高二上 第 3 課":"syshort_b3_l03#1:involved~firm~entrance~employ~refugee~permit~relocate~praise~criticize~female;1:percentage~elect~resign~voting~impose~overcome~ultimately~potential~limitation~inspire;2:switzerland~vote~permission~activist~pursue~election~pastor~Hanna Sahlfeld-Singer~parliament~swiss~criticism;2:employment~germany~homeless~adversity~motivate~advocate~involvement~involve~committed~ongoing;3:employee~employer~motivation~speak up (for . . . )~devote . . . to . . .~ultimate~stand up for . . .~in the face of sth~pursuit~percent;3:make history~inspiration~give voice to sth~give in (to . . . )~resignation~locate~Member of Parliament~Federal Palace of Switzerland~South Africa","hsb|高二上 第 4 課":"syshort_b3_l04#1:crime~bruise~steal~forgiveness~mercy~reward~intense~scar~justice~confront;1:regain~identity~publish~theme~individual~disturb~legal~guidance~adopt~character;2:recommend~france~thought-provoking~Jean Valjean~bishop~silverware~weep;2:transformative~redemption~obstacle~forgive~gain~javert;3:french~Victor Hugo~human nature~a change for the better/worse~Les Misérables~recommendation~publisher~intensity;3:beacon~intensive~characteristic~criminal~behind bars (infml.)~behind bars~provoke~confrontation","hsb|高二上 第 5 課":"syshort_b3_l05#1:highlight~noble~indeed~fundamental~principle~compare~imbalance~bias~exist~racial;1:prejudice~tackle~engineering~material~curriculum~disadvantaged~emphasize~acceptance~encounter~indicate;2:hispanic~stereotype~existence~inclusive~unesco~worldwide~australia~incorporate~viewpoint;2:indigenous~extracurricular~disadvantage~indication~stem~comparison~measure~expose~widen;3:hold back . . .~make up sth~declare~nation~united~take sth into consideration~Universal Declaration of Human Rights~declaration~United Nations;3:unite~australian~food for thought~balance~role model~universe~exposure~universal","hsb|高二上 第 6 課":"syshort_b3_l06#1:kilometer~neighborhood~narrow~squeeze~brick~concrete~violent~nearby~amaze~gesture;1:volunteer~occupy~numerous~supply~resourceful~occasionally~imagine~fulfill~scenic;2:brazil~favela~rocinha~Rio de Janeiro~skyline~skyscraper~contrast~outsider~kombi;2:gang~generous~wealth~resource~generate~expense~occupation~amazement~at a time;3:violence~neighbor~imaginary~in return (for sth)~generosity~go beyond sth~fulfillment;3:as if/as though~imaginative~occasion~occasional~dengue fever~imagination~wealthy","hsb|高二上 第 7 課":"syshort_b3_l07#1:historical~object~globe~peculiar~terrify~illness~crisis~humanity~severe~fatal~collapse;1:confuse~confidence~faith~spiritual~comfort~flea~infect~transmit~retain~parallel;2:beak~sinister~medieval~phenomenon~feverish~global~pandemic~combat~drastic~terrified~confusion~ill;3:confident~historian~infection~transmission~the Black Death~the Middle Ages~COVID-19;3:fight off . . .~spirit~infectious~empower~historic~catch up on . . .~faithful","hsb|高二上 第 8 課":"syshort_b3_l08#1:peak~injury~reveal~swelling~stiff~western~bandage~needle~athlete;1:routine~workout~insert~muscle~suck~circulation~recovery~doubt~smooth;2:acupuncture~stimulate~relieve~discomfort~turn to . . .~cupping~swell~circulate~doubtful~competition;2:universiade~athletic~perform~circular~recover~compression~elevation~injure~shorten;3:relief~delayed onset muscle soreness~stem from sth~result in . . .~compress~elevate~speed up sth~Michael Phelps;3:make/grab/hit (the) headlines~olympic~the Olympics~performance~compete~competitive~engage in sth~at home","hsb|高二上 第 9 課":"syshort_b3_l09#1:attend~intend~director~stroke~melody~rhythm~curl~graceful~motion~form;1:elegant~blend~combination~element~visually~fascinating~audience~atmosphere~impression~privilege;2:backdrop~calligraphy~brushstroke~twirl~whirl~harmony~exceptional~trilogy~award;2:demonstrate~onstage~Cloud Gate Dance Theatre~Wild Cursive~combine~cursive~set . . . apart~at times;3:brilliant~go the extra mile (for . . .)~exception~formation~calligrapher~direction~visual;3:grace~fascinate~harmonious~direct~brilliance~intention","hsb|高二下 第 1 課":"syshort_b4_l01#1:fade~rural~generation~specialize~decade~era~manufacturing~boom~prominence;1:industrialized~dramatic~transition~modify~symbolize~alter~apprentice~workforce~physical;2:post-industrial~white-collar~update~trailer~societal~craft~category~arise~reflection~take off~start out;3:categorize~reflective~specialty~manufacture~industrialize~manufacturer~Being a Craftsman;3:blue-collar~in demand~prominent~symbolic~as a result of~transit","hsb|高二下 第 2 課":"syshort_b4_l02#1:extraordinary~sweat~assumption~discrimination~beneath~glimpse~Ronni Abergel~misunderstood~promote~journalist;1:alternatively~compassionate~flee~genuine~neglected~transformation~remarkable~dissolve~replace~undoubtedly;2:norms~disability~immigrant~journal~initially~empathy~retire;2:misunderstand~neglect~promotion~retirement~Anders Fransen~Bryan Stevenson;3:initial~remark~assume~alternative~stand out~discriminate~replacement;3:walk of life~awaken sb to sth~immigrate~empathetic~compassion~Mister Rogers","hsb|高二下 第 3 課":"syshort_b4_l03#1:bang~locker~zone~rival~stare~insult~translate~absolute~chaos;1:mighty~assign~addict~trauma~toss~aside~breeze~stride~mentor;2:blossom~sword~hatred~dare~gunshot~aggressive~ace~release~size up~size . . . up~troublemaker~shakespeare;3:voluntary~voluntary integration~the survival of the fittest~good-for-nothing~Pythagorean theorem~collect/gather dust~Anne Frank~the Holocaust;3:empathize~assignment~addicted~translation~in the air~end up . . .~end up","hsb|高二下 第 4 課":"syshort_b4_l04#1:demon~utilize~debut~subscriber~virtual~entertainer~content~adventure~dynamic~constant~comment;1:viewer~chat~popularity~notable~accessibility~companionship~bond~loyal~frequently~visa;2:notification~signal~ecosystem~span~vtuber~youtuber~avatar;2:lively~wonderland~accessible~notify~captivating~frequency;3:contents~entertain~companion~hang out (with sb)~in person~live stream~Kizuna AI;3:anime~Vox Akuma~loyalty~entertainment~subscribe~frequent","hsb|高二下 第 5 課":"syshort_b4_l05#1:invasion~document~capture~genius~stunning~invent~explosion~realization~horror~weapon;1:atomic~bomb~subjective~portray~wrestle~ethical~nuclear~audio~quote~destroyer;2:nazi~hiroshima~nagasaki~profound~hindu~consequence~ukraine;2:renewed~implication~weave~J. Robert Oppenheimer~Manhattan Project~tense~Christopher Nolan;3:renew~twists and turns~scripture~atom~destroy~explode~invade;3:stun~inventor~invention~explosive~destruction~hang over sb~Cillian Murphy","hsb|高二下 第 6 課":"syshort_b4_l06#1:mystery~clue~random~perception~spark~surrounding~attribute;1:shadow~infer~interpretation~contemplate~noticeable~theory;2:viral~perceive~controversial~comprehend~deceive~speculate~dimly~surroundings;2:concentrate~faint~blur~blurred~outline~illuminate~depict~mysterious;3:dim~concentration~interpret~surround~take sth into account~seeing is believing~comprehension~controversy","hsb|高二下 第 7 課":"syshort_b4_l07#1:desperately~mankind~vast~jungle~dominate~deadly~gas~gigantic~dragonfly~beetle;1:poisonous~kingdom~gifted~guardian~fierce~glow~biological~toxic~purify~intervene;2:armored~ohmu~wasteland~preserve~nurture~restore~conquer~convey~visionary~biology~centipede~fungus;3:Nausicaä of the Valley of the Wind~Hayao Miyazaki~mutate~desperate~poison~conquest~preservation~pay the price (for . . . );3:gasoline~unpolluted~pure~dominant~coexist~intervention~stand in one’s way","hsb|高二下 第 8 課":"syshort_b4_l08#1:specialist~abandon~detect~persistently~stray~frightened~creature~fortunately~suspect~underlying;1:intuition~timid~shelter~contentment~wag~obtain~satisfaction~misfortune~subsequent~confirm;2:meow~decode~reception~assure~intriguing~proceed~sincerely;2:woof~embarrassed~mistreat~hiss~vocalization~fright~purr;3:send out sth~detective~embarrassment~an educated guess~to begin with~frighten~persistent~fortune;3:dachshund~be met with sth~fortunate~persistence~intrigue~push (sb) for sth~embarrass~sincere","hsb|高二下 第 9 課":"syshort_b4_l09#1:bind~beloved~excerpt~acknowledge~injustice~racist~offensive~given~elsewhere~mock;1:context~undergo~minimize~labor~creation~associate~frustration~tragic~uncover~sorrow;2:extent~comprehensive~explanation~catchy~lyrics~accompany~strive~dignity;2:nevertheless~enslave~inhumane~strip sb of sth~minstrel~put on sth~blackface;3:offend~offense~racism~tragedy~New Orleans~to this day~as/so long as~association~associated~frustrate~factor in sth~acknowledgment","hsb|高二下 Review 1":"syshort_b4_r01#1:dimensional~aspire~bully~deformity~complexity;2:relatable~external~layer~narrative~navigate;3:spotlight~simultaneously~sympathy~reminder~timeless","hsb|高二下 Review 2":"syshort_b4_r02#1:endurance~commitment~defeat~cuba;2:marlin~hook~novella;3:willpower~streak~satisfying~voyage","hsb|高二下 Review 3":"syshort_b4_r03#1:appropriately~determinant~conversely~clarify;2:emoji~facilitate~foundation;3:objective~professionalism~frown~slang","hsb|高三上 第 1 課":"syshort_b5_l01#1:surge~sensation~confine~enormous~hospitality~disruption~presume~agency~undertaking;1:coordinate~attendance~array~revival~enrich~revenue~justify~venue~exert;2:massive~fabric~performer~organizer~coordinator~coordination~gross~substantial~unlock;2:enrichment~caterer~swiftonomics~endeavor~undertake~hospitable~confinement~presumption~priority;3:The Eras Tour~light rail~Taylor Swift~graphic designer~multiple~cater~multiply~multiplier effect;3:take note (of sth)~substance~in particular~tap into sth~in place~exertion~justification~graphic","hsb|高三上 第 2 課":"syshort_b5_l02#1:lighten~stroll~scent~stall~transparent~resemble~disposable~delightful~texture~bounce;1:symphony~restraint~indulge~refreshing~allowance~evoke~recall~boost~patron~pace;2:dormitory~unify~composition~beverage~tapioca~milky~distinctive;2:mandarin~collective~await~National Bubble Tea Day~refreshment~bubble tea;3:tell off sb for (doing) sth~exclaim~delight~composer~compose~cater to . . .~cut back (on sth)~ethnicity;3:distinct~ethnic~distinction~refresh~restrain~resemblance~takeout","hsb|高三上 第 3 課":"syshort_b5_l03#1:destiny~obsession~unfold~myth~immortal~divine~contempt~arrogance~indifferent~petty;1:mischievous~romance~rejection~impulse~disgusted~revenge~warrior~slay~flaw~sly;2:unpredictable~lean~laurel~greek~apollo~zeus~eros~captivated~nymph~daphne~suitor;2:vow~relentless~vulnerable~despair~peneus~enclose~depiction~succumb~eventually~emblem~relentlessly;3:cry out~vulnerability~sit back~mortal~eventual~flawless~reject~disgusting~romantic;3:disgust~flawed~mischief~arrogant~in the blink of an eye~obsess~mortality~cross paths (with sb)","hsb|高三上 第 4 課":"syshort_b5_l04#1:exhaust~exhausted~core~contemporary~guarded~colleague~trigger~outcome~lengthy~sensitivity;1:cue~subtle~invariably~scenario~align~likewise~setting~accordingly~superstition;2:hokkien~contextual~familiarity~asset~competency~superior~otherwise~peer~guard~worn out~hakka;3:exhausting~converse~invariable~facilitation~competent~read the room~(be/put oneself) in one's shoes~superiority~and so on~open the door to sth~navigation~superstitious","hsb|高三上 第 5 課":"syshort_b5_l05#1:shatter~deafening~emerge~shiver~disbelief~hoarse~haunting~spine~miner;1:nightmare~fragile~tumble~optimistic~rescue~trembling~solemnly~farewell~descent;2:cling~debris~drift~scrape~glimmer~sob~gratitude~overwhelm;2:thunderous~pitch darkness~huddle~to the core~deafen~set in~tremble;3:take over (from sth)~immerse~figure out . . .~haunt~grind to a halt~hair-raising~break through sth~pour out sth~rescuer~optimism~shattering~solemn","hsb|高三上 第 6 課":"syshort_b5_l06#1:foul~premium~coastline~exclusive~lifelong~formidable~distraction~anticipate~adverse~chef~hooked;1:inquiry~accumulate~friction~mediator~compromise~cooperate~feasible~outlook~yunlin~aquaculture~fanatic;2:glamorous~solitary~demanding~blazing~passionate~sushi~inquire~intimate~mediate~culinary;2:flexible~accumulation~distract~exclude~exclusion~anticipation~take its toll (on. . . )~take its toll~see sb through (sth);3:the pros and cons~look back (at/on sth)~back and forth~on top of sth~blaze~glamour~having said that~solitude;3:dwell~cooperative~cooperation~the United Arab Emirates~demand~the Middle East~dwell on/upon sth"};
  Object.assign(LM_JTH, /*VHSB_20261226 高職龍騰 B 版*/{"hsw|高一上 第 1 課":"lvshort_b1_l01#1:excited~perfect~however~remember~exciting~upset~fortunately;2:certainly~rest~surprised~reply~understand~surprise~let out;3:wake up~go well~behind one's back~care about~finally~final","hsw|高一上 第 2 課":"lvshort_b1_l02#1:therefore~invitation~prepare~invite~guest~originally~original~instead;2:host~enjoy~enjoyable~suddenly~happen~experience~in fact~date back to;3:show up~meaning~refer to~for example~choose~choice~come up with","hsw|高一上 第 3 課":"lvshort_b1_l03#1:lovely~view~become~describe~description~couple~disease;2:return~shocked~imagination~imagine~remove~together~shock;3:blind~because of~day after day~in detail~pass away~all the time","hsw|高一上 第 4 課":"lvshort_b1_l04#1:regular~solve~alarm~chase~amazing~solution~design;2:inventor~creative~invent~difference~different~create;3:go off~on time~oversleep~encounter~in order to~get out of~for sure","hsw|高一上 第 5 課":"lvshort_b1_l05#1:difficult~scary~scared~natural~difficulty~alone~nature;2:crowded~shelter~terrify~terrified~trouble~crowd~fall asleep~awake;3:turn around~at last~adopt~blessing~take care of~for good","hsw|高一上 第 6 課":"lvshort_b1_l06#1:complain~complaint~talent~patient~focus~patience~post~recognize;2:customer~determined~support~encouragement~success~determine~successful~encourage;3:at first~give up~such as~and so on~in the end~set up","hsw|高一下 第 1 課":"lvshort_b2_l01#1:introduce~introduction~knowledge~totally~communicate~connect~inspire~message;2:honest~hurt~ignore~relationship~disappointed~disappoint~attention;3:go through~take personally~in case~in addition~hang out~turn to~as a result","hsw|高一下 第 2 課":"lvshort_b2_l02#1:notice~normal~touched~amaze~rare~amazed~cheer~believe;2:belief~education~educate~perform~participate~agree~complete~disappear;3:more than~be made up of~be born with~confident~confidence~aim~take part in~be known as","hsw|高一下 第 3 課":"lvshort_b2_l03#1:leak~collect~collection~crack~cracked~ashamed~decide~decision;2:drip~apologize~wonderful~apology~actually~explain~explanation~certain;3:have no idea~be good at~thanks to~do a good job~flaw~once upon a time","hsw|高一下 第 4 課":"lvshort_b2_l04#1:abroad~popular~custom~unique~elder~expect~praise~expectation;2:respect~local~habit~particular~satisfying~satisfy~furthermore;3:when it comes to~traditional~for instance~tradition~on the other hand~be likely to~speaking of~now that","hsw|高一下 第 5 課":"lvshort_b2_l05#1:float~extremely~daily~international~flavor~prefer~extreme~damage;2:gradually~muscle~shrink~otherwise~wonder~bump into;3:no longer~environment~terrific~come with~due to~work out","hsw|高一下 第 6 課":"lvshort_b2_l06#1:produce~century~profitable~product~including~ideal~include~profit;2:develop~method~bitter~turn into~development~provide~protection~donate~protect;3:medical~not...at all~according to~creature~rescue~be made from~at the same time","hsw|高二上 第 1 課":"lvshort_b3_l01#1:culture~greeting~greet~skip~grab~cheek~embarrassing~valuable~embarrass~value;2:odd~cultural~gesture~vanish~schedule~panic~approach~embrace;3:first of all~get used to~except for~on the contrary~pick up~hand...over (...)","hsw|高二上 第 2 課":"lvshort_b3_l02#1:career~express~expression~entertain~entertainment~positive~inspirational~dream of~failure;2:put... into~effort~character~creation~accomplish~overcome~accomplishment~pretend~attitude;3:challenge~in addition to~hold... back~pay off~achieve~achievement~fulfill","hsw|高二上 第 3 課":"lvshort_b3_l03#1:surface~poison~properly~come along~plastic~convenience~convenient~realize;2:surround~eagerly~obviously~swallow~nutritious~eager~consume~consumer~harm~obvious~harmful;3:for a while~go away~recycle~proper~pack...up~end up","hsw|高二上 第 4 課":"lvshort_b3_l04#1:event~celebrate~celebration~opportunity~arrange~arrangement~attend~feast~program~curious;2:gathering~gather~occupy~spirit~modern~assistant~assist~hand out~exchange;3:remain~put up~open one's eyes~aspect~come about~all in all","hsw|高二上 第 5 課":"lvshort_b3_l05#1:platform~gap~announcement~recording~record~exit~passenger~rush~bother~familiar;2:from time to time~go on~emotional~emotion~announce~system~replace~previous~replacement~get over;3:belong to~get off~once more~grateful~gratitude~memory","hsw|高二上 第 6 課":"lvshort_b3_l06#1:go up~behave~signal~accident~expert~improve~safety~behavior;2:experiment~subway~ordinary~giant~musical~activity~improvement~routine;3:join in~active~be willing to~for the better~promote~lead to~promotion","hsw|高二下 第 1 課":"lvshort_b4_l01#1:horrible~limit~stare~tease~overhear~awful~hardly;2:no big deal~at least~surgery~horror~friendship~get along (with sb)~bully~in public;3:get away~make fun of~ceremony~principal~observation~observe","hsw|高二下 第 2 課":"lvshort_b4_l02#1:serve~hear of~upper~society~social~aware~awareness~throughout~industrial;2:industry~impossible~starve~research~on average~by comparison~indicate;3:spread~ask for~common~fundamental~immediately","hsw|高二下 第 3 課":"lvshort_b4_l03#1:conference~far and wide~technology~free of charge~establish~establishment~celebrity~worldwide~increasingly~increase~present~worth;2:presentation~numerous~stand for~reveal~audience~give it a try~a series of~control;3:demand~deadly~eventually","hsw|高二下 第 4 課":"lvshort_b4_l04#1:government~statement~female~annoy~annoying~discuss~discussion~reservation~reserve~threaten~threat;2:dare~equality~survive~urge~attract~attraction~take away~weapon;3:deliver~come under~persuade~from then on~call for~equal~delivery~can't help but","hsw|高二下 第 5 課":"lvshort_b4_l05#1:shortly~fault~captain~pressure~affect~condition~similar~function~moreover~decrease;2:similarly~sensitive~enable~distinguish~propose~proposal~for a start~offer;3:regardless of~keep in mind~look forward to~pleasant~needless to say~in comparison with","hsw|高二下 第 6 課":"lvshort_b4_l06#1:labor~cruel~barely~take a break~passion~pursue~afford~fate;2:passionate~devote~pursuit~fortunate~fortune~graduate~graduation~in sb.'s honor~sacrifice;3:in vain~make a name for oneself~symbol~suffer~weaken~lay down","hsw|高三上 第 1 課":"lvshort_b5_l01#1:aboard~receive~independence~independent~construct~monument~impressive~construction~impress;2:grand~symbolize~represent~freedom~display~classical~advice~creator~watch one's step;3:advise~figure out~what's more~apart from~admire~put together~recommend~feel free","hsw|高三上 第 2 課":"lvshort_b5_l02#1:strict~frighten~equipment~essential~violate~comfort~attach~remind;2:request~permit~permission~suggest~hopeful~suggestion~regret;3:struggle~be about to~dress up~concern~pass on~turn down~make a difference~costume","hsw|高三上 第 3 課":"lvshort_b5_l03#1:brand~found~ancient~related~founder~consider~relate~intention;2:clever~attractive~appealing~intend~athlete~associate~victory~performance~assume~appeal;3:look through~figure~in other words~come across~be traced back to~as for~association~quality","hsw|高三上 第 4 課":"lvshort_b5_l04#1:entire~recent~crucial~various~variety~supply~discovery~recently;2:discover~chemical~pollute~factor~contribute~maintain~contribution~reduce~pollution~resource;3:balance~exist~fall apart~depend on~in the long run~result from~cherish~deserve~pass on to","hsw|高三上 第 5 課":"lvshort_b5_l05#1:flooding~severe~flood~access~available~issue~effective~electronic~effect;2:management~manage~digital~financial~concept~install~facility~lecture~technique;3:up to~at a time~risky~shut down~result in~risk~put... to use~hardship","hsw|高三上 第 6 課":"lvshort_b5_l06#1:resident~before long~tons of~tourist~flock~tourism~community~undoubtedly~lack;2:disturb~restrict~situation~destroy~repair~impact~victim~select~accompany;3:be fed up with~kick sb. out~measure~attempt~responsible~responsibility~deal with","hsw|高三下 第 1 課":"lvshort_b6_l01#1:innovative~creativity~container~innovation~thoughtful~contain~tighten;2:bond~information~link~equip~tension~ease~tense~individual~pattern;3:pop up~seek out~addiction~addicted~go with~in real time~interaction~interact","hsw|高三下 第 2 課":"lvshort_b6_l02#1:wander~abandoned~abandon~decay~injury~stunning~injure~desert~deserted~structure~tear down;2:run into~convert~luxury~landmark~capital~necessary~electricity~undergo~decoration~decorate~combination~take on;3:the height of...~blend~necessity~preserve~combine~breathe new life into...","hsw|高三下 第 3 課":"lvshort_b6_l03#1:harvest~roughly~spoil~meanwhile~insufficient~nutrition~advantage~transportation;2:prevent~prevention~edible~efficiently~efficient~handy~eat up sth~purchase;3:to start with~account for~be to blame~put an end to sth~distribute~worthwhile~endeavor~benefit~emission","hsw|高三下 第 4 課":"lvshort_b6_l04#1:economy~vacancy~vacant~opinion~reasonable~advanced~dramatic~advance;2:vehicle~register~rate~private~privacy~reuse~production~burden~economic;3:make use of~operator~engage in sth~operate~clear up~track down~promising~cut down on"}/*VHSBe*/);
  Object.assign(LM_JTH, /*VHSA_20261226 高職龍騰 A 版*/{"hsv|高一上 第 1 課":"lwshort_b1_l01#1:perfect~reflection~reflect~awesome~mean~upset~ruin~fortunately;2:rest~certainly~certain~reply~surprise~surprised~surprising~fortunate;3:memorize~nothing but~pause~behind one's back~care about~let out…~go well~memory~wake up","hsv|高一上 第 2 課":"lwshort_b1_l02#1:guest~pleasant~host~please~consider~consideration~assign~prepare~preparation~awkward~therefore;2:fair~assignment~impressive~impress~unexpected~expect~original~originally~impression~expectation~origin;3:secret~date back (to)~in fact~enjoyable~come up with~refer to~experience~show up~invite sb. over","hsv|高一上 第 3 課":"lwshort_b1_l03#1:surgery~recovery~recover~suffer~disease~describe~couple~description~realize~encouragement~encourage;2:imagine~view~colorful~imagination~courage~return~remove~shocked~shock~shocking;3:nap~turn around~whisper~turn away~pass away~day after day~in detail~blind~try one's best","hsv|高一上 第 4 課":"lwshort_b1_l04#1:oversleep~alarm~difficult~solve~inventor~invent~brilliant~difficulty~solution~straight;2:difference~regular~silent~invention~different~promise~silence~chase~encounter;3:go off~get out of~take action~in order to~create~creativity~creative~in advance~on time","hsv|高一上 第 5 課":"lwshort_b1_l05#1:aware~otherwise~awareness~suspect~scary~suspicion~eventually~scared~scare~confirm~eventual;2:forever~exhaust~exhausted~approach~terrifying~terrified~crowd~crowded~awake~terrify~shelter;3:all of a sudden~used to~take care of~adopt~...not...anymore~at first~bless~blessing~at last~nod off","hsv|高一上 第 6 課":"lwshort_b1_l06#1:master~decide~decision~perform~performance~education~stage~last~educate~relax~relaxed~continue;2:practice~development~customer~succeed~ordinary~attitude~develop~success~international~successful~give up;3:be born into~make ends meet~be/get tired of~smooth~prove~proof~put in~pay off~over time~overcome~fulfill","hsv|高一下 第 1 課":"lwshort_b2_l01#1:relationship~satisfying~inspire~connection~satisfy~probably~satisfied;1:relate~inspiration~relation~communicate~communication~inspiring~connect;2:romance~knowledge~complete~romantic~introduce~introduction~completely~ignore~throughout~attention~focus~message;3:go through~and so on~turn to~disappoint~disappointed~disappointment~take personally;3:as a result~in addition~in case~hang out~respond~response","hsv|高一下 第 2 課":"lwshort_b2_l02#1:amazement~normal~notice~disabled~disability~amazed~amazing~amaze~cheerful~touched~cheer~touching;2:participate~intelligent~wonderful~disagree~intelligence~agree~agreement~participation~believe~belief~disappear~appear;3:confident~aim~be made up of~more than~found~foundation~set up~take part in~be born with~confidence~be known as","hsv|高一下 第 3 課":"lwshort_b2_l03#1:million~millionaire~explain~explanation~briefly~brief~argue~argument~discuss~assure~challenge;2:discussion~clear~accidentally~accident~curious~accidental~symbol~precious~curiosity~information~inform;3:be set to~leave for~belong to~attempt~be in love with~symbolize~look for~on one's way to~apparent~apparently~remain","hsv|高一下 第 4 課":"lwshort_b2_l04#1:abroad~patient~patience~local~popular~traditional~praise~custom~unique~tradition;2:shame~shameful~society~respect~elder~honor~regard;2:meaningful~meaning~social~particular~avoid~when it comes to;3:situation~appetite~for instance~reserve~on the other hand~be likely to~speaking of~now that~reservation~keep an eye out for","hsv|高一下 第 5 課":"lwshort_b2_l05#1:weight~daily~routine~extreme~environment~extremely~tend~flavor~prefer~preference~environmental;2:float~support~muscle~shrink~gradual~maintain~strength~cause~weigh~gradually~bump into;3:designer~design~come with~lack~terrific~due to~thanks to~no longer~fade~be close to","hsv|高一下 第 6 課":"lwshort_b2_l06#1:invitation~produce~product~century~contain~include~including~means~transportation~transport~ideal;2:collection~profitable~method~bitter~collect~donate~protection~donation~profit;3:medical~not...at all~rescue~creature~turn (…) into~protect~provide~at the same time~according to~be made from","hsv|高二上 第 1 課":"lwshort_b3_l01#1:valuable~holy~embrace~greeting~immediate~vanish~skip~survive;2:cultural~immediately~value~pat~schedule~gesture~grab;3:panic~fond~culture~embarrassing~embarrass~cheek~bounce","hsv|高二上 第 2 課":"lwshort_b3_l02#1:character~appearance~convey~expose~establish~achieve~identity;2:career~entertainment~entertain~effort~request~failure;3:inspirational~passion~achievement","hsv|高二上 第 3 課":"lwshort_b3_l03#1:surface~nutrition~convenient~obviously~figure~poisonous~harmful~obvious;2:nutritious~eagerly~swallow~plastic~surround~surrounding~substance~convenience;3:helpless~harm~toss~helplessly~transparent~eager~surroundings~consume","hsv|高二上 第 4 課":"lwshort_b3_l04#1:tent~pedestrian~program~highlight~exchange~vehicle~aspect;2:originate~neighborhood~gather~event~occupation~assistant;3:arrange~occupy~assist~authentic~opportunity","hsv|高二上 第 5 課":"lwshort_b3_l05#1:passenger~gap~previous~grateful~gratitude~elegantly~wonder~announcement;2:rush~bother~slightly~elegant~echo~familiarity;3:announce~warn~digital~system~replace~emotional~familiar","hsv|高二上 第 6 課":"lwshort_b3_l06#1:safety~improve~conduct~motivate~goal~behave~motivation~spark;2:escalator~experiment~enormous~positive~promotion~signal;3:activity~giant~behavior~promote~subway~appealing","hsv|高二下 第 1 課":"lwshort_b4_l01#1:costume~horror~stare~private~ceremony~horrible~mood~tease~limitation~limit~privacy~awful;2:overhear~apologize~pretend~defend~defense~defensive~incidental~hurtful~principal~incident~apology~friendship;3:make fun of~on purpose~at least~bully~in public~call sb. names~get away~make peace~observation~observe","hsv|高二下 第 2 課":"lwshort_b4_l02#1:luxurious~typically~upper~typical~sip~delightful~represent~delight~affair~spread~struggle~luxury;2:representative~laborer~function~functional~agriculture~labor~starve;2:agricultural~industry~industrial~revolutionary~revolution~restricted;3:hear of~research~by comparison~indicate~indication~ask for~restriction~as... as possible~restrict~on average~fundamental","hsv|高二下 第 3 課":"lwshort_b4_l03#1:conference~slogan~establishment~site~network~increasing~present;1:technology~presentation~networking~increasingly~seek~technological;2:numerous~celebrity~organizer~increase~organize~audience~fascination~fascinate~upload~organization~broaden~broad;3:outbreak~a series of~as well as~at present~fascinating~give it a try~fiction~demanding~fictional~stand for~demand~broaden one’s horizons","hsv|高二下 第 4 課":"lwshort_b4_l04#1:region~regional~forbid~equality~violence~politician~politics~equal~dare~urge~urgency~urgent;2:interview~annoy~annoying~unbelievable~worldwide~attractive~attraction~attract~unbelievably~threat~threaten;3:blow up~deliver~globe~policy~take away~persuade~speak out~fund~delivery~hop on","hsv|高二下 第 5 課":"lwshort_b4_l05#1:mode~captain~shortly~altitude~sensitive~similarly~similarity;1:indeed~humid~humidity~pressure~sensitivity~similar~shorten;2:blame~distinguish~conditions~affect~accurate~accuracy~accurately~distract~distraction~enable~affection~distinguished;3:for a start~keep in mind~organ~believe it or not~spray~regardless of~cuisine~propose~proposal~organic~condition~needless to say","hsv|高二下 第 6 課":"lwshort_b4_l06#1:pale~beneath~rough~remark~talented~talent~remarkable~pursue;1:fate~affordable~roughly~afford~devote~devoted~pursuit;2:passionate~professional~weaken~sacrifice~devotion~meanwhile~profession~graduate~graduation~triumph~artistic~bare;3:ambitious~ambition~make a name for oneself~dream of~in vain~take a break~barely~sob~hold back~appreciation~appreciate~lay down","hsv|高三上 第 1 課":"lwshort_b5_l01#1:aboard~immigrant~exposure~glorious~independence~independent~admire;2:enlighten~construct~classical~construction~freedom~glance~advice~immigrate;3:intimate~portion~monument~advise~recommend~magnificent","hsv|高三上 第 2 課":"lwshort_b5_l02#1:regulation~community~receive~employee~require~occasional~regret~occasionally;2:employ~equip~electronic~equipment~germ~trick~concern~violation;3:hopeful~joyful~victim~violate~remind~essential","hsv|高三上 第 3 課":"lwshort_b5_l03#1:distant~competition~victory~distance~excellence~element~relevant~intention;2:transform~magical~fragrance~athlete~association~reputation~athletic~competitor;3:respectively~excellent~brand~ancient~conquer~intend~associate","hsv|高三上 第 4 課":"lwshort_b5_l04#1:overnight~supply~nightmare~mystery~reduce~credit~pollute;2:various~factor~pollution~artificial~discovery~reduction~balance;3:evidence~demonstrate~miserable~discover~resource~deserve~variety","hsv|高三上 第 5 課":"lwshort_b5_l05#1:manage~promising~financial~facility~management~technique~effect;2:available~severe~display~accessible~risk~access~effective;3:install~architect~concept~appropriate~hardship~offer~benefit","hsv|高三上 第 6 課":"lwshort_b5_l06#1:detail~elsewhere~flock~measure~expansion~practical~considerably~litter;2:resident~impact~tourism~detailed~furthermore~considerable~disturb;3:tourist~property~expand~rent~burden~annual","hsv|高三下 第 1 課":"lwshort_b6_l01#1:interactive~innovative~acquainted~tension~acquaintance~decade~thoughtful;2:innovation~beverage~tense~link~ease~amusement~preoccupied;3:tighten~amuse~interaction~contemporary~pattern~bond~genuine","hsv|高三下 第 2 課":"lwshort_b6_l02#1:electricity~permanently~decay~stun~stunning~permanent~preserve~convert;2:generation~destination~accommodation~wander~combine~structure~abandon~abandoned;3:injure~injury~blend~nowadays~deserted~combination","hsv|高三下 第 3 課":"lwshort_b6_l03#1:rotten~efficiently~purchase~rot~emission~harvest~inadequate;2:staff~worthwhile~adequate~advantage~handy~edible~spoil;3:efficient~transit~issue~transition~excess~distribute","hsv|高三下 第 4 課":"lwshort_b6_l04#1:reasonable~charge~accomplishment~advance~insure~insurance~significantly~dramatic~eliminate;2:acquire~register~scan~maximum~operator~necessity~economy~registration;3:opinion~launch~significant~flexible~advanced~operate"}/*VHSAe*/);
  // 學測加強（只有龍騰）：大考 1–4 級扣掉國中字、龍騰課本字，照級數和常見度分到 42 課、每課 3 段（Review 沒有）
  const LM_CAPH = {"高一上 第 1 課":[["within","force","drug","military","tax","figure","data","simply","organization","condition","per"],["author","article","thus","occur","whatever","growth","loss","sex","environmental","stage","prove"],["entire","legal","cell","trial","firm","huge","employee","contain","cultural","bit","unit"]],"高一上 第 2 課":[["bar","instead","detail","whom","commercial","reality","task","shot","western","relate","southern"],["relation","effective","examine","attend","press","brain","possibility","battle","crisis","target"],["text","leadership","basis","operate","unless","folk","border","belief","religion","anyway","connection"]],"高一上 第 3 課":[["chief","wine","historical","justice","birth","eastern","expression","northern","instruction","minority","aid"],["being","obvious","prefer","internal","actual","soil","due","forth","typical","division","length"],["debt","separate","judgment","flow","liberal","tone","addition","proper","regard","musical","selection"]],"高一上 第 4 課":[["expense","brief","steel","suppose","self","description","bend","existence","discovery","pose","grand"],["tale","advance","shock","whenever","mood","peak","wire","prisoner","smooth","nearby","consideration"],["favor","weigh","wooden","absence","essay","origin","depth","wealth","shell","flat","phrase"]],"高一上 第 5 課":[["terrorism","teens","heaven","clothing","survival","found","burden","port","dialogue","aircraft","terrorist"],["tire","introduction","fate","poet","garlic","instance","poetry","chapter","rapid","examination","nerve"],["membership","delay","edition","brilliant","grain","coal","lap","beg","cloth","lens"]],"高一上 第 6 課":[["wherever","govern","shame","electrical","click","scare","protective","whoever","royal","eyebrow","policeman"],["suitable","arrow","pupil","dull","mature","appetite","countryside","lone","rocky","melody","wool"],["cafe","mug","width","gradual","camel","earring","saw","dove","biscuit","pudding","ape"]],"高一上 第 7 課":[["slipper","soybean","cocoa","fireman","password","further","gymnasium","yam","giraffe","salesperson","hippopotamus"],["security","performance","response","fund","determine","various","onto","politics","stuff","sexual","budget"],["threat","responsibility","citizen","global","original","troop","client","announce","normal","presence","previous"]],"高一上 第 8 課":[["protection","additional","editor","engage","background","native","destroy","committee","hell","democracy","studio"],["county","educational","poll","breath","organize","regional","trail","breast","union","conclusion","shadow"],["muscle","chest","emergency","zone","pilot","politician","relief","afford","attract","aside","expectation"]],"高一上 第 9 課":[["pour","stir","industrial","apart","representative","plenty","creative","approve","technical","compete"],["wrap","suspect","scholar","permit","definition","cigarette","dramatic","drag","airline","violent","chip"],["inform","portion","territory","immediate","passage","racial","quote","dust","suicide","sauce","entry"]],"高一下 第 1 課":[["boot","missile","vary","holy","twin","constant","clinic","toss","pure","inner","resist"],["assist","exhibition","mayor","bind","reasonable","preparation","jail","historian","award","snap","gang"],["label","rough","spin","portrait","bunch","react","cheek","bet","fortune","electricity","slave"]],"高一下 第 2 課":[["accurate","dirt","odd","bullet","tight","strip","lifetime","innocent","remote","raw","deck"],["pole","advanced","attractive","loose","considerable","adventure","headquarters","squeeze","imagination","stable","steady"],["leather","lawn","ongoing","owe","palm","efficient","survivor","educate","rid","scholarship","impress"]],"高一下 第 3 課":[["heel","organic","barrel","explode","handful","van","eager","motor","jet","pitch"],["pine","wander","naked","summit","lung","miracle","grocery","sake","swear","clue","acceptable"],["log","echo","pill","bare","export","fold","reliable","elbow","dose","trunk","restrict"]],"高一下 第 4 課":[["inspector","cave","ownership","drain","bacteria","outdoor","suck","leap","dump","database","tune"],["pad","spill","colony","drunk","separation","web","republic","lobby","unity","scatter","disk"],["suspicion","anxious","poster","liberty","crawl","sum","pit","teenage","guidance","oral","fist"]],"高一下 第 5 課":[["hint","peel","vanish","casual","chop","silk","steep","pint","automobile","kit","continent"],["automatic","import","cart","gasoline","jaw","rocket","bubble","sword","barn","glory","bloody"],["optimistic","unite","grin","patience","spite","grasp","tropical","jewelry","wagon","clip","tender"]],"高一下 第 6 課":[["whip","underlying","sexy","ambition","breeze","helmet","penny","alley","punch","heal","dam"],["spray","oak","ray","tag","someday","tray","wheat","weaken","ladder","jungle"],["ambassador","feather","dip","tighten","pat","weed","collar","sleeve","ash","chill","peanut"]],"高一下 第 7 課":[["similarity","palace","neat","mobile","deposit","brake","thread","tourism","screw","canyon","charm"],["clay","fare","youngster","marble","ribbon","spy","swell","timber","bulb","devil","sometime"],["spit","laundry","bore","brass","aboard","awkward","pal","inspect","knot","creator","glow"]],"高一下 第 8 課":[["rug","hopeful","advertise","shiny","junk","kidney","greenhouse","bleed","cocktail","pea","motel"],["roar","fountain","desirable","avenue","hut","bead","verse","moisture","widen","hometown","vivid"],["keyboard","microphone","magical","plug","spice","awaken","nun","mob","weep","sip","harbor"]],"高一下 第 9 課":[["dim","deed","erase","harmful","monk","cone","navy","owl","mist","gum","stool"],["robbery","gallon","maid","circus","ripe","jewel","buffalo","misery","nickname","berry","controller"],["indoor","multiply","fearful","sausage","passport","leisure","magnet","dash","bait","novelist"]],"高二上 第 1 課":[["fairy","handy","tricky","bacon","darling","temper","icy","whistle","mathematical","receipt","carriage"],["moist","postpone","inn","swift","lace","ivory","rag","splash","deepen","vacant","probable"],["scarce","coconut","dislike","hum","clown","ditch","squirrel","bud","vase","emperor","pave"]],"高二上 第 2 課":[["heap","pottery","scout","hay","beetle","wax","shovel","puppet","mankind","baggage","cheerful"],["lily","luggage","dine","hatch","pub","razor","starve","inferior","almond","dime","scrub"],["outdoors","shorten","roast","slippery","ache","parcel","wicked","tailor","expressive","carpenter","apron"]],"高二上 第 3 課":[["waterfall","litter","sting","indoors","cinema","porcelain","inventor","buzz","satisfactory","chimney","cricket"],["rotten","crane","thankful","knit","chilly","playful","tasty","cock","moth","amaze","juicy"],["scissors","shepherd","tow","doubtful","enjoyable","jelly","tutor","gamble","cupboard","wed"]],"高二上 第 4 課":[["rot","stitch","melon","anyhow","stale","farther","shampoo","grassy","penguin","subtract","rust"],["zipper","clothe","thirst","mend","housekeeper","yolk","joyful","lemonade","queer","leopard","lighthouse"],["fright","hasty","crispy","hateful","hairdresser","violet","grasshopper","necktie","dragonfly","comma","bay"]],"高二上 第 5 課":[["knight","bush","pearl","economic","site","congress","defense","agency","despite","authority","consumer"],["reform","labor","critical","refer","investigation","nuclear","researcher","insurance","communication","district","facility"],["competition","critic","procedure","construction","intelligence","context","extend","category","academic","application","lean"]],"高二上 第 6 課":[["intend","expand","proposal","prime","loan","ethnic","content","declare","outcome","contribution","capacity"],["percentage","combination","frame","conservative","association","bond","era","reference","minister","welfare","initial"],["oppose","household","resolution","invest","rural","physician","explanation","guilty","immigrant","interaction","assistance"]],"高二上 第 7 課":[["depression","spiritual","observation","priority","creation","regarding","tension","consist","preserve","participation"],["resistance","exposure","resolve","manufacturer","reduction","discipline","elsewhere","volunteer","gene","intense","retire"],["competitive","transfer","analyze","attach","championship","impose","emphasis","evaluation","digital","psychological","disorder"]],"高二上 第 8 課":[["transportation","exception","peer","immigration","recognition","recovery","publication","anxiety","convention","consultant","secure"],["apparent","suggestion","aggressive","diversity","pace","impression","negotiate","approval","criticize","conventional","disability"],["assure","arise","refugee","gear","draft","pregnant","satellite","universal","cooperation","destruction","infection"]],"高二上 第 9 課":[["cabinet","proceed","literary","virus","dispute","retain","translate","terror","revolution","reflection","telescope"],["tremendous","satisfaction","withdraw","imply","mutual","dismiss","percent","finance","diverse","relevant","offense"],["craft","intellectual","violation","defensive","funeral","profession","constitute","representation","split","partnership","vital"]],"高二下 第 1 課":[["mere","significance","vessel","distribute","fantasy","plot","divorce","athletic","slight","shade","economist"],["crack","frequency","psychologist","limitation","explosion","incredible","admission","infant","calculate","tendency"],["formation","reservation","privacy","contest","publisher","strengthen","desperate","modest","stroke","horizon","absorb"]],"高二下 第 2 課":[["motivation","restriction","sue","overlook","demonstration","blade","absolute","offensive","register","dominant","economics"],["battery","orientation","inflation","cope","dependent","instructor","comedy","civilian","devote","acid","artistic"],["distinct","portray","moderate","rhythm","identification","intensity","margin","concrete","defeat","pregnancy","occupation"]],"高二下 第 3 課":[["confusion","gallery","virtue","indication","regulate","remark","resign","surgeon","stem","continuous","sculpture"],["experimental","evident","logic","occasional","lecture","enforce","inspection","consult","possession","privilege","minimum"],["endure","freshman","enthusiasm","injure","mechanical","genuine","technological","signature","rebel","hook","bounce"]],"高二下 第 4 課":[["detective","carve","mild","identical","oxygen","opera","departure","pursuit","reluctant","blend","constitution"],["prevention","isolate","assembly","productive","popularity","dynamic","photography","realistic","abstract","romance","hardware"],["deadline","tribal","inspiration","loyalty","grief","input","merchant","accent","homeland","orbit"]],"高二下 第 5 課":[["discourage","intimate","empire","flexible","functional","instinct","ministry","instruct","cooperative","tragic","creativity"],["sympathy","isolation","workplace","ambitious","influential","translation","insert","crush","cord","tolerate","appreciation"],["workout","interfere","mill","pioneer","illustration","pasta","merit","invade","hurricane","classify","curiosity"]],"高二下 第 6 課":[["publicity","logical","equality","fame","suspicious","blink","chew","calculation","philosophical","sprinkle","tolerance"],["voluntary","fragile","exhaust","objection","overnight","graduation","drill","cottage","loyal","invention","radar"],["frown","retreat","favorable","magnetic","technician","frustrate","electronics","cue","delight","cargo","fatal"]],"高二下 第 7 課":[["manual","apology","devise","bargain","intensive","composer","rejection","faithful","fossil","clarify","neglect"],["prosperity","creep","hydrogen","remedy","philosopher","atom","offend","sympathetic","choke","tremble","mercy"],["hatred","gown","halt","chorus","revenge","witch","dusty","cane","fortunate","bin"]],"高二下 第 8 課":[["grind","registration","courtesy","systematic","correspond","murderer","atomic","portable","settler","contrary","applicant"],["renew","fireplace","summarize","noble","damp","distinguished","physicist","luxury","ashamed","thoughtful","passive"],["breed","assurance","liquor","cube","fax","embassy","facial","wit","curse","resignation","machinery"]],"高二下 第 9 課":[["shave","ignorance","amateur","repetition","stab","recreation","circulate","forecast","classification","paragraph","conductor"],["refusal","flush","accountant","nonsense","audio","complicate","revision","linen","loosen","murmur","addict"],["quilt","decoration","clash","imitate","stereo","basin","foam","bald","lobster","hose","surroundings"]],"高三上 第 1 課":[["tense","acquaintance","stripe","exaggerate","arch","maturity","marathon","sew","ferry","perfection","imaginary"],["messenger","ballet","insult","bloom","oval","mule","canoe","voyage","scoop","messy","liar"],["conquer","fetch","circular","millionaire","definite","translator","nowadays","catalogue","pest","intermediate","submarine"]],"高三上 第 2 課":[["cushion","gulf","dodge","claw","scarcely","autobiography","gratitude","ambiguous","wreck","graceful"],["eventual","diagram","ginger","furnish","giggle","respectable","ignorant","disguise","imitation","bracelet","youthful"],["constructive","accidental","fort","librarian","orphan","enlarge","plum","allowance","splendid","gigantic","aspirin"]],"高三上 第 3 課":[["capitalist","knob","wink","coarse","hawk","fasten","durable","generosity","relaxation","lousy","hesitation"],["honeymoon","jealousy","farewell","idle","socket","disappoint","prosper","memorize","misunderstand","microscope","spear"],["cruelty","stocking","congratulate","grammar","respectful","lag","diploma","enclose","intuition","gracious","overthrow"]],"高三上 第 4 課":[["cherish","mislead","persuasive","needy","timetable","quotation","bankrupt","autograph","raisin","interruption","vegetarian"],["flea","tolerant","rainfall","dread","syllable","handwriting","clumsy","singular","idol","shady","broom"],["bandage","hasten","tickle","twig","persuasion","robber","horrify","rusty","statistic","parachute","pessimistic"]],"高三上 第 5 課":[["troublesome","obedience","flatter","pickle","continual","broke","rhyme","scold","vacancy","aquarium","misfortune"],["lecturer","admirable","dynasty","skyscraper","yawn","kettle","informative","refund","burglar","quarrel"],["economical","timid","hive","measurable","lengthen","converse","coward","beggar","riddle","elastic","mischief"]],"高三上 第 6 課":[["modesty","fluent","plumber","overcoat","idiom","cunning","calorie","postage","tortoise","haste","spade"],["habitual","agreeable","crunchy","hush","immigrate","lawful","dew","diligence","consequent","pronunciation","tolerable"],["lifeguard","sightseeing","peep","defensible","earphone","grammatical","frost","waken","bridegroom","graph","telegraph"]]};
  // 龍騰以外四個版本每課的文法（12-25 逐課核對過；沒把握的課不在表裡＝那一課沒有文法站）
  const LM_GRH = {"hsa|高一上 第 1 課":["g10a_rel"],"hsa|高一上 第 2 課":["g10a_link"],"hsa|高一上 第 3 課":["g10b_hadpp"],"hsa|高一上 第 4 課":["g10a_that","g10a_wh"],"hsa|高一上 第 5 課":["g10b_asas","g8b_comp"],"hsa|高一上 第 6 課":["g10b_keep"],"hsa|高一上 第 7 課":["g10a_whto"],"hsa|高一上 第 8 課":["g10b_sense"],"hsa|高一上 第 9 課":["g10a_make","g10a_havepp"],"hsa|高一上 第 10 課":["g10b_reduced"],"hsa|高一下 第 1 課":["g10b_other"],"hsa|高一下 第 2 課":["g10a_rel"],"hsa|高一下 第 3 課":["g10b_nomatter"],"hsa|高一下 第 4 課":["g10b_where"],"hsa|高一下 第 6 課":["g10b_keep"],"hsa|高一下 第 7 課":["g10b_ptcfront","g10a_ptc"],"hsa|高一下 第 8 課":["g11b_if2"],"hsa|高一下 第 10 課":["g10b_whether"],"hsa|高二上 第 1 課":["g10a_themore"],"hsa|高二上 第 2 課":["g11b_essential"],"hsa|高二上 第 3 課":["g10a_cleft"],"hsa|高二上 第 4 課":["g12a_whoever","g10b_nomatter"],"hsa|高二上 第 5 課":["g11b_if3"],"hsa|高二上 第 6 課":["g11a_findit"],"hsa|高二上 第 8 課":["g11b_musthave"],"hsa|高二上 第 9 課":["g10b_said"],"hsa|高二上 第 10 課":["g11b_suggest"],"hsa|高二下 第 2 課":["g11b_asconc"],"hsa|高二下 第 3 課":["g11a_neverinv"],"hsa|高二下 第 4 課":["g11a_bytime"],"hsa|高二下 第 5 課":["g11b_xtimes"],"hsa|高二下 第 7 課":["g10b_keep"],"hsa|高三上 第 1 課":["g10b_keep","g10b_sense"],"hsa|高三上 第 2 課":["g11b_if2","g11b_if3"],"hsa|高三上 第 3 課":["g10a_rel"],"hsa|高三上 第 4 課":["g10b_despite","g10b_nomatter"],"hsa|高三上 第 5 課":["g10a_rel","g12a_whoever","g10b_where"],"hsa|高三上 第 6 課":["g10b_reduced","g10b_ptcfront","g10a_ptc"],"hsb|高一上 第 1 課":["g10b_hadpp"],"hsb|高一上 第 2 課":["g10b_sense"],"hsb|高一上 第 3 課":["g10b_keep"],"hsb|高一上 第 4 課":["g10a_rel"],"hsb|高一上 第 5 課":["g10b_asas"],"hsb|高一上 第 6 課":["g10a_wh","g10b_whether"],"hsb|高一上 第 8 課":["g8b_comp"],"hsb|高一上 第 9 課":["g10b_reduced"],"hsb|高一下 第 1 課":["g10b_where"],"hsb|高一下 第 2 課":["g10b_with"],"hsb|高一下 第 3 課":["g10b_other"],"hsb|高一下 第 4 課":["g10a_make","g10a_havepp"],"hsb|高一下 第 5 課":["g10a_cleft"],"hsb|高一下 第 6 課":["g10a_ptc"],"hsb|高一下 第 7 課":["g11b_essential"],"hsb|高一下 第 9 課":["g10b_ptcfront"],"hsb|高二上 第 1 課":["g11a_seems","g11b_seemhave"],"hsb|高二上 第 2 課":["g10a_wh","g10b_whether"],"hsb|高二上 第 3 課":["g10b_allwhat"],"hsb|高二上 第 4 課":["g10a_that"],"hsb|高二上 第 5 課":["g11b_if2"],"hsb|高二上 第 6 課":["g11a_findit"],"hsb|高二上 第 7 課":["g12a_whoever"],"hsb|高二上 第 8 課":["g9b_agree"],"hsb|高二上 第 9 課":["g11a_factthat"],"hsb|高二下 第 1 課":["g8b_comp2"],"hsb|高二下 第 2 課":["g10a_themore"],"hsb|高二下 第 3 課":["g11b_musthave"],"hsb|高二下 第 4 課":["g11a_hightime"],"hsb|高二下 第 5 課":["g10b_said"],"hsb|高二下 第 6 課":["g11a_neverinv"],"hsb|高二下 第 7 課":["g10b_nomatter","g12a_whoever"],"hsb|高二下 第 8 課":["g11b_if3"],"hsb|高三上 第 1 課":["g11b_xtimes"],"hsb|高三上 第 2 課":["g11b_notuntilinv"],"hsb|高三上 第 5 課":["g12a_asif"],"hsb|高三上 第 6 課":["g11a_ofwhich"],"hsj|高一上 第 1 課":["g10a_itto","g10a_because"],"hsj|高一上 第 2 課":["g10b_sense","g10a_suchthat"],"hsj|高一上 第 3 課":["g8b_if"],"hsj|高一上 第 4 課":["g10a_rel"],"hsj|高一上 第 5 課":["g10b_hadpp"],"hsj|高一上 第 6 課":["g10b_asas"],"hsj|高一上 第 7 課":["g10b_reduced","g10a_wh","g10a_whto"],"hsj|高一上 第 8 課":["g10a_wh","g10b_whether","g10b_whichcl"],"hsj|高一上 第 9 課":["g10a_ptc","g10a_cleft"],"hsj|高一下 第 2 課":["g10b_keep","g11a_thatof"],"hsj|高一下 第 3 課":["g11a_neither","g11a_notonly"],"hsj|高一下 第 4 課":["g9b_agree","g11a_hightime"],"hsj|高一下 第 6 課":["g11a_until"],"hsj|高一下 第 7 課":["g11b_musthave"],"hsj|高一下 第 8 課":["g10b_other","g10b_where"],"hsj|高一下 第 9 課":["g12a_cadj","g10a_suchthat","g10a_sothat"],"hsj|高一下 第 10 課":["g12a_cadj","g8b_comp"],"hsj|高二上 第 1 課":["g10b_with"],"hsj|高二上 第 2 課":["g10a_cleft"],"hsj|高二上 第 3 課":["g11b_if2","g11b_musthave"],"hsj|高二上 第 4 課":["g11b_suggest"],"hsj|高二上 第 5 課":["g11a_factthat"],"hsj|高二上 第 6 課":["g12a_whoever","g10b_nomatter","g10b_trouble"],"hsj|高二上 第 7 課":["g11b_if3"],"hsj|高二上 第 8 課":["g11a_ofwhich"],"hsj|高二上 第 9 課":["g10b_itthat"],"hsj|高二上 第 10 課":["g10a_pass"],"hsj|高二下 第 1 課":["g11a_wasntuntil","g10a_wh"],"hsj|高二下 第 2 課":["g11b_notuntilinv","g12a_cadj"],"hsj|高二下 第 3 課":["g10b_upon","g10b_with"],"hsj|高二下 第 4 課":["g11a_bytime","g10a_rel"],"hsj|高二下 第 5 課":["g10a_make","g10a_havepp"],"hsj|高二下 第 6 課":["g11b_asconc"],"hsj|高二下 第 7 課":["g11a_findit","g12a_asif"],"hsj|高二下 第 8 課":["g11a_neverinv","g10b_said"],"hsj|高二下 第 9 課":["g11a_nowithout","g11a_canthelp"],"hsj|高二下 第 10 課":["g11b_butfor"],"hsj|高三上 第 1 課":["g11a_neverinv","g11b_notuntilinv","g11b_onlyinv"],"hsj|高三上 第 2 課":["g12a_cadj"],"hsj|高三上 第 3 課":["g10b_ptcfront","g10a_ptc"],"hsj|高三上 第 4 課":["g11b_if2","g11b_if3"],"hsj|高三上 第 5 課":["g10a_cleft","g10b_allwhat"],"hst|高一上 第 1 課":["g7b_pres","g7b_past","g8a_will"],"hst|高一上 第 2 課":["g8b_link","g7a_ing"],"hst|高一上 第 3 課":["g10a_link","g8a_when"],"hst|高一上 第 4 課":["g10a_pass"],"hst|高一上 第 5 課":["g8a_give","g11a_notonly"],"hst|高一上 第 6 課":["g8a_itto","g7a_imp"],"hst|高一下 第 1 課":["g10a_itto","g8b_comp"],"hst|高一下 第 2 課":["g10a_that","g10b_sense"],"hst|高一下 第 3 課":["g10a_make","g8b_if"],"hst|高一下 第 4 課":["g10a_suchthat","g9a_rel"],"hst|高一下 第 5 課":["g9a_relo","g10a_suchthat"],"hst|高一下 第 6 課":["g8b_sup","g10a_perf"],"hst|高二上 第 1 課":["g10b_where"],"hst|高二上 第 2 課":["g10a_because","g10a_rel"],"hst|高二上 第 3 課":["g10b_other","g10a_wh"],"hst|高二上 第 4 課":["g10a_whto","g10b_other"],"hst|高二上 第 5 課":["g11b_if2","g10a_havepp"],"hst|高二上 第 6 課":["g8a_spend","g10b_hadpp"],"hst|高二下 第 1 課":["g11a_seems","g10b_allwhat"],"hst|高二下 第 2 課":["g10a_ptc"],"hst|高二下 第 3 課":["g10a_sothat","g10b_ptcfront"],"hst|高二下 第 4 課":["g10b_reduced"],"hst|高二下 第 5 課":["g10a_cleft"],"hst|高二下 第 6 課":["g11a_until","g10b_said"],"hst|高三上 第 1 課":["g10b_reduced","g11a_factthat"],"hst|高三上 第 2 課":["g10b_trouble","g10b_itthat"],"hst|高三上 第 3 課":["g10b_keep","g11b_musthave"],"hst|高三上 第 4 課":["g10b_nomatter"],"hst|高三上 第 6 課":["g11a_findit","g10a_themore"]};
  Object.assign(LM_GRH, /*VHSBg*/{"hsw|高一上 第 1 課":["g7b_pres","g7b_past","g8a_will"],"hsw|高一上 第 2 課":["g8b_if","g10a_link"],"hsw|高一上 第 3 課":["g7a_ing","g8a_pastprog","g8a_give"],"hsw|高一上 第 4 課":["g10a_pass","g10b_other"],"hsw|高一上 第 5 課":["g8a_itto","g10b_trouble"],"hsw|高一上 第 6 課":["g11a_notonly","g8b_cause"],"hsw|高一下 第 1 課":["g10a_perf","g10a_itto"],"hsw|高一下 第 2 課":["g10a_make","g10a_rel"],"hsw|高一下 第 3 課":["g10a_wh","g9a_relo"],"hsw|高一下 第 4 課":["g8b_sup","g8b_comp","g10a_while"],"hsw|高一下 第 5 課":["g10a_suchthat","g10b_whether"],"hsw|高一下 第 6 課":["g10b_said","g10b_asas"],"hsw|高二上 第 1 課":["g10a_ptc","g10b_allwhat"],"hsw|高二上 第 2 課":["g10a_sothat","g10b_despite"],"hsw|高二上 第 3 課":["g10a_rel"],"hsw|高二上 第 4 課":["g10b_sense","g10b_hadpp"],"hsw|高二上 第 5 課":["g10b_ptcfront","g10b_other"],"hsw|高二上 第 6 課":["g10a_cleft"],"hsw|高二下 第 1 課":["g10b_upon","g11b_if2"],"hsw|高二下 第 2 課":["g11a_findit"],"hsw|高二下 第 3 課":["g11a_until","g11b_suggest"],"hsw|高二下 第 4 課":["g10b_reduced","g10b_where"],"hsw|高二下 第 5 課":["g10b_keep","g10b_nomatter"],"hsw|高二下 第 6 課":["g11a_hightime","g11a_neverinv"],"hsw|高三上 第 1 課":["g11a_factthat","g10a_wh"],"hsw|高三上 第 2 課":["g10b_sense","g11b_essential"],"hsw|高三上 第 3 課":["g9a_relo","g12a_asif"],"hsw|高三上 第 4 課":["g10b_reduced","g10a_whto"],"hsw|高三上 第 5 課":["g10b_with","g10b_where"],"hsw|高三上 第 6 課":["g10a_themore","g10b_hadpp"],"hsw|高三下 第 1 課":["g11a_canthelp","g10a_suchthat"],"hsw|高三下 第 2 課":["g10a_itto","g11b_if3"],"hsw|高三下 第 3 課":["g12a_whoever","g11b_musthave"],"hsw|高三下 第 4 課":["g11a_rather","g10b_ptcfront"]}/*VHSBge*/);
  Object.assign(LM_GRH, /*VHSAg*/{"hsv|高一上 第 1 課":["g7b_pres","g7b_past","g8a_will"],"hsv|高一上 第 2 課":["g8b_if","g10a_link"],"hsv|高一上 第 3 課":["g7a_ing","g8a_pastprog","g8a_give"],"hsv|高一上 第 4 課":["g10a_rel","g10a_pass","g10b_other"],"hsv|高一上 第 5 課":["g8a_itto","g10b_trouble"],"hsv|高一上 第 6 課":["g11a_notonly","g10a_make"],"hsv|高一下 第 1 課":["g8a_itto","g10a_perf"],"hsv|高一下 第 2 課":["g8b_cause","g10a_rel"],"hsv|高一下 第 3 課":["g9a_relo","g10a_wh"],"hsv|高一下 第 4 課":["g10a_while","g8b_comp","g8b_sup"],"hsv|高一下 第 5 課":["g10a_suchthat","g10b_whether"],"hsv|高一下 第 6 課":["g10b_said","g10b_asas"],"hsv|高二上 第 1 課":["g10b_ptcfront","g10b_allwhat"],"hsv|高二上 第 2 課":["g10b_despite","g10a_sothat"],"hsv|高二上 第 3 課":["g10b_whichcl"],"hsv|高二上 第 4 課":["g10b_sense","g10b_hadpp"],"hsv|高二上 第 5 課":["g10b_other","g10b_ptcfront"],"hsv|高二上 第 6 課":["g10a_cleft"],"hsv|高二下 第 1 課":["g10b_upon","g11b_if2"],"hsv|高二下 第 2 課":["g11b_musthave","g11a_findit"],"hsv|高二下 第 3 課":["g11a_until","g11b_suggest"],"hsv|高二下 第 4 課":["g10b_reduced","g11a_factthat"],"hsv|高二下 第 5 課":["g10b_nomatter"],"hsv|高二下 第 6 課":["g11a_neverinv","g11a_hightime"],"hsv|高三上 第 1 課":["g10a_wh","g11a_factthat"],"hsv|高三上 第 2 課":["g10b_sense","g11b_essential"],"hsv|高三上 第 3 課":["g10b_whichcl","g12a_asif"],"hsv|高三上 第 4 課":["g10b_reduced","g10a_whto"],"hsv|高三上 第 5 課":["g10b_where","g10b_with"],"hsv|高三上 第 6 課":["g10b_hadpp","g10a_themore"],"hsv|高三下 第 1 課":["g10a_suchthat","g11a_canthelp"],"hsv|高三下 第 2 課":["g10a_itto","g11b_if3"],"hsv|高三下 第 3 課":["g10b_nomatter","g11b_musthave"],"hsv|高三下 第 4 課":["g10b_ptcfront","g11a_rather"]}/*VHSAge*/);
  const lmCx = (d, l) => (d === 'hsg' ? LM_CAPH[l] : /^jh/.test(d) ? LM_CAPX[l] : null);
  const lmCxNm = d => (d === 'hsg' ? '學測加強' : '會考加強');
  // 短文編號 → 檔案：國中 h7a_l01 在 anim/，高中 ltshort_b1_l01 在 hs/
  const lmStHs = id => /short_/.test(id), lmStCh = id => (lmStHs(id) ? id : 'anim_' + id), lmStDir = id => (lmStHs(id) ? 'hs' : 'anim');
  const _jt = {}, lmRe = R => +(R || {}).r >= Date.UTC(2026, 11, 24, 16);   // lmRe：新路線上線以後才按「再走一次」的；以前重走過的課照樣算走完
  function lmJT(d, l) {
    const k = d + '|' + l; if (k in _jt) return _jt[k];
    if (LM_JTH[k]) { const x = LM_JTH[k], h = x.indexOf('#'); return (_jt[k] = { v: false, D: 3, id: x.slice(0, h), g: x.slice(h + 1).split(';').map(y => [+y[0], y.slice(2).split('~')]) }); }
    const t = LM_JT[k]; if (!t) return (_jt[k] = null);
    const h = t.indexOf('#'), g = t.slice(h + 1).split(';').map(x => { const i = x.indexOf(':'), a = x[0] === '+'; return [+x.slice(a ? 1 : 0, i), x.slice(i + 1).split('/'), a]; });   // H9MAP_20261226：+＝課本後來補的字，自己一組
    return (_jt[k] = { v: t[0] === 'v', D: +t.slice(0, h).replace('v', ''), g, id: { jhh: 'h', jhk: 'k', jhn: 'n' }[d] + ('七八九'.indexOf(l[0]) + 7) + (l[1] === '上' ? 'a' : 'b') + '_l' + String(+l.replace(/\D/g, '')).padStart(2, '0') });
  }
  // 已經照以前的分組背到一半的課：走完以前都照舊的分組和路線（單字打過的勾才對得到同一批字）；影片課的分組沒有變，不用
  function lmOldWay(s, d, l) {
    const t = lmJT(d, l), r = t && !t.v && ((s.lmap || {}).L || {})[d + '|' + l]; if (!r || (r.fin && !(+r.r > +r.fin))) return false;   // 走完又重走到一半的也照舊
    const k = Object.keys(r.s || {}); return k.some(x => /^word\d+$/.test(x)) && !k.some(x => /^stw/.test(x));
  }
  const lmExsKey = (d, l) => { const M = String(l).match(/^([七八九])([上下]) 第 (\d+) 課$/); return M ? `${d === 'jhh' ? 'h' : d === 'jhn' ? 'n' : 'k'}${'七八九'.indexOf(M[1]) + 7}${M[2] === '上' ? 'a' : 'b'}-${String(M[3]).padStart(2, '0')}` : ''; };
  // 選擇題的干擾選項：生字庫加過的字；不夠（新帳號、剛開始背）就從現在的字庫補（2026-12-21 使用者：國中中翻英只有一個選項）
  /* 歧視字（2026-12-22 使用者：「因為是教學，不用刪，說明這是不好的字」）：龍騰課本有這兩個字。
     閃卡和看英選中照樣出現，中文旁邊加 ⚠ 說明；其他題型（中翻英、拼字、聽寫、遊戲、錯題重作）都跳過，不用念出來或打出來；也不當別的題目的選項；閃卡不拼字母 */
  const BADW = {
    nigger: '⚠ 極度侮辱黑人的字。課文出現是在反映歷史，看懂就好，絕對不要說出口或寫給別人。現在要說 Black、Black people 或 African American。',
    negro: '⚠ 過時的舊稱，現在說會冒犯人。課文出現是在反映歷史，看懂就好。現在要說 Black、Black people 或 African American。',
  };
  const badW = w => !!(w && BADW[String(w.w || '').toLowerCase()]);
  function optPool(n = 300) {
    const a = allW().filter(w => w.added && w.zh && !badW(w));
    if (a.length >= 40) return a;
    const seen = new Set(a.map(w => w.w));
    const dk = localStorage.getItem('cnnDeck') || '', rest = allP().filter(w => w.zh && !seen.has(w.w) && !badW(w));
    const same = rest.filter(w => w.deck === dk);   // 先用同一個字庫的字（國中就出國中的字）
    return a.concat(shuffleArr(same.length >= 40 ? same : rest).slice(0, n));
  }
  const shuffleArr = arr => { const b = arr.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

  /* ---------- 單字修正表（2026-12-21 使用者：用自己的帳號在網頁上修單字，不用靠電腦版） ----------
     雲端 /wordfix：{ t, fix: { 字: { zh, pos, ex, exzh, kk, t, by } } }，只有管理員能寫，所有人都會讀。
     這台存一份（localStorage），開網頁先套上，再問雲端有沒有新的（since＝上次的 t）。
     直接改在字的資料上（單字王 words.js、CNN、各字庫），原本的值記在 WFO，改回原本的時候還原。
     例句改了：原本的例句錄音不對了，就不播。內容當成文字：< > " & 換成全形，不會變成網頁的標籤。 */
  const WF_API = 'https://jhvocab-pron.s41335.workers.dev/wordfix', WF_K = 'cnr-wordfix', WF_F = ['zh', 'pos', 'ex', 'exzh', 'kk'];
  const WF_N = { zh: '中文', pos: '詞性', ex: '例句（英文）', exzh: '例句（中文）', kk: 'KK 音標' };
  const wfSafe = v => String(v ?? '').replace(/[<>"&]/g, c => ({ '<': '＜', '>': '＞', '"': '＂', '&': '＆' }[c]));
  let WF = { t: 0, fix: {} }, WFV = 1, wfLast = 0;
  try { const c = JSON.parse(localStorage.getItem(WF_K) || 'null'); if (c && c.fix && typeof c.fix === 'object') WF = { t: +c.t || 0, fix: c.fix }; } catch (e) { /* */ }
  const WFO = new WeakMap(), WFA = new WeakMap();   // 字的物件 → 原本的值；陣列 → 套到第幾版
  function wfO(o, k) { const g = WFO.get(o); return g && k in g ? g[k] : o[k]; }   // 原本的值
  function wfArr(arr) {
    if (!Array.isArray(arr) || WFA.get(arr) === WFV) return false;
    WFA.set(arr, WFV);
    for (const o of arr) {
      if (!o || typeof o !== 'object') continue;
      const g = WFO.get(o);
      if (g) { for (const [k, v] of Object.entries(g)) { if (v === undefined) delete o[k]; else o[k] = v; } WFO.delete(o); }
      const f = typeof o.w === 'string' && Object.prototype.hasOwnProperty.call(WF.fix, o.w) ? WF.fix[o.w] : null;
      if (!f || typeof f !== 'object') continue;
      const keep = {};
      for (const k of WF_F) if (typeof f[k] === 'string' && f[k] !== '') { keep[k] = o[k]; o[k] = wfSafe(f[k]); }
      if ('ex' in keep) { keep.ax = o.ax; keep._nax = o._nax; o.ax = ''; o._nax = 1; }
      if (Object.keys(keep).length) WFO.set(o, keep);
    }
    return true;
  }
  function wfAll() {
    let ch = false;
    for (const a of [window.WORDS, window.EXTRA_WORDS, window.CNN && window.CNN.words]) if (wfArr(a)) ch = true;
    for (const d of Object.values((window.CNN && window.CNN.decks) || {})) if (d && wfArr(d.words)) ch = true;
    if (ch) { _dw = null; _aw = null; _ap = null; }
    return ch;
  }
  function wfTake(fixIn, t, full) {   // 合併雲端給的修正：欄位是 "" 就是改回原本的；full＝雲端整份表（since=0），整份換掉
    const fix = full ? {} : { ...WF.fix };
    let n = 0;
    for (const [w, v] of Object.entries(fixIn || {})) {
      if (!v || typeof v !== 'object') continue;
      const o = { ...(fix[w] || {}) };
      for (const k of WF_F) if (k in v) { if (typeof v[k] === 'string' && v[k] !== '') o[k] = v[k]; else delete o[k]; }
      if (v.t) o.t = +v.t || 0;
      if (WF_F.some(k => o[k])) fix[w] = o; else delete fix[w];
      n++;
    }
    const nt = Math.max(+t || 0, WF.t || 0);
    if (!n && nt === WF.t && !(full && Object.keys(WF.fix).length)) return false;
    WF = { t: nt, fix }; WFV++;
    try { localStorage.setItem(WF_K, JSON.stringify(WF)); } catch (e) { /* */ }
    wfAll();
    return true;
  }
  function wfPull() {
    if (Date.now() - wfLast < 60000) return Promise.resolve(false);   // 雲端本來就快取 60 秒
    wfLast = Date.now();
    const since = WF.t || 0;
    return fetch(WF_API + '?since=' + since).then(r => (r.ok ? r.json() : null))
      .then(j => (j && j.fix && typeof j.fix === 'object' ? wfTake(j.fix, j.t, !since) : false)).catch(() => false);
  }
  DECKS();   // 先用單字王的資料補好國中字庫的中文、音標，再套修正表（改回原本時才還原得回來）
  setTimeout(wfPull, 0);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wfPull(); });
  // 管理員的 ✏：改中文、詞性、例句、音標，寫進雲端（所有人都看得到）
  function wfEdit(w, done) {
    const acc = cvAcc();
    if (!acc) return alert('請先登入管理員的代號。');
    const old = document.getElementById('wfEd'); if (old) old.remove();
    const ov = document.createElement('div'); ov.id = 'wfEd';
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:12px';
    const bx = document.createElement('div');
    bx.style.cssText = 'background:#fff;color:#1d2433;border-radius:14px;padding:14px 16px;width:min(520px,100%);max-height:92vh;overflow:auto;box-shadow:0 8px 30px rgba(0,0,0,.3)';
    const h = document.createElement('h3'); h.style.margin = '0 0 4px'; h.textContent = `✏️ 修正「${w.w}」`;
    const p = document.createElement('p'); p.style.cssText = 'margin:0 0 10px;font-size:13px;color:#667';
    p.textContent = '存了之後所有人下次打開就看得到（最多約 1 分鐘）。清空一格＝那一格改回原本的。';
    bx.append(h, p);
    const src = allW().find(x => x.w === w.w) || w;   // 現在顯示的值（已套修正）
    const cur = (WF.fix[w.w] || {});
    const inp = {};
    for (const k of WF_F) {
      const lb = document.createElement('label'); lb.style.cssText = 'display:block;margin:6px 0 2px;font-weight:600;font-size:14px';
      lb.textContent = WF_N[k] + (cur[k] ? '（已修正過）' : '');
      const el = document.createElement(k === 'ex' || k === 'exzh' ? 'textarea' : 'input');
      el.style.cssText = 'width:100%;box-sizing:border-box;font-size:16px;padding:6px 8px;border:1px solid #c8cdd8;border-radius:8px';
      if (el.tagName === 'TEXTAREA') el.rows = 3;
      el.maxLength = 300;
      el.value = cur[k] || src[k] || '';
      el.placeholder = '（空白＝原本的）';
      inp[k] = el; bx.append(lb, el);
    }
    const msg = document.createElement('p'); msg.style.cssText = 'margin:8px 0 0;font-size:14px;color:#c0392b;min-height:1em';
    const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:10px;flex-wrap:wrap';
    const bAll = document.createElement('button'); bAll.className = 'btn'; bAll.textContent = '全部改回原本的';
    const bNo = document.createElement('button'); bNo.className = 'btn'; bNo.textContent = '取消';
    const bOk = document.createElement('button'); bOk.className = 'btn primary'; bOk.textContent = '儲存';
    row.append(bAll, bNo, bOk); bx.append(msg, row); ov.append(bx); document.body.append(ov);
    const close = () => ov.remove();
    bNo.onclick = close;
    ov.onclick = e => { if (e.target === ov) close(); };
    const send = async (body, local) => {
      bOk.disabled = bAll.disabled = true; msg.style.color = '#667'; msg.textContent = '存到雲端中…';
      try {
        const r = await fetch(WF_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, id: acc.id, pw: acc.pw }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) {
          msg.style.color = '#c0392b';
          msg.textContent = r.status === 401 ? '密碼不對，請重新登入。' : r.status === 403 ? '這個代號不是管理員，不能改。' : '沒存成功：' + (j.error || r.status) + (j.field ? '（' + (WF_N[j.field] || j.field) + '）' : '');
          bOk.disabled = bAll.disabled = false; return;
        }
        wfTake({ [w.w]: { ...local, t: j.t } }, 0);   // 這台馬上套上（不改 WF.t：下次照樣從上次的時間問雲端）
        const s = load(); if (s.zhm && s.zhm[w.w] && s.zhm[w.w][0]) { s.zhm[w.w] = ['', Date.now()]; save(s); }   // 自己的翻譯讓位給修正表
        close(); if (done) done();
        toast('已存到雲端，所有人都會看到');
      } catch (e) { msg.style.color = '#c0392b'; msg.textContent = '連不上雲端，請稍後再試。'; bOk.disabled = bAll.disabled = false; }
    };
    bOk.onclick = () => {
      const set = {}, local = {};
      for (const k of WF_F) {
        const v = inp[k].value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
        const orig = cur[k] ? null : (src[k] || '');   // 沒修正過：跟現在一樣就不送
        if (orig !== null && (v === orig || v === '')) continue;
        if (cur[k] && v === cur[k]) continue;
        set[k] = v; local[k] = v;   // "" ＝改回原本的
      }
      if (!Object.keys(set).length) return close();
      send({ act: 'put', w: w.w, set }, local);
    };
    bAll.onclick = () => {
      if (!WF.fix[w.w]) return close();
      if (!confirm(`「${w.w}」的修正全部拿掉，改回原本的？`)) return;
      const local = {}; for (const k of WF_F) local[k] = '';
      send({ act: 'del', w: w.w }, local);
    };
  }
  // TFBSEG_20261227 tfb：每課照小說的組（tfn3 segs）固定每 10 個一組；認得的字拿掉後那組變少，不從下一組補；整組都認得就不顯示，其他組的編號不變
  function tfbSegGroups(dws, p, byW, kn) {
    const out = [], L = [];
    for (const x of dws) { const k = x.les || ''; if (!L.length || L[L.length - 1][0] !== k) L.push([k, []]); L[L.length - 1][1].push(x); }
    for (const [k, xs] of L) {
      const gs = [];
      const sz = ((DECKS().tfb || {}).sg || {})[k] || [];   // TFBSG_20261227 每天幾個字照地圖（cnn.js decks.tfb.sg），沒寫就是 10
      for (let i = 0, g = 0; i < xs.length; i += (sz[g] || SIZE), g++) {
        const ids = [...new Set(xs.slice(i, i + (sz[g] || SIZE)).filter(x => byW.get(x.w) && !kn[x.w]).map(x => byW.get(x.w).id))];
        if (ids.length) gs.push([g, ids]);
      }
      const b = { all: true, deck: 'tfb', jh: true, les: k, n: gs.length };
      gs.forEach(([g, ids], j) => { const newIds = ids.filter(id => !p.seen.has(id)); out.push({ b, g, gF: j === 0, gL: j === gs.length - 1, ids, newIds, isNew: newIds.length > 0, learned: !newIds.length, dueToday: ids.some(id => p.dueIds.has(id)), done: false }); });
    }
    return out;
  }
  // TFBKN_20261227 托福・另一個林雨安（tfb）：托福字庫篩字按「認得」的字，在這裡也算認得（只讀合併，不寫進任何一份 known、不改存檔格式）
  function deckKn(s, did, dws) {
    const D = (s || load()).decks || {}, own = (D[did] || {}).known || {};
    if (did !== 'tfb') return own;
    const t = (D.toefl || {}).known || {}, inD = new Set((dws || []).map(x => x.w)), out = { ...own };
    for (const k of Object.keys(t)) if (inD.has(k) && !out[k]) out[k] = t[k];
    return out;
  }
  function allP() {
    const aw = allW(), dk0 = localStorage.getItem('cnnDeck') || '', dk = dk0 + '|' + _dkP;   // FX7_DKL_20261226（dk0：原本的字庫，給下面 id 那行用）
    if (_ap && _apW === aw && _apK === dk) return _ap;
    const have = new Set(aw.map(w => w.w)), out = aw.slice();
    for (const [did, d] of deckList()) {
      if (!isFix(did)) continue;
      for (const x of d.words || []) {
        if (have.has(x.w)) continue;
        have.add(x.w);
        const dw = deckWord(x.w) || { au: '', ax: '', j: x.j || 0 };
        let w = { id: x.id === 26592 && !wcDecks && dk0 !== 'jhn' ? 16063 : x.id, w: x.w, kk: x.kk, pos: x.pos || '', zh: x.zh, ex: x.ex || '', exzh: x.exzh || '', form: x.form || x.w, added: '', deck: did, au: dw.au, ax: dw.ax, j: dw.j, pend: 1, tts: dw.tts, ex2: x.ex2 || '', ex2zh: x.ex2zh || '', c: x.c || '' };
        const c = JCLIP && jclipOf(x.w, did);
        if (c) w = { ...w, yt: c[0], t0: c[1], t1: c[2], ex: c[3], exzh: c[4], form: c[5] || x.w, ax: '' };
        out.push(w);
      }
    }
    if (_dkP && DECKS()[_dkP]) { const zm = load().zhm || {}; for (let i = 0; i < out.length; i++) out[i] = dkOv(out[i], _dkP, zm); }   // FX7_DKL_20261226
    _ap = out; _apW = aw; _apK = dk;
    return out;
  }
  // 國中字庫的組：課次 → 每 10 個一組（翰林課內照影片順序）
  function jhGroups(did, p) {
    const d = DECKS()[did]; if (!d) return [];
    const byW = new Map(allP().map(w => [w.w, w])), les = [], wLow = new Map(/^hs/.test(did) ? [...byW].map(([w, x]) => [x.id, w.toLowerCase()]) : []);
    const dws = d.words || [], kn = isJH(did) ? {} : { ...deckKn(load(), did, dws) };   // TFBKN_20261227
    if (did === 'tfb') return tfbSegGroups(dws, p, byW, kn);   // TFBSEG_20261227 tfb 照小說的組切，組的界線不會動
    if (did === 'sup') for (const l of skipSet()) kn[l] = 1;   // 補充包：劃掉（刪除）的字不排進組
    for (const [i, x] of dws.entries()) {
      const w = byW.get(x.w); if (!w || kn[x.w]) continue;   // 篩字時按「認得」的字不排進組
      const k = lesOf({ les: x.les || (isJH(did) ? '其他' : '') }, i, dws.length);
      if (!les.length || les[les.length - 1][0] !== k) les.push([k, []]);
      les[les.length - 1][1].push(w.id);
    }
    const out = [], sJ = isJH(did) || LM_DECKS[did] ? load() : null, VG = did === 'jhh' && window.SITE && SITE.jhGrp;   // 單字術：國中翰林照影片學習的分組（同一批字、同樣順序）（2026-12-16 使用者）
    for (const [k, ids0] of les) {
      const jtA = sJ && lmJT(did, k), jA = !!jtA && jtA.g.some(x => x[2]), jt = sJ && (jA || !lmOldWay(sJ, did, k)) && jtA, vgS = !jA && VG && VG[k], vg = jt ? (jt.v && vgS ? vgS : jt.g.map(x => x[1])) : vgS;   // JHMAP_20261225：三個版本都照短文／影片的順序分組
      if (vg) {
        const have = new Set(ids0), hsD = /^hs/.test(did), idOf = hsD ? new Map(ids0.map(id => [wLow.get(id), id])) : dkLow(new Map(allP().map(w => [w.w.toLowerCase(), w.id])));   // 高中只在這一課的字裡找（專有名詞大小寫不同也認得）
        const gd = [], gs = vg.map((g, i) => { const a = [...new Set(g.map(x => idOf.get(hsD ? x.toLowerCase() : x)).filter(id => have.has(id)))]; if (a.length) gd.push(jt && jt.g[i] ? jt.g[i][0] : jt ? jt.D : 0); return a; }).filter(g => g.length);
        const used = new Set(gs.flat()), left = ids0.filter(id => !used.has(id));
        if (left.length && gs.length && /^hs/.test(did) && gs[gs.length - 1].length + left.length < 14) gs[gs.length - 1] = gs[gs.length - 1].concat(left);
        else if (left.length) { gs.push(left); gd.push(jt ? jt.D : 0); }
        const b = { all: true, deck: did, jh: true, les: k, n: gs.length };
        gs.forEach((ids, g) => { const newIds = ids.filter(id => !p.seen.has(id)); out.push({ b, g, jd: gd[g], ...(jA && jt.g.some(x => x[2] && x[1].some(w => idOf.get(w) === ids[0])) ? { add: 1 } : {}), ids, newIds, isNew: newIds.length > 0, learned: !newIds.length, dueToday: ids.some(id => p.dueIds.has(id)), done: false }); });
        for (const [lk, grs] of lmCapDays(did, k, jt ? jt.D : Math.max(1, Math.min(gs.length, lmPer() === 2 ? 2 : 3)), p)) {   // 2026-12-23：課次後面接地圖的 -4～-6
          const b2 = { all: true, deck: did, jh: true, les: lk, n: grs.length, capx: 1, part: grs[0].b.part, cap: true };
          grs.forEach((gr, g) => out.push({ ...gr, b: b2, g }));
        }
        continue;
      }
      // 每組最多 10 個，平均分（21 個 → 7、7、7，不會剩 1 個一組）
      const n = Math.ceil(ids0.length / SIZE), b = { all: true, deck: did, jh: true, les: k, n };
      for (let g = 0, i = 0; g < n; g++) {
        const m = Math.floor(ids0.length / n) + (g < ids0.length % n ? 1 : 0), ids = ids0.slice(i, i + m); i += m;
        const newIds = ids.filter(id => !p.seen.has(id));
        out.push({ b, g, ids, newIds, isNew: newIds.length > 0, learned: !newIds.length, dueToday: ids.some(id => p.dueIds.has(id)), done: false });
      }
      // 2026-12-23：課次後面接地圖的 -4～-6（補充字：段考考過＋會考加強），組和地圖同一份
      if (/^jh[hkn]$|^hsg$/.test(did)) for (const [lk, grs] of lmCapDays(did, k, Math.max(1, Math.min(n, lmPer() === 2 ? 2 : 3)), p)) {
        const b2 = { all: true, deck: did, jh: true, les: lk, n: grs.length, capx: 1, part: grs[0].b.part, cap: true };
        grs.forEach((gr, g) => out.push({ ...gr, b: b2, g }));
      }
    }
    return out;
  }
  const ordW = (a, b) => (a.deck ? 1 : 0) - (b.deck ? 1 : 0) || a.id - b.id;   // 新字：影片的字先，字庫的字後
  // 沒用過影片單字的人：CNN 生字表（站長的）裡要藏起來的字；用過影片單字回 null（2026-12-23）
  const cnnOnly = { b: null, n: -1, ids: [] };   // 只有 CNN 才有、別的字庫都沒有的字（判斷之前有沒有在念 CNN；字 id 全部字庫共用）
  function cnnOff(s) {
    const cnnB = (window.CNN && window.CNN.words) || [];
    if (!cnnB.length || s.studio || localStorage.getItem('cnnDeck') === '' || Object.keys(s.vadd || {}).length) return null;
    const nD = Object.values(DECKS()).reduce((a, d) => a + ((d.words || []).length), 0);   // 字庫晚載入時重算
    if (cnnOnly.b !== cnnB || cnnOnly.n !== nD) { const inD = new Set(); for (const d of Object.values(DECKS())) for (const x of (d.words || [])) inD.add(x.w); cnnOnly.b = cnnB; cnnOnly.n = nD; cnnOnly.ids = cnnB.filter(w => !inD.has(w.w)).map(w => w.id); }
    const seen = new Set(Object.values(s.learn || {}).flat());
    if (cnnOnly.ids.some(id => seen.has(id))) return null;
    const addL = new Set(Object.values(s.decks || {}).flatMap(v => Object.keys(v.add || {})));
    return new Set(cnnB.filter(w => !addL.has(w.w) && !seen.has(w.id)).map(w => w.w));
  }
  function deckInfo() {   // 每個字庫：已加入、認得、還沒篩
    const s = load(), all = allW(), off = cnnOff(s), have = new Set(all.map(w => w.w).filter(w => !(off && off.has(w))));
    return Object.entries(DECKS()).filter(([, d]) => !d.hide).map(([id, d]) => {
      const v = (s.decks || {})[id] || {}, kn = deckKn(s, id, d.words);   // TFBKN_20261227
      const added = all.filter(w => w.deck === id).length;
      // 國中：單字王裡已經學過的字直接跳過，不用再背一次
      const jw = typeof Store !== 'undefined' && Store.data && Store.data.words || {};
      const left = (d.words || []).filter(x => !have.has(x.w) && !kn[x.w] && !(x.j && jw[x.j]));
      return { id, name: d.name, tag: d.tag, total: (d.words || []).length, added, known: Object.keys(kn).length, left: left.length, leftW: left, audio: d.audio };
    });
  }
  // 字庫的全部生字，照課次（翰林：課內照影片出現的順序，🎬＝影片裡有）
  function deckAllHtml(did) {
    const d = DECKS()[did]; if (!d) return '';
    const s = load(), v = (s.decks || {})[did] || {}, kn = deckKn(s, did, d.words);   // TFBKN_20261227
    const off = cnnOff(s), mine = new Set(allW().map(w => w.w).filter(w => !(off && off.has(w))));   // 沒用過影片單字：CNN 的字不算已加入
    const jw = typeof Store !== 'undefined' && Store.data && Store.data.words || {};
    const les = [];
    for (const x of d.words || []) {
      const k = x.les || '';
      if (!les.length || les[les.length - 1][0] !== k) les.push([k, []]);
      les[les.length - 1][1].push(x);
    }
    const anyV = (d.words || []).some(x => x.v);
    return `<div class="cnr-batch">📖 全部生字（照課次）<span>${anyV ? '每課前面是影片裡出現的字（照出現的順序，🎬），後面是影片裡沒有的字。' : ''}綠色＝已加入，灰色＝認得，點字聽發音</span></div>
      <div class="dk-all">${les.map(([k, ws]) => `<details ${les.length < 3 ? 'open' : ''}><summary>${esc(k || '其他')} <small>${ws.length} 字・已加入 ${ws.filter(x => mine.has(x.w)).length}</small></summary>
        <div class="dk-ws">${ws.map(x => `<span class="dk-w ${mine.has(x.w) ? 'in' : kn[x.w] || (x.j && jw[x.j]) ? 'kn' : ''}" data-w="${esc(x.w)}">${x.v ? '🎬' : ''}${esc(x.w)}<small>${esc(String(x.zh || '').split(/[；;,，]/)[0])}</small></span>`).join('')}</div></details>`).join('')}</div>`;
  }
  // 字庫選單由簡單到難（2026-12-14 使用者）：國中 → 高中 → 多益 → 托福 → 雅思 → GRE
  const DECK_ORDER = ['ele', 'cap', 'jhk', 'jhh', 'jhn', 'ceec', 'hsh', 'hsj', 'hsa', 'hsb', 'hsc', 'hsg', 'hst', 'hsv', 'hsw', 'toeic', 'toefl', 'tfb', 'ielts', 'gre', 'sup'];   // 2026-12-19 使用者：國小基礎字最上面、補充包最下面（預設字庫還是會考，看 deckSel）   // 南一、三民、龍騰、東大：2026-12-18   // 會考（全）、學測（全）：2026-12-18
  const deckRank = id => { const i = DECK_ORDER.indexOf(id); return i < 0 ? 50 : i; };
  const deckSel = () => { const v = localStorage.getItem('cnnDeck') || (guideStep() ? 'cap' : ''); return DECKS()[v] ? v : ''; };   // 第一次來的人：預設國中會考（全），不是空的自選影片單字
  /* ---------- 補充包（2026-12-15 使用者）：sup.bin 加密，輸入密碼才解得開；解開的鑰匙記在這台（cnrSupK） ---------- */
  let SUPD = null;
  async function supKey(hex) { return crypto.subtle.importKey('raw', new Uint8Array(hex.match(/../g).map(h => parseInt(h, 16))), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); }
  async function supLoad(hex) {
    const r = await fetch('sup.bin?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('net');
    const d = await cvDec(await supKey(hex), await r.arrayBuffer());
    d.id = 'sup';
    if (window.CNN) window.CNN.decks = { sup: d, ...((window.CNN.decks) || {}) };   // 放最前面：補充包的字用補充包的例句
    SUPD = new Set(d.words.map(x => x.w));
    _hyd = false; _dw = null; _aw = null; _ap = null; known = null;
    return d;
  }
  async function supUnlock(pw) {
    try {
      pw = String(pw || '').trim().toLowerCase();   // 手機常自動把第一個字母變大寫：密碼不分大小寫
      const base = await crypto.subtle.importKey('raw', enc8(pw), 'PBKDF2', false, ['deriveBits']);
      const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc8('supdeck:sup'), iterations: 100000 }, base, 256));
      let hex = [...bits].map(x => x.toString(16).padStart(2, '0')).join('');
      try { await supLoad(hex); } catch (e) {
        if (String(e.message) !== 'key') throw e;
        // 其他密碼：supk.json 裡每個密碼各包了一份內容鑰匙
        const r = await fetch('supk.json?t=' + Date.now(), { cache: 'no-store' });
        const ws = r.ok ? ((await r.json()).k || []) : [], dk = await supKey(hex);
        hex = null;
        for (const w of ws) { try { hex = (await cvDec(dk, b64(w))).k; break; } catch (e2) { /* 不是這一個 */ } }
        if (!hex) throw e;
        await supLoad(hex);
      }
      localStorage.setItem('cnrSupK', hex);
      return true;
    } catch (e) { return false; }
  }
  let supP = null;
  function supAuto() {   // 這台解開過：一進來就載入
    const hex = localStorage.getItem('cnrSupK');
    if (!hex || supP || (window.CNN && window.CNN.decks && window.CNN.decks.sup)) return supP || Promise.resolve();
    supP = supLoad(hex).catch(e => { if (String(e.message) === 'key') localStorage.removeItem('cnrSupK'); supP = null; });
    return supP;
  }
  function srcTag(gr) {
    const byId = new Map(allP().map(w => [w.id, w]));
    const ds = [...new Set(gr.ids.map(id => (byId.get(id) || {}).deck || ''))];
    if (ds.length === 1 && !ds[0]) return '';
    return ds.map(d => `<span class="cnr-tag src">${d ? esc(`${(DECKS()[d] || {}).tag || ''} ${(DECKS()[d] || {}).name || d}`) : '🎬 影片'}</span>`).join('');
  }
  let curAudio = null;
  /* 念的速度：每個練習步驟各自記住（存在這台）。改前面的步驟，後面的步驟也跟著改；改後面的不影響前面 */
  const RATES = [[0.7, '很慢'], [0.8, '慢'], [0.9, '稍慢'], [1, '正常'], [1.1, '稍快'], [1.25, '快'], [1.4, '很快']];
  const RK = 'cnrRates';
  let curRate = 1;
  const segKey = sg => sg.card || sg.quiz.join('+');
  const rateMap = () => { try { return JSON.parse(localStorage.getItem(RK) || '{}') || {}; } catch (e) { return {}; } };
  const rateOf = sg => +rateMap()[segKey(sg)] || 1;
  function setRate(segs, si, v) {
    const m = rateMap();
    for (let i = si; i < segs.length; i++) m[segKey(segs[i])] = v;   // 這一步和後面的步驟
    localStorage.setItem(RK, JSON.stringify(m));
    curRate = v;
  }
  function playMp3(url) {
    return new Promise(res => {
      try { if (curAudio) curAudio.pause(); } catch (e) { /* */ }
      const a = curAudio = new Audio(url);
      a.preservesPitch = true; a.playbackRate = curRate;
      a.onended = () => res(true); a.onerror = () => res(true); a.onpause = () => res(true);
      a.play().catch(() => res(true));
    });
  }
  /* NEXTGRP1226 今天的新字（2026-12-26 使用者「選了多益 就不能選組數」「前面單字選了後 這裡也要跳那一組」「不想篩字也得直接能進行上次的下一組」）：
     視窗裡選字庫 → 哪一卷（課）→ 哪一組，三個選單一直看得到；預設＝單字分頁現在選的字庫、那一卷，上次背的那組之後第一組還沒背的。
     ▶ 直接背這一組：不用篩，跟單字分頁點那一組一樣（同一個分組），背完接下一組，到今天的目標為止。
     先篩字再背：原本的篩字，從選的那一組開始看。國中課本字庫照課背、不用篩，這顆改成到單字分頁那一課。
     單字分頁和這裡共用同一份記錄：cnnDeck（字庫）、cnrJhLes:字庫（卷／課）、cnrGrpAt:字庫（上次背的那組的第一個字）。 */
  /* NGP1226 背到哪裡跟著帳號走：s.ngp＝{ 字庫: [卷／課, 那組第一個字的編號, 改的時間] }。自己選、開始背的時候記（ngPut），
     打開清單時雲端的比這台新就套用（ngPull）。換帳號就清掉上一個人的，重新套用。 */
  const ngAcc = () => { try { const a = JSON.parse(localStorage.getItem('jhvocab-sync') || 'null'); return (a && a.id) || ''; } catch (e) { return ''; } };
  const ngObj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const ngMark = () => { try { const m = JSON.parse(localStorage.getItem('cnrNgA') || 'null'); return m && typeof m === 'object' ? { a: m.a || '', t: ngObj(m.t) } : null; } catch (e) { return null; } };   // { a: 帳號, t: { 字庫: 這台套用到的時間 } }
  const ngList = s => Object.entries(ngObj(s.ngp)).filter(([, v]) => Array.isArray(v) && +v[2] > 0 && +v[2] < Date.now() + 864e5);
  function ngPut(dk, l, g, auto) {   // LK1_20261227 auto＝背著背著自己接到下一課（不是他選的）：第 4 格留著上次「選」的時間，地圖照那個時間比
    dk = dk || '';
    const s = load(), m = ngMark() || { t: {} }, t = Math.max(Date.now(), ...ngList(s).map(([, v]) => +v[2] + 1), lkC(s) + 1), o = ngTop(s), ch = auto && o && o[0] === dk ? lkT(o[1]) : 0;   // 兩台時鐘差一點：後選的一定比較新
    s.ngp = { ...ngObj(s.ngp), [dk]: [l || '', +g || 0, t, ...(ch ? [ch] : [])] }; save(s);
    localStorage.setItem('cnrNgA', JSON.stringify({ a: ngAcc(), t: { ...m.t, [dk]: t } }));
    if (window.Sync && Sync.pushSoon) Sync.pushSoon();
  }
  /* LK1_20261227 地圖、今日、單字連動（2026-12-27 使用者）
     單字／今日選的在 s.ngp（最新那一個），地圖選的在 s.lmap.cur。cur.c＝「換到這一課」的時間（在同一課裡做站不會變；cur.t 照舊是最後動的時間）。
     每次打開清單、畫地圖時比一次：誰後選的，另一邊就跟著換。時間照抄過去，不寫現在時間 → 兩台裝置算出來一樣，不會互相蓋來蓋去。
     只動「現在在哪」：每一課的進度（lmap.L）、做到一半的地方、複習時鐘、獎勵都不碰。沒有地圖的字庫（多益、會考…）：地圖留在原地。 */
  const lkL = l => String(l || '').replace(/-\d+$/, '');   // 「七上 第 1 課-4」（會考加強…）跟「七上 第 1 課」是同一課
  const lkC = s => { const c = +(((s.lmap || {}).cur) || {}).c || 0; return c < Date.now() + 864e5 ? c : 0; };
  const lkM2W = (d, l) => (d === 'tfn3' ? ['tfb', l.replace('章', '課')] : isTfn(d) ? null : [d, l]);   // 托福普通版的地圖 ↔ 字庫「托福・另一個林雨安」
  const lkW2M = (dk, l) => (dk === 'tfb' ? (lmTfnOn() ? ['tfn3', lkL(l).replace('課', '章')] : null) : LM_DECKS[dk] && !isTfn(dk) ? [dk, lkL(l)] : null);
  const ngTop = s => ngList(s).sort((x, y) => y[1][2] - x[1][2])[0], lkT = v => (+v[3] > 0 && +v[3] < +v[2] ? +v[3] : +v[2]);   // 最新的那個字庫；「選」的時間
  function lkCur(s, d, l) {   // 地圖的「現在這一課」：換了課才算新選的；以前的存檔沒有 c，同一課裡做站也不要變出來
    const o = s.lmap.cur || {}, n = Date.now(), same = o.d === d && o.l === l, c = same ? +o.c || 0 : Math.max(n, ...ngList(s).map(([, v]) => +v[2] + 1));
    return { d, l, t: n, ...(c ? { c } : {}) };
  }
  function lkLes(s, v) {   // 這個字庫的地圖上次走到哪一課
    const L2 = lmLesList(v), ll = localStorage.getItem('lmLastL:' + v), jl = lkL(localStorage.getItem('cnrJhLes:' + v)), lr = Object.entries((s.lmap || {}).L || {}).filter(([k]) => k.startsWith(v + '|') && L2.includes(k.slice(v.length + 1))).sort((x, y) => ((y[1] || {}).t || 0) - ((x[1] || {}).t || 0))[0];
    return L2.includes(ll) ? ll : lr ? lr[0].slice(v.length + 1) : L2.includes(jl) ? jl : L2[0];
  }
  function lkSync() {   // 回傳 true＝改了單字那邊（要再 ngPull 一次）
    try {
      const s = load(), M0 = (s.lmap || {}).cur, M = M0 && M0.d && M0.l ? M0 : null, W = ngTop(s);
      const mw = M && lkM2W(M.d, M.l), wm = W && lkW2M(W[0], W[1][0]), past = t => (+t > 0 && +t < Date.now() + 864e5 ? +t : 0);
      if (!M && !W) return false;
      const same = M && wm && M.d === wm[0] && M.l === wm[1], go = () => { save(s); if (window.Sync && Sync.pushSoon) Sync.pushSoon(); };
      const wt = W ? lkT(W[1]) : 0, tm = M ? lkC(s) || (wm || !W ? past(M.t) : 0) : 0;   // 以前的存檔沒有 c：兩邊都有地圖才比最後動的時間；單字在背多益之類的就不要動
      if (same) { if (!lkC(s)) { s.lmap.cur = { ...M, c: wt }; go(); } return false; }
      if (W && wt >= tm) {   // 單字／今日後選的 → 地圖跟著
        if (!wm || (wt === tm && +W[1][3])) return false;   // 時間一樣又是自己接下去的：地圖留在他選的那一課
        const [d, l0] = wm, LL = lmLesList(d); if (!LL.length) return false;   // 還沒載好：下次再比
        let l = l0; if (!LL.includes(l)) { if (l && M && M.d === d) return false; l = M && M.d === d ? M.l : lkLes(s, d); if (!l) return false; }   // 這一課地圖上沒有（例如還沒上的章）、或只換了字庫沒選課
        s.lmap = s.lmap || {}; s.lmap.L = s.lmap.L || {};
        try { if (M) localStorage.setItem('lmLastL:' + M.d, M.l); localStorage.setItem('lmLastL:' + d, l); } catch (e) { /* */ }
        let c = wt; const w2 = !l0 && lkM2W(d, l);   // 單字那邊還沒有課：寫成地圖這一課，兩邊才會一樣
        if (w2) { c = +W[1][2] + 1; s.ngp = { ...ngObj(s.ngp), [w2[0]]: [w2[1], 0, c] }; }
        s.lmap.cur = { d, l, t: Math.max(c, M ? past(M.t) + 1 : 0), c }; go();
        return !!w2;
      }
      if (!mw || (!W && !lkC(s) && localStorage.getItem('cnnDeck') != null)) return false;   // 地圖後選的 → 單字、今日跟著
      const [dk, l] = mw, D = DECKS()[dk]; if (!D || !tm) return false;
      if (!dkMiss(dk) && !(D.words || []).some(x => lkL(x.les) === l)) return false;
      const o = ngObj(s.ngp)[dk], sl = Array.isArray(o) && lkL(o[0]) === l, t2 = Math.max(tm, W ? +W[1][2] + 1 : 0);
      s.ngp = { ...ngObj(s.ngp), [dk]: [sl ? o[0] : l, sl ? +o[1] || 0 : 0, t2, ...(t2 > tm ? [tm] : [])] };
      if (!lkC(s)) s.lmap.cur = { ...M, c: tm };
      go(); return true;
    } catch (e) { console.warn('lkSync', e); return false; }
  }
  const lkAll = () => { ngPull(); if (lkSync()) ngPull(); };
  function lkSet(dk, l) {   // 在別的地方選了單字的課（影片看完「開始背」、篩字選卷）：同一課就留著背到哪一組
    const g = lkL(localStorage.getItem('cnrJhLes:' + dk)) === lkL(l) ? +localStorage.getItem('cnrGrpAt:' + dk) || 0 : 0;
    localStorage.setItem('cnrJhLes:' + dk, l); if (!g) localStorage.removeItem('cnrGrpAt:' + dk);
    ngPut(dk, l, g);
  }
  function ngGuess(s, at) {   // 舊存檔沒有 ngp：最後一天背的字，看是哪個字庫、哪一組（這台之後自己選過就不用）
    const L = s.learn || {}, d = Object.keys(L).filter(k => (L[k] || []).length && k <= ymd()).sort().pop(), t = d ? new Date(d + 'T00:00:00').getTime() : 0; if (!(t > at)) return null;
    const last = L[d].slice(-SIZE), byId = new Map(allP().map(x => [x.id, x])), n = {};
    for (const id of last) { const k = (byId.get(id) || {}).deck; if (k && DECKS()[k]) n[k] = (n[k] || 0) + 1; }
    const dk = Object.keys(n).sort((x, y) => n[y] - n[x])[0]; if (!dk) return null;
    const id = last.filter(x => (byId.get(x) || {}).deck === dk).pop(), g = jhGroups(dk, { seen: new Set(), dueIds: new Set() }).find(x => x.ids.includes(id));
    return g ? [dk, [g.b.les, g.ids[0], t]] : null;
  }
  function ngPull(keep) {   // keep：只更新每個字庫的位置，不換現在的字庫
    try {
      const s = load(), D = DECKS(), acc = ngAcc(); let m = ngMark();
      if (m && m.a && m.a !== acc) {   // 換人了：上一個人選的不要留給下一個人
        for (const k of Object.keys(localStorage)) if (/^(cnnDeck(T|Last|LastT)?$|cnrGrpAt:|cnrJhLes:|cnrPackPick2:|lmLastL:|cvLk$|grPin$)/.test(k)) localStorage.removeItem(k);
        m = null;
      }
      m = { a: acc, t: (m || {}).t || {} };
      const all = ngList(s), ok = ([k]) => !k || (D[k] && ((D[k].words || []).length || dkMiss(k)));
      let E = all.filter(ok), guess = false;
      const pk = all.length && all.every(([, v]) => +v[2] <= 2) && localStorage.getItem('cnrPk') || '', old = pk && Object.keys(s.learn || {}).some(k => k < pk && (s.learn[k] || []).length);   // LK1_20261227 只有第一次的選單選的，可是登入後看到更早以前背過的字：照以前背到的地方
      if (!all.length || old) { const x = ngGuess(s, old ? 2 : localStorage.getItem('cnnDeck') != null ? +localStorage.getItem('cnnDeckT') || 1 : 0); if (x) { E = [x]; guess = true; } }
      E.sort((x, y) => x[1][2] - y[1][2]);
      const top = E[E.length - 1];
      for (const [k, v] of E) {
        if (!guess && !(+v[2] > (+m.t[k] || 0))) continue;
        if (k) {
          if (v[0]) { localStorage.setItem('cnrJhLes:' + k, v[0]); localStorage.setItem('cnrPackPick2:' + k, v[0]); }
          if (+v[1]) localStorage.setItem('cnrGrpAt:' + k, String(+v[1])); else localStorage.removeItem('cnrGrpAt:' + k);
        }
        if (top[0] === k && !keep) { localStorage.setItem('cnnDeck', k); localStorage.setItem('cnnDeckT', String(+v[2])); }
        if (!guess && !(keep && top[0] === k)) m.t[k] = +v[2];
      }
      localStorage.setItem('cnrNgA', JSON.stringify(m));
    } catch (e) { console.warn('ngPull', e); }
  }
  // 單字分頁：這一卷要從哪一組開始（gs 的位置）：上次那組之後的 → 這卷前面漏掉的 → 都背過就第一組
  function ngIn(dk, gs, b) {
    const ia = tuAt(dk, gs, b);
    let k = gs.findIndex((g, j) => j >= ia && g.b === b && g.isNew); if (k < 0) k = gs.findIndex(g => g.b === b && g.isNew);
    return k < 0 ? gs.findIndex(g => g.b === b) : k;
  }
  const tuLesIn = (dk, has) => ['cnrJhLes:', 'cnrPackPick2:'].map(k => localStorage.getItem(k + dk)).find(l => l && has(l)) || '';
  function tuGroups(dk, p) {   // 這個字庫的組（跟單字分頁同一份），拿掉劃掉的字；gs[i].isNew＝還有沒背過的字
    const sk = skipSet(), byId = new Map(allP().map(w => [w.id, w]));
    return jhGroups(dk, p).map(g => {
      const ok = id => byId.has(id) && !sk.has(byId.get(id).w), ids = g.ids.filter(ok), newIds = g.newIds.filter(ok);
      return ids.length === g.ids.length ? g : { ...g, ids, newIds, isNew: newIds.length > 0, learned: !newIds.length };
    });
  }
  function tuAt(dk, gs, b) {   // 上次背的那組在 b 這一卷的哪裡（gs 的位置；不在這卷 -1）；那個字篩掉了就照字庫順序找它後面的那組
    const at = +localStorage.getItem('cnrGrpAt:' + dk) || 0; if (!at) return -1;
    const k = gs.findIndex(g => g.b === b && g.ids.includes(at)); if (k >= 0) return k;
    const ws = (DECKS()[dk] || {}).words || [], i = ws.findIndex(x => x.id === at); if (i < 0 || (ws[i].les && ws[i].les !== b.les)) return -1;
    const pos = new Map(ws.map((x, j) => [x.id, j]));
    return gs.findIndex(g => g.b === b && g.ids.some(id => pos.get(id) > i));
  }
  function tuNext(dk, gs) {   // 下一組要背第幾組（gs 的位置；都背過了 -1）
    if (!gs.some(g => g.isNew)) return -1;
    const les = [...new Set(gs.map(g => g.b))], L = tuLesIn(dk, l => les.some(b => b.les === l));
    const rec = L ? null : recPack(dk, les, gs), i0 = Math.max(0, L ? gs.findIndex(g => g.b.les === L) : rec ? gs.findIndex(g => g.b === rec) : 0);
    const ia = tuAt(dk, gs, gs[i0].b);
    const from = i => gs.findIndex((g, j) => j >= i && g.isNew);
    const inL = gs.findIndex((g, j) => j >= Math.max(i0, ia) && g.isNew && g.b === gs[i0].b);   // 先找這一卷上次那組之後的，再找這一卷前面漏掉的，再往後面的卷
    if (inL >= 0) return inL;
    const k = from(i0); return k >= 0 ? k : from(0);
  }
  const tuSave = (dk, g) => {   // 記住選的（單字分頁打開就是這個字庫、這一卷）
    if (localStorage.getItem('cnnDeck') !== '') localStorage.setItem('cnnDeck', dk);   // ''＝單字分頁選了「自選影片單字」：不改掉
    localStorage.setItem('cnnDeckT', String(Date.now())); localStorage.setItem('cnnDeckLast', dk); localStorage.setItem('cnnDeckLastT', String(Date.now()));
    if (g) { localStorage.setItem('cnrJhLes:' + dk, g.b.les); localStorage.setItem('cnrPackPick2:' + dk, g.b.les); if (g.ids[0]) localStorage.setItem('cnrGrpAt:' + dk, String(g.ids[0])); ngPut(dk, g.b.les, g.ids[0]); }
  };
  const tuDeckNm = d => String(d.name).replace(/・(.+)$/, '（$1）');
  function tuNextTx(p) {   // 今日的新字格：下一組是哪一組
    const rc = tuRecent()[0]; if (!rc) return '';
    const gs = tuGroups(rc.d, p), g = gs[tuNext(rc.d, gs)]; if (!g) return '';
    return `${tuDeckNm(DECKS()[rc.d])} ${lesTx(g.b.les)} 第 ${g.g + 1} 組`;
  }
  function topUp(need, extra) {
    const p = plan(), ds = deckInfo().filter(d => d.total || dkMiss(d.id)).sort((a, b) => deckRank(a.id) - deckRank(b.id));
    if (!ds.length) return;
    const owe = p.groups.filter(g => !g.b.fresh && g.b.stage > 1 && !g.done).length; let byId = new Map(allP().map(w => [w.id, w]));
    const rc = tuRecent()[0], first = rc && ds.some(d => d.id === rc.d) ? rc.d : (ds.find(d => d.left || dkMiss(d.id)) || ds[0]).id;
    const w = document.createElement('div'); w.className = 'cnr-dlg';
    w.innerHTML = `<div class="cnr-dbox tu-box"><div class="cnr-dt">${extra ? '再多背一組新字' : `今天還差 ${need} 個新字`}</div>
      ${owe ? `<p class="cnr-warn">今天還有 ${owe} 組複習沒讀，建議先讀完複習再補新字。</p>` : ''}
      <label class="tu-f"><span>字庫</span><select id="tuDk">${ds.map(d => `<option value="${esc(d.id)}" ${d.id === first ? 'selected' : ''}>${esc(tuDeckNm(d))}${isJH(d.id) || dkMiss(d.id) ? '' : `（${d.left} 字沒篩）`}</option>`).join('')}</select></label>
      <label class="tu-f"><span id="tuPackT">哪一卷</span><select id="tuPack"></select></label>
      <label class="tu-f"><span>哪一組</span><select id="tuGrp"></select></label>
      <p class="tu-ws" id="tuWs"></p>
      <button class="btn primary big tu-go" data-a="go">▶ 直接背這一組<small>不用篩字</small></button>
      <button class="btn tu-scr" data-a="scr"></button>
      <div class="cnr-dbtn"><button class="btn" data-a="x">今天先不補</button></div></div>`;
    document.body.appendChild(w);
    // 手機返回鍵：先關這個視窗，不退頁（2026-12-23）；按鈕關掉時把這一筆歷史退掉（交給 popstate 收，不會多一筆）
    history.pushState({ ...(history.state || {}), tuDlg: 1 }, ''); dlgPop = () => w.remove();
    const tuClose = then => { w.remove(); dlgPop = then || (() => {}); history.back(); };
    const q = id => w.querySelector('#' + id), dkS = q('tuDk'), pkS = q('tuPack'), grS = q('tuGrp'), go = w.querySelector('[data-a=go]'), scr = w.querySelector('[data-a=scr]');
    let gs = [], packs = [];   // packs：還有沒背的組的卷（課）
    const cur = () => (grS.value === '' ? undefined : gs[+grS.value]);
    const showW = () => { const g = cur(); q('tuWs').textContent = g ? g.ids.map(id => byId.get(id).w).join(' · ') : '這個字庫都背過了 👏 換一個字庫吧'; };
    const fillG = k => {   // k：預設選哪一組（gs 的位置）
      const b = packs[+pkS.value];
      grS.innerHTML = gs.map((g, i) => [g, i]).filter(([g]) => g.b === b && g.isNew).map(([g, i]) => `<option value="${i}" ${i === k ? 'selected' : ''}>第 ${g.g + 1} 組（${g.newIds.length < g.ids.length ? `還有 ${g.newIds.length} 個沒背` : `${g.ids.length} 個字`}）</option>`).join('');
      showW();
    };
    const fillD = () => {
      const W = dkMate(dkS.value).filter(dkMiss);
      if (W.length) {   // RSM1226 這個字庫還在路上
        gs = []; packs = []; pkS.innerHTML = grS.innerHTML = '<option value="">載入中…</option>'; pkS.disabled = grS.disabled = go.disabled = scr.disabled = true; q('tuWs').textContent = '正在載入這個字庫…';
        const want = dkS.value;
        Promise.all(W.map(x => dkGet(x))).then(async () => { dkUse(W); if (W.some(dkMiss)) await loadDecks(); if (!w.isConnected) return; const N = new Map(deckInfo().map(x => [x.id, x])); ds.forEach(x => Object.assign(x, N.get(x.id))); byId = new Map(allP().map(x => [x.id, x])); if (dkS.value === want) fillD(); });
        return;
      }
      scr.disabled = false;
      const dk = dkS.value, d = ds.find(x => x.id === dk), k = (gs = tuGroups(dk, p), tuNext(dk, gs));
      packs = [...new Set(gs.filter(g => g.isNew).map(g => g.b))];
      const nOf = b => gs.filter(g => g.b === b);
      q('tuPackT').textContent = hasLes(dk) ? '哪一課' : '哪一卷';
      pkS.innerHTML = packs.map((b, i) => { const a = nOf(b), n = a.filter(g => !g.isNew).length; return `<option value="${i}" ${k >= 0 && gs[k].b === b ? 'selected' : ''}>${esc(lesTx(b.les))}（${n ? `已背 ${n}/${a.length} 組` : `${a.length} 組`}）</option>`; }).join('');
      fillG(k);
      pkS.disabled = grS.disabled = go.disabled = k < 0;
      scr.innerHTML = isJH(dk) ? '到單字分頁看這一課<small>有影片和全部生字</small>' : '先篩字再背<small>認得的跳過，只背不認得的</small>';
      scr.hidden = !isJH(dk) && !d.left;
    };
    fillD();
    dkS.onchange = fillD; pkS.onchange = () => fillG(-1); grS.onchange = showW;
    w.onclick = e => {
      const x = e.target.closest('button'); if (!x || x.disabled) return;
      const a = x.dataset.a, dk = dkS.value, g = cur();
      if (a === 'x') return tuClose();
      Speech.unlock(); tuSave(dk, g);
      if (a === 'go') return tuClose(() => tuPlay(dk, g));
      if (isJH(dk)) return tuClose(() => { localStorage.setItem('cnnDeck', dk); showList('', 'new'); });
      const had = new Set(Object.keys((((load().decks || {})[dk]) || {}).add || {}));
      tuClose(() => screenDeck(dk, need, n => {
        if (!n || !extra) return showList(n ? `加進 ${n} 個新字，在「新單字（第一次）」可以開始背` : '', 'today');
        // 今天的目標已經到了：清單不會再排新字，剛篩的直接背
        const s = load(), add = new Set(Object.keys((((s.decks || {})[dk]) || {}).add || {}).filter(x => !had.has(x))), ids = allP().filter(x => add.has(x.w)).map(x => x.id), G = [], b = { all: true, deck: dk };
        for (let i = 0; i < ids.length; i += SIZE) { const a = ids.slice(i, i + SIZE); G.push({ b, g: G.length, ids: a, newIds: a.slice(), isNew: true, learned: false, done: false }); }
        if (G.length) play({ ...plan(), groups: G, mode: 'all', td: 1 }, 0); else showList('', 'today');
      }, null, g && { ws: g.ids.map(id => byId.get(id).w) }));
    };
  }
  function tuPlay(dk, g0) {   // 從這一組開始直接背；後面排的是這個字庫接下來還沒背的組（td：今日任務來的，背完回今日）
    const p = plan(), gs = tuGroups(dk, p), k = gs.findIndex(g => g.b.les === g0.b.les && g.ids[0] === g0.ids[0]);
    const list = gs.slice(Math.max(0, k)).filter((g, i) => g.isNew || !i);
    if (k < 0 || !list.length) return showList('', 'today');
    play({ ...p, groups: list, mode: 'all', td: 1 }, 0);
  }
  // 篩字：一個一個看，認得／不認得。湊到 target 個不認得的（或字庫看完）就存
  // pre：只篩這些字（托福、雅思：上面選的那一段）
  // 今日任務補字從哪裡開始（2026-12-16 使用者）：這個字庫篩過 → 接著上次最後篩到的字往後；
  // 沒篩過 → 托福、雅思、多益、GRE 從建議起點（⭐ 那一段），其他字庫從頭。後面篩完了再回頭補前面沒篩的
  function fillFrom(did, left, pack) {
    const ws = (DECKS()[did] || {}).words || [], at = new Map(ws.map((x, i) => [x.w, i]));
    const v = (load().decks || {})[did] || {};
    let pos = v.last != null && at.has(v.last) ? at.get(v.last) : -1;
    if (pack) { const i = pack.ws ? ws.findIndex(x => pack.ws.includes(x.w)) : ws.findIndex(x => x.les === pack); if (i >= 0) pos = i - 1; }   // 補新字時自己選了哪一卷：從那一卷開始（2026-12-17 使用者）
    if (pos < 0 && !pack) { for (const k of Object.keys(v.add || {}).concat(Object.keys(v.known || {}))) if (at.has(k)) pos = Math.max(pos, at.get(k)); }
    if (pos < 0 && !pack && /^(ielts|toefl|toeic|gre|ceec|cap)$/.test(did)) {
      const names = [...new Set(ws.map(x => x.les).filter(Boolean))];
      if (names.length) { const n = names[recIdx(did, names)]; pos = ws.findIndex(x => x.les === n) - 1; }
    }
    if (pos < 0) return left;
    return left.filter(x => at.get(x.w) > pos).concat(left.filter(x => !(at.get(x.w) > pos)));
  }
  function screenDeck(did, target, onDone, pre, pack) {
    const d = deckInfo().find(x => x.id === did);
    const list = pre || (d ? fillFrom(did, d.leftW, pack).slice(0, target * 5) : []);
    const sayX = x => x.j ? (Speech.stop(), Speech.word({ id: x.j, w: x.w })) : playMp3(/^https?:/.test(x.a || '') ? x.a : d.audio + (x.a || x.w + '.mp3'));   // 國中：單字王的錄音
    if (!list.length) { toast(pre ? '這一段都篩完了' : '這個字庫都篩完了'); return; }
    const unknown = [], known = [], hist = [];
    let i = 0, closed = false;
    const w = document.createElement('div'); w.className = 'cnr-dlg';
    w.innerHTML = `<div class="cnr-dbox cnr-scr"><div class="cnr-sh"><b>${esc(d.tag)} ${esc(d.name)}・篩新字</b><span class="muted small" data-q="cnt"></span></div>
      <div class="cnr-sw" data-q="w"></div><div class="muted cnr-skk" data-q="kk"></div><div class="muted cnr-szh" data-q="zh"></div>
      <div class="cnr-sb"><button class="btn" data-a="k">認得</button><button class="btn primary" data-a="u">不認得</button></div>
      <div class="cnr-sf"><button class="btn small" data-a="back">↶ 上一個</button><button class="btn small" data-a="say">🔊 再聽</button><button class="btn small" data-a="zh">看中文</button><span style="flex:1"></span><button class="btn small" data-a="end">完成</button></div></div>`;
    document.body.appendChild(w);
    const q = k => w.querySelector(`[data-q="${k}"]`);
    const show = () => {
      const x = list[i];
      q('cnt').textContent = target === Infinity ? `不認得 ${unknown.length} 個・看過 ${hist.length} / ${list.length} 個` : `不認得 ${unknown.length} / ${target}・看過 ${hist.length} 個`;
      if (!x) return finish();
      q('w').textContent = x.w; q('kk').textContent = (x.kk ? kkS(x.w, x.kk) : '') + (x.les ? `　${lesTx(x.les)}` : ''); q('zh').textContent = '';
      w.querySelector('[data-a="back"]').disabled = !hist.length;
      sayX(x);
    };
    const pick = isKnown => {
      const x = list[i]; if (!x || closed) return;
      (isKnown ? known : unknown).push(x.w); hist.push(isKnown); i++;
      if (unknown.length >= target) return finish();
      show();
    };
    const finish = () => {
      if (closed) return; closed = true;
      try { if (curAudio) curAudio.pause(); } catch (e) { /* */ }
      const s = load(), t = ymd();
      const v = ((s.decks = s.decks || {})[did] = s.decks[did] || { add: {}, known: {} });
      v.add = v.add || {}; v.known = v.known || {};
      for (const x of unknown) if (!v.add[x]) v.add[x] = t;
      for (const x of known) if (!v.known[x]) v.known[x] = t;
      if (i > 0 && list[i - 1]) v.last = list[i - 1].w;   // 上次篩到哪個字：下次補字從這裡往後接（2026-12-16）
      save(s);
      localStorage.setItem('cnnDeckLast', did); localStorage.setItem('cnnDeckLastT', String(Date.now()));
      if (window.Sync && Sync.pushSoon) Sync.pushSoon();
      w.remove();
      if (onDone) onDone(unknown.length);
    };
    w.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'k') pick(true);
      else if (a === 'u') pick(false);
      else if (a === 'back' && hist.length && !closed) { const k = hist.pop(); (k ? known : unknown).pop(); i--; show(); }
      else if (a === 'say' && list[i]) sayX(list[i]);
      else if (a === 'zh' && list[i]) q('zh').textContent = list[i].zh;
      else if (a === 'end') finish();
    };
    show();
  }
  // 分批：有練習室的分組資料（CNN.drill：日期 → 照順序的字，0＝不在網站上的字）就用它，組別才會和家裡電腦一樣
  function batchMap() {
    const d = window.CNN && window.CNN.drill;
    if (d) return d;
    const out = {};
    for (const w of words()) (out[w.added] = out[w.added] || []).push(w.id);
    return out;
  }
  // 和電腦版連線的人：電腦版的分批（學習日期 → 字），再補上在網站讀完的新生字（s.learn，接在那天後面）
  function studioBatches(s) {
    const out = {}, seen = new Set();
    const base = batchMap();
    for (const d of Object.keys(base)) { out[d] = base[d].slice(); for (const id of base[d]) if (id) seen.add(id); }
    const L = s.learn || {};
    for (const d of Object.keys(L).sort()) for (const id of L[d]) if (!seen.has(id)) { (out[d] = out[d] || []).push(id); seen.add(id); }
    return { out, seen };
  }
  // 學習日＝有讀完東西的日子（兩邊都算）＋今天；沒上來的日子不算
  function studyDays(s) {
    const set = new Set(s.days);
    for (const d of Object.keys(studioBatches(s).out)) set.add(d);
    set.add(ymd());
    return [...set].sort();
  }
  // 今天的複習：到期的批次 [{ date, dayN, stage, ids }]；背新單字：全部字照加入順序，每 10 個一組（all）
  // 和電腦版連線的人（studio）：分批＝電腦版的（CNN.drill）＋在網站讀完的；別人：自己讀完的（learn）
  /* ── 每一組自己的複習時鐘（2026-12-22 使用者「懂了 可以」「拖了幾天才做完獎勵不要變少」「文法沒做也要等他」「也得給選項…直接跳項」）──
     學完那天＝這組第 1 天；複習在第 2、4、7、15 天（＝學完後隔 1、3、6、14 個日曆天，OFFSETS）。
     某次複習到期沒做：這組就停在那一次，之後每天都留在今日任務（排前面、標「待補」），做完才從做完那天往後算下一次（隔 OFFSETS 的差：1、2、3、8 天）。
     其他組不受影響。進度從完成紀錄 done（「做的日期|學的日期|第幾組」）推出來：學完那天之後，每多一天做完＝多複習 1 次（一天最多算 1 次）。
     s.gp0 = { '學的日期|組': [做過幾次, 最後一次的日期, 下次到期(可省)] }：
       ① 改規則那天（s.gpm）從舊排程推出的位置（舊排程已經過了的那幾次算做過，不倒退；今天剛好到期的照樣今天做；還沒到的最早明天，不會一次湧出來）
       ② 完成紀錄快被 60 天清掉之前先併進來（save）
     s.rvx = { '學的日期|組': { s: [跳過那次的日期…], e: [1＝太簡單不用再複習／0＝救回來, 改的時間(ms)] } }：
       ⏭ 跳過這次＝這次算過（時鐘從今天往後排），但不給獎勵、今天清單裡拿掉；✓ 太簡單＝這組複習全部算完，之後不出現（今日任務最下面可以救回來）
     文法（國中高中課本字庫）之後掛在同一組、同一個 id（rvId）上，照同一個時鐘。 */
  const RV_N = OFFSETS.length - 1, rvGap = k => OFFSETS[k + 1] - OFFSETS[k];
  const rvAdd = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return ymd(x); };
  const rvId = (d, g) => d + '|' + g;
  const rvFull = (v, n) => v != null && (v === true || v >= n);
  function rvIdx(s) {   // 'd|g' → [[做的日期, 值]…]（照日期排）；學的那天自己不算
    const m = new Map(), own = new Set(); for (const [c, a] of Object.entries(s.wco || {})) for (const id of a || []) own.add(c + '|' + id);
    for (const [key, v] of Object.entries(s.done || {})) {
      if (own.has(key)) continue;   // 照字算以後寫的：每個字自己記了
      const j = key.lastIndexOf('|'); if (j < 21) continue;
      const c = key.slice(0, 10), d = key.slice(11, j); if (!(c > d)) continue;
      const id = rvId(d, key.slice(j + 1)); let a = m.get(id); if (!a) m.set(id, (a = []));
      a.push([c, v]);
    }
    for (const a of m.values()) a.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
    return m;
  }
  const rvEasy = (s, id) => { const e = ((s.rvx || {})[id] || {}).e; return !!(e && +e[0]); };
  const rvOk = v => v === true || +v > 0;   // 複習的完成紀錄（markDone 寫的就是整組字數；組的字數之後變了也照樣算做過）
  const rvSort = a => a.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
  // 舊排程（學習日第 1、2、4、7、15 天）在 mi 那個學習日時，這組走到哪：[做過幾次, 最後日期, 下次到期]
  function rvLegacy(d, days, mi, mt) {
    const iD = days.indexOf(d); if (iD < 0 || mi < 0) return null;
    let k = 0; while (k < RV_N && iD + OFFSETS[k + 1] < mi) k++;   // 舊排程已經過了的那幾次算做過
    const l = days[iD + OFFSETS[k]] || d;
    if (k >= RV_N) return [k, l];
    const left = iD + OFFSETS[k + 1] - mi;   // 還差幾個學習日：換成從改規則那天起的日曆天（0＝那天到期），原本分散的照樣分散
    return [k, l, rvAdd(mt, left)];
  }
  // 從起點 b0 開始，把 lim 以前的完成紀錄、跳過的日期照順序算進去
  function rvStep(b0, d, ev, lim) {
    let k = b0 ? Math.min(RV_N, +b0[0] || 0) : 0, l = (b0 && b0[1]) || d, nx = (b0 && b0[2]) || '';
    for (const [c, v] of ev) {
      if (c >= lim) break;
      if (k >= RV_N || c <= l || !rvOk(v)) continue;
      k++; l = c; nx = '';
    }
    return [k, l, nx];
  }
  const rvEv = (s, ix, id) => { const sk = (((s.rvx || {})[id] || {}).s || []).map(c => [c, true]), h = ix.get(id) || []; return sk.length ? rvSort([...h, ...sk]) : h; };
  const rvBase = (s, d, id, L) => {
    const b = (s.gp0 || {})[id]; if (Array.isArray(b)) return b;
    const x = L && d < (s.gpm || '') ? rvLegacy(d, L.days, L.mi, s.gpm) : null;
    if (x) { (s.gp0 = s.gp0 || {})[id] = x; L.dirty = true; }   // 記下來（之後完成紀錄被清掉也不會倒退）
    return x;
  };
  // 舊存檔第一次用新規則：照舊的排程推出每組現在的位置，記進 s.gp0（只補沒有的）
  function rvMigrate(s, batches, days, t, keep) {
    const nT = days.indexOf(t); if (nT < 0) return false;
    const gp = (s.gp0 = s.gp0 || {});
    for (const d of Object.keys(batches)) {
      if (!(d < t)) continue;
      const ids = (batches[d] || []).filter(keep);
      for (let k0 = 0, g = 0; k0 < ids.length; k0 += SIZE, g++) {
        const id = rvId(d, g); if (gp[id]) continue;
        const b = rvLegacy(d, days, nT, t); if (b) gp[id] = b;
      }
    }
    s.gpm = t;
    return true;
  }
  // 改規則那天在學習日裡的位置（那天沒讀也照樣插進去，跟改規則當時一樣）
  function rvL(s, days) {
    if (!s.gpm) return null;
    const dl = days.includes(s.gpm) ? days : [...days, s.gpm].sort();
    return { days: dl, mi: dl.indexOf(s.gpm) };
  }
  // 學習日（跟 plan() 同一套）：給 save() 清紀錄前併進 gp0 用
  function rvDays(s) {
    const t = ymd();
    if (s.studio) return studyDays(s);
    const set = new Set([t, ...(s.days || []), ...Object.keys(s.learn || {})]);
    for (const k of Object.keys(s.done || {})) set.add(k.slice(0, 10));
    return [...set].sort();
  }
  /* ── WCLOCK_20261225 複習照字算（使用者「那我們算字吧」；答錯照樣往後排，當天錯題重練照舊，不另外記）──
     背新字照舊一組一組；複習時每個字有自己的時間，每天到期的字湊 10 個一組。間隔不變（隔 1、2、3、8 天＝第 2、4、7、15 天）。
     s.wc  = { 字編號: [做過幾次, 最後日期, 下次到期] }（做滿 4 次＝[4, 日期]）。沒有這一欄的字照它原本那組的時鐘（gp0＋done）推，所以舊進度不會不見。
     s.wct = { d: 今天, g: [{ i: [字編號…], k: 第幾次, u: 最早到期 }], k: [今天跳過的字] }：今天的分組，一天只排一次，做完一組其他組不會重新洗牌。
     s.wx  = { 字編號: [1 太簡單／0 救回來, 時間] }。
     s.wcp = { 字編號: [做的日期…] }：這一頁推不準原本時鐘時（電腦版分組資料不在、字庫沒載到）做的複習，先記日期，等推得準的頁面再算進去。
     做完照樣寫 done「今天|學的日期|第幾組」＝這組今天複習了幾個字（成長頁、修練點、電腦版照舊讀得到；換回舊程式也接得上），
     算過的記在 s.wco = { 日期: ['學的日期|組'] }，推時鐘時不再算一次；不在 wco 裡的（電腦版、舊版網頁做的）算過一次就記進去。 */
  const wcFin = c => !c || c[0] >= RV_N;
  const wcStep = (c, t) => { const k = c[0] + 1; return k >= RV_N ? [RV_N, t] : [k, t, rvAdd(t, rvGap(k))]; };
  function wcCtx(s) {   // 跟 plan() 用同一套分批、學習日、劃掉的字
    const sk = skipSet(s), lemOf = sk.size ? new Map(allP().map(w => [w.id, w.w])) : null;
    return { batches: s.studio ? studioBatches(s).out : (s.learn || {}), days: rvDays(s), keep: id => !lemOf || !sk.has(lemOf.get(id)) };
  }
  // 每個字現在的時鐘：C 字 → [k, 最後日期, 下次到期]；pos 字 → 原本是哪天第幾組第幾個
  function wcSync(s, batches, t, keep, days) {
    const sk = skipSet(s), dkF = wcDecks || (sk.size > 0 && dkFit(s)), ready = dkF || !sk.size, wcp = s.wcp || {}, mr = rvAdd(t, 1);
    const sure = !sk.size || (dkF && (() => { const A = allP(), W = new Set(A.map(w => w.w)); if ([...sk].every(w => W.has(w))) return true; const I = new Set(A.map(w => w.id)); return Object.values(batches).every(a => (a || []).every(id => !id || I.has(id))); })());   // 劃掉的字都認得出來（字庫沒載到、補充包沒解鎖就認不出，組會切錯）才把時鐘存下來
    const mat = sure && (!s.studio || !!(window.CNN && window.CNN.drill));   // 和電腦版連線的人：有電腦版分組資料的頁面才把時鐘存下來
    const ix = rvIdx(s), L = rvL(s, days), C = new Map(), pos = new Map(), wx = s.wx || {}; let wc = s.wc || {}, ch = false;
    for (const d of Object.keys(batches).sort()) {
      if (d > t) continue;
      const ids = (batches[d] || []).filter(keep);
      for (let a = 0, g = 0; a < ids.length; a += SIZE, g++) {
        const gi = ids.slice(a, a + SIZE), id = rvId(d, g), easy = d < t && rvEasy(s, id), ev = d < t ? rvEv(s, ix, id) : []; let base = null;
        gi.forEach((w, i) => {
          if (!w || pos.has(w)) return;
          pos.set(w, { d, g, i, id });
          if (easy || (wx[w] && +wx[w][0])) { C.set(w, [RV_N, '']); return; }
          let c = Array.isArray(wc[w]) ? wc[w] : null;
          if (!c) {
            if (d === t) { C.set(w, [0, t, rvAdd(t, 1)]); return; }
            if (!base) {
              const b0 = rvBase(s, d, id, L);
              if (!b0 && !ev.length && d < (s.gpm || '') && d < rvAdd(t, -60)) base = [RV_N, d];
              else { const [k, l, nx] = rvStep(b0, d, ev, t); base = k >= RV_N ? [RV_N, l] : [k, l, nx || rvAdd(l, rvGap(k))]; }
            }
            c = base;
            if (mat) { if (!s.wc) { wcKeep(); s.wc = wc = {}; } wc[w] = c.slice(); ch = true; }
          }
          if (c[1] > mr) { c = [Math.max(0, c[0] - 1), rvAdd(t, -1), t]; if (wc[w]) { wc[w] = c; ch = true; } }   // 日期調到未來時做的：退回那一次，今天再複習
          const pn = Array.isArray(wcp[w]) ? wcp[w].map(x => [x, true]) : [];
          for (const [x, v] of pn.length ? rvSort([...ev, ...pn]) : ev) {   // 別處（電腦版、舊版網頁）做完的這組、還沒算的日期
            if (x > t || wcFin(c) || x <= c[1] || c[2] > x || !rvOk(v)) continue;
            c = wcStep(c, x); if (wc[w]) { wc[w] = c; ch = true; }
          }
          C.set(w, c);
        });
        if (mat && !easy && ev.length) for (const [x, v] of ix.get(id) || []) { if (x > t || !rvOk(v)) continue; const o = ((s.wco = s.wco || {})[x] = s.wco[x] || []); if (!o.includes(id)) { o.push(id); ch = true; } }   // 算過了：之後劃字、組裡換了字也不會再算到別的字頭上
      }
    }
    return { C, pos, ready, mat, ch: ch || !!(L && L.dirty) };
  }
  function wcKeep() { try { const raw = localStorage.getItem(KEY); if (raw && !localStorage.getItem(KEY + '-prewc')) localStorage.setItem(KEY + '-prewc', raw); } catch (e) { /* 放不下就算了，舊欄位都還在 */ } }   // 換算以前先留一份舊存檔在這台
  // 到期的字湊組：同一次數、同一種（課本／其他，練習表不同）放一起；原本整組 10 個的維持原組（同一段故事），零頭照到期日、學的順序湊 10 個
  function wcPack(ws, C, pos, tbw) {
    const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0), P = new Map(), out = [];
    for (const w of ws) { const v = tbw[w], key = C.get(w)[0] + (v == null ? 'u' : +v === 1 ? 'b' : 'g'); (P.get(key) || P.set(key, []).get(key)).push(w); }
    const put = a => out.push({ i: a, k: C.get(a[0])[0], u: a.reduce((m, w) => (C.get(w)[2] < m ? C.get(w)[2] : m), '9999') });
    for (const a of P.values()) {
      a.sort((x, y) => { const p = pos.get(x), q = pos.get(y); return cmp(C.get(x)[2], C.get(y)[2]) || cmp(p.d, q.d) || p.g - q.g || p.i - q.i; });
      const G = new Map(); for (const w of a) { const id = pos.get(w).id; (G.get(id) || G.set(id, []).get(id)).push(w); }
      const rest = []; for (const w of a) { const x = G.get(pos.get(w).id); if (x.length < SIZE) rest.push(w); else if (x[0] === w) put(x); }
      for (let i = 0; i < rest.length; i += SIZE) put(rest.slice(i, i + SIZE));
    }
    return out;
  }
  // 今天的分組：排過就照排好的；後來才出現的到期字（另一台同步進來、救回來的）接在後面
  function wcToday(s, X, t) {
    const { C, pos, ready } = X, W = s.wct && s.wct.d === t && Array.isArray(s.wct.g) ? s.wct : { d: t, g: [] }, had = new Set(W.g.flatMap(x => x.i || []));
    const add = [...C].filter(([w, c]) => !had.has(w) && !wcFin(c) && c[2] <= t && c[1] < t).map(x => x[0]);
    const D = new Map();   // 今天在別處做完的（電腦版、換新版以前）：照原本那組列成已完成，才會算進今天的量
    for (const [w, c] of C) { if (had.has(w) || c[1] !== t || !c[0]) continue; const p = pos.get(w); if (p.d === t || (((s.rvx || {})[p.id] || {}).s || []).includes(t) || (W.k || []).includes(w)) continue; (D.get(p.id) || D.set(p.id, []).get(p.id)).push(w); }
    if (add.length || D.size) { const g = [...W.g, ...[...D.values()].map(i => ({ i, k: C.get(i[0])[0] - 1, u: t })), ...wcPack(add, C, pos, s.tbw || {})], N = { ...W, d: t, g }; if (ready) { s.wct = N; X.ch = true; } return N; }
    return W;
  }
  // 做完（或跳過）一組：組裡今天到期、還沒做的字各自往後排
  function wcMark(s, ids, t, skip) {
    const { batches, days, keep } = wcCtx(s), { C, pos, mat } = wcSync(s, batches, t, keep, days), n = new Map(), hit = [];
    if (mat && !s.wc) { wcKeep(); s.wc = {}; }
    for (const w of ids) {
      const c = C.get(w); if (wcFin(c) || c[1] >= t || c[2] > t) continue;
      if (mat || (s.wc || {})[w]) s.wc[w] = wcStep(c, t); else (s.wcp = s.wcp || {})[w] = [...new Set([...(s.wcp[w] || []), t])].sort();
      hit.push(w); const id = pos.get(w).id; n.set(id, (n.get(id) || 0) + 1);
    }
    if (skip) {
      if (!s.wct || s.wct.d !== t) s.wct = { d: t, g: [] };
      s.wct.k = [...new Set([...(s.wct.k || []), ...hit])];
      const S = new Set(s.wct.g.flatMap(x => x.i || [])), i = hit.filter(w => !S.has(w)); if (i.length) s.wct.g.push({ i, k: 0, u: t });
    } else for (const [id, m] of n) {
      const o = ((s.wco = s.wco || {})[t] = s.wco[t] || []), key = `${t}|${id}`;
      s.done[key] = Math.min(SIZE, (o.includes(id) ? +s.done[key] || 0 : 0) + m); if (!o.includes(id)) o.push(id);
    }
    return n.size;
  }
  const wcSkN = (s, t) => {   // 今天跳過／標太簡單的組數（算進今天的量）
    if (!s.wct || s.wct.d !== t) return 0;
    const K = new Set(s.wct.k || []), wx = s.wx || {}, off = w => K.has(w) || (wx[w] && +wx[w][0] && ymd(new Date(+wx[w][1])) === t);
    return s.wct.g.filter(x => (x.i || []).length && x.i.every(off)).length;
  };
  // 60 天前的紀錄清掉以前，把每組最慢的那個字記回 s.gp0：萬一要換回舊程式，不會又從頭排
  function wcFold(s, cut) {
    const ids = new Set(); for (const [d, a] of Object.entries(s.wco || {})) if (d < cut) for (const id of a) ids.add(id);
    if (!ids.size) return;
    const t = ymd(), { batches, days, keep } = wcCtx(s), { C, pos } = wcSync(s, batches, t, keep, days), M = new Map(), gp = (s.gp0 = s.gp0 || {});
    for (const [w, c] of C) { const id = pos.get(w).id, m = M.get(id); if (ids.has(id) && c[1] && (!m || c[0] < m[0])) M.set(id, c); }
    for (const [id, c] of M) if (!Array.isArray(gp[id]) || c[0] > (+gp[id][0] || 0)) gp[id] = c.slice();
  }
  const wcLeft = gr => { try { const s = load(), t = ymd(), { batches, days, keep } = wcCtx(s), { C } = wcSync(s, batches, t, keep, days); return gr.ids.some(w => { const c = C.get(w); return !wcFin(c) && c[1] < t && c[2] <= t; }); } catch (e) { return !gr.done; } };   // 這組今天還有沒複習的字
  // 今天的複習組（排在新單字後面）：今天學的（第一天）→ 待補（越久的越前面）→ 今天到期的（照第幾次、日期）
  function rvPlan(s, batches, t, keep, due, groups, days) {
    const X = wcSync(s, batches, t, keep, days), W = wcToday(s, X, t), C = X.C, used = new Set(), no = {};
    const td = (batches[t] || []).filter(keep); let b = null;
    for (let k = 0, g = 0; k < td.length; k += SIZE, g++) {
      const ids = td.slice(k, k + SIZE); if (!b) { b = { date: t, stage: 1, ids: [], late: false }; due.push(b); }
      b.ids.push(...ids); groups.push({ b, g, ids, done: rvFull(s.done[`${t}|${t}|${g}`], ids.length), rv: null });
    }
    const K = new Set(W.k || []);
    const ok = w => { if (used.has(w) || K.has(w) || !keep(w) || !C.has(w)) return false; const c = C.get(w); return c[1] === t || (!wcFin(c) && c[2] <= t); };   // 劃掉的、太簡單的、已經不用今天做的：不列
    const L = W.g.map((x, j) => ({ x, j, late: x.u < t })).sort((p, q) => q.late - p.late || (p.late ? (p.x.u < q.x.u ? -1 : p.x.u > q.x.u ? 1 : 0) : 0) || p.x.k - q.x.k || p.j - q.j);
    b = null;
    for (const { x, late } of L) {
      const ids = x.i.filter(ok); if (!ids.length) continue; ids.forEach(w => used.add(w));
      const st = x.k + 2, nk = st + (late ? 'L' : '');
      if (!b || b.stage !== st || b.late !== late) { b = { date: '', stage: st, ids: [], late }; due.push(b); }
      const g = no[nk] = no[nk] == null ? 0 : no[nk] + 1;
      b.ids.push(...ids);
      groups.push({ b, g, ids, done: ids.every(w => C.get(w)[1] === t), rv: { id: 'w', k: x.k, due: x.u } });
    }
    return X.ch;
  }
  // 完成紀錄要被清掉之前（60 天）：照跟 rvGroup 一樣的算法（含跳過），把 cut 以前的算進 s.gp0，時鐘不會倒退
  function rvFold(s, cut) {
    const ix = rvIdx(s), ids = new Set();
    for (const [id, a] of ix) if (a.length && a[0][0] < cut) ids.add(id);
    if (!ids.size) return;
    const gp = (s.gp0 = s.gp0 || {});
    let L;
    for (const id of ids) {
      const d = id.slice(0, 10);
      let b0 = Array.isArray(gp[id]) ? gp[id] : null;
      if (!b0 && d < (s.gpm || '')) { if (L === undefined) { try { L = rvL(s, rvDays(s)); } catch (e) { L = null; } } b0 = L ? rvLegacy(d, L.days, L.mi, s.gpm) : null; }   // 改規則以前的組：起點照舊排程推（跟 rvGroup 一樣）
      const [k, l, nx] = rvStep(b0, d, rvEv(s, ix, id), cut);
      if (!b0 || k !== (+b0[0] || 0) || l !== b0[1]) gp[id] = nx ? [k, l, nx] : [k, l];
    }
  }
  // ⋯ 選單：跳過這次／這組太簡單（都先確認一次）
  function rvMenu(gr, after) {
    if (!gr || !gr.rv) return;
    const nm = gName(gr);
    const w = document.createElement('div'); w.className = 'cnr-dlg';
    w.innerHTML = `<div class="cnr-dbox"><div class="cnr-dt">${esc(nm)}</div>
      <p class="muted small" style="margin:6px 0 10px">${gr.b.late ? '這組的複習在等你補。' : '這組今天要複習。'}覺得太簡單可以跳過：</p>
      <div style="display:flex;flex-direction:column;gap:8px">
        <button class="btn" data-a="skip">⏭ 跳過這次<small style="display:block;font-weight:400;opacity:.75">這次算複習過，下一次照時間往後排；這次不給獎勵</small></button>
        <button class="btn" data-a="easy">✓ 這組太簡單，不用再複習<small style="display:block;font-weight:400;opacity:.75">之後不再出現；「今日」最下面可以救回來</small></button>
        <button class="btn" data-a="x">取消</button></div></div>`;
    document.body.appendChild(w);
    const close = () => w.remove();
    w.onclick = e => {
      if (e.target === w) return close();
      const b = e.target.closest('button[data-a]'); if (!b) return;
      const a = b.dataset.a; if (a === 'x') return close();
      if (!confirm(a === 'skip' ? `確定跳過「${nm}」這次的複習？（這次不給獎勵）` : `確定「${nm}」太簡單，之後都不用再複習？`)) return;
      const s = load(), t = ymd();
      if (a === 'skip') wcMark(s, gr.ids, t, true);
      else { const now = Date.now(); s.wx = s.wx || {}; for (const w of gr.ids) s.wx[w] = [1, now]; }
      save(s);
      if (window.Sync && Sync.pushSoon) setTimeout(() => Sync.pushSoon(), 0);
      close(); toast(a === 'skip' ? '跳過這次了，下一次照時間排' : '這組不用再複習了', 2500);
      setTimeout(qxCheck, 300);   // 剩下的都做完了：清心印照常
      if (after) after();
    };
  }
  // 標成太簡單的組：今日任務最下面列出來，可以救回來
  function rvEasyList(s) {
    const out = [];
    for (const [id, x] of Object.entries(s.rvx || {})) if (x && x.e && +x.e[0]) out.push(id);
    const T = new Set(); for (const e of Object.values(s.wx || {})) if (e && +e[0]) T.add(+e[1]);
    return [...out.sort(), ...[...T].sort((a, b) => a - b).map(x => 'w|' + x)];
  }
  function rvEasyLab(id) {
    if (!id.startsWith('w|')) return `${id.slice(5, 10).replace('-', '/')} 第 ${+id.slice(11) + 1} 組`;
    const by = new Map(allP().map(w => [String(w.id), w.w])), a = Object.entries(load().wx || {}).filter(([, e]) => e && +e[0] && +e[1] === +id.slice(2)).map(([w]) => by.get(w)).filter(Boolean);
    return a.length ? `${a[0]}${a.length > 1 ? ` 等 ${a.length} 個字` : ''}` : '這組字';
  }
  function rvUnEasy(id) {
    if (id.startsWith('w|')) {
      const s = load(), now = Date.now(), ws = Object.entries(s.wx || {}).filter(([, e]) => e && +e[0] && +e[1] === +id.slice(2)).map(([w]) => w);
      for (const w of ws) s.wx[w] = [0, now];
      save(s);
      if (window.Sync && Sync.pushSoon) setTimeout(() => Sync.pushSoon(), 0);
      return;
    }
    const s = load(), x = ((s.rvx = s.rvx || {})[id] = s.rvx[id] || {});
    x.e = [0, Date.now()]; save(s);
    if (window.Sync && Sync.pushSoon) setTimeout(() => Sync.pushSoon(), 0);
  }
  (() => { const st = document.createElement('style'); st.textContent = '.cnr-more{position:absolute;bottom:6px;right:8px;font-size:15px;line-height:1;padding:4px 9px;border-radius:999px;border:1px solid var(--line,#dde2ee);background:var(--bg,#f4f6fb);color:var(--muted,#6b7385);z-index:2}.cnr-more:hover{border-color:#7c5cff;color:#7c5cff}.tm-L .cnr-more{right:auto;left:6px}#cnrList .tm-map .tm-n .cnr-more{bottom:auto;top:62px;font-size:14px;padding:4px 7px;background:#fff;box-shadow:0 2px 0 #0001}#cnrList .tm-map .tm-L .cnr-more{left:6px;right:auto}#cnrList .tm-map .tm-R .cnr-more{right:6px;left:auto}.cnr-late{display:inline-block;margin-left:4px;padding:0 6px;border-radius:999px;background:#fff1d6;color:#9a5b00;font-size:12px;font-weight:700}.cnr-easy{margin-top:10px;font-size:13px;color:var(--muted,#6b7385)}.cnr-easy button{font-size:12px;padding:2px 8px;margin:2px 4px;border-radius:999px;border:1px solid var(--line,#dde2ee);background:#fff;cursor:pointer}'; document.head.appendChild(st); })();
  /* ── 文法也有自己的時鐘、跟字組綁（2026-12-22 使用者「就是文法也有時鐘跟字組綁 至少國高中是這樣」「不是切3段嗎」）──
     單位＝「字庫|課|第幾段」：一課的文法式照學習地圖同一套平均切 3 段（cut＝round(N·k/3)；組數少於 3 就切組數段），一段一份。
     國中：Gram.LIST 的翰林／康軒課次（lmGramIds）；高中：Gram.HSMAP[字庫][課]（hsh 用 hsj 的）。會考補充、托福雅思沒有文法。
     這一段第一次學完那天＝第 1 天：這段的單字組都背過（s.learn 裡最晚那天），或學習地圖這段的文法式都練過（gf 最晚那天），取早的。
     之後第 2、4、7、15 天複習（跟單字同一套 OFFSETS／rvStep），沒做就留著等、可以跳過／太簡單；一段兩組字，文法只出一次。
     複習內容：這段每一式＝法卡＋2 題沒做過的題（Gram.review），做完（沒有中途離開）就算這次做過。
     存檔 s.rvg = { '字庫|課|段': { dn: [做過的日期…], s: [跳過的日期…], e: [1 太簡單／0 救回來, 改的時間] } }（sync.js mergeRv 合併） */
  const GV_MAX = 3;   // 文法複習一次最多幾式
  const gvDeckOK = did => isJH(did) ? !!LM_DECKS[did] : /^hs[a-z]$/.test(did || '');
  function gvIds(did, les) {   // 這一課的招
    if (!window.Gram) return [];
    if (isJH(did)) return lmGramIds(did, les);
    const hd = did === 'hsh' ? 'hsj' : did; if ((LM_DECKS[hd] || {}).hs) return lmGramIds(hd, les);   // HSMAP_20261225：和地圖同一張核對過的表；沒把握的課沒有文法
    const H = Gram.HSMAP || {}, m = H[did] || (did === 'hsh' ? H.hsj : null) || {};
    return (m[les] || []).filter(id => (Gram.MOVES || []).some(x => x.id === id));
  }
  function gvDecks(ids, ws) {   // 背過的字落在哪些有文法的課本字庫
    const lw = new Set(); for (const id of ids) { const w = ws.get(id); if (w) lw.add(w.w); }
    if (!lw.size) return [];
    return Object.entries(DECKS()).filter(([did, d]) => gvDeckOK(did) && (d.words || []).some(x => lw.has(x.w))).map(([did]) => did);
  }
  /* ── 文法總測驗（2026-12-22 使用者「還是複習的時候文法就用總測驗就好了」「每一題下面最好跟以前一樣有附上該字的法卡 (沒例句版本) 點了就跑出來」）──
     今日任務每天只有一站「📘 文法總測驗」：今天到期幾式就考幾題（最多 GQ_N＝15），一式 1 題，混在一起考（沿用文法總複習的出題和畫面，題目下面有「📖 看法訣」可以展開）。
     每一式自己一個時鐘 s.rvf = { '招id:式': { k 複習過幾次, l 上次答對的日期, d 下次到期, e [1 太簡單／0 救回來, 時間] } }：
       答對＝照 2、4、7、15 天往後排（跟單字同一套 OFFSETS）；答錯＝明天排最前面再出一次（w）；沒抽到的留著，之後先出（拖最久的先）。
       還沒有 rvf 的式：照它那一段原本的時鐘（s.rvg 的第 1 天、做過、跳過）算出現在的位置，不倒退。
     做完這一站（不用滿分）＝今天文法完成：s.gqd[日期] = ['d' 做完／'s' 跳過, 題數, 答對]。⋯ 跳過＝今天文法算完成、不給獎勵、那幾式明天照樣出；太簡單可以挑單一式。
     修練點：答對的式每式 1 點（跟文法分頁到期複習過關一樣，ptAdd 'gr'）。 */
  const GQ_N = 15;   // 自動：到期幾式就考幾題，最多 15 題（2026-12-22）
  // 每一段文法（字庫|課|段）的時鐘位置：[{ key, did, les, part, D, fs: 全部式, k, l, due, fin }]（只算第 1 天在今天以前的）
  let gvMemo = null;
  function gvParts(p) {
    if (!window.Gram || !wcDecks) return [];
    const s = load(), t = ymd(), lrn = new Map();
    let src = s.learn || {};
    if (s.studio) { try { src = studioBatches(s).out; } catch (e) { /* */ } }   // 電腦版：跟單字組同一套學的日期
    const gk = s => t + '|' + Object.entries(src).map(([d, a]) => d + ':' + (a || []).length).join(',') + '|' + Object.values((s.lmap || {}).L || {}).reduce((m, r) => Math.max(m, +(r && r.t) || 0), 0) + '|' + JSON.stringify(s.rvg || {}) + '|' + JSON.stringify(s.skip || {}), mk = gk(s);
    if (gvMemo && gvMemo.k === mk) return gvMemo.v;
    for (const d of Object.keys(src).sort()) for (const id of src[d] || []) if (id && !lrn.has(id)) lrn.set(id, d);
    const sk = skipSet(s);
    const ws = new Map(allP().map(w => [w.id, w])), touched = gvDecks(lrn.keys(), ws);
    const out = [], L = (s.lmap || {}).L || {}, rx = s.rvg || {}, fix = {};
    for (const did of touched) {
      let gs; try { gs = jhGroups(did, p); } catch (e) { gs = []; }
      const byL = new Map(); for (const g of gs) { if (!byL.has(g.b.les)) byL.set(g.b.les, []); byL.get(g.b.les).push(g); }
      for (const [les, lg] of byL) {
        if (!lg.some(g => g.ids.some(id => lrn.has(id)))) continue;
        const gi = gvIds(did, les); if (!gi.length) continue;
        const U = [];
        for (const id of gi) { const m = (Gram.MOVES || []).find(x => x.id === id), F = ((m || {}).forms || []).length; for (let i = 0; i < F; i++) U.push([id, i]); }
        if (!U.length) continue;
        const n = lg.length, D = Math.max(1, Math.min(n, 3)), cut = (N, k) => (k >= D ? N : Math.min(N, Math.round(N * k / 3)));
        const gf = (L[lmKey(did, les)] || {}).gf || {};
        for (let dI = 0; dI < D; dI++) {
          const fs = U.slice(cut(U.length, dI), cut(U.length, dI + 1)); if (!fs.length) continue;
          const key = `${did}|${les}|${dI + 1}`, x = rx[key] || {};
          const ids = lg.slice(cut(n, dI), cut(n, dI + 1)).flatMap(g => g.ids).filter(id => !sk.has((ws.get(id) || {}).w));   // 劃掉的字不用等
          let d1 = '';
          if (ids.length && ids.every(id => lrn.has(id))) d1 = ids.map(id => lrn.get(id)).sort().pop();
          const gt = fs.map(([id, i]) => gf[id + ':' + i]);
          if (gt.every(Boolean)) { const gd = ymd(new Date(Math.max(...gt))); if (!d1 || gd < d1) d1 = gd; }
          if (x.d1 && (!d1 || x.d1 < d1)) d1 = x.d1;
          if (d1 && x.d1 !== d1 && d1 < t) fix[key] = d1;
          if (!d1 || !(d1 < t)) continue;   // 還沒學完、或今天才學
          const ev = rvSort([...(x.dn || []).map(c => [c, true]), ...(x.s || []).map(c => [c, true])]);
          const [k, l, nx] = rvStep(null, d1, ev, t);
          out.push({ key, did, les, part: dI + 1, D, fs, k, l, due: nx || rvAdd(l, rvGap(k)), fin: k >= RV_N || !!(x.e && +x.e[0]) });
        }
      }
    }
    if (Object.keys(fix).length) { const s2 = load(), r = (s2.rvg = s2.rvg || {}); for (const [k, d] of Object.entries(fix)) { r[k] = r[k] || {}; if (!r[k].d1 || d < r[k].d1) r[k].d1 = d; } save(s2); }
    gvMemo = { k: gk(load()), v: out };
    return out;
  }
  // 每一式的時鐘：有 rvf 用 rvf，沒有就照那一段的位置（同一式出現在好幾段：取最早到期的那段）
  function gqForms(p) {
    const s = load(), t = ymd(), F = s.rvf || {}, m = new Map(), gG = s.gram || {}, L6 = (s.lmap || {}).L || {};
    for (const pt of gvParts(p)) for (const [id, i] of pt.fs) {
      const fk = id + ':' + i, r = F[fk];
      // GRAM6_20261224：正在走地圖的課，文法分六天教，還沒教到的式不考
      const R6 = /^jh[hkn]$|^hs[gjabtvw]$/.test(pt.did) ? L6[lmKey(pt.did, pt.les)] : null;
      if (R6 && !R6.fin && !r && (Object.keys(R6.s || {}).length || R6.gf)) {
        const g6 = (R6.gf || {})[fk], lg = (R6.s || {}).gram || (R6.s || {})['gram' + pt.part];
        if (!g6 && !lg && !(gG.fd || {})[fk] && !((gG.m || {})[id] || {}).ok) continue;
        if (g6 && !pt.k && !pt.fin) { const g = ymd(new Date(+g6)); if (g > pt.l) { if (g >= t) continue; const q = m.get(fk), due = rvAdd(g, rvGap(0)); if (!q || due < q.d) m.set(fk, { fk, id, i, k: 0, l: g, d: due, fin: false }); continue; } }
      }
      if (r && typeof r === 'object') { if (!m.has(fk)) m.set(fk, { fk, id, i, k: +r.k || 0, l: r.l || '', d: r.d || '', w: !!r.w, fin: (+r.k || 0) >= RV_N || !!(r.e && +r.e[0]) }); continue; }
      if (pt.fin) continue;
      const o = m.get(fk); if (o && !(pt.due < o.d)) continue;
      m.set(fk, { fk, id, i, k: pt.k, l: pt.l, d: pt.due, fin: false });
    }
    return [...m.values()].filter(x => !x.fin && x.d);
  }
  const gqShuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // 今天的文法站：[] 或 [{ key: 'gq', fs: [[招id, 式]…], n, late, done, defer 排到之後幾式 }]
  function gvPlan(p) {
    if (!window.Gram) return [];
    const s = load(), t = ymd(), dn = (s.gqd || {})[t];
    const due = gqDue(p, t);
    if (Array.isArray(dn)) return [{ key: 'gq', fs: [], n: +dn[1] || 0, ok: +dn[2] || 0, skip: dn[0] === 's', late: false, done: true, defer: due.length }];
    // 今天中途離開過（✕ 先停在這裡）：s.gqa＝[日期, 已答題數, 答對數]；已答的式時鐘已經往後排，不會再出；這次只出剩下的題數（2026-12-22 實測）
    const a = gqA(s, t), left = Math.max(0, GQ_N - a[1]);
    if (!due.length || !left) return a[1] ? [{ key: 'gq', fs: [], n: a[1], ok: a[2], skip: false, late: false, done: true, defer: due.length }] : [];
    const pick = due.slice(0, left);
    return [{ key: 'gq', fs: pick.map(x => [x.id, x.i]), forms: pick, n: pick.length, k0: a[1], ok0: a[2], late: pick.some(x => x.d < t), done: false, defer: due.length - pick.length }];
  }
  let gqGen = 0;   // 文法總測驗的世代（見 gvPlay）
  // 手機上一頁離開測驗：先結束測驗（做過的題照記），而且不再換頁（上一頁本身已經回去了）
  window.addEventListener('popstate', e => { try { if (e.state && (e.state.cnr === 2 || e.state.gwov)) return; if (!document.getElementById('gvWrap')) return; gqGen++; if (window.Gram && Gram.reviewing && Gram.reviewing()) Gram.reviewStop(); } catch (x) { /* */ } });   // 還停在測驗頁（例如關掉學習成長視窗）不算離開
  const gqA = (s, t) => (Array.isArray(s.gqa) && s.gqa[0] === t ? [t, +s.gqa[1] || 0, +s.gqa[2] || 0] : [t, 0, 0]);
  // 到期的式（答錯的先、再來拖最久的）
  function gqDue(p, t) {
    return gqForms(p).filter(x => x.d <= t).sort((a, b) => ((b.w ? 1 : 0) - (a.w ? 1 : 0)) || (a.d < b.d ? -1 : a.d > b.d ? 1 : a.l < b.l ? -1 : a.l > b.l ? 1 : 0));
  }
  /* 做完今天的總測驗、還有排到之後的式：「＋ 再考 N 題」多消化（2026-12-22 實測回饋）；獎勵規則一樣（答對每式 1 修練點），紀錄加在今天上 */
  function gqMore() {
    const t = ymd(), due = gqDue(plan(), t), pick = due.slice(0, GQ_N);
    if (!pick.length) return showList('', 'today');
    gvPlay({ key: 'gq', fs: pick.map(x => [x.id, x.i]), forms: pick, n: pick.length, late: false, done: false, extra: true, defer: due.length - pick.length });
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-gqmore]'); if (b) { e.preventDefault(); gqMore(); } });
  const gvName = () => '文法總測驗';
  function gvHtml(gv) {
    if (!gv.length) return '';
    const g = gv[0];
    let h = `<div class="cnr-batch">📘 ${g.late && !g.done ? '⏳ ' : ''}文法總測驗<span>今天到期的文法式混在一起考，一式 1 題・題目下面可以看法訣</span></div><div class="cnr-groups">`;
    h += `<button class="cnr-g cnr-gc cnr-gram ${g.done ? 'done' : ''}" data-gv="gq" data-n="${g.n}">${g.done ? '' : '<span class="cnr-more" role="button" title="跳過今天／太簡單">⋯</span>'}<b>📘 文法總測驗 ${g.done ? '✓' : ''}${g.late && !g.done ? '<span class="cnr-late">待補</span>' : ''}</b><small>${g.done ? (g.skip ? '今天跳過了' : `答對 ${g.ok} / ${g.n} 題`) : (g.k0 ? `還有 ${g.n} 題（今天已答 ${g.k0} 題）` : `${g.n} 題・不用滿分，做完就算`)}</small></button>`;
    h += '</div>';
    if (g.defer && !(g.done && g.skip)) h += `<div class="cnr-capw">⚠️ 文法排到之後 ${g.defer} 式，建議少加新字或多做幾天總測驗${g.done ? '' : '（做完今天的可以再多考）'}</div>`;
    if (g.done && !g.skip && g.defer) h += `<button class="cnr-more1" data-gqmore="1">＋ 再考 ${Math.min(GQ_N, g.defer)} 題<small>提前做排到之後的文法（還有 ${g.defer} 式）</small></button>`;
    return h;
  }
  function gqSave(f) { const s = load(); f(s); save(s); if (window.Sync && Sync.pushSoon) setTimeout(() => Sync.pushSoon(), 0); }
  // 一題做完：答對往後排、答錯明天再出
  function gqRec(s, it, fm, t) {
    const F = (s.rvf = s.rvf || {}), fk = it.id + ':' + it.fi, o = F[fk] && typeof F[fk] === 'object' ? F[fk] : { k: fm ? fm.k : 0, l: fm ? fm.l : '' };
    if (it.ok > 0) { const k = Math.min(RV_N, (+o.k || 0) + 1); F[fk] = { ...o, k, l: t, d: k >= RV_N ? '' : rvAdd(t, rvGap(k)) }; delete F[fk].w; }
    else F[fk] = { ...o, d: rvAdd(t, 1), w: 1 };   // 答錯：明天排最前面再出一次
  }
  async function gvPlay(g) {
    if (!g || g.done) return;
    if (depth === 1) { history.pushState({ cnr: 2 }, ''); depth = 2; }
    screen(`<div class="stack" id="gvWrap"><div class="row" style="justify-content:space-between"><button class="cnr-back" id="gvBk">← 今日任務</button><b>📘 文法總測驗</b></div><div class="stack" id="gramRoot"><p class="muted">載入中…</p></div></div>`, { crumb: '文法總測驗' });
    // 這一次測驗的世代：換頁（← 今日任務、✕ 先停、手機上一頁）只做一次；舊測驗的 done 晚到也不會再換頁、不會關掉新開的測驗（2026-12-22 實測）
    const my = ++gqGen;
    const back = () => { if (my !== gqGen) return; gqGen++; const r = document.getElementById('gramRoot'); if (r && r.isConnected) toList('', 'today'); };
    document.getElementById('gvBk').onclick = () => { try { Gram.reviewStop(); } catch (e) { /* */ } back(); };
    await lmGramLoad();
    const el = document.getElementById('gramRoot');
    if (my !== gqGen) return;   // 載入中就離開了
    if (!el || !window.Gram || !Gram.mixTest) { if (el) el.innerHTML = '<p class="muted">文法載入失敗，請檢查網路。</p>'; return; }
    const store = { get: () => load().gram, set: x => { const st = load(); st.gram = x; save(st); }, say: tx => { try { Speech.stop(); Speech.say(tx, 0.85); } catch (e) { /* */ } }, levelUp: Lv => toast(`📜 御字術升到第 ${Lv} 層`, 3000) };
    const byK = new Map((g.forms || []).map(x => [x.fk, x]));
    Gram.mixTest(gqShuf(g.fs), r => {
      const t = ymd(), items = (r && r.items) || [], ok = items.filter(x => x.ok > 0).length, wrNow = items.filter(x => !(x.ok > 0)).map(x => [x.id, x.fi]);
      let tot = items.length, tok = ok, wrAll = wrNow;
      if (items.length || !r.partial) gqSave(s => {
        for (const it of items) gqRec(s, it, byK.get(it.id + ':' + it.fi), t);
        const G = (s.gqd = s.gqd || {});
        if (g.extra) { if (!r.partial) { const o = Array.isArray(G[t]) && G[t][0] === 'd' ? G[t] : null; G[t] = o ? ['d', (+o[1] || 0) + items.length, (+o[2] || 0) + ok] : ['d', items.length, ok]; } return; }
        const a = gqA(s, t); tot = a[1] + items.length; tok = a[2] + ok;
        wrAll = [...(Array.isArray(s.gqw) && s.gqw[0] === t ? s.gqw[1] || [] : []), ...wrNow];   // 今天前面幾段答錯的式也列進結果頁
        if (r.partial && tot < GQ_N) { if (items.length) { s.gqa = [t, tot, tok]; s.gqw = [t, wrAll]; } return; }   // 中途離開：記下今天答了幾題、錯了哪幾式，下次接著考剩下的
        G[t] = ['d', tot, tok]; delete s.gqa; delete s.gqw;
      });
      if (ok) ptAdd('gr', ok);   // 修練點：答對的式每式 1 點
      if (!r || (r.partial && (g.extra || tot < GQ_N))) return back();   // 中途離開：做過的題照算，這一站還沒完成
      todayPing();
      if (my === gqGen) gqResult(el, wrAll, tok, tot, back);   // 結果頁已經寫了答對幾題：不另外跳提示（會蓋住按鈕）
    }, { el, store, k0: g.k0 || 0 });
  }
  // 結果頁：這次答對幾題、答錯的式列出來（點開看法卡），再回今日任務（2026-12-22 實測回饋）
  function gqResult(el, wrong, ok, n, back) {
    if (!el || !el.isConnected) return;
    const seen = new Set(), wr = wrong.filter(([id, fi]) => !seen.has(id + ':' + fi) && seen.add(id + ':' + fi)).map(([id, fi]) => { const m = (Gram.MOVES || []).find(y => y.id === id), f = m && m.forms[fi]; return f ? { m, f } : null; }).filter(Boolean);
    el.innerHTML = `<div class="gr-card" style="text-align:center"><div style="font-size:40px">${wr.length ? '📘' : '🎉'}</div><div style="font-size:22px;font-weight:900;margin:4px 0">答對 ${ok} / ${n} 題</div><p class="muted small" style="margin:0">${wr.length ? '答錯的式明天會再考一次；點開看法卡' : '全部答對！這幾式下次會隔久一點再考'}</p></div>`
      + wr.map(x => `<details class="gr-peek"><summary>❌ ${esc(x.m.name)}・${esc(x.f.n)}</summary><div class="gr-ct">${esc(x.f.n)}</div><div class="gr-cp">${x.f.p}</div></details>`).join('')
      + `<button class="btn primary big" id="gqBack" style="width:100%;margin-top:12px">回今日任務</button>`;
    window.scrollTo(0, 0);
    el.querySelector('#gqBack').onclick = back;
    el.querySelectorAll('.gr-peek').forEach(d => (d.ontoggle = () => { if (!d.open) try { Speech.stop(); } catch (e) { /* */ } }));
  }
  // ⋯：跳過今天／挑太簡單的式
  function gvMenu(g) {
    if (!g || g.done) return;
    const nm = f => { const m = (Gram.MOVES || []).find(x => x.id === f[0]), fo = m && m.forms[f[1]]; return m ? `${m.name}${fo ? '・' + fo.n : ''}` : f[0]; };
    const w = document.createElement('div'); w.className = 'cnr-dlg';
    w.innerHTML = `<div class="cnr-dbox"><div class="cnr-dt">📘 文法總測驗</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">
        <button class="btn" data-a="skip">⏭ 今天跳過<small style="display:block;font-weight:400;opacity:.75">今天的文法算完成，但不給獎勵；這幾式明天照樣出</small></button>
        <details><summary class="btn" style="display:block">✓ 有幾式太簡單，不用再複習 ▾</summary><div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">${g.fs.map((f, j) => `<button class="btn small" data-e="${j}" style="text-align:left">✓ ${esc(nm(f))}</button>`).join('')}</div></details>
        <button class="btn" data-a="x">取消</button></div></div>`;
    document.body.appendChild(w);
    w.onclick = e => {
      if (e.target === w) return w.remove();
      const eb = e.target.closest('button[data-e]');
      if (eb) { const f = g.fs[+eb.dataset.e]; if (!confirm(`「${nm(f)}」太簡單，之後都不用再複習？`)) return;
        gqSave(s => { const F = (s.rvf = s.rvf || {}), fk = f[0] + ':' + f[1], o = F[fk] && typeof F[fk] === 'object' ? F[fk] : {}; const fm = (g.forms || []).find(x => x.fk === fk); F[fk] = { k: fm ? fm.k : 0, l: fm ? fm.l : '', d: fm ? fm.d : ymd(), ...o, e: [1, Date.now()] }; });
        w.remove(); toast('這一式不用再複習了', 2500); showList('', 'today'); return; }
      const b = e.target.closest('button[data-a]'); if (!b) return;
      if (b.dataset.a === 'x') return w.remove();
      if (!confirm('確定今天的文法總測驗跳過？（今天不給獎勵）')) return;
      gqSave(s => { (s.gqd = s.gqd || {})[ymd()] = ['s', g.n, 0]; });
      w.remove(); toast('今天的文法跳過了', 2500); todayPing(); showList('', 'today');
    };
  }
  // 標成太簡單的：每一式（rvf）＋之前標的整段（rvg），今日任務最下面可以救回來
  function gqEasyUI() {
    try {
      const s = load(), items = [];
      for (const [fk, r] of Object.entries(s.rvf || {})) if (r && r.e && +r.e[0]) { const [id, i] = fk.split(':'), m = window.Gram && (Gram.MOVES || []).find(x => x.id === id), fo = m && m.forms[+i]; items.push(['f', fk, m ? `${m.name}${fo ? '・' + fo.n : ''}` : fk]); }
      for (const [k, x] of Object.entries(s.rvg || {})) if (x && x.e && +x.e[0]) items.push(['g', k, `${((DECKS()[k.split('|')[0]] || {}).name) || k.split('|')[0]} ${lesTx(k.split('|')[1])} 第 ${k.split('|')[2]} 段`]);
      if (!items.length) return;
      const box = document.createElement('div'); box.className = 'cnr-easy';
      box.innerHTML = `🚫 標成太簡單的文法：${items.map(([t, k, n], j) => `<button data-j="${j}">${esc(n)} ↩︎</button>`).join('')}`;
      (document.getElementById('cnrList') || document.body).appendChild(box);
      box.querySelectorAll('button[data-j]').forEach(x => (x.onclick = () => {
        const [t, k] = items[+x.dataset.j]; if (!confirm('救回來，照時間繼續複習？')) return;
        gqSave(s2 => { const R = t === 'f' ? (s2.rvf = s2.rvf || {}) : (s2.rvg = s2.rvg || {}); R[k] = R[k] || {}; R[k].e = [0, Date.now()]; });
        showList('', 'today');
      }));
    } catch (e) { /* */ }
  }
  // 今日任務：畫文法複習（要等 grammar.js 載入：沒載入就先載，載好再畫一次）
  let gvTried = false;
  function gvFor(p) {
    if (window.Gram && wcDecks) return gvPlan(p);
    if (!gvTried) {   // 有背過國高中課本字才去載 grammar.js（字庫還沒載好就先等字庫），載好再畫一次
      gvTried = true;
      const redraw = () => { if (window.Gram && document.getElementById('cnrList') && localStorage.getItem(TABKEY) === 'today') showList('', 'today'); };
      Promise.resolve(loadDecks()).catch(() => {}).then(() => {
        const s = load(), ws = new Map(allP().map(w => [w.id, w]));
        const any = gvDecks(Object.values(s.studio ? studioBatches(s).out : s.learn || {}).flat(), ws).length > 0;
        if (any) return lmGramLoad().then(redraw);
        gvTried = false; gvNone = true; todayPing();   // 還沒背過課本字：之後再看
      }).catch(() => { gvTried = false; });
    }
    return [];
  }
  let gvNow = [];   // 今日任務畫面上的文法段
  /* ── 每天最多複習幾組（2026-12-22 使用者「今日任務是不是也要貼心平衡一下複習的組數 做一個最多複習組數的選項 讓系統可以多的自己調到明天去」）──
     s.rvcap＝0 自動（預設）／3／5／8／12／-1 不限；s.rvcap_t＝改的時間（sync 誰後改用誰的，換裝置一樣）。
     自動＝4 × 每天新字組數（s.goal，最少 4）：每組要複習 4 次，穩定下來每天大約就是這麼多組。
     到期的組照原本順序（拖最久的先、再來今天到期的第二天那次…）取到上限；今天已經做完的照樣算進上限、留在清單上打勾。
     超過的這次先不出現，不會不見：明天它就是「待補」、排最前面；下一次間隔從真的複習那天算（每組時鐘本來就這樣）。
     s.rvmore＝[日期, n]：做完今天的之後按「再多複習一組」，今天上限 +n（提前做之後的）。
     文法另外算：每天一站「文法總測驗」（最多 GQ_N 題，見 gq 區塊），不佔單字組的上限。 */
  const RV_CAPS = [0, 3, 5, 8, 12, -1];
  let gvNone = false;   // 確定沒背過課本字（不用文法）：gvFor 查過才知道
  // 每天新字預設（2026-12-23 使用者「50 個降到 10 個」）：沒自己選過的新用戶 10 字；這天以前就有背單字紀錄的舊用戶照舊 50 字
  const GOAL_NEW_FROM = '2026-12-23';
  function goalN(s) {
    if (+s.goal) return +s.goal;
    let d0 = ''; try { d0 = [...Object.keys(s.learn || {}), ...(Array.isArray(s.days) ? s.days : []), ...Object.keys(s.done || {}).map(k => String(k).slice(0, 10))].filter(x => /^\d{4}-\d\d-\d\d$/.test(x)).sort()[0] || ''; } catch (e) { /* */ }
    return d0 && d0 < GOAL_NEW_FROM ? 5 : 1;
  }
  const rvAuto = s => Math.max(4, 4 * goalN(s));
  function rvCapN(s, t) {
    const v = +s.rvcap || 0, base = v < 0 ? Infinity : v > 0 ? v : rvAuto(s);
    const m = Array.isArray(s.rvmore) && s.rvmore[0] === t ? Math.max(0, +s.rvmore[1] || 0) : 0;
    return base + m;
  }
  // plan() 排好複習組之後：取到上限，其他的這次先拿掉；回傳 { cap, n 排到之後幾組 }
  function rvCap(s, t, due, groups) {
    const cap = rvCapN(s, t), out = { cap, n: 0 };
    const R = groups.filter(g => g.rv);
    const ws = wcSkN(s, t);
    if (R.length + ws <= cap && !Object.keys(s.rvx || {}).length) return out;
    const sk = new Set(); for (const [id, x] of Object.entries(s.rvx || {})) if (x && (((x.s || []).includes(t)) || (x.e && +x.e[0] && ymd(new Date(+x.e[1])) === t))) sk.add(id);   // 今天跳過／標太簡單的組也算今天的量（2026-12-22 實測回饋），不從之後補進來
    let used = R.filter(g => g.done).length + sk.size + ws;
    const drop = new Set();
    for (const g of R) { if (g.done) continue; if (used < cap) used++; else drop.add(g); }
    if (!drop.size) return out;
    for (let i = groups.length - 1; i >= 0; i--) if (drop.has(groups[i])) groups.splice(i, 1);
    for (let i = due.length - 1; i >= 0; i--) {
      const b = due[i], gs = groups.filter(g => g.b === b);
      if (!gs.length && b.stage > 1) { due.splice(i, 1); continue; }
      b.ids = gs.flatMap(g => g.ids);
    }
    out.n = drop.size;
    return out;
  }
  /* 今天的任務做到哪（一個地方判斷；地圖集章、儲物袋羅盤也用這個）：
     rvOK＝上限內的單字複習都做完（清心印照這個）；gvOK＝今天的文法站都做完；newOK＝今天的新字組都背完；allOK＝今日任務全部完成（今天什麼都沒有要做時也是 true）；
     didAny＝今天真的做完過至少一組單字或文法總測驗（照完成紀錄，跳過不算）。
     defer＝排到之後幾組，gvDefer＝文法排到之後幾式。p 不給就自己 plan()。 */
  function todayState(p) {
    p = p || plan();
    const rv = qxRv(p), M = rv.length, D = rv.filter(g => g.done).length;
    let gv = []; try { gv = gvFor(p); } catch (e) { /* */ }
    const gM = gv.length, gD = gv.filter(g => g.done).length, gOK = ((!!window.Gram && wcDecks) || gvNone) && gD >= gM;   // 文法還沒載入、也還不知道要不要：先當沒完成（載好會重畫）
    // 新字：今天真的背到每日目標才算（2026-12-22 實測：清單裡沒排新字時不能直接算完成）；字庫全部背完、沒有新字可加也算
    const newOK = !p.groups.some(g => (g.b.fresh || g.b.stage === 1) && !g.done) && (p.studio || p.doneNew >= p.goal || (!p.nFreshAll && !deckInfo().some(d => d.left > 0 || dkMiss(d.id))));
    const C = p.cap || { n: 0, cap: Infinity };
    const s0 = load(), t0 = ymd(), gq0 = (s0.gqd || {})[t0];
    const didAny = Object.entries(s0.done || {}).some(([k, v]) => k.startsWith(t0 + '|') && rvOk(v)) || (Array.isArray(gq0) && gq0[0] === 'd');   // 今天真的做完過一組單字（新字或複習）或文法總測驗（跳過不算）
    const st = { rvM: M, rvD: D, rvOK: D >= M, gvM: gM, gvD: gD, gvOK: gOK, newOK, allOK: newOK && D >= M && gOK,
             didAny, cap: C.cap, defer: C.n, goal: p.goal, doneNew: p.doneNew, gvDefer: gv[0] ? +gv[0].defer || 0 : 0 };
    // 有一欄（rvOK／gvOK／newOK／allOK）變了就發事件 'cnr:today'（儲物袋羅盤、地圖集章聽這個；2026-12-22）
    const sig = [st.rvOK, st.gvOK, st.newOK, st.allOK, st.didAny].join(',') + '|' + ymd();
    if (sig !== tdSig) { tdSig = sig; const d = { ...st }; setTimeout(() => { try { window.dispatchEvent(new CustomEvent('cnr:today', { detail: d })); } catch (e) { /* */ } }, 0); }
    return st;
  }
  let tdSig = '';
  const todayPing = () => setTimeout(() => { try { todayState(); } catch (e) { /* */ } }, 0);   // 做完一組單字／一站文法：重算一次（變了就發事件）
  try { window.CNR_todayState = () => todayState(); } catch (e) { /* */ }
  const rvCapLab = (v, s) => (v < 0 ? '不限' : v > 0 ? `~${v}組` : `自動 ~${rvAuto(s)}組`);
  function rvCapSel(p) {
    const s = load(), v = +s.rvcap || 0;
    return `<label class="cnr-goal cnr-rvcap" title="每天最多複習幾組；多的自動排到之後，不會不見">🔁 每天複習 <select id="cnrRvCap">${RV_CAPS.map(c => `<option value="${c}" ${c === v ? 'selected' : ''}>${rvCapLab(c, s)}</option>`).join('')}</select></label>`;
  }
  function rvCapWarn() {
    const s = load(), v = +s.rvcap || 0;
    return v > 0 && v < rvAuto(s) ? `<p class="cnr-capw" id="cnrCapW">⚠️ 照現在的新字量（每天 ~${goalN(s) * SIZE} 字），每天要複習大約 ${rvAuto(s)} 組，上限 ${v} 組會越堆越多。建議少加新字或調高上限。</p>` : '';
  }
  function rvMoreBtn(p) {
    const q = todayState(p);
    return q.rvM && q.rvOK && q.defer ? `<button class="btn cnr-more1" id="cnrMore1">＋ 再多複習一組<small>提前做排到之後的（還有 ${q.defer} 組）</small></button>` : '';
  }
  function rvCapBind() {
    const cs = document.getElementById('cnrRvCap');
    if (cs) cs.onchange = () => { const s = load(); s.rvcap = +cs.value; s.rvcap_t = Date.now(); save(s); if (window.Sync && Sync.pushSoon) Sync.pushSoon(); showList('', 'today'); };
    const mb = document.getElementById('cnrMore1');
    if (mb) mb.onclick = () => {
      const s = load(), t = ymd(), m = Array.isArray(s.rvmore) && s.rvmore[0] === t ? +s.rvmore[1] || 0 : 0;
      s.rvmore = [t, m + 1]; save(s); if (window.Sync && Sync.pushSoon) Sync.pushSoon();
      const p2 = plan(), k = p2.groups.findIndex(g => g.rv && !g.done);
      if (k < 0) return showList('', 'today');
      Speech.unlock(); play(p2, k);
    };
  }
  // 今日學習卡（tm）：膠囊放在「🎯 每天」旁邊、提醒放下面、複習格寫「今天 5 組・另外 9 組排到之後」、再多複習一組放大按鈕下面
  function rvCapTop(p, card, gr) {
    // 單字的組都做完了，但今日任務還沒全部完成：大按鈕不寫「今日任務完成」（2026-12-22 試用回饋）
    try {
      const fin = card.querySelector('.btn.big[disabled]'), q = fin && todayState(p);
      if (q && !q.allOK) {
        fin.disabled = false;
        if (!q.newOK) { fin.textContent = `✓ 今天的複習做完了，新字還差 ${Math.max(0, p.goal - p.doneNew)} 個`; fin.onclick = () => { Speech.unlock(); tuClick(); }; }
        else if (!q.gvOK && gvNow[0] && !gvNow[0].done) { fin.textContent = '✓ 單字做完了，還有 📘 文法總測驗'; fin.onclick = () => { Speech.unlock(); gvPlay(gvNow[0]); }; }
        else { fin.disabled = true; fin.textContent = '✓ 單字做完了'; }   // 文法還在載入／載入失敗：先不寫完成
      }
    } catch (e) { /* */ }
    const cl = card.querySelector('.cnr-rvcap'); if (cl && gr) gr.appendChild(cl);
    const w = document.getElementById('cnrCapW'); if (w && gr) gr.after(w);
    const big = card.querySelector('.btn.big'), mb = document.getElementById('cnrMore1'); if (mb && big) big.after(mb);
    const q = todayState(p), sr = card.querySelector('.cnr-st.tm-sr');
    if (sr && (q.defer || q.gvDefer)) sr.insertAdjacentHTML('beforeend', `<small class="tm-dfr">今天 ${q.rvM} 組・另外 ${[q.defer ? `${q.defer} 組` : '', q.gvDefer ? `文法 ${q.gvDefer} 式` : ''].filter(Boolean).join('＋')} 排到之後</small>`);
  }
  (() => { const st = document.createElement('style'); st.textContent = '.cnr-cut::after,.cnr-more::after{inset:auto!important;left:50%!important;top:50%!important;width:44px!important;height:44px!important;transform:translate(-50%,-50%)!important}'; document.head.appendChild(st); })();   // ✂ 和 ⋯ 點得到的範圍 44×44（外觀不變）
  (() => { const st = document.createElement('style'); st.textContent = '#cnrList .tm-top .cnr-goal.cnr-rvcap{border-color:#d0bfff;color:#6741d9}#cnrList .tm-top .cnr-rvcap select{color:#6741d9}.cnr-capw{margin:6px 0 0;font-size:12.5px;line-height:1.45;color:#9a5b00;background:#fff8e6;border:1px dashed #ffc078;border-radius:10px;padding:5px 9px}.cnr-more1{display:block;width:100%;margin-top:8px;border:2px dashed #b197fc;background:#f8f5ff;color:#5f3dc4;font-weight:800;border-radius:14px}.cnr-more1 small{display:block;font-weight:500;font-size:12px;opacity:.8}.tm-dfr{display:block;margin-top:3px;white-space:normal;word-break:break-all;font-size:11.5px;font-weight:600;color:#7a6a99;line-height:1.3}'; document.head.appendChild(st); })();
  /* ── 補充新字的建議字庫跟「上次用的」連動（2026-12-22 使用者「舊版本這裡的建議字庫跟單字那裏上次用的是連動的 現在還是嗎?」）──
     候選：① 單字分頁上次打開的字庫 cnnDeck（時間 cnnDeckT；卷／課＝那個字庫上次選的 cnrPackPick2／cnrJhLes）
           ② 學習地圖現在走的課 s.lmap.cur { d, l, t }（跟著帳號同步）
           ③ 上次篩字的字庫 cnnDeckLast（時間 cnnDeckLastT）
     取時間最近、而且補充新字視窗裡有的那一個當建議；卷也照它選（那一卷還有沒篩的字才算）。
     最近用的是國中課本字庫（翰林／康軒／南一，照課背、不用篩）：點新字格直接到單字分頁、選好那一課。 */
  function tuRecent() {
    const c = [];
    const d0 = localStorage.getItem('cnnDeck'); if (d0 && DECKS()[d0]) c.push({ d: d0, t: +localStorage.getItem('cnnDeckT') || 1, l: localStorage.getItem('cnrPackPick2:' + d0) || localStorage.getItem('cnrJhLes:' + d0) || '' });
    const cur = ((load().lmap || {}).cur) || {}; if (cur.d && DECKS()[cur.d]) c.push({ d: cur.d, t: +cur.t || 0, l: cur.l || '' });
    const d1 = localStorage.getItem('cnnDeckLast'); if (d1 && DECKS()[d1]) c.push({ d: d1, t: +localStorage.getItem('cnnDeckLastT') || 0, l: '' });
    const top = d0 && DECKS()[d0] ? [c.shift()] : [];   // NEXTGRP1226 單字分頁選過字庫：就照那個
    return top.concat(c.sort((a, b) => b.t - a.t));
  }
  (() => { const st = document.createElement('style'); st.textContent = '.tu-box .tu-f{display:flex;align-items:center;gap:8px;margin:8px 0;font-weight:800}.tu-box .tu-f span{flex:0 0 3.4em}.tu-box .tu-f select{flex:1;min-width:0;width:100%;min-height:44px;font-size:16px;font-weight:700;padding:6px 8px;border-radius:12px}.tu-box .tu-ws{margin:6px 0 10px;padding:8px 10px;border-radius:12px;background:rgba(127,140,170,.12);font-size:15px;line-height:1.5;overflow-wrap:anywhere}.tu-box .tu-go,.tu-box .tu-scr{display:block;width:100%;margin:8px 0 0}.tu-box .tu-scr[hidden]{display:none}.tu-box .tu-go small,.tu-box .tu-scr small{display:block;font-size:12.5px;font-weight:600;opacity:.85}#cnrList .tm-top .tm-sn .tm-nx{display:block;margin-top:5px;font-size:12px;font-weight:700;line-height:1.35;white-space:normal;color:inherit}'; document.head.appendChild(st); })();   // NEXTGRP1226
  function tuClick() {
    const p = plan(), n = p.goal - p.doneNew - p.groups.filter(x => x.b.fresh).reduce((a, g) => a + g.ids.length, 0);   // NEXTGRP1226
    if (deckInfo().some(d => d.total)) topUp(n > 0 ? n : SIZE, n <= 0); else tmScreen();
  }
  (() => { const st = document.createElement('style'); st.textContent = '#cnrList .tm-top .tm-sn .tm-go{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:0 4px;align-self:stretch;min-height:44px;margin-top:8px;padding:5px 8px;font-size:15.5px;font-weight:900;border-width:2px;border-radius:14px;white-space:normal;line-height:1.2;box-shadow:0 2px 0 #8ce99a}#cnrList .tm-top .tm-sn .tm-go small{font-size:12px;margin-left:0}'; document.head.appendChild(st); })();
  function plan() {
    const s = load(), t = ymd();
    let batches, seen, days;
    if (s.studio) {
      ({ out: batches, seen } = studioBatches(s));
      days = studyDays(s);
    } else {
      batches = s.learn || {};
      seen = new Set();
      for (const d of Object.keys(batches)) for (const id of batches[d]) seen.add(id);
      const set = new Set([t, ...s.days, ...Object.keys(batches)]);
      for (const k of Object.keys(s.done)) set.add(k.slice(0, 10));
      days = [...set].sort();
    }
    const nToday = days.length, due = [], groups = [];
    const sk = skipSet(s), lemOf = new Map(allP().map(w => [w.id, w.w])), keep = id => !sk.has(lemOf.get(id));
    // 最上面：還沒背過的新單字（照加入順序），照「每天背新字」的目標，扣掉今天已經背的；讀完一組，那組就從今天開始排複習
    const off = cnnOff(s);   // 沒用過影片單字的人：新字不自動排 CNN 的字（2026-12-23）
    const order0 = words().filter(w => !sk.has(w.w) && !(off && off.has(w.w))).sort(ordW).map(w => w.id);
    const goal = goalN(s) * SIZE, doneNew = ((s.learn || {})[t] || []).length;
    const freshAll = order0.filter(id => !seen.has(id));
    const fresh = freshAll.slice(0, Math.max(0, goal - doneNew));
    const fb = { fresh: true, total: freshAll.length };
    for (let k = 0, g = 0; k < fresh.length; k += SIZE, g++) {
      const ids = fresh.slice(k, k + SIZE);
      groups.push({ b: fb, g, ids, newIds: ids.slice(), isNew: true, done: false });
    }
    if (!s.gpm && rvMigrate(s, batches, days, t, keep)) save(s);   // 舊存檔第一次用每組時鐘：照舊排程記下每組現在的位置（2026-12-22）
    if (rvPlan(s, batches, t, keep, due, groups, days)) save(s);   // 每一組自己的複習時鐘（2026-12-22 使用者）
    const cap = rvCap(s, t, due, groups);   // 每天最多複習幾組：多的這次先排到之後（2026-12-22 使用者）
    // 背新單字：全部字（新加的接在最後），已經讀過、排進複習的組打記號
    const dueIds = new Set(groups.filter(g => !g.b.fresh).flatMap(g => g.ids));
    const order = words().slice().sort(ordW).map(w => w.id);
    // 背新單字：每個字庫（''＝影片的字）各自照順序每 10 個一組
    const all = [], deckOf = new Map(words().map(w => [w.id, w.deck || '']));
    for (const dk of [...new Set(order.map(id => deckOf.get(id)))]) {
      const ab = { all: true, deck: dk }, ord = order.filter(id => deckOf.get(id) === dk);
      for (let k = 0, g = 0; k < ord.length; k += SIZE, g++) {
        const ids = ord.slice(k, k + SIZE), newIds = ids.filter(id => !seen.has(id));
        all.push({ b: ab, g, ids, newIds, isNew: newIds.length > 0, learned: !newIds.length,
                   dueToday: ids.some(id => dueIds.has(id)), done: false });
      }
    }
    // 第一天（新單字＋今天背過的組）照順序編號
    let no = 0;
    for (const g of groups) if (g.b.fresh || g.b.stage === 1) g.no = no++;
    return { cap, today: t, nToday, due, groups, all, seen, dueIds, skipped: [...sk], studio: !!s.studio, total: order.length, goal, doneNew, nFreshAll: freshAll.length,
             learned: order.filter(id => seen.has(id)).length };
  }
  /* ---------- 學習成長（growth.js，和電腦版同一個檔）：資料照電腦版同樣的規則 ---------- */
  // 還沒做實力測驗時的「原本單字量」：大人先估 6000；小孩帳號（家長開的）從 0 開始（2026-12-14 使用者要的）
  const defBase = () => 0;   // 2026-12-18 使用者：沒測之前單字量一律 0（原本大人估 6000）
  // 托福、雅思建議從哪一段開始（2026-12-14 使用者）：單字量 ÷ 18,000（最多 1；18,000 是境界最高）＝ 在字庫裡的位置比例
  // 例：14,000 字 → 0.78 → 托福 4,007 字的第 3,116 個字那裡；那個字在哪一包，就從那一包開始。沒測過就第 1 包
  // 托福、雅思的段名「第 N 包・a–b」畫面上寫成「第 N 卷・a–b」（原本叫「重」，2026-12-15 改「卷」）（2026-12-14 使用者：呼應修仙）；存進度還是用原本的段名
  const ZHN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const lesTx = l => String(l || '').replace(/^第 (\d+) 包/, (_, n) => `第 ${n} 卷`).replace(/^基礎字(?!（)/, '基礎字（國中小）').replace(/^國中・/, '國中 2000 字・').replace('卷（國小）', '卷（國中小）');   // 多益第 3 卷畫面上叫「國中小」（2026-12-16 使用者）   // 2026-12-15 使用者：「重」改成「卷」
  // 很簡單的字（國中 2000、A1–A2）在最後的「基礎字」，不算重數
  const tested = () => { try { return (load().gcfg || {}).hb != null; } catch (e) { return false; } };
  // 建議起點（2026-12-15 使用者定的兩個點，中間照比例、兩頭往外延伸，最少第一重、最多最後一重）：
  //   沒做測驗＝當作 7,000 字 → 雅思第五重、托福第四重、GRE 第三重
  //   14,194 字（站長自己）   → 雅思第七重、托福第六重、GRE 第四重
  const CAL = { ielts: [5, 7], toefl: [4, 6], gre: [3, 4], ceec: [4, 6], cap: [2, 2] };   // 學測（全）：第 N 卷＝大考第 N 級；會考（全）：第 1 卷基本、第 2 卷進階
  // 不只到哪一重：照比例算出在那一重裡的位置（例如第六重 70% 的地方），就從那一段開始（2026-12-15 使用者）
  const recPos = (dk, est, last) => {
    const c = CAL[dk]; if (!c) return { P: 1, f: 0 };
    // 6,000–8,000 字都從預設的地方開始；8,000 以上照比例往 14,194 推，6,000 以下用同樣的比例往前（2026-12-15 使用者）
    // 2,000 字以下從第 1 卷開頭（國中字已經移到最後）；2,000–6,000 從第 1 卷照比例推到預設（2026-12-15 使用者）
    const x0 = est >= 8000 ? c[0] + (est - 8000) * (c[1] - c[0]) / (14194 - 8000)
      : est >= 6000 ? c[0] : 1 + Math.max(0, est - 2000) * (c[0] - 1) / 4000;
    const x = Math.max(1, Math.min(last + 0.999, x0));
    return { P: Math.floor(x), f: x - Math.floor(x) };
  };
  // names：照順序的段名（第 N 包・a–b）；回傳建議從第幾個開始
  const recIdx = (dk, names) => {
    const pk = l => +((/^第 (\d+) 包/.exec(l || '') || [])[1] || 0);
    const pks = names.map(pk), last = Math.max(1, ...pks);
    const est = tested() ? ((window.Growth && Growth.est && Growth.est()) || 7000) : 0;   // 沒測過＝0 字：從第 1 卷開頭（2026-12-18 使用者）
    const { P, f } = recPos(dk, est, last);
    const inP = pks.map((p, i) => (p === P ? i : -1)).filter(i => i >= 0);
    if (!inP.length) { const k = pks.findIndex(p => p >= P); return k < 0 ? 0 : k; }
    return inP[Math.min(inP.length - 1, Math.floor(f * inP.length))];
  };
  const recNo = (dk, pks) => recPos(dk, tested() ? ((window.Growth && Growth.est && Growth.est()) || 7000) : 0, Math.max(1, ...pks)).P;
  function recPack(dk, les, allF) {
    if (!/^(ielts|toefl|toeic|gre|ceec|cap)$/.test(dk) || !les.length) return null;
    const k = recIdx(dk, les.map(b => b.les));
    const open = b => allF.some(g => g.b === b && !g.learned);
    return les.slice(k).find(open) || les[k] || les[0] || null;
  }
  async function growthData(noPull) {
    await loadDecks();
    if (!noPull && window.Sync && Sync.pullKey) { try { await Sync.pullKey(KEY); } catch (e) { /* 沒網路就用這台的 */ } }
    const s = load(), t = ymd(), p = plan();
    const batches = s.studio ? studioBatches(s).out : (s.learn || {});
    const learned = {};
    for (const d of Object.keys(batches)) if (batches[d].length) learned[d] = batches[d].length;
    let days;
    if (s.studio) days = studyDays(s);
    else {
      const set = new Set([t, ...s.days, ...Object.keys(batches)]);
      for (const k of Object.keys(s.done)) set.add(k.slice(0, 10));
      days = [...set].sort();
    }
    const goalNow = goalN(s) * SIZE;
    let gh = s.ghist || {};
    if (!Object.keys(gh).length) {   // 以前沒記：就當作一開始就是現在的目標
      gh = { [[...Object.keys(learned), ...days].sort()[0] || t]: goalNow };
      s.ghist = gh; save(s);
    }
    return { today: t, learned, waiting: p.nFreshAll, days, done: s.done, goal_hist: gh, goal_now: goalNow,
             known: Object.values(s.decks || {}).reduce((a, v) => a + Object.keys(v.known || {}).length, 0),
             xp: (() => { try { return ptInfo(s); } catch (e) { return null; } })(), hist: s.ghis || {}, cfg: Object.assign({ base: defBase(), add: 5000 }, s.gcfg || {}), group: SIZE,
             // 修為境界的門檻：托福、雅思字庫背過（加進來背）或篩成認得的字數
             gate: Object.fromEntries(deckInfo().filter(d => d.id === 'toefl' || d.id === 'ielts').map(d => [d.id, { total: d.total, done: d.total - d.left }])) };
  }
  // 修練點（PTS20261221，2026-12-21 使用者）：跟讀、文法、閱讀也算點。每台裝置各記各的（pt[裝置][日期]{s 跟讀句, gf 文法新式, gr 文法複習式}），同步時每格取大的，不會因兩台同時練而少算
  const PTDEV = (() => { try { let v = localStorage.getItem('ptdev'); if (!v) { v = Math.random().toString(36).slice(2, 8) || 'x'; localStorage.setItem('ptdev', v); } return v; } catch (e) { return 'x'; } })();
  function ptAdd(k, n) { try { const st = load(), p = st.pt = st.pt || {}, dv = p[PTDEV] = p[PTDEV] || {}, d = ymd(), o = dv[d] = dv[d] || {}; o[k] = (+o[k] || 0) + (+n || 0); save(st); } catch (e) { /* */ } if (k === 'gf' || k === 'gr') { PTG.at = Date.now(); try { if (window.Growth && Growth.statsGram) Growth.statsGram(); } catch (e) { /* */ } } }
  const PTG = { at: 0 };   // HERO_20261225：文法點數馬上送後台：離開文法頁、關掉畫面、或 2 分鐘沒再練完新的一式就送一次（不是每題、每式都送）
  // 練習時間（PTS2_20261222，2026-12-22 使用者「要能看到大家做哪一個、做了多久」）：畫面開著、最近 60 秒有操作（或正在播聲音、影片）才算，
  // 照畫面上正在做的那一項記秒數到 pt[裝置][日期]：tw 單字（閃卡、練習、複習）、ts 跟讀（影片頁）、tg 文法、tr 閱讀（小說）。遊戲、商店、靈魚池、地圖不算。// 存進同步的存檔：畫面關掉／切走時，或每 10 分鐘一次（太常存會一直推雲端、讓另一台一直重新整理）；過午夜先把前一天的存掉
  const PTT = { acc: {}, inAt: 0, at: Date.now(), d: '' };   // inAt 從 0 開始：打開就停在那頁、沒碰的不算
  function ptActNow() {
    const v = q => { const e = document.querySelector(q); return !!(e && e.getClientRects().length); };
    if (v('#duelOv')) return '';   // 聽寫遊戲
    if (v('#gramRoot')) return 'tg';
    if (document.body.classList.contains('exam-on') && v('#examFrame')) return 'te';   // 段考：打開一張卷才算（EXPT20261226）
    if (v('#novelFrame')) return 'tr';
    if (v('#cnrWord') || v('#cnrPrac .pm-sum') || v('.pr-head') || v('#app .steps') || v('#fc')) return 'tw';
    if (v('#spkTg') || v('#cvBox')) return 'ts';
    return '';
  }
  function ptMedia() {
    try { if (player && player.getPlayerState && player.getPlayerState() === 1) return true; } catch (e) { /* */ }
    try { if (window.speechSynthesis && speechSynthesis.speaking) return true; } catch (e) { /* */ }
    for (const m of document.querySelectorAll('audio,video')) if (!m.paused && !m.ended) return true;
    return false;
  }
  function ptFlush() {
    const a = PTT.acc, ks = Object.keys(a).filter(k => a[k] > 0), d = PTT.d || ymd(); PTT.acc = {}; PTT.at = Date.now(); PTT.d = '';
    if (ks.length) { try { if (window.Growth && Growth.statsGram) Growth.statsGram(); } catch (e) { /* */ } }   // LS3_20261227 有練習時間：記「還沒送」，離開時就送（最快 5 分鐘一次）
    if (ks.length) { try { const st = load(), p = st.pt = st.pt || {}, dv = p[PTDEV] = p[PTDEV] || {}, o = dv[d] = dv[d] || {}; for (const k of ks) o[k] = (+o[k] || 0) + a[k]; save(st); } catch (e) { /* */ } }
    try { if (window.Growth && Growth.statsSync) Growth.statsSync({ load: () => growthData(true) }); } catch (e) { /* */ }   // 每小時最多送一次（growth.js 自己擋）
  }
  (() => {
    const mark = () => { PTT.inAt = Date.now(); };
    for (const ev of ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll']) document.addEventListener(ev, mark, { capture: true, passive: true });
    window.addEventListener('blur', () => { const e = document.activeElement; if (e && e.tagName === 'IFRAME') mark(); });   // 點進小說（iframe 裡的點擊外面收不到）
    window.addEventListener('message', e => { const f = document.getElementById('novelFrame'); if (f && e.source === f.contentWindow) mark(); const x = document.getElementById('examFrame'); if (x && e.source === x.contentWindow && /^wordshu-exam-(view|ans|done)$/.test((e.data || {}).type)) mark(); });
    setInterval(() => {
      if (Date.now() - PTT.at > 600000 || (PTT.d && PTT.d !== ymd())) ptFlush();
      const k = ptActNow();
      if (PTG.at && (k !== 'tg' ? Date.now() - PTG.at > 3000 : Date.now() - PTG.at > 120000) && window.Growth && Growth.statsDue) { if (Growth.statsDue()) ptFlush(); else if (Date.now() - PTG.at > 900000) PTG.at = 0; }   // 送成功後 statsDue 就是 false
      if (document.visibilityState !== 'visible' || !k) return;
      if (Date.now() - PTT.inAt < (k === 'tr' || k === 'te' ? 180000 : 60000) || ptMedia()) { PTT.d = PTT.d || ymd(); PTT.acc[k] = (PTT.acc[k] || 0) + 1; }   // 閱讀一頁可能看比較久：3 分鐘
    }, 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') ptFlush(); });
    window.addEventListener('pagehide', ptFlush);
  })();
  // 累積：跟讀念過的句子、文法練完的式、閱讀第一次答對的題目都從存檔直接數（以前做過的也算）；文法複習只從上線那天開始記
  // 本週：照日期（跟讀、文法看 pt；閱讀看 novelq 的日期）
  // 段考的修練點（EXPT20261226，2026-12-26 使用者「照題算 一題0.5可以」）。存在 st.exam[卷]：
  //   pa 作答過、pr 第一次就答對（十六進位，一格 4 題；沒有金幣的一般版也記）、pq { 日期: 那天交卷拿到點的題 }、pu 給點時一題幾點、pv 這張是上線後才寫完的
  // 同一題出現在兩個日期（兩台各交一次）只算早的那天
  function exPts(X) {
    const r = { p: 0, n: 0, c: 0, day: {} }, bit = (h, q) => !!(parseInt((h || '')[(q - 1) >> 2] || '0', 16) & (1 << ((q - 1) & 3)));
    for (const o of Object.values(X || {})) {
      if (!o || !o.pq) continue;
      const u = +o.pu || 0, seen = {}; let n = 0;
      for (const d of Object.keys(o.pq).sort()) { let k = 0; for (let q = 1; q <= 120; q++) if (!seen[q] && bit(o.pq[d], q)) { seen[q] = 1; k++; } if (k) { r.day[d] = (r.day[d] || 0) + k * u; n += k; } }
      if (n) { r.n += n; r.c++; r.p += n * u; }
    }
    return r;
  }
  function ptInfo(s) {
    s = s || load();
    const day = {}, add = (d, v) => { if (d && v) day[d] = (day[d] || 0) + v; };
    let spk = 0; for (const v of Object.values(s.spk || {})) if (Array.isArray(v)) spk += v.length;
    const spkN = spk; let spwN = 0; for (const [k, v] of Object.entries(s.spw || {})) if (Array.isArray(v)) { if (k.startsWith('rdk:')) { const id = k.slice(4, k.lastIndexOf('~')), a = (s.spk || {})[id] || [], b = (s.spw || {})[id] || []; spwN += v.filter(i => !a.includes(i) && !b.includes(i)).length; continue; }   /* FX7_TDP1_20261226 按「讀完了」給的 2 點 */ const a = (s.spk || {})[k] || []; spwN += v.filter(i => !a.includes(i)).length; } spk += spwN / 2;   // SPW1_20261225
    const fd = (s.gram || {}).fd || {}, fx = (s.gram || {}).fx || {}, gfN = Object.keys(fd).filter(k => fd[k]).length, gf = gfN + Object.keys(fx).filter(k => fx[k] && !fd[k]).length / 2;   // GX1_20261225：直接測驗答對、還沒逐式練的算半式（1 點）；gfN＝真的練完幾式
    let gr = 0;
    for (const dv of Object.values(s.pt || {})) for (const [d, o] of Object.entries(dv || {})) { if (!o) continue; add(d, (+o.s || 0) + 2 * (+o.gf || 0) + (+o.gr || 0)); gr += +o.gr || 0; }
    const skc = c => (/^(kangxuan|nanyi|hanlin2)_/.test(c) ? c.replace(/^[a-z0-9]+_/, '') : null);
    const nqd = {}; for (const [k, v] of Object.entries(s.novelq || {})) nqd[k] = (v && v.d) || ''; for (const [k, v] of Object.entries(s.nqp || {})) if (!nqd[k] || (v && v < nqd[k])) nqd[k] = v || '';   // nqp：第一次答對就記（沒拿到金幣也算）
    const ents = Object.entries(nqd).map(([k, d]) => { const m = k.match(/^novelq:(.+):(\d+)$/); return m ? { c: m[1], d } : null; }).filter(Boolean);
    const chD = {}; for (const e of ents) if (!(e.c in chD) || e.d < chD[e.c]) chD[e.c] = e.d;
    const first = {}; for (const c of Object.keys(chD).sort()) { const k = skc(c); if (k && (!first[k] || chD[c] < chD[first[k]])) first[k] = c; }   // 同一課最早讀的版本算全分
    let nq = 0; for (const e of ents) { const k = skc(e.c), v = !k || first[k] === e.c ? 2.5 : 1.25; nq += v; add(e.d, v); }
    const xp = exPts(s.exam); for (const [d, v] of Object.entries(xp.day)) add(d, v);   // 段考（EXPT20261226）：從存檔直接算，兩台一起寫也不會重複算
    const gm = (s.gram || {}).m || {}, mv = Object.keys(gm).filter(k => (gm[k] || {}).ok).length;
    // PTS2_20261222：各項每天的點數 act、練習秒數 tm；12/21 以前的跟讀、文法沒有日期（閱讀沒日期的也一樣）→ base，畫累積線時算在 12/21
    const act = { s: {}, g: {}, r: {}, e: xp.day }, tm = { tw: {}, ts: {}, tg: {}, tr: {}, te: {} }; let ls = 0, lg = 0, lr = 0;
    for (const dv of Object.values(s.pt || {})) for (const [d, o] of Object.entries(dv || {})) {
      if (!o) continue;
      const vs = +o.s || 0, vg = 2 * (+o.gf || 0) + (+o.gr || 0);
      if (vs) { act.s[d] = (act.s[d] || 0) + vs; ls += vs; }
      if (vg) { act.g[d] = (act.g[d] || 0) + vg; lg += vg; }
      for (const k of ['tw', 'ts', 'tg', 'tr', 'te']) if (+o[k] > 0) tm[k][d] = (tm[k][d] || 0) + (+o[k]);
    }
    for (const e of ents) { if (!e.d) continue; const k = skc(e.c), v = !k || first[k] === e.c ? 2.5 : 1.25; act.r[e.d] = (act.r[e.d] || 0) + v; lr += v; }
    return { tot: spk + 2 * gf + gr + nq + xp.p, ex: xp.p, exN: xp.n, exC: xp.c, day, spk, spkN, spwN, gf, gfN, gr, nq, nqN: ents.length, ch: Object.keys(s.novelqd || {}).length, mv,
             act, tm, base: { s: Math.max(0, spk - ls), g: Math.max(0, 2 * gf + gr - lg), r: Math.max(0, nq - lr) } };
  }
  function growthHist(o) {   // 7 天前、不會再變的日子存起來（已經有的不改）
    const s = load(), h = (s.ghis = s.ghis || {});
    for (const [d, v] of Object.entries(o || {})) if (d.length === 10 && !h[d] && v && typeof v === 'object')
      h[d] = { n: +v.n || 0, r: +v.r || 0, due: +v.due || 0, goal: +v.goal || 0 };
    save(s);
    if (window.Sync && Sync.pushSoon) Sync.pushSoon();
    return Promise.resolve({ ok: true });
  }
  function growthCfg(c) {
    const s = load(), g = Object.assign({ base: defBase(), add: 5000 }, s.gcfg || {});
    if (c && c.base != null) g.base = Math.max(0, Math.min(50000, +c.base || 0));
    if (c && c.add != null) g.add = Math.max(100, Math.min(50000, +c.add || 0));
    if (c && c.hb != null && g.hb == null) { g.hb = Math.max(0, Math.min(50000, +c.hb || 0)); g.hb_at = +c.hb_at || Date.now(); }   // 英雄榜起點：只存第一次
    g.t = Date.now(); s.gcfg = g; save(s);
    if (window.Sync && Sync.pushSoon) Sync.pushSoon();
    return Promise.resolve(g);
  }
  // 今天那批（今天讀完的新單字會接在後面）
  const todayBatch = (s, t) => (s.studio ? studioBatches(s).out[t] : (s.learn || {})[t]) || [];
  function segDone(gr, mode) {   // 這組今天做完的練習項目，回傳做完幾項
    let o; try { o = JSON.parse(localStorage.getItem('cnr-segdone') || '{}'); } catch (e) { o = {}; }
    if (o.d !== ymd()) o = { d: ymd(), g: {} };
    const k = gr.ids.join(','), L = o.g[k] || (o.g[k] = []);
    if (mode && !L.includes(mode)) L.push(mode);
    try { localStorage.setItem('cnr-segdone', JSON.stringify(o)); } catch (e) { /* */ }
    return L.length;
  }
  /* RSM1226 做到一半離開，回來接著做（2026-12-26 測試：複習做到一半離開，回來從第 1 張重做）：
     記在 cnr-segdone 的 p＝{ 這組的字: { m 哪一步, i 閃卡第幾張, q 測驗 { o 題目順序, k 第幾題, g 每題對錯 }, s 這組到目前的成績 } }。
     跟做完的項目放一起：只在這台、每個人分開、當天有效；算讀完就清掉。複習的時鐘完全不看這裡。 */
  const segKeyG = gr => gr.ids.join(',');
  function segPos(gr) { try { const o = JSON.parse(localStorage.getItem('cnr-segdone') || '{}'), v = o.d === ymd() && (o.p || {})[segKeyG(gr)]; return v && typeof v === 'object' ? v : null; } catch (e) { return null; } }
  function segPosSet(gr, v) {
    try {
      let o = JSON.parse(localStorage.getItem('cnr-segdone') || '{}'); if (o.d !== ymd()) { if (!v) return; o = { d: ymd(), g: {} }; }
      o.g = o.g || {}; o.p = o.p || {}; if (v) o.p[segKeyG(gr)] = v; else delete o.p[segKeyG(gr)];
      localStorage.setItem('cnr-segdone', JSON.stringify(o));
    } catch (e) { /* */ }
  }
  let gwBtn = null;   // MAPFIX_20261224：右上角「今天 NN%」以前只在打開網站時算一次
  const gwTick = () => { try { if (gwBtn && gwBtn.isConnected && window.Growth && Growth.refresh) Growth.refresh(gwBtn, () => growthData(true)); } catch (e) { /* */ } };
  function markDone(gr) {
    setTimeout(gwTick, 0);
    const s = load(), t = ymd();
    if (!s.days.includes(t)) { s.days.push(t); s.days.sort(); }   // 今天有讀，才算一個學習日
    if (gr.b.jh && gr.newIds && gr.newIds.length) {
      const byId = new Map(allP().map(w => [w.id, w])), D = (s.decks = s.decks || {});
      for (const id of gr.newIds) {
        const w = byId.get(id); if (!w || !w.pend) continue;
        const dk = (w.deck === 'exs' && w.id < 7700001 && (dkXI[w.w] || [])[1]) || w.deck || gr.b.deck, v = (D[dk] = D[dk] || { add: {}, known: {} }); v.add = v.add || {};   // 2026-12-23：記在編號來自的字庫
        if (!v.add[w.w]) v.add[w.w] = t;
      }
      if (window.Sync && Sync.pushSoon) setTimeout(() => Sync.pushSoon(), 0);
    }
    if (gr.newIds && gr.newIds.length) {
      // 背新單字讀完一組：還沒學的字記成今天學的（接在今天那批後面），從今天開始排複習。
      // 今天那批的組，全是讀過的字（這組＋今天已經打勾的組）才記成讀過
      const read = new Set(gr.ids), before = todayBatch(s, t);
      for (let k = 0, g = 0; k < before.length; k += SIZE, g++) {
        const dn = s.done[`${t}|${t}|${g}`], part = before.slice(k, k + SIZE);
        if (dn != null && (dn === true || dn >= part.length)) part.forEach(id => read.add(id));
      }
      const Lr = (s.learn = s.learn || {});
      const cur = (Lr[t] = Lr[t] || []);
      for (const id of gr.newIds) if (!cur.includes(id)) cur.push(id);
      const today = todayBatch(s, t), set = new Set(gr.newIds);
      for (let k = 0, g = 0; k < today.length; k += SIZE, g++) {
        const part = today.slice(k, k + SIZE);
        if (part.some(id => set.has(id)) && part.every(id => read.has(id))) s.done[`${t}|${t}|${g}`] = part.length;
      }
      gr.newIds = []; gr.isNew = false; gr.learned = true; gr.learnedNow = true;
    } else if (gr.rv) wcMark(s, gr.ids, t);
    else if (!gr.b.all) s.done[`${t}|${gr.b.date}|${gr.g}`] = gr.ids.length;
    save(s);
    gr.done = true;
  }
  /* 清心印（2026-12-21 使用者「促銷今日複習」）：今天到期的複習組全部練完 → 1 枚清心印（每天最多 1 枚，累計不歸零，存在這個存檔 qxd = { 日期: 組數 }，
     冒險版和單字術是同一份存檔，不會重複拿）。冒險版／單字術另外送每組 2,000 金幣（最多 10 組）；印數累計練成清心術（game.js）。今天沒有到期的複習組就不給 */
  // 今日任務上面那一行：複習全部完成可以拿什麼（2026-12-21）
  /* 清心印的恭喜畫面（2026-12-21 使用者「畫面要好 才有儀式感」）：暗幕＋仙氣光芒、朱紅印章從上方蓋下（震動、墨暈、光環）、
     書法標題、光點飄散，鐘磬聲＋蓋印聲；升層版多一個旋轉法陣、層數大字、效果一行一行浮現。三個網站共用（window.QxRite） */
  function qxRiteCss() {
    if (document.getElementById('qxRiteCss')) return;
    const st = document.createElement('style'); st.id = 'qxRiteCss';
    st.textContent = `
.qx-rite{position:fixed;inset:0;z-index:2147483100;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;padding:24px 18px calc(24px + env(safe-area-inset-bottom));text-align:center;color:#f4fff9;background:radial-gradient(ellipse at 50% 42%,#0f4a41 0%,#082a26 38%,#020c0b 78%);animation:qxIn .5s ease-out;cursor:pointer;-webkit-tap-highlight-color:transparent}
.qx-rite.up{background:radial-gradient(ellipse at 50% 40%,#3d3208 0%,#123b33 40%,#020c0b 80%)}
.qx-rays{position:absolute;left:50%;top:40%;width:170vmax;height:170vmax;margin:-85vmax 0 0 -85vmax;background:repeating-conic-gradient(from 0deg,rgba(150,255,220,.10) 0deg 6deg,rgba(0,0,0,0) 6deg 18deg);animation:qxSpin 40s linear infinite;pointer-events:none;-webkit-mask:radial-gradient(circle,#000 0%,rgba(0,0,0,.6) 30%,transparent 62%);mask:radial-gradient(circle,#000 0%,rgba(0,0,0,.6) 30%,transparent 62%)}
.qx-rite.up .qx-rays{background:repeating-conic-gradient(from 0deg,rgba(255,220,120,.16) 0deg 5deg,rgba(0,0,0,0) 5deg 15deg)}
.qx-mist{position:absolute;inset:-10%;background:radial-gradient(ellipse at 20% 80%,rgba(120,255,210,.16),transparent 45%),radial-gradient(ellipse at 85% 25%,rgba(255,215,120,.14),transparent 40%);animation:qxMist 9s ease-in-out infinite alternate;pointer-events:none}
.qx-dot{position:absolute;bottom:-10px;width:6px;height:6px;border-radius:50%;background:#fff3b0;box-shadow:0 0 8px 3px rgba(255,220,120,.8);animation:qxRise linear infinite;pointer-events:none}
.qx-dot.t{background:#b8fff0;box-shadow:0 0 8px 3px rgba(110,255,210,.75)}
.qx-stage{position:relative;width:min(64vw,250px);height:min(64vw,250px);display:flex;align-items:center;justify-content:center;flex:none}
.qx-circle{position:absolute;inset:-14%;opacity:0;animation:qxCircle 1s .2s ease-out forwards}
.qx-circle svg{width:100%;height:100%;animation:qxSpin 24s linear infinite}
.qx-circle .rev{animation:qxSpinR 16s linear infinite;transform-origin:50% 50%}
.qx-ring{position:absolute;left:50%;top:50%;width:60%;height:60%;margin:-30% 0 0 -30%;border-radius:50%;border:3px solid rgba(255,226,140,.9);opacity:0;animation:qxRing 1.3s .95s ease-out forwards}
.qx-ring.b{border-color:rgba(140,255,220,.8);animation-delay:1.1s}
.qx-ink{position:absolute;left:50%;top:50%;width:70%;height:70%;margin:-35% 0 0 -35%;border-radius:46% 54% 50% 50%;background:radial-gradient(circle,rgba(200,20,30,.55),rgba(160,10,20,.25) 55%,transparent 72%);filter:blur(6px);opacity:0;transform:scale(.6);animation:qxInk 1.6s .95s ease-out forwards}
.qx-seal{position:relative;width:62%;aspect-ratio:1;opacity:0;transform:translateY(-70vh) scale(2.6) rotate(-14deg);animation:qxStamp .55s .45s cubic-bezier(.55,0,.75,.2) forwards;filter:drop-shadow(0 6px 14px rgba(0,0,0,.55))}
.qx-seal svg{width:100%;height:100%;display:block}
.qx-rite.shake .qx-stage{animation:qxShake .42s ease-out}
.qx-title{position:relative;margin:18px 0 4px;font-family:"Kaiti TC","BiauKai","DFKai-SB","STKaiti","KaiTi","Noto Serif TC","PMingLiU",serif;font-size:clamp(28px,8.4vw,46px);font-weight:700;letter-spacing:.08em;color:#ffe9a8;text-shadow:0 0 18px rgba(255,210,90,.75),0 2px 0 #5a3a00;opacity:0;animation:qxUp .7s 1.25s ease-out forwards}
.qx-sub{position:relative;font-size:clamp(15px,4.3vw,19px);line-height:1.65;max-width:24em;color:#dffcf2;opacity:0;animation:qxUp .6s ease-out forwards}
.qx-sub b{color:#ffe08a}
.qx-lv{position:relative;font-family:"Kaiti TC","BiauKai","DFKai-SB","STKaiti","KaiTi",serif;font-size:clamp(40px,13vw,72px);font-weight:700;color:#fff;letter-spacing:.12em;text-shadow:0 0 22px #ffd24a,0 0 6px #fff;opacity:0;animation:qxLv .8s 1.2s ease-out forwards}
.qx-fx{position:relative;margin:4px 0 0;padding:0;list-style:none;font-size:clamp(15px,4.2vw,18px);line-height:1.7}
.qx-fx li{opacity:0;animation:qxUp .55s ease-out forwards}
.qx-fx li:before{content:"✦ ";color:#ffd24a}
.qx-coin{position:relative;margin-top:10px;display:inline-block;padding:6px 16px;border-radius:999px;background:rgba(255,215,90,.16);border:1.5px solid rgba(255,215,90,.6);color:#ffe8a3;font-weight:800;font-size:clamp(15px,4.2vw,18px);opacity:0;animation:qxUp .6s ease-out forwards}
.qx-ok{position:relative;margin-top:18px;padding:11px 34px;border:0;border-radius:999px;font-size:18px;font-weight:800;color:#3b2500;background:linear-gradient(#ffe9a6,#f2b632);box-shadow:0 0 18px rgba(255,200,80,.6);cursor:pointer;opacity:0;animation:qxUp .5s ease-out forwards}
.qx-hint{position:relative;margin-top:8px;font-size:13px;opacity:0;color:#9fd8c8;animation:qxUp .5s ease-out forwards}
@keyframes qxIn{from{opacity:0}to{opacity:1}}
@keyframes qxSpin{to{transform:rotate(360deg)}}
@keyframes qxSpinR{to{transform:rotate(-360deg)}}
@keyframes qxMist{from{transform:translate(-2%,1%) scale(1)}to{transform:translate(2%,-2%) scale(1.08)}}
@keyframes qxRise{0%{transform:translateY(0) scale(.6);opacity:0}15%{opacity:1}100%{transform:translateY(-105vh) scale(1.1);opacity:0}}
@keyframes qxStamp{0%{opacity:0;transform:translateY(-70vh) scale(2.6) rotate(-14deg)}60%{opacity:1}100%{opacity:1;transform:translateY(0) scale(1) rotate(-6deg)}}
@keyframes qxShake{0%,100%{transform:none}20%{transform:translate(-7px,5px)}40%{transform:translate(6px,-5px)}60%{transform:translate(-4px,3px)}80%{transform:translate(2px,-2px)}}
@keyframes qxRing{0%{opacity:.95;transform:scale(.6)}100%{opacity:0;transform:scale(2.5)}}
@keyframes qxInk{0%{opacity:0;transform:scale(.6)}30%{opacity:1}100%{opacity:.55;transform:scale(1.45)}}
@keyframes qxCircle{from{opacity:0;transform:scale(.4) rotate(-90deg)}to{opacity:1;transform:none}}
@keyframes qxUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes qxLv{0%{opacity:0;transform:scale(2.4);filter:blur(8px)}100%{opacity:1;transform:none;filter:none}}
.qx-rite.day .qx-stage{width:min(36vw,150px);height:min(36vw,150px)}
.qx-rite.day .qx-title{margin-top:10px}
.qx-grid{position:relative;display:grid;grid-template-columns:repeat(10,1fr);gap:5px;width:min(92vw,400px);margin:12px auto 2px;opacity:0;animation:qxUp .6s 1.35s ease-out forwards}
.qx-cell{position:relative;aspect-ratio:1;border-radius:6px;border:1.5px dashed rgba(190,255,230,.35);background:rgba(255,255,255,.04)}
.qx-cell.ms{border:1.5px solid rgba(255,214,102,.85);box-shadow:0 0 8px rgba(255,214,102,.35)}
.qx-cell.ms:after{content:attr(data-l);position:absolute;left:50%;bottom:-15px;transform:translateX(-50%);font-size:10px;white-space:nowrap;color:#ffd666}
.qx-cell i{position:absolute;inset:8%;border-radius:4px;background:radial-gradient(circle at 40% 38%,#ec3b40,#a5101b);box-shadow:inset 0 0 0 1.5px rgba(255,235,225,.75)}
.qx-cell i:before{content:"清";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 clamp(9px,2.6vw,14px)/1 "Kaiti TC","BiauKai","DFKai-SB","STKaiti","KaiTi",serif;color:#fff3ec}
.qx-cell.now i{opacity:0;transform:translateY(-40px) scale(2.4);animation:qxCell .7s 1.9s cubic-bezier(.55,0,.75,.2) forwards}
.qx-cell.now{animation:qxGlow 1.6s 2.5s ease-out 2}
.qx-gcap{position:relative;margin-top:16px;font-size:14px;color:#bfeee0;opacity:0;animation:qxUp .5s 1.4s ease-out forwards}
.qx-sum{position:relative;margin:10px auto 0;padding:8px 14px;width:min(92vw,400px);box-sizing:border-box;border-radius:14px;background:rgba(0,0,0,.28);border:1px solid rgba(255,214,102,.35);text-align:left;opacity:0;animation:qxUp .6s ease-out forwards}
.qx-sum b.h{display:block;margin-bottom:2px;color:#ffd666;font-size:15px}
.qx-sum div{font-size:clamp(14px,3.9vw,16px);line-height:1.6}
@keyframes qxCell{0%{opacity:0;transform:translateY(-40px) scale(2.4)}60%{opacity:1}100%{opacity:1;transform:none}}
@keyframes qxGlow{0%{box-shadow:0 0 0 0 rgba(255,214,102,.9)}100%{box-shadow:0 0 0 14px rgba(255,214,102,0)}}
@media (max-height:700px){.qx-stage{width:min(46vw,170px);height:min(46vw,170px)}.qx-rite.day .qx-stage{width:110px;height:110px}.qx-grid{gap:4px}.qx-title{margin-top:10px}.qx-ok{margin-top:10px}}`;
    (document.head || document.documentElement).appendChild(st);
  }
  // 朱紅方印：「清心」兩個字（原創設計，文字用系統字型）
  const QX_SEAL = `<svg viewBox="0 0 120 120" aria-hidden="true"><defs><filter id="qxRough"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="3.2"/></filter>
    <radialGradient id="qxRed" cx=".45" cy=".4" r=".75"><stop offset="0" stop-color="#e8343a"/><stop offset="1" stop-color="#a50f1a"/></radialGradient></defs>
    <g filter="url(#qxRough)"><rect x="6" y="6" width="108" height="108" rx="10" fill="url(#qxRed)"/><rect x="14" y="14" width="92" height="92" rx="5" fill="none" stroke="#ffe9e0" stroke-width="3.4"/>
    <text x="60" y="58" text-anchor="middle" font-family="Kaiti TC,BiauKai,DFKai-SB,STKaiti,KaiTi,Noto Serif TC,serif" font-size="40" font-weight="700" fill="#fff3ec">清</text>
    <text x="60" y="99" text-anchor="middle" font-family="Kaiti TC,BiauKai,DFKai-SB,STKaiti,KaiTi,Noto Serif TC,serif" font-size="40" font-weight="700" fill="#fff3ec">心</text></g></svg>`;
  // 法陣（升層版）：同心圓、刻度、八個小符點，原創幾何圖
  const QX_CIRCLE = `<svg viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke="rgba(255,222,130,.85)">
    <circle cx="100" cy="100" r="96" stroke-width="1.6"/><circle cx="100" cy="100" r="88" stroke-width=".8" stroke-dasharray="3 5"/>
    ${Array.from({ length: 36 }, (_, i) => { const a = i * Math.PI / 18, r1 = i % 3 ? 82 : 76; return `<line x1="${100 + Math.cos(a) * r1}" y1="${100 + Math.sin(a) * r1}" x2="${100 + Math.cos(a) * 88}" y2="${100 + Math.sin(a) * 88}" stroke-width="1.2"/>`; }).join('')}
    <g class="rev"><circle cx="100" cy="100" r="66" stroke="rgba(140,255,220,.8)" stroke-width="1.2"/><polygon points="${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4 - Math.PI / 2; return `${100 + Math.cos(a) * 66},${100 + Math.sin(a) * 66}`; }).join(' ')}" stroke="rgba(140,255,220,.7)" stroke-width="1"/>
    ${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<circle cx="${100 + Math.cos(a) * 74}" cy="${100 + Math.sin(a) * 74}" r="3.2" fill="rgba(255,230,150,.95)" stroke="none"/>`; }).join('')}</g></g></svg>`;
  // 鐘磬聲＋蓋印聲（網頁自己合成，沒有音檔）
  function qxSound() {
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)(), t0 = ac.currentTime + 0.05, out = ac.createGain();
      out.gain.value = 0.9; out.connect(ac.destination);
      const dl = ac.createDelay(); dl.delayTime.value = 0.28; const fb = ac.createGain(); fb.gain.value = 0.32; dl.connect(fb); fb.connect(dl); dl.connect(out);
      const bell = (f0, at, v) => [[1, 1], [2.76, 0.45], [5.4, 0.25], [8.9, 0.12]].forEach(([m, a]) => {
        const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f0 * m;
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v * a, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, at + 2.6 / Math.sqrt(m));
        o.connect(g); g.connect(out); g.connect(dl); o.start(at); o.stop(at + 2.8); });
      bell(523, t0, 0.16);   // 開場一聲磬
      // 蓋印：低沉的「咚」＋短短的紙張摩擦聲（印章落下的時間）
      const hit = t0 + 1.0, o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(140, hit); o.frequency.exponentialRampToValueAtTime(48, hit + 0.25);
      g.gain.setValueAtTime(0, hit); g.gain.linearRampToValueAtTime(0.55, hit + 0.006); g.gain.exponentialRampToValueAtTime(0.001, hit + 0.35);
      o.connect(g); g.connect(out); o.start(hit); o.stop(hit + 0.4);
      const len = Math.floor(ac.sampleRate * 0.12), buf = ac.createBuffer(1, len, ac.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      const ns = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain(); ns.buffer = buf; nf.type = 'lowpass'; nf.frequency.value = 1800; ng.gain.value = 0.35;
      ns.connect(nf); nf.connect(ng); ng.connect(out); ns.start(hit);
      bell(784, hit + 0.35, 0.12); bell(1046, hit + 0.75, 0.08);   // 餘韻
      setTimeout(() => { try { ac.close(); } catch (e) { /* */ } }, 6000);
    } catch (e) { /* 沒有聲音也沒關係 */ }
  }
  // o = { n 第幾枚, need 下一層要幾枚, up 升到第幾層（0＝沒升層）, lvName, fx [效果], coins, note }
  const riteQ = [];
  function qxRite(o) {
    if (document.querySelector('.qx-rite')) { riteQ.push(o); return null; }   // STAMP5_20261225：前一個還開著就排隊，收下再出現
    qxRiteCss(); if (/\bsx\b/.test(o.cls || '')) sxCss();
    const d = document.createElement('div'); d.className = 'qx-rite' + (o.up ? ' up' : ' day') + (o.cls ? ' ' + o.cls : '');
    const dots = Array.from({ length: 22 }, (_, i) => `<i class="qx-dot ${i % 3 ? '' : 't'}" style="left:${(i * 47) % 100}%;animation-duration:${5 + (i * 7) % 6}s;animation-delay:${(i * 0.37) % 4}s;transform:scale(${0.6 + (i % 4) * 0.2})"></i>`).join('');
    let t = o.stage ? 2 : 1.55; const at = () => (t += 0.35).toFixed(2) + 's';
    const title = o.title || (o.up ? (o.up >= 4 ? '清心術・練成' : '清心術 突破') : `獲得第 ${o.n} 枚清心印`);
    d.innerHTML = `<div class="qx-mist"></div><div class="qx-rays"></div>${dots}
      <div class="qx-stage">${o.stage ? o.stage + '</div>' : `${o.up ? `<div class="qx-circle">${QX_CIRCLE}</div>` : ''}<div class="qx-ink"></div><div class="qx-ring"></div><div class="qx-ring b"></div><div class="qx-seal">${o.seal || QX_SEAL}</div></div>`}
      <div class="qx-title">${title}</div>
      ${o.up && o.lvName ? `<div class="qx-lv">${o.lvName}</div>` : ''}
      ${o.grid ? o.grid : ''}
      ${o.sub ? `<div class="qx-sub" style="animation-delay:${at()}">${o.sub}</div>` : ''}
      ${o.fx && o.fx.length ? `<ul class="qx-fx">${o.fx.map(x => `<li style="animation-delay:${at()}">${x}</li>`).join('')}</ul>` : ''}
      ${o.items && o.items.length ? `<div class="qx-sum" style="animation-delay:${at()}"><b class="h">🎁 今天拿到的獎品</b>${o.items.map(x => `<div>${x}</div>`).join('')}</div>`
        : o.coins ? `<div class="qx-coin" style="animation-delay:${at()}">💰 今日複習加碼 ${o.coins.toLocaleString()} 金幣</div>` : ''}
      <button class="qx-ok" type="button" style="animation-delay:${at()}">${o.ok || (o.up ? '心神清明！' : '收下清心印')}</button>
      ${o.note ? `<div class="qx-hint" style="animation-delay:${at()}">${o.note}</div>` : ''}`;
    document.body.appendChild(d);
    qxSound();
    setTimeout(() => { d.classList.add('shake'); if (o.stage) d.classList.add('hit'); try { navigator.vibrate && navigator.vibrate(40); } catch (e) { /* */ } }, 1000);
    const t0 = Date.now();
    let shut = 0; const close = () => { if (shut || Date.now() - t0 < (o.stage ? 1700 : 1200)) return; shut = 1; d.style.transition = 'opacity .35s'; d.style.opacity = '0'; setTimeout(() => { d.remove(); const q = riteQ.shift(); if (q) qxRite(q); }, 360); if (o.onClose) try { o.onClose(); } catch (e) { /* */ } };
    d.addEventListener('click', close);
    return d;
  }
  // 蓋印的畫面還開著（QXMAP_20261225）：結算的倒數先停，收下以後自動接下去；中途按過暫停、捲動過就不自動
  let riteTill = 0;   // 馬上要出現的畫面（還沒畫出來）也算開著
  const riteOn = () => Date.now() < riteTill || !!document.querySelector('.qx-rite, #rpBox');
  function riteHold(box, stopAuto) {
    let held = 0; const t0 = Date.now();
    const iv = setInterval(() => {
      const nb = box.isConnected && box.querySelector('.pr-actions button.primary');
      if (!nb) return clearInterval(iv);
      if (!held) {
        if (!/秒後自動開始/.test(nb.textContent)) { if (Date.now() - t0 > 1500) clearInterval(iv); return; }   // 沒有倒數，或已經按了暫停
        if (riteOn()) { held = 1; stopAuto(); nb.textContent = nb.dataset.label || '繼續下一組 ▶'; }
        return;
      }
      if (!riteOn()) { held++; if (held > 5) { clearInterval(iv); nb.click(); } } else held = 1;   // 關掉後約 1 秒沒有下一個畫面才接下去
    }, 200);
  }
  /* 蓋在上面的視窗（蓋章、集章卡、光陰沙、寶箱／天機寶鼎、禮物…）開著：閃卡先停，關掉再從這個字接著念（FX7_PSE_20261226）
     不列名單：看畫面中間（和卡片上的一點）最上面是不是「別的、看得到的、蓋住大半個畫面的 fixed 圖層」；看不到的（隱藏、透明、不擋點擊）都不算，不會卡住 */
  function popOn(root) {
    try {
      if (riteOn()) return true;
      if (!root || !root.isConnected || document.hidden) return false;
      const vw = innerWidth, vh = innerHeight, pts = [[vw / 2, vh / 2]], R = root.getBoundingClientRect();
      if (R.width && R.bottom > 0 && R.top < vh) pts.push([R.left + R.width / 2, Math.max(1, Math.min(vh - 2, (Math.max(0, R.top) + Math.min(vh, R.bottom)) / 2))]);
      for (const [x, y] of pts) {
        const t = document.elementFromPoint(x, y);
        if (!t || root.contains(t)) continue;
        let L = null, op = 1;
        for (let e = t; e && e !== document.documentElement; e = e.parentElement) {
          const c = getComputedStyle(e); op *= +c.opacity;
          if (c.visibility === 'hidden') op = 0;
          if (!L && c.position === 'fixed') L = e;
        }
        if (!L || op < 0.15 || L.contains(root)) continue;
        const B = L.getBoundingClientRect();
        if (B.width >= vw * 0.5 && B.height >= vh * 0.3) return true;
      }
    } catch (e) { /* */ }
    return false;
  }
  /* ---------- STAMP5_20261225 蓋下去的動畫（2026-12-25 使用者「章給的時候要有儀式感 蓋上去的動畫 印也是」）：
     手拿的木頭印章從上面落下、壓住、抬起來，紙上留下印。清心印和集章卡共用；三個網站都有 ---------- */
  function sxCss() {
    if (document.getElementById('sxCss')) return;
    const st = document.createElement('style'); st.id = 'sxCss';
    st.textContent = `
.qx-rite.day.sx .qx-stage{width:min(88vw,360px);height:auto;margin-top:72px}
.sx-paper{position:relative;width:min(44vw,176px);aspect-ratio:1;border-radius:14px;background:linear-gradient(160deg,#fffdf4,#f6e8c6);box-shadow:0 14px 34px rgba(0,0,0,.5),inset 0 0 0 2px #e6cf9c,inset 0 0 0 7px #fff8e4,inset 0 0 0 8px #ecd9ae;display:grid;place-items:center;animation:sxPaper .45s ease-out both,sxPress .34s .98s ease-out}
.sx-paper .sx-im{width:70%;height:70%}
.sx-card{position:relative;width:100%;box-sizing:border-box;padding:12px 12px 16px;border-radius:20px;background:linear-gradient(160deg,#fffdf4,#f8ebcb);box-shadow:0 14px 34px rgba(0,0,0,.5),inset 0 0 0 3px #f1d7b0;color:#8a5a14;animation:sxPaper .45s ease-out both,sxPress .34s .98s ease-out}
.sx-card>b{display:block;font-size:17px;margin-bottom:10px}
.sx-row{display:grid;grid-template-columns:repeat(5,1fr);gap:7px}
.sx-c{position:relative;aspect-ratio:1;border-radius:50%;border:2px dashed #dcc393;background:#fffaf0;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:18px;color:#d3bb8a}
.sx-c.on{border-color:transparent;background:none}
.sx-c.prize{border:2px solid #f2b632;background:#fff6d4;font-size:26px}
.sx-c.prize.on{border:2px solid #f2b632}
.sx-c svg.sx-s{position:absolute;inset:-5%;width:110%;height:110%}
.sx-im{position:relative;opacity:0;animation:sxInk .01s 1.46s linear forwards,sxWet 1.5s 1.46s ease-out}
.sx-im svg{width:100%;height:100%;display:block;transform:rotate(-7deg)}
.sx-c .sx-im{position:absolute;inset:-5%}
.sx-tool{position:absolute;z-index:3;left:50%;bottom:50%;width:104px;margin-left:-52px;transform-origin:50% 100%;opacity:0;filter:drop-shadow(0 16px 12px rgba(0,0,0,.4));animation:sxTool 2s .3s both;pointer-events:none}
.sx-c .sx-tool{width:86px;margin-left:-43px;bottom:22%}
.sx-paper .sx-tool{width:min(41vw,164px);margin-left:max(-20.5vw,-82px);bottom:12%}
.sx-tool svg{width:100%;display:block}
.sx-puff{position:absolute;left:50%;top:50%;width:100%;height:100%;margin:-50% 0 0 -50%;border-radius:50%;border:4px solid rgba(224,49,49,.75);opacity:0;animation:qxRing 1s 1s ease-out forwards;pointer-events:none}
.sx-puff.b{border-color:rgba(255,214,102,.9);animation-delay:1.12s}
.qx-rite.sx .qx-title{animation-delay:1.85s}
.qx-rite.sx .qx-grid{animation-delay:1.95s}.qx-rite.sx .qx-gcap{animation-delay:1.95s}
.qx-rite.sx .qx-cell.now i{animation-delay:2.3s}.qx-rite.sx .qx-cell.now{animation-delay:2.9s}
.qx-rite.sx.hit{animation:sxFlash .3s ease-out}
.sx-get{position:relative;display:flex;flex-direction:column;align-items:center;margin-top:14px;opacity:0;animation:sxGet .8s 2.3s cubic-bezier(.2,1.5,.4,1) forwards}
.sx-get span{filter:drop-shadow(0 0 18px rgba(255,214,102,.9))}
@keyframes sxPaper{from{opacity:0;transform:translateY(30px) rotate(3deg)}to{opacity:1;transform:none}}
@keyframes sxPress{0%{transform:none}35%{transform:translateY(7px) scale(.975)}100%{transform:none}}
@keyframes sxTool{0%{opacity:0;transform:translate(26px,-62vh) rotate(16deg) scale(1.5);animation-timing-function:cubic-bezier(.3,0,.6,1)}12%{opacity:1}22%{opacity:1;transform:translate(8px,-120px) rotate(9deg) scale(1.15);animation-timing-function:cubic-bezier(.7,0,1,.6)}35%{opacity:1;transform:none}40%{transform:scale(1.05,.92)}56%{opacity:1;transform:scale(1.02,.96)}62%{transform:none}84%{opacity:1}100%{opacity:0;transform:translate(34px,-46vh) rotate(14deg) scale(1.2)}}
@keyframes sxInk{to{opacity:1}}
@keyframes sxWet{0%{filter:brightness(1.35) saturate(1.5) blur(1.5px)}100%{filter:none}}
@keyframes sxFlash{0%{filter:brightness(1.5)}100%{filter:none}}
@keyframes sxGet{0%{opacity:0;transform:scale(.2) rotate(-60deg)}100%{opacity:1;transform:none}}
@media (max-height:700px){.sx-paper{width:128px}.qx-rite.day.sx .qx-stage{margin-top:44px;width:min(88vw,330px);height:auto}.sx-paper .sx-tool{width:120px;margin-left:-60px}}
@media (prefers-reduced-motion:reduce){.sx-tool,.sx-puff{display:none}.sx-paper,.sx-card{animation:none}}`;
    (document.head || document.documentElement).appendChild(st);
  }
  // 木頭印章（側面，原創圖）；底座顏色：集章＝紅、清心印＝玉
  const sxTool = jade => { const k = jade ? 'j' : 'r'; return `<div class="sx-tool"><svg viewBox="0 0 120 150" aria-hidden="true"><defs>
    <linearGradient id="sxW${k}" x1="0" x2="1"><stop offset="0" stop-color="${jade ? '#2f7d5f' : '#8a4b1c'}"/><stop offset=".38" stop-color="${jade ? '#a9ecce' : '#e9a75c'}"/><stop offset="1" stop-color="${jade ? '#1f5a44' : '#6f3911'}"/></linearGradient></defs>
    <ellipse cx="60" cy="27" rx="27" ry="25" fill="url(#sxW${k})"/><ellipse cx="50" cy="17" rx="9" ry="6" fill="#fff" opacity=".4"/>
    <path d="M47 46h26c-2 18 3 34 19 46H28c16-12 21-28 19-46z" fill="url(#sxW${k})"/>
    <rect x="16" y="90" width="88" height="36" rx="7" fill="url(#sxW${k})"/><rect x="16" y="98" width="88" height="5" fill="#f2c94c"/>
    <rect x="20" y="126" width="80" height="11" rx="3" fill="#b3121d"/></svg></div>`; };
  // 集章的章：圓形朱印「到」（打卡），原創圖
  const SX_DAO = `<svg class="sx-s" viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-9 50 50)"><circle cx="50" cy="50" r="44" fill="#fff1ee" stroke="#d6232b" stroke-width="5.5"/><circle cx="50" cy="50" r="36.5" fill="none" stroke="#d6232b" stroke-width="1.8" stroke-dasharray="5 3"/>
    <text x="50" y="66" text-anchor="middle" font-family="Kaiti TC,BiauKai,DFKai-SB,STKaiti,KaiTi,Noto Serif TC,serif" font-size="46" font-weight="700" fill="#d6232b">到</text></g></svg>`;
  const SX_PUFF = '<i class="sx-puff"></i><i class="sx-puff b"></i>';
  const sxPaper = seal => `<div class="sx-paper"><div class="sx-im">${seal}</div>${SX_PUFF}${sxTool(true)}</div>`;
  // 集章卡：第 k 格是今天的，印章落在那一格
  function sxCard(k, need, card, prize) {
    let h = '';
    for (let i = 1; i <= need; i++) { const pz = i === need && prize;
      h += `<i class="sx-c${i < k ? ' on' : ''}${pz ? ' prize' : ''}">${i < k ? SX_DAO : pz ? `<span>${prize}</span>` : i === k ? '' : i}${i === k ? `<span class="sx-im">${SX_DAO}</span>${SX_PUFF}${sxTool(false)}` : ''}</i>`; }
    return `<div class="sx-card"><b>📅 集章卡${card > 1 ? `・第 ${card} 張` : ''}</b><div class="sx-row" style="grid-template-columns:repeat(${need},1fr)">${h}</div></div>`;
  }
  /* MANUAL20261225 每天跑完（2026-12-25 使用者「每天任務做完能開寶相嗎」「就是地圖真的能跑完的」「印章是給跑完的才蓋章」「要有儀式感」）：
     地圖走完一段（lmPartDone／lmFinish）或整個今日任務做完（todayState.allOK）→ 蓋章＋直接開一個寶箱，一天一次，記 'dfc:日期'（合併時整欄留著） */
  let dfGot = null, dfTd = false, dfHold = null, dfHT = 0;   // FX7_TDT_20261226 dfTd＝這次是今日任務做完（不是地圖這一天走完）；dfHold＝寶箱已經給了、畫面等地圖這一天走完再出
  const dfSum = g => (g && g.length ? `<div class="qx-sum" style="margin-top:12px;animation-delay:2.4s"><b class="h">🎁 ${dfTd ? '今日任務完成' : '今天跑完'}，開一個寶箱</b>${g.map(x => `<div>${x}</div>`).join('')}</div>` : '');
  const msStage = m => { msCss(); const [x, y] = Manual.spot(m.k); return `<div class="ms-pz">${Manual.puzzle(m.of, m.k, { now: 1, dark: 1 })}<div class="ms-sl" style="left:${x}%;top:${y}%"><div class="sx-im">${SX_DAO}</div>${SX_PUFF}${sxTool(false)}</div></div>`; };
  function msCss() {
    if (document.getElementById('msRiteCss')) return; const st = document.createElement('style'); st.id = 'msRiteCss';
    st.textContent = '.qx-rite.day.sx .ms-pz{position:relative;width:min(50vw,205px);animation:sxPress .34s .98s ease-out}.ms-pz>svg{display:block;width:100%;height:auto;filter:drop-shadow(0 12px 20px rgba(0,0,0,.45))}.mz-now{animation:mzNow .6s .1s cubic-bezier(.3,1.3,.5,1) both}@keyframes mzNow{from{opacity:0;transform:translate(60px,-230px) rotate(18deg)}to{opacity:1;transform:none}}.ms-sl{position:absolute;width:34%;aspect-ratio:1;transform:translate(-50%,-50%)}.ms-sl .sx-im{width:100%;height:100%}.ms-sl .sx-tool{width:104px;margin-left:-52px;bottom:12%}@media (max-height:700px){.qx-rite.day.sx .ms-pz{width:150px}}@media (prefers-reduced-motion:reduce){.mz-now{animation:none}}';
    document.head.appendChild(st);
  }
  function dfRite() {   // 前 5 個章的日子：章早就蓋了，跑完時只開寶箱
    if (!dfGot) return; const g = dfGot; dfGot = null;
    qxRite({ cls: 'dfc', seal: lmChest(true), title: dfTd ? '今日任務完成！' : '今天跑完了！', ok: '收下獎品', grid: dfSum(g) });   // FX7_TDT_20261226
  }
  function dayFull(map) {
    try {
      if (!lmGameOn() || !Game.lmChest || !window.Compass) return;
      if (map !== true) { const q = todayState(); if (!q.allOK || !q.didAny) return; }
      const s = load(), k = 'dfc:' + Compass.today(); if (s[k]) { if (map === true && dfHold) dfShow(false); return; }   // FX7_TDT_20261226 地圖這一天走完了：先前留著的寶箱畫面現在出
      if (map !== true) return void dfMapNow().then(h => dfGive(h ? 'hold' : 'td'), () => dfGive('td'));   // FX7_TDT_20261226 今日任務做完：看是不是正在走地圖的這一天
      dfGive('map');
    } catch (e) { /* */ }
  }
  /* FX7_TDT_20261226 試玩 12-26「地圖單字站一做完就跳『今天跑完了！』，文法、閱讀都還沒做」：
     獎勵不變（同一個寶箱、同一個時間給、一天一次），只改畫面：
     - 地圖觸發（lmPartDone／lmFinish）：照舊「今天跑完了！」
     - 今日任務先做完、今天正在走地圖的這一天（還有沒做完的站，或這一段剛走完還沒恭喜）：寶箱當下就給，畫面先留著，
       地圖這一天走完時出「今天跑完了！」；中途離開地圖（回今日、單字…）就出「今日任務完成！」；關掉網頁＝只少看到畫面，東西已經在
     - 其他時候：當下出，寫「今日任務完成！」 */
  function dfGive(how) {
    try {
      const s = load(), k = 'dfc:' + Compass.today(); if (s[k]) return;   // 等路線的時候地圖那邊已經開過了
      s[k] = Date.now(); save(s);
      const c = Game.lmChest(), g = c ? c.got : null;
      if (how === 'hold' && g) { dfHold = g; dfGot = null; Compass.mark('full'); dfWatch(); return; }   // 新的章照樣當下蓋（章的畫面不帶寶箱）
      dfTd = how !== 'map'; dfGot = g;
      if (Compass.mark('full')) return;   // 蓋了新的章：stRite 會把寶箱一起放進去
      const go = () => { if (ysBusy()) return setTimeout(go, 700); dfRite(); };
      riteTill = Math.max(riteTill, Date.now() + 1500); setTimeout(go, 1300);
    } catch (e) { /* */ }
  }
  function dfShow(td) {
    clearInterval(dfHT); if (!dfHold) return;
    dfGot = dfHold; dfHold = null; dfTd = td;
    const go = () => { if (ysBusy()) return setTimeout(go, 700); dfRite(); };
    riteTill = Math.max(riteTill, Date.now() + 1500); setTimeout(go, 1300);
  }
  // 現在畫面還在學習地圖裡（地圖、某一站、站的結算頁、恭喜畫面、今天的進度視窗）
  const dfInMap = () => { try { return !!(document.querySelector('#lmMap, #lmBk, #lmGramHd, .lm-fin, .cnr-dlg') || (run && run.p && run.p.lm) || (spMode && spMode.lm && document.getElementById('cvSents'))); } catch (e) { return false; } };
  function dfWatch() { clearInterval(dfHT); dfHT = setInterval(() => { if (!dfHold) return clearInterval(dfHT); if (document.hidden || dfInMap()) return; dfShow(true); }, 1500); }
  // 今天正在走地圖的這一天、還沒走完（這一段剛走完、恭喜還沒出也算）
  async function dfMapNow() {
    const c = ((load().lmap || {}).cur) || null, t = ymd(); if (!c || !c.t || ymd(new Date(c.t)) !== t || !dfInMap()) return false;
    const steps = await lmRoute(c.d, c.l), R = lmRec(lmSt(), c.d, c.l);
    if (lmNewPart(R, steps) || (lmFinAll(R, steps) && !R.fin)) return true;
    const nx = lmNext(R, steps); if (!nx) return false;
    const dy = nx.day || 1;
    return steps.some(x => (x.day || 1) === dy && R.s[x.k] && ymd(new Date(+R.s[x.k])) === t);
  }
  window.addEventListener('cnr:today', dayFull);
  // 6 片拼好：整頁合起來，右下角再蓋一個紅印
  function msRite(m) {
    msCss(); const bk = m.of === 'book', T = bk ? '真傳' : '殘頁';
    const seal = '<svg viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="9" fill="#c9232b"/><rect x="13" y="13" width="74" height="74" rx="5" fill="none" stroke="#fff1ee" stroke-width="3"/><g font-family="Kaiti TC,BiauKai,DFKai-SB,STKaiti,KaiTi,serif" font-size="32" font-weight="700" fill="#fff1ee" text-anchor="middle"><text x="67" y="46">秘</text><text x="67" y="79">笈</text><text x="33" y="46">' + T[0] + '</text><text x="33" y="79">' + T[1] + '</text></g></svg>';
    qxRite({ cls: 'sx msr', stage: `<div class="ms-pz">${Manual.puzzle(m.of, 6, { whole: 1 })}<div class="ms-sl" style="left:80%;top:86%"><div class="sx-im">${seal}</div>${SX_PUFF}${sxTool(false)}</div></div>`, title: bk ? '恭喜拿到武功秘笈！' : '恭喜拿到秘笈殘頁！', ok: bk ? '收下秘笈' : '收下殘頁',
      sub: bk ? '裡面只有總綱和丹藥，其他頁都是空白。<br>之後每 <b>6</b> 片殘片，再拼成一頁。' : `<b>${m.label}</b>夾進武功秘笈了。${m.all ? '<br>整本都到齊了！' : ''}`, note: '在「我的角色」的儲物袋最上面，點一下就翻開' });
  }
  // 今天的章蓋好了：全畫面蓋章；第 5 個章＝得到傳物羅盤
  function stRite() {
    const C = window.Compass; if (!C || !C.days) return;
    let n = 0; try { n = C.count(); } catch (e) { /* */ } if (!n) return;
    const game = lmGameOn(), { k, card, need } = C.slot(n, game), on = !!(C.activated && C.activated());   // MANUAL20261225 羅盤之後改成 6 格一張：第 2 張＝武功秘笈，之後每張一份殘頁
    let ms = null; try { ms = game && window.Manual ? Manual.piece(n) : null; } catch (e) { /* */ }   // 羅盤之後：每個章＝一片殘片
    const ch = dfGot; dfGot = null;   // 今天跑完了：寶箱跟章一起開
    const got = game && n === C.need, wait = game && !on && n > C.need && !ms;   // wait：早就集滿、還沒去啟用
    sxCss(); lmCssOn();
    try { localStorage.setItem('lmStpSeen', C.today()); } catch (e) { /* */ }   // 地圖角落的小卡不用再跳一次
    qxRite({ cls: 'sx stp', stage: ms ? msStage(ms) : sxCard(k, need, card, game && card === 1 ? '🧭' : ''), n, onClose: ms && ms.done ? () => msRite(ms) : null,
      title: got ? '得到傳物羅盤！' : ms ? (ms.done ? '拼成一頁了！' : `拿到第 ${ms.k} 片殘片！`) : ch ? (dfTd ? '今日任務完成！' : '今天跑完了！') : '蓋章！', ok: got ? '收下羅盤' : ms ? (ms.done ? '收下這一頁 ▶' : '收下殘片') : ch ? '收下獎品' : '收下這個章',
      grid: got && window.Gift && Gift.pic ? `<div class="sx-get"><span>${Gift.pic(92)}</span></div>${dfSum(ch)}` : dfSum(ch),
      sub: got ? `<b>${need} 個章集滿了。</b><br>到儲物袋右上角點羅盤，啟用後就能送禮物給朋友。`
        : ms ? (ms.done ? '6 片剛好拼成一個長方形。' : `再跑完 <b>${6 - ms.k}</b> 天，就能拼成${ms.of === 'book' ? '秘笈的封面' : '一頁'}。`)
        : wait ? `今天的章蓋好了。<br>你已經集滿 <b>${C.need}</b> 個章，傳物羅盤在儲物袋右上角等你啟用。`
        : k === need ? `這張集滿了，已經累積 <b>${n}</b> 天。`
        : `今天的章蓋好了，已經累積 <b>${n}</b> 天。${game && card === 1 ? `<br>再 <b>${need - k}</b> 個章得到 🧭 傳物羅盤` : ''}`,
      note: '一天一個章，漏掉也不會歸零' });
  }
  // 蓋章的當下多半剛做完一組：等結算畫面出來再蓋；清心印、光陰沙、寶箱、對戰開著就排在後面
  let stT = 0;
  function stSoon(ms) { clearTimeout(stT); riteTill = Math.max(riteTill, Date.now() + ms + 200); stT = setTimeout(() => { if (ysBusy()) return stWait(); stRite(); }, ms); }
  function stWait() { clearTimeout(stT); stT = setTimeout(() => { if (ysBusy()) return stWait(); stRite(); }, 700); }
  window.addEventListener('compass:change', e => { if (e.detail && e.detail.stamped) stSoon(650); });
  // 清心術層數（3、7、15、30 印；2026-12-21 使用者）：三個網站一起用
  const QX_LV = [[3, 0.03, '第一層'], [7, 0.06, '第二層'], [15, 0.10, '第三層'], [30, 0.15, '練成']];
  const qxLvOf = n => QX_LV.filter(q => n >= q[0]).length;
  // 印格：30 格（3、7、15、30 是升層的格子），蓋過的顯示朱紅印章，今天的那一格最後浮現蓋下；超過 30 枚就顯示練成＋總數
  function qxGrid(n) {
    const ms = { 3: '第一層', 7: '第二層', 15: '第三層', 30: '練成' }, N = Math.min(n, 30);
    const cells = Array.from({ length: 30 }, (_, k) => { const c = k + 1;
      return `<div class="qx-cell ${ms[c] ? 'ms' : ''} ${c === N && n <= 30 ? 'now' : ''}" ${ms[c] ? `data-l="${ms[c]}"` : ''}>${c <= N ? '<i></i>' : ''}</div>`; }).join('');
    return `<div class="qx-gcap">清心印 <b style="color:#ffe08a">${n}</b> 枚${n > 30 ? '（30 格已經蓋滿，清心術練成）' : ''}</div><div class="qx-grid">${cells}</div>`;
  }
  // 得印時的畫面：每天都有（印格＋今天的獎品總結）；剛好升層，關掉後接升層儀式
  const qxPart = () => { const m = load().qxm; return Array.isArray(m) && m[0] === ymd(); };   // 今天的印是走地圖做完 3 組拿的（還有別的組沒做）
  function qxShow(n, coins, items) {
    const L = qxLvOf(n), up = L > qxLvOf(n - 1) ? L : 0, nx = QX_LV.find(q => n < q[0]);
    const plain = !qxGame();   // 一般版（沒有對戰、靈魚池、稱號）：升層只寫心境，不提對戰（2026-12-21）
    const fxOf = k => plain ? [['心境更穩，背單字更專注', '心更靜了，複習更有耐心', '心如明鏡，越來越不怕難字', '清心術練成，心如止水'][k - 1]] : [`對戰時受到的傷害少 ${Math.round(QX_LV[k - 1][1] * 100)}%`, ...(k === 2 ? ['靈魚池送你一隻稀有的彩虹魚 🌈'] : k === 3 ? ['不再怕幽冥霧：打幽冥鬼王不會被削弱'] : k === 4 ? ['得到專屬稱號「清心真人」'] : [])];
    const sumItems = [...(coins ? [`💰 今日複習加碼 <b>${coins.toLocaleString()}</b> 金幣`] : []), ...(items || []), '🌸 清心印 +1'];
    const lvLine = L ? `${nx ? `清心術${QX_LV[L - 1][2]}，離${nx[2]}還差 <b>${nx[0] - n}</b> 枚` : (plain ? '清心術已經練成' : '清心術已經練成，稱號「清心真人」')}` : `清心術：再 <b>${QX_LV[0][0] - n}</b> 枚練成第一層`;
    const levelUp = () => qxRite({ n, up, lvName: QX_LV[up - 1][2], sub: `累積 <b>${n}</b> 枚清心印，清心術${up >= 4 ? '大成' : '更上一層'}。`, fx: fxOf(up),
      note: nx ? `再 ${nx[0] - n} 枚清心印升下一層` : '清心術已經練成了，清心印會繼續累積' });
    return qxRite({ n, cls: 'sx', stage: sxPaper(QX_SEAL), grid: qxGrid(n), items: sumItems,
      sub: (n === 1 ? (plain ? '今日複習全部完成，清心術開始修練！<br><small>每天做完複習就得 1 枚清心印，集滿就升層。</small><br>' : '今日複習全部完成，清心術開始修練！<br><small>清心術：對戰時受到的傷害會減少，層數越高減越多。</small><br>') : '今日複習全部完成，心更靜了一點。<br>').replace('今日複習全部完成', qxPart() ? '地圖的今日複習完成' : '今日複習全部完成') + lvLine,
      note: up ? '🌟 清心術要突破了……' : '每天把到期的複習做完，就能再得 1 枚（不用背新字）', onClose: up ? () => setTimeout(levelUp, 400) : null });
  }
  window.QxRite = { show: qxShow, rite: qxRite, lv: qxLvOf, LV: QX_LV };
  /* ---------- 御字術・御時術・龜石（2026-12-21 使用者定案，三個網站共用） ----------
     御字術：累計練熟的文法招數（國中＋高中、所有課本版本合計，以不同招 id 計）共 10 層，門檻 5/12/22/35/50/64（國中）、95/130/165/199（高中）；第 10 層＝御字術・圓滿。
       層數每次由存檔即時算（文法存檔 gram.m[招].ok）；看過幾層的儀式記在 yzs（只會變大）。
     御時碎片：8 個時態招（TENSE）裡，每一「式」第一次真正練完（gram.fd["招:式"]，跳過的不算）＝1 片；舊存檔的 gram.ys／冒險版 G.ys 取大的，不扣。碎片不會消耗。
     龜石（gs＝拿到的時間，永久一顆）：第一次念完整部跟讀影片（hg）、走完學習地圖一課（lmap fin）、第一次拿到清心印（qxd）、讀完康軒第 24 章（novelqd kangxuan_8b_l06），先發生的就給；gss＝儀式看過了。
     御時術：要有龜石，碎片 10／25／40 片＝第 1～3 層，全部時態式練完＝第 4 層；對戰時按「⏳ 御時術」施放（YS_CAST：每場次數、變慢、持續題數；第四層第一次施放定住敵人 1 回合；2026-12-21 使用者改成主動施放，拿掉常駐變慢）；靈魚池撒光陰沙 ×1.5／2／2.5／3。看過的層記在 yshs {層: 時間}。 */
  const YZ_NEED = [5, 12, 22, 35, 50, 64, 95, 130, 165, 199];
  const YS_FORMS = { g7a_ing: 7, g7b_pres: 8, g7b_past: 8, g7b_irr: 8, g8a_pastprog: 4, g8a_will: 4, g8b_used: 2, g9a_perf: 6 };   // grammar.js 還沒載入時用（載入後照 Gram.MOVES 算）
  const YS_NEED = [10, 25, 40], YS_SLOW = [0, 0, 0, 0, 0], YS_FISH = [1.5, 1.5, 2, 2.5, 3];
  const YS_CAST = [null, { n: 1, s: 0.20, q: 3, fr: 0 }, { n: 2, s: 0.25, q: 3, fr: 0 }, { n: 2, s: 0.30, q: 4, fr: 0 }, { n: 2, s: 0.35, q: 4, fr: 1 }];   // n＝每場次數、s＝變慢、q＝持續題數（魔王戰：回合）、fr＝第一次施放定住 1 回合
  const ysCastTxt = c => c ? `對戰時按「⏳ 御時術」施放，每場 ${c.n} 次，敵人變慢 ${Math.round(c.s * 100)}%、持續 ${c.q} 題${c.fr ? '，第一次施放還能定住敵人 1 回合' : ''}` : '';
  const YS_LVN = ['', '第一層', '第二層', '第三層', '第四層'];
  const GS_CH = 'kangxuan_8b_l06';   // 康軒版小說第 24 章
  function ysForms() {
    const M = window.Gram && Gram.MOVES; if (!M) return YS_FORMS;
    const o = {}; for (const id of Object.keys(YS_FORMS)) { const m = M.find(x => x.id === id); o[id] = m ? m.forms.length : YS_FORMS[id]; } return o;
  }
  function yushi(s) {
    s = s || load();
    const g = s.gram || {}, m = g.m || {}, fd = g.fd || {}, F = ysForms();
    const ids = window.Gram && Gram.MOVES ? new Set(Gram.MOVES.map(x => x.id)) : null;
    const yzN = Object.keys(m).filter(id => (m[id] || {}).ok && (!ids || ids.has(id))).length;
    const yz = YZ_NEED.filter(t => yzN >= t).length, yzNext = YZ_NEED.find(t => yzN < t) || 0;
    let fdN = 0;
    for (const k of Object.keys(fd)) { if (!fd[k]) continue; const i = k.lastIndexOf(':'), id = k.slice(0, i), n = +k.slice(i + 1); if (F[id] && n >= 0 && n < F[id]) fdN++; }
    let leg = +g.ys || 0;
    try { leg = Math.max(leg, +((JSON.parse(localStorage.getItem(VER + ':rpg') || 'null') || {}).ys) || 0); } catch (e) { /* */ }
    const tot = Object.values(F).reduce((a, b) => a + b, 0), frag = Math.max(fdN, leg), stone = +s.gs || 0;
    const ys = !stone ? 0 : frag >= tot ? 4 : YS_NEED.filter(t => frag >= t).length;
    return { yzN, yz, yzNext, yzName: yz >= 10 ? '御字術・圓滿' : `御字術 第 ${yz} 層`, frag, tot, stone, ys, ysNext: ys >= 4 ? 0 : ys === 3 ? tot : YS_NEED[ys],
      ysName: ys ? `御時術 ${YS_LVN[ys]}` : '御時術', slow: YS_SLOW[ys], cast: YS_CAST[ys], castTxt: ysCastTxt(YS_CAST[ys]), fish: YS_FISH[ys], fishOn: VER === 'jhvocab-game' };
  }
  // 文法頁、我的角色用的一行字
  function yzLine(Y) {
    Y = Y || yushi();
    return `${Y.yz ? Y.yzName : '御字術 第 0 層'}（已練熟 ${Y.yzN} 招${Y.yzNext ? `，下一層需 ${Y.yzNext} 招，還差 ${Y.yzNext - Y.yzN} 招` : ''}）`;
  }
  function ysLine(Y) {
    Y = Y || yushi();
    if (!Y.frag && !Y.stone) return '';
    if (!Y.stone) return `御時碎片 ${Y.frag} 片・還缺一個契機……`;
    if (!Y.ys) return `御時碎片 ${Y.frag} / ${YS_NEED[0]} 片，集滿就能領悟御時術`;
    return `${Y.ysName}：${Y.castTxt}${Y.fishOn ? `；光陰沙讓魚長大 ×${Y.fish}` : ''}（御時碎片 ${Y.frag} 片${Y.ysNext ? `，下一層需 ${Y.ysNext} 片` : '，時態全部練完'}）`;
  }
  function gsWhy(s) {
    if (Object.keys(s.hg || {}).length) return 'hg';
    if (Object.values(((s.lmap || {}).L) || {}).some(x => x && x.fin)) return 'lm';
    if (Object.keys(s.qxd || {}).length) return 'qx';
    if ((s.novelqd || {})[GS_CH]) return 'nv';
    return '';
  }
  const GS_TXT = { hg: '你第一次把一整部影片從頭到尾跟讀完了。', lm: '你第一次走完了學習地圖的一整課。', qx: '你第一次把今日複習全部做完了。', nv: '你讀完了小說第 24 章。' };
  // 龜石：深綠色的石頭，上面有龜甲紋（原創幾何圖）
  const GS_PIC = (() => {
    const hex = (cx, cy, r) => Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3 + Math.PI / 6; return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`; }).join(' ');
    const cells = [[60, 64]].concat(Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3; return [60 + Math.cos(a) * 24, 64 + Math.sin(a) * 21]; }));
    return `<svg viewBox="0 0 120 120" aria-hidden="true"><defs><radialGradient id="gsG" cx=".38" cy=".32" r=".85"><stop offset="0" stop-color="#b6e8cc"/><stop offset=".55" stop-color="#3f8a69"/><stop offset="1" stop-color="#173b2e"/></radialGradient></defs>
      <ellipse cx="60" cy="68" rx="52" ry="42" fill="url(#gsG)" stroke="#ffe9a8" stroke-width="2.4"/>
      <g fill="none" stroke="rgba(255,240,190,.8)" stroke-width="2">${cells.map(([x, y]) => `<polygon points="${hex(x, y, 12)}"/>`).join('')}</g>
      <ellipse cx="42" cy="48" rx="15" ry="7" fill="#fff" opacity=".28"/></svg>`;
  })();
  // 御時、御字的方印（和清心印同一種做法，顏色不同）
  const ysSeal = (a, b, c1, c2, id) => `<svg viewBox="0 0 120 120" aria-hidden="true"><defs><filter id="${id}R"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="5"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter>
    <radialGradient id="${id}C" cx=".45" cy=".4" r=".75"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient></defs>
    <g filter="url(#${id}R)"><rect x="6" y="6" width="108" height="108" rx="10" fill="url(#${id}C)"/><rect x="14" y="14" width="92" height="92" rx="5" fill="none" stroke="#fff6dc" stroke-width="3.4"/>
    <text x="60" y="58" text-anchor="middle" font-family="Kaiti TC,BiauKai,DFKai-SB,STKaiti,KaiTi,Noto Serif TC,serif" font-size="40" font-weight="700" fill="#fffaf0">${a}</text>
    <text x="60" y="99" text-anchor="middle" font-family="Kaiti TC,BiauKai,DFKai-SB,STKaiti,KaiTi,Noto Serif TC,serif" font-size="40" font-weight="700" fill="#fffaf0">${b}</text></g></svg>`;
  function ysSoon(ms) { clearTimeout(ysSoon.t); ysSoon.t = setTimeout(ysTick, ms || 1800); }
  // 別的畫面（清心印、光陰沙、寶箱、對戰、進化…）還開著就等一下再跳
  const ysBusy = () => document.hidden || !!document.querySelector('.qx-rite, .spk-hg, .g-celeb, .fk-evo, #btWrap, #grFgOk');
  function ysTick() {
    let s; try { s = load(); } catch (e) { return; }
    let dirty = false;
    if (!s.gs) { const w = gsWhy(s); if (w) { s.gs = Date.now(); s.gsw = w; dirty = true; } }   // 舊存檔已經符合：下次打開時補發
    if (dirty) { localStorage.setItem(KEY, JSON.stringify(s)); if (window.Sync && Sync.pushSoon) setTimeout(() => Sync.pushSoon(), 0); }
    const Y = yushi(s), yshs = s.yshs || {};
    const want = s.gs && !s.gss ? 'gs' : Y.ys && !yshs[Y.ys] ? 'ys' : Y.yz > (+s.yzs || 0) ? 'yz' : '';
    if (!want) return;
    if (ysBusy()) return ysSoon(2500);
    const mark = f => { const x = load(); f(x); localStorage.setItem(KEY, JSON.stringify(x)); if (window.Sync && Sync.pushSoon) setTimeout(() => Sync.pushSoon(), 0); };
    const after = () => ysSoon(700);
    if (want === 'gs') {
      mark(x => { x.gss = Date.now(); });
      qxRite({ up: 1, cls: 'ys', title: '獲得龜石', seal: GS_PIC, ok: '收下龜石',
        sub: `${GS_TXT[s.gsw || gsWhy(s)] || ''}<br>一顆溫潤的龜石落在你手心，很慢、很穩，<br>好像能讓流走的時間停下來。`,
        fx: ['永久持有，不會消耗（放在儲物袋）', Y.frag >= YS_NEED[0] ? `你的 ${Y.frag} 片御時碎片開始發光……` : `集滿 ${YS_NEED[0]} 片御時碎片（文法練時態），就能領悟御時術`],
        note: '御時碎片：在「文法」練時態的招，每一式第一次練完得 1 片', onClose: after });
      return;
    }
    if (want === 'ys') {
      const L = Y.ys;
      mark(x => { x.yshs = x.yshs || {}; for (let k = 1; k <= L; k++) if (!x.yshs[k]) x.yshs[k] = Date.now(); });
      qxRite({ up: L, cls: 'ys', title: L === 1 ? '領悟御時術' : '御時術 突破', lvName: YS_LVN[L], seal: ysSeal('御', '時', '#4dabf7', '#1c3f8a', 'ysT'), ok: '時間站在我這邊！',
        sub: `龜石把 <b>${Y.frag}</b> 片御時碎片聚在一起，時間在你身邊慢了下來。`,
        fx: [Y.castTxt, ...(Y.fishOn ? [`在靈魚池撒一份光陰沙，整缸魚 24 小時長大 ×${Y.fish}`] : [])],
        note: Y.ysNext ? (L === 3 ? `把時態的每一式都練完（${Y.frag}/${Y.tot}），御時術就到第四層` : `再 ${Y.ysNext - Y.frag} 片御時碎片升下一層`) : '御時術已經到最高層了', onClose: after });
      return;
    }
    const L = Y.yz;
    mark(x => { x.yzs = Math.max(+x.yzs || 0, L); });
    qxRite({ up: L, cls: 'ys', title: L >= 10 ? '御字術・圓滿' : L === 1 ? '領悟御字術' : '御字術 突破', lvName: L >= 10 ? '圓滿' : `第 ${L} 層`, seal: ysSeal('御', '字', '#f2c94c', '#9a5b00', 'yzT'), ok: '繼續修練！',
      sub: `已經練熟 <b>${Y.yzN}</b> 招文法。`, fx: [L >= 10 ? '國中、高中的文法都練熟了' : `下一層需練熟 ${Y.yzNext} 招（還差 ${Y.yzNext - Y.yzN} 招）`],
      note: L <= 6 ? '國中文法 64 招練熟＝第 6 層；高中文法練完才能走完 10 層' : '', onClose: after });
  }
  setTimeout(ysTick, 3500);   // 打開網站：舊存檔補發龜石、補看儀式
  (() => { const st = document.createElement('style'); st.textContent = '.cnr-qx{margin-top:8px;padding:7px 10px;border-radius:10px;background:#fff7e0;border:1.5px solid #ffd166;color:#7a4b00;font-size:14px;line-height:1.5}.cnr-qx.done{background:#eefbf3;border-color:#8ce0b0;color:#1c6b43}.cnr-qxb{display:inline-block;margin-right:4px;padding:1px 8px;border-radius:999px;background:#ff8f1f;color:#fff;font-weight:800;animation:cnrQx 1.3s ease-in-out infinite}@keyframes cnrQx{0%,100%{box-shadow:0 0 0 0 rgba(255,143,31,.7)}50%{box-shadow:0 0 0 6px rgba(255,143,31,0)}}'; (document.head || document.documentElement).appendChild(st); })();
  function qxLine(M, D) {
    if (!M) return '';
    let n = 0, got = false; try { const qd = load().qxd || {}; n = Object.keys(qd).length; got = !!qd[ymd()]; } catch (e) { /* */ }
    if (got || D >= M) return `<div class="cnr-qx done">🌸 今日清心印 ✓　共 <b>${n}</b> 枚</div>`;
    return `<div class="cnr-qx"><span class="cnr-qxb">今日複習 ${D}/${M} 組</span> ✨ 全部完成，有特殊機遇</div>`;   // 2026-12-21 使用者：先不說是什麼，完成才揭曉
  }
  const qxRv = p => p.groups.filter(g => !(g.b.fresh || g.b.stage === 1));
  function qxInfo() {
    const s = load(), p = plan(), rv = qxRv(p), qd = s.qxd || {};
    const q = todayState(p);   // 今日複習完成＝上限內的都做完（2026-12-22）
    return { M: q.rvM, D: q.rvD, n: Object.keys(qd).length, got: !!qd[ymd()] };
  }
  const QX_COIN = 2000, QX_MAXG = 10;
  const qxGame = () => typeof Game !== 'undefined' && Game.qxSeal && !(Game.on && !Game.on());
  // 傳物羅盤的章（2026-12-22 使用者「今日任務也給，但不要重複給」）：今日任務整個做完（新字、複習、文法複習，和地圖終點「今日任務完成！」同一個條件）→ 蓋今天的章。
  // 今天已經有章（例如先走完學習地圖一段）就不會再蓋；今天什麼都沒有要做＝不算
  function dayStamp(onMap) {
    try {
      if (!window.Compass) return;
      if (typeof window.CNR_todayState === 'function') { const x = window.CNR_todayState(); if (x && x.didAny === true) Compass.mark('daily'); return; }   // STAMP5_20261225 使用者「練完其中一個部分就給個章（打卡）」：今天做完任何一組就蓋（以前要整個做完）
        // 今日任務自己的完成判斷（有就用它，變了會發 'cnr:today'）；didAny＝今天真的做完至少一樣，跳過的不算
      const p = plan(); if (p.groups.some(g => !g.done) || (!p.groups.length && !onMap)) return;
      const go = () => { try { if (!window.Gram) return; const gv = gvPlan(p); if (p.groups.length + gv.length && gv.every(g => g.done)) Compass.mark('daily'); } catch (e) { /* */ } };
      if (window.Gram) go(); else lmGramLoad().then(go);   // 文法複習要等文法載入才知道有沒有
    } catch (e) { /* */ }
  }
  window.addEventListener('cnr:today', () => dayStamp());
  // QXMAP_20261225 map＝true：在學習地圖的「今日複習」站。那一站今天複習完 LM_RV_MAX 組就過關，所以清心印也照那個數給（以前要全部做完，待複習多的人走地圖永遠拿不到）；
  // 先給的那天記在 qxm = [日期, 已經給了幾組的金幣]，之後把其他組也做完，補剩下那幾組的金幣，總數和一次做完一樣
  function qxCheck(map) {
    dayStamp();
    let q; try { q = qxInfo(); } catch (e) { return; }
    const s = load(), t = ymd();
    if (q.got) {
      try { if (qxGame() && Game.qxTk && Game.qxTk(t)) toast('🎟️ 今天的複習做完了，送你 1 張活動券！', 3500); } catch (e) { /* */ }   // TK3：蓋章時沒拿到的補上（同一天只有一張）
      const m = Array.isArray(s.qxm) && s.qxm[0] === t ? +s.qxm[1] || 0 : 0;
      if (m && q.M > m && q.D >= q.M) {
        s.qxd[t] = q.M; delete s.qxm; save(s);
        const add = QX_COIN * (Math.min(QX_MAXG, q.M) - Math.min(QX_MAXG, m));
        if (add > 0 && qxGame() && Game.earn && Game.earn('qxy2:' + t, add)) toast(`🌸 今天的複習全部做完了，再送 💰 ${add.toLocaleString()} 金幣`, 3500);
      }
      return;
    }
    if (!q.M || q.D < (map === true ? Math.min(LM_RV_MAX, q.M) : q.M)) return;
    s.qxd = s.qxd || {}; if (s.qxd[t]) return;
    const part = q.D < q.M; if (part) { s.qxm = [t, q.D]; q.M = q.D; }
    s.qxd[t] = q.M; save(s);
    if (window.Sync && Sync.pushSoon) setTimeout(() => Sync.pushSoon(), 0);
    const n = Object.keys(s.qxd).length;
    if (qxGame()) { try { Game.qxSeal(q.M, t, n); return; } catch (e) { /* */ } }
    // 一般版（沒有金幣）：一樣跳清心印的畫面，只是沒有金幣
    riteTill = Date.now() + 1300;
    setTimeout(() => qxShow(n, 0), 900);
  }
  // 今天的複習：第幾次讀 → 從第一次背那天算起的第幾天
  const STAGE_NAME = ['', '第一次', '第二次', '第三次', '第四次', '第五次'];   // TIMES1226 晚做的時候天數對不上，改寫第幾次
  const gNo = gr => (gr.no != null ? gr.no : gr.g) + 1;
  const gName = gr => gr.b.spName ? gr.b.spName : gr.b.jh ? `${gr.b.les}・第 ${gr.g + 1} 組` : gr.b.all ? `單字庫・第 ${gr.g + 1} 組` : gr.b.fresh ? `第一次・第 ${gNo(gr)} 組` : `${gr.b.late ? '待補・' : ''}${STAGE_NAME[gr.b.stage]}・第 ${gNo(gr)} 組`;

  /* ---------- YouTube（只播那一句） ---------- */
  let ytReady = null, player = null, playerReady = null, ytFailed = false;
  function loadYT() {
    if (ytReady) return ytReady;
    ytReady = new Promise(res => {
      if (window.YT && window.YT.Player) return res();
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (prev) prev(); res(); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { ytFailed = true; res(); };   // 沒網路：之後沒有影片，只念單字
      document.head.appendChild(s);
    });
    return ytReady;
  }
  function ytMake(el, videoId, onEnd) {
    return loadYT().then(() => new Promise(res => {
      if (!window.YT || !window.YT.Player) return res(null);
      let done = false;
      const p = new YT.Player(el, {
        videoId, width: '100%', height: '100%',
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, controls: 1, fs: 0 },
        events: { onReady: () => { done = true; res(p); }, onStateChange: e => { if (onEnd && e.data === 0) onEnd(); } },
      });
      setTimeout(() => res(done ? p : null), 15000);
    }));
  }

  /* ---------- Vimeo（康軒課本影片：沒下載，直接嵌入康軒官方的 Vimeo 播放器；編號寫成 "vm:數字"） ---------- */
  let vmReady = null, vmFailed = false;
  const isVm = id => /^vm:\d+$/.test(id || '');
  function loadVM() {
    if (vmReady) return vmReady;
    vmReady = new Promise(res => {
      if (window.Vimeo && window.Vimeo.Player) return res();
      const s = document.createElement('script');
      s.src = 'https://player.vimeo.com/api/player.js';
      s.onload = () => res();
      s.onerror = () => { vmFailed = true; res(); };
      document.head.appendChild(s);
    });
    return vmReady;
  }
  // 包成和 YouTube 播放器一樣的用法（seekTo、playVideo、pauseVideo、getCurrentTime、getPlayerState、loadVideoById）
  function vmMake(el, num, onEnd) {
    return loadVM().then(() => new Promise(res => {
      if (!window.Vimeo || !window.Vimeo.Player) return res(null);
      const f = document.createElement('iframe');
      f.id = el.id; f.allow = 'autoplay; fullscreen; picture-in-picture';
      f.src = `https://player.vimeo.com/video/${num}?playsinline=1&dnt=1&title=0&byline=0&portrait=0&autopause=0`;
      el.replaceWith(f);
      const vp = new Vimeo.Player(f);
      let t = 0, stamp = 0, st = -1, end = null, cur = String(num);
      const upd = d => { if (d && typeof d.seconds === 'number') { t = d.seconds; stamp = performance.now(); } };
      vp.on('timeupdate', d => { upd(d); if (end != null && t >= end - 0.05) { end = null; vp.pause().catch(() => {}); } });
      vp.on('play', d => { upd(d); st = 1; });
      vp.on('pause', d => { upd(d); if (st !== 0) st = 2; });
      vp.on('ended', d => { upd(d); st = 0; if (onEnd) onEnd(); });
      vp.on('seeked', upd);
      const A = {
        iframe: f,
        // Vimeo 大約每 0.25 秒才報一次時間：播放中用經過的時間補上（最多 0.4 秒）
        getCurrentTime: () => st === 1 ? t + Math.min(0.4, (performance.now() - stamp) / 1000) : t,
        getPlayerState: () => st,
        seekTo: x => { t = +x || 0; stamp = performance.now(); vp.setCurrentTime(t).catch(() => {}); },
        playVideo: () => { vp.play().catch(() => {}); },
        pauseVideo: () => { vp.pause().catch(() => {}); },
        loadVideoById: o => {
          const id = String(o.videoId || '').replace(/^vm:/, ''), s0 = +o.startSeconds || 0;
          end = o.endSeconds != null ? +o.endSeconds : null; st = -1; t = s0; stamp = performance.now();
          const go = () => vp.setCurrentTime(s0).then(() => vp.play()).catch(() => {});
          if (id !== cur) { cur = id; vp.loadVideo(+id).then(go).catch(() => {}); } else go();
        },
        destroy: () => { try { vp.destroy(); } catch (e) { /* */ } },
      };
      let done = false;
      vp.ready().then(() => { done = true; res(A); }).catch(() => res(null));
      setTimeout(() => { if (!done) res(null); }, 15000);
    }));
  }

  /* ---------- 自己的影片檔（單字術：放在 R2 的 mp4，沒有 YouTube 廣告和推薦影片） ---------- */
  // 用 YouTube 編號查：這部有沒有自己的檔案（catalog 裡的 mp4）；播不出來的記起來，改回 YouTube
  const OWNMP4 = {}, mp4Bad = new Set();
  const mp4Of = id => (!mp4Bad.has(id) && OWNMP4[id]) || '';   // JHMAP_20261225：OWNMP4 只有自己的檔案，三個網站都能用
  // RG1_20261226 單字術自己網站上的檔案不支援分段下載：先整個抓下來（同一個檔只抓一次）
  const mp4NoRng = u => /^https:\/\/wordshu\.pages\.dev\//.test(u) || (!!u && !/^(https?:|blob:|data:)/.test(u));
  const mp4BlobC = {};
  const mp4Blob = u => mp4BlobC[u] || (mp4BlobC[u] = fetch(u).then(r => { if (!r.ok) throw new Error('net'); return r.blob(); }).then(b => URL.createObjectURL(b)).catch(e => { delete mp4BlobC[u]; throw e; }));
  function mp4Make(el, ytId, onEnd, onFail) {
    const v = document.createElement('video');
    let bl = null;   // RG1_20261226 還在抓檔：{ u, seek, play }
    const setSrc = u => {
      if (!mp4NoRng(u)) { bl = null; v.src = u; return; }
      const q = bl = { u, seek: null, play: false };
      if (v.getAttribute('src')) { try { v.pause(); } catch (e) { /* */ } }
      const fin = x => { if (bl !== q) return; bl = null; v.addEventListener('loadedmetadata', () => { if (q.seek != null) { try { v.currentTime = q.seek; } catch (e) { /* */ } } if (q.play) { const r = v.play(); if (r && r.catch) r.catch(() => ldHide()); } }, { once: true }); v.src = x; v.load(); };
      mp4Blob(u).then(fin, () => fin(u));   // 抓不到就照舊直接播
    };
    v.id = el.id; setSrc(mp4Of(ytId));
    v.controls = true; v.playsInline = true; v.preload = 'metadata';
    v.setAttribute('playsinline', ''); v.setAttribute('controlslist', 'nodownload' + (FS_OK ? ' nofullscreen' : ''));   // ⋮ 裡有播放速度（最多 2 倍）（2026-12-16 使用者）；能用自己的全螢幕（有字幕）就不用影片自己的
    v.style.cssText = 'width:100%;height:100%;background:#000;display:block;object-fit:contain';
    el.replaceWith(v);
    let end = null, cur = ytId, started = false;
    // 還沒播放時 0:00 是空白的開頭：先跳到 1.5 秒當封面，按播放再回到 0:00（2026-12-18 使用者）
    let peek = -1;
    v.addEventListener('loadedmetadata', () => { if (v.paused && v.currentTime === 0 && !started) { peek = Math.min(1.5, (v.duration || 4) / 4); v.currentTime = peek; } });
    v.addEventListener('play', () => { if (peek >= 0 && Math.abs(v.currentTime - peek) < 0.1) v.currentTime = 0; peek = -1; });
    v.addEventListener('timeupdate', () => { if (end != null && v.currentTime >= end - 0.05) { end = null; v.pause(); } });
    v.addEventListener('playing', () => { started = true; ldHide(); });
    // LDN1_20261226 還沒開始播（慢網路在抓檔）：0.5 秒後顯示「載入中…」，開始播／暫停／出錯就收掉
    let ldT = 0, ldE = null;
    let ldX = 0; function ldHide() { clearTimeout(ldT); ldT = 0; clearInterval(ldX); ldX = 0; if (ldE) { ldE.remove(); ldE = null; } }
    function ldShow() { if (ldT || ldE || (!bl && !v.paused && v.readyState >= 3)) return; ldT = setTimeout(() => { ldT = 0; if (ldE || (!bl && !v.paused && v.readyState >= 3) || !v.isConnected) return; ldE = document.createElement('div'); ldE.setAttribute('role', 'status'); ldE.style.cssText = 'position:fixed;left:50%;top:38%;transform:translateX(-50%);z-index:2147483000;background:rgba(17,24,39,.88);color:#fff;font-size:18px;font-weight:700;padding:12px 20px;border-radius:14px;pointer-events:none;box-shadow:0 4px 18px rgba(0,0,0,.3)'; ldE.textContent = /\.(mp3|m4a|aac|wav)(\?|$)/i.test(String(OWNMP4[cur] || '')) ? '🎧 聲音載入中…' : '⏳ 影片載入中…'; const fe = document.fullscreenElement || document.webkitFullscreenElement; (fe && fe.tagName !== 'VIDEO' ? fe : document.body).appendChild(ldE); const t9 = Date.now(); ldX = setInterval(() => { if (!v.isConnected || Date.now() - t9 > 90000) ldHide(); }, 1000); }, 500); }
    v.addEventListener('error', ldHide); v.addEventListener('pause', () => { if (!bl) ldHide(); });
    v.addEventListener('ended', () => { if (onEnd) onEnd(); });
    v.addEventListener('error', () => { if (!started) { mp4Bad.add(cur); if (onFail) onFail(); } });
    // 影片還沒載好又換了字：只有最後一次算（以前會跳回前一個字的那一段）
    let ld = 0;
    const at = (id, s0, play) => {
      const k = ++ld, go = () => { if (k !== ld) return; peek = -1; try { v.currentTime = s0; } catch (e) { /* */ } if (play) A.playVideo(); };
      if (id !== cur) { cur = id; v.addEventListener('loadedmetadata', go, { once: true }); const u = mp4Of(id); setSrc(u); if (!bl) v.load(); }
      else if (v.readyState >= 1) go(); else v.addEventListener('loadedmetadata', go, { once: true });
    };
    const A = {
      iframe: v,
      getCurrentTime: () => (bl && bl.seek != null ? bl.seek : v.currentTime),
      getPlayerState: () => (bl ? (bl.play ? 3 : 2) : v.ended ? 0 : v.paused ? 2 : 1),
      seekTo: x => { if (bl) { bl.seek = +x || 0; return; } try { v.currentTime = +x || 0; } catch (e) { /* */ } },
      playVideo: () => { ldShow(); if (bl) { bl.play = true; if (!v.getAttribute('src')) { try { v.load(); } catch (e) { /* */ } } return; }   /* RG1b_20261226 iPhone 解鎖 */ const q = v.play(); if (q && q.catch) q.catch(() => ldHide()); },
      pauseVideo: () => { ldHide(); if (bl) bl.play = false; v.pause(); },
      loadVideoById: o => { const s0 = +o.startSeconds || 0; end = o.endSeconds != null ? +o.endSeconds : null; at(o.videoId, s0, true); },
      cue: (id, s0) => { end = null; v.pause(); at(id, +s0 || 0, false); },   // B1_20261225：停在這個字的那一段，先不播
      destroy: () => { ldHide(); bl = null; try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) { /* */ } },
    };
    return Promise.resolve(A);
  }

  // 同一個位置可以輪流放 YouTube（CNN、翰林）、Vimeo（康軒）和自己的 mp4：換種類時把舊的播放器換成新的
  const kindOf = id => (isVm(id) ? 'vm' : mp4Of(id) ? 'mp4' : 'yt');
  function makePlayer(el, videoId, onEnd) {
    player = null;
    const H = { node: el, b: null, kind: '' };
    const build = id => {
      if (H.b) {
        const d = document.createElement('div'); d.id = H.node.id;
        const old = H.b; H.b = null;
        H.node.replaceWith(d); H.node = d;
        try { old.destroy && old.destroy(); } catch (e) { /* */ }
      }
      H.kind = kindOf(id);
      // 自己的檔案播不出來（沒網路以外的錯，例如被擋）：同一個位置改放 YouTube
      const fail = () => { if (H.kind === 'mp4') build(id); };
      return (H.kind === 'vm' ? vmMake(H.node, id.slice(3), onEnd) : H.kind === 'mp4' ? mp4Make(H.node, id, onEnd, fail) : ytMake(H.node, id, onEnd)).then(b => {
        if (b) { H.b = b; H.node = b.iframe || (b.getIframe && b.getIframe()) || H.node; }
        return b;
      });
    };
    const call = (m, ...a) => { if (H.b && H.b[m]) return H.b[m](...a); };
    const P = {
      seekTo: (x, k) => call('seekTo', x, k),
      playVideo: () => call('playVideo'),
      pauseVideo: () => call('pauseVideo'),
      getCurrentTime: () => (H.b ? H.b.getCurrentTime() : 0),
      getPlayerState: () => (H.b ? H.b.getPlayerState() : -1),
      cue: (id, s0) => { if (H.b && H.b.cue && kindOf(id) === 'mp4') H.b.cue(id, s0); },
      loadVideoById: o => {
        if (H.b && H.kind === kindOf(o.videoId)) return H.b.loadVideoById(o);
        build(o.videoId).then(b => { if (b) b.loadVideoById(o); });
      },
    };
    playerReady = build(videoId).then(b => { if (b) player = P; return b ? P : null; });
    return playerReady;
  }

  /* ---------- 畫面 ---------- */
  const CSS = `
  .cnr-entry { display:flex; align-items:center; gap:14px; width:100%; max-width:520px; margin:12px auto 0; padding:16px 20px;
    background:var(--card,#fff); border:2px solid var(--line,#dde2ee); border-radius:16px; text-align:left; cursor:pointer; font:inherit; color:inherit; }
  a.cnr-entry { text-decoration:none; color:inherit; box-sizing:border-box; }
  .cnr-school { position:relative; max-width:520px; margin:12px auto 0; }
  .cnr-school .cnr-entry { margin:0; }
  .cnr-entry:hover { border-color: var(--brand,#2f6fde); }
  .cnr-entry .ic { font-size:30px; }
  .cnr-entry small { display:block; color:var(--muted,#6b7385); margin-top:2px; }
  .cnr-lvf { position:relative; padding-top:56.25%; background:#000; border-radius:12px; overflow:hidden; }
  .cnr-lvf iframe, .cnr-lvf video { position:absolute; inset:0; width:100%; height:100%; border:0; }
  .cnr-lvb { display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-top:6px; } .cnr-lvb .btn, .cnr-lvb a { white-space:nowrap; }
  .cnr-help > summary { cursor:pointer; color:var(--muted, #6b7385); font-size:14px; display:inline-block; padding:2px 10px; border:1px solid var(--line, #d5dbe8); border-radius:999px; }
  .cnr-help[open] > summary { color:var(--text, #1f2430); }
  .cnr-allw > summary { cursor:pointer; font-size:17px; font-weight:600; padding:10px 12px; border:1px solid var(--line, #d5dbe8); border-radius:12px; background:var(--card, #fff); }
  .cnr-allw > summary small { color:var(--muted, #888); font-weight:400; margin-left:6px; }
  .cnr-allw[open] > summary { margin-bottom:8px; }
  .cnr-bar { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
  .cnr-tg { font:inherit; font-size:14px; font-weight:600; color:var(--muted, #6b7385); background:var(--card, #fff); border:1.5px solid var(--line, #d5dbe8); border-radius:999px; padding:3px 9px; cursor:pointer; white-space:nowrap; line-height:1.5; }
  .cnr-tg.on { color:var(--text, #1f2430); border-color:var(--text, #1f2430); }
  .cnr-bar { gap:5px; }
  .cnr-bar .pm-edit { font-size:14px; padding:3px 9px; line-height:1.5; }
  .cnr-pan { border:1px solid var(--line, #e3e6ee); border-radius:12px; padding:8px 10px; }
  .cnr-cs { display:flex; align-items:center; gap:8px; margin-top:8px; }
  .cnr-cs .btn { flex:0 0 auto; padding:10px 12px; }
  .cnr-ct { flex:1; min-width:0; text-align:center; background:var(--card, #fff); border:1px solid var(--line, #e3e6ee); border-radius:12px; padding:10px 8px; }
  .cnr-cen { font-size:23px; font-weight:600; line-height:1.45; }
  .cnr-cen .cv-k.now { background:#ffe58a; border-radius:5px; box-shadow:0 0 0 2px #ffe58a; }
  .cnr-czh { color:var(--muted, #6b7385); margin-top:4px; font-size:16px; }
  .cnr-lespick { display:flex; flex-direction:column; gap:8px; }
  .cnr-lespick select { width:100%; min-width:0; font-size:17px; padding:10px; border-radius:12px; border:1px solid var(--line, #d5dbe8); background:var(--card, #fff); }
  .cnr-rec { background:linear-gradient(135deg,#e6efff,#f3f7ff); border:1px solid #cfdcf7; border-radius:16px; padding:12px; }
  .cnr-rech { font-size:19px; font-weight:800; color:#1d3f8f; }
  .cnr-gobig { width:100%; }
  .cnr-scrbtn { width:100%; display:flex; flex-direction:column; align-items:center; gap:2px; background:#fff !important; color:var(--brand,#2f6fde) !important; border:2px solid var(--brand,#2f6fde) !important; font-weight:800; font-size:18px; padding:10px 12px; }
  .cnr-scrbtn small { font-weight:400; font-size:13px; color:var(--muted,#6b7385); }
  .cnr-scrp, .cnr-sum { background:var(--card,#fff); border:1px solid var(--line,#dde2ee); border-radius:16px; padding:12px; display:flex; flex-direction:column; gap:8px; }
  .cnr-scrh, .cnr-sumh { font-size:18px; font-weight:800; }
  .cnr-scrh small { font-weight:400; font-size:13px; color:var(--muted,#6b7385); }
  .cnr-scrg { display:grid; grid-template-columns:1.4fr 1fr 1fr; gap:8px; align-items:center; text-align:center; }
  .cnr-scrg > div { display:flex; flex-direction:column; } .cnr-scrg small { color:var(--muted,#6b7385); } .cnr-scrg b { font-size:22px; }
  .cnr-scrg .cnr-big { background:#fff6dc; border-radius:12px; padding:8px 4px; flex-direction:row; justify-content:center; align-items:baseline; gap:4px; }
  .cnr-scrg .cnr-big { white-space:nowrap; }
  /* 字放大、清楚一點（2026-12-17 使用者：參考 ChatGPT 的圖，字比較大） */
  #cnrList .small { font-size:16px; line-height:1.5; }
  #cnrList .cnr-scrbtn small, #cnrList .cnr-scrh small { font-size:15px; }
  #cnrList .cnr-scrbtn { font-size:20px; } #cnrList .cnr-scrg small { font-size:16px; }
  #cnrList .cnr-sumh, #cnrList .cnr-scrh, #cnrList .cnr-rech { font-size:21px; }
  #cnrList .cnr-st span { font-size:17px; } #cnrList .cnr-st b { font-size:19px; }
  #cnrList .cnr-g small { font-size:17px; color:#3d4558; } #cnrList .cnr-g b { font-size:18px; }
  #cnrList .cnr-batch { font-size:20px; } #cnrList .cnr-batch span { font-size:15px; }
  #cnrList .cnr-lespick select, #cnrList .cnr-goal select { font-size:18px; }
  #cnrList .btn.big { font-size:21px; }
  /* 照設計圖的排版（2026-12-17 使用者） */
  .cnr-today { background:var(--card,#fff); border:1px solid var(--line,#dde2ee); border-radius:18px; padding:14px; display:flex; flex-direction:column; gap:12px; box-shadow:0 2px 10px rgba(30,50,100,.06); }
  .cnr-today .cnr-sum { border:0; padding:0; background:none; }
  .cnr-today .cnr-goalrow { border-top:1px solid var(--line,#dde2ee); padding-top:12px; display:flex; justify-content:space-between; gap:8px; }
  .cnr-today .cnr-goalrow.cnr-gr-up { border-top:none; padding-top:0; }
  .cnr-today .cnr-goalrow { align-items:center; flex-wrap:wrap; }
  .cnr-today .cnr-goalrow .cnr-goal { flex:0 0 auto; display:inline-flex; align-items:center; gap:8px; margin:0; }
  .cnr-today .cnr-goalrow select { flex:0 0 auto; width:auto; min-width:6.5em; }
  .cnr-today .cnr-goalrow { flex-wrap:nowrap; gap:6px; }
  .cnr-today .cnr-goalrow .cnr-goal { gap:6px; white-space:nowrap; }
  .cnr-today .cnr-goalrow select { min-width:0; padding-left:8px; padding-right:4px; }
  .cnr-today .cnr-goalrow .pm-sum { order:0; margin-right:auto !important; white-space:nowrap; flex:0 0 auto; }   /* 設定練習模式放左邊（2026-12-18 使用者） */
  .cnr-today .cnr-goalrow .cnr-goal { order:3; }
  .cnr-today .cnr-goalrow .pm-edit { padding:6px 10px; font-size:15px; }
  /* 收起時也留著「練習模式：…」那一行（原本就有） */
  .cnr-today .pm-row.pm-out.fold { display:block; }
  .cnr-today .pm-row.pm-out.fold > :not(.pm-mtxt) { display:none; }
  .cnr-today .pm-row.pm-out.fold .pm-mtxt { margin:0; }
  .cnr-today .pm-mlab { display:none; }
  .cnr-tupack { display:flex; flex-direction:column; align-items:stretch; gap:4px; margin:6px 0 10px; }
  .cnr-tupack[hidden] { display:none; } .cnr-tupack select { width:100%; font-size:17px; }
  @media (max-width:480px) { .cnr-tabs { gap:5px; } .cnr-tabs .btn { flex:1 1 0; min-width:0; white-space:nowrap; font-size:16px !important; padding-left:2px !important; padding-right:2px !important; } .cnr-tabs .btn[data-tab="today"] { flex-grow:1.4; } .cnr-tabs .cnr-ib { min-width:36px; } }
  .novel-wrap { grid-column:1 / -1; width:100%; max-width:1100px; margin:0 auto; }   /* 影片清單是格子排：小說要占滿整排（2026-12-17 電腦上太窄） */
  .novel-wrap { position:relative; }
  .novel-wrap:not(.novel-full) .novel-fs { display:none !important; }   /* 2026-12-19 使用者：小說下面那顆全螢幕不要了，用小說裡面自己的全螢幕；蓋滿畫面時右上角「✕ 結束全螢幕」還在 */
  .novel-fs { display:block; margin:0 0 6px auto; border:1px solid #c9d3e6; border-radius:999px; padding:5px 14px; font-size:15px; font-weight:700; background:#fff; color:#2f62d0; cursor:pointer; }
  .novel-wrap.novel-full { position:fixed; inset:0; z-index:9000; background:#f4f6fb; }
  .novel-wrap.novel-full #novelFrame { height:100%; min-height:0; border-radius:0; }
  .novel-wrap.novel-full .novel-fs { position:fixed; right:12px; top:calc(10px + env(safe-area-inset-top)); left:auto; bottom:auto; margin:0; z-index:9001; background:rgba(20,24,40,.82); color:#fff; border:0; padding:11px 18px; font-size:17px; font-weight:700; border-radius:22px; box-shadow:0 4px 14px rgba(0,0,0,.3); touch-action:none; user-select:none; -webkit-user-select:none; }   /* 右上角、略大（2026-12-18 使用者）；可以拖（2026-12-19） */
  body.novel-on { overflow:hidden; }
  #novelFrame { width:100%; height:calc(100vh - 120px); min-height:520px; border:0; border-radius:16px; background:#f4f6fb; display:block; }
  @media (max-width:600px) { #novelFrame { height:calc(100vh - 90px); border-radius:0; } }
  .cnr-today .cnr-sumh.has-goal { display:flex; align-items:center; justify-content:space-between; gap:8px; }
  .cnr-today .cnr-sumh .cnr-goal { display:inline-flex; align-items:center; gap:6px; margin:0; white-space:nowrap; font-size:16px; font-weight:400; color:var(--muted,#6b7385); }
  .cnr-today .cnr-sumh .cnr-goal select { width:auto; min-width:0; padding:6px 4px 6px 8px; font-size:17px; }   /* 只留順序，不寫「練習模式：」（2026-12-17 使用者） */
  .cnr-today #cnrGo, .cnr-today #cnrTopUp, .cnr-today #cnrToNew { width:100%; }
  .cnr-st > div { flex-direction:row; flex-wrap:nowrap; white-space:nowrap; } .cnr-st b { font-size:18px !important; }
  @media (max-width:420px) { .cnr-st > div { flex-direction:column; align-items:flex-start; gap:2px; } }
  #cnrBar .cnr-tg { border:0 !important; background:none !important; }
  .cnr-st { border-radius:12px !important; background:#fafbfe; } .cnr-sumh { font-weight:800 !important; }
  .cnr-today .cnr-sum { box-shadow:none !important; }
  .cnr-foot { margin-top:4px; } .cnr-foot p { font-size:15px !important; }
  #cnrList .cnr-batch { border-left:5px solid #f0b400; padding-left:10px; margin-top:18px; font-weight:800; }
  #cnrList .cnr-batch span { display:block; margin:2px 0 0; }
  #cnrList .cnr-g { border-radius:16px; padding:12px 14px; box-shadow:0 2px 8px rgba(30,50,100,.05); }
  #cnrBar .cnr-tg, #cnrList .cnr-modes .btn { box-shadow:none; }
  .cnr-sum, .cnr-scrp, label.cnr-goal.cnr-deck, .cnr-rec { box-shadow:0 2px 10px rgba(30,50,100,.06); }
  #cnrList .btn.big, #cnrList .cnr-gobig { padding:14px 12px; border-radius:14px; }
  .cnr-scrbtn { border-radius:14px !important; padding:12px !important; }
  label.cnr-goal.cnr-deck { display:flex; align-items:stretch; width:100%; box-sizing:border-box; white-space:normal; text-align:left; color:inherit; }
  .cnr-scrg .cnr-big b { font-size:28px; color:#1d3f8f; }
  .cnr-sumh { border-left:5px solid #f0b400; padding-left:8px; }
  .cnr-sumg { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
  .cnr-st { border:1px solid var(--line,#dde2ee); border-radius:12px; padding:8px 10px; display:flex; flex-direction:column; gap:6px; }
  .cnr-st > div { display:flex; justify-content:space-between; align-items:baseline; gap:4px; flex-wrap:wrap; } .cnr-st span { font-weight:700; } .cnr-st b { font-size:16px; }
  .cnr-st i { display:block; height:8px; border-radius:99px; background:#e6e9f0; overflow:hidden; } .cnr-st u { display:block; height:100%; background:var(--brand,#2f6fde); border-radius:99px; }
  #cnrTopUp { width:100%; background:#fff !important; color:var(--brand,#2f6fde) !important; border:2px solid var(--brand,#2f6fde) !important; font-weight:800; }
  .cnr-les { border:1px solid var(--line, #e3e6ee); border-radius:12px; padding:6px 10px; margin:0 0 8px; }
  .cnr-les > summary { cursor:pointer; padding:6px 0; }
  .cnr-les > summary small { color:var(--muted, #888); margin-left:6px; }
  .cnr-les > .cnr-groups { margin:6px 0 8px; }
  .cnr-groups { display:grid; grid-template-columns:repeat(auto-fill,minmax(230px,1fr)); gap:10px; }
  .cnr-skd { margin-top:8px; } .cnr-skd summary { cursor:pointer; color:var(--muted,#6b7385); }
  .cnr-skl { display:flex; flex-wrap:wrap; gap:6px; }
  .cnr-skw { font:inherit; font-size:15px; border:1.5px solid var(--line,#d5dbe8); background:var(--card,#fff); border-radius:999px; padding:3px 10px; cursor:pointer; color:inherit; }
  .cnr-gc { position:relative; padding-right:56px !important; }
  .cnr-cut { position:absolute; top:8px; right:8px; font-size:18px; line-height:1; padding:6px 9px; border-radius:999px; border:1px solid var(--line,#dde2ee); background:var(--bg,#f4f6fb); color:var(--muted,#6b7385); }
  .cnr-cut:hover { border-color:#e06c75; color:#e06c75; }
  .cnr-cut::after, .cnr-more::after { content:''; position:absolute; inset:-3px -9px; }   /* 手指比較好按：外觀不變，點得到的範圍變大 */
  .cnr-g { text-align:left; padding:12px 14px; border-radius:12px; border:2px solid var(--line,#dde2ee); background:var(--card,#fff); cursor:pointer; font:inherit; color:inherit; }
  .cnr-g.done { background:var(--good-bg,#e3f6ea); border-color:transparent; }
  .cnr-g small { display:block; color:var(--muted,#6b7385); margin-top:4px; line-height:1.45; font-size:15px; }
  .cnr-batch { margin:14px 0 6px; font-weight:600; }
  .cnr-tabs { display:flex; gap:8px; }
  .cnr-tabs .cnr-ib { flex:none; border:1px solid var(--line,#dde2ee); background:var(--card,#fff); border-radius:10px; padding:0 9px; font-size:16px; cursor:pointer; }
  .cnr-tabs .cnr-ib.on { background:#eef4ff; border-color:var(--brand,#2f6fde); }
  .cnr-ihelp { text-align:right; margin:-6px 0 0; } .cnr-ib2 { border:0; background:none; color:var(--muted,#8a94a6); font-size:12px; padding:2px 4px; cursor:pointer; } .cnr-ib2.on { color:var(--brand,#2f6fde); }
  .cnr-flash { animation:cnrFlash 1.1s ease-in-out 2; border-radius:8px; }
  @keyframes cnrFlash { 0%, 100% { background:transparent; } 50% { background:#fff3b0; } }
  .cnr-modes { font-size:17px; }
  .cnr-tag.src { background:#fff6db; color:#8a6400; }
  .dk-all details { border:1px solid var(--line,#dde2ee); border-radius:10px; margin:6px 0; background:var(--card,#fff); }
  .dk-all summary { padding:10px 12px; font-weight:600; cursor:pointer; font-size:17px; }
  .dk-all summary small { font-weight:400; color:var(--muted,#6b7385); margin-left:6px; }
  .dk-ws { display:flex; flex-wrap:wrap; gap:6px; padding:0 10px 10px; }
  .dk-w { padding:5px 9px; border-radius:8px; background:#f3f5fa; cursor:pointer; font-size:16px; }
  .dk-w small { display:block; font-size:12px; color:var(--muted,#6b7385); }
  .dk-w.in { background:#e3f6ea; }
  .dk-w.kn { opacity:.55; }
  .cv-code { display:flex; gap:6px; margin-top:8px; }
  .cv-code input { flex:1; min-width:0; font:inherit; font-size:20px; letter-spacing:2px; padding:8px 10px; border:2px solid var(--line,#dde2ee); border-radius:10px; text-transform:uppercase; }
  .cv-card { display:flex; flex-direction:column; gap:6px; }
  .cv-card img { width:100%; aspect-ratio:16/9; object-fit:cover; border-radius:8px; background:#000; }
  .cv-card b { font-size:16px; line-height:1.35; }
  .cv-play { max-width:820px; }
  .cv-cap, .cv-fs { display:none; }
  .cv-fsok .cv-fs { display:block; position:absolute; right:8px; top:8px; z-index:7; border:0; border-radius:10px; background:rgba(0,0,0,.55); color:#fff; font-size:18px; width:38px; height:34px; cursor:pointer; }
  .cv-vid:fullscreen { border-radius:0; aspect-ratio:auto; width:100vw; height:100vh; }
  .cv-vid:fullscreen .cv-cap { display:none; position:absolute; left:50%; bottom:56px; transform:translateX(-50%); z-index:6; width:min(92%,900px); background:rgba(10,14,28,.78); color:#fff; border-radius:14px; padding:8px 14px; text-align:center; }
  .cv-vid:fullscreen .cv-cap .cv-en { font-size:24px; line-height:1.4; } .cv-vid:fullscreen .cv-cap .cv-zh { font-size:17px; color:#dfe6f5; }
  .cv-vid:fullscreen .cv-cap .cv-pop { color:var(--ink,#1d2433); text-align:left; }
  @media (orientation:landscape) and (max-height:520px) {
    body:has(.cv-play) #topbar { display:none; }
    main:has(.cv-play) { max-width:none; padding:6px max(10px, env(safe-area-inset-right)) 6px max(10px, env(safe-area-inset-left)); }
    .card.cv-play { max-width:none; margin:0; padding:8px 10px; display:grid; grid-template-columns:58% 1fr; grid-template-rows:auto auto auto 1fr; column-gap:12px; height:calc(100dvh - 12px); box-sizing:border-box; }
    .cv-play > .cnr-vid.cv-vid { grid-column:1; grid-row:1 / span 3; position:relative; top:auto; align-self:center; margin:0; }
    .cv-play > .cnr-back, .cv-play > .cv-top, .cv-play > .cv-bar, .cv-play > .cv-sents { grid-column:2; }
    .card.cv-play { grid-template-rows:auto auto 1fr; }
    .cv-play > .cnr-back { margin:0; justify-self:start; grid-row:1; align-self:center; }
    .cv-play > .cv-top { font-size:15px; margin:2px 0; grid-row:2; }
    .cv-play > .cv-bar { font-size:12px; margin:0; grid-row:1; justify-self:end; gap:8px; flex-wrap:nowrap; }   /* 捲動／中文／字幕大小擠到右上，和「← 清單」同一行 */
    .cv-play > .cv-bar #cvCnt { display:none; }
    .cv-play > .cv-bar .cv-fsz input[type=range] { width:64px; }
    .cv-play > .cv-sents { grid-row:3; }
    .cv-play .cv-lx { display:none; }
    .cv-play > .cv-sents { overflow-y:auto; min-height:0; overscroll-behavior:contain; }
    .cnr-lvf { max-width:calc((100dvh - 40px) * 16 / 9); margin:0 auto; }
    .cv-play .cv-en { font-size:calc(20px * var(--cvs, 1)); } .cv-play .cv-zh { font-size:calc(16px * var(--cvs, 1)); }
  }
  .cv-chips { display:flex; flex-wrap:wrap; gap:6px; margin:2px 0; }
  .cv-vrow { display:flex; align-items:center; gap:8px; margin:4px 0 8px; }
  .cv-ver { flex:none; font:inherit; font-size:15px; font-weight:700; padding:8px 6px; border:1px solid #cfd6e4; border-radius:10px; background:#fff; color:inherit; }
  .cv-grades { display:flex; gap:4px; flex:1; min-width:0; }
  .cv-gb { flex:1 1 0; min-width:0; font:inherit; font-size:15px; font-weight:700; padding:8px 0; border:1px solid #cfd6e4; border-radius:10px; background:#fff; color:inherit; cursor:pointer; white-space:nowrap; }
  .cv-gb.on { background:#2f6fe4; border-color:#2f6fe4; color:#fff; }
  .cv-lessons { display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:12px; }
  .cv-les { display:flex; flex-direction:column; gap:6px; }
  .cv-parts { display:flex; flex-wrap:wrap; gap:6px; }
  .cv-parts .btn { font-size:13px; }
  .cv-top { font-weight:700; font-size:17px; margin:2px 0 6px; line-height:1.35; }
  .cnr-vid.cv-vid { position:sticky; top:56px; z-index:4; margin-top:0; }
  .cv-end { position:absolute; inset:0; z-index:6; background:rgba(12,18,36,.88); display:flex; flex-direction:column; justify-content:center; align-items:center; gap:10px; padding:10px; border-radius:inherit; }
  .cv-end[hidden] { display:none; }
  .cv-end button { border:0; border-radius:16px; cursor:pointer; font:inherit; font-weight:700; display:flex; flex-direction:column; align-items:center; gap:2px; }
  .cv-end small { font-weight:400; font-size:13px; opacity:.85; }
  .cv-end-main { background:#2f6fe4; color:#fff; font-size:22px !important; padding:14px 26px; width:min(92%,420px); box-shadow:0 4px 18px rgba(47,111,228,.5); }
  .cv-end-row { display:flex; gap:10px; width:min(92%,420px); }
  .cv-end-row button { flex:1; background:#fff; color:#1d2433; font-size:17px; padding:10px 8px; }
  @media (max-width:480px) { .cv-end-main { font-size:18px !important; padding:10px 14px; } .cv-end-row button { font-size:15px; padding:8px 6px; } .cv-end small { font-size:12px; } }
  .cv-bar { display:flex; gap:14px; align-items:center; font-size:15px; margin:8px 0 4px; flex-wrap:wrap; }
  .cv-bar label { display:inline-flex; gap:4px; align-items:center; }
  .cv-fsz { font-size:12px; } .cv-fsz b { font-size:17px; font-weight:600; } .cv-fsz input[type=range] { width:96px; margin:0 2px; }
  .cv-fsr { font:inherit; font-size:12px; border:1px solid var(--line,#d5dae3); background:transparent; color:var(--muted,#6b7385); border-radius:8px; padding:1px 7px; margin-left:4px; cursor:pointer; }
  .cv-sents { display:flex; flex-direction:column; gap:2px; }
  .cv-s { position:relative; display:flex; gap:8px; align-items:flex-start; padding:8px 6px; border-radius:10px; }
  .cv-s.on { background:#fff6d6; }
  .cv-play-btn { flex:none; border:1px solid var(--line,#dde2ee); background:var(--card,#fff); color:var(--brand,#2f6fde); border-radius:999px; width:30px; height:30px; font-size:12px; cursor:pointer; margin-top:2px; }
  .cv-en { font-size:calc(23px * var(--cvs, 1)); line-height:1.5; }
  .cv-zh { font-size:calc(18px * var(--cvs, 1)); color:var(--muted,#6b7385); margin-top:2px; }
  .cv-sents.nozh .cv-zh { display:none; }
  .cv-w { cursor:pointer; border-radius:4px; }
  .cv-k { border-radius:4px; transition:background .08s; }
  .cv-k.now { background:#ffd84d; box-shadow:0 0 0 2px #ffd84d; }
  .cv-w:hover { background:#e8f0ff; }
  .cv-w.hard { border-bottom:2px dotted #e0a800; }
  .cv-w.mine { border-bottom:2px solid #36b37e; }
  .cv-w.hard, .cv-w.mine, .cv-w.les, .cv-lesw { font-weight:700; }
  .cv-w.les:not(.mine) { border-bottom:2px solid #6c8ee0; }   /* 列為單字的、選過的生字：粗體，比較明顯（2026-12-14 使用者） */
  .cv-s { flex-wrap:wrap; }
  .cv-s > div { flex:1; min-width:0; }
  .cv-s > .cv-pop { flex:0 0 calc(100% - 38px); margin:6px 0 0 38px; }
  .cv-pop .btn { white-space:nowrap; }
  .cv-pop .cnr-pop-b { flex-wrap:wrap; }
  .cv-gl { background:#eef8ef; border-radius:6px; padding:3px 6px; margin:4px 0; font-size:15px; }
  .cnr-deck { font-size:19px; font-weight:800; color:inherit; display:flex; flex-direction:column; align-items:stretch; gap:6px; background:var(--card,#fff); border:1px solid var(--line,#dde2ee); border-radius:16px; padding:12px; text-align:left; }
  .cnr-deck select { font-size:19px !important; padding:9px 10px !important; width:100%; min-width:0; border-radius:10px !important; margin-left:0 !important; font-weight:400; }
  .cnr-steps { display:flex; align-items:center; gap:6px; margin:0 0 6px; }
  .cnr-steps > .btn { padding:6px 9px; font-size:14px; white-space:nowrap; }
  .cnr-sl { display:flex; gap:3px; flex:1; min-width:0; flex-wrap:nowrap; justify-content:center; }
  .cnr-st { flex:0 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; border:1px solid var(--line,#dde2ee); background:var(--card,#fff); color:var(--muted,#6b7385); border-radius:999px; padding:5px 5px; font:inherit; font-size:13px; letter-spacing:-0.3px; cursor:pointer; }
  .cnr-st.on { flex:0 0 auto; }
  .cnr-gm { display:inline-flex; flex:0 0 auto; border:1px solid var(--line,#dde2ee); border-radius:999px; overflow:hidden; margin-right:6px; vertical-align:middle; }
  .cnr-gm button { border:0; background:var(--card,#fff); color:var(--muted,#6b7385); font:inherit; font-size:13px; padding:4px 9px; cursor:pointer; }
  .cnr-gm button.on { background:#2f6fde; color:#fff; font-weight:700; }
  body:has(#cnrPrac .pr-tools) #toast { top:max(64px, calc(env(safe-area-inset-top) + 56px)); bottom:auto; pointer-events:none; }   /* 練習中：提示放上面、不擋按鈕（2026-12-23） */
  .cnr-rbox { display:flex; justify-content:flex-end; margin:8px 0 6px; } .cnr-rbox:empty { display:none; }
  .cnr-rate.cnr-rate-fl { position:absolute; right:0; z-index:2; margin:0; }
  .cnr-rate { flex:0 0 auto; margin-left:auto; font:inherit; font-size:13px; padding:4px 2px; border:1px solid var(--line,#dde2ee); border-radius:999px; background:var(--card,#fff); color:inherit; }
  .cnr-st.done { color:inherit; border-color:#9cc3a0; background:#eef8ef; }
  .cnr-st.on { background:var(--brand,#2f6fde); border-color:var(--brand,#2f6fde); color:#fff; font-weight:600; }
  .cnr-fix { background:var(--card,#fff); border-radius:16px; padding:16px; max-width:360px; width:calc(100% - 32px); }
  .cnr-fix-t { font-size:20px; font-weight:700; margin-bottom:10px; }
  .cnr-fix-r { display:flex; gap:8px; justify-content:center; margin:8px 0; flex-wrap:wrap; }
  .cnr-zhed { border:none; background:none; cursor:pointer; font-size:16px; padding:0 2px; opacity:.6; }
  .cnr-topup { border-color:#e0a800 !important; }
  .cnr-dlg { position:fixed; inset:0; background:rgba(20,24,34,.45); display:flex; align-items:center; justify-content:center; z-index:300; }
  .cnr-dbox { background:var(--card,#fff); color:inherit; border-radius:14px; padding:16px 18px; width:min(520px,94vw); box-shadow:0 10px 40px rgba(0,0,0,.25); }
  .cnr-dt { font-size:19px; font-weight:700; margin-bottom:8px; }
  .cnr-warn { background:#fff6e6; border:1px solid #f3d19c; border-radius:10px; padding:8px 10px; font-size:14px; color:#8a5a00; }
  .cnr-drow { display:flex; gap:8px; align-items:center; padding:8px; border:1px solid var(--line,#dde2ee); border-radius:10px; margin:6px 0; }
  .cnr-dbtn { display:flex; gap:8px; justify-content:flex-end; margin-top:12px; }
  .cnr-scr { text-align:center; }
  .cnr-sh { display:flex; justify-content:space-between; gap:8px; align-items:center; text-align:left; }
  .cnr-sw { font-size:38px; font-weight:700; margin:20px 0 4px; word-break:break-word; }
  .cnr-skk { font-size:18px; min-height:24px; }
  .cnr-szh { min-height:22px; margin-top:6px; font-size:16px; }
  .cnr-sb { display:flex; gap:12px; justify-content:center; margin-top:14px; }
  .cnr-sb .btn { font-size:18px; padding:12px 22px; min-width:120px; }
  .cnr-sf { display:flex; gap:6px; align-items:center; margin-top:14px; flex-wrap:wrap; }
  .growth-btn { margin-left:auto; border:1px solid var(--line,#dde2ee); background:var(--card,#fff); border-radius:10px; padding:5px 7px; cursor:pointer; line-height:0; }
  .cnr-play.prac > :not(#cnrPrac):not(.cnr-back):not(.cnr-steps):not(.cnr-hd) { display:none !important; }
  .cnr-play.prac #cnrWord { display:block !important; height:0; overflow:hidden; margin:0; }
  .cnr-goal { font-size:17px; color:var(--muted,#6b7385); display:inline-flex; align-items:center; white-space:nowrap; }   /* 「每天背新字」不要斷成兩行（2026-12-15） */
  .cnr-goal select { font:inherit; font-size:17px; padding:7px 8px; border-radius:8px; margin-left:4px; }
  .cnr-tabs .btn { flex:1; }
  .cnr-tag { display:inline-block; font-size:12px; font-weight:500; padding:1px 8px; border-radius:99px; margin-left:6px; background:#fff3d6; color:#8a5a00; vertical-align:middle; }
  .cnr-tag.ok { background:#d8f3e3; color:#18794e; }
  .cnr-tag.new { background:#e6eefc; color:#2f5fb3; }
  .cnr-batch span { font-weight:400; color:var(--muted,#6b7385); font-size:13px; margin-left:6px; }
  .cnr-play { max-width:720px; margin:0 auto; }
  .cnr-play .ex-en { font-size:22px; line-height:1.5; } .cnr-play .ex-zh { font-size:17px; }   /* 閃卡例句放大，方便閱讀 */
  /* ← 回列表（左）・第幾天第幾組（中）・4 / 10（右）排在同一排 */
  .cnr-hd { display:grid; grid-template-columns:1fr auto 1fr; align-items:center; gap:6px; margin:0 0 6px; }
  .cnr-hd .cnr-back { margin:0; justify-self:start; white-space:nowrap; }
  .cnr-hd #cnrName { color:var(--muted,#6b7385); font-size:14px; text-align:center; white-space:nowrap; }
  .cnr-hd { grid-template-columns:auto 1fr auto; }
  .cnr-trk { display:block; padding:0 14px; min-width:60px; }
  .cnr-tl { position:relative; display:block; height:6px; border:1.5px solid #c9cfdb; border-radius:4px; margin:10px 0; }
  .cnr-tf { position:absolute; left:0; top:0; bottom:0; background:#3dbb74; border-radius:3px; transition:width .4s; }
  .cnr-tt { position:absolute; top:50%; transform:translate(-50%,-62%) scaleX(-1); font-size:20px; line-height:1; transition:left .4s; }
  .cnr-hr { justify-self:end; display:flex; align-items:center; gap:6px; white-space:nowrap; }
  .cnr-hd .cnr-nxg { margin:0; }
  .cnr-hd #cnrProg { color:var(--muted,#6b7385); font-size:14px; justify-self:end; white-space:nowrap; }
  .cnr-top { display:flex; justify-content:space-between; color:var(--muted,#6b7385); font-size:14px; margin-bottom:6px; }
  .cnr-word { font-size:44px; font-weight:700; text-align:center; letter-spacing:.5px; }
  .cnr-word .ch { display:inline-block; border-radius:6px; transition:transform .08s, color .08s, background .08s; }
  .cnr-word .ch.sp { width:.35em; }
  .cnr-word .ch.on { color:#fff !important; background:#ffb020; transform:scale(1.18); }   /* 拼字：亮黃跳動（和冒險版單字王一樣） */
  .cnr-word.say .ch { color:#e8590c; }
  .cnr-kk { text-align:center; color:var(--muted,#6b7385); font-size:20px; }
  .cnr-zh { text-align:center; font-size:24px; margin-top:4px; }
  .cnr-vid { position:relative; width:100%; aspect-ratio:16/9; margin-top:12px; background:#000; border-radius:12px; overflow:hidden; }
  .cnr-vid iframe, .cnr-vid > div { position:absolute; inset:0; width:100%; height:100%; }
  .cnr-vid.off { display:none; }
  .cnr-hint { text-align:center; color:var(--warn,#d98a00); font-size:14px; min-height:20px; margin-top:6px; }
  .cnr-play .ex-en mark { background:#ffe58a; color:inherit; border-radius:4px; padding:0 2px; }
  .cnr-pos { font-size:.65em; color:var(--muted,#8a93a6); margin-left:4px; }
  .cnr-back { align-self:flex-start; background:none; border:0; padding:4px 0; margin:0 0 6px; font-size:15px; color:var(--accent,#2f6fe0); cursor:pointer; }
  .cnr-t.now { background:#ffe58a; border-radius:4px; box-shadow:0 0 0 2px #ffe58a; }
  .cnr-k { text-decoration:underline dashed #8aa4d6; text-decoration-thickness:1.5px; text-underline-offset:4px; cursor:pointer; }
  .cnr-k.cnr-kb { text-decoration:none; }
  .pr-ex .cnr-pop { font-size:16px; line-height:1.5; }
  .pr-ex .cnr-pop b { background:none; padding:0; }
  .cnr-pop { margin-top:8px; padding:10px 12px; border-radius:10px; background:var(--card,#fff); border:1px solid var(--line,#dde2ee); box-shadow:0 6px 18px rgba(0,0,0,.12); }
  .cnr-pop-b { display:flex; gap:8px; margin-top:6px; }
  .cnr-ctl { display:flex; justify-content:center; gap:8px; margin-top:12px; flex-wrap:wrap; }
  #cnrToNew { font-size:14px; font-weight:400; padding:8px 12px; }
  .cnr-play .cnr-zh { font-size:24px; }
  @media (max-width:350px) { .cnr-tabs .btn { font-size:16px !important; } }
  /* 手機直式：字卡、例句、按鈕縮到一個畫面放得下，控制鈕固定在下面 */
  @media (max-width:520px) {
    #cnrList { gap:10px; }
    .cnr-tabs .btn { flex:1 1 auto; padding:10px 4px; font-size:19px; white-space:nowrap; letter-spacing:-.5px; }   /* 字放大一點（2026-12-15 使用者）；按鈕寬度照字數分 */
    .cnr-tabs { gap:5px; }
    .cnr-groups { grid-template-columns:1fr; gap:8px; }
    .cnr-g { padding:10px 12px; }
    .cnr-play.card { padding:12px 14px 0; }
    .cnr-play .cnr-word { font-size:34px; }
    .cnr-play .cnr-kk { font-size:16px; }
    .cnr-play .cnr-zh { font-size:20px; }
    .cnr-play .ex { margin-top:8px; padding:8px 10px; }
    .cnr-play .ex-en { font-size:18px; line-height:1.45; }
    .cnr-play .ex-zh { font-size:14px; }
    .cnr-vid { margin-top:8px; }
    .cnr-ctl { position:sticky; bottom:0; flex-wrap:nowrap; gap:6px; margin:10px -14px 0; padding:8px 10px calc(8px + env(safe-area-inset-bottom)); background:var(--card,#fff); border-top:1px solid var(--line,#dde2ee); z-index:5; }
    .cnr-ctl .btn { flex:1; min-width:0; padding:9px 2px; font-size:14px; white-space:nowrap; }
  }
  @media (max-width:700px) { .cnr-word { font-size:36px; } .cnr-zh { font-size:20px; } .cnr-entry { padding:14px 16px; } }
  /* 電腦開：整張卡一個畫面放得下。影片照剩下的高度縮（寬度跟著 16:9），上下間隔縮小 */
  @media (min-width:760px) {
    .cnr-play { max-width:860px; }
    .cnr-play.card { padding-top:10px; padding-bottom:10px; }
    .cnr-hd { margin-bottom:2px; }
    .cnr-tl { margin:6px 0; }
    .cnr-play .cnr-word { line-height:1.15; }
    .cnr-play .ex { margin-top:6px; }
    .cnr-play:not(.cv-play) .cnr-vid { width:min(100%, max(320px, calc((100vh - var(--cnr-used, 520px)) * 16 / 9))); margin:8px auto 0; }
    .cnr-hint:empty { min-height:0; margin:0; }
    .cnr-ctl { margin-top:8px; }
  }
  /* 手機橫拿：背單字（閃卡、測驗題）一個畫面放得下；直的不變（2026-12-14 使用者） */
  /* 手機直拿：閃卡下面空間很多，上面的 ①②③ 和例句（中英文）放大（2026-12-15 使用者） */
  @media (orientation:portrait) and (max-width:600px) {
    .cnr-steps { margin:2px 0 10px; flex-wrap:wrap; }
    .cnr-sl { flex-wrap:wrap; justify-content:flex-start; gap:6px; }
    .cnr-st { font-size:16px; padding:8px 10px; flex:0 0 auto; overflow:visible; }   /* 每一步都寫完整（放不下就換行） */
    .cnr-play:not(.cv-play) .cnr-word { font-size:44px; }
    .cnr-play:not(.cv-play) .cnr-kk { font-size:19px; }
    .cnr-play:not(.cv-play) .cnr-zh { font-size:22px; }
    .cnr-play .cnr-ctl .btn { font-size:17px; padding:13px 2px; white-space:nowrap; }
    .cnr-rate { font-size:16px; padding:7px 4px; }
    .cnr-play .ex { padding:12px 14px; }
    .cnr-play .ex-en { font-size:22px; line-height:1.5; }
    .cnr-play .ex-zh { font-size:18px; line-height:1.5; margin-top:4px; }
  }
  @media (orientation:landscape) and (max-height:520px) {
    body:has(.cnr-play:not(.cv-play)) #topbar { display:none; }
    main:has(.cnr-play:not(.cv-play)) { padding:4px max(10px, env(safe-area-inset-right)) 4px max(10px, env(safe-area-inset-left)); }
    .card.cnr-play:not(.cv-play) { max-width:none; margin:0; padding:6px 14px; }
    .cnr-play .cnr-hd { margin:0; }
    .cnr-play .cnr-tl { margin:2px 0; }
    .cnr-play .cnr-steps { margin:0 0 2px; }
    .cnr-play .cnr-word { font-size:30px; line-height:1.1; }
    .cnr-play .cnr-kk { font-size:15px; }
    .cnr-play .cnr-zh { font-size:18px; margin-top:0; }
    .cnr-play .ex { margin-top:4px; padding:4px 10px; }
    .cnr-play .ex-en { font-size:17px; line-height:1.35; }
    .cnr-play .ex-zh { font-size:13px; }
    .cnr-play:not(.cv-play) .cnr-vid { width:min(100%, max(200px, calc((100dvh - 210px) * 16 / 9))); margin:4px auto 0; }
    .cnr-play .cnr-hint:empty { min-height:0; margin:0; }
    .cnr-play .cnr-ctl { position:static; margin:4px 0 0; padding:0; border-top:0; flex-wrap:nowrap; }
    .cnr-play .cnr-ctl .btn { flex:0 1 auto; padding:6px 14px; font-size:14px; }
    .cnr-play .pr-head { margin-bottom:2px; font-size:12px; }
    .cnr-play .pr-word { font-size:28px; margin:0; }
    .cnr-play .pr-ph { font-size:14px; }
    .cnr-play .pr-ex { font-size:15px; line-height:1.35; margin:2px auto 0; }
    .cnr-play .pr-hint { font-size:12px; margin:2px 0; }
    .cnr-play .pr-bigzh { font-size:20px; margin:2px 0 0; }
    .cnr-play .pr-opts { grid-template-columns:repeat(4,minmax(0,1fr)); max-width:none; gap:6px; margin:6px auto 4px; }
    .cnr-play .pr-opts button { font-size:16px !important; padding:8px 6px !important; }
    .cnr-play .pr-rv { margin-top:2px; font-size:16px; }
    .cnr-play .pr-blanks { font-size:30px; margin:2px 0; }
    .cnr-play .pr-letters { margin:4px 0; }
    .cnr-play .pr-letters button { padding:6px 14px; }
    .cnr-play .pr-tools { margin-top:4px; gap:6px; }
    .cnr-play .pr-tools button { padding:5px 10px; font-size:13px; }
  }`;
  function css() {
    if (document.getElementById('cnrCss')) return;
    const st = document.createElement('style'); st.id = 'cnrCss'; st.textContent = CSS; document.head.appendChild(st);
  }

  // 單字術-影音互動（國高中專用）：放在 Cloudflare Pages（同一個分頁打開）
  const SCHOOL_URL = 'https://wordshu.pages.dev/';
  function entryHtml() {
    css();
    // 卡片裡最下面「國高中生登入」：到新網站，用這台記得的小孩代號直接進去（家長在「我的小孩」設定過）
    const school = OWN ? '' : `<div class="cnr-school"><a class="cnr-entry" id="cnrSchool" href="${SCHOOL_URL}"><span class="ic">🎓</span>
      <span><b>看影片學單字（國高中專用）</b><small>單字術-影音互動：看原創動畫「皮皮與微光城」學課本單字</small></span></a>
      </div><div id="kidsBox"></div>`;
    if (!words().length) return school;
    return `<button class="cnr-entry" id="cnrEntry"><span class="ic">🎬</span>
      <span><b>看影片學單字</b><small>影片選字＋今日任務＋單字庫：每個字念兩次，再播影片原句</small></span></button>` + school;
  }
  function bindEntry() {
    const b = document.getElementById('cnrEntry');
    if (b) b.onclick = () => { Speech.unlock(); enter(); };
    // 到單字術：帶上現在是大人還是小孩（不帶代號密碼），那邊直接打開練習頁（2026-12-16 使用者）
    const sc = document.getElementById('cnrSchool');
    if (sc) sc.href = SCHOOL_URL + (window.Sync && Sync.kid ? '#go-kid' : '#go-adult');
    if (window.Sync && Sync.mountKids) Sync.mountKids(document.getElementById('kidsBox'));   // 家長的「我的小孩」（只有冒險版會出現）
  }

  let run = null;   // 正在播的那一組 { tok, ... }
  // 鍵盤（和電腦版一樣）：← 上一個、→ 下一個、空白鍵 暫停／繼續；在打字或做題目時不管（2026-12-14 使用者）
  document.addEventListener('keydown', e => {
    if (!run || e.ctrlKey || e.metaKey || e.altKey || !document.getElementById('cnrPrev')) return;
    if (window.Practice && Practice.active) return;
    const t = e.target; if (t && (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || t.isContentEditable)) return;
    if (document.querySelector('.cnr-pop, .cnr-modal')) return;
    const id = { ArrowLeft: 'cnrPrev', ArrowRight: 'cnrNext', ' ': 'cnrPause' }[e.key];
    if (!id) return;
    e.preventDefault(); document.getElementById(id).click();
  });
  let tok = 0;
  function stopRun() { if (window.ExamMini && ExamMini.stop) { _gxTok++; try { ExamMini.stop(); } catch (e) { /* */ } } try { if (run && run.settle) run.settle(); } catch (e) { /* */ } tok++; run = null; curRate = 1; try { if (curAudio) curAudio.pause(); } catch (e) { /* */ } if (window.Practice) Practice.stop(); try { Speech.stop(); } catch (e) { /* */ } try { player && player.pauseVideo(); } catch (e) { /* */ } }

  /* ---------- 看影片學生字：電腦版「🌐 發佈到網站」的影片（字幕、查字資料用代號的密碼加密，只有登入這個代號打得開） ---------- */
  const enc8 = t => new TextEncoder().encode(t);
  let cvKeyP = null, cvKeyAcc = '';
  function cvAcc() { try { const a = JSON.parse(localStorage.getItem('jhvocab-sync') || '{}'); return a.id && a.pw ? a : null; } catch (e) { return null; } }
  function cvKey(acc) {
    if (cvKeyP && cvKeyAcc === acc.id + '\n' + acc.pw) return cvKeyP;
    cvKeyAcc = acc.id + '\n' + acc.pw;
    cvKeyP = (async () => {
      const base = await crypto.subtle.importKey('raw', enc8(acc.pw), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc8('cnnvid:' + acc.id), iterations: 100000 }, base, 256);
      return crypto.subtle.importKey('raw', bits, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    })();
    return cvKeyP;
  }
  // 和 tools/sync_cnn.py 的 _cv_enc 對應：'CV1' + nonce(16) + tag(16) + 密文；金鑰流＝HMAC(key, nonce+計數)
  async function cvDec(key, buf) {
    const b = new Uint8Array(buf);
    if (b.length < 35 || String.fromCharCode(b[0], b[1], b[2]) !== 'CV1') throw new Error('bad');
    const nonce = b.slice(3, 19), tag = b.slice(19, 35), ct = b.slice(35);
    const tg = new Uint8Array(await crypto.subtle.sign('HMAC', key, new Uint8Array([...enc8('tag'), ...nonce, ...ct])));
    for (let i = 0; i < 16; i++) if (tg[i] !== tag[i]) throw new Error('key');
    const n = Math.ceil(ct.length / 32), blocks = [];
    for (let i = 0; i < n; i++) {
      const m = new Uint8Array(20); m.set(nonce); new DataView(m.buffer).setUint32(16, i);
      blocks.push(crypto.subtle.sign('HMAC', key, m));
    }
    const ks = await Promise.all(blocks), pt = new Uint8Array(ct.length);
    for (let i = 0; i < ct.length; i++) pt[i] = ct[i] ^ new Uint8Array(ks[i >> 5])[i & 31];
    const txt = await new Response(new Blob([pt]).stream().pipeThrough(new DecompressionStream('deflate'))).text();
    return JSON.parse(txt);
  }
  // 影片碼（朋友用）：分享影片的人在電腦版加你的代號時給的 8 碼
  const CODEKEY = id => 'jhvocab-vidcode:' + id;
  const b64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  const hidOf = async id => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc8('cnnvid-id:' + id.trim().toLowerCase())))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
  let ckP = null, ckFor = '';
  // 內容鑰匙：keys.json 裡用「你的代號＋密碼」或「你的代號＋影片碼」包起來的那一份
  function contentKey(acc) {
    const code = localStorage.getItem(CODEKEY(acc.id)) || '';
    const tag = [acc.id, acc.pw, code].join('|');
    if (ckP && ckFor === tag) return ckP;
    ckFor = tag;
    ckP = (async () => {
      const r = await fetch('vid/keys.json?t=' + Date.now(), { cache: 'no-store' });
      if (r.status === 404) return cvKey(acc);   // 舊格式：直接用自己的密碼
      if (!r.ok) throw new Error('net');
      const ent = ((await r.json()).k || {})[await hidOf(acc.id)];
      if (!ent) throw new Error('notlisted');
      const unwrap = async pw => { cvKeyP = null; const k = await cvKey({ id: acc.id, pw }); cvKeyP = null; return (await cvDec(k, b64(ent))).k; };
      let hex = null;
      try { hex = await unwrap(acc.pw); } catch (e) { /* 不是自己發佈的 → 用影片碼 */ }
      if (!hex && code) { try { hex = await unwrap(code); } catch (e) { throw new Error('badcode'); } }
      if (!hex) throw new Error('code');
      const raw = new Uint8Array(hex.match(/../g).map(h => parseInt(h, 16)));
      return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    })();
    ckP.catch(() => { ckP = null; });
    return ckP;
  }
  async function cvGet(path) {
    const acc = cvAcc();
    if (!acc) throw new Error('login');
    const key = await contentKey(acc);
    const r = await fetch(path + '?t=' + Date.now(), { cache: 'no-store' });
    if (r.status === 404) throw new Error('none');
    if (!r.ok) throw new Error('net');
    try { return await cvDec(key, await r.arrayBuffer()); } catch (e) { throw new Error(e.message === 'key' ? 'key' : 'bad'); }
  }
  const fmtDur = s => s ? `${Math.floor(s / 60)} 分 ${String(Math.round(s % 60)).padStart(2, '0')} 秒` : '';

  async function showVids(msg, head) {
    if (OWN) return showOwnVids(msg, head);
    screen(`<div class="stack" id="cnrList">${head}<p class="muted" id="cvMsg">讀取影片清單…</p><label class="cnr-goal" id="cvCatBox" hidden>分類 <select id="cvCat"></select></label><div class="cnr-groups" id="cvList"></div></div>`, { crumb: '看影片學單字' });
    bindHead('vid');
    const box = document.getElementById('cvMsg');
    let d;
    try { d = await cvGet('vid/index.bin'); } catch (e) {
      if (!document.getElementById('cvMsg')) return;
      if (e.message === 'code' || e.message === 'badcode') {
        box.innerHTML = `${e.message === 'badcode' ? '<b style="color:var(--bad,#c33)">影片碼不對，請再確認一次。</b><br>' : ''}請輸入分享影片的人給你的<b>影片碼</b>（8 個字，只要輸入一次）：
          <span class="cv-code"><input id="cvCode" maxlength="12" autocapitalize="characters" autocomplete="off" placeholder="例如 K7QM3PXA"><button class="btn primary" id="cvCodeOk">確定</button></span>`;
        const inp = document.getElementById('cvCode'), go = () => {
          const v = inp.value.replace(/\s+/g, '').toUpperCase(); if (!v) return;
          localStorage.setItem(CODEKEY(cvAcc().id), v); showVids('', head);
        };
        document.getElementById('cvCodeOk').onclick = go;
        inp.onkeydown = ev => { if (ev.key === 'Enter') go(); };
        return;
      }
      box.innerHTML = {
        login: '要先登入你的代號才看得到這裡的影片。<br><button class="btn primary" id="cvLogin" style="margin-top:8px">⚙️ 到設定登入代號</button>',
        notlisted: '你的代號還不在可以看的名單上。請把你的代號告訴分享影片的人，請他加你，再給你影片碼。',

        none: '還沒有發佈的影片。在電腦版的影片頁按「🌐 發佈到網站」，再按「同步到 GitHub」，影片就會出現在這裡。',
        key: '這些影片是用別的代號發佈的，這個代號打不開。',
        net: '連不上網路，等一下再試。',
      }[e.message] || '影片資料讀不出來，請在電腦版重新「同步到 GitHub」。';
      const lg = document.getElementById('cvLogin');
      if (lg) lg.onclick = () => { if (typeof showSettings === 'function') showSettings(); };
      return;
    }
    if (!document.getElementById('cvMsg')) return;
    const all = d.vids || [], va = load().vadd || {};
    // 分類選單：全部／國中英文／高中英文／新聞英文（舊的清單沒有分類就算新聞英文），記住上次選的
    const CATS = ['國中英文', '高中英文', '國高中小說(依課次/版本)', '新聞英文'], catOf = v => v.cat || '新聞英文';
    let cat = localStorage.getItem('cvCat') || '';
    if (cat && !CATS.includes(cat)) cat = '';
    const sel = document.getElementById('cvCat');
    sel.innerHTML = `<option value="">全部（${all.length}）</option>` + CATS.map(c => `<option value="${c}" ${c === cat ? 'selected' : ''}>${c}（${all.filter(v => catOf(v) === c).length}）</option>`).join('');
    document.getElementById('cvCatBox').hidden = !all.length;
    sel.onchange = () => { localStorage.setItem('cvCat', sel.value); showVids(msg, head); };
    const vs = cat ? all.filter(v => catOf(v) === cat) : all;
    box.textContent = msg || (all.length && !vs.length ? `「${cat}」還沒有影片。` : vs.length ? `點一部影片：邊看邊讀字幕，點字看意思，按「＋ 加入生字」就會排進「單字庫」。` : '還沒有發佈的影片。');
    if (!msg && vs.length) introFold('vid', box);
    const nAdd = id => Object.values(va).filter(v => v.lid === id).length;
    document.getElementById('cvList').innerHTML = vs.map(v => `<button class="cnr-g cv-card" data-v="${v.id}">
      <img src="${esc(v.thumb || `https://i.ytimg.com/vi/${v.yt}/mqdefault.jpg`)}" alt="" loading="lazy">
      <b>${esc(v.title)}</b><small>${v.n} 句${v.dur ? '・' + fmtDur(v.dur) : ''}${nAdd(v.id) ? `・已加 ${nAdd(v.id)} 個生字` : ''}</small></button>`).join('');
    document.getElementById('cvList').onclick = e => { const b = e.target.closest('[data-v]'); if (b) openVid(+b.dataset.v); };
  }

  /* ---------- 自製影片網站：影片目錄（程度 → 課本 → 課 → 影片），vid/catalog.json ---------- */
  async function ownGet(path) {
    const r = await fetch((OWN ? '' : 'https://wordshu.pages.dev/') + path, { cache: 'no-cache' });   // JHMAP_20261225：影片資料都在單字術
    if (!r.ok) throw new Error(r.status === 404 ? 'none' : 'net');
    return r.json();
  }
  // 自製影片：這部影片在哪一課、看完要接哪一部（分段影片接下一段，最後一段和完整版接下一課）
  let ownCat = null, ownCatP = null;
  function ownIndex(c) {
    ownCat = c;
    for (const lv of (c && c.levels) || []) for (const b of lv.books || []) for (const ls of (b.name = pubN(b.name), b.lessons || [])) for (const v of (ls.note && (ls.note = pubN(String(ls.note).replace(/^對應/, ''))), ls.videos || [])) if (v.mp4) OWNMP4[v.yt] = v.mp4;
    return c;
  }
  function ownLoad() {
    if (!ownCatP) ownCatP = ownGet('vid/catalog.json').then(ownIndex).catch(e => { ownCatP = null; throw e; });
    return ownCatP;
  }
  function ownWhere(id) {
    const L = [];
    for (const lv of (ownCat && ownCat.levels) || []) for (const b of lv.books || []) for (const ls of b.lessons || []) L.push({ ls, deck: lv.deck || (lv.id === 'jh' ? 'jhh' : '') });
    const i = L.findIndex(x => x.ls.videos.some(v => v.id === id)); if (i < 0) return null;
    const { ls, deck } = L[i], vs = ls.videos, j = vs.findIndex(v => v.id === id);
    const part = j > 0 && j < vs.length - 1 ? vs[j + 1] : null;
    const nx = L[i + 1] && L[i + 1].ls;
    return { ls, deck, next: part || (nx && nx.videos[0]) || null,
      nextLabel: part ? '⏭ 下一段' : '⏭ 下一課', nextSub: part ? `${part.kind} ${part.title}` : nx ? `${nx.name}｜${nx.title}` : '' };
  }
  // 影片看完：蓋在影片上三個大按鈕（開始背這課單字／下一課／再看一次），不自動跳走（2026-12-14 使用者要的）
  function ownEnd(id, me) {
    if (me !== tok) return;
    if (spMode && spMode.v.vid === id) return spEnd(spMode, me);
    const box = document.getElementById('cvEnd'), w = ownWhere(id);
    if (!box || !w) return;
    const n = w.ls.n ? `・${w.ls.n} 個單字` : '';
    box.innerHTML = `${w.deck && DECKS()[w.deck] ? `<button class="cv-end-main" data-e="learn">▶ 開始背這課單字<small>${esc(w.ls.les || w.ls.name)}${n}</small><small id="cvEndCd"></small></button>` : ''}
      <div class="cv-end-row">${w.next ? `<button data-e="next">${w.nextLabel}<small>${esc(w.nextSub)}</small></button>` : ''}<button data-e="again">🔁 再看一次<small>從頭播</small></button></div>`;
    box.hidden = false;
    // 沒選的話：倒數 3 秒自動開始背（點任何按鈕、又開始播、離開這部影片就取消）（2026-12-14 使用者要的）
    let cd = 3;
    const learn = box.querySelector('[data-e="learn"]');
    const tick = () => {
      const el = document.getElementById('cvEndCd');
      if (!learn || me !== tok || box.hidden || !el || cd == null) return;
      if (document.getElementById('rpBox')) { setTimeout(tick, 500); return; }   // RPB1_20261227 意見箱開著：倒數先停
      if (cd <= 0) { learn.click(); return; }
      el.textContent = `${cd} 秒後自動開始`;
      cd--; setTimeout(tick, 1000);
    };
    tick();
    box.onclick = async e => {
      const b = e.target.closest('[data-e]'); if (!b) return;
      cd = null; const cdl = document.getElementById('cvEndCd'); if (cdl) cdl.textContent = '';
      const a = b.dataset.e;
      if (a === 'again') { box.hidden = true; try { player.seekTo(0, true); player.playVideo(); } catch (err) { /* */ } return; }
      if (a === 'next') { openVid(w.next.id); return; }
      // 開始背：到「單字庫」選好這一課，按「▶ 開始背單字」（從這課還沒背的組開始）
      Speech.unlock();
      localStorage.setItem('cnnDeck', w.deck);
      lkSet(w.deck, w.ls.les);   // LK1_20261227
      toList('', 'new');
      for (let t = 0; t < 50; t++) {
        await sleep(100);
        const g = document.getElementById('cnrLesGo');
        if (g) { g.click(); return; }
      }
    };
  }
  // 單字術「小說」分頁（2026-12-17 使用者：影片、小說分開，小說自己一頁）：嵌小說網站；加生字、讀完的獎勵在 novelMsg
  // 文法・修練御字術（2026-12-20 使用者）：grammar.js 按了才載入；練熟記在這個存檔（跟著帳號同步）
  function showGram(head) {
    screen(`<div class="stack" id="cnrList">${head}<div class="stack" id="gramRoot"><p class="muted">載入中…</p></div></div>`);
    bindHead('gram');
    const go = () => { const el = document.getElementById('gramRoot'); if (!el || !window.Gram) return;
      Gram.render(el, { get: () => load().gram, set: g => { const st = load(); st.gram = g; save(st); },
        say: t => { try { Speech.stop(); Speech.say(t, 0.85); } catch (e) { /* */ } },
        levelUp: () => ysSoon(600) }); };   // 御字術升層：儀式畫面（2026-12-21）
    if (window.Gram) return go();
    lmGramLoad().then(() => { if (window.Gram) return go(); const el = document.getElementById('gramRoot'); if (el) el.innerHTML = '<p class="muted">載入失敗，請檢查網路後再按一次「文法」。</p>'; });   // 和學習地圖共用（只載一次）
  }
  // 閱讀入口（2026-12-21 使用者「讓不小心點進來的可以留住」）：發光寶箱＋「進入探險，尋找碎片和特殊寶物」＋收集進度；沒讀過的顯示第 1 章多久能拿
  function novelGate() {
    const wrap = document.querySelector('.novel-wrap'); if (!wrap || document.getElementById('novelGate')) return;
    const fr0 = document.getElementById('novelFrame'); if (fr0 && fr0.getAttribute('src') && fr0.getAttribute('src').indexOf('https://wordshu-novel.pages.dev') !== 0) return;   // 托福小說等：沒有探險獎勵，不放牌子
    if (!document.getElementById('ngCss')) { const st = document.createElement('style'); st.id = 'ngCss';
      st.textContent = `#novelGate{position:fixed;right:10px;top:42%;z-index:60;width:172px;cursor:pointer;touch-action:none;-webkit-touch-callout:none;text-align:center;color:#fff;background:linear-gradient(160deg,#ff922b,#f76707);border-radius:16px;padding:10px 10px 9px;box-shadow:0 6px 18px rgba(0,0,0,.25);animation:ngBob 2.4s ease-in-out infinite;user-select:none}
  #novelGate:after{content:'';position:absolute;left:-9px;top:30px;border:5px solid transparent;border-right-color:#f76707;border-width:6px 9px 6px 0}
  #novelGate .ng-ic{display:block;font-size:40px;line-height:1.1;filter:drop-shadow(0 0 10px #ffe066)}
  #novelGate b{display:block;font-size:15px;line-height:1.3}#novelGate .ng-s{display:block;margin-top:5px;font-size:12.5px;line-height:1.4;font-weight:600}
  #novelGate .ng-p{display:block;margin-top:4px;background:#fff3;border-radius:999px;padding:1px 6px;font-size:12px;font-weight:700}
  #novelGate .ng-go{cursor:pointer;display:block;margin-top:7px;background:#fff;color:#d9480f;border-radius:10px;padding:4px 6px;font-weight:800;font-size:13.5px}
  #novelGate .ng-x{cursor:pointer;position:absolute;top:2px;right:6px;font-size:14px;opacity:.85}
  #novelGate.ng-drag{transform:scale(1.08);cursor:grabbing;box-shadow:0 10px 28px rgba(0,0,0,.35)}
  body.novel-on #novelGate{display:none}
  #novelGate.ng-mini{width:auto;padding:6px 9px;border-radius:999px;opacity:.92}#novelGate.ng-mini:after,#novelGate.ng-mini b,#novelGate.ng-mini .ng-s,#novelGate.ng-mini .ng-p,#novelGate.ng-mini .ng-go,#novelGate.ng-mini .ng-x{display:none}#novelGate.ng-mini .ng-ic{font-size:28px}
  #novelGate.ng-cont{position:static;grid-column:1 / -1;width:100%;max-width:1100px;margin:0 auto 10px;display:flex;gap:12px;align-items:center;text-align:left;font:inherit;color:#fff;border:0;border-radius:16px;padding:10px 14px;animation:ngPulse 2s ease-in-out infinite;cursor:pointer}
  #novelGate.ng-cont:after{display:none}#novelGate .ng-play{flex:none;display:flex;align-items:center;justify-content:center;width:58px;height:58px;border-radius:50%;background:#fff;color:#f76707;font-size:32px;padding-left:5px;box-shadow:0 2px 8px rgba(0,0,0,.2)}#novelGate.ng-cont b{font-size:17px}#novelGate.ng-cont .ng-p{display:inline-block;margin:4px 6px 0 0}
  @keyframes ngPulse{0%,100%{box-shadow:0 0 0 0 rgba(247,103,7,.6)}50%{box-shadow:0 0 0 10px rgba(247,103,7,0)}}
  @keyframes ngBob{50%{transform:translateY(-5px)}}
  @media (max-width:560px){#novelGate{width:138px;right:6px;top:auto;bottom:90px}#novelGate.ng-mini{bottom:176px}/*GM6_1225*/#novelGate:after{display:none}#novelGate .ng-ic{font-size:32px}}`;
      document.head.appendChild(st); }
    const sv = load(), done = Object.keys(sv.novelqd || {}).length, cp = window.Game && Game.chestProg ? Game.chestProg() : null;
    const left = Math.max(1, Math.ceil(20 - (+sv.nqs || 0)));
    const prog = done ? `<span class="ng-p">📖 已探險 ${done} 章</span>${cp ? `<span class="ng-p">🧩 鑰匙拼圖 ${cp.kp} / ${cp.kpn}</span>` : ''}<span class="ng-p">✨ 再答對 ${left} 題掉 1 片碎片</span>`
      : `<span class="ng-s">第 1 章約 10 分鐘<br>讀完答題就拿 🧩 鑰匙拼圖<br>湊 4 片開寶箱拿碎片</span>`;
    if (done) {   // 2026-12-21 使用者決定：讀過的人不跳浮動牌子，改成「繼續上次」發光＋已找到幾片碎片
      const last = (sv.novelLast || {}).u || '', found = Math.floor(Object.keys(sv.novelq || {}).length / 20);
      const k = document.createElement('button'); k.type = 'button'; k.id = 'novelGate'; k.className = 'ng-cont';
      k.innerHTML = `<span class="ng-play">▶</span><span><b>繼續上次的探險 🎁</b><span class="ng-p">✨ 已找到 ${found} 片碎片</span>${cp ? `<span class="ng-p">🧩 鑰匙拼圖 ${cp.kp} / ${cp.kpn}</span>` : ''}<span class="ng-p">再答對 ${left} 題掉 1 片</span></span>`;
      k.onclick = () => { const f = document.getElementById('novelFrame'); if (!f) return; if (last && last.indexOf(NOVEL_URL + '/') === 0) f.src = last; f.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      wrap.parentElement.insertBefore(k, wrap); return;
    }
    const g = document.createElement('div'); g.id = 'novelGate'; g.setAttribute('role', 'button');
    g.innerHTML = `<span class="ng-x" title="收起來">✕</span><span class="ng-ic">🎁</span><b>進入探險<br>尋找碎片和特殊寶物</b>${prog}<span class="ng-go">▶ ${done ? '繼續探險' : '開始探險'}</span>`;   // 2026-12-21 使用者：做成浮在右邊空中的訊息
    // 2026-12-21 使用者「長按拉它可以移動」：點一下＝進入探險；長按（約半秒，牌子變大）再拖＝移到別的地方；位置記在這台裝置；✕ 收起來
    const place = o => { ['left', 'right', 'top', 'bottom'].forEach(k => (g.style[k] = o[k] || 'auto')); g.style.animation = 'none'; };
    let pos = null; try { pos = JSON.parse(localStorage.getItem('cnr-ngpos') || 'null'); } catch (e) { /* */ }
    if (pos) place(pos);
    const go = () => { const f = document.getElementById('novelFrame'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    let dn = null, armed = false, moved = false, tm = 0;
    g.addEventListener('pointerdown', e => { if (e.target.closest('.ng-x')) return; const r = g.getBoundingClientRect(); dn = { x: e.clientX, y: e.clientY, l: r.left, t: r.top }; armed = moved = false;
      try { g.setPointerCapture(e.pointerId); } catch (e2) { /* */ }
      clearTimeout(tm); tm = setTimeout(() => { if (dn) { armed = true; g.classList.add('ng-drag'); try { navigator.vibrate && navigator.vibrate(30); } catch (e2) { /* */ } } }, 450); });
    g.addEventListener('pointermove', e => { if (!dn) return; const dx = e.clientX - dn.x, dy = e.clientY - dn.y;
      if (!armed) { if (Math.hypot(dx, dy) > 10) { clearTimeout(tm); dn = null; } return; }
      moved = true; const l = Math.min(innerWidth - g.offsetWidth - 4, Math.max(4, dn.l + dx)), t = Math.min(innerHeight - g.offsetHeight - 4, Math.max(4, dn.t + dy)); place({ left: l + 'px', top: t + 'px' }); });
    const up = () => { clearTimeout(tm); if (!dn) return; dn = null; g.classList.remove('ng-drag');
      if (moved) { pos = { left: g.style.left, top: g.style.top }; localStorage.setItem('cnr-ngpos', JSON.stringify(pos)); } else if (!armed) { if (g.classList.contains('ng-mini')) { g.classList.remove('ng-mini'); g.dataset.open = '1'; } else { go(); g.dataset.open = ''; g.classList.add('ng-mini'); } } };
    g.addEventListener('pointerup', up); g.addEventListener('pointercancel', () => { clearTimeout(tm); dn = null; g.classList.remove('ng-drag'); });
    g.addEventListener('contextmenu', e => e.preventDefault());
    g.querySelector('.ng-x').onclick = e => { e.stopPropagation(); g.remove(); };
    wrap.parentElement.appendChild(g);
    // 開始在小說框裡點（讀、答題）＝焦點跑進框裡：牌子縮成小圓牌，不擋題目；點小圓牌再展開
    const onBlur = () => setTimeout(() => { if (!document.body.contains(g)) { removeEventListener('blur', onBlur); return; } if (document.activeElement && document.activeElement.id === 'novelFrame') { g.dataset.open = ''; g.classList.add('ng-mini'); } }, 0);
    addEventListener('blur', onBlur);
  }
  function showNovel(head) {
    screen(`<div class="stack" id="cnrList">${head}<div class="novel-wrap"><button class="novel-fs" id="novelFs" type="button">⛶ 全螢幕</button><iframe id="novelFrame" src="https://wordshu-novel.pages.dev/" title="國高中小說" allow="autoplay; fullscreen"></iframe></div></div>`, { crumb: '閱讀' });
    bindHead('novel');
    novelGate();
    { const fit = () => { const f = document.getElementById('novelFrame'); if (!f || !f.closest('.novel-wrap')) { removeEventListener('resize', fit); return; }   // GM1225
        if (window.__rdFit) window.__rdFit(); };
      fit(); setTimeout(fit, 600); addEventListener('resize', fit); }
    // 全螢幕看小說（2026-12-18 使用者）：小說框蓋滿整個畫面，右上角「✕ 結束全螢幕」；電腦和 Android 另外叫瀏覽器全螢幕，iPhone 只蓋滿畫面
    const fsB = document.getElementById('novelFs'), wrap = fsB && fsB.parentElement;
    if (fsB) {
      const set = on => {
        wrap.classList.toggle('novel-full', on); document.body.classList.toggle('novel-on', on);
        fsB.textContent = on ? '✕ 結束全螢幕' : '⛶ 全螢幕';
        place();
        try { if (on && wrap.requestFullscreen) wrap.requestFullscreen().catch(() => {}); else if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) { /* */ }
      };
      // 全螢幕時按鈕可以拖到別的地方，不要擋到字；記住位置（2026-12-19 使用者）
      const PK = 'novelFsPos';
      const place = () => {
        let p = null; try { p = JSON.parse(localStorage.getItem(PK)); } catch (e) { /* */ }
        if (!wrap.classList.contains('novel-full') || !p) { fsB.style.left = fsB.style.top = fsB.style.right = ''; return; }
        const w = fsB.offsetWidth || 150, h = fsB.offsetHeight || 44;
        fsB.style.left = Math.max(4, Math.min(innerWidth - w - 4, p.x * innerWidth)) + 'px';
        fsB.style.top = Math.max(4, Math.min(innerHeight - h - 4, p.y * innerHeight)) + 'px';
        fsB.style.right = 'auto';
      };
      let drag = null, moved = false;
      fsB.addEventListener('pointerdown', e => {
        if (!wrap.classList.contains('novel-full')) return;
        const r = fsB.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY }; moved = false;
        try { fsB.setPointerCapture(e.pointerId); } catch (e2) { /* */ }
      });
      fsB.addEventListener('pointermove', e => {
        if (!drag) return;
        if (!moved && Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) < 8) return;
        moved = true; e.preventDefault();
        const w = fsB.offsetWidth, h = fsB.offsetHeight;
        const x = Math.max(4, Math.min(innerWidth - w - 4, e.clientX - drag.dx)), y = Math.max(4, Math.min(innerHeight - h - 4, e.clientY - drag.dy));
        fsB.style.left = x + 'px'; fsB.style.top = y + 'px'; fsB.style.right = 'auto';
      });
      const up = () => {
        if (!drag) return; drag = null;
        if (moved) try { localStorage.setItem(PK, JSON.stringify({ x: parseFloat(fsB.style.left) / innerWidth, y: parseFloat(fsB.style.top) / innerHeight })); } catch (e) { /* */ }
      };
      fsB.addEventListener('pointerup', up); fsB.addEventListener('pointercancel', up);
      addEventListener('resize', place);
      fsB.onclick = () => { if (moved) { moved = false; return; } set(!wrap.classList.contains('novel-full')); };   // 沒自動全螢幕的話（例如重開網頁），左下角小 ⛶ 可以自己按（2026-12-18 使用者）
      if (false) set(true);   // 2026-12-20 使用者：點「小說」不要自動全螢幕，進來再按小說網站自己的「全螢幕」就好（那顆會整頁全螢幕）
      //   // 只有自己點進來才全螢幕（重開網頁回到小說分頁就不要）。點「小說」就直接全螢幕（2026-12-18 使用者：不要多一顆按鈕）；左下角小 ✕ 結束，再點一次「小說」又會全螢幕
      document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && wrap.classList.contains('novel-full')) set(false); });
    }
  }
  async function showOwnVids(msg, head) {
    screen(`<div class="stack" id="cnrList">${head}<p class="muted" id="cvMsg">讀取影片清單…</p>
      <div class="cv-pick" id="cvPick"></div><div class="cv-lessons" id="cvList"></div></div>`, { crumb: '看影片學單字' });
    bindHead('vid');
    if (!document.getElementById('spCss')) { const st = document.createElement('style'); st.id = 'spCss'; st.textContent = SP_CSS; document.head.appendChild(st); }
    const box = document.getElementById('cvMsg');
    let cat;
    try { cat = await ownLoad(); } catch (e) {
      if (box) box.textContent = e.message === 'net' ? '連不上網路，等一下再試。' : '還沒有影片。';
      return;
    }
    if (!document.getElementById('cvMsg')) return;
    const levels = (cat.levels || []).filter(l => (l.books || []).some(b => (b.lessons || []).length));
    if (!levels.length) { box.textContent = '還沒有影片。'; return; }
    const va = load().vadd || {};
    const nAdd = id => Object.values(va).filter(v => v.lid === id).length;
    let lv = levels.find(l => l.id === localStorage.getItem('cvOwnLv')) || levels[0];
    const books = () => lv.books.filter(b => (b.lessons || []).length);
    let bk = books().find(b => b.id === localStorage.getItem('cvOwnBk')) || books()[0];
    try {   // LK1_20261227
      const c = (load().lmap || {}).cur || {}, W = ngTop(load()), wd = W ? W[0] : c.d, wl = W ? lkL(W[1][0]) : c.l, key = wd + '|' + wl;
      if (wd && wl && localStorage.getItem('cvLk') !== key) for (const L of levels) { if ((L.deck || (L.id === 'jh' ? 'jhh' : '')) !== wd) continue; const b = (L.books || []).find(x => (x.lessons || []).some(y => y.les === wl)); if (!b) continue;
        lv = L; bk = b; localStorage.setItem('cvOwnLv', L.id); localStorage.setItem('cvOwnBk', b.id); localStorage.setItem('cvLesOpen:' + b.id, b.lessons.find(y => y.les === wl).id); localStorage.setItem('cvLk', key); break; }
    } catch (e) { /* */ }
    const lkNo = (() => { try { const c = (load().lmap || {}).cur || {}, W = ngTop(load()), d = W ? W[0] : c.d, l = W ? lkL(W[1][0]) : c.l; return LM_DECKS[d] && !isTfn(d) && l && !levels.some(L => (L.deck || (L.id === 'jh' ? 'jhh' : '')) === d && (L.books || []).some(x => (x.lessons || []).some(y => y.les === l))) ? `<p class="muted small" style="margin:0 0 6px">${esc((DECKS()[d] || {}).name || d)} ${esc(l)}的跟讀在「地圖」裡。這裡還沒有這一課，先列出其他的影片。</p>` : ''; } catch (e) { return ''; } })();   // LK2_20261227
    // 版本選單多一個「高中小說(龍騰)」（2026-12-17 使用者）：目錄裡還沒有這類影片時，選了就說還在做
    const NOVEL = '國高中小說(依課次/版本)';
    let novel = false;
    /*ui1222*/ // 2026-12-22 使用者「現在是一直捲下去」：課次收合，一次只展開一課（預設＝學習地圖現在走的那一課，再來是上次打開的，再來第一課）
    const accKey = () => 'cvLesOpen:' + bk.id;
    let accSel = null;
    const accCur = segL => {
      const has = id => segL.some(x => x.id === id);
      if (accSel != null) return has(accSel) || accSel === '' ? accSel : (segL[0] || {}).id;
      const c = ((load().lmap || {}).cur || {}), m = segL.find(x => x.les && c.d === 'jhh' && x.les === c.l); if (m) return m.id;
      const o = localStorage.getItem(accKey()); return has(o) ? o : (segL[0] || {}).id;
    };
    const draw = () => {
      box.textContent = msg || '選一課的影片：邊看邊讀字幕，點字看意思，按「＋ 加入生字」就會排進「單字庫」。';
      if (!msg) introFold('vid', box);
      document.getElementById('cvPick').innerHTML = lkNo +
        (levels.length > 1 ? `<div class="cv-chips">${levels.map(l => `<button class="btn small ${l === lv ? 'primary' : ''}" data-lv="${esc(l.id)}">${esc(l.name)}</button>`).join('')}</div>` : '') +
        (() => {   // 一排：左邊版本（下拉，預設翰林），右邊年級按鈕（2026-12-16 使用者）
          const ver = b => (String(b.name).match(/對應(.+?)版/) || [])[1] || '';
          const grade = b => String(b.name).replace(/[（(].*$/, '').trim();
          const vers = [...new Set(books().map(ver))], cv = ver(bk);
          return `<div class="cv-vrow"><select class="cv-ver" id="cvVer" aria-label="版本">${vers.map(x => `<option value="${esc(x)}" ${!novel && x === cv ? 'selected' : ''}>${esc(x || '全部')}</option>`).join('')}</select>
            <div class="cv-grades">${setTimeout(fitHead, 0), novel ? '' : books().filter(b => ver(b) === cv).map(b => `<button class="cv-gb ${b === bk ? 'on' : ''}" data-bk="${esc(b.id)}">${esc(grade(b))}</button>`).join('')}</div></div>${PUBNOTE}`;
        })();
      if (novel) {   // 高中小說(龍騰)：小說是另一個網站，嵌進來（2026-12-17 交接說明）；加生字、讀完的獎勵在 novelMsg
        document.getElementById('cvList').innerHTML = `<div class="novel-wrap"><iframe id="novelFrame" src="${(() => { try { const u = (load().novelLast || {}).u; if (u && u.indexOf(NOVEL_URL + '/') === 0) return u; } catch (e) { /* */ } return NOVEL_URL + '/'; })()}" title="${NOVEL}" allow="autoplay" loading="lazy"></iframe></div>`;
        return;
      }
      const segL = (bk.lessons || []).filter(ls => spSegs(ls).length || spFullOf(ls)), openId = accCur(segL);
      document.getElementById('cvList').classList.toggle('cv-acc', segL.length > 0);
      const accHd = ls => `<div class="sp-lh" role="button" tabindex="0" aria-expanded="${ls.id === openId}"><span class="acc-t"><b>${esc(ls.name)}｜${esc(ls.title)}</b><small>${ls.n ? `${ls.n} 個單字` : ''}</small></span>${ls.les ? `<button class="lm-lesb" data-lmap="${esc(ls.les)}">🗺 走地圖</button>` : ''}<span class="acc-p"></span><span class="acc-a" aria-hidden="true"></span></div>`;
      document.getElementById('cvList').innerHTML = (bk.lessons || []).map(ls => {
        const segs = spSegs(ls);
        if (!segs.length && spFullOf(ls)) return `<div class="cv-les sp-les acc${ls.id === openId ? ' on' : ''}" data-acc="${esc(ls.id)}" data-full="${esc(ls.id)}">${accHd(ls)}<div class="sp-row"><p class="muted small">讀取中…</p></div></div>`;
        // 有短片的課：一課一包，每段短片＋這段的字＝一組（2026-12-16 使用者：取代長影片）
        if (segs.length) return `<div class="cv-les sp-les acc${ls.id === openId ? ' on' : ''}" data-acc="${esc(ls.id)}">${accHd(ls)}
          <div class="sp-row">${segs.map((v, i) => `<button class="sp-card" data-sp="${esc(v.id)}">
            <video data-src="${esc(v.mp4 + '#t=1')}" preload="none" muted playsinline></video>
            <b>第 ${i + 1} 段</b><small>${esc(v.title)}</small><small class="sp-n" data-n="${esc(v.id)}"></small></button>`).join('')}</div></div>`;
        const main = ls.videos[0], rest = ls.videos.slice(1);
        return `<div class="cv-les">
          <button class="cnr-g cv-card" data-v="${esc(main.id)}">
            <img src="${esc(main.thumb || `https://i.ytimg.com/vi/${main.yt}/mqdefault.jpg`)}" alt="" loading="lazy">
            <b>${esc(ls.name)}｜${esc(ls.title)}</b>
            <small>${esc(ls.note || '')}${ls.n ? `・${ls.n} 個單字` : ''}${main.dur ? '・' + fmtDur(main.dur) : ''}${nAdd(main.id) ? `・已加 ${nAdd(main.id)} 個生字` : ''}</small></button>
          ${rest.length ? `<div class="cv-parts">${rest.map(v => `<button class="btn small" data-v="${esc(v.id)}">▶ ${esc(v.kind)} ${esc(v.title)}</button>`).join('')}</div>` : ''}
        </div>`;
      }).join('');
    };
    draw();
    document.getElementById('cvPick').onchange = e => {
      if (e.target.id !== 'cvVer') return;
      const v = e.target.value, b = books().find(x => ((String(x.name).match(/對應(.+?)版/) || [])[1] || '') === v);
      novel = v === '__novel';
      if (novel) { draw(); return; }
      if (b) { bk = b; accSel = null; localStorage.setItem('cvOwnBk', bk.id); draw(); spFillCards(document.getElementById('cvList')); }
    };
    document.getElementById('cvPick').onclick = e => {
      const a = e.target.closest('[data-lv]'), b = e.target.closest('[data-bk]');
      if (a) { lv = levels.find(l => l.id === a.dataset.lv) || lv; bk = books()[0]; localStorage.setItem('cvOwnLv', lv.id); }
      if (a) novel = false;
      if (b) { bk = books().find(x => x.id === b.dataset.bk) || bk; }
      if (a || b) { accSel = null; localStorage.setItem('cvOwnBk', bk.id); draw(); spFillCards(document.getElementById('cvList')); }
    };
    document.getElementById('cvList').onclick = e => { const lmb = e.target.closest('[data-lmap]'); if (lmb) return lmOpen('jhh', lmb.dataset.lmap);
      const hd = e.target.closest('.acc > .sp-lh');
      if (hd) {   // 點課名：展開這一課、收起其他課；再點一次收起來
        const me = hd.parentNode, on = !me.classList.contains('on');
        document.querySelectorAll('#cvList .acc').forEach(x => { const o = on && x === me; x.classList.toggle('on', o); x.querySelector('.sp-lh').setAttribute('aria-expanded', o); });
        accSel = on ? me.dataset.acc : ''; if (on) { localStorage.setItem(accKey(), accSel); const r = me.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight) window.scrollBy({ top: r.top < 60 || r.height > innerHeight - 80 ? r.top - 70 : r.bottom - innerHeight + 12, behavior: 'smooth' }); }
        return;
      }
      const s = e.target.closest('[data-sp]'); if (s) { Speech.unlock(); spFsReq(); return spPlay(s.dataset.sp); } const b = e.target.closest('[data-v]'); if (b) openVid(b.dataset.v); };
    document.getElementById('cvList').onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.acc > .sp-lh')) { e.preventDefault(); e.target.click(); } };
    spFillCards(document.getElementById('cvList'));
  }

  // 自己的全螢幕：把影片那一格整個放大（上面有可以點的字幕、片尾按鈕）；iPhone 不支援就不顯示按鈕
  const FS_OK = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  function fsToggle(el) {
    const cur = document.fullscreenElement || document.webkitFullscreenElement;
    if (cur) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const f = el.requestFullscreen || el.webkitRequestFullscreen;
    if (f) { const q = f.call(el); if (q && q.then) q.then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* */ } }).catch(() => {}); }
  }
  async function openVid(id) {
    stopRun();
    const sp = spMode && spMode.v.vid === id ? spMode : (spMode = null), OW = OWN || !!(sp && sp.lm);   // JHMAP_20261225：OW＝用自己的影片／短文（地圖的跟讀三個網站都一樣）   // 短影片試做：下面多一排這段的字卡
    if (sp && !document.getElementById('spCss')) { const st = document.createElement('style'); st.id = 'spCss'; st.textContent = SP_CSS; document.head.appendChild(st); }   // 從學習地圖直接進來也要有跟讀的版面
    document.body.classList.toggle('sp-vid', !!sp);
    document.body.classList.toggle('sp-wide', !!(sp && sp.v.vid !== sp.v.id));   // 完整版是橫的：影片框照 16:9，下面字幕多一點空間
    if (sp && sp.v.vid !== sp.v.id) document.body.style.setProperty('--spH', Math.min(innerWidth * 9 / 16 + 56, innerHeight * 0.5) + 'px');   // 短影片：收起最上面那排，影片大一點
    if (depth === 1) { history.pushState({ cnr: 2 }, ''); depth = 2; }
    screen(`<div class="card cnr-play cv-play">
      <button class="cnr-back" id="cnrBack">← <span class="cv-lx">影片</span>清單</button>
      <div class="cv-top" id="cvTitle">讀取中…</div>
      <div class="cnr-vid cv-vid${FS_OK ? ' cv-fsok' : ''}" id="cvBox"><div id="cnrVid"></div>${OW ? '<div class="cv-end" id="cvEnd" hidden></div>' : ''}<div class="cv-cap" id="cvCapF"></div><button class="cv-fs" id="cvFs" title="全螢幕（字幕也一起放大，字一樣可以點）" aria-label="全螢幕">⛶</button></div>${sp ? '<div class="sp-words" id="spW"></div>' : ''}
      <div class="cv-bar"><label><input type="checkbox" id="cvFollow" checked> <span class="cv-lx">跟著影片</span>捲動</label><label><input type="checkbox" id="cvZh" checked> 中文</label><label class="cv-fsz" title="字幕大小">字<input type="range" id="cvFsz" min="0.7" max="1.8" step="0.05"><b>字</b><button class="cv-fsr" id="cvFszR" type="button">還原</button></label><span class="muted small" id="cvCnt"></span></div>
      <div class="cv-sents" id="cvSents"></div>
    </div>`, { crumb: '看影片學單字' });
    document.getElementById('cnrBack').onclick = () => sp ? (sp.lm ? lmOpen(sp.lm.d, sp.lm.l) : spBackTo()) : toList('', 'vid');
    let d;
    try { d = sp && sp.data ? sp.data : OW ? await ownGet(`vid/${id}.json`) : await cvGet(`vid/${id}.bin`); } catch (e) { const t = document.getElementById('cvTitle'); if (t) t.textContent = '這部影片讀不出來（可能已經取消發佈）'; return; }
    if (!document.getElementById('cvSents')) return;
    const me = ++tok;
    document.getElementById('cvTitle').textContent = sp ? `${sp.v.les.name}・第 ${sp.v.no} ${sp.v.vid !== sp.v.id && !sp.v.st ? '組' : '段'}｜${d.title}` : d.title;
    if (sp) spFsBind();
    if (OW && !(sp && sp.data)) { if (d.mp4) OWNMP4[d.yt] = d.mp4; await ownLoad().catch(() => { /* */ }); }
    if (!d.les && OW) { const wk = [(ownWhere(id) || {}).deck].filter(k => k && dkMiss(k)); if (wk.length) { await Promise.all(wk.map(k => dkGet(k))); dkUse(wk); if (me !== tok) return; } }   // RSM1226
    // 這一課的生字（單字術：課本那一課的字）一開始就粗體（2026-12-14 使用者）
    const lesW = (() => {
      if (d.les) return new Set(d.les);
      const wh = OW && ownWhere(id), dk = wh && wh.deck && DECKS()[wh.deck];
      return new Set(dk ? (dk.words || []).filter(x => x.les === wh.ls.les).map(x => String(x.w).toLowerCase()) : []);
    })();
    let spkH = null;   // 🎤 口說跟讀（spkSetup）：跟讀中影片播完不要跳片尾，念完才跳
    const spkAuto = !!(sp && sp.tv) || (!!(sp && sp.auto) && localStorage.getItem(SPK_KEY) !== '0');   // 今天的影片：一定用跟讀
    if (sp && sp.k0 != null && d.sents[sp.k0] && !spkAuto) sp.rt = d.sents[sp.k0][1];   // 學習地圖：接著上次那一句（跟讀關著時從那一句播）
    makePlayer(document.getElementById('cnrVid'), d.yt, OW ? () => { if (spkH && spkH.busy()) return; ownEnd(id, me); } : undefined);
    if (sp && (sp.auto || sp.v.t0 > 0 || sp.rt)) {   // 完整版分段：從這一組開始的地方播；練完上一組：自動播
      const au = sp.auto && !spkAuto; sp.auto = false;   // 跟讀開著：由跟讀一句一句播
      Promise.race([playerReady, sleep(3000)]).then(() => { if (me !== tok) return; try { if (sp.rt) player.seekTo(sp.rt, true); else if (sp.v.t0 > 0) player.seekTo(sp.v.t0, true); if (au) player.playVideo(); } catch (e) { /* */ } });
    }   // 練完上一段：下一段自動播（2026-12-16 使用者）
    const forms = d.forms || {}, dict = d.words || {};
    const lemOf = t => { const l = t.replace(/’/g, "'").toLowerCase(); return forms[l] || l; };
    const mine = () => new Set(allW().map(w => w.w));   // 綠底線＝已經在你的生字裡
    let have = mine();
    const wordHtml = c => c.split(/([A-Za-z][A-Za-z'’-]*)/).map((t, i) => {
      if (!(i % 2)) return esc(t);
      const l = lemOf(t), w = dict[l], lw = lesW.has(l) || lesW.has(t.toLowerCase());
      return w ? `<span class="cv-w ${have.has(l) ? 'mine' : w.r > 4000 ? 'hard' : ''}${lw ? ' les' : ''}" data-l="${esc(l)}">${esc(t)}</span>` : lw ? `<b class="cv-lesw">${esc(t)}</b>` : esc(t);
    }).join('');
    // 照空白切成一段一段（和電腦版逐字時間對應），播到哪段就 highlight
    let k = 0;
    const sentHtml = s => s[3].split(/(\s+)/).map(c => (!c || /^\s+$/.test(c)) ? esc(c) : `<span class="cv-k" data-k="${k++}">${wordHtml(c)}</span>`).join('');
    const draw = () => {
      have = mine();
      document.getElementById('cvSents').innerHTML = d.sents.map((s, i) => `<div class="cv-s" data-i="${i}">
        <button class="cv-play-btn" data-p="${i}" title="從這一句播放">▶</button>
        <div><div class="cv-en">${(k = 0, sentHtml(s))}</div><div class="cv-zh">${esc(s[4])}</div></div></div>`).join('');
      const n = Object.values(load().vadd || {}).filter(v => v.lid === d.id).length;
      document.getElementById('cvCnt').textContent = n ? `這部已加 ${n} 個生字` : '';
      if (sp && sp.lm && !sp.v.ri && sp.v.vid !== sp.v.id && !sp.v.st) { const a = [], T0 = sp.v.t0 || 0, T1 = sp.v.t1 == null ? Infinity : sp.v.t1; d.sents.forEach((x, i) => { if (+x[1] >= T0 - 0.3 && +x[1] < T1 - 0.05) a.push(i); }); const L = sp.v.les && spSegList[sp.v.les.id]; if (a.length) sp.v = { ...sp.v, ri: [a[0], a[a.length - 1]], pm: sp.v.pm || (L ? L.length : 1) }; }   /* VFS1_20261226 切段的完整影片也只列今天這段 */
      if (sp && sp.lm && sp.v.ri) lmTdpCut(sp);   // FX7_TDP1_20261226 地圖：只列今天這一段
    };
    draw();
    const spHi = sp ? spCards(sp) : null;
    if (d.im) lmStImg(d, sp, me);
    spkH = spkSetup({ d, id, me, sp, box: document.getElementById('cvBox'), sents: document.getElementById('cvSents'), auto: spkAuto });
    if (sp && sp.lm) lmRdkAdd(sp, me, () => spkH);   // FX7_RDS1_20261226 只有從學習地圖進來才有
    const fsb = document.getElementById('cvFs'), capF = document.getElementById('cvCapF');
    if (fsb) fsb.onclick = () => fsToggle(document.getElementById('cvBox'));
    if (capF) capF.onclick = e => { const w = e.target.closest('.cv-w'); if (w) vidPop(d, +w.closest('.cv-s').dataset.i, w, () => { draw(); capDraw(cur); }); };
    const capDraw = i => { if (!capF) return; const s = d.sents[i]; k = 0; capF.innerHTML = s ? `<div class="cv-s" data-i="${i}"><div><div class="cv-en">${sentHtml(s)}</div><div class="cv-zh">${esc(s[4])}</div></div></div>` : ''; };
    // 字幕大小拉桿（每台裝置記住；「還原」回到預設）
    const fsz = document.getElementById('cvFsz'), FSK = 'cnnSubSize';
    const fset = v => { v = Math.min(1.8, Math.max(0.7, +v || 1)); fsz.value = v; document.getElementById('cvSents').style.setProperty('--cvs', v); try { v === 1 ? localStorage.removeItem(FSK) : localStorage.setItem(FSK, v); } catch (e) { /* */ } };
    fset(localStorage.getItem(FSK) || 1);
    fsz.oninput = () => fset(fsz.value);
    document.getElementById('cvFszR').onclick = e => { e.preventDefault(); fset(1); };
    const zhBox = document.getElementById('cvZh');
    zhBox.onchange = () => document.getElementById('cvSents').classList.toggle('nozh', !zhBox.checked);
    const sents = document.getElementById('cvSents');
    sents.onclick = async e => {
      const p = e.target.closest('[data-p]');
      if (p) {
        const s = d.sents[+p.dataset.p];
        await Promise.race([playerReady, sleep(6000)]);
        try { player.seekTo(s[1], true); player.playVideo(); } catch (err) { /* */ }
        return;
      }
      const w = e.target.closest('.cv-w');
      if (w) vidPop(d, +w.closest('.cv-s').dataset.i, w, draw);
    };
    // 播到哪一句就標起來
    let cur = -1, curK = null, spLT = -1, spLN = 0, spLP = false;   // SPK2_20261226 上一次的時間：跳過去的不算播完
    (async () => {
      while (me === tok && document.getElementById('cvSents')) {
        await sleep(120);
        let t = -1;
        let playing = false;
        try { t = player && player.getCurrentTime ? player.getCurrentTime() : -1; playing = player.getPlayerState() === 1; } catch (e) { /* */ }
        if (playing) { const eb = document.getElementById('cvEnd'); if (eb && !eb.hidden) eb.hidden = true; }   // 又開始播（例如從 YouTube 的控制列）→ 收起片尾按鈕
        if (t < 0) continue;
        if (spHi) spHi(t);
        if (spkH && spkH.tick) spkH.tick(t, playing);   // SPW1_20261225
        if (sp && sp.lm) { const now = performance.now(); if (t < sp.v.t1) sp.jp = false; else if (spLT >= 0 && t - spLT > 1.5 + (spLP ? 2 * (now - spLN) / 1000 : 0)) sp.jp = true; spLN = now; spLP = playing; } spLT = t;   // SPK2_20261226 跳到今天這段後面：不算播完（回到今天這段再播完才算）
        if (sp && !sp.stopped && t >= sp.v.t1 && !sp.jp) { sp.stopped = true; try { player.pauseVideo(); } catch (e) { /* */ } spEnd(sp, me); }   // 完整版：念完這一組的字就停，去練習
        let k = -1;
        for (let i = 0; i < d.sents.length; i++) if (d.sents[i][1] <= t + 0.15) k = i; else break;
        if (spkH && spkH.busy() && spkH.cur() != null) k = spkH.cur();   // 跟讀中：停在正在念的這一句，念完才換下一句
        // 逐字：這一句裡念到哪一段
        const wt = k >= 0 ? d.sents[k][6] || [] : [];
        let kk = -1;
        for (let i = 0; i < wt.length; i++) if (wt[i] <= t + 0.05) kk = i; else break;
        const el = kk >= 0 && t < d.sents[k][2] + 0.3 ? sents.querySelector(`.cv-s[data-i="${k}"] .cv-k[data-k="${kk}"]`) : null;
        if (el !== curK) { if (curK) curK.classList.remove('now'); if (el) el.classList.add('now'); curK = el; }
        if (k === cur) continue;
        if (!document.getElementById('cnrPop') || !capF || !capF.contains(document.getElementById('cnrPop'))) capDraw(k);   // 全螢幕的字幕跟著換（正在看字的意思時先不換）
        const els = sents.querySelectorAll('.cv-s');
        if (cur >= 0 && els[cur]) els[cur].classList.remove('on');
        cur = k;
        if (k >= 0 && els[k]) {
          els[k].classList.add('on');
          if (playing && document.getElementById('cvFollow').checked && !document.getElementById('cnrPop') && els[k].getClientRects().length) {   // FX7_TDP1_20261226 藏起來的句子不捲
            // 手機橫拿時字幕在右邊自己捲：捲那一欄就好；平常捲整頁
            if (sents.scrollHeight > sents.clientHeight + 4 && getComputedStyle(sents).overflowY !== 'visible') {
              const a = els[k].getBoundingClientRect(), b = sents.getBoundingClientRect();
              sents.scrollTo({ top: sents.scrollTop + a.top - b.top - sents.clientHeight / 2 + a.height / 2, behavior: 'smooth' });
            } else if (sp && document.getElementById('spW')) {   // 短影片：這一句貼齊在字卡下面（上一句的中文不要露出來）
              const top = (document.body.classList.contains('sp-full') ? 0 : document.getElementById('cvTitle').offsetHeight) + document.getElementById('cvBox').offsetHeight + document.getElementById('spW').offsetHeight;   // 影片和字卡黏在上面時，字卡下緣的位置
              window.scrollTo({ top: window.scrollY + els[k].getBoundingClientRect().top - top - 2, behavior: 'smooth' });
            } else els[k].scrollIntoView({ block: 'center', behavior: 'smooth' });
          }
        }
      }
    })();
  }

  /* ---------- 🎤 口說跟讀（2026-12-20 使用者）：影片一句一句播，每句播完換你念，系統判定有沒有說對 ----------
     用瀏覽器內建的語音辨識（Web Speech API，免費、不用 Azure）。只比對字，不挑發音：大約 8 成的字對就過
     （短句可以錯 1 個字），大小寫、標點、縮寫（I'm＝I am）、數字（3＝three）都放寬。
     過了：金錢聲＋金幣（冒險版、單字術：每句第一次 1,200，之後重念同一句 200，同一句每天算一次；一般版沒有金幣），自動下一句。
     沒過：再播一次那句重念；連續 3 次沒過就停下來等按。不支援語音辨識（iPhone 某些瀏覽器、LINE 內建瀏覽器）：念完按「✓ 我念過了」。
     開關記在這台裝置（spkOn，預設開）。整塊在這裡（spkSetup），openVid 只呼叫一次 */
  const SPK_KEY = 'spkOn';
  const SPK_COIN = VER === 'jhvocab-game';   // 冒險版、單字術有金幣；一般版沒有（2026-12-20 使用者）
  const SPK_FIRST = 1000, SPK_AGAIN = 200;
  const SPK_CSS = `
  .spk-tg { position:absolute; left:8px; top:8px; z-index:7; border:0; border-radius:999px; background:rgba(0,0,0,.6); color:#fff; font:inherit; font-size:15px; font-weight:700; padding:6px 12px; cursor:pointer; }
  .spk-tg.on { background:#e8590c; }
  .cnr-vid > div.spk-p { position:absolute; inset:auto 0 0 0; width:auto; height:auto; z-index:5; background:rgba(10,14,28,.88); color:#fff; padding:8px 12px 10px; max-height:80%; overflow-y:auto; text-align:center; box-sizing:border-box; }
  .cnr-vid > div.spk-p[hidden] { display:none !important; }
  .cnr-vid > div.spk-p.mini { inset:8px auto auto 8px; border-radius:999px; padding:0 10px; height:32px; line-height:32px; font-size:13px; font-weight:700; background:rgba(0,0,0,.6); white-space:nowrap; overflow:hidden; pointer-events:none; } @media (max-width:480px) { .cnr-vid > div.spk-p.mini { font-size:12px; padding:0 7px; } }
  .cnr-vid > div.spk-p:not(.mini) { inset:0; max-height:none; display:flex; flex-direction:column; justify-content:center; align-items:center; gap:4px; padding:44px 14px 12px; }
  .spk-en { font-size:30px; line-height:1.3; font-weight:700; margin:2px 0 6px; max-width:100%; }
  .spk-en .ok { color:#8ce99a; } .spk-en .no { color:#ffe8a3; }
  .spk-en.live span { transition:color .15s; } .spk-en.live .ok { color:#69db7c; text-shadow:0 0 10px rgba(105,219,124,.6); } .spk-en.live .no { color:#fff; text-decoration:none; }   /* 念的時候原句即時變綠（2026-12-21 使用者） */
  .spk-st { font-size:18px; margin:2px 0 6px; }
  .spk-turn { display:inline-flex; align-items:center; gap:8px; background:#ff922b; color:#fff; font-size:26px; font-weight:900; padding:6px 22px; border-radius:999px; margin:4px 0 8px; box-shadow:0 0 0 0 rgba(255,146,43,.7); animation:spkRing 1.3s ease-out infinite; }
  .spk-turn.wait { background:#868e96; animation:none; box-shadow:none; }
  @keyframes spkRing { 0% { box-shadow:0 0 0 0 rgba(255,146,43,.75); } 100% { box-shadow:0 0 0 18px rgba(255,146,43,0); } }
  .spk-heard { font-size:30px; line-height:1.3; font-weight:400; color:#adb5bd; margin:2px 0 10px; } .spk-heard b { color:#ced4da; font-weight:400; }   /* 自己念的字：一樣大、灰色、不粗體（2026-12-21 使用者） */
  .spk-b button.mine { background:#ffe066; color:#3b2a00; font-size:21px; padding:13px 26px; min-height:54px; border-radius:14px; box-shadow:0 3px 0 rgba(0,0,0,.3); }
  .spk-auto { display:inline-flex; align-items:center; gap:10px; font-size:18px; font-weight:600; color:#fff; margin-top:10px; padding:9px 16px; border-radius:12px; background:rgba(255,255,255,.14); cursor:pointer; } .spk-auto input { width:26px; height:26px; accent-color:#ffe066; cursor:pointer; }
  .spk-auto { font-size:20px; padding:10px 18px; gap:12px; } .spk-auto input { -webkit-appearance:none; appearance:none; width:36px; height:36px; margin:0; flex:0 0 auto; border:3px solid #fff; border-radius:9px; background:rgba(0,0,0,.3); display:grid; place-content:center; } .spk-auto input:checked { background:#ffe066; border-color:#ffe066; } .spk-auto input:checked::after { content:'✓'; color:#3b2a00; font-size:26px; font-weight:900; line-height:1; }
  /* 12-21：內容比影片高時（手機），置中會把最上面的句子擠出看不到 → 改成放得下才置中，放不下從上面開始可捲 */
  .cnr-vid > div.spk-p:not(.mini) { justify-content:flex-start; } .cnr-vid > div.spk-p:not(.mini) > :first-child { margin-top:auto; } .cnr-vid > div.spk-p:not(.mini) > :last-child { margin-bottom:auto; }
  @media (max-width:480px), (max-height:480px) { .spk-b button.mine { font-size:17px; padding:9px 16px; min-height:44px; } .spk-auto { font-size:16px; padding:6px 12px; margin-top:6px; gap:8px; } .spk-auto input { width:30px; height:30px; } .spk-auto input:checked::after { font-size:22px; } .cnr-vid > div.spk-p:not(.mini) { padding:34px 8px 6px; gap:2px; } .spk-turn { margin:2px 0 4px; } .spk-tg { top:4px; left:4px; } }
  .spk-b { display:flex; gap:8px; justify-content:center; flex-wrap:wrap; }
  .spk-b button { border:0; border-radius:12px; font:inherit; font-size:16px; font-weight:700; padding:9px 14px; cursor:pointer; background:#fff; color:#1d2433; }
  .spk-b button.main { background:#2f6fe4; color:#fff; font-size:18px; padding:10px 22px; }
  .spk-mic { display:inline-block; animation:spkPulse 1s ease-in-out infinite; }
  @keyframes spkPulse { 50% { transform:scale(1.35); } }
  .spk-pass { color:#8ce99a; font-weight:800; font-size:19px; }
  .spk-combo { font-size:40px; font-weight:900; color:#ffd43b; text-shadow:0 0 12px rgba(255,170,0,.9), 0 2px 0 #b35c00; animation:spkPop .7s cubic-bezier(.2,1.6,.4,1) both, spkGlow 1s ease-in-out .7s infinite alternate; margin:0 0 4px; }
  @keyframes spkPop { 0% { transform:scale(.2) rotate(-8deg); opacity:0; } 100% { transform:scale(1) rotate(0); opacity:1; } }
  @keyframes spkGlow { to { text-shadow:0 0 22px rgba(255,200,0,1), 0 2px 0 #b35c00; } }
  .spk-x2 { display:inline-block; margin-left:6px; color:#fff3bf; font-size:.9em; animation:spkPop .6s .25s cubic-bezier(.2,1.6,.4,1) both; }
  @media (max-width:480px) { .spk-combo { font-size:28px; } }
  .cv-s.spk-done .cv-play-btn { background:#d3f9d8; border-color:#69db7c; color:#2b8a3e; }
  @media (max-width:480px) { .spk-en { font-size:23px; } .spk-turn { font-size:21px; padding:5px 16px; } .spk-heard { font-size:23px; } .cnr-vid > div.spk-p:not(.mini) { padding:40px 8px 8px; } .spk-b button { font-size:15px; padding:8px 11px; } .spk-b button.main { font-size:16px; padding:9px 16px; } .spk-tg { font-size:13px; padding:5px 10px; } }
  .cv-vid:fullscreen .spk-en { font-size:40px; } .cv-vid:fullscreen .spk-heard { font-size:40px; }
  .cv-vid.spk-on .cv-cap { display:none !important; }
  .spk-hg { position:fixed; inset:0; z-index:9999; background:rgba(10,8,30,.72); display:flex; align-items:center; justify-content:center; padding:16px; }
  .spk-hg-c { background:linear-gradient(160deg,#2b2350,#4a3a12); color:#fff; border:2px solid #ffd43b; border-radius:18px; padding:22px 26px; text-align:center; max-width:340px; box-shadow:0 0 40px rgba(255,212,59,.45); animation:spkPop .5s cubic-bezier(.2,1.6,.4,1) both; }
  .spk-hg-i { font-size:64px; line-height:1; animation:spkGlow 1.6s ease-in-out infinite; } .spk-hg-t { font-size:24px; font-weight:900; color:#ffe066; margin:10px 0 6px; } .spk-hg-d { font-size:15px; line-height:1.6; color:#e9ecef; margin-bottom:14px; }
  .cnr-tv { display:flex; flex-direction:column; gap:2px; width:100%; text-align:left; padding:10px 14px; border-radius:14px; border:2px solid #ff922b; background:linear-gradient(135deg,#fff4e6,#ffe8cc); color:#7a3e00; text-decoration:none; cursor:pointer; font:inherit; }
  .cnr-tv b { font-size:17px; } .cnr-tv small { font-size:13px; color:#8a5a2b; } .cnr-tv.done { border-color:#69db7c; background:#ebfbee; color:#2b8a3e; } .cnr-tv.done small { color:#2f9e44; }
  .cnr-tv.hi { animation:spkRing 1.3s ease-out 4; }`;
  // 金錢聲（叮鈴：兩個方波音，像撿到金幣）
  let spkAC = null;
  function spkCoinSnd(big) {
    try {
      spkAC = spkAC || new (window.AudioContext || window.webkitAudioContext)();
      if (spkAC.state === 'suspended') spkAC.resume();
      const t = spkAC.currentTime;
      // big：連擊（每連對 3 句）→ 一串更長更響的金幣聲
      (big ? [[988, 0, 0.08], [1319, 0.07, 0.12], [988, 0.18, 0.08], [1319, 0.25, 0.12], [1568, 0.36, 0.1], [2093, 0.46, 0.6]] : [[988, 0, 0.09], [1319, 0.08, 0.45]]).forEach(([f, at, dur]) => {
        const o = spkAC.createOscillator(), g = spkAC.createGain();
        o.type = 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(big ? 0.13 : 0.08, t + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
        o.connect(g); g.connect(spkAC.destination); o.start(t + at); o.stop(t + at + dur + 0.02);
      });
    } catch (e) { /* */ }
  }
  // 比對：把句子變成一串字（小寫、去標點、縮寫展開、數字變英文字）
  const SPK_CT = { "i'm": 'i am', "won't": 'will not', "can't": 'can not', "cannot": 'can not', "shan't": 'shall not', "let's": 'let us', "gonna": 'going to', "wanna": 'want to', "gotta": 'got to', "o'clock": 'oclock', "ok": 'okay', "mr": 'mister', "mrs": 'missus', "ms": 'miss', "dr": 'doctor', "mom": 'mum', "mommy": 'mummy', "tv": 't v' };
  const SPK_FILL = new Set(['hmm', 'hm', 'hmmm', 'um', 'umm', 'uh', 'uhh', 'ah', 'ahh', 'oh', 'ooh', 'wow', 'huh', 'er', 'erm', 'eh', 'mm', 'mmm', 'ha', 'haha', 'hahaha', 'aha', 'whoa', 'oops', 'yay', 'phew', 'ugh', 'aw', 'aww', 'shh', 'psst', 'achoo']);
  const SPK_IS = new Set(['it', 'that', 'what', 'he', 'she', 'there', 'here', 'where', 'who', 'how', 'this', 'everything', 'nothing', 'something', 'everyone', 'when', 'why']);
  const SPK_N1 = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const SPK_N10 = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const SPK_ORD = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth', 6: 'sixth', 7: 'seventh', 8: 'eighth', 9: 'ninth', 10: 'tenth', 11: 'eleventh', 12: 'twelfth', 20: 'twentieth', 21: 'twenty first', 30: 'thirtieth' };
  function spkNum(n) {
    if (n < 20) return SPK_N1[n];
    if (n < 100) return SPK_N10[Math.floor(n / 10)] + (n % 10 ? ' ' + SPK_N1[n % 10] : '');
    if (n < 1000) return SPK_N1[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + spkNum(n % 100) : '');
    if (n >= 1100 && n < 2000 && n % 100) return spkNum(Math.floor(n / 100)) + ' ' + spkNum(n % 100);   // 1990 → nineteen ninety
    if (n < 1e6) return spkNum(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ' ' + spkNum(n % 1000) : '');
    return String(n);
  }
  function spkWords(s) {
    let t = String(s || '').toLowerCase().replace(/[’‘`´]/g, "'").replace(/[“”"]/g, ' ').replace(/\$(\d+)/g, '$1 dollars').replace(/(\d),(\d{3})/g, '$1$2').replace(/%/g, ' percent').replace(/&/g, ' and ');
    t = t.replace(/(\d+)(st|nd|rd|th)\b/g, (m, n) => ' ' + (SPK_ORD[+n] || spkNum(+n)) + ' ');
    t = t.replace(/(\d+):(\d\d)/g, (m, h, mm) => ' ' + spkNum(+h) + ' ' + (+mm ? spkNum(+mm) : 'oclock') + ' ');
    t = t.replace(/\d+/g, m => ' ' + (m.length > 7 ? m : spkNum(+m)) + ' ');
    const out = [];
    for (let w of t.split(/[^a-z']+/)) {
      w = w.replace(/^'+|'+$/g, '');
      if (!w || SPK_FILL.has(w)) continue;   // 嗯、啊、哇這類語助詞：辨識常常聽不出來，不算
      if (SPK_CT[w]) { out.push(...SPK_CT[w].split(' ')); continue; }
      let m;
      if ((m = w.match(/^(.+)n't$/))) { out.push(m[1] === 'ca' ? 'can' : m[1] === 'wo' ? 'will' : m[1], 'not'); continue; }
      if ((m = w.match(/^(.+)'(re|ve|ll|d|m)$/))) { out.push(m[1], { re: 'are', ve: 'have', ll: 'will', d: 'would', m: 'am' }[m[2]]); continue; }
      if ((m = w.match(/^(.+)'s$/))) { out.push(m[1]); if (SPK_IS.has(m[1])) out.push('is'); continue; }   // it's → it is；Tom's → tom
      out.push(w.replace(/'/g, ''));
    }
    return out;
  }
  const SPK_HOM = [['to', 'too', 'two'], ['for', 'four'], ['one', 'won'], ['right', 'write'], ['hear', 'here'], ['know', 'no'], ['see', 'sea'], ['by', 'buy', 'bye'], ['i', 'eye'], ['their', 'there'], ['wear', 'where'], ['meet', 'meat'], ['our', 'hour'], ['son', 'sun'], ['weak', 'week'], ['road', 'rode'], ['blue', 'blew'], ['ate', 'eight'], ['new', 'knew'], ['its', 'it'], ['hi', 'high'], ['oh', 'o'], ['mum', 'mom', 'mam'], ['yeah', 'yes', 'yep', 'ya'], ['okay', 'ok'], ['whole', 'hole'], ['flower', 'flour'], ['tail', 'tale'], ['wait', 'weight'], ['peace', 'piece']];
  const spkHomOf = new Map(); SPK_HOM.forEach(g => g.forEach(w => spkHomOf.set(w, g)));
  function spkLev(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 9;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  const spkStem = w => w.replace(/(ies|es|s|ed|ing)$/, '');
  function spkSame(a, b) {
    if (a === b) return true;
    const g = spkHomOf.get(a); if (g && g.includes(b)) return true;
    if (a.length >= 4 && b.length >= 4 && (spkStem(a) === spkStem(b) || spkLev(a, b) <= 1)) return true;   // 單複數、時態、小拼法差（colour/color）都放過
    return false;
  }
  // 目標句的每個字有沒有說到（照順序比，LCS）；回傳 [對了幾個, 每個字對不對]
  function spkMatch(tw, hw) {
    const n = tw.length, m = hw.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = spkSame(tw[i], hw[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const hit = new Array(n).fill(false);
    for (let i = 0, j = 0; i < n && j < m;) {
      if (spkSame(tw[i], hw[j]) && L[i][j] === L[i + 1][j + 1] + 1) { hit[i] = true; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
    }
    return [L[0][0], hit];
  }
  /* 判分放寬（2026-12-24 學生回報：很簡單的句子也一直說念不好）：寧可放過，不要誤判
     角色名字和句子中間大寫的專有名詞不計分（辨識常聽成別的字）；其他字念到約三分之二就過 */
  const SPK_NAMES = new Set(['pip', 'tink', 'mo', 'vee']);
  const SPK_CAPOK = new Set(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december', 'english', 'chinese', 'american', 'taiwan', 'christmas', 'internet', 'day', 'new', 'year', 'years', 'eve', 'i']);   // 這些是要學的字，照樣算
  // 和 spkWords(整句) 對齊：每個字要不要計分（true＝不計分）
  function spkOpt(s) {
    const out = []; let start = true;
    for (const c of String(s || '').split(/\s+/)) {
      const ws = spkWords(c), core = c.replace(/^[^A-Za-z]+/, ''), low = core.toLowerCase().replace(/[’‘`´]/g, "'").replace(/'s?\b.*$|[^a-z].*$/, '');
      const nm = SPK_NAMES.has(low) || (!start && /^[A-Z][a-z]/.test(core) && !/^I['’]/.test(core) && !SPK_CAPOK.has(low.replace(/s$/, '')) && !SPK_CAPOK.has(low));
      ws.forEach((w, j) => out.push(nm && j === 0));
      if (/[A-Za-z0-9]/.test(c)) start = /[.!?…:"”]$/.test(c) && !/^(Mr|Mrs|Ms|Dr)\.$/.test(c);
    }
    return out.length === spkWords(s).length ? out : spkWords(s).map(() => false);
  }
  // iPhone／iPad（2026-12-24）：iOS 辨識第一次之後可能變聾（WebKit bug 321436）→ 每次先說「換你了」再開始聽，而且不中途切斷
  // iPad 的 Safari 預設假裝成 Mac，用觸控點數認；網址 ?iosfix=1 顯示測試列（比較提示音），?iosfix=0 這次先關掉
  const SPK_IOSDEV = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const spkIosQ = (/[?&]iosfix=([01])/.exec(location.search) || [])[1];
  // REC1_20261226 手機／平板：麥克風一次只能給一個用，不能邊判斷邊錄
  const SPK_AND = !SPK_IOSDEV && (/Android/i.test(navigator.userAgent) || (/Linux/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 && !matchMedia('(any-pointer: fine)').matches));
  const SPK_MOB = SPK_IOSDEV || SPK_AND || /Mobile/i.test(navigator.userAgent);
  const SPK_IOS = SPK_IOSDEV && 'speechSynthesis' in window && spkIosQ !== '0', SPK_IOST = SPK_IOS && spkIosQ === '1';
  if (SPK_IOS) document.addEventListener('click', () => spkSay(' ', 10), { capture: true, once: true });   // iOS 要在點擊時先叫一次語音，之後才能自動念
  const spkIosN = { ok: 0, no: 0 };   // 測試版畫面上的計數：聽到幾次、沒聽到幾次
  // 開始聽之前的提示，三種可在畫面上切換來比（使用者 12-24）：A 只有登、B 登＋幾乎聽不到的極短語音、C 中文「換你了」（使用者選的，預設）；念完才開始聽
  let spkCueK = 'C'; try { spkCueK = (SPK_IOST && localStorage.getItem('spkIosCue')) || 'C'; } catch (e) { /* */ }
  function spkDing() {
    try {
      spkAC = spkAC || new (window.AudioContext || window.webkitAudioContext)(); if (spkAC.state !== 'running') spkAC.resume();
      const t = spkAC.currentTime, o = spkAC.createOscillator(), g = spkAC.createGain();
      o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g); g.connect(spkAC.destination); o.start(t); o.stop(t + 0.2);
    } catch (e) { /* */ }
  }
  const spkCue = again => { if (spkCueK === 'C') return again ? spkSay('a', 3000, 0.01) : spkSay('換你了', 3000);   /* 句子中間停頓後接著聽：不出聲打斷他 */ spkDing(); return spkCueK === 'A' ? sleep(200) : spkSay('a', 3000, 0.01); };
  function spkSay(t, ms, vol) {   // 念一小句，念完（或逾時）才 resolve
    return new Promise(res => {
      let f = false; const fin = () => { if (!f) { f = true; res(); } };
      try { const u = spkSay.u = new SpeechSynthesisUtterance(t); u.lang = /[a-z]/i.test(t) ? 'en-US' : 'zh-TW'; u.rate = 1.3; if (vol != null) u.volume = vol; u.onend = fin; u.onerror = fin; speechSynthesis.speak(u); } catch (e) { fin(); }
      setTimeout(fin, ms || 4000);
    });
  }
  let spkTail = Promise.resolve();   // 上一次辨識自己結束了沒
  function spkLet(r) {   // 不切斷，等它自己結束（最多 6 秒）
    return spkTail = new Promise(res => { r.onresult = r.onerror = r.onstart = r.onaudiostart = null; r.onend = res; setTimeout(res, 6000); });
  }
  let spkDeaf = false;   // 這台收不到聲音：到重新整理前都用「我念過了」
  const spkNeed = n => n <= 2 ? Math.min(n, 1) : Math.ceil(n * 0.65);
  // 很短的句子（1、2 個要計分的字）：聽起來像就算（Sure 聽成 shore）
  const spkSkel = w => w.replace(/^wh/, 'w').replace(/^kn/, 'n').replace(/ck|c|q/g, 'k').replace(/ph/g, 'f').replace(/z/g, 's').replace(/(.)[aeiouyhw]+/g, '$1').replace(/(.)\1/g, '$1');
  const spkNear = (a, b) => spkSame(a, b) || (a.length >= 3 && b.length >= 2 && (spkSkel(a) === spkSkel(b) || (a.length >= 4 && spkLev(a, b) <= 1)));
  // hit＝每個字有沒有說到，opt＝不計分的字，any＝有沒有聽到他說話
  function spkPassOK(hit, opt, any) {
    let n = 0, got = 0;
    hit.forEach((h, i) => { if (!opt[i]) { n++; if (h) got++; } });
    return n ? got >= spkNeed(n) : !!any;
  }
  const SPK_SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;

  /* 今日任務「🎬 今天的影片跟讀」（2026-12-21 使用者：加分項，念完算 1 組，不算清心印）
     單字術：挑一段短影片（今天要複習的字出現最多的那一課，沒有的話挑下一段還沒念完的），存 tv = { d: 日期, id: 短片id } 讓同一天都是同一段
     冒險版／一般版：自己的影片在單字術，卡片連過去 */
  const TV_URL = 'https://wordshu.pages.dev/?tv=1';
  async function tvPick(p) {
    const st = load(), D = ymd();
    const cat = await ownLoad(), L = [];
    for (const lv of cat.levels || []) for (const bk of lv.books || []) for (const ls of bk.lessons || []) if (spSegs(ls).length) L.push({ ls, deck: lv.deck || (lv.id === 'jh' ? 'jhh' : '') });
    if (!L.length) return null;
    const segOf = id => { for (const x of L) { const v = spSegs(x.ls).find(v => v.id === id); if (v) return { x, v, no: spSegs(x.ls).indexOf(v) + 1 }; } return null; };
    const cu = (st.lmap || {}).cur || {}, W = ngTop(st), cd = W ? W[0] : cu.d || '', cl = W ? lkL(W[1][0]) : cu.l || '', ck = cd + '|' + cl;   // LK4_20261227 現在這一課
    if (st.tv && st.tv.d === D && (st.tv.k == null || st.tv.k === ck || st.tvd === D)) { const r = segOf(st.tv.id); if (r) return r; }
    if (!wcDecks) await loadDecks();   // RSM1226 選今天的影片要比對全部課本字庫
    const byId = new Map(allP().map(w => [w.id, w])), rv = p.groups.filter(g => !(g.b.fresh || g.b.stage === 1)), src = rv.length ? rv : p.groups, want = new Set();
    for (const g of src) for (const id of g.ids) { const w = byId.get(id); if (w) want.add(String(w.w).toLowerCase()); }
    const hg = st.hg || {}, open = x => spSegs(x.ls).find(v => !hg[v.id]);
    let best = null, bs = 0;
    for (const x of L) {
      const dk = DECKS()[x.deck]; if (!dk || !want.size) continue;
      const n = (dk.words || []).filter(w => w.les === x.ls.les && want.has(String(w.w).toLowerCase())).length;
      if (n > bs) { bs = n; best = x; }
    }
    const me = L.find(x => x.deck === cd && x.ls.les === cl), x = best || me || L.find(open) || L[0], v = open(x) || spSegs(x.ls)[0];
    { const s2 = load(); s2.tv = best ? { d: D, id: v.id } : { d: D, id: v.id, k: ck }; save(s2); }   // PTS2：等網路的時候別的地方可能存過，重讀再寫
    return { x, v, no: spSegs(x.ls).indexOf(v) + 1 };
  }
  async function tvCard(p) {
    const el = document.getElementById('cnrTv'); if (!el) return;
    if (!document.getElementById('spkCss')) { const st = document.createElement('style'); st.id = 'spkCss'; st.textContent = SPK_CSS; document.head.appendChild(st); }
    const done = load().tvd === ymd();
    if (!OWN) {   // 冒險版／一般版：連到單字術
      el.innerHTML = `<a class="cnr-tv${done ? ' done' : ''}" href="${TV_URL}" target="_blank" rel="noopener"><b>🎬 今天的影片跟讀${done ? ' ✓' : ''}</b><small>約 1–2 分鐘・在單字術念，念完算 1 組（加分）</small></a>`;
      return;
    }
    let r = null; try { r = await tvPick(p); } catch (e) { /* */ }
    if (!r || !el.isConnected) return;
    el.innerHTML = `<button class="cnr-tv${done ? ' done' : ''}" id="cnrTvGo"><b>🎬 今天的影片跟讀${done ? ' ✓' : ''}</b><small>${esc(((DECKS()[r.x.deck] || {}).name || '') + ' ' + (r.x.ls.les || r.x.ls.name))}｜${esc(r.x.ls.title)}・第 ${r.no} 段・約 1–2 分鐘・${done ? '今天完成了，可以再念' : '念完算 1 組（加分）'}</small></button>`;
    if (!done && /[?&]tv=1/.test(location.search) && !sessionStorage.getItem('tvHi')) { sessionStorage.setItem('tvHi', '1'); el.firstChild.classList.add('hi'); el.scrollIntoView({ block: 'center' }); }
    const go = el.querySelector('#cnrTvGo'); if (go) go.onclick = () => { Speech.unlock(); spFsReq(); spPlay(r.v.id, false, true); };
  }
  // 拿到光陰沙的小視窗（2026-12-21 使用者：「光陰沙漏」改名「光陰沙」）
  // 2026-12-22 使用者「每念完3整支跟讀影片 才給」：新規則開始後念完的影片記在 hg3（各裝置合併＝聯集），每 HG_PER 支給 1 份；hgG＝新規則已經給了幾份（合併取大的，不會重複給）
  //   改規則前念完的影片（只在 hg 裡）不算進新進度、之前拿到的也不扣
  const HG_PER = 3;
  const hgU = st => { const h = st.hg3 || {}; return Object.keys(h).length + Object.keys(st.hw3 || {}).filter(k => !h[k]).length / 2; };   // SPW1_20261225
  const hgProg = () => { try { return hgU(load()) % HG_PER; } catch (e) { return 0; } };
  // 別台念完的影片同步過來後湊滿 3 支、但還沒給 → 打開跟讀時補給（先存 hgG 再給，不會重複）
  function hgSettle() {
    try {
      if (!(SPK_COIN && typeof Game !== 'undefined' && Game.addHg && (!Game.on || Game.on()))) return;
      const st = load(), n3 = hgU(st), t = Math.floor(n3 / HG_PER), give = t - (st.hgG || 0);
      if (give <= 0) return;
      st.hgG = t; save(st); for (let i = 0; i < give; i++) Game.addHg(); setTimeout(() => spkHgPop(give, n3 % HG_PER), 700);
    } catch (e) { /* */ }
  }
  function spkHgPop(give, k) {
    const w = document.createElement('div'); w.className = 'spk-hg';
    w.innerHTML = give ? `<div class="spk-hg-c"><div class="spk-hg-i">⏳</div><div class="spk-hg-t">得到「光陰沙」×${give} 份</div><div class="spk-hg-d">${give > 1 ? `一次湊滿 ${give} 份了！` : `又湊滿 ${HG_PER} 了！`}<br>光陰沙放在「我的角色」的儲物袋，<br>撒進靈魚池，魚會長得更快……<br><small>念完 1 支影片算 1、只看影片或純聽讀 1 篇算 0.5，滿 ${HG_PER} 得 1 份</small></div><button type="button" class="btn primary">收下</button></div>`
      : `<div class="spk-hg-c"><div class="spk-hg-i">⏳</div><div class="spk-hg-t">⌛ 光陰沙 ${k}/${HG_PER}</div><div class="spk-hg-d">這支影片每一句都跟讀過了！<br>再湊 ${HG_PER - k} 就得 1 份光陰沙<br><small>念完 1 支算 1、只看影片或純聽讀算 0.5</small></div><button type="button" class="btn primary">好</button></div>`;
    w.onclick = e => { if (e.target === w || e.target.closest('button')) w.remove(); };
    (document.fullscreenElement || document.body).appendChild(w);
    try { spkCoinSnd(true); } catch (e) { /* */ }
  }
  function spkSetup(o) {
    const { d, id, me, sp, box, sents, auto } = o;
    if (!box || !d || !(d.sents || []).length) return null;
    if (!document.getElementById('spkCss')) { const st = document.createElement('style'); st.id = 'spkCss'; st.textContent = SPK_CSS; document.head.appendChild(st); }
    // 這一次要念的句子（完整版分組：只念這一組的時間內）；沒有英文字的句子跳過
    const rng = sp && sp.v.vid !== sp.v.id ? [sp.v.t0 || 0, sp.v.t1 == null ? Infinity : sp.v.t1] : [-1, Infinity];
    const idx = d.sents.map((s, i) => i).filter(i => d.sents[i][1] >= rng[0] - 0.3 && d.sents[i][1] < rng[1] && spkWords(d.sents[i][3]).length);
    if (!idx.length) return null;
    const tg = document.createElement('button'); tg.type = 'button'; tg.className = 'spk-tg'; tg.id = 'spkTg';
    const p = document.createElement('div'); p.className = 'spk-p'; p.id = 'spkP'; p.hidden = true;
    box.appendChild(tg); box.appendChild(p);
    const S = { on: !!(sp && sp.tv) || localStorage.getItem(SPK_KEY) !== '0', active: false, k: 0, fails: 0, rec: null, gen: 0, passed: 0, coins: 0, silent: 0, mine: null, recUsed: false, noSR: spkDeaf };
    const alive = g => me === tok && box.isConnected && (g == null || g === S.gen);
    const drawTg = () => { tg.textContent = S.on ? '🎤 跟讀：開' : '🎤 跟讀：關'; tg.classList.toggle('on', S.on); };
    const stopRec = () => { const r = S.rec; S.rec = null; if (r && SPK_IOS) spkLet(r); else if (r) { r.onresult = r.onerror = r.onend = null; try { r.abort(); } catch (e) { /* */ } } };
    const halt = () => { S.gen++; S.active = false; clearTimeout(S.autoT); stopRec(); recOff(); if (sp) sp.stopped = false; };
    const sentEl = i => sents.querySelector(`.cv-s[data-i="${i}"]`);
    const show = (html, mini) => { p.hidden = false; p.classList.toggle('mini', !!mini); box.classList.toggle('spk-on', !mini); p.innerHTML = html;
      p.style.left = p.style.top = ''; if (mini) { const b = document.getElementById('spkTg'); if (b && b.offsetWidth) { p.style.left = b.offsetLeft + b.offsetWidth + 6 + 'px'; p.style.top = b.offsetTop + (b.offsetHeight - 32) / 2 + 'px'; } } };   // MAPFIX_20261224
    const enHtml = (i, hit) => {
      if (!hit) return esc(d.sents[i][3]);
      // 把原句的字和比對結果對起來：照順序，每個原句字展開後對到的字都有說到才算綠
      let q = 0;
      return d.sents[i][3].split(/(\s+)/).map(c => {
        if (!c || /^\s+$/.test(c)) return esc(c);
        const n = spkWords(c).length; if (!n) return /[A-Za-z]/.test(c) ? `<span class="ok">${esc(c)}</span>` : esc(c);   // 嗯、啊這類語助詞不算，直接當對
        const ok = hit.slice(q, q + n).every(Boolean); q += n;
        return `<span class="${ok ? 'ok' : 'no'}">${esc(c)}</span>`;
      }).join('');
    };
    const head = () => `第 ${S.k + 1}／${idx.length} 句`;
    const intro = () => (hgSettle(), show(`<div class="spk-st"><b>🎤 口說跟讀</b>：每句播完換你念，念對了自動下一句${SPK_COIN ? `（每句 +${SPK_FIRST.toLocaleString()} 金幣）` : ''}${SPK_COIN && typeof Game !== 'undefined' && Game.addHg && (!Game.on || Game.on()) ? `<br>⌛ 光陰沙 ${hgProg()}/${HG_PER}：念完 1 支影片算 1、只看影片或純聽讀 1 篇算 0.5，滿 ${HG_PER} 得 1 份` : ''}</div>
      <div class="spk-b"><button class="main" data-s="go">▶ 開始跟讀</button><button data-s="watch">${tdpAud(d) ? '純聽讀' : '只看影片'}</button></div>${autoBox()}`));
    // 播一句：從這句開頭播到結尾（多留 0.2 秒，不超過下一句），停住
    async function playSeg(g) {
      if (!player) await Promise.race([playerReady, sleep(8000)]);
      if (!alive(g)) return false;
      const i = idx[S.k], s = d.sents[i], nx = d.sents[i + 1];
      const end = Math.min(s[2] + 0.2, nx ? Math.max(nx[1] - 0.1, s[2] - 0.05) : Infinity);   // 不要播到下一句的開頭
      show(`🔊 ${head()}・先聽`, true);
      try { const eb = document.getElementById('cvEnd'); if (eb) eb.hidden = true; } catch (e) { /* */ }
      try { player.seekTo(s[1], true); player.playVideo(); } catch (e) { /* */ }
      const t0 = Date.now(), lim = (end - s[1] + 6) * 1000;
      let pausedAt = 0;
      while (alive(g)) {
        await sleep(50);
        let t = 0, st = -1;
        try { t = player.getCurrentTime(); st = player.getPlayerState(); } catch (e) { /* */ }
        if (t >= end - 0.03 || st === 0) break;
        if (st === 2) { if (!pausedAt) pausedAt = Date.now(); continue; }   // 自己按了暫停：等他再按播放
        if (pausedAt) pausedAt = 0;
        if (Date.now() - t0 > lim + 60000) break;
      }
      if (!alive(g)) return false;
      try { player.pauseVideo(); } catch (e) { /* */ }
      return true;
    }
    // 換你念：語音辨識（沒有就等「我念過了」）
    // 錄自己念的（2026-12-21 使用者）：只留最後一句，給「🎧 聽我剛剛念的」；不上傳、不存
    const recOK = () => !SPK_MOB && autoMine() && !S.noRecord && localStorage.getItem('spkNoRec') !== '1' && window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    async function recStart() {
      if (!recOK()) return;
      try {
        if (!S.stream || !S.stream.active) S.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        const mr = new MediaRecorder(S.stream), ch = [];
        mr.ondataavailable = e => { if (e.data && e.data.size) ch.push(e.data); };
        mr._done = new Promise(res => { mr.onstop = () => res(ch.length ? new Blob(ch, { type: mr.mimeType || 'audio/webm' }) : null); });
        mr.start(); S.mr = mr; S.recUsed = true;
      } catch (e) { S.noRecord = true; }
    }
    // 錄音裡有沒有人聲（約 0.25 秒以上夠大聲）
    async function spkLoud(url) {
      try {
        const ab = await (await fetch(url)).arrayBuffer();
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return false;
        const ac = new C();
        const buf = await new Promise((res, rej) => { const p = ac.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
        try { ac.close(); } catch (e) { /* */ }
        const x = buf.getChannelData(0), w = Math.max(1, Math.round(buf.sampleRate * 0.02));
        let n = 0;
        for (let a = 0; a + w <= x.length; a += w) { let q = 0; for (let k = a; k < a + w; k += 2) q += x[k] * x[k]; if (Math.sqrt(q / (w / 2)) > 0.03) n++; }
        return n >= 12;
      } catch (e) { return false; }
    }
    async function recStop() {
      const mr = S.mr; S.mr = null;
      if (!mr) return;
      try { if (mr.state !== 'inactive') mr.stop(); const b = await Promise.race([mr._done, sleep(1500).then(() => null)]); if (b) { if (S.mine) URL.revokeObjectURL(S.mine); S.mine = URL.createObjectURL(b); } } catch (e) { /* */ }
    }
    const recOff = () => { try { if (S.mr && S.mr.state !== 'inactive') S.mr.stop(); } catch (e) { /* */ } S.mr = null; if (S.stream) { S.stream.getTracks().forEach(t => t.stop()); S.stream = null; } };
    const mineBtn = () => S.mine ? '<button class="mine" data-s="mine">🎧 聽我剛剛念的</button>' : '';
    // 自動回放自己的錄音（2026-12-21 使用者）：勾了就錄完先播一次自己念的，播完才往下；記在這台裝置
    const AUTOK = 'spkAutoMine2', autoMine = () => localStorage.getItem(AUTOK) === '1';   // 預設不勾、不錄音（使用者 12-21 晚：開錄音辨識變差）
    // 自動回放的勾選框：只要這台能錄音就一直顯示（2026-12-21 使用者找不到）；之前錄不到被關掉的，勾了就再試一次
    const recCan = () => !SPK_MOB && !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const autoBox = () => recCan() ? `<label class="spk-auto"><input type="checkbox" id="spkAutoMine"${autoMine() && recOK() ? ' checked' : ''}> 🎧 自動回放我的錄音${recOK() || !autoMine() ? '' : localStorage.getItem('spkNoRec') === '1' ? '（這台邊錄音會聽不到你念，所以先關掉；勾了會再試）' : '（這台剛才錄不到，勾選再試一次）'}</label>` : '';
    // REC1_20261226 錄一次聽聽看（Android）：這時辨識已經停了，單獨錄；念完停 1.5 秒自動收，先放開麥克風再播。只留在這一頁，不上傳、不存
    const redoCan = () => SPK_AND && !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const redoBtn = () => redoCan() ? '<button class="mine" data-s="redo">🎧 錄一次聽聽看</button>' : '';
    const dropMine = () => { try { if (S.au) S.au.pause(); } catch (e) { /* */ } if (S.mine) { URL.revokeObjectURL(S.mine); S.mine = null; } };
    async function redo(g) {
      const i = idx[S.k], en = `${typeof who === 'function' ? who(i) : ''}<div class="spk-en">${enHtml(i)}</div>`, nextB = m => `<button${m ? ' class="main"' : ''} data-s="next">下一句 ▶</button>`;
      const fail = msg => { if (!alive(g)) return; recOff(); show(`${en}<div class="spk-pass">✓ 這句已經過了</div><div class="spk-st">${msg}</div><div class="spk-b">${redoBtn()}${nextB(true)}</div>`); };
      dropMine();
      show(`${en}<div class="spk-turn wait" id="spkTurn">⏳ 準備麥克風…</div><div class="spk-b">${nextB()}</div>`);
      let st = null, why = '';
      for (let n = 0; n < 2 && !st; n++) {   // 辨識剛放開麥克風，系統可能慢一點：等一下，拿不到再試一次
        await sleep(n ? 800 : 250); if (!alive(g)) return;
        try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { why = e.name; if (why === 'NotAllowedError') break; }
      }
      if (!alive(g)) { if (st) st.getTracks().forEach(t => t.stop()); return; }   // 等的時候按了別的
      if (!st) return fail(why === 'NotAllowedError' ? '要允許用麥克風才能錄音' : '麥克風現在打不開，等一下再試');
      S.stream = st;
      let mr, ac = null, ms = 0, said = false;
      const ch = [];
      const acOff = () => { try { if (ac) ac.close(); } catch (e) { /* */ } ac = null; };
      try {
        mr = S.mr = new MediaRecorder(st);
        mr.ondataavailable = e => { if (e.data && e.data.size) ch.push(e.data); };
        mr._done = new Promise(res => { mr.onstop = mr.onerror = () => res(); });
        mr.start();
      } catch (e) { return fail('這台現在不能錄音'); }
      S.redoEnd = false;
      show(`${en}<div class="spk-turn" id="spkTurn"><span class="spk-mic">🔴</span> 錄音中，念這一句</div><div class="spk-st">念完會自動放給你聽</div><div class="spk-b"><button class="main" data-s="redoend">⏹ 念完了</button>${nextB()}</div>`);
      let an = null, buf = null;
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => {}); an = ac.createAnalyser(); an.fftSize = 2048; ac.createMediaStreamSource(st).connect(an); buf = new Float32Array(an.fftSize); } catch (e) { an = null; }
      const s1 = d.sents[i], t0 = Date.now(), max = Math.min(30000, Math.max(8000, (s1[2] - s1[1]) * 3000 + 5000));
      let base = 1, loud = 0, lastLoud = 0;
      while (alive(g) && !S.redoEnd && mr.state === 'recording' && Date.now() - t0 < max) {
        await sleep(60);
        if (!an) continue;
        an.getFloatTimeDomainData(buf); let q = 0; for (const x of buf) q += x * x;
        const v = Math.sqrt(q / buf.length); base = Math.min(base * 1.01 + 1e-5, Math.max(v, 0.002));   // 周圍的底噪
        if (v > Math.max(0.012, base * 3)) { ms = Date.now(); if (++loud >= 3) { said = true; lastLoud = ms; } } else if (Date.now() - ms > 300) loud = 0;
        if (said && Date.now() - lastLoud > 1500) break;   // 念完停 1.5 秒
      }
      acOff();
      if (!alive(g)) { recOff(); return; }
      try { if (mr.state !== 'inactive') mr.stop(); } catch (e) { /* */ }
      await Promise.race([mr._done, sleep(1500)]);
      recOff();   // 先放開麥克風再播：下一句才聽得到，聲音也才會從喇叭正常大聲
      if (!alive(g)) return;
      if (!ch.length) return fail('剛才沒有錄到，再試一次');
      S.mine = URL.createObjectURL(new Blob(ch, { type: mr.mimeType || 'audio/webm' }));
      show(`${en}<div class="spk-pass">🎧 這是你念的</div><div class="spk-b"><button class="mine" data-s="mine">🎧 再聽一次</button><button data-s="redo">🔴 再錄一次</button>${nextB(true)}</div>`);
      await sleep(250); if (alive(g)) playMine();
    }
    const playMine = () => new Promise(res => {   // 播自己剛剛念的；播完（或 15 秒）才 resolve
      if (!S.mine) return res(false);
      try { player.pauseVideo(); } catch (e) { /* */ }
      try { if (S.au) S.au.pause(); const a = S.au = new Audio(S.mine); let ok = false; const fin = () => { if (!ok) { ok = true; res(true); } };
        a.onended = fin; a.onerror = fin; setTimeout(fin, 15000); a.play().catch(fin); } catch (e) { res(false); }
    });
    // 結果畫面：勾了自動回放 → 先播錄音，播完再等 wait 毫秒做 then；沒勾 → 等 wait0 毫秒
    const afterResult = (g, wait0, wait, then) => {
      clearTimeout(S.autoT);
      if (!SPK_MOB && autoMine() && S.mine) { S.autoMine = true; playMine().then(() => { if (alive(g) && S.autoMine) S.autoT = setTimeout(() => { if (alive(g)) then(); }, wait); }); }
      else S.autoT = setTimeout(() => { if (alive(g)) then(); }, wait0);
    };
    p.addEventListener('change', e => { if (e.target.id === 'spkAutoMine') { try { localStorage.setItem(AUTOK, e.target.checked ? '1' : '0'); if (e.target.checked) { localStorage.removeItem('spkNoRec'); S.noRecord = false; } } catch (er) { /* */ } } });
    const gone = setInterval(() => { if (!box.isConnected || me !== tok) { clearInterval(gone); recOff(); if (S.mine) { URL.revokeObjectURL(S.mine); S.mine = null; } stopRec(); } }, 1500);
    async function listen(g) {
      const i = idx[S.k], tw = spkWords(d.sents[i][3]);
      const tail = '<button data-s="replay">🔁 再聽一次</button><button data-s="skip">⏭ 跳過</button><button data-s="stop">⏹ 結束跟讀</button></div>';
      if (!SPK_SR || S.noSR) {
        show(`<div class="spk-en">${enHtml(i)}</div><div class="spk-turn"><span class="spk-mic">🎤</span> 換你念！</div><div class="spk-st">念完按「我念過了」</div><div class="spk-b"><button class="main" data-s="said">✓ 我念過了</button>${tail}`);
        return;
      }
      const btns = '<div class="spk-b">' + tail;
      show(`<div class="spk-en live" id="spkEn">${enHtml(i)}</div><div class="spk-turn wait" id="spkTurn">⏳ 準備麥克風…</div><div class="spk-heard" id="spkHeard"></div>${btns}${autoBox()}${SPK_IOST ? `<div style="font-size:13px;opacity:.75;margin-top:8px">🧪 iPhone 測試版・聽到 ${spkIosN.ok} 次・沒聽到 ${spkIosN.no} 次<br>提示音 ${['A', 'B', 'C'].map(x => `<button data-cue="${x}" style="font-size:14px;padding:6px 12px;margin:4px 3px 0;border-radius:9px;border:0;${x === spkCueK ? 'background:#ffe066;color:#3b2a00;font-weight:700' : 'background:#fff;color:#1d2433'}">${{ A: 'A 只有登', B: 'B 登＋極短語音', C: 'C 換你了' }[x]}</button>`).join('')}</div>` : ''}`);
      if (S.mine) { URL.revokeObjectURL(S.mine); S.mine = null; }
      S.recUsed = false;
      await recStart();
      if (!alive(g)) { recOff(); return; }
      /* 一句可以分好幾段念（2026-12-24）：手機上一停頓辨識就結束 → 接著再聽，前面念到的字都留著；
         夠了就過，安靜一陣子才判分。 */
      const opt = spkOpt(d.sents[i][3]), few = opt.filter(x => !x).length <= 2;
      const hit = new Array(tw.length).fill(false), parts = [];   // parts：前面幾段聽到的話
      let heard = '', cur = '', done = false, began = false, tries = 0, quick = 0, empty = 0, quietT = 0;
      const dur = d.sents[i][2] - d.sents[i][1], tEnd = Date.now() + Math.max(12000, dur * 3500 + 8000);
      const allOK = () => hit.every((x, k) => x || opt[k]);
      const good = () => spkPassOK(hit, opt, !!heard);
      const score = txt => {
        const hw = spkWords(txt), all = parts.length ? spkWords(parts.join(' ') + ' ' + txt) : hw;
        for (const m of parts.length ? [hw, all] : [hw]) spkMatch(tw, m)[1].forEach((x, k) => { if (x) hit[k] = true; });
        if (few) tw.forEach((w, k) => { if (!hit[k] && hw.some(h => spkNear(w, h))) hit[k] = true; });
      };
      const close = wait => {   // 收尾：停止辨識，錄音多留一下，判分
        if (done || !alive(g)) return; done = true; clearTimeout(timer); clearTimeout(quietT); clearTimeout(S.passT); const live = SPK_IOS && S.rec; stopRec();
        (live ? spkTail : Promise.resolve()).then(() => setTimeout(() => recStop().then(async () => {
          if (!heard && S.recUsed && S.mine && !S.noRecord && await spkLoud(S.mine)) {   // 錄音裡有聲音、辨識卻沒聽到：這台不能一邊錄一邊聽
            if (!alive(g)) return;
            recOff(); S.noRecord = true; try { localStorage.setItem('spkNoRec', '1'); } catch (e) { /* */ }
            toast('這台不能一邊錄音一邊聽你念，先把錄音關掉，請再念一次'); listen(g); return;
          }
          judge(g, i, tw, hit, good(), heard);
        }), live ? 0 : wait || 0));
      };
      const timer = setTimeout(() => close(0), tEnd - Date.now());
      const quiet = ms => { clearTimeout(quietT); quietT = setTimeout(() => close(0), ms); };
      // 麥克風真的開始聽了才顯示「換你念！」（使用者 12-21：提示和真正開始錄的時間對不上）
      let rdy = false;
      const ready = () => { if (rdy || done || !alive(g)) return; rdy = true; const t = document.getElementById('spkTurn'); if (t) { t.classList.remove('wait'); t.innerHTML = '<span class="spk-mic">🎤</span> 換你念！'; } };
      if (!SPK_IOS) setTimeout(ready, 2500);
      const hear = () => {
        if (done || !alive(g)) return;
        const r = new SPK_SR(), t0 = Date.now(); let gotAny = false;
        if (!SPK_IOS) S.rec = r;
        cur = ''; tries++;
        r.lang = 'en-US'; r.interimResults = true; r.maxAlternatives = 5;
        r.continuous = !SPK_IOSDEV && !/Android|Mobile/i.test(navigator.userAgent);   // 電腦可以一直聽；手機一段一段接
        r.onaudiostart = ready; r.onstart = () => { began = true; setTimeout(ready, 700); };
        r.onresult = e => {
          if (done || !alive(g)) return;
          const rs = [...e.results], alts = Math.max(...rs.map(x => x.length));
          for (let a = 0; a < alts; a++) score(rs.map(x => (x[a] || x[0]).transcript).join(' '));
          cur = rs.map(x => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim();
          if (cur) gotAny = true;
          heard = [...parts, cur].filter(Boolean).join(' ');
          const h = document.getElementById('spkHeard'); if (h) h.textContent = '你說：' + heard;
          const en = document.getElementById('spkEn'); if (en) en.innerHTML = enHtml(i, hit.map((x, k) => x || (opt[k] && !!heard)));   // 一邊念，原句念到的字一邊變綠
          if (!heard) return;
          clearTimeout(S.passT);
          // 已經算對也等他念完（12-21 使用者：念得慢會被截掉）：全部字都對等 0.8 秒，否則安靜 2.5 秒才收，錄音再多留 0.7 秒
          if (good()) { clearTimeout(quietT); S.passT = setTimeout(() => close(700), allOK() ? 800 : 2500); }
          else quiet(3500);   // 還沒念完：停頓一下沒關係
        };
        r.onerror = e => {
          if (done || !alive(g)) return;
          const off = () => { done = true; clearTimeout(timer); clearTimeout(quietT); clearTimeout(S.passT); S.rec = null; };
          if (e.error === 'audio-capture' && S.mr) { off(); recOff(); S.noRecord = true; try { localStorage.setItem('spkNoRec', '1'); } catch (er) { /* */ } listen(g); return; }   // 這台不能一邊錄音一邊辨識：不錄了
          if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') {
            if (heard) { close(0); return; }   // 已經聽到一段，接著聽時才被擋：用聽到的判
            off(); recStop();
            if (!S.askedMic) { S.askedMic = true; show(`<div class="spk-en">${enHtml(i)}</div><div class="spk-st">要用麥克風才能聽你念。按下面的按鈕，跳出詢問時選「允許」。</div><div class="spk-b"><button class="main" data-s="mic">🎤 開始念</button><button data-s="said">✓ 我念過了</button><button data-s="skip">⏭ 跳過</button></div>`); return; }
            S.noSR = true; toast('這個瀏覽器不能用麥克風聽，改成念完按「我念過了」'); listen(g);
          } else if (e.error === 'network' || e.error === 'language-not-supported') { off(); S.noSR = true; toast('語音辨識連不上，改成念完按「我念過了」'); listen(g); }
        };
        r.onend = () => {
          if (done || !alive(g)) return;
          S.rec = null;
          if (cur) parts.push(cur);
          if (heard && good() && allOK()) return;   // passT 會收尾
          if (!heard) empty++;
          if (Date.now() - t0 < 400 && !gotAny) quick++;
          if (tries >= 8 || quick >= 3 || empty >= 2 || Date.now() > tEnd - 1500) { close(0); return; }
          setTimeout(hear, 120);   // 接著聽
        };
        if (SPK_IOS) {   // 等上一次結束 → 念一小句 → 馬上開始聽
          S.rec = null; if (heard) quiet(8000);
          spkTail.then(() => (!done && alive(g)) ? spkCue(tries > 1) : 0).then(() => {
            if (done || !alive(g)) return;
            S.rec = r; if (heard) quiet(4500);
            try { r.start(); } catch (e) { S.rec = null; close(0); }
          });
          return;
        }
        try { r.start(); } catch (e) { S.rec = null; if (tries > 1) { close(0); return; } done = true; clearTimeout(timer); clearTimeout(quietT); S.noSR = true; listen(g); }
      };
      hear();
      // 有些 App 內建的瀏覽器叫了辨識卻完全沒反應：給「我念過了」
      setTimeout(() => { if (began || heard || done || !alive(g)) return; const b = p.querySelector('.spk-b'); if (b && !b.querySelector('[data-s="said"]')) b.insertAdjacentHTML('afterbegin', '<button class="main" data-s="said">✓ 我念過了</button>'); }, 6000);
    }
    function judge(g, i, tw, hit, ok, heard) {
      if (!alive(g)) return;
      if (SPK_IOS) spkIosN[heard ? 'ok' : 'no']++;
      const opt = spkOpt(d.sents[i][3]), shown = hit.map((x, k) => x || (opt[k] && !!heard));
      if (ok) { S.ever = true; S.mute = 0; return pass(g, i, shown, heard); }
      // Android 一邊錄音一邊聽常常聽不到：先關掉錄音再聽一次，不算他一次（只關這一次，不記住）
      if (!heard && S.recUsed && recOK() && /Android/i.test(navigator.userAgent)) { recOff(); S.noRecord = true; return step(g, false); }
      S.fails++; S.streak = 0;   // 連擊重新算
      if (heard) S.tried = (S.tried || 0) + 1;
      // 念了兩次、都有聽到聲音 → 鼓勵一句就往下，算念過（2026-12-24：不要讓學生一直重來）
      if (heard && S.tried >= 2) return pass(g, i, shown, heard, false, true);
      // 一直收不到聲音（App 內建的瀏覽器；iOS 27 第一次聽完之後會變聾，WebKit bug 321436）：後面都改成「我念過了」，不要卡住
      S.mute = heard ? 0 : (S.mute || 0) + 1;
      if (heard) S.ever = true;
      if (S.mute >= (S.ever && !SPK_IOSDEV ? 3 : 2)) { S.noSR = spkDeaf = true; S.mute = 0; toast('這台好像收不到你的聲音，改成念完按「我念過了」'); return listen(g); }
      const auto = heard || S.fails < 2;   // 兩次都沒聽到聲音：停下來等他，不要一直重播
      const msg = heard ? '👍 很接近了！再聽一次，跟著念' : auto ? '還沒聽到你的聲音，靠近麥克風再試一次' : '麥克風好像沒聽到聲音。念完可以按「我念過了」';
      show(`<div class="spk-en">${enHtml(i, shown)}</div><div class="spk-st">${msg}</div>${heard ? `<div class="spk-heard">電腦聽到：<b>${esc(heard)}</b></div>` : ''}
        <div class="spk-b">${auto ? '' : '<button class="main" data-s="said">✓ 我念過了</button><button data-s="replay">🔁 再聽再念</button><button data-s="again">🎤 直接再念</button>'}${mineBtn()}<button data-s="skip">⏭ 跳過</button><button data-s="stop">⏹ 結束跟讀</button></div>${autoBox()}`);
      clearTimeout(S.autoT);
      if (auto) afterResult(g, heard ? 2200 : 1200, 600, () => step(g, true));
    }
    function pass(g, i, hit, heard, manual, soft) {   // soft＝念了兩次沒全聽懂，鼓勵後往下（連擊不加）
      S.fails = 0; S.tried = 0; S.passed++;
      // 連擊（2026-12-21 使用者）：每連續念對 3 句 → 「Perfect 連擊！」＋大金幣聲，那一句金幣 ×2；念錯或跳過就重算
      if (!soft) S.streak = (S.streak || 0) + 1;
      const combo = !soft && S.streak % 3 === 0;   // 2026-12-21 使用者：改成每 3 句
      let got = 0;
      if (SPK_COIN && typeof Game !== 'undefined' && Game.earn) {
        try {
          const st = load(); st.spk = st.spk || {};
          const a = st.spk[d.id] = st.spk[d.id] || [];
          const first = !a.includes(i);
          if (first) { a.push(i); save(st); ptAdd('s', ((st.spw || {})[d.id] || []).includes(i) || rdkHas(st, d.id, i) ? 0.5 : 1);   /* FX7_TDP1_20261226 */ if (((st.spw || {})[d.id] || []).length) wDone(); }
          got = Game.earn((first ? 'spk:' : 'spk2:') + d.id + ':' + i, (first ? SPK_FIRST : SPK_AGAIN) * (combo ? 2 : 1)) || 0;   // 同一句每天算一次
          S.coins += got;
        } catch (e) { /* */ }
      }
      if (!(SPK_COIN && typeof Game !== 'undefined' && Game.earn)) { try { const st = load(); st.spk = st.spk || {}; const a = st.spk[d.id] = st.spk[d.id] || []; if (!a.includes(i)) { a.push(i); save(st); ptAdd('s', ((st.spw || {})[d.id] || []).includes(i) || rdkHas(st, d.id, i) ? 0.5 : 1);   /* FX7_TDP1_20261226 */ if (((st.spw || {})[d.id] || []).length) wDone(); } } catch (e) { /* */ } }   // 一般版沒有金幣，也記念過的句子（修練點）
      if (got || !manual || combo) spkCoinSnd(combo);
      const el = sentEl(i); if (el) el.classList.add('spk-done');
      S.silent = 0;
      show(`<div class="spk-en">${hit ? enHtml(i, hit) : esc(d.sents[i][3])}</div>${combo ? `<div class="spk-combo">Perfect!${got ? ' <span class="spk-x2">💰💰x2</span>' : ''}</div>` : ''}<div class="spk-pass">${soft ? '💪 念得很認真！我們往下一句' : manual ? '✓ 好！' : '✓ 說對了！'}${got ? `　+${got.toLocaleString()} 金幣` : ''}</div>${heard ? `<div class="spk-heard">你說：<b>${esc(heard)}</b></div>` : ''}${S.mine || redoCan() ? `<div class="spk-b">${S.mine ? mineBtn() : redoBtn()}<button data-s="next">下一句 ▶</button></div>${autoBox()}` : ''}`);
      afterResult(g, S.mine || redoCan() ? 2600 : soft ? 1800 : got ? 1300 : 900, 500, () => next(g));   // 有錄音沒勾自動回放：多停一下，讓他可以按「聽我剛剛念的」
    }
    function next(g) {
      S.k++;
      if (S.k >= idx.length) return finish(g);
      step(g, true);
    }
    function finish(g) {
      S.active = false;
      // 光陰沙（2026-12-21 使用者，原名光陰沙漏；2026-12-22 改成每念完 3 支給 1 份，見 HG_PER）：一部影片每一句都念對過（可以分好幾次念完）→ 第一次送 1 個，放進「我的角色」儲物袋；存檔 hg = { 影片id: 1 }
      if (SPK_COIN && S.passed && typeof Game !== 'undefined' && Game.addHg && (!Game.on || Game.on())) {
        try {
          const st = load(), a = (st.spk || {})[d.id] || [];
          const all = d.sents.map((s, j) => j).filter(j => spkWords(d.sents[j][3]).length);
          st.hg = st.hg || {};
          if (all.length && !st.hg[d.id] && all.every(j => a.includes(j))) {
            st.hg[d.id] = 1; st.hg3 = { ...(st.hg3 || {}), [d.id]: 1 };   // 龜石照舊看 hg（第一次念完整支就給）
            const n3 = hgU(st), t = Math.floor(n3 / HG_PER), give = Math.max(0, t - (st.hgG || 0));
            if (give) st.hgG = t;
            save(st); for (let i = 0; i < give; i++) Game.addHg(); setTimeout(() => spkHgPop(give, n3 % HG_PER), 700);
          }
        } catch (e) { /* */ }
      } else if (!SPK_COIN && S.passed) {   // 一般版（沒有光陰沙）：只記「這部念完了」，龜石用（2026-12-21）
        try {
          const st = load(), a = (st.spk || {})[d.id] || [];
          const all = d.sents.map((s, j) => j).filter(j => spkWords(d.sents[j][3]).length);
          st.hg = st.hg || {};
          if (all.length && !st.hg[d.id] && all.every(j => a.includes(j))) { st.hg[d.id] = 1; save(st); }
        } catch (e) { /* */ }
      }
      // 今天的影片跟讀（2026-12-21 使用者：加分項）：這一段每一句都念對過 → 今天算 1 組（每天一次；不送活動券、不算天機寶鼎題數、不算複習組）
      if (sp && sp.tv) {
        let tvMsg = '';
        try {
          const st = load(), a = (st.spk || {})[d.id] || [];
          if (st.tvd !== ymd() && S.passed >= Math.ceil(idx.length * 0.8) && idx.every(j => a.includes(j))) {
            st.tvd = ymd(); save(st);
            const r = typeof Game !== 'undefined' && Game.groupDone ? Game.groupDone(0, true, false) || {} : {};
            tvMsg = `🎬 今天的影片完成！算 1 組${r.kp ? `・得到 ${r.kp} 片鑰匙拼圖` : ''}${r.sup ? '・特級天機寶鼎 +1' : ''}${r.t2 ? '・特級活動券 +1' : ''}`;
          } else if (st.tvd === ymd()) tvMsg = '🎬 今天的影片已經完成了';
          else tvMsg = '還有沒念對的句子，全部念對才算完成今天的影片';
        } catch (e) { /* */ }
        show(`<div class="spk-pass">👏 全部念完了！念對 ${S.passed} 句${S.coins ? `，得到 ${S.coins.toLocaleString()} 金幣` : ''}</div>${tvMsg ? `<div class="spk-st">${esc(tvMsg)}</div>` : ''}
          <div class="spk-b"><button class="main" data-s="tvback">✓ 回今日任務</button><button data-s="tvlearn">📖 練這段單字</button><button data-s="restart">🔁 再念一次</button></div>`);
        return;
      }
      show(`<div class="spk-pass">👏 全部念完了！念對 ${S.passed} 句${S.coins ? `，得到 ${S.coins.toLocaleString()} 金幣` : ''}</div>
        <div class="spk-b"><button class="main" data-s="restart">🔁 從頭再念一次</button></div>`);
      // 單字術：接原本的片尾（開始練習這段單字／下一段…，3 秒自動開始）
      if (OWN || (sp && sp.lm)) setTimeout(() => { if (!alive(g)) return; p.hidden = true; box.classList.remove('spk-on'); if (sp) { sp.stopped = true; spEnd(sp, me); } else ownEnd(id, me); }, 1800);
    }
    // 一句：先播，播完聽他念（replay＝重播；false＝直接念）
    async function step(g, replay) {
      if (!alive(g)) return;
      S.active = true; if (sp) sp.stopped = true;
      stopRec(); if (SPK_MOB) dropMine();   // REC1_20261226
      if (replay && !(await playSeg(g))) return;
      listen(g);
    }
    const start = k => {
      halt(); S.on = true; localStorage.setItem(SPK_KEY, '1'); drawTg();
      S.k = Math.max(0, k || 0); S.fails = 0; S.tried = 0;
      const g = S.gen;
      try { spkAC = spkAC || new (window.AudioContext || window.webkitAudioContext)(); spkAC.resume(); } catch (e) { /* */ }   // 第一次點的時候先打開聲音（之後的金錢聲才會響）
      step(g, true);
    };
    p.onclick = e => {
      const cb = SPK_IOST && e.target.closest('[data-cue]');
      if (cb) { spkCueK = cb.dataset.cue; try { localStorage.setItem('spkIosCue', spkCueK); } catch (er) { /* */ } spkIosN.ok = spkIosN.no = 0; stopRec(); clearTimeout(S.autoT); S.gen++; S.fails = 0; spkDeaf = S.noSR = false; S.mute = 0; return step(S.gen, false); }   // 換一種提示音：計數歸零，同一句再念
      const b = e.target.closest('[data-s]'); if (!b) return;
      const a = b.dataset.s, i = idx[S.k];
      if (a === 'go') return start(sp && sp.k0 != null ? Math.max(0, idx.findIndex(i => i >= sp.k0)) : 0);   // 學習地圖：從上次念到的那一句接著
      if (a === 'restart') return start(0);
      if (a === 'tvback') { halt(); spMode = null; return toList('', 'today'); }
      if (a === 'tvlearn') { halt(); p.hidden = true; box.classList.remove('spk-on'); if (sp) { sp.tv = false; sp.stopped = true; spEnd(sp, me); } return; }
      if (a === 'watch' || a === 'stop') { halt(); p.hidden = true; box.classList.remove('spk-on'); if (a === 'watch') { S.on = false; localStorage.setItem(SPK_KEY, '0'); drawTg(); try { player.playVideo(); } catch (er) { /* */ } if (SPK_COIN) toast(tdpAud(d) ? '🎧 純聽讀：聽過的句子都有修練點，整篇故事聽完還有金幣' : '▶ 只看影片：整支看完也有金幣和修練點', 2200); /* FX7_TDP1_20261226 */ } return; }   // SPW1_20261225
      if (a === 'redoend') { S.redoEnd = true; return; }   // REC1_20261226
      if (a === 'mine') {   // 聽自己剛剛念的：先不要自動往下（下一句／再聽再念按鈕留著）
        clearTimeout(S.autoT); S.autoMine = false;
        try { player.pauseVideo(); } catch (er) { /* */ }
        try { if (S.au) S.au.pause(); S.au = new Audio(S.mine); S.au.play().catch(() => {}); } catch (er) { /* */ }
        const bb = p.querySelector('.spk-b');
        if (bb && !bb.querySelector('[data-s="next"],[data-s="replay"]')) bb.insertAdjacentHTML('afterbegin', S.k < idx.length && p.querySelector('.spk-pass') ? '<button class="main" data-s="next">下一句 ▶</button>' : '<button class="main" data-s="replay">🔁 再聽再念</button>');
        return;
      }
      stopRec(); recOff(); clearTimeout(S.autoT); S.autoMine = false; S.gen++; S.fails = 0; if (a === 'skip') S.tried = 0;   // 按了按鈕：前面排好的自動動作都取消
      try { if (S.au) S.au.pause(); } catch (er) { /* */ }
      const g = S.gen;
      if (a === 'replay') return step(g, true);
      if (a === 'again' || a === 'mic') return step(g, false);
      if (a === 'skip') { S.streak = 0; S.k++; if (S.k >= idx.length) return finish(g); return step(g, true); }
      if (a === 'said') return pass(g, i, null, '', true);
      if (a === 'next') return next(g);
      if (a === 'redo') return redo(g);   // REC1_20261226
    };
    tg.onclick = e => {
      e.stopPropagation();
      if (S.on) { halt(); S.on = false; localStorage.setItem(SPK_KEY, '0'); drawTg(); p.hidden = true; box.classList.remove('spk-on'); return; }
      S.on = true; localStorage.setItem(SPK_KEY, '1'); drawTg();
      try { player.pauseVideo(); } catch (err) { /* */ }
      // 從現在播到的那一句開始
      let t = 0; try { t = player.getCurrentTime(); } catch (err) { /* */ }
      let k = 0; idx.forEach((i, j) => { if (d.sents[i][1] <= t + 0.1) k = j; });
      start(t > 0.5 ? k : 0);
    };
    // 跟讀開著時：點句子前面的 ▶ ＝從這一句開始跟讀
    sents.addEventListener('click', e => {
      const b = e.target.closest('[data-p]'); if (!b || !S.on) return;
      const j = idx.indexOf(+b.dataset.p); if (j < 0) return;
      e.stopPropagation(); e.preventDefault();
      start(j);
    }, true);
    // SPW1_20261225 只看影片：真的播過去的句子（每次前進不到 0.8 秒＝正常播放，快轉不算；播到那句長度 6 成）記在 st.spw，每句 0.5 修練點
    //   整支每句都看過或念過 → 第一次給金幣（每句 300，每支一次，spwc 記著）；光陰沙還是要念
    const SPW_COIN = 300, Wt = {}, wSeen = new Set(); let wT = -1;
    const allI = d.sents.map((s, j) => j).filter(j => spkWords(d.sents[j][3]).length);   // 整支影片的句子（地圖上完整版分組時 idx 只有這一組）
    const wDone = () => {   // 整支每句都看過或念過：第一次給金幣（只算只看、沒念過的句子）＋光陰沙 0.5
      try {
        const st = load(); st.spwc = st.spwc || {}; if (st.spwc[d.id]) return;
        const w = (st.spw || {})[d.id] || [], sk = (st.spk || {})[d.id] || [];
        if (!w.length || !allI.every(i => w.includes(i) || sk.includes(i))) return;
        const n = w.filter(i => !sk.includes(i)).length;
        st.spwc[d.id] = ymd(); if (n && !(st.hg3 || {})[d.id]) st.hw3 = { ...(st.hw3 || {}), [d.id]: 1 }; save(st);
        if (!n || !(SPK_COIN && typeof Game !== 'undefined' && Game.earn)) return;
        const got = Game.earn('spw:' + d.id, SPW_COIN * n) || 0; if (got) { spkCoinSnd(false); toast(`🎬 整支看完 +${got.toLocaleString()} 金幣`, 2500); }
        hgSettle(); if (Game.addHg) setTimeout(() => toast(`⌛ 光陰沙 ${hgProg()}/${HG_PER}`, 2200), 2700);
      } catch (e) { /* */ }
    };
    const wTick = (t, playing) => {
      const lt = wT; wT = t;
      if (!playing || S.active || lt < 0) return;
      const dt = t - lt; if (!(dt > 0 && dt < 0.8)) return;
      let j = -1; for (const i of idx) { const s = d.sents[i]; if (s[1] <= t && t < s[2] + 0.2) { j = i; break; } }
      if (j < 0 || wSeen.has(j)) return;
      Wt[j] = (Wt[j] || 0) + dt;
      const du = Math.max(0, d.sents[j][2] - d.sents[j][1]);
      if (Wt[j] < Math.min(Math.max(0.5, 0.6 * du), 0.8 * (du + 0.2))) return;
      wSeen.add(j);
      try {
        const st = load(); st.spw = st.spw || {}; const w = st.spw[d.id] = Array.isArray(st.spw[d.id]) ? st.spw[d.id] : [];
        if (w.includes(j)) return wDone();
        w.push(j); save(st);
        if (!((st.spk || {})[d.id] || []).includes(j) && !rdkHas(st, d.id, j)) ptAdd('s', 0.5);   // FX7_TDP1_20261226
        wDone();
      } catch (e) { /* */ }
    };
    drawTg();
    if (S.on) { if (auto) setTimeout(() => { if (alive() && !S.active) start(sp && sp.k0 != null ? Math.max(0, idx.findIndex(i => i >= sp.k0)) : 0); }, 300); else intro(); } else if (sp && sp.lm) intro();   // SPK2_20261226 地圖：跟讀關著也先給兩個按鈕選   // 學習地圖：從上次念到的那一句接著
    return { busy: () => S.active, cur: () => idx[S.k], tick: wTick, stop: halt, idx: () => idx.slice(), did: d.id };   // FX7_TDP1_20261226   // FX7_RDS1_20261226
  }

  // 點字：意思（這一句裡的意思優先）、音標，＋加入生字
  function vidPop(d, si, anchor, redraw) {
    const old = document.getElementById('cnrPop');
    if (old) {
      const same = old._anchor === anchor; old.remove();
      if (same) {   // 再點同一個字：關掉翻譯，從那一句的開頭繼續播（2026-12-14 使用者）
        const s0 = d.sents[si]; try { player.seekTo(s0[1], true); player.playVideo(); } catch (e) { /* */ }
        return;
      }
    }
    const s = d.sents[si], surf = anchor.textContent, l = anchor.dataset.l, w = d.words[l] || {};
    const g = (s[5] || []).find(x => { const t = x[0].toLowerCase(); return t === l || t === surf.toLowerCase() || t.split(' ').includes(surf.toLowerCase()); });
    const inMine = allW().some(x => x.w === l) || ((window.CNN && window.CNN.known) || []).includes(l);
    try { if (player && player.pauseVideo) player.pauseVideo(); } catch (e) { /* */ }
    const el = document.createElement('div');
    el.id = 'cnrPop'; el.className = 'cnr-pop cv-pop'; el._anchor = anchor;
    el.innerHTML = `<b>${esc(l)}</b> <span class="muted">${w.kk ? esc(kkS(w.w || l, w.kk)) : ''}</span>
      ${g ? `<div class="cv-gl">這句裡：<b>${esc(g[0])}</b> ${esc(g[1])}</div>` : ''}
      <div>${esc(w.zh || '')}${w.pos ? ` <span class="cnr-pos">[${esc(w.pos)}]</span>` : ''}</div>
      <div class="cnr-pop-b"><button class="btn" data-a="say">🔊</button>
      ${inMine ? '<button class="btn" disabled>✓ 已在生字裡</button>' : w.id ? '<button class="btn primary" data-a="add">＋ 加入生字</button>' : ''}
      <button class="btn" data-a="x">關閉</button></div>`;
    anchor.closest('.cv-s').appendChild(el);
    try { Speech.stop(); Speech.say(l, 0.85); } catch (e) { /* */ }   // 點字：先念一次
    el.onclick = e => {
      const a = e.target.closest('button'); if (!a) return;
      if (a.dataset.a === 'say') { Speech.stop(); Speech.say(l, 0.85); }
      if (a.dataset.a === 'x') el.remove();
      if (a.dataset.a === 'add') {
        const st = load();
        st.vadd = st.vadd || {};
        if (!st.vadd[l]) st.vadd[l] = { d: ymd(), id: w.id, lid: d.id, sid: s[0], t: surf, kk: w.kk || '', zh: (g && g[1]) || w.zh || '', pos: w.pos || '',
          ex: s[3], exzh: s[4], form: surf, yt: d.yt, t0: s[1], t1: s[2] };
        save(st);
        el.remove();
        toast(`加入「${l}」了，在「單字庫」的 🎬 自選影片單字可以背`);
        redraw();
      }
    };
  }

  const TABKEY = KEY + ':tab';
  // 練習模式（和練習 app 的分組背誦一樣）：閃卡＝念兩次＋原句；其他的讀完接著練。選一次就記住（跟著代號同步）
  const MODE_KEYS = ['flash', 'quick', 'listen', 'zh', 'vowel', 'cons', 'spelleasy', 'spell', 'retry', 'duel', 'snipe'];
  const DEF_REV = ['flash', 'zh', 'vowel'];   // 今天的複習組預設少「聽音選字」（2026-12-21 使用者）；自己設定過練習模式的照自己的
  const DEF_MODES = ['flash', 'listen', 'zh', 'vowel'];
  // 國高中課本的組（2026-12-23 使用者）：國中、高中各版本照課次的字庫（jh*、hs?）。會考加強、托福、雅思、GRE、多益、補充包、國小、影片組照舊
  // 沒自己設定練習模式的人：照每一組自己的第幾次（第 1、2、4、7、15 天；晚做也照那一次）換練習；第 2 天起一定要練到拼字（聽寫易，或母音＋子音），第 1 天不用（2026-12-24 使用者「第一天拼字太辛苦」）
  // 各次練習安排（2026-12-23 使用者親手改的表；1～5＝第 1、2、4、7、15 天）：只用在沒自己設定練習模式的人
  const TB_PLAN = { 1: ['flash', 'zh', 'vowel'], 2: ['flash', 'zh', 'cons'], 3: ['zh', 'spell'], 4: ['flash', 'vowel', 'spelleasy'], 5: ['listen', 'spell'] };   // 國高中課本字
  const GEN_PLAN = { 1: ['flash', 'zh', 'vowel'], 2: ['flash', 'zh', 'cons'], 3: ['quick', 'listen', 'vowel'], 4: ['zh', 'vowel', 'spell'], 5: ['listen', 'spelleasy'] };   // 會考字、托福字（其他字庫、補充字、影片組、舊組都照這份）
  // 練習「一般｜遊戲」（2026-12-23 使用者「點遊戲也是該一班就一班 有替換的再幫他換」）：s.gm＝'g' 遊戲／其他＝一般（會同步，誰後改用誰的）
  const GM_MAP = { spelleasy: 'duel', listen: 'snipe' };   // 有遊戲版的項目；之後接答案做好：zh: 'catch'、文法 → 'catch'
  // 今天這一組哪個項目遊戲沒打完（改用一般版練完）：cnr-gmx＝{ d: 日期, k: { '組|項目': 1 } }（只在這台、只算今天）
  const gmLost = (gr, m) => { try { const o = JSON.parse(localStorage.getItem('cnr-gmx') || '{}'); return o.d === ymd() && !!(o.k || {})[gr.ids.join(',') + '|' + m]; } catch (e) { return false; } };
  const gmLostSet = (gr, m) => { let o = {}; try { o = JSON.parse(localStorage.getItem('cnr-gmx') || '{}'); } catch (e) { /* */ } if (o.d !== ymd()) o = { d: ymd(), k: {} }; o.k[gr.ids.join(',') + '|' + m] = 1; localStorage.setItem('cnr-gmx', JSON.stringify(o)); };
  const gmGet = () => (load().gm === 'g' ? 'g' : 'n');
  // GMDEF1225 建議設定（s.gm 空的）：中翻英玩丹爐、聽寫易一般；'g' 都遊戲；'n' 都一般（使用者 12-25）
  const gmOn = m => { const v = load().gm; return v === 'g' || (v !== 'n' && m === 'listen'); };
  window.CNR_gmOn = gmOn;
  const gmSet = v => { const s = load(); s.gm = v; s.gm_t = Date.now(); save(s); };
  const gmTip = () => '預設：中翻英玩丹爐合成，其他照一般版。按「一般」中翻英也改回選擇題；按「遊戲」聽寫易也換成聽寫遊戲。遊戲要打完整組才算這一項，輸了或跳過就接著用一般版練完；遊戲裡錯的字一樣進錯題重練。' + (typeof Game !== 'undefined' && Game.earn ? '金幣照遊戲給（聽寫遊戲打贏：新字 1 顆下品靈石、複習 5,000；丹爐：第一次就對每字 500），拼字連擊只算一般版的聽寫。' : '');
  const PL_NM = { flash: '閃卡', quick: '快速閃卡', listen: '中翻英', zh: '看英選中', vowel: '母音填空', cons: '子音填空', spelleasy: '聽寫易', spell: '句子填空' };
  const isTbDeck = d => /^jh/.test(d || '') || /^hs[a-z]$/.test(d || '');
  const tbSp = L => L.some(m => /^spell/.test(m)) || (L.includes('vowel') && L.includes('cons'));   // 有練到拼字（聽寫易／句子填空，或母音＋子音）
  const modesOwn = () => (load().modes || []).some(x => MODE_KEYS.includes(x) && x !== 'retry');   // 自己設定過練習模式
  // 哪些字是課本組學的：cnr-tbw＝{ 字id: 1 課本組／0 不是 }（每次讀完一組新字時記；這台裝置）
  //   字 id 是全部字庫共用的（同一個字在會考、托福、課本都是同一個 id），所以不能只看字屬於哪個字庫
  // 哪些字是課本組學的：存檔 s.tbw＝{ 字id: 1 課本組／0 不是 }（讀完一組新字時記；會同步，換裝置也接得上）
  //   字 id 是全部字庫共用的（同一個字在會考、托福、課本都是同一個 id），所以不能用「字在哪個字庫」猜
  function tbwGet() {
    const s = load(); let o = s.tbw || {};
    if (!s.tbwMig) try {   // 舊版記在這台的 cnr-tbw：第一次讀到的帳號搬進存檔（只搬一次、搬完刪掉，換帳號不會跟過去）
      const m = JSON.parse(localStorage.getItem('cnr-tbw') || '{}') || {}; o = { ...o };
      for (const [k, v] of Object.entries(m)) o[k] = Math.max(+o[k] || 0, +v || 0);
      s.tbw = o; s.tbwMig = 1; save(s); localStorage.removeItem('cnr-tbw');
    } catch (e) { /* */ }
    return o;
  }
  function tbwSet(ids, v) { try { const s = load(), o = { ...(s.tbw || {}) }; for (const id of ids) o[id] = Math.max(+o[id] || 0, v ? 1 : 0); s.tbw = o; save(s); } catch (e) { /* */ } }
  // 照舊不限制的組：會考加強（capx）、課後補充字 -4～-6（cap、part≥4、課名結尾 -4…）、段考考過（字 id 7700001 起）、影片組
  const tbExcl = b => !!(b.capx || b.cap || +b.part >= 4 || /-[4-9]$/.test(b.les || '') || b.spName);
  function tbGroup(gr, byId) {   // 課本組：照課次的組看字庫；今天的複習組（照日期分的）看組裡多數的字有沒有記成課本組學的（沒記錄＝照舊）
    if (!gr || !gr.b || tbExcl(gr.b)) return false;
    const ids = gr.ids || []; if (!ids.length) return false;
    if (gr.b.deck) return isTbDeck(gr.b.deck) && ids.some(id => +id < 7700001);
    let n = 0;
    if (gr.b.fresh || (gr.newIds && gr.newIds.length)) {   // 今天的新字（照日期分的第一天組）：看字是從哪個字庫加進來的（今天選的字庫優先）
      for (const id of ids) { const w = byId && byId.get(id); if (+id < 7700001 && w && isTbDeck(w.deck)) n++; }
      return n * 2 > ids.length;
    }
    const tw = tbwGet();   // 複習組：看讀第一天時有沒有記成課本組學的
    for (const id of ids) if (+id < 7700001 && +tw[id] === 1) n++;
    return n * 2 > ids.length;
  }   // 沒自己改過的人：閃卡 → 聽音選字 → 看英選中 → 母音填空（2026-12-17 使用者）
  const curModes = rvm => {
    const s = load(), m = (s.modes || []).filter(x => MODE_KEYS.includes(x) && x !== 'retry'), out =   /* 2026-12-23 可選：舊存檔勾的錯題重作忽略（錯題重練自動做） */ m.length ? m : (rvm ? DEF_REV : DEF_MODES).slice();
    // 聽寫遊戲（2026-12-18 使用者）：每個人的練習最後都加上；自己在練習模式拿掉的就不再加
    // 2026-12-19 使用者：聽寫遊戲先從練習步驟拿掉，改成結算畫面的「🎮 聽寫遊戲挑戰」按鈕（想玩再按）
    // 2026-12-19 使用者：遊戲（聽寫遊戲、單字狙擊手）放回練習模式，預設不勾。以前自動加進去的聽寫遊戲先拿掉，之後自己勾的才算（g2）
    return s.g2 ? out : out.filter(x => x !== 'duel');
  };
  // 聽寫遊戲測試中（2026-12-18 使用者：先只給測試帳號玩，明天測完再開放）；帳號只存雜湊，不放明碼
  const DUEL_TESTERS = ['dc3e05c0e67f90ff2dcfbfe4a91a5c204f1b063d2d9770d1ecfd685020ef71a3'];
  window.DUEL_ON = true;   // 2026-12-19 使用者：聽寫遊戲挑戰開放給所有人
  window.DUEL_READY = (async () => { try { const a = cvAcc(); if (!a) return; const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc8('duel-tester:' + a.id.trim().toLowerCase())))].map(x => x.toString(16).padStart(2, '0')).join(''); window.DUEL_ON = true || DUEL_TESTERS.includes(h); } catch (e) { /* */ } })();   // DUEL_READY：小說閱讀測驗要等這個算完再回答
  const _noop = () => {
    return 0;
  };
  /* PSET_20261225 */
  // ⚙ 練習模式（2026-12-25 使用者選的 B 小按鈕＋一頁設定）：地圖集章卡下面的小按鈕、單字頁、今日任務的「練習模式」都開這一頁，選一次全部照這個練
  //   存檔 s.pset＝{ b: {1～5: [項目…]} 課本, g: {…} 會考・托福・其他 }，s.pset_t＝改的時間（sync 誰後改用誰的）
  //   b、g 沒有＝照建議表（TB_PLAN／GEN_PLAN）；1～5＝第 1、2、4、7、15 天。以前自己勾的 s.modes 不動：這裡改過的那幾天照這裡，其他天照舊；按「回到建議設定」才清掉
  const PS_DAYS = [1, 2, 4, 7, 15], PS_KEYS = ['flash', 'quick', 'zh', 'listen', 'vowel', 'cons', 'spelleasy', 'spell'];
  const PS_IC = { flash: '📇', quick: '⚡', zh: '👀', listen: '🔤', vowel: 'ae', cons: 'bd', spelleasy: '🎧', spell: '✏️' };
  const psGet = () => { const p = load().pset; return p && typeof p === 'object' ? p : {}; };
  const psOk = a => a.some(m => m !== 'flash' && m !== 'quick');   // 只有閃卡沒有題目，不算練習
  const psClean = a => [...new Set((Array.isArray(a) ? a : []).map(m => (m === 'snipe' ? 'listen' : m === 'duel' ? 'spelleasy' : m)))].filter(m => PS_KEYS.includes(m));
  const psDef = k => (k === 'b' ? TB_PLAN : GEN_PLAN);
  const psOld = () => { const s = load(); return modesOwn() ? psClean((s.modes || []).filter(m => m !== 'duel' || s.g2)) : []; };   // 以前自己勾的（每天都一樣）；沒 g2 的聽寫遊戲是以前自動加的，不算
  const psDay = (k, i) => { const a = psClean((psGet()[k] || {})[i]); return psOk(a) ? a : null; };   // 這一天在設定頁改過才有
  const psPlan = (k, i) => psDay(k, i) || (modesOwn() ? null : psDef(k)[i] || psDef(k)[1]);   // 練習流程用；null＝這天還是照以前自己勾的（規則也照舊）
  function psShow(k) {   // 設定頁顯示的
    const o = psOld(), r = {};
    for (let i = 1; i <= 5; i++) r[i] = psDay(k, i) || (o.length ? o : psDef(k)[i]).slice();
    return r;
  }
  const psNow = o => Math.max(Date.now(), (+o || 0) + 1);   // 別台的時鐘比較快也不會蓋掉後改的
  function psSetDay(k, i, a) {   // 只改這一天；其他天照原本的
    const s = load(), p = { ...(s.pset || {}) }, d = { ...(p[k] || {}), [i]: a.slice() };
    if (!modesOwn() && JSON.stringify(a) === JSON.stringify(psDef(k)[i])) delete d[i];   // 跟建議一樣就不存，以後建議表改了會跟著改
    if (Object.keys(d).length) p[k] = d; else delete p[k];
    s.pset = p; s.pset_t = psNow(s.pset_t); save(s);
  }
  function psReset() {
    const s = load(); s.pset = {}; s.modes = []; s.gm = ''; s.goal = 1; s.rvcap = 0; (s.ghist = s.ghist || {})[ymd()] = SIZE;
    for (const k of ['pset_t', 'modes_t', 'gm_t', 'goal_t', 'rvcap_t']) s[k] = psNow(s[k]);
    save(s); try { localStorage.removeItem('cnr-xt0'); } catch (e) { /* */ }
  }
  const PS_CSS = `.lm-ps{position:absolute;right:2px;top:76px;width:74px;z-index:3;border:0;background:none;padding:0;font:inherit;cursor:pointer;display:flex;flex-direction:column;align-items:center;-webkit-tap-highlight-color:transparent}.lm-ps.up{top:12px}
.lm-ps i{width:46px;height:46px;border-radius:50%;background:linear-gradient(#ffb45c,#ff922b);border:3px solid #fff;box-shadow:0 4px 0 #e8821e,0 6px 10px #8a5a1433;display:grid;place-items:center;transition:transform .15s}.lm-ps svg{width:27px;height:27px;display:block}.lm-ps:active i{transform:translateY(3px)}
.lm-ps b{margin-top:7px;font-size:13px;font-weight:900;color:#5c3b0b;background:#fff;border-radius:12px;line-height:22px;width:66px;text-align:center;white-space:nowrap;box-shadow:0 2px 5px #8a5a1426}
.ps{position:fixed;inset:0;z-index:100000;overflow:auto;-webkit-overflow-scrolling:touch;background:linear-gradient(180deg,#d0f0ff 0,#e6fcf5 13%,#d8f5c8 45%,#c8ecb2 100%) fixed;color:#5c3a0c;text-align:left}.ps *{box-sizing:border-box}
.ps-in{max-width:520px;margin:0 auto;padding:calc(8px + env(safe-area-inset-top)) 14px calc(20px + env(safe-area-inset-bottom))}.ps button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.ps-top{display:flex;align-items:center;gap:10px;min-height:62px}.ps-bk{width:44px;height:44px;flex:none;border:0;border-radius:50%;background:#fff;font-size:21px!important;font-weight:900!important;color:#8a5a14!important;box-shadow:0 3px 0 #e9d3a6;padding:0}
.ps-tt{flex:1;font-size:24px;font-weight:900;line-height:1.25}.ps-tt small{display:block;font-size:13px;font-weight:700;color:#4d6b3b}
.ps-h{display:flex;align-items:center;justify-content:space-between;font-size:18px;font-weight:900;margin:10px 0 7px 6px;gap:8px}.ps-tabs{display:flex;gap:4px}.ps-tabs button{border:0;border-radius:14px;min-height:36px;padding:0 12px;font-size:14px;font-weight:900;background:#fff9;color:#5f6f48;white-space:nowrap}.ps-tabs .on{background:#fffdf5;color:#5c3a0c;box-shadow:0 2px 0 #e9d3a6}
.ps-card{background:#fffdf5;border-radius:20px;padding:3px 12px;box-shadow:0 4px 0 #e9d3a6}.ps-card+.ps-card{margin-top:12px}
.ps-row{display:flex;align-items:center;gap:6px;width:100%;min-height:54px;border:0;border-top:2px dashed #f3e3c6;background:none;padding:6px 0;text-align:left}.ps-row:first-child,.ps-ln:first-child{border-top:0}.ps-row>b{width:56px;flex:none;font-size:16px;font-weight:900;color:#d9480f;white-space:nowrap}.ps-row>b small{display:block;font-size:11.5px;font-weight:700;color:#a0714a;line-height:1.3}.ps-row>em{margin-left:auto;font-style:normal;font-size:20px;font-weight:900;color:#c9a870}
.ps-cs{display:flex;flex-wrap:wrap;gap:4px;flex:1;min-width:0}.ps-c{display:inline-flex;align-items:center;gap:3px;border-radius:13px;padding:5px 6px;font-size:14px;font-weight:900;line-height:1.5;white-space:nowrap}.ps-c u{text-decoration:none}
.ps [data-c=flash]{--b:#fff3bf;--f:#805000}.ps [data-c=quick]{--b:#ffe3cc;--f:#a0440a}.ps [data-c=zh]{--b:#d7ecff;--f:#17599c}.ps [data-c=listen]{--b:#eadfff;--f:#6236c2}.ps [data-c=vowel]{--b:#ffdeeb;--f:#a8275d}.ps [data-c=cons]{--b:#c9f5ec;--f:#0a6b5a}.ps [data-c=spelleasy]{--b:#dcf5c9;--f:#38701a}.ps [data-c=spell]{--b:#dfe4ff;--f:#3a45b8}
.ps-c,.ps-it.on{background:var(--b)!important;color:var(--f)!important}
.ps-ln{display:flex;align-items:center;gap:8px;min-height:52px;border-top:2px dashed #f3e3c6}.ps-ln>b{flex:1;font-size:16px;font-weight:900;white-space:nowrap}.ps-ln select{font:inherit;font-size:16px;font-weight:900;color:#5c3a0c;background:#f4efe4;border:0;border-radius:13px;min-height:40px;padding:0 10px;max-width:60%}
.ps-pp{display:flex;background:#f4efe4;border-radius:14px;padding:3px}.ps-pp button{border:0;background:none;border-radius:11px;min-height:36px;padding:0 10px;font-size:14px;font-weight:900;color:#7a6c52;white-space:nowrap}.ps-pp .on{background:linear-gradient(#ffb45c,#ff922b);color:#5c2a00}
.ps-wn{font-size:14px;line-height:1.5;color:#c92a2a;font-weight:700;margin:0 0 10px}.ps-rs{display:block;margin:16px auto 0;width:220px;min-height:46px;border:0;border-radius:23px;background:#fff;font-size:16px!important;font-weight:900!important;color:#8a5a14!important;box-shadow:0 3px 0 #dcc79c}
.ps-dim{position:fixed;inset:0;background:#3b2a1066;display:flex;align-items:flex-end;justify-content:center}.ps-sh{width:100%;max-width:520px;max-height:92vh;overflow:auto;background:#fffdf5;border-radius:28px 28px 0 0;padding:20px 18px calc(22px + env(safe-area-inset-bottom))}.ps-sh h3{margin:0;font-size:22px;font-weight:900;color:#5c3a0c}.ps-sh h3 span{color:#d9480f}.ps-sh p{margin:2px 0 14px;font-size:14px;font-weight:700;color:#7a5c30}
.ps-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px 9px}.ps-it{position:relative;min-height:82px;border:3px solid transparent;border-radius:18px;background:#f4efe4;padding:4px 0;font-size:15px!important;font-weight:900!important;color:#85785f!important}.ps-it u{display:block;text-decoration:none;font-size:25px;line-height:34px;filter:grayscale(1);opacity:.6}.ps-it.on{border-color:var(--f)}.ps-it.on u{filter:none;opacity:1}.ps-it s{position:absolute;right:-7px;top:-10px;width:26px;height:26px;border-radius:50%;background:#e8590c;color:#fff;border:2px solid #fff;font-size:14px;line-height:22px;text-align:center;text-decoration:none}
.ps-ok{display:block;width:100%;margin-top:20px;min-height:52px;border:0;border-radius:26px;font-size:20px!important;font-weight:900!important;color:#5c2a00!important;background:linear-gradient(#ffb45c,#ff922b);box-shadow:0 4px 0 #d9731a}.ps-ok:disabled{opacity:.45}
@media (max-width:409px){.ps-it{font-size:13.5px!important}.ps-pp button{padding:0 7px}.ps-card{padding:3px 10px}.ps-row{gap:4px}.ps-row>b{width:47px;font-size:15px}.ps-row>em{font-size:17px}.ps-cs{gap:3px}.ps-c{padding:5px 4px;font-size:13px;gap:2px}}
@media (max-width:354px){.ps-c u{display:none}.ps-c{padding:5px 4px}}
body.ps-on{overflow:hidden}body.ps-on .cx-float,body.ps-on .coin-float,body.ps-on #chestFloat,body.ps-on #rpFoot{display:none!important}`;
  const psCss = () => { if (!document.getElementById('psCss')) { const st = document.createElement('style'); st.id = 'psCss'; st.textContent = PS_CSS; document.head.appendChild(st); } };
  const PS_GEAR = '<svg viewBox="0 0 32 32" aria-hidden="true">' + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<rect x="13" y="1.5" width="6" height="8" rx="2.4" fill="#fff" transform="rotate(${a} 16 16)"/>`).join('') + '<circle cx="16" cy="16" r="10.5" fill="#fff"/><circle cx="16" cy="16" r="5.6" fill="#ff922b"/><circle cx="14" cy="15.4" r="1" fill="#5c2e00"/><circle cx="18" cy="15.4" r="1" fill="#5c2e00"/><path d="M14.4 17.6q1.6 1.6 3.2 0" stroke="#5c2e00" fill="none" stroke-linecap="round"/></svg>';
  const psBtnHtml = low => { psCss(); return `<button class="lm-ps${low ? '' : ' up'}" id="lmPs" type="button"><i>${PS_GEAR}</i><b>練習模式</b></button>`; };
  let psTab = '';
  function psOpen(after) {   // after：有改過的話，關掉時重畫原本那一頁
    if (document.getElementById('psPage')) return;
    psCss();
    if (!psTab) { let d = ''; try { d = (lmSt().lmap.cur || {}).d || localStorage.getItem('cnnDeck') || ''; } catch (e) { /* */ } psTab = !d || isTbDeck(d) ? 'b' : 'g'; }
    const w = document.createElement('div'); w.className = 'ps'; w.id = 'psPage'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', '練習模式');
    const snap = () => { const s = load(); return JSON.stringify([s.pset, s.modes, s.gm, s.goal, s.rvcap]); }, s0 = snap();
    let sheet = null;
    const pp = (n, v, L) => `<span class="ps-pp" data-n="${n}">${L.map(([k, t]) => `<button type="button" data-v="${k}" class="${k === v ? 'on' : ''}" aria-pressed="${k === v}">${t}</button>`).join('')}</span>`;
    const ln = (t, x) => `<div class="ps-ln"><b>${t}</b>${x}</div>`;
    const chip = m => `<span class="ps-c" data-c="${m}"><u>${PS_IC[m]}</u>${PL_NM[m]}</span>`;
    const draw = () => {
      const s = load(), T = psShow(psTab), y = w.scrollTop, g0 = goalN(s), rc = +s.rvcap || 0, gm = s.gm === 'g' || s.gm === 'n' ? s.gm : '';
      const G = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; if (!G.includes(g0)) G.push(g0);
      w.innerHTML = `<div class="ps-in"><div class="ps-top"><button type="button" class="ps-bk" data-x aria-label="返回">←</button><div class="ps-tt">練習模式<small>選一次，全部地方都照這個練</small></div>${LM_PIP}</div>
        <div class="ps-h"><span>📖 單字</span><span class="ps-tabs"><button type="button" data-tab="b" class="${psTab === 'b' ? 'on' : ''}">課本</button><button type="button" data-tab="g" class="${psTab === 'g' ? 'on' : ''}">會考・托福・其他</button></span></div>
        <div class="ps-card">${PS_DAYS.map((d, i) => `<button type="button" class="ps-row" data-d="${i + 1}"><b>第${i + 1}次<small>${i ? `隔 ${d - PS_DAYS[i - 1]} 天` : '背新字'}</small></b><span class="ps-cs">${T[i + 1].map(chip).join('')}</span><em>›</em></button>`).join('')}</div>
        <div class="ps-card">${ln('練習版本', pp('gm', gm, [['', '建議'], ['n', '一般'], ['g', '🎮 遊戲']]))}
          ${ln('每天新字', `<select data-n="goal" aria-label="每天新字">${G.map(g => `<option value="${g}" ${g === g0 ? 'selected' : ''}>${g * SIZE} 字</option>`).join('')}</select>`)}
          ${ln('每天複習上限', `<select data-n="rvcap" aria-label="每天複習上限">${RV_CAPS.map(c => `<option value="${c}" ${c === rc ? 'selected' : ''}>${c < 0 ? '不限' : c > 0 ? `${c} 組` : `自動 ${rvAuto(s)} 組`}</option>`).join('')}</select>`)}
          ${rc > 0 && rc < rvAuto(s) ? `<p class="ps-wn">每天 ${g0 * SIZE} 個新字，大約要複習 ${rvAuto(s)} 組。只複習 ${rc} 組會越堆越多。</p>` : ''}
          ${ln('段考練習', pp('xt', xtOff() ? '0' : '1', [['1', '開'], ['0', '關']]))}</div>
        <button type="button" class="ps-rs" data-rs>↺ 回到建議設定</button></div>`;
      w.scrollTop = y;
    };
    const pick = i => {
      const a = psShow(psTab)[i].slice(), k = psTab;
      sheet = document.createElement('div'); sheet.className = 'ps-dim';
      const dr = () => {
        sheet.innerHTML = `<div class="ps-sh"><h3><span>第 ${i} 次</span>要練什麼？</h3><p>照 1、2、3 的順序練，閃卡以外至少選一項</p><div class="ps-g">${PS_KEYS.map(m => `<button type="button" class="ps-it ${a.includes(m) ? 'on' : ''}" data-c="${m}" aria-pressed="${a.includes(m)}"><u>${PS_IC[m]}</u>${PL_NM[m]}${a.includes(m) ? `<s>${a.indexOf(m) + 1}</s>` : ''}</button>`).join('')}</div><button type="button" class="ps-ok" ${psOk(a) ? '' : 'disabled'}>好了</button></div>`;
      };
      dr(); w.appendChild(sheet); push();
      sheet.onclick = e => {
        e.stopPropagation();
        const it = e.target.closest('.ps-it');
        if (it) { const m = it.dataset.c, x = a.indexOf(m); if (x < 0) a.push(m); else a.splice(x, 1); return dr(); }
        if (e.target.closest('.ps-ok')) { if (JSON.stringify(a) !== JSON.stringify(psShow(k)[i])) psSetDay(k, i, a); return shut(); }
        if (e.target === sheet) shut();
      };
    };
    const bye = () => { w.remove(); document.body.classList.remove('ps-on'); document.removeEventListener('keydown', key, true); if (after && snap() !== s0) after(); };
    const push = () => { history.pushState({ ...(history.state || {}), tuDlg: 1 }, ''); dlgPop = pop; };
    const pop = () => { shutting = false; if (sheet) { sheet = null; dlgPop = pop; draw(); return; } bye(); };   // 手機返回鍵：先關選項、再關這一頁（各有自己的一筆返回紀錄）
    let shutting = false; const shut = () => { if (shutting) return; shutting = true; history.back(); };
    const key = e => { if (e.key !== 'Escape' && e.key !== 'Enter') return; e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); shut(); } };
    w.onclick = e => {
      const q = x => e.target.closest(x); let b;
      if (q('[data-x]')) return shut();
      if ((b = q('[data-tab]'))) { psTab = b.dataset.tab; return draw(); }
      if ((b = q('.ps-row'))) return pick(+b.dataset.d);
      if (q('[data-rs]')) { if (confirm('單字的練習設定都回到建議設定嗎？（每天新字會變成 10 字；背過的字、進度都不會變）')) { psReset(); draw(); } return; }
      if ((b = q('.ps-pp button'))) {
        const n = b.parentNode.dataset.n, v = b.dataset.v;
        if (n === 'gm') { gmSet(v); }
        else if (n === 'xt') { try { if (v === '1') localStorage.removeItem('cnr-xt0'); else localStorage.setItem('cnr-xt0', '1'); } catch (er) { /* */ } }
        draw();
      }
    };
    w.onchange = e => {
      const n = e.target.dataset.n, s = load();
      if (n === 'goal') { s.goal = +e.target.value; s.goal_t = Date.now(); (s.ghist = s.ghist || {})[ymd()] = s.goal * SIZE; }
      else if (n === 'rvcap') { s.rvcap = +e.target.value; s.rvcap_t = Date.now(); } else return;
      save(s); draw();
    };
    draw(); document.body.appendChild(w); document.body.classList.add('ps-on'); document.addEventListener('keydown', key, true); push();
  }
  function modesHtml() { return '<div class="cnr-modes" id="cnrModes"></div>'; }
  function bindModes(sumHost) {   // 一排字塊：點選變藍、長按拖曳換順序；平常收成一行（sumHost：「設定練習模式」按鈕放那一排）
    const host = document.getElementById('cnrModes');
    if (!host || !window.Practice) return;
    Practice.modesUI(host, curModes(), m => { const s = load(); s.modes = m; s.g2 = 1; if (window.DUEL_ON) s.duel0 = 1; s.modes_t = Date.now(); save(s); { const nt = document.getElementById('cnrPlanNote'); if (nt) nt.style.display = modesOwn() ? 'none' : ''; } if (m.length && !tbSp(m)) toast('國高中課本的字從第二次起要練拼字：沒選聽寫易（或母音＋子音）的話，複習課本的組會自動加上聽寫易', 4500); }, sumHost || null);
    Practice.modesFold(host, true);   // 平常收成一行，點一下展開（和電腦版一樣的字塊）
    for (const k of ['cnrXtRow', 'cnrPlanNote']) { const o = document.getElementById(k); if (o) o.remove(); }   // PSET：段考練習的開關、說明都在設定頁裡
    { const sm = (sumHost || host).querySelector('.pm-sum'); if (sm) { sm.title = '練習模式'; sm.innerHTML = '<span class="pm-edit">⚙ 練習模式</span>';
      sm.onclick = () => { try { localStorage.setItem('pm-modes-seen', '1'); } catch (e) { /* */ } host.classList.remove('pm-new'); if (host._sync) host._sync(); const td = !!document.querySelector('.cnr-today'); psOpen(() => showList('', td ? 'today' : 'new')); }; } }
    // 兩倍積分活動期間：「設定練習模式」一直發光，旁邊寫活動提示（2026-12-18 使用者）
    if (TRI.on()) {
      triCss();
      const at = sumHost || host, sum = at.querySelector('.pm-sum');
      at.classList.add('tri-glow');
      if (sum && !at.querySelector('.tri-tip')) {
        const tip = document.createElement('div'); tip.className = 'tri-tip';
        tip.innerHTML = `🔥 <b>三倍積分</b>到 ${TRI.end()}：練習模式勾「聽寫遊戲」，或練習加入「聽寫易＋錯題重作」，金幣 ×3 <u>說明</u>`;
        tip.onclick = e => { e.stopPropagation(); triInfo(); };
        (sumHost ? sumHost : sum.parentNode).insertBefore(tip, sumHost ? null : sum.nextSibling);
      }
    }
  }
  /* EXAM20261223 */
  // 「段考」分頁（2026-12-23 使用者：放最後、拿掉 1 2 3、七個分頁同一排）：考卷網頁在單字術自己的 /exam/，三個版本都嵌同一份
  //   考卷那邊只管出題；金幣、最高分記在存檔 st.exam（跟著帳號同步）：{ 卷: { t:作答過的題, c:給過金幣的題（十六進位，一格 4 題）, b:最高分, d:第一次寫完的日期 } }
  const EXAM_HOST = 'https://wordshu.pages.dev', EXAM_COIN = 1000, EXAM_PT = 0.5;   // EXAM_PT（EXPT20261226）：段考第一次就答對，每題幾點修練點（要調改這裡）
  function exCss() {
    if (document.getElementById('exCss')) return;
    const st = document.createElement('style'); st.id = 'exCss';
    st.textContent = `.cnr-tabs.lm6.ex7{gap:4px}.cnr-tabs.lm6.ex7 .btn,.cnr-tabs.lm6.ex7 .btn[data-tab="today"]{flex:2 1 auto!important;min-width:0;min-height:48px;white-space:nowrap;padding-left:4px!important;padding-right:4px!important;letter-spacing:0;line-height:1.2}
.cnr-tabs.lm6.ex7 .btn[data-tab="today"]{flex-grow:4!important}
@media (max-width:480px){.cnr-tabs.lm6.ex7{gap:3px;margin-left:-8px;margin-right:-8px}.cnr-tabs.lm6.ex7 .btn,.cnr-tabs.lm6.ex7 .btn[data-tab="today"]{font-size:calc(clamp(14px,calc((100vw - 64px)/var(--tn)),19px)*var(--ft,1))!important;padding-left:1px!important;padding-right:1px!important;letter-spacing:-.3px}.cnr-tabs.lm6.ex7 .tb-ic{display:none}}
.exam-wrap{grid-column:1/-1;width:100%;max-width:1100px;margin:14px auto 0;border-radius:16px;overflow:hidden;background:#faf5e9}
#examFrame{display:block;width:100%;height:max(480px,calc(100vh - 150px));border:0;background:#faf5e9}
.exam-wrap.novel-full{position:fixed;inset:0;z-index:2147483000;box-sizing:border-box;margin:0;max-width:none;border-radius:0;background:#faf5e9;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.exam-wrap.novel-full #examFrame{height:100%!important}
body.exam-on{overflow:hidden}body.exam-on .cx-float,body.exam-on .coin-float,body.exam-on #chestFloat{display:none!important}`;
    document.head.appendChild(st);
  }
  function showExam(head) {
    exCss();
    screen(`<div class="stack" id="cnrList">${head}${/^hs[jatvw]$/.test(localStorage.getItem('cnnDeck') || '') ? '<p class="muted small" style="margin:0;padding-top:14px">你選的課本版本還沒有段考題，可以先練下面其他版本的。</p>' : ''}<div class="exam-wrap"><iframe id="examFrame" src="${OWN ? 'exam/' : EXAM_HOST + '/exam/'}" title="段考綜合測驗" allow="autoplay"></iframe></div></div>`, { crumb: '段考' });
    bindHead('exam'); exNet();
  }
  /* EXAMNET */
  // 考卷頁 8 秒內沒有回報（多半是沒網路）→ 蓋上「再試一次」；網路回來自動重載
  let _exT = 0;
  const exUp = () => { clearTimeout(_exT); const n = document.getElementById('examNet'); if (n) n.remove(); };
  function exNet() {
    exUp();
    const f = document.getElementById('examFrame'); if (!f) return;
    const miss = () => {
      if (!f.isConnected || document.getElementById('examNet')) return;
      const n = document.createElement('div'); n.id = 'examNet';
      n.style.cssText = 'position:absolute;inset:0;background:#faf5e9;color:#3b2f1e;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:20px;text-align:center;font-size:22px;line-height:1.6';
      n.innerHTML = '<div>考卷沒有載入，可能是沒有網路。</div><button type="button" class="btn" style="min-height:56px;padding:0 28px;font-size:22px">再試一次</button>';
      n.querySelector('button').onclick = exRetry;
      f.parentElement.style.position = 'relative'; f.parentElement.appendChild(n);
    };
    _exT = setTimeout(miss, navigator.onLine === false ? 300 : 8000);
  }
  function exRetry() { const f = document.getElementById('examFrame'); if (!f) return; const s = f.src; exNet(); f.src = s; }
  window.addEventListener('online', () => { if (document.getElementById('examNet')) exRetry(); });
  const exBit = (h, q) => !!(parseInt((h || '')[(q - 1) >> 2] || '0', 16) & (1 << ((q - 1) & 3)));
  const exSet = (h, q) => { const i = (q - 1) >> 2, a = (h || '').padEnd(i + 1, '0').split(''); a[i] = (parseInt(a[i], 16) | (1 << ((q - 1) & 3))).toString(16); return a.join(''); };
  window.addEventListener('message', e => {
    const f = document.getElementById('examFrame');
    if (!f || e.source !== f.contentWindow || e.origin !== (OWN ? location.origin : EXAM_HOST)) return;   // 只聽自己嵌的那一頁
    const d = e.data || {}, say = o => { try { f.contentWindow.postMessage(o, e.origin); } catch (e2) { /* */ } }, DEVK = KEY + ':examdev';
    const id = /^[a-z]\d{1,2}[ab]_\d_\d{1,2}$/.test(String(d.id || '')) ? d.id : '';
    const GM = typeof Game !== 'undefined' ? Game : null, coins = !!(GM && GM.earn && (!GM.on || GM.on()));   // 有些版本的 Game 不在 window 上
    if (d.type === 'wordshu-exam-hello') {
      exUp();
      const dk = localStorage.getItem('cnnDeck') || '', les = localStorage.getItem('cnrJhLes:' + dk) || localStorage.getItem('cnrPackPick2:' + dk) || '';
      let u = 0; for (const c of String((window.Sync && Sync.id) || '')) u = (u * 31 + c.charCodeAt(0)) >>> 0;   // 同一台換人：考卷進度分開放（只給號碼，不給代號）
      let sv = null; if (!OWN) { try { sv = localStorage.getItem(DEVK + ':' + u); } catch (e2) { /* */ } }
      say({ type: 'wordshu-exam-on', coins, ver: { jhh: 'h', jhk: 'k', jhn: 'n', hsg: 'l', hsb: 's' }[dk] || '', book: (les.match(/[七八九高][一二三]?[上下]/) || [''])[0], rec: load().exam || {}, u, sv });
    } else if (d.type === 'wordshu-exam-view') {
      const w = f.parentElement, on = !!d.full;
      if (on !== w.classList.contains('novel-full')) { w.classList.toggle('novel-full', on); if (!on) window.scrollTo(0, 0); }
      document.body.classList.toggle('exam-on', on);
      if (!on && +d.h > 0) f.style.height = Math.min(6000, Math.max(420, Math.ceil(+d.h))) + 'px';
    } else if (d.type === 'wordshu-exam-keep' && !OWN && typeof d.sv === 'string' && d.sv.length < 2e6) {   // 別的網站嵌進來時，瀏覽器可能清掉考卷那頁的進度 → 放這邊
      let u = 0; for (const c of String((window.Sync && Sync.id) || '')) u = (u * 31 + c.charCodeAt(0)) >>> 0;
      try { localStorage.setItem(DEVK + ':' + u, d.sv); } catch (e2) { /* */ }
    } else if (d.type === 'wordshu-exam-ans' && id) {   // 每張卷每題一輩子只給一次：第一次作答就對
      const st = load(), X = st.exam = st.exam || {}, o = X[id] = X[id] || {}, qs = a => (Array.isArray(a) ? a : []).filter(q => Number.isInteger(q) && q > 0 && q <= 120), win = [];
      // 修練點（EXPT20261226）：先記第一次有沒有答對，交卷才給。上線前作答過的題照以前拿過金幣的算
      // d.y（EXPT20261226b）：上一次寫了、自己比對沒有評滿分的翻譯；只記修練點，不碰金幣
      if (!o.d) o.pv = 1;   // 還沒寫完過：之後就算另一台是舊版網頁先交卷，也算這次上線後的
      const won = q => exBit(o.c, q) || (!coins && !exBit(o.w, q));   // 沒有金幣的一般版不會有 c，看段考練習有沒有答錯過（w）
      for (const [a, ok] of [[qs(d.r), 1], [qs(d.x), 0], [qs(d.y), 0]]) for (const q of a) if (!exBit(o.pa, q)) { if (exBit(o.t, q) ? won(q) : ok) o.pr = exSet(o.pr, q); o.pa = exSet(o.pa, q); }
      if (!coins) { save(st); return; }
      for (const q of qs(d.r)) { if (!exBit(o.t, q) && !exBit(o.c, q)) { o.c = exSet(o.c, q); win.push(q); } o.t = exSet(o.t, q); }
      for (const q of qs(d.x)) o.t = exSet(o.t, q);
      save(st);
      const got = win.length ? GM.earn('exam:' + id + ':' + win.join('.'), EXAM_COIN * win.length) || 0 : 0;
      say({ type: 'wordshu-exam-got', id, got, q: win });
    } else if (d.type === 'wordshu-exam-done' && id && +d.score >= 0 && +d.score <= 100) {
      const st = load(), X = st.exam = st.exam || {}, o = X[id] = X[id] || {};
      const old = !!o.d && !o.pv;   // 上線前就寫完過的卷：不補發修練點（EXPT20261226）
      if (!old) {
        o.pv = 1; const has = q => Object.values(o.pq || {}).some(h => exBit(h, q)), T = ymd(), wr = q => !Array.isArray(d.a) || d.a.includes(q); let n = 0, h = (o.pq || {})[T] || '';
        for (let q = 1; q <= 120; q++) if ((exBit(o.pa, q) ? exBit(o.pr, q) : exBit(o.c, q) && wr(q)) && !has(q)) { h = exSet(h, q); n++; }
        if (n) { o.pq = { ...(o.pq || {}), [T]: h }; if (!o.pu) o.pu = EXAM_PT; }
        const all = exPts({ x: o }); say({ type: 'wordshu-exam-pts', id, n, got: n * (+o.pu || 0), tot: all.p });
      } else say({ type: 'wordshu-exam-pts', id, old: 1 });
      o.b = Math.max(+o.b || 0, Math.round(+d.score)); if (!o.d) o.d = ymd(); save(st);
    }
  });

  // 上方標題＋三個分頁：看影片學生字｜今天的複習｜背新單字
  function headHtml(tab) {
    // 標題那一行拿掉（我的單字量移到最上面那條，和金幣同一排）；分頁最後一顆 ℹ️ 打開這頁的說明（2026-12-14 使用者）
    // 單字術：最左和最右互調（單字庫、今日任務、影片學習）（2026-12-16 使用者）
    // （2026-12-23 使用者：數字拿掉，擠出位置給「段考」）① 單字庫 ② 今日任務：第一步、第二步（2026-12-18 使用者：一直留著）
    const TB = [['vid', '跟讀'], ['today', '今日'], ['new', '單字']];   // TABNAME1226 分頁叫「今日」（頁面標題還是今日任務）   // 單字術叫「影片/小說」（2026-12-17 使用者；原本叫影片學習）
    lmCssOn();
    exCss();
    return `<div class="cnr-tabs lm6 ex7" style="--tn:${OWN ? 17 : 14.8}">${[['map', '<span class="tb-ic">🗺 </span>地圖'], ...(OWN ? [TB[0], TB[2], TB[1], ['gram', '文法'], ['novel', '閱讀']] : [TB[0], TB[2], TB[1], ['gram', '文法']]), ['exam', '段考']]   /* 2026-12-21 使用者：跟讀放第一、文法在閱讀前面（三個版本：① 跟讀 ② 單字 ③ 今日任務） */.map(([k, t]) => (k === 'novel' && false ? nqeTab(tab === k) : k === 'today' && qxTabOn() ? qxTab(tab === k, t) : `<button class="btn ${tab === k ? 'primary' : ''}" data-tab="${k}">${t}</button>`)).join('')}</div><div class="cnr-ihelp"><button class="cnr-ib2" id="cnrIntroT" title="這頁怎麼用" aria-label="這頁怎麼用" hidden>ℹ️ 這頁怎麼用</button></div>`;   // 2026-12-20 使用者：分頁那一排的 ℹ️ 換成「文法」，說明移到這裡（不顯眼）
  }
  // 每一頁上面的說明：第一次來亮一下、8 秒後自動收起來；之後收著，按分頁旁的 ℹ️ 再打開（2026-12-14 使用者）
  function introFold(tab, el) {
    el = el || document.getElementById('cnrIntro'); const t = document.getElementById('cnrIntroT');
    if (!el || !t) return;
    let seen = {}; try { seen = JSON.parse(localStorage.getItem(KEY + ':intro') || '{}'); } catch (e) { /* */ }
    t.hidden = false;
    t.onclick = () => { el.hidden = !el.hidden; t.classList.toggle('on', !el.hidden); };
    if (seen[tab]) { el.hidden = true; return; }
    seen[tab] = 1; try { localStorage.setItem(KEY + ':intro', JSON.stringify(seen)); } catch (e) { /* */ }
    el.hidden = false; el.classList.add('cnr-flash'); t.classList.add('on');
    setTimeout(() => { if (el.isConnected && el.classList.contains('cnr-flash')) { el.hidden = true; el.classList.remove('cnr-flash'); t.classList.remove('on'); } }, 8000);
  }
  function bindHead() {
    tmHead();   // 分頁徽章、閱讀繼續鈕的外觀（tm 區塊）
    document.querySelectorAll('.cnr-tabs [data-tab]').forEach(b => (b.onclick = () => showList('', b.dataset.tab)));
    // 右上角：我的單字量（上面那條已經有「今天 NN%」，這裡不再重複；2026-12-14 使用者要的）
    let rb = document.getElementById('hdRealm');
    if (!rb) {   // 我的單字量：放在最上面那條（金幣旁邊）
      const after = document.getElementById('hdTank') || document.getElementById('coinHud') || document.getElementById('title');
      if (after) { rb = document.createElement('button'); rb.id = 'hdRealm'; rb.className = 'growth-btn'; rb.title = '我的單字量（點開看境界、實力測驗、英雄榜）'; rb.setAttribute('aria-label', '我的單字量'); after.after(rb); }
    }
    if (rb) rb.hidden = false;
    if (rb && window.Growth && Growth.realmBadge) {
      rb.onclick = () => Growth.open({ load: growthData, saveHist: growthHist, saveCfg: growthCfg, hero: growthHero, account: growthAcc, login: growthLogin, heroNow: true });   // 點「字」到三個榜的總覽（2026-12-18 使用者：不要直接進修為榜）
      Growth.realmBadge(rb, () => growthData(true));
      heroHint(rb);
    }
  }
  // 練習畫面右邊浮一個寶箱進度（2026-12-18 使用者）：還沒發現寶箱＝🎁 練了幾組 / 3；找到寶箱了＝🧩 鑰匙拼圖幾片 / 4
  // GM3_1225：閱讀、段考的頁面還沒出來以前，寫「載入中…」（出來後就拿掉）
  { const st = document.createElement('style'); st.textContent = `#novelFrame:not(.ld1),#examFrame:not(.ld1){background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='40'%3E%3Ctext x='80' y='26' text-anchor='middle' font-size='18' font-family='sans-serif' fill='%23808899'%3E載入中…%3C/text%3E%3C/svg%3E");background-repeat:no-repeat;background-position:center 140px}`; document.head.appendChild(st);
    document.addEventListener('load', e => { const f = e.target; if (f && (f.id === 'novelFrame' || f.id === 'examFrame')) f.classList.add('ld1'); }, true); }
  // GM3_1225：手機練習時，🎁 放在單字左邊的空位（不蓋右邊的題號和語速）；單字太長放不下就照舊
  const cfWord = (play, w) => { if (innerWidth > 700) return null; const o = play.querySelector('.pr-word, .pr-blanks'); if (!o || !o.offsetParent) return null; const g = document.createRange(); g.selectNodeContents(o); const r = g.getBoundingClientRect(); return r.width && r.left > w + 16 && r.top > 60 ? r.top - 4 : null; };
  // GM5_1225（使用者 12-25 選「改成小紅點」）：魚缸、商店、英雄榜不再跳文字泡泡，有新消息時按鈕右上角亮一個紅點，點過就消失（魚餓了：點過今天就不再亮）
  { const st = document.createElement('style'); st.textContent = `#evtTip,#shopTip,#heroTip{display:none!important}
  #coinHud.shopnew,#hdRealm.heronew,.tank-hud.evt,.tank-hud.hung,#topbar .tank-hud.evt,#topbar .tank-hud.hung{animation:none!important;position:relative;overflow:visible!important}
  #coinHud.shopnew::after,#hdRealm.heronew::after,.tank-hud.evt::after,body:not(.hg-seen) .tank-hud.hung::after{content:"";position:absolute;inset:-4px -4px auto auto!important;width:12px!important;height:12px!important;min-width:0;min-height:0;transform:none;margin:0;border-radius:50%;background:#e03131;border:2px solid #fff;box-sizing:border-box;pointer-events:none}`; document.head.appendChild(st);
    const day = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10), hg = () => { try { document.body.classList.toggle('hg-seen', localStorage.getItem('jhvocab:hgseen') === day()); } catch (e) { /* */ } };
    hg(); setInterval(hg, 60000);
    document.addEventListener('click', e => { const t = e.target && e.target.closest && e.target.closest('.tank-hud'); if (!t) return; try { if (t.classList.contains('evt')) { localStorage.setItem('jhvocab-game:evtseen', 'fish1'); t.classList.remove('evt'); } if (t.classList.contains('hung')) { localStorage.setItem('jhvocab:hgseen', day()); hg(); } } catch (er) { /* */ } }, true); }
  // GM5_1225：閱讀區不要像塞在小框裡 → 寬度用滿視窗、高度貼到底（外面不再捲動）；打開故事時先收起「國中短文／高中短文…」那排，按「← 目錄」就回來
  { const st = document.createElement('style'); st.textContent = `.novel-wrap.rd-bleed{max-width:none!important}body.rd-in .novel-wrap.rd-bleed{margin-top:12px}.novel-wrap.rd-bleed #novelFrame{border-radius:0;min-height:0}body.rd-in .rd-seg{display:none!important}`; document.head.appendChild(st);
    let key = '', hello = false;
    const fit = () => {
      const f = document.getElementById('novelFrame'), w = f && f.closest('.novel-wrap');
      if (!w) { key = ''; document.body.classList.remove('rd-in'); return; }
      const clear = () => { w.classList.remove('rd-bleed'); w.style.width = w.style.marginLeft = w.style.marginBottom = f.style.height = f.style.minHeight = ''; key = ''; };
      if (w.classList.contains('novel-full')) { if (w.classList.contains('rd-bleed')) clear(); return; }
      if (!w.offsetParent) return;
      const box = w.parentElement.getBoundingClientRect(), top = Math.round(f.getBoundingClientRect().top + scrollY), W = document.documentElement.clientWidth, H = innerHeight - (window.Report && Report.slimH ? Report.slimH() : 0);   // RPF1_20261227 最下面留一條給意見箱
      const k = [Math.round(box.left), Math.round(box.width), top, W, H].join(); if (k === key && w.classList.contains('rd-bleed')) return;
      for (let n = w.nextElementSibling; n; n = n.nextElementSibling) if (n.offsetHeight && getComputedStyle(n).position !== 'fixed') return;   // 下面還有東西：照舊
      const cs = getComputedStyle(w.parentElement), inL = box.left + parseFloat(cs.paddingLeft || 0) + parseFloat(cs.borderLeftWidth || 0);
      w.classList.add('rd-bleed'); w.style.width = W + 'px'; w.style.marginLeft = -Math.round(inL) + 'px'; w.style.marginBottom = '0px';
      const h = Math.max(420, H - top); f.style.minHeight = '0'; f.style.height = h + 'px';
      const over = document.documentElement.scrollHeight - Math.max(innerHeight, top + h + innerHeight - H); if (over > 0) w.style.marginBottom = -over + 'px';
      key = k;
    };
    window.__rdFit = fit; setInterval(fit, 300); addEventListener('resize', fit);
    const inside = on => { document.body.classList.toggle('rd-in', on); key = ''; fit(); };
    addEventListener('message', e => { const f = document.getElementById('novelFrame'); if (f && e.source === f.contentWindow && e.data && e.data.type === 'wordshu-quiz-hello') { hello = true; inside(true); } });
    document.addEventListener('load', e => { if (e.target && e.target.id === 'novelFrame') { inside(hello); hello = false; } }, true); }
  (function chestFloat() {
    const st = document.createElement('style');
    st.textContent = `#chestFloat { position:fixed; z-index:50; display:flex; flex-direction:column; align-items:center; gap:2px; background:rgba(255,255,255,.92); border:2px solid #f0c14b; border-radius:14px; padding:6px 8px 5px; box-shadow:0 4px 12px rgba(0,0,0,.12); font:800 14px/1 sans-serif; color:#7a4b00; cursor:pointer; user-select:none; }
  #chestFloat .cf-i { font-size:30px; line-height:1; }
  #chestFloat .cf-t { font-size:11px; font-weight:700; color:#8a6d3b; }
  #chestFloat.found { border-color:#ffb703; box-shadow:0 0 12px rgba(255,183,3,.6); }
  @media (max-width: 700px) { #chestFloat { padding:4px 6px 3px; border-radius:12px; } #chestFloat .cf-i { font-size:22px; } #chestFloat .cf-t { display:none; } }
  #chestFloat { touch-action:none; -webkit-touch-callout:none; -webkit-user-select:none; user-select:none; }
  #chestFloat .cf-x { position:absolute; top:-9px; right:-9px; width:20px; height:20px; border-radius:50%; background:#6b6f7a; color:#fff; font:700 11px/16px sans-serif; text-align:center; border:2px solid #fff; box-sizing:border-box; }
  #chestFloat.drag { opacity:.9; box-shadow:0 10px 24px rgba(0,0,0,.3); transform:scale(1.08); cursor:grabbing; }`;
    document.head.appendChild(st);
    let el = null, last = '';
    // 2026-12-21 使用者「寶箱禮物的那個幅再右邊的紐 要能夠長按移動 或讓人打x」：長按 0.4 秒可以拖到別的地方（位置記在這台）；按 ✕ 今天先不顯示，明天或寶箱有新狀況（找到寶箱、有鑰匙）再出現
    const CF_POS = 'jhvocab:cfPos', CF_HIDE = 'jhvocab:cfHide';
    const cfLS = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } return null; };
    const cfDay = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);   // 台灣日期
    const cfSig = p => `${p && p.found ? 1 : 0}|${(p && p.keys) || 0}`;
    let cfOn = false, cfHeld = false;
    const cfClamp = (x, y) => [Math.max(4, Math.min(innerWidth - (el.offsetWidth || 56) - 4, x)), Math.max(4, Math.min(innerHeight - (el.offsetHeight || 56) - 4, y))];
    function cfDrag() {
      let t = 0, id = null, sx = 0, sy = 0, ox = 0, oy = 0;
      el.addEventListener('pointerdown', e => { if (e.target.closest('.cf-x')) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; const r = el.getBoundingClientRect(); ox = sx - r.left; oy = sy - r.top; cfHeld = false; clearTimeout(t);
        t = setTimeout(() => { cfOn = cfHeld = true; el.classList.add('drag'); try { el.setPointerCapture(id); } catch (_) { /* */ } try { navigator.vibrate && navigator.vibrate(15); } catch (_) { /* */ } }, 400); });
      el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; if (!cfOn) { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) clearTimeout(t); return; }
        e.preventDefault(); const [x, y] = cfClamp(e.clientX - ox, e.clientY - oy); el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.right = ''; el.style.bottom = ''; });
      const end = e => { if (e.pointerId !== id) return; clearTimeout(t); id = null; if (cfOn) { cfOn = false; el.classList.remove('drag'); cfLS(CF_POS, { x: parseFloat(el.style.left) || 0, y: parseFloat(el.style.top) || 0 }); } };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('contextmenu', e => e.preventDefault());
    }
    const tick = () => {
      const nov = document.querySelector('.novel-wrap');   // 2026-12-20 使用者：讀小說時右側也要有浮起來的寶箱
      const play = document.querySelector('.cnr-play') || (nov && nov.offsetParent ? nov : null);
      const p = play && typeof Game !== 'undefined' && Game.chestProg ? Game.chestProg() : null;
      if (!p) { if (el) el.style.display = 'none'; return; }
      const hd = cfLS(CF_HIDE); if (hd && hd.d === cfDay() && hd.s === cfSig(p)) { if (el) el.style.display = 'none'; return; }
      if (!el) {
        el = document.createElement('div'); el.id = 'chestFloat'; document.body.appendChild(el);
        cfDrag();
        el.onclick = e => { if (cfHeld) { cfHeld = false; return; }   // 長按拖過就不算點
          if (e && e.target.closest && e.target.closest('.cf-x')) { cfLS(CF_HIDE, { d: cfDay(), s: cfSig(Game.chestProg()) }); el.style.display = 'none'; toast('今天先不顯示寶箱，明天或寶箱有新進度會再出現'); return; }
          const q = Game.chestProg(); if (!q) return; toast(q.found ? `寶箱已經是你的了！新單字每 2 組 1 片鑰匙拼圖（一天最多 5 片）、複習每 3 組 1 片，湊滿 ${q.kpn} 片就能打開（現在 ${q.kp} / ${q.kpn}）` : `再練 ${q.need - q.n} 組就會發現寶箱（單字新字、複習一組，或讀完一章小說都算 1 組）`, 3200); };
      }
      const k = JSON.stringify(p);
      if (k !== last) {
        last = k;
        el.classList.toggle('found', p.found);
        el.innerHTML = '<span class="cf-x" title="今天先不顯示">✕</span>' + (p.found ? `<span class="cf-i">🎁</span><span>🧩 ${p.kp}/${p.kpn}</span><span class="cf-t">鑰匙拼圖</span>`
          : `<span class="cf-i">🎁</span><span>${p.n}/${p.need}</span><span class="cf-t">寶箱進度</span>`);
        el.title = p.found ? '找到寶箱了：鑰匙拼圖' : '再練幾組會發現寶箱';
      }
      el.style.display = '';
      triFloat(el);
      if (cfOn) return;   // 正在拖
      const sp = cfLS(CF_POS); if (sp) { const [x, y] = cfClamp(sp.x, sp.y); el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.right = ''; el.style.bottom = ''; return; }   // 拖過：放在記住的位置
      const r = play.getBoundingClientRect(), w = el.offsetWidth || 56;
      if (play === nov && innerWidth <= 700 && document.querySelector('.rd-seg')) { el.style.left = '62px'; el.style.right = ''; el.style.bottom = ''; el.style.top = (innerHeight - 12 - (el.offsetHeight || 50)) + 'px'; }
      else if (play === nov) { el.style.left = ''; el.style.right = '6px'; el.style.bottom = ''; el.style.top = Math.max(r.top + 110, Math.round(innerHeight * 0.42)) + 'px'; }   // 小說：放在右邊中間，不擋上面的朗讀列和右下角的播放鈕
      else if (innerWidth - r.right >= w + 16) { el.style.left = (r.right + 12) + 'px'; el.style.right = ''; el.style.top = Math.max(80, Math.min(innerHeight - 140, r.top + 120)) + 'px'; el.style.bottom = ''; }
      else { el.style.left = ''; el.style.right = '6px'; const ch = play.querySelector('.cnr-steps, .pr-head'); const cb = ch ? ch.getBoundingClientRect() : null; el.style.top = Math.max(60, (cb && cb.height > 50 ? cb.bottom - el.offsetHeight : r.top + 96)) + 'px'; el.style.bottom = '';
        const wy = cfWord(play, w); if (wy != null) { el.style.right = ''; el.style.left = '6px'; el.style.top = wy + 'px'; } }   // 手機：放在關卡列第二行右邊的空位，不擋「1 / 9」
    };
    setInterval(tick, 600);
    // 寶箱下面：限時活動「三倍積分」的提示（2026-12-18 使用者）
    let tf = null;
    function triFloat(chest) {
      if (true || !TRI.on()) { if (tf) tf.style.display = 'none'; return; }   // 2026-12-18 使用者：練習時的活動提示拿掉（提示放在「設定練習模式」那裡）
      triCss();
      if (!tf) {
        tf = document.createElement('div'); tf.id = 'triFloat'; document.body.appendChild(tf);
        tf.innerHTML = `<b>🔥×2</b>兩倍積分<br>到 12/21`;
        tf.onclick = () => triInfo();
      }
      tf.style.display = '';
      requestAnimationFrame(() => {
        const b = chest.getBoundingClientRect();
        tf.style.top = (b.bottom + 6) + 'px';
        tf.style.left = chest.style.left || ''; tf.style.right = chest.style.right || '';
        if (!chest.style.left) tf.style.right = '6px';
      });
    }
    const hide0 = () => { if (tf && !document.querySelector('.cnr-play')) tf.style.display = 'none'; };
    setInterval(hide0, 600);
  })();
  // 「字」發亮＋提示：英雄榜更新了，快來登榜（2026-12-18 使用者：按過一次就不再亮）。新的一次更新：改 HERO_NEW
  const HERO_NEW = 'boards3', HERO_NEW_TXT = '📜 英雄榜更新了，快來登榜！';
  let heroTipGone = false;
  // GQ_20261225：上面跳出來的提示（魚缸有活動、商店、英雄榜）不要壓到分頁那一排：會壓到就移到分頁下面
  setInterval(() => {
    const L = ['evtTip', 'shopTip', 'heroTip'].map(i => document.getElementById(i)).filter(Boolean); if (!L.length) return;
    const tb = document.querySelector('.cnr-tabs'), R = tb && tb.getBoundingClientRect(); let y = 0;
    // RD1225B 手機：閱讀四選項（和小說上面那排）、跟讀的年級按鈕也不要蓋到；真的會蓋到才往下移
    let Z = null; if (innerWidth <= 700) { const sg = document.querySelector('.rd-seg'), fr = document.getElementById('novelFrame'), e = sg || document.getElementById('cvPick');
      if (e && e.offsetHeight) { const b = e.getBoundingClientRect(); Z = { top: b.top, bottom: sg && fr ? fr.getBoundingClientRect().top + 52 : b.bottom }; } }
    for (const t of L) {
      const mt = parseFloat(t.style.marginTop) || 0, r = t.getBoundingClientRect(), top = r.top - mt; let want = top;
      if (R && R.height && top < R.bottom + 4 && top + r.height > R.top - 4) want = R.bottom + 10;
      if (y && want < y) want = y;
      if (R && want < R.bottom && want + r.height > R.top - 4) want = R.bottom + 10;
      if (Z && want < Z.bottom && want + r.height > Z.top - 4) want = Z.bottom + 10;   // RD1225B
      const v = Math.round(want - top); if (v !== mt) t.style.marginTop = v ? v + 'px' : ''; y = want + r.height + 6;
    }
  }, 150);
  // 底部的提示條原本被固定在下面的按鈕列蓋住：放到最上層，有按鈕列時往上移
  (() => { const e = document.createElement('style'); e.textContent = '#toast{z-index:9500}body:has(.lm-foot) #toast,body:has(.cnr-ctl) #toast,body:has(.tfn-bar) #toast{bottom:calc(104px + env(safe-area-inset-bottom))}'; document.head.appendChild(e); })();
  function heroHint(rb) {
    if (!document.getElementById('heroHintCss')) {
      const st = document.createElement('style'); st.id = 'heroHintCss';
      st.textContent = `@keyframes heroGlow { 0%,100% { box-shadow:0 0 0 0 rgba(255,193,7,0); } 50% { box-shadow:0 0 0 5px rgba(255,193,7,.75), 0 0 16px 4px rgba(255,193,7,.6); } }
  #hdRealm.heronew { animation: heroGlow 1.1s ease-in-out infinite; }
  #heroTip { position:fixed; z-index:9001; background:#7048e8; color:#fff; border:0; border-radius:12px; padding:7px 12px; font:800 15px/1.25 sans-serif; box-shadow:0 4px 14px rgba(0,0,0,.25); max-width:calc(100vw - 16px); white-space:normal; text-align:left; cursor:pointer; animation: heroTipT 1.2s ease-in-out infinite; }
  #heroTip::before { content:""; position:absolute; top:-7px; left:calc(var(--ax, 50%) - 7px); border:7px solid transparent; border-top:0; border-bottom-color:#7048e8; }
  @keyframes heroTipT { 50% { transform:translateY(3px); } }`;
      document.head.appendChild(st);
    }
    let seen = ''; try { seen = localStorage.getItem('jhvocab:heroseen') || ''; } catch (e) { /* */ }
    const on = seen !== HERO_NEW;
    rb.classList.toggle('heronew', on);
    const seenNow = () => { try { localStorage.setItem('jhvocab:heroseen', HERO_NEW); } catch (e) { /* */ } rb.classList.remove('heronew'); const x = document.getElementById('heroTip'); if (x) x.remove(); heroTipGone = true; };
    if (!rb.dataset.hn) { rb.dataset.hn = '1'; rb.addEventListener('click', () => { if (rb.classList.contains('heronew')) seenNow(); }, true); }
    const busy = () => document.querySelector('#fc, .cnr-play, .pr, #plQ, .rl-ov, .novel-full');
    let t = document.getElementById('heroTip');
    if (!on || heroTipGone || busy()) { if (t) t.remove(); return; }
    if (t) return;
    t = document.createElement('button'); t.type = 'button'; t.id = 'heroTip'; t.textContent = HERO_NEW_TXT;
    t.onclick = e => { e.stopPropagation(); seenNow(); rb.click(); };
    document.body.appendChild(t);
    setTimeout(() => { heroTipGone = true; t.remove(); }, 5000);   // 2026-12-22：提示 5 秒後收起來，不一直壓著分頁（「字」照樣發亮）
    const place = () => {
      if (busy()) { heroTipGone = true; t.remove(); return; }
      const r = rb.getBoundingClientRect(); if (!r.width) { t.style.display = 'none'; return; } t.style.display = '';
      let top = r.bottom + 8;
      ['shopTip', 'evtTip'].forEach(id => { const o = document.getElementById(id); if (o && o.style.display !== 'none') { const b = o.getBoundingClientRect(); if (b.bottom > r.bottom && b.top < top + 40) top = Math.max(top, b.bottom + 8); } });
      t.style.top = top + 'px';
      const left = Math.max(8, Math.min(innerWidth - t.offsetWidth - 8, r.left + r.width / 2 - t.offsetWidth / 2));
      t.style.left = left + 'px'; t.style.setProperty('--ax', (r.left + r.width / 2 - left) + 'px');
    };
    place();
    const watch = setInterval(() => { if (!document.getElementById('heroTip')) return clearInterval(watch); place(); }, 400);
    setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (e.target === t || e.target === rb || rb.contains(e.target)) return; heroTipGone = true; t.remove(); document.removeEventListener('pointerdown', off, true); }, true), 300);
  }
  // 登入的代號看得到加密資料時，載入翰林影片的回播句子（一次）
  function loadJclip() {
    if (OWN) { if (!jclipTry) { jclipTry = 'own'; ownGet('vid/clip.json').then(d => { JCLIP = d || null; }).catch(() => { jclipTry = ''; }); } return; }
    const acc = cvAcc(); if (!acc || jclipTry === acc.id) return;
    jclipTry = acc.id;
    cvGet('vid/jclip.bin').then(d => { JCLIP = d || null; }).catch(() => { jclipTry = ''; });
  }
  // 單字量變了（登入、雲端存檔進來）：單字庫正開著托福／雅思、又沒自己選過包 → 重畫，讓「⭐ 建議」跟著新的單字量
  window.addEventListener('gw-est', () => {
    const l = document.getElementById('cnrLes'), dk = deckSel();
    if (!l || !/^(ielts|toefl|toeic|gre|ceec|cap)$/.test(dk) || localStorage.getItem('cnrPackPick2:' + dk) || localStorage.getItem('cnrJhLes:' + dk)) return;
    showList('', localStorage.getItem(TABKEY));
  });
  // 第一次來的人（2026-12-18 使用者）：單字庫一步一步發光：選字庫 → 選學習起點 → 開始背單字（或篩選要背的字）；做完就不再發光
  const GUIDE = 'cnrGuide';
  function guideStep() {
    const g = localStorage.getItem(GUIDE);
    if (g === 'done') return '';
    if (g) return g;
    try { const s = load(); if (Object.keys(s.learn || {}).length || Object.keys(s.done || {}).length || Object.keys(s.vadd || {}).length) { localStorage.setItem(GUIDE, 'done'); return ''; } } catch (e) { /* */ }
    return 'deck';
  }
  function guideRun() {
    const step = guideStep();
    document.querySelectorAll('.cnr-glow').forEach(x => x.classList.remove('cnr-glow'));
    if (!step) return;
    if (!document.getElementById('guideCss')) {
      const st = document.createElement('style'); st.id = 'guideCss';
      st.textContent = '@keyframes cnrGlow{0%,100%{box-shadow:0 0 0 3px rgba(255,196,0,.95),0 0 12px 4px rgba(255,196,0,.6)}50%{box-shadow:0 0 0 5px rgba(255,196,0,.55),0 0 24px 10px rgba(255,196,0,.35)}}.cnr-glow{animation:cnrGlow 1.4s ease-in-out infinite;border-radius:14px;position:relative;z-index:1}';
      document.head.appendChild(st);
    }
    const set = v => { localStorage.setItem(GUIDE, v); guideRun(); };
    const deck = document.getElementById('cnrDeck'), les = document.getElementById('cnrLes'), go = document.getElementById('cnrLesGo'), scr = document.getElementById('cnrScrGo');
    const next = (el, v) => { if (!el || el.dataset.gd) return; el.dataset.gd = 1; let f = false; el.addEventListener('focus', () => (f = true)); el.addEventListener('change', () => set(v)); el.addEventListener('blur', () => { if (f && guideStep() !== v && guideStep() !== 'done') set(v); }); };
    if (step === 'deck' && deck) { deck.classList.add('cnr-glow'); next(deck, 'les'); }
    else if (step === 'les' && les) { les.classList.add('cnr-glow'); next(les, 'modes'); }
    else if (step === 'modes' && document.getElementById('cnrModeRow')) {   // 選完課：練習模式展開、發光；收起來（或改完）就換「開始背單字」
      const row = document.getElementById('cnrModeRow'), mh = document.getElementById('cnrModes');
      row.classList.add('cnr-glow'); if (mh) mh.classList.add('cnr-glow');
      if (!row.dataset.gd) { row.dataset.gd = 1; row.addEventListener('click', () => setTimeout(() => { if (mh && mh.classList.contains('fold') && guideStep() === 'modes') set('go'); }, 0)); }
    }
    else if (step === 'go' && go) { go.classList.add('cnr-glow'); }
    else if ((step === 'les' || step === 'modes') && go) { go.classList.add('cnr-glow'); }
    [go, scr].forEach(b => b && !b.dataset.gd && (b.dataset.gd = 1, b.addEventListener('click', () => localStorage.setItem(GUIDE, 'done'))));
  }
  function showList(msg, tab) {
    document.body.classList.remove('sp-vid', 'sp-full', 'sp-wide', 'exam-on'); spFsExit();
    if (spMode && spMode.lm) spMode = null;   // 學習地圖的跟讀那一步結束了：之後從清單開影片是一般模式
    loadJclip();
    stopRun();
    tab = tab || localStorage.getItem(TABKEY) || (guideStep() ? 'vid' : 'today');
    if (OWN && /[?&]tv=1/.test(location.search) && !sessionStorage.getItem('tvRt')) { sessionStorage.setItem('tvRt', '1'); tab = 'today'; }   // 從冒險版／一般版的「今天的影片」卡片過來：先到今日任務   // 第一次來的人：先到跟讀（第一步，2026-12-21 使用者）；老用戶停在上次的分頁／今日任務
    localStorage.setItem(TABKEY, tab);
    if (dkHold(msg, tab)) return;   // RSM1226
    lkAll(); if (dkHold(msg, tab)) return;   // LK1_20261227 每個分頁都先對一次
      // NGP1226 別台（冒險版…）背到哪裡：比這台新就接過來
    if (tab === 'novel' && !OWN) tab = 'today';
    _dkP = tab === 'map' ? String(((load().lmap || {}).cur || {}).d || '') : '';   // FX7_DKL_20261226
    if (tab === 'vid') { css(); loadYT(); return showVids(msg, headHtml(tab)); }
    if (tab === 'novel') { css(); return showNovel(headHtml(tab)); }
    if (tab === 'gram') { css(); return showGram(headHtml(tab)); }
    if (tab === 'exam') { css(); return showExam(headHtml(tab)); }
    if (tab === 'map') { css(); return lmShow(headHtml(tab)); }   // 學習地圖（2026-12-21 使用者：放最前面）
    // 先畫出來，再去雲端拿最新進度（家裡電腦或另一台讀過的），有變就重畫
    if (window.Sync && Sync.pullKey) Sync.pullKey(KEY).then(ch => { if (ch && !run && document.getElementById('cnrList')) showList(msg, tab); }).catch(() => {});
    css();
    loadYT();
    const p = plan(), byId = new Map(allP().map(w => [w.id, w]));
    const wl = gr => gr.ids.filter(id => byId.has(id)).map(id => esc(byId.get(id).w)).join(' · ') || '（片語等，網站上沒有的字）';
    const nNew = p.nFreshAll;   // 還沒背、真的會排進來的新字（2026-12-23：原本算進不會排的 CNN 字）
    let html = '', top = '', pre = '', help = '', idx = 0, allF = p.all, jhv = false;
    if (tab === 'today') {
      // 第一天：還沒背的新單字＋今天已經背過的組，放在同一區（p.groups 裡本來就排在最前面）
      const first = p.groups.filter(x => x.b.fresh || x.b.stage === 1);
      if (first.length) {
        html += `<div class="cnr-batch">新單字（第一次）<span>今天目標 ${p.goal} 個新字${p.doneNew ? `，已背 ${p.doneNew} 個` : ''}・讀完一組，那組就從今天開始排複習</span></div><div class="cnr-groups">`;
        for (const gr of first) {
          html += `<button class="cnr-g cnr-gc ${gr.done ? 'done' : ''}" data-i="${idx}"><span class="cnr-cut" role="button" title="劃掉太簡單的字">✂</span><b>第 ${gNo(gr)} 組 ${gr.done ? '✓' : ''}${srcTag(gr)}</b><small>${wl(gr)}</small></button>`;
          idx++;
        }
        html += '</div>';
      }
      for (const b of p.due) {
        if (b.stage === 1) continue;
        html += `<div class="cnr-batch">${b.late ? '⏳ 待補・' : ''}${STAGE_NAME[b.stage]}的單字<span>${b.stage === 5 ? '最後一次複習・' : ''}${b.ids.length} 個字${b.late ? '・之前沒做，留著等你' : ''}</span></div><div class="cnr-groups">`;
        for (const gr of p.groups.filter(x => x.b === b)) {
          html += `<button class="cnr-g cnr-gc ${gr.done ? 'done' : ''}" data-i="${idx}"><span class="cnr-cut" role="button" title="劃掉太簡單的字">✂</span>${gr.rv && !gr.done ? '<span class="cnr-more" role="button" title="跳過這次／太簡單">⋯</span>' : ''}<b>第 ${gr.g + 1} 組 ${gr.done ? '✓' : ''}${b.late ? '<span class="cnr-late">待補</span>' : ''}${srcTag(gr)}</b><small>${wl(gr)}</small></button>`;
          idx++;
        }
        html += '</div>';
      }
      gvNow = gvFor(p); html += gvHtml(gvNow);   // 文法複習（跟著那段單字的時鐘，2026-12-22）
      const left = p.groups.filter(g => !g.done).length;
      // 今日學習：新字、複習兩格進度（2026-12-17 介面整理）
      const rv = p.groups.filter(g => !(g.b.fresh || g.b.stage === 1)), rvD = rv.filter(g => g.done).length, nwD = Math.min(p.doneNew, p.goal);
      const pct = (a, b) => b ? Math.round(a * 100 / b) : 100;
      top = `<div class="cnr-sum"><div class="cnr-sumh">今日學習</div><div class="cnr-sumg">
        <div class="cnr-st"><div><span>📖 新字</span><b>${nwD} / ${p.goal}</b></div><i><u style="width:${pct(nwD, p.goal)}%"></u></i></div>
        <div class="cnr-st"><div><span>🔁 複習</span><b>${rv.length ? (rv.length - rvD ? `還有 ${rv.length - rvD} 組` : '完成 ✓') : '今天沒有'}</b></div><i><u style="width:${pct(rvD, rv.length)}%"></u></i></div></div>${qxLine(rv.length, rvD)}</div>`;
      setTimeout(qxCheck, 0);   // 今天的複習之前就做完了（例如另一台）：補發
      top += '<div id="cnrTv"></div>';   // 今天的影片跟讀（加分項）
      top += left ? `<button class="btn primary big" id="cnrGo">▶ 開始複習（還有 ${left} 組）</button>`
        : p.groups.length ? '<button class="btn primary big" disabled>今日任務都完成了 🎉</button>' : '<p class="muted" style="margin:0">今天沒有要複習的字。可以按上面的「＋補充新字」背新的字。</p>';
      const nFr = p.groups.filter(x => x.b.fresh).reduce((a, g) => a + g.ids.length, 0);
      if (p.nFreshAll && !nFr) top += `<p class="muted small" style="margin:0">今天的新字目標（${p.goal} 個）達成了 👏 今天已背 ${p.doneNew} 個新字。</p>`;
      top += rvMoreBtn(p);   // 今天上限內的複習做完了、還有排到之後的：可以再多做一組
      const short = Math.max(0, p.goal - p.doneNew - nFr);   // 新字不夠今天的目標：可以從內建字庫補
      if (short && deckInfo().some(d => (d.left || dkMiss(d.id)) && !isJH(d.id))) top += `<button class="btn cnr-topup" id="cnrTopUp">＋ 補充新字（今天還差 ${short} 個字）</button>`;
      if (nNew > nFr) top += `<button class="btn" id="cnrToNew">還有 ${nNew - nFr} 個新單字排在後面（想多背可以改「每日目標新字」）→ 單字庫</button>`;
      if (p.skipped.length) html += `<details class="cnr-skd"><summary>🚫 已略過的字（${p.skipped.length}）</summary><p class="muted small" style="margin:4px 0">太簡單、不再複習的字。點一下就救回來，重新排進新單字。</p><div class="cnr-skl">${p.skipped.sort().map(l => `<button class="cnr-skw" data-l="${esc(l)}">${esc(l)} ↺</button>`).join('')}</div></details>`;
      top += `<div class="cnr-goalrow" id="cnrGoalRow"><label class="cnr-goal">每日目標新字 <select id="cnrGoal">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(g => `<option value="${g}" ${g * SIZE === p.goal ? 'selected' : ''}>~${g * SIZE}字</option>`).join('')}</select></label>${rvCapSel(p)}</div>${rvCapWarn()}`;
    } else {
      const dk = deckSel(), di = deckInfo().find(d => d.id === dk); try { localStorage.setItem('cnnDeckT', String(Date.now())); } catch (e) { /* */ }   // 單字分頁上次用的時間（補充新字的建議用）
      const jh = isFix(dk); jhv = jh;
      allF = jh ? jhGroups(dk, p) : p.all.filter(g => g.b.deck === dk);
      pre = `<label class="cnr-goal cnr-deck">字庫 <select id="cnrDeck">${deckInfo().sort((a, b) => deckRank(a.id) - deckRank(b.id)).map(d => `<option value="${esc(d.id)}" ${dkMiss(d.id) ? 'data-w="1"' : ''} ${d.id === dk ? 'selected' : ''}>${esc(dkOptTx(d))}</option>`).join('')}<option value="" ${dk ? '' : 'selected'}>自選影片單字</option>${DECKS().sup ? '' : '<option value="__sup">🔒 補充包（要密碼）</option>'}</select></label>${/^(jh[hkn]|hs[a-z])$/.test(dk || '') ? PUBNOTE : ''}`;   // 自選影片單字、補充包放最後（2026-12-18 使用者）
      if (di && jh) {
        const nL = allF.filter(g => g.learned).length;
        help = `<p class="muted small" style="margin:0">${esc(di.name)}：${di.total} 個字${isJH(dk) || (hasLes(dk) && window.SITE && SITE.own) ? '照課次排好，每課' : hasLes(dk) ? '照課次排好（課文影片裡出現的先後），每課' : `照字庫順序，每 ${EX_PER} 個字一段，每段`}分成幾組（每組最多 ${SIZE} 個），${!isJH(dk) ? '可以直接背，也可以先篩字。' : ''}選好${hasLes(dk) ? '課' : '段'}按「▶ 開始背單字」，或在「📖 全部生字」裡點哪一組就背哪一組。讀完那組就從今天開始排進「今日」。已背 <b>${nL}</b> / ${allF.length} 組。${window.SITE && SITE.own ? ((dk === 'jhh' || dk === 'hsh' || dk === 'jhk') ? '課次對應只供參考，本站與出版社無關；例句和發音都是我們自己做的。' : '') : dk === 'jhh' || dk === 'hsh' ? '🎬＝課文影片裡有這個字（登入代號後，背的時候會播影片裡那一句）。' : ''}</p>`;
      } else if (di) top += `${(help = `<p class="muted small" style="margin:0">${esc(di.name)}：已加入 <b>${di.added}</b> 個、本來就認得 ${di.known} 個、還有 ${di.left} 個沒篩。先快速看一遍「認得／不認得」，只有不認得的才加進來背。</p>`, '')}
        ${di.left ? '<button class="btn cnr-topup" id="cnrDeckGo">＋ 篩新字，加一組（10 個不認得的）</button>' : '<p style="margin:0"><b>這個字庫都篩完了 👏</b></p>'}`;
      const vSet = new Set(((DECKS()[dk] || {}).words || []).filter(x => x.v).map(x => x.w));
      const firstNew = allF.findIndex(g => g.isNew), grpH = new Map();
      if (!jh) html += '<div class="cnr-groups">';
      else html += `<div class="cnr-pan" id="cnrPanAll" hidden><div class="muted small" style="margin:0 0 6px">${new Set(allF.filter(g => !g.b.capx).map(g => g.b)).size} ${hasLes(dk) ? '課' : '段'}・${allF.length} 組</div>`;   // 各課、各組收在「全部生字」裡
      for (const gr of allF) {
        if (jh && (gr.gF != null ? gr.gF : gr.g === 0)) {   // TFBSEG_20261227：tfb 的組號可能跳號（整組認得就不顯示）
          const gs = allF.filter(x => x.b === gr.b), nl = gs.filter(x => x.learned).length;
          html += `<details class="cnr-les" ${allF[firstNew] && allF[firstNew].b === gr.b ? 'open' : ''}><summary><b>${esc(lesTx(gr.b.les))}</b> <small>${gs.reduce((a, x) => a + x.ids.length, 0)} 字・${gr.b.n} 組${nl ? `・已背 ${nl} 組` : ''}</small></summary><div class="cnr-groups">`;
        }
        const part = !gr.learned && gr.newIds.length < gr.ids.length;
        const tag = gr.learned ? '<span class="cnr-tag ok">✓ 已排進複習</span>'
          : part ? `<span class="cnr-tag">${gr.newIds.length} 個還沒背</span>` : '<span class="cnr-tag new">還沒背</span>';
        const wlx = jh ? gr.ids.filter(id => byId.has(id)).map(id => { const w = byId.get(id).w; return (vSet.has(w) ? '🎬' : '') + esc(w); }).join(' · ') : wl(gr);
        const gb = `<button class="cnr-g ${gr.learned ? 'done' : ''}" data-i="${idx}"><b>第 ${gr.g + 1} 組 ${tag}${gr.dueToday ? '<span class="cnr-tag">今天複習</span>' : ''}</b><small>${wlx}</small></button>`;
        html += gb;
        if (jh) grpH.set(gr.b, (grpH.get(gr.b) || '') + gb);   // 補充包：選了課，下面直接列出那課的組
        idx++;
        if (jh && (gr.gL != null ? gr.gL : gr.g === gr.b.n - 1)) html += '</div></details>';   // TFBSEG_20261227
      }
      html += '</div>';
      if (di && !jh) html += deckAllHtml(dk);
      const nNewF = allF.reduce((a, g) => a + g.newIds.length, 0);
      if (jh) {   // 國中：選年級課次，按開始（從那課第一組還沒背的開始）
        const les = [...new Set(allF.map(g => g.b))], lastL = localStorage.getItem('cnrJhLes:' + dk);
        // 托福、雅思：照單字量建議從哪一包開始（2026-12-14 使用者）；自己選過的就照自己選的
        const rec = recPack(dk, les, allF), pick = rec ? localStorage.getItem('cnrPackPick2:' + dk) : null;
        // 上次最後選的／背的那一課（卷）優先，下次進來直接按開始就接續（2026-12-18 使用者）
        const nxA = +localStorage.getItem('cnrGrpAt:' + dk) || 0, nxB = nxA && les.find(b => b.les === lastL && allF.some(g => g.b === b && g.ids.includes(nxA)) && !allF.some(g => g.b === b && g.isNew));   // NGP1226 上次那一卷整卷背完了：接下一卷
        const cur = (nxB && (allF[tuNext(dk, allF)] || {}).b) || les.find(b => b.les === lastL) || (rec ? (les.find(b => b.les === pick) || rec) : (allF[firstNew] || allF[0] || {}).b);
        top += `<div class="cnr-lespick ${rec ? 'cnr-rec' : ''}">${rec ? '<div class="cnr-rech">⭐ 推薦學習起點</div>' : ''}<select id="cnrLes">${les.map((b, i) => { const gs = allF.filter(g => g.b === b), nl = gs.filter(g => g.learned).length;
          return `<option value="${i}" ${b === cur ? 'selected' : ''}>${b === rec ? '⭐ 建議・' : ''}${esc(lesTx(b.les))}（${nl ? `已背 ${nl}/${gs.length} 組` : `${gs.length} 組`}）${nl === gs.length ? ' ✓' : ''}</option>`; }).join('')}</select>
          ${rec ? '<p class="muted small" style="margin:0">依你的單字量和字頻推薦，也可以自己選別的卷。</p>' : ''}</div>
          <button class="btn primary big cnr-gobig" id="cnrLesGo">▶ 開始背單字</button><div id="cnrLv"></div><div id="cnrCap"></div><div id="cnrZj"></div><div id="cnrPlayG"></div>`;
        // 補充包：選好課，下面每組一個框（列出那組的字），點哪一組就背哪一組（2026-12-15 使用者）
        if (dk === 'sup') top += les.map((b, i) => `<div class="cnr-groups cnr-lesg" data-li="${i}" ${b === cur ? '' : 'style="display:none"'}>${grpH.get(b) || ''}</div>`).join('');
        // 托福、雅思等：也可以先篩字（認得的不用背，不認得的加進「自選」那邊一起背）
        if (di) top += `<div class="stack" id="cnrScr" style="gap:8px"></div><div class="cnr-foot">${rec && dk === 'toeic' ? '<p class="muted small" style="margin:0">多益分三卷：第 1 卷是國高中課本以外的字（銜接高中畢業後），第 2 卷（高中）是大考 3–6 級的字，第 3 卷（國中小）是國中小的基礎字。看自己的程度決定從哪一卷開始。</p>' : ''}${dk === 'ceec' ? '<p class="muted small" style="margin:0">學測 6,000 字照大考的級數排：第 N 卷就是第 N 級，卷裡照常見度從簡單到難。國中就學過的 2,000 字（和第 1 級的基本字）放在最後的「國中 2000 字」，所以從第 2 卷開始。⭐ 是照你的單字量建議的起點。<br>資料來源：大學入學考試中心《高中英文參考詞彙表（111學年度起適用）》（非營利使用）。</p>' : ''}${dk === 'cap' ? '<p class="muted small" style="margin:0">會考 2,000 字：第 1 卷是基本 1,200 字，第 2 卷是進階 800 字，卷裡照常見度從簡單到難。<br>資料來源：教育部十二年國教課綱英語文「參考字彙表」。</p>' : ''}${rec && !/^(toeic|ceec|cap)$/.test(dk) ? '<p class="muted small" style="margin:0">第 1 卷是最常見的字，卷數越高越後面、越少見也越難；很簡單的字放在最後的「基礎字（國中小）」。⭐ 是照你的單字量建議的起點（' + (tested() ? '照你的單字量算，偏難一點' : '還沒做實力測驗，先當作 7,000 字') + '）。</p>' : ''}</div>`;   // 篩字跟著上面選的那一段（下面 paintScr 畫）
      } else top += nNewF ? `<button class="btn primary big" id="cnrGo">▶ 背下一組新單字（還有 ${nNewF} 個字）</button>`
        : allF.length ? '<p class="muted" style="margin:0">這裡的字都背過了，都已經排進「今日」。</p>'
        : `<p class="muted" style="margin:0">${di ? '還沒有從這個字庫加字。按上面的按鈕開始。' : '還沒有影片抓的字。'}</p>`;
    }
    screen(`<div class="stack" id="cnrList">
      ${headHtml(tab)}
      <p class="muted small" id="cnrIntro" style="margin:0" hidden>${tab === 'today'
        ? `每個字各算各的：背完算「第一次」，之後隔 1 天、再隔 2 天、3 天、8 天各複習一次（第二次到第五次，照日曆天算）。每天到期的字湊 10 個一組。沒做的字會留在這裡等你（標「待補」），做完才從那天往後排下一次；覺得太簡單可以按組上的 ⋯ 跳過。每天最多複習幾組可以在下面「🔁 每天複習」選，多的自動排到之後（拖最久的先），不會不見。文法每天一站「文法總測驗」，到期的式混在一起考。`
        : hasLes(deckSel()) ? `選一課，按「▶ 開始背單字」，從那課還沒背的組開始（每組最多 ${SIZE} 個）。有課文影片可以先看，看完會自動開始背。${isJH(deckSel()) ? '' : '也可以先「篩新字」，認得的就不用背。'}`
        : isFix(deckSel()) ? `選一段（每段 ${EX_PER} 個字），按「▶ 開始背單字」，從還沒背的組開始（每組最多 ${SIZE} 個）。也可以先「篩新字」，認得的就不用背。`
        : `影片裡選的字照加入的順序，每 ${SIZE} 個一組。按「▶ 背下一組新單字」開始。`}${tab === 'today' ? '' : '讀完的組，從今天起排進「今日」。'}</p>
      ${msg ? `<p style="margin:0">${esc(msg)}</p>` : ''}
      ${tab === 'new' ? `<div class="cnr-bar" id="cnrBar">${help ? '<button class="cnr-tg" data-t="cnrPanHelp">ℹ️ 說明</button>' : ''}${jhv ? '<button class="cnr-tg" data-t="cnrPanAll">📖 全部生字</button>' : ''}</div>` : ''}
      ${tab === 'today' ? '' : modesHtml()}
      ${help ? `<div class="cnr-pan" id="cnrPanHelp" hidden>${help}</div>` : ''}
      ${pre}
      ${jhv ? html + top : tab === 'today' ? `<div class="cnr-today">${top}${modesHtml()}</div>` + html : top + html}
    </div>`, { crumb: '看影片學單字' });
    bindHead();
    introFold(tab);
    if (tab === 'today') tvCard(p);
    { const gl = document.querySelector('#cnrGoalRow .cnr-goal'), sh = document.querySelector('.cnr-today .cnr-sumh');   // 「目標新字」放到「今日學習」標題右邊（2026-12-17 使用者）
      if (gl && sh) { sh.classList.add('has-goal'); sh.appendChild(gl); } }
    let mrow = null;
    { const lg = document.getElementById('cnrLesGo') || document.getElementById('cnrGo'), mh = document.getElementById('cnrModes');   // 單字庫：練習模式那一列放在「開始背單字」前面（2026-12-18 使用者）
      if (tab === 'new' && lg && mh) { mrow = document.createElement('div'); mrow.className = 'cnr-moderow'; mrow.id = 'cnrModeRow'; lg.before(mrow); mrow.after(mh); } }
    bindModes(mrow || document.getElementById('cnrBar') || document.getElementById('cnrGoalRow'));
    if (tab === 'today') {   // 今日任務：「設定練習模式」放在「開始複習」上面（2026-12-18 使用者）
      const gr0 = document.getElementById('cnrGoalRow'), mh = document.getElementById('cnrModes'), sb = document.querySelector('.cnr-today .cnr-sum');
      if (gr0 && sb) { sb.after(gr0); if (mh) gr0.after(mh); gr0.classList.add('cnr-gr-up'); }
    }   // 今日任務：「設定練習模式」放在目標新字同一行的右邊（2026-12-17 使用者）
    if (tab === 'today') tmMap(p);   // 今日任務地圖＋上方卡片整理（tm 區塊）
    const bar = document.getElementById('cnrBar');
    if (bar) bar.onclick = e => {
      const b = e.target.closest('.cnr-tg'); if (!b) return;
      const pan = document.getElementById(b.dataset.t); if (!pan) return;
      pan.hidden = !pan.hidden; b.classList.toggle('on', !pan.hidden);
    };
    const list = tab === 'today' ? p : { ...p, groups: allF, mode: 'all' };
    const tu = document.getElementById('cnrTopUp');
    if (tu) tu.onclick = () => topUp(Math.max(1, p.goal - p.doneNew - p.groups.filter(x => x.b.fresh).reduce((a, g) => a + g.ids.length, 0)));
    const dsel = document.getElementById('cnrDeck');
    if (dsel) dsel.onchange = async () => {
      if (dsel.value === '__sup') {   // 補充包：輸入密碼解開（記在這台，下次不用再輸入）
        const pw = prompt('請輸入補充包的密碼');
        if (!pw || !(await supUnlock(pw.trim()))) { if (pw) alert('密碼不對，或是網路沒連上'); dsel.value = deckSel(); return; }
        localStorage.setItem('cnnDeck', 'sup'); showList('', 'new'); return;
      }
      localStorage.setItem('cnnDeck', dsel.value); { const v = dsel.value; ngPull(1); ngPut(v, localStorage.getItem('cnrJhLes:' + v) || localStorage.getItem('cnrPackPick2:' + v), localStorage.getItem('cnrGrpAt:' + v)); } showList('', 'new');
    };
    const dgo = document.getElementById('cnrDeckGo');
    const dka = document.querySelector('.dk-all');
    if (dka) dka.onclick = e => { const w = e.target.closest('.dk-w'); const x = w && deckWord(w.dataset.w); if (x) { Speech.stop(); sayW({ id: x.x.id, w: x.x.w, j: x.j, au: x.au }); } };
    if (dgo) dgo.onclick = () => screenDeck(deckSel(), SIZE, n => showList(n ? `加進 ${n} 個新字，可以開始背了` : '', 'new'));
    // 托福、雅思：篩字跟著上面選的那一段（第 N 包・a–b），一次湊一組 10 個不認得的；這段篩完就往下開放下一段（2026-12-14 使用者要的）
    const scr = document.getElementById('cnrScr'), lsel2 = document.getElementById('cnrLes');
    if (scr && lsel2) {
      const dk = deckSel(), di = deckInfo().find(x => x.id === dk) || {};
      const bs = [...new Set(list.groups.map(g => g.b))], byId = new Map(allP().map(w => [w.id, w]));
      const dmap = new Map(((DECKS()[dk] || {}).words || []).map(x => [x.w, x]));   // 這個字庫自己的資料（同一個字別的字庫也有，段名不一樣）
      const secLeft = b => list.groups.filter(g => g.b === b).flatMap(g => g.ids).map(id => byId.get(id))
        .filter(w => w && w.pend).map(w => dmap.get(w.w)).filter(Boolean);
      const pkN = x => (x && /^第 (\d+) 包/.test(x.les) ? +/^第 (\d+) 包/.exec(x.les)[1] : 999);
      const recB = recPack(dk, bs, list.groups.filter(g => g.b));
      const paintScr = () => {
        const sel = bs[+lsel2.value];
        let b = sel, l = sel ? secLeft(sel) : [];
        if (!l.length) for (const x of bs.slice(bs.indexOf(sel) + 1)) { const y = secLeft(x); if (y.length) { b = x; l = y; break; } }
        // 一次篩到這一重結束才停（2026-12-14 使用者）；中途可以按「完成」自己停
        const pkOf = x => (/^第 \d+ 包/.exec(x.les) || /^[七八九][上下](?= )/.exec(x.les) || [''])[0], rest = pkOf(b) ? bs.slice(bs.indexOf(b)).filter(x => pkOf(x) === pkOf(b)) : [b];   // SCRL_20261227 沒有「第 N 包／七上」的分課字庫（托福小說、高中、國小）：只算這一課
        l = rest.flatMap(secLeft);
        const chong = lesTx(pkOf(b)) || esc(lesTx(b.les));
        const cnt = pkOf(b) ? { added: di.added || 0, known: di.known || 0 } : (() => {   // SCRL_20261227 這一課的已加入、認得
          const lw = ((DECKS()[dk] || {}).words || []).filter(x => x.les === b.les), s0 = load(), kn = deckKn(s0, dk, (DECKS()[dk] || {}).words), off = cnnOff(s0), mine = new Set(allW().map(w => w.w).filter(w => !(off && off.has(w))));   // 和 deckInfo 一樣：任何字庫加過的都算已加入
          return { added: lw.filter(x => mine.has(x.w) && !kn[x.w]).length, known: lw.filter(x => kn[x.w]).length };
        })();
        document.querySelectorAll('#cnrScrGo').forEach(x => x.remove());
        scr.innerHTML = l.length ? `<button class="btn cnr-scrbtn" id="cnrScrGo">＋ 篩選要背的字<small>從${esc(lesTx(b.les))}開始，篩完${chong}自己停</small></button>
          ${recB && pkN(sel) < pkN(recB) ? `<p class="small" style="margin:0;color:#b07a00">這一卷比你建議的起點簡單：先按上面「篩選要背的字」快速看一遍，認得的直接劃掉，不認得的才排進來背。</p>` : ''}
          <div class="cnr-scrp"><div class="cnr-scrh">${chong}篩字進度${b === sel ? '' : '<small>（這一段篩完了）</small>'}</div>
            <div class="cnr-scrg"><div class="cnr-big"><b>${l.length}</b>字待篩</div><div><small>已加入</small><b>${cnt.added}</b></div><div><small>認得</small><b>${cnt.known}</b></div></div>
            <p class="muted small" style="margin:0">中途隨時可以按「完成」停下來。認得的字不會加入練習。</p></div>`
          : `<p style="margin:0"><b>這一段和後面都篩完了 👏</b></p>`;
        const g = document.getElementById('cnrScrGo'), lgo = document.getElementById('cnrLesGo');
        if (g && lgo) (document.getElementById('cnrModeRow') || lgo).before(g);   // 「篩選要背的字」放在「▶ 開始背單字」上面（2026-12-17 使用者）
        if (g) g.onclick = () => { lkSet(dk, b.les); screenDeck(dk, Infinity, n => showList(n ? `加進 ${n} 個新字，可以開始背了` : '', 'new'), l); };
      };
      lsel2.addEventListener('change', paintScr);
      lsel2.addEventListener('change', () => { const b = bs[+lsel2.value]; if (b) localStorage.setItem('cnrPackPick2:' + dk, b.les); });   // 自己選的包：之後都先開這包
      paintScr();
    }
    // 每天背新字：選一次就記住（有登入代號會跟著雲端存檔，電腦版也用同一個），隨時可以改
    const gs = document.getElementById('cnrGoal');
    rvCapBind();
    if (gs) gs.onchange = () => { const s = load(); s.goal = +gs.value; s.goal_t = Date.now(); (s.ghist = s.ghist || {})[ymd()] = s.goal * SIZE; save(s); if (window.Sync && Sync.pushSoon) Sync.pushSoon(); showList('', 'today'); };
    const skd = document.querySelector('.cnr-skd');
    if (skd) skd.onclick = e => { const b = e.target.closest('.cnr-skw'); if (!b) return; setSkip([b.dataset.l], false); showList(`「${b.dataset.l}」救回來了`, 'today'); };
    const tn = document.getElementById('cnrToNew');
    if (tn) tn.onclick = () => showList('', 'new');
    const go = document.getElementById('cnrGo');
    if (go) go.onclick = () => { Speech.unlock(); const k = list.groups.findIndex(g => tab === 'today' ? !g.done : g.isNew); if (k >= 0) play(list, k); };
    // 國中・翰林：選了課，下面直接放那課的影片＋放大字幕（只有登入代號、在朋友名單的人有）；換課就跟著換
    const lsel = document.getElementById('cnrLes'), lvb = document.getElementById('cnrLv'), cap = document.getElementById('cnrCap');
    const FUN_GAMES = false;   // 2026-12-24 使用者「遊戲按鈕先拿掉」：純玩遊戲的入口先藏起來，要放回來改成 true（遊戲、最高分、獎勵都沒動）
    /*arc1223*/ // 純玩遊戲（2026-12-23）：這一課的字拿去玩丹爐合成、御劍拼字。自己開一層畫面，不經過 play()／loop()，不算背完也不動複習時鐘
    const apg = document.getElementById('cnrPlayG');
    if (FUN_GAMES && apg && lsel) try {
      const aB = [...new Set(allF.map(g => g.b))], aW = new Map(allP().map(w => [w.id, w])), dkA = deckSel();
      const aD = () => { const b = aB[+lsel.value]; if (!b) { apg.innerHTML = ''; return; }
        agRow(apg, { title: '🎮 純玩遊戲（這一課的字，不算進度）', deck: dkA, les: b.les, words: allF.filter(g => g.b === b).flatMap(g => g.ids).map(id => aW.get(id)), kinds: ['p', 'w'] }); };
      lsel.addEventListener('change', aD); aD();
    } catch (e) { console.warn('arcade', e); }
    if (lsel && lvb) {
      const KIND = { Dialogue: '對話', Reading: '閱讀' }, me = tok;
      let ss = [], cur = -1, curK = -1;
      const capHtml = i => {
        const x = ss[i]; if (!x) return '';
        let k = 0;
        return `<div class="cnr-cs"><button class="btn small" data-c="-1" ${i > 0 ? '' : 'disabled'}>◀</button>
          <div class="cnr-ct"><div class="cnr-cen">${x[2].split(/(\s+)/).map(c => (!c || /^\s+$/.test(c)) ? esc(c) : `<span class="cv-k" data-k="${k++}">${esc(c)}</span>`).join('')}</div><div class="cnr-czh">${esc(x[3])}</div></div>
          <button class="btn small" data-c="1" ${i + 1 < ss.length ? '' : 'disabled'}>▶</button></div>`;
      };
      const setCap = i => { cur = i; curK = -1; if (cap) cap.innerHTML = capHtml(i); };
      const loadV = (v, vs, n) => {
        lvb.innerHTML = `<div class="cnr-lvf"><div id="cnrLvP"></div></div>
          <div class="cnr-lvb">${vs.length > 1 ? vs.map((x, j) => `<button class="btn small ${j === n ? 'primary' : ''}" data-k="${j}">${KIND[x[0]] || x[0]}</button>`).join('') : ''}<span style="flex:1"></span>${isVm(v[1]) ? `<a href="https://player.vimeo.com/video/${v[1].slice(3)}" target="_blank" rel="noopener" class="muted small">在 Vimeo 開啟 ↗</a>` : `<a href="https://www.youtube.com/watch?v=${v[1]}" target="_blank" rel="noopener" class="muted small">在 YouTube 開啟 ↗</a>`}</div>`;
        // 影片看完：自動按「開始背單字」
        makePlayer(document.getElementById('cnrLvP'), v[1], () => { const g = document.getElementById('cnrLesGo'); if (g && me === tok) g.click(); });
        ss = (JCLIP.__ls || {})[v[1]] || [];
        setCap(ss.length ? 0 : -1);
        lvb.onclick = e => { const k = e.target.closest('[data-k]'); if (k) loadV(vs[+k.dataset.k], vs, +k.dataset.k); };
      };
      const showV = () => {
        const bs = [...new Set(list.groups.map(g => g.b))], b = bs[+lsel.value];
        if (b) localStorage.setItem('cnrJhLes:' + deckSel(), b.les);
        { const zj = document.getElementById('cnrZj'), zk = b ? deckSel() + '|' + b.les : '';   // 字訣少年故事影片（YouTube，點了才載入；設定在 app.js 的 STORY_VIDS）（2026-12-19）
          if (zj && window.storyVidHtml) { zj.innerHTML = storyVidHtml(zk); bindStoryVid(zk); } }
        const vs = (b && JCLIP && JCLIP.__les && JCLIP.__les[(deckSel() === 'jhk' ? 'jhk|' : '') + b.les]) || [];   // 康軒的課前面有 'jhk|'
        if (!vs.length) { lvb.innerHTML = ''; ss = []; setCap(-1); return; }
        loadV(vs[0], vs, 0);
      };
      if (cap) cap.onclick = async e => {
        const b = e.target.closest('[data-c]'); if (!b || b.disabled) return;
        const i = Math.max(0, Math.min(ss.length - 1, cur + (+b.dataset.c)));
        setCap(i);
        await Promise.race([playerReady, sleep(6000)]);
        try { player.seekTo(ss[i][0], true); player.playVideo(); } catch (err) { /* */ }
      };
      lsel.onchange = showV;
      showV();
      if (!JCLIP && (OWN || cvAcc())) setTimeout(() => { if (JCLIP && document.getElementById('cnrLv') === lvb) showV(); }, 2500);   // 影片資料還在讀
      // 播到哪一句，放大字幕就換到那一句；念到的字標起來
      (async () => {
        while (me === tok && document.getElementById('cnrCap') === cap) {
          await sleep(120);
          if (!ss.length) continue;
          let t = -1;
          try { t = player && player.getCurrentTime ? player.getCurrentTime() : -1; } catch (err) { /* */ }
          if (t < 0) continue;
          let i = -1;
          for (let j = 0; j < ss.length; j++) if (ss[j][0] <= t + 0.15) i = j; else break;
          if (i >= 0 && i !== cur) setCap(i);
          const wt = i >= 0 ? ss[i][4] || [] : [];
          let kk = -1;
          for (let j = 0; j < wt.length; j++) if (wt[j] <= t + 0.05) kk = j; else break;
          if (i >= 0 && t > ss[i][1] + 0.3) kk = -1;
          if (kk !== curK) {
            const o = cap.querySelector('.cv-k.now'); if (o) o.classList.remove('now');
            const n = kk >= 0 && cap.querySelector(`.cv-k[data-k="${kk}"]`); if (n) n.classList.add('now');
            curK = kk;
          }
        }
      })();
    }
    const lsg = document.getElementById('cnrLes');
    const lgTx = () => { const go = document.getElementById('cnrLesGo'), b = lsg && [...new Set(list.groups.map(g => g.b))][+lsg.value]; if (!go || !b) return;   // NGP1226 按鈕寫出要從哪一組開始
      const g = list.groups[ngIn(deckSel(), list.groups, b)], n = go.querySelector('small') || go.appendChild(document.createElement('small')); n.style.cssText = 'display:block;font-size:13px;font-weight:700;opacity:.9'; n.textContent = g ? (g.isNew ? `從第 ${g.g + 1} 組開始` : '這裡都背過了，再背一次') : ''; };
    lgTx();
    if (lsg) lsg.addEventListener('change', () => { const b = [...new Set(list.groups.map(g => g.b))][+lsg.value]; if (b) { localStorage.setItem('cnrJhLes:' + deckSel(), b.les); localStorage.removeItem('cnrGrpAt:' + deckSel()); ngPut(deckSel(), b.les, 0); lgTx(); } });   // 換了就記住（2026-12-18 使用者）
    if (lsg && document.querySelector('.cnr-lesg')) lsg.addEventListener('change', () => document.querySelectorAll('.cnr-lesg').forEach(d => (d.style.display = d.dataset.li === lsg.value ? '' : 'none')));
    setTimeout(guideRun, 0);
    const lgo = document.getElementById('cnrLesGo');
    if (lgo) lgo.onclick = () => {
      Speech.unlock();
      const bs = [...new Set(list.groups.map(g => g.b))], b = bs[+document.getElementById('cnrLes').value];
      if (b) localStorage.setItem('cnrJhLes:' + deckSel(), b.les);
      const k = ngIn(deckSel(), list.groups, b);   // NGP1226 接上次那組之後
      if (k >= 0) play(list, k);
    };
    // 今日任務：每組右上角「✂ 劃字」，點了才先列出單字劃掉太簡單的；點組的其他地方就直接開始
    if (tab === 'today') gqEasyUI();   // 標成太簡單的文法（每一式＋之前整段的），可以救回來
    if (tab === 'today') { try { const ez = rvEasyList(load()); if (ez.length) { const box = document.createElement('div'); box.className = 'cnr-easy'; box.innerHTML = `🚫 標成太簡單、不再複習的組：${ez.map(id => `<button data-rv="${esc(id)}">${esc(rvEasyLab(id))} ↩︎</button>`).join('')}`; (document.getElementById('cnrList') || document.body).appendChild(box); box.querySelectorAll('button[data-rv]').forEach(x => (x.onclick = () => { if (!confirm('把這組救回來，照時間繼續複習？')) return; rvUnEasy(x.dataset.rv); showList('', 'today'); })); } } catch (e) { /* */ } }
    document.querySelectorAll('.cnr-g').forEach(b => (b.onclick = e => { Speech.unlock(); if (b.dataset.gv) { const g = gvNow.find(x => x.key === b.dataset.gv); if (e.target.closest('.cnr-more')) gvMenu(g); else gvPlay(g); return; } if (e.target.closest('.cnr-more')) { rvMenu(list.groups[+b.dataset.i], () => showList('', 'today')); return; } if (e.target.closest('.cnr-cut')) pickNew(list, +b.dataset.i); else if (tab === 'new' && deckSel() === 'sup') pickNew(list, +b.dataset.i, 'new'); else play(list, +b.dataset.i); }));   // 補充包：點組先看字、可以劃掉（2026-12-15 使用者）
    if (tab === 'new') {   // 捲到第一組還沒背的
      const k = allF.findIndex(g => g.isNew), el = document.querySelector(`.cnr-g[data-i="${k}"]`);
      if (k > 0 && el) el.scrollIntoView({ block: 'center' });
    }
  }

  function pickNew(p, k, back = 'today') {
    _dkP = dkCtx(p, p.groups[k]);   // FX7_DKL_20261226
    stopRun();
    if (depth === 1) { history.pushState({ cnr: 2 }, ''); depth = 2; }
    const gr = p.groups[k], byId = new Map(allP().map(w => [w.id, w]));
    const ws = gr.ids.map(id => byId.get(id)).filter(Boolean), off = new Set();
    screen(`<div class="card">
      <button class="cnr-back" id="cnrBack">← 回列表</button>
      <h3 style="margin:6px 0 4px">${esc(gName(gr))}：先看看這 ${ws.length} 個字</h3>
      <p class="muted small" style="margin:0 0 10px">太簡單的字點一下劃掉（變灰色），以後就不會再排進複習。不小心劃錯，再點一下就好；在「今日」最下面的「已略過的字」也能救回來。</p>
      <div class="picks" id="cnrPk"></div>
      <div class="row pk-go" style="justify-content:space-between;margin-top:12px;gap:8px;flex-wrap:wrap"><span class="muted small" id="cnrPkInfo"></span><span style="flex:1"></span><button class="btn" id="cnrPkDel" style="border-color:#e06c75;color:#c0392b" hidden></button><button class="btn primary" id="cnrPkGo"></button></div>
    </div>`, { crumb: '看影片學單字' });
    const render = () => {
      document.getElementById('cnrPk').innerHTML = ws.map(w => `<button class="pick ${off.has(w.id) ? 'known' : ''}" data-id="${w.id}">
        <span class="pk-mark">${off.has(w.id) ? '✕' : ''}</span>
        <span class="pk-w"><b>${esc(w.w)}</b>${w.kk ? ` <span class="kk-inline">${esc(kkS(w.w, w.kk))}</span>` : ''}<br><span class="muted">${esc(String(w.zh || '').split('\n')[0])}</span></span></button>`).join('');
      const left = ws.length - off.size;
      document.getElementById('cnrPkGo').textContent = left ? `開始背這 ${left} 個字 →` : '全部劃掉，回列表';
      document.getElementById('cnrPkInfo').textContent = off.size ? `劃掉 ${off.size} 個太簡單的字` : '';
      const del = document.getElementById('cnrPkDel'); del.hidden = !off.size; del.textContent = `✓ 確認刪除 ${off.size} 個字`;
    };
    render();
    document.getElementById('cnrBack').onclick = () => toList('', back);
    document.getElementById('cnrPk').onclick = e => {
      const b = e.target.closest('.pick'); if (!b) return;
      const id = +b.dataset.id, w = byId.get(id);
      if (off.has(id)) off.delete(id); else off.add(id);
      Speech.stop(); if (w) sayW(w);
      render();
    };
    // 確認刪除：存起來（所有天的複習都不再排），回列表
    document.getElementById('cnrPkDel').onclick = () => {
      Speech.stop();
      if (!off.size) return;
      setSkip(ws.filter(w => off.has(w.id)).map(w => w.w), true);
      toList(`刪除 ${off.size} 個字，以後每一天的複習都不會再出現`, back);
    };
    document.getElementById('cnrPkGo').onclick = () => {
      Speech.stop();
      if (off.size) setSkip(ws.filter(w => off.has(w.id)).map(w => w.w), true);
      const ids = gr.ids.filter(id => !off.has(id));
      if (!ids.length) { toList(`劃掉 ${off.size} 個字，以後不會再複習`, back); return; }
      gr.ids = ids; if (gr.newIds) gr.newIds = gr.newIds.filter(id => !off.has(id)); gr.picked = true;
      if (off.size) toast(`劃掉 ${off.size} 個字，以後不會再複習`);
      play(p, k);
    };
  }

  function play(p, k, seg0, rs) {   // RSM1226 seg0 不給＝接著上次的地方；rs：地圖給了第幾步，測驗也從那一題接
    const auto = seg0 === undefined ? 2 : rs ? 1 : 0; seg0 = seg0 || 0;
    document.body.classList.remove('sp-vid', 'sp-full', 'sp-wide');
    const g0 = p.groups[k];
    _dkP = dkCtx(p, g0);   // FX7_DKL_20261226
    if (p.mode === 'all' && !p.lm && g0.b.jh && g0.ids[0]) { localStorage.setItem('cnrJhLes:' + g0.b.deck, g0.b.les); localStorage.setItem('cnrGrpAt:' + g0.b.deck, String(g0.ids[0])); ngPut(g0.b.deck, g0.b.les, g0.ids[0], 1); }   // NEXTGRP1226 今日任務從這組往後接
    stopRun();
    if (depth === 1) { history.pushState({ cnr: 2 }, ''); depth = 2; }
    const firstYt = (p.groups[k].ids.map(id => allP().find(w => w.id === id)).find(w => w && w.yt) || {}).yt;
    screen(`<div class="card cnr-play">
      <div class="cnr-hd"><button class="cnr-back" id="cnrBack">← 回列表</button><span id="cnrName" class="cnr-trk"></span><span class="cnr-hr"><button class="cnr-back cnr-nxg" id="cnrNextG" style="display:none">下一組 ▶</button><span id="cnrProg"></span></span></div>
      <div class="cnr-steps" id="cnrSteps"></div>
      <div class="cnr-word" id="cnrWord"></div>
      <div class="cnr-kk" id="cnrKk"></div>
      <div class="cnr-zh" id="cnrZh"></div>
      <div class="cnr-rbox" id="cnrRbox"></div>
      <div id="cnrEx"></div>
      <div class="cnr-vid ${firstYt ? '' : 'off'}" id="cnrVidBox"><div id="cnrVid"></div></div>
      <div class="cnr-hint" id="cnrHint"></div>
      <div id="cnrPrac"></div>
      <div class="cnr-ctl">
        <button class="btn" id="cnrPrev">◀ 上一個</button>
        <button class="btn" id="cnrPause">❚❚ 暫停</button>
        <button class="btn" id="cnrNext">下一個 ▶</button>
        <button class="btn ghost" id="cnrStop">🔁 重播</button>
      </div>
    </div>`, { crumb: '看影片學單字' });
    if (firstYt) makePlayer(document.getElementById('cnrVid'), firstYt);
    fitVid(document.getElementById('cnrVidBox'));
    const r = run = { tok: ++tok, p, k, i: p.i0 || 0, paused: false, jump: null, seg0, auto, again: p.groups.every(g => g.done) };   // again：開始時今天的都讀過了（重新複習）
        document.getElementById('cnrBack').onclick = () => p.lm ? lmOpen(p.lm.d, p.lm.l) : p.sp ? spBackTo() : toList('', p.mode === 'all' && !p.td ? 'new' : 'today');
    if (p.lm) lmToSpk(p.lm, r);   // CRD1_20261226 背單字畫面「🎤 回跟讀」
    document.getElementById('cnrEx').onclick = e => {
      const k = e.target.closest('.cnr-k'); if (!k) return;
      if (!r.paused) document.getElementById('cnrPause').click();   // 先暫停，看完按「繼續」
      wordPop(k.dataset.l, k, r.cur);
    };
    document.getElementById('cnrPause').onclick = () => {
      r.paused = !r.paused;
      document.getElementById('cnrPause').textContent = r.paused ? '▶ 繼續' : '❚❚ 暫停';
      if (r.paused) { r.jump = r.i; Speech.stop(); try { if (curAudio) curAudio.pause(); } catch (e) { /* */ } try { player && player.pauseVideo(); } catch (e) { /* */ } }   // 字庫例句的 mp3 也要停（2026-12-15 使用者）
    };
    const go = d => {
      r.jump = Math.max(0, Math.min(r.p.groups[r.k].ids.length - (d > 0 ? 0 : 1), r.i + d));   /* 最後一個按「下一個」：直接進下一步（2026-12-18 使用者） */ Speech.stop(); try { if (curAudio) curAudio.pause(); } catch (e) { /* */ } try { player && player.pauseVideo(); } catch (e) { /* */ }
      if (r.paused) {   // 暫停時按上一個／下一個：直接換字開始念（2026-12-14 使用者）
        r.paused = false; document.getElementById('cnrPause').textContent = '❚❚ 暫停';
      }
    };
    document.getElementById('cnrPrev').onclick = () => go(-1);
    document.getElementById('cnrStop').onclick = () => go(0);   // 重播這個字（2026-12-15 使用者：「回列表」在上面左邊）
    // 關卡列：點關卡直接跳過去；上一組／下一組直接換組
    document.getElementById('cnrSteps').onclick = e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.gm) { if ((load().gm || '') !== b.dataset.gm) { gmSet(b.dataset.gm); toast(b.dataset.gm === 'g' ? '🎮 遊戲版：有遊戲的項目改用遊戲玩，沒打完就用一般版補' : '改回一般版：照排定的項目練', 2500);   /* FIX1225 */ play(r.p, r.k, r.si || 0); } return; }   // 一般｜遊戲（從這一步重新開始）
      if (b.dataset.xt) return toast('前面的練習都做完，就會開始段考練習');
      if (b.dataset.s != null) { if (r.tri) return; return play(r.p, r.k, +b.dataset.s); }   // 三倍積分挑戰中：不能跳步驟
      const nk = r.k + (+b.dataset.g);
      if (nk >= 0 && nk < r.p.groups.length) { play(r.p, nk); toast(`換到${gName(r.p.groups[nk])}`); }
    };
    // 改中文（我的翻譯）：存起來跟著代號同步，電腦版的生字庫也會改
    document.getElementById('cnrZh').onclick = e => {
      if (!e.target.closest('#cnrZhEd') || !r.cur) return;
      const w = r.cur;
      if (!r.paused) document.getElementById('cnrPause').click();
      if (document.body.classList.contains('cnr-admin')) return wfEdit(w, () => { const nw = allP().find(x => x.w === w.w) || w; show(r, nw); });   // 管理員：改所有人的（2026-12-21）
      const v = prompt(`「${w.w}」的中文意思（全部刪掉＝改回原本的意思）`, w.zh);
      if (v === null) return;
      const s = load(); s.zhm = s.zhm || {}; s.zhm[w.w] = [v.trim(), Date.now()]; save(s);
      if (window.Sync && Sync.on && Sync.push) Sync.push(false).catch(() => {});
      const nw = allP().find(x => x.w === w.w) || w;
      r.cur = nw; document.getElementById('cnrZh').innerHTML = zhPos(nw) + ' <button class="cnr-zhed" id="cnrZhEd" title="改這個字的中文（電腦版也會跟著改）">✏️</button>';
      toast(v.trim() ? '已改中文（電腦版也會跟著改）' : '已改回原本的意思');
    };
    // 🔧 發音不對：再聽一次（系統的聲音、手機語音），回報是音標還是聲音不對；電腦版打開這個字的 🔧 會自動檢查、改好後手機跟著更新
    document.getElementById('cnrKk').onclick = e => {
      if (!e.target.closest('#cnrFix') || !r.cur) return;
      if (!r.paused) document.getElementById('cnrPause').click();
      openFix(r.cur);
    };
    document.getElementById('cnrNextG').onclick = () => {
      const nk = r.k + 1;
      if (nk < r.p.groups.length) { play(r.p, nk); toast(`換到${gName(r.p.groups[nk])}`); }
    };
    document.getElementById('cnrNext').onclick = () => go(1);
    { let free = 0; const iv = setInterval(() => {   // FX7_PSE_20261226 閃卡播放中被視窗蓋住：停（聲音也停），這個字關掉後從頭念；沒蓋住約 0.6 秒才接著
      if (!alive(r)) return clearInterval(iv);
      if (r.inCard && popOn(document.querySelector('.cnr-play'))) {
        free = 0;
        if (!r.hold) { r.hold = 1; if (r.jump == null) r.jump = r.i; Speech.stop(); try { if (curAudio) curAudio.pause(); } catch (e) { /* */ } try { player && player.pauseVideo(); } catch (e) { /* */ } }
      } else if (r.hold && (++free >= 3 || !r.inCard)) r.hold = 0;
    }, 200); }
    loop(r);
  }

  // 🔧 發音不對（字卡、每個測驗步驟都用這個）：再聽一次、回報音標或聲音不對給電腦版檢查
  function openFix(w, onDone) {
      document.getElementById('cnrFixBox')?.remove();
      const rep = (load().rep || {})[w.w];
      const box = document.createElement('div');
      box.id = 'cnrFixBox'; box.className = 'cnr-dlg';
      box.innerHTML = `<div class="cnr-fix">
        <div class="cnr-fix-t">「${esc(w.w)}」 <span class="muted">${w.kk ? esc(kkS(w.w, w.kk)) : ''}</span></div>
        <div class="cnr-fix-r"><button class="btn" data-p="sys">▶ 系統的聲音</button><button class="btn" data-p="tts">▶ 手機語音</button></div>
        <p class="muted small">哪裡不對？回報之後，電腦版打開這個字的 🔧 會自動檢查音標（對發音字典）和聲音（AI 聽聲音打分數），改好之後手機版跟著更新。</p>
        <div class="cnr-fix-r"><button class="btn" data-r="kk">音標不對</button><button class="btn" data-r="say">聲音不對</button></div>
        ${rep && rep[0] ? `<p class="small">已回報（${rep[2] === 'kk' ? '音標' : '聲音'}不對），等電腦版檢查。 <button class="cnr-zhed" data-r="off">取消回報</button></p>` : ''}
        <div class="cnr-fix-r"><button class="btn" data-x>關閉</button></div></div>`;
      document.body.appendChild(box);
      box.onclick = ev => {
        if (ev.target === box || ev.target.closest('[data-x]')) { box.remove(); if (onDone) onDone(); return; }
        const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.p === 'sys') return sayW(w);
        if (b.dataset.p === 'tts') return Speech.say(w.w, 0.85);
        if (b.dataset.r) {
          const s = load(); s.rep = s.rep || {};
          s.rep[w.w] = b.dataset.r === 'off' ? [0, Date.now()] : [1, Date.now(), b.dataset.r];
          save(s);
          if (window.Sync && Sync.on && Sync.push) Sync.push(false).catch(() => {});
          box.remove();
          toast(b.dataset.r === 'off' ? '已取消回報' : `已回報${b.dataset.r === 'kk' ? '音標' : '聲音'}不對，電腦版會檢查`);
          if (onDone) onDone();
        }
      };
  }

  // 電腦開：影片用掉的高度＝畫面高度 −（卡片裡影片以外的東西＋卡片上面的標題列），整張卡就放得下
  let fitObs = null;
  function fitVid(vb) {
    if (fitObs) fitObs.disconnect();
    const card = vb && vb.closest('.cnr-play');
    if (!card || !window.ResizeObserver) return;
    const fit = () => {
      if (!card.isConnected) { fitObs.disconnect(); return; }
      if (innerWidth < 760) { card.style.removeProperty('--cnr-used'); return; }
      const top = card.getBoundingClientRect().top + scrollY;
      const used = Math.round(top + card.offsetHeight - (vb.classList.contains('off') ? 0 : vb.offsetHeight) + 16);
      if (Math.abs((parseInt(card.style.getPropertyValue('--cnr-used')) || 0) - used) > 4) card.style.setProperty('--cnr-used', used + 'px');
    };
    fitObs = new ResizeObserver(fit);
    fitObs.observe(card);
    addEventListener('resize', fit);
    fit();
  }

  const alive = r => r === run && r.tok === tok && document.getElementById('cnrWord');
  const ok = r => alive(r) && r.jump == null && !r.paused && !r.hold;   // FX7_PSE_20261226 hold：上面蓋著視窗
  async function wait(r, ms) { const end = Date.now() + ms; while (Date.now() < end) { if (!ok(r)) return false; await sleep(40); } return ok(r); }

  // 中文在前；詞性放後面，灰色小字加 [ ]（不是翻譯，不要一樣顯眼）
  const POS_AB = { 名詞: 'n.', 動詞: 'v.', 形容詞: 'adj.', 副詞: 'adv.', 介系詞: 'prep.', 介詞: 'prep.', 代名詞: 'pron.', 連接詞: 'conj.', 助動詞: 'aux.', 限定詞: 'det.', 感嘆詞: 'int.', 片語: 'phr.' };   // B1_20261225：詞性一律用縮寫
  const zhPos = w => esc(w.zh) + (w.pos ? ` <span class="cnr-pos">[${esc(POS_AB[w.pos] || w.pos)}]</span>` : '');
  // 專有名詞（字庫有的寫成小寫 october）：顯示時第一個字母大寫；may、march 只有「月」的意思才大寫
  const CAP_W = new Set('i january february april june july august september october november december monday tuesday wednesday thursday friday saturday sunday christmas easter halloween english chinese american america taiwan taiwanese china japan japanese'.split(' '));
  const capW = w => w.c || (deckWord(w.w) || { x: {} }).x.c || (CAP_W.has(w.w) || (/^(may|march)$/.test(w.w) && /^[^；;，,]*月/.test(String(w.zh || ''))) ? w.w[0].toUpperCase() + w.w.slice(1) : '');
  function show(r, w) {
    const gr = r.p.groups[r.k];
    trk(r);
    document.getElementById('cnrProg').textContent = `${r.i + 1} / ${gr.ids.length}`;
    document.getElementById('cnrWord').innerHTML = chHtml(capW(w) || w.w);   // c：專有名詞的大小寫（Paris），只顯示用   // 音節兩色；每個字母一格（拼字時亮黃跳動，和冒險版單字王一樣）
    r.cur = w;
    document.getElementById('cnrKk').innerHTML = (w.kk ? esc(kkS(w.w, w.kk)) : '') + ' <button class="cnr-zhed" id="cnrFix" title="發音不對：聽聽看、回報給電腦版檢查">🔧</button>';
    document.getElementById('cnrZh').innerHTML = zhPos(w) + ' <button class="cnr-zhed" id="cnrZhEd" title="改這個字的中文（電腦版也會跟著改）">✏️</button>' +
      (badW(w) ? `<div class="cnr-badw" style="margin:8px auto 0;max-width:34em;padding:8px 12px;border-radius:10px;background:#fff1f0;border:2px solid #e03131;color:#c92a2a;font-size:15px;font-weight:700;line-height:1.5;text-align:left">${esc(BADW[w.w.toLowerCase()])}</div>` : '');
    document.getElementById('cnrEx').innerHTML = w.ex ? `<div class="ex"><div class="ex-en">${exWords(w)}</div>${w.exzh ? `<div class="ex-zh">${esc(w.exzh)}</div>` : ''}</div>` : '';
    if (w.ex2) document.getElementById('cnrEx').innerHTML += `<div class="ex ex2"><div class="ex-en">📘 ${exWords({ ...w, ex: w.ex2, form: w.w })}</div>${w.ex2zh ? `<div class="ex-zh">${esc(w.ex2zh)}</div>` : ''}</div>`;   // 補充包：第二個例句（課文／字庫）
  }

  /* ---------- 例句：這個字標黃色；已在家裡生字庫的字加淡藍虛線，點一下看意思（和練習 app 一樣） ---------- */
  let known = null, lemmaWord = null;
  function knownSet() {
    if (known) return known;
    known = new Set((window.CNN && window.CNN.known) || []);
    lemmaWord = new Map();
    for (const w of allW()) { known.add(w.w); lemmaWord.set(w.w, w); }
    return known;
  }
  // 簡單的字形還原：charges→charge、grilling→grill、studied→study…
  function lemmaOf(bare) {
    const K = knownSet();
    if (K.has(bare)) return bare;
    const c = [];
    if (bare.endsWith("'s")) c.push(bare.slice(0, -2));
    if (bare.endsWith('ies')) c.push(bare.slice(0, -3) + 'y');
    if (bare.endsWith('es')) c.push(bare.slice(0, -2));
    if (bare.endsWith('s')) c.push(bare.slice(0, -1));
    if (bare.endsWith('ied')) c.push(bare.slice(0, -3) + 'y');
    if (bare.endsWith('ed')) c.push(bare.slice(0, -2), bare.slice(0, -1), bare.slice(0, -3));
    if (bare.endsWith('ing')) c.push(bare.slice(0, -3), bare.slice(0, -3) + 'e', bare.slice(0, -4));
    if (bare.endsWith('er')) c.push(bare.slice(0, -2), bare.slice(0, -1));
    if (bare.endsWith('ly')) c.push(bare.slice(0, -2));
    return c.find(x => x.length > 2 && K.has(x)) || '';
  }
  function exWords(w) {
    const target = (w.form || w.w).toLowerCase().replace(/[^a-z0-9']/g, '');
    let marked = false;
    return String(w.ex).split(/(\s+)/).map(t => (t.trim() ? `<span class="cnr-t">${exTok(t)}</span>` : t)).join('');
    function exTok(t) {
      const bare = t.toLowerCase().replace(/[^a-z0-9']/g, '');
      const hit = !marked && target && (bare === target || bare === target + 's' || (bare.startsWith(target) && bare.length - target.length <= 3));
      if (hit) { marked = true; return `<mark>${esc(t)}</mark>`; }
      const mine = bare.length > 2 ? lemmaOf(bare) : '', xi = mine ? null : exInfo(bare), lm = mine || (xi && xi.lem) || '';
      // 虛線＝生字裡的字、可以加入的字；常用的簡單字也能點（看意思），但不畫線
      return lm ? t.replace(/^([^A-Za-z]*)(.*?)([^A-Za-z']*)$/, (_, a, m, b) => `${esc(a)}<span class="cnr-k${mine || xi.id ? '' : ' cnr-kb'}" data-l="${esc(lm)}">${esc(m)}</span>${esc(b)}`) : esc(t);
    }
  }
  // 播例句時，念到哪個字就亮哪個字（照字的長短估時間）；回傳停止的函式（2026-12-14 使用者）
  function karaoke(frac) {
    const toks = [...document.querySelectorAll('#cnrEx .ex:not(.ex2) .cnr-t')];   // 只跟著正在念的那一句（第二個例句不算）
    if (!toks.length) return () => {};
    const wt = toks.map(t => t.textContent.length + 2), tot = wt.reduce((a, b) => a + b, 0);
    let last = -1;
    const iv = setInterval(() => {
      const f = frac(); if (f == null || !(f >= 0)) return;
      const x = Math.min(0.999, f) * tot; let acc = 0, i = 0;
      while (i < toks.length - 1 && acc + wt[i] <= x) acc += wt[i++];
      if (i !== last) { if (last >= 0) toks[last].classList.remove('now'); toks[i].classList.add('now'); last = i; }
    }, 90);
    return () => { clearInterval(iv); if (last >= 0) toks[last].classList.remove('now'); };
  }
  // 例句的字典（sync_cnn.py 查好的）：字形 → 原形、中文、KK；編號 0＝太簡單（國小程度），只看意思
  function exInfo(tok) {
    const E = (window.CNN && window.CNN.exd) || null;
    const bare = String(tok || '').toLowerCase().replace(/’/g, "'").replace(/[^a-z']/g, '').replace(/^'+|'+$/g, '');
    if (!bare || !E) return null;
    const lem = (E.f || {})[bare] || bare, x = (E.w || {})[lem];
    return x ? { lem, id: x[0], kk: x[1], zh: x[2] } : null;
  }
  /* 高中小說(龍騰)（2026-12-17）：小說網站 wordshu-novel 嵌在「影片學習」裡，用 postMessage 通知
     - wordshu-add-word {word, zh, source}：加進生字（跟影片選字加的字一樣，排進新單字）；已經有的不重複加
     - wordshu-novel-complete {chapter, via}：讀完一章送金幣，每章只送一次；真的聽完 5,000，按「我讀完了」2,500 */
  const NOVEL_URL = 'https://wordshu-novel.pages.dev';
  // 閱讀活動（2026-12-19 使用者「高倍積分活動 限時一周，每課答題完有高級拉霸」）：只有單字術（小說分頁）。
  //   活動期間：閱讀測驗答對 ×3（3,000 → 9,000）
  //   一章的題目全部答完（對錯都算）：送 1 片「仙界碎片」或「字訣碎片」（各一半機會），每章只送一次，不限活動期間（2026-12-19 使用者：拉霸改成碎片、隨機給仙界碎片或字訣碎片）
  const NQE = { from: Date.parse('2026-12-19T18:00:00+08:00'), to: Date.parse('2026-12-27T00:00:00+08:00'), x: 3,
    on() { return OWN; } /* 2026-12-21 使用者：以後閱讀都維持促銷後的給分（不再限時） */, end: '12/26（六）晚上 12 點' };
  window.NQE = NQE;
  function novelMsg(e) {
    const nf0 = document.getElementById('novelFrame'), ownA = e.origin === 'https://wordshu.pages.dev' && !!nf0 && e.source === nf0.contentWindow && /^(anim|ltshort|hlshort|smshort|syshort|ddshort|lvshort|lwshort)_/.test(String((e.data || {}).chapter || ''));   // RQSEG2_20261225
    if (e.origin !== NOVEL_URL && !ownA) return;   // 只接受小說網站（和地圖嵌的單字術短文頁）
    const RO = ownA ? e.origin : NOVEL_URL;
    if (ownA) {
      const d0 = e.data || {};
      if (d0.type === 'wordshu-novel-quiz' && d0.ok) { let got = 0; try { got = lmRqAns(d0.chapter, +d0.q || 0, true) || 0; } catch (er) { /* */ } try { e.source.postMessage({ type: 'wordshu-novel-quiz-ok', chapter: d0.chapter, q: +d0.q || 0, got, had: !got, nqs: +(load().nqs) || 0 }, RO); } catch (er) { /* */ } return; }
      if (d0.type === 'wordshu-novel-quiz-miss') { try { lmRqAns(d0.chapter, +d0.q || 0, false); } catch (er) { /* */ } return; }
      if (!/^wordshu-(quiz-hello|add-word)$/.test(String(d0.type))) return;   // 進度由 lmRqAns 記；讀完、獎勵交給地圖（lmRqDone）
    }
    const d = e.data || {};
    if (d.type === 'wordshu-add-word' && d.word) {
      if (window.__lmXa && document.getElementById('novelFrame') === nf && window.__lmXa(d)) return;   // GS1：地圖讀故事站：接在這一段後面背
      const lem = String(d.word).toLowerCase().trim();
      knownSet();
      if (lemmaWord.get(lem) || allW().find(x => x.w === lem)) { toast(`「${lem}」已經在你的生字裡`); return; }
      const st = load(); st.vadd = st.vadd || {};
      if (st.vadd[lem]) { toast(`「${lem}」已經加過了`); return; }
      const info = exInfo(lem);
      if (!info || !info.id) {   // 例句字典沒有：到字庫找（托福等大字庫要先載入）
        loadDecks().then(() => {
          _dw = null; const T = (DECKS().toefl || {}).words || [];   // 托福小說：同一個字先算在托福字庫
          const dw = (/^tfn/.test(String(d.chapter || '')) && T.some(x => x.w === lem)) ? { did: 'toefl' } : deckWord(lem);
          if (!dw) { toast(`「${lem}」不在單字術的字庫裡，先存在小說的生字本`); return; }
          const s2 = load(), v = ((s2.decks = s2.decks || {})[dw.did] = s2.decks[dw.did] || { add: {}, known: {} });
          v.add = v.add || {}; v.known = v.known || {};
          if (v.add[lem]) { toast(`「${lem}」已經加過了`); return; }
          v.add[lem] = ymd(); delete v.known[lem]; save(s2); known = null; _aw = null;
          toast(`加入「${lem}」了，會排進新單字（第一次）`);
        }).catch(() => toast(`「${lem}」不在單字術的字庫裡，先存在小說的生字本`));
        return;
      }
      st.vadd[lem] = { d: ymd(), id: info.id, t: lem, kk: info.kk, zh: d.zh || info.zh, pos: '', ex: '', exzh: '', form: lem, src: 'novel:' + String(d.source || '') };
      save(st); known = null;
      toast(`加入「${lem}」了，會排進新單字（第一次）`);
    } else if (d.type === 'wordshu-quiz-hello') {   // 小說閱讀測驗（2026-12-19 使用者；測試中，只給測試帳號）
      const src = e.source;
      // 2026-12-20 使用者「同一題答三次、一直叫我回去讀第二章」：把存檔裡這章的測驗進度一起傳回去（跟著帳號同步）
      let prog = null;
      try {
        const sv = load(), c = String(d.chapter || ''), pg = (sv.novelqp || {})[c] || {}, ans = Object.assign({}, pg.ans || {});
        Object.keys(sv.novelq || {}).forEach(k => { const m = k.match(/^novelq:(.+):(\d+)$/); if (m && m[1] === c && !(m[2] in ans)) ans[m[2]] = 1; });
        prog = { page: +pg.page || 0, ans, done: !!(sv.novelqd || {})[c] };
      } catch (e2) { /* */ }
      // 2026-12-20 使用者「每次回去都回到第一章」：記住最後讀的那一章（跟著帳號），下次打開小說直接到那一章
      try { if (typeof d.url === 'string' && d.url.indexOf(NOVEL_URL + '/') === 0) { const sv = load(); sv.novelLast = { u: d.url.split('#')[0], t: Date.now() }; save(sv); } } catch (e2) { /* */ }
      Promise.resolve(window.DUEL_READY).then(() => { try { src.postMessage({ type: 'wordshu-quiz-on', on: true, nqs: +(load().nqs) || 0, prog, ev: null }   /* 2026-12-21 使用者：閃爍的限時活動訊息關掉 */, RO); } catch (e2) { /* */ } });
    } else if (d.type === 'wordshu-novel-quiz-prog' && d.chapter) {   // 小說測驗翻頁／答題：進度存進存檔（2026-12-20）
      const sv = load(); sv.novelqp = sv.novelqp || {};
      const o = sv.novelqp[d.chapter] || { page: 0, ans: {} }, a = d.ans && typeof d.ans === 'object' ? d.ans : {};
      o.page = Math.max(+o.page || 0, +d.page || 0); o.ans = o.ans || {};
      Object.keys(a).forEach(k => { if (/^\d+$/.test(k) && !(k in o.ans)) o.ans[k] = a[k] ? 1 : 0; });
      sv.novelqp[d.chapter] = o; save(sv);   // 2026-12-19 使用者：開放給所有人
    } else if (d.type === 'wordshu-novel-quiz' && d.chapter && d.ok) {   // 第一次就答對一題 3,000（使用者定），每題只給一次
      const key = 'novelq:' + d.chapter + ':' + (+d.q || 0), src = e.source;
      let given = {}; try { given = JSON.parse(localStorage.getItem('cnr-novelq') || '{}'); } catch (e2) { /* */ }
      const st = load(); st.novelq = st.novelq || {};   // 記在存檔裡（跟著帳號同步），換裝置也不會重拿
      let got = 0;
      // 2026-12-20 使用者「其他版本福利跟第一次一樣，只是全部都算 1/2」：別的版本已經答完這一課 → 金幣一半、累計算半題、讀完的獎勵各 50% 機會
      const skc = c => /^(kangxuan|nanyi|hanlin2)_/.test(c) ? c.replace(/^[a-z0-9]+_/, '') : null;
      const rev = !!skc(d.chapter) && Object.keys(st.novelqd || {}).some(k => k !== d.chapter && skc(k) === skc(d.chapter));
      if (!(st.nqp = st.nqp || {})[key] && !st.novelq[key]) { st.nqp[key] = ymd(); save(st); }   // 修練點：第一次答對（PTS20261221）
      if (!given[key] && !st.novelq[key]) {
        got = window.Game && Game.earn ? Game.earn(key, (NQE.on() ? 3000 * NQE.x : 3000) / (rev ? 2 : 1)) || 0 : 0;   // 活動期間 ×3
        if (got) { given[key] = 1; localStorage.setItem('cnr-novelq', JSON.stringify(given)); st.novelq[key] = { d: ymd(), n: got }; save(st); }
      }
      // 小說連對（2026-12-20 使用者）：第一次就答對、連續 20 題 → 掉 1 片碎片（玄鐵／仙界／字訣／紅豆丹碎片隨機；有玄鐵爐了玄鐵改成別的）。第一次答錯就從 0 重算；記在存檔 nqs（跟著帳號）
      // 2026-12-20 使用者改：不用連對，改成「累計」第一次就答對 20 題；答錯不歸零。別的版本已經讀完的同一課（複習）不算
      let sh = '', cnt = false;
      if (got) {   // 每題只算一次（got＝這題第一次拿錢），重答不會再算
        cnt = true; const s2 = load(); s2.nqs = (+s2.nqs || 0) + (rev ? 0.5 : 1);
        if (s2.nqs >= 20 && window.Game && Game.addSh) {
          let lu = 0; try { lu = (JSON.parse(localStorage.getItem('jhvocab-game:rpg') || '{}') || {}).lu || 0; } catch (e2) { /* */ }
          const T = lu ? ['xf', 'zf', 'rbd'] : ['xt', 'xf', 'zf', 'rbd'];
          sh = T[Math.floor(Math.random() * T.length)]; Game.addSh(sh); s2.nqs = 0;
        }
        s2.nqs_t = Date.now(); save(s2);
      }
      // 告訴小說那一頁：真的加了多少（小說那邊在按鈕上跳「+3,000」、放金幣聲；0＝這題拿過了）（2026-12-19 使用者）
      try { src.postMessage({ type: 'wordshu-novel-quiz-ok', chapter: d.chapter, q: +d.q || 0, got, had: !got, sh, half: rev, streak: cnt ? (+(load().nqs) || 0) : undefined, nqs: +(load().nqs) || 0 }, NOVEL_URL); } catch (e2) { /* */ }
    } else if (d.type === 'wordshu-novel-quiz-miss' && d.chapter) {   // 答錯：改成累計以後不歸零（2026-12-20 使用者），不做事
    } else if (d.type === 'wordshu-novel-quiz-done' && d.chapter) {   // 一章的閱讀測驗全部答完：送 1 片仙界碎片（每章一次，記在存檔）
      const src = e.source, st = load(); st.novelqd = st.novelqd || {};
      // 防亂猜（2026-12-20 使用者）：第一次就答對不到 7 成 → 只有每題金幣，不給拼圖、道具、活動券，也不記成答完（可以重新作答再拿）
      if (typeof d.rate === 'number' && d.rate < 0.7 && !st.novelqd[d.chapter]) { try { src.postMessage({ type: 'wordshu-novel-quiz-done-ok', chapter: d.chapter, low: 1, rate: d.rate }, NOVEL_URL); } catch (e2) { /* */ } return; }
      let xf = 0;
      let kind = 'xf', tk = 0, dup = false, rb = 0, kp = 0, it = '';
      // 國中三個版本（康軒、南一、翰林）同一課的故事差不多：別的版本這一課已經答完過，碎片只有 1/3 機會（2026-12-19 使用者）；活動券照送
      const sk = c => /^(kangxuan|nanyi|hanlin2)_/.test(c) ? c.replace(/^[a-z0-9]+_/, '') : null;
      // 神識（2026-12-20 使用者：閱讀→神識，字訣術改看單字點）：讀完第 1 章＝第 1 層，之後每 5 章升一層（別的版本同一課算半章），第 10 層＋9上 L2（比武小本子）＝圓滿（11）；冒險版 game.js 同一套算法
      const zjLv = q => { const k = c => (/^(kangxuan|nanyi|hanlin2)_/.test(c) ? c.replace(/^[a-z0-9]+_/, '') : c), seen = new Set(); let u = 0;
        for (const c of Object.keys(q).sort((a, b) => String(q[a]).localeCompare(String(q[b])) || a.localeCompare(b))) { u += seen.has(k(c)) ? 0.5 : 1; seen.add(k(c)); }
        return Object.keys(q).some(c => ['kangxuan_7a_l01', 'nanyi_7a_l01', 'hanlin2_7a_l01', 'hanlin_8a_l05', 'longteng2_b1_l01'].includes(c)) ? ((L => (L >= 10 && Object.keys(q).some(c => /^(kangxuan|nanyi|hanlin2)_9a_l02$/.test(c)) ? 11 : L))(Math.min(10, 1 + Math.floor((u - 1) / 5)))) : 0; };
      const zj0 = zjLv(st.novelqd); let zjUp = 0;
      if (!st.novelqd[d.chapter] && window.Game && Game.addXf) {
        dup = !!sk(d.chapter) && Object.keys(st.novelqd).some(k => k !== d.chapter && sk(k) === sk(d.chapter));
        // 故事裡出現紅豆丹（茶婆婆送的）那一課：送 1 顆紅豆丹，不送碎片；三個版本只送一次（2026-12-19 使用者）
        // 別的版本讀過同一課：獎勵都算半份，累計起來（2026-12-20 使用者「本來一章一張活動券，變成兩章一張」）；存在 nqh（跟著帳號同步）
        let full = !dup;
        if (dup) { st.nqh = (+st.nqh || 0) + 0.5; if (st.nqh >= 1) { st.nqh -= 1; full = true; } st.nqs_t = Date.now(); }
        // 紅豆丹那一課（2026-12-20 使用者「不同版本的都可以再給一次紅豆丹」）：每個版本第一次答完都給 1 顆完整的，不打對折
        if (sk(d.chapter) === '7a_l02' && Game.addRb) { Game.addRb(); rb = 1; }
        const half = () => full;
        // 2026-12-20 使用者：讀完一章不再直接給仙界／字訣碎片（碎片統一從寶箱拿），改送 1 片鑰匙拼圖（不受一天 1 片的限制，也算練完 1 組）；別的版本讀過同一課只有 1/3 機會
        if (Game.addKp && half()) { Game.addKp(); kp = 1; }
        if (Game.addTk && half()) { Game.addTk(); tk = 1; }
        // 小說故事道具（2026-12-20 使用者）：這一課是道具出場的那課、而且別的版本沒答完過 → 告訴小說頁；道具本身由冒險版 credit 看 novelqd 發
        it = { '7a_l05': 'bell', '7b_l03': 'cloak', '8a_l01': 'tea', '8a_l05': 'fire', '8b_l03': 'stone' }[sk(d.chapter) || d.chapter.replace(/^[a-z0-9]+_/, '')] || '';
        st.novelqd[d.chapter] = ymd(); save(st);   if (window.Game && Game.zjSync) setTimeout(() => { try { Game.zjSync(); } catch (e2) { /* */ } }, 1200);   // 字訣術：讀完一章看看有沒有升層（2026-12-20）
      }   // 2026-12-19 使用者：每課答完也送 1 張活動券
      { const z1 = zjLv(st.novelqd); if (z1 > zj0 && z1 > (+st.sxShown || 0)) { zjUp = z1; st.sxShown = z1; save(st); } }   // 神識升層：小說頁跳全螢幕恭喜（冒險版就不再跳同一層）
      try { src.postMessage({ type: 'wordshu-novel-quiz-done-ok', sx: zjUp, chapter: d.chapter, xf, kind, tk, dup, half: dup && !kp && !tk, rb, kp, it, name: kind === 'zf' ? '字訣碎片' : '仙界碎片' }, NOVEL_URL); } catch (e2) { /* */ }
    } else if (d.type === 'wordshu-open-sup' && window.Game && Game.openSpin) {   // 小說那邊按「現在去拉」
      Game.openSpin(true);
    } else if (d.type === 'wordshu-novel-has-quiz' && d.chapter) {   // 這章有閱讀測驗：不給讀完金幣（2026-12-19 使用者：已經送碎片和每題答對的金幣了）
      try { localStorage.setItem('novelHasQuiz:' + d.chapter, '1'); } catch (e2) { /* */ }
    } else if (d.type === 'wordshu-novel-complete' && d.chapter) {
      const key = 'novelReward:' + d.chapter;
      if (localStorage.getItem(key)) return;
      if (localStorage.getItem('novelHasQuiz:' + d.chapter)) return;
      const n = d.via === 'audio' ? 5000 : 2500;   // 2026-12-17 使用者：×10
      const got = window.Game && Game.earn ? Game.earn('novel:' + d.chapter, n) : 0;
      if (got || !(window.Game && Game.earn)) localStorage.setItem(key, Date.now());
      if (got) toast(`讀完一章小說，+💰 ${n}`);
    }
  }
  window.addEventListener('message', OWN ? novelMsg : e => { const nf0 = document.getElementById('novelFrame'); if (nf0 && e.source === nf0.contentWindow && e.origin === 'https://wordshu.pages.dev') novelMsg(e); });   // RQSEG2_20261225
  // 點例句裡的字：意思、音標，還沒在生字裡的可以加入（跟影片選字加的字一樣，排進新單字），例句就用這一句
  function wordPop(lemma, anchor, ctx) {
    knownSet();
    const w = lemmaWord.get(lemma) || allW().find(x => x.w === lemma), info = w ? null : exInfo(lemma);
    const mine = !!w || ((window.CNN && window.CNN.known) || []).includes(lemma);
    const old = document.getElementById('cnrPop'); if (old) old.remove();
    const el = document.createElement('div');
    el.id = 'cnrPop'; el.className = 'cnr-pop';
    const surf = anchor.textContent;
    el.innerHTML = w
      ? `<b>${esc(w.w)}</b> <span class="muted">${w.kk ? esc(kkS(w.w || l, w.kk)) : ''}</span><div>${zhPos(w)}</div><div class="cnr-pop-b"><button class="btn" data-a="say">🔊</button><button class="btn" disabled>✓ 已在生字裡</button><button class="btn" data-a="x">關閉</button></div>`
      : info ? `<b>${esc(info.lem)}</b> <span class="muted">${info.kk ? esc(kkS(info.lem, info.kk)) : ''}</span><div>${esc(info.zh)}</div>
          ${!mine && !info.id ? '<div class="muted small">常用的簡單字，不用加</div>' : ''}
          <div class="cnr-pop-b"><button class="btn" data-a="say">🔊</button>${mine ? '<button class="btn" disabled>✓ 已在生字裡</button>' : info.id ? '<button class="btn primary" data-a="add">＋ 加入生字</button>' : ''}<button class="btn" data-a="x">關閉</button></div>`
      : `<b>${esc(lemma)}</b><div class="muted small">${mine ? '已在你的生字庫（這個字沒有放上網站）' : '查不到這個字'}</div><div class="cnr-pop-b"><button class="btn" data-a="x">關閉</button></div>`;
    (anchor.closest('.ex, .pr-ex') || anchor.parentNode).appendChild(el);
    el.onclick = e => {
      e.stopPropagation();
      const a = e.target.closest('button'); if (!a) return;
      if (a.dataset.a === 'say') { Speech.stop(); if (w) sayW(w); else Speech.say(info ? info.lem : lemma, 0.85); }
      if (a.dataset.a === 'x') el.remove();
      if (a.dataset.a === 'add' && info) {
        const st = load(), c = ctx || {};
        st.vadd = st.vadd || {};
        if (!st.vadd[info.lem]) st.vadd[info.lem] = { d: ymd(), id: info.id, t: surf, kk: info.kk, zh: info.zh, pos: '',
          ex: c.ex || '', exzh: c.exzh || '', form: surf, ...(c.yt && c.t1 > c.t0 ? { yt: c.yt, t0: c.t0, t1: c.t1 } : {}) };
        save(st);
        known = null;
        el.remove();
        toast(`加入「${info.lem}」了，會排進新單字（第一次）`);
      }
    };
  }

  let clipOn = false;   // 正在播這個字的原句
  async function clip(r, w) { clipOn = true; try { return await clip0(r, w); } finally { clipOn = false; } }
  async function clip0(r, w) {
    const box = document.getElementById('cnrVidBox'), hint = document.getElementById('cnrHint');
    box.classList.remove('off');
    if (!player) {
      if (!playerReady) makePlayer(document.getElementById('cnrVid'), w.yt);
      await Promise.race([playerReady, sleep(8000)]);
    }
    if (!player || !ok(r)) return ok(r);
    try { player.loadVideoById({ videoId: w.yt, startSeconds: w.t0, endSeconds: w.t1 }); } catch (e) { return ok(r); }
    const t0 = Date.now();
    let started = false, limit = (w.t1 - w.t0) * 1000 + 12000;
    const kst = karaoke(() => { if (!started) return null; try { return (player.getCurrentTime() - w.t0) / (w.t1 - w.t0); } catch (e) { return null; } });
    while (true) {
      if (!ok(r)) { kst(); try { player.pauseVideo(); } catch (e) { /* */ } hint.textContent = ''; return false; }
      let st = -1, t = 0;
      try { st = player.getPlayerState(); t = player.getCurrentTime(); } catch (e) { /* */ }
      if (st === 1 && t >= w.t0 - 0.5) { started = true; hint.textContent = ''; }
      if (started && (st === 0 || st === 2 || t >= w.t1)) break;
      // 手機第一次：瀏覽器規定要親手點一下影片才會播
      if (!started && Date.now() - t0 > 2500) { hint.textContent = '👆 點一下影片開始播放（只有第一次需要）'; limit = Math.max(limit, 60000); }
      if (Date.now() - t0 > limit) break;
      await sleep(80);
    }
    kst();
    try { player.pauseVideo(); } catch (e) { /* */ }
    hint.textContent = '';
    return ok(r);
  }

  // 念單字：AI 預錄音檔；練習室把這個字設成「電腦語音」的就用系統語音
  function sayW(w) {
    if (w.j) return Speech.word({ id: w.j, w: w.w }, curRate);   // 國中的字：單字王原本的錄音
    if (w.au && !(window.AUDIO_INDEX && window.AUDIO_INDEX['w' + w.id])) return playMp3(w.au);   // 字庫的字：字庫附的發音
    if (w.tts && window.speechSynthesis) return Speech.say(w.w, 0.85 * ((S() || {}).speed || 1) * curRate);
    return Speech.word(w, curRate);
  }

  // 單字一個字母一格（音節兩色照舊）：拼字時播到哪個字母就亮哪個（2026-12-18 使用者：學冒險版單字王的閃卡）
  function chHtml(word) {
    let k = 0, i = 0;
    return String(word || '').split(/([^A-Za-z]+)/).map(t => {
      if (!/[A-Za-z]/.test(t)) { const o = [...t].map(c => `<span class="ch${c === ' ' ? ' sp' : ''}">${esc(c)}</span>`).join(''); i += t.length; return o; }
      return (Practice.syllabify ? Practice.syllabify(t) : [t]).map(sg => `<span class="syl${k++ % 2}">${[...sg].map(c => `<span class="ch" data-i="${i++}">${esc(c)}</span>`).join('')}</span>`).join('');
    }).join('');
  }
  // 拼一次：一個字母一個字母念，念到的字母亮黃放大；音節之間停一下
  // 拼字的字母音：Speech.clip 的速度最多 2 倍，而且每個字母都要重新解開音檔 → 這裡自己播：
  // 字母音檔先解開一次留著，播放速度最多到 3 倍（2026-12-21 使用者：閃卡拼字 f-e-r 要再快）
  const _lu = {}, _la = [];   // 兩個播放器輪流：上一個字母的尾音（靜音）還在播，下一個字母就開始
  let _lk = 0;
  async function letterFast(c, rate) {
    const k = 'l_' + String(c).toLowerCase();
    if (typeof Packs === 'undefined' || !Speech.useAI || !Speech.useAI()) return Speech.letter(c, rate);
    const tok = Speech.token;
    let url = _lu[k];
    if (!url) { try { url = _lu[k] = await Packs.url(k); } catch (e) { url = null; } }
    if (!url) { delete _lu[k]; return Speech.letter(c, rate); }
    if (tok !== Speech.token) return false;
    const a = _la[_lk] = _la[_lk] || new Audio(); _lk = 1 - _lk;
    const r = Math.min(1.45, Math.max(0.5, rate || 1));   // 2026-12-21 使用者：3 倍太快，約原本的 1.25 倍（1.45 實測每個字母 0.18 秒）（每個字母約 0.18 秒）
    return new Promise(res => {
      let done = false, t2 = 0;
      const fin = v => { if (done) return; done = true; clearTimeout(t); clearTimeout(t2); a.onended = a.onerror = a.onplaying = null; res(v === 'err' ? 'err' : tok === Speech.token); };
      const t = setTimeout(() => fin(true), 2500);
      a.onended = () => fin(true); a.onerror = () => fin('err');
      // 字母音檔後面約 70 毫秒是靜音：播到那裡就換下一個字母
      a.onplaying = () => { const d = (a.duration && isFinite(a.duration) ? a.duration * 1000 : 350) - 70; t2 = setTimeout(() => fin(true), Math.max(50, d / r)); };
      a.src = url; a.preservesPitch = true; a.webkitPreservesPitch = true; a.defaultPlaybackRate = r; a.playbackRate = r;
      const p = a.play(); if (p) p.then(() => { a.playbackRate = r; }).catch(() => fin('err'));
    }).then(v => (v === 'err' ? Speech.letter(c, rate) : v));
  }
  async function spellW(r, w) {
    const box = document.getElementById('cnrWord'); if (!box || !Speech.letter || badW(w)) return true;   // 歧視字不拼字母
    const word = String(w.w || ''), chars = [...box.querySelectorAll('.ch[data-i]')];
    if (!/[A-Za-z]/.test(word) || word.replace(/[^A-Za-z]/g, '').length > 16) return true;   // 很長的片語不拼
    const lr = (((typeof Store !== 'undefined' && Store.data && Store.data.settings) || {}).letterRate || 1.2) * 6;   // 2026-12-18 使用者：拼字再快一倍；2026-12-21 使用者：閃卡的拼音再快兩倍
    const off = () => chars.forEach(c => c.classList.remove('on'));
    for (const sg of box.querySelectorAll('.syl0, .syl1')) {
      for (const el of sg.querySelectorAll('.ch[data-i]')) {
        if (!ok(r)) { off(); return false; }
        off(); el.classList.add('on');
        if (!(await letterFast(word[+el.dataset.i], lr)) && !ok(r)) { off(); return false; }
      }
      if (!(await wait(r, 40))) { off(); return false; }
    }
    off();
    return wait(r, 200);
  }
  const zhOf = w => String(w.zh || '').split(/\n/)[0].replace(/\b(?:n|v|vt|vi|adj|adv|prep|conj|pron|aux|int|art|num|phr)\.\s*/gi, '').trim();   // 不念詞性
  async function playWord(r, w) {
    show(r, w);
    const hasClip = !r.noClip && !!(w.yt && w.t1 > w.t0 && !(isVm(w.yt) ? vmFailed : ytFailed && !mp4Of(w.yt)));   // 快速閃卡：不播原句；連不到 YouTube 但有自己的影片檔：照樣播
    /* 2026-12-18 使用者：閃卡＝（英文 → 中文 → 拼一次）×2 → 例句；快速閃卡＝（英文 → 中文 → 拼一次）×2 → 中文
       2026-12-19 使用者：閃卡第二輪不拼 → 英文 → 中文 → 拼一次 → 英文 → 中文 → 例句（快速閃卡照舊）
       2026-12-21 使用者：閃卡第二輪也不念中文 → 英文 → 中文 → 拼一次 → 英文 → 例句 */
    if (hasClip && playerReady) { const cu = () => { try { if (r.cur === w && alive(r) && player && player.cue) player.cue(w.yt, w.t0); } catch (e) { /* */ } }; if (player) cu(); else playerReady.then(() => { if (!clipOn) cu(); }).catch(() => {}); }
    const zt = Speech.sayZh ? zhOf(w) : '';
    const box = document.getElementById('cnrWord');
    for (let n = 0; n < 2; n++) {
      if (!ok(r)) return false;
      if (box) box.classList.add('say');
      const said = await sayW(w);
      if (box) box.classList.remove('say');
      if (!said && !ok(r)) return false;
      if (!(await wait(r, 250))) return false;
      if (zt && (n === 0 || r.noClip)) { await Speech.sayZh(zt, curRate * 2); if (!(await wait(r, 250))) return false; }   // 2026-12-21 使用者：閃卡第二次英文念完直接接例句（不念第二次中文）
      if (n === 0 || r.noClip) { if (!(await spellW(r, w))) return false; if (!(await wait(r, 350))) return false; }
    }
    if (r.noClip && zt) {   // 快速閃卡：最後再念一次中文（中文都念兩倍速，2026-12-18 使用者）
      if (!ok(r)) return false;
      await Speech.sayZh(zt, curRate * 2);
      if (!(await wait(r, 300))) return false;
    }
    if (hasClip) {
      if (!(await clip(r, w))) return false;
      if (!(await wait(r, 500))) return false;
    } else if (!r.noClip && w.ax && w.ex) {   // 字庫的字：播 AI 例句的發音
      const kst = karaoke(() => (curAudio && curAudio.duration ? curAudio.currentTime / curAudio.duration : null));
      await playMp3(w.ax); kst();
      if (!ok(r)) return false;
      if (!(await wait(r, 500))) return false;
    }
    return true;
  }

  // 關卡列：◀ 上一組 ①閃卡 ②看英選中 … 下一組 ▶
  // 今天的進度：小烏龜在一條線上往前爬（爬過的綠色、還沒爬的空心灰線），用今天的組數算
  function trk(r) {
    const el = document.getElementById('cnrName'); if (!el) return;
    const gs = r.p.groups.filter(g => !g.b.all).length ? r.p.groups.filter(g => !g.b.all) : r.p.groups;
    const gr = r.p.groups[r.k], n = gs.length || 1, dn = gs.filter(g => g.done).length;
    // 這一組做到哪：第幾個步驟（閃卡步驟再加上讀到第幾個字），每個步驟都看得到烏龜往前爬
    const ns = r.nseg || 1, sIn = r.segCard && gr && gr.ids.length ? Math.min(1, r.i / gr.ids.length) : 0;
    const cur = gr && gs.includes(gr), inGr = cur ? Math.min(1, ((r.si || 0) + sIn) / ns) : 0;
    const f = Math.min(1, (dn - (cur && gr.done ? 1 : 0) + inGr) / n);   // 讀完第一段就算讀過：這一組照步驟算，不要一下跳滿
    el.title = `今天的複習：${dn} / ${gs.length} 組（現在：${gName(gr)}）`;
    el.innerHTML = `<span class="cnr-tl"><span class="cnr-tf" style="width:${(f * 100).toFixed(1)}%"></span><span class="cnr-tt" style="left:${(f * 100).toFixed(1)}%">🐢</span></span>`;
  }
  function steps(r, segs, si) {
    const ng = document.getElementById('cnrNextG');
    if (ng) ng.style.display = si === 0 && r.k < r.p.groups.length - 1 ? '' : 'none';   // 第一步：右上角可以直接換下一組
    r.si = si; r.nseg = segs.length; r.segCard = !!(segs[si] && segs[si].card); trk(r);
    const el = document.getElementById('cnrSteps'); if (!el) return;
    const S = Practice.SHORT || {}, N = '①②③④⑤⑥⑦⑧⑨';
    const name = sg => sg.card ? (S[sg.card] || sg.card) : sg.quiz.map(m => S[m] || m).join('＋');
    // 一排放得下：只放練習步驟（上一組／下一組拿掉）；步驟多的時候，只有目前這一步寫名稱
    const PH = matchMedia('(orientation:portrait) and (max-width:600px)').matches;   // 手機直拿：步驟寫完整（放不下換行）
    const many = segs.length > 4 && !PH;
    curRate = segs[si] ? rateOf(segs[si]) : 1;
    el.innerHTML = `${r.gmAble ? `<span class="cnr-gm" title="${esc(gmTip())}"><button data-gm="n" class="${r.gmNow ? '' : 'on'}">一般</button><button data-gm="g" class="${r.gmNow ? 'on' : ''}">🎮遊戲</button></span>` : ''}<span class="cnr-sl">${segs.map((sg, i) => `<button class="cnr-st ${i < si ? 'done' : i === si ? 'on' : ''}" data-s="${i}" title="${esc(name(sg))}">${N[i] || i + 1}${many && i !== si ? '' : esc(name(sg))}</button>`).join('')}${r.xt ? `<button class="cnr-st" data-xt="1" title="前面都練完就會開始">${N[segs.length] || segs.length + 1}${many ? '段考' : '段考練習'}</button>` : ''}</span>
      <select class="cnr-rate" title="念的速度（這一步和後面的步驟）">${RATES.map(([v, t]) => `<option value="${v}" ${v === curRate ? 'selected' : ''}>🔊${t}</option>`).join('')}</select>`;
    const rs = el.querySelector('.cnr-rate');
    // 手機直拿的閃卡：語音速度放在例句格子外面的右上方（2026-12-15 使用者）；測驗題照舊放在步驟那一排
    const rb = document.getElementById('cnrRbox');
    if (rb) { rb.innerHTML = ''; if (PH && r.segCard) rb.appendChild(rs); }
    // 測驗題（手機直拿）：語音速度放到題目單字的右邊（2026-12-15 使用者「往下移」）；題目換了就跟著重新對齊
    if (rateObs) { rateObs.disconnect(); rateObs = null; }
    const pr = document.getElementById('cnrPrac');
    if (PH && !r.segCard && pr) {
      pr.style.position = 'relative'; rs.classList.add('cnr-rate-fl');
      const place = () => {
        if (rs.parentNode !== pr) pr.appendChild(rs);
        if (pr.querySelector('.pr-big')) { rs.style.display = 'none'; return; } rs.style.display = '';   // 結算頁不顯示速度（2026-12-25 測試回報）
        const t = pr.querySelector('.pr-word') || pr.querySelector('.pr-bigzh') || pr.querySelector('.pr-blanks') || pr.querySelector('.pr-q'); if (!t) return;
        const P0 = pr.getBoundingClientRect(), h = rs.offsetHeight || 34;
        const fits = (el) => {   // 這一行的字右邊有沒有空位放速度
          if (!el) return false;
          let right; try { const g = document.createRange(); g.selectNodeContents(el); right = g.getBoundingClientRect().right; } catch (e) { right = el.getBoundingClientRect().right; }
          return P0.right - right > (rs.offsetWidth || 90) + 6;
        };
        const ph = t.classList.contains('pr-q') ? null : pr.querySelector('.pr-ph');
        const L = fits(t) ? t : fits(ph) ? ph : null;   // 單字那一行放不下（例如題目是中文）就放到音標那一行
        const B = (L || t).getBoundingClientRect();
        rs.style.top = Math.max(0, (L ? B.top + (B.height - h) / 2 : B.top - h - 2) - P0.top) + 'px';
      };
      rateObs = new MutationObserver(place); rateObs.observe(pr, { childList: true, subtree: true });
      requestAnimationFrame(place);
    }
    rs.onclick = e => e.stopPropagation();
    rs.onchange = () => { setRate(segs, si, +rs.value); toast(`念的速度：${RATES.find(x => x[0] === +rs.value)[1]}（這一步和後面的步驟）`); };
  }

  let rateObs = null;
  async function loop(r) {
    let byId = new Map(allP().map(w => [w.id, w]));
    while (alive(r)) {
      const gr = r.p.groups[r.k];
      if (gr.ids.some(id => !byId.has(id))) { if (!wcDecks) { toast('載入中…', 2500); await loadDecks(); if (!alive(r)) return; } byId = new Map(allP().map(w => [w.id, w])); }   // RSM1226
      const wasNew = !!(gr.newIds && gr.newIds.length);
      const rvM = !wasNew && !!gr.b && !gr.b.all && !gr.b.fresh && gr.b.stage !== 1;   // 今天的複習組（練習模式預設不同）
      // rv：今天到期的複習組、而且今天還沒練完過（2026-12-21：重練、單字庫裡的舊組不算今天的組數，免得刷鑰匙拼圖）
      const rv = !wasNew && !!gr.b && !gr.b.all && !gr.b.fresh && gr.b.stage !== 1 && wcLeft(gr);
      if (spComboG !== gr.ids.join(',')) { spComboG = gr.ids.join(','); spCombo = 0; }   // 聽寫連對：每一組重新算（同一組離開再回來接著算）
      r.gst = { did: new Set(), q: 0, ok: 0, bad: new Set(), badM: {}, coins: 0, wasNew, rv, spun: false };   // badM：每種題型答錯的字（錯題重作用）   // 這一組的結算（題數、答對、金幣、天機寶鼎）
      try { r.xt = !!exOpt(r, gr, wasNew, byId); } catch (e) { r.xt = false; }   // 這一組最後有段考練習：步驟列多顯示一項
      let marked = false;
      /* 什麼時候算完成（2026-12-16 使用者）：複習的組做完任意 2 項；新單字（背新單字、第一天）做完任意 3 項（閃卡也算一項）；選的項目比較少就全部做完
         例外：聽寫比較難，做完一項句子填空或聽寫易就直接算完成
         做完的項目記在這台（cnr-segdone，當天有效），中途離開下次回來接著算 */
      // 選的項目不夠算完成：自動補預設的（聽寫一項就算完成，就不補；中翻英「一般／遊戲」只留一種）（2026-12-21 使用者）
      const want = wasNew || (gr.b && gr.b.stage === 1) ? 3 : 2, cntM = m => !/^(spell|retry|duel|snipe)/.test(m), addM = [];
      // 中翻英遊戲只在第一次學的時候玩；複習的組改成中翻英（一般）（2026-12-21 使用者：遊戲不用出現在複習）
      // 國高中課本的組（2026-12-23 使用者）：沒自己設定的照第幾次換練習；自己設定的照自己的，沒拼字就補聽寫易、第 1 天認字不到 3 項就補
      const tb = !r.p.sp && tbGroup(gr, byId), tbSt = wasNew || !gr.b || gr.b.all || gr.b.fresh ? 1 : (gr.b.stage || 1);
      const PL = r.p.sp ? null : psPlan(tb ? 'b' : 'g', tbSt), pl = !!PL;   // pl：沒自己設定練習模式 → 照第幾天的表，表上的全部做完才算（2026-12-23 使用者）
      const M0 = pl ? PL.slice() : (ms => (rvM ? [...new Set(ms.map(m => (m === 'snipe' ? 'listen' : m)))] : ms))(curModes(rvM));
      if (pl) { /* 照表，不自動補項目 */ } else if (tb) {
        if (tbSt === 1) for (const m of TB_PLAN[1].filter(cntM)) { if (M0.filter(cntM).length + addM.length >= 3) break; if (!M0.includes(m)) addM.push(m); }
        if (tbSt !== 1 && !tbSp(M0)) addM.push('spelleasy');   // 第 1 天不補拼字（2026-12-24）
      } else if (!M0.some(m => /^spell/.test(m))) for (const m of (rvM ? DEF_REV : DEF_MODES)) { if (M0.filter(cntM).length + addM.length >= want) break; if (!M0.includes(m) && !(m === 'listen' && M0.includes('snipe'))) addM.push(m); }
      const DCT = m => /^(spell|duel)/.test(m);
      const runM = pl ? M0.slice() : tb ? [...addM.filter(m => m === 'flash'), ...M0.filter(m => !DCT(m)), ...addM.filter(m => m !== 'flash' && !DCT(m)), ...M0.filter(DCT), ...addM.filter(DCT)]   // 課本組：補的認字項目放在聽寫前面、聽寫放最後
        : addM.includes('flash') ? ['flash', ...M0, ...addM.filter(m => m !== 'flash')] : M0.concat(addM);   // 補閃卡：放最前面先練（2026-12-21 使用者）
      if (addM.length && !r.fillTold) {
        r.fillTold = 1; const NM = { flash: '閃卡', listen: '中翻英', zh: '看英選中', vowel: '母音填空', cons: '子音填空', spelleasy: '聽寫易' }, a1 = addM.filter(m => m !== 'spelleasy' || !tb);
        toast([a1.length ? `練習項目不到 ${tb && tbSt === 1 ? 3 : want} 項，這次自動加上：${a1.map(m => NM[m] || m).join('、')}` : '', tb && addM.includes('spelleasy') ? '國高中課本的字要練拼字，這次自動加上：聽寫易' : ''].filter(Boolean).join('；'), 4500);
      }
      const allM = Practice.segments(runM).map(x => x.card || x.quiz[0]);
      const need = Math.min(wasNew || (gr.b && gr.b.stage === 1) || (tb && tbSt === 1) ? 3 : 2, allM.filter(m => !/^(spell|retry|duel|snipe)/.test(m)).length);   // 課本組第 1 天（含單字庫、第一天的組）都要 3 項認字   // 錯題重作、遊戲版不算一項
      // 錯題重練（2026-12-23 使用者）：有聽寫（聽寫易／句子填空／聽寫遊戲）的組，各步驟答錯、跳過的字最後一起只用聽寫重練，每個字一次；
      // 句子填空有填完的（填錯、看答案也算填完）不重練，填一句很久；按「下一題」跳過的要補做（2026-12-26 使用者）。其他題型錯的一律用聽寫易重練。沒有聽寫的組：每一步做完就重練那一步的錯題（在 Practice 裡）
      const dictG = runM.some(m => /^(spell|duel)/.test(m)) && !r.p.sp;
      const rtM = m => m === 'spell' && !runM.includes('spelleasy') ? 'spell' : 'spelleasy';   // 用聽寫易重練；只有「句子填空跳過、又沒勾聽寫易」的用句子填空補做（2026-12-26）
      r.gst.dict = dictG; r.gst.rtw = new Map(dictG ? Object.entries(rtPendG(gr)) : []);   // 字 → 重練用的聽寫（離開再回來接著練）
      r.gst.rtSave = () => { rtPendGSet(gr, r.gst.rtw); rtPut(gr.ids.join(',') + '|q', r.gst.rtw.size ? [r.gst.q, r.gst.ok, r.gst.sk || 0, [...r.gst.bad]] : null); };   // |q：這組已經答的題數、答對數（2026-12-23）
      r.gst.rtAdd = (w, m) => { if (!dictG) return; const x = rtM(m); if (!r.gst.rtw.has(w) || x === 'spell') { r.gst.rtw.set(w, x); r.gst.rtSave(); } };
      r.gst.rtFill = w => {   // 句子填空這個字填完了：之前跳過、等著補做的不用再補；別的題型也錯過的改回聽寫易（2026-12-26）
        if (!dictG || r.gst.rtw.get(w) !== 'spell') return;
        if (Object.entries(r.gst.badM).some(([k, v]) => k !== 'spell' && v.has(w))) r.gst.rtw.set(w, 'spelleasy'); else r.gst.rtw.delete(w);
        r.gst.rtSave();
      };
      const segR = () => { let L = []; try { const o = JSON.parse(localStorage.getItem('cnr-segdone') || '{}'); if (o.d === ymd()) L = (o.g || {})[gr.ids.join(',')] || []; } catch (e) { /* */ } return L; };   // LP2 真的做過的
      const segL = () => { let L = []; try { const o = JSON.parse(localStorage.getItem('cnr-segdone') || '{}'); if (o.d === ymd()) L = (o.g || {})[gr.ids.join(',')] || []; } catch (e) { /* */ } return [...L, ...runM.filter(m => (m === 'flash' || m === 'quick') && !L.includes(m))]; };   // LP2_20261226 閃卡跳過也算做過
      // 課本組什麼時候算讀完：第 1 天做完 need 項認字（閃卡也算），只做聽寫易不算；第 2 天起要練到拼字（2026-12-23、12-24 使用者）
      const tbNeed = tb && tbSt === 1 ? need : 0, tbSpOK = L => tbSt === 1 || tbSp(L), tbOK = L => tbSpOK(L) && L.filter(cntM).length >= tbNeed;   // 第 1 天不要求拼字（2026-12-24）
      const plOK = L => M0.every(m => L.includes(m));   // 照表：今天表上的項目都做完
      const canMark = () => { const L = segL(); return pl ? plOK(L) : tb ? tbOK(L) : L.some(m => /^spell/.test(m)) || L.filter(cntM).length >= need; };
      // 還沒算讀完時接著練哪一項、還差幾項（課本組：認字不夠先補認字，沒練拼字就接拼字）
      const tbUse = (m, L) => (cntM(m) && L.filter(cntM).length < tbNeed) || (!tbSpOK(L) && (/^spell/.test(m) || m === 'vowel' || m === 'cons'));
      const nxSeg = L => segs.findIndex(sg => { const m = gmBase(sg.card || sg.quiz[0]); return !L.includes(m) && (pl ? M0.includes(m) : tb ? tbUse(m, L) : cntM(m)); });
      const leftN = L => pl ? M0.filter(m => !L.includes(m)).length : tb ? Math.max(0, tbNeed - L.filter(cntM).length) + (tbSpOK(L) ? 0 : runM.some(m => /^spell/.test(m)) ? 1 : ['vowel', 'cons'].filter(m => !L.includes(m)).length) : need - L.length;
      const finish = (sg, all) => {
        if (marked) return;
        const m = gmBase(sg ? sg.card || sg.quiz[0] : '');
        // 2026-12-19 使用者：聽寫要從頭練到尾，每一題都要答（打錯沒關係）才算；有跳過的題目不算這一項
        if (/^spell/.test(m) && all === false) { toast(`${gName(gr)}：${m === 'spell' ? '句子填空' : '聽寫易'}有題目跳過沒答，要每一題都答完才算`); return; }
        if (/^spell/.test(m)) segDone(gr, m);   // 記下做過聽寫（錯題重練完回來判斷用）
        if (pl) {   // 照表（2026-12-23）：今天表上的項目全部做完才算讀完
          if (m) segDone(gr, m);
          const L = segL(), left = M0.filter(x => !L.includes(x));
          if (left.length) { toast(`${gName(gr)}：完成 ${M0.length - left.length} / ${M0.length} 項，還要練：${left.map(x => PL_NM[x] || x).join('、')}`, 3500); return; }
        } else if (tb) {   // 課本組（2026-12-23）
          if (m) segDone(gr, m);
          const L = segL();
          if (!tbOK(L)) {
            const spN = runM.includes('spelleasy') ? '聽寫易' : runM.includes('spell') ? '句子填空' : '母音填空＋子音填空', n = L.filter(cntM).length;
            toast(!tbSpOK(L) ? `${gName(gr)}：完成 ${L.length} 項練習，還要練完拼字（${spN}）才算讀完` : `${gName(gr)}：認字的練習再做 ${tbNeed - n} 項（閃卡、看英選中、母音填空）才算讀完`, 4000);
            return;
          }
        } else if (need > 1 && sg && !/^spell/.test(m)) {   // 聽寫做完一項就直接算完成
          const n = Math.max(segDone(gr, m), segL().length);   // LP2_20261226 閃卡也算
          if (n < need) { toast(`${gName(gr)}：完成 ${n} / ${need} 項練習，再 ${need - n} 項就算讀完`); return; }
        }
        if (dictG && r.gst.rtw.size) { r.gst.wantMark = true; return; }   // 有聽寫的組：錯題用聽寫重練完才算讀完
        return doMark();
      };
      async function doMark() {
        if (marked) return;
        if (!(await exGate(r, gr, wasNew, byId)) || marked) return;   // 段考練習：第 1、4、15 天的國中課本組讀完前考 10 題；中途離開就先不算讀完
        // 讀完：記下這些字是不是課本組學的（之後的複習組照這個判斷）、地圖單字站打勾、提示讀完了
        marked = true; r.gst.marked = true; segPosSet(gr, null); markDone(gr); if (wasNew) tbwSet(gr.ids, tb ? 1 : 0); if (r.p.lm && !/^rev/.test(r.p.lm.k)) { const q = r.p.lm; try { const R = lmRec(lmSt(), q.d, q.l); if (!/^(wx|pw)/.test(q.k) && (wasNew || (!(R.s || {})[q.k] && !R.fin))) r.gst.mk = `m|${q.d}|${q.l}|${q.k}`; } catch (e) { /* */ } /* TK3_20261226 這一站第一次過關 */ lmMark(q.d, q.l, q.k); } toast(wasNew ? `${gName(gr)}讀完了：從今天開始排複習` : `${gName(gr)}：今天的份讀完了`);
      }
      // 中途離開也要算：答題的天機寶鼎題數、活動券（Game.groupDone 只算一次）
      r.settle = () => { const g = r.gst; if (g && !g.gd && g.marked /* TK2_20261226 回來時項目都做完了、這次 0 題也算 */ && typeof Game !== 'undefined' && Game.groupDone) g.gd = Game.groupDone(g.q, !!g.wasNew, !!g.rv, g.q ? g.ok / g.q : 0, g.mk || ''); const mp = !!(r.p.lm && /^rev/.test(r.p.lm.k)); setTimeout(() => qxCheck(mp), 0); };   // 第 4 個：這組的答對率（星錘霸主要看，2026-12-22）
      // 照練習模式的順序一段一段做：閃卡（一輪）、快速閃卡（一輪）、測驗（連在一起的一起做）
      // 一般｜遊戲：選遊戲時，有遊戲版的項目換成遊戲（同一個項目只出一次）；gmBase 把遊戲換回原本的項目名稱（記紀錄、判斷完成用）
      //   今天這一項遊戲沒打完（gmLost）、或上次一般版的錯題重練還沒練完：這一項今天就用一般版練完，不再回到遊戲（審查建議）
      const gmOk = !r.p.sp && !!window.DUEL_ON, gmCan = new Map(), gmSub = new Map();   // GMDEF1225 每一項各自看 gmOn(m)
      for (const m of runM) if (GM_MAP[m] && !runM.includes(GM_MAP[m])) gmCan.set(GM_MAP[m], m);
      if (gmOk) for (const [gm, m] of gmCan) if (gmOn(m) && !gmLost(gr, m) && (dictG || !rtPend(gr, m))) gmSub.set(gm, m);
      const gmBase = m => gmSub.get(m) || m;
      r.gmAble = !r.p.sp && !!window.DUEL_ON && gmCan.size > 0; r.gmNow = gmSub.size > 0;   // 這一組有可以換成遊戲的項目才顯示「一般｜遊戲」
      const segs = Practice.segments(runM.map(m => (gmSub.has(GM_MAP[m]) ? GM_MAP[m] : m)));
      r.gst.miss = () => { try { const L = segL(), k = nxSeg(L), o = []; segs.forEach((sg, i) => { const m = gmBase(sg.card || sg.quiz[0]); if (!L.includes(m) && (pl ? M0.includes(m) : i === k)) o.push('①②③④⑤⑥⑦⑧'.charAt(i) + (PL_NM[m] || m)); }); return o; } catch (e) { return []; } };   // LP1_20261226 還沒做完的步驟（結果頁寫出來）
      const posPut = r.pos = (m, i, q) => {   // RSM1226 記住做到哪裡
        if (marked || r.p.sp || !m) return; const g = r.gst;
        segPosSet(gr, { m, i: i || 0, ...(q ? { q } : {}), s: [g.q, g.ok, g.sk || 0, [...g.bad], Object.fromEntries(Object.entries(g.badM).map(([k, v]) => [k, [...v]])), [...g.did], g.coins] });
      };
      let act = 'next', first = true;
      // 今天做到一半遇到換表（或段考小題中途離開）：表上的項目今天都做過了、還沒算讀完 → 直接算讀完，不用再做一次（2026-12-24）
      const preOK = pl && !(dictG && r.gst.rtw.size) && canMark() && (rv || (wasNew && (() => { const sn = plan().seen; return gr.newIds.some(id => !sn.has(id)); })()));
      if (preOK) { act = 'card'; await doMark(); if (!alive(r)) return; if (!marked) act = 'stop'; }
      const s0 = preOK || (dictG && r.gst.rtw.size && canMark()) ? segs.length : (() => {   // RSM1226 接著上次的地方
        const s1 = Math.min(r.seg0 || 0, segs.length - 1), at = r.auto; r.resQ = null; if (!at || r.p.sp || !segs.length) return s1;
        const P = segPos(gr), L = segR(), of = m => segs.findIndex(x => gmBase(x.card || x.quiz[0]) === m);
        let k = P ? of(P.m) : -1, same = k >= 0;
        if (at === 1) { if (k !== s1) return s1; }   // 地圖：第幾步、第幾張照地圖記的
        else if (k < 0 || (L.includes(P.m) && (dictG || !rtPend(gr, P.m)))) { const n = canMark() ? -1 : L.length ? nxSeg(L) : -1; if (n >= 0) { k = n; same = false; } else if (k < 0) return s1; }   // 那一步剛做完、或練習模式改過：從還沒做的那一步
        if (P && Array.isArray(P.s)) {
          const [q, ok, sk, bad, bm, did, co] = P.s, g = r.gst; g.q = +q || 0; g.ok = +ok || 0; g.sk = +sk || 0; g.coins = +co || 0;
          for (const w of bad || []) g.bad.add(w); for (const [m, a] of Object.entries(bm || {})) g.badM[m] = new Set(a); for (const m of did || []) g.did.add(m);
        }
        const c = !!segs[k].card, n = same && P ? (c ? +P.i || 0 : P.q ? +P.q.k || 0 : 0) : 0;
        if (at === 2) r.i = c ? Math.min(n, gr.ids.length - 1) : 0;
        if (same && !c && P.q) r.resQ = { m: P.m, q: P.q };
        if (at === 2 && (k || n)) toast(`接著上次的地方：${'①②③④⑤⑥⑦⑧⑨'[k] || k + 1}${n && (c || n < P.q.o.length) ? `第 ${n + 1} ${c ? '個字' : '題'}` : ''}`, 2500);
        return k;
      })(); r.seg0 = 0; r.auto = 0;
      { const a = (rtGet().g || {})[gr.ids.join(',') + '|q']; if (s0 === segs.length && Array.isArray(a)) { r.gst.q = +a[0] || 0; r.gst.ok = +a[1] || 0; r.gst.sk = +a[2] || 0; for (const w of Array.isArray(a[3]) ? a[3] : []) r.gst.bad.add(w); r.gst.rsm = 1; } else if (a) rtPut(gr.ids.join(',') + '|q', null); }   // 項目都做完了、只剩錯題重練：直接重練
      for (let si = s0; si < segs.length; si++) {
        const sg = segs[si]; let gq = gr;
        if (pl && si > s0 && segR().includes(gmBase(sg.card || sg.quiz[0]))) continue;   // LP2：真的做過才跳（閃卡沒看過照樣出）   // 照表：接下去的項目今天做過就跳過（自己點的那一項照樣練）
        steps(r, segs, si); r.si = si; r.p.i0 = 0;   // 學習地圖記位置用
        if (!sg.card && !(r.resQ && r.resQ.m === gmBase(sg.quiz[0]))) posPut(gmBase(sg.quiz[0]), 0);   // RSM1226
        if (sg.card) {
          r.noClip = sg.card === 'quick';   // 快速閃卡：不播原句
          if (!first) r.i = 0;
          first = false;
          while (r.i < gr.ids.length) {
            r.inCard = 1; while ((r.paused || r.hold) && alive(r)) await sleep(80);   // FX7_PSE_20261226
            if (!alive(r)) return;
            if (r.jump != null) { r.i = r.jump; r.jump = null; }
            if (r.i < gr.ids.length) posPut(sg.card, r.i);   // RSM1226
            const w = byId.get(gr.ids[r.i]);
            const fin = w ? await playWord(r, w) : true;
            if (!alive(r)) return;
            if (r.jump != null) continue;
            if (fin && !r.paused) r.i++;
          }
          r.inCard = 0; r.hold = 0;   // FX7_PSE_20261226
          // 金幣：整組閃卡看完才給，閃卡 +1,500、快速閃卡 +800（同一組同一種每天只算一次）（2026-12-14 使用者）
          if (typeof Game !== 'undefined' && Game.earn) r.gst.coins += Game.earn('cnr:grp:' + gr.ids.join(',') + ':' + sg.card, Math.round((sg.card === 'quick' ? 800 : 1500) * (r.gst.wasNew ? 1 : 0.5))) || 0;   // 複習的組：金幣一半（2026-12-18 使用者）
          await finish(sg);   // 最後一項是閃卡：段考小題做完才接下去
          if (!alive(r)) return;
          act = 'card';
        } else if ((gq = sg.quiz.every(m => m === 'zh') ? gr : { ...gr, ids: gr.ids.filter(id => !badW(byId.get(id))) }) && !gq.ids.length) {
          first = false; await finish(sg); if (!alive(r)) return;   // 這一組只有歧視字：這一項不用做（算做完，不會卡住）
        } else if (gmSub.has(sg.quiz[0])) {   // 遊戲版（一般｜遊戲 選遊戲）：打贏整組才算這一項；沒打完就用一般版練完
          first = false;
          const gx = { won: false, bad: new Set() }, base = gmSub.get(sg.quiz[0]), lastS = si === segs.length - 1 && !dictG;
          act = sg.quiz[0] === 'duel' ? await duelSeg(r, gq, byId, false, gx) : await snipeSeg(r, gq, byId, false, gx);
          if (!alive(r)) return;
          if (act === 'stop' || act === 'redo') break;
          r.gst.did.add(base);
          const bad = [...gx.bad].filter(w => gq.ids.some(id => (byId.get(id) || {}).w === w));
          for (const w of bad) { r.gst.bad.add(w); (r.gst.badM[base] = r.gst.badM[base] || new Set()).add(w); if (dictG) r.gst.rtAdd(w, base); }   // 錯的字：有聽寫的組最後一起用聽寫重練
          if (gx.won) {
            { const n = gq.ids.length; r.gst.q += n; r.gst.ok += Math.max(0, n - bad.length); if (r.gst.rtw && r.gst.rtw.size) r.gst.rtSave(); }   // 天機寶鼎題數：打贏算這組字數（和一般版一樣），錯的字算錯
            finish(sg, true);   // 打贏整組：這一項算完成（沒有聽寫的組，錯的字接著馬上重練一次）
            if (!dictG && bad.length) { act = await practice(r, gq, byId, [base], null, false, new Set(bad), '', { retryOnly: true, autoRetry: true }); if (!alive(r)) return; if (act === 'stop') break; }   // 沒有聽寫的組：遊戲錯的字馬上用一般版重練一次
            act = lastS ? await practice(r, gr, byId, [], null, true) : 'next';   // 最後一步：照樣出這一組的結算
          } else {
            gmLostSet(gr, base);
            steps(r, segs.map((x, i) => (i === si ? { quiz: [base] } : x)), si);   // 步驟那一格改寫一般版的名稱
            toast(`遊戲沒有打完整組：${PL_NM[base] || base}接著用一般版練完才算`, 3500);
            act = await practice(r, gq, byId, [base], all => finish(sg, all), lastS, null, '', { dict: dictG });
          }
          if (!alive(r)) return;
          if (act === 'stop' || act === 'redo') break;
        } else if (sg.quiz[0] === 'duel') {
          first = false;
          act = await duelSeg(r, gq, byId, si === segs.length - 1 && !dictG);
          if (!alive(r)) return;
          if (act === 'stop' || act === 'redo') break;
        } else if (sg.quiz[0] === 'snipe') {
          first = false;
          act = await snipeSeg(r, gq, byId, si === segs.length - 1 && !dictG);
          if (!alive(r)) return;
          if (act === 'stop' || act === 'redo') break;
        } else if (sg.quiz[0] === 'retry') {
          first = false;
          act = dictG ? 'next' : await retrySeg(r, gq, byId, si === segs.length - 1);   // 2026-12-23：錯題重練已經自動做了
          if (act !== 'stop') r.gst.did.add('retry');
          if (!alive(r)) return;
          if (act === 'stop' || act === 'redo') break;
        } else {
          first = false;
          const rp = dictG ? null : rtPend(gq, sg.quiz[0]);   // 上次錯題重練還沒練完：只練剩下的字（2026-12-23）
          act = await practice(r, gq, byId, sg.quiz, all => finish(sg, all), si === segs.length - 1 && !dictG, rp ? new Set(rp) : null, '', { retryOnly: !!rp, dict: dictG });   // gq：除了看英選中，其他題型跳過歧視字；有聽寫的組：結算等錯題重練完再出
          if (act !== 'stop') r.gst.did.add(sg.quiz[0]);   // 兩倍積分活動：這一組做過哪些項目
          if (!alive(r)) return;
          if (act === 'stop' || act === 'redo') break;
        }
      }
      if (dictG && act !== 'stop' && act !== 'redo') {   // 有聽寫的組：最後一起用聽寫重練錯題（每個字一次；又跳過的留著）
        const w = r.gst.rtw, gq0 = { ...gr, ids: gr.ids.filter(id => !badW(byId.get(id))) };
        for (const m of [...new Set(w.values())]) {
          if (act === 'stop') break;
          const ws = [...w].filter(([, x]) => x === m).map(([k]) => k);
          const a = await practice(r, gq0, byId, [m], null, false, new Set(ws), '', { retryOnly: true, autoRetry: true, onPend: left => { ws.forEach(k => { if (!left.includes(k)) w.delete(k); }); r.gst.rtSave(); } });
          if (!alive(r)) return;
          if (a === 'stop') act = 'stop'; else { ws.forEach(k => w.delete(k)); r.gst.rtSave(); }
        }
        if (act !== 'stop') {
          if (!w.size && (r.gst.wantMark || canMark())) { await doMark(); if (!alive(r)) return; }
          if (!r.gst.sum && act !== 'card') { act = await practice(r, gr, byId, [], null, true); if (!alive(r)) return; }   // 這一組的結算
        }
      }
      if (act === 'stop') { r.settle(); if (r.p.lm) lmOpen(r.p.lm.d, r.p.lm.l); else if (r.p.sp) spBackTo(); else toList('', r.p.mode === 'all' && !r.p.td ? 'new' : 'today'); return; }
      if (r.p.sp) { if (act === 'card' && !(await wait(r, 1000))) return; stopRun(); if (r.p.sp.next) spPlay(r.p.sp.next, true); else spBackTo('這一課的短片都讀完了 👏'); return; }   // 短影片試做：讀完接下一段短片
      if (act === 'redo') { r.i = 0; continue; }
      if (!r.gst.marked && !r.p.sp) {   // 還沒算讀完：接著練今天還沒做的項目（新單字、複習、地圖都一樣）（2026-12-21 使用者）
        const L1 = segL();   // LP2_20261226
        const k3 = nxSeg(L1);
        if (k3 >= 0 && (r.lmMore = (r.lmMore || 0) + 1) <= 6) { toast(`這一組還要再練 ${Math.max(1, leftN(L1))} 項才算讀完，接著練`, 3000); r.seg0 = k3; r.i = 0; continue; }
      }
      r.lmMore = 0;
      if (r.p.lm && !/^rev/.test(r.p.lm.k)) {   // 學習地圖：這一組做完 → 接下一步（還沒算讀完就回地圖）
        if (act === 'card') await sleep(1000);   // 最後是閃卡：等 1 秒（多按的「下一個」不要卡住）
        if (!alive(r)) return;
        if (TRI.on() && !r.p.sp) {   // 限時活動：兩倍積分（和單字分頁一樣）
          const x = await triChallenge(r, { ...gr, ids: gr.ids.filter(id => !badW(byId.get(id))) }, byId);
          if (!alive(r)) return;
          if (x === 'stop') { r.settle(); lmOpen(r.p.lm.d, r.p.lm.l); return; }
        }
        if (!r.gst.marked) {   // 還沒算讀完：接著練今天還沒做的項目，不退回地圖（2026-12-21 使用者「明明都答對過不去」）
          const L0 = segL();   // LP2_20261226
          const k2 = nxSeg(L0);
          if (k2 >= 0 && (r.lmMore = (r.lmMore || 0) + 1) <= 6) { toast(`這一組還要再練 ${Math.max(1, leftN(L0))} 項才算讀完，接著練`, 3000); r.seg0 = k2; r.i = 0; continue; }
        }
        r.lmMore = 0;
        const lm = r.p.lm, ok = r.gst.marked; stopRun();
        if (ok) lmGo(lm.d, lm.l); else { lmClearAt(lm.d, lm.l); toast('這一組還沒算讀完，下次從頭練這一組', 2500); lmOpen(lm.d, lm.l); }   // 位置清掉，免得每次都從最後一項開始、永遠算不完
        return;
      }
      if (TRI.on() && !r.p.sp) {   // 限時活動：兩倍積分（這一組有玩遊戲版，或做了聽寫易＋錯題重作）
        const x = await triChallenge(r, { ...gr, ids: gr.ids.filter(id => !badW(byId.get(id))) }, byId);
        if (!alive(r)) return;
        if (x === 'stop') { r.settle(); toList('', r.p.mode === 'all' && !r.p.td ? 'new' : 'today'); return; }
      }
      if (act === 'card' && !(await wait(r, 1000))) return;   // 最後是閃卡：等 1 秒再接下一組
      if (wasNew && r.p.mode !== 'all') {   // 新單字讀完：重排今天的清單，先接下一組新單字，再複習
        if (!dkFit()) { await loadDecks(); if (!alive(r)) return; }
        r.p = plan();
        const k = r.p.groups.findIndex(g => !g.done);
        if (k < 0) { toList(doneMsg(), 'today'); return; }
        if (r.p.groups[k].b.fresh || r.p.groups[k].b.stage === 1) { play(r.p, k); return; }
        r.k = k; r.i = 0; r.auto = 2; continue;
      }
      if (r.p.td) {   // NEXTGRP1226 今天的新字還不夠：接下一組；夠了就接還沒做的複習
        if (!dkFit()) { await loadDecks(); if (!alive(r)) return; }
        const p2 = plan(); if (p2.doneNew < p2.goal && r.k + 1 < r.p.groups.length) { play(r.p, r.k + 1); return; }
        const k = p2.groups.findIndex(g => !g.done); if (k < 0) { toList(doneMsg(), 'today'); return; }
        play(p2, k); return;
      }
      if (r.p.mode === 'all') {   // 背新單字：照順序接下一組
        if (r.k + 1 >= r.p.groups.length) { toList('最後一組讀完了 👏', 'new'); return; }
        r.k++; r.i = 0; r.auto = 2; continue;
      }
      // 下一組還沒讀的（從這組往後找，到底再從頭）
      const n = r.p.groups.length;
      let nx = -1;
      for (let d = 1; d <= n; d++) { if (r.p.lm && r.k + d >= n) break; const j = (r.k + d) % n; if (!r.p.groups[j].done) { nx = j; break; } }   // 地圖：照順序做一輪，不繞回去
      // 今天的都讀過了（重新複習）：照順序接下一組
      if (nx < 0 && r.again && r.k + 1 < n) nx = r.k + 1;   // 今天的都讀過一次了就停；重新複習才照順序往下
      if (nx < 0 && r.p.lm && r.p.groups.some(g => !g.done)) { const lm = r.p.lm, k = r.p.groups.filter(g => !g.done).length; stopRun(); toast(`還有 ${k} 組還沒算讀完，回地圖再按一次就從那組接著練`, 3500); lmOpen(lm.d, lm.l); return; }
      if (nx < 0 && r.p.lm) { const lm = r.p.lm; let m = '今天的複習都做完了 👏'; try { if (plan().groups.every(g => g.done)) m = doneMsg(); } catch (e) { /* */ } toast(m, 4500); lmMark(lm.d, lm.l, lm.k); stopRun(); lmGo(lm.d, lm.l); return; }   // 學習地圖：複習都做完 → 下一步
      if (nx < 0) { toList(doneMsg(), 'today'); return; }
      r.k = nx; r.i = 0; r.auto = 2;
    }
  }

  // 錯題重作（2026-12-18 使用者加回）：這一組前面答錯的字，照答錯的題型再做一次；沒有錯題就跳過（最後一步的話照樣出結算）
  /* 聽寫遊戲（2026-12-18 使用者）：打字對戰遊戲（duel/，改自 ChatGPT 做的 Astral Duel），題目是這一組的字（含片語），填缺少的字母。
     贏了：新字的組送 1 顆下品靈石；複習的組送 5,000 金幣（一半）。同一組每天只送一次。 */
  function duelSeg(r, gr, byId, last, gx) {   // gx：遊戲版（一般｜遊戲）要知道有沒有打贏、哪些字錯過
    if (!window.DUEL_ON) return Promise.resolve('next');   // 測試中
    const ws = gr.ids.map(id => byId.get(id)).filter(Boolean).map(w => [w.w, String(w.zh || '').split(/\n|；|;/)[0].replace(/^(\[?[a-z]+\.\]?\s*[\/&,]?\s*)+/i, '').trim()]);
    if (!ws.length) return Promise.resolve('next');
    window.DUEL_WORDS = ws;
    const wobj = gr.ids.map(id => byId.get(id)).filter(Boolean);
    // 2026-12-19 使用者：換到新的字最多念五遍，拼出來就停（遊戲拼完會送 again=2）；答錯再念一遍
    window.DUEL_SAY = async (t, again) => { if (gx && again === 1 && t) gx.bad.add(t);   // 遊戲裡打錯、用提示會再念一次（again＝1）：記成錯的字
      const w = wobj.find(x => x.w === t), k = (window.DUEL_SAY.k = (window.DUEL_SAY.k || 0) + 1); if (again === 2) { try { Speech.stop(); } catch (e) { /* */ } return; } for (let i = 0; i < (again ? 1 : 5); i++) { if (window.DUEL_SAY.k !== k || !document.getElementById('duelOv')) return; try { Speech.stop(); await (w ? sayW(w) : Speech.say(t, 0.85)); } catch (e) { /* */ } await sleep(400); } };   // 聽寫遊戲：念出這一題的字（網站的單字音檔）
    const ov = document.createElement('div');
    ov.id = 'duelOv';
    ov.innerHTML = `<style>html:has(#duelOv),html:has(#duelOv) body{overflow:hidden}#duelOv{position:fixed;inset:0;width:100vw;max-width:100%;z-index:9000;background:#06101a;display:flex;flex-direction:column}
      #duelOv iframe{flex:1;border:0;width:100%}
      #duelOv .dv-bar{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px 10px;background:#0d1b2a;color:#e8eef5;font-size:15px}
      #duelOv .dv-bar b{color:#ffd27a}
      #duelOv button{font:inherit;padding:6px 14px;border-radius:999px;border:1px solid #4b6584;background:#16283d;color:#fff;cursor:pointer;white-space:nowrap}
      #duelOv button.go{background:#e0a526;border-color:#e0a526;color:#111;font-weight:700}</style>
      <div class="dv-bar"><span class="dv-msg">🎮 聽寫遊戲：${esc(gName(gr))}${typeof Game !== 'undefined' && Game.earn ? `（贏了${r.gst && r.gst.wasNew ? (Game.addLs ? '送 1 顆下品靈石' : '') : '送 5,000 金幣'}）`.replace('（贏了）', '') : ''}</span><button class="dv-skip">${last ? '結束 ✕' : '跳過 ▶'}</button></div>
      <iframe src="duel/#w=${encodeURIComponent(JSON.stringify(ws))}" allow="autoplay" title="聽寫遊戲"></iframe>`;
    document.body.appendChild(ov);
    // 上面一排太寬把頁面撐寬時，遊戲照手機實際看得到的範圍擺，不會被切掉（2026-12-18）
    const fit = () => { const v = window.visualViewport; if (!v) return; Object.assign(ov.style, { left: v.offsetLeft + 'px', top: v.offsetTop + 'px', width: v.width + 'px', height: v.height + 'px', right: 'auto', bottom: 'auto' }); };
    fit(); try { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); } catch (e) { /* */ }
    try { player && player.pauseVideo(); } catch (e) { /* */ }
    return new Promise(res => {
      const key = 'duel:' + gr.ids.join(',') + ':' + ymd();
      const wasNew = !!(r.gst && r.gst.wasNew);
      const onMsg = e => {
        const d = e.data; if (!d || d.duel !== 1 || e.source !== ov.querySelector('iframe').contentWindow) return;
        if (gx && d.won) gx.won = true;
        const msg = ov.querySelector('.dv-msg'), btn = ov.querySelector('.dv-skip');
        btn.textContent = last ? '完成 ✓' : '繼續 ▶'; btn.className = 'dv-skip go';
        if (r.gst) r.gst.did.add('duel');   // 有玩過遊戲（兩倍積分活動）
        if (!d.won) { msg.innerHTML = '這次輸了，可以按遊戲裡的「再打一次」'; return; }
        let got = '';
        let given = {}; try { given = JSON.parse(localStorage.getItem('cnr-duel') || '{}'); } catch (e2) { /* */ }
        if (given.d !== ymd()) given = { d: ymd(), k: {} };
        if (typeof Game !== 'undefined' && !given.k[key]) {
          if (wasNew && Game.addLs) { Game.addLs(1); got = '獲得 1 顆下品靈石 🎉'; }
          else if (!wasNew && Game.earn) { const n = Game.earn(key, 5000) || 0; if (r.gst) r.gst.coins += n; if (n) got = `獲得 ${n.toLocaleString()} 金幣 🎉`; }
          if (got) { given.k[key] = 1; localStorage.setItem('cnr-duel', JSON.stringify(given)); }
        }
        if (r.gst) r.gst.did.add('duel');   // 有玩過遊戲（兩倍積分活動）
        msg.innerHTML = `<b>勝利！</b>${got ? ' ' + got : given.k[key] ? '（這一組今天的獎勵已經拿過了）' : ''}`;
      };
      window.addEventListener('message', onMsg);
      const close = () => { window.removeEventListener('message', onMsg); ov.remove(); delete window.DUEL_WORDS; };
      ov.querySelector('.dv-skip').onclick = async () => {
        close();
        if (last === 'result') return res('closed');   // 結算畫面按的：關掉就回到結算畫面
        res(last ? await practice(r, gr, byId, [], null, true) : 'next');   // 最後一步：照樣出這一組的結算
      };
      const chk = setInterval(() => { if (!ov.isConnected) clearInterval(chk); else if (!alive(r)) { clearInterval(chk); close(); res('stop'); } }, 500);
    });
  }

  /* 單字狙擊手（2026-12-19 使用者，Willy 原創，sniper.js 第一次用到才載入）：上面出中文，射中對的英文；用這一組的字
     贏了：新字的組 5,000 金幣、複習的組 3,000 金幣，同一組每天只送一次；一般版沒有金幣，只能玩 */
  function loadSniper() {
    if (window.Sniper) return Promise.resolve(true);
    return new Promise(res => { const t = document.createElement('script'); t.src = 'sniper.js?v=20261221b'; t.onload = () => res(!!window.Sniper); t.onerror = () => res(false); document.head.appendChild(t); });
  }
  /* PILL1225 中翻英遊戲＝丹爐合成（2026-12-23 使用者）：這一組的字當練習玩一次（不扣心、錯的重出、玩完直接回來）
     打贏＝這一組的字都配完；錯的字（含放不進丹丸的長字）照現有規則重練。金幣和一般中翻英一樣：第一次就對 500、複習的組一半，同一個字不會拿兩次。
     丹爐載不到就用原本的單字狙擊手。 */
  let arcP = null;
  function loadArcade() {
    if (window.Arcade) return Promise.resolve(true);
    if (!arcP) arcP = new Promise(res => { const t = document.createElement('script'); t.src = 'arcade.js?v=' + Date.now().toString(36).slice(0, -3); t.onload = () => res(!!window.Arcade); t.onerror = () => { arcP = null; res(false); }; document.head.appendChild(t); });
    return arcP;
  }
  async function snipeSeg(r, gr, byId, last, gx) {
    const wobj = gr.ids.map(id => byId.get(id)).filter(Boolean);
    if (!wobj.length) return 'next';
    if (!(await loadArcade()) || !window.Arcade.run) return sniperSeg(r, gr, byId, last, gx);
    if (!alive(r)) return 'stop';
    const fin = async () => (last ? practice(r, gr, byId, [], null, true) : 'next');
    const hasG = typeof Game !== 'undefined' && Game.earn, byK = new Map(wobj.map(w => [String(w.id), w]));
    try { player && player.pauseVideo(); } catch (e) { /* */ }
    try { Speech.stop(); } catch (e) { /* */ }
    let ok1 = 0;
    const res = await new Promise(done0 => {
      let chk = 0; const done = x => { clearInterval(chk); done0(x); };
      chk = setInterval(() => { if (!alive(r)) { try { window.Arcade.stop && window.Arcade.stop(); } catch (e) { /* */ } done({ quit: true, gone: true }); } }, 500);   // 練習被關掉（回列表、上一頁）：丹爐也一起關
      const started = window.Arcade.run('pill', {
        words: wobj.map(w => ({ id: w.id, w: w.w, zh: w.zh })), once: true,
        say: en => { const w = wobj.find(x => x.w === en); try { Speech.stop(); return w ? sayW(w) : Speech.say(en, 0.85); } catch (e) { return null; } },
        hush: () => { try { Speech.stop(); } catch (e) { /* */ } },
        onAnswer: (key, ok) => {
          const w = byK.get(String(key)); if (!w) return;
          if (!ok) { if (gx) gx.bad.add(w.w); return; }
          ok1++;
          if (hasG) { const n = Game.earn('cnr:' + w.w + ':listen', Math.round(500 * (r.gst && !r.gst.wasNew ? 0.5 : 1))) || 0; if (r.gst) r.gst.coins += n; }   // 跟一般中翻英同一個金幣紀錄：不會拿兩次
        },
        onDone: x => done(x || {}), onQuit: x => done(Object.assign({ quit: true }, x || {})),
      });
      if (started === false) done({ quit: true, nogo: true });
    });
    if (res.gone || !alive(r)) return 'stop';
    if (res.nogo) return sniperSeg(r, gr, byId, last, gx);   // 能玩的字不到 3 個：用原本的遊戲
    for (const it of res.items || []) if (!it.ok) { const w = byK.get(String(it.key)); if (w && gx) gx.bad.add(w.w); }
    for (const k of res.left || []) { const w = byK.get(String(k)); if (w && gx) gx.bad.add(w.w); }   // 放不進丹丸的字：當錯的字，用一般版補練
    if (gx && res.win && !res.quit) gx.won = true;
    if (r.gst) r.gst.did.add('snipe');
    if (res.win && !res.quit) toast(`🔥 丹爐煉成！第一次就對 ${ok1} / ${wobj.length} 個`, 2500);
    return fin();
  }
  async function sniperSeg(r, gr, byId, last, gx) {   // 原本的單字狙擊手（丹爐載不到時用）
    const fin = async () => (last ? practice(r, gr, byId, [], null, true) : 'next');   // 最後一步：照樣出這一組的結算
    const wobj = gr.ids.map(id => byId.get(id)).filter(Boolean);
    if (!wobj.length || !(await loadSniper())) { if (!wobj.length) return 'next'; toast('中翻英遊戲載入失敗，先跳過'); return fin(); }
    if (!alive(r)) return 'stop';
    const z1 = w => String(w.zh || '').split(/\n|；|;/)[0].replace(/^(\[?[a-z]+\.\]?\s*[\/&,]?\s*)+/i, '').trim();
    const hasG = typeof Game !== 'undefined' && Game.earn;
    
    const key = 'snp:' + gr.ids.join(',') + ':' + ymd();
    try { player && player.pauseVideo(); } catch (e) { /* */ }
    try { Speech.stop(); } catch (e) { /* */ }
    const game = Sniper.open({
      title: gName(gr), closeLabel: last ? '完成 ✓' : '繼續 ▶',
      words: wobj.map(w => ({ en: w.w, zh: z1(w) })),
      pool: optPool().slice(0, 200).map(w => ({ en: w.w, zh: z1(w) })),
      say: en => { const w = wobj.find(x => x.w === en); try { Speech.stop(); return w ? sayW(w) : Speech.say(en, 0.85); } catch (e) { return null; } },
      reward: hasG ? '打贏才拿：射中 500，連擊、提早射完再加分，射錯扣 700（每組每天一次）' : '',
      onEnd: res => {
        if (gx) { if (res.won) gx.won = true; (res.wrong || []).forEach(w => gx.bad.add(w)); }
        if (r.gst) r.gst.did.add('snipe');
        if (!res.won || !hasG) return '';
        let given = {}; try { given = JSON.parse(localStorage.getItem('cnr-snp') || '{}'); } catch (e) { /* */ }
        if (given.d !== ymd()) given = { d: ymd(), k: {} };
        if (given.k[key]) return '（這一組今天的獎勵已經拿過了）';
        const n = Game.earn(key, Math.max(0, (res.score || 0) - 200 * (res.hits || 0))) || 0;   // PILL1225 射中底分 700 → 500，連擊等加分照舊
        if (r.gst) r.gst.coins += n;
        given.k[key] = 1; localStorage.setItem('cnr-snp', JSON.stringify(given));
        return n ? `<b style="color:#ffd98a">獲得 ${n.toLocaleString()} 金幣 🎉</b>` : '';
      },
    });
    // 練習被關掉（回列表、上一頁）：遊戲畫面也一起關，不會卡住
    const gone = new Promise(res => { const chk = setInterval(() => { const ov = document.getElementById('snpOv'); if (!ov) clearInterval(chk); else if (!alive(r)) { clearInterval(chk); ov.remove(); res('stop'); } }, 500); });
    const x = await Promise.race([game.then(() => 'done'), gone]);
    if (x === 'stop' || !alive(r)) return 'stop';
    return fin();
  }

  async function retrySeg(r, gr, byId, last, title) {
    const parts = Object.entries((r.gst || {}).badM || {}).filter(([, s]) => s.size);
    if (!parts.length) {
      toast('這一組沒有錯題 👍');
      return last ? practice(r, gr, byId, [], null, true) : 'next';
    }
    let act = 'next';
    for (let i = 0; i < parts.length; i++) {
      const [m, s] = parts[i];
      r.gst.badM[m] = new Set();   // 重做時又錯的才留著（下一次錯題重作只做還不會的）
      act = await practice(r, gr, byId, [m], null, last && i === parts.length - 1, new Set(s), title || '錯題重作');
      if (!alive(r) || act === 'stop' || act === 'redo') return act;
    }
    return act;
  }

  /* 限時活動：兩倍積分（2026-12-18 使用者；原本是練完跳出來問的三倍積分挑戰，改成：這一組有玩聽寫遊戲，或練了聽寫易＋錯題重作，就自動兩倍）。冒險版、單字術（有金幣的地方）。
     練完一組（新字或複習）跳出「要不要挑戰」；接受就再練這組的 ①聽寫易 ②錯題重作，做完這組金幣變 3 倍（複習的組平常只賺一半，一樣 3 倍）。
     同一組每天挑戰一次。活動期間改 TRI.from／TRI.to。 */
  const TRI = {
    from: Date.parse('2026-12-19T12:00:00+08:00'), to: Date.parse('2026-12-22T12:00:00+08:00'),   // 2026-12-18 使用者：改成明天中午開始，三天
    ready: true,   // 2026-12-19 使用者說可以上線（改成三倍）
    on() { const t = Date.now(); return this.ready && typeof Game !== 'undefined' && !!Game.earn && t >= this.from && t < this.to; },
    key: gr => 'tri:' + gr.ids.join(','),
    done(gr) { try { const x = JSON.parse(localStorage.getItem('cnr-tri') || '{}'); return x.d === ymd() && !!(x.k || {})[this.key(gr)]; } catch (e) { return false; } },
    mark(gr) { let x = {}; try { x = JSON.parse(localStorage.getItem('cnr-tri') || '{}'); } catch (e) { /* */ } if (x.d !== ymd()) x = { d: ymd(), k: {} }; x.k[this.key(gr)] = 1; localStorage.setItem('cnr-tri', JSON.stringify(x)); },
    end() { return '12/22 中午 12:00'; },
  };
  // 今日複習活動（2026-12-21 使用者「每日任務那邊框起來 highlight 提醒，類似上次對小說那樣」「說完成有特殊機遇」）：
  // 今天有到期的複習組：今日任務分頁發亮＋小牌子「完成今日複習，有特殊機遇」；完成後不閃，牌子改「今日清心印 ✓」。沒有到期複習就不顯示
  let qxTabQ = null;
  function qxTabOn() { try { qxTabQ = qxInfo(); } catch (e) { qxTabQ = null; } return !!(qxTabQ && qxTabQ.M); }
  function qxTab(cur, t) {
    nqeTab(false);   // 借用閱讀活動的樣式
    const q = qxTabQ, ok = q.got || q.D >= q.M;
    if (!document.getElementById('qxTabCss')) { const st = document.createElement('style'); st.id = 'qxTabCss';
      st.textContent = /* NOBLINK1226 今日任務不閃 */ '.qx-b,.qx-b .nqe-tag{animation:none !important}.qx-b.ok{animation:none;border-color:#2f9e6a !important}.qx-b.ok .nqe-tag{background:linear-gradient(160deg,#51cf66,#2f9e6a)}.qx-b.ok .nqe-tag:after{border-top-color:#2f9e6a}'; document.head.appendChild(st); }
    return `<button class="btn nqe-b qx-b ${ok ? 'ok' : ''} ${cur ? 'primary' : ''}" data-tab="today"><span class="nqe-tag">${ok ? '<b>🌸 今日清心印 ✓</b>' : `<b>✨ 完成今日複習</b><br>有特殊機遇（${q.D}/${q.M}）`}</span>${t}</button>`;
  }
  // 閱讀活動：小說分頁的按鈕發亮，上面浮一個小牌子（2026-12-19 使用者）
  function nqeTab(cur) {
    if (!document.getElementById('nqeCss')) {
      const st = document.createElement('style'); st.id = 'nqeCss';
      st.textContent = `.cnr-tabs { overflow:visible !important; } .cnr-tabs:has(.nqe-b) { margin-top:18px !important; }
  .nqe-b { position:relative; overflow:visible !important; animation:nqeGlow 1.3s ease-in-out infinite; border-color:#f76707 !important; }
  .nqe-b:not(.primary) { color:#d9480f !important; }
  .nqe-tag { position:absolute; right:-6px; bottom:calc(100% + 3px); white-space:nowrap; background:linear-gradient(160deg,#ff922b,#f76707); color:#fff; border-radius:10px; padding:3px 8px; font:800 11.5px/1.25 sans-serif; text-align:center; box-shadow:0 3px 10px rgba(0,0,0,.18); pointer-events:none; animation:nqeBob 1.6s ease-in-out infinite; z-index:5; }
  .nqe-tag:after { content:''; position:absolute; right:22px; top:100%; border:5px solid transparent; border-top-color:#f76707; }
  .nqe-tag b { font-size:12.5px; }
  @keyframes nqeGlow { 0%,100% { box-shadow:0 0 0 0 rgba(247,103,7,.65); } 50% { box-shadow:0 0 0 8px rgba(247,103,7,0); } }
  @keyframes nqeBob { 50% { transform:translateY(-3px); } }`;
      document.head.appendChild(st);
    }
    return `<button class="btn nqe-b ${cur ? 'primary' : ''}" data-tab="novel"><span class="nqe-tag"><b>🔥 閱讀高倍積分</b><br>進入探險尋找✨碎片</span>閱讀</button>`;
  }
  function triCss() {
    if (document.getElementById('triCss')) return;
    const st = document.createElement('style'); st.id = 'triCss';
    st.textContent = `.tri-box { max-width:360px; text-align:center; background:linear-gradient(160deg,#fff7e6,#ffe8cc); border:3px solid #ff922b; border-radius:18px; padding:18px 16px 14px; box-shadow:0 10px 30px rgba(0,0,0,.25); }
  .tri-box h3 { margin:0 0 6px; font-size:22px; color:#d9480f; }
  .tri-box .tri-x { font-size:44px; font-weight:900; color:#e8590c; line-height:1.1; text-shadow:0 2px 0 #fff; }
  .tri-box p { margin:8px 0; font-size:15px; color:#5c3b00; line-height:1.45; }
  .tri-box .tri-st { display:flex; gap:6px; justify-content:center; margin:8px 0; flex-wrap:wrap; }
  .tri-box .tri-st span { background:#fff; border:1.5px solid #ffa94d; border-radius:999px; padding:4px 10px; font-weight:700; color:#d9480f; }
  .tri-box .tri-b { display:flex; gap:8px; justify-content:center; margin-top:12px; }
  .tri-box .tri-b button { font-size:17px; padding:10px 16px; border-radius:12px; }
  .tri-box .tri-go { background:#f76707; border-color:#f76707; color:#fff; font-weight:800; }
  #triFloat { position:fixed; z-index:50; background:linear-gradient(160deg,#ff922b,#f76707); color:#fff; border-radius:12px; padding:5px 7px; font:800 12px/1.15 sans-serif; text-align:center; box-shadow:0 3px 10px rgba(0,0,0,.18); cursor:pointer; user-select:none; animation:triPulse 1.6s ease-in-out infinite; }
  #triFloat b { display:block; font-size:16px; }
  @keyframes triGlow { 0%,100% { box-shadow:0 0 0 0 rgba(247,103,7,.6); background:#fff4e6; } 50% { box-shadow:0 0 0 7px rgba(247,103,7,0); background:#ffd8a8; } }
  .tri-glow .pm-edit { animation:triGlow 1.3s ease-in-out infinite !important; border-color:#f76707 !important; color:#d9480f !important; }
  .tri-tip { flex:1 1 100%; order:9; margin-top:6px; font-size:13.5px; line-height:1.4; color:#d9480f; background:#fff4e6; border:1px dashed #ffa94d; border-radius:10px; padding:5px 9px; cursor:pointer; }
  .tri-tip u { white-space:nowrap; margin-left:4px; }
  .cnr-goalrow.tri-glow, .cnr-moderow.tri-glow { flex-wrap:wrap !important; }
  @keyframes triPulse { 50% { transform:scale(1.06); } }`;
    document.head.appendChild(st);
  }
  function triAsk(gr, wasNew) {
    triCss();
    return new Promise(res => {
      const box = document.createElement('div'); box.className = 'cnr-dlg';
      box.innerHTML = `<div class="tri-box"><h3>🔥 限時活動・三倍積分</h3><div class="tri-x">×3</div>
        <p>「${esc(gName(gr))}」練完了！要不要挑戰進階版？<br>再練這一組的：</p>
        <div class="tri-st"><span>① 聽寫易</span><span>② 錯題重作</span></div>
        <p>做完這一組的金幣變 <b>3 倍</b>。活動只到 ${TRI.end()}。</p>
        <div class="tri-b"><button class="btn tri-go" data-a="1">接受挑戰 💪</button><button class="btn" data-a="0">下次再說</button></div></div>`;
      document.body.appendChild(box);
      box.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; box.remove(); res(b.dataset.a === '1'); };
    });
  }
  function triInfo() {
    triCss();
    const box = document.createElement('div'); box.className = 'cnr-dlg';
    box.innerHTML = `<div class="tri-box"><h3>🔥 限時活動・三倍積分</h3><div class="tri-x">×3</div>
      <p>活動到 ${TRI.end()}。一組練完，只要符合下面${window.DUEL_ON ? '其中一項' : '這一項'}，這一組的金幣就變 <b>3 倍</b>：</p>
      ${window.DUEL_ON ? '<div class="tri-st"><span>🎮 有玩「聽寫遊戲」</span></div><p style="margin:2px 0">或</p>' : ''}
      <div class="tri-st"><span>聽寫易</span><span>＋</span><span>錯題重作</span></div>
      <p style="font-size:14px">到「✎ 設定練習模式」把這幾項加進去就可以（新字、複習都算）。</p>
      <div class="tri-b"><button class="btn tri-go">知道了</button></div></div>`;
    document.body.appendChild(box);
    box.onclick = e => { if (e.target.closest('button') || e.target === box) box.remove(); };
  }
  async function triChallenge(r, gr, byId) {
    const g = r.gst || {}, did = g.did || new Set();
    const ok = did.has('duel') || (did.has('spelleasy') && did.has('retry'));
    if (!ok || TRI.done(gr)) return 'next';
    TRI.mark(gr);
    const all = g.coins || 0, bonus = Math.round(all * 2);   // 三倍：原本賺的再加 2 倍（2026-12-19 使用者「三倍好了」；12-18 曾改兩倍）
    const got = bonus > 0 ? (Game.earn('tri:' + gr.ids.join(',') + ':' + ymd(), bonus) || 0) : 0;
    if (!got) return 'next';
    triCss();
    await new Promise(res => {
      const box = document.createElement('div'); box.className = 'cnr-dlg';
      box.innerHTML = `<div class="tri-box"><h3>🎉 三倍積分！</h3><div class="tri-x">×3</div>
        <p>這一組賺了 ${all.toLocaleString()} 金幣<br>活動加碼 <b>+${got.toLocaleString()}</b> 金幣 💰</p>
        <div class="tri-b"><button class="btn tri-go">繼續 ▶</button></div></div>`;
      document.body.appendChild(box);
      const t = setTimeout(() => { box.remove(); res(); }, 5000);
      box.onclick = e => { if (e.target.closest('button') || e.target === box) { clearTimeout(t); box.remove(); res(); } };
    });
    return 'next';
  }

  // 選項用：詞性（名詞／n. → n）和字在字庫裡的位置（字庫的字照課次排）
  const PS_ZH = { 名詞: 'n', 動詞: 'v', 形容詞: 'a', 副詞: 'ad', 介系詞: 'p', 介詞: 'p', 代名詞: 'pr', 連接詞: 'c', 片語: 'ph', 感嘆詞: 'i', 助動詞: 'v' };
  const PS_EN = { n: 'n', v: 'v', vt: 'v', vi: 'v', a: 'a', adj: 'a', ad: 'ad', adv: 'ad', prep: 'p', pron: 'pr', conj: 'c', int: 'i', interj: 'i', aux: 'v', phr: 'ph' };
  function psOf(w) {
    if (/\s/.test(String(w.w || '').trim())) return 'ph';
    const p = String(w.pos || '').trim(); if (PS_ZH[p]) return PS_ZH[p];
    const m = /^\s*\[?([a-z]+)\.?\]?/i.exec(p || String(w.zh || '')); return m ? PS_EN[m[1].toLowerCase()] || '' : '';
  }
  let lvMemo = null;
  function lvOf() {   // 字 → [字庫, 位置]
    const D = DECKS(), k = Object.entries(D).map(([d, v]) => d + ':' + ((v || {}).words || []).length).join(',');
    if (lvMemo && lvMemo.k === k) return lvMemo;
    const m = new Map(), by = {};
    for (const [d, v] of Object.entries(D)) { const a = (v || {}).words || []; by[d] = a; a.forEach((x, i) => { const key = d + '|' + String(x.w || '').toLowerCase(); if (!m.has(key)) m.set(key, i); }); }
    return (lvMemo = { k, m, by });
  }
  function optPool2(words) {   // 原本的選項池＋這組字附近（同字庫、同課和前幾課）的字
    const L = lvOf(), byW = new Map(allP().map(w => [(w.deck || '') + '|' + String(w.w).toLowerCase(), w]));
    const lv = w => { const i = L.m.get((w.deck || '') + '|' + String(w.w).toLowerCase()); return i == null ? null : [w.deck, i]; };
    const out = optPool().slice(), seen = new Set(out.map(w => w.w));
    const rng = {};
    for (const w of words) { const v = lv(w); if (!v) continue; const r = rng[v[0]] = rng[v[0]] || [v[1], v[1]]; r[0] = Math.min(r[0], v[1]); r[1] = Math.max(r[1], v[1]); }
    for (const [d, [a, b]] of Object.entries(rng)) for (const x of (L.by[d] || []).slice(Math.max(0, a - 150), b + 31)) { const w = byW.get(d + '|' + String(x.w || '').toLowerCase()); if (w && w.zh && !seen.has(w.w) && !badW(w)) { seen.add(w.w); out.push(w); } }
    return { list: out, lv };
  }
  // 練習模式：在字卡的位置出題，練完回傳 'next'／'redo'／'stop'（only：只練這些字；ttl：標題）
  // 錯題重練做到一半離開：剩下的錯題記在這台（cnr-rtpend，當天有效），下次接著練（2026-12-23）
  // 聽寫連對 ×2（2026-12-23）：SP_PAY＝一次就拼對的每字金幣、SP_TRY＝自己拼完但有錯、SP_X2_AT＝連對第幾個起 ×2（要改只改這裡）；複習的組照舊一半
  // spCombo＝現在連對幾個（這次打開網頁內一直算，拼錯才歸零）
  const SP_PAY = 1500, SP_TRY = 1500, SP_X2_AT = 2, SP_X5_AT = 5;   // 使用者「連5要*5一次性 第六題回*2」   // 使用者「有錯沒錯都給1500」
  let spCombo = 0, spComboG = '';   // spComboG：連對是哪一組的（每一組重新算，2026-12-23）
  function spComboShow(k, got, mul) {
    const host = document.getElementById('cnrPrac'); if (!host) return;
    if (!document.getElementById('spComboCss')) {
      const st = document.createElement('style'); st.id = 'spComboCss';
      st.textContent = `.sp-combo{position:absolute;left:0;right:0;top:38%;z-index:30;text-align:center;pointer-events:none;font-size:40px;font-weight:900;color:#ffd43b;text-shadow:0 0 12px rgba(255,170,0,.9),0 2px 0 #b35c00;animation:spCmbPop .7s cubic-bezier(.2,1.6,.4,1) both,spCmbOut .4s ease-in 1.5s forwards}
.sp-combo small{display:block;font-size:18px;color:#fff3bf;text-shadow:0 1px 3px rgba(0,0,0,.6)}
.sp-combo .x2{display:inline-block;margin-left:6px;color:#fff3bf;font-size:.9em}
.sp-combo.x5{font-size:58px;color:#ff922b;text-shadow:0 0 18px rgba(255,120,0,1),0 0 36px rgba(255,212,59,.9),0 3px 0 #a33b00;animation:spCmbPop .8s cubic-bezier(.2,1.8,.4,1) both,spCmbShake .5s .8s 2,spCmbOut .5s ease-in 2.4s forwards}
@keyframes spCmbShake{25%{transform:rotate(-4deg) scale(1.08)}75%{transform:rotate(4deg) scale(1.08)}}
@keyframes spCmbPop{0%{transform:scale(.3);opacity:0}100%{transform:scale(1);opacity:1}}
@keyframes spCmbOut{to{opacity:0;transform:translateY(-20px)}}
@media (max-width:480px){.sp-combo{font-size:28px}.sp-combo.x5{font-size:40px}}`;
      document.head.appendChild(st);
    }
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.querySelectorAll('.sp-combo').forEach(e => e.remove());
    const x5 = mul === 5, el = document.createElement('div'); el.className = 'sp-combo' + (x5 ? ' x5' : '');
    el.innerHTML = `${x5 ? '🎉 ' : ''}Perfect!${got ? ` <span class="x2">${x5 ? '💰💰💰💰💰x5' : '💰💰x2'}</span>` : x5 ? ' x5' : ''}<small>拼字連對 ${k} 個${got ? `　+${got.toLocaleString()} 金幣` : ''}</small>`;
    host.appendChild(el); setTimeout(() => el.remove(), x5 ? 3000 : 2000);
    spkCoinSnd(true); if (x5) { setTimeout(() => spkCoinSnd(true), 650); setTimeout(() => spkCoinSnd(true), 1300); }   // 連對 5 個：更長更熱鬧的金幣聲
  }
  // ── 段考小題（2026-12-23）：每組讀完前出 3 題段考題（exam/mini.js，用法見 exam-bank 的接法說明）──
  let exLoadP = null;
  function exLoad() {   // 載入 mini.js（單字術用自己的；另外兩個版本用單字術網址的）；沒網路 6 秒放棄
    if (window.ExamMini) return Promise.resolve(true);
    if (!exLoadP) exLoadP = new Promise(ok => {
      const sc = document.createElement('script'); sc.charset = 'utf-8'; sc.src = (OWN ? 'exam/' : EXAM_HOST + '/exam/') + 'mini.js';
      const t = setTimeout(() => ok(!!window.ExamMini), 6000);
      sc.onload = () => { clearTimeout(t); ok(!!window.ExamMini); }; sc.onerror = () => { clearTimeout(t); sc.remove(); exLoadP = null; ok(false); };
      document.head.appendChild(sc);
    });
    return exLoadP;
  }
  function exMoves(deck, les, gr) {   // 這一組配到的文法招（跟文法時鐘 gvParts 同一套切法：一課的式平均分給前 3 組）
    try {
      const gi = gvIds(deck, les); if (!gi.length) return [];
      if (gr.b.les !== les) return gi;   // 複習組（照日期分的）：整課的招
      const U = []; for (const id of gi) { const m = (Gram.MOVES || []).find(x => x.id === id), F = ((m || {}).forms || []).length; for (let i = 0; i < F; i++) U.push(id + ':' + i); }
      const lg = jhGroups(deck, plan()).filter(g => g.b.les === les), n = lg.length, D = Math.max(1, Math.min(n, 3)), cut = (N, k) => (k >= D ? N : Math.min(N, Math.round(N * k / 3)));
      const gi0 = lg.findIndex(g => g.ids.join(',') === gr.ids.join(',')); if (gi0 < 0) return gi;
      for (let dI = 0; dI < D; dI++) if (gi0 >= cut(n, dI) && gi0 < cut(n, dI + 1)) return [...new Set(U.slice(cut(U.length, dI), cut(U.length, dI + 1)))];
      return [];
    } catch (e) { return []; }
  }
  /* EXTEN20261225 */
  // 段考練習（2026-12-23 使用者「每次練一組之後…至少要有10題」「開一個練習模式」「放最後」）：第 1、4、15 天的國中課本組，練習都做完後考 10 題（每個字一題＋當天的文法），
  //   第 1 天單字選擇、第 4 天加看中文寫英文、第 15 天再加文意字彙。設定練習模式下面可以關掉（cnr-xt0＝1，只記在這台）
  const xtOff = () => { try { return localStorage.getItem('cnr-xt0') === '1'; } catch (e) { return false; } };
  const xtDay = () => { try { const o = JSON.parse(localStorage.getItem('cnr-xtd') || '{}'); return o.d === ymd() ? o : { d: ymd(), g: {} }; } catch (e) { return { d: ymd(), g: {} }; } };   // 今天考過的組（同一天重練同一組不再考）
  function exOpt(r, gr, wasNew, byId) {   // 這一組要不要出段考練習：要的話回傳 ExamMini.ten 的參數
    if (!gr || !gr.b || r.p.lm || r.p.sp || xtOff()) return null;   // 學習地圖的單字站不接（地圖自己有本課測驗）
    const b = gr.b, st = wasNew || b.fresh ? 1 : b.all ? 0 : +b.stage || 0, day = { 1: 1, 3: 4, 5: 15 }[st];   // 第幾次 → 第幾天
    if (!day || b.spName || xtDay().g[gr.ids.join(',')]) return null;   // 第 2、7 天、重練舊的組、影片組、今天考過了：不出
    const ids = gr.ids || []; if (!ids.length) return null;
    let cap = !!(b.cap || b.capx || +b.part >= 4 || /-[4-9]$/.test(b.les || ''));   // 補充字組
    let deck = '', les = '';
    if (b.deck) { if (!/^jh[hkn]$/.test(b.deck)) return null; deck = b.deck; les = (b.les || '').replace(/-[4-9]$/, ''); }   // 補充字組（課名結尾 -4…）：用同一課的題目
    else {   // 今天的複習組（照日期分的）：組裡多數字在國中翰林／康軒的哪一課
      const D = DECKS(), dk0 = localStorage.getItem('cnnDeck'), order = [dk0, 'jhh', 'jhk', 'jhn'].filter((x, i, a) => /^jh[hkn]$/.test(x) && a.indexOf(x) === i);
      for (const dk of order) {
        const m = new Map(((D[dk] || {}).words || []).map(x => [x.id, x.les])), c = {}, hit = () => { const t = Object.entries(c).sort((x, y) => y[1] - x[1])[0]; return t && t[1] * 2 > gr.ids.length ? t[0] : ''; };
        for (const id of ids) { const l = m.get(id); if (l) c[l] = (c[l] || 0) + 1; }
        const l0 = hit(), n0 = c[l0] || 0;
        try { for (const k in c) delete c[k]; const S = new Set(ids); for (const g of jhGroups(dk, plan())) if (g.b.cap) for (const id of g.ids) if (S.has(id)) { const l = g.b.les.replace(/-[4-9]$/, ''); c[l] = (c[l] || 0) + 1; } } catch (e) { /* */ }   // 補充字（-4～-6）的複習組
        les = hit(); if (les && c[les] >= n0) { deck = dk; cap = true; break; }
        les = l0; if (les) { deck = dk; break; }
      }
    }
    if (!deck || !/^[七八九][上下] 第 \d+ 課$/.test(les)) return null;
    const GM = typeof Game !== 'undefined' ? Game : null, coins = !!(GM && GM.earn && (!GM.on || GM.on()));
    let u = 0; for (const c of String((window.Sync && Sync.id) || '')) u = (u * 31 + c.charCodeAt(0)) >>> 0;   // 跟段考分頁同一套（同一台換人分開）
    const ws = ids.map(id => byId.get(id)).filter(w => w && w.w);
    return { deck, les, words: ws.map(w => w.w), cap: !!cap, moves: cap ? [] : exMoves(deck, les, gr), day, u,
      avoid: day === 15 ? ws.map(w => { try { return (czPick(w) || {}).en || ''; } catch (e) { return ''; } }).filter(Boolean) : [],   // 今天句子填空的句子不重複考
      io: { load, save, earn: (k, c) => (coins ? GM.earn(k, c) || 0 : 0), coins } };
  }
  // 讀完一組前：有段考小題就先做；回傳 true＝照原本算讀完，false＝先不算（中途離開小題）
  async function exGate(r, gr, wasNew, byId) {
    const g = r.gst; if (!g || g.exDone) return true;
    if (g.exBusy || g.exQuit) return false;   // 這一輪已經中途離開小題：不再跳出來（下次讀這一組再做）
    if (!window.Gram && gr && gr.b && !r.p.lm && !xtOff()) { try { await Promise.race([lmGramLoad(), sleep(6000)]); } catch (e) { /* */ } }   // 要知道今天教哪幾式
    let o = null; try { o = exOpt(r, gr, wasNew, byId); } catch (e) { o = null; }
    if (!o) { g.exDone = true; return true; }
    g.exBusy = true; let x = null;
    try {
      if (await exLoad()) {
        const p = await Promise.race([ExamMini._pick(o), sleep(8000).then(() => null)]).catch(() => null);   // 先載題目；沒網路：不要卡住
        if (p && p.ids.length > 2 && alive(r)) x = await ExamMini.ten(o);
      }
    } catch (e) { x = null; }
    g.exBusy = false;
    if (!alive(r)) return false;
    if (x && x.quit && !x.err) { g.exQuit = true; toast('段考練習還沒做完：這一組先不算讀完，下次進來接著考', 3500); return false; }
    if (x && x.n && !x.err) { try { const d = xtDay(); d.g[gr.ids.join(',')] = 1; localStorage.setItem('cnr-xtd', JSON.stringify(d)); } catch (e) { /* */ } }
    g.exDone = true; g.ex = x;
    return true;
  }
  function rtGet() { try { const o = JSON.parse(localStorage.getItem('cnr-rtpend') || '{}'); return o.d === ymd() ? o : { d: ymd(), g: {} }; } catch (e) { return { d: ymd(), g: {} }; } }
  function rtPut(k, v) { try { const o = rtGet(); o.g = o.g || {}; if (v) o.g[k] = v; else delete o.g[k]; localStorage.setItem('cnr-rtpend', JSON.stringify(o)); } catch (e) { /* */ } }
  function rtPend(gr, m) { const a = (rtGet().g || {})[gr.ids.join(',') + '|' + m]; return Array.isArray(a) && a.length ? a : null; }   // 沒有聽寫的組：這一步還沒重練完的字
  function rtPendSet(gr, m, a) { rtPut(gr.ids.join(',') + '|' + m, a && a.length ? a : null); }
  function rtPendG(gr) { const o = (rtGet().g || {})[gr.ids.join(',') + '|*']; return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }   // 有聽寫的組：字 → 重練用的聽寫
  function rtPendGSet(gr, map) { rtPut(gr.ids.join(',') + '|*', map && map.size ? Object.fromEntries(map) : null); }
  // 句子填空的段考句（2026-12-23 使用者「句子填空不是要用段考題?」）：放在單字術 /exam/cloze.js，三個版本共用；載不到就用字庫例句
  //   CLOZEX[字] = [[英文, 起, 迄, 中文, 第幾冊（1＝七上…6＝九下、7＝高中、0＝看課）, [可用的課]或 0, [意思不合的字義]], …]
  let czP = null;
  function czLoad() {
    if (window.CLOZEX) return Promise.resolve();
    if (!czP) czP = new Promise(res => { const sc = document.createElement('script'); sc.charset = 'utf-8'; sc.src = 'https://wordshu.pages.dev/exam/cloze.js?d=' + ymd(); sc.onload = () => res(); sc.onerror = () => { czP = null; sc.remove(); res(); }; document.head.appendChild(sc); });
    return Promise.race([czP, new Promise(res => setTimeout(res, 5000))]);   // 網路慢：最多等 5 秒
  }
  const CZ_BK = { 七上: 1, 七下: 2, 八上: 3, 八下: 4, 九上: 5, 九下: 6 };
  function czPick(w) {
    const X = window.CLOZEX, LL = X && X[String(w.w || '').toLowerCase()];
    if (!Array.isArray(LL)) return null;
    const mean = String(w.zh || '').replace(/[^\u4e00-\u9fff]/g, ''), L = LL.filter(x => !(x[6] && x[6].includes(mean)));   // 意思和這個字庫寫的不一樣的句子不用（smell 氣味／聞）
    const did = w.deck || (deckWord(w.w) || {}).did || '';
    if (!(isJH(did) || /^hs[a-z]$/.test(did) || did === 'cap' || did === 'ceec' || did === 'ele' || did === 'exs')) return null;   // 托福、雅思、多益、GRE…：用字庫例句
    const hs = did === 'ceec' || /^hs/.test(did), d = ((DECKS()[did] || {}).words || []).find(x => x.w === w.w), m = /^([七八九][上下])\s*第\s*(\d+)\s*課/.exec((d && d.les) || w.les || '');
    const bkX = /^[hk]([789])([ab])-/.exec(did === 'exs' ? String((d && d.les) || w.les || '') : ''), bk = m ? CZ_BK[m[1]] : bkX ? (+bkX[1] - 7) * 2 + (bkX[2] === 'a' ? 1 : 2) : 9, code = m && (did === 'jhh' || did === 'jhk') ? (did === 'jhh' ? 'h' : 'k') + '789'[(bk - 1) >> 1] + 'ab'[(bk - 1) % 2] + '-' + m[2].padStart(2, '0') : did === 'exs' ? String((d && d.les) || w.les || '') : '';
    let A = [];
    if (code) A = L.filter(x => x[5] && x[5].includes(code));   // 這一課審過可以用的
    if (hs) A = L.filter(x => x[4] === 7);
    if (!A.length) A = L.filter(x => (code ? !x[5] : true) && x[4] < 7 && (hs || x[4] <= bk));   // 不出比這一冊難的
    if (!A.length) return null;
    const x = A[Math.floor(Date.now() / 864e5) % A.length];   // 有好幾句的：每天換一句
    return { en: x[0], a: x[1], b: x[2], zh: x[3] };
  }
  async function practice(r, gr, byId, modes, onFinish, last = true, only = null, ttl = '', xo = {}) {
    if (last && r.gst) r.gst.sum = true;   // 這一組的結算出過了
    const card = document.querySelector('.cnr-play'), host = document.getElementById('cnrPrac');
    const raw = gr.ids.map(id => byId.get(id)).filter(Boolean), OP = (() => { try { return optPool2(raw); } catch (e) { return { list: optPool(), lv: () => null }; } })();
    const toP = w => ({ w: w.w, c: capW(w), zh: w.zh, ph: w.kk ? kkS(w.w, w.kk) : '', src: w, ps: psOf(w), lv: OP.lv(w) });
    const words = raw.map(toP).filter(w => !only || only.has(w.w));
    if (!words.length || !window.Practice) { if (onFinish) await onFinish(); return 'next'; }
    try { player && player.pauseVideo(); } catch (e) { /* */ }
    card.classList.add('prac');
    if (modes.includes('spell')) { if (!window.CLOZEX) host.innerHTML = '<p class="muted" style="text-align:center;padding:40px 0">載入句子…</p>'; await czLoad(); if (!host.isConnected || !alive(r)) return 'stop'; }
    // GM2_1225：今天以前就學過的字（含複習的組）→ 例句中文先縮起來
    const old = (() => { const o = new Set(); try { const s = load(), t = ymd(), L = s.studio ? studioBatches(s).out : (s.learn || {}); for (const d in L) if (d < t) (L[d] || []).forEach(i => o.add(i)); } catch (e) { /* */ } return o; })(), rvG = !!gr.b && !gr.b.all && !gr.b.fresh && gr.b.stage > 1;
    const rq0 = r.resQ && onFinish && !xo.retryOnly && modes.length === 1 && r.resQ.m === modes[0] ? r.resQ.q : null; r.resQ = null;   // RSM1226 從上次那一題接
    const res = await Practice.run({
      resume: rq0, onPos: onFinish && !xo.retryOnly && modes.length === 1 && r.pos ? q => r.pos(modes[0], 0, q) : null,
      exHide: pw => rvG || old.has((pw.src || {}).id),
      host, title: ttl || gName(gr), modes, words, summary: last,
      // 錯題重練（2026-12-23 使用者）：算一項的練習，跳過＝答錯、做完一輪自動重練錯題（每個字一次，不能關）；有聽寫的組錯題留到最後用聽寫重練
      autoRetry: xo.autoRetry != null ? xo.autoRetry : !!onFinish && !xo.dict, skipAsWrong: !!onFinish && !!xo.dict, retryOnly: !!xo.retryOnly,
      onPend: xo.onPend || (ws => { if (onFinish && !xo.dict) rtPendSet(gr, modes[0], ws); }),
      onStats: st => { const g = r.gst; if (!g) return; g.sk = (g.sk || 0) + st.skip; st.skipW.forEach(([m, w]) => { g.bad.add(w); (g.badM[m] = g.badM[m] || new Set()).add(w); if (xo.dict && g.rtAdd) g.rtAdd(w, m); }); },
      // 看英選中：放影片原句（英文、中文）；句子填空的原句挖空先只在電腦版（cloze:false＝照舊）
      example: pw => { const w = pw.src || {}; return w.ex ? { en: w.ex, zh: w.exzh, form: w.form, clip: null } : null; }, exam: pw => czPick(pw.src || {}), noCloze: pw => !!badW(pw.src || {}) || pw.w === 'in deed of',
      // 句子填空：填完念整句（字庫的例句錄音；沒有錄音、或另外寫的句子用手機的聲音）
      sayEx: (pw, c) => { const w = pw.src || {}; try { Speech.stop(); } catch (e) { /* */ } return !c.fix && w.ax && c.en === w.ex ? playMp3(w.ax) : Speech.say(c.en, 0.9 * curRate); },
      canWord: t => { const b = t.toLowerCase(); return !!((b.length > 2 && lemmaOf(b)) || (exInfo(t) || {}).id); },
      onWord: (t, el, pw) => { const bare = t.toLowerCase(); wordPop(lemmaOf(bare) || (exInfo(t) || {}).lem || bare, el, pw.src); },
      pool: OP.list.map(toP),
      speak: x => sayW(x.src),
      hush: () => { try { if (curAudio) curAudio.pause(); } catch (e) { /* */ } try { Speech.stop(); } catch (e) { /* */ } },   // 練習按「暫停」：字庫的 mp3 也停
      onFix: (x, done) => openFix(x.src, () => done(null)),   // 測驗題也有 🔧
      // 冒險版：第一次就答對＋500 金幣（和單字王複習一樣；同一個字同一種題目每天只算一次），金幣和單字王是同一個錢包
      onMiss: () => { if (typeof Game !== 'undefined' && Game.streak) Game.streak(false); },   // MAPFIX_20261224：選錯、填錯的當下連對就歸零，不用等這一題做完
      onSkipQ: m => { if (/^spell/.test(m)) spCombo = 0; },   // 聽寫按「下一題」跳過：連對歸零
      onAnswer: (x, mode, ok, wrote, again) => {
        if (again) {   // 錯題重練答了這一題（MAPFIX_20261224：連對照算，答對 +1、答錯歸零）
          if (typeof Game !== 'undefined' && Game.streak) Game.streak(!!ok);
          // 錯題重練答了這一題：記起來，中途離開下次只練剩下的
          const g = r.gst; if (g) { g.rq = (g.rq || 0) + 1; Object.values(g.badM).forEach(st => st.delete(x.w)); if (g.rtw && g.rtw.delete(x.w) && g.rtSave) g.rtSave(); }
          const a = rtPend(gr, mode); if (a) rtPendSet(gr, mode, a.filter(k => k !== x.w));
          return;
        }   // 錯題重練的題：不算題數、不給金幣（跳過再重練不會比直接答多拿）；練過了，錯題重作不再出
        const g = r.gst; if (g) { g.q++; if (ok) g.ok++; else { g.bad.add(x.w); (g.badM[mode] = g.badM[mode] || new Set()).add(x.w); if (g.rtAdd && mode !== 'spell') g.rtAdd(x.w, mode); } if (mode === 'spell' && g.rtFill) g.rtFill(x.w); if (g.rtw && g.rtw.size && g.rtSave) g.rtSave(); }
        if (typeof Game !== 'undefined' && Game.streak) Game.streak(!!ok);   // 冒險版：連對 10 題掉下品靈石
        // 2026-12-19 使用者：聽寫易、句子填空一次就對 2,500；自己寫完但有錯 1,500；按「看答案」0。其他題目第一次就答對 500
        const sp = /^spell/.test(mode);
        // 聽寫連對（2026-12-23 使用者「連對3個拼字還x2」「直到拼錯」）：一次就拼對才算連對；拼錯、看答案、跳過就歸零
        const ck = ((x.src || {}).w || x.w) + '|' + mode, seen = sp && g && (g.spSeen = g.spSeen || new Set()).has(ck);   // 按「上一題」回去同一字再答：不算連對、不歸零
        if (sp && !seen) { if (g) g.spSeen.add(ck); if (ok && wrote !== false) spCombo++; else spCombo = 0; }
        const mul = sp && ok && !seen ? (spCombo === SP_X5_AT ? 5 : spCombo >= SP_X2_AT ? 2 : 1) : 1, x2 = mul > 1, pay = ok ? (sp ? SP_PAY * mul : 500) : (sp && wrote !== false ? SP_TRY : 0);   // 連對第 5 個 ×5（只有剛好第 5 個），其他連對 ×2
        let n = 0;
        if (pay && typeof Game !== 'undefined' && Game.earn) { n = Game.earn('cnr:' + ((x.src || {}).w || x.w) + ':' + mode, Math.round(pay * (g && !g.wasNew ? 0.5 : 1))) || 0; if (g) g.coins += n; }
        if (x2) spComboShow(spCombo, n, mul);   // 複習的組：一半   // 句子填空、聽寫易是加分項：每題 1,500（2026-12-16 使用者）
      },
      // 結算畫面（和單字王一樣）：整組的對錯、今天的字數；冒險版加金幣和天機寶鼎（第一次讀完一組、答題數夠就送 1 次）
      result: () => {
        const g = r.gst || { q: 0, ok: 0, bad: new Set(), coins: 0 };
        const out = { right: g.ok, total: g.q + (g.sk || 0), bad: g.bad, words, skip: g.sk || 0, rq: g.rq || 0, rsm: !!g.rsm, marked: !!g.marked };   // 跳過的照答錯算
        try {
          const s = load(), t = ymd(), nNew = ((s.learn || {})[t] || []).length;
          const nw = new Set((s.learn || {})[t] || []);   // 今天新學的字不算複習
          const nRev = plan().groups.filter(x => x.done && !x.b.fresh).reduce((a, x) => a + x.ids.filter(id => !nw.has(id)).length, 0);
          out.today = `今天已新學 ${nNew} 字、複習 ${nRev} 字。${nNew + nRev >= 40 ? '今天份量很夠了，休息一下吧！' : ''}`;
        } catch (e) { /* */ }
        // 打小怪（2026-12-18，三個版本都一樣）：只問結算畫面上這幾個字（words），錯的選項可以用同一組的其他字湊；
        // 一定要交，不然 battle.js 會拿到上一次「學新字／複習」留下的舊字。補充包自動接下一組就不出怪
        const battleOn = !!(window.Battle && Battle.offer) && !(r.p.mode === 'all' && deckSel() === 'sup');
        const battleOffer = () => { if (battleOn) Battle.offer(words, gr.ids.map(id => byId.get(id)).filter(Boolean).map(toP)); };
        const duelBtn = false ? '<div style="text-align:center;margin:8px 0"><button class="btn" id="duelGo" style="font-size:17px;padding:10px 18px;border-color:#e0a526;background:#fff4d6;font-weight:700">🎮 聽寫遊戲挑戰</button></div>' : '';
        const duelBind = () => { const b = document.getElementById('duelGo'); if (b) b.onclick = () => duelSeg(r, gr, byId, 'result'); };
        todayPing(); { const mp = !!(r.p.lm && /^rev/.test(r.p.lm.k)); setTimeout(() => qxCheck(mp), 900); }   // 清心印：等這組的獎品都發完、結算畫面出來再看（2026-12-21）
        if (typeof Game !== 'undefined' && Game.resultHtml) {
          // 天機寶鼎（2026-12-15 使用者）：新組答的題目累計，滿 20 題送 1 次；連續練完 3 組送超高級天機寶鼎（規則在 Game.groupDone）
          // 2026-12-19 使用者「遊戲只練了一題怎麼送拉霸」：這一組的練習真的做完（算讀完）才算天機寶鼎、連續三組、活動券；只玩遊戲不算
          if (!g.gd) g.gd = g.marked && Game.groupDone ? Game.groupDone(g.q, !!g.wasNew, !!g.rv, g.q ? g.ok / g.q : 0, g.mk || '') : { spin: 0, sup: 0, reason: g.marked ? '' : (ms => (ms.length ? `這一組還差：${ms.join('、')}，做完才算讀完（天機寶鼎和活動券也是）。` : '這一組還沒練完（只玩遊戲不算），天機寶鼎和活動券要練完練習題才算。'))(g.miss ? g.miss() : []) };
          battleOffer();
          out.html = Game.resultHtml({ coins: g.coins, acc: g.q ? g.ok / g.q : 0, ...g.gd, q: 0, ok: g.ok });   // q:0＝不再出「🎯 第一次就答對」那行，結果頁只留上面「一次就對」一個分數（2026-12-23）
          // 補充包（字少）：一組練完就自動接下一組，一路滾到最後一組（2026-12-15 使用者）；天機寶鼎留在上面，之後再拉
          out.noAuto = r.p.mode === 'all' && deckSel() === 'sup' ? false : !!((Game.spins && Game.spins() > 0) || (Game.sspins && Game.sspins() > 0));
          if (out.html.includes('id="btGo"')) out.noAuto = true;   // 有小怪：不要自動跳下一組
          if (duelBtn) { out.html = duelBtn + out.html; out.noAuto = true; }   // 有聽寫遊戲按鈕：不要自動跳下一組
          out.bind = (box, stopAuto) => {
            duelBind();
            box.querySelectorAll('#gSpin, #gSpinS, #gShop, #gFeed').forEach(b => b.addEventListener('click', () => { stopAuto(); stopRun(); }, true));
            Game.bindResult(() => toList('', r.p.mode === 'all' && !r.p.td ? 'new' : 'today'));
          };
        } else if (battleOn) {   // 一般版：沒有金幣，結算畫面只多小怪
          battleOffer();
          out.html = Battle.btnHtml();
          if (out.html) { out.noAuto = true; out.bind = () => Battle.bind(); }
        }
        if (duelBtn && !(typeof Game !== 'undefined' && Game.resultHtml)) { out.html = duelBtn + (out.html || ''); out.noAuto = true; const b0 = out.bind; out.bind = (...a) => { duelBind(); if (b0) b0(...a); }; }
        // 這一組有玩遊戲（聽寫遊戲、單字狙擊手）：結算畫面停住，不要 1 秒就跳下一組又開一個遊戲（2026-12-19）
        if (curModes().some(m => m === 'snipe' || m === 'duel')) out.noAuto = true;
        // 今日任務（2026-12-21 使用者「我用今日任務練 練完沒有等兩秒就進去下一組」）：以前有天機寶鼎可以拉就停在結算，現在照樣倒數 3 秒自動下一組
        // （寶鼎次數是存著的，下一組的結算、商店都還能拉）。今天都做完了就停在結算；有小怪、聽寫遊戲、狙擊手照舊停住。
        // 倒數時按「⏸ 暫停」、捲動畫面、按任何按鈕都會停；Enter＝馬上繼續下一組
        if (r.p.mode !== 'all' || r.p.lm || r.p.td) {   // MAPFIX_20261224：地圖也一樣，停 3 秒看成績，再自動往下一站
          let more = true; if (!r.p.lm) try { const q2 = plan(); more = q2.groups.some(x => !x.done) || !!(r.p.td && q2.doneNew < q2.goal && r.k + 1 < r.p.groups.length); } catch (e) { /* */ }
          const game = (out.html || '').includes('id="btGo"') || curModes().some(m => m === 'snipe' || m === 'duel');
          out.noAuto = !more || game;
        }
        {
          if (!out.noAuto) {
            out.html = '<div class="tm-auto" style="text-align:center;margin:6px 0"><button type="button" class="btn" id="tmAutoP" style="font-size:14px;padding:4px 14px">' + (r.p.lm ? '⏸ 暫停，我要看成績' : '⏸ 暫停自動下一組') + '</button></div>' + (out.html || '');
            const b0 = out.bind;
            out.bind = (box, stopAuto) => {
              const off = () => { removeEventListener('wheel', hold, true); removeEventListener('touchmove', hold, true); };
              function hold() {
                stopAuto(); off();
                const p = box.querySelector('.tm-auto'); if (p) p.remove();
                const nb = box.querySelector('.pr-actions button.primary'); if (nb) nb.textContent = nb.dataset.label || '繼續下一組 ▶';
              }
              const pb = box.querySelector('#tmAutoP'); if (pb) pb.onclick = hold;
              addEventListener('wheel', hold, true); addEventListener('touchmove', hold, true); setTimeout(off, 6000);
              if (b0) b0(box, stopAuto);
            };
          }
        }
        // 學習地圖（2026-12-22 使用者試玩）：按鈕寫「繼續下一組」，按下去卻是文法 → 寫下一關的名字
        if (!out.noAuto) { const b2 = out.bind; out.bind = (box, stopAuto) => { if (b2) b2(box, stopAuto); riteHold(box, stopAuto); }; }
        if (r.p.lm && !/^rev/.test(r.p.lm.k)) {
          const b1 = out.bind, lm = r.p.lm;
          out.bind = (box, stopAuto) => {
            if (b1) b1(box, stopAuto);
            const nb = box.querySelector('.pr-actions button.primary'); if (!nb) return;
            if (!r.gst.marked) { const ms = r.gst.miss ? r.gst.miss() : [], c = /（\d+ 秒後自動開始）$/.exec(nb.textContent); nb.dataset.label = ms.length ? `還差 ${ms[0]} ▶` : '繼續練這一組 ▶'; nb.textContent = nb.dataset.label + (c ? c[0] : ''); return; }   // LP1_20261226
            lmNextLabel(lm.d, lm.l).then(t => { if (t && nb.isConnected) { const c = /（\d+ 秒後自動開始）$/.exec(nb.textContent); nb.dataset.label = t; nb.textContent = t + (c ? c[0] : ''); } }).catch(() => { /* */ });
          };
        }
        return out;
      },
      onFinish: onFinish ? async all => onFinish(all) : null,   // 2026-12-23：要把「每一題都答了」傳回去（聽寫的規則以前收不到）
      actions: [{ key: 'next', label: '繼續下一組 ▶', primary: true, auto: true, wait: r.p.lm ? 3 : r.p.mode === 'all' && deckSel() === 'sup' ? 5 : 3 },   // B1_20261225：新單字的結算以前只停 1 秒

        { key: 'redo', label: '↺ 這一組再讀一次' }, { key: 'stop', label: '回列表' }],
    });
    if (card) card.classList.remove('prac');
    if (host) host.innerHTML = '';
    return res;
  }

  /* ---------- 手機的「上一頁」：字卡 → 列表 → 首頁（不會直接離開網站） ---------- */
  let depth = 0, pending = null;   // 0＝不在 CNN，1＝列表，2＝字卡
  // LK1_20261227 第一次按「開始」：你想背什麼？（只問一次；背過、選過、走過地圖的人都不會看到）
  const LK_BG = `<div class="lk-bg" aria-hidden="true"><svg class="lk-hill" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 40Q25 5 55 32T100 18V100H0z" fill="#d3edbf"/><path d="M0 66Q35 40 65 62T100 52V100H0z" fill="#c0e4a8"/></svg></div>`;
  const LK_BGCSS = `.lk-bg{position:fixed;inset:0;z-index:-1;background:linear-gradient(180deg,#bfe8fb 0,#e4f6ee 240px,#f3faef 330px,#e4f4da 100%)}.lk-hill{position:absolute;left:0;right:0;bottom:0;width:100%;height:250px}`;
  const PK_IC = {jh:['#e3f2ff','<svg viewBox="0 0 40 40"><path d="M9 16c0-6 4-9 11-9s11 3 11 9v15a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4z" fill="#4dabf7"/><path d="M15 7V5a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v2" stroke="#2b7fc9" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/><rect x="13" y="21" width="14" height="9" rx="2.500" fill="#fff"/><path d="M14 14h12" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'],sh:['#e8f7e0','<svg viewBox="0 0 40 40"><path d="M20 8L2 16l18 8 18-8z" fill="#3aa65a"/><path d="M9 21v8c3 3 7 4 11 4s8-1 11-4v-8l-11 5z" fill="#6cc585"/><path d="M35 17v11" stroke="#3aa65a" stroke-width="2.500" stroke-linecap="round"/></svg>'],toeic:['#fff1dc','<svg viewBox="0 0 40 40"><rect x="4" y="13" width="32" height="21" rx="4" fill="#ffa23f"/><path d="M15 13V9a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v4" stroke="#dd7413" stroke-width="3" fill="none"/><path d="M4 22h32" stroke="#fff" stroke-width="2.500"/><rect x="17" y="19" width="6" height="6" rx="1.500" fill="#fff"/></svg>'],tf:['#f0eafe','<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" fill="#a98bf5"/><path d="M5 20h30M20 5c-10 9-10 21 0 30M20 5c10 9 10 21 0 30" stroke="#fff" stroke-width="2.200" fill="none"/></svg>'],ielts:['#ffe6ec','<svg viewBox="0 0 40 40"><path d="M5 9a4 4 0 0 1 4-4h22a4 4 0 0 1 4 4v15a4 4 0 0 1-4 4H19l-8 7v-7H9a4 4 0 0 1-4-4z" fill="#f0718f"/><path d="M12 13h16M12 20h10" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>'],gre:['#ddf5f1','<svg viewBox="0 0 40 40"><path d="M10 5h20v11a10 10 0 0 1-20 0z" fill="#2bb3a3"/><path d="M10 8H4c0 7 2 10 7 11M30 8h6c0 7-2 10-7 11" stroke="#2bb3a3" stroke-width="2.800" fill="none"/><path d="M20 26v5" stroke="#1d8b7e" stroke-width="4"/><rect x="11" y="30" width="18" height="5" rx="2" fill="#1d8b7e"/><path d="M20 9l1.800 3.700 4 .6-2.900 2.800.7 4-3.600-1.900-3.600 1.900.7-4-2.900-2.800 4-.6z" fill="#fff"/></svg>']};
  const PK_CSS = LK_BGCSS + `.lkp{max-width:560px;margin:0 auto;padding:0 2px 110px;color:#4a3210}.lkp-top{display:flex;justify-content:space-between;align-items:center;min-height:44px}.lkp-top button{border:0;background:none;color:#1c6fc4;font:inherit;font-size:16px;font-weight:700;padding:8px 4px;min-height:44px;cursor:pointer}.lkp-top span{color:#4a3210;font-weight:600}
.lkp-hi{display:flex;align-items:center;gap:14px;margin:4px 0 14px}.lkp-hi svg{width:84px;height:90px;flex:none}.lkp-hi div{background:#fff;border-radius:20px;padding:12px 18px;position:relative;box-shadow:0 3px 0 #0000000d}.lkp-hi div:before{content:"";position:absolute;left:-10px;top:50%;margin-top:-9px;border:9px solid transparent;border-left:0;border-right:11px solid #fff}.lkp-hi b{display:block;font-size:24px;font-weight:900;line-height:1.3}.lkp-hi small{font-size:14px;color:#6b4d2c;line-height:1.4;display:block}
.lkp-g{display:grid;grid-template-columns:1fr 1fr;gap:12px}.lkp-c{display:block;text-align:left;border-radius:20px;background:#fff;border:2px solid #fff;box-shadow:0 4px 0 #0000000f;padding:12px;min-height:98px;font:inherit;color:inherit;cursor:pointer}.lkp-c span{display:flex;align-items:center;gap:10px;margin-bottom:7px}.lkp-c i{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;flex:none}.lkp-c i svg{width:32px;height:32px}.lkp-c b{display:block;font-size:22px;font-weight:900;line-height:1.25}.lkp-c small{color:#6b5a45;font-size:13px;line-height:1.4;display:block}
.lkp-r{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;box-sizing:border-box;margin-top:12px;background:#fffffff0;color:inherit;border:0;border-radius:16px;box-shadow:0 3px 0 #0000000d;padding:12px 16px;min-height:52px;font:inherit;font-size:16px;font-weight:700;text-align:left;cursor:pointer}.lkp-r small{color:#6b5a45;font-weight:400;font-size:14px}
.lkp-card{background:#fff;border-radius:22px;padding:16px;box-shadow:0 4px 0 #0000000d}.lkp-h{font-weight:700;margin:16px 0 8px;font-size:15px}.lkp-card>.lkp-h:first-child{margin-top:0}.lkp-b{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.lkp-b.six{grid-template-columns:repeat(6,1fr)}.lkp-b button{border:2px solid #f0dfc4;background:#fffaf2;color:inherit;border-radius:14px;min-height:46px;padding:4px;font:inherit;font-size:17px;font-weight:700;cursor:pointer}.lkp-b button.on{background:#2f7fdc;border-color:#2f7fdc;color:#fff}.lkp .muted{text-align:left!important;margin:7px 0 0!important}.lkp-sub{color:#6b5a45;font-size:15px}
.lkp-go{position:fixed;left:0;right:0;bottom:0;z-index:20;padding:10px 16px calc(16px + env(safe-area-inset-bottom));background:linear-gradient(#c0e4a800,#c0e4a8 45%)}.lkp-go button{display:block;width:100%;max-width:560px;margin:0 auto;border:0;border-radius:20px;color:#fff;background:linear-gradient(180deg,#ffa94d,#f76707);box-shadow:0 5px 0 #c2410c;font:inherit;font-size:21px;font-weight:900;padding:12px 10px;min-height:64px;cursor:pointer}.lkp-go small{display:block;font-size:14px;font-weight:500}.lkp-go button:disabled{opacity:.5}
/* LK3_20261227 第一頁照螢幕高度縮放：扣掉網址列也不用滑 */
@supports(height:1svh){.lkp.p1{--h:1svh!important}}.lkp.p1{--h:1vh;padding-bottom:8px;--g:clamp(6px,calc(1.25*var(--h)),12px)}.p1 .lkp-top{min-height:0;height:clamp(28px,calc(5*var(--h)),44px)}.p1 .lkp-top button{min-height:0;height:100%;padding:0 4px;font-size:15px}
.p1 .lkp-hi{margin:0 0 var(--g);gap:12px}.p1 .lkp-hi svg{width:auto;height:clamp(46px,calc(9.5*var(--h)),90px)}.p1 .lkp-hi div{padding:clamp(5px,calc(1.1*var(--h)),12px) 14px;border-radius:16px}.p1 .lkp-hi b{font-size:clamp(18px,calc(3.1*var(--h)),24px);line-height:1.25}.p1 .lkp-hi small{font-size:13px;line-height:1.3}
.p1 .lkp-g{gap:var(--g)}.p1 .lkp-c,.p1 .lkp-c[data-k="ele"]{display:flex;flex-direction:column;justify-content:center;min-height:clamp(58px,calc(11.4*var(--h)),98px);padding:clamp(4px,calc(.9*var(--h)),12px) 12px;border-radius:16px}.p1 .lkp-c[data-k="ele"]{flex-direction:row;justify-content:space-between;align-items:center;min-height:clamp(44px,calc(7.4*var(--h)),70px)}
.p1 .lkp-c span{margin-bottom:clamp(2px,calc(.6*var(--h)),7px);gap:9px}.p1 .lkp-c[data-k="ele"] span{margin:0}.p1 .lkp-c i{width:clamp(30px,calc(5.4*var(--h)),46px);height:clamp(30px,calc(5.4*var(--h)),46px);border-radius:11px}.p1 .lkp-c i svg{width:70%;height:70%}.p1 .lkp-c b{font-size:clamp(18px,calc(2.8*var(--h)),22px);line-height:1.2}.p1 .lkp-c small{font-size:12.5px;line-height:1.25}
.p1 .lkp-r{margin-top:var(--g);min-height:clamp(42px,calc(6.6*var(--h)),52px);padding:4px 14px;font-size:15px}.p1 .lkp-r span{white-space:nowrap}.p1 .lkp-r small{font-size:13px;text-align:right}`;
  const PK_OTH = ['ele', 'cap', 'ceec', 'hsv', 'hsw', 'hsc'], PK_LV = { jh: ['jhh', 'jhk', 'jhn'], sh: ['hsg', 'hsj', 'hsa', 'hsb', 'hst'], vh: ['hsv', 'hsw'] };
  function pkNew(late) {   // late＝已經在選了：只看有沒有進度，不管這一刻有沒有網路
    try {
      const mk = ngMark(), sw = mk && mk.a && mk.a !== ngAcc();   // 這台剛換人：上一個人的選擇不算
      if (!sw && (localStorage.getItem('cnrPk') || localStorage.getItem('cnnDeck') != null || !guideStep())) return false;
      const s = load(), any = o => !!o && (typeof o !== 'object' ? !!o : Object.values(o).some(any));   // 有任何真的內容
      for (const k of ['learn', 'done', 'vadd', 'spk', 'spw', 'spwc', 'gram', 'exam', 'studio', 'lmap', 'ngp', 'decks', 'skip', 'novelLast', 'novelq', 'novelqp', 'nqp', 'nqs', 'pt', 'animd', 'tvd', 'goal_t', 'modes_t', 'pset_t']) if (any(s[k])) return false;
      if (typeof Store !== 'undefined' && Store.data && any(Store.data.words)) return false;
      if (!late && cvAcc() && (navigator.onLine === false || Object.keys(localStorage).filter(k => /^jhvocab-sync:/.test(k)).some(k => { try { return !!(JSON.parse(localStorage.getItem(k)) || {}).err; } catch (e) { return false; } }))) return false;   // 登入了但雲端這次沒讀到：不知道是不是新的，先不問
      return true;
    } catch (e) { return false; }
  }
  const pkNm = k => { const n = String((DECKS()[k] || {}).name || k); return n.replace(/^(國中|高中|高職)・?/, '').replace(/[（）()]/g, '') || n; };
  let pkPop = null;   // LK2_20261227 選單的第二頁（選課、其他字庫）：手機返回鍵回第一頁
  const pkSub = () => { if (!pkPop) history.pushState({ ...(history.state || {}), pk: 1 }, ''); pkPop = () => pkShow(); }, pkBack = () => { if (pkPop) history.back(); else pkShow(); };
  function pkFin(d, l) { if (pkPop) { pkPop = () => pkFin2(d, l); history.back(); } else pkFin2(d, l); }   // 先把第二頁那一筆歷史退掉
  function pkFin2(d, l) {   // d：字庫（tfn3＝托福普通版的地圖）；l：課（沒有就空的）
    const ok = pkNew(1); localStorage.setItem('cnrPk', ymd());   // 等的時候雲端存檔進來了：照他原本的
    if (d && ok) {
      localStorage.setItem(GUIDE, 'done');
      const w = lkM2W(d, l || '') || [d, l || ''], T = 2, s = lmSt();   // 時間寫成很早以前：之後登入，雲端有以前選的就用以前的
      s.ngp = { ...ngObj(s.ngp), [w[0]]: [w[1], 0, T] }; if (l) s.lmap.cur = { d, l, t: T, c: T }; save(s);
      localStorage.setItem('cnnDeck', w[0]); ngPull(); if (window.Sync && Sync.pushSoon) Sync.pushSoon();
      return showList('', l ? 'map' : 'today');
    }
    showList('', d ? '' : 'map');
  }
  function pkShow() {
    if (!document.getElementById('pkCss')) { const st = document.createElement('style'); st.id = 'pkCss'; st.textContent = PK_CSS; document.head.appendChild(st); }
    loadDecks();
    const has = k => !!DECKS()[k], card = (k, t, x) => `<button type="button" class="lkp-c" data-k="${k}"><span><i style="background:${PK_IC[k][0]}">${PK_IC[k][1]}</i><b>${t}</b></span><small>${x}</small></button>`, hi = (t, x) => `<div class="lkp-hi">${LM_PIP}<div><b>${t}</b><small>${x}</small></div></div>`;
    screen(`<div class="lkp p1" id="pkRoot">${LK_BG}<div class="lkp-top"><span></span><button type="button" class="lkp-skip" data-k="skip">先自己逛逛</button></div>
      ${hi('你想背什麼？', '選好就出發，之後隨時能改')}
      <div class="lkp-g">${card('jh', '國中', '課本七上到九下')}${card('sh', '高中', '課本高一到高三')}${card('toeic', '多益', '從第 1 組開始')}${card('tf', '托福', lmTfnOn() ? '跟著故事背' : '從第 1 組開始')}${card('ielts', '雅思', '從第 1 組開始')}${card('gre', 'GRE', '從第 1 組開始')}</div>
      <button type="button" class="lkp-r" data-k="oth"><span>其他字庫</span><small>國小、會考、學測、高職 ›</small></button>
      <button type="button" class="lkp-r" data-k="test"><span>不知道自己的程度？</span><small>${cvAcc() ? '3～5 分鐘測一下 ›' : '要先登入 ›'}</small></button></div>`, { crumb: '第一次使用' });
    window.scrollTo(0, 0);
    document.getElementById('pkRoot').onclick = async e => {
      const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; Speech.unlock();
      if (k === 'skip') return pkFin('');
      if (k === 'test') return openTest();
      if (k === 'jh' || k === 'sh') return pkLes(k);
      if (k === 'oth') return pkOth();
      if (/^(toeic|ielts|gre)$/.test(k)) return pkFin(k);
      if (k !== 'tf') return;
      let ix = null; if (lmTfnOn()) { b.disabled = true; try { await lmTfnIxLoad('tfn3'); ix = lmLesList('tfn3')[0]; } catch (er) { ix = null; } if (!b.isConnected) return; }
      ix ? pkFin('tfn3', ix) : pkFin('toefl');
    };
    function pkOth() {
      pkSub();
      const I = new Map(deckInfo().map(d => [d.id, d])), tx = k => (k === 'hsv' ? '高職課本' : tuDeckNm(I.get(k)));
      screen(`<div class="lkp" id="pkRoot">${LK_BG}<div class="lkp-top"><button type="button" data-k="back">← 重選</button><span>其他字庫</span></div>${hi('選一個字庫', '之後隨時能改')}
        ${PK_OTH.filter(k => k !== 'hsw' && has(k) && I.has(k)).map(k => `<button type="button" class="lkp-r" data-k="${k}"><span>${esc(tx(k))}</span><small>${LM_DECKS[k] ? '選版本和課次 ›' : '›'}</small></button>`).join('')}</div>`, { crumb: '第一次使用' });
      window.scrollTo(0, 0);
      document.getElementById('pkRoot').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; k === 'back' ? pkBack() : k === 'hsv' ? pkLes('vh') : pkFin(k); };
    }
    function pkLes(lvl) {
      pkSub();
      const ds = PK_LV[lvl].filter(has), S = { d: ds[0], b: '', l: '' }, bkOf = l => String(l).split(' ')[0], nmL = { jh: '國中', sh: '高中', vh: '高職' }[lvl];
      const draw = async () => {
        if (dkMiss(S.d)) { const w = document.getElementById('pkLs'), me = S.d; if (w) w.innerHTML = '<p class="lkp-sub">讀取課次…</p>'; await dkGet(me); dkUse([me]); if (!document.getElementById('pkLs') || S.d !== me) return; }
        const LL = lmLesList(S.d), bks = [...new Set(LL.map(bkOf))], box = document.getElementById('pkLs'), go = document.getElementById('pkGo'); if (!box) return;
        if (!bks.includes(S.b)) S.b = bks[0] || ''; const L = LL.filter(l => bkOf(l) === S.b); if (!L.includes(S.l)) S.l = L[0] || '';
        document.querySelectorAll('#pkV [data-d]').forEach(b => b.classList.toggle('on', b.dataset.d === S.d));
        const sh = l => { const r = l.slice(S.b.length + 1), m = /^第 (\d+) 課$/.exec(r); return m ? m[1] : r; }, num = L.every(l => sh(l).length < 3);
        box.innerHTML = L.length ? `<div class="lkp-h">哪一冊</div><div class="lkp-b">${bks.map(b => `<button type="button" data-b="${esc(b)}" class="${b === S.b ? 'on' : ''}">${esc(b)}</button>`).join('')}</div><div class="lkp-h">第幾課</div><div class="lkp-b${num ? ' six' : ''}">${L.map(l => `<button type="button" data-l="${esc(l)}" aria-label="${esc(l)}" class="${l === S.l ? 'on' : ''}">${esc(sh(l))}</button>`).join('')}</div>` : '<p class="lkp-sub">讀不到課次，請檢查網路後再試一次。</p>';
        go.disabled = !S.l; go.querySelector('small').textContent = S.l ? `${nmL}(${pkNm(S.d)}) ${S.l}` : '';
      };
      screen(`<div class="lkp" id="pkRoot">${LK_BG}<div class="lkp-top"><button type="button" data-k="back">← 重選</button><span>${nmL}</span></div>${hi('你學到哪一課？', '之後在地圖上面就能換')}
        <div class="lkp-card"><div class="lkp-h">課本版本</div><div class="lkp-b" id="pkV" style="margin-bottom:8px">${ds.map(k => `<button type="button" data-d="${k}">${esc(pkNm(k))}</button>`).join('')}</div>${PUBNOTE}<div id="pkLs"></div></div>
        <div class="lkp-go"><i class="lm-foot" style="all:unset;position:absolute;inset:0;pointer-events:none"></i><button type="button" id="pkGo" disabled>▶ 走進地圖<small></small></button></div></div>`, { crumb: '第一次使用' });
      window.scrollTo(0, 0); draw();
      document.getElementById('pkRoot').onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.k === 'back') return pkBack();
        if (b.id === 'pkGo') { if (S.l) { Speech.unlock(); pkFin(S.d, S.l); } return; }
        if (b.dataset.d) S.d = b.dataset.d; else if (b.dataset.b) { S.b = b.dataset.b; S.l = ''; } else if (b.dataset.l) S.l = b.dataset.l; else return;
        draw();
      };
    }
  }
  /* LK4_20261227 */ (() => {
    const old = () => { const h = history.state; return !!(h && typeof h === 'object' && (h.cnr || h.pk || h.gwov || h.sp || h.tuDlg)); }; let n = 0;
    if (!old()) return;
    const step = () => { if (depth || n++ > 12 || !old()) return window.removeEventListener('popstate', step); history.back(); };
    window.addEventListener('popstate', step); setTimeout(() => window.removeEventListener('popstate', step), 3000); step();
  })();
  function enter(msg, tab) {
    if (OWN) ownLoad().catch(() => { /* */ });   // 先知道哪些影片有自己的檔案
    if (depth === 0) { history.pushState({ cnr: 1 }, ''); depth = 1; }
    if (!msg && !tab && pkNew()) { homeLabel(true); return pkShow(); }   // LK1_20261227
    showList(msg, tab || (lmActive() ? 'map' : tab)); homeLabel(true);   // RSM1226 字庫還沒好：showList 先出「載入中」   // 有走到一半的學習地圖：先到地圖
  }
  // 今日任務都完成：送 1 片鑰匙拼圖（冒險版／單字術；一天最多 1 片，4 片換 1 把開寶箱的鑰匙）（2026-12-16 使用者）
  function doneMsg() {
    let m = '今日任務都完成了 🎉'; try { const q = todayState(); if (!q.allOK) m = q.newOK ? '單字都做完了 👍 還有 📘 文法總測驗' : `今天的組都做完了 👍 新字還差 ${Math.max(0, (q.goal || 0) - (q.doneNew || 0))} 個`; } catch (e) { /* */ }   // 2026-12-22：沒全部完成不寫「今日任務都完成了」（獎勵規則不變）
    // 2026-12-19 使用者：今日任務至少做 2 組（新學＋複習）才給鑰匙拼圖
    try { const k = typeof Game !== 'undefined' && Game.dailyPiece && Game.dailyPiece();
      if (k) m += k.kp ? (k.key ? '　🧩 得到 1 片鑰匙拼圖，湊成 1 把鑰匙了！去寶箱打開吧' : `　🧩 得到 1 片鑰匙拼圖（${k.kp} / 4）`) : '　🧩 得到 1 片鑰匙拼圖（到「我的角色」的寶箱看）'; } catch (e) { /* */ }
    return m;
  }
  function toList(msg, tab) {
    if (depth === 2) { pending = [msg, tab]; history.back(); }   // 交給 popstate 畫列表
    else showList(msg, tab);
  }
  let dlgPop = null;   // 開著的視窗（補充新字）：返回鍵先關它（2026-12-23）
  window.addEventListener('popstate', e => {
    if (window.CatchGame && CatchGame.pop && CatchGame.pop(e)) return;   // FG_20261225
    if (window.Arcade && Arcade.pop && Arcade.pop(e)) return;   /*arc1223*/ // 小遊戲開著：返回鍵只關掉遊戲，留在這一頁
    if (dlgPop) { const f = dlgPop; dlgPop = null; f(); return; }
    if (window.GrowthPop && window.GrowthPop(e)) return;   // 境界／學習成長那一頁開著：上一頁只關掉它
    if (pkPop) { const f = pkPop; pkPop = null; if (document.getElementById('pkRoot') && depth === 1 && e.state && e.state.cnr === 1) { f(); return; } }   // LK2_20261227
    if (e.state && e.state.pk) { history.back(); return; }   // 按「下一頁」回到選完的那一頁：不要
    if (!depth) return;
    const st = (e.state && e.state.cnr) || 0;
    if (st === 2) { history.back(); return; }          // 按了「下一頁」回到字卡：不要
    stopRun();
    if (st === 1) { depth = 1; const a = pending || []; pending = null; showList(a[0], a[1]); }
    else { depth = 0; pending = null; homeLabel(false); showStart(); }   // 回到「開始練習／發音／CNN」那個開始畫面
  });
  // 在 CNN 裡，左上角的按鈕寫「← 開始畫面」（從那裡進來的，也回那裡）
  function homeLabel(on) {
    const hb = document.getElementById('homeBtn');
    if (hb && !hb.dataset.pron) hb.textContent = on ? '← 返回' : '← 首頁';
    const rb = document.getElementById('hdRealm'); if (rb) rb.hidden = !on;
  }
  // 上方的「← 首頁」：在 CNN 裡時也走瀏覽器的上一頁，歷史紀錄才不會亂
  document.addEventListener('click', e => {
    if (!depth || !e.target.closest('#homeBtn')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    history.go(-depth);
  }, true);

  // 🏆 英雄榜：雲端 /hero（和同步同一個 worker），帶這台登入的代號密碼
  const HERO_API = 'https://jhvocab-pron.s41335.workers.dev/hero';
  async function growthHero(body) {
    const a = cvAcc();
    if (!a && body.act !== 'top') return { status: 200, noacc: true };
    try {
      const r = await fetch(HERO_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({}, body, a ? { id: a.id, pw: a.pw } : {})) });
      let j = {}; try { j = await r.json(); } catch (e) {}
      return Object.assign({ status: r.status, noacc: !a }, j);
    } catch (e) { return { status: 0, noacc: !a }; }
  }
  // 實力測驗要先登入代號：沒登入就叫出同步的登入畫面（登入後網頁會重新整理）
  const growthAcc = () => !!cvAcc();
  function growthLogin() {
    if (!window.Sync || !Sync.settingsHtml) return alert('請到「⚙️ 設定」打開雲端同步，用自己的代號登入。');
    const d = document.createElement('div'); d.hidden = true; d.innerHTML = Sync.settingsHtml(); document.body.appendChild(d);
    Sync.bindSettings(() => {});
    const b = document.getElementById('syOn'); d.remove();
    if (b) b.click(); else alert('已經登入了，請重新整理再試一次。');
  }
  // 首頁的「實力測驗」：打開修為境界，直接開始測驗
  function openTest() { if (window.Growth) Growth.open({ load: growthData, saveHist: growthHist, saveCfg: growthCfg, hero: growthHero, account: growthAcc, login: growthLogin, test: true }); }
  // 頁面最上方的學習成長按鈕（和看影片學單字右上角的同一個）
  // 頂端兩顆：統計（學習成長，顯示今天 NN%）、境界（直接寫單字量和境界）
  function bindGrowth(b, rb) {
    if (!window.Growth) return;
    const O = { load: growthData, saveHist: growthHist, saveCfg: growthCfg, hero: growthHero, account: growthAcc, login: growthLogin };
    if (b) {
      gwBtn = b;
      b.onclick = () => Growth.open(Object.assign({ btn: b, view: 'growth' }, O));
      if (Growth.refresh) Growth.refresh(b, () => growthData(true));
    }
    if (rb && Growth.realmBadge) {
      rb.onclick = () => Growth.open(Object.assign({ heroNow: true }, O));   // 到三個榜的總覽（2026-12-18 使用者）
      Growth.realmBadge(rb, () => growthData(true));
    }
  }
  function bindHomeCard(el) {
    if (!el || !window.Growth) return;
    const O = { load: growthData, saveHist: growthHist, saveCfg: growthCfg, hero: growthHero, account: growthAcc, login: growthLogin };
    // 還沒測過、或按右邊的「重新測驗」→ 直接開始測驗；否則打開境界頁
    el.onclick = (e) => Growth.open(Object.assign({}, O, !el.dataset.hb || e.target.closest('.pt-retake') ? { test: true } : {}));
    if (Growth.homeCard) Growth.homeCard(el, () => growthData(true));
    if (Growth.heroSync) Growth.heroSync(Object.assign({}, O, { load: () => growthData(true) }));   // 做過測驗的自動上英雄榜
  }
  if (!OWN) setTimeout(loadDecks, 0);   // 一開網站就先在背景載入大字庫（單字術：等用到才載入）
  const SP_CSS = `.sp-on{overflow:hidden}
.sp-wrap{position:fixed;inset:0;z-index:60;background:var(--bg,#f3f5fa);overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:40px}
.sp-top{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;padding:8px 12px;background:#fff;border-bottom:1px solid #e3e7f0}
.sp-les{margin:6px 0 16px}.sp-lh{font-weight:800;margin:0 14px 8px}.sp-lh small{font-weight:400;color:#6b7385}.cv-lessons .sp-lh{margin:0 0 8px}.cv-lessons .sp-row{padding:0 0 6px}.cv-lessons .sp-card{flex:0 0 31%}.sp-card-w video{object-fit:cover}
.sp-row{display:flex;gap:10px;overflow-x:auto;padding:0 14px 6px;scroll-snap-type:x mandatory}
.sp-card{flex:0 0 42%;scroll-snap-align:start;display:flex;flex-direction:column;gap:2px;text-align:left;background:#fff;border:2px solid #dfe4ee;border-radius:14px;padding:6px;font:inherit;cursor:pointer}
.sp-card.done{border-color:#4caf50}.sp-card video{width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:10px;background:#000;pointer-events:none}
.sp-card small{color:#6b7385;font-size:12px}
.cv-lessons.cv-acc{display:flex;flex-direction:column;gap:8px}.acc{margin:0;background:#fff;border:2px solid #dfe4ee;border-radius:14px;gap:0;overflow:hidden}
.cv-lessons .acc .sp-lh{display:flex;align-items:center;gap:8px;min-height:54px;box-sizing:border-box;margin:0;padding:5px 12px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.acc-t{flex:1;min-width:0;line-height:1.3}.acc-t b{display:block;font-size:17px;overflow-wrap:anywhere}.acc-t small{display:block;font-size:13px}
.acc-p{font-weight:800;font-size:15px;color:#6b7385;white-space:nowrap}.acc-a::before{content:"▼";color:#6b7385;font-size:12px}.acc.on .acc-a::before{content:"▲"}
.acc .lm-lesb,.acc .sp-row{display:none}.acc.on .lm-lesb{display:block;flex:none;margin:0;padding:4px 11px;white-space:nowrap}.acc.on .acc-p{display:none}
.acc.ok{border-color:#8fd19a}.acc.ok .acc-p{color:#2b8a3e}.acc.on{border-color:#ffa94d;background:#fff9ef}
.cv-lessons .acc.on .sp-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:0 10px 10px;overflow:visible}
.cv-lessons .acc .sp-card{min-width:0;padding:5px;border-radius:12px}.acc .sp-card b{font-size:16px}.acc .sp-card small{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.acc .sp-card video{aspect-ratio:auto;height:clamp(132px,24vw,220px);object-position:50% 12%}
.sp-vbox{position:relative;background:#000;display:flex;justify-content:center}.sp-vbox video{height:55vh;max-width:100%;background:#000}
.sp-words{display:flex;gap:8px;overflow-x:auto;padding:10px 14px 10px;scroll-snap-type:x mandatory}
.sp-w{position:relative;flex:0 0 auto;min-width:118px;scroll-snap-align:center;display:flex;flex-direction:column;align-items:flex-start;gap:1px;background:#fff;border:2px solid #dfe4ee;border-radius:12px;padding:8px 30px 8px 10px;font:inherit;text-align:left;cursor:pointer;transition:.15s}
.sp-w b{font-size:18px}.sp-w span{color:#5a6478;font-size:13px}.sp-w small{color:#333;font-size:13px;max-width:150px}
.sp-w i{position:absolute;right:6px;top:6px;font-style:normal}
.sp-w.on{border-color:#ffb300;background:#fff6d6;transform:scale(1.06);box-shadow:0 0 0 3px rgba(255,179,0,.25)}
.sp-vid #topbar{display:none}
.sp-vid #cvTitle{display:flex;align-items:center;gap:8px}.sp-fsb{margin-left:auto;flex:none;border:0;background:#2f6fe4;color:#fff;border-radius:999px;padding:9px 16px;font:inherit;font-size:17px;font-weight:800;cursor:pointer;box-shadow:0 2px 8px rgba(47,111,228,.35)}
.sp-full .cv-play > .cnr-back{display:none}.sp-full #cvTitle{position:fixed;right:6px;top:6px;z-index:9;margin:0}.sp-full #cvTitle{font-size:0}.sp-full .sp-fsb{font-size:16px;padding:9px 16px;background:rgba(0,0,0,.72);color:#fff;border:2px solid rgba(255,255,255,.85)}
.sp-full .cv-play{padding-top:0;margin-top:0}.sp-full .cv-fs,.sp-full .cv-play > .cv-bar{display:none!important}
.sp-vid.sp-full .cv-play #cvBox{height:62vh;border-radius:0}.sp-vid.sp-full .cv-play .sp-words{top:62vh}
.sp-vid .cv-play #cvBox{aspect-ratio:auto;height:52vh;top:0}
.sp-vid:not(.sp-full) #cvTitle{position:sticky;top:0;z-index:8;background:var(--card,#fff);margin:0;padding:6px 0}.sp-vid:not(.sp-full) .cv-play #cvBox{top:var(--spT,0px)}.sp-vid:not(.sp-full) .cv-play .sp-words{top:calc(52vh + var(--spT,0px))}
.sp-vid .cv-play .sp-words{position:sticky;top:52vh;z-index:5;background:var(--card,#fff);margin:0 -4px;padding:8px 4px 8px}
.sp-vid.sp-wide .cv-play #cvBox{height:var(--spH)}.sp-vid.sp-wide .cv-play .sp-words{top:var(--spH)}.sp-vid.sp-wide:not(.sp-full) .cv-play .sp-words{top:calc(var(--spH) + var(--spT,0px))}`;
  /* ---------- 試做：短影片學單字（2026-12-16 使用者：先試翰林八上第 5 課） ----------
     一段短影片（約 30 秒）＋這段教的字＝一組。上面是直的影片，下面是這段的字卡（左右滑）；
     點字卡跳到影片說這個字的地方，說到的時候字卡會亮。影片看完接著做練習（看影片算一項，完成規則和今日任務一樣），再「下一段」。
     影片放 R2（catalog 的 mp4），只載這一段，下一段先預載。整個試做在這一塊（SP_LES、spOpen），要拿掉就刪這一塊和入口按鈕 */
  const SP_LES = ['h8a-05'];
  const SP_DONE = 'sp-done';
  const spDone = () => { try { return JSON.parse(localStorage.getItem(SP_DONE) || '{}'); } catch (e) { return {}; } };
  let spEl = null, spCleanup = null, spAfter = null;
  const spClose = () => { if (spCleanup) { try { spCleanup(); } catch (e) { /* */ } spCleanup = null; } if (spEl) { spEl.remove(); spEl = null; } document.body.classList.remove('sp-on'); };
  // 手機「上一頁」：先關掉試做的畫面
  (() => { const g = window.GrowthPop; window.GrowthPop = e => { if (spEl) { spClose(); const f = spAfter; spAfter = null; if (f) setTimeout(f, 0); return true; } return g ? g(e) : false; }; })();
  function spShell(html) {
    if (!document.getElementById('spCss')) { const st = document.createElement('style'); st.id = 'spCss'; st.textContent = SP_CSS; document.head.appendChild(st); }
    if (!spEl) {
      spEl = document.createElement('div'); spEl.className = 'sp-wrap';
      document.body.appendChild(spEl); document.body.classList.add('sp-on');
      try { history.pushState({ sp: 1 }, ''); } catch (e) { /* */ }
    }
    if (spCleanup) { try { spCleanup(); } catch (e) { /* */ } spCleanup = null; }
    spEl.innerHTML = html; spEl.scrollTop = 0;
    return spEl;
  }
  const spBack = () => { if (spEl) history.back(); };
  async function spLessons() {
    const cat = await ownLoad(), out = [];
    for (const lv of cat.levels || []) for (const bk of lv.books || []) for (const ls of bk.lessons || []) if (spSegs(ls).length || spFullOf(ls)) out.push({ ...ls, book: bk.name });
    return out;
  }
  // 從一般背單字的畫面回來：先回影片學習列表，再打開短影片列表
  function spBackTo(msg) { if (run) stopRun(); toList(msg || '', 'vid'); }
  // 試做：沒有短片的課用完整版，念完約 10 個這課的字就停下來練習，練完接著播（2026-12-16 使用者：先試九下第 1 課）
  const SP_FULL = ['h9b-01'];
  const spFullOf = ls => SP_FULL.includes(ls.id) && !spSegs(ls).length ? (ls.videos || []).find(v => v.kind === '完整版' && v.mp4) || null : null;
  const spSegList = {};
  // 這一課的每一組（短片：每段一組；完整版：照停的地方分組）；vid＝要播的影片，t0～t1＝這一組在影片裡的時間
  async function spLesSegs(ls) {
    const f = spFullOf(ls);
    if (f) { await spWords(f.id + '~1'); return (spSegList[ls.id] || []).map(v => ({ ...v, les: ls })); }
    return spSegs(ls).map((v, i) => ({ ...v, vid: v.id, t0: 0, t1: Infinity, no: i + 1, les: ls }));
  }
  // 這一課的短片（每段都有自己的影片檔才算）
  const spSegs = ls => { const s = (ls.videos || []).filter(v => v.kind !== '完整版'); return s.length && s.every(v => v.mp4) ? s : []; };
  // 課卡：看到才載影片的第一格；每段幾個字、讀完打 ✓
  function spFillCards(box) {
    if (!box) return;
    // 完整版分組的課：算好停的地方再畫卡片
    box.querySelectorAll('[data-full]').forEach(async el => {
      const ls = ownCat && [].concat(...(ownCat.levels || []).map(l => [].concat(...(l.books || []).map(b => b.lessons || [])))).find(x => x.id === el.dataset.full);
      if (!ls) return;
      try {
        const segs = await spLesSegs(ls);
        el.removeAttribute('data-full');
        el.querySelector('.sp-row').innerHTML = segs.map(v => `<button class="sp-card sp-card-w" data-sp="${esc(v.id)}">
          <video data-src="${esc(v.mp4 + '#t=' + (v.t0 + 1).toFixed(1))}" preload="none" muted playsinline></video>
          <b>第 ${v.no} 組</b><small>${esc(v.title)}</small><small class="sp-n" data-n="${esc(v.id)}"></small></button>`).join('');
        spFillCards(el);
      } catch (e) { /* */ }
    });
    const lr = new Set(Object.values(load().learn || {}).flat());
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { const vv = en.target; vv.preload = 'metadata'; vv.src = vv.dataset.src; io.unobserve(vv); } }), { rootMargin: '200px' }) : null;
    box.querySelectorAll('video[data-src]').forEach(vv => io ? io.observe(vv) : (vv.src = vv.dataset.src));
    const accN = el => { const a = el && el.closest('.acc'); if (!a) return; const n = a.querySelectorAll('.sp-card').length, k = a.querySelectorAll('.sp-card.done').length; a.classList.toggle('ok', n > 0 && k === n); a.querySelector('.acc-p').textContent = n ? `${k === n ? '✓ ' : ''}${k}/${n}` : ''; };   // 課名右邊：念完幾段
    box.querySelectorAll('.sp-row').forEach(accN);
    box.querySelectorAll('.sp-n').forEach(n => spWords(n.dataset.n).then(x => {
      n.textContent = `${x.words.length} 個字`;
      const c = n.closest('.sp-card');
      if (x.words.length && x.words.every(y => lr.has(y.w.id)) && c && !c.classList.contains('done')) { c.classList.add('done'); c.querySelector('b').textContent += ' ✓'; }
      accN(c);
    }).catch(() => { /* */ }));
  }
  async function spOpen(msg) {
    if (msg) toast(msg);
    const el = spShell('<p class="muted center" style="margin-top:40px">讀取中…</p>');
    let L;
    try { L = await spLessons(); } catch (e) { el.innerHTML = '<p class="muted center" style="margin-top:40px">連不上網路，等一下再試。</p><p class="center"><button class="btn" id="spX">← 返回</button></p>'; el.querySelector('#spX').onclick = spBack; return; }
    const dn = spDone();
    el.innerHTML = `<div class="sp-top"><button class="btn ghost small" id="spX">← 返回</button><b>🧪 短影片學單字（試做）</b></div>
      <p class="muted small" style="margin:4px 14px 10px">一段短影片＋這段的單字＝一組：看完影片接著練習，做完就算讀完一組（和今日任務一樣排複習）。</p>
      ${L.map(ls => `<div class="sp-les"><div class="sp-lh">${esc(ls.book)}｜${esc(ls.name)}「${esc(ls.title)}」</div>
        <div class="sp-row">${ls.videos.filter(v => v.kind !== '完整版').map((v, i) => `<button class="sp-card ${dn[v.id] ? 'done' : ''}" data-v="${esc(v.id)}">
          <video src="${esc(v.mp4 ? v.mp4 + '#t=1' : '')}" preload="metadata" muted playsinline></video>
          <b>第 ${i + 1} 段${dn[v.id] ? ' ✓' : ''}</b><small>${esc(v.title)}</small><small class="sp-n" data-n="${esc(v.id)}"></small></button>`).join('')}</div></div>`).join('')}`;
    el.querySelector('#spX').onclick = spBack;
    el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => spPlay(b.dataset.v));
    // 每段幾個字
    for (const ls of L) for (const v of ls.videos) {
      const n = el.querySelector(`[data-n="${v.id}"]`);
      if (n) spWords(v.id).then(x => {
        n.textContent = `${x.words.length} 個字`;
        const lr = new Set(Object.values(load().learn || {}).flat()), c = n.closest('.sp-card');
        if (x.words.length && x.words.every(y => lr.has(y.w.id)) && c && !c.classList.contains('done')) { c.classList.add('done'); c.querySelector('b').textContent += ' ✓'; }   // 這段的字都背過了
      }).catch(() => { /* */ });
    }
  }
  const spCache = {};
  // 這一段教的字：字幕裡標出來的字（[字, 中文]），對到字庫；時間＝說這個字的那一刻
  // 這一段教的字：這一課（字庫）的生字，在這段字幕裡第一次出現的就算這一段的（三段加起來＝整課的字）；
  // 時間＝說這個字的那一刻（2026-12-16 使用者：一課當一包，分成三組）
  async function spWords(id) {
    if (spCache[id]) return spCache[id];
    const cat = await ownLoad();
    let ls = null, deck = 'jhh';
    const rid = String(id).split('~')[0];
    for (const lv of cat.levels || []) for (const b of lv.books || []) for (const x of b.lessons || []) if (x.videos.some(v => v.id === rid)) { ls = x; deck = lv.deck || (lv.id === 'jh' ? 'jhh' : deck); }
    if (!ls) throw new Error('none');
    if (!spLP[ls.id]) spLP[ls.id] = (async () => { if (dkMiss(deck)) { await dkGet(deck); dkUse([deck]); } if (!dkBOK) await dkBase(); return spLoadLes(ls, deck); })().catch(e => { delete spLP[ls.id]; throw e; });   // 同一課只讀一次
    await spLP[ls.id];
    return spCache[id];
  }
  const spLP = {};
  async function spLoadLes(ls, deck) {
    const full = spFullOf(ls);
    const segIds = full ? [full.id] : ls.videos.filter(v => v.kind !== '完整版').map(v => v.id);
    const ds = await Promise.all(segIds.map(x => ownGet(`vid/${x}.json`)));
    const P = allP(), byW = new Map(P.map(w => [w.w.toLowerCase(), w]));
    const dk = DECKS()[deck], lesW = dk ? (dk.words || []).filter(x => x.les === ls.les).map(x => String(x.w).toLowerCase()) : [];
    const norm = t => t.toLowerCase().replace(/[^a-z'-]/g, '');
    // 先排字幕標出來（教）的字到教它的那一段，再把這課其他的字排到第一次說到的那一段；只算這一課的字（2026-12-16 使用者：一課一包）
    const taken = new Set(), outs = segIds.map(() => new Map());
    const has = l => lesW.includes(l);
    const add = (n, lem, s, k, zh) => {
      if (taken.has(lem)) return;
      const w = byW.get(lem); if (!w) return;
      const tm = s[6] || [], t0 = k >= 0 && tm[k] != null ? tm[k] : s[1];
      outs[n].set(lem, { w, zh, t0, t1: k >= 0 && tm[k + 1] != null ? tm[k + 1] + 0.3 : t0 + 1, en: s[3], cn: s[4] });
      taken.add(lem);
    };
    segIds.forEach((sid, n) => {
      const forms = ds[n].forms || {};
      for (const s of ds[n].sents || []) {
        const toks = String(s[3] || '').split(/\s+/).map(norm);
        for (const [form, zh] of s[5] || []) { const f = norm(form), lem = has(f) ? f : forms[f] || f; if (has(lem)) add(n, lem, s, toks.findIndex(t => t === f || t.startsWith(f)), zh); }
      }
    });
    segIds.forEach((sid, n) => {
      const forms = ds[n].forms || {};
      for (const s of ds[n].sents || []) {
        const toks = String(s[3] || '').split(/\s+/).map(norm);
        for (const lem of lesW) { if (taken.has(lem)) continue; const k = toks.findIndex(t => t === lem || forms[t] === lem || (lem.length > 2 && t.startsWith(lem) && /^(s|es|ed|d|ing)$/.test(t.slice(lem.length)))); if (k >= 0) add(n, lem, s, k, ''); }
      }
    });
    if (!full) { segIds.forEach((sid, n) => { spCache[sid] = { d: ds[n], words: [...outs[n].values()].sort((a, b) => a.t0 - b.t0) }; }); return; }
    // 完整版：組數＝字數÷10 無條件進位，每組字數盡量平均，在最接近目標的那一句講完時停（同一句的字不拆開）（2026-12-16 使用者）；和 build_video_site.py 的 les_groups 同一套
    const d = ds[0], S = d.sents || [], all = [...outs[0].values()].sort((a, b) => a.t0 - b.t0);
    const siOf = x => { let k = 0; for (let i = 0; i < S.length; i++) if (S[i][1] <= x.t0 + 0.01) k = i; return k; };
    all.forEach(x => { x.si = siOf(x); });
    const N = all.length, nG = Math.ceil(N / 10), cuts = [];
    for (let j = 1; j < N; j++) if (all[j].si !== all[j - 1].si) cuts.push(j);
    const groups = []; let i = 0;
    for (let g = 0; g < nG - 1; g++) {
      const T = Math.round(N * (g + 1) / nG), c = cuts.filter(j => j > i);
      if (!c.length) break;
      const j = c.reduce((b, x) => Math.abs(x - T) < Math.abs(b - T) ? x : b);
      groups.push({ ws: all.slice(i, j), cut: all[j - 1].si }); i = j;
    }
    groups.push({ ws: all.slice(i), cut: -1 });
    const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    let t0 = 0;
    spSegList[ls.id] = groups.map((g, n) => {
      const t1 = g.cut >= 0 ? S[g.cut][2] + 0.25 : Infinity, id = `${full.id}~${n + 1}`;
      spCache[id] = { d, words: g.ws };
      const seg = { id, vid: full.id, mp4: full.mp4, t0, t1, no: n + 1, title: `${fmt(t0)}–${t1 < 1e9 ? fmt(t1) : '結束'}` };
      t0 = t1; return seg;
    });
  }
  // 開始練習：用一般背單字的畫面（閃卡、①②③… 練習、結算都一樣），這一段的字當成一組（2026-12-16 使用者）
  function spLearn(v, ws, nx) {
    const seen = new Set(Object.values(load().learn || {}).flat());
    const ids = ws.map(x => x.w.id), newIds = ids.filter(id => !seen.has(id));
    const deck = (ws[0] && ws[0].w.deck) || 'jhh';
    const gr = { b: { all: true, jh: true, deck, les: `${v.les.name} 第 ${v.no} ${v.vid !== v.id ? '組' : '段'}`, n: 1, spName: v.vid !== v.id ? `${v.les.name}・影片第 ${v.no} 組` : `${v.les.name}・短片第 ${v.no} 段「${v.title}」` },
      g: 0, ids, newIds, isNew: newIds.length > 0, learned: !newIds.length, dueToday: false, done: false };
    // 用「單字」分頁同一課的第 N 組（同一份進度、同樣的完成標記）；字對不上或找不到，才用這一段的字自己組一組（2026-12-21 使用者）
    let dk = deck;
    for (const lv of (ownCat && ownCat.levels) || []) for (const b of lv.books || []) for (const x of b.lessons || []) if (v.les && x.id === v.les.id) dk = lv.deck || (lv.id === 'jh' ? 'jhh' : dk);   // 字庫看影片清單，不看字（國中翰林、康軒有同名的課）
    const go = async () => {
      if (spLearnBusy) return; spLearnBusy = true; setTimeout(() => { spLearnBusy = false; }, 4000);
      try { Speech.unlock(); } catch (e) { /* */ }
      let real = null;
      try {
        if (dkMate(dk).some(dkMiss) || !dkOK('new')) { toast('載入中…', 2500); await dkNeed([...dkWant('new'), ...dkMate(dk)]); if (!dkOK('new')) await loadDecks(); }   // RSM1226
        const g = v.les && v.les.les ? jhGroups(dk, plan()).filter(x => x.b.les === v.les.les)[v.no - 1] : null;
        const have = new Set(ids), same = g ? g.ids.filter(id => have.has(id)).length : 0;
        if (g && same >= 0.8 * Math.max(g.ids.length, ids.length)) real = g;
      } catch (e) { real = null; }
      play({ mode: 'all', groups: [real || gr], sp: { id: v.id, next: nx ? nx.id : '' } }, 0);
    };
    if (spEl) { spAfter = go; history.back(); } else go();
  }
  let spLearnBusy = false;   // 「開始練習」按兩下不要開兩次
  // 點一段：用原本的影片頁播（下面有可以點的導讀字幕、⛶ 全螢幕），影片和字幕中間多一排這段的字卡
  let spMode = null;
  async function spPlay(id, auto, tv) {
    const L = await spLessons();
    let segs = [];
    try { for (const ls of L) segs = segs.concat(await spLesSegs(ls)); } catch (e) { toast('讀不到這一段，等一下再試'); return; }
    const k = segs.findIndex(v => v.id === id), v = segs[k], nx = segs[k + 1];
    if (!v) return;
    let W;
    try { W = await spWords(id); } catch (e) { toast('讀不到這一段，等一下再試'); return; }
    spMode = { v, ws: W.words, nx, auto: !!auto, tv: !!tv };   // tv：今日任務「今天的影片跟讀」打開的（2026-12-21）
    const go = () => openVid(v.vid);
    if (spEl) { spAfter = go; history.back(); } else go();
  }
  // 「全螢幕」（標題那一行）：收起上面那些，影片放大；字卡和互動字幕留著（不是影片自己的全螢幕）；記住開關（2026-12-16 使用者）
  const SPFK = 'sp-full2';   // 預設是全螢幕（沒選過＝開）（2026-12-16 使用者）
  // 真的全螢幕要在「點一下」的那一刻要求（等影片載完再要求會被瀏覽器擋掉）；iPhone Safari 不支援，只收起上面那些（2026-12-16 使用者）
  function spFsReq() {
    if (localStorage.getItem(SPFK) === '0' || document.fullscreenElement) return;
    const de = document.documentElement, f = de.requestFullscreen || de.webkitRequestFullscreen;
    if (f) try { const r = f.call(de); if (r && r.catch) r.catch(() => { /* */ }); } catch (e) { /* */ }
  }
  function spFsExit() { try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); } catch (e) { /* */ } }
  function spFsSet(on, gesture) {
    document.body.classList.toggle('sp-full', on);
    const b = document.getElementById('spFs'); if (b) b.textContent = on ? '✕ 結束全螢幕' : '⛶ 全螢幕';
    if (on && gesture) spFsReq();
    if (!on) spFsExit();
  }
  function spFsBind() {
    const t = document.getElementById('cvTitle'); if (!t) return;
    t.insertAdjacentHTML('beforeend', '<button class="sp-fsb" id="spFs" type="button">⛶ 全螢幕</button>');
    document.getElementById('spFs').onclick = () => { const on = !document.body.classList.contains('sp-full'); localStorage.setItem(SPFK, on ? '1' : '0'); spFsSet(on, true);
      const al = () => {   // 換了版面：正在講的那一句重新貼齊字卡下面
        const el = document.querySelector('.cv-s.on'), w = document.getElementById('spW'), bx = document.getElementById('cvBox'), tt = document.getElementById('cvTitle');
        if (el && w && bx) window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - ((on ? 0 : tt.offsetHeight) + bx.offsetHeight + w.offsetHeight) - 2, behavior: 'instant' });
      };
      [120, 500, 1000].forEach(ms => setTimeout(al, ms)); };
    spFsSet(localStorage.getItem(SPFK) !== '0', false);
    // 標題這一行（有全螢幕按鈕）黏在最上面，影片播放、字幕捲動時也按得到（2026-12-16 使用者）
    const fit = () => { const tt = document.getElementById('cvTitle'); if (tt) document.body.style.setProperty('--spT', tt.offsetHeight + 'px'); };
    fit(); window.addEventListener('resize', fit);
  }
  // 字卡：點字卡跳到說這個字的地方；說到的時候亮起來（回傳每次播放時間更新要呼叫的函式）
  function spCards(sp) {
    const box = document.getElementById('spW'), ws = sp.ws;
    if (!box) return null;
    box.innerHTML = ws.map((x, i) => `<button class="sp-w" data-i="${i}"><b>${esc(x.w.w)}</b><span>${esc(kkS(x.w.w, x.w.kk))}</span><small>${esc(x.zh || x.w.zh)}</small><i data-say="${i}">🔊</i></button>`).join('');
    const cards = [...box.querySelectorAll('.sp-w')];
    box.onclick = e => {
      const s = e.target.closest('[data-say]');
      if (s) { e.stopPropagation(); try { player.pauseVideo(); } catch (err) { /* */ } sayW(ws[+s.dataset.say].w); return; }
      const c = e.target.closest('[data-i]');
      if (c) { try { player.seekTo(Math.max(0, ws[+c.dataset.i].t0 - 0.3), true); player.playVideo(); } catch (err) { /* */ } }
    };
    return t => cards.forEach((c, i) => {
      const on = t >= ws[i].t0 - 0.1 && t <= ws[i].t1;
      if (on && !c.classList.contains('on')) box.scrollTo({ left: c.offsetLeft - box.clientWidth / 2 + c.offsetWidth / 2, behavior: 'smooth' });
      c.classList.toggle('on', on);
    });
  }
  // 影片看完：和原本短片一樣蓋在影片上（開始練習這段單字／下一段／再看一次），3 秒沒選就自動開始
  function spEnd(sp, me) {
    if (sp.lm) return lmVidEnd(sp, me);   // 學習地圖的跟讀那一步
    if (me !== tok) return;
    { const fs = document.fullscreenElement || document.webkitFullscreenElement; if (fs) try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (err) { /* */ } }
    toast('跟讀完成 👏 接著練這一段的單字', 2000);
    return spLearn(sp.v, sp.ws, sp.nx);   // 直接導入單字同一組，不用再按（2026-12-21 使用者）
    const box = document.getElementById('cvEnd'); if (!box) return;
    const { v, ws, nx } = sp;
    const U = v.vid !== v.id ? '組' : '段';   // 完整版分組／短片分段
    box.innerHTML = `<button class="cv-end-main" data-e="learn">▶ 開始練習這${U}單字<small>第 ${v.no} ${U}・${ws.length} 個單字</small><small id="cvEndCd"></small></button>
      <div class="cv-end-row">${nx ? (U === '段' ? `<button data-e="next">⏭ 下一段<small>第 ${nx.no} 段 ${esc(nx.title)}</small></button>` : nx.les === v.les ? `<button data-e="next">⏭ 先不練，往下看<small>第 ${nx.no} 組</small></button>` : '') : ''}<button data-e="again">🔁 再看一次<small>${v.t0 > 0 ? '這一' + U + '從頭' : '從頭播'}</small></button></div>`;
    box.hidden = false;
    let cd = 3;
    const learn = box.querySelector('[data-e="learn"]');
    const tick = () => { const el = document.getElementById('cvEndCd'); if (me !== tok || box.hidden || !el || cd == null) return; if (cd <= 0) { learn.click(); return; } el.textContent = `${cd} 秒後自動開始`; cd--; setTimeout(tick, 1000); };
    tick();
    box.onclick = e => {
      const b = e.target.closest('[data-e]'); if (!b) return;
      cd = null; const a = b.dataset.e;
      const fs = document.fullscreenElement || document.webkitFullscreenElement;
      if (a !== 'again' && fs) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (err) { /* */ } }
      if (a === 'again') { box.hidden = true; sp.stopped = false; try { player.seekTo(v.t0 || 0, true); player.playVideo(); } catch (err) { /* */ } return; }
      if (a === 'next') { spFsReq(); return spPlay(nx.id); }
      spLearn(v, ws, nx);
    };
  }

  /* ---------- 📍 學習地圖（2026-12-21 使用者）：一課從頭帶到尾 ----------
     選字庫＋課次 → 照順序自動帶：跟讀第 1 段 → 單字第 1 組 → 跟讀第 2 段 → 單字第 2 組 … → 今日複習 → 這課的文法招式。
     有自製影片的課（單字術的國中翰林）才有跟讀；沒有影片的課只有單字組；沒有文法對照的字庫就沒有文法那一步。
     做完一步自動接下一步；可以點地圖上任何一步跳過去，做完那一步就回到最前面還沒做完的那一步。
     存檔（跟著代號同步，只加欄位）：st.lmap = { cur: { d, l, t }, L: { "字庫|課": { s: { 步驟: 完成時間 }, at: { k, si, i, sn, t }, fin, t } } }
       s＝做完的步驟（spk1/word1/…/rev/gram），at＝上次做到哪（步驟、練習第幾項、第幾個字、影片第幾句），fin＝整課完成的時間。
     整塊在這裡（lm 開頭）；外面只有幾個掛鉤：spEnd、openVid、play、loop、spkSetup、文法 Gram.open、sync.js mergeLmap */
  const LM_DECKS = { jhn: { gram: 'n' }, jhk: { gram: 'k' }, jhh: { gram: 'h' }, hsg: { gram: 'l' }, hsj: { hs: 1 }, hsa: { hs: 1 }, hsb: { hs: 1 }, hst: { hs: 1 }, hsv: { hs: 1 }, hsw: { hs: 1 } };   // HSMAP_20261225：翰林、三民甲、三民乙、東大技高   // 2026-12-22 加高中龍騰（文法照龍騰課次）   // 第一階段：國中翰林（有影片）、國中康軒；以後高中、托福照這個格式加
  let lmTimer = 0, lmLast = '', lmGramP = null;
  const lmKey = (d, l) => `${d}|${l}`;
  const lmSt = () => { const s = load(); s.lmap = s.lmap || {}; s.lmap.L = s.lmap.L || {}; return s; };
  const lmRec = (s, d, l) => (s.lmap.L[lmKey(d, l)] = s.lmap.L[lmKey(d, l)] || { s: {} });
  let lmLastK = null;   // NV1_20261226 剛做完哪一站：下一站從它後面找
  function lmMark(d, l, k, no) {   // no＝沒有真的做（今天沒有要複習的字）：打勾但不蓋章
    lmLastK = { d, l, k, t: Date.now() };   lmRvDueC = null;   // FX7_FIX_20261226
    const s = lmSt(), R = lmRec(s, d, l);
    if (!R.s[k]) R.s[k] = Date.now();
    if (R.at && R.at.k === k) delete R.at;
    if (R.atw && R.atw.k === k) delete R.atw;   // CRD1_20261226
    R.t = Date.now(); s.lmap.cur = (lmCrOg ? lkCur(s, lmCrOg.d, lmCrOg.l) : lkCur(s, d, l)); save(s);   // CRD1_20261226
    if (!no) lmStampMark();   // STAMP5_20261225：地圖做完任何一關就蓋今天的章（一天一個）
  }
  function lmClearAt(d, l) { const s = lmSt(), R = lmRec(s, d, l); if (R.at || R.atw) { delete R.at; delete R.atw; R.t = Date.now(); save(s); } }   // CRD1_20261226 atw 一起清
  function lmSetAt(d, l, at) {
    const s = lmSt(), R = lmRec(s, d, l);
    R.at = { ...at, t: Date.now() }; R.t = Date.now(); s.lmap.cur = (lmCrOg ? lkCur(s, lmCrOg.d, lmCrOg.l) : lkCur(s, d, l)); save(s);   // CRD1_20261226
  }
  // 課名 → 文法課次：「八上 第 5 課」→ [8, 0, 5]；七上第 1 課也包含 Starter／Get Ready（第 0 課）
  function lmGramIds(d, l) {
    if (LM_GRH[d + '|' + l] && window.Gram) return LM_GRH[d + '|' + l].filter(id => (Gram.MOVES || []).some(m => m.id === id));
    const v = (LM_DECKS[d] || {}).gram, M = String(l).match(/^(高?)([七八九一二三])([上下]) 第 (\d+) 課$/);
    if (!v || !M || !window.Gram) return [];
    const a = [M[1] ? '一二三'.indexOf(M[2]) + 10 : '七八九'.indexOf(M[2]) + 7, M[3] === '上' ? 0 : 1, +M[4]];   // 高一上 第 3 課 → [10, 0, 3]
    return (Gram.LIST || []).filter(x => x.id && x[v] && x[v][0] === a[0] && x[v][1] === a[1] && (x[v][2] === a[2] || (a[0] === 7 && a[1] === 0 && a[2] === 1 && x[v][2] === 0)))
      .filter(x => (Gram.MOVES || []).some(m => m.id === x.id)).map(x => x.id);
  }
  /*arc1223*/ // 小遊戲按鈕（2026-12-23）：單字分頁和「挑戰這一課」共用。o：{ title, deck, les, words 這一課的字, kinds: ['p' 丹爐, 'w' 御劍, 's' 飛劍] }
  //   只玩遊戲：不算進度、不動複習時鐘；最高分記在 gram.cgb（p|字庫|課、w|字庫|課、s|版本|課次）
  const AG = { p: ['🔥 丹爐合成', '英文對準中文丟下去', '#a8431f', '#ffe9d2'], w: ['🗡️ 御劍拼字', '聽聲音撞字母', '#1f8fbf', '#dff3fa'], s: ['⚔️ 飛劍彈彈', '打破這一課的文法', '#7a2c55', '#ffd9cf'] };
  const agStore = { get: () => load().gram, set: g => { const st = load(); st.gram = g; save(st); } };
  function agRow(el, o) {
    const ws = (o.words || []).filter(w => w && w.w && w.zh && !badW(w)), at = o.kinds.includes('s') && window.Gram && Gram.lesAt ? Gram.lesAt(o.deck, o.les) : null;
    const key = x => (x === 's' ? 's|' + at[0] + '|' + at[1].join('.') : x + '|' + o.deck + '|' + o.les), ks = o.kinds.filter(x => (x === 's' ? at : ws.length));
    const won = x => ((load().gram || {}).cgb || {})['c|' + x + '|' + o.chal], prize = x => (won(x) ? '✓ 過關了' : !(typeof Game !== 'undefined' && Game.addTk && Game.groupDone && !(Game.on && !Game.on())) ? '' : won('p') || won('s') ? '過關送 5,000 金幣' : '過關送 🎟️ 活動券');
    const bt = x => { const h = ((load().gram || {}).cgb || {})[key(x)] || 0, [n, t, c, b] = AG[x]; return `<button class="btn" data-ag="${x}" style="flex:1 1 150px;min-height:70px;border:3px solid ${c};border-radius:16px;background:${b};color:#2b1a14;font-weight:800;font-size:21px;line-height:1.3">${n}<span style="display:block;font-size:15px;font-weight:600">${h ? `最高 ${h.toLocaleString()} 分` : o.first || t}</span>${o.chal && prize(x) ? `<span style="display:block;font-size:15px;font-weight:700;color:#8a3b00">${prize(x)}</span>` : ''}</button>`; };
    el.innerHTML = ks.length ? `<p style="margin:14px 0 6px;font-weight:700">${esc(o.title)}</p><div style="display:flex;flex-wrap:wrap;gap:10px">${ks.map(bt).join('')}</div>` : '';
    const back = () => { if (el.isConnected) agRow(el, o); };
    el.querySelectorAll('[data-ag]').forEach(e => (e.onclick = async () => {
      Speech.unlock(); await lmGramLoad(); if (!window.Gram || !Gram.arcade) return toast('遊戲載入失敗，請檢查網路後再試一次');
      const x = e.dataset.ag, alive = () => e.isConnected && e.getClientRects().length > 0; let ok;
      if (x === 's') ok = await Gram.sword(at[0], at[1], { back, alive, store: agStore, chal: o.chal, say: s => { Speech.stop(); return Speech.say(s, 0.85); } });
      else { const by = new Map(ws.map(w => [String(w.w).toLowerCase(), w])), pool = optPool2(ws.slice(0, 40)).list; pool.forEach(w => { const q = String(w.w).toLowerCase(); if (!by.has(q)) by.set(q, w); });
        ok = await Gram.arcade(x === 'p' ? 'pill' : 'spell', { key: key(x), words: ws, pool, say: s => { const w = by.get(String(s).toLowerCase()); Speech.stop(); return w ? sayW(w) : Speech.say(s, 0.85); }, back, alive, store: agStore, chal: o.chal }); }
      if (ok === false && window.Arcade) toast('這一課適合玩的題目不夠，換一課試試'); }));
  }
  // 讀完一課的「挑戰這一課」（2026-12-23 使用者「每課讀完的時候鼓勵小朋友挑戰這個」）：LessonPlay.mount(空的 div, { deck, les, words })
  window.LessonPlay = { mount: async (el, o) => { const go = () => agRow(el, Object.assign({ title: '🏆 挑戰這一課', first: '來拿第一個紀錄', kinds: ['p', 's'], chal: o.deck + '|' + o.les }, o)); go(); if (!window.Gram) { await lmGramLoad(); if (el.isConnected && !document.getElementById('arcOv')) go(); } } };
  function lmGramLoad() {
    if (window.Gram) return Promise.resolve();
    if (!lmGramP) lmGramP = new Promise(res => { const sc = document.createElement('script'); sc.src = 'grammar.js?v=' + Date.now().toString(36).slice(0, -3); sc.onload = () => res(); sc.onerror = () => { lmGramP = null; res(); }; document.head.appendChild(sc); });   // 文法分頁也用這一個（只載一次）
    return lmGramP;
  }
  // ── 托福・小說版（tfn）──
  // GS1_20261225 番外短文頁 gs/（寫高中學測加強連續短文那串做的；使用者 12-25：讀故事上面切換「口說跟讀｜純聽讀」→ 背單字 → 這一段的閱讀測驗）
  const LM_GS = { 'tfn2_ch01|2': { l: 'tfn2_ch01', d: 2 } }, LM_GSH = { '高一上 第 1 課': 'b1_l01' };
  const lmGsSeg = (cid, no) => LM_GS[cid + '|' + no] || null;
  const lmGsMode = () => { try { return localStorage.getItem('lmGsMode') === 's' ? 's' : 'l'; } catch (e) { return 'l'; } };
  const lmGsSet = m => { try { localStorage.setItem('lmGsMode', m); } catch (e) { /* */ } };
  // class 有 tfn-rm：不會被上面「排好的字｜自己選字」的點擊接走
  const lmGsSw = () => { const m = lmGsMode(); return `<span class="tfn-mode tfn-rm gs-sw"><button type="button" data-gm="s" aria-pressed="${m === 's'}" class="${m === 's' ? 'on' : ''}">🎤 口說跟讀</button><button type="button" data-gm="l" aria-pressed="${m === 'l'}" class="${m === 'l' ? 'on' : ''}">🎧 純聽讀</button></span>`; };
  const lmGsUrl = (g, stn, sp) => `${OWN ? '' : 'https://wordshu.pages.dev/'}gs/index.html?l=${g.l}&d=${g.d}&st=${stn}${sp ? '&m=speak' : ''}`;
  // 托福地圖讀故事站按「＋生字」（使用者 12-25「就等於念10個字+這些字」）：原本 10 個字是第 1 組，加的字是「自選組」（不湊滿；滿 10 個開下一組），今天背；沒背完的明天接著背；背完一組就進複習
  //   存在這一課的記錄 R.xa[段] = [[字…], [字…]]；最後一組背完了，再加的字開新的一組。字庫找不到的字照舊（排進新單字或存在生字本）
  function lmXaAdd(d, l, no, x) {
    const lem = String(x.word || '').toLowerCase().trim(); if (!lem) return true;
    const T = lmTfnC[d], c = T && T.ch[lmTfnN(l)], sg = c && (c.segs || [])[no - 1]; if (!sg) return false;
    if ((sg.words || []).some(w => String(w).toLowerCase() === lem)) { toast(`「${lem}」本來就在這一段的 10 個字裡`); return true; }
    const A = allP(), w = A.find(y => y.deck === 'toefl' && y.w.toLowerCase() === lem) || A.find(y => y.w.toLowerCase() === lem);
    if (!w) return false;
    if (plan().seen.has(w.id)) { toast(`「${lem}」已經背過了，會照常複習`); return true; }
    const s = lmSt(), R = lmRec(s, d, l), xa = (R.xa = R.xa || {}), G = (xa[no] = xa[no] || []);
    if (G.some(g => g.includes(lem))) { toast(`「${lem}」已經加過了`); return true; }
    let j = G.length - 1; if (j < 0 || G[j].length >= 10 || R.s[`wx${no}_${j + 1}`] || (R.at && R.at.k === `wx${no}_${j + 1}`)) { G.push([]); j = G.length - 1; }
    G[j].push(lem); R.t = Date.now(); s.lmap.cur = lkCur(s, d, l); save(s);
    toast(`加入「${lem}」了：讀完背這一段的字，再背自選組 ${j + 1}`, 2200);
    return true;
  }
  const LM_TFN = { tfn: { dir: 'tfn', name: '托福進階1' }, tfn2: { dir: 'tfn2', name: '托福進階2' }, tfn3: { dir: 'tfn3', name: '托福普通版' } };   // 托福普通版《另一個林雨安》（2026-12-23）   // 托福進階1《最後一個字》、托福進階2《我還沒寫的自白書》（資料還沒放上去的那本不會出現）
  Object.keys(LM_TFN).forEach(k => (LM_DECKS[k] = { novel: 1 }));
  const lmTfnC = {}, lmTfnIx = {}, isTfn = d => !!LM_TFN[d];
  const lmTfnOn = () => OWN;
  const lmTfnN = l => +((/^第 (\d+) 章$/.exec(l || '') || [])[1] || 0);
  async function lmTfnIxLoad(d) {   // 只抓目錄：選單和課次清單用
    if (!lmTfnOn() || !LM_TFN[d]) return null;
    if (d in lmTfnIx) return lmTfnIx[d];
    try { const r = await fetch(`${LM_TFN[d].dir}/index.json`, { cache: 'no-cache' }); if (!r.ok) throw 0; const ix = await r.json(); lmTfnIx[d] = (ix.ch || []).length ? ix : null; } catch (e) { lmTfnIx[d] = null; }
    return lmTfnIx[d];
  }
  async function lmTfnLoad(d) {
    if (!lmTfnOn() || !LM_TFN[d]) return null;
    if (d in lmTfnC) return lmTfnC[d];
    const dir = LM_TFN[d].dir;
    try {
      const get = async u => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u); return r.json(); };
      const ix = await get(`${dir}/index.json`), ch = {};
      await Promise.all((ix.ch || []).map(async c => { try { ch[c.n] = await get(`${dir}/ch${String(c.n).padStart(2, '0')}.json`); } catch (e) { /* 還沒好的章先略過 */ } }));
      ix.ch = (ix.ch || []).filter(c => ch[c.n]);
      lmTfnC[d] = ix.ch.length ? { ix, ch } : null; lmTfnIx[d] = lmTfnC[d] ? ix : null;
    } catch (e) { lmTfnC[d] = null; }
    return lmTfnC[d];
  }
  function lmTfnGr(d, l, tag, ws) {   // 這一段的 10 個字：用托福字庫的同一個字（找不到再找別的字庫）
    const A = allP(), toe = new Map(A.filter(w => w.deck === 'toefl').map(w => [w.w.toLowerCase(), w.id])), any = new Map(A.map(w => [w.w.toLowerCase(), w.id])), p = plan();
    const ids = [...new Set(ws.map(w => { const k = String(w).toLowerCase(); return toe.get(k) || any.get(k); }).filter(Boolean))]; if (!ids.length) return null;
    const b = { all: true, deck: 'toefl', jh: true, les: `${LM_TFN[d].name}・${l}・${tag}`, n: 1, capx: 1 }, newIds = ids.filter(id => !p.seen.has(id));
    return { b, g: 0, ids, newIds, isNew: newIds.length > 0, learned: !newIds.length, dueToday: ids.some(id => p.dueIds.has(id)), done: false };
  }
  // 粗體字不在這一段的 words／more 裡：直接到托福字庫找（含 -s/-es/-ed/-ing/-ly 變化），找到就當「其他托福字」
  function lmTfnDeckW(byW, k) {
    const c = [k, k.replace(/s$/, ''), k.replace(/es$/, ''), k.replace(/ed$/, ''), k.replace(/d$/, ''), k.replace(/ing$/, ''), k.replace(/ing$/, 'e'), k.replace(/ied$/, 'y'), k.replace(/ies$/, 'y'), k.replace(/ly$/, ''), k.replace(/ily$/, 'y')];
    for (const x of c) { const w = byW.get(x); if (w) return [w.w, String(w.zh || '').split(/\n|；/)[0], 0]; }
    return null;
  }
  // 讀故事要幾分鐘：英文字數 ÷ 120（托福字多，讀慢一點）
  const lmTfnWc = sg => [].concat(sg.en || []).join(' ').replace(/\*\*/g, '').split(/\s+/).filter(Boolean).length;
  function lmTfnMin(c, steps) {
    try {
      const segs = c.segs || [], all = segs.reduce((a, sg) => a + lmTfnWc(sg), 0), core = segs.reduce((a, sg) => a + (sg.words || []).length, 0) || 1;
      steps.forEach(x => {
        if (x.t === 'read' && x.seg) x.min = Math.max(2, Math.round(lmTfnWc(x.seg) / 120));
        if (x.t === 'pick') x.min = Math.max(2, Math.round(all / 120 / Math.max(1, Math.ceil(core / 10))));
      });
    } catch (e) { /* */ }
    return steps;
  }
  async function lmTfnRoute(d, l) {
    const T = await lmTfnLoad(d), c = T && T.ch[lmTfnN(l)]; if (!c) throw new Error('tfn');
    { const R = (lmSt().lmap.L || {})[lmKey(d, l)]; if (R && R.pk && R.pk.on) return lmTfnMin(c, lmTfnPickRoute(d, l, R)); }
    const steps = [], R0 = (lmSt().lmap.L || {})[lmKey(d, l)] || { s: {} }, R0s = R0.s || {}, cid0 = `${LM_TFN[d].dir}_ch${String(lmTfnN(l)).padStart(2, '0')}`;
    (c.segs || []).forEach((sg, i) => {
      const gr = lmTfnGr(d, l, `第 ${i + 1} 段`, sg.words || []);
      steps.push({ k: 'rd' + (i + 1), t: 'read', seg: sg, no: i + 1, name: `讀故事第 ${i + 1} 段`, ic: '📕', sub: `${(sg.words || []).length} 個新字在裡面`, day: i + 1 });
      if (gr) steps.push({ k: 'word' + (i + 1), t: 'word', capx: 1, gr, name: `單字第 ${i + 1} 組`, ic: '📖', sub: `${gr.ids.length} 個字`, day: i + 1 });
      const gq = lmGsSeg(cid0, i + 1);   // 這一段有閱讀測驗（背完第 1 組就能做；這一段以前就走完的：選做）
      if (gq) steps.push({ k: 'gsq' + (i + 1), t: 'gsq', gs: gq, name: '閱讀測驗', ic: '📗', sub: '考這一段，2 題', day: i + 1, old: !!(R0.fin || R0s['rev' + (i + 1)]) });
      ((R0.xa || {})[i + 1] || []).forEach((ws, j) => { const gx = lmTfnGr(d, l, `第 ${i + 1} 段・自選組 ${j + 1}`, ws); if (gx) steps.push({ k: `wx${i + 1}_${j + 1}`, t: 'word', capx: 1, gr: gx, name: `自選組 ${j + 1}`, ic: '📖', sub: `${gx.ids.length} 個字`, day: i + 1, old: !!R0.fin }); });
      steps.push({ k: 'rev' + (i + 1), t: 'rev', name: '今日複習', ic: '🔁', day: i + 1 });
    });
    return lmTfnMin(c, steps);
  }
  // ── 自己選字 ──
  const lmTfnPk = R => { const pk = (R && R.pk) || {}; return { on: pk.on ? 1 : 0, w: pk.w || [], kn: pk.kn || [], p: pk.p || 0, rp: pk.rp || 0, end: pk.end ? 1 : 0 }; };
  function lmTfnPkSet(d, l, f) { const s = lmSt(), R = lmRec(s, d, l), pk = lmTfnPk(R); f(pk); R.pk = pk; R.t = Date.now(); s.lmap.cur = lkCur(s, d, l); save(s); return pk; }
  function lmTfnPickRoute(d, l, R) {
    const pk = lmTfnPk(R), steps = []; let i = 0;
    for (; ; i++) {
      const k = i + 1, b = pk.w.slice(10 * i, 10 * i + 10), marked = !!R.s['pr' + k];
      if (!marked) {   // 還在選的這一組
        if (!pk.end || b.length) steps.push({ k: 'pr' + k, t: 'pick', no: k, name: `讀故事・選第 ${k} 組字`, ic: '📕', sub: `已選 ${Math.min(10, b.length)}/10`, day: k });
        break;
      }
      const gr = lmTfnGr(d, l, `自選 ${k}`, b);
      steps.push({ k: 'pr' + k, t: 'pick', no: k, name: `讀故事・選第 ${k} 組字`, ic: '📕', sub: `${b.length} 個字`, day: k });
      if (gr) steps.push({ k: 'pw' + k, t: 'word', capx: 1, gr, name: `自選第 ${k} 組`, ic: '📖', sub: `${gr.ids.length} 個字`, day: k });
      steps.push({ k: 'revp' + k, t: 'rev', name: '今日複習', ic: '🔁', day: k });
    }
    return steps;
  }
  const lmTfnModeHtml = (d, l) => { const on = lmTfnPk((lmSt().lmap.L || {})[lmKey(d, l)]).on; return `<span class="tfn-mode" data-d="${d}" data-l="${esc(l)}"><button data-m="0" class="${on ? '' : 'on'}">排好的字</button><button data-m="1" class="${on ? 'on' : ''}">自己選字</button></span>`; };
  document.addEventListener('click', e => {
    const b = e.target.closest('.tfn-mode button'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const l = b.parentNode.dataset.l, d = b.parentNode.dataset.d, on = +b.dataset.m;
    lmTfnPkSet(d, l, pk => { pk.on = on; });
    toast(on ? '改成自己選字：讀故事時點粗體字，「＋ 要背」選滿 10 個就開始背' : '改成用排好的字（每段 10 個）', 3000);
    lmOpen(d, l);
  }, true);
  // 這一課有哪幾步（每次重算：影片、分組、文法都可能更新）
  async function lmRoute(d, l) {
    if (isTfn(d)) await loadDecks(); else if (!dkOK('map') || dkMate(d).some(dkMiss)) { loadDecks(); await dkNeed([...dkWant('map'), ...dkMate(d)]); if (dkMate(d).some(dkMiss) || !dkFit()) await loadDecks(); }   // RSM1226 先載這一課要的
    if (isTfn(d)) return lmTfnRoute(d, l);
    await lmGramLoad();
    const groups = jhGroups(d, plan()).filter(g => g.b.les === l);
    const jt = lmJT(d, l), nw = !!jt && !lmOldWay(load(), d, l), sid = jt ? jt.id : '';   // JHMAP_20261225：nw＝新路線
    let segs = [];
    if (d === 'jhh' && (OWN || (jt && jt.v)) && !(nw && !jt.v)) {
      try {
        const cat = await ownLoad();
        let ls = null;
        for (const lv of cat.levels || []) for (const b of lv.books || []) for (const x of b.lessons || []) if (x.les === l && (lv.deck || (lv.id === 'jh' ? 'jhh' : '')) === d) ls = x;
        if (ls && (spSegs(ls).length || spFullOf(ls))) segs = await spLesSegs(ls);
      } catch (e) { segs = []; }
    }
    if (nw && !jt.v) { const lw = jt.g.flatMap(x => x[1]); segs = Array.from({ length: jt.D }, (_, i) => ({ st: 1, sid, no: i + 1, les: lw })); }   // 沒有影片：用短文跟讀
    const steps = [], n = Math.max(groups.length, segs.length), per = lmPer(), gi = lmGramIds(d, l);   // per＝這一課分幾天走
    const pair = (i, day) => {
      if (segs[i]) steps.push({ k: 'spk' + (i + 1), t: 'spk', no: i + 1, seg: segs[i], name: `跟讀第 ${i + 1} 段`, ic: '🎤', day });
      if (groups[i]) steps.push({ k: 'word' + (i + 1), t: 'word', no: i + 1, gr: groups[i], name: `單字第 ${i + 1} 組`, ic: '📖', sub: `${groups[i].ids.length} 個字`, day });
    };
    const gName = id => ((Gram.MOVES || []).find(m => m.id === id) || {}).name || '';
    if (!per) {   // 一整課：照原來
      for (let i = 0; i < n; i++) pair(i, 1);
      steps.push({ k: 'rev', t: 'rev', name: '今日複習', ic: '🔁', day: 1 });
      if (gi.length) steps.push({ k: 'gram', t: 'gram', ids: gi, name: '文法招式', ic: '📜', sub: gi.length > 1 ? `${gi.length} 招` : '', day: 1 });
      return steps;
    }
    // 每天念 1/3 課（預設，一課 3 天）／2/3 課（2 天）／一整課（2026-12-21 使用者）；一天＝跟讀（加分）＋單字 → 今日複習 → 文法幾式（這課所有式平均分到每一天）
    const D = nw ? jt.D : Math.max(1, Math.min(n, per === 2 ? 2 : 3)), f = per === 2 ? 2 / 3 : 1 / 3, cut = (N, k) => k >= D ? N : Math.min(N, Math.round(N * f * k)), U = [];
    // GRAM6_20261224（使用者「一課的六天」）：國中文法平均分到前六段（課本字 3 段＋會考字 3 段），第 7 段本課測驗。沒有會考字的課（高中）照舊分在課本字那幾段
    const cdays = /^jh[hkn]$|^hsg$/.test(d) ? lmCapDays(d, l, D, plan()) : [], G = D + cdays.length, GR = lmRec(lmSt(), d, l);
    for (const id of gi) { const m = (Gram.MOVES || []).find(x => x.id === id), F = ((m || {}).forms || []).length; for (let i = 0; i < F; i++) U.push({ id, i, last: i === F - 1 }); }
    const gcut = k => /^hs/.test(d) && U.length < G ? Math.min(U.length, nw ? k : cut(U.length, k)) : G === D ? cut(U.length, k) : Math.round(U.length * k / G);   // 高中一課只有三、四式：一天一式，先放前面幾天
    // 以前分三天時打過勾的（gram1～3、更早的 gram）：那幾式都算練過，不用重練
    const lgU = new Set(); if (G !== D) for (let k = 1; k <= D; k++) if (GR.s.gram || GR.s['gram' + k]) for (const u of U.slice(cut(U.length, k - 1), cut(U.length, k))) lgU.add(u);
    const addGram = day => {   // 文法分式穿插（2026-12-21 使用者）：這課所有招的式照順序平均分到每一天；一招最後一式在哪天，那天接著做那招的總複習
      const us = U.slice(gcut(day - 1), gcut(day)); if (!us.length) return;
      const parts = [];
      for (const u of us) { let p = parts[parts.length - 1]; if (!p || p.id !== u.id) parts.push(p = { id: u.id, fs: [], rev: false }); p.fs.push(u.i); if (u.last) p.rev = true; if (lgU.has(u)) { (p.lg = p.lg || []).push(u.i); if (u.last) p.lgr = 1; } }
      const st = { k: (G === D ? 'gram' : 'gramd') + day, t: 'gram', ids: parts.map(p => p.id), parts, name: `文法 ${us.length} 式`, ic: '📜', sub: parts.map(p => gName(p.id) + (p.rev ? '＋總複習' : '')).join('、'), day };
      if (G !== D && (GR.fin ? day > D : (GR.pz || {})[day]) && !lmIsDone(GR, st)) st.old = true;   // 已經過關的段不會變回沒過
      steps.push(st);
    };
    // JHMAP_20261225 新路線：影片課的組沒變（word1～4），其他課是新的組（stw1～），以前的勾不會對到別的字；走完的課照樣算走完
    const gKey = g => (jt.v ? 'word' : 'stw') + (g.g + 1), wdA = nw && !jt.v && !!GR.fin && Object.keys(GR.s || {}).some(k => /^word\d+$/.test(k)), rqA = nw && !!(load().animd || {})[lmStCh(sid)];
    const gDay = g => { const x = Math.min(D, g.jd || D); return !GR.fin && (GR.pz || {})[x] && !(GR.s || {})[gKey(g)] ? D : x; };   // 這一組換到已經過關的那一天：留在最後一天背
    let mis = null, misD = 0;
    if (nw && jt.v && !GR.fin) {   // 別的版本以前分組不同：打過勾、其實還沒背到的字補在這裡，不會漏
      const sk = skipSet(), wOf = new Map(allP().map(w => [w.id, w.w])), ids = groups.filter(g => (GR.s || {})[gKey(g)]).flatMap(g => g.newIds).filter(id => !sk.has(wOf.get(id)));
      if (ids.length) { mis = { ...groups[0], b: { ...groups[0].b, spName: '補上漏掉的字' }, g: 90, ids, newIds: ids, isNew: true, learned: false }; misD = [1, 2, 3].find(x => x <= D && !(GR.pz || {})[x]) || D; }
    }
    for (let dI = 0; dI < D; dI++) {
      if (nw) {
        if (segs[dI]) steps.push({ k: 'spk' + (dI + 1), t: 'spk', no: dI + 1, seg: segs[dI], name: `跟讀第 ${dI + 1} 段`, ic: '🎤', day: dI + 1, old: !lmRe(GR) && !(GR.s || {})['spk' + (dI + 1)] && !!(GR.fin || (GR.pz || {})[dI + 1]) });
        for (const g of groups) if (gDay(g) === dI + 1) steps.push({ k: gKey(g), t: 'word', no: g.g + 1, gr: g, name: g.add ? '課本補充的字' : `單字第 ${g.g + 1} 組`, ic: '📖', sub: `${g.ids.length} 個字`, day: dI + 1, ...(g.add && (GR.fin || (GR.pz || {})[dI + 1]) && !(GR.s || {})[gKey(g)] ? { old: true } : {}), wd: !g.add && ( wdA || (jt.v && g.g > 2 && !g.newIds.length && (!!GR.fin || !!((GR.pz || {})[3] && GR.s && GR.s.word1 && GR.s.word2 && GR.s.word3)))) });
        if (mis && misD === dI + 1) steps.push({ k: 'wordm' + Math.min(...mis.ids), t: 'word', capx: 1, gr: mis, name: '補上漏掉的字', ic: '📖', sub: `${mis.ids.length} 個字`, day: dI + 1, old: !!(GR.pz || {})[dI + 1] });
      } else
      for (let i = cut(n, dI); i < cut(n, dI + 1); i++) pair(i, dI + 1);
      steps.push({ k: 'rev' + (dI + 1), t: 'rev', name: '今日複習', ic: '🔁', day: dI + 1 });
      addGram(dI + 1);
      if (nw) steps.push({ k: 'rq' + (dI + 1), t: 'rq', no: dI + 1, sid, name: '閱讀測驗', ic: '📗', sub: '考今天的短文', day: dI + 1, wd: rqA, old: !rqA && !lmRe(GR) && !(GR.s || {})['rq' + (dI + 1)] && !!(GR.fin || (GR.pz || {})[dI + 1]) });   // 以前就過關的段：選做，不會變回沒過
      // 會考加強：2026-12-23 起搬到 -4（見下面）
      const cx = false;
      if (cx) {
        const gr = lmCapGr(d, l, cx.slice(Math.round(3 * dI / D), Math.round(3 * (dI + 1) / D)).flat()), RR = lmRec(lmSt(), d, l);
        if (gr) steps.push({ k: 'cap' + (dI + 1), t: 'word', capx: 1, gr, name: '會考加強', ic: '🎯', sub: `${gr.ids.length} 個字`, day: dI + 1, old: !!(RR.fin || (RR.pz || {})[dI + 1]) });   // old：加這一站以前就念完的段，不變回未完成
      }
    }
    const aid = OWN && (d === 'jhh' ? lmAnimId(l) : d === 'hsg' ? lmHsAnimId(l) : '');
    if (aid && !nw) { const RR = lmRec(lmSt(), d, l); steps.push({ k: 'anim', t: 'anim', aid, name: '閱讀', ic: '📗', sub: '讀短文、答題', day: D, old: !!RR.fin }); }
    // -4 補充字（國中兩版）：段考考過 1～2 小組 → 會考加強 cap1～3（鍵和分法都跟以前一樣，只是換到 -4；扣掉這版課本教過的字）
    // -4 起補充字（國中兩版；使用者 12-23「會考字應該要自己一天」「對 那就變成六天」）：-4＝段考考過＋會考第 1 組，-5、-6＝會考第 2、3 組；跟「單字」頁同一份（lmCapDays）
    if (cdays.length) {
      const E = D + 1, RR = lmRec(lmSt(), d, l), old = !!RR.fin;
      steps.capE = E;   // 第一個補充字的段（地圖標題用）
      cdays.forEach(([, grs], i) => {
        const day = E + i, gsH = d === 'hsg' && i < 3 && LM_GSH[l], gOld = old || !!(RR.pz || {})[day];   // GS1：番外短文（龍騰 高一上 第 1 課先上）：讀故事 → 單字 → 閱讀測驗；以前就走完的天：選做
        if (gsH) steps.push({ k: 'gsr' + day, t: 'gsr', gs: { l: gsH, d: 4 + i }, name: '讀故事', ic: '📕', sub: '番外・第二十一名', day, old: gOld });
        for (const gr of grs) {
          const k = gr.b.deck === 'exs' ? 'capx' + (4 + grs.filter(x => x.b.deck === 'exs').indexOf(gr)) : 'cap' + gr.cn;
          steps.push({ k, t: 'word', capx: 1, gr, name: gr.b.deck === 'exs' ? '段考考過' : lmCxNm(d), ic: gr.b.deck === 'exs' ? '📝' : '🎯', sub: `${gr.ids.length} 個字`, day, old });   // 念完整課的人：補念
        }
        if (gsH) steps.push({ k: 'gsq' + day, t: 'gsq', gs: { l: gsH, d: 4 + i }, name: '閱讀測驗', ic: '📗', sub: '考今天的故事，2 題', day, old: gOld });
        steps.push({ k: 'rev' + day, t: 'rev', name: '今日複習', ic: '🔁', day, old });
        addGram(day);
      });
      // 文法進階（使用者 01:59「第四天文法部分變成是本來第五課-1 配的文法進階題」）：-4 練 -1 那天的招、-5 練 -2、-6 練 -3，各 3 題段考題（段考那串的 ExamMini，答錯有錯題教育）
      // 第 7 天「本課測驗」（使用者 01:59「第七天要安排本課測驗嗎」）：整課的字＋文法，約 20 題段考題；寶箱跟著移到最後一天。沒題目（或段考題還沒上線）就不放這些站
      const [xd, lk] = d === 'jhn' ? (LM_NX[l] || '|').split('|') : [d, lmExsKey(d, l)], M = await lmMini(), gOf = n => { const g = steps.find(x => x.t === 'gram' && x.day === n); return g ? (g.parts ? g.parts.map(p => p.id) : g.ids) : []; };
      if (M && lk) {
        const io = lmMiniIo(), mx = RR.mx || {}, keep = k => !!(mx[k] || RR.s[k]);   // 出現過（或做過）的站就一直留著，天數不會變
        const cnt = (k, o) => { const ck = d + '|' + l + '|' + k; if (_mxN.has(ck)) return _mxN.get(ck);
          const p = Promise.race([Promise.resolve().then(() => M.count({ ...o, io })), new Promise(r => setTimeout(() => r(0), 4000))]).catch(() => 0);
          _mxN.set(ck, p); p.then(n => { if (!n) _mxN.delete(ck); }); return p; };
        const xs = [];
        for (let i = 0; i < cdays.length; i++) {
          const day = E + i, gEnd = id => (steps.find(x => x.t === 'gram' && x.parts.some(p => p.id === id && p.rev)) || {}).day || 99, taught = gi.filter(id => gEnd(id) < day);   // GRAM6：只考前幾天已經教完的招；優先考昨天剛教完的
          const nw = i ? taught.filter(id => gEnd(id) === day - 1) : taught, mv = nw.length ? nw : gOf(i + 1).filter(id => taught.includes(id)).concat(taught).filter((x, j, a) => a.indexOf(x) === j); if (!mv.length) continue;
          xs.push({ k: 'gramx' + day, t: 'gramx', o: { deck: xd, les: lk, words: [], moves: mv, n: 3, fill: true }, name: '文法進階', ic: '📜', sub: '段考題 3 題', day, old: true, opt: 1, cap: 3 });   // 選做；fill：重做時用做過的題補
        }
        const allW = [...new Set(steps.filter(x => x.t === 'word' && x.gr).flatMap(x => x.gr.ids))].map(id => (allP().find(w => w.id === id) || {}).w).filter(Boolean);
        const o7 = { deck: xd, les: lk, words: allW, moves: [...new Set(steps.filter(x => x.t === 'gram').flatMap(x => x.parts ? x.parts.map(p => p.id) : x.ids))], n: 20, fill: true };
        const day7 = E + cdays.length, t7 = { k: 'test' + day7, t: 'gramx', o: o7, name: '本課測驗', ic: '🏅', sub: '段考題 20 題', day: day7, old, min: 15, need: d === 'jhn' ? 2 : 5 };
        xs.push(t7);
        const ns = await Promise.all(xs.map(x => Promise.resolve(cnt(x.k, x.o)).catch(() => 99).then(v => (v == null ? 99 : v))));
        let add = 0;
        xs.forEach((x, i) => {
          if (!keep(x.k) && ns[i] < (x.need || 1)) return;
          if (!mx[x.k]) { mx[x.k] = 1; add = 1; }
          if (ns[i] < 99) { x.sub = `段考題 ${Math.min(x.cap || 20, ns[i])} 題`; if (x.min) x.min = Math.max(3, Math.round(x.min * Math.min(x.cap || 20, ns[i]) / 20)); }   // 照實際題數；時間也照題數
          delete x.need; delete x.cap;
          if (x.k === t7.k) steps.push(x);
          else { const at = steps.findIndex(y => y.day === x.day && y.t === 'rev'); steps.splice(at < 0 ? steps.length : at, 0, x); }
        });
        if (add) { const s2 = lmSt(), R2 = lmRec(s2, d, l); R2.mx = { ...(R2.mx || {}), ...mx }; save(s2); }
      }
    }
    return steps;
  }
  // 國中翰林短文（動畫故事）：七上 1–6、七下 1–6、八上 1,2,4,5,6、八下 1–5、九上 1–6（單字術 /anim/h7a_l05，讀完 7 成以上記在 st.animd）
  const LM_ANIM = { '七上': [1, 2, 3, 4, 5, 6], '七下': [1, 2, 3, 4, 5, 6], '八上': [1, 2, 4, 5, 6], '八下': [1, 2, 3, 4, 5], '九上': [1, 2, 3, 4, 5, 6] };
  // 高中龍騰短文：高一上=b1 … 高三上=b5；課 l01、Review r01（單字術 /hs/b1_l01）
  function lmHsAnimId(l) {
    const M = String(l).match(/^高([一二三])([上下]) (?:第 (\d+) 課|Review (\d+))$/); if (!M) return '';
    const b = '一二三'.indexOf(M[1]) * 2 + (M[2] === '上' ? 1 : 2); if (b > 5) return '';
    return `ltshort_b${b}_${M[3] ? 'l' + String(M[3]).padStart(2, '0') : 'r' + String(M[4]).padStart(2, '0')}`;
  }
  function lmAnimId(l) {
    const M = String(l).match(/^([七八九])([上下]) 第 (\d+) 課$/); if (!M || !(LM_ANIM[M[1] + M[2]] || []).includes(+M[3])) return '';
    return `anim_h${'七八九'.indexOf(M[1]) + 7}${M[2] === '上' ? 'a' : 'b'}_l${String(M[3]).padStart(2, '0')}`;
  }
  // 會考加強：會考 1993 字 − 兩版課本都教的 − 國小字 = 981 字，照常見度分到 34 課、每課 3 段（字庫那邊整理，兩版共用）
  const LM_CAPX = {"七上 第 1 課":[["of","to","would","all","about","up","them","me","people","out"],["him","could","other","its","new","use","us","down","after"],["over","state","high","another","leave","let","seem","might","show","against"]],"七上 第 2 課":[["such","again","few","company","system","right","government","number","off","hold"],["next","room","fact","job","word","though","little","provide","away"],["power","end","among","law","meet","include","continue","least","president","information"]],"七上 第 3 課":[["social","follow","parent","create","public","level","add","office","person","war"],["history","result","himself","moment","offer","education","across","although","toward"],["able","consider","human","serve","sense","stay","nation","cut","college","course"]],"七上 第 4 課":[["local","yeah","suggest","control","care","former","major","themselves","role","effort"],["possible","leader","voice","whole","police","pull","return","less","decision"],["develop","road","difference","receive","value","international","building","action","full","model"]],"七上 第 5 課":[["society","position","especially","record","pick","space","form","support","event","center"],["couple","project","base","activity","court","produce","itself","phone","describe"],["patient","worker","movie","certain","personal","catch","step","attention","film","nearly"]],"七上 第 6 課":[["cause","century","culture","energy","realize","period","available","likely","term","single"],["population","current","fire","anyone","increase","myself","board","seek","officer"],["private","throw","goal","fill","focus","blood","upon","store","note","movement"]],"七下 第 1 課":[["natural","concern","similar","dead","shoot","artist","scene","central","beyond","protect"],["thought","pressure","accept","left","success","argue","amount","indicate","character"],["degree","herself","television","everybody","trade","lay","general","feeling","message","forward"]],"七下 第 2 課":[["section","skill","professor","operation","crime","compare","design","act","gun","station"],["discuss","truth","song","example","check","environment","rather","guess","hang"],["manager","final","memory","avoid","imagine","yourself","charge","traditional","direction","peace"]],"七下 第 3 課":[["pain","wide","measure","shake","weight","discover","production","affect","style","adult"],["edge","necessary","fear","sea","improve","method","somebody","magazine","purpose"],["exist","pattern","skin","owner","machine","gas","ahead","address","cancer","coach"]],"七下 第 4 課":[["beat","discussion","partner","positive","scientist","nor","score","vote","travel","debate"],["none","front","assume","wind","alone","customer","speech","university","forest"],["video","judge","opinion","safety","income","basic","strike","freedom","object","perfect"]],"七下 第 5 課":[["therefore","conversation","spirit","afternoon","am","department","beginning","sorry","complete","hole"],["stone","introduce","driver","spot","lack","ice","boat","distance","wood"],["truck","handle","tradition","village","refuse","gain","hide","gold","club","farm"]],"七下 第 6 課":[["independent","contract","crowd","express","guard","deliver","wild","flight","quick","earn"],["guest","sample","tiny","title","count","marry","path","principle","survive"],["lift","gather","limit","fit","insist","comment","responsible","regular","spread","ignore"]],"八上 第 1 課":[["anybody","review","speed","influence","female","youth","broad","suit","blow","shoe"],["hey","promise","bone","active","remind","victory","internet","negative","depend"],["direct","daily","fair","pair","hire","search","primary","progress","lady","damage"]],"八上 第 2 課":[["male","alive","football","theater","army","shut","extra","welcome","danger","rain"],["desire","respect","nod","leaf","engine","importance","metal","fat","disappear"],["enemy","soul","impossible","meaning","married","instrument","temperature","belong","advice","empty"]],"八上 第 3 課":[["novel","storm","mark","difficulty","bridge","accident","cash","beauty","unique","link"],["select","appreciate","hardly","file","duty","sheet","mix","slow","wake"],["ourselves","guide","snow","steal","blame","golf","crazy","branch","ancient","manner"]],"八上 第 4 課":[["silence","golden","motion","solve","fee","equal","hall","host","trust","ocean"],["mirror","complain","secret","rare","tank","anywhere","master","wing","beer"],["tear","doubt","hero","cloud","winner","pepper","aim","dish","everywhere","divide"]],"八上 第 5 課":[["upper","rush","employ","match","emphasize","proud","waste","mass","bomb","wheel"],["cable","narrow","cream","succeed","reject","talent","campus","plus","hi"],["passenger","knock","journalist","climate","childhood","emotion","universe","recover","factory","roof"]],"八上 第 6 課":[["diet","shout","silent","wedding","bother","desert","shall","double","sand","print"],["formal","album","arrange","lock","stream","sale","hello","potato","elect"],["ordinary","glad","iron","priest","inspire","kiss","symbol","bean","usual","anger"]],"八下 第 1 課":[["command","nervous","pray","tower","toy","coast","silver","flag","gentleman","corn"],["throat","dig","pan","poem","grandmother","stomach","mail","false","channel"],["tube","quit","speaker","advise","onion","highway","hip","valuable","minor","vacation"]],"八下 第 2 課":[["yell","distant","drama","sweep","ceiling","button","super","fence","furniture","string"],["electric","assistant","latter","chart","detect","salad","pause","valley","platform"],["god","sink","fault","confident","sudden","tongue","rub","entrance","net","deer"]],"八下 第 3 課":[["pollution","oven","pale","musician","ill","shelf","grandfather","gesture","custom","satisfy"],["pile","trace","meter","hunter","ski","painful","friendship","mall","humor"],["tent","asleep","menu","helicopter","curious","downtown","principal","cotton","yours","nut"]],"八下 第 4 課":[["wound","garage","brush","ease","shore","powder","admire","turkey","mouse","rope"],["chase","brick","painter","courage","slice","captain","tunnel","decrease","gentle"],["invent","interrupt","magic","physics","rent","pump","evil","pleased","secondary","midnight"]],"八下 第 5 課":[["curve","closet","greet","excuse","classical","confuse","airplane","swallow","trap","plain"],["burst","monster","bitter","forgive","basement","maximum","broadcast","curtain","wrist"],["railroad","peaceful","behave","alarm","intelligent","praise","apologize","thumb","horrible","pleasant"]],"八下 第 6 課":[["exit","altogether","needle","ankle","doll","jazz","hers","hug","punish","repair"],["generous","cancel","servant","chin","angel","toilet","precious","dawn","silly"],["pillow","fool","diamond","elder","genius","invitation","treasure","ours","carpet","sail"]],"九上 第 1 課":[["nest","steam","cage","shrimp","wolf","cartoon","bless","calm","ruin","exam"],["biology","whale","terrific","puzzle","mathematics","mechanic","dessert","waist","decorate"],["diary","soap","purse","liquid","bicycle","coin","upstairs","stove","alike","shark"]],"九上 第 2 課":[["instant","colorful","textbook","kingdom","robot","lightning","cure","hunger","regret","carrot"],["vendor","lid","dumb","calendar","beard","straw","chemistry","crowded","fantastic"],["cruel","grape","balloon","homework","prince","rubber","bucket","daddy","brave","zero"]],"九上 第 3 課":[["till","fog","diplomat","butterfly","overseas","clever","loser","worm","thief","locker"],["sailor","cowboy","rob","dragon","crab","vinegar","fancy","soda","goodness"],["geography","ink","backward","comic","sour","slim","dinosaur","excite","pronounce","subway"]],"九上 第 4 課":[["skinny","tub","theirs","strawberry","semester","downstairs","jam","ambulance","supper","absent"],["frighten","poison","omit","vocabulary","goodbye","lamb","triangle","mat","hop"],["flu","umbrella","mosquito","obey","aloud","skate","ma'am","foolish","recycle","ant"]],"九上 第 5 課":[["revise","bark","castle","microwave","printer","lick","advertisement","humble","bundle","princess"],["halloween","dial","kindergarten","cereal","scarf","pumpkin","cough","honesty","hammer"],["jealous","sore","nephew","freezing","flashlight","backpack","underwear","slender","necklace","blouse"]],"九上 第 6 課":[["lettuce","grandson","vest","rude","clap","deaf","barbecue","puppy","seafood"],["sincere","loaf","marvelous","chess","cabbage","eve","cafeteria","fry","metro","trousers"],["sneakers","energetic","embarrass","napkin","freezer","burger","glue","selfish","sleepy"]],"九下 第 1 課":[["niece","bathe","oneself","fashionable","surf","pardon","volleyball","bowling","china"],["pigeon","bill","thunder","softball","dolphin","scenery","frank","weekday","buffet","jog"],["lantern","railway","haircut","handkerchief","envy","dresser","granddaughter","minus","heater"]],"九下 第 2 課":[["dizzy","flute","beginner","greedy","trumpet","pajamas","pineapple","barber","spaghetti"],["alphabet","pollute","drugstore","fridge","magician","doughnut","donkey","mango","jeep","dryer"],["mommy","underline","armchair","humorous","careless","kitten","parrot","rectangle","snail"]],"九下 第 3 課":[["tofu","thirsty","humid","faucet","saucer","watermelon","hanger","liter","swan"],["stormy","ketchup","childish","skillful","crayon","dishonest","bookcase","naughty","foggy","teapot"],["childlike","swimsuit","brunch","cockroach","toothbrush","stairs","chubby","diligent","dumpling"]],"九下 第 4 課":[["stationery","panda","raincoat","kangaroo","housework","papaya","sneaky","considerate","talkative"],["cola","homesick","bye","stingy","tangerine","toothache","stomachache","queen","eagle","america"],["an","congratulation","kilometer","latest","ox","s","sports","woods","yourselves"]]};
  // 這一段的會考加強組：用字串對 allP()（大小寫不分），字庫記在會考（cap）；已經學過的字不算新字
  // 每課補充字分天（地圖 -4～-6 和「單字」頁共用同一份）：[['八上 第 5 課-4', [組…]], ['…-5', [組]], ['…-6', [組]]]
  // 會考加強照原本的三組（LM_CAPX 的三份，不重新分；扣掉這版課本教過的字），段考考過放 -4 最前面；D＝課本字分幾段
  function lmCapDays(d, l, D, P) {
    let cx = lmCx(d, l); if (!cx) return [];
    if (d === 'jhn' && LM_CAPN[l]) cx = cx.map((a, i) => (i === cx.length - 1 ? a.concat(LM_CAPN[l]) : a));
    const cut = new Set((d === 'hsg' ? null : LM_CAPCUT[d === 'jhh' ? 'h' : d === 'jhn' ? 'n' : 'k']) || []), out = [], first = [];
    const ex = (LM_EXS[lmExsKey(d, l)] || []).map(x => x[1]), nG = Math.ceil(ex.length / 10);
    for (let g = 0; g < nG; g++) { const gr = lmCapGr(d, l, ex.slice(Math.round(ex.length * g / nG), Math.round(ex.length * (g + 1) / nG)), 'exs', '段考考過', P); if (gr) first.push(gr); }
    cx.forEach((ws, i) => {
      const gr = lmCapGr(d, l, ws.filter(w => !cut.has(w)), d === 'hsg' ? 'ceec' : 'cap', lmCxNm(d), P); if (gr) gr.cn = i + 1;
      if (i === 0) { if (gr) first.push(gr); if (first.length) out.push(first); } else if (gr) out.push([gr]);
    });
    return out.map((grs, i) => { grs.forEach(gr => (gr.b.part = D + 1 + i)); return [`${l}-${D + 1 + i}`, grs]; });
  }
  let _miniP = null, _gxTok = 0;   // 段考小題 exam/mini.js（題目都在單字術 /exam/）
  const _mxN = new Map();   // 這一課各站可出幾題（開著網頁時記住，不用每站都重數）
  function lmMini() {
    if (window.ExamMini) return Promise.resolve(window.ExamMini);
    return _miniP || (_miniP = new Promise(ok => { const sc = document.createElement('script'); sc.src = (OWN ? '' : 'https://wordshu.pages.dev/') + 'exam/mini.js'; sc.charset = 'utf-8'; sc.onload = () => ok(window.ExamMini || null); sc.onerror = () => { sc.remove(); _miniP = null; ok(null); }; document.head.append(sc); setTimeout(() => { if (!window.ExamMini) _miniP = null; ok(window.ExamMini || null); }, 5000); }));
  }
  const lmMiniIo = () => { const GM = typeof Game !== 'undefined' ? Game : null; return { load, save, earn: (k, c) => GM && GM.earn ? GM.earn(k, c) || 0 : 0, coins: !!(GM && GM.earn && (!GM.on || GM.on())) }; };
  function lmCapGr(d, l, ws, dk, nm, P) {
    const idOf = P && P._idOf || dkLow(new Map(allP().map(w => [w.w.toLowerCase(), w.id]))), p = P || plan(); if (P) P._idOf = idOf;   // P：外面已經算好的 plan（單字頁一次算很多組）
    const ids = [...new Set(ws.map(w => idOf.get(String(w).toLowerCase())).filter(Boolean))]; if (!ids.length) return null;
    const b = { all: true, deck: dk || 'cap', jh: true, les: l + '・' + (nm || '會考加強'), n: 1, capx: 1, part: 4, cap: true }   // part 由地圖改成實際第幾段（4 或 5）
, newIds = ids.filter(id => !p.seen.has(id));
    return { b, g: 0, ids, newIds, isNew: newIds.length > 0, learned: !newIds.length, dueToday: ids.some(id => p.dueIds.has(id)), done: false };
  }
  // 一課分 3 段走（2026-12-21 使用者：固定 1/3 課，不給選；想多念就直接按「繼續念下一段」）
  const lmPer = () => 1;
  const lmPN = (l, n, D) => `${String(l).replace(/^(高[一二三]|[七八九])[上下] /, '')}-${n}/${D}`;   // 「第 5 課-1/3」
  // 跟讀＝加分站（2026-12-21 使用者）：可以跳過（R.sk），跳過照樣過關；過關只看單字、複習、文法
  const lmOpt = st => st.t === 'spk' || !!st.old;
  // 這一站在修煉什麼（照線上真的發的：單字＝字訣術點數、複習＝清心印、文法＝御字術（時態招另有御時碎片）、跟讀＝光陰沙、短文＝鑰匙拼圖）
  const LM_TENSE = ['g7a_ing', 'g7b_pres', 'g7b_past', 'g7b_irr', 'g8a_pastprog', 'g8a_will', 'g8b_used', 'g9a_perf'];
  function lmJue(st, done) {
    const GM = typeof Game !== 'undefined' ? Game : null; if (!(GM && GM.earn && (!GM.on || GM.on()))) return '';   // 一般版：不標
    const mv = st.t === 'gram' ? (st.parts ? st.parts.map(p => p.id) : st.ids || []) : [];
    const J = st.t === 'word' ? ['✒️', '字訣術'] : st.t === 'rev' ? ['🌸', '清心印'] : st.t === 'gram' ? ['📜', '御字術' + (mv.some(m => LM_TENSE.includes(String(m).split(':')[0])) ? '＋御時碎片' : '')]
      : st.t === 'spk' ? ['⌛', '光陰沙'] : st.t === 'anim' || st.t === 'rq' ? ['🧩', '鑰匙拼圖'] : null;
    return J ? `<span class="lm-j${done ? ' ok' : ''}">${J[0]} ${J[1]}${done ? ' ✓' : ''}</span>` : '';
  }
  // 複習站的「清心印」小牌子照實寫：那天真的拿到才打勾；今天沒有要複習的字就不寫
  function lmQxJue(R, st, done, none) {
    if (!done) return none ? '' : lmJue(st, false);
    const at = +R.s[st.k] || 0; return (load().qxd || {})[at ? ymd(new Date(at)) : ymd()] ? lmJue(st, true) : '';
  }
  const lmFinAll = (R, steps) => steps.every(st => lmOpt(st) || lmIsDone(R, st));
  const lmNext = (R, steps) => steps.find(st => !lmIsDone(R, st) && !(st.old && (/^(rq|spk|gsr|gsq)$/.test(st.t) || (st.gr && st.gr.add))) && !(lmOpt(st) && (R.sk || {})[st.k]));   // JHMAP_20261225：已過關那幾段新加的跟讀、閱讀測驗是選做，不拉回去
  // 今天的份走完了：前一天的每一步都做完、而且是今天做完的，還沒按「還想多走一段」→ 停下來（皮皮紮營）
  function lmStopDay(R, steps, nx) {
    if (!lmPer() || !nx || !(nx.day > 1) || R.more === ymd()) return false;
    const prev = steps.filter(x => x.day === nx.day - 1);
    if (!prev.length || !prev.every(x => lmOpt(x) || lmIsDone(R, x))) return false;
    const ts = prev.map(x => +R.s[x.k] || 0), last = Math.max(0, ...ts);
    return !!last && ymd(new Date(last)) === ymd();
  }
  // 剛走完、還沒恭喜過的那一段（最後一段走整課完成）
  function lmNewPart(R, steps) {
    const D = Math.max(1, ...steps.map(x => x.day || 1));
    if (R.fin) return 0;   // 2026-12-23 加了 -4：已經走完整課的人，前面的段都不再恭喜、不再送
    for (let n = 1; n < D; n++) if (!(R.pz || {})[n] && steps.filter(x => x.day === n).every(x => lmOpt(x) || lmIsDone(R, x))) return n;
    return 0;
  }
  // 每段第一次念完送 1 次特級天機寶鼎（極品拉霸）；一般版沒有遊戲，只有恭喜畫面
  function lmSup() { try { if (typeof Game !== 'undefined' && Game.addSup && (!Game.on || Game.on())) { Game.addSup(); return true; } } catch (e) { /* */ } return false; }
  function lmSpinBtn(f, d, l) {
    const b = f.querySelector('#lmSpin'); if (!b) return;
    b.onclick = () => { f.remove(); try { if (Game.openSpin) Game.openSpin(true); else if (Game.showSpin) { const bk = () => lmOpen(d, l); bk.lm = 1; Game.showSpin(bk, true); } } catch (e) { /* */ } };
  }
  // 連續挑戰：同一天接著念完下一段，第 2 段送 💰2,000、第 3 段起 💰3,000（每段只送一次；一般版沒有金幣）
  const lmCbAmt = n => (n >= 3 ? 3000 : 2000);
  const lmGameOn = () => { try { return typeof Game !== 'undefined' && Game.addCoins && Game.addSup && (!Game.on || Game.on()); } catch (e) { return false; } };
  function lmStreak(d, l, n) {
    const s = lmSt(), R = lmRec(s, d, l), pz = R.pz || {}, prev = pz[n - 1];
    if (n < 2 || !prev || ymd(new Date(prev)) !== ymd() || (R.cb || {})[n] || !lmGameOn()) return 0;
    R.cb = R.cb || {}; R.cb[n] = Date.now(); save(s);
    try { Game.addCoins(lmCbAmt(n)); } catch (e) { return 0; }
    return lmCbAmt(n);
  }
  // 下一段大約要做多少：幾個字、幾式文法、幾分鐘（10 個字約 6 分鐘、複習約 3 分鐘、一式文法約 1.5 分鐘）
  function lmPartInfo(steps, n) {
    const st = steps.filter(x => x.day === n);
    const w = st.filter(x => x.t === 'word').reduce((a, x) => a + ((x.gr || {}).ids || []).length, 0);
    const f = st.filter(x => x.t === 'gram').reduce((a, x) => a + (x.parts || []).reduce((b, p) => b + p.fs.length, 0), 0);
    return { w, f, min: Math.max(5, Math.round(st.filter(x => !x.old).reduce((a, x) => a + lmMin(x), 0))) };   // 跟地圖牌子同一個算法（2026-12-22）
  }
  // 一站大約幾分鐘：單字 0.6 分／字、複習 3 分、文法 1.5 分／式（加總複習 2 分）
  function lmMin(st) {
    if (st.min) return st.min;
    if (st.t === 'word') return ((st.gr || {}).ids || []).length * 0.6;
    if (st.t === 'read') return 3;
    if (st.t === 'pick') return 5;
    if (st.t === 'rev') return 3;
    if (st.t === 'spk') return 4;
    if (st.t === 'rq') return 3;
    if (st.t === 'anim') return 8;   // 短文：讀＋答題約 8 分鐘   // 跟讀一段約 4 分鐘
    if (st.t === 'gramx') return 4;
    if (st.t === 'gram') return st.parts ? st.parts.reduce((a, p) => a + p.fs.length * 1.5 + (p.rev ? 2 : 0), 0) : (st.ids || []).length * 6;
    return 0;
  }
  // 這一段的資訊，畫進地圖裡（2026-12-22 使用者：不要另外一張卡；時間放左上角，獎勵放終點）
  function lmInfo(d, l, R, steps, vd, D, dnA) {
    const vs = steps.filter(x => (x.day || 1) === vd), need = vs.filter(x => !lmOpt(x));
    const left = Math.round(vs.filter(x => !dnA[steps.indexOf(x)] && !x.old && !(x.t === 'spk' && (R.sk || {})[x.k])).reduce((a, x) => a + lmMin(x), 0)), all = need.every(x => dnA[steps.indexOf(x)]);
    const gm = lmGameOn(), last = vd === D, pz = (R.pz || {}), got = last ? !!R.fin : !!pz[vd];
    const prev = pz[vd - 1], cb = gm && vd > 1 && prev && ymd(new Date(prev)) === ymd() && !(R.cb || {})[vd] ? lmCbAmt(vd) : 0;
    const rw = got ? [] : [...(gm ? ['🎰 特級天機寶鼎 ×1'] : []), ...(last && gm ? ['🧰 寶箱'] : []), ...(cb ? [`⚡ 再送 💰${cb.toLocaleString()}`] : [])];
    return {
      time: `<div class="lm-time">${all ? '✓ 這段完成' : `⏱ 約 <b>${Math.max(1, left)}</b> 分鐘`}</div>`,
      rw, gift: top => rw.length ? `<button class="lm-gift" id="lmGift" style="top:${top}px" aria-label="完成這一段的獎勵"><span>🎁</span><small>${gm ? `🎰×1${last ? '＋🧰' : ''}${cb ? `<br>+💰${cb.toLocaleString()}` : ''}` : ''}</small></button>` : ''
    };
  }
  // 集印章（使用者 12-22 定案：走完學習地圖一段或做完今日任務都蓋章，一天最多一章；今日任務那邊由 compass.js 蓋，章用日期當鍵不會重複）：走完一段（含整課最後一段）算今天一天
  function lmStampMark() { try { if (window.Compass && Compass.mark) Compass.mark(); } catch (e) { /* */ } }
  function lmStampHtml() {
    const C = window.Compass; if (!C || !C.days) return '';
    let days = []; try { days = (C.days() || []).slice().sort(); } catch (e) { return ''; }
    const n = days.length, t = C.today ? C.today() : ymd(), today = days.includes(t);   // 章用台灣日期，人在國外也要對得起來
    const { k, card, need } = C.slot(n, lmGameOn());   // 這張卡蓋了幾格、第幾張卡（集滿 10 格後從新的一張開始）
    let seen = ''; try { seen = localStorage.getItem('lmStpSeen') || ''; } catch (e) { /* */ }
    const anim = today && seen !== t; if (anim) try { localStorage.setItem('lmStpSeen', t); } catch (e) { /* */ }
    const last = lmGameOn() && card === 1 ? '🧭' : '';
    let mp = null; try { mp = n && lmGameOn() && window.Manual ? Manual.piece(n) : null; if (mp && mp.done && !today) mp = Manual.info().done ? null : { k: 0, of: 'book' }; } catch (e) { /* */ }   // MANUAL20261225 羅盤之後：小卡改成殘片拼圖
    if (mp) return `<button class="lm-stp" id="lmStp" type="button" aria-label="秘笈殘片" style="display:flex;align-items:center;gap:6px;padding:4px 7px"><small>秘笈殘片<br><b>${mp.k}</b>/6</small><span style="display:block;width:32px;line-height:0">${Manual.puzzle(mp.of, mp.k)}</span></button>`;   // 第 1 張集滿＝傳物羅盤；一般版、第 2 張以後還沒定獎品：一般的章
    let h = '';
    for (let i = 1; i <= need; i++) {
      const on = i <= k, nx = i === k + 1 && !today;
      h += `<i class="lm-st${on ? ' on' : ''}${on && i === k && anim ? ' new' : ''}${nx ? ' nx' : ''}${i === need && last ? ' end' : ''}">${i === need && last ? `<em>${last}</em>` : ''}${on ? (i === need && last ? '' : '<b>到</b>') : i === need && last ? '' : i}</i>`;
    }
    return `<button class="lm-stp" id="lmStp" type="button" aria-label="集印章"><small>${card > 1 ? `第 ${card} 張・` : ''}集章 <b>${k}</b>/${need}</small><span${need === 6 ? ' style="grid-template-columns:repeat(3,auto)"' : ''}>${h}</span></button>`;
  }
  function lmStampInfo() {
    const C = window.Compass || {}, game = lmGameOn(), ds = (() => { try { return C.days() || []; } catch (e) { return []; } })(), n = ds.length, need = C.need || 5, todayOk = ds.includes(C.today ? C.today() : ymd());
    const w = document.createElement('div'); w.className = 'cnr-dlg';
    w.innerHTML = `<div class="cnr-dbox"><div class="cnr-dt">📅 集印章</div>
      <p style="margin:8px 0;line-height:1.6">${game && n >= need && C.ruleFull ? esc(C.ruleFull) + '，還會開一個寶箱。不用連續，漏掉也不會歸零。' : C.ruleText ? esc(C.ruleText) : '每天<b>做完學習地圖的任何一關</b>，或<b>今日任務的任何一組</b>，就蓋一個章。一天最多一個，不用連續，漏掉也不會歸零。'}</p>
      <p style="margin:8px 0;line-height:1.6">${game && n >= need ? (window.Manual && (Manual.full() || Manual.info().done) ? '📖 武功秘笈已經全部到齊了！' : '每個章得到一片殘片，6 片拼成一頁：先拼成 📖 <b>武功秘笈</b>的封面，之後拼裡面的每一頁。') : game ? `集滿 ${need} 個章，得到 🧭 <b>傳物羅盤</b>：放在儲物袋右上角，點一下就能送禮物給朋友。` : '每天蓋一個章，看看自己累積了幾天。'}</p>
      <p class="muted small" style="margin:6px 0 10px">目前累積 ${n} 天${!game ? '' : n >= need ? '・🧭 已經得到了！' : `・再 ${need - n} 天`}</p>
      ${todayOk ? '<p class="small" style="margin:0 0 10px;color:#2b8a3e;font-weight:700">✔ 今天的章蓋好了</p>' : ''}
      ${!todayOk && document.getElementById('lmGo') ? '<button class="btn primary big" style="width:100%;margin-bottom:8px" data-go>▶ 去走今天的一' + (game && n >= need ? '段' : '關') + '</button>' : ''}<button class="btn${todayOk ? ' primary' : ''}" style="width:100%" data-x>好</button></div>`;
    document.body.appendChild(w);
    w.onclick = e => { if (e.target.closest('[data-go]')) { w.remove(); const g = document.getElementById('lmGo'); if (g) g.click(); return; } if (e.target === w || e.target.closest('[data-x]')) w.remove(); };
  }
  function lmPartDone(d, l, n, steps) {
    const s = lmSt(), R = lmRec(s, d, l); R.pz = R.pz || {}; R.pz[n] = Date.now(); R.t = Date.now(); save(s); lmStampMark(); dayFull(true);
    const spin = lmSup(), bonus = lmStreak(d, l, n);
    lmOpen(d, l);
    setTimeout(() => lmPartPop(d, l, n, steps, { spin, bonus }), 400);
  }
  // 恭喜畫面：最大的按鈕是「⚔ 挑戰下一段」，皮皮加油；拉完天機寶鼎會回到這個畫面
  function lmPartPop(d, l, n, steps, o) {
    lmCssOn();
    const D = Math.max(1, ...steps.map(x => x.day || 1)), left = D - n, nx = lmPartInfo(steps, n + 1), gm = lmGameOn();
    const f = document.createElement('div'); f.className = 'lm-fin';
    f.innerHTML = `<div class="lm-fin-c lm-cheer"><div style="font-size:46px;line-height:1.1">🎉</div><h2>恭喜完成<br>${esc(lmPN(l, n, D))}</h2>
      <div class="lm-cells">${Array.from({ length: D }, (_, i) => `<i class="${i < n ? 'on' : i === n ? 'nx' : ''}">${i < n ? '✓' : i + 1}</i>`).join('')}<span>${lmChest(false).replace('width="64" height="54"', 'width="40" height="34"')}</span></div>
      <p class="lm-left">${left > 1 ? `再 <b>${left}</b> 段就開寶箱！` : '下一段念完就開寶箱！'}</p>
      ${o.bonus ? `<div class="lm-cb">⚡ 連續挑戰成功！<b>💰 +${o.bonus.toLocaleString()}</b></div>` : ''}
      ${o.spin && !o.spun ? `<button class="lm-more lm-spinb" id="lmSpin">🎰 拉 1 次特級天機寶鼎</button>` : ''}
      <div class="lm-chl"><div class="lm-pipc">${LM_PIP}<span>你可以的！</span></div>
        <button class="lm-go lm-chal" id="lmNextP">⚔ 挑戰 ${esc(lmPN(l, n + 1, D))}<small>${nx.w ? `${nx.w} 個字` : ''}${nx.f ? `${nx.w ? '・' : ''}${nx.f} 式文法` : ''}・約 ${nx.min} 分鐘</small></button></div>
      ${gm && !(lmRec(lmSt(), d, l).cb || {})[n + 1] ? `<p class="lm-cbn">⚡ 今天接著完成，再送 <b>💰 ${lmCbAmt(n + 1).toLocaleString()}</b></p>` : ''}
      <button class="lm-rest2" id="lmRestP">今天先休息</button></div>`;
    document.body.appendChild(f);
    try { spkCoinSnd(true); } catch (e) { /* */ }
    f.querySelector('#lmNextP').onclick = () => { f.remove(); lmGo(d, l); };
    f.querySelector('#lmRestP').onclick = () => f.remove();
    const sb = f.querySelector('#lmSpin');
    if (sb) sb.onclick = () => {
      const again = () => lmPartPop(d, l, n, steps, { ...o, bonus: 0, spun: 1 });
      try {
        if (Game.openSpin) {   // 單字術：天機寶鼎蓋在上面，關掉就回到這個畫面
          f.remove(); Game.openSpin(true);
          const t = setInterval(() => { const x = document.getElementById('cxSpin'); if (!x || x.hidden) { clearInterval(t); again(); } }, 400);
        } else if (Game.showSpin) { f.remove(); const bk = () => { lmOpen(d, l); setTimeout(again, 500); }; bk.lm = 1; Game.showSpin(bk, true); }
      } catch (e) { /* */ }
    };
  }
  // 幾天沒來這一課（有走過才算；同一天 0）
  const lmAway = R => { const t = R && R.t; if (!t || !Object.keys(R.s || {}).length) return 0; return Math.round((new Date(ymd()) - new Date(ymd(new Date(t)))) / 86400000); };
  // 今天到期、還沒做完的複習組（不含第一天：新單字、今天剛背的）
  const LM_RV_MAX = 3;   // 地圖的「今日複習」：今天複習完幾組就過（待補很多時不用一次補完，2026-12-22）
  // 還可以多複習幾組：到期還沒做的＋被每天上限排到之後的
  const lmRvLeft = () => { try { const { p, gs } = lmRevGroups(); return gs.filter(g => !g.done).length + ((p.cap || {}).n || 0); } catch (e) { return 0; } };
  function lmRvMoreHtml(R, steps) {
    const t = ymd(), ok = steps.some(x => x.t === 'rev' && R.s[x.k] && ymd(new Date(R.s[x.k])) === t);
    const n = ok ? lmRvLeft() : 0;
    return n ? `<button class="lm-rvmore" id="lmRvMore">＋ 再多複習一組<small>（還有 ${n} 組）</small></button>` : '';
  }
  function lmRvMore(d, l) {
    let { p, gs } = lmRevGroups(), left = gs.filter(g => !g.done);
    if (!left.length && (p.cap || {}).n) {   // 都是排到之後的：跟今日任務一樣，今天上限 +1
      const s = load(), t = ymd(), m = Array.isArray(s.rvmore) && s.rvmore[0] === t ? +s.rvmore[1] || 0 : 0;
      s.rvmore = [t, m + 1]; save(s); if (window.Sync && Sync.pushSoon) Sync.pushSoon();
      ({ p, gs } = lmRevGroups()); left = gs.filter(g => !g.done);
    }
    if (!left.length) { toast('今天的複習都做完了 👏', 2500); lmOpen(d, l); return; }
    try { Speech.unlock(); } catch (e) { /* */ }
    p.groups = [left[0]]; p.lm = { d, l, k: 'revx' }; p.i0 = 0;
    play(p, 0);
  }
  const lmRevGroups = () => { const p = plan(); return { p, gs: p.groups.filter(g => !g.b.fresh && g.b.stage !== 1) }; };
  // 地圖文法分式：這幾式都練過（地圖記在 R.gf），或那一招已經練熟；有總複習的要練熟才算
  const lmGHas = (R, p, i) => !!((R.gf || {})[p.id + ':' + i] || (p.lg || []).includes(i));   // GRAM6：lg＝以前分三天時已經打勾的式
  const lmGPartDone = (R, p) => lmGramDone([p.id]) || ((!p.rev || !!p.lgr) && p.fs.every(i => lmGHas(R, p, i)));
  const lmGramDone = ids => { const g = load().gram || {}, m = g.m || {}; return ids.every(id => (m[id] || {}).ok); };   // 練熟（總複習過關）才算
  // FX7_REV_20261226 「今日複習」的勾只算那一天：還沒過關的段（沒有 pz、整課沒 fin）隔天打開，今天又有到期的複習 → 這一站算沒做；存的勾不動
  let lmRvDueC = null;
  const lmRvDue = () => { if (lmRvDueC === null) { let v = false; try { const { gs } = lmRevGroups(), left = gs.filter(g => !g.done).length; v = !!left && Math.min(LM_RV_MAX, gs.length) - (gs.length - left) > 0; } catch (e) { v = false; } lmRvDueC = v; setTimeout(() => { lmRvDueC = null; }, 0); } return lmRvDueC; };   // FX7_REV_20261226 跟 lmRun 的 rev 同一個算法（need > 0）；同一次畫地圖只算一次
  const lmRvOld = (R, st) => st.t === 'rev' && !!R.s[st.k] && !R.fin && !(R.pz || {})[st.day || 1] && ymd(new Date(+R.s[st.k])) !== ymd() && lmRvDue();   // FX7_REV_20261226
  function lmIsDone(R, st) {
    if (lmRvOld(R, st)) return false;   // FX7_REV_20261226
    if (R.s[st.k] || (st.wd && !lmRe(R))) return true;
    if (st.t === 'anim') { try { return !!(load().animd || {})[st.aid] || !!(R.sk || {})[st.k]; } catch (e) { return false; } }
    if (st.t === 'gram' && st.parts) return st.parts.every(p => lmGPartDone(R, p));
    if (st.t === 'gram') return lmGramDone(st.ids);   // 文法：之前在文法頁練完過也算
    return false;
  }
  // 位置說明（地圖上「繼續」按鈕的小字）
  function lmAtText(st, at) {
    if (!at || at.k !== st.k) return '';
    if (st.t === 'spk' && at.sn != null) return `從第 ${at.sn + 1} 句接著念`;
    if ((st.t === 'word' || st.t === 'rev') && at.si != null) return `從第 ${'①②③④⑤⑥⑦⑧⑨'[at.si] || at.si + 1} 項${at.i ? `第 ${at.i + 1} 個字` : ''}接著做`;
    return '';
  }
  /* 記住做到哪裡：每 2 秒看一下現在的畫面（哪一步、練習第幾項、第幾個字、影片第幾句），有變才存 */
  function lmWatch(d, l, k) {
    clearInterval(lmTimer); lmLast = '';
    lmTimer = setInterval(() => {
      let at = null;
      if (run && run.p && run.p.lm && run.p.lm.k === k) at = { k, si: run.si || 0, i: run.i || 0 };
      else if (spMode && spMode.lm && spMode.lm.k === k && document.getElementById('cvSents')) { const el = document.querySelector('#cvSents .cv-s.on'); if (!el) return; at = { k, sn: +el.dataset.i }; }   // 還沒開始念：不要把記住的句子洗成 0
      else if (/^gram/.test(k) && document.getElementById('lmGramHd')) at = { k };
      if (!at) { clearInterval(lmTimer); return; }   // 離開這一步了
      const j = JSON.stringify(at);
      if (j !== lmLast) { lmLast = j; lmSetAt(d, l, at); }
    }, 2000);
  }
  // 文法站：招式列表出來後自動開始練（清心印的恭喜畫面還開著就等「收下清心印」）；有練過的式就從第一個還沒練的式接著（2026-12-21 使用者）
  let lmGA = 0;
  function lmGramAuto(el) {
    clearInterval(lmGA); let idle = 0;
    lmGA = setInterval(() => {
      if (!el.isConnected) return clearInterval(lmGA);
      if (document.querySelector('.qx-ok')) { idle = 0; return; }
      const st = el.querySelector('#grStart');
      if (!st) { if (++idle > 12) clearInterval(lmGA); return; }   // 不是列表（例如直接接著練）：不管
      clearInterval(lmGA);
      const fm = [...el.querySelectorAll('[data-f]')], left = fm.find(b => !b.querySelector('.gr-ok'));
      const b = left && fm.some(x => x.querySelector('.gr-ok')) ? left : st;
      b.classList.add('cnr-glow');
      setTimeout(() => { if (el.isConnected && b.isConnected) b.click(); }, 1500);
    }, 300);
  }
  /* ---------- JHMAP_20261225 短文跟讀、每天的閱讀測驗 ----------
     一課一份 anim/map/<k7a_l01>.json（放在單字術，另外兩個網站也讀這一份）：
     { t 英文題目, tz 中文題目, b 每一天從第幾段開始, s [[段, 開始秒, 結束秒, 英文]], z {段: 中文}, im [[秒, 圖]], w {字面: [單字, 中文]}, q [[第幾天, 英題, 英選項, 中題, 中選項, 答案, 英解, 中解, 原題號（-1＝新補的，不給金幣）]] } */
  const LM_HOST = OWN ? '' : 'https://wordshu.pages.dev/';
  const lmStC = {};
  function lmStLoad(id) {
    if (!lmStC[id]) lmStC[id] = fetch(`${LM_HOST}${lmStDir(id)}/map/${id}.json`).then(r => { if (!r.ok) throw new Error('net'); return r.json(); }).catch(e => { delete lmStC[id]; throw e; });
    return lmStC[id];
  }
  // 這一天的短文 → 口說跟讀那一頁（openVid）吃的格式：朗讀檔當影片播，上面蓋插圖
  async function lmStSeg(st, l) {
    const S = st.seg, X = await lmStLoad(S.sid), D = X.b.length - 1, a = X.b[S.no - 1], b = X.b[S.no];
    const byW = new Map(allP().map(w => [w.w.toLowerCase(), w])), les = new Set(S.les), words = {}, forms = {};
    const tok = t => t.toLowerCase().replace(/’/g, "'").match(/[a-z][a-z'-]*/g) || [];
    for (const f in X.w) { const [w, zh] = X.w[f], k = w.toLowerCase(), p = byW.get(k) || {}; if (/ /.test(f)) continue; forms[f] = k; words[k] = { w, zh: p.zh || zh, kk: p.kk || '', pos: p.pos || '', r: 0 }; }
    for (const s of X.s) for (const t of tok(s[3])) { if (forms[t] || words[t]) continue; const p = byW.get(t) || byW.get(t.replace(/'s$/, '')) || byW.get(t.replace(/s$/, '')) || byW.get(t.replace(/es$/, '')) || byW.get(t.replace(/ed$/, '')) || byW.get(t.replace(/d$/, '')) || byW.get(t.replace(/ing$/, '')) || byW.get(t.replace(/ing$/, 'e')); if (p) { forms[t] = p.w.toLowerCase(); words[p.w.toLowerCase()] = { w: p.w, zh: p.zh, kk: p.kk || '', pos: p.pos || '', r: 0 }; } }
    let lp = 0;
    const sents = X.s.map((s, i) => { const z = s[0] !== lp ? X.z[s[0]] || '' : ''; lp = s[0]; return [i, s[1], s[2], s[3], z, [], []]; });   // 中文是一段一段的：放在那一段的第一句下面
    const mine = X.s.filter(s => s[0] >= a && s[0] < b), nx = X.s.find(s => s[0] >= b), vid = 'st_' + S.sid;
    const ws = [], got = new Set();
    for (const s of mine) { const low = ' ' + tok(s[3]).join(' ') + ' ', fs = tok(s[3]).map(t => forms[t] || t);
      for (const w of les) if (!got.has(w) && byW.has(w) && (fs.includes(w) || low.includes(' ' + tok(w).join(' ') + ' '))) { got.add(w); ws.push({ w: byW.get(w), zh: '', t0: s[1], t1: s[2] }); } }
    OWNMP4[vid] = `https://wordshu.pages.dev/${lmStDir(S.sid)}/audio/${lmStCh(S.sid)}.mp3`;
    return { ws, d: { id: vid, yt: vid, title: X.tz, sents, forms, words, les: [...les], im: X.im.map(x => [x[0], `https://wordshu.pages.dev/${lmStDir(S.sid)}/img/${x[1]}`]) },
      v: { id: vid + '~' + S.no, vid, no: S.no, title: X.tz, st: 1, pm: D, ri: mine.length ? [X.s.indexOf(mine[0]), X.s.indexOf(mine[mine.length - 1])] : null,   /* FX7_TDP1_20261226 */ t0: S.no > 1 && mine[0] ? Math.max(0, mine[0][1] - 0.4) : 0, t1: nx ? nx[1] - 0.3 : Infinity, les: { id: S.sid, name: l, les: l } } };
  }
  // 插圖跟著朗讀換
  function lmStImg(d, sp, me) {
    const box = document.getElementById('cvBox'); if (!box || !d.im || !d.im.length) return;
    const im = document.createElement('img'); im.className = 'st-im'; im.alt = '';
    im.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:calc(100% - 46px);object-fit:contain;background:#000;z-index:1;pointer-events:none';
    box.insertBefore(im, box.children[1] || null);
    let n = -1; const up = () => {
      if (me !== tok || !im.isConnected) return clearInterval(T);
      let t = sp.v.t0 || 0; try { if (player && player.getCurrentTime) t = Math.max(t, player.getCurrentTime() || 0); } catch (e) { /* */ }
      let k = 0; d.im.forEach((x, i) => { if (x[0] <= t + 0.05) k = i; });
      if (k !== n) { n = k; im.src = d.im[k][1]; }
    };
    const T = setInterval(up, 300); up();
  }
  // 閱讀測驗的答案、金幣：和「閱讀」分頁那一頁同一份（novelqp、novelq、animd），同一題兩邊只給一次
  function lmRqAns(ch, q, ok) {
    const st = load(), P = st.novelqp = st.novelqp || {}, o = P[ch] = P[ch] || { page: 0, ans: {} }, key = `novelq:${ch}:${q}`; o.ans = o.ans || {};
    const first = !(q in o.ans); if (first) o.ans[q] = ok ? 1 : 0;
    st.novelq = st.novelq || {}; let got = 0;
    if (ok && first) {
      if (!(st.nqp = st.nqp || {})[key] && !st.novelq[key]) st.nqp[key] = ymd();   // 修練點
      save(st);
      const GM = typeof Game !== 'undefined' ? Game : null;
      if (!st.novelq[key] && GM && GM.earn && (!GM.on || GM.on())) {
        got = GM.earn(key, 5000) || 0;
        if (got) {
          const s2 = load(); s2.novelq = s2.novelq || {}; s2.novelq[key] = { d: ymd(), n: got }; s2.nqs = (+s2.nqs || 0) + 1; s2.nqs_t = Date.now();
          if (s2.nqs >= 20 && GM.addSh) { let lu = 0; try { lu = (JSON.parse(localStorage.getItem('jhvocab-game:rpg') || '{}') || {}).lu || 0; } catch (e) { /* */ }
            const T = lu ? ['xf', 'zf', 'rbd'] : ['xt', 'xf', 'zf', 'rbd']; s2.nqs = 0; save(s2); GM.addSh(T[Math.floor(Math.random() * T.length)]); } else save(s2);
        }
      }
    } else save(st);
    return got;
  }
  function lmRqDone(ch, n) {   // 整篇的題目都答過、第一次就對 7 成以上：跟「閱讀」分頁一樣算讀完一篇（每 2 篇送 1 片鑰匙拼圖）
    const st = load(), a = ((st.novelqp || {})[ch] || {}).ans || {}; st.animd = st.animd || {};
    if (st.animd[ch]) return 0;
    let r = 0; for (let i = 0; i < n; i++) { if (!(i in a) && !(st.novelq || {})[`novelq:${ch}:${i}`]) return 0; if (a[i] || (st.novelq || {})[`novelq:${ch}:${i}`]) r++; }
    if (r / n < 0.7) return 0;
    st.animd[ch] = ymd(); save(st);
    try { if (Object.keys(st.animd).length % 2 === 0 && typeof Game !== 'undefined' && Game.addKp && (!Game.on || Game.on())) { Game.addKp(); return 1; } } catch (e) { /* */ }
    return 0;
  }
  const RQ_CSS = `.rq{display:grid;gap:14px;max-width:1080px;margin:0 auto;width:100%}
.rq-p,.rq-c{background:#fffdf7;border:2px solid #f1e3c6;border-radius:18px;padding:14px 18px;color:#2b2b2b}
.rq-p p{margin:0 0 12px;font-size:20px;line-height:1.75}.rq-p p small{display:none;font-size:17px;line-height:1.7;color:#5f6b7a;margin-top:2px}.rq.zh .rq-p p small{display:block}
.rq-h{display:flex;align-items:center;gap:8px;margin:0 0 8px}.rq-h b{font-size:18px;color:#7a4b12;flex:1;min-width:0}.rq-h button{font:inherit;font-size:16px;font-weight:700;border:2px solid #ffd8a8;background:#fff;color:#a0611c;border-radius:12px;padding:8px 14px;min-height:44px;cursor:pointer;white-space:nowrap}.rq-h button[aria-pressed="true"]{background:#ff922b;border-color:#ff922b;color:#fff}
.rq-c{background:#fff}.rq-n{font-size:16px;font-weight:700;color:#8a6d4b}.rq-q{font-size:21px;font-weight:700;line-height:1.5;margin:4px 0 12px}
.rq-o{display:grid;gap:10px}.rq-o button{display:flex;gap:10px;text-align:left;font:inherit;font-size:19px;line-height:1.45;padding:12px 14px;min-height:52px;border:2px solid #dbe1ea;border-radius:14px;background:#fff;color:#1f2430;cursor:pointer}.rq-o button b{color:#8a94a6}
.rq-o button.ok{border-color:#2f9e44;background:#ebfbee}.rq-o button.no{border-color:#e03131;background:#fff5f5}.rq-o button[disabled]{cursor:default;opacity:1;color:#1f2430}
.rq-w{margin:12px 0 0;padding:12px 14px;border-radius:14px;background:#f1f3f5;font-size:18px;line-height:1.65}.rq-w b{display:block;font-size:20px}.rq-w small{display:block;font-size:17px;color:#4b5563;margin-top:4px}
.rq-c .btn.big{width:100%;margin-top:14px;font-size:20px;min-height:54px}
@media (min-width:900px){.rq{grid-template-columns:1.15fr 1fr;align-items:start}.rq-p{position:sticky;top:64px;max-height:calc(100vh - 90px);overflow:auto}}
@media (max-width:480px){.rq-p,.rq-c{padding:12px 14px}.rq-p p{font-size:19px}}
.rq-p p{font-size:23px}.rq-q{font-size:23px}.rq-o button{font-size:21px}.rq-h b{font-size:20px}@media (max-width:480px){.rq-p p{font-size:21px}.rq-q{font-size:22px}.rq-o button{font-size:20px}}   /* RQSEG_20261225 字放大 */`;
  async function lmRqRun(d, l, st) {
    stopRun(); const me = tok;   // 還在讀的時候就去做別的：不要蓋掉那個畫面
    let X; try { X = await lmStLoad(st.sid); } catch (e) { if (me !== tok) return; toast('讀不到短文，請檢查網路後再試一次'); return lmOpen(d, l); }
    if (me !== tok) return;
    if (depth === 1) { history.pushState({ cnr: 2 }, ''); depth = 2; }
    if (!document.getElementById('rqCss')) { const c = document.createElement('style'); c.id = 'rqCss'; c.textContent = RQ_CSS; document.head.appendChild(c); }
    const ch = lmStCh(st.sid), N0 = X.q.filter(q => q[8] >= 0).length, L = X.q.filter(q => q[0] === st.no), a = X.b[st.no - 1], b = X.b[st.no];
    const pa = [...new Set(X.s.map(s => s[0]))].filter(p => p >= a && p < b), en = p => X.s.filter(s => s[0] === p).map(s => s[3]).join(' ');
    const whole = L.some(q => q[8] === N0 - 1) && X.b.length > 2;   // 最後一題問整篇：可以展開前面幾天念過的
    { // RQSEG_20261225 使用者：閱讀測驗用原本的短文頁（大字、字級、朗讀、點字…），只顯示這一段和這一段的題目
      const pg = N0 > 0 && L.length ? (/short_/.test(st.sid) ? 'hs/' + ({ lt: '', hl: 'hl_', sm: 'sm_', sy: 'sy_', dd: 'dd_', lv: 'lv_', lw: 'lw_' }[st.sid.slice(0, 2)] || '') + st.sid.replace(/^[a-z]+short_/, '') : 'anim/' + st.sid) : null;
      if (pg) {
        const src = `${LM_HOST}${pg}?seg=${st.no}&p=${whole ? X.b[0] : a}-${b}&q=${L.filter(q => q[8] >= 0).map(q => q[8]).join(',')}${L.some(q => q[8] < 0) ? '&x=1' : ''}`;
        screen(`<div class="stack" id="cnrList"><div class="row" style="justify-content:space-between"><button class="cnr-back" id="lmBk">← 學習地圖</button><b>${esc(l)}・閱讀測驗</b></div><div class="novel-wrap"><iframe id="novelFrame" src="${src}" title="閱讀測驗" allow="autoplay; fullscreen"></iframe></div></div>`, { crumb: '學習地圖' });
        const bye = () => window.removeEventListener('message', onS);
        const onS = e => {
          const f = document.getElementById('novelFrame'), x = e.data || {};
          if (!f) return bye();
          if (e.source === f.contentWindow && x.type === 'wordshu-novel-has-quiz' && x.chapter === ch && L.some(q => q[8] < 0)) { try { f.contentWindow.postMessage({ type: 'wordshu-seg-extra', chapter: ch, qs: L.filter(q => q[8] < 0).map(q => ({ q: q[3], o: q[4], a: q[5], why: q[7], qe: q[1], oe: q[2], whye: q[6] })) }, new URL(f.src, location.href).origin); } catch (er) { /* */ } }   // RQSEG2_20261225
          if (e.source !== f.contentWindow || x.type !== 'wordshu-novel-quiz-seg' || x.chapter !== ch || +x.seg !== +st.no) return;
          bye(); setTimeout(() => { const kp = lmRqDone(ch, N0); lmMark(d, l, st.k); toast(`📗 閱讀測驗完成 👏${kp ? '，還有 1 片鑰匙拼圖' : ''}`, 2500); setTimeout(() => lmGo(d, l), 1500); }, 600);   // 等每題的金幣、進度先記好
        };
        if (window.__lmRqS) window.removeEventListener('message', window.__lmRqS);
        window.__lmRqS = onS; window.addEventListener('message', onS);
        document.getElementById('lmBk').onclick = () => { bye(); lmOpen(d, l); };
        return;
      }
    }
    screen(`<div class="stack" id="cnrList"><div class="row" style="justify-content:space-between"><button class="cnr-back" id="lmBk">← 學習地圖</button><b>${esc(l)}・閱讀測驗</b></div>
      <div class="rq" id="rqRoot"><div class="rq-p"><div class="rq-h"><b>${esc(X.t)}</b><button type="button" id="rqZh" aria-pressed="false">中文</button></div>
      ${whole && a > X.b[0] ? `<details style="margin:0 0 12px"><summary style="font-size:17px;font-weight:700;color:#a0611c;cursor:pointer;min-height:36px">前面念過的部分</summary>${[...new Set(X.s.map(s => s[0]))].filter(p => p < a).map(p => `<p>${esc(en(p))}<small>${esc(X.z[p] || '')}</small></p>`).join('')}</details>` : ''}
      ${pa.map(p => `<p>${esc(en(p))}<small>${esc(X.z[p] || '')}</small></p>`).join('')}</div><div class="rq-c" id="rqC"></div></div></div>`, { crumb: '學習地圖' });
    const root = document.getElementById('rqRoot'), C = document.getElementById('rqC');
    document.getElementById('lmBk').onclick = () => lmOpen(d, l);
    document.getElementById('rqZh').onclick = e => { const on = root.classList.toggle('zh'); e.currentTarget.setAttribute('aria-pressed', on); };
    let right = 0, coins = 0;
    const ask = i => {
      if (!C.isConnected) return;
      const q = L[i];
      if (!q) {
        const kp = lmRqDone(ch, N0); lmMark(d, l, st.k);
        C.innerHTML = `<div style="text-align:center"><div style="font-size:46px;line-height:1.2">👏</div><div class="rq-q" style="margin-bottom:4px">閱讀測驗完成</div><div style="font-size:19px">答對 ${right}／${L.length} 題${coins ? `，得到 ${coins.toLocaleString()} 金幣` : ''}${kp ? '，還有 1 片鑰匙拼圖' : ''}</div><button class="btn primary big" type="button">繼續 ▶</button></div>`;
        let went = 0; const go = () => { if (went || !C.isConnected) return; went = 1; lmGo(d, l); }; C.querySelector('button').onclick = go; C.querySelector('button').focus({ preventScroll: true }); setTimeout(go, 3500); return;
      }
      C.innerHTML = `<div class="rq-n">第 ${i + 1}／${L.length} 題</div><div class="rq-q">${esc(q[1])}</div><div class="rq-o">${q[2].map((o, k) => `<button type="button" data-o="${k}"><b>${'ABCD'[k]}</b><span>${esc(o)}</span></button>`).join('')}</div><div id="rqW"></div>`;
      C.querySelector('.rq-o').onclick = e => {
        const bt = e.target.closest('[data-o]'); if (!bt || bt.disabled) return;
        const k = +bt.dataset.o, ok = k === q[5];
        C.querySelectorAll('[data-o]').forEach(x => { x.disabled = true; if (+x.dataset.o === q[5]) x.classList.add('ok'); else if (x === bt) x.classList.add('no'); });
        const got = q[8] >= 0 ? lmRqAns(ch, q[8], ok) : 0; if (ok) right++; coins += got;
        if (got) try { spkCoinSnd(); } catch (er) { /* */ }
        document.getElementById('rqW').innerHTML = `<div class="rq-w"><b style="color:${ok ? '#2b8a3e' : '#c92a2a'}">${ok ? `答對了！${got ? ` 💰 +${got.toLocaleString()}` : ''}` : `答案是 ${'ABCD'[q[5]]}`}</b>${esc(q[7])}<small>${esc(q[3])}　${esc(q[4][q[5]])}</small></div><button class="btn primary big" type="button" id="rqNx">${i + 1 < L.length ? '下一題 ▶' : '完成 ▶'}</button>`;
        const nb = document.getElementById('rqNx'); nb.onclick = () => ask(i + 1); nb.focus({ preventScroll: true }); nb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };
      if (i) C.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    const A = ((load().novelqp || {})[ch] || {}).ans || {}, left = L.findIndex(q => q[8] >= 0 && !(q[8] in A));
    const i0 = lmIsDone(lmRec(lmSt(), d, l), st) || left < 0 ? 0 : left; right = L.slice(0, i0).filter(q => A[q[8]]).length;
    ask(i0);   // 上次答到一半：從還沒答的那一題接著
  }
  // 開始（或接著做）某一步
  let lmCrOg = null;   // CRD1_20261226 續讀下一篇開的：原本那一課 { d, l }
  let lmCrCh = [], lmWq = null, lmWqO = null, lmWqA = false;   // CRD1_20261226 續讀時讀完的篇 [{d,l,k}]；要連著背的單字組 [{d,l,st}]＋背完回哪一課
  async function lmRun(d, l, st, og) {
    lmCrOg = og || null; if (!og) { lmCrCh = []; lmWq = null; lmWqO = null; lmWqA = false; }   // CRD1_20261226
    lmLastK = null;   // NV2_20261226 開了新的一站，做完會再記
    const s = lmSt(), R = lmRec(s, d, l), at = R.at && R.at.k === st.k ? R.at : R.atw && R.atw.k === st.k ? R.atw : null;   // CRD1_20261226 atw＝按「回跟讀」前背到哪裡
    s.lmap.cur = (lmCrOg ? lkCur(s, lmCrOg.d, lmCrOg.l) : lkCur(s, d, l)); save(s);   // CRD1_20261226
    try { Speech.unlock(); } catch (e) { /* */ }
    if (depth === 0) { history.pushState({ cnr: 1 }, ''); depth = 1; homeLabel(true); }
    const lm = { d, l, k: st.k };
    if (st.t === 'rq') { lmRqRun(d, l, st); }
    else if (st.t === 'spk' && st.seg.st) {   // JHMAP_20261225 短文跟讀
      stopRun(); const me = tok; spFsReq();   // 全螢幕要在點下去的那一刻要求
      let G; try { G = await lmStSeg(st, l); } catch (e) { if (me !== tok) return; spFsExit(); toast('讀不到這一段短文，請檢查網路後再試一次'); return lmOpen(d, l); }
      if (me !== tok) return;
      spMode = { v: G.v, ws: G.ws, nx: null, auto: false, lm, k0: at && at.sn != null ? at.sn : null, data: G.d };
      openVid(G.v.vid);
    } else if (st.t === 'spk') {
      let W; try { W = await spWords(st.seg.id); } catch (e) { toast('讀不到這一段影片，等一下再試'); return lmOpen(d, l); }
      spMode = { v: st.seg, ws: W.words, nx: null, auto: false, lm, k0: at && at.sn != null ? at.sn : null };
      spFsReq();
      openVid(st.seg.vid);
    } else if (st.t === 'word') {
      const gr = st.capx ? st.gr : jhGroups(d, plan()).find(g => g.b.les === l && g.g === st.gr.g) || st.gr;
      const p = { mode: 'all', groups: [gr], lm, i0: at ? at.i || 0 : 0 };
      play(p, 0, at ? at.si || 0 : 0, !!at);
    } else if (st.t === 'rev') {
      const { p, gs } = lmRevGroups(), left = gs.filter(g => !g.done), dn = gs.length - left.length, need = Math.max(0, Math.min(LM_RV_MAX, gs.length) - dn);
      if (!left.length || !need) { lmMark(d, l, st.k, !gs.length); toast(!gs.length ? '今天沒有要複習的字 ✓' : left.length ? `今天已經複習 ${dn} 組 ✓ 其他的在「今日」慢慢補` : '今天的複習已經做完了 ✓', 3000); if (gs.length) qxCheck(true); return lmGo(d, l); }
      p.groups = left.slice(0, need); p.lm = lm; p.i0 = at ? at.i || 0 : 0;
      play(p, 0, at ? at.si || 0 : 0, !!at);
    } else if (st.t === 'pick') {   // 托福小說・自己選字：用閱讀器整章一路往下讀（有朗讀、點字查中文），點粗體字選要背的字（2026-12-23 使用者：和排好的字同一個介面）
      if (depth === 1) { history.pushState({ cnr: 2 }, ''); depth = 2; }
      const c = lmTfnC[d].ch[lmTfnN(l)], SEEN = plan().seen, A = allP(), byW = new Map(A.filter(w => w.deck === 'toefl').map(w => [w.w.toLowerCase(), w]));
      const ML = [], seenW = new Set();
      (c.segs || []).forEach(sg => { (sg.words || []).forEach((w, i) => { if (!seenW.has(w)) { seenW.add(w); ML.push([w, (sg.mean || [])[i] || '', 1]); } }); (sg.more || []).forEach(m => { if (!seenW.has(m[0])) { seenW.add(m[0]); ML.push([m[0], m[1] || '', 0]); } }); });
      const stem = w => w.toLowerCase().replace(/(e|y|ed|es|s|ing|ly)$/, '').slice(0, Math.max(3, w.length - 3));
      const find = t => { const k = String(t).toLowerCase(); return ML.find(m => m[0].toLowerCase() === k) || ML.find(m => k.startsWith(stem(m[0])) || m[0].toLowerCase().startsWith(stem(k))) || lmTfnDeckW(byW, k); };
      const zh1 = x => String((x && x.zh) || '').split(/\n|；/)[0];
      const meanOf = w => { const m = ML.find(x => x[0] === w); return (m && m[1]) || zh1(byW.get(String(w).toLowerCase())); };
      const i0 = st.no - 1;
      let pk = lmTfnPk(lmRec(lmSt(), d, l));
      const isSeen = w => { const x = byW.get(String(w).toLowerCase()); return !!(x && SEEN.has(x.id)) && !pk.w.includes(w); };   // 之前背過（這本前面的組、或另一本）
      const cur = () => pk.w.slice(10 * i0), old = () => pk.w.slice(0, 10 * i0);
      const dir = LM_TFN[d].dir, nn = String(lmTfnN(l)).padStart(2, '0'), cid = `${dir}_ch${nn}`;
      screen(`<div class="stack" id="cnrList"><div class="row" style="justify-content:space-between"><button class="cnr-back" id="lmBk">← 學習地圖</button><b>${esc(l)}・自己選字</b></div><div class="novel-wrap"><iframe id="novelFrame" src="${dir}/read/ch${nn}?pick=1" title="${esc(l)}" allow="autoplay; fullscreen"></iframe></div></div>`, { crumb: '學習地圖' });
      let canon = {};
      const stOut = first => {
        const f = document.getElementById('novelFrame'); if (!f || !f.contentWindow) return;
        const C = cur(), all = new Set(pk.w), kn = new Set(pk.kn), mean = {};
        const oldL = [...new Set([...old(), ...Object.values(canon).filter(w => isSeen(w))])];
        const left = ML.filter(m => m[2] && !all.has(m[0]) && !kn.has(m[0]) && !isSeen(m[0])).map(m => [m[0], m[1]]);
        [...C, ...Object.values(canon)].forEach(w => { if (!(w in mean)) mean[w] = meanOf(w); });
        f.contentWindow.postMessage({ type: 'wordshu-tfn-pick-st', chapter: cid, canon, sel: C, old: oldL, need: 10, left, kn: pk.kn.slice(), mean, p: first ? (pk.rp || 0) : 0 }, '*');
      };
      const tog = w => {
        if (old().includes(w) || isSeen(w)) { toast('這個字已經背過了', 1800); return; }
        pk = lmTfnPkSet(d, l, p => { const i = p.w.indexOf(w); if (i >= 0) p.w.splice(i, 1); else { p.w.push(w); p.kn = p.kn.filter(x => x !== w); } });
        stOut();
      };
      const bye = () => { window.removeEventListener('message', onPk); window.__lmPk = null; };
      const onPk = e => {
        const f = document.getElementById('novelFrame'), x = e.data || {};
        if (!f) { bye(); return; }
        if (e.source !== f.contentWindow || x.type !== 'wordshu-tfn-pick' || x.chapter !== cid) return;
        if (x.act === 'ready') { canon = {}; (x.ws || []).forEach(w => { const m = find(w); if (m) canon[w] = m[0]; }); stOut(true); }
        else if (x.act === 'tog' && x.w) { if (Object.values(canon).includes(x.w) || ML.some(m => m[0] === x.w) || pk.w.includes(x.w)) tog(x.w); }
        else if (x.act === 'say' && x.w) { const xw = byW.get(String(x.w).toLowerCase()); if (xw) try { sayW(xw); } catch (er) { /* */ } }
        else if (x.act === 'kn' && x.w) { pk = lmTfnPkSet(d, l, p => { if (!p.kn.includes(x.w)) p.kn.push(x.w); }); stOut(); }
        else if (x.act === 'knr') { pk = lmTfnPkSet(d, l, p => { p.kn = []; }); stOut(); }
        else if (x.act === 'pos') { const rp = +x.p || 0; if (rp !== pk.rp) pk = lmTfnPkSet(d, l, p => { p.rp = rp; }); }
        else if (x.act === 'sw') { bye(); lmTfnPkSet(d, l, p => { p.on = 0; }); lmOpen(d, l); }
        else if (x.act === 'start') { if (cur().length < 10) return; bye(); lmMark(d, l, st.k); lmGo(d, l); }
        else if (x.act === 'end') { bye(); pk = lmTfnPkSet(d, l, p => { p.end = 1; }); if (cur().length) lmMark(d, l, st.k); lmGo(d, l); }
      };
      if (window.__lmPk) window.removeEventListener('message', window.__lmPk);
      window.__lmPk = onPk; window.addEventListener('message', onPk);
      window.addEventListener('popstate', bye, { once: true });
      document.getElementById('lmBk').onclick = () => { bye(); lmOpen(d, l); };
    } else if (st.t === 'read') {   // 托福小說：用閱讀器（和「閱讀」分頁同一頁），只顯示這一段；讀完回地圖背這組字（2026-12-23）
      if (depth === 1) { history.pushState({ cnr: 2 }, ''); depth = 2; }
      const dir = LM_TFN[d].dir, cid = `${dir}_ch${String(lmTfnN(l)).padStart(2, '0')}`;
      screen(`<div class="stack" id="cnrList"><div class="row" style="justify-content:space-between"><button class="cnr-back" id="lmBk">← 學習地圖</button><b>${esc(l)}・第 ${st.no} 段</b></div><div class="novel-wrap"><iframe id="novelFrame" src="${dir}/read/ch${String(lmTfnN(l)).padStart(2, '0')}?seg=${st.no}" title="讀故事" allow="autoplay; fullscreen"></iframe></div></div>`, { crumb: '學習地圖' });
      const onRd = e => {
        const f = document.getElementById('novelFrame'), x = e.data || {};
        if (!f || e.source !== f.contentWindow || x.type !== 'wordshu-tfn-read' || x.chapter !== cid || +x.seg !== +st.no) return;
        window.removeEventListener('message', onRd); window.__lmRd = null; lmMark(d, l, st.k); lmGo(d, l);
      };
      if (window.__lmRd) window.removeEventListener('message', window.__lmRd);   // 上一頁離開時留下的舊監聽先拿掉，免得記兩次
      window.__lmRd = onRd; window.addEventListener('message', onRd);
      { const sw = document.querySelector('#cnrList .gs-sw'); if (sw) sw.onclick = e => { e.stopPropagation(); const b = e.target.closest('[data-gm]'); if (!b || b.dataset.gm === lmGsMode()) return; lmGsSet(b.dataset.gm); window.removeEventListener('message', onRd); window.__lmRd = null; setTimeout(() => lmRun(d, l, st), 0); }; }
      document.getElementById('lmBk').onclick = () => { window.removeEventListener('message', onRd); window.__lmRd = null; lmOpen(d, l); };
    } else if (st.t === 'gsr' || st.t === 'gsq') {   // GS1_20261225 番外短文（讀故事，可切口說跟讀）／這一段的閱讀測驗（全部答對才算完成）
      if (depth === 1) { history.pushState({ cnr: 2 }, ''); depth = 2; }
      const g = st.gs, q = st.t === 'gsq', sp = !q && lmGsMode() === 's', gsT0 = Date.now();   // 故事頁自己上面就有「口說跟讀｜純聽讀」：這裡只帶上次選的進去
      screen(`<div class="stack" id="cnrList"><div class="row" style="justify-content:space-between"><button class="cnr-back" id="lmBk">← 學習地圖</button><b>${esc(l)}・${esc(st.name)}</b></div><div class="novel-wrap"><iframe id="novelFrame" src="${lmGsUrl(g, q ? 'quiz' : 'read', sp)}" title="${esc(st.name)}" allow="autoplay; fullscreen; microphone"></iframe></div></div>`, { crumb: '學習地圖' });
      const bye = () => { window.removeEventListener('message', onG); if (window.__lmGs === onG) window.__lmGs = null; };
      const onG = e => {
        const f = document.getElementById('novelFrame'), x = e.data || {};
        if (!f) return bye();
        if (e.source !== f.contentWindow || x.type !== 'wordshu-gs' || x.l !== g.l || +x.d !== +g.d || x.st !== (q ? 'quiz' : 'read')) return;
        if (!q && !x.skip) lmRdPay('rd:gs:' + g.l + ':' + g.d, f, gsT0, x.n); else if (!q) lmRdkKey('rd:gs:' + g.l + ':' + g.d);   // FX7_TDP1_20261226   // FX7_RDS1_20261226 skip＝底下的「讀完了，開始背單字」
        bye(); lmMark(d, l, st.k);
        if (q) toast(`📗 閱讀測驗完成${x.total ? `（第一次就答對 ${x.first || 0}/${x.total}）` : ''} 👏`, 2200);
        if (q) setTimeout(() => lmGo(d, l), 1200);
        else {   // GSGO_20261226 按鈕寫「去背這 N 個字」：直接開今天的單字站（蓋章等畫面收下才走；這中間按了上一頁就不走）
          const n0 = lmBackN, go = async () => {
            if (n0 !== lmBackN) return;
            if (riteOn()) return void setTimeout(go, 400);
            const ss = await lmRoute(d, l), i = ss.findIndex(y => y.k === st.k), w = i < 0 ? null : ss.slice(i + 1).find(y => y.t === 'word' && (y.day || 1) === (ss[i].day || 1));
            if (n0 !== lmBackN) return;
            clearInterval(lmTimer);
            if (w) lmRun(d, l, w); else lmGo(d, l);
          };
          go();
        }
      };
      if (window.__lmGs) window.removeEventListener('message', window.__lmGs);
      window.__lmGs = onG; window.addEventListener('message', onG);
      { const sw = document.querySelector('#cnrList .gs-sw'); if (sw) sw.onclick = e => { e.stopPropagation(); const b = e.target.closest('[data-gm]'); if (!b || b.dataset.gm === lmGsMode()) return; lmGsSet(b.dataset.gm); bye(); setTimeout(() => lmRun(d, l, st), 0); }; }
      document.getElementById('lmBk').onclick = () => { bye(); lmOpen(d, l); };
    } else if (st.t === 'anim') {
      if (depth === 1) { history.pushState({ cnr: 2 }, ''); depth = 2; }
      screen(`<div class="stack" id="cnrList"><div class="row" style="justify-content:space-between"><button class="cnr-back" id="lmBk">← 學習地圖</button><b>${esc(l)}・閱讀</b></div><div class="novel-wrap"><iframe id="novelFrame" src="${/^ltshort_/.test(st.aid) ? 'hs/' + st.aid.replace(/^ltshort_/, '') : 'anim/' + st.aid.replace(/^anim_/, '')}" title="短文" allow="autoplay; fullscreen"></iframe></div></div>`, { crumb: '學習地圖' });
      document.getElementById('lmBk').onclick = () => { window.removeEventListener('message', onDone); lmOpen(d, l); };
      const onDone = e => {
        const x = e.data || {}; if (x.type !== 'wordshu-novel-quiz-done' || x.chapter !== st.aid) return;
        setTimeout(() => {   // 原本的程式先記 animd，再看有沒有過 7 成
          if (!(load().animd || {})[st.aid]) return;
          window.removeEventListener('message', onDone); lmMark(d, l, st.k);
          toast('📗 閱讀完成 👏 回地圖開寶箱', 2500); setTimeout(() => lmGo(d, l), 2500);
        }, 600);
      };
      window.addEventListener('message', onDone);
    } else if (st.t === 'gramx') {   // 文法進階／本課測驗：段考小題（全螢幕蓋上去；中途離開＝留在這站，下次接著出）
      const M = await lmMini();
      if (!M) { toast('題目載入失敗，請檢查網路'); return lmOpen(d, l); }
      const my = ++_gxTok, r = await M.run({ ...st.o, io: lmMiniIo() });
      if (my !== _gxTok) return;   // 中途離開了（按返回、換頁）
      if (r.err) { toast('題目載入失敗，請檢查網路'); return lmOpen(d, l); }
      if (r.quit) return lmOpen(d, l);
      lmMark(d, l, st.k); toast(st.k.startsWith('test') ? `🏅 本課測驗完成：一次就對 ${r.right || 0} / ${r.n || 0} 題` : '📜 文法進階完成 👏', 2500); setTimeout(() => lmGo(d, l), 1200);
    } else if (st.t === 'gram') {
      if (depth === 1) { history.pushState({ cnr: 2 }, ''); depth = 2; }   // 手機上一頁：回地圖
      screen(`<div class="stack" id="cnrList"><div class="row" id="lmGramHd" style="justify-content:space-between"><button class="cnr-back" id="lmBk">← 學習地圖</button><b>${esc(l)}・文法</b></div><div class="stack" id="gramRoot"><p class="muted">載入中…</p></div></div>`, { crumb: '學習地圖' });
      document.getElementById('lmBk').onclick = () => lmOpen(d, l);
      await lmGramLoad();
      const el = document.getElementById('gramRoot'); if (!el || !window.Gram || !Gram.open) { if (el) el.innerHTML = '<p class="muted">文法載入失敗，請檢查網路。</p>'; return; }
      if (st.parts && Gram.part) {   // 每天幾式：一段一段練，練完今天的式（和該做的總複習）就回地圖接下一步
        const base = { get: () => load().gram, set: g => { const x = load(); x.gram = g; save(x); }, say: t => { try { Speech.stop(); Speech.say(t, 0.85); } catch (e) { /* */ } }, levelUp: L => toast(`📜 練成一課！御字術升到第 ${L} 層`, 3000) };
        const RR = () => lmRec(lmSt(), d, l), left = () => st.parts.filter(p => !lmGPartDone(RR(), p));
        const fin = () => { lmMark(d, l, st.k); setTimeout(() => clearInterval(lmTimer), 0);   // FG_20261225：念完今天的文法 → 選要不要玩一局，不玩就往下一站
          if (!Gram.dayEnd) { toast('📜 今天的文法練完了 👏', 2500); return void setTimeout(() => lmGo(d, l), 1200); }
          Gram.dayEnd(el, base, { d, l, fs: st.parts.flatMap(p => p.fs.map(i => [p.id, i])), label: '往下一站', go: () => lmGo(d, l) }); };
        let O;
        const nextPart = () => { const p = left()[0]; if (!p) return fin(); const R3 = RR(); Gram.part(el, O, p.id, p.fs.filter(i => !lmGHas(R3, p, i)), p.rev && !p.lgr, nextPart); };
        O = { ...base,
          lmPos: (id, i) => { const all = st.parts.flatMap(p => p.fs.map(k => p.id + ':' + k)), n = all.indexOf(id + ':' + i); return n >= 0 ? `今天第 ${n + 1} / ${all.length} 式` : '今天的式'; },   // GQ_20261225：跟地圖上「文法 3 式」同一種算法
          lmForm: (id, i) => { const s2 = lmSt(), R2 = lmRec(s2, d, l); R2.gf = R2.gf || {}; R2.gf[id + ':' + i] = Date.now(); R2.t = Date.now(); save(s2); },
          lm: (m, pass, root) => {   // 總複習結果
            const more = pass && left().length;
            const box = document.createElement('div'); box.className = 'lm-gnext';
            box.innerHTML = `<button class="btn primary big" id="lmGx" style="width:100%">${!pass ? '⏩ 先往下一站（文法這站之後再考）' : more ? '▶ 接著練今天的下一式' : '📍 回學習地圖，接下一步 ▶'}</button>${!pass ? '<button class="btn" id="lmGm" style="width:100%;margin-top:8px">📍 回學習地圖</button>' : ''}<p class="muted small center" id="lmGcd" style="margin:4px 0 0"></p>`;   // NV1_20261226
            root.appendChild(box);
            let busy = false;
            const go = () => { if (busy) return; busy = true; clearTimeout(lmGT); if (!pass) { lmLastK = { d, l, k: st.k, t: Date.now() }; lmGo(d, l); } else nextPart(); };   // NV1_20261226 沒過：往下一站（這站不打勾）
            box.querySelector('#lmGx').onclick = go;
            { const gm = box.querySelector('#lmGm'); if (gm) gm.onclick = () => { if (busy) return; busy = true; clearTimeout(lmGT); lmOpen(d, l); }; }
            let c = 4; const tk = () => { const e2 = document.getElementById('lmGcd'); if (!e2 || !root.isConnected) return; if (document.getElementById('rpBox')) { lmGT = setTimeout(tk, 500); return; } if (c <= 0) return go(); e2.textContent = `${c} 秒後${more ? '接著練' : '回學習地圖'}`; c--; lmGT = setTimeout(tk, 1000); };
            if (pass) tk();
          } };
        nextPart();
      } else {
      const ids = st.ids, first = ids.find(id => !(((load().gram || {}).m || {})[id] || {}).ok) || ids[0];
      Gram.open(el, { get: () => load().gram, set: g => { const x = load(); x.gram = g; save(x); },
        say: t => { try { Speech.stop(); Speech.say(t, 0.85); } catch (e) { /* */ } },
        levelUp: () => ysSoon(600),
        // 一招做完（總複習）：還有這課的下一招就接著練，都做完就回地圖接下一步
        lm: (m, pass, root) => {
          const nx = ids.find(id => id !== m.id && !(((load().gram || {}).m || {})[id] || {}).ok);
          const done = !nx && lmGramDone(ids);
          if (done) lmMark(d, l, st.k);
          const box = document.createElement('div'); box.className = 'lm-gnext';
          box.innerHTML = `<button class="btn primary big" id="lmGx" style="width:100%">${done ? '📍 回學習地圖，接下一步 ▶' : nx ? '▶ 這課的下一招' : '📍 先回學習地圖（這招練熟才算過關）'}</button><p class="muted small center" id="lmGcd" style="margin:4px 0 0"></p>`;
          root.appendChild(box);
          let busy = false;
          const go = () => { if (busy) return; busy = true; clearTimeout(lmGT); if (done) lmGo(d, l); else if (nx) { Gram.open(el, Gram._O(), nx); lmGramAuto(el); } else lmOpen(d, l); };
          box.querySelector('#lmGx').onclick = go;
          let c = 4; const tk = () => { const e2 = document.getElementById('lmGcd'); if (!e2 || !root.isConnected) return; if (document.getElementById('rpBox')) { lmGT = setTimeout(tk, 500); return; } if (c <= 0) return go(); e2.textContent = `${c} 秒後${done ? '回學習地圖' : '接著練下一招'}`; c--; lmGT = setTimeout(tk, 1000); };
          if (pass) tk();   // 沒過：停在這裡讓他選重考或往下
        } }, first);
      lmGramAuto(el);
      }
    }
    lmWatch(d, l, st.k);
  }
  let lmGT = 0;
  // 做完一步：找最前面還沒做完的那一步接著做；全部做完 → 完成畫面
  // 結算頁主按鈕的字：跟 lmGo 走同一套判斷
  async function lmNextLabel(d, l) {
    if (lmWq && lmWqA && lmLastK && lmWq.some(q => q.d === lmLastK.d && q.l === lmLastK.l && q.st.k === lmLastK.k) && lmWq.some(x => !lmIsDone(lmRec(lmSt(), x.d, x.l), x.st))) return '再背下一組，或往下走 ▶';   // CRD1_20261226
    const steps = await lmRoute(d, l), R = lmRec(lmSt(), d, l);
    return lmNxLab(d, l, steps, R, lmLastK, 0);   // FX7_TDT_20261226
  }
  // FX7_TDT_20261226 跟 lmGo 同一套判斷；要去的是「今日複習」但今天沒有要複習的（lmRun 會自動打勾跳過）→ 當它做完了，寫真正會開的那一站（只算，不存）
  function lmNxLab(d, l, steps, R, lk, dp) {
    const nx = lmFinAll(R, steps) ? null : lmNext(R, steps);
    if (!nx) return '完成這一課 🎉 ▶';
    if (lmNewPart(R, steps)) return '這一段完成 🎉 ▶';
    let to = nx;
    { const pk = lmPick(R, steps, lk, d, l); if (pk) { if (pk.map) return '回地圖 ▶'; if (pk.dlg) return '看今天的進度 ▶'; to = pk.nx; } }   // NV2_20261226
    if (lmOpt(to)) return '回地圖 ▶';
    if (to.t === 'rev' && dp < 4 && lmRvNone()) return lmNxLab(d, l, steps, { ...R, s: { ...R.s, [to.k]: Date.now() } }, { d, l, k: to.k }, dp + 1);
    return `下一關：${to.ic || ''} ${to.name} ▶`;
  }
  // FX7_TDT_20261226 和 lmRun 複習站「if (!left.length || !need)」同一個判斷：true＝進去會直接打勾跳過
  const lmRvNone = () => { try { const { gs } = lmRevGroups(), left = gs.filter(g => !g.done), need = Math.max(0, Math.min(LM_RV_MAX, gs.length) - (gs.length - left.length)); return !left.length || !need; } catch (e) { return false; } };
  let lmBackN = 0; window.addEventListener('popstate', () => { lmBackN++; });
  async function lmGo(d, l, w) {
    clearInterval(lmTimer);
    if (w == null ? riteOn() : w >= 0) {   // 蓋印的畫面開著：收下才往下一站（這中間按了上一頁就不走）
      if (w != null && w !== lmBackN) return;
      if (riteOn()) { const n = lmBackN; return void setTimeout(() => lmGo(d, l, n), 400); }
    }
    const steps = await lmRoute(d, l), s = lmSt(), R = lmRec(s, d, l);
    if (lmFinAll(R, steps)) return lmFinish(d, l, steps);
    let nx = lmNext(R, steps);
    if (!nx) return lmFinish(d, l, steps);
    { const pn = lmNewPart(R, steps); if (pn) return lmPartDone(d, l, pn, steps); }   // CRD1：恭喜畫面在單字組之前
    if (lmWq && lmWqA && !(lmWq && lmWqA && lmLastK && lmWq.some(q => q.d === lmLastK.d && q.l === lmLastK.l && q.st.k === lmLastK.k))) { lmWq = null; lmWqO = null; lmWqA = false; }   // 中間做了別的站：不再接著問
    if (lmWq) {   // CRD1_20261226 續讀那幾篇的單字：第一組直接開；之後每背完一組問「再背下一組／往下走」
      const left = lmWq.filter(q => !lmIsDone(lmRec(lmSt(), q.d, q.l), q.st));
      if (!left.length) { lmWq = null; lmWqO = null; }
      else if (!lmWqA) { lmWqA = true; lmWq = left; const q = left[0]; return lmRun(q.d, q.l, q.st, lmWqO); }
      else return lmWqAsk(d, l, left);
    }
    // 剛念完一段（1/3、2/3）：恭喜＋特級天機寶鼎
    { const pk = lmPick(R, steps, lmLastK, d, l); lmLastK = null;   // NV1/NV2_20261226 從剛做完的那一站往後找；後面沒有、同一天前面還有 → 問他，不自動跳回去
      if (pk) { if (pk.map) return lmOpen(d, l); if (pk.dlg) return lmDayLeft(d, l, steps, pk.dy, pk.nx); nx = pk.nx; } }
    if (lmOpt(nx)) return lmOpen(d, l);   // 加分站：回地圖讓他選要跟讀還是跳過
    lmRun(d, l, nx);
  }
  // NV2_20261226 剛做完 lk 那一站，下一步去哪（不改任何東西）：null＝照舊；{nx}＝開這站；{dlg,dy,nx}＝跳「今天的進度」；{map}＝回地圖
  function lmPick(R, steps, lk, d, l) {
    const i = lk && lk.d === d && lk.l === l ? steps.findIndex(x => x.k === lk.k) : -1;
    if (i < 0) return null;
    const dy = steps[i].day || 1, same = x => (x.day || 1) === dy, req = x => !lmOpt(x) && !lmIsDone(R, x);
    const af = lmNext(R, steps.slice(i + 1).filter(same)); if (af) return { nx: af };
    const bf = steps.slice(0, i).filter(same).find(req); if (bf) return { dlg: 1, dy, nx: bf };
    if (!lmIsDone(R, steps[i]) && !lmOpt(steps[i])) return { dlg: 1, dy, nx: steps[i] };   // NV3_20261226 今天只剩這站（文法沒過）：給他看今天的進度，不跳到下一段
    const later = lmNext(R, steps.slice(i + 1)); if (later) return { nx: later };
    return null;   // 只剩這一站（文法沒過）：回地圖，不再開同一站
  }
  // NV1_20261226 今天後面的站都做完了，前面還有沒做的：列出來讓他選（去做／先回地圖），不直接跳回去
  function lmDayLeft(d, l, steps, dy, nx) {
    const R = lmRec(lmSt(), d, l), day = steps.filter(x => (x.day || 1) === dy && !lmOpt(x));
    lmOpen(d, l);
    const w = document.createElement('div'); w.className = 'cnr-dlg';
    w.innerHTML = `<div class="cnr-dbox" style="max-width:420px"><div class="cnr-dt">今天的進度</div>`
      + `<div style="display:grid;gap:6px;margin:10px 0 14px;font-size:18px">${day.map(x => `<div style="display:flex;gap:8px;align-items:center"><b style="width:26px;text-align:center;color:${lmIsDone(R, x) ? '#2f9e44' : '#adb5bd'}">${lmIsDone(R, x) ? '✓' : '○'}</b><span>${esc(x.name || '')}</span></div>`).join('')}</div>`
      + `<p style="margin:0 0 12px;font-size:17px">還有 <b>${day.filter(x => !lmIsDone(R, x)).length}</b> 站沒做完。</p>`
      + `<button type="button" class="btn primary big" id="lmDlGo" style="width:100%">▶ 去做：${esc(nx.name || '')}</button>`
      + `<button type="button" class="btn" id="lmDlMap" style="width:100%;margin-top:8px">先回地圖</button></div>`;
    document.body.appendChild(w);
    let pushed = false;   // NV2：手機返回鍵只關這個視窗（同補新字視窗的做法）；lmOpen 可能正在退上一頁，等它弄完再加一筆
    const tm = setTimeout(() => { if (!w.isConnected) return; history.pushState({ ...(history.state || {}), tuDlg: 1 }, ''); pushed = true; dlgPop = () => w.remove(); }, 600);
    const close = then => { clearTimeout(tm); w.remove(); if (pushed) { pushed = false; dlgPop = then || (() => {}); history.back(); } else if (then) then(); };
    w.querySelector('#lmDlGo').onclick = () => close(() => lmRun(d, l, nx));
    w.querySelector('#lmDlMap').onclick = () => close();
    w.onclick = e => { if (e.target === w) close(); };
  }
  function lmFinish(d, l, steps) {
    const s = lmSt(), R = lmRec(s, d, l), first = !R.fin;
    if (first) { R.fin = Date.now(); save(s); lmStampMark(); dayFull(true); }   // 第一次走完才蓋；重走已經走完的課不蓋
    // 獎勵（2026-12-21 使用者）：每一課第一次走完，直接開 1 次寶箱（送 1 把鑰匙＋寶箱一定在，照一般寶箱的掉落）；一般版沒有寶箱，只有完成畫面
    let chest = null;
    try { if (first && typeof Game !== 'undefined' && Game.lmChest && (!Game.on || Game.on())) chest = Game.lmChest(); } catch (e) { /* */ }
    const spin = first && lmPer() ? lmSup() : false;   // 最後一段也送特級天機寶鼎（加上寶箱）
    let bonus = 0; try { const D = Math.max(1, ...steps.map(x => x.day || 1)); if (first && D > 1) bonus = lmStreak(d, l, D); } catch (e) { /* */ }
    const T = { spk: '跟讀', read: '故事', pick: '故事', word: '單字', rev: '複習', gram: '文法', anim: '閱讀', rq: '閱讀' };
    let words = []; try { const ids = [...new Set(steps.filter(x => x.t === 'word' && x.gr).flatMap(x => x.gr.ids))], A = allP(); words = ids.map(id => A.find(w => w.id === id)).filter(Boolean); } catch (e) { /* */ }
    lmOpen(d, l, { fin: true, chest, spin, bonus, d, words, n: steps.length, what: [...new Set(steps.filter(x => lmIsDone(R, x) && T[x.t]).map(x => T[x.t]))].join('、') });   // FX7_TDT_20261226 跳過的跟讀不寫「跟讀…全部走完了」
  }
  /* ---------- 地圖分頁（最前面的「地圖」）：可愛的關卡小路，皮皮站在現在這一步；點任何一關可以跳過去 ---------- */
  const LM_CSS = `.lm-pick{display:flex;gap:8px;margin:2px 0 6px}.lm-pick select{font:inherit;font-size:17px;padding:8px 10px;border-radius:14px;border:2px solid #ffd8a8;background:#fffaf2;flex:1;min-width:0;font-weight:700;color:#7a4b12}
.lm-gift{position:absolute;left:calc(50% + 58px);z-index:3;border:0;background:none;padding:0;text-align:center;cursor:pointer;animation:lmHop 1.4s ease-in-out infinite;max-width:calc(50% - 64px)}.lm-gift span{display:block;font-size:44px;line-height:1;filter:drop-shadow(0 4px 0 #0002)}.lm-gift small{display:inline-block;margin-top:2px;background:#fff9db;border:2px solid #fcc419;border-radius:10px;padding:1px 6px;font-size:12px;font-weight:800;color:#8a5a14;line-height:1.35;white-space:nowrap}.lm-gift small:empty{display:none}
.lm-stp{position:absolute;right:8px;top:8px;z-index:3;background:#fffdf5;border:2px solid #f1d7b0;border-radius:14px;padding:4px 7px 6px;box-shadow:0 3px 0 #e9d3a6;font:inherit;color:#8a5a14;cursor:pointer;-webkit-tap-highlight-color:transparent}
.lm-stp small{display:block;font-size:11px;font-weight:800;line-height:1.3;text-align:center}.lm-stp small b{color:#e03131;font-size:13px}
.lm-stp span{display:grid;grid-template-columns:repeat(5,25px);gap:3px}
.lm-st{position:relative;width:25px;height:25px;border-radius:50%;box-sizing:border-box;border:1.5px dashed #e2cfa8;font:700 11px/22px system-ui,sans-serif;font-style:normal;color:#d3bf99;text-align:center;background:#fff}
.lm-st.nx{border-color:#f59f00;color:#f59f00;animation:lmStNx 1.4s ease-in-out infinite}
.lm-st.on{border:2px solid #e03131;background:radial-gradient(circle,#ffe3e3 0,#ffc9c9 70%);color:#c92a2a;transform:rotate(-12deg);line-height:21px}
.lm-st.on b{font-size:14px;font-family:"Kaiti TC","BiauKai","DFKai-SB","STKaiti","KaiTi",serif}
.lm-st.end{border-style:solid;border-color:#fab005;background:#fff9db}.lm-st.end em{position:absolute;inset:0;font-style:normal;font-size:16px;line-height:22px;color:#000}.lm-st.end:not(.on){color:transparent}.lm-st.end.on{background:#fff3bf;border-color:#e03131}.lm-st.end.on em{font-size:18px}
.lm-st.new{animation:lmStamp .9s cubic-bezier(.2,1.6,.4,1) both}
.lm-st.new::after{content:'';position:absolute;inset:-6px;border-radius:50%;border:3px solid #ff8787;animation:lmInk .9s .25s ease-out both}
@keyframes lmStamp{0%{transform:scale(3) rotate(-40deg);opacity:0}55%{transform:scale(.85) rotate(-8deg);opacity:1}75%{transform:scale(1.08) rotate(-14deg)}100%{transform:scale(1) rotate(-12deg)}}
@keyframes lmInk{0%{transform:scale(.6);opacity:.9}100%{transform:scale(1.7);opacity:0}}
@keyframes lmStNx{50%{transform:scale(1.12)}}
@media (max-width:360px){.lm-stp span{grid-template-columns:repeat(5,22px)}.lm-st{width:22px;height:22px;line-height:19px}}
.lm-time{position:absolute;left:10px;top:10px;z-index:3;background:#fffdf5;border:2px solid #f1d7b0;border-radius:14px;padding:4px 10px;font-size:14px;font-weight:800;color:#8a5a14;box-shadow:0 3px 0 #e9d3a6}.lm-time b{font-size:22px;color:#e8590c}
.lm-rw{margin:4px auto 0;display:inline-block;background:#fff9db;border:2px solid #fcc419;border-radius:12px;padding:3px 8px;font-size:13px;line-height:1.5;color:#8a5a14;white-space:nowrap}
.lm-skp{position:absolute;margin-left:30px;z-index:3;border:2px solid #ffc078;background:#fff4e6;color:#d9480f;border-radius:12px;padding:3px 9px;font:inherit;font-size:12px;font-weight:800;white-space:nowrap;cursor:pointer;box-shadow:0 2px 0 #ffd8a8}
.lm-rvmore{display:block;margin:-2px auto 8px;border:2px dashed #b197fc;background:#f8f5ff;color:#6741d9;border-radius:14px;padding:6px 14px;font:inherit;font-size:15px;font-weight:800;cursor:pointer}.lm-rvmore small{font-weight:600;color:#7950f2}
.lm-foot .lm-go{font-size:15px;padding:8px 6px;min-height:0;white-space:nowrap;box-shadow:0 3px 0 rgba(0,0,0,.18)}.lm-foot .lm-go small{display:none}
.lm-kbd{display:none;font:700 10px/1 system-ui,sans-serif;background:#fff3;border:1px solid #fff8;border-radius:5px;padding:2px 4px;margin-right:6px;vertical-align:2px}@media (hover:hover) and (pointer:fine){.lm-kbd{display:inline-block}.lm-n:hover .lm-c{transform:scale(1.08)}}.lm-n[data-t="anim"],.lm-n[data-t="rq"]{--c1:#d3f9d8;--c2:#40c057}
.lm-n[data-t="pick"]{--c1:#ffc9c9;--c2:#fa5252}
.tfn-mode{display:flex;gap:0;margin:4px 0 2px;width:max-content;border:2px solid #ffd8a8;border-radius:12px;overflow:hidden}.tfn-mode button{border:0;background:#fff;font:inherit;font-size:13px;font-weight:800;color:#a0672a;padding:3px 10px;cursor:pointer}.tfn-mode button.on{background:#ff922b;color:#fff}
.tfn-on{color:#2b8a3e!important;background:#d3f9d8!important;outline:2px solid #69db7c}.tfn-old{color:#868e96!important;background:#f1f3f5!important}
.tfn-bar{position:sticky;bottom:0;z-index:5;background:#fff;border:2px solid #ffd8a8;border-radius:16px 16px 0 0;padding:8px 10px;box-shadow:0 -4px 12px #0001;display:flex;flex-direction:column;gap:6px}.tfn-bt{display:flex;align-items:center;gap:6px}.tfn-bt b{font-size:17px;color:#e8590c}.tfn-sw{margin-left:auto;border:0;background:none;color:#1c7ed6;font:inherit;font-size:13px;cursor:pointer}
.tfn-chs{display:flex;flex-wrap:wrap;gap:4px}.tfn-ch{border:1px solid #8ce99a;background:#ebfbee;color:#2b8a3e;border-radius:10px;padding:2px 8px;font:inherit;font-size:14px;cursor:pointer}
.tfn-pop{position:fixed;left:50%;transform:translateX(-50%);bottom:170px;z-index:50;width:min(92vw,420px);background:#fff;border:2px solid #ffc078;border-radius:16px;padding:10px 12px;box-shadow:0 8px 24px #0003;display:flex;align-items:center;gap:10px}.tfn-pop>div{flex:1;font-size:17px;line-height:1.4}.tfn-pop[hidden]{display:none}.tfn-x{border:0;background:none;font-size:18px;color:#999;cursor:pointer}
.tfn-endh{text-align:center;color:#aaa;font-size:14px;margin:18px 0 6px}.tfn-el{display:flex;flex-direction:column;gap:6px;font-size:16px}.tfn-er{display:flex;align-items:center;gap:6px;border-bottom:1px dashed #eee;padding:3px 0}.tfn-er span{flex:1}.tfn-er small{color:#888}.tfn-er button{border:1px solid #ced4da;background:#fff;border-radius:10px;padding:3px 10px;font:inherit;font-size:14px;cursor:pointer}.tfn-er .tfn-add{border-color:#ff922b;color:#e8590c}
.lm-n[data-t="read"]{--c1:#ffc9c9;--c2:#fa5252}
.tfn-rd{background:#fffdf7;border:1px solid #f1e3c6;border-radius:16px;padding:6px 16px 10px;font-size:19px;line-height:1.75;color:#2b2b2b}
.tfn-en{margin:12px 0 4px}.tfn-w{color:#c92a2a;background:#fff0f0;border-radius:5px;padding:0 3px;cursor:pointer}
.tfn-cs{opacity:.75}.tfn-cs i{font-style:normal;font-size:11px;color:#2b8a3e;background:#d3f9d8;border-radius:6px;padding:0 4px}
.tfn-m{color:#1c7ed6;background:#eef6ff;font-weight:600}
.tfn-zh{margin:0 0 6px;font-size:16px;color:#555}.tfn-zh summary{font-size:13px;color:#999;cursor:pointer;list-style:none}.tfn-zh summary::before{content:'▸ '}.tfn-zh[open] summary::before{content:'▾ '}.tfn-zh p{margin:4px 0 0}
.tfn-ws{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}.tfn-c{display:flex;flex-direction:column;align-items:flex-start;border:1px solid #f1d7b0;background:#fff;border-radius:12px;padding:6px 10px;font:inherit;cursor:pointer}.tfn-c b{font-size:16px}.tfn-c small{font-size:12px;color:#888}
@media (min-width:900px){.tfn-rd{font-size:20px;padding:10px 28px 14px}}
.lm-hd{display:flex;align-items:center;gap:10px;background:#fff;border-radius:18px;padding:10px 14px;box-shadow:0 3px 0 #f1d7b0;border:2px solid #ffe8cc}
.lm-hd b{font-size:20px;color:#5c3b0b}.lm-hd small{display:block;color:#8a6d4b;font-size:13px;margin-top:1px}
.lm-pc{margin-left:auto;display:flex;gap:3px;align-items:center}.lm-pc i{width:12px;height:12px;border-radius:50%;background:#eadfcf;display:block}.lm-pc i.on{background:#51cf66;box-shadow:0 0 0 2px #d3f9d8}
.lm-map{position:relative;margin:10px -6px 0;border-radius:26px;overflow:hidden;background:radial-gradient(circle at 20% 10%,#fff9db 0,#fff9db00 30%),linear-gradient(180deg,#d0f0ff 0,#e6fcf5 14%,#d8f5c8 40%,#c8ecb2 100%);border:3px solid #fff;box-shadow:0 4px 16px #74b81622}
.lm-map svg.lm-road{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.lm-dec{position:absolute;font-size:26px;pointer-events:none;filter:drop-shadow(0 2px 0 #0001)}
.lm-cloud{position:absolute;width:70px;height:24px;background:#fff;border-radius:20px;opacity:.9;animation:lmDrift 14s ease-in-out infinite alternate}.lm-cloud:before,.lm-cloud:after{content:'';position:absolute;background:#fff;border-radius:50%}.lm-cloud:before{width:30px;height:30px;left:10px;top:-14px}.lm-cloud:after{width:24px;height:24px;left:34px;top:-10px}
@keyframes lmDrift{to{transform:translateX(26px)}}
.lm-n{position:absolute;display:flex;flex-direction:column;align-items:center;width:120px;margin-left:-60px;border:0;background:none;cursor:pointer;font:inherit;color:inherit;padding:0;-webkit-tap-highlight-color:transparent}
.lm-c{width:70px;height:70px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:31px;position:relative;background:var(--c1);border:4px solid #fff;box-shadow:0 6px 0 var(--c2),0 8px 12px #0002;transition:transform .15s}
.lm-n:active .lm-c{transform:translateY(3px);box-shadow:0 3px 0 var(--c2)}
.lm-n[data-t="spk"]{--c1:#a5d8ff;--c2:#4dabf7}.lm-n[data-t="word"]{--c1:#ffd8a8;--c2:#ff922b}.lm-n[data-t="rev"]{--c1:#e5dbff;--c2:#9775fa}.lm-n[data-t="gram"]{--c1:#fff3bf;--c2:#fab005}
.lm-n.todo .lm-c{filter:saturate(.35) brightness(1.04);opacity:.85}
.lm-n.done .lm-c:after{content:'✓';position:absolute;right:-7px;top:-7px;width:26px;height:26px;border-radius:50%;background:#40c057;color:#fff;font-size:16px;font-weight:900;display:flex;align-items:center;justify-content:center;border:3px solid #fff}
.lm-n.done .lm-c:before{content:'⭐';position:absolute;left:-10px;bottom:-6px;font-size:18px}
.lm-n.now .lm-c{width:80px;height:80px;font-size:36px;animation:lmPulse 1.6s ease-in-out infinite}
@keyframes lmPulse{0%,100%{box-shadow:0 6px 0 var(--c2),0 0 0 0 #ffa94d99}50%{box-shadow:0 6px 0 var(--c2),0 0 0 12px #ffa94d00}}
.lm-t{margin-top:8px;font-size:15px;font-weight:800;background:#fff;border-radius:999px;padding:2px 10px;white-space:nowrap;color:#5c3b0b;box-shadow:0 2px 0 #0000000f}.lm-s{font-size:12px;color:#6b7c5a;font-weight:700;margin-top:1px}.lm-j{font-size:12.5px;font-weight:800;color:#7048e8;background:#f3f0ff;border-radius:999px;padding:1px 8px;margin-top:2px;white-space:nowrap}.lm-j.ok{color:#2b8a3e;background:#ebfbee}
.lm-n.now .lm-t{background:#ff922b;color:#fff}
.lm-pip{position:absolute;width:58px;height:62px;margin-left:-29px;pointer-events:none;animation:lmHop 1.1s ease-in-out infinite;z-index:3}
@keyframes lmHop{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
.lm-bub{position:absolute;margin-left:30px;background:#fff;border-radius:14px;padding:4px 10px;font-size:13px;font-weight:800;color:#d9480f;white-space:nowrap;box-shadow:0 2px 6px #0002;z-index:3}
.lm-bub:before{content:'';position:absolute;left:-7px;bottom:8px;border:7px solid transparent;border-left:0;border-right-color:#fff}
.lm-end{position:absolute;left:50%;margin-left:-60px;width:120px;text-align:center;font-weight:900;color:#5c3b0b;font-size:14px}
.lm-end svg{display:block;margin:0 auto 2px;filter:drop-shadow(0 4px 0 #0002)}
.lm-end.open svg{animation:lmPop .7s cubic-bezier(.2,1.6,.4,1) both}
.lm-tip{font-size:13px;color:#8a6d4b;text-align:center;margin:8px 0 0}
.lm-days{margin-left:auto;display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;min-width:0;max-width:100%}.lm-hd{flex-wrap:wrap}.lm-gift.lm-gl{left:auto;right:calc(50% + 58px)}.lm-days button{width:34px;height:34px;border-radius:50%;border:2px solid #e9d3a6;background:#fffaf2;font:inherit;font-size:15px;font-weight:900;color:#a0611c;cursor:pointer;padding:0}.lm-days button.now{border-color:#ff922b;color:#d9480f}.lm-days button.ok{background:#d3f9d8;border-color:#40c057;color:#2b8a3e}.lm-days button.on{box-shadow:0 0 0 3px #ffa94d;transform:scale(1.08)}
.lm-n.opt .lm-c{border-style:dashed}
.lm-per{display:flex;align-items:center;gap:6px;margin:0 0 8px;font-size:15px;font-weight:800;color:#7a4b12}.lm-per button{flex:1;font:inherit;font-size:15px;font-weight:800;border:2px solid #ffd8a8;background:#fffaf2;color:#a0611c;border-radius:999px;padding:5px 4px;cursor:pointer}.lm-per button.on{background:#ff922b;border-color:#ff922b;color:#fff;box-shadow:0 3px 0 #d9480f}
.lm-day{position:absolute;z-index:2;pointer-events:none;width:64px;margin-left:-32px;text-align:center}.lm-day b{display:block;background:linear-gradient(180deg,#c98a4b,#a86a32);color:#fff8e7;font-size:14px;font-weight:900;border-radius:8px;padding:3px 0;border:2px solid #7a4410;box-shadow:0 3px 0 #0002;transform:rotate(-4deg)}.lm-day i{display:block;width:6px;height:16px;margin:0 auto;background:#7a4410;border-radius:0 0 3px 3px}.lm-day.done b{background:linear-gradient(180deg,#8ce99a,#40c057);border-color:#2b8a3e}.lm-day.done i{background:#2b8a3e}
.lm-camp{position:absolute;z-index:2;font-size:40px;margin-left:-20px;pointer-events:none;filter:drop-shadow(0 3px 0 #0002)}
.lm-away{background:#fff4e6;border:2px solid #ffc078;border-radius:16px;padding:8px 12px;margin:0 0 8px;font-weight:800;color:#c2410c;font-size:15px;display:flex;align-items:center;gap:8px}.lm-away button{margin-left:auto;font:inherit;font-size:14px;font-weight:800;border:0;border-radius:999px;background:#9775fa;color:#fff;padding:5px 12px;cursor:pointer;white-space:nowrap}
.lm-rest{background:#ebfbee;border:3px solid #8ce99a;border-radius:20px;text-align:center;padding:10px;font-size:20px;font-weight:900;color:#2b8a3e}.lm-rest small{display:block;font-size:14px;color:#5c7a5f;font-weight:700;margin-top:2px}
.lm-cells{display:flex;justify-content:center;align-items:center;gap:8px;margin:8px 0 2px}.lm-cells i{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:900;font-size:18px;background:#f1f3f5;color:#adb5bd;border:3px solid #dee2e6}.lm-cells i.on{background:#51cf66;color:#fff;border-color:#2f9e44}.lm-cells i.nx{background:#fff4e6;color:#e8590c;border-color:#ff922b;animation:lmBeat 1.4s ease-in-out infinite}@keyframes lmBeat{50%{transform:scale(1.06)}}
.lm-left{margin:4px 0 8px;font-size:17px;font-weight:800;color:#5c3b0b}.lm-left b{color:#e8590c;font-size:22px}
.lm-cb{background:#fff9db;border:2px solid #fcc419;border-radius:14px;padding:6px;margin:0 0 8px;font-size:17px;font-weight:800;color:#b35c00;animation:lmPop .5s cubic-bezier(.2,1.6,.4,1) both}
.lm-chl{display:flex;align-items:flex-end;gap:4px;margin-top:6px}.lm-pipc{flex:none;width:70px;text-align:center;animation:lmHop 1.1s ease-in-out infinite}.lm-pipc span{display:block;font-size:12px;font-weight:900;color:#d9480f;white-space:nowrap}
.lm-go.lm-chal{flex:1;font-size:21px;padding:14px 6px;background:linear-gradient(180deg,#ff8787,#f03e3e);box-shadow:0 6px 0 #c92a2a;animation:lmBeat 1.4s ease-in-out infinite}
.lm-cbn{margin:8px 0 0;font-size:15px;font-weight:800;color:#b35c00}.lm-spinb{margin:0 auto 4px!important;border-color:#b197fc!important;color:#6741d9!important}
.lm-rest2{display:block;margin:10px auto 0;border:0;background:none;color:#868e96;font:inherit;font-size:14px;text-decoration:underline;cursor:pointer}
.lm-sup{background:#f3f0ff;border:2px solid #b197fc;border-radius:14px;padding:8px;margin:0 0 10px;font-size:17px;font-weight:800;color:#5f3dc4}
.lm-more{display:block;margin:8px auto 0;border:2px solid #ffc078;background:#fff;color:#d9480f;border-radius:999px;font:inherit;font-size:15px;font-weight:800;padding:6px 16px;cursor:pointer}
.lm-foot.lm-two{display:flex;gap:10px}.lm-foot.lm-two .lm-go{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:16px;padding:9px 4px;white-space:nowrap}.lm-foot.lm-two .lm-go small{white-space:normal}.lm-go.lm-again{background:linear-gradient(180deg,#74c0fc,#1c7ed6);box-shadow:0 6px 0 #1864ab}.lm-foot{position:sticky;bottom:0;z-index:6;padding:10px 0 calc(10px + env(safe-area-inset-bottom));background:linear-gradient(180deg,#fff0,var(--bg,#f6f7fb) 35%)}
.lm-go{display:block;width:100%;border:0;border-radius:20px;background:linear-gradient(180deg,#ffa94d,#f76707);color:#fff;font:inherit;font-size:21px;font-weight:900;padding:13px 10px;box-shadow:0 6px 0 #c2410c;cursor:pointer}
.lm-go:active{transform:translateY(3px);box-shadow:0 3px 0 #c2410c}.lm-go small{display:block;font-size:14px;font-weight:700;opacity:.95;margin-top:2px}
.lm-fin{position:fixed;inset:0;z-index:9000;background:radial-gradient(circle at 50% 40%,#fff3bfee,#1b1a2ee6 72%);display:flex;align-items:center;justify-content:center;padding:18px}
.lm-fin-c{background:linear-gradient(160deg,#fffaf0,#fff);border:4px solid #fab005;border-radius:26px;max-width:360px;width:100%;text-align:center;padding:22px 18px;box-shadow:0 0 50px #ffd43b99;animation:lmPop .6s cubic-bezier(.2,1.6,.4,1) both}
@keyframes lmPop{0%{transform:scale(.3);opacity:0}100%{transform:scale(1);opacity:1}}
.lm-fin h2{margin:6px 0 4px;font-size:28px;color:#c2410c}.lm-chb{margin:6px auto 0;width:150px}.lm-chb.shake{animation:lmShake .35s ease-in-out 3}@keyframes lmShake{25%{transform:rotate(-7deg)}75%{transform:rotate(7deg)}}.lm-chb.open svg{animation:lmPop .6s cubic-bezier(.2,1.6,.4,1) both}
.lm-fin-q{font-size:19px;font-weight:900;color:#5c3b0b;margin:4px 0}.lm-got{list-style:none;padding:0;margin:4px 0 14px}.lm-got li{font-size:20px;font-weight:800;margin:6px 0;background:#fff9db;border:2px solid #ffe066;border-radius:12px;padding:6px;animation:lmPop .5s cubic-bezier(.2,1.6,.4,1) both}.lm-fin p{margin:6px 0 14px;line-height:1.6;font-size:16px}
.lm-cf{position:fixed;top:-20px;width:10px;height:14px;z-index:9001;border-radius:2px;animation:lmFall linear forwards}@keyframes lmFall{to{transform:translateY(110vh) rotate(720deg)}}
/* 跟讀分頁每一課旁邊的按鈕 */.lm-lesb{margin-left:8px;border:2px solid #ffc078;background:#fff4e6;color:#d9480f;border-radius:999px;font:inherit;font-size:14px;font-weight:800;padding:2px 10px;cursor:pointer;vertical-align:middle}
@media (max-width:480px){.cnr-tabs.lm6{gap:3px}.cnr-tabs.lm6 .btn{font-size:14px!important;padding-left:1px!important;padding-right:1px!important;letter-spacing:-.5px}.cnr-tabs.lm6 .btn[data-tab="today"]{flex-grow:1.55}}
@media (max-width:360px){.cnr-tabs.lm6 .btn{font-size:12.5px!important}}
/* MAPUI1227 */
.lm-pick{margin-bottom:8px}
.lm-hd.lm-slim{display:block;padding:8px 12px 10px}.lm-hd.lm-slim b{display:block;font-size:18px;line-height:1.3}.lm-hd.lm-slim small{font-size:13px;margin:0;color:#7a5a36}
.lm-hd.lm-slim .lm-days{margin:7px 0 0;justify-content:flex-start;gap:8px}.lm-hd.lm-slim .lm-days button.on{transform:none;background:#ff922b;border-color:#ff922b;color:#fff;box-shadow:0 0 0 3px #ffe0bd}.lm-hd.lm-slim .lm-days button.ok.on{background:#40c057;border-color:#40c057;box-shadow:0 0 0 3px #d3f9d8}
.lm-n.todo .lm-c{filter:none;opacity:1}
.lm-n .lm-s{font-size:13px;color:#3f5a3a}
.lm-skp{border:1.5px solid #ffc078;background:#fff;box-shadow:none;font-size:13px;padding:5px 12px}
.lm-map .lm-ps i{background:#fff;color:#f07d12;border-color:#ffd8a8;box-shadow:0 3px 0 #f1d7b0}.lm-map .lm-ps svg [fill="#fff"]{fill:#ff922b}.lm-map .lm-ps svg [fill="#ff922b"]{fill:#ffe3c2}
.lm-bub[style*=translateX]:before{left:calc(50% - 6px);top:-6px;bottom:auto;border:6px solid transparent;border-top:0;border-bottom-color:#fff}
.lm-foot.lm-two #lmNx.lm-again,.lm-foot.lm-two #lmNxA.lm-again{background:#fff;color:#1c6fc4;border:2px solid #b9d7f5;box-shadow:0 3px 0 #cfe0f1}
.lm-tip{padding:0 64px;line-height:1.5}
`;
  // 皮皮（自己的角色）：粉紅圓身體＋黃圍巾
  const LM_PIP = `<svg viewBox="0 0 58 62" width="58" height="62"><ellipse cx="29" cy="59" rx="15" ry="3" fill="#0002"/><ellipse cx="29" cy="33" rx="22" ry="23" fill="#ff9ec7" stroke="#e0679b" stroke-width="2"/>
    <ellipse cx="21" cy="29" rx="3.3" ry="4.3" fill="#2b2140"/><ellipse cx="37" cy="29" rx="3.3" ry="4.3" fill="#2b2140"/><circle cx="22" cy="27.5" r="1.2" fill="#fff"/><circle cx="38" cy="27.5" r="1.2" fill="#fff"/>
    <ellipse cx="14.5" cy="36" rx="4" ry="2.5" fill="#ff6fa8" opacity=".6"/><ellipse cx="43.5" cy="36" rx="4" ry="2.5" fill="#ff6fa8" opacity=".6"/><path d="M25 37 q4 4 8 0" stroke="#2b2140" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M9 44 q20 9 40 0 l-1 6 q-19 8 -38 0z" fill="#ffd43b" stroke="#e0a800" stroke-width="1.5"/><path d="M40 47 l7 9 l-6 1z" fill="#ffd43b" stroke="#e0a800" stroke-width="1.5"/>
    <path d="M7 30 q-6 -4 -3 -10" stroke="#e0679b" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M51 30 q7 -5 4 -12" stroke="#e0679b" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
  const lmChest = open => `<svg viewBox="0 0 64 54" width="64" height="54">${open ? '<path d="M8 22 L32 2 L56 22z" fill="#ffe066" opacity=".55"/>' : ''}
    <rect x="8" y="${open ? 10 : 18}" width="48" height="14" rx="6" fill="#c0792f" stroke="#7a4410" stroke-width="2" ${open ? 'transform="rotate(-18 8 24)"' : ''}/>
    <rect x="8" y="24" width="48" height="26" rx="4" fill="#d9893a" stroke="#7a4410" stroke-width="2"/><rect x="8" y="24" width="48" height="5" fill="#ffd43b" stroke="#b8860b" stroke-width="1.5"/>
    <rect x="28" y="26" width="8" height="10" rx="2" fill="#ffd43b" stroke="#b8860b" stroke-width="1.5"/>${open ? '<text x="32" y="22" font-size="14" text-anchor="middle">✨</text>' : ''}</svg>`;
  function lmCssOn() { if (!document.getElementById('lmCss')) { const st = document.createElement('style'); st.id = 'lmCss'; st.textContent = LM_CSS; document.head.appendChild(st); } }
  let lmFinP = null, lmFinBusy = false;   // 剛走完一課：地圖畫出來後放完成畫面
  // 回地圖（d、l：要顯示哪一課；記成「上次的課」）
  function lmOpen(d, l, o) {
    lmLastK = null;   // NV2_20261226 自己回地圖：之後的「繼續」照地圖的順序
    lmWq = null; lmWqO = null;   // CRD1_20261226
    stopRun(); clearInterval(lmTimer);
    if (d && l) { const s = lmSt(); s.lmap.cur = lkCur(s, d, l); save(s); }
    lmFinP = o && o.fin ? o : null;
    if (depth === 0) { history.pushState({ cnr: 1 }, ''); depth = 1; }
    toList('', 'map');
  }
  const lmLesList = d => { if (isTfn(d)) { const X = lmTfnC[d] ? lmTfnC[d].ix : lmTfnIx[d]; return X ? (X.ch || []).map(c => `第 ${c.n} 章`) : []; } const L = [...new Set(((DECKS()[d] || {}).words || []).map(x => x.les).filter(x => (/^hs/.test(d) ? /(第 \d+ 課|Review \d+)$/ : /第 \d+ 課$/).test(x || '')))]; return d === 'hsg' ? L.sort((a, b) => lmHsCh(a) - lmHsCh(b)) : L; };
  // 高中龍騰：照小說章節排（每冊 12 章：L1–3、R1、L4–6、R2、L7–9、R3），一章一課（2026-12-22 使用者）
  const lmHsCh = l => { const M = String(l).match(/^高([一二三])([上下]) (?:第 (\d+) 課|Review (\d+))$/); if (!M) return 999; const b = '一二三'.indexOf(M[1]) * 2 + (M[2] === '上' ? 0 : 1), n = M[3] ? +M[3] : 0, r = M[4] ? +M[4] : 0; return b * 12 + (n ? n + Math.floor((n - 1) / 3) : r * 4); };
  // 有進行中（走過、還沒走完）的課
  const lmActive = () => { try { const s = load(), c = (s.lmap || {}).cur, R = c && ((s.lmap.L || {})[lmKey(c.d, c.l)]); return !!(R && (!R.fin || (R.r || 0) > R.fin) && (Object.keys(R.s || {}).length || R.at)); } catch (e) { return false; } };
  let lmVD = null, lmAfterFin = null;   // lmAfterFin：按了「下一課」（跳過閱讀）→ 開完寶箱到下一課   // 地圖正在看第幾段（null＝現在那一段）
  // 2026-12-23 上午必練拼字上線版有個錯：地圖單字站讀完沒打勾（約 10:35～10:50）。開那一課的地圖時補上（只記打勾，不發獎勵）
  function lmFixWord(d, l, steps) {
    try {
      const T0 = Date.UTC(2026, 11, 23, 2, 30), s = lmSt(), R = lmRec(s, d, l), day = (s.learn || {})['2026-12-23'] || [];
      if (R.fx23 || !day.length || !(+R.t >= T0) || +R.r >= Date.UTC(2026, 11, 22, 16) || Date.now() > Date.UTC(2026, 11, 31)) return;   // 每一課只補一次；12/23 起按過「再走一次」就不補
      const L = new Set(day), ks = steps.filter(st => st.t === 'word' && !(R.s || {})[st.k] && st.gr && (st.gr.ids || []).length && st.gr.ids.every(id => L.has(id))).map(st => st.k);
      R.s = R.s || {}; for (const k of ks) R.s[k] = T0 + 10 * 60000;   // 打勾時間記成 12/23 當時（不是今天），不影響「今天先停在這」和連續天數
      if (ks.length && R.at && ks.includes(R.at.k)) delete R.at;
      R.fx23 = 1; save(s);
    } catch (e) { /* */ }
  }
  async function lmShow(head) {
    lmLastK = null;   // NV2_20261226 地圖畫出來了（返回鍵、回列表也會到這）：地圖上的按鈕照地圖的順序
    screen(`<div class="stack" id="cnrList">${head}<div id="lmRoot"><p class="muted center" style="margin-top:30px">讀取這一課的路線…</p></div></div>`, { crumb: '學習地圖' });
    bindHead('map');
    lmCssOn();
    try { if (!dkOK('map')) await dkNeed(dkWant('map')); if (!dkOK('map')) await loadDecks(); } catch (e) { /* */ }   // RSM1226
    const root = document.getElementById('lmRoot'); if (!root) return;
    if (lmTfnOn()) await Promise.all(Object.keys(LM_TFN).map(k => lmTfnIxLoad(k)));
    if (!root.isConnected) return;
    lkAll();   // LK1_20261227 托福的目錄載好了再對一次
    const cur = (lmSt().lmap.cur) || {};
    const dk0 = localStorage.getItem('cnnDeck');
    if (isTfn(cur.d) && lmTfnIx[cur.d]) await lmTfnLoad(cur.d);
    const d = LM_DECKS[cur.d] && (DECKS()[cur.d] || lmTfnC[cur.d]) ? cur.d : LM_DECKS[dk0] && !isTfn(dk0) ? dk0 : 'jhh';
    const LL = lmLesList(d);
    const jl = String(localStorage.getItem('cnrJhLes:' + d) || '').replace(/-\d+$/, '');
    const l = LL.includes(cur.l) && cur.d === d ? cur.l : LL.includes(jl) ? jl : LL[0];
    if (!l) { root.innerHTML = '<p class="muted center">這個字庫還沒有課次。</p>'; return; }
    let steps;
    try { steps = await lmRoute(d, l); } catch (e) { root.innerHTML = '<p class="muted center" style="margin-top:30px">讀不到這一課，等一下再試。</p>'; return; }
    if (!root.isConnected) return;
    lmFixWord(d, l, steps);   // 2026-12-23 補打勾（見 lmFixWord）
    const R = lmRec(lmSt(), d, l), per = lmPer(), sk = R.sk || {};
    const dnA = steps.map(st => lmIsDone(R, st)), fin = lmFinAll(R, steps), nx = fin ? null : lmNext(R, steps);
    const rest = false, D = Math.max(1, ...steps.map(x => x.day || 1));
    const today = fin || !nx ? D : rest ? nx.day - 1 : nx.day;
    if (lmVD && (lmVD.k !== lmKey(d, l) || lmVD.n > D)) lmVD = null;
    const vd = per && D > 1 ? (lmVD ? lmVD.n : today) : 1, isToday = vd === today;
    // 2026-12-21 使用者：地圖上只畫這一天的幾站（看起來短），上面一排「第 N 天」可以切換看別天
    const vs = per && D > 1 ? steps.filter(x => (x.day || 1) === vd) : steps;
    const dn = vs.map(st => dnA[steps.indexOf(st)]), nDone = dn.filter(Boolean).length;
    const ni = nx && !rest ? vs.indexOf(nx) : -1;
    const dayFin = x => steps.filter(s => (s.day || 1) === x).every(s => lmOpt(s) || dnA[steps.indexOf(s)]);
    const lastDay = vd === D, away = per && nx ? lmAway(R) : 0;
    const deckName = k => LM_TFN[k] ? LM_TFN[k].name : k === 'jhn' ? pubN('國中(南一)') : ((DECKS()[k] || {}).name || k).replace(/^(國中|高中)・/, '$1 ');
    const noVid = !steps.some(st => st.t === 'spk');
    const rowH = 112, top0 = 112, xs = [26, 64, 34, 72, 40, 66, 28, 60], H = top0 + vs.length * rowH + 124;
    const pts = vs.map((st, i) => [xs[i % xs.length], top0 + i * rowH]);
    const endP = [50, top0 + vs.length * rowH + 36];
    const curve = P => P.map((p, i) => (i ? `C ${P[i - 1][0]} ${P[i - 1][1] + rowH / 2}, ${p[0]} ${p[1] - rowH / 2}, ${p[0]} ${p[1]}` : `M ${p[0]} ${p[1]}`)).join(' ');
    const all = [...pts, endP], dDone = dayFin(vd), doneP = ni >= 0 ? all.slice(0, ni + 1) : dDone ? all : all.slice(0, Math.max(1, dn.lastIndexOf(true) + 1));
    const DEC = ['🌳', '🌷', '🍄', '🌲', '🌼', '🍀', '🌻', '🐞', '🌳', '🦋'];
    const decs = pts.map((p, i) => i ? `<span class="lm-dec" style="left:calc(${p[0] < 50 ? 87 + (i % 3) * 3 : 7 + (i % 3) * 2}% - 13px);top:${p[1] + 16}px">${DEC[(i + vd * 3) % DEC.length]}</span>` : '').join('');
    const showPip = isToday && (ni >= 0 || dDone);
    const pipAt = ni >= 0 ? pts[ni] : endP;
    const pvP = ni > 0 ? pts[ni - 1] : null, pipX = ni < 0 ? 50 : Math.max(14, Math.min(80, pipAt[0] + 28 * (pvP ? (pvP[0] > pipAt[0] ? -1 : 1) : pipAt[0] < 50 ? 1 : -1)));   // 皮皮站在離上一站遠的那一邊
    const nxL = LL[LL.indexOf(l) + 1] || '';   // 下一課
    const lmIf = lmInfo(d, l, R, steps, vd, D, dnA);
    const endHtml = (lastDay ? `${lmChest(fin)}${fin ? '本課完成！' : '本課終點'}` : `<div style="font-size:46px;line-height:1">${dDone ? '🎉' : '🚩'}</div>${esc(lmPN(l, vd, D))}${dDone ? ' 完成！' : ''}`) + '';
    const bub = !isToday ? '' : ni >= 0 ? (vs[ni].opt ? '選做' : vs[ni].old ? '可以補念' : vs[ni].t === 'spk' ? '先跟讀！' : vs[ni].t === 'anim' || vs[ni].t === 'rq' ? '來閱讀！' : nDone ? '接著走！' : vd > 1 ? `${vd}/${D}，出發！` : '出發囉！') : '';
    // MAPFIX_20261224：今日複習這一站寫清楚是做完了，還是今天本來就沒有要複習的字
    const rvNone = steps.some(x => x.t === 'rev') && (() => { try { return !lmRevGroups().gs.length; } catch (e) { return false; } })();
    const rvSub = (st, ok) => { if (st.t !== 'rev' || !rvNone) return ''; if (!ok) return '今天沒有要複習的字'; return R.s[st.k] && ymd(new Date(R.s[st.k])) === ymd() ? '今天沒有要複習的字 ✓' : ''; };
    const spkSub = st => sk[st.k] && !dnA[steps.indexOf(st)] ? '已跳過' : st.seg && st.seg.st ? '聽短文念出來' : '看影片念出來';
    root.innerHTML = `
      <div class="lm-pick"><select id="lmD" aria-label="字庫">${Object.keys(LM_DECKS).filter(k => DECKS()[k] || lmTfnC[k] || lmTfnIx[k]).map(k => `<option value="${k}" ${k === d ? 'selected' : ''}>${esc(deckName(k))}</option>`).join('')}</select>
        <select id="lmL" aria-label="課次">${LL.map(x => { const r = (lmSt().lmap.L[lmKey(d, x)] || {}); return `<option value="${esc(x)}" ${x === l ? 'selected' : ''}>${esc(x)}${r.fin ? ' 🏆' : r.t ? ' ⏳' : ''}</option>`; }).join('')}</select></div>
      ${away > 3 && (() => { try { return lmRevGroups().gs.some(g => !g.done); } catch (e) { return true; } })() ? `<div class="lm-away">⏰ 這一課已經 ${away} 天沒走了，先把今日複習做完再往下 💪<button id="lmAwayGo">先複習</button></div>` : ''}
      <div class="lm-hd${per && D > 1 ? ' lm-slim' : ''}"><div><b${per && D > 1 && !isTfn(d) ? ' hidden style="display:none"' : ''}>${esc(l)}${isTfn(d) && lmTfnC[d] && lmTfnC[d].ch[lmTfnN(l)] ? `　${esc(lmTfnC[d].ch[lmTfnN(l)].zh || '')}` : ''}</b>${isTfn(d) ? lmTfnModeHtml(d, l) : ''}<small>${per && D > 1 ? `${esc(lmPN(l, vd, D))}　${lmCx(d, l) ? (steps.some(x => x.day === vd && /^test/.test(x.k)) ? '本課測驗（段考題）' : steps.capE && vd >= steps.capE ? (d === 'hsg' ? '學測加強＋文法' : '補充字（段考考過＋會考加強）＋文法') : `一天一段，${D} 段走完這一課`) : `（每次念 1/${D} ${isTfn(d) ? '章' : '課'}）`}` : noVid && !isTfn(d) ? (OWN && d === 'jhh' ? '這課的影片還在做，先走單字' : '這課沒有跟讀影片') : isTfn(d) ? '讀故事 → 單字 → 複習，一段一段走' : '跟讀 → 單字，一段一段走'}</small></div>
        ${per && D > 1 ? `<div class="lm-days">${Array.from({ length: D }, (_, i) => i + 1).map(n => `<button data-day="${n}" class="${n === vd ? 'on ' : ''}${dayFin(n) ? 'ok' : n === today ? 'now' : ''}">${dayFin(n) ? '✓' : n}</button>`).join('')}</div>`
          : `<div class="lm-pc" title="${nDone} / ${vs.length}">${vs.map((s, i) => `<i class="${dn[i] ? 'on' : ''}"></i>`).join('')}</div>`}</div>
      <div class="lm-map" id="lmMap" style="height:${H}px">${lmIf.time}${(x => x + psBtnHtml(!!x))(lmStampHtml())}
        <div class="lm-cloud" style="left:8%;top:18px"></div><div class="lm-cloud" style="left:62%;top:34px;animation-delay:-6s;transform:scale(.8)"></div>
        <svg class="lm-road" viewBox="0 0 100 ${H}" preserveAspectRatio="none">
          <path d="${curve(all)}" fill="none" stroke="#e9d3a6" stroke-linecap="round" vector-effect="non-scaling-stroke" style="stroke-width:30px"/>
          <path d="${curve(all)}" fill="none" stroke="#f8ebcf" stroke-linecap="round" vector-effect="non-scaling-stroke" style="stroke-width:22px"/>
          <path d="${curve(all)}" fill="none" stroke="#d9bf8c" stroke-dasharray="2 14" stroke-linecap="round" vector-effect="non-scaling-stroke" style="stroke-width:4px"/>
          ${doneP.length > 1 ? `<path d="${curve(doneP)}" fill="none" stroke="#8ce99a" stroke-linecap="round" vector-effect="non-scaling-stroke" style="stroke-width:14px;opacity:.85"/>` : ''}</svg>
        ${decs}
        ${vs.map((st, i) => `<button class="lm-n ${dn[i] ? 'done' : i === ni ? 'now' : 'todo'}${lmOpt(st) ? ' opt' : ''}" data-k="${esc(st.k)}" data-t="${st.t}" style="left:${pts[i][0]}%;top:${pts[i][1] - (i === ni ? 40 : 35)}px">
          <span class="lm-c">${st.ic}</span><span class="lm-t">${esc(st.name)}</span>${st.opt ? `<span class="lm-s">${dn[i] ? '做完 ✓' : '選做・' + esc(st.sub || '')}</span>` : st.old ? `<span class="lm-s">${dn[i] ? '補念 ✓' : '這段已過關・可以補念'}</span>` : lmOpt(st) ? `<span class="lm-s">${dn[i] ? '念完 ✓' : spkSub(st)}</span>` : st.sub ? `<span class="lm-s">${esc(st.sub)}</span>` : rvSub(st, dn[i]) ? `<span class="lm-s">${rvSub(st, dn[i])}</span>` : ''}${st.t === 'rev' ? lmQxJue(R, st, dn[i], rvNone) : lmJue(st, dn[i])}</button>`).join('')}
        ${showPip ? `<div class="lm-pip" style="left:${ni < 0 ? pipAt[0] : pipX}%;top:${pipAt[1] - (ni < 0 ? 100 : 40)}px">${LM_PIP}</div>` : ''}
        ${showPip && bub ? `<div class="lm-bub" style="${ni < 0 ? `left:${pipAt[0] + 8}%;top:${pipAt[1] - 98}px` : `left:${pipX}%;top:${pipAt[1] + 26}px;margin-left:0;transform:translateX(-50%)`}">${bub}</div>` : ''}
        ${showPip && ni >= 0 && vs[ni].t === 'spk' && !vs[ni].old ? `<button class="lm-skp" id="lmSkip" style="left:${pipAt[0]}%;top:${pipAt[1] + 118}px;margin-left:0;transform:translateX(-50%)">⏭ 跳過跟讀</button>` : ''}
        <div class="lm-end ${lastDay && fin ? 'open' : ''}" style="top:${endP[1] - 26}px">${endHtml}</div>${vs.length && pts[vs.length - 1][0] > 50 ? lmIf.gift(endP[1] - 70).replace('class="lm-gift"', 'class="lm-gift lm-gl"') : lmIf.gift(endP[1] - 70)}
      </div>
      <p class="lm-tip">${per && D > 1 ? '上面的 1、2、3 可以看每一段的路；' : ''}點任何一關可以先做那一關 🐾</p>${/^(jh[hkn]|hs[a-z])$/.test(d) ? PUBNOTE : ''}${lmRvMoreHtml(R, steps)}
      ${rest ? `<div class="lm-foot"><div class="lm-rest">🏕 今天的份完成！明天再來<small>明天：第 ${nx.day} 天</small></div><button class="lm-more" id="lmMore">還想多走一段 ▶</button></div>`
        : fin && steps.some(x => x.t === 'anim' && !lmIsDone(R, x)) ? `<div class="lm-foot${nxL ? ' lm-two' : ''}"><button class="lm-go" id="lmAnimGo"><kbd class="lm-kbd">Enter</kbd>▶ 繼續：閱讀<small>讀短文、答題</small></button>${nxL ? `<button class="lm-go lm-again" id="lmNx">下一課 ▶<small>${esc(nxL)}</small></button>` : ''}</div>`
        : fin ? `<div class="lm-foot${nxL ? ' lm-two' : ''}"><button class="lm-go lm-again" id="lmGo">🔁 這一課再走一次<small>${nxL ? '從第 1 關重新走' : '從第 1 關重新走（背過的字、複習排程不會變）'}</small></button>${nxL ? `<button class="lm-go" id="lmNx">下一課 ▶<small>${esc(nxL)}</small></button>` : ''}</div>`
        : `<div class="lm-foot${nxL ? ' lm-two' : ''}"><button class="lm-go" id="lmGo"><kbd class="lm-kbd">Enter</kbd>▶ ${Object.keys(R.s || {}).length || R.at || Object.keys(R.sk || {}).length ? '繼續' : '開始'}：${esc(nx.name)}${lmAtText(nx, R.at) ? `<small>${esc(lmAtText(nx, R.at))}</small>` : nx.sub && !lmOpt(nx) ? `<small>${esc(nx.sub)}</small>` : ''}</button>${nxL ? `<button class="lm-go lm-again" id="${nx.t === 'anim' ? 'lmNxA' : 'lmNx'}" style="flex:0 0 27%;font-size:clamp(13px,3.7vw,16px);padding-left:2px;padding-right:2px" title="${esc(nxL)}">跳下一課 ▶</button>` : ''}</div>`}`;
    if (ni > 1) setTimeout(() => { const n = root.querySelector('.lm-n.now'); if (n && n.isConnected) window.scrollTo({ top: window.scrollY + n.getBoundingClientRect().top - innerHeight / 2, behavior: 'smooth' }); }, 250);
    { const b = root.querySelector('#lmRvMore'); if (b) b.onclick = () => lmRvMore(d, l); }
    { const g = root.querySelector('#lmGift'); if (g) g.onclick = () => toast('🎁 完成這一段可以得到：' + lmIf.rw.join('、'), 3500); }
    root.querySelector('#lmD').onchange = e => { const v = e.target.value, s = lmSt(), c = s.lmap.cur || {}; try { if (c.d && c.l) localStorage.setItem('lmLastL:' + c.d, c.l); } catch (er) { /* */ } const ls = lkLes(s, v); /* LMD1_20261226 回到這個版本剛才的那一課 */ s.lmap.cur = lkCur(s, v, ls); /* LK1_20261227 */ save(s); lmVD = null; lmShow(head); };
    root.querySelector('#lmL').onchange = e => { const s = lmSt(); try { localStorage.setItem('lmLastL:' + d, e.target.value); } catch (er) { /* */ } s.lmap.cur = lkCur(s, d, e.target.value); /* LK1_20261227 */ save(s); lmVD = null; lmShow(head); };
    const gb = root.querySelector('#lmGo');
    if (gb) gb.onclick = () => {
      if (fin) { if (!confirm('這一課要重新走一次嗎？（背過的字、複習排程都不會變）')) return; const s2 = lmSt(), R2 = lmRec(s2, d, l); R2.s = {}; delete R2.at; delete R2.atw; delete R2.sk; delete R2.gf; delete R2.more; R2.t = R2.r = Date.now(); save(s2); lmVD = null; return lmShow(head); }
      lmRun(d, l, nx);
    };
    if (!window.lmEnterOn) { window.lmEnterOn = 1; document.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const r = document.getElementById('lmRoot'); if (!r || !r.isConnected || r.offsetParent === null) return;
      const a = document.activeElement; if (a && a !== document.body && /^(INPUT|SELECT|TEXTAREA|BUTTON|A|IFRAME)$/.test(a.tagName)) return;
      if (document.querySelector('.lm-fin, .modal, dialog[open], [role=dialog]')) return;
      const b = r.querySelector('#lmAnimGo') || r.querySelector('#lmGo'); if (!b || !b.querySelector('.lm-kbd')) return;   // 再走一次沒有 Enter 標記，不會被 Enter 按到
      e.preventDefault(); b.click();
    }); }
    { const sb = root.querySelector('#lmStp'); if (sb) sb.onclick = lmStampInfo; }
    { const b = root.querySelector('#lmPs'); if (b) b.onclick = () => psOpen(() => lmShow(head)); }
    if (!window.lmStpOn) { window.lmStpOn = 1; window.addEventListener('compass:change', () => { const o = document.getElementById('lmStp'); if (!o || !o.isConnected) return; const t = document.createElement('div'); t.innerHTML = lmStampHtml(); const nw = t.firstElementChild; if (nw) { o.replaceWith(nw); nw.onclick = lmStampInfo; } }); }
    { const nb = root.querySelector('#lmNx'); if (nb) nb.onclick = () => { lmVD = null; lmOpen(d, nxL); }; }
    { const nb = root.querySelector('#lmNxA'); if (nb) nb.onclick = () => { const s2 = lmSt(), R2 = lmRec(s2, d, l); R2.sk = R2.sk || {}; R2.sk[nx.k] = Date.now(); R2.t = Date.now(); save(s2); lmAfterFin = { d, l: nxL }; lmVD = null; lmGo(d, l); }; }
    { const ab = root.querySelector('#lmAnimGo'); if (ab) ab.onclick = () => { const st = steps.find(x => x.t === 'anim'); if (st) lmRun(d, l, st); }; }
    { const sb = root.querySelector('#lmSkip'); if (sb) sb.onclick = () => { const s2 = lmSt(), R2 = lmRec(s2, d, l); R2.sk = R2.sk || {}; R2.sk[nx.k] = Date.now(); R2.t = Date.now(); save(s2); lmGo(d, l); }; }
    root.querySelectorAll('[data-day]').forEach(b => { b.onclick = () => { const n = +b.dataset.day; lmVD = n === today ? null : { k: lmKey(d, l), n }; lmShow(head); }; });
    { const mb = root.querySelector('#lmMore'); if (mb) mb.onclick = () => { const s2 = lmSt(), R2 = lmRec(s2, d, l); R2.more = ymd(); R2.t = Date.now(); save(s2); lmVD = null; lmGo(d, l); }; }
    { const ab = root.querySelector('#lmAwayGo'); if (ab) ab.onclick = () => { const rv = steps.find(x => x.t === 'rev' && x.day === nx.day && !lmIsDone(R, x)) || steps.find(x => x.t === 'rev' && !lmIsDone(R, x)); lmRun(d, l, rv || nx); }; }
    if (steps.some(x => x.t === 'rev' && R.s[x.k] && ymd(new Date(R.s[x.k])) === ymd())) setTimeout(() => { if (root.isConnected) qxCheck(true); }, 700);   // 今天的複習站已經過了、印還沒拿到：補給
    root.querySelector('#lmMap').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; const st = steps.find(x => x.k === b.dataset.k); if (st) lmRun(d, l, st); };
    if (lmFinP) { const o = lmFinP; lmFinP = null; lmCeremony(l, o); }
    else if (fin && !R.fin && !lmFinBusy) { lmFinBusy = true; setTimeout(() => { lmFinBusy = false; lmFinish(d, l, steps); }, 300); }
    else if (!fin && !lmFinBusy) { const pn = lmNewPart(R, steps); if (pn) { lmFinBusy = true; setTimeout(() => { lmFinBusy = false; lmPartDone(d, l, pn, steps); }, 300); } }   // 那一段最後一步在別的分頁做完：在這裡補恭喜畫面   // 最後一步在別的分頁做完（例如文法頁練熟）：在這裡補完成畫面和寶箱
  }
  // 完成畫面（2026-12-21 使用者「走到的時候螢幕說 找到寶箱，已開啟 裡面有...」）：寶箱搖一搖、打開、列出開到的東西；一般版只有完成畫面
  function lmCeremony(l, o) {
    const f = document.createElement('div'); f.className = 'lm-fin';
    const got = (o.chest && o.chest.got) || [];
    f.innerHTML = `<div class="lm-fin-c"><h2>🎉 本課完成！</h2><p style="margin:2px 0 6px"><b>${esc(l)}</b>　${esc(o.what || '')}全部走完了 👏</p>
      <div class="lm-chb ${got.length ? 'shake' : 'open'}" id="lmChb">${lmChest(!got.length).replace('width="64" height="54"', 'width="150" height="126"')}</div>
      <div id="lmGot">${got.length ? '<p class="lm-fin-q">找到寶箱了！</p>' : ''}</div>
      ${o.bonus ? `<div class="lm-cb">⚡ 連續挑戰成功！<b>💰 +${o.bonus.toLocaleString()}</b></div>` : ''}
      ${o.spin ? `<div class="lm-sup">🌟 另外送你 1 次<b>特級天機寶鼎</b></div><button class="lm-go" id="lmSpin" style="font-size:19px;margin-bottom:10px;background:linear-gradient(180deg,#b197fc,#7048e8);box-shadow:0 6px 0 #5f3dc4">🎰 現在去拉！</button>` : ''}
      <div id="lmPlay"></div><button class="lm-go" id="lmFinOk" style="font-size:19px" ${got.length ? 'hidden' : ''}>太好了！</button></div>`;
    document.body.appendChild(f);
    lmSpinBtn(f, o.d, l);
    const lmPlayGo = () => { try { const el = f.querySelector('#lmPlay'); if (el && !el.dataset.on && window.LessonPlay && LessonPlay.mount) { el.dataset.on = 1; LessonPlay.mount(el, { deck: o.d, les: l, words: o.words || [] }); } } catch (e) { /* */ } };
    if (!got.length) lmPlayGo();
    try { spkCoinSnd(true); } catch (e) { /* */ }
    if (got.length) setTimeout(() => {   // 搖完打開
      const c = f.querySelector('#lmChb'); if (!c) return;
      c.classList.remove('shake'); c.classList.add('open'); c.innerHTML = lmChest(true).replace('width="64" height="54"', 'width="150" height="126"');
      f.querySelector('#lmGot').innerHTML = `<p class="lm-fin-q">🎁 找到寶箱，已開啟！裡面有：</p><ul class="lm-got">${got.map((g, i) => `<li style="animation-delay:${0.15 + i * 0.35}s">${esc(g)}</li>`).join('')}</ul>`;
      try { spkCoinSnd(true); } catch (e) { /* */ }
      const C = ['#fab005', '#40c057', '#fd7e14', '#4dabf7', '#e64980'];
      for (let i = 0; i < 40; i++) { const cf = document.createElement('i'); cf.className = 'lm-cf'; cf.style.cssText = `left:${Math.random() * 100}vw;background:${C[i % 5]};animation-duration:${1.8 + Math.random() * 1.6}s;animation-delay:${Math.random() * 0.6}s`; f.appendChild(cf); }
      setTimeout(() => { const b = f.querySelector('#lmFinOk'); if (b) b.hidden = false; lmPlayGo(); }, 600 + got.length * 350);
    }, 1300);
    f.querySelector('#lmFinOk').onclick = () => { f.remove(); if (lmAfterFin) { const x = lmAfterFin; lmAfterFin = null; lmVD = null; lmOpen(x.d, x.l); } };
  }
  // 影片看完（學習地圖的跟讀那一步）：這一步算完成，蓋在影片上「下一步」，3 秒沒選就自動接下一步
  // ── 今日任務地圖（2026-12-21 使用者「我覺得地圖頁面太可愛了今日任務是不是應該也要一樣可愛」）──
  // 只改今日任務「組別」的樣子：showList 畫完今日任務後呼叫 tmMap(p)，把原本的 .cnr-batch／.cnr-groups 換成跟學習地圖一樣的小路。
  // 每組原本的按鈕（data-i、✂ 劃字、字表）原封不動搬到路上，點擊照舊由 showList 綁（play／pickNew），規則、排程、完成判定都沒動。
  // 終點：有到期複習 → 清心印（做完前只寫「有特殊機遇」）＋寶箱；沒有到期複習 → 終點旗子。🧩 只在有 Game（冒險版／單字術）時出現，一般版不會有金幣／拼圖元素。
  const TM_CSS = `#cnrList .tm-map{padding:54px 0 18px;margin-top:4px}
.tm-row{position:relative;z-index:1;padding:8px 0}
#cnrList .tm-map .cnr-g.tm-n{display:flex;flex-direction:column;align-items:center;width:176px;margin-left:calc(var(--x) - 88px);padding:0!important;border:0;background:none;box-shadow:none;border-radius:0;text-align:center;position:relative;-webkit-tap-highlight-color:transparent}
.tm-n{--c1:#d0bfff;--c2:#845ef7}.tm-n.tm-new{--c1:#b2f2bb;--c2:#37b24d}.tm-n.tm-r2{--c1:#a5d8ff;--c2:#339af0}.tm-n.tm-r4{--c1:#d0bfff;--c2:#845ef7}.tm-n.tm-r7{--c1:#fcc2d7;--c2:#e64980}.tm-n.tm-r15{--c1:#ffd8a8;--c2:#f76707}
.tm-k{order:0;font-size:12px;font-weight:900;color:#fff;background:var(--c2);border-radius:999px;padding:1px 9px;margin-bottom:5px;white-space:nowrap;box-shadow:0 2px 0 #0002}
.tm-c{order:1;width:68px;height:68px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:30px;position:relative;background:var(--c1);border:4px solid #fff;box-shadow:0 6px 0 var(--c2),0 8px 12px #0002;transition:transform .15s}
.tm-n:active .tm-c{transform:translateY(3px);box-shadow:0 3px 0 var(--c2)}
.tm-n.todo .tm-c{filter:saturate(.3) brightness(1.06);opacity:.8;background:#fff;border-style:dashed;border-color:var(--c1)}
.tm-n.done .tm-c:after{content:'✓';position:absolute;top:-8px;width:26px;height:26px;border-radius:50%;background:#40c057;color:#fff;font-size:16px;font-weight:900;display:flex;align-items:center;justify-content:center;border:3px solid #fff}
.tm-L.done .tm-c:after{right:-9px}.tm-R.done .tm-c:after{left:-9px}
.tm-n.done .tm-c:before{content:'⭐';position:absolute;bottom:-6px;font-size:17px}.tm-L.done .tm-c:before{left:-10px}.tm-R.done .tm-c:before{right:-10px}
.tm-n.now .tm-c{width:78px;height:78px;font-size:35px;animation:lmPulse 1.6s ease-in-out infinite}
#cnrList .tm-map .tm-n b{order:2;margin-top:8px;font-size:15px;font-weight:800;background:#fff;border-radius:999px;padding:2px 11px;white-space:nowrap;color:#5c3b0b;box-shadow:0 2px 0 #0000000f;line-height:1.5}
.tm-n.now b{background:#ff922b!important;color:#fff!important}
.tm-n b .cnr-tag{display:block;margin:1px auto 2px;font-size:11px;width:fit-content}
.tm-cnt{order:3;font-size:12px;color:#6b7c5a;font-weight:800;margin-top:2px}
#cnrList .tm-map .tm-n small{order:4;margin-top:3px;font-size:12.5px;line-height:1.4;color:#4b5563;background:#ffffffc0;border-radius:10px;padding:2px 8px;max-width:176px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#cnrList .tm-map .tm-n .cnr-cut{top:24px;font-size:15px;padding:5px 7px;background:#fff;box-shadow:0 2px 0 #0001;z-index:2}
.tm-L .cnr-cut{right:auto!important;left:6px}.tm-R .cnr-cut{right:6px}
.tm-map .lm-dec{z-index:0}
.tm-endr{padding-top:16px;text-align:center}
.tm-end{display:inline-flex;flex-direction:column;align-items:center;position:relative;z-index:2;font-weight:900;color:#5c3b0b;font-size:14.5px;line-height:1.45}
.tm-endc{display:flex;align-items:flex-end;justify-content:center;gap:2px;filter:drop-shadow(0 4px 0 #0002)}
.tm-end .tm-ex{display:block;margin-top:3px;background:#fff;border-radius:999px;padding:2px 12px;box-shadow:0 2px 0 #0000000f}
.tm-end.ok .tm-ex{background:#ebfbee;color:#2b8a3e}
.tm-end:not(.ok) .tm-ex b{color:#e8590c}
.tm-seal{animation:none}.tm-end.ok .tm-seal{animation:tmStamp .7s cubic-bezier(.2,1.6,.4,1) both}
@keyframes tmStamp{0%{transform:scale(2.2) rotate(-30deg);opacity:0}100%{transform:scale(1) rotate(-12deg);opacity:1}}
.tm-end.ok .lm-chest-o{animation:lmPop .7s cubic-bezier(.2,1.6,.4,1) both}
.tm-q{animation:tmQ 2.2s ease-in-out infinite}@keyframes tmQ{50%{transform:translateY(-3px)}}
.tm-map .lm-bub{z-index:4;margin-left:0}.tm-map .lm-bub:before{display:none}
@media (max-width:370px){#cnrList .tm-map .cnr-g.tm-n{width:158px;margin-left:calc(var(--x) - 79px)}#cnrList .tm-map .tm-n small{max-width:158px}}`;
  const TM_XS = [30, 70, 36, 64, 28, 72, 40, 60];
  const TM_DEC = ['🌳', '🌷', '🍄', '🌲', '🌼', '🌸', '🌻', '🐞', '🦋', '🌿'];
  const TM_ST = ['', 'tm-new', 'tm-r2', 'tm-r4', 'tm-r7', 'tm-r15'];
  const TM_KN = ['', '🌱 新單字', '複習・第二次', '複習・第三次', '複習・第四次', '複習・第五次'];
  // 清心印：on＝今天已經蓋了（紅色印章）；沒蓋＝虛線圓圈「？」
  const tmSeal = on => on
    ? `<svg class="tm-seal" viewBox="0 0 60 60" width="54" height="54" style="transform:rotate(-12deg)"><circle cx="30" cy="30" r="26" fill="#fff5f5" stroke="#e03131" stroke-width="4"/><circle cx="30" cy="30" r="20" fill="none" stroke="#e03131" stroke-width="1.5"/><text x="30" y="27" font-size="13" font-weight="900" fill="#e03131" text-anchor="middle">清心</text><text x="30" y="42" font-size="11" font-weight="900" fill="#e03131" text-anchor="middle">之印</text></svg>`
    : `<svg class="tm-seal tm-q" viewBox="0 0 60 60" width="50" height="50"><circle cx="30" cy="30" r="25" fill="#fffdf5" stroke="#c9a46a" stroke-width="3" stroke-dasharray="6 5"/><text x="30" y="39" font-size="26" font-weight="900" fill="#c9a46a" text-anchor="middle">?</text></svg>`;
  const tmFlag = `<svg viewBox="0 0 50 60" width="46" height="56"><rect x="9" y="6" width="4" height="50" rx="2" fill="#8d6e63"/><path d="M13 8 h28 l-7 9 l7 9 h-28z" fill="#ff6b6b" stroke="#c92a2a" stroke-width="1.5"/><ellipse cx="11" cy="56" rx="9" ry="3" fill="#0002"/></svg>`;
  // ── v2（2026-12-21 使用者「把今日練習的上面那邊美化也簡化…很多訊息都重複、太多文字，能收就收、能短就短，顏色協調可愛一點」「這也有重複的」）──
  // 只改外觀和排列：原本的元素（id、按鈕、下拉選單、點擊）全部原封不動，只搬位置、縮短字、收起來。獎勵、排程、完成判定都沒動。
  // 今日學習卡：🌼 標題＋❓（原本分頁下的「這頁怎麼用」）→ 新字／複習兩格（複習格裡放「有特殊機遇」，不再另外一條）→ ▶ 開始複習 → 影片跟讀一行 → 小膠囊（練習模式、每天新字、活動）。
  const TM_CSS2 = `#cnrList .cnr-today.tm-top{background:linear-gradient(180deg,#fffaf0,#fff3dc);border:3px solid #f3dfb6;border-radius:24px;box-shadow:0 5px 0 #ecd29f,0 10px 20px #c98f4520;padding:12px 12px 14px;gap:10px}
#cnrList .tm-top .cnr-sum{display:flex;flex-direction:column;gap:9px}
#cnrList .tm-top .cnr-sumh{display:flex!important;align-items:center;justify-content:space-between;border:0!important;padding:0!important;margin:0;font-size:20px!important;font-weight:900!important;color:#7a4b12}
.tm-top .tm-ttl:before{content:'🌼';margin-right:6px}
#cnrList .tm-top .tm-help{width:30px;height:30px;flex:none;border-radius:50%;background:#fff;border:2px solid #f0d6a4;color:#b07a2a;font-size:14px;padding:0;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 0 #ecd29f;cursor:pointer}
#cnrList .tm-top .tm-help.on{background:#fff3bf}
#cnrList .tm-top #cnrIntro{background:#fff;border-radius:14px;padding:8px 11px;color:#8a6d4b;font-size:13px;line-height:1.55}
#cnrList .tm-top .cnr-sumg{gap:8px}
#cnrList .tm-top .cnr-st{border:2px solid var(--bd)!important;background:var(--bg)!important;border-radius:18px!important;padding:8px 10px 9px;gap:6px;color:var(--fg);box-shadow:0 3px 0 var(--sd)}
.tm-top .tm-sn{--bg:#ebfbee;--bd:#b2f2bb;--sd:#8ce99a;--bar:#51cf66;--trk:#d3f9d8;--fg:#2b8a3e}
.tm-top .tm-sr{--bg:#f3f0ff;--bd:#d0bfff;--sd:#b197fc;--bar:#845ef7;--trk:#e5dbff;--fg:#5f3dc4}
#cnrList .tm-top .cnr-st > div:first-child{flex-direction:row!important;align-items:baseline!important;justify-content:space-between;gap:4px}
#cnrList .tm-top .cnr-st > div:first-child > span{font-size:15px;font-weight:800;color:inherit}
#cnrList .tm-top .cnr-st > div:first-child > b{font-size:18px!important;font-weight:900;color:inherit}
#cnrList .tm-top .cnr-st i{height:10px;background:var(--trk)}
#cnrList .tm-top .tm-click{cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .1s}
#cnrList .tm-top .tm-click:active{transform:translateY(2px);box-shadow:0 1px 0 var(--sd)}
#cnrList .tm-top .tm-go.tm-go2{border-color:#b197fc;color:#6741d9;margin-top:6px}
@media (hover:hover){#cnrList .tm-top .tm-click:hover .tm-go2{background:#e5dbff}}
#cnrList .tm-top .tm-go small{font-size:11px;font-weight:700;margin-left:5px;opacity:.8}
#cnrList .tm-top #cnrTopUp[hidden]{display:none!important}
#cnrList .tm-top .tm-go{display:block;align-self:flex-end;margin-top:auto;background:#fff;border:1.5px solid #8ce99a;border-radius:999px;padding:1px 9px;font-size:12.5px;font-weight:800;color:#2b8a3e;white-space:nowrap}
@media (hover:hover){#cnrList .tm-top .tm-click:hover{filter:brightness(1.03)}#cnrList .tm-top .tm-click:hover .tm-go{background:#d3f9d8}}
#cnrList .tm-top .cnr-st u{background:var(--bar)}
#cnrList .tm-top .cnr-st > .tm-qx{display:block!important;margin:0;padding:1px 6px;border-radius:999px;background:#fff0f6;border:1.5px dashed #faa2c1;color:#c2255c;font-size:12px!important;font-weight:800;overflow:hidden;text-overflow:ellipsis;text-align:center;white-space:nowrap;line-height:1.5;animation:tmTw 2.2s ease-in-out infinite}
#cnrList .tm-top .tm-qx b{font-size:inherit!important;display:inline;color:#d6336c}
#cnrList .tm-top .tm-qx.done{background:#fff;border:1.5px solid #ffc9c9;color:#e03131;animation:none}
@keyframes tmTw{50%{transform:scale(1.04)}}
#cnrList .tm-top .btn.big{border:0;border-radius:18px;background:linear-gradient(180deg,#ffa94d,#ff8a1f);color:#fff;font-size:21px;font-weight:900;padding:13px;letter-spacing:1px;box-shadow:0 5px 0 #e8590c,0 9px 16px #f7670733;transition:transform .1s}
#cnrList .tm-top .btn.big:active{transform:translateY(3px);box-shadow:0 2px 0 #e8590c}
#cnrList .tm-top .btn.big:disabled{background:#d3f9d8;color:#2b8a3e;box-shadow:0 4px 0 #8ce99a;opacity:1}
#cnrList .tm-top .cnr-tv{flex-direction:row;align-items:center;gap:8px;padding:8px 12px;border:2px solid #ffd8a8;border-radius:16px;background:#fff;color:#d9480f;box-shadow:0 3px 0 #ffe8cc}
#cnrList .tm-top .cnr-tv b{font-size:15px;white-space:nowrap;flex:none}
#cnrList .tm-top .cnr-tv small{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12.5px;color:#a0714a}
#cnrList .tm-top .cnr-tv.done{border-color:#b2f2bb;box-shadow:0 3px 0 #d3f9d8;color:#2b8a3e}
#cnrList .tm-top .cnr-goalrow{display:flex;flex-wrap:wrap!important;gap:8px;justify-content:center;border:0!important;padding:0!important;margin:0}
#cnrList .tm-top .cnr-goalrow .pm-sum{margin:0!important;order:0}
#cnrList .tm-top .pm-edit{background:#fff!important;border:2px solid #d0bfff!important;color:#7048e8!important;padding:5px 12px!important;font-size:14px!important;font-weight:800;border-radius:999px}
#cnrList .tm-top .pm-e1{font-size:0}
#cnrList .tm-top .pm-e1:before{content:'✎ 練習模式 ▾';font-size:14px}
#cnrList .tm-top .cnr-goal{order:1;display:inline-flex;align-items:center;gap:0;background:#fff;border:2px solid #b2f2bb;border-radius:999px;padding:0 4px 0 12px;color:#2b8a3e;font-size:14px!important;font-weight:800!important;white-space:nowrap;margin:0}
#cnrList .tm-top .cnr-goal select{border:0;background:transparent;font-size:14px!important;font-weight:800;color:#2b8a3e;padding:5px 2px!important;min-width:0;width:auto;box-shadow:none}
#cnrList .tm-top .tri-tip{flex:0 0 auto;order:2;margin:0;border-radius:999px;padding:5px 12px;font-size:13.5px;font-weight:800;white-space:nowrap}
#cnrList .tm-top .pm-row.pm-out.fold{display:none!important}
#cnrList .tm-top .pm-row.pm-out:not(.fold){background:#fff;border:2px solid #e5dbff;border-radius:16px;padding:8px 10px;margin:0}
#cnrList .tm-top .pm-chip.on{background:#845ef7!important;border-color:#845ef7!important;color:#fff!important}
#cnrList .tm-top .pm-mtxt{font-size:14px;color:#6741d9}
#cnrList .tm-top #cnrTopUp{background:#fff!important;border:2px dashed #8ce99a!important;border-radius:999px!important;color:#2b8a3e!important;font-size:14px!important;font-weight:800;padding:6px 12px!important;box-shadow:none!important}
#cnrList .tm-top #cnrToNew{background:none;border:0;box-shadow:none;color:#a0714a;font-size:13px;padding:0 4px;text-decoration:underline dotted;text-underline-offset:3px}
.cnr-dlg{align-items:flex-start!important;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:12px 0;touch-action:pan-y}
.cnr-dlg .cnr-dbox{max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;margin:auto 0;padding-bottom:0!important;border-radius:20px!important}
.cnr-dlg .cnr-dbtn{position:sticky;bottom:0;z-index:2;margin:10px -18px 0!important;padding:10px 18px 14px;background:var(--card,#fff);border-top:1px solid var(--line,#eee)}
.cnr-dlg .cnr-dt{position:sticky;top:-16px;z-index:2;background:var(--card,#fff);padding:4px 0 6px}
.cnr-dlg p.muted.small{font-size:13px;line-height:1.45;margin:4px 0}
.cnr-dlg .cnr-drow{padding:6px 9px;margin:5px 0;flex-wrap:wrap;gap:2px 8px;border-radius:12px}
.cnr-dlg .cnr-drow .muted.small{margin-left:auto;font-size:12px}
.cnr-tabs:has(.qx-b){margin-top:8px!important}
.qx-b .nqe-tag{bottom:auto!important;top:-10px;right:-8px!important;padding:1px 7px!important;border-radius:999px!important;font:800 11.5px/1.35 sans-serif!important;animation:none!important;background:#ff6b6b!important;border:2px solid #fff;box-shadow:0 2px 5px #0003!important}
.qx-b .nqe-tag:after{display:none!important}
.qx-b.ok .nqe-tag{background:#51cf66!important}
#novelGate.tm-ng{display:flex;flex-wrap:nowrap!important;align-items:center;gap:5px 7px!important;background:#fff8e6!important;color:#7a4b12!important;border:2.5px solid #ffc078!important;box-shadow:0 4px 0 #ffa94d!important;animation:none!important;padding:7px 9px!important;margin-top:12px!important}
#novelGate.tm-ng .ng-play{width:34px;height:34px;font-size:16px;padding-left:3px;background:linear-gradient(180deg,#ffa94d,#ff8a1f);color:#fff;box-shadow:0 2px 0 #e8590c}
#novelGate.tm-ng b{font-size:16px;font-weight:900;color:#7a4b12;flex:none}
#novelGate.tm-ng .tm-bdgs{display:flex;gap:4px;flex-wrap:wrap;min-width:0;margin-left:auto;justify-content:flex-end}
#novelGate.tm-ng .tm-bdg{background:#fff;border:1.5px solid #ffd8a8;border-radius:999px;padding:1px 6px;font-size:12px;font-weight:800;color:#d9480f;white-space:nowrap}`;
  function tmCssOn() { if (!document.getElementById('tmCss')) { const st = document.createElement('style'); st.id = 'tmCss'; st.textContent = TM_CSS + '\n' + TM_CSS2; document.head.appendChild(st); } }
  // 今日學習卡：重排＋縮短（showList 綁完所有按鈕之後才跑，所以只搬節點、不換節點）
  function tmTop(p) {
    const card = document.querySelector('#cnrList .cnr-today');
    if (!card || card.classList.contains('tm-top')) return;
    tmCssOn(); card.classList.add('tm-top');
    const sum = card.querySelector('.cnr-sum'), sh = card.querySelector('.cnr-sumh'), gl = card.querySelector('.cnr-goal'), gr = document.getElementById('cnrGoalRow');
    if (sh) {
      [...sh.childNodes].forEach(n => { if (n.nodeType === 3) n.remove(); });
      sh.classList.remove('has-goal'); sh.insertAdjacentHTML('afterbegin', '<span class="tm-ttl">今日學習</span>');
      const it = document.getElementById('cnrIntroT');   // ℹ️ 這頁怎麼用 → 標題右邊的 ❓（點法一樣，打開下面那段說明）
      if (it) { const box = it.parentElement; it.textContent = '❓'; it.classList.add('tm-help'); sh.appendChild(it); if (box && box.classList.contains('cnr-ihelp')) box.hidden = true; }
      const intro = document.getElementById('cnrIntro'); if (intro) sh.after(intro);
    }
    // 兩格進度：新字／複習（「今日複習 x/y 組」「還有 n 組」合成一個 x/y；「有特殊機遇」放進複習格）
    const rv = qxRv(p), M = rv.length, D = rv.filter(g => g.done).length, nwD = Math.min(p.doneNew, p.goal);
    const st = card.querySelectorAll('.cnr-st'), set = (c, a, b) => { const x = c.querySelector('span'), y = c.querySelector('b'); if (x) x.textContent = a; if (y) y.textContent = b; };
    if (st[0]) { st[0].classList.add('tm-sn'); set(st[0], '🌱 新字', `${nwD}/${p.goal}${p.goal && nwD >= p.goal ? ' ✓' : ''}`); }
    if (st[0]) {   // v3（使用者「按新字那裏可以進去篩選新字嗎」）：整格可點 → 單字分頁目前的字庫，直接打開原本的「篩選要背的字」
      st[0].classList.add('tm-click'); st[0].setAttribute('role', 'button'); st[0].title = '篩選新字：認得的劃掉，不認得的才排進來背';
      // v4（使用者「改寫成 +補充新字」）：原本另一顆「＋ 補充新字（今天還差 N 個字）」併進來（按鈕留在畫面裡但藏起來，點新字格就是按它）
      const tu0 = document.getElementById('cnrTopUp'), m = tu0 && /差 (\d+) 個/.exec(tu0.textContent);
      if (tu0) tu0.hidden = true;
      st[0].insertAdjacentHTML('beforeend', `<span class="tm-go">＋補充新字${m ? `<small>差 ${m[1]} 個</small>` : ''}</span>`);
      try { const nx = tuNextTx(p); if (nx) st[0].insertAdjacentHTML('beforeend', `<small class="tm-nx">下一組：${esc(nx)}</small>`); } catch (e) { /* */ }   // NEXTGRP1226
      st[0].onclick = () => tuClick();   // 最近用的是國中課本字庫：到單字分頁那一課；其他：補充新字視窗（建議＝最近用的字庫和卷）   // 新字還沒滿：開原本的補充新字視窗；滿了：tmScreen
    }
    if (st[1]) {
      st[1].classList.add('tm-sr'); set(st[1], '📖 複習', M ? (D < M ? `${D}/${M} 組` : '完成 ✓') : '今天沒有');
      const qx = card.querySelector('.cnr-qx');
      if (qx) { qx.classList.add('tm-qx'); qx.innerHTML = qx.classList.contains('done') ? qx.innerHTML.replace(/今日清心印 ✓\s*共/, '清心印 ✓ 共') : '✨ 全做完<b>有特殊機遇</b>'; st[1].appendChild(qx); }
      // v5（使用者「右上那個複習設計成點進去就開始複習」）：還有沒做的複習組 → 整格可點，從第一個沒做的複習組開始（跟原本點那一組一樣呼叫 play）
      const rk = p.groups.findIndex(g => !(g.b.fresh || g.b.stage === 1) && !g.done);
      if (rk >= 0) {
        st[1].classList.add('tm-click'); st[1].setAttribute('role', 'button'); st[1].title = '從還沒做的複習組開始';
        st[1].insertAdjacentHTML('beforeend', '<span class="tm-go tm-go2">▶ 開始複習</span>');
        st[1].onclick = () => { Speech.unlock(); play(p, rk); };
      }
    }
    card.querySelectorAll('p.muted').forEach(x => { if (/新字目標.*達成了/.test(x.textContent)) x.hidden = true; });   // 新字格已經有 ✓
    // v5：大按鈕＝整個今日任務（新字組＋複習組，照地圖順序）。原本的 onclick 本來就是「第一個還沒做的組」，只改字
    const go = document.getElementById('cnrGo'); if (go) go.textContent = '▶ 繼續今日任務';
    const fin = card.querySelector('.btn.big[disabled]'); if (fin) fin.textContent = '🎉 今日任務完成';
    const tu = document.getElementById('cnrTopUp'); if (tu) tu.textContent = tu.textContent.replace(/補充新字（今天還差 (\d+) 個字）/, '補新字（差 $1 個）');
    const tn = document.getElementById('cnrToNew'); if (tn) tn.textContent = tn.textContent.replace(/還有 (\d+) 個新單字排在後面.*$/, '還有 $1 個新字排隊 → 單字庫');
    if (gr && gl) { const t = [...gl.childNodes].find(n => n.nodeType === 3); if (t) t.textContent = '🎯 每天'; gr.appendChild(gl); }   // 每日目標新字 → 小膠囊
    const tt = gr && gr.querySelector('.tri-tip'); if (tt) { tt.title = tt.textContent; tt.textContent = `🔥 金幣×3・到 ${TRI.end().split(' ')[0]}`; }   // 點了一樣打開活動說明
    const big = card.querySelector('.btn.big') || [...card.children].find(x => x.tagName === 'P' && !x.hidden && x !== document.getElementById('cnrIntro'));
    const order = [sum, big, document.getElementById('cnrTv'), gr, document.getElementById('cnrModes')].filter(Boolean);
    [...order, ...[...card.children].filter(x => !order.includes(x))].forEach(x => card.appendChild(x));
    try { rvCapTop(p, card, gr); } catch (e) { /* */ }   // 每天最多複習幾組（2026-12-22）
  }
  // 新字格 → 篩新字（用原本的流程，不改篩選規則）：
  // ① 單字分頁目前選的字庫有「＋ 篩選要背的字」（國中課本、會考、托福…有分課／分卷的）或「＋ 篩新字，加一組」→ 直接打開它（篩完回單字分頁）
  // ② 目前是「自選影片單字」或這個字庫篩完了 → 回今日任務，打開「補充新字」的選字庫視窗（topUp：選字庫 → 篩字 → 回今日任務）
  // ③ 連補充的字庫都沒有 → 停在單字分頁，打開「📖 全部生字」
  function tmScreen() {
    showList('', 'new');
    const b = document.getElementById('cnrScrGo') || document.getElementById('cnrDeckGo');
    if (b) return b.click();
    if (deckInfo().some(d => (d.left || dkMiss(d.id)) && !isJH(d.id))) {
      showList('', 'today');
      const p = plan(), need = Math.max(SIZE, p.goal - p.doneNew - p.groups.filter(x => x.b.fresh).reduce((a, g) => a + g.ids.length, 0));
      return topUp(need);
    }
    const t = document.querySelector('.cnr-tg[data-t="cnrPanAll"]'), pan = document.getElementById('cnrPanAll');
    if (t && pan && pan.hidden) t.click();
    if (typeof toast === 'function') toast('新字都篩完了，下面是全部的組');
  }
  // 每個分頁都跑（bindHead）：今日任務分頁上的「完成今日複習 有特殊機遇」改成角落小徽章；閱讀分頁「繼續上次的探險」改成一行＋小徽章
  // RD1225 手機系統字放大時，分頁和閱讀上面幾排會擠在一起：放不下才把這幾排的字縮到剛好一排（文章的字不動）
  function fitHead() {
    if (!document.getElementById('rdCss')) { const st = document.createElement('style'); st.id = 'rdCss';
      st.textContent = `@media (max-width:600px){
.rd-seg{gap:6px!important}.rd-seg .btn{flex:1 0 auto!important;white-space:nowrap;min-height:44px;padding:6px 5px!important;font-size:calc(17px*var(--ft,1))!important;line-height:1.2}
#novelGate.ng-cont.tm-ng{min-width:0;max-width:calc(100vw - 32px)!important;box-sizing:border-box;flex-wrap:nowrap!important;min-height:44px;padding:4px 8px!important;margin:8px 0 6px!important;gap:5px!important;box-shadow:0 2px 0 #ffa94d!important}
#novelGate.tm-ng .ng-play{width:28px!important;height:28px!important;font-size:calc(14px*var(--ft,1))!important}#novelGate.tm-ng b{font-size:calc(16px*var(--ft,1))!important;white-space:nowrap}
#novelGate.tm-ng .tm-bdgs{flex:none;flex-wrap:nowrap}#novelGate.tm-ng .tm-bdg{font-size:calc(12px*var(--ft,1))!important;padding:1px 5px!important}
.cv-gb{font-size:calc(15px*var(--ft,1))!important}#cnrList:has(>.rd-seg)>*{min-width:0;max-width:calc(100vw - 32px);box-sizing:border-box}#cnrList:has(>.rd-seg)>.cnr-tabs{max-width:none}
body:has(.cnr-tabs) #gStreak{top:auto!important;right:auto!important;left:10px!important;margin:0!important;bottom:calc(18px + env(safe-area-inset-bottom))}body:has(.rd-seg) #gStreak{left:122px!important;font-size:14px;padding:4px 9px}body:has(.cnr-tabs):has(.lm-foot) #gStreak{bottom:calc(104px + env(safe-area-inset-bottom))}
}`;
      document.head.appendChild(st);
      addEventListener('resize', fitHead); try { document.fonts.ready.then(fitHead); } catch (e) { /* */ } }
    const tb = document.querySelector('.cnr-tabs.ex7');
    if (tb) { tb.style.removeProperty('--ft');
      if (innerWidth <= 480) { let tx = 0, fx = 0; const bs = [...tb.children].filter(b => b.offsetWidth);
        for (const b of bs) { const c = getComputedStyle(b); fx += parseFloat(c.paddingLeft) + parseFloat(c.paddingRight) + parseFloat(c.borderLeftWidth) + parseFloat(c.borderRightWidth);
          for (const n of b.childNodes) { if (n.nodeType !== 3) continue; const r = document.createRange(); r.selectNodeContents(n); tx += r.getBoundingClientRect().width; } }
        const room = tb.clientWidth - fx - (bs.length - 1) * (parseFloat(getComputedStyle(tb).columnGap) || 0) - 14;   // 每顆左右再留一點空
        if (tx > room && room > 0) tb.style.setProperty('--ft', Math.max(.5, room / tx).toFixed(3)); } }
    const gr = document.querySelector('.cv-grades');   // RD1225B 年級按鈕
    if (gr) { gr.style.removeProperty('--ft'); const wide = () => { const r = document.createRange(); return [...gr.children].some(b => { r.selectNodeContents(b); return r.getBoundingClientRect().width > b.clientWidth - 3; }); };
      if (innerWidth <= 600) for (let k = 1; wide() && k > .5;) gr.style.setProperty('--ft', (k -= .03).toFixed(2)); }
    for (const e of document.querySelectorAll('.rd-seg, #novelGate.tm-ng')) { e.style.removeProperty('--ft'); if (innerWidth > 600) continue;
      for (let k = 1; e.scrollWidth > e.clientWidth && k > .5;) e.style.setProperty('--ft', (k -= .03).toFixed(2)); }
  }
  function tmHead() {
    fitHead(); setTimeout(fitHead, 30);
    tmCssOn();
    const tg = document.querySelector('.cnr-tabs .qx-b .nqe-tag');
    if (tg) { let q = null; try { q = qxInfo(); } catch (e) { /* */ }
      const ok = tg.parentElement.classList.contains('ok');
      tg.parentElement.title = ok ? '今日清心印 ✓' : '完成今日複習，有特殊機遇';
      tg.textContent = ok ? '🌸✓' : q ? `✨ ${q.D}/${q.M}` : '✨'; }
    setTimeout(() => {
      const k = document.getElementById('novelGate');
      if (!k || !k.classList.contains('ng-cont') || k.classList.contains('tm-ng')) return;
      const ps = [...k.querySelectorAll('.ng-p')].map(x => x.textContent.trim());
      const sh = ps.map(t => t.replace(/^✨ 已找到 (\d+) 片碎片$/, '✨ 碎片$1').replace(/^🧩 鑰匙拼圖 (\d+) \/ (\d+)$/, '🧩 $1/$2').replace(/^再答對 (\d+) 題掉 1 片$/, '📝 $1題→1片'));
      k.classList.add('tm-ng'); k.title = ps.join('・');
      k.innerHTML = `<span class="ng-play">▶</span><b>繼續探險</b><span class="tm-bdgs">${sh.map(t => `<span class="tm-bdg">${esc(t)}</span>`).join('')}</span>`;   // onclick 綁在按鈕本身，照舊
    }, 0);
  }
  function tmMap(p) {
    try { tmTop(p); } catch (e) { /* 上方卡片排不好就維持原樣 */ }
    const list = document.getElementById('cnrList');
    const bats = list ? [...list.children].filter(x => x.classList.contains('cnr-batch')) : [];
    if (!bats.length) return;   // 今天沒有組：保留原本的空狀態文字
    lmCssOn(); tmCssOn();
    const map = document.createElement('div'); map.className = 'lm-map tm-map'; map.id = 'tmMap';
    map.innerHTML = '<svg class="lm-road" id="tmRoad"></svg><div class="lm-cloud" style="left:8%;top:14px"></div><div class="lm-cloud" style="left:64%;top:28px;animation-delay:-6s;transform:scale(.8)"></div>';
    bats[0].before(map);
    let r = 0, ni = -1, k = 0;
    for (const bt of bats) {
      const gw = bt.nextElementSibling && bt.nextElementSibling.classList.contains('cnr-groups') ? bt.nextElementSibling : null;
      const bs = gw ? [...gw.querySelectorAll('.cnr-g')] : [];
      const g0 = bs.length ? p.groups[+bs[0].dataset.i] : null;
      const gvB = !!(bs.length && bs[0].dataset.gv), st = gvB ? 2 : g0 ? (g0.b.fresh ? 1 : g0.b.stage || 1) : 1;   // 📘 文法複習站用複習的顏色
      // 段落木牌整塊拿掉：第幾天、幾個字看每組上面的小標籤就好（2026-12-23 使用者「那個黃色大框都很醜 拿掉」）
      for (const b of bs) {
        const gr = p.groups[+b.dataset.i] || { ids: [] }, x = TM_XS[r % TM_XS.length], L = x < 50;
        const row = document.createElement('div'); row.className = 'tm-row';
        row.innerHTML = `<span class="lm-dec" style="left:calc(${L ? 80 + (r % 3) * 5 : 5 + (r % 3) * 4}% - 13px);top:${18 + (r % 2) * 30}px">${TM_DEC[r % TM_DEC.length]}</span>`;
        const done = b.classList.contains('done'), now = !done && ni < 0;
        if (now) ni = k;
        b.classList.add('tm-n', TM_ST[st], L ? 'tm-L' : 'tm-R', done ? 'done' : now ? 'now' : 'todo');
        b.style.setProperty('--x', x + '%');
        b.insertAdjacentHTML('afterbegin', b.dataset.gv ? `<span class="tm-k">📘 文法・${b.dataset.n} 題</span><span class="tm-c">${done ? '💙' : '📘'}</span>` : `<span class="tm-k">${TM_KN[st]}・${gr.ids.length} 字</span><span class="tm-c">${done ? (st === 1 ? '📗' : '💜') : st === 1 ? '🌱' : '📖'}</span>`);
        row.appendChild(b); map.appendChild(row);
        r++; k++;
      }
      bt.remove(); if (gw) gw.remove();
    }
    // 終點
    const rv = qxRv(p), M = rv.length, D = rv.filter(g => g.done).length, allDone = ni < 0, tdOK = allDone && todayState(p).allOK;   // 終點寫「今日任務完成」要整個今日任務都完成（新字也到目標）
    if (allDone) setTimeout(() => dayStamp(true), 0);
    let sealed = false; try { sealed = !!(load().qxd || {})[ymd()]; } catch (e) { /* */ }
    sealed = M > 0 && (sealed || D >= M);
    const game = typeof Game !== 'undefined';
    const end = document.createElement('div'); end.className = 'tm-row tm-endr';
    end.innerHTML = M ? `<div class="tm-end ${sealed ? 'ok' : ''}"><span class="tm-endc">${tmSeal(sealed)}<span class="${allDone ? 'lm-chest-o' : ''}">${lmChest(allDone)}</span>${sealed && game ? '<span style="font-size:26px">🧩</span>' : ''}</span>
        <span class="tm-ex">${sealed ? `🌸 今日清心印 ✓${tdOK ? '　今日任務完成！' : ''}` : `終點：完成今日複習<br><b>✨ 有特殊機遇</b>`}</span></div>`
      : `<div class="tm-end ${tdOK ? 'ok' : ''}"><span class="tm-endc">${tmFlag}</span><span class="tm-ex">${tdOK ? '今日任務完成！🎉' : allDone && !todayState(p).newOK ? `新字還差 ${Math.max(0, p.goal - p.doneNew)} 個` : '今日終點'}</span></div>`;
    map.appendChild(end);
    const pip = document.createElement('div'); pip.className = 'lm-pip'; pip.innerHTML = LM_PIP; map.appendChild(pip);
    const bub = document.createElement('div'); bub.className = 'lm-bub'; bub.textContent = k > 1 && ni > 0 ? '接著走！' : '從這組開始！'; if (allDone) bub.hidden = true; map.appendChild(bub);
    const draw = () => {
      if (!map.isConnected) return;
      const R = map.getBoundingClientRect(), W = R.width, H = map.scrollHeight;
      const P = [...map.querySelectorAll('.tm-c, .tm-endc')].map(c => { const b = c.getBoundingClientRect(); return [b.left - R.left + b.width / 2, b.top - R.top + b.height / 2]; });
      const cv = Q => Q.map((q, i) => i ? `C ${Q[i - 1][0]} ${(Q[i - 1][1] + q[1]) / 2}, ${q[0]} ${(Q[i - 1][1] + q[1]) / 2}, ${q[0]} ${q[1]}` : `M ${q[0]} ${q[1]}`).join(' ');
      const dP = allDone ? P : P.slice(0, ni + 1), svg = map.querySelector('#tmRoad');
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
      svg.innerHTML = `<path d="${cv(P)}" fill="none" stroke="#e9d3a6" stroke-width="30" stroke-linecap="round"/><path d="${cv(P)}" fill="none" stroke="#f8ebcf" stroke-width="22" stroke-linecap="round"/>
        <path d="${cv(P)}" fill="none" stroke="#d9bf8c" stroke-width="4" stroke-dasharray="2 14" stroke-linecap="round"/>${dP.length > 1 ? `<path d="${cv(dP)}" fill="none" stroke="#8ce99a" stroke-width="14" stroke-linecap="round" opacity=".85"/>` : ''}`;
      const at = allDone ? P[P.length - 1] : P[ni];
      if (!at) return;
      const side = at[0] < W / 2 ? 1 : -1;
      const px = allDone ? at[0] - 100 : at[0] + side * 70, py = at[1] - (allDone ? 50 : 34);
      pip.style.left = px + 'px'; pip.style.top = py + 'px';
      bub.style.left = Math.min(W - bub.offsetWidth - 4, Math.max(4, px - bub.offsetWidth / 2 + side * (33 + bub.offsetWidth / 2))) + 'px'; bub.style.top = (py + 8) + 'px';
    };
    requestAnimationFrame(draw); setTimeout(draw, 350);
    if (window.ResizeObserver) new ResizeObserver(draw).observe(map); else window.addEventListener('resize', draw);
  }
  // ── 彈窗按 Enter＝按「好」（2026-12-21 使用者「系統跳出來 寶箱鑰匙拿到了 我要點好 但我想用 enter 就繼續」）──
  // 只管蓋住整個畫面的彈窗（直接掛在 body 底下、position:fixed、幾乎蓋滿畫面）和對戰結算框 .g-over。
  // 彈窗裡只有一顆按鈕 → Enter 就按它；有好幾顆 → 只按主按鈕，而且字要是「好／收下／繼續／知道了」這類安全的；刪除、花費、送出、兌換、退回一律不按。
  // 沒有彈窗時：練完一組的結果頁，Enter＝按「繼續下一組 ▶」（主按鈕；在輸入框裡、或游標停在別的按鈕上就不管）。
  // 按了就把這次 Enter 攔下來（capture 階段），底下的練習輸入框（例如聽寫）不會收到。沒有彈窗就完全不管。
  const EK_OK = /^[\s🎉✨🌸👍]*(好|好的|好喔|收下|開心收下|繼續|知道了|我知道了|太棒了|太好了|OK|關閉)/i;
  const EK_NO = /刪|花|買|賣|送出|送給|退回|兌換|使用|丟|付|扣|換|放棄|取消/;
  const ekVis = el => { if (!el || !el.isConnected) return false; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  function ekBox() {
    const ov = [...document.querySelectorAll('.g-over')].filter(ekVis).pop(); if (ov) return ov;
    const roots = [document.body, document.fullscreenElement].filter(Boolean);
    for (const root of roots.reverse()) {
      for (const el of [...root.children].reverse()) {
        if (!ekVis(el)) continue;
        const cs = getComputedStyle(el); if (cs.position !== 'fixed') continue;
        const r = el.getBoundingClientRect(); if (r.width < innerWidth * 0.9 || r.height < innerHeight * 0.85) continue;
        return el;
      }
    }
    return null;
  }
  function ekPick(box) {
    const bs = [...box.querySelectorAll('button, .btn, [role=button]')].filter((b, i, a) => ekVis(b) && !b.disabled && !a.some(o => o !== b && o.contains(b)));
    if (!bs.length || bs.length > 3) return null;
    const txt = b => (b.textContent || '').trim();
    if (bs.length === 1) return EK_NO.test(txt(bs[0])) ? null : bs[0];
    const ok = bs.filter(b => (b.classList.contains('primary') || b.id === 'gOk') && EK_OK.test(txt(b)) && !EK_NO.test(txt(b)));
    return ok.length === 1 ? ok[0] : null;
  }
  document.addEventListener('keydown', e => {
    if (e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    const sp = e.key === ' ' || e.code === 'Space';
    if (e.key !== 'Enter' && !sp) return;
    const box = ekBox();
    const t = e.target, typing = t && (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && !/^(button|submit|checkbox|radio)$/i.test(t.type)) || t.isContentEditable);
    if (!box) {   // 沒有彈窗：練完一組的結果頁（有「送你 1 片鑰匙拼圖」那頁）→ Enter＝按主按鈕「繼續下一組 ▶」，倒數中也立刻繼續
      if (sp || typing) return;
      const ae = document.activeElement; if (ae && ae !== document.body && ae.matches('button, a[href], [role=button], input, select, textarea')) return;   // 游標停在別的按鈕上：Enter 照瀏覽器原本的（按那顆）
      const rb = [...document.querySelectorAll('.pr-actions.pr-act1 button.primary')].filter(ekVis).pop();
      if (!rb || rb.disabled || rb.dataset.ek || EK_NO.test(rb.textContent || '')) return;
      rb.dataset.ek = '1';   // 只按一次
      e.preventDefault(); e.stopImmediatePropagation();
      rb.click(); return;
    }
    if (typing && box.contains(t)) return;   // 彈窗自己的輸入框：照原本的
    if (sp && typing) return;   // 空白鍵在輸入框裡就是打字
    const b = ekPick(box); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    b.click();
  }, true);
  // SPW1_20261225 讀故事讀完（純聽讀、邊讀邊背都算）：英文句數從故事頁數（同網域），每句 0.5 修練點＋300 金幣，每一段只給一次；待不到每句 2 秒不算
  function lmRdPay(key, f, t0, n0) {   // n0＝番外頁自己報的句數（SP1FIX_20261225）
    try {
      const st = load(); st.spw = st.spw || {}; if (st.spw[key]) return;
      let n = +n0 || 0; if (!n) try { const tx = f.contentDocument.body.innerText || ''; n = (tx.match(/[A-Za-z][^.!?\n]*[.!?]/g) || []).length; } catch (e) { n = 0; }
      n = Math.min(60, n); if (n < 1 || Date.now() - t0 < n * 2000) return;
      st.spw[key] = Array.from({ length: n }, (_, i) => i); st.hw3 = { ...(st.hw3 || {}), [key]: 1 }; save(st); ptAdd('s', Math.max(0, n - (st.spw['rdk:' + key + '~s'] || []).filter(i => i < n).length) / 2);   /* FX7_TDP1_20261226 */ try { hgSettle(); } catch (e) { /* */ }
      if (SPK_COIN && typeof Game !== 'undefined' && Game.earn && (!Game.on || Game.on())) { const got = Game.earn('spw:' + key, 300 * n) || 0; if (got) { try { spkCoinSnd(false); } catch (e) { /* */ } setTimeout(() => toast(`📖 讀完這一段 +${got.toLocaleString()} 金幣`, 2500), 300); } }
    } catch (e) { /* */ }
  }
  // FX7_RDS1_20261226 使用者 12-26「導讀有時想跳過，每篇底部做一顆讀完了、開始背單字的按鈕，捲到底就能按，也就通關」
  //   按了＝這一站打勾（和念完一樣，接著 lmGo 開單字站）；金幣、修練點只算已經念過／看過的句子（照句給的不動），不給整支念完的光陰沙、整支看完的金幣
  // FX7_TDP1_20261226 使用者 12-26：國中南一 七上 第 1 課第一天，短文跟讀只播今天那 9 句就結束，畫面卻列整篇 36 句（以為播到一半壞了）
  //   地圖上的短文跟讀：只列今天這一段（前面的段收成一列可以點開，後面的不列），最後「今天到這裡，明天接著看」＋「讀完了」按鈕
  //   只藏 DOM（.cv-s 的 data-i、d.sents 的編號都不動：時間、標亮、跟讀、spk／spw 存檔都照舊）
  function lmTdpCut(sp) {
    const ss = document.getElementById('cvSents'), r = sp.v.ri; if (!ss || !r) return;
    const rows = [...ss.querySelectorAll('.cv-s[data-i]')]; if (!rows.length) return;
    const pre = rows.filter(e => +e.dataset.i < r[0]), aft = rows.filter(e => +e.dataset.i > r[1]), M = +sp.v.pm || 1, N = +sp.v.no || 1;
    aft.forEach(e => { e.style.display = 'none'; });
    const shw = () => pre.forEach(e => { e.style.display = sp.tdpOpen ? '' : 'none'; });
    shw();
    const hd = document.createElement('div'); hd.className = 'tdp-hd'; hd.style.cssText = 'padding:8px 6px 4px;display:flex;flex-wrap:wrap;gap:8px;align-items:center';
    hd.innerHTML = (M > 1 ? `<b style="font-size:18px;color:#1c4fb8">📖 今天第 ${N} 段，共 ${M} 段</b>` : '')
      + (pre.length ? `<button type="button" class="tdp-pre" style="font:inherit;font-size:16px;border:2px solid #dbe1ea;background:#fff;color:#4b5563;border-radius:12px;padding:6px 12px;min-height:40px;cursor:pointer"></button>` : '');
    const tb = hd.querySelector('.tdp-pre');
    const lab = () => { if (tb) tb.textContent = sp.tdpOpen ? `▾ 收起前面讀過的 ${pre.length} 句` : `▸ 前面讀過的 ${pre.length} 句（點開看）`; };
    lab();
    if (tb) tb.onclick = e => { e.stopPropagation(); sp.tdpOpen = !sp.tdpOpen; shw(); lab(); };
    if (hd.innerHTML) ss.insertBefore(hd, rows[0]);
    const en = document.createElement('div'); en.className = 'tdp-end'; en.style.cssText = 'padding:14px 6px 2px;text-align:center;font-size:18px;font-weight:700;color:#2f9e44';
    en.textContent = N >= M ? '整篇讀完了 👏' : '今天到這裡，明天接著看 👋';
    ss.appendChild(en);
  }
  // 沒有真的影片（短文朗讀 st_／sh_、mp3 音檔）：按鈕、提示寫「純聽讀」
  function tdpAud(d) { try { return /^(st|sh)_/.test(String(d.yt || d.id || '')) || /\.(mp3|m4a|aac|wav)(\?|$)/i.test(OWNMP4[d.yt] || ''); } catch (e) { return false; } }
  // 「讀完了，開始背單字」：+2 修練點，每一段一次。記在 st.spw['rdk:<影片 id>~<第幾段>']＝今天還沒念／聽過的 4 句（同步時 spw 是兩台聯集，不會重給）
  //   總數（ptInfo）只算還沒真的念／聽過的那幾句：之後真的念完這段＝照原本的點數，已經給的 2 點不會重複；金幣不動（不碰 spw[影片 id]、spwc、hw3）
  function rdkHas(st, id, i) { try { const P = 'rdk:' + id + '~', w = st.spw || {}; for (const k in w) if (k.startsWith(P) && Array.isArray(w[k]) && w[k].includes(i)) return true; } catch (e) { /* */ } return false; }
  function lmRdkPay(sp, h) {
    try {
      if (!h || !h.idx || !h.did || !sp || !sp.v) return 0;
      const id = h.did, key = 'rdk:' + id + '~' + (sp.v.no != null ? sp.v.no : sp.v.id), st = load(); st.spw = st.spw || {};
      if (st.spw[key]) return 0;
      const a = (st.spk || {})[id] || [], b = Array.isArray(st.spw[id]) ? st.spw[id] : [];
      const m = h.idx().filter(i => !a.includes(i) && !b.includes(i) && !rdkHas(st, id, i)).slice(0, 4);
      st.spw[key] = m; save(st); if (m.length) ptAdd('s', m.length / 2);
      return m.length / 2;
    } catch (e) { return 0; }
  }
  // 故事頁（gs）的「讀完了」：同樣 2 點，key＝lmRdPay 的 key；之後真的讀完那段，lmRdPay 照句數給、扣掉這 2 點
  function lmRdkKey(key) {
    try {
      const st = load(); st.spw = st.spw || {}; const k = 'rdk:' + key + '~s'; if (st.spw[k] || st.spw[key]) return 0;
      st.spw[k] = [0, 1, 2, 3]; save(st); ptAdd('s', 2); setTimeout(() => toast('📖 讀完這一段 +2 修練點', 2500), 400); return 2;
    } catch (e) { return 0; }
  }
  function lmRdkAdd(sp, me, H) {
    lmCrTop(sp, me, H);   // CRD1_20261226 右上角「下一段 ▶」
    const ss = document.getElementById('cvSents'); if (!ss || !sp.lm || document.getElementById('lmRdk')) return;
    const w = document.createElement('div'); w.className = 'lm-rdk'; w.style.cssText = 'padding:20px 12px calc(28px + env(safe-area-inset-bottom));text-align:center';
    w.innerHTML = '<button class="btn primary big" id="lmRdk" type="button" style="width:100%;max-width:520px;font-size:20px">✅ 讀完了，開始背單字 ▶</button><p class="muted small" style="margin:6px 0 0">不用全部念完也能往下走' + (typeof Game !== 'undefined' && Game.earn && (!Game.on || Game.on()) ? '；金幣只算真的念過、聽過的句子' : '') + '<br>按了 +2 修練點（每一段一次）'   /* FX7_TDP1_20261226 */ + '</p>';
    ss.after(w);
    let busy = false;
    w.querySelector('button').onclick = () => {
      if (busy || me !== tok || spMode !== sp) return; busy = true;
      const { d, l, k } = sp.lm;
      try { const h = H(); if (h && h.stop) h.stop(); } catch (e) { /* */ }
      const pg = lmRdkPay(sp, (() => { try { return H(); } catch (e) { return null; } })());   // FX7_TDP1_20261226
      const og = lmCrOg && (lmCrOg.d !== d || lmCrOg.l !== l) ? lmCrOg : null;   // CRD1_20261226 續讀別課：回原本那一課
      spFsExit(); stopRun(); lmMark(d, l, k); lmCrOg = null; lmCrWords(og || { d, l }, { d, l, k });
      if (pg) setTimeout(() => toast(`📖 讀完這一段 +${pg} 修練點`, 2500), 400);
    };
  }
  // CRD1_20261226 跟讀讀完之後的下一篇：同一課後面還沒讀的跟讀；這課後面沒有 → 下一課的第 1 段（還沒讀過才算）
  async function lmCrFind(d, l, k) {
    const R = lmRec(lmSt(), d, l), steps = await lmRoute(d, l), i = steps.findIndex(x => x.k === k); if (i < 0) return null;
    const nx = steps.slice(i + 1).find(x => x.t === 'spk' && !lmIsDone(R, x)); if (nx) return { d, l, st: nx };
    const LL = lmLesList(d), li = LL.indexOf(l), l2 = li < 0 ? '' : LL[li + 1]; if (!l2) return null;
    const R2 = lmRec(lmSt(), d, l2), s2 = await lmRoute(d, l2), f = s2.find(x => x.t === 'spk');
    return f && !lmIsDone(R2, f) ? { d, l: l2, st: f } : null;
  }
  async function lmCrAsk(d, l, k, O) {
    const t0 = tok; let nr = null; try { nr = await lmCrFind(d, l, k); } catch (e) { nr = null; }
    if (!nr) { toast('跟讀完成 ✓ 接著練這一段的單字', 2000); return lmCrWords(O, { d, l, k }); }
    const n0 = lmBackN; await new Promise(r => { const f = () => (riteOn() ? setTimeout(f, 400) : r()); setTimeout(f, 300); });   // 蓋章的畫面收下了再問
    if (lmBackN !== n0 || tok !== t0 || document.querySelector('.cnr-dlg')) return;   // 這中間按了上一頁、開了別的：不問
    let lab = '▶ 開始背單字'; try { lab = await lmNextLabel(O.d, O.l); } catch (e) { /* */ }
    if (/^(回地圖|看今天的進度)/.test(lab)) lab = '📍 ' + lab; else if (!/^▶/.test(lab)) lab = '▶ ' + lab;
    const lk = lmLastK, ch = [...lmCrCh], cur = { d, l, k };
    { const n = ch.length + 1; let qq = []; try { qq = await lmCrWq([...ch, cur]); } catch (e) { qq = []; } if (qq.length > 1 && n > 1) lab = `▶ 背這 ${n} 篇的 ${qq.length} 組單字`; else if (qq.length === 1 && (qq[0].d !== O.d || qq[0].l !== O.l)) lab = `▶ 開始背單字（${qq[0].l}）`; }
    const wq = lmWq ? { q: lmWq, o: lmWqO } : null; if (wq) lab = '▶ 繼續背單字';   // 背單字中途按了回跟讀
    lmOpen(O.d, O.l); lmCrCh = ch; if (wq) { lmWq = wq.q; lmWqO = wq.o; lmWqA = true; }
    const sub = nr.l !== l ? `${nr.l}・第 1 段` : `${nr.st.name || '下一段'}${nr.st.day ? `（第 ${nr.st.day} 天的）` : ''}`;
    const w = document.createElement('div'); w.className = 'cnr-dlg';
    w.innerHTML = `<div class="cnr-dbox" style="max-width:420px"><div class="cnr-dt">讀完了 ✓</div>`
      + `<button type="button" class="btn primary big" id="lmCrGo" style="width:100%;margin:12px 0 10px">${esc(lab)}</button>`
      + `<button type="button" class="btn big" id="lmCrNx" style="width:100%;margin:0 0 10px;line-height:1.3">📖 續讀下一篇<br><small style="font-size:15px;font-weight:400">${esc(sub)}</small></button>`
      + `<button type="button" class="btn" id="lmCrMap" style="width:100%">📍 回地圖</button>`
      + `<p class="muted small" style="margin:10px 0 0">先讀的那篇會記成讀完；單字、複習、文法還是要回來做。</p></div>`;
    document.body.appendChild(w);
    let pushed = false;
    const tm = setTimeout(() => { if (!w.isConnected) return; history.pushState({ ...(history.state || {}), tuDlg: 1 }, ''); pushed = true; dlgPop = () => w.remove(); }, 600);
    const close = then => { clearTimeout(tm); w.remove(); if (pushed) { pushed = false; dlgPop = then || (() => {}); history.back(); } else if (then) then(); };
    w.querySelector('#lmCrGo').onclick = () => close(() => { if (wq && lmWq) { lmWqA = false; lmLastK = null; return lmGo(O.d, O.l); } lmCrWords(O, cur, lk); });
    w.querySelector('#lmCrNx').onclick = () => close(() => { lmVD = null; lmCrCh.push(cur); lmRun(nr.d, nr.l, nr.st, O); });
    w.querySelector('#lmCrMap').addEventListener('click', () => { lmCrCh = []; lmWq = null; lmWqO = null; });
    w.querySelector('#lmCrMap').onclick = () => close();
  }
  // CRD1_20261226 跟讀畫面右上角「下一段 ▶」：隨時可以跳到下一段（同一課下一天的跟讀；最後一段接下一課第 1 段）。
  //   沒讀完就按＝先跳過去看：這一段不算完成、不給點數（只停掉、不記）；整個版本最後一段沒有下一段就不出現
  async function lmCrTop(sp, me, H) {
    const t = document.getElementById('cvTitle'); if (!t || !sp.lm || document.getElementById('spNx')) return;
    const { d, l, k } = sp.lm; let nr = null;
    try {
      const steps = await lmRoute(d, l), i = steps.findIndex(x => x.k === k), nx = i < 0 ? null : steps.slice(i + 1).find(x => x.t === 'spk');
      if (nx) nr = { d, l, st: nx };
      else if (i >= 0) { const LL = lmLesList(d), li = LL.indexOf(l), l2 = li < 0 ? '' : LL[li + 1]; if (l2) { const f = (await lmRoute(d, l2)).find(x => x.t === 'spk'); if (f) nr = { d, l: l2, st: f }; } }
    } catch (e) { nr = null; }
    if (!nr || me !== tok || spMode !== sp || !t.isConnected || document.getElementById('spNx')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'spNx'; b.className = 'sp-fsb';
    b.style.cssText = 'margin-left:auto;background:#2f9e44;color:#fff;font-size:15px;padding:9px 12px;white-space:nowrap';
    b.textContent = '下一段 ▶'; b.title = nr.l !== l ? `${nr.l}・第 1 段` : (nr.st.name || '下一段');
    const ss = document.getElementById('cvSents');
    if (innerWidth < 520 && ss) {   // CRD2_20261227 窄螢幕：不放在影片上面那排（會蓋住跟讀開關和第幾句）
      let hd = ss.querySelector('.tdp-hd'); if (!hd) { hd = document.createElement('div'); hd.className = 'tdp-hd'; hd.style.cssText = 'padding:8px 6px 4px;display:flex;flex-wrap:wrap;gap:8px;align-items:center'; ss.prepend(hd); }
      b.style.cssText = 'margin-left:auto;border:0;background:#2f9e44;color:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-size:16px;font-weight:800;white-space:nowrap;min-height:40px;cursor:pointer';
      b.className = ''; hd.appendChild(b);
    } else {
      const fs = document.getElementById('spFs'); if (fs) { t.insertBefore(b, fs); fs.style.marginLeft = '6px'; } else t.appendChild(b);
    }
    let busy = false;
    b.onclick = e => {
      e.stopPropagation(); if (busy || me !== tok || spMode !== sp) return; busy = true;
      const O = lmCrOg || { d, l };
      try { const h = H(); if (h && h.stop) h.stop(); } catch (er) { /* */ }
      stopRun(); lmVD = null; toast(nr.l !== l ? `📖 接著讀${nr.l}` : '📖 接著讀下一段', 1800);
      lmRun(nr.d, nr.l, nr.st, O);
    };
    // 使用者 23:40「尾也能寫續讀下一篇」：底下「讀完了」旁邊再一顆＝這一段算讀完（+2 修練點，每段一次，同「讀完了」），接著讀下一篇
    const rk = document.getElementById('lmRdk');
    if (rk && !document.getElementById('lmCrRd')) {
      const c = document.createElement('button'); c.type = 'button'; c.id = 'lmCrRd'; c.className = 'btn big';
      c.style.cssText = 'width:100%;max-width:520px;font-size:19px;margin-top:10px;line-height:1.3';
      c.innerHTML = '📖 讀完了，續讀下一篇 ▶<br><small style="font-size:15px;font-weight:400"></small>';
      c.querySelector('small').textContent = nr.l !== l ? `${nr.l}・第 1 段（單字之後再背）` : `${nr.st.name || '下一段'}（單字之後再背）`;
      rk.after(c);
      c.onclick = () => {
        if (busy || me !== tok || spMode !== sp) return; busy = true;
        const O = lmCrOg || { d, l };
        try { const h = H(); if (h && h.stop) h.stop(); } catch (er) { /* */ }
        const pg = lmRdkPay(sp, (() => { try { return H(); } catch (er) { return null; } })());
        spFsExit(); stopRun(); lmMark(d, l, k); lmVD = null; lmCrCh.push({ d, l, k });
        if (pg) setTimeout(() => toast(`📖 讀完這一段 +${pg} 修練點`, 2500), 400);
        lmRun(nr.d, nr.l, nr.st, O);
      };
    }
  }
  // CRD1_20261226 背單字畫面「🎤 回跟讀」：回這一天的跟讀；背到第幾項第幾個字另外記（R.atw），讀完按「開始背單字」從那裡接著背
  async function lmToSpk(lm, r) {
    let sk = null; try { const steps = await lmRoute(lm.d, lm.l), w = steps.find(x => x.k === lm.k); if (w && w.t === 'word') sk = steps.find(x => x.t === 'spk' && (x.day || 1) === (w.day || 1)); } catch (e) { sk = null; }
    const bk = document.getElementById('cnrBack'); if (!sk || run !== r || !bk || document.getElementById('lmToSpk')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'lmToSpk'; b.className = bk.className; b.textContent = '🎤 回跟讀'; b.style.marginLeft = '8px';
    bk.after(b);
    b.onclick = () => {
      if (run !== r) return;
      try { const s = lmSt(), R = lmRec(s, lm.d, lm.l); R.atw = { k: lm.k, si: r.si || 0, i: r.i || 0, t: Date.now() }; R.t = Date.now(); save(s); } catch (e) { /* */ }
      const og = lmCrOg; stopRun(); lmVD = null; lmRun(lm.d, lm.l, sk, og || undefined);
    };
  }
  // CRD1_20261226 續讀的單字組背完一組：再背下一組，或往下走（剛背完那一天接下來的站）
  async function lmWqAsk(d, l, left) {
    const n0 = lmBackN, t0 = tok; await new Promise(r => { const f = () => (riteOn() ? setTimeout(f, 400) : r()); setTimeout(f, 300); });
    if (lmBackN !== n0 || tok !== t0 || document.querySelector('.cnr-dlg')) return;
    const lk = lmLastK, O = lmWqO, q = left[0];
    let lab = '▶ 往下走'; try { const steps = await lmRoute(d, l); lab = lmNxLab(d, l, steps, lmRec(lmSt(), d, l), lk, 0); } catch (e) { /* */ }
    if (/^(回地圖|看今天的進度)/.test(lab)) lab = '📍 ' + lab; else if (!/^▶/.test(lab)) lab = '▶ 往下走・' + lab;
    lmOpen(d, l);
    const w = document.createElement('div'); w.className = 'cnr-dlg';
    w.innerHTML = `<div class="cnr-dbox" style="max-width:420px"><div class="cnr-dt">這一組背完了 ✓</div>`
      + `<button type="button" class="btn primary big" id="lmWqGo" style="width:100%;margin:12px 0 10px;line-height:1.3">📖 再背下一組<br><small style="font-size:15px;font-weight:400"></small></button>`
      + `<button type="button" class="btn big" id="lmWqNo" style="width:100%;margin:0 0 10px">${esc(lab)}</button>`
      + `<button type="button" class="btn" id="lmWqMap" style="width:100%">📍 回地圖</button>`
      + `<p class="muted small" style="margin:10px 0 0">今天沒背完的組不會漏掉，下次打開地圖就從那一組開始。</p></div>`;
    w.querySelector('#lmWqGo small').textContent = `${q.st.name}${q.l !== l ? `（${q.l}）` : ''}・還有 ${left.length} 組`;
    document.body.appendChild(w);
    let pushed = false;
    const tm = setTimeout(() => { if (!w.isConnected) return; history.pushState({ ...(history.state || {}), tuDlg: 1 }, ''); pushed = true; dlgPop = () => w.remove(); }, 600);
    const close = then => { clearTimeout(tm); w.remove(); if (pushed) { pushed = false; dlgPop = then || (() => {}); history.back(); } else if (then) then(); };
    w.querySelector('#lmWqGo').onclick = () => close(() => { lmWq = left; lmWqO = O; lmWqA = true; lmVD = null; lmRun(q.d, q.l, q.st, O); });
    w.querySelector('#lmWqNo').onclick = () => close(() => { lmLastK = lk; lmGo(d, l); });
    w.querySelector('#lmWqMap').onclick = () => close();
  }
  // CRD1_20261226 這幾篇（續讀讀完的＋剛讀完的）那幾天還沒背的單字組
  async function lmCrWq(list) {
    const out = [], seen = new Set();
    for (const e of list) {
      const key = e.d + '|' + e.l + '|' + e.k; if (seen.has(key)) continue; seen.add(key);
      const steps = await lmRoute(e.d, e.l), sp = steps.find(x => x.k === e.k); if (!sp) continue;
      const R = lmRec(lmSt(), e.d, e.l), dy = sp.day || 1;
      steps.filter(x => x.t === 'word' && (x.day || 1) === dy && !lmIsDone(R, x)).forEach(x => { if (!out.some(y => y.d === e.d && y.l === e.l && y.st.k === x.k)) out.push({ d: e.d, l: e.l, st: x }); });
    }
    return out;
  }
  // 讀完這一篇、要去背單字：續讀過好幾篇 → 排好那幾篇的單字組一組一組背；只有一篇 → 照舊
  async function lmCrWords(O, cur, lk) {
    if (lmWq && lmWq.length) { lmCrCh = []; lmWqA = false; lmLastK = null; return lmGo(O.d, O.l); }   // 背單字中途回跟讀：回去接著背那一組
    const list = [...lmCrCh, cur]; lmCrCh = [];
    let q = []; try { q = await lmCrWq(list); } catch (e) { q = []; }
    if (q.length > 1 || (q.length === 1 && (q[0].d !== O.d || q[0].l !== O.l))) { lmWq = q; lmWqO = O; lmWqA = false; if (q.length > 1) toast(`📖 讀了 ${list.length} 篇，接著背這 ${q.length} 組單字`, 2600); lmLastK = null; return lmGo(q[0].d, q[0].l); }
    lmLastK = lk === undefined ? lmLastK : lk; return lmGo(O.d, O.l);
  }
  function lmVidEnd(sp, me) {
    const box = document.getElementById('cvEnd'); if (!box) return;
    const { d, l, k } = sp.lm, og = lmCrOg && (lmCrOg.d !== d || lmCrOg.l !== l) ? lmCrOg : null;   // CRD1_20261226
    lmMark(d, l, k); lmCrOg = null;
    if (me !== tok) return;
    spFsExit(); stopRun(); return lmCrAsk(d, l, k, og || { d, l });   // CRD1_20261226 有下一篇：問要背單字還是續讀   // 直接走下一步，不用再按（2026-12-21 使用者）
    box.innerHTML = `<button class="cv-end-main" data-e="go">▶ 下一步<small>這一段跟讀完成 ✓</small><small id="cvEndCd"></small></button>
      <div class="cv-end-row"><button data-e="map">📍 學習地圖<small>看整課路線</small></button><button data-e="again">🔁 再看一次<small>從頭播</small></button></div>`;
    box.hidden = false;
    let cd = 3;
    const tick = () => { const el = document.getElementById('cvEndCd'); if (me !== tok || box.hidden || !el || cd == null) return; if (cd <= 0) { box.querySelector('[data-e="go"]').click(); return; } el.textContent = `${cd} 秒後自動開始`; cd--; setTimeout(tick, 1000); };
    tick();
    let busy = false;
    box.onclick = e => {
      const b = e.target.closest('[data-e]'); if (!b || busy) return;
      cd = null; const a = b.dataset.e;
      if (a === 'again') { box.hidden = true; sp.stopped = false; try { player.seekTo(sp.v.t0 || 0, true); player.playVideo(); } catch (err) { /* */ } return; }
      busy = true; spFsExit();
      if (a === 'map') return lmOpen(d, l);
      stopRun(); lmGo(d, l);
    };
  }

  // 魔物挑戰（battle.js）用：最近幾天看影片學單字讀過的新字＋今天複習過的組（{w, zh}）
  // 大字庫（會考、高中…）的字要先載入才查得到（「我的角色」頁平常不會載），所以是 async
  async function recentWords(days = 3) {
    const out = [];
    try { await loadDecks(); } catch (e) { /* */ }
    try {
      const s = load(), by = new Map(allP().map(w => [w.id, w])), seen = new Set();
      const add = id => { const w = by.get(id); if (w && w.w && w.zh && !badW(w) && !seen.has(w.w)) { seen.add(w.w); out.push({ w: w.w, zh: w.zh }); } };
      for (let i = 0; i < days; i++) { const d = new Date(); d.setDate(d.getDate() - i); ((s.learn || {})[ymd(d)] || []).forEach(add); }
      try { plan().groups.filter(g => g.done).forEach(g => g.ids.forEach(add)); } catch (e) { /* */ }
    } catch (e) { /* */ }
    return out;
  }
  window.CnnRead = { lmCur: () => { try { return (load().lmap || {}).cur || null; } catch (e) { return null; } }, ptAdd, ptInfo: () => { try { return ptInfo(); } catch (e) { return null; } }, openMap: lmOpen, qxInfo: () => { try { return qxInfo(); } catch (e) { return null; } }, yushi: () => { try { return yushi(); } catch (e) { return null; } }, yzLine: () => { try { return yzLine(); } catch (e) { return ''; } }, ysLine: () => { try { return ysLine(); } catch (e) { return ''; } }, ysTick: () => ysSoon(300), gsPic: () => GS_PIC, recentWords, entryHtml, bindEntry, open: enter, openTest, bindGrowth, bindHomeCard, _plan: plan, _markDone: markDone, _jhGroups: jhGroups, recNo, recIdx };
})();
