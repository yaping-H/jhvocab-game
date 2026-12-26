'use strict';
/* 沒有冒險版遊戲的網站（單字術-影音互動）也能賺金幣：
   - 看影片學單字答對時（cnnread.js 呼叫 Game.earn），和冒險版同樣的規則：同一個字＋題型每天只算一次
   - 賺到的記在「<存檔版本>:coinx」= { d: { 裝置: { 日期: 金幣 } } }，跟著代號同步（sync.js 取大的合併，不會少算）
   - 冒險版打開時（game.js credit）把還沒算進去的加到冒險版的金幣，在商店、靈魚池都能用
   - 上方的 💰 顯示：冒險版的金幣＋還沒算進去的 */
(function () {
  if (typeof window.Game !== 'undefined') return;   // 冒險版自己有 Game
  const sc = document.querySelector('script[data-ver]');
  const VER = (sc && sc.dataset.ver) || 'jhvocab';
  const KEY = VER + ':coinx', RPG = 'jhvocab-game:rpg', DAY = 'coinx-day', DEV = 'coinx-dev';
  const SHOP = (window.SITE && window.SITE.shop) || '';
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const parse = s => { try { return JSON.parse(s); } catch (e) { return null; } };
  const fmt = n => Math.round(n).toLocaleString('en-US');
  // 上面一排的金幣用縮寫：120,400 → 120k（2026-12-15 使用者）
  const kfmt = n => { n = Math.max(0, Math.round(n)); return n >= 1e6 ? (Math.floor(n / 1e5) / 10) + 'M' : n >= 1e4 ? Math.floor(n / 1000) + 'k' : n >= 1000 ? (Math.floor(n / 100) / 10) + 'k' : String(n); };
  let dev = localStorage.getItem(DEV);
  if (!dev) { dev = Math.random().toString(36).slice(2, 10); localStorage.setItem(DEV, dev); }

  const ledger = () => parse(localStorage.getItem(KEY)) || { d: {} };
  function total(x) {
    let t = 0;
    for (const days of Object.values((x || ledger()).d || {})) for (const n of Object.values(days || {})) t += +n || 0;
    return t;
  }
  function balance() {
    const g = parse(localStorage.getItem(RPG)) || {};
    return (g.coins || 0) + Math.max(0, total() - (g.ext || 0));
  }
  function earn(k, n) {
    if (!k || !(n > 0)) return 0;
    const t = today();
    let day = parse(localStorage.getItem(DAY));
    if (!day || day.d !== t) day = { d: t, k: {} };   // 只留今天的
    if (day.k[k]) return 0;
    day.k[k] = 1;
    localStorage.setItem(DAY, JSON.stringify(day));
    const x = ledger();
    x.d = x.d || {};
    const m = x.d[dev] = x.d[dev] || {};
    m[t] = (m[t] || 0) + n;
    { // EXCOIN20261223 段考：記下這台領過金幣的題，兩台同時答同一題時 sync.js 會扣掉重複的
      const e = String(k).match(/^exam:([^:]+):([\d.]+)$/);
      if (e) { const o = (x.ex = x.ex || {})[e[1]] = (x.ex || {})[e[1]] || {}, a = String(o[dev] || '').split(''); for (const q of e[2].split('.').map(Number)) { const i = (q - 1) >> 2; while (a.length <= i) a.push('0'); a[i] = (parseInt(a[i], 16) | (1 << ((q - 1) & 3))).toString(16); } o[dev] = a.join(''); }
    }
    localStorage.setItem(KEY, JSON.stringify(x));
    hud(true);
    float(n);
    return n;
  }

  const st = document.createElement('style');
  { const t = document.getElementById('title'); if (t) t.textContent = t.textContent.replace('-影音互動', ''); }   // 最上面只寫「單字術」（2026-12-15 使用者）
  st.textContent = `#coinHud { font-weight:800; color:#8a5a00; background:#fff4d6; border:2px solid #f1c04a; border-radius:10px; padding:3px 10px; font-size:16px; white-space:nowrap; text-decoration:none; }
  #coinHud.bump { animation: cx-bump .45s ease-out; }
  @keyframes cx-bump { 0% { transform:scale(1); } 40% { transform:scale(1.25); } 100% { transform:scale(1); } }
  .cx-float { position:fixed; z-index:9999; font-weight:800; color:#c98a00; pointer-events:none; animation: cx-up 1s ease-out forwards; }
  @keyframes cx-up { from { opacity:1; transform:translateY(0); } to { opacity:0; transform:translateY(-40px); } }
  @media (max-width: 600px) { #coinHud { font-size:14px; padding:2px 7px; } }
  #coinHud.shopnew { animation: shopNewB .9s ease-in-out infinite; }
  @keyframes shopNewB { 0%,100% { box-shadow: 0 0 0 1px rgba(255,196,0,.4); } 50% { box-shadow: 0 0 0 3px rgba(255,196,0,.9), 0 0 10px 2px rgba(255,196,0,.55); transform: scale(1.06); } }
  #shopTip { position:fixed; z-index:9001; background:#f59f00; color:#fff; border-radius:12px; padding:7px 12px; font:800 15px/1.2 sans-serif; box-shadow:0 4px 14px rgba(0,0,0,.25); text-decoration:none; white-space:nowrap; animation: shopTipT 1.2s ease-in-out infinite; }
  #shopTip::before { content:""; position:absolute; top:-7px; left:calc(var(--ax, 50%) - 7px); border:7px solid transparent; border-top:0; border-bottom-color:#f59f00; }
  @keyframes shopTipT { 50% { transform:translateY(3px); } }`;
  document.head.appendChild(st);

  // 商店有新商品：💰 一直閃＋「商店有新商品」，按了別的地方提示字就收；進過商店 💰 才停（2026-12-18 使用者）
  // 以後上新商品，SHOP_NEW 改成新名字（冒險版 game.js 的 SHOP_NEW 也要一起改）
  const SHOP_NEW = 'lu1';
  const SHOP_NEW_N = '玄鐵爐';   // 提示寫出新商品名稱（2026-12-18 使用者：「xxx 上架了，快來體驗」）
  let shopTipGone = false;
  function shopNewHint(el) {
    let seen = ''; try { seen = localStorage.getItem('jhvocab-game:shopseen') || ''; } catch (e) { /* */ }
    const on = seen !== SHOP_NEW;
    el.classList.toggle('shopnew', on);
    if (SHOP && el.dataset.ret) el.href = SHOP + el.dataset.ret + (on ? '#shopnew' : '#shop');   // 有新商品：直接開新商品那一頁
    // 點過 💰 或提示：算看過了，不再閃，等下一批新商品（2026-12-18 使用者）
    const seenNow = () => { try { localStorage.setItem('jhvocab-game:shopseen', SHOP_NEW); } catch (e) { /* */ } el.classList.remove('shopnew'); const x = document.getElementById('shopTip'); if (x) x.remove(); shopTipGone = true; };
    if (!el.dataset.sn) { el.dataset.sn = '1'; el.addEventListener('click', () => { if (el.classList.contains('shopnew')) seenNow(); }, true); }
    let t = document.getElementById('shopTip');
    const busy = () => document.querySelector('#fc, .cnr-play, .pr, #plQ, .rl-ov, .novel-full');
    if (!on || shopTipGone || busy()) { if (t) t.remove(); return; }
    if (t) return;
    t = document.createElement('a'); t.id = 'shopTip'; t.textContent = `🛒 ${SHOP_NEW_N}上架了，快來體驗！`;
    t.href = SHOP + '?ret=' + encodeURIComponent(location.origin + location.pathname + '#cnr') + '#shopnew';
    t.onclick = () => seenNow();
    document.body.appendChild(t);
    const place = () => { if (busy()) { shopTipGone = true; t.remove(); return; } const r = el.getBoundingClientRect(); if (!r.width) { t.style.display = 'none'; return; } t.style.display = '';
      const ev = document.getElementById('evtTip'), eb = ev && ev.style.display !== 'none' ? ev.getBoundingClientRect() : null;
      t.style.top = ((eb && eb.bottom > r.bottom ? eb.bottom : r.bottom) + 8) + 'px'; t.style.left = Math.max(6, r.left + r.width / 2 - t.offsetWidth / 2) + 'px'; t.style.setProperty('--ax', (r.left + r.width / 2 - parseFloat(t.style.left)) + 'px'); };
    place();
    const watch = setInterval(() => { if (!document.getElementById('shopTip')) return clearInterval(watch); place(); }, 400);
    setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (e.target === t) return; shopTipGone = true; t.remove(); document.removeEventListener('pointerdown', off, true); }, true), 300);
  }
  function hud(bump) {
    let el = document.getElementById('coinHud');
    if (!el) {
      const bar = document.getElementById('topbar'); if (!bar) return;
      el = document.createElement('a'); el.id = 'coinHud';
      const RET = '?ret=' + encodeURIComponent(location.origin + location.pathname + '#cnr');   // 冒險版按返回時回到這裡
      if (SHOP) { el.href = SHOP + RET + '#shop'; el.title = '商店（金幣和冒險版共用）'; el.dataset.ret = RET; }   // 2026-12-18 使用者：💰 直接進商店，原本那頁併到 🧍
      bar.insertBefore(el, document.getElementById('hdGrowth'));
      if (SHOP) {   // 🐠 直接到冒險版的靈魚池（2026-12-14 使用者）
        const fb = document.createElement('a'); fb.id = 'hdTank'; fb.className = 'tank-hud'; fb.textContent = '🐠';
        fb.href = SHOP + RET + '#tank'; fb.title = '我的靈魚池（冒險版）'; fb.setAttribute('aria-label', '我的靈魚池');
        // 我的角色：用自己角色的縮圖（冒險版存檔裡的 avs，跟著代號同步）；沒有就用 🧍；有境界就加一圈光（2026-12-14 使用者）
        const cb = document.createElement('a'); cb.id = 'hdChar'; cb.className = 'tank-hud char-hud';
        cb.href = SHOP + RET + '#char'; cb.title = '我的角色（冒險版）'; cb.setAttribute('aria-label', '我的角色');
        el.after(cb); cb.after(fb);
      }
    }
    el.textContent = `💰 ${kfmt(balance())}`; el.setAttribute('aria-label', `金幣 ${fmt(balance())}`);
    if (SHOP) shopNewHint(el);
    const cb = document.getElementById('hdChar');
    if (cb) {
      const g = parse(localStorage.getItem(RPG)) || {};
      const svg = typeof g.avs === 'string' && /^<svg[^>]*>(<rect [^>]*\/>)+<\/svg>$/.test(g.avs) ? g.avs : '';   // 只收方塊圖（安全）
      // 還沒玩過冒險版（新玩家）：先畫預設的小人物（跟冒險版剛開始的樣子一樣），之後換裝就會跟著變
      const DEFAV = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="2 0 16 20" shape-rendering="crispEdges"><rect x="6" y="2" width="8" height="8" fill="#f1c27d"/><rect x="6" y="2" width="8" height="2" fill="#3b2a1a"/><rect x="6" y="4" width="1" height="2" fill="#3b2a1a"/><rect x="13" y="4" width="1" height="2" fill="#3b2a1a"/><rect x="8" y="6" width="1" height="1" fill="#1d2433"/><rect x="11" y="6" width="1" height="1" fill="#1d2433"/><rect x="9" y="8" width="2" height="1" fill="#9b5b4b"/><rect x="6" y="10" width="8" height="8" fill="#3fa7d6"/><rect x="4" y="10" width="2" height="7" fill="#3fa7d6"/><rect x="14" y="10" width="2" height="7" fill="#3fa7d6"/><rect x="4" y="17" width="2" height="2" fill="#f1c27d"/><rect x="14" y="17" width="2" height="2" fill="#f1c27d"/><rect x="6" y="18" width="4" height="8" fill="#3b4a8a"/><rect x="10" y="18" width="4" height="8" fill="#33407a"/></svg>';
      const pic = svg || DEFAV;
      if (cb.dataset.s !== pic) { cb.dataset.s = pic; cb.innerHTML = pic; }
      let ri = 0; try { ri = window.Growth && Growth.ri ? Growth.ri() : 0; } catch (e) { /* */ }
      const AC = ['', '#63e6be', '#ffd43b', '#b197fc', '#f783ac', '#ff8787', '#ffa94d', '#ffe066', '#ffffff'][ri] || '';
      cb.style.boxShadow = AC ? `0 0 0 2px ${AC}, 0 0 8px ${AC}` : '';
    }
    // 🐠：缸底有還沒撿的寶物，就在魚上面標數字（2026-12-15 使用者）
    const fb2 = document.getElementById('hdTank');
    if (fb2) { const n = ((parse(localStorage.getItem('jhvocab-game:tank')) || {}).floor || []).length; const h = n ? `🐠<b class="tk-b">${n}</b>` : '🐠';
      if (fb2.innerHTML !== h) fb2.innerHTML = h; fb2.title = n ? `我的靈魚池：缸底有 ${n} 個寶物可以撿` : '我的靈魚池（冒險版）';
      const g = rpg(), xs = ledger().s || {}, tkx = g.tkx || {};
      let tk = (g.tickets || []).filter(t => !t.u).length;
      let t2 = g.ticket2 || 0; for (const [d, o] of Object.entries(xs)) if (o) t2 += Math.max(0, (o.t2 || 0) - ((g.t2x || {})[d] || 0));
      for (const [d, o] of Object.entries(xs)) tk += Math.max(0, (o.tk || 0) - (tkx[d] || 0));   // 單字術給了、還沒進冒險版的活動券
      let hg = 0; try { hg = (((JSON.parse(localStorage.getItem('jhvocab-game:tank') || 'null') || {}).fish) || []).filter(f => 1 - (Date.now() - (f.ft || 0)) / (48 * 36e5) < 0.5).length; } catch (e) { /* */ }
      evtHint(fb2, true, tk > 0 || t2 > 0 || (Date.now() < Date.parse('2026-12-28T00:00:00+08:00') && balance() >= 20000), hg); }   // HGSTACK20261226 12/28 起金幣不能參加   // 有活動就閃（沒錢才會去賺，2026-12-15 使用者）
    try { spinHud(); } catch (e) { /* */ }
    if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  }
  // 上方 🐠：有活動可以參加（有活動券或金幣夠）就閃得明顯一點，第一次進來再出一個提示「魚缸有活動囉！」；
  // 一開始練習（閃卡、測驗、背單字）提示就收掉，不會蓋到練習（2026-12-15 使用者）
  let evtGone = false;
  addEventListener('pageshow', e => { if (e.persisted) hud(); });   // 從冒險版按返回、瀏覽器直接還原原畫面時，上方金幣更新
  // 練習中魚餓了（2026-12-17 使用者）：練完一組時，在「發現寶箱」同一個位置跳一張卡片提醒；這次打開網站只跳一次。
  // 寶箱卡片也要跳的話，等寶箱卡片關掉再跳，不會疊在一起
  function fishNudge() {
    let hg = 0; try { hg = (((JSON.parse(localStorage.getItem('jhvocab-game:tank') || 'null') || {}).fish) || []).filter(f => 1 - (Date.now() - (f.ft || 0)) / (48 * 36e5) < 0.5).length; } catch (e) { /* */ }
    if (!hg) return;
    try { if (sessionStorage.getItem('fishNudge')) return; sessionStorage.setItem('fishNudge', '1'); } catch (e) { return; }
    const go = () => {
      if (document.querySelector('.chest-dlg')) return setTimeout(go, 600);
      const el = document.createElement('div'); el.className = 'chest-dlg';
      el.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px';
      el.innerHTML = `<div style="background:#fff;color:#1d2433;border-radius:18px;padding:18px 18px 20px;max-width:340px;width:100%;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.3)">
        <div style="font-size:84px;line-height:1.1">🐠</div><h2 style="margin:6px 0;font-size:24px">🍤 小魚餓了！</h2>
        <p style="margin:6px 0 14px;line-height:1.6">${hg > 1 ? `你有 ${hg} 條小魚` : '你的小魚'}快餓扁了，<br>練完單字，記得去魚缸餵牠喔！</p>
        <button class="btn primary" type="button" style="font-size:18px;padding:10px 28px">好！</button></div>`;
      document.body.appendChild(el);
      el.querySelector('button').onclick = () => el.remove();
    };
    setTimeout(go, 1700);
  }
  function evtHint(fb, on, can, hung) {   // hung：幾條魚餓了（半飽以下）→ 小閃一下＋提示「魚餓了」
    // 進過魚缸（點過 🐠 或提示）：活動不再閃也不再跳字（2026-12-18 使用者：點過就不用閃）
    if (localStorage.getItem('jhvocab-game:evtseen') === 'fish1') on = false;
    fb.classList.toggle('evt', !!on); fb.classList.toggle('hung', !on && !!hung);
    // 進過魚缸一次，同一個活動就不再跳「魚缸有活動囉」的字（按鈕照樣閃）（2026-12-16 使用者）
    const show = on || hung;
    let h = document.getElementById('evtTip');
    const busy = () => (window.Practice && Practice.active) || document.querySelector('#fc, .gnav, .cnr-play, .pr, #plQ, .rl-ov');
    if (!show || evtGone || busy()) { if (h) h.remove(); if (show && busy()) evtGone = true; return; }
    if (!h) {
      h = document.createElement('button'); h.id = 'evtTip'; h.type = 'button'; h.innerHTML = [hung ? `🍤 ${hung} 條魚餓了，快去餵！` : '', on ? (can ? '🎉 魚缸有活動囉！' : '🎉 魚缸有活動囉！快去練單字拿活動券') : ''].filter(Boolean).join('<br>');
      h.onclick = () => { evtGone = true; h.remove(); try { localStorage.setItem('jhvocab-game:evtseen', 'fish1'); } catch (e) { /* */ } fb.click(); };
      document.body.appendChild(h);
      setTimeout(() => { evtGone = true; h.remove(); }, 5000);   // 提示字出現 5 秒就收（按鈕繼續閃）（2026-12-15 使用者）
      const watch = setInterval(() => { if (!document.getElementById('evtTip')) return clearInterval(watch); if (busy()) { evtGone = true; h.remove(); clearInterval(watch); } else place(); }, 400);
    }
    const place = () => { const r = fb.getBoundingClientRect(); if (!r.width || document.getElementById('fkTank')) { h.style.display = 'none'; return; } h.style.display = ''; h.style.top = (r.bottom + 8) + 'px'; h.style.left = Math.max(6, Math.min(innerWidth - h.offsetWidth - 6, r.left + r.width / 2 - h.offsetWidth / 2)) + 'px'; h.style.setProperty('--ax', (r.left + r.width / 2 - parseFloat(h.style.left)) + 'px'); };
    place();
  }
  function float(n) {
    const el = document.getElementById('coinHud'); if (!el) return;
    const r = el.getBoundingClientRect(), f = document.createElement('div');
    f.className = 'cx-float'; f.textContent = '+' + n;
    f.style.left = r.left + 'px'; f.style.top = (r.bottom + 4) + 'px';
    document.body.appendChild(f); setTimeout(() => f.remove(), 1100);
  }

  /* ---- 冒險版的天機寶鼎、連對靈石，在單字術也有（2026-12-15 使用者） ----
     單字術沒有冒險版的程式，不能直接改冒險版的存檔（會蓋掉）。所以記在同一份 coinx 的 s[這台裝置]：
       n／u：送的／用掉的天機寶鼎次數，ss／su：超高級天機寶鼎，ls：連對掉的下品靈石，pz：在這裡拉到的獎品（照順序）
     這些數字只會變多（同步時取大的），冒險版打開時（game.js credit）把差的算進冒險版的存檔。
     這裡顯示的次數＝冒險版的次數＋這邊還沒算進去的。只有接冒險版的網站（SITE.shop）才開。 */
  const GAMEON = !!SHOP;
  const rpg = () => parse(localStorage.getItem(RPG)) || {};
  const mine = () => { const x = ledger(); x.d = x.d || {}; x.s = x.s || {}; const o = x.s[dev] = x.s[dev] || {}; return [x, o]; };
  const put = x => localStorage.setItem(KEY, JSON.stringify(x));
  function avail(sup) {
    const g = rpg(), x = ledger(), cr = (sup ? g.sspx : g.spx) || {};
    let a = (sup ? g.sspins : g.spins) || 0;
    for (const [d, o] of Object.entries(x.s || {})) a += (sup ? (o.ss || 0) - (o.su || 0) : (o.n || 0) - (o.u || 0)) - (cr[d] || 0);
    return Math.max(0, a);
  }
  const LSV = { 1: '下品', 10: '中品', 100: '上品' };
  function lsBal() {
    const g = rpg(), x = ledger();
    let a = g.ls || 0;
    for (const [d, o] of Object.entries(x.s || {})) {
      a += Math.max(0, (o.ls || 0) - ((g.lsx || {})[d] || 0));
      for (const k of (o.pz || []).slice((g.pzx || {})[d] || 0)) if (/^ls:/.test(k)) a += +k.slice(3);
    }
    return a;
  }
  const lsTxt = u => { const o = []; let r = u; for (const [k, v] of [['極品', 1000], ['上品', 100], ['中品', 10], ['下品', 1]]) { const c = Math.floor(r / v); if (c) { o.push(`${c} ${k}`); r -= c * v; } } return o.slice(0, 1).join(' ') || '0'; };
  // 音效（跟冒險版一樣的方波小音樂）
  let AC = null;
  function tone(seq, vol = 0.06) {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = AC.currentTime;
      for (const [f, at, dur] of seq) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(vol, t0 + at); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur); o.connect(g); g.connect(AC.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02); }
    } catch (e) { /* */ }
  }
  const chime = () => tone([[523, 0, 0.1], [659, 0.08, 0.1], [784, 0.16, 0.1], [1047, 0.24, 0.3]]);
  const win = () => tone([[523, 0, 0.15], [659, 0.15, 0.15], [784, 0.3, 0.15], [1047, 0.45, 0.5]], 0.07);
  const ICON = (c = ['#eef2f6', '#9aa5b1'], w = 18) => `<svg viewBox="0 0 20 24" width="${w}" height="${Math.round(w * 1.2)}" style="vertical-align:-4px"><path d="M10 0 L18 7 L15 22 L5 22 L2 7Z" fill="${c[0]}" stroke="${c[1]}" stroke-width="1.6"/><path d="M10 0 L10 22 M2 7 L18 7" stroke="${c[1]}" stroke-width=".9" opacity=".6"/></svg>`;
  const LSCOL = { 1: ['#eef2f6', '#9aa5b1'], 10: ['#7bd88f', '#2f9e44'], 100: ['#74c0fc', '#1c64d9'] };

  // 連對：第一次就答對 +1，答錯歸零；連對 10 題掉 1 顆下品靈石（和冒險版一樣）
  let combo = 0;
  function streak(ok) {
    if (!GAMEON) return;
    combo = ok ? combo + 1 : 0;
    let el = document.getElementById('gStreak');
    if (!el) { el = document.createElement('div'); el.id = 'gStreak'; document.body.appendChild(el); }
    if (combo >= 10) {
      combo = 0;
      const [x, o] = mine(); o.ls = (o.ls || 0) + 1; put(x);
      el.innerHTML = ICON() + ' 連對 10 題！掉了 1 顆下品靈石'; el.className = 'drop'; el.hidden = false;
      chime(); hud(true);
      setTimeout(() => { if (!combo) el.hidden = true; }, 2800);
      return;
    }
    el.className = ''; el.hidden = combo < 2;
    el.innerHTML = `🔥 連對 <b>${combo}</b><small> / 10</small>`;
  }
  // 天機寶鼎怎麼拿（和冒險版 game.js groupDone 一樣）：新組答的題目累計滿 20 題送 1 次（送了就歸零）；連續練完 3 組新的送超高級天機寶鼎
  // 單字術訪客：背完第 3 組時輕輕提醒建立帳號（之後最多再提醒 2 次，每次至少隔 7 天；按「以後再說」就關掉）（2026-12-18 使用者）
  function acctNudge() {
    if (!(window.SITE && SITE.own && window.Sync && Sync.openLogin) || Sync.on) return;
    let st; try { st = JSON.parse(localStorage.getItem('jhvocab-acctNudge') || '{}'); } catch (e) { st = {}; }
    st.n = (st.n || 0) + 1;
    const due = st.n >= 3 && (st.shown || 0) < 3 && Date.now() - (st.t || 0) > 7 * 864e5;
    if (due) { st.shown = (st.shown || 0) + 1; st.t = Date.now(); }
    try { localStorage.setItem('jhvocab-acctNudge', JSON.stringify(st)); } catch (e) { return; }
    if (!due) return;
    const go = () => {
      if (document.querySelector('.chest-dlg')) return setTimeout(go, 600);
      const el = document.createElement('div'); el.className = 'chest-dlg';
      el.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px';
      el.innerHTML = `<div style="background:#fff;color:#1d2433;border-radius:18px;padding:18px 18px 20px;max-width:340px;width:100%;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.3)">
        <div style="font-size:72px;line-height:1.1">☁️</div><h2 style="margin:6px 0;font-size:24px">建立帳號，進度才不會不見</h2>
        <p style="margin:6px 0 14px;line-height:1.6">你已經背了 ${st.n} 組了！<br>現在的紀錄只存在這台，換手機或清掉瀏覽器就沒了。<br>建一個代號和密碼，手機、平板、電腦都能接著背。</p>
        <button class="btn primary" type="button" data-a="yes" style="font-size:18px;padding:11px 16px;width:100%">建立帳號</button>
        <div style="display:flex;gap:8px;margin-top:8px"><button class="btn" type="button" data-a="no" style="flex:1;font-size:16px;padding:10px 6px">以後再說</button>
        <button class="btn" type="button" data-a="local" style="flex:1;font-size:16px;padding:10px 6px">只在這台手機用</button></div></div>`;
      document.body.appendChild(el);
      el.onclick = e => { const b = e.target.closest('button'); if (!b) return; el.remove(); if (b.dataset.a === 'yes') Sync.openLogin();
        if (b.dataset.a === 'local') { st.shown = 99; try { localStorage.setItem('jhvocab-acctNudge', JSON.stringify(st)); } catch (e2) { /* */ } } };   // 只在這台用：之後不再提醒
    };
    setTimeout(go, 2000);
  }
  function groupDone(q, wasNew) {
    fishNudge();
    acctNudge();
    const r = { spin: 0, sup: 0, reason: '' };
    if (!GAMEON) return r;
    const [x, o] = mine();
    // 發現寶箱（2026-12-16 使用者，和冒險版一樣）：練完 3 組發現一個寶箱（開掉才會再發現下一個）。記在 o.cg（練完幾組），冒險版 credit 時照同樣規則算
    // 2026-12-18 使用者：複習完一組也算
    {
      const g = rpg(), cg0 = (g.cgx || {})[dev] || 0, pend0 = Math.max(0, (o.cg || 0) - cg0);
      const found = g.chf != null ? !!g.chf : Math.floor((g.kp || 0) / 4) > 0;
      o.cg = (o.cg || 0) + 1;
      if (!found && (g.chq || 0) + pend0 < 3 && (g.chq || 0) + pend0 + 1 >= 3) { r.chest = 1; setTimeout(chestFound, 1500); }
      else if (!found && (g.chq || 0) + pend0 + 1 === 2) setTimeout(() => chestFound(true), 1500);   // 練完第 2 組：咦？前方疑似有寶箱
    }
    if (!wasNew) {
      r.reason = '這組之前練過了，再練一次不算天機寶鼎的題數（答對新的題目一樣有金幣）。';
      put(x); hud();
      return r;
    }
    const st = parse(localStorage.getItem('spin-local')) || { q: 0, n: 0, t: 0 };
    // 活動券（2026-12-15 使用者，和冒險版一樣）：第一次練完一組新單字（至少答 10 題）送 1 張；記在 o.tk，冒險版 credit 時加進去
    if ((q || 0) >= 10) { o.tk = (o.tk || 0) + 1; r.ticket = 1; }
    st.q += q || 0;
    if (st.q >= 20) { o.n = (o.n || 0) + 1; st.q = 0; r.spin = 1; }
    else r.reason = `天機寶鼎題數：${st.q} / 20，練下一組新單字會接著算。`;
    const now = Date.now();
    st.n = now - (st.t || 0) <= 30 * 60 * 1000 ? (st.n || 0) + 1 : 1; st.t = now;
    if (st.n >= 3) { o.ss = (o.ss || 0) + 1; st.n = 0; r.sup = 1; }
    r.stk = st.n;
    localStorage.setItem('spin-local', JSON.stringify(st)); put(x); hud();
    return r;
  }
  function chestFound(tease) {
    const el = document.createElement('div'); el.className = 'chest-dlg';
    el.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px';
    el.innerHTML = `<div style="background:#fff;color:#1d2433;border-radius:18px;padding:18px 18px 20px;max-width:340px;width:100%;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.3)">
      <div><svg viewBox="0 0 120 110" width="130" height="120" aria-hidden="true">    <ellipse cx="60" cy="104" rx="46" ry="5" fill="rgba(0,0,0,.15)"/>    <g><rect x="14" y="50" width="92" height="52" rx="6" fill="#a0522d" stroke="#5c2e10" stroke-width="3"/>      <rect x="14" y="62" width="92" height="8" fill="#e0a526" stroke="#8a5a00" stroke-width="2"/>      <rect x="50" y="58" width="20" height="22" rx="3" fill="#ffd43b" stroke="#8a5a00" stroke-width="2.5"/><circle cx="60" cy="69" r="3" fill="#5c2e10"/></g>    <g><path d="M14 52 Q14 20 60 20 Q106 20 106 52 Z" fill="#b5652f" stroke="#5c2e10" stroke-width="3"/>      <path d="M48 21 L48 52 M72 21 L72 52" stroke="#e0a526" stroke-width="6"/></g>  </svg></div>${tease ? '<h2 style="margin:6px 0;font-size:24px">咦？</h2><p style="margin:6px 0 14px;line-height:1.6">前方疑似有寶箱……<br>再繼續往前可能可以找到！</p>'
        : '<h2 style="margin:6px 0;font-size:24px">🎁 發現寶箱！</h2><p style="margin:6px 0 14px;line-height:1.6">練完 3 組單字，你找到一個寶箱！<br>完成「今日任務」拿鑰匙拼圖，湊滿 4 片就能打開。<br><small style="color:#6b7280">寶箱放在 💰「我的角色」裡</small></p>'}
      <button class="btn primary" type="button" style="font-size:18px;padding:10px 28px">${tease ? '繼續前進！' : '好！'}</button></div>`;
    if (tease) { const sv = el.querySelector('svg'); if (sv) sv.style.filter = 'brightness(0) drop-shadow(0 0 10px #ffd43b) drop-shadow(0 0 22px #ffb703)'; }
    document.body.appendChild(el);
    try { win(); } catch (e) { /* */ }
    el.querySelector('button').onclick = () => el.remove();
  }
  const spinBtns = () => (avail(false) > 0 ? `<button class="btn g-spinbtn" id="gSpin">🎰 天機寶鼎！<span>還有 ${avail(false)} 次</span></button>` : '')
    + (avail(true) > 0 ? `<button class="btn g-spinbtn sup" id="gSpinS">🌟 超高級天機寶鼎！<span>還有 ${avail(true)} 次</span></button>` : '');
  // 結算畫面和冒險版一致（2026-12-15 使用者）：第一次就答對、金幣夠換哪個裝備、去商店／靈魚池
  const goGame = h => SHOP + '?ret=' + encodeURIComponent(location.origin + location.pathname + '#cnr') + h;
  if (GAMEON && !window.GAME_ITEMS) { const sc = document.createElement('script'); sc.src = 'game_items.js?v=' + ((window.SITE && window.SITE.pv) || '1'); document.head.appendChild(sc); }
  function bestAffordable() {   // 跟冒險版 game.js bestAffordable 一樣
    const g = rpg(), owned = g.owned || [], eq = g.eq || {}, have = balance(), IT = window.GAME_ITEMS || [];
    const P = Object.fromEntries(IT.map(x => [x.id, x]));
    let best = null;
    for (const it of IT) {
      if (owned.includes(it.id) || it.p > have) continue;
      const cur = P[eq[it.s]];
      if (cur && cur.p >= it.p) continue;
      const capeA = it.s === 'cape', capeB = best && best.s === 'cape';
      if (!best || (capeB && !capeA) || (capeA === capeB && it.p > best.p)) best = it;
    }
    return best;
  }
  function choiceHtml() {
    const tk = parse(localStorage.getItem('jhvocab-game:tank')) || {}, fish = tk.fish || [];
    const hungry = fish.filter(f => 1 - (Date.now() - (f.ft || 0)) / (48 * 36e5) < 0.5).length;   // 跟冒險版一樣：半飽以下算餓
    return `${window.Battle ? Battle.btnHtml() : ''}<div class="g-choice2">
        <a class="btn gbtn big" href="${goGame('#shop')}">🛒 去商店</a>
        <a class="btn gbtn fish big ${hungry ? 'glow' : ''}" href="${goGame('#tank')}">${hungry ? '🍤 魚餓了，餵魚去' : fish.length ? '🐠 看我的靈魚池' : '🐠 去買第一條魚'}</a>
      </div>`;
  }
  // 突破境界送靈石（和冒險版 LS_RATE.layerUp／realmUp 一樣；單位：下品幾顆）：記在 coinx 的 ls，冒險版打開時加進去
  const LAYER_UP = [1, 1, 10, 10, 10, 10, 10, 10, 10], REALM_UP = [0, 10, 10, 10, 100, 100, 100, 100, 100];
  function realmReward(big, ri) {
    if (!GAMEON) return '';
    const u = (big ? REALM_UP[ri] : LAYER_UP[ri]) || 1;
    const [x, o] = mine(); o.ls = (o.ls || 0) + u; put(x); hud(true);
    return `+${lsTxt(u)}靈石`;
  }
  // 鑰匙拼圖（2026-12-16 使用者，和冒險版一樣）：每天完成今日任務送 1 片（一天最多 1 片）；記在 o.kp，冒險版 credit 時加進去
  function dailyPiece() {
    if (!GAMEON) return null;
    const d = new Date().toLocaleDateString('sv');
    if (localStorage.getItem('kp-day') === d) return null;
    localStorage.setItem('kp-day', d);
    const [x, o] = mine(); o.kp = (o.kp || 0) + 1; put(x); hud();
    return { kp: null };
  }
  function resultHtml(res) {
    if (!GAMEON) return '';
    const up = bestAffordable();
    return `<div class="g-result">
      <div class="g-result-row">💰 這一組賺到 <b>${fmt(res.coins || 0)}</b> 金幣，目前共 <b>${fmt(balance())}</b></div>
      ${res.q ? `<div class="g-result-row">🎯 第一次就答對：${res.ok} / ${res.q} 題（${Math.round((res.ok || 0) / res.q * 100)}%）</div>` : ''}
      ${up ? `<p class="g-canbuy">🛒 金幣夠了，可以換「${up.n}」！</p>` : ''}
      ${res.ticket ? '<p class="g-spin-note">🎟️ 練完一組新單字，得到 1 張活動券（可以參加靈魚池活動或拉天機寶鼎一次）！</p>' : ''}
      ${res.spin ? '<p class="g-spin-note">🎉 答滿 20 題，送你 1 次天機寶鼎！</p>' : res.reason ? `<p class="muted small" style="margin:0">${res.reason}</p>` : ''}
      ${res.sup ? '<p class="g-spin-note sup">🌟 連續練完 3 組，送你 1 次超高級天機寶鼎！</p>' : res.stk ? `<p class="muted small" style="margin:0">連續練完 ${res.stk} / 3 組新單字，再 ${3 - res.stk} 組送超高級天機寶鼎（30 分鐘內接著練）。</p>` : ''}
      ${spinBtns()}
      ${choiceHtml()}
    </div>`;
  }
  function bindResult() {
    const a = document.getElementById('gSpin'), b = document.getElementById('gSpinS');
    if (a) a.onclick = () => openSpin(false);
    if (b) b.onclick = () => openSpin(true);
    if (window.Battle) Battle.bind();   // 打小怪（battle.js，從冒險版複製，2026-12-18）
  }

  // 天機寶鼎畫面（蓋在上面的視窗）；獎品清單 prizes.js 第一次拉的時候才載入（不拖慢開網站）
  function loadPrizes() {
    if (window.PRIZES) return Promise.resolve(window.PRIZES);
    return new Promise((ok, bad) => { const s = document.createElement('script'); s.src = 'prizes.js?v=' + ((window.SITE && window.SITE.pv) || '1'); s.onload = () => ok(window.PRIZES); s.onerror = bad; document.head.appendChild(s); });
  }
  const ODDS = { n: [[0.30, 'coin:1000'], [0.60, 'ls:1']], s: [[0.10, 'coin:2000'], [0.25, 'ls:1'], [0.33, 'ls:10'], [0.34, 'ls:100'], [0.46, 'dy:heal:1'], [0.51, 'dy:atk:3'], [0.56, 'dy:def:3'], [0.61, 'dy:spd:3'], [0.66, 'dy:arm:1'], [0.80, 'gem']] };

  // 丹藥（先收進儲物袋，之後戰鬥可以用）和魚缸寶石（魚吐的那種，存在靈魚池的寶石）：特級天機寶鼎的獎品（2026-12-22 使用者「讓它比較多元」）
  const DY = { heal: ['💊', '補血丹', '戰鬥中回血（之後開放使用）'], atk: ['💪', '狂力丹', '戰鬥中攻擊變強（之後開放使用）'], def: ['🛡️', '金剛丹', '戰鬥中受傷變少（之後開放使用）'], spd: ['💨', '疾風丹', '戰鬥中比較會閃（之後開放使用）'], arm: ['🧿', '護體符', '給身上的護具加持：一場戰鬥少受傷，用一次就沒了（之後開放使用）'] };
  const GEMS = { gold: ['金幣石', 3000, 2], clown: ['珊瑚石', 7500, 2], angel: ['月光石', 12000, 1], tang: ['藍寶石', 15000, 1], puffer: ['琥珀', 18000, 1], jelly: ['紫水晶', 22500, 1] };   // [名稱, 價值, 一次幾顆]：越貴越難抽
  const pickGem = () => { const L = Object.entries(GEMS), tot = L.reduce((a, [, g]) => a + 1 / g[1], 0); let r = Math.random() * tot; for (const [k, g] of L) { r -= 1 / g[1]; if (r <= 0) return `gem:${k}:${g[2]}`; } return 'gem:gold:2'; };
  function special(k) {
    const [a, v, c] = k.split(':'), n = +v;
    if (a === 'dy') return { key: k, n: `${DY[v][1]} ×${c}`, svg: `<span class="g-sl-emo">${DY[v][0]}</span>` };
    if (a === 'gem') return v ? { key: k, n: `${GEMS[v][0]} ×${c}`, svg: '<span class="g-sl-emo">💎</span>' } : { key: k, n: '魚缸寶石（隨機一種，便宜的一次 2 顆）', svg: '<span class="g-sl-emo">💎</span>' };
    return a === 'coin' ? { key: k, n: `${fmt(n)} 金幣`, svg: '<span class="g-sl-emo">💰</span>' } : { key: k, n: `1 顆${LSV[n]}靈石`, svg: ICON(LSCOL[n], 44) };
  }
  function pick(P, sup) {
    const r = Math.random();
    for (const [p, k] of ODDS[sup ? 's' : 'n']) if (r < p) return special(k === 'gem' ? pickGem() : k);
    const pool = (Math.random() < 0.5 ? P.gear : P.tank).filter(x => x.p > 0);   // 送的東西（價錢 0）不放進獎池（2026-12-17）
    const tot = pool.reduce((a, x) => a + 1 / x.p, 0);
    let q = Math.random() * tot;
    for (const x of pool) { q -= 1 / x.p; if (q <= 0) return x; }
    return pool[0];
  }
  // 中獎機率（2026-12-17 使用者：畫面上寫出來；和冒險版 game.js oddsHtml 一樣）
  function oddsHtml(P, sup) {
    const od = ODDS[sup ? 's' : 'n'], rows = []; let prev = 0;
    for (const [p, k] of od) { rows.push([special(k).n, p - prev]); prev = p; }
    const rest = 1 - prev, pc = x => (x * 100 >= 1 ? (Math.round(x * 1000) / 10) : (Math.round(x * 10000) / 100)) + '%';
    const item = pool => { pool = pool.filter(x => x.p > 0); const tot = pool.reduce((a, x) => a + 1 / x.p, 0); return pool.slice().sort((a, b) => a.p - b.p).map(x => `<li><span>${x.n}</span><b>${pc(rest / 2 * (1 / x.p) / tot)}</b></li>`).join(''); };
    return `<details class="g-odds"><summary>📊 中獎機率</summary>
      <ul>${rows.map(([n, x]) => `<li><span>${n}</span><b>${pc(x)}</b></li>`).join('')}
        <li><span>裝備（任一件）</span><b>${pc(rest / 2)}</b></li><li><span>靈魚池的東西（任一樣）</span><b>${pc(rest / 2)}</b></li></ul>
      <p class="muted small" style="margin:4px 0">每一樣的機率（越貴越難抽到）：</p>
      <p class="small" style="margin:4px 0 2px"><b>裝備</b></p><ul>${item(P.gear)}</ul>
      <p class="small" style="margin:4px 0 2px"><b>靈魚池</b></p><ul>${item(P.tank)}</ul></details>`;
  }
  let spinning = false;
  async function openSpin(sup) {
    let P;
    try { P = await loadPrizes(); } catch (e) { alert('天機寶鼎載入失敗，請檢查網路再試一次'); return; }
    if (!avail(sup) && avail(!sup)) sup = !sup;
    let box = document.getElementById('cxSpin');
    if (!box) { box = document.createElement('div'); box.id = 'cxSpin'; document.body.appendChild(box); }
    const all = [...P.gear, ...P.tank, ...ODDS[sup ? 's' : 'n'].map(([, k]) => special(k))];
    const rnd = () => all[Math.floor(Math.random() * all.length)];
    box.innerHTML = `<div class="cx-sp-card g-slot-page ${sup ? 'sup' : ''}">
      <div class="cx-sp-h"><b>${sup ? '🌟 超高級天機寶鼎' : '🎰 天機寶鼎'}</b><span>還有 <b id="cxLeft">${avail(sup)}</b> 次</span></div>
      ${avail(false) > 0 && avail(true) > 0 ? `<div class="cx-sp-sw"><button class="${sup ? '' : 'on'}" data-s="0">🎰 天機寶鼎 ×${avail(false)}</button><button class="${sup ? 'on' : ''}" data-s="1">🌟 超高級 ×${avail(true)}</button></div>` : ''}
      <p class="muted small" style="margin:0">${sup ? '金幣、靈石、補血丹、各式丹藥、魚缸寶石、裝備、靈魚池的東西都有機會（機率看下面）。' : '30% 1,000 金幣、30% 下品靈石，其他是裝備和靈魚池的東西（越貴越難抽到）。'}一定會中獎，獎品放進冒險版（同一個帳號）。</p>
      <div class="g-slotm"><div class="g-reel"></div><div class="g-reel"></div><div class="g-reel"></div></div>
      <div id="cxRes" class="g-slot-res"></div>
      <div class="cx-sp-btns"><button class="btn g-spinbtn ${sup ? 'sup' : ''}" id="cxGo">${avail(sup) > 0 ? '🎰 拉下去！' : '沒有次數了'}</button>${sup ? '' : `<a class="btn gbtn" id="cxPay" href="${goGame('#spin')}">🎟️ 用活動券或 3 顆下品靈石拉</a>`}<button class="btn ghost" id="cxClose">關閉</button></div>
      ${oddsHtml(P, sup)}
    </div>`;
    box.hidden = false;
    const reels = [...box.querySelectorAll('.g-reel')];
    reels.forEach(r => (r.innerHTML = rnd().svg));
    box.querySelectorAll('[data-s]').forEach(b => (b.onclick = () => { if (!spinning) openSpin(b.dataset.s === '1'); }));
    box.querySelector('#cxClose').onclick = () => { if (!spinning) { box.hidden = true; box.innerHTML = ''; hud(); } };
    const go = box.querySelector('#cxGo');
    go.disabled = !avail(sup);
    go.onclick = () => {
      if (spinning || !avail(sup)) return;
      spinning = true; go.disabled = true;
      const prize = pick(P, sup), [x, o] = mine(), t = today();
      if (sup) o.su = (o.su || 0) + 1; else o.u = (o.u || 0) + 1;
      if (/^coin:/.test(prize.key)) { const m = x.d[dev] = x.d[dev] || {}; m[t] = (m[t] || 0) + +prize.key.slice(5); }
      (o.pz = o.pz || []).push(prize.key);   // 金幣也記一筆（冒險版跳過，金幣已經在 d 裡）
      put(x);
      box.querySelector('#cxLeft').textContent = avail(sup);
      box.querySelector('#cxRes').innerHTML = '';
      const stopAt = [900, 1400, 1900], t0 = Date.now();
      reels.forEach(r => r.classList.add('spin'));
      const timer = setInterval(() => {
        const dt = Date.now() - t0;
        reels.forEach((r, i) => {
          if (!r.classList.contains('spin')) return;
          if (dt >= stopAt[i]) { r.classList.remove('spin'); r.innerHTML = prize.svg; tone([[392 + i * 131, 0, 0.08]], 0.05); } else r.innerHTML = rnd().svg;
        });
        if (dt >= stopAt[2]) { clearInterval(timer); done(); }
      }, 90);
      function done() {
        const g = rpg(), [k, id] = prize.key.split(':');
        const have = (k === 'gear' && (g.owned || []).includes(id));
        const msg = /^(coin|ls)$/.test(k) ? `🎉 抽到 <b>${prize.n}</b>！` : /^(dy|gem)$/.test(k) ? `🎉 抽到 <b>${prize.n}</b>！打開冒險版就會收到` : have ? `抽到「${prize.n}」！你已經有了，會放進冒險版的「📦 重複的獎品」，可以到商店賣（半價）`
          : `🎉 抽到「${prize.n}」！打開冒險版就會收到`;
        box.querySelector('#cxRes').innerHTML = `<div class="g-slot-prize ${have ? 'dup' : ''}"><div class="g-slot-pic">${prize.svg}</div><div>${msg}</div></div>`;
        win(); hud(true);
        spinning = false;
        go.disabled = !avail(sup);
        go.textContent = avail(sup) > 0 ? '🎰 再拉一次！' : '沒有次數了';
        if (!avail(sup) && avail(!sup)) { go.disabled = false; go.textContent = sup ? '🎰 去拉一般天機寶鼎' : '🌟 去拉超高級天機寶鼎'; go.onclick = () => openSpin(!sup); }
      }
    };
  }
  // 上面一排：有天機寶鼎次數就出現按鈕；靈石數量
  // 靈石：不寫字，每一級畫一顆不同顏色的靈石，數字標在上面（下品 白、中品 綠、上品 藍、極品 紫；2026-12-15 使用者）
  const LCOL = { 下品: ['#eef2f6', '#9aa5b1'], 中品: ['#7bd88f', '#2f9e44'], 上品: ['#74c0fc', '#1c64d9'], 極品: ['#d0a6ff', '#7b2cbf'] };
  const lsGems = u => { const o = []; let r = u; for (const [k, v] of [['極品', 1000], ['上品', 100], ['中品', 10], ['下品', 1]]) { const c = Math.floor(r / v); if (c) { o.push(`<span class="ls-g" title="${c} 顆${k}靈石">${ICON(LCOL[k], 17)}<b>${c}</b></span>`); r -= c * v; } } return o.join(''); };
  function spinHud() {   // 2026-12-21 使用者：上方的靈石（寶石）數拿掉了（我的角色裡看得到），只留天機寶鼎次數
    if (!GAMEON) return;
    const bar = document.getElementById('topbar'), cb = document.getElementById('coinHud'); if (!bar || !cb) return;
    let el = document.getElementById('spinHud');
    if (!el) { el = document.createElement('span'); el.id = 'spinHud'; cb.after(el); el.onclick = e => { const b = e.target.closest('[data-sp]'); if (b) openSpin(b.dataset.sp === '1'); }; }
    const n = avail(false), s = avail(true), ls = lsBal();
    const html = (false && ls ? `<a class="tank-hud ls-hud" href="${SHOP}?ret=${encodeURIComponent(location.origin + location.pathname + '#cnr')}#mine" title="我的靈石（在冒險版「我的角色」可以看、可以兌換）">${lsGems(ls)}</a>` : '')
      + (n ? `<button class="tank-hud sp-hud" data-sp="0" title="天機寶鼎 ${n} 次"><span class="ls-g">🎰<b>${n}</b></span></button>` : '') + (s ? `<button class="tank-hud sp-hud sup" data-sp="1" title="超高級天機寶鼎 ${s} 次"><span class="ls-g">🌟<b>${s}</b></span></button>` : '');
    if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
  }
  if (GAMEON) {
    const st2 = document.createElement('style');
    st2.textContent = `#gStreak { position:fixed; top:calc(env(safe-area-inset-top) + 58px); right:10px; z-index:55; padding:5px 12px; border-radius:999px; background:#fff3e0; border:2px solid #ffb74d; color:#c25e00; font-weight:800; font-size:16px; box-shadow:0 2px 8px rgba(0,0,0,.12); pointer-events:none; }
    #gStreak small { font-weight:600; color:#a0764a; }
    #gStreak.drop { background:#e3f6ff; border-color:#4dabf7; color:#1864ab; animation:gStreakPop .6s ease; }
    @keyframes gStreakPop { 0% { transform:scale(.6); } 60% { transform:scale(1.25); } 100% { transform:scale(1); } }
    @media (max-width: 700px) { #gStreak { left:0; right:0; margin:0 auto; width:max-content; max-width:calc(100vw - 24px); text-align:center; } }
    #spinHud { display:inline-flex; gap:4px; align-items:center; }
    #hdGrowth .gw-bd-ring { display:none; }   /* 進度只寫「45%」，不要圈圈（2026-12-15 使用者） */
    #topbar .tank-hud.ls-hud { background:none !important; border:none !important; gap:7px !important; padding:0 4px 0 0 !important; }
    #hdTank { position:relative; } .tk-b { position:absolute; right:-5px; top:-5px; min-width:16px; height:16px; padding:0 4px; border-radius:8px; background:#e03131; color:#fff; font:800 11px/16px sans-serif; text-align:center; box-sizing:border-box; box-shadow:0 0 0 2px #fff; animation:tkB 1.4s ease-in-out infinite; }
    @keyframes tkB { 50% { transform:scale(1.15); } }
    #topbar .tank-hud.evt, .tank-hud.evt { animation: evtB 0.9s ease-in-out infinite; }
    @keyframes evtB { 0%,100% { box-shadow: 0 0 0 1px rgba(255,170,40,.35); } 50% { box-shadow: 0 0 0 2px rgba(255,146,43,.7), 0 0 5px 1px rgba(255,146,43,.35); } }
    #evtTip { position: fixed; z-index: 9000; background: #ff922b; color: #fff; border: none; border-radius: 12px; padding: 7px 12px; font: 800 15px/1.2 sans-serif; box-shadow: 0 4px 14px rgba(0,0,0,.25); cursor: pointer; animation: evtT 1.2s ease-in-out infinite; }
    #evtTip::before { content: ""; position: absolute; top: -7px; left: calc(var(--ax, 50%) - 7px); border: 7px solid transparent; border-top: 0; border-bottom-color: #ff922b; }
    @keyframes evtT { 50% { transform: translateY(3px); } }#topbar .tank-hud.hung, .tank-hud.hung { animation: hungB 1.6s ease-in-out infinite; } @keyframes hungB { 50% { box-shadow: 0 0 0 1.5px rgba(116,192,252,.75); } } #evtTip { text-align: left; }
    .g-chestbtn { background:linear-gradient(#ffd43b,#e8a400); color:#5c2e10; text-decoration:none; }
    .ls-g { position:relative; display:inline-flex; } .ls-g svg { vertical-align:0 !important; }
    .ls-g b { position:absolute; right:-6px; bottom:-3px; min-width:13px; height:13px; padding:0 3px; border-radius:7px; background:#334155; color:#fff; font-size:10px; line-height:13px; text-align:center; font-weight:800; box-sizing:border-box; }
    #topbar .tank-hud.ls-hud, #topbar .tank-hud.sp-hud { width:auto !important; min-width:28px; padding:0 8px; gap:2px; align-items:center; }
    /* 手機：全部在同一排（2026-12-15 使用者：「我還是希望能一排」）；按鈕至少 32px 高，再往外多算一圈可以按的範圍，手指按得到（「按鈕太小了 手應該按不到」） */
    @media (max-width:600px){ #topbar{flex-wrap:nowrap; gap:4px !important; padding-left:4px !important; padding-right:6px !important}
      #topbar > *, #spinHud > *{flex-shrink:0; white-space:nowrap} #spinHud{gap:4px}
      #topbar #title{font-size:16px} #topbar #crumb{font-size:14px}
      #coinHud{font-size:14px !important; padding:5px 7px !important; border-width:1.5px !important}
      #topbar .tank-hud.ls-hud, #topbar .tank-hud.sp-hud{font-size:13px; padding:0 6px; height:32px; min-width:32px} #topbar .tank-hud.sp-hud{padding:0 !important; width:32px !important; font-size:17px}
      #topbar .tank-hud{width:32px; height:32px; font-size:17px}
      #topbar .char-hud{width:40px !important; height:36px !important} #topbar .char-hud svg{width:32px; height:32px}   /* 我的角色：手指比較好按（2026-12-15 使用者） */
      #topbar #homeBtn{font-size:0; padding:0 2px; min-height:34px} #topbar #homeBtn::before{content:"← 單字術"; font-size:16px; font-weight:800}
      #topbar #hdRealm{font-size:13px !important; padding:5px 8px !important} #topbar #hdRealm .rl-bd-u{font-size:12px; opacity:.8}
      #topbar #hdGrowth{margin-left:auto; flex-shrink:0; font-size:13px !important; padding:5px 8px !important; gap:3px} #hdGrowth .gw-bd-l{display:none}
      #topbar #homeBtn, #topbar #coinHud, #topbar .tank-hud, #topbar #hdRealm, #topbar #hdGrowth{position:relative}
      #topbar #homeBtn::after, #topbar #coinHud::after, #topbar .tank-hud::after, #topbar #hdRealm::after, #topbar #hdGrowth::after{content:""; position:absolute; left:-2px; right:-2px; top:-8px; bottom:-8px} }
    @media (max-width:400px){ #topbar{gap:3px !important} #coinHud{font-size:13px !important; padding:5px 5px !important} #topbar .tank-hud.ls-hud{gap:5px !important} #topbar #hdRealm{padding:5px 5px !important; font-size:12px !important} #topbar #hdGrowth{padding:5px 4px !important; font-size:12px !important} #topbar #homeBtn::before{content:"←單字術"; font-size:15px} #topbar{gap:2px !important; padding-right:3px !important} #coinHud{padding:5px 4px !important} }
    @media (max-width:400px){ #topbar{max-width:100vw; box-sizing:border-box; overflow-x:auto; overflow-y:hidden; scrollbar-width:none} #topbar::-webkit-scrollbar{display:none} #topbar .tank-hud.sp-hud{width:28px !important; font-size:15px} #spinHud{gap:2px} }   /* HUD360_20261227 不撐寬整頁 */
    .sp-hud { font:inherit; font-weight:800; cursor:pointer; background:#fde68a; border:2px solid #f1c04a; border-radius:10px; padding:2px 6px; }
    .sp-hud.sup { background:linear-gradient(#fff3b0,#f7c948); border-color:#b8860b; }
    .ls-hud { font-weight:800; font-size:13px; color:#475569; text-decoration:none; white-space:nowrap; }
    .g-result { display:flex; flex-direction:column; gap:8px; margin-top:8px; }
    .g-canbuy { text-align:center; font-weight:700; color:#8a5a00; margin:4px 0 0; }
    .g-choice2 { display:flex; gap:12px; justify-content:center; flex-wrap:wrap; margin-top:6px; }
    .g-choice2 .btn { font-size:18px; padding:14px 18px; flex:1 1 160px; max-width:280px; text-align:center; text-decoration:none; }
    .g-choice2 .glow { box-shadow:0 0 0 3px #ffd43b, 0 0 14px #ffd43b; }
    .g-spin-note { margin:0; font-weight:800; color:#b45309; text-align:center; } .g-spin-note.sup { color:#8a5a00; }
    .g-spinbtn { background:linear-gradient(#ffd54a,#f59e0b); color:#5a3300; border:3px solid #b86e00; font-weight:800; box-shadow:0 4px 0 #b86e00; width:100%; font-size:18px; }
    .g-spinbtn span { font-size:14px; margin-left:8px; opacity:.85; } .g-spinbtn:disabled { filter:grayscale(.7); opacity:.6; box-shadow:none; }
    .g-spinbtn.sup { background:linear-gradient(#fff3b0,#f7c948 45%,#d4a017); border-color:#8a5a00; box-shadow:0 4px 0 #8a5a00,0 0 14px #ffd43b; }
    #cxSpin { position:fixed; inset:0; z-index:9500; background:rgba(15,23,42,.55); display:flex; align-items:center; justify-content:center; padding:12px; }
    #cxSpin[hidden] { display:none; }
    .cx-sp-card { background:#fff; border-radius:18px; padding:16px; width:min(440px,100%); display:flex; flex-direction:column; gap:10px; box-shadow:0 10px 30px rgba(0,0,0,.3); }
    .cx-sp-card.sup { background:linear-gradient(#fffbea,#fff); border:3px solid #ffd43b; }
    .cx-sp-h { display:flex; justify-content:space-between; align-items:center; font-size:20px; }
    .cx-sp-sw { display:flex; gap:6px; } .cx-sp-sw button { flex:1; padding:6px; border-radius:10px; border:2px solid #e2e8f0; background:#f8fafc; font:inherit; font-weight:700; } .cx-sp-sw button.on { border-color:#f59e0b; background:#fff7d6; }
    .cx-sp-btns { display:flex; flex-direction:column; gap:8px; }
    .cx-sp-btns a.btn { text-align:center; text-decoration:none; }
    .cx-sp-card .g-odds { background:rgba(255,255,255,.7); border:1px solid #dde2ee; border-radius:12px; padding:8px 12px; text-align:left; }
    .cx-sp-card .g-odds summary { cursor:pointer; font-weight:700; }
    .cx-sp-card .g-odds ul { list-style:none; margin:4px 0; padding:0; }
    .cx-sp-card .g-odds li { display:flex; justify-content:space-between; gap:8px; padding:2px 0; border-bottom:1px dashed #e3e7ef; font-size:15px; }
    .g-slotm { display:flex; justify-content:center; gap:8px; padding:12px; border-radius:18px; background:linear-gradient(#ef4444,#b91c1c); border:4px solid #7f1d1d; box-shadow:inset 0 0 0 4px #fbbf24; }
    .sup .g-slotm { background:linear-gradient(135deg,#3b0764,#7c3aed 50%,#3b0764); border-color:#ffd43b; box-shadow:inset 0 0 0 4px #ffd43b,0 0 24px rgba(255,212,59,.6); }
    .g-reel { width:84px; height:84px; border-radius:12px; background:#fff; border:3px solid #1f2937; display:flex; align-items:center; justify-content:center; overflow:hidden; }
    .g-reel svg { max-width:70px; max-height:70px; } .g-reel.spin > * { filter:blur(1px); transform:translateY(4px); }
    .g-sl-emo { font-size:44px; line-height:1; }
    .g-slot-res:empty { display:none; }
    .g-slot-prize { display:flex; align-items:center; gap:12px; padding:10px 12px; border-radius:14px; background:#fff7d6; border:3px solid #f1c04a; font-size:16px; font-weight:700; }
    .g-slot-prize.dup { background:#f1f5f9; border-color:#cbd5e1; }
    .g-slot-pic { flex:none; width:70px; height:70px; display:flex; align-items:center; justify-content:center; } .g-slot-pic svg { max-width:70px; max-height:70px; }`;
    document.head.appendChild(st2);
  }
  hud();
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === RPG) hud(); });
  // 練習畫面右邊的寶箱進度（2026-12-18 使用者）：跟 groupDone 同一套算法（冒險版的進度＋這台還沒同步過去的）
  function chestProg() {
    if (!GAMEON) return null;
    const [, o] = mine(), g = rpg(), cg0 = (g.cgx || {})[dev] || 0, pend = Math.max(0, (o.cg || 0) - cg0);
    let found = g.chf != null ? !!g.chf : Math.floor((g.kp || 0) / 4) > 0, n = (g.chq || 0) + pend;
    if (!found && n >= 3) { found = true; n = 0; }
    const kpAll = (g.kp || 0) + Math.max(0, (o.kp || 0) - ((g.kpx || {})[dev] || 0));
    return { found, n: Math.min(n, 3), need: 3, kp: kpAll % 4, kpn: 4, keys: Math.floor(kpAll / 4) };
  }
  // 學習地圖整課走完的寶箱（2026-12-21 使用者）：機率和冒險版的寶箱一樣（game.js CHEST）；金幣記在 d，靈石 o.ls／中品走 o.pz，飼料走 o.pz，高級品 o.xt/xf/zf/rbd
  function lmChest() {
    const C = [[0.11, 'coin:1000'], [0.11, 'coin:2000'], [0.05, 'coin:3000'], [0.20, 'ls:1'], [0.13, 'food'], [0.20, 'ls:3'], [0.20, 'ls:10']];
    let r = Math.random(), key = 'coin:1000'; for (const [p, k] of C) { if (r < p) { key = k; break; } r -= p; }
    const [x, o] = mine(), t = today(), got = [];
    if (/^coin:/.test(key)) { const n = +key.slice(5), m = x.d[dev] = x.d[dev] || {}; m[t] = (m[t] || 0) + n; got.push(`💰 ${n.toLocaleString()} 金幣`); }
    else if (key === 'food') { (o.pz = o.pz || []).push('food'); got.push('🍤 靈魚飼料'); }
    else if (key === 'ls:10') { (o.pz = o.pz || []).push('ls:10'); got.push('💎 1 顆中品靈石'); }
    else { const n = +key.slice(3); o.ls = (o.ls || 0) + n; got.push(`💎 ${n} 顆下品靈石`); }
    let q = Math.random(), hk = q < 0.5 ? 'xt' : q < 0.7 ? 'xf' : q < 0.9 ? 'zf' : 'rbd';
    if (hk === 'xt' && rpg().lu) { hk = 'xf'; o.xt = (o.xt || 0) + 1; got.push('⛏️ 1 片玄鐵碎片'); }   // KEEPDUP20261226 有爐子了：仙界碎片照給，玄鐵碎片另外多給
    o[hk] = (o[hk] || 0) + 1;
    got.push({ xt: '⛏️ 1 片玄鐵碎片', xf: '✨ 1 片仙界碎片', zf: '📜 1 片字訣碎片', rbd: '🔴 1 片紅豆丹碎片' }[hk]);
    put(x); hud();
    return { got };
  }
  window.Game = GAMEON ? { lmChest, on: () => true, addCoins: n => { earn('battle-' + Date.now(), n); hud(true); }, chestProg, earn, coins: balance, hud, streak, groupDone, dailyPiece, resultHtml, bindResult, spins: () => avail(false), sspins: () => avail(true), openSpin, ls: lsBal, realmReward, addLs: u => { const [x, o] = mine(); o.ls = (o.ls || 0) + u; put(x); hud(true); }, addSup: () => { const [x, o] = mine(); o.ss = (o.ss || 0) + 1; put(x); hud(true); }, addTk: () => { const [x, o] = mine(); o.tk = (o.tk || 0) + 1; put(x); hud(true); }, addGem: () => { const k = pickGem().split(':')[1], [x, o] = mine(); (o.pz = o.pz || []).push(`gem:${k}:1`); put(x); hud(true); return GEMS[k][0] + ' ×1'; },   /* catch1223 接答案連對 5 題：1 顆魚缸寶石，和天機寶鼎抽到的走同一條路（pz） */ addYs: () => { const [x, o] = mine(); o.ys = (o.ys || 0) + 1; put(x); hud(true); },   /* 御時碎片（文法，2026-12-20），冒險版 credit 時放進儲物袋 */ addRb: () => { const [x, o] = mine(); o.rb = (o.rb || 0) + 1; put(x); hud(true); }, addKp: () => { const [x, o] = mine(); o.kp = (o.kp || 0) + 1; o.cg = (o.cg || 0) + 1; put(x); hud(true); },   /* addKp：小說讀完一章送 1 片鑰匙拼圖，也算練完 1 組（2026-12-20 使用者） */ addSh: k => { if (!/^(xt|rbd|xf|zf)$/.test(k)) return; const [x, o] = mine(); o[k] = (o[k] || 0) + 1; put(x); hud(true); },   /* 小說連對 20 題掉的碎片（2026-12-20 使用者）：玄鐵 xt／紅豆丹碎片 rbd／仙界 xf／字訣 zf，冒險版 credit 時加進去 */ addXf: (n, k) => { const f = k === 'zf' ? 'zf' : 'xf', [x, o] = mine(); o[f] = (o[f] || 0) + n; put(x); hud(true); } }   // addXf：仙界碎片 xf／字訣碎片 zf（小說閱讀測驗，冒險版 credit 時加進 G.xf／G.zf）   // addSup：送 1 次超高級天機寶鼎（閱讀活動 2026-12-19）
    : { earn, coins: balance, hud };
})();
