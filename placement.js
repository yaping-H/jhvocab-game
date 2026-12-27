/* 實力測驗（電腦版和兩個網站同一個檔）：
   從常用到罕見每個頻率帶抽 4 個字，選中文意思（四選一，或按「不會」），
   每帶的答對比例（扣掉猜對的機率）× 那一帶的字數，加起來就是估計單字量。
   Placement.open({ gateOk, onSave(est) })；題庫在 placement_bank.js（window.PLACEMENT_BANK） */
(function () {
  const PER = 4;
  const CSS = `
  .pt-ov { position:fixed; inset:0; z-index:9700; background:linear-gradient(#1b1f3b,#363a6e 60%,#5a4e7a); color:#fff; overflow:auto; -webkit-overflow-scrolling:touch; }
  .pt { max-width:560px; margin:0 auto; padding:16px 18px 40px; min-height:100%; box-sizing:border-box; display:flex; flex-direction:column; }
  .pt-top { display:flex; align-items:center; gap:10px; }
  .pt-top h2 { margin:0; font-size:20px; flex:1; letter-spacing:2px; }
  .pt-x { border:1px solid rgba(255,255,255,.3); background:rgba(255,255,255,.12); color:#fff; border-radius:10px; width:38px; height:38px; font-size:18px; cursor:pointer; }
  .pt-prog { height:8px; border-radius:5px; background:rgba(255,255,255,.15); overflow:hidden; margin:12px 0 4px; }
  .pt-prog i { display:block; height:100%; background:linear-gradient(90deg,#7fb77e,#4a7fd4,#d03fb8); transition:width .25s; }
  .pt-n { font-size:13px; opacity:.75; text-align:right; }
  .pt-w { text-align:center; font-size:46px; font-weight:800; margin:26px 0 22px; letter-spacing:1px; word-break:break-word; text-shadow:0 2px 12px rgba(0,0,0,.4); }
  .pt-opts { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .pt-o { border:none; border-radius:14px; padding:16px 10px; font:inherit; font-size:18px; font-weight:600; background:rgba(255,255,255,.92); color:#2a2f55; cursor:pointer; min-height:64px; }
  .pt-o:active { transform:scale(.98); }
  .pt-o.pick { outline:3px solid #ffd76a; outline-offset:2px; }
  .pt-dk.pick { outline:3px solid #ffd76a; }
  .pt-nav { display:flex; justify-content:space-between; gap:12px; margin-top:22px; }
  .pt-nav button { flex:1; border:1px solid rgba(255,255,255,.45); background:rgba(255,255,255,.14); color:#fff; border-radius:12px; padding:13px 10px; font:inherit; font-size:17px; font-weight:600; cursor:pointer; }
  .pt-nav button:disabled { opacity:.35; cursor:default; }
  .pt-dk { margin:14px auto 0; display:block; border:1px solid rgba(255,255,255,.4); background:rgba(0,0,0,.2); color:#fff; border-radius:12px; padding:10px 26px; font:inherit; font-size:16px; cursor:pointer; }
  .pt-tip { font-size:13px; opacity:.75; text-align:center; margin-top:14px; line-height:1.6; }
  .pt-intro p { line-height:1.8; font-size:16px; opacity:.95; }
  .pt-go { border:none; border-radius:14px; padding:14px 28px; font:inherit; font-size:18px; font-weight:700; background:#ffd76a; color:#3a2a00; cursor:pointer; }
  .pt-res { text-align:center; margin-top:18px; }
  .pt-res .k { opacity:.8; letter-spacing:3px; }
  .pt-res .v { font-size:54px; font-weight:800; margin:4px 0; }
  .pt-res .pt-rl { font-size:28px; font-weight:800; margin:6px 0 4px; text-shadow:0 0 18px var(--c,#fff); }
  .pt-res .say { opacity:.9; line-height:1.6; }
  .pt-rec { background:rgba(255,255,255,.1); border:1px solid rgba(255,255,255,.2); border-radius:14px; padding:12px 14px; margin:16px 0; text-align:left; line-height:1.7; }
  .pt-bands { display:grid; grid-template-columns:repeat(7,1fr); gap:4px; margin:12px 0; }
  .pt-bands span { font-size:11px; text-align:center; border-radius:6px; padding:4px 0; background:rgba(255,255,255,calc(.08 + var(--p) * .6)); color:#fff; }
  .pt-row { display:flex; gap:10px; justify-content:center; flex-wrap:wrap; margin-top:8px; }
  .pt-row button { border:none; border-radius:12px; padding:12px 18px; font:inherit; font-size:16px; font-weight:600; cursor:pointer; }
  .pt-save { background:#ffd76a; color:#3a2a00; }
  .pt-again { background:rgba(255,255,255,.9); color:#2a2f55; }
  /* 四個選項分開一點、大一點，手機上一排一個，不容易按錯 */
  .pt-opts { gap:16px; margin-top:8px; }
  .pt-o { font-size:20px; min-height:72px; padding:18px 14px; }
  .pt-dk { margin-top:26px; padding:12px 34px; font-size:17px; }
  @media (max-width:600px) { .pt-opts { grid-template-columns:1fr; gap:14px; } .pt-o { min-height:64px; font-size:20px; } .pt-w { margin:30px 0 26px; } }
  /* STY1_20261227 適合你的故事 */
  .pt-st { text-align:left; margin:18px 0 6px; }
  .pt-st h3 { margin:0 0 8px; font-size:18px; text-align:center; }
  .pt-sc { background:#fff8ea; color:#3a2a12; border-radius:18px; padding:14px 16px; box-shadow:0 4px 0 rgba(0,0,0,.18); }
  .pt-sc small { display:inline-block; background:#ffe1ad; border-radius:99px; padding:2px 10px; font-size:13px; font-weight:700; }
  .pt-sc b { display:block; font-size:22px; line-height:1.35; margin:6px 0 2px; }
  .pt-sc p { margin:0 0 12px; font-size:16px; line-height:1.6; }
  .pt-st .pt-sg { display:block; width:100%; border:0; border-radius:14px; min-height:52px; padding:10px; font:inherit; font-size:19px; font-weight:800; color:#fff; background:linear-gradient(180deg,#f0801f,#c94a06); cursor:pointer; }
  .pt-s2 { display:flex; gap:10px; margin-top:10px; }
  .pt-s2 button { flex:1; min-width:0; text-align:left; border:1px solid rgba(255,255,255,.4); background:rgba(255,255,255,.12); color:#fff; border-radius:14px; padding:9px 12px; font:inherit; font-size:16px; font-weight:700; line-height:1.4; cursor:pointer; }
  .pt-s2 small { display:block; font-weight:400; font-size:13px; opacity:.85; }
  .pt-st button:disabled { opacity:.55; cursor:default; }
  .pt-sm { min-height:1.4em; font-size:14px; line-height:1.5; text-align:center; margin-top:8px; opacity:.9; }
  @media (max-width:420px) { .pt-w { font-size:40px; } }`;
  function css() { if (!document.getElementById("ptCss")) { const s = document.createElement("style"); s.id = "ptCss"; s.textContent = CSS; document.head.appendChild(s); } }
  const pick = (a, n) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b.slice(0, n); };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function makeQs(B) {
    const qs = [];
    B.forEach((band, bi) => {
      pick(band.w, PER).forEach(([w, z, p]) => {
        const same = band.w.filter((x) => x[0] !== w && x[1] !== z && x[2] === p);
        const other = band.w.filter((x) => x[0] !== w && x[1] !== z && x[2] !== p);
        const wrong = pick(same, 3);
        if (wrong.length < 3) wrong.push(...pick(other, 3 - wrong.length));
        qs.push({ bi, w, z, opts: pick([z, ...wrong.map((x) => x[1])], 4) });
      });
    });
    return qs;   // 由常用到罕見
  }
  // 每帶：答對 c、答錯 x（按「不會」不扣分），扣掉亂猜答對的機率（四選一 → 錯 3 個約等於猜對 1 個）
  function estimate(B, qs) {
    const per = B.map(() => ({ c: 0, x: 0, n: 0 }));
    qs.forEach((q) => { const r = per[q.bi]; r.n++; if (q.ans === "ok") r.c++; else if (q.ans === "bad") r.x++; });
    const ps = per.map((r) => (r.n ? Math.max(0, Math.min(1, (r.c - r.x / 3) / r.n)) : 0));
    const est = B.reduce((a, b, i) => a + ps[i] * (b.hi - b.lo + 1), 0);
    return { est: Math.round(est / 50) * 50, ps };
  }
  function recommend(est) {
    if (est < 800) return "先背<b>國小</b>的字，一天 10 個，再接<b>國中課本</b>。";
    if (est < 1200) return "先把<b>國中課本</b>（康練／翰練）和<b>會考 2000 字</b>背熟，打好根基。";
    if (est < 2500) return "國中的字大致都會了。把<b>會考 2000 字</b>補齊，接著開始<b>高中 7000 字</b>。";
    if (est < 7000) return "從<b>高中 7000 字</b>（高中・翰練）開始背，配合<b>看影片學單字</b>的新聞影片。";
    if (est < 11600) return "高中的字已經夠了，下一步是<b>托福、雅思字庫</b>，全部收服才能突破到化神。";
    return "托福雅思程度的字大多都會了。把托福、雅思字庫篩完（會的按「認得」），之後挑戰 GRE。";
  }

  // STY1_20261227 推薦故事：清單和「帶他去」都在 cnnread.js 的 StoryPick（電腦版沒有就不顯示）
  function storyHtml(est, first) {
    const L = window.StoryPick ? StoryPick.list(est) : null; if (!L) return "";
    const m = L.main;
    return `<div class="pt-st"><h3>📖 從這個故事開始最適合你</h3>
      <div class="pt-sc"><small>${esc(m.lv)}</small><b>《${esc(m.t)}》</b><p>${esc(m.x)}</p><button class="pt-sg" data-s="${m.k}">${m.out ? "▶ 到單字術看這個故事" : "▶ 從這個故事開始"}</button></div>
      ${L.more.length ? `<div class="pt-s2">${L.more.map((o) => `<button data-s="${o.k}"><small>${o.easy ? "想輕鬆一點" : "想挑戰一下"}・${esc(o.lv)}</small>《${esc(o.t)}》</button>`).join("")}</div>` : ""}
      <div class="pt-sm">${first ? "選了故事，這次的成績就會存成你的起點。" : ""}</div></div>`;
  }

  let ov = null, ask = null;   // ask：第一次的成績還沒存就要關掉（✕、手機返回鍵、Esc）→ 先問
  function close() { const f = ask; ask = null; if (ov && f) f(); if (ov) { ov.remove(); ov = null; } }
  function open(opts) {
    opts = opts || {};
    css(); close();
    const B = window.PLACEMENT_BANK;
    ov = document.createElement("div"); ov.className = "pt-ov";
    ov.innerHTML = `<div class="pt"></div>`;
    document.body.appendChild(ov);
    const box = ov.firstElementChild;
    const top = (t) => `<div class="pt-top"><h2>${t}</h2><button class="pt-x" title="關閉">✕</button></div>`;
    const bindX = () => { box.querySelector(".pt-x").onclick = close; };
    if (!B || !B.length) { box.innerHTML = top("🎯 實力測驗") + `<p>題庫還沒載入，請重新整理再試一次。</p>`; bindX(); return; }
    const N = B.length * PER;
    box.innerHTML = top("🎯 實力測驗") + `<div class="pt-intro">
      <p>從最常用的字一路考到很少見的字，共 <b>${N}</b> 題，大約 3～5 分鐘。</p>
      <p>每題選出英文字的中文意思。<b>不認得就按「不會」</b>，不要用猜的：亂猜答錯會扣分，按「不會」不扣分。</p>
      <p>做完會估出你的單字量，測出你的靈根（天資），也會建議你從哪一包開始背。</p>
      ${opts.noAcc ? `<div class="pt-rec">🔐 <b>要先用自己的代號登入才能測驗。</b>第一次測驗的成績會記在你的代號上，當作修為境界和英雄榜的起點，之後只能靠自己背熟的字往上加。</div>
        <div style="text-align:center;margin-top:16px"><button class="pt-go pt-login">🔐 用代號登入</button></div>`
        : `<div style="text-align:center;margin-top:24px"><button class="pt-go">開始測驗</button></div>`}</div>`;
    bindX();
    if (opts.noAcc) { box.querySelector(".pt-login").onclick = () => { close(); if (opts.login) opts.login(); }; return; }
    box.querySelector(".pt-go").onclick = () => run(makeQs(B), 0);

    function run(qs, i) {
      if (!ov) return;
      if (i >= qs.length) return result(qs);
      const q = qs[i];
      box.innerHTML = top("🎯 實力測驗") + `<div class="pt-prog"><i style="width:${(i / qs.length * 100).toFixed(1)}%"></i></div>
        <div class="pt-n">${i + 1} / ${qs.length}</div>
        <div class="pt-w">${esc(q.w)}</div>
        <div class="pt-opts">${q.opts.map((o, k) => `<button class="pt-o${q.pick === k ? " pick" : ""}" data-k="${k}">${esc(o)}</button>`).join("")}</div>
        <button class="pt-dk${q.pick === -1 ? " pick" : ""}">不會</button>
        <div class="pt-nav"><button class="pt-pv" ${i ? "" : "disabled"}>◀ 上一題</button><button class="pt-nx" ${q.ans ? "" : "disabled"}>下一題 ▶</button></div>
        <div class="pt-tip">鍵盤：1～4 選答案，0 或空白鍵＝不會　·　← → 上一題／下一題</div>`;
      bindX();
      // 上一題／下一題：回去改答案（之前選的會標出來）；下一題只能跳到已經答過的（2026-12-15 使用者）。計分不變，只看最後選的答案
      const go = (ans, k) => { q.ans = ans; q.pick = k; document.removeEventListener("keydown", key); run(qs, i + 1); };
      const nav = (d) => { document.removeEventListener("keydown", key); run(qs, i + d); };
      box.querySelectorAll(".pt-o").forEach((b) => (b.onclick = () => go(q.opts[+b.dataset.k] === q.z ? "ok" : "bad", +b.dataset.k)));
      box.querySelector(".pt-dk").onclick = () => go("skip", -1);
      box.querySelector(".pt-pv").onclick = () => { if (i) nav(-1); };
      box.querySelector(".pt-nx").onclick = () => { if (q.ans) nav(1); };
      function key(e) {
        if (!ov) return document.removeEventListener("keydown", key);
        if (/^[1-4]$/.test(e.key)) { e.preventDefault(); go(q.opts[+e.key - 1] === q.z ? "ok" : "bad", +e.key - 1); }
        else if (e.key === "0" || e.key === " ") { e.preventDefault(); go("skip", -1); }
        else if (e.key === "ArrowRight" && q.ans) { e.preventDefault(); nav(1); }
        else if (e.key === "ArrowLeft" && i) { e.preventDefault(); document.removeEventListener("keydown", key); run(qs, i - 1); }
        else if (e.key === "Escape") { document.removeEventListener("keydown", key); close(); }
      }
      document.addEventListener("keydown", key);
    }

    function result(qs) {
      const { est, ps } = estimate(B, qs);
      ask = () => { if (opts.onKeep && confirm("這次的成績還沒存。要存成你的單字量嗎？\n按「取消」就不存。")) opts.onKeep(est).catch(() => alert("成績存不進去，請再測一次。")); };
      const G = window.Growth;
      const m = G && G.realmOf ? G.realmOf(est, !!opts.gateOk) : null;
      const plain = (() => { try { return localStorage.getItem("realmMode") === "lv"; } catch (e) { return false; } })();
      const ph = m && m.r.L > 1 ? `${["初期", "中期", "後期"][Math.floor((m.layer - 1) * 3 / m.r.L)]}・${m.layer === m.r.L ? "圓滿" : `第${"一二三四五六七八九十"[m.layer - 1] || m.layer}層`}` : "";
      const right = qs.filter((q) => q.ans === "ok").length;
      box.innerHTML = top("🎯 測驗結果") + `<div class="pt-res">
        <div class="k">估計單字量</div><div class="v">${est.toLocaleString()} <small style="font-size:20px">字</small></div>
        ${G && G.rootOf ? (() => { const rt = G.rootOf(est); return `<div class="pt-rl" style="--c:${rt.c}">測靈石顯示：你是 ${rt.n}</div><div class="say">${rt.say}</div>`; })()
          : m ? `<div class="pt-rl" style="--c:${m.r.c}">你目前是 ${plain && G.lvOf ? `Lv.${G.lvOf(est)}` : `${m.r.n} ${ph}`}</div><div class="say">${m.r.say}</div>` : ""}
        ${storyHtml(est, !!opts.onSave)}
        <div class="pt-bands" title="每個頻率帶答對的比例（越亮越會）">${B.map((b, k) => `<span style="--p:${ps[k].toFixed(2)}">${b.hi >= 1000 ? Math.round(b.hi / 1000) + "k" : b.hi}</span>`).join("")}</div>
        <div class="pt-tip">答對 ${right} / ${qs.length} 題・上面每一格是一個頻率帶（1k＝最常用的 1000 字），越亮表示那一帶越熟</div>
        <div class="pt-rec">📚 字庫建議：${recommend(est)}</div>
        <div class="pt-row">${opts.onSave ? `<button class="pt-save">用這個當我的單字量</button>` : ""}<button class="pt-again">再測一次</button>${opts.onHero ? `<button class="pt-again pt-hero">🏆 英雄榜</button>` : ""}</div>
        ${opts.onSave ? `<div class="pt-tip">這是你的<b>第一次</b>實力測驗：按了以後，修為境界和英雄榜都從這個字數開始算，之後只靠自己一個一個字背熟往上爬（重考不會再改）。電腦版和手機版會同步。</div>`
          : `<div class="pt-tip">起點已經用第一次測驗定好了，這次只是看看現在的程度，不會改你的境界和英雄榜。</div>`}</div>`;
      bindX();
      box.querySelector(".pt-again:not(.pt-hero)").onclick = () => run(makeQs(B), 0);
      const hb = box.querySelector(".pt-hero"); if (hb) hb.onclick = async () => {   // 去英雄榜：第一次的成績先存好
        if (opts.onKeep) { hb.disabled = true; try { await opts.onKeep(est); opts.onKeep = opts.onSave = null; } catch (e) { hb.disabled = false; hb.textContent = "存不進去，再按一次"; return; } }
        opts.onHero();
      };
      const sv = box.querySelector(".pt-save");
      const sb = [...box.querySelectorAll(".pt-st [data-s]")];
      sb.forEach((b) => (b.onclick = async () => {
        const msg = box.querySelector(".pt-sm"), all = [...sb, ...(sv ? [sv] : [])];
        all.forEach((x) => (x.disabled = true));
        msg.textContent = "準備中…";
        let ok = false, step = "存";
        try { if (opts.onKeep) { await opts.onKeep(est); opts.onKeep = opts.onSave = null; } step = "去"; ok = await StoryPick.go(b.dataset.s, () => b.isConnected); } catch (e) { /* */ }
        if (ok) return;
        sb.forEach((x) => (x.disabled = false));
        if (sv) { if (opts.onKeep) sv.disabled = false; else sv.textContent = "已經存好 ✓"; }
        msg.textContent = step === "存" ? "存不進去，請檢查網路後再按一次。" : "故事打不開，請檢查網路後再按一次。";
      }));
      if (sv) sv.onclick = async () => {
        sv.disabled = true; sv.textContent = "存檔中…";
        const k = opts.onKeep; opts.onKeep = null; try { await opts.onSave(est); close(); } catch (e) { opts.onKeep = k; sv.disabled = false; sv.textContent = "存不進去，再按一次"; }
      };
      // NKB1_20261227 取暱稱上榜：框由 growth.js 畫，這裡只給它要用的東西
      if (opts.onResult) {
        const res = box.querySelector(".pt-res"), nt = document.createElement("div"); nt.className = "pt-tip pt-hn"; nt.hidden = true; const at = box.querySelector(".pt-st") || box.querySelector(".pt-bands"); at.before(nt);
        opts.onResult(est, { box, alive: () => res.isConnected, note: (t) => { nt.textContent = t; nt.hidden = !t; },
          saved: () => { opts.onKeep = opts.onSave = null; if (sv) { sv.disabled = true; sv.textContent = "已經存好 ✓"; } const m = box.querySelector(".pt-sm"); if (m) m.textContent = ""; } });
      }
    }
  }
  window.Placement = { open, close, estimate };
})();
