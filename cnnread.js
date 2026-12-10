'use strict';
/* CNN 跟讀複習：照「加字日期」分批，第 1、2、4、7、15 個學習日各讀一次；每 10 個字一組。
   每個字：念 2 次 → 播影片原句（YouTube 嵌入，只播那一句）→ 停 0.5 秒 → 下一個字；一組讀完自動接下一組。
   進度存在瀏覽器（localStorage「<版本>:cnnread」），有登入代號時會跟著雲端存檔同步到其他裝置。
   只用到 CNN 的字，不影響會考／康軒／翰林。需要 app.js 的 screen、Speech、CNN_WORDS 等。 */
(function () {
  const VER = location.pathname.includes('jhvocab-game') ? 'jhvocab-game' : 'jhvocab';
  const KEY = VER + ':cnnread';
  const OFFSETS = [0, 1, 3, 6, 14];   // 第 1、2、4、7、15 個學習日
  const SIZE = 10;
  const pad = n => String(n).padStart(2, '0');
  const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- 進度 ---------- */
  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    return Object.assign({ days: [], done: {} }, s || {});
  }
  function save(s) {
    // 只留 60 天內的完成紀錄
    const cut = ymd(new Date(Date.now() - 60 * 86400000));
    for (const k of Object.keys(s.done)) if (k.slice(0, 10) < cut) delete s.done[k];
    localStorage.setItem(KEY, JSON.stringify(s));
  }
  const words = () => (window.CNN && window.CNN.words || []).filter(w => w.added);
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
  // 今天要讀的批次：[{ date, dayN, stage, ids }]
  function plan() {
    const s0 = load();
    if (!s0.studio) return planNew(s0, ymd());
    const s = s0, t = ymd();
    const days = studyDays(s), nToday = days.length;
    const { out: batches, seen } = studioBatches(s);
    const due = [];
    OFFSETS.forEach((off, i) => {
      const n = nToday - off;
      if (n < 1) return;
      const d = days[n - 1];
      if (batches[d]) due.push({ date: d, dayN: n, stage: i + 1, ids: batches[d] });
    });
    const groups = [];
    for (const b of due) {
      for (let k = 0, g = 0; k < b.ids.length; k += SIZE, g++) {
        const ids = b.ids.slice(k, k + SIZE);
        const dn = s.done[`${t}|${b.date}|${g}`];
        groups.push({ b, g, ids, done: dn != null && (dn === true || dn >= ids.length) });
      }
    }
    // 電腦版新加、還沒讀過的字：新生字（讀完一組，那組才從今天開始排複習）
    const rest = words().slice().sort((a, b) => a.id - b.id).map(w => w.id).filter(id => !seen.has(id));
    if (rest.length) {
      const nb = { date: 'new', dayN: 0, stage: 0, isNew: true, ids: rest };
      for (let k = 0, g = 0; k < rest.length; k += SIZE, g++) groups.push({ b: nb, g, ids: rest.slice(k, k + SIZE), done: false, isNew: true });
      due.push(nb);
    }
    return { today: t, nToday, due, groups, studio: true };
  }
  /* 沒有和電腦版連線的人（別的使用者）：從自己的第 1 天開始。
     全部 CNN 字照加入順序放在「新生字」，每 10 個一組；讀完哪一組，那組才記成「今天學的」，
     之後在自己的第 2、4、7、15 個學習日複習。學習日＝有讀完東西的日子（加上今天）。 */
  function planNew(s, t) {
    const learn = s.learn || {};
    const seen = new Set();
    for (const d of Object.keys(learn)) for (const id of learn[d]) seen.add(id);
    const days = new Set([t, ...Object.keys(learn)]);
    for (const k of Object.keys(s.done)) days.add(k.slice(0, 10));
    const dl = [...days].sort(), nToday = dl.length;
    const due = [], groups = [];
    OFFSETS.forEach((off, i) => {
      const n = nToday - off;
      if (n < 1) return;
      const d = dl[n - 1];
      if (learn[d] && learn[d].length) due.push({ date: d, dayN: n, stage: i + 1, ids: learn[d] });
    });
    for (const b of due) {
      for (let k = 0, g = 0; k < b.ids.length; k += SIZE, g++) {
        const ids = b.ids.slice(k, k + SIZE);
        const dn = s.done[`${t}|${b.date}|${g}`];
        groups.push({ b, g, ids, done: dn != null && (dn === true || dn >= ids.length) });
      }
    }
    const rest = words().slice().sort((a, b) => a.id - b.id).map(w => w.id).filter(id => !seen.has(id));
    const nb = { date: 'new', dayN: 0, stage: 0, isNew: true, ids: rest };
    for (let k = 0, g = 0; k < rest.length; k += SIZE, g++) groups.push({ b: nb, g, ids: rest.slice(k, k + SIZE), done: false, isNew: true });
    if (rest.length) due.push(nb);
    return { today: t, nToday, due, groups, fresh: true, total: words().length, learned: seen.size };
  }
  function markDone(gr) {
    const s = load(), t = ymd();
    if (!s.days.includes(t)) { s.days.push(t); s.days.sort(); }   // 今天有讀，才算一個學習日
    if (gr.isNew && s.studio) {   // 和電腦版連線：讀完的新生字接在今天那批後面，今天那批含這些字的組記成讀過
      // 今天那批裡已經讀過的字（組上有打勾的）＋這組：今天那批的組全是這些字，才記成讀過
      const read = new Set(gr.ids), before = studioBatches(s).out[t] || [];
      for (let k = 0, g = 0; k < before.length; k += SIZE, g++) {
        const dn = s.done[`${t}|${t}|${g}`], part = before.slice(k, k + SIZE);
        if (dn != null && (dn === true || dn >= part.length)) part.forEach(id => read.add(id));
      }
      const L = (s.learn = s.learn || {});
      const cur = (L[t] = L[t] || []);
      for (const id of gr.ids) if (!cur.includes(id)) cur.push(id);
      const today = studioBatches(s).out[t] || [], set = new Set(gr.ids);
      for (let k = 0, g = 0; k < today.length; k += SIZE, g++) {
        const part = today.slice(k, k + SIZE);
        if (part.some(id => set.has(id)) && part.every(id => read.has(id))) s.done[`${t}|${t}|${g}`] = part.length;
      }
    } else if (gr.isNew) {   // 新生字讀完：記成今天學的，明天起照順序複習
      const L = (s.learn = s.learn || {});
      const cur = (L[t] = L[t] || []);
      const start = cur.length;
      for (const id of gr.ids) if (!cur.includes(id)) cur.push(id);
      for (let g = Math.floor(start / SIZE); g * SIZE < cur.length; g++) s.done[`${t}|${t}|${g}`] = cur.slice(g * SIZE, g * SIZE + SIZE).length;
    } else s.done[`${t}|${gr.b.date}|${gr.g}`] = gr.ids.length;
    save(s);
    gr.done = true;
  }
  const gName = gr => gr.isNew ? `新生字・第 ${gr.g + 1} 組` : `第 ${gr.b.dayN} 天・第 ${gr.g + 1} 組`;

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
  function makePlayer(el, videoId) {
    player = null;
    playerReady = loadYT().then(() => new Promise(res => {
      if (!window.YT || !window.YT.Player) return res(null);
      const p = new YT.Player(el, {
        videoId, width: '100%', height: '100%',
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, controls: 1, fs: 0 },
        events: { onReady: () => { player = p; res(p); } },
      });
      setTimeout(() => res(player), 15000);
    }));
    return playerReady;
  }

  /* ---------- 畫面 ---------- */
  const CSS = `
  .cnr-entry { display:flex; align-items:center; gap:14px; width:100%; max-width:520px; margin:12px auto 0; padding:16px 20px;
    background:var(--card,#fff); border:2px solid var(--line,#dde2ee); border-radius:16px; text-align:left; cursor:pointer; font:inherit; color:inherit; }
  .cnr-entry:hover { border-color: var(--brand,#2f6fde); }
  .cnr-entry .ic { font-size:30px; }
  .cnr-entry small { display:block; color:var(--muted,#6b7385); margin-top:2px; }
  .cnr-groups { display:grid; grid-template-columns:repeat(auto-fill,minmax(230px,1fr)); gap:10px; }
  .cnr-g { text-align:left; padding:12px 14px; border-radius:12px; border:2px solid var(--line,#dde2ee); background:var(--card,#fff); cursor:pointer; font:inherit; color:inherit; }
  .cnr-g.done { background:var(--good-bg,#e3f6ea); border-color:transparent; }
  .cnr-g small { display:block; color:var(--muted,#6b7385); margin-top:4px; line-height:1.4; }
  .cnr-batch { margin:14px 0 6px; font-weight:600; }
  .cnr-batch span { font-weight:400; color:var(--muted,#6b7385); font-size:13px; margin-left:6px; }
  .cnr-play { max-width:720px; margin:0 auto; }
  .cnr-top { display:flex; justify-content:space-between; color:var(--muted,#6b7385); font-size:14px; margin-bottom:6px; }
  .cnr-word { font-size:44px; font-weight:700; text-align:center; letter-spacing:.5px; }
  .cnr-kk { text-align:center; color:var(--muted,#6b7385); font-size:20px; }
  .cnr-zh { text-align:center; font-size:24px; margin-top:4px; }
  .cnr-vid { position:relative; width:100%; aspect-ratio:16/9; margin-top:12px; background:#000; border-radius:12px; overflow:hidden; }
  .cnr-vid iframe, .cnr-vid > div { position:absolute; inset:0; width:100%; height:100%; }
  .cnr-vid.off { display:none; }
  .cnr-hint { text-align:center; color:var(--warn,#d98a00); font-size:14px; min-height:20px; margin-top:6px; }
  .cnr-play .ex-en mark { background:#ffe58a; color:inherit; border-radius:4px; padding:0 2px; }
  .cnr-pos { font-size:.65em; color:var(--muted,#8a93a6); margin-left:4px; }
  .cnr-k { text-decoration:underline dashed #8aa4d6; text-decoration-thickness:1.5px; text-underline-offset:4px; cursor:pointer; }
  .cnr-pop { margin-top:8px; padding:10px 12px; border-radius:10px; background:var(--card,#fff); border:1px solid var(--line,#dde2ee); box-shadow:0 6px 18px rgba(0,0,0,.12); }
  .cnr-pop-b { display:flex; gap:8px; margin-top:6px; }
  .cnr-ctl { display:flex; justify-content:center; gap:8px; margin-top:12px; flex-wrap:wrap; }
  @media (max-width:700px) { .cnr-word { font-size:36px; } .cnr-zh { font-size:20px; } .cnr-entry { padding:14px 16px; } }`;
  function css() {
    if (document.getElementById('cnrCss')) return;
    const st = document.createElement('style'); st.id = 'cnrCss'; st.textContent = CSS; document.head.appendChild(st);
  }

  function entryHtml() {
    if (!words().length) return '';
    css();
    return `<button class="cnr-entry" id="cnrEntry"><span class="ic">🎬</span>
      <span><b>CNN 跟讀複習</b><small>照加字的日期分批複習：每個字念兩次，再播影片原句</small></span></button>`;
  }
  function bindEntry() {
    const b = document.getElementById('cnrEntry');
    if (b) b.onclick = () => { Speech.unlock(); showList(); };
  }

  let run = null;   // 正在播的那一組 { tok, ... }
  let tok = 0;
  function stopRun() { tok++; run = null; try { Speech.stop(); } catch (e) { /* */ } try { player && player.pauseVideo(); } catch (e) { /* */ } }

  function showList(msg) {
    stopRun();
    // 先畫出來，再去雲端拿最新進度（家裡電腦或另一台讀過的），有變就重畫
    if (window.Sync && Sync.pullKey) Sync.pullKey(KEY).then(ch => { if (ch && !run && document.getElementById('cnrList')) showList(msg); }).catch(() => {});
    css();
    loadYT();
    const p = plan(), byId = new Map((window.CNN.words || []).map(w => [w.id, w]));
    let html = '', idx = 0;
    for (const b of p.due) {
      if (b.isNew) html += `<div class="cnr-batch">新生字<span>還沒讀過的 ${b.ids.length} 個字・讀完一組，那組明天起開始複習</span></div><div class="cnr-groups">`;
      else html += `<div class="cnr-batch">第 ${b.dayN} 天${p.fresh ? '學' : '加'}的字<span>${esc(b.date.slice(5).replace('-', '/'))}・${b.stage === 1 ? '新字・第 1 次' : `第 ${b.stage} 次`}${b.stage === 5 ? '（最後一次）' : ''}・${b.ids.length} 個字</span></div><div class="cnr-groups">`;
      for (const gr of p.groups.filter(x => x.b === b)) {
        html += `<button class="cnr-g ${gr.done ? 'done' : ''}" data-i="${idx}"><b>第 ${gr.g + 1} 組 ${gr.done ? '✓' : ''}</b>
          <small>${gr.ids.filter(id => byId.has(id)).map(id => esc(byId.get(id).w)).join(' · ') || '（片語等，網站上沒有的字）'}</small></button>`;
        idx++;
      }
      html += '</div>';
    }
    const left = p.groups.filter(g => !g.done && !g.isNew).length;
    const firstNew = p.groups.findIndex(g => g.isNew);
    screen(`<div class="stack" id="cnrList">
      <h2 style="margin:0">🎬 CNN 跟讀複習</h2>
      <p class="muted small" style="margin:0">${p.fresh
        ? `今天是你的第 ${p.nToday} 個學習日。全部 ${p.total} 個字，已經學了 ${p.learned} 個。新生字讀完一組，那組會在第 2、4、7、15 個學習日再複習（沒讀的日子不算）。`
        : `今天是你的第 ${p.nToday} 個學習日。新加的字先放在新生字，讀完哪一組，那組就從那天起在第 1、2、4、7、15 個學習日各讀一次（有讀完東西的日子才算，沒上來的日子不算）。`}</p>
      ${msg ? `<p style="margin:0">${esc(msg)}</p>` : ''}
      ${left ? `<button class="btn primary big" id="cnrGo">▶ 開始複習（還有 ${left} 組）</button>`
        : firstNew >= 0 ? `<button class="btn primary big" id="cnrGo">${p.groups.some(g => !g.isNew) ? '今天的複習都完成了 🎉　' : ''}▶ 讀新生字</button>`
        : p.groups.length ? '<button class="btn primary big" disabled>今天的複習都完成了 🎉</button>' : '<p class="muted">今天沒有要讀的字。</p>'}
      ${html}
    </div>`, { crumb: 'CNN 跟讀複習' });
    const go = document.getElementById('cnrGo');
    if (go) go.onclick = () => { Speech.unlock(); const k = p.groups.findIndex(g => !g.done); if (k >= 0) play(p, k); };   // 複習先，沒有就第一組新生字
    document.querySelectorAll('.cnr-g').forEach(b => (b.onclick = () => { Speech.unlock(); play(p, +b.dataset.i); }));
  }

  function play(p, k) {
    stopRun();
    const firstYt = (p.groups[k].ids.map(id => (window.CNN.words || []).find(w => w.id === id)).find(w => w && w.yt) || {}).yt;
    screen(`<div class="card cnr-play">
      <div class="cnr-top"><span id="cnrName"></span><span id="cnrProg"></span></div>
      <div class="cnr-word" id="cnrWord"></div>
      <div class="cnr-kk" id="cnrKk"></div>
      <div class="cnr-zh" id="cnrZh"></div>
      <div id="cnrEx"></div>
      <div class="cnr-vid ${firstYt ? '' : 'off'}" id="cnrVidBox"><div id="cnrVid"></div></div>
      <div class="cnr-hint" id="cnrHint"></div>
      <div class="cnr-ctl">
        <button class="btn" id="cnrPrev">◀ 上一個</button>
        <button class="btn" id="cnrPause">❚❚ 暫停</button>
        <button class="btn" id="cnrNext">下一個 ▶</button>
        <button class="btn ghost" id="cnrStop">■ 回列表</button>
      </div>
    </div>`, { crumb: 'CNN 跟讀複習' });
    if (firstYt) makePlayer(document.getElementById('cnrVid'), firstYt);
    const r = run = { tok: ++tok, p, k, i: 0, paused: false, jump: null };
    document.getElementById('cnrStop').onclick = () => showList();
    document.getElementById('cnrEx').onclick = e => {
      const k = e.target.closest('.cnr-k'); if (!k) return;
      if (!r.paused) document.getElementById('cnrPause').click();   // 先暫停，看完按「繼續」
      wordPop(k.dataset.l, k);
    };
    document.getElementById('cnrPause').onclick = () => {
      r.paused = !r.paused;
      document.getElementById('cnrPause').textContent = r.paused ? '▶ 繼續' : '❚❚ 暫停';
      if (r.paused) { r.jump = r.i; Speech.stop(); try { player && player.pauseVideo(); } catch (e) { /* */ } }
    };
    const go = d => { r.jump = Math.max(0, Math.min(r.p.groups[r.k].ids.length - 1, r.i + d)); Speech.stop(); try { player && player.pauseVideo(); } catch (e) { /* */ } };
    document.getElementById('cnrPrev').onclick = () => go(-1);
    document.getElementById('cnrNext').onclick = () => go(1);
    loop(r);
  }

  const alive = r => r === run && r.tok === tok && document.getElementById('cnrWord');
  const ok = r => alive(r) && r.jump == null && !r.paused;
  async function wait(r, ms) { const end = Date.now() + ms; while (Date.now() < end) { if (!ok(r)) return false; await sleep(40); } return ok(r); }

  // 中文在前；詞性放後面，灰色小字加 [ ]（不是翻譯，不要一樣顯眼）
  const zhPos = w => esc(w.zh) + (w.pos ? ` <span class="cnr-pos">[${esc(w.pos)}]</span>` : '');
  function show(r, w) {
    const gr = r.p.groups[r.k];
    document.getElementById('cnrName').textContent = gName(gr);
    document.getElementById('cnrProg').textContent = `${r.i + 1} / ${gr.ids.length}`;
    document.getElementById('cnrWord').textContent = w.w;
    document.getElementById('cnrKk').textContent = w.kk ? `[${w.kk}]` : '';
    document.getElementById('cnrZh').innerHTML = zhPos(w);
    document.getElementById('cnrEx').innerHTML = w.ex ? `<div class="ex"><div class="ex-en">${exWords(w)}</div>${w.exzh ? `<div class="ex-zh">${esc(w.exzh)}</div>` : ''}</div>` : '';
  }

  /* ---------- 例句：這個字標黃色；已在家裡生字庫的字加淡藍虛線，點一下看意思（和練習 app 一樣） ---------- */
  let known = null, lemmaWord = null;
  function knownSet() {
    if (known) return known;
    known = new Set((window.CNN && window.CNN.known) || []);
    lemmaWord = new Map();
    for (const w of (window.CNN && window.CNN.words) || []) { known.add(w.w); lemmaWord.set(w.w, w); }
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
    return String(w.ex).split(/(\s+)/).map(t => {
      if (!t.trim()) return t;
      const bare = t.toLowerCase().replace(/[^a-z0-9']/g, '');
      const hit = !marked && target && (bare === target || bare === target + 's' || (bare.startsWith(target) && bare.length - target.length <= 3));
      if (hit) { marked = true; return `<mark>${esc(t)}</mark>`; }
      const lm = bare.length > 2 ? lemmaOf(bare) : '';
      return lm ? `<span class="cnr-k" data-l="${esc(lm)}">${esc(t)}</span>` : esc(t);
    }).join('');
  }
  function wordPop(lemma, anchor) {
    knownSet();
    const w = lemmaWord.get(lemma);
    const old = document.getElementById('cnrPop'); if (old) old.remove();
    const el = document.createElement('div');
    el.id = 'cnrPop'; el.className = 'cnr-pop';
    el.innerHTML = w
      ? `<b>${esc(w.w)}</b> <span class="muted">${w.kk ? '[' + esc(w.kk) + ']' : ''}</span><div>${zhPos(w)}</div><div class="cnr-pop-b"><button class="btn" data-a="say">🔊</button><button class="btn" data-a="x">關閉</button></div>`
      : `<b>${esc(lemma)}</b><div class="muted small">已在你的生字庫（這個字沒有放上網站）</div><div class="cnr-pop-b"><button class="btn" data-a="x">關閉</button></div>`;
    anchor.closest('.ex').appendChild(el);
    el.onclick = e => {
      const a = e.target.closest('button'); if (!a) return;
      if (a.dataset.a === 'say' && w) { Speech.stop(); Speech.word(w); }
      if (a.dataset.a === 'x') el.remove();
    };
  }

  async function clip(r, w) {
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
    while (true) {
      if (!ok(r)) { try { player.pauseVideo(); } catch (e) { /* */ } hint.textContent = ''; return false; }
      let st = -1, t = 0;
      try { st = player.getPlayerState(); t = player.getCurrentTime(); } catch (e) { /* */ }
      if (st === 1 && t >= w.t0 - 0.5) { started = true; hint.textContent = ''; }
      if (started && (st === 0 || st === 2 || t >= w.t1)) break;
      // 手機第一次：瀏覽器規定要親手點一下影片才會播
      if (!started && Date.now() - t0 > 2500) { hint.textContent = '👆 點一下影片開始播放（只有第一次需要）'; limit = Math.max(limit, 60000); }
      if (Date.now() - t0 > limit) break;
      await sleep(80);
    }
    try { player.pauseVideo(); } catch (e) { /* */ }
    hint.textContent = '';
    return ok(r);
  }

  async function playWord(r, w) {
    show(r, w);
    const hasClip = !!(w.yt && w.t1 > w.t0 && !ytFailed);
    const times = hasClip ? 2 : 3;
    for (let n = 0; n < times; n++) {
      if (!ok(r)) return false;
      if (!(await Speech.word(w)) && !ok(r)) return false;
      if (!(await wait(r, n < times - 1 ? 450 : 300))) return false;
    }
    if (hasClip) {
      if (!(await clip(r, w))) return false;
      if (!(await wait(r, 500))) return false;
    }
    return true;
  }

  async function loop(r) {
    const byId = new Map((window.CNN.words || []).map(w => [w.id, w]));
    while (alive(r)) {
      const gr = r.p.groups[r.k];
      while (r.i < gr.ids.length) {
        while (r.paused && alive(r)) await sleep(80);
        if (!alive(r)) return;
        if (r.jump != null) { r.i = r.jump; r.jump = null; }
        const w = byId.get(gr.ids[r.i]);
        const fin = w ? await playWord(r, w) : true;
        if (!alive(r)) return;
        if (r.jump != null) continue;
        if (fin && !r.paused) r.i++;
      }
      markDone(gr);
      toast(`${gName(gr)}：今天的份讀完了`);
      if (gr.isNew) { showList(`${gName(gr)} 讀完了，明天會出現在複習裡。`); return; }
      if (!(await wait(r, 600))) return;
      // 下一組還沒讀的（從這組往後找，到底再從頭）
      const n = r.p.groups.length;
      let nx = -1;
      for (let d = 1; d <= n; d++) { const j = (r.k + d) % n; if (!r.p.groups[j].done && !r.p.groups[j].isNew) { nx = j; break; } }
      // 今天的都讀過了（重新複習）：照順序接下一組（新生字不自動開始）
      if (nx < 0 && r.k + 1 < n && !r.p.groups[r.k + 1].isNew) nx = r.k + 1;
      if (nx < 0) { showList('今天的複習都完成了 🎉'); return; }
      r.k = nx; r.i = 0;
    }
  }

  window.CnnRead = { entryHtml, bindEntry, open: showList, _plan: plan };
})();
