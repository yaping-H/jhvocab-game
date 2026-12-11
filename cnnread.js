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
  // 今天的複習：到期的批次 [{ date, dayN, stage, ids }]；背新單字：全部字照加入順序，每 10 個一組（all）
  // 和電腦版連線的人（studio）：分批＝電腦版的（CNN.drill）＋在網站讀完的；別人：自己讀完的（learn）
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
    // 最上面：還沒背過的新單字（照加入順序），照「每天背新字」的目標，扣掉今天已經背的；讀完一組，那組就從今天開始排複習
    const order0 = words().slice().sort((a, b) => a.id - b.id).map(w => w.id);
    const goal = (+s.goal || 5) * SIZE, doneNew = ((s.learn || {})[t] || []).length;
    const freshAll = order0.filter(id => !seen.has(id));
    const fresh = freshAll.slice(0, Math.max(0, goal - doneNew));
    const fb = { fresh: true, total: freshAll.length };
    for (let k = 0, g = 0; k < fresh.length; k += SIZE, g++) {
      const ids = fresh.slice(k, k + SIZE);
      groups.push({ b: fb, g, ids, newIds: ids.slice(), isNew: true, done: false });
    }
    OFFSETS.forEach((off, i) => {
      const n = nToday - off;
      if (n < 1) return;
      const d = days[n - 1];
      if (batches[d] && batches[d].length) due.push({ date: d, dayN: n, stage: i + 1, ids: batches[d] });
    });
    for (const b of due) {
      for (let k = 0, g = 0; k < b.ids.length; k += SIZE, g++) {
        const ids = b.ids.slice(k, k + SIZE);
        const dn = s.done[`${t}|${b.date}|${g}`];
        groups.push({ b, g, ids, done: dn != null && (dn === true || dn >= ids.length) });
      }
    }
    // 背新單字：全部字（新加的接在最後），已經讀過、排進複習的組打記號
    const dueIds = new Set(groups.filter(g => !g.b.fresh).flatMap(g => g.ids));
    const order = words().slice().sort((a, b) => a.id - b.id).map(w => w.id);
    const all = [], ab = { all: true };
    for (let k = 0, g = 0; k < order.length; k += SIZE, g++) {
      const ids = order.slice(k, k + SIZE), newIds = ids.filter(id => !seen.has(id));
      all.push({ b: ab, g, ids, newIds, isNew: newIds.length > 0, learned: !newIds.length,
                 dueToday: ids.some(id => dueIds.has(id)), done: false });
    }
    // 第一天（新單字＋今天背過的組）照順序編號
    let no = 0;
    for (const g of groups) if (g.b.fresh || g.b.stage === 1) g.no = no++;
    return { today: t, nToday, due, groups, all, studio: !!s.studio, total: order.length, goal, doneNew, nFreshAll: freshAll.length,
             learned: order.filter(id => seen.has(id)).length };
  }
  /* ---------- 學習成長（growth.js，和電腦版同一個檔）：資料照電腦版同樣的規則 ---------- */
  async function growthData() {
    if (window.Sync && Sync.pullKey) { try { await Sync.pullKey(KEY); } catch (e) { /* 沒網路就用這台的 */ } }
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
    const goalNow = (+s.goal || 5) * SIZE;
    let gh = s.ghist || {};
    if (!Object.keys(gh).length) {   // 以前沒記：就當作一開始就是現在的目標
      gh = { [[...Object.keys(learned), ...days].sort()[0] || t]: goalNow };
      s.ghist = gh; save(s);
    }
    return { today: t, learned, waiting: p.nFreshAll, days, done: s.done, goal_hist: gh, goal_now: goalNow,
             hist: s.ghis || {}, cfg: Object.assign({ base: 6000, add: 5000 }, s.gcfg || {}), group: SIZE };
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
    const s = load(), g = Object.assign({ base: 6000, add: 5000 }, s.gcfg || {});
    if (c && c.base != null) g.base = Math.max(0, Math.min(50000, +c.base || 0));
    if (c && c.add != null) g.add = Math.max(100, Math.min(50000, +c.add || 0));
    g.t = Date.now(); s.gcfg = g; save(s);
    if (window.Sync && Sync.pushSoon) Sync.pushSoon();
    return Promise.resolve(g);
  }
  // 今天那批（今天讀完的新單字會接在後面）
  const todayBatch = (s, t) => (s.studio ? studioBatches(s).out[t] : (s.learn || {})[t]) || [];
  function markDone(gr) {
    const s = load(), t = ymd();
    if (!s.days.includes(t)) { s.days.push(t); s.days.sort(); }   // 今天有讀，才算一個學習日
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
    } else if (!gr.b.all) s.done[`${t}|${gr.b.date}|${gr.g}`] = gr.ids.length;
    save(s);
    gr.done = true;
  }
  // 今天的複習：第幾次讀 → 從第一次背那天算起的第幾天
  const STAGE_NAME = ['', '第一天', '第二天', '第四天', '第七天', '第十五天'];
  const gNo = gr => (gr.no != null ? gr.no : gr.g) + 1;
  const gName = gr => gr.b.all ? `背新單字・第 ${gr.g + 1} 組` : gr.b.fresh ? `第一天・第 ${gNo(gr)} 組` : `${STAGE_NAME[gr.b.stage]}・第 ${gNo(gr)} 組`;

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
  .cnr-tabs { display:flex; gap:8px; }
  .cnr-modes { font-size:14px; }
  .growth-btn { margin-left:auto; border:1px solid var(--line,#dde2ee); background:var(--card,#fff); border-radius:10px; padding:5px 7px; cursor:pointer; line-height:0; }
  .cnr-play.prac > :not(#cnrPrac):not(.cnr-back) { display:none !important; }
  .cnr-play.prac #cnrWord { display:block !important; height:0; overflow:hidden; margin:0; }
  .cnr-goal { font-size:14px; color:var(--muted,#6b7385); }
  .cnr-goal select { font:inherit; padding:4px 6px; border-radius:8px; margin-left:4px; }
  .cnr-tabs .btn { flex:1; }
  .cnr-tag { display:inline-block; font-size:12px; font-weight:500; padding:1px 8px; border-radius:99px; margin-left:6px; background:#fff3d6; color:#8a5a00; vertical-align:middle; }
  .cnr-tag.ok { background:#d8f3e3; color:#18794e; }
  .cnr-tag.new { background:#e6eefc; color:#2f5fb3; }
  .cnr-batch span { font-weight:400; color:var(--muted,#6b7385); font-size:13px; margin-left:6px; }
  .cnr-play { max-width:720px; margin:0 auto; }
  .cnr-play .ex-en { font-size:22px; line-height:1.5; } .cnr-play .ex-zh { font-size:17px; }   /* 閃卡例句放大，方便閱讀 */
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
  .cnr-back { align-self:flex-start; background:none; border:0; padding:4px 0; margin:0 0 6px; font-size:15px; color:var(--accent,#2f6fe0); cursor:pointer; }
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
      <span><b>CNN 跟讀複習</b><small>今天的複習＋背新單字：每個字念兩次，再播影片原句</small></span></button>`;
  }
  function bindEntry() {
    const b = document.getElementById('cnrEntry');
    if (b) b.onclick = () => { Speech.unlock(); enter(); };
  }

  let run = null;   // 正在播的那一組 { tok, ... }
  let tok = 0;
  function stopRun() { tok++; run = null; if (window.Practice) Practice.stop(); try { Speech.stop(); } catch (e) { /* */ } try { player && player.pauseVideo(); } catch (e) { /* */ } }

  const TABKEY = KEY + ':tab';
  // 練習模式（和練習 app 的分組背誦一樣）：閃卡＝念兩次＋原句；其他的讀完接著練。選一次就記住（跟著代號同步）
  const MODE_KEYS = ['flash', 'quick', 'listen', 'zh', 'vowel', 'cons', 'spelleasy', 'spell'];
  const curModes = () => { const m = (load().modes || []).filter(x => MODE_KEYS.includes(x)); return m.length ? m : ['flash']; };
  function modesHtml() { return '<div class="cnr-modes" id="cnrModes"></div>'; }
  function bindModes() {   // 一排字塊：點選變藍、長按拖曳換順序；平常收成一行
    const host = document.getElementById('cnrModes');
    if (!host || !window.Practice) return;
    Practice.modesUI(host, curModes(), m => { const s = load(); s.modes = m; s.modes_t = Date.now(); save(s); });
    Practice.modesFold(host, true);   // 平常收成一行，點一下展開（和電腦版一樣的字塊）
  }
  function showList(msg, tab) {
    stopRun();
    tab = tab || localStorage.getItem(TABKEY) || 'today';
    localStorage.setItem(TABKEY, tab);
    // 先畫出來，再去雲端拿最新進度（家裡電腦或另一台讀過的），有變就重畫
    if (window.Sync && Sync.pullKey) Sync.pullKey(KEY).then(ch => { if (ch && !run && document.getElementById('cnrList')) showList(msg, tab); }).catch(() => {});
    css();
    loadYT();
    const p = plan(), byId = new Map((window.CNN.words || []).map(w => [w.id, w]));
    const wl = gr => gr.ids.filter(id => byId.has(id)).map(id => esc(byId.get(id).w)).join(' · ') || '（片語等，網站上沒有的字）';
    const nNew = p.total - p.learned;
    let html = '', top = '', idx = 0;
    if (tab === 'today') {
      // 第一天：還沒背的新單字＋今天已經背過的組，放在同一區（p.groups 裡本來就排在最前面）
      const first = p.groups.filter(x => x.b.fresh || x.b.stage === 1);
      if (first.length) {
        html += `<div class="cnr-batch">新單字（第一天）<span>今天目標 ${p.goal} 個新字${p.doneNew ? `，已背 ${p.doneNew} 個` : ''}・讀完一組，那組就從今天開始排複習</span></div><div class="cnr-groups">`;
        for (const gr of first) {
          html += `<button class="cnr-g ${gr.done ? 'done' : ''}" data-i="${idx}"><b>第 ${gNo(gr)} 組 ${gr.done ? '✓' : ''}</b><small>${wl(gr)}</small></button>`;
          idx++;
        }
        html += '</div>';
      }
      for (const b of p.due) {
        if (b.stage === 1) continue;
        html += `<div class="cnr-batch">${STAGE_NAME[b.stage]}的單字<span>${esc(b.date.slice(5).replace('-', '/'))} 第一次背・${b.stage === 5 ? '最後一次複習' : `第 ${b.stage} 次`}・${b.ids.length} 個字</span></div><div class="cnr-groups">`;
        for (const gr of p.groups.filter(x => x.b === b)) {
          html += `<button class="cnr-g ${gr.done ? 'done' : ''}" data-i="${idx}"><b>第 ${gr.g + 1} 組 ${gr.done ? '✓' : ''}</b><small>${wl(gr)}</small></button>`;
          idx++;
        }
        html += '</div>';
      }
      const left = p.groups.filter(g => !g.done).length;
      top = left ? `<button class="btn primary big" id="cnrGo">▶ 開始複習（還有 ${left} 組）</button>`
        : p.groups.length ? '<button class="btn primary big" disabled>今天的複習都完成了 🎉</button>' : '<p class="muted" style="margin:0">今天沒有要複習的字。先到練習 app 加新的生字吧。</p>';
      const nFr = p.groups.filter(x => x.b.fresh).reduce((a, g) => a + g.ids.length, 0);
      if (p.nFreshAll && !nFr) top += `<p class="muted small" style="margin:0">今天的新字目標（${p.goal} 個）達成了 👏 今天已背 ${p.doneNew} 個新字。</p>`;
      if (nNew > nFr) top += `<button class="btn" id="cnrToNew">還有 ${nNew - nFr} 個新單字排在後面（想多背可以改「每天背新字」）→ 背新單字</button>`;
      top += `<label class="cnr-goal">每天背新字 <select id="cnrGoal">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(g => `<option value="${g}" ${g * SIZE === p.goal ? 'selected' : ''}>${(g - 1) * SIZE + 1}～${g * SIZE} 個（${g} 組）</option>`).join('')}</select></label>`;
    } else {
      html += '<div class="cnr-groups">';
      for (const gr of p.all) {
        const part = !gr.learned && gr.newIds.length < gr.ids.length;
        const tag = gr.learned ? '<span class="cnr-tag ok">✓ 已排進複習</span>'
          : part ? `<span class="cnr-tag">${gr.newIds.length} 個還沒背</span>` : '<span class="cnr-tag new">還沒背</span>';
        html += `<button class="cnr-g ${gr.learned ? 'done' : ''}" data-i="${idx}"><b>第 ${gr.g + 1} 組 ${tag}${gr.dueToday ? '<span class="cnr-tag">今天複習</span>' : ''}</b><small>${wl(gr)}</small></button>`;
        idx++;
      }
      html += '</div>';
      top = nNew ? `<button class="btn primary big" id="cnrGo">▶ 背下一組新單字（還有 ${nNew} 個字）</button>`
        : '<p class="muted" style="margin:0">全部的字都背過了，都已經排進今天的複習。</p>';
    }
    screen(`<div class="stack" id="cnrList">
      <h2 style="margin:0;display:flex;align-items:center;gap:8px">🎬 CNN 跟讀複習<button class="growth-btn" id="cnrGrowth" title="學習成長：每天新學、複習、執行率和累積單字量" aria-label="學習成長"><svg viewBox="0 0 24 24" width="20" height="20"><rect x="3" y="12" width="4" height="9" rx="1.2" fill="#36b37e"/><rect x="10" y="7" width="4" height="14" rx="1.2" fill="#2f6fde"/><rect x="17" y="3" width="4" height="18" rx="1.2" fill="#e0a800"/></svg></button></h2>
      <div class="cnr-tabs"><button class="btn ${tab === 'today' ? 'primary' : ''}" data-tab="today">今天的複習</button><button class="btn ${tab === 'new' ? 'primary' : ''}" data-tab="new">背新單字</button></div>
      <p class="muted small" style="margin:0">${tab === 'today'
        ? `今天是你的第 ${p.nToday} 個學習日。今天背的字算「第一天」，之後在第二、四、七、十五天各複習一次（從第一次背的那天算起；天數只算有上來讀的日子）。`
        : `全部 ${p.total} 個字照加入的順序，每 ${SIZE} 個一組，新加的字接在最後面。讀完哪一組，那組就從今天開始排進「今天的複習」。`}</p>
      ${msg ? `<p style="margin:0">${esc(msg)}</p>` : ''}
      ${modesHtml()}
      ${top}
      ${html}
    </div>`, { crumb: 'CNN 跟讀複習' });
    document.querySelectorAll('.cnr-tabs button').forEach(b => (b.onclick = () => showList('', b.dataset.tab)));
    bindModes();
    const list = tab === 'today' ? p : { ...p, groups: p.all, mode: 'all' };
    // 每天背新字：選一次就記住（有登入代號會跟著雲端存檔，電腦版也用同一個），隨時可以改
    const gs = document.getElementById('cnrGoal');
    if (gs) gs.onchange = () => { const s = load(); s.goal = +gs.value; s.goal_t = Date.now(); (s.ghist = s.ghist || {})[ymd()] = s.goal * SIZE; save(s); if (window.Sync && Sync.pushSoon) Sync.pushSoon(); showList('', 'today'); };
    const tn = document.getElementById('cnrToNew');
    if (tn) tn.onclick = () => showList('', 'new');
    const gb = document.getElementById('cnrGrowth');
    if (gb && window.Growth) gb.onclick = () => Growth.open({ load: growthData, saveHist: growthHist, saveCfg: growthCfg });
    const go = document.getElementById('cnrGo');
    if (go) go.onclick = () => { Speech.unlock(); const k = list.groups.findIndex(g => tab === 'today' ? !g.done : g.isNew); if (k >= 0) play(list, k); };
    document.querySelectorAll('.cnr-g').forEach(b => (b.onclick = () => { Speech.unlock(); play(list, +b.dataset.i); }));
    if (tab === 'new') {   // 捲到第一組還沒背的
      const k = p.all.findIndex(g => g.isNew), el = document.querySelector(`.cnr-g[data-i="${k}"]`);
      if (k > 0 && el) el.scrollIntoView({ block: 'center' });
    }
  }

  function play(p, k) {
    stopRun();
    if (depth === 1) { history.pushState({ cnr: 2 }, ''); depth = 2; }
    const firstYt = (p.groups[k].ids.map(id => (window.CNN.words || []).find(w => w.id === id)).find(w => w && w.yt) || {}).yt;
    screen(`<div class="card cnr-play">
      <button class="cnr-back" id="cnrBack">← 回列表</button>
      <div class="cnr-top"><span id="cnrName"></span><span id="cnrProg"></span></div>
      <div class="cnr-word" id="cnrWord"></div>
      <div class="cnr-kk" id="cnrKk"></div>
      <div class="cnr-zh" id="cnrZh"></div>
      <div id="cnrEx"></div>
      <div class="cnr-vid ${firstYt ? '' : 'off'}" id="cnrVidBox"><div id="cnrVid"></div></div>
      <div class="cnr-hint" id="cnrHint"></div>
      <div id="cnrPrac"></div>
      <div class="cnr-ctl">
        <button class="btn" id="cnrPrev">◀ 上一個</button>
        <button class="btn" id="cnrPause">❚❚ 暫停</button>
        <button class="btn" id="cnrNext">下一個 ▶</button>
        <button class="btn ghost" id="cnrStop">■ 回列表</button>
      </div>
    </div>`, { crumb: 'CNN 跟讀複習' });
    if (firstYt) makePlayer(document.getElementById('cnrVid'), firstYt);
    const r = run = { tok: ++tok, p, k, i: 0, paused: false, jump: null, again: p.groups.every(g => g.done) };   // again：開始時今天的都讀過了（重新複習）
    document.getElementById('cnrStop').onclick = () => toList('', p.mode === 'all' ? 'new' : 'today');
    document.getElementById('cnrBack').onclick = () => toList('', p.mode === 'all' ? 'new' : 'today');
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
      if (a.dataset.a === 'say' && w) { Speech.stop(); sayW(w); }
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

  // 念單字：AI 預錄音檔；練習室把這個字設成「電腦語音」的就用系統語音
  function sayW(w) {
    if (w.tts && window.speechSynthesis) return Speech.say(w.w, 0.85 * ((S() || {}).speed || 1));
    return Speech.word(w);
  }

  async function playWord(r, w) {
    show(r, w);
    const hasClip = !r.noClip && !!(w.yt && w.t1 > w.t0 && !ytFailed);   // 快速閃卡：不播原句
    const times = hasClip || r.noClip ? 2 : 3;
    for (let n = 0; n < times; n++) {
      if (!ok(r)) return false;
      if (!(await sayW(w)) && !ok(r)) return false;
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
      const wasNew = !!(gr.newIds && gr.newIds.length);
      let marked = false;   // 第一次讀完一段（閃卡讀完、或測驗做完）就算今天讀過
      const finish = () => { if (marked) return; marked = true; markDone(gr); toast(wasNew ? `${gName(gr)}讀完了：從今天開始排複習` : `${gName(gr)}：今天的份讀完了`); };
      // 照練習模式的順序一段一段做：閃卡（一輪）、快速閃卡（一輪）、測驗（連在一起的一起做）
      const segs = Practice.segments(curModes());
      let act = 'next', first = true;
      for (let si = 0; si < segs.length; si++) {
        const sg = segs[si];
        if (sg.card) {
          r.noClip = sg.card === 'quick';   // 快速閃卡：不播原句
          if (!first) r.i = 0;
          first = false;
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
          finish();
          act = 'card';
        } else {
          first = false;
          act = await practice(r, gr, byId, sg.quiz, finish, si === segs.length - 1);
          if (!alive(r)) return;
          if (act === 'stop' || act === 'redo') break;
        }
      }
      if (act === 'stop') { toList('', r.p.mode === 'all' ? 'new' : 'today'); return; }
      if (act === 'redo') { r.i = 0; continue; }
      if (act === 'card' && !(await wait(r, 1000))) return;   // 最後是閃卡：等 1 秒再接下一組
      if (wasNew && r.p.mode !== 'all') {   // 新單字讀完：重排今天的清單，先接下一組新單字，再複習
        r.p = plan();
        const k = r.p.groups.findIndex(g => !g.done);
        if (k < 0) { toList('今天的複習都完成了 🎉', 'today'); return; }
        r.k = k; r.i = 0; continue;
      }
      if (r.p.mode === 'all') {   // 背新單字：照順序接下一組
        if (r.k + 1 >= r.p.groups.length) { toList('最後一組讀完了 👏', 'new'); return; }
        r.k++; r.i = 0; continue;
      }
      // 下一組還沒讀的（從這組往後找，到底再從頭）
      const n = r.p.groups.length;
      let nx = -1;
      for (let d = 1; d <= n; d++) { const j = (r.k + d) % n; if (!r.p.groups[j].done) { nx = j; break; } }
      // 今天的都讀過了（重新複習）：照順序接下一組
      if (nx < 0 && r.again && r.k + 1 < n) nx = r.k + 1;   // 今天的都讀過一次了就停；重新複習才照順序往下
      if (nx < 0) { toList('今天的複習都完成了 🎉', 'today'); return; }
      r.k = nx; r.i = 0;
    }
  }

  // 練習模式：在字卡的位置出題，練完回傳 'next'／'redo'／'stop'
  async function practice(r, gr, byId, modes, onFinish, last = true) {
    const card = document.querySelector('.cnr-play'), host = document.getElementById('cnrPrac');
    const toP = w => ({ w: w.w, zh: w.zh, ph: w.kk ? `[${w.kk}]` : '', src: w });
    const words = gr.ids.map(id => byId.get(id)).filter(Boolean).map(toP);
    if (!words.length || !window.Practice) { if (onFinish) onFinish(); return 'next'; }
    try { player && player.pauseVideo(); } catch (e) { /* */ }
    card.classList.add('prac');
    const res = await Practice.run({
      host, title: gName(gr), modes, words, summary: last,
      // 看英選中：放影片原句（英文、中文）；聽寫難的原句挖空先只在電腦版（cloze:false＝照舊）
      example: pw => { const w = pw.src || {}; return w.ex ? { en: w.ex, zh: w.exzh, form: w.form, clip: null } : null; }, cloze: false,
      pool: (window.CNN.words || []).filter(w => w.added).map(toP),
      speak: x => sayW(x.src),
      onFinish: onFinish ? async () => onFinish() : null,
      actions: [{ key: 'next', label: '繼續下一組 ▶', primary: true, auto: true },
        { key: 'redo', label: '↺ 這一組再讀一次' }, { key: 'stop', label: '回列表' }],
    });
    if (card) card.classList.remove('prac');
    if (host) host.innerHTML = '';
    return res;
  }

  /* ---------- 手機的「上一頁」：字卡 → 列表 → 首頁（不會直接離開網站） ---------- */
  let depth = 0, pending = null;   // 0＝不在 CNN，1＝列表，2＝字卡
  function enter(msg, tab) {
    if (depth === 0) { history.pushState({ cnr: 1 }, ''); depth = 1; }
    showList(msg, tab);
    homeLabel(true);
  }
  function toList(msg, tab) {
    if (depth === 2) { pending = [msg, tab]; history.back(); }   // 交給 popstate 畫列表
    else showList(msg, tab);
  }
  window.addEventListener('popstate', e => {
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
    if (hb && !hb.dataset.pron) hb.textContent = on ? '← 開始畫面' : '← 首頁';
  }
  // 上方的「← 首頁」：在 CNN 裡時也走瀏覽器的上一頁，歷史紀錄才不會亂
  document.addEventListener('click', e => {
    if (!depth || !e.target.closest('#homeBtn')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    history.go(-depth);
  }, true);

  window.CnnRead = { entryHtml, bindEntry, open: enter, _plan: plan, _markDone: markDone };
})();
