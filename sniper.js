/* 單字狙擊手（2026-12-19 使用者：試做）
   玩法改自小朋友 Willy 做的 WordQuest Arcade「單字狙擊手」，重寫成修仙風格、用這一組的字。
   上面出中文 → 4 個英文靈靶裡射中對的那個。這一組每個字都要射中一次才算過關（射錯的字等一下會再出來）。
   60 秒內清完＝勝利。連中有連擊加分。射中會念出單字。
   用法：Sniper.open({ words:[{en, zh}], title, say:(en)=>{}, reward:'送 1 顆下品靈石' })
         → Promise<{ won, score, hits, misses, wrong:[en...] }>（按 ✕ 關掉時 closed:true）
   獨立檔案，不改其他程式；畫面全部自己畫（fixed 全螢幕），CSS 都在 #snpOv 底下。 */
(function () {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const TIME = 60;

  let ac = null;   // 音效（WebAudio 合成，不用音檔）
  function tone(kind) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.connect(g); g.connect(ac.destination);
      const P = { hit: ['triangle', 880, 1320, 0.18], bad: ['sawtooth', 220, 110, 0.25], win: ['triangle', 660, 1760, 0.5], lose: ['sine', 330, 160, 0.5], shot: ['square', 1200, 300, 0.07] }[kind] || ['sine', 440, 440, 0.1];
      o.type = P[0]; o.frequency.setValueAtTime(P[1], t); o.frequency.exponentialRampToValueAtTime(P[2], t + P[3]);
      g.gain.setValueAtTime(kind === 'shot' ? 0.05 : 0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + P[3]);
      o.start(t); o.stop(t + P[3] + 0.02);
    } catch (e) { /* */ }
  }

  const CSS = `
  html:has(#snpOv),html:has(#snpOv) body{overflow:hidden}
  #snpOv{position:fixed;inset:0;z-index:9100;display:flex;flex-direction:column;color:#eef3ff;font-family:system-ui,"Noto Sans TC","Microsoft JhengHei",sans-serif;
    background:radial-gradient(ellipse at 50% 120%,#3b2a63 0%,#151a3a 45%,#070a18 100%);user-select:none;-webkit-user-select:none;touch-action:manipulation}
  #snpOv *{box-sizing:border-box}
  #snpOv .sp-top{display:flex;align-items:center;gap:8px;padding:8px 10px;background:rgba(0,0,0,.35);font-size:15px}
  #snpOv .sp-top .t{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:700;color:#ffd98a}
  #snpOv .sp-ps{font:inherit;padding:5px 12px;border-radius:999px;border:1px solid #5a6a99;background:#1a2346;color:#fff;cursor:pointer}
  #snpOv .sp-ps:disabled{opacity:.4;cursor:default}
  #snpOv.sp-paused .sp-tg,#snpOv.sp-paused .sp-ask .zh{visibility:hidden}
  #snpOv .sp-x{font:inherit;padding:5px 12px;border-radius:999px;border:1px solid #5a6a99;background:#1a2346;color:#fff;cursor:pointer}
  #snpOv .snp-hud{display:flex;justify-content:space-around;padding:6px 8px;font-size:15px}
  #snpOv .snp-hud b{color:#ffd98a;font-size:18px}
  #snpOv .sp-bar{height:6px;margin:0 12px;border-radius:3px;background:#2a3158;overflow:hidden}
  #snpOv .sp-bar i{display:block;height:100%;background:linear-gradient(90deg,#ff7a59,#ffd36b);transition:width 1s linear}
  #snpOv .sp-ask{margin:12px 14px 4px;padding:12px 14px;border-radius:14px;text-align:center;background:rgba(255,236,190,.08);border:1px solid rgba(255,217,138,.45)}
  #snpOv .sp-ask small{display:block;color:#b9c3e8;font-size:13px;margin-bottom:2px}
  #snpOv .sp-ask .zh{font-size:24px;font-weight:800;color:#fff;line-height:1.35}
  #snpOv .sp-field{position:relative;flex:1;margin:6px 10px 12px;border-radius:16px;overflow:hidden;cursor:crosshair;
    background:radial-gradient(circle at 50% 50%,rgba(120,90,200,.18),transparent 70%),repeating-radial-gradient(circle at 50% 50%,rgba(255,255,255,.035) 0 2px,transparent 2px 46px)}
  #snpOv .sp-moon{position:absolute;right:8%;top:6%;width:54px;height:54px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff8dc,#e8d39a);box-shadow:0 0 30px 8px rgba(255,230,160,.25);opacity:.8}
  #snpOv .sp-tg{position:absolute;transform:translate(-50%,-50%);min-width:42%;max-width:48%;padding:14px 10px 12px;border-radius:14px;cursor:crosshair;
    font:700 clamp(17px,5vw,24px)/1.2 system-ui,sans-serif;color:#fff;text-align:center;word-break:break-word;
    background:#2a1f45;border:2px solid #d9b864;border-top:8px solid #c9a24a;text-shadow:0 1px 2px #000;box-shadow:0 4px 18px rgba(0,0,0,.5),0 0 16px rgba(217,184,100,.25);
    animation:spFloat 3.2s ease-in-out infinite}
  #snpOv .sp-tg:before{content:attr(data-n);position:absolute;left:6px;top:10px;font-size:12px;color:#d9b864;opacity:.8}
  #snpOv .sp-tg.bad{animation:spShake .35s;border-color:#ff6b6b;opacity:.45;pointer-events:none}
  #snpOv .sp-tg.hit{animation:spHit .45s forwards;pointer-events:none}
  @keyframes spFloat{0%,100%{margin-top:0}50%{margin-top:-10px}}
  @keyframes spShake{0%,100%{margin-left:0}25%{margin-left:-8px}75%{margin-left:8px}}
  @keyframes spHit{0%{transform:translate(-50%,-50%) scale(1)}40%{transform:translate(-50%,-50%) scale(1.15);background:#ffd36b;color:#2a1f45}100%{transform:translate(-50%,-50%) scale(.2);opacity:0}}
  #snpOv .sp-scope{position:absolute;width:90px;height:90px;margin:-45px 0 0 -45px;border-radius:50%;border:2px solid rgba(255,120,100,.9);pointer-events:none;animation:spScope .3s forwards}
  #snpOv .sp-scope:before,#snpOv .sp-scope:after{content:"";position:absolute;background:rgba(255,120,100,.9)}
  #snpOv .sp-scope:before{left:50%;top:0;bottom:0;width:2px;margin-left:-1px}
  #snpOv .sp-scope:after{top:50%;left:0;right:0;height:2px;margin-top:-1px}
  @keyframes spScope{0%{transform:scale(1.6);opacity:0}50%{opacity:1}100%{transform:scale(.6);opacity:0}}
  #snpOv .sp-pop{position:absolute;transform:translate(-50%,-50%);font-weight:800;font-size:20px;color:#ffd36b;pointer-events:none;animation:spPop .8s forwards;text-shadow:0 2px 6px #000}
  #snpOv .sp-pop.bad{color:#ff8a8a}
  @keyframes spPop{0%{margin-top:0;opacity:1}100%{margin-top:-50px;opacity:0}}
  #snpOv .sp-end{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(5,8,20,.82);padding:16px}
  #snpOv .sp-card{display:block;flex:0 1 auto;gap:0;scroll-snap-align:none;width:min(420px,100%);max-height:100%;overflow:auto;padding:18px 16px;border-radius:18px;background:#1a2146;border:1px solid #5a6a99;text-align:center}
  #snpOv .sp-card h2{margin:0 0 6px;font-size:24px}
  #snpOv .sp-card p{margin:6px 0;font-size:16px;color:#d6ddf7}
  #snpOv .sp-card ul{list-style:none;padding:0;margin:8px 0;text-align:left;font-size:16px}
  #snpOv .sp-card li{padding:6px 8px;border-bottom:1px solid #2c3766}
  #snpOv .sp-card li b{color:#ffd98a;margin-right:8px}
  #snpOv .sp-btns{display:flex;gap:10px;justify-content:center;margin-top:12px;flex-wrap:wrap}
  #snpOv .sp-btns button{font:700 17px system-ui,sans-serif;padding:10px 18px;border-radius:999px;border:1px solid #5a6a99;background:#24305e;color:#fff;cursor:pointer}
  #snpOv .sp-btns button.go{background:#e0a526;border-color:#e0a526;color:#1a1300}
  #snpOv .sp-credit{font-size:12px;color:#8e98c4;text-align:center;padding:0 0 8px}
  #snpOv .sp-start p{text-align:left}
  `;

  // 4 個靈靶的位置（百分比），每一題打亂
  const SPOTS = [[27, 26], [73, 30], [28, 70], [72, 74]];

  function open(opts) {
    opts = opts || {};
    const words = (opts.words || []).filter(w => w && w.en).map(w => ({ en: String(w.en), zh: String(w.zh || '').trim() || '（沒有中文）' }));
    if (!words.length) return Promise.resolve({ won: false, closed: true });
    // 選項不夠 4 個時，從 pool 補（例如這一組只有 2、3 個字）
    const extra = (opts.pool || []).filter(w => w && w.en && !words.some(x => x.en === w.en)).map(w => ({ en: String(w.en), zh: String(w.zh || '') }));
    const say = typeof opts.say === 'function' ? opts.say : (en => { try { const u = new SpeechSynthesisUtterance(en); u.lang = 'en-US'; u.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* */ } });

    const old = document.getElementById('snpOv'); if (old) old.remove();
    const ov = document.createElement('div'); ov.id = 'snpOv';
    ov.innerHTML = `<style>${CSS}</style>
      <div class="sp-top"><span class="t">🎯 中翻英遊戲${opts.title ? '：' + esc(opts.title) : ''}</span><button class="sp-ps" title="暫停（空白鍵）" disabled>⏸ 暫停</button><button class="sp-x">✕ 關閉</button></div>
      <div class="snp-hud"><span>⏱ <b class="h-t">${TIME}</b> 秒</span><span>✔ <b class="h-n">0</b>／${words.length}</span><span>🔥 連擊 <b class="h-c">0</b></span><span>分數 <b class="h-s">0</b></span></div>
      <div class="sp-bar"><i style="width:100%"></i></div>
      <div class="sp-ask"><small>射中這個意思的英文</small><div class="zh">—</div></div>
      <div class="sp-field"><div class="sp-moon"></div></div>
      <div class="sp-credit">Willy 原創</div>`;
    document.body.appendChild(ov);
    // 手機鍵盤／上方工具列：照實際看得到的範圍擺
    const fit = () => { const v = window.visualViewport; if (!v) return; Object.assign(ov.style, { left: v.offsetLeft + 'px', top: v.offsetTop + 'px', width: v.width + 'px', height: v.height + 'px', right: 'auto', bottom: 'auto' }); };
    fit(); try { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); } catch (e) { /* */ }

    const $ = s => ov.querySelector(s), field = $('.sp-field');
    let st = null, timer = null, done = null;

    function hud() {
      $('.h-t').textContent = st.left; $('.h-n').textContent = st.cleared; $('.h-c').textContent = st.combo; $('.h-s').textContent = st.score;
      $('.sp-bar i').style.width = (st.left / TIME * 100) + '%';
    }
    function pop(x, y, txt, bad) { const p = document.createElement('div'); p.className = 'sp-pop' + (bad ? ' bad' : ''); p.style.left = x + 'px'; p.style.top = y + 'px'; p.textContent = txt; field.appendChild(p); setTimeout(() => p.remove(), 800); }
    function scope(x, y) { const s = document.createElement('div'); s.className = 'sp-scope'; s.style.left = x + 'px'; s.style.top = y + 'px'; field.appendChild(s); setTimeout(() => s.remove(), 320); }

    function round() {
      field.querySelectorAll('.sp-tg').forEach(e => e.remove());
      if (!st.queue.length) return finish(true);
      const tgt = st.queue[0];
      st.firstTry = true;
      $('.sp-ask .zh').textContent = tgt.zh;
      let others = shuffle(words.filter(w => w.en !== tgt.en));
      if (others.length < 3) others = others.concat(shuffle(extra)).slice(0, 3);
      const opts4 = shuffle([tgt].concat(others.slice(0, 3)));
      const spots = shuffle(SPOTS);
      opts4.forEach((w, i) => {
        const b = document.createElement('button');
        b.className = 'sp-tg'; b.textContent = w.en; b.dataset.n = i + 1;   // 鍵盤 1～4 直接射（2026-12-21 使用者）
        b.style.left = spots[i][0] + '%'; b.style.top = spots[i][1] + '%';
        b.style.animationDelay = (-Math.random() * 3).toFixed(2) + 's';
        b.onclick = ev => shoot(b, w, tgt, ev);
        field.appendChild(b);
      });
    }

    function shoot(b, w, tgt, ev) {
      if (!st || st.over) return;
      const r = field.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
      scope(x, y); tone('shot');
      if (w.en === tgt.en) {
        st.combo++; const pts = 700 + Math.min((st.combo - 1) * 175, 1400); st.score += pts; st.cleared++;   // 2026-12-19 使用者：射中 1000，連擊每次多 250（最多加 2000）
        st.queue.shift();
        if (!st.firstTry) st.queue.splice(Math.min(2, st.queue.length), 0, tgt), st.cleared--;   // 這題有射錯：過兩題再考一次（不算清掉）
        b.classList.add('hit'); tone('hit'); pop(x, y, st.combo > 1 ? `+${pts} 連擊×${st.combo}` : `+${pts}`);
        hud();
        // 2026-12-19 使用者：念的字要和畫面上的題目對得上：念完這個字才換下一題（最少 0.6 秒、最多 2.5 秒）
        const t0 = Date.now(), go = () => { if (st && !st.over) round(); };
        let p = null; try { p = say(tgt.en); } catch (e) { /* */ }
        Promise.race([Promise.resolve(p), new Promise(r => setTimeout(r, 2500))]).then(() => setTimeout(go, Math.max(0, 600 - (Date.now() - t0))));
      } else {
        st.combo = 0; st.score = Math.max(0, st.score - 700); st.misses++;
        if (st.firstTry) { st.firstTry = false; if (!st.wrong.includes(tgt.en)) st.wrong.push(tgt.en); }
        b.classList.add('bad'); tone('bad'); pop(x, y, '-700', true);
        try { navigator.vibrate && navigator.vibrate(60); } catch (e) { /* */ }
        hud();
      }
    }

    function finish(won) {
      if (!st || st.over) return;
      ov.classList.remove('sp-paused'); $('.sp-ps').disabled = true;
      st.over = true; clearInterval(timer); tone(won ? 'win' : 'lose');
      field.querySelectorAll('.sp-tg').forEach(e => e.remove());
      const bonus = won ? st.left * 140 : 0;   // 2026-12-19 使用者：剩一秒 200，再打七折 st.score += bonus; hud();
      const res = { won, score: st.score, hits: st.cleared, misses: st.misses, wrong: st.wrong.slice(), left: st.left };
      const wrongList = st.wrong.map(en => words.find(w => w.en === en)).filter(Boolean);
      const end = document.createElement('div'); end.className = 'sp-end';
      end.innerHTML = `<div class="sp-card">
        <h2>${won ? '🎉 全部射中！' : '⏱ 時間到'}</h2>
        <p>分數 <b style="color:#ffd98a;font-size:20px">${st.score}</b>${bonus ? `（剩 ${st.left} 秒，加 ${bonus}）` : ''}</p>
        <p>${won ? '勝利！' : `清掉 ${st.cleared}／${words.length} 個字，再試一次吧`}</p>
        <div class="sp-msg"></div>
        ${wrongList.length ? `<p style="margin-top:10px">射錯過的字（點一下聽）：</p><ul>${wrongList.map(w => `<li data-en="${esc(w.en)}"><b>${esc(w.en)}</b>${esc(w.zh)}</li>`).join('')}</ul>` : '<p>一次都沒射錯 👍</p>'}
        <div class="sp-btns"><button class="again">↺ 再玩一次</button><button class="go close">${esc(opts.closeLabel || '完成 ✓')}</button></div></div>`;
      field.appendChild(end);
      end.querySelectorAll('li[data-en]').forEach(li => li.onclick = () => say(li.dataset.en));
      end.querySelector('.again').onclick = () => { end.remove(); start(); };
      end.querySelector('.close').onclick = () => close(res);
      if (typeof opts.onEnd === 'function') {
        try { const m = opts.onEnd(res); if (m) end.querySelector('.sp-msg').innerHTML = m; } catch (e) { /* */ }
      }
      st.last = res;
    }

    function start() {
      st = { left: TIME, score: 0, combo: 0, cleared: 0, misses: 0, wrong: [], queue: shuffle(words), over: false, firstTry: true };
      hud(); round();
      clearInterval(timer);
      const ps = $('.sp-ps'); ps.disabled = false; ps.textContent = '⏸ 暫停';
      timer = setInterval(() => { if (!st || st.over || st.paused) return; st.left--; hud(); if (st.left <= 0) finish(false); }, 1000);
    }

    function close(res) {
      clearInterval(timer); st && (st.over = true);
      try { visualViewport.removeEventListener('resize', fit); visualViewport.removeEventListener('scroll', fit); } catch (e) { /* */ }
      ov.remove();
      done(res || Object.assign({ won: false }, (st && st.last) || {}, { closed: true }));
    }
    $('.sp-x').onclick = () => close(st && st.last);
    // 暫停：隨時可以暫停，暫停時題目和符靶藏起來（2026-12-21 使用者）
    function pause() {
      const b = $('.sp-ps'); if (!st || st.over || b.disabled) return;
      st.paused = !st.paused; ov.classList.toggle('sp-paused', st.paused); b.textContent = st.paused ? '▶ 繼續' : '⏸ 暫停';
    }
    $('.sp-ps').onclick = pause;
    const onKey = e => {
      if (!document.body.contains(ov)) return document.removeEventListener('keydown', onKey);
      if (e.key === ' ' && st && !st.over) { e.preventDefault(); return pause(); }
      if (!/^[1-4]$/.test(e.key) || !st || st.over || st.paused) return;
      const b = field.querySelector(`.sp-tg[data-n="${e.key}"]`); if (!b || b.classList.contains('bad') || b.classList.contains('hit')) return;
      e.preventDefault();
      const rc = b.getBoundingClientRect();
      b.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: rc.left + rc.width / 2, clientY: rc.top + rc.height / 2 }));
    };
    document.addEventListener('keydown', onKey);

    // 開場說明（第一次看到）
    const intro = document.createElement('div'); intro.className = 'sp-end sp-start';
    intro.innerHTML = `<div class="sp-card"><h2>🎯 中翻英遊戲</h2>
      <p>上面會出現<b>中文</b>，在 4 張符靶裡射中<b>對的英文</b>。</p>
      <p>這一組 ${words.length} 個字<b>每個都要射中</b>才算過關，射錯的字等一下會再出來。</p>
      <p>${TIME} 秒內清完就勝利，連續射中分數更高。</p>
      ${opts.reward ? `<p style="color:#ffd98a">${/^分數/.test(opts.reward) ? '' : '勝利獎勵：'}${esc(opts.reward)}</p>` : ''}
      <div class="sp-btns"><button class="go">開始 ▶</button></div></div>`;
    field.appendChild(intro);
    intro.querySelector('.go').onclick = () => { intro.remove(); try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { /* */ } start(); };

    return new Promise(res => { done = res; });
  }

  window.Sniper = { open };
})();
