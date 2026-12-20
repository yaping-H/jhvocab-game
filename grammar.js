// 文法・修練御字術（2026-12-20 使用者：上排「說明」換成「文法」；每個文法點是一招，練熟一招御字術升一層）
// 樣品：七上 4 招。例句盡量用小說（康軒七上）的句子。三個網站共用這個檔案（cnnread.js 按「文法」時才載入）
window.Gram = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MOVES = [
    { id: 'g7a_be', name: '是非訣', sub: 'be 動詞的否定句、Yes/No 問句、Who…?', 
      rule: ['否定：am / is / are 後面加 <b>not</b>。is not＝<b>isn\'t</b>，are not＝<b>aren\'t</b>（am not 不縮寫）。',
        '問句：把 am / is / are 搬到句子最前面，句尾加問號。<i>Is he tall?</i> → <i>Yes, he is.</i>／<i>No, he isn\'t.</i>',
        '問「是誰」：<b>Who is</b>…?（一個人）、<b>Who are</b>…?（兩個人以上）'],
      ex: [['Our family is not rich.', '我們家不有錢。', 1], ['Are you two in the same class with me?', '你們兩個跟我同班嗎？', 1], ['Is that really a problem?', '那真的是個問題嗎？', 1], ['Who is that man? He is Old Zhou.', '那個人是誰？他是老周。']],
      mc: [['Nana ___ in our class. She is in Class 3.', ['isn\'t', 'aren\'t', 'not', 'don\'t'], '主詞 Nana 是一個人，用 is，否定是 isn\'t。'],
        ['___ you a new student? — Yes, I am.', ['Are', 'Is', 'Am', 'Do'], '主詞是 you，be 動詞用 are；問句把 Are 放最前面。'],
        ['Is Kai tall? — No, he ___.', ['isn\'t', 'is', 'aren\'t', 'doesn\'t'], '用 Is 問，就用 is 回答；說「不是」是 No, he isn\'t.'],
        ['___ is that man? — He is my father.', ['Who', 'What', 'Where', 'How'], '回答的是「誰」（我爸爸），所以問 Who。'],
        ['Hu and Nana ___ at home.', ['aren\'t', 'isn\'t', 'am not', 'not'], 'Hu and Nana 是兩個人，用 are，否定是 aren\'t。']],
      order: ['Are you two in the same class?', 'Our family is not rich.', 'Is that really a problem?'],
      fix: [['He are not my brother.', 1, 'is', 'He 是一個人，be 動詞用 is。'], ['Is they your friends?', 0, 'Are', 'they 是兩個人以上，用 Are。'], ['I amn\'t a teacher.', 1, 'am not', 'am not 不能縮寫成 amn\'t。']] },
    { id: 'g7a_imp', name: '號令訣', sub: '祈使句、Please、Don\'t、Let\'s', 
      rule: ['叫別人做事：直接用<b>動詞原形</b>開頭，不用主詞。<i>Open the door.</i>',
        '客氣一點：前面或後面加 <b>please</b>。<i>Please sit down.</i>',
        '叫別人不要做：<b>Don\'t＋動詞原形</b>。形容詞前面要有 be：<i>Don\'t be late.</i>',
        '邀大家一起做：<b>Let\'s＋動詞原形</b>；一起不要做：<b>Let\'s not</b>＋動詞原形。'],
      ex: [['Don\'t listen to them.', '別聽他們的。', 2], ['Let\'s eat lunch together.', '我們一起吃午餐吧。', 3], ['Please be quiet.', '請安靜。', 4], ['Don\'t be late this time.', '這次不要遲到。', 4]],
      mc: [['___ quiet, please.', ['Be', 'Is', 'Are', 'Being'], 'quiet 是形容詞，祈使句用 be 的原形 Be 開頭。'],
        ['___ eat it for fun.', ['Don\'t', 'Doesn\'t', 'Not', 'Isn\'t'], '叫人不要做：Don\'t＋動詞原形。'],
        ['Let\'s ___ lunch together.', ['eat', 'eats', 'eating', 'to eat'], 'Let\'s 後面接動詞原形。'],
        ['Please ___ late.', ['don\'t be', 'not be', 'don\'t', 'isn\'t'], 'late 是形容詞，要說 don\'t be late。'],
        ['It\'s raining. Let\'s ___ out.', ['not go', 'don\'t go', 'no go', 'not goes'], 'Let\'s 的否定是 Let\'s not＋動詞原形。']],
      order: ['Let\'s eat lunch together.', 'Don\'t listen to them.', 'Please don\'t do that.'],
      fix: [['Let\'s goes home.', 1, 'go', 'Let\'s 後面接動詞原形 go。'], ['Please don\'t talks.', 2, 'talk', 'Don\'t 後面接動詞原形 talk。'], ['Don\'t late again.', 1, 'be late', 'late 是形容詞，前面要有 be：Don\'t be late.']] },
    { id: 'g7a_can', name: '能為訣', sub: '助動詞 can（肯定、否定、問句）', 
      rule: ['<b>can＋動詞原形</b>：不管主詞是誰，can 和後面的動詞都不加 s。<i>She can sing.</i>',
        '否定：<b>cannot</b>＝<b>can\'t</b>。<i>He can\'t swim.</i>',
        '問句：<b>Can</b>＋主詞＋動詞原形…? 回答 <i>Yes, I can.</i>／<i>No, I can\'t.</i>'],
      ex: [['You can just look.', '你只要看就好。', 4], ['The rabbit can\'t even stand up!', '那隻兔子連站都站不起來！', 3], ['Can you walk?', '你能走嗎？', 4], ['We can come back when the sun rises.', '太陽出來的時候我們可以再回來。', 5]],
      mc: [['Kai can ___ fast.', ['run', 'runs', 'running', 'to run'], 'can 後面接動詞原形。'],
        ['___ you walk? — No, I can\'t.', ['Can', 'Do', 'Are', 'Is'], '回答用 can\'t，問句就用 Can。'],
        ['Nana ___ lift the stone. It\'s too big.', ['can\'t', 'don\'t', 'isn\'t', 'not can'], '「不能」是 can\'t，放在動詞原形前面。'],
        ['Can he swim? — Yes, he ___.', ['can', 'does', 'is', 'swims'], '用 Can 問，就用 can 回答。'],
        ['My sister ___ English very well.', ['can speak', 'cans speak', 'can speaks', 'can to speak'], 'can 不加 s，後面的動詞也用原形。']],
      order: ['Can you walk?', 'We can come back when the sun rises.', 'The rabbit can\'t stand up.'],
      fix: [['She cans sing.', 1, 'can', 'can 不管主詞是誰都不加 s。'], ['He can goes home.', 2, 'go', 'can 後面接動詞原形 go。'], ['Can you to help me?', 2, '（拿掉 to）', 'can 後面直接接動詞原形，不加 to：Can you help me?']] },
    { id: 'g7a_ing', name: '此刻訣', sub: '現在進行式 be＋V-ing', 
      rule: ['「正在做」：<b>am / is / are＋V-ing</b>。<i>I am reading.</i>',
        '加 ing：一般直接加（read → reading）；字尾不發音的 e 去掉再加（come → coming）；短母音＋一個子音，字尾重複再加（run → running、sit → sitting）。',
        '否定：be 後面加 not；問句：be 放最前面。<i>What are you doing?</i>'],
      ex: [['I\'m listening to my head.', '我在聽自己腦袋裡的聲音。', 4], ['Something bad is coming.', '有不好的事要來了。', 6], ['What are you doing?', '你在做什麼？'], ['Nana is running around the stone.', '娜娜正繞著石頭跑。']],
      mc: [['Look! Kai ___ up the mountain.', ['is running', 'runs', 'is runing', 'running'], '正在做用 is＋V-ing；run 要重複 n：running。'],
        ['What ___ you doing?', ['are', 'is', 'do', 'does'], '主詞 you 用 are：What are you doing?'],
        ['They ___ playing now. They are sleeping.', ['aren\'t', 'don\'t', 'isn\'t', 'not'], '進行式的否定是在 be 後面加 not：aren\'t。'],
        ['Hu is ___ on the chair.', ['sitting', 'siting', 'sits', 'sit'], 'sit 是短母音＋一個子音，要重複 t：sitting。'],
        ['My father ___ a big cake now.', ['is making', 'is makeing', 'making', 'make'], 'make 去 e 加 ing：making，前面要有 is。']],
      order: ['What are you doing?', 'Something bad is coming.', 'The girl is crying.'],
      fix: [['She is make a cake.', 2, 'making', '進行式要用 V-ing：making。'], ['They is reading now.', 1, 'are', 'They 用 are。'], ['I am siting here.', 2, 'sitting', 'sit 要重複 t：sitting。']] }
  ];
  // 課程順序（2026-12-20 使用者「照課程順序排，先選版本，再照那個版本的冊、課順序」；對照表＝國中英文文法總表）
  // h＝翰林、k＝康軒：[年級, 學期 0 上 1 下, 課（Starter／Get Ready＝0）]；null＝那個版本沒有單獨教；id＝已經做好的招式
  const LIST = [
    { t: '人稱代名詞主格／所有格、be 動詞 am/is/are', h: [7, 0, 0], k: [7, 0, 0] },
    { t: 'be 動詞的否定句、Yes/No 問句、Who…?', h: [7, 0, 1], k: [7, 0, 1], id: 'g7a_be' },
    { t: '形容詞描述人事物、形容詞＋名詞', h: [7, 0, 1], k: [7, 0, 1] },
    { t: 'What is/are…?、this/that/these/those', h: [7, 0, 2], k: [7, 0, 2] },
    { t: '名詞單數變複數、a/an', h: [7, 0, 2], k: [7, 0, 2] },
    { t: 'Where is/are…? 與地方介系詞', h: [7, 0, 2], k: [7, 0, 3] },
    { t: '祈使句、please、Let\'s (not)…', h: [7, 0, 3], k: [7, 0, 3], id: 'g7a_imp' },
    { t: '助動詞 can（肯定、否定、問句）', h: [7, 0, 3], k: [7, 0, 4], id: 'g7a_can' },
    { t: '人稱代名詞受格 me/him/them…', h: [7, 0, 3], k: null },
    { t: '現在進行式 be＋V-ing', h: [7, 0, 4], k: [7, 0, 5], id: 'g7a_ing' },
    { t: 'What time…? / What day…?', h: [7, 0, 4], k: [7, 0, 5] },
    { t: '日期、序數、When…?、in/on＋月份日期', h: [7, 0, 5], k: [7, 1, 3] },
    { t: 'There is/are（肯定、否定、問句）', h: [7, 0, 6], k: [7, 0, 6] }
  ];
  const VERS = { k: '康軒', h: '翰林' };
  const lesName = (v, a) => `${a[0]}${'上下'[a[1]]} ${a[2] ? (v === 'h' ? 'U' : 'L') + a[2] : v === 'h' ? 'Starter' : 'Get Ready'}`;
  const DAY = 864e5, today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const GAP = [1, 3, 7, 15, 30];   // 練熟以後隔幾天複習
  let O = null, root = null;
  const st = () => { const g = O.get() || {}; g.m = g.m || {}; return g; };
  const lvl = () => Object.values(st().m).filter(x => x.ok).length;
  const due = m => m && m.ok && m.next && today() >= m.next;
  const say = t => { try { if (O.say) O.say(t); } catch (e) { /* */ } };
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function css() {
    if (document.getElementById('gramCss')) return;
    const s = document.createElement('style'); s.id = 'gramCss';
    s.textContent = `.gr-h{margin:4px 0 0;font-size:1.25em}.gr-yu{background:linear-gradient(90deg,#fff6d6,#fff);border:1px solid #f2c94c;border-radius:12px;padding:10px 12px}
.gr-mv{display:flex;gap:10px;align-items:center;text-align:left;width:100%;padding:12px;border-radius:12px;border:1px solid #d8dee9;background:#fff;cursor:pointer;font:inherit;color:inherit}
.gr-mv b{font-size:1.1em}.gr-mv .gr-ic{font-size:28px}.gr-tag{font-size:.75em;border-radius:8px;padding:1px 6px;margin-left:6px;white-space:nowrap}
.gr-ok{background:#e3f7e8;color:#1b7a36}.gr-due{background:#fff0d6;color:#9a5b00}.gr-new{background:#eef2ff;color:#3446a8}
.gr-rule li{margin:4px 0}.gr-ex{display:flex;gap:8px;align-items:flex-start;padding:6px 0;border-bottom:1px dashed #e3e7ee}.gr-ex:last-child{border:0}
.gr-say{border:0;background:none;font-size:18px;cursor:pointer;padding:0 2px}.gr-q{font-size:1.15em;font-weight:600;margin:6px 0 10px}
.gr-opts{display:grid;gap:8px}.gr-opts button{text-align:left}.gr-opts .right{background:#d9f5e0!important;border-color:#2f9e55!important}.gr-opts .wrong{background:#fde2e2!important;border-color:#d64545!important}
.gr-chips{display:flex;flex-wrap:wrap;gap:6px;min-height:42px;padding:6px;border-radius:10px;border:1px dashed #c8d0dc}
.gr-chip{padding:6px 10px;border-radius:9px;border:1px solid #c8d0dc;background:#fff;font:inherit;font-size:1.05em;cursor:pointer}
.gr-chip.used{opacity:.25;pointer-events:none}.gr-ans .gr-chip{background:#eef2ff}.gr-fix .gr-chip.bad{background:#fde2e2;border-color:#d64545;text-decoration:line-through}
.gr-les{font-weight:700;margin:6px 0 -2px;color:#3446a8}.gr-off{opacity:.55;cursor:default}.gr-ver{display:flex;gap:8px;align-items:center}.gr-ver .btn{padding:6px 16px}
.gr-why{margin-top:10px;padding:8px 10px;border-radius:10px;background:#f4f6fa}.gr-bar{height:6px;border-radius:3px;background:#e6e9ef;overflow:hidden}.gr-bar i{display:block;height:100%;background:#f2c94c}`;
    document.head.appendChild(s);
  }
  function home() {
    const g = st(), L = lvl(), v = g.ver || 'k';
    const rows = LIST.filter(x => x[v]).sort((a, b) => a[v][0] - b[v][0] || a[v][1] - b[v][1] || a[v][2] - b[v][2] || LIST.indexOf(a) - LIST.indexOf(b));
    let last = '', html = '';
    for (const x of rows) {
      const ln = lesName(v, x[v]); if (ln !== last) { html += `<div class="gr-les">${ln}</div>`; last = ln; }
      const i = x.id ? MOVES.findIndex(m => m.id === x.id) : -1;
      if (i < 0) { html += `<div class="gr-mv gr-off"><span class="gr-ic">🔒</span><span><span class="small">${esc(x.t)}</span><br><span class="muted small">招式準備中</span></span></div>`; continue; }
      const m = MOVES[i], r = g.m[m.id];
      const tag = due(r) ? '<span class="gr-tag gr-due">該複習了</span>' : r && r.ok ? '<span class="gr-tag gr-ok">✓ 練熟</span>' : r ? `<span class="gr-tag gr-new">最好 ${r.best}/8</span>` : '<span class="gr-tag gr-new">新招式</span>';
      html += `<button class="gr-mv" data-i="${i}"><span class="gr-ic">${['🗣️', '📯', '💪', '⏳'][i]}</span><span><b>${m.name}</b>${tag}<br><span class="small">${esc(m.sub)}</span></span></button>`;
    }
    root.innerHTML = `<h3 class="gr-h">📜 文法・修練御字術</h3>
      <div class="gr-yu small">每個文法點是一招。看懂招式、練到幾乎全對，就算<b>練熟</b>；每練熟一招，<b>御字術</b>升一層（效果之後開放）。練熟的招式隔幾天會提醒你複習。<br>現在：<b>御字術第 ${L} 層</b>（已練熟 ${L} 招）</div>
      <div class="gr-ver"><span class="small muted">課本版本：</span>${Object.entries(VERS).map(([k, n]) => `<button class="btn ${k === v ? 'primary' : ''}" data-v="${k}">${n}</button>`).join('')}</div>
      <div class="stack" style="gap:8px">${html}</div>
      <p class="muted small" style="margin:0">這是樣品：先放七上，照${VERS[v]}的課次排；🔒 的招式之後一課一課開放。</p>`;
    root.querySelectorAll('.gr-mv[data-i]').forEach(b => (b.onclick = () => learn(MOVES[+b.dataset.i])));
    root.querySelectorAll('.gr-ver [data-v]').forEach(b => (b.onclick = () => { const g2 = st(); g2.ver = b.dataset.v; O.set(g2); home(); }));
  }
  function learn(m) {
    root.innerHTML = `<button class="btn" id="grBack">← 招式列表</button>
      <h3 class="gr-h">${m.name}<span class="muted small" style="font-weight:400">　${esc(m.sub)}</span></h3>
      <div class="card"><b>📖 看招式</b><ul class="gr-rule">${m.rule.map(r => `<li>${r}</li>`).join('')}</ul></div>
      <div class="card"><b>🔊 例句</b>${m.ex.map((e, i) => `<div class="gr-ex"><button class="gr-say" data-i="${i}" aria-label="念出來">🔊</button><div><div>${esc(e[0])}</div><div class="muted small">${esc(e[1])}${e[2] ? `　<span class="gr-tag gr-new">小說第 ${e[2]} 章</span>` : ''}</div></div></div>`).join('')}</div>
      <button class="btn primary big" id="grGo">⚔️ 開始練這一招（8 題）</button>`;
    root.querySelector('#grBack').onclick = home;
    root.querySelectorAll('.gr-say').forEach(b => (b.onclick = () => say(m.ex[+b.dataset.i][0])));
    root.querySelector('#grGo').onclick = () => practice(m);
    window.scrollTo(0, 0);
  }
  function practice(m) {
    const qs = shuf([...shuf(m.mc).slice(0, 4).map(q => ({ t: 'mc', q })), ...shuf(m.order).slice(0, 2).map(q => ({ t: 'order', q })), ...shuf(m.fix).slice(0, 2).map(q => ({ t: 'fix', q }))]);
    let i = 0, ok = 0;
    const next = () => { if (i >= qs.length) return done(m, ok); const q = qs[i++]; draw(q); };
    const shell = (title, body) => { root.innerHTML = `<div class="gr-bar"><i style="width:${(i - 1) / qs.length * 100}%"></i></div><p class="muted small" style="margin:6px 0 0">${m.name}・第 ${i} / ${qs.length} 題・${title}</p>${body}<div id="grFb"></div>`; };
    const fb = (right, why, ans) => {
      if (right) ok++;
      root.querySelector('#grFb').innerHTML = `<div class="gr-why">${right ? '✅ 答對了！' : `❌ ${ans ? `正確是：<b>${esc(ans)}</b>` : '再看一次'}`}<br><span class="small">${esc(why)}</span></div><button class="btn primary big" id="grNext" style="margin-top:10px;width:100%">${i >= qs.length ? '看結果' : '下一題'}</button>`;
      root.querySelector('#grNext').onclick = next;
    };
    function draw(x) {
      if (x.t === 'mc') {
        const [q, opts, why] = x.q, sh = shuf(opts);
        shell('選選看', `<div class="gr-q">${esc(q).replace('___', '<u>　　　</u>')}</div><div class="gr-opts">${sh.map(o => `<button class="btn">${esc(o)}</button>`).join('')}</div>`);
        root.querySelectorAll('.gr-opts button').forEach(b => (b.onclick = () => {
          const right = b.textContent === opts[0];
          root.querySelectorAll('.gr-opts button').forEach(c => { c.disabled = true; if (c.textContent === opts[0]) c.classList.add('right'); });
          if (!right) b.classList.add('wrong');
          say(q.replace(/___/, opts[0]).replace(/ — /, '. '));
          fb(right, why);
        }));
      } else if (x.t === 'order') {
        const words = x.q.split(' '), sh = (() => { let s; do s = shuf(words); while (words.length > 2 && s.join(' ') === x.q); return s; })(), pick = [];
        shell('排句子', `<p class="small muted" style="margin:6px 0">照順序點字，排出正確的句子（點上面的字可以拿回來）</p><div class="gr-chips gr-ans" id="grAns"></div><div class="gr-chips" id="grPool" style="border:0;margin-top:8px">${sh.map((w, k) => `<button class="gr-chip" data-k="${k}">${esc(w)}</button>`).join('')}</div>`);
        const ans = root.querySelector('#grAns'), pool = root.querySelectorAll('#grPool .gr-chip');
        const redraw = () => { ans.innerHTML = pick.map((k, j) => `<button class="gr-chip" data-j="${j}">${esc(sh[k])}</button>`).join('');
          pool.forEach(b => b.classList.toggle('used', pick.includes(+b.dataset.k)));
          ans.querySelectorAll('.gr-chip').forEach(b => (b.onclick = () => { pick.splice(+b.dataset.j, 1); redraw(); }));
          if (pick.length === words.length) { const s = pick.map(k => sh[k]).join(' '), right = s === x.q;
            pool.forEach(b => (b.disabled = true)); ans.querySelectorAll('.gr-chip').forEach(b => (b.disabled = true)); say(x.q);
            fb(right, right ? '順序完全正確。' : '注意字的順序：' + (/\?$/.test(x.q) ? '問句的 be 動詞／助動詞放最前面。' : '主詞＋動詞＋其他。'), right ? '' : x.q); } };
        pool.forEach(b => (b.onclick = () => { pick.push(+b.dataset.k); redraw(); }));
        redraw();
      } else {
        const [s, bad, cor, why] = x.q, ws = s.split(' ');
        shell('抓錯字', `<p class="small muted" style="margin:6px 0">這句有一個地方錯了，點出錯的那個字</p><div class="gr-chips gr-fix" style="border:0">${ws.map((w, k) => `<button class="gr-chip" data-k="${k}">${esc(w)}</button>`).join('')}</div>`);
        root.querySelectorAll('.gr-fix .gr-chip').forEach(b => (b.onclick = () => {
          const right = +b.dataset.k === bad;
          root.querySelectorAll('.gr-fix .gr-chip').forEach(c => { c.disabled = true; if (+c.dataset.k === bad) c.classList.add('bad'); });
          const fixed = cor.startsWith('（') ? ws.filter((_, k) => k !== bad).join(' ') : ws.map((w, k) => (k === bad ? cor + (/[.?!]$/.test(w) ? w.slice(-1) : '') : w)).join(' ');
          say(fixed); fb(right, why, `${ws[bad]} → ${cor}（${fixed}）`);
          if (right) root.querySelector('.gr-why').insertAdjacentHTML('afterbegin', `<b>${esc(fixed)}</b><br>`);
        }));
      }
    }
    next();
  }
  function done(m, ok) {
    const g = st(), r = g.m[m.id] = g.m[m.id] || { best: 0 }, was = !!r.ok, L0 = lvl();
    r.best = Math.max(r.best || 0, ok); r.last = today();
    const pass = ok >= 7;
    if (pass) { r.ok = 1; r.n = Math.min(GAP.length - 1, was ? (r.n || 0) + 1 : 0); r.next = today() + GAP[r.n] * DAY; }
    else if (was) { r.n = 0; r.next = today() + DAY; }   // 複習沒過：明天再複習一次（練熟不會被拿掉）
    O.set(g);
    const L = lvl();
    root.innerHTML = `<div class="card" style="text-align:center"><div style="font-size:48px">${pass ? '🎉' : '💪'}</div>
      <h3 class="gr-h">${m.name}：答對 ${ok} / 8</h3>
      <p>${pass ? (was ? `複習過關！下次 ${GAP[r.n]} 天後再複習。` : `練熟了！<b>御字術升到第 ${L} 層</b>。`) : `要答對 7 題才算練熟，再練一次吧！`}</p>
      <div class="stack" style="gap:8px"><button class="btn primary big" id="grAgain">${pass ? '再練一次' : '再練一次'}</button><button class="btn" id="grHome">回招式列表</button></div></div>`;
    root.querySelector('#grAgain').onclick = () => practice(m);
    root.querySelector('#grHome').onclick = home;
    if (pass && !was && L > L0 && O.levelUp) O.levelUp(L);
  }
  return { MOVES, level: lvl, render(el, opts) { O = opts; root = el; css(); home(); } };
})();
