'use strict';
/* 靈石（2026-12-14 使用者）：金幣和靈石兩種都有，可以互換；買靈石照原價，換回金幣 9 折（2026-12-15 使用者：買 1 下品 10,000、換回 9,000）
   存檔裡的靈石用「下品幾顆」記（G.ls）。匯率都在下面這張表，要改只改這裡 */
const LS_RATE = {
  coin: 10000,                                                          // 1 顆下品＝幾金幣
  grades: [['星辰石', 10000], ['極品', 1000], ['上品', 100], ['中品', 10], ['下品', 1]],   // 星辰石（2026-12-19 使用者）：極品靈石的 10 倍＝1 億金幣，不分上中下品   // 每一級＝幾顆下品：10 下品＝1 中品，10 中品＝1 上品（使用者定的）
  sell: 0.9,                                                            // 換回金幣打 9 折：1 下品換 9,000（2026-12-15 使用者）
  streak: 10,                                                           // 連對幾題掉 1 顆下品
  // 突破獎勵（單位：下品幾顆；照境界順序：練氣、築基、結丹、元嬰、化神、煉虛、合體、大乘、渡劫）
  layerUp: [1, 1, 10, 10, 10, 10, 10, 10, 10],                         // 升一小層：練氣、築基送 1 下品；結丹起每層約 500 字，送 1 中品
  realmUp: [0, 10, 10, 10, 100, 100, 100, 100, 100],                   // 突破大境界：送 1 中品；化神起送 1 上品
};
window.LS = window.LS || (() => {
  const GR = LS_RATE.grades;
  const parts = u => { let r = Math.max(0, Math.floor(+u || 0)); const o = [];
    for (const [k, v] of GR) { const c = Math.floor(r / v); if (c) { o.push([k, c]); r -= c * v; } } return o; };
  const full = u => { const p = parts(u).slice(0, 2); return p.length ? p.map(([k, c]) => `${c.toLocaleString('en-US')} ${k}`).join(' ') : '0'; };
  const all = u => { const p = parts(u); return p.length ? p.map(([k, c]) => `${c.toLocaleString('en-US')} 顆${k}`).join('、') : '還沒有靈石'; };
  // 每一級不同顏色（2026-12-14 使用者）：下品 白、中品 綠、上品 藍、極品 紫（金光）
  const COL = { 下品: ['#eef2f6', '#9aa5b1'], 中品: ['#7bd88f', '#2f9e44'], 上品: ['#74c0fc', '#1c64d9'], 極品: ['#d0a6ff', '#7b2cbf'], 星辰石: ['#ffe8a3', '#d4a017'] };
  const nm = k => k === '星辰石' ? k : k + '靈石';   // 名字：下品靈石、星辰石
  const icon = (k, w = 20) => { const [a, b] = COL[k] || COL['下品'];
    return `<svg class="ls-ic${k === '極品' || k === '星辰石' ? ' top' : ''}" viewBox="0 0 20 24" width="${w}" height="${Math.round(w * 1.2)}" aria-hidden="true"><path d="M10 0 L18 7 L15 22 L5 22 L2 7Z" fill="${a}" stroke="${b}" stroke-width="1.6"/><path d="M10 0 L10 22 M2 7 L18 7" stroke="${b}" stroke-width=".9" opacity=".6"/><path d="M6 6 L9 3" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".9"/></svg>`; };
  const html = (u, n = 2) => { const p = parts(u).slice(0, n); return p.length ? p.map(([k, c]) => `<span class="ls-amt">${icon(k, 16)}${c.toLocaleString('en-US')} ${k}</span>`).join(' ') : `<span class="ls-amt">${icon('下品', 16)}0</span>`; };
  const top = u => { const p = parts(u); return p.length ? p[0][0] : '下品'; };
  if (!document.getElementById('lsCss')) { const st = document.createElement('style'); st.id = 'lsCss';
    st.textContent = '.ls-ic{vertical-align:-4px;margin-right:2px}.ls-ic.top{filter:drop-shadow(0 0 4px #ffd43b)}.ls-amt{white-space:nowrap}'; document.head.appendChild(st); }
  return { GR, full, all, html, icon, top, COL, nm, COIN: LS_RATE.coin, SELL: LS_RATE.sell };
})();
/* 單字王 冒險版 — 遊戲層（金幣、裝備、角色、PvP、開場劇情）
   原創方塊像素風格。學習流程（app.js）只在幾個地方呼叫 Game.xxx，關掉遊戲模式就完全不影響學習。 */

const Game = (() => {
  const KEY = 'jhvocab-game:rpg';
  const SLOTS = ['weapon', 'helmet', 'chest', 'legs', 'boots', 'shield', 'cape', 'wings'];
  const SLOT_NAME = { weapon: '武器', helmet: '頭盔', chest: '胸甲', legs: '護腿', boots: '靴子', shield: '盾牌', cape: '披風', wings: '飛行裝備' };
  // 材質顏色（原創配色）
  const MAT = {
    wood: { n: '木頭', c: '#a8743f', d: '#6e4a27', l: '#c99a62' },
    leather: { n: '皮革', c: '#a8643a', d: '#7a4223', l: '#c98458' },
    stone: { n: '石頭', c: '#8f9399', d: '#62666c', l: '#b4b8bd' },
    iron: { n: '鐵', c: '#d9dde2', d: '#9aa1aa', l: '#ffffff' },
    diamond: { n: '鑽石', c: '#4fe3dc', d: '#1fa9a3', l: '#b8fffb' },
    star: { n: '星耀', c: '#a56bff', d: '#6a35d1', l: '#e2ccff' },
    red: { n: '紅', c: '#d8433a', d: '#962a24', l: '#f07a72' },
    sky: { n: '天藍', c: '#3f8fe0', d: '#24609e', l: '#8cc4ff' },
    cloth: { n: '布', c: '#e8e2d0', d: '#b3ab95', l: '#ffffff' },
    // 淬鍊後的顏色（原創）；g＝光暈
    xuan: { n: '玄鐵', c: '#55627a', d: '#2f3a4f', l: '#a5d8ff', g: '#74c0fc' },
    qing: { n: '青冥', c: '#38d9a9', d: '#0c8a6c', l: '#c3fae8', g: '#63e6be' },
    zixiao: { n: '紫霄', c: '#9775fa', d: '#5f3dc4', l: '#ffe066', g: '#d0bfff' },
    // 第二階淬鍊（仙界碎片，2026-12-19 使用者）：原本的顏色，亮的地方和光暈變金色
    xuan2: { n: '極・玄鐵', c: '#55627a', d: '#2f3a4f', l: '#ffe066', g: '#ffd43b' },
    qing2: { n: '極・青冥', c: '#38d9a9', d: '#0c8a6c', l: '#ffe066', g: '#ffd43b' },
    zixiao2: { n: '極・紫霄', c: '#9775fa', d: '#5f3dc4', l: '#fff3bf', g: '#ffd43b' },
    founder: { n: '開山', c: '#c92a2a', d: '#8f1d1d', l: '#ffd43b' },
  };
  // 裝備表：價格依「一組 10 字 × 5 種題型 = 50 題，首次答對 1000」設計。
  // 對戰前要穿齊基本裝備（頭盔、胸甲、護腿、靴子＋武器）。最便宜一套（皮革＋木劍）10,500。
  // 一組答對 75%（約 37,500 + 訂正獎勵）買得起 鑽石頭盔 25,000 + 木劍 3,000 + 皮革胸甲／護腿／靴子 6,000 = 34,000。
  const ITEMS = [
    { id: 'sw_wood', s: 'weapon', m: 'wood', kind: 'sword', n: '木劍', p: 3000, atk: 4 },
    { id: 'sw_stone', s: 'weapon', m: 'stone', kind: 'sword', n: '石劍', p: 9000, atk: 6 },
    { id: 'sw_iron', s: 'weapon', m: 'iron', kind: 'sword', n: '鐵劍', p: 22000, atk: 9 },
    { id: 'hm_iron', s: 'weapon', m: 'iron', kind: 'hammer', n: '鐵重錘', p: 48000, atk: 12 },
    { id: 'sw_dia', s: 'weapon', m: 'diamond', kind: 'sword', n: '鑽石劍', p: 64000, atk: 14 },
    { id: 'hm_dia', s: 'weapon', m: 'diamond', kind: 'hammer', n: '鑽石重錘', p: 120000, atk: 18 },
    { id: 'sw_star', s: 'weapon', m: 'star', kind: 'sword', n: '星耀劍', p: 170000, atk: 21 },
    { id: 'hm_star', s: 'weapon', m: 'star', kind: 'hammer', n: '星耀重錘', p: 280000, atk: 26 },

    { id: 'he_leather', s: 'helmet', m: 'leather', n: '皮革頭盔', p: 1500, def: 1 },
    { id: 'he_stone', s: 'helmet', m: 'stone', n: '石頭頭盔', p: 6000, def: 2 },
    { id: 'he_iron', s: 'helmet', m: 'iron', n: '鐵頭盔', p: 14000, def: 3 },
    { id: 'he_dia', s: 'helmet', m: 'diamond', n: '鑽石頭盔', p: 25000, def: 5 },
    { id: 'he_star', s: 'helmet', m: 'star', n: '星耀頭盔', p: 85000, def: 7 },

    { id: 'ch_leather', s: 'chest', m: 'leather', n: '皮革胸甲', p: 2500, def: 2 },
    { id: 'ch_stone', s: 'chest', m: 'stone', n: '石頭胸甲', p: 9600, def: 3 },
    { id: 'ch_iron', s: 'chest', m: 'iron', n: '鐵胸甲', p: 22400, def: 5 },
    { id: 'ch_dia', s: 'chest', m: 'diamond', n: '鑽石胸甲', p: 51200, def: 8 },
    { id: 'ch_star', s: 'chest', m: 'star', n: '星耀胸甲', p: 136000, def: 11 },

    { id: 'lg_leather', s: 'legs', m: 'leather', n: '皮革護腿', p: 2000, def: 1 },
    { id: 'lg_stone', s: 'legs', m: 'stone', n: '石頭護腿', p: 8400, def: 2 },
    { id: 'lg_iron', s: 'legs', m: 'iron', n: '鐵護腿', p: 19600, def: 4 },
    { id: 'lg_dia', s: 'legs', m: 'diamond', n: '鑽石護腿', p: 44800, def: 7 },
    { id: 'lg_star', s: 'legs', m: 'star', n: '星耀護腿', p: 119000, def: 10 },

    { id: 'bt_leather', s: 'boots', m: 'leather', n: '皮革靴子', p: 1500, def: 1 },
    { id: 'bt_stone', s: 'boots', m: 'stone', n: '石頭靴子', p: 4800, def: 1 },
    { id: 'bt_iron', s: 'boots', m: 'iron', n: '鐵靴子', p: 11200, def: 2 },
    { id: 'bt_dia', s: 'boots', m: 'diamond', n: '鑽石靴子', p: 25600, def: 4 },
    { id: 'bt_star', s: 'boots', m: 'star', n: '星耀靴子', p: 68000, def: 6 },

    { id: 'sh_wood', s: 'shield', m: 'wood', n: '木盾', p: 4500, def: 2 },
    { id: 'sh_iron', s: 'shield', m: 'iron', n: '鐵盾', p: 20000, def: 4 },
    { id: 'sh_dia', s: 'shield', m: 'diamond', n: '鑽石盾', p: 54000, def: 7 },
    { id: 'sh_star', s: 'shield', m: 'star', n: '星耀盾', p: 140000, def: 10 },

    { id: 'cp_red', s: 'cape', m: 'red', n: '紅色披風', p: 8000, def: 1 },
    { id: 'cp_sky', s: 'cape', m: 'sky', n: '天藍披風', p: 8000, def: 1 },
    { id: 'cp_star', s: 'cape', m: 'star', n: '星耀披風', p: 30000, def: 2 },

    { id: 'wg_cloth', s: 'wings', m: 'cloth', n: '滑翔翼', p: 60000, spd: 4 },
    { id: 'wg_star', s: 'wings', m: 'star', n: '星耀飛翼', p: 220000, spd: 8 },
    // 送的，不賣：更新前就在玩的「開山弟子」限定披風（2026-12-14 使用者）
    { id: 'cp_founder', s: 'cape', m: 'founder', n: '開山弟子披風', p: 0, def: 2, gift: true },
  ];
  /* ---------- 淬鍊（2026-12-14 使用者）：鐵、鑽石、星耀的裝備可以花靈石淬鍊，換新名字、新顏色、加光暈 ----------
     原本的裝備不收走；淬鍊後兩種外觀隨時切換。要到某個境界才能淬鍊（單字量），已經買的裝備都不鎖。
     cost＝幾顆下品靈石（10＝1 中品）；ri＝要到第幾個大境界（1 築基、2 結丹、3 元嬰） */
  const RTIER = { iron: { n: '玄鐵', m: 'xuan', ri: 1, pt: 200, cost: 2 }, diamond: { n: '青冥', m: 'qing', ri: 2, pt: 600, cost: 5 }, star: { n: '紫霄', m: 'zixiao', ri: 3, pt: 1200, cost: 10 } };
  // 一階淬鍊還要靈魚池的寶石（2026-12-21 使用者「要升級一階武器 應該還需一些這邊的石頭?或1顆碎仙晶?」）：鐵→3 顆珊瑚石、鑽石→3 顆藍寶石、星耀→3 顆紫水晶；
  //   寶石不夠可以改用 1 片仙界碎片代替那 3 顆寶石。寶石存在靈魚池存檔（fish.js Tank.gems／Tank.useGems）
  //   護具（武器以外）：玄鐵級 3 顆金幣石、青冥級 3 顆月光石、紫霄級 3 顆琥珀（2026-12-21 使用者「護具呢」）。只是額外材料：練字點數不夠就不能淬鍊
  const RGEM_W = { iron: 'clown', diamond: 'tang', star: 'jelly' }, RGEM_A = { iron: 'gold', diamond: 'angel', star: 'puffer' }, RGEM_N = 3, RGEM_XF = 1;
  const rgemOf = it => (it.s === 'weapon' ? RGEM_W : RGEM_A)[it.m];
  const RGEM_NM = { clown: ['珊瑚石', '養小丑魚，每餵飽 3 天在缸底撿'], tang: ['藍寶石', '養藍倒吊，每餵飽 3 天在缸底撿'], jelly: ['紫水晶', '養水母，每餵飽 3 天在缸底撿'], gold: ['金幣石', '養金魚，每餵飽 3 天在缸底撿'], angel: ['月光石', '養神仙魚，每餵飽 3 天在缸底撿'], puffer: ['琥珀', '養河豚，每餵飽 3 天在缸底撿'] };
  const tankGems = sp => { try { return typeof Tank !== 'undefined' && Tank.gems ? Tank.gems(sp) : null; } catch (e) { return null; } };   // null＝靈魚池還沒載入
  const RNOUN = { sword: '靈劍', hammer: '靈錘', helmet: '冠', chest: '法袍', legs: '護腿', boots: '雲靴', shield: '靈盾', cape: '披風', wings: '飛翼' };
  const REALM_N = ['練氣', '築基', '結丹', '元嬰', '化神', '煉虛', '合體', '大乘', '渡劫'];
  const myRi = () => { try { return window.Growth && Growth.ri ? Growth.ri() : 0; } catch (e) { return 0; } };
  // 一階淬鍊門檻（2026-12-20 使用者「不要綁境界，綁練習＋複習點」「門檻點數變成兩倍」）：累積練習＋複習點數（試煉榜的算法，不分週、不扣點）：玄鐵 200、青冥 600、紫霄 1,200
  const myPts = () => { try { return window.Growth && Growth.pts ? Growth.pts() : 0; } catch (e) { return 0; } };
  const myWPts = () => { try { return window.Growth && Growth.wpts ? Growth.wpts() : myPts(); } catch (e) { return 0; } };   // 字訣術只看單字點（新字＋複習），淬鍊看總修練點（PTS20261221）
  // 我的角色看得到自己的練字點數＋下一個淬鍊門檻還差多少（2026-12-20 使用者）
  const ptsLine = () => { const p = myPts(), L = [[200, '玄鐵淬鍊'], [600, '青冥淬鍊和極・玄鐵'], [1200, '紫霄淬鍊'], [1800, '極・青冥'], [3600, '極・紫霄']]   /* 二階＝一階的 3 倍（2026-12-20 使用者） */, nx = L.find(x => x[0] > p);
    return `<span class="g-ptsl" style="display:block;margin-top:4px"><span style="white-space:nowrap">📝 修練點 <b>${p.toLocaleString()}</b></span>${nx ? `<span class="muted">（再 ${(nx[0] - p).toLocaleString()} 點可以${nx[1]}）</span>` : ''}</span>`; };   // 自己一排（FIX20261222，2026-12-22 使用者「可以併下一排」）
  const refName = it => RTIER[it.m].n + (it.kind ? RNOUN[it.kind] : RNOUN[it.s]);
  const refd = it => it && RTIER[it.m] ? { ...it, m: RTIER[it.m].m, n: refName(it), atk: it.atk && it.atk + 2, def: it.def && it.def + 1, spd: it.spd && it.spd + 2, rf: 1 } : it;
  // 自己身上的裝備：淬鍊過、又沒切回原本外觀 → 用淬鍊後的樣子
  // 第二階淬鍊（2026-12-19 使用者「要蒐集仙界碎片才能第二階淬鍊」「都可以 但需要的仙界碎片不一樣」）：先淬鍊過一階；
  // 要 XF_NEED[部位] 片仙界碎片＋1 顆星辰石；名字前加「極・」、金色光暈、能力再升一級
  // 仙界碎片只從單字術的小說閱讀測驗拿（每章答完固定 1 片，以後加文法）：記在 G.xf
  // 熔爐（2026-12-19 使用者「熔爐讓他先去買好了」「1個星辰石」）：放 10 片字訣碎片煉出字訣術第一層＝攻擊時 10% 機會連擊兩次（戰力×1.1）
  // 玄鐵爐（2026-12-19 使用者）：開寶箱有機會掉玄鐵碎片（G.xt）；集滿 10 片後再練 20 組單字（新學、複習都算，G.xtq）就能淬鍊成玄鐵爐＝自己做的熔爐（G.lu=2）
  const RBD_NEED = 10;   // 紅豆丹碎片：10 片放進玄鐵爐煉成 1 顆紅豆丹
  const XT_NEED = 10, XT_Q = 20, luName = () => '玄鐵爐'   /* 2026-12-19 使用者：爐子只有玄鐵爐 */, xtTick = n => { if ((G.xt || 0) >= XT_NEED) G.xtq = (G.xtq || 0) + n; };
  const LU_LS = 1000 /* 2026-12-19 使用者：星辰石太貴，改 1 顆極品靈石 */, ZJ_NEED = 10;
  /* 字訣術十層（2026-12-20 使用者「總共有十層」「每讀 3 章晉一級」「大圓滿要突破字訣術就變成御字訣術」「字打的時候就 100% 中，畫面會變成很多字」）
     讀完小說第 1 章（任一版本的第一章）拿到「父親的書」＝第 1 層；之後每讀完 3 章（閱讀測驗答完）升一層，第 10 層＝大圓滿
     別的版本讀過的同一課只算半章（跟其他獎勵一樣）；層數只會升不會降（G.zjL）
     第 10 層後在玄鐵爐放 ZJ_NEED 片字訣碎片突破成「字訣術・圓滿」（G.zjL＝11）：60%、連擊加 50%、飛劍是第 10 層的兩倍（使用者改：100% 必中留給以後文法解鎖的「御字術」）
     機率：第 1 層 25%，每層 +3%，第 10 層 52%；第 2 層起連擊那一下再加傷害（每層 +2%，第 10 層 +18%）
     戰力倍數：第 1 層 1.25、第 10 層 1.61、圓滿 1.9（之前的三層：第 1 層＝1、第 2 層＝5、第 3 層＝10） */
  const ZJ_FIRST = ['kangxuan_7a_l01', 'nanyi_7a_l01', 'hanlin2_7a_l01', 'hanlin_8a_l05', 'longteng2_b1_l01'];
  const zjLv = () => G.zjL || 0;
  const zjRateL = L => (L >= 11 ? 0.6 : L > 0 ? 0.22 + 0.03 * L : 0), zjBonL = L => (L >= 11 ? 0.5 : L < 2 ? 0 : 0.02 * (L - 1));   // 2026-12-20 使用者：突破後叫「字訣術・圓滿」，只是劍更多更強，100% 必中留給以後的「御字術」（文法）
  const zjRate = () => zjRateL(zjLv());
  const zjMult = () => (zjLv() ? 1 + zjRateL(zjLv()) * (1 + zjBonL(zjLv())) : 1);
  const zjName = L => (L >= 11 ? '字訣術・圓滿' : `字訣術第 ${L} 層`);
  const zjTxt = L => (L >= 11 ? '攻擊時有 60% 機會連擊兩次，連擊那一下傷害再加 50%，飛出的字劍是第 10 層的兩倍' : `攻擊時有 ${Math.round(zjRateL(L) * 100)}% 機會連擊兩次${zjBonL(L) ? `，連擊那一下傷害再加 ${Math.round(zjBonL(L) * 100)}%` : ''}`);
  // 讀了幾章：單字術存檔 novelqd（閱讀測驗答完、答對 7 成以上才記）；照答完的日期排，別的版本同一課算半章
  const zjRead = () => { let qd = {}; try { qd = (JSON.parse(localStorage.getItem('jhvocab-game:cnnread') || 'null') || {}).novelqd || {}; } catch (e) { /* */ }
    const sk = c => (/^(kangxuan|nanyi|hanlin2)_/.test(c) ? c.replace(/^[a-z0-9]+_/, '') : c), seen = new Set(); let u = 0;
    for (const c of Object.keys(qd).sort((a, b) => String(qd[a]).localeCompare(String(qd[b])) || a.localeCompare(b))) { u += seen.has(sk(c)) ? 0.5 : 1; seen.add(sk(c)); }
    return { u, book: Object.keys(qd).some(c => ZJ_FIRST.includes(c)) }; };
  /* 2026-12-20 使用者「單字點來決定哪一層字訣術（但要拿到書之後才能突破第幾層）」：字訣術改看單字點（練習＋複習點數，跟淬鍊同一套）
     讀小說改升「神識」（使用者：單字→字訣術、文法→御字術、閱讀→神識）；之前讀小說升到的字訣術層數照留（不降級） */
  const ZJ_PT = [0, 0, 300, 700, 1200, 1800, 2500, 3300, 4200, 5200, 6500];
  const zjCalc = () => { if (!zjRead().book) return 0; const p = myWPts(); let L = 1; while (L < 10 && p >= ZJ_PT[L + 1]) L++; return L; };
  const zjLeft = () => { const L = zjLv(); return L && L < 10 ? Math.max(1, ZJ_PT[L + 1] - myWPts()) : 0; };   // 再幾點升下一層
  /* 神識（2026-12-20 使用者）：讀小說升層。第 1 章老周「有些光是很安靜的，要用聽的」開啟＝第 1 層，之後每 5 章升一層（別的版本同一課算半章），第 10 層
     神識・圓滿：第 10 層＋讀到 9上 L2 拿到阿凱的「比武小本子」（記對手的小習慣）就突破
     效果：每層暴擊 +1%（暴擊那一下 ×1.5）、閃避 +0.5%；圓滿 暴擊 12%、閃避 6%。戰力倍數＝(1＋暴擊×0.5)÷(1－閃避)：第 10 層 1.105、圓滿 1.128 */
  const sxLv = () => G.sxL || 0;
  const sxCrit = L => (L >= 11 ? 0.12 : 0.01 * L), sxDodge = L => (L >= 11 ? 0.06 : 0.005 * L);
  const sxMult = () => { const L = sxLv(); return L ? (1 + sxCrit(L) * 0.5) / (1 - sxDodge(L)) : 1; };
  const sxName = L => (L >= 11 ? '神識・圓滿' : `神識第 ${L} 層`);
  const sxTxt = L => `看穿敵人的破綻：暴擊 ${Math.round(sxCrit(L) * 100)}%（暴擊那一下傷害 ×1.5）、閃避 ${Math.round(sxDodge(L) * 1000) / 10}%`;
  const sxBook = () => { let qd = {}; try { qd = (JSON.parse(localStorage.getItem('jhvocab-game:cnnread') || 'null') || {}).novelqd || {}; } catch (e) { /* */ } return Object.keys(qd).some(c => /^(kangxuan|nanyi|hanlin2)_9a_l02$/.test(c)); };
  const sxCalc = () => { const r = zjRead(); if (!r.book) return 0; const L = Math.min(10, 1 + Math.floor((r.u - 1) / 5)); return L >= 10 && sxBook() ? 11 : L; };   // 2026-12-20 使用者：每 5 章升一層
  const sxLeft = () => { const r = zjRead(), L = sxLv(); return L && L < 10 ? Math.max(0.5, 5 * L + 1 - r.u) : 0; };
  const fog8 = () => { try { return Object.keys((JSON.parse(localStorage.getItem('jhvocab-game:cnnread') || 'null') || {}).novelqd || {}).some(c => /_8a_l06$/.test(c)); } catch (e) { return false; } };
  // 清心術（2026-12-21 使用者）：今日複習全部完成那天得 1 枚清心印（cnnread 存檔 qxd {日期: 組數}，冒險版和單字術同一份）
  //   3 印第一層 受傷 −3%｜7 印第二層 −6%＋彩虹魚｜15 印第三層 −10%＋擋住幽冥霧｜30 印練成 −15%＋稱號「清心真人」
  const QX = [[3, 0.03, '第一層'], [7, 0.06, '第二層'], [15, 0.10, '第三層'], [30, 0.15, '練成']];
  const qxN = () => { try { return Object.keys((JSON.parse(localStorage.getItem('jhvocab-game:cnnread') || 'null') || {}).qxd || {}).length; } catch (e) { return 0; } };
  const qxLv = (n = qxN()) => QX.filter(q => n >= q[0]).length;
  const qxRed = L => (L ? QX[L - 1][1] : 0);
  const qxMult = () => 1 / (1 - qxRed(qxLv()));   // 受到的傷害少 x% → 戰力換算成 1/(1−x)（跟神識閃避一樣）
  const qxName = L => (L >= 4 ? '清心術・練成' : `清心術${QX[L - 1][2]}`);
  const qxNext = n => { const q = QX.find(q => n < q[0]); return q ? q[0] - n : 0; };
  const qxTxt = () => { const n = qxN(), L = qxLv(n), nx = qxNext(n);
    return `清心印 ${n} 枚・${L ? `${qxName(L)}：對戰受到的傷害少 ${Math.round(qxRed(L) * 100)}%${L >= 3 ? '，不怕幽冥霧' : ''}` : '清心術還沒入門'}${nx ? `（再 ${nx} 枚升${L ? '下一層' : '第一層'}）` : ''}。今日複習全部完成，每天得 1 枚。`; };
  // 升層的獎勵（不管在哪個網站得到印，打開冒險版／我的角色時補發）：第二層送彩虹魚（只送一次）
  function qxSync() {
    if (!G.on) return;
    const L = qxLv();
    if (L > (G.qxL || 0)) { G.qxL = L; save(true); }
    if (L >= 2 && !G.qxFish && typeof Tank !== 'undefined' && Tank.giftFish) { if (Tank.giftFish('rainbow', 0, 0)) { G.qxFish = 1; save(true); setTimeout(() => { try { toast('🌈 清心術第二層：彩虹魚住進你的靈魚池了！', 3500); } catch (e) { /* */ } }, 1800); } }
  }
  // cnnread 呼叫：今天剛拿到第 n 枚清心印（M＝今天的複習組數）→ 每組 2,000 金幣（最多 10 組）、魚缸慶祝、恭喜畫面
  function qxSeal(M, day, n) {
    if (!G.on) return 0;
    const coins = earn('qxy:' + day, 2000 * Math.min(10, M || 1)) || 0;
    try { localStorage.setItem('jhvocab-game:qxparty', day); } catch (e) { /* */ }
    qxSync();
    let bao = 0;   // 保底（2026-12-21 使用者「完成今日複習也送一片…不重疊」）：今天還沒從複習拿到拼圖 → 送 1 片
    try { const d = twDay(), w = wsDay(d); if (!G.dg || G.dg.d !== d) G.dg = { d, n: 0, r: 0 }; if (!((G.dg.kr || 0) + w.kr)) { G.dg.kr = 1; G.kp = (G.kp || 0) + 1; bao = 1; save(true); } } catch (e) { /* */ }
    const items = [];   // 今天實際拿到的其他獎品（獎品總結）
    if (qxTk(day)) items.push('🎟️ 活動券 1 張（完成今日複習）');
    try { const d = twDay(), w = wsDay(d), g = G.dg && G.dg.d === d ? G.dg : {};
      if (g.t2 || w.t2) items.push('🎫 特級活動券 1 張');
      if (g.ss || w.ss) items.push('🌟 特級天機寶鼎 1 次');
      const kp = (g.kn || 0) + (g.kr || 0) + w.kn + w.kr; if (kp) items.push(`🧩 鑰匙拼圖 ${kp} 片${bao ? '（含完成今日複習 1 片）' : ''}`); } catch (e) { /* */ }
    if (window.QxRite) window.QxRite.show(n, coins, items); else toast(`🌸 今日複習全部完成！得到第 ${n} 枚清心印，加碼 ${coins.toLocaleString()} 金幣`, 4000);
    hud();
    return coins;
  }
  const fogFree = () => fog8() || qxLv() >= 3;   // 清心術第三層也擋得住幽冥霧
  const fogM = B => (B && B.fog && !fogFree() ? 0.85 : 1);   // 幽冥霧：沒讀完八上（也沒有清心術第三層），打鬼王戰力 ×0.85
  function zjSync(show = true) {
    const old = zjLv(), leg = { 1: 1, 2: 5, 3: 10 }[G.zj] || 0;
    const L = old >= 11 ? 11 : Math.max(old, zjCalc(), leg);
    const so = G.sxL, S = Math.max(so || 0, sxCalc());
    let sh = 0; const K = 'jhvocab-game:cnnread'; let cr = {}; try { cr = JSON.parse(localStorage.getItem(K) || '{}') || {}; sh = +cr.sxShown || 0; } catch (e) { /* */ }
    if (L !== old) { G.zjL = L; save(true); if (show && L > old) zjCelebrate(L); }
    if (S !== (so || 0) || so == null) { G.sxL = S; save(true);
      // 小說頁已經跳過這一層的神識畫面（單字術存檔 sxShown）就不再跳；舊玩家第一次：一次補算
      if (S > sh) { try { cr.sxShown = S; localStorage.setItem(K, JSON.stringify(cr)); } catch (e) { /* */ } }
      if (show && S > (so || 0) && S > sh) setTimeout(() => sxCelebrate(S, so == null ? zjRead().u : 0), L > old ? 600 : 0); }
    return L;
  }
  function sxCelebrate(S, n) {   // 神識升層（n＞0：舊玩家第一次補算「你讀過的 N 章…」）
    celebrate('👂', S >= 11 ? '大突破！神識・圓滿' : n ? `你讀過的 ${Math.round(n)} 章讓你領悟了神識第 ${S} 層！` : `恭喜領悟神識第 ${S} 層！`,
      (S === 1 && !n ? '<p style="margin:4px 0">老周說：「有些光是很安靜的，要用聽的，不是用看的。」你聽見了安靜的光。</p>' : S >= 11 ? '<p style="margin:4px 0">你翻開自己的比武小本子，對手的小習慣一個一個都記在上面。</p>' : '') + `<p style="max-width:22em;margin:6px 0;opacity:.95">${sxTxt(S)}</p>`,
      S < 10 ? `再讀 ${sxLeft()} 章小說，神識就能再升一層` : S === 10 ? '讀到九上第 2 課，拿到「比武小本子」就能突破成「神識・圓滿」' : '', '#0b2a4a');
  }
  function celebrate(icon, title, body, next, bg) {
    const d = document.createElement('div'); d.className = 'g-celeb';
    d.style.cssText = `position:fixed;inset:0;z-index:2147483000;background:radial-gradient(circle,${bg || '#4a3500'}f0,#000e);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-align:center;padding:24px`;
    d.innerHTML = `<div style="font-size:72px;line-height:1;animation:gzjpop .6s ease-out">${icon}</div>
      <div style="font-size:1.6em;font-weight:800;color:#ffd666;text-shadow:0 0 14px #f2c94c;margin:12px 0 6px">${title}</div>${body}
      ${next ? `<p class="small" style="opacity:.75;margin:4px 0">${next}</p>` : ''}
      <button class="btn primary" style="margin-top:16px;font-size:1.1em;padding:10px 28px">太好了！</button>`;
    zjCss(); document.body.appendChild(d); try { winSound(); } catch (e) { /* */ }
    d.querySelector('button').onclick = () => { d.remove(); try { hud(); } catch (e) { /* */ } };
  }
  function zjCss() { if (!document.getElementById('gzjcss')) { const st = document.createElement('style'); st.id = 'gzjcss'; st.textContent = '@keyframes gzjpop{0%{transform:scale(.2) rotate(-20deg);opacity:0}70%{transform:scale(1.25)}100%{transform:none;opacity:1}}.g-zjw{position:absolute;left:16%;font:800 15px system-ui,sans-serif;color:#ffe58a;text-shadow:0 0 6px #f2c94c,0 0 2px #000;white-space:nowrap;pointer-events:none;z-index:6;animation:gzjw .9s ease-in forwards}@keyframes gzjw{0%{left:16%;opacity:0;transform:scale(.7)}15%{opacity:1}100%{left:74%;opacity:0;transform:scale(1.15)}}'; document.head.appendChild(st); } }
  function zjCelebrate(L) {   // 全螢幕「恭喜提升字訣術第 N 層」
    celebrate('📜', L >= 11 ? '大突破！字訣術・圓滿' : `恭喜提升字訣術第 ${L} 層！`, (L === 1 ? '<p style="margin:4px 0">你得到了「父親的書」，學會了字訣術。</p>' : '') + `<p style="max-width:22em;margin:6px 0;opacity:.95">${zjTxt(L)}</p>`,
      L < 10 ? `再 ${zjLeft().toLocaleString()} 單字點（多背新字、多複習）就能再升一層` : L === 10 ? `在玄鐵爐放 ${ZJ_NEED} 片字訣碎片，就能突破成「字訣術・圓滿」` : '');
  }
  // 萬字訣：最近答對的單字（G.rw，最多 30 個 id），沒有就隨便挑
  const zjWords = () => { const all = (window.WORDS || []).concat(window.EXTRA_WORDS || []), by = new Map(all.map(w => [w.id, w.w]));
    const ws = (G.rw || []).map(i => by.get(i)).filter(Boolean); return ws.length >= 5 ? ws : ws.concat(all.slice(0, 400).map(w => w.w)).slice(0, 60); };
  const zjUpLine = () => { const L = zjLv();
    if (!L) return '';
    if (L < 10) return `<div class="g-statline small muted">⬆️ 單字點 ${myWPts().toLocaleString()} / ${ZJ_PT[L + 1].toLocaleString()}：多背新字、多複習，就能升到第 ${L + 1} 層</div>`;
    if (L === 10) return `<div class="g-statline small">✨ 第 10 層練滿了！${G.lu ? ((G.zf || 0) >= ZJ_NEED ? `<button class="btn primary small-btn" id="gZjUp">放 ${ZJ_NEED} 片字訣碎片，突破成字訣術・圓滿</button>` : `集滿 ${ZJ_NEED} 片字訣碎片（${G.zf || 0} / ${ZJ_NEED}），在玄鐵爐突破成字訣術・圓滿`) : `要有玄鐵爐，再用 ${ZJ_NEED} 片字訣碎片突破成字訣術・圓滿`}</div>`;
    return ''; };
  // 小說故事道具（2026-12-20 使用者）：讀完故事裡出現那個道具的那一課（任一版本）就送，每個帳號一次，不能買也不能賣
  const NIT = [
    { k: 'bell', e: '🔔', n: '靜心木鈴', les: '7a_l05', d: '挑戰魔王時先響一聲提醒，魔王的第一擊傷害減半' },
    { k: 'cloak', e: '🌫️', n: '霧隱衣', les: '7b_l03', d: '每天第一場戰鬥，自動閃過敵人一次攻擊' },
    { k: 'tea', e: '🍃', n: '葉療茶', les: '8a_l01', d: '快輸時自動喝一杯回 5% 的血。戰鬥中可用，打完不會少。', n0: 3 },
    { k: 'fire', e: '🔥', n: '火種', les: '8a_l05', d: '挑戰魔王時吃一顆，這一場攻擊力 ×1.3。戰鬥中可用，打完不會少。', n0: 3 },
    { k: 'stone', e: '🌑', n: '河靈石', les: '8b_l03', d: '戰鬥運氣變穩：本來就打得贏的仗，不會因為運氣差而輸' }];
  // SM1_20270101 哪一部的哪一課藏著哪一個道具（和 cnnread.js 的 nitOf 要一樣）
  const NIT_OF = (() => {
    const K = ['bell', 'cloak', 'tea', 'fire', 'stone'], J = '7a_l05 7b_l03 8a_l01 8a_l05 8b_l03', JN = '7a_l02 7b_l03 8a_l01 8a_l05 8b_l03', B = 'b1_l03 b2_l03 b3_l03 b4_l03 b5_l03', L = 'l03 l05 l07 l09 l11', C = 'ch05 ch10 ch15 ch20 ch25', S7 = '002 003 005 006 007';
    const T = { kangxuan: J, nanyi: J, hanlin: J, hanlin2: J, anim: J, jkshort: JN, jnshort: JN,
      longteng: B, longteng2: B, sanmin: B, sanmin2: 'b1_l03 b2_l03 b3_l03 b4_l03 b4_l08', hanlinsh: B, ltshort: B, hlshort: B, smshort: B, syshort: B, ddshort: B, lvshort: B, lwshort: B,
      elshort: L, deshort: L, zhshort: L, tfshort: 'c05 c10 c15 c20 c25', ieshort: 'v1_l03 v1_l05 v2_l03 v3_l03 v4_l03', toshort: 'v1_l02 v1_l03 v2_l02 v3_l01 v3_l03',
      huikao: '005 030 055 080 105', toefl: '005 020 035 050 065', tfn: C, tfn2: C, tfn3: C, sand: S7, shop: S7 };
    return ch => { const m = /^([a-z]+\d?)_(.+)$/.exec(String(ch || '')), l = m && Object.prototype.hasOwnProperty.call(T, m[1]) ? T[m[1]].split(' ') : []; return l.length ? K[l.indexOf(m[1] === 'anim' ? m[2].replace(/^[hkn]/, '') : m[2])] || '' : ''; };
  })();
  const nit = k => (G.it || {})[k] || 0;   // 永久道具 1／消耗品剩幾個
  // 故事道具格（2026-12-20 使用者）：5 格，還沒拿到是灰色剪影＋「傳說藏在小說裡……」，拿到的亮起來（不寫哪一課，保留驚喜）
  const nitSlots = () => { const got = t => nit(t.k) || (G.itg || {})[t.k];
    return `<div class="g-nit" style="margin:8px 0 2px"><div class="small" style="margin-bottom:4px">📖 機緣道具 <b>${NIT.filter(got).length}</b> / ${NIT.length}${NIT.every(got) ? '・全部找到了！' : '・機緣藏在小說裡……'}</div><div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;max-width:330px">${NIT.map(t => got(t)
      ? `<span title="${t.n}：${t.d}" style="display:inline-flex;flex-direction:column;align-items:center;padding:4px 0;min-width:0;border-radius:10px;background:#fff8e1;border:2px solid #f2c94c;box-shadow:0 0 8px #f2c94c88"><span style="font-size:1.6em;line-height:1.2">${t.e}</span><span style="font-size:.7em;color:#5c4400;white-space:nowrap">${t.n}${t.n0 ? ` ${nit(t.k)}` : ''}</span></span>`
      : `<span title="還沒找到" style="display:inline-flex;flex-direction:column;align-items:center;padding:4px 0;min-width:0;border-radius:10px;background:#0000001a;border:2px dashed #8888"><span style="font-size:1.6em;line-height:1.2;filter:grayscale(1) brightness(0);opacity:.35">${t.e}</span><span style="font-size:.7em;opacity:.6">？？？</span></span>`).join('')}</div></div>`; };
  const RBP_LS = 10000, RBP_X = 1.1, RBP_H = 10;   // 紅豆丹：1 顆星辰石（1 萬顆下品）；2026-12-19 使用者改成回 10% 血一次≈戰力 1.1 倍（原本回滿 1.5 倍）
  const XF_NEED = {}, XF_LS = 1000;   /* 2026-12-20 使用者：二階改成 1 顆極品靈石＋3 片仙界碎片 */   // 2026-12-19 使用者：先萬用，每個部位都是 10 片（以後再分）
  const xfNeed = it => XF_NEED[it.s] || 3;
  const refd2 = it => { const r = refd(it); return r && r.rf ? { ...r, m: r.m + '2', n: '極・' + r.n, atk: r.atk && r.atk + 2, def: r.def && r.def + 1, spd: r.spd && r.spd + 2, rf: 2 } : r; };
  const eff = it => (it && (G.rf || {})[it.id] && !(G.rfOff || {})[it.id]) ? ((G.rf2 || {})[it.id] ? refd2(it) : refd(it)) : it;
  const ITEM = Object.fromEntries(ITEMS.map(x => [x.id, x]));
  /* 2026-12-20 使用者「滿級裝備＋9 成就必贏」：戰力改成 星錘霸主 1,200、幽冥鬼王 1,450、血煞魔尊 1,850（魔王 1,250＋妖獸 600）
     後面的魔王（2026-12-19 使用者：「C 當二階，有野獸的當三階」）：打贏前一隻才會出現，卡片自動換
     第二隻 幽冥鬼王：約 1,970（字訣術改 10% 後調整）＝全部道具（第二階淬鍊、紅豆丹、字訣術）帶齊也要答對率接近 100% 才每次都贏
     2026-12-20 使用者「85% 答對率加上字訣術就要能贏」「還得紅豆丹」：字訣術改三層後重調
       幽冥鬼王 1,500＝全套極・星耀＋答對率 85%＋字訣術第 1 層＋1 顆紅豆丹 → 每次都贏（沒有紅豆丹約 8 成）
       血煞魔尊 1,900（魔王 1,300＋妖獸 600）＝同樣條件但字訣術要第 3 層 → 每次都贏（第 2 層約 3 成）
     2026-12-20 第四次（使用者「八上結束才能贏」）：幽冥鬼王 2,550＋幽冥霧（八上最後一課沒讀完 ×0.85）：答對率 85%＋字訣術・圓滿＋紅豆丹＋讀完八上（神識第 4 層）約 9 成；沒讀完八上 0%；字訣術第 10 層沒突破 2%；沒紅豆丹約 3 成
     2026-12-20 第三次（加神識）：幽冥鬼王 2,600＝答對率 85%＋字訣術・圓滿＋1 顆紅豆丹：沒有神識約 5 成、神識第 3 層約 75%、第 5 層約 86%、第 10 層幾乎必贏；字訣術第 10 層沒突破（神識第 10 層、紅豆丹）約 13%
     2026-12-20 使用者「幽冥鬼王要有 10 層圓滿」：字訣術改十層＋圓滿後重調（全套二階極・星耀、劍盾）
       幽冥鬼王 2,450＝答對率 85%＋字訣術・圓滿＋1 顆紅豆丹 → 約 9 成；第 10 層還沒突破（有紅豆丹）只有 2%
       血煞魔尊 9,000（魔王 6,000＋妖獸 3,000）：使用者「先設一個達不到的，以後中間再加小怪」→ 答對率 100%＋圓滿＋紅豆丹＋所有故事道具（約 5,100）也打不贏
     第三隻 血煞魔尊＋妖獸「噬月魘狼」：兩個一起出手，約 3,225（第二隻的 1.5 倍）＝魔王 2,150＋妖獸 1,075
     魔王的裝（幽冥、魔焰）只有魔王穿，商店沒有 */
  MAT.mo = { n: '魔焰', c: '#8a1c2c', d: '#3d0b14', l: '#ff8a5c', g: '#ff4d4d' };
  MAT.yin = { n: '幽冥', c: '#2b2f3a', d: '#0f1117', l: '#7cf7d4', g: '#38d9a9' };
  for (const x of ITEMS) if (x.m === 'star') { ITEM['mo_' + x.id] = { ...x, id: 'mo_' + x.id, m: 'mo', n: '魔焰' + x.n.replace('星耀', ''), p: 0 }; ITEM['yin_' + x.id] = { ...x, id: 'yin_' + x.id, m: 'yin', n: '幽冥' + x.n.replace('星耀', ''), p: 0 }; }
  const bEq = (k, w, sh) => ({ weapon: k + w, helmet: k + 'he_star', chest: k + 'ch_star', legs: k + 'lg_star', boots: k + 'bt_star', shield: sh ? k + 'sh_star' : null, cape: k + 'cp_star', wings: k + 'wg_star' });
  const BOSS2 = { id: 'b2', name: '幽冥鬼王', eq: bEq('yin_', 'sw_star', 1), skill: 1.7409, fog: 1, look: { skin: 3, shirt: 6, hair: 1 }, glow: '#38d9a9', desc: '從幽冥裡走出來的鬼王，劍和盾都冒著綠色的鬼火。牠藏在幽冥霧裡：要讀完小說八上（第 18 章），神識才聽得穿牠在哪裡。' };
  const BOSS3 = { id: 'b3', name: '血煞魔尊', beast: '噬月魘狼', eq: bEq('mo_', 'hm_star', 0), skill: 3.0886, beastP: 3000, look: { skin: 4, shirt: 2, hair: 1 }, glow: '#ff4d4d', desc: '背後跟著妖獸「噬月魘狼」，打起來是兩個一起出手。' };
  const BOSSES = () => [BOSS, BOSS2, BOSS3];
  const bossTop = () => ((G.boss || 0) > 0 ? ((G.boss2 || 0) > 0 ? 2 : 1) : 0);   // 打贏到第幾隻（0＝只能打星錘霸主）
  const curBoss = () => BOSSES()[G.bSel != null && G.bSel <= bossTop() ? G.bSel : bossTop()];   // G.bSel：回頭打以前的魔王
  const bossWins = b => (b === BOSS ? G.boss : b === BOSS2 ? G.boss2 : G.boss3) || 0;
  const bossPow = b => power(b.eq, b.skill) + (b.beastP || 0);
  const bossPic = (b, sc) => b.beast
    ? `<div class="g-b2pic" style="--s:${sc}">${beastSvg(sc * 1.45)}<div class="g-b2man">${avatar(b.eq, b.look, sc, { star: true })}</div></div>`
    : avatar(b.eq, b.look, sc, { star: true, ref: b === BOSS ? 2 : 0 });   // 星錘霸主穿的是極・星耀
  // 妖獸「噬月魘狼」（原創像素圖）：雙角、紅眼、一排白牙
  const BEAST_PX = ['....H.......................H...', '....HH....................HH....', '.....HH..................HH.....', '.....HHH................HHH.....', '......HHH..............HHH......', '......HKKK............KKKH......', '.......KKKK..........KKKK.......', '......KKKKKKKKKKKKKKKKKKKKK.....', '.....KKKDDDDDDDDDDDDDDDDDKKK....', '....KKDDDDDDDDDDDDDDDDDDDDDKK...', '...KKDDDEEEDDDDDDDDDDEEEDDDDKK..', '...KDDDEEYEEDDDDDDDDEEYEEDDDDK..', '..KKDDDDEEEDDDDDDDDDDEEEDDDDDKK.', '..KDDDDDDDDDDDDDDDDDDDDDDDDDDDK.', '..KDDDDDDDDDDKKKKKKDDDDDDDDDDDK.', '..KKDDDDDDDDKKDDDDKKDDDDDDDDDKK.', '...KDDDDDDDDKDDNNDDKDDDDDDDDDK..', '...KKDDDDDDDKDDDDDDKDDDDDDDDKK..', '....KDDTDTDTDTDTDTDTDTDTDDDDK...', '....KKDDDDDDDDDDDDDDDDDDDDDKK...', '.....KKDTDTDTDTDTDTDTDTDTDKK....', '......KKDDDDDDDDDDDDDDDDDKK.....', '....SSSKKKKKKKKKKKKKKKKKKSSS....', '..SSSSSSSSSSSSSSSSSSSSSSSSSSSS..', '.SSSSSSSSSSSSSSSSSSSSSSSSSSSSSS.', 'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS'];
  const BEAST_C = { H: '#d9c7a3', K: '#1a1026', D: '#3b2350', E: '#ff3355', Y: '#ffe066', N: '#140b1d', T: '#f1e7d0', S: '#3b235066' };
  const beastSvg = sc => `<svg class="px g-beastsvg" viewBox="0 0 32 26" width="${Math.round(32 * sc)}" height="${Math.round(26 * sc)}" shape-rendering="crispEdges" aria-hidden="true">${BEAST_PX.map((row, y) => [...row].map((ch, x) => (BEAST_C[ch] ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${BEAST_C[ch]}"/>` : '')).join('')).join('')}</svg>`;
  const QBIT = { listen: 1, zh: 2, fill: 4, cons: 8, spell: 16 };
  const PAY = { first: 500, fix: 200, review: 500, reviewFix: 100 };
  const BOSS = { name: '星錘霸主', eq: { weapon: 'hm_star', helmet: 'he_star', chest: 'ch_star', legs: 'lg_star', boots: 'bt_star', shield: null, cape: 'cp_star', wings: 'wg_star' }, skill: 0.8414, look: { skin: 1, shirt: 4, hair: 1 } };
  const OPP_NAMES = ['草原劍士', '礦坑阿土', '紅帽小隊長', '霜雪騎士', '沙漠遊俠', '熔岩戰士', '雲端騎士', '月光劍客', '方塊阿凱', '竹林小俠', '河岸守衛', '峽谷探險家', '黃昏騎士', '晨星劍士', '雷雲小將', '冰原遊俠'];
  const SKINS = ['#f1c27d', '#e0ac69', '#c68642', '#ffdbac', '#8d5524'];
  const SHIRTS = ['#3fa7d6', '#59cd90', '#ee6352', '#fac05e', '#7b6cf6', '#f78fb3', '#4ecdc4'];
  const HAIRS = ['#3b2a1a', '#1f1f1f', '#7a4a1f', '#c9a227', '#5a2e0e'];

  const DEF = () => ({ v: 1, on: true, intro: false, coins: 0, ls: 0, rf: {}, rfOff: {}, founder: 0, earned: 0, owned: [], eq: {}, q: {}, rv: {}, rvf: {}, tickets: [], spins: 0, sspins: 0, spq: 0, stk: { n: 0, t: 0 }, dup: {}, spx: {}, sspx: {}, pzx: {}, wins: 0, losses: 0, accHist: [], rvAcc: [], boss: 0, bossDay: -1, notified: 0, look: { skin: 0, shirt: 0, hair: 0 } });
  let G = DEF();

  let _raw = null;   // 這一頁最後讀到／存進去的那份原文：和這台現在存的不一樣＝別的分頁存過，或沒存進去
  const same = () => { try { return localStorage.getItem(KEY) === _raw; } catch (e) { return false; } };
  const load = () => {
    try { _raw = localStorage.getItem(KEY); if (window.Sync && Sync.mark) Sync.mark(KEY, _raw);   /* SAVEGUARD20261225 */ const raw = JSON.parse(_raw || 'null'); if (raw && raw.v) G = { ...DEF(), ...raw, eq: raw.eq || {}, look: { ...DEF().look, ...(raw.look || {}) } }; } catch (e) { /* 壞掉就重來 */ }
    for (const id in G.rf2 || {}) if (!(G.rf || {})[id]) delete G.rf2[id];   // 以前送出時留下來的二階標記（沒有一階）：清掉，不然重做一階會直接變二階
    if (!G.lu && (G.dup || {})['lu:1'] > 0) { G.lu = 2; if (!--G.dup['lu:1']) delete G.dup['lu:1']; }   // KEEPDUP20261226 自己那座送出、賣掉了，還有多的：拿一座來用
  };
  let _t = null;
  const save = now => {
    clearTimeout(_t);
    const run = () => { try { G.avs = thumb(); } catch (e) { /* */ } try { const s = JSON.stringify(G); localStorage.setItem(KEY, s); if (localStorage.getItem(KEY) === s) _raw = s; } catch (e) { /* ignore */ } };
    if (now) run(); else _t = setTimeout(run, 300);
  };
  const on = () => G.on;
  const fmt = n => Math.round(n).toLocaleString('en-US');
  // 上面一排的金幣用縮寫：120,400 → 120k（2026-12-15 使用者）
  const kfmt = n => { n = Math.max(0, Math.round(n)); return n >= 1e6 ? (Math.floor(n / 1e5) / 10) + 'M' : n >= 1e4 ? Math.floor(n / 1000) + 'k' : n >= 1000 ? (Math.floor(n / 100) / 10) + 'k' : String(n); };
  const avg = a => a.reduce((s, x) => s + x, 0) / a.length;

  /* ---------------- 戰力 ---------------- */
  function stats(eq) {
    let atk = 0, def = 0, spd = 0;
    // 2026-12-19 使用者「要設計從 100% 答對率才會贏開始，不足的用工具補足」：魔王穿第二階淬鍊（極・星耀）全套
    for (const s of SLOTS) { const it = eq === G.eq ? eff(ITEM[eq[s]]) : eq === BOSS.eq ? refd2(ITEM[eq[s]]) : ITEM[eq[s]]; if (it) { atk += it.atk || 0; def += it.def || 0; spd += it.spd || 0; } }
    return { atk, def, spd };
  }
  // 戰力 = 裝備（攻擊 × 防禦 × 飛行）× 答題實力（答對率的 1.5 次方，答對率太低就打不贏）
  const gearPower = eq => { const s = stats(eq); return (8 + s.atk) * (20 + s.def) * (1 + s.spd / 50); };
  const power = (eq, skill) => Math.round(gearPower(eq) * Math.pow(Math.max(0.05, skill), 1.5) / 2);

  // 依預算挑一套合理的裝備（給 AI 對手用）：每次買「每塊錢增加最多戰力」的升級
  function loadout(budget) {
    const eq = {};
    let left = budget;
    for (let guard = 0; guard < 40; guard++) {
      const base = gearPower(eq);
      let best = null, bestV = 0;
      for (const it of ITEMS) {
        const cur = ITEM[eq[it.s]];
        if (cur && cur.p >= it.p) continue;
        const cost = it.p - (cur ? cur.p * 0.5 : 0); // 汰換舊裝備當作折一半
        if (cost > left) continue;
        const v = (gearPower({ ...eq, [it.s]: it.id }) - base) / cost;
        if (v > bestV) { bestV = v; best = { it, cost }; }
      }
      if (!best) break;
      eq[best.it.s] = best.it.id; left -= best.cost;
    }
    return eq;
  }
  // 同級對手：等級 = 已贏的場數。預算約等於「每組答對約 65% 的同學」到這一級存的錢
  const level = () => G.wins + 1;   // 對戰等級（只有對戰用；對戰關著）
  // 角色等級（2026-12-14 使用者）：跟單字量走，兩種都寫：Lv.（1～99）＋修為境界（例：元嬰第五層）
  const wordLv = () => { try { const lv = Growth.lv(), rn = Growth.rname(); return lv && rn ? `Lv.<b>${lv}</b>・<b>${rn}</b>` : '單字量計算中…'; } catch (e) { return ''; } };   // 數字和修為境界頁一樣（growth.js 算好存的）
  // 對戰前一定要穿好的基本裝備
  const KIT = ['helmet', 'chest', 'legs', 'boots', 'weapon'];
  const missing = () => KIT.filter(sl => !ITEM[G.eq[sl]]);
  function kitMsg() {
    const miss = missing();
    if (!miss.length) return '';
    const cheap = miss.reduce((t, sl) => t + Math.min(...ITEMS.filter(x => x.s === sl).map(x => x.p)), 0);
    return `還沒穿齊基本裝備，不能對戰！還缺：<b>${miss.map(sl => SLOT_NAME[sl]).join('、')}</b>。<br>` +
      (G.coins >= cheap ? `你的金幣夠買了（最便宜的一套要 ${fmt(cheap)}），先去商店穿好裝備吧！` : `最便宜的也要 ${fmt(cheap)} 金幣，再多學幾組、多賺些金子再來對戰！`);
  }
  function opponent(seed) {
    const n = G.wins;
    const r = rng(seed);
    const budget = (12000 + 24000 * n) * (0.94 + r() * 0.1);
    return {
      name: OPP_NAMES[Math.floor(r() * OPP_NAMES.length)], lv: n + 1,
      eq: loadout(budget), skill: 0.63 + r() * 0.04,
      look: { skin: Math.floor(r() * SKINS.length), shirt: Math.floor(r() * SHIRTS.length), hair: Math.floor(r() * HAIRS.length) },
    };
  }
  function rng(seed) {
    let h = 2166136261;
    for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // 長期複習成績：最近 5 次複習的答對率（沒複習過就用這組的答對率）
  const reviewSkill = fallback => (G.rvAcc.length ? avg(G.rvAcc) : fallback);
  const ticketSkill = t => 0.8 * t.acc + 0.2 * reviewSkill(t.acc);
  const bossSkill = () => { const a = G.accHist.length ? avg(G.accHist.slice(-3)) : 0; return 0.8 * a + 0.2 * reviewSkill(a); };

  /* ---------------- 賺錢（app.js 每答完一題呼叫） ---------------- */
  function answer(session, id, type, firstTry) {
    if (!session) return;
    const phase = session.phases[session.pi];
    const st = session.gst = session.gst || { q: 0, ok: 0, sq: 0, sok: 0, coins: 0 };
    if (phase !== 'retry' && phase !== 'reflash') {
      st.q++; if (firstTry) { st.ok++; G.rw = [id, ...(G.rw || []).filter(x => x !== id)].slice(0, 30); }   // G.rw：萬字訣飛出去的字
      if (type === 'spell') { st.sq++; if (firstTry) st.sok++; }
    }
    if (G.on) setTimeout(dock, 0);
    streak(!!firstTry);
    if (!G.on || !firstTry) return;
    let pay = 0;
    if (session.kind === 'learn' || session.kind === 'fixup') {
      const bit = QBIT[type] || 0;
      const fixBit = bit << 5;
      const cur = G.q[id] || 0;
      if (phase !== 'retry') { if (!(cur & bit)) { pay = PAY.first; G.q[id] = cur | bit; } }
      else if (!(cur & bit) && !(cur & fixBit)) { pay = PAY.fix; G.q[id] = cur | fixBit; }
    } else {
      const t = today();
      // 複習的每一步（看英文選中文、母音填空、拼字）第一次就答對都 +500；同一個字同一步每天只算一次
      if (phase === 'spell' || phase === 'zh' || phase === 'fill' || phase === 'listen' || phase === 'cons') {
        const k = phase === 'spell' ? id : id + ':' + phase;
        if (G.rv[k] !== t) { pay = PAY.review; G.rv[k] = t; }
      }
      else if (phase === 'retry') { if (G.rvf[id] !== t) { pay = PAY.reviewFix; G.rvf[id] = t; } }
    }
    if (!pay) return;
    addCoins(pay);
    st.coins += pay;
    floatCoin(pay);
  }
  // 看影片學單字（cnnread.js）答對也加金幣：同一個 key（字＋題型）每天只付一次
  function earn(k, n) {
    if (!G.on || !k || !(n > 0)) return 0;
    const t = today();
    if (!G.cv || G.cv.d !== t) G.cv = { d: t, k: {} };   // 只留今天的，不會越存越大
    if (G.cv.k[k]) return 0;
    G.cv.k[k] = 1;
    addCoins(n); floatCoin(n);
    return n;
  }
  function addCoins(n) {
    G.coins += n; G.earned += n; save();
    hud(true); dock();
    // 存到可以買新裝備時，小小提醒一下（不擋住學習）
    const up = bestAffordable();
    if (up && up.p > G.notified) { G.notified = up.p; save(); }
  }
  // 買得起、而且比身上那件更好的最貴一件
  function bestAffordable() {
    let best = null;
    for (const it of ITEMS) {
      if (G.owned.includes(it.id) || it.p > G.coins) continue;
      const cur = ITEM[G.eq[it.s]];
      if (cur && cur.p >= it.p) continue;
      // 披風只是好看，優先推薦武器和盔甲
      const capeA = it.s === 'cape', capeB = best && best.s === 'cape';
      if (!best || (capeB && !capeA) || (capeA === capeB && it.p > best.p)) best = it;
    }
    return best;
  }
  function floatCoin(n) {
    const el = document.createElement('div');
    el.className = 'coin-float';
    el.textContent = `+${fmt(n)} 💰`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1300);
    coinSound(n >= 1000);
  }

  /* ---------------- 寶箱（2026-12-16 使用者：另外做一個寶箱，天機寶鼎保留） ----------------
     要用鑰匙開：每天完成「今日任務」送 1 片鑰匙拼圖（一天最多 1 片），湊滿 4 片＝1 把鑰匙，開 1 個寶箱
     鑰匙拼圖只能這樣拿，不能用金幣或靈石買；活動券照原本的用途。存檔：G.kp 手上的拼圖片數、G.kpd 哪天拿過
     開出什麼：CHEST 這張表（機率加起來 1） */
  const KP = 4;
  // 2026-12-19 使用者：寶箱難開，給高級物機率高一點（金幣、魚飼料少一點）
  // 一般品（2026-12-20 使用者：金幣 8、魚飼料 4、1 顆下品 6、3 顆下品 6、中品 6 的比例）
  const CHEST = [[0.11, 'coin:1000'], [0.11, 'coin:2000'], [0.05, 'coin:3000'], [0.20, 'ls:1'], [0.13, 'food'], [0.20, 'ls:3'], [0.20, 'ls:10']];
  const keys = () => Math.floor((G.kp || 0) / KP);
  // 發現寶箱（2026-12-16 使用者）：練完 3 組新單字才「發現」一個寶箱（跳出來一次），角色畫面才有待開的寶箱；開掉之後再練 3 組才會發現下一個
  //   存檔：G.chf＝有沒有待開的寶箱（1／0），G.chq＝這次已經練了幾組。舊資料：手上已經有鑰匙的，直接算有一個待開
  const CH_N = 3;
  // 2026-12-21 使用者「寶箱以後找到一次後就固定留在我的角色理..  固定用鑰匙開啟」：G.chOwn＝找到過（只新增的欄位），之後永遠有寶箱，有鑰匙就能開
  const chf = () => { if (G.chf == null) { G.chf = keys() ? 1 : 0; G.chq = 0; } if (G.chf && !G.chOwn) G.chOwn = 1; return G.chOwn ? 1 : G.chf; };
  const chLeft = () => Math.max(1, CH_N - (G.chq || 0));
  const chTease = () => '咦？前方疑似有寶箱……再繼續往前可能可以找到';   // 2026-12-16 使用者的用字（不寫數字）
  function chestFound(tease) {   // tease：練完第 2 組先跳「咦？前方疑似有寶箱」（2026-12-16 使用者）
    const el = document.createElement('div'); el.className = 'chest-dlg'; el.className = 'g-found';
    el.innerHTML = tease ? `<div class="g-found-box"><div class="g-chest-stage g-ch-none" style="height:170px"><div class="g-ch-q">？</div>${CHEST_SVG}</div><h2>咦？</h2><p>前方疑似有寶箱……<br>再繼續往前可能可以找到！</p><button class="btn primary big" type="button">繼續前進！</button></div>`
      : `<div class="g-found-box">${CHEST_SVG}<h2>🎁 發現寶箱！</h2><p>練完 ${CH_N} 組單字，你找到一個寶箱！<br>練單字、做複習都會拿到鑰匙拼圖，湊滿 ${KP} 片就能打開。<br><span class="muted small">寶箱會一直留在「我的角色」裡，以後每湊到 1 把鑰匙就能再開一次</span></p><button class="btn primary big" type="button">好！</button></div>`;
    document.body.appendChild(el);
    try { buySound(); } catch (e) { /* */ }
    el.querySelector('button').onclick = () => el.remove();
  }
  function dailyPiece() {   // cnnread.js：今日任務都完成時呼叫；今天拿過就回 null
    return null;   // 2026-12-21 使用者：鑰匙拼圖改成「每練完 2 組送 1 片」（dayGroup），今日任務不再另外送
    if (!G.on) return null;
    const d = today();
    if (G.kpd === d) return null;
    G.kpd = d; G.kp = (G.kp || 0) + 1; save(true); hud();
    return { kp: G.kp % KP || KP, key: G.kp % KP === 0 };
  }
  function chestPick() {
    let r = Math.random();
    for (const [p, k] of CHEST) { if (r < p) return k; r -= p; }
    return 'coin:1000';
  }
  const CHEST_SVG = `<svg class="g-chest-svg" viewBox="0 0 120 110" width="170" height="156" aria-hidden="true">
    <ellipse cx="60" cy="104" rx="46" ry="5" fill="rgba(0,0,0,.15)"/>
    <g class="g-ch-body"><rect x="14" y="50" width="92" height="52" rx="6" fill="#a0522d" stroke="#5c2e10" stroke-width="3"/>
      <rect x="14" y="62" width="92" height="8" fill="#e0a526" stroke="#8a5a00" stroke-width="2"/>
      <rect x="50" y="58" width="20" height="22" rx="3" fill="#ffd43b" stroke="#8a5a00" stroke-width="2.5"/><circle cx="60" cy="69" r="3" fill="#5c2e10"/></g>
    <g class="g-ch-lid"><path d="M14 52 Q14 20 60 20 Q106 20 106 52 Z" fill="#b5652f" stroke="#5c2e10" stroke-width="3"/>
      <path d="M48 21 L48 52 M72 21 L72 52" stroke="#e0a526" stroke-width="6"/></g>
  </svg>`;
  const kpHtml = () => { const n = (G.kp || 0) % KP;
    return `<div class="g-kp"><span class="g-kp-key">🔑 鑰匙 <b>${keys()}</b> 把</span><span class="g-kp-bits">${Array.from({ length: KP }, (_, i) => `<i class="${i < n ? 'on' : ''}">🧩</i>`).join('')}</span><span class="muted small">拼圖 ${n} / ${KP}</span></div>`; };
  function showChest(back, inShop) {
    screen(`<div class="stack g-page g-chest-page">
      ${inShop ? shopSwitch('chest') : ''}
      <div class="g-head"><h2>🎁 寶箱</h2></div>
      <div id="gKp">${kpHtml()}</div>
      <p class="muted small" style="margin:0">鑰匙拼圖：新單字每 2 組 1 片（一天最多 5 片）、複習每 3 組 1 片，完成今日複習至少 1 片，讀完一章小說也送 1 片。湊滿 ${KP} 片變成 1 把鑰匙。練完 3 組會找到寶箱，找到一次就永遠留著，之後每有 1 把鑰匙就能開一次。拼圖不能用金幣或靈石買。寶箱內可能有金幣、靈石、魚飼料、各式碎片（集滿可做玄鐵爐）或紅豆丹。</p>
      <div class="g-chest-stage ${chf() ? '' : 'g-ch-none'}" id="gChStage">${chf() ? '' : '<div class="g-ch-q">？</div>'}${CHEST_SVG}<div class="g-ch-glow"></div><div class="g-ch-prize" id="gChPrize"></div></div>
      <div id="gChRes" class="g-slot-res"></div>
      <div class="row" style="justify-content:center"><button class="btn g-spinbtn g-chestgo big" id="gChGo" ${keys() && chf() ? '' : 'disabled'}>${!chf() ? chTease() : keys() ? '🔑 用鑰匙打開寶箱！' : '寶箱待開：練單字、複習拿拼圖'}</button></div>
      <div class="row"><button class="btn ghost" id="gBack">← 返回</button></div>
    </div>`, { crumb: '寶箱' });
    if (inShop) bindShopSwitch(back);
    let busy = false;
    $('#gBack').onclick = () => { if (!busy) back(); };
    const stage = $('#gChStage'), go = $('#gChGo');
    go.onclick = () => {
      if (busy || !keys() || !chf()) return;
      busy = true; go.disabled = true;
      G.kp -= KP; G.chf = 0; G.chq = 0; G.chOwn = 1; const key = chestPick(); save(true);
      $('#gKp').innerHTML = kpHtml();
      stage.classList.remove('open'); stage.classList.add('shake');
      setTimeout(() => {
        stage.classList.remove('shake'); stage.classList.add('open');
        const [k, v] = key.split(':');
        let msg;
        if (key === 'food') { const g = Tank.grantPrize('food'); msg = `🎉 開到「${g.n}」！已經放進靈魚池`; }
        else if (k === 'ls' && !LSN[+v]) { G.ls = (G.ls || 0) + (+v); save(true); msg = `🎉 開到 <b>${v} 顆下品靈石</b>！已經放進靈石袋`; }
        else msg = grant(key).msg.replace('抽到', '開到');
        // 2026-12-20 使用者：每個寶箱「一般品 1 樣＋高級品 1 樣」。高級品：玄鐵碎片 50%（已有玄鐵爐→仙界碎片＋玄鐵碎片）、仙界 20%、字訣 20%、紅豆丹碎片 10%（驚喜，說明只寫「可能有」）
        { let r = Math.random(), hk = r < 0.5 ? 'xt' : r < 0.7 ? 'xf' : r < 0.9 ? 'zf' : 'rbd';   /* 使用者：玄鐵 50、仙界 20、字訣 20、紅豆丹 10 */
          if (hk === 'xt' && G.lu) { hk = 'xf'; G.xt = (G.xt || 0) + 1; msg += `<br>⛏️ 還有 <b>1 片玄鐵碎片</b>！（你有 ${G.xt} 片）`; }   // KEEPDUP20261226 有爐子了：仙界碎片照給，玄鐵碎片另外多給
          if (hk === 'xt') { G.xt = (G.xt || 0) + 1; msg += `<br>⛏️ 還有 <b>1 片玄鐵碎片</b>！（${G.xt} / ${XT_NEED}）`; }
          else if (hk === 'xf') { G.xf = (G.xf || 0) + 1; msg += `<br>✨ 還有 <b>1 片仙界碎片</b>！（你有 ${G.xf} 片）`; }
          else if (hk === 'zf') { G.zf = (G.zf || 0) + 1; msg += `<br>📜 還有 <b>1 片字訣碎片</b>！（你有 ${G.zf} 片）`; }
          else { G.rbd = (G.rbd || 0) + 1; msg += `<br>🔴 還有 <b>1 片紅豆丹碎片</b>！（${G.rbd} / ${RBD_NEED}）`; }
          save(true); }
        $('#gChPrize').innerHTML = k === 'coin' ? '<span class="g-sl-emo">💰</span>' : k === 'ls' ? LS.icon(LSN[+v] || '下品', 44) + (LSN[+v] ? '' : `<b>×${v}</b>`) : '<span class="g-sl-emo">🍤</span>';
        $('#gChRes').innerHTML = msg;
        try { buySound(); } catch (e) { /* */ }
        hud();
        setTimeout(() => { busy = false; go.disabled = !keys(); go.textContent = keys() ? '🔑 再開一個寶箱！' : '寶箱還在：練單字、複習拿拼圖';
          const sw = document.getElementById('swChest'); if (sw) sw.textContent = `🎁 寶箱${keys() ? ` 🔑${keys()}` : ''}`; }, 700);
      }, 900);
    };
  }

  /* ---------------- 一組學完（app.js 的 finishSession 呼叫） ---------------- */
  // 回傳結算畫面要顯示的資料
  function finish(session, firstTime) {
    const st = session.gst || { q: 0, ok: 0, sq: 0, sok: 0, coins: 0 };
    const acc = st.q ? st.ok / st.q : 0;
    const res = { coins: st.coins, acc, q: st.q, ok: st.ok, ticket: null, reason: '' };
    if (session.kind === 'review') {
      if (st.q) { G.rvAcc = [...G.rvAcc, acc].slice(-5); }
      if (G.on) Object.assign(res, dayGroup(true));   // 複習完一組也算今天的組數（2026-12-21 使用者）
      save(true);
      return res;
    }
    Object.assign(res, groupDone(st.q, firstTime));   // 天機寶鼎：題數累計；今天累計第 3 組
    if (res.t2) res.ticket = null;   // 這組送了特級活動券，就不送一般活動券（2026-12-21 使用者）
    else if (firstTime && st.q >= need(session)) {   // 活動券（2026-12-15 對戰券改名；可以換參加靈魚池活動一次。用過的標 u，不刪：開山弟子要看日期）
      const t = { g: session.group, title: session.title, acc, spell: st.sq ? st.sok / st.sq : acc, d: today(), id: Date.now().toString(36) };
      G.tickets.push(t);
      G.accHist = [...G.accHist, acc].slice(-5);
      res.ticket = t;
    }
    save(true);
    return res;
  }
  function resultHtml(res) {
    if (!G.on) return '';
    const pct = Math.round(res.acc * 100);
    return `<div class="g-result">
      <div class="g-result-row"><span>💰 這一回合賺到 <b>${fmt(res.coins)}</b> 金幣</span><span>目前共 <b>${fmt(G.coins)}</b></span></div>
      ${res.q ? `<div class="g-result-row"><span>🎯 第一次就答對：${res.ok} / ${res.q} 題（${pct}%）</span></div>` : ''}
      ${(() => { const up = bestAffordable(); return up ? `<p class="g-canbuy">🛒 金幣夠了，可以換「${up.n}」！</p>` : ''; })()}
      ${res.t2 ? `<p class="g-spin-note sup">🎫 今天累計練完 ${res.dn} 組（有複習），這組送你 1 張特級活動券（可以參加靈魚池音樂會）！</p>` : res.ticket && res.ticket !== true ? `<p class="g-spin-note">🎟️ ${res.mk ? '走完地圖的單字站' : '學完一組新單字'}，得到 1 張活動券（可以參加靈魚池活動或拉天機寶鼎一次）！現在有 ${G.tickets.filter(t => !t.u).length} 張</p>` : ''}
      ${res.kp ? `<p class="g-spin-note">🧩 今天累計練完 ${res.dn} 組，送你 ${res.kp} 片鑰匙拼圖！（${(G.kp || 0) % KP || KP} / ${KP}${(G.kp || 0) % KP ? '' : '，湊成 1 把鑰匙了，去寶箱打開吧'}）</p>` : res.kpTip ? `<p class="muted small" style="margin:0">🧩 ${res.kpTip}</p>` : ''}
      ${res.spin ? '<p class="g-spin-note">🎉 答滿 20 題，送你 1 次天機寶鼎！</p>' : res.reason ? `<p class="muted small" style="margin:0">${res.reason}</p>` : ''}
      ${res.sup ? '<p class="g-spin-note sup">🌟 今天累計練完 3 組，送你 1 次特級天機寶鼎！</p>' : res.dn && res.dn < DAY_N ? `<p class="muted small" style="margin:0">今天累計練完 ${res.dn} / ${DAY_N} 組（新單字＋複習都算），第 ${DAY_N} 組送特級天機寶鼎${res.drv ? '和特級活動券' : ''}。</p>` : ''}
      ${spinBtn('gSpin')}
      ${choiceHtml()}
    </div>`;
  }
  // 看影片學單字（cnnread.js）舊的呼叫：留著相容
  function giveSpin() { if (!G.on) return false; G.spins = (G.spins || 0) + 1; save(true); return true; }
  /* 天機寶鼎怎麼拿（2026-12-15 使用者）：
     - 第一次練的新組，答的題目會累計；滿 20 題送 1 次天機寶鼎，送了就從 0 重新算（多的不帶過去）；不到 20 題就帶到下一組繼續算
     - 2026-12-21 使用者：每天（台灣日期）累計練完 3 組（新單字＋複習都算，不用連續）送 1 次特級天機寶鼎（以前叫特級，連續 3 組才送）
     - 2026-12-21 使用者：每天累計 3 組、而且其中有複習組時，達成的那一組改送 1 張特級活動券（那組不送一般活動券）；每天 1 張
     - 不能用金幣買 */
  const SPIN_Q = 20, DAY_N = 3, KP_NEW = 5;
  const twDay = () => +new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10).replace(/-/g, '');   // 台灣日期 20261221
  // 今天在單字術（其他裝置）練完的組數、複習組數、有沒有已經送過（記在 coinx 帳本 s[裝置].dgn／dgr／dgt2／dgss）
  function wsDay(d) {
    const out = { n: 0, r: 0, t2: 0, ss: 0, nn: 0, rr: 0, kn: 0, kr: 0 }, day = v => Math.floor((v || 0) / 100) === d ? (v || 0) % 100 : 0;   // 單字術存 dgn = 日期×100＋組數
    try { const x = JSON.parse(localStorage.getItem('jhvocab-game:coinx') || 'null');
      for (const o of Object.values((x && x.s) || {})) { if (!o) continue; out.n += day(o.dgn); out.r += day(o.dgr); out.nn += day(o.dgnn); out.rr += day(o.dgrr); out.kn += day(o.dgkn); out.kr += day(o.dgkr); if (o.dgt2 === d) out.t2 = 1; if (o.dgss === d) out.ss = 1; } } catch (e) { /* */ }
    return out;
  }
  // 練完一組：今天的組數 +1（G.dg = { d 台灣日期數字, n 組數, r 複習組數, t2 送過特級活動券, ss 送過特級天機寶鼎 }，只新增的欄位）
  function dayGroup(isReview) {
    const d = twDay(), r = {};
    if (!G.dg || G.dg.d !== d) G.dg = { d, n: 0, r: 0 };
    const k = G.dg; k.n++; if (isReview) k.r++;
    const w = wsDay(d), n = k.n + w.n, rv = k.r + w.r;
    r.dn = n; r.drv = rv;
    // 鑰匙拼圖（2026-12-21 使用者「我怕的是她們去刷超簡單的單字」「複習要不要每3組才送1片」「新單字一天最多5片吧」）：冒險版＋單字術合起來算、不重複
    //   新單字（第一次練的新組）：今天每 2 組 1 片，一天最多 KP_NEW 片；複習：今天每 3 組 1 片、沒有上限；完成今日複習還沒拿過複習拼圖 → 保底 1 片（qxSeal）
    //   只新增的欄位：k.nn 新組數、k.rr 複習組數、k.kn／k.kr 送了幾片（單字術記在 dgnn／dgrr／dgkn／dgkr＝日期×100＋數字）
    { const kp0 = G.kp || 0; if (isReview) k.rr = (k.rr || 0) + 1; else k.nn = (k.nn || 0) + 1;
      const nn = (k.nn || 0) + w.nn, rr = (k.rr || 0) + w.rr;
      const dn = Math.min(KP_NEW, nn) - (k.kn || 0) - w.kn;   /* 2026-12-23 可選：新單字 1 組 1 片 */ if (dn > 0) { k.kn = (k.kn || 0) + dn; G.kp = (G.kp || 0) + dn; }
      const dr = Math.floor(rr / 3) - (k.kr || 0) - w.kr; if (dr > 0) { k.kr = (k.kr || 0) + dr; G.kp = (G.kp || 0) + dr; }
      if (G.kp > kp0) r.kp = G.kp - kp0;
      const knT = (k.kn || 0) + w.kn;
      r.kpTip = isReview ? `複習再 ${3 - rr % 3} 組得 1 片鑰匙拼圖（複習每 3 組 1 片）` : knT >= KP_NEW ? `新單字今天的鑰匙拼圖已經拿滿 ${KP_NEW} / ${KP_NEW} 片了，複習還可以拿` : `新單字再 1 組得 1 片鑰匙拼圖（今天 ${knT} / ${KP_NEW} 片）`; }
    if (n >= DAY_N && !k.ss && !w.ss) { k.ss = 1; G.sspins = (G.sspins || 0) + 1; r.sup = 1; }
    if (n >= DAY_N && !k.t2 && !w.t2) {
      if (rv > 0) { k.t2 = 1; G.ticket2 = (G.ticket2 || 0) + 1; r.t2 = 1; r.ticket = true; }   // ticket = true：文法那邊就不會再補一般活動券
    }
    save(true);
    return r;
  }
  /* TK3_20261226 只送一次的活動券（跟單字術 coins.js tkOnce 同一個名字）：tickets 或任何一台單字術帳本有這個名字就不再送 */
  function tkOnce(key, title) {
    const id = 't:' + key; if ((G.tickets || []).some(t => t && t.id === id)) return 0;
    try { const x = JSON.parse(localStorage.getItem('jhvocab-game:coinx') || 'null'); if (Object.values((x && x.s) || {}).some(o => o && o[id])) return 0; } catch (e) { /* */ }
    G.tickets.push({ g: 'tk3', title, acc: 1, d: today(), id }); return 1;
  }
  const qxTk = day => { if (!G.on) return 0; const n = tkOnce('qx' + day, '完成今日複習'); if (n) { save(true); hud(); } return n; };
  function groupDone(q, wasNew, isRv, acc, mk) {   // isRv：cnnread 傳來，今天第一次練完的到期複習組（2026-12-21：重練舊組不算今天的組數，免得刷）
    // acc：cnnread 練完一組新單字的答對率（2026-12-22）：跟 finish() 一樣記進 G.accHist（星錘霸主看這個）；finish() 自己記，不傳 acc
    if (G.on && wasNew && (q || 0) >= 10 && typeof acc === 'number' && acc >= 0) G.accHist = [...(G.accHist || []), Math.min(1, acc)].slice(-5);
    fishNudge();
    const r = { spin: 0, sup: 0, reason: '' };
    if (!G.on) return r;
    if (wasNew || isRv) Object.assign(r, dayGroup(!wasNew));
    if (!chf()) { G.chq = (G.chq || 0) + 1; if (G.chq >= CH_N) { G.chf = 1; G.chq = 0; r.chest = 1; setTimeout(chestFound, 1500); } else if (G.chq === CH_N - 1) setTimeout(() => chestFound(true), 1500); save(true); }
    xtTick(1);
    if (!wasNew) { if (mk && tkOnce(mk, '地圖單字站')) { r.ticket = 1; r.mk = 1; save(true); } r.reason = (r.mk ? '這組的字以前就練過了，不算天機寶鼎的題數（答對新的題目一樣有金幣）。' : '這組的字以前就練過了：活動券和天機寶鼎題數只算第一次練的新單字（答對新的題目一樣有金幣）。'); return r; }
    G.spq = (G.spq || 0) + (q || 0);
    if (G.spq >= SPIN_Q) { G.spins = (G.spins || 0) + 1; G.spq = 0; r.spin = 1; }
    else r.reason = `天機寶鼎題數：${G.spq} / ${SPIN_Q}，練下一組新單字會接著算。`;
    if (typeof acc === 'number' /* TK2_20261226 整組算讀完：分兩次做、字少的組也給 */ && !r.t2) { r.ticket = 1; if (!(mk && tkOnce(mk, '單字練習'))) G.tickets.push({ g: 'cnr', title: '單字練習', acc: Math.min(1, Math.max(0, acc)), d: today(), id: 'c' + Date.now().toString(36) }); }   // TK1_20261225 地圖、今日任務練完一組新單字：1 張活動券（和單字術一樣）
    save(true);
    return r;
  }
  const spinBtn = id => (G.spins > 0 ? `<button class="btn g-spinbtn big" id="${id}">🎰 天機寶鼎！<span>還有 ${G.spins} 次</span></button>` : '')
    + (G.sspins > 0 ? `<button class="btn g-spinbtn sup big" id="${id}S">🌟 特級天機寶鼎！<span>還有 ${G.sspins} 次</span></button>` : '');
  function bindResult(back) {
    const sp = document.getElementById('gSpin');
    if (sp) sp.onclick = () => showSpin(back);
    const ss = document.getElementById('gSpinS');
    if (ss) ss.onclick = () => showSpin(back, true);
    const a = document.getElementById('gShop'), b = document.getElementById('gFight'), c = document.getElementById('gFeed');
    if (a) a.onclick = () => showShop(back);
    if (b) b.onclick = () => showArena(back);
    if (c) c.onclick = () => (Tank.count() ? Tank.show(back) : Tank.showShop(back));
    if (window.Battle) Battle.bind();   // 打小怪（battle.js，2026-12-18）
  }

  // 一組要答幾題才能闖關：30 題（字比較少的組，就是每個字 3 題）
  const need = session => Math.min(30, 3 * session.ids.length);

  /* ---------------- 右下角浮動按鈕：購物車（一直都在）＋ 直接闖關 ---------------- */
  function dock() {
    let d = document.getElementById('gDock');
    if (!d) { d = document.createElement('div'); d.id = 'gDock'; document.body.appendChild(d); }
    const hide = !G.on || document.querySelector('.g-battle, .g-story, .g-intro-end, .start, .g-page');
    const sb = document.getElementById('gStreak'); if (sb && hide) sb.hidden = true;   // 離開練習：連擊牌子收起來
    if (hide) { d.hidden = true; return; }
    d.hidden = false;
    const ses = typeof session !== 'undefined' ? session : null;
    const live = ses && !ses.finished;
    const canFight = live && ses.kind === 'learn' && ses.gst && ses.gst.q >= need(ses);
    // 練習時不放任何按鈕（不分心）；一組練完才在結算畫面選「換裝備」或「對戰」
    d.hidden = true; return;
    d.hidden = !canFight;
    d.innerHTML = canFight ? '<button class="g-dock-btn fight" id="gDockFight">⚔️ 直接闖關</button>' : '';
    const f = document.getElementById('gDockFight');
    if (f) f.onclick = () => {
      if (!confirm(`你已經答了 ${ses.gst.q} 題，可以闖關了！\n\n要結束這一組，去買裝備、開戰嗎？（學到這裡的進度會記錄）`)) return;
      Speech.stop();
      finishSession();
    };
  }


  /* ---------------- 天機寶鼎（練完一組送 1 次，不能用金幣買） ---------------- */
  // 一半機會抽裝備商店、一半抽靈魚池商店；同一間店裡「越貴越難抽到」（機率跟價錢成反比）。
  // 每次都一定中獎；已經有的東西換成一半價錢的金幣。
  function gearPool() {
    return ITEMS.map(it => ({ key: 'gear:' + it.id, n: it.n, p: it.p, pic: w => gearPic(it, w) }));
  }
  // 天機寶鼎格子裡只放大那件裝備的部位（把小人裁切一下）
  const CROP = { helmet: [4, 0, 12, 10], chest: [3, 9, 14, 11], legs: [4, 17, 12, 10], boots: [4, 23, 12, 6], shield: [0, 11, 7, 10], weapon: [13, 2, 8, 19], cape: [2, 8, 16, 20], wings: [0, 8, 20, 14] };
  function gearPic(it, w, ref) {
    const [x, y, cw, chh] = CROP[it.s] || [0, 0, 20, 30];
    const k = w / Math.max(cw, chh);
    return avatar({ [it.s]: it.id }, null, 2, { ref }).replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/, `viewBox="${x} ${y} ${cw} ${chh}" width="${Math.round(cw * k)}" height="${Math.round(chh * k)}"`);
  }
  // 獎品（2026-12-15 使用者）：一定中獎
  //   天機寶鼎：30% 1,000 金幣、30% 1 顆下品靈石，其他 40% 一半裝備、一半靈魚池的東西（越貴越難抽）
  //   特級天機寶鼎：30% 2,000 金幣、30% 下品、10% 中品、1% 上品，其他 29% 一樣是商品
  //   抽到已經有的：留著（放進「重複的獎品」），可以到商店賣（半價）
  const ODDS = { n: [[0.30, 'coin:1000'], [0.60, 'ls:1']], s: [[0.10, 'coin:2000'], [0.25, 'ls:1'], [0.33, 'ls:10'], [0.34, 'ls:100'], [0.46, 'dy:heal:1'], [0.51, 'dy:atk:3'], [0.56, 'dy:def:3'], [0.61, 'dy:spd:3'], [0.66, 'dy:arm:1'], [0.80, 'gem']] };
  const LSN = { 1: '下品', 10: '中品', 100: '上品' };
  // 丹藥（先收進儲物袋，之後戰鬥可以用）和魚缸寶石（魚吐的那種，存在靈魚池的寶石）：特級天機寶鼎的獎品（2026-12-22 使用者「讓它比較多元」）
  const DY = { heal: ['💊', '補血丹', '戰鬥中回血（之後開放使用）'], atk: ['💪', '狂力丹', '戰鬥中攻擊變強（之後開放使用）'], def: ['🛡️', '金剛丹', '戰鬥中受傷變少（之後開放使用）'], spd: ['💨', '疾風丹', '戰鬥中比較會閃（之後開放使用）'], arm: ['🧿', '護體符', '給身上的護具加持：一場戰鬥少受傷，用一次就沒了（之後開放使用）'] };
  const GEMS = { gold: ['金幣石', 3000, 2], clown: ['珊瑚石', 7500, 2], angel: ['月光石', 12000, 1], tang: ['藍寶石', 15000, 1], puffer: ['琥珀', 18000, 1], jelly: ['紫水晶', 22500, 1] };   // [名稱, 價值, 一次幾顆]：越貴越難抽
  const pickGem = () => { const L = Object.entries(GEMS), tot = L.reduce((a, [, g]) => a + 1 / g[1], 0); let r = Math.random() * tot; for (const [k, g] of L) { r -= 1 / g[1]; if (r <= 0) return `gem:${k}:${g[2]}`; } return 'gem:gold:2'; };
  function special(key) {
    const [k, v, c] = key.split(':'), n = +v;
    if (k === 'dy') return { key, n: `${DY[v][1]} ×${c}`, p: 1000 * +c, pic: () => `<span class="g-sl-emo">${DY[v][0]}</span>` };
    if (k === 'gem') return v ? { key, n: `${GEMS[v][0]} ×${c}`, p: GEMS[v][1] * +c, pic: () => '<span class="g-sl-emo">💎</span>' } : { key, n: '魚缸寶石（隨機一種，便宜的一次 2 顆）', p: 3000, pic: () => '<span class="g-sl-emo">💎</span>' };
    if (k === 'coin') return { key, n: `${fmt(n)} 金幣`, p: n, pic: () => `<span class="g-sl-emo">💰</span>` };
    return { key, n: `1 顆${LSN[n]}靈石`, p: n * LS.COIN, pic: w => LS.icon(LSN[n], Math.round(w * 0.7)) };
  }
  function pickItem() {
    const pool = (Math.random() < 0.5 ? gearPool() : Tank.prizePool()).filter(x => x.p > 0);   // 送的東西（價錢 0，例如開山弟子披風）不放進獎池（2026-12-17：以前會讓抽裝備永遠抽到同一件）
    const tot = pool.reduce((a, x) => a + 1 / x.p, 0);
    let r = Math.random() * tot;
    for (const x of pool) { r -= 1 / x.p; if (r <= 0) return x; }
    return pool[0];
  }
  function pickPrize(sup) {
    const r = Math.random();
    for (const [p, k] of ODDS[sup ? 's' : 'n']) if (r < p) return special(k === 'gem' ? pickGem() : k);
    return pickItem();
  }
  function grantGear(id) {
    const it = ITEM[id];
    if (G.owned.includes(id)) return { dup: true, n: it.n };
    G.owned.push(id);
    if (!G.eq[it.s]) G.eq[it.s] = id;   // 那個位置還空著就直接穿上
    save(true);
    return { dup: false, n: it.n };
  }
  // 裝備還回來（送禮沒寄成、上架失敗、對方退回；2026-12-22）：refine 補回淬鍊標記，已經有的不動；putBack 把一件放回去，已經又有一件的話多的算重複
  const refine = (id, r) => { for (const f of ['rf', 'rf2']) if (r[f] && !(G[f] || {})[id]) (G[f] = G[f] || {})[id] = r[f]; };
  const putBack = (id, r) => {
    G.owned = G.owned || [];
    if (G.owned.includes(id)) { G.dup = G.dup || {}; G.dup['gear:' + id] = (G.dup['gear:' + id] || 0) + 1; }
    else { G.owned.push(id); if (r.off) (G.rfOff = G.rfOff || {})[id] = r.off; }
    refine(id, r);
  };
  const prizeOf = key => /^(coin|ls|dy|gem):/.test(key) ? special(key) : [...gearPool(), ...Tank.prizePool()].find(x => x.key === key);
  // 發獎：回傳 { n: 名稱, dup: 已經有了（放進重複的獎品）, msg }
  function grant(key) {
    const [kind, id] = key.split(':');
    if (kind === 'coin') { addCoins(+id); return { n: `${fmt(+id)} 金幣`, msg: `🎉 抽到 <b>💰 ${fmt(+id)}</b> 金幣！` }; }
    if (kind === 'dy') { const c = +key.split(':')[2] || 1; G.dy = G.dy || {}; G.dy[id] = (G.dy[id] || 0) + c; save(true); return { n: `${DY[id][1]} ×${c}`, msg: `🎉 抽到 <b>${DY[id][0]} ${DY[id][1]} ×${c}</b>！已經放進儲物袋` }; }
    if (kind === 'gem') { const c = +key.split(':')[2] || 1; if (typeof Tank !== 'undefined' && Tank.addGem) Tank.addGem(id, c); return { n: `${GEMS[id][0]} ×${c}`, msg: `🎉 抽到 <b>💎 ${GEMS[id][0]} ×${c}</b>！已經放進靈魚池的寶石` }; }
    if (kind === 'ls') { G.ls = (G.ls || 0) + (+id); save(true); return { n: `1 顆${LSN[+id]}靈石`, msg: `🎉 抽到 <b>1 顆${LSN[+id]}靈石</b>！已經放進靈石袋` }; }
    const g = kind === 'gear' ? grantGear(id) : Tank.grantPrize(key);
    if (g.dup) { G.dup = G.dup || {}; G.dup[key] = (G.dup[key] || 0) + 1; save(true);
      return { n: g.n, dup: true, msg: `抽到「${g.n}」！${g.why || '你已經有了'}，先放進「📦 重複的獎品」，可以到商店賣（半價）` }; }
    return { n: g.n, msg: kind === 'gear' ? `🎉 抽到「${g.n}」！已經放進你的裝備` : kind === 'fish' ? `🎉 抽到「${g.n}」！已經住進靈魚池了` : `🎉 抽到「${g.n}」！` };
  }
  const sellPrice = key => { const x = prizeOf(key); if (!x) return 500; const gi = key.startsWith('gear:') && ITEM[key.slice(5)];
    return gi && !gi.gift && gi.p ? gearBack(gi) : Math.max(500, Math.round(x.p / 2)); };
  // 2026-12-20 使用者：裝備商店有賣的東西可以賣回裝備商店，一律 9 折
  const gearBack = it => Math.floor((it.p || 0) * 0.9);
  /* KEEPDUP20261226 使用者「多的碎片…不要直接賣 讓牠們自己去商店賣 系統不能直接賣掉重複的東西」
     G.dup 多兩種：'lu:1' 多的玄鐵爐（賣給商店＝10 片碎片的價錢；要賣高價去拍賣）、'page:頁' 重複的秘笈殘頁（1,000 金幣，同以前自動換的）。不放進 prizeOf，所以不會被抽到；送人、寄賣玄鐵爐走原本的 lu。
     可以賣的碎片：做好第一座玄鐵爐之後的玄鐵碎片、字訣術圓滿之後的字訣碎片；還要用的不給賣，免得賣錯。一片賣拍賣參考價 300,000 的一半 */
  const SHARD_COIN = 150000, shards = () => [['xt', '⛏️', '玄鐵碎片', '可以再煉一座玄鐵爐，也可以賣', !!G.lu], ['zf', '📜', '字訣碎片', '字訣術已經圓滿，用不到了', zjLv() >= 11]].filter(x => x[4] && (G[x[0]] || 0) > 0);
  const dupInfo = k => {
    if (k === 'lu:1') return { n: '🔥 玄鐵爐（多的）', coin: SHARD_COIN * XT_NEED, pic: () => LU_PIC, note: '也可以在拍賣區寄賣或送人' };
    if (k.startsWith('page:')) { return { n: (window.Manual && Manual.pageName && Manual.pageName(k.slice(5))) || '秘笈殘頁', coin: 1000, pic: () => '<span class="g-sl-emo">📖</span>' }; }
    const x = prizeOf(k); return x && { n: x.n, coin: sellPrice(k), pic: x.pic };
  };
  const fresh = () => same() || (alert('別的分頁剛玩過，這一頁是舊的。請重新整理再按一次，東西都還在。'), false);   // 舊的一頁不能賣、不能煉，免得同一件算兩次
  const addDup = k => { G.dup = G.dup || {}; G.dup[k] = (G.dup[k] || 0) + 1; save(true); };
  const dupCount = () => Object.values(G.dup || {}).reduce((a, n) => a + n, 0) + shards().reduce((a, x) => a + G[x[0]], 0);
  // 重複的獎品：一件一件賣（半價）
  function showDup(back) {
    const L = Object.entries(G.dup || {}).filter(([, n]) => n > 0);
    screen(`<div class="stack g-page">
      <div class="g-head"><h2>📦 重複的獎品</h2><div class="g-coins">💰 ${fmt(G.coins)}</div></div>
      <p class="muted small" style="margin:0">已經有的東西和多的碎片都會留在這裡，系統不會自動賣掉，想賣再賣（裝備商店有賣的裝備 9 折，其他大多半價）。</p>
      <div class="g-shop">${shards().map(([f, e, n, why]) => `<div class="g-item"><div class="g-item-pic"><span class="g-sl-emo">${e}</span></div><div class="g-item-txt"><b>${n}</b><span class="muted">有 ${fmt(G[f])} 片・${why}</span><span class="g-price">1 片賣：💰 ${fmt(SHARD_COIN)}</span></div>
          <span style="display:flex;flex-direction:column;gap:4px;flex-shrink:0"><button class="btn small-btn" data-sh="${f}">賣 1 片</button>${G[f] > 1 ? `<button class="btn ghost small-btn" data-sh="${f}" data-all="1">全部賣</button>` : ''}</span></div>`).join('')}${L.length ? L.map(([k, n]) => { const x = dupInfo(k); if (!x) return '';
        return `<div class="g-item"><div class="g-item-pic">${x.pic(56)}</div><div class="g-item-txt"><b>${x.n}</b><span class="muted">有 ${n} 個</span><span class="g-price">賣：💰 ${fmt(x.coin)}</span>${x.note ? `<span class="muted">${x.note}</span>` : ''}</div>
          <span style="display:flex;flex-direction:column;gap:4px;flex-shrink:0"><button class="btn small-btn" data-sell="${k}">賣 1 個</button>${n > 1 ? `<button class="btn ghost small-btn" data-sell="${k}" data-all="1">全部賣</button>` : ''}</span></div>`; }).join('') : dupCount() ? '' : '<p class="muted">目前沒有重複的獎品。</p>'}</div>
      <div class="row"><button class="btn ghost" id="gBack">← 回去</button></div>
    </div>`, { crumb: '重複的獎品' });
    $('#gBack').onclick = back;
    $$('[data-sell]').forEach(b => (b.onclick = () => { const k = b.dataset.sell, x = dupInfo(k); if (!fresh() || !x || !((G.dup || {})[k] > 0)) return;
      const n = b.dataset.all ? G.dup[k] : 1, c = n * x.coin; if (n > 1 && !confirm(`要把 ${fmt(n)} 個「${x.n}」全部賣掉，換 ${fmt(c)} 金幣嗎？`)) return;
      if (!fresh() || ((G.dup || {})[k] || 0) < n) return; G.dup[k] -= n; if (!G.dup[k]) delete G.dup[k]; addCoins(c); toast(`賣掉了，+💰 ${fmt(c)}`); showDup(back); }));
    $$('[data-sh]').forEach(b => (b.onclick = () => { const f = b.dataset.sh, s = shards().find(x => x[0] === f); if (!fresh() || !s) return;
      const n = b.dataset.all ? G[f] : 1, c = n * SHARD_COIN; if (n > 1 && !confirm(`要把 ${fmt(n)} 片${s[2]}全部賣掉，換 ${fmt(c)} 金幣嗎？`)) return;
      if (!fresh() || (G[f] || 0) < n) return; G[f] -= n; if (f === 'xt' && G.xt < XT_NEED) G.xtq = 0; addCoins(c); toast(`賣掉 ${fmt(n)} 片${s[2]}，+💰 ${fmt(c)}`); showDup(back); }));
  }
  let spinning = false;
  const NEXT_TXT = '▶ 背下一組單字';
  /* 天機寶鼎也可以用活動券或靈石拉（2026-12-17 使用者）：
     - 活動券：拉一次用掉 1 張（和參加靈魚池活動共用，用掉就沒了）
     - 3 顆下品靈石拉一次（不用活動券；用金幣換來的靈石也可以）
     只能拉一般的天機寶鼎；特級的還是只能連續練完 3 組拿 */
  const SPIN_LS = 3;
  const tkLeft = () => (G.tickets || []).filter(t => !t.u).length;
  function useTk() { const t = (G.tickets || []).find(x => !x.u); if (!t) return false; t.u = today(); t.us = 'spin'; return true; }
  // 中獎機率（2026-12-17 使用者：畫面上寫出來）：金幣、靈石照 ODDS；剩下的一半裝備、一半靈魚池，同一間店越貴越難抽（機率跟價錢成反比）
  function oddsHtml(sup) {
    const od = ODDS[sup ? 's' : 'n'], rows = []; let prev = 0;
    for (const [p, k] of od) { rows.push([special(k).n, p - prev]); prev = p; }
    const rest = 1 - prev, pc = x => (x * 100 >= 1 ? (Math.round(x * 1000) / 10) : (Math.round(x * 10000) / 100)) + '%';
    const item = pool => { pool = pool.filter(x => x.p > 0); const tot = pool.reduce((a, x) => a + 1 / x.p, 0); return pool.slice().sort((a, b) => a.p - b.p).map(x => `<li><span>${x.n}</span><b>${pc(rest / 2 * (1 / x.p) / tot)}</b></li>`).join(''); };
    // 2026-12-18 使用者：按開後關不起來、太長 → 改成按鈕＋可捲動的視窗；上面的說明（30%、1,000…）全部收進來
    const how = sup ? '每天累計練完 3 組送 1 次；學習地圖每念完 1/3 課也送 1 次。' : '新單字答滿 20 題送 1 次。';
    return `<div class="row" style="justify-content:center"><button class="btn gbtn g-odds-btn" id="gOddsBtn">📊 中獎機率和說明</button></div>
      <div class="g-odds-ov" id="gOddsOv" hidden><div class="g-odds">
      <div class="g-odds-top"><b>📊 ${sup ? '特級天機寶鼎' : '天機寶鼎'}・中獎機率</b><button class="g-odds-x" id="gOddsX" aria-label="關閉">✕</button></div>
      <div class="g-odds-body">
      <p class="small" style="margin:2px 0 6px">${how}一定會中獎；抽到已經有的會留著，可以到商店賣。沒有送的次數時，可以用 1 張活動券或 ${SPIN_LS} 顆下品靈石拉一次。</p>
      <ul>${rows.map(([n, x]) => `<li><span>${n}</span><b>${pc(x)}</b></li>`).join('')}
        <li><span>裝備（任一件）</span><b>${pc(rest / 2)}</b></li><li><span>靈魚池的東西（任一樣）</span><b>${pc(rest / 2)}</b></li></ul>
      <p class="muted small" style="margin:4px 0">每一樣的機率（越貴越難抽到）：</p>
      <p class="small" style="margin:4px 0 2px"><b>裝備</b></p><ul>${item(gearPool())}</ul>
      <p class="small" style="margin:4px 0 2px"><b>靈魚池</b></p><ul>${item(Tank.prizePool())}</ul></div>
      <div class="row" style="justify-content:center;padding-top:8px"><button class="btn gbtn" id="gOddsX2">關閉</button></div></div></div>`;
  }
  function showSpin(back, sup, inShop) {
    sup = !!sup && G.sspins > 0 || (!G.spins && G.sspins > 0);
    // SPB1_20261227 抽完回原本那一頁；只有從舊單字首頁／那邊的結算（冒險版）進來的，才接「背下一組單字」
    const old = !inShop && !window.WS_PLAY && !!back && (back.old || (typeof showHome === 'function' && back === showHome));
    const endTxt = back && back.lm ? '📍 回學習地圖' : old ? NEXT_TXT : window.RET_LABEL && back === window.RET_BACK ? window.RET_LABEL : '← 返回';
    const left = () => (sup ? G.sspins : G.spins) || 0;
    const all = [...gearPool(), ...Tank.prizePool(), ...(sup ? ODDS.s : ODDS.n).map(([, k]) => special(k))];
    screen(`<div class="stack g-page g-slot-page ${sup ? 'sup' : ''}">
      ${inShop ? shopSwitch('spin') : ''}
      <div class="g-head"><h2>${sup ? '🌟 特級天機寶鼎' : '🎰 天機寶鼎'}</h2><div class="g-coins">還有 <b id="gSlLeft">${left()}</b> 次</div></div>
      <div class="g-spin-have" id="gSlHave" style="display:flex;gap:14px;flex-wrap:wrap;font-weight:700;margin:-4px 0 2px"></div>
      ${G.spins > 0 && G.sspins > 0 ? `<div class="g-switch"><button class="${sup ? '' : 'on'}" id="gSlN">🎰 天機寶鼎 ×${G.spins}</button><button class="${sup ? 'on' : ''}" id="gSlS">🌟 特級 ×${G.sspins}</button></div>` : ''}
      <div class="g-slotm"><div class="g-reel" id="gR0"></div><div class="g-reel" id="gR1"></div><div class="g-reel" id="gR2"></div></div>
      <div id="gSlRes" class="g-slot-res"></div>
      <div class="row" style="justify-content:center"><button class="btn g-spinbtn ${sup ? 'sup' : ''} big" id="gSlGo">${left() > 0 ? '🎰 拉下去！' : endTxt}</button></div>
      ${sup ? '' : `<div class="g-slpay" id="gSlPay"></div>`}
      ${oddsHtml(sup)}
      <div class="row"><button class="btn ghost" id="gBack">${back && back.lm ? '← 回學習地圖' : old ? '← 回單字首頁' : '← 返回'}</button>${dupCount() ? `<button class="btn gbtn" id="gSlDup" style="margin-left:auto">📦 重複的獎品 ×${dupCount()}</button>` : ''}</div>
    </div>`, { crumb: sup ? '特級天機寶鼎' : '天機寶鼎' });
    { const ov = document.getElementById('gOddsOv'), show = v => { if (ov) ov.hidden = !v; };
      const b = document.getElementById('gOddsBtn'); if (b) b.onclick = () => show(true);
      ['gOddsX', 'gOddsX2'].forEach(id => { const x = document.getElementById(id); if (x) x.onclick = () => show(false); });
      if (ov) ov.onclick = e => { if (e.target === ov) show(false); }; }
    const reels = [0, 1, 2].map(i => document.getElementById('gR' + i));
    const rnd = () => all[Math.floor(Math.random() * all.length)];
    reels.forEach(r => (r.innerHTML = rnd().pic(56)));
    document.getElementById('gBack').onclick = () => { if (!spinning) back(); };
    if (inShop) bindShopSwitch(back);
    const n = document.getElementById('gSlN'), ss = document.getElementById('gSlS'), dp = document.getElementById('gSlDup');
    if (n) n.onclick = () => { if (!spinning) showSpin(back, false, inShop); };
    if (ss) ss.onclick = () => { if (!spinning) showSpin(back, true, inShop); };
    if (dp) dp.onclick = () => { if (!spinning) showDup(() => showSpin(back, sup, inShop)); };
    // 次數用完：按鈕變成回原本那一頁（或「背下一組單字」）
    const goNext = () => { const g = old && typeof nextGroup === 'function' ? nextGroup() : null; if (g !== null && g !== undefined && typeof startLearn === 'function') startLearn(g); else back(); };
    const go = document.getElementById('gSlGo');
    const payBox = document.getElementById('gSlPay');
    const paint = () => {   // 沒有送的次數時：可以用活動券或 3 顆下品靈石拉
      if (!payBox) return;
      const tk = tkLeft(), ls = G.ls || 0, show = !spinning && left() <= 0;
      const hv = document.getElementById('gSlHave');   // 我現在有幾張活動券、幾顆下品靈石（2026-12-18 使用者）
      if (hv) hv.innerHTML = `<span>🎟️ 活動券 <b>${tk}</b> 張</span><span>${LS.icon('下品', 18)} 下品靈石 <b>${fmt(ls)}</b> 顆</span>`;
      payBox.innerHTML = !show ? '' : `<button class="btn gbtn" id="gSlTk" ${tk ? '' : 'disabled'}>🎟️ 用 1 張活動券拉<span>你有 ${tk} 張</span></button>`
        + `<button class="btn gbtn" id="gSlLs" ${ls >= SPIN_LS ? '' : 'disabled'}>${LS.icon('下品', 18)} 用 ${SPIN_LS} 顆下品靈石拉<span>你有 ${LS.full(ls)}</span></button>`
        + `<p class="muted small" style="margin:0;width:100%">活動券也能參加靈魚池活動，用掉就沒了；靈石用金幣換來的也可以。</p>`;
      const a = document.getElementById('gSlTk'), b = document.getElementById('gSlLs');
      if (a) a.onclick = () => { if (spinning || !tkLeft()) return; if (!confirm(`要用 1 張活動券拉一次天機寶鼎嗎？（你有 ${tkLeft()} 張，用掉就不能參加活動）`)) return; if (useTk()) roll(); };
      if (b) b.onclick = () => { if (spinning || (G.ls || 0) < SPIN_LS) return; if (!confirm(`要用 ${SPIN_LS} 顆下品靈石拉一次天機寶鼎嗎？`)) return; G.ls -= SPIN_LS; roll(); };
    };
    paint();
    go.onclick = () => {
      if (spinning) return;
      if (left() <= 0) { if (!sup && G.sspins > 0) return showSpin(back, true, inShop); if (sup && G.spins > 0) return showSpin(back, false, inShop); goNext(); return; }
      if (sup) G.sspins--; else G.spins--;
      roll();
    };
    function roll() {
      spinning = true; go.disabled = true; paint();
      const prize = pickPrize(sup); save(true); hud();
      document.getElementById('gSlLeft').textContent = left();
      document.getElementById('gSlRes').innerHTML = '';
      const stopAt = [900, 1400, 1900];
      const t0 = Date.now();
      reels.forEach(r => r.classList.add('spin'));
      const timer = setInterval(() => {
        const t = Date.now() - t0;
        reels.forEach((r, i) => {
          if (!r.classList.contains('spin')) return;
          if (t >= stopAt[i]) { r.classList.remove('spin'); r.innerHTML = prize.pic(56); tone([[392 + i * 131, 0, 0.08]], 'square', 0.05); }
          else r.innerHTML = rnd().pic(56);
        });
        if (t >= stopAt[2]) { clearInterval(timer); done(); }
      }, 90);
      function done() {
        const g = grant(prize.key);
        let xtMsg = '';   // 2026-12-19 使用者：拉霸也有 5% 拿到玄鐵碎片
        if (!G.lu && Math.random() < (sup ? 0.1 : 0.05)) { G.xt = (G.xt || 0) + 1;   /* 特級 10% */ save(true); xtMsg = `<br>⛏️ 還掉出 <b>1 片玄鐵碎片</b>！（${G.xt} / ${XT_NEED}）`; }
        document.getElementById('gSlRes').innerHTML = `<div class="g-slot-prize ${g.dup ? 'dup' : ''}"><div class="g-slot-pic">${prize.pic(70)}</div><div>${g.msg}${xtMsg}</div></div>`;
        winSound(); hud();
        spinning = false;
        go.disabled = false;
        go.textContent = left() > 0 ? '🎰 再拉一次！' : (sup ? G.spins : G.sspins) > 0 ? (sup ? '🎰 去拉一般天機寶鼎' : '🌟 去拉特級天機寶鼎') : endTxt;
        paint();
      }
    }
  }

  /* ---------------- 首頁的遊戲列 ---------------- */
  // 目前先關掉 PvP 對戰（程式留著，之後要再開只要改成 true）
  const PVP = false;
  function homeHtml() {
    if (!G.on) return '';
    const up = bestAffordable();
    const h = Tank.hungry();
    return `<div class="g-home">
      <div class="g-home-av" id="gChar">${avatar(G.eq, G.look, 5)}</div>
      <div class="g-home-info">
        <div class="g-home-btns">
          <button class="btn gbtn ${up ? 'glow' : ''}" id="gShopH">🛒 商店</button>
          <button class="btn gbtn" id="gCharH">🧍 角色</button>
          ${window.Gift ? '<button class="btn gbtn" id="gGiftH">💝 送禮物</button>' : ''}
          ${G.spins > 0 ? `<button class="btn gbtn g-spinmini" id="gSpinH">🎰 天機寶鼎 ×${G.spins}</button>` : ''}
          ${G.sspins > 0 ? `<button class="btn gbtn g-spinmini sup" id="gSpinHS">🌟 特級 ×${G.sspins}</button>` : ''}
        </div>
      </div>
      ${(() => { let q = null; try { q = window.CnnRead && CnnRead.qxInfo && CnnRead.qxInfo(); } catch (e) { /* */ }
        if (!q || !q.M) return '';
        return q.got || q.D >= q.M ? `<button class="g-qxbar done" id="gQxH">🌸 今日清心印 ✓（共 ${q.n} 枚）</button>`
          : `<button class="g-qxbar" id="gQxH"><b>今日複習 ${q.D}/${q.M} 組</b><span>✨ 完成今日複習，有特殊機遇</span></button>`; })()}
      <button class="g-tankcard ${h ? 'hungry' : ''}" id="gTankH" aria-label="我的靈魚池">
        ${Tank.preview()}
        <div class="g-tc-label">🐠 我的靈魚池${h ? `<span>🍤 ${h} 條餓了</span>` : ''}</div>
      </button>
    </div>`;
  }
  function bindHome(back) {
    if (!G.on) return;
    document.getElementById('gShopH').onclick = () => showShop(back);
    document.getElementById('gCharH').onclick = () => showChar(back);
    { const gh = document.getElementById('gGiftH'); if (gh) gh.onclick = () => Gift.show(back); }   // 送禮物（2026-12-22 使用者：找不到在哪裡）
    document.getElementById('gChar').onclick = () => showChar(back);
    document.getElementById('gTankH').onclick = () => Tank.show(back);
    { const qb = document.getElementById('gQxH'); if (qb) qb.onclick = () => { if (window.CnnRead && CnnRead.open) CnnRead.open('', 'today'); }; }   // 今日複習進度 → 今日任務
    const sp = document.getElementById('gSpinH');
    if (sp) sp.onclick = () => showSpin(back);
    const sps = document.getElementById('gSpinHS');
    if (sps) sps.onclick = () => showSpin(back, true);
  }
  // 商店最上面：「裝備商店｜靈魚池商店」兩個按鈕切換
  // 金幣已經顯示在畫面最上面，這裡不再重複；right 可放右上角的按鈕（例如「返回靈魚池」）
  function shopSwitch(on, right) {
    shopSeenNow(); const ct = document.getElementById('coinHud'); if (ct) ct.classList.remove('shopnew'); const sh = document.getElementById('shopTip'); if (sh) sh.remove();   // 進過商店：新商品看過了
    return `<div class="g-head"><div class="g-switch"><button class="${on === 'gear' ? 'on' : ''}" id="swGear">🛡️ 裝備商店</button><button class="${on === 'auc' ? 'on' : ''}" id="swAuc">🔨 拍賣區</button><button class="${on === 'tank' ? 'on' : ''}" id="swTank">🐠 靈魚池商店</button><button class="${on === 'ls' ? 'on' : ''}" id="swLs">💎 靈石換金幣</button><button class="${on === 'chest' ? 'on' : ''}" id="swChest">🎁 寶箱${keys() ? ` 🔑${keys()}` : ''}</button><button class="${on === 'spin' ? 'on' : ''}" id="swSpin">🎰 天機寶鼎${(G.spins || 0) + (G.sspins || 0) ? ` ×${(G.spins || 0) + (G.sspins || 0)}` : ''}</button>${window.Gift ? `<button class="${on === 'gift' ? 'on' : ''}" id="swGift">💝 送禮物</button>` : ''}</div>${right || ''}</div>`;
  }
  function bindShopSwitch(back) {
    $('#swGear').onclick = () => showShop(back);
    $('#swAuc').onclick = () => showAuction(back);   // 拍賣區（2026-12-20 使用者：玄鐵爐、紅豆丹收進來）
    $('#swTank').onclick = () => Tank.showShop(back);
    $('#swLs').onclick = () => showExchange(back, true);
    $('#swSpin').onclick = () => showSpin(back, false, true);
    { const gb = document.getElementById('swGift'); if (gb) gb.onclick = () => Gift.show(back); }   // 送禮物（gift.js，2026-12-18 使用者）
    $('#swChest').onclick = () => showChest(back, true);   // 商店裡的天機寶鼎分頁（2026-12-16 使用者）；次數一樣只能練單字賺，不能買   // 商店裡的靈石兌換（2026-12-15 使用者）
  }
  const spend = n => { if (G.coins < n) return false; G.coins -= n; save(true); hud(); return true; };
  // 付錢：金幣夠就用金幣；金幣不夠、靈石夠，就問要不要改用靈石（1 下品＝100 金幣）
  const lsOf = p => Math.ceil(p / LS.COIN);
  // 連擊：第一次就答對 +1，答錯歸零；連對 LS_RATE.streak 題掉 1 顆下品靈石（2026-12-14 使用者）
  let combo = 0;
  function streak(ok) {
    if (!G.on) return;
    combo = ok ? combo + 1 : 0;
    let el = document.getElementById('gStreak');
    if (!el) { el = document.createElement('div'); el.id = 'gStreak'; document.body.appendChild(el); }
    if (combo >= LS_RATE.streak) {
      combo = 0; addLs(1);
      el.innerHTML = LS.icon('下品', 18) + ' 連對 ' + LS_RATE.streak + ' 題！'; el.className = 'drop'; el.hidden = false;
      try { toast(`🔥 連對 ${LS_RATE.streak} 題！掉了 1 顆下品靈石`); } catch (e) { /* */ }
      buySound();
      setTimeout(() => { if (!combo) el.hidden = true; }, 2500);
      return;
    }
    el.className = ''; el.hidden = combo < 2;
    el.innerHTML = `🔥 連對 <b>${combo}</b><small> / ${LS_RATE.streak}</small>`;
  }
  // 單字量突破（growth.js 偵測到才叫這裡）：送靈石，回傳要顯示的獎勵文字
  function realmReward(big, ri) {
    if (!G.on) return '';
    const u = (big ? LS_RATE.realmUp[ri] : LS_RATE.layerUp[ri]) || 1;
    addLs(u);
    return `+${LS.html(u)} 靈石`;
  }
  const streakOff = () => { combo = 0; const el = document.getElementById('gStreak'); if (el) el.hidden = true; };
  const canPay = p => G.coins >= p || (G.ls || 0) >= lsOf(p);
  function pay(p) {
    if (G.coins >= p) return spend(p);
    if ((G.ls || 0) >= lsOf(p) && confirm(`金幣不夠，要改用 ${LS.full(lsOf(p))} 靈石付嗎？\n（你有 ${LS.full(G.ls)} 靈石）`)) { G.ls -= lsOf(p); save(true); hud(); return true; }
    return false;
  }
  const addLs = u => { G.ls = Math.max(0, (G.ls || 0) + Math.floor(u)); save(true); hud(); };
  const lack = p => `差 ${fmt(p - G.coins)}`;
  // 靈石兌換：用金幣買（原價），賣回金幣（9 折）
  // 精簡排版（2026-12-16 使用者：每格太寬）：最上面一個「買／賣」切換，每種靈石一行（圖維持原大小），最下面一個「兌換」按鈕一次換好幾種
  let lsMode = 'b';
  function showExchange(back, inShop) {
    const me = () => showExchange(back, inShop);
    const GR = LS.GR.slice().reverse();   // 下品 → 極品
    const price = u => lsMode === 'b' ? u * LS.COIN : Math.floor(u * LS.COIN * LS.SELL);
    const qty = {}; GR.forEach(([, u]) => (qty[u] = 0));
    const name = u => LS.GR.find(g => g[1] === u)[0];
    // 最多幾顆：買＝扣掉其他已選的金幣；賣＝扣掉其他已選的靈石（高一級的會自動拆開）
    const yi = n => n >= 1e8 ? `${(n / 1e8).toLocaleString('en-US')} 億` : fmt(n);   // 星辰石的價錢太長：寫成「1 億」（手機才放得下）
    // 特殊寶石（靈魚池寶石）跟靈石混在同一個「賣」的清單（2026-12-22 使用者「靈魚池寶石 就跟一般的靈石混一起賣 歸類特殊寶石」）：只能賣、不能買，照價錢 9 折（跟賣靈石一樣抽一成）
    const GL = lsMode === 's' ? (() => { try { return typeof Tank !== 'undefined' && Tank.gemList ? Tank.gemList() : []; } catch (e) { return []; } })() : [], gq = {}; GL.forEach(g => (gq[g.sp] = 0));
    const gemRows = GL.length ? `<div class="g-lssub" style="font-weight:800;margin:8px 0 2px">💎 特殊寶石（靈魚池撿的・只能賣）</div>` + GL.map(g => `<div class="g-lsline" data-gem="${g.sp}">
          <div class="g-item-pic" style="font-size:28px;display:flex;align-items:center;justify-content:center">💎</div>
          <div class="g-lsinfo"><b>${g.n}</b><span class="g-price">有 ${fmt(g.have)} 顆（${g.f}吐的）</span><span class="g-price">賣：💰 ${fmt(g.price)}</span></div>
          <div class="g-lsqty"><button class="btn small-btn" data-gq="-1" aria-label="少一顆">−</button>
            <input type="number" inputmode="numeric" min="0" value="0" aria-label="${g.n}賣幾顆">
            <button class="btn small-btn" data-gq="1" aria-label="多一顆">＋</button></div>
          <button class="g-lsmax" type="button">最多</button>
        </div>`).join('') : '';
    const maxOf = u => {
      let others = 0; for (const [, v] of GR) if (v !== u) others += qty[v] * (lsMode === 'b' ? price(v) : v);
      return lsMode === 'b' ? Math.max(0, Math.floor((G.coins - others) / price(u))) : Math.max(0, Math.floor(((G.ls || 0) - others) / u));
    };
    screen(`<div class="stack g-page">
      ${inShop ? shopSwitch('ls') : ''}
      <div class="g-head"><h2>💎 靈石兌換</h2><div class="g-coins">💰 ${fmt(G.coins)}</div></div>
      <p style="margin:0">我的靈石：<b>${LS.html(G.ls, 4)}</b></p>
      <div class="g-lsmode"><button class="${lsMode === 'b' ? 'on' : ''}" data-m="b">買</button><button class="${lsMode === 's' ? 'on' : ''}" data-m="s">賣</button></div>
      <div class="g-lslist">${GR.map(([k, u]) => `<div class="g-lsline" data-u="${u}">
          <div class="g-item-pic">${LS.icon(k, 34)}</div>
          <div class="g-lsinfo"><b>${LS.nm(k)}</b><span class="g-price">買：💰 ${yi(u * LS.COIN)}</span><span class="g-price">賣：💰 ${yi(Math.floor(u * LS.COIN * LS.SELL))}</span></div>
          <div class="g-lsqty"><button class="btn small-btn" data-q="-1" aria-label="少一顆">−</button>
            <input type="number" inputmode="numeric" min="0" value="0" aria-label="${LS.nm(k)}${lsMode === 'b' ? '買' : '賣'}幾顆">
            <button class="btn small-btn" data-q="1" aria-label="多一顆">＋</button></div>
          <button class="g-lsmax" type="button">最多</button>
        </div>`).join('')}${gemRows}</div>
      <p class="muted small" style="margin:0">買 1 顆下品靈石要 10,000 金幣；賣回金幣是 9,000。10 顆下品＝1 顆中品，每一級都是 10 倍；10 顆極品靈石＝1 顆星辰石（1 億金幣）。賣的時候這一級不夠，會自動拆高一級的。活動和商店，金幣不夠時也可以用靈石付。</p>
      <div class="g-lsbar2"><button class="btn primary big" id="gLsGo" disabled></button></div>
      <div class="row"><button class="btn g-backbig" id="gBack">← 返回</button></div>
    </div>`, { crumb: '靈石兌換' });
    $('#gBack').onclick = back;
    if (inShop) bindShopSwitch(back);
    $$('.g-lsmode [data-m]').forEach(b => (b.onclick = () => { lsMode = b.dataset.m; me(); }));
    const go = $('#gLsGo');
    const sum = () => {
      const picks = GR.filter(([, u]) => qty[u] > 0), gp = GL.filter(g => gq[g.sp] > 0);
      const coins = picks.reduce((a, [, u]) => a + qty[u] * price(u), 0) + gp.reduce((a, g) => a + gq[g.sp] * g.price, 0);
      const names = [...picks.map(([k, u]) => `${fmt(qty[u])} ${k}`), ...gp.map(g => `${fmt(gq[g.sp])} 顆${g.n}`)];
      go.disabled = !names.length;
      go.textContent = names.length ? `兌換：${lsMode === 'b' ? '買' : '賣'} ${names.join('、')}　💰 ${lsMode === 'b' ? '−' : '+'}${fmt(coins)}`
        : (lsMode === 'b' ? '選好要買幾顆，再按這裡兌換' : '選好要賣幾顆，再按這裡兌換');
      return { picks, coins, gp, names };
    };
    $$('.g-lsline[data-u]').forEach(r => {
      const u = +r.dataset.u, inp = r.querySelector('input');
      const set = n => { qty[u] = Math.max(0, Math.min(maxOf(u), Math.floor(+n || 0))); inp.value = qty[u]; sum(); };
      r.querySelectorAll('[data-q]').forEach(b => (b.onclick = () => set(qty[u] + +b.dataset.q)));
      inp.oninput = () => { if (inp.value !== '') set(inp.value); }; inp.onchange = () => set(inp.value);
      r.querySelector('.g-lsmax').onclick = () => set(maxOf(u));
    });
    go.onclick = () => {
      const { picks, coins, gp } = sum(); if (!picks.length && !gp.length) return;
      const what = [...picks.map(([k, u]) => `${fmt(qty[u])} 顆${LS.nm(k)}`), ...gp.map(g => `${fmt(gq[g.sp])} 顆${g.n}`)].join('、');
      if (lsMode === 'b') {
        if (G.coins < coins || !confirm(`要用 ${fmt(coins)} 金幣買 ${what}嗎？`) || !spend(coins)) return;
        addLs(picks.reduce((a, [, u]) => a + qty[u] * u, 0)); buySound(); toast(`💎 買到 ${what}！`);
      } else {
        const need = picks.reduce((a, [, u]) => a + qty[u] * u, 0);
        if ((G.ls || 0) < need || !confirm(`要賣掉 ${what}，換 ${fmt(coins)} 金幣嗎？`)) return;
        let got = picks.reduce((a, [, u]) => a + qty[u] * price(u), 0); G.ls -= need;
        for (const g of gp) got += Tank.sellGems(g.sp, gq[g.sp]);   // 特殊寶石：夠才扣（扣在靈魚池存檔），扣到多少給多少
        G.coins += got; save(true); hud(); buySound(); toast(`💰 換到 ${fmt(got)} 金幣`);
      }
      me();
    };
    sum();
    $$('.g-lsline[data-gem]').forEach(r => {
      const g = GL.find(x => x.sp === r.dataset.gem), inp = r.querySelector('input');
      const set = n => { gq[g.sp] = Math.max(0, Math.min(g.have, Math.floor(+n || 0))); inp.value = gq[g.sp]; sum(); };
      r.querySelectorAll('[data-gq]').forEach(b => (b.onclick = () => set(gq[g.sp] + +b.dataset.gq)));
      inp.oninput = () => { if (inp.value !== '') set(inp.value); }; inp.onchange = () => set(inp.value);
      r.querySelector('.g-lsmax').onclick = () => set(g.have);
    });
  }
  // 一組練完的兩個選擇：去商店／去靈魚池
  function choiceHtml() {
    if (!G.on) return '';
    const h = Tank.hungry(), n = Tank.count();
    return `${window.Battle ? Battle.btnHtml() : ''}<div class="g-choice2">
        <button class="btn gbtn big" id="gShop">🛒 去商店</button>
        <button class="btn gbtn fish big ${h ? 'glow' : ''}" id="gFeed">${h ? '🍤 魚餓了，餵魚去' : n ? '🐠 看我的靈魚池' : '🐠 去買第一條魚'}</button>
      </div>`;
  }
  // 從上方 💰／🐠 進去，按返回要回到原本的畫面（例如單字卡練到一半）（2026-12-15 使用者）：
  // 把原畫面整塊先收起來（按鈕、進度都還在），回來時原封不動放回去
  function keepScreen() {
    const box = document.getElementById('app');
    if (!box || typeof setKeys !== 'function') return () => (typeof showStart === 'function' ? showStart() : location.reload());
    const frag = document.createDocumentFragment(); while (box.firstChild) frag.appendChild(box.firstChild);
    const keys = typeof keyHandler !== 'undefined' ? keyHandler : null, click = box.onclick, y = scrollY;
    const cr = document.getElementById('crumb'), hb = document.getElementById('homeBtn');
    const crumb = cr ? cr.textContent : '', hbT = hb ? hb.textContent : '', hbH = hb ? hb.hidden : true, hbTop = hb ? hb.dataset.top : undefined;
    return () => {
      if (typeof Speech !== 'undefined') Speech.stop();
      box.innerHTML = ''; box.appendChild(frag); box.onclick = click; setKeys(keys);
      if (cr) cr.textContent = crumb;
      if (hb) { hb.textContent = hbT; hb.hidden = hbH; if (hbTop) hb.dataset.top = hbTop; else delete hb.dataset.top; }
      hud(); dock(); scrollTo(0, y);
    };
  }
  // 商店有新商品：上面的 💰 一直閃，下面跳「商店有新商品」，按了別的地方提示字就收；進過商店 💰 才停（2026-12-18 使用者）
  // 以後上新商品，把 SHOP_NEW 改成新的名字就好（單字術那邊 coins.js 也要一起改）
  const SHOP_NEW = 'lu1';
  const SHOP_NEW_N = '玄鐵爐';   // 提示寫出新商品名稱（2026-12-18 使用者：「xxx 上架了，快來體驗」）   // 縮放液、彩液
  let shopTipGone = false;
  // 看過新商品：除了這台（localStorage），也記進帳號存檔 G.shopSeen（2026-12-22 使用者「玄鐵爐上架了 是不是只要點進去商店就該消失了」）→ 換裝置、冒險版↔單字術都不會再跳
  function shopSeenNow() {
    try { localStorage.setItem('jhvocab-game:shopseen', SHOP_NEW); } catch (e) { /* */ }
    if (G.on && G.shopSeen !== SHOP_NEW) { G.shopSeen = SHOP_NEW; save(true); }
  }
  function shopNewHint(el) {
    let seen = ''; try { seen = localStorage.getItem('jhvocab-game:shopseen') || ''; } catch (e) { /* */ }
    if (G.shopSeen === SHOP_NEW && seen !== SHOP_NEW) { seen = SHOP_NEW; try { localStorage.setItem('jhvocab-game:shopseen', SHOP_NEW); } catch (e) { /* */ } }   // 帳號裡看過了
    const on = G.on && seen !== SHOP_NEW;
    el.classList.toggle('shopnew', on);
    // 點過 💰 或提示：算看過了，不再閃，等下一批新商品（2026-12-18 使用者）
    const seenNow = () => { shopSeenNow(); el.classList.remove('shopnew'); const x = document.getElementById('shopTip'); if (x) x.remove(); shopTipGone = true; };
    if (!el.dataset.sn) { el.dataset.sn = '1'; el.addEventListener('click', () => { if (el.classList.contains('shopnew')) seenNow(); }, true); }
    let t = document.getElementById('shopTip');
    if (!on || shopTipGone || (window.Practice && Practice.active)) { if (t) t.remove(); return; }
    if (t) return;
    t = document.createElement('button'); t.id = 'shopTip'; t.type = 'button'; t.textContent = `🛒 ${SHOP_NEW_N}上架了，快來體驗！`;
    t.onclick = e => { e.stopPropagation(); seenNow(); Tank.showShop(keepScreen(), 'tank'); };
    document.body.appendChild(t);
    const place = () => { const r = el.getBoundingClientRect(); if (!r.width || document.getElementById('fkTank')) { t.style.display = 'none'; return; } t.style.display = '';
      const ev = document.getElementById('evtTip'), eb = ev && ev.style.display !== 'none' ? ev.getBoundingClientRect() : null;
      t.style.top = ((eb && eb.bottom > r.bottom ? eb.bottom : r.bottom) + 8) + 'px'; t.style.left = Math.max(6, r.left + r.width / 2 - t.offsetWidth / 2) + 'px'; t.style.setProperty('--ax', (r.left + r.width / 2 - parseFloat(t.style.left)) + 'px'); };
    place();
    const watch = setInterval(() => { if (!document.getElementById('shopTip')) return clearInterval(watch); place(); }, 400);
    setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (e.target === t) return; shopTipGone = true; t.remove(); document.removeEventListener('pointerdown', off, true); }, true), 300);
  }
  // 上方的金幣顯示
  function hud(bump) {
    const el = document.getElementById('coinHud');
    if (!el) return;
    el.hidden = !G.on;
    el.textContent = `💰 ${kfmt(G.coins)}`; el.setAttribute('aria-label', `金幣 ${fmt(G.coins)}`);
    if (!el.onclick) {   // 點金幣：直接去商店；有新商品就開新商品那一頁（2026-12-18 使用者：💰 進商店，原本的內容併到 🧍）
      el.style.cursor = 'pointer'; el.title = '商店'; el.setAttribute('role', 'button');
      el.onclick = () => { const nw = el.classList.contains('shopnew'); if (nw && typeof Tank !== 'undefined') Tank.showShop(keepScreen(), 'tank'); else showShop(keepScreen()); };
    }
    let cb = document.getElementById('hdChar');   // 🧍 我的角色（冒險版也有，跟單字術一樣）
    if (!cb) {
      cb = document.createElement('button'); cb.id = 'hdChar'; cb.className = 'tank-hud char-hud'; cb.title = '我的角色'; cb.setAttribute('aria-label', '我的角色');
      cb.onclick = () => showChar(keepScreen());
      el.after(cb);
    }
    cb.hidden = !G.on;
    const ck = JSON.stringify([G.eq, G.look]); if (cb.dataset.k !== ck) { cb.dataset.k = ck; cb.innerHTML = avatar(G.eq, G.look, 1.3); }
    if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    shopNewHint(el);
    let fb = document.getElementById('hdTank');   // 🐠 直接進靈魚池（2026-12-14 使用者）
    if (!fb) {
      fb = document.createElement('button'); fb.id = 'hdTank'; fb.className = 'tank-hud'; fb.textContent = '🐠';
      fb.title = '我的靈魚池'; fb.setAttribute('aria-label', '我的靈魚池');
      fb.onclick = () => { if (typeof Tank !== 'undefined') Tank.show(keepScreen()); };
      (document.getElementById('hdChar') || el).after(fb);
    }
    fb.hidden = !G.on;
    // 缸底有還沒撿的寶物：魚上面標數字（2026-12-15 使用者）
    let n = 0; try { n = ((JSON.parse(localStorage.getItem('jhvocab-game:tank') || 'null') || {}).floor || []).length; } catch (e) { /* */ }
    const h = n ? `🐠<b class="tk-b">${n}</b>` : '🐠';
    if (fb.innerHTML !== h) fb.innerHTML = h;
    fb.title = n ? `我的靈魚池：缸底有 ${n} 個寶物可以撿` : '我的靈魚池';
    let hg = 0; try { hg = (((JSON.parse(localStorage.getItem('jhvocab-game:tank') || 'null') || {}).fish) || []).filter(f => 1 - (Date.now() - (f.ft || 0)) / (48 * 36e5) < 0.5).length; } catch (e) { /* */ }
    evtHint(fb, G.on, (G.tickets || []).filter(t => !t.u).length > 0 || (G.ticket2 || 0) > 0 || (twDay() <= 20261227 && G.coins >= 20000), G.on ? hg : 0, hg);   // 有活動就閃（沒錢才會去賺，2026-12-15 使用者）
  }

  // 上方 🐠：有活動可以參加（有活動券或金幣夠）就閃得明顯一點，第一次進來再出一個提示「魚缸有活動囉！」；
  // 一開始練習（閃卡、測驗、背單字）提示就收掉，不會蓋到練習（2026-12-15 使用者）
  let evtGone = false;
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
  function evtHint(fb, on, can, hung, hgAll) {   // hung：幾條魚餓了（半飽以下）→ 小閃一下＋提示「魚餓了」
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

  // 原本點 💰 的「我的角色和靈魚池」：2026-12-18 使用者要併進 🧍「我的角色」→ 同一頁
  function showMine(back) { if (G.on) showChar(back); }

  /* ---------------- 角色像素圖（原創 SVG） ---------------- */
  // 20 × 34 格的方塊小人；eq 決定盔甲顏色、武器、盾牌、披風、翅膀
  function avatar(eq, look, scale = 6, opts = {}) {
    look = look || {};
    const skin = SKINS[look.skin || 0], shirt = SHIRTS[look.shirt || 0], hair = HAIRS[look.hair || 0];
    const R = [];
    const r = (x, y, w, h, c) => R.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`);
    const it = s => { const x = ITEM[eq[s]]; return opts.ref === 2 ? refd2(x) : opts.ref ? refd(x) : eq === G.eq ? eff(x) : x; };
    const mt = s => (it(s) ? MAT[it(s).m] : null);
    // 翅膀（在身體後面）
    const wg = it('wings');
    if (wg) {
      const m = MAT[wg.m];
      r(0, 10, 5, 3, m.l); r(1, 13, 5, 4, m.c); r(2, 17, 4, 4, m.d); r(0, 13, 1, 6, m.d);
      r(15, 10, 5, 3, m.l); r(14, 13, 5, 4, m.c); r(14, 17, 4, 4, m.d); r(19, 13, 1, 6, m.d);
    }
    // 披風
    const cp = mt('cape');
    if (cp) { r(6, 10, 8, 17, cp.d); r(5, 26, 10, 1, cp.d); if (cp.l && it('cape').m === 'founder') { r(6, 10, 8, 1, cp.l); r(5, 26, 10, 1, cp.l); } }
    // 頭
    r(6, 2, 8, 8, skin); r(6, 2, 8, 2, hair); r(6, 4, 1, 2, hair); r(13, 4, 1, 2, hair);
    r(8, 6, 1, 1, '#1d2433'); r(11, 6, 1, 1, '#1d2433'); r(9, 8, 2, 1, '#9b5b4b');
    const hm = mt('helmet');
    if (hm) { r(5, 1, 10, 3, hm.c); r(5, 4, 1, 4, hm.c); r(14, 4, 1, 4, hm.c); r(6, 1, 8, 1, hm.l); r(5, 3, 10, 1, hm.d); }
    // 身體與手
    r(6, 10, 8, 8, shirt); r(4, 10, 2, 7, shirt); r(14, 10, 2, 7, shirt); r(4, 17, 2, 2, skin); r(14, 17, 2, 2, skin);
    const ch = mt('chest');
    if (ch) { r(6, 10, 8, 8, ch.c); r(4, 10, 2, 4, ch.c); r(14, 10, 2, 4, ch.c); r(7, 11, 6, 1, ch.l); r(6, 17, 8, 1, ch.d); r(9, 12, 2, 4, ch.d); }
    // 腿
    r(6, 18, 4, 8, '#3b4a8a'); r(10, 18, 4, 8, '#33407a');
    const lg = mt('legs');
    if (lg) { r(6, 18, 8, 2, lg.d); r(6, 20, 3, 5, lg.c); r(11, 20, 3, 5, lg.c); r(9, 20, 2, 5, lg.d); }
    // 鞋子
    const bt = mt('boots');
    r(6, 26, 4, 2, bt ? bt.c : '#5b3a1e'); r(10, 26, 4, 2, bt ? bt.c : '#5b3a1e');
    if (bt) { r(6, 27, 4, 1, bt.d); r(10, 27, 4, 1, bt.d); }
    // 盾牌（左手）
    const sh = mt('shield');
    if (sh) { r(1, 12, 5, 8, sh.d); r(2, 13, 3, 6, sh.c); r(3, 14, 1, 4, sh.l); }
    // 武器（右手）
    const wp = it('weapon');
    if (wp) {
      const m = MAT[wp.m];
      if (wp.rf) R.push(`<rect x="${wp.kind === 'hammer' ? 12 : 15}" y="${wp.kind === 'hammer' ? 2 : 3}" width="${wp.kind === 'hammer' ? 10 : 4}" height="${wp.kind === 'hammer' ? 7 : 14}" fill="${m.g}" opacity=".45"/>`);   // 淬鍊過的武器有光暈
      if (wp.kind === 'hammer') { r(16, 7, 2, 13, '#6e4a27'); r(13, 3, 8, 5, m.c); r(13, 3, 8, 1, m.l); r(13, 7, 8, 1, m.d); }
      else { r(16, 5, 2, 11, m.c); r(16, 5, 1, 11, m.l); r(17, 4, 1, 1, m.c); r(14, 16, 6, 1, m.d); r(16, 17, 2, 3, '#6e4a27'); }
    }
    if (opts.star && (wp && wp.m === 'star')) R.push('<rect x="0" y="0" width="20" height="30" fill="url(#gl)" opacity=".25"/>');
    return `<svg class="px ${opts.cls || ''}" viewBox="0 0 20 30" width="${20 * scale}" height="${30 * scale}" shape-rendering="crispEdges" aria-hidden="true">${opts.star ? '<defs><radialGradient id="gl"><stop offset="0" stop-color="#e2ccff"/><stop offset="1" stop-color="#e2ccff" stop-opacity="0"/></radialGradient></defs>' : ''}${R.join('')}</svg>`;
  }
  // 修為特效（2026-12-14 使用者）：照單字量的大境界，人物後面有靈氣、腳下有法陣圈、身邊飄光點
  const AURA = ['', '#63e6be', '#ffd43b', '#b197fc', '#f783ac', '#ff8787', '#ffa94d', '#ffe066', '#ffffff'];
  function aura(svg, ri) {
    if (ri == null) ri = myRi();
    const c = AURA[ri] || '';
    if (!c) return `<div class="g-aura r0">${svg}</div>`;
    const n = Math.min(10, 2 + ri * 2);
    const pts = Array.from({ length: n }, (_, k) => `<i class="g-pt" style="left:${8 + ((k * 37) % 84)}%;animation-delay:${(k * 0.53) % 3}s;animation-duration:${2.4 + (k % 3) * 0.6}s"></i>`).join('');
    return `<div class="g-aura r${ri}" style="--ac:${c}">${svg}<div class="g-ring"></div>${ri >= 3 ? '<div class="g-ring g-ring2"></div>' : ''}${ri >= 2 ? pts : ''}</div>`;
  }
  // 開山弟子（2026-12-14 使用者）：到 12/14 晚上 11:20（台灣）為止有玩過的人才有；之後才開始玩的沒有。
  // 看存檔裡有日期的紀錄（複習、練完一組、在單字術賺金幣的日期）是不是在截止前；12/21 前同步進來的舊紀錄也算
  const FOUNDER_CUT = Date.UTC(2026, 11, 14, 15, 20), FOUNDER_DAY = Math.floor((FOUNDER_CUT + 8 * 3600000) / 86400000);
  function playedBefore() {
    if (Date.now() < FOUNDER_CUT) return !!((G.owned || []).length || G.earned > 0 || G.coins > 0);
    const old = d => typeof d === 'number' && d > 0 && d <= FOUNDER_DAY;
    if ((G.tickets || []).some(t => old(t.d))) return true;
    if (Object.values(G.rv || {}).some(old) || Object.values(G.rvf || {}).some(old)) return true;
    if (G.pre) return true;
    try {
      const x = JSON.parse(localStorage.getItem('jhvocab-game:coinx') || 'null');
      for (const days of Object.values((x && x.d) || {})) for (const k of Object.keys(days || {})) if (k <= '2026-12-14') return true;
    } catch (e) { /* */ }
    return false;
  }
  function founder() {
    if (G.founder) return;
    if (Date.now() < FOUNDER_CUT && ((G.owned || []).length || G.earned > 0 || G.coins > 0)) G.pre = 1;   // 截止前打開過、有進度：記下來
    if (Date.now() >= Date.UTC(2026, 11, 21) || !playedBefore()) return;
    G.founder = 1;
    if (!G.owned.includes('cp_founder')) G.owned.push('cp_founder');
    save(true);
    setTimeout(() => { try { toast('🏅 謝謝你是最早一起練單字的玩家！送你「開山弟子」稱號和限定披風，到「我的角色」換上吧！', 4500); } catch (e) { /* */ } }, 1500);
  }
  window.addEventListener('gw-est', () => { const el = document.getElementById('gMineAv'); if (el) el.innerHTML = aura(avatar(G.eq, G.look, 6));
    const lv = document.getElementById('gWordLv'); if (lv) lv.innerHTML = `${rootTag()}${wordLv()}${PVP && !document.getElementById('gMineAv') ? `　勝 ${G.wins}・敗 ${G.losses}` : ''}${G.founder ? '　<span class="g-title">🏅 開山弟子</span>' : ''}${G.bdTitle ? `　<span class="g-title">⚔ ${FIRST_REAL_WIN.title}</span>` : ''}${G.bdTitle2 ? `　<span class="g-title">⚔ ${FIRST_L2.title}</span>` : ''}${nbTitles()}${ptsLine()}`; });
  // 角色縮圖（頭到腰）：存進存檔 avs，單字術最上面的人物按鈕用（只有方塊，沒有別的標籤）
  function thumb() {
    const svg = avatar(G.eq, G.look, 1);
    const rects = (svg.match(/<rect [^>]*\/>/g) || []).filter(r => !/url\(/.test(r)).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="2 0 16 20" shape-rendering="crispEdges">${rects}</svg>`;
  }
  const itemIcon = it => avatar({ [it.s]: it.id }, null, 2, { cls: 'icon-only s-' + it.s });

  /* ---------------- 商店 ---------------- */
  const RBP_PIC = '<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><circle cx="20" cy="22" r="12" fill="#e03131" stroke="#8a1c1c" stroke-width="2"/><ellipse cx="15" cy="17" rx="4" ry="2.6" fill="#fff" opacity=".7"/><path d="M20 10 q4 -6 9 -5" stroke="#2f9e44" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>';
  // 熔爐的圖（原創）：三腳銅爐＋火焰
  (() => { const st = document.createElement('style'); st.textContent = '.g-tiles{display:flex;gap:10px;margin-top:8px}.g-tile{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 6px;border:2px solid #d6d3d1;border-radius:14px;background:#f5f5f4;color:#57534e;cursor:pointer;font:inherit}.g-tile .g-tile-pic{height:64px;display:flex;align-items:center;justify-content:center;filter:grayscale(1);opacity:.45}.g-tile .g-tile-pic svg{width:auto;height:60px}.g-tile.on{border-color:#f0b429;background:#fff8e1;color:#7a4b00;box-shadow:0 0 10px rgba(255,183,3,.35)}.g-tile.on .g-tile-pic{filter:none;opacity:1}.g-tile b{font-size:14px}.g-tile small{font-size:12px;opacity:.8}.g-furn-pop{position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px}.g-furn-pop[hidden]{display:none}.g-furn-card{background:#fff;border-radius:16px;padding:16px;max-width:420px;width:100%;max-height:85vh;overflow:auto;color:#333}.g-furn-card h3{margin:0 0 8px}'; document.head.appendChild(st); })();   // 我的角色：寶箱／玄鐵爐兩顆圖片按鈕（2026-12-20）
  const LU_PIC = '<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><path d="M14 8 q3 -5 6 0 q3 -5 6 0 q-2 4 -6 4 q-4 0 -6 -4z" fill="#ff922b"/><path d="M17 9 q3 -3 6 0 q-3 2 -6 0z" fill="#ffd43b"/><rect x="8" y="12" width="24" height="4" rx="2" fill="#a0522d"/><path d="M9 16 h22 l-2 14 q-9 4 -18 0z" fill="#c26a2b" stroke="#6b3410" stroke-width="1.5"/><rect x="15" y="20" width="10" height="5" rx="1" fill="#ffd43b" opacity=".85"/><rect x="11" y="30" width="3" height="6" fill="#6b3410"/><rect x="26" y="30" width="3" height="6" fill="#6b3410"/><rect x="18.5" y="31" width="3" height="5" fill="#6b3410"/></svg>';
  // 🔨 拍賣區（2026-12-20 使用者「玄鐵爐跟紅豆丹可以收進去裡面」）：稀有的玄鐵爐、紅豆丹（照舊缺貨、不能賣）＋賣重複的獎品
  function showAuction(back) {
    screen(`<div class="stack g-page">
      ${shopSwitch('auc')}
      <h3 style="margin:4px 0 0">🔨 稀有拍賣品</h3>
      <div class="g-item g-lu"><div class="g-item-pic">${LU_PIC}</div><div class="g-item-txt"><b>🔥 玄鐵爐</b><span class="muted">${G.lu ? `你有 ${1 + ((G.dup || {})['lu:1'] || 0)} 座${luName()}。` : ''}字訣術練到第 10 層以後，放進 ${ZJ_NEED} 片字訣碎片就能突破成「字訣術・圓滿」。${G.lu ? '' : `<br>商店缺貨中……天機寶鼎有機會尋得玄鐵碎片。`}</span><span class="g-price">${LS.icon('極品', 16)} 1 顆極品靈石</span></div>${G.lu ? '<button class="btn ghost small-btn" disabled>已擁有</button>' : '<button class="btn ghost small-btn" disabled>缺貨</button>'}</div>   <!-- 2026-12-19 使用者：玄鐵爐也缺貨買不到，只能自己找玄鐵碎片做 -->
      <div class="g-item g-rbp"><div class="g-item-pic">${RBP_PIC}</div><div class="g-item-txt"><b>🔴 紅豆丹</b><span class="muted">帶在身上：對戰或挑戰魔王時，血量低於一半會自動回 10% 的血一次。戰鬥中可用，打完不會少。商店缺貨中……聽說小說區可以找到。你有 <b>${G.rbp || 0}</b> 顆</span><span class="g-price">${LS.icon('星辰石', 16)} 1 顆星辰石</span></div><button class="btn ghost small-btn" disabled>缺貨</button></div>
      <div id="mkBox"></div>
      <h3 style="margin:8px 0 0">💰 賣給商店</h3>
      <div class="g-item"><div class="g-item-txt"><b>📦 重複的獎品</b><span class="muted">已經有的東西、多的碎片都留在這裡，想賣再賣。現在有 <b>${dupCount()}</b> 件</span></div><button class="btn small-btn" id="gAucDup" ${dupCount() ? '' : 'disabled'}>去賣</button></div>
      <div class="row"><button class="btn ghost" id="gBack">← 回去</button><button class="btn gbtn" id="gToChar" style="margin-left:auto">🧍 看我的角色</button></div>
    </div>`, { crumb: '拍賣區' });
    bindShopSwitch(back);
    $('#gAucDup').onclick = () => showDup(() => showAuction(back));
    // 玩家寄賣（market.js，打開拍賣區才載入；2026-12-20 使用者）
    { const box = document.getElementById('mkBox'), go = () => window.Market && box.isConnected && Market.mount(box, () => {});
      if (window.Market) go(); else { const sc = document.createElement('script'); sc.src = 'market.js?v=9'; sc.onload = go; document.head.appendChild(sc); } }
    $('#gBack').onclick = () => back();
    $('#gToChar').onclick = () => showChar(() => showAuction(back));
  }
  function showShop(back, slot) {
    slot = slot || 'weapon';
    const list = ITEMS.filter(x => x.s === slot && (!x.gift || G.owned.includes(x.id)));
    const ri = myRi();
    screen(`<div class="stack g-page">
      ${shopSwitch('gear')}
      <!-- 2026-12-19 使用者：玄鐵爐和紅豆丹都標 1 顆星辰石，但永遠「缺貨」買不到（有錢也買不到）；拿到了也不能賣 -->
      <div class="g-tabs">${SLOTS.map(s => `<button class="${s === slot ? 'on' : ''}" data-s="${s}">${SLOT_NAME[s]}</button>`).join('')}</div>
      <div class="g-shop">${list.map(it => {
        const own = G.owned.includes(it.id), worn = G.eq[it.s] === it.id;
        const stat = it.atk ? `攻擊 +${it.atk}` : it.def ? `防禦 +${it.def}` : `飛行 +${it.spd}`;
        return `${RTIER[it.m] ? '<div class="g-pair">' : ''}<div class="g-item ${worn ? 'worn' : ''}">
          <div class="g-item-pic m-${it.m}">${shopPic(it)}</div>
          <div class="g-item-txt"><b>${it.n}</b><span class="muted">${stat}</span><span class="g-price">${own ? (worn ? '✓ 穿在身上' : '已擁有') : it.gift ? '🏅 紀念' : '💰 ' + fmt(it.p)}</span></div>
          ${own ? (worn ? '<button class="btn ghost small-btn" disabled>使用中</button>' : `<span class="g-btn2" style="display:flex;flex-direction:column;gap:4px;flex-shrink:0"><button class="btn small-btn" data-eq="${it.id}">換上</button>${!it.gift && it.p ? `<button class="btn ghost small-btn" data-back="${it.id}">賣回 💰${fmt(gearBack(it))}</button>` : ''}</span>`)
            : `<button class="btn primary small-btn" data-buy="${it.id}" ${canPay(it.p) ? '' : 'disabled'}>${canPay(it.p) ? '購買' : lack(it.p)}</button>`}
        </div>${refRow(it, own, ri)}${RTIER[it.m] ? '</div>' : ''}`;
      }).join('')}</div>
      <div class="row"><button class="btn ghost" id="gBack">← 回去</button><button class="btn gbtn" id="gToChar" style="margin-left:auto">🧍 看我的角色</button></div>
    </div>`, { crumb: '商店' });
    { const d = document.getElementById('gShopDup'); if (d) d.onclick = () => showDup(() => showShop(back, slot)); }
    bindShopSwitch(back);
    $$('.g-tabs button').forEach(b => (b.onclick = () => showShop(back, b.dataset.s)));
    { const lb = document.getElementById('gBuyLu'); if (lb) lb.onclick = () => {
      if (G.lu || (G.ls || 0) < LU_LS || !confirm('要用 1 顆極品靈石買玄鐵爐嗎？')) return;
      G.ls -= LU_LS; G.lu = 1; save(true); hud(); buySound(); toast('🔥 買到玄鐵爐了！集滿 10 片字訣碎片，就能在「我的角色」煉出字訣術', 3200);
      showShop(back, slot);
    }; }
    if (document.getElementById('gBuyRbp')) $('#gBuyRbp').onclick = () => {
      if ((G.ls || 0) < RBP_LS || !confirm('要用 1 顆星辰石買 1 顆紅豆丹嗎？')) return;
      G.ls -= RBP_LS; G.rbp = (G.rbp || 0) + 1; save(true); hud(); buySound(); toast(`🔴 買到紅豆丹！現在有 ${G.rbp} 顆`, 2400);
      showShop(back, slot);
    };
    $$('[data-buy]').forEach(b => (b.onclick = () => {
      const it = ITEM[b.dataset.buy];
      if (!canPay(it.p)) return;
      if (!confirm(`要花 ${fmt(it.p)} 金幣買「${it.n}」嗎？`)) return;
      if (!pay(it.p)) return;
      G.owned.push(it.id); G.eq[it.s] = it.id; save(true); hud();
      buySound(); toast(`買到「${it.n}」，已經穿上了！`);
      showShop(back, slot);
    }));
    $$('[data-back]').forEach(b => (b.onclick = () => {   // 賣回裝備商店（9 折）
      const it = ITEM[b.dataset.back]; if (!it || it.gift || !it.p || !G.owned.includes(it.id) || G.eq[it.s] === it.id) return;
      const rfd = (G.rf || {})[it.id];
      if (!confirm(`要把「${it.n}」賣回裝備商店，拿 💰 ${fmt(gearBack(it))} 嗎？${rfd ? '\n\n⚠️ 這件淬鍊過，賣回商店淬鍊就沒了（只照原本的價錢算）。淬鍊過的可以拿去拍賣區寄賣。' : ''}`)) return;
      G.owned = G.owned.filter(x => x !== it.id); if (G.rf) delete G.rf[it.id]; if (G.rf2) delete G.rf2[it.id]; if (G.rfOff) delete G.rfOff[it.id];
      addCoins(gearBack(it)); save(true); hud(); toast(`賣掉「${it.n}」，+💰 ${fmt(gearBack(it))}`); showShop(back, slot);
    }));
    $$('[data-eq]').forEach(b => (b.onclick = () => { const it = ITEM[b.dataset.eq]; G.eq[it.s] = it.id; save(true); toast(`換上「${it.n}」`); showShop(back, slot); }));
    $$('[data-rf]').forEach(b => (b.onclick = () => {
      const it = ITEM[b.dataset.rf], t = RTIER[it.m], useXf = b.dataset.via === 'xf', gk = rgemOf(it), gn = RGEM_NM[gk][0];
      if (!G.owned.includes(it.id) || (G.rf || {})[it.id] || myPts() < t.pt || (G.ls || 0) < t.cost) return;
      if (useXf ? (G.xf || 0) < RGEM_XF : !((tankGems(gk) || 0) >= RGEM_N)) return;
      if (!confirm(`要花 ${LS.full(t.cost)}靈石＋${useXf ? `${RGEM_XF} 片仙界碎片` : `${RGEM_N} 顆${gn}`}，把「${it.n}」淬鍊成「${refName(it)}」嗎？\n原本的樣子不會不見，之後可以隨時切換。`)) return;
      if (useXf ? (G.xf || 0) < RGEM_XF : !Tank.useGems(gk, RGEM_N)) return;   // 先確定材料扣得到（寶石扣在靈魚池存檔），才淬鍊
      if (useXf) G.xf -= RGEM_XF;
      G.ls -= t.cost; (G.rf = G.rf || {})[it.id] = Date.now(); if (G.rfOff) delete G.rfOff[it.id];
      save(true); hud(); buySound(); toast(`✨ 淬鍊成功！「${refName(it)}」`, 2600);
      showShop(back, slot);
    }));
    $$('[data-rft]').forEach(b => (b.onclick = () => {
      const id = b.dataset.rft; G.rfOff = G.rfOff || {};
      if (G.rfOff[id]) delete G.rfOff[id]; else G.rfOff[id] = 1;
      save(true); toast(G.rfOff[id] ? `換回「${ITEM[id].n}」的樣子` : `換成「${(G.rf2 || {})[id] ? '極・' : ''}${refName(ITEM[id])}」的樣子`); showShop(back, slot);
    }));
    $$('[data-rf2]').forEach(b => (b.onclick = () => {
      const it = ITEM[b.dataset.rf2], need = xfNeed(it);
      if (!G.lu || !(G.rf || {})[it.id] || (G.rf2 || {})[it.id] || myPts() < RTIER[it.m].pt * 3 || (G.xf || 0) < need || (G.ls || 0) < rf2Cost(it)) return;   // 2026-12-19 使用者：碎片都要丟進玄鐵爐
      if (!confirm(`要用 ${need} 片仙界碎片和 ${RF2_K[it.s]} 顆上品靈石，把「${refName(it)}」第二階淬鍊成「極・${refName(it)}」嗎？\n打互動魔王的特效：${XIAN[it.s]}`)) return;
      G.ls -= rf2Cost(it); (G.rf2p = G.rf2p || {})[it.id] = rf2Cost(it);
      G.xf -= need; (G.rf2 = G.rf2 || {})[it.id] = Date.now(); if (G.rfOff) delete G.rfOff[it.id];
      save(true); hud(); buySound(); toast(`🌟 第二階淬鍊成功！「極・${refName(it)}」`, 2600);
      showShop(back, slot);
    }));
    $('#gBack').onclick = back;
    $('#gToChar').onclick = () => showChar(back);
  }
  // 淬鍊那一行：已淬鍊（可切換外觀）／境界不足／還沒買／可以淬鍊
  function refRow(it, own, ri) {
    const t = RTIER[it.m]; if (!t) return '';
    const done = (G.rf || {})[it.id], name = refName(it), pts = myPts();
    const pic = `<div class="g-item-pic g-rfpic">${avatar({ [it.s]: it.id }, { skin: 0, shirt: 0, hair: 0 }, 1.6, { ref: true })}</div>`;
    let right, note;
    if (done) { note = (G.rfOff || {})[it.id] ? '已淬鍊・現在用原本的樣子' : '已淬鍊・現在用淬鍊的樣子'; right = `<button class="btn small-btn" data-rft="${it.id}">切換外觀</button>`; }
    else if (pts < t.pt) { note = `🔒 修練點要累積到 ${t.pt.toLocaleString()} 點（你有 ${pts.toLocaleString()} 點）`; right = '<button class="btn ghost small-btn" disabled>點數不足</button>'; }
    else if (!own) { note = `先買到「${it.n}」才能淬鍊`; right = '<button class="btn ghost small-btn" disabled>還沒擁有</button>'; }
    else {   // 材料清單：有 X / 需 Y，缺的標紅＋寫怎麼拿（2026-12-21）
      const gk = rgemOf(it), [gn, gHow] = RGEM_NM[gk], gh = tankGems(gk), xf = G.xf || 0, lsOk = (G.ls || 0) >= t.cost, gOk = gh != null && gh >= RGEM_N, xOk = xf >= RGEM_XF;
      const m = (ok, txt) => `<span class="g-mat ${ok ? 'ok' : 'no'}">${ok ? '✓' : '✗'} ${txt}</span>`;
      note = [m(true, `修練點 ${pts.toLocaleString()} / ${t.pt.toLocaleString()}`), m(lsOk, `下品靈石 有 ${G.ls || 0} / 需 ${t.cost}`),
        m(gOk, `${gn} 有 ${gh == null ? '…' : gh} / 需 ${RGEM_N}${gOk ? '' : `（${gHow}）`}`),
        `<span class="g-mat ${xOk ? 'ok' : 'alt'}">或用 1 片仙界碎片代替寶石：有 ${xf} 片${xOk ? '' : '（開寶箱、讀小說有機會拿到）'}</span>`].join('');
      right = `<div class="g-rfbtns">${gOk || !xOk ? `<button class="btn primary small-btn" data-rf="${it.id}" data-via="gem" ${lsOk && gOk ? '' : 'disabled'}>${!lsOk ? '靈石不夠' : gOk ? `淬鍊（用${gn}）` : `${gn}不夠`}</button>` : ''}`
        + `${xOk ? `<button class="btn ${gOk ? '' : 'primary '}small-btn" data-rf="${it.id}" data-via="xf" ${lsOk ? '' : 'disabled'}>${lsOk ? '淬鍊（用仙界碎片）' : '靈石不夠'}</button>` : ''}</div>`; }
    let row2 = '';
    if (done) {   // 第二階淬鍊（仙界碎片）
      const d2 = (G.rf2 || {})[it.id], xf = G.xf || 0, need = xfNeed(it), pt2 = t.pt * 3, ok = G.lu && pts >= pt2 && xf >= need && (G.ls || 0) >= rf2Cost(it);
      const pic2 = `<div class="g-item-pic g-rfpic">${avatar({ [it.s]: it.id }, { skin: 0, shirt: 0, hair: 0 }, 1.6, { ref: 2 })}</div>`;
      row2 = `<div class="g-item g-rf g-rf2 ${d2 ? 'done' : ''}">${pic2}<div class="g-item-txt"><b>🌟 第二階淬鍊：極・${name}</b><span class="muted">${d2 ? `已完成第二階淬鍊・打互動魔王：${XIAN[it.s]}` : `<b>打互動魔王的特效：${XIAN[it.s]}</b><br>把 ${need} 片仙界碎片（你有 ${xf} 片）＋${RF2_K[it.s]} 顆上品靈石放進玄鐵爐淬鍊。練習＋複習點數要累積到 ${pt2.toLocaleString()} 點（你有 ${pts.toLocaleString()} 點）。${G.lu ? '' : '<b>要先有玄鐵爐</b>。'}仙界碎片：單字術小說連續答對 20 題、或開寶箱，有機會掉`}</span></div>${d2 ? '' : `<button class="btn primary small-btn" data-rf2="${it.id}" ${ok ? '' : 'disabled'}>${ok ? '淬鍊' : !G.lu ? '要玄鐵爐' : pts < pt2 ? '點數不足' : xf < need ? '碎片不夠' : '靈石不夠'}</button>`}</div>`;
    }
    return `<div class="g-item g-rf ${done ? 'done' : pts < t.pt ? 'locked' : ''} ${right.includes('g-rfbtns') ? 'g-rfm' : ''}">${pic}<div class="g-item-txt"><b>✨ 淬鍊：${name}</b><span class="muted">${note}</span></div>${right}</div>${row2}`;
  }
  // 商店小圖：只畫這件裝備（穿在灰色人形上）
  const shopPic = it => avatar({ [it.s]: it.id }, { skin: 0, shirt: 0, hair: 0 }, 2.2);

  /* ---------------- 角色 ---------------- */
  // 單字量（Lv.・境界）要 growth.js 算過才有：這頁也叫它算一次，算好會自己更新上面那行
  const calcWordLv = () => { try { if (window.CnnRead && CnnRead.bindGrowth) CnnRead.bindGrowth(null, document.createElement('button')); } catch (e) { /* */ } };
  // 我的角色（2026-12-18 使用者：原本 💰 那頁的東西都併進來；裝備放到人物右邊）
  // 靈根（實力測驗測出的天資）放在「Lv.」前面（2026-12-18 使用者）；沒測過就照舊 🧍
  const rootTag = () => { const rt = window.Growth && Growth.root && Growth.root(); if (rt) return `<span class="g-title" style="background:${rt.c};margin:0 4px 0 0" title="實力測驗測出的天資（${rt.est.toLocaleString()} 字）">🔮 ${rt.n}</span>`;
    const t = window.Growth && Growth.lv && Growth.lv() && Growth.tested && !Growth.tested();   // 算好了、但還沒做過實力測驗
    return t ? '<span class="g-title" style="background:#868e96;margin:0 4px 0 0" title="做實力測驗就會測出你的靈根">🔮 未測靈根</span>' : '🧍 '; };
  // 💪 怎麼變強（2026-12-19 使用者：魔王挑戰前面放進度清單，讓小朋友每天看到自己在前進；寶箱、天機寶鼎掉碎片是驚喜，不寫來源）
  function growHtml(CB, bossP) {
    const L = [], ok = (d, t) => L.push(`<li class="${d ? 'ok' : ''}">${d ? '✓' : '○'} ${t}</li>`);
    const eqd = SLOTS.filter(sl => G.eq[sl]), rf1 = eqd.filter(sl => (G.rf || {})[G.eq[sl]]).length, rf2 = eqd.filter(sl => (G.rf2 || {})[G.eq[sl]]).length;
    ok(eqd.length >= SLOTS.length, `裝備：穿了 ${eqd.length} / ${SLOTS.length} 個部位（商店買更好的）`);
    if (eqd.length) ok(rf1 >= eqd.length, `一階淬鍊：身上裝備 ${rf1} / ${eqd.length} 件（修練點 ${myPts().toLocaleString()}；每件還要 3 顆靈魚池寶石或 1 片仙界碎片）`);   // 2026-12-20 改看練字點數
    if (G.lu) ok(true, '玄鐵爐');
    else if ((G.xt || 0) >= XT_NEED) ok(false, `玄鐵爐：碎片集滿了，再練 ${Math.max(0, XT_Q - (G.xtq || 0))} 組單字（${G.xtq || 0} / ${XT_Q}）`);
    else ok(false, `玄鐵碎片 ${G.xt || 0} / ${XT_NEED}（集滿可以做玄鐵爐）`);
    if (eqd.length) ok(rf2 >= eqd.length, `第二階淬鍊：${rf2} / ${eqd.length} 件・仙界碎片 ${G.xf || 0} 片（每件 3 片＋上品靈石：披風 1 顆最便宜，武器 10 顆最貴）`);
    ok(!!sxLv(), sxLv() ? sxName(sxLv()) + (sxLv() < 10 ? `（再讀 ${sxLeft()} 章小說升一層）` : sxLv() === 10 ? '（讀到九上第 2 課拿到比武小本子就能突破）' : '') : '神識：讀完小說第 1 章就能領悟');
    ok(!!zjLv(), zjLv() ? zjName(zjLv()) + (zjLv() < 10 ? `（再 ${zjLeft().toLocaleString()} 單字點升一層）` : zjLv() === 10 ? `（${ZJ_NEED} 片字訣碎片可以突破成字訣術・圓滿）` : '') : '字訣術：讀完小說第 1 章，拿到「父親的書」就能學會');
    { const n = qxN(), L = qxLv(n); ok(L > 0, L ? `${qxName(L)}：受到的傷害少 ${Math.round(qxRed(L) * 100)}%${qxNext(n) ? `（再 ${qxNext(n)} 枚清心印升一層）` : ''}` : `清心術：今日複習全部完成得清心印，${QX[0][0]} 枚練成第一層（現在 ${n} 枚）`); }
    if (G.rbp) ok(true, `紅豆丹 ${G.rbp} 顆（血少一半時自動回血）`);
    for (const t of NIT) if (nit(t.k)) ok(true, `${t.e} ${t.n}${t.n0 ? ` ${nit(t.k)} 個` : ''}（${t.d}）`);
    if (G.accHist.length) {
      const cur = bossSkill(), gp = gearPower(G.eq) * zjMult() * sxMult() * qxMult() * fogM(CB);
      if (CB.fog) ok(fogFree(), fog8() ? '讀完小說八上：神識聽得穿幽冥霧' : qxLv() >= 3 ? '清心術第三層：幽冥霧對你沒用' : `${CB.name}藏在幽冥霧裡：讀完小說八上（第 18 章）神識才聽得穿，不然攻擊常常落空`);
      const need = gp > 0 ? Math.pow(bossP * 2 / gp, 2 / 3) : 9;
      const c = Math.round(cur * 100), n = Math.ceil(need * 100);
      ok(cur >= need, need > 1 ? `答對率 ${c}%：就算 100% 也還差一點，先把上面的變強，或帶紅豆丹` : cur >= need ? `答對率 ${c}%，已經夠打${CB.name}（要 ${n}%）` : `答對率 ${c}%，要 ${n}% 才打得過${CB.name}`);
    }
    return `<div class="g-grow"><b>💪 怎麼變強</b><ul>${L.join('')}</ul>${nitSlots()}</div>`;
  }
  /* ---------------- 互動魔王（2026-12-21）：bossdemo/ 是獨立頁，不碰存檔；入場扣券和發金幣都在這裡做 ----------------
     次數：G.bdg 得到的總次數、G.bdu 用掉的總次數（兩個都只增，同步時各取大的），剩下＝bdg − bdu，不會過期
     每次入場給一個一次性的 G.bdRun.id；打完 bossdemo 把 {run, win} 放在 sessionStorage，回到這裡對上 id 才發金幣，領過就作廢 */
  // 獎勵（2026-12-21 使用者「第一次打贏給他一個打開的寶相吧，第二次打贏之後就給 1 個 3500」）：G.bdw1＝第一次打贏的時間（有就不會再開箱）
  const BD_REWARD = 3500;
  const BD_TRIAL = true;   // 2026-12-22 使用者：試玩期打贏只給 💰3,500、不開寶箱（也不記第一次打贏）；正式開打改 false 就恢復第一次打贏開寶箱
  // 2026-12-22 使用者「贏了可以說 你要挑戰真實魔王嗎 會真的扣」「試玩魔王不是他 真實魔王才是他的玩偶」：
  // 真實魔王（預覽，還沒上線：本機 localStorage 'bd:realPreview'＝'1' 才打開）。試玩＝魔王的幻影；真實魔王用掉的丹藥道具回到這裡才扣（照一次性 run id），第一次打贏開寶箱
  const BD_REAL = true;   // 2026-12-22 使用者選「上線，7,000 可以」
  // 打贏要不要還（2026-12-22 使用者選「打贏全部還」）：'none' 打贏也照扣／'heal' 只還傷藥（紅豆丹、葉療茶、補血丹）／'all' 用掉的全部還；打輸、逃跑、中途關網頁一律照扣
  const WIN_REFUND = 'all';
  const BD_HEALK = { rb: 1, tea: 1, dyheal: 1 };
  const bdRefTxt = () => WIN_REFUND === 'all' ? '打贏的話，用掉的道具全部還給你；輸了或逃跑才會扣' : WIN_REFUND === 'heal' ? '打贏的話，用掉的傷藥會還給你；其他道具照扣' : '不管輸贏，用掉的都會扣';
  // 第二層（2026-12-22 使用者「互動魔王推出第二層 讓他難度要變難」選「可以，照建議接進去」）：打贏過一次真實魔王才出現；一樣用活動券入場、道具照真實魔王的規則扣
  //   之後每次打贏 L2_WIN；第一次打贏＝寶箱＋2 顆上品靈石＋稱號（G.bdl2w1＝打贏時間、G.bdTitle2）
  // 2026-12-23 使用者「之後每次打贏給3500就好…之後每次打贏6000」「第一層要不要給5個中品 第二層給2個上品 這樣就好」
  const BD_L2 = true, L2_WIN = 6000, FIRST_L2 = { ls: 200, n: 2, lsName: '上品', title: '星錘破陣者・貳' };
  const bdL2Txt = () => `寶箱🎁＋${FIRST_L2.n} 顆${FIRST_L2.lsName}靈石💎＋稱號「${FIRST_L2.title}」`;
  /* NBOSS1225 新魔王（2026-12-25 使用者「你能多生幾隻互動魔王嗎 破了才能繼續努力」「不要太好打」「第三隻至少要有好幾個蒐集全才能贏」「讓他打 不要讓他打贏就好」）：
     破了前一隻才出現下一隻；入場、扣道具跟真實魔王一樣。win＝之後每次打贏的金幣；第一次打贏＝寶箱＋NB_K 顆上品靈石＋稱號。
     節奏（使用者「大概6周可以過一隻?」「如果有十隻的話 就不會那麼容易沒魔王打了」）：一共十隻，每隻的門檻排成每天有練、比上一隻多約 6 週；先上 3 隻，第十隻留給無相天魔。單字對戰那三隻才是天花板，這裡的獎勵不要蓋過去
     存檔：G.bdn2w1～bdn4w1＝第一次打贏的時間（sync.js 兩邊取最早）、G.bdn2w～bdn4w＝之後打贏的次數
     need＝收集門檻（qx 清心印、zj 字訣術層、ys 御時碎片、yz 御字術層、sx 神識層、eq 裝備 0～1）：沒收集齊，牠有護體煞氣，打不贏（boss.js 的 AURA）。
     清心印一天最多 1 枚，是控制節奏的那一樣：不管一天背多少字，都要大約 6 週 */
  const NB_ALL = 10, NB_K = 2;
  const NB = {
    n2: { no: 1, n: '夜刹・千影刺客', s: '夜刹', win: 7000, title: '破影者', d: '分身、背刺、熄燈後的千影連斬', need: { qx: 35, zj: 4, ys: 25, yz: 2, sx: 3, eq: 0.75 } },
    n3: { no: 2, n: '蝕心蛛后', s: '蛛后', win: 8000, title: '斬蛛者', d: '毒池、蛛網、咬到你會吸血', need: { qx: 70, zj: 6, ys: 40, yz: 3, sx: 5, eq: 0.85 } },
    n4: { no: 3, n: '雷獄天君', s: '雷獄天君', win: 9000, title: '伏雷者', d: '避雷陣、連環雷、會電人的雷盾', need: { qx: 105, zj: 8, ys: 47, yz: 4, sx: 7, eq: 0.92 } }
  };
  const NBK = Object.keys(NB), nbWon = b => +G['bd' + b + 'w1'] || +((G.bdGot || {})['first-' + b] || {}).t || 0,   /* 另一台還是舊版時，合併可能漏掉 w1，看首勝的帳也算贏過 */
    nbOpen = b => !!(b === 'n2' ? G.bdl2w1 : nbWon(NBK[NBK.indexOf(b) - 1]));
  const nbFirst = b => `寶箱🎁＋${NB_K} 顆上品靈石💎＋稱號「${NB[b].title}」`;
  const nbTitles = () => NBK.filter(nbWon).map(b => `　<span class="g-title">⚔ ${NB[b].title}</span>`).join('');
  // 收集的程度：每一樣照進度算 0～1，arts＝平均；tips＝還沒到門檻的（打輸時魔王挑一樣來嘲諷，下面小字寫怎麼拿）
  function nbArts(b, g) {
    const N = NB[b || 'n2'].need, zj = zjLv(), qx = qxN(), sx = sxLv(); let Y = {}; try { Y = (window.CnnRead && CnnRead.yushi && CnnRead.yushi()) || {}; } catch (e) { /* */ }
    const fr = +Y.frag || 0, yz = +Y.yz || 0, ysN = Math.min(N.ys, +Y.tot || N.ys), book = zjRead().book, c = (x, n) => Math.max(0, Math.min(1, x / n));
    const L = [
      ['qx', c(qx, N.qx), '沒練好清心術，就想跟我挑？異想天開！', `清心術：每天把今日複習全部做完，得 1 枚清心印；集到 ${N.qx} 枚，牠的煞氣就壓不住你（你現在 ${qx} 枚）`],
      ['zj', c(zj, N.zj), '字訣術沒練熟，就想跟我挑？你的字劍連我的皮都劃不破！', !book && !zj ? '字訣術：先讀完小說第 1 章，拿到「父親的書」就能學會' : `字訣術：背新單字、做複習會累積單字點，${ZJ_PT[N.zj].toLocaleString()} 點到第 ${N.zj} 層（你現在第 ${zj} 層）`],
      ['ys', c(fr, ysN) * (Y.stone ? 1 : 0.9), '連御時術都沒練好，你的時間就停在這裡吧！', !Y.stone && fr >= ysN ? '御時術：你的碎片夠了，還缺一個契機：把今日複習全部做完一次' : `御時術：到「文法」練時態，每一式第一次練完得 1 片御時碎片，要 ${ysN} 片（你現在 ${fr} 片）`],
      ['yz', c(yz, N.yz), '御字術才這點程度？你的劍連方向都管不住！', `御字術：到「文法」把招練熟就會升層，每升一層，蓄力的金色就寬一點；要第 ${N.yz} 層（你現在第 ${yz} 層）`],
      ['sx', c(sx, N.sx), '神識這麼弱，連我站在哪裡都看不清，也敢來送死？', `神識：到「閱讀」讀小說、答完題，第 1 章就領悟，之後每 5 章升一層；要第 ${N.sx} 層（你現在第 ${sx} 層）`],
      ['eq', c(g, N.eq), '穿這身破銅爛鐵就來挑戰我？我一根手指就夠了！', '裝備：練單字存金幣，到「🛒 商店」把每個部位都換成更好的']
    ];
    // 其他五樣再多，清心印不夠還是壓得很低（節奏）
    return { arts: Math.round(L.reduce((a, x) => a + x[1], 0) / L.length * (0.4 + 0.6 * L[0][1]) * 100) / 100, yz, xian: xianOn(), tips: L.filter(x => x[1] < 0.995).map(x => ({ k: x[0], q: x[2], h: x[3] })) };
  }
  /* 極・裝備（二階淬鍊）在互動魔王的特效（2026-12-25 使用者「好」）：穿在身上才有；效果在 bossdemo/boss.js（XI）。強弱照價錢排 */
  const XIAN = { weapon: '每一劍多 8% 傷害', wings: '第一次快被打倒時，飛起來躲掉那一擊', shield: '每場擋下第一次大招（整片打、連斬、連環雷）', chest: '血量多 6%', helmet: '魔王的破綻多停 0.2 秒', boots: '紅色預警多一點時間', legs: '第一次被打中，傷害減半', cape: '完美閃躲容易一點' };
  function xianOn() { const o = {}; for (const sl of SLOTS) { const id = G.eq[sl]; if (id && (G.rf || {})[id] && (G.rf2 || {})[id]) o[sl] = XIAN[sl]; } return o; }
  /* 二階淬鍊的價錢（2026-12-25 使用者「依照重要性價錢不一樣 一百萬起跳 最貴一千萬」「好」）：一個部位一個價，單位＝顆上品靈石（1 顆＝100 萬金幣） */
  const RF2_K = { cape: 1, legs: 2, boots: 3, helmet: 4, chest: 5, shield: 6, wings: 8, weapon: 10 }, rf2Cost = it => (RF2_K[it.s] || 10) * 100;
  // 以前每件都付 1 顆極品靈石（1,000 顆下品）的，把差額退回，每件只退一次。G.rf2p[id]＝付的價錢（新價錢做的、退過的、跟別人買來的都有記號）；RF2_CUT 以前做的、沒有記號的才退
  //   記帳 key 每件固定（rf2rb-id），兩台一起退也只算一份；記號跟著同一筆帳走
  const RF2_CUT = Date.UTC(2026, 11, 27, 16);
  function rf2Back() {
    let back = 0, n = 0;
    for (const [id, t] of Object.entries(G.rf2 || {})) {
      const it = ITEM[id]; if (!it || !t || (G.rf2p || {})[id] || +t >= RF2_CUT || !(G.rf || {})[id]) continue;
      const c = rf2Cost(it), key = 'rf2rb-' + id; if ((G.bdGot || {})[key]) { (G.rf2p = G.rf2p || {})[id] = c; continue; }
      const snap = bdSnap(); (G.rf2p = G.rf2p || {})[id] = c; if (c < 1000) { G.ls = (G.ls || 0) + 1000 - c; back += 1000 - c; n++; } bdLedger(key, snap);
    }
    if (!n) return; save(true); hud();
    setTimeout(() => toast(`💎 第二階淬鍊降價了！你做過的 ${n} 件，退還 ${back / 100} 顆上品靈石`, 5000), 600);
  }
  const REAL_WIN = 3500;   // 真實魔王第二次起打贏的金幣（2026-12-23 使用者「之後每次打贏給3500就好」）
  // 第一次打贏真實魔王（2026-12-22 使用者「第一次打贏應該給個厲害的東西吧」「選擇開寶箱或上品靈石」）：二選一（每人一次，G.bdrw1＝打贏時間）＋稱號。要改改這裡
  //   還沒選＝有 G.bdrw1、沒有 G.bdPicked（沒選就關掉，回到我的角色會再跳出來，卡片上也有「領取」按鈕）；ls＝下品靈石的顆數（100＝1 顆上品靈石，存在 G.ls）
  const FIRST_REAL_WIN = { ls: 50, n: 5, lsName: '中品', title: '星錘破陣者',   // title：有 G.bdTitle 就顯示在我的角色
    bonus: [[0.5, 'xf', 3], [0.5, 'rbp', 1]] };   // 選「開寶箱」時，一般寶箱之外再從這裡隨機加一樣（[機率, 存檔欄位, 數量]；xf＝仙界碎片、rbp＝紅豆丹）。只有真實魔王首勝寶箱有
  // 天機寶鼎的丹藥（G.dy，2026-12-22）：背包有才出現；試玩用了不少、真實魔王會扣
  const BD_DY = { heal: ['💊', '補血丹', '回 25% 血'], atk: ['💪', '狂力丹', '這一場攻擊 ×1.2'], def: ['🛡️', '金剛丹', '接下來 3 次受傷減半'], spd: ['💨', '疾風丹', '自動閃過下一擊'], arm: ['📿', '護體符', '這一場受傷 −20%'] };
  const BD_RK = { rb: '🔴 紅豆丹', tea: '🍃 葉療茶', fire: '🔥 火種', ...Object.fromEntries(Object.entries(BD_DY).map(([k, v]) => ['dy' + k, v[0] + ' ' + v[1]])) };   // 真實魔王會扣的消耗品
  const bdHave = k => (k === 'rb' ? (G.rbp || 0) : k.startsWith('dy') ? Math.max(0, +((G.dy || {})[k.slice(2)]) || 0) : nit(k));
  const bdLeft = () => Math.max(0, (G.bdg || 0) - (G.bdu || 0));
  /* 2026-12-21 使用者「那試完可以拿掉了，反正正式完也不扣寶」：用自己的角色打。只把數值和背包裡有的戰鬥道具「唯讀」交給 bossdemo（sessionStorage bd:me），用了不扣。
     裝備：g＝(log 裝備戰力) 在「什麼都沒穿 → 跟魔王一樣全套星耀」之間的位置（0～1），換成攻擊、血量、減傷；
     字訣術＝攻擊時一定機率多一擊（半傷）、清心術＝受到的傷害再少、神識＝暴擊；不看答對率（這一戰不考英文） */
  const BD_A = [14, 7], BD_H = [86, 28], BD_R = 0.12;   // 模擬：鐵裝（g≈0.5）技巧普通約 5 成、技巧好 9 成以上；什麼都沒穿技巧好也有 9 成
  function bdMe(real, l2, b) {
    const g0 = Math.log(gearPower({})), gb = Math.log(gearPower(BOSS.eq)), g = Math.max(0, Math.min(1, (Math.log(gearPower(G.eq)) - g0) / (gb - g0)));
    const hp = Math.round(BD_H[0] + BD_H[1] * g), items = [];
    items.push({ k: 'tl', ic: '⚡', n: '掌心雷', q: 1, d: '每場送 1 顆：直接打 15' });
    items.push({ k: 'heal', ic: '🌿', n: '回春丹', q: 1, d: `每場送 1 顆：回 ${Math.round(hp * 0.3)} 血`, v: Math.round(hp * 0.3) });
    if (real) {   // 真實魔王：背包有幾個就能用幾個，用了會扣
      if (bdHave('rb') > 0) items.push({ k: 'rb', ic: '🔴', n: '紅豆丹', q: bdHave('rb'), d: `你有 ${bdHave('rb')} 顆，用了會扣：回 ${Math.round(hp * 0.1)} 血`, v: Math.round(hp * 0.1) });
      if (bdHave('tea') > 0) items.push({ k: 'tea', ic: '🍃', n: '葉療茶', q: bdHave('tea'), d: `你有 ${bdHave('tea')} 杯，用了會扣：回 ${Math.round(hp * 0.05)} 血`, v: Math.round(hp * 0.05) });
      if (bdHave('fire') > 0) items.push({ k: 'fire', ic: '🔥', n: '火種', q: bdHave('fire'), d: `你有 ${bdHave('fire')} 顆，用了會扣：接下來 3 擊 ×1.3` });
    } else {
    if ((G.rbp || 0) > 0) items.push({ k: 'rb', ic: '🔴', n: '紅豆丹', q: 1, d: `你有 ${G.rbp} 顆，每場用 1 次、不會少：回 ${Math.round(hp * 0.1)} 血`, v: Math.round(hp * 0.1) });
    if (nit('tea') > 0) items.push({ k: 'tea', ic: '🍃', n: '葉療茶', q: 1, d: `每場喝 1 杯、不會少：回 ${Math.round(hp * 0.05)} 血`, v: Math.round(hp * 0.05) });
    if (nit('fire') > 0) items.push({ k: 'fire', ic: '🔥', n: '火種', q: 1, d: '接下來 3 擊 ×1.3，不會少' });
    }
    if (nit('cloak') > 0) items.push({ k: 'cloak', ic: '🌫️', n: '霧隱衣', q: 1, d: '自動閃過下一擊' });
    for (const [dk, v] of Object.entries(BD_DY)) { const k = 'dy' + dk, n = bdHave(k); if (!(n > 0)) continue;
      items.push({ k, ic: v[0], n: v[1], q: real ? n : 1, d: real ? `你有 ${n} 顆，用了會扣：${v[2]}` : `你有 ${n} 顆，試玩用了不會少：${v[2]}`, v: dk === 'heal' ? Math.round(hp * 0.25) : 0 }); }
    let ys = null;
    try { const Y = window.CnnRead && CnnRead.yushi && CnnRead.yushi(); if (Y && Y.ys && Y.cast) ys = { n: Y.cast.n, s: Y.cast.s, q: Y.cast.q, fr: Y.cast.fr, name: Y.ysName || '御時術' }; } catch (e) { /* */ }
    if (ys) items.push({ k: 'ys', ic: '⏳', n: ys.name, q: ys.n, d: `變慢 ${Math.round(ys.s * 100)}%、${ys.q} 回合${ys.fr ? '，第一次還會定住 1 回合' : ''}` });
    return { g: Math.round(g * 100) / 100, hp, atk: Math.round(BD_A[0] + BD_A[1] * g), red: Math.round((BD_R * g + qxRed(qxLv())) * 100) / 100,
      zj: zjRate(), crit: sxCrit(sxLv()), ys, items, mode: real ? 'real' : BD_REAL ? 'phantom' : '', realOk: BD_REAL, first: b ? !nbWon(b) : l2 ? !G.bdl2w1 : !G.bdrw1, firstTxt: b ? nbFirst(b) : l2 ? bdL2Txt() : bdFirstTxt(), realWin: b ? NB[b].win : l2 ? L2_WIN : REAL_WIN, ...(b ? { boss: b } : {}), ...nbArts(b, g), layer: l2 ? 2 : 1, refund: WIN_REFUND, pic: (() => { try { return avatar(G.eq, G.look, 2); } catch (e) { return ''; } })() };   // 2026-12-21 使用者：戰鬥裡的小人換成自己角色的樣子
  }
  function bdFirstTxt() { const F = FIRST_REAL_WIN; return `開寶箱🎁 或 ${F.n} 顆${F.lsName}靈石💎（二選一）${F.title ? `＋稱號「${F.title}」` : ''}`; }
  function bdGo(real, l2, b) {
    G.bdu = (G.bdu || 0) + 1;
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    G.bdRun = { id, t: Date.now(), ...(real ? { real: 1 } : {}), ...(l2 ? { l2: 1 } : {}), ...(b ? { b } : {}) };
    // 2026-12-22 同一個帳號兩台一起打：G.bdRun 只有一格，另一台同步過來就蓋掉 → 打贏領不到。每一場另外記在 G.bdRuns[id]（同步兩邊聯集），領過的記 G.bdOk[id]
    { const old = Date.now() - 7 * 864e5, R = {}; for (const [k, v] of Object.entries(G.bdRuns || {})) if (v && v.t > old) R[k] = v; R[id] = { ...G.bdRun }; G.bdRuns = R; }
    save(true);
    try { sessionStorage.setItem('bd:me', JSON.stringify({ run: id, ...bdMe(real, l2, b) })); } catch (e) { /* */ }
    location.replace('bossdemo/?run=' + id + '&ret=' + encodeURIComponent(location.pathname + location.search + '#char'));
  }
  function bdLaunch(back, real, l2, b) {
    b = b && NB[b] && nbOpen(b) ? b : ''; if (b) { real = true; l2 = false; }
    l2 = !!(l2 && BD_L2 && G.bdrw1); if (l2) real = true;   // 第二層一定是真實魔王
    real = !!(real && BD_REAL);
    if (bdLeft()) {
      if (!confirm(real ? `挑戰${b ? NB[b].n : l2 ? '第二層・覺醒的星錘霸主' : '真實魔王'}會用掉 1 次（你還剩 ${bdLeft()} 次）。\n⚠️ 戰鬥中用掉的丹藥、道具會從背包扣（每場送的掌心雷、回春丹不扣）。\n${bdRefTxt()}。\n打輸或中途離開也算 1 次。` : `進入互動魔王戰會用掉 1 次（你還剩 ${bdLeft()} 次）。\n打輸或中途離開也算 1 次。`)) return;
      return bdGo(real, l2, b);
    }
    const n1 = tkLeft(), n2 = G.ticket2 || 0;
    if (!n1 && !n2) { toast('需要 1 張活動券：學完一組新單字可得 1 張', 2800); return; }
    screen(`<div class="stack g-page">
      <div class="g-head"><h2>${b ? `🔥 ${NB[b].n}・入場` : l2 ? '🔥 第二層・入場' : real ? '🔥 真實魔王・入場' : '⚔ 互動魔王・入場'}</h2></div>
      ${real ? `<p class="small" style="margin:0;color:#c92a2a;font-weight:700">⚠️ 戰鬥中用掉的丹藥、道具會從背包扣（每場送的掌心雷、回春丹不扣）。${bdRefTxt()}。${b ? (nbWon(b) ? `打贏 💰 ${fmt(NB[b].win)}` : `第一次打贏：${nbFirst(b)}`) : l2 ? (G.bdl2w1 ? `打贏 💰 ${fmt(L2_WIN)}` : `第一次打贏：${bdL2Txt()}`) : G.bdrw1 ? `打贏 💰 ${fmt(REAL_WIN)}` : `第一次打贏：${bdFirstTxt()}`}</p>` : ''}
      <p class="muted small" style="margin:0">${real ? '打輸沒有獎勵' : BD_TRIAL ? `試玩期：打贏 💰 ${fmt(BD_REWARD)}，用的丹藥、道具都不會少` : G.bdw1 ? `打贏得 💰 ${fmt(BD_REWARD)}` : `第一次打贏直接開一個寶箱🎁，之後每次打贏 💰 ${fmt(BD_REWARD)}`}${real ? '' : '，打輸沒有'}。打輸或中途離開也算用掉 1 次。</p>
      <button class="btn primary big" id="gBd1" ${n1 ? '' : 'disabled'}>🎟️ 用 1 張活動券（玩 1 次）<br><small>你有 ${n1} 張</small></button>
      <button class="btn primary big" id="gBd3" ${n2 ? '' : 'disabled'}>🎫 用 1 張特級活動券（玩 3 次）<br><small>你有 ${n2} 張・剩下的次數會留著，隔天也能玩</small></button>
      <div class="row"><button class="btn ghost" id="gBack">← 回去</button></div>
    </div>`, { crumb: '互動魔王' });
    $('#gBack').onclick = back;
    $('#gBd1').onclick = () => { const t = (G.tickets || []).find(x => !x.u); if (!t) return; t.u = today(); t.us = 'bossdemo'; G.bdg = (G.bdg || 0) + 1; bdGo(real, l2, b); };
    $('#gBd3').onclick = () => { if (!((G.ticket2 || 0) > 0)) return; G.ticket2--; G.bdg = (G.bdg || 0) + 3; bdGo(real, l2, b); };
  }
  // 這一場還沒領：先看 G.bdRuns，再看舊的 G.bdRun；G.bdOk 有就是領過了
  const bdRunOf = id => (!id || (G.bdOk && G.bdOk[id])) ? null : ((G.bdRuns || {})[id] || (G.bdRun && G.bdRun.id === id ? G.bdRun : null));
  function bdSettle(id) {   // 這一場結算完：作廢（兩台都不會再領）
    if (G.bdRun && G.bdRun.id === id) G.bdRun = null;
    if (G.bdRuns && G.bdRuns[id]) { const R = { ...G.bdRuns }; delete R[id]; G.bdRuns = R; }
    const old = Date.now() - 30 * 864e5, K = {}; for (const [k, t] of Object.entries(G.bdOk || {})) if (t > old) K[k] = t; K[id] = Date.now(); G.bdOk = K;
    bdDone(id);
  }
  // （notified 是「買得起新裝備」提醒的門檻，不是加減的數字，不記）
  // 2026-12-23 兩台幾秒內各領一場：存檔同步是「後存的那份為準」，另一台領的金幣、靈石、稱號就不見了。
  //   每次領獎（和第一次打贏的二選一）把「這次多了／少了什麼」記在 G.bdGot[key]＝{t, d: {欄位: 差多少}, ow: [新裝備]}，
  //   同步時另一份有、這份沒有的 key 補加上去（每個 key 只加一次）
  const BD_LX = new Set(['notified', 'bdOk', 'bdRuns', 'bdRun', 'bdGot', 'acx', 'hg', 'hgu', 'bdg', 'bdu', 'bdtw', 'bdw1', 'bdrw1', 'bdTitle', 'bdPicked', 'bdl2w1', 'bdTitle2', ...NBK.map(b => 'bd' + b + 'w1')]);
  const bdSnap = () => JSON.parse(JSON.stringify(G));
  const bdNum = x => typeof x === 'number' && isFinite(x) && Math.abs(x) < 1e12;   // 時間戳記不算
  function bdLedger(key, before) {
    const d = {};
    for (const [k, v] of Object.entries(G)) {
      if (BD_LX.has(k)) continue; const b = before[k];
      if (bdNum(v)) { const x = v - (bdNum(b) ? b : 0); if (x) d[k] = x; }
      else if (v && typeof v === 'object' && !Array.isArray(v)) for (const [q, n] of Object.entries(v)) if (bdNum(n)) { const x = n - (b && bdNum(b[q]) ? b[q] : 0); if (x) d[k + '|' + q] = x; }
    }
    const ow = (G.owned || []).filter(i => !(before.owned || []).includes(i));
    if (!Object.keys(d).length && !ow.length) return;
    const old = Date.now() - 30 * 864e5, L = {}; for (const [k, e] of Object.entries(G.bdGot || {})) if (e && e.t > old) L[k] = e;
    L[key] = { t: Date.now(), d, ...(ow.length ? { ow } : {}) }; G.bdGot = L;
  }
  function bdClaim() {
    let has = false; for (const sto of [sessionStorage, localStorage]) { try { has = has || !!sto.getItem('bd:res'); } catch (e) { /* */ } }
    if (!has) return null;
    const snap = bdSnap(), out = bdClaim0();
    bdLedger(out && out.nbf ? 'first-' + out.nbf : 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), snap); save(true);
    return out;
  }
  function bdClaim0() {
    // 審查修正（2026-12-22）：sessionStorage、localStorage 分開看；只拿走對得上「還沒領的那一場」的結果（對不上的留著，不會被別的分頁吃掉）
    let r = null, run = null;
    for (const sto of [sessionStorage, localStorage]) {
      try { const x = JSON.parse(sto.getItem('bd:res') || 'null'); if (!x || !x.run) continue;
        const ru = bdRunOf(x.run);
        if (ru && (!r || (x.run === r.run && r.partial && !x.partial))) { sto.removeItem('bd:res'); r = x; run = ru; }
        else if (ru && x.run === r.run) sto.removeItem('bd:res');
        else if (G.bdOk && G.bdOk[x.run]) sto.removeItem('bd:res'); } catch (e) { /* */ }   // 領過的結果丟掉
    }
    if (!r) return null;
    const id = r.run;
    const real = !!run.real;
    if (real) {   // 真實魔王：照這場用掉的扣（最多扣到 0）；打贏照 WIN_REFUND 還；第一次打贏＝稱號＋二選一，之後 REAL_WIN
      // 戰鬥中途的結果（partial：另一個分頁或按上一頁）先照用掉的扣，但這一場還留著（G.bdRun.ded 記已經扣的）；最後的結果來了再補扣或還回去
      // NBOSS1225 打贏的那一隻要跟入場的是同一隻（不然開錯頁打示範魔王也能領大獎）
      if (r.win && (!r.real || (r.boss || '') !== (run.b || '') || (+r.layer === 2) !== !!run.l2)) r.win = false;
      const ded = run.ded || {}, used = [], back = [];
      for (const k in BD_RK) {
        const u = Math.max(0, Math.floor(+((r.used || {})[k]) || 0)), had = Math.max(0, +ded[k] || 0);
        const keep = !r.partial && r.win && (WIN_REFUND === 'all' || (WIN_REFUND === 'heal' && BD_HEALK[k]));   // 打贏還：不扣
        let want = keep ? 0 : Math.max(u, had), d = want - had;   // d>0 要再扣、d<0 要還
        if (d > 0) d = Math.min(d, bdHave(k));
        if (!d) { if (keep && u) back.push(`${BD_RK[k]} ×${u}`); else if (want) used.push(`${BD_RK[k]} ×${want}`); continue; }
        const v = bdHave(k) - d;
        if (k === 'rb') G.rbp = v; else if (k.startsWith('dy')) G.dy = { ...(G.dy || {}), [k.slice(2)]: v }; else G.it = { ...(G.it || {}), [k]: v };
        ded[k] = had + d;
        if (keep) back.push(`${BD_RK[k]} ×${u}`); else used.push(`${BD_RK[k]} ×${ded[k]}`);
      }
      r.usedTxt = used.join('、'); r.backTxt = back.join('、'); r.real = 1;
      if (r.partial) { run.ded = ded; save(true); return null; }
      const l2 = !!run.l2; if (l2) r.l2 = 1;
      bdSettle(id);
      if (run.b && NB[run.b]) {   // NBOSS1225 新魔王：第一次打贏＝寶箱＋上品靈石＋稱號；之後 win
        const b = run.b, D = NB[b]; r.b = b;
        if (r.win && !nbWon(b)) {
          G['bd' + b + 'w1'] = Date.now(); G.ls = (G.ls || 0) + NB_K * 100;
          const c = lmChest(), got = (c ? c.got : []).concat([`💎 上品靈石 ×${NB_K}`, `⚔ 稱號「${D.title}」`]);
          if (!c) addCoins(D.win);
          save(true); r.chest = got; r.l2first = b; r.nbf = b; return r;
        }
        if (r.win) { G['bd' + b + 'w'] = (G['bd' + b + 'w'] || 0) + 1; addCoins(D.win); }
        save(true);
        setTimeout(() => toast((r.win ? `🏆 打倒${D.n}！+💰 ${fmt(D.win)}` : `💫 這次輸給了${D.s}，變強再來！`) + (r.usedTxt ? `\n🎒 用掉：${r.usedTxt}` : '') + (r.backTxt ? `\n💚 打贏了，還給你：${r.backTxt}` : ''), 3600), 200);
        return r;
      }
      if (l2) {   // 第二層：第一次打贏＝寶箱＋2 顆上品靈石＋稱號；之後 L2_WIN
        if (r.win && !G.bdl2w1) {
          G.bdl2w1 = Date.now(); G.bdTitle2 = G.bdTitle2 || Date.now(); G.ls = (G.ls || 0) + FIRST_L2.ls;
          const c = lmChest(), got = (c ? c.got : []).concat([`💎 ${FIRST_L2.lsName}靈石 ×${FIRST_L2.n}`, `⚔ 稱號「${FIRST_L2.title}」`]);
          if (!c) addCoins(L2_WIN);
          save(true); r.chest = got; r.l2first = 1; r.nbf = 'l2'; return r;
        }
        if (r.win) { G.bdl2w = (G.bdl2w || 0) + 1; addCoins(L2_WIN); }
        save(true);
        setTimeout(() => toast((r.win ? `🏆 打倒第二層的星錘霸主！+💰 ${fmt(L2_WIN)}` : '💫 第二層太強了，下次再來！') + (r.usedTxt ? `\n🎒 用掉：${r.usedTxt}` : '') + (r.backTxt ? `\n💚 打贏了，還給你：${r.backTxt}` : ''), 3600), 200);
        return r;
      }
      if (r.win && !G.bdrw1) {   // 第一次打贏真實魔王：稱號＋二選一（待選＝有 bdrw1、沒有 bdPicked；選了才發；每人一次）
        G.bdrw1 = Date.now(); if (FIRST_REAL_WIN.title) G.bdTitle = G.bdTitle || Date.now();
        save(true); r.pick = 1; return r; }
      else if (r.win) { G.bdrw = (G.bdrw || 0) + 1; addCoins(REAL_WIN); }
      save(true);
      setTimeout(() => toast((r.win ? `🏆 打倒真實的星錘霸主！+💰 ${fmt(REAL_WIN)}` : '💫 真實魔王太強了，下次再來！') + (r.usedTxt ? `\n🎒 用掉：${r.usedTxt}` : '') + (r.backTxt ? `\n💚 打贏了，還給你：${r.backTxt}` : ''), 3600), 200);
      return r;
    }
    bdSettle(id);
    if (r.win) G.bdtw = (G.bdtw || 0) + 1;   // 打贏過試玩（幻影）＝卡片上出現「挑戰真實魔王」
    if (r.win && !G.bdw1 && !BD_TRIAL) {   // 第一次打贏：直接開一個寶箱（跟學習地圖一樣，不用鑰匙、照一般寶箱掉落）
      G.bdw1 = Date.now(); const c = lmChest();
      if (c) { save(true); r.chest = c.got; return r; }
      addCoins(BD_REWARD);   // 沒開遊戲功能（G.on 關掉）就改給金幣
    } else if (r.win) addCoins(BD_REWARD);
    save(true);
    setTimeout(() => toast(r.win ? `🏆 打倒星錘霸主！+💰 ${fmt(BD_REWARD)}` : '💫 這次輸了，多練練閃躲和蓄力，再來！', 3000), 200);
    return r;
  }
  function bdDone(id) { try { localStorage.setItem('bd:st:' + id, 'done'); sessionStorage.setItem('bd:st:' + id, 'done'); } catch (e) { /* */ } }   // 結算過了：魔王頁再載入不會再寫結果
  const bdPending = () => !!(G.bdrw1 && !G.bdPicked);   // 首勝獎勵還沒選
  let bdPickLater = false;   // 這次先不選（關掉 App 再開會再問）
  function bdPickShow(next, usedTxt, backTxt) {   // 第一次打贏真實魔王：二選一的儀式
    const F = FIRST_REAL_WIN;
    screen(`<div class="stack g-page g-chest-page">
      <div class="g-head"><h2>🏆 第一次打倒真實魔王！</h2></div>
      ${F.title ? `<p class="center" style="margin:0"><span class="g-title" style="font-size:18px">⚔ ${esc(F.title)}</span><br><small class="muted">得到新稱號！會顯示在「我的角色」</small></p>` : ''}
      <p class="center" style="margin:0;font-weight:700">星錘霸主留下了獎賞，選一樣帶走：</p>
      <button class="btn primary big" id="gBdPc" style="display:block;width:100%">🎁 開一個魔王寶箱<br><small>一般品 1 樣＋高級品 1 樣，再加送仙界碎片 ×3 或紅豆丹 ×1（隨機一樣）</small></button>
      <button class="btn primary big" id="gBdPl" style="display:block;width:100%;background:#1c64d9">${LS.icon(F.lsName, 30)} 拿 ${F.n} 顆${F.lsName}靈石<br><small>穩穩的，放進靈石袋</small></button>
      ${usedTxt ? `<p class="muted small center" style="margin:0">🎒 這場用掉：${esc(usedTxt)}</p>` : ''}${backTxt ? `<p class="muted small center" style="margin:0">💚 打贏了，還給你：${esc(backTxt)}</p>` : ''}
      <div class="row" style="justify-content:center"><button class="btn ghost" id="gBdPx">等一下再選</button></div>
    </div>`, { crumb: '第一次打贏' });
    $('#gBdPx').onclick = () => { bdPickLater = true; next(); };
    $('#gBdPc').onclick = () => { if (!bdPending()) return next(); G.bdPicked = Date.now(); const c = lmChest();
      if (c) { const B = F.bonus || [], tot = B.reduce((a, b) => a + b[0], 0); let x = Math.random() * tot;
        for (const [p, f, n] of B) { x -= p; if (x <= 0) { G[f] = (G[f] || 0) + n; c.got.push(f === 'xf' ? `✨ 額外獎品：仙界碎片 ×${n}` : f === 'rbp' ? `🔴 額外獎品：紅豆丹 ×${n}` : `🎁 額外獎品 ×${n}`); break; } }
        save(true); bdChestShow(c.got, next, '', true); } else { addCoins(REAL_WIN); save(true); toast(`+💰 ${fmt(REAL_WIN)}`, 2500); next(); } };
    $('#gBdPl').onclick = () => { if (!bdPending()) return next(); G.bdPicked = Date.now(); G.ls = (G.ls || 0) + F.ls; save(true); buySound();
      screen(`<div class="stack g-page g-chest-page"><div class="g-head"><h2>💎 拿到 ${F.n} 顆${F.lsName}靈石！</h2></div>
        <div class="center" style="padding:10px 0">${LS.icon(F.lsName, 96)}</div><p class="center" style="margin:0">已經放進靈石袋</p>
        <div class="row" style="justify-content:center"><button class="btn primary big" id="gBdOk2">太好了！</button></div></div>`, { crumb: '第一次打贏' });
      $('#gBdOk2').onclick = next; };
    // 二選一也記帳（key 固定 'pick1'：兩台各選一次，同步時只會補一份）
    for (const bid of ['gBdPc', 'gBdPl']) { const bt = $('#' + bid), f = bt.onclick; bt.onclick = e => { if (!bdPending()) return f(e); const sn = bdSnap(), res = f(e); bdLedger('pick1', sn); save(true); return res; }; }
  }
  function bdChestShow(got, next, usedTxt, first, l2) {   // 第一次打贏的開箱儀式（l2＝第二層；是字串就是新魔王的代號）
    const nb = typeof l2 === 'string' ? NB[l2] : null, nx2 = nb ? NB[NBK[NBK.indexOf(l2) + 1]] : l2 ? NB.n2 : null;
    screen(`<div class="stack g-page g-chest-page">
      <div class="g-head"><h2>🏆 第一次打倒${nb ? nb.n : l2 ? '第二層星錘霸主' : first ? '真實魔王' : '互動魔王'}！</h2></div>
      <p class="center" style="margin:0">${nb ? nb.s : '星錘霸主'}掉下了一個寶箱……</p>
      <div class="g-chest-stage" id="gBdSt">${CHEST_SVG}<div class="g-ch-glow"></div><div class="g-ch-prize">🎁</div></div>
      <p class="center" id="gBdGot" style="visibility:hidden;margin:0">寶箱打開了！裡面有：<br><b>${got.map(esc).join('<br>')}</b></p>
            <p class="muted small center" style="margin:0">${nx2 ? `<b style="color:#c92a2a">🔥 新的魔王現身了：${nx2.n}！</b><br>` : nb ? '<b style="color:#c92a2a">🌑 下一隻魔王還在閉關，過一陣子就會現身！</b><br>' : ''}之後每次打贏得 💰 ${fmt(nb ? nb.win : l2 ? L2_WIN : first ? REAL_WIN : BD_REWARD)}${usedTxt ? `<br>🎒 這場用掉：${esc(usedTxt)}` : ''}</p>
      <div class="row" style="justify-content:center"><button class="btn primary big" id="gBdOk">太好了！</button></div>
    </div>`, { crumb: '寶箱' });
    const st = $('#gBdSt'); st.classList.add('shake');
    setTimeout(() => { st.classList.remove('shake'); st.classList.add('open'); buySound(); $('#gBdGot').style.visibility = 'visible'; }, 1000);
    $('#gBdOk').onclick = next;
  }
  function showChar(back) {
    try { credit(); } catch (e) { /* */ }   // SM1 剛讀完拿到的機緣道具、金幣，一打開就在
    rf2Back();
    { const bdr = bdClaim();
      const nx = () => { if (bdr && bdr.next === 'real') setTimeout(() => bdLaunch(() => showChar(back), true), 400); else if (bdr && bdr.again) setTimeout(() => bdLaunch(() => showChar(back), bdr.real, bdr.l2, bdr.b), 400); };
      if (bdPending() && !bdPickLater) { bdPickShow(() => { if (bdr && bdr.chest) bdChestShow(bdr.chest, () => { showChar(back); nx(); }, bdr.usedTxt, false, bdr.l2first); else { showChar(back); if (bdr) nx(); } }, bdr && !bdr.chest && bdr.usedTxt, bdr && !bdr.chest && bdr.backTxt); return; }   // 第二層首勝的寶箱：選完第一層的獎勵再開
      if (bdr && bdr.chest) { bdChestShow(bdr.chest, () => { showChar(back); nx(); }, bdr.usedTxt, false, bdr.l2first); return; }
      nx(); setTimeout(msDrop, 900); }
    setTimeout(calcWordLv, 0);
    founder();
    const s = stats(G.eq);
    const sk = G.accHist.length ? avg(G.accHist) : null;
    const CB = curBoss(), bp = Math.round(power(G.eq, bossSkill() || 0.75) * zjMult() * sxMult() * qxMult() * fogM(CB)), bossP = bossPow(CB);
    const h = Tank.hungry(), n = Tank.count();
    screen(`<div class="stack g-page g-mine">
      <div class="g-head"><h2>🧍 我的角色${window.Sync ? `<small class="g-who" style="font-size:.6em;font-weight:600;color:#6b7280;margin-left:4px">（${esc(Sync.on ? Sync.name || Sync.id : '訪客')}）</small>` : ''}</h2><div class="g-toshop"><button class="btn gbtn" id="gToShop">🛒 商店</button><div class="g-coins">💰 ${fmt(G.coins)}</div></div></div>
      <button class="g-lsbar" id="gMineLs">${LS.icon(LS.top(G.ls), 22)} 我的靈石：<b>${LS.html(G.ls, 4)}</b><span>兌換 ›</span></button>
      <button class="btn gbtn" id="gBag" style="display:block;width:100%;margin:6px 0">🎒 儲物袋・裝備 <b>${spare().length}</b> 件・<span style="white-space:nowrap">機緣道具 <b>${NIT.filter(t => nit(t.k) || (G.itg || {})[t.k]).length}</b> / ${NIT.length}</span></button>   <!-- 2026-12-20 使用者「應該要有一個寶物空間」：寶物都收進儲物袋，每樣有描述 -->
      <div class="g-mine-char">
        <div class="g-char-top">
          <div class="g-char-left"><div class="g-stage">${aura(avatar(G.eq, G.look, 6))}</div>
            <div class="g-look"><span>外觀</span><button class="btn small-btn" data-lk="skin">膚色</button><button class="btn small-btn" data-lk="shirt">衣服</button><button class="btn small-btn" data-lk="hair">頭髮</button></div></div>
          <div class="g-slots">${SLOTS.map(sl => { const w = ITEM[G.eq[sl]], n = spare(sl).length;   // 2026-12-22 使用者：人旁邊只放穿在身上的，拿下來的自動在儲物袋
            return `<div class="g-slot"><span>${SLOT_NAME[sl]}</span>${w ? `<button class="g-slotb" data-sl="${sl}" title="換別件">${eff(w).n}</button><button class="g-slotx" data-off="${sl}" aria-label="拿下${eff(w).n}">拿下</button>`
              : `<button class="g-slotb none" data-sl="${sl}">${n ? `＋ 穿上（<i>有 </i>${n} 件）` : '＋ 還沒有'}</button>`}</div>`; }).join('')}</div>
        </div>
        <div class="g-char-info">
          <div class="g-statline" id="gWordLv">${rootTag()}${wordLv()}${PVP ? `　勝 ${G.wins}・敗 ${G.losses}` : ''}${G.founder ? '　<span class="g-title">🏅 開山弟子</span>' : ''}${G.bdTitle ? `　<span class="g-title">⚔ ${FIRST_REAL_WIN.title}</span>` : ''}${G.bdTitle2 ? `　<span class="g-title">⚔ ${FIRST_L2.title}</span>` : ''}${nbTitles()}${qxLv() >= 4 ? '　<span class="g-title">🌸 清心真人</span>' : ''}${ptsLine()}</div>
          <div class="g-mine-test"><span>📚 單字量</span><button class="growth-btn" id="gMineRealm" title="我的單字量（境界、實力測驗、英雄榜）"></button><button class="btn gbtn" id="gMineTest">🎯 實力測驗</button></div>
          <div class="g-statline">⚔️ 攻擊 <b>${s.atk}</b>　🛡️ 防禦 <b>${s.def}</b>　🕊️ 飛行 <b>${s.spd}</b></div>
          ${G.xf || G.zf ? `<div class="g-statline">✨ 仙界碎片 <b>${G.xf || 0}</b>　📜 字訣碎片 <b>${G.zf || 0}</b></div>` : ''}
          ${yzTxt() ? `<div class="g-statline">📜 ${yzTxt()}</div>` : ''}${ysTxt() ? `<div class="g-statline">⏳ ${ysTxt()}</div>` : ''}
          <div class="g-statline">🎯 最近答對率 <b>${sk === null ? '—' : Math.round(sk * 100) + '%'}</b>${G.rvAcc.length ? `　🔁 複習 <b>${Math.round(avg(G.rvAcc) * 100)}%</b>` : ''}</div>
          <!-- 2026-12-20 使用者：寶箱、玄鐵爐分成兩顆圖片按鈕（沒找到寶箱／還沒有爐子就是灰的），按進去才去開、去煉 -->
          <div class="g-tiles"><button class="g-tile ${chf() ? 'on' : ''}" id="gMineChest"><span class="g-tile-pic">${CHEST_SVG}</span><b>${chf() ? (keys() ? '🎁 可以打開了！' : '🎁 找到寶箱') : '再練 ' + chLeft() + ' 組找到寶箱'}</b><small>🔑${keys()}・🧩${(G.kp || 0) % KP}/${KP}</small></button><button class="g-tile ${G.lu ? 'on' : ''}" id="gMineFurn"><span class="g-tile-pic">${LU_PIC}</span><b>${G.lu ? '🔥 玄鐵爐・去煉' : '還沒有玄鐵爐'}</b><small>${G.lu ? `📜${G.zf || 0}・🔴${G.rbd || 0}・✨${G.xf || 0}` : `⛏️ 玄鐵碎片 ${G.xt || 0}/${XT_NEED}`}</small></button></div>
          <div class="g-mine-btns"><button class="btn gbtn g-spinmini" id="gMineSpin">🎰 天機寶鼎 ×${G.spins || 0}</button><button class="btn gbtn g-spinmini sup" id="gMineSpinS" ${G.sspins > 0 ? '' : 'disabled'}>🌟 特級 ×${G.sspins || 0}</button>${dupCount() ? `<button class="btn gbtn" id="gMineDup">📦 重複的獎品 ×${dupCount()}</button>` : ''}</div>
          <div class="g-furn-pop" id="gFurnPop" hidden><div class="g-furn-card"><h3>🔥 玄鐵爐</h3>
          ${G.rbd ? `<div class="g-statline">🔴 紅豆丹碎片 <b>${G.rbd}</b> / ${RBD_NEED}${G.rbd >= RBD_NEED ? (G.lu ? `　<button class="btn primary small-btn" id="gRbdMake">放進玄鐵爐煉 1 顆紅豆丹</button>` : '　要有玄鐵爐才能煉成紅豆丹') : ''}${G.rbp ? `　（紅豆丹 ${G.rbp} 顆）` : ''}</div>` : ''}
          ${G.xt ? `<div class="g-statline">⛏️ 玄鐵碎片 <b>${G.xt}</b> / ${XT_NEED}${G.xt >= XT_NEED ? ((G.xtq || 0) >= XT_Q ? `　<button class="btn primary small-btn" id="gXtMake">${G.lu ? '再煉一座玄鐵爐' : '淬鍊成玄鐵爐'}</button>` : `　再練 ${XT_Q - (G.xtq || 0)} 組單字就能${G.lu ? '再煉一座' : '淬鍊成'}玄鐵爐（${G.xtq || 0} / ${XT_Q}）`) : `　集滿就能${G.lu ? '再煉一座玄鐵爐，拿去拍賣或送人' : '開始淬鍊玄鐵爐'}`}</div>` : ''}
          ${zjLv() ? `<div class="g-statline">📜 ${zjName(zjLv())}：${zjTxt(zjLv())}</div>${zjUpLine()}` : `<div class="g-statline muted small">📜 字訣術：讀完小說第 1 章，拿到「父親的書」就能學會${G.zf ? `（字訣碎片 ${G.zf} 片，留著大圓滿突破用）` : ''}</div>`}
          ${G.lu ? '' : '<div class="g-statline muted small">玄鐵爐要用玄鐵碎片淬鍊出來（開寶箱、小說答對累計會掉）。有了玄鐵爐，才能把紅豆丹碎片、字訣碎片煉成東西。</div>'}
          ${G.lu ? '<div class="g-statline"><button class="btn gbtn" id="gFurnShop">⚒️ 用仙界碎片淬鍊裝備（裝備商店）</button></div>' : ''}
          <div class="row" style="justify-content:center"><button class="btn" id="gFurnClose">關閉</button></div></div></div>
        </div>
      </div>
      <div class="card g-boss">
        <div class="g-boss-pic" ${CB.glow ? `style="background:radial-gradient(${CB.glow}66, transparent 70%)"` : ''}>${bossPic(CB, 3)}</div>
        <div><b>第${'一二三'[BOSSES().indexOf(CB)] || ''}隻魔王：${CB.name}</b>${bossWins(CB) ? ' <span class="g-title" style="background:#2b8a3e;margin-left:4px">已擊敗</span>' : ''}<p class="muted small" style="margin:4px 0">${CB.desc || '開場把你打飛的神秘高手。'}</p><p class="small" style="margin:2px 0 6px;line-height:1.6"><span style="white-space:nowrap">⚔️ 你的戰力 <b>${fmt(bp)}</b></span>　<span style="white-space:nowrap">👑 ${CB.beast ? '他們' : '他'}的戰力 <b>${fmt(bossP)}</b></span></p>
        ${growHtml(CB, bossP)}
        ${CB === BOSS ? '<button class="btn gbtn" id="gPrologue" style="display:block;width:100%;font-size:1.15em;padding:12px;margin:8px 0">📜 前言：看開場劇情</button>' : ''}<!-- 2026-12-20 使用者：挑戰那一格要有大大的前言按鈕 -->
        <button class="btn gbtn fight" id="gBoss" ${G.accHist.length ? '' : 'disabled'}>👑 挑戰${CB.name}</button>${BOSSES().slice(0, bossTop() + 1).filter(b => b !== CB).map(b => `<button class="btn ghost small-btn g-bosssw" data-bi="${BOSSES().indexOf(b)}">${BOSSES().indexOf(b) === bossTop() ? '→ 回去挑戰' : '↺ 改打'}${b.name}</button>`).join('')}
        <div class="muted small" style="margin-top:6px">${G.accHist.length ? "輸了不會扣任何東西，一天可以挑戰一次。" : "先學完一組單字才能挑戰。"}</div></div>
      </div>
      <div class="card g-boss g-bossdemo"><!-- 互動魔王（2026-12-21 使用者「現在就改成用活動卷是玩就可以了」「特殊活動卷可以玩三次」）：活動券＝1 次、特級活動券＝3 次，打贏 💰 2,000 -->
        <div class="g-boss-pic">${bossPic(BOSS, 3)}</div>
        <div><b>⚔ 互動魔王・星錘霸主</b> <small style="color:#b2f2bb">（試玩期）</small><p class="muted small" style="margin:4px 0">新玩法：看地上紅色範圍閃躲、蓄力重擊、抓破綻、自己按道具，不考英文。${BD_TRIAL ? '' : G.bdw1 ? `打贏得 💰 ${fmt(BD_REWARD)}。` : `第一次打贏直接開一個寶箱🎁，之後每次打贏 💰 ${fmt(BD_REWARD)}。`}</p>
        <p class="small" style="margin:2px 0 6px;color:#ffd43b;font-weight:700">入場：1 張活動券＝1 次、1 張特級活動券＝3 次${bdLeft() ? `・你還剩 ${bdLeft()} 次` : ''}</p>
        <p class="small" style="margin:0 0 6px;color:#b2f2bb;font-weight:700">試玩期：用活動券入場，打贏 💰 3,500，用的丹藥、道具都不會少</p><!-- 2026-12-22 使用者「先寫用活動卷可以試完」「先不扣東西，之後我們再來扣」 -->
        ${bdLeft() || tkLeft() || (G.ticket2 || 0) > 0 ? '' : '<p class="muted small" style="margin:0 0 6px">需要 1 張活動券：學完一組新單字可得 1 張；每天累計練完 3 組（有複習）送特級活動券。</p>'}
        <button class="btn gbtn fight" id="gBossDemo" style="display:block;width:100%">⚔ 進入互動魔王戰${BD_REAL ? '（試玩・幻影）' : ''}${bdLeft() ? `（剩 ${bdLeft()} 次）` : ''}</button>
        ${bdPending() ? '<button class="btn primary" id="gBdPick" style="display:block;width:100%;margin-bottom:6px">🎁 領取第一次打倒真實魔王的獎勵</button>' : ''}
        ${BD_REAL && (G.bdtw || G.bdw1 || G.bdrw1) ? `<button class="btn gbtn fight" id="gBossReal" style="display:block;width:100%;margin-top:6px;background:#c92a2a">🔥 挑戰真實魔王（道具會消耗）<br><small>${G.bdrw1 ? `打贏 💰 ${fmt(REAL_WIN)}` : `第一次打贏：${bdFirstTxt()}`}</small></button>` : ''}
        ${BD_L2 && G.bdrw1 ? `<button class="btn gbtn fight" id="gBossL2" style="display:block;width:100%;margin-top:6px;background:linear-gradient(90deg,#e8590c,#c92a2a)">🔥🔥 挑戰第二層・覺醒的星錘霸主<br><small>又變強了：連續追著打、假動作、暴走・${G.bdl2w1 ? `打贏 💰 ${fmt(L2_WIN)}` : `第一次打贏：${bdL2Txt()}`}</small></button>` : ''}
        ${G.bdrw1 ? NBK.filter(b => nbOpen(b) || b === NBK.find(x => !nbOpen(x))).map(b => { const D = NB[b], on = nbOpen(b);   // NBOSS1225：開的都列出來，下一隻只看得到黑影
          return `<button class="btn gbtn fight" ${on ? `data-nb="${b}"` : 'disabled'} style="display:flex;align-items:center;gap:10px;width:100%;margin-top:6px;text-align:left;background:${on ? 'linear-gradient(90deg,#2b0a3d,#7a1022)' : '#343a40'}"><img src="bossdemo/${b}.svg" alt="" style="flex:none;width:52px;height:63px;image-rendering:pixelated${on ? '' : ';filter:brightness(0);opacity:.7'}"><span style="flex:1;min-width:0">${on ? `${nbWon(b) ? '✅ ' : '🔥 '}新魔王 ${D.no}／${NB_ALL}・${D.n}<br><small>${D.d}<br>${nbWon(b) ? `打贏 💰 ${fmt(D.win)}` : `第一次打贏：${nbFirst(b)}`}</small>` : `🔒 新魔王 ${D.no}／${NB_ALL}・？？？<br><small>打倒${b === 'n2' ? '第二層的星錘霸主' : NB[NBK[NBK.indexOf(b) - 1]].s}，牠才會現身</small>`}</span></button>`; }).join('') + (NBK.every(nbWon) ? `<p class="small center" style="margin:6px 0 0;color:#ffc9c9">🌑 第 ${NBK.length + 1} 隻魔王還在閉關，過一陣子就會現身（一共 ${NB_ALL} 隻）</p>` : '') : ''}</div>
      </div>
      ${window.PvP ? PvP.cardHtml() : ''}
      <button class="g-tankcard ${h ? 'hungry' : ''}" id="gMineTank" aria-label="我的靈魚池">
        ${Tank.preview()}
        <div class="g-tc-label">🐠 我的靈魚池${h ? `<span>🍤 ${h} 條餓了，點進去餵魚</span>` : n ? '<span style="color:#5a6478">點進去看魚、餵魚</span>' : '<span style="color:#5a6478">還沒有魚：點進去看靈魚池，按商店買第一條</span>'}</div>
      </button>
      ${window.Battle && Battle.cardHtml ? Battle.cardHtml() : ''}
      <div class="row"><button class="btn g-backbig" id="gBack">${window.RET_LABEL && back === window.RET_BACK ? window.RET_LABEL : '← 返回'}</button></div>
    </div>`, { crumb: '我的角色' });
    const me = () => showChar(back);
    $$('[data-sl]').forEach(b => (b.onclick = () => showBag(me, { slot: b.dataset.sl })));   // 點格子＝打開儲物袋的那一種，點一下就穿上／換上
    $$('.g-slots [data-off]').forEach(b => (b.onclick = () => { const y = window.scrollY; takeOff(b.dataset.off); me(); window.scrollTo(0, y); }));
    $$('[data-lk]').forEach(b => (b.onclick = () => { const k = b.dataset.lk, n = { skin: SKINS, shirt: SHIRTS, hair: HAIRS }[k].length; G.look[k] = ((G.look[k] || 0) + 1) % n; save(true); me(); hud(); }));
    $('#gBack').onclick = back;
    $('#gToShop').onclick = () => showShop(me);
    $('#gMineTank').onclick = () => Tank.show(me);
    const sp = document.getElementById('gMineSpin'); if (sp) sp.onclick = () => showSpin(me, false);
    $('#gMineChest').onclick = () => showChest(me, true);
    { const fp = document.getElementById('gFurnPop'); $('#gMineFurn').onclick = () => { fp.hidden = false; }; $('#gFurnClose').onclick = () => { fp.hidden = true; }; fp.onclick = e => { if (e.target === fp) fp.hidden = true; }; const fs = document.getElementById('gFurnShop'); if (fs) fs.onclick = () => showShop(me); }
    { const rm = document.getElementById('gRbdMake'); if (rm) rm.onclick = () => {
      if (!G.lu || (G.rbd || 0) < RBD_NEED) return;
      G.rbd -= RBD_NEED; G.rbp = (G.rbp || 0) + 1; save(true); buySound(); toast(`🔴 紅豆丹碎片在玄鐵爐裡凝成一顆紅豆丹！（你有 ${G.rbp} 顆）`, 3200);
      showChar(back);
    }; }
    { const xm = document.getElementById('gXtMake'); if (xm) xm.onclick = () => {
      if (!fresh() || (G.xt || 0) < XT_NEED || (G.xtq || 0) < XT_Q) return;
      const more = !!G.lu; G.xt -= XT_NEED; G.xtq = 0; if (more) addDup('lu:1'); else { G.lu = 2; save(true); } buySound(); toast(more ? `🔥 又煉出一座「玄鐵爐」！（你有 ${1 + G.dup['lu:1']} 座）多的可以到拍賣區寄賣或送人` : '🔥 玄鐵碎片在火裡熔成一體……淬鍊出「玄鐵爐」！', 3400);
      showChar(back);
    }; }
    { const up = document.getElementById('gZjUp'); if (up) up.onclick = () => {
      if (!G.lu || zjLv() !== 10 || (G.zf || 0) < ZJ_NEED) return;
      G.zf -= ZJ_NEED; G.zjL = 11; save(true); hud(); zjCelebrate(11);
      showChar(back);
    }; }
    const sps = document.getElementById('gMineSpinS'); if (sps) sps.onclick = () => showSpin(me, true);
    const dp = document.getElementById('gMineDup'); if (dp) dp.onclick = () => showDup(me);
    $('#gMineLs').onclick = () => showExchange(me);
    if (window.PvP) PvP.bindCard(me);   // 互動對戰（pvp.js，2027-01-02）
    if (window.Battle && Battle.bindCard) Battle.bindCard(me);   // 魔物挑戰（battle.js，2026-12-18）
    if (window.CnnRead) { CnnRead.bindGrowth(null, document.getElementById('gMineRealm')); $('#gMineTest').onclick = () => CnnRead.openTest(); }
    else document.querySelector('.g-mine-test').hidden = true;
    { const pb = document.getElementById('gPrologue'); if (pb) pb.onclick = () => showIntro(() => showChar(back)); }
    $('#gBag').onclick = () => showBag(() => showChar(back));
    $('#gBossDemo').onclick = () => bdLaunch(() => showChar(back));
    if ($('#gBdPick')) $('#gBdPick').onclick = () => bdPickShow(() => showChar(back));
    if ($('#gBossReal')) $('#gBossReal').onclick = () => bdLaunch(() => showChar(back), true);
    if ($('#gBossL2')) $('#gBossL2').onclick = () => bdLaunch(() => showChar(back), true, true);
    $$('[data-nb]').forEach(x => (x.onclick = () => bdLaunch(() => showChar(back), true, false, x.dataset.nb)));
    $('#gBoss').onclick = () => {
      if (missing().length) { toast('要先穿齊頭盔、胸甲、護腿、靴子和武器，才能挑戰！', 2600); return; }
      if (G.bossDay === today()) { toast('今天已經挑戰過了，明天再來！先去學單字、買裝備吧。'); return; }
      if (!(G.bi || {})[curBoss().id || 'b1']) { bossIntro(curBoss(), () => { showChar(back); setTimeout(() => { const b = document.getElementById('gBoss'); if (b) b.click(); }, 0); }, () => showChar(back)); return; }   // 第一次出場：先說出場白
      pickCarry(curBoss().name, true, () => showChar(back), cr => {
      const fire = !!cr.fire;
      // 2026-12-21 使用者「這個遊戲應該都不要扣任何東西」：戰鬥道具都不扣數量，火種也拿掉「今天不能再對戰」
      G.bossDay = today(); save(true);
      const B = curBoss(), bi = BOSSES().indexOf(B), first = !bossWins(B), next = BOSSES()[bi + 1];
      const me = { name: '你', eq: G.eq, look: G.look, skill: bossSkill(), fire, rb: !!cr.rb, tea: !!cr.tea };
      const foe = { name: B.name, eq: B.eq, look: B.look, skill: B.skill, boss: true, fog: B.fog, beast: B.beast, beastP: B.beastP || 0, ref: B === BOSS ? 2 : 0 };
      battle(me, foe, `boss-${today()}`, win => {
        if (win) { if (B === BOSS3) G.boss3 = (G.boss3 || 0) + 1; else if (B === BOSS2) G.boss2 = (G.boss2 || 0) + 1; else G.boss = (G.boss || 0) + 1; if (first && next) G.bSel = null; save(true); }
        const more = win && first && next ? `……遠方傳來一陣怪聲，更強的${next.name}出現了。` : '';
        if (B === BOSS3) return win ? `你打敗了${B.name}和${B.beast}！傳說中的單字王就是你！` : `${B.name}：「連我的${B.beast}都打不過，還想挑戰我？」`;
        if (B === BOSS2) return win ? `你打敗了${B.name}！${more}` : `${B.name}：「幽冥的鬼火，你還擋不住。」`;
        return win ? `你打敗了${BOSS.name}！你是真正的單字王！${more}` : `${BOSS.name}：「還差得遠呢！繼續學單字吧。」`;
      }, me);
      });
    };
    document.querySelectorAll('.g-bosssw').forEach(b => { b.onclick = () => { const i = +b.dataset.bi; G.bSel = i === bossTop() ? null : i; save(true); showChar(back); }; });
  }

  /* ---------------- PvP 競技場 ---------------- */
  function showArena(back) {
    const t = G.tickets[0];
    if (!t) {
      screen(`<div class="stack g-page"><div class="g-head"><h2>⚔️ PvP 競技場</h2><div class="g-coins">💰 ${fmt(G.coins)}</div></div>
        <div class="card center"><p style="font-size:44px;margin:0">🎟️</p><h3>還沒有活動券</h3><p class="muted">每學完一組新的 10 個單字，就能得到 1 張活動券，跟同等級的對手比一場。</p></div>
        <div class="row"><button class="btn ghost" id="gBack">← 回去</button></div></div>`, { crumb: 'PvP' });
      $('#gBack').onclick = back;
      return;
    }
    if (missing().length) {
      screen(`<div class="stack g-page"><div class="g-head"><h2>⚔️ PvP 競技場</h2><div class="g-coins">💰 ${fmt(G.coins)}</div></div>
        <div class="card center"><div class="g-lock">${avatar(G.eq, G.look, 4)}</div><h3>🛡️ 裝備還沒穿齊</h3><p>${kitMsg()}</p></div>
        <div class="row" style="justify-content:center"><button class="btn gbtn big" id="gToShop">🛒 去商店買裝備</button></div>
        <div class="row"><button class="btn ghost" id="gBack">← 回去</button></div></div>`, { crumb: 'PvP' });
      $('#gBack').onclick = back;
      $('#gToShop').onclick = () => showShop(() => showArena(back));
      return;
    }
    const foe = opponent(t.id + ':' + G.wins);
    const skill = ticketSkill(t);
    const myP = power(G.eq, skill), foeP = power(foe.eq, foe.skill);
    const fs = stats(foe.eq), ms = stats(G.eq);
    screen(`<div class="stack g-page">
      <div class="g-head"><h2>⚔️ PvP 競技場</h2><div class="g-coins">🎟️ 活動券 ${G.tickets.filter(t => !t.u).length}</div></div>
      <p class="muted small" style="margin:0">用「${esc(t.title)}」的成績出戰：第一次就答對 ${Math.round(t.acc * 100)}%。只會配到同等級（Lv.${level()}）的對手。</p>
      <div class="g-vs">
        <div class="g-fighter"><div class="g-name">你 <span>Lv.${level()}</span></div>${avatar(G.eq, G.look, 5)}<div class="g-mini">⚔️${ms.atk} 🛡️${ms.def} 🎯${Math.round(skill * 100)}%</div><div class="g-pow">戰力 ${fmt(myP)}</div></div>
        <div class="g-vs-txt">VS</div>
        <div class="g-fighter"><div class="g-name">${foe.name} <span>Lv.${foe.lv}</span></div><div class="flip">${avatar(foe.eq, foe.look, 5)}</div><div class="g-mini">⚔️${fs.atk} 🛡️${fs.def} 🎯${Math.round(foe.skill * 100)}%</div><div class="g-pow">戰力 ${fmt(foeP)}</div></div>
      </div>
      <div class="row" style="justify-content:center"><button class="btn primary big" id="gGo">⚔️ 開始對戰</button></div>
      <p class="muted small center">戰力 = 裝備 × 答對率。輸了不會扣金幣或裝備，活動券也會留著，可以買裝備或做完複習再來。</p>
      <div class="row" style="justify-content:center"><button class="btn gbtn" id="gToShop">🛒 先買裝備</button><button class="btn gbtn" id="gToChar">🧍 換裝備</button></div>
      <div class="row"><button class="btn ghost" id="gBack">← 回去</button></div>
    </div>`, { crumb: 'PvP' });
    $('#gBack').onclick = back;
    $('#gToShop').onclick = () => showShop(() => showArena(back));
    $('#gToChar').onclick = () => showChar(() => showArena(back));
    $('#gGo').onclick = () => {
      pickCarry(foe.name, false, () => showArena(back), cr => {
      const me = { name: '你', eq: G.eq, look: G.look, skill, rb: !!cr.rb, tea: !!cr.tea };
      battle(me, foe, t.id + ':' + G.wins + ':' + G.losses, win => {
        if (win) { G.wins++; G.tickets.shift(); addCoins(2000); }
        else G.losses++;
        save(true);
        return win ? `你贏了！升到 Lv.${level()}，還得到 2,000 金幣獎勵！` : '這次輸了，但什麼都沒有被扣。活動券還在，買新裝備或把複習做完，再來挑戰！';
      }, () => showArena(back));
      });
    };
  }

  /* ---------------- 開打前：選擇要帶的道具（2026-12-20 使用者「重要的丹藥要問他們要用什麼」）----------------
     2026-12-21 使用者「只有商店賣的丹藥、符籙才會不見」：紅豆丹、葉療茶、火種打完都收回背包，不扣數量；預設都不帶，勾了才會在這一場用（紅豆丹、葉療茶還是血少一半才會用，沒用到就不會扣）
     木鈴、霧隱衣、河靈石是永久的，照舊自動生效。身上沒有消耗品就直接開打 */
  // 魔王出場白（2026-12-20 使用者）：每隻魔王第一次出場跳出一段英文＋中文台詞，用英文念出來；看過記在 G.bi
  const BOSS_LINE = {
    b1: ["I am the Star Hammer Lord. No one passes my mountain!", '我是星錘霸主，沒有人能越過我的山！'],
    b2: ["You beat the Hammer Lord? Hmm... but the dark is my home. Come, if you dare.", '你打敗了星錘霸主？哼……但黑暗是我的地盤。敢的話就來吧。'],
    b3: ["Two of us, one of you. My wolf is hungry tonight.", '我們有兩個，你只有一個。我的狼今晚很餓。'],
  };
  function bossIntro(B, go, back) {
    const id = B.id || 'b1', L = BOSS_LINE[id];
    if (!L) return go();
    const say = () => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(L[0]); u.lang = 'en-US'; u.pitch = 0.5; u.rate = 0.85; speechSynthesis.speak(u); } catch (e) { /* */ } };
    screen(`<div class="card center stack g-page g-boss-intro">
      <div style="display:flex;justify-content:center;filter:drop-shadow(0 0 14px ${B.glow || '#ffd43b'})">${avatar(B.eq, B.look, 3, { ref: B === BOSS ? 2 : 0 })}</div>
      <h2 style="margin:4px 0">${B.name}${B.beast ? `＋${B.beast}` : ''}</h2>
      <p style="font-size:1.25em;font-weight:700;margin:4px 0">“${L[0]}”</p>
      <p class="muted" style="margin:0">${L[1]}</p>
      <div class="row" style="justify-content:center;gap:10px"><button class="btn ghost" id="gBiSay">🔊 再聽一次</button><button class="btn primary" id="gBiGo">⚔️ 接受挑戰</button></div>
      <button class="btn ghost" id="gBack">← 回去</button>
    </div>`);
    say();
    $('#gBiSay').onclick = say;
    $('#gBiGo').onclick = () => { try { speechSynthesis.cancel(); } catch (e) { /* */ } (G.bi = G.bi || {})[id] = 1; save(true); go(); };
    $('#gBack').onclick = () => { try { speechSynthesis.cancel(); } catch (e) { /* */ } back(); };
  }
  // 光陰沙（2026-12-21 使用者，原名光陰沙漏）：可用＝拿到的 G.hg − 用掉的 G.hgu（新欄位，在靈魚池撒）
  const hgLeft = () => Math.max(0, (G.hg || 0) - (G.hgu || 0));
  // 御字術、御時術、御時碎片、龜石：由 cnnread.js 從存檔即時算（CnnRead.yushi）
  const YS = () => { try { return (window.CnnRead && CnnRead.yushi && CnnRead.yushi()) || { frag: G.ys || 0, stone: 0, ys: 0, yz: 0 }; } catch (e) { return { frag: G.ys || 0, stone: 0, ys: 0, yz: 0 }; } };
  const ysTxt = () => { try { return (window.CnnRead && CnnRead.ysLine && CnnRead.ysLine()) || ''; } catch (e) { return ''; } };
  const yzTxt = () => { try { return (window.CnnRead && CnnRead.yzLine && CnnRead.yzLine()) || ''; } catch (e) { return ''; } };
  const gsPic = () => { try { return `<span style="display:inline-block;width:1.5em;line-height:0">${CnnRead.gsPic()}</span>`; } catch (e) { return '🌑'; } };
  // 🎒 儲物袋（2026-12-20 使用者「應該要有一個寶物空間」「每個寶物也可以有描述」）：機緣道具、丹藥材料、法寶三格
  // 沒穿在身上的裝備（2026-12-22 使用者「一般裝備沒穿在身上的也放在裡面」）：直接從 owned 扣掉 eq 算出來，存檔沒有新欄位；拍賣寄賣中、送出去的本來就不在 owned
  const spare = sl => (G.owned || []).filter(id => ITEM[id] && G.eq[ITEM[id].s] !== id && (!sl || ITEM[id].s === sl)).sort((a, b) => SLOTS.indexOf(ITEM[a].s) - SLOTS.indexOf(ITEM[b].s) || (ITEM[b].p || 0) - (ITEM[a].p || 0));
  const rfLv = id => ((G.rf || {})[id] ? ((G.rf2 || {})[id] ? 2 : 1) : 0);
  const bagPic = it => gearPic(it, 64, rfLv(it.id) === 2 ? 2 : !!rfLv(it.id));   // 只放大那件裝備；淬鍊過的用淬鍊的顏色
  const gearStat = it => { const x = eff(it); return x.atk ? `攻擊 +${x.atk}` : x.def ? `防禦 +${x.def}` : `飛行 +${x.spd}`; };
  const hold = it => { G.owned = G.owned || []; if (it && !G.owned.includes(it.id)) G.owned.push(it.id); };   // 舊存檔壞掉、穿著卻不在清單裡的：先補回清單，拿下或換掉才不會不見
  const takeOff = sl => { const it = ITEM[G.eq[sl]]; hold(it); G.eq[sl] = null; save(true); hud(); if (it) toast(`拿下「${eff(it).n}」，放進儲物袋了`); };
  const wear = id => { const it = ITEM[id]; if (!it || !(G.owned || []).includes(id)) return; const old = ITEM[G.eq[it.s]]; hold(old); G.eq[it.s] = id; save(true); hud(); toast(`穿上「${eff(it).n}」${old && old !== it ? `，「${eff(old).n}」放回儲物袋` : ''}`); };
  /* 📖 武功秘笈 MANUAL20261225（書在 manual.js）：儲物袋最上面的卡、每一門自己的進度、第一次打贏魔王掉一片殘片 */
  function msMe() {
    const Y = YS(), zl = zjLv(), sl = sxLv(), n = qxN(), nx = qxNext(n), s = stats(G.eq), on = SLOTS.map(x => ITEM[G.eq[x]]).filter(Boolean), rf = on.filter(it => rfLv(it.id)).length;
    const dy = [['紅豆丹', G.rbp || 0], ...Object.keys(DY).map(k => [DY[k][1], (G.dy || {})[k] || 0])].filter(x => x[1] > 0).map(x => `${x[0]} ${x[1]}`);
    return {
      zijue: zl ? `你現在：${zjName(zl)}${zl < 10 ? `，再 ${zjLeft().toLocaleString()} 單字點升一層` : zl === 10 ? `，再來是圓滿（字訣碎片 ${G.zf || 0} / ${ZJ_NEED}）` : ''}` : '你還沒入門，先讀完小說第 1 章',
      qingxin: `你有 ${n} 枚清心印${nx ? `，再 ${nx} 枚升${qxLv(n) ? '下一層' : '第一層'}` : '，清心術已經練成'}`,
      yushi: !Y.stone ? `你有 ${Y.frag} 片御時碎片，還沒有龜石` : `你有 ${Y.frag} 片御時碎片${Y.ysNext ? `，再 ${Math.max(0, Y.ysNext - Y.frag)} 片升${Y.ys ? '下一層' : '第一層'}` : '，御時術已經到最高層'}`,
      shenshi: sl ? `你現在：${sxName(sl)}${sl < 10 ? `，再讀 ${sxLeft()} 章升一層` : ''}` : '你還沒入門，先讀完小說第 1 章',
      yuzi: `你練熟了 ${Y.yzN || 0} 招${Y.yzNext ? `，再 ${Y.yzNext - (Y.yzN || 0)} 招升到第 ${(Y.yz || 0) + 1} 層` : ''}`,
      fabao: on.length ? `你穿著 ${on.length} 件：攻擊 ${s.atk}、防禦 ${s.def}、飛行 ${s.spd}` : '你還沒有穿裝備',
      cuilian: `你有 ${myPts().toLocaleString()} 修練點，身上 ${rf} 件淬鍊過`,
      danyao: dy.length ? `你有：${dy.join('、')}` : '你現在沒有丹藥'
    };
  }
  const msOpen = (page, done) => Manual.open({ me: msMe(), page, onClose: done });
  function msCard() {
    if (!window.Manual) return ''; const m = Manual.info();
    return `<button class="g-item" id="gMsBook" type="button" ${m.has ? '' : 'disabled'} style="width:100%;text-align:left;font:inherit;color:inherit;${m.has ? 'cursor:pointer;border-color:#1d3f63' : 'opacity:.6'}"><div class="g-item-pic" style="display:flex;align-items:center;justify-content:center"><div style="width:48px;line-height:0">${Manual.puzzle('book', m.has ? 6 : m.of === 'book' ? m.k : 0, { whole: m.has })}</div></div><div class="g-item-txt"><b>${m.has ? '武功秘笈' : '？？？'}${m.fresh ? ' <span style="background:#c22a20;color:#fff;font-size:12px;padding:1px 6px;border-radius:3px">有新的殘頁</span>' : ''}</b><span class="muted">${m.has ? (m.n >= m.all ? '八門全本，每一頁都到齊了。' : `拿到 ${m.n} / ${m.all} 頁，正在拼的殘片 ${m.k} / 6 片。再 ${m.days} 天得殘片。`) : (m.of === 'book' ? `一本書的封面，拼了 ${m.k} / 6 片，再跑完 ${m.left} 天就拼好。` : '不知道是什麼書……先集滿 5 個章，再把殘片拼起來。')}</span></div>${m.has ? '<span class="btn gbtn small-btn">翻開</span>' : ''}</button>`;
  }
  const msWon = () => [['r', '真實的星錘霸主', G.bdrw1], ['l2', '星錘霸主第二層', G.bdl2w1], ...NBK.map(b => [b, NB[b].n, nbWon(b)])].filter(x => x[2]);
  function msDrop() { if (!window.Manual || !G.on) return; const L = Manual.boss(msWon()); if (L.length) Manual.drop(L, p => msOpen(p)); }
  // o = { slot：只看哪一種裝備, gift：送禮模式（每次打開都是關的）, msg：剛才送出的訊息, y：捲到哪裡 }
  function showBag(back, o = {}) {
    const cp = window.Gift && Gift.compass ? Gift.compass() : null;   // 🧭 傳物羅盤（2026-12-22 使用者）：累積蓋滿 10 章才有，啟用後才能送禮物
    const slot = o.slot || '', gm = !!(o.gift && cp && cp.on), again = (x = {}) => showBag(back, { slot, gift: gm, y: window.scrollY, ...x });
    const got = t => nit(t.k) || (G.itg || {})[t.k];
    // 預覽（2026-12-22 使用者「只要買不到的應該在某個地方 裡面就會有 只是0」）：全部道具都列出來，沒有的灰色 ×0；沒看過的加「新」，點一下就消失（G.bagSeen）
    const firstBag = !G.bagSeen; G.bagSeen = G.bagSeen || {};
    const isNew = k => k && !G.bagSeen[k];
    const GI = [];   // 送禮模式：每一格是什麼（能不能送由 gift.js 的 can 決定）
    const gCls = ref => (gm ? (Gift.can(ref).ok ? ' gok' : ' gno') : ''), gAt = (ref, n, pic, id) => (gm ? `data-gi="${GI.push({ ref, n, pic, id }) - 1}"` : '');
    const card = (e, n, cnt, d, dim, k, gr) => `<div class="g-item g-bagc${gCls(gr)}" ${gAt(gr, n, e, (gr || '').startsWith('own|gear:') ? gr.slice(9) : '')} ${k ? `data-bk="${k}"` : ''} style="position:relative;${dim ? 'opacity:.55' : ''}">${isNew(k) ? '<span class="g-bagnew">新</span>' : ''}<div class="g-item-pic" style="font-size:2em;display:flex;align-items:center;justify-content:center;${dim === true ? 'filter:grayscale(1) brightness(0);opacity:.35' : ''}">${e}</div><div class="g-item-txt"><b>${n}${cnt != null ? `　<span style="color:#b26a00">× ${cnt}</span>` : ''}</b><span class="muted">${d}</span></div></div>`;
    const mats = [
      ['🔴', '紅豆丹', G.rbp || 0, '血少一半時自動回 10% 的血。開打前在「要帶什麼道具」勾選。戰鬥中可用，打完不會少。<br>📍 取得：玄鐵爐用紅豆丹碎片煉、拍賣區、別人送', undefined, undefined, 'q|rbp'],
      ['🔴', '紅豆丹碎片', G.rbd || 0, `集滿 ${RBD_NEED} 片，放進玄鐵爐煉成 1 顆紅豆丹。`, undefined, undefined, 'q|rbd'],
      ['✨', '仙界碎片', G.xf || 0, '第二階淬鍊用：每件裝備 3 片，加上品靈石（看部位，披風 1 顆到武器 10 顆）。', undefined, undefined, 'q|xf'],
      ['📜', '字訣碎片', G.zf || 0, zjLv() >= 11 ? '已經突破成字訣術・圓滿了。多的會留著，可以到商店「🔨 拍賣區」的「📦 重複的獎品」賣掉。' : `字訣術練到第 10 層以後，放 ${ZJ_NEED} 片進玄鐵爐突破成字訣術・圓滿。`, undefined, undefined, 'q|zf'],
      ['⛏️', '玄鐵碎片', G.xt || 0, G.lu ? `集滿 ${XT_NEED} 片，再練 ${XT_Q} 組單字，就能再煉一座玄鐵爐，拿去拍賣或送人。碎片也可以直接到商店「🔨 拍賣區」賣。` : `集滿 ${XT_NEED} 片，再練 ${XT_Q} 組單字，就能煉出玄鐵爐。`, undefined, undefined, 'q|xt'],
      ['🧩', '鑰匙拼圖', (G.kp || 0) % KP, `${KP} 片拼成 1 把鑰匙。`],
      ['🔑', '鑰匙', keys(), '打開寶箱用。'],
      ['🎟️', '活動券', tkLeft(), '可以開自動餵食器、拉一次天機寶鼎、打互動魔王 1 次、跟朋友互動對戰 1 場，或送禮物給朋友。<br>📍 取得：每學完一組新單字得 1 張，地圖的單字站第一次過關也有；完成今日複習再得 1 張'],   // HGSTACK20261226
      ...Object.keys(DY).map(k => [DY[k][0], DY[k][1], (G.dy || {})[k] || 0, DY[k][2] + '。<br>📍 取得：特級天機寶鼎有機會抽到', undefined, 'dy:' + k]),
      ['🎫', '特級活動券', G.ticket2 || 0, '參加靈魚池音樂會，或打互動魔王、互動對戰共 3 次。每天累計練完 3 組（要有複習）送 1 張。'],
      ['⌛', '光陰沙', hgLeft(), `到靈魚池按「⌛ 撒一份光陰沙」，整缸的魚 24 小時長得更快，多撒幾份速度會疊加。${G.hg ? `（已得 ${G.hg} 份、用掉 ${G.hgu || 0} 份）` : ''}<br>📍 取得：每念完 3 支跟讀影片（每一句都念過）得 1 份`, undefined, 'hg'],
      YS().frag ? ['⏳', '御時碎片', YS().frag, `文法練時態，每一式第一次練完得 1 片（不會消耗）。${ysTxt()}`, undefined, 'ys:got'] : ['⏳', '？？？', null, '似乎與時間有關……', true, 'ys'],
    ];
    // 特殊寶石＝靈魚池寶石（存在靈魚池存檔）：一階淬鍊材料，也可以換金幣
    const TG = [['clown', '珊瑚石', '小丑魚', '武器 鐵→玄鐵'], ['tang', '藍寶石', '藍倒吊', '武器 鑽石→青冥'], ['jelly', '紫水晶', '水母', '武器 星耀→紫霄'], ['gold', '金幣石', '金魚', '護具 玄鐵級'], ['angel', '月光石', '神仙魚', '護具 青冥級'], ['puffer', '琥珀', '河豚', '護具 紫霄級']];
    const tg = sp => { try { return typeof Tank !== 'undefined' && Tank.gems ? Tank.gems(sp) : 0; } catch (e) { return 0; } };
    const gemsC = TG.map(([sp, n, f, u]) => card('💎', n, tg(sp), `一階淬鍊材料（${u}，每件 3 顆），也可以到「💎 靈石換金幣」賣成金幣。<br>📍 取得：養${f}，每餵飽 3 天在缸底撿`, tg(sp) ? false : 'fade', 'gem:' + sp));
    const rfd = (G.owned || []).filter(id => (G.rf || {})[id] && ITEM[id]);
    const treas = [
      G.lu ? card('🔥', '玄鐵爐', (G.dup || {})['lu:1'] ? 1 + G.dup['lu:1'] : null, '自己煉出來的熔爐：煉紅豆丹、煉字訣術、第二階淬鍊都要用。' + ((G.dup || {})['lu:1'] ? '自己用 1 座，多的可以到拍賣區寄賣或送人。' : ''), false, undefined, 'lu') : card('🔥', '玄鐵爐', null, `還沒有：集滿 ${XT_NEED} 片玄鐵碎片，再練 ${XT_Q} 組單字就能煉出來。`, true, undefined, 'lu'),
      card('🌸', qxLv() ? qxName(qxLv()) : '清心術', null, qxTxt(), !qxLv(), undefined, 'art'),
      sxLv() ? card('👂', sxName(sxLv()), null, sxTxt(sxLv()) + '。' + (sxLv() < 10 ? `再讀 ${sxLeft()} 章小說升一層。` : sxLv() === 10 ? '讀到九上第 2 課拿到「比武小本子」就能突破成神識・圓滿。' : ''), false, undefined, 'art') : card('👂', '神識', null, '還沒有：讀完小說第 1 章就能領悟。', true, undefined, 'art'),
      zjLv() ? card('📜', zjName(zjLv()), null, zjTxt(zjLv()) + '。' + (zjLv() < 10 ? `再 ${zjLeft().toLocaleString()} 單字點升一層。` : zjLv() === 10 ? `放 ${ZJ_NEED} 片字訣碎片進玄鐵爐，突破成字訣術・圓滿。` : ''), false, undefined, 'art') : card('📜', '字訣術', null, '還沒有：讀完小說第 1 章，拿到「父親的書」就能學會。', true, undefined, 'art'),
      (Y => card('📜', Y.yz ? (Y.yz >= 10 ? '御字術・圓滿' : `御字術 第 ${Y.yz} 層`) : '御字術', null, yzTxt() || '在「文法」練熟招式就能修練。', !Y.yz, undefined, 'art'))(YS()),
      (Y => card('⏳', Y.ys ? `御時術 第${'一二三四'[Y.ys - 1]}層` : '御時術', null, Y.ys ? ysTxt() : Y.stone ? `集滿 10 片御時碎片就能領悟（現在 ${Y.frag} 片）。` : Y.frag ? '御時碎片似乎還缺一個契機……' : '？？？ 似乎與時間有關……', !Y.ys, undefined, 'art'))(YS()),
      ...rfd.map(id => card((G.rf2 || {})[id] ? '🌟' : '✨', `${(G.rf2 || {})[id] ? '極・' : ''}${refName(ITEM[id])}`, null, `淬鍊過的「${ITEM[id].n}」${(G.rf2 || {})[id] ? '（第二階）' : ''}${G.eq[ITEM[id].s] === id ? '・穿在身上' : ''}`, false, undefined, 'own|gear:' + id)),
    ];
    // 🛡️ 沒穿的裝備：點一下就穿上；選了某一種，也把穿在身上的那件放在最前面（可以拿下）
    const gear = spare(slot), all = spare(), on = slot && ITEM[G.eq[slot]];
    const gcard = (it, worn) => { const L = rfLv(it.id), ref = 'own|gear:' + it.id;
      return `<div class="g-item g-gear${worn ? ' worn' : ''}${gCls(ref)}" ${gAt(ref, eff(it).n, bagPic(it), it.id)} ${worn ? '' : `data-wear="${it.id}"`}><div class="g-item-pic m-${it.m}">${bagPic(it)}</div>
        <div class="g-item-txt"><b>${eff(it).n}</b><span class="muted">${gearStat(it)}</span>${L ? `<span class="g-rftag">✨ 淬鍊${L === 2 ? '二' : '一'}階</span>` : ''}${it.gift ? '<span class="muted">🏅 紀念品</span>' : ''}</div>
        ${worn ? (gm ? '<span class="g-worntag">穿在身上</span>' : `<button class="btn ghost small-btn" data-off="${slot}">拿下</button>`) : gm ? '' : '<button class="btn gbtn small-btn">穿上</button>'}</div>`; };
    screen(`<div class="stack g-page g-bagpage ${gm ? 'gifting' : ''}">
      <div class="g-head"><h2 style="margin:0">🎒 儲物袋</h2>${cp ? `<button class="g-cps ${gm ? 'go' : cp.on ? 'on' : cp.got ? 'got' : 'no'}" id="gBagGift">${Gift.pic(34)}<span>傳物羅盤<small>${gm ? '點我結束送禮' : cp.on ? '點我送禮物' : cp.got ? '✨ 點我啟用' : `${cp.n} / ${cp.need} 章`}</small></span></button>` : ''}</div>
      ${gm ? `<div class="g-giftbar"><div>💝 <b>點一下要送的東西</b><small>灰色的不能送</small></div><button class="btn ghost small-btn" id="gGiftOff">✕ 不送了</button>${o.msg ? `<p class="g-giftok">🎁 ${esc(o.msg)}</p>` : ''}</div>` : msCard()}
      <h3 style="margin:6px 0 0">🛡️ 沒穿在身上的裝備 ${all.length} 件</h3>
      <div class="g-tabs g-bagtabs"><button class="${slot ? '' : 'on'}" data-bs="">全部</button>${SLOTS.map(x => `<button class="${x === slot ? 'on' : ''}" data-bs="${x}">${SLOT_NAME[x]}${spare(x).length ? ` ${spare(x).length}` : ''}</button>`).join('')}</div>
      <div class="g-gears">${on ? gcard(on, true) : ''}${gear.map(id => gcard(ITEM[id])).join('')}</div>
      ${gear.length ? '' : `<p class="muted" style="margin:0">${slot ? `沒有${on ? '別的' : ''}${SLOT_NAME[slot]}，可以到商店買。` : (G.owned || []).length ? '裝備都穿在身上了。拿下來的會放在這裡。' : '還沒有裝備，可以到商店買。'}</p>${gm ? '' : '<div><button class="btn gbtn" id="gBagShop">🛒 去商店</button></div>'}`}
      ${!gm && dupCount() ? `<button class="g-item" id="gBagDup" type="button" style="width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer"><div class="g-item-pic"><span class="g-sl-emo">📦</span></div><div class="g-item-txt"><b>重複的獎品　<span style="color:#b26a00">× ${fmt(dupCount())}</span></b><span class="muted">多的裝備、獎品和碎片都留著，想賣再點進來賣。</span></div></button>` : ''}
      <h3 style="margin:6px 0 0">📖 機緣道具 ${NIT.filter(got).length} / ${NIT.length}</h3>
      <p class="muted small" style="margin:0">${NIT.every(got) ? '全部找到了！' : '每一部小說都藏著機緣……讀到對的那一課，它就會來找你。'}</p>
      <div class="g-shop">${NIT.map(t => got(t) ? card(t.e, t.n, t.n0 ? nit(t.k) : null, t.d + (t.n0 ? '' : '（永久，自動生效）')) : card(t.e, '？？？', null, '還沒找到。', true)).join('')}${YS().stone ? card(gsPic(), '龜石', null, '溫潤又沉穩的石頭，能讓時間的碎片聚在一起（御時術的契機）。永久持有，不會消耗。', false, 'stone:got') : card('🌑', '？？？', null, '傳說有一顆沉穩的石頭，能讓時間的碎片聚在一起……', true, 'stone')}</div>
      <h3 style="margin:6px 0 0">💊 丹藥和材料</h3>
      <div class="g-shop">${mats.map(x => card(x[0], x[1], x[2], x[3], x[4] !== undefined ? x[4] : (x[2] ? false : 'fade'), x[5], x[6])).join('')}</div>
      <h3 style="margin:6px 0 0">💎 特殊寶石</h3>
      <div class="g-shop">${gemsC.join('')}</div>
      <h3 style="margin:6px 0 0">🏺 法寶</h3>
      <div class="g-shop">${treas.join('')}</div>
      <button class="btn ghost" id="gBack">← 回去</button>
    </div>`);
    $('#gBack').onclick = () => back();
    if ($('#gMsBook')) $('#gMsBook').onclick = () => msOpen('', () => { if (document.querySelector('.g-bagpage')) again(); });
    if (firstBag) { $$('[data-bk]').forEach(c => { G.bagSeen[c.dataset.bk] = 1; const nb = c.querySelector('.g-bagnew'); if (nb) nb.remove(); }); save(true); }   // 第一次打開：現在列出的都不算新；以後新增的道具才會有「新」
    $$('[data-bk]').forEach(c => (c.onclick = () => { const nb = c.querySelector('.g-bagnew'); if (!nb) return; nb.remove(); G.bagSeen[c.dataset.bk] = 1; save(true); }));
    $$('[data-bs]').forEach(b => (b.onclick = () => again({ slot: b.dataset.bs })));
    if ($('#gBagDup')) $('#gBagDup').onclick = () => showDup(() => showBag(back, { slot }));
    if ($('#gBagShop')) $('#gBagShop').onclick = () => showShop(() => showBag(back, { slot }), slot);
    if ($('#gBagGift')) $('#gBagGift').onclick = () => (cp.on ? again({ gift: !gm, y: 0 }) : Gift.compassInfo(() => again()));
    if (gm) {   // 送禮模式：點一下 → gift.js 跳出確認（不能送的說原因）
      $('#gGiftOff').onclick = () => again({ gift: false });
      $$('[data-gi]').forEach(c => (c.onclick = () => { const x = GI[+c.dataset.gi], it = ITEM[x.id], L = it ? rfLv(x.id) : 0;
        Gift.ask(x.ref, { name: x.n, pic: x.pic, note: L ? `淬鍊${L === 2 ? '二' : '一'}階・原本是「${it.n}」` : it ? gearStat(it) : '', warn: L ? `這件淬鍊過。送出後，對方拿到的是原本的「${it.n}」，淬鍊不會跟過去。` : '' }, msg => { if (document.querySelector('.g-bagpage')) again({ msg }); else toast('🎁 ' + msg, 3500); }); }));
    } else {
      $$('[data-wear]').forEach(c => (c.onclick = () => { wear(c.dataset.wear); again(); }));
      $$('.g-gears [data-off]').forEach(b => (b.onclick = () => { takeOff(b.dataset.off); again(); }));
    }
    if (o.y) window.scrollTo(0, o.y);
  }
  function pickCarry(foeName, isBoss, back, go) {
    const L = [];
    if ((G.rbp || 0) > 0) L.push({ k: 'rb', e: '🔴', n: '紅豆丹', have: G.rbp, d: '血少一半時回 10% 血。戰鬥中可用，打完不會少。' });
    if (nit('tea') > 0) L.push({ k: 'tea', e: '🍃', n: '葉療茶', have: nit('tea'), d: '快輸的時候喝一杯，回 5% 血。戰鬥中可用，打完不會少。' });
    if (isBoss && nit('fire') > 0) L.push({ k: 'fire', e: '🔥', n: '火種', have: nit('fire'), d: '開打就吃：攻擊力 ×1.3。戰鬥中可用，打完不會少。' });
    if (!L.length) return go({});
    const perm = NIT.filter(x => !x.n0 && nit(x.k)).map(x => x.e + ' ' + x.n).join('、');
    screen(`<div class="stack g-page">
      <div class="g-head"><h2>🎒 要帶什麼道具？</h2></div>
      <p class="muted small" style="margin:0">對手：<b>${esc(foeName)}</b>。<b>勾了才會帶</b>。戰鬥中可用，打完不會少。</p>
      <div class="g-shop">${L.map(x => `<label class="g-item" style="cursor:pointer"><div class="g-item-pic" style="font-size:34px;display:flex;align-items:center;justify-content:center">${x.e}</div>
        <div class="g-item-txt"><b>${x.n}</b><span class="muted">${x.d}</span><span class="g-price">你有 ${x.have} 個</span></div>
        <input type="checkbox" data-carry="${x.k}" style="width:28px;height:28px;flex-shrink:0"></label>`).join('')}</div>
      ${perm ? `<p class="muted small" style="margin:0">永久道具會自動生效：${perm}</p>` : ''}
      <div class="row" style="justify-content:center"><button class="btn primary big" id="gCarryGo">⚔️ 開始${isBoss ? '挑戰' : '對戰'}</button></div>
      <div class="row"><button class="btn ghost" id="gBack">← 回去</button></div>
    </div>`, { crumb: '攜帶道具' });
    $('#gBack').onclick = back;
    $('#gCarryGo').onclick = () => { const cr = {}; $$('[data-carry]').forEach(c => { if (c.checked) cr[c.dataset.carry] = 1; }); go(cr); };
  }

  /* ---------------- 自動戰鬥動畫（約 12 秒，可跳過） ---------------- */
  // 御時術（對戰中按鈕施放）的畫面效果
  function ysCss() {
    if (document.getElementById('gYsCss')) return;
    const s = document.createElement('style'); s.id = 'gYsCss';
    s.textContent = `.g-ysbtn{background:linear-gradient(#fff3bf,#f5b700);color:#3b2a00;border:2px solid #1d2433;font-weight:800}
.g-ysbtn:disabled{opacity:.45}.g-ysbtn.on{opacity:1;animation:gYsGlow .9s infinite alternate}
@keyframes gYsGlow{to{box-shadow:0 0 16px 5px #ffd43b}}
.g-arena.g-slow::before{content:'';position:absolute;inset:-20%;pointer-events:none;z-index:3;background:repeating-radial-gradient(circle at 62% 45%,rgba(255,212,59,0) 0 34px,rgba(255,212,59,.32) 36px 40px,rgba(255,212,59,0) 42px 70px);animation:gRip 2.2s linear infinite}
.g-arena.g-slow::after{content:'';position:absolute;inset:0;pointer-events:none;z-index:3;box-shadow:inset 0 0 40px 8px rgba(255,200,40,.5)}
@keyframes gRip{from{transform:scale(.85);opacity:.9}to{transform:scale(1.25);opacity:.35}}
.g-arena.g-slow #fB{filter:sepia(.55) saturate(1.5)}.g-arena #fB.g-frz,.g-arena .g-beast.g-frz{filter:grayscale(1) brightness(1.1) contrast(.85);animation:none!important}
.g-yspill{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:5;background:rgba(40,28,0,.72);color:#ffe066;border:2px solid #ffd43b;border-radius:999px;padding:2px 12px;font-size:14px;font-weight:800;white-space:nowrap;pointer-events:none}
.g-ysburst{position:absolute;inset:0;z-index:5;pointer-events:none}
.g-ysburst i{position:absolute;left:50%;top:50%;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;border:4px solid rgba(255,212,59,.9);box-shadow:0 0 18px #ffd43b;animation:gBurst 1.2s ease-out forwards;opacity:0}
.g-ysburst i:nth-child(2){animation-delay:.18s}.g-ysburst i:nth-child(3){animation-delay:.36s}
@keyframes gBurst{0%{transform:scale(.3);opacity:1}100%{transform:scale(12);opacity:0}}
.g-ysburst b{position:absolute;left:50%;top:50%;font-size:64px;transform:translate(-50%,-50%);animation:gHg 1.3s ease-out forwards;filter:drop-shadow(0 0 12px #ffd43b)}
@keyframes gHg{0%{transform:translate(-50%,-50%) scale(.4) rotate(-30deg);opacity:0}25%{transform:translate(-50%,-50%) scale(1.2) rotate(0);opacity:1}70%{opacity:1}100%{transform:translate(-50%,-50%) scale(1) rotate(180deg);opacity:0}}
.g-clock{position:absolute;right:calc(16% + 10px);top:14px;z-index:5;width:44px;height:44px;pointer-events:none;animation:gClk .3s ease-out}
@keyframes gClk{from{transform:scale(0)}to{transform:scale(1)}}
@media (max-width:560px){.g-clock{right:calc(8% + 14px)}}
.g-arena #fB.g-thaw{animation:gThaw .5s}
@keyframes gThaw{0%{filter:grayscale(1) brightness(2)}100%{filter:none}}
.g-ice{position:absolute;width:8px;height:8px;background:#d0ebff;border:1px solid #74c0fc;z-index:5;pointer-events:none;animation:gShard .7s ease-out forwards}
.g-ysbreak{position:absolute;left:50%;top:45%;font-size:60px;z-index:4;pointer-events:none;animation:gBreak 1s forwards}
@keyframes gBreak{0%{transform:translate(-50%,-50%) scale(.5);opacity:0}30%{transform:translate(-50%,-50%) scale(1.2);opacity:1}50%{transform:translate(-50%,-50%) rotate(-14deg) scale(1.1)}100%{transform:translate(-50%,-50%) rotate(24deg) scale(1.6);opacity:0;filter:blur(4px)}}
.g-shard{position:absolute;left:50%;top:45%;width:9px;height:9px;background:#ffd43b;border:1px solid #8a6d00;z-index:4;pointer-events:none;animation:gShard .85s ease-out .3s forwards;opacity:0}
@keyframes gShard{0%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) rotate(220deg);opacity:0}}`;
    document.head.appendChild(s);
  }
  function battle(me, foe, seed, onEnd, after) {
    ysCss();
    const r = rng(seed);
    const zj = me.eq === G.eq ? zjRate() : 0, zjm = me.eq === G.eq ? zjMult() : 1, pb = power(foe.eq, foe.skill) + (foe.beastP || 0);
    const left = q => Math.max(8, Math.min(85, Math.round((1 - q) * 120 + 12)));
    // 小說故事道具（2026-12-20）：效果換算成戰力倍數；notes＝動畫裡跳出來的說明
    const mine = me.eq === G.eq, notes = []; let mult = 1;
    if (mine && me.fire) { mult *= 1.3; notes.push({ at: 0, t: '🔥 你吃下一顆火種，全身發燙……攻擊力 ×1.3！' }); }
    if (mine && nit('bell') && foe.boss) { mult *= 1.05; notes.push({ at: 0, t: `🔔 靜心木鈴響了一聲……你早有準備，${foe.name}的第一擊只剩一半！` }); }
    if (mine && nit('cloak') && G.cloakDay !== today()) { G.cloakDay = today(); save(true); mult *= 1.06; notes.push({ at: 1, t: '🌫️ 霧隱衣！你一閃身，躲過了這一擊！' }); }
    // 幽冥霧（2026-12-20 使用者「八上結束才能贏」）：小說八上最後一課（任一版本的 8a_l06）還沒讀完 → 聽不出鬼王在哪，攻擊落空，戰力 ×0.85
    if (mine && foe.fog && qxLv() < 3 && !Object.keys(((() => { try { return JSON.parse(localStorage.getItem('jhvocab-game:cnnread') || 'null') || {}; } catch (e) { return {}; } })()).novelqd || {}).some(c => /_8a_l06$/.test(c))) { mult *= 0.85; notes.push({ at: 0, t: `🌫️ ${foe.name}躲在幽冥霧裡……你聽不出牠在哪裡，攻擊常常落空！（讀完小說八上，神識才聽得穿）` }); }
    if (mine && qxLv()) { const Q = qxLv(); mult *= qxMult(); notes.push({ at: 2, t: `🌸 ${qxName(Q)}：心神清明，受到的傷害少 ${Math.round(qxRed(Q) * 100)}%` });
      if (Q >= 3 && foe.fog) notes.push({ at: 0, t: `🌸 清心術第三層：心如止水，${foe.name}的幽冥霧對你沒用！` }); }
    if (mine && sxLv()) { mult *= sxMult(); const S = sxLv();   // 神識：看穿破綻（暴擊、閃避換算成戰力倍數；動畫裡照機率跳說明）
      if (r() < Math.min(0.9, sxCrit(S) * 4)) notes.push({ at: 3, t: `👂 ${sxName(S)}：聽出破綻！暴擊，這一下傷害 ×1.5` });
      if (r() < Math.min(0.9, sxDodge(S) * 6)) notes.push({ at: 6, t: `👂 ${sxName(S)}：你早聽到它要出手，閃過了！` }); }
    let pa = Math.round(power(me.eq, me.skill) * zjm * mult);
    let teaUsed = false;
    if (mine && me.tea && nit('tea') && !(pa > pb && left(pb / pa) >= 50)) { teaUsed = true; pa = Math.round(pa * 1.05); notes.push({ at: 4, heal: 5, t: '🍃 你喝了一杯葉療茶，回了 5% 的血！' }); }   // 2026-12-21：不扣數量，打完收回背包
    const stone = mine && nit('stone');   // 河靈石：戰力本來就比較高就一定贏
    // 結果：戰力比 × 一點點運氣（±6%）
    const la = 0.94 + r() * 0.12, lb = 0.94 + r() * 0.12;
    let win = pa * la > pb * lb || (stone && pa >= pb);
    // 紅豆丹（2026-12-19 使用者）：帶在身上，打鬥中血量低於 50% 自動回 10% 血一次，用掉就沒了。
    // 本來就贏得輕鬆（血沒掉到一半）就不會用掉；回滿血＝多大約一半的血，所以戰力算 1.5 倍
    const pot = me.eq === G.eq && me.rb && (G.rbp || 0) > 0 && !(win && left(pb / pa) >= 50);   // 2026-12-20 使用者：要玩家開打前自己選要帶，才會用
    if (pot) { win = pa * RBP_X * la > pb * lb || (stone && pa * RBP_X >= pb); }   // 2026-12-21 使用者選「每場都還回來」：紅豆丹不扣數量（不是先扣再還，關掉頁面也不會少）
    const pe = pot ? pa * RBP_X : pa;
    // 劇本：輸的一方 HP 歸零，贏的一方剩下的 HP 跟戰力差有關
    const ratio = win ? pb / pe : pe / pb;
    let winnerLeft = left(ratio), finLeft = winnerLeft;
    const rounds = 8;
    const lossW = 100 - winnerLeft; // 贏家總共被扣的血
    const dmgFor = (total, n) => {
      const parts = Array.from({ length: n }, () => 0.6 + r());
      const s = parts.reduce((x, y) => x + y, 0);
      const out = parts.map(p => Math.max(1, Math.round(p / s * total)));
      out[n - 1] += total - out.reduce((x, y) => x + y, 0); // 加起來剛好等於 total
      return out;
    };
    const W = win ? 'a' : 'b', L = win ? 'b' : 'a';
    const toLoser = dmgFor(100, rounds / 2), toWinner = dmgFor(lossW, rounds / 2);
    // 輸家先攻、贏家後攻，所以最後一擊一定是贏家
    let hits = Array.from({ length: rounds }, (_, i) => (i % 2 === 0 ? { by: L, d: toWinner[i >> 1] } : { by: W, d: toLoser[i >> 1] }));
    let potCap = 100;
    if (pot) {   // 有用紅豆丹：你先被打到一半以下 → 回滿 → 再打完
      const pre = 52 + Math.floor(r() * 8), aft = 100 - pre + RBP_H, wl = Math.min(winnerLeft, aft - 4); potCap = aft - 4; if (win) finLeft = wl;
      const toMe = [...dmgFor(pre, 3), ...dmgFor(win ? aft - wl : aft, 3)], toFoe = dmgFor(win ? 100 : 100 - winnerLeft, 6);
      const first = win ? 'b' : 'a'; let na = 0, nb = 0; hits = [];
      for (let k = 0; k < 12; k++) {
        const by = (k % 2 === 0) === (first === 'a') ? 'a' : 'b';
        if (by === 'a') hits.push({ by, d: toFoe[na++] }); else { hits.push({ by, d: toMe[nb++] }); if (nb === 3) hits.push({ heal: true }); }
      }
    }
    if (notes.length) {   // 道具說明插進動畫：at＝第幾擊之前
      const ins = notes.map(n => ({ ...n, note: 1 })).sort((x, y) => y.at - x.at);
      for (const n of ins) hits.splice(Math.min(n.at, hits.length), 0, n);
    }
    if (stone && win && pa * la <= pb * lb) notes.push({ end: 1 });
    let hpA = 100, hpB = 100;
    // 御時術（2026-12-21 使用者）：對戰中按「⏳ 御時術」→ 對手變慢（接下來幾個回合）；每場次數用完就沒了，施放中不能再按。
    // 自動對戰：每施放一次，戰力 ×(1 + 變慢 × 回合 ÷ 8)，第四層第一次施放定住對手 1 回合（再 ×1.125）；剩下的回合照新的勝負重排
    const yc = mine ? (() => { try { const Y = window.CnnRead && CnnRead.yushi && CnnRead.yushi(); return Y && Y.ys && Y.cast ? { ...Y.cast, name: Y.ysName } : null; } catch (e) { return null; } })() : null;
    let ysLeft = yc ? yc.n : 0, ysOn = 0, ysFirst = true, ysMult = 1, ysUsed = 0, frz = 0, needRe = false;

    screen(`<div class="g-battle">
      <div class="g-bars">
        <div class="g-hp"><span>${esc(me.name)}</span><div class="g-hpbar"><i id="hpA" style="width:100%"></i></div></div>
        <div class="g-hp right"><span>${esc(foe.name)}</span><div class="g-hpbar"><i id="hpB" style="width:100%"></i></div></div>
      </div>
      <div class="g-arena ${foe.boss ? 'boss' : ''}">
        <div class="g-sky"></div>
        <div class="g-f a" id="fA">${avatar(me.eq, me.look, 5)}</div>
        ${foe.beast ? `<div class="g-beast" id="fBeast">${beastSvg(6.2)}</div>` : ''}<div class="g-f b" id="fB"><div class="flip">${avatar(foe.eq, foe.look, 5, { star: !!foe.boss, ref: foe.ref || 0 })}</div></div>
        <div class="g-ground"></div>
        <div id="gFx"></div>
      </div>
      <div class="g-log" id="gLog">對戰開始！</div>
      <div class="row" style="justify-content:center">${yc ? '<button class="btn g-ysbtn" id="gYs"></button>' : ''}<button class="btn ghost" id="gSkip">跳過動畫 ⏭</button></div>
    </div>`, { crumb: '對戰中', home: false });
    let i = 0, ended = false, timer = null;
    const arr = (d, c) => {
      if (c <= 0) return []; if (d <= 0) return Array(c).fill(0); if (d < c) return [...Array(c - d).fill(0), ...Array(d).fill(1)];
      const out = dmgFor(d, c);
      while (out[c - 1] < 1) { const k = out.findIndex(x => x > 1); if (k < 0) break; out[k]--; out[c - 1]++; }   // 最後一擊至少 1
      return out;
    };
    const replan = () => {   // 御時術施放後：照新的戰力重算勝負，剩下的回合重排（道具說明、紅豆丹照留）
      needRe = false;
      const pa2 = pa * ysMult, pe2 = pot ? pa2 * RBP_X : pa2;
      win = pe2 * la > pb * lb || (stone && pe2 >= pb);
      for (let k = notes.length - 1; k >= 0; k--) if (notes[k].end) notes.splice(k, 1);
      if (stone && win && pe2 * la <= pb * lb) notes.push({ end: 1 });   // 河靈石說明照新的結果
      const rest = hits.slice(i), keep = rest.filter(h => h.note || h.heal);
      const healAdd = keep.reduce((t, h) => t + (h.note ? h.heal || 0 : RBP_H), 0);
      winnerLeft = left(win ? pb / pe2 : pe2 / pb); finLeft = win && pot ? Math.min(winnerLeft, potCap) : winnerLeft;
      if (win) finLeft = Math.max(1, Math.min(finLeft, Math.round(hpA + healAdd) - 1)); else winnerLeft = Math.max(1, Math.min(winnerLeft, Math.round(hpB) - 1));   // 剩的血不會比現在多（不會倒下又復活）
      const n = Math.max(2, rest.length - keep.length), Wn = win ? 'a' : 'b', Ln = win ? 'b' : 'a';
      const seq = Array.from({ length: n }, (_, k) => ({ by: (n - 1 - k) % 2 === 0 ? Wn : Ln, d: 0 }));
      const cnt = x => seq.filter(h => h.by === x).length;
      const dA = arr(Math.round(hpA + healAdd - (win ? finLeft : 0)), cnt('b')), dB = arr(Math.round(hpB - (win ? 0 : winnerLeft)), cnt('a'));
      let ia = 0, ib = 0; for (const h of seq) h.d = h.by === 'b' ? dA[ib++] : dB[ia++];
      if (frz) {   // 定住 1 回合：對手下一次出手換成「被定住」，那一下的傷害平均分到牠之後幾擊
        frz = 0; const fi = seq.findIndex(h => h.by === 'b');
        if (fi >= 0) { const nb = seq.findIndex((h, k) => k > fi && h.by === 'b'); const fz = { note: 1, frz: 1, t: `⏳ ${foe.name}被時間定住了，這一回合不能動！` }; if (nb >= 0) { const later = seq.filter((h, k) => k > fi && h.by === 'b'); later.forEach((h, k) => { h.d += Math.floor(seq[fi].d / later.length) + (k < seq[fi].d % later.length ? 1 : 0); }); seq[fi] = fz; } else seq.splice(fi, 0, fz); }
      }
      const out = []; let q = 0;   // 道具說明、紅豆丹留在原本的相對位置
      for (const h of rest) { if (h.note || h.heal) out.push(h); else if (q < seq.length) out.push(seq[q++]); }
      hits = hits.slice(0, i).concat(out, seq.slice(q));
    };
    const ysPill = () => {   // 畫面上方「⏳ 剩 N 回合」
      const a = document.querySelector('.g-battle .g-arena'); if (!a) return; let p = a.querySelector('.g-yspill');
      if (ysOn > 0 && !ended) { if (!p) { p = document.createElement('div'); p.className = 'g-yspill'; a.appendChild(p); } p.textContent = `⏳ 御時術・剩 ${ysOn} 回合`; } else if (p) p.remove();
    };
    const ysBtn = () => { ysPill(); const b = $('#gYs'); if (!b) return; b.disabled = ended || ysOn > 0 || ysLeft <= 0 || hpA <= 0 || hpB <= 0; b.classList.toggle('on', ysOn > 0 && !ended); b.innerHTML = ysOn > 0 && !ended ? `⏳ 御時術・剩 ${ysOn} 回合` : `⏳ 御時術 ×${ysLeft}`; };
    const ysEnd = () => {   // 效果結束：沙漏碎掉
      const a = document.querySelector('.g-battle .g-arena'); if (!a) return; a.classList.remove('g-slow');
      const g = document.createElement('div'); g.className = 'g-ysbreak'; g.textContent = '⌛'; a.appendChild(g); setTimeout(() => g.remove(), 1000);
      for (let k = 0; k < 10; k++) { const sh = document.createElement('i'); sh.className = 'g-shard'; const an = k / 10 * Math.PI * 2; sh.style.setProperty('--dx', Math.round(Math.cos(an) * 90) + 'px'); sh.style.setProperty('--dy', Math.round(Math.sin(an) * 70) + 'px'); a.appendChild(sh); setTimeout(() => sh.remove(), 1300); }
    };
    const cast = () => {
      if (ended || !yc || ysLeft <= 0 || ysOn > 0 || hpA <= 0 || hpB <= 0 || i >= hits.length) return;
      const fr = yc.fr && ysFirst; ysLeft--; ysUsed++; ysFirst = false; ysOn = yc.q;
      ysMult *= 1 + yc.s * yc.q / 8; if (fr) { frz = 1; ysMult *= 1.125; }
      needRe = true;
      { const a = document.querySelector('.g-battle .g-arena'); a.classList.add('g-slow'); const bu = document.createElement('div'); bu.className = 'g-ysburst'; bu.innerHTML = '<i></i><i></i><i></i><b>⌛</b>'; a.appendChild(bu); setTimeout(() => bu.remove(), 1500); } buySound();   // 施放瞬間：金色時間波紋擴散＋沙漏
      $('#gLog').textContent = `⏳ ${yc.name}！${foe.name}的動作慢了 ${Math.round(yc.s * 100)}%（接下來 ${yc.q} 回合）${fr ? '，還被定住 1 回合！' : ''}`;
      ysBtn();
    };
    const lines = { a: ['你揮出一擊！', '你使出旋風斬！', '你跳起來重擊！', '你看準空檔出手！'], b: [`${foe.name}反擊！`, `${foe.name}衝過來了！`, `${foe.name}用力一揮！`, `${foe.name}發動猛攻！`] };
    const show = () => {
      $('#hpA').style.width = Math.max(0, hpA) + '%';
      $('#hpB').style.width = Math.max(0, hpB) + '%';
    };
    const step = () => {
      if (ended) return;
      if (needRe) replan();
      if (i >= hits.length) return end();
      const h = hits[i++];
      if (h.frz) {   // 定住：魔王變灰、完全靜止，頭上一個停住的時鐘；結束時解凍碎冰
        const fb = $('#fB'), bz = $('#fBeast'), a = document.querySelector('.g-battle .g-arena');
        fb.classList.remove('lunge', 'hurt'); fb.classList.add('g-frz'); if (bz) bz.classList.add('g-frz');
        const ck = document.createElement('div'); ck.className = 'g-clock'; ck.innerHTML = '<svg viewBox="0 0 44 44" width="44" height="44"><circle cx="22" cy="22" r="19" fill="#f1f3f5" stroke="#495057" stroke-width="4"/><line x1="22" y1="22" x2="22" y2="9" stroke="#212529" stroke-width="3" stroke-linecap="round"/><line x1="22" y1="22" x2="31" y2="26" stroke="#212529" stroke-width="3" stroke-linecap="round"/><circle cx="22" cy="22" r="2.5" fill="#c92a2a"/></svg>'; a.appendChild(ck);
        buySound(); $('#gLog').textContent = h.t;
        setTimeout(() => {
          ck.remove(); fb.classList.remove('g-frz'); if (bz) bz.classList.remove('g-frz'); if (ended) return;
          fb.classList.add('g-thaw'); setTimeout(() => fb.classList.remove('g-thaw'), 550);
          const r0 = fb.getBoundingClientRect(), ra = a.getBoundingClientRect(), cx = r0.left - ra.left + r0.width / 2, cy = r0.top - ra.top + r0.height / 2;
          for (let k = 0; k < 12; k++) { const ic = document.createElement('i'); ic.className = 'g-ice'; ic.style.left = cx + 'px'; ic.style.top = cy + 'px'; const an = k / 12 * Math.PI * 2; ic.style.setProperty('--dx', Math.round(Math.cos(an) * 60) + 'px'); ic.style.setProperty('--dy', Math.round(Math.sin(an) * 70) + 'px'); a.appendChild(ic); setTimeout(() => ic.remove(), 800); }
        }, 1700);
        timer = setTimeout(step, 2100); return;
      }
      if (h.note) {   // 小說故事道具生效
        if (h.heal) { hpA = Math.min(100, hpA + h.heal); show(); const fx = document.createElement('div'); fx.className = 'g-dmg ona g-dmg-heal'; fx.textContent = `+${h.heal}%`; $('#gFx').appendChild(fx); setTimeout(() => fx.remove(), 900); }
        $('#fA').classList.add('g-heal'); setTimeout(() => $('#fA') && $('#fA').classList.remove('g-heal'), 1100);
        buySound(); $('#gLog').textContent = h.t;
        timer = setTimeout(step, 1500); return;
      }
      if (h.heal) {   // 紅豆丹生效
        hpA = Math.min(100, hpA + RBP_H); show(); $('#fA').classList.add('g-heal'); setTimeout(() => $('#fA') && $('#fA').classList.remove('g-heal'), 1100);
        const fx = document.createElement('div'); fx.className = 'g-dmg ona g-dmg-heal'; fx.textContent = `+${RBP_H}%`; $('#gFx').appendChild(fx); setTimeout(() => fx.remove(), 900);
        buySound(); $('#gLog').textContent = `🔴 紅豆丹生效！回了 ${RBP_H}% 的血！`;
        timer = setTimeout(step, 1300); return;
      }
      const ysHit = ysOn > 0, slowB = h.by === 'b' && ysHit, T = slowB ? 1 / (1 - yc.s) : 1;   // 御時術：對手變慢（回合＝你和對手各出手一次都算）
      const slw = el => { el.style.animationDuration = slowB ? (el.classList.contains('g-beast') ? 0.55 : 0.5) * T + 's' : ''; };   // 慢動作：魔王出手的動畫照比例放慢
      if (ysHit) { ysOn--; ysBtn(); if (!ysOn) setTimeout(() => { if (!ended) ysEnd(); }, 1000); }
      if (h.by === 'b' && h.d > 0 && foe.beast && $('#fBeast')) {
        const roll = r(), bz = $('#fBeast'), boss = $('#fB'), me2 = $('#fA');
        const one = (el, d, txt, cls) => { el.classList.remove('lunge', 'bite'); void el.offsetWidth; slw(el); el.classList.add(cls); setTimeout(() => { if (ended) return; me2.classList.remove('hurt'); void me2.offsetWidth; me2.classList.add('hurt'); hpA -= d; show(); const fx = document.createElement('div'); fx.className = 'g-dmg ona'; fx.textContent = '-' + d; $('#gFx').appendChild(fx); setTimeout(() => fx.remove(), 900); hitSound(); $('#gLog').textContent = txt + `（-${d}）`; }, Math.round(260 * T)); };
        if (roll < 0.34 && h.d >= 2) {   // 兩個連著打
          const d1 = Math.ceil(h.d * 0.55), d2 = h.d - d1;
          one(boss, d1, `${foe.name}和${foe.beast}一起出手！`, 'lunge');
          setTimeout(() => { if (!ended) one(bz, d2, `${foe.name}和${foe.beast}一起出手！`, 'bite'); }, Math.round(560 * T));
          timer = setTimeout(step, Math.round(1750 * T)); return;
        }
        if (roll < 0.67) { one(bz, h.d, `${foe.beast}撲了上來！`, 'bite'); timer = setTimeout(step, Math.round(1300 * T)); return; }
      }
      if (h.by === 'a' && zj && h.d >= 2 && r() < zj) {   // 字訣術：連擊兩次
        const fa = $('#fA'), fb = $('#fB'), d1 = Math.ceil(h.d / 2), d2 = h.d - d1;
        { const ws = zjWords(), nw = zjLv() >= 11 ? 22 : 1 + zjLv(); for (let k = 0; k < nw; k++) setTimeout(() => { const box = $('#gFx'); if (!box || ended) return; const w = document.createElement('span'); w.className = 'g-zjw'; w.textContent = ws[Math.floor(Math.random() * ws.length)]; w.style.top = (18 + Math.random() * 52) + '%'; box.appendChild(w); setTimeout(() => w.remove(), 1000); }, k * (zjLv() >= 11 ? 55 : 90)); }   // 飛字：第 N 層飛 N+1 個字，圓滿 22 個（第 10 層的兩倍）
        const hit1 = (d, n) => { fa.classList.remove('lunge'); void fa.offsetWidth; fa.classList.add('lunge'); setTimeout(() => { if (ended) return; fb.classList.remove('hurt'); void fb.offsetWidth; fb.classList.add('hurt'); hpB -= d; show(); const fx = document.createElement('div'); fx.className = 'g-dmg onb'; fx.textContent = '-' + d; $('#gFx').appendChild(fx); setTimeout(() => fx.remove(), 900); hitSound(); $('#gLog').textContent = `📜 ${zjLv() >= 11 ? '字訣術・圓滿' : '字訣術'}・連擊${n}${zjBonL(zjLv()) && n === '二' ? '・加重' : ''}！（-${d}）`; }, 260); };
        hit1(d1, '一'); setTimeout(() => { if (!ended) hit1(d2, '二'); }, 560);
        timer = setTimeout(step, 1750); return;
      }
      const atk = h.by === 'a' ? $('#fA') : $('#fB'), def = h.by === 'a' ? $('#fB') : $('#fA');
      atk.classList.remove('hit', 'lunge'); def.classList.remove('hurt'); void atk.offsetWidth;
      if (h.by === 'b') slw(atk); else slw(def); atk.classList.add('lunge');
      setTimeout(() => {
        if (ended) return;
        def.classList.add('hurt');
        if (h.by === 'a') hpB -= h.d; else hpA -= h.d;
        show();
        const fx = document.createElement('div');
        fx.className = 'g-dmg ' + (h.by === 'a' ? 'onb' : 'ona');
        fx.textContent = h.d > 0 ? '-' + h.d : '擋';
        $('#gFx').appendChild(fx);
        setTimeout(() => fx.remove(), 900);
        hitSound();
        $('#gLog').textContent = h.d > 0 ? lines[h.by][Math.floor(r() * 4)] + `（-${h.d}）${slowB ? '⏳ 動作變慢了' : ''}` : h.by === 'a' ? `${foe.name}擋開了你的攻擊！` : `你擋開了${foe.name}的攻擊！`;
      }, Math.round(260 * T));
      timer = setTimeout(step, Math.round(1300 * T));
    };
    const end = () => {
      if (ended) return;
      if (needRe) replan();
      ended = true; clearTimeout(timer); ysBtn(); { const ga = document.querySelector('.g-battle .g-arena'); if (ga) ga.classList.remove('g-slow'); }
      hpA = win ? finLeft : 0; hpB = win ? 0 : winnerLeft; show();
      (win ? $('#fB') : $('#fA')).classList.add('down'); if (win && $('#fBeast')) $('#fBeast').classList.add('down');
      const msg = onEnd(win);
      win ? winSound() : null;
      setTimeout(() => {
        const box = document.createElement('div');
        box.className = 'g-over ' + (win ? 'win' : 'lose');
        box.innerHTML = `<h2>${win ? '🏆 勝利！' : '💫 這次輸了'}</h2><p>${esc(msg)}</p>
          <p class="muted small">你的戰力 ${fmt(Math.round(pa * ysMult))}　對手戰力 ${fmt(pb)}</p>${ysUsed ? `<p class="muted small">⏳ 這場施放了 ${ysUsed} 次${yc.name}</p>` : ''}${pot || teaUsed || (mine && me.fire) ? `<p class="muted small">🎒 ${[pot && '🔴 紅豆丹', teaUsed && '🍃 葉療茶', mine && me.fire && '🔥 火種'].filter(Boolean).join('、')} 已收回背包</p>` : ''}${notes.some(n => n.end) ? '<p class="muted small">🌑 河靈石讓你穩住了運氣</p>' : ''}
          <div class="row" style="justify-content:center"><button class="btn primary" id="gOk">好</button></div>`;
        $('.g-battle').appendChild(box);
        hud();
        $('#gOk').onclick = after;
      }, 500);
    };
    $('#gSkip').onclick = end;
    if (yc) { $('#gYs').onclick = cast; ysBtn(); }
    setTimeout(step, 700);
  }

  /* ---------------- 開場劇情 ---------------- */
  // 劇情配音：用裝置內建的中文語音（iPhone 是「美佳」），旁白、高手、你各用不同的音調
  function speak(text, who, tok, cur) {
    return new Promise(res => {
      if (!window.speechSynthesis || tok !== cur()) return res();
      const t = text.replace(/[「」…—]/g, ' ').replace(/PK/g, 'P K');
      const u = new SpeechSynthesisUtterance(t);
      const v = Speech.zhVoice;
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'zh-TW';
      u.pitch = who === 'boss' ? 0.4 : who === 'hero' ? 1.5 : 1;
      u.rate = (who === 'boss' ? 0.85 : who === 'hero' ? 1.15 : 1) * 2;   // 開場劇情用兩倍速
      let fin = false;
      const done = () => { if (!fin) { fin = true; clearTimeout(tm); res(); } };
      u.onend = done; u.onerror = done;
      const tm = setTimeout(done, 1000 + t.length * 150);
      speechSynthesis.speak(u);
    });
  }
  function showIntro(done) {
    const hero = {}, boss = BOSS.eq;
    const B = BOSS.name;
    // 每一幕：畫面動作 a、音效 fx、台詞 lines（自動唸完自動下一幕）
    const scenes = [
      { a: 'calm', fx: 'wind', lines: [['n', '山谷裡的村子，最近怪怪的：河水變灰，大人越來越沒力氣。']] },   // 2026-12-20 使用者：開場帶出主線「有人在偷天地的氣」
      { a: 'flash', fx: 'thunder', lines: [['n', '那天夜裡，轟隆一聲，天空裂開一道紫光……']] },
      { a: 'land', fx: 'land', lines: [['n', '一個扛著重錘的高手從天而降。'], ['boss', `我是${B}！山谷的氣，現在歸我們了！`]] },
      { a: 'smash', fx: 'smash', lines: [['n', '咚！他一錘就把你打飛。']] },
      { a: 'taunt', fx: '', lines: [['boss', '想把氣搶回去？就憑你？']] },
      { a: 'shout', fx: 'jump', lines: [['hero', '我一定會變強，把氣搶回來！']] },
      { a: 'leave', fx: 'fly', lines: [['boss', '哈哈，聽說真正的力量藏在英文單字裡。等你夠強，再上山來找我！']] },
      { end: true },
    ];
    let k = 0, tok = 0;
    const cur = () => tok;
    const stop = () => { tok++; try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } };
    const go = n => { stop(); k = n; draw(); };
    const draw = () => {
      const s = scenes[k];
      if (s.end) {
        screen(`<div class="card center stack g-intro-end">
          <h2 style="margin:0">⚔️ 你的冒險開始了！</h2>
          <div class="g-rules">
            <div>📖 每組 10 個單字，從①閃卡開始，做完⑤就能領獎勵</div>
            <div>💰 第一次就答對：<b>+500</b>；答錯後訂正答對：<b>+200</b></div>
            <div>🛡️ 用金幣在「裝備商店」買裝備，打扮你的角色</div>
            <div>🐠 在「靈魚池商店」買魚、飼料和裝飾，佈置自己的靈魚池</div>
            <div>🍤 魚每天會餓，記得每天練完單字去餵魚！</div>
          </div>
          <button class="btn primary big" id="gStart">開始冒險 →</button>
        </div>`, { home: false });
        $('#gStart').onclick = () => { G.intro = true; save(true); done(); };
        return;
      }
      const my = ++tok;
      const who = { n: '', boss: `<b class="g-who boss">${B}</b>`, hero: '<b class="g-who hero">你</b>' };
      screen(`<div class="g-story a-${s.a}">
        <div class="g-arena story">
          <div class="g-sky"></div>
          <div class="g-f a ${s.a === 'smash' ? 'flyaway' : ''} ${['taunt', 'leave'].includes(s.a) ? 'down' : ''}" id="sHero">${avatar(hero, G.look, 5)}</div>
          ${s.a === 'calm' ? '' : `<div class="g-f b ${s.a === 'land' ? 'drop' : ''} ${s.a === 'leave' ? 'flyup' : ''} ${s.a === 'smash' ? 'lunge' : ''}" ${s.a === 'flash' ? 'style="opacity:0"' : ''}><div class="flip">${avatar(boss, { skin: 1, shirt: 4, hair: 1 }, 5, { star: true })}</div></div>`}
          ${s.a === 'flash' ? '<div class="g-flash"></div>' : ''}
          ${s.a === 'smash' ? '<div class="g-boom">咚！</div>' : ''}
          <div class="g-ground"></div>
        </div>
        <div class="g-say" id="sSay"></div>
        <div class="g-dots">${scenes.slice(0, -1).map((_, i) => `<i class="${i < k ? 'done' : i === k ? 'on' : ''}"></i>`).join('')}</div>
        <div class="row" style="justify-content:space-between"><button class="btn ghost" id="sSkip">跳過劇情 ⏭</button><button class="btn ghost" id="sNext">下一幕 →</button></div>
      </div>`, { home: false });
      $('#sNext').onclick = () => go(k + 1);
      $('#sSkip').onclick = () => go(scenes.length - 1);
      setKeys(e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(k + 1); } });
      (async () => {
        sfx(s.fx);
        await sleep(s.a === 'land' || s.a === 'flash' ? 450 : 200);
        for (const [w, t] of s.lines) {
          if (my !== tok) return;
          const el = $('#sSay');
          if (el) el.innerHTML += `<div>${who[w]}${w === 'n' ? '' : '：'}${esc(w === 'n' ? t : '「' + t + '」')}</div>`;
          const t0 = Date.now();
          await speak(t, w === 'n' ? 'n' : w, my, cur);
          // 沒有語音（或唸太快）時，也讓字幕至少停留一段時間
          const min = 450 + t.length * 70 - (Date.now() - t0);
          if (min > 0) await sleep(min);
          await sleep(120);
        }
        await sleep(450);
        if (my === tok) go(k + 1);
      })();
    };
    draw();
  }

  /* ---------------- 設定 ---------------- */
  function settingsHtml() {
    return `<div class="setting"><label>遊戲模式</label><div class="row"><label><input type="checkbox" id="gOn" ${G.on ? 'checked' : ''}> 答題賺金幣、買裝備、PvP（關掉就只剩單純背單字）</label><button class="btn" id="gIntro">重看開場劇情</button></div></div>`;
  }
  function bindSettings(back) {
    $('#gOn').onchange = e => { G.on = e.target.checked; save(true); hud(); };
    $('#gIntro').onclick = () => showIntro(back);
  }

  /* ---------------- 音效（Web Audio 合成，不需要音檔） ---------------- */
  const tone = (seq, type = 'square', vol = 0.08) => {
    try {
      _ac = _ac || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = _ac.currentTime;
      seq.forEach(([f, at, dur]) => {
        const o = _ac.createOscillator(), g = _ac.createGain();
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(vol, t0 + at + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + at + dur);
        o.connect(g).connect(_ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
      });
    } catch (e) { /* ignore */ }
  };
  const coinSound = big => tone(big ? [[988, 0.25, 0.08], [1319, 0.33, 0.25]] : [[880, 0.25, 0.12]], 'square', 0.05);
  const buySound = () => tone([[523, 0, 0.1], [659, 0.08, 0.1], [784, 0.16, 0.1], [1047, 0.24, 0.3]], 'square', 0.06);
  const hitSound = () => tone([[140, 0, 0.12], [90, 0.04, 0.15]], 'sawtooth', 0.09);
  // 雜訊音效（雷聲、爆炸、風聲）
  const noise = (dur, vol, freq, at = 0) => {
    try {
      _ac = _ac || new (window.AudioContext || window.webkitAudioContext)();
      const n = Math.floor(_ac.sampleRate * dur), buf = _ac.createBuffer(1, n, _ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
      const src = _ac.createBufferSource(), f = _ac.createBiquadFilter(), g = _ac.createGain();
      src.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
      src.connect(f).connect(g).connect(_ac.destination); src.start(_ac.currentTime + at);
    } catch (e) { /* ignore */ }
  };
  const sfx = k => {
    if (k === 'wind') noise(2.2, 0.12, 500);
    else if (k === 'thunder') { noise(0.25, 0.5, 4000); noise(2.2, 0.6, 300, 0.15); }
    else if (k === 'land') { tone([[700, 0, 0.6], [200, 0.1, 0.5]], 'sine', 0.06); noise(0.6, 0.6, 250, 0.75); }
    else if (k === 'smash') { noise(0.8, 0.8, 600); tone([[90, 0, 0.4], [60, 0.05, 0.5]], 'square', 0.12); tone([[600, 0.4, 0.3], [900, 0.5, 0.4]], 'sine', 0.05); }
    else if (k === 'jump') tone([[300, 0, 0.1], [500, 0.08, 0.1], [700, 0.16, 0.15]], 'square', 0.05);
    else if (k === 'fly') { noise(1.4, 0.2, 1200); tone([[400, 0, 0.3], [800, 0.3, 0.3], [1200, 0.6, 0.5]], 'triangle', 0.05); }
  };
  const winSound = () => tone([[523, 0, 0.15], [659, 0.15, 0.15], [784, 0.3, 0.15], [1047, 0.45, 0.5]], 'square', 0.07);

  load();
  founder();
  // 在其他網站（單字術-影音互動）賺的金幣：同步下來的「jhvocab-game:coinx」總數比上次算過的多，就把差的加進來
  function credit() {
    try { zjSync(); } catch (e) { /* */ }
    try { qxSync(); } catch (e) { /* */ }
    try {   // 小說故事道具：單字術存檔 novelqd 裡有那一課答完 → 送（每個版本各一次）
      const cr = JSON.parse(localStorage.getItem('jhvocab-game:cnnread') || 'null') || {}, qd = { ...cr.nvrd, ...cr.animd, ...cr.novelqd };   // SM1：短文 animd、沒有測驗的小說 nvrd 也算
      G.it = G.it || {}; G.itg = G.itg || {}; let got = 0;
      // 2026-12-20 使用者「以後特殊小說送的道具都這樣」：每個版本那一課第一次答完，各送一份完整的（G.itc 記哪一章送過了）
      G.itc = G.itc || {};
      for (const t of NIT) {
        const chs = Object.keys(qd).filter(c => NIT_OF(c) === t.k).sort((a, b) => String(qd[a]).localeCompare(String(qd[b])));
        if (G.itg[t.k] && !G.itc['m:' + t.k]) { if (chs[0]) G.itc[t.k + ':' + chs[0]] = 1; G.itc['m:' + t.k] = 1; got = 1; }   // 以前（任一版本送一次）已經送過的：算最早答完那一章的
        for (const c of chs) if (!G.itc[t.k + ':' + c]) { G.itc[t.k + ':' + c] = 1; G.itg[t.k] = 1; G.it[t.k] = (G.it[t.k] || 0) + (t.n0 || 1); got = 1; }
      }
      if (got) save(true);
    } catch (e) { /* */ }
    let x = null;
    try { x = JSON.parse(localStorage.getItem('jhvocab-game:coinx') || 'null'); } catch (e) { x = null; }
    if (!x || !x.d) return;
    let tot = 0;
    for (const days of Object.values(x.d)) for (const n of Object.values(days || {})) tot += +n || 0;
    const add = tot - (G.ext || 0);
    if (add > 0) { G.ext = tot; G.coins += add; G.earned += add; }
    // 單字術賺的天機寶鼎次數、在單字術拉到的獎品（2026-12-15 使用者）：{ s: { 裝置: { n 送的, u 用掉, ss 特級送的, su 用掉, pz [獎品] } } }
    for (const [dev, o] of Object.entries(x.s || {})) {
      if (!o) continue;
      G.spx = G.spx || {}; G.sspx = G.sspx || {}; G.pzx = G.pzx || {};
      const net = (o.n || 0) - (o.u || 0), snet = (o.ss || 0) - (o.su || 0);
      G.spins = Math.max(0, (G.spins || 0) + net - (G.spx[dev] || 0)); G.spx[dev] = net;
      G.lsx = G.lsx || {}; const lsa = (o.ls || 0) - (G.lsx[dev] || 0); if (lsa > 0) { G.ls = (G.ls || 0) + lsa; G.lsx[dev] = o.ls; }   // 單字術連對掉的下品靈石
      // 2026-12-20：以前同步會把 rb/xf/zf/kp/cg 弄丟，單字術那邊從 0 重新算；記錄的數字比現在大就對齊，之後新拿的才加得進來
      for (const [f, gx] of [['rb', 'rbx'], ['xf', 'xfx'], ['zf', 'zfx'], ['kp', 'kpx'], ['cg', 'cgx'], ['xt', 'xtx'], ['rbd', 'rbdx'], ['hg', 'hgx']]) { G[gx] = G[gx] || {}; if ((G[gx][dev] || 0) > (o[f] || 0)) G[gx][dev] = o[f] || 0; }
      G.rbx = G.rbx || {}; const rba = (o.rb || 0) - (G.rbx[dev] || 0); if (rba > 0) { G.rbp = (G.rbp || 0) + rba; G.rbx[dev] = o.rb; }   // 單字術小說送的紅豆丹
      G.xfx = G.xfx || {}; const xfa = (o.xf || 0) - (G.xfx[dev] || 0); if (xfa > 0) { G.xf = (G.xf || 0) + xfa; G.xfx[dev] = o.xf; }   // 單字術小說閱讀測驗拿到的仙界碎片
      for (const [f, gx] of [['xt', 'xtx'], ['rbd', 'rbdx']]) { G[gx] = G[gx] || {}; const n = (o[f] || 0) - (G[gx][dev] || 0); if (n > 0) { G[f] = (G[f] || 0) + n; G[gx][dev] = o[f]; } }   // 小說連對 20 題掉的玄鐵碎片、紅豆丹碎片（2026-12-20）
      G.zfx = G.zfx || {}; const zfa = (o.zf || 0) - (G.zfx[dev] || 0); if (zfa > 0) { G.zf = (G.zf || 0) + zfa; G.zfx[dev] = o.zf; }
      G.hgx = G.hgx || {}; const hga = (o.hg || 0) - (G.hgx[dev] || 0); if (hga > 0) { G.hg = (G.hg || 0) + hga; G.hgx[dev] = o.hg; }   // 光陰沙漏（單字術影片跟讀送的，2026-12-21）
      G.ysx = G.ysx || {}; const ysa = (o.ys || 0) - (G.ysx[dev] || 0); if (ysa > 0) { G.ys = (G.ys || 0) + ysa; G.ysx[dev] = o.ys; }   // 御時碎片（單字術文法送的）   // 字訣碎片（2026-12-19，用途之後再定）
      G.sspins = Math.max(0, (G.sspins || 0) + snet - (G.sspx[dev] || 0)); G.sspx[dev] = snet;
      { G.acx = G.acx || {}; const nw = [o.ac3, o.ac2, o.ac1].map(v => +v || 0).filter(v => v > (G.acx[dev] || 0)).sort((a, b) => a - b);   // 單字術練完一組的答對率（2026-12-22）
        if (nw.length) { G.accHist = [...(G.accHist || []), ...nw.map(v => (v % 1000) / 999)].slice(-5); G.acx[dev] = nw[nw.length - 1]; } }
      const pz = o.pz || [];
      // 靈魚池的獎品（飼料、魚、裝飾…）要等 fish.js 載入（Tank）才能發；以前一打開就發，Tank 還沒好 → 飼料、魚都沒進去（2026-12-18 修）
      const tankOk = typeof Tank !== 'undefined' && Tank.grantPrize;
      const isTank = k => k === 'food' || /^(fish|food|decor|color|up|gem):/.test(k);
      if (tankOk && !G.pzfix) {   // 補發：以前因為上面的問題沒進去的靈魚池獎品（每個存檔只補一次）
        for (let i = 0; i < Math.min(G.pzx[dev] || 0, pz.length); i++) if (isTank(pz[i])) { try { grant(pz[i]); } catch (e) { /* */ } }
      }
      let i = G.pzx[dev] || 0;
      for (; i < pz.length; i++) {
        if (isTank(pz[i]) && !tankOk) break;   // 先停在這裡，等 Tank 載入後再發
        try { if (!/^coin:/.test(pz[i])) grant(pz[i]); } catch (e) { /* */ }   // 金幣已經算在上面的 d 裡
      }
      G.pzx[dev] = Math.max(G.pzx[dev] || 0, i);
      G.tkx = G.tkx || {}; for (let i = G.tkx[dev] || 0; i < (o.tk || 0); i++) G.tickets.push({ g: 'ws', title: '單字術', d: (typeof today === 'function' ? today() : Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000)), id: 'ws' + dev + '-' + i });   // 單字術給的活動券
      G.tkx[dev] = Math.max(G.tkx[dev] || 0, o.tk || 0);
      { const has = new Set(G.tickets.map(t => t && t.id)); for (const k of Object.keys(o)) if (k.startsWith('t:') && o[k] && !has.has(k)) G.tickets.push({ g: 'ws', title: '單字術', acc: 1, d: (typeof today === 'function' ? today() : Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000)), id: k }); }   // TK3 只送一次的券
      G.t2x = G.t2x || {}; const t2a = (o.t2 || 0) - (G.t2x[dev] || 0); if (t2a > 0) { G.ticket2 = (G.ticket2 || 0) + t2a; G.t2x[dev] = o.t2; }   // 單字術送的特級活動券（2026-12-21）
      G.kpx = G.kpx || {}; const kpa = (o.kp || 0) - (G.kpx[dev] || 0); if (kpa > 0) { G.kp = (G.kp || 0) + kpa; G.kpx[dev] = o.kp; }   // 單字術完成今日任務送的鑰匙拼圖
      G.cgx = G.cgx || {}; const cga = (o.cg || 0) - (G.cgx[dev] || 0);   // 單字術練完的新組：算「發現寶箱」的組數（規則同 groupDone）
      if (cga > 0) { G.cgx[dev] = o.cg; xtTick(cga); for (let i = 0; i < cga; i++) if (!chf()) { G.chq = (G.chq || 0) + 1; if (G.chq >= CH_N) { G.chf = 1; G.chq = 0; } } }
    }
    if (typeof Tank !== 'undefined' && Tank.grantPrize) G.pzfix = 1;
    save(true);
  }
  credit();
  // 2026-12-20 使用者：補回同步弄丟的紅豆丹（只給這一個帳號，存檔記 rbfix1，只補一次；帳號用雜湊比對，不寫代號）
  (async () => {
    try {
      if ((G.rbfix1 && G.nfix1 && G.chfix1) || !window.Sync || !Sync.on || !Sync.id || !crypto.subtle) return;
      const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('rb-fix:' + Sync.id));
      const h = [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('');
      if (h !== '85578b9acefb779b9b4267afe5ec284ee06b295c20a6cd4a44af6689108890fd' || (G.rbfix1 && G.nfix1 && G.chfix1)) return;
      if (!G.rbfix1) { G.rbp = (G.rbp || 0) + 1; G.rbfix1 = 1; }
      // 同步弄丟的小說第 1～3 章獎勵（照現在的規則：每章 1 片鑰匙拼圖＋1 張活動券），也把這 3 章記回「答完」免得重拿
      if (!G.nfix1) {
        G.nfix1 = 1; G.kp = (G.kp || 0) + 3;
        for (let i = 0; i < 3; i++) G.tickets.push({ g: 'ws', title: '單字術', d: (typeof today === 'function' ? today() : Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000)), id: 'nfix1-' + i });
        try { const K = 'jhvocab-game:cnnread', cr = JSON.parse(localStorage.getItem(K) || '{}'); cr.novelqd = cr.novelqd || {}; ['kangxuan_7a_l01', 'kangxuan_7a_l02', 'kangxuan_7a_l03'].forEach(c => { if (!cr.novelqd[c]) cr.novelqd[c] = '2026-12-20'; }); localStorage.setItem(K, JSON.stringify(cr)); } catch (e) { /* */ }
      }
      // 小說第 1～3 章當時還不算「練完 1 組」，找寶箱的進度沒算到：直接補成「已經找到寶箱」（2026-12-20 使用者）
      if (!G.chfix1) { G.chfix1 = 1; if (!G.chf) { G.chf = 1; G.chq = 0; } }
      save(true); hud(); toast('🎁 補回小說前 3 章的進度：找到寶箱了！', 3600);
    } catch (e) { /* */ }
  })();
  // 練習畫面右邊的寶箱進度（2026-12-18 使用者）：還沒發現＝練了幾組／3；發現了＝鑰匙拼圖幾片／4
  // 補送（2026-12-18 使用者）：帳號代號的雜湊對上就送一次（不放代號本身）；記在 G.gifts，同一份只送一次
  const GIFTS = [{ h: 'f7db048806ae9540eb2b', k: 'g1218a', fish: ['jelly', 1, 3], ls: 20, msg: '補送給你：藍色水母（大魚）和 2 顆中品靈石' },
    { h: 'ae0b4c7eaa795722ff5e', k: 'g1219puf', fish: ['puffer', 1, 0], msg: '補送給你：粉紅河豚（小小魚），之前買了卻沒進靈魚池' }];   // 2026-12-19 使用者
  async function claimGifts() {
    let id = ''; try { id = (JSON.parse(localStorage.getItem('jhvocab-sync') || '{}') || {}).id || ''; } catch (e) { /* */ }
    if (!id || !(window.crypto && crypto.subtle)) return;
    const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gift:' + id)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 20);
    for (const g of GIFTS) {
      if (g.h !== h) continue;
      G.gifts = G.gifts || [];
      if (G.gifts.includes(g.k)) continue;
      G.gifts.push(g.k);
      if (g.ls) G.ls = (G.ls || 0) + g.ls;
      save(true);
      if (g.fish && typeof Tank !== 'undefined' && Tank.giftFish) Tank.giftFish(...g.fish);
      try { alert('🎁 ' + g.msg + '！已經放進你的靈魚池和靈石袋。'); } catch (e) { /* */ }
    }
  }
  setTimeout(() => claimGifts().catch(() => {}), 6000);
  setInterval(() => claimGifts().catch(() => {}), 60000);   // 剛登入、雲端存檔剛載入完也會送到
  const chestProg = () => (G.on ? { found: !!chf(), n: G.chq || 0, need: CH_N, kp: (G.kp || 0) % KP, kpn: KP, keys: keys() } : null);
  /* 學習地圖整課第一次走完（2026-12-21 使用者「送直接開一個寶箱」「走到的時候螢幕說 找到寶箱，已開啟 裡面有...」）：
     不用鑰匙、不影響原本的寶箱，照一般寶箱的掉落（一般品 1 樣＋高級品 1 樣）直接發；回傳裡面有什麼（給 cnnread.js 的完成畫面） */
  function lmChest() {
    if (!G.on) return null;
    const key = chestPick(), [k, v] = key.split(':'), got = [];
    if (key === 'food' && typeof Tank !== 'undefined' && Tank.grantPrize) got.push('🍤 ' + Tank.grantPrize('food').n);
    else if (key === 'food') { addCoins(1000); got.push('💰 1,000 金幣'); }
    else if (k === 'ls' && !LSN[+v]) { G.ls = (G.ls || 0) + (+v); got.push(`💎 ${v} 顆下品靈石`); }
    else { const gr = grant(key); got.push((k === 'coin' ? '💰 ' : k === 'ls' ? '💎 ' : '') + gr.n); }
    let r = Math.random(), hk = r < 0.5 ? 'xt' : r < 0.7 ? 'xf' : r < 0.9 ? 'zf' : 'rbd';   // 高級品：和寶箱一樣
    if (hk === 'xt' && G.lu) { hk = 'xf'; G.xt = (G.xt || 0) + 1; got.push('⛏️ 1 片玄鐵碎片'); }   // KEEPDUP20261226
    G[hk] = (G[hk] || 0) + 1;
    got.push({ xt: '⛏️ 1 片玄鐵碎片', xf: '✨ 1 片仙界碎片', zf: '📜 1 片字訣碎片', rbd: '🔴 1 片紅豆丹碎片' }[hk]);
    save(true); hud();
    return { got };
  }
  return { qxTk, addDup, bdMe, lmChest, qxSeal, qxLv, zjSync, sxLv, chestProg, heroStats: () => stats(G.eq), heroPic: scale => avatar(G.eq, G.look, scale), giveSpin, addSup: () => { if (!G.on) return; G.sspins = (G.sspins || 0) + 1; save(true); hud(); }, groupDone, credit, showDup, showChest, showSpin, dailyPiece, sspins: () => (G.on ? G.sspins || 0 : 0), spins: () => (G.on ? G.spins || 0 : 0), showMine, coins: () => G.coins, tickets: () => (G.tickets || []).filter(t => !t.u).length, useTicket: () => { const t = (G.tickets || []).find(x => !x.u); if (!t) return false; t.u = today(); save(true); hud(); return true; }, tickets2: () => G.ticket2 || 0, useTicket2: () => { if (!(G.ticket2 > 0)) return false; G.ticket2--; save(true); hud(); return true; },   /* 特級活動券（2026-12-21 使用者：音樂會要用特級活動券；每天累計第 3 組（要有複習）送；存 G.ticket2 張數） */ earn, spend, pay, canPay, lack, addLs, ls: () => G.ls || 0, showExchange, streak, streakOff, realmReward, addCoins: n => { G.coins += n; save(true); hud(); }, addYs: () => { if (!G.on) return; G.ys = (G.ys || 0) + 1; save(true); hud(); }, addGem: () => { if (!G.on || typeof Tank === 'undefined' || !Tank.addGem) return ''; const k = pickGem().split(':')[1]; Tank.addGem(k, 1); save(true); hud(); return GEMS[k][0] + ' ×1'; },   /* catch1223 接答案連對 5 題：1 顆魚缸寶石 */ addHg: () => { if (!G.on) return; G.hg = (G.hg || 0) + 1; save(true); hud(); }, hgLeft: () => hgLeft(), useHg: () => { if (hgLeft() <= 0) return false; G.hgu = (G.hgu || 0) + 1; save(true); hud(); return true; },   /* 光陰沙：靈魚池撒一份（2026-12-21） */   /* 御時碎片：文法每一招時態第一次練熟送 1 片，目前沒作用（2026-12-20 使用者） */ addTk: () => { if (!G.on) return; G.tickets.push({ g: 'gram', title: '文法', acc: 1, spell: 1, d: today(), id: 'gr' + Date.now().toString(36) }); save(true); hud(); },   /* addTk：文法每招第一次練完送 1 張活動券（2026-12-20 使用者「獎勵比照單字組」） */ shopSwitch, bindShopSwitch, choiceHtml, on, dock, load, save, answer, finish, resultHtml, bindResult, homeHtml, bindHome, hud, showIntro, needIntro: () => G.on && !G.intro, settingsHtml, bindSettings, showShop, showChar, showArena, showSpin,
    _gift: { G: () => G, same, save, hud, grant, putBack, refine, prizeOf, ITEM, buySound, shopSwitch, bindShopSwitch, screen: (h, o) => screen(h, o), toast: (m, ms) => toast(m, ms) },   // 送禮物（gift.js）用
    _pvp: { G: () => G, same, save, hud, addCoins, bdMe, bdSnap, bdLedger, bdLeft, tkLeft, today: () => today(), avatar, showChar, ITEM, screen: (h, o) => screen(h, o), toast: (m, ms) => toast(m, ms) },   // 互動對戰 pvp.js 用
    _mk: { G: () => G, save, hud, grant, putBack, prizeOf, ITEM, RTIER, refName, buySound, toast: (m, ms) => toast(m, ms) },   // 拍賣區 market.js 用
    _dbg: { G: () => G, gearPool, power, gearPower, loadout, opponent, ITEMS, ITEM, stats, set: g => { G = g; } } };
})();
