/* 飛劍彈彈（文法）、丹爐合成（字義）、御劍拼字（拼字）三個小遊戲（2026-12-23 使用者「你就全來啊」）
   獨立模組：畫面蓋在最上層，圖和聲音都自己畫、自己合成。不讀不寫存檔（只和「接答案」共用聲音、特效開關 cnr-catch）。
   Arcade.run('sword'|'pill'|'spell', { sets 或 words＋pool, best, note, pay, say, hush, earn, drop, onResult, remake, onDone, onQuit, doneLabel })
     sets：Arcade.gramSets([[招 id, 第幾式], …])；words、pool：[{ id, w, zh }]，pool 只在字不夠時補
     earn({ key }, 金額) → 真的入帳的金幣（一局最多 10 次）；drop(5) → 掉寶文字；onPerfect() → 前 10 次沒失誤的獎勵文字；onSave(結果)＝關網頁前先記分數；onResult(結果) → 成績下面的 HTML；remake(結果) → 再一局要換的設定
     結果：{ win, perfect（前 10 次都沒失誤）, quit, score, right, n, best, coins, items: [{ key, ok, seen }], left: [key] }；sword 的 key＝'s|招 id:第幾式|字'
     pill 加 once: true＝當「中翻英」練習：words 可以是好幾組合起來，每 10 個一批全部出完、錯的重出、不扣心，玩完直接 onDone（left＝放不進丸子、要用別的方式練的字）
     onAnswer(key, ok)＝每個字第一次有結果時叫一次（ok＝第一次就對），要逐字記分、記點用這個
     字不夠或沒有題組：回傳 false，並叫 onQuit */
window.Arcade = (() => {
  const FONT = '"PingFang TC","Microsoft JhengHei","Noto Sans TC","WenQuanYi Zen Hei",system-ui,sans-serif';
  const LAT = '"Segoe UI",Roboto,"Helvetica Neue",' + FONT;
  const R = Math.random, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[Math.floor(R() * a.length)];
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // 聲音、震動、特效的開關和「接答案」共用（cnr-catch）
  const pref = (() => { try { return JSON.parse(localStorage.getItem('cnr-catch') || '{}') || {}; } catch (e) { return {}; } })(); if (pref.nofx == null && calm) pref.nofx = true;
  let fxOn = !pref.nofx, sndOn = !pref.mute;
  const keep = () => { try { const p = JSON.parse(localStorage.getItem('cnr-catch') || '{}') || {}; p.nofx = !fxOn; p.mute = !sndOn; localStorage.setItem('cnr-catch', JSON.stringify(p)); } catch (e) { /* */ } };

  /* ---------- 聲音 ---------- */
  let AC = null;
  const wake = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { /* */ } };
  function tone(f, t = 0, d = 0.2, v = 0.12, type = 'sine', to) { if (!AC || !sndOn) return; try { const o = AC.createOscillator(), g = AC.createGain(), T = AC.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, T); if (to) o.frequency.exponentialRampToValueAtTime(to, T + d); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + 0.008); g.gain.exponentialRampToValueAtTime(0.0007, T + d); o.connect(g).connect(AC.destination); o.start(T); o.stop(T + d + 0.03); } catch (e) { /* */ } }
  const PEN = [392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
  const S = {
    hit(n) { tone(140, 0, 0.1, 0.25, 'sine', 70); const f = PEN[Math.min(PEN.length - 1, n)]; tone(f, 0, 0.35, 0.14); tone(f * 2, 0.02, 0.2, 0.05); },
    ting() { tone(1760, 0, 0.12, 0.05, 'triangle'); }, whoosh() { tone(700, 0, 0.16, 0.05, 'sawtooth', 180); }, plop() { tone(300, 0, 0.09, 0.1, 'sine', 160); },
    bad() { tone(180, 0, 0.3, 0.16, 'triangle', 90); tone(95, 0, 0.35, 0.2); },
    win() { [2, 4, 5, 7].forEach((p, i) => tone(PEN[p], i * 0.08, 0.5, 0.11)); }, end() { [5, 4, 2, 0].forEach((p, i) => tone(PEN[p] / 2, i * 0.15, 0.5, 0.12)); }
  };
  const buzz = p => { if (!pref.nobz) try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
  const say = t => { if (!sndOn || !G) return; if (G.o.say) { try { return G.o.say(t); } catch (e) { /* */ } return; } try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = 0.85; return new Promise(r => { u.onend = u.onerror = r; speechSynthesis.speak(u); }); } catch (e) { /* */ } };
  const nap = ms => new Promise(r => setTimeout(r, ms));

  const hush = () => { try { speechSynthesis.cancel(); } catch (e) { /* */ } try { if (G && G.o.hush) G.o.hush(); } catch (e) { /* */ } };

  /* ---------- 共用的一局：畫布、愛心、分數、停格、慢動作、粒子、結算 ---------- */
  let G = null;
  const HEART = 'M12 21C5 15.5 1.500 11.800 1.500 7.300 1.500 4 4 1.700 7 1.700c2.100 0 4 1.200 5 3.100 1-1.900 2.900-3.100 5-3.100 3 0 5.500 2.300 5.500 5.600 0 4.500-3.500 8.200-10.500 13.700z';
  // 手機返回鍵只關遊戲、留在原來那頁：開局多放一筆上一頁的紀錄，正常關掉時再拿掉（拿掉時的 popstate 不讓網站看到）
  function histAdd() { try { if (!(history.state && history.state.arc)) history.pushState({ arc: 1 }, ''); } catch (e) { /* */ } }
  let eat = 0;   // 正常關掉時的 history.back() 會多一次 popstate，這一次不算使用者按返回
  function histDrop() { try { if (!(history.state && history.state.arc)) return; eat = Date.now(); history.back(); } catch (e) { /* */ } }
  // 網站自己的 popstate 先問這裡：回傳 true＝這一次是遊戲的，網站不要動（window 上的 popstate 照登記順序跑，攔不住比較早登記的）
  function pop1(e) { if (e.arcDone) return true; if (eat) { const was = eat; eat = 0; if (Date.now() - was < 1500) return (e.arcDone = true); } if (!G) return false; e.arcDone = true; quit(G); return true; }
  function run(id, o) {
    stop(true); css(); wake(); const def = DEFS[id]; if (!def || !def.can(o)) { if (o.onQuit) o.onQuit({ win: false, quit: true, perfect: false, score: 0, right: 0, n: 0, coins: 0, items: [], left: [] }); return false; }
    const ov = document.createElement('div'); ov.className = 'arc-ov arc-' + id; ov.id = 'arcOv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', def.name); ov.tabIndex = -1;
    ov.innerHTML = `<div class="arc-hud"><button data-c="x" aria-label="離開">離開</button><div class="arc-sc"><b>0</b><i><u></u></i></div><span class="arc-ht"></span><button data-c="s">${sndOn ? '聲音' : '靜音'}</button><button data-c="f">${fxOn ? '特效' : '沒特效'}</button></div><div class="arc-q" aria-live="polite"></div><div class="arc-f"><canvas></canvas></div>`;
    document.body.appendChild(ov); 
    const cv = ov.querySelector('canvas'), g = G = { o, id, def, seen: new Map(), run: 0, coins: 0, paid: 0, slips: 0, perfect: false, ov, cv, c: cv.getContext('2d'), score: 0, hearts: def.hearts, streak: 0, top: 0, pt: [], fl: [], tx: 0, t: 0, stopT: 0, slow: 0, shake: 0, best: +o.best || 0, wrong: new Map(), over: false, tip: def.tip, keys: {} };
    ov.querySelector('[data-c=x]').onclick = () => quit(g); ov.querySelector('[data-c=s]').onclick = e => { sndOn = !sndOn; keep(); if (!sndOn) hush(); e.target.textContent = sndOn ? '聲音' : '靜音'; ov.focus(); }; ov.querySelector('[data-c=f]').onclick = e => { fxOn = !fxOn; keep(); e.target.textContent = fxOn ? '特效' : '沒特效'; ov.focus(); };
    const pos = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.addEventListener('pointerdown', e => { if (g.over) return; wake(); g.down = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } def.down && def.down(g, ...pos(e), e); });
    cv.addEventListener('pointermove', e => { if (!g.over) def.move && def.move(g, ...pos(e), e); });
    cv.addEventListener('pointerup', e => { if (g.down && !g.over) { g.down = false; def.up && def.up(g, ...pos(e), e); } }); cv.addEventListener('pointercancel', () => { g.down = false; g.aim = null; });
    g.kd = e => { e.stopImmediatePropagation(); if (e.key === 'Tab') { e.preventDefault(); const B = [...ov.querySelectorAll(g.over ? '.arc-end button' : 'button')], n = B.indexOf(document.activeElement); if (B.length) B[(n + (e.shiftKey ? -1 + (n < 0) : 1) + B.length) % B.length].focus(); return; } if (e.key === 'Escape') { e.preventDefault(); return quit(g); } if (e.target.closest && e.target.closest('button')) return; g.keys[e.key] = 1; g.kb = 1; if (/^(Arrow|\s| $)/.test(e.key)) e.preventDefault(); if (!e.repeat && !g.over && def.key) def.key(g, e.key); }; g.ku = e => { e.stopImmediatePropagation(); g.keys[e.key] = 0; };
    g.rs = () => { ov.classList.remove('low'); const f = ov.querySelector('.arc-f'), w = Math.min(f.clientWidth, def.maxW), h = f.clientHeight, d = Math.min(2, devicePixelRatio || 1), ow = g.W, oh = g.H; g.W = w; g.H = h; cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = w * d; cv.height = h * d; g.d = d; if (ow && def.resize) def.resize(g, w / ow, h / oh); };
    addEventListener('keydown', g.kd, true); addEventListener('keyup', g.ku, true); addEventListener('resize', g.rs);
    g.pop = pop1; g.ph = () => { if (G === g && !g.over && g.score && g.o.onSave) try { g.o.onSave(result(g, false)); } catch (e) { /* */ } }; g.vis = () => { g.keys = {}; if (document.hidden) { g.ph(); ready(g); } }; g.bl = () => { g.keys = {}; };   // 上一頁＝離開；關網頁、切到背景先記分數
    addEventListener('popstate', g.pop); histAdd(); addEventListener('pagehide', g.ph); addEventListener('blur', g.bl); document.addEventListener('visibilitychange', g.vis);
    g.rs(); hud(g); def.start(g); g.rs(); ov.focus();
    g.last = performance.now(); g.raf = requestAnimationFrame(loop); return true;
  }
  function stop(keepHist) { if (!G) return; const g = G; hush(); G = null; cancelAnimationFrame(g.raf); removeEventListener('keydown', g.kd, true); removeEventListener('keyup', g.ku, true); removeEventListener('resize', g.rs); removeEventListener('popstate', g.pop); removeEventListener('pagehide', g.ph); removeEventListener('blur', g.bl); document.removeEventListener('visibilitychange', g.vis); g.ov.remove(); if (keepHist !== true) histDrop(); }
  function result(g, over) { const it = [...g.seen].map(([key, ok]) => ({ key, ok, seen: true })), right = it.filter(x => x.ok).length; return { win: over && g.perfect, perfect: g.perfect, quit: !over, score: g.score, right, n: it.length, clear: !!g.won, best: g.top, coins: g.coins, items: it, left: g.def.left(g).filter(k => !g.seen.has(k)) }; }
  function quit(g) { if (G !== g) return; if (g.over) { if (g.fin) g.fin(); return; } const r = result(g, false); stop(); if (g.o.onQuit) g.o.onQuit(r); }
  // 做對一次：key 第一次做對才發金幣（一局最多 10 次）；連續 5 次沒失誤掉寶；一局前 10 次都沒失誤＝perfect
  function good(g, key, x, y) {
    const first = !g.seen.has(key); if (first) { g.seen.set(key, true); tell(g, key, true); } g.run++; g.okN = (g.okN || 0) + 1; if (g.okN === 10 && !g.slips) g.perfect = 1;
    if (first && g.o.earn && g.paid < 10) { let c = 0; try { c = +g.o.earn({ key }, Math.min(1400, (g.o.pay || 800) + 200 * Math.floor(g.run / 3))) || 0; } catch (e) { /* */ } if (c) { g.paid++; g.coins += c; pop(g, `金幣 +${c.toLocaleString()}`, x, y + 28, 19, '#ffe27a', '#5b3a08', 1); } }
    if (g.o.drop && g.run === 5) { let t = ''; try { t = g.o.drop(5) || ''; } catch (e) { /* */ } if (t) setTimeout(() => { if (G === g) flash(g, t, 0.24); }, 500); }
    if (g.perfect === 1) { g.perfect = true; let t = ''; try { t = (g.o.onPerfect && g.o.onPerfect()) || ''; } catch (e) { /* */ } if (t) setTimeout(() => { if (G === g) flash(g, t, 0.34); }, 700); }
  }
  function flash(g, t, y) { pop(g, t, g.W / 2, g.H * y, 27, '#fff3a8', '#5b3a08', 2); S.win(); buzz([30, 40, 30, 40, 60]); burst(g, g.W / 2, g.H * y, 30, 360, ['#ffd84a', '#fff3c4', '#e6ab3f']); }
  function tell(g, key, ok) { if (g.o.onAnswer) try { g.o.onAnswer(key, ok); } catch (e) { /* */ } }   // 每個字第一次有結果時叫一次
  function slip(g, key) { if (!g.seen.has(key)) tell(g, key, false); g.seen.set(key, false); g.run = 0; g.slips++; }
  function ready(g) { if (!g.over && !g.tip && g.def.busy(g)) g.cd = 3; }
  function loop(now) { const g = G; if (!g) return; g.raf = requestAnimationFrame(loop); const dt = Math.max(0, Math.min(1 / 30, (now - g.last) / 1000)); g.last = now; const low = g.H < 330; g.ov.classList.toggle('low', low); if (low) ready(g); if (!low && !document.hidden) step(g, dt); }
  function step(g, raw) {
    let dt = raw; if (g.cd > 0) { g.cd -= raw; dt = 0; } else if (g.stopT > 0) { g.stopT -= raw; dt = 0; } else if (g.slow > 0) { g.slow -= raw; dt = raw * 0.3; }
    g.t += dt; if (!g.over && dt) g.def.update(g, dt);
    if (G !== g) return;
    g.shake = Math.max(0, g.shake - raw * 40); const c = g.c; c.setTransform(g.d, 0, 0, g.d, 0, 0); const sh = fxOn ? g.shake : 0; c.translate((R() - 0.5) * sh, (R() - 0.5) * sh);
    g.def.draw(g, c);
    g.pt = g.pt.filter(p => { p.l -= raw; if (p.l <= 0) return false; p.vy += p.g * raw; p.x += p.vx * raw; p.y += p.vy * raw; p.a += p.w * raw; c.save(); c.globalAlpha = Math.min(1, p.l * 3); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = p.c; c.beginPath(); c.ellipse(0, 0, p.r, p.r * 0.5, 0, 0, TAU); c.fill(); c.restore(); return true; });
    g.fl = g.fl.filter(p => { p.l -= raw; if (p.l <= 0) return false; const k = 1 - p.l / p.d, s = k < 0.12 ? 0.6 + k * 4 : 1.08 - Math.min(0.08, (k - 0.12) * 0.6); c.save(); c.globalAlpha = Math.min(1, p.l * 4); c.translate(clamp(p.x, p.hw + 6, Math.max(p.hw + 6, g.W - p.hw - 6)), p.y - k * 34); c.scale(s, s); c.font = `900 ${p.s}px ${LAT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = p.s * 0.28; c.strokeStyle = p.o; c.strokeText(p.t, 0, 0); c.fillStyle = p.c; c.fillText(p.t, 0, 0); c.restore(); return true; });
    if (g.cd > 0) { c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = `900 110px ${LAT}`; c.lineWidth = 22; c.strokeStyle = '#1d2433'; c.fillStyle = '#ffd84a'; const n = String(Math.ceil(g.cd)); c.strokeText(n, g.W / 2, g.H * 0.42); c.fillText(n, g.W / 2, g.H * 0.42); c.restore(); }
    if (g.tip) { const [a, b] = g.tip, nt = g.o.note || ''; c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 20px ${FONT}`; const w = Math.max(c.measureText(a).width, c.measureText(b).width) + 36, y = g.H * g.def.tipY; c.fillStyle = '#fffffff0'; rr(c, g.W / 2 - w / 2, y - 38, w, 76, 18); c.fill(); c.fillStyle = '#1d2433'; c.fillText(a, g.W / 2, y - 15); c.fillText(b, g.W / 2, y + 16); if (nt) { let s = 17; c.font = `700 ${s}px ${FONT}`; const m = c.measureText(nt).width; if (m > g.W - 44) c.font = `700 ${s = Math.max(12, s * (g.W - 44) / m)}px ${FONT}`; const w2 = c.measureText(nt).width + 24; c.fillStyle = '#5b3a08ee'; rr(c, g.W / 2 - w2 / 2, y + 48, w2, 34, 17); c.fill(); c.fillStyle = '#ffe9a8'; c.fillText(nt, g.W / 2, y + 66); } c.restore(); }
  }
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };
  function burst(g, x, y, n, v, cols, grav = 520) { if (!fxOn) return; for (let i = 0; i < n && g.pt.length < 120; i++) { const a = R() * TAU, s = v * (0.3 + R() * 0.9); g.pt.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * 0.3, r: 3 + R() * 5, a: R() * 6, w: (R() - 0.5) * 14, l: 0.45 + R() * 0.5, c: pick(cols), g: grav }); } }
  function pop(g, t, x, y, s = 26, c = '#fff', o = '#1d2433', d = 1.1) { g.c.font = `900 ${s}px ${LAT}`; g.fl.push({ t, x, y, s, c, o, d, l: d, hw: g.c.measureText(t).width / 2 }); }
  function note(g, t, y, s, c, o, d) { const m = t.length > 16 ? [...t.matchAll(/[；，]/g)].map(x => x.index).sort((a, b) => Math.abs(a - t.length / 2) - Math.abs(b - t.length / 2))[0] : null, L = m ? [t.slice(0, m), t.slice(m + 1)] : [t], z = Math.min(s, ...L.map(x => { g.c.font = `900 ${s}px ${LAT}`; return s * (g.W - 56) / g.c.measureText(x).width; })); L.forEach((x, i) => pop(g, x, g.W / 2, y + i * z * 1.35, z, c, o, d)); }
  function add(g, n) { const was = g.score; g.score += n; hud(g); if (g.best && was <= g.best && g.score > g.best) { pop(g, '破紀錄了！', g.W / 2, g.H * 0.3, 40, '#ffd84a', '#5b1d1d', 1.8); S.win(); burst(g, g.W / 2, g.H * 0.3, 40, 380, ['#ffd84a', '#fff', '#ff7a59']); } }
  function hud(g) { const b = g.ov.querySelector('.arc-sc'); b.querySelector('b').textContent = g.score.toLocaleString(); b.querySelector('u').style.width = (g.best ? Math.min(100, g.score / g.best * 100) : 0) + '%'; b.classList.toggle('near', !!g.best && g.score >= g.best * 0.8); g.ov.querySelector('.arc-ht').innerHTML = g.def.hearts && !g.o.once ? [0, 1, 2].map(i => `<svg viewBox="0 0 24 22" class="${i < g.hearts ? '' : 'x'}"><path d="${HEART}"/></svg>`).join('') : ''; }
  function hurt(g, key, note) { g.hearts--; g.streak = 0; g.shake = 14; g.stopT = fxOn ? 0.09 : 0; S.bad(); buzz([60, 40, 60]); if (key) g.wrong.set(key, note || ''); hud(g); if (g.hearts <= 0) end(g); }
  function heal(g) { if (g.hearts >= 3) return; g.hearts++; hud(g); setTimeout(() => { if (G === g && !g.over) pop(g, '補一顆心', g.W / 2, g.H * 0.24, 28, '#ffb3a3', '#4a1020', 1.4); }, 350); }
  function finish(g) { g.over = true; const r = Object.assign(result(g, true), { win: true }); stop(); if (g.o.onDone) g.o.onDone(r); }   // 練習模式：不出成績頁
  const q = (g, html) => { g.ov.querySelector('.arc-q').innerHTML = html; if (g.H && !g.ov.classList.contains('low') && g.ov.querySelector('.arc-f').clientHeight !== g.H) g.rs(); };
  // 整課都出完＝通關：剩的每顆心加 500 分
  function won(g) { if (g.over) return; g.won = true; add(g, 500 * g.hearts); end(g); }
  function end(g) {
    if (g.over) return; g.over = true; g.tip = null; g.won ? S.win() : S.end(); const s = g.score, b = g.best; const r = result(g, true); let extra = ''; try { extra = (g.o.onResult && g.o.onResult(r)) || ''; } catch (e) { /* */ } g.fin = () => { stop(); if (g.o.onDone) g.o.onDone(r); };
    const line = !s ? '再試一次，先熱身' : s > b ? (b ? `新紀錄！比上次多 ${(s - b).toLocaleString()} 分` : '第一個紀錄！') : `差 ${(b - s + 1).toLocaleString()} 分破紀錄`;
    setTimeout(() => { if (G !== g) return; const d = document.createElement('div'); d.className = 'arc-end'; d.innerHTML = `<div>${g.won ? `<p style="font-size:26px;font-weight:900;margin:0;color:#1f7a4d">${g.def.wonT}</p><p style="margin:0">剩 ${g.hearts} 顆心 +${(500 * g.hearts).toLocaleString()}</p>` : ''}<p class="big">${s.toLocaleString()}</p><p class="ln">${line}</p><p>${g.def.stat(g)}${g.coins ? `，金幣 +${g.coins.toLocaleString()}` : ''}</p>${extra}<button class="again">再一局</button>${g.wrong.size ? `<div class="wr"><b>剛剛卡住的，看一眼再來</b>${[...g.wrong].slice(0, 6).map(([k, v]) => `<p><span>${esc(k)}</span>${esc(v)}</p>`).join('')}</div>` : ''}<button class="back">${esc(g.o.doneLabel || '回去')}</button></div>`; g.ov.appendChild(d); d.querySelector('.again').onclick = () => { const o = g.o; stop(true); run(g.id, Object.assign({}, o, { best: Math.max(b, s) }, o.remake ? o.remake(r) : {})); }; d.querySelector('.back').onclick = g.fin; if (g.kb) d.querySelector('.again').focus(); else d.querySelector('.again').blur(); }, 650);
  }
  function kid(c, x, y, s, a = 0) { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.lineCap = 'round'; c.fillStyle = '#2d8f7b'; c.beginPath(); c.moveTo(-9, 8); c.lineTo(9, 8); c.lineTo(15, 32); c.lineTo(-15, 32); c.closePath(); c.fill(); c.fillStyle = '#ffd84a'; c.fillRect(-12, 19, 24, 4); c.fillStyle = '#ffe0bd'; c.beginPath(); c.arc(0, -3, 15, 0, TAU); c.fill(); c.fillStyle = '#33231d'; c.beginPath(); c.arc(0, -6, 15.5, Math.PI * 0.98, TAU * 1.01); c.quadraticCurveTo(4, -9, -4, -8); c.quadraticCurveTo(-10, -7, -15.5, -5); c.fill(); c.beginPath(); c.arc(0, -23, 6, 0, TAU); c.fill(); c.strokeStyle = '#e4573d'; c.lineWidth = 3; c.beginPath(); c.moveTo(-5, -19); c.lineTo(5, -19); c.stroke(); c.fillStyle = '#33231d'; c.beginPath(); c.arc(-5, -1, 2, 0, TAU); c.arc(5, -1, 2, 0, TAU); c.fill(); c.strokeStyle = '#a4523c'; c.lineWidth = 1.8; c.beginPath(); c.arc(0, 2, 4, 0.3, 2.8); c.stroke(); c.restore(); }
  function blade(c, x, y, a, s = 1, glow) { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); if (glow) { c.fillStyle = glow; c.beginPath(); c.ellipse(0, 0, 34, 12, 0, 0, TAU); c.fill(); } c.fillStyle = '#f4fbff'; c.beginPath(); c.moveTo(30, 0); c.lineTo(20, -5); c.lineTo(-10, -5); c.lineTo(-10, 5); c.lineTo(20, 5); c.closePath(); c.fill(); c.fillStyle = '#a9cbe0'; c.beginPath(); c.moveTo(30, 0); c.lineTo(20, 5); c.lineTo(-10, 5); c.lineTo(-10, 0); c.closePath(); c.fill(); c.fillStyle = '#ffd84a'; rr(c, -14, -10, 5, 20, 2); c.fill(); c.fillStyle = '#8a3b2a'; rr(c, -26, -3.5, 13, 7, 3); c.fill(); c.restore(); }
  function fit(c, t, w, max, min = 14) { let s = max; c.font = `800 ${s}px ${LAT}`; const m = c.measureText(t).width; if (m > w) { s = Math.max(min, s * w / m); c.font = `800 ${s}px ${LAT}`; } return s; }

  /* ================= 一、飛劍彈彈：拉一下、放手、飛劍彈來彈去 ================= */
  const GSETS = [
    ["g7a_be", 2, "打破 <b>be 動詞用對的</b>", "I am,you are,he is,we are,it is,they are", "I is,you is,he are,we is,it are,they is", "I 配 am，he、she、it 配 is，其他配 are"],
    ["g7a_imp", 0, "___ it, please. 叫人做事", "Open,Read,Take,Eat,Wash,Stop", "Opening,Reads,Taking,Ate,Washing,Stopped", "叫人做事，開頭用動詞原形"],
    ["g7a_can", 0, "He can ___.", "swim,sing,cook,dance,drive,read", "swims,sang,cooking,dances,drove,reads", "can 後面用動詞原形"],
    ["g7a_ing", 0, "She is ___ now.", "eating,running,reading,sleeping,writing,cooking", "eat,run,reads,sleep,writes,cook", "正在做：be＋V-ing"],
    ["g7a_ing", 2, "打破 <b>ing 拼對的</b>", "making,running,swimming,writing,getting,coming", "makeing,runing,swiming,writeing,geting,comeing", "去 e 或重複字尾，再加 ing"],
    ["g7a_pron", 0, "This is ___ book.", "my,your,his,her,our,their", "I,you,he,she,we,they", "「誰的」要用 my、your、his…"],
    ["g7a_adj", 1, "打破 <b>順序對的</b>", "a big dog,a red car,a new bag,a tall boy,an old man", "a dog big,a car red,a bag new,a boy tall,a man old", "形容詞放在名詞前面"],
    ["g7a_what", 4, "打破 <b>搭配對的</b>", "this book,that cat,these pens,those dogs,these boxes", "this books,these cat,that pens,those dog,this boxes", "this、that 接一個，these、those 接兩個以上"],
    ["g7a_pl", 1, "打破 <b>a、an 用對的</b>", "an apple,an egg,a book,a dog,an umbrella,a chair", "a apple,a egg,an book,an dog,a umbrella,an chair", "母音發音開頭用 an，子音發音開頭用 a"],
    ["g7a_pl", 6, "打破 <b>複數拼對的</b>", "children,women,boxes,babies,leaves,feet", "childs,womans,boxs,babys,leafs,foots", "複數不一定只加 s，要看字尾"],
    ["g7a_where", 1, "Where are the ___?", "keys,books,cats,boys,shoes,boxes", "key,book,cat,boy,shoe,box", "are 後面要兩個以上，字尾加 s"],
    ["g7a_obj", 1, "Mom loves ___.", "him,her,them,us,me", "he,she,they,we,I", "動詞後面用 him、her、them…"],
    ["g7a_time", 4, "打破 <b>時間說對的</b>", "at seven,on Monday,at noon,on Sunday,at 6:30,on Friday", "on seven,at Monday,in noon,in Sunday,on 6:30,in Friday", "幾點用 at，星期幾用 on"],
    ["g7a_date", 5, "打破 <b>日期說對的</b>", "in May,on May 5,in July,on July 2,in March,on June 9", "on May,in May 5,on July,in July 2,at March,at June 9", "月份用 in，幾月幾日用 on"],
    ["g7a_date", 2, "打破 <b>序數拼對的</b>", "first,second,third,fifth,ninth,twelfth", "oneth,twoth,threeth,fiveth,nineth,twelveth", "這幾個序數拼法很特別"],
    ["g7a_there", 1, "There are ___.", "two cats,many books,five boys,some eggs,three cars", "a cat,one book,a boy,an egg,one car", "There are 後面要兩個以上"],
    ["g7b_pres", 1, "He ___ every day.", "runs,studies,cooks,writes,swims,sings", "run,study,cook,write,swim,sing", "he、she、it 的動詞要加 s 或 es"],
    ["g7b_pres", 5, "He doesn't ___ it.", "like,know,eat,have,want,need", "likes,knows,eats,has,wants,needs", "doesn't 後面用動詞原形"],
    ["g7b_count", 1, "打破 <b>不可數</b>的東西", "water,rice,money,homework,milk,music", "desk,book,pen,chair,friend,bus", "不可數名詞不能直接加 a 或 s"],
    ["g7b_count", 2, "How many ___?", "books,eggs,friends,buses,dogs,pens", "water,rice,money,milk,homework,bread", "How many 後面接可數的複數"],
    ["g7b_whose", 3, "The book is ___.", "mine,yours,hers,ours,theirs", "my,your,her,our,their", "後面沒有名詞，要用 mine、yours…"],
    ["g7b_past", 1, "___ here last night.", "I was,You were,He was,We were,It was,They were", "I were,You was,He were,We was,It were,They was", "I、he、she、it 配 was，其他配 were"],
    ["g7b_past", 5, "打破 <b>過去式拼對的</b>", "stopped,studied,played,tried,danced,shopped", "stoped,studyed,plaied,tryed,danceed,shoped", "看字尾決定怎麼加 ed"],
    ["g7b_past", 6, "He didn't ___.", "eat,go,sleep,run,call,cry", "ate,went,slept,ran,called,cried", "didn't 後面用動詞原形"],
    ["g7b_irr", 1, "打破 <b>過去式</b>", "went,saw,took,gave,told,found", "go,see,take,give,tell,find", "要選過去式，go、see 是原形"],
    ["g7b_irr", 0, "打破 <b>過去式拼對的</b>", "came,got,ran,said,lost,made", "comed,getted,runned,sayed,losed,maked", "不規則的字，不能直接加 ed"],
    ["g7b_irr2", 5, "打破 <b>過去式拼對的</b>", "bought,thought,wrote,slept,drank,flew", "buyed,thinked,writed,sleeped,drinked,flyed", "不規則的字，不能直接加 ed"],
    ["g7b_ago", 1, "I saw him ___.", "yesterday,last night,two days ago,last week,an hour ago", "on yesterday,in last night,ago two days,at last week,ago an hour", "yesterday、last… 前面不加字，ago 放後面"],
    ["g7b_some", 0, "打破 <b>順序對的</b>", "something new,something good,anything cold,something hot,nothing new", "new something,good something,cold anything,hot something,new nothing", "something、nothing 的形容詞放後面"],
    ["g7a_tprep", 0, "打破 <b>時間說對的</b>", "in the morning,at night,in the evening,this week,next month,last year", "at the morning,in night,at the evening,on this week,in next month,at last year", "早上傍晚用 in the，night 用 at；this、next 前面不加字"],
    ["g7a_tprep", 3, "打破 <b>說對的</b>", "go home,go there,come here,go to school,get home", "go to home,go to there,come to here,go school,get to home", "home、here、there 前面不加 to；school 要加"],
    ["g8a_wthr", 2, "It is ___ today.", "sunny,rainy,windy,cloudy,snowy,foggy", "sun,rain,wind,cloud,snow,fog", "說天氣要用形容詞，字尾加 y"],
    ["g8a_pastprog", 0, "He was ___ then.", "eating,sleeping,reading,running,cooking,singing", "eat,slept,reads,ran,cooks,sang", "那時正在做：was＋V-ing"],
    ["g8a_toing", 0, "I ___ to go.", "want,need,hope,decided,like", "enjoy,finish,mind,keep,avoid", "want、need 接 to V；enjoy、mind 接 V-ing"],
    ["g8a_toing", 1, "I enjoy ___.", "reading,singing,cooking,dancing,hiking,fishing", "to read,sing,to cook,to dance,hike,to fish", "enjoy 後面接 V-ing"],
    ["g8a_itto", 1, "It is fun ___.", "to swim,to sing,to cook,to read,to dance", "swim,sings,cooked,read,dances", "It is＋形容詞＋to V"],
    ["g8a_trans", 0, "He goes to school ___.", "by bus,by car,by bike,by train,on foot", "by a bus,by a car,by a bike,by a train,on feet", "by 後面不加 a，走路是 on foot"],
    ["g8a_going", 0, "Let's go ___.", "swimming,shopping,hiking,fishing,camping", "swam,to shopping,to hiking,fished,camped", "去做活動：go＋V-ing"],
    ["g8a_will", 0, "He will ___.", "go,come,eat,help,win,sing", "goes,coming,ate,helps,won,sang", "will 後面用動詞原形"],
    ["g8a_will", 2, "He is going to ___.", "see it,buy it,take it,make it,run", "saw it,bought it,took it,made it,ran", "be going to 後面用動詞原形"],
    ["g8a_bcof", 1, "… because of ___.", "the rain,his mom,the game,you,the noise", "it rained,he cried,I was ill,she left,we lost", "because of 後面接名詞，不接句子"],
    ["g8a_bcof", 0, "… because ___.", "it rained,he cried,I was ill,she came,we lost", "the rain,his mom,the game,the noise,the test", "because 後面要接句子"],
    ["g8a_tellto", 0, "He told me ___.", "to go,to wait,to stop,to read,to help", "go,waiting,stopped,reading,helped", "tell＋人＋to V"],
    ["g8b_comp", 0, "She is ___ than me.", "taller,faster,older,better,stronger,busier", "tall,fast,old,good,strong,busy", "有 than，要用比較級"],
    ["g8b_comp", 1, "打破 <b>比較級拼對的</b>", "bigger,happier,hotter,easier,nicer,busier", "biger,happyer,hoter,easyer,nicier,busyer", "看字尾決定怎麼加 er"],
    ["g8b_comp", 2, "打破 <b>比較級說對的</b>", "more careful,more famous,more useful,more popular,more helpful", "carefuler,famouser,usefuler,popularer,helpfuler", "長的字前面加 more"],
    ["g8b_link", 0, "He looks ___ today.", "happy,sad,angry,busy,hungry", "happily,sadly,angrily,busily,hungrily", "look 表示「看起來」，後面接形容詞"],
    ["g8b_sup", 0, "He is the ___ in my class.", "tallest,best,fastest,oldest,worst,youngest", "taller,better,faster,older,bad,young", "全班最…，用最高級"],
    ["g8b_self", 0, "打破 <b>拼對的「自己」</b>", "myself,yourself,himself,herself,themselves,ourselves", "meself,youself,hisself,sheself,theirselves,usselves", "反身代名詞要背拼法"],
    ["g8b_used", 0, "I used to ___.", "swim,sing,live here,play,cook", "swam,sang,lived here,played,cooks", "used to 後面用動詞原形"],
    ["g8b_adv", 1, "He works ___.", "well,hard,carefully,quietly,carelessly", "good,hardly,careful,quiet,careless", "形容動作要用副詞；hard 不加 ly"],
    ["g8b_cause", 0, "Let him ___.", "go,eat,try,sleep,speak,win", "goes,eating,to try,slept,spoke,won", "let＋人＋動詞原形"],
    ["g8b_cause", 1, "She made me ___.", "cry,laugh,wait,clean,study", "to cry,laughing,waited,cleaning,to study", "make＋人＋動詞原形"],
    ["g8b_sense", 1, "I saw him ___.", "run,dancing,cry,singing,leave", "ran,to dance,cries,to sing,left", "see＋人＋原形或 V-ing"],
    ["g8b_must", 0, "You should ___.", "go,rest,eat,sleep,try", "to go,rested,eating,slept,tried", "should 後面用動詞原形"],
    ["g8b_haveto", 0, "He has to ___.", "work,study,wait,leave,drive", "works,studied,waiting,left,drove", "has to 後面用動詞原形"],
    ["g8b_able", 2, "He is able to ___.", "fly,swim,speak,win,draw", "flew,swam,spoke,won,drew", "be able to 後面用動詞原形"],
    ["g8b_some", 1, "One of the ___ is here.", "boys,girls,cats,men,books", "boy,girl,cat,man,book", "one of 後面接複數名詞"],
    ["g9a_perf", 1, "I have ___ it.", "seen,done,eaten,taken,written,broken", "saw,did,ate,took,wrote,broke", "have 後面用過去分詞"],
    ["g9a_perf", 4, "I've been here ___.", "for two days,since 2020,since Monday,for a week,since May", "since two days,for 2020,for Monday,since a week,for May", "for 接多久，since 接從什麼時候起"],
    ["g9a_feel", 0, "The movie is ___.", "boring,exciting,interesting,surprising,amazing", "bored,excited,interested,surprised,amazed", "東西讓人覺得…，用 -ing"],
    ["g9a_feel", 1, "I feel ___.（我的心情）", "bored,excited,interested,surprised,tired", "boring,exciting,interesting,surprising,tiring", "人自己的感覺，用 -ed"],
    ["g9a_too", 1, "He is ___ to play.", "old enough,tall enough,good enough,big enough,fast enough", "enough old,enough tall,enough good,enough big,enough fast", "形容詞放在 enough 前面"],
    ["g9a_pass", 0, "It was ___ by him.", "eaten,written,taken,broken,made,drawn", "ate,wrote,took,broke,makes,drew", "被…：be＋過去分詞"],
    ["g9a_pass2", 0, "It has been ___.", "done,sold,stolen,given,found", "did,sell,stole,gave,find", "has been＋過去分詞"],
    ["g9a_wh", 0, "I know ___.", "where he is,who she is,what it is,how he is,when it is", "where is he,who is she,what is it,how is he,when is it", "放在句子裡面，不倒裝"],
    ["g9a_rel", 0, "the ___ who came", "boy,man,girl,teacher,doctor,nurse", "book,car,cup,pen,house,desk", "who 只能指人"],
    ["g9b_phr", 1, "Please ___.", "put it away,turn it off,pick it up,take it off,throw it away", "put away it,turn off it,pick up it,take off it,throw away it", "it 要夾在中間"],
    ["g10a_link", 0, "It tastes ___.", "good,sweet,awful,strange,terrible", "well,sweetly,awfully,strangely,terribly", "taste 後面接形容詞"],
    ["g10a_itto", 0, "It is hard ___.", "to win,to learn,to sleep,to wait,to choose", "win,learn,sleeps,waited,chose", "It is＋形容詞＋to V"],
    ["g10a_perf", 1, "He has been ill ___.", "for years,since 2019,since then,for a month,since May", "since years,for 2019,for then,since a month,for May", "for 接多久，since 接從什麼時候起"],
    ["g10a_wh", 0, "I wonder ___.", "who they are,where she is,what it is,how he is,why he left", "who are they,where is she,what is it,how is he,why did he leave", "放在句子裡面，不倒裝"],
    ["g10a_pass", 1, "It can be ___.", "done,seen,fixed,found,made,taken", "did,saw,fixing,find,make,took", "can be＋過去分詞"],
    ["g10a_make", 1, "He got me ___.", "to agree,to sign,to try,to sing,to join", "agree,sign,try,sing,join", "get＋人＋to＋原形"],
    ["g10a_make", 0, "He had me ___.", "clean,wait,cook,sing,write", "to clean,to wait,to cook,sang,wrote", "have＋人＋原形"],
    ["g10a_because", 0, "… because of ___.", "his illness,the storm,the traffic,her advice,the war", "he was ill,it stormed,she left,I was late,they fought", "because of 接名詞，不接句子"],
    ["g10a_suchthat", 1, "It was such ___ that I cried.", "a sad story,a hot day,good news,bad luck,a long test", "sad,hot,good,bad,long", "such 後面要有名詞；只有形容詞用 so"],
    ["g10a_havepp", 0, "I had it ___.（我的車）", "fixed,washed,sold,checked,painted,stolen", "fix,wash,sell,check,paint,stole", "have＋東西＋p.p."],
    ["g10a_whto", 0, "I know ___.", "how to swim,what to do,where to go,when to stop,what to say", "how swim,what do,where go,when stop,what say", "疑問詞＋to＋原形"],
    ["g10a_ptc", 0, "He sat there, ___.", "singing,reading,smiling,crying,thinking", "sang,reads,smile,cried,think", "同時在做，用 V-ing"],
    ["g10b_sense", 0, "I heard her ___.", "sing,crying,laugh,shouting,scream", "sang,cried,to laugh,shouted,to scream", "hear＋人＋原形或 V-ing"],
    ["g10b_despite", 0, "Despite ___, he won.", "the rain,his age,being ill,the pain,the noise", "it rained,he is old,he was ill,it hurt,was noisy", "despite 接名詞或 V-ing"],
    ["g10b_asas", 0, "He is as ___ as me.", "tall,fast,old,strong,busy", "taller,faster,older,stronger,busier", "as … as 中間用原級"],
    ["g10b_hadpp", 0, "He had ___ by then.", "left,gone,eaten,seen it,begun", "leaving,went,ate,saw it,began", "had＋過去分詞"],
    ["g10b_trouble", 0, "I have trouble ___.", "sleeping,reading,walking,breathing,writing", "to sleep,read,walk,breathe,wrote", "have trouble＋V-ing"],
    ["g10b_keep", 0, "Keep the room ___.", "clean,warm,quiet,tidy,bright", "cleanly,warmly,quietly,tidily,brightly", "keep＋東西＋形容詞"],
    ["g10b_upon", 0, "Upon ___ it, he cried.", "seeing,hearing,reading,losing,finding", "see,heard,to read,lose,found", "upon＋V-ing"],
    ["g11a_findit", 0, "I find it ___ to learn.", "easy,hard,difficult,exciting,helpful", "easily,hardly,difficulty,excitingly,helpfully", "find it＋形容詞＋to V"],
    ["g11a_seems", 1, "He seems to ___.", "know,like it,be sad,need it,live here", "knows,likes it,is sad,needs it,lives here", "seem to＋原形"],
    ["g11a_saidto", 0, "He is said to ___.", "be rich,live alone,know it,be ill,own a car", "is rich,lives alone,knows it,was ill,owns a car", "be said to＋原形"],
    ["g11a_rather", 0, "I would rather ___.", "stay,sleep,walk,wait,read", "to stay,sleeping,walking,to wait,reading", "would rather＋原形"],
    ["g11a_seenV", 0, "He was seen ___.", "to leave,running,to cry,dancing,to fall", "leave,ran,cry,danced,fell", "被看見：be seen to V 或 V-ing"],
    ["g11a_nowithout", 0, "He left without ___.", "eating,crying,paying,looking,thinking", "eat,to cry,paid,look,think", "without＋V-ing"],
    ["g11a_canthelp", 0, "I can't help ___.", "laughing,crying,smiling,thinking,eating", "laugh,to cry,smiled,to think,ate", "can't help＋V-ing"],
    ["g11a_hightime", 0, "It's high time we ___.", "left,went,slept,began,ate", "to leave,going,to sleep,begun,eating", "high time＋人＋過去式"],
    ["g11b_suggest", 0, "I suggest that he ___.", "go,rest,leave,study,be here", "going,to rest,leaving,to study,being here", "suggest that＋人＋（should）原形"],
    ["g11b_if2", 0, "If I ___, I would help.", "had time,were you,knew it,saw him,could swim", "have time,am you,know it,see him,can swim", "跟現在事實相反，用過去式"],
    ["g11b_essential", 0, "It is essential that he ___.", "rest,study,stay,be ready,try", "to rest,studying,staying,being ready,to try", "essential that＋人＋（should）原形"],
    ["g11b_if3", 0, "If I had ___, I would have won.", "tried,known,seen it,begun,gone", "try,knew,saw it,began,went", "had＋過去分詞"],
    ["g11b_musthave", 1, "He must have ___.", "left,gone,seen it,eaten,lost", "leaving,went,saw it,ate,lose", "must have＋過去分詞"],
    ["g12a_lest", 0, "Run, lest he ___ you.", "see,catch,hear,find,beat", "to see,caught,hearing,to find,beating", "lest＋人＋（should）原形"],
    ["g12a_time", 1, "By 2030, he will have ___.", "gone,finished,grown up,begun,written it", "went,finish,grew up,began,wrote it", "will have＋過去分詞"],
    ["g12a_cadj", 0, "a ___ trip", "two-day,five-mile,ten-hour,three-week,one-month", "two-days,five-miles,ten-hours,three-weeks,one-months", "數字-名詞，名詞用單數"],
    ["g7a_pron", 5, "___ can sing.", "I,You,She,We,They", "My,Your,Her,Our,Their", "當主詞用 I、you、she、we、they"],
    ["g7a_pron", 7, "打破 <b>「誰的」寫對的</b>", "Kai's dad,Nana's bag,my dad's car,Amy's cat,Tom's book", "Kai dad,Nana bag,my dad car,Amy cat,Tom book", "人的後面加 's，表示「…的」"],
    ["g7a_pron", 4, "打破 <b>「誰的」用對的</b>", "your pen,my bag,her name,its tail,our class,their dog", "you pen,I bag,she name,it tail,we class,they dog", "後面接名詞，用 my、her、its…"],
    ["g7a_be", 1, "打破 <b>be 動詞用對的</b>", "Kai is,my dad is,the dogs are,Amy and I are,this book is,my cats are", "Kai are,my dad am,the dogs is,Amy and I am,this book are,my cats is", "一個配 is，兩個以上配 are"],
    ["g7a_be", 4, "打破 <b>「不是」寫對的</b>", "I'm not,he isn't,they aren't,we aren't,she isn't,it isn't", "I not am,he aren't,they isn't,we isn't,she not is,it not is", "not 放 be 後面；he 用 isn't，they 用 aren't"],
    ["g7a_be", 6, "打破 <b>問句開頭對的</b>", "Is he …?,Are you …?,Am I …?,Are they …?,Is it …?", "Are he …?,Is you …?,Is I …?,Is they …?,Are it …?", "I 配 am，he、she、it 配 is，其他配 are"],
    ["g7a_age", 1, "a ___ boy", "six-year-old,ten-year-old,two-year-old,five-year-old,nine-year-old", "six-years-old,ten years old,two-years-old,five years old,nine-years-old", "放在名詞前面，year 不加 s"],
    ["g7a_adj", 2, "打破 <b>形容詞寫對的</b>", "big dogs,red cars,nice bags,tall boys,good books", "bigs dogs,reds cars,nices bags,talls boys,goods books", "形容詞不加 s，名詞才加"],
    ["g10a_that", 0, "I think that ___.", "he is nice,she left,we can go,it is late,they know", "he nice,she leaving,we going,it late,they knowing", "that 後面要有主詞＋動詞"],
    ["g10a_that", 1, "I am ___ that he won.", "sure,glad,sad,surprised,proud", "surely,gladly,sadly,surprise,pride", "be＋形容詞＋that"],
    ["g10a_link", 1, "It looks ___.", "nice,sad,like snow,like rain,old,like water", "nicely,like sad,snow,rain,like old,water", "look＋形容詞；look like＋名詞"]];
  const okOf = (g, o) => g.set.ok[o.i] || g.set.ok[0];   // FG_20261225：一題一個答案的題組，錯的牌子都對到同一個答案
  const wrongNote = (g, o, w) => `要用 ${okOf(g, o)}（${w}）`;
  // 6 關通關；這一課的題組（sets.own 組）較多就多幾關，最多 8 關
  const swN = g => Math.max(6, Math.min(8, g.sets.own || 0));
  const sword = {
    can: o => (o.sets || []).length > 0, left: () => [], busy: g => !!g.fly, name: '飛劍彈彈', wonT: '通關！', hearts: 3, maxW: 560, tip: ['黃框是會打到的字，對好再放手', '只框到對的，框越多分數越高'], tipY: 0.66,
    stat: g => `最多一劍打中 ${g.top} 個，過了 ${g.won ? g.round : g.round - 1} 關`,
    start(g) { g.round = 0; g.idle = 0; g.sets = g.o.sets; g.fly = null; g.marks = []; g.aimA = -Math.PI / 2; sword.next(g); },
    next(g) {
      if (g.round >= swN(g)) return won(g); g.idle = 0; g.bad = 0;
      const s = g.set = g.sets[g.round % g.sets.length]; g.round++; const nOk = Math.min(g.round < 3 ? 4 : 5, s.ok.length), nNo = g.round < 4 ? 2 : 3;
      const oi = shuf(s.ok.map((_, i) => i)).slice(0, nOk), ni = shuf(s.no.map((_, i) => i)).slice(0, nNo), all = shuf([...oi.map(i => ({ t: s.ok[i], ok: 1, i })), ...ni.map(i => ({ t: s.no[i], ok: 0, i }))]);
      const cells = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) cells.push([c, r]);
      g.sink = 0; let top = null;   // 排幾種擺法，挑乾淨路線最多的：每一關都要有路可以只打到對的、避開錯的
      for (let k = 0; k < 10; k++) { const use = shuf(cells); g.tiles = all.map((a, i) => ({ ...a, c: use[i][0], r: use[i][1], hp: 1, in: i * 0.04 })); g.bumps = use.slice(all.length, all.length + (g.round > 1 ? 1 : 0)).map(([c, r]) => ({ c, r, p: 0 }));
        let v = 0; for (let a = -Math.PI + 0.2; a < -0.2; a += 0.04) { const h = sword.trace(g, a).hit; if (h.length && h.every(o => o.ok)) v += h.length; } if (!top || v > top[0]) top = [v, g.tiles, g.bumps]; if (v > 24) break; }
      [, g.tiles, g.bumps] = top; g.sink = 0; g.sinkTo = 0; g.t0 = g.t; g.clear = 0;
      q(g, `<span>第 ${g.round} / ${swN(g)} 關</span>${s.q.includes('___') && !s.q.includes('<b>') ? `${s.q}<em>打破<b>可以填的</b></em>` : s.q}`);
    },
    geo(g, o) { const w = g.W / 3, h = Math.min(66, g.H * 0.105); return { x: w * (o.c + 0.5) + (o.r % 2 ? 1 : -1) * w * 0.05, y: 44 + h * 0.5 + o.r * (h + 14) + g.sink, w: Math.min(w - 34, 128), h: h - 16 }; },
    hero: g => [g.W / 2, g.H - 44],
    setAim(g, x, y) { const [hx, hy] = sword.hero(g); let a = Math.atan2(y - hy, x - hx); if (y > hy - 6) a = x < hx ? -Math.PI + 0.18 : -0.18; g.aimA = clamp(a, -Math.PI + 0.18, -0.18); g.aim = true; },
    down(g, x, y) { if (!g.fly && !g.clear) sword.setAim(g, x, y); }, move(g, x, y, e) { if (g.fly || g.clear) return; if (g.down || e.pointerType === 'mouse') sword.setAim(g, x, y); if (!g.down) g.aim = e.pointerType === 'mouse'; }, up(g, x, y) { if (g.fly || g.clear || !g.aim) return; sword.setAim(g, x, y); sword.fire(g); },
    key(g, k) { if (k === ' ' || k === 'Enter' || k === 'ArrowUp') sword.fire(g); },
    // 走 3 點：撞牆、撞圓盤會彈；f.x,f.y 位置，f.vx,f.vy 方向（長度 1）。飛一趟：上去、下來就收劍，或彈滿 5 次
    go(g, f, real) {
      f.x += f.vx * 3; f.y += f.vy * 3; const r = 9;
      if (f.x < r || f.x > g.W - r) { f.vx = Math.abs(f.vx) * (f.x < r ? 1 : -1); f.x = clamp(f.x, r, g.W - r); f.n++; if (real) { S.ting(); burst(g, f.x, f.y, 4, 120, ['#fff', '#ffd84a']); } }
      if (f.y < r) { f.vy = Math.abs(f.vy); f.y = r; f.n++; if (real) { S.ting(); burst(g, f.x, f.y, 4, 120, ['#fff', '#ffd84a']); } }
      for (const b of g.bumps) { const p = sword.geo(g, b), R0 = p.h * 0.5, dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < R0 + r && f.vx * dx + f.vy * dy < 0) { const nx = dx / d, ny = dy / d, k = 2 * (f.vx * nx + f.vy * ny); f.vx -= k * nx; f.vy -= k * ny; if (Math.abs(f.vy) < 0.15) { f.vy = f.vy < 0 ? -0.15 : 0.15; const m = Math.hypot(f.vx, f.vy); f.vx /= m; f.vy /= m; } f.x = p.x + nx * (R0 + r); f.y = p.y + ny * (R0 + r); f.n++; if (real) { b.p = 1; add(g, 20); pop(g, '+20', p.x, p.y - 20, 18); S.ting(); tone(520, 0, 0.18, 0.12, 'square', 780); g.shake = 4; } } }
      return f.n > 5 || (f.vy > 0 && f.y > g.H - 60);
    },
    mark(g, o, p, ok) { g.marks.push({ t: o.t, ok, x: p.x, y: p.y, w: p.w, h: p.h, l: ok ? 1 : 2.4 }); },
    touch(g, f) { for (const o of g.tiles) { if (!o.hp) continue; const p = sword.geo(g, o), dx = Math.max(Math.abs(f.x - p.x) - p.w / 2, 0), dy = Math.max(Math.abs(f.y - p.y) - p.h / 2, 0); if (dx * dx + dy * dy <= 49) return [o, p]; } return null; },
    trace(g, a) { const [x, y] = sword.hero(g), f = { x, y: y - 26, vx: Math.cos(a), vy: Math.sin(a), n: 0 }, pts = [], hit = []; for (let i = 0; i < 1500; i++) { const end = sword.go(g, f, false), t = sword.touch(g, f); if (t && !hit.includes(t[0])) hit.push(t[0]); if (i % 5 === 0) pts.push([f.x, f.y]); if (end) break; } return { pts, hit }; },
    fire(g) { if (g.fly || g.clear || g.t - g.t0 < 0.25) return; g.tip = null; const [x, y] = sword.hero(g); g.fly = { x, y: y - 26, vx: Math.cos(g.aimA), vy: Math.sin(g.aimA), n: 0, d: 0, hits: 0, tr: [], t: 0 }; g.aim = false; S.whoosh(); buzz(10); },
    update(g, dt) {
      g.sink += (g.sinkTo - g.sink) * Math.min(1, dt * 8); g.bumps.forEach(b => { b.p = Math.max(0, b.p - dt * 4); }); g.marks = g.marks.filter(m => (m.l -= dt) > 0);
      if (!g.fly) { const k = (g.keys.ArrowRight ? 1 : 0) - (g.keys.ArrowLeft ? 1 : 0); if (k) { g.aimA = clamp(g.aimA + k * dt * 1.3, -Math.PI + 0.18, -0.18); g.aim = true; } }
      if (g.clear) { g.clear -= dt; if (g.clear <= 0) { g.clear = 0; sword.next(g); } return; }
      const f = g.fly; if (!f) return; f.t += dt; f.d += 760 * dt;
      while (f.d >= 3 && g.fly) {
        f.d -= 3; const end = sword.go(g, f, true), hit = sword.touch(g, f);
        if (hit) { const [o, p] = hit;
          if (o.ok) { o.hp = 0; sword.mark(g, o, p, true); f.hits++; g.streak++; f.last = o.t; good(g, g.set.key + '|' + o.t, p.x, p.y); S.hit(f.hits + 1); buzz(12 + f.hits * 6); g.stopT = fxOn ? 0.035 + Math.min(0.06, f.hits * 0.012) : 0; g.shake = 3 + f.hits * 2; burst(g, p.x, p.y, 10 + f.hits * 5, 220 + f.hits * 40, ['#ffd84a', '#fff', '#ff8a5c', '#8fe3c8']); if (f.hits > 1) pop(g, `×${f.hits}`, p.x, p.y - p.h * 0.9, 24 + f.hits * 5, f.hits > 1 ? '#ffd84a' : '#fff'); if (f.hits === 3 && fxOn) g.slow = 0.35; if (!g.tiles.some(z => z.ok && z.hp)) { sword.land(g); return; } }
          else {   // 打錯：牌子變紅打叉、寫出正確的，扣一顆心（放手前就看得到會打到哪些字，所以不分第幾個）
            const free = !g.bad; g.bad = (g.bad || 0) + 1; o.hp = 0; sword.mark(g, o, p, false); burst(g, p.x, p.y, 12, 180, ['#ff6a5a', '#5a4a5e']); slip(g, g.set.key + '|' + o.t); g.wrong.set(o.t, wrongNote(g, o, g.set.why));
            const y = clamp(p.y + p.h + 26, 80, g.H - 190); pop(g, `要用 ${okOf(g, o)}`, g.W / 2, y, Math.min(30, g.W / (okOf(g, o).length + 5) * 1.5), '#fff', '#b3202a', 2.6); note(g, g.set.why, y + 38, 22, '#ffd9d2', '#4a1020', 2.6);
            sword.land(g, true); if (free) { g.streak = 0; g.shake = 8; S.bad(); buzz(40); pop(g, '這關第一次，不扣心', g.W / 2, y - 40, 21, '#fff3a8', '#4a1020', 2.2); } else hurt(g, o.t, wrongNote(g, o, g.set.why)); return;
          }
        }
        if (end && g.fly) sword.land(g);
      }
      if (g.fly) { f.tr.push([f.x, f.y]); if (f.tr.length > 14) f.tr.shift(); }
    },
    land(g, bad) {
      const f = g.fly; g.fly = null; const n = f.hits; g.top = Math.max(g.top, n);
      if (n) { if (f.last && !bad) say(g.set.q.includes('___') && !/<b>|…/.test(g.set.q) ? g.set.q.replace(/（.*?）/, '').replace('___', f.last) : f.last); const p = 100 * n * n; add(g, p); pop(g, n > 1 ? `一劍 ${n} 斬 +${p}` : `+${p}`, g.W / 2, g.H * 0.6, n > 1 ? 34 : 24, n > 1 ? '#ffd84a' : '#fff', '#5b1d3a', 1.4); }
      if (!g.tiles.some(z => z.ok && z.hp)) { g.clear = 1.1; add(g, 200); if (!g.bad) heal(g); S.win(); g.tiles.forEach(o => { if (o.hp) { const p = sword.geo(g, o); burst(g, p.x, p.y, 8, 200, ['#ffd84a', '#fff']); o.hp = 0; } }); setTimeout(() => { if (G === g) pop(g, `過關 +200`, g.W / 2, g.H * 0.36, 38, '#8fffd0', '#0d4a44', 1.1); }, 180); return; }
      // 連續兩劍都沒打到：說還有幾個；再兩劍還是沒有：把一個對的框起來（這個就不算自己答對）
      if (n || bad) g.idle = 0; else if (++g.idle >= 2) { const L = g.tiles.filter(o => o.ok && o.hp); if (g.idle < 4 || L.some(o => o.help)) pop(g, `還有 ${L.length} 個對的沒打`, g.W / 2, g.H * 0.6, 27, '#fff', '#5b1d3a', 2); else { const o = pick(L); o.help = 1; slip(g, g.set.key + '|' + o.t); g.wrong.set(o.t, '這個也是對的'); pop(g, `${o.t} 也是對的`, g.W / 2, g.H * 0.6, 27, '#fff', '#1f7a4d', 2.2); } }
      if (!bad) g.sinkTo += 14; const line = g.H - 128;
      for (const o of g.tiles) if (o.ok && o.hp) { const p = sword.geo(g, o); if (p.y - g.sink + g.sinkTo + p.h / 2 > line) { o.hp = 0; pop(g, `${o.t} 掉下來了`, g.W / 2, g.H * 0.5, 24, '#ffb3a3', '#4a1020', 1.6); slip(g, g.set.key + '|' + o.t); hurt(g, o.t, '這個是對的，要打'); break; } }
      if (!g.over && !g.tiles.some(z => z.ok && z.hp)) g.clear = 1;
    },
    draw(g, c) {
      const { W, H } = g, s = c.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#43235f'); s.addColorStop(0.45, '#c2436a'); s.addColorStop(0.8, '#ff9a5a'); s.addColorStop(1, '#ffc977'); c.fillStyle = s; c.fillRect(-20, -20, W + 40, H + 40);
      c.fillStyle = '#ffe2a0'; c.beginPath(); c.arc(W * 0.72, H * 0.68, W * 0.13, 0, TAU); c.fill();
      [['#a83d63', 0.74, 0.07, 1.3], ['#7a2c55', 0.82, 0.05, 2.1]].forEach(([k, y, a, m]) => { c.fillStyle = k; c.beginPath(); c.moveTo(-20, H + 20); for (let x = -20; x <= W + 20; x += 12) c.lineTo(x, H * y - Math.abs(Math.sin(x / W * 4 * m + m)) * H * a * 1.6); c.lineTo(W + 20, H + 20); c.fill(); });
      c.fillStyle = '#3b1a3d'; c.fillRect(-20, H - 16, W + 40, 40); c.strokeStyle = '#ffffff55'; c.lineWidth = 2; c.setLineDash([4, 8]); c.beginPath(); c.moveTo(0, H - 128); c.lineTo(W, H - 128); c.stroke(); c.setLineDash([]);
      for (const b of g.bumps) { const p = sword.geo(g, b), r = p.h * 0.5 * (1 + b.p * 0.18); c.fillStyle = '#5b1d3a'; c.beginPath(); c.arc(p.x, p.y + 4, r, 0, TAU); c.fill(); c.fillStyle = b.p > 0 ? '#fff' : '#ffd84a'; c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.fill(); c.strokeStyle = '#c9702a'; c.lineWidth = 4; c.beginPath(); c.arc(p.x, p.y, r * 0.62, 0, TAU); c.stroke(); c.fillStyle = '#c9702a'; c.beginPath(); c.arc(p.x, p.y, r * 0.2, 0, TAU); c.fill(); }
      let fs = 25; for (const o of g.tiles) { const p = sword.geo(g, o); fs = Math.min(fs, fit(c, o.t, p.w - 26, 27, 12)); }
      for (const o of g.tiles) { if (!o.hp) continue; const p = sword.geo(g, o), k = clamp((g.t - g.t0 - o.in) * 6, 0, 1), y = p.y - (1 - k) * 60; c.globalAlpha = k; c.strokeStyle = '#5b1d3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x, y - p.h / 2); c.lineTo(p.x, y - p.h / 2 - 9); c.stroke(); c.fillStyle = '#5b1d3a'; rr(c, p.x - p.w / 2, y - p.h / 2 + 4, p.w, p.h, 12); c.fill(); c.fillStyle = '#fff6e6'; rr(c, p.x - p.w / 2, y - p.h / 2, p.w, p.h, 12); c.fill(); c.fillStyle = '#e4573d'; rr(c, p.x - p.w / 2, y - p.h / 2, 7, p.h, 3); c.fill(); rr(c, p.x + p.w / 2 - 7, y - p.h / 2, 7, p.h, 3); c.fill(); c.fillStyle = '#2b1a2e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${fs}px ${LAT}`; c.fillText(o.t, p.x, y + 1); if (o.help) { c.strokeStyle = '#5dff9b'; c.lineWidth = 4 + Math.sin(g.t * 8) * 1.5; rr(c, p.x - p.w / 2 - 3, y - p.h / 2 - 3, p.w + 6, p.h + 6, 14); c.stroke(); } c.globalAlpha = 1; }
      for (const m of g.marks) { const x = m.x + (m.ok ? 0 : Math.sin(g.t * 50) * Math.max(0, m.l - 2) * 14), t = `${m.ok ? '✓' : '✗'} ${m.t}`; c.save(); c.globalAlpha = Math.min(1, m.l * 3); c.fillStyle = m.ok ? '#1f9d5b' : '#d3242f'; rr(c, x - m.w / 2 - 4, m.y - m.h / 2 - 4, m.w + 8, m.h + 8, 14); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; fit(c, t, m.w - 6, 24, 12); c.fillText(t, x, m.y + 1); c.restore(); }
      const [hx, hy] = sword.hero(g); if (g.aim && !g.fly && !g.clear) { const T = sword.trace(g, g.aimA); c.fillStyle = '#fff'; T.pts.forEach(([x, y], i) => { c.globalAlpha = Math.max(0.35, 1 - i / 130); c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill(); }); c.globalAlpha = 1; c.strokeStyle = '#ffd84a'; c.lineWidth = 5; for (const o of T.hit) { const p = sword.geo(g, o); rr(c, p.x - p.w / 2 - 3, p.y - p.h / 2 - 3, p.w + 6, p.h + 6, 14); c.stroke(); } }
      kid(c, hx, hy, 1.05); if (!g.fly) blade(c, hx + Math.cos(g.aimA) * 30, hy - 14 + Math.sin(g.aimA) * 30, g.aimA, 0.95); else { const f = g.fly; f.tr.forEach(([x, y], i) => { c.globalAlpha = i / 16; c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(x, y, 2 + i * 0.55 + f.hits, 0, TAU); c.fill(); }); c.globalAlpha = 1; blade(c, f.x, f.y, Math.atan2(f.vy, f.vx), 1.05, '#ffe9a855'); }
    }
  };

  /* ================= 二、丹爐合成：英文碰到自己的中文就合成丹 ================= */
  // words：[{ id, w, zh }]。只留好放進丸子的：英文 2–9 個字母、中文 1–5 個字；中文意思重疊的只留一個
  const zh1 = z => String(z || '').split(/\n|；|;/)[0].replace(/^(\[?[a-z]+\.\]?\s*[\/&,]?\s*)+/i, '').replace(/[（(][^）)]*[）)]/g, '').split(/[，,、]/)[0].trim();
  const senses = z => String(z || '').replace(/\[?[a-z]+\.\]?/gi, '').replace(/[（(][^）)]*[）)]/g, '').split(/[\n；;，,、\s\/]+/).map(x => x.replace(/[的地]$/, '')).filter(Boolean);
  const clash = (a, b) => a.some(x => b.some(y => x === y || (x.length > 1 && y.includes(x)) || (y.length > 1 && x.includes(y))));
  function tidy(o, max, min, re, zl = 5, dup = false) { const out = [], seen = new Set(); for (const [i, l] of [o.words || [], shuf(o.pool || [])].entries()) for (const w of l) { if (i && out.length >= min) break; const e = String(w.w || '').trim(), z = zh1(w.zh), se = senses(w.zh); if (!re.test(e) || e.length > max || !z || z.length > zl || /[….~～]/.test(z) || !/[\u3400-\u9fff]/.test(z) || seen.has(e.toLowerCase()) || (!dup && out.some(x => clash(x.se, se)))) continue; seen.add(e.toLowerCase()); out.push({ id: String(w.id != null ? w.id : e), en: e, zh: z, ph: String(w.ph || ''), se, own: !i }); } return out; }
  const PILL = [null, ['#7fd6a8', '#2f9a70', '青丹'], ['#8ab6ff', '#3f6fd0', '水丹'], ['#d7a1ff', '#8a4bc9', '紫丹'], ['#ff9c8a', '#d6463a', '赤丹'], ['#ffe27a', '#e09a1c', '金丹'], ['#fff', '#ff9d3c', '日丹']];
  // 一關 10 個字（2026-12-23 使用者「下面先配 10 個中文，上面直接丟對準 10 個英文」）：中文先排在爐底，一次丟一顆英文，第一個碰到的中文就是答案
  // o.once＝當練習用（中翻英）：只玩這一組、不扣心，錯的排到最後再出，全部配完直接 onDone(結果)
  const PILL_N = 10, pillWs = o => o.big ? tidy(o, 30, 0, /^[A-Za-zÀ-ÿ]/, 8, true) : tidy(o, 16, o.once ? 0 : 10, /^[A-Za-z][A-Za-z' -]+$/, 8, true);   // big＝大丹爐（BP1_20270101）：長的字、片語也放進來
    // 整課（或好幾組）的字都放進來，不夠 10 個才補別的字
  const pill = {
    can: o => { const w = pillWs(o); return w.length >= (o.once ? 3 : 8) && w.some(x => x.own); }, left: g => (g.o.once ? g.o.words : g.ws.filter(w => w.own)).map(w => String(w.id)), busy: () => false, name: '丹爐合成', wonT: '整課的字都配完了！', hearts: 3, maxW: 430, tip: ['點對的中文，瞬間到位', '第 1 關錯了不扣心'], tipY: 0.4,
    stat: g => `配對 ${g.pairs} 個字，過了 ${g.won ? g.round : g.round - 1} 關`,
    start(g) { g.did = new Set(); g.b = []; g.pairs = 0; g.big = 0; g.round = 0; g.ws = pillWs(g.o); g.bag = []; g.x = g.W / 2; g.cool = 0; g.chain = 0; g.chT = 0; g.marks = []; pill.next(g); },
    rad: (g, lv) => g.W * (lv ? [0, 0.062, 0.085, 0.112, 0.145, 0.185, 0.23][lv] : 0.112),
    // 下一關：收掉爐裡的丹，排 10 個中文（這一課還沒出過的先出）
    next(g) {
      g.round++; g.clear = 0; g.bad = 0; for (const a of g.b) burst(g, a.x, a.y, 10, 220, [PILL[a.lv || 1][0], '#ffd84a', '#fff']); g.b = []; const set = [];
      // 還沒出過的先出；同一關不放意思重疊的字（一顆中文不會有兩個答案）
      const take = () => { for (let k = g.bag.length - 1; k >= 0 && set.length < PILL_N; k--) if (!set.some(x => x === g.bag[k] || clash(x.se, g.bag[k].se))) set.push(g.bag.splice(k, 1)[0]); };
      if (g.round === 1) g.bag = g.o.big ? g.ws.slice().reverse() : [...shuf(g.ws.filter(w => !w.own)), ...shuf(g.ws.filter(w => w.own))]; take(); if (set.length < 6 && !g.o.once) { g.bag = [...shuf(g.ws.filter(w => !g.bag.includes(w) && !set.includes(w))), ...g.bag]; take(); } set.forEach(w => g.did.add(w.id));
      const N = set.length;
      g.todo = set.map(w => ({ ...w, miss: 0 })); g.size = N; const B = pill.box(g), rr0 = pill.rad(g, 0), w = B.r - B.l; let k = 0, row = 0;
      for (const a of shuf(g.todo)) { const cols = row % 2 ? 3 : 4; g.b.push({ id: a.id, t: a.zh, en: 0, lv: 0, r: rr0, x: B.l + w * (k + (row % 2 ? 1 : 0.5)) / 4, y: B.b - rr0 - row * rr0 * 1.78, vx: 0, vy: 0, age: 0, fresh: 0, sq: 1 }); if (++k >= cols) { k = 0; row++; } }
      if (g.round > 1) S.win(); g.cur = null; g.cool = 0.5;
    },
    lim: g => g.o.once || g.round < 2 ? 0 : Math.max(5, 9 - g.round),   // 第 2 關開始，拿太久會自己掉下去
    // 直直丟下去第一個會碰到哪一顆中文（丹會讓路，不擋）
    first(g, x) { const r0 = pill.rad(g, 0); let hit = null, top = 1e9; for (const o of g.b) { if (o.lv || o.en) continue; const m = o.r + r0, dx = o.x - x; if (Math.abs(dx) >= m) continue; const y = o.y - Math.sqrt(m * m - dx * dx); if (y < top) { top = y; hit = o; } } return hit; },
    open(g, id) { const B = pill.box(g), r0 = pill.rad(g, 0), z = g.b.find(o => !o.lv && !o.en && o.id === id); return !!z && [0, -0.3, 0.3, -0.6, 0.6].some(k => pill.first(g, clamp(z.x + k * r0, B.l + r0, B.r - r0)) === z); },
    turn(g) { const ok = g.todo.filter(w => pill.open(g, w.id)), from = ok.length ? ok : g.todo, m = Math.min(...from.map(w => w.miss)), w = pick(from.filter(z => z.miss === m)); g.cur = { id: w.id, t: w.en, ph: w.ph, en: 1 }; g.hold = 0; pill.head(g); g.tn = 0.28; pill.talk(g, g.cur); },   // tn：換字後 0.28 秒內的點不算，連點兩下才不會把還沒看到的字丟掉
    // SM1_20270101 使用者「英文字出現後 也可以念三次英文 但使用者按了答案了就停」：丟下去（drop 會 hush）、換字、離開就不再念
    async talk(g, cur) { for (let i = 0; i < 3; i++) { if (G !== g || g.over || g.cur !== cur || document.hidden) return; try { await Promise.race([say(cur.t), nap(5000)]); } catch (e) { /* */ } await nap(500); } },
    head(g) { q(g, `<span>${g.o.once ? `${g.pairs} / ${g.ws.length}` : `第 ${g.round} 關 ${g.size - g.todo.length} / ${g.size}`}</span><b class="nx">${g.cur ? esc(g.cur.t) : ''}</b>`); },
    box: g => ({ l: 16, r: g.W - 16, b: g.H - 30, top: 96 }),
    down(g, x, y) { g.x = x; g.py = y; }, move(g, x, y) { g.x = x; g.py = y; }, up(g, x, y) { g.x = x; g.py = y; pill.drop(g); },
    // TY1_20270101 手指（滑鼠）點在哪一顆中文上就是哪一顆，被別顆壓住也可以；點在空的地方：同一直線上最上面那一顆
    aim(g, x) { let z = null, m = 1e9; if (g.py != null) for (const o of g.b) { if (o.lv || o.en) continue; const d = Math.hypot(o.x - g.x, o.y - g.py); if (d <= o.r + 3 && d < m) { m = d; z = o; } } return z || pill.first(g, x); }, key(g, k) { if (/^Arrow(Left|Right)$/.test(k)) g.py = null; if (k === ' ' || k === 'Enter' || k === 'ArrowDown') pill.drop(g); },
    // TY1 使用者「單爐我不想等他掉下來 能瞬間到位嗎」「但撞到的特效可以保留」：直接放到碰到那顆中文的位置，同一格畫面就判定；一條光表示從哪裡來
    drop(g, auto) { if (g.cool > 0 || g.tn > 0 || !g.cur || g.clear) return; const r = pill.rad(g, 0), B = pill.box(g), x = clamp(g.x, B.l + r, B.r - r); let z = pill.aim(g, x); if (!z && !auto) return;   // 點在沒有丹的地方：不算錯
      g.tip = null; const dx = z ? clamp(x - z.x, -z.r, z.r) : 0, fx = z ? clamp(z.x + dx, B.l + r, B.r - r) : x, fy = z ? z.y - Math.sqrt(Math.max(0, (z.r + r) ** 2 - (fx - z.x) ** 2)) : B.b - r;
      if (z && z.id !== g.cur.id && !(g.py != null && Math.hypot(z.x - g.x, z.y - g.py) <= z.r + 3)) z = g.b.find(o => !o.lv && !o.en && o.id === g.cur.id && Math.hypot(o.x - fx, o.y - fy) - o.r - r < 7) || z;   // 剛好在兩顆中間：算對的
      g.beam = { x, y: 48 + r, x2: fx, y2: fy, l: 0.16 }; g.b.push({ ...g.cur, z, lv: 0, r, x: fx, y: fy, vx: 0, vy: 0, age: 0, fresh: 1, sq: 0 }); g.cur = null; g.cool = 0.05; hush(); },
    // 丟錯：打叉、寫出它的中文，正確的那一顆亮綠框；這個字排到最後再出一次
    miss(g, a, z) {
      g.b = g.b.filter(o => o !== a); g.bad = 1; const w = g.todo.find(o => o.id === a.id); w.miss++; g.marks.push({ x: a.x, y: a.y, r: a.r, t: a.t, l: 2 }); g.glow = { id: a.id, l: 2.2 }; if (z) z.red = 1;
      burst(g, a.x, a.y, 12, 180, ['#ff6a5a', '#5a4a5e']); pop(g, `${w.en}＝${w.zh}`, g.W / 2, g.H * 0.3, Math.min(32, g.W / (w.en.length * 0.62 + w.zh.length + 1.5)), '#fff', '#b3202a', 2.3); slip(g, w.id); g.chain = 0; say(w.en); g.cool = 0.9;
      if (g.o.once || g.round < 2) { g.streak = 0; g.shake = 8; S.bad(); buzz(40); g.wrong.set(w.en, w.zh); } else hurt(g, w.en, w.zh);
    },
    update(g, dt) {
      const B = pill.box(g), k = (g.keys.ArrowRight ? 1 : 0) - (g.keys.ArrowLeft ? 1 : 0); g.x = clamp(g.x + k * dt * 420, B.l, B.r); g.marks = g.marks.filter(m => (m.l -= dt) > 0); if (g.glow && (g.glow.l -= dt) <= 0) g.glow = null;
      if (g.clear) { if ((g.clear -= dt) <= 0) { if (g.o.once && !g.bag.length) return finish(g); if (!g.o.once && g.round > 1 && g.ws.every(w => !w.own || g.did.has(w.id))) return won(g); pill.next(g); } }
      else if (!g.todo.length) { g.clear = 0.9; const p = 500 + (g.bad ? 0 : 500); add(g, p); S.win(); pop(g, `${g.bad ? '過關' : '全對'} +${p}`, g.W / 2, g.H * 0.36, 40, '#8fffd0', '#0d4a44', 1.3); if (!g.bad && !g.o.once) heal(g); }
      else if (g.cur) { g.cool -= dt; const L = pill.lim(g); if (!g.tip) g.hold += dt; if (L && g.hold >= L) pill.drop(g, true); }
      else if (!g.b.some(a => a.en) && (g.cool -= dt) <= 0) { g.cool = 0; pill.turn(g); }
      if (G !== g) return; if ((g.chT -= dt) <= 0) g.chain = 0;
      const n = 4, h = dt / n, merges = [];
      for (let s = 0; s < n; s++) {
        for (const a of g.b) { if (a.en) continue; a.vy += 1500 * h; a.vx *= 0.998; a.x += a.vx * h; a.y += a.vy * h; }
        const f = g.b.find(a => a.en);   // 丟下來的英文：第一個碰到的中文就是答案
        if (f) { const z = f.z && g.b.includes(f.z) ? f.z : null; if (z && z.id === f.id) { f.gone = z.gone = 1; merges.push([f, z, true]); } else { pill.miss(g, f, z); if (g.over) return; } g.b = g.b.filter(a => !a.gone); }
        for (let it = 0; it < 3; it++) {
          for (const a of g.b) { if (a.x < B.l + a.r) { a.x = B.l + a.r; a.vx = Math.abs(a.vx) * 0.2; } if (a.x > B.r - a.r) { a.x = B.r - a.r; a.vx = -Math.abs(a.vx) * 0.2; } if (a.y > B.b - a.r) { if (a.vy > 160) { a.sq = 1; if (a.fresh) S.plop(); } a.y = B.b - a.r; a.vy *= -0.12; a.vx *= 0.96; if (a.fresh === 1) a.fresh = 0; } }
          for (let i = 0; i < g.b.length; i++) for (let j = i + 1; j < g.b.length; j++) {
            const a = g.b[i], b = g.b[j]; if (a.en || b.en) continue; const dx = b.x - a.x, dy = b.y - a.y, m = a.r + b.r, d2 = dx * dx + dy * dy; if (d2 >= (m + 1.5) * (m + 1.5)) continue; const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d;
            if (!a.gone && !b.gone && a.lv > 0 && a.lv === b.lv && a.lv < 6) { a.gone = b.gone = 1; merges.push([a, b, false]); continue; }
            if (d >= m) continue; const A = a.r * a.r, C = b.r * b.r, o = (m - d) / (A + C) * 0.8; a.x -= nx * o * C; a.y -= ny * o * C; b.x += nx * o * A; b.y += ny * o * A;
            const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { const J = -(1.08) * v / (1 / A + 1 / C); a.vx -= J * nx / A; a.vy -= J * ny / A; b.vx += J * nx / C; b.vy += J * ny / C; } const tx = -ny, ty = nx, vt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty, F = vt * 0.04; a.vx += F * tx; a.vy += F * ty; b.vx -= F * tx; b.vy -= F * ty;
          }
        }
      }
      if (merges.length) g.b = g.b.filter(a => !a.gone);
      for (const [a, b] of merges) {
        const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, lv = a.lv + 1; g.chain++; g.chT = 1.3; g.top = Math.max(g.top, g.chain); let p;
        if (!a.lv) { g.pairs++; if (g.o.onPair) try { g.o.onPair(a.id); } catch (e) { /* */ } g.todo = g.todo.filter(w => w.id !== a.id); pill.head(g); const e = a.en ? a : b, z = a.en ? b : a; p = 200 * Math.min(6, g.streak + 1); g.streak++; pop(g, `✓ ${e.t} ${z.t}`, x, y - 26, 27, '#fff', '#12403c', 1); good(g, a.id, x, y); pop(g, `${g.streak > 1 ? `連對 ${g.streak} ` : ''}+${p}`, x, y - 62, 25, '#ffe27a', '#6b2c12', 1.3); } else { p = 60 * 2 ** lv * Math.min(6, g.chain); g.fl = g.fl.filter(f => !f.pl); pop(g, `${g.chain > 2 ? `連 ${g.chain} 次 ` : ''}${PILL[lv][2]}！+${p}`, x, Math.max(y - 20, 190), 22 + lv * 3, '#ffe27a', '#6b2c12', 1.2); g.fl[g.fl.length - 1].pl = 1; }
        add(g, p); S.hit(g.chain + lv); buzz(12 + g.chain * 8); g.stopT = fxOn ? 0.03 + lv * 0.012 : 0; g.shake = 2 + lv * 2 + g.chain; burst(g, x, y, 10 + lv * 5, 170 + lv * 40, [PILL[lv][0], PILL[lv][1], '#fff']);
        if (a.lv && g.chain === 3 && fxOn) g.slow = 0.3; if (lv > g.big) { g.big = lv; if (lv > 2) S.win(); }
        for (const o of g.b) { const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy) || 1; if (d < 120) { o.vx += dx / d * 90; o.vy += dy / d * 90 - 40; } }
        if (!a.lv) { g.dz = [...(g.dz || []), { ...a, l: 0.22 }, { ...b, l: 0.22 }]; continue; }   // SM1 使用者「應該對到就直接兩顆一起瓦解」：不再留一顆丹在爐裡
        g.b.push({ lv, r: pill.rad(g, lv), x, y, vx: 0, vy: -60, age: 0, fresh: 0, high: 0, sq: 1 });
      }
      if (g.tn > 0) g.tn -= dt;
      if (g.beam && (g.beam.l -= dt) <= 0) g.beam = null;
      if (g.dz) g.dz = g.dz.filter(d => (d.l -= dt) > 0);
      for (const a of g.b) { a.age += dt; a.sq = Math.max(0, a.sq - dt * 5); a.red = Math.max(0, (a.red || 0) - dt); }
    },
    resize(g, sx, sy) { const B = pill.box(g); for (const a of g.b) { a.x *= sx; a.y = B.b - (B.b / sy - a.y) * sx; a.r = pill.rad(g, a.lv); } g.x *= sx; },
    ball(c, a, x, y, r, sq = 0) {
      c.save(); c.translate(x, y); c.scale(1 + sq * 0.12, 1 - sq * 0.12); c.fillStyle = '#0003'; c.beginPath(); c.arc(0, 3, r, 0, TAU); c.fill();
      if (a.lv) { const p = PILL[a.lv]; c.fillStyle = p[1]; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.fillStyle = p[0]; c.beginPath(); c.arc(-r * 0.06, -r * 0.08, r * 0.86, 0, TAU); c.fill(); c.fillStyle = '#ffffffb0'; c.beginPath(); c.ellipse(-r * 0.38, -r * 0.48, r * 0.22, r * 0.12, -0.6, 0, TAU); c.fill(); c.fillStyle = '#3a2430'; c.beginPath(); c.arc(-r * 0.28, 0, r * 0.09, 0, TAU); c.arc(r * 0.28, 0, r * 0.09, 0, TAU); c.fill(); c.strokeStyle = '#3a2430'; c.lineWidth = Math.max(1.5, r * 0.07); c.lineCap = 'round'; c.beginPath(); c.arc(0, r * 0.12, r * 0.2, 0.3, 2.85); c.stroke(); }
      else { c.fillStyle = a.en ? '#fff4dc' : '#12605a'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.strokeStyle = a.en ? '#d9722e' : '#6fd3bf'; c.lineWidth = 3.5; c.beginPath(); c.arc(0, 0, r - 2, 0, TAU); c.stroke(); c.fillStyle = a.en ? '#2b1a14' : '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; const m = !a.en && a.t.length > 3 ? Math.ceil(a.t.length / 2) : 0, L = m ? [a.t.slice(0, m), a.t.slice(m)] : [a.t], z = Math.min(...L.map(t => fit(c, t, r * (m ? 1.5 : 1.72), 25, 11))); c.font = `800 ${z}px ${LAT}`; const pz = a.en && a.ph ? fit(c, a.ph, r * 1.7, 15, 9) : 0;   // SM1 題目那顆也有音標
        if (a.en && (z < 18 || (pz && pz < 13))) { c.font = `600 15px ${LAT}`; const pw = a.ph ? c.measureText(a.ph).width : 0; c.font = `800 18px ${LAT}`; const w = Math.max(c.measureText(a.t).width, pw) + 16, h = a.ph ? 24 : 15, mw = c.canvas.clientWidth || 390, k = Math.min(1, (mw - 12) / w); c.scale(k, k); const hw = w * k / 2 + 3; if (!sq) c.translate((Math.min(Math.max(x, hw), mw - hw) - x) / k, 0);   // 字牌不超出畫面
          c.fillStyle = '#fff4dc'; rr(c, -w / 2, -h, w, h * 2, 12); c.fill(); c.strokeStyle = '#d9722e'; c.lineWidth = 2.5; c.stroke(); c.fillStyle = '#2b1a14'; c.fillText(a.t, 0, a.ph ? -9 : 1); if (a.ph) { c.font = `600 15px ${LAT}`; c.fillStyle = '#7a4a2a'; c.fillText(a.ph, 0, 12); } }
        else if (pz) { c.font = `800 ${z}px ${LAT}`; c.fillText(a.t, 0, -7); c.font = `600 ${pz}px ${LAT}`; c.fillStyle = '#7a4a2a'; c.fillText(a.ph, 0, 14); }   // 長的英文：字牌比丸子寬，字才夠大
        else L.forEach((t, i) => c.fillText(t, 0, 1 + (i - (L.length - 1) / 2) * z * 1.12)); }
      c.restore();
    },
    draw(g, c) {
      const { W, H } = g, B = pill.box(g), s = c.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#5a2418'); s.addColorStop(1, '#a8431f'); c.fillStyle = s; c.fillRect(-20, -20, W + 40, H + 40);
      const f = 1 + Math.sin(g.t * 9) * 0.06; for (let i = 0; i < 7; i++) { const x = W * (i + 0.5) / 7, h = (26 + 12 * Math.sin(g.t * 7 + i * 2)) * f; c.fillStyle = i % 2 ? '#ffb43c' : '#ff7a2e'; c.beginPath(); c.moveTo(x - 24, H + 4); c.quadraticCurveTo(x - 14, H - h * 0.4, x, H - h); c.quadraticCurveTo(x + 14, H - h * 0.4, x + 24, H + 4); c.fill(); }
      c.fillStyle = '#c98a3a'; rr(c, B.l - 11, B.top - 14, B.r - B.l + 22, B.b - B.top + 26, 26); c.fill(); c.fillStyle = '#2c5350'; rr(c, B.l, B.top - 24, B.r - B.l, B.b - B.top + 24, 16); c.fill(); c.fillStyle = '#5a2418'; c.fillRect(B.l, B.top - 30, B.r - B.l, 14); c.fillStyle = '#e9b765'; rr(c, B.l - 15, B.top - 20, 26, 12, 6); c.fill(); rr(c, B.r - 11, B.top - 20, 26, 12, 6); c.fill();
      
      if (g.beam) { const b = g.beam, k = b.l / 0.16; c.save(); c.globalAlpha = k * 0.7; c.strokeStyle = '#fff4dc'; c.lineCap = 'round'; c.lineWidth = 22 * k; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x2, b.y2); c.stroke(); c.restore(); }
      for (const a of g.b) pill.ball(c, a, a.x, a.y, a.r, a.sq);
      for (const d of g.dz || []) { const k = d.l / 0.22; c.save(); c.globalAlpha = k; pill.ball(c, d, d.x, d.y, d.r * (1.35 - 0.35 * k)); c.restore(); }
      const ring = (a, k, w) => { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.arc(a.x, a.y, a.r + 2, 0, TAU); c.stroke(); };
      for (const a of g.b) { if (a.red) ring(a, '#ff4a3a', 6); if (g.glow && !a.lv && a.id === g.glow.id) ring(a, '#5dff9b', 6 + Math.sin(g.t * 10) * 2); }
      for (const m of g.marks) { c.globalAlpha = Math.min(1, m.l * 2); c.fillStyle = '#d3242f'; c.beginPath(); c.arc(m.x, m.y, m.r, 0, TAU); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round'; const k = m.r * 0.4; c.beginPath(); c.moveTo(m.x - k, m.y - k); c.lineTo(m.x + k, m.y + k); c.moveTo(m.x + k, m.y - k); c.lineTo(m.x - k, m.y + k); c.stroke(); c.globalAlpha = 1; }
      if (g.cur) { const r = pill.rad(g, 0), x = clamp(g.x, B.l + r, B.r - r), z = pill.aim(g, x), L = pill.lim(g); c.strokeStyle = '#ffffff88'; c.lineWidth = 3; c.setLineDash([4, 8]); c.beginPath(); c.moveTo(x, 48 + r); c.lineTo(z ? z.x : x, z ? z.y - z.r : B.b); c.stroke(); c.setLineDash([]); if (z) ring(z, '#ffd84a', 5); { const m = g.todo.find(w => w.id === g.cur.id); if (m && m.miss > 1) { const a = g.b.find(o => !o.lv && !o.en && o.id === m.id); if (a) ring(a, '#5dff9b', 6 + Math.sin(g.t * 8) * 2); } }   // 同一個字錯兩次：先圈出對的
       
        pill.ball(c, g.cur, x, 48, r); if (L) { c.strokeStyle = g.hold > L * 0.65 ? '#ff5a4a' : '#ffd84a'; c.lineWidth = 6; c.beginPath(); c.arc(x, 48, r + 3, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - g.hold / L)); c.stroke(); } }
    }
  };

  /* ================= 三、御劍拼字：聽聲音，照順序撞字母，躲開別的 ================= */
  const spell = {
    can: o => tidy(o, 8, 10, /^[a-z]{3,}$/).length >= 5, left: g => g.ws.filter(w => w.own).map(w => w.id), busy: () => true, name: '御劍拼字', hearts: 3, maxW: 560, tip: ['手指拖著飛，照拼字順序撞字母', '別的字母先躲開，擦身而過有加分'], tipY: 0.8,
    stat: g => `拼完 ${g.n} 個字，擦身 ${g.gz} 次`,
    start(g) { g.n = 0; g.gz = 0; g.ws = tidy(g.o, 8, 10, /^[a-z]{3,}$/); const own = g.ws.filter(w => w.own); g.bag = [...shuf(own).sort((a, b) => a.en.length - b.en.length), ...shuf(g.ws.filter(w => !w.own))]; g.x = g.W / 2; g.y = g.H * 0.72; g.tx = g.x; g.ty = g.y; g.inv = 0; g.tail = []; g.fast = 0; spell.next(g); },
    next(g) {
      if (!g.bag.length) g.bag = shuf(g.ws); const w0 = g.bag.shift(), w = [w0.en, w0.zh]; g.w = w; g.wid = w0.id; g.i = 0; g.orb = []; g.hot = 0; g.grace = 1.1; g.wait = 0; g.miss = 0;
      const dec = shuf('abcdefghiklmnoprstuwy'.split('').filter(l => !w[0].includes(l))).slice(0, g.n < 3 ? 1 : Math.min(4, 1 + Math.floor(g.n / 3))), v = 28 + Math.min(70, g.n * 6); let px = g.x, py = g.y;   // 下一個字母排在上一個附近，不用滿畫面找
      for (const [li, l] of [...w[0], ...dec].entries()) { const far = li < w[0].length ? 210 : 1e9; let x, y, k = 0; do { x = 34 + R() * (g.W - 68); y = 34 + R() * ((g.tip ? g.H * 0.62 : g.H) - 68); } while (k++ < 90 && ((k < 60 && Math.hypot(x - px, y - py) > far) || Math.hypot(x - g.x, y - g.y) < 130 || g.orb.some(o => Math.hypot(o.x - x, o.y - y) < 58))); if (li < w[0].length) { px = x; py = y; } const a = R() * TAU; g.orb.push({ l, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gz: 0, b: R() * 6 }); }
      spell.head(g); setTimeout(() => { if (G === g && g.w === w && !g.over) say(w[0]); }, 250);
    },
    head(g) { const w = g.w[0], h = g.n < 2 ? w[0] : ''; q(g, `<span>${esc(g.w[1])}</span><b class="sl">${[...w].map((l, i) => `<i class="${i < g.i ? 'on' : i === g.i ? 'now' : ''}">${i < g.i || (i === 0 && h) ? l : '&nbsp;'}</i>`).join('')}</b><button class="sp" aria-label="再聽一次">再聽</button>`); g.ov.querySelector('.sp').onclick = () => { wake(); say(w); }; },
    down(g, x, y, e) { g.tip = null; g.lx = x; g.ly = y; if (e.pointerType === 'mouse') { g.tx = x; g.ty = y; } },
    move(g, x, y, e) { if (e.pointerType === 'mouse') { g.tx = x; g.ty = y; if (g.t > 1) g.tip = null; return; } if (!g.down) return; g.tx = clamp(g.tx + (x - g.lx) * 1.35, 16, g.W - 16); g.ty = clamp(g.ty + (y - g.ly) * 1.35, 16, g.H - 16); g.lx = x; g.ly = y; },
    key(g, k) { if (k.startsWith('Arrow')) g.tip = null; if (k === ' ') say(g.w[0]); },
    update(g, dt) {
      const kx = (g.keys.ArrowRight ? 1 : 0) - (g.keys.ArrowLeft ? 1 : 0), ky = (g.keys.ArrowDown ? 1 : 0) - (g.keys.ArrowUp ? 1 : 0); if (kx || ky) { g.tx = clamp(g.x + kx * 60, 16, g.W - 16); g.ty = clamp(g.y + ky * 60, 16, g.H - 16); }
      const ox = g.x, oy = g.y, k = 1 - Math.exp(-dt * 13); let mx = (g.tx - g.x) * k, my = (g.ty - g.y) * k; const m = Math.hypot(mx, my), cap = 680 * dt; if (m > cap) { mx *= cap / m; my *= cap / m; } g.x += mx; g.y += my; const v = Math.hypot(g.x - ox, g.y - oy) / dt; g.v = v; g.lean = (g.lean || 0) + (clamp((g.x - ox) / dt * 0.0011, -0.5, 0.5) - (g.lean || 0)) * Math.min(1, dt * 12);
      g.tail.unshift([g.x, g.y]); if (g.tail.length > 90) g.tail.pop(); g.inv = Math.max(0, g.inv - dt); g.fast = Math.max(0, g.fast - dt); if (!g.fast) g.streak = 0;
      if (g.wait) { g.wait -= dt; if (g.wait <= 0) { g.wait = 0; spell.next(g); } return; }
      g.grace -= dt; if (g.tip) g.grace = Math.max(g.grace, 0.3); g.hot += g.tip ? 0 : dt; const need = g.w[0][g.i];
      for (const o of g.orb) {
        o.b += dt * 5; if (g.grace <= 0) { o.x += o.vx * dt; o.y += o.vy * dt; } if (o.x < 26 || o.x > g.W - 26) { o.vx = Math.abs(o.vx) * (o.x < 26 ? 1 : -1); o.x = clamp(o.x, 26, g.W - 26); o.b = 0; } if (o.y < 26 || o.y > g.H - 26) { o.vy = Math.abs(o.vy) * (o.y < 26 ? 1 : -1); o.y = clamp(o.y, 26, g.H - 26); o.b = 0; }
        o.gz = Math.max(0, o.gz - dt); const d = Math.hypot(o.x - g.x, o.y - g.y);
        if (o.l === need && d < 44) { o.gone = 1; g.i++; g.hot = 0; g.streak++; g.fast = 2.4; g.top = Math.max(g.top, g.streak); const p = 30 * Math.min(8, g.streak); add(g, p); pop(g, `+${p}`, o.x, o.y - 24, 20 + Math.min(16, g.streak * 2), '#fff', '#0d5a78'); S.hit(g.streak); buzz(12); g.stopT = fxOn ? 0.03 : 0; burst(g, o.x, o.y, 10 + g.streak * 2, 200, ['#ffd84a', '#fff', '#ff8a5c']); spell.head(g); break; }
        if (o.l !== need && g.grace <= 0 && !g.inv) { if (d < 30) { g.inv = 2; const soft = g.w[0].slice(g.i).includes(o.l) && g.n < 3; const a = Math.atan2(o.y - g.y, o.x - g.x), sp = Math.hypot(o.vx, o.vy); o.vx = Math.cos(a) * sp; o.vy = Math.sin(a) * sp; o.x += Math.cos(a) * 40; o.y += Math.sin(a) * 40; pop(g, `不是 ${o.l}，下一個是 ${need}`, g.W / 2, clamp(g.y - 56, 50, g.H - 60), 24, '#fff', '#8a1f2b', 1.8); g.miss = 1; if (soft || (g.hearts === 1 && g.t < 30)) { g.streak = 0; g.shake = 6; S.bad(); buzz(30); if (!soft) { slip(g, g.wid); g.wrong.set(g.w[0], g.w[1]); } return; } slip(g, g.wid); hurt(g, g.w[0], g.w[1]); return; } if (d < 54 && v > 120 && !o.gz) { o.gz = 1.6; g.gz++; add(g, 15); pop(g, '擦身 +15', o.x, o.y - 26, 18, '#fff', '#0d5a78', 0.8); S.ting(); } }
      }
      g.orb = g.orb.filter(o => !o.gone);
      if (g.i >= g.w[0].length) { g.n++; if (g.n % 3 === 0) heal(g); if (!g.miss) good(g, g.wid, g.W / 2, g.H * 0.58); const p = 100 + g.w[0].length * 20 + (g.miss ? 0 : 100); g.wait = 1.15; add(g, p); S.win(); buzz([20, 30, 40]); pop(g, g.w[0], g.W / 2, g.H * 0.36, 52, '#fff', '#0d5a78', 1.3); pop(g, `${g.miss ? '' : '一次拼對 '}+${p}`, g.W / 2, g.H * 0.5, 28, '#ffd84a', '#7a3a10', 1.3); say(g.w[0]); g.shake = 6; for (const o of g.orb) burst(g, o.x, o.y, 6, 160, ['#fff', '#bfeaf5']); g.orb = []; g.fast = 4; }
    },
    resize(g, sx, sy) { g.x *= sx; g.y *= sy; g.tx = g.x; g.ty = g.y; for (const o of g.orb) { o.x *= sx; o.y *= sy; } },
    draw(g, c) {
      const { W, H } = g, s = c.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#1f8fbf'); s.addColorStop(0.6, '#7fd0e2'); s.addColorStop(1, '#d8f3ec'); c.fillStyle = s; c.fillRect(-20, -20, W + 40, H + 40);
      [['#5fb3c9', 0.86, 0.16, 1], ['#3b8f9c', 0.95, 0.13, 1.7]].forEach(([k, y, a, m]) => { c.fillStyle = k; c.beginPath(); c.moveTo(-20, H + 20); for (let x = -20; x <= W + 20; x += 10) c.lineTo(x, H * y - Math.pow(Math.abs(Math.sin(x / W * 3.2 * m + m)), 2.2) * H * a); c.lineTo(W + 20, H + 20); c.fill(); });
      for (let i = 0; i < 5; i++) { const x = ((i * 157 + g.t * (8 + i * 3)) % (W + 160)) - 80, y = H * (0.1 + i * 0.17); c.fillStyle = '#ffffff70'; c.beginPath(); c.ellipse(x, y, 46, 13, 0, 0, TAU); c.ellipse(x + 20, y - 9, 24, 14, 0, 0, TAU); c.ellipse(x - 16, y - 6, 18, 10, 0, 0, TAU); c.fill(); }
      const need = g.w[0][g.i]; for (const o of g.orb) { const r = 25, k = o.b < 1.2 ? 1 + Math.sin(o.b * 5) * 0.12 : 1; if (g.hot > 5 && o.l === need) { c.strokeStyle = '#ffd84a'; c.lineWidth = 6; c.globalAlpha = 0.6 + Math.sin(g.t * 8) * 0.4; c.beginPath(); c.arc(o.x, o.y, r + 8, 0, TAU); c.stroke(); c.globalAlpha = 1; } c.save(); c.translate(o.x, o.y); c.scale(k, 2 - k); c.fillStyle = '#0d5a7855'; c.beginPath(); c.arc(0, 4, r, 0, TAU); c.fill(); c.fillStyle = '#e4573d'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.fillStyle = '#fff8ea'; c.beginPath(); c.arc(0, 0, r - 5, 0, TAU); c.fill(); c.fillStyle = '#2b1a2e'; c.font = `900 29px ${LAT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.l, 0, 1); c.restore(); }
      const got = g.wait ? '' : g.w[0].slice(0, g.i); [...got].reverse().forEach((l, i) => { const p = g.tail[Math.min(g.tail.length - 1, 9 + i * 7)]; if (!p) return; const y = p[1] + 26 + i * 5; c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(p[0], y, 14, 0, TAU); c.fill(); c.fillStyle = '#5b2c0c'; c.font = `900 19px ${LAT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(l, p[0], y + 1); });
      if (!g.inv || Math.sin(g.t * 30) > -0.3) { blade(c, g.x, g.y + 14, g.lean || 0, 1.15, '#ffffff66'); kid(c, g.x, g.y - 15, 0.82, g.lean || 0); }
    }
  };
  const DEFS = { sword, pill, spell };
  function css() { if (document.getElementById('arcCss')) return; const e = document.createElement('style'); e.id = 'arcCss'; e.textContent = `.arc-ov,.arc-ov *{box-sizing:border-box}.arc-ov p{margin:0}.arc-ov{font:17px/1.55 "PingFang TC","Microsoft JhengHei","Noto Sans TC","WenQuanYi Zen Hei",system-ui,sans-serif}
.arc-ov{position:fixed;inset:0;z-index:9990;display:flex;flex-direction:column;align-items:center;color:#fff;outline:0;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;overscroll-behavior:none}.arc-sword{background:#33194a}.arc-pill{background:#43190f}.arc-spell{background:#0b4a69}
.arc-ov button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.arc-hud{display:flex;align-items:center;gap:8px;width:100%;max-width:560px;padding:calc(8px + env(safe-area-inset-top)) 10px 8px}.arc-hud button{min-height:44px;border:0;border-radius:22px;background:#ffffff26;padding:0 11px;font-size:15px;font-weight:700;white-space:nowrap}
.arc-sc{flex:1;text-align:center;line-height:1.1}.arc-sc b{font-size:27px;font-weight:900;font-variant-numeric:tabular-nums}.arc-sc i{display:block;height:6px;border-radius:3px;background:#ffffff30;overflow:hidden;margin-top:3px}.arc-sc u{display:block;height:100%;width:0;background:#ffd84a}.arc-sc.near u{background:#fff}.arc-sc.near b{color:#ffd84a}
.arc-ht{display:flex;gap:2px}.arc-ht svg{width:23px;fill:#ff6a5a}.arc-ht svg.x{fill:#ffffff30}
.arc-q{width:100%;max-width:560px;padding:2px 12px 10px;text-align:center;font-size:clamp(20px,5.6vw,27px);font-weight:700;line-height:1.35;min-height:52px}.arc-q span{font-size:.72em;opacity:.85;margin-right:10px}.arc-q b{color:#ffd84a}
.arc-spell .arc-q{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap}.arc-spell .arc-q span{font-size:1em;opacity:1;margin:0}.arc-ov .sl{display:inline-flex;gap:4px}.arc-ov .sl i{font-style:normal;display:block;width:1.15em;border-bottom:4px solid #ffffff60;color:#fff;line-height:1.25}.arc-ov .sl i.on{color:#ffd84a;border-color:#ffd84a}.arc-ov .sl i.now{border-color:#fff;background:#ffffff26}.arc-q .sp{min-height:44px;border:0;border-radius:22px;background:#fff;color:#0b4a69;padding:0 14px;font-size:16px;font-weight:800}
.arc-f{flex:1;min-height:0;width:100%;display:flex;justify-content:center;overflow:hidden}.arc-f canvas{display:block;touch-action:none}
.arc-end{position:absolute;inset:0;background:#1b0d22d9;display:flex;overflow:auto;padding:16px;touch-action:pan-y}.arc-end>div{margin:auto;background:#fff;color:#2a1630;border-radius:26px;padding:22px 22px 14px;width:100%;max-width:420px;text-align:center}.arc-end .big{font-size:58px;font-weight:900;line-height:1.05}.arc-end .ln{font-size:22px;font-weight:800;color:#b8322a;margin:4px 0}.arc-end .again{width:100%;min-height:74px;border:0;border-radius:37px;background:#ffd84a;color:#3a1530;font-size:29px;font-weight:900;margin:14px 0 8px;box-shadow:0 5px 0 #d9a51c}.arc-end .back{border:0;background:none;min-height:46px;font-weight:700;text-decoration:underline}
.arc-ov .wr{text-align:left;border-top:1px solid #e9cdbd;margin-top:10px;padding-top:10px}.arc-ov .wr p{line-height:1.5;margin-top:4px}.arc-ov .wr span{font-weight:800;color:#b8322a;margin-right:10px;font-size:19px}
.arc-ov.low .arc-f,.arc-ov.low .arc-q{display:none}body:has(#arcOv) .cx-float{display:none!important}
.arc-ov.low::after{content:"請把手機轉直，畫面高一點才好玩";margin:auto;font-size:24px;font-weight:800;padding:20px}
.arc-q em{font-style:normal;font-size:.8em;margin-left:10px;white-space:nowrap}.arc-end .cg-why,.arc-end .cg-c{font-size:17px;font-weight:700;margin:8px 0;background:#fff0bf;border-radius:12px;padding:6px 12px}
`; document.head.appendChild(e); }
  // 文法題組：fs＝[[招 id, 第幾式], …]（照先後）；同一招的式只要有一組就拿那一組
  function gramSets(fs, n = 8) { const ids = [...new Set(fs.map(f => f[0]))], out = []; for (const id of ids) for (const x of shuf(GSETS.filter(y => y[0] === id))) out.push({ id, fi: x[1], key: 's|' + id + ':' + x[1], q: x[2], ok: x[3].split(','), no: x[4].split(','), why: x[5] }); return out.slice(0, n); }
  return { run, stop, pop: pop1, gramSets, hasGram: id => GSETS.some(x => x[0] === id), can: (id, o) => !!DEFS[id] && DEFS[id].can(o), playing: () => !!G, _g: () => G, _step: step };
})();
