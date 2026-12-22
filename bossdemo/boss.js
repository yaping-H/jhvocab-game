// 互動魔王戰・試玩版（2026-12-21）：不出英文題，靠閃躲、蓄力、看破綻、自己按道具贏。不讀寫任何存檔。
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const SPR = {
    boss: '0,10,5,3,fff3bf;1,13,5,4,9775fa;2,17,4,4,5f3dc4;0,13,1,6,5f3dc4;15,10,5,3,fff3bf;14,13,5,4,9775fa;14,17,4,4,5f3dc4;19,13,1,6,5f3dc4;6,10,8,17,5f3dc4;5,26,10,1,5f3dc4;6,2,8,8,e0ac69;6,2,8,2,1f1f1f;6,4,1,2,1f1f1f;13,4,1,2,1f1f1f;8,6,1,1,1d2433;11,6,1,1,1d2433;9,8,2,1,9b5b4b;5,1,10,3,9775fa;5,4,1,4,9775fa;14,4,1,4,9775fa;6,1,8,1,fff3bf;5,3,10,1,5f3dc4;6,10,8,8,7b6cf6;4,10,2,7,7b6cf6;14,10,2,7,7b6cf6;4,17,2,2,e0ac69;14,17,2,2,e0ac69;6,10,8,8,9775fa;4,10,2,4,9775fa;14,10,2,4,9775fa;7,11,6,1,fff3bf;6,17,8,1,5f3dc4;9,12,2,4,5f3dc4;6,18,4,8,3b4a8a;10,18,4,8,33407a;6,18,8,2,5f3dc4;6,20,3,5,9775fa;11,20,3,5,9775fa;9,20,2,5,5f3dc4;6,26,4,2,9775fa;10,26,4,2,9775fa;6,27,4,1,5f3dc4;10,27,4,1,5f3dc4;12,2,10,7,ffd43b,0.45;16,7,2,13,6e4a27;13,3,8,5,9775fa;13,3,8,1,fff3bf;13,7,8,1,5f3dc4',
    me: '0,10,5,3,e2ccff;1,13,5,4,a56bff;2,17,4,4,6a35d1;0,13,1,6,6a35d1;15,10,5,3,e2ccff;14,13,5,4,a56bff;14,17,4,4,6a35d1;19,13,1,6,6a35d1;6,10,8,17,24609e;5,26,10,1,24609e;6,2,8,8,f1c27d;6,2,8,2,3b2a1a;6,4,1,2,3b2a1a;13,4,1,2,3b2a1a;8,6,1,1,1d2433;11,6,1,1,1d2433;9,8,2,1,9b5b4b;5,1,10,3,4fe3dc;5,4,1,4,4fe3dc;14,4,1,4,4fe3dc;6,1,8,1,b8fffb;5,3,10,1,1fa9a3;6,10,8,8,3fa7d6;4,10,2,7,3fa7d6;14,10,2,7,3fa7d6;4,17,2,2,f1c27d;14,17,2,2,f1c27d;6,10,8,8,4fe3dc;4,10,2,4,4fe3dc;14,10,2,4,4fe3dc;7,11,6,1,b8fffb;6,17,8,1,1fa9a3;9,12,2,4,1fa9a3;6,18,4,8,3b4a8a;10,18,4,8,33407a;6,18,8,2,1fa9a3;6,20,3,5,4fe3dc;11,20,3,5,4fe3dc;9,20,2,5,1fa9a3;6,26,4,2,4fe3dc;10,26,4,2,4fe3dc;6,27,4,1,1fa9a3;10,27,4,1,1fa9a3;1,12,5,8,1fa9a3;2,13,3,6,4fe3dc;3,14,1,4,b8fffb;16,7,2,13,6e4a27;13,3,8,5,4fe3dc;13,3,8,1,b8fffb;13,7,8,1,1fa9a3'
  };
  const svg = d => `<svg viewBox="0 0 22 30" shape-rendering="crispEdges">${d.split(';').map(r => { const [x, y, w, h, c, o] = r.split(','); return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#${c}"${o ? ` opacity="${o}"` : ''}/>`; }).join('')}</svg>`;

  // 示範數值（之後要接正式存檔，改成從裝備、境界算）
  const ME = { hp: 100, atk: 20 }, BOSS = { hp: 260, hit: 18, slam: 24 };
  const ITEMS = [
    { k: 'rb', ic: '🔴', n: '紅豆丹', q: 1, d: '回 10 血' },
    { k: 'tl', ic: '⚡', n: '掌心雷', q: 2, d: '直接打 15' },
    { k: 'fire', ic: '🔥', n: '火種', q: 1, d: '接下來 3 擊 ×1.3' },
    { k: 'cloak', ic: '🌫️', n: '霧隱衣', q: 1, d: '自動閃過下一擊' },
    { k: 'ys', ic: '⏳', n: '御時術', q: 2, d: '第四層：變慢 35%' }
  ];
  const CELLS = { u: [1, 0], l: [0, 1], c: [1, 1], r: [2, 1], d: [1, 2] };
  const AT = (x, y) => Object.keys(CELLS).find(k => CELLS[k][0] === x && CELLS[k][1] === y);
  // 魔王的招式：d＝會被打到的格子（u＝靠近魔王那一格）
  const PATS = [
    { n: '星錘正面重擊！', d: ['c', 'u'] },
    { n: '星錘往左橫掃！', d: ['c', 'l'] },
    { n: '星錘往右橫掃！', d: ['c', 'r'] },
    { n: '跳到你背後砸下！', d: ['c', 'd'] },
    { n: '直劈！', d: ['u', 'c', 'd'] },
    { n: '橫劈！', d: ['l', 'c', 'r'] },
    { n: '星錘震地！', slam: 1 }   // 整片，只留一格
  ];
  const YS = { s: 0.35, q: 4, fr: 1 }, PERFECT = 300;
  // 從遊戲入場（?run=）：用玩家自己的數值和背包裡的戰鬥道具（遊戲那邊唯讀交過來的 bd:me，這頁不寫存檔，用了不扣）
  const RUN0 = (() => { try { const r = new URLSearchParams(location.search).get('run') || ''; return /^[a-z0-9]{4,32}$/.test(r) ? r : ''; } catch (e) { return ''; } })();
  const MY = (() => { try { const m = JSON.parse(sessionStorage.getItem('bd:me') || 'null'); return m && RUN0 && m.run === RUN0 ? m : null; } catch (e) { return null; } })();
  const X = { red: 0, zj: 0, crit: 0 };
  if (MY) {
    ME.hp = +MY.hp || 100; ME.atk = +MY.atk || 20; X.red = Math.min(0.6, +MY.red || 0); X.zj = +MY.zj || 0; X.crit = +MY.crit || 0;
    ITEMS.length = 0; (MY.items || []).forEach(x => ITEMS.push({ k: x.k, ic: x.ic, n: x.n, q: +x.q || 1, d: x.d, v: +x.v || 0 }));
    if (MY.ys) { YS.s = +MY.ys.s || 0.2; YS.q = +MY.ys.q || 3; YS.fr = MY.ys.fr ? 1 : 0; }
  }
  // 2026-12-22 使用者「贏了可以說 你要挑戰真實魔王嗎 會真的扣」「試玩魔王不是他 真實魔王才是他的玩偶」：
  // MODE＝phantom（試玩：魔王的幻影、白天練功場）／real（真實魔王：暗紅、登場動畫、用掉的背包道具回遊戲那邊才扣）；沒開預覽＝''（照舊）
  const MODE = MY && (MY.mode === 'real' || MY.mode === 'phantom') ? MY.mode : '';
  // 第二層（2026-12-22 使用者「互動魔王推出第二層 讓他難度要變難 太容易過關」）：一樣不考英文，只靠機制變難
  //   血 ×2.3、出招 ×1.3、紅色預警變短、新招（三格範圍、假動作、連環掃）、每 3 回合大招「天崩星錘」、30% 血以下暴走、破綻和反擊的時間變短
  //   從遊戲進來：bd:me 的 layer＝2；直接開試玩頁：?layer=2
  const L2 = MY ? +MY.layer === 2 : (() => { try { return new URLSearchParams(location.search).get('layer') === '2'; } catch (e) { return false; } })();
  const LV = L2 ? { hp: 2.3, hit: 1.3, tel: 0.7, weakT: 650, weakP: 0.3, ctrT: 850, enr: 0.3, bigN: 3, bigX: 1.7 } : { tel: 1, weakT: 1000, weakP: 0.4, ctrT: 1200, enr: 0 };
  if (L2) { BOSS.hp = Math.round(BOSS.hp * LV.hp); BOSS.hit = Math.round(BOSS.hit * LV.hit); BOSS.slam = Math.round(BOSS.slam * LV.hit); }
  const PATS2 = [
    { n: '星錘迴旋！', d: ['u', 'l', 'r'] },          // 只剩中間和後面
    { n: '雙錘齊落！', d: ['l', 'r', 'd'] },
    { n: '假動作！', fake: 1 },                          // 先亮一邊，一半的時間突然換邊
    { n: '星錘連環掃！', sweep: 1 }                      // 左→右連掃兩下
  ];
  const REALK = { rb: 1, tea: 1, fire: 1, dyheal: 1, dyatk: 1, dydef: 1, dyspd: 1, dyarm: 1 };   // 真實魔王會扣的消耗品（每場送的掌心雷、回春丹不扣；霧隱衣是衣服、御時術是功法，都不扣）
  const HEALS = { rb: '🔴 紅豆丹', heal: '🌿 回春丹', tea: '🍃 葉療茶', dyheal: '💊 補血丹' };
  const HEALK = { rb: 1, tea: 1, dyheal: 1 };   // 傷藥（打贏要不要還，看 MY.refund：none 都不還／heal 只還傷藥／all 全部還）
  const REFUND = MY && (MY.refund === 'heal' || MY.refund === 'all') ? MY.refund : 'none';
  const refunds = k => REFUND === 'all' || (REFUND === 'heal' && HEALK[k]);
  const refundTxt = () => REFUND === 'all' ? '打贏的話，用掉的道具全部還給你' : REFUND === 'heal' ? '打贏的話，用掉的傷藥（紅豆丹、葉療茶、補血丹）會還給你' : '';

  let S, TOK = 0, raf = 0;
  const timers = new Set();
  const wait = ms => new Promise((res, rej) => { const t = TOK; const id = setTimeout(() => { timers.delete(id); t === TOK ? res() : rej('stop'); }, ms); timers.add(id); });
  const K = () => (S.ysOn > 0 ? 1 / (1 - YS.s) : 1);

  function init() {
    TOK++; timers.forEach(clearTimeout); timers.clear(); cancelAnimationFrame(raf);
    S = { hp: ME.hp, bhp: BOSS.hp, pos: 'c', phase: 'idle', it: Object.fromEntries(ITEMS.map(x => [x.k, x.q])), fireN: 0, atkX: 1, defN: 0, armX: 1, cloak: false, ysOn: 0, ysFirst: true, frz: false, over: false, ready: false,
      used: {}, enr: false, danger: null, strikeAt: 0, lastMove: 0, onHold: null, onRelease: null, onTap: null, round: 0, st: { perfect: 0, heavy: 0, crit: 0, counter: 0, hits: 0 } };
    $('#over').hidden = true; $('#boss').className = 'boss'; $('#arena').className = 'arena'; $('#arena').style.setProperty('--k', 1);
    $('#bossIn').innerHTML = svg(SPR.boss); $('#me').innerHTML = MY && /^\s*<svg[\s>]/.test(MY.pic || '') ? MY.pic : svg(SPR.me); $('#me').className = MY && MY.pic ? 'me mine' : 'me';
    $('#fx').innerHTML = ''; $('#pill').hidden = true; $('#big').hidden = true;
    document.querySelectorAll('.cell').forEach(c => (c.className = 'cell'));
    place(); bars(); items();
    log(MODE === 'phantom' ? '練功場上出現了星錘霸主的幻影。先跟幻影練練手！' : MODE === 'real' ? '真正的星錘霸主降臨了！' + (REFUND === 'all' ? '打贏的話用掉的道具全部還你，輸了或逃跑才會扣。' : '這一場用掉的道具會扣。') : '星錘霸主擋在山頂。這一場不考英文，靠技巧和道具！');
    if (MODE) { document.body.classList.add(MODE); $('#foeName').textContent = MODE === 'phantom' ? '星錘霸主・幻影（試玩）' : '星錘霸主'; }
    if (L2) { document.body.classList.add('l2'); $('#foeName').textContent = '星錘霸主・第二層' + (MODE === 'phantom' ? '（幻影）' : ''); log('第二層：覺醒的星錘霸主！出招更快、招式更多，血少的時候會暴走。'); }
    if (MODE === 'phantom' && !$('#dojo')) $('#arena').insertAdjacentHTML('afterbegin', '<div class="dojo" id="dojo"><i class="post p1"></i><i class="post p2"></i><i class="post p3"></i><span class="flag f1">🚩</span><span class="flag f2">🚩</span></div>');
    if (MODE === 'real') { const b = $('#boss'); b.classList.add('enter'); setTimeout(() => { b.classList.remove('enter'); shake(); }, 1100); const bg = $('#big'); bg.classList.add('rw'); big('真實挑戰・道具會消耗'); setTimeout(() => { if (bg.textContent === '真實挑戰・道具會消耗') { big(''); bg.classList.remove('rw'); } }, 2200); }
    // 2026-12-21 使用者「還沒開始的時候為什麼有一排道具已經可以用了?」：開戰前道具變灰不能按，先看玩法
    $('#act').innerHTML = `<div class="hint how">${MODE === 'real' ? '<div style="color:#c92a2a">⚠️ <b style="color:#c92a2a">真實挑戰</b>：戰鬥中用掉的丹藥、道具會真的從背包扣（每場送的掌心雷、回春丹不扣）' + (refundTxt() ? '；' + refundTxt() : '') + '</div>' : MODE === 'phantom' ? '<div>🧪 <b>試玩</b>：跟魔王的幻影打，打贏 💰 3,500，用的丹藥、道具都不會少</div>' : '<div>🧪 <b>試玩期</b>：用活動券入場，打贏 💰 3,500，用的丹藥、道具都不會少</div>'}<div>🔁 <b>輪流打</b>：魔王先出招 → 你閃躲 → 輪到你攻擊一次 → 再換魔王</div>
      <div>🏃 <b>閃躲</b>：地上亮紅色＝要被打到，按右下角 <b>✚ 方向鍵</b>（或在畫面上滑動；電腦用方向鍵／WASD）閃到安全的格子</div>
      <div>⚔ <b>蓄力</b>：輪到你時按住 ⚔，指針到<b style="color:#e8590c">金色</b>放開＝重擊</div>
      <div>🎯 <b>破綻</b>：魔王出完招後有時會閃光，1 秒內點金色的 ✦＝暴擊</div>
      <div>🎒 <b>道具</b>：開戰後隨時都能按（掌心雷＝馬上打魔王 15 點）</div>${L2 ? '<div style="color:#e8590c">🔥 <b style="color:#e8590c">第二層</b>：紅色預警更短；小心<b>假動作</b>（紅色會突然換邊）和<b>連環掃</b>；每 3 回合一次<b>天崩星錘</b>（只有一格安全、打很痛）；魔王剩 30% 血會<b>暴走</b></div>' : ''}</div><button class="start" id="go">開始</button>`;
    $('#go').onclick = () => { if (RUN) stMark(); loop(); };   // 2026-12-22 實測「跳不出來」：每一場（試玩也一樣）開打就記下來，重新整理／上一頁不能免費重打
  }

  /* ---------- 畫面 ---------- */
  function bars() {
    $('#hpMe').style.width = Math.max(0, S.hp / ME.hp * 100) + '%'; $('#hpMeN').textContent = Math.max(0, S.hp) + ' / ' + ME.hp;
    $('#hpFoe').style.width = Math.max(0, S.bhp / BOSS.hp * 100) + '%'; $('#hpFoeN').textContent = Math.max(0, S.bhp) + ' / ' + BOSS.hp;
  }
  function log(t) { $('#log').textContent = t; }
  function place() { const [x, y] = CELLS[S.pos]; const m = $('#me'); m.style.left = x * 74 + 'px'; m.style.top = y * 74 + 'px'; }
  function pop(cls, txt, tag) { const d = document.createElement('div'); d.className = 'dmg ' + cls; d.innerHTML = (tag ? `<small>${tag}</small>` : '') + txt; $('#fx').appendChild(d); setTimeout(() => d.remove(), 900); }
  function items() {
    $('#demonote').textContent = MODE === 'real' ? (S.ready ? '🎒 你的戰鬥道具（⚠️ 用了會從背包扣）' : '🎒 你的戰鬥道具・開戰後才能用（用了會扣）') : MY ? (S.ready ? '🎒 你的戰鬥道具（用了不會少）' : '🎒 你的戰鬥道具・開戰後才能用') : S.ready ? '🎒 示範道具（不是你的背包，用了不會少你的東西）' : '🎒 示範道具・開戰後才能用（不是你的背包）';
    $('#items').classList.toggle('pre', !S.ready);
    $('#items').innerHTML = ITEMS.map(x => { const on = x.k === 'ys' && S.ysOn > 0; return `<button class="it ${x.k === 'ys' ? 'ys' : ''} ${on ? 'on' : ''}" data-k="${x.k}" ${!S.ready || S.over || !S.it[x.k] || on || ((x.k === 'cloak' || x.k === 'dyspd') && S.cloak) || (x.k === 'dyatk' && S.atkX > 1) || (x.k === 'dydef' && S.defN > 0) || (x.k === 'dyarm' && S.armX < 1) || (HEALS[x.k] && S.hp >= ME.hp) ? 'disabled' : ''} title="${x.d}"><span class="ic">${x.ic}</span>${x.n}<span class="q">${on ? `剩 ${S.ysOn} 回合` : '×' + S.it[x.k]}</span></button>`; }).join('');
    document.querySelectorAll('.it').forEach(b => (b.onclick = e => { e.stopPropagation(); use(b.dataset.k); }));
  }
  function shake() { const a = $('#arena'); a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake'); }
  function bossAnim(c) { const b = $('#boss'); b.classList.remove('slam', 'hurt', 'wind'); void b.offsetWidth; if (c) b.classList.add(c); }

  /* ---------- 傷害 ---------- */
  function hitBoss(n, tag, plain) {
    if (S.fireN > 0) { n = Math.round(n * 1.3); S.fireN--; tag = (tag ? tag + '・' : '') + '🔥火種'; }
    if (!plain && S.atkX > 1) n = Math.round(n * S.atkX);
    if (!plain && X.crit && Math.random() < X.crit) { n = Math.round(n * 1.5); tag = (tag ? tag + '・' : '') + '👂神識暴擊'; }
    if (!plain && X.zj && Math.random() < X.zj) { const e = Math.max(1, Math.round(n * 0.5)); n += e; tag = (tag ? tag + '・' : '') + '📜字訣多一擊'; }
    S.bhp -= n; bars(); bossAnim('hurt'); pop('foe', '-' + n, tag || '');
    const m = $('#me'); m.classList.remove('atk'); void m.offsetWidth; m.classList.add('atk');
    if (S.bhp <= 0) end(true);
  }
  function hitMe(n, why) {
    if (X.red) n = Math.max(1, Math.round(n * (1 - X.red)));
    if (S.armX < 1) n = Math.max(1, Math.round(n * S.armX));
    if (S.defN > 0) { n = Math.max(1, Math.round(n * 0.5)); S.defN--; why = (why ? why + '・' : '') + '🛡️金剛丹'; }
    S.hp -= n; S.st.hits++; bars(); shake(); pop('me', '-' + n, why || '');
    const m = $('#me'); m.classList.remove('hit'); void m.offsetWidth; m.classList.add('hit');
    if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) { /* */ }
    items();
    if (S.hp <= 0) end(false);
  }

  /* ---------- 主流程 ---------- */
  async function loop() {
    if (S.phase !== 'idle') return;   // 開始只能按一次
    const tok = TOK;
    try {
      $('#act').innerHTML = ''; S.phase = 'wait';
      for (const n of ['3', '2', '1']) { big(n); await wait(550); }
      big(''); S.ready = true; items();
      while (!S.over && tok === TOK) {
        await bossTurn();
        if (S.over) break;
        await playerTurn();
      }
    } catch (e) { /* 重新開始或結束：舊的流程停在這裡 */ }
  }
  function big(t) { const b = $('#big'); b.hidden = !t; b.textContent = t; }

  async function bossTurn() {
    S.round++;
    if (S.frz) {   // 御時術第四層：定住 1 回合
      S.frz = false; const b = $('#boss'); b.classList.add('frz');
      const ck = document.createElement('div'); ck.className = 'clock'; ck.innerHTML = '<svg viewBox="0 0 44 44" width="44" height="44"><circle cx="22" cy="22" r="19" fill="#f1f3f5" stroke="#495057" stroke-width="4"/><line x1="22" y1="22" x2="22" y2="9" stroke="#212529" stroke-width="3" stroke-linecap="round"/><line x1="22" y1="22" x2="31" y2="26" stroke="#212529" stroke-width="3" stroke-linecap="round"/><circle cx="22" cy="22" r="2.5" fill="#c92a2a"/></svg>'; $('#arena').appendChild(ck);
      log('⏳ 星錘霸主被時間定住了，這一回合不能動！');
      await wait(1700);
      ck.remove(); b.classList.remove('frz'); shards(50, 28, '#d0ebff', 12);
      tickYs(); return;
    }
    const rage = S.bhp < BOSS.hp * 0.5, enr = L2 && S.bhp < BOSS.hp * LV.enr;
    if (enr && !S.enr) { S.enr = true; $('#boss').classList.add('enr'); big('🔥 暴走！'); shake(); await wait(900); big(''); }
    const bigT = L2 && S.round % LV.bigN === 0;   // 第二層：每 3 回合一次大招
    const n = bigT ? 1 : enr ? (Math.random() < 0.5 ? 3 : 2) : Math.random() < (rage ? 0.6 : 0.3) ? 2 : 1;
    log(bigT ? '⚠️ 星錘霸主把星錘高高舉起，集氣中……' : enr ? '星錘霸主暴走了！' : rage ? '星錘霸主發怒了，舉起星錘……' : '星錘霸主舉起了星錘……');
    $('#act').innerHTML = '<div class="hint">👆 看紅色的地方，按 <b>✚ 方向鍵</b>或<b>滑動</b>閃開！（電腦：方向鍵／WASD）</div>';
    bossAnim('wind');
    await wait(450 * K());
    let perfect = false;
    const pool = L2 ? PATS.concat(PATS2) : PATS;
    for (let i = 0; i < n; i++) {
      const p = bigT ? { n: '⚠️ 天崩星錘！', slam: 1, bigHit: 1 } : pool[Math.floor(Math.random() * pool.length)];
      const T = (bigT ? 1100 : (i ? 900 : 1150) * LV.tel * (rage ? 0.85 : 1) * (enr ? 0.85 : 1)) * K();
      if (p.sweep) {   // 連環掃：左兩格 → 右兩格，第二下很快
        if (await strike({ n: p.n }, ['l', 'c'], T, true)) perfect = true;
        if (S.over) return;
        if (await strike({ n: '再掃回來！' }, ['c', 'r'], Math.max(520, T * 0.75))) perfect = true;
      } else {
        let d = p.d;
        if (p.slam) { const safe = ['u', 'l', 'r', 'd'][Math.floor(Math.random() * 4)]; d = Object.keys(CELLS).filter(k => k !== safe); }
        if (p.fake) d = Math.random() < 0.5 ? ['c', 'l', 'u'] : ['c', 'r', 'u'];
        if (await strike(p, d, T)) perfect = true;
      }
      if (S.over) return;
    }
    bossAnim('');
    tickYs();
    if (perfect) await counter();
    if (!S.over && Math.random() < LV.weakP) await weakness();
  }
  // 一招：亮紅色 T 毫秒，時間到還站在紅色格子就被打到
  async function strike(p, d, T, keepPos) {
    if (p.fake) T = Math.max(T, 760 * K());   // 假動作：總時間至少 0.76 秒，換邊之後還有一半
    S.danger = new Set(d); S.lastMove = 0; S.strikeAt = performance.now() + T; S.phase = 'dodge';
    const paint = () => document.querySelectorAll('.cell').forEach(c => c.classList.toggle('warn', S.danger.has(c.dataset.k)));
    paint();
    log(p.n + (p.slam ? '（只有一格安全）' : ''));
    bossAnim('wind');
    if (p.bigHit) $('#arena').classList.add('bigT');
    if (p.fake) {   // 一半的時間突然換到另一邊（左右對調）
      await wait(T * 0.45);
      const sw = { l: 'r', r: 'l' };
      S.danger = new Set([...S.danger].map(k => sw[k] || k)); paint(); log('是假動作！紅色換邊了！'); bossAnim('wind');
      await wait(T * 0.55);
    } else await wait(T);
    $('#arena').classList.remove('bigT');
    S.phase = 'strike';
    bossAnim('slam');
    document.querySelectorAll('.cell').forEach(c => { c.classList.remove('warn'); if (S.danger.has(c.dataset.k)) c.classList.add('boom'); });
    shake();
    let perfect = false;
    if (S.danger.has(S.pos)) {
      if (S.cloak) { S.cloak = false; $('#me').classList.remove('mist'); pop('me good', '閃過', S.cloakBy || '🌫️ 霧隱衣'); S.cloakBy = ''; items(); }
      else hitMe(Math.round((p.slam ? BOSS.slam : BOSS.hit) * (p.bigHit ? LV.bigX : 1)), p.bigHit ? '天崩星錘' : '');
    } else if (S.lastMove && S.strikeAt - S.lastMove <= PERFECT * K()) { perfect = true; S.st.perfect++; pop('me good', '完美閃躲！', ''); slowmo(); }
    else pop('me good', '閃開了', '');
    S.danger = null;
    await wait(320 * K());
    document.querySelectorAll('.cell').forEach(c => c.classList.remove('boom'));
    if (!keepPos) { S.pos = 'c'; place(); }
    await wait(perfect ? 450 : L2 ? 120 : 200);
    return perfect;
  }
  function slowmo() { const a = $('#arena'); a.classList.remove('slowmo'); void a.offsetWidth; a.classList.add('slowmo'); setTimeout(() => a.classList.remove('slowmo'), 650); }

  // 完美閃躲 → 1.2 秒內點一下畫面（或空白鍵）反擊
  async function counter() {
    S.phase = 'counter'; big('⚔ 反擊！點畫面'); log('完美閃躲！快點畫面反擊！');
    const ok = await new Promise(res => { S.onTap = () => res(true); const t = TOK; const id = setTimeout(() => { timers.delete(id); res(false); }, LV.ctrT * K()); timers.add(id); if (t !== TOK) res(false); });
    S.onTap = null; big('');
    if (ok) { S.st.counter++; hitBoss(Math.round(ME.atk * 0.9), '反擊'); await wait(500); }
  }
  // 破綻：魔王閃光，1 秒內點到金色的點＝暴擊
  async function weakness() {
    S.phase = 'weak'; $('#boss').classList.add('weak'); log('星錘霸主露出破綻！快點金色的點！');
    const t = document.createElement('div'); t.className = 'target'; t.textContent = '✦';
    t.style.left = (40 + Math.random() * 20) + '%'; t.style.top = (40 + Math.random() * 90) + 'px'; $('#arena').appendChild(t);
    const ok = await new Promise(res => { t.onpointerdown = e => { e.stopPropagation(); res(true); }; const id = setTimeout(() => { timers.delete(id); res(false); }, LV.weakT * K()); timers.add(id); });
    t.remove(); $('#boss').classList.remove('weak');
    if (ok) { S.st.crit++; hitBoss(Math.round(ME.atk * 1.8), '💥 暴擊'); await wait(600); } else log('破綻消失了……');
  }

  // 輪到你：按住蓄力，指針在金色區放開＝重擊
  function playerTurn() {
    return new Promise((res, rej) => {
      const tok = TOK; S.phase = 'charge';
      const z = 0.55 + Math.random() * 0.25, zw = 0.13;
      log('輪到你攻擊！按住 ⚔ 蓄力，指針到金色放開');
      $('#act').innerHTML = `<div class="meter"><div class="ok" style="left:${(z - 0.12) * 100}%;width:${(zw + 0.24) * 100}%"></div><div class="gold" style="left:${z * 100}%;width:${zw * 100}%"></div><div class="needle" id="needle"></div></div><button class="hold" id="hold">⚔ 按住蓄力</button>`;
      const hb = $('#hold'), nd = $('#needle'), t0 = performance.now();
      let hs = 0, x = 0, done = false;
      const fin = v => {
        if (done) return; done = true; cancelAnimationFrame(raf); S.onHold = S.onRelease = null; hb.classList.remove('on');
        let dmg, tag;
        if (v >= z && v <= z + zw) { dmg = Math.round(ME.atk * 1.6); tag = '重擊！'; S.st.heavy++; }
        else if (v >= z - 0.12 && v <= z + zw + 0.12) { dmg = ME.atk; tag = ''; }
        else { dmg = Math.round(ME.atk * 0.6); tag = v < 0.05 ? '猶豫了' : '偏了'; }
        hitBoss(dmg, tag);
        const id = setTimeout(() => { timers.delete(id); tok === TOK ? res() : rej('stop'); }, 750); timers.add(id);
      };
      const tick = now => {
        if (tok !== TOK || done) return;
        if (hs) { const ph = ((now - hs) / 650) % 2; x = ph < 1 ? ph : 2 - ph; nd.style.left = x * 100 + '%'; }
        else if (now - t0 > 6000) return fin(0);   // 一直不按：猶豫，打得很輕
        raf = requestAnimationFrame(tick);
      };
      S.onHold = () => { if (!hs && !done) { hs = performance.now(); hb.classList.add('on'); hb.textContent = '放開！'; } };
      S.onRelease = () => { if (hs && !done) fin(x); };
      hb.addEventListener('pointerdown', e => { e.preventDefault(); try { hb.setPointerCapture(e.pointerId); } catch (er) { /* */ } S.onHold && S.onHold(); });
      hb.addEventListener('pointerup', () => S.onRelease && S.onRelease());
      hb.addEventListener('pointercancel', () => S.onRelease && S.onRelease());
      hb.addEventListener('contextmenu', e => e.preventDefault());
      raf = requestAnimationFrame(tick);
    }).finally(() => { $('#act').innerHTML = ''; });
  }

  /* ---------- 道具 ---------- */
  function use(k) {
    if (!S.ready || S.over || !S.it[k]) return;
    if (HEALS[k]) { if (S.hp >= ME.hp) return; const it = ITEMS.find(x => x.k === k), v = (it && it.v) || 10; S.hp = Math.min(ME.hp, S.hp + v); bars(); pop('me good', '+' + v, HEALS[k]); }
    else if (k === 'tl') { hitBoss(15, '⚡ 掌心雷', true); }
    else if (k === 'fire') { S.fireN = 3; log('🔥 吃下火種，接下來 3 擊 ×1.3！'); }
    else if (k === 'dyatk') { if (S.atkX > 1) return; S.atkX = 1.2; log('💪 吞下狂力丹，這一場攻擊 ×1.2！'); }
    else if (k === 'dydef') { if (S.defN > 0) return; S.defN = 3; log('🛡️ 吞下金剛丹，接下來 3 次受傷減半'); }
    else if (k === 'dyarm') { if (S.armX < 1) return; S.armX = 0.8; log('📿 貼上護體符，這一場受傷 −20%'); }
    else if (k === 'dyspd') { if (S.cloak) return; S.cloak = true; S.cloakBy = '💨 疾風丹'; $('#me').classList.add('mist'); log('💨 吞下疾風丹，下一擊會自動閃過'); }
    else if (k === 'cloak') { if (S.cloak) return; S.cloak = true; S.cloakBy = '🌫️ 霧隱衣'; $('#me').classList.add('mist'); log('🌫️ 披上霧隱衣，下一擊會自動閃過'); }
    else if (k === 'ys') {
      if (S.ysOn > 0) return;
      S.ysOn = YS.q; const fr = S.ysFirst && YS.fr; S.ysFirst = false; if (fr) S.frz = true;
      const a = $('#arena'); a.classList.add('ys'); a.style.setProperty('--k', 1 / (1 - YS.s));
      const bu = document.createElement('div'); bu.className = 'burst'; bu.innerHTML = '<i></i><i></i><i></i><b>⌛</b>'; a.appendChild(bu); setTimeout(() => bu.remove(), 1500);
      log(`⏳ 御時術！星錘霸主的動作慢了 ${Math.round(YS.s * 100)}%（${YS.q} 回合）${fr ? '，下一回合還會被定住！' : ''}`);
      pill();
    }
    S.it[k]--; items();
    if (MODE === 'real' && REALK[k]) { S.used[k] = (S.used[k] || 0) + 1; res(false, { partial: 1 }); }   // 中途離開也照已經用掉的扣
  }
  function res(win, extra) { if (!RUN) return; const v = JSON.stringify({ run: RUN, win: !!win, real: MODE === 'real' ? 1 : 0, layer: L2 ? 2 : 1, used: S.used, ...(extra || {}) });
    try { sessionStorage.setItem('bd:res', v); } catch (e) { /* */ } try { localStorage.setItem('bd:res', v); } catch (e) { /* */ } }   // localStorage：關掉分頁也留得住，下次回遊戲照扣（沒打完＝輸）
  function pill() { const p = $('#pill'); p.hidden = !(S.ysOn > 0); p.textContent = `⏳ 御時術・剩 ${S.ysOn} 回合`; }
  function tickYs() {
    if (S.ysOn <= 0) return;
    S.ysOn--; pill(); items();
    if (!S.ysOn) {   // 效果結束：沙漏碎掉
      const a = $('#arena'); a.classList.remove('ys'); a.style.setProperty('--k', 1);
      const g = document.createElement('div'); g.className = 'hgBreak'; g.textContent = '⌛'; a.appendChild(g); setTimeout(() => g.remove(), 1000);
      setTimeout(() => shards(50, 40, '#ffd43b', 10), 300);
    }
  }
  function shards(px, py, color, n) {
    const a = $('#arena'); if (!a) return;
    for (let i = 0; i < n; i++) { const s = document.createElement('i'); s.className = 'shard'; s.style.left = px + '%'; s.style.top = py + '%'; s.style.background = color; const an = i / n * Math.PI * 2; s.style.setProperty('--dx', Math.round(Math.cos(an) * 90) + 'px'); s.style.setProperty('--dy', Math.round(Math.sin(an) * 70) + 'px'); a.appendChild(s); setTimeout(() => s.remove(), 900); }
  }

  /* ---------- 結束 ---------- */
  function end(win) {
    if (S.over) return;
    S.over = true; TOK++; timers.forEach(clearTimeout); timers.clear(); cancelAnimationFrame(raf);
    S.onHold = S.onRelease = S.onTap = null; S.phase = 'over';
    document.querySelectorAll('.cell').forEach(c => (c.className = 'cell')); big(''); $('#act').innerHTML = ''; items();
    document.querySelectorAll('.target').forEach(t => t.remove());
    if (win) $('#boss').classList.add('down');
    // 從遊戲入場（?run=）：結果先放 sessionStorage，回到遊戲那邊對上一次性 id 才發金幣（這頁不碰存檔）
    res(win);
    setTimeout(() => {
      const o = $('#over'); o.hidden = false;
      const nm = ([k, n]) => { const it = ITEMS.find(x => x.k === k); return it ? `${it.ic} ${it.n} ×${n}` : ''; }, U = Object.entries(S.used);
      const usedTxt = U.filter(([k]) => !(win && refunds(k))).map(nm).filter(Boolean).join('、'), backTxt = win ? U.filter(([k]) => refunds(k)).map(nm).filter(Boolean).join('、') : '';
      const ask = MODE === 'phantom' && win && MY.realOk;
      o.innerHTML = `<div class="box ${win ? 'win' : ''} ${MODE}"><h2>${win ? (L2 ? '🏆 打倒第二層星錘霸主！' : '🏆 打倒星錘霸主！') : '💫 被打倒了'}</h2>
        <p>完美閃躲 ${S.st.perfect} 次・反擊 ${S.st.counter} 次・重擊 ${S.st.heavy} 次・暴擊 ${S.st.crit} 次</p>
        <p>被打中 ${S.st.hits} 次・打了 ${S.round} 回合</p>
        ${MODE === 'real' ? `<p class="used">🎒 這場用掉：${usedTxt || (backTxt ? '沒有' : '沒有用到背包的道具')}${usedTxt ? '<br><small>（回到遊戲會從背包扣掉）</small>' : ''}${backTxt ? `<br>💚 打贏了，還給你：${backTxt}` : ''}</p>` : ''}
        ${MODE === 'real' && win ? `<p style="font-size:20px;font-weight:800;color:#ffd43b">🎁 回魔王列表領獎勵<br><small>${MY.first ? '第一次打倒' + (L2 ? '第二層' : '真實魔王') + '：' + (MY.firstTxt || '大獎') + '！' : '打贏 💰 ' + (MY.realWin || 7000).toLocaleString()}</small></p>` : ''}
        ${ask ? '<p style="font-size:16px;font-weight:800;color:#e67700;margin:4px 0">🎁 試玩打贏 💰 3,500</p><div class="ask">⚔ 你要挑戰真實魔王嗎？<small>真實魔王戰鬥中用掉的丹藥、道具會從背包扣：' + (refundTxt() || '不管輸贏都會扣') + '（每場送的掌心雷、回春丹不扣）。也要用 1 次入場。第一次打贏有大獎！</small></div><button id="real" class="real">⚔ 挑戰真實魔王</button> <button id="back2" class="b2">先不要</button>' : ''}
        ${ask || (MODE === 'real' && win) ? '' : RUN ? (win ? '<p style="font-size:20px;font-weight:800;color:#e67700">🎁 回魔王列表領獎勵<br><small>試玩期：打贏 💰 3,500</small></p>' : '<p style="opacity:.7">打輸沒有獎勵，下次加油！</p>')
          : '<p style="opacity:.7">試玩版：不會存檔，角色和道具都是示範數值</p>'}
        ${ask ? '<br><button id="again" class="b2" style="font-size:14px;padding:6px 14px">再玩一次試玩（再用 1 次）</button>' : RUN ? '<button id="back2" class="b2">回魔王列表' + (win ? '・領獎勵' : '') + '</button> <button id="again">' + (MODE === 'real' ? '再挑戰一次' : '再玩一次') + '（再用 1 次）</button>'
          : '<button id="again">再玩一次</button>' + (RET ? ' <button id="back2" class="b2">回魔王列表</button>' : '')}</div>`;
      $('#again').onclick = () => {
        if (!RUN) { init(); loop(); return; }
        res(win, { again: 1 });
        location.replace(RET);   // 回遊戲那邊：先領這場的金幣，再問要不要用 1 次／1 張券
      };
      if (RET) $('#back2').onclick = () => location.replace(RET);
      if (ask) $('#real').onclick = () => { res(win, { next: 'real' }); location.replace(RET); };
    }, 700);
  }

  /* ---------- 操作：滑動／方向鍵閃躲、點畫面反擊、空白鍵蓄力 ---------- */
  function move(dir) {
    if (S.phase !== 'dodge') return;
    const [x, y] = CELLS[S.pos], d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
    const k = AT(x + d[0], y + d[1]); if (!k) return;
    S.pos = k; S.lastMove = performance.now(); place();
  }
  // 十字方向鍵（2026-12-21 使用者「用手機打怪要怎麼左右閃躲?」）：按了＝往那邊滑一下
  document.querySelectorAll('#pad button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); move(b.dataset.d); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 150); }));
  const arena = $('#arena'); let sx = 0, sy = 0, sid = null;
  arena.addEventListener('pointerdown', e => { sid = e.pointerId; sx = e.clientX; sy = e.clientY; if (S.phase === 'counter' && S.onTap) S.onTap(); });
  arena.addEventListener('pointermove', e => {
    if (sid !== e.pointerId) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) < 28 && Math.abs(dy) < 28) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    sx = e.clientX; sy = e.clientY;   // 一次滑動可以連走兩格
  });
  const up = () => { sid = null; }; arena.addEventListener('pointerup', up); arena.addEventListener('pointercancel', up);
  arena.addEventListener('touchmove', e => e.preventDefault(), { passive: false });   // 滑動不要捲動頁面
  document.addEventListener('keydown', e => {
    const m = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' }[e.code];
    if (m) { e.preventDefault(); move(m); return; }
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault(); if (e.repeat) return;
      if (S.phase === 'counter' && S.onTap) S.onTap(); else if (S.onHold) S.onHold();
      else if (S.phase === 'idle' && $('#go')) $('#go').click();
    }
  });
  document.addEventListener('keyup', e => { if ((e.code === 'Space' || e.code === 'Enter') && S.onRelease) S.onRelease(); });

  // 從遊戲的魔王列表進來（?ret=/…#char）：可以回去；只接受同一個網站的路徑
  const RUN = (() => { try { const r = new URLSearchParams(location.search).get('run') || ''; return /^[a-z0-9]{4,32}$/.test(r) ? r : ''; } catch (e) { return ''; } })();
  const RET = (() => { try { const r = new URLSearchParams(location.search).get('ret') || ''; return /^\/(?!\/)/.test(r) ? r : ''; } catch (e) { return ''; } })();
  if (RET) { const b = $('#back'); b.hidden = false; b.href = RET; }
  if (RUN && RET) {
    $('#demotxt').textContent = '入場：1 次・打贏有獎勵'; document.title = '互動魔王戰';
    $('#back').addEventListener('click', e => { if (S.phase !== 'idle' && !S.over && !confirm('現在離開算放棄這一場（用掉的次數不會退回），確定嗎？')) e.preventDefault(); });
  }
  if (RET) {   // 2026-12-22 實測「跳不出來」：回去用 replace，不留這一頁在上一頁的紀錄裡（不然遊戲的「← 單字術」會一直回到魔王頁）
    $('#back').addEventListener('click', e => { if (e.defaultPrevented) return; e.preventDefault(); location.replace(RET); });
  }
  init();
  // 真實魔王：一場只能開打一次（審查：重新整理會把用掉的道具歸零、還能無限重打）。開打時記 bd:st:<run>；再載入這一頁＝這場算結束（照已經用掉的扣）
  function stMark() { try { sessionStorage.setItem('bd:st:' + RUN, '1'); localStorage.setItem('bd:st:' + RUN, '1'); } catch (e) { /* */ } }
  if (RUN) {   // 試玩、真實魔王都一樣：這一場開打過或打完了，再載入就只顯示「已經結束」
    let st = '', old = null;
    try { st = sessionStorage.getItem('bd:st:' + RUN) || localStorage.getItem('bd:st:' + RUN) || ''; } catch (e) { /* */ }
    for (const sto of [sessionStorage, localStorage]) try { const r = JSON.parse(sto.getItem('bd:res') || 'null'); if (r && r.run === RUN && !old) old = r; } catch (e) { /* */ }
    if (st || (old && !old.partial)) {
      S.over = true; S.phase = 'over'; S.used = (old && old.used) || {};
      if (st !== 'done' && (!old || old.partial)) res(false);   // done＝遊戲那邊已經結算過   // 沒打完＝輸，照已經用掉的扣
      const o = $('#over'); o.hidden = false;
      o.innerHTML = `<div class="box ${MODE}"><h2>⚔ 這一場已經結束了</h2><p>每一場只能打一次，重新整理或回上一頁就算這一場結束${old && old.win ? '' : '（算輸）'}。</p>
        <button id="back2" class="b2">回魔王列表</button></div>`;
      $('#back2').onclick = () => location.replace(RET || '../');
    }
  }
})();
