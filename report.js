/* 📮 回報問題（2026-12-21 使用者）
   - 右邊浮一顆「📮 回報問題」：跟寶箱一樣，長按 0.4 秒可以拖（位置記在這台），按 ✕ 今天先不顯示（明天再出現）。
     點一下展開小框打字送出；自動附上代號、哪一頁、手機或電腦、時間、哪個版本。
   - 管理員：首頁（有「開始」按鈕的那一頁）最下面多一格「📮 問題回報」，直接列出回報，可標已處理、刪除。
     是不是管理員由雲端回答（名單不寫在網頁裡）。
   - 雲端：自己另開的 worker wordshu-report（不動 jhvocab-pron）。
   - 2026-12-23 管理員回覆：送回報時多帶這台的裝置碼（隨機，存在這台）；管理員在收件格回覆後，
     同一台（或登入同一個代號）開網站時會看到 📮 上的紅點和首頁小提示，點開看回覆，可以「再回覆」或「知道了」。 */
(function () {
  'use strict';
  if (window.Report) return;
  const API = 'https://wordshu-report.s41335.workers.dev/report';
  /*ui1222*/ const POS = 'jhvocab:rpPos2', HIDE = 'jhvocab:rpHide', DRAFT = 'jhvocab:rpDraft', ADM = 'jhvocab:rpAdmin';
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
  function page() {
    const tab = document.querySelector('.cnr-tabs [data-tab].primary');
    const home = !!document.getElementById('startBtn'), h = home ? null : document.querySelector('#app h2, main h2');
    const bits = [home ? '首頁' : '', tab && tab.textContent.trim(), h && h.textContent.trim()].filter(Boolean).map(s => s.slice(0, 40));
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
  css.textContent = `#rpFloat { position:fixed; z-index:9050; display:flex; flex-direction:column; align-items:center; gap:2px; background:rgba(255,255,255,.94); border:2px solid #8fb3e8; border-radius:14px; padding:5px 7px 4px; box-shadow:0 4px 12px rgba(0,0,0,.12); font:700 11px/1.1 sans-serif; color:#2f5fa8; cursor:pointer; touch-action:none; -webkit-touch-callout:none; -webkit-user-select:none; user-select:none; }
#rpFloat .rp-i { font-size:24px; line-height:1; }
#rpFloat .rp-x { position:absolute; top:-9px; right:-9px; width:20px; height:20px; border-radius:50%; background:#6b6f7a; color:#fff; font:700 11px/16px sans-serif; text-align:center; border:2px solid #fff; box-sizing:border-box; }
#rpFloat.drag { opacity:.9; box-shadow:0 10px 24px rgba(0,0,0,.3); transform:scale(1.08); cursor:grabbing; }
@media (max-width:700px) { #rpFloat { width:40px; height:40px; box-sizing:border-box; padding:0; justify-content:center; border-radius:50%; } #rpFloat .rp-i { font-size:21px; } #rpFloat > span:last-child { display:none; } #rpFloat .rp-x { top:-7px; right:-7px; width:18px; height:18px; font-size:9px; line-height:14px; } }
#rpBox { position:fixed; z-index:9600; inset:0; background:rgba(0,0,0,.35); display:flex; align-items:center; justify-content:center; padding:12px; }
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
#rpNote { position:fixed; z-index:9040; left:0; right:0; bottom:18px; margin:0 auto; width:max-content; max-width:calc(100vw - 110px); white-space:nowrap; overflow:hidden; display:flex; align-items:center; gap:6px; background:#fff8e1; color:#7a4a00; border:2px solid #f0c36d; border-radius:999px; padding:6px 8px 6px 14px; box-shadow:0 4px 14px rgba(0,0,0,.15); font:700 14px/1.3 sans-serif; cursor:pointer; }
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

  /* ---------- 浮動按鈕 ---------- */
  let el = null, held = false, dragging = false;
  const clamp = (x, y) => [Math.max(4, Math.min(innerWidth - (el.offsetWidth || 50) - 4, x)), Math.max(minY(), Math.min(innerHeight - (el.offsetHeight || 50) - 4, y))];
  // 2026-12-22 使用者的手機上蓋住「閱讀」：上面那排和分頁不給放
  function minY() { let m = 4; document.querySelectorAll('#topbar, .cnr-tabs').forEach(o => { const r = o.getBoundingClientRect(); if (r.width && r.bottom > 0 && r.top < innerHeight / 3) m = Math.max(m, r.bottom + 10); }); return m; }
  function place() {
    if (!el || dragging) return;
    const sp = LS(POS);
    if (sp) { const [x, y] = clamp(sp.x, sp.y); el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.right = ''; el.style.bottom = ''; return; }
    const prac = document.querySelector('.cnr-play, .pr, #fc') || document.fullscreenElement || document.webkitFullscreenElement, low = prac ? Math.round(innerHeight * 0.18) : 16;   // 練習中放高一點（下面是答題按鈕），其他頁放最下面
    if (prac && innerWidth <= 700 && document.querySelector('.pr-tools')) {   // GM3_1225：手機練習時，從最下面往上找一塊沒有按鈕的地方（不蓋選項）；找不到就照舊
      const h = el.offsetHeight || 50, x0 = innerWidth - 10 - (el.offsetWidth || 50), tl = document.querySelector('.pr-tools').getBoundingClientRect();
      const bs = [...document.querySelectorAll('#chestFloat,.pr button,.pr input,.pr select,.pr-kbd')].map(o => o.getBoundingClientRect()).filter(o => o.width);
      for (let y = innerHeight - 14 - h; y >= tl.top - 4 && y > 60; y -= 4) if (!bs.some(o => o.right > x0 - 4 && o.top < y + h + 2 && o.bottom > y - 10)) { el.style.left = ''; el.style.right = '10px'; el.style.bottom = ''; el.style.top = y + 'px'; return; }
    }
    el.style.left = ''; el.style.right = '10px'; el.style.top = ''; el.style.bottom = low + 'px';   // 右邊偏下：寶箱在上面，不重疊
    // 2026-12-22 使用者「手機板不見了」：碰到別的浮動按鈕（寶箱、小說播放鈕、全螢幕鈕）就往上讓開
    const h = el.offsetHeight || 50;
    let y = innerHeight - low - h;
    for (let i = 0; i < 6; i++) {
      const me = { l: innerWidth - 10 - (el.offsetWidth || 50), r: innerWidth - 10, t: y, b: y + h };
      const hit = [...document.querySelectorAll('#chestFloat, #nqPP, .novel-fs, #triFloat, #fab, .lm-foot, .pr-kbd, .pr-tools')   /* FIX1225 螢幕鍵盤、答題按鈕 */].map(o => o.getBoundingClientRect()).find(o => o.width && o.left < me.r && o.right > me.l && o.top < me.b + 6 && o.bottom > me.t - 6);
      if (!hit) break;
      y = hit.top - h - 10;
    }
    y = Math.max(60, Math.min(innerHeight - h - 4, y));
    el.style.bottom = ''; el.style.top = y + 'px';
  }
  const fsHost = () => { const f = document.fullscreenElement || document.webkitFullscreenElement; return f && f.tagName !== 'VIDEO' && f.tagName !== 'IFRAME' ? f : document.body; };   // 全螢幕時只看得到全螢幕那一塊：按鈕跟著搬進去
  function bindDrag() {
    let t = 0, id = null, sx = 0, sy = 0, ox = 0, oy = 0;
    el.addEventListener('pointerdown', e => { if (e.target.closest('.rp-x')) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; const r = el.getBoundingClientRect(); ox = sx - r.left; oy = sy - r.top; held = false; clearTimeout(t);
      t = setTimeout(() => { dragging = held = true; el.classList.add('drag'); try { el.setPointerCapture(id); } catch (_) { /* */ } try { navigator.vibrate && navigator.vibrate(15); } catch (_) { /* */ } }, 400); });
    el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; if (!dragging) { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) clearTimeout(t); return; }
      e.preventDefault(); const [x, y] = clamp(e.clientX - ox, e.clientY - oy); el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.right = ''; el.style.bottom = ''; });
    const end = e => { if (e.pointerId !== id) return; clearTimeout(t); id = null; if (dragging) { dragging = false; el.classList.remove('drag'); LS(POS, { x: parseFloat(el.style.left) || 0, y: parseFloat(el.style.top) || 0 }); } };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('contextmenu', e => e.preventDefault());
  }
  function hiddenToday() { const h = LS(HIDE); return h && h.d === day(); }
  function mount() {
    if (!document.body) return;
    if (hiddenToday()) { if (el) el.style.display = 'none'; return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'rpFloat'; el.title = '回報問題（長按可以移動）';
      el.innerHTML = '<span class="rp-x" title="今天先不顯示">✕</span><span class="rp-i">📮</span><span>回報問題</span>';
      document.body.appendChild(el); bindDrag();
      el.onclick = e => {
        if (held) { held = false; return; }   // 長按拖過就不算點
        if (e.target.closest('.rp-x')) { LS(HIDE, { d: day() }); el.style.display = 'none'; tip('今天先不顯示「回報問題」，明天會再出現'); return; }
        open();
      };
    }
    const host = fsHost(); if (el.parentNode !== host) host.appendChild(el);
    el.style.display = '';
    place();
  }
  // 首頁一律留一個小入口（按了 ✕ 或找不到浮動按鈕時從這裡回報）
  function homeLink() {
    const st = document.getElementById('startBtn');
    if (!st || document.getElementById('rpHome')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'rpHome'; b.textContent = '📮 回報問題';
    b.onclick = () => { LS(HIDE, null); open(); mount(); };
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

  /* ---------- 展開打字 ---------- */
  function open(write) {
    if (document.getElementById('rpBox')) return;
    if (!write && unread()) return openInbox();   // 有新回覆：先看回覆
    const a = acct(), ni = inboxItems().length;
    const box = document.createElement('div'); box.id = 'rpBox';
    box.innerHTML = `<div class="rp-card" role="dialog" aria-label="回報問題">
      <h3>📮 回報問題</h3>
      ${ni ? `<button type="button" class="rp-inb">📬 看管理員的回覆（${ni}）</button>` : ''}
      <p class="rp-tip">哪裡怪怪的、哪個字不對、哪個按鈕按不了，都可以寫。會一起送出：${a ? '你的代號' : '（訪客）'}、現在這一頁、${esc(dev().split('・').slice(0, 2).join('・'))}。</p>
      <textarea maxlength="1000" placeholder="例如：今日任務第 3 組，按「下一題」沒反應"></textarea>
      <div class="rp-msg"></div>
      <div class="rp-row"><span class="rp-n">0 / 1000</span><button type="button" class="rp-no">取消</button><button type="button" class="rp-go">送出</button></div>
    </div>`;
    fsHost().appendChild(box);
    const ta = box.querySelector('textarea'), n = box.querySelector('.rp-n'), msg = box.querySelector('.rp-msg'), go = box.querySelector('.rp-go');
    ta.value = LS(DRAFT) || '';
    const cnt = () => { n.textContent = ta.value.length + ' / 1000'; };
    cnt();
    ta.oninput = () => { cnt(); LS(DRAFT, ta.value || null); };
    const close = () => box.remove();
    box.querySelector('.rp-no').onclick = close;
    box.addEventListener('click', e => { if (e.target === box) close(); });
    const ib = box.querySelector('.rp-inb'); if (ib) ib.onclick = () => { close(); openInbox(); };
    go.onclick = async () => {
      const text = ta.value.trim();
      if (!text) { msg.className = 'rp-msg err'; msg.textContent = '請先寫下遇到的問題'; ta.focus(); return; }
      go.disabled = true; go.textContent = '送出中…'; msg.className = 'rp-msg'; msg.textContent = '';
      const ac = acct();
      try {
        const r = await call({ act: 'send', text, did: did(), pw: ac ? ac.pw : undefined, meta: { id: ac ? ac.id : '', site: site(), page: page(), dev: dev(), ua: navigator.userAgent } });
        if (!r.ok) throw new Error(r.status === 429 ? 'limit' : 'fail');
        LS(SENT, 1); if (r.j.rid) LS(MINE, [r.j.rid].concat(LS(MINE) || []).slice(0, 50));   // 記住這台送過哪幾則（收回覆用）
        LS(DRAFT, null); ta.value = '';
        msg.className = 'rp-msg ok'; msg.textContent = '已收到，謝謝！';
        setTimeout(close, 1400);
      } catch (e) {
        msg.className = 'rp-msg err'; msg.textContent = e.message === 'limit' ? '今天送太多次了，明天再試' : '送出失敗，請稍後再試';
        go.disabled = false; go.textContent = '送出';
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
    [el, document.getElementById('rpHome')].forEach(b => {
      if (!b) return;
      let d = b.querySelector('.rp-dot');
      if (n && !d) { d = document.createElement('span'); d.className = 'rp-dot'; b.insertBefore(d, b.firstChild); }
      if (!n && d) d.remove();
      if (n && d) d.textContent = n > 9 ? '9+' : String(n);
    });
    note(n);
  }
  // 首頁的小提示（不擋操作）：有新回覆才出現；按 ✕ 收起，直到又有新的回覆
  function note(n) {
    let nt = document.getElementById('rpNote');
    const sig = inboxItems().filter(x => x.unread).map(x => x.rid + ':' + x.th.length).join(',');
    let shut = ''; try { shut = sessionStorage.getItem('jhvocab:rpNoteX') || ''; } catch (e) { /* */ }
    const want = n && document.getElementById('startBtn') && !document.getElementById('rpBox') && shut !== sig;
    if (!want) { if (nt) nt.remove(); return; }
    if (!nt) {
      nt = document.createElement('div'); nt.id = 'rpNote'; nt.setAttribute('role', 'status');
      nt.innerHTML = '<span>📮 管理員回覆了你的回報</span><button type="button" class="rp-nx" aria-label="收起">✕</button>';
      nt.onclick = e => { if (e.target.closest('.rp-nx')) { try { sessionStorage.setItem('jhvocab:rpNoteX', sig); } catch (_) { /* */ } nt.remove(); return; } nt.remove(); openInbox(); };
      fsHost().appendChild(nt);
    }
  }
  function openInbox() {
    const old = document.getElementById('rpBox'); if (old) old.remove();
    const nn = document.getElementById('rpNote'); if (nn) nn.remove();
    const box = document.createElement('div'); box.id = 'rpBox';
    fsHost().appendChild(box);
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
          await checkInbox(true); draw();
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

  function tick() { mount(); homeLink(); adminCard(); checkInbox(); dots(); }
  window.addEventListener('resize', place);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick); else tick();
  setInterval(tick, 1500);
  window.Report = { open, inbox: openInbox };
  { const o = document.createElement('script'); o.src = 'https://wordshu.pages.dev/online.js'; o.async = true; document.head.appendChild(o); }   // OL1_20261226 後台的線上人數；載不到不影響別的
})();
