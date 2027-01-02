/* ================================================================== PRACTICE (練習模式)
   Shared by 分組背誦 in the practice app and 「CNN 跟讀複習」 on the 單字王 websites (same file in both places).
   After reading a group (閃卡), the words are practised in the modes the user picked:
     listen  聽音選單字   hear the word, pick it from 4 English words
     zh      看英文選中文  see the word, pick its meaning from 4
     vowel   母音填空     a e i o u are blanks, fill them in order (A E I O U buttons or keys)
     cons    子音填空     the consonants are blanks, each from 4 letters
     spell   句子填空     a word is missing from the example sentence, fill in its letters (first/last given)
   Practice.run({ host, words, pool, modes, speak, title, actions }) → Promise of the action the user picked.
   words / pool: [{ w, zh, ph }]; speak(word) → Promise; actions: [{ key, label, primary, auto }]. */
(function () {
  const MODES = {
    flash: "閃卡", quick: "快閃卡", pick: "看中選英", listen: "中翻英", zh: "看英選中", vowel: "母音", cons: "子音", spelleasy: "聽寫易", spell: "句子填空", retry: "錯題重作", duel: "聽寫遊戲", snipe: "丹爐合成",   // PILL1225 中翻英遊戲換成丹爐； 單字狙擊手（2026-12-19 使用者，Willy 原創）
      // 聽寫遊戲：打字對戰遊戲，用這一組的字（2026-12-18 使用者）   // 錯題重作：這一組前面答錯的字，用答錯的那種題目再做一次（2026-12-18 使用者加回，放最後）
  };
  const VOW = "aeiou", CONS = "bcdfghjklmnpqrstvwxyz";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const zhO = (z) => { const t = zh1(z), c = t.split(/\s*[|｜\/]?\s*(?:n|v|vt|vi|adj|adv|prep|conj|pron|aux|det|int)\.(?:\s|$|(?=[\u3400-\u9fff（(]))/i)[0].trim() || t, d = c.replace(/\s*[（(][^（）()]*[）)]\s*/g, "").trim(); return /[\u3400-\u9fff]/.test(d) ? d : c; };   // GM1225 GM3_1225：括號裡的說明不放在選項裡
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // first meaning only, without the part of speech (vt. n. a. …), so the choices don't give the answer away
  const zh1 = (z) => String(z || "").split(/\n|；|;/)[0].trim().replace(/^(\[?[a-z]+\.\]?\s*[\/&,]?\s*)+/i, "").trim() || String(z || "").trim();

  const CSS = `
  .pm-row { margin:8px 0 2px; font-size:17px; }
  .pm-chips { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
  .pm-chip { border:1px solid var(--line,#d5dbe8); border-radius:999px; padding:8px 16px; font-size:17px; background:var(--card,#fff); color:var(--muted,#6b7385); cursor:pointer; user-select:none; -webkit-user-select:none; touch-action:pan-y; -webkit-touch-callout:none; line-height:1.2; }
  .pm-chip.on { background:var(--brand,#2f6fde); border-color:var(--brand,#2f6fde); color:#fff; font-weight:600; }
  .pm-sub { font-style:normal; font-size:14px; margin-left:6px; padding:2px 8px; border-radius:999px; border:1px solid var(--line,#d5dbe8); background:transparent; }
.pm-chip.on .pm-sub { border-color:rgba(255,255,255,.55); color:rgba(255,255,255,.8); font-weight:400; }
.pm-sub.sel { background:#e8f0ff; color:#2f6fde; border-color:#2f6fde; font-weight:700; }
.pm-chip.on .pm-sub.sel { background:#fff; color:var(--brand,#2f6fde); border-color:#fff; font-weight:700; }
.pm-chip.drag { opacity:.45; outline:2px dashed var(--brand,#2f6fde); }
  .pm-sum { display:flex; align-items:center; gap:8px; flex-wrap:wrap; cursor:pointer; color:var(--muted,#6b7385); margin-bottom:8px; }
  .pm-sum b { color:var(--text,#1f2430); font-weight:600; }
  .pm-edit { display:inline-block; border:1.5px solid var(--brand,#2f6fde); color:var(--brand,#2f6fde); background:#eef4ff; border-radius:999px; padding:3px 12px; font-weight:600; white-space:nowrap; }
  .pm-row .pm-e1 { display:none; }
  .pm-row.fold .pm-e1 { display:inline; }
  .pm-row.fold .pm-e2 { display:none; }
  .pm-row.fold .pm-chips, .pm-row.fold .pm-tip { display:none; }
  .pm-row.fold .pm-sum { margin-bottom:0; }
  /* 還沒打開過設定：按鈕會閃，提醒去設定（打開一次就不閃了，每台裝置各自記） */
  @keyframes pm-glow { 0%,100% { box-shadow:0 0 0 0 rgba(47,111,222,.55); background:#eef4ff; } 50% { box-shadow:0 0 0 6px rgba(47,111,222,0); background:#ffe98a; } }
  .pm-row.fold.pm-new .pm-edit { animation:pm-glow 1.4s ease-in-out infinite; }
  /* 「設定練習模式」按鈕放在別的地方（sumHost，例如和其他按鈕同一行） */
  .pm-sumhost .pm-sum { margin:0; display:inline-flex; }
  .pm-sumhost .pm-e1 { display:none; }
  .pm-sumhost.fold .pm-e1 { display:inline; }
  .pm-sumhost.fold .pm-e2 { display:none; }
  .pm-sumhost.fold.pm-new .pm-edit { animation:pm-glow 1.4s ease-in-out infinite; }
  .pm-row.pm-out.fold { display:none; }
  .pm-row.pm-out .pm-mtxt { margin-bottom:6px; color:var(--muted,#6b7385); }
  .pm-row.pm-out .pm-mtxt b { color:var(--text,#1f2430); }
  .pm-tip { color:var(--muted,#8a91a3); font-size:14px; margin-top:4px; }
  .pr { text-align:center; }
  .pr-head { display:flex; gap:8px; align-items:center; justify-content:space-between; font-size:14px; color:var(--muted,#6b7385); margin-bottom:10px; }
  .pr-ttl { display:inline-block; max-width:62%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-size:12px; font-weight:600;
            color:var(--muted,#6b7385); background:var(--line,#eef1f7); border-radius:999px; padding:2px 10px; cursor:pointer; line-height:1.6; }
  .pr-ttl.open { white-space:normal; max-width:100%; }
  .pr-word { font-size:40px; font-weight:700; letter-spacing:.5px; margin:8px 0 2px; word-break:break-word; }
  .pr-ph { color:var(--muted,#6b7385); min-height:1.2em; }
  .pr-fix { border:none; background:none; cursor:pointer; font-size:15px; padding:0 4px; opacity:.6; vertical-align:middle; }
  .pr-fix:hover { opacity:1; }
  .pr-zh { font-size:20px; margin:8px 0 12px; min-height:1.4em; }
  .pr-bigzh { font-size:26px; font-weight:600; margin:14px 0 4px; }
  .pr-stars { font-size:34px; letter-spacing:4px; }
  .pr-res { text-align:left; max-width:480px; margin:12px auto 6px; display:grid; gap:4px; }
  .pr-res > div { display:flex; gap:8px; align-items:baseline; }
  .pr-o { color:#2fa86a; font-weight:700; } .pr-x { color:#d9534f; font-weight:700; }
  .pr-ime { color:#d9534f; font-weight:600; }
  .pr-pos { color:var(--muted,#6b7385); font-size:15px; margin-bottom:4px; }
  .pr-rv { margin:10px auto 0; font-size:19px; display:flex; gap:10px; justify-content:center; align-items:baseline; flex-wrap:wrap; }
  .pr-rv-ph, .pr-rv-pos { color:var(--muted,#6b7385); font-size:16px; }
  .pr-letters button.no, .pr-letters button:disabled { opacity:.35; cursor:default; }
  .pr-ghost { opacity:.3; }
  .pr-blanks .b.shown { color:#d9534f; }
  .pr-hint { color:var(--muted,#6b7385); font-size:14px; margin:6px 0; }
  .pr-opts { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; max-width:560px; margin:12px auto; }
  .pr-opts button { white-space:normal; overflow-wrap:anywhere; min-width:0; }
  .pr-opts button { font-size:21px !important; font-weight:500; line-height:1.35; padding:14px 12px !important; color:var(--text,#1f2430) !important; }
  .pr-ex { font-size:19px; line-height:1.6; max-width:640px; margin:8px auto 2px; color:var(--text,#1f2430); }
  .pr-ex b { background:#fff1b8; border-radius:3px; padding:0 2px; }
  .pr-zhb { font:inherit; font-size:15px; line-height:1.4; border:0; border-bottom:1px dashed currentColor; background:none; color:var(--muted,#6b7385); padding:4px 14px 2px; cursor:pointer; }
  .pr-ex { position:relative; }
  .pr-tk { cursor:pointer; border-bottom:1px dotted #9aa3b5; }
  .pr-tk:hover { background:#eef3ff; }
  .pr-exzh { font-size:16px; line-height:1.6; max-width:640px; margin:0 auto 4px; color:var(--muted,#6b7385); min-height:1.6em; }
  .pr-opts button, .pr-letters button { font:inherit; font-size:18px; padding:12px 10px; border-radius:12px; border:2px solid var(--line,#dde2ee); background:var(--card,#fff); color:inherit; cursor:pointer; }
  .pr:not(.nh) .pr-opts button:hover, .pr:not(.nh) .pr-letters button:hover { border-color:var(--brand,#2f6fde); }
  .pr-opts button.good, .pr-letters button.good { background:#d8f3e3; border-color:#2fa86a; }
  .pr-opts button.bad, .pr-letters button.bad { background:#fde2e2; border-color:#e06c75; }
  .pr-opts button ruby { line-height:1.3; margin:0 .1em; } .pr-opts button:has(ruby) { padding:30px 12px 10px !important; } .pr-opts button ruby rt { line-height:1.3; }
  .pr-opts button .k { color:var(--muted,#9aa1b2); font-size:13px; margin-right:6px; }
  .pr-letters { display:flex; justify-content:center; gap:10px; flex-wrap:wrap; margin:12px 0; }
  .pr-letters button { min-width:56px; text-transform:uppercase; }
  .pr-blanks { font-size:40px; font-weight:700; letter-spacing:2px; margin:8px 0; }
  .pr-sp { display:inline-block; width:.5em; }   /* 片語：字和字中間的空格（原本叫 pr-gap，和例句挖空撞名，2026-12-23 改） */
  .pr-blanks .b { display:inline-block; min-width:.7em; border-bottom:3px solid var(--line,#c8cfdd); color:#2fa86a; }
  .pr-blanks .b.next { border-color:var(--brand,#2f6fde); }
  .pr-blanks .b.shown { color:#e06c75; }
  .pr-boxes { display:flex; justify-content:center; gap:5px; flex-wrap:wrap; margin:14px 0 6px; }
  .pr-box { width:min(44px, calc((100vw - 60px) / var(--n) - 5px)); height:54px; border:2px solid var(--line,#c8cfdd); border-radius:8px; display:inline-flex; align-items:center; justify-content:center; font-size:28px; font-weight:700; }
  .pr-box.fixed { border-color:transparent; }
  .pr-box.cur { border-color:var(--brand,#2f6fde); box-shadow:0 0 0 2px rgba(47,111,222,.2); }
  .pr-box.ok { color:#2fa86a; border-color:#9fdcbc; }
  .pr-box.hint { color:#e06c75; border-color:#f2b8bd; }
  .pr-box.bad { background:#fff1f1; }
  .pr-kbd { margin:10px auto 0; max-width:520px; }
  .pr-kbd div { display:flex; justify-content:center; gap:4px; margin:4px 0; }
  .pr-kbd button { font:inherit; font-size:17px; min-width:34px; padding:9px 0; flex:0 1 44px; border-radius:8px; border:1px solid var(--line,#dde2ee); background:var(--card,#fff); color:inherit; cursor:pointer; }
  .pr-kbd button:active { background:var(--line,#dde2ee); }
  /* RVA6_20270102 放大的拼字鍵盤 */
  .pr-kbd.bk { max-width:640px; width:100%; display:flex; flex-direction:column; gap:6px; } .pr-kbd.bk[hidden] { display:none; }
  .pr-kbd.bk > div { display:block; position:relative; height:clamp(50px, 8.2vh, 84px); margin:0; }
  .pr-kbd.bk i { position:absolute; top:10%; width:9%; height:80%; display:grid; place-items:center; box-sizing:border-box; border:1px solid var(--line,#dfe4ee); border-radius:6px; color:#a3adc0; font-style:normal; font-size:18px; pointer-events:none; }
  .pr .pr-kbd.bk button { position:absolute; top:0; height:100%; min-width:0; max-width:none; min-height:0; margin:0; padding:0; box-sizing:border-box; border:2px solid #1f57b8; border-radius:10px; background:#2f6fde; box-shadow:0 3px 0 #1f4b96; color:#fff; font-size:clamp(26px, 4vh, 36px); font-weight:800; line-height:1; touch-action:manipulation; }
  .pr .pr-kbd.bk button.no { opacity:.3; cursor:default; box-shadow:none; } .pr-cokb { margin-top:14px; } .pr-cokb button { text-transform:uppercase; } .pr-cokb i { text-transform:uppercase; }
  .pr .pr-kbd.bk button.hk { background:#ffd27a; border-color:#e0a526; box-shadow:0 3px 0 #b98512; color:#111; }
  .pr-in.pr-hinted::placeholder { color:rgba(110,120,140,.45); }
  @media (pointer: coarse) and (min-width: 701px) { .pr-kbd { max-width:none; width:100%; } .pr-kbd div { gap:8px; margin:8px 0; } .pr-kbd button { flex:0 1 calc((100% - 72px) / 10); max-width:none; min-height:clamp(60px, 8vh, 84px); font-size:clamp(26px, 3.4vw, 36px); border-radius:12px; } }   /* 平板：鍵盤撐滿、按鍵放大（2026-12-20 使用者） */
  .pr-sent { font-size:22px; line-height:1.6; max-width:760px; margin:10px auto 4px; text-align:left; }
  .pr-sentzh { color:var(--muted,#6b7385); max-width:760px; margin:0 auto 6px; text-align:left; }
  .pr-gap { display:inline-block; min-width:3em; border-bottom:3px solid var(--brand,#2f6fde); color:var(--brand,#2f6fde); text-align:center; font-weight:700; letter-spacing:1px; }
  .pr-gap.ok { color:#2fa86a; border-color:#2fa86a; letter-spacing:0; }
  .pr-gap.shown { color:#e06c75; border-color:#e06c75; letter-spacing:0; }
  .pr-csent { font-size:clamp(23px,3vw,30px); line-height:1.75; text-align:center; }
  .pr-ttl.pr-ttlc { font-size:15px; }
  .pr-cz { white-space:nowrap; color:var(--brand,#2f6fde); font-weight:700; letter-spacing:1px; }
  .pr-cz.ok { color:#2fa86a; letter-spacing:0; } .pr-cz.shown { color:#e06c75; letter-spacing:0; }
  .pr-czh { text-align:center; font-size:19px; line-height:1.6; min-height:1.6em; margin:4px auto 0; }
  .pr-cboxes { display:flex; justify-content:center; flex-wrap:wrap; gap:10px 20px; margin:12px 0 8px; }
  .pr-cw { display:flex; justify-content:center; gap:5px; width:calc(var(--n) * 51px); max-width:100%; }
  .pr-cw .pr-box { flex:0 1 46px; width:auto; min-width:0; height:56px; font-size:28px; box-sizing:border-box; }
  .pr-cw.s8 .pr-box { font-size:24px; } .pr-cw.s8 { gap:4px; }
  .pr-cw.lng { flex-wrap:wrap; width:auto; } .pr-cw.lng .pr-box { flex:0 0 27px; font-size:22px; height:48px; }
  .pr-cw .pr-box.fixed { flex:0 0 14px; }
  .pr-ckbd button { min-width:0; flex:1 1 0; max-width:52px; padding:11px 0; font-size:19px; }
  .pr-cz.lng { white-space:normal; word-break:break-all; }
  .pr-cw .pr-box.given { background:#eef2fa; border-color:transparent; color:var(--text,#1f2430); }
  .pr-hint.pr-ctip { font-size:16px; min-height:1.5em; }
  @media (pointer:coarse) and (min-width:701px) { .pr-ckbd button { max-width:none; } }
  @media (min-width:701px) { .pr-ckbd button { font-size:24px; } .pr-cw { width:calc(var(--n) * 59px); } .pr-cw.lng { width:auto; } .pr-cw .pr-box, .pr-cw.s8 .pr-box { flex-basis:54px; height:64px; font-size:32px; } .pr-cw.lng .pr-box { flex-basis:42px; height:58px; font-size:28px; } .pr-czh { font-size:22px; } }
  .pr-in { font:inherit; font-size:26px; padding:8px 12px; border-radius:10px; border:2px solid var(--line,#c8cfdd); width:min(420px,90%); text-align:center; }
  .pr-in.good { border-color:#2fa86a; background:#eefaf3; } .pr-in.bad { border-color:#e06c75; background:#fff1f1; }
  .pr-tools { display:flex; justify-content:center; gap:8px; flex-wrap:wrap; margin-top:10px; }
  .pr-tools button:disabled { opacity:.35; cursor:default; }
  @media (hover:hover) and (pointer:fine) { .pr-hnt[data-k]::after { content:attr(data-k); margin-left:6px; padding:1px 5px; font-size:12px; border:1px solid var(--line,#dde2ee); border-radius:5px; color:var(--muted,#6b7385); vertical-align:1px; } }   /* SPC1_20261227 電腦才標「空白鍵」 */
  .pr-tools button, .pr-actions button { font:inherit; padding:8px 14px; border-radius:10px; border:1px solid var(--line,#dde2ee); background:var(--card,#fff); color:inherit; cursor:pointer; }
  .pr-actions { display:flex; flex-direction:column; gap:8px; max-width:420px; margin:14px auto 0; }
  .pr-actions button.primary { background:var(--brand,#2f6fde); color:#fff; border-color:transparent; font-weight:600; padding:12px 14px; }
  .pr-actions button:disabled { opacity:.5; cursor:default; }
  .pr-big { font-size:26px; font-weight:700; margin:6px 0; }
  .pr-wrong { margin:10px auto; max-width:520px; text-align:left; display:flex; flex-wrap:wrap; gap:6px 14px; }
  .pr-shake { animation:prShake .3s; }
  @keyframes prShake { 25% { transform:translateX(-5px); } 75% { transform:translateX(5px); } }
  @media (max-width:700px) { .pr-word, .pr-blanks { font-size:32px; } .pr-opts { grid-template-columns:1fr; } }`;
  function css() {
    if (document.getElementById("prCss")) return;
    const st = document.createElement("style"); st.id = "prCss"; st.textContent = CSS; document.head.appendChild(st);
  }

  let cur = null;   // the running practice
  const alive = (P) => cur === P && !P.closed;

  // 4 options: the answer + 3 others (prefer the same first letter for English words)
  function options(P, w, key) {
    const val = (x) => (key === "zh" ? zhO(x.zh) : x.w);
    const right = val(w), seen = new Set([right.toLowerCase()]);
    // 意思重疊（也算對）的不要：每個意思拆開，一樣、包含、或有兩個字連在一起相同就算重疊
    const sens = (x) => String(x.zh || "").split(/\n|；|;|，|,|、|\//).map((t) => t.replace(/^(\[?[a-z]+\.\]?\s*[\/&,]?\s*)+/i, "").replace(/[（(][^）)]*[）)]/g, "").replace(/[^\u3400-\u9fff]/g, "")).filter(Boolean);
    const ws = sens(w), lw = w.w.toLowerCase();
    const near = (x) => { const lx = x.w.toLowerCase(); if ((window.CNR_F && CNR_F.near && CNR_F.near(x.w, w.w)) || lx === lw || [lw + "s", lw + "es", lw + "ed", lw + "d", lw + "ing"].includes(lx) || [lx + "s", lx + "es", lx + "ed", lx + "d", lx + "ing"].includes(lw)) return true;
      for (const a of sens(x)) for (const b of ws) { if (a === b || a.includes(b) || b.includes(a)) return true; for (let i = 0; i + 2 <= a.length; i++) if (b.includes(a.slice(i, i + 2))) return true; }
      return false; };
    const pool0 = shuffle(P.pool.filter((x) => x.w !== w.w && isF(x.w) === isF(w.w) && val(x))), pool1 = pool0.filter((x) => !near(x));
    const pool = pool1.length >= 3 ? pool1 : pool0;
    // 分數：詞性一樣、同字庫、程度相近（同課或前幾課）優先；英文選項再看開頭字母和長度（like 單字王）
    const sc = (x) => (w.ps && x.ps === w.ps ? 4 : 0) + (w.lv && x.lv && x.lv[0] === w.lv[0] ? 2 + (w.lv[1] - x.lv[1] >= -30 && w.lv[1] - x.lv[1] <= 150 ? 3 : 0) : 0)
      + (key !== "zh" ? (x.w[0] === w.w[0]) + (Math.abs(x.w.length - w.w.length) <= 3) : 0);
    pool.sort((a, b) => sc(b) - sc(a));
    const out = [right];
    for (const x of pool) {
      const v = val(x);
      if (!seen.has(v.toLowerCase())) { seen.add(v.toLowerCase()); out.push(v); }
      if (out.length === 4) break;
    }
    return { list: shuffle(out), right };
  }

  // 答對「叮」一聲（和單字王一樣）
  let actx = null;
  function chime() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime;
      [880, 1320].forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain(), t0 = t + i * 0.09;
        o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
        o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + 0.4);
      });
    } catch (e) { /* */ }
  }
  // 詞性：字本身有 pos，或中文開頭寫著（例：n. 蘋果）；中文已經寫著就不再另外放
  const zhHasPos = (w) => /^\s*[a-z]+\.\s/i.test(String(w.zh || ""));
  const POS_AB = { 名詞: "n.", 動詞: "v.", 形容詞: "adj.", 副詞: "adv.", 介系詞: "prep.", 介詞: "prep.", 代名詞: "pron.", 連接詞: "conj.", 助動詞: "aux.", 限定詞: "det.", 感嘆詞: "int.", 片語: "phr." };
  const posOf = (w) => { if (zhHasPos(w)) return ""; const p = w.pos || (w.src && w.src.pos) || ""; return POS_AB[p] || p; };
  const eleWF = ((w) => (w && w.w === 'be' && localStorage.getItem('cnnDeck') === 'ele' ? '（am / are / is）' : ''));   // ELEBE_20261227 國小：be 在句子裡會變樣子
  const phH = (w) => { const z = window.CNR_F && CNR_F.pin && w.ph ? CNR_F.pin(w.w) : null; return z ? `<span class="tnp">${z.html(w.ph)}</span>` : esc(w.ph || ""); };   // TONE_20261227
  const lb = (t, w) => (window.CNR_F && w ? CNR_F.lb(t, w.w || w) : t);
  const shw = (w) => w.sh || esc(dw(w)), isF = (w) => !!(window.CNR_F && CNR_F.is(w)), LTR = (c, w) => (isF(w.w) ? /[a-zäöüß]/i : /[a-z]/i).test(c);   // ELD_20261227 sh：外語名詞連冠詞（der Hund）
  const hz = (w) => !!(window.CNR_F && CNR_F.han && CNR_F.han(w.w)), rb = (w) => (hz(w) ? CNR_F.r(w.w) : shw(w));   // ZHP1_20270101 中文字一律帶讀音（拼音或注音）
  const dw = (w) => w.c || w.w;   // 顯示用：October、Monday 這種字第一個字母大寫
  // 母音／子音填空最多挖 4 格，平均分散在整個字裡（和單字王一樣）
  const spread = (b, max = 4) => (b.length > max ? Array.from({ length: max }, (_, k) => b[Math.round(k * (b.length - 1) / (max - 1))]) : b);
  /* ---------- 句子填空（2026-12-23 使用者：取代聽寫難；代號沿用 spell，舊的設定、紀錄、金幣都不用搬） ----------
     例句裡找出要填的字（含變化形、片語）：clozeFind(英文例句, 例句裡的樣子, 字庫的字) → [[起, 迄], …]（片語中間隔著別的字會有好幾段）；找不到回傳 null。
     找不到的字先查 CLOZE_FIX（另外寫的例句），還是沒有就退回「看中文拼單字」，不會出現填不了的題目。 */
  const IRR = "be am is are was were been being|get got gotten getting|make made|run ran running|lead led|win won winning|teach taught|draw drew drawn|fight fought|blow blew blown|swing swung|dig dug digging|shine shone|steal stole stolen|sink sank sunk|shrink shrank shrunk|spy spied|spit spat spitting|sting stung|undertake undertook undertaken|cling clung|stride strode stridden|fling flung|overcome overcame|come came coming|go goes went gone|take took taken|give gave given|have has had having|do does did done|put putting|let letting|set setting|keep kept|hold held|stand stood|stick stuck|bring brought|build built|think thought|catch caught|tell told|say said|see saw seen|show shown|find found|fall fell fallen|feel felt|break broke broken|speak spoke spoken|write wrote written|wear wore worn|tear tore torn|pay paid|lay laid|lie lay lain lying|sit sat sitting|cut cutting|hit hitting|shut shutting|know knew known|grow grew grown|throw threw thrown|fly flies flew flown|wake woke woken|drive drove driven|ride rode ridden|rise rose risen|eat ate eaten|drink drank drunk|sing sang sung|ring rang rung|swim swam swum swimming|begin began begun beginning|leave left|lose lost|meet met|send sent|spend spent|lend lent|bend bent|sell sold|sleep slept|sweep swept|weep wept|deal dealt|mean meant|dream dreamt|burn burnt|learn learnt|hear heard|buy bought|seek sought|strike struck stricken|hang hung|bind bound|wind wound|grind ground|feed fed|bleed bled|breed bred|speed sped|shoot shot|choose chose chosen|freeze froze frozen|hide hid hidden|bite bit bitten|shake shook shaken|forget forgot forgotten|forgive forgave forgiven|become became|bear bore borne born|swear swore sworn|withdraw withdrew withdrawn|understand understood|slide slid|light lit|creep crept|leap leapt|kneel knelt|weave wove woven|spin spun spinning|spring sprang sprung|stink stank stunk|swell swollen|child children|man men|woman women|foot feet|tooth teeth|mouse mice|goose geese|person people|life lives|wife wives|knife knives|leaf leaves|half halves|shelf shelves|wolf wolves|thief thieves|loaf loaves|good better best|bad worse worst|far farther further|dry dries|die dying|tie tying|can't couldn't|mistake mistook mistaken|undergo underwent undergone|foresee foresaw|arise arose arisen|uphold upheld|withhold withheld|withstand withstood|cliche cliché|cafe café|resume résumé";
  let _irr = null;
  function irr(w) {
    if (!_irr) { _irr = new Map(); for (const g of IRR.split("|")) { const a = g.split(" "); for (const x of a) _irr.set(x, [...new Set([...(_irr.get(x) || []), ...a])]); } }
    return _irr.get(w) || [];
  }
  function forms(b) {   // 一個字的各種樣子（原形最前面）
    const w = b.toLowerCase(), o = new Set([w, w + "s", w + "es", w + "ed", w + "d", w + "ing", w + "er", w + "est", w + "r", w + "st"]);
    if (/[^aeiou]y$/.test(w)) for (const e of ["ies", "ied", "ier", "iest"]) o.add(w.slice(0, -1) + e);
    if (/e$/.test(w)) o.add(w.slice(0, -1) + "ing");
    if (/[aeiou][bcdfgklmnprstvz]$/.test(w)) { const c = w.slice(-1); for (const e of ["ed", "ing", "er", "est"]) o.add(w + c + e); }
    for (const x of irr(w)) o.add(x);
    return [...o];
  }
  const rxe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/['’]/g, "['’]");
  const LET = "A-Za-z0-9À-ɏ";
  // 全部找出來：[起, 迄]；前後不能還是字母（不用 lookbehind，舊的 iPhone 不支援）
  function findAll(en, body) {
    const re = new RegExp("(^|[^" + LET + "])(" + body + ")(?![" + LET + "])", "ig"), out = [];
    for (let m; (m = re.exec(en));) { const a = m.index + m[1].length; out.push([a, a + m[2].length]); re.lastIndex = Math.max(a + m[2].length, m.index + 1); }
    return out;
  }
  const POSS = "(?:my|your|his|her|its|our|their|one['’]s|the|[A-Za-z]+['’]s?)", SELF = "(?:my|your|him|her|it|our|them|one)sel(?:f|ves)";
  function clozeFind(en, form, w) {
    en = String(en || "");
    if (!en) return null;
    const trim = (s) => String(s || "").trim();
    // 1. 例句裡一模一樣的字；字庫的 form 有些標錯（wit 標成 with、shell 標成 She），要真的是這個字的變化形才用
    const fm = trim(form), fmOk = /[^a-z]/i.test(trim(w)) || forms(trim(w)).includes(fm.toLowerCase());
    for (const f of [trim(w), fmOk ? fm : ""]) {
      if (!f || /(\.\.\.|…|\. \.|\b(?:sth|sb)\b|[()/~])/.test(f)) continue;
      const f0 = f.replace(/[.!?,\s]+$/, "") || f, a = findAll(en, /^[ap]\.m$/i.test(f0) ? rxe(f0) + "\\." : rxe(f0));
      if (a.length) return { parts: [a[0]], also: a.slice(1) };
    }
    // 2. 變化形、片語：拆成一個字一個字，中間的 sth／…／one's 換成「隨便幾個字」
    const src = trim(w).replace(/\((?:s|es)\)/g, "").replace(/\([^)]*\)/g, " ").replace(/\b(?:sth|sb|A|B)\b\.?['’]s/g, "one's").replace(/\b(?:do|doing)\s+(?=sth|sb)/gi, "").replace(/\b(?:sth|sb)\b\.?(?:\s*\/\s*(?:sth|sb)\b\.?)?/gi, " … ").replace(/\.\s?\.\s?\.?|~|…/g, " … ").replace(/\bA\b(?=.*\bB\b)|\bB$/g, " … ").replace(/[!?,.]/g, " ").replace(/\s*\/\s*/g, "/").trim();
    const toks = src.split(/\s+/).filter(Boolean);
    while (toks.length && toks[toks.length - 1] === "…") toks.pop();
    while (toks.length && toks[0] === "…") toks.shift();
    if (!toks.length || !toks.some((t) => t !== "…")) return null;
    const one = (t) => /^(?:one['’]s|its)$/i.test(t) ? POSS : /^oneself$/i.test(t) ? SELF
      : "(?:" + t.split("/").filter(Boolean).flatMap((x) => (/['’]s$/i.test(x) ? [x, x.slice(0, -2) + "s'"] : forms(x))).sort((a, b) => b.length - a.length).map(rxe).join("|") + ")";
    const GAP = "(?:[^.!?;]{0,60}?)";
    const kinds = [];   // 這一段是不是 one's／oneself（my、himself…直接寫在句子裡，不用填）
    const build = (loose) => {
      let s = ""; kinds.length = 0;
      toks.forEach((t, i) => {
        if (t === "…") return;
        if (i) s += toks[i - 1] === "…" || loose ? "([\\s,]+(?:" + GAP + "[\\s,]+)?)" : "([\\s-]+)";
        s += "(" + one(t) + ")"; kinds.push(/^(?:one['’]s|its|oneself)$/i.test(t));
      });
      return s;
    };
    for (const loose of [false, true]) {
      if (loose && toks.length < 2) break;
      const re = new RegExp("(^|[^" + LET + "])" + build(loose) + "(?![" + LET + "])", "i"), m = re.exec(en);
      if (!m) continue;
      let p = m.index + m[1].length; const parts = [];
      for (let g = 2; g < m.length; g++) {
        const s = m[g] || "", word = g % 2 === 0, prev = parts[parts.length - 1];
        if (word && kinds[g / 2 - 1]) { if (prev) prev.gap = 1; } else if (word) { if (prev && !prev.gap) prev[1] = p + s.length; else parts.push([p, p + s.length]); }
        else if (/^[\s-]+$/.test(s)) { /* 緊接著：同一段 */ } else if (prev) prev.gap = 1;
        p += s.length;
      }
      return { parts: parts.map((x) => [x[0], x[1]]), also: [] };
    }
    // 「as if/as though」這種兩種說法都列的：一種一種找
    if (/\S \S*\/\S+ \S/.test(trim(w))) for (const x of trim(w).split("/")) { const r = clozeFind(en, "", x); if (r) return r; }
    // 3. 有沒有連字號的差別（longterm／long-term）
    if (/^[a-z]{5,}$/i.test(trim(w))) { const a = findAll(en, [...trim(w)].map(rxe).join("-?")); if (a.length) return { parts: [a[0]], also: [] }; }
    // 4. 少見的不規則變化：最後才照字庫標的樣子
    if (fm && !fmOk) { const a = findAll(en, rxe(fm)); if (a.length) return { parts: [a[0]], also: a.slice(1), byForm: 1 }; }
    return null;
  }
  // 字庫沒有例句、或例句裡沒有這個字：另外寫的填空句子 [英文, 中文, 1＝就算找得到也用這句]
  const CLOZE_FIX = {
    "give... a hand": ["This box is heavy. Can you give me a hand?", "這個箱子很重。你可以幫我一個忙嗎？"],
    "have nothing to do with...": ["I have nothing to do with the broken window.", "那扇破掉的窗戶和我無關。"],
    "find one's feet": ["It took Amy two months to find her feet at the new school.", "艾咪花了兩個月才適應新學校。"],
    "break free/loose from": ["The dog tried to break free from its owner and run into the park.", "那隻狗想掙脫主人，跑進公園裡。"],
    "get sth. over with": ["I want to get the test over with and go home.", "我想趕快考完試，然後回家。"],
    hippo: ["The hippo opened its huge mouth in the water.", "那隻河馬在水裡張開牠的大嘴巴。"],
    poop: ["Please clean up your dog's poop in the park.", "請在公園裡清理你家狗的大便。"],
    koala: ["The koala is sleeping in a tree in Australia.", "那隻無尾熊正在澳洲的一棵樹上睡覺。"],
    guava: ["I like to eat guava with plum powder.", "我喜歡吃芭樂沾梅子粉。"],
    seesaw: ["The two children are playing on the seesaw.", "那兩個小孩正在玩翹翹板。"],
    fries: ["I want a hamburger and some fries.", "我要一個漢堡和一些薯條。", 1],
    was: ["I was at home yesterday.", "我昨天在家。", 1],
    were: ["They were at school yesterday.", "他們昨天在學校。", 1],
    held: ["She held my hand and smiled.", "她握著我的手，露出微笑。", 1],
    grew: ["The little tree grew very fast last year.", "那棵小樹去年長得很快。", 1],
    cling: ["Wet clothes cling to your body.", "濕衣服會緊緊貼在你身上。"],
    mice: ["The cat is running after three mice.", "那隻貓正在追三隻老鼠。", 1],
    geese: ["Many geese are swimming in the lake.", "許多鵝正在湖裡游泳。", 1],
  };
  function clozeOf(P, w) {   // → { en, zh, parts, also, fix } 或 null
    const x = P.exam && P.exam(w);   // 國高中：段考真題、照段考寫的題優先 { en, zh, a, b }（空格的起迄）
    if (x) return { en: x.en, zh: x.zh || "", parts: [[x.a, x.b]], also: findAll(x.en, rxe(x.en.slice(x.a, x.b))).filter((p) => p[0] !== x.a), exam: 1 };
    const k = CLOZE_FIX[w.w];
    const ex = P.example && P.example(w);
    if (ex && ex.en) { const f = clozeFind(ex.en, ex.form, w.w); if (f && !(k && k[2])) return { en: ex.en, zh: ex.zh || "", ...f, ex }; }
    if (k) { const f = clozeFind(k[0], "", w.w); if (f) return { en: k[0], zh: k[1], ...f, fix: 1 }; }
    return null;
  }
  /* RVA6_20270102 放大的拼字鍵盤（聽寫易、句子填空、總複習的填空拼字）：和聽寫遊戲 duel/game.js 的 BK1_KEYS、BK2_LAY 同一套（那邊改了這裡也要改）：
     這個字的字母＋3 個容易混淆的，浮在原來的位置上，整個鍵盤淡淡留在後面；每個字只選一次，打的時候鍵不會跑。de＝德文，多一排 äöüß */
  function bigKeys(word, de, only) {   // RVA8_20270102 only＝只放這些字母（子音填空不混進母音）
    const R = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', ...(de ? ['äöüß'] : [])], O = [0, 5, 15, 30], g = 1.6, C = { a: 'eou', e: 'ia', i: 'ey', o: 'ua', u: 'oa', y: 'ie', b: 'dpv', c: 'ks', d: 'tb', f: 'vp', g: 'jk', h: 'nf', j: 'gy', k: 'cg', l: 'rn', m: 'nw', n: 'ml', p: 'bq', q: 'kp', r: 'lw', s: 'cz', t: 'dp', v: 'fbw', w: 'vr', x: 'sz', z: 'sx', ...(de ? { a: 'äeo', o: 'öua', u: 'üoa', s: 'ßcz', 'ä': 'ae', 'ö': 'oü', 'ü': 'uö', 'ß': 'sz' } : {}) };
    const K = [...new Set([...word.toLowerCase()].filter(c => R.some(r => r.includes(c))))], row = c => R.findIndex(r => r.includes(c)), fit = c => !only || only.includes(c), P = [...new Set(K.flatMap(c => [...C[c]]))].filter(c => !K.includes(c) && fit(c));
    for (let i = 0; i < 3 && K.length < 26; i++) { let p = P.filter(k => !K.includes(k)); if (!p.length) p = [...'etaoinshrdlucmfywgpbvkxqjz'].filter(k => !K.includes(k) && fit(k)).slice(0, 6); const ok = p.filter(k => K.filter(c => row(c) === row(k)).length < 6); if (ok.length) p = ok; K.push(p[Math.floor(Math.random() * p.length)]); }
    const rows = R.map(r => [...r].filter(c => K.includes(c))), w = Math.min(16, ...rows.map(r => (r.length ? (100 - (r.length - 1) * g) / r.length : 99))), s = w + g;
    return rows.map((r, i) => {
      const hi = 100 - w - (r.length - 1) * s, B = [];
      r.forEach((c, j) => { B.push([O[i] + R[i].indexOf(c) * 10 + 5 - w / 2 - j * s, 1]); while (B.length > 1 && B[B.length - 2][0] > B[B.length - 1][0]) { const b = B.pop(), a = B.pop(); B.push([(a[0] * a[1] + b[0] * b[1]) / (a[1] + b[1]), a[1] + b[1]]); } });
      const X = B.flatMap(b => Array(b[1]).fill(Math.max(0, Math.min(hi, b[0]))));
      return '<div>' + [...R[i]].map((c, j) => `<i aria-hidden="true" style="left:${O[i] + j * 10 + 0.5}%">${r.includes(c) ? '' : c}</i>`).join('') + r.map((c, j) => `<button type="button" data-k="${c}" style="left:${(X[j] + j * s).toFixed(2)}%;width:${w.toFixed(2)}%">${c}</button>`).join('') + '</div>';
    }).join('');
  }
  // 淡淡顯示答案的那一格：鍵盤上那個字母也亮起來（和聽寫遊戲一樣）
  const bkLit = (q) => { const g = q.querySelector('.pr-box.cur .pr-ghost'), a = g ? g.textContent.toLowerCase() : ''; q.querySelectorAll('.pr-kbd.bk button').forEach((b) => b.classList.toggle('hk', b.dataset.k === a)); };
  async function ask(P, mode, w) {
    if (mode === "pick") mode = "listen";   // PICK1_20261230 看中選英：和中翻英（一般）同一種題目，記錄分開
    const box = P.box;
    P.locked = false;
    const say = () => P.speak(w);
    // 念三次（中間停一下）；作答完成、按暫停或換題就不再念（看英選中、母音填空，2026-12-14 使用者）
    const say3 = () => { const tk = P.qtok = (P.qtok || 0) + 1, live = () => P.qtok === tk && !P.locked && !P.paused && alive(P);
      (async () => { for (let n = 0; n < 3 && live(); n++) { await say(); if (n < 2 && live()) await sleep(800); } })(); };
    if (mode === "listen" || mode === "zh") {
      const { list, right } = options(P, w, mode);
      box.querySelector(".pr-q").innerHTML = mode === "listen"
        ? `<div class="pr-zh pr-bigzh">${esc(String(w.zh || "").replace(/\n/g, "；"))}</div>${posOf(w) ? `<div class="pr-pos">${esc(posOf(w))}</div>` : ""}${w.ph ? `<div class="pr-ph"${hz(w) ? ' style="min-height:38px"' : ""}>${hz(w) ? "" : phH(w)}</div>` : ""}<div class="pr-hint">${lb("看中文、聽發音，選出正確的英文單字", w)}</div>`
        : `<div class="pr-word">${shw(w)}${eleWF(w) ? `<small style="font-size:.5em;font-weight:600;color:#b45309;letter-spacing:0;white-space:nowrap">${eleWF(w)}</small>` : ''}</div><div class="pr-ph">${phH(w)}</div>${exHtml(P, w)}<div class="pr-hint">${eleWF(w) ? '💡 be 會變成 am、are、is<br>' : ''}${lb("選出正確的中文意思", w)}</div>`;
      const zb = box.querySelector(".pr-zhb"), openZh = () => { const pz = zb && zb.parentNode; if (!pz) return; let t = pz.querySelector(".pr-zht"); if (pz.classList.toggle("on")) { if (!t) { t = document.createElement("div"); t.className = "pr-zht"; t.textContent = pz.dataset.zh; pz.insertBefore(t, zb); } zb.textContent = "收起中文 ▴"; } else { if (t) t.remove(); zb.textContent = "看中文 ▾"; } };   // ZH1_1227 按了才展開例句中文；UI1_20261227 再按一次收起來   // ZH1_1227：按了才展開例句中文
      if (zb) zb.onclick = openZh;
      const pex = box.querySelector(".pr-ex");
      if (pex) pex.onclick = (e) => { if (e.target.closest(".cnr-pop")) return; const t = P.onWord && e.target.closest(".pr-tk"); if (t) P.onWord(t.textContent, t, w); else openZh(); };
      const opts = document.createElement("div"); opts.className = "pr-opts";
      opts.innerHTML = list.map((v, i) => `<button data-v="${esc(v)}"><span class="k">${i + 1}</span>${mode === "listen" && isF(v) ? rb(P.pool.find((y) => y.w === v) || w) : esc(mode === "listen" ? ((P.pool.find((y) => y.w === v) || (w.w === v ? w : {})).c || v) : v)}</button>`).join("");
      box.querySelector(".pr-q").appendChild(opts);
      say3();   // 看英選中、聽音選字：念三次（2026-12-17 使用者：聽音選字也要念三次）；選對就不再念
      return new Promise((res) => {
        let miss = false;
        P.onKey = (k) => { const b = opts.children[+k - 1]; if (b) b.click(); };
        opts.onclick = async (e) => {
          const b = e.target.closest("button"); if (!b || P.locked) return;
          if (b.dataset.v === right) {
            P.locked = true; b.classList.add("good");
            // 答對：下面一行「單字 [音標] 詞性 中文」＋第一次就對的叮一聲（和單字王一樣，2026-12-14 使用者）
            const rv = document.createElement("div"); rv.className = "pr-rv";
            rv.innerHTML = `<b>${rb(w)}</b>${w.ph && !hz(w) ? `<span class="pr-rv-ph">${phH(w)}</span>` : ""}${posOf(w) ? `<span class="pr-rv-pos">${esc(posOf(w))}</span>` : ""}<span>${esc(String(w.zh || "").replace(/\n/g, "；"))}</span>`;
            opts.after(rv);
            hit(P, !miss);
            if (mode === "zh") { await sleep(900); res(!miss); return; }   // 看英選中：選對就不再念，看一下那一行就下一題
            await say(); await sleep(400); res(!miss);
          } else {   // 選錯：顯示那個選項的意思
            miss = true; missed(P); b.classList.add("bad");
            const x = P.pool.find((y) => (mode === "zh" ? zhO(y.zh) : y.w) === b.dataset.v);
            if (x && !b.dataset.shown && hz(x)) { b.dataset.shown = 1; const t = document.createElement("span"); t.innerHTML = mode === "zh" ? `（${rb(x)}）` : `（${esc(zh1(x.zh))}）`; b.append(t); }   // ZHP1 讀音留著
            else if (x && !b.dataset.shown) { b.dataset.shown = 1; b.lastChild.textContent = mode === "zh" ? `${b.dataset.v}（${x.w}）` : `${b.dataset.v}（${zh1(x.zh)}）`; }
          }
        };
      });
    }
    const tn = mode === "vowel" && window.CNR_F && CNR_F.tones ? CNR_F.tones(w.w) : null, tnK = (v) => { let i = 0; while (i < tn[0].length && tn.every((x) => x[i] === tn[0][i])) i++; return ZHT.tone(v[i]) || 5; };
    if (tn) tn.sort((a, b) => tnK(a) - tnK(b));
    if (tn) {   // ELZ_20261227 中文沒有母音填空：聽發音，選出對的聲調
      const q = box.querySelector(".pr-q"), right = tn.find((x) => x === (w.src || {}).kk) || w.ph;
      q.innerHTML = `<div class="pr-ph" style="min-height:28px;margin-bottom:-8px"></div><div class="pr-word pr-tnq">${CNR_F.bare ? CNR_F.bare(w.w) : esc(dw(w))}</div><div class="pr-zh">${esc(/\u2063/.test(w.zh) ? String(w.zh).split('\n')[0].replace(/\s*\([^()]*\u2063[^()]*\)/g, '').replace(/\u2063/g, '') : w.zh)}</div><div class="pr-hint">聽發音，選出對的聲調</div><div class="pr-opts">${tn.map((v, i) => `<button data-v="${esc(v)}" data-t="${tnK(v)}"><span class="tnp">${ZHT.html(v)}</span></button>`).join("")}</div>`;
      const opts = q.querySelector(".pr-opts"); say3();
      return new Promise((res) => {
        let miss = false;
        P.onKey = (k) => { const b = [...opts.children].find((x) => x.dataset.t === String(k)); if (b) b.click(); };
        const done = async (b) => { P.locked = true; b.classList.add("good"); hit(P, !miss); { const r = CNR_F.r && CNR_F.r(w.w), e = q.querySelector(".pr-word"); if (r && e) e.innerHTML = r; } /* PIN_20261227 答對了才出現拼音 */ await say(); await sleep(400); res(!miss); };
        opts.onclick = (e) => { const b = e.target.closest("button"); if (!b || P.locked) return; if (b.dataset.v === right) return done(b); miss = true; missed(P); b.classList.add("bad"); };
        P.hint = () => { if (P.locked) return; miss = true; missed(P); const x = [...opts.children].filter((b) => b.dataset.v !== right && !b.disabled); if (x.length > 1) { const b = x[Math.floor(Math.random() * x.length)]; b.disabled = true; b.style.opacity = .35; } };
        P.skip = () => { if (P.locked || P.qSkip) return; miss = true; missed(P); P.qSkip = true; const b = [...opts.children].find((x) => x.dataset.v === right); if (b) b.style.outline = "3px dashed #f08c00"; skipTold(q.querySelector(".pr-hint")); };
      });
    }
    if (mode === "vowel" || mode === "cons") {
      const set = mode === "vowel" ? VOW : CONS;
      const chars = [...dw(w)], blanks = spread(chars.map((c, i) => (set.includes(c.toLowerCase()) ? i : -1)).filter((i) => i >= 0));
      const q = box.querySelector(".pr-q");
      q.innerHTML = `<div class="pr-blanks">${chars.map((c, i) => (blanks.includes(i) ? `<span class="b" data-i="${i}">&nbsp;</span>` : c === " " ? `<span class="pr-sp"></span>` : esc(c))).join("")}</div>
        <div class="pr-ph">${phH(w)}</div><div class="pr-zh">${esc(zh1(w.zh))}</div><div class="${mode === "cons" ? "pr-kbd bk pr-cokb" : "pr-letters"}"></div>
        <div class="pr-hint">${mode === "vowel" ? "依序填入母音（可以直接按鍵盤 A E I O U）" : "依序填入子音（可以直接按鍵盤字母）"}</div>`;
      const cons = mode === "cons", letters = q.querySelector(cons ? ".pr-cokb" : ".pr-letters");
      if (cons) { letters.innerHTML = bigKeys(blanks.map((i) => chars[i]).join(""), false, CONS); letters.querySelectorAll("button").forEach((b) => { b.dataset.v = b.dataset.k; }); }   // RVA8_20270102 子音填空：放大的鍵盤，整個字同一排鍵
      const lit = () => { if (!cons) return; const g = q.querySelector(".b.next .pr-ghost"), a = g ? g.textContent.toLowerCase() : ""; letters.querySelectorAll("button").forEach((b) => b.classList.toggle("hk", b.dataset.k === a)); };
      let pos = 0, miss = false;
      const wrongs = {};   // 格 → 選錯過的字母
      const mark = () => q.querySelectorAll(".b").forEach((b) => b.classList.toggle("next", +b.dataset.i === blanks[pos]));
      const fill = () => {
        mark();
        const tried = wrongs[blanks[pos]] || new Set();   // 這一格選錯過的字母變灰、不能再按
        if (cons) { letters.querySelectorAll("button").forEach((b) => { b.disabled = tried.has(b.dataset.v); b.classList.toggle("no", b.disabled); b.classList.remove("bad"); }); lit(); }
        else letters.innerHTML = [...VOW].map((c) => `<button data-v="${c}" ${tried.has(c) ? 'disabled class="no"' : ""}>${c}</button>`).join("");
        { const hh = q.querySelector(".pr-hint"); if (hh && /^剩兩個字母/.test(hh.textContent)) hh.textContent = mode === "vowel" ? "依序填入母音（可以直接按鍵盤 A E I O U）" : "依序填入子音（可以直接按鍵盤字母）"; }   // GM1B1225
      };
      fill();
      if (mode === "vowel") say3(); else say();
      return new Promise((res) => {
        const pick = async (v, btn) => {
          if (P.locked) return;
          const want = chars[blanks[pos]].toLowerCase();
          const b = q.querySelector(`.b[data-i="${blanks[pos]}"]`);
          if (v !== want) {
            miss = true; missed(P);
            const tr = (wrongs[blanks[pos]] = wrongs[blanks[pos]] || new Set());
            if (tr.has(v)) return;
            tr.add(v);
            if (btn) { btn.classList.add("bad", "no"); btn.disabled = true; }
            if (tr.size >= 2) b.innerHTML = `<span class="pr-ghost">${esc(chars[blanks[pos]])}</span>`;   // 同一格錯兩次：淡淡顯示答案
            lit();
            b.classList.remove("pr-shake"); void b.offsetWidth; b.classList.add("pr-shake");
            return;
          }
          b.textContent = chars[blanks[pos]]; b.classList.remove("next");
          pos++;
          if (pos < blanks.length) return fill();
          P.locked = true; if (cons) letters.style.visibility = "hidden"; else letters.innerHTML = "";
          hit(P, !miss);
          if (mode !== "vowel") await say();   // 母音填空：填完就停，不再念
          await sleep(500); res(!miss);
        };
        letters.onclick = (e) => { const b = e.target.closest("button"); if (b) pick(b.dataset.v, b); };
        P.onKey = (k) => { if (/^[a-z]$/i.test(k)) { const v = k.toLowerCase(); const btn = letters.querySelector(`[data-v="${v}"]`); if (mode === "vowel" ? VOW.includes(v) : btn) pick(v, btn); } };
        P.hint = () => {   // 💡 提示：第一次只留兩個字母，再按才填上這一格（GM1225）
          if (P.locked) return; miss = true; missed(P);
          { const want = chars[blanks[pos]].toLowerCase(), left = [...letters.querySelectorAll("button")].filter((x) => !x.disabled && x.dataset.v !== want);
            if (left.length > 1) { const tr = (wrongs[blanks[pos]] = wrongs[blanks[pos]] || new Set()); shuffle(left).slice(1).forEach((x) => { tr.add(x.dataset.v); x.disabled = true; x.classList.add("no"); }); const hh = q.querySelector(".pr-hint"); if (hh) hh.textContent = "剩兩個字母，選一個；再按提示就直接填上"; return; } }
          const b = q.querySelector(`.b[data-i="${blanks[pos]}"]`); b.textContent = chars[blanks[pos]]; b.classList.remove("next"); b.classList.add("shown");
          pos++;
          if (pos < blanks.length) return fill();
          P.locked = true; if (cons) letters.style.visibility = "hidden"; else letters.innerHTML = "";
          hit(P, false); sleep(700).then(() => res(false));
        };
        P.skip = () => {   // 看答案
          if (P.locked || P.qSkip) return; miss = true; missed(P); P.qSkip = true;   // 2026-12-23 可選：看答案不給金幣；B1_20261225：照著淡淡的答案填一次才換題
          q.querySelectorAll(".b").forEach((b) => { b.className = "b"; b.innerHTML = `<span class="pr-ghost">${esc(chars[+b.dataset.i])}</span>`; });
          for (const k in wrongs) delete wrongs[k];
          pos = 0; fill(); skipTold(q.querySelector(".pr-hint")); say();
        };
      });
    }
    if (mode === "spelleasy") {   // 和單字王一樣：一個字母一格，依序打；同一格錯 3 次就直接給那格的字母
      const q = box.querySelector(".pr-q");
      const chars = [...dw(w)], idx = chars.map((c, i) => (LTR(c, w) ? i : -1)).filter((i) => i >= 0);
      q.innerHTML = `<div class="pr-zh pr-bigzh">${esc(zh1(w.zh))}</div><div class="pr-boxes" style="--n:${chars.length}"></div>
        <div class="pr-hint">聽發音，一格一格打出字母（同一格錯 3 次會直接告訴你）</div>
        <div class="pr-kbd bk">${bigKeys(chars.join(""), isF(w.w))}</div>`;
      const boxes = q.querySelector(".pr-boxes"), hint = q.querySelector(".pr-hint");
      let pos = 0, miss = false;
      const wrong = {}, st = {}, ghost = {};   // ghost：按「💡 暗示」的那一格淡淡顯示答案（2026-12-20 使用者）
      const render = () => {
        const cur = idx[pos];
        boxes.innerHTML = chars.map((c, i) => (!LTR(c, w) ? `<span class="pr-box fixed">${esc(c)}</span>`
          : `<span class="pr-box ${st[i] || ""} ${i === cur && !P.locked ? "cur" : ""}" data-i="${i}">${st[i] ? esc(c) : (wrong[i] >= 2 || ghost[i]) && (i === cur || P.qSkip) ? `<span class="pr-ghost">${esc(c.toLowerCase())}</span>` : ""}</span>`)).join("");
        bkLit(q);
      };
      render();
      say();
      return new Promise((res) => {
        const done = async () => { P.locked = true; render(); hit(P, !miss); await say(); await sleep(miss ? 900 : 500); res(!miss); };
        const pick = (ch) => {
          if (P.locked || pos >= idx.length) return;
          const i = idx[pos];
          if (ch === chars[i].toLowerCase()) { st[i] = "ok"; pos++; hint.textContent = "聽發音，一格一格打出字母（同一格錯 3 次會直接告訴你）"; }
          else {
            miss = true; missed(P); wrong[i] = (wrong[i] || 0) + 1;
            if (wrong[i] >= 3) { st[i] = "hint"; pos++; hint.textContent = "這格錯 3 次了，答案在紅色的格子裡"; }
            else {
              hint.textContent = wrong[i] >= 2 ? "看一下淡淡的提示字母，再打一次" : `不對喔，再想想看（這格還可以試 ${3 - wrong[i]} 次）`;
              render();   // 同一格錯兩次：淡淡顯示答案（和單字王一樣）
              const b = boxes.querySelector(`[data-i="${i}"]`); if (b) { b.classList.remove("pr-shake"); void b.offsetWidth; b.classList.add("bad", "pr-shake"); }
              return;
            }
          }
          render();
          if (pos >= idx.length) done();
        };
        q.querySelector(".pr-kbd").onclick = (e) => { const b = e.target.closest("button"); if (b) pick(b.dataset.k); };
        P.onKey = (k) => { if (/^[a-z]$/i.test(k) || (isF(w.w) && /^[äöüß]$/i.test(k))) pick(k.toLowerCase()); };
        P.hint = () => { if (P.locked || pos >= idx.length) return; miss = true; missed(P); ghost[idx[pos]] = 1; hint.textContent = "淡淡的字母就是這一格的答案，照著打一次"; render(); };   // 💡 暗示（用了就不算一次就對）
        P.skip = async () => {
          if (P.locked || P.qSkip) return; P.qSkip = true;   // 2026-12-23 可選：看答案不給金幣（聽寫易以前會給 1,500）
          miss = true; missed(P); idx.forEach((i) => { delete st[i]; delete wrong[i]; ghost[i] = 1; }); pos = 0;
          render(); skipTold(hint); say();
        };
      });
    }
    if (mode === "spell") {   /* 句子填空（2026-12-23 使用者：「跟段考一樣」，取代聽寫難）：
        例句空一個字，一個字母一格，頭尾字母先放好，中間最多 4 格照聽寫易的方式一格一格填（2026-12-27）；作答前不念。
        「💡 提示」：第一次出現整句中文（不算錯），再按就從下一格開始一格一格補字母；同一格錯兩次自動補那一格。
        填完顯示整句、中文、音標，念整句。沒有例句的字：看中文拼單字。 */
      const q = box.querySelector(".pr-q"), cz = clozeOf(P, w);
      const ttl = box.querySelector(".pr-ttl");   // 手機上標題會被截斷：「句子填空」放前面、字放大
      if (ttl) { ttl.classList.add("pr-ttlc"); }
      if (P.hush) P.hush();   // 上一題的整句還在念就按了下一題：先停
      P.replay = () => {};    // 按「暫停→繼續」也不念，不然就知道答案了
      const en = cz ? cz.en : "", parts = cz ? cz.parts : [], ans = cz ? parts.map((p) => en.slice(p[0], p[1])).join(" ") : w.w;
      const chars = [...ans], AZ = /[a-z]/i;
      const st = {}, wrong = {};
      // 每個單字：3 個字母以上給頭尾（使用者：頭尾字母先給），2 個字母只給開頭
      const words = [];   // [[格, …], …]（一個單字一排，不會從中間斷行）
      chars.forEach((c, i) => { if (c === " ") return; if (!i || chars[i - 1] === " ") words.push([]); words[words.length - 1].push(i); });
      for (const g of words) { const L = g.filter((i) => AZ.test(chars[i])); if (L.length > 1) st[L[0]] = "given"; if (L.length > 2) st[L[L.length - 1]] = "given"; }
      // CZ4_20261227（使用者「句子填空太痛苦了 每個字最多填四格」）：整個答案（片語也合起來算）最多留 4 格自己填，其他先放好；
      // 多半留母音、雙字母這種容易拼錯的，每次不一定一樣
      {
        const lc = (i) => (chars[i] || "").toLowerCase(), F = chars.map((c, i) => i).filter((i) => AZ.test(chars[i]) && !st[i]);
        if (F.length > 4) {
          const sc = new Map(F.map((i) => [i, (/[aeiouy]/.test(lc(i)) ? 1.5 : 0) + (lc(i) === lc(i - 1) || lc(i) === lc(i + 1) ? 1.5 : 0) + Math.random() * 2.5]));
          F.sort((a, b) => sc.get(b) - sc.get(a)).slice(4).forEach((i) => { st[i] = "given"; });
        }
      }
      const idx = chars.map((c, i) => (AZ.test(c) && !st[i] ? i : -1)).filter((i) => i >= 0);
      const seen = (i) => (!AZ.test(chars[i]) || st[i] ? esc(chars[i]) : "＿");
      // 對話（A: … B: …）：每個人說的話自己一行
      const br = (h) => {
        if (!/^(?:[A-Z][\w.’' ]{0,18}):/.test(en)) return h;
        const n = h.indexOf(":") + 1;   // 第一個說話的人（Ms. Li:）名字中間不斷行
        return h.slice(0, n) + h.slice(n).replace(/ ((?:<span[^>]*>)?[A-Z][A-Za-z.]{0,11}(?:<\/span>)?(?: (?:<span[^>]*>)?[A-Z][a-z]+(?:<\/span>)?)?: )/g, "<br>$1");
      };
      const tk = (t) => P.onWord ? esc(t).replace(/[A-Za-z][A-Za-z'’-]*/g, (x) => (!P.canWord || P.canWord(x, w)) ? `<span class="pr-tk">${x}</span>` : x) : esc(t);
      const sent = (end) => {   // 句子：空格跟著填的字母變；同一個字在句子裡又出現的地方也遮起來
        if (!cz) return "";
        let at = 0, h = "", k = 0;
        const segs = [...parts.map((p) => [...p, 1]), ...cz.also.map((p) => [...p, 0])].sort((a, b) => a[0] - b[0]);
        for (const [a, b, main] of segs) {
          h += tk(en.slice(at, a)); at = b;
          if (!main) { h += end ? esc(en.slice(a, b)) : `<span class="pr-cz">${"＿".repeat(Math.min(8, b - a))}</span>`; continue; }
          const n = [...en.slice(a, b)].length, cell = Array.from({ length: n }, (_, j) => k + j); k += n + 1;
          h += end ? `<span class="pr-cz ok">${esc(en.slice(a, b))}</span>` : cell.map((i) => chars[i]).join("").split(" ").reduce((o, t) => { const g = cell.slice(o.n, o.n + [...t].length); o.n += g.length + 1; o.h.push(`<span class="pr-cz${g.length > 12 ? " lng" : ""}">${g.map(seen).join("")}</span>`); return o; }, { n: 0, h: [] }).h.join(" ");
        }
        return br(h + tk(en.slice(at)));
      };
      const infl = cz && chars.join("").toLowerCase() !== w.w.toLowerCase() && !/[^a-z]/i.test(w.w) && !/[^a-z]/i.test(ans);
      const TIP = infl ? "照句子的意思填完這個字（注意字的變化，例如字尾）" : words.length > 1 ? "照句子的意思填完這個片語" : "照句子的意思填完這個字";
      q.innerHTML = `${cz ? `<div class="pr-sent pr-csent"></div>` : ""}<div class="pr-sentzh pr-czh"></div>
        <div class="pr-cboxes"></div><div class="pr-hint pr-ctip">${cz ? TIP : "看中文，拼出這個字"}</div>
        <div class="pr-kbd pr-ckbd bk">${bigKeys(ans)}</div>`;
      const sEl = q.querySelector(".pr-csent"), zEl = q.querySelector(".pr-czh"), bEl = q.querySelector(".pr-cboxes"), hint = q.querySelector(".pr-ctip"), hBtn = box.querySelector(".pr-hnt");
      const sameQ = () => q.isConnected && box.isConnected && q.contains(bEl);
      let pos = 0, miss = false, zhOn = false;
      const showZh = () => { zhOn = true; zEl.textContent = cz && cz.zh ? cz.zh : zh1(w.zh); if (hBtn) hBtn.textContent = "💡 提示一個字母"; };
      if (hBtn) hBtn.textContent = "💡 提示";
      if (!cz) showZh();
      if (sEl && P.onWord) sEl.onclick = (e) => { const t = e.target.closest(".pr-tk"); if (t) P.onWord(t.textContent, t, w); };
      const render = (end) => {
        if (sEl) sEl.innerHTML = sent(end);
        bEl.innerHTML = words.map((g) => `<span class="pr-cw${g.length > 12 ? " lng" : g.length > 7 ? " s8" : ""}" style="--n:${g.length}">${g.map((i) => !AZ.test(chars[i]) ? `<span class="pr-box fixed">${esc(chars[i])}</span>`
          : `<span class="pr-box ${st[i] || ""} ${i === idx[pos] && !P.locked ? "cur" : ""}" data-i="${i}">${st[i] ? esc(chars[i]) : P.qSkip && !P.locked ? `<span class="pr-ghost">${esc(chars[i])}</span>` : ""}</span>`).join("")}</span>`).join("");
        bkLit(q);
      };
      render();
      return new Promise((res) => {
        const done = async (cls) => {
          P.locked = true; render(true); showZh();
          if (cls && sEl) { const g = sEl.querySelectorAll(".pr-cz"); g.forEach((x) => x.classList.replace("ok", cls)); }
          q.querySelector(".pr-kbd").hidden = true;
          hint.className = "pr-rv";
          // 字典寫的樣子 → 句子裡的樣子（pray → prays）；Tuesday 這種字庫寫成小寫的，照句子的大寫
          const p0 = cz ? parts[0][0] : 0, mid = cz && p0 > 0 && !/[.?!:“"]\s*$/.test(en.slice(0, p0)), head = mid && ans.toLowerCase() === w.w ? ans : w.w;
          hint.innerHTML = `<b>${esc(head)}${infl ? ` → ${esc(mid ? ans : ans.toLowerCase())}` : ""}</b>${w.ph ? `<span class="pr-rv-ph">${phH(w)}</span>` : ""}${posOf(w) ? `<span class="pr-rv-pos">${esc(posOf(w))}</span>` : ""}<span>${esc(String(w.zh || "").replace(/\n/g, "；"))}</span>`;
          hit(P, !miss);
          const t0 = Date.now();
          await sleep(250);   // 先讓「叮」響完
          if (!alive(P) || !sameQ()) return;   // 已經按了「下一題」或「上一題」：不要在下一題念這一句
          const talk = async () => { if (cz && P.sayEx) await P.sayEx(w, cz); else if (cz && cz.ex && cz.ex.clip) await cz.ex.clip(); else await say(); };
          await Promise.race([talk().catch(() => {}), sleep(4000 + (en || w.w).length * 250)]);   // 聲音放不出來、或沒有回報念完：時間到照樣往下
          if (!sameQ()) return;
          await sleep(Math.max(miss ? 1200 : 600, 1800 - (Date.now() - t0)));
          while (P.paused && alive(P)) await sleep(120);
          res(!miss);
        };
        const put = (cls) => { st[idx[pos]] = cls; pos++; if (pos >= idx.length) return done(P.qSkip ? "shown" : undefined); render(); };
        const pick = (ch) => {
          if (P.locked || P.paused || pos >= idx.length) return;
          const i = idx[pos];
          if (ch === chars[i].toLowerCase()) { hint.textContent = cz ? TIP : "看中文，拼出這個字"; return put("ok"); }
          miss = true; missed(P); wrong[i] = (wrong[i] || 0) + 1;
          if (wrong[i] >= 2) { hint.textContent = "這格幫你補上了，繼續填下一格"; return put("hint"); }
          hint.textContent = "不對喔，再試一次（再錯就幫你補上；不懂句子可以按「提示」看中文）";
          const b = bEl.querySelector(`[data-i="${i}"]`); if (b) { b.classList.remove("pr-shake"); void b.offsetWidth; b.classList.add("bad", "pr-shake"); }
        };
        q.querySelector(".pr-kbd").onclick = (e) => { const b = e.target.closest("button"); if (b) pick(b.dataset.k); };
        P.onKey = (k, e) => { if (e && e.repeat) return; if (/^[a-z]$/i.test(k)) pick(k.toLowerCase()); };
        P.hint = () => {
          if (P.locked || P.paused || pos >= idx.length) return;
          if (!zhOn) { showZh(); hint.textContent = "還是想不到的話，再按提示會補一個字母"; return; }
          miss = true; missed(P); hint.textContent = "補了一個字母，繼續填下一格"; put("hint");
        };
        P.skip = () => {   // 看答案（不給金幣）
          if (P.locked || P.qSkip) return; P.qSkip = true; miss = true; missed(P);
          idx.forEach((i) => { delete st[i]; delete wrong[i]; }); pos = 0; showZh(); render(); skipTold(hint);
        };
        if (!idx.length) done();   // 例如只有一個字母的字
      });
    }
    return true;
  }

  const skipTold = (h) => { if (h) h.innerHTML = '<b style="color:#b45309">照著淡淡的答案填一次，填完就下一題</b>'; };

  // 例句（看英選中用）：英文，生字加粗；中文先收起來，按了才展開（2026-12-27 使用者）
  function exHtml(P, w) {
    const ex = P.example && P.example(w);
    if (!ex || !ex.en) return "";
    if (isF(w.w)) return `<div class="pr-ex">${CNR_F.ex(ex.en, ex.form, "b")}</div><div class="pr-exzh" data-zh="${esc(ex.zh || "")}">${ex.zh ? `<button type="button" class="pr-zhb">看翻譯 ▾</button>` : ""}</div>`;
    const f = (ex.form || w.w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = new RegExp(`\\b${f}\\b`, "i").exec(ex.en);
    // P.onWord：例句裡別的字可以點（看意思、加入生字）；正在考的字（加粗）不能點
    const tk = (t) => P.onWord ? esc(t).replace(/[A-Za-z][A-Za-z'’-]*/g, (x) => (!P.canWord || P.canWord(x, w)) ? `<span class="pr-tk">${x}</span>` : x) : esc(t);
    const en = eleWF(w) ? esc(ex.en).replace(/\b(am|are|is|be)\b/gi, "<b>$1</b>") : m ? tk(ex.en.slice(0, m.index)) + `<b>${esc(m[0])}</b>` + tk(ex.en.slice(m.index + m[0].length)) : tk(ex.en);
    return `<div class="pr-ex">${en}</div><div class="pr-exzh" data-zh="${esc(ex.zh || "")}">${ex.zh ? `<button type="button" class="pr-zhb">看中文 ▾</button>` : ""}</div>`;
  }

  // 題目上的音標旁邊放 🔧（發音不對：檢查、改音標或發音）；opts.onFix(字, 改好後的回呼) 由電腦版／手機版各自接
  function addFix(P, w) {
    if (!P.onFix) return;
    P.box.querySelectorAll(".pr-q .pr-ph").forEach((el) => {
      if (!el.textContent.trim() || el.querySelector(".pr-fix") || el.classList.contains("pr-ans")) return;
      const b = document.createElement("button");
      b.className = "pr-fix"; b.title = "發音不對：檢查音標和聲音，可以改"; b.textContent = "🔧";
      b.onclick = (e) => { e.stopPropagation(); P.onFix(w, (ph) => { if (ph != null) { w.ph = ph; el.firstChild.textContent = ph; } }); };
      el.appendChild(b);
    });
  }
  // MAPFIX_20261224：這一題第一次答錯的當下就回報（連對馬上歸零）
  function missed(P) { if (P.missDone || P.hitDone) return; P.missDone = true; if (P.onMiss) { try { P.onMiss(); } catch (e) { /* */ } } }
  // 一答完就回報（例如冒險版馬上跳 +金幣），不用等念完發音
  function hit(P, ok) {
    if (P.hitDone) return; P.hitDone = true; P.hitOk = !!ok;
    if (ok) chime();   // 第一次就答對：叮一聲（每一種題目都一樣，含聽寫易、聽寫難、錯題重作；2026-12-19 使用者）
    if (P.onAnswer && P.curW) { try { P.onAnswer(P.curW, P.curMode, !!ok, !P.qSkip, !!P.inRetry); } catch (e) { /* */ } }
    if (P.afterHit) P.afterHit();   // 第 4 個：有自己寫完（聽寫按「看答案」的不算）
  }
  // 一題一題問（list 是這個題型要問的字）；回傳每一題的結果（按「下一題」跳過的是空的），中途離開回傳 "stop"
  async function askList(P, opts, mode, list, tag, rs) {
    const got = rs ? rs.g.map((x) => (x == null ? undefined : !!x)) : [];   // 每一題的結果（上一題回去重做會蓋掉；按「下一題」跳過的不算）
    // RSM1226 記住做到第幾題（開始一題、答完一題都記；答完最後一題＝list.length）
    const pos = (at) => { if (!tag && P.onPos) { try { P.onPos({ o: list.map((w) => w.w), k: at, g: Array.from({ length: got.length }, (_, i) => (got[i] == null ? null : got[i] ? 1 : 0)) }); } catch (e) { /* */ } } };
    P.savePos = tag ? null : () => pos(list.length);
    for (let k = rs ? rs.k : 0; k < list.length; k++) {
      if (!alive(P)) return "stop";
      pos(k); P.afterHit = tag ? null : () => { got[k] = !!P.hitOk; pos(k + 1); };
      P.skip = null; P.hint = null; P.onKey = null; P.replay = null; P.qSkip = false;
      if (P.stopClip) P.stopClip();
      P.box.innerHTML = `<div class="pr nh"><div class="pr-head" onclick="var t=event.target.closest('.pr-ttl');if(t)t.classList.toggle('open')"><span class="pr-ttl" title="點一下看完整"><b>${lb(MODES[mode], list[k])}</b> · <i style="font-style:normal">${esc(opts.title || "")}</i>${tag ? ` · <i style="font-style:normal">${esc(tag)}</i>` : ""}</span>
        <span>第 ${k + 1} / ${list.length} 題</span></div><div class="pr-q"></div>
        <div class="pr-tools"><button class="pr-prev" ${k ? "" : "disabled"}>◀ 上一題</button><button class="pr-say" ${mode === "spell" ? "hidden" : ""}>🔊 再聽一次</button>${mode === "vowel" || mode === "cons" ? `<button class="pr-hnt">💡 提示</button>` : /^spell/.test(mode) ? `<button class="pr-hnt">💡 暗示</button>` : ""}${mode === "pick" || mode === "listen" || mode === "zh" ? "" : `<button class="pr-skip">看答案</button>`}<button class="pr-quit">❚❚ 暫停</button>${tag ? "" : `<button class="pr-next">下一題 ▶</button>`}</div></div>`;
      { const pe = P.box.firstElementChild, mv = (e) => { if (e.pointerType === "mouse" && (e.movementX || e.movementY)) { pe.classList.remove("nh"); pe.removeEventListener("pointermove", mv); } }; pe.addEventListener("pointermove", mv); }
      // 再聽一次：單字連念三次（中間停一下）；換題、暫停或再按一次就停掉前一輪（2026-12-19 使用者：閃卡以外每一步都念三次）
      P.box.querySelector(".pr-say").onclick = (e) => {
        if (P.stopClip) P.stopClip();
        if (P.replay) return P.replay();
        const btn = e.currentTarget, w0 = list[k], tk = P.qtok = (P.qtok || 0) + 1;
        const live = () => P.qtok === tk && !P.paused && alive(P) && btn.isConnected;
        (async () => { for (let n = 0; n < 3 && live(); n++) { await P.speak(w0); if (n < 2 && live()) await sleep(800); } })();
      };
      // B1_20261225：自動換題後 0.8 秒內按到的「下一題」「看答案」是想按上一題的，不算（Gemini 試玩：第 1 題直接跳到第 3 題）
      const early = () => Date.now() - (P.autoAt || 0) < 800;
      const sk = P.box.querySelector(".pr-skip"); if (sk) sk.onclick = () => { if (!early() && P.skip) P.skip(); };
      const hn = P.box.querySelector(".pr-hnt"); if (hn) { hn.onclick = () => P.hint && P.hint(); hn.dataset.k = window.UIEN ? "Space" : "空白鍵"; }
      if (tag) P.box.querySelector(".pr-head").insertAdjacentHTML("afterend", `<div class="pr-hint" style="text-align:center;color:#b45309;margin:4px 0">錯題重練要作答才會過，${sk ? "不會的按「看答案」，照著填一次就過（算錯、沒有金幣）" : "選錯會標出來，選到對的才過（算錯、沒有金幣）"}</div>`);   // 2026-12-23：錯題重練拿掉「下一題」，改說明怎麼過
      // 暫停／繼續：停在這一題、先不念；按「繼續」再念一次（2026-12-14 使用者：原本的「先停在這裡」會直接離開）
      P.paused = false;
      P.box.querySelector(".pr-quit").onclick = (e) => {
        P.paused = !P.paused; e.currentTarget.textContent = P.paused ? "▶ 繼續" : "❚❚ 暫停";
        if (P.paused) {
          P.qtok = (P.qtok || 0) + 1;
          if (P.stopClip) P.stopClip();
          if ("speechSynthesis" in window) speechSynthesis.cancel();
          try { if (typeof Speech !== "undefined" && Speech.stop) Speech.stop(); } catch (er) { /* */ }
          if (P.hush) P.hush();   // 例如單字庫的 mp3
        } else (P.replay || (() => P.speak(list[k])))();
      };
      const quit = new Promise((r) => { P.resolveQuit = r; });
      const nav = new Promise((r) => {
        P.box.querySelector(".pr-prev").onclick = () => r("prev");
        const nx = P.box.querySelector(".pr-next"); if (nx) nx.onclick = () => { if (!early()) r("next"); };   // 錯題重練沒有「下一題」（2026-12-23）
      });
      P.hitDone = false; P.missDone = false; P.curW = list[k]; P.curMode = mode;
      const asking = ask(P, mode, list[k]);
      addFix(P, list[k]);
      const fx = P.box.querySelector(".pr-fx");
      if (fx) fx.onclick = () => P.onFix(list[k], (ph) => {
        if (ph == null) return;
        list[k].ph = ph;
        const el = P.box.querySelector(".pr-q .pr-ph:not(.pr-ans)");
        if (el && el.firstChild && el.firstChild.nodeType === 3) el.firstChild.textContent = ph;
      });
      const ok = await Promise.race([asking, quit.then(() => "quit"), nav]);
      if (ok === "quit" || !alive(P)) return "stop";
      if (ok === "prev" || ok === "next") {
        if (P.hitDone) got[k] = !!P.hitOk;   // 已經答完、還在念發音就按換題：照樣算有答（2026-12-23）
        else if (ok === "next" && P.onSkipQ && !P.inRetry) { try { P.onSkipQ(mode, list[k]); } catch (e) { /* */ } }   // 沒答就跳過（聽寫連對歸零用）
        if (P.stopClip) P.stopClip();
        if ("speechSynthesis" in window) speechSynthesis.cancel();
        if (ok === "prev") k = Math.max(-1, k - 2);
        continue;
      }
      got[k] = !!ok; P.autoAt = Date.now();
      hit(P, ok);   // 萬一題目沒有先回報
    }
    return got;
  }
  async function run(opts) {   // RSM1226 resume：上次的位置 { o, k, g }；onPos：每一題開始時回報位置
    stop();
    css();
    const P = cur = { ...opts, closed: false, wrong: new Set(), right: 0, total: 0, finished: !!opts.finished, skipN: 0, inRetry: false };
    P.box = opts.host;
    const modes = (opts.modes || []).filter((m) => MODES[m] && m !== "flash" && m !== "quick" && m !== "retry" && m !== "duel" && m !== "snipe");   // 錯題重作由呼叫的一方拆成答錯的題型   // 閃卡、快速閃卡在字卡上做
    const usable = (m, w) => (m === "vowel" && window.CNR_F && CNR_F.tones && CNR_F.tones(w.w) ? true : m === "vowel" ? [...w.w].some((c) => VOW.includes(c.toLowerCase()))
      : m === "cons" ? [...w.w].some((c) => CONS.includes(c.toLowerCase())) : m === "spell" && P.noCloze ? !P.noCloze(w) : true);
    /* 錯題重練（2026-12-23 使用者「直接錯題重練好了」「每個字只重練一次」）：
       autoRetry：按「下一題 ▶」跳過的題當成答錯；一輪做完，答錯和跳過的字自動接著重練一次（不能關）；
                  重練時有答（對錯都算）就過，又跳過的留著再練，全部答過才算做完這一項。
       skipAsWrong：跳過的題當成答錯，但不在這裡重練（有聽寫的組：錯題最後一起用聽寫重練，由呼叫的一方做）。
       retryOnly：只練 words（上次重練到一半離開剩下的字）；onPend(剩下的字)：記起來，離開再回來接著練。 */
    const auto = !!P.autoRetry && !P.finished, asW = auto || (!!P.skipAsWrong && !P.finished);
    let pend = []; const skW = [];   // pend：要重練的 [題型, 字]；skW：跳過的 [題型, 字]
    if (auto && P.retryOnly) { for (const mode of modes) for (const w of opts.words) if (usable(mode, w)) pend.push([mode, w]); }
    else for (const mode of modes) {
      let list = shuffle(opts.words.filter((w) => usable(mode, w))), rs = P.finished ? null : opts.resume;
      if (rs) {   // RSM1226 接著上次：同一批字、同樣順序，從那一題開始
        const m = new Map(list.map((w) => [w.w, w])), o = Array.isArray(rs.o) ? rs.o.map((x) => m.get(x)) : [];
        if (o.length === list.length && m.size === list.length && new Set(o).size === o.length && o.every(Boolean) && +rs.k >= 0 && +rs.k <= o.length) { list = o; rs = { k: +rs.k, g: Array.isArray(rs.g) ? rs.g : [] }; } else rs = null;
      }
      const got = await askList(P, opts, mode, list, "", rs);
      if (got === "stop") return "stop";
      list.forEach((w, k) => {
        const ok = got[k];
        if (ok == null) { P.skipped = true; if (!asW) return; P.skipN++; P.total++; P.wrong.add(w); pend.push([mode, w]); skW.push([mode, w.w]); return; }   // 跳過沒答（2026-12-19 使用者：聽寫要每一題都答才算）
        P.total++; if (ok) P.right++; else { P.wrong.add(w); pend.push([mode, w]); }
      });
    }
    if (asW && P.onStats) { try { P.onStats({ skip: P.skipN, skipW: skW }); } catch (e) { /* */ } }   // 跳過的照錯題算（結果頁、錯題）
    if (asW && !auto) P.skipped = false;   // 錯題由呼叫的一方重練
    while (auto && pend.length) {
      if (P.onPend) { try { P.onPend(pend.map(([m, w]) => w.w)); } catch (e) { /* */ } }
      if (!P.inRetry && P.savePos) P.savePos();   // 跳過的也算進成績之後再記一次
      P.inRetry = true; P.rtRound = (P.rtRound || 0) + 1;   // 第幾輪錯題重練（第 2 輪起加提示）
      const nl = [];
      for (const mode of [...new Set(pend.map((x) => x[0]))]) {
        const list = shuffle(pend.filter((x) => x[0] === mode).map((x) => x[1]));
        const got = await askList(P, opts, mode, list, "錯題重練");
        if (got === "stop") return "stop";
        list.forEach((w, k) => { if (got[k] == null) nl.push([mode, w]); });   // 每個字重練一次；又跳過的留著
      }
      pend = nl;
    }
    P.inRetry = false;
    if (auto) { P.skipped = false; if (P.onPend) { try { P.onPend([]); } catch (e) { /* */ } } }
    if (!alive(P)) return "stop";
    if (P.onFinish && !P.finished) { P.finished = true; await P.onFinish(!P.skipped); }   // 例如：記成今天讀過
    if (!alive(P)) return "stop";
    if (P.summary === false) { stop(); return "done"; }   // 後面還有閃卡：先不出總結
    return summary(P);
  }

  /* 練習模式：一排字塊。點一下變藍（要練），再點一下取消；按住拖曳換順序（手機要長按）。
     照字塊的順序做藍色的。開始練習後可以收成一行（modesFold）。
     modesUI(host, list, onChange)：list＝藍色的（照順序）；onChange(新的 list) */
  const SHORT = { flash: "閃卡", quick: "快閃卡", pick: "看中選英", listen: "中翻英", zh: "看英選中", vowel: "母音", cons: "子音", spelleasy: "聽寫易", spell: "句子填空", retry: "錯題重作", duel: "聽寫遊戲", snipe: "丹爐合成" };
  const ORDER = Object.keys(MODES).filter((m) => m !== "retry");   // 2026-12-23 可選：錯題重練自動做，練習模式不再有「錯題重作」
  const isCard = (m) => m === "flash" || m === "quick";
  function modesUI(host, list, onChange, sumHost) {
    css();
    list = (list || []).filter((m) => MODES[m] && m !== "retry");
    // 2026-12-19 使用者：「聽音選字」和「中翻英遊戲」合成一顆「中翻英｜遊戲｜一般」，只能二選一；勾中翻英預設是遊戲，點「一般」才是原本的聽音選字
    const ZF = (m) => m === "listen" || m === "snipe";
    if (list.includes("listen") && list.includes("snipe")) list = list.filter((m) => m !== (list.indexOf("listen") < list.indexOf("snipe") ? "snipe" : "listen"));
    const all = list.concat(ORDER.filter((m) => !list.includes(m) && !(ZF(m) && list.some(ZF))).filter((m, i, a) => !(m === "snipe" && a.includes("listen"))));   // 都沒勾：只留一顆（預設遊戲）
    const zfIn = (m) => `中翻英<i class="pm-sub ${m === "snipe" ? "sel" : ""}" data-s="snipe">遊戲</i><i class="pm-sub ${m === "listen" ? "sel" : ""}" data-s="listen">一般</i>`;
    host.classList.add("pm-row");
    host.innerHTML = `<div class="pm-sum" title="點一下展開／收起，改練習模式"></div>
      ${sumHost ? '<div class="pm-mtxt"></div>' : ""}
      <div class="pm-chips">${all.map((m) => `<span class="pm-chip ${list.includes(m) ? "on" : ""}" data-m="${ZF(m) && !list.includes(m) ? "snipe" : m}" title="${ZF(m) ? "中翻英：遊戲＝丹爐合成，一般＝聽音選字" : MODES[m]}">${ZF(m) ? zfIn(list.includes(m) ? m : "snipe") : SHORT[m]}</span>`).join("")}</div>
      <div class="pm-tip">點一下變藍＝要練，照排的順序做；按住拖曳可以換順序</div>`;
    const box = host.querySelector(".pm-chips"), sumEl = host.querySelector(".pm-sum");
    if (sumHost) { sumHost.querySelectorAll(":scope > .pm-sum").forEach((x) => x.remove()); sumHost.classList.add("pm-sumhost"); sumHost.prepend(sumEl); host.classList.add("pm-out"); }
    host._sync = () => { if (sumHost) { sumHost.classList.toggle("fold", host.classList.contains("fold")); sumHost.classList.toggle("pm-new", host.classList.contains("pm-new")); } };
    const chips = () => [...box.querySelectorAll(".pm-chip")];
    const cur = () => chips().filter((c) => c.classList.contains("on")).map((c) => c.dataset.m);
    const sum = () => {
      const txt = `<span class="pm-mlab">練習模式：</span><b>${cur().map((m) => SHORT[m]).join(" → ")}</b>`;
      if (sumHost) { host.querySelector(".pm-mtxt").innerHTML = txt; }
      sumEl.innerHTML = (sumHost ? "" : `<span>${txt}</span>`) + `<span class="pm-edit"><span class="pm-e1">✎ 設定練習模式 ▾</span><span class="pm-e2">收起 ▴</span></span>`;
    };
    const emit = () => { sum(); onChange(cur()); };
    sum();
    const SEEN = "pm-modes-seen";
    try { host.classList.toggle("pm-new", !localStorage.getItem(SEEN)); } catch (e) { /* */ }
    host._sync();
    sumEl.onclick = () => {
      host.classList.toggle("fold");   // 再按一次收起
      try { localStorage.setItem(SEEN, "1"); } catch (e) { /* */ }
      host.classList.remove("pm-new");
      host._sync();
    };
    // 按住拖曳（滑鼠：按住移動就拖；手機：按住 0.35 秒再拖，才不會擋到捲動）
    let st = null;
    const under = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest(".pm-chip"); };
    box.addEventListener("pointerdown", (e) => {
      const c = e.target.closest(".pm-chip"); if (!c || (e.button && e.button !== 0)) return;
      st = { c, x: e.clientX, y: e.clientY, drag: false, touch: e.pointerType !== "mouse", moved: false };
      if (st.touch) st.timer = setTimeout(() => { if (st && !st.moved) { st.drag = true; c.classList.add("drag"); if (navigator.vibrate) navigator.vibrate(15); } }, 350);
    });
    const move = (x, y) => {
      if (!st) return;
      if (!st.drag) {
        if (Math.abs(x - st.x) + Math.abs(y - st.y) > 8) { st.moved = true; if (st.touch) { clearTimeout(st.timer); st = null; return; } st.drag = true; st.c.classList.add("drag"); }
        else return;
      }
      const t = under(x, y);
      if (!t || t === st.c) return;
      const r = t.getBoundingClientRect();
      box.insertBefore(st.c, x < r.left + r.width / 2 ? t : t.nextElementSibling);
    };
    box.addEventListener("pointermove", (e) => { if (st && !st.touch) move(e.clientX, e.clientY); });
    box.addEventListener("touchmove", (e) => {
      if (!st) return;
      const t = e.touches[0];
      if (st.drag) e.preventDefault();       // 拖曳中：不要捲動畫面
      move(t.clientX, t.clientY);
    }, { passive: false });
    const up = (e) => {
      if (!st) return;
      clearTimeout(st.timer);
      const s0 = st; st = null;
      if (s0.drag) { s0.c.classList.remove("drag"); emit(); return; }
      if (e.type === "pointercancel") return;
      const sub = e.target && e.target.closest && e.target.closest(".pm-sub");
      if (ZF(s0.c.dataset.m)) {
        const pickS = (v) => { s0.c.dataset.m = v; s0.c.querySelectorAll(".pm-sub").forEach((x) => x.classList.toggle("sel", x.dataset.s === v)); };
        if (sub && s0.c.contains(sub)) { pickS(sub.dataset.s); s0.c.classList.add("on"); emit(); return; }   // 點「遊戲」或「一般」：切過去（會順便打勾）
        if (!s0.c.classList.contains("on")) pickS("snipe");   // 重新勾：預設遊戲
      }
      s0.c.classList.toggle("on");
      if (!cur().length) s0.c.classList.add("on");   // 至少要選一個
      emit();
    };
    box.addEventListener("pointerup", up);
    box.addEventListener("pointercancel", (e) => { if (st && st.drag) up(e); else if (st) { clearTimeout(st.timer); st = null; } });
    box.addEventListener("contextmenu", (e) => e.preventDefault());   // 手機長按不要跳出選單
  }
  // 收成一行（練習時）或展開
  function modesFold(host, fold = true) { if (host) { host.classList.toggle("fold", fold); if (host._sync) host._sync(); } }
  // 把一組的模式切成一段一段：連在一起的閃卡算一段一段（每個一輪），連在一起的測驗算一段
  function segments(list) {
    const out = [];
    // 一個練習模式＝一段＝上面關卡列的一顆按鈕（可以隨時跳到第 3、第 4 項）
    for (const m of list) out.push(isCard(m) ? { card: m } : { quiz: [m] });
    return out;
  }

  function summary(P) {
    P.onKey = null;
    const wrong = [...P.wrong];
    const acts = (typeof P.actions === "function" ? P.actions() : P.actions || []).slice();
    if (wrong.length) acts.splice(1, 0, { key: "retry", label: `再練一次錯的字（${wrong.length}）` });
    // 結算（和單字王一樣）：星等、每個字對錯；P.result 可以給整組的統計、今天的字數、金幣和天機寶鼎（冒險版）
    const ext = (P.result && P.result(P)) || {};
    if (ext.mini) {   // SKP1_20261227 這一組前面的步驟還沒做完：不出結算和獎勵，只說還差哪一步＋接著練
      P.box.innerHTML = `<div class="pr pr-mini"><div class="pr-big">還差一步</div><div style="font-size:18px;margin:6px 0">${esc(ext.mini.t)}</div><div class="pr-hint">${esc(ext.mini.s || "")}</div><div class="pr-actions pr-act1"><button data-k="next" class="primary">${esc(ext.mini.b)}</button><button data-k="stop">${esc(ext.mini.x || "回列表")}</button></div></div>`;
      return new Promise((res) => { P.box.querySelectorAll(".pr-actions button").forEach((b) => (b.onclick = () => { stop(); res(b.dataset.k); })); });
    }
    const right = ext.total != null ? ext.right : P.right, total = ext.total != null ? ext.total : P.total;
    const bad = ext.bad || new Set(wrong.map((w) => w.w));
    const stars = !total ? 0 : right === total ? 3 : right >= total * 0.7 ? 2 : 1;
    const skip = ext.skip != null ? ext.skip : P.skipN || 0;   // 跳過沒答的題，照錯題算（2026-12-23：0 題作答不能寫「全部答對」）
    const all = (ext.words || P.words || []);
    if (ext.noAuto) acts.forEach((a) => (a.auto = false));   // 有天機寶鼎可以拉：不要自動跳走
    const rq = ext.rq && (ext.rsm || !total) ? ext.rq : 0;   // 中途離開再回來、只剩錯題重練（2026-12-23）
    P.box.innerHTML = `<div class="pr">${total ? `<div class="pr-stars">${"⭐".repeat(stars)}${"☆".repeat(3 - stars)}</div>` : ""}<div class="pr-big">${rq ? (ext.marked ? "錯題重練完成，這一組背完了" : "錯題重練完成") : !total || bad.size ? "練習完成" : "全部答對 🎉"}</div>
      <div>${total ? `一次就對 <b>${right}</b> / ${total} 題（${Math.round(right / total * 100)}%）${skip ? `（跳過 ${skip} 題，算答錯）` : ""}${rq ? `，這次錯題重練答了 <b>${rq}</b> 題` : ""}${bad.size ? "，有錯的字之後會再出現。" : ""}` : rq ? `這次錯題重練答了 <b>${rq}</b> 題` : "這次沒有要作答的題目"}</div>
      <div class="pr-actions pr-act1">${acts.map((a, i) => `<button data-i="${i}" class="${a.primary ? "primary" : ""}" ${a.disabled ? "disabled" : ""}>${esc(a.label)}</button>`).join("")}</div>
      ${ext.html || ""}
      <div class="pr-res">${all.map((w) => `<div><span class="${bad.has(w.w) ? "pr-x" : "pr-o"}">${bad.has(w.w) ? "✗" : "✓"}</span><b>${rb(w)}</b><span class="pr-hint">${esc(zh1(w.zh))}</span></div>`).join("")}</div>
      ${ext.today ? `<div class="pr-hint">${esc(ext.today)}</div>` : ""}</div>`;
    return new Promise((res) => {
      let cd = null;
      const btns = [...P.box.querySelectorAll(".pr-actions button")];
      if (ext.bind) ext.bind(P.box, () => clearInterval(cd));
      const done = async (a) => {
        clearInterval(cd);
        if (a.key === "retry") { const r = await run({ ...P, words: wrong, finished: true }); return res(r); }
        stop(); res(a.key);
      };
      btns.forEach((b) => (b.onclick = () => done(acts[+b.dataset.i])));
      const ai = acts.findIndex((a) => a.auto && !a.disabled);
      if (ai >= 0) {   // 1 秒後自動接下一組（按任何按鈕就停）
        let left = acts[ai].fast ? 2 : Math.max(acts[ai].wait || 1, bad.size ? 5 : 0); const b = btns[ai], label = acts[ai].label;   // wait：補充包停久一點，看得到這組的獎勵
        const tick = () => { b.textContent = `${b.dataset.label || label}（${left} 秒後自動開始）`; };
        tick();
        cd = setInterval(() => { if (!alive(P)) return clearInterval(cd); if (document.getElementById("rlUp") || document.getElementById("rpBox")) return;   /* RPB1_20261227 意見箱開著：倒數先停 */   /* 突破境界的恭喜畫面開著：先等它關掉 */ left--; if (left <= 0) done(acts[ai]); else tick(); }, 1000);
      }
    });
  }

  function stop() { if (cur) { cur.closed = true; cur = null; } }
  // RVA7_20270102 疊在上面另外練一輪（大丹爐總複習的錯題）：後面那頁練到一半的題目留著，這輪結束再接回去。回傳 { done, end }
  function sub(opts) {
    const old = cur; cur = null; let fin = false, res; const done = new Promise((r) => { res = r; }), p = run(opts), P = cur;
    const end = (v) => { if (fin) return; fin = true; P.qtok = (P.qtok || 0) + 1; P.closed = true; if (cur === P || !cur) cur = old; res(v); };
    p.then(end, () => end("stop")); return { done, end: () => end("stop") };
  }
  // keys while practising (A E I O U / letters / 1–4); returns true when it used the key
  function key(e) {
    if (!cur || !cur.onKey) return false;
    if (e.target && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable)) return false;   // RPK1_20261227 在意見箱等多行框打字時，不要當成答題
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (/^[a-z1-4äöüß]$/i.test(e.key)) { cur.onKey(e.key, e); e.preventDefault(); return true; }
    return false;
  }
  document.addEventListener("keydown", (e) => { key(e); });
  // SPC1_20261227 使用者「填空的時候 空白鍵可以是提示嗎」：作答中按空白鍵＝按「💡 提示／暗示」那顆（規則完全一樣）；按住不放只算一次，頁面不跟著捲
  let spHeld = false;
  const isSp = (e) => e.key === " " || e.key === "Spacebar";
  const covered = () => {   // 上面蓋著整頁的視窗：不算在作答
    for (let x = document.elementFromPoint(innerWidth / 2, innerHeight / 2); x && x !== document.body && x !== document.documentElement; x = x.parentElement) {
      if (getComputedStyle(x).position !== "fixed" || x.contains(cur.box)) continue;
      const r = x.getBoundingClientRect(); if (r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.85) return true;
    }
    return false;
  };
  document.addEventListener("keydown", (e) => {
    if (!isSp(e) || e.defaultPrevented) return;
    if (e.repeat) { if (spHeld) e.preventDefault(); return; }
    spHeld = false;
    const P = cur, t = e.target;
    if (!P || !P.box || !P.onKey || !P.hint || P.paused || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;   // 意見箱等輸入框：照常打空白
    if (t && t.matches && t.matches("button:focus-visible, a:focus-visible, [role=button]:focus-visible")) return;   // 用 Tab 選到別的按鈕：照原本的
    const b = P.box.querySelector(".pr-hnt"); if (!b || b.disabled || !b.getClientRects().length || covered()) return;
    if (P.locked) { if (!t || t === document.body) { e.preventDefault(); spHeld = true; } return; }   // 剛答完、還在念：不提示，只擋住捲頁
    e.preventDefault(); spHeld = true; b.click();
  });
  document.addEventListener("keyup", (e) => { if (isSp(e) && spHeld) { spHeld = false; e.preventDefault(); } });   // 剛點過的按鈕不要又被空白鍵按一次
  // 打字時還在中文輸入法：提醒先切換成英文（和單字王一樣）
  document.addEventListener("keydown", (e) => {
    if (!cur || !cur.box || !(e.isComposing || e.key === "Process")) return;
    if (e.target && e.target.closest && !cur.box.contains(e.target) && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    const h = cur.box.querySelector(".pr-q .pr-hint"); if (h) h.innerHTML = `<span class="pr-ime">請先切換成英文輸入（按 Shift 或 Ctrl+空白鍵）</span>`;
  }, true);

  // 音節：把長單字切成音節（和單字王一樣的規則），字卡上用兩種顏色交替標出，例：im·peach·ment
  const BLENDS = new Set(["bl", "br", "cl", "cr", "dr", "fl", "fr", "gl", "gr", "pl", "pr", "sl", "sw", "tr", "tw", "wr", "ch", "sh", "th", "ph", "wh", "kn"]);
  function syllabify(s) {
    const low = s.toLowerCase();
    if (low.length < 7) return [s];
    const isV = (i) => {
      const c = low[i];
      if ("aeiou".includes(c)) return !(c === "u" && low[i - 1] === "q");
      if (c === "y") return i > 0 && !"aeiou".includes(low[i - 1]);
      return false;
    };
    const groups = [];
    for (let i = 0; i < low.length;) {
      if (isV(i)) { let j = i; while (j < low.length && isV(j)) j++; groups.push([i, j]); i = j; } else i++;
    }
    if (groups.length > 1) {   // 字尾不發音的 e（但保留 -ble、-tle 這類音節）
      const g = groups[groups.length - 1], n = low.length;
      if (g[0] === n - 1 && low[n - 1] === "e" && !(low[n - 2] === "l" && !isV(n - 3))) groups.pop();
    }
    const cuts = [];
    for (let k = 0; k < groups.length - 1; k++) {
      const a = groups[k][1], b = groups[k + 1][0], n = b - a;
      let cut;
      if (n <= 1) cut = a;
      else if (BLENDS.has(low.slice(b - 2, b))) cut = b - 2;
      else cut = b - 1;
      if (n >= 2 && low.slice(a, a + 2) === "ck") cut = a + 2;
      if (n >= 2 && low.slice(a, a + 2) === "ng" && n > 2) cut = a + 2;
      cuts.push(cut);
    }
    const parts = []; let prev = 0;
    for (const c of cuts) if (c > prev && c < low.length) { parts.push(s.slice(prev, c)); prev = c; }
    parts.push(s.slice(prev));
    const out = [];
    for (const p of parts) {
      if (out.length && (p.length < 2 || out[out.length - 1].length < 2)) out[out.length - 1] += p; else out.push(p);
    }
    return out;
  }
  // 字卡上的單字：音節兩色交替（片語每個字各自切）
  function sylHtml(word) {
    let k = 0;
    return String(word || "").split(/([^A-Za-z]+)/).map((t) => {
      if (!/[A-Za-z]/.test(t)) return esc(t);
      return syllabify(t).map((sg) => `<span class="syl${k++ % 2}">${esc(sg)}</span>`).join("");
    }).join("");
  }
  if (!document.getElementById("sylCss")) {
    const st = document.createElement("style"); st.id = "sylCss";
    st.textContent = ".syl1 { color: var(--brand, #2f6fde); }";
    document.head.appendChild(st);
  }

  window.Practice = { MODES, SHORT, run, stop, modesUI, modesFold, segments, isCard, syllabify, sylHtml, clozeOf, chime, bigKeys, sub, /* RVA3_20270102 總複習的填空拼字用 */ get active() { return !!cur; } };
})();
