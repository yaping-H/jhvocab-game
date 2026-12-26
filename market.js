'use strict';
/* 🔨 拍賣區・玩家寄賣（2026-12-20 使用者）
   - 賣家把東西上架、自己定價（金幣），等別人買；看不到是誰賣的
   - 上架時東西就從存檔拿走（這段時間不能用）；還沒人買之前隨時可以下架拿回來
   - 買家照價錢買；賣家之後打開拍賣區領錢（扣 10% 手續費）
   - 可以寄賣（只有商店買不到的）：淬鍊過的裝備、紅豆丹、玄鐵爐、各種碎片、大魚以上的魚
   - 價錢：玩家自己定，沒有上限（最多 1 兆，只擋太大的數字）
   - 伺服器 worker /market（規格 market_spec.md）只管上架、買、下架、領錢；扣東西／加東西都在網頁的存檔做（跟送禮物一樣）
   - /market 還沒開（404）：顯示「拍賣區準備中」
   由 game.js 的拍賣區在打開時載入：Market.mount(el, refresh) */
(function () {
  if (window.Market) return;
  const API = 'https://jhvocab-pron.s41335.workers.dev/market';
  const FEE = 0.1, PMAX = 1e12;   // 2026-12-20 使用者：拍賣價不設上限，自由市場（只擋太大的數字）
  const parse = s => { try { return JSON.parse(s); } catch (e) { return null; } };
  const acc = () => parse(localStorage.getItem('jhvocab-sync')) || {};
  const login = () => { const a = acc(); return !!(a.id && a.pw); };
  const fmt = n => Math.round(+n || 0).toLocaleString('en-US');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const A = () => Game._mk;
  const CNT = [{ f: 'rbp', n: '🔴 紅豆丹', p: 10000 * 10000 }, { f: 'xf', n: '✨ 仙界碎片', p: 300000 }, { f: 'zf', n: '📜 字訣碎片', p: 300000 }, { f: 'xt', n: '⛏️ 玄鐵碎片', p: 300000 }];
  const LS_COIN = 10000, LU_COIN = 1000 * LS_COIN;

  async function call(body, ms = 12000) {
    const a = acc();
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({}, body, a.id && a.pw ? { id: a.id, pw: a.pw } : {})), signal: ctl.signal });
      let j = {}; try { j = await r.json(); } catch (e) { /* */ }
      return Object.assign({ status: r.status }, j);
    } catch (e) { return { status: 0 }; } finally { clearTimeout(to); }
  }

  // 可以上架的東西：[{ key, n, max（數量）, unit（每 1 個的商店價） }]
  // 2026-12-20 使用者「商店買得到的就不讓她寄賣，叫他去賣給商店」：
  //   不能寄賣：商店的裝備、靈石、重複的獎品（都是商店有的東西）、還沒長大的魚
  //   可以寄賣：紅豆丹、玄鐵爐、各種碎片、長成大魚以上的魚（商店買不到）
  function sellables() {
    const g = A(), G = g.G(), out = [];
    // 淬鍊過的裝備（2026-12-20 使用者「除非有淬鍊過，商店買不到的」）：沒穿在身上的才能賣，買的人拿到的也是淬鍊過的
    const worn = Object.values(G.eq || {});
    for (const id of Object.keys(G.rf || {})) {
      const it = g.ITEM[id]; if (!it || it.gift || !(G.owned || []).includes(id) || !g.RTIER || !g.RTIER[it.m]) continue;
      out.push({ key: 'own|gear:' + id, rf: id, n: '⚒️ ' + ((G.rf2 || {})[id] ? '極・' : '') + g.refName(it) + '（淬鍊過的' + it.n + '）' + (worn.includes(id) ? '・穿在身上，先換下來才能賣' : ''), max: 1, unit: (it.p || 0) + g.RTIER[it.m].cost * LS_COIN, worn: worn.includes(id) });
    }
    for (const c of CNT) if ((G[c.f] || 0) > 0) out.push({ key: 'q|' + c.f, n: c.n, max: G[c.f], unit: c.p });
    if (G.lu) out.push({ key: 'lu', n: '🔥 玄鐵爐' + ((G.dup || {})['lu:1'] ? `（你有 ${1 + G.dup['lu:1']} 座，先賣多的）` : ''), max: 1, unit: LU_COIN });
    try { if (typeof Tank !== 'undefined' && Tank.sellFish) for (const f of Tank.sellFish()) if (f.big) out.push({ key: 'fish|' + f.u, n: f.n, max: 1, unit: f.p }); } catch (e) { /* */ }
    return out;
  }
  // 包裹格式和送禮物一樣（gift.js），收的時候用同一套
  function pack(it, qty) {
    const g = A(), b = { v: 1, c: 0, ls: 0, q: {}, lu: 0, k: [], n: Math.random().toString(36).slice(2, 10) };
    if (it.key === 'ls') b.ls = qty;
    else if (it.key === 'lu') b.lu = 1;
    else if (it.key.startsWith('q|')) b.q[it.key.slice(2)] = qty;
    else if (it.key.startsWith('fish|')) b.f = [];   // 上架時才把魚拿出來放進去（take）
    else { const k = it.key.slice(it.key.indexOf('|') + 1); for (let i = 0; i < qty; i++) b.k.push(k); if (it.rf) { b.rf = [it.rf]; if ((A().G().rf2 || {})[it.rf]) b.rf2 = [it.rf]; } }
    b.kn = {}; for (const k of b.k) { const x = g.prizeOf(k); b.kn[k] = x ? x.n : '一件寶物'; }
    b.s = (qty > 1 ? `${it.n.replace(/（.*）/, '')} ×${fmt(qty)}` : it.n.replace(/（.*）/, ''));
    return b;
  }
  function take(it, qty, b) {   // 上架：從存檔拿走
    const G = A().G();
    if (it.key.startsWith('fish|')) { const f = Tank.takeFish(it.key.slice(5)); if (!f) return false; b.f = [f]; return true; }
    if (it.key === 'ls') G.ls -= qty;
    else if (it.key === 'lu') { const x = (G.dup || {})['lu:1'] || 0; if (x > 1) G.dup['lu:1'] = x - 1; else if (x) delete G.dup['lu:1']; else G.lu = 0; }
    else if (it.key.startsWith('q|')) { const f = it.key.slice(2); G[f] = (G[f] || 0) - qty; }
    else if (it.key.startsWith('own|')) { const id = it.key.slice(9); G.owned = G.owned.filter(x => x !== id); if (G.rf) delete G.rf[id]; if (G.rf2) delete G.rf2[id]; if (G.rfOff) delete G.rfOff[id]; }
    else { const k = it.key.slice(4); G.dup[k] = (G.dup[k] || 0) - qty; if (G.dup[k] <= 0) delete G.dup[k]; }
    return true;
  }
  // 上架失敗：只把剛才拿走的加回去（2026-12-22；以前整份蓋回舊的，等的時候送出、買到的會跟著變，二階也會不見）
  function untake(it, qty, b, was) {
    const G = A().G();
    if (it.key.startsWith('fish|')) (b.f || []).forEach(f => Tank.putFish(f));
    else if (it.key === 'ls') G.ls = (G.ls || 0) + qty;
    else if (it.key === 'lu') { if (G.lu) { G.dup = G.dup || {}; G.dup['lu:1'] = (G.dup['lu:1'] || 0) + 1; } else G.lu = was.lu; }
    else if (it.key.startsWith('q|')) { const f = it.key.slice(2); G[f] = (G[f] || 0) + qty; }
    else if (it.key.startsWith('own|')) {
      const id = it.key.slice(9), g = A(); if (g.putBack) return g.putBack(id, was);
      G.owned = G.owned || [];   // 快取裡還是舊的 game.js（沒有 putBack）：在這裡放回去
      if (G.owned.includes(id)) { G.dup = G.dup || {}; G.dup['gear:' + id] = (G.dup['gear:' + id] || 0) + 1; }
      else { G.owned.push(id); if (was.off) (G.rfOff = G.rfOff || {})[id] = was.off; }
      for (const f of ['rf', 'rf2']) if (was[f] && !(G[f] || {})[id]) (G[f] = G[f] || {})[id] = was[f];
    }
    else { const k = it.key.slice(4); G.dup = G.dup || {}; G.dup[k] = (G.dup[k] || 0) + qty; }
  }
  function give(b, own) {   // 買到／下架拿回來：放進存檔（跟收禮物一樣）
    const g = A(), G = g.G(), got = [];
    const ls = Math.max(0, Math.floor(+b.ls || 0)); if (ls) { G.ls = (G.ls || 0) + ls; got.push(window.LS ? LS.full(ls) + ' 靈石' : `${fmt(ls)} 顆下品靈石`); }
    for (const c of CNT) { const n = Math.max(0, Math.floor(+((b.q || {})[c.f]) || 0)); if (n) { G[c.f] = (G[c.f] || 0) + n; got.push(`${c.n} ×${n}`); } }
    if (b.lu) { if (G.lu) { /* KEEPDUP20261226 */ G.dup = G.dup || {}; G.dup['lu:1'] = (G.dup['lu:1'] || 0) + 1; got.push('🔥 玄鐵爐（你已經有一個了，放進「📦 重複的獎品」）'); } else { G.lu = 2; got.push('🔥 玄鐵爐'); } }
    for (const k of (Array.isArray(b.k) ? b.k : []).slice(0, 30)) {
      if (typeof k !== 'string' || /^(coin|ls):/.test(k) || !g.prizeOf(k)) continue;
      try { const x = g.grant(k); got.push(x.n + (x.dup ? '（你已經有了，放進「📦 重複的獎品」）' : '')); } catch (e) { /* */ }
    }
    for (const id of (Array.isArray(b.rf) ? b.rf : []).slice(0, 5)) if (g.ITEM[id] && (G.owned || []).includes(id)) { (G.rf = G.rf || {})[id] = Date.now(); if (G.rfOff) delete G.rfOff[id]; const x2 = (Array.isArray(b.rf2) ? b.rf2 : []).includes(id); if (x2) { (G.rf2 = G.rf2 || {})[id] = Date.now(); if (!own) (G.rf2p = G.rf2p || {})[id] = (G.rf2p || {})[id] || 1; /* NBOSS1225 買來的，不退淬鍊差額；自己下架的照退 */ } got.push('⚒️ 已經淬鍊過：' + (x2 ? '極・' : '') + g.refName(g.ITEM[id])); }
    for (const f of (Array.isArray(b.f) ? b.f : []).slice(0, 5)) { try { if (typeof Tank !== 'undefined' && Tank.putFish(f)) got.push('🐠 一條靈魚（放進靈魚池，滿了就放收納箱）'); } catch (e) { /* */ } }
    return got;
  }
  const saveAll = () => { const g = A(); g.save(true); g.hud(); try { if (window.Sync && Sync.push) Sync.push(); } catch (e) { /* */ } };

  function css() {
    if (document.getElementById('mkCss')) return;
    const s = document.createElement('style'); s.id = 'mkCss';
    s.textContent = `.mk-sec{margin:10px 0 0}.mk-sec h3{margin:0 0 6px}.mk-row{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--line,#dde2ee);border-radius:12px;margin:6px 0;background:var(--card,#fff)}
.mk-row .mk-n{flex:1;min-width:0}.mk-row .mk-p{font-weight:700;white-space:nowrap}.mk-row small{display:block;color:var(--muted,#6b7385)}.mk-form{display:flex;flex-direction:column;gap:8px;padding:10px;border:1px dashed var(--line,#dde2ee);border-radius:12px}
.mk-form select,.mk-form input{font:inherit;padding:8px;border-radius:10px;border:1px solid var(--line,#dde2ee);width:100%;box-sizing:border-box}.mk-note{font-size:13px;color:var(--muted,#6b7385)}.mk-bad{color:#d0473d;font-size:13px}`;
    document.head.appendChild(s);
  }

  async function mount(el, refresh) {
    css();
    el.innerHTML = '<p class="muted">拍賣區讀取中…</p>';
    const [br, mine] = await Promise.all([call({ act: 'browse' }), login() ? call({ act: 'mine' }) : Promise.resolve({ status: -1 })]);
    if (br.status === 404 || (br.status === 400 && br.error === 'act')) { el.innerHTML = '<div class="mk-sec"><h3>🏷️ 玩家寄賣</h3><p class="muted">拍賣區準備中，很快就可以把東西上架賣給別的玩家了。</p></div>'; return; }
    if (br.status !== 200) { el.innerHTML = '<div class="mk-sec"><h3>🏷️ 玩家寄賣</h3><p class="muted">連不上拍賣區，等一下再試。</p></div>'; return; }
    const G = A().G(), list = (br.list || []).filter(x => !x.mine), mineOn = (mine.on || []), sold = (mine.sold || []);
    const my = () => mount(el, refresh);
    const opts = sellables();
    el.innerHTML = `
      ${sold.length ? `<div class="mk-sec"><h3>💰 賣掉了！</h3>${sold.map(x => `<div class="mk-row"><div class="mk-n">${esc(x.s)}<small>賣了 ${fmt(x.price)}，扣 10% 手續費</small></div><button class="btn primary small-btn" data-claim="${esc(x.lid)}">領 💰 ${fmt(x.get)}</button></div>`).join('')}</div>` : ''}
      <div class="mk-sec"><h3>🏷️ 玩家寄賣中</h3>
        ${list.length ? list.map(x => `<div class="mk-row"><div class="mk-n">${esc(x.s)}</div><span class="mk-p">💰 ${fmt(x.price)}</span><button class="btn small-btn" data-buy="${esc(x.lid)}" ${G.coins >= x.price && login() ? '' : 'disabled'}>${login() ? (G.coins >= x.price ? '買' : '金幣不夠') : '登入才能買'}</button></div>`).join('') : '<p class="muted">現在沒有人在賣東西。</p>'}
      </div>
      ${mineOn.length ? `<div class="mk-sec"><h3>📋 我上架的</h3>${mineOn.map(x => `<div class="mk-row"><div class="mk-n">${esc(x.s)}<small>等人買中，這段時間不能用</small></div><span class="mk-p">💰 ${fmt(x.price)}</span><button class="btn ghost small-btn" data-off="${esc(x.lid)}">下架拿回來</button></div>`).join('')}</div>` : ''}
      <div class="mk-sec"><h3>➕ 我要寄賣</h3>
        ${!login() ? '<p class="muted">登入後才能寄賣。</p>' : !opts.length ? '<p class="muted">你現在沒有可以寄賣的東西。</p>' : `<div class="mk-form">
          <select id="mkIt">${opts.map((o, i) => `<option value="${i}">${esc(o.n)}${o.max > 1 ? `（有 ${fmt(o.max)}）` : ''}</option>`).join('')}</select>
          <label id="mkQl">數量 <input id="mkQ" type="number" inputmode="numeric" min="1" value="1"></label>
          <label>價錢（金幣） <input id="mkP" type="number" inputmode="numeric" min="1" placeholder="自己定價"></label>
          <div class="mk-note" id="mkInfo"></div>
          <button class="btn primary" id="mkGo">上架</button></div>`}
        <p class="mk-note">可以寄賣的是商店買不到的東西：紅豆丹、玄鐵爐、各種碎片、淬鍊過的裝備、養成大魚的魚。商店買得到的（裝備、靈石、重複的獎品）請賣給商店。看不到是誰賣的。上架的東西會先從你身上拿走，有人買之前隨時可以下架拿回來。賣掉後扣 10% 手續費，回到拍賣區領錢。</p>
      </div>`;
    el.querySelectorAll('[data-claim]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      const r = await call({ act: 'claim', lid: b.dataset.claim });
      const G2 = A().G(); G2.mkc = G2.mkc || [];
      if (r.status === 200 && r.get > 0 && !G2.mkc.includes(b.dataset.claim)) {
        G2.coins = (G2.coins || 0) + Math.floor(r.get); G2.mkc.push(b.dataset.claim); if (G2.mkc.length > 300) G2.mkc = G2.mkc.slice(-300);
        saveAll(); A().buySound(); A().toast(`💰 領到 ${fmt(r.get)} 金幣！`, 2600);
      } else if (r.status !== 200 && r.error !== 'claimed') { alert(r.error === 'no such' ? '找不到這筆，可能已經領過了。' : '沒有連上網路，等一下再試。'); }
      my();
    });
    el.querySelectorAll('[data-buy]').forEach(b => b.onclick = async () => {
      const x = list.find(y => y.lid === b.dataset.buy); if (!x) return;
      const G2 = A().G();
      if (G2.coins < x.price) return;
      if (!confirm(`要花 ${fmt(x.price)} 金幣買「${x.s}」嗎？`)) return;
      b.disabled = true; b.textContent = '購買中…';
      const r = await call({ act: 'buy', lid: x.lid });
      if (r.status !== 200 || !r.body) { alert(r.error === 'gone' ? '慢了一步，這件已經被買走或下架了。' : r.error === 'self' ? '這是你自己上架的。' : '沒有連上網路，等一下再試。'); return my(); }
      G2.mkb = G2.mkb || [];
      if (!G2.mkb.includes(x.lid)) {
        G2.coins -= Math.floor(r.price || x.price); G2.mkb.push(x.lid); if (G2.mkb.length > 300) G2.mkb = G2.mkb.slice(-300);
        const got = give(parse(r.body) || {}); saveAll(); A().buySound();
        alert(`🎉 買到了：\n${got.join('\n') || x.s}`);
      }
      my(); if (refresh) refresh();
    });
    el.querySelectorAll('[data-off]').forEach(b => b.onclick = async () => {
      if (!confirm('要下架，把東西拿回來嗎？')) return;
      b.disabled = true;
      const r = await call({ act: 'unlist', lid: b.dataset.off });
      if (r.status !== 200 || !r.body) { alert(r.error === 'gone' ? '已經有人買走了，回拍賣區領錢吧。' : '沒有連上網路，等一下再試。'); return my(); }
      const G2 = A().G(); G2.mku = G2.mku || [];
      if (!G2.mku.includes(b.dataset.off)) { G2.mku.push(b.dataset.off); if (G2.mku.length > 300) G2.mku = G2.mku.slice(-300); const got = give(parse(r.body) || {}, true); saveAll(); A().toast('拿回來了：' + got.join('、'), 2600); }
      my(); if (refresh) refresh();
    });
    const sel = el.querySelector('#mkIt');
    if (sel) {
      const q = el.querySelector('#mkQ'), p = el.querySelector('#mkP'), info = el.querySelector('#mkInfo'), go = el.querySelector('#mkGo');
      const cur = () => opts[+sel.value];
      const upd = () => {
        const o = cur(), n = Math.max(1, Math.min(o.max, Math.floor(+q.value || 1))), max = PMAX, pr = Math.floor(+p.value || 0);
        el.querySelector('#mkQl').style.display = o.max > 1 ? '' : 'none';
        const bad = !pr ? '' : pr > max ? `<div class="mk-bad">價錢太大了，最多 ${fmt(max)}</div>` : '';
        info.innerHTML = `參考：商店價大約 💰 ${fmt(o.unit * n)}，價錢你自己定。${pr ? `賣掉後你拿到 💰 ${fmt(Math.floor(pr * (1 - FEE)))}。` : ''}${bad}`;
        go.disabled = !pr || pr > max || n < 1;
      };
      sel.onchange = () => { q.value = 1; upd(); }; q.oninput = upd; p.oninput = upd; upd();
      go.onclick = async () => {
        if (cur().worn) { alert('這件穿在身上，先到「我的角色」換下來才能賣。'); return; }
        const o = cur(), n = Math.max(1, Math.min(o.max, Math.floor(+q.value || 1))), pr = Math.floor(+p.value || 0);
        if (!pr || pr > PMAX) return;
        const b = pack(o, n);
        if (!confirm(`要把「${b.s}」用 ${fmt(pr)} 金幣上架嗎？\n上架後東西先從你身上拿走，有人買之前可以下架拿回來。`)) return;
        const G2 = A().G();
        const oid = o.key.startsWith('own|') ? o.key.slice(9) : '', was = { lu: G2.lu, rf: (G2.rf || {})[oid], rf2: (G2.rf2 || {})[oid], off: (G2.rfOff || {})[oid] };   // 失敗時要照原樣還
        if (!take(o, n, b)) { alert('找不到這條魚了。'); return my(); }
        A().save(true); A().hud();
        go.disabled = true; go.textContent = '上架中…';
        const r = await call({ act: 'list', body: JSON.stringify(b), s: b.s, price: pr });
        if (r.status !== 200 || !r.lid) {
          untake(o, n, b, was); A().save(true); A().hud();
          alert(r.error === 'too many' ? '你已經有 10 件在拍賣了，先等賣掉或下架。' : r.error === 'day limit' ? '今天上架太多次了，明天再來。' : '沒有上架成功（可能沒網路），東西還在你身上。');
          return my();
        }
        saveAll(); A().buySound(); A().toast(`🏷️ 「${b.s}」上架了！`, 2600);
        my(); if (refresh) refresh();
      };
    }
  }
  window.Market = { mount };
})();
