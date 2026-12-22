'use strict';
/* 送禮物（2026-12-18 使用者）：用戶互送金幣、靈石、裝備、重複的獎品
   - 商店多一個分頁「💝 送禮物」：左邊選物品 → 中間確認送出 → 右邊打對方的代號；送一次要用掉 1 張活動券
   - 收件人打開網站時，下面跳出「🎁 某某送你…」，按「收下」才放進存檔（也可以「退回」）
   - 伺服器（worker /gift）只當郵局：存包裹、只能領一次；扣東西／加東西都在網頁的存檔做
   - 冒險版（和單字術的 /play/ 遊戲頁）：完整功能
   - 一般版、單字術首頁（沒有遊戲存檔）：只顯示「🎁 有人送你禮物」，收下要到遊戲頁（存檔在那裡）；退回可以直接按
   - 伺服器還沒開 /gift（404）時：完全不顯示提示，商店分頁寫「準備中」，不影響其他功能 */
(function () {
  if (window.Gift) return;
  const API = 'https://jhvocab-pron.s41335.workers.dev/gift';
  const DEV = (() => { let d = localStorage.getItem('gift-dev'); if (!d) { d = Math.random().toString(36).slice(2, 12); try { localStorage.setItem('gift-dev', d); } catch (e) { /* */ } } return d; })();   // 這台裝置的編號（2026-12-22）
  // 這台按過「收下」但沒等到回應的禮物（斷線）：再按一次伺服器會說「收過了」，這種才可以補放進存檔；別台收過的不放（不會變兩份）
  const TRY = 'gift-try';
  const tries = () => parse(localStorage.getItem(TRY)) || {};
  const setTry = (gid, g) => { const o = tries(); if (g) o[gid] = { id: acc().id, g }; else delete o[gid]; try { localStorage.setItem(TRY, JSON.stringify(o)); } catch (e) { /* */ } };
  const parse = s => { try { return JSON.parse(s); } catch (e) { return null; } };
  const acc = () => parse(localStorage.getItem('jhvocab-sync')) || {};
  const login = () => { const a = acc(); return !!(a.id && a.pw); };
  const fmt = n => Math.round(+n || 0).toLocaleString('en-US');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const api = () => (typeof Game !== 'undefined' && Game._gift) ? Game._gift : null;   // 有遊戲存檔的頁面
  const LIMIT = { c: 10000000, ls: 100000, k: 30 };   // 一份禮物最多（收的時候也檢查）
  let down = false;   // 伺服器還沒開 /gift
  // 數量型的寶物（2026-12-19 使用者：紅豆丹不能賣可以送；碎片、玄鐵爐可以送；只有字訣術不能送）
  const CNT = [{ f: 'rbp', n: '🔴 紅豆丹', d: '不能賣，可以送' }, { f: 'xf', n: '✨ 仙界碎片' }, { f: 'zf', n: '📜 字訣碎片' }, { f: 'xt', n: '⛏️ 玄鐵碎片' }];
  const LU_LS = 1000;   // 玄鐵爐的價錢（1 顆極品靈石＝1,000 顆下品）：收的人已經有爐子就換成這個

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
  document.head.appendChild(css);

  /* ---------- 收禮：下面的提示條 ---------- */
  let inbox = [], polling = false, snoozed = {};
  async function poll() {
    if (polling || down || !login() || document.hidden) return;
    polling = true;
    try {
      const r = await call({ act: 'inbox' });
      if (r.status === 200 && Array.isArray(r.gifts)) { inbox = withTries(r.gifts); bar(); }
    } finally { polling = false; }
  }
  // 伺服器說還沒收 → 剛才那次沒送到，不用補；伺服器清單裡沒有了 → 可能是這台收了但回應斷掉，留在提示條讓使用者再按一次（不然禮物會不見）
  let taking = 0;
  function withTries(list) {
    const o = tries(), out = list.slice(), G = api() && api().G();
    for (const [k, x] of Object.entries(o)) {
      if (+k === taking || !x || !x.g || x.id !== acc().id) continue;
      if (list.some(y => y.gid === +k)) setTry(k, null);
      else if (G) { if ((G.gin || []).includes(+k)) setTry(k, null); else out.push(x.g); }
    }
    return out;
  }
  function bar() {
    const old = document.getElementById('gfBar');
    const g = inbox.find(x => !snoozed[x.gid]);
    if (!g) { if (old) old.remove(); return; }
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
  async function take(g) {
    const A = api(); if (!A) return;
    const btn = document.getElementById('gfTake'); if (btn) { btn.disabled = true; btn.textContent = '收下中…'; }
    const mine = !!tries()[g.gid]; setTry(g.gid, g); taking = g.gid;
    const r = await call({ act: 'take', gid: g.gid, dv: DEV });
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
    let msg = '';
    if (G.gin.includes(g.gid) || (r.again && !mine)) msg = '這份禮物之前已經收過了（可能在另一台裝置）。';
    else {
      const b = parse(r.body) || {};
      const got = [];
      const c = Math.min(LIMIT.c, Math.max(0, Math.floor(+b.c || 0))), ls = Math.min(LIMIT.ls, Math.max(0, Math.floor(+b.ls || 0)));
      if (c) { G.coins = (G.coins || 0) + c; got.push(`💰 ${fmt(c)} 金幣`); }
      if (ls) { G.ls = (G.ls || 0) + ls; got.push(LS.full(ls) + ' 靈石'); }
      for (const cc of CNT) { const n = Math.min(1000, Math.max(0, Math.floor(+((b.q || {})[cc.f]) || 0))); if (n) { G[cc.f] = (G[cc.f] || 0) + n; got.push(`${cc.n} ×${n}`); } }
      if (b.lu) { if (G.lu) { G.ls = (G.ls || 0) + LU_LS; got.push('🔥 玄鐵爐（你已經有一個了，換成 1 顆極品靈石）'); } else { G.lu = 2; got.push('🔥 玄鐵爐'); } }
      for (const k of (Array.isArray(b.k) ? b.k : []).slice(0, LIMIT.k)) {
        if (typeof k !== 'string' || /^(coin|ls):/.test(k) || !A.prizeOf(k)) continue;
        try { const x = A.grant(k); got.push(x.n + (x.dup ? '（你已經有了，放進「📦 重複的獎品」）' : '')); } catch (e) { /* */ }
      }
      G.gin.push(g.gid); if (G.gin.length > 300) G.gin = G.gin.slice(-300);
      A.save(true); A.hud();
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

  /* ---------- 商店分頁：送禮物 ---------- */
  function show(back) {
    const A = api(); if (!A) return;
    const G = A.G(), me = () => show(back);
    const tk = (G.tickets || []).filter(t => !t.u).length;
    const sel = { c: 0, ls: 0, q: {}, lu: 0, k: {} };   // k: { 'own|gear:id' 或 'dup|獎品key': 個數 }
    const real = sk => sk.slice(sk.indexOf('|') + 1);
    // 可以送的東西：有的裝備（不是身上穿的、不是紀念品）、重複的獎品
    const gear = (G.owned || []).map(id => A.ITEM[id]).filter(it => it && !it.gift && G.eq[it.s] !== it.id);
    const dups = Object.entries(G.dup || {}).filter(([k, n]) => n > 0 && A.prizeOf(k));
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
          ${G.lu ? `<div class="gf-row"><label>🔥 玄鐵爐</label><label style="min-width:0;font-weight:400"><input type="checkbox" id="gfLu"> 送出（送了自己就沒有了；字訣術還在）</label></div>` : ''}
          <div class="gf-list">
            ${gear.length ? '<div class="muted small">🛡️ 裝備（身上穿的不能送，先換下來）</div>' : ''}
            ${gear.map(it => { const x = A.prizeOf('gear:' + it.id) || { n: it.n }; return `<div class="gf-it" data-k="own|gear:${it.id}" data-max="1"><div class="gf-pic">${pic(x)}</div><div class="gf-n">${esc(it.n)}${(G.rf || {})[it.id] ? ' <span class="gf-cnt">（淬鍊過，送出後對方拿到的是原本的樣子）</span>' : ''}</div></div>`; }).join('')}
            ${dups.length ? '<div class="muted small" style="margin-top:6px">📦 重複的獎品</div>' : ''}
            ${dups.map(([k, n]) => { const x = A.prizeOf(k); return `<div class="gf-it" data-k="dup|${esc(k)}" data-max="${n}"><div class="gf-pic">${pic(x)}</div><div class="gf-n">${esc(x.n)} <span class="gf-cnt">有 ${n} 個</span></div>${n > 1 ? `<input type="number" min="1" max="${n}" value="1" data-q="dup|${esc(k)}" onclick="event.stopPropagation()">` : ''}</div>`; }).join('')}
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
      sel.c = Math.min(G.coins || 0, Math.max(0, Math.floor(+$('gfC').value || 0)));
      sel.ls = Math.min(G.ls || 0, Math.max(0, Math.floor(+$('gfL').value || 0)));
      document.querySelectorAll('input[data-cnt]').forEach(e => { sel.q[e.dataset.cnt] = Math.min(G[e.dataset.cnt] || 0, Math.max(0, Math.floor(+e.value || 0))); });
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
        const r = await call({ act: 'check', to: toId });
        if (my !== seq) return;
        if (r.status === 200) { toOk = !!r.exists; msg.innerHTML = r.self ? '<span class="gf-bad">這是你自己的代號喔</span>' : r.exists ? `<span class="gf-ok">✓ 找到「${esc(toId)}」</span>` : '<span class="gf-bad">✗ 沒有這個代號，再檢查一下</span>'; }
        else msg.innerHTML = down ? '<span class="gf-bad">送禮物功能準備中</span>' : '<span class="gf-bad">查不到（可能沒網路）</span>';
        refresh();
      }, 600);
    };
    $('gfGo').onclick = () => send();
    async function send() {
      const items = Object.entries(sel.k).filter(([, n]) => n > 0);
      const t = (G.tickets || []).find(x => !x.u);
      if (!t || !toOk) return;
      const keys = []; for (const [k, n] of items) for (let i = 0; i < n; i++) keys.push(real(k));
      const b = { v: 1, c: sel.c, ls: sel.ls, q: Object.fromEntries(Object.entries(sel.q).filter(([, n]) => n > 0)), lu: sel.lu, k: keys, m: $('gfMsg').value.trim().slice(0, 30), n: Math.random().toString(36).slice(2, 10) };
      b.kn = {}; for (const k of keys) b.kn[k] = A.prizeOf(k).n;
      b.s = summary(b);
      if (!confirm(`確定要把\n${b.s}\n送給「${toId}」嗎？\n\n會用掉 1 張活動券（你有 ${tk} 張）。送出後東西就從你的存檔拿走。`)) return;
      // 先從自己的存檔扣掉（失敗會還回來）
      // 還回來：一樣一樣加回去（等回應時可能又賺了金幣、收了別人的禮物，不能整份蓋回舊的）
      const own = items.filter(([sk]) => sk.startsWith('own|')).map(([sk]) => { const id = real(sk).slice(5); return { id, rf: (G.rf || {})[id], off: (G.rfOff || {})[id] }; });
      const undo = () => {
        const G = A.G();
        G.coins = (G.coins || 0) + b.c; G.ls = (G.ls || 0) + b.ls;
        for (const c of CNT) if (b.q[c.f]) G[c.f] = (G[c.f] || 0) + b.q[c.f];
        if (b.lu) { if (G.lu) G.ls += LU_LS; else G.lu = lu0; }
        for (const o of own) {
          if (!G.owned.includes(o.id)) { G.owned.push(o.id); if (o.rf !== undefined) (G.rf = G.rf || {})[o.id] = o.rf; if (o.off !== undefined) (G.rfOff = G.rfOff || {})[o.id] = o.off; }
          else { G.dup = G.dup || {}; G.dup['gear:' + o.id] = (G.dup['gear:' + o.id] || 0) + 1; }
        }
        for (const [sk, n] of items) if (sk.startsWith('dup|')) { const k = real(sk); G.dup = G.dup || {}; G.dup[k] = (G.dup[k] || 0) + n; }
        const t2 = (G.tickets || []).find(x => x === t || (x.us === 'gift' && x.u === tu)); if (t2) { delete t2.u; delete t2.us; }
        A.save(true); A.hud();
      };
      const lu0 = G.lu, tu = Date.now();
      G.coins -= b.c; G.ls = (G.ls || 0) - b.ls; for (const c of CNT) G[c.f] = (G[c.f] || 0) - (b.q[c.f] || 0); if (b.lu) G.lu = 0;
      for (const [sk, n] of items) {
        const k = real(sk);
        if (sk.startsWith('own|')) { const id = k.slice(5); G.owned = G.owned.filter(x => x !== id); if (G.rf) delete G.rf[id]; if (G.rfOff) delete G.rfOff[id]; }
        else { G.dup[k] = (G.dup[k] || 0) - n; if (G.dup[k] <= 0) delete G.dup[k]; }
      }
      t.u = tu; t.us = 'gift';
      A.save(true); A.hud();
      $('gfGo').disabled = true; $('gfGo').textContent = '送出中…';
      let r = await call({ act: 'send', to: toId, body: JSON.stringify(b) });
      if (r.status === 0) {   // 沒回應：查一下是不是其實寄出了
        const s = await call({ act: 'sent' });
        if (s.status === 200 && (s.gifts || []).some(x => (parse(x.body) || {}).n === b.n)) r = { status: 200 };
      }
      if (r.status !== 200) {
        undo();
        alert(r.error === 'day limit' ? '今天送太多次了，明天再送吧。' : r.error === 'inbox full' ? '對方還有很多禮物沒收，等對方收了再送。' : r.error === 'no such id' ? '沒有這個代號。' : down ? '送禮物功能準備中（伺服器還沒開好），東西都還在你這裡。' : '沒有送成功（可能沒網路），東西都還在你這裡。');
        me(); return;
      }
      try { if (window.Sync && Sync.push) Sync.push(); } catch (e) { /* */ }
      try { A.buySound(); } catch (e) { /* */ }
      A.toast(`🎁 已經送給「${toId}」了！對方打開網站就會看到。`, 3500);
      me();
    }
    refresh();
    // 送出的紀錄
    (async () => {
      const ul = $('gfLog'); if (!ul) return;
      if (!login()) { ul.innerHTML = '<li class="muted">登入後才看得到</li>'; return; }
      const r = await call({ act: 'sent' });
      if (!document.body.contains(ul)) return;
      if (r.status !== 200) { ul.innerHTML = `<li class="muted">${down ? '準備中' : '載入不了（可能沒網路）'}</li>`; return; }
      const st = ['⏳ 還沒收', '✅ 已收下', '↩️ 退回了'];
      ul.innerHTML = (r.gifts || []).length ? r.gifts.map(x => { const b = parse(x.body) || {}; return `<li>${tdate(x.t)} 送給 <b>${esc(x.to)}</b>：${esc(b.s || summary(b))} — ${st[x.st] || ''}</li>`; }).join('') : '<li class="muted">還沒送過禮物</li>';
    })();
    if (inbox.length) bar();
  }

  window.Gift = { show, poll, get down() { return down; } };
  // 打開網站：等 5 秒（雲端存檔先載入）查一次，之後每 3 分鐘、切回來時再查
  setTimeout(poll, 5000);
  setInterval(poll, 180000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
})();
