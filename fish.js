'use strict';
/* 單字王 冒險版 — 我的魚缸（原創 SVG 圖、CSS 動畫）
   用練單字賺的金幣買魚、飼料、裝飾、魚缸升級。每條魚有生命條：每過一天少 1/4，沒血了就躺在缸底，餵飽了就會起來游。 */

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
  // 成長：0 小小魚 → 1 小魚 → 2 中魚 → 3 大魚；有 3 天餵過、而且中間沒讓牠餓到躺平，就長大一級；餓到躺平就重新算（不會變小）
  const STAGES = ['小小魚', '小魚', '中魚', '大魚'];
  const SCALE = [0.5, 0.65, 0.82, 1];
  const GROW_DAYS = 3;
  // 進化：長成大魚後，再餵飽 10 天、30 天各變身一次
  const EVO = {
    gold: ['皇家金魚', '黃金龍魚'], clown: ['小丑魚隊長', '彩帶小丑魚王'], angel: ['皇冠神仙魚', '天使神仙魚王'], tang: ['閃電倒吊', '忍者倒吊'],
    puffer: ['刺刺河豚', '河豚大王'], jelly: ['月光水母', '極光水母'], shark: ['大白鯊', '巨齒鯊'], rainbow: ['流星彩虹魚', '宇宙彩虹魚'],
  };
  const EVO_DAYS = [10, 30];
  const EVO_SCALE = [1, 1.15, 1.3];
  // 寶石：大魚每天餵飽後掉 1 顆（進化後 2、3 顆），可以換金幣
  const GEM = {
    gold: ['金幣石', 1000], clown: ['珊瑚石', 2500], angel: ['月光石', 4000], tang: ['藍寶石', 5000],
    puffer: ['琥珀', 6000], jelly: ['紫水晶', 7500], shark: ['黑曜石', 15000], rainbow: ['彩虹石', 25000],
  };
  const ABIL = {
    gold: '吐出小金幣', clown: '叫同伴一起游', angel: '轉圈圈', tang: '忍者瞬間移動',
    puffer: '突然膨脹', jelly: '在夜光魚缸裡一直發光', shark: '其他魚會趕快讓路', rainbow: '灑出彩虹星星',
  };
  const MAX_GEMS_FLOOR = 20;
  function gemSvg(sp, w = 22) {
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
  const UPGRADES = [{ id: 'bubbles', n: '泡泡機（缸裡一直冒泡泡）', p: 400000 }, { id: 'light', n: '魚缸燈光（會照下光線）', p: 300000 }];

  const DEF = () => ({ v: 1, fish: [], decor: [], food: 0, color: 'sea', colors: ['sea'], up: [], seq: 0 });
  let T = DEF();
  try { const raw = JSON.parse(localStorage.getItem(KEY) || 'null'); if (raw && raw.v) T = { ...DEF(), ...raw }; } catch (e) { /* ignore */ }
  if (!T.decor.includes('weed')) T.decor.unshift('weed'); // 每個魚缸都送一棵水草
  // 舊資料：用「上次餵的日子」換算成時間（餓的速度改成每小時一點點）
  { const d = new Date(), td = Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5);   // 跟 app.js 的 today() 一樣
    T.fish.forEach(f => { if (f.ft == null) f.ft = Date.now() - Math.max(0, td - (f.fed == null ? td : f.fed)) * 864e5; }); }
  T.fish.forEach(f => { if (f.g == null) f.g = 3; if (!f.col) f.col = [SP[f.sp].c, SP[f.sp].c2]; if (f.st == null) f.st = 0; if (f.e == null) f.e = 0; if (f.ad == null) f.ad = 0; });
  T.dpos = T.dpos || {};
  T.gems = T.gems || {}; T.gemAll = T.gemAll || {}; T.floor = T.floor || []; T.gseq = T.gseq || 0;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(T)); } catch (e) { /* ignore */ } };
  const fmt = n => Math.round(n).toLocaleString('en-US');

  // 飽足度：剛餵飽是 1，每小時少一點，大約 2 天（48 小時）餓到 0
  const EMPTY_H = 48;
  const full = f => Math.max(0, Math.min(1, 1 - (Date.now() - (f.ft || 0)) / (EMPTY_H * 36e5)));
  const hp = f => full(f) > 0 ? full(f) : 0;               // 0 = 餓到躺在缸底
  const hungry = () => T.fish.filter(f => full(f) < 0.5).length;   // 首頁顯示「幾條餓了」
  const canEat = () => T.fish.some(f => full(f) < 0.95);        // 不是全飽就可以餵
  const count = () => T.fish.length;

  /* ---------------- 魚的圖（原創 SVG，朝右） ---------------- */
  function fishSvg(sp, w = 70, col) {
    const s = col ? { ...SP[sp], c: col[0], c2: col[1] } : SP[sp];
    const h = Math.round(w * 0.62);
    let body;
    if (sp === 'jelly') {
      body = `<path d="M15 26 Q35 -4 55 26 Z" fill="${s.c}" opacity=".85"/><path d="M15 26 Q35 20 55 26" fill="${s.c2}"/>
        ${[20, 28, 36, 44, 50].map((x, i) => `<path d="M${x} 27 q${i % 2 ? 4 : -4} 8 0 16" stroke="${s.c}" stroke-width="2.5" fill="none" class="tent"/>`).join('')}
        <circle cx="29" cy="17" r="2.6" fill="#2b2b2b"/><circle cx="41" cy="17" r="2.6" fill="#2b2b2b"/><path d="M32 22 q3 3 6 0" stroke="#2b2b2b" stroke-width="1.6" fill="none"/>`;
    } else if (sp === 'puffer') {
      body = `<path d="M8 22 L0 12 L0 32 Z" fill="${s.c2}"/><circle cx="34" cy="22" r="20" fill="${s.c}"/>
        ${[[20, 6], [34, 2], [48, 6], [54, 18], [52, 32], [40, 41], [26, 41], [16, 34]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="${s.c2}"/>`).join('')}
        <ellipse cx="36" cy="30" rx="12" ry="7" fill="#fff6d6"/><circle cx="44" cy="17" r="4.5" fill="#fff"/><circle cx="45" cy="17" r="2.5" fill="#222"/><path d="M50 26 q3 2 0 4" stroke="#222" stroke-width="1.6" fill="none"/>`;
    } else if (sp === 'angel') {
      body = `<path d="M14 22 L2 10 L2 34 Z" fill="${s.c}"/><path d="M30 2 L20 22 L30 42 L56 22 Z" fill="${s.c}"/>
        <path d="M30 2 L36 -2 L40 12 Z M30 42 L36 46 L40 32 Z" fill="${s.c}"/>
        <path d="M30 6 L30 38 M38 10 L38 34" stroke="${s.c2}" stroke-width="3"/><circle cx="47" cy="19" r="3.2" fill="#fff"/><circle cx="48" cy="19" r="1.8" fill="#222"/>`;
    } else if (sp === 'shark') {
      body = `<path d="M12 22 L0 6 L4 22 L0 36 Z" fill="${s.c}"/><path d="M10 22 Q30 4 62 20 Q50 34 10 24 Z" fill="${s.c}"/><path d="M14 24 Q36 34 60 22 Q46 32 14 25 Z" fill="${s.c2}"/>
        <path d="M30 10 L36 -2 L42 12 Z" fill="${s.c}"/><circle cx="50" cy="17" r="2.8" fill="#222"/><path d="M52 24 q-4 3 -8 0" stroke="#222" stroke-width="1.4" fill="none"/><ellipse cx="46" cy="22" rx="2.5" ry="1.5" fill="#ffb3c1"/>`;
    } else {
      const stripes = sp === 'clown' ? `<path d="M24 8 q-4 14 0 28 M40 6 q-4 16 0 32" stroke="${s.c2}" stroke-width="5" fill="none"/>`
        : sp === 'tang' ? `<path d="M18 16 Q32 6 50 16 Q36 22 18 16 Z" fill="#1b2a52"/><path d="M4 12 L14 22 L4 32 Z" fill="${s.c2}"/>`
        : sp === 'rainbow' ? `<path d="M16 14 Q34 6 52 14" stroke="#ffe066" stroke-width="4" fill="none"/><path d="M14 22 Q34 16 56 22" stroke="#7bdff2" stroke-width="4" fill="none"/><path d="M16 30 Q34 28 52 30" stroke="#b5e48c" stroke-width="4" fill="none"/>`
        : `<path d="M30 4 Q38 -2 44 8" fill="${s.c2}"/>`;
      body = `<path d="M14 22 L0 8 L4 22 L0 36 Z" fill="${sp === 'tang' ? s.c2 : s.c}"/><ellipse cx="34" cy="22" rx="24" ry="16" fill="${s.c}"/>${stripes}
        <path d="M30 34 q6 8 12 0" fill="${s.c}" opacity=".8"/><circle cx="48" cy="18" r="4" fill="#fff"/><circle cx="49" cy="18" r="2.3" fill="#222"/><path d="M54 25 q-3 2 -6 0" stroke="#222" stroke-width="1.5" fill="none"/>`;
    }
    return `<svg viewBox="0 -4 64 52" width="${w}" height="${h}" aria-hidden="true">${body}</svg>`;
  }
  // 裝飾的圖
  function decorSvg(id, w = 70) {
    const art = {
      weed: `<path d="M18 60 q-8 -20 2 -34 q8 -12 0 -24" stroke="#2f9e44" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M30 60 q8 -18 -2 -30 q-6 -10 4 -22" stroke="#40c057" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M42 60 q-6 -14 4 -26" stroke="#2b8a3e" stroke-width="5" fill="none" stroke-linecap="round"/>`,
      shell: `<path d="M12 58 Q30 18 48 58 Z" fill="#ffc8dd"/><path d="M30 58 L30 30 M20 58 L26 34 M40 58 L34 34" stroke="#f497b6" stroke-width="2.5"/>`,
      coral: `<path d="M30 60 L30 30 M30 42 L18 30 L16 18 M30 36 L42 24 L44 12 M18 30 L10 26 M42 24 L50 22" stroke="#ff6b6b" stroke-width="6" fill="none" stroke-linecap="round"/>`,
      diver: `<circle cx="30" cy="22" r="12" fill="#ffd43b" stroke="#adb5bd" stroke-width="3"/><circle cx="30" cy="22" r="7" fill="#a5d8ff"/><rect x="20" y="34" width="20" height="20" rx="4" fill="#ffd43b"/><rect x="22" y="54" width="6" height="6" fill="#495057"/><rect x="32" y="54" width="6" height="6" fill="#495057"/>`,
      castle: `<rect x="10" y="26" width="40" height="34" fill="#adb5bd"/><rect x="6" y="14" width="12" height="46" fill="#ced4da"/><rect x="42" y="14" width="12" height="46" fill="#ced4da"/><path d="M6 14 v-6 h4 v4 h4 v-4 h4 v6 Z M42 14 v-6 h4 v4 h4 v-4 h4 v6 Z" fill="#ced4da"/><path d="M24 60 v-14 a6 6 0 0 1 12 0 v14 Z" fill="#495057"/><path d="M48 8 v-8 l8 3 l-8 3" fill="#ff6b6b"/>`,
      chest: `<rect x="10" y="32" width="40" height="26" rx="3" fill="#a0522d"/><path d="M10 32 Q30 14 50 32 Z" fill="#c26a3a" class="lid"/><rect x="10" y="40" width="40" height="4" fill="#ffd43b"/><rect x="27" y="38" width="6" height="9" fill="#ffd43b"/>`,
      ship: `<path d="M4 44 L56 40 L50 58 L10 58 Z" fill="#7f5539"/><path d="M28 40 L30 8" stroke="#6b4226" stroke-width="3"/><path d="M30 10 L46 22 L30 30 Z" fill="#e9ecef" opacity=".8"/><circle cx="18" cy="50" r="3" fill="#3d2b1f"/><circle cx="32" cy="50" r="3" fill="#3d2b1f"/>`,
    }[id];
    return `<svg viewBox="0 0 60 62" width="${w}" height="${Math.round(w * 62 / 60)}" aria-hidden="true">${art}</svg>`;
  }

  /* ---------------- 我的魚缸 ---------------- */
  let raf = 0, curBack = null;
  function show(back) {
    curBack = back;
    const col = CL[T.color] || COLORS[0];
    const fishHtml = T.fish.map((f, i) => `<div class="fk-fish ${hp(f) ? '' : 'down'} evo${f.e} ${f.sp === 'jelly' && T.color === 'night' ? 'nightglow' : ''}" data-i="${i}">
        <div class="fk-hp"><i style="width:${Math.round(full(f) * 100)}%"></i></div>
        <div class="fk-age">${f.g < 3 ? `${STAGES[f.g]} ${[0, 1, 2].map(k => k < f.st ? '●' : '○').join('')}` : f.e < 2 ? `${f.e ? '👑 ' + EVO[f.sp][0] : '成魚'} ${f.ad}/${EVO_DAYS[f.e]}` : `👑 ${EVO[f.sp][1]}`}</div>
        <div class="fk-body">${fishSvg(f.sp, Math.round((f.sp === 'shark' || f.sp === 'rainbow' ? 84 : 68) * SCALE[f.g] * EVO_SCALE[f.e]), f.col)}</div></div>`).join('');
    const gemHtml = T.floor.map(g => `<div class="fk-gem ${g.n ? 'new' : ''}" data-id="${g.id}" style="left:${g.x}%">${gemSvg(g.sp)}</div>`).join('');
    // 裝飾的位置：玩家拖過就用存下來的位置（left %、離缸底的高度 %），沒拖過就自動排開
    const decorHtml = T.decor.map((d, i) => { const p = T.dpos[d] || { x: 4 + (i * 13) % 86, y: 0 };
      return `<div class="fk-decor d-${d}" data-d="${d}" style="left:${p.x}%;bottom:calc(22px + ${p.y}%)">${decorSvg(d, d === 'ship' || d === 'castle' ? 92 : 64)}</div>`; }).join('');
    const h = hungry();
    screen(`<div class="fk-full">
      <div class="fk-tank ${T.up.includes('light') ? 'light' : ''}" id="fkTank" style="--wa:${col.a};--wb:${col.b}">
        <div class="fk-rays"></div>
        ${decorHtml}
        ${gemHtml}
        ${fishHtml}
        ${T.up.includes('bubbles') ? '<div class="fk-machine"></div>' : ''}
        <div class="fk-sand"></div>
        <div id="fkFx"></div>
        ${T.fish.length ? '' : '<div class="fk-empty">魚缸還是空的～<br>去「魚缸商店」買第一條魚吧！</div>'}
      </div>
      <div class="fk-bar">
        <button class="fk-mini" id="gBack">← 回去</button>
        <span class="fk-sp"></span>
        <button class="fk-mini ${h ? 'glow' : ''}" id="fkFeed" ${T.fish.length ? '' : 'disabled'}>🍤 餵魚 ${T.food}</button>
        <button class="fk-mini" id="fkShop">🛒 商店</button>
      </div>
    </div>`, { crumb: '我的魚缸' });
    $('#gBack').onclick = () => { stop(); back(); };
    $('#fkShop').onclick = () => { stop(); showShop(() => show(back)); };
    $('#fkFeed').onclick = () => feed();
    $$('.fk-fish').forEach(el => el.addEventListener('pointerdown', e => { e.preventDefault(); poke(+el.dataset.i, el); }));
    $$('.fk-decor').forEach(el => dragDecor(el));
    $$('.fk-gem').forEach(el => el.addEventListener('pointerdown', e => { e.stopPropagation(); pickGem(el); }));
    if (T.floor.some(g => g.n)) { T.floor.forEach(g => delete g.n); save(); }
    swim();
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  // 游泳：每條魚往隨機的目標慢慢游，到了再換下一個目標
  function swim() {
    stop();
    const tank = $('#fkTank');
    if (!tank) return;
    const W = () => tank.clientWidth, H = () => tank.clientHeight;
    const st = $$('.fk-fish', tank).map((el, i) => {
      const f = T.fish[+el.dataset.i];
      const o = { el, f, x: 20 + Math.random() * (W() - 120), y: 30 + Math.random() * (H() - 150), tx: 0, ty: 0, dir: 1, face: 1, ph: Math.random() * 6, b: el.querySelector('.fk-body'), sp: 0.5 + Math.random() * 0.6, boost: 0 };
      o.tx = o.x; o.ty = o.y;
      return o;
    });
    const pick = o => { o.tx = 10 + Math.random() * (W() - 110); o.ty = 24 + Math.random() * (H() - 140); };
    tank._fish = st;
    const tick = now => {
      if (!document.body.contains(tank)) return stop();
      for (const o of st) {
        if (!hp(o.f)) {
          // 沒血：慢慢沉到缸底躺著
          o.y += (H() - 92 - o.y) * 0.03;
          o.el.style.transform = `translate(${o.x}px, ${o.y}px)`;
          continue;
        }
        const dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx, dy);
        if (d < 6) pick(o);
        const v = o.sp * (o.boost > 0 ? 6 : 1) * (hp(o.f) <= 0.25 ? 0.5 : 1);
        if (o.boost > 0) o.boost--;
        o.x += dx / (d || 1) * v; o.y += dy / (d || 1) * v * 0.7;
        if (Math.abs(dx) > 2) o.dir = dx > 0 ? 1 : -1;
        // 假 3D：轉身時用 rotateY 慢慢轉過去，游的時候身體微微擺動、往上下游會抬頭低頭
        o.face += (o.dir - o.face) * 0.09;
        const tilt = (dy / (d || 1)) * 12 * o.dir + Math.sin(now / 260 + o.ph) * 2.5;
        o.el.style.transform = `translate(${o.x}px, ${o.y}px)`;
        o.b.style.transform = `rotate(${tilt.toFixed(1)}deg) perspective(500px) rotateY(${((1 - o.face) * 90).toFixed(1)}deg)`;
      }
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
    if (o) { o.dir = -o.dir; o.tx = Math.max(10, Math.min(tank.clientWidth - 110, o.x + o.dir * 160)); o.ty = o.y; }
    if (h <= 0.25) { say(x, y, '肚子好餓～'); fx(x, y, ['🍤', '❓']); blip(300); return; }
    const body = el.querySelector('.fk-body svg');
    body.classList.remove('a-puff', 'a-spin', 'a-flip', 'a-glow'); void body.offsetWidth;
    const all = tank._fish || [];
    if (s.act === 'bubble') fx(x + 20, y, ['🪙', '✨', '🪙']);
    else if (s.act === 'heart') {
      fx(x, y, ['💗', '💖', '💕']);
      if (o) all.forEach(z => { if (z !== o && z.f.sp === 'clown' && hp(z.f)) { z.tx = Math.max(10, o.x + Math.random() * 90 - 45); z.ty = Math.max(24, o.y + Math.random() * 60 - 30); z.boost = 15; } });
    }
    else if (s.act === 'spin') { body.classList.add('a-spin'); fx(x, y, ['✨']); }
    else if (s.act === 'dash') {
      fx(x, y + 10, ['💨']);
      if (o) { o.x = 10 + Math.random() * (tank.clientWidth - 120); o.y = 30 + Math.random() * (tank.clientHeight - 160); o.tx = o.x; o.ty = o.y; fx(o.x + 30, o.y + 10, ['💨', '✨']); }
    }
    else if (s.act === 'puff') { body.classList.add('a-puff'); fx(x, y, ['💥']); }
    else if (s.act === 'glow') { body.classList.add('a-glow'); fx(x, y, ['✨', '💜', '✨']); }
    else if (s.act === 'flip') {
      body.classList.add('a-flip'); fx(x, y, ['⭐', '😆']);
      if (o) all.forEach(z => { if (z !== o && hp(z.f)) { z.tx = Math.max(10, Math.min(tank.clientWidth - 110, z.x + (z.x < o.x ? -1 : 1) * 220)); z.boost = 25; } });
    }
    else if (s.act === 'sparkle') fx(x, y, ['🌈', '⭐', '✨', '🌟'], 'rb');
    blip(500 + Math.random() * 400);
  }
  function pickGem(el) {
    const id = +el.dataset.id, g = T.floor.find(z => z.id === id);
    if (!g) return;
    T.floor = T.floor.filter(z => z.id !== id);
    T.gems[g.sp] = (T.gems[g.sp] || 0) + 1;
    T.gemAll[g.sp] = (T.gemAll[g.sp] || 0) + 1; // 一輩子收集的數量（之後換神秘魚用）
    save();
    const r = el.getBoundingClientRect(), t = $('#fkTank').getBoundingClientRect();
    fx(r.left - t.left, r.top - t.top - 10, ['✨', '💎']);
    el.remove();
    tone2([[988, 0, 0.08], [1319, 0.08, 0.15]]);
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
        else pokeDecor(el);
      };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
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

  function feed() {
    if (!T.fish.length) return;
    if (T.food <= 0) {
      if (confirm('飼料吃完了！要去「魚缸商店」買飼料嗎？')) { stop(); const back = $('#gBack').onclick; showShop(() => show(() => back && back())); }
      return;
    }
    if (!canEat()) { toast('魚都吃得飽飽的，過一陣子再來餵吧！'); return; }
    T.food--;
    const t = today();
    const grown = [], evolved = [];
    let gems = 0;
    T.fish.forEach(f => {
      const alive = hp(f) > 0, wasAdult = f.g >= 3;
      if (f.ld !== t) {
        if (wasAdult) {
          f.ad = (f.ad || 0) + 1;
          if (f.e < 2 && f.ad >= EVO_DAYS[f.e]) { f.e++; evolved.push(f); }
          if (alive) for (let k = 0; k <= f.e && T.floor.length < MAX_GEMS_FLOOR; k++) { T.floor.push({ id: ++T.gseq, sp: f.sp, x: 4 + Math.random() * 88, n: 1 }); gems++; }
        }
        f.st = alive ? (f.st || 0) + 1 : 1;   // 沒有餓到躺平就算連續
        f.ld = t;
        if (f.g < 3 && f.st >= GROW_DAYS) { f.g++; f.st = 0; grown.push(f); }
        if (f.g >= 3) f.st = 0;
      }
      f.fed = t; f.ft = Date.now();
    });
    save();
    // 飼料從上面掉下來，魚游過去吃
    const tank = $('#fkTank');
    const W = tank.clientWidth;
    const cx = W * (0.3 + Math.random() * 0.4);
    fx(cx, -10, ['•', '•', '•', '•', '•', '•', '•', '•'], 'food');
    (tank._fish || []).forEach(o => { o.tx = cx - 30 + Math.random() * 40; o.ty = 40 + Math.random() * 60; o.boost = 20; });
    tone2([[660, 0, 0.1], [880, 0.1, 0.1], [1100, 0.2, 0.2]]);
    setTimeout(() => {
      // 重畫生命條，躺著的魚起來游
      $$('.fk-fish', tank).forEach(el => { el.classList.remove('down'); el.querySelectorAll('.fk-hp i').forEach(i => (i.style.width = '100%')); });
      $$('.fk-fish', tank).forEach(el => { const r = el.getBoundingClientRect(), tr = tank.getBoundingClientRect(); fx(r.left - tr.left + 30, r.top - tr.top, ['💗']); });
      const s = document.querySelector('.fk-status');
      if (s) s.innerHTML = `😊 魚都吃飽了！<span>飼料：<b>${T.food}</b> 份</span><span>魚：${T.fish.length} / ${MAX_FISH}</span>`;
      // 長大了：重畫魚缸並慶祝；沒長大也更新進度點點
      setTimeout(() => {
        if (!document.body.contains(tank) || !curBack) return;
        show(curBack);
        const happy = grown.concat(evolved);
        if (happy.length) {
          tone2([[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.3]]);
          toast(evolved.length ? `👑 ${SP[evolved[0].sp].n}進化成「${EVO[evolved[0].sp][evolved[0].e - 1]}」了！`
            : grown.length === 1 ? `🎉 ${SP[grown[0].sp].n}長大成「${STAGES[grown[0].g]}」了！` : `🎉 有 ${grown.length} 條魚長大了！`, 2500);
          const t2 = $('#fkTank');
          $$('.fk-fish', t2).forEach(el => { if (happy.includes(T.fish[+el.dataset.i])) { const o = (t2._fish || []).find(z => z.el === el); if (o) fx(o.x + 20, o.y, ['🎉', '⭐', '✨']); } });
        } else if (gems) toast(`💎 魚在缸底留下了 ${gems} 顆寶石，點一下撿起來！`, 2500);
      }, 900);
    }, 1400);
  }

  /* ---------------- 魚缸商店 ---------------- */
  function showShop(back, tab) {
    tab = tab || 'fish';
    const TABS = { fish: '🐟 魚', food: '🍤 飼料', decor: '🪸 裝飾', tank: '✨ 升級', gems: '💎 寶石' };
    let rows = '';
    const btn = (key, price, owned, label) => owned ? `<button class="btn ghost small-btn" disabled>${label || '已擁有'}</button>`
      : `<button class="btn primary small-btn" data-buy="${key}" ${Game.coins() < price ? 'disabled' : ''}>${Game.coins() < price ? `差 ${fmt(price - Game.coins())}` : '購買'}</button>`;
    if (tab === 'fish') rows = '<p class="muted small" style="margin:0 0 4px">買來的是「小小魚」，有 3 天餵過、中間沒讓牠餓到躺在缸底，就會長大一級，總共可以長 3 次喔！魚每小時都會餓一點，紅線越短代表越餓。</p>'
      + SPECIES.map(s => s.vs.map((v, vi) => { const have = T.fish.filter(f => f.sp === s.id && f.col && f.col[0] === v.c).length;
        return `<div class="g-item"><div class="g-item-pic fk-pic">${fishSvg(s.id, 46, [v.c, v.c2])}</div>
        <div class="g-item-txt"><b>${s.n}（${v.n}）</b><span class="muted">能力：${ABIL[s.id]}<br>進化：${EVO[s.id][0]} → ${EVO[s.id][1]}</span><span class="g-price">💰 ${fmt(s.p)}${have ? `　（缸裡有 ${have} 條）` : ''}</span></div>
        ${T.fish.length >= MAX_FISH ? '<button class="btn ghost small-btn" disabled>魚缸滿了</button>' : btn('fish:' + s.id + ':' + vi, s.p, false)}</div>`; }).join('')).join('');
    else if (tab === 'food') rows = `<div class="g-item"><div class="g-item-pic fk-pic" style="font-size:30px">🍤</div>
        <div class="g-item-txt"><b>${FOOD.n}</b><span class="muted">一份可以把整缸的魚餵飽一次</span><span class="g-price">💰 ${fmt(FOOD.p)}　（現在有 ${T.food} 份）</span></div>${btn('food', FOOD.p, false)}</div>`;
    else if (tab === 'decor') rows = DECOR.map(d => `<div class="g-item"><div class="g-item-pic fk-pic">${decorSvg(d.id, 40)}</div>
        <div class="g-item-txt"><b>${d.n}</b><span class="muted">放進魚缸後可以拖到喜歡的位置，點一下會動</span><span class="g-price">💰 ${fmt(d.p)}</span></div>${btn('decor:' + d.id, d.p, T.decor.includes(d.id))}</div>`).join('');
    else if (tab === 'gems') {
      const total = SPECIES.reduce((a, sp) => a + (T.gems[sp.id] || 0) * GEM[sp.id][1], 0);
      rows = '<p class="muted small" style="margin:0 0 4px">大魚每天餵飽後會在缸底留下寶石（進化後掉更多），點一下就能撿起來。寶石可以換金幣。收集各種寶石換神秘魚，之後開放！</p>'
        + SPECIES.map(sp => `<div class="g-item"><div class="g-item-pic fk-pic">${gemSvg(sp.id, 34)}</div>
        <div class="g-item-txt"><b>${GEM[sp.id][0]}</b><span class="muted">${sp.n}的寶石</span><span class="g-price">💰 ${fmt(GEM[sp.id][1])} ／顆</span></div>
        <b style="font-size:20px">× ${T.gems[sp.id] || 0}</b></div>`).join('')
        + `<div class="row" style="justify-content:center"><button class="btn primary" id="fkSell" ${total ? '' : 'disabled'}>全部換成金幣（+${fmt(total)}）</button></div>`;
    }
    else rows = UPGRADES.map(u => `<div class="g-item"><div class="g-item-pic fk-pic" style="font-size:28px">${u.id === 'bubbles' ? '🫧' : '💡'}</div>
        <div class="g-item-txt"><b>${u.n}</b><span class="g-price">💰 ${fmt(u.p)}</span></div>${btn('up:' + u.id, u.p, T.up.includes(u.id))}</div>`).join('')
      + COLORS.map(c => `<div class="g-item ${T.color === c.id ? 'worn' : ''}"><div class="g-item-pic fk-pic" style="background:linear-gradient(${c.a},${c.b})"></div>
        <div class="g-item-txt"><b>魚缸顏色：${c.n}</b><span class="g-price">${c.p ? '💰 ' + fmt(c.p) : '免費'}</span></div>
        ${T.colors.includes(c.id) ? (T.color === c.id ? '<button class="btn ghost small-btn" disabled>使用中</button>' : `<button class="btn small-btn" data-color="${c.id}">換這個</button>`) : btn('color:' + c.id, c.p, false)}</div>`).join('');
    screen(`<div class="stack g-page">
      ${Game.shopSwitch('tank', '<button class="btn gbtn fk-backtank" id="fkGo">🐠 返回魚缸</button>')}
      <div class="g-tabs">${Object.entries(TABS).map(([k, v]) => `<button class="${k === tab ? 'on' : ''}" data-t="${k}">${v}</button>`).join('')}</div>
      <div class="g-shop">${rows}</div>
      <div class="row"><button class="btn ghost" id="fkVocab">📖 回單字</button></div>
    </div>`, { crumb: '魚缸商店' });
    Game.bindShopSwitch(back);
    $$('.g-tabs button').forEach(b => (b.onclick = () => showShop(back, b.dataset.t)));
    $('#fkGo').onclick = () => show(back);
    // 回單字：回到開始練習後的單字首頁（綠框那頁）
    $('#fkVocab').onclick = () => (typeof showHome === 'function' ? showHome() : back());
    $$('[data-color]').forEach(b => (b.onclick = () => { T.color = b.dataset.color; save(); showShop(back, tab); }));
    const sell = $('#fkSell');
    if (sell) sell.onclick = () => {
      const total = SPECIES.reduce((a, sp) => a + (T.gems[sp.id] || 0) * GEM[sp.id][1], 0);
      if (!total || !confirm(`要把寶石全部換成 ${fmt(total)} 金幣嗎？`)) return;
      Game.spend(-total); T.gems = {}; save();
      tone2([[523, 0, 0.1], [784, 0.1, 0.1], [1047, 0.2, 0.25]]);
      toast(`💰 換到 ${fmt(total)} 金幣！`);
      showShop(back, tab);
    };
    $$('[data-buy]').forEach(b => (b.onclick = () => {
      const [kind, id, vi] = b.dataset.buy.split(':');
      const item = kind === 'fish' ? SP[id] : kind === 'decor' ? DC[id] : kind === 'color' ? CL[id] : kind === 'up' ? UPGRADES.find(u => u.id === id) : FOOD;
      const v = kind === 'fish' ? SP[id].vs[+vi || 0] : null;
      const label = v ? `${item.n}（${v.n}）` : item.n;
      if (!confirm(`要花 ${fmt(item.p)} 金幣買「${label}」嗎？`)) return;
      if (!Game.spend(item.p)) { toast('金幣不夠喔！'); return; }
      if (kind === 'fish') T.fish.push({ sp: id, col: [v.c, v.c2], g: 0, st: 0, ld: today(), fed: today(), ft: Date.now(), n: ++T.seq });
      else if (kind === 'decor') T.decor.push(id);
      else if (kind === 'color') { T.colors.push(id); T.color = id; }
      else if (kind === 'up') T.up.push(id);
      else T.food += FOOD.portions;
      save();
      tone2([[523, 0, 0.1], [784, 0.1, 0.1], [1047, 0.2, 0.25]]);
      toast(kind === 'fish' ? `${label}小小魚住進你的魚缸了！` : kind === 'food' ? `買了 ${FOOD.portions} 份飼料` : `買到「${item.n}」！`);
      showShop(back, tab);
    }));
  }

  // 小音效
  const tone2 = seq => { try { _ac = _ac || new (window.AudioContext || window.webkitAudioContext)(); const t0 = _ac.currentTime; seq.forEach(([f, at, d]) => { const o = _ac.createOscillator(), g = _ac.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(0.08, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t0 + at + d); o.connect(g).connect(_ac.destination); o.start(t0 + at); o.stop(t0 + at + d + 0.05); }); } catch (e) { /* ignore */ } };
  const blip = f => tone2([[f, 0, 0.08], [f * 1.5, 0.07, 0.12]]);

  // 首頁綠框右邊的小魚缸（靜態小圖，只有輕輕上下浮動，不吃效能）
  function preview() {
    const col = CL[T.color] || COLORS[0];
    const fish = T.fish.slice(0, 5).map(f => fishSvg(f.sp, 34, f.col)).join('');
    return `<div class="g-tc-water" style="--wa:${col.a};--wb:${col.b}">${fish || '<span class="g-tc-empty">還沒有魚</span>'}<div class="g-tc-sand"></div></div>`;
  }
  // 拉霸用：魚缸商店的獎品清單（越貴 w 越小）＋ 發獎
  function prizePool() {
    const L = [];
    SPECIES.forEach(sp => L.push({ key: 'fish:' + sp.id, n: sp.n + '（小小魚）', p: sp.p, pic: w => fishSvg(sp.id, w, [sp.vs[0].c, sp.vs[0].c2]) }));
    DECOR.filter(d => d.id !== 'weed').forEach(d => L.push({ key: 'decor:' + d.id, n: d.n, p: d.p, pic: w => decorSvg(d.id, w) }));
    L.push({ key: 'food', n: FOOD.n, p: FOOD.p, pic: () => '<span class="g-sl-emo">🍤</span>' });
    COLORS.filter(c => c.p).forEach(c => L.push({ key: 'color:' + c.id, n: '魚缸顏色：' + c.n, p: c.p, pic: () => `<span class="g-sl-col" style="background:linear-gradient(${c.a},${c.b})"></span>` }));
    UPGRADES.forEach(u => L.push({ key: 'up:' + u.id, n: u.n.replace(/（.*/, ''), p: u.p, pic: () => `<span class="g-sl-emo">${u.id === 'bubbles' ? '🫧' : '💡'}</span>` }));
    return L;
  }
  // 回傳 { dup: 已經有了（要換金幣）, n: 名稱 }
  function grantPrize(key) {
    const [kind, id] = key.split(':');
    if (kind === 'fish') {
      if (T.fish.length >= MAX_FISH) return { dup: true, n: SP[id].n, why: '魚缸滿了' };
      const v = SP[id].vs[Math.random() < 0.5 ? 0 : 1];
      T.fish.push({ sp: id, col: [v.c, v.c2], g: 0, st: 0, ld: today(), fed: today(), ft: Date.now(), n: ++T.seq });
      save(); return { dup: false, n: `${SP[id].n}（${v.n}）小小魚` };
    }
    if (kind === 'food') { T.food += FOOD.portions; save(); return { dup: false, n: FOOD.n }; }
    if (kind === 'decor') { if (T.decor.includes(id)) return { dup: true, n: DC[id].n }; T.decor.push(id); save(); return { dup: false, n: DC[id].n }; }
    if (kind === 'color') { if (T.colors.includes(id)) return { dup: true, n: '魚缸顏色：' + CL[id].n }; T.colors.push(id); T.color = id; save(); return { dup: false, n: '魚缸顏色：' + CL[id].n }; }
    if (kind === 'up') { const u = UPGRADES.find(x => x.id === id); if (T.up.includes(id)) return { dup: true, n: u.n.replace(/（.*/, '') }; T.up.push(id); save(); return { dup: false, n: u.n.replace(/（.*/, '') }; }
    return { dup: true, n: '' };
  }

  return { show, showShop, hungry, count, stop, preview, prizePool, grantPrize, _dbg: { T: () => T, set: x => { T = x; save(); } } };
})();
