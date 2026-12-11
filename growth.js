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
      if (gap > 14 || (gap === 14 && Object.keys(done).some((k) => k.startsWith(`${today}|${b}|`)))) mastered += size(b);
    });
    const t = rows[rows.length - 1] || { r: 0, due: 0 };
    const owe = Math.max(0, t.due - t.r);      // 今天還沒做的複習
    const last14 = rows.slice(-14);
    const pace = last14.reduce((a, r) => a + r.n, 0) / Math.max(1, last14.length);
    return { today, rows, freeze, mastered, owe, pace, waiting: I.waiting || 0, totalNew: cn, totalTarget: ct,
             totalRev: rows.reduce((a, r) => a + r.r, 0), known: I.known || 0, cfg: { base: 6000, add: 5000, ...(I.cfg || {}) } };
  }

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
  .gw-bd .gw-bd-ring { width:22px; height:22px; border-radius:50%; flex:none;
           background:conic-gradient(currentColor calc(var(--p,0) * 1%), #e6e9f0 0); -webkit-mask:radial-gradient(circle, transparent 6px, #000 7px); mask:radial-gradient(circle, transparent 6px, #000 7px); }
  .gw-bd.ok { color:#1f8f57; border-color:#7fd1a5 !important; background:#eefaf3 !important; }
  .gw-bd.mid { color:#b07a00; border-color:#f0cf73 !important; background:#fff8e1 !important; }
  .gw-bd.low { color:#d04a55; border-color:#f2b0b6 !important; background:#fff1f2 !important; }
  .gw-bd:hover { filter:brightness(.97); }
  @media (max-width:520px) { .gw-bd .gw-bd-l { display:none; } .gw-bd { height:32px; padding:0 10px 0 7px !important; font-size:14px; } }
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
  .gw-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:8px; }
  .gw-st { background:var(--card,#fff); border:1px solid var(--line,#e3e7f0); border-radius:12px; padding:9px 11px; }
  .gw-st .gw-v { font-size:20px; }
  .gw-note { font-size:13px; color:var(--muted,#6b7385); line-height:1.6; }
  .gw-set { display:flex; gap:10px; flex-wrap:wrap; align-items:center; font-size:14px; }
  .gw-set input { width:90px; font:inherit; padding:4px 6px; border:1px solid var(--line,#d5dbe8); border-radius:8px; }
  @media (max-width:520px) { .gw-hero { grid-template-columns:1fr 1fr; } .gw-hero > :first-child { grid-column:1 / -1; } .gw-v { font-size:22px; } }
  `;
  function css() {
    if (document.getElementById("gwCss")) return;
    const s = document.createElement("style"); s.id = "gwCss"; s.textContent = CSS; document.head.appendChild(s);
  }

  const S = { mode: "day", range: 30, sel: null, anim: true };

  function chart(host, R, onPick) {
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
    if (S.mode === "day") {
      const want = r.goal + r.due;
      return `<b>${md(r.d)}</b>　新學 <b>${r.n}</b> / 目標 ${r.goal}${r.goal && r.n >= r.goal ? " ★" : ""}　·　複習 <b>${r.r}</b> / 該複習 ${r.due}
        ·　應做 ${want}　·　執行率 <b>${pct(r.rate)}</b>${r.n + r.r === 0 ? "　（那天沒讀）" : ""}`;
    }
    const diff = r.cum - r.target;
    return `<b>${md(r.d)}</b>　累積新學 <b>${r.cum}</b>　·　計畫 ${r.target}　·　${diff >= 0 ? `超前 <b class="gw-ok">${diff}</b>` : `落後 <b class="gw-owe">${-diff}</b>`} 字`;
  }

  function addDaysText(k) { return k == null || !isFinite(k) ? "—" : `${ymd(Date.now() + Math.ceil(k) * 864e5).replace(/-/g, "/")}（約 ${Math.ceil(k)} 天）`; }

  function render(box, R, opts) {
    const c = R.cfg, est = c.base + R.mastered + R.known;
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
          <div class="gw-k">新學 ${t ? t.n : 0}/${t ? t.goal : 0}・複習 ${t ? t.r : 0}/${t ? t.due : 0}</div></div>
        <div><div class="gw-k">欠的複習</div><div class="gw-v ${R.owe ? "gw-owe" : "gw-ok"}">${R.owe}</div>
          <div class="gw-k">${R.owe ? "先複習完再背新字" : "今天的複習都做完了"}</div></div>
      </div>
      <div class="gw-card">
        <div class="gw-tabs">
          <button class="gw-tab ${S.mode === "day" ? "on" : ""}" data-m="day">每日</button>
          <button class="gw-tab ${S.mode === "cum" ? "on" : ""}" data-m="cum">累積</button>
          <span class="gw-sp"></span>
          ${[[7, "7 天"], [30, "30 天"], [0, "全部"]].map(([k, l]) => `<button class="gw-tab ${S.range === k ? "on" : ""}" data-r="${k}">${l}</button>`).join("")}
        </div>
        <div class="gw-chart"></div>
        <div class="gw-leg">${S.mode === "day"
          ? `<span><i style="background:#36b37e"></i>新學</span><span><i style="background:#2f6fde"></i>複習</span><span><i class="ln"></i>新字目標</span><span><i class="rt"></i>執行率（右邊刻度）</span><span>★ 新字達標</span>`
          : `<span><i style="background:#36b37e"></i>累積新學（不重複）</span><span><i class="ln"></i>照計畫應該到的量</span>`}</div>
        <div class="gw-det"></div>
        ${S.mode === "cum" ? `<div class="gw-note" style="margin-top:6px">目前${diff >= 0 ? `超前計畫 <b class="gw-ok">${diff}</b> 字` : `落後計畫 <b class="gw-owe">${-diff}</b> 字`}，達成 <b>${pct(R.totalTarget ? R.totalNew / R.totalTarget : null)}</b>。
          照最近 14 天的速度（每天約 ${R.pace.toFixed(1)} 字）：生字庫還有 ${R.waiting} 個字沒背，${R.waiting ? (R.pace > 0 ? `預計 ${addDaysText(R.waiting / R.pace)} 背完` : "目前沒有在背新字") : "已經全部開始背了"}；
          再多 ${c.add.toLocaleString()} 字的目標${leftAdd ? (R.pace > 0 ? `預計 ${addDaysText(leftAdd / R.pace)} 達成` : "要開始背新字才算得出來") : "已經達成 🎉"}。</div>` : ""}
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
        <div class="gw-set">原本單字量 <input type="number" class="gw-base" value="${c.base}" min="0" step="500"> 想再增加 <input type="number" class="gw-add" value="${c.add}" min="100" step="500"> 字</div>
        <div style="margin-top:6px">「估計單字量」＝原本單字量＋已掌握的字（讀完第 15 個學習日那一輪）＋內建字庫篩字時按「認得」的字。上面的「範圍」只影響圖和平均、達成率、達標天數。每天新字目標用當時的設定，改目標不會改到以前的達成率。</div>
      </div>`;
    box.querySelector(".gw-x").onclick = () => close();
    box.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { S.mode = b.dataset.m; S.sel = null; S.anim = true; render(box, R, opts); }));
    box.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => { S.range = +b.dataset.r; S.sel = null; S.anim = true; render(box, R, opts); }));
    const det = box.querySelector(".gw-det");
    const host = box.querySelector(".gw-chart");
    const draw = () => {
      const rows = chart(host, R, (i, rows) => { S.sel = i; draw(); });
      det.innerHTML = detail(S.sel != null ? rows[S.sel] : null);
    };
    draw();
    const saveCfg = () => {
      const base = Math.max(0, +box.querySelector(".gw-base").value || 0), add = Math.max(100, +box.querySelector(".gw-add").value || 5000);
      R.cfg = { ...R.cfg, base, add };
      if (opts.saveCfg) Promise.resolve(opts.saveCfg({ base, add })).catch(() => {});
      render(box, R, opts);
    };
    box.querySelector(".gw-base").onchange = saveCfg;
    box.querySelector(".gw-add").onchange = saveCfg;
  }

  let ov = null;
  function close() { if (ov) { ov.remove(); ov = null; document.removeEventListener("keydown", onKey); if (lastBtn) refresh(lastBtn.btn, lastBtn.load); } }
  let lastBtn = null;
  function onKey(e) { if (e.key === "Escape") close(); }

  async function open(opts) {
    css();
    if (opts.btn) lastBtn = { btn: opts.btn, load: opts.load };
    close();
    ov = document.createElement("div");
    ov.className = "gw-ov";
    ov.innerHTML = `<div class="gw"><div class="gw-top"><h2>📊 學習成長</h2><button class="gw-x">✕</button></div><div class="gw-note">讀取中…</div></div>`;
    document.body.appendChild(ov);
    ov.querySelector(".gw-x").onclick = close;
    document.addEventListener("keydown", onKey);
    const box = ov.firstElementChild;
    S.anim = true; S.sel = null;
    try {
      const R = compute(await opts.load());
      if (Object.keys(R.freeze).length && opts.saveHist) Promise.resolve(opts.saveHist(R.freeze)).catch(() => {});
      if (ov && ov.firstElementChild === box) render(box, R, opts);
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
    if (rate == null) { btn.innerHTML = ICON + '<span class="gw-bd-l">學習成長</span>'; return; }
    const p = Math.max(0, Math.min(100, Math.round(rate * 100)));
    btn.classList.add(rate >= 1 ? "ok" : rate >= 0.5 ? "mid" : "low");
    btn.innerHTML = `<span class="gw-bd-ring" style="--p:${p}"></span><span class="gw-bd-l">今天</span><span>${p}%</span>`;
    btn.title = `學習成長：今天執行率 ${p}%（點開看每天新學、複習和累積單字量）`;
  }
  let rTimer = 0;
  function refresh(btn, load) {      // 讀資料、算今天執行率、更新按鈕（連續呼叫只算最後一次）
    if (!btn) return;
    if (!btn.classList.contains("gw-bd")) badge(btn, null);
    clearTimeout(rTimer);
    rTimer = setTimeout(async () => { try { badge(btn, compute(await load())); } catch (e) {} }, 400);
  }

  window.Growth = { open, close, compute, badge, refresh };
})();
