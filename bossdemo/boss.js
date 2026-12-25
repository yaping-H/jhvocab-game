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
  /* 會變招的魔王（2026-12-25 使用者「第二層還是太簡單」「多生幾隻」「不要太好打」「第三隻要好幾個蒐集全才能贏」）
     從遊戲進來：bd:me 的 boss＝n2～n5，或 layer＝2（星錘霸主第二層）；直接開試玩頁：?boss=n3、?layer=2
     tel＝紅色預警（毫秒）、min＝最短預警、perf＝完美閃躲的時間、combo＝每個階段一回合出幾招、ph＝血剩多少進下一階段、
     mv＝招式和出現的份量 [招式, 份量, 第幾階段開始]、zw/nd＝蓄力金色寬度／指針速度。遠的格子會自動多給時間（一定躲得掉） */
  const FOES = {
    star2: { n: '星錘霸主・第二層', s: '星錘霸主', hp: 790, hit: 37, slam: 46, tel: 520, min: 415, perf: 190, weakT: 620, weakP: 0.26, ctrT: 800, ph: [0.6, 0.3], phT: ['😡 發怒！', '🔥 暴走！'], combo: [[2, 3], [3, 3], [3, 4]], bigN: 3, bigT: '⚠️ 天崩星錘！', bigX: 1.6, zw: 0.12, nd: 600,
      mv: [['hit', 5, 0], ['sweep', 2, 0], ['fake', 2, 0], ['track', 2, 0], ['slam', 1, 1]],
      hi: '第二層：覺醒的星錘霸主！出招更快、會連續追著你打。',
      how: '每回合<b>連續出 2～3 招</b>，中間不會回到中間；小心<b>假動作</b>、<b>連環掃</b>和會<b>追著你跑</b>的星錘；每 3 回合一次<b>天崩星錘</b>',
      lose: ['「就這點本事，也敢說你打倒過我？」', '「站起來。我還沒開始認真。」'] },
    n2: { n: '夜刹・千影刺客', s: '夜刹', hp: 760, hit: 33, slam: 41, tel: 525, min: 420, perf: 180, weakT: 600, weakP: 0.28, ctrT: 780, ph: [0.6, 0.3], phT: ['🌑 影子變多了！', '🩸 千影齊出！'], combo: [[2, 3], [3, 3], [3, 4]], bigN: 3, bigMv: 'memo', zw: 0.12, nd: 580,
      mv: [['hit', 4, 0], ['decoy', 3, 0], ['track', 3, 0], ['fake', 1, 1], ['chain', 1, 2]],
      names: ['影刃直刺！', '影刃橫斬！', '從影子裡竄出！'],
      hi: '燈一盞一盞熄了。夜刹從你的影子裡站起來：「我已經在你背後了。」',
      how: '<b style="color:#7048e8">紫色</b>是分身，不會痛，只有<b>紅色</b>是真的；<b>背刺</b>會追著你換位置；<b>千影連斬</b>前會亮出<b style="color:#2b8a3e">①②③ 安全的格子</b>，記住順序，熄燈後照著走',
      lose: ['「你連我的影子都碰不到。」', '「你的喉嚨，我剛剛摸過三次了。」'] },
    n3: { n: '蝕心蛛后', s: '蛛后', hp: 850, hit: 35, slam: 46, tel: 505, min: 405, perf: 190, weakT: 640, weakP: 0.28, ctrT: 820, ph: [0.6, 0.3], phT: ['🕸️ 毒網張開了！', '🕷️ 蛛后餓了！'], combo: [[2, 2], [2, 3], [3, 3]], bigN: 4, bigT: '⚠️ 萬蛛噬心！', bigX: 1.4, zw: 0.12, nd: 600, psn: [0.45, 0.6, 0.75], psnD: 9, web: [0.25, 0.35, 0.45], drain: 1.2,
      mv: [['hit', 5, 0], ['sweep', 2, 0], ['track', 2, 0], ['decoy', 1, 1], ['slam', 1, 1]],
      names: ['毒牙咬下！', '蛛腳橫掃！', '毒絲噴射！'],
      hi: '洞裡掛滿了白色的繭。蛛后舔舔嘴唇：「又一個自己送上門的。」',
      how: '<b style="color:#2b8a3e">綠色毒池</b>踩著會中毒，會留好幾招；被<b>蛛網</b>黏住時，第一下方向鍵只會掙脫，要<b>再按一次</b>才會動；被牠咬到，牠會<b>吸血</b>',
      lose: ['「嘻嘻……你的血，嘗起來好淡。」', '「掛到繭裡去吧，養肥一點再吃。」'] },
    n4: { n: '雷獄天君', s: '雷獄天君', hp: 940, hit: 33, slam: 45, tel: 520, min: 412, perf: 180, weakT: 600, weakP: 0.28, ctrT: 780, ph: [0.6, 0.3], phT: ['⚡ 雷雲壓下來了！', '⛈️ 雷獄全開！'], combo: [[2, 2], [2, 3], [3, 3]], bigN: 3, bigMv: 'chain', zw: 0.11, nd: 560, trap: 0.1, trapD: 10,
      mv: [['hit', 4, 0], ['rod', 3, 0], ['track', 2, 0], ['chain', 1, 1], ['fake', 1, 1]],
      names: ['落雷！', '橫雷！', '天雷貫頂！'],
      hi: '雷雲把天空壓得好低。雷獄天君舉起雷槍：「跪下，聽雷。」',
      how: '<b style="color:#1c7ed6">藍光</b>是避雷陣，整片打雷時<b>只有藍光安全</b>，而且會換位置；<b>連環雷</b>一下接一下；蓄力條上的<b>紅色</b>是雷盾，在那裡放開會<b>電到自己</b>',
      lose: ['「凡人就是凡人。雷還沒響完，你就倒了。」', '「再修一百年，也許聽得完這一聲雷。」'] },
    n5: { n: '無相天魔', s: '無相天魔', hp: 1060, hit: 32, slam: 43, tel: 530, min: 420, perf: 175, weakT: 580, weakP: 0.3, ctrT: 760, ph: [0.66, 0.33], phT: ['👹 換上第二張臉！', '💀 最後一張臉！'], combo: [[2, 2], [2, 3], [3, 3]], bigN: 3, bigMv: 'any', bigT: '⚠️ 萬相俱滅！', bigX: 1.4, zw: 0.11, nd: 540, trap: 0.08, trapD: 10, rev: [0, 0.3, 0.45], veil: 3,
      mv: [['hit', 4, 0], ['decoy', 2, 0], ['track', 2, 0], ['rod', 2, 0], ['sweep', 1, 0], ['fake', 2, 1], ['chain', 1, 1], ['memo', 1, 2]],
      names: ['魔爪撕裂！', '魔焰橫掃！', '虛空踏碎！'],
      hi: '面具後面沒有臉。無相天魔笑了：「前面那四個，都是我捏出來的。」',
      how: '前面魔王的招牠<b>全都會</b>；每換一張臉會張開<b>護體魔氣</b>（要重擊、反擊或打中破綻 3 次才會碎）；<b style="color:#7048e8">顛倒咒</b>的時候，方向鍵<b>上下左右都相反</b>',
      lose: ['「你剛才的表情真好看，我收下了，做成下一張臉。」', '「再來。我最喜歡看你們不甘心的樣子。」'] }
  };
  const PRM = k => { try { return new URLSearchParams(location.search).get(k) || ''; } catch (e) { return ''; } };
  const BID = (b => (/^n[2-4]$/.test(b) ? b : ''))(MY ? String(MY.boss || '') : PRM('boss'));
  const L2 = !BID && (MY ? +MY.layer === 2 : PRM('layer') === '2');
  const F = BID ? FOES[BID] : L2 ? FOES.star2 : null;
  const BN = F ? F.s : '星錘霸主';   // 訊息裡叫牠什麼
  const LV = F || { weakT: 1000, weakP: 0.4, ctrT: 1200 };
  const PF = (F ? F.perf : PERFECT) + (MY && MY.xian && MY.xian.cape ? 30 : 0);
  if (F) { BOSS.hp = F.hp; BOSS.hit = F.hit; BOSS.slam = F.slam; }
  /* 護體煞氣（新魔王都有，2026-12-25 使用者「第三隻至少要有好幾個蒐集全才能贏」「讓他打 不要讓他打贏就好」）：
     遊戲那邊算好收集的程度 MY.arts（0～1，每一樣的進度平均；1＝都到門檻），越少，打牠越不痛、牠打你越痛。沒帶資料（試玩頁）＝1 */
  const ARTS = MY && MY.arts != null ? Math.max(0, Math.min(1, +MY.arts || 0)) : 1;
  const AURA0 = BID ? { out: 0.15 + 0.85 * Math.pow(ARTS, 2), inn: 1 + 1.2 * (1 - ARTS), reg: Math.round(32 * (1 - ARTS)) } : { out: 1, inn: 1, reg: 0 };
  const AURA = { ...AURA0, out: AURA0.out * (MY && MY.xian && MY.xian.weapon ? 1.08 : 1) };   // 極・武器：每一劍多 8%
  // 極・裝備特效（說明文字在 game.js 的 XIAN）、御字術（每層蓄力的金色寬 0.5%，最多 8 層）
  const XI = (MY && MY.xian) || {}, YZW = 0.005 * Math.min(8, (MY && +MY.yz) || 0);
  if (XI.chest) ME.hp = Math.round(ME.hp * 1.06);
  const CAPN = 3;   // 第二層和新魔王：每種道具一場最多用 3 次、傷藥合計最多 3 次（不然背包夠多就能硬撐過去）
  if (F) ITEMS.forEach(x => { if (x.k !== 'ys') x.q = Math.min(CAPN, x.q); });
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
    S = { hp: ME.hp, bhp: BOSS.hp, pos: 'c', phase: 'idle', it: Object.fromEntries(ITEMS.map(x => [x.k, x.q])), fireN: 0, healN: CAPN, ph: 0, psn: {}, web: false, rev: false, veil: 0, atkX: 1, defN: 0, armX: 1, cloak: false, ysOn: 0, ysFirst: true, frz: false, over: false, ready: false,
      used: {}, enr: false, danger: null, strikeAt: 0, lastMove: 0, onHold: null, onRelease: null, onTap: null, round: 0, st: { perfect: 0, heavy: 0, crit: 0, counter: 0, hits: 0 } };
    $('#over').hidden = true; $('#boss').className = 'boss'; $('#arena').className = 'arena'; $('#arena').style.setProperty('--k', 1);
    $('#bossIn').innerHTML = BID ? `<img src="${BID}.svg" alt="" draggable="false">` : svg(SPR.boss) + (L2 ? '<i class="eye e1"></i><i class="eye e2"></i>' : ''); $('#me').innerHTML = MY && /^\s*<svg[\s>]/.test(MY.pic || '') ? MY.pic : svg(SPR.me); $('#me').className = MY && MY.pic ? 'me mine' : 'me';
    $('#fx').innerHTML = ''; $('#pill').hidden = true; $('#big').hidden = true;
    document.querySelectorAll('.cell').forEach(c => (c.className = 'cell'));
    place(); bars(); items();
    log(MODE === 'phantom' ? '練功場上出現了星錘霸主的幻影。先跟幻影練練手！' : MODE === 'real' ? '真正的星錘霸主降臨了！' + (REFUND === 'all' ? '打贏的話用掉的道具全部還你，輸了或逃跑才會扣。' : '這一場用掉的道具會扣。') : '星錘霸主擋在山頂。這一場不考英文，靠技巧和道具！');
    if (MODE) { document.body.classList.add(MODE); $('#foeName').textContent = MODE === 'phantom' ? '星錘霸主・幻影（試玩）' : '星錘霸主'; }
    if (F) { document.body.classList.add('foe', L2 ? 'l2' : BID); $('#foeName').textContent = F.n; log(F.hi); }
    if (AURA0.out < 1) $('#arena').classList.add('aura');
    if (MODE === 'phantom' && !$('#dojo')) $('#arena').insertAdjacentHTML('afterbegin', '<div class="dojo" id="dojo"><i class="post p1"></i><i class="post p2"></i><i class="post p3"></i><span class="flag f1">🚩</span><span class="flag f2">🚩</span></div>');
    if (MODE === 'real') { const b = $('#boss'); b.classList.add('enter'); setTimeout(() => { b.classList.remove('enter'); shake(); }, 1100); const bg = $('#big'); bg.classList.add('rw'); big('真實挑戰・道具會消耗'); setTimeout(() => { if (bg.textContent === '真實挑戰・道具會消耗') { big(''); bg.classList.remove('rw'); } }, 2200); }
    // 2026-12-21 使用者「還沒開始的時候為什麼有一排道具已經可以用了?」：開戰前道具變灰不能按，先看玩法
    $('#act').innerHTML = `<div class="hint how">${MODE === 'real' ? '<div style="color:#c92a2a">⚠️ <b style="color:#c92a2a">真實挑戰</b>：戰鬥中用掉的丹藥、道具會真的從背包扣（每場送的掌心雷、回春丹不扣）' + (refundTxt() ? '；' + refundTxt() : '') + '</div>' : MODE === 'phantom' ? '<div>🧪 <b>試玩</b>：跟魔王的幻影打，打贏 💰 3,500，用的丹藥、道具都不會少</div>' : '<div>🧪 <b>試玩期</b>：用活動券入場，打贏 💰 3,500，用的丹藥、道具都不會少</div>'}${F ? `<div class="howx">🔥 <b>${F.s}</b>：${F.how}</div><div>🎒 這一場每種道具最多用 ${CAPN} 次，傷藥合計最多 ${CAPN} 次</div>` : `<div>🔁 <b>輪流打</b>：魔王先出招 → 你閃躲 → 輪到你攻擊一次 → 再換魔王</div>
      <div>🏃 <b>閃躲</b>：地上亮紅色＝要被打到，按右下角 <b>✚ 方向鍵</b>（或在畫面上滑動；電腦用方向鍵／WASD）閃到安全的格子</div>
      <div>⚔ <b>蓄力</b>：輪到你時按住 ⚔，指針到<b style="color:#e8590c">金色</b>放開＝重擊</div>
      <div>🎯 <b>破綻</b>：魔王出完招後有時會閃光，1 秒內點金色的 ✦＝暴擊</div>
      <div>🎒 <b>道具</b>：開戰後隨時都能按（掌心雷＝馬上打魔王 15 點）</div>`}${Object.keys(XI).length ? `<div>✨ <b>極・裝備</b>：${Object.values(XI).join('、')}</div>` : ''}</div><button class="start" id="go">開始</button>`;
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
    $('#items').innerHTML = ITEMS.map(x => { const on = x.k === 'ys' && S.ysOn > 0; return `<button class="it ${x.k === 'ys' ? 'ys' : ''} ${on ? 'on' : ''}" data-k="${x.k}" ${!S.ready || S.over || !S.it[x.k] || on || ((x.k === 'cloak' || x.k === 'dyspd') && S.cloak) || (x.k === 'dyatk' && S.atkX > 1) || (x.k === 'dydef' && S.defN > 0) || (x.k === 'dyarm' && S.armX < 1) || (HEALS[x.k] && (S.hp >= ME.hp || (F && x.k !== 'heal' && S.healN <= 0))) ? 'disabled' : ''} title="${x.d}"><span class="ic">${x.ic}</span>${x.n}<span class="q">${on ? `剩 ${S.ysOn} 回合` : '×' + S.it[x.k]}</span></button>`; }).join('');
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
    if (S.veil > 0) { n = Math.round(n * 0.35); if (!plain && /重擊|反擊|破綻/.test(tag || '')) { S.veil--; veil(); tag = S.veil ? `護體魔氣・再 ${S.veil} 下` : '💥 魔氣碎了！'; } else tag = '👹 被魔氣擋住'; }
    if (AURA.out !== 1) { n = Math.max(1, Math.round(n * AURA.out)); if (AURA.out < 0.75) tag = (tag ? tag + '・' : '') + '煞氣擋掉了'; }
    S.bhp -= n; bars(); bossAnim('hurt'); pop('foe', '-' + n, tag || '');
    const m = $('#me'); m.classList.remove('atk'); void m.offsetWidth; m.classList.add('atk');
    if (S.bhp <= 0) end(true);
  }
  function hitMe(n, why) {
    if (X.red) n = Math.max(1, Math.round(n * (1 - X.red)));
    if (S.armX < 1) n = Math.max(1, Math.round(n * S.armX));
    if (S.defN > 0) { n = Math.max(1, Math.round(n * 0.5)); S.defN--; why = (why ? why + '・' : '') + '🛡️金剛丹'; }
    if (XI.legs && !S.xLegs && n > 12) { S.xLegs = true; n = Math.max(1, Math.round(n * 0.5)); why = (why ? why + '・' : '') + '✨極・護腿'; }
    if (AURA.inn > 1) n = Math.max(1, Math.round(n * AURA.inn));
    if (XI.wings && !S.xWings && S.hp - n <= 0) { S.xWings = true; pop('me good', '飛起來閃過！', '✨ 極・飛行裝備'); return true; }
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
    if (AURA0.reg && S.round > 1 && !S.over && S.bhp < BOSS.hp) { const g = Math.min(BOSS.hp - S.bhp, AURA0.reg); S.bhp += g; bars(); pop('foe', '+' + g, '護體煞氣'); }   // 收集沒齊：每回合補血，拖時間也磨不死
    if (S.frz) {   // 御時術第四層：定住 1 回合
      S.frz = false; const b = $('#boss'); b.classList.add('frz');
      const ck = document.createElement('div'); ck.className = 'clock'; ck.innerHTML = '<svg viewBox="0 0 44 44" width="44" height="44"><circle cx="22" cy="22" r="19" fill="#f1f3f5" stroke="#495057" stroke-width="4"/><line x1="22" y1="22" x2="22" y2="9" stroke="#212529" stroke-width="3" stroke-linecap="round"/><line x1="22" y1="22" x2="31" y2="26" stroke="#212529" stroke-width="3" stroke-linecap="round"/><circle cx="22" cy="22" r="2.5" fill="#c92a2a"/></svg>'; $('#arena').appendChild(ck);
      log(`⏳ ${BN}被時間定住了，這一回合不能動！`);
      await wait(1700);
      ck.remove(); b.classList.remove('frz'); shards(50, 28, '#d0ebff', 12);
      tickYs(); return;
    }
    if (F) return foeTurn();
    const rage = S.bhp < BOSS.hp * 0.5, n = Math.random() < (rage ? 0.6 : 0.3) ? 2 : 1;
    log(rage ? '星錘霸主發怒了，舉起星錘……' : '星錘霸主舉起了星錘……');
    $('#act').innerHTML = '<div class="hint">👆 看紅色的地方，按 <b>✚ 方向鍵</b>或<b>滑動</b>閃開！（電腦：方向鍵／WASD）</div>';
    bossAnim('wind');
    await wait(450 * K());
    let perfect = false;
    for (let i = 0; i < n; i++) {
      const p = PATS[Math.floor(Math.random() * PATS.length)];
      let d = p.d;
      if (p.slam) { const safe = pick(['u', 'l', 'r', 'd']); d = ALL.filter(k => k !== safe); }
      if (await strike(p, d, (i ? 900 : 1150) * (rage ? 0.85 : 1) * K())) perfect = true;
      if (S.over) return;
    }
    bossAnim('');
    tickYs();
    if (perfect) await counter();
    if (!S.over && Math.random() < LV.weakP) await weakness();
  }

  /* ---------- 會變招的魔王（第二層、第二隻起） ---------- */
  const ALL = Object.keys(CELLS), pick = a => a[Math.floor(Math.random() * a.length)];
  const DIST = (a, b) => Math.abs(CELLS[a][0] - CELLS[b][0]) + Math.abs(CELLS[a][1] - CELLS[b][1]);
  const SHAPES = [['c', 'u'], ['c', 'l'], ['c', 'r'], ['c', 'd'], ['u', 'c', 'd'], ['l', 'c', 'r'], ['u', 'l', 'r'], ['l', 'r', 'd'], ['c', 'l', 'u'], ['c', 'r', 'd']];
  const clean = d => ALL.some(k => !d.includes(k) && !S.psn[k]);   // 一定留一格沒有紅色也沒有毒
  const aim = () => { const L = SHAPES.filter(clean), M = L.filter(d => d.includes(S.pos)); return pick(M.length && Math.random() < 0.85 ? M : L); };   // 多半瞄準你站的地方
  // 這一招至少給多少時間：從你站的格子走到最近的安全格要幾步，遠的、被黏住的、方向顛倒的多給一點
  function fair(T, d) {
    const ok = ALL.filter(k => !d.includes(k)), cl = ok.filter(k => !S.psn[k]), st = Math.min(...(cl.length ? cl : ok).map(k => DIST(S.pos, k)));
    return Math.max(T, F.min * K()) + (Math.max(0, st - 1) * 170 + (S.web && st ? 230 : 0) + (S.rev ? 160 : 0)) * K();
  }
  async function foeTurn() {
    const r = S.bhp / BOSS.hp, ph = r <= F.ph[1] ? 2 : r <= F.ph[0] ? 1 : 0, ar = $('#arena');
    if (ph > S.ph) { S.ph = ph; $('#boss').classList.toggle('enr', ph === 2); ar.classList.add('p' + ph); if (F.veil) { S.veil = F.veil; veil(); } big(F.phT[ph - 1]); shake(); await wait(900); big(''); }
    const bigR = S.round % F.bigN === 0, [n0, n1] = F.combo[S.ph], tel = F.tel * (1 - 0.07 * S.ph);
    S.rev = !!(F.rev && Math.random() < F.rev[S.ph]); ar.classList.toggle('rev', S.rev);
    log(bigR ? `⚠️ ${BN}在集氣，大招要來了……` : `${BN}${pick(['盯著你……', '動了！', '逼近了一步……'])}`);
    $('#act').innerHTML = S.rev ? '<div class="hint revh">🌀 <b>顛倒咒！</b>這一回合方向鍵全部相反（按左會往右）</div>' : '<div class="hint">👆 紅色會痛！按 <b>✚ 方向鍵</b>或<b>滑動</b>閃開（電腦：方向鍵／WASD）</div>';
    bossAnim('wind');
    if (S.rev) { big('🌀 顛倒咒！'); await wait(800 * K()); big(''); } else await wait((bigR ? 650 : 380) * K());
    let perfect = false, last = '';
    const list = bigR ? [F.bigMv === 'any' ? pick(['memo', 'chain', 'slamB']) : F.bigMv || 'slamB'] : Array.from({ length: n0 + Math.floor(Math.random() * (n1 - n0 + 1)) }, () => {
      const L = F.mv.filter(m => m[2] <= S.ph && m[0] !== last), sum = L.reduce((a, m) => a + m[1], 0); let x = Math.random() * sum;
      for (const m of L) { x -= m[1]; if (x <= 0) return (last = m[0]); } return (last = L[0][0]); });
    for (let i = 0; i < list.length; i++) {
      if (F.web && !S.web && Math.random() < F.web[S.ph]) { S.web = true; $('#me').classList.add('webbed'); pop('me', '🕸️ 被黏住了', '先掙脫再閃'); await wait(260 * K()); }
      if (await MOVES[list[i]](tel * K(), i < list.length - 1)) perfect = true;
      if (S.over) return;
      await wait(90 * K());
    }
    S.web = false; $('#me').classList.remove('webbed'); S.rev = false; ar.classList.remove('rev');
    S.pos = 'c'; place(); bossAnim(''); tickYs();
    if (perfect) await counter();
    if (!S.over && Math.random() < LV.weakP) await weakness();
  }
  const MOVES = {
    hit: T => { const d = aim(); return strike({ n: F.names ? F.names[d.length === 2 ? 0 : d.includes('c') ? 1 : 2] : '星錘追著砸下！' }, d, fair(T, d), 1); },
    slam: T => { const s = pick(['u', 'l', 'r', 'd'].filter(k => k !== S.pos && !S.psn[k])), d = ALL.filter(k => k !== s); return strike({ n: '整片打下來！', slam: 1 }, d, fair(T * 1.1, d), 1); },
    slamB: T => { const s = pick(['u', 'l', 'r', 'd'].filter(k => !S.psn[k])), d = ALL.filter(k => k !== s); return strike({ n: F.bigT, slam: 1, bigHit: 1 }, d, fair(T * 1.2, d), 1); },
    // 連環掃：左兩格 → 右兩格（或反過來），第二下更快
    async sweep(T) {
      const a = pick([['l', 'c'], ['r', 'c'], ['u', 'c'], ['d', 'c']]), o = { l: 'r', r: 'l', u: 'd', d: 'u' }, b = [o[a[0]], 'c'];
      const p1 = await strike({ n: '連環掃！' }, a, fair(T, a), 1); if (S.over) return false;
      const p2 = await strike({ n: '再掃回來！' }, b, fair(T * 0.85, b), 1); return p1 || p2;
    },
    // 假動作：先亮一邊，中途換到另一邊
    fake: T => { const m = Math.random() < 0.5 ? { l: 'r', r: 'l' } : { u: 'd', d: 'u' }, d = pick(m.l ? [['c', 'l', 'u'], ['c', 'r', 'd']] : [['c', 'u', 'l'], ['c', 'd', 'r']]);
      return strike({ n: '注意看！' }, d, fair(T * 0.7, d), 1, { mid: () => ({ d: [...new Set(d.map(k => m[k] || k))], t: '是假動作！紅色換邊了！', k: 0.95 }) }); },
    // 追擊：你躲開以後，馬上又鎖定你新站的那一格
    track: T => { const d = [...new Set([S.pos, S.pos === 'c' ? pick(['u', 'l', 'r', 'd']) : 'c'])];
      return strike({ n: BID === 'n2' ? '背刺！牠鎖定你了！' : '鎖定你了！' }, d, fair(T * 0.85, d), 1, { mid: () => ({ d: [...new Set([S.pos, d[0]])], t: '又追過來了！', k: 0.9 }) }); },
    // 分身：紫色是假的
    decoy: T => { const d = aim(), o = ALL.filter(k => !d.includes(k)); return strike({ n: '分身！紫色是假的，紅色才是真的！' }, d, fair(T * 1.08, d), 1, { decoy: o.filter(() => Math.random() < 0.75) }); },
    // 連環雷：一下接一下
    async chain(T) {
      const n = 3 + (S.ph > 0 ? 1 : 0); let p = false;
      for (let i = 0; i < n; i++) { const d = Math.random() < 0.5 ? [S.pos, S.pos === 'c' ? pick(['u', 'l', 'r', 'd']) : 'c'] : aim(); if (await strike({ n: `${BID === 'n4' ? '連環雷' : '連斬'} ${i + 1}／${n}！`, ch: 1 }, d, fair(T * (i ? 0.8 : 1), d), 1)) p = true; if (S.over) return false; }
      return p;
    },
    // 避雷陣：只有藍光安全，中途換位置
    rod: T => { const a = pick(['u', 'l', 'r', 'd', 'c'].filter(k => k !== S.pos)), b = pick(ALL.filter(k => k !== a && DIST(a, k) === 1)), d = ALL.filter(k => k !== a), two = S.ph > 0 || Math.random() < 0.5;
      return strike({ n: '整片要打雷了！快站到藍光裡！' }, d, fair(T * 1.1, d), 1, { rod: 1, ...(two ? { mid: () => ({ d: ALL.filter(k => k !== b), t: '藍光換位置了！', k: 1 }) } : {}) }); },
    // 千影連斬：先亮出 ①②③ 安全的格子，熄燈後照順序走
    async memo(T) {
      const n = S.ph > 0 ? 4 : 3, path = []; let at = S.pos;
      for (let i = 0; i < n; i++) { const L = ALL.filter(k => DIST(at, k) <= 1 && k !== path[i - 1] && !(i === 0 && k === at)); at = pick(L.length ? L : ['c']); path.push(at); }
      const ar = $('#arena'); ar.classList.add('memoing'); log('記住安全的順序！'); big('👀 記住順序');
      await wait(500 * K());
      for (let i = 0; i < n; i++) { const c = document.querySelector(`.cell[data-k=${path[i]}]`); c.classList.add('memo'); c.textContent = '①②③④'[i]; await wait((S.ph > 0 ? 520 : 600) * K()); c.classList.remove('memo'); c.textContent = ''; await wait(110 * K()); }
      big(''); ar.classList.add('blind'); ar.classList.remove('memoing'); let p = false;
      for (let i = 0; i < n; i++) { ar.dataset.step = i; const d = ALL.filter(k => k !== path[i]); if (await strike({ n: `熄燈！千影連斬 ${i + 1}／${n}！走到第 ${i + 1} 格`, ch: 1 }, d, fair(T * (i ? 1.05 : 1.35), d), 1, { hide: 1 })) p = true; if (S.over) return false; }
      ar.classList.remove('blind'); delete ar.dataset.step; return p;
    }
  };
  function veil() { const a = $('#arena'); a.classList.toggle('veil', S.veil > 0); }
  function poison() {   // 毒池：每一招之後可能多一灘，過 3 招消失
    for (const k of Object.keys(S.psn)) if (--S.psn[k] <= 0) delete S.psn[k];
    if (Object.keys(S.psn).length < (S.ph ? 2 : 1) && Math.random() < F.psn[S.ph]) { const L = ['u', 'l', 'r', 'd'].filter(k => k !== S.pos && !S.psn[k]); if (L.length) S.psn[pick(L)] = 4; }
    document.querySelectorAll('.cell').forEach(c => c.classList.toggle('psn', !!S.psn[c.dataset.k]));
  }
  // 一招：亮紅色 T 毫秒，時間到還站在紅色格子就被打到
  //   o（新魔王）：hide 不亮格子、rod 亮安全的藍格、decoy 紫色假的、mid 時間到先不打，換一批格子再亮一次
  async function strike(p, d, T, keepPos, o) {
    o = o || {};
    if (XI.boots) T *= 1.04;
    S.danger = new Set(d); S.lastMove = 0; S.strikeAt = performance.now() + T; S.phase = 'dodge';
    const paint = () => document.querySelectorAll('.cell').forEach(c => { const k = c.dataset.k, on = S.danger.has(k); c.classList.toggle('warn', on && !o.hide && !o.rod); c.classList.toggle('safe', !!o.rod && !on); c.classList.toggle('decoy', !on && !!(o.decoy && o.decoy.includes(k))); });
    paint();
    log(p.n + (p.slam ? '（只有一格安全）' : ''));
    bossAnim('wind');
    if (p.bigHit) $('#arena').classList.add('bigT');
    await wait(T);
    if (o.mid) { const m = o.mid(), T2 = fair(T * (m.k || 1), m.d); S.danger = new Set(m.d); S.strikeAt = performance.now() + T2; paint(); log(m.t); bossAnim('wind'); await wait(T2); }
    $('#arena').classList.remove('bigT');
    S.phase = 'strike';
    bossAnim('slam');
    document.querySelectorAll('.cell').forEach(c => { c.classList.remove('warn', 'safe', 'decoy'); if (S.danger.has(c.dataset.k)) c.classList.add('boom'); });
    shake();
    let perfect = false;
    if (S.danger.has(S.pos)) {
      if (S.cloak) { S.cloak = false; $('#me').classList.remove('mist'); pop('me good', '閃過', S.cloakBy || '🌫️ 霧隱衣'); S.cloakBy = ''; items(); }
      else if (XI.shield && (p.slam || p.ch || o.rod) && !S.xShield) { S.xShield = true; pop('me good', '擋下來了！', '✨ 極・盾牌'); }
      else {
        const dg = hitMe(Math.round((p.slam ? BOSS.slam : BOSS.hit) * (p.bigHit ? F.bigX : p.ch ? 0.8 : 1)), p.bigHit ? '大招' : '');
        if (F && F.drain && !dg && !S.over && S.bhp < BOSS.hp) { const g = Math.min(BOSS.hp - S.bhp, Math.round(BOSS.hit * F.drain)); S.bhp += g; bars(); pop('foe', '+' + g, '🩸 吸血'); }
      }
    } else if (S.lastMove && S.strikeAt - S.lastMove <= PF * K()) { perfect = true; S.st.perfect++; pop('me good', '完美閃躲！', ''); slowmo(); }
    else pop('me good', '閃開了', '');
    if (F && F.psn && !S.over) { if (S.psn[S.pos]) hitMe(F.psnD, '☠️ 踩到毒池'); poison(); }
    S.danger = null;
    await wait((F ? 200 : 320) * K());
    document.querySelectorAll('.cell').forEach(c => c.classList.remove('boom'));
    if (!keepPos) { S.pos = 'c'; place(); }
    await wait(perfect ? (F ? 200 : 450) : F ? 60 : 200);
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
    S.phase = 'weak'; $('#boss').classList.add('weak'); log(`${BN}露出破綻！快點金色的點！`);
    const t = document.createElement('div'); t.className = 'target'; t.textContent = '✦';
    t.style.left = (40 + Math.random() * 20) + '%'; t.style.top = (40 + Math.random() * 90) + 'px'; $('#arena').appendChild(t);
    const ok = await new Promise(res => { t.onpointerdown = e => { e.stopPropagation(); res(true); }; const id = setTimeout(() => { timers.delete(id); res(false); }, (LV.weakT + (XI.helmet ? 200 : 0)) * K()); timers.add(id); });
    t.remove(); $('#boss').classList.remove('weak');
    if (ok) { S.st.crit++; hitBoss(Math.round(ME.atk * 1.8), '💥 破綻暴擊'); await wait(600); } else log('破綻消失了……');
  }

  // 輪到你：按住蓄力，指針在金色區放開＝重擊
  function playerTurn() {
    return new Promise((res, rej) => {
      const tok = TOK; S.phase = 'charge';
      const z = 0.55 + Math.random() * 0.25, zw = (F ? F.zw : 0.13) + YZW, nd0 = F ? F.nd : 650, tw = F && F.trap && Math.random() < 0.6 ? F.trap : 0;   // tw＝雷盾（紅色，在金色旁邊）
      const tz = z + zw + 0.015;
      log(tw ? '小心！紅色是護盾，在那裡放開會傷到自己' : '輪到你攻擊！按住 ⚔ 蓄力，指針到金色放開');
      $('#act').innerHTML = `<div class="meter" data-sp="${nd0}"><div class="ok" style="left:${(z - 0.12) * 100}%;width:${(zw + 0.24) * 100}%"></div><div class="gold" style="left:${z * 100}%;width:${zw * 100}%"></div>${tw ? `<div class="trap" style="left:${tz * 100}%;width:${tw * 100}%"></div>` : ''}<div class="needle" id="needle"></div></div><button class="hold" id="hold">⚔ 按住蓄力</button>`;
      const hb = $('#hold'), nd = $('#needle'), t0 = performance.now();
      let hs = 0, x = 0, done = false;
      const fin = v => {
        if (done) return; done = true; cancelAnimationFrame(raf); S.onHold = S.onRelease = null; hb.classList.remove('on');
        let dmg, tag;
        if (tw && v >= tz && v <= tz + tw) { hitMe(F.trapD, '⚡ 打在護盾上'); if (S.over) return; dmg = Math.round(ME.atk * 0.4); tag = '被彈開'; }
        else if (v >= z && v <= z + zw) { dmg = Math.round(ME.atk * 1.6); tag = '重擊！'; S.st.heavy++; }
        else if (v >= z - 0.12 && v <= z + zw + 0.12) { dmg = ME.atk; tag = ''; }
        else { dmg = Math.round(ME.atk * 0.6); tag = v < 0.05 ? '猶豫了' : '偏了'; }
        hitBoss(dmg, tag);
        const id = setTimeout(() => { timers.delete(id); tok === TOK ? res() : rej('stop'); }, 750); timers.add(id);
      };
      const tick = now => {
        if (tok !== TOK || done) return;
        if (hs) { const ph = ((now - hs) / nd0) % 2; x = ph < 1 ? ph : 2 - ph; nd.style.left = x * 100 + '%'; }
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
    if (HEALS[k]) { if (S.hp >= ME.hp) return; if (F && k !== 'heal') { if (S.healN <= 0) return; S.healN--; } const it = ITEMS.find(x => x.k === k), v = (it && it.v) || 10; S.hp = Math.min(ME.hp, S.hp + v); bars(); pop('me good', '+' + v, HEALS[k]); }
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
      log(`⏳ 御時術！${BN}的動作慢了 ${Math.round(YS.s * 100)}%（${YS.q} 回合）${fr ? '，下一回合還會被定住！' : ''}`);
      pill();
    }
    S.it[k]--; items();
    if (MODE === 'real' && REALK[k]) { S.used[k] = (S.used[k] || 0) + 1; res(false, { partial: 1 }); }   // 中途離開也照已經用掉的扣
  }
  function res(win, extra) { if (!RUN) return; const v = JSON.stringify({ run: RUN, win: !!win, real: MODE === 'real' ? 1 : 0, layer: L2 ? 2 : 1, ...(BID ? { boss: BID } : {}), used: S.used, ...(extra || {}) });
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

  /* 打輸：魔王每次挑一樣你還沒練好的來嘲諷（2026-12-25 使用者「每次選一個就好了…沒練好清心決就想跟我挑 異想天開」）；小字寫怎麼拿。
     MY.tips＝遊戲那邊挑好的 [{k, q 嘲諷, h 怎麼拿}]，不跟上一次重複；都練好了就用魔王自己的話 */
  function taunt() {
    const L = (MY && MY.tips) || []; let last = ''; try { last = localStorage.getItem('bd:tip') || ''; } catch (e) { /* */ }
    const P = L.filter(x => x.k !== last), t = pick(P.length ? P : L.length ? L : [null]);
    if (t) try { localStorage.setItem('bd:tip', t.k); } catch (e) { /* */ }
    const own = F ? pick(F.lose) : '「星錘都還沒熱身，你就倒了？」';
    return `<div class="taunt"><span class="tpic">${BID ? `<img src="${BID}.svg" alt="">` : svg(SPR.boss)}</span><p>${t ? `「${t.q}」` : own}</p></div>${t ? `<p class="how1">💡 ${t.h}</p>` : ''}`;
  }

  /* ---------- 結束 ---------- */
  function end(win) {
    if (S.over) return;
    S.over = true; TOK++; timers.forEach(clearTimeout); timers.clear(); cancelAnimationFrame(raf);
    S.onHold = S.onRelease = S.onTap = null; S.phase = 'over';
    document.querySelectorAll('.cell').forEach(c => { c.className = 'cell'; c.textContent = ''; }); $('#arena').classList.remove('blind', 'memoing', 'rev', 'bigT', 'veil'); delete $('#arena').dataset.step; big(''); $('#act').innerHTML = ''; items();
    document.querySelectorAll('.target').forEach(t => t.remove());
    if (win) $('#boss').classList.add('down');
    // 從遊戲入場（?run=）：結果先放 sessionStorage，回到遊戲那邊對上一次性 id 才發金幣（這頁不碰存檔）
    res(win);
    setTimeout(() => {
      const o = $('#over'); o.hidden = false;
      const nm = ([k, n]) => { const it = ITEMS.find(x => x.k === k); return it ? `${it.ic} ${it.n} ×${n}` : ''; }, U = Object.entries(S.used);
      const usedTxt = U.filter(([k]) => !(win && refunds(k))).map(nm).filter(Boolean).join('、'), backTxt = win ? U.filter(([k]) => refunds(k)).map(nm).filter(Boolean).join('、') : '';
      const ask = MODE === 'phantom' && win && MY.realOk;
      o.innerHTML = `<div class="box ${win ? 'win' : ''} ${MODE}"><h2>${win ? `🏆 打倒${F ? F.n : '星錘霸主'}！` : '💫 被打倒了'}</h2>${win ? '' : taunt()}
        <p>完美閃躲 ${S.st.perfect} 次・反擊 ${S.st.counter} 次・重擊 ${S.st.heavy} 次・暴擊 ${S.st.crit} 次</p>
        <p>被打中 ${S.st.hits} 次・打了 ${S.round} 回合</p>
        ${MODE === 'real' ? `<p class="used">🎒 這場用掉：${usedTxt || (backTxt ? '沒有' : '沒有用到背包的道具')}${usedTxt ? '<br><small>（回到遊戲會從背包扣掉）</small>' : ''}${backTxt ? `<br>💚 打贏了，還給你：${backTxt}` : ''}</p>` : ''}
        ${MODE === 'real' && win ? `<p style="font-size:20px;font-weight:800;color:#ffd43b">🎁 回魔王列表領獎勵<br><small>${MY.first ? '第一次打倒' + (BID ? F.s : L2 ? '第二層' : '真實魔王') + '：' + (MY.firstTxt || '大獎') + '！' : '打贏 💰 ' + (MY.realWin || 7000).toLocaleString()}</small></p>` : ''}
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
    if (S.web) { S.web = false; $('#me').classList.remove('webbed'); pop('me good', '掙脫了', '再按一次'); return; }   // 蛛網：第一下只掙脫
    if (S.rev) dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[dir];   // 顛倒咒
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
    if (!MY) {   // 沒有入場資料（從別的分頁或歷史紀錄打開）：不能打，免得打到示範魔王
      S.over = true; S.phase = 'over'; const o = $('#over'); o.hidden = false;
      o.innerHTML = '<div class="box"><h2>⚔ 請重新入場</h2><p>這一頁找不到你的角色資料，請回魔王列表再按一次挑戰。</p><button id="back2" class="b2">回魔王列表</button></div>';
      $('#back2').onclick = () => location.replace(RET || '../');
    } else if (st || (old && !old.partial)) {
      S.over = true; S.phase = 'over'; S.used = (old && old.used) || {};
      if (st !== 'done' && (!old || old.partial)) res(false);   // done＝遊戲那邊已經結算過   // 沒打完＝輸，照已經用掉的扣
      const o = $('#over'); o.hidden = false;
      o.innerHTML = `<div class="box ${MODE}"><h2>⚔ 這一場已經結束了</h2><p>每一場只能打一次，重新整理或回上一頁就算這一場結束${old && old.win ? '' : '（算輸）'}。</p>
        <button id="back2" class="b2">回魔王列表</button></div>`;
      $('#back2').onclick = () => location.replace(RET || '../');
    }
  }
})();
