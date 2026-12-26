'use strict';
/* 送禮物（2026-12-18 使用者）：用戶互送金幣、靈石、裝備、重複的獎品
   - 商店多一個分頁「💝 送禮物」：左邊選物品 → 中間確認送出 → 右邊打對方的代號；送一次要用掉 1 張活動券
   - 收件人打開網站時，下面跳出「🎁 某某送你…」，按「收下」才放進存檔（也可以「退回」）
   - 伺服器（worker /gift）只當郵局：存包裹、只能領一次；扣東西／加東西都在網頁的存檔做
   - 冒險版（和單字術的 /play/ 遊戲頁）：完整功能
   - 一般版、單字術首頁（沒有遊戲存檔）：只顯示「🎁 有人送你禮物」，收下要到遊戲頁（存檔在那裡）；退回可以直接按
   - 2026-12-22 使用者：儲物袋裡點一下東西就能送（Gift.ask）；能不能送的規則只有一份（can），扣東西、寄出、失敗還回來也只有一份（deliver），商店分頁和儲物袋共用
   - 伺服器還沒開 /gift（404）時：完全不顯示提示，商店分頁寫「準備中」，不影響其他功能 */
(function () {
  if (window.Gift) return;
  const API = 'https://jhvocab-pron.s41335.workers.dev/gift';
  const DEV = (() => { let d = localStorage.getItem('gift-dev'); if (!d) { d = Math.random().toString(36).slice(2, 12); try { localStorage.setItem('gift-dev', d); } catch (e) { /* */ } } return d; })();   // 這台裝置的編號（2026-12-22）
  // 這台按過「收下」但沒等到回應的禮物（斷線）：再按一次伺服器會說「收過了」，這種才可以補放進存檔；別台收過的不放（不會變兩份）
  const TRY = 'gift-try';
  const tries = () => parse(localStorage.getItem(TRY)) || {};
  const setTry = (gid, g) => { const o = tries(); if (g) o[gid] = { id: acc().id, g, t: Date.now() }; else delete o[gid]; try { localStorage.setItem(TRY, JSON.stringify(o)); } catch (e) { /* */ } };
  const parse = s => { try { return JSON.parse(s); } catch (e) { return null; } };
  const acc = () => parse(localStorage.getItem('jhvocab-sync')) || {};
  const login = () => { const a = acc(); return !!(a.id && a.pw); };
  const fmt = n => Math.round(+n || 0).toLocaleString('en-US');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const api = () => (typeof Game !== 'undefined' && Game._gift) ? Game._gift : null;   // 有遊戲存檔的頁面
  const LIMIT = { c: 10000000, ls: 100000, k: 30, q: 1000 };   // 一份禮物最多（送和收都檢查：送超過的話，對方收的時候多的會不見）
  let down = false;   // 伺服器還沒開 /gift
  // 數量型的寶物（2026-12-19 使用者：紅豆丹不能賣可以送；碎片、玄鐵爐可以送；只有字訣術不能送）
  const CNT = [{ f: 'rbp', n: '🔴 紅豆丹', d: '不能賣，可以送' }, { f: 'xf', n: '✨ 仙界碎片' }, { f: 'zf', n: '📜 字訣碎片' }, { f: 'xt', n: '⛏️ 玄鐵碎片' }];

  async function call(body, ms = 12000) {
    const a = acc();
    if (!a.id || !a.pw) return { status: -1 };
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, id: a.id, pw: a.pw }), signal: ctl.signal });
      let j = {}; try { j = await r.json(); } catch (e) { /* */ }
      if (r.status === 404 && !j.error) down = true;
      if (r.status === 404 && j.error === 'not found') down = true;   // worker 還沒有 /gift
      return { status: r.status, ...j };
    } catch (e) { return { status: 0 }; } finally { clearTimeout(to); }
  }

  /* ---------- 禮物內容 ---------- */
  // body = { v:1, c: 金幣, ls: 靈石（下品幾顆）, k: [獎品 key，例如 gear:sw_iron、fish:…], m: 留言, s: 文字摘要（沒有遊戲的頁面顯示用）, n: 亂數（確認有沒有寄出） }
  function summary(b) {
    const out = [];
    if (b.c > 0) out.push(`💰 ${fmt(b.c)} 金幣`);
    if (b.ls > 0) out.push(window.LS ? LS.full(b.ls) + ' 靈石' : `${fmt(b.ls)} 顆下品靈石`);
    const g = api();
    for (const c of CNT) { const n = +((b.q || {})[c.f]) || 0; if (n > 0) out.push(`${c.n} ×${fmt(n)}`); }
    if (b.lu) out.push('🔥 玄鐵爐');
    for (const k of b.k || []) { const x = g && g.prizeOf(k); out.push(x ? x.n : (b.kn && b.kn[k]) || '一件寶物'); }
    return out.join('、') || '（空的）';
  }
  const tdate = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

  /* ---------- 規則：這樣東西能不能送（商店分頁和儲物袋共用） ----------
     ref：'own|gear:<id>' 裝備、'dup|<獎品>' 重複的獎品、'q|<存檔欄位>' 數量型的寶物、'lu' 玄鐵爐、'art' 各種「術」；其他都不能送 */
  function can(ref) {
    const A = api(), no = why => ({ ok: false, why }); if (!A) return no('這裡不能送禮物');
    const G = A.G(), v = String(ref || '');
    if (v === 'art') return no('「術」是自己練出來的，不能送');
    if (v === 'lu') return G.lu ? { ok: true, max: 1 } : no('你還沒有玄鐵爐');
    if (v.startsWith('q|')) { const c = CNT.find(x => 'q|' + x.f === v); if (!c) return no('這個不能送'); const n = Math.floor(G[c.f] || 0); return n > 0 ? { ok: true, max: Math.min(n, LIMIT.q), have: n } : no(`你現在沒有${c.n}`); }
    if (v.startsWith('dup|')) { const k = v.slice(4), n = (G.dup || {})[k] || 0; return n > 0 && A.prizeOf(k) ? { ok: true, max: Math.min(n, LIMIT.k), have: n } : no('這個現在不能送'); }
    if (v.startsWith('own|gear:')) {
      const it = A.ITEM[v.slice(9)];
      if (!it || !(G.owned || []).includes(it.id)) return no('這件不在你的儲物袋裡（可能送出或拿去寄賣了）');
      if (it.gift) return no('這是紀念品，不能送');
      if (G.eq[it.s] === it.id) return no('穿在身上的不能送，先拿下來');
      return { ok: true, max: 1 };
    }
    return no('這個不能送');
  }
  /* ---------- 🧭 傳物羅盤（2026-12-22 使用者「累積十天」） ----------
     蓋章和啟用的資料、要幾章、規則的字都在 compass.js；這裡只有圖、說明和「沒啟用不能送」。收禮、退回不用羅盤 */
  const SHOP_LOCK = true;   // 商店的「💝 送禮物」分頁也要羅盤才能送（false＝商店不鎖）
  function compass() {
    const C = window.Compass; if (!C) return { n: 0, need: 10, got: false, on: false, rule: '' };
    return { n: C.count(), need: C.need, got: C.earned(), on: C.activated(), rule: C.ruleText };
  }
  const compassPic = w => `<svg viewBox="0 0 48 48" width="${w}" height="${w}" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#8a5a1c"/><circle cx="24" cy="24" r="20" fill="#f2c94c"/><circle cx="24" cy="24" r="15.5" fill="#12355b"/><path d="M24 5v3M24 40v3M5 24h3M40 24h3M10.6 10.6l2 2M35.4 35.4l2 2M37.4 10.6l-2 2M12.6 35.4l-2 2" stroke="#8a5a1c" stroke-width="2.2" stroke-linecap="round"/><circle cx="24" cy="24" r="12" fill="none" stroke="#5fb8e8" stroke-dasharray="2 3"/><path d="M33.5 14.5 27 27 21 21Z" fill="#ff5d5d"/><path d="M14.5 33.5 21 21 27 27Z" fill="#f4f8ff"/><circle cx="24" cy="24" r="2.6" fill="#ffd43b" stroke="#8a5a1c"/></svg>`;
  const compassHtml = c => `<div class="gfc-top ${c.got ? '' : 'no'}">${compassPic(92)}</div>
      ${c.got ? `<p>你蓋滿 <b>${c.need} 章</b>，得到<b>傳物羅盤</b>了！<br>啟用以後，就能把儲物袋裡的東西送給朋友。</p>`
      : `<p>有<b>傳物羅盤</b>才能送東西給朋友。</p>
      <div class="gfc-bar"><i style="width:${Math.min(100, c.n * 100 / c.need)}%"></i><b>${c.n} / ${c.need} 章</b></div>
      <p>${esc(c.rule)}。</p><p class="gfc-s">哪天沒做也沒關係，蓋過的章不會不見。<br>朋友送你的禮物，沒有羅盤也能收。</p>`}`;
  function compassOn() {
    if (!window.Compass || !Compass.activate()) return false;
    const A = api(); try { if (window.Sync && Sync.push) Sync.push(); } catch (e) { /* */ }
    if (A) { try { A.buySound(); } catch (e) { /* */ } A.toast('🧭 傳物羅盤啟用了！', 2600); }
    return true;
  }
  function compassInfo(after) {   // 說明／啟用的小視窗
    const c = compass(), old = document.getElementById('gfAsk'); if (old) { if (sending) return; old.remove(); }
    const el = document.createElement('div'), can1 = c.got && !c.on; el.id = 'gfAsk';
    el.innerHTML = `<div class="gfa-card gfc" role="dialog" aria-modal="true" aria-label="傳物羅盤"><h3>🧭 傳物羅盤</h3>${compassHtml(c)}
      <div class="gfa-b">${can1 ? '<button class="btn ghost" id="gfaNo">等一下</button>' : ''}<button class="btn primary" id="gfaGo">${can1 ? '✨ 啟用' : '知道了'}</button></div></div>`;
    document.body.appendChild(el);
    el.onclick = e => { if (e.target === el || e.target.id === 'gfaNo') el.remove(); };
    el.querySelector('#gfaGo').onclick = () => { el.remove(); if (can1 && compassOn() && after) after(); };
  }

  const LAST = () => 'gift-last:' + String(acc().id || '').toLowerCase();   // 上次送成功的朋友：只記在這台裝置，每個代號分開
  const last = () => { try { return localStorage.getItem(LAST()) || ''; } catch (e) { return ''; } };
  async function checkTo(toId) {   // 查代號：{ ok, html }
    const r = await call({ act: 'check', to: toId });
    if (r.status === 200) return { ok: !!r.exists, html: r.self ? '<span class="gf-bad">這是你自己的代號喔</span>' : r.exists ? `<span class="gf-ok">✓ 找到「${esc(toId)}」</span>` : '<span class="gf-bad">✗ 沒有這個代號，再檢查一下</span>' };
    return { ok: false, net: 1, html: down ? '<span class="gf-bad">送禮物功能準備中</span>' : '<span class="gf-bad">查不到（可能沒網路）</span>' };
  }

  /* ---------- CSS ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .gf-wrap { display:grid; grid-template-columns: 1.25fr .9fr 1fr; gap:12px; align-items:start; }
  .gf-col { background:#fff; border:3px solid #1d2433; border-radius:14px; padding:12px; box-shadow:0 3px 0 #1d2433; min-width:0; }
  .gf-col h3 { margin:0 0 8px; font-size:18px; }
  .gf-step { display:inline-block; background:#f59f00; color:#fff; border-radius:50%; width:26px; height:26px; line-height:26px; text-align:center; font-weight:800; margin-right:4px; }
  .gf-row { display:flex; align-items:center; gap:8px; margin:6px 0; flex-wrap:wrap; }
  .gf-row label { font-weight:700; min-width:64px; }
  .gf-row input[type=number], .gf-to input { font-size:18px; padding:6px 8px; border:2px solid #c9ced8; border-radius:8px; width:130px; }
  .gf-to input { width:100%; box-sizing:border-box; }
  .gf-max { font-size:13px; padding:4px 8px; }
  .gf-list { max-height:330px; overflow:auto; border-top:1px dashed #ccd; margin-top:6px; padding-top:4px; }
  .gf-it { display:flex; align-items:center; gap:8px; padding:5px 4px; border-radius:8px; cursor:pointer; font-size:16px; }
  .gf-it:hover { background:#f4f6fa; }
  .gf-it.on { background:#fff4d6; outline:2px solid #f1c04a; }
  .gf-it .gf-pic { width:40px; height:40px; display:flex; align-items:center; justify-content:center; flex:none; overflow:hidden; }
  .gf-it .gf-pic svg { max-width:40px; max-height:40px; }
  .gf-it .gf-n { flex:1; min-width:0; }
  .gf-it .gf-cnt { font-size:13px; color:#888; }
  .gf-it input[type=number] { width:56px; font-size:15px; padding:3px; }
  .gf-mid { text-align:center; }
  .gf-arrow { font-size:34px; color:#f59f00; animation: gfA 1.2s ease-in-out infinite; }
  @keyframes gfA { 0%,100% { transform:translateX(-6px); } 50% { transform:translateX(6px); } }
  .gf-sum { text-align:left; background:#f8f9fb; border-radius:10px; padding:8px 10px; min-height:60px; font-size:16px; line-height:1.6; }
  .gf-go { width:100%; font-size:20px !important; padding:12px !important; margin-top:10px; }
  .gf-tk { margin:8px 0 0; font-size:15px; }
  .gf-ok { color:#2f9e44; font-weight:700; } .gf-bad { color:#d9480f; font-weight:700; }
  .gf-log { font-size:14px; } .gf-log li { margin:3px 0; }
  @media (max-width: 760px) { .gf-wrap { grid-template-columns: 1fr; } .gf-arrow { transform:rotate(90deg); animation:none; } .gf-c1 { order:1; } .gf-c3 { order:2; } .gf-c2 { order:3; } }
  #gfBar { position:fixed; left:50%; transform:translateX(-50%); bottom:14px; z-index:9500; width:min(520px, calc(100vw - 20px)); box-sizing:border-box;
    background:#fffbea; border:3px solid #f1c04a; border-radius:16px; padding:12px 14px; box-shadow:0 8px 26px rgba(0,0,0,.28); font-size:17px; animation: gfIn .4s ease-out; }
  @keyframes gfIn { from { transform:translate(-50%, 40px); opacity:0; } to { transform:translate(-50%, 0); opacity:1; } }
  #gfBar .gfb-t { font-weight:800; font-size:18px; margin-bottom:4px; }
  #gfBar .gfb-m { color:#7a5a00; margin:2px 0 6px; }
  #gfBar .gfb-btns { display:flex; gap:8px; flex-wrap:wrap; margin-top:8px; }
  #gfBar .gfb-btns .btn { flex:1 1 auto; text-align:center; text-decoration:none; white-space:nowrap; padding-left:10px; padding-right:10px; }`;
  css.textContent += `
  #gfAsk { position:fixed; inset:0; z-index:9600; background:rgba(15,20,35,.55); display:flex; align-items:center; justify-content:center; padding:14px; box-sizing:border-box; }
  .gfa-card { background:#fff; color:#1d2433; border-radius:18px; padding:16px; width:min(440px,100%); max-height:calc(100dvh - 28px); overflow:auto; box-sizing:border-box; box-shadow:0 12px 40px rgba(0,0,0,.35); font-size:17px; }
  .gfa-card h3 { margin:0 0 10px; font-size:21px; }
  .gfa-it { display:flex; align-items:center; gap:12px; background:#f4f6fa; border-radius:12px; padding:10px 12px; }
  .gfa-pic { flex:none; width:60px; height:76px; display:flex; align-items:center; justify-content:center; font-size:40px; } .gfa-pic svg { max-width:60px; max-height:76px; }
  .gfa-it b { font-size:19px; } .gfa-it small { display:block; font-size:15px; color:#5a6478; }
  .gfa-warn { margin:8px 0 0; padding:8px 10px; border-radius:10px; background:#fff0e6; color:#b03a00; font-size:15px; line-height:1.5; }
  .gfa-q { display:flex; align-items:center; gap:8px; margin-top:10px; } .gfa-q .btn { width:46px; height:46px; padding:0; font-size:24px; } .gfa-q input { width:84px; height:46px; box-sizing:border-box; text-align:center; font-size:20px; font-weight:700; border:2px solid #c9ced8; border-radius:10px; }
  .gfa-l { display:block; margin:12px 0 4px; font-weight:700; } .gfa-l small { font-weight:400; font-size:14px; color:#5a6478; }
  #gfaTo { width:100%; box-sizing:border-box; font-size:24px; font-weight:800; padding:9px 12px; border:3px solid #f1c04a; border-radius:12px; background:#fffbea; color:#1d2433; }
  .gfa-m { min-height:1.5em; margin:4px 0 0; font-size:16px; } .gfa-m .btn { padding:4px 10px; font-size:15px; margin-left:6px; }
  .gfa-tk { margin:8px 0 0; font-size:16px; } .gfa-err { margin:8px 0 0; font-size:16px; color:#d9480f; font-weight:700; } .gfa-err:empty { display:none; }
  .gfa-b { display:flex; gap:10px; margin-top:14px; } .gfa-b .btn { font-size:18px; padding:12px 14px; } #gfaGo { flex:1; min-width:0; overflow-wrap:anywhere; } #gfaNo { flex:none; }
  .gfc p { margin:8px 0; line-height:1.6; } .gfc-top { text-align:center; } .gfc-top.no svg { filter:grayscale(1); opacity:.55; } .gfc .gfc-s { font-size:16px; color:#5a6478; }
  .gfc-bar { position:relative; height:32px; border-radius:16px; background:#e6eaf2; overflow:hidden; } .gfc-bar i { position:absolute; left:0; top:0; bottom:0; background:#ffd43b; } .gfc-bar b { position:relative; display:block; text-align:center; line-height:32px; color:#1d2433; }`;
  document.head.appendChild(css);

  /* ---------- 收禮：下面的提示條 ---------- */
  let inbox = [], polling = false, snoozed = {};
  async function poll() {
    if (polling || down || !login() || document.hidden) return;
    polling = true;
    try {
      const t0 = Date.now(), r = await call({ act: 'inbox' });
      if (r.status === 200 && Array.isArray(r.gifts)) { inbox = withTries(r.gifts, t0); bar(); }
    } finally { polling = false; }
  }
  // 伺服器說還沒收 → 剛才那次沒送到，不用補；伺服器清單裡沒有了 → 可能是這台收了但回應斷掉，留在提示條讓使用者再按一次（不然禮物會不見）
  let taking = 0;
  let lastTake = 0;   // 上一次「收下」結束的時間：比這個早問的清單不能用來判斷「還沒收」
  function withTries(list, since) {
    const o = tries(), out = list.slice(), G = api() && api().G();
    for (const [k, x] of Object.entries(o)) {
      if (+k === taking || !x || !x.g || x.id !== acc().id) continue;
      if (list.some(y => y.gid === +k)) { if (since > lastTake && since > (+x.t || 0) + 60000) setTry(k, null); }   // 1 分鐘內可能還在路上，也可能是別的分頁正在收：先留著
      else if (G) { if ((G.gin || []).includes(+k)) setTry(k, null); else out.push(x.g); }
    }
    return out;
  }
  function bar() {
    const old = document.getElementById('gfBar');
    const g = inbox.find(x => !snoozed[x.gid]);
    if (!g) { if (old) old.remove(); if (rcvBack && document.getElementById('gfRcv')) { const f = rcvBack; rcvBack = null; show(f); } return; }   // 收禮頁：都收完、退回了 → 平常的頁面
    const b = parse(g.body) || {};
    const has = api(), more = inbox.length > 1 ? `（還有 ${inbox.length - 1} 份）` : '';
    const shop = window.SITE && window.SITE.shop;   // 單字術：自己的遊戲頁 /play/；一般版：冒險版
    const where = shop ? shop + '?ret=' + encodeURIComponent(location.origin + location.pathname + '#cnr') + '#gift' : 'https://yaping-h.github.io/jhvocab-game/#gift';
    const el = old || document.createElement('div');
    el.id = 'gfBar';
    el.innerHTML = `<div class="gfb-t">🎁 ${esc(g.from)} ${g.back ? '退回你送的禮物' : '送你禮物'}！${more}</div>
      <div>${esc(has ? summary(b) : (b.s || summary(b)))}</div>
      ${b.m ? `<div class="gfb-m">💬「${esc(b.m)}」</div>` : ''}
      <div class="gfb-btns">${has ? `<button class="btn primary" id="gfTake">🎁 收下</button>` : `<a class="btn primary" href="${where}">${shop ? '🎁 去收下' : '🎁 到冒險版收下'}</a>`}
      ${g.back ? '' : `<button class="btn ghost" id="gfBack">退回</button>`}<button class="btn ghost" id="gfLater">等一下</button></div>`;
    if (!old) document.body.appendChild(el);
    const tk = document.getElementById('gfTake'); if (tk) tk.onclick = () => take(g);
    const bk = document.getElementById('gfBack'); if (bk) bk.onclick = () => giveBack(g);
    document.getElementById('gfLater').onclick = () => { snoozed[g.gid] = 1; bar(); };
  }
  // 收下以前先看放不放得下：存到一半才滿，東西會多或少
  const room = n => { const k = 'gift-room'; try { localStorage.setItem(k, 'x'.repeat(n)); return true; } catch (e) { return false; } finally { try { localStorage.removeItem(k); } catch (e) { /* */ } } };
  async function take(g) {
    const A = api(); if (!A || taking) return;
    const btn = document.getElementById('gfTake'); if (btn) { btn.disabled = true; btn.textContent = '收下中…'; }
    taking = g.gid;
    // 收下以前先確認別台沒有玩過更新的：舊的這一頁一存檔，會把別台剛玩的蓋掉（2026-12-23）；還沒跟伺服器收，禮物還在
    let cur = false; try { cur = !!A.same && await ready({ id: acc().id }); } catch (e) { /* 當成不確定 */ }
    if (!cur) { taking = 0; bar(); alert('現在確認不了這一頁是不是最新的（別台或別的分頁可能剛玩過，或網路太慢），還沒收下。請重新整理再收，禮物還在。'); return; }
    const mine = !!tries()[g.gid]; setTry(g.gid, g);
    if (!tries()[g.gid] || !room((g.body || '').length + 8000)) { if (!mine) setTry(g.gid, null); taking = 0; bar(); alert('這台的空間滿了，存不進去，還沒收下。禮物還在，先清一點空間再收。'); return; }   // 記不下「正在收」：回應斷掉就補不回來
    const who = acc().id, r = await call({ act: 'take', gid: g.gid, dv: DEV }); lastTake = Date.now();
    // 等回應的時候別台也可能玩過：再確認一次。不是最新的就先不放進存檔，「正在收」的紀錄留著，重新整理後再按一次就會拿到
    if (r.status === 200 && r.body) { cur = false; try { cur = await ready({ id: who }); } catch (e) { /* 當成不確定 */ } if (!cur) { if (r.again && !mine) setTry(g.gid, null); taking = 0; bar(); alert('別台或別的分頁剛玩過，或網路太慢，禮物還沒放進來。請重新整理，再按一次「收下」就會拿到。'); return; } }
    taking = 0;
    if (!mine && r.status > 0 && r.status < 500 && r.status !== 200) setTry(g.gid, null);   // 伺服器明確說沒收成
    if (r.status !== 200 || !r.body) {
      if (btn) { btn.disabled = false; btn.textContent = '🎁 收下'; }
      alert(r.error === 'returned' ? '這份禮物已經退回了。' : r.error === 'taken' ? '這份禮物已經在你的另一台裝置收下了（同步後就會看到）。' : '沒有連上網路，等一下再試一次。');
      if (r.error === 'returned' || r.error === 'taken') {
        setTry(g.gid, null); inbox = inbox.filter(x => x.gid !== g.gid); bar(); }
      return;
    }
    const G = A.G();
    G.gin = G.gin || [];
    let msg = ''; const was = JSON.stringify(G), tk = window.Tank || (typeof Tank !== 'undefined' ? Tank : null), wasT = tk && tk._dbg ? JSON.stringify(tk._dbg.T()) : '';
    if (G.gin.includes(g.gid) || (r.again && !mine)) msg = '這份禮物之前已經收過了（可能在另一台裝置）。';
    else {
      const b = parse(r.body) || {};
      const got = [];
      const c = Math.min(LIMIT.c, Math.max(0, Math.floor(+b.c || 0))), ls = Math.min(LIMIT.ls, Math.max(0, Math.floor(+b.ls || 0)));
      if (c) { G.coins = (G.coins || 0) + c; got.push(`💰 ${fmt(c)} 金幣`); }
      if (ls) { G.ls = (G.ls || 0) + ls; got.push(LS.full(ls) + ' 靈石'); }
      for (const cc of CNT) { const n = Math.min(LIMIT.q, Math.max(0, Math.floor(+((b.q || {})[cc.f]) || 0))); if (n) { G[cc.f] = (G[cc.f] || 0) + n; got.push(`${cc.n} ×${n}`); } }
      if (b.lu) { if (G.lu) { /* KEEPDUP20261226 */ G.dup = G.dup || {}; G.dup['lu:1'] = (G.dup['lu:1'] || 0) + 1; got.push('🔥 玄鐵爐（你已經有一個了，放進「📦 重複的獎品」）'); } else { G.lu = 2; got.push('🔥 玄鐵爐'); } }
      for (const k of (Array.isArray(b.k) ? b.k : []).slice(0, LIMIT.k)) {
        if (typeof k !== 'string' || /^(coin|ls):/.test(k) || !A.prizeOf(k)) continue;
        try { const x = A.grant(k); got.push(x.n + (x.dup ? '（你已經有了，放進「📦 重複的獎品」）' : '')); } catch (e) { /* */ }
      }
      // 對方退回來的（2026-12-22）：自己原本淬鍊過的，淬鍊也一起回來；別人送的照舊只有原本的樣子
      const arr = x => (Array.isArray(x) ? x : []);
      if (g.back && A.refine) for (const id of arr(b.rf)) if (arr(b.k).includes('gear:' + id) && (G.owned || []).includes(id)) { const L = arr(b.rf2).includes(id); if (!(G.rf || {})[id] && arr(b.off).includes(id)) (G.rfOff = G.rfOff || {})[id] = 1; A.refine(id, { rf: Date.now(), rf2: L ? Date.now() : 0 }); got.push(`✨ 淬鍊${L ? '二' : '一'}階也還在`); }
      G.gin.push(g.gid); if (G.gin.length > 300) G.gin = G.gin.slice(-300);
      A.save(true);
      if (!((parse(localStorage.getItem('jhvocab-game:rpg')) || {}).gin || []).includes(g.gid)) {   // 沒存進去：畫面還原、紀錄留著，之後可以再收
        for (const k in G) delete G[k]; Object.assign(G, JSON.parse(was)); A.save(true);
        if (wasT && JSON.stringify(tk._dbg.T()) !== wasT) tk._dbg.set(JSON.parse(wasT));   // 魚池也還原，不然再收一次會多一條魚
        bar(); alert('這台存不進去（可能空間滿了），禮物還沒放進來。清一點空間、重新整理，再按一次「收下」就會拿到。'); return; }
      A.hud();
      msg = `🎉 收到 ${g.from} 的禮物：\n${got.join('\n') || '（空的）'}`;
    }
    setTry(g.gid, null);
    try { if (window.Sync && Sync.push) Sync.push(); } catch (e) { /* */ }
    inbox = inbox.filter(x => x.gid !== g.gid); bar();
    try { A.buySound(); } catch (e) { /* */ }
    alert(msg);
    if (typeof A.refresh === 'function') A.refresh();
  }
  async function giveBack(g) {
    if (!confirm(`要把 ${g.from} 送的禮物退回嗎？東西會回到對方那裡。`)) return;
    const r = await call({ act: 'back', gid: g.gid });
    if (r.status !== 200) { alert('沒有退成功（可能沒網路），等一下再試。'); return; }
    inbox = inbox.filter(x => x.gid !== g.gid); bar();
    alert('已經退回了。');
  }

  /* ---------- 寄出（商店分頁和儲物袋共用） ---------- */
  const real = sk => sk.slice(sk.indexOf('|') + 1);
  const picked = sel => Object.entries(sel.k || {}).filter(([, n]) => n > 0);
  // sel = { c: 金幣, ls: 靈石, q: { 欄位: 個數 }, lu: 0/1, k: { 'own|gear:id' 或 'dup|獎品key': 個數 } }
  function pack(sel, m) {
    const A = api(), G = A.G(), keys = []; for (const [k, n] of picked(sel)) for (let i = 0; i < n; i++) keys.push(real(k));
    const b = { v: 1, c: sel.c || 0, ls: sel.ls || 0, q: Object.fromEntries(Object.entries(sel.q || {}).filter(([, n]) => n > 0)), lu: sel.lu ? 1 : 0, k: keys, m: String(m || '').trim().slice(0, 30), n: Math.random().toString(36).slice(2, 10) };
    // 淬鍊幾階也寫進包裹（格式和拍賣區一樣）；收的那邊目前照舊只給原本的裝備，看不懂這兩欄也沒關係
    const rf = picked(sel).filter(([k]) => k.startsWith('own|gear:')).map(([k]) => k.slice(9)).filter(id => (G.rf || {})[id]), rf2 = rf.filter(id => (G.rf2 || {})[id]);
    const off = rf.filter(id => (G.rfOff || {})[id]);
    if (rf.length) b.rf = rf; if (rf2.length) b.rf2 = rf2; if (off.length) b.off = off;
    b.kn = {}; for (const k of keys) b.kn[k] = A.prizeOf(k).n;
    b.s = summary(b);
    return b;
  }
  let sending = false;   // 一次只送一份：連點兩下也只會送一次
  /* 還沒結清的寄送（2026-12-22）：扣東西的同時，在同一份遊戲存檔記一筆 G.gpd[包裹亂數]＝扣了什麼。
     網頁送到一半被關掉、或回應斷掉，下次打開問伺服器「我寄過的」有沒有這個亂數：有＝寄到了；沒有＝東西和券還回來。
     為什麼放在遊戲存檔裡：雲端合併是整份用後存的那份，「扣掉」和「還沒結清」一定一起留或一起不見；結清時先刪掉這一筆再還，不會還兩次 */
  const GRACE = 120000;   // 剛送出 2 分鐘內不結清：可能還在路上
  let flying = '';        // 這一頁正在送的
  function refund(r) {    // 一樣一樣加回去（等回應時可能又賺了金幣、收了別人的禮物，不能整份蓋回舊的）
    const A = api(), G = A.G();
    if (r.c) G.coins = (G.coins || 0) + r.c; if (r.ls) G.ls = (G.ls || 0) + r.ls;
    for (const [f, n] of Object.entries(r.q || {})) if (n > 0) G[f] = (G[f] || 0) + n;
    if (r.lu) { if (G.lu) { G.dup = G.dup || {}; G.dup['lu:1'] = (G.dup['lu:1'] || 0) + 1; } else G.lu = r.lu; }
    for (const o of r.own || []) A.putBack(o.id, o);
    for (const [k, n] of Object.entries(r.dup || {})) { G.dup = G.dup || {}; G.dup[k] = (G.dup[k] || 0) + n; }
    const t = (G.tickets || []).find(x => x.us === 'gift' && x.u === r.tk); if (t) { delete t.u; delete t.us; }
  }
  // 結清一筆：back＝要還。這一筆已經不在了（別的地方結清過）就什麼都不做
  function close(n, back) {
    const A = api(), G = A.G(), r = (G.gpd || {})[n]; if (!r) return false;
    const was = JSON.parse(JSON.stringify(G));
    try { delete G.gpd[n]; if (!Object.keys(G.gpd).length) delete G.gpd; if (back) refund(r); }
    catch (e) { for (const k in G) delete G[k]; Object.assign(G, was); return false; }   // 還到一半出錯：回到原樣，這一筆留著下次再還
    A.save(true); try { A.hud(); } catch (e) { /* 只是畫面上的數字，出錯不能影響扣和還 */ }
    return true;
  }
  async function arrived(L) {   // 問伺服器這幾筆寄到了沒：{ 亂數: true 寄到、false 沒有、null 看不出來 }；問不到就回 null
    const mine = () => L.every(([, x]) => String(x.id) === String(acc().id)); if (!mine()) return null;   // 別的分頁換了代號：不能拿別人的清單來判斷
    const r = await call({ act: 'sent' });
    if (r.status !== 200 || !Array.isArray(r.gifts) || !mine()) return null;
    const got = new Set(r.gifts.map(x => (parse(x.body) || {}).n)), out = {};
    // 伺服器只給最近 20 份：清單沒滿、或有更早的，才能說「真的沒寄到」；不然不猜
    for (const [n, x] of L) out[n] = got.has(n) ? true : r.gifts.length < 20 || r.gifts.some(g => +g.t < x.t - 600000) ? false : null;
    return out;
  }
  let settling = false;
  const known = new Map();   // 這一頁送出後伺服器已經回答的：亂數 → true 寄到、false 不收
  // 現在可不可以動存檔：代號沒換、這一頁是最新的（雲端和別的分頁都沒有存過更新的）。不行就先不動，紀錄留著
  async function current(r) {
    const me = () => String(r.id) === String(acc().id) && window.Sync && Sync.id === acc().id;
    return !!(me() && Sync.fresh && await Sync.fresh() && me() && api().same());
  }
  async function ready(r) {   // 剛好在同步（網路慢會好幾秒）就等一下再試，最多大約 20 秒
    for (const t0 = Date.now(); ;) { if (await current(r)) return true; if (Date.now() - t0 > 20000 || !api().same()) return false; await new Promise(z => setTimeout(z, 700)); }
  }
  async function finish(n, r) {   // 伺服器回答以後結清；還是不行就留給 settle
    return await ready(r) && close(n, !known.get(n));
  }
  async function settle() {
    const A = api(); if (!A || !A.putBack || !A.same || settling || down || !login() || document.hidden || !window.Sync || !Sync.fresh) return;
    const L = Object.entries(A.G().gpd || {}).filter(([n, x]) => x && n !== flying && String(x.id) === String(acc().id) && (known.has(n) || Math.abs(Date.now() - x.t) > GRACE));
    if (!L.length) return;
    settling = true;
    try {
      const ask = L.filter(([n]) => !known.has(n)), R = { ...((ask.length && await arrived(ask)) || {}) }; for (const [n] of L) if (known.has(n)) R[n] = known.get(n);
      if (!Object.values(R).some(x => x === true || x === false)) return;
      if (!(await current(L[0][1]))) return;   // 結清前最後確認：這一頁是最新的、代號沒換。不是的話先不動，重新載入以後再結清
      for (const [n, x] of L) if ((R[n] === true || R[n] === false) && close(n, !R[n]) && !(known.has(n) && R[n])) A.toast(R[n] ? `🎁 上次送給「${x.to}」的「${x.s}」有寄到。` : `↩️ 上次送給「${x.to}」的「${x.s}」沒有寄出去，東西和活動券還給你了。`, 5000);
      try { if (window.Sync && Sync.push) Sync.push(); } catch (e) { /* */ }
    } finally { settling = false; }
  }
  async function deliver(toId, sel, b) {   // 扣東西和活動券 → 寄出；沒寄成就還回來。回傳 { ok, err, wait：還不確定有沒有寄到 }
    if (sending) return { ok: false, err: '上一份還在送，等一下。' };
    const A = api(), G = A.G(), items = picked(sel);
    if (!A.putBack || !A.same) return { ok: false, err: '網站剛更新，請先重新整理再送。東西都還在你這裡。' };   // 快取裡還是舊的 game.js
    if (!A.same()) return { ok: false, err: '別的分頁剛玩過，這一頁是舊的。請先重新整理再送，東西都還在。' };
    if (navigator.onLine === false) return { ok: false, err: '現在沒有網路，東西都還在你這裡。' };
    // 扣東西以前先確認別台沒有玩過更新的：舊的這一頁一存檔，會把別台剛玩的蓋掉（2026-12-22）
    sending = true; let cur = false; try { cur = await ready({ id: acc().id }); } catch (e) { /* 當成不確定 */ } finally { sending = false; }
    if (!cur) return { ok: false, err: '現在確認不了這一頁是不是最新的（別台可能剛玩過，或網路太慢），沒有送出。等一下再試，或重新整理。東西都還在你這裡。' };
    const t = (G.tickets || []).find(x => !x.u);
    if (!t) return { ok: false, err: '沒有活動券（練完一組新單字可以拿 1 張）' };
    if (b.c > (G.coins || 0) || b.ls > (G.ls || 0) || CNT.some(c => (b.q[c.f] || 0) > (G[c.f] || 0)) || (b.lu && !G.lu) || items.some(([k, n]) => { const x = can(k); return !x.ok || n > x.max; })) return { ok: false, err: '選的東西有的已經不在你這裡了，再選一次。' };
    if (b.c > LIMIT.c || b.ls > LIMIT.ls || CNT.some(c => (b.q[c.f] || 0) > LIMIT.q) || b.k.length > LIMIT.k) return { ok: false, err: `一次送太多了：金幣最多 ${fmt(LIMIT.c)}、靈石 ${fmt(LIMIT.ls)} 顆下品、每種材料 ${fmt(LIMIT.q)} 個、裝備和獎品 ${LIMIT.k} 件。` };
    sending = true; flying = b.n;
    try {
      const now = Date.now(), rec = { t: now, tk: now, id: acc().id, to: toId, s: b.s, c: b.c, ls: b.ls, q: b.q, lu: b.lu ? G.lu : 0, own: [], dup: {} };
      if (b.c) G.coins -= b.c; if (b.ls) G.ls = (G.ls || 0) - b.ls; for (const c of CNT) if (b.q[c.f]) G[c.f] = (G[c.f] || 0) - b.q[c.f]; if (b.lu) { const x = (G.dup || {})['lu:1'] || 0; if (x > 1) G.dup['lu:1'] = x - 1; else if (x) delete G.dup['lu:1']; else G.lu = 0; }   // 先送多的那座
      for (const [sk, n] of items) {
        const k = real(sk);
        if (sk.startsWith('own|')) {   // 這件離開了，淬鍊的標記（一階、二階、切換）一起拿走
          const id = k.slice(5), o = { id };
          for (const [f, m] of [['rf', G.rf], ['rf2', G.rf2], ['off', G.rfOff]]) if (m && m[id] !== undefined) { o[f] = m[id]; delete m[id]; }
          G.owned = G.owned.filter(x => x !== id); rec.own.push(o);
        } else { rec.dup[k] = n; G.dup[k] = (G.dup[k] || 0) - n; if (G.dup[k] <= 0) delete G.dup[k]; }
      }
      t.u = now; t.us = 'gift'; (G.gpd = G.gpd || {})[b.n] = rec;
      try { A.save(true); if (!A.same() || !((parse(localStorage.getItem('jhvocab-game:rpg')) || {}).gpd || {})[b.n]) throw 0; } catch (e) { close(b.n, true); return { ok: false, err: '存檔沒有存成功（這台的空間可能滿了），沒有送出，東西都還在你這裡。' }; }   // 沒有真的存進去就不寄：還回來
      try { A.hud(); } catch (e) { /* 只是畫面上的數字，出錯不能影響扣和還 */ }
      let r = await call({ act: 'send', to: toId, body: JSON.stringify(b) });
      if (r.status === 0 || r.status >= 500) {   // 沒回應：查一下是不是其實寄出了。清單還沒有也不能馬上還，可能還在路上；過 2 分鐘由 settle 再查一次才還
        const g = await arrived([[b.n, rec]]);
        if (g && g[b.n]) r = { status: 200 };
        else return { ok: false, wait: 1, err: `網路斷了，還不知道「${b.s}」有沒有寄到。過幾分鐘網站會自己再查：沒寄到的話，東西和活動券都會還給你。` };
      }
      if (r.status !== 200) {
        known.set(b.n, false); const back = await finish(b.n, rec);   // 東西還好了嗎；這一頁不是最新的就先不還，之後 settle 會還
        if (!back) return { ok: false, wait: 1, err: `「${b.s}」沒有送成功。過幾分鐘東西和活動券會自己還給你。` };
        return { ok: false, err: r.error === 'day limit' ? '今天送太多次了，明天再送吧。' : r.error === 'inbox full' ? '對方還有很多禮物沒收，等對方收了再送。' : r.error === 'no such id' ? '沒有這個代號。' : r.error === 'self' ? '不能送給自己。' : down ? '送禮物功能準備中（伺服器還沒開好），東西都還在你這裡。' : '沒有送成功（可能沒網路），東西都還在你這裡。' };
      }
      known.set(b.n, true); finish(b.n, rec);   // 不用等：扣的時候已經存好了
      try { localStorage.setItem(LAST(), toId); } catch (e) { /* */ }
      try { if (window.Sync && Sync.push) Sync.push(); } catch (e) { /* */ }
      try { A.buySound(); } catch (e) { /* */ }
      return { ok: true };
    } finally { sending = false; flying = ''; }
  }

  /* ---------- 儲物袋：點一下東西就跳出確認（2026-12-22 使用者） ----------
     o = { name, pic（HTML）, note, warn }；done(訊息) 送成功才叫 */
  function ask(ref, o, done) {
    const A = api(), c = can(ref); if (!A) return;
    if (!compass().on) { compassInfo(); return; }
    if (!c.ok) { A.toast(c.why, 2600); return; }
    const old = document.getElementById('gfAsk'); if (old) { if (sending) return; old.remove(); }
    const tk = () => (A.G().tickets || []).filter(t => !t.u).length;
    const el = document.createElement('div'); el.id = 'gfAsk';
    el.innerHTML = `<div class="gfa-card" role="dialog" aria-modal="true" aria-label="送禮物給朋友"><h3>💝 送禮物給朋友</h3>
      <div class="gfa-it"><div class="gfa-pic">${o.pic || '🎁'}</div><div><b>${esc(o.name)}</b>${o.note ? `<small>${esc(o.note)}</small>` : ''}</div></div>
      ${o.warn ? `<div class="gfa-warn">⚠️ ${esc(o.warn)}</div>` : ''}
      ${c.max > 1 ? `<div class="gfa-q"><b>送幾個？</b><button class="btn ghost" id="gfaM" aria-label="少一個">−</button><input type="number" inputmode="numeric" id="gfaQ" min="1" max="${c.max}" value="1" aria-label="送幾個"><button class="btn ghost" id="gfaP" aria-label="多一個">＋</button><small>你有 ${fmt(c.have)}${c.have > c.max ? `，一次最多 ${fmt(c.max)}` : ''}</small></div>` : ''}
      <label class="gfa-l" for="gfaTo">送給誰？${last() ? '<small>（上次送的朋友，可以改）</small>' : '<small>（打對方的代號）</small>'}</label>
      <input id="gfaTo" placeholder="對方的代號" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30">
      <p class="gfa-m" id="gfaMsg"></p>
      <p class="gfa-tk">🎟️ 會用掉 <b>1 張活動券</b>（你有 <b>${tk()}</b> 張）</p>
      <p class="gfa-err" id="gfaErr"></p>
      <div class="gfa-b"><button class="btn ghost" id="gfaNo">取消</button><button class="btn primary" id="gfaGo" disabled>確認送出</button></div></div>`;
    document.body.appendChild(el);
    const $ = id => el.querySelector('#' + id);
    let toOk = false, toId = '', seq = 0, tm = null, busy = false;
    const qty = () => (c.max > 1 ? Math.max(1, Math.min(c.max, Math.floor(+$('gfaQ').value || 1))) : 1);
    const gate = () => {
      const why = down ? '送禮物功能準備中（伺服器還沒開好）' : !login() ? '要先登入帳號才能送禮物' : !tk() ? '沒有活動券（練完一組新單字可以拿 1 張）' : '';
      if (why) $('gfaErr').textContent = why;
      $('gfaGo').disabled = busy || !!why || !toOk;
      $('gfaGo').textContent = busy ? '送出中…' : toOk ? `確認送出 ➜ ${toId}` : '確認送出';
      $('gfaNo').disabled = busy; el.querySelectorAll('input,.gfa-q .btn').forEach(x => (x.disabled = busy));
    };
    const look = async () => {
      const my = ++seq; toOk = false; $('gfaErr').textContent = ''; gate();
      if (!toId || !login()) { $('gfaMsg').textContent = ''; return; }
      $('gfaMsg').innerHTML = '<span class="muted">查詢中…</span>';
      const r = await checkTo(toId);
      if (my !== seq) return;
      toOk = r.ok; $('gfaMsg').innerHTML = r.html + (r.net && !down ? '<button class="btn ghost" id="gfaRe">再查一次</button>' : '');
      if ($('gfaRe')) $('gfaRe').onclick = look;
      gate();
    };
    $('gfaTo').value = toId = last();
    $('gfaTo').oninput = () => { clearTimeout(tm); seq++; toOk = false; toId = $('gfaTo').value.trim().toLowerCase(); $('gfaMsg').innerHTML = toId ? '<span class="muted">查詢中…</span>' : ''; $('gfaErr').textContent = ''; gate(); tm = setTimeout(look, 600); };
    if (c.max > 1) { const set = n => { $('gfaQ').value = Math.max(1, Math.min(c.max, n)); }; $('gfaM').onclick = () => set(qty() - 1); $('gfaP').onclick = () => set(qty() + 1); $('gfaQ').onchange = () => set(qty()); }
    const close = () => { if (busy) return; clearTimeout(tm); seq++; el.remove(); };
    $('gfaNo').onclick = close; el.onclick = e => { if (e.target === el) close(); };
    $('gfaGo').onclick = async () => {
      if (busy || !toOk) return;
      const n = qty(), to = toId, sel = { c: 0, ls: 0, q: {}, lu: 0, k: {} };
      if (ref === 'lu') sel.lu = 1; else if (ref.startsWith('q|')) sel.q[ref.slice(2)] = n; else sel.k[ref] = n;
      busy = true; $('gfaErr').textContent = ''; gate();
      let r; try { r = await deliver(to, sel, pack(sel, '')); } catch (e) { r = { ok: false, err: '這個現在送不出去，再試一次。' }; }
      busy = false;
      if (r.wait) { el.remove(); alert(r.err); if (document.querySelector('.g-bagpage')) done(''); return; }   // 還不確定：關掉，不能馬上再按一次
      if (!r.ok) { gate(); $('gfaErr').textContent = r.err; return; }
      el.remove(); done(`已經把「${o.name}」${n > 1 ? `×${n} ` : ''}送給「${to}」了！對方打開網站就會看到。`);
    };
    look();
  }

  async function sentLog() {   // 送出的紀錄
    const ul = document.getElementById('gfLog'); if (!ul) return;
    if (!login()) { ul.innerHTML = '<li class="muted">登入後才看得到</li>'; return; }
    const r = await call({ act: 'sent' });
    if (!document.body.contains(ul)) return;
    if (r.status !== 200) { ul.innerHTML = `<li class="muted">${down ? '準備中' : '載入不了（可能沒網路）'}</li>`; return; }
    const st = ['⏳ 還沒收', '✅ 已收下', '↩️ 退回了'];
    ul.innerHTML = (r.gifts || []).length ? r.gifts.map(x => { const b = parse(x.body) || {}; return `<li>${tdate(x.t)} 送給 <b>${esc(x.to)}</b>：${esc(b.s || summary(b))} — ${st[x.st] || ''}</li>`; }).join('') : '<li class="muted">還沒送過禮物</li>';
  }

  /* ---------- 商店分頁：送禮物 ---------- */
  // 從「🎁 去收下」（#gift）進來：馬上說「正在拿你的禮物」，不先給看鎖住的送禮頁（2026-12-23）
  let fromLink = location.hash === '#gift', rcvBack = null;
  async function receive(back) {
    const A = api(), at = {}; let r = null; rcvBack = null;
    const page = (h, btn) => { A.screen(`<div class="stack g-page" id="gfRcv"><div class="card gfc" style="text-align:center">${h}</div><div class="row">${btn || ''}<button class="btn ghost" id="gfRcvNo">← 回去</button></div></div>`, { crumb: '收禮物' }); const e = document.getElementById('gfRcv'); e._at = at; document.getElementById('gfRcvNo').onclick = back; };
    const here = () => { const e = document.getElementById('gfRcv'); return !!e && e._at === at; };   // 等的時候已經離開就不要拉回來
    page('<h3 style="margin:0">🎁 正在拿你的禮物…</h3>');
    const t0 = Date.now(); polling = true; try { r = await call({ act: 'inbox' }); } finally { polling = false; }
    const good = r.status === 200 && Array.isArray(r.gifts);
    if (good) inbox = withTries(r.gifts, t0);
    if (!here()) { if (good) bar(); return; }
    if (!good) {
      page('<h3 style="margin:0">現在連不上，還沒拿到禮物</h3><p>禮物還在，不會不見。</p>', '<button class="btn primary" id="gfRetry">🔄 再試一次</button>');
      document.getElementById('gfRetry').onclick = () => receive(back); rcvBack = back; return;
    }
    if (!inbox.length) return show(back);
    snoozed = {}; page('<h3 style="margin:0">🎁 有人送你禮物！</h3><p>按下面的「🎁 收下」就會拿到。</p>'); rcvBack = back; bar();
  }
  function show(back) {
    const A = api(); if (!A) return;
    if (fromLink) { fromLink = false; if (login() && !down) return receive(back); }
    const G = A.G(), me = () => show(back), cps = compass();
    if (SHOP_LOCK && !cps.on) {   // 還沒有傳物羅盤：不能送；收禮的提示條、送過的紀錄照舊
      A.screen(`<div class="stack g-page">${A.shopSwitch('gift')}
        <div class="card gfc"><h3 style="margin:0">🧭 送禮物要有傳物羅盤</h3>${compassHtml(cps)}${cps.got ? '<button class="btn primary big" id="gfcOn" style="width:100%">✨ 啟用</button>' : ''}</div>
        <div class="card gf-log"><b>📜 我送出的禮物</b><ul id="gfLog" style="margin:6px 0 0;padding-left:20px"><li class="muted">載入中…</li></ul></div>
        <div class="row"><button class="btn ghost" id="gfBackBtn">← 回去</button></div></div>`, { crumb: '送禮物' });
      A.bindShopSwitch(back); document.getElementById('gfBackBtn').onclick = back;
      const on = document.getElementById('gfcOn'); if (on) on.onclick = () => { if (compassOn()) me(); };
      sentLog(); if (inbox.length) bar();
      return;
    }
    const tk = (G.tickets || []).filter(t => !t.u).length;
    const sel = { c: 0, ls: 0, q: {}, lu: 0, k: {} };   // k: { 'own|gear:id' 或 'dup|獎品key': 個數 }
    // 可以送的東西：有的裝備（不是身上穿的、不是紀念品）、重複的獎品
    const gear = (G.owned || []).map(id => A.ITEM[id]).filter(it => it && can('own|gear:' + it.id).ok);
    const dups = Object.entries(G.dup || {}).filter(([k]) => can('dup|' + k).ok);
    const pic = x => { try { return x.pic ? x.pic(40) : ''; } catch (e) { return ''; } };
    A.screen(`<div class="stack g-page">
      ${A.shopSwitch('gift')}
      ${down ? '<p class="card">💝 送禮物功能準備中（伺服器還沒開好），過幾天再來看看！</p>' : ''}
      ${login() ? '' : '<p class="card">要先<b>登入帳號</b>（雲端同步的代號）才能送禮物和收禮物。</p>'}
      <p class="muted small" style="margin:0">送禮物給朋友：選好東西、打對方的代號，送一次用掉 1 張活動券。對方打開網站會看到「🎁 你送的禮物」，按「收下」才會拿到；對方也可以退回。</p>
      <div class="gf-wrap">
        <div class="gf-col gf-c1"><h3><span class="gf-step">1</span>選要送的東西</h3>
          <div class="gf-row"><label>💰 金幣</label><input type="number" id="gfC" min="0" max="${G.coins || 0}" step="100" value="0"><button class="btn ghost gf-max" id="gfCmax">全部</button><span class="muted small">有 ${fmt(G.coins || 0)}</span></div>
          <div class="gf-row"><label>${window.LS ? LS.icon('下品', 18) : '💎'} 靈石</label><input type="number" id="gfL" min="0" max="${G.ls || 0}" step="1" value="0"><span class="muted small">下品顆數，有 ${window.LS ? LS.full(G.ls || 0) : fmt(G.ls || 0)}</span></div>
          ${CNT.filter(c => (G[c.f] || 0) > 0).map(c => `<div class="gf-row"><label>${c.n}</label><input type="number" data-cnt="${c.f}" min="0" max="${G[c.f]}" step="1" value="0"><span class="muted small">有 ${fmt(G[c.f])}${c.d ? `（${c.d}）` : ''}</span></div>`).join('')}
          ${G.lu ? `<div class="gf-row"><label>🔥 玄鐵爐</label><label style="min-width:0;font-weight:400"><input type="checkbox" id="gfLu"> 送出（${(G.dup || {})['lu:1'] ? `你有 ${1 + G.dup['lu:1']} 座，送多的那座` : '送了自己就沒有了；字訣術還在'}）</label></div>` : ''}
          <div class="gf-list">
            ${gear.length ? '<div class="muted small">🛡️ 裝備（身上穿的不能送，先換下來）</div>' : ''}
            ${gear.map(it => { const x = A.prizeOf('gear:' + it.id) || { n: it.n }; return `<div class="gf-it" data-k="own|gear:${it.id}" data-max="1"><div class="gf-pic">${pic(x)}</div><div class="gf-n">${esc(it.n)}${(G.rf || {})[it.id] ? ' <span class="gf-cnt">（淬鍊過，送出後對方拿到的是原本的樣子）</span>' : ''}</div></div>`; }).join('')}
            ${dups.length ? '<div class="muted small" style="margin-top:6px">📦 重複的獎品</div>' : ''}
            ${dups.map(([k, n]) => { const x = A.prizeOf(k); return `<div class="gf-it" data-k="dup|${esc(k)}" data-max="${Math.min(n, LIMIT.k)}"><div class="gf-pic">${pic(x)}</div><div class="gf-n">${esc(x.n)} <span class="gf-cnt">有 ${n} 個</span></div>${n > 1 ? `<input type="number" min="1" max="${Math.min(n, LIMIT.k)}" value="1" data-q="dup|${esc(k)}" onclick="event.stopPropagation()">` : ''}</div>`; }).join('')}
            ${gear.length || dups.length ? '' : '<p class="muted small">沒有可以送的裝備或重複的獎品（身上穿的不能送）。可以送金幣或靈石。</p>'}
          </div>
        </div>
        <div class="gf-col gf-c2 gf-mid"><h3><span class="gf-step">3</span>確認送出</h3>
          <div class="gf-arrow">➜</div>
          <div class="gf-sum" id="gfSum"><span class="muted">還沒選東西</span></div>
          <p class="gf-tk">🎟️ 要用 <b>1 張活動券</b>（你有 <b>${tk}</b> 張）</p>
          <button class="btn primary gf-go" id="gfGo" disabled>🎁 確定送出</button>
          <p class="muted small" id="gfWhy" style="margin:6px 0 0"></p>
        </div>
        <div class="gf-col gf-c3"><h3><span class="gf-step">2</span>送給誰？</h3>
          <div class="gf-to"><input id="gfTo" placeholder="打對方的代號" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30"></div>
          <p id="gfToMsg" class="small" style="margin:6px 0"></p>
          <div class="gf-to"><input id="gfMsg" placeholder="想說的話（可以不寫，最多 30 字）" maxlength="30"></div>
        </div>
      </div>
      <div class="card gf-log"><b>📜 我送出的禮物</b><ul id="gfLog" style="margin:6px 0 0;padding-left:20px"><li class="muted">載入中…</li></ul></div>
      <div class="row"><button class="btn ghost" id="gfBackBtn">← 回去</button></div>
    </div>`, { crumb: '送禮物' });
    A.bindShopSwitch(back);
    document.getElementById('gfBackBtn').onclick = back;
    const $ = id => document.getElementById(id);
    let toOk = null, toId = '';
    const refresh = () => {
      sel.c = Math.min(G.coins || 0, LIMIT.c, Math.max(0, Math.floor(+$('gfC').value || 0)));
      sel.ls = Math.min(G.ls || 0, LIMIT.ls, Math.max(0, Math.floor(+$('gfL').value || 0)));
      document.querySelectorAll('input[data-cnt]').forEach(e => { sel.q[e.dataset.cnt] = Math.min(G[e.dataset.cnt] || 0, LIMIT.q, Math.max(0, Math.floor(+e.value || 0))); });
      sel.lu = $('gfLu') && $('gfLu').checked && G.lu ? 1 : 0;
      const items = Object.entries(sel.k).filter(([, n]) => n > 0);
      const lines = [];
      if (sel.c) lines.push(`💰 ${fmt(sel.c)} 金幣`);
      if (sel.ls) lines.push(`${window.LS ? LS.html(sel.ls) : sel.ls} 靈石`);
      for (const c of CNT) if (sel.q[c.f]) lines.push(`${c.n} ×${fmt(sel.q[c.f])}`);
      if (sel.lu) lines.push('🔥 玄鐵爐');
      for (const [k, n] of items) lines.push(`${esc(A.prizeOf(real(k)).n)}${n > 1 ? ' ×' + n : ''}`);
      $('gfSum').innerHTML = (lines.length ? lines.join('<br>') : '<span class="muted">還沒選東西</span>') + (toOk ? `<br>➜ 送給 <b>${esc(toId)}</b>` : '');
      let why = '';
      if (down) why = '伺服器還沒開好';
      else if (!login()) why = '要先登入帳號';
      else if (!lines.length) why = '先在左邊選要送的東西';
      else if (!toOk) why = '在右邊打對方的代號';
      else if (!tk) why = '沒有活動券（練完一組新單字可以拿 1 張）';
      $('gfWhy').textContent = why;
      $('gfGo').disabled = !!why;
    };
    $('gfC').oninput = refresh; $('gfL').oninput = refresh; document.querySelectorAll('input[data-cnt]').forEach(e => (e.oninput = refresh)); if ($('gfLu')) $('gfLu').onchange = refresh;
    $('gfCmax').onclick = () => { $('gfC').value = G.coins || 0; refresh(); };
    document.querySelectorAll('.gf-it').forEach(el => (el.onclick = () => {
      const k = el.dataset.k; const q = el.querySelector('input[data-q]');
      if (sel.k[k]) { delete sel.k[k]; el.classList.remove('on'); } else { sel.k[k] = q ? Math.max(1, Math.min(+el.dataset.max, +q.value || 1)) : 1; el.classList.add('on'); }
      refresh();
    }));
    document.querySelectorAll('input[data-q]').forEach(q => (q.oninput = () => { const k = q.dataset.q; if (sel.k[k]) { sel.k[k] = Math.max(1, Math.min(+q.max, Math.floor(+q.value || 1))); refresh(); } }));
    let chk = null, seq = 0;
    $('gfTo').oninput = () => {
      clearTimeout(chk); toOk = null; toId = $('gfTo').value.trim().toLowerCase(); refresh();
      const msg = $('gfToMsg');
      if (!toId) { msg.textContent = ''; return; }
      msg.innerHTML = '<span class="muted">查詢中…</span>';
      const my = ++seq;
      chk = setTimeout(async () => {
        const r = await checkTo(toId);
        if (my !== seq) return;
        if (!r.net) toOk = r.ok;
        msg.innerHTML = r.html;
        refresh();
      }, 600);
    };
    $('gfGo').onclick = () => send();
    async function send() {
      if (!tk || !toOk || sending) return;
      const b = pack(sel, $('gfMsg').value);
      if (!confirm(`確定要把\n${b.s}\n送給「${toId}」嗎？\n\n會用掉 1 張活動券（你有 ${tk} 張）。送出後東西就從你的存檔拿走。`)) return;
      $('gfGo').disabled = true; $('gfGo').textContent = '送出中…';
      const go = $('gfGo'), r = await deliver(toId, sel, b), back1 = () => { if (document.body.contains(go)) me(); };   // 等的時候已經離開就不要拉回來
      if (!r.ok) { alert(r.err); back1(); return; }
      A.toast(`🎁 已經送給「${toId}」了！對方打開網站就會看到。`, 3500);
      back1();
    }
    refresh();
    sentLog();
    if (inbox.length) bar();
  }

  window.Gift = { show, ask, can, compass, compassInfo, pic: compassPic, poll, settle, get down() { return down; } };
  // 打開網站：等 5 秒（雲端存檔先載入）查一次，之後每 3 分鐘、切回來時再查
  setTimeout(poll, 5000);
  setTimeout(settle, 6000); setInterval(settle, 30000); window.addEventListener('online', () => settle());   // 沒結清的寄送（沒有的話不會連網路）
  setInterval(poll, 180000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { poll(); settle(); } });
})();
