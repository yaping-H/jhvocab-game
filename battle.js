/* 單字王 冒險版 — 打小怪（2026-12-18 第一隻試玩：練氣・山賊嘍囉）
   獨立的模組：只在結算畫面多一個「⚔️ 迎戰」按鈕，其他學習流程完全不碰。
   有問題時把 index.html 裡的 battle.js 拿掉（或把 ON 改成 false），就回到原樣。
   玩法：答對＝出招（連對 3 題 ×1.5、5 題 ×2，3 秒內答對再 ×1.2），答對後 2 秒狂點螢幕連擊；答錯＝被打；隨時可以逃。 */
const Battle = (() => {
  const ON = true;
  const ENCOUNTER = false;                   // 練習結算畫面要不要出怪（關掉：改成「我的角色」裡的魔物挑戰）
  const DAY_MAX = 3;                         // 魔物挑戰一天幾次（按「挑戰」就算一次）
  const REWARD = 2000;                       // 打贏的金幣（一組約可賺 3 萬多，這是小獎勵）
  const COMBO_MS = 2000, COMBO_MAX = 10;     // 連擊時間、最多點幾下
  // 敵人（之後每個境界加幾隻）
  const MOBS = [
    { id: 'bandit', name: '山賊嘍囉', realm: '練氣', hp: 60, atk: 12, def: 2, pic: banditPic,
      lines: ['山賊嘍囉揮刀砍過來！', '山賊嘍囉：「把金幣交出來！」', '山賊嘍囉一腳踹過來！'] },
  ];
  // 試用道具（之後改成商店買的）
  const TRIAL = () => [
    { id: 'heal', icon: '💊', n: '回春丹', d: '回復 40% 血', q: 1 },
    { id: 'thunder', icon: '⚡', n: '掌心雷符', d: '直接打 25 點', q: 1 },
    { id: 'eye', icon: '👁️', n: '慧眼符', d: '刪掉 2 個錯的選項', q: 2 },
  ];

  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- 山賊嘍囉像素圖（原創，跟小人同一種方塊風） ---------- */
  function banditPic(scale) {
    const R = [], r = (x, y, w, h, c) => R.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`);
    const skin = '#e0ac69', hair = '#3b2a1a', dk = '#1d2433', fur = '#8a6a45', furD = '#6b4f30', cloth = '#7a4b2a', pants = '#5a3a22';
    // 毛皮披肩（在身體後面）
    r(3, 10, 14, 3, fur); r(3, 13, 3, 7, furD); r(14, 13, 3, 5, furD); r(3, 20, 1, 1, furD); r(5, 20, 1, 1, furD);
    // 頭：髮髻、頭巾、刀疤、鬍渣
    r(8, 0, 4, 2, hair); r(6, 2, 8, 8, skin); r(6, 2, 8, 1, hair); r(6, 3, 1, 2, hair); r(13, 3, 1, 2, hair);
    r(6, 3, 8, 1, '#a02a2a'); r(4, 3, 2, 1, '#a02a2a'); r(3, 4, 2, 1, '#a02a2a');
    r(7, 5, 2, 1, dk); r(11, 5, 2, 1, dk); r(8, 6, 1, 1, dk); r(11, 6, 1, 1, dk);
    r(12, 7, 1, 1, '#c0392b'); r(13, 8, 1, 1, '#c0392b'); r(13, 6, 1, 1, '#c0392b');
    r(8, 9, 4, 1, '#b07a48'); r(9, 8, 2, 1, '#7a3b2b');
    // 身體、腰帶
    r(6, 13, 8, 6, cloth); r(7, 13, 6, 1, '#94603a'); r(6, 17, 8, 1, '#3a2a1a'); r(9, 17, 2, 1, '#c9a227');
    // 手
    r(4, 13, 2, 5, cloth); r(14, 12, 2, 6, skin); r(4, 18, 2, 2, skin); r(14, 18, 2, 2, skin);
    // 褲子（破邊）＋綁腿＋鞋
    r(6, 19, 4, 7, pants); r(10, 19, 4, 7, '#4d3220'); r(6, 25, 1, 1, '#2e1f12'); r(13, 25, 1, 1, '#2e1f12');
    r(6, 23, 4, 1, '#c8b48a'); r(10, 23, 4, 1, '#b8a47a');
    r(5, 26, 5, 2, '#2e1f12'); r(10, 26, 5, 2, '#2e1f12');
    // 大砍刀（右手）
    r(16, 15, 2, 5, '#5b3a1e'); r(15, 5, 5, 10, '#c8cdd3'); r(19, 5, 1, 10, '#ffffff'); r(15, 5, 1, 10, '#8a9099');
    r(19, 8, 1, 1, '#8a9099'); r(19, 12, 1, 1, '#8a9099'); r(15, 15, 5, 1, '#3a2a1a');
    return `<svg viewBox="0 0 21 30" width="${21 * scale}" height="${30 * scale}" shape-rendering="crispEdges" aria-hidden="true">${R.join('')}</svg>`;
  }

  /* ---------- 沒有冒險版小人時（一般版、沒裝備）用的布衣村民 ---------- */
  function villagerPic(scale) {
    const R = [], r = (x, y, w, h, c) => R.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`);
    const skin = '#f1c27d', hair = '#2b1d12', dk = '#1d2433', shirt = '#d8c8a8', shirtD = '#bfae8c', pants = '#6b4f30';
    r(16, 5, 2, 14, '#a8743f'); r(16, 5, 1, 14, '#c08a52');                       // 木棍（右手）
    r(6, 2, 8, 8, skin); r(6, 1, 8, 2, hair); r(6, 3, 1, 2, hair); r(13, 3, 1, 2, hair);   // 頭、頭髮
    r(8, 5, 1, 1, dk); r(11, 5, 1, 1, dk); r(9, 8, 2, 1, '#c98a6a');               // 眼睛、嘴
    r(6, 10, 8, 8, shirt); r(9, 10, 2, 3, shirtD); r(6, 15, 8, 1, '#8a6a45');       // 布衣、腰帶
    r(4, 10, 2, 6, shirt); r(14, 10, 2, 6, shirt); r(4, 16, 2, 2, skin); r(14, 16, 3, 2, skin);   // 手
    r(6, 18, 4, 8, pants); r(10, 18, 4, 8, '#5a4128');                             // 褲子
    r(5, 26, 5, 2, '#2e1f12'); r(10, 26, 5, 2, '#2e1f12');                           // 鞋
    return `<svg viewBox="0 0 20 30" width="${20 * scale}" height="${30 * scale}" shape-rendering="crispEdges" aria-hidden="true">${R.join('')}</svg>`;
  }

  /* ---------- 結算畫面的按鈕 ---------- */
  // 三個版本都用這一份（2026-12-18 使用者「不能偏頗」）：冒險版、一般版看 app.js 的 session（學新字、複習）；
  // 單字術的影片組沒有 session，結算前呼叫 Battle.offer(words) 交這一組的字（{w, zh} 或字的 id）
  let pend = null, shown = null;
  // list＝結算畫面上列出的那幾個字（只問這些）；pad＝同一組的其他字，只拿來當錯的選項（字太少時湊滿 4 個選項）
  // 一定留一個標記：就算字不夠也不會退回去用 app.js 舊的 session（2026-12-18 使用者：問的不是剛練完那組的字）
  function offer(list, pad) {
    const q = (list || []).slice(), p = (pad || []).slice(), key = x => (x && typeof x === 'object' ? x.w : x);
    const n = new Set([...q, ...p].map(key)).size;
    pend = { ids: q, pad: p, mobDone: !q.length || n < 4 };
  }
  const hasGame = () => typeof Game !== 'undefined';
  const coinsOn = () => hasGame() && !!Game.addCoins;
  const cur = () => (typeof session !== 'undefined' && session && session.finished && session.ids && session.ids.length >= 4 && (session.kind === 'learn' || session.kind === 'review') ? session : null);
  function btnHtml() {
    if (!ON || (hasGame() && Game.on && !Game.on())) return '';
    setTimeout(snapSave, 500);   // 單字術：剛練完，更新「最近背的字」
    const s = pend || cur();
    pend = null; shown = s;
    if (!ENCOUNTER) return '';   // 2026-12-18 使用者：練習完不要出怪，改到「我的角色」最下面的魔物挑戰
    if (!s || s.mobDone) return '';
    css();
    return `<div class="bt-encounter"><div class="bt-enc-pic">${banditPic(3)}</div>
      <div><b>前方出現一隻山賊嘍囉！</b><div class="bt-enc-sub">${coinsOn() ? `打贏可得 💰 ${REWARD.toLocaleString()}，打不過可以逃` : '答對出招、連對暴擊，打不過可以逃'}</div></div>
      <button class="btn bt-go" id="btGo">⚔️ 迎戰</button></div>`;
  }
  function bind() {
    const b = document.getElementById('btGo');
    if (!b) return;
    b.onclick = () => {
      const s = shown; if (!s || s.mobDone) return;
      s.mobDone = true;
      b.closest('.bt-encounter').remove();
      start(s.ids.slice(), MOBS[0], s.pad || []);
    };
  }

  /* ---------- 魔物挑戰（「我的角色」最下面；一般版放首頁最下面）2026-12-18 使用者 ---------- */
  // 題目：最近 3 天學過或複習過的字（單字王的紀錄＋看影片學單字的紀錄），隨機 10 個；錯的選項也從這些字裡挑
  let onClose = null;
  const TRY_KEY = 'bt-tries:' + location.pathname;   // 這台的次數（一天 DAY_MAX 次）
  const ymdNow = () => new Date().toLocaleDateString('sv');
  function tries() { try { const o = JSON.parse(localStorage.getItem(TRY_KEY) || '{}'); return o.d === ymdNow() ? o.n || 0 : 0; } catch (e) { return 0; } }
  const triesLeft = () => Math.max(0, DAY_MAX - tries());
  // 冒險版、單字術：每次挑戰用 1 張活動券（2026-12-18 使用者「這要用活動券」）；一般版沒有活動券，照樣一天 DAY_MAX 次
  const ticketMode = () => hasGame() && !!Game.useTicket && !!Game.tickets;
  function useTry() { localStorage.setItem(TRY_KEY, JSON.stringify({ d: ymdNow(), n: tries() + 1 })); }
  // 單字術：「我的角色」是開冒險版那一頁（/play/），讀不到單字術自己的字庫編號，
  // 所以單字術每次出結算畫面、或打開網站時，把「最近背的字」存一份 {w, zh} 在單字術這個網站，/play/ 再讀這份
  const SNAP = 'bt-recent';
  const isWS = () => !!(window.SITE && window.SITE.own) && !location.pathname.includes('/play/');
  const isPlay = () => location.pathname.includes('/play/');
  async function snapSave() {
    if (!isWS() || !window.CnnRead || !CnnRead.recentWords) return;
    try { const list = await CnnRead.recentWords(3); localStorage.setItem(SNAP, JSON.stringify({ d: ymdNow(), list: list.map(w => ({ w: w.w, zh: String(w.zh).split('\n')[0] })) })); } catch (e) { /* */ }
  }
  function snapRead() {
    try { const o = JSON.parse(localStorage.getItem(SNAP) || 'null'); if (!o || !o.list) return []; const ago = (Date.now() - new Date(o.d + 'T00:00:00').getTime()) / 864e5; return ago < 3 ? o.list : []; } catch (e) { return []; }
  }
  setTimeout(snapSave, 4000);
  async function recentWords(days = 3) {
    const out = new Map(), add = w => { if (w && w.w && w.zh && !out.has(w.w)) out.set(w.w, { w: w.w, zh: String(w.zh).split('\n')[0] }); };
    try {   // 單字王（學新字／複習）：r.d 是下次複習日，往回推一個間隔就是最後一次練的日子
      if (typeof Store !== 'undefined' && Store.data && Store.data.words && typeof today === 'function' && typeof INTERVALS !== 'undefined' && typeof BY_ID !== 'undefined') {
        const t = today();
        for (const [id, r] of Object.entries(Store.data.words)) if (r && r.d - (INTERVALS[r.b] || 1) >= t - (days - 1)) add(BY_ID.get(+id) || BY_ID.get(id));
      }
    } catch (e) { /* */ }
    if (isPlay()) snapRead().forEach(add);   // 單字術的「我的角色」
    else try { if (window.CnnRead && CnnRead.recentWords) (await CnnRead.recentWords(days)).forEach(add); } catch (e) { /* */ }   // 看影片學單字（要先載大字庫）
    return [...out.values()];
  }
  function cardHtml() {
    if (!ON) return '';
    css();
    const left = triesLeft(), tk = ticketMode(), nT = tk ? Game.tickets() : 0;
    return `<div class="card bt-sec"><h3 class="bt-sec-h">⚔ 魔物挑戰</h3>
      ${MOBS.map(m => `<div class="bt-card"><div class="bt-enc-pic">${m.pic(3)}</div>
        <div class="bt-card-txt"><b>${esc(m.realm)}・${esc(m.name)}</b>
          <div class="bt-enc-sub">用你最近背的字對戰，答對出招、連對暴擊${coinsOn() ? `；打贏得 💰 ${REWARD.toLocaleString()}` : ''}</div>
          <div class="bt-enc-sub">${tk ? (nT ? `每次挑戰用 1 張活動券（你有 <b>${nT}</b> 張）` : '沒有活動券：學完一組新單字可得 1 張') : `今天還能挑戰 <b>${left}</b> / ${DAY_MAX} 次`}</div></div>
        <button class="btn bt-go" data-bt="${m.id}" ${(tk ? nT : left) ? '' : 'disabled'}>⚔ 挑戰</button></div>`).join('')}
    </div>`;
  }
  function bindCard(refresh) {
    document.querySelectorAll('[data-bt]').forEach(b => (b.onclick = async () => {
      const say = m => (typeof toast === 'function' ? toast(m, 2600) : alert(m));
      const tk = ticketMode(), mob = MOBS.find(m => m.id === b.dataset.bt) || MOBS[0];
      if (tk ? !Game.tickets() : !triesLeft()) { say(tk ? '沒有活動券：學完一組新單字可得 1 張' : '今天的挑戰次數用完了，明天再來！'); return; }
      if (b.dataset.busy) return;
      b.dataset.busy = '1'; const lbl = b.textContent; b.textContent = '準備中…';
      let ws = [];
      try { ws = shuf(await recentWords()).slice(0, 10); } finally { delete b.dataset.busy; b.textContent = lbl; }
      if (ws.length < 4) { say('先去背一組單字再來挑戰'); return; }
      if (tk) {
        if (!confirm(`用 1 張活動券挑戰${mob.name}？\n（你有 ${Game.tickets()} 張；輸了或逃跑，券一樣會用掉）`)) return;
        if (!Game.useTicket()) { say('沒有活動券了'); return; }
      } else useTry();
      onClose = refresh || null;
      start(ws, mob, []);
    }));
  }

  /* ---------- 對戰 ---------- */
  let F = null;   // 這一場的狀態
  function start(ids, mob, pad) {
    css();
    const toW = list => (list || []).map(id => (id && typeof id === 'object' ? id : typeof BY_ID !== 'undefined' ? BY_ID.get(id) : null)).filter(w => w && w.w && w.zh);
    const words = toW(ids), padW = toW(pad).filter(x => !words.some(w => w.w === x.w));
    if (!words.length || words.length + padW.length < 4) { if (typeof toast === 'function') toast('這組的字太少，不能對戰'); return; }
    const st = hasGame() && Game.heroStats ? Game.heroStats() : { atk: 0, def: 0 };
    const maxHp = 100 + 2 * st.def;
    // 御時術（2026-12-21 使用者改成主動施放）：按「⏳ 御時術」→ 敵人變慢、持續幾題（快攻、連擊的時間變長，敵人反擊也慢一點）；
    // 每場次數用完就沒了，施放中不能再按；第四層第一次施放還會定住敵人 1 回合（下一次答錯牠不反擊）。表在 cnnread.js YS_CAST
    let Y = null; try { Y = window.CnnRead && CnnRead.yushi ? CnnRead.yushi() : null; } catch (e) { /* */ }
    const yc = Y && Y.ys && Y.cast ? Y.cast : null;
    F = { words, pad: padW, pool: [], mob, foeHp: mob.hp, hp: maxHp, maxHp, atk: 10 + st.atk, def: st.def, streak: 0, best: 0, items: TRIAL(), busy: false, over: false, q: null, t0: 0, taps: 0, combo: false, slow: 0, sk: 1, yc, ysLeft: yc ? yc.n : 0, ysq: 0, ysAns: false, frz: 0, ysFirst: true, ysName: yc ? Y.ysName : '' };
    const el = document.createElement('div');
    el.id = 'btWrap';
    el.innerHTML = `
      <div class="bt-top">
        <button class="bt-flee" id="btFlee">🏃 逃</button>
        <div class="bt-title">${esc(mob.realm)}・${esc(mob.name)}</div>
        <div class="bt-streak" id="btStreak"></div>
      </div>
      <div class="bt-arena" id="btArena">
        <div class="bt-moon"></div>
        <div class="bt-foebar"><span>${esc(mob.name)}</span><div class="bt-bar"><i id="btFoeHp"></i></div><b id="btFoeN"></b></div>
        <div class="bt-foe" id="btFoe"><div class="bt-flip">${mob.pic(6)}</div></div>
        <div class="bt-hero" id="btHero">${hasGame() && Game.heroPic ? Game.heroPic(5) : villagerPic(5)}</div>
        <div class="bt-items" id="btItems"></div>${yc ? '<button class="bt-ys" id="btYs"></button>' : ''}
        <div class="bt-herobar"><span>你</span><div class="bt-bar me"><i id="btHp"></i></div><b id="btHpN"></b></div>
        <div id="btFx"></div>
        <div class="bt-combo" id="btCombo" hidden>👆 狂點！<span id="btComboN"></span></div>
      </div>
      <div class="bt-q" id="btQ"></div>`;
    document.body.appendChild(el);
    document.body.classList.add('bt-lock');
    try { if (document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) { /* */ }
    $('#btFlee').onclick = flee;
    $('#btArena').addEventListener('pointerdown', tap);
    bars(); items();
    say(`${mob.name}擋住了你的去路！答對單字就能出招。`);
    if (yc) { $('#btYs').onclick = e => { e.stopPropagation(); cast(); }; ysBtn(); }
    setTimeout(ask, 900);
  }

  function bars() {
    $('#btFoeHp').style.width = Math.max(0, F.foeHp / F.mob.hp * 100) + '%';
    $('#btFoeN').textContent = Math.max(0, F.foeHp) + '/' + F.mob.hp;
    $('#btHp').style.width = Math.max(0, F.hp / F.maxHp * 100) + '%';
    $('#btHpN').textContent = Math.max(0, F.hp) + '/' + F.maxHp;
    const s = F.streak;
    $('#btStreak').innerHTML = s >= 2 ? `🔥 連對 ${s}${s >= 5 ? '・×2' : s >= 3 ? '・×1.5' : ''}` : '';
  }
  function items() {
    $('#btItems').innerHTML = F.items.map(it => `<button class="bt-item" data-id="${it.id}" ${it.q ? '' : 'disabled'} title="${esc(it.d)}">
      <span class="bt-ic">${it.icon}</span><span class="bt-in">${esc(it.n)}</span><span class="bt-iq">×${it.q}</span></button>`).join('') +
      '<div class="bt-trial">試用品</div>';
    for (const b of document.querySelectorAll('.bt-item')) b.onclick = e => { e.stopPropagation(); use(b.dataset.id); };
  }
  function say(t) { const q = $('#btQ'); if (q && !F.q) q.innerHTML = `<div class="bt-say">${esc(t)}</div>`; }

  function nextWord() {
    if (!F.pool.length) F.pool = shuf(F.words);
    return F.pool.pop();
  }
  function ask() {
    if (!F || F.over) return;
    if (F.ysq > 0 && F.ysAns) { F.ysAns = false; if (--F.ysq <= 0) ysEnd(); else ysBtn(); }   // 御時術：答完一題算一題
    const w = nextWord();
    const others = shuf(F.words.concat(F.pad || []).filter(x => x.w !== w.w)).slice(0, 3);   // 錯的選項：先從這一組的字裡挑
    const opts = shuf([w, ...others]);
    F.q = { w, opts, removed: new Set() };
    F.busy = false; F.t0 = Date.now();
    $('#btQ').innerHTML = `<div class="bt-prompt">「<b>${esc(w.zh)}</b>」是哪一個？</div>
      <div class="bt-opts">${opts.map((o, i) => `<button class="bt-opt" data-i="${i}">${esc(o.w)}</button>`).join('')}</div>`;
    for (const b of document.querySelectorAll('.bt-opt')) b.onclick = () => pick(+b.dataset.i, b);
  }

  function pick(i, btn) {
    if (F.busy || F.over || !F.q) return;
    F.busy = true;
    if (F.ysq > 0) F.ysAns = true;
    const { w, opts } = F.q;
    const ok = opts[i] === w;
    const fast = Date.now() - F.t0 < 3000 * F.sk;   // 御時術：快攻的時間變長
    for (const b of document.querySelectorAll('.bt-opt')) { b.disabled = true; if (opts[+b.dataset.i] === w) b.classList.add('ok'); }
    if (ok) {
      F.streak++; F.best = Math.max(F.best, F.streak);
      try { Speech.stop(); Speech.word(w); } catch (e) { /* */ }
      const mult = (F.streak >= 5 ? 2 : F.streak >= 3 ? 1.5 : 1) * (fast ? 1.2 : 1);
      const d = Math.max(1, Math.round(F.atk * mult - F.mob.def / 2));
      const tag = F.streak >= 5 ? '會心一擊！' : F.streak >= 3 ? '暴擊！' : fast ? '快攻！' : '';
      hit('hero', d, tag);
      setTimeout(() => (F.foeHp <= 0 ? end(true) : combo()), 650);
    } else {
      btn.classList.add('bad');
      F.streak = 0;
      if (F.frz) {   // 御時術第四層：被定住，這一回合不反擊
        F.frz = 0; const fo = $('#btFoe'); fo.classList.remove('bt-frz');
        const s2 = document.createElement('div'); s2.className = 'bt-say small bt-ysay'; s2.textContent = `⏳ ${F.mob.name}被時間定住了，這一回合沒辦法反擊！`; $('#btQ').appendChild(s2);
        setTimeout(() => ask(), 1300); bars(); return;
      }
      setTimeout(() => {
        const d = Math.max(2, Math.round(F.mob.atk - F.def / 2));
        hit('foe', d, '', F.mob.lines[Math.floor(Math.random() * F.mob.lines.length)]);
        setTimeout(() => (F.hp <= 0 ? end(false) : ask()), 1100);
      }, Math.round(700 * F.sk));
    }
    bars();
  }

  // 出招動畫＋扣血；by = 'hero'（你打牠）或 'foe'（牠打你）
  function hit(by, d, tag, line) {
    const a = by === 'hero' ? $('#btHero') : $('#btFoe'), b = by === 'hero' ? $('#btFoe') : $('#btHero');
    a.classList.remove('lunge'); b.classList.remove('hurt'); void a.offsetWidth;
    a.classList.add('lunge');
    setTimeout(() => {
      if (!F) return;
      b.classList.add('hurt');
      if (by === 'hero') F.foeHp -= d; else F.hp -= d;
      bars();
      pop(by === 'hero' ? 'onfoe' : 'onhero', '-' + d, tag);
      sfx('hit');
      if (navigator.vibrate && by === 'foe') try { navigator.vibrate(80); } catch (e) { /* */ }
      if (line) { const q = $('#btQ'); const s = document.createElement('div'); s.className = 'bt-say small'; s.textContent = line + `（-${d}）`; q.appendChild(s); }
    }, 220);
  }
  function pop(cls, txt, tag, x, y) {
    const fx = document.createElement('div');
    fx.className = 'bt-dmg ' + cls + (tag ? ' big' : '');
    fx.innerHTML = (tag ? `<small>${esc(tag)}</small>` : '') + esc(txt);
    if (x != null) { fx.style.left = x + 'px'; fx.style.top = y + 'px'; }
    $('#btFx').appendChild(fx);
    setTimeout(() => fx.remove(), 900);
  }

  // 答對後 2 秒：狂點螢幕，每點一下多打攻擊力 10%（最多 10 下）
  function combo() {
    if (F.over) return;
    F.combo = true; F.taps = 0;
    $('#btCombo').hidden = false; $('#btComboN').textContent = '';
    $('#btQ').innerHTML = '<div class="bt-say">👆 快點上面的畫面連擊！</div>';
    setTimeout(() => {
      if (!F || F.over) return;
      F.combo = false; $('#btCombo').hidden = true;
      if (F.taps) pop('onfoe', `${F.taps} 連擊！`, '');
      F.foeHp <= 0 ? end(true) : ask();
    }, Math.round(COMBO_MS * F.sk));   // 御時術：連擊的時間變長
  }
  /* 御時術：施放／按鈕／結束（沙漏碎掉） */
  function ysBtn() {
    const b = $('#btYs'); if (!b || !F) return;
    const on = F.ysq > 0;
    b.classList.toggle('on', on);
    b.disabled = F.over || on || F.ysLeft <= 0;
    b.innerHTML = on ? `⏳ 御時術・剩 <b>${F.ysq}</b> 題` : `⏳ 御時術 <b>×${F.ysLeft}</b>`;
  }
  function cast() {
    if (!F || F.over || !F.yc || F.ysLeft <= 0 || F.ysq > 0) return;
    const c = F.yc, fr = c.fr && F.ysFirst;
    F.ysLeft--; F.ysFirst = false; F.ysq = c.q; F.ysAns = false; F.slow = c.s; F.sk = 1 / (1 - c.s);
    if (fr) { F.frz = 1; $('#btFoe').classList.add('bt-frz'); }
    $('#btArena').classList.add('bt-slow');
    pop('onfoe', `變慢 ${Math.round(c.s * 100)}%`, '⏳ 御時術！');
    const s2 = document.createElement('div'); s2.className = 'bt-say small bt-ysay';
    s2.textContent = `⏳ ${F.ysName}：${F.mob.name}的動作變慢 ${Math.round(c.s * 100)}%，持續 ${c.q} 題${fr ? '，而且被定住 1 回合！' : ''}`;
    $('#btQ').appendChild(s2);
    sfx('ys'); ysBtn();
  }
  function ysEnd() {
    F.slow = 0; F.sk = 1; F.frz = 0; $('#btFoe').classList.remove('bt-frz');   // 定住只在這段時間內有效
    const a = $('#btArena'); a.classList.remove('bt-slow');
    const g = document.createElement('div'); g.className = 'bt-ysbreak'; g.textContent = '⌛'; a.appendChild(g);
    setTimeout(() => {
      if (!a.isConnected) return;
      for (let k = 0; k < 10; k++) { const sh = document.createElement('i'); sh.className = 'bt-shard'; const ang = k / 10 * Math.PI * 2; sh.style.setProperty('--dx', Math.round(Math.cos(ang) * 90) + 'px'); sh.style.setProperty('--dy', Math.round(Math.sin(ang) * 70) + 'px'); a.appendChild(sh); setTimeout(() => sh.remove(), 900); }
      sfx('ysend');
    }, 320);
    setTimeout(() => g.remove(), 1000);
    pop('onfoe', '時間恢復了', '');
    ysBtn();
  }
  function tap(e) {
    if (!F || !F.combo || F.over || F.taps >= COMBO_MAX) return;
    if (e.target.closest('.bt-item, .bt-flee, .bt-ys')) return;
    F.taps++;
    const d = Math.max(1, Math.round(F.atk * 0.1));
    F.foeHp -= d; bars();
    const box = $('#btArena').getBoundingClientRect();
    pop('tapfx', '-' + d, '', e.clientX - box.left, e.clientY - box.top);
    $('#btComboN').textContent = ` ${F.taps}`;
    const f = $('#btFoe'); f.classList.remove('hurt'); void f.offsetWidth; f.classList.add('hurt');
    sfx('tap');
  }

  function use(id) {
    const it = F.items.find(x => x.id === id);
    if (!it || !it.q || F.over || F.busy && id !== 'heal') return;
    if (id === 'eye') {
      if (!F.q) return;
      const wrong = [...document.querySelectorAll('.bt-opt')].filter(b => F.q.opts[+b.dataset.i] !== F.q.w && !b.disabled);
      if (wrong.length < 2) return;
      shuf(wrong).slice(0, 2).forEach(b => { b.disabled = true; b.classList.add('gone'); });
    } else if (id === 'heal') {
      if (F.hp >= F.maxHp) return;
      const h = Math.round(F.maxHp * 0.4);
      F.hp = Math.min(F.maxHp, F.hp + h);
      pop('onhero heal', '+' + h, '回春丹');
    } else if (id === 'thunder') {
      F.foeHp -= 25;
      const a = $('#btArena'); a.classList.remove('flash'); void a.offsetWidth; a.classList.add('flash');
      pop('onfoe', '-25', '掌心雷！'); sfx('hit');
      if (F.foeHp <= 0) { F.busy = true; setTimeout(() => end(true), 600); }
    }
    it.q--; bars(); items();
  }

  function flee() {
    if (!F || F.over) return close();
    F.over = true; ysBtn(); $('#btArena').classList.remove('bt-slow');
    over('🏃 你逃走了', '這次沒有獎勵，也沒有任何損失。', false);
  }
  function end(win) {
    if (F.over) return;
    F.over = true; F.combo = false; $('#btCombo').hidden = true; ysBtn(); $('#btArena').classList.remove('bt-slow');
    (win ? $('#btFoe') : $('#btHero')).classList.add('down');
    if (win) {
      const pay = coinsOn(); if (pay) Game.addCoins(REWARD); sfx('win');
      over('🏆 勝利！', `你打倒了${F.mob.name}！${pay ? `得到 💰 ${REWARD.toLocaleString()} 金幣。` : ''}最高連對 ${F.best} 題。`, true);
    } else {
      over('💫 被打倒了', `${F.mob.name}：「哼，回去多背幾個字再來！」\n（沒有任何損失，下次可以帶道具、多連對試試）`, false);
    }
  }
  function over(h, msg, win) {
    setTimeout(() => {
      const box = document.createElement('div');
      box.className = 'bt-over ' + (win ? 'win' : '');
      box.innerHTML = `<h2>${h}</h2><p>${esc(msg).replace(/\n/g, '<br>')}</p><button class="btn primary big" id="btOk">好</button>`;
      $('#btWrap').appendChild(box);
      $('#btOk').onclick = close;
    }, 500);
  }
  function close() {
    const w = $('#btWrap'); if (w) w.remove();
    document.body.classList.remove('bt-lock');
    try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) { /* */ }
    F = null;
    const cb = onClose; onClose = null;
    if (cb) try { cb(); } catch (e) { /* */ }
  }

  /* ---------- 音效（簡單的嗶聲，不用音檔） ---------- */
  let ac = null;
  function sfx(k) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const notes = k === 'ys' ? [[1047, 0, .25], [784, .18, .3], [523, .4, .5]] : k === 'ysend' ? [[1400, 0, .05], [1000, .05, .06], [700, .11, .1]] : k === 'win' ? [[523, 0, .15], [659, .15, .15], [784, .3, .15], [1047, .45, .4]] : k === 'tap' ? [[600 + Math.random() * 300, 0, .05]] : [[140, 0, .12], [90, .04, .15]];
      for (const [f, t, d] of notes) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = k === 'hit' ? 'sawtooth' : k === 'ys' ? 'triangle' : 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(.07, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + t + d);
        o.connect(g); g.connect(ac.destination); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + d + .02);
      }
    } catch (e) { /* */ }
  }

  /* ---------- 樣式（放在這個檔案裡，不動原本的 css） ---------- */
  function css() {
    if (document.getElementById('btCss')) return;
    const s = document.createElement('style'); s.id = 'btCss';
    s.textContent = `
body.bt-lock{overflow:hidden}
.bt-encounter{display:flex;align-items:center;gap:10px;margin:10px 0;padding:10px 12px;border:3px solid #1d2433;border-radius:12px;background:linear-gradient(135deg,#2b3350,#1b2238);color:#fff;text-align:left}
.bt-enc-pic{transform:scaleX(-1);flex:none;line-height:0}
.bt-sec{margin-top:12px}.bt-sec-h{margin:0 0 8px;font-size:18px}
.bt-card{display:flex;align-items:center;gap:10px;padding:10px 12px;border:3px solid #1d2433;border-radius:12px;background:linear-gradient(135deg,#2b3350,#1b2238);color:#fff;text-align:left}
.bt-card-txt{flex:1;min-width:0}.bt-card .bt-enc-sub b{color:#ffd43b}
.bt-go:disabled{background:#868e96;opacity:.8}
.bt-encounter>div:nth-child(2){flex:1}
.bt-enc-sub{font-size:13px;opacity:.8;margin-top:2px}
.bt-go{background:#e03131;color:#fff;border:2px solid #1d2433;font-weight:800;font-size:18px;padding:10px 16px;border-radius:10px;flex:none}
#btWrap{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;background:#11162a;color:#fff;user-select:none;-webkit-user-select:none;touch-action:manipulation}
.bt-top{display:flex;align-items:center;gap:8px;padding:8px 10px;padding-top:max(8px,env(safe-area-inset-top))}
.bt-flee{background:#495057;color:#fff;border:2px solid #000;border-radius:8px;font-size:16px;font-weight:700;padding:6px 12px}
.bt-title{flex:1;text-align:center;font-weight:800;font-size:17px;color:#ffd43b}
.bt-streak{min-width:70px;text-align:right;font-weight:800;color:#ff922b}
.bt-arena{position:relative;flex:1;min-height:300px;overflow:hidden;background:linear-gradient(#1b2238 0%,#2b3350 62%,#3d4a2f 62%,#2f3a24 100%)}
.bt-arena.flash{animation:btFlash .4s}
@keyframes btFlash{0%,100%{filter:none}30%{filter:brightness(2.5) saturate(0)}}
.bt-moon{position:absolute;right:8%;top:6%;width:44px;height:44px;border-radius:50%;background:#c9cde0;opacity:.8}
.bt-foebar,.bt-herobar{position:absolute;display:flex;align-items:center;gap:6px;font-weight:700;font-size:14px;background:rgba(0,0,0,.45);padding:4px 8px;border-radius:8px}
.bt-foebar{left:10px;top:10px}.bt-herobar{left:10px;bottom:10px}
.bt-bar{width:120px;height:12px;background:#333;border:2px solid #000;border-radius:6px;overflow:hidden}
.bt-bar i{display:block;height:100%;background:#fa5252;transition:width .3s}.bt-bar.me i{background:#51cf66}
.bt-foebar b,.bt-herobar b{font-size:12px;opacity:.85;min-width:54px}
.bt-foe{position:absolute;right:12%;top:16%;line-height:0}
.bt-flip{transform:scaleX(-1)}
.bt-hero{position:absolute;left:10%;bottom:52px;line-height:0}
.bt-foe svg,.bt-hero svg{filter:drop-shadow(0 6px 0 rgba(0,0,0,.35))}
.bt-hero svg{width:min(100px,24vw);height:auto}.bt-foe svg{width:min(126px,30vw);height:auto}
.bt-hero.lunge{animation:btLungeR .45s}.bt-foe.lunge{animation:btLungeL .45s}
@keyframes btLungeR{50%{transform:translate(40%,-25%)}}@keyframes btLungeL{50%{transform:translate(-40%,25%)}}
.hurt{animation:btHurt .35s}
@keyframes btHurt{0%,100%{filter:none;transform:none}25%{filter:brightness(3);transform:translateX(-6px)}60%{transform:translateX(6px)}}
.down{opacity:.35;transform:rotate(80deg) translateY(20%);transition:all .6s}
.bt-items{position:absolute;right:8px;bottom:10px;display:flex;flex-direction:column;gap:6px;align-items:stretch}
.bt-item{display:flex;align-items:center;gap:4px;background:rgba(255,255,255,.95);color:#1d2433;border:2px solid #000;border-radius:10px;padding:5px 8px;font-size:14px;font-weight:700}
.bt-item:disabled{opacity:.35}.bt-ic{font-size:20px}.bt-iq{margin-left:auto;padding-left:6px;color:#e8590c}
.bt-trial{font-size:11px;text-align:center;opacity:.7}
.bt-combo{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);font-size:34px;font-weight:900;color:#ffd43b;text-shadow:0 3px 0 #000;animation:btPulse .5s infinite alternate;pointer-events:none}
@keyframes btPulse{to{transform:translate(-50%,-50%) scale(1.15)}}
#btFx{position:absolute;inset:0;pointer-events:none}
.bt-dmg{position:absolute;font-weight:900;font-size:28px;color:#fff;text-shadow:0 2px 0 #000,0 0 6px #000;animation:btUp .9s forwards;text-align:center}
.bt-dmg small{display:block;font-size:16px;color:#ffd43b}
.bt-dmg.big{font-size:38px;color:#ffe066}
.bt-dmg.onfoe{right:18%;top:14%}.bt-dmg.onhero{left:14%;bottom:42%;color:#ff8787}.bt-dmg.heal{color:#8ce99a}
.bt-dmg.tapfx{font-size:20px;color:#ffd43b;transform:translate(-50%,-50%)}
@keyframes btUp{to{opacity:0;margin-top:-50px}}
.bt-q{background:#f8f9fa;color:#1d2433;padding:12px;padding-bottom:max(12px,env(safe-area-inset-bottom));min-height:170px;border-top:4px solid #000}
.bt-prompt{font-size:20px;text-align:center;margin-bottom:10px}.bt-prompt b{font-size:24px}
.bt-opts{display:grid;grid-template-columns:1fr 1fr;gap:8px;max-width:560px;margin:0 auto}
.bt-opt{font-size:22px;font-weight:700;padding:14px 6px;border:3px solid #1d2433;border-radius:12px;background:#fff;color:#1d2433}
.bt-opt.ok{background:#b2f2bb;border-color:#2b8a3e}.bt-opt.bad{background:#ffc9c9;border-color:#c92a2a}.bt-opt.gone{visibility:hidden}
.bt-say{text-align:center;font-size:18px;padding:16px 0 4px;font-weight:700}.bt-say.small{font-size:15px;color:#c92a2a;padding:6px 0 0}
.bt-over{position:absolute;left:6%;right:6%;top:22%;background:#fff;color:#1d2433;border:4px solid #1d2433;border-radius:14px;padding:18px;text-align:center;z-index:5;box-shadow:0 8px 0 rgba(0,0,0,.3)}
.bt-over.win{background:#fff9e6;border-color:#c98a00}.bt-over h2{margin:0 0 8px}
.bt-ys{position:absolute;left:10px;top:48px;z-index:3;background:linear-gradient(#fff3bf,#f5b700);color:#3b2a00;border:2px solid #000;border-radius:10px;padding:6px 10px;font-size:15px;font-weight:800;box-shadow:0 3px 0 rgba(0,0,0,.4)}
.bt-ys b{color:#c92a2a}.bt-ys:disabled{opacity:.45}.bt-ys.on{opacity:1;animation:btYsGlow .9s infinite alternate}
@keyframes btYsGlow{to{box-shadow:0 0 16px 5px #ffd43b}}
.bt-arena.bt-slow::before{content:'';position:absolute;inset:-20%;pointer-events:none;z-index:1;background:repeating-radial-gradient(circle at 62% 38%,rgba(255,212,59,0) 0 34px,rgba(255,212,59,.30) 36px 40px,rgba(255,212,59,0) 42px 70px);animation:btRip 2.2s linear infinite}
.bt-arena.bt-slow::after{content:'';position:absolute;inset:0;pointer-events:none;z-index:1;box-shadow:inset 0 0 40px 8px rgba(255,200,40,.45)}
@keyframes btRip{from{transform:scale(.85);opacity:.9}to{transform:scale(1.25);opacity:.35}}
.bt-arena.bt-slow .bt-foe{filter:sepia(.55) saturate(1.5)}.bt-foe.bt-frz{filter:grayscale(.4) hue-rotate(170deg) brightness(1.15)!important}
.bt-say.bt-ysay{color:#b07d00}
.bt-ysbreak{position:absolute;left:50%;top:40%;font-size:60px;z-index:4;pointer-events:none;animation:btBreak 1s forwards}
@keyframes btBreak{0%{transform:translate(-50%,-50%) scale(.5);opacity:0}30%{transform:translate(-50%,-50%) scale(1.2);opacity:1}50%{transform:translate(-50%,-50%) rotate(-14deg) scale(1.1)}100%{transform:translate(-50%,-50%) rotate(24deg) scale(1.6);opacity:0;filter:blur(4px)}}
.bt-shard{position:absolute;left:50%;top:40%;width:9px;height:9px;background:#ffd43b;border:1px solid #8a6d00;z-index:4;pointer-events:none;animation:btShard .85s ease-out forwards}
@keyframes btShard{to{transform:translate(var(--dx),var(--dy)) rotate(220deg);opacity:0}}
@media (min-width:900px){.bt-hero svg{width:130px}.bt-foe svg{width:160px}.bt-bar{width:200px}}`;
    document.head.appendChild(s);
  }

  return { btnHtml, bind, start, offer, cardHtml, bindCard, recentWords, on: () => ON };
})();
window.Battle = Battle;   // const 不會自己掛到 window；各版本用 window.Battle 判斷有沒有裝打小怪
