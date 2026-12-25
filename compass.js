/* 🧭 傳物羅盤的蓋章（2026-12-22 使用者「一天最多給一個章」「累積十天」）：三個網站共用同一個檔案，只管資料，不畫畫面
   - 規則的字只寫在 RULE；要幾天只寫在 NEED
   - 蓋章：做完學習地圖任何一關（cnnread.js lmMark）或今日任務任何一組（dayStamp）時呼叫 Compass.mark()。一天一個欄位，兩邊都做完、兩台都做完也只有一章
     （mark 要放在 save(s) 之後，不然會被舊的那份存檔蓋掉）
   - 存在看單字的存檔（<版本>:cnnread）最外層，只加欄位：每一天一個欄位 'cpd:2026-12-22' = 1，啟用是 cpa = 1
     為什麼一天一個欄位、不放在一個物件裡：各網頁和電腦版合併這份存檔時，不認識的欄位會整欄留著，兩台不同天的章自然加在一起；
     放在同一個物件裡，沒更新的網頁合併時只會留下其中一台的
   - 日期用台灣時間；沒做的日子不會歸零；啟用以後不會關掉 */
(function () {
  if (window.Compass) return;
  const NEED = 5, RULE = '每天做完學習地圖的任何一關，或今日任務的任何一組，就蓋一章（一天最多一章），集滿 5 章';   // STAMP5_20261225 使用者「羅盤改五個章 練完其中一個部分（打卡的概念）就給個章」；以前累積的照算，已經有 5 章以上＝直接集滿
  const VER = (window.SITE && window.SITE.ver) || ((document.querySelector('script[data-ver]') || {}).dataset || {}).ver || (location.pathname.includes('jhvocab-game') ? 'jhvocab-game' : 'jhvocab');   // 和 cnnread.js 同一個算法
  const KEY = VER + ':cnnread', P = 'cpd:', RX = /^cpd:\d{4}-\d\d-\d\d$/;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } };
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } };   // sync.js 看到存檔有改，會自己上傳
  const tw = t => new Date(t + 8 * 3600e3).toISOString().slice(0, 10);
  const fire = stamped => { try { window.dispatchEvent(new CustomEvent('compass:change', { detail: { count: count(), activated: activated(), stamped: !!stamped } })); } catch (e) { /* */ } };
  const days = () => { const s = load(); return Object.keys(s).filter(k => RX.test(k) && s[k]).map(k => k.slice(P.length)).sort(); };
  const count = () => days().length;
  const activated = () => !!load().cpa;
  // MANUAL20261225：第 n 個章在第幾張卡的第幾格。有遊戲的版本：第 1 張 5 格＝羅盤，之後每張 6 格＝武功秘笈、殘頁；一般版每張都 5 格
  const slot = (n, game) => { if (!n) return { card: 1, k: 0, need: NEED }; if (!game || n <= NEED) return { card: Math.floor((n - 1) / NEED) + 1, k: (n - 1) % NEED + 1, need: NEED }; const m = n - NEED - 1; return { card: Math.floor(m / 6) + 2, k: m % 6 + 1, need: 6 }; };
  const earned = () => activated() || count() >= NEED;
  // 2026-12-25 使用者「羅盤拿到之後 印章是給跑完的才蓋章」：有遊戲的版本集滿 5 章以後，只有整段跑完（kind＝'full'）才蓋；一般版照舊
  const RULE2 = '把學習地圖走完一段，或把整個今日任務做完，就蓋一章（一天最多一章）';
  const gameOn = () => { try { return typeof Game !== 'undefined' && !!Game.lmChest && (!Game.on || !!Game.on()); } catch (e) { return false; } };
  function mark(kind) {   // 今天蓋章；今天已經有了、或還沒跑完就回 false
    if (kind !== 'full' && count() >= NEED && gameOn()) return false;
    const s = load(), k = P + tw(Date.now()); if (s[k]) return false;
    s[k] = 1; if (!save(s)) return false;
    fire(true); return true;
  }
  function activate() {
    if (activated()) return true;
    if (!earned()) return false;
    const s = load(); s.cpa = 1; if (!save(s)) return false;
    fire(); return true;
  }
  // 以前走完的：地圖存檔真的有記時間的才補（L[課].pz[第幾段]＝那一段走完的時間、fin＝整課走完的時間），其他不猜。
  // 今日任務以前沒有記「整個做完」的日子（清心印 qxd 只代表複習做完），所以不補
  (() => {
    const s = load(); let n = 0;
    for (const R of Object.values((s.lmap || {}).L || {})) for (const t of [...Object.values((R || {}).pz || {}), (R || {}).fin]) {
      if (!(+t > 1.7e12 && +t <= Date.now())) continue;
      const k = P + tw(+t); if (!s[k]) { s[k] = 1; n++; }
    }
    if (n) save(s);
  })();
  window.Compass = { slot, ruleFull: RULE2, need: NEED, ruleText: RULE, today: () => tw(Date.now()), days, count, mark, earned, activated, activate };
})();
