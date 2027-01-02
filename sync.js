// 雲端同步學習紀錄：用「代號＋密碼」把這台裝置的學習紀錄和雲端（Cloudflare）合併。
// - 打開網頁時：先從雲端拿最新紀錄，合併後才開始（沒網路就直接用這台的）
// - 學習中有變動：約 20 秒後、或離開／切到背景時，自動存上雲端
// - 一般版和冒險版各存各的（<script src="sync.js" data-ver="..."> 決定）；代號密碼兩版共用
// - 不存真名、不存錄音；發音練習的會員密碼不會上傳
(function () {
  const API = 'https://jhvocab-pron.s41335.workers.dev/sync';
  const me = document.currentScript;
  const VER = (me && me.dataset.ver) || (location.pathname.includes('jhvocab-game') ? 'jhvocab-game' : 'jhvocab');
  const MAIN = VER;                       // 主要學習紀錄（字、組別、每日次數、設定）
  const LWW = VER === 'jhvocab-game'      // 其他存檔：以「最後改的那台」為準
    ? ['jhvocab-game:rpg', 'jhvocab-game:tank', 'jhvocab-game:pron', 'jhvocab-game:cnnread', 'jhvocab-game:coinx', 'jhvocab-game:kids']
    : ['jhvocab:pron', 'jhvocab:cnnread', 'jhvocab:coinx', 'jhvocab:kids'];   // kids：家長帳號底下的小孩（只有冒險版／單字術用）   // coinx：在其他網站賺的金幣（coins.js），冒險版打開時加進金幣
  const KEYS = [MAIN, ...LWW];
  const ACC = 'jhvocab-sync';             // { id, pw } 或 { skip: true }
  const META = 'jhvocab-sync:' + VER;     // { t: {key: 修改時間}, cloudT, dirty, last, err }
  const ls = window.localStorage;
  const rawSet = Storage.prototype.setItem, rawGet = Storage.prototype.getItem;
  const get = k => { try { return rawGet.call(ls, k); } catch (e) { return null; } };
  const put = (k, v) => { try { rawSet.call(ls, k, v); } catch (e) { /* ignore */ } };
  const parse = s => { try { return JSON.parse(s); } catch (e) { return null; } };

  let acc = parse(get(ACC)) || {};
  const meta = Object.assign({ t: {}, cloudT: 0, dirty: false, last: 0, err: '' }, parse(get(META)) || {});
  const saveMeta = () => { if (mineNow()) put(META, JSON.stringify(meta)); };   // SAVEGUARD20261225 這台已經換成別人：不寫到別人名下
  const saveAcc = () => put(ACC, JSON.stringify(acc));
  const on = () => !!(acc.id && acc.pw);
  let cloud = null;      // 上次跟雲端對齊時，雲端的內容（合併用）
  let frozen = false;    // 換成雲端資料、準備重新整理時，不讓舊畫面再寫回去
  let timer = null, busy = false;

  /* ---------- 記錄哪個存檔什麼時候改過 ---------- */
  /* ===== SAVEGUARD20261225 存檔保護（使用者 12-25：換裝置自動登出；同一台換帳號，另一個分頁把存檔寫到別人名下） =====
     1. 這一頁登入的是誰，要和這台現在記的一樣才能寫、才能上傳；不一樣就停用這一頁。
     2. 冒險版存檔、靈魚池標明是誰的（_own＝代號算出來的號碼），不符就不上傳、不合併。
     3. 這兩份改成三方合併：只把這台新增、改掉的部分加到雲端那份，不再整份比時間。
        每次上傳都編號（q），先把當時這台的內容記在這台（BASE 的 e）；雲端那份的 _ack 寫著「這台算到第幾號」，
        對照編號就知道哪些已經算過。回應斷掉、頁面關掉都分得出來，不會加兩次。
        _n＝第幾次存上雲端（只會變大）：比我們見過的小，就是舊版網頁把舊的蓋上去了，不採用，改用上次拿到的好的那份（g）。
     ※ 用寫雲端的方式還原某人的存檔時：_n 設成目前的加 1，_own、_ack 照抄目前雲端的，t 設成當下；不然會被當成舊的。 */
  const SAFE = VER === 'jhvocab-game' ? ['jhvocab-game:rpg', 'jhvocab-game:tank'] : [];
  const BASE = 'jhvocab-sync:base:' + VER, OUT = 'jhvocab-sync:out:' + VER, BAKS = () => 'jhvocab-sync:old:' + VER + ':' + UID();
  const MINE = ['cnr-novelq', 'cnr-rtpend', 'cnr-segdone', 'spin-local', 'kp-day', 'cnr-xtd', 'cnr-duel', 'cnr-tri', 'cnr-gmx', 'cnr-snp', 'bt-recent'];   // 今天拿過什麼的記號：每個人分開
  const hash = t => { let h = 5381, g = 52711; for (const c of String(t)) { const n = c.codePointAt(0); h = Math.imul(h, 33) ^ n; g = Math.imul(g, 31) + n; } return (h >>> 0).toString(36) + (g >>> 0).toString(36); };
  const UID = id => { const x = id === undefined ? acc.id : id; return x ? hash('own:' + String(x).toLowerCase()) : ''; };
  const mineNow = () => ((parse(get(ACC)) || {}).id || '') === (acc.id || '');
  const isO = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const foreign = v => !!(v && v._own && v._own !== UID());
  const seen = {};   // 這一頁的程式手上是從哪一份開始的
  const mark = (k, s) => { if (SAFE.includes(k)) seen[k] = s; };   // game.js／fish.js 讀存檔時叫
  // 別的分頁也會改這台的「什麼時候改過」：一起算
  function fold() {
    if (!mineNow()) return;
    const m = parse(get(META)); if (!m) return;
    for (const [k, t] of Object.entries(m.t || {})) if ((+t || 0) > (+meta.t[k] || 0)) meta.t[k] = +t;
    if (m.dirty && !busy) meta.dirty = true;
  }
  Storage.prototype.setItem = function (k, v) {
    if (this === ls && KEYS.includes(k)) {
      if (frozen) return;
      if (!mineNow()) { stopOther(); return; }
      if (rstPage !== null && seenRst() > rstPage) { rstStop(); return; }   // RESET1226 別的分頁剛換成乾淨的那份：這一頁手上是舊的，不寫
      v = String(v);
      const cur = rawGet.call(this, k);
      if (SAFE.includes(k)) {
        const s0 = seen[k];
        if (s0 && cur === null) { stopOther(); return; }   // 這台的紀錄剛被清掉（別的分頁換人）：不要寫回去
        const mine = v;
        if (s0 !== undefined && cur !== s0 && cur !== null) v = tabMerge(k, s0, v, cur);
        if (cur !== v) { try { rawSet.call(this, k, v); } catch (e) { room(); rawSet.call(this, k, v); } }   // 放不下：先丟備份再試；還是不行就照舊丟錯，這次不算存過
        seen[k] = mine;
      } else rawSet.call(this, k, v);
      const same = cur === v;
      if (!same) { fold(); meta.t[k] = Math.max(Date.now(), (+meta.t[k] || 0) + 1);   /* 別台的時鐘快：這台新改的一定要比拿到的那份新（2026-12-22） */ meta.dirty = true; saveMeta(); schedule(); }
      return;
    }
    return rawSet.call(this, k, v);
  };
  // 同一個網站開兩個分頁：另一個分頁剛存過 → 只加上這一頁改的部分
  function tabMerge(k, s0, v, cur) {
    const S = parse(s0) || {}, L = parse(v), C = parse(cur);
    if (!L || !C || foreign(C) || (+C._n || 0) < (+S._n || 0) || (S._own && !C._own)) return v;   // 存著的那份比較舊（舊版網頁寫的）或是別人的：用這一頁的
    try { return JSON.stringify(merge3(k, S, L, C, true, parse(get('jhvocab-game:coinx')))); } catch (e) { console.warn('tab', e); return v; }
  }

  /* ---------- 三方合併 ---------- */
  const INNER = ['_n', '_own', '_ack', 'avs'];   // 記號和頭像小圖不拿來比
  const canon = x => JSON.stringify(sortO(x, true));
  function sortO(x, top) {
    if (Array.isArray(x)) return x.map(y => sortO(y));
    if (!isO(x)) return x;
    const o = {}; for (const k of Object.keys(x).sort()) if (x[k] !== undefined && !(top && INNER.includes(k))) o[k] = sortO(x[k]); return o;
  }
  const RULE = {
    'jhvocab-game:rpg': {
      add: ['coins', 'earned', 'ls', 'spins', 'sspins', 'kp', 'xf', 'zf', 'xt', 'rbp', 'rbd', 'hg', 'hgu', 'ys', 'ticket2', 'wins', 'losses', 'bdg', 'bdu', 'bdtw', 'bdrw', 'bdl2w', 'boss', 'boss2', 'boss3', 'dup.*', 'it.*', 'dy.*', 'dg.n', 'dg.r'],
      max: ['ext', 'v', 'notified', 'zjL', 'sxL', 'qxL', 'lu', 'chf', 'chOwn', 'intro', 'pzfix', 'rbfix1', 'nfix1', 'chfix1', 'rv.*', 'rvf.*', 'lsx.*', 'rbx.*', 'xfx.*', 'zfx.*', 'xtx.*', 'rbdx.*', 'hgx.*', 'ysx.*', 't2x.*', 'kpx.*', 'cgx.*', 'tkx.*', 'pzx.*', 'acx.*'],
      or: ['q.*'], day: ['cv', 'dg'], whole: ['stk', 'bdRun'],
    },
    'jhvocab-game:tank': { add: ['food', 'spring', 'gems.*', 'gemAll.*', 'plc.*'], max: ['v', 'seq', 'gseq', 'unl'], or: [], day: ['mc', 'plc'], whole: [] },   // plc：清道夫今天收了幾顆（PLC1_20261231）
  };
  // 在單字術賺的記在 coinx，遊戲頁打開時才加進來；兩台都加過同一筆的話只算一次
  const CLAIM = [['spx', 'spins', 1], ['sspx', 'sspins', 1], ['lsx', 'ls'], ['rbx', 'rbp'], ['xfx', 'xf'], ['zfx', 'zf'], ['xtx', 'xt'], ['rbdx', 'rbd'], ['hgx', 'hg'], ['ysx', 'ys'], ['t2x', 'ticket2'], ['kpx', 'kp']];
  const num = x => (typeof x === 'number' && isFinite(x) ? x : 0);
  const both = (a, b, signed) => (a > 0 && b > 0 ? Math.min(a, b) : signed && a < 0 && b < 0 ? Math.max(a, b) : 0);
  function twice(S, L, C, coinx) {   // 兩邊各自加過、其實是同一筆的：{ 欄位: 要扣回來多少 }
    const o = {}, put1 = (p, n) => { if (n) o[p] = (o[p] || 0) + n; };
    const ex = both(num(L.ext) - num(S.ext), num(C.ext) - num(S.ext)); put1('coins', ex); put1('earned', ex);
    for (const [f, to, sg] of CLAIM) { const s = S[f] || {}, l = L[f] || {}, c = C[f] || {}; for (const d of Object.keys(l)) if (d in c) put1(to, both(num(l[d]) - num(s[d]), num(c[d]) - num(s[d]), sg)); }
    for (const [d, z] of Object.entries((coinx && coinx.s) || {})) {   // 寶鼎獎品
      const pz = (z && z.pz) || [], from = num((S.pzx || {})[d]), to = Math.min(num((L.pzx || {})[d]), num((C.pzx || {})[d]), pz.length);
      for (let i = from; i < to; i++) { const [t, a, b] = String(pz[i]).split(':');
        if (t === 'ls') put1('ls', +a || 0); else if (t === 'dy') put1('dy.' + a, +b || 1);
        else if (t === 'gear') { const g = 'gear:' + a; put1('dup.' + g, both(num((L.dup || {})[g]) - num((S.dup || {})[g]), num((C.dup || {})[g]) - num((S.dup || {})[g])) ? 1 : 0); } }
    }
    for (const k of Object.keys(L.itc || {})) if (!k.startsWith('m:') && (C.itc || {})[k] && !(S.itc || {})[k]) { const i = k.split(':')[0]; put1('it.' + i, /^(tea|fire)$/.test(i) ? 3 : 1); }   // SM1 葉療茶、火種一次送 3 個，兩台都領到就扣回 3
    for (const [k, e] of Object.entries(L.bdGot || {})) if (e && (C.bdGot || {})[k] && !(S.bdGot || {})[k]) for (const [p, n] of Object.entries(e.d || {})) if (typeof n === 'number') put1(p.replace('|', '.'), n);
    return o;
  }
  const keyOf = x => (isO(x) ? (x.u != null && typeof x.u === 'string' ? 'u' + x.u : x.id != null ? 'i' + x.id : x.sp ? `${x.sp}|${(x.col || [])[0]}|${x.n}` : (() => { const { u, ...r } = x; return JSON.stringify(sortO(r)); })()) : 'p' + JSON.stringify(x));
  const FEW = ['accHist', 'rvAcc', 'rw'];   // 最近幾次的紀錄：整份用後改的
  function merge3(k, S, L, C, later, coinx) {   // S 上次算過的這台內容、L 這台現在、C 雲端（或另一個分頁）；later：這台比較晚改
    S = S || {};
    const inner = { ...(L._own || C._own ? { _own: L._own || C._own } : {}), ...(C._ack || L._ack ? { _ack: { ...(L._ack || {}), ...(C._ack || {}) } } : {}), ...(L._n || C._n ? { _n: Math.max(+L._n || 0, +C._n || 0) } : {}) };
    const wrap = (v, av) => { const o = { ...v }; for (const f of INNER) delete o[f]; return { ...o, ...(av ? { avs: av } : {}), ...inner }; };
    const cs = canon(S), cl = canon(L), cc = canon(C);
    if (cl === cc || cc === cs) return wrap(L, L.avs || C.avs);
    if (cl === cs) return wrap(C, C.avs || L.avs);
    const R = RULE[k], T = k.endsWith(':rpg') ? twice(S, L, C, coinx) : {};
    const is = (list, p) => list.includes(p) || list.includes(p.replace(/\..*$/, '.*'));
    const eq = (a, b) => JSON.stringify(sortO(a)) === JSON.stringify(sortO(b));
    const nil = x => !x || x === -1 || (Array.isArray(x) ? !x.length : isO(x) && Object.values(x).every(y => !y));
    const tank = k.endsWith(':tank'), knows = x => Array.isArray(x.fish) && num(x.seq) >= num(S.seq);   // seq 只會變大；比上次還小＝空的或很舊的魚缸，它沒有的魚不算拿走
    const go = (s, l, c, p) => {
      if (is(R.add, p) && [s, l, c].every(x => x === undefined || x === null || typeof x === 'number')) {
        if (l === undefined && c === undefined) return undefined;
        const v = num(c) + num(l) - num(s) - (T[p] || 0); return p.includes('.') && v <= 0 && (l === undefined || c === undefined) ? undefined : Math.max(0, v); }
      if (eq(l, s)) return c;
      if (eq(c, s)) return l;
      if (is(R.max, p)) return typeof l === 'boolean' || typeof c === 'boolean' ? !!(l || c) : l === undefined ? c : c === undefined ? l : num(l) >= num(c) ? l : c;
      if (is(R.or, p)) return num(l) | num(c);
      if (l === undefined) return c;
      if (c === undefined) return l;
      if (s === undefined && nil(l)) return c;   // 兩邊都是第一次有這一格，這台只是預設值
      if (R.whole.includes(p)) return later ? l : c;
      if (R.day.includes(p) && isO(l) && isO(c)) { if (l.d !== c.d) return (typeof l.d === 'number' ? l.d > c.d : String(l.d || '') > String(c.d || '')) ? l : c;
        if (p === 'mc') return num(l.n) >= num(c.n) ? l : c; if (!s || s.d !== l.d) s = {}; }
      if (Array.isArray(l) && Array.isArray(c)) {
        const nm = p.split('.')[0]; if (FEW.includes(nm)) return later ? l : c;
        const gone = tank && knows(L) && knows(C);   // FISHBACK 缸底的寶石也一樣：撿走的不會再跑回來
        const idx = a => { const m = new Map(), n = {}; for (const x of Array.isArray(a) ? a : []) { const q = keyOf(x); n[q] = (n[q] || 0) + 1; m.set(q + '#' + n[q], x); } return m; };
        const ms = idx(s), ml = idx(l), mc = idx(c), o = [];
        for (const [q, x] of mc) { if (ml.has(q)) o.push(isO(x) ? go(ms.get(q), ml.get(q), x, p + '.' + q) : x); else if (!ms.has(q) || (!gone && !eq(ms.get(q), x))) o.push(x); }
        for (const [q, x] of ml) if (!mc.has(q) && (!ms.has(q) || (!gone && !eq(ms.get(q), x)))) o.push(x);
        return o;
      }
      if (isO(l) && isO(c)) { const o = {}, s1 = isO(s) ? s : {}; for (const q of new Set([...Object.keys(c), ...Object.keys(l)])) { const v = go(s1[q], l[q], c[q], p ? p + '.' + q : q); if (v !== undefined) o[q] = v; } return o; }
      return later ? l : c;
    };
    const strip = x => { const o = { ...x }; for (const f of INNER) delete o[f]; return o; };
    // FISHBACK20261226 靈魚池和收納箱一起看，每條魚只會在一個地方：
    //   上次對帳時就有、現在有一邊沒有 → 被拿走了（送人、寄賣、從雲端清掉），兩邊都不留；另一邊只是過了一天、餵過、長大了，不算新的魚。
    //   上次沒有的 → 新買、新收到的，留著。只有一邊換過地方 → 照換過的那邊；兩邊都換過 → 用後改的。
    function pond(v) {
      const side = x => { const m = new Map(), n = {}; for (const at of ['fish', 'box']) for (const f of Array.isArray(x[at]) ? x[at] : []) { if (!isO(f)) continue; const own = typeof f.u === 'string' && f.u; let q = own ? 'u' + f.u + '|' + f.sp : keyOf(f); if (!own) { n[q] = (n[q] || 0) + 1; q += '#' + n[q]; } if (!m.has(q)) m.set(q, { at, f }); } return m; };
      const s = side(S), l = side(L), c = side(C), o = { fish: [], box: [] };
      const put1 = (at, f) => { if (at === 'fish' && f.bt) { f = { ...f }; delete f.bt; } else if (at === 'box' && !f.bt) f = { ...f, bt: Date.now() }; o[at].push(f); };
      for (const q of new Set([...c.keys(), ...l.keys()])) {
        const s1 = s.get(q), l1 = l.get(q), c1 = c.get(q);
        if (l1 && c1) put1(s1 && l1.at === s1.at ? c1.at : s1 && c1.at === s1.at ? l1.at : (later ? l1 : c1).at, go(s1 && s1.f, l1.f, c1.f, 'fish.' + q));
        else if (!s1 || !(l1 ? knows(C) : knows(L)) || (s1.at === 'box' && !Array.isArray((l1 ? C : L).box))) put1((l1 || c1).at, (l1 || c1).f);
      }
      const pl = [...(Array.isArray(v.pl) ? v.pl : [])], hv = new Set(pl.map(f => f && f.u)); for (const x of [C, L]) for (const f of Array.isArray(x.pl) ? x.pl : []) if (f && f.u && !hv.has(f.u)) { hv.add(f.u); pl.push(f); }   // PLC1 清道夫只會變多：有一邊有就留著
      if (pl.length) v.pl = pl;
      if (v.fish || o.fish.length) v.fish = o.fish; if (v.box || o.box.length) v.box = o.box;
    }
    const v = go(strip(S), strip(L), strip(C), '');
    if (tank) pond(v);
    if (k.endsWith(':rpg')) {   // 身上穿的那件已經送出或賣掉：脫下來
      const own = new Set(v.owned || []), had = new Set([...(S.owned || []), ...(L.owned || []), ...(C.owned || [])]);
      if (isO(v.eq)) { v.eq = { ...v.eq }; for (const [sl, id] of Object.entries(v.eq)) if (id && had.has(id) && !own.has(id)) v.eq[sl] = null; }
      if (Array.isArray(v.owned)) v.owned = [...own];
    }
    return wrap(v, (later ? L.avs : C.avs) || L.avs || C.avs);
  }

  /* ---------- 這台哪些已經算進雲端 ---------- */
  // BASE：{ own, ak 這本帳在 _ack 裡的名字（換人時整本收起來，之後新開的一本用新名字，才不會互相蓋掉）, k: { 存檔: { n 見過最大的 _n, g 上次拿到的好的雲端那份, e: [{ q 編號, b 那次上傳時雲端的時間, v 當時這台的內容 }] } } }
  const slim = v => { if (!v) return v; const o = { ...v }; delete o.avs; return o; };
  const mkAk = () => Math.random().toString(36).slice(2, 12); let newAk = mkAk();
  const mem = {};   // 這台放不下時，至少這一頁還記得
  const jget = K => { const s = get(K), x = s === null ? mem[K] : parse(s); return x && x.own === UID() ? x : { own: UID(), ak: newAk, k: {} }; };   // 換人了就當沒有
  function room() { try { for (let i = ls.length - 1; i >= 0; i--) { const q = ls.key(i); if (q && q.startsWith('jhvocab-sync:old:')) ls.removeItem(q); } } catch (e) { /* */ } }
  function jput(K, x) {
    if (!mineNow()) return false;
    const s = JSON.stringify(x); mem[K] = x; put(K, s); if (get(K) === s) return true;
    if (!K.startsWith('jhvocab-sync:old:')) { room(); put(K, s); if (get(K) === s) return true; }
    try { ls.removeItem(K); } catch (e) { /* */ } return false;
  }
  const rec = (x, k) => (x.k[k] = x.k[k] || { n: 0, g: null, e: [] });
  const ackOf = v => +(((v || {})._ack || {})[jget(BASE).ak]) || 0;
  const entOf = (r, C) => r.e.find(p => p.q === ackOf(C)) || null;
  const bad = (r, v) => foreign(v) || (+(v || {})._n || 0) < (r.n || 0);   // 別人的，或被舊版網頁蓋回舊的
  // 換版前後：另一台還開著舊版網頁玩，它存的那份沒有編號，也沒有新版這邊的東西 → 不整份採用，只把它多出來的加進來。
  // g0＝編號以前最後那份（它是從那裡玩起的）；要看得出真的是同一個人往下玩的（練過的字都還在、賺過的沒變少）才加
  const grew = (a, b) => { const q = Object.keys(a.q || {}); return q.length >= 5 && q.every(w => w in (b.q || {})) && num(b.earned) >= num(a.earned) && Object.keys(a.rv || {}).every(w => w in (b.rv || {})); };
  // 每次拿到雲端（或存成功）都對一次帳
  function settle(C) {
    if (!on() || !mineNow()) return;
    meta.kd = kidIds(C);   // FORGET1227
    const x = jget(BASE); let took = false;
    for (const k of SAFE) {
      const v = ((C.keys || {})[k] || {}).v, r = rec(x, k);
      if (!v) { if (!r.e.length) r.e = [{ q: 0, b: 0, v: {} }]; continue; }   // 雲端還沒有這份：這台有的全部都是新的
      if (bad(r, v)) {
        if (!r.g && foreign(v)) C.mix = true;
        else if (r.g && r.g0 && !v._n && !v._own && !foreign(r.g)) {
          const h = hash(canon(v));
          if (h !== r.took && (k.endsWith(':rpg') ? grew(r.g0, v) : took)) { r.g = slim(merge3(k, r.g0, v, r.g, false, coinxOf(C))); r.g0 = slim(v); r.took = h; took = true; }
        }
        continue;
      }
      const a = ackOf(v); if (r.e.some(p => p.q === a)) r.e = r.e.filter(p => p.q === a || (p.q > a && p.b === C.pt));   // 比較新的編號：雲端已經被別人改過的，那次一定沒存成
      r.n = +v._n || 0; r.g = slim(v); if (!r.n) r.g0 = r.g;
    }
    jput(BASE, x);
  }
  // 合併用的雲端那份：不好的換成上次好的
  function trunk(k, C) { const r = rec(jget(BASE), k), v = ((C.keys || {})[k] || {}).v; return v && !bad(r, v) ? v : r.g && !foreign(r.g) ? r.g : null; }
  // 兩邊都有這份存檔時怎麼選；回傳 { win: a 這台｜b 雲端｜m 合併的, v }
  function safeMerge(k, a, b, C0) {
    const L = a.v || {}, C = trunk(k, { keys: { [k]: b } }), later = a.t >= b.t;
    if (!C) return { win: 'a', v: L };
    if (b.v && bad(rec(jget(BASE), k), b.v)) keepOld(k, b.v);
    const x = jget(BASE), r = rec(x, k); let e = entOf(r, C);
    if (!e) {   // 剛換成新版、第一次：雲端從上次對齊後沒人改過這份 → 這台的比較新；有人改過 → 用雲端的（這台的留一份備份）
      const pt = (C0 && C0.pt) || 0, pr = (C0 && C0.prevT) || 0, eqLC = canon(L) === canon(C);
      const mineLast = C0 && C0.sess && C0.sess.dev === DEV && a.t >= b.t;   // 雲端最後就是這台存的（可能回應斷掉，這台不知道）
      const oursNew = r.old ? (+C._n || 0) === r.old && a.t >= b.t : (pt && pt === pr) || (pr && (b.t || 0) <= pr && a.t >= b.t) || mineLast;
      delete r.old;
      if (!oursNew && !eqLC) keepOld(k, L);
      e = { q: ackOf(C), b: 0, v: slim(oursNew ? C : L) }; r.e = [e]; r.n = Math.max(r.n || 0, +C._n || 0); jput(BASE, x);
    }
    if ((+L._n || 0) < (+(e.v || {})._n || 0) || ((e.v || {})._own && !L._own)) { keepOld(k, L); return { win: 'b', v: C }; }   // 這台的被舊版分頁寫壞了
    return { win: 'm', v: merge3(k, e.v, L, C, later, coinxOf(C0)) };
  }
  // 把合併好的寫回這台時：對帳的內容也要一起換成「以雲端這份為準」
  function rebase(k, C) {
    const c = trunk(k, C); if (!c) return;
    const x = jget(BASE), r = rec(x, k), a = ackOf(c), e = entOf(r, c), cx = coinxOf(C);
    r.e = [{ q: a, b: 0, v: slim(c) }, ...r.e.filter(p => p.q > a).map(p => ({ ...p, v: slim(e ? merge3(k, e.v, p.v, c, false, cx) : c) }))];
    r.n = Math.max(r.n || 0, +c._n || 0); r.g = slim(c); jput(BASE, x);
  }
  const coinxOf = C0 => { const q = ((C0 && C0.keys && C0.keys['jhvocab-game:coinx']) || {}).v, p = parse(get('jhvocab-game:coinx')); return p && q ? mergeCoinx(p, q) : p || q || null; };
  // 沒採用的那份留在這台（最近 3 份），要救時還在；放不下就少留幾份
  function keepOld(k, v) {
    if (!on() || !v) return;
    const x = jget(BAKS()), a = Array.isArray(x.k[k]) ? x.k[k] : [], c = canon(v);
    if (a.some(o => canon(o.v) === c)) return;
    x.k[k] = [{ at: Date.now(), v: slim(v) }, ...a].slice(0, 3);
    while (!jput(BAKS(), x) && x.k[k].length > 1) x.k[k].pop();
  }
  // 合併 → 編號 → 存上雲端；雲端那份寫著編號，下次拿到就知道算到哪裡
  async function putMerged(L0, sess, keepalive) {
    const x = jget(BASE), L = { keys: { ...L0.keys } }, Q = {};
    for (const k of SAFE) {
      const e = L.keys[k]; if (!e) continue;
      const r = rec(x, k), c = trunk(k, cloud), wait = r.e.filter(p => p.q > ackOf(c)), last = wait[wait.length - 1];
      if (wait.length >= 5) { L.keys[k] = { ...e, v: last.v }; Q[k] = last.q; }   // 一直不知道有沒有存成功：重送同一份，不再加新的編號
      else Q[k] = Math.max(Date.now(), ackOf(c) + 1, ...r.e.map(p => p.q + 1));
    }
    const M = merge(L, cloud), y = jget(BASE), rz = +(cloud || {}).rst || 0, rs = rz ? { rst: rz } : {};   // RESET1226 記號一直帶著
    for (const k of SAFE) {
      const e = M.keys[k]; if (!e) continue;
      const c = trunk(k, cloud) || {}, r = rec(y, k), ack = { ...(c._ack || {}) };
      if (Q[k]) { ack[y.ak] = Q[k]; if (!r.e.some(p => p.q === Q[k])) r.e.push({ q: Q[k], b: meta.cloudT || 0, v: slim(L.keys[k].v) }); }
      for (const d of Object.keys(ack).filter(d => d !== y.ak).sort((p, q) => ack[q] - ack[p]).slice(300)) delete ack[d];
      M.keys[k] = { ...e, v: { ...e.v, _n: Math.max(+c._n || 0, +(e.v || {})._n || 0, r.n || 0) + 1, _own: UID(), _ack: ack } };
    }
    if (Object.keys(Q).length) jput(BASE, y);
    const body = await pack({ ...M, ...(sess ? { sess } : {}), ...rs });
    if (!mineNow()) { stopOther(); return { status: 0 }; }
    if (seenRst() > rz) { if (rstPage !== null) rstStop(); return { status: 0 }; }   // RESET1226 打包的時候別的分頁剛重設
    const r = await call({ act: 'put', id: acc.id, pw: acc.pw, ver: VER, base: meta.cloudT, body }, 15000, keepalive);
    if (!mineNow()) { stopOther(); return { status: 0 }; }
    if (r.status === 200 && r.t > 0) { cloud = { ...M, sess, ...rs, pt: r.t }; meta.cloudT = r.t; settle(cloud); return r; }
    if (r.status !== 409) cloud = null;   // 不知道有沒有存進去：先重新拿一次再說
    return r.status === 200 ? { status: 0 } : r;
  }
  // 畫面的程式載入前：把這台的存檔標上是誰的
  function stamp() {
    if (!on() || !mineNow()) return;
    // 這台中間又跑過舊版網頁：它把雲端那份整份抄下來，卻沒記帳（_n 比帳上大）→ 舊帳作廢，等拿到雲端再重新對
    const x = jget(BASE); let ch = false;
    for (const k of SAFE) { const n = +(parse(get(k)) || {})._n || 0, r = x.k[k]; if (r && r.e.length && n > (r.n || 0)) { r.e = []; r.old = n; ch = true; } }
    if (ch) jput(BASE, x);
    for (const k of SAFE) { const v = parse(get(k)); if (v && !v._own) put(k, JSON.stringify({ ...v, _own: UID() })); else if (foreign(v)) { keepOld(k, v); try { ls.removeItem(k); } catch (e) { /* */ } } }
  }
  const ahead = () => SAFE.some(k => { const v = parse(get(k)); if (!v) return false; const r = rec(jget(BASE), k), e = entOf(r, r.g); return !!e && canon(v) !== canon(e.v || {}); });   // 這台有還沒算進雲端的
  // 換人時這台還有沒存上雲端的：收在這台、記在他自己名下，下次他登入再接回去（下一個人看不到）
  const LEFT = u => 'jhvocab-sync:left:' + VER + ':' + u, MY = u => 'jhvocab-sync:my:' + VER + ':' + u;
  const lefts = u => { const o = []; try { for (let i = 0; i < ls.length; i++) { const q = ls.key(i); if (q === LEFT(u) || (q || '').startsWith(LEFT(u) + ':')) o.push(q); } } catch (e) { /* */ } return o.sort(); };   // 可能不只一份（連續幾次沒網路時換人）
  function stash() {
    if (!on() || !mineNow()) return false;
    const x = { t: meta.t, cloudT: meta.cloudT, last: meta.last, rst: seenRst(), raw: {} };
    for (const k of [...KEYS, BASE]) { const s = get(k); if (s !== null) x.raw[k] = s; }
    x.raw = noPw(x.raw, cloud, meta.kd);
    return jput(LEFT(UID()) + (lefts(UID()).length ? ':' + Date.now() : ''), x);
  }
  /* ===== FORGET1227 登出後代號和密碼不留在這台（使用者 12-27：「用別台的時候，這台就自動登出(不會留在電腦上)」） =====
     - 名單（PROF）只放勾了「這台是我自己的，記住我」的人（keep:1）；沒勾的人只有正在用的時候記在 ACC，換人、登出就清掉。
     - 自己按登出、被別台自動登出：一定清掉，不管有沒有勾。例外：勾過的裝置上的小孩被別台自動登出時留著（小孩沒有密碼，清了就進不去）。
     - 沒存上雲端的進度照舊收在 left:（裡面不放密碼）。 */
  // 收起來的紀錄裡，小孩的密碼（雲端大人那份已經有的）和發音會員密碼都拿掉
  // kd：雲端大人那份裡有哪些小孩（每次拿到、存好雲端就記）
  const kidIds = C => { const v = (((C || {}).keys || {})[VER + ':kids'] || {}).v; return v && Array.isArray(v.list) ? v.list.map(k => k && k.id).filter(Boolean) : []; };
  function noPw(raw, C, kd) {
    const o = { ...raw }, kk = VER + ':kids', pk = VER + ':pron';
    if (o[kk]) {
      const have = new Set([...kidIds(C), ...(Array.isArray(kd) ? kd : [])]), L = (parse(o[kk]) || {}).list || [];
      if (L.every(k => k && have.has(k.id))) delete o[kk];
    }
    if (o[pk]) { const v = parse(o[pk]); if (v && v.pw) { delete v.pw; o[pk] = JSON.stringify(v); } }
    return o;
  }
  function unstash() {
    const u = UID(), lk = lefts(u)[0], x = lk ? parse(get(lk)) : null, y = parse(get(MY(u)));
    myBack(y);
    if (!x || !x.raw) return false;
    setRst(+x.rst || 0);   // RESET1226
    for (const [k, s] of Object.entries(x.raw)) put(k, s);
    const ok = Object.entries(x.raw).every(([k, s]) => get(k) === s);
    Object.assign(meta, { t: x.t || {}, cloudT: x.cloudT || 0, last: x.last || 0, dirty: true }); saveMeta();
    if (ok) try { ls.removeItem(lk); } catch (e) { /* */ }
    return true;
  }
  function myBack(y) { y = y || parse(get(MY(UID()))); if (y) for (const [k, s] of Object.entries(y)) if (get(k) === null) put(k, s); }
  function keepMine() { if (!acc.id) return; const o = {}; for (const k of ['coinx-day', ...MINE]) { const s = get(k); if (s !== null) o[k] = s; } if (Object.keys(o).length) put(MY(UID()), JSON.stringify(o)); }
  // 上次在這台換人時沒存完的（用打密碼的方式登入也接得回來）：現在這份先存好，再換成收著的那份，照平常合併
  async function adopt() {
    myBack();
    for (let i = 0; i < 9 && lefts(UID()).length; i++) {
      if (meta.dirty || ahead()) { meta.dirty = true; await push(false); if (meta.dirty || !mineNow()) return; }
      const n = lefts(UID()).length;
      for (const k of [...KEYS, BASE]) try { ls.removeItem(k); } catch (e) { /* */ }
      delete mem[BASE]; newAk = mkAk(); cloud = null;
      unstash();
      if (lefts(UID()).length >= n) return;   // 放不下、拿不掉：不要一直重來
    }
  }
  // 舊的手機瀏覽器不會解壓縮：自己解（以前解不開就當雲端是空的，會把雲端蓋掉）
  function inflate(b) {
    let p = 10, bit = 0, nb = 0; const f = b[3], out = [];
    if (f & 4) p += 2 + b[p] + b[p + 1] * 256; if (f & 8) while (b[p++]); if (f & 16) while (b[p++]); if (f & 2) p += 2;
    const bits = n => { while (nb < n) { if (p >= b.length) throw 0; bit |= b[p++] << nb; nb += 8; } const v = bit & ((1 << n) - 1); bit >>>= n; nb -= n; return v; };
    const tree = L => { const c = new Array(16).fill(0), o = [0], s = []; for (const l of L) c[l]++; c[0] = 0; for (let i = 0; i < 15; i++) o[i + 1] = o[i] + c[i]; L.forEach((l, i) => { if (l) s[o[l]++] = i; }); return { c, s }; };
    const sym = t => { let code = 0, first = 0, ix = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = t.c[l]; if (code - c < first) return t.s[ix + code - first]; ix += c; first = (first + c) << 1; code <<= 1; } throw 0; };
    const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = i => (i < 4 ? 0 : (i >> 1) - 1);
    for (let end = 0; !end;) {
      end = bits(1); const ty = bits(2);
      if (ty === 0) { bit = nb = 0; const n = b[p] + b[p + 1] * 256; p += 4; for (let i = 0; i < n; i++) out.push(b[p++]); continue; }
      if (ty === 3) throw 0;
      let lt, dt;
      if (ty === 1) { lt = tree(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))); dt = tree(new Array(30).fill(5)); }
      else {
        const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, cl = new Array(19).fill(0), L = [];
        for (let i = 0; i < hc; i++) cl[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = bits(3);
        const ct = tree(cl); while (L.length < hl + hd) { const s = sym(ct); if (s < 16) L.push(s); else { const v = s === 16 ? L[L.length - 1] : 0; let n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); while (n--) L.push(v); } }
        lt = tree(L.slice(0, hl)); dt = tree(L.slice(hl));
      }
      for (;;) { const s = sym(lt); if (s < 256) out.push(s); else if (s === 256) break; else { const n = LB[s - 257] + bits(LX[s - 257]), d0 = sym(dt), d = DB[d0] + bits(DX(d0)); for (let i = 0; i < n; i++) out.push(out[out.length - d]); } }
    }
    return new TextDecoder().decode(new Uint8Array(out));
  }

  /* ---------- 合併 ---------- */
  function snap() {
    const keys = {};
    for (const k of KEYS) {
      let v = parse(get(k));
      if (!v) continue;
      if (k.endsWith(':pron')) { v = { ...v }; delete v.pw; }
      if (SAFE.includes(k) && foreign(v)) continue;   // SAVEGUARD20261225 這份標明是別人的：不上傳、不合併
      keys[k] = { v, t: meta.t[k] || 0 };
    }
    return { keys };
  }
  // 同一個字兩邊都有：複習次數多的 → 下次複習日晚的 → 新的那份
  function better(n, o) {
    if ((n.n || 0) !== (o.n || 0)) return (n.n || 0) > (o.n || 0) ? n : o;
    if ((n.d || 0) !== (o.d || 0)) return (n.d || 0) > (o.d || 0) ? n : o;
    return n;
  }
  function mergeMain(a, b, aNewer) {
    const N = aNewer ? a : b, O = aNewer ? b : a;
    // 「清除全部進度」或「還原備份」過：以較晚那次為準，不再合併舊的
    if ((N.rid || 0) !== (O.rid || 0)) return (N.rid || 0) > (O.rid || 0) ? N : O;
    const r = { ...O, ...N };
    r.words = { ...(O.words || {}) };
    for (const [id, w] of Object.entries(N.words || {})) r.words[id] = r.words[id] ? better(w, r.words[id]) : w;
    r.groups = { ...(O.groups || {}), ...(N.groups || {}) };
    r.zh = { ...(O.zh || {}), ...(N.zh || {}) };
    r.days = { ...(O.days || {}) };
    for (const [d, x] of Object.entries(N.days || {})) {
      const y = r.days[d];
      if (!y) { r.days[d] = x; continue; }
      const z = { ...y };
      for (const [f, v] of Object.entries(x)) z[f] = typeof v === 'number' ? Math.max(v, y[f] || 0) : v;
      r.days[d] = z;
    }
    return r;
  }
  // pick(k, 這台, 雲端) → 用哪一份；預設：最後改的
  function merge(L, C, pick) {
    const out = { keys: {} };
    const ck = (C && C.keys) || {};
    for (const k of KEYS) {
      const a = L.keys[k], b = ck[k];
      if (!a || !b) { if (a || b) out.keys[k] = a || b; continue; }
      if (k === MAIN) out.keys[k] = { v: mergeMain(a.v, b.v, a.t >= b.t), t: Math.max(a.t, b.t) };
      else if (k.endsWith(':cnnread')) out.keys[k] = { v: {   // CNN 跟讀複習：兩台讀過的都算
        // 2026-12-21：下面沒列到的欄位（文法 gram、以後新加的…）先整份留著（這台的優先），以前一合併就被丟掉
        ...(b.v || {}), ...(a.v || {}), ...mergeGram(a.v, b.v),
        days: [...new Set([...(a.v.days || []), ...(b.v.days || [])])].sort(),
        done: { ...(b.v.done || {}), ...(a.v.done || {}) },
        qxd: { ...(b.v.qxd || {}), ...(a.v.qxd || {}) },
        ...(a.v.tbw || b.v.tbw ? { tbw: (() => { const m = { ...(b.v.tbw || {}) }; for (const [k, v] of Object.entries(a.v.tbw || {})) m[k] = Math.max(+m[k] || 0, +v || 0); return m; })() } : {}),   // 課本組學的字（2026-12-23）：聯集，1 優先
        ...mergeRv(a.v, b.v),   // 每一組自己的複習時鐘（2026-12-22）
        hg: { ...(b.v.hg || {}), ...(a.v.hg || {}) },
        hg3: { ...(b.v.hg3 || {}), ...(a.v.hg3 || {}) },   // 光陰沙新規則（2026-12-22，每 3 支 1 份）：新規則後念完的影片＝聯集
        hgG: Math.max(+a.v.hgG || 0, +b.v.hgG || 0),   // 新規則已經給了幾份：取大的（不會重複給）
        ...((a.v.tvd || b.v.tvd) ? { tvd: [a.v.tvd || '', b.v.tvd || ''].sort().pop() } : {}),   // 今天的影片：哪天算過（2026-12-21，取比較晚的日期，兩台不重複算）   // 光陰沙漏：哪幾部影片送過（2026-12-21，兩台的聯集）
        spk: (() => { const x = a.v.spk || {}, y = b.v.spk || {}, o = {}; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) o[k] = [...new Set([...(Array.isArray(x[k]) ? x[k] : []), ...(Array.isArray(y[k]) ? y[k] : [])])]; return o; })(),   // 跟讀：每部影片念對過的句子（兩台的聯集）   // 清心印：哪幾天拿過（2026-12-21，兩台的聯集）
        spw: (() => { const x = a.v.spw || {}, y = b.v.spw || {}, o = {}; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) o[k] = [...new Set([...(Array.isArray(x[k]) ? x[k] : []), ...(Array.isArray(y[k]) ? y[k] : [])])]; return o; })(),   // SPW1_20261225 只看影片／讀故事看過的句子（兩台的聯集）
        spwc: { ...(b.v.spwc || {}), ...(a.v.spwc || {}) },   // SPW1_20261225 整支看完給過金幣的影片
        hw3: { ...(b.v.hw3 || {}), ...(a.v.hw3 || {}) },   // SPW1_20261225 光陰沙：只看影片／純聽讀完的（算 0.5）
        studio: !!(a.v.studio || b.v.studio),   // 和電腦版連線的代號
        learn: mergeLearn(a.v.learn, b.v.learn),
        // 練習模式：誰後改就用誰的
        ...(((a.v.modes_t || 0) >= (b.v.modes_t || 0) ? a.v : b.v).modes ? { modes: ((a.v.modes_t || 0) >= (b.v.modes_t || 0) ? a.v : b.v).modes, modes_t: Math.max(a.v.modes_t || 0, b.v.modes_t || 0) } : {}),
        ...((a.v.bp || b.v.bp) ? { bp: (([x, y]) => (x.d === y.d ? { d: x.d, n: Math.max(+x.n || 0, +y.n || 0), x: [...new Set([...(x.x || []), ...(y.x || [])])] } : (x.d || '') > (y.d || '') ? x : y))([a.v.bp || {}, b.v.bp || {}]) } : {}),   // BP1_20270101 大丹爐今天多做掉的字
        ...((a.v.rap || b.v.rap) ? { rap: (([x, y]) => (x.d === y.d ? { d: x.d, w: Object.entries(y.w || {}).reduce((o, [k, n]) => { o[k] = Math.max(+o[k] || 0, +n || 0); return o; }, { ...(x.w || {}) }) } : (x.d || '') > (y.d || '') ? x : y))([a.v.rap || {}, b.v.rap || {}]) } : {}),   // RVA2_20270102 今天總複習每個字給過幾次點
        ...((a.v.bs || b.v.bs) ? { bs: (([x, y]) => { const o = { ...x }; for (const [w, q] of Object.entries(y)) { const p = o[w]; o[w] = !Array.isArray(p) || (Array.isArray(q) && q[0] > p[0]) ? q : Array.isArray(q) && q[0] === p[0] ? [p[0], (+p[1] || 0) | (+q[1] || 0)] : p; } return o; })([a.v.bs || {}, b.v.bs || {}]) } : {}),   // BP2_20270101 大丹爐：這一次做到哪（1 煉過、2 其他項目做完），兩台合起來
        ...((a.v.psold || b.v.psold) ? { psold: (L => Object.assign({}, ...L.sort((x, y) => (+x.t || 0) - (+y.t || 0))))([a.v, b.v].flatMap(v => [v.psold || {}, ...['pset', 'modes', 'gm'].filter(f => v[f] && Object.keys(v[f]).length && (+v[f + '_t'] || 0) < Date.parse('2026-12-31T16:50:00Z')).map(f => ({ [f]: v[f], t: +v[f + '_t'] || 0 }))])) } : {}),   // PM1_20270101 1/1 統一練習模式以前自己的設定（留底）
        // 一般｜遊戲：誰後改就用誰的（2026-12-23）
        ...((a.v.pset_t || b.v.pset_t) ? { pset: ((a.v.pset_t || 0) >= (b.v.pset_t || 0) ? a.v : b.v).pset || {}, pset_t: Math.max(a.v.pset_t || 0, b.v.pset_t || 0) } : {}),   // PSET_20261225 練習模式設定頁：誰後改用誰的，空的（回到建議設定）也算
        ...((a.v.gm_t || b.v.gm_t) ? { gm: ((a.v.gm_t || 0) >= (b.v.gm_t || 0) ? a.v : b.v).gm || '', gm_t: Math.max(a.v.gm_t || 0, b.v.gm_t || 0) } : {}),   // GMDEF1225 空的（回到建議設定）也算
        // NGP1226 背到哪個字庫的哪一組：每個字庫各自誰後改用誰的
        ...((a.v.ngp || b.v.ngp) ? { ngp: (() => { const o = {}; for (const q of [b.v.ngp, a.v.ngp]) for (const [k, v] of Object.entries(q && typeof q === 'object' ? q : {})) if (Array.isArray(v) && (!o[k] || (+v[2] || 0) >= (+o[k][2] || 0))) o[k] = v; return o; })() } : {}),
        // 每天背新字：誰後改就用誰的
        ...(((a.v.goal_t || 0) >= (b.v.goal_t || 0) ? a.v : b.v).goal ? { goal: ((a.v.goal_t || 0) >= (b.v.goal_t || 0) ? a.v : b.v).goal, goal_t: Math.max(a.v.goal_t || 0, b.v.goal_t || 0) } : {}),
        ...mergeGrowth(a.v, b.v), ...mergeDecks(a.v.decks, b.v.decks), ...mergeZhm(a.v.zhm, b.v.zhm), ...mergeVadd(a.v.vadd, b.v.vadd), ...mergeSkip(a.v.skip, b.v.skip), ...mergeXw(a.v.xw, b.v.xw), ...mergeRep(a.v.rep, b.v.rep), ...mergeNovel(a.v, b.v), ...mergeLmap(a.v.lmap, b.v.lmap), ...mergePt(a.v.pt, b.v.pt), ...mergeYs(a.v, b.v), ...mergeExam(a.v, b.v) }, t: Math.max(a.t, b.t) };
      else if (k.endsWith(':kids') && !pick) {   // FORGET1227 小孩名單取聯集（以前整份用後改的，會把另一份的小孩蓋掉、密碼就找不回來了）
        const [x, y] = a.t >= b.t ? [a, b] : [b, a], l = ((x.v || {}).list || []).filter(Boolean);
        out.keys[k] = { v: { ...x.v, list: [...l, ...((y.v || {}).list || []).filter(q => q && !l.some(p => p.id === q.id))].sort((p, q) => (p.at || 0) - (q.at || 0)) }, t: Math.max(a.t, b.t) };
      }
      else if (k.endsWith(':coinx')) out.keys[k] = { v: mergeCoinx(a.v, b.v), t: Math.max(a.t, b.t) };
      else if (k.endsWith(':tank') && !pick) { const sv = safeMerge(k, a, b, C); out.keys[k] = { v: sv.v, t: Math.max(a.t, b.t) }; }
      else if (k.endsWith(':rpg') && !pick) {   // 冒險版存檔：後存的那份為準；只會變多的計數兩邊取大的：光陰沙用掉的份數 hgu、互動魔王得到／用掉的次數 bdg／bdu（2026-12-21）
        const sv = safeMerge(k, a, b, C), w = sv.win === 'b' ? b : a; let v = sv.v || {};   // SAVEGUARD20261225 不再整份比時間：雲端那份＋這台新增的部分
        if (sv.win !== 'm') { out.keys[k] = { v, t: Math.max(a.t, b.t) }; continue; }   // 有一份是舊的或別人的：不拿它的任何東西來補
        for (const f of ['hg', 'hgu', 'bdg', 'bdu', 'bdtw']) { const u = Math.max(+((a.v || {})[f]) || 0, +((b.v || {})[f]) || 0); if (u > (+v[f] || 0)) v = { ...v, [f]: u }; }
        for (const f of ['bdw1', 'bdrw1', 'bdTitle', 'bdPicked', 'bdl2w1', 'bdTitle2', 'bdn2w1', 'bdn3w1', 'bdn4w1' /* NBOSS1225 */]) { const t = [+((a.v || {})[f]) || 0, +((b.v || {})[f]) || 0].filter(x => x > 0); const e = t.length ? Math.min(...t) : 0; if (e && e !== (+v[f] || 0)) v = { ...v, [f]: e }; }   // 互動魔王第一次打贏（試玩／真實）、稱號、首勝獎勵選過的時間：有就算、取最早（2026-12-22 加真實魔王）
        { const o = (w === a ? b : a).v || {}; if (!v.shopSeen && o.shopSeen) v = { ...v, shopSeen: o.shopSeen }; }
        { // 互動魔王領的獎勵（2026-12-23）：另一份領過、這份沒有的那幾筆（bdGot）補加上去，每筆只加一次；30 天以前的不補
          const o = (w === a ? b : a).v || {}, mine = v.bdGot || {}, old = Date.now() - 30 * 864e5;
          const add = Object.entries(o.bdGot || {}).filter(([k, e]) => e && !mine[k] && +e.t > old);
          if (add.length) {
            v = { ...v };
            for (const [, e] of add) {
              for (const [p, x] of Object.entries(e.d || {})) { if (typeof x !== 'number') continue; const i = p.indexOf('|');
                if (i < 0) v[p] = Math.max(0, (+v[p] || 0) + x);
                else { const f = p.slice(0, i), q = p.slice(i + 1); v[f] = { ...(v[f] && typeof v[f] === 'object' ? v[f] : {}) }; v[f][q] = Math.max(0, (+v[f][q] || 0) + x); } }
              if (Array.isArray(e.ow) && e.ow.length) v.owned = [...new Set([...(Array.isArray(v.owned) ? v.owned : []), ...e.ow])];
            }
            v.bdGot = { ...mine, ...Object.fromEntries(add) };
          }
        }
        { // 互動魔王每一場（2026-12-22 兩台一起打）：還沒領的場次 bdRuns 兩邊聯集、領過的 bdOk 兩邊聯集；領過的不留在 bdRuns；已經扣的道具 ded 取大的
          // 太舊的丟掉（場次 7 天、領過的記號 30 天），不然兩邊聯集又加回來
          const A = a.v || {}, B = b.v || {}, now = Date.now(), ok = {}, runs = {};
          for (const [id, t] of Object.entries({ ...(B.bdOk || {}), ...(A.bdOk || {}) })) if (+t > now - 30 * 864e5) ok[id] = t;
          for (const src of [B.bdRuns || {}, A.bdRuns || {}]) for (const [id, ru] of Object.entries(src)) {
            if (!ru || ok[id] || !(+ru.t > now - 7 * 864e5)) continue; const p = runs[id];
            if (!p) { runs[id] = ru; continue; }
            const ded = { ...(p.ded || {}) }; for (const [k, n] of Object.entries(ru.ded || {})) if ((+n || 0) > (+ded[k] || 0)) ded[k] = +n;
            runs[id] = { ...p, ...ru, ...(Object.keys(ded).length ? { ded } : {}) };
          }
          if (Object.keys(ok).length || Object.keys(runs).length) v = { ...v, bdOk: ok, bdRuns: runs };
          if (v.bdRun && v.bdRun.id && ok[v.bdRun.id]) v = { ...v, bdRun: null };
        }   // 商店新商品看過了（2026-12-22）：任一邊看過就算
        out.keys[k] = { v, t: Math.max(a.t, b.t) };
      }
      else out.keys[k] = pick ? pick(k, a, b) : (a.t >= b.t ? a : b);
    }
    return out;
  }
  // 靈魚池：以後改的那份為準，但另一份有、這份沒有的魚要留下（魚不會被賣掉或刪掉）。
  // 以前整份蓋掉：另一個分頁／網站還開著舊的靈魚池、晚一點存檔，就把剛買的魚蓋掉了（2026-12-19 使用者：買了粉色河豚不見）
  function mergeTank(x, y, xNewer) {
    const N = xNewer ? x : y, O = xNewer ? y : x;
    const id = f => f.u || `${f.sp}|${(f.col || [])[0]}|${f.n}`;
    const have = new Set([...(N.fish || []), ...(N.box || [])].map(id));   // 收納箱（2026-12-19）：收起來／拿出來的魚不會因為合併又多一條
    const add = (O.fish || []).filter(f => !have.has(id(f))), addB = (O.box || []).filter(f => !have.has(id(f)));
    // 光陰沙的加速（2026-12-21）：hgs 開始、hgb 結束時間，用結束比較晚的那份
    const hg0 = (+O.hgb || 0) > (+N.hgb || 0) ? { hgs: O.hgs, hgb: O.hgb } : null;
    // 靈魚池演唱會每天場數（MCLIM20261225）：同一天取大的、不同天用比較新的日期，換裝置不會歸零
    const mn = N.mc || {}, mo = O.mc || {};
    const mc = mo.d && (!mn.d || mo.d > mn.d || (mo.d === mn.d && (+mo.n || 0) > (+mn.n || 0))) ? { mc: { d: mo.d, n: +mo.n || 0 } } : null;
    const hg = hg0 || mc ? { ...(hg0 || {}), ...(mc || {}) } : null;
    if (!add.length && !addB.length) return hg ? { ...N, ...hg } : N;
    return { ...N, fish: [...(N.fish || []), ...add], box: [...(N.box || []), ...addB], seq: Math.max(N.seq || 0, O.seq || 0), ...(hg || {}) };
  }
  // 其他網站賺的金幣 {d: {裝置: {日期: 金幣}}}：每台每天只會變多，兩邊取大的（不會因為同時存而少算）
  function mergeCoinx(x, y) {
    const d = {};
    for (const src of [(x || {}).d || {}, (y || {}).d || {}]) for (const [dev, days] of Object.entries(src)) {
      const o = d[dev] = d[dev] || {};
      for (const [day, n] of Object.entries(days || {})) if (+n > (o[day] || 0)) o[day] = +n;
    }
    // 單字術的天機寶鼎、靈石 {s: {裝置: {n, u, ss, su, ls, tk 活動券, pz: [...]}}}：每台的數字只會變多（取大的），獎品清單只會往後加（取長的）（2026-12-15）
    const s = {};
    for (const src of [(x || {}).s || {}, (y || {}).s || {}]) for (const [dev, v] of Object.entries(src)) {
      if (!v) continue;
      const o = s[dev] = s[dev] || {};
      // 2026-12-20：以前只留 n/u/ss/su/ls/tk，小說送的碎片 xf/zf、紅豆丹 rb、鑰匙拼圖 kp、組數 cg 一同步就不見 → 所有數字欄位都取大的
      for (const k of Object.keys(v)) if (typeof v[k] === 'number' && (+v[k] || 0) > (o[k] || 0)) o[k] = +v[k];
      if (Array.isArray(v.pz) && v.pz.length > (o.pz || []).length) o.pz = v.pz.slice();
    }
    // EXCOIN20261223 段考金幣：同一題每台都領過的，只算一份（每次從頭算）
    const ex = {}; let dup = 0; delete d.exdup;
    for (const src of [(x || {}).ex || {}, (y || {}).ex || {}]) for (const [id, dv] of Object.entries(src)) for (const [dev, h] of Object.entries(dv || {})) {
      const o = ex[id] = ex[id] || {}, p = String(o[dev] || ''), q = String(h || ''); let r = '';
      for (let i = 0; i < Math.max(p.length, q.length); i++) r += ((parseInt(p[i] || '0', 16) || 0) | (parseInt(q[i] || '0', 16) || 0)).toString(16);
      o[dev] = r;
    }
    for (const dv of Object.values(ex)) { const hs = Object.values(dv); for (let i = 0; i < Math.max(0, ...hs.map(h => h.length)); i++) for (let b = 1; b < 16; b <<= 1) dup += Math.max(0, hs.filter(h => (parseInt(h[i] || '0', 16) || 0) & b).length - 1); }
    if (dup) d.exdup = { all: -1000 * dup };
    return { d, ...(Object.keys(s).length ? { s } : {}), ...(Object.keys(ex).length ? { ex } : {}) };
  }
  // 小說（2026-12-20 使用者：小說獎品重複拿、進度每次回到第一章）：以前同步時這些都被丟掉
  //   novelq 每題金幣拿過了、novelqd 每章答完拿過獎品了（兩邊聯集，留比較早的）；novelqp 每章測驗讀到第幾頁（頁數取大、答過的題目聯集）；novelLast 最後讀的章（誰後讀用誰的）
  // 修練點（PTS20261221）：pt[裝置][日期]{s, gf, gr}，每格只會變多 → 取大的
  function mergePt(x, y) {
    if (!x && !y) return {};
    const o = {};
    for (const src of [x || {}, y || {}]) for (const [dev, days] of Object.entries(src)) {
      const od = o[dev] = o[dev] || {};
      for (const [d, v] of Object.entries(days || {})) { if (!v) continue; const t = od[d] = od[d] || {}; for (const k of Object.keys(v)) if ((+v[k] || 0) > (t[k] || 0)) t[k] = +v[k]; }
    }
    return { pt: o };
  }
  /* EXAM20261223 */
  // 段考（2026-12-23）：st.exam[卷] = { t 作答過的題, c 給過金幣的題, w 段考小題答錯過, k 小題複習時寫對（十六進位，一格 4 題）, b 最高分, d 第一次寫完的日期 }：題目取聯集、分數取高、日期取早
  function mergeExam(x, y) {
    const a = (x || {}).exam, b = (y || {}).exam; if (!a && !b) return {};
    const or = (p, q) => { p = String(p || ''); q = String(q || ''); let o = ''; for (let i = 0; i < Math.max(p.length, q.length); i++) o += ((parseInt(p[i] || '0', 16) || 0) | (parseInt(q[i] || '0', 16) || 0)).toString(16); return o; };
    const o = {};
    for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
      const p = (a || {})[k] || {}, q = (b || {})[k] || {}, r = o[k] = { ...q, ...p };
      for (const f of ['t', 'c', 'w', 'k', 'pa', 'pr']) if (p[f] || q[f]) r[f] = or(p[f], q[f]);
      if (p.pq || q.pq) { r.pq = {}; for (const d of [...new Set([...Object.keys(p.pq || {}), ...Object.keys(q.pq || {})])].sort()) r.pq[d] = or((p.pq || {})[d], (q.pq || {})[d]); }   // 修練點 EXPT20261226：哪天交卷拿到哪幾題
      for (const f of ['pu', 'pv']) if (p[f] || q[f]) r[f] = Math.max(+p[f] || 0, +q[f] || 0);
      if (p.b != null || q.b != null) r.b = Math.max(+p.b || 0, +q.b || 0);
      const d = [p.d, q.d].filter(Boolean).sort()[0]; if (d) r.d = d;
    }
    return { exam: o };
  }
  function mergeNovel(x, y) {
    const out = {};
    for (const f of ['novelq', 'novelqd', 'nqp', 'animd', 'nvrd']) {
      const m = { ...((y || {})[f] || {}) };
      for (const [k, v] of Object.entries((x || {})[f] || {})) if (!(k in m) || JSON.stringify(v) < JSON.stringify(m[k])) m[k] = v;
      if (Object.keys(m).length) out[f] = m;
    }
    const p = {};
    for (const src of [(x || {}).novelqp || {}, (y || {}).novelqp || {}]) for (const [ch, v] of Object.entries(src)) {
      if (!v) continue;
      const o = p[ch] = p[ch] || { page: 0, ans: {} };
      o.page = Math.max(o.page, +v.page || 0);
      for (const [q, a] of Object.entries(v.ans || {})) if (!(q in o.ans)) o.ans[q] = a;
    }
    if (Object.keys(p).length) out.novelqp = p;
    // 小說「答對累計 N/20」（nqs）：以前合併時沒帶到，一同步就歸零（2026-12-20 使用者「跨課、離開回來都要記得」）；後改的那份為準
    const xs = x || {}, ys = y || {};
    if (xs.nqs != null || ys.nqs != null || xs.nqh != null || ys.nqh != null) {   // nqh／nqrb：別的版本讀完半份獎勵的累計（2026-12-20），和 nqs 一起、同一個時間
      const w = (+xs.nqs_t || 0) === (+ys.nqs_t || 0) ? ((+xs.nqs || 0) + (+xs.nqh || 0) >= (+ys.nqs || 0) + (+ys.nqh || 0) ? xs : ys) : ((+xs.nqs_t || 0) > (+ys.nqs_t || 0) ? xs : ys);
      out.nqs = +w.nqs || 0; out.nqh = +w.nqh || 0; out.nqrb = +w.nqrb || 0; out.nqs_t = Math.max(+xs.nqs_t || 0, +ys.nqs_t || 0);
    }
    const lx = (x || {}).novelLast, ly = (y || {}).novelLast;
    const l = !lx ? ly : !ly ? lx : ((lx.t || 0) >= (ly.t || 0) ? lx : ly);
    if (l) out.novelLast = l;
    return out;
  }
  // 學習地圖（2026-12-21）：每一課做完的步驟兩邊聯集（留比較早的時間）、整課完成取早的；做到哪裡、上次的課用後改的那份
  // 「再走一次」會清掉步驟：用 t 比較新的那份的步驟，再補上另一份比 r（重走時間）晚做完的步驟
  function mergeLmap(x, y) {
    if (!x || !y) return (x || y) ? { lmap: x || y } : {};
    const L = {}, lx = x.L || {}, ly = y.L || {};
    for (const k of new Set([...Object.keys(lx), ...Object.keys(ly)])) {
      const a = lx[k], b = ly[k];
      if (!a || !b) { L[k] = a || b; continue; }
      const N = (a.t || 0) >= (b.t || 0) ? a : b, O = N === a ? b : a, r = Math.max(+a.r || 0, +b.r || 0), s = {};
      for (const src of [N.s || {}, O.s || {}]) for (const [st, t] of Object.entries(src)) if (+t > r && (!s[st] || +t < s[st])) s[st] = +t;
      const o = { ...O, ...N, s };
      if (r) o.r = r;
      { const g = {}; for (const src of [O.gf || {}, N.gf || {}]) for (const [f, t] of Object.entries(src)) if (+t > r) g[f] = Math.max(+t, g[f] || 0); if (Object.keys(g).length) o.gf = g; else delete o.gf; }   // GRAM6_20261224：練過的式兩台合起來，不會少
      const fins = [a.fin, b.fin].filter(Boolean); if (fins.length) o.fin = Math.min(...fins); else delete o.fin;
      L[k] = o;
    }
    const cx = x.cur, cy = y.cur, cur = !cx ? cy : !cy ? cx : ((cx.t || 0) >= (cy.t || 0) ? cx : cy);
    return { lmap: { ...y, ...x, L, ...(cur ? { cur } : {}) } };
  }
  // 每一組自己的複習時鐘（2026-12-22）：gp0＝[做過幾次, 最後日期, 下次到期]，取做得多的（一樣多取日期晚的），不會倒退；
  // rvx＝{ s: 跳過那次的日期（聯集）, e: [太簡單 1/0, 改的時間]（誰後改用誰的） }；gpm＝改規則那天（取早的）
  function mergeRv(x, y) {
    const o = {}, gx = (x || {}).gp0 || {}, gy = (y || {}).gp0 || {};
    if (Object.keys(gx).length || Object.keys(gy).length) {
      // 兩台改規則的日子不一樣：兩邊都有的組用先改的那台（後改的那台會把中間沒做的算成做過）；其他照做得多的
      const mx = (x || {}).gpm, my = (y || {}).gpm, first = mx && my && mx !== my ? (mx < my ? 'x' : 'y') : '';
      const ok = v => Array.isArray(v), g = {};
      for (const [k, v] of Object.entries(gy)) if (ok(v)) g[k] = v;
      for (const [k, v] of Object.entries(gx)) {
        if (!ok(v)) continue; const w = g[k];
        if (!w) { g[k] = v; continue; }
        if (first) { if (first === 'x') g[k] = v; continue; }
        if ((+v[0] || 0) > (+w[0] || 0) || ((+v[0] || 0) === (+w[0] || 0) && String(v[1] || '') >= String(w[1] || ''))) g[k] = v;
      }
      o.gp0 = g;
    }
    // rvx＝單字組、rvg＝文法段（2026-12-22）：s 跳過的日期、dn 做過的日期都聯集；e 太簡單誰後改用誰的
    for (const F of ['rvx', 'rvg']) {
      const rx = (x || {})[F] || {}, ry = (y || {})[F] || {};
      if (!Object.keys(rx).length && !Object.keys(ry).length) continue;
      const r = {};
      for (const k of new Set([...Object.keys(rx), ...Object.keys(ry)])) {
        const u = (rx[k] && typeof rx[k] === 'object') ? rx[k] : {}, v = (ry[k] && typeof ry[k] === 'object') ? ry[k] : {}, z = {};
        for (const L of ['s', 'dn']) { const ss = [...new Set([...(Array.isArray(u[L]) ? u[L] : []), ...(Array.isArray(v[L]) ? v[L] : [])])].sort(); if (ss.length) z[L] = ss; }
        if ((u.f && typeof u.f === 'object') || (v.f && typeof v.f === 'object')) { const f = { ...((v.f && typeof v.f === 'object') ? v.f : {}) }; for (const [fk, fd] of Object.entries((u.f && typeof u.f === 'object') ? u.f : {})) if (!f[fk] || String(fd) > String(f[fk])) f[fk] = fd; z.f = f; }   // 文法每式上次出的日期：取晚的
        const d1 = [u.d1, v.d1].filter(x => typeof x === 'string' && x).sort()[0]; if (d1) z.d1 = d1;   // 文法段第 1 天：取早的
        const ue = Array.isArray(u.e) ? u.e : null, ve = Array.isArray(v.e) ? v.e : null, e = !ue ? ve : !ve ? ue : ((+ue[1] || 0) >= (+ve[1] || 0) ? ue : ve); if (e) z.e = e;
        r[k] = z;
      }
      o[F] = r;
    }
    const gm = [(x || {}).gpm, (y || {}).gpm].filter(Boolean).sort()[0]; if (gm) o.gpm = gm;
    // WCLOCK_20261225 照字算：wc 每個字做得多的（一樣多取日期晚的、再取到期晚的）；wx 太簡單誰後改用誰的；wco 聯集；wct 今天的分組＝日期晚的，同一天用這台的、補上另一台多的字
    { const cx = x || {}, cy = y || {}, ob = v => (v && typeof v === 'object' ? v : {});
      const td = new Date(Date.now() + 864e5), mr = `${td.getFullYear()}-${String(td.getMonth() + 1).padStart(2, '0')}-${String(td.getDate()).padStart(2, '0')}`, fut = v => String(v || '') > mr;   // 時鐘調到未來的那台不算
      if (cx.wc || cy.wc) { const r = { ...ob(cy.wc) }; for (const [w, u] of Object.entries(ob(cx.wc))) { const v = r[w]; if (!Array.isArray(u)) continue;
          if (Array.isArray(v) && fut(u[1]) !== fut(v[1])) { if (fut(v[1])) r[w] = u; continue; }
          if (!Array.isArray(v) || (+u[0] || 0) > (+v[0] || 0) || ((+u[0] || 0) === (+v[0] || 0) && (String(u[1] || '') > String(v[1] || '') || (String(u[1] || '') === String(v[1] || '') && String(u[2] || '') >= String(v[2] || ''))))) r[w] = u; } o.wc = r; }
      if (cx.wx || cy.wx) { const r = { ...ob(cy.wx) }; for (const [w, u] of Object.entries(ob(cx.wx))) if (!r[w] || (+u[1] || 0) >= (+r[w][1] || 0)) r[w] = u; o.wx = r; }
      if (cx.wco || cy.wco) { const r = {}; for (const q of [ob(cx.wco), ob(cy.wco)]) for (const [d, a] of Object.entries(q)) if (Array.isArray(a)) r[d] = [...new Set([...(r[d] || []), ...a])]; o.wco = r;
        const dn = { ...ob(cy.done) }; for (const [k, v] of Object.entries(ob(cx.done))) dn[k] = typeof v === 'number' && typeof dn[k] === 'number' ? Math.max(v, dn[k]) : v; o.done = dn; }   // 兩台各做一部分：取大的
      if (cx.wcp || cy.wcp) { const r = {}; for (const q of [ob(cx.wcp), ob(cy.wcp)]) for (const [w, a] of Object.entries(q)) if (Array.isArray(a)) r[w] = [...new Set([...(r[w] || []), ...a])].sort(); o.wcp = r; }
      const tx = cx.wct && Array.isArray(cx.wct.g) && !fut(cx.wct.d) ? cx.wct : null, ty = cy.wct && Array.isArray(cy.wct.g) && !fut(cy.wct.d) ? cy.wct : null;
      if (tx || ty) { if (!tx || !ty || tx.d !== ty.d) o.wct = !tx ? ty : !ty ? tx : tx.d > ty.d ? tx : ty;
        else { const h = new Set(tx.g.flatMap(q => q.i || [])), g = tx.g.slice(), k = [...new Set([...(tx.k || []), ...(ty.k || [])])];
          for (const q of ty.g) { const i = (q.i || []).filter(w => !h.has(w)); if (i.length) g.push({ ...q, i }); } o.wct = { d: tx.d, g, ...(k.length ? { k } : {}) }; } } }
    // 每天最多複習幾組（2026-12-22）：誰後改用誰的；今天多做幾組 rvmore＝[日期, n]：日期晚的，同一天取大的
    { const cx = x || {}, cy = y || {}; if (cx.rvcap_t || cy.rvcap_t) { const w = (+cx.rvcap_t || 0) >= (+cy.rvcap_t || 0) ? cx : cy; o.rvcap = +w.rvcap || 0; o.rvcap_t = +w.rvcap_t || 0; }
      const mm = [cx.rvmore, cy.rvmore].filter(v => Array.isArray(v) && typeof v[0] === 'string').sort((u, v) => (u[0] < v[0] ? 1 : u[0] > v[0] ? -1 : (+v[1] || 0) - (+u[1] || 0)))[0]; if (mm) o.rvmore = [mm[0], +mm[1] || 0]; }
    // 文法總測驗（2026-12-22）：每一式 rvf＝{ k, l, d, e }：上次答對晚的那份（一樣晚取 k 大的；再一樣取到期晚的）；e 太簡單誰後改用誰的
    { const fx = (x || {}).rvf || {}, fy = (y || {}).rvf || {}; if (Object.keys(fx).length || Object.keys(fy).length) { const r = {};
        for (const k of new Set([...Object.keys(fx), ...Object.keys(fy)])) {
          const u = fx[k] && typeof fx[k] === 'object' ? fx[k] : null, v = fy[k] && typeof fy[k] === 'object' ? fy[k] : null;
          let w = !u ? v : !v ? u : (String(u.l || '') !== String(v.l || '') ? (String(u.l || '') > String(v.l || '') ? u : v) : (+u.k || 0) !== (+v.k || 0) ? ((+u.k || 0) > (+v.k || 0) ? u : v) : (String(u.d || '') >= String(v.d || '') ? u : v));
          if (!w) continue;
          const ue = u && Array.isArray(u.e) ? u.e : null, ve = v && Array.isArray(v.e) ? v.e : null, e = !ue ? ve : !ve ? ue : ((+ue[1] || 0) >= (+ve[1] || 0) ? ue : ve);
          w = { ...w }; if (e) w.e = e; else delete w.e; r[k] = w;
        } o.rvf = r; }
      // 哪天做完／跳過文法總測驗：聯集，同一天做完（d）勝過跳過（s）
      const qx = (x || {}).gqd || {}, qy = (y || {}).gqd || {}; if (Object.keys(qx).length || Object.keys(qy).length) { const q = { ...qy };
        for (const [d, v] of Object.entries(qx)) { if (!Array.isArray(v)) continue; const w = q[d]; if (!Array.isArray(w) || (v[0] === 'd' && w[0] !== 'd') || (v[0] === w[0] && (+v[1] || 0) > (+w[1] || 0))) q[d] = v; }
        o.gqd = q; } }
    return o;
  }
  // 文法（2026-12-21）：每一式的進度兩邊都留，最好成績取大的，其他（做到第幾題、略過）用這台的；設定（題型、版本）用這台的
  function mergeGram(x, y) {
    const gx = (x || {}).gram, gy = (y || {}).gram;
    if (!gx || !gy) return (gx || gy) ? { gram: gx || gy } : {};
    const m = { ...(gy.m || {}) };
    for (const [id, r] of Object.entries(gx.m || {})) {
      const o = m[id];
      m[id] = !o ? r : { ...o, ...r, best: Math.max(+o.best || 0, +r.best || 0) };
    }
    // 2026-12-21：每一式第一次練完（fd，御時碎片照這個算）兩台聯集；舊的御時碎片 ys 取大的、ysm 聯集（以前只留這台的）
    const fd = { ...(gy.fd || {}), ...(gx.fd || {}) }, fx = { ...(gy.fx || {}), ...(gx.fx || {}) }, ysm = { ...(gy.ysm || {}), ...(gx.ysm || {}) };
    const extra = { ...(Object.keys(fd).length ? { fd } : {}), ...(Object.keys(fx).length ? { fx } : {}), ...(Object.keys(ysm).length ? { ysm } : {}), ...((gx.ys != null || gy.ys != null) ? { ys: Math.max(+gx.ys || 0, +gy.ys || 0) } : {}) };
    /*catch1223*/ // 接答案：最高分取大的、接過的式聯集、今天有獎勵的局數取大的（不是同一天留比較晚的那天）
    const cgb = { ...(gy.cgb || {}) }; for (const [k, v] of Object.entries(gx.cgb || {})) cgb[k] = Math.max(+cgb[k] || 0, +v || 0);
    const cgf = { ...(gy.cgf || {}), ...(gx.cgf || {}) }, dn = d => String(d || '').split('-').reduce((a, n) => a * 100 + (+n || 0), 0);
    const cgOk = c => (c && dn(c.d) <= dn(((t) => t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate())(new Date(Date.now() + 864e5))) ? c : null), dx = cgOk(gx.cgd), dy = cgOk(gy.cgd);   // 時鐘調到未來的那台不算
    const cgd = !dx ? dy : !dy ? dx : dx.d === dy.d ? { d: dx.d, n: Math.max(+dx.n || 0, +dy.n || 0) } : dn(dx.d) > dn(dy.d) ? dx : dy;
    const cgw = { ...(gy.cgw || {}) }; for (const [k, v] of Object.entries(gx.cgw || {})) if (!cgw[k] || (+v[1] || 0) >= (+cgw[k][1] || 0)) cgw[k] = v;
    if (gx.cgd || gy.cgd) extra.cgd = null;
    Object.assign(extra, Object.keys(cgw).length ? { cgw } : {}, Object.keys(cgb).length ? { cgb } : {}, Object.keys(cgf).length ? { cgf } : {}, cgd ? { cgd } : {});
    return { gram: { ...gy, ...gx, m, ...extra } };
  }
  // 龜石、御時術、御字術（2026-12-21）：龜石 gs 留比較早拿到的那一份（gsw 跟著它）、gss 儀式看過任一台就算；
  //   御時術看過的層 yshs 聯集（留早的時間）；御字術看過的層 yzs 取大的
  function mergeYs(x, y) {
    x = x || {}; y = y || {};
    const out = {}, gx = +x.gs || 0, gy = +y.gs || 0;
    if (gx || gy) { const w = !gx ? y : !gy ? x : gx <= gy ? x : y; out.gs = +w.gs; if (w.gsw) out.gsw = w.gsw; }
    if (x.gss || y.gss) out.gss = Math.max(+x.gss || 0, +y.gss || 0) || 1;
    const h = { ...(y.yshs || {}) };
    for (const [k, v] of Object.entries(x.yshs || {})) if (!h[k] || (+v && +v < +h[k])) h[k] = v;
    if (Object.keys(h).length) out.yshs = h;
    if (x.yzs != null || y.yzs != null) out.yzs = Math.max(+x.yzs || 0, +y.yzs || 0);
    return out;
  }
  // 看影片學生字加的字 {字: {d: 日期, …}}：兩邊聯集，同一個字留比較早的（和電腦版 webpub.merge_vadd 一樣）
  function mergeVadd(x, y) {
    const out = { ...(x || {}) };
    for (const [k, v] of Object.entries(y || {})) if (v && typeof v === 'object' && (!out[k] || (v.d || '') < (out[k].d || ''))) out[k] = v;
    return Object.keys(out).length ? { vadd: out } : {};
  }
  // 我的翻譯 {字: [中文, 改的時間]}：誰後改用誰的（和電腦版一樣）
  // 太簡單、不再複習的字：{字: [1 略過 / 0 救回, 時間]}，誰後改用誰的
  // XW1_20261227 自選單字 {字: {k, s, t, m, x, g, l, v}}：每個字各自誰後改用誰的（拿掉也留著記錄）；哪邊背過了就是背過，不會退回去
  function mergeXw(x, y) {
    const out = {}, ok = e => !!e && typeof e === 'object';
    for (const q of [x, y]) for (const [k, v] of Object.entries(ok(q) ? q : {})) {
      if (!ok(v)) continue; const o = out[k]; if (!o) { out[k] = v; continue; }
      if (!!+v.g !== !!+o.g) { if (+v.g) out[k] = v; continue; }
      if ((+v.m || 0) > (+o.m || 0) || ((+v.m || 0) === (+o.m || 0) && JSON.stringify(v) > JSON.stringify(o))) out[k] = v;
    }
    return Object.keys(out).length ? { xw: out } : {};
  }
  function mergeSkip(x, y) {
    const out = { ...(x || {}) };
    for (const [k, v] of Object.entries(y || {})) if (Array.isArray(v) && (!out[k] || (v[1] || 0) > (out[k][1] || 0))) out[k] = v;
    return Object.keys(out).length ? { skip: out } : {};
  }
  // 🔧 發音不對的回報：[1|0, 時間, 'kk'|'say']，誰後改用誰的
  function mergeRep(x, y) {
    const out = { ...(x || {}) };
    for (const [k, v] of Object.entries(y || {})) if (Array.isArray(v) && (!out[k] || (v[1] || 0) > (out[k][1] || 0))) out[k] = v;
    return Object.keys(out).length ? { rep: out } : {};
  }
  function mergeZhm(x, y) {
    const out = { ...(x || {}) };
    for (const [k, v] of Object.entries(y || {})) if (Array.isArray(v) && (!out[k] || (v[1] || 0) > (out[k][1] || 0))) out[k] = v;
    return Object.keys(out).length ? { zhm: out } : {};
  }
  // 內建字庫（雅思…）篩過的字：兩邊聯集，同一個字留比較早的日期（和電腦版 decks.merge_part 一樣）
  function mergeDecks(x, y) {
    const out = {};
    for (const src of [x || {}, y || {}]) for (const [did, v] of Object.entries(src)) {
      if (!v || typeof v !== 'object') continue;
      const o = out[did] = out[did] || { add: {}, known: {} };
      for (const k of ['add', 'known']) for (const [lem, d] of Object.entries(v[k] || {})) if (!o[k][lem] || (d || '') < (o[k][lem] || '')) o[k][lem] = d;
    }
    return Object.keys(out).length ? { decks: out } : {};
  }
  // 學習成長（和電腦版同樣的規則）：目標歷史、過去紀錄取聯集（同一天：紀錄留讀得多的），單字量設定誰後改用誰的
  function mergeGrowth(a, b) {
    const out = {};
    const gh = { ...(b.ghist || {}), ...(a.ghist || {}) };
    if (Object.keys(gh).length) out.ghist = gh;
    const hs = { ...(a.ghis || {}) };
    for (const [d, v] of Object.entries(b.ghis || {})) {
      const o = hs[d];
      if (v && typeof v === 'object' && (!o || (v.n || 0) + (v.r || 0) > (o.n || 0) + (o.r || 0))) hs[d] = v;
    }
    if (Object.keys(hs).length) out.ghis = hs;
    const gc = (+((b.gcfg || {}).t) || 0) > (+((a.gcfg || {}).t) || 0) ? b.gcfg : a.gcfg;
    if (gc) out.gcfg = gc;
    return out;
  }
  // 新生字學習紀錄：日期 → 字（照讀的順序）；同一個字以最早那天為準
  function mergeLearn(x, y) {
    const out = {}, first = {};
    for (const L of [x || {}, y || {}]) for (const d of Object.keys(L)) for (const id of L[d]) if (!first[id] || d < first[id]) first[id] = d;
    for (const L of [x || {}, y || {}]) for (const d of Object.keys(L).sort()) for (const id of L[d])
      if (first[id] === d && !(out[d] = out[d] || []).includes(id)) out[d].push(id);
    return out;
  }
  const eqv = (k, x, y) => (SAFE.includes(k) ? (!x || !y ? !x === !y : canon(x) === canon(y)) : JSON.stringify(x || null) === JSON.stringify(y || null));
  const differs = (x, y) => KEYS.some(k => !eqv(k, (x.keys[k] || {}).v, ((y && y.keys && y.keys[k]) || {}).v));
  // 把合併好的寫回這台（發音練習的會員密碼保留這台的）
  function apply(M, C) {
    if (!mineNow()) { stopOther(); return; }
    for (const k of KEYS) {
      const e = M.keys[k];
      if (!e) continue;
      let v = e.v;
      if (k.endsWith(':pron')) { const pw = (parse(get(k)) || {}).pw; v = { ...v }; if (pw) v.pw = pw; }
      if (SAFE.includes(k)) { v = { ...v, _own: UID() }; const old = get(BASE), c = C && trunk(k, C); if (c) { v._n = Math.max(+v._n || 0, +c._n || 0); rebase(k, C); } const js = JSON.stringify(v); put(k, js); if (get(k) !== js) { room(); put(k, js); } if (get(k) !== js) { if (old === null) { try { ls.removeItem(BASE); } catch (e) { /* */ } delete mem[BASE]; } else put(BASE, old); continue; }   /* 放不下：對帳的內容也退回去 */ }
      else put(k, JSON.stringify(v));
      meta.t[k] = e.t || 0;
    }
    saveMeta();
  }

  /* ---------- 壓縮（減少流量） ---------- */
  async function pack(obj) {
    const s = JSON.stringify(obj);
    if (!window.CompressionStream) return s;
    try {
      const buf = await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
      const u = new Uint8Array(buf); let b = '';
      for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
      return 'gz:' + btoa(b);
    } catch (e) { return s; }
  }
  async function unpack(s) {
    if (s && s.startsWith('r1:')) s = s.slice(3);   // RESET1226
    if (!s) return null;
    if (s.startsWith('gz:')) {
      const u = Uint8Array.from(atob(s.slice(3)), c => c.charCodeAt(0));
      s = window.DecompressionStream ? await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : inflate(u);
    }
    return parse(s);
  }

  /* ---------- 連線 ---------- */
  async function call(body, ms = 15000, keepalive = false) {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal, keepalive: keepalive && body.body && body.body.length < 60000 });
      let j = {}; try { j = await r.json(); } catch (e) { /* ignore */ }
      return { status: r.status, ...j };
    } catch (e) { return { status: 0 }; } finally { clearTimeout(to); }
  }
  /* RESET1226 雲端重設記號：某個帳號的存檔換成乾淨的那份以後，每台都要丟掉自己的舊資料，不能再合併回去（12-26 yaping 被一台舊裝置加總回去）。
     雲端最外層 rst＝重設的時間(ms)。這台記著「手上這份是從哪個記號來的」（jhvocab-sync:rst:…，登出就清掉、收著的進度裡也有一份）：
       雲端的比較新 → 這台的整份丟掉（留一份 old:…:rst），直接用雲端的，畫面重新載入。
       雲端的不見了 → 舊版網頁剛蓋上去：不採用（留一份 old:…:bad），用這台的補回來。
       這台沒有乾淨的 → 照平常合併，但不補記號，等有乾淨的那台來補。
     -1＝沒網路時剛登入，從空的開始：不用丟。沒有記號的帳號完全不受影響。 */
  const RSTK = () => 'jhvocab-sync:rst:' + VER + ':' + UID();
  const seenRst = () => +get(RSTK()) || 0;
  const setRst = n => { if (n) put(RSTK(), String(n)); else if (get(RSTK()) !== null) try { ls.removeItem(RSTK()); } catch (e) { /* */ } if (rstPage !== null) rstPage = Math.max(0, n); };
  let rstPage = null;   // 畫面的程式載入時記得的；之後變大＝別的分頁剛重設
  function rstStop() { if (frozen || stopped) return; frozen = true; clearTimeout(timer); timer = null; clearTimeout(again); location.reload(); }
  function keepRaw(tag, x) { const b = 'jhvocab-sync:old:' + VER + ':' + UID() + ':' + tag, s = JSON.stringify({ at: Date.now(), ...x }); put(b, s); if (get(b) !== s) try { ls.removeItem(b); } catch (e) { /* */ } }
  function reset(C, t, first) {   // first：這台現在的是訪客的（或剛從空的開始），不丟；只丟這個帳號以前收著的
    const u = UID(), n = +C.rst, drop = first ? [] : KEYS, raw = {}, pk = KEYS.find(k => k.endsWith(':pron')), pw = (parse(get(pk)) || {}).pw;
    for (const k of drop) { const s = get(k); if (s !== null && k !== pk) raw[k] = s; }
    for (const k of [...drop, ...(first ? [] : [BASE, 'coinx-day', ...MINE, MY(u)]), ...lefts(u).filter(k => (+(parse(get(k)) || {}).rst || 0) < n)]) { try { ls.removeItem(k); } catch (e) { /* */ } }
    if (first) return setRst(n);
    put(RSTK(), String(n));
    if (pw) put(pk, JSON.stringify({ pw }));   // 發音練習的會員密碼只在這台：留著
    delete mem[BASE]; newAk = mkAk(); for (const k of SAFE) delete seen[k];
    Object.assign(meta, { t: {}, cloudT: t, dirty: false, last: Date.now(), err: '' });
    cloud = C; settle(C); apply(merge(snap(), C), C); meta.dirty = false; saveMeta();
    if (Object.keys(raw).length) keepRaw('rst', { raw: noPw(raw, C) });
  }
  /* 冒險版和一般版在同一個網址、共用登入：在一邊登出或換人，另一邊還留著上一個人的紀錄。
     所以記著「這個版本手上這份是誰的」；打開時不是現在這個人 → 收在他自己名下、清掉，他下次登入再接回去。 */
  const WHOSE = 'jhvocab-sync:whose:' + VER;
  function strand() {
    const bo = (parse(get(BASE)) || {}).own; if (bo && bo === UID()) return;   // 帳本是現在這個人的
    const w = (meta.cloudT && bo) || get(WHOSE);
    if (!w || w === UID()) return;
    const x = { t: meta.t, cloudT: meta.cloudT, last: meta.last, rst: +get('jhvocab-sync:rst:' + VER + ':' + w) || 0, raw: {} };
    for (const k of [...KEYS, BASE]) { const s = get(k); if (s !== null) x.raw[k] = s; }
    const B = (parse(x.raw[BASE]) || {}).k || {}, need = meta.dirty || SAFE.some(k => x.raw[k] && !((B[k] || {}).e || []).some(e => canon(e.v || {}) === canon(parse(x.raw[k]) || {})));   // 都存上雲端了就不用收
    for (const k of [...KEYS, META, BASE, OUT, WHOSE, 'jhvocab-sync:rst:' + VER + ':' + w]) { try { ls.removeItem(k); } catch (e) { /* */ } }
    x.raw = noPw(x.raw, null, meta.kd);
    if (need) { const b = LEFT(w) + (lefts(w).length ? ':' + Date.now() : ''), s = JSON.stringify(x); put(b, s); if (get(b) !== s) { room(); put(b, s); } }   // 先清再寫：空間快滿也放得下
    Object.assign(meta, { t: {}, cloudT: 0, dirty: false, last: 0, err: '' });
  }
  /* LD1_20270102 剛和雲端對齊就要自己重新載入（登入、換新版）：記一下，載入後不用再等雲端。只認同一個帳號、同一份、20 秒內、用一次就丟 */
  const QK = 'jhvocab-quick'; let lastOk = 0;
  function quick(ms) { try { if (on() && lastOk && Date.now() - lastOk < (ms || 3000)) sessionStorage.setItem(QK, JSON.stringify([acc.id + '|' + (meta.cloudT || 0), Date.now()])); } catch (e) { /* */ } }
  function quickOk() { try { const a = parse(sessionStorage.getItem(QK)); sessionStorage.removeItem(QK); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  async function pull(ms, first, pre) {   // pre：登入時已經拿到的那份（LD1_20270102），不用再問一次
    const t0 = meta.cloudT || 0, r = pre || await call({ act: 'get', id: acc.id, pw: acc.pw, ver: VER }, ms);
    if (r.status === 401) { meta.err = 'pw'; saveMeta(); return null; }
    if (r.status !== 200) { meta.err = 'net'; saveMeta(); return null; }
    meta.err = ''; lastOk = Date.now();
    let C = null;
    try { C = await unpack(r.body); } catch (e) { C = null; }
    if (r.body && (!C || !isO(C.keys))) { meta.err = 'net'; saveMeta(); return null; }   // 解不開不是「空的」：不能拿空的去蓋雲端
    if (!mineNow()) { stopOther(); return null; }
    if ((meta.cloudT || 0) !== t0) return null;   // 等的時候這一頁自己存過了：這份是舊的
    C = C || { keys: {} }; C.pt = r.t || 0; C.prevT = t0;
    const n1 = +C.rst || 0, n0 = seenRst();   // RESET1226
    if (n1 > n0) {
      const f = first || n0 < 0;
      reset(C, r.t || 0, f);
      if (!f) { if (rstPage !== null) { if (kickedOn) frozen = true; else rstStop(); return null; } C.prevT = r.t || 0; }   // 畫面上還是舊的：停下來重新載入
    } else if (n0 > 0 && n1 < n0 && !first && (get(MAIN) || get(SAFE[0] || MAIN))) { keepRaw('bad', { C: C.keys }); C = { keys: {}, sess: C.sess, rst: n0, pt: C.pt, prevT: t0 }; }
    else if (!n1 && n0) setRst(0);
    settle(C); seeSess(C);
    if (C.mix && !kickedOn) { meta.err = 'mix'; saveMeta(); mixBar(); return null; }   // 雲端這份標明是別人的、這台又沒有好的可以補：先不動它
    return { C: C || { keys: {} }, t: r.t || 0 };
  }
  /* ---------- 一個帳號一次只在一台用（2026-12-19 使用者；SAVEGUARD20261225 改成自動登出） ----------
     每次存上雲端都記下現在是誰在用（sess：sid＝這一頁，dev＝這台這個網站，o＝哪個網站，fp＝這台裝置的特徵）。
     有人在這一頁按了第一下，就把「現在用的是這裡」存上去；別台看到換人了，先補存、再登出。
     同一台的別的分頁、別的網站（單字術 ↔ 冒險版）不算別台，靠合併就好。沒連上雲端時什麼都不做。
     大人、小孩各是自己的代號，分開算。比的是「和我知道的不一樣了」，不看時鐘。 */
  const SID = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const DEV = (() => { try { let d = rawGet.call(ls, 'jhvocab-sync:dev'); if (!d) { d = Math.random().toString(36).slice(2); rawSet.call(ls, 'jhvocab-sync:dev', d); } return d; } catch (e) { return SID; } })();
  const PAIR = 'jhvocab-sync:pair';
  const pairs = () => { const a = parse(get(PAIR)); return Array.isArray(a) ? a : []; };
  try {   // 從另一個網站按連結過來：網址帶著那邊的裝置號碼 → 記下是同一台
    const u = new URL(location.href), d = u.searchParams.get('pd');
    if (d) { if (/^[a-z0-9]{5,24}$/.test(d) && d !== DEV) put(PAIR, JSON.stringify([d, ...pairs().filter(x => x !== d)].slice(0, 6))); u.searchParams.delete('pd'); history.replaceState(null, '', u.pathname + u.search + u.hash); }
  } catch (e) { /* */ }
  let _fp = null, _f2 = '';
  function FP() {
    if (_fp !== null) return _fp;
    const n = navigator, touch = n.maxTouchPoints || 0; let gl = '';
    try { const g = document.createElement('canvas').getContext('webgl'), x = g && g.getExtension('WEBGL_debug_renderer_info'); gl = g ? g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) : ''; } catch (e) { /* */ }
    let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { /* */ }
    _f2 = hash([String(n.userAgent).replace(/[\d._]+/g, ''), n.platform, n.hardwareConcurrency, n.deviceMemory, touch, touch ? Math.max(screen.width, screen.height) + 'x' + Math.min(screen.width, screen.height) : '', n.language, tz, gl].join('|'));
    return (_fp = hash([n.userAgent, n.platform, n.hardwareConcurrency, n.deviceMemory, touch, touch ? Math.max(screen.width, screen.height) + 'x' + Math.min(screen.width, screen.height) : '', n.language, tz, gl].join('|')));
  }
  let boot = false;
  const stays = () => isKid() && kept(acc.id);   // 勾過「記住我」的裝置上的小孩
  let fails = 0, again = null, kickedOn = false, claimed = false, known, lastPull = 0;
  const F2 = () => { FP(); return _f2; };   // FORGET1227 不含瀏覽器版本號：瀏覽器更新後還認得是同一台
  const mySess = () => ({ sid: SID, dev: DEV, at: Date.now(), o: location.host, fp: FP(), f2: F2(), pr: pairs() });
  const sameDev = s => s.dev === DEV || !!(s.o && s.o !== location.host && ((s.fp && s.fp === FP()) || (s.f2 && s.f2 === F2()) || pairs().includes(s.dev) || (s.pr || []).includes(DEV)));
  function seeSess(C) {
    const s = C.sess; if (!s || !s.sid || kickedOn || frozen) return;
    if (!s.o) return;   // 舊版網頁存的，分不出是不是同一台：不登出
    if (s.dev === DEV) meta.sd = acc.at || 1;   // FORGET1227 sd：這次登入（acc.at）後，這台真的用過、也存上雲端過
    if (boot && known === undefined && meta.sd === (acc.at || 1) && !claimed && s.sid !== SID && !sameDev(s) && !stays()) return kicked(C);   // 網頁關著的時候，別台用過了：打開就是登出的
    if (known === undefined || s.sid === known || s.sid === SID || sameDev(s)) { known = s.sid; return; }
    kicked(C);
  }
  // 有人真的在這一頁按了：告訴雲端「現在用的是這裡」
  function watchUse() {
    const use = e => {
      if (claimed || kickedOn || frozen || !e.isTrusted || !on()) return;
      claimed = true; meta.dirty = true; saveMeta();
      clearTimeout(timer); timer = setTimeout(() => push(false), 300);
    };
    for (const t of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(t, use, { capture: true, passive: true });
    window.addEventListener('storage', e => {
      if (e.storageArea !== ls) return;
      if ((e.key === ACC || e.key === null) && !mineNow()) stopOther();
      else if (on() && e.key === RSTK() && (+e.newValue || 0) > (rstPage || 0)) rstStop();
      else if (e.key === OUT && e.newValue && !kickedOn && !frozen && on()) { const o = parse(e.newValue); if (o && o.id === acc.id) kicked(null); }
    });
  }
  function quiet() {
    try { document.querySelectorAll('audio,video').forEach(m => m.pause()); } catch (e) { /* */ }
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* */ }
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* */ }
  }
  function cover(title, text, btns) {   // 蓋住整個畫面的說明
    quiet();
    const d = document.createElement('div'); d.id = 'syCover'; d.setAttribute('role', 'alertdialog');
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:rgba(20,24,40,.82);padding:20px';
    d.innerHTML = `<div style="background:#fff;border-radius:16px;padding:24px 20px;width:100%;max-width:380px;box-sizing:border-box;text-align:center;line-height:1.6;color:#222"><b style="font-size:21px">${title}</b><p style="margin:10px 0 18px;font-size:16px">${text}</p>${btns.map((b, i) => `<button class="btn${i ? '' : ' primary'}" data-b="${i}" style="display:block;width:100%;font-size:${i ? 16 : 19}px;padding:12px;margin-top:10px">${b[0]}</button>`).join('')}</div>`;
    d.querySelectorAll('[data-b]').forEach(b => { b.onclick = () => btns[+b.dataset.b][1](b); });
    for (const t of ['keydown', 'keyup', 'keypress']) window.addEventListener(t, e => { if (document.contains(d) && !d.contains(e.target)) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    document.body.appendChild(d); const f = d.querySelector('button'); if (f) f.focus();
    return d;
  }
  const outText = () => `<b>${esc(whoName(profs().find(x => x.id === acc.id) || { id: acc.id }))}</b> 剛剛在另一台裝置使用，所以這台自動登出了。<br>一個帳號一次只能在一台用，進度才不會亂掉。`;
  const goOther = () => { try { ls.removeItem(OUT); sessionStorage.setItem('jhvocab-login', '1'); } catch (e) { /* */ } location.hash = 'switch'; location.reload(); };
  // 別台開始用了：先擋住畫面，把這台還沒存的補上雲端，再登出
  function kicked(C) {
    if (kickedOn) return;
    kickedOn = true; clearTimeout(timer); timer = null;
    put(OUT, JSON.stringify({ id: acc.id, at: Date.now(), f: 1 }));
    if (!stays()) {   // FORGET1227 存好就把代號、密碼、這台的紀錄都清掉
      const kid = isKid(), nm = whoName(profs().find(x => x.id === acc.id) || { id: acc.id });
      const done = lastSave(C).then(autoOut).catch(e => { console.warn('autoOut', e); return false; });
      const go = login => async b => { b.disabled = true; b.textContent = '請稍等…'; await Promise.race([done, new Promise(r => setTimeout(r, 15000))]); bye(login); location.reload(); };
      const d = cover('這台已經登出', byeText(nm, kid), [['登入', go(true)], ['先不登入', go(false)]]);
      done.then(left => { const p = d.querySelector('p'); if (left && p) p.innerHTML += '<br><br>有些進度還沒存上雲端，先留在這台，下次在這台登入會補上去。'; });
      return;
    }
    const done = lastSave(C);
    const wait = b => { b.disabled = true; b.textContent = '請稍等…'; return Promise.race([done, new Promise(r => setTimeout(r, 8000))]); };
    cover('這台已經登出', outText(), [
      ['在這台繼續用', async b => { await wait(b); try { ls.removeItem(OUT); sessionStorage.setItem('jhvocab-claim', '1'); } catch (e) { /* */ } location.reload(); }],
      ['換別的帳號', async b => { await wait(b); goOther(); }]]);
  }
  const BYE = 'jhvocab-sync:bye';   // 剛被自動登出：下次打開說一聲（不記是誰）
  const byeText = (nm, kid) => `${nm ? `<b>${esc(nm)}</b> 剛剛在別台裝置使用` : '你的帳號剛剛在別台裝置使用'}，所以這台自動登出了。<br>${kid ? '要在這台用，請用代號和密碼登入；不知道密碼的話，到單字術用當初建立它的帳號登入，再按「切換帳號」就能換過來。' : '這台沒有留下代號和密碼，要用的話請再登入一次。'}`;
  // 按了「登入」或「先不登入」之後
  function bye(login) {
    try { ls.removeItem(BYE); } catch (e) { /* */ }
    if (login) { if (window.SITE && SITE.own) try { sessionStorage.setItem('jhvocab-login', '1'); } catch (e) { /* */ } }   // 冒險版、一般版沒登入時本來就會先出現登入畫面
    else if (!on()) { acc = { skip: true }; saveAcc(); }
  }
  // 自動登出最後一步：沒存上去的收起來，再清掉。回傳有沒有東西還沒存上去
  function autoOut() {
    if (!on() || !mineNow()) return false;   // 別的分頁已經清好了
    kidsDirty(); fold(); if (ahead()) meta.dirty = true;
    const left = meta.dirty;
    put(BYE, String(Date.now()));
    if (!left || stash()) wipe('', true);
    else {   // 這台放不下：先只清代號和密碼，紀錄留給下次打開時的 strand() 收（它會先清再寫）
      const id = acc.id; saveMeta(); put(WHOSE, UID()); acc = {}; try { ls.removeItem(ACC); ls.removeItem(OUT); } catch (e) { /* */ }
      forget(id, '', true);
    }
    return left;
  }
  function byeCard(host) {
    if (get(BYE) === null) return;
    if (on()) { try { ls.removeItem(BYE); } catch (e) { /* */ } return; }
    return new Promise(res => {
      host.innerHTML = '';
      const d = cover('這台已經登出', byeText('', false), [['登入', () => { bye(true); d.remove(); res(); }], ['先不登入', () => { bye(false); d.remove(); res(); }]]);
    });
  }
  async function lastSave(C) {
    await new Promise(r => setTimeout(r, 900));   // 等畫面自己的存檔先寫完（遊戲存檔慢 0.3 秒）
    for (let i = 0; busy && i < 60; i++) await new Promise(r => setTimeout(r, 100));
    quiet();
    busy = true;
    try {
      if (C) cloud = C;
      kidsDirty();
      for (let i = 0; i < 3 && mineNow() && !frozen; i++) {
        if (i || !C || !cloud) { const p = await pull(8000); if (!p) break; cloud = p.C; meta.cloudT = p.t; } else meta.cloudT = C.pt;
        const L = snap();
        if (!differs(merge(L, cloud), cloud)) { meta.dirty = false; saveMeta(); break; }
        const r = await putMerged(L, cloud.sess);   // 「現在誰在用」照雲端的，不搶回來
        if (r.status === 200) { meta.dirty = false; meta.last = Date.now(); saveMeta(); break; }
        if (r.status !== 409) { meta.dirty = true; saveMeta(); break; }
      }
    } catch (e) { console.warn('out', e); meta.dirty = true; saveMeta(); } finally { busy = false; frozen = true; }
  }
  // 重新整理、下次打開：還是登出的樣子，按一下就回來
  function outCard(host, hash) {
    try { if (sessionStorage.getItem('jhvocab-claim')) { sessionStorage.removeItem('jhvocab-claim'); claimed = true; } } catch (e) { /* */ }
    const o = parse(get(OUT));
    if (!o) return;
    if (o.id !== acc.id || /^#(go-|switch|kid|adult|who)/.test(hash || '')) { try { ls.removeItem(OUT); } catch (e) { /* */ } return; }
    return new Promise(res => {
      const d = cover('這台已經登出', outText(), [
        ['在這台繼續用', () => { try { ls.removeItem(OUT); } catch (e) { /* */ } d.remove(); claimed = true; meta.dirty = true; res(); }],
        ['換別的帳號', goOther]]);
      host.innerHTML = '';
      window.addEventListener('storage', e => { if (e.key === ACC && !mineNow()) location.reload(); });
    });
  }
  // 這台在另一個分頁換了帳號：這一頁不能再寫、不能再傳
  let stopped = false;
  function stopOther() {
    if (stopped) return; stopped = true; frozen = true; clearTimeout(timer); timer = null;
    if (kickedOn) return;   // FORGET1227 正在自動登出：別的分頁先清好了，畫面上已經有說明
    const old = document.getElementById('syCover'); if (old) old.remove();
    const show = () => cover('這台換過帳號了', '這台在另一個分頁換了帳號，所以這一頁先停用，免得把兩個人的紀錄混在一起。', [['重新載入', () => location.reload()]]);
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  }
  function mixBar() {
    if (document.getElementById('syMix') || !document.body) return;
    const d = document.createElement('div'); d.id = 'syMix'; d.textContent = '⚠️ 雲端的遊戲紀錄怪怪的，先停止同步，進度會留在這台。請按「回報問題」告訴我們。';
    d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;background:#fff3bf;color:#5c3c00;padding:10px 14px;text-align:center;font-size:15px';
    d.onclick = () => d.remove(); document.body.appendChild(d);
  }

  async function push(keepalive) {
    clearTimeout(timer); timer = null;
    if (!on() || busy || frozen || kickedOn) return;
    if (!mineNow()) { stopOther(); return; }
    let late = false;   // LD1：打開時沒等雲端，這裡才發現雲端比較新：存好以後要把新的拿回這台
    busy = true; meta.dirty = false;   // 還沒存成功以前，存在這台的記號仍是「有沒存的」（送到一半就關掉也不會漏）
    try {
      if (!cloud) { const t0 = meta.cloudT || 0, p = await pull(); if (!p) throw 0; if (lag) { lag = false; if (p.t !== t0) { const L = snap(); late = differs(L, merge(L, p.C)); } } cloud = p.C; meta.cloudT = p.t; }
      for (let i = 0; i < 4; i++) {
        if (!cloud) { const p = await pull(); if (!p) throw 0; cloud = p.C; meta.cloudT = p.t; }
        if (frozen || kickedOn) throw 0;   // 剛發現別的地方打開了：不要再存
        // 每次都拿這台現在的（別的分頁可能剛存過）：拿舊的去比會變成「少掉了」
        const r = await putMerged(snap(), claimed ? mySess() : cloud.sess, keepalive);
        if (r.status === 200) { fails = 0; if (claimed) { known = SID; meta.sd = acc.at || 1; } meta.last = Date.now(); meta.err = ''; if (ahead()) meta.dirty = true;   /* 還有沒算進去的：等一下再存 */ saveMeta(); if (late) waitHomeThenReload(); return; }
        if (r.status === 409) { const p = await pull(); if (!p) throw 0; cloud = p.C; meta.cloudT = p.t; continue; }
        meta.err = r.status === 401 ? 'pw' : 'net';
        throw 0;
      }
      throw 0;
    } catch (e) {
      meta.dirty = true; if (!frozen || kickedOn) saveMeta();
      if (!frozen && !kickedOn) { clearTimeout(again); again = setTimeout(() => push(false), Math.min(120000, 10000 * (fails = Math.min(12, fails + 1)))); }   // 沒存成功：過一下自己再試
    } finally { busy = false; if (meta.dirty && !fails) schedule(); }
  }
  function schedule() {
    if (!on() || frozen || kickedOn) return;
    if (document.hidden) { clearTimeout(timer); timer = setTimeout(() => push(true), 100); return; }
    if (!timer) timer = setTimeout(() => push(false), 5000);   // 平常就常存（2026-12-19 使用者：時時同步，離開時才不會等很久）；原本 20 秒
  }

  /* ---------- 別台裝置更新過 → 回到首頁時換成最新的 ---------- */
  const atHome = () => { const b = document.getElementById('homeBtn'); return !b || b.hidden; };
  let pendingSince = 0, hiddenAt = 0, lag = false;   // lag：LD1 打開時沒等雲端，還沒再看過
  async function check() {
    if (!on() || busy || frozen) return;
    const p = await pull(8000);
    if (!p || kickedOn || busy || frozen) return;
    lag = false; if (p.t === meta.cloudT) return;
    cloud = p.C; meta.cloudT = p.t; saveMeta();
    const L = snap(), M = merge(L, p.C);
    if (differs(L, M)) waitHomeThenReload(); else if (differs(M, p.C)) schedule();
  }
  // 這一頁手上的是不是最新的（2026-12-22，送禮結清用）：雲端沒有別台存過更新的，這一頁也沒有等著重新載入。
  // 舊頁面（筆電闔上又打開）不能自己存檔：一存就變成「最新」，會把別台玩的蓋掉。不確定就回 false
  async function fresh() {
    if (!on() || busy || frozen || pendingSince || document.hidden) return false;
    const p = await pull(8000);
    if (!p || busy || frozen || kickedOn || pendingSince || document.hidden) return false;
    const k = 'jhvocab-game:rpg', L = snap(), v = x => { const z = (x.keys[k] || {}).v; return z ? canon(z) : 'null'; };   // 結清只寫遊戲存檔，只比這一份
    const tk = x => { const z = (x.keys['jhvocab-game:tank'] || {}).v; return z ? canon(z) : 'null'; };
    if (p.t !== meta.cloudT && (v(L) !== v(p.C) || tk(L) !== tk(p.C))) return false;   // 雲端有新的上傳：遊戲存檔或魚池不一樣才算這一頁是舊的（別的分頁只背單字、上次上傳的回應斷掉都不算）
    return v(L) === v(merge(L, p.C));
  }
  function waitHomeThenReload() {
    if (pendingSince) return;
    pendingSince = Date.now();
    const tick = () => {
      if (!atHome()) return setTimeout(tick, 3000);
      setTimeout(() => {   // 等畫面自己的存檔先寫完
        if (frozen || kickedOn) return;
        if (!cloud) { pendingSince = 0; return; }
        if (busy) { setTimeout(tick, 1000); return; }
        const M = merge(snap(), cloud);
        frozen = true; apply(M, cloud); meta.dirty = differs(M, cloud); saveMeta(); quick();
        location.reload();
      }, 800);
    };
    tick();
  }

  /* ---------- 介面 ---------- */
  const css = `.sy-card{max-width:460px;margin:6vh auto 0;padding:28px 22px}
.sy-card h2{margin:0 0 6px}.sy-f{display:block;margin:14px 0 4px;font-weight:600}
.sy-in{width:100%;box-sizing:border-box;font-size:20px;padding:12px 14px;border:1px solid var(--line,#dde2ee);border-radius:12px}
.sy-msg{min-height:1.4em;margin:10px 0;color:var(--bad,#c0392b)}.sy-msg.ok{color:var(--good,#1f9d55)}
.sy-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:8px}.sy-row .btn{flex:1}
.sy-kids{max-width:560px;margin:14px auto;padding:16px 18px}.sy-kid{display:flex;flex-direction:column;gap:6px;padding:10px 0;border-bottom:1px solid var(--line,#dde2ee)}
.sy-kid .sy-row{margin-top:0}.sy-kid .sy-row .btn{flex:0 0 auto}
.sy-sw{max-width:520px;margin:18px auto 6px;text-align:center}.sy-sw-t{font-size:16px;color:#334;margin-bottom:8px}
.sy-sw-b{display:flex;gap:6px}.sy-sw-b .btn{flex:1;font-size:16px;padding:9px 4px;white-space:nowrap;min-width:0}.sy-sw-b #swTog{flex:1.4}.sy-sw-b #swOut{flex:.7;font-size:14px;color:#8a909c;background:transparent;border:1px solid #d5dae3;box-shadow:none;font-weight:500}
.sy-mask{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:50;overflow:auto;padding:12px}
.sy-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 12px;padding:8px 12px;border-radius:12px;background:#eef3fb;border:1.5px solid #c9d3e3;font-size:15px;color:#334}.sy-bar>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sy-bar .btn{flex:none;padding:5px 12px;font-size:14px}
.sy-card .sy-row .btn{white-space:nowrap}.sy-wl{display:flex;flex-direction:column;gap:8px;margin:14px 0}.sy-wl .sy-wr{display:flex;gap:6px}.sy-wl .sy-wr .btn{flex:1;text-align:left}.sy-card .sy-wl .sy-wr .btn.big{min-width:0;white-space:normal;overflow-wrap:anywhere}.sy-wl .sy-w2{flex-wrap:wrap;justify-content:flex-end}.sy-card .sy-wl .sy-w2 .btn.big{flex:1 0 100%}.sy-wl .sy-wr .sy-fg{flex:none;font-size:13px;color:#8a909c;background:transparent;border:1px solid #d5dae3;box-shadow:none}`;
  const css2 = `.sy-kp{display:flex;align-items:center;gap:10px;margin:14px 0 0;font-size:17px;font-weight:600;text-align:left}.sy-kp input{width:22px;height:22px;flex:none;margin:0}.sy-bar.sy-two{flex-wrap:wrap}.sy-bar.sy-two>.sy-bb{display:flex;gap:6px;margin-left:auto}.sy-bar .btn.sy-out{color:#5b6475;background:transparent;border:1px solid #c3cad8;box-shadow:none;font-weight:500}.sy-toast{position:fixed;left:12px;right:12px;bottom:24px;z-index:99998;margin:0 auto;max-width:420px;padding:12px 16px;border-radius:12px;background:#22304a;color:#fff;font-size:16px;line-height:1.5;text-align:center}`;
  const style = document.createElement('style'); style.textContent = css + css2; document.head.appendChild(style);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // 登入卡片；done(true=已登入, false=略過)
  function loginCard(host, { canSkip, skipText }, done) {
    const known1 = profs().filter(p => p && p.id && p.pw);   // LOGOUT1226
    host.innerHTML = `<div class="card sy-card">
      <h2>☁️ 雲端同步學習紀錄</h2>
      <p class="muted">在手機、平板、電腦輸入<b>同一組</b>代號和密碼，學習紀錄就會自動接起來。</p>
      <label class="sy-f" for="syId">代號</label>
      <input id="syId" class="sy-in" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="30" placeholder="英文或數字，例如 amy0912" value="${esc(acc.id || '')}">
      <p class="muted small" style="margin:4px 0 0">不要用真名。</p>
      <label class="sy-f" for="syPw">密碼</label>
      <input id="syPw" class="sy-in" type="password" autocomplete="current-password" maxlength="64" placeholder="至少 4 個字">
      <p class="muted small" style="margin:4px 0 0">別用和其他重要帳號一樣的密碼。</p>
      ${keepBox('syKeep', get(OWN) === '1')}
      <div class="sy-msg" id="syMsg"></div>
      <div class="sy-row" id="syBtns">
        <button class="btn primary big" id="syGo">${(window.SITE && window.SITE.loginLabel) || '開始同步'}</button>
        ${canSkip ? `<button class="btn" id="sySkip">${skipText || '略過，訪客登入'}</button>` : ''}
      </div>
      ${known1.length ? `<p class="muted" style="margin:18px 0 0">這台記住的帳號（點一下就登入）：</p><div class="sy-wl" style="margin-top:8px">${known1.map((p, i) => `<div class="sy-wr"><button class="btn big" data-kn="${i}">${esc(whoName(p))}</button><button class="btn sy-fg" data-kf="${i}" title="這台不再記得這個帳號（雲端的紀錄不會刪）">忘記</button></div>`).join('')}</div>` : ''}
    </div>`;
    const $ = s => host.querySelector(s);
    const msg = (t, ok) => { $('#syMsg').textContent = t; $('#syMsg').className = 'sy-msg' + (ok ? ' ok' : ''); };
    if (canSkip) $('#sySkip').onclick = () => done(false);
    $('#syPw').onkeydown = e => { if (e.key === 'Enter') $('#syGo').click(); };
    host.querySelectorAll('[data-kn]').forEach(b => { b.onclick = () => submit(known1[+b.dataset.kn].id, known1[+b.dataset.kn].pw, true); });
    host.querySelectorAll('[data-kf]').forEach(b => { b.onclick = () => {
      const p = known1[+b.dataset.kf];
      if (!confirm(forgetText(p))) return;
      drop(p.id); b.parentNode.remove();
    }; });
    $('#syGo').onclick = () => submit($('#syId').value.trim().toLowerCase(), $('#syPw').value);
    const submit = async (id, pw, old) => {   // old：點這台記住的帳號
      if (!$('#syGo') || $('#syGo').disabled) return;
      if (!id) return msg('請輸入代號');
      if (pw.length < 4) return msg('密碼至少 4 個字');
      const go = $('#syGo'); go.disabled = true; msg('連線中…', true);
      const tryLogin = async create => {
        const r = await call(create ? { act: 'login', id, pw, create } : { act: 'get', id, pw, ver: VER }, create ? 12000 : 15000);   // LD1：直接拿存檔，密碼一樣會檢查，少跑一趟
        go.disabled = false;
        if (r.status === 200) { acc = { id, pw, at: Date.now() }; saveAcc(); if (!seenRst()) setRst(-1); else if (rstPage !== null) rstPage = Math.max(0, seenRst()); if (!old) setKeep(id, !!($('#syKeep') || {}).checked); msg(r.created ? '已建立新代號！' : '登入成功！', true); return done(true, !!r.created, create ? null : r); }
        if (r.status === 404) {
          msg('');
          $('#syBtns').innerHTML = `<p style="margin:0 0 6px;width:100%">「<b>${esc(id)}</b>」還沒有人用過。<br>如果你在別台裝置已經用過代號，請檢查有沒有打錯。</p>
            <button class="btn primary" id="syNew">建立這個新代號</button><button class="btn" id="syBack">我打錯了</button>`;
          $('#syNew').onclick = () => { $('#syNew').disabled = true; tryLogin(true); };
          $('#syBack').onclick = () => loginCard(host, { canSkip, skipText }, done);
          return;
        }
        if (r.status === 401) return msg(`「${id}」這個代號已經有人用了。是你的話請檢查密碼；不是的話請換一個代號（例如 ${id}2）`);   // 代號一樣＋密碼對＝登入舊帳號；密碼不對＝不會另外建一個（2026-12-20 使用者）
        if (r.status === 400) return msg('代號或密碼格式不對');
        msg('連不上雲端，請檢查網路' + (canSkip ? '，或先按「略過」' : ''));
      };
      tryLogin(false);
    };
  }

  // 冒險版第一次登入：這台和雲端都有金幣／靈魚池 → 問要留哪一份
  function askGame(host, L, C) {
    const coins = s => { const g = s.keys['jhvocab-game:rpg']; return g ? Math.round(g.v.coins || 0).toLocaleString('en-US') : '0'; };
    const fish = s => { const t = s.keys['jhvocab-game:tank']; return t ? (t.v.fish || []).length : 0; };
    return new Promise(res => {
      host.innerHTML = `<div class="card sy-card">
        <h2>要保留哪一份遊戲紀錄？</h2>
        <p class="muted">背過的單字會自動合併，不會不見。<br>但金幣和靈魚池只能留一份：</p>
        <div class="sy-row" style="flex-direction:column">
          <button class="btn big" id="syC">☁️ 雲端的（金幣 ${coins(C)}、魚 ${fish(C)} 隻）</button>
          <button class="btn big" id="syL">📱 這台的（金幣 ${coins(L)}、魚 ${fish(L)} 隻）</button>
        </div></div>`;
      host.querySelector('#syC').onclick = () => res('cloud');
      host.querySelector('#syL').onclick = () => res('local');
    });
  }

  // 登入後第一次對齊：拿雲端 → 合併 → 寫回這台 → 存上雲端
  async function firstSync(host, back, pre) {   // back：這台收著上次沒存完的紀錄，照平常合併
    const p = await pull(12000, !back, pre);
    if (!p) { if (!back) { settle({ keys: {} }); setRst(-1); } return false; }   // SAVEGUARD20261225 沒連上：記下「這台是從空的開始」，之後只加上新賺的，不會用空的蓋掉雲端
    const L = snap();
    let pick = null;
    const gk = ['jhvocab-game:rpg', 'jhvocab-game:tank'];
    if (back) pick = null;
    else if (VER === 'jhvocab-game' && gk.some(k => L.keys[k] && p.C.keys[k] && JSON.stringify(L.keys[k].v) !== JSON.stringify(p.C.keys[k].v))) {
      const ans = await askGame(host, L, p.C); lastOk = 0;   // LD1：想的時候別台可能又存了：載入後要再看一次雲端
      pick = (k, a, b) => (ans === 'local' ? { ...a, t: Date.now() } : b);
    } else if (Object.keys(p.C.keys).length) {
      pick = (k, a, b) => b;   // 其他存檔：第一次以雲端為準
    }
    const M = merge(L, p.C, pick);
    cloud = p.C; meta.cloudT = p.t;
    apply(M, p.C);
    meta.dirty = differs(M, p.C); saveMeta();
    return true;
  }

  function settingsHtml() {
    const when = meta.last ? new Date(meta.last).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '還沒有';
    const err = meta.err === 'pw' ? '<span style="color:var(--bad)">（密碼不對，請登出後重新登入）</span>' : meta.err === 'net' ? '（上次沒連上，有網路時會自動補存）' : '';
    return on()
      ? `<div class="setting"><label>雲端同步</label><div class="row"><span>☁️ 已開啟・代號 <b>${esc(acc.id)}</b><br><span class="muted small">上次同步：${when}${err}</span></span><button class="btn" id="syNow">立即同步</button><button class="btn" id="syOut">登出</button></div></div>`
      : `<div class="setting"><label>雲端同步</label><div class="row"><span class="muted small">目前只存在這台裝置。開啟後，手機和電腦的紀錄會自動接起來。</span><button class="btn primary" id="syOn">開啟雲端同步</button></div></div>`;
  }
  function bindSettings(rerender) {
    const q = s => document.getElementById(s);
    if (q('syNow')) q('syNow').onclick = async () => {
      q('syNow').disabled = true; q('syNow').textContent = '同步中…';
      await push(false);
      if (meta.err === '') await check();
      rerender();
    };
    if (q('syOut')) q('syOut').onclick = () => logout();
    if (q('syOn')) q('syOn').onclick = () => openLogin();
  }
  // 訪客（略過）之後要登入：跳出登入卡，登入後把這台訪客的紀錄併進帳號
  function openLogin() {
    {
      const mask = document.createElement('div'), t0 = Date.now(); mask.className = 'sy-mask';
      document.body.appendChild(mask);
      loginCard(mask, { canSkip: true, skipText: '取消' }, async (ok, created, pre) => {
        if (!ok) { mask.remove(); return; }
        // 先讓畫面把目前的進度存好，再合併
        await new Promise(r => setTimeout(r, Math.max(50, 800 - (Date.now() - t0))));   // LD1：登入卡片蓋住畫面就開始算，打字的時候早就存好了
        const done = await firstSync(mask, false, pre);
        if (!done) { acc = { skip: true }; saveAcc(); mask.remove(); alert('連不上雲端，請稍後再試'); return; }
        frozen = true; quick();
        location.reload();
      });
    };
  }

  /* ---------- 開始：先同步，再載入其他程式 ---------- */
  // cnn.js 之後先載入托福、雅思大字庫（cnn.js 的 deckjs，檔名含雜湊），後面的程式才拿得到字
  async function loadScripts(list) {
    const i = list.indexOf('cnn.js');
    if (i < 0) return loadList(list);
    await loadList(list.slice(0, i + 1));
    // 單字術：大字庫（托福、雅思、多益、GRE 共 6 MB）不要擋住開網站，等打開單字庫時才載入（cnnread loadDecks）（2026-12-15 使用者：單字術比較 lag）
    if (window.SITE && window.SITE.own) return loadList(list.slice(i + 1));
    // 單字王（一般版、冒險版）：只先載這個人用得到的大字庫（現在的分頁、背過的字、練過的組），其他的等網站開好再在背景載
    // （2026-12-15：iPhone 4G 第一次開要先下載 6 MB，超過 15 秒就跳「載入比平常久」）
    const dj = (window.CNN && window.CNN.deckjs) || {};
    let need = null;
    try {
      const d = JSON.parse(ls.getItem(VER) || '{}') || {}, M = { O: 'toeic', T: 'toefl', I: 'ielts', G: 'gre' };
      need = new Set();
      if (M[(d.settings || {}).mode]) need.add(M[(d.settings || {}).mode]);
      for (const id of Object.keys(d.words || {})) { const x = +id; const k = x >= 4e6 ? 'gre' : x >= 3e6 ? 'toeic' : x >= 2e6 ? 'ielts' : x >= 1e6 ? 'toefl' : ''; if (k) need.add(k); }
      for (const g of Object.keys(d.groups || {})) { const k = M[g.split('-')[0]]; if (k) need.add(k); }
    } catch (e) { need = null; }
    if (!need) return loadList(Object.values(dj).concat(list.slice(i + 1)));
    await loadList(Object.entries(dj).filter(([k]) => need.has(k)).map(([, f]) => f).concat(list.slice(i + 1)));
    const rest = Object.entries(dj).filter(([k]) => !need.has(k)).map(([, f]) => f);
    if (rest.length) setTimeout(() => loadList(rest).then(() => window.dispatchEvent(new Event('cnn-decks'))), 300);
  }
  // 卡住保險：15 秒後還是「載入中」，就顯示原因和「重新整理」（不會一直轉）
  const bootErr = [];
  window.addEventListener('error', e => { if (bootErr.length < 3) bootErr.push((e.message || 'error') + (e.filename ? ' @' + String(e.filename).split('/').pop() + ':' + e.lineno : '')); });
  let booted = false;   // LD1：程式都載好以後，畫面上的「載入中」是字庫的進度條，不能蓋掉（蓋掉就永遠停在那裡）
  function watchdog(host) {
    setTimeout(() => {
      if (booted || !host || !/載入中|同步中/.test(host.textContent) || host.children.length > 1) return;
      const inApp = /Line\/|FBAN|FBAV|Instagram|MicroMessenger/i.test(navigator.userAgent);
      host.innerHTML = `<div class="card" style="margin-top:30px;text-align:center"><p><b>載入比平常久…</b></p>
        <p class="muted small">可能是網路比較慢。按下面的按鈕再試一次。${inApp ? '<br>如果是在 LINE 裡面打開的，請按右上角，選「用預設瀏覽器開啟」（Chrome／Safari）會比較順。' : ''}</p>
        ${bootErr.length ? `<p class="muted small" style="word-break:break-all">${bootErr.map(x => x.replace(/[<>&]/g, '')).join('<br>')}</p>` : ''}
        <button class="btn primary" onclick="location.reload()">🔄 重新整理</button></div>`;
    }, 15000);
  }
  const LV = Math.floor(Date.now() / 6e5);   // 每 10 分鐘換一次：剛更新完的時候，不會新舊檔案混在一起
  const srcOf = src => (/_[0-9a-f]{8}\.js$/.test(src) ? src : src + (src.includes('?') ? '&' : '?') + 'v=' + LV);
  function ahead1(list) {   // LD1：等雲端回答的時候，先把程式下載好（還不執行）
    try { for (const s of list) { const l = document.createElement('link'); l.rel = 'preload'; l.as = 'script'; l.href = srcOf(s); document.head.appendChild(l); } } catch (e) { /* */ }
  }
  function loadList(list) {
    return new Promise(res => {
      let n = list.length;
      if (!n) return res();
      for (const src of list) {
        const s = document.createElement('script');
        s.src = srcOf(src); s.async = false;
        s.onload = s.onerror = () => { if (--n === 0) res(); };
        document.body.appendChild(s);
      }
    });
  }
  // LOGOUT1226 登出：先把進度存上雲端，存不上去先問；確定後走 #switch 那一套（清掉這台的紀錄）
  const SAID = 'jhvocab-outed';
  let outing = false, outLost = false;
  // 登出前問一聲（FORGET1227：之後要自己打密碼，忘記的人先看一下）
  function outAsk(P, other) {
    return new Promise(res => {
      const m = document.createElement('div'); m.className = 'sy-mask'; m.id = 'syAsk'; m.style.zIndex = 99997;
      m.innerHTML = `<div class="card sy-card center"><h2>${other ? '先登出' : '要登出'}「${esc(whoName(P))}」${other ? '，再換別人登入' : '嗎？'}</h2>
        <p>會先把進度存上雲端，再把這台的紀錄、代號和密碼都清掉。</p>
        <p><b>下次要自己輸入代號和密碼。${P.kid ? '這個帳號的密碼是網站自動產生的，請先看一下、抄下來。' : ''}</b></p>
        <div class="sy-row"><button class="btn primary big" id="syYes">登出</button><button class="btn big" id="syNo">取消</button></div>
        <p style="margin:14px 0 0"><button class="btn small" id="sySee">${P.kid ? '看代號和密碼' : '忘了密碼？先看一下'}</button></p></div>`;
      document.body.appendChild(m);
      const q = s => m.querySelector(s), end = v => { m.remove(); res(v); };
      q('#syYes').onclick = () => end(true); q('#syNo').onclick = () => end(false); m.onclick = e => { if (e.target === m) end(false); };
      if (q('#sySee')) q('#sySee').onclick = () => { const b = document.createElement('div'); b.style.cssText = 'font-size:18px;line-height:1.8;word-break:break-all'; b.textContent = `代號：${acc.id}　密碼：${acc.pw}`; q('#sySee').replaceWith(b); };
    });
  }
  async function logout(other) {
    if (!on() || outing || kickedOn || frozen) return;
    const P = profs().find(x => x.id === acc.id) || { id: acc.id };
    outing = true;
    if (!(await outAsk(P, other))) { outing = false; return; }
    if (!on() || kickedOn || frozen) { outing = false; return; }
    const mask = document.createElement('div'); mask.className = 'sy-mask'; mask.style.zIndex = 99997;
    mask.innerHTML = '<div class="card sy-card center"><h2>正在存進度…</h2><p class="muted">存好就登出，請稍等。</p></div>';
    document.body.appendChild(mask);
    try {
      await new Promise(r => setTimeout(r, 900));   // 等畫面自己的存檔先寫完
      for (let i = 0; i < 2; i++) {
        for (let n = 0; busy && n < 160; n++) await new Promise(r => setTimeout(r, 100));
        fold(); if (ahead()) meta.dirty = true;
        if (!meta.dirty || busy) break;
        await push(false);
        if (meta.dirty) break;
      }
    } catch (e) { console.warn('logout', e); meta.dirty = true; }
    if (!mineNow() || kickedOn || frozen) { mask.remove(); outing = false; return; }   // 等的時候別台開始用、或別的分頁換了人：那邊會處理
    if ((meta.dirty || busy) && !confirm((meta.err === 'pw' ? '這台記的密碼不對，存不上雲端' : '現在存不上雲端（可能沒網路）') + '，有進度還沒存。\n\n還是要登出的話，這些進度會先留在這台，等這個帳號下次在這台登入時補上去；在別台看不到。\n\n要現在登出嗎？')) { mask.remove(); outing = false; if (meta.dirty) schedule(); return; }
    try { sessionStorage.setItem(WHO, '1'); sessionStorage.setItem(SAID, '1'); if (other) sessionStorage.setItem('jhvocab-login', '1'); } catch (e) { /* */ }
    location.hash = 'switch'; location.reload();
  }
  function outToast(left) {   // 登出後告訴他結果
    const d = document.createElement('div'); d.className = 'sy-toast'; d.setAttribute('role', 'status');
    d.textContent = outLost ? '已登出。這台放不下，有些進度沒有存到。' : left ? '已登出。還沒存上雲端的進度先留在這台，下次在這台登入會補上去。' : '✓ 已登出，進度都存在雲端了。代號和密碼沒有留在這台。';
    d.onclick = () => d.remove(); document.body.appendChild(d); setTimeout(() => d.remove(), left ? 12000 : 6000);
  }
  // 網址後面是 #switch（「登出／換人」）：先把這台還沒存的存上雲端，再把這台的紀錄清掉，重新登入；取消回傳 false
  // 小孩的密碼只有大人的雲端存檔有：還沒確定存上雲端的小孩（含只剩備份裡有的），一律算「還沒存」，不能清掉
  function kidsDirty() { if (on() && mineNow() && !isKid() && kidList().some(k => k && !(meta.kd || []).includes(k.id))) { meta.t[KIDS] = Date.now(); meta.dirty = true; } }
  async function flush() {
    kidsDirty();
    fold(); if (on() && ahead()) meta.dirty = true;   // 別的分頁剛存的也算（SAVEGUARD20261225）
    for (let i = 0; i < 3 && on() && meta.dirty; i++) {
      const raw = KEYS.map(get); await push(false);
      if (!mineNow()) { stopOther(); return new Promise(() => {}); }   // 等的時候別的分頁已經換成另一個人：這一頁不能再清
      if (meta.dirty) break;
      if (KEYS.some((k, n) => get(k) !== raw[n])) meta.dirty = true;   // 等的時候別的分頁又存了
    }
  }
  // to：換成誰（登出、別人登入＝''）；gone：登出，這台不再記得他
  async function switchUser(to, gone) {
    await flush();
    if (on() && meta.dirty && !stash()) {
      if (!confirm('這台還有紀錄沒存上雲端（可能沒網路），這台也放不下了。現在登出或換人，這些紀錄會不見。還是要繼續嗎？')) return false;
      outLost = true;
    }
    wipe(to, gone);
    return true;
  }
  function wipe(to, gone) {
    const id0 = acc.id;
    keepMine(); setRst(0);
    // 先換掉「這台是誰」，再清紀錄：別的分頁一看到換人就停，不會把前一個人的寫進來
    acc = {}; cloud = null; known = undefined;
    try { ls.removeItem(ACC); } catch (e) { /* */ }
    for (const k of [...KEYS, META, BASE, OUT, WHOSE, 'coinx-day', ...MINE]) { try { ls.removeItem(k); } catch (e) { /* */ } }
    for (const k of SAFE) delete seen[k];
    delete mem[BASE]; newAk = mkAk();
    Object.assign(meta, { t: {}, cloudT: 0, dirty: false, last: 0, err: '', sd: 0, kd: [] });
    if (id0) forget(id0, to, gone);
  }

  /* ---------- 以前家長帳號底下的小孩（NOKID1227：不再新建；舊的照用，當成一般帳號） ---------- */
  // 小孩＝一個完整的代號（自己的進度、金幣、靈魚池、英雄榜），密碼由網站隨機產生，存在家長的雲端存檔（<ver>:kids），小孩不用記。
  // 這台記得的人（PROF，不上傳）：家長按「切換成小孩」才會記；記了兩個人以上，每次打開先問「誰要學？」
  const KIDS = VER + ':kids', PROF = 'jhvocab-profiles', BAK = 'jhvocab-kids-bak', WHO = 'jhvocab-who';
  const profs = () => parse(get(PROF)) || [];
  const saveProfs = a => put(PROF, JSON.stringify(a));
  const isKid = () => on() && profs().some(p => p.kid && p.id === acc.id);
  /* FORGET1227 這台記得誰 */
  const OWN = 'jhvocab-own';   // '1'：上次有勾「這台是我自己的」，下次登入先幫他勾好
  const kept = id => profs().some(p => p.id === id && p.keep);
  const keepBox = (id, on1) => `<label class="sy-kp"><input type="checkbox" id="${id}"${on1 ? ' checked' : ''}><span>這台是我自己的，記住我</span></label><p class="muted small" style="margin:4px 0 0;text-align:left">勾了，換成別人後點一下就能換回來。學校或共用的電腦請不要勾。</p>`;
  const own1 = v => { if (v) put(OWN, '1'); else try { ls.removeItem(OWN); } catch (e) { /* */ } };
  function setList(a) {   // 名單和小孩名單的備份一起整理：不在名單上、也不是正在用的，備份也清掉
    if (a.length) saveProfs(a); else try { ls.removeItem(PROF); } catch (e) { /* */ }
    const b = parse(get(BAK)); if (!b) return;
    for (const id of Object.keys(b)) if (id !== acc.id && !a.some(p => p.id === id)) delete b[id];
    if (Object.keys(b).length) put(BAK, JSON.stringify(b)); else try { ls.removeItem(BAK); } catch (e) { /* */ }
  }
  const drop = id => setList(profs().filter(p => p.id !== id));
  function setKeep(id, v) {   // 正在用的這個人，要不要記在這台
    const a = profs(), p = a.find(x => x.id === id); own1(v);
    if (p && p.kid) { p.keep = v ? 1 : 0; return saveProfs(a); }
    if (!v) return setList(a.filter(x => x.id !== id && !(x.kid && x.by === id)));
    if (p) { p.keep = 1; p.pw = acc.pw; } else a.push({ id, pw: acc.pw, name: id, keep: 1 });
    a.forEach(x => { if (x.kid && x.by === id) x.keep = 1; }); saveProfs(a);
  }
  const forgetText = p => (p.kid ? `這台不再記得「${p.name || p.id}」嗎？\n\n${p.own ? `它還是會列在「${acc.id}」的「切換帳號」裡。` : '它的密碼是網站自動產生的。不知道密碼的話請先按取消，換成它以後按「登出」，就能看到密碼。'}（雲端的紀錄不會刪）` : '這台不再記得這個帳號嗎？（雲端的紀錄不會刪，之後用代號密碼登入就回來）');
  // 離開一個帳號：名單只留下勾過的人和接著要用的人；登出（gone）的那個一定拿掉
  function forget(id, to, gone) {
    const was = kept(id); setList(profs().filter(p => p.id === to || (p.keep && !(gone && p.id === id))));
    if (was && !gone) return;
    const u = UID(id);
    try {   // 冒險版和一般版共用登入：另一個版本那邊的密碼也清掉
      const o = VER === 'jhvocab-game' ? 'jhvocab' : 'jhvocab-game', v = parse(get(o + ':pron')), m = parse(get('jhvocab-sync:' + o));
      if (v && v.pw) { delete v.pw; put(o + ':pron', JSON.stringify(v)); }
      const kl = (parse(get(o + ':kids')) || {}).list || []; if (m && kl.every(k => k && (m.kd || []).includes(k.id))) ls.removeItem(o + ':kids');
      ls.removeItem('jhvocab-sync:out:' + o);
    } catch (e) { /* */ }
    try {   // 以前收著的備份裡也不要有密碼
      const ks = []; for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && (k.startsWith('jhvocab-sync:old:' + VER + ':' + u) || k.startsWith(LEFT(u)))) ks.push(k); }
      for (const k of ks) { const x = parse(get(k)); if (!x) continue; const s0 = JSON.stringify(x); if (x.raw) { x.raw = noPw(x.raw, null); if (k.includes(':old:')) delete x.raw[VER + ':kids']; } if (x.C) delete x.C[VER + ':kids']; if (JSON.stringify(x) !== s0) put(k, JSON.stringify(x)); }
    } catch (e) { /* */ }
  }
  // 換人前：沒勾「記住我」的，先說一聲
  const okLeave = () => kept(acc.id) || confirm(`這台沒有勾「記住我」，換過去以後，「${isKid() ? (profs().find(p => p.id === acc.id) || {}).name || acc.id : acc.id}」的代號和密碼不會留在這台，下次要自己輸入。${isKid() ? '\n它的密碼是網站自動產生的，不知道的話請先取消，按「登出」看一下、抄下來。' : ''}\n\n要換嗎？`);
  // 以前登入過就自動記住的舊名單：問一次這台是不是自己的
  async function oldList(host) {
    const a = profs(), U = a.filter(p => p.keep === undefined); if (!U.length) return;
    const ad = a.filter(p => !p.kid), me = p => on() && p.id === acc.id;
    let yes;
    if (U.some(p => !p.kid && !me(p)) && (!on() || ad.length > 1)) {
      yes = await new Promise(res => {
        host.innerHTML = `<div class="card sy-card center" id="syOld"><h2>這台是你自己的嗎？</h2>
          <p>這台以前記住了這些帳號，點一下就能登入：</p><p><b>${a.map(p => esc(whoName(p))).join('、')}</b></p>
          <div class="sy-row" style="flex-direction:column"><button class="btn primary big" id="oyY">是我自己（家裡）的，繼續記住</button><button class="btn big" id="oyN">不是，把${on() ? '其他' : ''}帳號清掉</button></div>
          <p class="muted small">清掉以後要用代號和密碼才能再登入。雲端的進度都不會刪。</p></div>`;
        host.querySelector('#oyY').onclick = () => res(true);
        host.querySelector('#oyN').onclick = () => { if (confirm('清掉以後，這些帳號要輸入代號和密碼才能再登入。\n忘了密碼的話，請先不要清。' + (a.some(p => p.kid && !me(p)) ? `\n\n「${a.filter(p => p.kid && !me(p)).map(nameOf).join('、')}」的密碼是網站自動產生的，清掉可能就進不去了。` : '') + '\n\n確定清掉嗎？')) res(false); };
      });
      host.innerHTML = '';
      own1(yes); if (!yes) return setList(a.filter(p => me(p) && p.kid).map(p => ({ ...p, keep: 1 })));
    } else yes = a.some(p => p.kid);   // 只有自己：不記在名單（還是登入著）；有小孩的＝家裡的裝置，照舊記著
    if (yes) own1(true);
    const b = profs(); b.forEach(p => { if (p.keep === undefined) p.keep = yes ? 1 : 0; });
    const c = b.filter(p => p.keep || (me(p) && p.kid)); if (c.length) saveProfs(c); else try { ls.removeItem(PROF); } catch (e) { /* */ }
  }
  function kidList() {   // 家長存檔裡的小孩；雲端那份被舊版程式弄丟時，用這台的備份補回去
    const L = ((parse(get(KIDS)) || {}).list || []).slice();
    const bak = (parse(get(BAK)) || {})[acc.id] || [];
    let fix = false;
    const cl = on() && cloud && ((cloud.keys || {})[KIDS] || {}).v;   // FORGET1227 雲端那份已經拿到、還沒併進這台的也算
    for (const k of [...bak, ...((cl && cl.list) || [])]) if (k && !L.some(x => x.id === k.id)) { L.push(k); fix = true; }
    if (fix) { L.sort((p, q) => (p.at || 0) - (q.at || 0)); put(KIDS, JSON.stringify({ list: L })); }
    return L;
  }
  function whoCard(host, list) {   // 「誰要學？」；回傳選到的人，或 'other'（其他人登入）
    return new Promise(res => {
      host.innerHTML = `<div class="card sy-card center">
        <h2>誰要學？</h2>
        <div class="sy-row" style="flex-direction:column">
          ${list.map((p, i) => `<button class="btn big${p.id === acc.id ? ' primary' : ''}" data-i="${i}">🧑 ${esc(p.name || p.id)}</button>`).join('')}
        </div>
        <p style="margin-top:14px"><button class="btn small" id="syOther">其他人登入</button></p></div>`;
      host.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => res(list[+b.dataset.i]); });
      host.querySelector('#syOther').onclick = () => res('other');
    });
  }
  // 首頁最下面：現在是誰、切換帳號、登出
  async function mountKids(el) {
    { const a = document.getElementById('cnrSchool'); if (a && on()) a.href = a.href.split('#')[0] + '#go-u' + UID(); }   // NOKID1227 到單字術：說明是哪個帳號（只帶算出來的號碼）
    if (!el || VER !== 'jhvocab-game') { if (el) el.innerHTML = ''; return; }
    if (!on()) {   // 訪客：給一顆登入鈕，不然按過「略過，訪客登入」就回不去了
      el.innerHTML = window.SITE && SITE.own
        ? `<div class="sy-sw"><div class="sy-sw-t">👤 現在是<b>訪客</b></div><div class="sy-sw-b"><button class="btn big primary" id="swLogin">☁️ 建立帳號/登入帳號</button></div><div class="muted small" style="margin-top:6px">訪客的紀錄只存在這台，登入後會一起存上雲端。</div></div>`
        : `<div class="sy-sw"><div class="sy-sw-b"><button class="btn big primary" id="swLogin">☁️ 建立帳號/登入帳號</button></div><div class="muted small" style="margin-top:6px">目前是訪客，紀錄只存在這台；登入後會一起存上雲端。</div></div>`;
      el.querySelector('#swLogin').onclick = () => openLogin();
      return;
    }
    // 2026-12-20 使用者：一行就好，左邊是誰、右邊「切換帳號」；大人／小孩／登出都在切換畫面裡
    const me = profs().find(x => x.id === acc.id) || { id: acc.id };
    el.innerHTML = window.SITE && SITE.own   // 單字術：一行（左邊是誰、右邊切換帳號）；冒險版：按鈕照舊，是誰顯示在首頁最上面那一條（whoBar）
      ? `<div class="sy-sw">
      <div class="sy-bar sy-two"><span>👤 現在登入：<b>${esc(whoName(me))}</b></span><div class="sy-bb"><button class="btn primary" id="swTog" type="button">🔄 切換帳號</button><button class="btn sy-out" id="swOut" type="button">登出</button></div></div>
      <div class="sy-msg" id="kdMsg"></div></div>`
      : `<div class="sy-sw">
      <div class="sy-sw-b"><button class="btn big" id="swTog">🔄 切換帳號</button><button class="btn big" id="swOut">登出</button></div>
      <div class="sy-msg" id="kdMsg"></div></div>`;
    const $ = s => el.querySelector(s);
    $('#swTog').onclick = () => whoSheet();   // 列出這台記得的帳號
    if ($('#swOut')) $('#swOut').onclick = () => logout();
  }

  /* ---------- 上方列：現在是誰的帳號＋換人（2026-12-20 使用者：同一台有兩個大人帳號，分不出現在用哪個） ---------- */
  // 勾了「記住我」的帳號記在 PROF（只在這台，不上傳），上方列點一下就能直接換，不用再打密碼
  function remember() {
    if (!on()) return;
    const a = profs(), p = a.find(x => x.id === acc.id);
    if (p && p.pw !== acc.pw) { p.pw = acc.pw; saveProfs(a); }
  }
  // NOKID1227 以前的小孩帳號照舊顯示名字；和別的帳號同名就加上代號
  const nameOf = p => (p.kid && p.name) || p.id;
  const whoName = p => { const n = nameOf(p).toLowerCase(); return '🧑 ' + nameOf(p) + (nameOf(p) !== p.id && (n === String(p.by || '').toLowerCase() || profs().some(q => q.id !== p.id && nameOf(q).toLowerCase() === n)) ? `（代號 ${p.id}）` : ''); };
  // 首頁（三個版本的開始畫面都有 #goTest）最上面放一條「👤 現在登入：… 🔄 換人」；畫面重畫時自動補回去
  function whoBar() {
    const app = document.getElementById('app'), t = app && app.querySelector('#goTest');
    if (!t || app.querySelector('#syBar') || (window.SITE && SITE.own)) return;   // 單字術：顯示在首頁下面那一行（mountKids）
    const P = profs().find(x => x.id === acc.id), d = document.createElement('div');
    d.id = 'syBar'; d.className = 'sy-bar sy-two';
    d.innerHTML = on() ? `<span>👤 現在登入：<b>${esc(whoName(P || { id: acc.id }))}</b></span><div class="sy-bb"><button class="btn" type="button">🔄 換人</button>${VER === 'jhvocab-game' ? '' : '<button class="btn sy-out" type="button">登出</button>'}</div>`   // 冒險版：下面那排已經有登出
      : `<span>👤 現在是<b>訪客</b></span>${VER === 'jhvocab-game' ? '' : '<button class="btn" type="button">☁️ 登入</button>'}`;   // 冒險版訪客：下面已經有登入鈕，不重複
    const bt = d.querySelector('button');
    if (bt) bt.onclick = () => (on() ? (VER === 'jhvocab-game' && document.getElementById('swTog') ? document.getElementById('swTog').click() : whoSheet()) : openLogin());
    { const o = d.querySelector('.sy-out'); if (o) o.onclick = () => logout(); }
    t.parentNode.insertBefore(d, t);
  }
  function mountWho() {
    const app = document.getElementById('app');
    if (!app) return;
    new MutationObserver(whoBar).observe(app, { childList: true, subtree: true });
    whoBar();
  }
  function whoSheet() {
    const mask = document.createElement('div'); mask.className = 'sy-mask';
    // 2026-12-20 使用者：清單裡三個同名 jason 分不出來 → 同名的加上代號
    if (on() && !isKid()) { const ids = kidList().map(k => k.id), a = profs(); let ch = false; a.forEach(p => { if (p.kid && ids.includes(p.id) && p.by !== acc.id) { p.by = acc.id; ch = true; } }); if (ch) saveProfs(a); }
    const P = profs(), cur = P.find(x => x.id === acc.id);
    const others = P.filter(p => p.id !== acc.id);
    // NOKID1227 以前在這個帳號底下建的（這台還沒列出來的也算）：一樣點一下就換，也可以看代號密碼
    const made = on() && !isKid() ? kidList().filter(k => k && k.id && k.pw) : [];
    for (const k of made) if (k.id !== acc.id && !others.some(p => p.id === k.id)) others.push({ id: k.id, pw: k.pw, name: k.name, kid: true, by: acc.id, extra: 1, own: 1 }); else others.filter(p => p.id === k.id).forEach(p => { p.kid = true; p.own = 1; p.by = acc.id; p.name = k.name; p.pw = p.pw || k.pw; });
    const label = p => whoName(p);
    mask.innerHTML = `<div class="card sy-card">
      <h2>👤 現在是：${on() ? esc(cur ? label(cur) : whoName({ id: acc.id })) : '訪客'}</h2>
      ${others.length ? '<p class="muted">點一下就換（不用再打密碼）：</p>' : '<p class="muted">這台沒有記住別的帳號。</p>'}
      <div class="sy-wl">${others.map(p => `<div class="sy-wr${p.own ? " sy-w2" : ""}"><button class="btn big" data-as="${esc(p.id)}">${esc(label(p))}</button>${p.own ? `<button class="btn sy-fg" data-pw="${esc(p.id)}">看密碼</button>` : ''}${p.extra ? '' : `<button class="btn sy-fg" data-fg="${esc(p.id)}" title="這台不再記得這個帳號（雲端的紀錄不會刪）">忘記</button>`}</div>`).join('')}</div>
      ${on() ? `<div style="margin:0 0 14px">${keepBox('wKeep', kept(acc.id))}</div>` : ''}
      <div class="sy-row" style="flex-wrap:wrap"><button class="btn primary" id="wOther">＋ 別人登入</button>${on() ? '<button class="btn" id="wOut">登出</button>' : ''}<button class="btn" id="wClose">關閉</button></div></div>`;
    document.body.appendChild(mask);
    const close = () => mask.remove();
    mask.onclick = e => { if (e.target === mask) close(); };
    mask.querySelector('#wClose').onclick = close;
    const reload = h => { if (h) location.hash = h; location.reload(); };
    mask.querySelectorAll('[data-as]').forEach(x => { x.onclick = () => { if (on() && !okLeave()) return; const ex = others.find(p => p.id === x.dataset.as && p.extra); if (ex) saveProfs(profs().concat({ id: ex.id, pw: ex.pw, name: ex.name, kid: true, by: acc.id, keep: kept(acc.id) ? 1 : 0 })); try { sessionStorage.setItem('jhvocab-as', x.dataset.as); sessionStorage.setItem(WHO, '1'); } catch (e) { /* */ } x.textContent = '切換中…'; reload(); }; });
    mask.querySelectorAll('[data-fg]').forEach(x => { x.onclick = () => { if (!confirm(forgetText(others.find(p => p.id === x.dataset.fg) || {}))) return; drop(x.dataset.fg); close(); whoSheet(); }; });
    mask.querySelectorAll('[data-pw]').forEach(x => { x.onclick = () => { const p = others.find(q => q.id === x.dataset.pw), b = document.createElement('div'); b.className = 'sy-pw'; b.style.cssText = 'font-size:17px;line-height:1.7;word-break:break-all;padding:2px 4px 8px'; b.textContent = `代號：${p.id}　密碼：${p.pw}　（抄下來，之後在別台就用這組登入）`; x.closest('.sy-wr').after(b); x.remove(); }; });
    if (mask.querySelector('#wKeep')) mask.querySelector('#wKeep').onchange = e => setKeep(acc.id, e.target.checked);
    mask.querySelector('#wOther').onclick = () => {
      if (!on()) { close(); return openLogin(); }
      if (!kept(acc.id)) { close(); return logout(true); }
      try { sessionStorage.setItem('jhvocab-login', '1'); } catch (e) { /* */ }
      reload('switch');   // 先存好、清掉這台現在的帳號，再出現登入畫面（不會把兩個人的紀錄混在一起）
    };
    if (on() && !cloud) { const t = setInterval(() => { if (!mask.isConnected) return clearInterval(t); if (!cloud) return; clearInterval(t); if (!mask.querySelector('.sy-pw') && kidList().some(k => k && k.pw && k.id !== acc.id && !others.some(p => p.id === k.id))) { close(); whoSheet(); } }, 700); }
    const out = mask.querySelector('#wOut');
    if (out) out.onclick = () => { close(); logout(); };
  }

  async function start(list) {
    const host = document.getElementById('app');
    watchdog(host); const qk = quickOk(); let old = false; if (on()) ahead1(list);
    const hash = location.hash;
    try { strand(); } catch (e) { console.warn('strand', e); }   // RESET1226
    let skipped = false, back = false, fresh = false;   // 換成這台記得的另一個人 → 要先跟雲端對齊
    const become = async p => { if (p.id === acc.id && on()) return; if (await switchUser(p.id)) { acc = { id: p.id, pw: p.pw, at: Date.now() }; saveAcc(); back = unstash(); fresh = true; } };
    try {
      if (hash === '#switch' || hash === '#kid' || hash === '#who' || hash === '#adult' || /^#go-/.test(hash)) history.replaceState(null, '', location.pathname + location.search);
      await oldList(host);
      // 更新前就停在舊的「已經登出」（那時還沒說會清密碼）：照舊的畫面再給一次，不直接清
      { const o = parse(get(OUT)); if (on() && o && o.id === acc.id && !stays() && (o.f || acc.at)) { host.innerHTML = '<p class="muted center" style="margin-top:40px">正在登出…</p>'; await flush(); autoOut(); } }   // FORGET1227 上次被自動登出，還沒清完就關掉了
      // 不再每次問「誰要學？」：打開就是這台上次用的帳號；換人用首頁下面的「大人｜小孩」（2026-12-14）
      const P = profs();
      let asId = ''; try { asId = sessionStorage.getItem('jhvocab-as') || ''; sessionStorage.removeItem('jhvocab-as'); } catch (e) { /* */ }
      const asP = asId && P.find(p => p.id === asId);
      if (asP) await become(asP);   // 上方列「換人」選了這台記得的另一個帳號
      else if (hash === '#switch') {
        const u = on() ? UID() : ''; let said = null; try { said = sessionStorage.getItem(SAID); sessionStorage.removeItem(SAID); } catch (e) { /* */ }
        if (await switchUser('', !!said) && said && u) outToast(lefts(u).length);
      }
      else if (/^#go-/.test(hash)) {   // 從遊戲那邊按「看影片學單字」過來：直接進練習頁；這邊的帳號要和那邊一樣（NOKID1227，#go-u＋代號算出來的號碼，不帶代號密碼）
        try { sessionStorage.setItem('jhvocab-go', '1'); } catch (e) { /* */ }
        const u = (hash.match(/^#go-u(.+)$/) || [])[1], ask = () => { try { sessionStorage.setItem('jhvocab-login', '1'); } catch (e) { /* */ } };
        if (!(u && on() && UID() === u)) {
          const k = u && on() && (P.find(x => x.pw && UID(x.id) === u) || kidList().find(x => x && x.pw && UID(x.id) === u));
          if (k) { if (okLeave()) { if (!P.some(x => x.id === k.id)) saveProfs(profs().concat({ id: k.id, pw: k.pw, name: k.name, kid: true, by: acc.id, keep: kept(acc.id) ? 1 : 0 })); await become(k); } }
          else if (!on()) { if ((P.length || u) && get(BYE) === null) ask(); }   // 這台沒人登入：請他登入（不自己登入：訪客的紀錄要先問他留哪一份）
          else if (u && confirm(`剛才那邊用的帳號，和這裡登入的「${nameOf(P.find(x => x.id === acc.id) || acc)}」不一樣。\n\n要換帳號登入嗎？（按取消就繼續用這個）`) && okLeave() && await switchUser()) ask();
        }
      } else if (P.length >= 2 && hash === '#who') {
        const p = await whoCard(host, P);
        if (p === 'other') await switchUser(); else await become(p);
      }
      try { sessionStorage.setItem(WHO, '1'); } catch (e) { /* */ }
      if (fresh) { host.innerHTML = '<p class="muted center" style="margin-top:40px">同步中…</p>'; await firstSync(host, back); }
    } catch (e) { console.warn('switch', e); }
    try { if (on() && !fresh) { await outCard(host, hash); old = lefts(UID()).length > 0; await adopt(); } await byeCard(host); boot = on() && !fresh; stamp(); } catch (e) { console.warn('out', e); }
    try {
      if (!acc.id && !acc.skip && window.SITE && SITE.own) { acc = { skip: true }; saveAcc(); }   // 單字術：沒帳號的直接當訪客進來，不先跳雲端帳號畫面；要登入按首頁或上面的「登入／建立帳號」（2026-12-18 使用者）
      else if (!acc.id && !acc.skip) {
        await new Promise(res => loginCard(host, { canSkip: true }, async (ok, created, pre) => {
          if (!ok) { acc = { skip: true }; saveAcc(); return res(); }
          host.innerHTML = '<p class="muted center" style="margin-top:40px">同步中…</p>';
          const bk = unstash(); await firstSync(host, bk, pre);
          res();
        }));
        host.innerHTML = '<p class="muted center" style="margin-top:40px">載入中…</p>';
      } else if (on() && !fresh && !old && qk[0] === acc.id + '|' + (meta.cloudT || 0) && Math.abs(Date.now() - qk[1]) < 20000 && !kickedOn) {   // LD1：幾秒前才對齊過、自己重新載入的：先開，等一下在背景再看一次
        setTimeout(() => { if (on() && !frozen) check(); }, 4000); skipped = lag = true;
      } else if (on() && !fresh && navigator.onLine !== false) {
        // 從另一個網站（單字術 ↔ 冒險版）按按鈕過來：多等一下雲端，進來就是同一份身家（2026-12-19 使用者）
        let cross = /^#go-(kid|adult)$/.test(location.hash);
        try { if (document.referrer && new URL(document.referrer).origin !== location.origin) cross = true; } catch (e) { /* */ }
        const p = await pull(cross ? 10000 : 3500);
        if (kickedOn) { host.innerHTML = ''; return; }   // FORGET1227 別台用過了：停在「已經登出」，不載入後面的程式
        if (p) {
          cloud = p.C;
          const L = snap(), M = merge(L, p.C);
          meta.cloudT = p.t;
          apply(M, p.C);   // 一樣也要做：帳要跟著換成以雲端這份為準（SAVEGUARD20261225）
          if (differs(M, p.C)) meta.dirty = true;
          saveMeta();
        }
      }
    } catch (e) { console.warn('sync', e); }
    watchUse(); if (ahead()) meta.dirty = true;
    try { remember(); mountWho(); } catch (e) { console.warn('who', e); }
    if (on() && !cloud && !skipped && !KEYS.some(k => get(k) !== null)) { settle({ keys: {} }); setRst(-1); }   // RESET1226 沒連上、這台又是空的：記下是從空的開始，之後只加上新賺的
    rstPage = on() ? Math.max(0, seenRst()) : 0; if (mineNow()) put(WHOSE, UID());
    await loadScripts(list); booted = !!window.CnnRead;
    try { if (sessionStorage.getItem('jhvocab-login')) { sessionStorage.removeItem('jhvocab-login'); if (!on()) openLogin(); } } catch (e) { /* */ }
    if (claimed && on()) { clearTimeout(timer); timer = setTimeout(() => push(false), 300); } else if (meta.dirty) schedule();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { hiddenAt = Date.now(); if (meta.dirty) push(true); }   // 離開／切到別的 app：馬上存上雲端（手機切走後計時器會停，2026-12-19 使用者）
      else if (Date.now() - hiddenAt > 30000) { check(); setTimeout(check, 8000); }   // 從別的網站（單字術）回來：那邊可能還在上傳，晚一點再看一次（2026-12-15）
    });
    window.addEventListener('pagehide', () => { if (meta.dirty) push(true); });
    window.addEventListener('pageshow', e => { if (e.persisted && on() && !frozen) check(); });   // 按「上一頁」回來（瀏覽器留著的舊頁面）：看雲端有沒有更新
    setInterval(() => { if (!document.hidden && on() && !frozen) check(); }, 60000);   // 開著的時候每分鐘看一次：別的地方打開了就停
    window.addEventListener('online', () => { if (meta.dirty) schedule(); });
  }

  // 只把雲端上某一個存檔（例如 CNN 跟讀複習）合併進這台，不重新整理畫面；有變動回傳 true
  async function pullKey(k) {
    if (!on() || busy || frozen || kickedOn || !KEYS.includes(k)) return false;
    const p = await pull(5000);
    if (!p || kickedOn || busy || frozen || !mineNow()) return false;
    cloud = p.C; meta.cloudT = p.t;
    const L = snap(), M = merge(L, p.C), e = M.keys[k];
    const changed = !!e && JSON.stringify(e.v) !== JSON.stringify((L.keys[k] || {}).v || null);
    if (changed) { put(k, JSON.stringify(e.v)); meta.t[k] = e.t || 0; }
    saveMeta();
    if (differs(M, p.C)) { meta.dirty = true; saveMeta(); schedule(); }
    return changed;
  }
  // 按連結去另一個網站（單字術 ↔ 冒險版）：先把這邊的進度存上雲端再走（最多等 6 秒，沒網路就直接走）（2026-12-19 使用者）
  const OTHER = ['https://yaping-h.github.io/jhvocab-game', 'https://wordshu.pages.dev'];
  let leaving = false;
  document.addEventListener('click', e => {
    const a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || leaving || !on() || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    let u; try { u = new URL(a.href, location.href); } catch (err) { return; }
    if (u.origin === location.origin || !OTHER.some(o => u.href.startsWith(o))) return;
    e.preventDefault(); leaving = true;
    if (!u.searchParams.has('pd')) u.searchParams.set('pd', DEV);   // SAVEGUARD20261225 告訴另一個網站：是同一台
    const go = () => { location.href = u.href; };
    const tip = document.createElement('div');
    tip.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.75);font-size:18px';
    tip.textContent = '☁️ 存上雲端中…'; document.body.appendChild(tip);
    (async () => {
      const t0 = Date.now();
      while (busy && Date.now() - t0 < 6000) await new Promise(r => setTimeout(r, 150));
      try { await Promise.race([push(false), new Promise(r => setTimeout(r, Math.max(500, 6000 - (Date.now() - t0))))]); } catch (err) { /* */ }
      go();
    })();
  }, true);
  window.Sync = { start, mark, fresh, quick, settingsHtml, bindSettings, push, pullKey, mountKids, openLogin, get on() { return on(); }, get id() { return acc.id || ''; }, get kid() { return profs().some(p => p.id === acc.id && p.kid); },
    get name() { const p = profs().find(x => x.id === acc.id); return p && p.kid ? p.name : (acc.id || ''); }, get profiles() { return profs().length; }, get isKid() { return isKid(); } };
})();
