/* 📮 回報問題（2026-12-21 使用者）
   - 每一頁內容最下面一顆「📮 意見箱・回報問題」（12-27 起不再漂浮；首頁用原本那顆小鈕）。
     點一下展開小框打字送出；自動附上代號、哪一頁、手機或電腦、時間、哪個版本。
   - 管理員：首頁（有「開始」按鈕的那一頁）最下面多一格「📮 問題回報」，直接列出回報，可標已處理、刪除。
     是不是管理員由雲端回答（名單不寫在網頁裡）。
   - 雲端：自己另開的 worker wordshu-report（不動 jhvocab-pron）。
   - 2026-12-23 管理員回覆：送回報時多帶這台的裝置碼（隨機，存在這台）；管理員在收件格回覆後，
     同一台（或登入同一個代號）開網站時會看到 📮 上的紅點和頁面最上方的一條提示，點開看回覆，可以「再回覆」或「知道了」。 */
(function () {
  'use strict';
  if (window.Report) return;
  const API = 'https://wordshu-report.s41335.workers.dev/report';
  /*ui1222*/ const DRAFT = 'jhvocab:rpDraft', ADM = 'jhvocab:rpAdmin';
  const FUD = 'jhvocab:rpFuDraft';
  const DID = 'jhvocab:rpDid', INB = 'jhvocab:rpInbox', SENT = 'jhvocab:rpSent', MINE = 'jhvocab:rpMine';   // 12-23 回覆用
  const LS = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } return null; };
  const day = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);   // 台灣日期
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const acct = () => { const a = LS('jhvocab-sync'); return a && a.id && a.pw ? a : null; };
  function site() {
    if (window.SITE && SITE.own) return '單字術';
    if (window.WS_PLAY || /wordshu\.pages\.dev$/i.test(location.hostname)) return '單字術（遊戲頁）';
    const s = document.querySelector('script[data-ver]'), v = s ? s.dataset.ver : '';
    return v === 'jhvocab-game' ? '冒險版' : v === 'jhvocab' ? '一般版' : (v || location.hostname);
  }
  function dev() {
    const u = navigator.userAgent;
    const ipad = /iPad/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const kind = ipad ? 'iPad' : /iPhone|iPod/.test(u) ? 'iPhone' : /Android/.test(u) ? (/Mobile/.test(u) ? 'Android 手機' : 'Android 平板') : /Windows/.test(u) ? 'Windows 電腦' : /Mac/.test(u) ? 'Mac 電腦' : '其他';
    const br = /Line\//.test(u) ? 'LINE' : /FBAN|FBAV|Instagram/.test(u) ? 'FB/IG' : /Edg\//.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox/.test(u) ? 'Firefox' : /Safari/.test(u) ? 'Safari' : '其他';
    const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone ? '・主畫面App' : '';
    return `${kind}・${br}${app}・${innerWidth}×${innerHeight}`;
  }
  // RPU1_20261227 幫手試用：練習中送的回報看不出是哪一題 → 帶上哪一組、哪一種練習、第幾題、哪個字
  function spot() {
    const ov = document.querySelector('.gw-ov h2'); if (ov) return [ov.textContent.trim()];
    if (document.body.classList.contains('exam-on')) { let h = ''; try { h = document.getElementById('examFrame').contentDocument.querySelector('h1, h2').textContent.trim(); } catch (e) { /* 別的網站嵌的讀不到 */ } return ['考卷', h]; }
    const vis = q => [...document.querySelectorAll(q)].find(o => o.getClientRects().length), tx = o => o ? o.textContent.replace(/[🔧✏️]/gu, '').replace(/\s+/g, ' ').trim() : '';
    const pr = vis('.pr');
    if (pr) return [tx(pr.querySelector('.pr-ttl')), tx(pr.querySelector('.pr-head > span:last-child')), tx(pr.querySelector('.pr-word'))];
    if (vis('.cnr-play #cnrWord')) { const n = document.getElementById('cnrName'), g = /現在：([^）]+)/.exec(n && n.title || ''); return [g ? g[1] : '', tx(vis('.cnr-st.on')), tx(document.getElementById('cnrProg')), tx(document.getElementById('cnrWord'))]; }
    const gr = vis('.gr-bar'); return gr ? [tx(gr.nextElementSibling)] : [];
  }
  function page() {
    const tab = document.querySelector('.cnr-tabs [data-tab].primary');
    const home = !!document.getElementById('startBtn'), h = home ? null : document.querySelector('#app h2, main h2');
    const bits = [home ? '首頁' : '', tab && tab.textContent.trim(), h && h.textContent.trim(), ...spot()].filter(Boolean).map(s => s.slice(0, 40));
    return (bits.length ? bits.join('／') + '｜' : '') + location.pathname + location.hash;
  }
  // 這台的裝置碼：第一次隨機產生 128 位元，之後沿用（只用來收管理員回覆）
  let didMem = '';   // 存不進 localStorage（無痕模式）時，至少這一頁用同一個
  function did() {
    let d = LS(DID) || didMem;
    if (!/^[0-9a-f]{32}$/.test(d || '')) { d = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); LS(DID, d); }
    return (didMem = d);
  }
  const who = () => { const a = acct(); return a ? { did: did(), id: a.id, pw: a.pw } : { did: did() }; };
  async function call(body) {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    let j = null; try { j = await r.json(); } catch (e) { j = null; }
    return { ok: r.ok, status: r.status, j: j || {} };
  }

  const css = document.createElement('style');
  css.textContent = `#rpFoot { max-width:640px; margin:18px auto 0; padding:0 16px 18px; text-align:center; }
#rpFoot[hidden] { display:none; }
#rpFoot button { position:relative; background:none; border:1px solid #c9d6ee; border-radius:10px; padding:9px 16px; font:700 14px/1.2 sans-serif; color:#2f5fa8; cursor:pointer; }
#rpFoot.slim { margin:0 auto; padding:0 !important; height:26px; }
#rpFoot .rp-src { display:block; width:max-content; margin:8px auto 0; font:13px/1.4 sans-serif; color:#6b7a94; }
#rpFoot.slim .rp-src { display:none; }
#rpFoot.slim button { border:0; padding:0 14px; height:26px; font-size:12px; }
.rp-strip { display:none; }
.novel-full > .rp-strip { display:block; width:100%; height:26px; margin:0; padding:0; border:0; background:#eef3fb; font:700 12px/26px sans-serif; color:#2f5fa8; text-align:center; cursor:pointer; }
.exam-wrap.novel-full:has(> .rp-strip) #examFrame, .novel-wrap.novel-full:has(> .rp-strip) #novelFrame { height:calc(100% - 26px) !important; }
.rp-in { text-align:center; padding:6px 16px 24px; }
.rp-in button { background:none; border:1px solid #c9d6ee; border-radius:10px; padding:9px 16px; font:700 14px/1.2 sans-serif; color:#2f5fa8; cursor:pointer; }
#rpBox { position:fixed; z-index:2147483300; inset:0; background:rgba(0,0,0,.35); display:flex; align-items:center; justify-content:center; padding:12px; }
@media (max-width:700px) { #rpBox { align-items:flex-start; padding-top:10vh; } }
#rpBox .rp-card { background:#fff; color:#222; border-radius:16px; width:min(440px,100%); padding:16px; box-shadow:0 10px 30px rgba(0,0,0,.3); font:16px/1.5 sans-serif; }
#rpBox h3 { margin:0 0 6px; font-size:18px; }
#rpBox textarea { width:100%; box-sizing:border-box; min-height:130px; font:16px/1.5 sans-serif; padding:8px; border:1px solid #bbb; border-radius:10px; resize:vertical; }
#rpBox .rp-row { display:flex; gap:8px; justify-content:flex-end; align-items:center; margin-top:10px; }
#rpBox .rp-row .rp-n { margin-right:auto; color:#888; font-size:13px; }
#rpBox button { font:700 16px sans-serif; border-radius:10px; padding:9px 16px; border:1px solid #bbb; background:#f3f3f3; color:#333; cursor:pointer; }
#rpBox button.rp-go { background:#2f6fde; border-color:#2f6fde; color:#fff; }
#rpBox button:disabled { opacity:.5; }
#rpBox .rp-msg { margin-top:8px; font-size:14px; min-height:1em; }
#rpBox .rp-msg.err { color:#c0392b; } #rpBox .rp-msg.ok { color:#1e8449; font-weight:700; }
#rpBox .rp-card { max-height:100%; overflow-y:auto; box-sizing:border-box; }
#rpBox .rp-card > .rp-row:last-child { position:sticky; bottom:-16px; background:#fff; margin:6px -16px -16px; padding:8px 16px 14px; }
#rpBox.tight { align-items:flex-start; padding-top:10px; padding-bottom:10px; }
#rpBox.tight .rp-card > textarea { min-height:84px; }
#rpBox .rp-ok1 { text-align:center; padding:10px 0 4px; }
#rpBox .rp-ok1 b { display:block; font-size:22px; color:#1e8449; margin-bottom:6px; }
#rpBox .rp-pics { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:8px; }
#rpBox .rp-pics .rp-add { font-size:14px; padding:7px 12px; }
#rpBox .rp-pic { position:relative; width:58px; height:76px; }
#rpBox .rp-pic img { width:100%; height:100%; object-fit:cover; border:1px solid #bbb; border-radius:8px; display:block; }
#rpBox .rp-pic button { position:absolute; top:-8px; right:-8px; width:26px; height:26px; padding:0; border-radius:50%; background:#6b6f7a; color:#fff; border:2px solid #fff; font-size:12px; line-height:20px; }
#rpBox .rp-pt { color:#777; font-size:12px; line-height:1.4; margin:6px 0 0; }
#rpAdmin .rp-ims { display:flex; flex-wrap:wrap; gap:8px; margin:6px 0; }
#rpAdmin .rp-ims img { height:120px; max-width:160px; object-fit:cover; border:1px solid #bbb; border-radius:8px; cursor:zoom-in; }
#rpBig { position:fixed; inset:0; z-index:2147483301; background:rgba(0,0,0,.85); overflow:auto; padding:12px; box-sizing:border-box; text-align:center; cursor:zoom-out; }
#rpBig img { max-width:100%; }
#rpBox .rp-tip { color:#777; font-size:13px; margin:0 0 8px; }
#rpHome { display:block; margin:10px auto 0; background:none; border:1px solid #c9d6ee; border-radius:10px; padding:6px 14px; font:700 14px sans-serif; color:#2f5fa8; cursor:pointer; }
#rpAdmin { margin:14px auto; max-width:640px; text-align:left; }
#rpAdmin h3 { margin:0 0 8px; display:flex; align-items:center; gap:8px; font-size:18px; }
#rpAdmin .rp-badge { background:#e74c3c; color:#fff; border-radius:999px; font-size:13px; padding:1px 8px; }
#rpAdmin .rp-badge.zero { background:#aaa; }
#rpAdmin .rp-it { border-top:1px solid #e3e3e3; padding:8px 0; }
#rpAdmin .rp-it.done { opacity:.45; }
#rpAdmin .rp-meta { font-size:12px; color:#777; word-break:break-all; }
#rpAdmin .rp-txt { white-space:pre-wrap; word-break:break-word; margin:4px 0; font-size:15px; }
#rpAdmin .rp-act { display:flex; gap:6px; }
#rpAdmin .rp-act button { font-size:13px; padding:4px 10px; }
#rpAdmin .rp-more { font-size:12px; color:#2f6fde; background:none; border:0; padding:0; cursor:pointer; }
.rp-dot { position:absolute; top:-6px; left:-6px; min-width:18px; height:18px; box-sizing:border-box; padding:0 4px; border-radius:9px; background:#e74c3c; color:#fff; border:2px solid #fff; font:700 10px/14px sans-serif; text-align:center; pointer-events:none; }
#rpHome { position:relative; }
#rpNote { box-sizing:border-box; max-width:640px; margin:8px auto 0; width:calc(100% - 24px); display:flex; align-items:center; justify-content:space-between; gap:6px; background:#fff8e1; color:#7a4a00; border:2px solid #f0c36d; border-radius:12px; padding:8px 8px 8px 14px; font:700 14px/1.3 sans-serif; cursor:pointer; }
#rpNote .rp-nx { background:none; border:0; color:#a0742a; font:700 15px sans-serif; padding:2px 6px; cursor:pointer; }
#rpBox .rp-list { max-height:min(60vh,520px); overflow:auto; margin:0 -4px; padding:0 4px; }
#rpBox .rp-th { border:1px solid #e3e6ee; border-radius:12px; padding:10px; margin:0 0 10px; }
#rpBox .rp-th.new { border-color:#f0c36d; background:#fffcf2; }
#rpBox .rp-who { font-size:12px; color:#888; }
#rpBox .rp-who b { color:#555; }
#rpBox .rp-mine, .rp-bub { white-space:pre-wrap; word-break:break-word; font-size:15px; border-radius:10px; padding:6px 10px; margin:2px 0 8px; }
#rpBox .rp-mine { background:#f1f3f7; color:#444; }
.rp-bub.a { background:#e8f1ff; color:#1d3f75; }
.rp-bub.u { background:#f1f3f7; color:#333; }
#rpBox .rp-th .rp-row { margin-top:4px; }
#rpBox .rp-th button { font-size:14px; padding:6px 12px; }
#rpBox .rp-th textarea { min-height:80px; margin-top:6px; }
#rpBox .rp-new { color:#c0392b; font-size:12px; font-weight:700; margin-left:6px; }
#rpBox .rp-inb { display:block; width:100%; margin:0 0 8px; background:#fff8e1; border-color:#f0c36d; color:#7a4a00; font-size:14px; }
#rpAdmin .rp-thr { margin:4px 0; }
#rpAdmin .rp-fu { background:#e67e22; color:#fff; border-radius:999px; font-size:11px; padding:1px 7px; margin-left:6px; }
#rpAdmin .rp-rbox { margin:6px 0; }
#rpAdmin .rp-rbox textarea { width:100%; box-sizing:border-box; min-height:70px; font:16px/1.5 sans-serif; padding:6px; border:1px solid #bbb; border-radius:8px; }
#rpAdmin .rp-st { font-size:12px; color:#1e8449; margin-left:auto; align-self:center; }
#rpAdmin .rp-st.no { color:#999; } #rpAdmin .rp-st.warn { color:#c0392b; }`;
  document.head.appendChild(css);

  /* ---------- 頁面最下方的「📮 意見箱」（RPF1_20261227 使用者：意見箱不要漂著，嵌在下方） ---------- */
  let el = null;
  const inPrac = () => !!(document.querySelector('.cnr-play, .pr, #fc, .sp-full, .rd-in') || document.body.matches('.sp-full, .rd-in') || document.fullscreenElement || document.webkitFullscreenElement);
  const fsHost = () => { const f = document.fullscreenElement || document.webkitFullscreenElement; return f && f.tagName !== 'VIDEO' && f.tagName !== 'IFRAME' ? f : document.body; };   // 全螢幕時只看得到全螢幕那一塊：視窗跟著搬進去
  function mount() {
    inlets();
    const app = document.getElementById('app'); if (!app) return;
    if (!el) {
      el = document.createElement('div'); el.id = 'rpFoot';
      el.innerHTML = '<button type="button">📮 意見箱・回報問題</button><a class="rp-src" href="sources.html" target="_blank" rel="noopener">資料來源</a>';   // OWN1_20270101
      el.firstChild.onclick = () => open();
    }
    if (app.nextElementSibling !== el) app.after(el);   // 接在內容後面（不放進 #app，換頁重畫時不會被清掉）
    el.hidden = !!document.getElementById('rpHome');   // 首頁已經有自己的「📮 回報問題」
    const bar = document.querySelector('.lkp-go');   // 有固定在底部的大按鈕時多留一段，才不會被蓋住
    el.style.paddingBottom = bar ? bar.offsetHeight + 12 + 'px' : '';
    const nf = document.getElementById('novelFrame'), w = nf && nf.closest('.novel-wrap');
    el.classList.toggle('slim', !!(w && w.offsetParent));   // 閱讀分頁：故事框貼到螢幕底，下面只留細細一條（cnnread.js 的 fit 會讓出這個高度）
    const fs = document.querySelector('.fk-full #fkShop');   // 靈魚池整頁都是水，沒有最下面：放在「商店」旁邊同一排
    if (fs && !document.getElementById('rpFish')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'rpFish'; b.className = fs.className; b.style.position = 'relative'; b.textContent = '📮 意見箱'; b.onclick = () => open(); fs.after(b); }
  }
  // RPB1_20261227 蓋滿畫面的地方看不到最下面那顆 → 各自放一個：考卷／全螢幕閱讀最下面一條、英雄榜和境界頁的最後面
  function inlets() {
    document.querySelectorAll('.exam-wrap.novel-full, .novel-wrap.novel-full').forEach(w => {
      if (w.querySelector('.rp-strip')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'rp-strip'; b.textContent = '📮 意見箱・回報問題'; b.onclick = () => open(); w.appendChild(b);
    });
    document.querySelectorAll('.gw-ov').forEach(o => {
      if (o.querySelector('.rp-in')) return;
      const d = document.createElement('div'); d.className = 'rp-in'; d.innerHTML = '<button type="button">📮 意見箱・回報問題</button>'; d.firstChild.onclick = () => open(); o.appendChild(d);
    });
  }
  window.addEventListener('message', e => {
    const t = e.data && e.data.type; if (t === 'wordshu-exam-view') return void setTimeout(inlets, 60);
    if (t !== 'wordshu-report') return;
    const f = document.getElementById('novelFrame'); if (!f || e.source !== f.contentWindow) return;   // 閱讀全螢幕裡的那顆：先離開全螢幕，不然看不到意見箱
    const fs = document.fullscreenElement || document.webkitFullscreenElement;
    if (fs) { try { const q = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (q && q.catch) q.catch(() => {}); } catch (x) { /* */ } setTimeout(open, 350); } else open();
  });
  const slimH = () => { mount(); return el && !el.hidden && el.classList.contains('slim') ? el.offsetHeight : 0; };
  // 首頁的入口
  function homeLink() {
    const st = document.getElementById('startBtn');
    if (!st || document.getElementById('rpHome')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'rpHome'; b.textContent = '📮 回報問題';
    b.onclick = () => open();
    const s = document.createElement('a'); s.href = 'sources.html'; s.target = '_blank'; s.rel = 'noopener'; s.textContent = '資料來源'; s.style.cssText = 'font:13px/1.4 sans-serif;color:#6b7a94;align-self:center'; setTimeout(() => { if (b.isConnected) b.after(s); }, 0);
    const host = st.closest('#app, main, .screen') || st.parentElement.parentElement;
    const adm = document.getElementById('rpAdmin');
    if (adm && adm.parentNode === host) host.insertBefore(b, adm); else host.appendChild(b);
  }
  function tip(s) {
    if (typeof window.toast === 'function') { try { window.toast(s, 2600); return; } catch (e) { /* */ } }
    const d = document.createElement('div'); d.textContent = s;
    d.style.cssText = 'position:fixed;left:50%;bottom:80px;transform:translateX(-50%);background:rgba(0,0,0,.8);color:#fff;padding:8px 14px;border-radius:10px;z-index:9999;font:15px sans-serif;max-width:86vw;text-align:center';
    document.body.appendChild(d); setTimeout(() => d.remove(), 2600);
  }

  /* ---------- 意見箱開著時（RPK1_20261227 使用者：練習中打開意見箱不能打字） ----------
     鍵盤只給意見箱：練習、遊戲的快捷鍵（1–4、a–z、空白、Enter、方向鍵）都收不到；焦點被搶走就拿回來。
     後面的練習先停住（按它自己的「暫停」、影片聲音也停），關掉後再繼續。 */
  const boxNow = () => document.getElementById('rpBox');
  const seen = o => !!(o && o.getClientRects().length);
  function refocus(b) { const t = [...b.querySelectorAll('textarea')].find(seen) || b.querySelector('button'); if (t) t.focus(); }
  ['keydown', 'keypress', 'keyup'].forEach(k => window.addEventListener(k, e => {
    const b = boxNow(), t = e.target, own = t && t.closest && t.closest('#rpBox, #rpAdmin textarea');
    if (!b && !own) return;
    e.stopImmediatePropagation();
    if (b && k === 'keydown' && e.key === 'Escape' && !e.isComposing && e.keyCode !== 229) {   // Esc：先關放大的圖，再關意見箱（打到一半的字會留著）
      const g = document.getElementById('rpBig'), x = b.querySelector('.rp-no'); if (g) g.remove(); else if (x) x.click(); return;
    }
    if (!own && k === 'keydown' && !e.ctrlKey && !e.metaKey && !e.altKey) refocus(b);
  }, true));
  document.addEventListener('focusin', e => { const b = boxNow(); if (b && e.target.closest && !e.target.closest('#rpBox, #rpBig')) refocus(b); }, true);
  // 手機鍵盤跳出來時，視窗縮在看得到的範圍裡（送出鍵才不會被蓋住）
  function fitBox(b) {
    const v = window.visualViewport;
    const f = () => {
      if (!b.isConnected) { if (v) { v.removeEventListener('resize', f); v.removeEventListener('scroll', f); } window.removeEventListener('resize', f); return; }
      const h = v ? v.height : innerHeight; b.style.bottom = 'auto'; b.style.top = (v ? v.offsetTop : 0) + 'px'; b.style.height = h + 'px'; b.style.boxSizing = 'border-box'; b.classList.toggle('tight', h < 640);
    };
    if (v) { v.addEventListener('resize', f); v.addEventListener('scroll', f); } window.addEventListener('resize', f); f();
  }
  // RPB1_20261227 程式直接播、沒放在畫面上的聲音（new Audio）也記著，才停得住
  const loose = new Set();
  { const P = HTMLMediaElement.prototype, play = P.play; P.play = function () { if (!this.isConnected) { if (loose.size > 30) loose.forEach(m => { if (m.paused) loose.delete(m); }); loose.add(this); } return play.apply(this, arguments); }; }
  const tell = on => document.querySelectorAll('#novelFrame').forEach(f => { try { f.contentWindow.postMessage({ type: 'wordshu-hold', on }, '*'); } catch (e) { /* */ } });   // 閱讀的朗讀在內嵌的那一頁裡
  let frz = 0, release = null;
  function freeze() {
    histIn();
    new MutationObserver((_, o) => { if (!boxNow()) { o.disconnect(); if (release) release(); } }).observe(boxNow().parentNode, { childList: true });
    if (frz) return;
    let btn = false; const med = new Set();
    const pb = () => [...document.querySelectorAll('.pr-quit, #cnrPause')].find(seen);
    release = () => {
      clearInterval(frz); frz = 0; release = null; histOut();
      const b = pb(); if (btn && b && /繼續/.test(b.textContent)) b.click();
      med.forEach(m => { if (m.paused && (m.isConnected || !btn)) { const q = m.play(); if (q && q.catch) q.catch(() => {}); } });
      tell(false);
    };
    const step = () => {
      if (!boxNow()) return release && release();
      const b = pb();
      if (b && /暫停/.test(b.textContent)) { b.click(); btn = true; }
      [...document.querySelectorAll('video, audio'), ...loose].forEach(m => { if (!m.paused && !m.ended) { med.add(m); m.pause(); } });
      tell(true);
    };
    frz = setInterval(step, 250); step();
  }
  /* 手機返回鍵先關意見箱（RPB1_20261227）：打開時多放一筆歷史，按返回＝拿掉這一筆、關意見箱，後面那一頁完全不知道；
     用按鈕關掉的話，自己把這一筆退掉。left＝退不掉、留在中間的那一筆（關掉的同時後面又換了頁），之後經過時自動跳過 */
  let hs = 0, eat = 0, left = 0;
  const skip = () => { eat = Date.now(); history.back(); };
  function histIn() { if (hs) return; try { const id = Date.now(); history.pushState({ ...(history.state || {}), rpBox: id }, ''); hs = id; } catch (e) { /* */ } }
  function histOut() { if (!hs) return; const id = hs; hs = 0; if (history.state && history.state.rpBox === id) skip(); else left = id; }
  window.addEventListener('popstate', e => {
    const id = e.state && e.state.rpBox;
    if (eat && Date.now() - eat < 1500) { eat = 0; e.stopImmediatePropagation(); return; }
    eat = 0;
    if (hs) {
      e.stopImmediatePropagation(); hs = 0;
      const g = document.getElementById('rpBig'), b = boxNow();
      if (g) g.remove(); else if (b) { const x = b.querySelector('.rp-no'); if (x) x.click(); else b.remove(); }
      if (boxNow()) histIn();   // 剛才只關掉放大的圖，或正在送出：意見箱還開著
      return;
    }
    if (!id) return;
    if (id === left) { left = 0; setTimeout(skip, 0); return; }   // 從後面那一頁退回來：照常處理，再跳過這一筆
    e.stopImmediatePropagation(); skip();   // 按「下一頁」回到關掉的意見箱：不要
  }, true);

  function thanks(box, more) {
    const c = box.querySelector('.rp-card'); if (!c) return;
    c.innerHTML = `<div class="rp-ok1"><b>✅ 已收到，謝謝！</b>${more ? `<p class="rp-tip" style="color:#c0392b">${esc(more)}</p>` : ''}<p class="rp-tip">管理員回覆時，頁面最上面會出現提示。</p></div><div class="rp-row" style="justify-content:center"><button type="button" class="rp-no rp-go">關閉</button></div>`;
    const x = c.querySelector('.rp-no'); x.onclick = () => box.remove(); x.focus();
    setTimeout(() => box.remove(), more ? 8000 : 4000);
  }

  /* ---------- 附截圖（RPS1_20261227 使用者：讓他也能送截圖） ---------- */
  const PIC_N = 3, PIC_MAX = 250000;   // 每張縮到 25 萬字（約 190KB）以內；雲端上限是 40 萬字
  let pics = [];   // 還沒送出的圖（base64）；關掉視窗再打開還在，送出後清空
  // 在手機上先縮小、重存成 JPEG（順便去掉照片裡的拍攝地點等資料）
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      const w0 = im.naturalWidth, h0 = im.naturalHeight; if (!w0 || !h0) throw new Error('size');
      for (const [px, q] of [[3.5e6, .75], [2e6, .65], [1.2e6, .6], [7e5, .55], [3.5e5, .5]]) {   // 照總點數縮，長截圖的字才看得清楚
        const k = Math.min(1, Math.sqrt(px / (w0 * h0)), 8000 / Math.max(w0, h0)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        const d = c.toDataURL('image/jpeg', q).split(',')[1] || '';
        if (d.startsWith('/9j/') && d.length <= PIC_MAX) return d;
      }
      throw new Error('big');
    } finally { URL.revokeObjectURL(url); }
  }
  const src = d => 'data:image/jpeg;base64,' + d;
  function big(d) {
    const o = document.createElement('div'); o.id = 'rpBig'; const i = document.createElement('img'); i.src = src(d); i.alt = '截圖'; o.appendChild(i);
    o.onclick = () => o.remove(); fsHost().appendChild(o);
  }

  /* ---------- 展開打字 ---------- */
  function open(write) {
    if (document.getElementById('rpBox')) return;
    if (!write && unread()) return openInbox();   // 有新回覆：先看回覆
    const a = acct(), ni = inboxItems().length, pg = page(), at = pg.split('｜').slice(0, -1).join('｜');   // 打開那一刻在哪一題
    const box = document.createElement('div'); box.id = 'rpBox';
    box.innerHTML = `<div class="rp-card" role="dialog" aria-label="回報問題">
      <h3>📮 回報問題</h3>
      ${ni ? `<button type="button" class="rp-inb">📬 看管理員的回覆（${ni}）</button>` : ''}
      <p class="rp-tip">哪裡怪怪的、哪個字不對、哪個按鈕按不了，都可以寫。會一起送出：${a ? '你的代號' : '（訪客）'}、現在這一頁${at ? '（' + esc(at) + '）' : ''}、${esc(dev().split('・').slice(0, 2).join('・'))}。</p>
      <textarea maxlength="1000" placeholder="例如：今日任務第 3 組，按「下一題」沒反應"></textarea>
      <div class="rp-pics"></div><input type="file" accept="image/*" multiple hidden>
      <p class="rp-pt">截圖最多 3 張，只有管理員看得到，60 天後自動刪除。送出前請看一下，別拍到密碼或個人資料。</p>
      <div class="rp-msg"></div>
      <div class="rp-row"><span class="rp-n">0 / 1000</span><button type="button" class="rp-no">取消</button><button type="button" class="rp-go">送出</button></div>
    </div>`;
    fsHost().appendChild(box); fitBox(box); freeze();
    const ta = box.querySelector('textarea'), n = box.querySelector('.rp-n'), msg = box.querySelector('.rp-msg'), go = box.querySelector('.rp-go');
    ta.value = LS(DRAFT) || '';
    const cnt = () => { n.textContent = ta.value.length + ' / 1000'; };
    cnt();
    ta.oninput = () => { cnt(); LS(DRAFT, ta.value || null); };
    const pb = box.querySelector('.rp-pics'), fi = box.querySelector('input[type=file]');
    let busy = false, sending = false;   // 處理圖片或送出中：不給關，免得畫面和真正送出的圖對不起來
    const say = t => { msg.className = 'rp-msg err'; msg.textContent = t; };
    const drawPics = () => {
      pb.innerHTML = pics.map((d, i) => `<div class="rp-pic"><img alt="截圖 ${i + 1}"><button type="button" data-i="${i}" aria-label="拿掉第 ${i + 1} 張">✕</button></div>`).join('') + (pics.length < PIC_N ? `<button type="button" class="rp-add"${busy ? ' disabled' : ''}>${busy ? '處理中…' : '📷 加截圖'}</button>` : '');
      pb.querySelectorAll('img').forEach((im, i) => { im.src = src(pics[i]); im.onclick = () => big(pics[i]); });
      pb.querySelectorAll('.rp-pic button').forEach(x => { x.onclick = () => { if (go.disabled) return; pics.splice(+x.dataset.i, 1); drawPics(); }; });
      const ad = pb.querySelector('.rp-add'); if (ad) ad.onclick = () => { if (!go.disabled) fi.click(); };
    };
    fi.onchange = async () => {
      const fs = [...fi.files]; fi.value = ''; if (!fs.length) return;
      busy = go.disabled = true; msg.textContent = ''; drawPics();
      let bad = 0; const over = fs.length > PIC_N - pics.length;
      for (const f of fs.slice(0, PIC_N - pics.length)) { try { pics.push(await shrink(f)); } catch (e) { bad++; } }
      busy = go.disabled = false; drawPics();
      if (bad) say('有圖片讀不出來，請改用截圖或 JPG、PNG'); else if (over) say('最多 3 張，多的沒有加進來');
    };
    drawPics();
    const close = () => { if (!busy && !sending) box.remove(); };
    box.querySelector('.rp-no').onclick = close;
    box.addEventListener('click', e => { if (e.target === box) close(); });
    const ib = box.querySelector('.rp-inb'); if (ib) ib.onclick = () => { if (busy || sending) return; close(); openInbox(); };
    go.onclick = async () => {
      const text = ta.value.trim();
      if (!text) { msg.className = 'rp-msg err'; msg.textContent = '請先寫下遇到的問題'; ta.focus(); return; }
      sending = go.disabled = true; go.textContent = '送出中…'; msg.className = 'rp-msg'; msg.textContent = '';
      const ac = acct();
      try {
        const r = await Promise.race([new Promise((_, no) => setTimeout(() => no(new Error('slow')), 60000)), call({ act: 'send', text, imgs: pics.length ? pics : undefined, did: did(), pw: ac ? ac.pw : undefined, meta: { id: ac ? ac.id : '', site: site(), page: pg, dev: dev(), ua: navigator.userAgent } })]);
        if (!r.ok) throw new Error(r.status === 429 ? 'limit' : 'fail');
        LS(SENT, 1); if (r.j.rid) LS(MINE, [r.j.rid].concat(LS(MINE) || []).slice(0, 50));   // 記住這台送過哪幾則（收回覆用）
        sending = false; const lost = pics.length - (+r.j.imgs || 0); pics = [];
        LS(DRAFT, null); ta.value = '';
        thanks(box, lost > 0 ? '文字收到了，但有 ' + lost + ' 張圖沒存到（今天的圖片可能滿了）' : '');
      } catch (e) {
        msg.className = 'rp-msg err'; msg.textContent = e.message === 'limit' ? '今天送太多次了，明天再試' : pics.length ? '送出失敗。請再試一次，還是不行就先拿掉截圖再送' : '送出失敗，請稍後再試';
        sending = go.disabled = false; go.textContent = '送出';
      }
    };
    setTimeout(() => ta.focus(), 50);
  }

  /* ---------- 12-23 收管理員回覆 ---------- */
  const fmt = t => { const d = new Date(t + 8 * 36e5); return d.toISOString().slice(5, 16).replace('T', ' '); };
  const myKey = () => { const a = acct(); return a ? a.id : ''; };
  const inboxItems = () => { const c = LS(INB); return c && c.key === myKey() && Array.isArray(c.items) ? c.items : []; };
  const unread = () => inboxItems().filter(x => x.unread).length;
  let inbBusy = false, inbFirst = true, inbTry = 0;
  async function checkInbox(force) {
    if (inbBusy || (!force && Date.now() - inbTry < 60000)) return;   // 失敗了也不要每 1.5 秒一直問
    const c = LS(INB), age = c && c.key === myKey() ? Date.now() - (c.t || 0) : Infinity;
    if (!force && age < (inbFirst ? 60000 : 600000)) { inbFirst = false; return; }   // 開頁時查一次（一分鐘內剛查過就不查），之後最多十分鐘一次
    if (!force && !acct() && !LS(SENT) && !inboxItems().length) { inbFirst = false; return; }   // 沒登入、這台也沒送過：不用查
    inbBusy = true; inbFirst = false; inbTry = Date.now();
    try {
      const key = myKey(), r = await call({ act: 'inbox', rids: LS(MINE) || [], ...who() });
      if (r.ok && key === myKey()) LS(INB, { t: Date.now(), key, items: r.j.items || [] });
      else inbTry = Date.now() + 9 * 60000;   // 雲端說不行：十分鐘後再試
    } catch (e) { inbTry = Date.now() + 4 * 60000; /* 連不上：五分鐘後再試 */ }
    inbBusy = false;
    dots();
  }
  function dots() {
    const n = unread();
    [el && el.firstChild, document.getElementById('rpHome'), document.getElementById('rpFish')].forEach(b => {
      if (!b) return;
      let d = b.querySelector('.rp-dot');
      if (n && !d) { d = document.createElement('span'); d.className = 'rp-dot'; b.insertBefore(d, b.firstChild); }
      if (!n && d) d.remove();
      if (n && d) d.textContent = n > 9 ? '9+' : String(n);
    });
    note(n);
  }
  // 頁面最上方的一條提示（排在內容裡，不漂浮）：有新回覆才出現，練習中不出現；按 ✕ 收起，直到又有新的回覆
  function note(n) {
    let nt = document.getElementById('rpNote');
    const sig = inboxItems().filter(x => x.unread).map(x => x.rid + ':' + x.th.length).join(',');
    let shut = ''; try { shut = sessionStorage.getItem('jhvocab:rpNoteX') || ''; } catch (e) { /* */ }
    const app = document.getElementById('app'), want = n && app && !inPrac() && !document.getElementById('rpBox') && shut !== sig;
    if (!want) { if (nt) nt.remove(); return; }
    if (!nt) {
      nt = document.createElement('div'); nt.id = 'rpNote'; nt.setAttribute('role', 'status');
      nt.innerHTML = '<span>📮 管理員回覆了你的回報，點這裡看</span><button type="button" class="rp-nx" aria-label="收起">✕</button>';
      nt.onclick = e => { if (e.target.closest('.rp-nx')) { try { sessionStorage.setItem('jhvocab:rpNoteX', sig); } catch (_) { /* */ } nt.remove(); return; } nt.remove(); openInbox(); };
      app.before(nt);
    }
  }
  function openInbox() {
    const old = document.getElementById('rpBox'); if (old) old.remove();
    const nn = document.getElementById('rpNote'); if (nn) nn.remove();
    const box = document.createElement('div'); box.id = 'rpBox';
    fsHost().appendChild(box); fitBox(box); freeze();
    const close = () => { box.remove(); dots(); };
    box.addEventListener('click', e => { if (e.target === box) close(); });
    const draw = () => {
      const items = inboxItems().slice().sort((p, q) => (q.unread ? 1 : 0) - (p.unread ? 1 : 0));
      box.innerHTML = `<div class="rp-card" role="dialog" aria-label="管理員的回覆">
        <h3>📬 管理員的回覆</h3>
        <div class="rp-list">${items.length ? items.map(x => `<div class="rp-th${x.unread ? ' new' : ''}" data-rid="${esc(x.rid)}">
          <div class="rp-who"><b>你寫的</b>・${esc(fmt(x.t))}${x.unread ? '<span class="rp-new">● 新回覆</span>' : ''}</div>
          <div class="rp-mine">${esc(x.text)}</div>
          ${(x.th || []).map(m => `<div class="rp-who"><b>${m.by === 'a' ? '📮 管理員' : '你'}</b>・${esc(fmt(m.t))}</div><div class="rp-bub ${m.by === 'a' ? 'a' : 'u'}">${esc(m.text)}</div>`).join('')}
          <div class="rp-fu" hidden><textarea maxlength="1000" placeholder="想再說明或追問，寫在這裡"></textarea></div>
          <div class="rp-msg"></div>
          <div class="rp-row"><button type="button" class="rp-again">再回覆</button>${x.unread ? '<button type="button" class="rp-go rp-ok">知道了</button>' : ''}</div>
        </div>`).join('') : '<p class="rp-tip">目前沒有回覆。</p>'}</div>
        <div class="rp-row"><button type="button" class="rp-write">寫新的回報</button><button type="button" class="rp-no">關閉</button></div>
      </div>`;
      box.querySelector('.rp-no').onclick = close;
      box.querySelector('.rp-write').onclick = () => { box.remove(); open(true); };
      box.querySelectorAll('.rp-th').forEach(th => {
        const rid = th.dataset.rid, msg = th.querySelector('.rp-msg'), fu = th.querySelector('.rp-fu'), ta = fu.querySelector('textarea'), again = th.querySelector('.rp-again'), ok = th.querySelector('.rp-ok');
        ta.value = (LS(FUD) || {})[rid] || '';   // 追問打到一半關掉：草稿留著
        const keep = v => { const d = LS(FUD) || {}; if (v) d[rid] = v; else delete d[rid]; LS(FUD, Object.keys(d).length ? d : null); };
        ta.oninput = () => keep(ta.value);
        const bad = t => { msg.className = 'rp-msg err'; msg.textContent = t; };
        if (ok) ok.onclick = async () => {
          ok.disabled = true;
          const r = await call({ act: 'seen', rid, ...who() }).catch(() => null);
          if (!r || !r.ok) { ok.disabled = false; return bad('沒連上，請再試一次'); }
          const c = LS(INB); if (c) { c.items.forEach(y => { if (y.rid === rid) y.unread = false; }); LS(INB, c); }
          draw(); dots();
        };
        again.onclick = async () => {
          if (fu.hidden) { fu.hidden = false; again.textContent = '送出'; again.classList.add('rp-go'); if (ok) ok.hidden = true; ta.focus(); return; }
          const text = ta.value.trim();
          if (!text) { bad('請先寫下要說的話'); ta.focus(); return; }
          again.disabled = true; again.textContent = '送出中…';
          const r = await call({ act: 'followup', rid, text, ...who() }).catch(() => null);
          if (!r || !r.ok) { again.disabled = false; again.textContent = '送出'; return bad(r && r.j.error === 'too many' ? '這則已經聊很多了，請寫新的回報' : r && r.status === 429 ? '今天送太多次了，明天再試' : '送出失敗，請稍後再試'); }
          keep(''); await checkInbox(true); draw();
          const m2 = box.querySelector(`.rp-th[data-rid="${CSS.escape(rid)}"] .rp-msg`); if (m2) { m2.className = 'rp-msg ok'; m2.textContent = '已送出，管理員會看到'; }
        };
      });
    };
    draw();
    checkInbox(true).then(() => { if (box.isConnected && !box.querySelector('.rp-fu:not([hidden])')) draw(); });   // 拿最新的再畫一次（正在打字就不動）
  }

  /* ---------- 管理員：首頁最下面的「📮 問題回報」 ---------- */
  let admBusy = false;
  async function adminCard() {
    const start = document.getElementById('startBtn');
    if (!start || document.getElementById('rpAdmin') || admBusy) return;
    const a = acct(); if (!a) return;
    const c = LS(ADM);
    if (c && c.id === a.id && !c.ok && Date.now() - (c.t || 0) < 86400000) return;   // 不是管理員：一天問一次
    admBusy = true;
    let r = null;
    try { r = await call({ act: 'list', id: a.id, pw: a.pw }); } catch (e) { r = null; }
    admBusy = false;
    if (r && (r.ok || r.status === 403)) LS(ADM, { id: a.id, ok: r.ok, t: Date.now() });
    if (!r || !r.ok) return;
    const st2 = document.getElementById('startBtn');
    if (!st2 || document.getElementById('rpAdmin')) return;
    const host = st2.closest('#app, main, .screen') || st2.parentElement.parentElement;
    const card = document.createElement('div'); card.id = 'rpAdmin'; card.className = 'card';
    host.appendChild(card);
    render(card, r.j);
  }
  function render(card, j) {
    const items = j.items || [];
    const open = items.filter(x => !x.done).length;
    card.innerHTML = `<h3>📮 問題回報 <span class="rp-badge${open ? '' : ' zero'}">${open} 未處理</span><button type="button" class="btn rp-rf" style="margin-left:auto;font-size:13px;padding:3px 10px">重新整理</button></h3>
      ${items.length ? '' : '<p class="muted">目前沒有回報。</p>'}
      ${items.map(x => `<div class="rp-it${x.done ? ' done' : ''}" data-rid="${esc(x.rid)}">
        <div class="rp-meta">${esc(fmt(x.t))}・<b>${esc(x.id)}</b>${x.dh === undefined && x.cs !== undefined && x.id !== '訪客' && !x.idv ? '（代號沒驗證）' : ''}・${esc(x.site)}・${esc(x.dev)}${x.fu ? '<span class="rp-fu">💬 有追問</span>' : ''}</div>
        <div class="rp-txt">${esc(x.text)}</div>
        ${x.im ? `<div class="rp-ims"><button type="button" class="btn rp-sh">📷 看截圖（${+x.im || 0}）</button></div>` : ''}
        <div class="rp-meta">📄 ${esc(x.page)}</div>
        ${(x.th || []).length ? `<div class="rp-thr">${x.th.map(m => `<div class="rp-meta"><b>${m.by === 'a' ? '📮 我回覆' : '💬 對方追問'}</b>・${esc(fmt(m.t))}</div><div class="rp-bub ${m.by === 'a' ? 'a' : 'u'}">${esc(m.text)}</div>`).join('')}</div>` : ''}
        <div class="rp-rbox" hidden><textarea maxlength="1000" placeholder="回覆給對方（對方開網站時會看到）"></textarea></div>
        <div class="rp-act"><button type="button" class="btn rp-rp">💬 回覆</button><button type="button" class="btn rp-done">${x.done ? '↩ 改回未處理' : '✓ 已處理'}</button><button type="button" class="btn rp-del">刪除</button>${x.cs === false ? '<span class="rp-st warn">舊的訪客回報：對方收不到回覆</span>' : x.seenR === true ? '<span class="rp-st">✓ 對方已讀</span>' : x.seenR === false ? '<span class="rp-st no">對方還沒看</span>' : ''}</div>
      </div>`).join('')}`;
    const reload = async () => { const a = acct(); if (!a) return; const r = await call({ act: 'list', id: a.id, pw: a.pw }).catch(() => null); if (r && r.ok) render(card, r.j); else tip('讀不到回報，請稍後再試'); };
    card.querySelector('.rp-rf').onclick = reload;
    card.querySelectorAll('.rp-it').forEach(it => {
      const rid = it.dataset.rid, x = items.find(y => y.rid === rid);
      it.querySelector('.rp-done').onclick = async () => { const a = acct(); const r = await call({ act: 'done', id: a.id, pw: a.pw, rid, done: !x.done }).catch(() => null); if (r && r.ok) reload(); else tip('沒改成功，請再試一次'); };
      const sh = it.querySelector('.rp-sh');
      if (sh) sh.onclick = async () => {   // 按了才去拿圖（要管理員的代號密碼，沒有公開網址）
        const a = acct(); if (!a) return; sh.disabled = true; sh.textContent = '讀取中…';
        const rs = await Promise.all([...Array(Math.min(PIC_N, +x.im || 0))].map((_, i) => call({ act: 'img', id: a.id, pw: a.pw, rid, n: i + 1 }).catch(() => null)));
        const ok = rs.filter(r => r && r.ok && /^[A-Za-z0-9+/=]+$/.test(r.j.data || ''));
        if (!ok.length) { const gone = rs.every(r => r && r.status === 404); sh.disabled = gone; sh.textContent = gone ? '截圖已過期（只留 60 天）' : '📷 沒讀到，再按一次'; return; }
        const w = sh.parentNode; w.innerHTML = ''; ok.forEach(r => { const i = document.createElement('img'); i.src = src(r.j.data); i.alt = '截圖'; i.onclick = () => big(r.j.data); w.appendChild(i); });
        if (ok.length < rs.length) { sh.disabled = false; sh.textContent = `📷 有 ${rs.length - ok.length} 張沒讀到，再讀一次`; w.appendChild(sh); }
      };
      const rb = it.querySelector('.rp-rbox'), rta = rb.querySelector('textarea'), rp = it.querySelector('.rp-rp');
      rp.onclick = async () => {
        if (rb.hidden) { rb.hidden = false; rp.textContent = '送出回覆'; rta.focus(); return; }
        const text = rta.value.trim(); if (!text) { rta.focus(); return; }
        const a = acct(); rp.disabled = true; rp.textContent = '送出中…';
        const r = await call({ act: 'reply', id: a.id, pw: a.pw, rid, text }).catch(() => null);
        if (r && r.ok) { rp.disabled = false; rp.textContent = '✓ 已回覆'; rta.value = ''; rb.hidden = true; tip(r.j.canSee === false ? '已存下回覆，但這是舊的訪客回報，對方收不到' : '已回覆，對方開網站時會看到'); reload(); }
        else { rp.disabled = false; rp.textContent = '送出回覆'; tip(r && r.j.error === 'too many' ? '這則回覆太多次了' : '回覆沒送出，請再試一次'); }
      };
      it.querySelector('.rp-del').onclick = async () => { if (!confirm('確定要刪掉這則回報嗎？刪了就找不回來。')) return; const a = acct(); const r = await call({ act: 'del', id: a.id, pw: a.pw, rid }).catch(() => null); if (r && r.ok) reload(); else tip('沒刪成功，請再試一次'); };
    });
  }

  function tick() { homeLink(); mount(); adminCard(); checkInbox(); dots(); }
  document.addEventListener('click', () => setTimeout(() => { homeLink(); mount(); }, 120));   // 換頁後馬上排好，不用等下一輪
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick); else tick();
  setInterval(tick, 1500);
  window.Report = { open, inbox: openInbox, slimH };
  { const o = document.createElement('script'); o.src = 'https://wordshu.pages.dev/online.js'; o.async = true; document.head.appendChild(o); }   // OL1_20261226 後台的線上人數；載不到不影響別的
})();
