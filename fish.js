'use strict';
/* 單字王 冒險版 — 我的靈魚池（原創 SVG 圖、CSS 動畫）
   用練單字賺的金幣買魚、飼料、裝飾、靈魚池升級。每條魚有生命條：每過一天少 1/4，沒血了就躺在缸底，餵飽了就會起來游。 */

const Tank = (() => {
  const KEY = 'jhvocab-game:tank';
  const MAX_FISH = 12;
  // 魚種：價格、顏色、點一下的反應
  const SPECIES = [
    { id: 'gold', n: '小金魚', p: 20000, c: '#ff9f1c', c2: '#ffd166', act: 'bubble', say: '吐泡泡！' },
    { id: 'clown', n: '小丑魚', p: 50000, c: '#ff6b35', c2: '#ffffff', act: 'heart', say: '送你愛心！' },
    { id: 'angel', n: '神仙魚', p: 80000, c: '#f2e86d', c2: '#3d3d3d', act: 'spin', say: '轉圈圈～' },
    { id: 'tang', n: '藍倒吊', p: 100000, c: '#2f80ed', c2: '#ffd23f', act: 'dash', say: '咻——衝刺！' },
    { id: 'puffer', n: '河豚', p: 120000, c: '#e9c46a', c2: '#8a6d1d', act: 'puff', say: '噗！變成大圓球' },
    { id: 'jelly', n: '水母', p: 150000, c: '#c77dff', c2: '#f0d6ff', act: 'glow', say: '閃閃發光～' },
    { id: 'shark', n: '鯊魚寶寶', p: 300000, c: '#8d99ae', c2: '#edf2f4', act: 'flip', say: '開心翻跟斗！' },
    { id: 'rainbow', n: '彩虹魚', p: 500000, c: '#ff5d8f', c2: '#7bdff2', act: 'sparkle', say: '彩虹星星！' },
  ];
  // 每種魚兩種顏色（顏色直接存成色碼，以後可以做混色小魚）
  const VARIANTS = {
    gold: [['橘色', '#ff9f1c', '#ffd166'], ['紅白', '#fff4e6', '#ff6b6b']],
    clown: [['橘色', '#ff6b35', '#ffffff'], ['黑白', '#343a40', '#ffffff']],
    angel: [['黃色', '#f2e86d', '#3d3d3d'], ['銀色', '#e9ecef', '#495057']],
    tang: [['藍色', '#2f80ed', '#ffd23f'], ['黃色', '#ffd23f', '#ffe066']],
    puffer: [['黃色', '#e9c46a', '#8a6d1d'], ['粉紅', '#ffafcc', '#c9184a']],
    jelly: [['紫色', '#c77dff', '#f0d6ff'], ['藍色', '#74c0fc', '#d0ebff']],
    shark: [['灰色', '#8d99ae', '#edf2f4'], ['藍色', '#4dabf7', '#e7f5ff']],
    rainbow: [['粉紅', '#ff5d8f', '#7bdff2'], ['綠色', '#63e6be', '#ffd6a5']],
  };
  SPECIES.forEach(s => (s.vs = VARIANTS[s.id].map(([n, c, c2]) => ({ n, c, c2 }))));
  const SP = Object.fromEntries(SPECIES.map(s => [s.id, s]));
  SP.pleco = { id: 'pleco', n: '清道夫', p: 550000, c: '#2a8a69', c2: '#f5c542' };   // PLC1_20261231 不放進 SPECIES：不是一般的魚，不掉寶、不進寶鼎和拍賣
  // 2026-12-31 使用者「每款魚只留一個顏色 選漂亮的」：商店只賣這個顏色（0＝第一種、1＝第二種）；已經養的不變
  const SHOPV = { puffer: 1, shark: 1 };
  // 成長：0 小小魚 → 1 小魚 → 2 中魚 → 3 大魚；有 3 天餵過（中魚→大魚要 9 天，2026-12-22 起）、而且中間沒讓牠餓到躺平，就長大一級；餓到躺平就重新算（不會變小）
  const STAGES = ['小小魚', '小魚', '中魚', '大魚'];
  const SCALE = [0.5, 0.65, 0.82, 1];
  const FISH_K = 0.73;   // 2026-12-20 使用者「魚太大隻」→ 全部縮成 90%（「太小也不可愛」）；2026-12-28「還是太擠了 魚再小10%？」→ 再乘 0.9；2027-01-02「太滿了 魚再小10%」→ 再乘 0.9
  // 2026-12-22 使用者「成魚也不能那麼快」「中魚可以維持3天」：小小魚→小魚、小魚→中魚 各 3 天；中魚→大魚（成魚）9 天
  const GROW_D = [3, 3, 9], growDays = g => GROW_D[g] || 9;
  // 進化：長成大魚後，再餵飽 30 天、90 天各變身一次（第二次要契機）
  const EVO = {
    pleco: ['寶石清道夫', '琉璃清道夫王'],
    gold: ['皇家金魚', '黃金龍魚'], clown: ['小丑魚隊長', '彩帶小丑魚王'], angel: ['皇冠神仙魚', '天使神仙魚王'], tang: ['閃電倒吊', '忍者倒吊'],
    puffer: ['刺刺河豚', '河豚大王'], jelly: ['月光水母', '極光水母'], shark: ['大白鯊', '巨齒鯊'], rainbow: ['流星彩虹魚', '宇宙彩虹魚'],
  };
  const EVO_DAYS = [30, 90];   // 2026-12-22 使用者「包括第一次跟第二次進化時間都得 3 倍」（原本 10、30）
  // GFH1_20270102 使用者「最便宜的魚要不要選一隻可以一半15天就能進化」：只有小金魚的第一次進化減半，第二次一樣 90 天
  const evoDays = f => f.sp === 'gold' && !f.e ? 15 : EVO_DAYS[f.e];
  const DROP_DAYS = 3;   // 成魚每 3 個有餵飽的日子掉一次東西（2026-12-22）
  const EVO_SCALE = [1, 1.15, 1.3];
  // 靈石（以前叫寶石）：大魚每餵飽 3 天掉 1 顆（進化後 2、3 顆）；數字＝值幾顆下品靈石（1 下品＝100 金幣，和以前的金幣價值一樣）
  const GEM = {
    // [名稱, 值幾金幣, 值幾顆下品靈石]：一般的魚照舊吐寶石（換金幣，價值不變）；鯊魚寶寶、彩虹魚吐下品靈石（不會讓錢變多太快）
    // 2026-12-22 使用者「改成 3 倍的時間才產 就可以增加寶石價錢為 3 倍」：六種特殊寶石 ×3（舊的庫存也照新價）
    gold: ['金幣石', 3000, 0], clown: ['珊瑚石', 7500, 0], angel: ['月光石', 12000, 0], tang: ['藍寶石', 15000, 0],
    puffer: ['琥珀', 18000, 0], jelly: ['紫水晶', 22500, 0], shark: ['下品靈石', 0, 1], rainbow: ['下品靈石', 0, 2],
  };
  const ABIL = {
    gold: '吐出小金幣', clown: '叫同伴一起游', angel: '轉圈圈', tang: '忍者瞬間移動',
    puffer: '突然膨脹', jelly: '在夜光靈魚池裡一直發光', shark: '其他魚會趕快讓路', rainbow: '灑出彩虹星星',
  };
  // 吐什麼（2026-12-14 使用者）：[種類, 數量, 機率%]；coin＝金幣，ls＝靈石（以下品算：1＝下品、10＝中品）
  // 越貴的魚越可能吐靈石；中品機率很低，免得錢變多太快
  const DROP = {
    gold: [['coin', 1000, 100]],
    clown: [['coin', 1000, 70], ['ls', 1, 30]],
    angel: [['coin', 1000, 65], ['ls', 1, 35]],
    tang: [['coin', 1000, 60], ['ls', 1, 40]],
    puffer: [['coin', 1000, 50], ['ls', 1, 45], ['ls', 10, 5]],
    jelly: [['coin', 1000, 40], ['ls', 1, 52], ['ls', 10, 8]],
    shark: [['ls', 1, 90], ['ls', 10, 10]],
    rainbow: [['ls', 2, 85], ['ls', 10, 15]],
  };
  const rollDrop = sp => { const t = DROP[sp] || DROP.gold; let r = Math.random() * 100;
    for (const [k, a, pc] of t) { if ((r -= pc) < 0) return { k, a }; } const [k, a] = t[0]; return { k, a }; };
  const COINSVG = (w = 22) => `<svg viewBox="0 0 20 20" width="${w}" height="${w}" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#ffd43b" stroke="#e0a800" stroke-width="1.6"/><circle cx="10" cy="10" r="5.5" fill="none" stroke="#e0a800" stroke-width="1.2"/><path d="M7 6 L9 4" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg>`;
  const lsGrade = a => a >= 10 ? '中品' : '下品';
  const dropIcon = (g, w) => g.k === 'coin' ? COINSVG(w) : (window.LS && LS.icon ? LS.icon(lsGrade(g.a), w) : '💎');
  const dropName = (k, a) => k === 'coin' ? '金幣' : lsGrade(a);
  // 淬鍊用的寶石（2026-12-21 使用者「要升級一階武器 應該還需一些這邊的石頭」）：小丑魚、藍倒吊、水母撿到掉落物時，另外送 1 顆自己的寶石（珊瑚石／藍寶石／紫水晶），
  //   存在 T.gems（原本的寶石欄位），一樣可以換金幣（使用者：可以換金幣、也可以賣），也可以拿去一階淬鍊（game.js 用 Tank.useGems 扣）；不能拿來練「術」
  // 寶石換金幣（2026-12-22 使用者「寶石賣只抽一成價 這個應該都在金錢兌換所處理吧」）：照價錢 9 折（跟賣靈石一樣抽一成），到「💎 靈石換金幣」兌換所換；不再分新舊寶石
  const gemSell = sp => Math.floor(GEM[sp][1] * 0.9);
  const TGEM = { gold: 1, clown: 1, angel: 1, tang: 1, puffer: 1, jelly: 1 };   // 武器：珊瑚石／藍寶石／紫水晶；護具：金幣石／月光石／琥珀
  const dropText = sp => [...new Set((DROP[sp] || []).map(([k, a]) => dropName(k, a)))].join('/') + (TGEM[sp] ? '＋' + GEM[sp][0] : '');
  const dropIcons = (sp, w = 12) => [...new Set((DROP[sp] || []).map(([k, a]) => k + lsGrade(a)))].map(x => x.startsWith('coin') ? COINSVG(w) : (window.LS && LS.icon ? LS.icon(x.slice(2), w) : '')).join('');
  const MAX_GEMS_FLOOR = 30;
  function gemSvg(sp, w = 22) {
    if (GEM[sp][2] && window.LS && LS.icon) return LS.icon('下品', w);   // 吐靈石的魚：用靈石的樣子（下品＝白色）
    const c = SP[sp].c;
    return `<svg viewBox="0 0 20 18" width="${w}" height="${Math.round(w * 0.9)}" aria-hidden="true"><path d="M4 0h12l4 6-10 12L0 6z" fill="${c}" stroke="#fff" stroke-width="1.2"/><path d="M0 6h20M6 0l4 18M14 0l-4 18" stroke="rgba(255,255,255,.6)" stroke-width=".8" fill="none"/></svg>`;
  }
  const DECOR = [
    { id: 'weed', n: '水草', p: 15000, e: 'plant' },
    { id: 'shell', n: '貝殼', p: 20000, e: 'shell' },
    { id: 'coral', n: '珊瑚', p: 40000, e: 'coral' },
    { id: 'diver', n: '小潛水員', p: 80000, e: 'diver' },
    { id: 'castle', n: '石頭城堡', p: 100000, e: 'castle' },
    { id: 'chest', n: '寶箱', p: 150000, e: 'chest' },
    { id: 'ship', n: '沉船', p: 250000, e: 'ship' },
    { id: 'rock', n: '大石頭', p: 30000, e: 'rock' },
    { id: 'mush', n: '紅蘑菇', p: 50000, e: 'mush' },
    { id: 'mush2', n: '紫蘑菇', p: 60000, e: 'mush2' },
    { id: 'coral2', n: '黃珊瑚', p: 60000, e: 'coral2' },
    { id: 'anemone', n: '海葵', p: 70000, e: 'anemone' },
    { id: 'crystal', n: '粉紅水晶', p: 120000, e: 'crystal' },
  ];
  const DC = Object.fromEntries(DECOR.map(d => [d.id, d]));
  const FOOD = { id: 'food', n: '魚飼料（5 份）', p: 30000, portions: 5 };
  const COLORS = [
    { id: 'sea', n: '海洋藍', p: 0, a: '#7fd3ff', b: '#1f6fb2' },
    { id: 'mint', n: '薄荷綠', p: 200000, a: '#9ff0d0', b: '#1d8a73' },
    { id: 'sunset', n: '夕陽橘', p: 200000, a: '#ffd0a1', b: '#d0604d' },
    { id: 'night', n: '夜光紫', p: 250000, a: '#8a7bff', b: '#241a5e' },
  ];
  const CL = Object.fromEntries(COLORS.map(c => [c.id, c]));
  const UPGRADES = [{ id: 'bubbles', n: '泡泡機（缸裡一直冒泡泡）', p: 400000 }, { id: 'light', n: '靈魚池燈光（會照下光線）', p: 300000 },
    // 布置法術：一次買永久有（2026-12-18 使用者：縮放液 30 萬、彩液 10 萬）；拖動位置一樣免費
    { id: 'resize', n: '縮放液（靈魚池裡的裝飾可以變大變小）', p: 300000, spell: 1 }, { id: 'paint', n: '彩液（靈魚池裡的裝飾可以換顏色）', p: 100000, spell: 1 }];
  const UP_ICON = { bubbles: '💧', light: '💡', resize: '🔍', paint: '🎨' };
  const HUES = [0, 40, 80, 130, 180, 220, 270, 315];   // 彩液的顏色：整個裝飾換色相

  const DEF = () => ({ v: 1, fish: [], decor: [], food: 0, color: 'sea', colors: ['sea'], up: [], seq: 0 });
  let T = DEF();
  try { const s0 = localStorage.getItem(KEY); if (window.Sync && Sync.mark) Sync.mark(KEY, s0);   /* SAVEGUARD20261225 */ const raw = JSON.parse(s0 || 'null'); if (raw && raw.v) T = { ...DEF(), ...raw }; } catch (e) { /* ignore */ }
  if (!T.decor.includes('weed')) T.decor.unshift('weed'); // 每個靈魚池都送一棵水草
  // 舊資料：用「上次餵的日子」換算成時間（餓的速度改成每小時一點點）
  { const d = new Date(), td = Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5);   // 跟 app.js 的 today() 一樣
    T.fish.forEach(f => { if (f.ft == null) f.ft = Date.now() - Math.max(0, td - (f.fed == null ? td : f.fed)) * 864e5; }); }
  T.fish.forEach(f => { if (f.g == null) f.g = 3; if (!f.col) f.col = [SP[f.sp].c, SP[f.sp].c2]; if (f.st == null) f.st = 0; if (f.e == null) f.e = 0; if (f.ad == null) f.ad = 0; });
  T.dpos = T.dpos || {};
  T.pl = Array.isArray(T.pl) ? T.pl : [];
  const allF = () => T.fish.concat(T.pl || []);   // 魚＋清道夫：餵食、長大一起算
  T.box = T.box || [];   // 收納箱（2026-12-19 使用者：靈魚池滿了，可以把魚收起來換別的魚）：收起來的魚不會餓、不會長大
  T.dsz = T.dsz || {}; T.dhue = T.dhue || {};   // 縮放液的大小、彩液的色相（每個裝飾各自存）
  // 魚的商店：一開始只看得到最便宜的 10 種（魚×顏色），買到看得到的最貴那種，再往後開 2 種（2026-12-14 使用者）
  const SHOPFISH = SPECIES.flatMap(sp => sp.vs.map((v, vi) => ({ sp, v, vi }))).sort((a, b) => a.sp.p - b.sp.p);
  const ownTop = () => T.fish.reduce((m, f) => Math.max(m, SHOPFISH.findIndex(x => x.sp.id === f.sp) + 2), 0);   // 有養的最貴那種魚（兩個顏色都算看得到）
  if (T.unl == null) { const o = ownTop(); T.unl = Math.max(10, o); if (o >= T.unl && o > 0) T.unl += 2; }   // 舊資料：照現在養的魚換算
  T.unl = Math.min(SHOPFISH.length, Math.max(T.unl, ownTop()));
  T.gems = T.gems || {}; T.gemAll = T.gemAll || {}; T.floor = T.floor || []; T.gseq = T.gseq || 0; T.spring = T.spring || 0;   // spring：上古靈泉（滴）
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(T)); } catch (e) { /* ignore */ } try { if (typeof Game !== 'undefined' && Game.hud) Game.hud(); } catch (e) { /* */ } };   // hud：上面 🐠 的寶物數字跟著變
  const fmt = n => Math.round(n).toLocaleString('en-US');
  // 商店裡寫出現在是哪個帳號（2026-12-19 使用者：買東西前看得到買在哪個帳號）
  const acctLine = () => { const S = window.Sync, nm = S && S.on ? String(S.name || '').replace(/[<>&"]/g, '') : '';
    return nm ? `👤 目前帳號：<b>${nm}</b>（買的東西存在這個帳號）` : '👤 目前是訪客：買的東西只存在這台，沒有存上雲端'; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);   // 每條魚自己的編號：同步合併時用（2026-12-19）

  // 飽足度：剛餵飽是 1，每小時少一點，大約 2 天（48 小時）餓到 0
  const EMPTY_H = 48;
  const full = f => Math.max(0, Math.min(1, 1 - (Date.now() - (f.ft || 0)) / (EMPTY_H * 36e5)));
  const hp = f => full(f) > 0 ? full(f) : 0;               // 0 = 餓到躺在缸底
  const hungry = () => { autoTick(); return allF().filter(f => full(f) < 0.5).length; };   // 首頁顯示「幾條餓了」（自動餵食器開著時先幫忙餵）
  // 自動餵食器（2026-12-21 使用者）：花 1 張活動券，台灣日期的「今天」魚只要不是全飽就自動餵飽（靈魚池開著時每 30 秒看一次）；魚照進度長大。
  // 存檔只新增 T.af = 'YYYY-MM-DD'（哪一天有效）、T.afAt = 啟用的時間。隔天就失效，要再用一張券。
  const twDay = (t = Date.now()) => new Date(t + 8 * 36e5).toISOString().slice(0, 10);
  const afOn = () => T.af === twDay();
  /* 光陰沙（2026-12-21 使用者）：魚缸按「⌛ 撒一份光陰沙」用掉 1 份（冒險版 G.hgu＋1），整缸的魚 24 小時長大加速：
     倍率照御時術層數 ×1.5／2／2.5／3（還沒有御時術 ×1.5）。
     HGSTACK20261226 使用者「光陰沙應要可以累計效果」選「速度疊加」：每份各自算 24 小時，同時有效的每一份都再加（倍率－1），例如 ×1.5、×2、×2.5。
     每份記在 T.hgd = [{ id, s 撒下的時間 }]；魚一天長大一次，所以每份對每條魚只算一次：撒下之後第一次長大時算（到加速結束那一天為止），記在 f.hgc。
     舊的 T.hgs／T.hgb（以前撒的，可能已經延長好幾天）不再寫入，照原本的算法用到時間到，和新的疊在一起。
     撒下時，卡在「靈氣已滿・缺契機」的魚馬上進化到二階（這就是契機）。存檔只新增 T.hgs（開始）、T.hgb（結束）。魚缸不會產出任何「術」的道具。 */
  const HG_MS = 24 * 36e5;
  const hgOld = (t = Date.now()) => (+T.hgb || 0) > t && t >= (+T.hgs || 0);   // 以前的算法撒的，還沒到期
  const hgAll = () => (Array.isArray(T.hgd) ? T.hgd.filter(d => d && d.id && +d.s > 0) : []);
  const hgEnds = (t = Date.now()) => [...(hgOld(t) ? [+T.hgb] : []), ...hgAll().filter(d => +d.s <= t && t < +d.s + HG_MS).map(d => +d.s + HG_MS)].sort((a, b) => a - b);   // 有效的每一份什麼時候結束
  const hgOn = (t = Date.now()) => hgEnds(t).length > 0;
  const hgMult = () => { try { const Y = window.CnnRead && CnnRead.yushi && CnnRead.yushi(); return (Y && Y.fish) || 1.5; } catch (e) { return 1.5; } };
  const hgSum = n => +(1 + (hgMult() - 1) * n).toFixed(2);   // n 份疊起來的倍率
  function hgInc(f, t, day, use) {   // 這條魚這一次長大算幾天；use＝把用到的份記下來
    let n = hgOld(t) ? 1 : 0;
    for (const d of hgAll()) if (+d.s <= t && day <= dayNo(+d.s + HG_MS) && !(f.hgc && f.hgc[d.id])) { n++; if (use) f.hgc = { ...(f.hgc || {}), [d.id]: 1 }; }
    return hgSum(n);
  }
  const hgLeft = () => { try { return typeof Game !== 'undefined' && Game.hgLeft ? Game.hgLeft() : 0; } catch (e) { return 0; } };
  const dayNo = t => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / 864e5);   // 跟 app.js 的 today() 一樣，只是可以算別的時間
  /* RBF1_20261230 使用者「完成今日地圖或完成今日任務…去魚箱的時候放彩虹就順便可以送免費餵食一次」：
     今天跑完（跟「今天跑完了」寶箱同一個紀錄：cnnread 存檔的 'dfc:日期'，地圖和今日任務共用）→ 當天免費餵一次，不扣飼料，一天一次。
     用掉就記 T.ff＝那一天；魚都飽就先留著，當天餓一點再進來才用。 */
  const dayDone = () => { try { return !!(JSON.parse(localStorage.getItem('jhvocab-game:cnnread') || 'null') || {})['dfc:' + twDay()]; } catch (e) { return false; } };
  const freeFeed = () => T.ff !== twDay() && allF().length > 0 && dayDone();
  const canEat = () => allF().some(f => full(f) < 0.95);        // 不是全飽就可以餵
  const count = () => T.fish.length;

  /* ---------------- 魚的圖（原創 SVG，朝右） ---------------- */
  // 顏色工具：k > 0 變亮、k < 0 變暗
  const shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join('');
  };
  // 魚的圖（原創 SVG，朝右）：漸層身體、半透明魚鰭、會擺動的尾巴
  function fishSvg(sp, w = 70, col) {
    if (sp === 'pleco') return plSvg({}, w);
    const s = col ? { ...SP[sp], c: col[0], c2: col[1] } : SP[sp];
    const h = Math.round(w * 0.62);
    const id = 'f' + sp + s.c.slice(1) + s.c2.slice(1);
    const c = s.c, c2 = s.c2, dk = shade(c, -0.35), lt = shade(c, 0.45);
    const grad = `<linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dk}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${lt}"/></linearGradient>
      <linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(c, 0.2)}" stop-opacity=".55"/><stop offset="1" stop-color="${c}" stop-opacity=".95"/></linearGradient>`;
    const eye = (x, y, r = 3.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#23233a" stroke-width="1"/><circle cx="${x + r * 0.2}" cy="${y}" r="${r * 0.62}" fill="#1b1b2f"/><circle cx="${x + r * 0.45}" cy="${y - r * 0.35}" r="${r * 0.25}" fill="#fff"/>`;
    const shine = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".28"/>`;
    const rays = (pts, col2) => `<path d="${pts}" stroke="${col2}" stroke-width=".6" opacity=".5" fill="none"/>`;
    let defs = grad, body;
    if (sp === 'jelly') {
      defs = `<radialGradient id="${id}j" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="${c2}"/><stop offset=".6" stop-color="${c}" stop-opacity=".85"/><stop offset="1" stop-color="${dk}" stop-opacity=".7"/></radialGradient>`;
      body = `${[18, 25, 32, 39, 46, 52].map((x, i) => `<path class="tent" d="M${x} 25 q${i % 2 ? 5 : -5} 7 0 13 q${i % 2 ? -4 : 4} 6 0 11" stroke="${shade(c, 0.3)}" stroke-width="1.6" fill="none" opacity=".75"/>`).join('')}
        <path d="M24 25 q4 10 -1 18 M44 25 q-4 10 1 18" stroke="${c2}" stroke-width="3" fill="none" opacity=".6" class="tent"/>
        <path d="M13 26 Q14 0 35 -1 Q56 0 57 26 Q50 23 45 27 Q40 23 35 27 Q30 23 25 27 Q20 23 13 26 Z" fill="url(#${id}j)" stroke="#23233a" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M20 14 Q35 4 50 14" stroke="#fff" stroke-width="1.2" fill="none" opacity=".45"/>${shine(27, 8, 7, 3.5)}
        <circle cx="30" cy="17" r="2.4" fill="#2b2b3b"/><circle cx="40" cy="17" r="2.4" fill="#2b2b3b"/><circle cx="30.8" cy="16.2" r=".8" fill="#fff"/><circle cx="40.8" cy="16.2" r=".8" fill="#fff"/><path d="M33 21 q2 2 4 0" stroke="#2b2b3b" stroke-width="1.2" fill="none"/>`;
    } else if (sp === 'puffer') {
      body = `<g class="tail"><path d="M14 22 L2 12 Q5 22 2 32 Z" fill="url(#${id}f)" stroke="#23233a" stroke-width="1.2" stroke-linejoin="round"/>${rays('M13 22 L4 15 M13 22 L4 22 M13 22 L4 29', dk)}</g>
        <circle cx="35" cy="22" r="20" fill="url(#${id}b)" stroke="#23233a" stroke-width="1.2" stroke-linejoin="round"/>
        ${[[22, 8], [32, 4], [43, 6], [51, 13], [19, 18], [27, 14], [37, 12], [46, 18], [24, 26]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="${c2}" opacity=".85"/>`).join('')}
        ${[[16, 5], [28, -1], [42, 0], [54, 6], [12, 30], [55, 34]].map(([x, y]) => `<path d="M${x} ${y + 4} l1 -4 l1 4" fill="${dk}"/>`).join('')}
        <ellipse cx="37" cy="31" rx="13" ry="8" fill="#fffbe6" opacity=".85"/>${shine(30, 10, 9, 4)}
        <path class="fin" stroke="#23233a" stroke-width="1" d="M33 24 q-7 2 -9 8 q6 -1 9 -5 Z" fill="url(#${id}f)"/>${eye(46, 15, 6)}<ellipse cx="55" cy="25" rx="2" ry="1.6" fill="${dk}"/>`;
    } else if (sp === 'angel') {
      const st = shade(c2, 0);
      body = `<g class="tail"><path d="M18 22 L4 9 Q8 22 4 35 Z" fill="url(#${id}f)" stroke="#23233a" stroke-width="1.2" stroke-linejoin="round"/>${rays('M17 22 L6 12 M17 22 L6 22 M17 22 L6 32', dk)}</g>
        <path d="M30 4 Q24 -4 18 -4 Q26 2 28 8 Z M30 40 Q22 50 14 50 Q24 44 28 36 Z" fill="url(#${id}f)"/>
        <path d="M32 2 Q42 6 56 21 Q44 38 32 42 Q20 34 18 22 Q20 9 32 2 Z" fill="url(#${id}b)" stroke="#23233a" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M29 4 Q25 22 29 40 M38 5 Q35 22 38 39" stroke="${st}" stroke-width="3.2" fill="none" opacity=".85"/><path d="M46 12 Q44 22 46 31" stroke="${st}" stroke-width="2.2" fill="none" opacity=".7"/>
        ${shine(36, 12, 8, 4)}<path class="fin" stroke="#23233a" stroke-width="1" d="M40 26 q-6 3 -7 9 q5 -2 8 -6 Z" fill="url(#${id}f)"/>${eye(48, 17, 4.4)}<path d="M55 22 q-2 1.4 -4 0" stroke="${dk}" stroke-width="1.1" fill="none"/>`;
    } else if (sp === 'shark') {
      body = `<g class="tail"><path d="M14 22 L0 4 Q6 18 6 22 Q6 28 2 38 Z" fill="${shade(c, -0.15)}" stroke="#23233a" stroke-width="1.2" stroke-linejoin="round"/></g>
        <path d="M30 11 Q34 -2 40 -3 Q38 6 42 12 Z" fill="${shade(c, -0.15)}"/>
        <path d="M10 22 Q26 6 50 10 Q62 14 63 20 Q56 28 46 30 Q28 34 10 24 Z" fill="url(#${id}b)" stroke="#23233a" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M14 24 Q34 33 58 24 Q50 31 40 31 Q24 32 14 25 Z" fill="${c2}" opacity=".95"/>
        <path d="M40 17 v6 M43 16.5 v6 M46 16 v6" stroke="${dk}" stroke-width=".9" opacity=".7"/>${shine(36, 13, 11, 3)}
        <path class="fin" stroke="#23233a" stroke-width="1" d="M36 26 Q30 36 24 39 Q34 36 42 28 Z" fill="${shade(c, -0.1)}"/>${eye(52, 15, 3.8)}<path d="M60 23 q-5 3 -10 1" stroke="${dk}" stroke-width="1.2" fill="none"/><ellipse cx="51" cy="22" rx="2.2" ry="1.2" fill="#ffb3c1" opacity=".8"/>`;
    } else {
      // 一般魚形：金魚、小丑魚、倒吊、彩虹魚
      const tailCol = sp === 'tang' ? c2 : null;
      const tail = sp === 'gold'
        ? `<g class="tail"><path d="M16 22 Q4 4 -2 6 Q6 14 4 22 Q6 30 -2 40 Q4 40 16 22 Z" fill="url(#${id}f)" stroke="#23233a" stroke-width="1.2" stroke-linejoin="round"/>${rays('M15 22 Q6 12 0 8 M15 22 Q6 22 2 22 M15 22 Q6 32 0 37', dk)}</g>`
        : `<g class="tail"><path d="M15 22 L2 8 Q6 22 2 36 Z" fill="${tailCol || `url(#${id}f)`}" stroke="#23233a" stroke-width="1.2" stroke-linejoin="round"/>${rays('M14 22 L4 12 M14 22 L4 22 M14 22 L4 32', tailCol ? shade(tailCol, -0.3) : dk)}</g>`;
      const dorsal = sp === 'gold' ? `<path d="M26 9 Q32 -4 44 4 Q38 6 40 10 Z" fill="url(#${id}f)" stroke="#23233a" stroke-width="1.2" stroke-linejoin="round"/>`
        : `<path d="M24 10 Q34 1 46 8 L44 11 Q34 7 26 12 Z" fill="${sp === 'clown' ? c : `url(#${id}f)`}" stroke="#23233a" stroke-width="1.2" stroke-linejoin="round"/>`;
      const anal = `<path d="M28 33 Q34 41 42 34 Z" fill="${sp === 'clown' ? c : `url(#${id}f)`}" stroke="#23233a" stroke-width="1.2" stroke-linejoin="round"/>`;
      const shape = 'M13 22 C16 8 40 4 54 13 C60 17 60 27 54 31 C40 40 16 36 13 22 Z';
      let mark = '';
      if (sp === 'clown') mark = `<g stroke="#1b1b2f" stroke-width="1"><path d="M23 9 Q19 22 23 35 L29 36 Q25 22 29 8 Z" fill="${c2}"/><path d="M38 6 Q34 22 38 38 L44 36 Q41 22 44 8 Z" fill="${c2}"/><path d="M15 17 Q14 22 15 27 L18 28 Q17 22 18 16 Z" fill="${c2}"/></g>`;
      else if (sp === 'tang') mark = `<path d="M20 16 Q30 6 46 12 Q38 13 32 18 Q38 20 46 26 Q30 24 22 20 Z" fill="#14213d" opacity=".9"/>`;
      else if (sp === 'rainbow') mark = `<path d="M16 15 Q34 7 54 15" stroke="#ffe066" stroke-width="3.2" fill="none" opacity=".9"/><path d="M14 22 Q34 15 57 22" stroke="${c2}" stroke-width="3.2" fill="none" opacity=".9"/><path d="M16 29 Q34 28 53 29" stroke="#b5e48c" stroke-width="3" fill="none" opacity=".9"/>
        ${[[24, 12], [36, 9], [46, 13], [28, 25], [42, 27]].map(([x, y]) => `<path d="M${x} ${y - 2} l.7 2 l2 .7 l-2 .7 l-.7 2 l-.7 -2 l-2 -.7 l2 -.7 Z" fill="#fff" opacity=".9"/>`).join('')}`;
      else if (sp === 'gold' && c2 !== '#ffd166') mark = `<path d="M24 10 Q30 14 28 22 Q22 26 18 20 Q18 13 24 10 Z M40 24 Q46 22 50 28 Q44 33 38 31 Z" fill="${c2}" opacity=".9"/>`;
      const scales = [[28, 18], [34, 15], [40, 17], [31, 25], [37, 23], [43, 25]].map(([x, y]) => `<path d="M${x} ${y} q2 2 0 4" stroke="#fff" stroke-width=".7" fill="none" opacity=".25"/>`).join('');
      body = `${tail}${dorsal}${anal}<path d="${shape}" fill="url(#${id}b)" stroke="#23233a" stroke-width="1.2" stroke-linejoin="round"/>${mark}${sp === 'clown' || sp === 'tang' ? '' : scales}
        <path d="M47 13 Q44 22 47 30" stroke="${dk}" stroke-width="1" fill="none" opacity=".45"/>${shine(36, 12, 12, 3.6)}
        <path class="fin" stroke="#23233a" stroke-width="1" d="M41 24 q-7 2 -9 8 q6 0 10 -5 Z" fill="url(#${id}f)"/>${eye(49, 17, 4.6)}<ellipse cx="50" cy="25" rx="2.4" ry="1.3" fill="#ff8fab" opacity=".7"/><path d="M57 24 q-2.5 1.6 -5 0" stroke="${dk}" stroke-width="1.2" fill="none"/>`;
    }
    return `<svg class="fsh" viewBox="0 -4 64 52" width="${w}" height="${h}" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`;
  }
  // 靈魚池背景：只有光束、亮光和愛心泡泡（石頭、蘑菇、水晶這些要在商店買）
  const SCENE_BG = `<svg class="fk-scene-bg" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="scRay" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".4"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <radialGradient id="scGlow" cx=".35" cy=".3" r=".55"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    <rect width="400" height="300" fill="url(#scGlow)"/>
    <g class="sc-rays">${[[250, 22], [295, 30], [345, 20], [385, 26]].map(([x, w]) => `<path d="M${x} 0 L${x + w} 0 L${x - 140 + w * 1.6} 300 L${x - 160} 300 Z" fill="url(#scRay)"/>`).join('')}</g></svg>
    <div class="fk-amb">${'<i>♡</i>'.repeat(8)}</div>`;
  // 進化過的魚頭上戴小皇冠
  const CROWN = '<svg class="fk-crown" viewBox="0 0 20 14" width="18" height="13" aria-hidden="true"><path d="M2 12 L1 3 L6 7 L10 1 L14 7 L19 3 L18 12 Z" fill="#ffd43b" stroke="#23233a" stroke-width="1.2" stroke-linejoin="round"/><circle cx="10" cy="8" r="1.6" fill="#ff5fa2"/></svg>';
  // 裝飾的圖
  function decorSvg(id, w = 70) {
    const O = 'stroke="#23233a" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';
    const hl = d => `<path d="${d}" stroke="#fff" stroke-width="2.2" fill="none" opacity=".6" stroke-linecap="round"/>`;
    const br = (d, col, wd) => `<path d="${d}" stroke="#23233a" stroke-width="${wd + 3}" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="${col}" stroke-width="${wd}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    const art = {
      weed: `<path d="M16 60 C8 44 26 32 16 6 C30 28 22 44 24 60 Z" fill="#4cbf5a" ${O}/><path d="M28 60 C24 42 40 30 36 12 C48 32 36 46 38 60 Z" fill="#3aa64a" ${O}/><path d="M38 60 C36 50 48 42 48 30 C54 44 46 52 46 60 Z" fill="#62cf6e" ${O}/>`,
      shell: `<path d="M8 56 Q30 8 52 56 Q30 62 8 56 Z" fill="#ffb3cf" ${O}/><path d="M30 57 L30 22 M20 56 L25 26 M40 56 L35 26 M13 52 L20 34 M47 52 L40 34" stroke="#e8659a" stroke-width="2" fill="none"/>${hl('M18 40 Q22 28 28 24')}`,
      coral: br('M30 60 L30 34 M30 44 L19 32 L17 20 M30 38 L42 26 L44 14 M19 32 L11 27 M42 26 L51 23', '#ff7aa2', 6),
      coral2: br('M30 60 L30 36 M30 46 L18 36 L14 24 M30 40 L40 30 L46 18 M18 36 L12 34 M14 24 L10 16 M14 24 L20 16 M46 18 L42 10 M46 18 L52 12', '#ffb703', 5),
      diver: `<circle cx="30" cy="22" r="13" fill="#ffd43b" ${O}/><circle cx="30" cy="22" r="7.5" fill="#a5d8ff" ${O}/>${hl('M26 18 q2 -3 5 -3')}<rect x="19" y="35" width="22" height="19" rx="5" fill="#ffd43b" ${O}/><rect x="21" y="54" width="7" height="6" rx="2" fill="#495057" ${O}/><rect x="32" y="54" width="7" height="6" rx="2" fill="#495057" ${O}/>`,
      castle: `<rect x="11" y="26" width="38" height="34" fill="#c3c8d4" ${O}/><path d="M5 60 V14 h3 v-5 h4 v5 h2 v-5 h4 v51 Z M42 60 V14 h3 v-5 h4 v5 h2 v-5 h4 v51 Z" fill="#dfe3ea" ${O}/><path d="M23 60 v-13 a7 7 0 0 1 14 0 v13 Z" fill="#4a4e69" ${O}/><path d="M48 9 v-9 l9 3.5 l-9 3.5" fill="#ff6b6b" ${O}/>${hl('M9 20 v14')}`,
      chest: `<rect x="8" y="32" width="44" height="26" rx="4" fill="#b5652f" ${O}/><path d="M8 33 Q30 12 52 33 Z" fill="#d98142" class="lid" ${O}/><rect x="8" y="39" width="44" height="5" fill="#ffd43b" ${O}/><rect x="26" y="37" width="8" height="11" rx="2" fill="#ffd43b" ${O}/>${hl('M14 30 Q22 22 30 21')}`,
      ship: `<path d="M3 44 L57 39 L50 59 L10 59 Z" fill="#8a5a3b" ${O}/><path d="M29 40 L31 7" stroke="#23233a" stroke-width="4.5"/><path d="M29 40 L31 7" stroke="#6b4226" stroke-width="2.5"/><path d="M31 9 L48 22 L31 30 Z" fill="#f1f3f5" ${O}/><circle cx="18" cy="50" r="3.2" fill="#3d2b1f" ${O}/><circle cx="33" cy="50" r="3.2" fill="#3d2b1f" ${O}/>`,
      rock: `<path d="M4 60 L6 44 L16 32 L30 28 L44 32 L54 42 L57 60 Z" fill="#c5c9d3" ${O}/><path d="M20 40 Q28 34 38 36" stroke="#fff" stroke-width="2.4" fill="none" opacity=".7" stroke-linecap="round"/><path d="M40 52 L48 48" stroke="#8e94a3" stroke-width="2" stroke-linecap="round"/>`,
      mush: `<path d="M25 60 Q26 46 27 40 L34 40 Q35 50 36 60 Z" fill="#f3ead9" ${O}/><path d="M6 42 Q30 4 54 42 Q30 48 6 42 Z" fill="#e8505b" ${O}/><circle cx="20" cy="30" r="4" fill="#fff"/><circle cx="34" cy="22" r="3.2" fill="#fff"/><circle cx="43" cy="33" r="2.6" fill="#fff"/>`,
      mush2: `<path d="M26 60 Q27 48 28 42 L33 42 Q34 52 35 60 Z" fill="#e8dcf5" ${O}/><path d="M8 44 Q30 10 52 44 Q30 49 8 44 Z" fill="#7b5cff" ${O}/><circle cx="22" cy="32" r="3.4" fill="#fff" opacity=".9"/><circle cx="36" cy="26" r="2.6" fill="#fff" opacity=".9"/><circle cx="42" cy="36" r="2" fill="#fff" opacity=".9"/>`,
      crystal: `<path d="M10 60 L12 38 L17 32 L22 38 L22 60 Z" fill="#ff7eb6" ${O}/><path d="M20 60 L22 22 L30 12 L38 22 L38 60 Z" fill="#ff5fa2" ${O}/><path d="M36 60 L40 34 L46 28 L51 36 L48 60 Z" fill="#ff8fc4" ${O}/>${hl('M26 24 L26 52')}${hl('M15 40 L15 54')}`,
      anemone: `<g class="sc-sway">${br('M30 52 q-10 -6 -16 -20 M30 52 q-6 -10 -8 -26 M30 52 q0 -12 0 -28 M30 52 q6 -10 8 -26 M30 52 q10 -6 16 -20', '#ff9ecf', 4)}</g><ellipse cx="30" cy="55" rx="13" ry="5.5" fill="#d9669f" ${O}/>`,
    }[id];
    return `<svg viewBox="0 0 60 62" width="${w}" height="${Math.round(w * 62 / 60)}" aria-hidden="true">${art}</svg>`;
  }

  const ageTxt = f => `${f.g < 3 ? `${STAGES[f.g]} ${Math.min(growDays(f.g), Math.floor(f.st || 0))}/${growDays(f.g)}天` : f.e < 2 ? (f.e && f.ad >= EVO_DAYS[1] ? '✨ 靈氣已滿・缺契機' : `${f.e ? '👑 ' + EVO[f.sp][0] : '成魚'}・靈氣 ${Math.min(99, Math.floor((f.ad || 0) / evoDays(f) * 100))}%`) : `👑 ${EVO[f.sp][1]}`}`;
  /* ---------------- 清道夫（PLC1_20261231 使用者）：養大後在水底慢慢亂游，碰到寶物就收進儲物袋，一隻一天最多 7 顆，收滿就吸在玻璃上打瞌睡 ----------------
     不佔魚的位置，最多 3 隻；55 萬，養了彩虹魚才買得到。存在 T.pl（跟 T.fish 分開，舊版網頁讀到也不會壞）：每隻多一格 k＝收過哪幾種寶石（背上鑲的）。
     T.plc = { d: 台灣日期, 每隻的 u: 今天收了幾顆 }：換裝置會加起來（sync.js RULE）。 */
  const PL_MAX = 3, PL_DAY = 7;
  const PL_GEM = { clown: ['#ff6f7f', 244, 202, 1], tang: ['#4d8dff', 282, 176, 1.15], gold: ['#ffc02e', 296, 218, 1], jelly: ['#b06bff', 328, 180, 1.3], angel: ['#e8f4ff', 348, 222, 1], puffer: ['#ff9a3c', 312, 100, 1.05] };
  let plSaw = {};   // 這台存檔裡看到的今天數量（別的分頁也會收）
  const plCnt = f => { const d = twDay(), s = plSaw.d === d ? +plSaw[f.u] || 0 : 0; return Math.max(s, T.plc && T.plc.d === d ? +T.plc[f.u] || 0 : 0); };
  const plHungry = f => hp(f) <= 0.25;
  const plState = f => !hp(f) ? 'down' : plHungry(f) ? 'hungry' : f.g < 3 ? 'young' : plCnt(f) >= PL_DAY ? 'nap' : 'work';
  const plLab = f => ({ down: '餓到游不動了', hungry: '肚子餓，先餵我', young: '長大後會收寶石', nap: `今天收滿 ${PL_DAY} 顆 💤`, work: `今天收了 ${plCnt(f)}/${PL_DAY} 顆` })[plState(f)];
  const PL_D = `<linearGradient id="plcG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f4a3a"/><stop offset=".35" stop-color="#2a8a69"/><stop offset=".6" stop-color="#1f6b52"/><stop offset="1" stop-color="#c9f0cf"/></linearGradient><linearGradient id="plcA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#f5c542"/><stop offset="1" stop-color="#c98a12"/></linearGradient>`;
  function plSvg(k, w) {
    k = k || {}; const got = Object.keys(PL_GEM).filter(s => k[s]), A = 'stroke="url(#plcA)" stroke-linejoin="round"';
    const gem = s => { const [c, x, y, z] = PL_GEM[s]; return `<g transform="translate(${x} ${y}) scale(${z})"><path d="M-12 -3L-6 -11H6L12 -3L0 12Z" fill="${c}"/><path d="M-12 -3H12M-6 -11L0 12L6 -11" fill="none" stroke="#fff" stroke-width="1.4" opacity=".8"/></g>`; };
    const star = [[232, 130, 1, 1.8], [350, 78, 1.3, 2.2], [160, 176, 1, 2.6], [400, 284, 1, 1.5]].slice(0, got.length ? 1 + Math.ceil(got.length / 2) : 0)
      .map(([x, y, z, d]) => `<g transform="translate(${x} ${y}) scale(${z})"><path class="pl-st" style="animation-duration:${d}s" d="M0 -13Q2 -2 13 0Q2 2 0 13Q-2 2 -13 0Q-2 -2 0 -13Z" fill="#fffbe0"/></g>`).join('');
    return `<svg class="pl-svg${got.length === 6 ? ' all' : ''}" viewBox="90 52 462 258" width="${w}" height="${Math.round(w * 0.558)}" aria-hidden="true"><defs>${PL_D}</defs>
      <path class="pl-tail" d="M206 212Q150 140 116 150Q104 158 126 190Q96 206 104 222Q116 232 132 228Q118 262 134 268Q164 268 210 224Z" fill="#2a8a69" stroke-width="8" ${A}/>
      <path d="M268 140Q262 74 318 66Q344 92 366 124Z" fill="#2a8a69" stroke-width="8" ${A}/>
      <path d="M190 215C220 120 380 104 450 130C500 148 512 184 506 212C498 262 440 284 370 284C290 284 220 262 190 215Z" fill="url(#plcG)" stroke="#0c3127" stroke-width="5"/>
      <ellipse class="pl-belly" cx="352" cy="262" rx="104" ry="40" fill="#c9f0cf" stroke="#0c3127" stroke-width="5"/>
      <path d="M226 182Q300 124 384 132" fill="none" stroke="#d8ffe9" stroke-width="6" stroke-linecap="round" opacity=".55"/>
      <path d="M214 226Q290 262 380 252" fill="none" stroke="url(#plcA)" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 11"/>
      <g stroke-width="3.5" ${A}>${got.map(gem).join('')}</g>
      <path d="M496 176Q518 178 536 160V250Q518 234 496 236Q506 206 496 176Z" fill="#f2a99b" stroke="#0c3127" stroke-width="5" stroke-linejoin="round"/>
      <ellipse class="pl-lip" cx="537" cy="205" rx="8" ry="48" fill="#f7c3b6" stroke-width="5" ${A}/>
      <path d="M372 238Q340 256 336 298Q378 302 406 256Z" fill="#2a8a69" stroke-width="7" ${A}/><ellipse cx="446" cy="216" rx="18" ry="10" fill="#ff9f9a" opacity=".85"/>
      <g stroke="#0c3127" stroke-width="5" fill="#fff"><circle cx="468" cy="118" r="29"/><circle cx="410" cy="110" r="34"/></g>
      <g class="pl-eye"><g fill="#15241f"><circle cx="475" cy="122" r="18"/><circle cx="419" cy="115" r="22"/></g><g fill="#fff"><circle cx="482" cy="114" r="6.5"/><circle cx="428" cy="106" r="8"/><circle cx="412" cy="125" r="4"/></g></g>
      <g class="pl-shut" stroke="#0c3127" stroke-width="5" fill="#2a8a69"><circle cx="468" cy="118" r="29"/><circle cx="410" cy="110" r="34"/><path d="M448 124Q468 138 488 124M386 117Q410 134 434 117" fill="none" stroke-linecap="round"/></g>
      ${star}</svg>`;
  }
  const plW = f => Math.round(Math.min(innerWidth * 0.36, 76 * 2 * (innerWidth >= 900 ? 1.35 : 1) * SCALE[f.g] * EVO_SCALE[f.e]) * FISH_K);
  const plHtml = () => T.pl.map((f, i) => `<div class="fk-pl s-${plState(f)} evo${f.e}" data-pl="${i}"><div class="fk-hp"><i style="width:${Math.round(full(f) * 100)}%"></i></div>
        <div class="fk-age">${ageTxt(f)}</div><div class="fk-drop pl-lab">${plLab(f)}</div>
        <div class="fk-body">${f.e ? CROWN : ''}<span class="pl-in">${plSvg(f.k, plW(f))}</span></div></div>`).join('');
  function plCss() {
    if (document.getElementById('fkPlCss')) return;
    const st = document.createElement('style'); st.id = 'fkPlCss';
    st.textContent = `.fk-pl{position:absolute;left:0;top:0;z-index:2;cursor:pointer;will-change:transform}.fk-pl .fk-body{position:relative}.fk-pl .pl-in,.pl-svg{display:block}
.pl-tail{transform-box:fill-box;transform-origin:100% 60%;animation:plTail 1.6s ease-in-out infinite}.pl-lip{transform-box:fill-box;transform-origin:center;animation:plLip 1.4s ease-in-out infinite}
.pl-st{animation:plSt 2s ease-in-out infinite}.pl-svg.all{filter:drop-shadow(0 0 5px rgba(255,236,150,.95))}.pl-shut,.pl-belly{display:none}.s-nap .pl-shut,.s-nap .pl-belly{display:inline}.s-nap .pl-eye{display:none}
.s-nap .pl-in{animation:plNap 3.4s ease-in-out infinite}.s-nap .pl-tail{animation-duration:4s}.s-down .fk-body{filter:grayscale(.8) brightness(.9);transform:rotate(180deg)!important}.fk-pl .pl-in.yay{animation:plYay .7s ease-out}
.fk-pl.evo1 .pl-svg:not(.all){filter:drop-shadow(0 0 5px rgba(255,222,110,.95))}.fk-pl.evo2 .pl-svg{filter:drop-shadow(0 0 3px rgba(255,225,110,.9)) drop-shadow(0 0 9px rgba(255,212,60,1))}.fk-pl .fk-crown{left:66%;top:-9px}.fk-pl.evo1 .fk-body,.fk-pl.evo2 .fk-body{margin-top:10px}.g-item .pl-svg *{animation:none}
@keyframes plTail{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}@keyframes plLip{50%{transform:scaleY(.88)}}@keyframes plSt{0%,100%{opacity:.1}50%{opacity:1}}
@keyframes plNap{50%{transform:scale(1.03,1.07)}}@keyframes plYay{30%{transform:translateY(-12px) rotate(-10deg)}60%{transform:translateY(-3px) rotate(8deg)}80%{transform:translateY(-7px)}}`;
    document.head.appendChild(st);
  }
  const plPos = {};   // 重畫靈魚池時留在原來的地方
  function plInit(tank) {
    tank._pl = $$('.fk-pl', tank).map((el, i) => {
      const f = T.pl[+el.dataset.pl], o = { el, f, i, w: el.offsetWidth, h: el.offsetHeight, b: el.querySelector('.fk-body'), dir: Math.random() < 0.5 ? 1 : -1, cd: 0, wait: 0, zz: 0, st: '' };
      const p = plPos[f.u]; o.face = o.dir;
      if (p) { [o.x, o.y, o.dir, o.face] = p; } else { o.x = 10 + Math.random() * Math.max(1, tank.clientWidth - o.w - 20); o.y = tank.clientHeight - o.h - 14 - Math.random() * 40; }
      plGo(tank, o); return o;
    });
  }
  // 下一個要去的地方：水底一條帶子裡亂選，不看寶石在哪裡（使用者「隨機」）；還小的有時候去玻璃上吃藻類
  function plGo(tank, o) {
    const W = tank.clientWidth, H = tank.clientHeight, low = H - o.h - 14;
    o.wall = o.f.g < 3 && Math.random() < 0.3 ? (Math.random() < 0.5 ? 1 : -1) : 0;
    o.tx = o.wall ? (o.wall > 0 ? W - o.w + 2 : -2) : 4 + Math.random() * Math.max(1, W - o.w - 8);
    o.ty = low - Math.random() * Math.min(110, H * 0.16);
  }
  function plStep(tank, now) {
    const L = tank._pl || []; if (!L.length) return;
    const W = tank.clientWidth, H = tank.clientHeight, dt = Math.min(3, (now - (tank._plT || now)) / 16.7); tank._plT = now;
    for (const o of L) {
      const f = o.f, low = H - o.h - 14;
      if (!o.chk || now - o.chk > 1000) {   // 每秒看一次：餓了、收滿、過了午夜
        o.chk = now; const s = plState(f), lab = o.el.querySelector('.pl-lab'), t = plLab(f);
        if (s !== o.st) { if (o.st) { o.wait = 0; plGo(tank, o); } o.st = s; o.el.className = `fk-pl s-${s} evo${f.e}`; }
        if (lab.dataset.t !== t) { lab.dataset.t = t; lab.textContent = t; }
      }
      if (o.st === 'nap') { o.wall = o.i % 2 ? -1 : 1; o.tx = o.wall > 0 ? W - o.w + 2 : -2; o.ty = Math.max(90, Math.min(low, H * (o.i === 2 ? 0.27 : 0.68) - o.h / 2)); }
      if (o.st === 'down') o.y += (low + 6 - o.y) * 0.03 * dt;
      else if (o.wait > now) { /* 停一下 */ }
      else {
        o.tx = Math.max(-2, Math.min(W - o.w + 2, o.tx)); o.ty = Math.max(0, Math.min(low + 6, o.ty));   // 手機轉向、畫面變矮：目標跟著移進來
        const dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx, dy), v = 0.42 * dt * (f.e ? 1.2 : 1) * (o.st === 'nap' ? 1.8 : o.st === 'hungry' ? 0.5 : 1);
        if (d <= v + 0.5) {
          o.x = o.tx; o.y = o.ty;
          if (o.wall) o.dir = o.wall;
          if (o.st === 'nap') { if (now > o.zz) { o.zz = now + 3600; fx(o.x + o.w * (o.wall > 0 ? 0.6 : 0.3), o.y + 10, ['💤']); } }
          else if (!o.wall) { o.wait = now + 300 + Math.random() * 1500; plGo(tank, o); }
          else if (!o.next) { o.wait = now + 5000; o.next = 1; }   // 在玻璃上停 5 秒
        } else { o.x += dx / d * v; o.y += dy / d * v; if (Math.abs(dx) > 2) o.dir = dx > 0 ? 1 : -1; }
      }
      if (o.next && o.wait <= now) { o.next = 0; plGo(tank, o); }
      o.x = Math.max(-2, Math.min(W - o.w + 2, o.x)); o.y = Math.max(0, Math.min(low + 6, o.y));
      o.face += (o.dir - o.face) * Math.min(1, 0.08 * dt);
      o.el.style.transform = `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px)`;
      if (o.st !== 'down') o.b.style.transform = `perspective(500px) rotateY(${((1 - o.face) * 90).toFixed(1)}deg)`;
      plPos[f.u] = [o.x, o.y, o.dir, o.face];
      if (o.st === 'work' && now > o.cd) {   // 身體真的碰到才收，一次一顆
        const l = o.x + o.w * 0.08, r = o.x + o.w * 0.92, t = o.y + o.b.offsetTop + o.b.offsetHeight * 0.2, b = o.y + o.h;
        for (const g of $$('.fk-gem', tank)) {
          if (g.classList.contains('new') && now - (tank._plT0 = tank._plT0 || now) < 1300) continue;   // 還在往下掉
          const x = g.offsetLeft + 8, y = g.offsetTop + 8, s = 24;
          if (x + s > l && x < r && y + s > t && y < b) { o.cd = now + 1400; plEat(tank, o, g); break; }
        }
      }
    }
  }
  function plEat(tank, o, el) {
    const f = o.f, d = twDay(), g = T.floor.find(z => z.id === +el.dataset.id); if (!g) return;
    let D = null; try { D = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* */ }
    if (D && Array.isArray(D.floor) && !D.floor.some(z => z.id === g.id)) { el.remove(); return; }   // 別的分頁已經收走了：不再算一次
    if (D && D.plc && D.plc.d === d) plSaw = { ...D.plc };
    if (plCnt(f) >= PL_DAY) { o.chk = 0; return; }
    T.plc = { ...(T.plc && T.plc.d === d ? T.plc : {}), d }; T.plc[f.u] = (+T.plc[f.u] || 0) + 1;
    if (plSaw.d === d) plSaw[f.u] = (+plSaw[f.u] || 0) + 1;
    const fresh = PL_GEM[g.sp] && !(f.k && f.k[g.sp]); if (fresh) f.k = { ...(f.k || {}), [g.sp]: 1 };
    pickGem(el, true);
    const box = o.el.querySelector('.pl-in');
    if (fresh) box.innerHTML = plSvg(f.k, plW(f));
    box.classList.remove('yay'); void box.offsetWidth; box.classList.add('yay'); setTimeout(() => box.classList.remove('yay'), 750);
    fx(o.x + o.w * 0.45, o.y, fresh ? ['✨', '💖', '✨'] : ['💖']);
    if (canHear()) tone2([[1319, 0, 0.09], [1760, 0.08, 0.09], [2217, 0.16, 0.1], [2637, 0.24, 0.35], [3520, 0.3, 0.3]]);
    const n = plCnt(f), all = Object.keys(PL_GEM).every(s => f.k && f.k[s]);
    if (fresh && all) toast('💎 清道夫收齊六種寶石，全身珠光寶氣！', 2600);
    else if (fresh) say(o.x + o.w / 2, o.y, `背上多了${GEM[g.sp][0]}！`);   // 用泡泡說，不用下面的提示框（會擋住水底）
    else if (n >= PL_DAY) say(o.x + o.w / 2, o.y, '吃飽了，去睡一下～');
    o.chk = 0;
  }
  function plPoke(tank, i) {
    const o = (tank._pl || [])[i]; if (!o) return; const s = plState(o.f), x = o.x + o.w / 2, y = o.y;
    say(x, y, { down: '好餓…動不了…', hungry: '肚子好餓～', young: '我還小，先吃藻類～', nap: '吃飽了…呼嚕…', work: '找寶石中～' }[s]);
    fx(x, y, [{ down: '💤', hungry: '🍤', young: '🌿', nap: '💤', work: '✨' }[s]]); blip(s === 'nap' || s === 'down' ? 240 : 620);
  }

  /* ---------------- 我的靈魚池 ---------------- */
  let raf = 0, curBack = null;
  function show(back, noAuto) {
    try { localStorage.setItem('jhvocab-game:evtseen', 'fish1'); } catch (e) { /* */ }   // 進過魚缸：不再跳「魚缸有活動囉」（2026-12-16 使用者）
    curBack = back;
    const afFed = noAuto ? null : autoTick();   // 自動餵食器：剛打開時先把該餵的餵掉
    const col = CL[T.color] || COLORS[0];
    const fishHtml = T.fish.map((f, i) => `<div class="fk-fish ${hp(f) ? '' : 'down'} evo${f.e} ${f.sp === 'jelly' && T.color === 'night' ? 'nightglow' : ''}" data-i="${i}">
        <div class="fk-hp"><i style="width:${Math.round(full(f) * 100)}%"></i></div>
        <div class="fk-age">${ageTxt(f)}</div>
        <div class="fk-drop">吐 ${dropIcons(f.sp)}${f.g >= 3 ? ` <span class="fk-dc">再 ${DROP_DAYS - (f.dc || 0)} 天產寶</span>` : ''}</div>
        <div class="fk-body">${f.e ? CROWN : ''}${fishSvg(f.sp, Math.round(Math.min(innerWidth * 0.36, (f.sp === 'shark' || f.sp === 'rainbow' ? 84 : 68) * 2 * (innerWidth >= 900 ? 1.35 : 1) * SCALE[f.g] * EVO_SCALE[f.e]) * FISH_K), f.col)}</div></div>`).join('');
    const gemHtml = T.floor.map(g => `<div class="fk-gem ${g.n ? 'new' : ''}" data-id="${g.id}" style="left:${g.x}%">${g.k ? dropIcon(g, 24) : gemSvg(g.sp)}</div>`).join('');
    // 裝飾的位置：玩家拖過就用存下來的位置（left %、離缸底的高度 %），沒拖過就自動排開
    const decorHtml = T.decor.map((d, i) => { const p = T.dpos[d] || { x: 4 + (i * 13) % 86, y: 0 };
      return `<div class="fk-decor d-${d}" data-d="${d}" style="left:${p.x}%;bottom:calc(22px + ${p.y}%)"><span class="fk-dz" style="${dzStyle(d)}">${decorSvg(d, d === 'ship' || d === 'castle' ? 92 : 64)}</span></div>`; }).join('');
    const canEdit = T.up.includes('resize') || T.up.includes('paint');
    const h = hungry();
    screen(`<div class="fk-full">
      <div class="fk-tank ${T.up.includes('light') ? 'light' : ''}" id="fkTank" style="--wa:${col.a};--wb:${col.b}">
        <div class="fk-rays"></div>
        ${SCENE_BG}
        ${decorHtml}
        ${gemHtml}
        ${fishHtml}
        ${plHtml()}
        ${T.up.includes('bubbles') ? '<div class="fk-machine"></div>' : ''}
        ${afOn() ? FEEDER : ''}
        ${hgOn() ? `<div class="fk-hgfx" aria-hidden="true"><i></i><i></i><i></i></div><button class="fk-hgt" id="fkHgT" type="button">${hgBadge()}</button>` : ''}
        <div class="fk-sand"></div>
        <div id="fkFx"></div>
        ${allF().length ? '' : '<div class="fk-empty">靈魚池還是空的～<br>去「靈魚池商店」買第一條魚吧！</div>'}
        ${EVENTS.length ? '<button class="fk-event" id="fkEvent" aria-label="活動">🎉<span>活動</span></button>' : ''}
      </div>
      <div class="fk-bar">
        <button class="fk-mini fk-back" id="gBack">${window.RET_LABEL || '← 返回'}</button>
        <span class="fk-sp"><span class="fk-gems" id="fkGems">${gemBar()}</span></span>
        <span class="fk-btns"><!-- TANKBAR20261227 放不下時整排換到下一行 -->
        <button class="fk-mini ${h ? 'glow' : ''}" id="fkFeed" ${allF().length ? '' : 'disabled'}>${freeFeed() ? '🎁 免費餵魚' : '🍤 餵魚 ' + T.food}</button>
        ${T.spring ? `<button class="fk-mini" id="fkSpring" ${T.fish.length ? '' : 'disabled'}>💧 靈泉 ${T.spring}</button>` : ''}
        ${hgLeft() > 0 ? `<button class="fk-mini fk-hgb" id="fkHg" ${T.fish.length ? '' : 'disabled'}>⌛ 撒一份光陰沙（${hgLeft()}）</button>` : ''}
        ${canEdit ? '<button class="fk-mini" id="fkEdit">🛠️ 布置</button>' : ''}
        <button class="fk-mini" id="fkBox">📦 收納 ${T.box.length}</button>
        <button class="fk-mini" id="fkShop">🛒 商店</button>
        </span>
      </div>
      <div class="fk-edit" id="fkEditBox" hidden></div>
    </div>`, { crumb: '我的靈魚池' });
    $('#gBack').onclick = () => { stop(); stopMusic(); back(); };
    $('#fkShop').onclick = () => { stop(); stopMusic(); showShop(() => show(back)); };
    const ev = document.getElementById('fkEvent'); if (ev) ev.onclick = showEvents;
    $('#fkFeed').onclick = e => { if (/免費|Free/.test(e.currentTarget.textContent) && !freeFeed()) { e.currentTarget.textContent = '🍤 餵魚 ' + T.food; return; } feed(); };   // 過了午夜：免費的沒了，先換回平常的字，不直接扣飼料
    $('#fkBox').onclick = () => showBox();
    const spb = document.getElementById('fkSpring'); if (spb) spb.onclick = useSpring;
    const hgb = document.getElementById('fkHg'); if (hgb) hgb.onclick = useHg;
    const hgt = document.getElementById('fkHgT'); if (hgt) hgt.onclick = () => { const e = hgEnds(); if (e.length) toast(`⌛ 光陰沙加速中：${e.length} 份一起，魚長大 ×${hgSum(e.length)}。${e.length > 1 ? '每份還有 ' + e.map(hgLeftTxt).join('、') : '還有 ' + hgLeftTxt(e[0])}。每份對每條魚算一次`, 4200); };
    hgCss(); hgWatch(); plCss();
    if (+T.cp > 0 && !music) { const c = T.cp; setTimeout(() => {   // 上次音樂會沒放完就關掉了：補吐一次（別的分頁已經吐過就不再吐）
      if (T.cp !== c || music || !document.getElementById('fkTank')) return;
      let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* */ }
      if (d && d.cp !== c) { T.cp = d.cp || 0; return; }
      partyDrop(true);
    }, Math.min(26000, Math.max(900, 26000 - (Date.now() - c)))); }
    $$('.fk-fish').forEach(el => el.addEventListener('pointerdown', e => { e.preventDefault(); poke(+el.dataset.i, el); }));
    $$('.fk-decor').forEach(el => dragDecor(el));
    $$('.fk-pl').forEach(el => el.addEventListener('pointerdown', e => { e.preventDefault(); plPoke($('#fkTank'), +el.dataset.pl); }));
    const eb = document.getElementById('fkEdit');
    if (eb) eb.onclick = () => { editOn = !editOn; editSel = null; $('#fkTank').classList.toggle('editing', editOn); eb.classList.toggle('glow', editOn); paintEdit(); };
    editOn = false; editSel = null;
    $$('.fk-gem').forEach(el => el.addEventListener('pointerdown', e => { e.stopPropagation(); pickGem(el); }));
    if (T.floor.some(g => g.n)) { T.floor.forEach(g => delete g.n); save(); }
    swim();
    const fdb = document.getElementById('fkFeeder'); if (fdb) fdb.onclick = feederTip;
    // 今日複習全部完成（清心印，2026-12-21）：之後第一次打開靈魚池，出現彩虹、魚跳起來慶祝（只播一次）
    try { const qp = localStorage.getItem('jhvocab-game:qxparty'), td = twDay(), done = dayDone(), first = done && T.fr !== td;
      if (first) { T.fr = td; save(); if (qp === td) localStorage.setItem('jhvocab-game:qxseen', td); setTimeout(() => qxParty(!T.fish.length ? '🌈 今天的進度完成了！' : !freeFeed() ? '🌈 今天的進度完成了！魚兒們為你慶祝！' : canEat() ? '🌈 今天的進度完成了！送你免費餵魚一次' : '🌈 今天的進度完成了！魚還很飽，免費餵魚一次先幫你留到今天結束'), 600); }
      if (freeFeed() && canEat()) { const tk = document.getElementById('fkTank'); setTimeout(() => { if (tk.isConnected && !editOn && !music && freeFeed() && canEat()) feed(); }, first ? 4200 : 1200); }   // RBF1_20261230
      if (!first && qp && qp === twDay() && localStorage.getItem('jhvocab-game:qxseen') !== qp) { localStorage.setItem('jhvocab-game:qxseen', qp); setTimeout(qxParty, 600); } } catch (e) { /* */ }
    afWatch();
    if (afFed && fdb) { afFed.auto = 1; setTimeout(() => feederPour(afFed), 700); }
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  /* ---------------- 活動（靈魚池右邊中間一閃一閃的按鈕；以後的活動加在 EVENTS 就好）（2026-12-14 使用者） ---------------- */
  const EVENTS = [
    { id: 'music', icon: '🎵', n: '靈魚池音樂會', get d() { return (twDay() <= '2026-12-27' ? '1 張特級活動券（一般活動券不能用），限時到 12/27（日）24:00 也可以用 20,000 金幣（金幣不夠可用靈石付）。' : '1 張特級活動券（一般活動券不能用）。') + '音樂結束，缸裡每條魚都會照自己的機率吐一個寶物！打開你的喇叭，快來參加！一天最多 5 場。'; }, p: 20000, tk2: 1, lim: 5, coinUntil: '2026-12-27', run: () => { const c = T.cp; playMusic(15, () => { if (T.cp === c) partyDrop(); }); } },
    // 自動餵食器（2026-12-21 使用者）：1 張一般活動券，只限今天
    { id: 'autofeed', icon: '🧚', n: '仙級自動餵食器', d: '用 1 張活動券，今天一整天（到 23:59）魚一餓就會自動餵，魚照樣長大。明天就失效，要再用一張。', tkOnly: 1 },
  ];
  const tk = () => (Game.tickets ? Game.tickets() : 0);
  // 每天場數上限（MCLIM20261225 使用者「靈魚池演唱會 一天限五次」）：T.mc = {d: 台灣日期, n: 今天開了幾場}，換裝置也一起算（sync.js mergeTank 同一天取大的）
  const evUsed = e => (e.lim && T.mc && T.mc.d === twDay() ? +T.mc.n || 0 : 0);
  const evFull = e => !!e.lim && evUsed(e) >= e.lim;
  const evCount = e => { if (!e.lim) return; const d = twDay(); T.mc = { d, n: (T.mc && T.mc.d === d ? +T.mc.n || 0 : 0) + 1 }; if (+T.cp > 0) partyDrop(true); T.cp = Date.now(); save(); };   // 上一場還沒放完就再開：先把上一場的吐出來。 T.cp（HGSTACK20261226）：音樂還沒放完就關掉網頁，下次打開靈魚池補吐
  const evNoFish = e => e.lim && !T.fish.some(f => hp(f) > 0);   // 沒有魚、或全部餓到躺平：開了也不會吐寶物，不收券
  const evFullMsg = e => `今天的 ${e.lim} 場「${e.n}」都開過了，明天再來！`;
  // 金幣參加限時（使用者 12-25「限時到周日 周一開始這個活動就不能用錢換了」）：coinUntil 那天（台灣日期）過完就只收活動券
  const evCoin = e => e.p && (!e.coinUntil || twDay() <= e.coinUntil);
  const tk2 = () => (Game.tickets2 ? Game.tickets2() : 0);   // 特級活動券（每天累計練完 3 組、其中有複習，送 1 張；2026-12-21 使用者）
  // 音樂會結束：缸裡每條魚（沒有餓到躺平的）照自己的機率吐 1 個寶物到缸底（2026-12-15 使用者）
  function partyDrop(late) {
    let n = 0; T.cp = 0;
    T.fish.forEach(f => { if (late === true || hp(f) > 0) { T.floor.push({ id: ++T.gseq, sp: f.sp, x: 4 + Math.random() * 88, n: 1, ...rollDrop(f.sp) }); n++; } });
    if (!n) return save();
    save();
    if (curBack && document.getElementById('fkTank')) show(curBack);
    tone2([[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.3]]);
    toast(`🎁 音樂會結束！魚一起吐了 ${n} 個寶物，點一下收起來！`, 3000);
  }
  // 收納箱：魚收起來、拿出來（2026-12-19 使用者「滿了不能放能夠把收起來換魚」）
  // 收起來時記下時間 bt，拿出來時飽足度接著算（收著的時間不算餓）
  function boxIn(i) { const f = T.fish[i]; if (!f) return; T.fish.splice(i, 1); f.bt = Date.now(); T.box.push(f); save(); }
  function boxOut(i) {
    if (T.fish.length >= MAX_FISH) return false;
    const f = T.box[i]; if (!f) return false;
    T.box.splice(i, 1); if (f.bt) { f.ft = (f.ft || 0) + (Date.now() - f.bt); delete f.bt; } T.fish.push(f); save(); return true;
  }
  const fishName = f => `${SP[f.sp].n}${f.g < 3 ? '（' + STAGES[f.g] + '）' : f.e ? '（👑 ' + EVO[f.sp][f.e - 1] + '）' : ''}`;
  function showBox() {
    const old = document.getElementById('fkBoxPop'); if (old) old.remove();
    const el = document.createElement('div'); el.id = 'fkBoxPop'; el.className = 'fk-evpop';
    const row = (f, i, inTank) => `<div class="fk-bxrow"><span class="fk-bxpic">${fishSvg(f.sp, 44, f.col)}</span><span class="fk-bxn">${fishName(f)}</span>
      ${inTank ? `<button class="btn small-btn" data-bin="${i}">📦 收起來</button>` : `<button class="btn primary small-btn" data-bout="${i}" ${T.fish.length >= MAX_FISH ? 'disabled' : ''}>🐠 放進去</button>`}</div>`;
    el.innerHTML = `<div class="fk-evbox fk-bxbox"><h3>📦 收納箱</h3>
      <p class="muted small" style="margin:0">靈魚池最多 ${MAX_FISH} 條魚。把魚收起來就能換別的魚進去；收著的魚不會餓，也不會長大。滿了的時候買到、抽到的魚會先放這裡。</p>
      <b>收納箱裡（${T.box.length} 條）</b>
      <div class="fk-bxlist">${T.box.length ? T.box.map((f, i) => row(f, i, false)).join('') : '<p class="muted small" style="margin:4px 0">還沒有收起來的魚</p>'}</div>
      <b>靈魚池裡（${T.fish.length} / ${MAX_FISH}）</b>
      <div class="fk-bxlist">${T.fish.map((f, i) => row(f, i, true)).join('') || '<p class="muted small" style="margin:4px 0">靈魚池是空的</p>'}</div>
      <div class="row" style="justify-content:center"><button class="btn ghost" id="fkBoxClose">關閉</button></div></div>`;
    document.body.appendChild(el);
    const close = () => { el.remove(); if (curBack && document.getElementById('fkTank')) { stop(); show(curBack); } };
    el.onclick = e => { if (e.target === el) close(); };
    el.querySelector('#fkBoxClose').onclick = close;
    el.querySelectorAll('[data-bin]').forEach(b => (b.onclick = () => { boxIn(+b.dataset.bin); blip(400); showBox(); }));
    el.querySelectorAll('[data-bout]').forEach(b => (b.onclick = () => { if (boxOut(+b.dataset.bout)) { blip(700); showBox(); } else toast('靈魚池滿了，先收一條魚起來'); }));
  }
  function showEvents() {
    const old = document.getElementById('fkEvPop'); if (old) { old.remove(); return; }
    const el = document.createElement('div'); el.id = 'fkEvPop'; el.className = 'fk-evpop';
    const btns = (e, i) => e.tkOnly ? (afOn() ? '<button class="btn small-btn" disabled>今天已啟用 ✓</button>'
        : `<button class="btn primary small-btn" data-evt="${i}" ${tk() ? '' : 'disabled'}>${tk() ? '🎟️ 用 1 張活動券' : '沒有活動券'}</button>`)
      : evFull(e) ? `<button class="btn small-btn" disabled>今天 ${e.lim} 場都開過了<small>明天再來</small></button>`
      : (!evCoin(e) ? '' : `<button class="btn primary small-btn" data-ev="${i}" ${Game.canPay(e.p) ? '' : 'disabled'}>${Game.canPay(e.p) ? '💰 參加' : Game.lack(e.p)}${e.coinUntil ? '<small style="display:block;white-space:normal;font-weight:400;max-width:6.5em;margin:0 auto">金幣限時到 12/27（日）</small>' : ''}</button>`)
      + `${e.tk2 ? (tk2() ? `<button class="btn small-btn" data-evt2="${i}">🎫 用特級活動券</button>` : '<button class="btn small-btn fk-need2" disabled>需要特級活動券<small>每天累計 3 組（含複習）送</small></button>')
        : tk() ? `<button class="btn small-btn" data-evt="${i}">🎟️ 用活動券</button>` : ''}`;
    el.innerHTML = `<div class="fk-evbox"><h3>🎉 現在的活動</h3>${EVENTS.map((e, i) => `<div class="fk-evrow"><span class="fk-evic">${e.icon}</span>
      <div class="fk-evtx"><b>${e.n}</b><small>${e.d}</small><small>${e.tkOnly ? `你有 🎟️ 活動券 ${tk()} 張` : `你有 💰 ${fmt(Game.coins())}、${LS.html(Game.ls())}、🎟️ 活動券 ${tk()} 張、🎫 特級活動券 ${tk2()} 張`}</small>${e.lim ? `<small>今天開了 ${evUsed(e)} / ${e.lim} 場</small>` : ''}</div>
      <div class="fk-evbtns">${btns(e, i)}</div></div>`).join('')}
      <div class="row" style="justify-content:center"><button class="btn ghost" id="fkEvClose">關閉</button></div></div>`;
    document.body.appendChild(el);
    el.onclick = e => { if (e.target === el) el.remove(); };
    el.querySelector('#fkEvClose').onclick = () => el.remove();
    el.querySelectorAll('[data-ev]').forEach(b => (b.onclick = () => {
      const e = EVENTS[+b.dataset.ev];
      if (evFull(e)) { toast(evFullMsg(e), 2500); return; }
      if (evNoFish(e)) { toast('要先有吃飽的魚，音樂會才會吐寶物喔！先去餵魚吧', 2800); return; }
      if (!evCoin(e)) { toast('金幣參加已經結束，請用特級活動券', 2500); el.remove(); return; }
      if (!confirm(`要花 ${fmt(e.p)} 金幣參加「${e.n}」嗎？
（你現在有 ${fmt(Game.coins())} 金幣）`)) return;
      if (!Game.pay(e.p)) return;
      evCount(e); el.remove(); e.run();
    }));
    el.querySelectorAll('[data-evt]').forEach(b => (b.onclick = () => {   // 活動券（以前叫對戰券）：一張換參加一次（2026-12-15 使用者）
      const e = EVENTS[+b.dataset.evt];
      if (e.tkOnly) {   // 自動餵食器：只限今天
        if (afOn()) return;
        if (!confirm(`要用 1 張活動券開啟「${e.n}」嗎？\n今天（到 23:59）魚一餓就會自動餵。（你有 ${tk()} 張）`)) return;
        el.remove(); startAutoFeed(); return;
      }
      if (e.tk2) return;   // 音樂會只收特級活動券（2026-12-21 使用者）
      if (!confirm(`要用 1 張活動券參加「${e.n}」嗎？（你有 ${tk()} 張）`)) return;
      if (!Game.useTicket || !Game.useTicket()) return;
      el.remove(); e.run();
    }));
    el.querySelectorAll('[data-evt2]').forEach(b => (b.onclick = () => {   // 特級活動券
      const e = EVENTS[+b.dataset.evt2];
      if (evFull(e)) { toast(evFullMsg(e), 2500); return; }
      if (evNoFish(e)) { toast('要先有吃飽的魚，音樂會才會吐寶物喔！先去餵魚吧', 2800); return; }
      if (!confirm(`要用 1 張特級活動券參加「${e.n}」嗎？（你有 ${tk2()} 張）`)) return;
      if (!Game.useTicket2 || !Game.useTicket2()) return;
      evCount(e); el.remove(); e.run();
    }));
  }
  // 靈魚池音樂：網頁自己用聲音合成（不用音樂檔，沒有版權問題）：慢慢的五聲音階琶音＋柔和的和弦
  let music = null;
  function stopMusic() { if (music) { try { music.g.gain.cancelScheduledValues(0); music.g.gain.setTargetAtTime(0, music.ac.currentTime, 0.1); setTimeout(() => music && music.ac.close(), 400); } catch (e) { /* */ } music = null; const t = document.getElementById('fkTank'); if (t) t.classList.remove('fk-party'); } }
  function playMusic(secs, done) {
    stopMusic();
    const ac = new (window.AudioContext || window.webkitAudioContext)(), t0 = ac.currentTime + 0.1;
    const g = ac.createGain(); g.gain.value = 0.0001; g.connect(ac.destination);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + 1); g.gain.setValueAtTime(0.5, t0 + secs - 2); g.gain.linearRampToValueAtTime(0.0001, t0 + secs);
    const dl = ac.createDelay(); dl.delayTime.value = 0.38; const fb = ac.createGain(); fb.gain.value = 0.35;   // 回音，像在水裡
    dl.connect(fb); fb.connect(dl); dl.connect(g);
    const note = (f, at, d, type, v) => { const o = ac.createOscillator(), e = ac.createGain(); o.type = type; o.frequency.value = f;
      e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(v, at + 0.04); e.gain.exponentialRampToValueAtTime(0.001, at + d);
      o.connect(e); e.connect(g); e.connect(dl); o.start(at); o.stop(at + d + 0.05); };
    const mf = m => 440 * Math.pow(2, (m - 69) / 12);
    const chords = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]];   // C Am F G
    const pent = [72, 74, 76, 79, 81, 84];
    const beat = 0.5;
    for (let b = 0, t = t0; t < t0 + secs - 1; b++, t += beat) {
      const ch = chords[Math.floor(b / 8) % 4];
      if (b % 8 === 0) ch.forEach(m => note(mf(m - 12), t, beat * 8, 'sine', 0.05));          // 和弦墊底
      note(mf(ch[b % 4] + 12), t, 0.9, 'triangle', 0.09);                                       // 琶音
      if (b % 2 === 1 && Math.random() < 0.6) note(mf(pent[Math.floor(Math.random() * pent.length)]), t + beat / 2, 0.7, 'sine', 0.07);   // 泡泡般的高音
    }
    music = { ac, g };
    const tank = document.getElementById('fkTank'); if (tank) tank.classList.add('fk-party');
    toast('🎉 驚喜來了！');
    const me = music; setTimeout(() => { if (music === me) stopMusic(); if (done) done(); }, secs * 1000 + 300);
  }

  // FISHDEPTH20270102 使用者「魚缸深度設成三隔，讓他們可遊到不同格」：0 前、1 中、2 後。同一層才會互相讓開；裝飾在中層，前層從它前面游過、後層從它後面游過
  const LAY = new WeakMap();   // 每條魚現在在哪一層（重畫時留著，不存檔）
  // 游泳：每條魚往隨機的目標慢慢游，到了再換下一個目標
  function swim() {
    stop();
    const tank = $('#fkTank');
    if (!tank) return;
    const W = () => tank.clientWidth, H = () => tank.clientHeight;
    // TANKBAR20261227 上方按鈕那一條有多高：魚只在它下面游，布置面板和光陰沙標示也排在它下面
    let topY = 24;
    const readTop = () => {
      const full = tank.closest('.fk-full'), bar = full && full.querySelector('.fk-bar'); if (!bar) return;
      const b = bar.offsetHeight; topY = tank._top = Math.max(24, Math.min(b - 4, H() * 0.4)); full.style.setProperty('--fkbar', b + 'px');
    };
    readTop();
    const lay0 = Math.floor(Math.random() * 3);
    const st = $$('.fk-fish', tank).map((el, i) => {
      const f = T.fish[+el.dataset.i];
      const fw = el.offsetWidth || 110, fh = el.offsetHeight || 80;
      const o = { el, f, fw, fh, x: 10 + Math.random() * Math.max(1, W() - fw - 20), y: topY + Math.random() * Math.max(1, H() - fh - 46 - topY), tx: 0, ty: 0, dir: 1, face: 1, ph: Math.random() * 6, b: el.querySelector('.fk-body'), sp: 0.5 + Math.random() * 0.6, boost: 0, px: 0, py: 0, cd: 0 };
      // 身體（不含名字和血條）在 el 裡的位置，碰撞用
      o.bt = o.b ? o.b.offsetTop : 0; o.bh = o.b ? o.b.offsetHeight : fh;
      o.tx = o.x; o.ty = o.y;
      o.z = o.zd = LAY.has(f) ? LAY.get(f) : (i + lay0) % 3; o.s = 1; o.jx = o.x; o.jy = o.y; o.jt = 0;
      return o;
    });
    // 越後面越小、越淡；最後一層只留血條，字先收起來，游回前面再出現
    const depth = o => {
      LAY.set(o.f, o.z);
      if (o.zs === o.z && o.zd === o.z) return;
      o.zd = Math.abs(o.z - o.zd) < 0.01 ? o.z : o.zd + Math.sign(o.z - o.zd) * Math.min(0.02, Math.abs(o.z - o.zd));
      if (o.zd === o.z) o.zs = o.z;
      o.s = 1 - 0.16 * o.zd;
      o.el.style.zIndex = 2 - Math.round(o.zd); o.el.style.opacity = (1 - 0.14 * o.zd).toFixed(2);
      o.el.style.setProperty('--fkla', Math.max(0, Math.min(1, 1.9 - o.zd)).toFixed(2));
    };
    // 換到隔壁層：選魚比較少的那一層；正好疊在裝飾上時先不換（不然會從城堡裡穿出來）
    const relay = o => {
      if (over(o)) return false;
      const n = [0, 0, 0]; st.forEach(z => { if (z !== o && hp(z.f)) n[z.z]++; });
      const to = o.z === 1 ? (n[0] === n[2] ? (Math.random() < 0.5 ? 0 : 2) : n[0] < n[2] ? 0 : 2) : 1;
      if (n[to] > n[o.z] + 1) return false;
      o.z = to; return true;
    };
    // 障礙物：裝飾品的位置（相對靈魚池），每半秒更新一次（玩家可能拖動裝飾）
    let obs = [], obsT = 0;
    const readObs = () => {
      const tr = tank.getBoundingClientRect();
      obs = $$('.fk-decor svg', tank).map(e => { const r = e.getBoundingClientRect(), sx = r.width * 0.14, sy = r.height * 0.1;
        return { l: r.left - tr.left + sx, r: r.right - tr.left - sx, t: r.top - tr.top + sy, b: r.bottom - tr.top }; });
    };
    // 魚身體的方框（以 el 左上角 x,y 為準）
    const box = (o, x = o.x, y = o.y) => { const s = o.s, mx = x + o.fw / 2, my = y + o.fh / 2, q = v => my + (v - o.fh / 2) * s;
      return { l: mx - o.fw * 0.4 * s, r: mx + o.fw * 0.4 * s, t: q(o.bt + o.bh * 0.15), b: q(o.bt + o.bh * 0.85) }; };
    const hit = (a, r) => a.l < r.r && a.r > r.l && a.t < r.b && a.b > r.t;
    const over = o => { const a = box(o); return obs.some(r => hit(a, r)); };
    const blocked = (o, x, y) => { if (o.z !== 1) return undefined; const a = box(o, x, y); return obs.find(r => hit(a, r)); };   // 只有中層要繞開裝飾
    const pick = o => {
      // FISHSPREAD20261228 挑 8 個沒被裝飾擋住的地方，去離別的魚（現在的位置和要去的地方）最遠的那個，整缸散開
      let best = -1, bx = o.x, by = o.y;
      for (let k = 0; k < 8; k++) {
        const x = 10 + Math.random() * Math.max(1, W() - o.fw - 20), y = topY + Math.random() * Math.max(1, H() - o.fh - 46 - topY);
        if (blocked(o, x, y)) continue;
        let near = 9;
        for (const z of tank._fish || []) if (z !== o && z.z === o.z) near = Math.min(near, Math.hypot((z.x - x) / o.fw, (z.y - y) / o.fh), Math.hypot((z.tx - x) / o.fw, (z.ty - y) / o.fh));
        if (near > best) { best = near; bx = x; by = y; }
      }
      o.tx = bx; o.ty = by;
    };
    tank._fish = st;
    plInit(tank);
    const tick = now => {
      if (!document.body.contains(tank)) return stop();
      if (now - obsT > 500) { obsT = now; readTop(); readObs(); }
      // 魚互相碰到：彈開，正面撞上的會掉頭
      for (let i = 0; i < st.length; i++) {
        const a = st[i]; if (!hp(a.f)) continue;
        for (let j = i + 1; j < st.length; j++) {
          const c = st[j]; if (!hp(c.f) || a.z !== c.z) continue;   // 不同層：一前一後游過去，不用讓
          // 連名字、血條一起算有重疊：輕輕往重疊比較少的方向讓開，字才不會疊在一起（餵食、衝刺時不管）
          if (!(a.eat > 0 || c.eat > 0 || a.boost > 0 || c.boost > 0)) {
            const gx = (a.fw * a.s + c.fw * c.s) / 2 - Math.abs(a.x + a.fw / 2 - c.x - c.fw / 2), gy = (a.fh * a.s + c.fh * c.s) / 2 - Math.abs(a.y + a.fh / 2 - c.y - c.fh / 2);
            if (gx > 0 && gy > 0) {
              if (gx < gy) { const s = a.x + a.fw / 2 < c.x + c.fw / 2 ? 0.09 : -0.09; a.px -= s; c.px += s; }
              else { const s = a.y + a.fh / 2 < c.y + c.fh / 2 ? 0.09 : -0.09; a.py -= s; c.py += s; }
            }
          }
          const ax = a.x + a.fw / 2, ay = a.y + a.bt + a.bh / 2, cx = c.x + c.fw / 2, cy = c.y + c.bt + c.bh / 2;
          const rx = (a.fw * a.s + c.fw * c.s) * 0.36, ry = (a.bh * a.s + c.bh * c.s) * 0.3;
          const ex = (cx - ax) / rx, ey = (cy - ay) / ry, dn = Math.hypot(ex, ey);
          if (dn >= 1) continue;
          const nx = dn ? ex / dn : 1, ny0 = dn ? ey / dn : 0, ny = Math.abs(ny0) < 0.4 ? (ny0 < 0 ? -0.4 : 0.4) : ny0, f = (1 - dn) * 4;
          // 小魚被彈得比較遠
          const ma = a.fw * a.bh, mc = c.fw * c.bh, ka = mc / (ma + mc), kc = ma / (ma + mc);
          a.px -= nx * f * ka * 2; a.py -= ny * f * ka * 1.4; c.px += nx * f * kc * 2; c.py += ny * f * kc * 1.4;
          if (!a.cd && a.dir * nx > 0) { a.tx = Math.max(10, Math.min(W() - a.fw - 10, a.x - nx * 200)); a.cd = 40; }
          if (!c.cd && c.dir * nx < 0) { c.tx = Math.max(10, Math.min(W() - c.fw - 10, c.x + nx * 200)); c.cd = 40; }
        }
      }
      for (const o of st) {
        if (!hp(o.f)) {
          // 沒血：慢慢沉到缸底躺著
          o.y += (H() - o.fh - 30 - o.y) * 0.03;
          o.z = 0; depth(o);   // 餓到躺平的排在最前面，看得到要餵
          o.el.style.transform = `translate(${o.x}px, ${o.y}px) scale(${o.s.toFixed(3)})`;
          continue;
        }
        if (o.eat > 0 && !o.cd) { o.tx = o.ftx; o.ty = o.fty; }   // 餵食中：繞完障礙、撞完別的魚，繼續往飼料游
        const dx = o.tx - o.x, dy = Math.max(topY, o.ty) - o.y, d = Math.hypot(dx, dy);
        if (d < 6) { if (o.eat > 0 && o.tx === o.ftx) o.eat = 0; pick(o); }
        // 1.2 秒幾乎沒前進＝被擠住了：換一層、換個方向，不要停在原地發抖
        if (now - o.jt > 1200) { if (o.jt && !(o.eat > 0) && Math.hypot(o.x - o.jx, o.y - o.jy) < 9) { relay(o); pick(o); } o.jt = now; o.jx = o.x; o.jy = o.y; }
        if (now > (o.zt || 0)) { if (o.zt) relay(o); o.zt = now + 4000 + Math.random() * 5000; }   // 每 4～9 秒可能換一層
        depth(o);
        if (o.eat > 0) o.eat--;
        const v = o.sp * (o.boost > 0 ? 6 : o.eat > 0 ? 2.2 : 1) * (hp(o.f) <= 0.25 && !(o.eat > 0) ? 0.5 : 1);
        if (o.boost > 0) o.boost--;
        if (o.cd) o.cd--;
        let mx = dx / (d || 1) * v, my = dy / (d || 1) * v * 0.7;
        // 前面有裝飾擋住：往上繞過去，或乾脆掉頭
        const ob = obs.length && blocked(o, o.x + Math.sign(mx) * 24, o.y + Math.sign(my) * 10);
        if (ob) {
          // FISHSPREAD20261228 被裝飾擋住時，在裝飾下半邊而且下面有空位就往下讓，不然往上（以前一律往上，魚會越來越多擠在上半部）
          const dn = o.y + o.bt + o.bh / 2 > (ob.t + ob.b) / 2 && ob.b - o.bt + 6 < H() - o.fh - 46 ? 1 : -1;
          if (blocked(o, o.x, o.y)) { o.py += 0.6 * dn; my = dn > 0 ? Math.max(my, 0) : Math.min(my, 0); } // 卡在裡面：慢慢讓出來
          else if (!o.cd) {
            o.cd = 50;
            const over = ob.t - o.bt - o.bh * 0.9 - 6, under = ob.b - o.bt + 6;   // 下面有空位就從比較近的那邊繞，不會每次都往上擠
            const down = under < H() - o.fh - 46 && (over <= topY || under - o.y < o.y - over);
            if ((down || over > topY) && Math.random() < 0.6) { o.ty = down ? under : over; o.tx = Math.max(10, Math.min(W() - o.fw - 10, mx > 0 ? ob.r + 10 : ob.l - o.fw - 10)); }
            else { o.tx = Math.max(10, Math.min(W() - o.fw - 10, o.x - Math.sign(mx || 1) * (120 + Math.random() * 160))); o.ty = Math.max(topY, Math.min(o.ty, over > topY ? over : o.y)); }
            mx = 0; my = 0;
          } else { mx *= 0.3; my = dn > 0 ? Math.max(my, 0) + 0.4 : Math.min(my, 0) - 0.4; }
        }
        o.x += mx + o.px; o.y += my + o.py; o.px *= 0.9; o.py *= 0.9;
        o.x = Math.max(4, Math.min(W() - o.fw - 4, o.x)); o.y = Math.max(topY - 4, Math.min(H() - o.fh - 24, o.y));
        if (Math.abs(dx) > 2) o.dir = dx > 0 ? 1 : -1;
        // 假 3D：轉身時用 rotateY 慢慢轉過去，游的時候身體微微擺動、往上下游會抬頭低頭
        o.face += (o.dir - o.face) * 0.09;
        const tilt = (dy / (d || 1)) * 12 * o.dir + Math.sin(now / 260 + o.ph) * 2.5;
        o.el.style.transform = `translate(${o.x}px, ${o.y}px) scale(${o.s.toFixed(3)})`;
        o.b.style.transform = `rotate(${tilt.toFixed(1)}deg) perspective(500px) rotateY(${((1 - o.face) * 90).toFixed(1)}deg)`;
      }
      try { plStep(tank, now); } catch (e) { console.warn('pleco', e); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  // 特效：在某個位置冒出符號往上飄
  function fx(x, y, chars, cls = '') {
    const box = $('#fkFx');
    if (!box) return;
    chars.forEach((c, k) => {
      const el = document.createElement('div');
      el.className = 'fk-fx ' + cls;
      el.textContent = c;
      el.style.left = (x + (Math.random() * 40 - 20)) + 'px';
      el.style.top = y + 'px';
      el.style.animationDelay = (k * 0.12) + 's';
      box.appendChild(el);
      setTimeout(() => el.remove(), 2200);
    });
  }
  function say(x, y, text) {
    const box = $('#fkFx'); if (!box) return;
    const el = document.createElement('div');
    el.className = 'fk-say'; el.textContent = text;
    el.style.left = Math.max(4, x - 30) + 'px'; el.style.top = Math.max(4, y - 30) + 'px';
    box.appendChild(el); setTimeout(() => el.remove(), 1600);
  }
  function poke(i, el) {
    const f = T.fish[i], s = SP[f.sp];
    const tank = $('#fkTank'), o = (tank._fish || []).find(z => z.el === el);
    const x = o ? o.x + 30 : 100, y = o ? o.y : 100;
    const h = hp(f);
    if (!h) { say(x, y, '好餓…動不了…'); fx(x, y, ['💤']); blip(220); return; }
    // 被點到會轉身，往反方向游一小段
    if (o) { o.dir = -o.dir; o.tx = Math.max(10, Math.min(tank.clientWidth - o.fw - 10, o.x + o.dir * 160)); o.ty = o.y; }
    if (h <= 0.25) { say(x, y, '肚子好餓～'); fx(x, y, ['🍤', '❓']); blip(300); return; }
    const body = el.querySelector('.fk-body svg');
    body.classList.remove('a-puff', 'a-spin', 'a-flip', 'a-glow'); void body.offsetWidth;
    const all = tank._fish || [];
    if (s.act === 'bubble') fx(x + 20, y, ['💰', '✨', '💰']);
    else if (s.act === 'heart') {
      fx(x, y, ['💗', '💖', '💕']);
      if (o) all.forEach(z => { if (z !== o && z.f.sp === 'clown' && hp(z.f)) { z.tx = Math.max(10, o.x + Math.random() * 90 - 45); z.ty = Math.max(24, o.y + Math.random() * 60 - 30); z.boost = 15; } });
    }
    else if (s.act === 'spin') { body.classList.add('a-spin'); fx(x, y, ['✨']); }
    else if (s.act === 'dash') {
      fx(x, y + 10, ['💨']);
      if (o) { o.x = 10 + Math.random() * Math.max(1, tank.clientWidth - o.fw - 20); o.y = 24 + Math.random() * Math.max(1, tank.clientHeight - o.fh - 70); o.tx = o.x; o.ty = o.y; fx(o.x + 30, o.y + 10, ['💨', '✨']); }
    }
    else if (s.act === 'puff') { body.classList.add('a-puff'); fx(x, y, ['💥']); }
    else if (s.act === 'glow') { body.classList.add('a-glow'); fx(x, y, ['✨', '💜', '✨']); }
    else if (s.act === 'flip') {
      body.classList.add('a-flip'); fx(x, y, ['⭐', '😆']);
      if (o) all.forEach(z => { if (z !== o && hp(z.f)) { z.tx = Math.max(10, Math.min(tank.clientWidth - z.fw - 10, z.x + (z.x < o.x ? -1 : 1) * 220)); z.boost = 25; } });
    }
    else if (s.act === 'sparkle') fx(x, y, ['🌈', '⭐', '✨', '🌟'], 'rb');
    blip(500 + Math.random() * 400);
  }
  // 靈魚池上方：撿到的寶石，每一種一個圖案＋數量
  const gemBar = () => SPECIES.filter(sp => T.gems[sp.id]).map(sp => `<span class="fk-gemc" title="${sp.n}">${gemSvg(sp.id, 18)}<b>${T.gems[sp.id]}</b></span>`).join('');
  function pickGem(el, quiet) {   // quiet：清道夫收的，聲音另外放
    const id = +el.dataset.id, g = T.floor.find(z => z.id === id);
    if (!g) return;
    T.floor = T.floor.filter(z => z.id !== id);
    if (g.k) {   // 新的掉落：按了才收，直接進錢包／靈石，叮噹一聲
      if (g.k === 'coin') Game.addCoins(g.a); else Game.addLs(g.a);
      T.gemAll[g.sp] = (T.gemAll[g.sp] || 0) + 1;
      if (TGEM[g.sp]) { T.gems[g.sp] = (T.gems[g.sp] || 0) + 1; (T.gemN = T.gemN || {})[g.sp] = (T.gemN[g.sp] || 0) + 1; }   // 淬鍊用寶石（新撿的）
      save();
      const r = el.getBoundingClientRect(), t = $('#fkTank').getBoundingClientRect();
      fx(r.left - t.left, r.top - t.top - 10, [g.k === 'coin' ? `+${fmt(g.a)}` : `+1 ${lsGrade(g.a)}`]);
      if (TGEM[g.sp]) fx(r.left - t.left, r.top - t.top - 40, [`+1 ${GEM[g.sp][0]}`]);   // 寶石那行放高一點，兩行不會疊在一起（12-25）
      if (TGEM[g.sp]) { const gb = $('#fkGems'); if (gb) gb.innerHTML = gemBar(); }
      el.remove();
      if (quiet) { /* */ } else if (g.k === 'coin') tone2([[1568, 0, 0.07], [2093, 0.07, 0.18]]); else tone2([[1319, 0, 0.1], [1760, 0.1, 0.12], [2637, 0.22, 0.3]]);
      if (Game.hud) Game.hud();
      return;
    }
    T.gems[g.sp] = (T.gems[g.sp] || 0) + 1;
    T.gemAll[g.sp] = (T.gemAll[g.sp] || 0) + 1; // 一輩子收集的數量（之後換神秘魚用）
    save();
    const r = el.getBoundingClientRect(), t = $('#fkTank').getBoundingClientRect();
    fx(r.left - t.left, r.top - t.top - 10, ['✨', '💎']);
    el.remove();
    const gb = $('#fkGems'); if (gb) { gb.innerHTML = gemBar(); const c = gb.querySelector(`[title="${SP[g.sp].n}"]`); if (c) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } }
    if (!quiet) tone2([[988, 0, 0.08], [1319, 0.08, 0.15]]);
  }
  // 裝飾可以用手指或滑鼠拖到喜歡的位置；只是點一下（沒拖動）就照舊會動一下
  function dragDecor(el) {
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      const tank = $('#fkTank'), R = tank.getBoundingClientRect(), d = el.dataset.d;
      const sx = e.clientX, sy = e.clientY;
      const x0 = parseFloat(el.style.left) || 0, y0 = T.dpos[d] ? T.dpos[d].y : 0;
      let moved = false, nx = x0, ny = y0;
      try { el.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      const mv = ev => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!moved && Math.hypot(dx, dy) < 8) return;
        if (!moved) { moved = true; el.classList.add('dragging'); }
        nx = Math.max(0, Math.min(92, x0 + dx / R.width * 100));
        ny = Math.max(0, Math.min(75, y0 - dy / R.height * 100));
        el.style.left = nx + '%'; el.style.bottom = `calc(22px + ${ny}%)`;
      };
      const up = () => {
        el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
        el.classList.remove('dragging');
        if (moved) { T.dpos[d] = { x: Math.round(nx * 10) / 10, y: Math.round(ny * 10) / 10 }; save(); }
        else if (editOn) { editSel = d; paintEdit(); }
        else pokeDecor(el);
      };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  }
  // 布置模式（有買縮放液或彩液才有）：點裝飾選它，下面出現 －／＋ 和顏色
  let editOn = false, editSel = null;
  function dzStyle(d) { const z = T.dsz[d] || 1, h = T.dhue[d] || 0; return `${z !== 1 ? `transform:scale(${z});` : ''}${h ? `filter:hue-rotate(${h}deg);` : ''}`; }
  function paintEdit() {
    const box = document.getElementById('fkEditBox'); if (!box) return;
    $$('.fk-decor').forEach(el => el.classList.toggle('sel', editOn && el.dataset.d === editSel));
    if (!editOn) { box.hidden = true; return; }
    box.hidden = false;
    if (!editSel) { box.innerHTML = '<div class="fk-eh">點一下想調整的裝飾（拖動可以換位置）</div><button class="fk-mini" data-e="done">完成</button>'; }
    else {
      const d = editSel, z = T.dsz[d] || 1, h = T.dhue[d] || 0;
      box.innerHTML = `<div class="fk-eh"><b>${DC[d].n}</b></div>
        ${T.up.includes('resize') ? `<div class="fk-er">🔍 <button class="fk-mini" data-e="z-">－ 縮小</button><span class="fk-ez">${Math.round(z * 100)}%</span><button class="fk-mini" data-e="z+">＋ 放大</button></div>` : '<div class="fk-er muted">🔍 縮放液還沒買</div>'}
        ${T.up.includes('paint') ? `<div class="fk-er fk-hues">🎨 ${HUES.map(x => `<button class="fk-hue ${x === h ? 'on' : ''}" data-e="h${x}"><span style="display:inline-block;filter:hue-rotate(${x}deg)">${decorSvg(d, 30)}</span></button>`).join('')}</div>` : '<div class="fk-er muted">🎨 彩液還沒買</div>'}
        <div class="fk-er"><button class="fk-mini" data-e="reset">恢復原樣</button><button class="fk-mini" data-e="done">完成</button></div>`;
    }
    box.querySelectorAll('[data-e]').forEach(b => (b.onclick = () => {
      const a = b.dataset.e, d = editSel;
      if (a === 'done') { editOn = false; editSel = null; $('#fkTank').classList.remove('editing'); const eb = document.getElementById('fkEdit'); if (eb) eb.classList.remove('glow'); paintEdit(); return; }
      if (a === 'reset') { delete T.dsz[d]; delete T.dhue[d]; }
      else if (a === 'z-' || a === 'z+') { const z = Math.round(((T.dsz[d] || 1) + (a === 'z+' ? 0.15 : -0.15)) * 100) / 100; T.dsz[d] = Math.max(0.4, Math.min(2.2, z)); if (T.dsz[d] === 1) delete T.dsz[d]; }
      else if (a[0] === 'h') { const x = +a.slice(1); if (x) T.dhue[d] = x; else delete T.dhue[d]; }
      save();
      const el = document.querySelector(`.fk-decor[data-d="${d}"] .fk-dz`); if (el) el.setAttribute('style', dzStyle(d));
      paintEdit();
    }));
  }
  function pokeDecor(el) {
    const d = el.dataset.d;
    el.classList.remove('wiggle'); void el.offsetWidth; el.classList.add('wiggle');
    const r = el.getBoundingClientRect(), t = $('#fkTank').getBoundingClientRect();
    const x = r.left - t.left + 20, y = r.top - t.top;
    if (d === 'chest') { el.classList.add('open'); fx(x, y, ['○', '◯', '💎', '○'], 'bub'); setTimeout(() => el.classList.remove('open'), 1500); }
    else if (d === 'diver') fx(x, y, ['○', '◦', '○'], 'bub');
    else if (d === 'castle') fx(x, y, ['🚩']);
    else if (d === 'ship') fx(x, y, ['🏴‍☠️', '○'], 'bub');
    else fx(x, y, ['✨']);
    blip(350);
  }

  // 餵一條魚（t = 餵的時間）：一天第一次餵才算長大／進化／吐寶物的進度
  function feedFish(f, t, out) {
    const day = dayNo(t), alive = 1 - (t - (f.ft || 0)) / (EMPTY_H * 36e5) > 0, wasAdult = f.g >= 3;
    if (f.ld !== day) {
      const inc = hgInc(f, t, day, alive || wasAdult);   // 光陰沙：這一天多算幾天（餓到躺平、重新開始算的小魚不用掉加速）
      if (wasAdult) {
        f.ad = (f.ad || 0) + inc;
        // 第二次進化不會自動發生（2026-12-21 使用者「總之不能讓他們升 要說還缺契機」）：滿 90 天只顯示「靈氣已滿…還缺一個契機」；已經進化過的魚不變
        if (f.e < 1 && f.ad >= evoDays(f)) { f.e++; out.evolved.push(f); }
        // 2026-12-22 使用者：成魚改成每 3 個「有餵飽的日子」才掉一次（f.dc＝累積幾天，新欄位；舊魚從 0 開始算）；躺平那天不算
        let drop = false; if (alive) { f.dc = (f.dc || 0) + 1; if (f.dc >= DROP_DAYS) { f.dc = 0; drop = true; } }
        if (drop && f.sp !== 'pleco') for (let k = 0; k <= f.e && T.floor.length < MAX_GEMS_FLOOR; k++) { T.floor.push({ id: ++T.gseq, sp: f.sp, x: 4 + Math.random() * 88, n: 1, ...rollDrop(f.sp) }); out.gems++; }
      }
      f.st = alive ? (f.st || 0) + inc : 1;   // 沒有餓到躺平就算連續
      f.ld = day;
      if (f.g < 3 && f.st >= growDays(f.g)) {   // 疊很多份時一次可能超過：多的天數接著算下一級，長成大魚後算進成魚天數
        while (f.g < 3 && f.st >= growDays(f.g)) { f.st = +(f.st - growDays(f.g)).toFixed(2); f.g++; }
        if (f.g >= 3 && f.st > 0) f.ad = (f.ad || 0) + f.st;
        out.grown.push(f);
      }
      if (f.g >= 3) f.st = 0;
    }
    f.fed = day; f.ft = t;
  }
  // 自動餵食器：有效的那一天裡，魚一變餓（半飽）就算那一刻被餵了（網站沒開著也一樣，下次打開時補算）
  function autoTick() {
    if (!T.af || !allF().length) return null;
    const s = Date.parse(T.af + 'T00:00:00+08:00'), e = s + 864e5, now = Date.now(), half = EMPTY_H * 36e5 / 2;
    if (!(s > 0)) return null;
    const out = { grown: [], evolved: [], gems: 0, n: 0 }, got = new Set();
    allF().forEach(f => {   // 網站沒開著時：補算魚變半飽的那一刻被餵了
      const h = (f.ft || 0) + half, t = Math.max(h, s, T.afAt || 0);
      if (h < e && t <= now) { feedFish(f, t, out); got.add(f); }
    });
    // 2026-12-21 使用者「自動餵食器 是不是應該能餵就要餵了 我剛進去魚沒有全飽」：有效的那天，只要不是全飽（跟手動「能餵」一樣 < 95%）就馬上餵到全飽。
    //   長大／掉寶照 feedFish 原本「一天第一次餵才算」，多餵幾次不會多長大、多掉寶；不扣飼料
    if (now >= s && now < e) allF().forEach(f => { if (full(f) < 0.95) { feedFish(f, now, out); got.add(f); } });
    out.n = got.size;
    if (!out.n) return null;
    save();
    return out;
  }

  function feed() {
    if (!allF().length) return;
    const free = freeFeed();   // RBF1_20261230
    if (!free && T.food <= 0) {
      if (confirm('飼料吃完了！要去「靈魚池商店」買飼料嗎？')) { stop(); const back = $('#gBack').onclick; showShop(() => show(() => back && back())); }
      return;
    }
    if (!canEat()) { toast('魚都吃得飽飽的，過一陣子再來餵吧！'); return; }
    if (free) T.ff = twDay(); else T.food--;
    { const b = document.getElementById('fkFeed'); if (b) b.textContent = '🍤 餵魚 ' + T.food; }
    const out = { grown: [], evolved: [], gems: 0 }, now = Date.now();
    allF().forEach(f => feedFish(f, now, out));
    save();
    // 飼料從上面掉下來，魚游過去吃
    const tank = $('#fkTank');
    const W = tank.clientWidth;
    const cx = W * (0.3 + Math.random() * 0.4);
    fx(cx, Math.max(-10, (tank._top || 0) - 50), ['•', '•', '•', '•', '•', '•', '•', '•'], 'food');
    goEat(tank, cx);
    tone2([[660, 0, 0.1], [880, 0.1, 0.1], [1100, 0.2, 0.2]]);
    setTimeout(() => afterFeed(tank, out), 1400);
  }
  // 每條魚都游到飼料那裡（比平常快一點），到了才再自己亂游（2026-12-16 使用者）
  function goEat(tank, cx, y0 = 30) {
    const W = tank.clientWidth;
    (tank._fish || []).forEach(o => { o.ftx = Math.max(10, Math.min(W - o.fw - 10, cx - o.fw / 2 + Math.random() * 40 - 20)); o.fty = Math.max(y0, (tank._top || 0) + 6) + Math.random() * 50; o.tx = o.ftx; o.ty = o.fty; o.eat = 900; o.boost = 0; o.cd = 0; });
  }
  function afterFeed(tank, out) {
    const { grown, evolved, gems } = out;
    {
      // 重畫生命條，躺著的魚起來游
      $$('.fk-fish', tank).forEach(el => { const f = T.fish[+el.dataset.i]; if (!f) return; if (hp(f)) el.classList.remove('down'); el.querySelectorAll('.fk-hp i').forEach(i => (i.style.width = Math.round(full(f) * 100) + '%')); });
      $$('.fk-pl', tank).forEach(el => { const f = T.pl[+el.dataset.pl], i = el.querySelector('.fk-hp i'); if (f && i) i.style.width = Math.round(full(f) * 100) + '%'; });
      $$('.fk-fish, .fk-pl', tank).forEach(el => { const r = el.getBoundingClientRect(), tr = tank.getBoundingClientRect(); fx(r.left - tr.left + 30, r.top - tr.top, ['💗']); });
      const s = document.querySelector('.fk-status');
      if (s) s.innerHTML = `😊 魚都吃飽了！<span>飼料：<b>${T.food}</b> 份</span><span>魚：${T.fish.length} / ${MAX_FISH}</span>`;
      // 長大了：重畫靈魚池並慶祝；沒長大也更新進度點點
      // 等魚游到飼料那邊吃完（最多 7 秒）才重畫，重畫後魚留在原來的位置（2026-12-16 使用者）
      const t0 = Date.now();
      const wait = () => { if (document.body.contains(tank) && Date.now() - t0 < 7000 && (tank._fish || []).some(o => o.eat > 0)) return setTimeout(wait, 300); redraw(); };
      setTimeout(wait, 900);
      const redraw = () => {
        if (!document.body.contains(tank) || !curBack) return;
        const pos = {}; (tank._fish || []).forEach(o => { pos[o.el.dataset.i] = [o.x, o.y, o.dir, o.face]; });
        show(curBack);
        ($('#fkTank')._fish || []).forEach(o => { const p = pos[o.el.dataset.i]; if (p) { [o.x, o.y, o.dir, o.face] = p; o.tx = o.x; o.ty = o.y; } });
        const happy = grown.concat(evolved);
        if (happy.length) {
          tone2([[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.3]]);
          toast(evolved.length ? `👑 ${SP[evolved[0].sp].n}進化成「${EVO[evolved[0].sp][evolved[0].e - 1]}」了！`
            : grown.length === 1 ? `🎉 ${SP[grown[0].sp].n}長大成「${STAGES[grown[0].g]}」了！` : `🎉 有 ${grown.length} 條魚長大了！`, 2500);
          const t2 = $('#fkTank');
          $$('.fk-fish', t2).forEach(el => { if (happy.includes(T.fish[+el.dataset.i])) { const o = (t2._fish || []).find(z => z.el === el); if (o) fx(o.x + 20, o.y, ['🎉', '⭐', '✨']); } });
        } else if (gems) toast(`魚在缸底吐了 ${gems} 個寶物，點一下收起來！`, 2500);
        else if (out.auto) toast('🧚 仙級餵食器幫你餵了魚！', 2200);
      };
    }
  }

  function qxParty(msg) {
    const tank = document.getElementById('fkTank'); if (!tank) return;
    const rb = document.createElement('div'); rb.className = 'fk-rainbow'; tank.appendChild(rb); setTimeout(() => rb.remove(), 7200);
    $$('.fk-fish', tank).forEach((el, k) => setTimeout(() => { el.classList.add('fk-jump'); setTimeout(() => el.classList.remove('fk-jump'), 3000); }, k * 150));
    (tank._fish || []).forEach(o => fx(o.x + 20, o.y, ['🎉', '✨', '🌈']));
    if (canHear()) tone2([[523, 0, 0.15], [659, 0.15, 0.15], [784, 0.3, 0.15], [1047, 0.45, 0.4], [1319, 0.65, 0.5]]);
    toast(msg || '🌸 今日複習全部完成！魚兒們跳起來為你慶祝！', 3500);
  }
  /* ---------------- 仙級餵食器（自動餵食器啟用的那一天，靈魚池左邊浮著；2026-12-21 使用者） ---------------- */
  const FEEDER = `<button class="fk-feeder" id="fkFeeder" type="button" aria-label="仙級餵食器"><span class="fd-halo"></span>
    <svg viewBox="0 0 64 70" aria-hidden="true"><defs>
      <linearGradient id="fdGd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset=".55" stop-color="#f4c14a"/><stop offset="1" stop-color="#c4841a"/></linearGradient>
      <linearGradient id="fdJd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3fff1"/><stop offset="1" stop-color="#58c49b"/></linearGradient></defs>
      <path d="M10 60 q-6 -3 0 -6 q2 -5 9 -3 M54 60 q6 -3 0 -6 q-2 -5 -9 -3" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".85"/>
      <ellipse cx="32" cy="56" rx="20" ry="6" fill="url(#fdJd)" stroke="#2f8f6c" stroke-width="1.6"/>
      <ellipse cx="32" cy="54.5" rx="14" ry="3" fill="#fff" opacity=".45"/>
      <g class="fd-gourd">
        <path d="M29.5 7 q2.5 -4 5 0 v3 h-5 Z" fill="#8a5a1c" stroke="#5b3a10" stroke-width="1.2" stroke-linejoin="round"/>
        <circle cx="32" cy="18" r="8" fill="url(#fdGd)" stroke="#8a5a12" stroke-width="1.4"/>
        <circle cx="32" cy="37" r="13" fill="url(#fdGd)" stroke="#8a5a12" stroke-width="1.4"/>
        <path d="M25.5 26.5 q6.5 3.5 13 0" stroke="#e8436f" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path d="M38 27 q4 5 1 10" stroke="#e8436f" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        <ellipse cx="28" cy="14.5" rx="2.4" ry="3.4" fill="#fff" opacity=".6"/><ellipse cx="26" cy="33" rx="3.4" ry="5.5" fill="#fff" opacity=".45"/>
        <path d="M32 33 l1.2 2.8 l2.8 1.2 l-2.8 1.2 l-1.2 2.8 l-1.2 -2.8 l-2.8 -1.2 l2.8 -1.2 Z" fill="#fffbe6"/>
      </g></svg><i></i><i></i><i></i><i></i></button>`;
  // 仙氣「叮」：清脆的鈴聲＋輕輕的回音（約 0.6 秒）；只在看著靈魚池時出聲
  const canHear = () => document.visibilityState === 'visible' && !!document.getElementById('fkTank');
  function chime() {
    if (!canHear()) return;
    tone2([[1568, 0, 0.6], [2349, 0.01, 0.5], [3136, 0.02, 0.35], [1568, 0.16, 0.45], [2349, 0.17, 0.35], [2093, 0.3, 0.3]]);
  }
  // 撒飼料：幾顆小顆粒落水（叮叮咚咚＋噗通，約 0.5 秒）
  function sprinkle() {
    if (!canHear()) return;
    tone2([0, 0.07, 0.15, 0.22, 0.31, 0.38].map((at, k) => [1700 + Math.random() * 900, at, 0.05 + (k % 2) * 0.02]));
    try { const ac = _ac = _ac || new (window.AudioContext || window.webkitAudioContext)(), t0 = ac.currentTime;
      [0.12, 0.33].forEach(at => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
        o.frequency.setValueAtTime(420, t0 + at); o.frequency.exponentialRampToValueAtTime(150, t0 + at + 0.12);
        g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(0.06, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t0 + at + 0.14);
        o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + 0.2); }); } catch (e) { /* ignore */ }
  }
  // 餵食器傾斜、掉下幾顆發光的飼料；eat：魚游過去吃
  function feederPour(out) {
    const tank = $('#fkTank'), fd = document.getElementById('fkFeeder');
    if (!tank || !fd) return;
    fd.classList.remove('pour'); void fd.offsetWidth; fd.classList.add('pour');
    setTimeout(() => fd.classList.remove('pour'), 1700);
    const tr = tank.getBoundingClientRect(), r = fd.getBoundingClientRect();
    const cx = r.left - tr.left + r.width / 2, y = r.top - tr.top + r.height * 0.25;
    setTimeout(() => {
      fx(cx + 12, y, ['•', '•', '•', '•', '•', '•'], 'food glow');
      sprinkle();
      if (out) { goEat(tank, cx + 40, Math.max(30, y)); setTimeout(() => afterFeed(tank, out), 1400); }
    }, 450);
  }
  function feederTip() {
    const fd = document.getElementById('fkFeeder'); if (!fd) return;
    fd.classList.remove('tap'); void fd.offsetWidth; fd.classList.add('tap');
    toast('🧚 仙級餵食器・今天有效（到 23:59）：魚一餓就會自動餵', 2600);
  }
  // 靈魚池開著時：每 30 秒看一下有沒有魚變餓（有就自動餵）、過了午夜就收起餵食器
  let afTimer = 0;
  function afWatch() {
    clearInterval(afTimer); afTimer = 0;
    if (!T.af) return;
    afTimer = setInterval(() => {
      if (!document.getElementById('fkTank')) { clearInterval(afTimer); afTimer = 0; return; }
      const fd = document.getElementById('fkFeeder');
      if (fd && !afOn()) fd.remove();
      const out = autoTick();
      if (out && fd) { out.auto = 1; feederPour(out); }
    }, 30000);
  }
  // 用活動券啟用（只限今天）
  function startAutoFeed() {
    if (afOn()) { toast('今天的仙級餵食器已經啟用了 ✓'); return false; }
    if (!Game.useTicket || !Game.useTicket()) return false;
    T.af = twDay(); T.afAt = Date.now(); save();
    if (curBack && document.getElementById('fkTank')) {
      const pos = {}; ($('#fkTank')._fish || []).forEach(o => { pos[o.el.dataset.i] = [o.x, o.y, o.dir, o.face]; });
      stop(); show(curBack, true);
      ($('#fkTank')._fish || []).forEach(o => { const p = pos[o.el.dataset.i]; if (p) { [o.x, o.y, o.dir, o.face] = p; o.tx = o.x; o.ty = o.y; } });
      const fd = document.getElementById('fkFeeder');
      if (fd) { fd.classList.add('arrive'); setTimeout(() => fd.classList.remove('arrive'), 1600);
        const tank = $('#fkTank'), tr = tank.getBoundingClientRect(), r = fd.getBoundingClientRect(); fx(r.left - tr.left + r.width / 2, r.top - tr.top + 20, ['✨', '🌟', '✨', '💫'], 'glow'); }
      chime();
      toast('🧚 仙級餵食器已啟用，今天魚餓了會自動餵', 3000);
      const out = autoTick(); if (out) out.auto = 1;
      setTimeout(() => feederPour(out), 900);
    }
    return true;
  }

  const hgBadge = () => { const e = hgEnds(); return `⌛ <b>×${hgSum(e.length)}</b>（${e.length} 份）還有 <b>${hgLeftTxt(e[e.length - 1])}</b>`; };
  const hgLeftTxt = end => { const ms = Math.max(0, (+end || 0) - Date.now()), h = Math.floor(ms / 36e5), m = Math.floor(ms % 36e5 / 6e4); return h >= 24 ? `${Math.floor(h / 24)} 天 ${h % 24} 小時` : `${h}:${String(m).padStart(2, '0')}`; };
  function hgCss() {
    if (document.getElementById('fkHgCss')) return;
    const st = document.createElement('style'); st.id = 'fkHgCss';
    st.textContent = `.fk-hgfx{position:absolute;inset:0;pointer-events:none;z-index:1;background:radial-gradient(ellipse at 50% 35%,rgba(255,214,90,.30),transparent 70%);box-shadow:inset 0 0 50px rgba(255,200,60,.45);animation:fkHgGlow 4s ease-in-out infinite alternate}
.fk-hgfx i{position:absolute;left:50%;top:45%;width:30%;aspect-ratio:1;border-radius:50%;border:3px solid rgba(255,220,110,.85);box-shadow:0 0 12px rgba(255,214,90,.6);transform:translate(-50%,-50%) scale(.2);opacity:0;animation:fkHgRip 4.5s ease-out infinite}
.fk-hgfx i:nth-child(2){animation-delay:1.5s}.fk-hgfx i:nth-child(3){animation-delay:3s}
.fk-hgt{position:absolute;right:8px;top:var(--fkbar,calc(64px + env(safe-area-inset-top)));z-index:6;border:1.5px solid rgba(255,214,90,.85);background:rgba(40,28,0,.55);color:#ffe8a3;border-radius:999px;padding:3px 10px;font-size:13px;font-weight:700;cursor:pointer}
.fk-hgt b{font-variant-numeric:tabular-nums}.fk-mini.fk-hgb{background:linear-gradient(#fff3c4,#ffd43b);border-color:#d4a017;color:#4a3500;font-weight:800}
.fk-sandfall{position:absolute;top:-8px;width:4px;height:4px;border-radius:50%;background:#ffd43b;box-shadow:0 0 6px 2px rgba(255,214,90,.8);pointer-events:none;z-index:7;animation:fkSandFall linear forwards}
.fk-evo{position:fixed;inset:0;z-index:2147483050;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#fff;padding:24px;background:radial-gradient(ellipse at 50% 42%,#5a4300 0%,#1d1500 45%,#000 85%);animation:fkEvoIn .5s ease-out;cursor:pointer}
.fk-evo .fk-evo-f{animation:fkEvoPop 1.1s ease-out;filter:drop-shadow(0 0 18px #ffd43b)}.fk-evo h2{margin:14px 0 4px;font-size:clamp(24px,7vw,36px);color:#ffe08a;text-shadow:0 0 16px #f2c94c}
.fk-evo p{margin:4px 0;opacity:.92;line-height:1.6}.fk-evo button{margin-top:16px;padding:10px 30px;border:0;border-radius:999px;font-weight:800;font-size:17px;color:#3b2500;background:linear-gradient(#ffe9a6,#f2b632);cursor:pointer}
@keyframes fkHgGlow{from{opacity:.55}to{opacity:1}}@keyframes fkHgRip{0%{opacity:.9;transform:translate(-50%,-50%) scale(.2)}100%{opacity:0;transform:translate(-50%,-50%) scale(3.2)}}
@keyframes fkSandFall{to{transform:translateY(var(--fy,300px));opacity:0}}@keyframes fkEvoIn{from{opacity:0}to{opacity:1}}@keyframes fkEvoPop{0%{transform:scale(.3) rotate(-15deg);opacity:0}60%{transform:scale(1.25)}100%{transform:none;opacity:1}}`;
    document.head.appendChild(st);
  }
  let hgTimer = 0;
  function hgWatch() {   // 倒數：每 30 秒更新；時間到就重畫（波紋消失）
    clearInterval(hgTimer);
    if (!hgOn()) return;
    hgTimer = setInterval(() => {
      const el = document.getElementById('fkHgT');
      if (!el) return clearInterval(hgTimer);
      if (!hgOn()) { clearInterval(hgTimer); if (curBack) show(curBack, true); return; }
      el.innerHTML = hgBadge();   // 有一份到期時倍率也一起變
    }, 30000);
  }
  function evoRite(list, done) {   // 二階進化儀式（一條一條）
    if (!list.length) return done && done();
    const f = list[0], d = document.createElement('div'); d.className = 'fk-evo';
    d.innerHTML = `<div class="fk-evo-f">${CROWN.replace('width="18" height="13"', 'width="54" height="39"')}<br>${f.sp === 'pleco' ? plSvg(f.k, Math.min(220, innerWidth * 0.55)) : fishSvg(f.sp, Math.min(220, innerWidth * 0.55), f.col)}</div>
      <h2>${SP[f.sp].n}進化成「${EVO[f.sp][1]}」！</h2><p>光陰沙落進水裡，靈氣終於找到了出口。</p>${f.sp === 'pleco' ? '' : '<p class="small" style="opacity:.75">（二階進化：每次吐的寶物更多）</p>'}<button type="button">太好了！</button>`;
    document.body.appendChild(d);
    try { tone2([[523, 0, 0.14], [659, 0.14, 0.14], [784, 0.28, 0.14], [1047, 0.42, 0.18], [1319, 0.6, 0.4]]); } catch (e) { /* */ }
    const t0 = Date.now();
    d.onclick = () => { if (Date.now() - t0 < 900) return; d.remove(); evoRite(list.slice(1), done); };
  }
  function useHg() {
    if (!allF().length || hgLeft() <= 0) return;
    const n0 = hgEnds().length, x = hgSum(n0 + 1);
    if (!confirm(`要撒一份「光陰沙」到靈魚池嗎？\n${n0 ? `現在 ${n0} 份、長大 ×${hgSum(n0)}，再撒一份變成 ×${x}。` : `整缸的魚長大 ×${x}。`}\n每份各算 24 小時，每條魚算一次：今天或明天餵魚、魚長大的時候算進去。\n還在等「契機」的魚會馬上進化。（還有 ${hgLeft()} 份）`)) return;
    if (!(typeof Game !== 'undefined' && Game.useHg && Game.useHg())) { toast('光陰沙不夠了'); return; }
    const now = Date.now();
    T.hgd = [...hgAll().filter(d => +d.s > now - 5 * 864e5), { id: 'h' + now.toString(36) + Math.random().toString(36).slice(2, 6), s: now }];   // 過期很久的順便清掉
    allF().concat(T.box || []).forEach(f => { if (f.hgc) f.hgc = Object.fromEntries(Object.entries(f.hgc).filter(([k]) => T.hgd.some(d => d.id === k))); });
    const evo = allF().filter(f => f.g >= 3 && f.e === 1 && (f.ad || 0) >= EVO_DAYS[1]);
    evo.forEach(f => { f.e = 2; });
    save();
    const tank = document.getElementById('fkTank');
    if (tank) { const W = tank.clientWidth, H = tank.clientHeight;
      for (let i = 0; i < 40; i++) { const g = document.createElement('i'); g.className = 'fk-sandfall'; g.style.left = (Math.random() * W) + 'px'; g.style.setProperty('--fy', (H * (0.6 + Math.random() * 0.4)) + 'px'); g.style.animationDuration = (1.4 + Math.random() * 1.6) + 's'; g.style.animationDelay = (Math.random() * 0.8) + 's'; tank.appendChild(g); setTimeout(() => g.remove(), 4000); } }
    try { tone2([[880, 0, 0.1], [1175, 0.12, 0.1], [1568, 0.24, 0.25]]); } catch (e) { /* */ }
    setTimeout(() => {
      if (curBack && document.getElementById('fkTank')) show(curBack, true);
      toast(`⌛ 光陰沙撒下去了！${n0 ? `${n0 + 1} 份一起，` : ''}整缸的魚長大 ×${x}`, 2800);
      evoRite(evo, () => { if (evo.length && curBack && document.getElementById('fkTank')) show(curBack, true); });
    }, 1800);
  }
  // 上古靈泉（2026-12-16 使用者）：滴一滴在水裡，全部的魚一起有效：還在長大的魚長大一級，大魚馬上吐一次寶物
  const SPRING_LS = 10;   // 一滴＝1 顆中品靈石（以下品算 10）
  function useSpring() {
    if (!T.spring || !T.fish.length) return;
    if (!confirm(`要滴一滴「上古靈泉」到水裡嗎？\n還在長大的魚會長大一級，大魚會馬上吐一次寶物。（還有 ${T.spring} 滴）`)) return;
    T.spring--;
    const grown = []; let gems = 0;
    allF().forEach(f => {
      if (f.g < 3) { f.g++; f.st = 0; grown.push(f); }
      else if (f.sp !== 'pleco') for (let k = 0; k <= (f.e || 0) && T.floor.length < MAX_GEMS_FLOOR; k++) { T.floor.push({ id: ++T.gseq, sp: f.sp, x: 4 + Math.random() * 88, n: 1, ...rollDrop(f.sp) }); gems++; }
    });
    save();
    const tank = $('#fkTank');
    if (tank) fx(tank.clientWidth / 2, Math.max(-10, (tank._top || 0) - 50), ['💧', '✨', '💧'], 'food');
    tone2([[784, 0, 0.12], [1047, 0.12, 0.12], [1319, 0.24, 0.3]]);
    setTimeout(() => {
      if (!curBack) return;
      show(curBack);
      toast([grown.length ? `🎉 ${grown.length} 條魚長大了一級！` : '', gems ? `大魚吐了 ${gems} 個寶物，點一下收起來！` : ''].filter(Boolean).join('　') || '靈泉滴下去了', 2800);
    }, 1200);
  }

  /* ---------------- 靈魚池商店 ---------------- */
  // 清道夫：養了彩虹魚（靈魚池或收納箱）才賣，最多 3 隻
  const plOpen = () => T.pl.length > 0 || T.fish.concat(T.box).some(f => f.sp === 'rainbow');
  const plShop = () => { const s = SP.pleco, on = plOpen(), n = T.pl.length, can = Game.canPay(s.p); plCss();
    return `<div class="g-item${on ? '' : ' fk-locked'}"><div class="g-item-pic fk-pic">${plSvg(on ? { gold: 1, clown: 1, angel: 1, tang: 1, puffer: 1, jelly: 1 } : {}, 46)}</div>
        <div class="g-item-txt"><b>${s.n}</b><span class="muted">${on ? `長大後在水底巡邏，碰到寶物就幫你收，每隻一天最多 ${PL_DAY} 顆。收到新寶石，背上就多鑲一顆。不佔魚的位置，最多 ${PL_MAX} 隻。<br>進化：${EVO.pleco[0]} → ${EVO.pleco[1]}（游得快一點）` : '會幫你收寶石的魚。還沒解鎖：先養一條彩虹魚，就能買'}</span><span class="g-price">💰 ${fmt(s.p)}${n ? `　（養了 ${n} / ${PL_MAX} 隻）` : ''}</span></div>
        ${!on ? '' : n >= PL_MAX ? '<button class="btn ghost small-btn" disabled>養滿了</button>' : `<button class="btn primary small-btn" data-buy="pleco" ${can ? '' : 'disabled'}>${can ? '購買' : Game.lack(s.p)}</button>`}</div>`; };
  function showShop(back, tab) {
    tab = tab || 'fish';
    const TABS = { fish: '🐟 魚', food: '🍤 飼料', decor: '🐚 裝飾', tank: '✨ 升級', gems: '💎 寶石・靈石' };
    let rows = '';
    const btn = (key, price, owned, label) => owned ? `<button class="btn ghost small-btn" disabled>${label || '已擁有'}</button>`
      : `<button class="btn primary small-btn" data-buy="${key}" ${Game.canPay(price) ? '' : 'disabled'}>${Game.canPay(price) ? '購買' : Game.lack(price)}</button>`;
    if (tab === 'fish') rows = (T.fish.length >= MAX_FISH ? `<p class="small" style="margin:0 0 4px;color:#d9480f;font-weight:700">靈魚池滿了（${MAX_FISH} 條）：現在買的魚會先放進「📦 收納箱」，到靈魚池按「📦 收納」就能換進去。</p>` : '') + '<p class="muted small" style="margin:0 0 4px">買來的是「小小魚」，有 3 天餵過、中間沒讓牠餓到躺在缸底，就會長大一級；中魚要 9 天才變成大魚（成魚）；成魚每餵飽 3 天吐一次寶物喔！魚每小時都會餓一點，紅線越短代表越餓。</p>'
      + SHOPFISH.map(({ sp: s, v, vi }, i) => { if (vi !== (SHOPV[s.id] || 0)) return ''; const have = T.fish.filter(f => f.sp === s.id).length;
        if (i >= T.unl) return `<div class="g-item fk-locked"><div class="g-item-pic fk-pic">${fishSvg(s.id, 46, ['#b9bec7', '#d5d9e0'])}<span class="fk-q">？</span></div>
        <div class="g-item-txt"><b>？？？</b><span class="muted">還沒解鎖：先買到上面最貴的魚，就會再開放一種</span></div></div>`;
        return `<div class="g-item"><div class="g-item-pic fk-pic">${fishSvg(s.id, 46, [v.c, v.c2])}</div>
        <div class="g-item-txt"><b>${s.n}（${v.n}）</b><span class="muted">吐：${dropText(s.id)} ${dropIcons(s.id, 14)}<br>能力：${ABIL[s.id]}<br>進化：${EVO[s.id][0]} → ${EVO[s.id][1]}（第二次進化還缺一個契機）</span><span class="g-price">💰 ${fmt(s.p)}${have ? `　（缸裡有 ${have} 條）` : ''}</span></div>
        ${btn('fish:' + s.id + ':' + vi, s.p, false)}</div>`; }).join('') + plShop();
    else if (tab === 'food') rows = `<div class="g-item"><div class="g-item-pic fk-pic" style="font-size:30px">🍤</div>
        <div class="g-item-txt"><b>${FOOD.n}</b><span class="muted">一份可以把整缸的魚餵飽一次</span><span class="g-price">💰 ${fmt(FOOD.p)}　（現在有 ${T.food} 份）</span></div>${btn('food', FOOD.p, false)}</div>
        <div class="g-item"><div class="g-item-pic fk-pic" style="font-size:30px">💧</div>
        <div class="g-item-txt"><b>上古靈泉（一滴）</b><span class="muted">滴進水裡，全部的魚一起有效：還在長大的魚直接長大一級，大魚馬上吐一次寶物</span><span class="g-price">${LS.icon('中品', 16)} 1 顆中品靈石　（現在有 ${T.spring} 滴）</span></div>
        <button class="btn primary small-btn" id="fkBuySpring" ${Game.ls() >= SPRING_LS ? '' : 'disabled'}>${Game.ls() >= SPRING_LS ? '購買' : '靈石不夠'}</button></div>`;
    else if (tab === 'decor') rows = DECOR.map(d => `<div class="g-item"><div class="g-item-pic fk-pic">${decorSvg(d.id, 40)}</div>
        <div class="g-item-txt"><b>${d.n}</b><span class="muted">放進靈魚池後可以拖到喜歡的位置，點一下會動</span><span class="g-price">💰 ${fmt(d.p)}</span></div>${btn('decor:' + d.id, d.p, T.decor.includes(d.id))}</div>`).join('');
    else if (tab === 'gems') {
      const tls = SPECIES.reduce((a, sp) => a + (T.gems[sp.id] || 0) * GEM[sp.id][2], 0);   // 這裡只收靈石類（鯊魚寶寶、彩虹魚的）；換金幣的寶石到兌換所
      rows = '<p class="muted small" style="margin:0 0 4px">大魚每餵飽 3 天會在缸底留下寶石（進化後掉更多），點一下就能撿起來。一般的魚吐寶石，可以換金幣；鯊魚寶寶和彩虹魚吐下品靈石！<br>🔨 金幣石、珊瑚石、月光石、藍寶石、琥珀、紫水晶也可以拿去<b>淬鍊裝備</b>（我的角色 → 裝備商店），要換金幣：到上面「💎 靈石換金幣」→「寶石換金幣」，照價錢 9 折。</p>'
        + SPECIES.map(sp => `<div class="g-item"><div class="g-item-pic fk-pic">${gemSvg(sp.id, 34)}</div>
        <div class="g-item-txt"><b>${GEM[sp.id][0]}</b><span class="muted">${sp.n}吐的</span><span class="g-price">${GEM[sp.id][2] ? `${LS.icon('下品', 16)} ${GEM[sp.id][2]} 顆下品靈石` : `💰 ${fmt(TGEM[sp.id] ? gemSell(sp.id) : GEM[sp.id][1])}`} ／顆${TGEM[sp.id] ? '（到兌換所換）' : ''}</span></div>
        <b style="font-size:20px">× ${T.gems[sp.id] || 0}</b></div>`).join('')
        + `<div class="row" style="justify-content:center"><button class="btn primary" id="fkSell" ${tls ? '' : 'disabled'}>靈石全部收起來（${[tls ? `+${LS.html(tls)}` : ''].filter(Boolean).join('、') || '還沒有'}）</button></div>`;
    }
    else rows = UPGRADES.map(u => `<div class="g-item"><div class="g-item-pic fk-pic" style="font-size:28px">${UP_ICON[u.id]}</div>
        <div class="g-item-txt"><b>${u.n}</b>${u.spell ? '<span class="muted">買一次永久有效；到靈魚池按「🛠️ 布置」，點裝飾就能調整</span>' : ''}<span class="g-price">💰 ${fmt(u.p)}</span></div>${btn('up:' + u.id, u.p, T.up.includes(u.id))}</div>`).join('')
      + COLORS.map(c => `<div class="g-item ${T.color === c.id ? 'worn' : ''}"><div class="g-item-pic fk-pic" style="background:linear-gradient(${c.a},${c.b})"></div>
        <div class="g-item-txt"><b>靈魚池顏色：${c.n}</b><span class="g-price">${c.p ? '💰 ' + fmt(c.p) : '免費'}</span></div>
        ${T.colors.includes(c.id) ? (T.color === c.id ? '<button class="btn ghost small-btn" disabled>使用中</button>' : `<button class="btn small-btn" data-color="${c.id}">換這個</button>`) : btn('color:' + c.id, c.p, false)}</div>`).join('');
    screen(`<div class="stack g-page">
      ${Game.shopSwitch('tank', '<button class="btn gbtn fk-backtank" id="fkGo">🐠 返回靈魚池</button>')}
      <div class="g-tabs">${Object.entries(TABS).map(([k, v]) => `<button class="${k === tab ? 'on' : ''}" data-t="${k}">${v}</button>`).join('')}</div>
      <p class="muted small" style="margin:0">${acctLine()}</p>
      <div class="g-shop">${rows}</div>
      <div class="row"><button class="btn ghost" id="fkVocab">📖 回單字</button></div>
    </div>`, { crumb: '靈魚池商店' });
    Game.bindShopSwitch(back);
    $$('.g-tabs button').forEach(b => (b.onclick = () => showShop(back, b.dataset.t)));
    $('#fkGo').onclick = () => show(back);
    // 回單字：回到開始練習後的單字首頁（綠框那頁）
    $('#fkVocab').onclick = () => (typeof showHome === 'function' ? showHome() : back());
    const bsp = document.getElementById('fkBuySpring');
    if (bsp) bsp.onclick = () => {
      if (Game.ls() < SPRING_LS || !confirm('要花 1 顆中品靈石買一滴「上古靈泉」嗎？')) return;
      Game.addLs(-SPRING_LS); T.spring = (T.spring || 0) + 1; save();
      tone2([[523, 0, 0.1], [784, 0.1, 0.1], [1047, 0.2, 0.25]]);
      toast('買到一滴上古靈泉！到靈魚池按「💧 靈泉」滴進水裡');
      showShop(back, tab);
    };
    $$('[data-color]').forEach(b => (b.onclick = () => { T.color = b.dataset.color; save(); showShop(back, tab); }));
    const sell = $('#fkSell');
    if (sell) sell.onclick = () => {
      const tls = SPECIES.reduce((a, sp) => a + (T.gems[sp.id] || 0) * GEM[sp.id][2], 0);
      if (!tls || !confirm('要把鯊魚寶寶、彩虹魚吐的靈石收進靈石袋嗎？\n（金幣石、珊瑚石這些寶石會留著，要換金幣到「💎 靈石換金幣」）')) return;
      Game.addLs(tls); const keep = {}; for (const k of Object.keys(TGEM)) if (T.gems[k]) keep[k] = T.gems[k]; T.gems = keep; save();
      tone2([[523, 0, 0.1], [784, 0.1, 0.1], [1047, 0.2, 0.25]]);
      toast(`💎 +${LS.full(tls)}`);
      showShop(back, tab);
    };
    $$('[data-buy]').forEach(b => (b.onclick = () => {
      const [kind, id, vi] = b.dataset.buy.split(':');
      if (kind === 'pleco' && (!plOpen() || T.pl.length >= PL_MAX)) return;
      const item = kind === 'pleco' ? SP.pleco : kind === 'fish' ? SP[id] : kind === 'decor' ? DC[id] : kind === 'color' ? CL[id] : kind === 'up' ? UPGRADES.find(u => u.id === id) : FOOD;
      const v = kind === 'fish' ? SP[id].vs[+vi || 0] : null;
      const label = v ? `${item.n}（${v.n}）` : item.n;
      if (!confirm(`要花 ${fmt(item.p)} 金幣買「${label}」嗎？`)) return;
      if (!Game.pay(item.p)) return;
      let opened = 0, toBox = false;
      if (kind === 'fish') {
        toBox = T.fish.length >= MAX_FISH;   // 滿了：先放收納箱
        (toBox ? T.box : T.fish).push({ sp: id, col: [v.c, v.c2], g: 0, st: 0, ld: today(), fed: today(), ft: Date.now(), n: ++T.seq, u: uid(), ...(toBox ? { bt: Date.now() } : {}) });
        const topP = SHOPFISH[T.unl - 1].sp.p;   // 買到看得到的最貴那種：再開 2 種
        if (item.p >= topP && T.unl < SHOPFISH.length) { opened = Math.min(2, SHOPFISH.length - T.unl); T.unl += opened; }
      }
      else if (kind === 'pleco') T.pl.push({ sp: 'pleco', g: 0, st: 0, e: 0, ad: 0, ld: today(), fed: today(), ft: Date.now(), n: ++T.seq, u: uid(), k: {} });
      else if (kind === 'decor') T.decor.push(id);
      else if (kind === 'color') { T.colors.push(id); T.color = id; }
      else if (kind === 'up') T.up.push(id);
      else T.food += FOOD.portions;
      save();
      tone2([[523, 0, 0.1], [784, 0.1, 0.1], [1047, 0.2, 0.25]]);
      toast(kind === 'fish' ? `${label}小小魚${toBox ? '放進收納箱了（靈魚池滿了）' : '住進你的靈魚池了'}！${opened ? `商店解鎖了 ${Math.ceil(opened / 2)} 種新的魚！` : ''}` : kind === 'pleco' ? '清道夫住進你的靈魚池了！養大後會幫你收寶石' : kind === 'food' ? `買了 ${FOOD.portions} 份飼料` : `買到「${item.n}」！`);
      showShop(back, tab);
    }));
  }

  // 小音效
  const tone2 = seq => { try { _ac = _ac || new (window.AudioContext || window.webkitAudioContext)(); const t0 = _ac.currentTime; seq.forEach(([f, at, d]) => { const o = _ac.createOscillator(), g = _ac.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(0.08, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t0 + at + d); o.connect(g).connect(_ac.destination); o.start(t0 + at); o.stop(t0 + at + d + 0.05); }); } catch (e) { /* ignore */ } };
  const blip = f => tone2([[f, 0, 0.08], [f * 1.5, 0.07, 0.12]]);

  // 首頁綠框右邊的小靈魚池（靜態小圖，只有輕輕上下浮動，不吃效能）
  function preview() {
    const col = CL[T.color] || COLORS[0];
    const fish = T.fish.slice(0, 5).map(f => fishSvg(f.sp, 34, f.col)).join('');
    return `<div class="g-tc-water" style="--wa:${col.a};--wb:${col.b}">${fish || '<span class="g-tc-empty">還沒有魚</span>'}<div class="g-tc-sand"></div></div>`;
  }
  // 天機寶鼎用：靈魚池商店的獎品清單（越貴 w 越小）＋ 發獎
  function prizePool() {
    const L = [];
    SPECIES.forEach(sp => L.push({ key: 'fish:' + sp.id, n: sp.n + '（小小魚）', p: sp.p, pic: w => fishSvg(sp.id, w, [sp.vs[0].c, sp.vs[0].c2]) }));
    DECOR.filter(d => d.id !== 'weed').forEach(d => L.push({ key: 'decor:' + d.id, n: d.n, p: d.p, pic: w => decorSvg(d.id, w) }));
    L.push({ key: 'food', n: FOOD.n, p: FOOD.p, pic: () => '<span class="g-sl-emo">🍤</span>' });
    COLORS.filter(c => c.p).forEach(c => L.push({ key: 'color:' + c.id, n: '靈魚池顏色：' + c.n, p: c.p, pic: () => `<span class="g-sl-col" style="background:linear-gradient(${c.a},${c.b})"></span>` }));
    UPGRADES.filter(u => !u.spell).forEach(u => L.push({ key: 'up:' + u.id, n: u.n.replace(/（.*/, ''), p: u.p, pic: () => `<span class="g-sl-emo">${u.id === 'bubbles' ? '💧' : '💡'}</span>` }));
    return L;
  }
  // 回傳 { dup: 已經有了（要換金幣）, n: 名稱 }
  function grantPrize(key) {
    const [kind, id] = key.split(':');
    if (kind === 'fish') {
      const v = SP[id].vs[Math.random() < 0.5 ? 0 : 1], toBox = T.fish.length >= MAX_FISH;   // 滿了：放收納箱（2026-12-19，以前變成重複的獎品）
      (toBox ? T.box : T.fish).push({ sp: id, col: [v.c, v.c2], g: 0, st: 0, ld: today(), fed: today(), ft: Date.now(), n: ++T.seq, u: uid(), ...(toBox ? { bt: Date.now() } : {}) });
      save(); return { dup: false, n: `${SP[id].n}（${v.n}）小小魚${toBox ? '（靈魚池滿了，放進收納箱）' : ''}` };
    }
    if (kind === 'food') { T.food += FOOD.portions; save(); return { dup: false, n: FOOD.n }; }
    if (kind === 'decor') { if (T.decor.includes(id)) return { dup: true, n: DC[id].n }; T.decor.push(id); save(); return { dup: false, n: DC[id].n }; }
    if (kind === 'color') { if (T.colors.includes(id)) return { dup: true, n: '靈魚池顏色：' + CL[id].n }; T.colors.push(id); T.color = id; save(); return { dup: false, n: '靈魚池顏色：' + CL[id].n }; }
    if (kind === 'up') { const u = UPGRADES.find(x => x.id === id); if (T.up.includes(id)) return { dup: true, n: u.n.replace(/（.*/, '') }; T.up.push(id); save(); return { dup: false, n: u.n.replace(/（.*/, '') }; }
    return { dup: true, n: '' };
  }

  // 補送的魚（2026-12-18 使用者：補送給弄丟的人）：vi＝第幾個顏色，g＝大小（3＝大魚）
  function addGem(sp, n) { if (!SP[sp]) return false; T.gems[sp] = (T.gems[sp] || 0) + n; T.gemAll[sp] = (T.gemAll[sp] || 0) + n; save(); return true; }   // 天機寶鼎抽到的魚缸寶石（2026-12-22）
  function giftFish(id, vi = 0, g = 3) {
    if (!SP[id]) return false;
    const v = SP[id].vs[vi] || SP[id].vs[0];
    (T.fish.length >= MAX_FISH ? T.box : T.fish).push({ sp: id, col: [v.c, v.c2], g, st: 0, ld: today(), fed: today(), ft: Date.now(), n: ++T.seq, u: uid() });
    save(); return true;
  }
  // 拍賣區寄賣魚（2026-12-20 使用者「連魚都可以賣」）：列出靈魚池和收納箱的魚、拿走一條、放進一條（保留長大的程度）
  function sellFish() {
    return T.fish.concat(T.box).filter(f => SP[f.sp] && f.u).map(f => ({ u: f.u, big: f.g >= 3, n: '🐠 ' + fishName(f), p: (SP[f.sp].p || 1000) * (f.g >= 3 ? 2 * Math.pow(2, f.e || 0) : 1) }));   // 寄賣價值（2026-12-20 使用者）：大魚 2 倍，之後每進化一階再 2 倍；拍賣上限是這個的 3 倍
  }
  function takeFish(u) {
    for (const L of [T.fish, T.box]) { const i = L.findIndex(f => f.u === u); if (i >= 0) { const f = L.splice(i, 1)[0]; save(); return { sp: f.sp, col: f.col, g: f.g, st: f.st, e: f.e }; } }
    return null;
  }
  function putFish(o) {
    if (!o || !SP[o.sp] || o.sp === 'pleco') return false;
    (T.fish.length >= MAX_FISH ? T.box : T.fish).push({ sp: o.sp, col: Array.isArray(o.col) ? o.col.slice(0, 2) : [SP[o.sp].c, SP[o.sp].c2], g: Math.max(0, Math.min(3, +o.g || 0)), st: +o.st || 0, e: +o.e || 0, ld: today(), fed: today(), ft: Date.now(), n: ++T.seq, u: uid() });
    save(); return true;
  }
  setTimeout(() => { try { if (typeof Game !== 'undefined' && Game.credit) Game.credit(); } catch (e) { /* */ } }, 0);
  setTimeout(() => { try { autoTick(); } catch (e) { /* */ } }, 0);   // 自動餵食器：網站打開時補餵（今天變餓的魚）   // 單字術拉到的靈魚池獎品：Tank 好了再發一次
  // 淬鍊用寶石（game.js 一階淬鍊）：gems(種類) 有幾顆；useGems(種類, n) 夠才扣、存檔、回 true
  const gems = sp => Math.max(0, Math.floor(T.gems[sp] || 0));
  const useGems = (sp, n) => { if (!TGEM[sp] || !(n > 0) || gems(sp) < n) return false; T.gems[sp] = gems(sp) - n; if (T.gemN && T.gemN[sp]) T.gemN[sp] = Math.max(0, T.gemN[sp] - n); save(); return true; };
  // 兌換所（game.js showExchange）用：可以換金幣的寶石清單、賣掉 n 顆（夠才扣，回傳換到的金幣）
  const gemList = () => Object.keys(TGEM).map(sp => ({ sp, n: GEM[sp][0], f: SP[sp].n, have: gems(sp), price: gemSell(sp) }));
  const sellGems = (sp, n) => { n = Math.floor(+n || 0); if (!TGEM[sp] || n <= 0 || gems(sp) < n) return 0; T.gems[sp] = gems(sp) - n; if (T.gemN && T.gemN[sp]) T.gemN[sp] = Math.max(0, T.gemN[sp] - n); save(); return n * gemSell(sp); };
  return { gems, useGems, gemList, sellGems, show, showShop, hungry, count, stop, preview, prizePool, grantPrize, addGem, giftFish, sellFish, takeFish, putFish, _dbg: { T: () => T, set: x => { T = x; save(); } } };
})();
