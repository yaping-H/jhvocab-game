// 文法・修練御字術（2026-12-20 使用者：上排「說明」換成「文法」；每個文法點是一招，練熟一招御字術升一層）
// 樣品：七上 4 招（每招 4～6 式）。例句盡量用小說（康軒七上）的句子。三個網站共用這個檔案（cnnread.js 按「文法」時才載入）
window.Gram = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* 2026-12-20 使用者「是非訣要盡量分細一點練」：一招拆成好幾「式」，每式一張大卡片（念給他聽）→ 練 3 題 → 下一式；全部練完再一輪總複習（每式留 1 題沒練過的）
     題目格式：['mc', 題目（___ 是空格）, [正解, 錯1, 錯2, 錯3], 說明]｜['order', 句子, 說明]｜['fix', 句子, 錯字位置, 改成, 說明]
     例句第三格＝小說第幾章（康軒七上） */
  const MOVES = [
    { id: 'g7a_be', name: '是非訣', sub: 'be 動詞的否定句、Yes/No 問句、Who…?', forms: [
      { n: '主詞配 be 動詞', p: 'I 配 <b>am</b>；you、we、they 和兩個人以上配 <b>are</b>；he、she、it 和一個人、一樣東西配 <b>is</b>。',
        ex: [['You are a nice boy.', '你是個好孩子。', 1], ['Hu and Nana are my friends.', '阿虎和娜娜是我的朋友。'], ['I am Kai.', '我是阿凱。']],
        q: [['mc', 'Nana ___ fast.', ['is', 'am', 'are', 'be'], 'Nana 是一個人，用 is。'], ['mc', 'Hu and Nana ___ my friends.', ['are', 'is', 'am', 'be'], '兩個人以上用 are。'], ['fix', 'I is a student.', 1, 'am', 'I 一定配 am。']],
        r: ['mc', 'You ___ a nice boy.', ['are', 'is', 'am', 'be'], 'you 配 are。'] },
      { n: '否定：be 後面加 not', p: '說「不是」：在 am / is / are <b>後面</b>加 <b>not</b>。not 不能放在 be 前面。',
        ex: [['Our family is not rich.', '我們家不有錢。', 1], ['I am not a teacher.', '我不是老師。']],
        q: [['order', 'Our family is not rich.', 'not 放在 is 的後面。'], ['mc', 'Kai ___ tall. He is short.', ['is not', 'not is', 'does not', 'am not'], 'Kai 用 is，否定是 is not。'], ['fix', 'He are not my brother.', 1, 'is', 'He 是一個人，用 is。']],
        r: ['mc', 'I ___ a teacher.', ['am not', 'is not', 'are not', 'not am'], 'I 配 am，否定是 am not。'] },
      { n: '縮寫 isn\'t、aren\'t', p: 'is not ＝ <b>isn\'t</b>，are not ＝ <b>aren\'t</b>。<br>⚠️ am not <b>不能</b>縮寫成 amn\'t，只能寫 I\'m not。',
        ex: [['Hu isn\'t here.', '阿虎不在這裡。'], ['They aren\'t at home.', '他們不在家。'], ['I\'m not sad.', '我不難過。']],
        q: [['mc', 'Hu and Nana ___ at home.', ['aren\'t', 'isn\'t', 'am not', 'not'], '兩個人用 are，否定 aren\'t。'], ['mc', 'It ___ a big problem.', ['isn\'t', 'aren\'t', 'amn\'t', 'not'], 'It 用 is，否定 isn\'t。'], ['fix', 'I amn\'t sad.', 1, 'am not', 'am not 不能縮寫成 amn\'t。']],
        r: ['mc', 'The stones ___ heavy.', ['aren\'t', 'isn\'t', 'amn\'t', 'don\'t'], 'The stones 是複數，用 aren\'t。'] },
      { n: 'Yes/No 問句：be 搬到最前面', p: '問「是不是」：把 am / is / are <b>搬到句子最前面</b>，句尾加問號。<br>He is tall. → <b>Is</b> he tall?',
        ex: [['Are you two in the same class with me?', '你們兩個跟我同班嗎？', 1], ['Is that really a problem?', '那真的是個問題嗎？', 1]],
        q: [['order', 'Is that really a problem?', '問句的 Is 放最前面。'], ['mc', '___ you a new student?', ['Are', 'Is', 'Am', 'Do'], 'you 配 are，問句 Are 放最前面。'], ['fix', 'Is they your friends?', 0, 'Are', 'they 配 are。']],
        r: ['order', 'Are you two in the same class?', 'Are 放最前面。'] },
      { n: '簡答：Yes, he is. / No, he isn\'t.', p: '用什麼問就用什麼答：<b>Is</b> he…? → Yes, he <b>is</b>. / No, he <b>isn\'t</b>.<br>⚠️ 說 Yes 的時候<b>不縮寫</b>：Yes, they are.（不說 Yes, they\'re.）',
        ex: [['Is Kai tall? No, he isn\'t.', '阿凱高嗎？不，他不高。'], ['Are you Nana? Yes, I am.', '你是娜娜嗎？是，我是。']],
        q: [['mc', 'Is Kai tall? — No, he ___.', ['isn\'t', 'is', 'aren\'t', 'doesn\'t'], '用 Is 問，No 就答 isn\'t。'], ['mc', 'Are you Nana? — Yes, I ___.', ['am', 'are', 'is', '\'m'], '問 you，回答用 I am；Yes 不縮寫。'], ['mc', 'Are they friends? — Yes, ___.', ['they are', 'they\'re', 'he is', 'we are'], 'Yes 的簡答不縮寫：Yes, they are.']],
        r: ['mc', 'Is it a cat? — No, it ___.', ['isn\'t', 'is', 'aren\'t', 'doesn\'t'], 'No, it isn\'t.'] },
      { n: '問「是誰」：Who', p: '不知道是誰：<b>Who is</b> …?（一個人）、<b>Who are</b> …?（兩個人以上）。回答用 He is… / They are…',
        ex: [['Who is that man? He is Old Zhou.', '那個人是誰？他是老周。'], ['Who are they? They are Hu and Nana.', '他們是誰？他們是阿虎和娜娜。']],
        q: [['mc', '___ is that man? — He is my father.', ['Who', 'What', 'Where', 'How'], '回答的是「誰」，所以問 Who。'], ['mc', 'Who ___ they?', ['are', 'is', 'am', 'do'], 'they 配 are。'], ['order', 'Who is that boy?', 'Who＋is＋人？']],
        r: ['mc', 'Who ___ she? — She is Nana.', ['is', 'are', 'am', 'does'], 'she 配 is。'] }] },
    { id: 'g7a_imp', name: '號令訣', sub: '祈使句、Please、Don\'t、Let\'s', forms: [
      { n: '動詞原形開頭', p: '叫別人做事：不用主詞，直接用<b>動詞原形</b>開頭。',
        ex: [['Eat this.', '吃下去。', 4], ['Open the door.', '打開門。'], ['Look at the stone.', '看那顆石頭。']],
        q: [['mc', '___ the door, Kai.', ['Open', 'Opens', 'Opening', 'To open'], '祈使句用動詞原形開頭。'], ['fix', 'Sits down, please.', 0, 'Sit', '動詞原形 Sit。'], ['order', 'Look at the stone.', '動詞 Look 放最前面。']],
        r: ['mc', '___ this, please.', ['Eat', 'Eats', 'Eating', 'Ate'], '動詞原形 Eat。'] },
      { n: '客氣一點：please', p: '加 <b>please</b> 比較客氣，放句首或句尾都可以（放句尾前面加逗號）。形容詞前面要有 <b>be</b>：Please <b>be</b> quiet.',
        ex: [['Please be quiet.', '請安靜。', 4], ['Sit down, please.', '請坐。']],
        q: [['mc', '___ quiet, please.', ['Be', 'Is', 'Are', 'Being'], 'quiet 是形容詞，用 be 的原形 Be。'], ['order', 'Please be quiet.', 'Please＋be＋形容詞。'], ['mc', 'Please ___ me.', ['help', 'helps', 'helping', 'to help'], 'please 後面接動詞原形。']],
        r: ['fix', 'Please is quiet.', 1, 'be', '祈使句用原形 be。'] },
      { n: '叫人不要：Don\'t', p: '<b>Don\'t ＋ 動詞原形</b>。形容詞要加 be：Don\'t <b>be</b> late.',
        ex: [['Don\'t listen to them.', '別聽他們的。', 2], ['Don\'t be late this time.', '這次不要遲到。', 4]],
        q: [['mc', '___ eat it for fun.', ['Don\'t', 'Doesn\'t', 'Not', 'Isn\'t'], '叫人不要做：Don\'t。'], ['mc', 'Please ___ late.', ['don\'t be', 'not be', 'don\'t', 'isn\'t'], 'late 是形容詞：don\'t be late。'], ['fix', 'Don\'t talks.', 1, 'talk', 'Don\'t 後面接原形 talk。']],
        r: ['order', 'Don\'t listen to them.', 'Don\'t＋動詞原形。'] },
      { n: '一起做吧：Let\'s', p: '<b>Let\'s ＋ 動詞原形</b>：邀大家一起做。Let\'s ＝ Let us。',
        ex: [['Let\'s eat lunch together.', '我們一起吃午餐吧。', 3], ['Let\'s go home.', '我們回家吧。']],
        q: [['mc', 'Let\'s ___ lunch together.', ['eat', 'eats', 'eating', 'to eat'], 'Let\'s 後面接原形。'], ['order', 'Let\'s eat lunch together.', 'Let\'s＋動詞原形。'], ['fix', 'Let\'s goes home.', 1, 'go', '原形 go。']],
        r: ['mc', 'Let\'s ___ the stone.', ['lift', 'lifts', 'lifting', 'to lift'], 'Let\'s＋原形 lift。'] },
      { n: '一起不要：Let\'s not', p: '<b>Let\'s not ＋ 動詞原形</b>。⚠️ 不能說 Let\'s don\'t…',
        ex: [['Let\'s not fight.', '我們不要打架吧。'], ['It\'s raining. Let\'s not go out.', '在下雨，我們不要出去吧。']],
        q: [['mc', 'It\'s raining. Let\'s ___ out.', ['not go', 'don\'t go', 'no go', 'not goes'], 'Let\'s not＋原形。'], ['order', 'Let\'s not fight.', 'Let\'s not＋原形。'], ['fix', 'Let\'s don\'t run.', 1, 'not', '要說 Let\'s not run.']],
        r: ['mc', 'Let\'s ___ late.', ['not be', 'don\'t be', 'not', 'no be'], 'Let\'s not be late.'] }] },
    { id: 'g7a_can', name: '能為訣', sub: '助動詞 can（肯定、否定、問句）', forms: [
      { n: 'can＋動詞原形', p: '<b>can ＋ 動詞原形</b>：會、能、可以。不管主詞是誰，can 和後面的動詞<b>都不加 s</b>。',
        ex: [['I can buy a lot of meat with one hundred coins.', '一百個銅板我可以買很多肉。', 2], ['Nana can run fast.', '娜娜能跑得很快。']],
        q: [['mc', 'Kai can ___ fast.', ['run', 'runs', 'running', 'to run'], 'can 後面接原形。'], ['fix', 'She cans sing.', 1, 'can', 'can 不加 s。'], ['mc', 'My sister ___ English.', ['can speak', 'cans speak', 'can speaks', 'can to speak'], 'can＋原形，都不加 s。']],
        r: ['fix', 'He can goes home.', 2, 'go', 'can 後面接原形 go。'] },
      { n: '否定：can\'t', p: '不會、不能：<b>cannot ＝ can\'t</b>，後面一樣接動詞原形。',
        ex: [['The rabbit can\'t even stand up!', '那隻兔子連站都站不起來！', 3], ['He can\'t stay out here all night.', '他不能整晚待在外面。', 5]],
        q: [['mc', 'Nana ___ lift the stone.', ['can\'t', 'don\'t', 'isn\'t', 'not can'], '不能：can\'t。'], ['order', 'The rabbit can\'t stand up.', 'can\'t＋原形。'], ['fix', 'I can\'t to swim.', 2, '（拿掉 to）', 'can\'t 後面直接接原形，不加 to。']],
        r: ['mc', 'Hu ___ see anything.', ['can\'t', 'isn\'t', 'doesn\'t can', 'not can'], 'can\'t＋原形。'] },
      { n: '問句：Can 放最前面', p: '問「會不會、能不能」：<b>Can ＋ 主詞 ＋ 動詞原形 …?</b>',
        ex: [['Can you walk?', '你能走嗎？', 4], ['Can you help me?', '你可以幫我嗎？']],
        q: [['order', 'Can you walk?', 'Can 放最前面。'], ['mc', '___ you help me?', ['Can', 'Are', 'Do', 'Is'], '能不能：Can。'], ['fix', 'Can you to help me?', 2, '（拿掉 to）', 'Can you help me?']],
        r: ['mc', '___ Kai swim?', ['Can', 'Is', 'Does can', 'Cans'], 'Can＋主詞＋原形。'] },
      { n: '簡答：Yes, I can. / No, I can\'t.', p: '用 Can 問，就用 <b>can / can\'t</b> 答：Yes, I <b>can</b>. / No, I <b>can\'t</b>.',
        ex: [['Can you walk? I can\'t.', '你能走嗎？不能。', 4], ['Can he swim? Yes, he can.', '他會游泳嗎？會。']],
        q: [['mc', 'Can he swim? — Yes, he ___.', ['can', 'does', 'is', 'swims'], 'Can 問，can 答。'], ['mc', 'Can you walk? — No, I ___.', ['can\'t', 'don\'t', 'am not', 'not'], 'No, I can\'t.'], ['mc', 'Can they come? — Yes, ___.', ['they can', 'they do', 'they are', 'can they'], 'Yes, they can.']],
        r: ['mc', 'Can Nana run fast? — Yes, she ___.', ['can', 'is', 'does', 'runs'], 'Yes, she can.'] }] },
    { id: 'g7a_ing', name: '此刻訣', sub: '現在進行式 be＋V-ing', forms: [
      { n: '正在做：be＋V-ing', p: '「現在正在做」：<b>am / is / are ＋ 動詞-ing</b>。be 動詞不能少。',
        ex: [['I\'m listening to my head.', '我在聽自己腦袋裡的聲音。', 4], ['Something bad is coming.', '有不好的事要來了。', 6]],
        q: [['mc', 'Look! Kai ___ up the mountain.', ['is running', 'runs', 'running', 'is run'], '正在做：is＋running。'], ['mc', 'We ___ lunch now.', ['are eating', 'is eating', 'eating', 'eat'], 'We 配 are＋V-ing。'], ['fix', 'She is make a cake.', 2, 'making', '要用 V-ing。']],
        r: ['order', 'Something bad is coming.', 'is＋coming。'] },
      { n: '加 ing 的拼法', p: '一般直接加：read → reading<br>字尾不發音的 e：去 e 加 ing：come → <b>coming</b><br>短母音＋一個子音：重複字尾：run → <b>running</b>、sit → <b>sitting</b>、swim → <b>swimming</b>',
        ex: [['Nana is running around the stone.', '娜娜正繞著石頭跑。'], ['Hu is sitting on the chair.', '阿虎正坐在椅子上。']],
        q: [['mc', 'Hu is ___ on the chair.', ['sitting', 'siting', 'sits', 'sit'], 'sit 要重複 t。'], ['mc', 'Nana is ___ home.', ['coming', 'comeing', 'comming', 'come'], 'come 去 e 加 ing。'], ['fix', 'I am swiming.', 2, 'swimming', 'swim 要重複 m。']],
        r: ['mc', 'The girl is ___.', ['crying', 'criing', 'cryying', 'cry'], 'cry 直接加 ing：crying。'] },
      { n: '否定：be＋not＋V-ing', p: '不是正在做：be 後面加 <b>not</b>：is not (isn\'t) / are not (aren\'t) ＋ V-ing。',
        ex: [['They aren\'t playing now.', '他們現在沒在玩。'], ['Kai is not running.', '阿凱沒有在跑。']],
        q: [['mc', 'They ___ playing now. They are sleeping.', ['aren\'t', 'don\'t', 'isn\'t', 'not'], 'aren\'t＋V-ing。'], ['order', 'Kai is not running.', 'is＋not＋running。'], ['fix', 'She don\'t sleeping.', 1, 'isn\'t', '進行式用 be 的否定：isn\'t。']],
        r: ['mc', 'I ___ listening.', ['am not', 'not am', 'don\'t', 'isn\'t'], 'I 配 am not。'] },
      { n: '問句：What are you doing?', p: '問句把 be <b>搬到最前面</b>：<b>Is</b> Kai reading? 問「在做什麼」：<b>What are you doing?</b>',
        ex: [['What are you doing?', '你在做什麼？', 4], ['Is Nana running? No, she isn\'t.', '娜娜在跑步嗎？沒有。']],
        q: [['mc', 'What ___ you doing?', ['are', 'is', 'do', 'does'], 'you 配 are。'], ['order', 'What are you doing?', 'What＋are＋you＋doing？'], ['mc', 'Is Nana running? — No, she ___.', ['isn\'t', 'doesn\'t', 'aren\'t', 'not'], 'Is 問，isn\'t 答。']],
        r: ['fix', 'What is they doing?', 1, 'are', 'they 配 are。'] }] }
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
.gr-card{background:linear-gradient(160deg,#fffdf3,#fff);border:2px solid #f2c94c;border-radius:18px;padding:18px 16px;box-shadow:0 4px 14px #0000000f;margin:10px 0}
.gr-cn{display:inline-block;background:#f2c94c;color:#3b2a00;font-weight:800;border-radius:10px;padding:2px 10px;font-size:.9em}.gr-ct{font-size:1.5em;font-weight:800;margin:8px 0 6px}
.gr-cp{font-size:1.12em;line-height:1.6;margin-bottom:8px}.gr-ce{display:flex;gap:8px;align-items:flex-start;padding:8px 0;border-top:1px dashed #e8dca8}
.gr-cen{font-size:1.25em;font-weight:600}.gr-cez{color:#6b7280}.gr-ce .gr-say{font-size:24px}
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
      const tag = due(r) ? '<span class="gr-tag gr-due">該複習了</span>' : r && r.ok ? '<span class="gr-tag gr-ok">✓ 練熟</span>' : r ? `<span class="gr-tag gr-new">總複習最好 ${r.best}/${r.of || m.forms.length}</span>` : '<span class="gr-tag gr-new">新招式</span>';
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
      <div class="card"><b>這一招有 ${m.forms.length} 式</b><ol class="gr-rule">${m.forms.map(f => `<li>${esc(f.n)}</li>`).join('')}</ol>
      <p class="muted small" style="margin:0">每一式先看大卡片、聽例句，再練 3 題；全部練完有一輪總複習，答對 8 成就算練熟。</p></div>
      <button class="btn primary big" id="grGo">⚔️ 開始第 1 式</button>`;
    root.querySelector('#grBack').onclick = home;
    root.querySelector('#grGo').onclick = () => form(m, 0);
    window.scrollTo(0, 0);
  }
  const total = m => m.forms.length * 4;   // 每式 3 題＋總複習 1 題
  function bar(m, done, label) { return `<div class="gr-bar"><i style="width:${Math.round(done / total(m) * 100)}%"></i></div><p class="muted small" style="margin:6px 0 0">${m.name}・${label}</p>`; }
  // 每一式的大卡片：重點＋例句，一進來就念例句
  function form(m, i) {
    const f = m.forms[i];
    root.innerHTML = `${bar(m, i * 3, `第 ${i + 1} / ${m.forms.length} 式`)}
      <div class="gr-card"><div class="gr-cn">第 ${i + 1} 式</div><div class="gr-ct">${esc(f.n)}</div><div class="gr-cp">${f.p}</div>
      ${f.ex.map((e, k) => `<div class="gr-ce"><button class="gr-say" data-k="${k}" aria-label="念出來">🔊</button><div><div class="gr-cen">${esc(e[0])}</div><div class="gr-cez">${esc(e[1])}${e[2] ? `　<span class="gr-tag gr-new">小說第 ${e[2]} 章</span>` : ''}</div></div></div>`).join('')}</div>
      <button class="btn primary big" id="grGo" style="width:100%">✍️ 練習這一式（3 題）</button>`;
    root.querySelectorAll('.gr-say').forEach(b => (b.onclick = () => say(f.ex[+b.dataset.k][0])));
    root.querySelector('#grGo').onclick = () => quiz(m, f.q, 0, i, () => (i + 1 < m.forms.length ? form(m, i + 1) : review(m)));
    window.scrollTo(0, 0);
    setTimeout(() => { if (root.querySelector('.gr-card')) say(f.ex.map(e => e[0]).join(' ')); }, 400);
  }
  // 一串題目：一題一題做，做完呼叫 onEnd(答對數)
  function quiz(m, qs, k, fi, onEnd, ok = 0, review) {
    if (k >= qs.length) return onEnd(ok);
    const x = qs[k], label = review ? `總複習 第 ${k + 1} / ${qs.length} 題` : `第 ${fi + 1} 式・練習 ${k + 1} / ${qs.length}`;
    const doneN = review ? m.forms.length * 3 + k : fi * 3 + k;
    const shell = (t, body) => { root.innerHTML = `${bar(m, doneN, label + '・' + t)}${body}<div id="grFb"></div>`; window.scrollTo(0, 0); };
    const fb = (right, why, ans) => {
      root.querySelector('#grFb').innerHTML = `<div class="gr-why">${right ? '✅ 答對了！' : `❌ ${ans ? `正確是：<b>${esc(ans)}</b>` : '再看一次'}`}<br><span class="small">${esc(why)}</span></div><button class="btn primary big" id="grNext" style="margin-top:10px;width:100%">${k + 1 >= qs.length ? (review ? '看結果' : fi + 1 < m.forms.length ? `下一式 →` : '進入總複習 →') : '下一題'}</button>`;
      root.querySelector('#grNext').onclick = () => quiz(m, qs, k + 1, fi, onEnd, ok + (right ? 1 : 0), review);
    };
    if (x[0] === 'mc') {
      const [, q, opts, why] = x, sh = shuf(opts);
      shell('選選看', `<div class="gr-q">${esc(q).replace('___', '<u>　　　</u>')}</div><div class="gr-opts">${sh.map(o => `<button class="btn">${esc(o)}</button>`).join('')}</div>`);
      root.querySelectorAll('.gr-opts button').forEach(b => (b.onclick = () => {
        const right = b.textContent === opts[0];
        root.querySelectorAll('.gr-opts button').forEach(c => { c.disabled = true; if (c.textContent === opts[0]) c.classList.add('right'); });
        if (!right) b.classList.add('wrong');
        say(q.replace(/___/, opts[0]).replace(/ — /, '. '));
        fb(right, why);
      }));
    } else if (x[0] === 'order') {
      const [, sent, why] = x, words = sent.split(' '), pick = [];
      const sh = (() => { let s; do s = shuf(words); while (words.length > 2 && s.join(' ') === sent); return s; })();
      shell('排句子', `<p class="small muted" style="margin:6px 0">照順序點字，排出正確的句子（點上面的字可以拿回來）</p><div class="gr-chips gr-ans" id="grAns"></div><div class="gr-chips" id="grPool" style="border:0;margin-top:8px">${sh.map((w, j) => `<button class="gr-chip" data-k="${j}">${esc(w)}</button>`).join('')}</div>`);
      const ans = root.querySelector('#grAns'), pool = root.querySelectorAll('#grPool .gr-chip');
      const redraw = () => {
        ans.innerHTML = pick.map((j, n) => `<button class="gr-chip" data-j="${n}">${esc(sh[j])}</button>`).join('');
        pool.forEach(b => b.classList.toggle('used', pick.includes(+b.dataset.k)));
        ans.querySelectorAll('.gr-chip').forEach(b => (b.onclick = () => { pick.splice(+b.dataset.j, 1); redraw(); }));
        if (pick.length === words.length) {
          const right = pick.map(j => sh[j]).join(' ') === sent;
          pool.forEach(b => (b.disabled = true)); ans.querySelectorAll('.gr-chip').forEach(b => (b.disabled = true)); say(sent);
          fb(right, right ? why : why, right ? '' : sent);
        }
      };
      pool.forEach(b => (b.onclick = () => { pick.push(+b.dataset.k); redraw(); }));
      redraw();
    } else {
      const [, sent, bad, cor, why] = x, ws = sent.split(' ');
      shell('抓錯字', `<p class="small muted" style="margin:6px 0">這句有一個地方錯了，點出錯的那個字</p><div class="gr-chips gr-fix" style="border:0">${ws.map((w, j) => `<button class="gr-chip" data-k="${j}">${esc(w)}</button>`).join('')}</div>`);
      root.querySelectorAll('.gr-fix .gr-chip').forEach(b => (b.onclick = () => {
        const right = +b.dataset.k === bad;
        root.querySelectorAll('.gr-fix .gr-chip').forEach(c => { c.disabled = true; if (+c.dataset.k === bad) c.classList.add('bad'); });
        const fixed = cor.startsWith('（') ? ws.filter((_, j) => j !== bad).join(' ') : ws.map((w, j) => (j === bad ? cor + (/[.?!]$/.test(w) ? w.slice(-1) : '') : w)).join(' ');
        say(fixed); fb(right, why, `${ws[bad]} → ${cor}（${fixed}）`);
        if (right) root.querySelector('.gr-why').insertAdjacentHTML('afterbegin', `<b>${esc(fixed)}</b><br>`);
      }));
    }
  }
  // 總複習：每一式留下來的那一題（沒練過），打亂；答對 8 成算練熟
  function review(m) {
    root.innerHTML = `${bar(m, m.forms.length * 3, '總複習')}<div class="gr-card" style="text-align:center"><div class="gr-ct">🌀 總複習</div><div class="gr-cp">${m.forms.length} 式全部混在一起，每式 1 題。<br>答對 ${Math.ceil(m.forms.length * 0.8)} 題以上就算<b>練熟</b>！</div></div><button class="btn primary big" id="grGo" style="width:100%">開始總複習</button>`;
    root.querySelector('#grGo').onclick = () => quiz(m, shuf(m.forms.map(f => f.r)), 0, 0, ok => done(m, ok), 0, true);
    window.scrollTo(0, 0);
  }
  function done(m, ok) {
    const n = m.forms.length, need = Math.ceil(n * 0.8);
    const g = st(), r = g.m[m.id] = g.m[m.id] || { best: 0 }, was = !!r.ok, L0 = lvl();
    r.best = Math.max(r.best || 0, ok); r.of = n; r.last = today();
    const pass = ok >= need;
    if (pass) { r.ok = 1; r.n = Math.min(GAP.length - 1, was ? (r.n || 0) + 1 : 0); r.next = today() + GAP[r.n] * DAY; }
    else if (was) { r.n = 0; r.next = today() + DAY; }   // 複習沒過：明天再複習一次（練熟不會被拿掉）
    O.set(g);
    const L = lvl();
    root.innerHTML = `<div class="card" style="text-align:center"><div style="font-size:48px">${pass ? '🎉' : '💪'}</div>
      <h3 class="gr-h">${m.name}・總複習：答對 ${ok} / ${n}</h3>
      <p>${pass ? (was ? `複習過關！下次 ${GAP[r.n]} 天後再複習。` : `練熟了！<b>御字術升到第 ${L} 層</b>。`) : `要答對 ${need} 題才算練熟，再練一次吧！`}</p>
      <div class="stack" style="gap:8px"><button class="btn primary big" id="grAgain">${pass ? '再練一次' : '從第 1 式再練一次'}</button>${pass ? '' : '<button class="btn" id="grRev">直接再做一次總複習</button>'}<button class="btn" id="grHome">回招式列表</button></div></div>`;
    root.querySelector('#grAgain').onclick = () => form(m, 0);
    const rv = root.querySelector('#grRev'); if (rv) rv.onclick = () => review(m);
    root.querySelector('#grHome').onclick = home;
    if (pass && !was && L > L0 && O.levelUp) O.levelUp(L);
  }
  return { MOVES, level: lvl, render(el, opts) { O = opts; root = el; css(); home(); } };
})();
