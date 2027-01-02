/* 學習成長（分組背誦／CNN 跟讀複習共用）。電腦版和手機版網站用同一個檔，畫面、算法都一樣。
   Growth.open({ load, saveHist, saveCfg })
     load()      → Promise<資料>：{ today, learned:{日期:新學字數}, waiting, days:[學習日], done:{"今天|批次日期|組":字數},
                                   goal_hist:{日期:每天新字目標}, goal_now, hist:{日期:{n,r,due,goal}}, cfg:{base,add}, group }
     saveHist(o) → 把 7 天前、不會再變的日子存起來（{日期:{n,r,due,goal}}）
     saveCfg(c)  → 存「原本單字量」「想再增加」（{base, add}）
   每一天：
     新學 n＝那天開始背的字（同一個字只算一次）
     複習 r＝那天讀完的「舊批次」組的字數（同一組同一天讀兩次只算一次）
     應做＝新字目標＋那天到期該複習的字（第 2、4、7、15 個學習日）
     執行率＝（新學（最多算到目標）＋複習（最多算到應複習））÷ 應做 */
(function () {
  "use strict";
  const OFFS = [1, 3, 6, 14];            // 複習：學的那天之後第 2、4、7、15 個學習日
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const addDays = (s, k) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + k); return ymd(d); };
  const isNum = (v) => typeof v === "number";
  const pct = (x) => (x == null ? "—" : Math.round(x * 100) + "%");
  const md = (s) => `${+s.slice(5, 7)}/${+s.slice(8, 10)}`;

  function compute(I) {
    const today = I.today || ymd(Date.now());
    const fl = I.fl || {};   // ELD_20261227 每天背的字裡有幾個是外語：修練點照算，精熟、境界、天資榜不算
    const learned = I.learned || {}, done = I.done || {}, hist = I.hist || {}, G = I.group || 10;
    const days = [...new Set([...(I.days || []), ...Object.keys(learned), today])].sort();
    const gh = I.goal_hist || {}, ghKeys = Object.keys(gh).sort();
    const goalOf = (d) => {
      let g = null;
      for (const k of ghKeys) if (k <= d) g = gh[k];
      if (g == null) g = ghKeys.length ? gh[ghKeys[0]] : (I.goal_now || 50);
      return +g || 0;
    };
    const size = (b) => learned[b] || 0;
    const before = (d) => { let k = 0; for (const x of days) if (x < d) k++; else break; return k; };
    const dueOn = (d) => {          // 那天（當作學習日）到期要複習的字
      const k = before(d) + 1;
      let s = 0;
      for (const o of OFFS) { const m = k - o; if (m >= 1) s += size(days[m - 1]); }
      return s;
    };
    const revOn = (d) => {          // 那天讀完的舊批次組的字數
      let s = 0;
      for (const [key, v] of Object.entries(done)) {
        if (key.slice(0, 10) !== d) continue;
        const [, b, g] = key.split("|");
        if (!b || b >= d) continue;
        s += isNum(v) && v > 0 ? v : Math.max(0, Math.min(G, size(b) - (+g || 0) * G));
      }
      return s;
    };
    const first = [...Object.keys(learned), ...days, ...Object.keys(hist)].sort()[0] || today;
    const rows = [], freeze = {};
    const cut = addDays(today, -7);
    for (let d = first; d <= today; d = addDays(d, 1)) {
      let r;
      if (hist[d]) r = { ...hist[d] };
      else {
        r = { n: learned[d] || 0, r: revOn(d), due: dueOn(d), goal: goalOf(d) };
        if (d < cut) freeze[d] = r;
      }
      const want = r.goal + r.due;
      r.d = d;
      r.rate = want > 0 ? (Math.min(r.n, r.goal) + Math.min(r.r, r.due)) / want : null;
      rows.push(r);
      if (rows.length > 4000) break;
    }
    // 累積
    let cn = 0, ct = 0;
    for (const r of rows) { cn += r.n; ct += r.goal; r.cum = cn; r.target = ct; }
    // 已掌握：已經讀完第 15 個學習日那一輪的批次
    const kToday = days.indexOf(today) + 1;
    let mastered = 0;
    days.forEach((b, i) => {
      const gap = kToday - (i + 1);
      if (!size(b)) return;
      if (gap > 14 || (gap === 14 && Object.keys(done).some((k) => k.startsWith(`${today}|${b}|`)))) mastered += Math.max(0, size(b) - (fl[b] || 0));
    });
    const t = rows[rows.length - 1] || { r: 0, due: 0 };
    const owe = Math.max(0, t.due - t.r);      // 今天還沒做的複習
    const last14 = rows.slice(-14);
    const pace = last14.reduce((a, r) => a + r.n, 0) / Math.max(1, last14.length);
    return { today, rows, freeze, mastered, owe, pace, waiting: I.waiting || 0, fn: Object.values(fl).reduce((a, n) => a + n, 0), totalNew: cn, uniq: Math.max(0, cn - (+I.dup || 0)), totalTarget: ct,   // uniq：同一個字在幾個字庫都背過只算一次（HM3_20261227）
             totalRev: rows.reduce((a, r) => a + r.r, 0), known: I.known || 0, xp: I.xp || null, cfg: { base: 0, add: 5000, ...(I.cfg || {}) } };
  }

  const startOf = (c) => (c.hb != null ? +c.hb : +c.base);   // 做過實力測驗：起點固定是第一次的結果，之後只靠背熟的字往上
  function stats(rows) {
    const act = rows.filter((r) => r.n + r.r > 0);
    const rated = rows.filter((r) => r.rate != null);
    const sumN = rows.reduce((a, r) => a + r.n, 0), sumG = rows.reduce((a, r) => a + r.goal, 0);
    return {
      avg: rows.length ? (rows.reduce((a, r) => a + r.n + r.r, 0) / rows.length) : 0,
      rate: rated.length ? rated.reduce((a, r) => a + r.rate, 0) / rated.length : null,
      goalRate: sumG ? sumN / sumG : null,
      hit: rows.filter((r) => r.goal > 0 && r.n >= r.goal).length,
      active: act.length,
    };
  }
  function streaks(rows) {
    let best = 0, cur = 0;
    for (const r of rows) { if (r.n + r.r > 0) { cur++; best = Math.max(best, cur); } else cur = 0; }
    // 今天還沒讀不算斷
    let now = 0;
    for (let i = rows.length - 1; i >= 0; i--) {
      if (rows[i].n + rows[i].r > 0) now++;
      else if (i === rows.length - 1) continue;
      else break;
    }
    return { best, now };
  }

  const CSS = `
  .gw-bd { display:inline-flex !important; align-items:center; gap:6px; height:34px; padding:0 12px 0 9px !important; border-radius:999px !important;
           border:2px solid #c8cfdd !important; background:#fff !important; font:inherit; font-size:15px; font-weight:700; line-height:1; cursor:pointer;
           color:#4a5468; white-space:nowrap; box-shadow:0 1px 4px rgba(30,40,70,.12); }
  .gw-bd .gw-bd-l { font-size:12px; font-weight:600; opacity:.8; }
  .gw-bd .gw-bd-g { display:inline-flex; } .gw-bd .gw-bd-g svg { width:15px; height:15px; }
  .gw-bd .gw-bd-ring { width:22px; height:22px; border-radius:50%; flex:none;
           background:conic-gradient(currentColor calc(var(--p,0) * 1%), #e6e9f0 0); -webkit-mask:radial-gradient(circle, transparent 6px, #000 7px); mask:radial-gradient(circle, transparent 6px, #000 7px); }
  .gw-bd.ok { color:#1f8f57; border-color:#7fd1a5 !important; background:#eefaf3 !important; --bg:#eefaf3; }
  .gw-bd.mid { color:#b07a00; border-color:#f0cf73 !important; background:#fff8e1 !important; --bg:#fff8e1; }
  .gw-bd.low { color:#d04a55; border-color:#f2b0b6 !important; background:#fff1f2 !important; --bg:#fff1f2; }
  /* 外框就是進度條（2026-12-15 使用者）：從上面中間順時針填滿，整圈都是顏色＝100% */
  .gw-bd.gw-pr { border:3px solid transparent !important;
           background:linear-gradient(var(--bg,#fff), var(--bg,#fff)) padding-box, conic-gradient(currentColor calc(var(--p,0) * 1%), #dde1ea 0) border-box !important; }
  .gw-bd:hover { filter:brightness(.97); }
  /* ONE1_20261230 使用者：「字」和「今天 NN%」合成一顆，中間寫字數，外圈顏色就是今天進度 */
  .gw-bd .rl-bd-u { font-size:12px; font-weight:600; color:#4a5468; } .gw-bd b { font-weight:800; color:#2a2f62; }
  .gw-nav { position:sticky; top:0; z-index:5; background:var(--bg,#f5f7fb); border-bottom:1px solid var(--line,#e3e7f0); }
  .gw-nav > div { max-width:760px; margin:0 auto; padding:8px 14px; display:flex; align-items:center; gap:8px; box-sizing:border-box; }
  .gw-nav button.gw-nt { flex:1; min-width:0; height:42px; border:1.5px solid var(--line,#d5dbe8); border-radius:12px; background:var(--card,#fff); color:var(--muted,#6b7385); font:inherit; font-size:16px; font-weight:700; cursor:pointer; white-space:nowrap; }
  .gw-nav button.gw-nt.on { background:#2f6fde; border-color:#2f6fde; color:#fff; }
  .gw-ov .gw-nav + .gw .gw-top h2, .gw-ov .gw-nav + .gw .gw-top .gw-x:not(.rl-back), .gw-ov .gw-nav + .gw .rl-top .hr-h, .gw-ov .gw-nav + .gw .rl-top .gw-x:not(.rl-back) { display:none; }
  /* WTB1_20261231 使用者：第三個分頁「念過的生字表」，照日期排，一列一個字（電腦兩個） */
  .gw-nav button.gw-nt[hidden] { display:none; } @media (max-width:520px) { .gw-nav > div { gap:6px; padding:8px 10px; } .gw-nav button.gw-nt { font-size:14px; line-height:1.15; padding:0 2px; white-space:normal; } }
  .wt-top { display:flex; align-items:center; gap:10px; font-size:15px; margin:4px 2px 8px; } .wt-top > div { flex:1; min-width:0; } .wt-top > .wt-bs { flex:none; display:flex; gap:8px; } @media (max-width:620px) { .wt-top > .wt-bs { flex-direction:column; } } .wt-ra.sp { background:linear-gradient(#3f7fe8,#2459bd); box-shadow:0 3px 0 #173f8a; color:#fff; } .wt-top b { font-size:20px; color:#2f6fde; }
  .wt-ra { flex:none; min-height:44px; margin:0; padding:6px 12px; border:0; border-radius:14px; background:linear-gradient(#7a3a22,#5a2418); box-shadow:0 3px 0 #3b150c; color:#ffe27a; font:inherit; font-size:16px; font-weight:800; cursor:pointer; white-space:nowrap; } @media (max-width:420px) { .wt-ra { font-size:15px; padding:6px 10px; } }   /* RVA1_20270102 */
  .wt-d { position:sticky; top:58px; z-index:3; display:flex; align-items:center; gap:8px; margin-top:12px; padding:4px 10px; border-radius:10px 10px 0 0; background:#e4edfd; color:#23407a; font-size:15px; } .wt-d b { font-size:16px; } .wt-d span:last-child { margin-left:auto; }
  .wt-t { display:grid; grid-template-columns:minmax(0,1fr); background:var(--card,#fff); border:1px solid var(--line,#dfe4ee); border-top:0; border-radius:0 0 10px 10px; overflow:hidden; }
  .wt-t button { display:grid; grid-template-columns:minmax(0,1.05fr) minmax(0,1fr) minmax(0,1.25fr); align-items:center; gap:8px; width:100%; min-height:42px; margin:0; padding:6px 10px; border:0; border-bottom:1px solid var(--line,#e8ecf4); border-radius:0; background:none; color:inherit; font:inherit; text-align:left; cursor:pointer; box-shadow:none; }
  .wt-t button.on { background:#fff6d6; color:#1f2430; } .wt-t b { font-size:17px; line-height:1.25; overflow-wrap:anywhere; } .wt-k { font-size:14px; line-height:1.3; color:var(--muted,#6b7385); overflow-wrap:anywhere; }
  @media (max-width:420px) { .wt-t b.l0 { font-size:15px; } } .wt-t b.l1 { font-size:14px; } .wt-t b.l2 { font-size:13px; }
  .wt-z { font-size:15px; line-height:1.35; overflow:hidden; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; } .wt-t button.on .wt-z { -webkit-line-clamp:unset; }
  .wt-p { width:36px; height:36px; flex:none; margin:0; padding:0; border:0; border-radius:50%; background:#2f6fde; color:#fff; display:inline-flex; align-items:center; justify-content:center; cursor:pointer; } .wt-p svg { width:18px; height:18px; fill:currentColor; } .wt-p .wt-i1, .wt-p.on .wt-i0 { display:none; } .wt-p.on { background:#d64545; } .wt-p.on .wt-i1 { display:block; }   /* WTB2_20270101 */
  .wt-m { padding:7px 10px; font-size:13px; color:var(--muted,#6b7385); }
  @media (min-width:700px) { .wt-t { grid-template-columns:minmax(0,1fr) minmax(0,1fr); } .wt-t button:nth-of-type(odd) { border-right:1px solid var(--line,#e8ecf4); } .wt-m { grid-column:1/-1; } }
  .gw-ov .gw-nav + .gw .gw-top { position:static; padding:0; } .gw-ov .gw-nav + .gw .rl-back { font-size:15px; font-weight:700; padding:7px 14px; border-radius:999px; }
  @media (max-width:520px) { .gw-bd .gw-bd-l, .gw-bd.gw-one .gw-bd-g { display:none; } .gw-bd.gw-one { padding:0 10px !important; } .gw-bd { gap:3px; } .gw-bd .gw-bd-g svg { width:13px; height:13px; } .gw-bd { height:32px; padding:0 10px 0 7px !important; font-size:14px; } }
  .rl-bd { display:inline-flex !important; align-items:center; gap:5px; height:34px; padding:0 12px !important; border-radius:999px !important; border:2px solid #b9a6f0 !important;
           background:linear-gradient(120deg,#2a2f62,#5b4a8f) !important; color:#fff !important; font:inherit; font-size:15px; white-space:nowrap; cursor:pointer; box-shadow:0 1px 4px rgba(30,40,70,.18); }
  .rl-bd b { font-weight:800; } .rl-bd .rl-bd-u { font-size:12px; opacity:.85; }
  .rl-bd .rl-bd-r { font-weight:800; color:#ffd76a; margin-left:3px; text-shadow:0 0 8px var(--c); }
  @media (max-width:520px) { .rl-bd { height:32px; padding:0 9px !important; font-size:14px; } }
  .gw-ov { position:fixed; inset:0; z-index:9500; background:var(--bg,#f5f7fb); overflow:auto; -webkit-overflow-scrolling:touch; color:var(--text,#1f2430); }
  .gw { max-width:760px; margin:0 auto; padding:12px 14px 40px; }
  .gw-top { display:flex; align-items:center; gap:8px; position:sticky; top:0; background:var(--bg,#f5f7fb); padding:6px 0 8px; z-index:2; }
  .gw-top h2 { font-size:19px; margin:0; flex:1; }
  .gw-x { border:0; background:none; font-size:24px; line-height:1; padding:4px 8px; cursor:pointer; color:var(--muted,#6b7385); }
  .gw-card { background:var(--card,#fff); border:1px solid var(--line,#e3e7f0); border-radius:14px; padding:12px 14px; margin:10px 0; }
  .gw-hero { display:grid; grid-template-columns:1.4fr 1fr 1fr; gap:8px; }
  .gw-k { font-size:12px; color:var(--muted,#6b7385); }
  .gw-v { font-size:26px; font-weight:700; line-height:1.15; }
  .gw-v small { font-size:13px; font-weight:500; color:var(--muted,#6b7385); }
  .gw-bar { height:8px; background:var(--line,#e3e7f0); border-radius:99px; overflow:hidden; margin-top:6px; }
  .gw-bar i { display:block; height:100%; background:linear-gradient(90deg,#36b37e,#2f6fde); border-radius:99px; }
  .gw-owe { color:#d9822b; } .gw-ok { color:#2fa86a; }
  .gw-tabs { display:flex; gap:6px; flex-wrap:wrap; align-items:center; }
  .gw-tab { border:1px solid var(--line,#d5dbe8); background:var(--card,#fff); border-radius:999px; padding:5px 12px; font:inherit; font-size:14px; cursor:pointer; color:var(--muted,#6b7385); }
  .gw-tab.on { background:var(--brand,#2f6fde); border-color:var(--brand,#2f6fde); color:#fff; font-weight:600; }
  .gw-sp { flex:1; }
  .gw-chart { overflow-x:auto; margin-top:8px; }
  .gw-chart svg { display:block; }
  .gw-chart text { font-size:10px; fill:var(--muted,#8a91a3); }
  .gw-grow { transform-origin:bottom; transform-box:fill-box; animation:gwUp .5s ease-out both; }
  @keyframes gwUp { from { transform:scaleY(0); } to { transform:scaleY(1); } }
  .gw-leg { display:flex; gap:12px; flex-wrap:wrap; font-size:12px; color:var(--muted,#6b7385); margin-top:6px; }
  .gw-leg i { display:inline-block; width:10px; height:10px; border-radius:3px; margin-right:4px; vertical-align:-1px; }
  .gw-leg i.ln { height:0; border-top:2px dashed #e0a800; border-radius:0; width:14px; vertical-align:3px; }
  .gw-leg i.rt { height:0; border-top:2px solid #8e5bd6; border-radius:0; width:14px; vertical-align:3px; }
  .gw-det { font-size:14px; margin-top:8px; min-height:20px; }
  .gw-det b { font-weight:700; }
  .gw-pt .gw-pth { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .gw-pt .gw-ptl { margin-top:10px; display:grid; gap:6px; }
  .gw-pt .gw-ptd { color:var(--muted,#6b7385); font-size:12.5px; }
  .gw-pt .gw-ptr { display:grid; grid-template-columns:4.6em 1fr auto; gap:8px; align-items:center; background:var(--card,#fff); border:1px solid var(--line,#e3e7f0); border-radius:10px; padding:7px 10px; font-size:14px; }
  .gw-pt .gw-ptr b { font-size:15px; } .gw-pt .gw-ptr .gw-pp { color:#2f6fde; font-weight:700; white-space:nowrap; }
  .gw-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:8px; }
  .gw-st { background:var(--card,#fff); border:1px solid var(--line,#e3e7f0); border-radius:12px; padding:9px 11px; }
  .gw-st .gw-v { font-size:20px; }
  .gw-note { font-size:13px; color:var(--muted,#6b7385); line-height:1.6; }
  .gw-set { display:flex; gap:10px; flex-wrap:wrap; align-items:center; font-size:14px; }
  .gw-set input { width:90px; font:inherit; padding:4px 6px; border:1px solid var(--line,#d5dbe8); border-radius:8px; }
  @media (max-width:520px) { .gw-hero { grid-template-columns:1fr 1fr; } .gw-hero > :first-child { grid-column:1 / -1; } .gw-v { font-size:22px; } }
  
  .rl { position:relative; margin:-12px -14px -40px; min-height:100vh; padding:16px 18px 24px; color:#fff; overflow:hidden; }
  .rl-bg { position:absolute; inset:0; width:100%; height:100%; z-index:0; }
  .rl > :not(.rl-bg) { position:relative; z-index:1; }
  .rl-top { display:flex; justify-content:flex-end; }
  .rl .gw-x { color:#fff; background:rgba(255,255,255,.12); border-color:rgba(255,255,255,.25); }
  .rl-hero { text-align:center; margin:4px 0 14px; text-shadow:0 2px 10px rgba(0,0,0,.45); }
  .rl-k { font-size:14px; opacity:.8; letter-spacing:4px; }
  .rl-big { font-size:64px; font-weight:800; letter-spacing:6px; line-height:1.15; color:#fff; text-shadow:0 0 24px var(--c), 0 2px 8px rgba(0,0,0,.5); }
  .rl-big small { font-size:28px; letter-spacing:2px; margin-left:8px; font-weight:700; }
  .rl-say { font-size:15px; opacity:.92; max-width:460px; margin:6px auto 0; line-height:1.6; }
  .rl-num { margin-top:4px; font-size:14px; opacity:.9; }
  .rl-cnt { margin-top:12px; display:flex; align-items:baseline; justify-content:center; gap:8px; }
  .rl-cnt b { font-size:46px; font-weight:800; letter-spacing:1px; color:#ffe9a8; text-shadow:0 0 18px rgba(255,214,90,.55), 0 2px 8px rgba(0,0,0,.5); }
  .rl-cnt small { font-size:15px; opacity:.85; }
  .rl-sum { margin-top:2px; font-size:14px; font-weight:700; color:#ffe9a8; opacity:.95; }   /* 總字量＝起點＋努力背熟的字（2026-12-15 使用者） */
  .rl-sum2 { margin-top:2px; font-size:13px; opacity:.8; }
  .rl-top { display:flex; justify-content:space-between; align-items:center; }
  .rl-top .rl-ret { background:rgba(255,255,255,.14); color:#fff; border:1px solid rgba(255,255,255,.35); border-radius:999px; padding:7px 14px; font:inherit; font-size:15px; font-weight:700; cursor:pointer; }
  .rl-gate { margin:10px auto 0; max-width:460px; font-size:13px; background:rgba(0,0,0,.35); border:1px solid rgba(255,215,140,.5); border-radius:10px; padding:8px 10px; line-height:1.6; }
  .rl-lad { display:flex; flex-direction:column; gap:6px; max-width:460px; margin:0 auto; background:rgba(10,12,35,.45); border:1px solid rgba(255,255,255,.15); border-radius:16px; padding:12px; }
  .rl-st { display:grid; grid-template-columns:3.2em 1fr 4.6em; align-items:center; gap:10px; font-size:15px; }
  .rl-nm { font-weight:700; letter-spacing:2px; }
  .rl-bar { height:12px; border-radius:7px; border:1.5px solid var(--c,#888); background:rgba(255,255,255,.06); overflow:hidden; }
  .rl-bar i { display:block; height:100%; background:var(--c); box-shadow:0 0 10px var(--c); }
  .rl-rg { font-size:12px; opacity:.7; text-align:right; }
  .rl-st.cur { background:rgba(255,255,255,.12); border-radius:10px; padding:4px 6px; margin:0 -6px; }
  .rl-st.cur .rl-nm { text-shadow:0 0 10px var(--c); }
  .rl-st:not(.cur):not(.done) { opacity:.6; }
  .rl-hide { opacity:.35 !important; }
  .rl-hide .rl-bar { border-style:dashed; border-color:#aaa; }
  .rl-foot { text-align:center; margin-top:14px; }
  .rl-go { border:none; border-radius:12px; padding:10px 18px; font:inherit; font-weight:600; background:rgba(255,255,255,.92); color:#2a2f55; cursor:pointer; }
  .rl-note { font-size:12px; opacity:.75; max-width:460px; margin:10px auto 0; line-height:1.6; }
  .rl-back { margin-right:8px; }
  .rl-go.rl-test { background:#ffd76a; color:#3a2a00; }
  .rl-top .hr-h { flex:1; margin:0; text-align:center; font-size:22px; letter-spacing:3px; color:#ffd76a; text-shadow:0 2px 10px rgba(0,0,0,.5); }
  .rl.hero .rl-top { justify-content:space-between; align-items:center; gap:8px; }
  .hr-list, .hr-me { max-width:480px; margin:14px auto 0; }
  .hr-3 { display:grid; gap:10px; grid-template-columns:minmax(0,1fr); }
  .hr-b { background:rgba(10,12,35,.5); border:1px solid rgba(255,255,255,.18); border-radius:16px; padding:10px 10px 8px; cursor:pointer; }
  .hr-b.hr-full { cursor:default; }
  .hr-bh { display:flex; align-items:baseline; gap:8px; flex-wrap:wrap; padding:0 4px 6px; } .hr-bh b { font-size:18px; color:#ffd76a; } .hr-bh small { opacity:.8; font-size:13px; flex:1; }
  .hr-bh .hr-bkr { flex:1 0 100%; } .hr-bk { min-height:50px; margin:2px 0 6px; padding:10px 24px; border:0; border-radius:14px; font:inherit; font-size:20px; font-weight:800; line-height:1.2; background:#ffd76a; color:#3a2a00; box-shadow:0 3px 10px rgba(0,0,0,.35); cursor:pointer; }
  .hr-more { font-size:13px; color:#ffd76a; } .hr-b .hr-ol { background:none; border:0; padding:0; }
  .hr-s2 { text-align:center; padding:10px; opacity:.85; } .hr-mine { text-align:right; font-size:13px; padding:4px 6px 0; }
  .hr-my { display:flex; align-items:baseline; gap:6px; margin:6px 2px 2px; padding:8px 10px; border-radius:10px; background:rgba(255,215,106,.18); outline:1px solid rgba(255,215,106,.6); }
  .hr-my { flex-direction:column; align-items:stretch; } .hr-my1 { display:flex; align-items:baseline; gap:6px; }
  .hr-join { display:flex; align-items:center; gap:6px; margin-top:8px; } .hr-join span { white-space:nowrap; font-weight:700; color:#ffd76a; }
  .hr-jn { flex:1; min-width:0; font-size:16px; padding:8px 10px; border-radius:10px; border:1px solid rgba(255,255,255,.4); background:rgba(255,255,255,.95); color:#1d2433; }
  .hr-jb { padding:8px 14px; font-size:16px; background:#ffd76a; color:#3a2a00; white-space:nowrap; } .hr-jm { font-size:13px; color:#ffe3a0; }
  .hr-my b { font-size:18px; color:#ffd76a; } .hr-my small { opacity:.85; flex:1; } .hr-myr { white-space:nowrap; font-size:14px; }
  .hr-last { font-size:13px; padding:0 6px 6px; color:#ffe3a0; }
  .hr-test { display:block; margin:8px auto 2px; padding:10px 22px; font-size:17px; background:#ffd76a; color:#3a2a00; } .hr-tdesc { text-align:center; font-size:14px; opacity:.9; }
  .hr-soon { text-align:center; background:rgba(10,12,35,.5); border:1px solid rgba(255,255,255,.18); border-radius:16px; padding:28px 14px; font-size:18px; line-height:1.8; }
  .hr-ol { list-style:none; margin:0; padding:8px; background:rgba(10,12,35,.5); border:1px solid rgba(255,255,255,.18); border-radius:16px; }
  .hr-ol li { display:grid; grid-template-columns:2.4em 1fr auto 4.2em; gap:8px; align-items:center; padding:7px 8px; border-radius:10px; font-size:15px; }
  .hr-ol li:nth-child(odd) { background:rgba(255,255,255,.05); }
  .hr-ol li.me { background:rgba(255,215,106,.25); outline:1px solid #ffd76a; }
  .hr-r { text-align:center; font-weight:800; } .hr-n { font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .hr-l { font-size:13px; opacity:.85; } .hr-e { text-align:right; font-size:13px; opacity:.8; }
  .hr-card { background:rgba(10,12,35,.55); border:1px solid rgba(255,255,255,.2); border-radius:16px; padding:12px 14px; line-height:1.6; }
  .hr-open { margin-top:10px; } .hr-q { flex:1 0 100%; font-weight:800; font-size:20px; color:#ffd76a; }
  .hr-form { display:flex; flex-wrap:wrap; align-items:stretch; gap:10px; margin-top:14px; }
  .hr-form .hr-nick { min-width:8em; font-size:19px; padding:12px 14px; border-radius:12px; }
  .hr-form .rl-go { padding:12px 24px; font-size:19px; background:#ffd76a; color:#3a2a00; } .hr-nick { flex:1; min-width:0; border-radius:10px; border:1px solid rgba(255,255,255,.4); background:rgba(255,255,255,.95); padding:8px 10px; font:inherit; color:#222; }
  .rl-mode { margin-top:10px; border:1px solid rgba(255,255,255,.35); border-radius:10px; padding:6px 12px; font:inherit; font-size:13px; background:rgba(0,0,0,.25); color:#fff; cursor:pointer; }
  @media (max-width:520px) { .rl-big { font-size:48px; } .rl-big small { font-size:22px; } }

  .pt-xp { margin-top:6px; }
  .pt-xp-bar { height:9px; border-radius:6px; background:rgba(0,0,0,.12); overflow:hidden; }
  .pt-xp-bar i { display:block; height:100%; border-radius:6px; background:linear-gradient(90deg, var(--c, #7fb77e), #ffe08a); }
  .pt-xp small { display:block; margin-top:3px; opacity:.85; }
  .rl-up { position:fixed; inset:0; z-index:9000; display:flex; align-items:center; justify-content:center; pointer-events:none; }
  .rl-up:not(.big) .rl-up-pill { pointer-events:auto; position:relative; display:flex; flex-direction:column; align-items:center; gap:2px; padding:14px 26px; border-radius:18px; background:rgba(255,252,235,.96); border:2px solid #f5cf4a; box-shadow:0 0 30px 8px rgba(255,214,90,.7); animation:rlPop .45s ease; }
  .rl-up-pill b { font-size:22px; color:#7a5200; }
  .rl-up-pill small { color:#1864ab; font-weight:700; }
  .rl-up-ring { position:absolute; inset:-14px; border-radius:24px; border:3px solid var(--c); opacity:0; animation:rlRing 1.2s ease-out 2; }
  .rl-up-flash { position:absolute; inset:0; background:radial-gradient(circle, rgba(255,230,140,.75), rgba(255,230,140,0) 60%); animation:rlFlash .9s ease-out forwards; }
  .rl-up.big { pointer-events:auto; background:rgba(8,10,30,.82); animation:rlDim .4s ease; }
  .rl-up-sky { position:absolute; inset:0; background:#fff; opacity:0; animation:rlStrike .9s ease-out .25s; }
  .rl-up-bolt { position:absolute; top:0; left:50%; width:70px; height:46vh; transform:translateX(-50%); fill:#fff6b0; filter:drop-shadow(0 0 14px #ffe36e); opacity:0; animation:rlBolt .9s ease-out .2s; }
  .rl-up-card { position:relative; max-width:360px; width:88%; text-align:center; color:#fff; padding:22px 18px; border-radius:20px; background:linear-gradient(180deg, rgba(40,44,90,.96), rgba(20,22,50,.96)); border:2px solid var(--c); box-shadow:0 0 40px 6px var(--c); animation:rlPop .5s ease .6s both; }
  .rl-up-card h2 { margin:10px 0 6px; font-size:26px; color:#ffe9a8; }
  .rl-up-card p { margin:4px 0; opacity:.9; }
  .rl-up-gift { color:#9fe0ff; font-weight:800; }
  .rl-up-aura { width:96px; height:96px; margin:0 auto; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:44px; background:radial-gradient(circle, #fff8d6 0, var(--c) 55%, transparent 72%); animation:rlAura 1.6s ease-in-out infinite; }
  .rl-up-btns { display:flex; gap:10px; justify-content:center; margin-top:14px; }
  @keyframes rlPop { 0% { transform:scale(.5); opacity:0; } 70% { transform:scale(1.08); opacity:1; } 100% { transform:scale(1); } }
  @keyframes rlRing { 0% { transform:scale(.8); opacity:.9; } 100% { transform:scale(1.35); opacity:0; } }
  @keyframes rlFlash { 0% { opacity:1; } 100% { opacity:0; } }
  @keyframes rlDim { from { opacity:0; } to { opacity:1; } }
  @keyframes rlStrike { 0%, 100% { opacity:0; } 10% { opacity:.85; } 25% { opacity:0; } 35% { opacity:.5; } }
  @keyframes rlBolt { 0%, 100% { opacity:0; } 8%, 40% { opacity:1; } }
  @keyframes rlAura { 0%, 100% { box-shadow:0 0 20px 6px var(--c); } 50% { box-shadow:0 0 44px 16px var(--c); } }
`;
  function css() {
    if (document.getElementById("gwCss")) return;
    const s = document.createElement("style"); s.id = "gwCss"; s.textContent = CSS; document.head.appendChild(s);
  }

  const S = { mode: "day", range: 30, sel: null, anim: true, cv: "w", hide: {} };   // cv：累積圖看「單字量」或「修練點」（PTS2_20261222）

  function chart(host, R, onPick) {
    if (S.mode === "cum" && S.cv === "p") return chartPts(host, R, onPick);
    const rows = S.range ? R.rows.slice(-S.range) : R.rows;
    const n = rows.length;
    const cw = Math.max(300, host.clientWidth || 320);
    const W = Math.max(cw, n * (S.mode === "day" ? 16 : 10)), H = 210, L = 30, Rr = S.mode === "day" ? 30 : 8, T = 14, B = 22;
    const iw = W - L - Rr, ih = H - T - B, step = iw / Math.max(1, n);
    let max;
    if (S.mode === "day") max = Math.max(10, ...rows.map((r) => Math.max(r.n, r.r, r.goal, r.due)));
    else max = Math.max(10, ...rows.map((r) => Math.max(r.cum, r.target)));
    max = niceMax(max);
    const y = (v) => T + ih - (v / max) * ih;
    let g = "";
    for (let k = 0; k <= 4; k++) {
      const v = (max / 4) * k, yy = y(v);
      g += `<line x1="${L}" x2="${W - Rr}" y1="${yy}" y2="${yy}" stroke="var(--line,#e3e7f0)" stroke-width="1"/><text x="${L - 4}" y="${yy + 3}" text-anchor="end">${Math.round(v)}</text>`;
    }
    if (S.mode === "day") for (let k = 0; k <= 2; k++) {
      const yy = T + ih - (k / 2) * ih;
      g += `<text x="${W - Rr + 4}" y="${yy + 3}" style="fill:#8e5bd6">${k * 50}%</text>`;
    }
    const lab = Math.ceil(n / Math.max(1, Math.floor(iw / 38)));
    let bars = "", line = "", tline = "", hits = "", stars = "";
    rows.forEach((r, i) => {
      const x0 = L + i * step, cx = x0 + step / 2;
      if (i % lab === 0 || i === n - 1) g += `<text x="${cx}" y="${H - 6}" text-anchor="middle">${md(r.d)}</text>`;
      if (S.mode === "day") {
        const bw = Math.max(2, Math.min(14, step * 0.36));
        if (r.n) bars += `<rect class="gw-grow" x="${cx - bw - 0.5}" y="${y(r.n)}" width="${bw}" height="${T + ih - y(r.n)}" rx="${Math.min(3, bw / 2)}" fill="#36b37e"/>`;
        if (r.r) bars += `<rect class="gw-grow" x="${cx + 0.5}" y="${y(r.r)}" width="${bw}" height="${T + ih - y(r.r)}" rx="${Math.min(3, bw / 2)}" fill="#2f6fde"/>`;
        if (r.goal && r.n >= r.goal) stars += `<text x="${cx - bw / 2}" y="${y(r.n) - 3}" text-anchor="middle" style="fill:#e0a800;font-size:11px">★</text>`;
        tline += `${i ? "L" : "M"}${x0},${y(r.goal)} L${x0 + step},${y(r.goal)} `;
      } else {
        const bw = Math.max(2, step * 0.7);
        bars += `<rect class="gw-grow" x="${cx - bw / 2}" y="${y(r.cum)}" width="${bw}" height="${T + ih - y(r.cum)}" rx="${Math.min(3, bw / 2)}" fill="#36b37e"/>`;
        tline += `${i ? "L" : "M"}${cx},${y(r.target)} `;
      }
      hits += `<rect x="${x0}" y="${T}" width="${step}" height="${ih}" fill="transparent" data-i="${i}" style="cursor:pointer"/>`;
    });
    if (S.mode === "day") {   // 執行率：0～100% 對到整個高度
      rows.forEach((r, i) => {
        if (r.rate == null) return;
        const cx = L + i * step + step / 2, yy = T + ih - Math.min(1, r.rate) * ih;
        line += `${line ? "L" : "M"}${cx},${yy} `;
      });
    }
    const sel = S.sel != null && S.sel < n ? `<rect x="${L + S.sel * step}" y="${T}" width="${step}" height="${ih}" fill="var(--brand,#2f6fde)" opacity=".08"/>` : "";
    if (!S.anim) bars = bars.replace(/ class="gw-grow"/g, "");   // 只有剛打開、換模式時長一次，點柱子不重播
    S.anim = false;
    host.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${g}${sel}${bars}${stars}
      <path d="${tline}" fill="none" stroke="#e0a800" stroke-width="2" stroke-dasharray="5 4"/>
      ${line ? `<path d="${line}" fill="none" stroke="#8e5bd6" stroke-width="2" stroke-linejoin="round"/>` : ""}
      ${hits}</svg>`;
    if (W > cw) host.scrollLeft = W;
    host.querySelectorAll("rect[data-i]").forEach((el) => { el.onclick = () => onPick(+el.dataset.i, rows); });
    return rows;
  }
  function niceMax(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  }

  function detail(r) {
    if (!r) return `<span class="gw-note">點一下柱子看那天的紀錄</span>`;
    if (S.mode === "cum" && S.cv === "p") { const f1 = (v) => (Math.round(v * 10) / 10).toLocaleString(); return `<b>${md(r.d)}</b>　累積修練點：${PTK.map(([k, , , nm, col]) => `<span style="color:${col}">${nm}</span> <b>${f1(r[k])}</b>`).join("・")}（共 ${f1(r.w + r.s + r.g + r.r + (r.e || 0))}）`; }
    if (S.mode === "day") {
      const want = r.goal + r.due;
      return `<b>${md(r.d)}</b>　新學 <b>${r.n}</b> / 目標 ${r.goal}${r.goal && r.n >= r.goal ? " ★" : ""}　·　複習 <b>${r.r}</b> / 該複習 ${r.due}
        ·　應做 ${want}　·　執行率 <b>${pct(r.rate)}</b>${r.n + r.r === 0 ? "　（那天沒讀）" : ""}`;
    }
    const diff = r.cum - r.target;
    return `<b>${md(r.d)}</b>　累積新學 <b>${r.cum}</b>　·　計畫 ${r.target}　·　${diff >= 0 ? `超前 <b class="gw-ok">${diff}</b>` : `落後 <b class="gw-owe">${-diff}</b>`} 字`;
  }

  const farTx = "照現在的步調，每天一點點就會到";   // NOD1_20270101 使用者「超過10天不要定量」
  const addDone = (k, w) => (k > 10 ? farTx : `預計 ${addDaysText(k)} ${w}`);
  function addDaysText(k) { return k == null || !isFinite(k) ? "—" : `${ymd(Date.now() + Math.ceil(k) * 864e5).replace(/-/g, "/")}（約 ${Math.ceil(k)} 天）`; }

  // 學習成長頁的「修練點」卡（PTS20261221，2026-12-21 使用者）
  function ptCard(R) {
    const x = R.xp || { spk: 0, gf: 0, gr: 0, nq: 0, nqN: 0, ch: 0, mv: 0 }, w = wordPts(R), f = (n) => (Math.round(n * 10) / 10).toLocaleString();
    const AC = acts(R);   // 每一項練了幾天、多久（PTS2_20261222）
    const row = (ic, n, t, p, a) => `<div class="gw-ptr"><b>${ic} ${n}</b><span>${t}${a ? `<br><small class="gw-ptd">練了 ${a.days} 天・共 ${hm(a.t)}</small>` : ""}</span><span class="gw-pp">+${f(p)} 點</span></div>`;
    return `<div class="gw-card gw-pt">
        <div class="gw-pth"><div><div class="gw-k">累積修練點（修為榜）</div><div class="gw-v">${f(ptRaw(R))} <small>點</small></div></div>
          <div><div class="gw-k">本週修練點（試煉榜）</div><div class="gw-v">${f(wkRaw(R))} <small>點</small></div></div></div>
        <div class="gw-ptl">
          ${row("📘", "單字", `新學 ${R.totalNew.toLocaleString()} 字・複習 ${R.totalRev.toLocaleString()} 字次${+x.rw ? `・總複習和單字包 ${f(x.rw)} 點` /* OWP1_20270102 */ : ""}`, w + (+x.rw || 0), AC.w)}
          ${row("🎤", "跟讀", `念過 ${(x.spkN != null ? x.spkN : x.spk).toLocaleString()} 句${x.spwN ? `・只看／純聽讀 ${x.spwN.toLocaleString()} 句` : ''}`, x.spk, AC.s)}
          ${row("📐", "文法", `練熟 ${x.mv.toLocaleString()} 招・練完 ${(x.gfN != null ? x.gfN : x.gf).toLocaleString()} 式・複習 ${x.gr.toLocaleString()} 式`, 2 * x.gf + x.gr, AC.g)}
          ${row("📖", "閱讀", `第一次答對 ${x.nqN.toLocaleString()} 題・讀完 ${x.ch.toLocaleString()} 章`, x.nq, AC.r)}
          ${row("📝", "段考", `第一次答對 ${(+x.exN || 0).toLocaleString()} 題・寫完 ${(+x.exC || 0).toLocaleString()} 張`, +x.ex || 0, AC.e)}
        </div>
        <div class="gw-k" style="margin-top:6px">單字 1 字 1 點、跟讀 1 句 1 點、文法新的一式 2 點、到期複習 1 式 1 點、閱讀第一次答對 1 題 2.5 點（別的版本同一課減半）、段考第一次答對 1 題 0.5 點（交卷才給，重寫不再給）、大丹爐總複習第一次就答對 1 字 0.5 點、填空拼字一次就拼對 1 字 0.8 點（同一個字一天合起來最多兩次）。其他遊戲只給金幣，不算點。<br>練習時間從 12/22 開始記，只算畫面開著、有在操作或在播的時間；跟讀、文法的天數從 12/21 開始算。</div>
      </div>`;
  }
  const navOn = (box, k) => { const n = box && box.previousElementSibling; if (n && n.classList.contains("gw-nav")) n.querySelectorAll(".gw-nt").forEach((b) => b.classList.toggle("on", b.dataset.t === k)); };
  /* WTB1_20261231 生字表：days＝[{ d:'2026-12-31', ws:[{ w, k, z }]（w、k 是 HTML）, miss }]，新的在前面；say(d, i) 念那個字。
     獨立的元件（別的單字表也能用）：一次畫約 150 個字，捲到底再接著畫 */
  const dayLab = (d, today) => { const [y, m, a] = d.split("-").map(Number), t = Date.UTC(y, m - 1, a), far = Date.parse(today) - t > 300 * 864e5; return `${far ? y + "/" : ""}${m}/${a}（${"日一二三四五六"[new Date(t).getUTCDay()]}）`; };
  function wordTable(host, days, o) {
    let n = 0;
    const lab = (d) => dayLab(d, o.today);
    const lg = (h) => { const m = Math.max(...h.replace(/<[^>]*>/g, "").split(/[ -]/).map((x) => x.length)); return m > 13 ? ' class="l2"' : m > 10 ? ' class="l1"' : m > 8 ? ' class="l0"' : ""; };   // 很長的字縮小，不要斷成兩行
    const end = document.createElement("div"); end.style.height = "1px"; host.append(end);
    const more = () => {
      let c = 0, h = "";
      for (; n < days.length && c < 150; n++) {
        const x = days[n]; c += x.ws.length + 1;
        h += `<div class="wt-d"><b>${lab(x.d)}</b>${x.ws.length ? `<button class="wt-p" data-n="${n}" title="念這一天的字" aria-label="念這一天的字"><svg class="wt-i0" viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg><svg class="wt-i1" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg></button>` : ""}${x.d === o.today ? "<span>今天</span>" : ""}<span>${x.ws.length + x.miss} 個字</span></div><div class="wt-t" data-n="${n}">${x.ws.map((w, i) => `<button data-i="${i}" title="聽發音"><b data-noui${lg(w.w)}>${w.w}</b><span class="wt-k" data-noui>${w.k}</span><span class="wt-z" data-noui>${esc(w.z)}</span></button>`).join("")}${x.miss ? `<div class="wt-m">另外 ${x.miss} 個字在網站上沒有資料</div>` : ""}</div>`;
      }
      end.insertAdjacentHTML("beforebegin", h);
      return n < days.length;
    };
    if (more()) {
      if (!window.IntersectionObserver) while (more());
      else { const io = new IntersectionObserver((E) => { if (!end.isConnected) return io.disconnect(); if (E.some((e) => e.isIntersecting)) { io.unobserve(end); if (more()) io.observe(end); } }, { root: o.root || null, rootMargin: "900px" }); io.observe(end); }
    }
    host.addEventListener("click", (e) => {
      const b = e.target.closest(".wt-t button, .wt-p"); if (!b) return;
      const mark = (x) => { host.querySelectorAll(".wt-t button.on").forEach((y) => y.classList.remove("on")); if (x) x.classList.add("on"); };
      if (!b.classList.contains("wt-p")) { mark(b); o.say(+b.parentElement.dataset.n, +b.dataset.i); return; }   // 一個字：念三次
      if (e.wtSame) return;   // 正在念這一天：再按一次＝停（已經在 wtHush 停了）
      // 這一天從頭念一次；念到哪個字就標哪個，標的字還在畫面上才跟著捲（自己捲去看別的就不拉回來）
      const T = host.querySelector(`.wt-t[data-n="${b.dataset.n}"]`), R = o.root || document.documentElement, seen = (x) => { const r = x.getBoundingClientRect(); return r.bottom > 100 && r.top < R.clientHeight; };
      let last = null; b.classList.add("on");
      o.day(+b.dataset.n, (i) => { const x = T.querySelector(`button[data-i="${i}"]`); if (!x) return; const fol = !last || seen(last), r = x.getBoundingClientRect(); mark(x); last = x; if (fol && (r.top < 110 || r.bottom > R.clientHeight - 20)) x.scrollIntoView({ block: "center", behavior: "smooth" }); }, () => b.classList.remove("on"));
    });
  }
  let wtL = null;   // WTB2_20270101 生字表正在用的那份：按了任何別的按鈕、關掉這一頁，就停下來
  function wtHush(e) { if (!wtL) return; const b = e && e.target.closest("button"); if (e && !b) return; const p = ov && ov.querySelector(".wt-p.on"); if (p && p === b) e.wtSame = true; wtL.stop(); }
  function wordsTab(box, I) {
    navOn(box, "w");
    if (ov && !ov.dataset.wt) { ov.dataset.wt = 1; ov.addEventListener("click", wtHush, true); }
    wtHush();
    const L = wtL = I.wl(), n = L.days.reduce((a, x) => a + x.ws.length + x.miss, 0);
    box.innerHTML = n ? `<div class="wt-top"><div><b>${n.toLocaleString()}</b> <span>個念過的字，點一下念三次</span></div><div class="wt-bs">${L.canReview && L.canReview() ? `<button type="button" class="wt-ra">🔥 大丹爐總複習</button>` : ""}${L.canSpell && L.canSpell() ? `<button type="button" class="wt-ra sp">✏️ 填空拼字</button>` : ""}</div></div><div class="wt"></div>` : `<div class="gw-note" style="text-align:center;padding:40px 0;font-size:16px">還沒有念過的字。背完第一組單字，就會出現在這裡。</div>`;
    if (n) wordTable(box.querySelector(".wt"), L.days, { today: I.today, root: ov, say: L.say, day: L.day });
    const sp = box.querySelector(".wt-ra.sp"); if (sp) sp.onclick = () => L.review(ov, (d) => dayLab(d, I.today), () => I.again && I.again(), 1);   // RVA3_20270102 填空拼字
    const ra = box.querySelector(".wt-ra:not(.sp)"); if (ra) ra.onclick = () => L.review(ov, (d) => dayLab(d, I.today), () => I.again && I.again());   // RVA1_20270102 大丹爐總複習
  }
  function render(box, R, opts) {
    navOn(box, "g");
    const c = R.cfg, est = startOf(c) + R.mastered + R.known;
    const towards = Math.min(1, R.totalNew / Math.max(1, c.add));
    const st = stats(S.range ? R.rows.slice(-S.range) : R.rows), sk = streaks(R.rows);
    const t = R.rows[R.rows.length - 1];
    const diff = R.totalNew - R.totalTarget;
    const leftAdd = Math.max(0, c.add - R.totalNew);
    box.innerHTML = `
      <div class="gw-top"><h2>📊 學習成長</h2><button class="gw-x" title="關閉">✕</button></div>
      <div class="gw-card gw-hero">
        <div><div class="gw-k">目前估計單字量</div><div class="gw-v">${est.toLocaleString()} <small>字</small></div>
          <div class="gw-bar"><i style="width:${(towards * 100).toFixed(1)}%"></i></div>
          <div class="gw-k" style="margin-top:4px">目標再多 ${c.add.toLocaleString()} 字：已經背了 ${R.totalNew.toLocaleString()}（${pct(towards)}），掌握 ${R.mastered.toLocaleString()}${R.known ? `，字庫裡本來就認得 ${R.known.toLocaleString()}` : ""}</div></div>
        <div><div class="gw-k">今天執行率</div><div class="gw-v">${pct(t && t.rate)}</div>
          <div class="gw-k">新學 ${t ? t.n : 0}/${t ? t.goal : 0}・複習 ${t ? t.r : 0}/${t ? t.due : 0}</div><div class="gw-k">學完一整組單字才會加上去；跟讀、文法算在修練點</div></div>
        <div><div class="gw-k">欠的複習</div><div class="gw-v ${R.owe ? "gw-owe" : "gw-ok"}">${R.owe}</div>
          <div class="gw-k">${R.owe ? "先複習完再背新字" : "今天的複習都做完了"}</div></div>
      </div>
      ${ptCard(R)}
      <div class="gw-card">
        <div class="gw-tabs">
          <button class="gw-tab ${S.mode === "day" ? "on" : ""}" data-m="day">每日</button>
          <button class="gw-tab ${S.mode === "cum" ? "on" : ""}" data-m="cum">累積</button>
          <span class="gw-sp"></span>
          ${[[7, "7 天"], [30, "30 天"], [0, "全部"]].map(([k, l]) => `<button class="gw-tab ${S.range === k ? "on" : ""}" data-r="${k}">${l}</button>`).join("")}
        </div>
        ${S.mode === "cum" ? `<div class="gw-tabs" style="margin-top:8px"><span class="gw-k">看：</span><button class="gw-tab ${S.cv !== "p" ? "on" : ""}" data-cv="w">單字量</button><button class="gw-tab ${S.cv === "p" ? "on" : ""}" data-cv="p">修練點</button></div>` : ""}
        <div class="gw-chart"></div>
        <div class="gw-leg">${S.mode === "day"
          ? `<span><i style="background:#36b37e"></i>新學</span><span><i style="background:#2f6fde"></i>複習</span><span><i class="ln"></i>新字目標</span><span><i class="rt"></i>執行率（右邊刻度）</span><span>★ 新字達標</span>`
          : S.cv === "p" ? `${PTK.map(([k, , , nm, col]) => `<span data-hk="${k}" style="cursor:pointer;${S.hide[k] ? "opacity:.4;text-decoration:line-through" : ""}"><i style="background:${col}"></i>${nm}點</span>`).join("")}<span>點顏色可以隱藏／顯示那條線（單字點通常最多，隱藏後別的線比較看得清楚）。12/21 以前的跟讀、文法沒有日期，算在 12/21 那天</span>`
          : `<span><i style="background:#36b37e"></i>累積新學（不重複）</span><span><i class="ln"></i>照計畫應該到的量</span>`}</div>
        <div class="gw-det"></div>
        ${S.mode === "cum" ? `<div class="gw-note" style="margin-top:6px">目前${diff >= 0 ? `超前計畫 <b class="gw-ok">${diff}</b> 字` : `落後計畫 <b class="gw-owe">${-diff}</b> 字`}，達成 <b>${pct(R.totalTarget ? R.totalNew / R.totalTarget : null)}</b>。
          照最近 14 天的速度（每天約 ${R.pace.toFixed(1)} 字）：生字庫還有 ${R.waiting} 個字沒背，${R.waiting ? (R.pace > 0 ? addDone(R.waiting / R.pace, "背完") : "目前沒有在背新字") : "已經全部開始背了"}；
          再多 ${c.add.toLocaleString()} 字的目標${leftAdd ? (R.pace > 0 ? addDone(leftAdd / R.pace, "達成") : "要開始背新字才算得出來") : "已經達成 🎉"}。</div>` : ""}
      </div>
      <div class="gw-grid">
        <div class="gw-st"><div class="gw-k">累積新學</div><div class="gw-v">${R.totalNew.toLocaleString()}</div></div>
        <div class="gw-st"><div class="gw-k">累積複習（字次）</div><div class="gw-v">${R.totalRev.toLocaleString()}</div></div>
        <div class="gw-st"><div class="gw-k">已掌握（讀完 5 輪）</div><div class="gw-v">${R.mastered.toLocaleString()}</div></div>
        <div class="gw-st"><div class="gw-k">平均每天（新學＋複習）</div><div class="gw-v">${st.avg.toFixed(1)}</div></div>
        <div class="gw-st"><div class="gw-k">平均執行率</div><div class="gw-v">${pct(st.rate)}</div></div>
        <div class="gw-st"><div class="gw-k">新字目標達成率</div><div class="gw-v">${pct(st.goalRate)}</div></div>
        <div class="gw-st"><div class="gw-k">新字達標天數</div><div class="gw-v">${st.hit} <small>天</small></div></div>
        <div class="gw-st"><div class="gw-k">連續學習（最長）</div><div class="gw-v">${sk.now} <small>天（最長 ${sk.best}）</small></div></div>
      </div>
      <div class="gw-card gw-note">
        <div class="gw-set">原本單字量 <input type="number" class="gw-base" value="${startOf(c)}" min="0" step="500"${c.hb != null ? ' disabled title="已經用第一次實力測驗定好起點，之後靠背熟的字往上加"' : ""}> 想再增加 <input type="number" class="gw-add" value="${c.add}" min="100" step="500"> 字</div>
        <div style="margin-top:6px">「估計單字量」＝原本單字量＋已掌握的字（讀完 5 輪）＋內建字庫篩字時按「認得」的字。上面的「範圍」只影響圖和平均、達成率、達標天數。每天新字目標用當時的設定，改目標不會改到以前的達成率。</div>
      </div>`;
    box.querySelector(".gw-x").onclick = () => close();
    box.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { S.mode = b.dataset.m; S.sel = null; S.anim = true; render(box, R, opts); }));
    box.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => { S.range = +b.dataset.r; S.sel = null; S.anim = true; render(box, R, opts); }));
    box.querySelectorAll("[data-cv]").forEach((b) => (b.onclick = () => { S.cv = b.dataset.cv; S.sel = null; S.anim = true; render(box, R, opts); }));
    box.querySelectorAll("[data-hk]").forEach((b) => (b.onclick = () => { S.hide = { ...S.hide, [b.dataset.hk]: !S.hide[b.dataset.hk] }; render(box, R, opts); }));
    const det = box.querySelector(".gw-det");
    const host = box.querySelector(".gw-chart");
    const draw = () => {
      const rows = chart(host, R, (i, rows) => { S.sel = i; draw(); });
      det.innerHTML = detail(S.sel != null ? rows[S.sel] : null);
    };
    draw();
    const saveCfg = () => {
      const base = c.hb != null ? c.base : Math.max(0, +box.querySelector(".gw-base").value || 0), add = Math.max(100, +box.querySelector(".gw-add").value || 5000);
      R.cfg = { ...R.cfg, base, add };
      if (opts.saveCfg) Promise.resolve(opts.saveCfg({ base, add })).catch(() => {});
      render(box, R, opts);
    };
    box.querySelector(".gw-base").onchange = saveCfg;
    box.querySelector(".gw-add").onchange = saveCfg;
  }


  /* ---------- 修為境界：估計單字量對應到修仙的境界（由下往上），右上角按鈕先打開這一頁 ----------
     境界和字數可以再調。化神有門檻：托福、雅思字庫每個字都背過或篩成認得，才能突破。 */
  // 靈根（2026-12-18 使用者）：實力測驗測出的「天資」用靈根分；境界改由背過的字決定，兩套不打架
  const ROOTS = [
    { n: "凡根", lo: 0, c: "#8d99ae", say: "根基平凡，但只要一個字一個字修，一樣能走得很遠。" },
    { n: "雜靈根", lo: 2000, c: "#7fb77e", say: "已有靈氣入體，國中的字大致都認得，往高中邁進吧。" },
    { n: "真靈根", lo: 5000, c: "#4fa3a5", say: "靈根純正，高中課本的字難不倒你，學測近在眼前。" },
    { n: "地靈根", lo: 8000, c: "#4a7fd4", say: "根扎大地，學測字彙已在掌握，可以往多益、托福修煉。" },
    { n: "玄靈根", lo: 11000, c: "#7048e8", say: "玄妙之資，英文文章讀來順暢，托福雅思是你的試煉場。" },
    { n: "天靈根", lo: 14000, c: "#e8590c", say: "萬中選一的天資，原文書、外電新聞都能直接讀。" },
    { n: "混沌靈根", lo: 18000, c: "#c2255c", say: "傳說中的混沌之資，英文字海任你遨遊。" },
  ];
  const rootOf = (e) => { let r = ROOTS[0]; for (const x of ROOTS) if ((+e || 0) >= x.lo) r = x; return r; };
  const REALMS = [
    { n: "練氣", lo: 0, hi: 1000, L: 13, c: "#7fb77e", say: "認得課本裡最常見的字，簡單的句子讀得懂，靈氣剛入體。" },
    { n: "築基", lo: 1000, hi: 2000, L: 9, c: "#4fa3a5", say: "國中會考兩千字築好根基，短文和日常對話難不倒你。" },
    { n: "結丹", lo: 2000, hi: 7000, L: 9, c: "#4a7fd4", say: "高中學測七千字凝成金丹，一般文章、課外讀物讀得順。" },
    { n: "元嬰", lo: 7000, hi: 11600, L: 9, c: "#8a6be0", say: "托福雅思級的字彙孕出元嬰，新聞、學術文章大致看得懂。" },
    { n: "化神", lo: 11600, hi: 13000, L: 3, c: "#d03fb8", say: "托福雅思全部收服，英文新聞、影片幾乎沒有生字擋路。", gate: true },
    { n: "煉虛", lo: 13000, hi: 14500, L: 3, c: "#e0567c", say: "踏進 GRE 的世界，艱深的字開始在你眼前現形。" },
    { n: "合體", lo: 14500, hi: 16000, L: 3, c: "#e9784a", say: "英文書報雜誌暢行無阻，讀原文書像讀中文。" },
    { n: "大乘", lo: 16000, hi: 17500, L: 3, c: "#f0a92a", say: "罕見字、文學用字也逃不過你的眼睛。" },
    { n: "渡劫", lo: 17500, hi: 18000, L: 1, c: "#f5cf4a", say: "GRE 全部背完，只差最後一道天劫：最終測驗。" },
  ];
  const CN = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二", "十三"];
  function realmOf(est, gateOk) {
    const cap = gateOk ? Infinity : REALMS.find((r) => r.gate).lo - 1;   // 沒過門檻：最多元嬰圓滿
    const v = Math.min(est, cap);
    let i = REALMS.findIndex((r) => v < r.hi);
    if (i < 0) i = REALMS.length - 1;
    const r = REALMS[i], per = (r.hi - r.lo) / r.L;
    const layer = Math.max(1, Math.min(r.L, Math.floor((v - r.lo) / per) + 1));
    const nextAt = layer < r.L ? Math.ceil(r.lo + layer * per) : r.hi;
    return { i, r, layer, need: Math.max(0, nextAt - est), capped: est > cap, frac: Math.max(0, Math.min(1, (v - r.lo) / (r.hi - r.lo))) };
  }
  function gateInfo(I) {
    const g = (I && I.gate) || {};
    const ds = ["toefl", "ielts"].map((k) => Object.assign({ k, total: 0, done: 0 }, g[k] || {}));
    return { ok: ds.every((d) => d.total > 0 && d.done >= d.total), ds };
  }
  // 原創的背景：星空、月亮、遠山、雲海、仙鶴、山頂一本發光的書（純 SVG，不用外部圖片；不放神像、符咒、廟宇）
  const STARS = Array.from({ length: 40 }, (_, k) => `<circle cx="${(k * 97) % 400}" cy="${(k * 53) % 300}" r="${k % 3 ? 0.8 : 1.4}" fill="#fff" opacity="${(0.3 + (k % 5) / 8).toFixed(2)}"/>`).join("");
  const SCENE = `<svg class="rl-bg" viewBox="0 0 400 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="rlSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151935"/><stop offset=".55" stop-color="#363a6e"/><stop offset="1" stop-color="#d9a796"/></linearGradient>
    <radialGradient id="rlMoon"><stop offset="0" stop-color="#fffbe8"/><stop offset=".6" stop-color="#ffeeb0" stop-opacity=".6"/><stop offset="1" stop-color="#ffeeb0" stop-opacity="0"/></radialGradient></defs>
    <rect width="400" height="700" fill="url(#rlSky)"/>${STARS}
    <circle cx="300" cy="120" r="80" fill="url(#rlMoon)"/><circle cx="300" cy="120" r="36" fill="#fff8dc"/>
    <path d="M0 420 L60 330 L110 380 L170 250 L230 360 L280 300 L340 380 L400 320 L400 700 L0 700Z" fill="#2c2f57" opacity=".9"/>
    <path d="M0 500 L50 430 L120 470 L190 380 L250 460 L320 410 L400 470 L400 700 L0 700Z" fill="#212345"/>
    <circle cx="190" cy="372" r="34" fill="#ffe7a3" opacity=".16"/><circle cx="190" cy="372" r="18" fill="#ffe7a3" opacity=".22"/>
    <g transform="translate(190 376)"><path d="M0 0 C-8 -6 -18 -6 -24 -3 L-24 7 C-18 4 -8 4 0 10Z" fill="#fff3cf"/><path d="M0 0 C8 -6 18 -6 24 -3 L24 7 C18 4 8 4 0 10Z" fill="#ffe9a8"/>
      <path d="M-20 0 h14 M-20 3 h14 M6 0 h14 M6 3 h14" stroke="#d6b66a" stroke-width=".8"/></g>
    <g fill="none" stroke="#f4f1ea" stroke-width="2.2" stroke-linecap="round" opacity=".85">
      <path d="M70 200 q14 -12 26 0 q12 -12 26 0"/><path d="M96 200 l0 6"/>
      <path d="M128 236 q9 -8 17 0 q8 -8 17 0"/><path d="M145 236 l0 4"/></g>
    <g fill="#fff" opacity=".16"><ellipse cx="80" cy="520" rx="120" ry="18"/><ellipse cx="320" cy="560" rx="140" ry="20"/><ellipse cx="200" cy="610" rx="180" ry="22"/></g>
    <path d="M0 640 Q100 600 200 640 T400 640 L400 700 L0 700Z" fill="#17193a"/>
  </svg>`;
  // 一般模式（不用修仙的名稱）：Lv.1–99，照字數換算；存在這台的 localStorage
  const TOP = REALMS[REALMS.length - 1].hi;
  const lvOf = (n) => Math.max(1, Math.min(99, 1 + Math.floor(n / (TOP / 98))));
  const plain = () => { try { return localStorage.getItem("realmMode") === "lv"; } catch (e) { return false; } };
  function realm(box, R, opts, I) {
    navOn(box, "h");
    const c = R.cfg, est = startOf(c) + R.mastered + R.known, G = gateInfo(I), m = realmOf(est, G.ok);
    const P = plain(), shown = Math.min(est, m.capped ? REALMS.find((r) => r.gate).lo - 1 : est);
    const lad = REALMS.map((r, i) => {
      const fill = i < m.i ? 1 : i === m.i ? m.frac : 0;
      return `<div class="rl-st ${i === m.i ? "cur" : i < m.i ? "done" : ""}" style="--c:${r.c}">
        <span class="rl-nm">${P ? `Lv.${lvOf(r.lo)}` : r.n}</span><span class="rl-bar"><i style="width:${Math.round(fill * 100)}%"></i></span>
        <span class="rl-rg">${i === REALMS.length - 1 ? "GRE 全破" : r.hi.toLocaleString()}</span></div>`;
    }).reverse().join("");
    const capNote = m.capped ? `<div class="rl-gate">⛩️ 字數已經夠了，但要先把<b>托福、雅思字庫</b>每個字都背過或篩成認得，才能突破到化神。${G.ds.map((d) => `${d.k === "toefl" ? "托福" : "雅思"} ${d.done}/${d.total || "?"}`).join("・")}</div>` : "";
    box.innerHTML = `<div class="rl">${SCENE}
      <div class="rl-top"><button class="rl-ret">← 返回</button><button class="gw-x" title="關閉">✕</button></div>
      <div class="rl-hero"><div class="rl-k">${P ? "目前等級" : "目前境界"}</div>
        <div class="rl-big" style="--c:${m.r.c}">${P ? `Lv.${lvOf(shown)}` : `${m.r.n}<small>${m.r.L === 1 ? "" : `${["初期", "中期", "後期"][Math.floor((m.layer - 1) * 3 / m.r.L)]}・${m.layer === m.r.L ? "圓滿" : `第${CN[m.layer]}層`}`}</small>`}</div>
        <div class="rl-say">${m.r.say}</div>
        <div class="rl-cnt"><small>我的單字量</small><b>${est.toLocaleString()}</b><small>字</small></div>
        <div class="rl-sum">${c.hb != null ? "第一次測驗" : "原本"} ${startOf(c).toLocaleString()}　＋　背熟 ${R.mastered.toLocaleString()}　＋　篩字認得 ${R.known.toLocaleString()}</div>
        ${R.totalNew - R.fn > R.mastered ? `<div class="rl-sum2">正在背的還有 ${(R.totalNew - R.fn - R.mastered).toLocaleString()} 字，讀完 5 輪就會加進來</div>` : ""}
        <div class="rl-num">${m.need && !m.capped ? `再 <b>${m.need.toLocaleString()}</b> 字到下一層` : ""}</div>${capNote}</div>
      <div class="rl-lad"><div class="rl-st rl-hide"><span class="rl-nm">${P ? "Lv.99" : "仙界"}</span><span class="rl-bar"></span><span class="rl-rg">？？？</span></div>${lad}</div>
      <div class="rl-foot">${(() => { const L = c.hb != null && window.StoryPick ? StoryPick.list(est) : null; return L ? `<div style="margin-bottom:10px"><button class="rl-go rl-story" data-s="${L.main.k}" style="white-space:normal">📖 適合你的故事：《${L.main.t}》 ▶</button></div>` : ""; })()}${opts.hero ? `<div><button class="rl-go rl-hb">🏆 英雄榜</button></div>` : ""}
        <div style="margin-top:10px"><button class="rl-go rl-test">${c.hb != null ? "🎯 重新測驗" : "🎯 實力測驗（3～5 分鐘估出單字量）"}</button></div>
        <div style="margin-top:10px"><button class="rl-go">📊 學習成長（每天新學、複習、執行率）</button></div>
        <div><button class="rl-mode">${P ? "換成修仙模式（境界名稱）" : "換成一般模式（Lv.1–99）"}</button></div>
        <div class="rl-note">估計單字量＝${c.hb != null ? `第一次實力測驗的起點 ${startOf(c).toLocaleString()}（之後重考只看程度，不會改）` : `原本單字量 ${c.base.toLocaleString()}（做一次實力測驗就會定下來）`}＋已掌握的字 ${R.mastered.toLocaleString()}＋字庫篩字按「認得」的 ${R.known.toLocaleString()}。境界和字數之後還可以調。</div></div></div>`;
    box.querySelector(".gw-x").onclick = close;
    box.querySelector(".rl-ret").onclick = close;
    box.querySelector(".rl-mode").onclick = () => { try { localStorage.setItem("realmMode", P ? "" : "lv"); } catch (e) {} realm(box, R, opts, I); };
    box.querySelector(".rl-test").onclick = () => test(R, opts, G);
    const hb = box.querySelector(".rl-hb"); if (hb) hb.onclick = () => hero(box, R, opts, I);
    heroAuto(R, opts).then(wkpSync);
    const sy = box.querySelector(".rl-story"); if (sy) sy.onclick = async () => { const t = sy.textContent; sy.disabled = true; sy.textContent = "準備中…"; let ok = false; try { ok = await StoryPick.go(sy.dataset.s, () => sy.isConnected); } catch (e) { /* */ } if (!ok) { sy.disabled = false; sy.textContent = t; alert("故事打不開，請檢查網路後再按一次。"); } };
    box.querySelector(".rl-go:not(.rl-test):not(.rl-hb):not(.rl-story)").onclick = () => {
      render(box, R, opts);
      const t = box.querySelector(".gw-top h2");
      if (t) { const b = document.createElement("button"); b.className = "gw-x rl-back"; b.textContent = "← 境界"; b.onclick = () => realm(box, R, opts, I); t.before(b); }
    };
  }

  // 實力測驗（placement.js）：測出來的單字量當起始，扣掉已經算進去的「已掌握」「認得」，存成原本單字量
  async function test(R, opts, G) {
    if (!window.Placement) return alert("實力測驗還沒載入，請重新整理再試一次。");
    // 一定要先用自己的代號登入：第一次的成績記在代號上
    let noAcc = false;
    if (opts.account) { try { noAcc = !(await opts.account()); } catch (e) { noAcc = true; } }
    // STY1_20261227 存檔的內容不變，只是拆出來：選推薦的故事也會先存第一次的成績，但不跳到英雄榜
    let kept = false; const first = !!opts.saveCfg && R.cfg.hb == null, keep = async (est, joining) => {   // joining＝馬上要用暱稱上榜，成績跟著一起送（雲端一分鐘只收一次，先送 start 會把上榜擠掉）
      if (kept) return; kept = true; try {
      const base = Math.max(0, est - R.mastered - R.known);
      // 英雄榜只採計第一次的測驗：第一次存的起點（hb）永遠不改，之後靠系統裡背熟的字往上加
      const hbAt = Date.now();
      const g = (await opts.saveCfg(Object.assign({ base }, R.cfg.hb == null ? { hb: base, hb_at: hbAt } : {}))) || {}, hb1 = g.hb != null ? +g.hb : base, at1 = +g.hb_at || hbAt;   // 存檔裡已經有第一次的（別台剛同步過來）：用那一份
      if (lastCard && lastCard.btn.isConnected) homeCard(lastCard.btn, lastCard.load);
      // 雲端也記下這個代號第一次的起點（只記第一次；不會上榜，要自己按「上榜」才會出現在英雄榜）
      if (R.cfg.hb == null && opts.hero && !joining) Promise.resolve(opts.hero({ act: "start", hb: hb1, hb_at: at1, mastered: R.mastered, known: R.known }))
.catch(() => {});
      if (R.cfg.hb == null) Object.assign(R.cfg, { base, hb: hb1, hb_at: at1 });   // 這一頁也記得已經測過，不會存第二次
      } catch (e) { kept = false; throw e; }
    };
    Placement.open({ gateOk: G && G.ok, first: R.cfg.hb == null, noAcc, login: () => { close(); if (opts.login) opts.login(); }, onKeep: first ? keep : null, onSave: first ? async (est) => {
      await keep(est);
      open(Object.assign({}, opts, { test: false, heroNow: !!opts.hero && !lsGet(heroK(HERO_OFF)) }));   // 拒絕上榜的人不再帶去取名；第一次測完：直接到英雄榜「登錄成績，請取暱稱」
    } : null, onHero: opts.hero ? () => { Placement.close(); hero(box0(), R, opts, null); } : null, onResult: opts.hero ? (est, ui) => heroAfterTest(R, opts, est, ui, first ? keep : null).catch(() => {}) : null });
  }
  // 雲端一直沒回：15 秒當作沒送到，不要讓人卡在框裡
  const heroCall = (opts, q) => Promise.race([Promise.resolve(opts.hero(q)).catch(() => null), new Promise((z) => setTimeout(() => z({ status: 0 }), 15e3))]);
  // NKB1_20261227 測完：沒取過名的人跳框取暱稱上榜；取過的直接上榜；退出過榜單的人不問也不放回去
  async function heroAfterTest(R, opts, est, ui, keep) {
    const a = wkpAcc(); if (!a) return;
    const same = () => { const b = wkpAcc(); return !!b && b.id === a.id && wkpSame(a); }, real = (n) => (n && !AUTO_NICK.test(n) ? n : "");
    if (heroPend()) { await heroSendOff(opts); return; }   // 剛退出、還沒送到：先送完，不放回去
    const down = () => { if (same() && ui.alive()) ui.note("排行榜現在連不上。之後按「🏆 英雄榜」就可以上榜。"); };   // 問不到就不知道他有沒有名字、有沒有退出過：不亂問
    const st = await heroAsk(); if (!st) return down(); if (!same() || st.off || (lsGet(heroK(HERO_OFF)) && !st.nick)) return;
    const top = async (q) => { const x = await heroCall(opts, q); return x && x.status === 200 && !x.noacc ? x.me || {} : null; };
    const t = await top({ act: "top" }); if (!t) return down();
    if (!keep && real(t.nick)) return;   // 重考、天資榜上已經有他：不用做什麼
    let nick = real(st.nick) || real(t.nick);
    if (!nick) { const u = await top({ act: "top", board: "total" }); if (!u) return down(); nick = real(u.nick); }
    if (!same() || !ui.alive()) return;
    const join = async (n, say) => {
      if (keep) { await keep(est, true); ui.saved(); }   // 成績先存好，上榜沒成功也不會不見
      const x = await heroJoin(R, opts, n, say); if (x && x.status === 200) { lsSet(heroK("realmHeroSub"), "1"); homeRank(opts, true); }
      return x;
    };
    if (nick) {
      ui.note("🏆 用「" + nick + "」上天資榜中…");
      let x = null; try { x = await join(nick, () => ui.note("🏆 用「" + nick + "」上天資榜中，大約要等一分鐘…")); } catch (e) {}
      ui.note(x && x.status === 200 ? "🏆 已經用「" + nick + "」登上天資榜" : "還沒登上天資榜，等一下按「🏆 英雄榜」再試一次。"); return;
    }
    heroNameBox(ui.box.closest(".pt-ov"), opts, keep ? "這次的成績會存起來" : "會用你第一次測驗的成績", same, join, ui.note, !!keep);
  }
  // 以前測過、還沒上天資榜、也沒退出過的人：打開首頁時問一次（每台裝置一次）。有跳框回 true
  async function heroOnce(R, opts) {
    const a = wkpAcc(), k = heroK("realmHeroBox"); if (!a || !opts.hero || R.cfg.hb == null || TEST_ID.test(a.id) || lsGet(k) || lsGet(heroK(HERO_OFF)) || lsGet(HERO_OFF) || !wkpIdle()) return false;
    const same = () => { const b = wkpAcc(); return !!b && b.id === a.id && wkpSame(a); }, real = (n) => !!n && !AUTO_NICK.test(n);
    const st = await heroAsk(); if (!st || !same()) return false;
    if (st.off || real(st.nick)) return false;
    for (const q of [{ act: "top" }, { act: "top", board: "total" }]) { const t = await heroCall(opts, q); if (!t || t.status !== 200 || t.noacc || !same()) return false; if (t.me && real(t.me.nick)) { lsSet(k, "1"); return false; } }
    if (!wkpIdle() || lsGet(heroK(HERO_OFF))) return false;
    lsSet(k, "1");
    const note = (t) => { const d = document.createElement("div"); d.textContent = t; d.style.cssText = "position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:9701;box-sizing:border-box;width:max-content;max-width:92vw;padding:12px 16px;border-radius:14px;background:#171a3a;color:#fff;border:2px solid #ffd76a;font-size:16px;line-height:1.5;text-align:center"; document.body.appendChild(d); setTimeout(() => d.remove(), 6000); };
    heroNameBox(document.body, opts, "你測過單字量，還沒上天資榜。取個暱稱就會用那次的成績", same, async (n, say) => {
      const x = await heroJoin(R, opts, n, say); if (x && x.status === 200) { lsSet(heroK("realmHeroSub"), "1"); homeRank(opts, true); } return x;
    }, note, false);
    return true;
  }
  function heroNameBox(host, opts, why, same, join, note, keep) {
    const el = document.createElement("div"); el.className = "nkb";
    el.innerHTML = `<style>.nkb { position:fixed; inset:0; z-index:9700; display:flex; overflow:auto; align-items:flex-start; padding:14px; box-sizing:border-box; background:rgba(8,10,30,.45); } .nkb.up .nkb-c { margin-top:0; }
      .nkb-c { margin:auto auto 0; box-sizing:border-box; width:100%; max-width:420px; padding:18px 18px 14px; border-radius:20px; border:2px solid #ffd76a; background:linear-gradient(180deg,#2b2f5e,#171a3a); color:#fff; text-align:center; box-shadow:0 0 30px rgba(255,215,106,.45); }
      .nkb-c h3 { margin:0 0 6px; font-size:22px; color:#ffd76a; } .nkb-c p { margin:0 0 12px; font-size:15px; line-height:1.6; }
      .nkb-c input { box-sizing:border-box; width:100%; font-size:18px; padding:12px; border-radius:12px; border:0; text-align:center; color:#1d2433; background:#fff; }
      .nkb-m { min-height:22px; font-size:14px; line-height:1.5; margin:6px 0; color:#ffe3a0; } .nkb-c button { width:100%; border:0; border-radius:12px; padding:13px; font:inherit; font-size:18px; font-weight:700; cursor:pointer; background:#ffd76a; color:#3a2a00; } .nkb-c button:disabled { opacity:.6; }
      .nkb-c .nkb-n { margin-top:6px; background:none; color:#fff; font-size:16px; font-weight:400; } .nkb-c .nkb-s { margin:4px 0 0; font-size:13px; opacity:.8; }</style>
      <div class="nkb-c" role="dialog" aria-label="取暱稱上榜"><h3>🏆 取個暱稱上榜</h3><p>${why}。<br>別人只看得到暱稱，看不到帳號。</p>
      <input maxlength="12" placeholder="2～12 個字，不要用真名" enterkeyhint="done"><div class="nkb-m"></div><button class="nkb-y">上榜</button><button class="nkb-n">拒絕上榜</button><p class="nkb-s">拒絕的話，三個榜都不會有你。以後可以到英雄榜再加入。</p></div>`;
    host.appendChild(el);
    const inp = el.querySelector("input"), msg = el.querySelector(".nkb-m"), yes = el.querySelector(".nkb-y"), no = el.querySelector(".nkb-n");
    inp.onfocus = () => el.classList.add("up");   // 手機鍵盤會蓋住下面：打字時移到上面。不移回來，不然按「上榜」的瞬間框會跑掉、按不到
    el.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); if (e.target === no) no.click(); else if (!yes.disabled) yes.click(); } });
    let waiting = false;
    no.onclick = () => {   // 拒絕上榜＝退出榜單：三個榜都不放，也不再問（沒送到的下次打開會再送）
      el.remove(); if (waiting || !same()) return;
      heroLeave(opts).catch(() => {}); wkpSync(); note("好，不會把你放上榜。以後想上榜，按「🏆 英雄榜」取名就可以。");
    };
    yes.onclick = async () => {
      const n = inp.value.trim(); if ([...n].length < 2) { msg.textContent = "暱稱至少 2 個字。"; return; }
      if (/[<>]/.test(n) || AUTO_NICK.test(n)) { msg.textContent = "這個暱稱不能用，請換一個。"; return; }
      if (!same()) { el.remove(); return; }
      yes.disabled = no.disabled = inp.disabled = true; msg.textContent = "上榜中…"; let x = null, kept0 = true;
      try { x = await join(n, () => { msg.textContent = "雲端一分鐘只收一次，會自己送出，可以先關掉這個框。"; no.disabled = false; no.textContent = "關掉"; waiting = true; }); } catch (e) { kept0 = false; }
      yes.disabled = no.disabled = inp.disabled = false; no.textContent = "拒絕上榜"; waiting = false;
      if (x && x.status === 200) { el.remove(); note("🏆 上榜了！按下面的「🏆 英雄榜」看名次。"); wkpSync(true); return; }
      msg.textContent = !kept0 ? "成績存不進去，再按一次。" : x && x.status === 400 ? "這個暱稱不能用，請換一個。" : x && x.status === 401 ? "帳號或密碼不對，請重新登入。" : (keep ? "成績已經存好，" : "") + "只是還沒上榜。請確認有網路，再按一次。";
      if (!el.isConnected) note("還沒登上天資榜，等一下按「🏆 英雄榜」再試一次。");
    };
  }
  const box0 = () => ov && ov.querySelector(".gw");

  /* ---------- 🏆 英雄榜：雲端排行（只顯示暱稱和境界，自己選要不要上榜）----------
     opts.hero(body) → 呼叫雲端 /hero（網站：帶 localStorage 的代號密碼；電腦版：/api/hero 代轉）
     act: top（前 50 名＋自己的名次）、submit（上榜／更新）、leave（退出） */
  const HERO_NICK = "realmHeroNick";
  let heroSent = 0, heroSt = 0;
  const MINP = 30;   // MIN30_20261228 練滿 30 點才上榜（試煉榜看這週、修為榜看累積）；發獎的 worker 也是 30，要改兩邊一起改
  // 英雄榜要自己按「確認」登錄才上榜；登錄過的人之後每次打開會自動更新字數。
  // 預設暱稱「修士＋4 位數」只是輸入框裡的建議（由第一次測驗的時間算出來，不會露出代號）
  const HERO_OFF = "realmHeroOff";
  // NICK_20261227：這三個記號照帳號分開（以前整台共用：換帳號登入會沿用上一個人的暱稱，而且自動上榜）
  const heroK = (k) => { try { const a = JSON.parse(localStorage.getItem("jhvocab-sync") || "null"); return a && a.id ? k + ":" + String(a.id).toLowerCase() : k; } catch (e) { return k; } };
  const defNick = (c) => "修士" + String(1000 + (Math.floor(+c.hb_at || 0) % 9000));
  // 本週（台灣時間週一 00:00 起）新字＋複習：週中途才登榜的人，雲端用這個算這週到今天的字數（2026-12-18 使用者）
  const wkOf = (R) => { try { return weekOf(R); } catch (e) { return {}; } };
  const wkOf0 = (R) => { try { const t = new Date(R.today + "T00:00:00"), mon = new Date(t - ((t.getDay() + 6) % 7) * 864e5), m = `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, "0")}-${String(mon.getDate()).padStart(2, "0")}`;
    const wk = (R.rows || []).filter((r) => r.d >= m); return { week: wk.reduce((a, r) => a + (r.n || 0) + (r.r || 0), 0), week_new: wk.reduce((a, r) => a + (r.n || 0), 0) }; } catch (e) { return {}; } };
  const lsGet = (k) => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
  const lsSet = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} };
  // 修練點（PTS20261221，2026-12-21 使用者）：單字點（新字＋複習，1 字 1 點）＋跟讀、文法、閱讀（R.xp，cnnread ptInfo 算）
  const wordPts = (R) => (R.rows || []).reduce((a, r) => a + (r.n || 0) + (r.r || 0), 0);
  const ptRaw = (R) => wordPts(R) + (R.xp ? +R.xp.tot || 0 : 0);   // 有 0.5 的原數字，只給畫面看；送雲端照舊用整數（EXPT20261226b）
  const practiceOf = (R) => Math.floor(ptRaw(R));   // 試煉榜：新字＋排進今日任務的複習（和「今日學習」那一排同一套）
  // 本週（週一開始）新字＋複習：送給雲端當試煉榜的本週起點，第一次登榜前這週背的字也算（2026-12-18 使用者）
  const wkRaw = (R) => weekOf(R, 1).week || 0;
  const weekOf = (R, raw) => { const t = new Date(R.today + "T00:00:00"), mon = addDays(R.today, -((t.getDay() + 6) % 7)); const w = (R.rows || []).filter((r) => r.d >= mon);
    const xd = (R.xp && R.xp.day) || {}, xw = Object.keys(xd).filter((d) => d >= mon && d <= R.today).reduce((a, d) => a + (+xd[d] || 0), 0);
    const ws = w.reduce((a, r) => a + (r.n || 0) + (r.r || 0), 0) + xw;
    return { week: raw ? ws : Math.floor(ws + 1e-6), week_new: w.reduce((a, r) => a + (r.n || 0), 0) }; };
  // AUH1_20261227 有練習就自動上榜（使用者）。代號是隨機的，跟帳號無關；取過名的人一律用他的名字
  const AUTO_NICK = /^無名修士 [0-9A-Z]{4}$/, TEST_ID = /^(qa\d.*|(mkt)?test(cloud|cnt|er)?\d*|zz+)$/;   // 測試帳號不上榜
  const autoNick = () => "無名修士 " + [...crypto.getRandomValues(new Uint8Array(4))].map((b) => "23456789ABCDEFGHJKMNPQRSTUVWXYZ"[b % 31]).join("");
  // 退出過沒有、自己取的名字：記在 wordshu-prize（照帳號，換手機、換網站都記得）。問不到回 null
  const heroAsk = async (o) => { const a = wkpAcc(); if (!a) return null; try { const r = await wkpPost(a, o || { hero: "ask" }, 6e3); return r && r.ok && typeof r.off === "boolean" ? r : null; } catch (e) { return null; } };
  // 這台的記號 HERO_OFF："2.時間"＝那時按了退出、還沒全部送到（下次再送）、"1"＝退出了
  const heroPend = () => { const m = /^2\.(\d+)$/.exec(lsGet(heroK(HERO_OFF))); return m ? +m[1] : 0; };
  async function heroSendOff(opts) {   // 兩邊都送到才算退出
    const t = heroPend(), k = heroK(HERO_OFF), o = await heroAsk({ hero: "off", ago: Math.max(0, Date.now() - t) }); if (heroPend() !== t) return false;
    if (o && !o.off) { lsSet(k, ""); return false; }   // 按了退出之後，又在別台上榜了：以新的為準
    let x = null; try { x = await opts.hero({ act: "leave" }); } catch (e) {}
    const done = !!(o && x && x.status === 200 && !x.noacc); if (done && heroPend() === t) lsSet(k, "1"); return done;
  }
  async function heroLeave(opts) { lsSet(heroK(HERO_NICK), ""); lsSet(heroK("realmHeroSub"), ""); lsSet(heroK(HERO_OFF), "2." + Date.now()); return heroSendOff(opts); }
  const heroBody = (R, nick, more) => ({ act: "submit", nick, ...wkOf(R), mastered: R.mastered, known: R.known, total: practiceOf(R), words: R.totalNew, practice: practiceOf(R), ...weekOf(R), realm_est: startOf(R.cfg) + R.mastered + R.known, ...(R.cfg.hb != null ? { hb: +R.cfg.hb, hb_at: +R.cfg.hb_at || 0 } : {}), ...more });
  // 自己取名上榜／改名。雲端一分鐘只收一次（剛自動更新過就會撞到）→ 等一下自己再送；中途關掉，名字也已經記在 wordshu-prize，下次打開會送
  async function heroJoin(R, opts, nick, say) {
    const a = wkpAcc();
    if (a) { const f0 = lsGet(heroK(HERO_OFF)), r = await heroAsk({ hero: "on", nick }); if (!r || r.off) return { status: 0 }; const b = wkpAcc(); if (!b || b.id !== a.id || lsGet(heroK(HERO_OFF)) !== f0) return { status: 0 }; }   // 先記下「要上榜」，不然會被當成退出過
    lsSet(heroK(HERO_NICK), nick); lsSet(heroK(HERO_OFF), "");
    for (let i = 0; ; i++) {
      const b = wkpAcc(); if (a && (!b || b.id !== a.id || !wkpSame(a))) return { status: 0 };   // 等的時候換了帳號
      let x = await heroCall(opts, heroBody(R, nick)) || { status: 0 };
      if (lsGet(heroK(HERO_OFF))) { const c = wkpAcc(); if (!a || (c && c.id === a.id)) opts.hero({ act: "leave" }).catch(() => {}); return { status: 0 }; }   // 送的時候剛好退出：拿下來
      if (x && x.status === 400 && x.error === "nick") { lsSet(heroK(HERO_NICK), ""); heroAsk({ hero: "clear", nick }); }   // 這個名字不能用：不要一直重送
      if (!x || x.status !== 429 || i >= 7) return x;
      say("剛剛才更新過，名字一分鐘內會換好…"); await new Promise((z) => setTimeout(z, 10e3)); if (lsGet(heroK(HERO_NICK)) !== nick || lsGet(heroK(HERO_OFF))) return { status: 429 };   // 等的時候又改名、退出：不送舊的
    }
  }
  async function heroAuto(R, opts) {
    if (!opts.hero || Date.now() - heroSent < 60000) return;
    const a = wkpAcc(); if (!a || (opts.account && !opts.account()) || TEST_ID.test(a.id)) return;   // 沒登入：不用問雲端
    const sig = () => lsGet(heroK(HERO_OFF)) + "\n" + lsGet(heroK(HERO_NICK)), s0 = sig();
    const same = () => { const b = wkpAcc(); return !!b && b.id === a.id && wkpSame(a) && sig() === s0; };   // 等的時候換了帳號、按了退出或改名：這次不送
    if (!same()) return;
    heroSent = Date.now(); heroSt = 0;
    try {
      if (heroPend()) { await heroSendOff(opts); return; }   // 上次退出沒送到
      const st = await heroAsk(); if (!same()) return;
      let me = null;   // 雲端上的我：修為榜沒有再看天資榜
      for (const q of [{ act: "top", board: "total" }, { act: "top" }]) { const t = await opts.hero(q); if (!t || t.status !== 200 || t.noacc || !same()) return; if (t.me && t.me.nick) { me = t.me; break; } }
      if (st && st.off) { if (me) await opts.hero({ act: "leave" }); if (same()) lsSet(heroK(HERO_OFF), "1"); return; }   // 退出過：不上榜；別台的舊網頁又放上去的話拿下來
      // 名字：自己取的（換手機也記得）→ 雲端榜上的 → 都沒有才用代號
      let nick = (st && st.nick) || (me && me.nick);
      if (!me) {   // 不在榜上
        if (!st || (practiceOf(R) < MINP && !st.nick)) return;   // 問不到退出過沒有、沒取名又還沒練過：不上榜
        if (!st.nick) {
          if (lsGet(heroK(HERO_OFF))) { await heroAsk({ hero: "off", ago: 1e14 }); return; }   // 這次更新以前在這台按過退出：補記（別台剛上榜的話不會蓋掉）
          if (lsGet(HERO_OFF)) return;   // 12-27 以前整台共用的退出記號：不知道是誰，不自動上榜
          nick = lsGet(heroK(HERO_NICK)) || autoNick();
        }
      }
      if (!same()) return;
      const auto = AUTO_NICK.test(nick);
      lsSet(heroK(HERO_NICK), auto ? "" : nick); lsSet(heroK(HERO_OFF), "");
      const b = heroBody(R, nick, { auto: 1 }); if (auto) { delete b.hb; delete b.hb_at; b.realm_est = R.mastered + R.known; }   // 沒取名的不送實力測驗成績
      const x = await opts.hero(b), c = wkpAcc(); heroSt = (x && x.status) || 0;
      if (!c || c.id !== a.id) return;
      if (lsGet(heroK(HERO_OFF))) { await opts.hero({ act: "leave" }); return; }   // 送的時候剛好按了退出
      if (x && x.status === 400 && x.error === "nick" && lsGet(heroK(HERO_NICK)) === nick) { lsSet(heroK(HERO_NICK), ""); await heroAsk({ hero: "clear", nick }); }   // 名字被管理員刪掉：下次用代號
      return !!(x && x.status === 200);   // WKP1：剛送出新分數
    } catch (e) {}
  }
  // 首頁打開時也同步一次（只更新已經登錄過的人）
  // ---------- PTS2_20261222（2026-12-22 使用者）：各項的天數、練習時間、每天點數、累積線、後台統計 ----------
  const PT_START = "2026-12-21";   // 跟讀、文法從這天開始記日期；之前做過的當作這天一次補進來，累積線最後才會等於總數
  const PTK = [["w", "tw", "📘", "單字", "#36b37e"], ["s", "ts", "🎤", "跟讀", "#f08c00"], ["g", "tg", "📐", "文法", "#7048e8"], ["r", "tr", "📖", "閱讀", "#1c7ed6"], ["e", "te", "📝", "段考", "#e64980"]];   // 段考：EXPT20261226
  function acts(R) {
    const x = R.xp || {}, A = x.act || {}, T = x.tm || {}, B = x.base || {};
    const dw = {}; for (const r of R.rows || []) { const v = (r.n || 0) + (r.r || 0) + (+(A.w || {})[r.d] || 0); if (v > 0) dw[r.d] = v; }   // A.w：大丹爐總複習的點（RVA2_20270102）
    const P = { w: wordPts(R) + (+x.rw || 0), s: +x.spk || 0, g: 2 * (+x.gf || 0) + (+x.gr || 0), r: +x.nq || 0, e: +x.ex || 0 };
    const out = {};
    for (const [k, tk] of PTK) {
      const day = k === "w" ? dw : (A[k] || {}), td = T[tk] || {};
      const ds = [...new Set([...Object.keys(day).filter((d) => day[d] > 0), ...Object.keys(td).filter((d) => td[d] > 0)])].sort();
      out[k] = { p: P[k], t: Object.values(td).reduce((a, v) => a + (+v || 0), 0), days: ds.length, first: ds[0] || "", last: ds[ds.length - 1] || "", day, td, base: k === "w" ? 0 : Math.max(0, +B[k] || 0) };
    }
    return out;
  }
  const hm = (sec) => { sec = +sec || 0; const m = Math.floor(sec / 60); return m < 1 ? (sec > 0 ? "不到 1 分" : "0 分") : m < 60 ? `${m} 分` : `${Math.floor(m / 60)} 小時 ${m % 60} 分`; };
  function cumPts(R) {   // 每天的累積修練點（全部的天；畫圖時再切 7 天／30 天）
    const a = acts(R), rows = R.rows || [], d0 = rows.length ? rows[0].d : R.today;
    const bd = (rows.find((r) => r.d >= PT_START) || rows[rows.length - 1] || {}).d;
    const c = { w: 0, s: 0, g: 0, r: 0, e: 0 };
    for (const k of ["s", "g", "r", "e"]) for (const [d, v] of Object.entries(a[k].day)) if (d < d0) c[k] += +v || 0;   // 比第一天還早的算在第一天
    return rows.map((r) => {
      c.w += +a.w.day[r.d] || 0;
      for (const k of ["s", "g", "r", "e"]) { c[k] += +a[k].day[r.d] || 0; if (r.d === bd) c[k] += a[k].base; }
      return { d: r.d, w: c.w, s: c.s, g: c.g, r: c.r, e: c.e };
    });
  }
  function chartPts(host, R, onPick) {
    const all = cumPts(R), rows = S.range ? all.slice(-S.range) : all, n = rows.length;
    const cw = Math.max(300, host.clientWidth || 320);
    const W = Math.max(cw, n * 10), H = 210, L = 36, Rr = 46, T = 14, B = 22;
    const iw = W - L - Rr, ih = H - T - B, step = iw / Math.max(1, n);
    const shown = PTK.filter(([k]) => !S.hide[k]), max = niceMax(Math.max(10, ...rows.map((r) => Math.max(0, ...shown.map(([k]) => r[k])))));
    const y = (v) => T + ih - (v / max) * ih, cx = (i) => L + i * step + step / 2;
    let g = "", hits = "", lines = "", dots = ""; const labs = [];
    for (let k = 0; k <= 4; k++) {
      const v = (max / 4) * k, yy = y(v);
      g += `<line x1="${L}" x2="${W - Rr}" y1="${yy}" y2="${yy}" stroke="var(--line,#e3e7f0)" stroke-width="1"/><text x="${L - 4}" y="${yy + 3}" text-anchor="end">${Math.round(v).toLocaleString()}</text>`;
    }
    const lab = Math.ceil(n / Math.max(1, Math.floor(iw / 38)));
    rows.forEach((r, i) => {
      if ((i % lab === 0 && (i === n - 1 || n - 1 - i > lab / 2 || lab === 1)) || i === n - 1) g += `<text x="${cx(i)}" y="${H - 6}" text-anchor="middle">${md(r.d)}</text>`;   // 最後一天一定標；太靠近最後一天的就不標，免得疊在一起
      hits += `<rect x="${L + i * step}" y="${T}" width="${step}" height="${ih}" fill="transparent" data-i="${i}" style="cursor:pointer"/>`;
    });
    for (const [k, , , , col] of shown) {
      lines += `<path d="${rows.map((r, i) => `${i ? "L" : "M"}${cx(i)},${y(r[k])}`).join(" ")}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
      if (n) { dots += `<circle cx="${cx(n - 1)}" cy="${y(rows[n - 1][k])}" r="3.5" fill="${col}"/>`; labs.push({ y: y(rows[n - 1][k]) - 6, v: rows[n - 1][k], col }); }
    }
    labs.sort((p, q) => p.y - q.y).forEach((l, i, a) => { if (i && l.y < a[i - 1].y + 12) l.y = a[i - 1].y + 12; dots += `<text x="${cx(n - 1) + 7}" y="${l.y + 9}" text-anchor="start" style="fill:${l.col};font-weight:700">${(Math.round(l.v * 10) / 10).toLocaleString()}</text>`; });   // 最後一天的數字，太近就往下錯開
    const sel = S.sel != null && S.sel < n ? `<rect x="${L + S.sel * step}" y="${T}" width="${step}" height="${ih}" fill="var(--brand,#2f6fde)" opacity=".08"/>` : "";
    S.anim = false;
    host.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${g}${sel}${lines}${dots}${hits}</svg>`;
    if (W > cw) host.scrollLeft = W;
    host.querySelectorAll("rect[data-i]").forEach((el) => { el.onclick = () => onPick(+el.dataset.i, rows); });
    return rows;
  }
  // 後台統計（wordshu-stats worker）：有登入才送，每台每小時最多一次；送代號、密碼（worker 拿去確認是本人，不存）和數字
  const STAT_API = "https://wordshu-stats.s41335.workers.dev/stats";
  let statBusy = false, statFail = 0;
  // HERO_20261225（2026-12-24 使用者「文法大家的點數都是0」）：剛練完文法就記一筆「還沒送」，送的時候不受一小時限制；送成功才清掉，沒送到下次打開再送
  const statGK = () => { try { const a = JSON.parse(localStorage.getItem("jhvocab-sync") || "null"); return a && a.id && a.pw ? "ptstatg:" + SEEN + ":" + String(a.id).toLowerCase() : ""; } catch (e) { return ""; } };
  const statsGram = () => { const k = statGK(); if (k) lsSet(k, Date.now() + "." + Math.random().toString(36).slice(2, 6)); };
  const statsDue = () => { const k = statGK(); return !!(k && lsGet(k)) && !statBusy && Date.now() - (+lsGet(k.replace("ptstatg:", "ptstat:")) || 0) >= STAT_GAP && Date.now() - statFail >= 300e3; };
  const STAT_GAP = 305e3;   // worker 同一個人 5 分鐘內只收一次（太快會回 saved:0，等於沒寫進去）
  async function statsSync(opts, R) {
    if (statBusy) return;
    let a = null; try { a = JSON.parse(localStorage.getItem("jhvocab-sync") || "null"); } catch (e) {}
    if (!a || !a.id || !a.pw) return;
    const K = "ptstat:" + SEEN + ":" + String(a.id).toLowerCase();
    const GK = statGK(), gv = GK ? lsGet(GK) : "";
    if (Date.now() - (+lsGet(K) || 0) < (gv ? STAT_GAP : 3600e3) || Date.now() - statFail < 300e3) return;   // 送成功：1 小時後再送；失敗：5 分鐘後再試
    statBusy = true;
    try {
      if (!R) R = compute(await opts.load());
      const A = acts(R), x = R.xp || {}, cut = addDays(R.today, -59), days = {}, r1 = (v) => Math.round((+v || 0) * 10) / 10;
      const put = (d, i, v) => { if (!v || d < cut || d > R.today) return; const o = (days[d] = days[d] || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); o[i] = r1(o[i] + v); };
      PTK.forEach(([k], i) => { for (const [d, v] of Object.entries(A[k].day)) put(d, i < 4 ? i : 8, +v); for (const [d, v] of Object.entries(A[k].td)) put(d, i < 4 ? 4 + i : 9, +v); });   // 前 8 格照舊，段考放第 9、10 格
      const tot = {};
      for (const [k] of PTK) { const o = A[k]; tot[k] = { p: r1(o.p), t: Math.round(o.t), days: o.days, first: o.first, last: o.last }; }
      Object.assign(tot.w, { n: R.totalNew || 0, rv: R.totalRev || 0 }); tot.s.n = +(x.spkN != null ? x.spkN : x.spk) || 0;   /* SPW1_20261225 */ Object.assign(tot.g, { n: +(x.gfN != null ? x.gfN : x.gf) || 0, mv: +x.mv || 0, rv: +x.gr || 0 }); tot.r.n = +x.nqN || 0; tot.e.n = +x.exN || 0;
      if (!(practiceOf(R) > 0) && !Object.keys(days).length && !Object.values(tot).some((o) => o.p > 0 || o.t > 0)) return;   // LS3_20261227 還沒練過：先不送，不然會佔掉接下來一小時
      let map = {}; try { map = (window.CnnRead && CnnRead.lmStops && CnnRead.lmStops()) || {}; } catch (e) {}   // STOP1_20261227 念到第幾課第幾天（後台「停在哪一課」）
      const r = await fetch(STAT_API, { method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
        body: JSON.stringify({ id: String(a.id).toLowerCase(), pw: a.pw, ver: SEEN, site: location.hostname, today: R.today, pts: practiceOf(R), week: weekOf(R).week || 0, tot, days, map }) });   // pw：worker 拿去跟帳號系統確認是本人（不存），別人不能假冒
      let sv = 1; try { sv = (await r.clone().json()).saved; } catch (e) {}
      if (r.ok && gv && sv === 0) statFail = Date.now();   // 沒寫進去（別台剛送過）：文法點還記著，5 分鐘後再送
      else if (r.ok) { lsSet(K, String(Date.now())); if (gv && lsGet(GK) === gv) lsSet(GK, ""); } else statFail = Date.now();
    } catch (e) { statFail = Date.now(); } finally { statBusy = false; }
  }
  // ABG1_20270102 使用者「練完一組就自動送上榜」：存檔變了、點數真的變多才送（雲端一分鐘只收一次）。規則都走 heroAuto，這裡只決定什麼時候送
  const beatK = (a) => "heroV:" + SEEN + ":" + a.id, beatSet = (a, R) => lsSet(beatK(a), String(practiceOf(R)));
  let beatO = null, beatRaw = null, beatBusy = false, syncing = 0, beatFail = 0, beatNext = 0;
  function heroWatch(opts) { if (!opts || !opts.hero || !opts.raw) return; const on = !!beatO; beatO = opts; if (!on) setInterval(beat, 5000); }
  async function beat() {
    const o = beatO, a = wkpAcc(), box = () => syncing || document.querySelector(".nkb"); if (!a || beatBusy || box() || document.hidden || TEST_ID.test(a.id) || !wkpSame(a)) return;
    const now = Date.now(); if (now - heroSent < 65e3 || now < beatNext || lsGet(heroK(HERO_OFF)) === "1") return;
    const k = a.id + "\n" + o.raw(); if (k === beatRaw) return;
    beatBusy = true;
    try {
      const R = compute(await o.load()), b = wkpAcc(); if (!b || b.id !== a.id || !wkpSame(a) || box() || Date.now() - heroSent < 65e3) return;
      const p = practiceOf(R);
      if (p <= (+lsGet(beatK(a)) || 0)) { beatRaw = k; beatNext = Date.now() + 15e3; return; }
      if (p < MINP && !lsGet(heroK(HERO_NICK))) { beatRaw = k; beatNext = Date.now() + 15e3; return; }   // 還不到上榜的點數：不用問雲端
      if (await heroAuto(R, o)) { beatRaw = k; beatFail = 0; beatSet(a, R); wkpPost(a).catch(() => {}); homeRank(o, true); }   // wkpPost：發獎那邊也記下這週的分數，不跳領獎的框
      else if (heroSt === 400) { beatRaw = k; beatNext = Date.now() + 60e3; }   // 雲端不收（例如比雲端記的少）：有新的練習再試
      else beatNext = Date.now() + Math.min(30, 2 ** beatFail++) * 60e3;
    } catch (e) { beatNext = Date.now() + 60e3; } finally { beatBusy = false; }
  }
  async function heroSync(opts) { wkpOpts = opts.hero ? opts : null; syncing++; try { const I = await opts.load(), R = compute(I); statsSync(opts, R); const asked = await heroOnce(R, opts).catch(() => false), a0 = wkpAcc(), up = asked ? false : await heroAuto(R, opts); if (up && a0) beatSet(a0, R); wkpSync(up); homeRank(opts, up); } catch (e) { wkpSync(); } finally { syncing--; } }
  function hero(box, R, opts, I) {
    if (!box) return;
    navOn(box, "h");
    const c = R.cfg, est = c.hb == null ? null : startOf(c) + R.mastered + R.known;   // 英雄榜的分數：第一次測驗的起點＋背熟的字
    const plainM = plain();
    // 境界名稱：化神要先收服托福雅思（別人的看不到，一律照沒過門檻算；自己的照自己的門檻）
    const label = (e, ok) => { const m = realmOf(e, !!ok); return plainM ? `Lv.${lvOf(Math.min(e, m.capped ? REALMS.find((r) => r.gate).lo - 1 : e))}` : `${m.r.n} ${m.r.L > 1 ? (m.layer === m.r.L ? "圓滿" : ["初期", "中期", "後期"][Math.floor((m.layer - 1) * 3 / m.r.L)]) : ""}`; };
    const myOk = I ? gateInfo(I).ok : false;
    const back = () => (I ? realm(box, R, opts, I) : close());
    box.innerHTML = `<div class="rl hero">${SCENE}
      <div class="rl-top"><button class="gw-x rl-back" title="回境界">${I ? "← 境界" : "←"}</button><h2 class="hr-h">🏆 英雄榜</h2><button class="gw-x" title="關閉">✕</button></div>
      <div class="hr-tip" style="max-width:480px;margin:12px auto -4px;font-size:13px;line-height:1.6;opacity:.9;text-align:center">這週練滿 ${MINP} 點，就會自動上試煉榜；累積滿 ${MINP} 點上修為榜。<br>沒取名的顯示「無名修士」。<br>點自己那一列，可以改名或退出榜單。</div>
      <div class="hr-list hr-3"><div class="rl-note">讀取中…</div></div>
      <div class="hr-me"></div></div>`;
    box.querySelector(".rl-back").onclick = back;
    box.querySelectorAll(".gw-x")[1].onclick = close;
    const list = box.querySelector(".hr-list"), me = box.querySelector(".hr-me");
    const nick0 = (() => { try { return localStorage.getItem(heroK(HERO_NICK)) || (c.hb != null ? defNick(c) : ""); } catch (e) { return ""; } })();
    const esc = (t) => String(t).replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[x]));
    // 三個榜（2026-12-18 使用者）：天資榜（實力測驗＝原本的英雄榜）、修為榜（累積背過的新字）、試煉榜（本週新字＋排進今日任務的複習）
    // 手機一頁三格，每格前三名；點一格放大看整份
    const BOARDS = [   // HB1_20261227 使用者：倒過來放，試煉榜最重要，放最上面
      { k: "week", n: "試煉榜", ic: "⚔️", d: "本週修練點・每週日半夜結算，之後歸零重算", v: (x) => +x.week, sub: () => "" },   // HERO_20261225：雲端的 week_new＝本週總點數，不是新字數，不顯示
      { k: "total", n: "修為榜", ic: "📜", d: "累積修練點（單字、跟讀、文法、閱讀、段考）", v: (x) => +x.total, sub: (x) => (x.realm_est != null ? label(x.realm_est, false) : "") },
      { k: "talent", n: "天資榜", ic: "🔮", d: "實力測驗測出的靈根", v: (x) => +x.est, sub: (x) => rootOf(x.est).n },
    ];
    const got = {};
    let first = null;
    // 我自己在每個榜的數字（2026-12-18 使用者：每個榜都要明顯看到自己的）：本機算，不用等雲端
    const mon = (() => { const t = new Date(R.today + "T00:00:00"); const k = (t.getDay() + 6) % 7; return addDays(R.today, -k); })();
    const wk = (R.rows || []).filter((r) => r.d >= mon);
    const MY = { talent: est, total: practiceOf(R), ...weekOf(R) };
    // 修為榜、試煉榜：名次照雲端的數字排，所以「我」和榜上自己那一列都顯示同一個（雲端和這台取大的；剛練完還沒上傳時這台比較新）
    const isMe = (r, x, k) => !!(r && r.me && r.me.rank === k + 1 && x.nick === r.me.nick);
    const myVal = (b, r) => { if (b.k === "talent" || !r || r.status !== 200 || !r.me || !r.me.rank) return MY[b.k]; const x = (r.list || [])[r.me.rank - 1]; return Math.max(+MY[b.k] || 0, +r.me[b.k] || 0, x && isMe(r, x, r.me.rank - 1) ? +x[b.k] || 0 : 0); };
    const myBar = (b, r) => {
      const v = myVal(b, r), rk = r && r.status === 200 && r.me && r.me.rank, need = b.k === "talent" ? 0 : Math.max(0, MINP - (+v || 0));
      if (b.k === "talent" && v == null) return "";
      const unit = b.k === "talent" ? "字（天資）" : b.k === "total" ? "修練點（累積）" : `修練點（本週，新字 ${MY.week_new.toLocaleString()}）`;
      // 還沒上榜：直接在這一行取暱稱、按「登榜」（2026-12-18 使用者）
      // 登榜成功了，但這個榜雲端還沒開放（修為榜、試煉榜等新的 worker）：不要寫「還沒上榜」（2026-12-18 使用者）
      const subd = !rk && lsGet(heroK("realmHeroSub")) && (!r || r.status !== 200);
      if (subd) return `<div class="hr-my"><div class="hr-my1"><span>👤 我</span><b>${(+v).toLocaleString()}</b><small>${unit}</small><span class="hr-myr">已登榜</span></div><div class="hr-jt" style="font-size:12px;opacity:.75;margin-top:3px">這個榜開放後就會出現你的名次，數字會自動更新</div></div>`;
      const join = rk ? "" : `<div class="hr-join"><span>取暱稱</span><input class="hr-jn" maxlength="12" placeholder="不要用真名" value="${esc(nick0)}"><button class="rl-go hr-jb">登榜</button></div><div class="hr-jt" style="font-size:12px;opacity:.75;margin-top:3px;text-align:right">數字會自動更新，持續較勁</div><div class="hr-jm"></div>`;
      const nk = rk ? r.me.nick : "", ed = rk ? `<div class="hr-ed" hidden><div class="hr-join"><span>暱稱</span><input class="hr-jn" maxlength="12" placeholder="不要用真名" value="${esc(AUTO_NICK.test(nk) ? "" : nk)}"><button class="rl-go hr-jb">改好了</button></div><div class="hr-jm"></div><button class="rl-mode hr-lv" style="margin-top:8px">退出榜單</button></div>` : "";
      if (rk) return `<div class="hr-my hr-can" style="cursor:pointer"><div class="hr-my1"><span>👤 我</span><b>${(+v).toLocaleString()}</b><small>${unit}</small><span class="hr-myr">${need ? `再練 <b>${need}</b> 點就上榜` : `第 <b>${rk}</b> 名`} ✏️</span></div>${ed}</div>`;
      return `<div class="hr-my"><div class="hr-my1"><span>👤 我</span><b>${(+v).toLocaleString()}</b><small>${unit}</small><span class="hr-myr">${need ? `再練 <b>${need}</b> 點就上榜` : "還沒上榜"}</span></div>${join}</div>`;
    };
    async function fetchB(b) {
      let r; try { r = await Promise.race([opts.hero(b.k === "talent" ? { act: "top" } : { act: "top", board: b.k }), new Promise((z) => setTimeout(() => z({ status: 0 }), 12000))]); } catch (e) { r = { status: 0 }; }   // GM1225
      if (b.k !== "talent" && r && r.status === 200 && r.board !== b.k) r = { status: 404 };   // 雲端還沒改：回的是舊榜
      if (r && (r.status === 404 || r.status === 400 && r.error === "act")) r = { status: 404 };
      if (b.k === "talent" && r && r.status === 200) {
        const L = r.list || [], hid = (n) => L.slice(0, n).filter((x) => AUTO_NICK.test(x.nick)).length, m = r.me;
        r = Object.assign({}, r, { list: L.filter((x) => !AUTO_NICK.test(x.nick)), me: m && !AUTO_NICK.test(m.nick) ? Object.assign({}, m, { rank: m.rank - hid(m.rank - 1) }) : null });
      }
      if (b.k !== "talent" && r && r.status === 200) r = Object.assign({}, r, { list: (r.list || []).filter((x) => +x[b.k] >= MINP) });   // 名單照分數排，去掉後面的不會動到名次
      got[b.k] = r; return r;
    }
    const cloudEst = () => { const r = got.talent, m = r && r.status === 200 && r.me, x = m && m.rank ? (r.list || [])[m.rank - 1] : null; return x && x.nick === m.nick && +x.est > 0 ? +x.est : null; };
    const row = (b, r, x, k) => `<li class="${r.me && r.me.rank === k + 1 ? "me" : ""}"><span class="hr-r">${k < 3 ? ["🥇", "🥈", "🥉"][k] : k + 1}</span><span class="hr-n">${esc(x.nick)}</span>
          <span class="hr-l">${esc(b.sub(x) || "")}</span><span class="hr-e">${(isMe(r, x, k) && b.k !== "talent" ? myVal(b, r) : b.v(x)).toLocaleString()}</span></li>`;
    function cardHtml(b) {
      const r = got[b.k];
      const untested = b.k === "talent" && est == null && cloudEst() == null;
      let body;
      if (!r) body = `<div class="rl-note">讀取中…</div>`;
      else if (r.status === 404) body = `<div class="hr-s2">🏗️ 即將開放</div>`;
      else if (r.status !== 200) body = `<div class="hr-s2">連不上，等一下再試</div>`;
      else { const L = (r.list || []).slice(0, 3); body = L.length ? `<ol class="hr-ol">${L.map((x, k) => row(b, r, x, k)).join("")}</ol>` : `<div class="hr-s2">還沒有人上榜，第一名就是你！</div>`; }
      const meLine = myBar(b, r);
      const last = b.k === "week" && r && r.last && r.last.length ? `<div class="hr-last">上週：${r.last.map((x, k) => `${["🥇", "🥈", "🥉"][k]} ${esc(x.nick)}`).join("　")}</div>` : "";
      return `<div class="hr-b" data-b="${b.k}"><div class="hr-bh"><b>${b.ic} ${b.n}</b><small>${b.d}</small><span class="hr-more">${r && r.status === 200 && (r.list || []).length > 3 ? "看全部 ›" : ""}</span></div>
        ${b.k === "week" ? `<div class="hr-wkp">${wkpCard()}</div>` : ""}${last}${body}${meLine}
        ${untested ? `<button class="rl-go hr-test">🔮 進入測靈石</button><div class="hr-tdesc">觸摸測靈石，測出你的天資</div>` : ""}</div>`;
    }
    function paint3() { list.innerHTML = BOARDS.map(cardHtml).join(""); bind3(); bindJoin(); const wp = list.querySelector(".hr-wkp"); if (wp) wkpBind(wp); }
    const leave = async (b) => { if (!confirm("確定要退出榜單？退出後三個榜都看不到你，也不會自動再上榜。想回來，隨時可以再取名登榜。")) return; b.disabled = true; b.textContent = "退出中…"; if (!await heroLeave(opts)) { b.disabled = false; b.textContent = "還沒退出，請確認有網路再按一次"; return; } load(); };
    function bindJoin() {
      list.querySelectorAll(".hr-can").forEach((m) => {   // 點自己那一列（榜上那列或「我」）→ 打開改名、退出
        const open = (e) => { e.stopPropagation(); if (e.target.closest(".hr-ed")) return; const d = m.querySelector(".hr-ed"); d.hidden = !d.hidden; if (!d.hidden) d.querySelector(".hr-jn").focus(); };
        m.onclick = open; const li = m.closest(".hr-b").querySelector("li.me"); if (li && !li.onclick) { li.style.cursor = "pointer"; li.onclick = open; }
        m.querySelector(".hr-lv").onclick = (e) => { e.stopPropagation(); leave(e.currentTarget); };
      });
      list.querySelectorAll(".hr-jb").forEach((bt) => {
        bt.onclick = async (e) => {
          e.stopPropagation();
          const box2 = bt.closest(".hr-my"), nick = box2.querySelector(".hr-jn").value.trim(), m = box2.querySelector(".hr-jm");
          const a = first || got.total || got.week;
          if (a && a.noacc) { m.textContent = "要先建立帳號才能登榜。"; if (window.Sync && Sync.openLogin) Sync.openLogin(); else if (opts.login) opts.login(); return; }
          if (nick.length < 2) { m.textContent = "暱稱至少 2 個字。"; return; }
          bt.disabled = true; m.textContent = "上傳中…";
          const x = await heroJoin(R, opts, nick, (t) => { m.textContent = t; });
          bt.disabled = false;
          if (x && x.status === 200) { lsSet(heroK("realmHeroSub"), "1"); wkpSync(true); return load(); }
          m.textContent = x && x.status === 404 ? "這個榜還沒開放，開放後再按一次。" : x && x.status === 401 ? "代號或密碼不對，請重新登入。"
            : x && x.status === 429 ? "太頻繁了，等一下再試。" : x && x.status === 400 ? (c.hb == null ? "雲端還沒開放沒測過的人登榜，等修為榜開放後再按一次。" : `資料不對：${x.error || ""}`) : "上傳失敗，等一下再試。";
        };
      });
    }
    function bind3() {
      list.querySelectorAll(".hr-b").forEach((el) => {
        el.onclick = (e) => {
          if (e.target.closest(".hr-join")) return;
          if (e.target.closest(".hr-test")) { close(); open(Object.assign({}, opts, { test: true })); return; }
          const b = BOARDS.find((x) => x.k === el.dataset.b), r = got[b.k];
          if (!r || r.status !== 200 || !(r.list || []).length) return;
          list.innerHTML = `<div class="hr-b hr-full"><div class="hr-bh"><div class="hr-bkr"><button class="hr-bk">‹ 看三個榜</button></div><b>${b.ic} ${b.n}</b><small>${b.d}</small></div>
            ${myBar(b, r)}<ol class="hr-ol">${r.list.map((x, k) => row(b, r, x, k)).join("")}</ol>${r.list.length > 8 ? myBar(b, r) : ""}</div>`;
          list.querySelector(".hr-bk").onclick = paint3; bindJoin();
        };
      });
    }
    let tried = false;
    async function load() {
      paint3();
      await Promise.all(BOARDS.map((b) => fetchB(b).then(paint3)));
      first = got.talent;
      if (!tried && got.total && got.total.status === 200 && !BOARDS.some((b) => got[b.k].me)) { tried = true; if (await heroAuto(R, opts) && box.contains(list)) { wkpSync(true); homeRank(opts, true); return load(); } }   // 還沒上榜：現在就放上去
      if (opts.heroBoard) { const el = list.querySelector(`.hr-b[data-b="${opts.heroBoard}"]`); opts = Object.assign({}, opts, { heroBoard: null }); if (el) el.click(); }   // 從上面「字」進來：直接展開修為榜（還沒開放就停在三格）
      paintMe(first && first.status === 200 ? first : null);
    }
    function paintMe(r) {
      const mine = r && r.me;
      const nt = r && r.noacc, on = BOARDS.map((b) => (got[b.k] || {}).me).find((m) => m && m.nick);   // 在任何一個榜上
      me.innerHTML = `<div class="hr-card">
        ${est == null && cloudEst() != null ? `<div>我的天資榜成績：<b>${rootOf(cloudEst()).n}</b>・${cloudEst().toLocaleString()} 字・目前第 <b>${mine.rank}</b> 名</div>
        <div class="rl-note" style="margin:4px 0 0">這是雲端記著的實力測驗成績，不用重考。</div>`
          : est == null ? `<div>還沒做過實力測驗，天資榜上不去，但修為榜和試煉榜一樣可以上。</div>`
          : `<div>我的天資榜成績：<b>${rootOf(est).n}</b>・${est.toLocaleString()} 字${mine ? `・目前第 <b>${mine.rank}</b> 名` : ""}</div>
        <div class="rl-note" style="margin:4px 0 0">＝第一次實力測驗的起點（${new Date(+c.hb_at || 0).toLocaleDateString()}）＋之後在系統裡背熟、認得的字。重考只是看看程度，不會改起點，也不會改英雄榜。</div>`}
        ${nt ? `<div class="rl-note">要先登入才能上榜（只會顯示暱稱）。回到首頁，按「☁️ 建立帳號/登入帳號」。${/* LK4_20261227 */""}</div>` : `
        ${on ? `<div class="hr-open"><button class="rl-mode hr-show">改暱稱</button> <button class="rl-mode hr-leave">退出榜單</button></div>` : ""}
        <div class="hr-ask" hidden>
          <div class="hr-form"><span class="hr-q">${on ? "新的暱稱" : "登錄成績，請取暱稱"}</span><input class="hr-nick" maxlength="12" placeholder="2～12 字，不要用真名" value="${esc(on ? (AUTO_NICK.test(on.nick) ? "" : on.nick) : nick0)}">
          <button class="rl-go hr-sub">確認</button></div></div>
        <div class="rl-note hr-msg">${on ? "成績不用自己按：每次打開境界頁會自動更新。" : ""}英雄榜只顯示暱稱、境界和字數，不會顯示代號或真名。</div>`}</div>`;
      const sh = me.querySelector(".hr-show");
      if (sh) sh.onclick = () => { me.querySelector(".hr-ask").hidden = false; me.querySelector(".hr-open").hidden = true; const n = me.querySelector(".hr-nick"); n.focus(); n.select(); };
      const sb = me.querySelector(".hr-sub");
      if (sb) sb.onclick = async () => {
        const nick = me.querySelector(".hr-nick").value.trim(), msg = me.querySelector(".hr-msg");
        if (nick.length < 2) { msg.textContent = "暱稱至少 2 個字。"; return; }
        sb.disabled = true; msg.textContent = "上傳中…";
        const x = await heroJoin(R, opts, nick, (t) => { msg.textContent = t; });
        sb.disabled = false;
        if (x && x.status === 200) { wkpSync(true); return load(); }
        msg.textContent = x && x.status === 404 ? "英雄榜還沒開放，開放後再按一次。" : x && x.status === 401 ? "代號或密碼不對，請回首頁重新登入。"
          : x && x.status === 429 ? "太頻繁了，等一下再試。" : x && x.status === 400 ? `資料不對：${x.error || ""}` : "上傳失敗，等一下再試。";
      };
      const lv = me.querySelector(".hr-leave");
      if (lv) lv.onclick = () => leave(lv);
    }
    load();
  }

  let ov = null;
  // 手機的「上一頁」：先關掉這一頁（境界／學習成長），回到原本在練習的畫面，不要跳出去（2026-12-15 使用者）
  let ovHist = false, popEv = null, skipPop = false;
  function gwPop(e) {
    if (e && e === popEv) return true;
    if (window.Arcade && Arcade.pop && Arcade.pop(e)) return true;   // RVA1_20270102 總複習的丹爐蓋在這一頁上面：上一頁只關丹爐
    { const q = ovHist && ov && ov.querySelector(".ra-dlg"); if (q && e && e.state && e.state.gwov) { popEv = e; return true; }   /* 丹爐自己關掉時的「上一頁」晚到（慢的手機）：不是使用者按的，小視窗留著 */ if (q) { q.remove(); popEv = e; try { history.pushState({ gwov: 1 }, ""); } catch (x) { ovHist = false; } return true; } }   // 上一頁先關總複習的小視窗，留在生字表
    if (skipPop) { skipPop = false; popEv = e; return true; }          // close() 自己按的上一頁
    if (ovHist) { ovHist = false; popEv = e; if (window.Placement && Placement.close) Placement.close(); close(true); return true; }   // LK2_20261227 實力測驗蓋在上面：一起關
    if (e && e.state && e.state.gwov) { popEv = e; history.back(); return true; }   // 按「下一頁」回到已經關掉的這一頁：不要
    return false;
  }
  window.GrowthPop = gwPop;
  window.addEventListener("popstate", gwPop);
  function close(noHist) {
    if (ov && ovHist && noHist !== true && noHist !== "keep") { ovHist = false; skipPop = true; try { history.back(); } catch (e) { skipPop = false; } }
    wtHush(); wtL = null;
    if (ov) { ov.remove(); ov = null; document.removeEventListener("keydown", onKey); if (lastBtn) refresh(lastBtn.btn, lastBtn.load); if (lastRealm) realmBadge(lastRealm.btn, lastRealm.load); if (lastCard && lastCard.btn.isConnected) homeCard(lastCard.btn, lastCard.load); } }
  // 頂端的境界按鈕：直接寫出單字量和境界，例如「14,250 字・元嬰」
  let lastRealm = null, rbTimer = 0, lastCard = null;
  const rbBtns = new Set();   // FIX20261222：每一顆單字量按鈕都要更新（以前只更新最後叫的那顆）
  // 首頁最上面那張大卡：還沒做過實力測驗＝測驗入口；做過以後＝我的單字量和境界（點了打開境界頁）
  // HM2_20261227（使用者：「我的單字量多少 修練點多少 試煉點多少 試煉點排名第幾 這樣」）單字術首頁的四個數字
  // 沒登榜的人也看得到自己排第幾：拿試煉榜的名單在這台算，不會把他的名字送上去
  let rankAt = 0, rankR = null, rankTried = false;
  function myRank(wk) {   // 每次畫的時候用當下的點數算，不記舊的名次
    const r = rankR, L = ((r && r.list) || []).filter((x) => +x.week >= MINP), me = r && r.me && r.me.rank;
    const low = (n) => (n < MINP ? { wk: n, t: `再 ${MINP - Math.floor(n)} 點` } : null);
    if (!r) return { wk, t: rankTried ? "－" : "…" };   // －：沒網路
    if (me) { const x = L[me - 1]; const o = { wk: Math.max(wk, +r.me.week || 0, x && x.nick === r.me.nick ? +x.week || 0 : 0), t: `第 ${me} 名` }; return low(o.wk) || o; }
    if (low(wk)) return low(wk);
    const k = L.filter((x) => +x.week > wk).length;
    return { wk, t: !wk ? "－" : k === L.length && k >= 50 ? `${k} 名外` : `第 ${k + 1} 名` };
  }
  function home4(el, R) {
    const pts = practiceOf(R), known = R.mastered + R.known, tested = R.cfg.hb != null;
    if (!tested && !pts && !known && !R.uniq) return false;   // 還沒有紀錄的人：照舊是「實力測驗」
    const f = (n) => Math.floor(n).toLocaleString(), m = myRank(weekOf(R).week), box = (k, v, c) => `<span class="h4-b${c || ""}"><small>${k}</small><b>${v}</b></span>`;
    el.dataset.hb = "1"; el.classList.add("pt-done", "h4");
    el.innerHTML = `<span class="h4-g">${box("單字量", f(R.uniq))}${box("修練點", f(pts))}${box("本週試煉點", f(m.wk))}${box("試煉榜排名 ›", m.t, " h4-r")}</span><span class="pt-retake" role="button"${tested ? ' title="重考只看程度，不會改起點和英雄榜"' : ""}>🎯 ${tested ? "重新測驗" : "實力測驗"}</span>`;
    return true;
  }
  async function homeRank(opts, up) {   // up：剛送出新分數，名次要重問
    const c = lastCard; if (!c || !c.btn.dataset.h4 || !c.btn.isConnected || !opts.hero) return;
    if (up || !rankR || Date.now() - rankAt > 60e3) {
      let r; try { r = await Promise.race([opts.hero({ act: "top", board: "week" }), new Promise((z) => setTimeout(() => z(null), 12000))]); } catch (e) { r = null; }
      if (r && r.status === 200 && r.board === "week" && Array.isArray(r.list)) { rankR = r; rankAt = Date.now(); }
    }
    rankTried = true;
    if (lastCard && lastCard.btn.isConnected) homeCard(lastCard.btn, lastCard.load);
  }
  async function homeCard(el, load) {
    if (!el) return;
    css(); lastCard = { btn: el, load };
    try {
      const I = await load(), R = compute(I);
      if (el.dataset.h4 && home4(el, R)) return;   // HM2_20261227 單字術首頁：四格數字
      if (R.cfg.hb == null) { el.dataset.hb = ""; return; }   // 維持原本的「實力測驗」
      const est = startOf(R.cfg) + R.mastered + R.known, m = realmOf(est, gateInfo(I).ok);
      const ph = m.r.L > 1 ? (m.layer === m.r.L ? "圓滿" : `${["初期", "中期", "後期"][Math.floor((m.layer - 1) * 3 / m.r.L)]}・第${CN[m.layer]}層`) : "";
      el.dataset.hb = "1";
      el.classList.add("pt-done");
      el.style.setProperty("--c", m.r.c);
      el.innerHTML = `<div class="pt-wrap"><div class="pt-main"><h3>🏔️ 我的單字量 <b class="pt-num">${est.toLocaleString()}</b> 字</h3>
        <p><b class="pt-realm">${plain() ? `Lv.${lvOf(Math.min(est, m.capped ? REALMS.find((r) => r.gate).lo - 1 : est))}` : `${m.r.n} ${ph}`}</b>　點開看修為境界、英雄榜</p>
        ${m.need && !m.capped ? (() => { const per = (m.r.hi - m.r.lo) / m.r.L, f = Math.max(0, Math.min(1, 1 - m.need / per));
          return `<div class="pt-xp"><div class="pt-xp-bar"><i style="width:${Math.round(f * 100)}%"></i></div><small>修為進度：再背 <b>${m.need.toLocaleString()}</b> 個字，突破到下一層</small></div>`; })() : ""}</div>
        <span class="pt-retake" role="button" title="重考只看程度，不會改起點和英雄榜">🎯 重新測驗</span></div>`;
    } catch (e) {}
  }

  /* ---------- 突破（2026-12-14 使用者）：單字量升一小層＝短短恭喜；升大境界＝小典禮 ---------- */
  const SEEN = ((document.querySelector("script[data-ver]") || {}).dataset || {}).ver || "jhvocab";
  function bell(big) {
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)(), t0 = ac.currentTime;
      const notes = big ? [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [1319, 0.5]] : [[1319, 0], [1760, 0.09]];
      for (const [f, at] of notes) {
        const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(0.12, t0 + at + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t0 + at + (big ? 1.6 : 1.1));
        o.connect(g); g.connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + 1.8);
      }
      if (big) {   // 雷聲：一小段雜音
        const n = ac.createBuffer(1, ac.sampleRate * 0.9, ac.sampleRate), d = n.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.5);
        const b = ac.createBufferSource(), g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 700; g.gain.value = 0.5;
        b.buffer = n; b.connect(lp); lp.connect(g); g.connect(ac.destination); b.start(t0);
      }
      setTimeout(() => ac.close(), 2500);
    } catch (e) { /* */ }
  }
  const phOf = (m) => m.r.L > 1 ? (m.layer === m.r.L ? "圓滿" : `第${CN[m.layer]}層`) : "";
  function celebrate(m, big, reward) {
    css();
    const old = document.getElementById("rlUp"); if (old) old.remove();
    const el = document.createElement("div");
    el.id = "rlUp"; el.className = big ? "rl-up big" : "rl-up";
    el.style.setProperty("--c", m.r.c);
    const title = big ? `恭喜突破${m.r.n}期！` : `突破！${m.r.n}${phOf(m)}`;
    el.innerHTML = big
      ? `<div class="rl-up-sky"></div><svg class="rl-up-bolt" viewBox="0 0 60 200" aria-hidden="true"><path d="M34 0 L12 92 L30 92 L18 200 L50 72 L32 72 L46 0Z"/></svg>
         <div class="rl-up-card"><div class="rl-up-aura"><span>✨</span></div><h2>${title}</h2><p>${m.r.say}</p>${reward ? `<p class="rl-up-gift">🎁 ${reward}</p>` : ""}
         <div class="rl-up-btns"><button class="btn" data-k="share">📸 分享</button><button class="btn primary" data-k="ok">繼續</button></div></div>`
      : `<div class="rl-up-flash"></div><div class="rl-up-pill"><span class="rl-up-ring"></span><b>${title}</b>${reward ? `<small>${reward}</small>` : ""}</div>`;
    document.body.appendChild(el);
    bell(big);
    const close = () => el.remove();
    if (!big) { el.onclick = close; setTimeout(close, 2400); return; }
    el.querySelector('[data-k="ok"]').onclick = close;
    el.querySelector('[data-k="share"]').onclick = async () => {
      const text = `我在單字王突破到「${m.r.n}期」了！${m.r.say}`;
      try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); alert("已經複製好了，可以貼給朋友！（也可以直接截圖這個畫面）"); } } catch (e) { /* */ }
    };
  }
  // ---------- WKP2_20261227 試煉榜每週發獎（使用者：前三名靈石＋抽一樣珍稀的，只有第 1 名可能抽到秘笈殘頁；其他上榜的人 1,000 金幣）----------
  // 分數和名次由我們自己的 worker（wordshu-prize）向雲端查，這裡只負責問和領。
  // PIECE6_20270101：殘頁改成殘片；前兩名加送一個隨機碎片（p.f），寫在 s['wkf'+週]，御時碎片寫 CnnRead.ysAdd，秘笈殘片寫 Manual.award('f:'+週)
  // 金幣寫進 coinx 帳本 d.wkp[週]；靈石、裝備、紅豆丹碎片寫進 s['wkp'+週]（像一台自己的裝置：ls、pz、rbd），game.js credit() 照原本的方法發。
  // 用「週」當名字：同一週寫幾次、幾台都領，合併後只有一份（sync.js mergeCoinx 取大的）。抽中什麼由雲端抽一次並記住，重開、換手機都不會重抽
  const WKP_API = "https://wordshu-prize.s41335.workers.dev/prize", WKP_ON = SEEN === "jhvocab-game";   // 一般版沒有金幣、道具：只送分數，獎到單字術領
  const wkpAcc = () => { try { const a = JSON.parse(localStorage.getItem("jhvocab-sync") || "null"); return a && a.id && a.pw ? { id: String(a.id).toLowerCase(), pw: a.pw } : null; } catch (e) { return null; } };
  const wkpBook = () => { try { return JSON.parse(localStorage.getItem("jhvocab-game:coinx") || "null") || {}; } catch (e) { return null; } };
  const wkpKeys = (p, i) => { const o = (p.opts || [])[i]; return (o && o.keys) || []; };
  const wkpS = (wk) => { const x = wkpBook(); return ((x && x.s) || {})["wkp" + wk] || {}; };
  const wkpPage = (p, i) => /^page:/.test(wkpKeys(p, i)[0] || "");   // 這一樣是秘笈殘頁
  const wkpOld = (p) => (p.opts || []).some((o) => o.keys[0] === "page:1");   // 2026-W52 發的獎：整頁，照舊給
  const wkpNx = (p) => { const M = wkpMan(); return M && wkpOld(p) ? M.draw(true) : ""; };   // NPB1_20270101 寶鼎不再給秘笈（使用者 1/1）：只有 W52 的舊獎還抽得到；送空的，worker 就會跳過那一類
  const wkpMan = () => { const M = window.Manual; return M && M.award ? M : null; };
  const wkpDone = (p) => {   // 這一週的獎是不是都在存檔裡了
    const x = wkpBook(); if (!x) return true;   // 存檔讀不懂：不動它
    if (+p.coins > (+((x.d || {}).wkp || {})[p.wk] || 0)) return false;
    const o = wkpS(p.wk); if (+p.ls > (+o.ls || 0)) return false;
    if (p.f && !wkfGot(p)) return false;
    return !(p.opts || []).length || !!((o.pz || []).length || o.rbd > 0 || (wkpMan() && wkpMan().awarded(p.wk)));
  };
  // 前兩名加送的隨機碎片（使用者 12-29「前2名加值送一個隨機碎片」「不不 全都要」「御時碎片 反而更需要」）：抽哪一種由雲端決定並記住
  const WKF = { ys: ["⏳", "御時碎片"], xf: ["✨", "仙界碎片"], zf: ["📜", "字訣碎片"], xt: ["⛏️", "玄鐵碎片"], rbd: ["🔴", "紅豆丹碎片"], pc: ["📖", "秘笈殘片"] };
  const wkfYs = () => (window.CnnRead && CnnRead.ysAdd ? CnnRead : null);
  const wkfGot = (p) => p.f === "ys" ? !wkfYs() || wkfYs().ysGot("w" + p.wk) : p.f === "pc" ? !wkpMan() || wkpMan().awarded("f:" + p.wk) : !WKF[p.f] || (+(((wkpBook() || {}).s || {})["wkf" + p.wk] || {})[p.f] || 0) > 0;
  const wkfNo = () => { const L = []; try { const y = wkfYs() && CnnRead.yushi(); if (!y || y.frag >= y.tot) L.push("ys"); } catch (e) { L.push("ys"); } const M = wkpMan(); if (!M || !M.pieceTxt || M.full() || M.info().done) L.push("pc"); return L; };   // 這個人已經用不到的：不抽
  const wkpSame = (a) => !window.Sync || String(Sync.id || "").toLowerCase() === a.id;   // 這一頁手上的存檔是不是這個代號的
  const wkpPost = async (a, o, ms) => { const ab = window.AbortController ? new AbortController() : null, tm = ab && setTimeout(() => ab.abort(), ms || 15e3);   // 網路卡住：15 秒就放棄，畫面不會關不掉
    try { const r = await fetch(WKP_API, { method: "POST", signal: ab ? ab.signal : undefined, headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ id: a.id, pw: a.pw }, o || {})) }); return r.ok ? await r.json() : null; } finally { clearTimeout(tm); } };
  let wkpBusy = false, wkpAt = 0, wkpList = [], wkpWho = "", wkpLater = false, wkpAgain = false;
  async function wkpSync(force) {   // 記下這週的分數，順便問有沒有還沒領的獎
    const a = wkpAcc(); if (!a || !wkpSame(a)) return;
    if (wkpBusy) { if (force) wkpAgain = true; return; }
    if (!force && Date.now() - wkpAt < 60e3) { wkpShow(); return; }
    wkpBusy = true; wkpAt = Date.now();
    try {
      const r = await wkpPost(a), b = wkpAcc();
      if (!r || !r.ok || !b || b.id !== a.id || !wkpSame(a) || !WKP_ON) return;   // 等的時候換了帳號：不算
      const list = (r.prizes || []).filter((p) => p && /^\d{4}-W\d\d$/.test(p.wk) && (+p.coins > 0 || +p.ls > 0));
      const had = list.filter((p) => wkpBook() && wkpDone(p)).map((p) => p.wk).filter((w) => !lsGet("wkpgot:" + a.id + ":" + w));
      if (had.length) wkpPost(a, { got: had }).then((x) => { if (x && x.ok) had.forEach((w) => lsSet("wkpgot:" + a.id + ":" + w, "1")); }).catch(() => {});   // 金幣已經在存檔裡：跟雲端說一聲（只做紀錄）
      wkpWho = a.id; wkpList = list.filter((p) => !wkpDone(p));
      wkpShow();
    } catch (e) { /* 沒網路：下次打開再問 */ } finally { wkpBusy = false; if (wkpAgain) { wkpAgain = false; wkpSync(true); } }
  }
  const wkpMine = () => { const a = wkpAcc(); return WKP_ON && a && a.id === wkpWho && wkpSame(a) ? wkpList.filter((p) => !wkpDone(p) && !(p.pick != null && wkpPage(p, p.pick) && !wkpMan())) : []; };
  // 已經有的裝備（這個帳號的存檔，加上抽到了、遊戲還沒收進去的）：不會再抽到（使用者「拿到之後往下去換」）
  const wkpHave = (p) => {
    let r = {}; try { r = (JSON.parse(localStorage.getItem("jhvocab-game:rpg") || "null") || {}); } catch (e) { /* */ } r = r.v && r.v.owned ? r.v : r;
    const own = new Set(r.owned || []); for (const [d, o] of Object.entries((wkpBook() || {}).s || {})) for (const k of ((o || {}).pz || []).slice((r.pzx || {})[d] || 0)) if (/^gear:/.test(k)) own.add(k.slice(5));
    return (p.opts || []).map((o) => o.keys[0]).filter((k) => /^gear:/.test(k) && own.has(k.slice(5))).map((k) => k.slice(5));
  };
  // 每一樣實際的機率（和 worker 的 odds 同一套，要改兩邊一起改）
  function wkpOdds(opts, skip) {
    const out = o => skip.has(o.keys[0]) || (o.g === 2 && skip.has('page')), W = [0, 0, 0], L = [0, 0, 0];
    opts.forEach(o => { W[o.g] += +o.w || 0; if (!out(o)) L[o.g] += +o.w || 0; });
    if (!L[2] && W[2]) { W[0] += W[2] / 2; W[1] += W[2] / 2; }
    if (!L[0]) W[1] += W[0];
    return opts.map(o => (out(o) || !L[o.g] ? 0 : (+o.w || 0) / L[o.g] * W[o.g]));
  }
  // 領一週的獎（前三名先抽）。回：1 領到、0 沒領到（之後可以再領，抽中的不會變）
  async function wkpTake(p) {
    const a = wkpAcc(); if (!a || a.id !== wkpWho || !wkpSame(a)) return 0;
    if ((p.opts || []).length) {   // 先讓雲端抽好、記住，再寫進存檔
      if (p.pick == null) {
        let r = null; try { r = await wkpPost(a, { draw: { wk: p.wk, x: wkpNx(p), have: wkpHave(p), no: wkfNo() } }); } catch (e) {}
        if (!r || !r.ok || r.pick == null) return 0; p.pick = +r.pick; p.x = r.x || ""; p.f = r.f || "";
      }
      const b = wkpAcc(); if (!b || b.id !== a.id || !wkpSame(a)) return 0;   // 等的時候換了帳號
    }
    const x = wkpBook(); if (!x) return 0;
    if (wkpDone(p)) return 1;   // 別的分頁剛領了
    const gk = wkpKeys(p, p.pick)[0] || ""; p.dup = /^gear:/.test(gk) && wkpHave(p).includes(gk.slice(5)) ? "你已經有一件了，這件放在「📦 重複的獎品」" : "";   // 抽好了還沒領，中間自己買了同一件
    if (+p.coins > 0) { x.d = x.d || {}; const m = (x.d.wkp = x.d.wkp || {}); m[p.wk] = Math.max(+m[p.wk] || 0, +p.coins); }
    if (+p.ls > 0 || (p.opts || []).length) {
      x.d = x.d || {}; x.s = x.s || {}; const o = (x.s["wkp" + p.wk] = x.s["wkp" + p.wk] || {});
      if (+p.ls > (+o.ls || 0)) o.ls = +p.ls;
      if (!(o.pz || []).length && !o.rbd && !wkpPage(p, p.pick)) for (const k of wkpKeys(p, p.pick)) { if (/^rbd:\d+$/.test(k)) o.rbd = +k.slice(4); else (o.pz = o.pz || []).push(k); }
    }
    if (p.f && p.f !== "ys" && p.f !== "pc" && WKF[p.f]) { const o = (x.s["wkf" + p.wk] = x.s["wkf" + p.wk] || {}); o[p.f] = Math.max(+o[p.f] || 0, 1); }
    try { localStorage.setItem("jhvocab-game:coinx", JSON.stringify(x)); } catch (e) { return 0; }   // 手機空間滿了：下次再領
    if (p.f === "ys" && !wkfGot(p)) wkfYs().ysAdd("w" + p.wk, 1);
    if (wkpPage(p, p.pick)) { const M = wkpMan(), w = M && wkpSame(a) ? M.award(p.wk, p.x) : 0; if (!w) return 0;
      if (w === "dup") {   // 抽好了還沒領，中間從別的地方拿到同一頁：換 1,000 金幣（和重複的殘頁一樣）
        const y = wkpBook(); if (y) { y.d = y.d || {}; const m = (y.d.wkp = y.d.wkp || {}); m[p.wk] = Math.max(+m[p.wk] || 0, 1000); try { localStorage.setItem("jhvocab-game:coinx", JSON.stringify(y)); p.dup = p.x === "piece" || p.x === "book" ? "秘笈已經集滿了，換成 1,000 金幣" : "這一頁你已經有了，換成 1,000 金幣"; } catch (e) { /* */ } }
      } else if (w === "bit") p.dup = "書殼你已經有了，換成 1 片秘笈殘片";
      else if (p.x === "piece" && M.pieceTxt) p.dup = M.pieceTxt(); }   // 秘笈：存在看單字的存檔
    if (p.f === "pc" && !wkfGot(p)) wkpMan().award("f:" + p.wk, "piece");
    if (!wkpDone(p)) return 0;   // 沒寫進去（換了帳號、別的裝置登入）：不說領到
    try { if (typeof Game !== "undefined") { if (Game.credit) Game.credit(); const h = Game.hud || (Game._gift && Game._gift.hud); if (h) h(true); } } catch (e) { /* 重新打開時 credit() 會補 */ }
    if (window.Sync && Sync.push) Sync.push(false);
    return 1;
  }
  const wkpLs = (n) => [[100, "上品"], [10, "中品"], [1, "下品"]].map(([v, t]) => { const c = Math.floor(n / v); n -= c * v; return c ? `${c} 顆${t}靈石` : ""; }).filter(Boolean).join("＋");
  const wkpRank = (p) => p.rank ? `${["🥇", "🥈", "🥉"][p.rank - 1] || "🏅"} 第 ${p.rank} 名` : "⚔️ 參加獎";
  const wkpWhat = (p) => [+p.ls > 0 ? `💎 ${wkpLs(+p.ls)}` : "", +p.coins > 0 ? `💰 ${(+p.coins).toLocaleString()} 金幣` : ""].filter(Boolean).join("＋");
  const wkpWk = (wk) => { const m = /^(\d+)-W(\d+)$/.exec(wk), j4 = new Date(Date.UTC(+m[1], 0, 4)), t = +j4 + ((+m[2] - 1) * 7 - (j4.getUTCDay() + 6) % 7) * 864e5, f = (v) => { const d = new Date(v); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; }; return `${f(t)}～${f(t + 6 * 864e5)}`; };
  function wkpShow() {   // 首頁跳出來；正在練習、開著別的頁面就不打擾（英雄榜裡也能領）
    const at = document.querySelector(".hr-b[data-b=week] .hr-wkp"); if (at) { at.innerHTML = wkpCard(); wkpBind(at); }
    if (!wkpMine().length || wkpLater || !wkpIdle()) return;
    wkpOpen();
  }
  function wkpIdle() {   // 在首頁、沒有開別的東西
    if (document.hidden || document.getElementById("rlUp") || document.querySelector("#fc, .cnr-play, .pr, #plQ, .rl-ov, .gw-ov, .pt-ov, .nkb, .novel-full, #syCover, .sp-wrap")) return false;
    const hb = document.getElementById("homeBtn"); if (hb && !hb.hidden) return false;
    if ((window.Practice && Practice.active) || document.querySelector(".cnr-dlg, .chest-dlg, #duelOv, #cxSpin, .lm-fin, .lk-bg, .sy-mask")) return false;
    return true;
  }
  // 開寶鼎（使用者 14:06「照你的寶鼎」）：顏色照特級天機寶鼎（紫、金）。獎由雲端在點下去的時候決定，點哪一個都一樣，所以不顯示另外兩個裡面有什麼
  const WKP_DING = `<svg viewBox="0 0 100 112" aria-hidden="true"><defs><linearGradient id="wkpG" x1="0" x2="1"><stop offset="0" stop-color="#3b0764"/><stop offset=".45" stop-color="#8b46f0"/><stop offset="1" stop-color="#3b0764"/></linearGradient></defs>
    <path d="M27 86 L22 108 H32 L38 88Z M73 86 L78 108 H68 L62 88Z M45 90 L46 109 H54 L55 90Z" fill="#c98a12" stroke="#5c3a00" stroke-width="2" stroke-linejoin="round"/>
    <path d="M14 45 V29 H25 V45 M86 45 V29 H75 V45" fill="none" stroke="#5c3a00" stroke-width="9"/><path d="M14 45 V29 H25 V45 M86 45 V29 H75 V45" fill="none" stroke="#ffd43b" stroke-width="5"/>
    <path d="M13 50 H87 C89 78 74 93 50 93 C26 93 11 78 13 50Z" fill="url(#wkpG)" stroke="#2a0548" stroke-width="2.5"/>
    <path d="M14 62 C30 68 70 68 86 62" fill="none" stroke="#ffd43b" stroke-width="3"/><circle cx="50" cy="77" r="8" fill="#ffd43b" stroke="#8a5a00" stroke-width="2"/><path d="M50 72 L55 77 L50 82 L45 77Z" fill="#7c3aed"/>
    <rect x="8" y="43" width="84" height="9" rx="4.5" fill="#ffd43b" stroke="#8a5a00" stroke-width="2"/>
    <g class="wkp-lid"><path d="M18 43 C20 26 34 20 50 20 C66 20 80 26 82 43Z" fill="url(#wkpG)" stroke="#2a0548" stroke-width="2.5"/><path d="M22 36 C36 31 64 31 78 36" fill="none" stroke="#ffd43b" stroke-width="2.5"/><circle cx="50" cy="15" r="6.5" fill="#ffd43b" stroke="#8a5a00" stroke-width="2"/></g></svg>`;
  function wkpCss() {
    if (document.getElementById("wkpCss")) return; const st = document.createElement("style"); st.id = "wkpCss";
    st.textContent = `.wkp-ds { display:flex; justify-content:center; gap:6px; margin:26px 0 8px; }
    .wkp-d { position:relative; flex:1; min-width:0; max-width:104px; padding:0; border:0; background:none; cursor:pointer; -webkit-tap-highlight-color:transparent; transition:opacity .35s, transform .35s; animation:wkpUp 2.2s ease-in-out infinite; }
    .wkp-d:nth-child(2) { animation-delay:.35s; } .wkp-d:nth-child(3) { animation-delay:.7s; }
    .wkp-d svg { position:relative; display:block; width:100%; overflow:visible; filter:drop-shadow(0 0 9px rgba(255,212,59,.85)); }
    .wkp-d .wkp-lid { transform-box:fill-box; transform-origin:100% 100%; transition:transform .35s ease-out; }
    .wkp-ds.go .wkp-d { animation:none; cursor:default; } .wkp-ds.go .wkp-d:not(.on) { opacity:.22; transform:scale(.86); }
    .wkp-ds.go .wkp-d.on { animation:wkpShake .16s linear infinite; }
    .wkp-ds.open .wkp-d.on { animation:none; transform:scale(1.12); } .wkp-ds.open .wkp-d.on .wkp-lid { transform:translate(10px,-16px) rotate(38deg); }
    .wkp-ds.open .wkp-d.on::before { content:""; position:absolute; left:50%; top:-34%; width:150%; height:120%; transform:translateX(-50%); background:radial-gradient(circle, rgba(255,240,170,.95), rgba(255,212,59,.35) 45%, transparent 70%); }
    .wkp-d .wkp-it { position:absolute; z-index:2; left:50%; top:4%; font-size:44px; line-height:1; color:#000; transform:translate(-50%,-50%); animation:wkpPop .5s ease-out; }
    @keyframes wkpUp { 50% { transform:translateY(-5px); } } @keyframes wkpShake { 0% { transform:rotate(-3deg); } 50% { transform:rotate(3deg); } 100% { transform:rotate(-3deg); } }
    @keyframes wkpPop { from { top:45%; transform:translate(-50%,-50%) scale(.2); } }`;
    document.head.appendChild(st);
  }
  let wkpOpts = null;
  function wkpOpen() {   // 一次領一週，領完有下一週再接著
    const p = wkpMine()[0], old = document.getElementById("rlUp"); if (old) old.remove();
    if (!p) return;
    css(); wkpCss();
    const el = document.createElement("div"); el.id = "rlUp"; el.className = "rl-up big"; el.style.setProperty("--c", "#f5cf4a"); el.style.zIndex = 9600;   // 蓋在英雄榜上面
    const M = wkpMan(), nx = wkpNx(p), name = (o, i) => !wkpPage(p, i) ? o.n : (p.pick != null ? p.x : nx) === "book" ? "武功秘笈的書殼" : p.pick != null && p.x && M && M.pageName ? M.pageName(p.x) || o.n : o.n;
    // 這次抽得到的（已經有的裝備、秘笈集滿的殘頁不算）
    const O = p.opts || [], od = wkpOdds(O, new Set([...wkpHave(p).map((k) => "gear:" + k), ...(nx ? [] : ["page"])])), shown = O.map((o, i) => i).filter((i) => od[i] > 0);
    // 只寫裡面有什麼，不寫機率，也不說「完全隨機」（使用者 14:05：感覺是隨機給，但事實上有設計）
    const names = (g) => shown.filter((i) => O[i].g === g).map((i) => O[i].n.replace(/^星耀/, "").replace(/ ?[×\d].*$/, "").replace(/^狂力丹$/, "狂力丹＋疾風丹"));
    const kinds = [["🛡️", "星耀裝備"], ["💊", "丹藥"], ["📖", nx === "book" ? "秘笈書殼" : wkpOld(p) ? "秘笈殘頁" : "秘笈殘片"]].map((k, g) => [...k, g < 2 ? names(g).join("、") : "", g]).filter((k) => shown.some((i) => O[i].g === k[3]));
    const draw = O.length > 0 && p.pick == null;
    el.innerHTML = `<div class="rl-up-card" style="max-height:94vh;overflow-y:auto;box-sizing:border-box">${draw ? "" : '<div class="rl-up-aura"><span>🎁</span></div>'}<h2>🔔 噹噹！恭喜${p.rank > 3 ? `第 ${p.rank} 名` : p.rank ? "" : "參加獎"}</h2><div style="font-size:20px;font-weight:700">試煉榜${p.rank ? " " + wkpRank(p) : ""}</div><div style="font-size:13px;opacity:.8">${wkpWk(p.wk)}</div>
      <p class="wkp-t" style="font-size:18px;line-height:1.7"><b>${wkpWhat(p)}</b></p>
      <p style="font-size:14px;line-height:1.6;margin:4px 0">🏆 ${p.rank && p.rank < 4 ? "得獎名單已經公告在英雄榜" : "前三名的試煉榜寶物得主，已經公告在英雄榜，快去看看是誰"}</p>
      <p style="font-size:14px;line-height:1.6;margin:4px 0"><b>試煉榜只算當週的修練點，努力就能上榜！</b></p>
      ${draw ? `<div class="wkp-o"><p class="wkp-q" style="font-size:16px"><b>再送你一份珍稀獎品，選一個寶鼎打開</b></p><div class="wkp-ds">${[1, 2, 3].map((n) => `<button class="wkp-d" data-k="ok" aria-label="打開第 ${n} 個寶鼎">${WKP_DING}</button>`).join("")}</div>
        <div class="wkp-k" style="text-align:left;font-size:13px;line-height:1.6;background:rgba(255,255,255,.08);border-radius:12px;padding:6px 10px"><b>可能開出</b>${kinds.map(([ic, n, d]) => `<div>${ic} <b>${n}</b>${d ? `：${d}` : ""}</div>`).join("")}${p.bon ? "<div>🎁 <b>再加送一個隨機碎片</b></div>" : ""}</div></div>`
        : O.length ? `<div class="wkp-o"><p style="font-size:15px">你開到的是：</p><p style="font-size:18px"><b>${O[p.pick].ic} ${name(O[p.pick], +p.pick)}</b></p></div>` : ""}
      <div class="rl-up-btns"><button class="btn" data-k="no">等一下</button>${draw ? "" : '<button class="btn primary" data-k="ok">領獎</button>'}</div></div>`;
    document.body.appendChild(el); bell();   // DDN1_20261228 DDN2_20261228 噹噹（還沒點過畫面的話瀏覽器不給出聲）
    const oks = [...el.querySelectorAll('[data-k="ok"]')], wait = (ms) => new Promise((z) => setTimeout(z, ms));
    el.querySelector('[data-k="no"]').onclick = () => { wkpLater = true; el.remove(); };
    oks.forEach((ok) => (ok.onclick = async () => {
      bell(); oks.forEach((x) => (x.disabled = true)); el.querySelector(".rl-up-btns").innerHTML = "";
      const ds = el.querySelector(".wkp-ds"), t0 = Date.now(); if (ds) { ds.classList.add("go"); ok.classList.add("on"); el.querySelector(".wkp-q").innerHTML = "<b>寶鼎打開中…</b>"; }
      const n = await wkpTake(p);
      if (ds && n) {   // 至少搖 1.2 秒 → 蓋子打開、獎品跳出來
        await wait(Math.max(0, 1200 - (Date.now() - t0))); ds.classList.add("open"); const it = document.createElement("span"); it.className = "wkp-it"; it.textContent = O[p.pick].ic; ok.appendChild(it); await wait(1300);
      }
      if (n) bell(true);
      const got = O[p.pick];
      el.querySelector("h2").textContent = n ? "領到了！" : "還沒領到";
      el.querySelector(".wkp-t").innerHTML = n ? `<b>${wkpWhat(p)}</b>${got ? `<br><b style="font-size:20px"><span style="display:block;font-size:52px;line-height:1.3">${got.ic}</span>${name(got, +p.pick)}</b>${got.d ? `<br><small>${got.d}</small>` : ""}${p.dup ? `<br><small>${p.dup}</small>` : ""}` : ""}${WKF[p.f] ? `<br><b>再加送 ${WKF[p.f][0]} ${WKF[p.f][1]} 1 片</b>` : ""}` : "獎還留著。請確認有網路，再打開 App 領一次。";
      const w = el.querySelector(".wkp-o"); if (w) w.remove();
      const b = el.querySelector(".rl-up-btns"); b.innerHTML = '<button class="btn primary" data-k="end">繼續</button>' + (n && wkpOpts && !document.querySelector(".rl.hero") ? '<button class="btn" data-k="hero">🏆 去英雄榜看</button>' : "");
      const hr = b.querySelector('[data-k="hero"]'); if (hr) hr.onclick = () => { el.remove(); open(Object.assign({}, wkpOpts, { heroNow: true })); };
      b.firstElementChild.onclick = () => { el.remove(); const at = document.querySelector(".hr-b[data-b=week] .hr-wkp"); if (at) { at.innerHTML = wkpCard(); wkpBind(at); } if (n && wkpMine().length) wkpOpen(); };
    }));
  }
  function wkpCard() {
    const L = wkpMine();
    return `<div style="font-size:13px;line-height:1.7;padding:2px 4px 6px;opacity:.95">🎁 每週獎：<br>🥇 2 顆上品靈石　🥈 5 顆中品　🥉 1 顆中品<br>前三名還可以開一個寶鼎，得到一份珍稀獎品（星耀裝備或少見丹藥）<br>第 1、2 名再加送一個隨機碎片<br>第 4 名：3 顆下品靈石＋1,000 金幣<br>第 5 名：1 顆下品靈石＋1,000 金幣<br>其他這週練滿 ${MINP} 點的人：1,000 金幣參加獎<br>${Date.now() < Date.UTC(2027, 0, 3, 16) ? "第一次發獎是 1/4（週一）" : "每週一"} 00:10 後打開${WKP_ON ? "就能領" : "「單字術」領（用同一個代號登入）"}</div>`
      + (L.length ? `<div style="display:flex;align-items:center;gap:8px;justify-content:space-between;padding:4px 4px 8px"><span style="font-size:14px;line-height:1.6"><b>${wkpRank(L[0])}</b>：有獎可以領</span><button class="rl-go hr-wkb">領獎</button></div>` : "");
  }
  function wkpBind(el) { const b = el.querySelector(".hr-wkb"); if (b) b.onclick = (e) => { e.stopPropagation(); wkpOpen(); }; }
  // 比上次看到的境界高 → 恭喜；第一次（這台沒有紀錄）只記下來，不恭喜
  function checkUp(m) {
    if (plain()) return;
    const key = SEEN + ":realmseen", now = m.i * 100 + m.layer;
    let prev = null; try { prev = JSON.parse(localStorage.getItem(key)); } catch (e) { /* */ }
    try { localStorage.setItem(key, JSON.stringify(Math.max(now, prev || 0))); } catch (e) { /* */ }
    if (prev == null || now <= prev) return;
    const big = m.i > Math.floor(prev / 100);
    let reward = "";
    const G = window.Game;
    if (G && G.realmReward) reward = G.realmReward(big, m.i) || "";
    celebrate(m, big, reward);
  }
  // 跟修為境界頁一模一樣的寫法（例：元嬰中期・第五層、元嬰後期・圓滿）；冒險版「我的角色」用
  const rlabel = (m) => m.r.n + (m.r.L === 1 ? "" : `${["初期", "中期", "後期"][Math.floor((m.layer - 1) * 3 / m.r.L)]}・${m.layer === m.r.L ? "圓滿" : `第${CN[m.layer]}層`}`);
  function realmBadge(btn, load) {
    if (!btn) return;
    css(); lastRealm = { btn, load };
    btn.classList.add("rl-bd");
    if (!btn.textContent.trim()) btn.innerHTML = `<span class="rl-bd-u">字</span><b>…</b>`;   // 算好之前先顯示「…」，不會空白（FIX20261222）
    rbBtns.add(btn);
    clearTimeout(rbTimer);
    rbTimer = setTimeout(async () => {
      try {
        const I = await load(), R = compute(I), est = startOf(R.cfg) + R.mastered + R.known, m = realmOf(est, gateInfo(I).ok);
        try {   // 單字庫用來挑「建議」的包；變了（例如登入後雲端存檔進來）就通知單字庫重畫
          const was = localStorage.getItem(SEEN + ":est") + "|" + localStorage.getItem(SEEN + ":rn"), hbv0 = localStorage.getItem(SEEN + ":hbv"), pt0 = localStorage.getItem(SEEN + ":pts") + "|" + localStorage.getItem(SEEN + ":wpts"); localStorage.setItem(SEEN + ":est", String(est)); localStorage.setItem(SEEN + ":hb", R.cfg && R.cfg.hb != null ? "1" : ""); localStorage.setItem(SEEN + ":hbv", R.cfg && R.cfg.hb != null ? String(+R.cfg.hb) : ""); localStorage.setItem(SEEN + ":ri", String(m.i)); localStorage.setItem(SEEN + ":pts", String(practiceOf(R))); localStorage.setItem(SEEN + ":wpts", String(wordPts(R)));   /* 累積練習＋複習點數（試煉榜同一套算法，不分週）：冒險版一階淬鍊用 */ localStorage.setItem(SEEN + ":rn", rlabel(m)); localStorage.setItem(SEEN + ":lv", String(lvOf(Math.min(est, m.capped ? REALMS.find((r) => r.gate).lo - 1 : est))));   // ri＝第幾個大境界（冒險版角色特效、淬鍊用）
          if (was !== String(est) + "|" + rlabel(m) || hbv0 !== localStorage.getItem(SEEN + ":hbv") || pt0 !== localStorage.getItem(SEEN + ":pts") + "|" + localStorage.getItem(SEEN + ":wpts")) window.dispatchEvent(new CustomEvent("gw-est", { detail: est }));   // 靈根變了（第一次算出來）、修練點／單字點變了（PTS3_20261222：不然我的角色、淬鍊門檻顯示上次存的舊數字）也通知角色頁重畫
        } catch (e) { /* */ }
        const nm = plain() ? `Lv.${lvOf(est)}` : m.r.n;
        const tn = R.totalNew || 0, kf = tn >= 10000 ? Math.floor(tn / 1000) + "k" : tn >= 1000 ? Math.floor(tn / 100) / 10 + "k" : String(tn);   // 上面的「字」＝累積背過的字（和修為榜同一個數字）（2026-12-18 使用者）
        for (const b of [...rbBtns]) { if (b !== btn && !b.isConnected) { rbBtns.delete(b); continue; } b.innerHTML = `<span class="rl-bd-u">字</span><b>${kf}</b>`; b.title = `累積背過 ${tn.toLocaleString()} 字・修為境界：${nm}・估計單字量 ${est.toLocaleString()} 字（點開看境界、實力測驗、英雄榜）`; }   // FIX20261222
        if (!btn.isConnected) rbBtns.delete(btn);
        btn.innerHTML = `<span class="rl-bd-u">字</span><b>${kf}</b>`;   // 只寫字數，例如「字14k」（2026-12-15 使用者；完整數字在 title）
        if (R.cfg.hb != null && !m.capped) checkUp(m);
        btn.title = `累積背過 ${tn.toLocaleString()} 字・修為境界：${nm}・估計單字量 ${est.toLocaleString()} 字（點開看境界、實力測驗、英雄榜）`;
      } catch (e) {}
    }, 450);
  }
  let lastBtn = null;
  function onKey(e) { if (e.key === "Escape") close(); }

  async function open(opts) {
    css();
    if (opts.btn) lastBtn = { btn: opts.btn, load: opts.load };
    close("keep");
    if (!ovHist) { try { history.pushState({ gwov: 1 }, ""); ovHist = true; } catch (e) { /* */ } }
    ov = document.createElement("div");
    ov.className = "gw-ov";
    ov.innerHTML = `<div class="gw-nav"><div><button class="gw-nt" data-t="w">📖 生字表</button><button class="gw-nt" data-t="g">📊 學習成長</button><button class="gw-nt" data-t="h">🏆 英雄榜</button><button class="gw-x" title="關閉">✕</button></div></div><div class="gw"><div class="gw-top"><h2>修為境界</h2><button class="gw-x">✕</button></div><div class="gw-note">讀取中…</div></div>`;
    document.body.appendChild(ov);
    ov.querySelector(".gw-x").onclick = close;
    document.addEventListener("keydown", onKey);
    const box = box0();
    S.anim = true; S.sel = null;
    try {
      const I = await opts.load(); let R = compute(I);
      I.again = async () => { try { R = compute(await opts.load(true)); } catch (e) { /* */ } };   // RVA2_20270102 總複習給了點：學習成長、英雄榜用新的數字
      if (Object.keys(R.freeze).length && opts.saveHist) Promise.resolve(opts.saveHist(R.freeze)).catch(() => {});
      if (ov && box0() === box) {   // ONE1_20261230 左右兩個分頁
        const top = ov, nt = ["g", "h", "w"].map((t) => ov.querySelector(`.gw-nt[data-t="${t}"]`));
        nt[0].onclick = () => { top.scrollTop = 0; render(box, R, opts); };
        nt[1].onclick = () => { top.scrollTop = 0; if (opts.hero) hero(box, R, opts, I); else realm(box, R, opts, I); };
        nt[2].hidden = !I.wl; nt[2].onclick = () => { top.scrollTop = 0; wordsTab(box, I); };   // WTB1_20261231（電腦版沒有 wl：不顯示）
      }
      if (ov && box0() === box && opts.view === "words" && I.wl) wordsTab(box, I);   // WTB2_20270101 使用者：按「字」先看到生字表
      else if (ov && box0() === box && /^(growth|words)$/.test(opts.view)) render(box, R, opts);   // 統計按鈕：直接打開學習成長
      else if (ov && box0() === box) { realm(box, R, opts, I); if (opts.test) test(R, opts, gateInfo(I)); else if (opts.heroNow) hero(box, R, opts, I); }
    } catch (e) {
      box.querySelector(".gw-note").textContent = "讀不到學習紀錄：" + (e && e.message || e);
    }
  }

  // 右上角的按鈕：圓環＋今天執行率，顏色看進度（達標綠、過半黃、不到一半紅）
  const ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3" y="12" width="4" height="9" rx="1.2" fill="#36b37e"/><rect x="10" y="7" width="4" height="14" rx="1.2" fill="#2f6fde"/><rect x="17" y="3" width="4" height="18" rx="1.2" fill="#e0a800"/></svg>';
  function badge(btn, R) {
    css();
    const t = R && R.rows && R.rows[R.rows.length - 1];
    const rate = t ? t.rate : null;
    btn.classList.add("gw-bd");
    btn.classList.remove("ok", "mid", "low");
    const tn = (R && R.totalNew) || 0, num = `<span class="gw-bd-g">${ICON}</span><span class="rl-bd-u">字</span><b>${R ? kfOf(tn) : "…"}</b>`;   // ONE1_20261230 字＝累積背過的字（和修為榜同一個數字）
    btn.classList.add("gw-one");
    if (rate == null) { btn.classList.remove("gw-pr"); btn.innerHTML = num; btn.title = `累積背過 ${tn.toLocaleString()} 字（點開看生字表、學習成長、英雄榜）`; return; }
    let p = Math.max(0, Math.min(100, Math.round(rate * 100)));
    try {   // ELESIM_20261227 國小：地圖今天走的那一天還有站沒做完，就不寫 100%（四站各 25%）
      if (/^el[a-z]$/.test(localStorage.getItem('cnnDeck') || '')) {
        const M = (JSON.parse(localStorage.getItem((((document.querySelector('script[data-ver]') || {}).dataset || {}).ver || 'jhvocab-game') + ':cnnread') || '{}') || {}).lmap || {}, s = ((M.L || {})[`${(M.cur || {}).d}|${(M.cur || {}).l}`] || {}).s || {}, D0 = new Date().toDateString();
        const n = Math.max(0, ...Object.keys(s).filter(k => /^(spk|stw|rev|rq)\d$/.test(k) && new Date(+s[k]).toDateString() === D0).map(k => +k.slice(-1)));
        if (n && /^el[a-z]$/.test((M.cur || {}).d || '')) p = Math.min(p, 25 * ['spk', 'stw', 'rev', 'rq'].filter(k => s[k + n] || (k === 'spk' && s['rq' + n])).length);
      }
    } catch (e) { /* */ }
    btn.classList.add(p < 100 && rate >= 1 ? "mid" : rate >= 1 ? "ok" : rate >= 0.5 ? "mid" : "low");
    btn.classList.add("gw-pr"); btn.style.setProperty("--p", p);
    btn.innerHTML = num;
    btn.title = `累積背過 ${tn.toLocaleString()} 字・今天執行率 ${p}%（點開看生字表、學習成長、英雄榜）`;
  }
  const kfOf = (tn) => (tn >= 10000 ? Math.floor(tn / 1000) + "k" : tn >= 1000 ? Math.floor(tn / 100) / 10 + "k" : String(tn));
  let rTimer = 0;
  function refresh(btn, load) {      // 讀資料、算今天執行率、更新按鈕（連續呼叫只算最後一次）
    if (!btn) return;
    if (!btn.classList.contains("gw-bd")) badge(btn, null);
    clearTimeout(rTimer);
    rTimer = setTimeout(async () => { try { badge(btn, compute(await load())); } catch (e) {} }, 400);
  }

  /* MAPFIX_20261224 */ window.Growth = { statsSync, statsGram, statsDue, acts: (R) => acts(R), rootOf, ROOTS, root: () => { const v = localStorage.getItem(SEEN + ":hbv"); return v ? Object.assign({ est: +v }, rootOf(+v)) : null; }, open, close, compute, badge, refresh, realmOf, REALMS, lvOf, realmBadge, homeCard, heroSync, heroWatch, celebrate, est: () => +(localStorage.getItem(SEEN + ":est") || 0) || null, tested: () => !!localStorage.getItem(SEEN + ":hb"), ri: () => +(localStorage.getItem(SEEN + ":ri") || 0), pts: () => +(localStorage.getItem(SEEN + ":pts") || 0), wpts: () => +(localStorage.getItem(SEEN + ":wpts") || localStorage.getItem(SEEN + ":pts") || 0), rname: () => localStorage.getItem(SEEN + ":rn") || "", lv: () => +(localStorage.getItem(SEEN + ":lv") || 0) || null };
})();
