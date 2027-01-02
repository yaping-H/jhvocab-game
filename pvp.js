'use strict';
/* ⚔ 互動對戰（2027-01-02 使用者「互動魔王下面 可以加一個互動對戰？雙方用自己的資源跟鍛鍊成果加上可閃躲…對方代號邀約與接受…1 分鐘後失效…雙方都要活動券才行」）
   - 遊戲頁（我的角色 → 互動對戰）：打對方代號邀約、看到邀約按接受、對戰都在這裡；單字術首頁也載入這一支，只負責跳出「某某向你約戰」，點了到遊戲頁
   - 伺服器 wordshu-pvp 只當傳話和裁判（血量、輪到誰、輸贏）；活動券、道具、金幣都在遊戲頁的存檔做
   - 活動券：兩邊都進場、真的要開打了才扣；沒打成就還 1 次（G.bdg／G.bdu，跟互動魔王共用次數）
   - 道具跟真實魔王一樣：用掉的會扣，打贏或平手還回來（G.bdOk[這一場] 有記號就是結算過，兩台不會領兩次；金額記在 G.bdGot 的 pv-…）
   - 這一場的鑰匙記在 localStorage pv:s:<這一場>（每場一份，結算存好了才刪）：重新整理、斷線 15 秒內回得來；打完才斷的，一小時內打開遊戲頁會補結算 */
(function () {
  if (window.PvP || window.top !== window.self) return;
  const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  const API = (LOCAL && localStorage.getItem('pv:api')) || 'https://wordshu-pvp.s41335.workers.dev', WS = API.replace(/^http/, 'ws');
  const WIN = 3000, DRAW = 1500, LOSE = 1000;
  const FREE = true;   // 試玩期：用掉的丹藥都不扣（2027-01-02 使用者「先不扣用掉的丹藥？」）。要開始扣就改成 false，文字會跟著換
  const parse = s => { try { return JSON.parse(s); } catch (e) { return null; } };
  const get = k => { try { return parse(localStorage.getItem(k)); } catch (e) { return null; } }, put = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } };
  const acc = () => get('jhvocab-sync') || {}, uid = () => String(acc().id || '').trim().toLowerCase(), login = () => !!(acc().id && acc().pw);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Math.round(+n || 0).toLocaleString('en-US');
  const A = () => (typeof Game !== 'undefined' && Game._pvp) ? Game._pvp : null;   // 有遊戲存檔的頁面才有
  const $ = id => document.getElementById(id);
  const allow = () => localStorage.getItem('pv:off:' + uid()) !== '1';
  const say = (t, ms) => { const a = A(); if (a) return a.toast(t, ms || 2600); try { if (typeof toast === 'function') return toast(t, ms || 2600); } catch (e) { /* */ } };

  /* ---------- 大廳：一條平常休眠的連線，只收邀約 ---------- */
  let sock = null, conn = '', tries = 0, retry = 0, pong = 0, quietNow = false, want = false;   // conn：'' 沒連、'…' 連線中、'ok'、'bad' 連不上
  let inv = [], sent = null, onPage = null;   // inv 收到的邀約 [{iid, from, end}]；sent 我送出的 {iid, to, end, on}；onPage 對戰頁開著時的重畫函式
  const redraw = () => { bar(); if (onPage) onPage(); };
  async function token() {
    const id = uid(), t = get('pv:tok'); if (t && t.id === id && t.e > Date.now()) return t.t;
    const c = new AbortController(), to = setTimeout(() => c.abort(), 12000);
    try {
      const r = await fetch(API + '/hello', { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: acc().id, pw: acc().pw }), signal: c.signal });
      const j = await r.json(); if (!j.t) return ''; put('pv:tok', { id, t: j.t, e: Date.now() + 82800000 }); return j.t;
    } catch (e) { return ''; } finally { clearTimeout(to); }
  }
  async function connect() {
    clearTimeout(retry); const page = !!onPage, quiet = !allow();
    want = login() && !document.hidden && !F && (page || !quiet);
    if (!want) return; if (sock || conn === '…') return;
    conn = '…'; const who = uid(), t = await token();
    if (who !== uid() || (!onPage && !allow())) { conn = ''; return; }
    if (F) { conn = ''; return; } if (!t) return lost();
    quietNow = quiet; let s; try { s = new WebSocket(WS + '/lobby' + (quiet ? '?q=1' : ''), ['pvp', t]); } catch (e) { return lost(); }
    sock = s; let opened = false; const to = setTimeout(() => { if (!opened) s.close(); }, 12000);
    s.onopen = () => { opened = true; clearTimeout(to); conn = 'ok'; tries = 0; pong = Date.now(); redraw(); };
    s.onmessage = e => { pong = Date.now(); if (e.data === 'pong') return; const m = parse(e.data); if (m) onLobby(m); };
    s.onclose = () => { clearTimeout(to); if (sock !== s) return; sock = null; if (!opened && tries % 3 === 2) put('pv:tok', null); lost(); };
  }
  function lost() { conn = 'bad'; if (sent) sent = null; redraw(); clearTimeout(retry); const ms = [3000, 10000, 30000, 120000, 300000][Math.min(tries++, 4)]; retry = setTimeout(() => { if (conn === 'bad') conn = ''; connect(); }, onPage ? Math.min(ms, 10000) : ms); }
  function drop() { clearTimeout(retry); const s = sock; sock = null; conn = ''; if (s) try { s.close(); } catch (e) { /* */ } }
  const tell = m => { if (!sock || sock.readyState !== 1) return false; sock.send(JSON.stringify(m)); return true; };
  setInterval(() => { if (!sock || sock.readyState !== 1) return; if (Date.now() - pong > 75000) { const s = sock; sock = null; try { s.close(); } catch (e) { /* */ } conn = ''; connect(); return; } sock.send('ping'); }, 45000);
  let hid = 0; document.addEventListener('visibilitychange', () => {
    clearTimeout(hid); if (document.hidden) { hid = setTimeout(() => { if (!F) drop(); }, 300000); return; }
    if (sock && sock.readyState === 1) { const p0 = pong; sock.send('ping'); setTimeout(() => { if (pong === p0 && sock) { drop(); connect(); } }, 4000); } else { conn = ''; tries = 0; connect(); }
  });
  function onLobby(m) {
    const now = Date.now();
    if (m.k === 'hi') inv = (m.inv || []).map(x => ({ iid: x.iid, from: String(x.from), end: now + x.left }));
    else if (m.k === 'inv') { inv = inv.filter(x => x.from !== m.from); inv.push({ iid: m.iid, from: String(m.from), end: now + m.left }); if (navigator.vibrate) try { navigator.vibrate([80, 60, 80]); } catch (e) { /* */ } }
    else if (m.k === 'gone') { const x = inv.find(y => y.iid === m.iid); inv = inv.filter(y => y.iid !== m.iid); if (m.late) say('這份邀約已經失效了，請對方再約一次'); else if (x && onPage) say(`${x.from} 取消了邀約`); }
    else if (m.k === 'sent') sent = { iid: m.iid, to: m.to, end: now + m.left, on: m.on };
    else if (m.k === 'no') { if (sent && sent.iid === m.iid) sent = null; say(`${m.to} 現在不方便，這次先不打`); }
    else if (m.k === 'err') { sent = null; say({ self: '不能約自己喔', fast: '按太快了，等 3 秒再約', busy: '太多人在約他了，等一下再試', no: '他剛剛婉拒了，過 1 分鐘再約', id: '先打對方的代號' }[m.e] || '沒有送出，再試一次'); }
    else if (m.k === 'go') {
      if (F) return;   // 已經在打了（正常不會發生）：不進場，那一場兩邊都不扣券
      inv = []; sent = null; put('pv:last:' + uid(), [m.foe, ...(get('pv:last:' + uid()) || []).filter(x => x !== m.foe)].slice(0, 6));
      const s = { id: uid(), room: m.room, key: m.key, foe: m.foe, t: now }; put(SK + s.room, s); try { sessionStorage.setItem('pv:tab', m.room); } catch (e) { /* */ }
      if (A()) fight(s); else location.href = gameUrl();   // 在首頁按了接受，或約完人換了頁：到遊戲頁開打
    }
    redraw();
  }
  const gameUrl = () => { const b = (window.SITE && window.SITE.shop) || '/play/'; return b + '?ret=' + encodeURIComponent(location.origin + location.pathname + '#cnr') + '#pvp'; };

  /* ---------- 邀約提示條（每一頁都有；對戰頁自己有清單，不用） ---------- */
  const snooze = {};
  function bar() {
    inv = inv.filter(x => x.end > Date.now()); if (sent && sent.end <= Date.now()) { say(`${sent.to} 沒有回應，邀約失效了`); sent = null; }
    const x = !onPage && !F && inv.find(y => !snooze[y.iid]); let el = $('pvBar');
    if (!x) { if (el) el.remove(); return; }
    const n = Math.max(0, Math.ceil((x.end - Date.now()) / 1000));
    if (el && el.dataset.i === x.iid) { $('pvBarN').textContent = n; return; }
    if (!el) { el = document.createElement('div'); el.id = 'pvBar'; document.body.appendChild(el); }
    el.dataset.i = x.iid;
    el.innerHTML = `<b>⚔ <span data-noui>${esc(x.from)}</span> <span>向你約戰！</span></b><small><span>剩</span> <i id="pvBarN">${n}</i> <span>秒</span></small><button id="pvBarGo">去看看</button><button id="pvBarNo" aria-label="關掉">✕</button>`;
    $('pvBarGo').onclick = () => { if (A()) PvP.show(); else location.href = gameUrl(); };
    $('pvBarNo').onclick = () => { snooze[x.iid] = 1; bar(); };
  }
  setInterval(() => { if (inv.length || sent) { bar(); if (onPage) onPage(1); } }, 1000);

  /* ---------- 對戰頁 ---------- */
  const runs = () => { const a = A(); return a.bdLeft() + a.tkLeft() + (a.G().ticket2 || 0) * 3; };   // 還能打幾場
  const payTxt = () => { const a = A(), G = a.G(); return a.bdLeft() ? `先用剩下的次數（還有 ${a.bdLeft()} 次，跟互動魔王共用）` : a.tkLeft() ? `用 1 張活動券（你有 ${a.tkLeft()} 張）` : (G.ticket2 || 0) > 0 ? `用 1 張特級活動券，可以打 3 次（你有 ${G.ticket2} 張）` : '你現在沒有活動券：學完一組新單字可得 1 張'; };
  const rec = G => `${G.pvw || 0} 勝 ${G.pvl || 0} 敗${G.pvd ? ` ${G.pvd} 平` : ''}`;
  function cardHtml() {
    const a = A(); if (!a) return ''; const G = a.G(), n = inv.length;
    return `<div class="card g-boss pv-card"><div class="g-boss-pic pv-vs">${a.avatar(G.eq, G.look, 2)}<b>VS</b><span>${a.avatar({}, { skin: 1, shirt: 2, hair: 1 }, 2)}</span></div>
      <div><b>🤝 互動對戰</b><p class="muted small" style="margin:4px 0">跟朋友打一場！用自己的裝備、丹藥和功夫，輪流出招、看紅色範圍閃躲。</p>
      <p class="small" style="margin:2px 0 6px;color:#ffd43b;font-weight:700">入場：兩個人都要 1 張活動券</p>${FREE ? '<p class="small" style="margin:2px 0 6px;color:#b2f2bb;font-weight:700">試玩期：用的丹藥都不會少</p>' : ''}
      <button class="btn gbtn fight" id="gPvp" style="display:block;width:100%">${n ? `🔔 有 ${n} 個人向你約戰！` : '⚔ 約朋友對戰'}</button></div></div>`;
  }
  async function nobody(to) {   // 有沒有這個代號（問送禮物那一支）；查不到、沒網路就當作有
    const c = new AbortController(), t = setTimeout(() => c.abort(), 5000);
    try { const r = await fetch('https://jhvocab-pron.s41335.workers.dev/gift', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ act: 'check', to, id: acc().id, pw: acc().pw }), signal: c.signal }); const j = await r.json(); return r.status === 200 && j.exists === false; } catch (e) { return false; } finally { clearTimeout(t); }
  }
  let backTo = null;
  function show(back) {
    const a = A(); if (!a) return; if (back) backTo = back; const b0 = backTo || (() => a.showChar(window.RET_BACK));
    const leave = () => { onPage = null; if (sent) { tell({ a: 'can', iid: sent.iid }); sent = null; } if (!allow()) drop(); b0(); };
    const G = a.G(), lastL = get('pv:last:' + uid()) || [];
    a.screen(`<div class="stack g-page" id="pvPage">
      <div class="g-head"><h2>🤝 互動對戰</h2><div class="g-coins">🎟️ <span id="pvTk"></span></div></div>
      ${login() ? `<div class="card pv-box" id="pvInv"></div>
      <div class="card pv-box"><h3>約朋友打一場</h3>
        <form id="pvForm"><input id="pvTo" maxlength="30" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="對方的代號" value="${esc(lastL[0] || '')}"><button class="btn primary" id="pvSend">⚔ 送出邀約</button></form>
        ${lastL.length ? `<div class="pv-last"><small class="muted">最近打過</small>${lastL.map(x => `<button class="btn small-btn" data-pl="${esc(x)}" data-noui>${esc(x)}</button>`).join('')}</div>` : ''}
        <div id="pvMsg" class="pv-msg"></div></div>
      <div class="card pv-box"><p class="small" style="margin:0"><b>入場</b>　<span id="pvPay"></span></p>
        <p class="small" style="margin:6px 0 0"><b>獎勵</b>　贏 💰 ${fmt(WIN)}・平手 💰 ${fmt(DRAW)}・打完輸了 💰 ${fmt(LOSE)}</p>
        <p class="small" style="margin:6px 0 0"><b>戰績</b>　<span>${rec(G)}</span></p>
        <label class="pv-sw"><input type="checkbox" id="pvOn" ${allow() ? 'checked' : ''}> <span>接受別人的邀約</span></label></div>
      <details class="card pv-box"><summary><b>怎麼打？</b></summary><ul class="pv-how">
        <li>輪到你：選一招，按住 ⚔ 蓄力，指針到<b>金色</b>放開，傷害最高，對方閃躲的時間也最短。</li>
        <li>輪到對方：地上亮<b>紅色</b>就是要打到的地方，按方向鍵或滑動閃開。</li>
        <li>最後一刻才閃開＝完美閃躲，馬上點畫面可以反擊。</li>
        <li>看對方站在哪裡再選招：直劈打直的一排、橫劈打橫的一排、迴旋打外圈、追身專打他站的地方、假動作會中途變招。</li>
        <li>裝備、字訣術、清心術、神識、御時術、極・裝備都算。差距會縮小一點，所以技巧好也能贏。</li>
        ${FREE ? '<li>試玩期：你有的丹藥都可以用，<b>用了不會少。</b></li>' : '<li>丹藥從你的儲物袋拿，用了會扣；<b>打贏或平手全部還你。</b></li>'}
        <li>最多打 90 秒，時間到看誰剩的血比較多。中途離開或斷線超過 15 秒算輸。</li>
        <li>活動券等兩個人都進場才扣，沒打成不會扣。</li></ul></details>`
      : '<div class="card center"><p>要先登入代號，才能跟朋友對戰。</p></div>'}
      <div class="row"><button class="btn g-backbig" id="pvBack">← 回我的角色</button></div></div>`, { crumb: '互動對戰' });
    $('pvBack').onclick = leave;
    if (!login()) return;
    onPage = tick => { if (!$('pvPage')) { onPage = null; if (!allow()) drop(); bar(); return; } paint(tick); };
    $('pvForm').onsubmit = async e => {
      e.preventDefault(); const to = $('pvTo').value.trim().toLowerCase(); if (sent) { tell({ a: 'can', iid: sent.iid }); sent = null; return paint(); }
      if (!to) return say('先打對方的代號'); if (to === uid()) return say('不能約自己喔'); if (!runs()) return say('你現在沒有活動券：學完一組新單字可得 1 張', 3000);
      if (conn !== 'ok') return say('還沒連上對戰大廳，等一下再試'); document.activeElement.blur();
      if (await nobody(to)) return say('沒有這個代號，再檢查一下');   // 查不到（沒網路）就照送
      if (!tell({ a: 'inv', to })) say('沒有送出，再試一次');
    };
    document.querySelectorAll('[data-pl]').forEach(b => (b.onclick = () => { $('pvTo').value = b.dataset.pl; }));
    $('pvOn').onchange = e => { try { if (e.target.checked) localStorage.removeItem('pv:off:' + uid()); else localStorage.setItem('pv:off:' + uid(), '1'); } catch (x) { /* */ } sent = null; inv = []; drop(); connect(); say(e.target.checked ? '打開了：朋友可以約你' : '關掉了：別人約不到你，你還是可以約別人', 3000); };
    bar(); paint(); tries = 0; if (conn === 'bad') conn = ''; connect();
  }
  function paint(tick) {
    const L = inv.filter(x => x.end > Date.now()), left = x => Math.max(0, Math.ceil((x.end - Date.now()) / 1000)), ok = runs() > 0, box = $('pvInv'), ck = L.map(x => x.iid).join() + ok;
    $('pvTk').textContent = A().tkLeft(); $('pvPay').textContent = payTxt();
    if (box.dataset.k !== ck) {
      box.dataset.k = ck; box.hidden = !L.length; box.classList.toggle('hot', !!L.length);
      box.innerHTML = '<h3>🔔 有人向你約戰</h3>' + L.map(x => `<div class="pv-inv"><b data-noui>${esc(x.from)}</b><small><span>剩</span> <i data-pn="${x.iid}">${left(x)}</i> <span>秒</span></small><button class="btn primary" data-pa="${x.iid}" ${ok ? '' : 'disabled'}>⚔ 接受</button><button class="btn" data-pd="${x.iid}">這次不打</button></div>`).join('') + (ok ? '' : '<p class="small pv-bad">你現在沒有活動券：學完一組新單字可得 1 張</p>');
      box.querySelectorAll('[data-pa]').forEach(b => (b.onclick = () => { if (!A().same()) return alert('別的分頁剛玩過，這一頁是舊的。請重新整理再接受。'); if (tell({ a: 'acc', iid: b.dataset.pa })) { b.disabled = true; b.textContent = '進場中…'; } else say('還沒連上，等一下再按'); }));
      box.querySelectorAll('[data-pd]').forEach(b => (b.onclick = () => { tell({ a: 'dec', iid: b.dataset.pd }); inv = inv.filter(x => x.iid !== b.dataset.pd); paint(); }));
    } else L.forEach(x => { const i = box.querySelector(`[data-pn="${x.iid}"]`); if (i) i.textContent = left(x); });
    $('pvSend').textContent = sent ? '取消邀約' : '⚔ 送出邀約'; $('pvTo').disabled = !!sent;
    const m = $('pvMsg'), t = sent ? [sent.on ? '已經送到，等他按接受' : '他現在沒開著單字術；1 分鐘內打開就看得到', left(sent)] : conn === 'ok' ? ['', 0] : conn === 'bad' ? ['連不上對戰大廳，會自動再試', 0] : ['連線中…', 0];
    if (m.dataset.t !== t[0]) { m.dataset.t = t[0]; m.innerHTML = t[0] ? `<span>${t[0]}</span>${sent ? `　<span>剩</span> <i></i> <span>秒</span>` : ''}` : ''; }
    const i = m.querySelector('i'); if (i) i.textContent = t[1];
  }

  /* ---------- 券、道具、獎勵：全部在遊戲存檔做 ---------- */
  const REAL = ['rb', 'tea', 'fire', 'dyheal', 'dyatk', 'dydef', 'dyspd', 'dyarm'];
  const have = (G, k) => Math.max(0, Math.floor(+(k === 'rb' ? G.rbp : k.startsWith('dy') ? (G.dy || {})[k.slice(2)] : (G.it || {})[k]) || 0));
  const give = (G, k, n) => { const v = Math.max(0, have(G, k) + n); if (k === 'rb') G.rbp = v; else if (k.startsWith('dy')) G.dy = { ...(G.dy || {}), [k.slice(2)]: v }; else G.it = { ...(G.it || {}), [k]: v }; };
  const SK = 'pv:s:', sessAll = () => Object.keys(localStorage).filter(k => k.startsWith(SK)).map(get).filter(s => s && s.room && s.id === uid()).sort((a, b) => a.t - b.t);
  const saved = f => { const r = get('jhvocab-game:rpg'); return !!r && f(r); };   // 真的寫進去了嗎（容量滿了、這台剛被登出都會寫不進去）
  function pay(s) {   // 開打：用剩下的次數 → 活動券 → 特級活動券
    const a = A(), G = a.G(); if (s.paid) return true; if (!a.same()) return false; const b0 = [G.bdg, G.bdu, G.ticket2]; let tk = null;
    if (!a.bdLeft()) {
      const t = (G.tickets || []).find(x => !x.u);
      if (t) { tk = t; t.u = a.today(); t.us = 'pvp'; G.bdg = (G.bdg || 0) + 1; } else if ((G.ticket2 || 0) > 0) { G.ticket2--; G.bdg = (G.bdg || 0) + 3; } else return false;
    }
    G.bdu = (G.bdu || 0) + 1; s.paid = 1; put(SK + s.room, s); a.save(true);
    if (!saved(r => r.bdu === G.bdu)) { [G.bdg, G.bdu, G.ticket2] = b0; if (tk) { delete tk.u; delete tk.us; } s.paid = 0; put(SK + s.room, s); return false; }   // 沒存進去：不扣、不打
    a.hud(); return true;
  }
  function spend(s, used) {   // 伺服器說用掉幾個，就從存檔扣到那麼多（斷線回來也對得起來）
    if (FREE) return; const a = A(), G = a.G(); if (!a.same()) return; s.ded = s.ded || {}; let ch = false;
    for (const k of REAL) { const d = Math.min((+(used || {})[k] || 0) - (s.ded[k] || 0), have(G, k)); if (d > 0) { give(G, k, -d); s.ded[k] = (s.ded[k] || 0) + d; ch = true; } }
    if (ch) { put(SK + s.room, s); a.save(true); }
  }
  // 結算一次：回傳畫面要寫的；false＝這一頁是舊的，先不動（紀錄留著，重新整理後再算）
  function settle(s, m) {
    const a = A(), G = a.G(); if (!a.same()) return false;
    const out = { coins: 0, back: [], lost: [], refund: 0 };
    if (!(G.bdOk || {})[s.room]) {
      if (m.k === 'end') spend(s, (m.used || [])[m.i]);
      const snap = a.bdSnap(), ded = s.ded || {}, r = m.k !== 'end' ? 'void' : m.w < 0 ? 'draw' : m.w === m.i ? 'win' : 'lose';
      if (r === 'void') { if (s.paid) { G.bdg = (G.bdg || 0) + 1; out.refund = 1; } }
      else { const f = { win: 'pvw', draw: 'pvd', lose: 'pvl' }[r]; G[f] = (G[f] || 0) + 1; out.coins = r === 'win' ? WIN : r === 'draw' ? DRAW : m.why === 'ko' || m.why === 'time' ? LOSE : 0; if (out.coins) a.addCoins(out.coins); }
      for (const k in ded) if (ded[k] > 0) { if (r === 'lose') out.lost.push([k, ded[k]]); else { give(G, k, ded[k]); out.back.push([k, ded[k]]); } }
      const old = Date.now() - 30 * 864e5, K = {}; for (const [k, t] of Object.entries(G.bdOk || {})) if (t > old) K[k] = t; K[s.room] = Date.now(); G.bdOk = K;
      a.bdLedger('pv-' + s.room, snap); a.save(true); a.hud();
    }
    if (!saved(r => (r.bdOk || {})[s.room])) return false;   // 沒存進去：紀錄留著，重新整理再算一次
    put(SK + s.room, null); return out;
  }

  /* ---------- 對戰畫面 ---------- */
  const MV = { v: ['直劈', ['u', 'c', 'd']], h: ['橫劈', ['l', 'c', 'r']], o: ['迴旋', ['u', 'l', 'r', 'd']], t: ['追身', ['c']], f: ['假動作', []] };
  const XY = { u: [1, 0], l: [0, 1], c: [1, 1], r: [2, 1], d: [1, 2] }, AT = (x, y) => Object.keys(XY).find(k => XY[k][0] === x && XY[k][1] === y);
  const ico = k => k === 't' ? '<i class="pv-ic">🎯</i>' : k === 'f' ? '<i class="pv-ic">🎭</i>' : `<svg viewBox="0 0 30 30" width="26" height="26">${Object.keys(XY).map(c => `<rect x="${XY[c][0] * 10 + 1}" y="${XY[c][1] * 10 + 1}" width="8" height="8" rx="2" fill="${MV[k][1].includes(c) ? '#e03131' : '#ced4da'}"/>`).join('')}</svg>`;
  const TAG = { gold: '重擊！', ctr: '反擊！', fire: '🔥 火種', crit: '👂 神識暴擊', zj: '📜 字訣多一擊', def: '🛡️ 金剛丹', legs: '✨ 極・護腿' };
  const MISS = { dodge: '閃開了', cloak: '🌫️ 霧隱衣閃過', dyspd: '💨 疾風丹閃過', shield: '✨ 極・盾牌擋下', wings: '✨ 飛起來閃過！' };
  let F = null;   // 正在打的這一場
  function fight(s) {
    if (F) return; const a = A(); onPage = null; drop(); const pb = $('pvBar'); if (pb) pb.remove();
    const me = a.bdMe(true, false, ''), names = {}; me.items.forEach(x => { names[x.k] = x; });
    const meBody = { eq: { ...a.G().eq }, look: a.G().look, hp: me.hp, atk: me.atk, red: me.red, zj: me.zj, crit: me.crit, yz: me.yz, ys: me.ys, xi: me.xian, it: Object.fromEntries(me.items.map(x => [x.k, x.q])) };
    const el = document.createElement('div'); el.id = 'pvF';
    const pad = c => `<div class="pv-pad ${c}">${Object.keys(XY).map(k => `<div class="pv-c" data-k="${k}"></div>`).join('')}<div class="pv-me"></div></div>`;
    el.innerHTML = `<div class="pv-top"><button id="pvQuit">逃跑</button><div id="pvT"></div><div id="pvNet"></div></div>
      <div class="pv-bars"><div><span data-noui>${esc(s.id)}</span><div class="pv-hp"><i id="pvH0"></i></div><b id="pvN0"></b><em id="pvB0"></em></div><div class="r"><span data-noui>${esc(s.foe)}</span><div class="pv-hp"><i id="pvH1"></i></div><b id="pvN1"></b><em id="pvB1"></em></div></div>
      <div class="pv-ar" id="pvAr">${pad('foe')}${pad('mine')}<div class="pv-big" id="pvBig" hidden></div><div class="pv-dp" id="pvDp"><button data-d="up" aria-label="上">▲</button><button data-d="left" aria-label="左">◀</button><button data-d="right" aria-label="右">▶</button><button data-d="down" aria-label="下">▼</button></div></div>
      <div class="pv-pan"><div class="pv-log" id="pvLog">等對方進場…</div><div class="pv-act" id="pvAct"></div><div class="pv-it" id="pvIt"></div></div><div class="pv-over" id="pvOver" hidden></div>`;
    document.body.appendChild(el); const ov = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    const q = x => el.querySelector(x), P = [null, null], T = new Set(), at = (ms, f) => { const t = setTimeout(() => { T.delete(t); if (F && !F.done) f(); }, ms); T.add(t); return t; };
    let i = -1, ws = null, n = 0, bag = { it: {}, healN: 3, cd: {} }, started = false, mode = '', danger = null, endAt = 0, lastMv = 0, lastBad = false, sel = 'v', raf = 0, hold = null, release = null, tend = 0, pongT = Date.now();
    F = { done: false, s };
    const log = t => { $('pvLog').textContent = t; }, big = t => { const b = $('pvBig'); b.hidden = !t; b.textContent = t || ''; };
    const send = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
    const side = w => (w === i ? 'mine' : 'foe'), cells = w => el.querySelectorAll(`.pv-pad.${side(w)} .pv-c`);
    const place = w => { const m = q(`.pv-pad.${side(w)} .pv-me`), [x, y] = XY[P[w].pos] || XY.c, f = w !== i; m.style.setProperty('--x', f ? 2 - x : x); m.style.setProperty('--y', f ? 2 - y : y); };   // 對方面對你：上下左右都反過來
    const pop = (w, t, cls) => { const d = document.createElement('div'); d.className = 'pv-dmg ' + (cls || ''); for (const x of [].concat(t)) { const e = document.createElement('span'); e.textContent = x; d.append(e, ' '); } q(`.pv-pad.${side(w)}`).appendChild(d); setTimeout(() => d.remove(), 1100); };
    function stat() {
      for (const w of [0, 1]) { const p = P[w], z = w === i ? 0 : 1; if (!p) continue; $('pvH' + z).style.width = Math.max(0, p.hp / p.max * 100) + '%'; $('pvN' + z).textContent = `${p.hp} / ${p.max}`;
        $('pvB' + z).textContent = [p.ys > 0 && '⏳' + p.ys, p.atkX && '💪', p.def > 0 && '🛡️' + p.def, p.arm && '📿', p.cloak && '💨', p.fire > 0 && '🔥' + p.fire].filter(Boolean).join(' '); }
    }
    function pics() {
      const ok = e => Object.fromEntries(Object.entries(e || {}).filter(([k, v]) => a.ITEM[v] && a.ITEM[v].s === k)), lk = l => ({ skin: Math.floor(+(l || {}).skin || 0) % 5, shirt: Math.floor(+(l || {}).shirt || 0) % 7, hair: Math.floor(+(l || {}).hair || 0) % 5 });   // 對方送來的只當編號用，不直接放進畫面
      q('.pv-pad.mine .pv-me').innerHTML = a.avatar(a.G().eq, a.G().look, 2); q('.pv-pad.foe .pv-me').innerHTML = a.avatar(ok(P[i ^ 1].eq), lk(P[i ^ 1].look), 2);
    }
    function items() {
      const p = P[i], H = { rb: 1, tea: 1, dyheal: 1 };
      $('pvIt').innerHTML = Object.keys(names).filter(k => meBody.it[k] > 0).map(k => { const x = names[k], c = (bag.it || {})[k] || 0;
        const no = !started || !c || ((H[k] || k === 'heal') && p.hp >= p.max) || (H[k] && bag.healN <= 0) || ((k === 'cloak' || k === 'dyspd') && p.cloak) || (k === 'dyatk' && p.atkX) || (k === 'dydef' && p.def > 0) || (k === 'dyarm' && p.arm) || (k === 'fire' && p.fire > 0) || (k === 'ys' && p.ys > 0);
        return `<button data-it="${k}" title="${esc(x.n)}" ${no ? 'disabled' : ''}><i>${x.ic}</i><span>${esc(x.n)}</span><b>×${c}</b></button>`; }).join('');
      $('pvIt').querySelectorAll('[data-it]').forEach(b => (b.onclick = () => { b.disabled = true; send({ a: 'it', it: b.dataset.it }); }));
    }
    const sync = S => { [0, 1].forEach(w => { const keep = w === i && mode === 'dodge' ? P[w].pos : null; P[w] = { ...(P[w] || {}), ...S[w] }; if (keep) P[w].pos = keep; }); stat(); };
    const quiet = () => { cancelAnimationFrame(raf); hold = release = null; $('pvAct').innerHTML = ''; el.querySelectorAll('.pv-c').forEach(c => c.classList.remove('warn', 'boom')); big(''); };

    function myTurn(m) {   // 選招＋蓄力
      mode = 'atk'; bag.cd = m.cd || {}; if (bag.cd[sel] > 0) sel = 'v'; const z = m.z, zw = m.zw, foe = () => P[i ^ 1].pos, hit = k => (k === 't' || k === 'f' ? true : MV[k][1].includes(foe()));
      log('輪到你！選一招，按住 ⚔ 蓄力，到金色放開');
      $('pvAct').innerHTML = `<div class="pv-mv">${Object.keys(MV).map(k => `<button data-m="${k}" ${bag.cd[k] > 0 ? 'disabled' : ''}>${ico(k)}<span>${MV[k][0]}</span>${bag.cd[k] > 0 ? `<b>${bag.cd[k]}</b>` : ''}</button>`).join('')}</div>
        <div class="pv-ch"><div class="pv-mt"><div class="ok" style="left:${(z - 0.12) * 100}%;width:${(zw + 0.24) * 100}%"></div><div class="gold" style="left:${z * 100}%;width:${zw * 100}%"></div><div class="nd" id="pvNd"></div></div><button id="pvHold">⚔ 按住蓄力</button></div>`;
      const mark = () => { el.querySelectorAll('[data-m]').forEach(b => { b.classList.toggle('on', b.dataset.m === sel); b.classList.toggle('dim', !hit(b.dataset.m)); }); };
      F.pick = k => { if (bag.cd[k] > 0 || done || hs) return; sel = k; mark(); }; F.mark = mark;
      el.querySelectorAll('[data-m]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); F.pick(b.dataset.m); })); mark();
      const hb = $('pvHold'); let hs = 0, x = 0, done = false;
      const tick = now => { if (done || F.done) return; if (hs) { const ph = Math.max(0, (now - hs) / 650) % 2; x = ph < 1 ? ph : 2 - ph; $('pvNd').style.left = x * 100 + '%'; } raf = requestAnimationFrame(tick); };
      hold = () => { if (hs || done) return; hs = performance.now(); hb.classList.add('on'); hb.textContent = '放開！'; };
      release = () => { if (!hs || done) return; done = true; mode = 'wait'; send({ a: 'atk', m: sel, q: x >= z && x <= z + zw ? 2 : x >= z - 0.12 && x <= z + zw + 0.12 ? 1 : 0 }); hb.disabled = true; };
      hb.addEventListener('pointerdown', e => { e.preventDefault(); try { hb.setPointerCapture(e.pointerId); } catch (x) { /* */ } hold && hold(); });
      hb.addEventListener('pointerup', () => release && release()); hb.addEventListener('pointercancel', () => release && release()); hb.addEventListener('contextmenu', e => e.preventDefault());
      raf = requestAnimationFrame(tick);
    }
    function strike(m) {
      quiet(); const d = m.who ^ 1, mine = d === i, L = cells(d), set = c => { danger = c; L.forEach(x => x.classList.toggle('warn', c.includes(x.dataset.k))); };
      const fast = m.q === 2; if (mine) { mode = 'dodge'; lastMv = 0; log(`${fast ? '重擊！' : ''}${MV[m.m][0]}來了，快閃！`); el.classList.add('hot'); } else { mode = 'wait'; log(`你使出${MV[m.m][0]}${fast ? '，又快又重！' : ''}`); }
      if (m.m === 'f' && mine) log('快閃！'); const my = ++n; const am = q(`.pv-pad.${side(m.who)} .pv-me`); am.classList.remove('atk'); void am.offsetWidth; am.classList.add('atk');
      const fin = () => { if (my !== n) return; L.forEach(x => { x.classList.remove('warn'); if (danger.includes(x.dataset.k)) x.classList.add('boom'); }); setTimeout(() => L.forEach(x => x.classList.remove('boom')), 260);
        if (mine) { const safe = !danger.includes(P[i].pos), pf = safe && lastBad && performance.now() - lastMv <= 300 + (meBody.xi && meBody.xi.cape ? 40 : 0); mode = 'wait'; send({ a: 'res', p: P[i].pos, pf: pf ? 1 : 0 }); } el.classList.remove('hot'); };
      set(m.c1); at(m.T1, () => { if (my !== n) return; if (!m.c2) return fin(); big('🎭 假動作！'); lastMv = 0; set(m.c2); at(m.T2, () => { big(''); fin(); }); });
    }
    const shake = () => { const r = $('pvAr'); r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) { /* */ } };
    const hurt = (w, d, t) => { pop(w, ['-' + d, ...(t || []).map(x => TAG[x]).filter(Boolean)], w === i ? 'bad' : 'hit'); if (w === i) shake(); };
    function on(m) {
      if (F.done) return;
      if (m.k === 'pong') return;
      if (m.k === 'in') return log('對方進場了！');
      if (m.k === 'pay') { if (pay(s)) { send({ a: 'paid' }); log('兩邊都到齊了！'); } else send({ a: 'quit', why: 'tk' }); return; }
      if (m.k === 'start' || m.k === 'snap') {
        i = m.i; n++; P[0] = m.P[0]; P[1] = m.P[1]; bag = m.me; tend = Date.now() + m.left; quiet(); pics(); stat(); place(0); place(1); spend(s, bag.used);
        started = true; items(); mode = 'wait';
        if (m.k === 'start') { log('準備！'); ['3', '2', '1'].forEach((t, j) => at(j * 1000 + 300, () => big(t))); at(3300, () => big('')); tend += 3600; } else { log('回來了，等下一招'); if (m.turn) on(m.turn); }
        return;
      }
      if (i < 0 && m.k !== 'end' && m.k !== 'void') return;
      if (m.k === 'turn') { quiet(); tend = Date.now() + m.left; if (m.who === i) myTurn(m); else { mode = 'move'; log('對方在蓄力，可以先換位置'); } return; }
      if (m.k === 'mv') { P[i ^ 1].pos = m.p; place(i ^ 1); if (F.mark && mode === 'atk') F.mark(); return; }
      if (m.k === 'strike') return strike(m);
      if (m.k === 'res') { mode = 'wait'; sync(m.S); place(0); place(1); items(); if (m.miss) { pop(m.who, m.pf ? '完美閃躲！' : MISS[m.miss] || '閃開了', 'good'); } else hurt(m.who, m.d, m.t); if (m.pf && m.who === i) { mode = 'ctr'; big('⚔ 點畫面反擊！'); at(1500, () => { if (mode === 'ctr') { mode = 'wait'; big(''); } }); } return; }
      if (m.k === 'hit') { big(''); P[0].hp = m.hp[0]; P[1].hp = m.hp[1]; stat(); if (m.fly) pop(m.who, MISS.wings, 'good'); else hurt(m.who, m.d, m.t); return; }
      if (m.k === 'it') { const x = names[m.it] || {}, nm = { tl: '⚡ 掌心雷', heal: '🌿 回春丹', rb: '🔴 紅豆丹', tea: '🍃 葉療茶', fire: '🔥 火種', cloak: '🌫️ 霧隱衣', dyheal: '💊 補血丹', dyatk: '💪 狂力丹', dydef: '🛡️ 金剛丹', dyspd: '💨 疾風丹', dyarm: '📿 護體符', ys: '⏳ 御時術' }[m.it] || x.n; sync(m.S);
        if (m.it === 'tl') { if (m.v === 'fly') pop(m.who ^ 1, MISS.wings, 'good'); else hurt(m.who ^ 1, m.v, []); } else pop(m.who, [nm, m.v ? '+' + m.v : ''], 'good'); items(); return; }
      if (m.k === 'bag') { bag = m.me; items(); return spend(s, bag.used); }
      if (m.k === 'frz') { quiet(); mode = 'move'; pop(m.who, '⏳ 被定住了', 'good'); return log(m.who === i ? '你被時間定住了，這一回合不能出招' : '對方被時間定住了，再換你！'); }
      if (m.k === 'x') return pop(m.who, '✨ 看穿假動作！', 'good');
      if (m.k === 'drop') { $('pvNet').textContent = '對方斷線了，等他 15 秒'; return; }
      if (m.k === 'back') { $('pvNet').textContent = ''; return; }
      if (m.k === 'moved') { F.done = true; return over('這一場在另一個分頁打開了', '', [['關掉', () => { try { sessionStorage.removeItem('pv:tab'); } catch (e) { /* */ } close(true); }]]); }
      if (m.k === 'end' || m.k === 'void') finish(m);
    }
    function finish(m) {
      F.done = true; quiet(); if (m.k === 'end' && P[0]) { P[0].hp = m.hp[0]; P[1].hp = m.hp[1]; stat(); }
      const r = settle(s, m), nm = L => L.map(([k, c]) => `${(names[k] || {}).ic || ''} <span>${(names[k] || {}).n || { rb: '紅豆丹', tea: '葉療茶', fire: '火種', dyheal: '補血丹', dyatk: '狂力丹', dydef: '金剛丹', dyspd: '疾風丹', dyarm: '護體符' }[k]}</span> ×${c}`).join('　');
      if (r === false) return over('結果出來了', '<p>這一頁的存檔是舊的，或剛剛沒有存進去。重新整理就會結算，獎勵不會不見。</p>', [['重新整理', () => location.reload()]]);
      if (m.k === 'void') return over('這一場沒打成', `<p>${{ join: '等了 25 秒，有人沒進場', pay: '有人沒有準備好', tk: '有人的活動券不夠，或開著舊的分頁', quit: '有人離開了', both: '兩邊都斷線了' }[m.why] || '連線中斷了'}</p><p>${r.refund ? '活動券的次數還給你了（剩下的次數跟互動魔王共用）' : '活動券沒有扣'}</p>`, [['回對戰頁', again]]);
      const w = m.w < 0 ? 0 : m.w === m.i ? 1 : -1, why = { quit: w > 0 ? '對方逃跑了' : '你離開了', drop: w > 0 ? '對方斷線太久' : '你斷線太久', time: '時間到，比誰剩的血多', ko: '' }[m.why];
      setTimeout(() => over(w > 0 ? '🏆 你贏了！' : w < 0 ? '💫 這次輸了' : '🤝 平手！', `${why ? `<p>${why}</p>` : ''}${r.coins ? `<p class="pv-co">+💰 ${fmt(r.coins)}</p>` : ''}${r.back.length ? `<p><span>用掉的還給你：</span><span>${nm(r.back)}</span></p>` : ''}${r.lost.length ? `<p><span>這場用掉：</span><span>${nm(r.lost)}</span></p>` : ''}<p class="pv-rc">${rec(a.G())}</p>`, [['⚔ 再約一場', again], ['回我的角色', () => { close(); a.showChar(backTo || window.RET_BACK); }]], w > 0), m.why === 'ko' && started ? 900 : 0);
    }
    function over(h, html, btn, win) { const o = $('pvOver'); o.hidden = false; o.innerHTML = `<div class="${win ? 'win' : ''}"><h2>${h}</h2>${html}<div>${btn.map(([t], j) => `<button data-b="${j}" class="${j ? 'b2' : ''}">${t}</button>`).join('')}</div></div>`; o.querySelectorAll('[data-b]').forEach(b => (b.onclick = btn[+b.dataset.b][1])); }
    function close(stay) {   // stay：先不要自動接回沒打完的那一場（連不上、別的分頁在打）
      n++; cancelAnimationFrame(raf); T.forEach(clearTimeout); clearInterval(clock); removeEventListener('keydown', kd, true); removeEventListener('keyup', ku, true); const w = ws; ws = null; if (w) try { w.close(); } catch (e) { /* */ } el.remove(); document.documentElement.style.overflow = ov; F = null; tries = 0; connect(); if (!stay) setTimeout(resume, 1500); }
    const again = () => { close(); show(); };
    let fails = 0, beat = 0;
    function dial() {
      let w; try { w = new WebSocket(WS + '/room?r=' + s.room, ['pvp', s.key]); } catch (e) { return; } ws = w; let got = false;
      w.onopen = () => { got = true; pongT = Date.now(); $('pvNet').textContent = ''; if (!started) { send({ a: 'join', me: meBody }); } };
      w.onmessage = e => { pongT = Date.now(); fails = 0; const m = parse(e.data); if (m) on(m); };
      w.onclose = () => { if (ws !== w || F.done) return; ws = null; n++; quiet(); mode = ''; $('pvNet').textContent = '連線斷了，重新連線中…'; if (++fails > 12) { F.done = true; return over('連不上了', '<p>網路好像斷了。等一下再打開遊戲頁，會自動結算這一場。</p>', [['回我的角色', () => { close(true); a.showChar(backTo || window.RET_BACK); }]]); } setTimeout(() => { if (F && !F.done && !ws) dial(); }, got ? 400 : 1500); };
    }
    const clock = setInterval(() => {
      if (F.done) return; s.hb = Date.now(); put(SK + s.room, s);
      if (started) { const l = Math.min(90, Math.max(0, Math.ceil((tend - Date.now()) / 1000))); $('pvT').textContent = `⏱ ${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}`; }
      if (ws && ws.readyState === 1) { if (Date.now() - pongT > 9000) { try { const w = ws; w.onclose({}); w.close(); } catch (e) { /* */ } } else if (++beat % 3 === 0) ws.send('ping'); }
    }, 1000);
    $('pvQuit').onclick = () => { if (F.done) return; if (!confirm(started ? (FREE ? '現在離開算輸，確定嗎？' : '現在離開算輸，用掉的丹藥不會還。確定嗎？') : '還沒開打，要離開嗎？活動券不會扣。')) return; send({ a: 'quit' }); if (!ws) { F.done = true; close(); a.showChar(backTo || window.RET_BACK); } };
    /* 操作：方向鍵、滑動、鍵盤。對方蓄力的時候也能先換位置 */
    function move(d) {
      if (mode !== 'dodge' && mode !== 'move') return; const [x, y] = XY[P[i].pos], v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[d], k = AT(x + v[0], y + v[1]); if (!k) return;
      lastBad = mode === 'dodge' && !!danger && danger.includes(P[i].pos); P[i].pos = k; lastMv = performance.now(); place(i); send({ a: 'mv', p: k });
    }
    const counter = () => { if (mode !== 'ctr') return false; mode = 'wait'; big(''); send({ a: 'ctr' }); return true; };
    el.querySelectorAll('#pvDp button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!counter()) move(b.dataset.d); }));
    const ar = $('pvAr'); let sid = null, sx = 0, sy = 0;
    ar.addEventListener('pointerdown', e => { sid = e.pointerId; sx = e.clientX; sy = e.clientY; counter(); });
    ar.addEventListener('pointermove', e => { if (sid !== e.pointerId) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) < 28 && Math.abs(dy) < 28) return; move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); sx = e.clientX; sy = e.clientY; });
    const up = () => { sid = null; }; ar.addEventListener('pointerup', up); ar.addEventListener('pointercancel', up); el.addEventListener('touchmove', e => { if (!e.target.closest('.pv-pan')) e.preventDefault(); }, { passive: false });
    const kd = e => {
      const d = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' }[e.code], sp = e.code === 'Space' || e.code === 'Enter', num = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
      if (F.done || e.ctrlKey || e.metaKey || e.altKey) return; if (d || sp || num) { e.preventDefault(); e.stopPropagation(); } if (e.repeat) return;
      if (sp) { if (!counter() && hold) hold(); } else if (d && mode === 'atk' && (d === 'left' || d === 'right')) { const L = Object.keys(MV).filter(k => !(bag.cd[k] > 0)), j = L.indexOf(sel); F.pick(L[(j + (d === 'right' ? 1 : L.length - 1)) % L.length]); } else if (d) { if (!counter()) move(d); } else if (num && mode === 'atk') F.pick(Object.keys(MV)[num[1] - 1]);
    }, ku = e => { if ((e.code === 'Space' || e.code === 'Enter') && !F.done) { e.preventDefault(); e.stopPropagation(); if (release) release(); } };
    addEventListener('keydown', kd, true); addEventListener('keyup', ku, true);
    dial();
  }

  /* ---------- 還沒結束的一場：回到遊戲頁就接回去（或補結算） ---------- */
  function resume() {
    if (!A() || F) return;
    for (const s of sessAll()) if (Date.now() - s.t > 3300000) { const r = settle(s, { k: 'void' }); if (r && (r.refund || r.back.length)) say('上次的對戰沒打完，活動券的次數和丹藥還給你了', 4000); }   // 太久了，伺服器已經忘記結果：當作沒打成
    const s = sessAll().find(x => Date.now() - x.t <= 3300000); if (!s) return; let mine = false; try { mine = sessionStorage.getItem('pv:tab') === s.room; } catch (e) { /* */ }
    if (mine || Date.now() - (s.hb || s.t) > 6000) return fight(s);
    setTimeout(resume, 7000);   // 別的分頁正在打：等它停了才接手
  }

  const css = document.createElement('style');
  css.textContent = `
#pvBar{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 8px);transform:translateX(-50%);z-index:9400;width:min(460px,calc(100vw - 16px));box-sizing:border-box;display:flex;align-items:center;gap:8px;background:#1d2433;color:#fff;border:2px solid #ffd43b;border-radius:14px;padding:8px 10px;box-shadow:0 6px 20px rgba(0,0,0,.35);font-size:16px}
#pvBar b{flex:1;min-width:0;overflow-wrap:anywhere;line-height:1.3}#pvBar small{white-space:nowrap;color:#ffd43b}#pvBar i{font-style:normal;font-weight:800}
#pvBar button{min-height:40px;border:0;border-radius:10px;background:#ffd43b;color:#1d2433;font-weight:800;padding:0 12px;white-space:nowrap}#pvBarNo{background:transparent!important;color:#fff!important;padding:0 8px!important}
.pv-vs{display:flex;align-items:flex-end;gap:4px}.pv-vs b{align-self:center;color:#ffd43b}.pv-vs span svg{transform:scaleX(-1)}
.pv-box{padding:14px 16px}.pv-box h3{margin:0 0 8px;font-size:18px}.pv-box.hot{border:3px solid #f59f00;background:#fffbea}
#pvForm{display:flex;gap:8px;flex-wrap:wrap}#pvTo{flex:1 1 150px;min-width:0;font-size:20px;font-weight:700;padding:9px 12px;border:2px solid #c9ced8;border-radius:12px;background:#fff;color:#1d2433}
.pv-last{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px}.pv-msg{min-height:1.5em;margin-top:8px;font-size:16px;color:#1864ab;font-weight:700}.pv-msg i,.pv-inv i{font-style:normal}
.pv-inv{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0}.pv-inv b{font-size:20px;flex:1 1 calc(100% - 90px);min-width:0;overflow-wrap:anywhere}.pv-inv button{flex:1 1 110px}.pv-bad{color:#c92a2a;font-weight:700;margin:6px 0 0}
.pv-sw{display:flex;align-items:center;gap:8px;margin-top:10px;min-height:36px;font-size:16px}.pv-sw input{width:22px;height:22px}.pv-how{margin:8px 0 0;padding-left:20px;font-size:15.5px;line-height:1.6}.pv-how li{margin:4px 0}
#pvF{position:fixed;inset:0;z-index:9700;display:flex;flex-direction:column;background:#11162a;color:#fff;font-size:15px;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;--c:clamp(38px,min(7.6vh,15vw),62px);--m:clamp(46px,min(9.4vh,17vw),72px)}
#pvF button{touch-action:manipulation}
.pv-top{display:flex;align-items:center;gap:10px;padding:max(6px,env(safe-area-inset-top)) 10px 2px}.pv-top #pvT{font-weight:800}.pv-top #pvNet{flex:1;text-align:right;color:#ffa8a8;font-weight:700;font-size:13px}
#pvQuit{background:transparent;border:1px solid #868e96;color:#dee2e6;border-radius:8px;padding:4px 10px;font-size:13px;min-height:32px}
.pv-bars{display:flex;gap:10px;padding:2px 10px 4px;max-width:720px;width:100%;box-sizing:border-box;margin:0 auto}.pv-bars>div{flex:1;min-width:0;font-weight:700;font-size:14px}.pv-bars .r{text-align:right}.pv-bars span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pv-hp{height:12px;background:#333;border:2px solid #000;border-radius:6px;overflow:hidden}.pv-hp i{display:block;height:100%;width:100%;background:#51cf66;transition:width .3s}.pv-bars .r .pv-hp i{background:#fa5252;margin-left:auto}.pv-bars b{font-size:12px;opacity:.85}.pv-bars em{font-style:normal;font-size:12px;margin:0 6px}
.pv-ar{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;overflow:hidden;touch-action:none;background:linear-gradient(#1d1640,#4b2f86 60%,#3a2a5e);border-top:3px solid #000;border-bottom:3px solid #000}
#pvF.hot .pv-ar{box-shadow:inset 0 0 0 4px #fa5252}
.pv-pad{position:relative;flex:none;--s:var(--m);width:calc(var(--s)*3);height:calc(var(--s)*3)}.pv-pad.foe{--s:var(--c)}
.pv-c{position:absolute;width:calc(var(--s) - 6px);height:calc(var(--s) - 6px);border-radius:10px;background:rgba(255,255,255,.08);border:2px solid rgba(255,255,255,.22);box-sizing:border-box;left:calc(var(--x)*var(--s) + 3px);top:calc(var(--y)*var(--s) + 3px)}
.pv-c[data-k=u]{--x:1;--y:0}.pv-c[data-k=l]{--x:0;--y:1}.pv-c[data-k=c]{--x:1;--y:1}.pv-c[data-k=r]{--x:2;--y:1}.pv-c[data-k=d]{--x:1;--y:2}
.pv-pad.foe .pv-c[data-k=u]{--y:2}.pv-pad.foe .pv-c[data-k=d]{--y:0}.pv-pad.foe .pv-c[data-k=l]{--x:2}.pv-pad.foe .pv-c[data-k=r]{--x:0}
.pv-c.warn{background:rgba(250,82,82,.6);border-color:#ff8787;box-shadow:0 0 16px #ff6b6b}.pv-c.boom{background:#fff;border-color:#fff}
.pv-me{--x:1;--y:1;position:absolute;left:calc(var(--x)*var(--s));top:calc(var(--y)*var(--s));width:var(--s);height:var(--s);display:flex;align-items:flex-end;justify-content:center;transition:left .09s,top .09s;z-index:3;pointer-events:none}.pv-me svg{width:auto;height:calc(var(--s)*.98);filter:drop-shadow(0 3px 0 rgba(0,0,0,.35))}.pv-me.atk svg{animation:pvAtk .35s}.pv-pad.foe .pv-me.atk svg{animation-name:pvAtk2}
@keyframes pvAtk{45%{transform:translateY(-34px) scale(1.1)}}@keyframes pvAtk2{45%{transform:translateY(34px) scale(1.1)}}
.pv-dmg{position:absolute;left:50%;top:34%;transform:translateX(-50%);z-index:6;font-weight:900;font-size:22px;white-space:nowrap;text-shadow:0 2px 0 #000,0 0 6px #000;animation:pvUp 1.1s forwards;pointer-events:none}.pv-dmg.good{color:#8ce99a}.pv-dmg.bad{color:#ff8787}@keyframes pvUp{60%{opacity:1}to{opacity:0;margin-top:-44px}}
.pv-big{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:8;font-size:28px;font-weight:900;color:#ffd43b;text-shadow:0 3px 0 #000;white-space:nowrap;pointer-events:none}
.pv-ar.shake{animation:pvSh .3s}@keyframes pvSh{25%{transform:translate(4px,-3px)}50%{transform:translate(-4px,3px)}75%{transform:translate(3px,2px)}}
.pv-dp{position:absolute;right:8px;bottom:8px;z-index:7;display:grid;grid-template-columns:repeat(3,44px);grid-template-rows:repeat(3,44px);touch-action:none}.pv-dp button{border:2px solid rgba(255,255,255,.7);background:rgba(20,20,50,.55);color:#fff;border-radius:11px;font-size:19px;padding:0;touch-action:none!important}.pv-dp button:active{background:#ffd43b;color:#1d2433}
.pv-dp [data-d=up]{grid-area:1/2}.pv-dp [data-d=left]{grid-area:2/1}.pv-dp [data-d=right]{grid-area:2/3}.pv-dp [data-d=down]{grid-area:3/2}
@media (max-width:560px) and (orientation:portrait){.pv-pad.mine{margin-right:96px}}
.pv-pan{background:#f8f9fa;color:#1d2433;padding:6px 10px max(8px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:6px}.pv-pan>*{width:100%;max-width:560px;margin:0 auto}
.pv-log{text-align:center;font-weight:800;min-height:22px}.pv-act{min-height:104px}.pv-mv{display:grid;grid-template-columns:repeat(5,1fr);gap:5px}
.pv-mv button{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-height:50px;border:2px solid #adb5bd;border-radius:10px;background:#fff;color:#1d2433;font-size:13px;font-weight:700;padding:2px}.pv-mv button.on{border-color:#e03131;background:#fff0f0;box-shadow:0 0 0 2px #e03131}.pv-mv button.dim:not(.on){opacity:.55}.pv-mv button:disabled{opacity:.3}.pv-mv b{position:absolute;right:4px;top:0;font-size:13px}.pv-ic{font-style:normal;font-size:21px;line-height:26px}
.pv-ch{display:flex;align-items:center;gap:8px;margin-top:6px}.pv-mt{position:relative;flex:1;height:20px;border:3px solid #1d2433;border-radius:10px;background:#ced4da;overflow:hidden}.pv-mt div{position:absolute;top:0;bottom:0}.pv-mt .ok{background:#fff}.pv-mt .gold{background:#ffd43b}.pv-mt .nd{width:4px;margin-left:-2px;background:#c92a2a;left:0}
#pvHold{border:3px solid #1d2433;border-radius:12px;background:#e03131;color:#fff;font-weight:800;font-size:17px;min-height:46px;padding:0 16px;touch-action:none;white-space:nowrap}#pvHold.on{background:#a61e1e}
.pv-it{display:flex;gap:5px;overflow-x:auto;min-height:56px}.pv-it button{flex:1 0 58px;max-width:90px;border:2px solid #1d2433;border-radius:10px;background:#fff;color:#1d2433;font-size:11.5px;font-weight:700;line-height:1.15;padding:2px;min-height:54px}.pv-it i{display:block;font-style:normal;font-size:19px;line-height:22px}.pv-it span{display:block;white-space:nowrap}.pv-it b{color:#d9480f}.pv-it button:disabled{opacity:.35}
.pv-over{position:absolute;inset:0;z-index:20;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:18px}.pv-over[hidden],.pv-big[hidden]{display:none}.pv-over>div{background:#fff;color:#1d2433;border:4px solid #1d2433;border-radius:16px;padding:18px;text-align:center;width:min(380px,100%);box-sizing:border-box}.pv-over .win{background:#fff9e6;border-color:#c98a00}.pv-over h2{margin:0 0 6px}.pv-over p{margin:6px 0;font-size:16px}.pv-over .pv-co{font-size:24px;font-weight:900;color:#e8590c}.pv-over .pv-rc{color:#5a6478}
.pv-over button{margin:8px 4px 0;font-size:17px;font-weight:800;padding:10px 18px;border-radius:12px;border:3px solid #1d2433;background:#1c7ed6;color:#fff}.pv-over .b2{background:#495057}
@media (orientation:landscape) and (max-height:540px){#pvF{display:grid;grid-template:auto auto 1fr/1fr 330px;--c:min(11vh,4.6vw,44px);--m:min(18vh,7.6vw,68px)}.pv-top{grid-area:1/1/2/3}.pv-bars{grid-area:2/1/3/3;max-width:none}.pv-ar{flex-direction:row;padding-right:130px}.pv-pan{justify-content:center;overflow:auto}}`;
  document.head.appendChild(css);

  window.PvP = { show, cardHtml, bindCard: back => { const b = $('gPvp'); if (b) b.onclick = () => show(back); }, _t: { lobby: onLobby, get F() { return F; }, settle, pay, spend } };
  setTimeout(() => { connect(); resume(); }, A() ? 1200 : 4000);
  addEventListener('storage', e => { if (e.key === 'jhvocab-sync') { drop(); inv = []; sent = null; redraw(); connect(); } });
})();
