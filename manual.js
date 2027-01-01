/* 📖 武功秘笈 MANUAL20261225（2026-12-25 使用者：先拿到空白的秘笈，頁要收集；羅盤之後跑完一天才蓋章；「就是一頁的某個角」「拿六次剛好拚出一個長方形」。2026-12-28 起只給殘片，規則看下面 PIECE6_20270101）
   - 這個檔由 secret-manual/game/build_manual.py 產生，書的內容改 index.html 再重跑
   - 前 5 個章＝羅盤；再 6 個章＝秘笈封面（得到書，裡面有總綱＋丹藥）；之後拼裡面的頁，一次拼一頁（開始拼的時候就決定是哪一頁）
   - 存在看單字的存檔（<版本>:cnnread）最外層，只加欄位，合併時不認識的欄位整欄留著：
     'msp:頁'＝拿到的時間、'msc:第幾張卡'＝那張卡拼的是哪一頁、'msb:魔王'＝那隻魔王給了什麼（'#'＝一片殘片；以前是整頁：哪一頁，後面有 * ＝重複）、'mss:頁'＝翻開看過了 */
(function () {
  if (window.Manual) return;
  const KEY = (((window.SITE || {}).ver) || ((document.querySelector('script[data-ver]') || {}).dataset || {}).ver || (location.pathname.includes('jhvocab-game') ? 'jhvocab-game' : 'jhvocab')) + ':cnnread';
  const FIRST = 5, EVERY = 6, PARTS = ['zijue', 'qingxin', 'yushi', 'shenshi', 'yuzi', 'fabao', 'cuilian'];
  const NAME = { zijue: '字訣術', qingxin: '清心術', yushi: '御時術', shenshi: '神識', yuzi: '御字術', fabao: '法器', cuilian: '淬鍊', danyao: '丹藥與機緣' };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } };
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } };
  const stamps = () => { try { return window.Compass ? Compass.count() : 0; } catch (e) { return 0; } };
  const label = p => `「${NAME[p]}」這一頁`;
  // 直接給全本的帳號：只放雜湊，不放代號
  const FULL = ['211e8eedab81ba379b45']; let fullId = null;
  const id = () => { try { return String((JSON.parse(localStorage.getItem('jhvocab-sync') || '{}') || {}).id || '').trim().toLowerCase(); } catch (e) { return ''; } };
  async function chk() { const u = id(); if (!u || !(window.crypto && crypto.subtle)) return; try { const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('manual:' + u)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 20); if (FULL.includes(h)) fullId = u; } catch (e) { /* */ } }
  // 補給某個帳號（2026-12-25 使用者：朋友沒拿到，補一頁）：{ 雜湊: 'book' 連秘笈一起給／'page' 只給一頁 }。只在本人登入的裝置上加欄位、只加一次（'msg:1'＝給了哪一頁），不碰雲端和其他進度；
  // 給哪一頁照固定順序挑，兩台同時補也是同一頁
  const GIVE = {'f03d62431c86d72c6281': 'book', '12ebddbd667c22d1ab4f': 'book'};
  async function give() {
    const u = id(); if (!u || !(window.crypto && crypto.subtle)) return;
    try {
      const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('manual:' + u)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 20), w = GIVE[h];
      if (!w || u !== id()) return; const s = load(); if (s['msg:1']) return;
      const at = Math.max(...Object.keys(s).filter(k => k.startsWith('msc:')).map(k => +k.slice(4)), 0), busy = s['msc:' + at], p = PARTS.find(q => !s['msp:' + q] && q !== busy);
      if (!p) return; s['msg:1'] = p; if (w === 'book') s['msg:book'] = 1; s['msp:' + p] = Date.now(); save(s);
    } catch (e) { /* */ }
  }
  const early = (s = load()) => !!s['msg:book'];   // 先給了秘笈：第 2 張卡直接拼裡面的頁
  const ready = chk().then(give);
  const full = () => !!fullId && fullId === id();
  const has = () => full() || early() || stamps() >= FIRST + EVERY;
  const owned = (s = load()) => full() ? PARTS.slice() : PARTS.filter(p => s['msp:' + p]);
  const pick = L => L[Math.floor(Math.random() * L.length)];
  const cardOf = n => (n <= FIRST ? null : { card: Math.floor((n - FIRST - 1) / EVERY) + 2, k: (n - FIRST - 1) % EVERY + 1 });
  // PIECE6_20270101（使用者 12-28「不想給武功秘笈 讓他慢慢拼 一頁也得拼」「一頁切成1/6?」「好 10天1片嗎」）：不再給整頁，都是給殘片，6 片拼一頁。
  //   殘片＝① 有書殼以後跑完的天數：CUT 以前一天一片（已經拿到的不收回），CUT 起每 PER 天一片 ② 欄位值是 '#' 的 'msb:魔王'（每隻每層第一次打贏）、'msg:w週'、'msg:wf:週'（試煉榜）：一個欄位一片。
  //   片數每次從存檔算，不另外記；兩台的欄位合起來就是總數。同一時間只拼一頁，拼滿才換下一頁
  const CUT = '2027-01-03', PER = 10, BIT = '#';
  const days = () => { try { return window.Compass ? Compass.days() : []; } catch (e) { return []; } };
  const after = s => days().slice(early(s) ? FIRST : FIRST + EVERY);   // 有書殼以後跑完的日子
  function bits(s = load()) { const L = after(s), a = L.filter(d => d < CUT).length, b = L.length - a; return { a, b, T: a + Math.floor(b / PER) + Object.keys(s).filter(k => /^ms[bg]:/.test(k) && s[k] === BIT).length }; }
  // 第 j 張拼哪一頁：照代號固定挑，兩台各自排也會一樣
  const choose = (L, j) => { let h = 7; for (const c of id() + ':' + j) h = (h * 31 + c.charCodeAt(0)) >>> 0; return L[(h >>> 7) % L.length]; };
  // 排好每張拼哪一頁；拼滿的那一頁就給（離線時漏掉的也在這裡補）
  function settle() {
    if (full()) return;
    const s = load(), { T } = bits(s), j0 = early(s) ? 2 : 3, F = Math.floor(T / EVERY), end = j0 + F - (T % EVERY ? 0 : 1); let ch = false;
    const got = new Set(Object.keys(s).filter(k => /^ms[bg]:/.test(k)).map(k => s[k]));   // 從別處拿到整頁的（以前的魔王、W52 的獎）
    for (let j = j0; j <= end; j++) {
      const fin = j < j0 + F; let p = s['msc:' + j];
      if (!p || got.has(p) || (!fin && s['msp:' + p])) { const L = PARTS.filter(q => !s['msp:' + q]); if (!L.length) break; p = s['msc:' + j] = choose(L, j); ch = true; } got.add(p);   // 這張拼的頁從別處整頁拿到了（兩台合併後也會遇到）：換一頁，片數不會白費
      if (fin && !s['msp:' + p]) { s['msp:' + p] = Date.now(); ch = true; }
    }
    if (ch) save(s);
  }
  // 現在拼到哪：{ k 片數, of 哪一頁（''＝剛拼滿一頁、下一片才知道）, last 剛拼滿的那頁, left 再跑完幾天得一片 }
  function now() {
    settle(); const s = load(), { T, b } = bits(s), j0 = early(s) ? 2 : 3, F = Math.floor(T / EVERY), all = owned(s).length === PARTS.length, k = all ? 0 : T % EVERY;
    return { k, of: k ? s['msc:' + (j0 + F)] || '' : '', last: F && T % EVERY === 0 ? s['msc:' + (j0 + F - 1)] || '' : '', left: PER - b % PER, all, T };
  }
  // 今天的章（第 n 個）得到什麼：{ k, of: 'book'／頁, done: 這片剛好拼滿, all: 全書到齊, gain: 今天有沒有拿到片, left: 再幾天 }；null＝不用拼（還在集羅盤、已經集滿全書、一般版）
  function piece(n) {
    const at = cardOf(n), s = load(); if (!at || full()) return null;
    if (at.card === 2 && !early(s)) return { k: at.k, of: 'book', done: at.k === EVERY, gain: true, left: at.k === EVERY ? PER : 1 };
    const c = now(), L = after(s), { b } = bits(s), gain = !!L.length && (L[L.length - 1] < CUT || b % PER === 0), done = gain && !c.k && !!c.last; if (c.all && !done) return null;
    const p = done ? c.last : c.of; return { k: done ? EVERY : c.k, of: p, done, gain, left: c.left, name: NAME[p], label: p ? label(p) : '', all: c.all };
  }
  // 打贏過的真實魔王（game.js 給 [[代號, 名字], …]）：每一隻只給一片，還沒有秘笈時打贏的，之後一起補。回傳這次拿到的；書已經到齊就不給
  function boss(won) {
    if (full() || !has()) return []; const out = [];
    for (const [b, n] of won) {
      let s = load(); if (s['msb:' + b]) continue; if (now().all) break;
      s = load(); s['msb:' + b] = BIT; if (!save(s)) break;
      const c = now(), done = !c.k, p = done ? c.last : c.of; out.push({ part: p, done, k: done ? EVERY : c.k, label: label(p), boss: n });
    }
    return out;
  }
  // WKP1_20261227 試煉榜的獎。draw()＝抽中這一類時要給什麼：還沒有秘笈＝'book' 書殼，有了＝'piece' 一片殘片，集滿了＝''；draw(true)＝2026-W52 的舊獎，照舊給一整頁
  // award(週, 'book'、'piece' 或頁)＝放進存檔。'msg:w週'＝那週給了什麼，同一週只給一次；給什麼由雲端記住，兩台一起領也一樣
  const draw = old => { if (full()) return ''; settle(); const s = load(); if (!has()) return 'book'; if (!old) return now().all ? '' : 'piece'; const busy = now().of, L = PARTS.filter(p => !s['msp:' + p] && p !== busy); return L.length ? pick(L) : ''; };
  const awarded = wk => !!load()['msg:w' + wk];
  function award(wk, x) {
    const s = load(); let dup = 0; if (s['msg:w' + wk]) return true; if (x !== 'book' && x !== 'piece' && !PARTS.includes(x)) return false;
    const late = x === 'book' && has(); if (late) x = 'piece';   // 抽中書殼還沒領，中間自己拼好了：換成一片殘片
    if (x === 'book') s['msg:book'] = 1; else if (x === 'piece') dup = full() || now().all ? 1 : 0; else if (!s['msp:' + x]) s['msp:' + x] = Date.now(); else dup = 1;
    s['msg:w' + wk] = x === 'piece' ? (dup ? '-' : BIT) : x; if (!save(s) || !awarded(wk)) return false; settle(); return dup ? 'dup' : late ? 'bit' : true;
  }
  // 領到殘片以後給畫面用的一句話
  const pieceTxt = () => { if (!has()) return '先收好，拿到秘笈的書殼就會拼進去'; const c = now(); return c.k ? `${label(c.of)}拼了 ${c.k}／${EVERY} 片，還缺 ${EVERY - c.k} 片` : c.last ? `${label(c.last)}拼好了！` : ''; };
  const info = () => { settle(); const o = owned(), s = load(), n = stamps(), pc = has() ? now() : piece(n) || { k: 0, of: '' }; return { has: has(), n: o.length, all: PARTS.length, done: o.length === PARTS.length, fresh: full() ? 0 : o.filter(p => !s['mss:' + p]).length, left: Math.max(0, FIRST + EVERY - n), k: pc.done ? 0 : pc.k, of: pc.done ? '' : pc.of, next: EVERY - (pc.done ? 0 : pc.k), days: pc.left || PER }; };

const I='fill="none" stroke="#1b1d20" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"',B='#1d3f63',R='#c22a20',P='#f4f5f1';
const sword=(x,y,a,k,t)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><path d="M0-70L9-54V18H-9V-54Z" fill="${P}" stroke="#1b1d20" stroke-width="4"/><path d="M0-54V14" stroke="${B}" stroke-width="3"/><path d="M-22 20H22" stroke="${B}" stroke-width="8" stroke-linecap="round"/><path d="M0 24V46" stroke="#1b1d20" stroke-width="8" stroke-linecap="round"/>${t?`<text y="70" text-anchor="middle" font-size="22" font-weight="700" fill="${B}">${t}</text>`:''}</g>`;
const pic={
zijue:sword(150,120,0,1.15,'word')+sword(76,150,-24,.85,'sky')+sword(224,150,24,.85,'run')+`<path d="M40 262Q150 214 260 262" ${I}/>`,
qingxin:`<circle cx="150" cy="140" r="112" fill="#d8e3ea"/><path d="M150 62C190 104 190 158 150 196C110 158 110 104 150 62Z" fill="${P}" stroke="#1b1d20" stroke-width="5"/><path d="M118 118C76 108 62 150 74 178C104 200 132 200 150 196C126 172 114 146 118 118ZM182 118C224 108 238 150 226 178C196 200 168 200 150 196C174 172 186 146 182 118Z" fill="${P}" stroke="#1b1d20" stroke-width="5" stroke-linejoin="round"/><path d="M52 222H248M84 244H216M120 264H180" ${I} stroke="${B}"/><circle cx="150" cy="128" r="9" fill="${R}"/>`,
yushi:`<path d="M84 44H216M84 256H216" stroke="${B}" stroke-width="16" stroke-linecap="round"/><path d="M98 54C98 112 142 128 142 150C142 172 98 188 98 246H202C202 188 158 172 158 150C158 128 202 112 202 54Z" fill="${P}" stroke="#1b1d20" stroke-width="5"/><path d="M112 96H188C180 116 154 128 150 144C146 128 120 116 112 96ZM106 242C112 216 138 206 150 196C162 206 188 216 194 242Z" fill="${R}"/><path d="M150 144V200" stroke="${R}" stroke-width="4"/>`,
shenshi:`<path d="M128 214C104 206 116 178 98 156C70 112 98 62 142 62C188 62 208 100 194 136C184 160 166 164 164 188C162 212 146 222 128 214Z" fill="${P}" stroke="#1b1d20" stroke-width="6"/><path d="M120 128C112 96 168 82 170 118C170 140 146 138 148 162" ${I}/><path d="M222 96Q244 140 222 184M246 78Q278 140 246 202" ${I} stroke="${B}"/><circle cx="60" cy="236" r="10" fill="${R}"/>`,
yuzi:`<path d="M214 34L236 52L142 176L118 158Z" fill="${B}" stroke="#1b1d20" stroke-width="5" stroke-linejoin="round"/><path d="M118 158L142 176C134 206 104 218 82 224C92 204 94 176 118 158Z" fill="#1b1d20"/><path d="M50 254C110 238 160 272 250 244" ${I} stroke-width="9"/><rect x="216" y="196" width="34" height="34" rx="3" fill="${R}"/>`,
fabao:`<path d="M170 92L236 74L254 92V160C250 200 224 224 204 236C178 222 156 198 152 160V100Z" fill="${B}" stroke="#1b1d20" stroke-width="5" stroke-linejoin="round"/><path d="M203 92V218M160 146H248" stroke="${P}" stroke-width="5"/>`+sword(98,158,-12,1.5,''),
cuilian:`<path d="M80 140H220L206 226H94Z" fill="${B}" stroke="#1b1d20" stroke-width="5" stroke-linejoin="round"/><path d="M66 140H234M104 226L94 262M196 226L206 262" ${I} stroke-width="9"/><path d="M150 126C108 118 118 78 146 40C146 72 176 74 180 100C184 118 168 126 150 126Z" fill="${R}"/><path d="M134 164H166V198H134Z" fill="${P}"/>`,
danyao:`<path d="M150 44V66M136 44H164" ${I} stroke-width="10"/><path d="M150 66C184 66 190 108 170 126C222 142 226 244 150 248C74 244 78 142 130 126C110 108 116 66 150 66Z" fill="${B}" stroke="#1b1d20" stroke-width="5"/><path d="M118 130Q150 144 182 130" stroke="${R}" stroke-width="9" fill="none"/><rect x="126" y="168" width="48" height="48" rx="3" fill="${P}"/><text x="150" y="204" text-anchor="middle" font-size="34" font-weight="700" fill="#1b1d20">丹</text><circle cx="248" cy="238" r="12" fill="${R}"/><circle cx="222" cy="254" r="8" fill="${R}"/>`};

  // 殘片拼圖：一頁撕成 6 片（2×3），k＝已經有幾片；o.now＝第 k 片剛落下；o.whole＝拼好的整頁
  const ORDER = [0, 5, 2, 3, 1, 4]; let pzN = 0;
  function puzzle(of, k, o = {}) {
    const W = 300, H = 390, id = 'mz' + (++pzN), j = [0, 9, -7, 8, -9, 6, -5, 0];
    const vx = (r0, y0, y1) => j.map((d, i) => [W / 2 + d * (r0 % 2 ? -1 : 1), y0 + (y1 - y0) * i / 7]), hy = (y, x0, x1, f) => j.map((d, i) => [x0 + (x1 - x0) * i / 7, y + d * f]);
    const Y = [0, 130, 260, H], poly = i => { const c = i % 2, q = Math.floor(i / 2), mid = vx(q, Y[q], Y[q + 1]), x0 = c ? W / 2 : 0, x1 = c ? W : W / 2;
      const top = q ? hy(Y[q], x0, x1, c ? 1 : -1) : [[x0, 0], [x1, 0]], bot = q < 2 ? hy(Y[q + 1], x0, x1, c ? 1 : -1) : [[x0, H], [x1, H]];
      return [...top, ...(c ? [] : mid.slice(1, -1)), ...bot.slice().reverse(), ...(c ? mid.slice(1, -1).reverse() : [])].map(a => a.map(v => Math.round(v)).join(',')).join(' '); };
    const F = 'font-family="Kaiti TC,BiauKai,DFKai-SB,STKaiti,KaiTi,serif" font-weight="700" text-anchor="middle"';
    const art = of === 'book' ? `<rect width="${W}" height="${H}" fill="#1d3f63"/><path d="M268 0V390M268 60H300M268 196H300M268 330H300" stroke="#f4f5f1" stroke-width="5"/><rect x="66" y="44" width="96" height="290" fill="#f4f5f1" stroke="#1b1d20" stroke-width="3"/>${[...'武功秘笈'].map((c, i) => `<text x="114" y="${106 + i * 66}" ${F} font-size="58" fill="#1b1d20">${c}</text>`).join('')}`
      : `<rect width="${W}" height="${H}" fill="#fffdf4"/><g transform="translate(18 14) scale(.88)">${pic[of]}</g><text x="112" y="330" ${F} font-size="50" fill="#1d3f63">${NAME[of]}</text><path d="M37 356H187" stroke="#c3a86a" stroke-width="4"/>`;
    if (o.whole) return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${art}<rect x="3" y="3" width="${W - 6}" height="${H - 6}" fill="none" stroke="#c3a86a" stroke-width="6"/></svg>`;
    const edge = of === 'book' ? '#dbe6f0' : '#c3a86a';
    return `<svg viewBox="-6 -6 ${W + 12} ${H + 12}" aria-hidden="true" overflow="visible"><defs>${ORDER.map(i => `<clipPath id="${id}${i}"><polygon points="${poly(i)}"/></clipPath>`).join('')}</defs>${ORDER.map((i, q) => (q < k ? '' : `<polygon points="${poly(i)}" fill="${o.dark ? 'rgba(255,255,255,.07)' : '#e4e7e4'}" stroke="${o.dark ? 'rgba(255,255,255,.45)' : '#9aa3a6'}" stroke-width="3" stroke-dasharray="9 8"/>`)).join('')}${ORDER.slice(0, k).map((i, q) => `<g class="${o.now && q === k - 1 ? 'mz-now' : ''}"><g clip-path="url(#${id}${i})">${art}</g><polygon points="${poly(i)}" fill="none" stroke="${edge}" stroke-width="4" stroke-linejoin="round"/></g>`).join('')}</svg>`;
  }
  const spot = k => { const i = ORDER[k - 1]; return [i % 2 ? 75 : 25, [17, 50, 83][Math.floor(i / 2)]]; };   // 第 k 片的中心（%）：印章蓋在那裡

  const CSS = `
:host{all:initial;position:fixed;inset:0;z-index:2147483000;display:block;color-scheme:light;--blue:#1d3f63;--deep:#142d49;--paper:#f4f5f1;--ink:#1b1d20;--soft:#565c62;--line:#c3c8c6;--red:#c22a20}
*{box-sizing:border-box;min-width:0}
.wrap{height:100%;margin:0;background:var(--deep);color:var(--ink);-webkit-text-size-adjust:100%;font:17px/1.6 "Kaiti TC","BiauKai","DFKai-SB",KaiTi,"Noto Serif TC",serif;display:flex;flex-direction:column;overflow:hidden}
#book{flex:1;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none}
#book::-webkit-scrollbar{display:none}
section{flex:0 0 100%;height:100%;overflow-y:auto;scroll-snap-align:start;scroll-snap-stop:always;background:var(--paper);padding:clamp(20px,4vw,48px) max(5vw,18px) 40px}
.in{max-width:1080px;margin:0 auto}
h1,h2,h3,p{margin:0}
h2{font-size:clamp(34px,7vw,50px);line-height:1.1}
h3{font-size:20px;margin:22px 0 4px;color:var(--blue)}
.two{display:grid;gap:12px clamp(28px,5vw,64px)}
@media(min-width:820px){.two{grid-template-columns:minmax(0,4fr) minmax(0,6fr)}.two>div:first-child{position:sticky;top:0;align-self:start}.two h3:first-child{margin-top:0}}
.art{display:block;width:min(100%,300px);margin:6px auto}
@media(max-width:819px){.top{display:grid;grid-template-columns:minmax(0,1fr) 132px;align-items:center;gap:8px}.top .art{grid-column:2;grid-row:1/3}.top .use{align-self:start}}
.verse{font-size:20px;line-height:1.75;color:var(--blue);margin:8px 0}
.verse span{display:inline-block}
.use{font-weight:700;margin-top:6px}
table{width:100%;border-collapse:collapse;font-size:16px;font-variant-numeric:tabular-nums}
th{font-weight:400;color:var(--soft);text-align:left;font-size:14px}
th,td{padding:7px 8px 7px 0;border-bottom:1px solid var(--line);vertical-align:top}
th:last-child,td:last-child{text-align:right;padding-right:0;white-space:nowrap}
tr.hit td{font-weight:700;background:linear-gradient(#0000 60%,#c22a2026 60%)}
.tip{border-top:2px solid var(--ink);margin-top:20px;padding-top:10px}
.tip b{color:var(--red)}
small,.s{font-size:14px;color:var(--soft)}
#cover{background:var(--blue);position:relative;padding:0;display:grid;place-items:center;overflow:hidden}
#cover .label{background:var(--paper);flex-direction:column;padding:26px 20px;border:2px solid var(--ink);outline:7px solid var(--paper);display:flex;align-items:center;gap:14px}
#cover h1{font-size:clamp(52px,11vh,92px);line-height:1.1;letter-spacing:.06em}
#cover svg.st{position:absolute;right:0;top:0;height:100%;width:74px}
#cover .from{position:absolute;left:24px;bottom:20px;color:#dbe6f0;max-width:60%}
.seal{background:var(--red);color:#fff;font-size:19px;line-height:1.15;padding:7px 5px;border-radius:3px}
.toc{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:0 40px;margin:16px 0;padding:0;list-style:none}
.toc a{display:flex;justify-content:space-between;gap:12px;align-items:baseline;min-height:48px;padding:9px 0;color:var(--ink);text-decoration:none;border-bottom:1px solid var(--line)}
.toc b{font-size:21px;white-space:nowrap}.toc span{color:var(--soft);font-size:15px;text-align:right}
.pace{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:14px 0}
.pace button{font:inherit;min-height:44px;padding:4px 16px;border:1.5px solid var(--blue);background:none;color:var(--blue);border-radius:4px;cursor:pointer}
.pace button[aria-pressed=true]{background:var(--blue);color:#fff}
.row{display:grid;grid-template-columns:minmax(0,9.5em) minmax(0,1fr) 5.2em;gap:10px;align-items:center;padding:5px 0;border-bottom:1px solid var(--line);font-size:16px}
.row i{display:block;height:14px;background:var(--blue)}.row i.r{background:var(--red)}.row span:last-child{text-align:right;white-space:nowrap}
nav{display:flex;align-items:center;gap:8px;background:var(--deep);color:#fff;padding:6px max(12px,3vw)}
nav button,nav a{font:inherit;min-height:44px;min-width:64px;padding:4px 14px;border:0;background:#2b557f;color:#fff;border-radius:4px;cursor:pointer;text-decoration:none;display:grid;place-items:center}
nav button:disabled{opacity:.35;cursor:default}
nav #where{flex:1;text-align:center;font-size:15px}
:focus-visible{outline:3px solid var(--red);outline-offset:2px}

#cover h1{width:1em;letter-spacing:0;word-break:break-all;line-height:1.12}#cover .seal{box-sizing:content-box;width:1em;word-break:break-all}

.blank{min-height:100%;display:grid;place-content:center;justify-items:center;text-align:center;gap:10px}
.blank svg{width:min(62vw,250px);opacity:.09;filter:grayscale(1)}
.blank h2{color:var(--soft);font-size:32px}.blank b{color:var(--blue)}
.bitbar{display:flex;align-items:center;gap:14px;margin-bottom:12px}.bitbar svg{flex:0 0 62px;width:62px}.torn{position:relative}.torn .grid{position:absolute;inset:0;display:grid;grid-template:repeat(3,1fr)/1fr 1fr}.torn .grid i{border:1.5px dashed #9aa3a6;background:#e4e7e4}.torn .grid i.on{border-color:#c3a86a;background:#fffdf4}.torn .two{position:relative;padding:10px 12px}.torn .two>div:first-child{position:static}
.me{background:#dfe8ee;padding:10px 14px;margin:0 0 6px;font-weight:700}.me+h3{margin-top:14px!important}
.none b{color:var(--soft);font-weight:400}
.slots{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;max-width:420px;margin:14px 0}
.slots i{aspect-ratio:3/4;border:1.5px dashed #8b949a}.slots i.on{background:var(--blue);border:1.5px solid var(--blue)}
.toc .new::after{content:"新";margin-left:8px;background:var(--red);color:#fff;font-size:13px;padding:1px 6px;border-radius:3px;vertical-align:middle}
@keyframes ink{from{opacity:0;filter:blur(7px)}to{opacity:1;filter:none}}
.fresh .p1,.fresh .p2{animation:ink 1.7s .3s both}
nav button#x{background:var(--red)}nav button,nav a{min-width:56px;padding:4px 10px}
@media(prefers-reduced-motion:reduce){.fresh *{animation:none!important}}`;
  const COVER = `<section id="cover" aria-label="封面">
 <div class="label"><h1>武功秘笈</h1><span class="seal" id="seal"></span></div>
 <svg class="st" viewBox="0 0 74 800" preserveAspectRatio="none" aria-hidden="true"><path d="M34 0V800M34 60H74M34 74H74M34 230H74M34 400H74M34 570H74M34 726H74M34 740H74" stroke="#f4f5f1" stroke-width="3" fill="none"/></svg>
 <p class="from">字背得多，劍才飛得快。</p>
</section>
`, WHERE = `<section id="where-it-works"><div class="in"><h2>哪一門，用在哪裡</h2>
 <p style="margin:10px 0">對手有三種，不是每門功夫都通用。</p>
 <table><thead><tr><th>功夫</th><th>山賊嘍囉</th><th>自動魔王</th><th>互動魔王</th></tr></thead><tbody id="use"></tbody></table>
 <p class="s" style="margin-top:8px">自動魔王是星錘霸主、幽冥鬼王、血煞魔尊，另外還看答對率。互動魔王要自己閃躲、蓄力，不考英文。</p>
 <p class="tip"><b>要留意：</b>御字術會讓互動魔王更好打，每升一層，蓄力的金色就寬一點。一般淬鍊對互動魔王仍然只算到全身星耀，極字級另外有專屬特效。</p></div></section>
`, DAYS = `<section id="days"><div class="in"><h2>練不練得過？</h2>
 <p id="verdict" style="font-size:20px;margin:10px 0"></p>
 <div class="pace" role="group" aria-label="每天新字"><span>每天背新字</span><button data-n="0">10 字</button><button data-n="1">20 字</button><button data-n="2">50 字</button></div>
 <h3>新魔王一：夜刹</h3><div id="g1"></div><h3>新魔王二：蝕心蛛后</h3><div id="g2"></div><h3>新魔王三：雷獄天君</h3><div id="g3"></div><h3>不當門檻的絕學</h3><div id="g4"></div>
 <p class="tip"><b>怎麼遇到牠們：</b>三隻新魔王要一隻一隻破，先打贏星錘霸主第二層，夜刹才會出現。沒練齊也能打，但牠有護體煞氣，會擋掉傷害又一直補血。</p>
 <p class="tip"><b>最花錢的是極字級淬鍊。</b>一件 100 萬到 1,000 萬金幣，平常練單字慢慢存，一次做一件就好。三隻新魔王都不需要它。</p>
 <p class="s" style="margin-top:10px">算法：小說每天讀 1 章，文法每天練 2 式，地圖每 3 天走完一課。裝備用一組約 3 萬金幣估，沒算複習賺的。碎片是隨機掉的，取模擬 4,000 次的中間值，有時快、有時慢。</p></div></section>
`;
  let host = null;
  function close(cb) { if (!host) return; host.remove(); host = null; document.documentElement.style.overflow = ''; removeEventListener('keydown', key, true); if (typeof cb === 'function') cb(); }
  let key = () => {};
  // o = { me: {功夫: 一行自己的進度}, page: 直接翻到哪一門, onClose }
  function open(o = {}) {
    if (host || !has()) return; settle();
    const me = o.me || {}, s0 = load(), all = full(), own = new Set(owned(s0)), done = PARTS.every(p => own.has(p));
    const st = a => (a === 'danyao' || own.has(a) ? 3 : 0);
    const isNew = a => !all && own.has(a) && !s0['mss:' + a];
    host = document.createElement('div'); host.id = 'msBook'; const Q = host.attachShadow({ mode: 'open' });
    const $ = q => Q.querySelector(q), $$ = q => [...Q.querySelectorAll(q)];
    let N = 0; try { N = Math.min(2, Math.max(0, +localStorage.getItem('ms-n') || 0)); } catch (e) { /* */ }
const dT=n=>n<=10?`${n} 天`:n<=35?'持續練就到':'功到自然成';   // NOD1_20270101 使用者「超過10天不要定量」
const d=(...a)=>()=>dT(a[Math.min(N,a.length-1)]);
const Z=[[1,1,1],[10,7,4],[19,12,6],[29,17,9],[41,23,12],[55,30,15],[71,38,18],[89,47,22],[109,57,26],[135,70,31]],ZP=[0,300,700,1200,1800,2500,3300,4200,5200,6500];
const A=[
{id:'zijue',n:'字訣術',k:'背單字',v:['一字一劍氣，','萬字劍成河。','新字日日學，','舊字莫蹉跎。'],u:'攻擊時有機會多打一下。',
 how:'讀完小說第 1 章，拿到「父親的書」就入門。之後看單字點：學 1 個新字 1 點，按時複習 1 個字也是 1 點。',
 h:['層','單字點','多打一下的機會','大約多久'],r:Z.map((z,i)=>[i+1,i?ZP[i].toLocaleString():'讀完第 1 章',`${25+3*i}%`,d(...z),i==3]).concat([['圓滿','第 10 層＋玄鐵爐＋10 片字訣碎片','60%',d(...Z[9])]]),
 t:'複習的點數比新字多。一個字會排進複習四次，只背新字不複習，點數少掉八成。'},
{id:'qingxin',n:'清心術',k:'做完複習',v:['日日無舊債，','心湖一片明。','刀來如水過，','水過了無痕。'],u:'被打的時候少扣血。',
 how:'把今天到期的複習全部做完，得 1 枚清心印和 1 張活動券，一天最多一次。第一天沒有東西可以複習，所以從第二天開始拿。',
 h:['層','清心印','受到的傷害','大約多久'],r:[['一','3 枚','少 3%',d(4)],['二','7 枚','少 6%，送彩虹魚',d(8)],['三','15 枚','少 10%，不怕幽冥霧',d(16)],['練成','30 枚','少 15%，稱號清心真人',d(31)],['夜刹','35 枚','解開煞氣',d(36),1],['蛛后','70 枚','解開煞氣',d(71)],['雷獄天君','105 枚','解開煞氣',d(106)]],
 t:'印不會歸零。中間斷了一天，只是晚一天升層。練成以後也要繼續集，新魔王看的是總數。'},
{id:'yushi',n:'御時術',k:'練時態',v:['昨日與明日，','都在一沙中。','沙停人未停，','一步快三重。'],u:'對戰時按一下，敵人變慢。',
 how:'先要有龜石：第一次做完整天的複習、走完地圖一課，或跟讀完一部影片就會得到。再練文法的八招時態，每練完一式得 1 片御時碎片。',
 h:['層','御時碎片','每場可以用','大約多久'],r:[['一','10 片','1 次，慢 20%，3 回合',d(5)],['二','25 片','2 次，慢 25%，3 回合',d(13),1],['三','40 片','2 次，慢 30%，4 回合',d(20)],['四','47 片','2 次，慢 35%，4 回合，第一次還會定住敵人',d(24)]],
 t:'碎片不會用掉。八招是此刻訣、常行訣、往事訣、變形訣、當時訣、未來訣、往昔訣、經歷訣。'},
{id:'shenshi',n:'神識',k:'讀小說',v:['書中有人聲，','靜坐聽分明。','破綻先入耳，','出手快三更。'],u:'看出破綻，打出暴擊，有時還能閃開。',
 how:'讀完小說第 1 章入門，之後每 5 章升一層。閱讀測驗第一次就要答對七成，那一章才算。同一課換別的版本讀，算半章。',
 h:['層','讀完','暴擊／閃避','大約多久'],r:[1,2,3,5,7,10].map(L=>[L,`${1+5*(L-1)} 章`,`${L}%／${L*.5}%`,d(1+5*(L-1)),L==3]).concat([['圓滿','第 10 層＋九上第 2 課','12%／6%',d(46)]]),
 t:'暴擊那一下傷害是 1.5 倍。閃避只在自動魔王有用，互動魔王要靠自己閃。'},
{id:'yuzi',n:'御字術',k:'練文法',v:['字多不成句，','兵多不成軍。','一式一式練，','方能統千軍。'],u:'打互動魔王時，蓄力的金色變寬，更容易打出重擊。',
 how:'文法每一招分成幾式，練完再通過總複習，才算練熟一招。看的是練熟了幾招，國中、高中和各版本合起來算。每升一層，金色寬 0.5%，算到第 8 層。',
 h:['層','練熟','範圍','大約多久'],r:[[1,5,11],[2,12,27],[3,22,49],[4,35,78],[5,50,111],[6,64,142]].map(x=>[x[0],x[1]+' 招','國中',d(x[2]),x[0]==2]).concat([['7–9','95／130／165 招','高中','—'],['圓滿','199 招','高中','—']]),
 t:'圓滿要 199 招，但現在全部只有 152 招，第 9 層和圓滿還練不到。'},
{id:'fabao',n:'法器',k:'賺金幣',v:['先求一身全，','再求一劍利。','衣甲都穿齊，','上陣才有底。'],u:'加攻擊、血量，也少受一點傷。',
 how:'答對題目賺金幣，到裝備商店買。挑戰前至少要穿齊武器、頭盔、胸甲、護腿、靴子。',
 h:['一整套','金幣','裝備戰力','大約多久'],r:[['木劍＋皮革','10,500','150',d(1)],['鐵','117,200','332',d(4,2,1)],['鑽石＋滑翔翼','332,600','618',d(12,6,3),1],['星耀','968,000','1,110',d(33,17,7)]],
 t:'先把每個部位都穿上，再換好的。鐵以上各套都包含盾牌和披風。夜刹要星耀的 75%，鑽石全套加滑翔翼就夠；蛛后要 85%，雷獄天君要 92%。'},
{id:'cuilian',n:'淬鍊',k:'練功＋養魚',v:['魚池生寶石，','爐火煉寒鐵。','功夫若未到，','有錢也不接。'],u:'讓鐵、鑽石、星耀的裝備再升級。',
 how:'看總修練點，單字、跟讀、文法、閱讀都算。每件再付靈石，加上 3 顆魚池寶石，或用 1 片仙界碎片代替。',
 h:['淬鍊','修練點','每件要付','點數大約多久'],r:[['玄鐵（鐵）','200','2 顆下品',d(8,5,3)],['青冥（鑽石）','600','5 顆下品',d(17,10,6)],['紫霄（星耀）','1,200','10 顆下品',d(29,17,9)],['極・玄鐵','600','上品靈石＋3 片仙界碎片',d(17,10,6)],['極・青冥','1,800','同上',d(41,23,12)],['極・紫霄','3,600','同上',d(77,41,20)]],
 x:`<h3>極字級：要付幾顆，換到什麼</h3><table><thead><tr><th>部位</th><th>上品靈石</th><th>打互動魔王時</th></tr></thead><tbody>${[['披風',1,'完美閃躲容易一點'],['護腿',2,'第一次被重打，傷害減半'],['靴子',3,'紅色預警多 4% 時間'],['頭盔',4,'魔王的破綻多停 0.2 秒'],['胸甲',5,'血量多 6%'],['盾牌',6,'每場擋下第一次大招'],['飛行裝備',8,'第一次快被打倒時，躲掉那一擊'],['武器',10,'每一劍多 8% 傷害']].map(c=>`<tr><td>${c[0]}</td><td>${c[1]} 顆</td><td style="white-space:normal">${c[2]}</td></tr>`).join('')}</tbody></table>`,
 t:'極字級還要玄鐵爐：集滿 10 片玄鐵碎片，再練 20 組單字。1 顆下品等於 1 萬金幣，1 顆上品等於 100 萬。以前用極品靈石淬鍊過的，差額會自動退還一次。小魚每天餵飽，養大了就會掉寶石。'},
{id:'danyao',n:'丹藥與機緣',k:'寶鼎、小說',v:['丹藥救一時，','功夫救一世。','囊中存幾顆，','臨陣不著急。'],u:'危急時補一口氣，或逼出一波攻擊。',
 how:'每天練完 3 組，送一次特級天機寶鼎，有機會抽到丹藥。機緣道具藏在小說裡，讀完那一課就會得到。',
 h:['名稱','效果','從哪裡來'],r:[['紅豆丹','回 10% 血','小說，或 10 片碎片用玄鐵爐煉'],['補血丹','回 25% 血','特級寶鼎 12%'],['狂力丹','這一場攻擊 ×1.2','特級寶鼎 5%'],['金剛丹','3 次受傷減半','特級寶鼎 5%'],['疾風丹','閃過下一擊','特級寶鼎 5%'],['護體符','這一場受傷少 20%','特級寶鼎 5%'],['靜心木鈴','魔王第一擊減半','小說'],['霧隱衣','閃過一擊','小說'],['葉療茶','回 5% 血','小說'],['火種','攻擊 ×1.3','小說'],['河靈石','本來會贏的仗不會輸','小說']],
 t:'互動魔王每場另外送 1 顆掌心雷（打 15）和 1 顆回春丹（回 30% 血）。打真實魔王，贏了用掉的全還，輸了才扣。每種道具一場最多用 3 次。'}];

const G=[[['神識第 3 層',11],['裝備：鑽石全套',12,6,3],['御時碎片 25 片',13],['御字術第 2 層',27],['字訣術第 4 層',29,17,9],['清心印 35 枚',36]],
[['裝備：星耀全套',33,17,7],['御時碎片 40 片',20],['神識第 5 層',21],['御字術第 3 層',49],['字訣術第 6 層',55,30,15],['清心印 70 枚',71]],
[['裝備：星耀全套',33,17,7],['御時碎片 47 片',24],['神識第 7 層',31],['御字術第 4 層',78],['字訣術第 8 層',89,47,22],['清心印 105 枚',106]],
[['玄鐵爐',27,18,9],['全身一階淬鍊的碎片',33,21,12],['神識圓滿',46],['字訣術圓滿',135,70,31],['御字術第 6 層',142]]];

    const nx = info();
    const body = a => `<div class="top"><h2>${a.n}</h2><svg class="art" viewBox="0 0 300 290" aria-hidden="true">${pic[a.id]}</svg><div class="p1"><p class="verse">${a.v.map((x, i) => `<span>${x}</span>${i % 2 ? '<br>' : ''}`).join('')}</p><p class="use">${a.u}</p></div></div><div>${me[a.id] ? `<p class="me">${me[a.id]}</p>` : ''}<div class="p2"><h3>怎麼練</h3><p>${a.how}</p><h3>${a.id === 'danyao' ? '有哪些' : '層層門檻'}</h3><table data-a="${a.id}"></table>${a.x || ''}<p class="tip"><b>心法：</b>${a.t}</p></div></div>`;
    // 一頁分成 2×3 格，有幾片就露出幾格（和拼圖同一個順序）；其他地方剪掉，底下畫虛線框
    const cut = k => `polygon(evenodd,${ORDER.slice(0, k).map(i => { const x = i % 2 * 50, y = Math.floor(i / 2) * 100 / 3, X = x + 50, Y = y + 100 / 3; return `0 0,${x}% ${y}%,${X}% ${y}%,${X}% ${Y}%,${x}% ${Y}%,${x}% ${y}%,0 0`; }).join(',')})`;
    const how = `每完成 10 天、第一次打贏一隻互動魔王，都得到 1 片；試煉榜的寶鼎也有機會開到。`;
    const sec = a => { if (!st(a.id)) return nx.of === a.id && nx.k ? `<section id="${a.id}" data-part="${nx.k}"><div class="in"><div class="bitbar">${puzzle(a.id, nx.k)}<p><b>拼了 ${nx.k}／6 片，還缺 ${6 - nx.k} 片</b><br><span class="s">再完成 ${nx.days} 天得 1 片殘片</span></p></div><div class="torn"><div class="grid" aria-hidden="true">${ORDER.map((_, i) => `<i class="${ORDER.indexOf(i) < nx.k ? 'on' : ''}"></i>`).join('')}</div><div class="two" style="clip-path:${cut(nx.k)}" inert>${body(a)}</div></div></div></section>`
        : `<section id="${a.id}"><div class="blank"><svg viewBox="0 0 300 290" aria-hidden="true">${pic[a.id]}</svg><h2>這一頁還是空白</h2><p>6 片殘片拼成一頁，有幾片就看得到幾格。<br>${how}</p><p class="s">沒有這一頁，功夫照樣能練。</p></div></section>`;
      return `<section id="${a.id}"><div class="in two">${body(a)}</div></section>`; };
    const cnt = A.filter(a => st(a.id) === 3).length, lock = t => `<div class="blank"><h2>末頁還是空白</h2><p>集滿前面八頁，<b>${t}</b>就會浮現。</p></div>`;
    const toc = A.map(a => { const v = st(a.id); return v ? `<li><a href="#${a.id}"><b class="${isNew(a.id) ? 'new' : ''}">${a.n}</b><span>${a.k}</span></a></li>` : `<li class="none"><a href="#${a.id}"><b>空白</b><span>${nx.of === a.id ? `拼了 ${nx.k}／6 片` : '還沒找到'}</span></a></li>`; }).join('')
      + [['where-it-works', '哪一門，用在哪裡', '三種對手'], ['days', '練功路線圖', '先練什麼']].map(x => done ? `<li><a href="#${x[0]}"><b>${x[1]}</b><span>${x[2]}</span></a></li>` : `<li class="none"><a href="#${x[0]}"><b>空白</b><span>集滿八頁</span></a></li>`).join('');
    const pace = `<div class="pace" role="group" aria-label="每天新字"><span>每天背新字</span><button data-n="0">10 字</button><button data-n="1">20 字</button><button data-n="2">50 字</button></div>`;
    const wrapLock = (h, i, t) => done ? h : `<section id="${i}">${lock(t)}</section>`;
    Q.innerHTML = `<style>${CSS}</style><div class="wrap" role="dialog" aria-modal="true" aria-label="武功秘笈"><main id="book" tabindex="-1">${COVER}
<section id="contents"><div class="in"><h2>總綱</h2><p style="margin-top:10px">${done ? '八頁都到齊了，後面兩頁也浮現了。' : `有 ${cnt} 頁了，還差 ${8 - cnt} 頁。6 片殘片拼成一頁，有幾片就看得到幾格。${how}`}</p>
<div class="slots" aria-hidden="true">${A.map(a => `<i class="${st(a.id) ? 'on' : ''}"></i>`).join('')}</div><ul class="toc">${toc}</ul>${pace}
<p class="s">門檻表裡的天數從零開始算，並假設每天把複習做完。比較後面的層不寫天數，照自己的步調練，一定會到。畫紅線的那一層，是打新魔王夜刹的門檻。</p></div></section>
${A.map(sec).join('')}${wrapLock(WHERE, 'where-it-works', '每門功夫用在哪裡')}${wrapLock(DAYS.replace('練不練得過？', '練功路線圖'), 'days', '練功路線圖')}</main>
<nav><button id="prev">上一頁</button><span id="where"></span><a href="#contents">目錄</a><button id="next">下一頁</button><button id="x">收起來</button></nav></div>`;
    $('#seal').textContent = done ? '八門全本' : own.size ? '殘本' : '空白';
    if (done) $('#use').innerHTML = [['法器','有','有','有'],['淬鍊','有','有','極字級有特效'],['字訣術','—','有','有'],['清心術','—','有','有'],['御時術','有','有','有'],['神識','—','暴擊＋閃避','只有暴擊'],['御字術','—','—','有'],['紅豆丹、葉療茶、火種','—','有','有'],['寶鼎丹藥','—','—','有'],['霧隱衣','—','有','有'],['靜心木鈴、河靈石','—','有','—']].map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('');
    const g = x => x[1 + Math.min(N, x.length - 2)];
    function draw() {
      A.forEach(a => { const T = $(`table[data-a=${a.id}]`); if (!T) return; const L = a.h.length; T.innerHTML = `<thead><tr>${a.h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${a.r.map(r => `<tr class="${r[L] ? 'hit' : ''}">${r.slice(0, L).map((c, i) => `<td${L < 4 && i === 2 ? ' style="white-space:normal"' : ''}>${typeof c === 'function' ? c() : c}</td>`).join('')}</tr>`).join('')}</tbody>`; });
      if (done) {
        const mx = Math.max(...G.flat().map(g)), m = G.map(x => Math.max(...x.map(g)));
        G.forEach((x, k) => { $('#g' + (k + 1)).innerHTML = x.map(r => `<div class="row"><span>${r[0]}</span><i class="${k < 3 && g(r) === m[k] ? 'r' : ''}" style="width:${Math.max(1, g(r) / mx * 100)}%"></i><span>${dT(g(r))}</span></div>`).join(''); });
        $('#verdict').innerHTML = `每天都把複習做完，功夫就會一門一門練齊，先是夜刹，再來蛛后，最後是雷獄天君。偶爾漏一天也沒關係，練過的都不會不見。`;
      }
      $$('.pace button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === N));
    }
    document.body.appendChild(host); document.documentElement.style.overflow = 'hidden'; draw();
    $$('.pace button').forEach(b => (b.onclick = () => { N = +b.dataset.n; try { localStorage.setItem('ms-n', N); } catch (e) { /* */ } draw(); }));
    const book = $('#book'), S = $$('#book>section'); let at = 0;
    const nm = q => q.id === 'cover' ? '封面' : q.id === 'contents' ? '總綱' : q.querySelector('.blank') ? '空白' : q.dataset.part ? `殘頁 ${q.dataset.part}／6` : NAME[q.id] || (q.id === 'days' ? '路線圖' : '用在哪裡');
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const mark = () => { const i = Math.max(0, Math.min(S.length - 1, Math.round(book.scrollLeft / (book.clientWidth || 1)))); at = i; $('#where').textContent = `${nm(S[i])} ${i + 1}/${S.length}`; $('#prev').disabled = !i; $('#next').disabled = i === S.length - 1; seen(S[i].id); };
    function seen(a) { if (!isNew(a) || S[at].classList.contains('fresh')) return; S[at].classList.add('fresh'); const s = load(); s['mss:' + a] = Date.now(); save(s); }
    const go = (i, q) => { i = Math.max(0, Math.min(S.length - 1, i)); S[i].scrollTop = 0; book.scrollTo({ left: i * book.clientWidth, behavior: q || calm ? 'instant' : 'smooth' }); };
    book.addEventListener('scroll', mark, { passive: true });
    $('#prev').onclick = () => go(at - 1); $('#next').onclick = () => go(at + 1); $('#x').onclick = () => close(o.onClose);
    Q.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); go(S.findIndex(q => '#' + q.id === a.getAttribute('href')), true); });
    key = e => { if (!host) return; if (e.key === 'ArrowRight') go(at + 1); else if (e.key === 'ArrowLeft') go(at - 1); else if (e.key === 'Escape') close(o.onClose); else if (e.key !== 'Enter' && !/^\d$/.test(e.key)) return; else { e.stopPropagation(); return; } e.preventDefault(); e.stopPropagation(); };
    addEventListener('keydown', key, true);
    new ResizeObserver(() => book.scrollTo({ left: at * book.clientWidth, behavior: 'instant' })).observe(book);
    const w = o.page ? S.findIndex(q => q.id === o.page) : 0; if (w > 0) go(w, true); mark();
  }
  // 魔王掉殘片的小視窗
  function drop(L, onOpen) {
    const d = document.createElement('div'), nw = L[L.length - 1];
    d.style.cssText = 'position:fixed;inset:0;z-index:2147482900;display:grid;place-items:center;padding:20px;background:rgba(10,20,35,.72);font-family:inherit';
    d.innerHTML = `<div style="background:#f4f5f1;color:#1b1d20;max-width:360px;width:100%;max-height:86vh;overflow:auto;box-sizing:border-box;padding:22px 20px;text-align:center;border:3px solid #1d3f63" role="dialog" aria-modal="true"><h2 style="margin:0 0 8px;font-size:24px">魔王掉下秘笈殘片！</h2><div style="width:110px;margin:0 auto 10px;line-height:0">${puzzle(nw.part, nw.k, { whole: nw.done })}</div>${L.map(x => `<p style="margin:0 0 12px;line-height:1.6;font-size:17px">${x.boss}：<b>1 片殘片</b><br>${x.done ? `${x.label}拼好了！` : `${x.label}拼了 ${x.k}／6 片，還缺 ${6 - x.k} 片`}</p>`).join('')}<div style="display:flex;gap:10px;justify-content:center">${nw ? '<button class="btn primary big" data-o type="button">翻開看看</button>' : ''}<button class="btn big${nw ? '' : ' primary'}" data-x type="button">收下</button></div></div>`;
    document.body.appendChild(d);
    d.onclick = e => { if (e.target.closest('[data-o]')) { d.remove(); onOpen(nw.part); } else if (e.target.closest('[data-x]')) d.remove(); };
  }
  window.Manual = { pageName: p => (NAME[p] ? `秘笈殘頁${label(p)}` : ''), ready, has, full, info, piece, puzzle, spot, boss, draw, award, awarded, settle, open, close, drop, parts: PARTS, pieceTxt };
})();
