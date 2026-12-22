// 文法・修練御字術（2026-12-20 使用者：上排「說明」換成「文法」；每個文法點是一招；練成幾課升一層御字術，前快後慢）
// 樣品：七上 4 招（一張卡只講一個重點，每招 6～11 式）。例句盡量用小說（康軒七上）的句子。三個網站共用這個檔案（cnnread.js 按「文法」時才載入）
window.Gram = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* 2026-12-20 使用者「是非訣要盡量分細一點練」「這個就要分三張卡片了」：一招拆成好幾「式」，一張卡只講一個重點
     每式一張大卡片（念給他聽）→ 練 3 題 → 下一式；全部練完再一輪總複習（每式留 1 題沒練過的）
     題目格式：['mc', 題目（___ 是空格；沒有 ___ 就是選句子）, [正解, 錯1, 錯2, 錯3], 說明]｜['order', 句子, 說明]｜['fix', 句子, 錯字位置, 改成, 說明]
     例句第三格＝小說是那一冊第幾課（翰林、康軒的小說 1 課＝1 章；2026-12-20 改顯示「小說・第 N 課」，因為八上以後章數跟課數不同） */
  const MOVES = [
    { id: 'g7a_be', name: '是非訣', sub: 'be 動詞的否定句、Yes/No 問句、Who…?', forms: [
      { n: 'I 配 am', p: '主詞是 <b>I</b>（我），be 動詞一定用 <b>am</b>。I am 可以縮寫成 I\'m。',
        ex: [['I am Kai.', '我是阿凱。'], ['I am a new student.', '我是新生。']],
        q: [['mc', 'I ___ Kai.', ['am', 'is', 'are', 'be'], 'I 配 am。'], ['fix', 'I is a student.', 1, 'am', 'I 一定配 am。'], ['order', 'I am a new student.', 'I＋am＋…']],
        r: ['mc', 'I ___ twelve.', ['am', 'is', 'are', 'be'], 'I 配 am。'] },
      { n: 'you、we、they 和兩個以上配 are', p: '<b>you</b>（你、你們）、<b>we</b>（我們）、<b>they</b>（他們），還有<b>兩個人、兩樣東西以上</b>，be 動詞用 <b>are</b>。',
        ex: [['You are a nice boy.', '你是個好孩子。', 1], ['Hu and Nana are my friends.', '阿虎和娜娜是我的朋友。'], ['We are in the same class.', '我們同班。']],
        q: [['mc', 'Hu and Nana ___ my friends.', ['are', 'is', 'am', 'be'], '兩個人以上用 are。'], ['mc', 'We ___ in Class 3.', ['are', 'is', 'am', 'be'], 'we 配 are。'], ['fix', 'They is my friends.', 1, 'are', 'they 配 are。']],
        r: ['mc', 'You ___ a nice boy.', ['are', 'is', 'am', 'be'], 'you 配 are。'] },
      { n: 'he、she、it 和一個配 is', p: '<b>he</b>（他）、<b>she</b>（她）、<b>it</b>（它、牠），還有<b>一個人、一樣東西</b>，be 動詞用 <b>is</b>。',
        ex: [['Nana is fast.', '娜娜很快。'], ['It is a big stone.', '那是一顆大石頭。']],
        q: [['mc', 'Nana ___ fast.', ['is', 'am', 'are', 'be'], 'Nana 是一個人，用 is。'], ['mc', 'The stone ___ heavy.', ['is', 'are', 'am', 'be'], '一顆石頭用 is。'], ['fix', 'He are my brother.', 1, 'is', 'he 配 is。']],
        r: ['mc', 'It ___ my cat.', ['is', 'are', 'am', 'be'], 'it 配 is。'] },
      { n: '否定：be 後面加 not', p: '說「不是」：在 am / is / are 的<b>後面</b>加 <b>not</b>。not 不能放在 be 前面。',
        ex: [['Our family is not rich.', '我們家不富有。', 1], ['I am not a teacher.', '我不是老師。']],
        q: [['order', 'Our family is not rich.', 'not 放在 is 後面。'], ['mc', 'Kai ___ tall. He is short.', ['is not', 'not is', 'does not', 'am not'], 'Kai 用 is，否定是 is not。'], ['mc', 'I ___ a teacher.', ['am not', 'not am', 'is not', 'are not'], 'I 配 am，後面加 not。']],
        r: ['mc', 'They ___ at school.', ['are not', 'not are', 'is not', 'do not'], 'they 配 are，後面加 not。'] },
      { n: '縮寫 isn\'t、aren\'t', p: 'is not ＝ <b>isn\'t</b><br>are not ＝ <b>aren\'t</b>',
        ex: [['Hu isn\'t here.', '阿虎不在這裡。'], ['They aren\'t at home.', '他們不在家。']],
        q: [['mc', 'Hu and Nana ___ at home.', ['aren\'t', 'isn\'t', 'amn\'t', 'not'], '兩個人用 are，否定 aren\'t。'], ['mc', 'It ___ a big problem.', ['isn\'t', 'aren\'t', 'amn\'t', 'not'], 'it 用 is，否定 isn\'t。'], ['order', 'Hu isn\'t here.', 'Hu＋isn\'t＋…']],
        r: ['mc', 'The stones ___ heavy.', ['aren\'t', 'isn\'t', 'amn\'t', 'don\'t'], '石頭（複數）用 aren\'t。'] },
      { n: 'am not 不能縮寫', p: '⚠️ am not <b>沒有</b> amn\'t 這種寫法。<br>要縮寫只能寫 <b>I\'m not</b>。',
        ex: [['I\'m not sad.', '我不難過。'], ['I\'m not hungry.', '我不餓。']],
        q: [['fix', 'I amn\'t sad.', 1, 'am not', 'am not 不能縮寫成 amn\'t。'], ['mc', 'I ___ hungry.', ['\'m not', 'amn\'t', 'isn\'t', 'aren\'t'], '只能寫 I\'m not。'], ['order', 'I\'m not sad.', 'I\'m＋not＋…']],
        r: ['fix', 'I amn\'t a teacher.', 1, 'am not', '沒有 amn\'t，要寫 am not。'] },
      { n: 'Yes/No 問句：be 搬到最前面', p: '問「是不是」：把 am / is / are <b>搬到句子最前面</b>，句尾加問號。<br>He is tall. → <b>Is</b> he tall?',
        ex: [['Are you two in the same class as me?', '你們兩個跟我同班嗎？'], ['Is that really a problem?', '那真的是個問題嗎？', 1]],
        q: [['order', 'Is that really a problem?', '問句的 Is 放最前面。'], ['mc', '___ you a new student?', ['Are', 'Is', 'Am', 'Do'], 'you 配 are，問句 Are 放最前面。'], ['fix', 'Is they your friends?', 0, 'Are', 'they 配 are。']],
        r: ['order', 'Are you two in the same class?', 'Are 放最前面。'] },
      { n: '回答「是」：Yes, … is.', p: '用什麼問就用什麼答：<b>Is</b> he…? → Yes, he <b>is</b>.<br>⚠️ 說 Yes 的時候<b>不縮寫</b>：Yes, they are.（不能說 Yes, they\'re.）',
        ex: [['Are you Nana? Yes, I am.', '你是娜娜嗎？是，我是。'], ['Is it real? Yes, it is.', '是真的嗎？是真的。']],
        q: [['mc', 'Are you Nana? — Yes, I ___.', ['am', 'are', 'is', '\'m'], '問 you，用 I am 回答；Yes 不縮寫。'], ['mc', 'Are they friends? — Yes, ___.', ['they are', 'they\'re', 'he is', 'we are'], 'Yes 的簡答不縮寫。'], ['mc', 'Is he Kai? — Yes, he ___.', ['is', 'are', 'am', '\'s'], 'Yes, he is.']],
        r: ['mc', 'Is it real? — Yes, it ___.', ['is', '\'s', 'are', 'isn\'t'], 'Yes, it is.（不縮寫）'] },
      { n: '回答「不是」：No, … isn\'t.', p: '說 No 的時候可以縮寫：No, he <b>isn\'t</b>. / No, they <b>aren\'t</b>. / No, I\'<b>m not</b>.',
        ex: [['Is Kai tall? No, he isn\'t.', '阿凱高嗎？不，他不高。'], ['Are they at home? No, they aren\'t.', '他們在家嗎？不，不在。']],
        q: [['mc', 'Is Kai tall? — No, he ___.', ['isn\'t', 'is', 'aren\'t', 'doesn\'t'], '用 Is 問，No 就答 isn\'t。'], ['mc', 'Are they at home? — No, they ___.', ['aren\'t', 'isn\'t', 'don\'t', 'not'], 'No, they aren\'t.'], ['mc', 'Are you a teacher? — No, I ___.', ['\'m not', 'amn\'t', 'aren\'t', 'isn\'t'], 'No, I\'m not.']],
        r: ['mc', 'Is it a cat? — No, it ___.', ['isn\'t', 'is', 'aren\'t', 'doesn\'t'], 'No, it isn\'t.'] },
      { n: '問一個人是誰：Who is…?', p: '不知道是誰：<b>Who is</b> ＋ 一個人？回答用 He is… / She is…',
        ex: [['Who is that man? He is Old Zhou.', '那個人是誰？他是老周。'], ['Who is she? She is Nana.', '她是誰？她是娜娜。']],
        q: [['mc', '___ is that man? — He is my father.', ['Who', 'What', 'Where', 'How'], '回答的是「誰」，問 Who。'], ['order', 'Who is that boy?', 'Who＋is＋人？'], ['mc', 'Who ___ she? — She is Nana.', ['is', 'are', 'am', 'does'], 'she 配 is。']],
        r: ['mc', 'Who ___ your teacher?', ['is', 'are', 'am', 'do'], '一個人用 Who is。'] },
      { n: '問兩個以上是誰：Who are…?', p: '兩個人以上：<b>Who are</b> ＋ 他們？回答用 They are…',
        ex: [['Who are they? They are Hu and Nana.', '他們是誰？他們是阿虎和娜娜。'], ['Who are those boys?', '那些男生是誰？']],
        q: [['mc', 'Who ___ they?', ['are', 'is', 'am', 'do'], 'they 配 are。'], ['mc', 'Who are they? — ___ my friends.', ['They are', 'He is', 'They is', 'We are'], '回答用 They are。'], ['order', 'Who are those boys?', 'Who＋are＋…？']],
        r: ['mc', 'Who ___ the two girls?', ['are', 'is', 'am', 'do'], '兩個人用 Who are。'] }] },
    { id: 'g7a_imp', name: '號令訣', sub: '祈使句、Please、Don\'t、Let\'s', forms: [
      { n: '動詞原形開頭', kw: ['Eat', 'Open', 'Look'], p: '叫別人做事：不用主詞，直接用<b>動詞原形</b>開頭。',
        ex: [['Eat this.', '吃這個。', 4], ['Open the door.', '打開門。'], ['Look at the stone.', '看那顆石頭。']],
        q: [['mc', '___ the door, Kai.', ['Open', 'Opens', 'Opening', 'To open'], '祈使句用動詞原形開頭。'], ['fix', 'Sits down.', 0, 'Sit', '動詞原形 Sit。'], ['order', 'Look at the stone.', '動詞 Look 放最前面。']],
        r: ['mc', '___ this.', ['Eat', 'Eats', 'Eating', 'Ate'], '動詞原形 Eat。'] },
      { n: 'Please 放前面', p: '客氣一點：<b>Please ＋ 動詞原形</b>。',
        ex: [['Please sit down.', '請坐。'], ['Please help me.', '請幫我。']],
        q: [['mc', 'Please ___ me.', ['help', 'helps', 'helping', 'to help'], 'Please 後面接原形。'], ['order', 'Please sit down.', 'Please＋原形。'], ['fix', 'Please opens the door.', 1, 'open', '原形 open。']],
        r: ['mc', 'Please ___ the door.', ['close', 'closes', 'closing', 'to close'], 'Please＋原形。'] },
      { n: 'please 放後面要加逗號', p: 'please 也可以放句尾，前面加<b>逗號</b>：Sit down<b>, please</b>.',
        ex: [['Sit down, please.', '請坐。'], ['Help me, please.', '請幫我。']],
        q: [['order', 'Sit down, please.', '逗號＋please 放最後。'], ['mc', '選出正確的句子', ['Come here, please.', 'Come here please,', 'Comes here, please.', 'Coming here, please.'], '原形開頭，句尾逗號＋please。'], ['fix', 'Opens the door, please.', 0, 'Open', '原形 Open。'], ['fix', 'Comes here, please.', 0, 'Come', '原形 Come。']],
        r: ['order', 'Help me, please.', '句尾逗號＋please。'] },
      { n: '形容詞前面要加 be', p: 'quiet、careful、late 這種<b>形容詞</b>不是動作，前面要加 <b>be</b>：<b>Be</b> quiet.',
        ex: [['Please be quiet.', '請安靜。', 4], ['Be careful!', '小心！']],
        q: [['mc', '___ quiet, please.', ['Be', 'Is', 'Are', 'Being'], 'quiet 是形容詞，用 Be。'], ['order', 'Please be quiet.', 'Please＋be＋形容詞。'], ['fix', 'Please is quiet.', 1, 'be', '祈使句用原形 be。']],
        r: ['mc', '___ careful!', ['Be', 'Is', 'Are', 'Being'], 'Be＋形容詞。'] },
      { n: '叫人不要：Don\'t＋動詞原形', p: '<b>Don\'t ＋ 動詞原形</b>：叫別人不要做。',
        ex: [['Don\'t listen to them.', '別聽他們的。', 2], ['Don\'t eat it for fun.', '不要吃著玩。', 2]],
        q: [['mc', '___ eat it for fun.', ['Don\'t', 'Doesn\'t', 'Not', 'Isn\'t'], '叫人不要做：Don\'t。'], ['fix', 'Don\'t talks.', 1, 'talk', 'Don\'t 後面接原形。'], ['order', 'Don\'t listen to them.', 'Don\'t＋原形。']],
        r: ['mc', 'Don\'t ___ the dog.', ['touch', 'touches', 'touching', 'to touch'], 'Don\'t＋原形。'] },
      { n: '不要＋形容詞：Don\'t be', p: '形容詞前面一樣要 be：<b>Don\'t be</b> late.',
        ex: [['Don\'t be late this time.', '這次不要遲到。', 4], ['Don\'t be sad.', '不要難過。']],
        q: [['mc', 'Please ___ late.', ['don\'t be', 'not be', 'don\'t', 'isn\'t'], 'late 是形容詞：don\'t be late。'], ['order', 'Don\'t be late this time.', 'Don\'t＋be＋形容詞。'], ['fix', 'Don\'t sad.', 1, 'be sad', '形容詞前面要 be：Don\'t be sad.']],
        r: ['mc', '___ afraid.', ['Don\'t be', 'Don\'t', 'Not be', 'Isn\'t'], 'Don\'t be＋形容詞。'] },
      { n: '一起做吧：Let\'s', p: '<b>Let\'s ＋ 動詞原形</b>：邀大家一起做。Let\'s ＝ Let us。',
        ex: [['Let\'s eat lunch together.', '我們一起吃午餐吧。', 3], ['Let\'s go home.', '我們回家吧。']],
        q: [['mc', 'Let\'s ___ lunch together.', ['eat', 'eats', 'eating', 'to eat'], 'Let\'s 後面接原形。'], ['order', 'Let\'s eat lunch together.', 'Let\'s＋原形。'], ['fix', 'Let\'s goes home.', 1, 'go', '原形 go。']],
        r: ['mc', 'Let\'s ___ the stone.', ['lift', 'lifts', 'lifting', 'to lift'], 'Let\'s＋原形。'] },
      { n: '一起不要：Let\'s not', p: '<b>Let\'s not ＋ 動詞原形</b>。⚠️ 不能說 Let\'s don\'t…',
        ex: [['Let\'s not fight.', '我們不要打架吧。'], ['It\'s raining. Let\'s not go out.', '在下雨，我們不要出去吧。']],
        q: [['mc', 'It\'s raining. Let\'s ___ out.', ['not go', 'don\'t go', 'no go', 'not goes'], 'Let\'s not＋原形。'], ['order', 'Let\'s not fight.', 'Let\'s not＋原形。'], ['fix', 'Let\'s don\'t run.', 1, 'not', '要說 Let\'s not run.']],
        r: ['mc', 'Let\'s ___ late.', ['not be', 'don\'t be', 'not', 'no be'], 'Let\'s not be late.'] }] },
    { id: 'g7a_can', name: '能為訣', sub: '助動詞 can（肯定、否定、問句）', forms: [
      { n: 'can＋動詞原形', p: '<b>can ＋ 動詞原形</b>：會、能、可以。',
        ex: [['I can buy a lot of meat with one hundred coins.', '一百個銅板我可以買很多肉。', 2], ['Next week, you can try again.', '下星期你可以再試一次。', 2]],
        q: [['mc', 'Kai can ___ fast.', ['run', 'runs', 'running', 'to run'], 'can 後面接原形。'], ['fix', 'He can goes home.', 2, 'go', 'can 後面接原形 go。'], ['order', 'Nana can run fast.', 'can＋原形。']],
        r: ['mc', 'We can ___ again.', ['try', 'tries', 'trying', 'to try'], 'can＋原形。'] },
      { n: 'can 不加 s', p: '不管主詞是 he、she 還是一個人，<b>can 都不加 s</b>，後面的動詞也<b>不加 s</b>。',
        ex: [['She can sing.', '她會唱歌。'], ['Hu can lift the big stone.', '阿虎舉得起那顆大石頭。']],
        q: [['fix', 'She cans sing.', 1, 'can', 'can 不加 s。'], ['mc', 'My sister ___ English.', ['can speak', 'cans speak', 'can speaks', 'can to speak'], 'can 和動詞都不加 s。'], ['mc', 'Hu ___ lift the big stone.', ['can', 'cans', 'can to', 'is can'], 'can 不加 s。']],
        r: ['fix', 'He cans swim.', 1, 'can', 'can 不加 s。'] },
      { n: '否定：can\'t', p: '不會、不能：<b>cannot ＝ can\'t</b>，後面一樣接動詞原形。',
        ex: [['The rabbit can\'t even stand up!', '那隻兔子連站都站不起來！', 3], ['He can\'t stay out here all night.', '他不能整晚待在外面。', 5]],
        q: [['mc', 'Nana ___ lift the stone.', ['can\'t', 'don\'t', 'isn\'t', 'not can'], '不能：can\'t。'], ['order', 'The rabbit can\'t stand up.', 'can\'t＋原形。'], ['fix', 'I can\'t to swim.', 2, '（拿掉 to）', 'can\'t 後面直接接原形，不加 to。']],
        r: ['mc', 'Hu ___ see anything.', ['can\'t', 'isn\'t', 'doesn\'t can', 'not can'], 'can\'t＋原形。'] },
      { n: '問句：Can 放最前面', p: '問「會不會、能不能」：<b>Can ＋ 主詞 ＋ 動詞原形 …?</b>',
        ex: [['Can you walk?', '你能走嗎？', 4], ['Can you help me?', '你可以幫我嗎？']],
        q: [['order', 'Can you walk?', 'Can 放最前面。'], ['mc', '___ you help me?', ['Can', 'Are', 'Is', 'Cans'], '能不能：Can。'], ['fix', 'Can you to help me?', 2, '（拿掉 to）', 'Can you help me?']],
        r: ['mc', '___ Kai swim?', ['Can', 'Is', 'Does can', 'Cans'], 'Can＋主詞＋原形。'] },
      { n: '回答「會」：Yes, … can.', p: '用 Can 問，說會就答 <b>Yes, ＋主詞＋ can.</b>',
        ex: [['Can he swim? Yes, he can.', '他會游泳嗎？會。'], ['Can you help me? Yes, I can.', '你可以幫我嗎？可以。']],
        q: [['mc', 'Can he swim? — Yes, he ___.', ['can', 'does', 'is', 'swims'], 'Can 問，can 答。'], ['mc', 'Can they come? — Yes, ___.', ['they can', 'they do', 'they are', 'can they'], 'Yes, they can.'], ['mc', 'Can you help me? — Yes, I ___.', ['can', 'do', 'am', 'help'], 'Yes, I can.']],
        r: ['mc', 'Can Nana run fast? — Yes, she ___.', ['can', 'is', 'does', 'runs'], 'Yes, she can.'] },
      { n: '回答「不會」：No, … can\'t.', p: '說不會、不能就答 <b>No, ＋主詞＋ can\'t.</b>',
        ex: [['Can you walk? I can\'t.', '你能走嗎？不能。', 4], ['Can Hu fly? No, he can\'t.', '阿虎會飛嗎？不會。']],
        q: [['mc', 'Can you walk? — No, I ___.', ['can\'t', 'don\'t', 'am not', 'not'], 'No, I can\'t.'], ['mc', 'Can Hu fly? — No, he ___.', ['can\'t', 'doesn\'t', 'isn\'t', 'not'], 'No, he can\'t.'], ['mc', 'Can they see it? — No, ___.', ['they can\'t', 'they don\'t', 'they aren\'t', 'can\'t they'], 'No, they can\'t.']],
        r: ['mc', 'Can Kai lift it? — No, he ___.', ['can\'t', 'isn\'t', 'doesn\'t', 'not'], 'No, he can\'t.'] }] },
    { id: 'g7a_ing', name: '此刻訣', sub: '現在進行式 be＋V-ing', forms: [
      { n: '正在做：be＋V-ing', kw: ['listening', 'is', 'coming'], p: '「現在正在做」：<b>am / is / are ＋ 動詞-ing</b>。be 動詞不能少。',
        ex: [['I\'m listening to my head.', '我在聽自己腦袋裡的聲音。', 4], ['Something bad is coming.', '有不好的事要來了。', 6]],
        q: [['mc', 'Look! Kai ___ up the mountain.', ['is running', 'runs', 'running', 'is run'], '正在做：is＋running。'], ['mc', 'We ___ lunch now.', ['are eating', 'is eating', 'eating', 'eat'], 'we 配 are＋V-ing。'], ['fix', 'She is make a cake.', 2, 'making', '要用 V-ing。']],
        r: ['order', 'Something bad is coming.', 'is＋coming。'] },
      { n: '加 ing：直接加', p: '大部分的動詞<b>直接加 ing</b>：read → reading、listen → listening、cry → crying。',
        ex: [['Kai is reading a book.', '阿凱正在看書。'], ['The girl is crying.', '那個女孩在哭。', 6]],
        q: [['mc', 'Kai is ___ a book.', ['reading', 'readding', 'reads', 'read'], 'read 直接加 ing。'], ['mc', 'The girl is ___.', ['crying', 'criing', 'cryying', 'cry'], 'cry 直接加 ing。'], ['fix', 'I am listen to my head.', 2, 'listening', 'am＋listening。']],
        r: ['mc', 'They are ___ games.', ['playing', 'plaing', 'playying', 'play'], 'play 直接加 ing。'] },
      { n: '加 ing：去 e 再加', p: '字尾是不發音的 <b>e</b>：<b>去掉 e</b> 再加 ing：come → coming、make → making、write → writing。',
        ex: [['Nana is coming home.', '娜娜正要回家。'], ['My father is making a big cake.', '我爸爸正在做一個大蛋糕。']],
        q: [['mc', 'Nana is ___ home.', ['coming', 'comeing', 'comming', 'come'], 'come 去 e 加 ing。'], ['fix', 'My father is makeing a cake.', 3, 'making', 'make 去 e 加 ing。'], ['mc', 'We are ___ a letter.', ['writing', 'writeing', 'writting', 'write'], 'write 去 e 加 ing。']],
        r: ['order', 'Nana is coming home.', 'is＋coming。'] },
      { n: '加 ing：重複字尾', p: '<b>一個音節</b>、短母音＋一個子音結尾，<b>重複最後一個字母</b>再加 ing（listen、visit 不重複）：run → running、sit → sitting、swim → swimming。',
        ex: [['Nana is running around the stone.', '娜娜正繞著石頭跑。'], ['Hu is sitting on the chair.', '阿虎正坐在椅子上。']],
        q: [['mc', 'Hu is ___ on the chair.', ['sitting', 'siting', 'sits', 'sit'], 'sit 要重複 t。'], ['fix', 'I am swiming.', 2, 'swimming', 'swim 要重複 m。'], ['mc', 'Look! Kai is ___.', ['running', 'runing', 'runs', 'run'], 'run 要重複 n。']],
        r: ['mc', 'They are ___ in the river.', ['swimming', 'swiming', 'swims', 'swim'], 'swim 要重複 m。'] },
      { n: '否定：be＋not＋V-ing', p: '不是正在做：be 後面加 <b>not</b>：isn\'t / aren\'t / am not ＋ V-ing。',
        ex: [['They aren\'t playing now.', '他們現在沒在玩。'], ['Kai is not running.', '阿凱沒有在跑。']],
        q: [['mc', 'They ___ playing now. They are sleeping.', ['aren\'t', 'don\'t', 'isn\'t', 'not'], 'aren\'t＋V-ing。'], ['order', 'Kai is not running.', 'is＋not＋running。'], ['fix', 'She don\'t sleeping.', 1, 'isn\'t', '進行式用 be 的否定：isn\'t。']],
        r: ['mc', 'I ___ listening.', ['am not', 'not am', 'don\'t', 'isn\'t'], 'I 配 am not。'] },
      { n: '問「是不是正在」：be 放前面', p: '問句把 be <b>搬到最前面</b>：<b>Is</b> Kai reading? 回答 Yes, he is. / No, he isn\'t.',
        ex: [['Is Kai reading? Yes, he is.', '阿凱在看書嗎？是的。'], ['Is Nana running? No, she isn\'t.', '娜娜在跑步嗎？沒有。']],
        q: [['order', 'Is Kai reading?', 'Is 放最前面。'], ['mc', '___ they playing now?', ['Are', 'Is', 'Do', 'Does'], 'they 配 Are。'], ['mc', 'Is Nana running? — No, she ___.', ['isn\'t', 'doesn\'t', 'aren\'t', 'not'], 'Is 問，isn\'t 答。']],
        r: ['mc', '___ you listening?', ['Are', 'Is', 'Do', 'Am'], 'you 配 Are。'] },
      { n: '問在做什麼：What … doing?', p: '問「在做什麼」：<b>What ＋ am/is/are ＋ 主詞 ＋ doing?</b>',
        ex: [['What are you doing?', '你在做什麼？', 4], ['What is Hu doing?', '阿虎在做什麼？']],
        q: [['mc', 'What ___ you doing?', ['are', 'is', 'do', 'does'], 'you 配 are。'], ['order', 'What are you doing?', 'What＋are＋you＋doing？'], ['fix', 'What is they doing?', 1, 'are', 'they 配 are。']],
        r: ['mc', 'What ___ Hu doing?', ['is', 'are', 'does', 'do'], 'Hu 配 is。'] }] },
    // ===== 七上其他招式（2026-12-20 使用者「那你先照這樣寫」：式越細越好；例句用那一課的小說句子） =====
    { id: 'g7a_pron', ic: '🙋', name: '稱呼訣', sub: '人稱代名詞主格／所有格', forms: [
      { n: 'I 和 my', p: '<b>I</b>＝我，放在句子前面當主詞，永遠大寫。<br><b>my</b>＝我的，後面一定接一個名詞。',
        ex: [['I\'m Kai.', '我是阿凱。', 1], ['My parents are farmers.', '我爸媽是農夫。', 1]],
        q: [['mc', '___ am Kai.', ['I', 'My', 'Me', 'i'], '當主詞（我）用 I。'], ['mc', '___ parents are farmers.', ['My', 'I', 'Me', 'Mine'], '「我的」爸媽用 my。'], ['fix', 'I name is Kai.', 0, 'My', '「我的」名字要用 My。']],
        r: ['mc', 'This is ___ book.', ['my', 'I', 'me', 'mine'], '我的書：my book。'] },
      { n: 'you 和 your', p: '<b>you</b>＝你（你們），當主詞。<br><b>your</b>＝你的（你們的），後面接名詞。',
        ex: [['You are a good son.', '你是個好兒子。', 1], ['Your cousin is so handsome.', '你表哥好帥。', 1]],
        q: [['mc', '___ are a good son.', ['You', 'Your', 'Yours', 'He'], '當主詞（你）用 You。'], ['mc', 'Is this ___ book?', ['your', 'you', 'yours', 'you\'re'], '「你的」書用 your。'], ['fix', 'You name is Hu.', 0, 'Your', '「你的」名字要用 Your。']],
        r: ['mc', '___ father is a good man.', ['Your', 'You', 'Yours', 'He'], '你的爸爸：your father。'] },
      { n: 'he 和 his', p: '<b>he</b>＝他（男生），當主詞。<br><b>his</b>＝他的，後面接名詞。',
        ex: [['He is just an ordinary boy.', '他只是個普通的男生。', 1], ['His family is very rich.', '他家很有錢。', 1]],
        q: [['mc', '___ is just an ordinary boy.', ['He', 'His', 'Him', 'She'], '當主詞（他）用 He。'], ['mc', '___ family is very rich.', ['His', 'He', 'Him', 'He\'s'], '「他的」家用 His。'], ['fix', 'He father has ten shops.', 0, 'His', '「他的」爸爸要用 His。']],
        r: ['mc', 'That is Wei. ___ is rich.', ['He', 'His', 'Him', 'She'], '當主詞（他）用 He。'] },
      { n: 'she 和 her', p: '<b>she</b>＝她（女生），當主詞。<br><b>her</b>＝她的，後面接名詞。',
        ex: [['She is Nana.', '她是娜娜。'], ['Her father has a bread shop.', '她爸爸開麵包店。', 1]],
        q: [['mc', '___ is Nana.', ['She', 'Her', 'He', 'Hers'], '當主詞（她）用 She。'], ['mc', 'Nana is nice. ___ father has a bread shop.', ['Her', 'She', 'His', 'Hers'], '「她的」爸爸用 Her。'], ['fix', 'She mother cooks at a restaurant.', 0, 'Her', '「她的」媽媽要用 Her。']],
        r: ['mc', 'Look at Nana. ___ bag is big.', ['Her', 'She', 'His', 'Hers'], '她的包包：her bag。'] },
      { n: 'it 和 its', p: '<b>it</b>＝它、牠（東西、動物），當主詞。<br><b>its</b>＝它的、牠的。⚠️ its 沒有一撇；it\'s 是 it is。',
        ex: [['It is a big stone.', '那是一顆大石頭。'], ['Look at the stone. Its name is the Test Stone.', '看那顆石頭，它的名字叫測試石。']],
        q: [['mc', 'Look at the stone. ___ is very big.', ['It', 'Its', 'It\'s', 'He'], '當主詞（它）用 It。'], ['mc', 'Look at the stone. ___ name is the Test Stone.', ['Its', 'It', 'It\'s', 'His'], '「它的」名字用 Its（沒有一撇）。'], ['fix', 'I have a cat. It\'s name is Lulu.', 4, 'Its', '「牠的」是 Its，it\'s 是 it is。']],
        r: ['mc', 'The rabbit is small. ___ name is Lu.', ['Its', 'It', 'It\'s', 'Her'], '牠的名字：its name。'] },
      { n: 'we 和 our', p: '<b>we</b>＝我們，當主詞。<br><b>our</b>＝我們的，後面接名詞。',
        ex: [['We are classmates!', '我們是同學！', 1], ['Our family is not rich.', '我們家不富有。', 1]],
        q: [['mc', '___ are classmates!', ['We', 'Our', 'Us', 'They'], '當主詞（我們）用 We。'], ['mc', '___ family is not rich.', ['Our', 'We', 'Us', 'Ours'], '「我們的」家用 Our。'], ['fix', 'We class is big.', 0, 'Our', '「我們的」班要用 Our。']],
        r: ['mc', 'This is ___ house.', ['our', 'we', 'us', 'ours'], '我們的房子：our house。'] },
      { n: 'they 和 their', p: '<b>they</b>＝他們、她們、它們，當主詞。<br><b>their</b>＝他們的，後面接名詞。',
        ex: [['They are my friends.', '他們是我的朋友。'], ['Their names are Hu and Nana.', '他們的名字是阿虎和娜娜。']],
        q: [['mc', '___ are my friends.', ['They', 'Their', 'Them', 'We'], '當主詞（他們）用 They。'], ['mc', '___ names are Hu and Nana.', ['Their', 'They', 'Them', 'There'], '「他們的」名字用 Their。'], ['fix', 'They father is a farmer.', 0, 'Their', '「他們的」爸爸要用 Their。']],
        r: ['mc', 'Hu and Nana are here. ___ bags are big.', ['Their', 'They', 'Them', 'There'], '他們的包包：their bags。'] },
      { n: '名字的「的」：\'s', p: '人名後面加 <b>\'s</b>＝某某人的：<b>Kai\'s</b> father＝阿凱的爸爸。',
        ex: [['Kai\'s family is small.', '阿凱家人很少。', 1], ['Nana\'s father has a bread shop.', '娜娜的爸爸開麵包店。']],
        q: [['mc', '___ family is small.', ['Kai\'s', 'Kai', 'Kais', 'Kai is'], '阿凱的家：Kai\'s family。'], ['order', 'Nana\'s father has a bread shop.', 'Nana\'s＋father。'], ['fix', 'Kai father is not at home.', 0, 'Kai\'s', '阿凱的爸爸：Kai\'s father。']],
        r: ['mc', 'This is ___ bag.', ['Nana\'s', 'Nana', 'Nanas', 'Nana is'], '娜娜的包包：Nana\'s bag。'] }] },
    { id: 'g7a_adj', ic: '🎨', name: '形容訣', sub: '形容詞描述人事物、形容詞＋名詞', forms: [
      { n: 'be＋形容詞', p: '說一個人、一樣東西「怎麼樣」：<b>am / is / are ＋ 形容詞</b>。',
        ex: [['You are too thin, Kai.', '阿凱，你太瘦了。', 1], ['His family is very rich.', '他家很有錢。', 1]],
        q: [['mc', 'Kai ___ thin.', ['is', 'are', 'am', 'be'], 'Kai 配 is＋形容詞。'], ['fix', 'His family very rich.', 2, 'is very', '少了 be 動詞：His family is very rich.'], ['order', 'You are too thin.', 'You＋are＋形容詞。']],
        r: ['mc', 'Hu and Nana ___ strong.', ['are', 'is', 'am', 'be'], '兩個人用 are。'] },
      { n: '形容詞放在名詞前面', p: '形容詞也可以放在名詞<b>前面</b>：a <b>nice</b> boy、a <b>good</b> son。中文也是「好」兒子。',
        ex: [['You are a nice boy.', '你是個好孩子。', 1], ['You are a good son.', '你是個好兒子。', 1]],
        q: [['order', 'You are a nice boy.', 'a＋形容詞＋名詞。'], ['mc', '選出正確的句子', ['He is a good son.', 'He is a son good.', 'He is good a son.', 'He a good son.'], 'a＋形容詞＋名詞。'], ['mc', 'Nana is a ___.', ['kind girl', 'girl kind', 'kind a girl', 'girl a kind'], '形容詞放名詞前面：a kind girl。']],
        r: ['order', 'This is a big stone.', 'a＋big＋stone。'] },
      { n: '形容詞不加 s', kw: ['good', 'two', 'big'], p: '名詞是兩個以上，形容詞還是<b>不變</b>：two <b>big</b> stones（不是 bigs）。',
        ex: [['They are good students.', '他們是好學生。'], ['There are two big stones.', '有兩顆大石頭。']],
        q: [['mc', 'They are ___ students.', ['good', 'goods', 'a good', 'goodes'], '形容詞不加 s。'], ['fix', 'I have two bigs bags.', 3, 'big', '形容詞不加 s：two big bags。'], ['mc', 'Hu and Wei are ___ boys.', ['strong', 'strongs', 'a strong', 'strong a'], '形容詞不加 s，複數前面也不加 a。']],
        r: ['fix', 'They are nices people.', 2, 'nice', '形容詞不加 s。'] },
      { n: 'very、too、so＋形容詞', p: '<b>very</b>（很）、<b>so</b>（好、這麼）、<b>too</b>（太）放在形容詞<b>前面</b>。',
        ex: [['Some lights are very quiet.', '有些光很安靜。', 1], ['It\'s so cold tonight.', '今晚好冷。', 5]],
        q: [['order', 'His family is very rich.', 'very 放在形容詞前面。'], ['mc', 'You are ___ thin, Kai. Eat more!', ['too', 'very too', 'thin too', 'two'], '太瘦：too thin。'], ['mc', 'It is ___ today.', ['very cold', 'cold very', 'very a cold', 'a cold very'], 'very 放在形容詞前面：very cold。']],
        r: ['order', 'It is very cold today.', 'very＋cold。'] },
      { n: '兩個形容詞用 and', p: '兩個形容詞中間用 <b>and</b> 連起來：small <b>and</b> weak。',
        ex: [['Kai is small and weak.', '阿凱又小又弱。', 2], ['Your cousin is so handsome and so smart.', '你表哥好帥又好聰明。', 1]],
        q: [['order', 'Kai is small and weak.', '形容詞＋and＋形容詞。'], ['mc', 'Nana is kind ___ smart.', ['and', 'is', 'very', 'a'], '兩個形容詞用 and 連起來。'], ['fix', 'Hu is big strong.', 2, 'big and', '兩個形容詞中間加 and。']],
        r: ['mc', 'The tea is hot ___ good.', ['and', 'is', 'a', 'too and'], '兩個形容詞用 and 連起來。'] }] },
    { id: 'g7a_what', ic: '👉', name: '指物訣', sub: 'What is/are…?、this/that/these/those', forms: [
      { n: 'this＝這個（近的）', p: '近的、一個：<b>this</b>＋is。<br>This is the Test Stone.',
        ex: [['This is the Test Stone.', '這是測試石。', 1], ['This is Red Bean Medicine.', '這是紅豆丹。', 2]],
        q: [['mc', '___ is the Test Stone.', ['This', 'These', 'Those', 'They'], '近的、一個：This。'], ['mc', 'This ___ my book.', ['is', 'are', 'am', 'be'], 'this 配 is。'], ['fix', 'This are my bag.', 1, 'is', 'this 配 is。']],
        r: ['mc', '___ is my house.', ['This', 'These', 'Those', 'They'], '近的、一個：This。'] },
      { n: 'that＝那個（遠的）', p: '遠的、一個：<b>that</b>＋is。that is 可以縮寫成 <b>that\'s</b>。',
        ex: [['That\'s Wei.', '那是阿偉。', 1], ['That\'s me.', '那就是我。', 2]],
        q: [['mc', 'Look over there. ___ is Wei.', ['That', 'This', 'Those', 'These'], '遠的、一個：That。'], ['mc', 'That ___ my school.', ['is', 'are', 'am', 'be'], 'that 配 is。'], ['order', 'That is my school.', 'That＋is＋…']],
        r: ['fix', 'That are my bike.', 1, 'is', 'that 配 is。'] },
      { n: 'these＝這些（近的、兩個以上）', p: '近的、兩個以上：<b>these</b>＋are。',
        ex: [['These are the twelve animals.', '這些是十二種動物。', 2], ['These are my books.', '這些是我的書。']],
        q: [['mc', '___ are my books.', ['These', 'This', 'That', 'It'], '近的、兩個以上：These。'], ['mc', 'These ___ the twelve animals.', ['are', 'is', 'am', 'be'], 'these 配 are。'], ['fix', 'These is my friends.', 1, 'are', 'these 配 are。']],
        r: ['mc', '___ are my shoes.', ['These', 'This', 'That', 'It'], '兩個以上、近的：These。'] },
      { n: 'those＝那些（遠的、兩個以上）', p: '遠的、兩個以上：<b>those</b>＋are。',
        ex: [['Those are my friends.', '那些是我的朋友。'], ['Those are the Black Cats.', '那些是黑貓幫。']],
        q: [['mc', 'Look over there. ___ are my friends.', ['Those', 'That', 'This', 'It'], '遠的、兩個以上：Those。'], ['mc', 'Those ___ the Black Cats.', ['are', 'is', 'am', 'be'], 'those 配 are。'], ['fix', 'Those is my shoes.', 1, 'are', 'those 配 are。']],
        r: ['mc', '___ are the mountains.', ['Those', 'That', 'This', 'It'], '遠的、兩個以上：Those。'] },
      { n: 'this／that 後面接一個', p: 'this、that 後面接<b>一個</b>：this <b>book</b>、that <b>boy</b>。<br>these、those 後面接兩個以上：these <b>books</b>。',
        ex: [['You can stay in this class.', '你可以待在這一班。', 1], ['Is that boy your friend?', '那個男生是你的朋友嗎？']],
        q: [['mc', 'I like ___ book.', ['this', 'these', 'those', 'they'], '一本書：this book。'], ['mc', 'I like those ___.', ['shoes', 'shoe', 'a shoe', 'shoees'], 'those 後面接兩個以上：shoes。'], ['fix', 'These book is good.', 0, 'This', '一本書：This book。']],
        r: ['mc', '___ boys are my friends.', ['Those', 'That', 'This', 'It'], '兩個以上的男生：Those boys。'] },
      { n: 'What is this／that?', p: '問「這是什麼」：<b>What is</b> this / that?<br>回答用 <b>It is</b>（It\'s）…，不用 This is。',
        ex: [['What is this? It is a bell.', '這是什麼？是一個鈴。'], ['What\'s that? It\'s a stone.', '那是什麼？是一顆石頭。']],
        q: [['mc', '___ is this? It is a bell.', ['What', 'Who', 'Where', 'How'], '問東西是什麼用 What。'], ['mc', 'What is that? — ___ a stone.', ['It\'s', 'That\'s is', 'They\'re', 'Its'], '回答用 It\'s。'], ['order', 'What is this?', 'What＋is＋this？']],
        r: ['mc', 'What is this? — ___ is a book.', ['It', 'They', 'Its', 'Are'], '回答用 It is。'] },
      { n: 'What are these／those?', p: '兩個以上：<b>What are</b> these / those?<br>回答用 <b>They are</b>（They\'re）…',
        ex: [['What are these? They are cookies.', '這些是什麼？是餅乾。'], ['What are those? They\'re stones.', '那些是什麼？是石頭。']],
        q: [['mc', 'What ___ these?', ['are', 'is', 'am', 'do'], 'these 配 are。'], ['mc', 'What are those? — ___ stones.', ['They\'re', 'It\'s', 'Those is', 'Its'], '兩個以上，回答用 They\'re。'], ['fix', 'What is these?', 1, 'are', 'these 配 are。']],
        r: ['mc', 'What are these? — ___ are cookies.', ['They', 'It', 'Their', 'This'], '回答用 They are。'] },
      { n: 'Is this…? 回答 it', p: '問「這是…嗎？」：<b>Is this</b>…? 回答 Yes, <b>it</b> is. / No, <b>it</b> isn\'t.',
        ex: [['Is this true?', '這是真的嗎？', 2], ['Is that your bag? Yes, it is.', '那是你的包包嗎？是的。']],
        q: [['mc', 'Is this your book? — Yes, ___ is.', ['it', 'they', 'its', 'he'], '回答用 it。'], ['mc', '___ that your bag?', ['Is', 'Are', 'Do', 'Am'], 'that 配 Is。'], ['order', 'Is this true?', 'Is＋this＋…？']],
        r: ['mc', 'Is that a cat? — No, ___ isn\'t.', ['it', 'they', 'its', 'he'], '回答用 it。'] }] },
    { id: 'g7a_pl', ic: '🐭', name: '多數訣', sub: '名詞單數變複數、a/an', forms: [
      { n: '一個：a＋子音開頭', kw: ['boy', 'shop'], p: '一個人、一樣東西前面加 <b>a</b>：<b>a</b> boy、<b>a</b> big stone。',
        ex: [['You are a nice boy.', '你是個好孩子。', 1], ['My father has a bread shop.', '我爸爸開了一家麵包店。', 1]],
        q: [['mc', 'He has ___ bread shop.', ['a', 'an', 'two', 'many'], 'bread 是子音開頭：a。'], ['mc', 'Kai is ___ good son.', ['a', 'an', 'two', 'the a'], 'good 是子音開頭：a。'], ['fix', 'This is an book.', 2, 'a', 'book 是子音開頭：a book。']],
        r: ['mc', 'I have ___ cat.', ['a', 'an', 'two', 'many'], 'cat 是子音開頭：a。'] },
      { n: '一個：an＋母音開頭', p: '看<b>念起來</b>第一個音：a、e、i、o、u 的音開頭用 <b>an</b>：<b>an</b> old house、<b>an</b> ordinary boy。',
        ex: [['He is just an ordinary boy.', '他只是個普通的男生。', 1], ['It is an old house.', '那是一間老房子。']],
        q: [['mc', 'He is just ___ ordinary boy.', ['an', 'a', 'two', 'many'], 'ordinary 是母音開頭：an。'], ['mc', 'It is ___ old house.', ['an', 'a', 'two', 'many'], 'old 是母音開頭：an。'], ['fix', 'I have a idea.', 2, 'an', 'idea 是母音開頭：an idea。']],
        r: ['mc', 'This is ___ elephant.', ['an', 'a', 'two', 'many'], 'elephant 是母音開頭：an。'] },
      { n: '兩個以上：加 s', kw: ['shops', 'parents', 'farmers'], p: '大部分的名詞，兩個以上就<b>加 s</b>：shop → shop<b>s</b>、book → book<b>s</b>。',
        ex: [['His father has ten shops in town.', '他爸爸在鎮上有十家店。', 1], ['My parents are farmers.', '我爸媽是農夫。', 1]],
        q: [['mc', 'His father has ten ___.', ['shops', 'shop', 'shopes', 'a shop'], '十家店：shops。'], ['mc', 'I have two ___.', ['books', 'book', 'bookes', 'a book'], '兩本書：books。'], ['fix', 'My parents are farmer.', 3, 'farmers', '兩個人：farmers。']],
        r: ['mc', 'There are three ___.', ['cats', 'cat', 'cates', 'a cat'], '三隻貓：cats。'] },
      { n: 's、x、sh、ch 結尾加 es', kw: ['boxes', 'watches'], p: '字尾是 <b>s、x、sh、ch</b>：加 <b>es</b>：bus → bus<b>es</b>、box → box<b>es</b>、watch → watch<b>es</b>。',
        ex: [['There are two boxes.', '有兩個箱子。'], ['I have three watches.', '我有三支手錶。']],
        q: [['mc', 'There are two ___.', ['boxes', 'boxs', 'box', 'boxies'], 'box 加 es。'], ['mc', 'I have three ___.', ['watches', 'watchs', 'watch', 'watchies'], 'watch 加 es。'], ['fix', 'Two buss are coming.', 1, 'buses', 'bus 加 es。']],
        r: ['mc', 'We have four ___.', ['classes', 'classs', 'class', 'classies'], 'class 加 es。'] },
      { n: '子音＋y：去 y 加 ies', kw: ['babies', 'boys'], p: '子音＋<b>y</b> 結尾：去 y 加 <b>ies</b>：baby → bab<b>ies</b>、city → cit<b>ies</b>。<br>⚠️ 母音＋y 直接加 s：boy → boy<b>s</b>。',
        ex: [['The two babies are sleeping.', '兩個寶寶在睡覺。'], ['Hu and Kai are boys.', '阿虎和阿凱是男生。']],
        q: [['mc', 'The two ___ are sleeping.', ['babies', 'babys', 'babyes', 'baby'], 'baby：去 y 加 ies。'], ['mc', 'Hu and Kai are ___.', ['boys', 'boies', 'boyes', 'boy'], 'boy 是母音＋y，直接加 s。'], ['fix', 'There are many citys.', 3, 'cities.', 'city：去 y 加 ies。']],
        r: ['mc', 'There are seven ___ in a week.', ['days', 'daies', 'dayes', 'day'], 'day 是母音＋y，直接加 s。'] },
      { n: 'f、fe 結尾：變 ves', kw: ['knives', 'leaves'], p: '<b>f、fe</b> 結尾<b>大多</b>變成 <b>ves</b>（⚠️ roof → roofs 例外）：knife → kni<b>ves</b>、leaf → lea<b>ves</b>、wolf → wol<b>ves</b>。',
        ex: [['There are three knives.', '有三把刀。'], ['The leaves are green.', '葉子是綠色的。']],
        q: [['mc', 'There are three ___.', ['knives', 'knifes', 'knife', 'knivs'], 'knife 變 knives。'], ['mc', 'The ___ are green.', ['leaves', 'leafs', 'leaf', 'leafes'], 'leaf 變 leaves。'], ['fix', 'I see two wolfs.', 3, 'wolves.', 'wolf 變 wolves。']],
        r: ['mc', 'Two ___ are in the forest.', ['wolves', 'wolfs', 'wolf', 'wolfes'], 'wolf 變 wolves。'] },
      { n: '不規則的複數', p: '有些字要背：man → <b>men</b>、woman → <b>women</b>、child → <b>children</b>、mouse → <b>mice</b>、foot → <b>feet</b>、tooth → <b>teeth</b>。',
        ex: [['There are two little mice.', '有兩隻小老鼠。', 2], ['The children are in the classroom.', '孩子們在教室裡。']],
        q: [['mc', 'There are two little ___.', ['mice', 'mouses', 'mouse', 'mices'], 'mouse 的複數是 mice。'], ['mc', 'The ___ are in the classroom.', ['children', 'childs', 'child', 'childrens'], 'child 的複數是 children。'], ['fix', 'Three mans are here.', 1, 'men', 'man 的複數是 men。']],
        r: ['mc', 'I have two ___.', ['feet', 'foots', 'foot', 'feets'], 'foot 的複數是 feet。'] },
      { n: '單複數一樣的字', p: '<b>sheep、fish、deer</b> 一隻、兩隻都長一樣，<b>不加 s</b>。',
        ex: [['There are ten sheep.', '有十隻羊。'], ['I see two fish.', '我看到兩條魚。']],
        q: [['mc', 'There are ten ___.', ['sheep', 'sheeps', 'sheepes', 'a sheep'], 'sheep 單複數一樣。'], ['mc', 'I see two ___.', ['fish', 'fishs', 'fishies', 'a fish'], 'fish 單複數一樣。'], ['fix', 'There are five sheeps.', 3, 'sheep.', 'sheep 不加 s。']],
        r: ['mc', 'Two ___ are in the river.', ['fish', 'fishs', 'fishies', 'a fish'], 'fish 不加 s。'] },
      { n: '兩個以上不加 a', kw: ['students', 'cookies', 'They', 'These', 'are'], p: '名詞變成兩個以上，前面就<b>不能再加 a / an</b>。',
        ex: [['They are students.', '他們是學生。'], ['These are cookies.', '這些是餅乾。']],
        q: [['mc', 'They are ___.', ['students', 'a students', 'a student', 'an students'], '兩個以上不加 a。'], ['fix', 'These are a cookies.', 2, '（拿掉 a）', '兩個以上不加 a：These are cookies.'], ['mc', 'Hu and Nana are ___.', ['friends', 'a friend', 'an friends', 'a friends'], '兩個人：複數，不加 a。']],
        r: ['fix', 'They are a farmers.', 2, '（拿掉 a）', '兩個以上不加 a。'] }] },
    { id: 'g7a_where', ic: '📍', name: '方位訣', sub: 'Where is/are…? 與地方介系詞', forms: [
      { n: 'Where is＋一個？', p: '問一個人、一樣東西在哪裡：<b>Where is</b>…? 回答 It\'s / He\'s / She\'s＋地方。',
        ex: [['Where is the cat? It\'s on the roof.', '貓在哪裡？在屋頂上。'], ['Where is Kai? He\'s at school.', '阿凱在哪裡？他在學校。']],
        q: [['mc', '___ is the cat? — It\'s on the roof.', ['Where', 'What', 'Who', 'How'], '問在哪裡用 Where。'], ['mc', 'Where ___ Kai?', ['is', 'are', 'am', 'do'], 'Kai 一個人：is。'], ['order', 'Where is the cat?', 'Where＋is＋…？']],
        r: ['mc', 'Where is the bag? — ___ on the table.', ['It\'s', 'They\'re', 'He\'s', 'Its'], '一樣東西：It\'s。'] },
      { n: 'Where are＋兩個以上？', p: '兩個以上：<b>Where are</b>…? 回答 They\'re＋地方。',
        ex: [['Where are you?', '你在哪裡？', 5], ['Where are my books? They\'re on the bed.', '我的書在哪裡？在床上。']],
        q: [['mc', 'Where ___ you?', ['are', 'is', 'am', 'do'], 'you 配 are。'], ['mc', 'Where are the cookies? — ___ on the table.', ['They\'re', 'It\'s', 'There', 'Its'], '兩個以上：They\'re。'], ['fix', 'Where is my shoes?', 1, 'are', 'shoes 是兩個以上：are。']],
        r: ['mc', 'Where ___ Hu and Nana?', ['are', 'is', 'am', 'do'], '兩個人：are。'] },
      { n: 'in＝在裡面', nogen: 1, p: '<b>in</b>＝在…裡面：in the box、in the living room。',
        ex: [['The sofa is in the living room.', '沙發在客廳裡。', 2], ['My mother is in the kitchen.', '我媽媽在廚房裡。']],
        q: [['mc', 'The sofa is ___ the living room.', ['in', 'on', 'under', 'at'], '在客廳裡面：in。'], ['order', 'My mother is in the kitchen.', 'in＋地方。'], ['mc', 'The book is ___ the box.', ['in', 'next', 'front', 'between'], '在箱子裡面：in。']],
        r: ['mc', 'The cat is ___ the bag.', ['in', 'next', 'front', 'between'], '在包包裡面：in。'] },
      { n: 'on＝在上面（碰到）', nogen: 1, p: '<b>on</b>＝在…上面，而且<b>碰在一起</b>：on the table、on the roof。',
        ex: [['The cookies are on the kitchen table.', '餅乾在廚房的桌上。', 2], ['A black cat is on the roof.', '一隻黑貓在屋頂上。']],
        q: [['mc', 'The cookies are ___ the table.', ['on', 'next', 'front', 'between'], '在桌子上面：on。'], ['mc', 'A black cat is ___ the roof.', ['on', 'next', 'front', 'between'], '在屋頂上面：on。'], ['fix', 'The stone is in the table.', 3, 'on', '在桌子上面：on the table。']],
        r: ['mc', 'Put your hand ___ the stone.', ['on', 'in', 'under', 'between'], '手放在石頭上：on。'] },
      { n: 'under＝在下面', nogen: 1, p: '<b>under</b>＝在…下面：under the table、under the bed。',
        ex: [['He wants to hide under the table.', '他想躲到桌子底下。', 1], ['The bag is under the bed.', '包包在床底下。']],
        q: [['mc', 'The bag is ___ the bed.', ['under', 'next', 'front', 'between'], '在床下面：under。'], ['order', 'The cat is under the table.', 'under＋地方。'], ['mc', 'The money is ___ the floor.', ['under', 'between', 'next', 'front'], '在地板下面：under。']],
        r: ['mc', 'My shoes are ___ the bed.', ['under', 'between', 'next', 'front'], '在床下面：under。'] },
      { n: 'next to＝在旁邊', nogen: 1, p: '<b>next to</b>＝在…旁邊（兩個字一起用）。',
        ex: [['Kai sits next to Hu.', '阿凱坐在阿虎旁邊。'], ['The bell is next to his bed.', '鈴在他的床旁邊。', 5]],
        q: [['mc', 'Kai sits ___ to Hu.', ['next', 'near', 'in', 'on'], '在旁邊：next to。'], ['order', 'The bell is next to his bed.', 'next to＋地方。'], ['fix', 'Nana sits next Kai.', 2, 'next to', '要說 next to：Nana sits next to Kai.']],
        r: ['mc', 'The school is ___ to the river.', ['next', 'in', 'on', 'under'], '在旁邊：next to。'] },
      { n: 'behind＝在後面', nogen: 1, p: '<b>behind</b>＝在…後面。',
        ex: [['The bathroom is behind the house.', '廁所在房子後面。', 3], ['The old house is behind the rice shop.', '那間老房子在米店後面。', 4]],
        q: [['mc', 'The bathroom is ___ the house.', ['behind', 'between', 'next', 'front'], '在後面：behind。'], ['order', 'The old house is behind the rice shop.', 'behind＋地方。'], ['mc', 'Two little mice are ___ the door.', ['behind', 'between', 'next', 'front'], '在門後面：behind。']],
        r: ['mc', 'The park is ___ the school.', ['behind', 'between', 'next', 'front'], '在學校後面：behind。'] },
      { n: 'in front of＝在前面', nogen: 1, p: '<b>in front of</b>＝在…前面（三個字一起用）。',
        ex: [['Hu is in front of Nana.', '阿虎在娜娜前面。', 4], ['Many people are in front of the movie theater.', '很多人在電影院前面。', 2]],
        q: [['order', 'Hu is in front of Nana.', 'in front of＋人或地方。'], ['mc', 'Many people are in ___ of the movie theater.', ['front', 'next', 'behind', 'under'], '在前面：in front of。'], ['fix', 'Kai is front of the school.', 2, 'in front', '要說 in front of。']],
        r: ['mc', 'The car is in front ___ the house.', ['of', 'to', 'in', 'on'], 'in front of。'] },
      { n: 'between A and B＝在中間', nogen: 1, p: '<b>between</b> A <b>and</b> B＝在 A 和 B 中間。',
        ex: [['The dining room is between the living room and the kitchen.', '飯廳在客廳和廚房中間。', 2], ['Rain Town is between the mountains and the river.', '雨鎮在山和河中間。', 1]],
        q: [['mc', 'Kai sits ___ Hu and Nana.', ['between', 'next', 'front', 'of'], '在兩個人中間：between。'], ['mc', 'The school is between the shop ___ the river.', ['and', 'or', 'to', 'of'], 'between A and B。'], ['order', 'The cat is between the boxes and the bed.', 'between＋A＋and＋B。']],
        r: ['mc', 'The shop is ___ the school and the river.', ['between', 'next', 'in', 'on'], 'between A and B。'] },
      { n: 'near＝在附近', nogen: 1, p: '<b>near</b>＝在…附近（不一定緊貼著）。',
        ex: [['A gray cat is near the table.', '一隻灰貓在桌子附近。', 2], ['Lu is up there, near the top.', '小陸在上面，靠近山頂。', 5]],
        q: [['mc', 'A gray cat is ___ the table.', ['near', 'in', 'between', 'of'], '在附近：near。'], ['order', 'My house is near the school.', 'near＋地方。'], ['fix', 'The shop is near of my house.', 4, '（拿掉 of）', 'near 後面直接接地方，不加 of。']],
        r: ['mc', 'Is your house ___ the river?', ['near', 'between', 'of', 'front'], '在附近：near。'] }] },
    { id: 'g7a_obj', ic: '🫵', name: '受詞訣', sub: '人稱代名詞受格 me/him/them…', forms: [
      { n: '動詞後面用 me', p: '「我」放在動詞<b>後面</b>，不用 I，要用 <b>me</b>：help <b>me</b>、let <b>me</b>。',
        ex: [['Let me help you.', '讓我幫你。', 1], ['Please help me.', '請幫我。']],
        q: [['mc', 'Please help ___.', ['me', 'I', 'my', 'mine'], '動詞後面用 me。'], ['fix', 'Let I help you.', 1, 'me', 'let 後面用 me。'], ['order', 'Let me help you.', 'Let＋me＋…']],
        r: ['mc', 'Can you help ___?', ['me', 'I', 'my', 'mine'], '動詞後面用 me。'] },
      { n: 'him 和 her', p: '他 → <b>him</b>；她 → <b>her</b>（放在動詞後面）。',
        ex: [['I heard him.', '我聽到他了。', 5], ['Help her, Hu!', '阿虎，幫她！']],
        q: [['mc', 'I can hear ___.', ['him', 'he', 'his', 'he\'s'], '他放在動詞後面：him。'], ['mc', 'Nana is hurt. Help ___!', ['her', 'she', 'hers', 'she\'s'], '她放在動詞後面：her。'], ['fix', 'I like he.', 2, 'him.', '動詞後面用 him。']],
        r: ['mc', 'Wei is here. Look at ___.', ['him', 'he', 'his', 'he\'s'], '他：him。'] },
      { n: 'us 和 them', p: '我們 → <b>us</b>；他們 → <b>them</b>（放在動詞後面）。',
        ex: [['Help them when they have a problem.', '他們有問題時要幫他們。', 1], ['They think we are little kids. They don\'t see us.', '他們以為我們是小孩，沒注意我們。']],
        q: [['mc', 'Help ___ when they have a problem.', ['them', 'they', 'their', 'there'], '他們放在動詞後面：them。'], ['mc', 'Please wait for ___.', ['us', 'we', 'our', 'ours'], '我們放在後面：us。'], ['fix', 'Let we go.', 1, 'us', 'let 後面用 us：Let us go.']],
        r: ['mc', 'Hu and Nana are here. I like ___.', ['them', 'they', 'their', 'there'], '他們：them。'] },
      { n: '介系詞後面也用受格', p: 'to、with、at、for 這些字後面，也用 <b>me、him、her、us、them</b>。',
        ex: [['Don\'t listen to them.', '別聽他們的。', 2], ['Did the stone talk to me?', '石頭在跟我說話嗎？', 1]],
        q: [['mc', 'Don\'t listen to ___.', ['them', 'they', 'their', 'there'], 'to 後面用 them。'], ['mc', 'Come with ___!', ['us', 'we', 'our', 'ours'], 'with 後面用 us。'], ['fix', 'Look at she.', 2, 'her.', 'at 後面用 her。']],
        r: ['mc', 'This is for ___.', ['you', 'your', 'yours', 'you\'re'], 'for 後面用 you。'] },
      { n: 'you、it 前後都一樣', p: '<b>you</b> 和 <b>it</b> 放前面、放後面都長一樣：Take <b>it</b>. / Let me help <b>you</b>.',
        ex: [['Take it.', '拿去吧。', 2], ['Put your hand on it.', '把手放在上面。', 1]],
        q: [['mc', 'This is for you. Take ___.', ['it', 'its', 'it\'s', 'them'], '一樣東西：it。'], ['order', 'Put your hand on it.', 'on＋it。'], ['mc', 'I can help ___.', ['you', 'your', 'yours', 'you\'re'], 'you 前後一樣。']],
        r: ['mc', 'Eat ___. It is Red Bean Medicine.', ['it', 'its', 'it\'s', 'he'], '一樣東西：it。'] }] },
    { id: 'g7a_time', ic: '🕕', name: '時辰訣', sub: 'What time…? / What day…?', forms: [
      { n: 'What time is it?', p: '問現在幾點：<b>What time is it?</b><br>回答：<b>It\'s</b>＋幾點（o\'clock）。',
        ex: [['What time is it? It\'s six o\'clock.', '現在幾點？六點。'], ['It\'s seven o\'clock.', '七點了。']],
        q: [['mc', 'What ___ is it? — It\'s six o\'clock.', ['time', 'day', 'date', 'clock'], '問幾點：What time。'], ['mc', 'What time is it? — ___ six o\'clock.', ['It\'s', 'They\'re', 'This', 'Its'], '回答用 It\'s。'], ['order', 'What time is it?', 'What time＋is it？']],
        r: ['mc', 'What time is it? — It\'s eight ___.', ['o\'clock', 'clock', 'time', 'oclock'], '幾點整：o\'clock。'] },
      { n: 'at＋幾點', p: '「在幾點」：<b>at</b>＋時間：<b>at</b> six、<b>at</b> six o\'clock。',
        ex: [['The sun goes down at six.', '太陽六點下山。', 5], ['The party is at six o\'clock.', '派對在六點。', 5]],
        q: [['mc', 'The sun goes down ___ six.', ['at', 'in', 'on', 'to'], '幾點：at。'], ['fix', 'The party is on six o\'clock.', 3, 'at', '幾點用 at。'], ['order', 'The party is at six o\'clock.', 'at＋時間。']],
        r: ['mc', 'I get up ___ seven o\'clock.', ['at', 'in', 'on', 'to'], '幾點：at。'] },
      { n: 'a.m. 和 p.m.', p: '<b>a.m.</b>＝上午（半夜到中午）；<b>p.m.</b>＝下午、晚上（中午以後）。放在時間<b>後面</b>。',
        ex: [['At nine a.m., I study English.', '早上九點我念英文。', 4], ['It\'s on Saturday at six p.m.', '在星期六晚上六點。', 5]],
        q: [['mc', '晚上七點：seven ___', ['p.m.', 'a.m.', 'noon', 'night'], '中午以後：p.m.'], ['mc', '早上九點：nine ___', ['a.m.', 'p.m.', 'noon', 'morning'], '中午以前：a.m.'], ['mc', 'I study English at ___', ['nine a.m.', 'a.m. nine', 'a.m. o\'clock nine', 'nine o\'clock a.m. p.m.'], 'a.m. 放在時間後面：nine a.m.']],
        r: ['mc', '下午三點：three ___', ['p.m.', 'a.m.', 'o\'clock a.m.', 'noon'], '中午以後：p.m.'] },
      { n: 'What day is it today?', p: '問今天星期幾：<b>What day is it today?</b><br>回答：<b>It\'s</b>＋星期。',
        ex: [['What day is it today? It\'s Monday.', '今天星期幾？星期一。'], ['Today is Saturday.', '今天是星期六。']],
        q: [['mc', 'What ___ is it today? — It\'s Monday.', ['day', 'time', 'date', 'week'], '問星期幾：What day。'], ['mc', 'What day is it today? — ___ Friday.', ['It\'s', 'This', 'They\'re', 'Its'], '回答用 It\'s。'], ['order', 'What day is it today?', 'What day＋is it＋today？']],
        r: ['mc', 'What day is it today? — It\'s ___.', ['Sunday', 'six o\'clock', 'sunday', 'November'], '星期幾：Sunday（大寫）。'] },
      { n: 'on＋星期幾', p: '「在星期幾」：<b>on</b>＋星期：<b>on</b> Sunday、<b>on</b> Saturday。',
        ex: [['On Sunday, I help my parents.', '星期天我幫爸媽的忙。', 4], ['Are you free on Saturday?', '你星期六有空嗎？', 4]],
        q: [['mc', 'Are you free ___ Saturday?', ['on', 'at', 'in', 'to'], '星期幾用 on。'], ['fix', 'I help my parents at Sunday.', 4, 'on', '星期幾用 on。'], ['order', 'Are you free on Saturday?', 'on＋星期。']],
        r: ['mc', 'We have English ___ Monday.', ['on', 'at', 'in', 'to'], '星期幾用 on。'] },
      { n: '星期第一個字母大寫', p: '星期的第一個字母一定<b>大寫</b>：<b>M</b>onday、<b>T</b>uesday、<b>W</b>ednesday、<b>T</b>hursday、<b>F</b>riday、<b>S</b>aturday、<b>S</b>unday。',
        ex: [['On Monday, Tuesday, Wednesday, Thursday, and Friday, I study at school.', '星期一到星期五我在學校念書。', 4]],
        q: [['mc', '選出正確的寫法', ['Wednesday', 'wednesday', 'Wensday', 'wendsday'], '大寫 W，中間有 d。'], ['fix', 'Today is friday.', 2, 'Friday.', '星期要大寫：Friday。'], ['mc', '星期四', ['Thursday', 'thursday', 'Tuesday', 'Thusday'], 'Thursday（星期二是 Tuesday）。']],
        r: ['mc', '星期二', ['Tuesday', 'Thursday', 'tuesday', 'Tusday'], 'Tuesday（大寫）。'] }] },
    { id: 'g7a_date', ic: '📅', name: '日期訣', sub: '日期、序數、When…?、in/on＋月份日期', forms: [
      { n: '第一、第二、第三', p: '說「第幾」要用序數：<b>first</b>（第一）、<b>second</b>（第二）、<b>third</b>（第三）。前面常加 the。',
        ex: [['The first group goes up the river.', '第一組沿著河往上走。', 5], ['The second group takes the east side.', '第二組負責東邊。', 5]],
        q: [['mc', 'The ___ group goes up the river.', ['first', 'one', 'once', 'firth'], '第一：first。'], ['mc', 'The ___ group takes the west side.', ['third', 'three', 'threeth', 'thrid'], '第三：third。'], ['fix', 'The two group takes the east side.', 1, 'second', '第二：second。']],
        r: ['mc', 'Kai is the ___ boy in line.', ['second', 'two', 'twoth', 'secend'], '第二：second。'] },
      { n: '第四以後：加 th', p: '第四以後大多加 <b>th</b>：four → four<b>th</b>、six → six<b>th</b>、ten → ten<b>th</b>。',
        ex: [['It\'s on November the fourth.', '在十一月四日。', 5], ['Today is the sixth.', '今天是六號。']],
        q: [['mc', 'It\'s on November the ___.', ['fourth', 'four', 'forth', 'fourst'], '第四：fourth。'], ['mc', 'Today is the ___.', ['sixth', 'six', 'sixst', 'sixed'], '第六：sixth。'], ['fix', 'My birthday is May the seven.', 5, 'seventh.', '日期用序數：seventh。']],
        r: ['mc', 'It\'s June the ___.', ['tenth', 'ten', 'tenst', 'tened'], '第十：tenth。'] },
      { n: '特別的序數拼法', p: '要背的：five → <b>fifth</b>、nine → <b>ninth</b>（沒有 e）、twelve → <b>twelfth</b>、twenty → <b>twentieth</b>、twenty-one → <b>twenty-first</b>。',
        ex: [['It\'s May the fifth.', '是五月五日。'], ['Today is the twenty-first.', '今天是二十一號。']],
        q: [['mc', '第五', ['fifth', 'fiveth', 'fifeth', 'fivth'], 'five → fifth。'], ['mc', '第九', ['ninth', 'nineth', 'ninthe', 'ninith'], 'nine → ninth（沒有 e）。'], ['mc', '第二十一', ['twenty-first', 'twenty-oneth', 'twentieth-one', 'twenty-firth'], '最後一個字變序數：twenty-first。']],
        r: ['mc', '第十二', ['twelfth', 'twelveth', 'twelvth', 'twelfeth'], 'twelve → twelfth。'] },
      { n: 'What\'s the date today?', p: '問今天幾月幾日：<b>What\'s the date today?</b><br>回答：It\'s＋月份＋(the)＋序數。',
        ex: [['What\'s the date today? November the second!', '今天幾月幾日？十一月二日！', 5], ['It\'s May the fifth.', '五月五日。']],
        q: [['mc', 'What\'s the ___ today? — It\'s November the second.', ['date', 'day', 'time', 'week'], '問日期：the date。'], ['order', 'What\'s the date today?', 'What\'s the date＋today？'], ['mc', 'What\'s the date today? — It\'s ___.', ['May the fifth', 'Monday', 'six o\'clock', 'May the five'], '日期：月份＋序數。']],
        r: ['mc', 'What ___ is it today? — It\'s Monday.', ['day', 'date', 'time', 'month'], '星期幾問 day，日期問 date。'] },
      { n: 'When is…?', p: '問「什麼時候」：<b>When is</b>…? 回答 It\'s＋時間。',
        ex: [['When is your birthday? It\'s on November the fourth.', '你生日什麼時候？十一月四日。'], ['When is the test? It\'s in two weeks.', '考試什麼時候？兩週後。', 5]],
        q: [['mc', '___ is your birthday?', ['When', 'What', 'Where', 'Who'], '問什麼時候：When。'], ['mc', 'When ___ the party?', ['is', 'are', 'do', 'am'], 'the party 一個：is。'], ['order', 'When is your birthday?', 'When＋is＋…？']],
        r: ['mc', '___ is the semester test? — It\'s in two weeks.', ['When', 'Where', 'Who', 'What day'], '問什麼時候：When。'] },
      { n: 'in＋月份', p: '只說月份：用 <b>in</b>：<b>in</b> November、<b>in</b> May。',
        ex: [['Some people have Thanksgiving in November.', '有些人在十一月過感恩節。', 5], ['My birthday is in May.', '我的生日在五月。']],
        q: [['mc', 'My birthday is ___ May.', ['in', 'on', 'at', 'to'], '月份用 in。'], ['fix', 'The test is on June.', 3, 'in', '只有月份用 in。'], ['order', 'My birthday is in May.', 'in＋月份。']],
        r: ['mc', 'We have a party ___ December.', ['in', 'on', 'at', 'to'], '月份用 in。'] },
      { n: 'on＋日期', p: '有「幾號」：用 <b>on</b>：<b>on</b> November the fourth、<b>on</b> May 5。',
        ex: [['It\'s on November the fourth.', '在十一月四日。', 5], ['The party is on Saturday, November the fourth.', '派對在十一月四日星期六。', 5]],
        q: [['mc', 'My birthday is ___ May the fifth.', ['on', 'in', 'at', 'to'], '有幾號用 on。'], ['fix', 'The party is in November the fourth.', 3, 'on', '有幾號用 on。'], ['mc', 'The test is ___ June 10.', ['on', 'in', 'at', 'to'], '有幾號用 on。']],
        r: ['mc', 'I was born ___ May 5.', ['on', 'in', 'at', 'to'], '有幾號用 on。'] },
      { n: '月份第一個字母大寫', p: '月份第一個字母一定<b>大寫</b>：January、February、March、April、May、June、July、August、September、October、November、December。',
        ex: [['January, February, March, April.', '一月、二月、三月、四月。', 5], ['September, October, November, December.', '九月、十月、十一月、十二月。', 5]],
        q: [['mc', '二月', ['February', 'Febuary', 'february', 'Feburary'], 'February（大寫，有兩個 r）。'], ['fix', 'My birthday is in july.', 4, 'July.', '月份要大寫。'], ['mc', '八月', ['August', 'august', 'Agust', 'Augest'], 'August（大寫）。']],
        r: ['mc', '十月', ['October', 'october', 'Octorber', 'Octobor'], 'October（大寫）。'] }] },
    { id: 'g7a_there', ic: '🏠', name: '存在訣', sub: 'There is/are（肯定、否定、問句）', forms: [
      { n: 'There is＋一個', p: '「有一個…」：<b>There is</b>＋一個人或東西＋地方。',
        ex: [['There is a big table in it.', '裡面有一張大桌子。', 2], ['There is a gray cat near the table.', '桌子旁邊有一隻灰貓。', 2]],
        q: [['mc', 'There ___ a big table in the room.', ['is', 'are', 'am', 'has'], '一張桌子：There is。'], ['order', 'There is a cat on the roof.', 'There is＋東西＋地方。'], ['fix', 'There are a cat near the table.', 1, 'is', '一隻貓：There is。']],
        r: ['mc', 'There ___ a bed in the bedroom.', ['is', 'are', 'am', 'has'], '一張床：There is。'] },
      { n: 'There are＋兩個以上', p: '「有好幾個…」：<b>There are</b>＋兩個以上。',
        ex: [['There are three parts.', '有三個部分。', 6], ['There are only three.', '只有三顆。', 2]],
        q: [['mc', 'There ___ three parts.', ['are', 'is', 'am', 'has'], '三個部分：There are。'], ['mc', 'There are two little ___.', ['mice', 'mouse', 'a mouse', 'mouses'], 'There are 後面接兩個以上。'], ['fix', 'There is six chairs.', 1, 'are', '六張椅子：There are。']],
        r: ['mc', 'There ___ cookies on the table.', ['are', 'is', 'am', 'has'], '餅乾（複數）：There are。'] },
      { n: '否定：There isn\'t / aren\'t', p: '「沒有」：<b>There isn\'t</b>＋一個；<b>There aren\'t</b>＋兩個以上（常用 any）。',
        ex: [['There isn\'t a cat in the house.', '房子裡沒有貓。'], ['There aren\'t any cookies.', '一塊餅乾都沒有。']],
        q: [['mc', 'There ___ a cat in the house.', ['isn\'t', 'aren\'t', 'don\'t', 'not'], '一隻：There isn\'t。'], ['mc', 'There ___ any cookies.', ['aren\'t', 'isn\'t', 'don\'t', 'not'], '兩個以上：There aren\'t。'], ['fix', 'There not a bed.', 1, 'isn\'t', '否定：There isn\'t a bed.']],
        r: ['mc', 'There ___ any people on the road.', ['aren\'t', 'isn\'t', 'don\'t', 'not'], '兩個以上：There aren\'t。'] },
      { n: '問句：Is there…?', p: '問「有沒有一個…」：<b>Is there</b>…? 回答 Yes, there is. / No, there isn\'t.',
        ex: [['Is there a cat in the kitchen? Yes, there is.', '廚房裡有貓嗎？有。'], ['Is there a shop near here? No, there isn\'t.', '這附近有商店嗎？沒有。']],
        q: [['order', 'Is there a cat in the kitchen?', 'Is there＋…？'], ['mc', 'Is there a bed in the room? — Yes, there ___.', ['is', 'are', 'has', 'isn\'t'], 'Is there 問，is 答。'], ['mc', 'Is there a shop near here? — No, there ___.', ['isn\'t', 'aren\'t', 'don\'t', 'not'], 'No, there isn\'t.']],
        r: ['mc', '___ there a cat on the roof?', ['Is', 'Are', 'Do', 'Has'], '一隻：Is there。'] },
      { n: '問句：Are there…?', p: '問「有沒有好幾個…」：<b>Are there</b>…? 回答 Yes, there are. / No, there aren\'t.',
        ex: [['Are there cookies on the table? Yes, there are.', '桌上有餅乾嗎？有。'], ['Are there any mice? No, there aren\'t.', '有老鼠嗎？沒有。']],
        q: [['mc', '___ there cookies on the table?', ['Are', 'Is', 'Do', 'Has'], '兩個以上：Are there。'], ['mc', 'Are there any mice? — No, there ___.', ['aren\'t', 'isn\'t', 'don\'t', 'not'], 'No, there aren\'t.'], ['fix', 'Is there two cats?', 0, 'Are', '兩隻貓：Are there。']],
        r: ['mc', 'Are there six chairs? — Yes, there ___.', ['are', 'is', 'aren\'t', 'have'], 'Yes, there are.'] },
      { n: '「有」不能說 There has', p: '說「某地方有」：用 <b>There is / There are</b>，不能說 There has。<br>「某人有」才用 have / has：Hu has a bike.',
        ex: [['There is a big stone on the ground.', '地上有一顆大石頭。'], ['His father has ten shops in town.', '他爸爸在鎮上有十家店。', 1]],
        q: [['fix', 'There has a book on the table.', 1, 'is', '地方「有」用 There is。'], ['mc', 'There ___ two cats on the roof.', ['are', 'have', 'has', 'is'], '兩隻：There are。'], ['mc', 'Nana ___ a cat.', ['has', 'there is', 'is', 'are'], '某人有：has。']],
        r: ['fix', 'There have two shops near here.', 1, 'are', '地方「有」用 There are。'] }] },
    // ===== 七下（2026-12-20 使用者「先把能適用的先寫起來」） =====
    { id: 'g7b_pres', ic: '🔁', name: '常行訣', sub: '現在簡單式（第三人稱單數 -s、has/have）', forms: [
      { n: '每天都做：動詞原形', p: '每天、常常做的事，用<b>現在簡單式</b>。主詞是 I、you、we、they：動詞用<b>原形</b>。',
        ex: [['I want to save my money.', '我想存錢。', 1], ['We play basketball every day.', '我們每天打籃球。']],
        q: [['mc', 'We ___ basketball every day.', ['play', 'plays', 'playing', 'are play'], 'we 用原形。'], ['mc', 'They ___ to school at seven.', ['go', 'goes', 'going', 'is go'], 'they 用原形。'], ['fix', 'I plays tennis on Sunday.', 1, 'play', 'I 用原形。']],
        r: ['mc', 'You ___ fast, Nana.', ['run', 'runs', 'running', 'are run'], 'you 用原形。'] },
      { n: 'he、she、it：動詞加 s', kw: ['says', 'wants'], p: '主詞是 <b>he、she、it</b> 或<b>一個人</b>（Kai、my father）：動詞要<b>加 s</b>。',
        ex: [['My father says it\'s a hundred dollars.', '我爸說要一百元。', 1], ['Big Cat wants the box.', '大貓想要那個箱子。', 1]],
        q: [['mc', 'Big Cat ___ the box.', ['wants', 'want', 'wanting', 'is want'], '一個人：動詞加 s。'], ['mc', 'Kai ___ to the sky.', ['listens', 'listen', 'listening', 'is listen'], 'Kai 一個人：listens。'], ['fix', 'My father say it is a hundred dollars.', 2, 'says', '一個人：says。']],
        r: ['mc', 'Nana ___ bread every day.', ['makes', 'make', 'making', 'is make'], '一個人：makes。'] },
      { n: 's、sh、ch、x、o 結尾加 es', kw: ['washes', 'goes'], p: '字尾是 <b>s、sh、ch、x、o</b>：加 <b>es</b>：watch → watch<b>es</b>、go → go<b>es</b>、do → do<b>es</b>、wash → wash<b>es</b>。',
        ex: [['Kai washes his face with cold water.', '阿凱用冷水洗臉。', 1], ['Hu goes to school with Kai.', '阿虎跟阿凱一起上學。']],
        q: [['mc', 'Kai ___ his face with cold water.', ['washes', 'washs', 'wash', 'washies'], 'wash 加 es。'], ['mc', 'Hu ___ to school at seven.', ['goes', 'gos', 'go', 'goies'], 'go 加 es。'], ['fix', 'She watchs TV after dinner.', 1, 'watches', 'watch 加 es。']],
        r: ['mc', 'Nana ___ her homework at night.', ['does', 'dos', 'do', 'doies'], 'do 加 es。'] },
      { n: '子音＋y：去 y 加 ies', kw: ['studies', 'plays'], p: '子音＋<b>y</b>：去 y 加 <b>ies</b>：study → stud<b>ies</b>、cry → cr<b>ies</b>、fly → fl<b>ies</b>。<br>⚠️ 母音＋y 直接加 s：play → play<b>s</b>。',
        ex: [['Kai studies the book every night.', '阿凱每天晚上研究那本書。'], ['Hu plays soccer after school.', '阿虎放學後踢足球。']],
        q: [['mc', 'Kai ___ the book every night.', ['studies', 'studys', 'study', 'studyes'], 'study：去 y 加 ies。'], ['mc', 'Hu ___ soccer after school.', ['plays', 'plaies', 'play', 'playes'], 'play 是母音＋y，直接加 s。'], ['fix', 'The baby crys at night.', 2, 'cries', 'cry：去 y 加 ies。']],
        r: ['mc', 'The bird ___ over the river.', ['flies', 'flys', 'fly', 'flyes'], 'fly：去 y 加 ies。'] },
      { n: 'have 和 has', p: '「有」：I、you、we、they 用 <b>have</b>；he、she、it、一個人用 <b>has</b>。',
        ex: [['His father has ten shops in town.', '他爸爸在鎮上有十家店。', 1], ['I have a son who is one of a kind.', '我有一個獨一無二的兒子。', 6]],
        q: [['mc', 'He ___ a tool in his glove.', ['has', 'have', 'haves', 'is have'], 'he 用 has。'], ['mc', 'We ___ five flags.', ['have', 'has', 'haves', 'are have'], 'we 用 have。'], ['fix', 'Nana have a fast heart.', 1, 'has', 'Nana 一個人：has。']],
        r: ['mc', 'Every heart ___ its own sound.', ['has', 'have', 'haves', 'is have'], 'every heart 一個：has。'] },
      { n: '否定：don\'t / doesn\'t＋原形', kw: ['don\'t', 'doesn\'t'], p: '不做：I、you、we、they 用 <b>don\'t</b>；he、she、it 用 <b>doesn\'t</b>。後面動詞一定用<b>原形</b>（不加 s）。',
        ex: [['I don\'t know.', '我不知道。', 1], ['Kai doesn\'t like fish.', '阿凱不喜歡魚。']],
        q: [['mc', 'I ___ know.', ['don\'t', 'doesn\'t', 'am not', 'not'], 'I 用 don\'t。'], ['mc', 'Kai ___ play video games.', ['doesn\'t', 'don\'t', 'isn\'t', 'not'], 'Kai 一個人：doesn\'t。'], ['fix', 'He doesn\'t likes fish.', 2, 'like', 'doesn\'t 後面用原形。']],
        r: ['mc', 'Wei doesn\'t ___ Kai.', ['like', 'likes', 'liking', 'to likes'], 'doesn\'t＋原形。'] },
      { n: '問句：Do / Does 放前面', p: '問「有沒有、會不會」：<b>Do</b>＋I/you/we/they；<b>Does</b>＋he/she/it。後面動詞用<b>原形</b>。',
        ex: [['Do we have to take him?', '我們一定要帶他嗎？', 1], ['Does Hu play soccer?', '阿虎踢足球嗎？']],
        q: [['mc', '___ we have to take him?', ['Do', 'Does', 'Are', 'Is'], 'we 用 Do。'], ['mc', '___ Kai like bread?', ['Does', 'Do', 'Is', 'Are'], 'Kai 一個人：Does。'], ['fix', 'Does she plays tennis?', 2, 'play', 'Does 後面用原形。']],
        r: ['order', 'Do you want to save money?', 'Do＋主詞＋原形…？'] },
      { n: '回答：Yes, … do / does', p: 'Do 問就用 do 答，Does 問就用 does 答：<br>Yes, I <b>do</b>. / No, he <b>doesn\'t</b>.',
        ex: [['Do you like bread? Yes, I do.', '你喜歡麵包嗎？喜歡。'], ['Does Wei like Kai? No, he doesn\'t.', '阿偉喜歡阿凱嗎？不喜歡。']],
        q: [['mc', 'Do you like bread? — Yes, I ___.', ['do', 'does', 'am', 'like'], 'Do 問，do 答。'], ['mc', 'Does Wei like Kai? — No, he ___.', ['doesn\'t', 'don\'t', 'isn\'t', 'not'], 'Does 問，doesn\'t 答。'], ['mc', 'Do they play baseball? — Yes, they ___.', ['do', 'does', 'are', 'play'], 'Yes, they do.']],
        r: ['mc', 'Does Nana run fast? — Yes, she ___.', ['does', 'do', 'is', 'runs'], 'Yes, she does.'] }] },
    { id: 'g7b_freq', ic: '📆', name: '頻數訣', sub: '頻率副詞、How often…?', forms: [
      { n: '頻率副詞由多到少', p: '<b>always</b>（總是）＞<b>usually</b>（通常）＞<b>often</b>（常常）＞<b>sometimes</b>（有時）＞<b>seldom</b>（很少）＞<b>never</b>（從不）。',
        ex: [['Seldom? Sometimes? Usually? Always?', '很少？有時？通常？總是？', 2], ['Kai was always the last one.', '阿凱總是最後一個。', 1]],
        q: [['mc', '100%（每次都）', ['always', 'usually', 'sometimes', 'never'], '每次都：always。'], ['mc', '0%（從來不）', ['never', 'seldom', 'sometimes', 'always'], '從來不：never。'], ['mc', '「很少」是哪一個？', ['seldom', 'often', 'usually', 'always'], '很少：seldom。']],
        r: ['mc', '「通常」是哪一個？', ['usually', 'seldom', 'never', 'sometimes'], '通常：usually。'] },
      { n: '放在一般動詞前面', kw: ['sometimes', 'always'], p: '頻率副詞放在<b>一般動詞前面</b>：Kai <b>always</b> listens. / I <b>never</b> eat fish.',
        ex: [['I never eat fish.', '我從不吃魚。'], ['Kai always gets up at five.', '阿凱總是五點起床。']],
        q: [['order', 'Kai always gets up at five.', '頻率副詞放在動詞前面。'], ['mc', '選出正確的句子', ['Hu often plays soccer.', 'Hu plays often soccer.', 'Often Hu soccer plays.', 'Hu plays soccer often always.'], 'often 放在 plays 前面。'], ['mc', 'Kai ___ up at five.', ['always gets', 'gets always', 'always get', 'get always'], 'always 放在動詞前面。']],
        r: ['order', 'Nana never eats fish.', 'never＋動詞。'] },
      { n: '放在 be 動詞後面', p: '遇到 <b>am / is / are</b>，頻率副詞放在<b>後面</b>：Kai <b>is always</b> the last one.',
        ex: [['Kai is always the last one.', '阿凱總是最後一個。', 1], ['Hu is never late.', '阿虎從不遲到。']],
        q: [['order', 'Hu is never late.', 'be 動詞＋never。'], ['mc', '選出正確的句子', ['Kai is always last.', 'Kai always is last.', 'Always Kai last is.', 'Kai is last always is.'], 'always 放在 is 後面。'], ['mc', 'Nana ___ fast.', ['is always', 'always is', 'always are', 'are always'], 'be 動詞後面才放 always。']],
        r: ['order', 'Wei is often angry.', 'is＋often。'] },
      { n: '問多常：How often…?', p: '問「多久一次」：<b>How often</b>＋do/does＋主詞＋原形…?<br>回答可以用頻率副詞或 once a week、every day。',
        ex: [['How often do you lose, Kai?', '阿凱，你多常輸？', 2], ['Once a week, the students fought with their Ways.', '學生一週用法術比一次。', 2]],
        q: [['mc', 'How ___ do you go to the park? — Twice a week.', ['often', 'old', 'many', 'long'], '問多常：How often。'], ['mc', 'How often ___ Hu play soccer?', ['does', 'do', 'is', 'are'], 'Hu 一個人：does。'], ['order', 'How often do you clean your room?', 'How often＋do＋主詞＋動詞？']],
        r: ['mc', 'How often do you read? — ___ a week.', ['Once', 'One', 'First', 'Ones'], '一週一次：once a week。'] },
      { n: '一次、兩次、三次', p: '<b>once</b>＝一次、<b>twice</b>＝兩次、three times＝三次。<br>once <b>a</b> week＝一週一次。',
        ex: [['Wei hit Hu once, twice.', '阿偉打了阿虎一下、兩下。', 2], ['I clean my room three times a week.', '我一週打掃房間三次。']],
        q: [['mc', '一週兩次：___ a week', ['twice', 'two', 'two once', 'second'], '兩次：twice。'], ['mc', '一天三次：three ___ a day', ['times', 'time', 'once', 'twice'], '三次：three times。'], ['fix', 'I go there one a week.', 3, 'once', '一次：once。']],
        r: ['mc', '一個月一次：___ a month', ['once', 'one', 'first', 'twice'], '一次：once。'] }] },
    { id: 'g7b_which', ic: '🔀', name: '擇一訣', sub: 'Which…? 問句', forms: [
      { n: 'Which＝哪一個', p: '在幾個裡面選一個：<b>Which</b>＋名詞？ Which shop…? Which book…?',
        ex: [['Which shops in Rain Town make pancakes?', '雨鎮哪幾家店做鬆餅？', 4], ['Which room is your favorite?', '你最喜歡哪個房間？', 2]],
        q: [['mc', '___ shops in Rain Town make pancakes?', ['Which', 'Who', 'Where', 'How'], '在幾家店裡選：Which。'], ['mc', 'Which ___ is your favorite?', ['room', 'rooms', 'a room', 'the rooms'], 'Which＋名詞。'], ['order', 'Which room is your favorite?', 'Which＋名詞＋is…？']],
        r: ['mc', '___ book do you like?', ['Which', 'Who', 'Where', 'How'], '選哪一本：Which。'] },
      { n: 'Which…, A or B?', p: '兩個裡面選一個：Which…, <b>A or B</b>?',
        ex: [['Which is bigger, a zebra or a lion?', '斑馬和獅子哪個大？', 2], ['Which do you like, tea or milk?', '茶和牛奶你喜歡哪個？']],
        q: [['mc', 'Which do you like, tea ___ milk?', ['or', 'and', 'but', 'so'], '兩個選一個用 or。'], ['order', 'Which is bigger, a zebra or a lion?', 'Which…, A or B？'], ['mc', '___ is faster, Nana or Hu?', ['Which', 'Where', 'How', 'When'], '兩個選一：Which。']],
        r: ['mc', 'Which is your bag, the red one ___ the black one?', ['or', 'and', 'but', 'so'], 'A or B。'] },
      { n: '回答 Which：直接說選哪個', p: '回答 Which 問句，直接說出選的那一個，常用 <b>the … one</b>。',
        ex: [['Which bag is yours? The red one.', '哪個包包是你的？紅色那個。'], ['Which do you like, tea or milk? Milk.', '茶和牛奶你喜歡哪個？牛奶。']],
        q: [['mc', 'Which bag is yours? — The red ___.', ['one', 'ones', 'it', 'bag one'], '一個：the red one。'], ['mc', 'Which do you like, tea or milk? — ___', ['Milk.', 'Yes, I do.', 'No, I don\'t.', 'Yes, it is.'], 'Which 問句不能用 Yes/No 回答。'], ['mc', 'Which shoes are yours? — The black ___.', ['ones', 'one', 'it', 'shoe'], '兩個以上：the black ones。']],
        r: ['mc', 'Which is faster, Nana or Hu? — ___', ['Nana is.', 'Yes, she is.', 'No, he isn\'t.', 'Yes.'], 'Which 問句直接回答選哪個。'] }] },
    { id: 'g7b_cost', ic: '💰', name: '價錢訣', sub: 'How much（問價錢）、代名詞 one/ones', forms: [
      { n: '問價錢：How much is…?', p: '問一樣東西多少錢：<b>How much is</b>＋一樣東西？<br>回答：It\'s＋錢。',
        ex: [['How much is the ticket? It\'s a hundred dollars.', '票多少錢？一百元。', 1], ['How much is this coat?', '這件外套多少錢？']],
        q: [['mc', 'How ___ is the ticket?', ['much', 'many', 'often', 'old'], '問價錢：How much。'], ['mc', 'How much is this coat? — ___ two hundred dollars.', ['It\'s', 'They\'re', 'This', 'Its'], '一樣東西：It\'s。'], ['order', 'How much is this coat?', 'How much＋is＋東西？']],
        r: ['mc', 'How much ___ the cake?', ['is', 'are', 'do', 'does'], '一個蛋糕：is。'] },
      { n: '兩個以上：How much are…?', p: '東西是兩個以上：<b>How much are</b>…? 回答 They\'re＋錢。',
        ex: [['How much are these shoes? They\'re five hundred dollars.', '這雙鞋多少錢？五百元。'], ['How much are the pancakes?', '鬆餅多少錢？']],
        q: [['mc', 'How much ___ these shoes?', ['are', 'is', 'do', 'does'], 'shoes 兩個以上：are。'], ['mc', 'How much are the pancakes? — ___ fifty dollars.', ['They\'re', 'It\'s', 'This', 'Its'], '兩個以上：They\'re。'], ['fix', 'How much is these eggs?', 2, 'are', 'eggs 兩個以上：are。']],
        r: ['mc', 'How much are the books? — ___ ninety dollars.', ['They\'re', 'It\'s', 'This is', 'Its'], 'They\'re。'] },
      { n: 'How much does … cost?', p: '也可以用 <b>cost</b>：How much <b>does</b>＋東西＋<b>cost</b>?',
        ex: [['How much does a ticket to the big baseball game cost?', '大棒球賽的票要多少錢？', 1], ['It costs a hundred dollars.', '要一百元。']],
        q: [['order', 'How much does a ticket cost?', 'How much＋does＋東西＋cost？'], ['mc', 'How much ___ the coat cost?', ['does', 'do', 'is', 'are'], '一件外套：does。'], ['mc', 'The ticket ___ a hundred dollars.', ['costs', 'is cost', 'costing', 'are cost'], '一張票：costs。']],
        r: ['mc', 'How much does it ___?', ['cost', 'costs', 'costing', 'is'], 'does 後面用原形 cost。'] },
      { n: 'one＝前面說過的那一個', p: '不想重複名詞，用 <b>one</b> 代替<b>一個</b>：I like the red bag, not the black <b>one</b>.',
        ex: [['The one with the gift for the Hero List.', '裝英雄榜禮物的那一個。', 1], ['This one? Not so long ago.', '這一幅？沒很久以前。', 5]],
        q: [['mc', 'I don\'t like this bag. I like that ___.', ['one', 'ones', 'it', 'they'], '代替一個包包：one。'], ['mc', 'My pen is old. I need a new ___.', ['one', 'ones', 'it', 'them'], '代替一枝筆：one。'], ['fix', 'I like the red bag, not the black ones.', 8, 'one', '一個包包：one。']],
        r: ['mc', 'Which coat do you want? — The gray ___.', ['one', 'ones', 'it', 'they'], '一件：one。'] },
      { n: 'ones＝前面說過的那些', kw: ['ones'], p: '代替<b>兩個以上</b>，用 <b>ones</b>：These shoes are old. I want new <b>ones</b>.',
        ex: [['These shoes are old. I want new ones.', '這雙鞋舊了，我想要新的。'], ['I like the red ones.', '我喜歡紅色的那些。']],
        q: [['mc', 'These shoes are old. I want new ___.', ['ones', 'one', 'it', 'them'], '代替鞋子（兩個以上）：ones。'], ['mc', 'I don\'t like the brown eggs. I like the white ___.', ['ones', 'one', 'it', 'they'], '代替兩個以上：ones。'], ['fix', 'My books are old. I need new one.', 7, 'ones', '兩本以上：ones。']],
        r: ['mc', 'Which flags are ours? — The red ___.', ['ones', 'one', 'it', 'flag'], '兩個以上：ones。'] }] },
    { id: 'g7b_count', ic: '🥚', name: '計量訣', sub: '可數／不可數名詞、How many / How much、量詞', forms: [
      { n: '可數名詞：可以加 s', kw: ['flags', 'an', 'egg', 'ten'], p: '可以一個一個數的：egg、flag、book…，兩個以上要<b>加 s</b>，一個前面加 a / an。<br>⚠️ 不規則：man → men、child → children。',
        ex: [['You look for ten red flags.', '你們要找十面紅旗。', 5], ['Add an egg and a glass of milk.', '加一顆蛋和一杯牛奶。', 4]],
        q: [['mc', 'You look for ten red ___.', ['flags', 'flag', 'a flag', 'flages'], 'flag 可數：flags。'], ['mc', 'Add ___ egg.', ['an', 'a', 'some a', 'two'], '一顆蛋：an egg。'], ['fix', 'There are five young man inside.', 4, 'men', 'man 的複數：men。']],
        r: ['mc', 'We have six ___.', ['flags', 'flag', 'a flag', 'flages'], '可數：加 s。'] },
      { n: '不可數名詞：不加 s、不加 a', p: '不能一個一個數的：<b>milk、water、flour、sugar、salt、money、rice、bread</b>…，<b>不加 s</b>，也<b>不加 a</b>。',
        ex: [['Add a little salt and a little sugar.', '加一點鹽和一點糖。', 4], ['I want to save my money.', '我想存錢。', 1]],
        q: [['mc', 'Add a little ___.', ['salt', 'salts', 'a salt', 'a salts'], 'salt 不可數：不加 s。'], ['mc', 'I want to save my ___.', ['money', 'moneys', 'a money', 'a moneys'], 'money 不可數。'], ['fix', 'Add some sugars.', 2, 'sugar.', 'sugar 不可數，不加 s。']],
        r: ['mc', 'I drink ___ every day.', ['milk', 'milks', 'a milk', 'an milk'], 'milk 不可數。'] },
      { n: '數量：How many＋可數', p: '問幾個：<b>How many</b>＋可數名詞（加 s）＋…?',
        ex: [['How many little rats are in my kitchen today?', '今天我廚房裡有幾隻小老鼠？', 4], ['How many flags do you have?', '你們有幾面旗子？']],
        q: [['mc', 'How ___ flags do you have?', ['many', 'much', 'often', 'old'], 'flags 可數：How many。'], ['mc', 'How many ___ are in the kitchen?', ['rats', 'rat', 'a rat', 'rates'], 'How many 後面加 s。'], ['order', 'How many flags do you have?', 'How many＋名詞s＋…？']],
        r: ['mc', 'How ___ eggs do we need?', ['many', 'much', 'often', 'long'], 'eggs 可數：How many。'] },
      { n: '多少：How much＋不可數', p: '問多少（不可數）：<b>How much</b>＋不可數名詞（不加 s）＋…?',
        ex: [['How much flour do you need?', '你需要多少麵粉？'], ['How much money do you have?', '你有多少錢？']],
        q: [['mc', 'How ___ flour do you need?', ['much', 'many', 'often', 'old'], 'flour 不可數：How much。'], ['mc', 'How much ___ do you have?', ['money', 'moneys', 'a money', 'coin'], 'How much＋不可數。'], ['fix', 'How many milk do you want?', 1, 'much', 'milk 不可數：How much。']],
        r: ['mc', 'How ___ sugar do you want?', ['much', 'many', 'often', 'long'], 'sugar 不可數：How much。'] },
      { n: '量詞：a glass of、a piece of', p: '不可數的東西用「量詞」來數：<b>a glass of</b> milk（一杯）、<b>a piece of</b> paper（一張）、<b>a bag of</b> flour（一袋）。兩個以上加在量詞上：two glass<b>es</b> of milk。',
        ex: [['Add an egg and a glass of milk.', '加一顆蛋和一杯牛奶。', 4], ['Put in a round piece of batter.', '放進一塊圓圓的麵糊。', 4]],
        q: [['mc', 'Add a ___ of milk.', ['glass', 'piece', 'bag', 'glasses'], '一杯牛奶：a glass of milk。'], ['mc', 'I need two ___ of paper.', ['pieces', 'piece', 'pieces of', 'piece of'], '兩張紙：two pieces of paper。'], ['fix', 'Two glass of water, please.', 1, 'glasses', '兩杯：two glasses of。']],
        r: ['mc', 'There is a ___ of flour in the corner.', ['bag', 'piece', 'glass', 'bags'], '一袋麵粉：a bag of flour。'] },
      { n: 'a lot of、some 兩種都能用', p: '<b>a lot of</b>（很多）、<b>some</b>（一些）後面接可數（加 s）或不可數都可以。<br>a little＋不可數；a few＋可數。',
        ex: [['A lot of food.', '很多食物。', 6], ['A few flies were flying around them.', '有幾隻蒼蠅在旁邊飛。', 4]],
        q: [['mc', 'Add a ___ salt.', ['little', 'few', 'many', 'lot'], '鹽不可數：a little。'], ['mc', 'A ___ flies were flying around.', ['few', 'little', 'much', 'lot'], 'flies 可數：a few。'], ['mc', 'There is a lot ___ food.', ['of', 'many', 'much', 'a'], 'a lot of。']],
        r: ['mc', 'I have a ___ friends in River City.', ['few', 'little', 'much', 'lot'], 'friends 可數：a few。'] }] },
    { id: 'g7b_why', ic: '❓', name: '因由訣', sub: 'Why…? / because（康軒另教 so）', forms: [
      { n: '問為什麼：Why…?', p: '問原因：<b>Why</b>＋問句？ Why are you…? Why do you…?',
        ex: [['Why are you helping me?', '你為什麼幫我？', 3], ['Why can\'t you use a Way?', '你為什麼不能用法術？', 3]],
        q: [['mc', '___ are you helping me?', ['Why', 'Who', 'Which', 'Where'], '問原因：Why。'], ['order', 'Why are you helping me?', 'Why＋are＋you…？'], ['mc', 'Why ___ you like pancakes?', ['do', 'does', 'are', 'is'], 'you 用 do。']],
        r: ['mc', '___ is Kai so happy?', ['Why', 'Who', 'Which', 'How many'], '問原因：Why。'] },
      { n: '回答：Because…', nogen: 1, p: '回答原因用 <b>Because</b>＋句子。',
        ex: [['Because nobody is helping you.', '因為沒有人幫你。', 3], ['Why is he sad? Because he lost the game.', '他為什麼難過？因為他輸了。']],
        q: [['mc', 'Why are you helping me? — ___ nobody is helping you.', ['Because', 'So', 'And', 'But'], '回答原因：Because。'], ['order', 'Because nobody is helping you.', 'Because＋句子。'], ['mc', 'Why is Hu tired? — Because he ___ all day.', ['works', 'work', 'working', 'is work'], 'he 用 works。']],
        r: ['mc', 'Why is Kai happy? — ___ he won.', ['Because', 'So', 'Why', 'But'], '回答用 Because。'] },
      { n: 'because 連兩句', nogen: 1, p: '<b>because</b>（因為）放在<b>原因</b>前面：Kai is tired <b>because</b> he works hard.',
        ex: [['Hu went first, because he was strong.', '阿虎走第一個，因為他很壯。', 5], ['I can\'t go because it\'s raining.', '因為在下雨，我不能去。']],
        q: [['mc', 'Hu went first, ___ he was strong.', ['because', 'so', 'but', 'or'], '後面是原因：because。'], ['order', 'I can\'t go because it\'s raining.', 'because＋原因。'], ['mc', 'Kai is tired ___ he works hard.', ['because', 'so', 'or', 'but'], '原因前面用 because。']],
        r: ['mc', 'Nana is happy ___ her cake is good.', ['because', 'so', 'or', 'but'], '原因：because。'] },
      { n: 'so＝所以（放結果前面）', nogen: 1, p: '<b>so</b>（所以）放在<b>結果</b>前面：It was raining, <b>so</b> we stayed home.<br>⚠️ because 和 so 不能放在同一句。',
        ex: [['So he is at the bottom again.', '所以他又是最後一名了。', 2], ['It was raining, so they ran under the roof.', '在下雨，所以他們跑到屋簷下。']],
        q: [['mc', 'It was raining, ___ they ran under the roof.', ['so', 'because', 'or', 'but'], '後面是結果：so。'], ['mc', 'Kai was hungry, ___ he ate a pancake.', ['so', 'because', 'or', 'why'], '結果：so。'], ['fix', 'Because it was cold, so I stayed home.', 4, '（拿掉 so）', 'because 和 so 不能一起用。']],
        r: ['mc', 'Hu is strong, ___ he can lift the stone.', ['so', 'because', 'or', 'but'], '結果前面用 so。'] }] },
    { id: 'g7b_whose', ic: '🎒', name: '歸屬訣', sub: 'Whose…?、所有格代名詞 mine/yours…', forms: [
      { n: '問是誰的：Whose…?', p: '問「是誰的」：<b>Whose</b>＋名詞＋is this / are these?',
        ex: [['Whose picture is this?', '這是誰的照片？', 3], ['Whose bag is that?', '那是誰的包包？']],
        q: [['mc', '___ picture is this?', ['Whose', 'Who', 'Who\'s', 'Where'], '問是誰的：Whose。'], ['order', 'Whose picture is this?', 'Whose＋名詞＋is this？'], ['mc', 'Whose shoes ___ these?', ['are', 'is', 'am', 'do'], 'shoes 兩個以上：are。']],
        r: ['mc', '___ book is that? — It\'s Kai\'s.', ['Whose', 'Who', 'Who\'s', 'What'], '問是誰的：Whose。'] },
      { n: 'whose 和 who\'s 不一樣', p: '<b>whose</b>＝誰的；<b>who\'s</b>＝who is（是誰）。念起來一樣，意思不同！',
        ex: [['Whose bag is this?', '這是誰的包包？'], ['Who\'s that man?', '那個人是誰？']],
        q: [['mc', '___ that man? — He\'s Big Cat.', ['Who\'s', 'Whose', 'Who', 'Which'], '那是誰：Who\'s（who is）。'], ['mc', '___ bag is this? — It\'s mine.', ['Whose', 'Who\'s', 'Who', 'How'], '誰的包包：Whose。'], ['fix', 'Who\'s picture is this?', 0, 'Whose', '誰的照片：Whose。']],
        r: ['mc', '___ your teacher?', ['Who\'s', 'Whose', 'Which', 'What'], '是誰：Who\'s。'] },
      { n: 'mine＝我的（東西）', p: '<b>mine</b>＝my＋東西（我的那個），後面<b>不接</b>名詞：It\'s my bag. ＝ It\'s <b>mine</b>.',
        ex: [['Whose bag is this? It\'s mine.', '這是誰的包包？是我的。'], ['The book is mine.', '這本書是我的。']],
        q: [['mc', 'Whose bag is this? — It\'s ___.', ['mine', 'my', 'me', 'I'], '我的（後面沒名詞）：mine。'], ['mc', 'This is ___ bag.', ['my', 'mine', 'me', 'I'], '後面有名詞：my。'], ['fix', 'The book is my.', 3, 'mine.', '後面沒有名詞：mine。']],
        r: ['mc', 'That coat is ___.', ['mine', 'my', 'me', 'I'], '我的：mine。'] },
      { n: 'yours、his、hers', p: '你的 → <b>yours</b>；他的 → <b>his</b>（一樣）；她的 → <b>hers</b>。',
        ex: [['Is this yours?', '這是你的嗎？'], ['The flag is hers.', '那面旗是她的。']],
        q: [['mc', 'Is this bag ___?', ['yours', 'your', 'you', 'you\'s'], '你的：yours。'], ['mc', 'Nana has a cake. The cake is ___.', ['hers', 'her', 'she', 'her\'s'], '她的：hers。'], ['fix', 'Is this book your?', 3, 'yours', '後面沒有名詞：yours。']],
        r: ['mc', 'Wei has a glove. The glove is ___.', ['his', 'he', 'him', 'he\'s'], '他的：his。'] },
      { n: 'ours、theirs', p: '我們的 → <b>ours</b>；他們的 → <b>theirs</b>。',
        ex: [['The dog is theirs.', '那隻狗是他們的。'], ['The red flags are ours.', '紅旗是我們的。']],
        q: [['mc', 'The red flags are ___.', ['ours', 'our', 'us', 'we'], '我們的：ours。'], ['mc', 'Hu and Nana have a dog. The dog is ___.', ['theirs', 'their', 'them', 'they'], '他們的：theirs。'], ['fix', 'This house is our.', 3, 'ours.', '後面沒有名詞：ours。']],
        r: ['mc', 'Those books are ___.', ['theirs', 'their', 'them', 'there'], '他們的：theirs。'] }] },
    { id: 'g7b_past', ic: '⏪', name: '往事訣', sub: '過去式：be 動詞、規則動詞、Did…?', forms: [
      { n: '過去的 be：was', p: '過去「是、在」：I、he、she、it、一個人用 <b>was</b>。',
        ex: [['He was here.', '他來過這裡。', 3], ['His heart was beating very fast.', '他的心跳得很快。', 1]],
        q: [['mc', 'He ___ here yesterday.', ['was', 'were', 'is', 'are'], '過去、一個人：was。'], ['mc', 'I ___ at home last night.', ['was', 'were', 'am', 'be'], 'I 的過去：was。'], ['fix', 'Kai were the last one.', 1, 'was', 'Kai 一個人：was。']],
        r: ['mc', 'It ___ cold yesterday.', ['was', 'were', 'is', 'be'], 'it 的過去：was。'] },
      { n: '過去的 be：were', p: 'you、we、they、兩個以上用 <b>were</b>。',
        ex: [['Then who were they?', '那他們是誰？', 2], ['The windows were dirty.', '窗戶很髒。', 4]],
        q: [['mc', 'Then who ___ they?', ['were', 'was', 'is', 'be'], 'they 的過去：were。'], ['mc', 'The windows ___ dirty yesterday.', ['were', 'was', 'are', 'is'], '兩個以上的過去：were。'], ['fix', 'We was at the market.', 1, 'were', 'we 用 were。']],
        r: ['mc', 'You ___ right, Kai.', ['were', 'was', 'is', 'be'], 'you 的過去：were。'] },
      { n: '規則動詞：加 ed', kw: ['opened', 'started'], p: '過去做的事，大部分動詞<b>加 ed</b>：listen → listen<b>ed</b>、open → open<b>ed</b>、start → start<b>ed</b>。',
        ex: [['Kai opened his eyes.', '阿凱張開眼睛。', 1], ['A new semester started.', '新學期開始了。', 1]],
        q: [['mc', 'Kai ___ his eyes an hour ago.', ['opened', 'open', 'opens', 'opening'], '過去：opened。'], ['mc', 'The head teacher ___ to him yesterday.', ['listened', 'listen', 'listens', 'listening'], '過去：listened。'], ['fix', 'A new semester start yesterday.', 3, 'started', '過去要加 ed。']],
        r: ['mc', 'Everyone ___ at Kai yesterday.', ['looked', 'look', 'looks', 'looking'], '過去：looked。'] },
      { n: 'e 結尾只加 d', kw: ['closed', 'smiled', 'opened'], p: '字尾是 <b>e</b>：只加 <b>d</b>：close → close<b>d</b>、smile → smile<b>d</b>、live → live<b>d</b>。',
        ex: [['Kai closed his eyes.', '阿凱閉上眼睛。', 4], ['He smiled and opened his hands.', '他笑了笑，打開雙手。', 2]],
        q: [['mc', 'Kai ___ his eyes last night.', ['closed', 'closeed', 'close', 'closes'], 'close 加 d。'], ['mc', 'He ___ at Nana yesterday.', ['smiled', 'smileed', 'smile', 'smiles'], 'smile 加 d。'], ['fix', 'They liveed in Rain Town.', 1, 'lived', 'live 只加 d。']],
        r: ['mc', 'We ___ the box last night.', ['moved', 'moveed', 'move', 'moves'], 'move 加 d。'] },
      { n: '子音＋y：去 y 加 ied', kw: ['worried', 'played'], p: '子音＋<b>y</b>：去 y 加 <b>ied</b>：worry → worr<b>ied</b>、try → tr<b>ied</b>、cry → cr<b>ied</b>。<br>母音＋y 直接加 ed：play → play<b>ed</b>。',
        ex: [['But Kai still worried.', '可是阿凱還是很擔心。', 3], ['They played games after school.', '他們放學後玩遊戲。']],
        q: [['mc', 'But Kai still ___.', ['worried', 'worryed', 'worry', 'worrys'], 'worry：去 y 加 ied。'], ['mc', 'They ___ games yesterday.', ['played', 'plaied', 'play', 'plays'], 'play 是母音＋y：played。'], ['fix', 'He tryed again.', 1, 'tried', 'try：去 y 加 ied。']],
        r: ['mc', 'The baby ___ all night.', ['cried', 'cryed', 'cry', 'crys'], 'cry：去 y 加 ied。'] },
      { n: '短音＋子音：重複字尾加 ed', kw: ['mopped', 'stepped'], p: '短母音＋一個子音：<b>重複最後一個字母</b>再加 ed：stop → sto<b>pped</b>、mop → mo<b>pped</b>、step → ste<b>pped</b>。',
        ex: [['He mopped the floor of the gym.', '他拖了體育館的地板。', 2], ['He stepped to the left.', '他往左跨一步。', 6]],
        q: [['mc', 'He ___ the floor of the gym yesterday.', ['mopped', 'moped', 'mop', 'mops'], 'mop 重複 p。'], ['mc', 'He ___ to the left a minute ago.', ['stepped', 'steped', 'step', 'steps'], 'step 重複 p。'], ['fix', 'The rain stoped.', 2, 'stopped.', 'stop 重複 p。']],
        r: ['mc', 'The car ___ near the school yesterday.', ['stopped', 'stoped', 'stop', 'stops'], 'stop 重複 p。'] },
      { n: '否定：didn\'t＋原形', p: '過去沒做：<b>didn\'t（did not）＋原形</b>。不管主詞是誰都一樣，動詞<b>不加 ed</b>。',
        ex: [['Kai did not answer.', '阿凱沒有回答。', 1], ['I didn\'t see them.', '我沒看到他們。', 2]],
        q: [['mc', 'I ___ see them yesterday.', ['didn\'t', 'wasn\'t', 'don\'t', 'doesn\'t'], '過去沒做：didn\'t。'], ['mc', 'They did not ___ it.', ['find', 'found', 'finds', 'finding'], 'did not＋原形。'], ['fix', 'Kai didn\'t answered.', 2, 'answer.', 'didn\'t 後面用原形。']],
        r: ['mc', 'She ___ get better last week.', ['didn\'t', 'wasn\'t', 'doesn\'t', 'don\'t'], '過去沒有：didn\'t。'] },
      { n: '問句：Did＋主詞＋原形？', p: '問「過去有沒有」：<b>Did</b>＋主詞＋<b>原形</b>…? 回答 Yes, … did. / No, … didn\'t.',
        ex: [['Did you hear?', '你聽說了嗎？', 5], ['Did you know my father?', '你認識我爸爸嗎？', 6]],
        q: [['mc', '___ you hear the news yesterday?', ['Did', 'Were', 'Do', 'Are'], '過去問句：Did。'], ['order', 'Did you know my father?', 'Did＋主詞＋原形？'], ['fix', 'Did you heard?', 2, 'hear?', 'Did 後面用原形。']],
        r: ['mc', 'Did Hu win? — No, he ___.', ['didn\'t', 'doesn\'t', 'wasn\'t', 'don\'t'], 'Did 問，didn\'t 答。'] }] },
    { id: 'g7b_irr', ic: '🌀', name: '變形訣', sub: '不規則動詞過去式', forms: [
      { n: 'go → went、come → came', p: '不規則的過去式要背：go → <b>went</b>、come → <b>came</b>。',
        ex: [['They went to River Street.', '他們去了河街。', 4], ['In April, a woman came to Rain Town.', '四月，一個女人來到雨鎮。', 3]],
        q: [['mc', 'They ___ to River Street yesterday.', ['went', 'goed', 'go', 'goes'], 'go 的過去：went。'], ['mc', 'A woman ___ to Rain Town last April.', ['came', 'comed', 'come', 'comes'], 'come 的過去：came。'], ['fix', 'Kai goed home.', 1, 'went', 'go 的過去：went。']],
        r: ['mc', 'Hu ___ to the gym last week.', ['went', 'goed', 'go', 'gone'], 'go 的過去：went。'] },
      { n: 'see → saw、hear → heard', p: 'see → <b>saw</b>、hear → <b>heard</b>。',
        ex: [['Then Kai heard voices.', '然後阿凱聽到說話聲。', 1], ['The painter saw this young man.', '畫家看過這個年輕人。', 5]],
        q: [['mc', 'Kai ___ voices last night.', ['heard', 'heared', 'hear', 'hears'], 'hear 的過去：heard。'], ['mc', 'The painter ___ the young man last year.', ['saw', 'seed', 'see', 'seen'], 'see 的過去：saw。'], ['fix', 'I seed a black cat.', 1, 'saw', 'see 的過去：saw。']],
        r: ['mc', 'I ___ it. It was a small sound.', ['heard', 'heared', 'hear', 'hearing'], 'hear 的過去：heard。'] },
      { n: 'get → got、take → took', p: 'get → <b>got</b>、take → <b>took</b>。',
        ex: [['He took the box.', '他拿走了箱子。', 3], ['Kai got up at five o\'clock.', '阿凱五點起床。', 1]],
        q: [['mc', 'He ___ the box yesterday.', ['took', 'taked', 'take', 'takes'], 'take 的過去：took。'], ['mc', 'Kai ___ up at five yesterday.', ['got', 'getted', 'get', 'gets'], 'get 的過去：got。'], ['fix', 'Kai taked care of her.', 1, 'took', 'take 的過去：took。']],
        r: ['mc', 'Kai ___ out the trash last night.', ['took', 'taked', 'take', 'takes'], 'take 的過去：took。'] },
      { n: 'say → said、tell → told', p: 'say → <b>said</b>、tell → <b>told</b>。',
        ex: [['Kai told the teachers about the two men.', '阿凱把那兩個人的事告訴老師。', 2], ['The head teacher said, "You pass."', '校長說：「你過了。」']],
        q: [['mc', 'Kai ___ the teachers yesterday.', ['told', 'telled', 'tell', 'tells'], 'tell 的過去：told。'], ['mc', 'Yesterday, Nana ___ yes.', ['said', 'sayed', 'say', 'says'], 'say 的過去：said。'], ['fix', 'Ying telled Kai stories.', 1, 'told', 'tell 的過去：told。']],
        r: ['mc', 'The teacher ___ nothing.', ['said', 'sayed', 'say', 'saying'], 'say 的過去：said。'] },
      { n: 'run → ran、sit → sat', p: 'run → <b>ran</b>、sit → <b>sat</b>、stand → <b>stood</b>。',
        ex: [['They ran under the roof.', '他們跑到屋簷下。', 1], ['Kai sat down and closed his eyes.', '阿凱坐下，閉上眼睛。', 1]],
        q: [['mc', 'They ___ under the roof yesterday.', ['ran', 'runned', 'run', 'runs'], 'run 的過去：ran。'], ['mc', 'Kai ___ down an hour ago.', ['sat', 'sitted', 'sit', 'sits'], 'sit 的過去：sat。'], ['fix', 'A man standed by the stove.', 2, 'stood', 'stand 的過去：stood。']],
        r: ['mc', 'Nana ___ up the hill yesterday.', ['ran', 'runned', 'run', 'runs'], 'run 的過去：ran。'] },
      { n: 'give → gave、bring → brought', p: 'give → <b>gave</b>、bring → <b>brought</b>、buy → <b>bought</b>。',
        ex: [['He brought her hot tea.', '他帶熱茶給她。', 3], ['Now he gave it to the dog.', '現在他把它給了狗。', 5]],
        q: [['mc', 'He ___ her hot tea last night.', ['brought', 'bringed', 'bring', 'brings'], 'bring 的過去：brought。'], ['mc', 'He ___ it to the dog yesterday.', ['gave', 'gived', 'give', 'gives'], 'give 的過去：gave。'], ['fix', 'I buyed a coat.', 1, 'bought', 'buy 的過去：bought。']],
        r: ['mc', 'What did you ___ me?', ['give', 'gave', 'gives', 'given'], 'did 後面用原形 give。'] },
      { n: 'find → found、lose → lost', p: 'find → <b>found</b>、lose → <b>lost</b>、win → <b>won</b>。',
        ex: [['He found the box.', '他找到箱子。', 4], ['We lost by one flag.', '我們差一面旗輸了。', 5]],
        q: [['mc', 'He ___ the box last week.', ['found', 'finded', 'find', 'finds'], 'find 的過去：found。'], ['mc', 'We ___ by one flag yesterday.', ['lost', 'losed', 'lose', 'loses'], 'lose 的過去：lost。'], ['fix', 'Kai winned five fights.', 1, 'won', 'win 的過去：won。']],
        r: ['mc', 'An old farmer ___ his chickens last week.', ['lost', 'losed', 'lose', 'loses'], 'lose 的過去：lost。'] },
      { n: 'do → did、have → had、make → made', p: 'do → <b>did</b>、have → <b>had</b>、make → <b>made</b>。',
        ex: [['He did the dishes in the school kitchen.', '他在學校廚房洗碗。', 2], ['After one hour, they had five flags.', '一小時後他們有五面旗。', 5]],
        q: [['mc', 'He ___ the dishes last night.', ['did', 'doed', 'do', 'does'], 'do 的過去：did。'], ['mc', 'They ___ five flags yesterday.', ['had', 'haved', 'have', 'has'], 'have 的過去：had。'], ['fix', 'Nana maked pancakes.', 1, 'made', 'make 的過去：made。']],
        r: ['mc', 'Someone ___ pancakes last night.', ['made', 'maked', 'make', 'makes'], 'make 的過去：made。'] }] },
    // ===== 八上 =====
    { id: 'g8a_wthr', ic: '🌦️', name: '風雨訣', sub: '天氣問句與回答', forms: [
      { n: '問天氣：How\'s the weather?', nogen: 1, p: '問天氣：<b>How\'s the weather</b>（in＋地方）? 或 <b>What\'s the weather like</b>?',
        ex: [['How\'s the weather in River City?', '河城天氣怎麼樣？'], ['What\'s the weather like today?', '今天天氣如何？']],
        q: [['mc', '___ the weather in River City?', ['How\'s', 'What\'s', 'Who\'s', 'Where\'s'], 'How\'s the weather？'], ['mc', 'What\'s the weather ___ today?', ['like', 'how', 'is', 'it'], 'What\'s the weather like？'], ['order', 'How\'s the weather in River City?', 'How\'s the weather＋in 地方？']],
        r: ['mc', 'What\'s the weather ___ in spring?', ['like', 'how', 'look', 'it'], 'What\'s the weather like？'] },
      { n: '回答：It\'s＋天氣形容詞', p: '回答天氣用 <b>It\'s</b>＋sunny / windy / cloudy / rainy / hot / cold。主詞一定是 <b>it</b>。',
        ex: [['In spring it was windy.', '春天風很大。', 1], ['In summer it was hot and sunny.', '夏天又熱又晴朗。', 1]],
        q: [['mc', 'How\'s the weather? — ___ sunny.', ['It\'s', 'They\'re', 'This', 'Its'], '天氣的主詞用 it。'], ['mc', 'In spring it was ___.', ['windy', 'wind', 'winds', 'a wind'], '形容天氣：windy。'], ['fix', 'Today is very rain.', 3, 'rainy.', '形容詞：rainy。']],
        r: ['mc', 'It\'s ___ today. The rain is heavy.', ['rainy', 'rain', 'sun', 'snow'], '下雨的：rainy。'] },
      { n: '名詞變天氣形容詞：加 y', kw: ['sunny', 'cloudy', 'windy'], p: 'sun → sun<b>ny</b>、wind → wind<b>y</b>、cloud → cloud<b>y</b>、rain → rain<b>y</b>、snow → snow<b>y</b>。',
        ex: [['It was hot and sunny.', '又熱又晴朗。', 1], ['It\'s cloudy and windy.', '多雲又有風。']],
        q: [['mc', 'It was hot and ___.', ['sunny', 'suny', 'sun', 'sunning'], 'sun 重複 n 加 y。'], ['mc', 'It\'s ___ today.', ['cloudy', 'cloud', 'clouds', 'cloudly'], 'cloud 加 y。'], ['fix', 'It is suny today.', 2, 'sunny', 'sun → sunny。']],
        r: ['mc', 'It\'s ___ in the mountains.', ['snowy', 'snow', 'snowly', 'snows'], 'snow 加 y。'] }] },
    { id: 'g8a_give', ic: '🎁', name: '授與訣', sub: '授與動詞 give A B / give B to A', forms: [
      { n: 'give＋人＋東西', kw: ['gave', 'each', 'team', 'map', 'them', 'gift'], p: '給某人某物：<b>give＋人＋東西</b>。同類：show、tell、send、bring、buy。',
        ex: [['A man at the door gave each team a map.', '門口的人給每一隊一張地圖。', 3], ['One old woman gave them a gift of bread.', '一位老太太送他們一份麵包。', 4]],
        q: [['order', 'A man gave each team a map.', 'give＋人＋東西。'], ['mc', 'Hu gave ___ half of his sandwich.', ['Dou Dou', 'to Dou Dou', 'for Dou Dou', 'at Dou Dou'], 'give＋人：直接放人。'], ['mc', 'One old woman gave ___ a gift.', ['them', 'they', 'their', 'to they'], '人放動詞後面用受格：them。']],
        r: ['order', 'He gave me a coin.', 'give＋人＋東西。'] },
      { n: 'give＋東西＋to＋人', p: '東西先講，人前面要加 <b>to</b>：give the coin <b>to</b> him。同類：show、tell、send、bring。',
        ex: [['My father gave this to me before he died.', '我父親死前把這個給我。', 5], ['You gave your Fire Seed to your friend.', '你把火種給了朋友。', 6]],
        q: [['mc', 'My father gave this ___ me.', ['to', 'for', 'at', 'with'], 'give＋東西＋to＋人。'], ['order', 'You gave your Fire Seed to your friend.', 'give＋東西＋to＋人。'], ['fix', 'Kai gave one coin for him.', 4, 'to', 'give 用 to。']],
        r: ['mc', 'Please send the map ___ Li.', ['to', 'for', 'at', 'of'], 'send＋東西＋to＋人。'] },
      { n: 'buy、make 用 for', p: '<b>buy、make、cook</b>＋東西＋<b>for</b>＋人：I made a cake <b>for</b> you.',
        ex: [['Nana made a cake for Kai.', '娜娜做了蛋糕給阿凱。'], ['I bought this vest for you.', '我買了這件背心給你。']],
        q: [['mc', 'Nana made a cake ___ Kai.', ['for', 'to', 'at', 'of'], 'make 用 for。'], ['mc', 'I bought this vest ___ you.', ['for', 'to', 'at', 'with'], 'buy 用 for。'], ['fix', 'He cooked dinner to us.', 3, 'for', 'cook 用 for。']],
        r: ['mc', 'Mom bought a bicycle ___ me.', ['for', 'to', 'at', 'of'], 'buy 用 for。'] },
      { n: 'it / them 不能放中間', p: '東西是 <b>it、them</b> 時，只能說 give <b>it to</b> him，不能說 give him it。',
        ex: [['Now he gave it to the dog.', '現在他把它給了狗。', 5], ['Give it to me.', '把它給我。']],
        q: [['mc', '選出正確的句子', ['He gave it to me.', 'He gave me it.', 'He gave to me it.', 'He gave it me.'], 'it 要說 gave it to me。'], ['order', 'Give it to me.', 'give it to＋人。'], ['mc', 'I have the key. I\'ll give ___.', ['it to you', 'you it', 'to you it', 'it you'], 'it 放中間，人前面加 to。']],
        r: ['mc', 'These are your books. I\'ll bring ___.', ['them to you', 'you them', 'to you them', 'them you'], 'them 放中間，加 to。'] }] },
    { id: 'g8a_when', ic: '⏳', name: '先後訣', sub: '連接詞 when / before / after', forms: [
      { n: 'when＝當…的時候', nogen: 1, p: '<b>when</b>＋句子：當…的時候。可以放前面（加逗號）或後面。',
        ex: [['Li laughed when they asked her.', '他們問她的時候，莉笑了。', 3], ['When I was little, I wanted to be an actress.', '我小時候想當演員。', 4]],
        q: [['mc', 'Li laughed ___ they asked her.', ['when', 'so', 'but', 'or'], '當…的時候：when。'], ['order', 'When I was little, I wanted to be an actress.', 'When＋句子，句子。'], ['mc', '___ he tried to speak, only a small voice came out.', ['When', 'So', 'But', 'Or'], '當他想說話的時候：When。']],
        r: ['mc', 'Kai was happy ___ he saw his friends.', ['when', 'so', 'or', 'but'], '當…的時候：when。'] },
      { n: 'before＝在…之前', nogen: 1, p: '<b>before</b>＋句子：在…之前（先做主要句子的事）。',
        ex: [['He walked away before Kai could answer.', '阿凱還沒回答，他就走了。', 3], ['My father gave this to me before he died.', '我父親死前把這個給我。', 5]],
        q: [['mc', 'He walked away ___ Kai could answer.', ['before', 'after', 'so', 'because'], '在阿凱回答之前：before。'], ['mc', 'Wash your hands ___ you eat.', ['before', 'after', 'so', 'but'], '吃飯前洗手：before。'], ['order', 'Kai heard his heart jump before he did it.', 'before＋句子。']],
        r: ['mc', 'Brush your teeth ___ you go to bed.', ['before', 'after', 'so', 'or'], '睡覺前：before。'] },
      { n: 'after＝在…之後', nogen: 1, p: '<b>after</b>＋句子：在…之後。也可以 after＋名詞：after school。',
        ex: [['It tasted like trees after rain.', '它嚐起來像雨後的樹。', 1], ['After that, you will be very tired.', '之後你會很累。', 5]],
        q: [['mc', 'It tasted like trees ___ rain.', ['after', 'before', 'so', 'when is'], '雨後：after rain。'], ['mc', '___ he ate dinner, he did his homework.', ['After', 'Before', 'So', 'But'], '吃完晚餐之後：After。'], ['order', 'After that, you will be very tired.', 'After that，句子。']],
        r: ['mc', 'We play basketball ___ school.', ['after', 'before', 'so', 'when'], '放學後：after school。'] },
      { n: '時間子句不用 will', p: 'when / before / after 後面講未來，用<b>現在式</b>不用 will：<br>Call me when you <b>get</b> home.',
        ex: [['Use them only when you have to.', '必要時才用。', 5], ['Somebody has to take care of you when you get hurt.', '你受傷時要有人照顧你。', 3]],
        q: [['mc', 'Call me when you ___ home.', ['get', 'will get', 'got', 'getting'], 'when 後面用現在式。'], ['mc', 'I will clean my room before Father ___ home.', ['comes', 'will come', 'came', 'coming'], 'before 後面用現在式。'], ['fix', 'Tell me when you will finish.', 4, '（拿掉 will）', 'when 後面不用 will。']],
        r: ['mc', 'We will eat after Father ___ home.', ['comes', 'will come', 'come', 'coming'], 'after 後面用現在式：comes。'] }] },
    { id: 'g8a_pastprog', ic: '🎞️', name: '當時訣', sub: '過去進行式 was/were＋V-ing', forms: [
      { n: 'was＋V-ing：那時正在…', p: '過去某個時刻<b>正在做</b>：I / he / she / it＋<b>was＋V-ing</b>。',
        ex: [['A small dog was crying.', '一隻小狗正在哭。', 1], ['Dou Dou was licking his hand.', '豆豆正在舔他的手。', 1]],
        q: [['mc', 'A small dog ___ crying.', ['was', 'were', 'is', 'did'], '一隻狗：was＋V-ing。'], ['mc', 'Dou Dou was ___ his hand.', ['licking', 'lick', 'licked', 'licks'], 'was＋V-ing。'], ['fix', 'A cow was eat grass in the corner.', 3, 'eating', 'was＋V-ing。']],
        r: ['mc', 'He ___ sitting on the floor.', ['was', 'were', 'is', 'did'], 'he：was。'] },
      { n: 'were＋V-ing', p: 'you / we / they / 兩個以上＋<b>were＋V-ing</b>。',
        ex: [['Fifty new students were talking.', '五十個新生正在講話。', 1], ['Hundreds of vendors were selling food.', '幾百個攤販正在賣吃的。', 5]],
        q: [['mc', 'Fifty new students ___ talking.', ['were', 'was', 'are', 'did'], '兩個以上：were。'], ['mc', 'They were ___ at the train.', ['looking', 'look', 'looked', 'looks'], 'were＋V-ing。'], ['fix', 'His legs was shaking.', 2, 'were', 'legs 兩個以上：were。']],
        r: ['mc', 'People ___ listening.', ['were', 'was', 'is', 'did'], 'people：were。'] },
      { n: '否定和問句', p: '否定：was / were＋<b>not</b>＋V-ing。問句：<b>Was / Were</b> 放前面。',
        ex: [['Were you sleeping at ten?', '你十點在睡覺嗎？'], ['He was not listening.', '他沒在聽。']],
        q: [['mc', '___ you sleeping at ten?', ['Were', 'Was', 'Did', 'Do'], 'you：Were。'], ['mc', 'He ___ listening.', ['wasn\'t', 'didn\'t', 'weren\'t', 'doesn\'t'], 'he 否定：wasn\'t。'], ['order', 'Was Nana running?', 'Was＋主詞＋V-ing？']],
        r: ['mc', 'Were they fighting? — No, they ___.', ['weren\'t', 'wasn\'t', 'didn\'t', 'don\'t'], 'Were 問，weren\'t 答。'] },
      { n: 'when：正在做時，發生一件事', p: '正在做的事（長）用<b>過去進行式</b>，突然發生的事（短）用<b>過去式</b>：<br>I <b>was sleeping</b> when the phone <b>rang</b>.',
        ex: [['I was sleeping when the phone rang.', '電話響的時候我正在睡覺。'], ['Kai was eating when Nana came in.', '娜娜進來時阿凱正在吃東西。']],
        q: [['mc', 'Kai ___ eating when Nana came in.', ['was', 'is', 'did', 'were'], '正在做：was eating。'], ['mc', 'I was sleeping when the phone ___.', ['rang', 'was ring', 'rings', 'ring'], '突然發生：過去式 rang。'], ['fix', 'We were watch TV when Father came home.', 2, 'watching', 'were＋V-ing。']],
        r: ['mc', 'It ___ raining when we left.', ['was', 'is', 'were', 'did'], 'it：was raining。'] }] },
    { id: 'g8a_clock', ic: '🕒', name: '刻漏訣', sub: '時間說法 half past / quarter to', forms: [
      { n: 'half past＝…點半', p: '<b>half past</b>＋鐘點＝…點半：half past seven＝7:30。',
        ex: [['It\'s half past seven.', '現在七點半。'], ['We meet at half past six.', '我們六點半見。']],
        q: [['mc', '7:30 ＝ half ___ seven', ['past', 'to', 'of', 'at'], '…點半：half past。'], ['mc', '6:30 ＝ ___', ['half past six', 'half to six', 'half past seven', 'six half'], '六點半：half past six。'], ['fix', 'It is half to seven.', 3, 'past', '…點半：half past。']],
        r: ['mc', '9:30 ＝ half past ___', ['nine', 'ten', 'eight', 'thirty'], 'half past nine。'] },
      { n: 'a quarter past＝過十五分', p: '<b>quarter</b>＝一刻（15 分鐘）。<b>a quarter past</b> seven＝7:15。',
        ex: [['You have one quarter of an hour.', '你們有十五分鐘。', 3], ['It\'s a quarter past eight.', '現在八點十五分。']],
        q: [['mc', '7:15 ＝ a quarter ___ seven', ['past', 'to', 'of', 'half'], '過十五分：past。'], ['mc', '一刻鐘（15 分鐘）＝ a ___ of an hour', ['quarter', 'half', 'past', 'minute'], 'quarter＝15 分鐘。'], ['mc', '8:15 ＝ ___', ['a quarter past eight', 'a quarter to eight', 'half past eight', 'a quarter past nine'], '八點十五分。']],
        r: ['mc', '10:15 ＝ a quarter past ___', ['ten', 'eleven', 'nine', 'fifteen'], 'a quarter past ten。'] },
      { n: 'a quarter to＝差十五分', p: '<b>to</b>＝還差：<b>a quarter to</b> eight＝差 15 分八點＝7:45。',
        ex: [['It\'s a quarter to eight.', '現在七點四十五分。'], ['The train leaves at a quarter to six.', '火車五點四十五分開。']],
        q: [['mc', '7:45 ＝ a quarter ___ eight', ['to', 'past', 'of', 'half'], '差十五分八點：to。'], ['mc', '5:45 ＝ a quarter to ___', ['six', 'five', 'four', 'seven'], '差十五分六點。'], ['mc', '8:45 ＝ ___', ['a quarter to nine', 'a quarter past eight', 'a quarter to eight', 'half past nine'], '差十五分九點。']],
        r: ['mc', '11:45 ＝ a quarter to ___', ['twelve', 'eleven', 'ten', 'one'], '差十五分十二點。'] }] },
    { id: 'g8a_toing', ic: '🎯', name: '承接訣', sub: '不定詞與動名詞當受詞、介系詞＋V-ing', forms: [
      { n: 'want / decide / need＋to V', p: '這些動詞後面接 <b>to＋原形</b>：want、need、decide、hope、plan、learn、would like。',
        ex: [['I want to be a police officer.', '我想當警察。', 4], ['Every young fighter wants to be on the Tower List.', '每個年輕戰士都想上塔榜。', 3]],
        q: [['mc', 'I want ___ a police officer.', ['to be', 'being', 'be', 'to being'], 'want＋to V。'], ['mc', 'They decided ___ the key.', ['to find', 'finding', 'find', 'found'], 'decide＋to V。'], ['fix', 'I need going now.', 2, 'to go', 'need＋to V。']],
        r: ['mc', 'Do you want ___ an ice cream?', ['to eat', 'eating', 'eat', 'ate'], 'want＋to V。'] },
      { n: 'enjoy / finish＋V-ing', kw: ['enjoys', 'making', 'kept', 'running'], p: '這些動詞後面接 <b>V-ing</b>：enjoy、finish、keep、practice、mind。',
        ex: [['Nana enjoys making cakes.', '娜娜喜歡做蛋糕。'], ['Kai kept running.', '阿凱一直跑。']],
        q: [['mc', 'Nana enjoys ___ cakes.', ['making', 'to make', 'make', 'made'], 'enjoy＋V-ing。'], ['mc', 'Did you finish ___ your homework?', ['doing', 'to do', 'do', 'did'], 'finish＋V-ing。'], ['mc', 'Kai kept ___.', ['running', 'to run', 'run', 'ran'], 'keep＋V-ing。']],
        r: ['mc', 'Hu practices ___ every day.', ['fighting', 'to fight', 'fight', 'fought'], 'practice＋V-ing。'] },
      { n: 'start / begin / like 兩種都行', p: '<b>start、begin、like、love、hate</b>＋to V 或 V-ing 都可以：<br>He started <b>to laugh</b>. ＝ He started <b>laughing</b>.',
        ex: [['He started to laugh.', '他開始笑。', 5], ['The leaf began to shine a little.', '葉子開始發出一點光。', 1]],
        q: [['mc', 'He started ___.', ['to laugh', 'laugh', 'laughs', 'laughed'], 'start＋to V 或 V-ing，不能接原形。'], ['mc', 'The leaf began ___ a little.', ['to shine', 'shine', 'shines', 'shone'], 'begin＋to V。'], ['mc', 'Li started ___.', ['crying', 'cry', 'cries', 'cried to'], 'start＋V-ing 也可以。']],
        r: ['mc', 'I like ___ books.', ['reading', 'read', 'reads', 'to reading'], 'like＋V-ing / to V。'] },
      { n: '介系詞後面＋V-ing', p: '介系詞（in、at、of、for、about、without）後面的動詞要用 <b>V-ing</b>：<br>Thank you <b>for helping</b> me.',
        ex: [['You saved a girl without hitting anyone.', '你沒打到任何人就救了一個女孩。', 6], ['Thank you for helping me.', '謝謝你幫我。']],
        q: [['mc', 'Thank you for ___ me.', ['helping', 'help', 'to help', 'helped'], 'for＋V-ing。'], ['mc', 'Nana is good at ___.', ['running', 'run', 'to run', 'runs'], 'at＋V-ing。'], ['fix', 'He left without say goodbye.', 3, 'saying', 'without＋V-ing。']],
        r: ['mc', 'How about ___ to the market?', ['going', 'go', 'to go', 'went'], 'about＋V-ing。'] }] },
    { id: 'g8a_itto', ic: '🧭', name: '虛主訣', sub: '動名詞當主詞、虛主詞 It is … to V', forms: [
      { n: 'V-ing 當主詞（單數）', p: '動作當主詞用 <b>V-ing</b>，動詞用<b>單數</b>：<b>Swimming is</b> fun.',
        ex: [['Swimming is fun.', '游泳很好玩。'], ['Fighting is not easy.', '打鬥不容易。']],
        q: [['mc', '___ is fun.', ['Swimming', 'Swim', 'Swims', 'Swam'], '當主詞用 V-ing。'], ['mc', 'Reading books ___ good for you.', ['is', 'are', 'am', 'be'], 'V-ing 主詞：單數 is。'], ['fix', 'Play basketball is fun.', 0, 'Playing', '主詞用 V-ing。']],
        r: ['mc', '___ early is good.', ['Getting up', 'Get up', 'Gets up', 'Got up'], 'V-ing 當主詞。'] },
      { n: 'It is＋形容詞＋to V', p: '主詞太長，先用 <b>It</b> 代替，真正的主詞放後面：<br><b>It is</b> fun <b>to swim</b>. ＝ Swimming is fun.',
        ex: [['It is fun to swim in the river.', '在河裡游泳很好玩。'], ['It is not easy to pass the test.', '要通過考試不容易。']],
        q: [['mc', 'It is fun ___ in the river.', ['to swim', 'swim', 'swims', 'swam'], 'It is…to V。'], ['mc', '___ is not easy to pass the test.', ['It', 'This', 'That', 'He'], '虛主詞 It。'], ['order', 'It is not easy to pass the test.', 'It is＋形容詞＋to V。']],
        r: ['mc', 'It is important ___ healthy.', ['to stay', 'stay', 'stays', 'stayed'], 'It is…to V。'] },
      { n: 'It is…for＋人＋to V', p: '要說「對誰來說」：It is＋形容詞＋<b>for＋人</b>＋to V。',
        ex: [['It is hard for Kai to say no.', '對阿凱來說，要開口說「不」很難。'], ['It is easy for Nana to run fast.', '對娜娜來說，跑得快很容易。']],
        q: [['mc', 'It is hard ___ Kai to say no.', ['for', 'to', 'of', 'at'], 'It is…for＋人＋to V。'], ['mc', 'It is easy for ___ to run fast.', ['her', 'she', 'hers', 'her\'s'], 'for 後面用受格。'], ['order', 'It is hard for Kai to say no.', 'It is＋形容詞＋for＋人＋to V。']],
        r: ['mc', 'It is fun for ___ to play together.', ['us', 'we', 'our', 'ours'], 'for＋受格。'] }] },
    { id: 'g8a_trans', ic: '🚲', name: '行路訣', sub: '交通工具 by / take / ride / drive、問路', forms: [
      { n: 'by＋交通工具（不加 a）', p: '搭什麼去：<b>by</b> bus / train / car / bike（中間<b>不加 a、the</b>）。走路：<b>on foot</b>。',
        ex: [['I go to school by bus.', '我搭公車上學。'], ['Kai went there on foot.', '阿凱走路去那裡。']],
        q: [['mc', 'I go to school ___ bus.', ['by', 'on', 'take', 'in'], 'by＋交通工具。'], ['mc', 'Kai went there ___ foot.', ['on', 'with', 'by', 'in'], '走路：on foot。'], ['fix', 'We went by a train.', 3, '（拿掉 a）', 'by 後面不加 a。']],
        r: ['mc', 'They go to work ___ car.', ['by', 'on', 'take', 'at'], 'by car。'] },
      { n: 'take a bus / ride a bike / drive a car', p: '用動詞說：<b>take</b> a bus / train / taxi、<b>ride</b> a bike / scooter、<b>drive</b> a car。',
        ex: [['You can walk, run, or ride a bicycle or a scooter.', '你們可以走、跑、騎腳踏車或滑板車。', 6], ['Or they drive trucks all over the country.', '或是開卡車跑遍全國。', 4]],
        q: [['mc', 'You can ___ a bicycle.', ['ride', 'drive', 'take', 'by'], '騎腳踏車：ride。'], ['mc', 'We ___ the train to River City.', ['take', 'drive', 'by', 'go'], '搭火車：take。'], ['fix', 'My father rides a car to work.', 2, 'drives', '開車：drive。']],
        r: ['mc', 'Li ___ a scooter to school.', ['rides', 'drives', 'takes by', 'by'], '騎滑板車：ride。'] },
      { n: '問怎麼去：How do you go…?', p: '問交通方式：<b>How</b> do you go to…? 回答 By bus. / I take the bus.',
        ex: [['How do you go to school?', '你怎麼上學？'], ['By bus.', '搭公車。']],
        q: [['mc', '___ do you go to school? — By bus.', ['How', 'What', 'Where', 'When'], '問怎麼去：How。'], ['order', 'How do you go to school?', 'How do you go to＋地方？'], ['mc', 'How does Hu go to the Center? — He ___ a bike.', ['rides', 'ride', 'by', 'drives'], 'he：rides。']],
        r: ['mc', 'How did they go there? — ___ train.', ['By', 'On', 'Take', 'In'], 'By train。'] },
      { n: '問路：How can I get to…?', nogen: 1, p: '問路：<b>How can I get to</b>…? / <b>Where is</b>…? 指路：go straight、turn left / right、on your left。',
        ex: [['How can I get to the station?', '我要怎麼去車站？'], ['Go straight two blocks, then turn left at the corner.', '直走兩條街，然後在轉角左轉。', 6]],
        q: [['mc', 'How can I ___ to the station?', ['get', 'go to', 'arrive', 'take'], 'How can I get to…？'], ['mc', 'Go straight and turn ___.', ['left', 'on left', 'to the left on', 'lefts'], 'turn left。'], ['order', 'How can I get to the station?', 'How can I get to＋地方？']],
        r: ['mc', 'The shop is ___ your right.', ['on', 'in', 'at', 'by'], 'on your right。'] }] },
    { id: 'g8a_going', ic: '🏊', name: '遊樂訣', sub: 'go＋V-ing（去做某活動）', forms: [
      { n: 'go＋V-ing＝去做…', p: '去做某種活動：<b>go＋V-ing</b>：go swimming、go fishing、go shopping、go hiking。',
        ex: [['Let\'s go shopping tonight.', '我們今晚去逛街吧。', 6], ['I want to go shopping.', '我想去逛街。', 5]],
        q: [['mc', 'Let\'s go ___.', ['swimming', 'swims', 'swam', 'swum'], 'go＋V-ing。'], ['mc', 'We went ___ in the river.', ['fishing', 'fishes', 'fished', 'fisher'], 'go fishing。'], ['fix', 'Nana wants to go shop.', 4, 'shopping.', 'go shopping。']],
        r: ['mc', 'They often go ___ in the mountains.', ['hiking', 'hikes', 'hiked', 'hiker'], 'go hiking。'] },
      { n: '時態變 go，不變 V-ing', p: '時態加在 <b>go</b> 上：went fishing、goes swimming、is going shopping。',
        ex: [['We went fishing last Sunday.', '上週日我們去釣魚。'], ['Hu goes swimming every week.', '阿虎每週去游泳。']],
        q: [['mc', 'We ___ fishing last Sunday.', ['went', 'go', 'goes', 'going'], '過去：went fishing。'], ['mc', 'Hu ___ swimming every week.', ['goes', 'go', 'went to', 'going'], 'he 現在式：goes。'], ['fix', 'Last week they go hiking.', 3, 'went', '過去：went。']],
        r: ['mc', 'Did you ___ shopping yesterday?', ['go', 'went', 'going', 'goes'], 'Did＋原形 go。'] }] },
    { id: 'g8a_will', ic: '🔮', name: '未來訣', sub: '未來式 will / be going to', forms: [
      { n: 'will＋原形', p: '未來會做：<b>will＋原形動詞</b>（不管主詞是誰）。縮寫 I\'ll、you\'ll…。',
        ex: [['One day, someone will come for it.', '有一天會有人來拿它。', 5], ['You will be successful.', '你會成功的。', 4]],
        q: [['mc', 'One day, someone will ___ for it.', ['come', 'comes', 'came', 'coming'], 'will＋原形。'], ['mc', 'It ___ make you strong.', ['will', 'is', 'are', 'am'], '未來：will。'], ['fix', 'After that, you will are very tired.', 4, 'be', 'will＋原形 be。']],
        r: ['mc', 'The gate will ___ for a quiet heart.', ['open', 'opens', 'opened', 'opening'], 'will＋原形。'] },
      { n: 'will 否定和問句', nogen: 1, p: '否定：<b>won\'t（will not）</b>＋原形。問句：<b>Will</b>＋主詞＋原形？',
        ex: [['No one will look for it here.', '沒人會來這裡找。', 5], ['Will you help me?', '你會幫我嗎？']],
        q: [['mc', '___ you help me tomorrow?', ['Will', 'Do', 'Are', 'Did'], '未來問句：Will。'], ['mc', 'I ___ tell anyone.', ['won\'t', 'don\'t will', 'not will', 'willn\'t'], 'will not＝won\'t。'], ['order', 'Will you help me?', 'Will＋主詞＋原形？']],
        r: ['mc', 'Will it rain tomorrow? — No, it ___.', ['won\'t', 'doesn\'t', 'isn\'t', 'didn\'t'], 'Will 問，won\'t 答。'] },
      { n: 'be going to＋原形', p: '已經打算好要做，或看得出來快要發生：<b>am / is / are going to＋原形</b>。',
        ex: [['I\'m going to find my father.', '我要去找我爸爸。'], ['We are going to win.', '我們會贏。']],
        q: [['mc', 'I\'m going to ___ my father.', ['find', 'finding', 'found', 'finds'], 'be going to＋原形。'], ['mc', 'Hu ___ going to fight.', ['is', 'are', 'am', 'will'], 'Hu：is going to。'], ['fix', 'We are going to won.', 4, 'win.', 'going to＋原形。']],
        r: ['mc', 'They ___ going to visit Li.', ['are', 'is', 'am', 'will'], 'they：are going to。'] },
      { n: 'be going to 否定和問句', p: '否定：be＋<b>not</b> going to。問句：<b>Am / Is / Are</b>＋主詞＋going to…?',
        ex: [['Are you going to come?', '你要來嗎？'], ['I\'m not going to stop.', '我不會停下來。']],
        q: [['mc', '___ you going to come?', ['Are', 'Do', 'Will', 'Is'], 'you：Are…going to？'], ['mc', 'I\'m ___ going to stop.', ['not', 'don\'t', 'won\'t', 'no'], 'be＋not going to。'], ['order', 'Is Nana going to make a cake?', 'Is＋主詞＋going to＋原形？']],
        r: ['mc', 'Is he going to win? — Yes, he ___.', ['is', 'are', 'does', 'going'], 'Is 問，is 答。'] }] },
    { id: 'g8a_spend', ic: '⌛', name: '花費訣', sub: 'spend / cost / pay / take、How long', forms: [
      { n: '人 spend 錢/時間 (on / V-ing)', p: '<b>人</b>花：人＋<b>spend</b>＋錢/時間＋<b>on</b> 東西 / <b>V-ing</b>。過去式 spent。',
        ex: [['They decided to spend it looking for the key.', '他們決定花時間找鑰匙。', 5], ['I don\'t want to spend all my money.', '我不想把錢都花光。', 6]],
        q: [['mc', 'I spent fifty dollars ___ the book.', ['on', 'to', 'at', 'in'], 'spend＋錢＋on＋東西。'], ['mc', 'They spent the day ___ for the key.', ['looking', 'to look', 'look', 'looked'], 'spend＋時間＋V-ing。'], ['mc', 'Nana spends an hour ___ cakes.', ['making', 'to make', 'make', 'made'], 'spend＋時間＋V-ing。']],
        r: ['mc', 'Hu ___ all his money on food.', ['spent', 'cost', 'took', 'paid on'], '人花錢：spent。'] },
      { n: '東西 cost 人 錢', p: '<b>東西</b>值多少錢：東西＋<b>cost</b>（＋人）＋錢。過去式也是 cost。',
        ex: [['How much does it cost?', '這要多少錢？', 6], ['The cheapest one cost five hundred coins.', '最便宜的要五百錢。', 2]],
        q: [['mc', 'The cheapest one ___ five hundred coins.', ['cost', 'spent', 'paid', 'took'], '東西當主詞：cost。'], ['mc', 'The book ___ me fifty dollars.', ['cost', 'spent', 'paid', 'spend'], '東西 cost 人 錢。'], ['fix', 'The coat spent me a lot of money.', 2, 'cost', '東西當主詞用 cost。']],
        r: ['mc', 'How much does the ticket ___?', ['cost', 'spend', 'pay', 'take'], '東西：cost。'] },
      { n: '人 pay 錢 for 東西', p: '人付錢：人＋<b>pay</b>＋錢＋<b>for</b>＋東西。過去式 <b>paid</b>。',
        ex: [['I can\'t pay for it.', '我付不起。', 2], ['Then pay me one coin.', '那就付我一個錢。', 2]],
        q: [['mc', 'I can\'t pay ___ it.', ['for', 'on', 'to', 'at'], 'pay for＋東西。'], ['mc', 'I ___ ten dollars for the bread.', ['paid', 'payed', 'cost', 'spent for'], 'pay 的過去：paid。'], ['fix', 'He payed for the vest.', 1, 'paid', 'pay 的過去：paid。']],
        r: ['mc', 'How can I ___ you?', ['pay', 'cost', 'spend', 'take'], '付錢給人：pay。'] },
      { n: 'It takes＋人＋時間＋to V', p: '做某事花多少時間：<b>It takes</b>（＋人）＋時間＋<b>to V</b>。過去 It took。',
        ex: [['It takes me an hour to walk there.', '我走路去那裡要一小時。'], ['It took them two days to find the key.', '他們花了兩天找到鑰匙。']],
        q: [['mc', 'It ___ me an hour to walk there.', ['takes', 'spends', 'costs', 'pays'], '花時間：It takes。'], ['mc', 'It took them two days ___ the key.', ['to find', 'finding', 'find', 'found'], 'It takes…to V。'], ['order', 'It takes me an hour to walk there.', 'It takes＋人＋時間＋to V。']],
        r: ['mc', 'It ___ Kai ten minutes to get home yesterday.', ['took', 'spent', 'cost', 'paid'], '過去：It took。'] },
      { n: '問多久：How long…?', nogen: 1, p: '問多久：<b>How long</b> does it take to…? / How long will you stay?',
        ex: [['How long does it take to get there?', '到那裡要多久？'], ['How long will you stay?', '你會待多久？']],
        q: [['mc', 'How ___ does it take to get there?', ['long', 'much', 'many', 'often'], '問多久：How long。'], ['mc', 'How long will you stay? — ___ three days.', ['For', 'In', 'At', 'On'], '待多久：for three days。'], ['order', 'How long does it take to get there?', 'How long does it take to V？']],
        r: ['mc', 'How ___ is the river?', ['long', 'many', 'often', 'much'], '多長：How long。'] }] },
    // ===== 八下（2026-12-20 接手：照總表寫完國中；例句用翰林／康軒八下小說） =====
    { id: 'g8b_comp', ic: '⚖️', name: '比較訣', sub: '形容詞比較級、as…as', forms: [
      { n: '短的形容詞＋er＋than', kw: ['smaller', 'faster', 'than'], p: '比較兩個：短的形容詞加 <b>-er</b>，後面接 <b>than</b>（比）：small → small<b>er than</b>。',
        ex: [['It was smaller than Kai\'s hand.', '它比阿凱的手還小。', 1], ['They were faster and stronger than anyone else.', '他們比其他人都快、都強壯。', 6]],
        q: [['mc', 'The box is ___ than the bag.', ['smaller', 'small', 'smallest', 'more small'], '短的形容詞加 er：smaller。'], ['mc', 'Nana is faster ___ Hu.', ['than', 'then', 'as', 'of'], '比較用 than。'], ['fix', 'Bo is tall than Kai.', 2, 'taller', '比較要加 er：taller。']],
        r: ['mc', 'A dog is ___ than a cat.', ['bigger', 'big', 'biggest', 'more big'], '比較級：bigger。'] },
      { n: '加 er 的拼字', p: '字尾 <b>e</b> 只加 r：nice → nic<b>er</b>。<b>單音節、短母音＋一個子音</b>，重複字尾：big → big<b>ger</b>、hot → hot<b>ter</b>。<b>子音＋y</b>，y 改 i 加 er：happy → happ<b>ier</b>。',
        ex: [['Bo is bigger than Kai.', '阿波比阿凱大隻。'], ['Today is hotter than yesterday.', '今天比昨天熱。']],
        q: [['mc', 'Bo is ___ than Kai.', ['bigger', 'biger', 'bigest', 'more big'], 'big 重複 g：bigger。'], ['mc', 'Lan is ___ today than yesterday.', ['happier', 'happyer', 'happiest', 'happyier'], 'happy：y 改 i 加 er。'], ['fix', 'This cake is niceer than that one.', 3, 'nicer', 'nice 只加 r：nicer。']],
        r: ['mc', 'Summer is ___ than spring.', ['hotter', 'hoter', 'hotest', 'more hot'], 'hot 重複 t：hotter。'] },
      { n: '長的形容詞：more＋形容詞', p: '長的形容詞（多半是三個音節以上，如 important、beautiful、dangerous；也有些兩個音節的字，如 helpful）前面加 <b>more</b>，不加 er：<b>more important than</b>。但子音＋y 結尾的字（happy、easy）還是加 -ier。',
        ex: [['Food is more important than clothes.', '食物比衣服重要。', 1], ['You three are more important than any box.', '你們三個比任何箱子都重要。', 1]],
        q: [['mc', 'Food is ___ than clothes.', ['more important', 'importanter', 'most important', 'important'], '長字：more important。'], ['mc', 'Snakes are more ___ than ants.', ['dangerous', 'dangerouser', 'danger', 'dangerously'], 'more＋原來的形容詞。'], ['fix', 'This book is interestinger than that one.', 3, 'more interesting', '長字用 more interesting。']],
        r: ['mc', 'Lan\'s picture is ___ than mine.', ['more beautiful', 'beautifuler', 'most beautiful', 'beautiful'], '長字：more beautiful。'] },
      { n: '不規則：good → better', p: '要背的：<b>good / well → better</b>、<b>bad → worse</b>、<b>many / much → more</b>、<b>little → less</b>。',
        ex: [['The fried chicken was better than any chicken Kai had ever tasted.', '那炸雞比阿凱吃過的任何雞都好吃。', 1], ['One ant is less than one gram.', '一隻螞蟻不到一公克。', 2]],
        q: [['mc', 'This chicken is ___ than that one.', ['better', 'gooder', 'best', 'more good'], 'good → better。'], ['mc', 'The weather today is ___ than yesterday. It\'s raining hard.', ['worse', 'badder', 'worst', 'more bad'], 'bad → worse。'], ['fix', 'This road is badder than that one.', 3, 'worse', 'bad → worse。']],
        r: ['mc', 'She likes meat ___ than fish.', ['more', 'much', 'most', 'many'], '比較：more than。'] },
      { n: 'as＋原級＋as＝跟…一樣', p: '兩個一樣：<b>as＋形容詞原級＋as</b>（中間不加 er）。否定 <b>not as…as</b>＝沒有…那麼…。',
        ex: [['It is as beautiful as a picture.', '美得像一幅畫。', 1], ['The wind was not as loud as before.', '風沒有之前那麼大了。', 4]],
        q: [['mc', 'Hu is as ___ as his father.', ['tall', 'taller', 'tallest', 'more tall'], 'as 中間用原級。'], ['mc', 'The spider was as big ___ Kai\'s hand.', ['as', 'than', 'like', 'so'], 'as…as。'], ['order', 'It is as beautiful as a picture.', 'as＋原級＋as。']],
        r: ['mc', 'The wind was not as ___ as before.', ['loud', 'louder', 'loudest', 'loudly'], 'not as＋原級＋as。'] }] },
    { id: 'g8b_link', ic: '👃', name: '感官訣', sub: '連綴動詞 look / smell / taste / sound / feel / become / get', forms: [
      { n: '五官動詞＋形容詞', kw: ['looked', 'soft', 'feels', 'hot', 'smells', 'good'], p: '<b>look</b>（看起來）、<b>smell</b>（聞起來）、<b>taste</b>（嚐起來）、<b>sound</b>（聽起來）、<b>feel</b>（感覺）後面接<b>形容詞</b>，不接副詞。',
        ex: [['It looked soft.', '它看起來很軟。', 2], ['My leg feels hot.', '我的腿感覺好燙。', 4], ['The food smells good.', '這食物聞起來很香。']],
        q: [['mc', 'The grass looked ___.', ['soft', 'softly', 'is soft', 'to soft'], 'look＋形容詞。'], ['mc', 'The cake tastes ___.', ['sweet', 'sweetly', 'is sweet', 'to sweet'], 'taste＋形容詞。'], ['fix', 'Your idea sounds greatly.', 3, 'great.', 'sound＋形容詞：great。']],
        r: ['mc', 'My leg feels ___.', ['hot', 'hotly', 'heat', 'to hot'], 'feel＋形容詞。'] },
      { n: 'look like＋名詞＝看起來像', p: '後面是<b>名詞</b>（像一樣東西）就要加 <b>like</b>：look <b>like</b> a fish、feel <b>like</b> fire。',
        ex: [['One rock looked like a fish.', '有一塊石頭看起來像魚。', 1], ['One bite feels like fire.', '被咬一口感覺像被火燒。', 2]],
        q: [['mc', 'One rock looked ___ a fish.', ['like', 'as', 'to', 'for'], '像＋名詞：look like。'], ['mc', 'One bite feels ___ fire.', ['like', 'as', 'of', 'with'], 'feel like＋名詞。'], ['mc', '選出正確的句子', ['The cloud looks like a dog.', 'The cloud looks a dog.', 'The cloud like looks a dog.', 'The cloud looks dog like.'], '名詞前要加 like。']],
        r: ['mc', 'Mi looks ___ a little bear.', ['like', 'as', 'to', 'for'], 'look like＋名詞。'] },
      { n: 'become / get / turn＋形容詞＝變得', p: '<b>become</b>、<b>get</b>、<b>turn</b>、<b>grow</b>＋形容詞＝變得…：get tired、become quiet、turn red、grow warm。過去式 became、got、turned、grew。',
        ex: [['The stone grew warm in his pocket.', '口袋裡的石頭變溫了。', 1], ['Kai got tired after the long walk.', '走了很遠的路，阿凱累了。']],
        q: [['mc', 'Kai ___ tired after the long walk yesterday.', ['got', 'get', 'gets', 'getting'], '過去：got tired。'], ['mc', 'His face turned ___.', ['red', 'redly', 'reds', 'redness'], 'turn＋形容詞。'], ['fix', 'The room became quietly.', 3, 'quiet.', 'become＋形容詞：quiet。']],
        r: ['mc', 'It is getting ___. Put on your coat.', ['cold', 'coldly', 'colds', 'to cold'], 'get＋形容詞。'] }] },
    { id: 'g8b_sup', ic: '🏆', name: '最強訣', sub: '形容詞最高級', forms: [
      { n: 'the＋形容詞＋est', kw: ['the', 'fastest', 'strongest'], p: '三個以上比，最…：<b>the＋形容詞＋est</b>。拼字跟比較級一樣：big → the big<b>gest</b>、happy → the happ<b>iest</b>。',
        ex: [['Nana, you\'re the fastest.', '娜娜，妳最快。', 5], ['He was the strongest of them all.', '他是他們之中最強壯的。', 4]],
        q: [['mc', 'Nana is ___ in our class.', ['the fastest', 'fastest the', 'the faster', 'the most fast'], '最快：the fastest。'], ['mc', 'This is the ___ box of all.', ['biggest', 'bigest', 'bigger', 'big'], 'big 重複 g：biggest。'], ['fix', 'He was the strong of them all.', 3, 'strongest', '最強壯：the strongest。']],
        r: ['mc', 'Bo is the ___ boy in the hall.', ['strongest', 'strongerest', 'more strong', 'strongs'], '最高級：strongest。'] },
      { n: '長的字：the most＋形容詞', p: '長的形容詞用 <b>the most</b>＋原來的字：the <b>most</b> helpful、the <b>most</b> dangerous。',
        ex: [['He is the most helpful doctor in this town.', '他是這個鎮上最熱心的醫生。', 5], ['Red fire ants are the most dangerous ants.', '紅火蟻是最危險的螞蟻。']],
        q: [['mc', 'He is the ___ doctor in this town.', ['most helpful', 'helpfulest', 'more helpful', 'helpful most'], '長字：the most helpful。'], ['mc', 'Red fire ants are the ___ ants.', ['most dangerous', 'dangerousest', 'more dangerous', 'much dangerous'], 'the most dangerous。'], ['order', 'He is the most helpful doctor.', 'the most＋形容詞＋名詞。']],
        r: ['mc', 'This is the ___ picture in the museum.', ['most beautiful', 'beautifulest', 'more beautiful', 'beautiful'], 'the most beautiful。'] },
      { n: '不規則：the best、the worst', p: '<b>good → the best</b>、<b>bad → the worst</b>、<b>many / much → the most</b>。',
        ex: [['This is the best meal of my life.', '這是我這輩子最棒的一餐。', 1], ['We should prepare for the worst.', '我們要做最壞的打算。', 4]],
        q: [['mc', 'This is the ___ meal of my life.', ['best', 'goodest', 'better', 'most good'], 'good → the best。'], ['mc', 'That was the ___ day of the year. Everything went wrong.', ['worst', 'baddest', 'worse', 'most bad'], 'bad → the worst。'], ['fix', 'Kai got the goodest score.', 3, 'best', 'good → best。']],
        r: ['mc', 'Who has the ___ money?', ['most', 'more', 'many', 'much'], '最多：the most。'] },
      { n: '在哪個範圍：of / in', nogen: 1, p: '說「在…之中」：<b>of</b>＋一群（of all、of the three），<b>in</b>＋地方、團體（in the class、in the town）。',
        ex: [['He was the strongest of them all.', '他是他們之中最強壯的。', 4], ['He is the most helpful doctor in this town.', '他是這個鎮上最熱心的醫生。', 5]],
        q: [['mc', 'Kai is the youngest ___ the three.', ['of', 'in', 'at', 'on'], '一群人：of the three。'], ['mc', 'She is the tallest girl ___ our class.', ['in', 'of', 'at', 'on'], '團體、地方用 in（in our class 最標準）。'], ['mc', 'This is the best shop ___ town.', ['in', 'of', 'on', 'for'], '地方：in town。']],
        r: ['mc', 'Bo eats the most ___ all.', ['of', 'in', 'at', 'on'], 'of all。'] }] },
    { id: 'g8b_self', ic: '🪞', name: '自身訣', sub: '反身代名詞 myself、by oneself', forms: [
      { n: '反身代名詞長怎樣', p: '<b>myself</b>（我自己）、<b>yourself</b>、<b>himself</b>、<b>herself</b>、<b>itself</b>；複數 <b>ourselves</b>、<b>yourselves</b>、<b>themselves</b>。',
        ex: [['I did not think I could do it myself.', '我沒想到我自己做得到。', 2], ['We did it ourselves!', '我們自己做到了！', 2]],
        q: [['mc', 'We did it ___!', ['ourselves', 'ourself', 'us', 'our'], 'we → ourselves。'], ['mc', 'He made the cake ___.', ['himself', 'hisself', 'him', 'heself'], 'he → himself。'], ['fix', 'They did it theirselves.', 3, 'themselves.', 'they → themselves。']],
        r: ['mc', 'I can do it ___.', ['myself', 'meself', 'me', 'mine'], 'I → myself。'] },
      { n: '主詞和受詞是同一人', p: '做的人和被做的人<b>是同一個</b>，受詞要用反身代名詞：She looked at <b>herself</b> in the mirror.',
        ex: [['Mi looked very pleased with herself.', '小米一副很得意的樣子。', 2], ['Bring yourselves back too.', '也要把你們自己帶回來。', 1]],
        q: [['mc', 'I looked at ___ in the mirror.', ['myself', 'me', 'I', 'mine'], '同一人：myself。'], ['mc', 'Be careful. Don\'t hurt ___.', ['yourself', 'you', 'your', 'yours'], '同一人：yourself。'], ['fix', 'I cut me with the knife.', 2, 'myself', '自己割到自己：myself。']],
        r: ['mc', 'I taught ___ to swim.', ['myself', 'me', 'I', 'my'], '自己教自己：myself。'] },
      { n: 'by oneself＝獨自、enjoy oneself＝玩得開心', p: '<b>by myself / by herself</b>＝獨自一個人。<b>enjoy yourself</b>＝玩得開心。<b>help yourself</b>＝自己拿（吃）。',
        ex: [['Ling stood by herself at the window.', '小玲獨自站在窗邊。', 2], ['Help yourself to some cake.', '蛋糕請自己拿。']],
        q: [['mc', 'I went there by ___.', ['myself', 'me', 'my', 'I'], 'by myself：獨自。'], ['mc', 'Did you enjoy ___ at the party?', ['yourself', 'you', 'your', 'yours'], 'enjoy yourself：玩得開心。'], ['order', 'Help yourself to some cake.', 'help yourself to＋食物。']],
        r: ['mc', 'Did you go there by ___?', ['yourself', 'you', 'your', 'yours'], 'by yourself：獨自。'] }] },
    { id: 'g8b_used', ic: '🕰️', name: '往昔訣', sub: 'used to＋原形動詞', forms: [
      { n: 'used to＋原形＝以前常…（現在沒有了）', p: '<b>used to＋原形動詞</b>：以前常常…，現在已經不這樣了。不管主詞是誰都用 used to。',
        ex: [['She used to play the piano at concerts.', '她以前常在音樂會上彈鋼琴。', 2], ['I used to be afraid of water.', '我以前很怕水。']],
        q: [['mc', 'She used to ___ the piano.', ['play', 'playing', 'plays', 'played'], 'used to＋原形。'], ['mc', 'Kai ___ to be the weakest.', ['used', 'uses', 'use', 'using'], '以前：used to。'], ['fix', 'I used to living here.', 3, 'live', 'used to＋原形。']],
        r: ['mc', 'Hu used to ___ a lot of meat.', ['eat', 'eating', 'eats', 'ate'], 'used to＋原形。'] },
      { n: '否定和問句：use to', p: '否定：<b>didn\'t use to</b>＋原形。問句：<b>Did</b>＋主詞＋<b>use to</b>＋原形？（有 did 就不用 used）',
        ex: [['Did you use to live here?', '你以前住這裡嗎？'], ['I didn\'t use to like fish.', '我以前不喜歡吃魚。']],
        q: [['mc', 'Did you ___ to live here?', ['use', 'used', 'using', 'uses'], 'Did＋use to。'], ['mc', 'I ___ use to like fish.', ['didn\'t', 'don\'t', 'wasn\'t', 'doesn\'t'], '否定：didn\'t use to。'], ['order', 'Did you use to live here?', 'Did＋主詞＋use to＋原形？']],
        r: ['mc', 'He didn\'t ___ to talk much.', ['use', 'used', 'using', 'uses'], 'didn\'t use to。'] }] },
    { id: 'g8b_adv', ic: '🏃', name: '身法訣', sub: '情態副詞（slowly）及其比較級、最高級', forms: [
      { n: '形容詞＋ly＝副詞', kw: ['loudly', 'quickly'], p: '副詞說「<b>怎麼做</b>」：形容詞加 <b>-ly</b>：loud → loud<b>ly</b>、sad → sad<b>ly</b>、quick → quick<b>ly</b>。放在動詞（和受詞）後面。',
        ex: [['He laughed loudly.', '他大聲地笑了。', 3], ['The dog was running away very quickly.', '那隻狗飛快地跑走了。', 3]],
        q: [['mc', 'He laughed ___.', ['happily', 'happy', 'happyly', 'is happy'], '修飾動詞用副詞：happily。'], ['mc', '"And there is no food," said Bo ___.', ['sadly', 'sad', 'is sad', 'sader'], '怎麼說：sadly。'], ['fix', 'Mi answered the question quick.', 3, 'quickly.', '修飾 answered 用副詞 quickly。']],
        r: ['mc', 'Please walk ___.', ['carefully', 'careful', 'carefuly', 'is careful'], '副詞：carefully。'] },
      { n: '拼字和不規則：well、fast、hard', p: '<b>子音＋y</b> → ily：happy → happ<b>ily</b>、easy → eas<b>ily</b>。<b>le</b> → ly：gentle → gent<b>ly</b>。不規則：<b>good → well</b>；<b>fast、hard、late</b> 本身就是副詞。',
        ex: [['She sings well.', '她唱得很好。'], ['They played as hard as they could.', '他們盡全力地打。', 6]],
        q: [['mc', 'She sings very ___.', ['well', 'good', 'goodly', 'wellly'], 'good 的副詞：well。'], ['mc', 'Nana runs ___.', ['fast', 'fastly', 'fasting', 'faster than'], 'fast 本身就是副詞。'], ['fix', 'The children played happyly.', 3, 'happily.', 'happy → happily。']],
        r: ['mc', 'Bo works very ___.', ['hard', 'hardly', 'harding', 'hards'], 'hard 本身就是副詞（hardly 是幾乎不）。'] },
      { n: '副詞的比較：more slowly、faster', p: '比較怎麼做：-ly 的副詞用 <b>more / the most</b>（more slowly）；fast、hard 加 <b>er / est</b>；<b>well → better → the best</b>。',
        ex: [['She ran faster than anyone else.', '她跑得比任何人都快。', 4], ['Please speak more slowly.', '請講慢一點。']],
        q: [['mc', 'She ran ___ than anyone else.', ['faster', 'more fast', 'fastly', 'fastest'], 'fast → faster。'], ['mc', 'Please speak ___ slowly than before.', ['more', 'most', 'much', 'very'], '-ly 副詞比較：more slowly than。'], ['fix', 'Lan swims gooder than Bo.', 2, 'better', 'well 的比較：better。']],
        r: ['mc', 'Who runs ___ in your class?', ['the fastest', 'the most fast', 'fastly', 'faster than'], '最高級：the fastest。'] }] },
    { id: 'g8b_cause', ic: '🪄', name: '驅使訣', sub: '使役動詞 make / let / have＋O＋V', forms: [
      { n: 'let＋人＋原形＝讓…', kw: ['let', 'them', 'bite', 'go'], p: '<b>let</b>＋人（受格）＋<b>原形動詞</b>：讓某人做（允許）。不加 to。',
        ex: [['Do not let them bite you.', '別讓牠們咬到你。', 2], ['They let them go in Black Tooth\'s camp.', '他們把動物放進黑牙的營地。', 3]],
        q: [['mc', 'Do not let them ___ you.', ['bite', 'to bite', 'bites', 'biting'], 'let＋人＋原形。'], ['mc', 'Mom let ___ play outside.', ['me', 'I', 'my', 'mine'], 'let 後面用受格。'], ['fix', 'Let me to help you.', 2, '（拿掉 to）', 'let＋人＋原形，不加 to。']],
        r: ['mc', 'Please let me ___ with you.', ['go', 'to go', 'going', 'goes'], 'let＋人＋原形。'] },
      { n: 'make＋人＋原形＝叫…一定要做', p: '<b>make</b>＋人＋<b>原形動詞</b>：叫某人做（不管他想不想）。過去式 made。',
        ex: [['His mother made him eat a lot of sandwiches.', '他媽媽叫他吃很多三明治。'], ['The teacher made us run ten laps.', '老師叫我們跑十圈。']],
        q: [['mc', 'The teacher made us ___ ten laps.', ['run', 'to run', 'running', 'ran'], 'make＋人＋原形。'], ['mc', 'Mom made ___ clean my room.', ['me', 'I', 'my', 'mine'], 'make 後面用受格。'], ['fix', 'He made me to wait.', 3, '（拿掉 to）', 'make＋人＋原形，不加 to。']],
        r: ['mc', 'Don\'t make me ___ it again.', ['say', 'to say', 'saying', 'says'], 'make＋人＋原形。'] },
      { n: 'have＋人＋原形＝請…做', p: '<b>have</b>＋人＋<b>原形動詞</b>：請（叫）某人去做：I\'ll <b>have</b> Bo <b>carry</b> it.',
        ex: [['I\'ll have Bo carry the box.', '我會請阿波搬箱子。'], ['Master Shen had them pack their bags.', '沈師父叫他們收拾行李。']],
        q: [['mc', 'I\'ll have Bo ___ the box.', ['carry', 'to carry', 'carrying', 'carries'], 'have＋人＋原形。'], ['order', 'I\'ll have Bo carry the box.', 'have＋人＋原形。'], ['mc', 'Master Shen had them ___ their bags.', ['pack', 'to pack', 'packing', 'packs'], 'have＋人＋原形。']],
        r: ['mc', 'Please have him ___ me back.', ['call', 'to call', 'calling', 'calls'], 'have＋人＋原形。'] },
      { n: 'make＋人＋形容詞＝讓…變得', p: '<b>make</b>＋人／東西＋<b>形容詞</b>：讓…變得…：make Kai <b>happy</b>、make the sea <b>angry</b>。',
        ex: [['Gao wanted to make Kai happy again.', '阿高想讓阿凱再開心起來。', 3], ['The earthquake had made the sea angry.', '地震讓大海生氣了。', 4]],
        q: [['mc', 'Gao wanted to make Kai ___ again.', ['happy', 'happily', 'is happy', 'to happy'], 'make＋人＋形容詞。'], ['mc', 'The news made her ___.', ['sad', 'sadly', 'is sad', 'to sad'], 'make＋人＋形容詞。'], ['fix', 'This song makes me happily.', 4, 'happy.', 'make＋人＋形容詞：happy。']],
        r: ['mc', 'The hot soup made us ___.', ['warm', 'warmly', 'is warm', 'to warm'], 'make＋人＋形容詞。'] }] },
    { id: 'g8b_sense', ic: '👂', name: '聽風訣', sub: '感官動詞 see / hear / watch / feel＋O＋V / V-ing', forms: [
      { n: '感官動詞＋人＋原形（整件事）', kw: ['heard', 'him', 'come', 'hear', 'say'], p: '<b>see、hear、watch、feel</b>＋人／東西＋<b>原形動詞</b>：看到（聽到）整件事從頭到尾。不加 to。',
        ex: [['No one heard him come in.', '沒有人聽到他進來。', 1], ['He could hear the cook say a bad word.', '他聽得到廚師說了一句髒話。', 3]],
        q: [['mc', 'No one heard him ___ in.', ['come', 'to come', 'comes', 'came'], 'hear＋人＋原形。'], ['mc', 'I saw ___ open the door.', ['her', 'she', 'hers', 'herself'], '感官動詞後面用受格。'], ['fix', 'I watched him to cross the street.', 3, '（拿掉 to）', '感官動詞＋人＋原形，不加 to。']],
        r: ['mc', 'We heard the bell ___.', ['ring', 'to ring', 'rings', 'rang'], 'hear＋東西＋原形。'] },
      { n: '感官動詞＋人＋V-ing（正在做）', p: '看到（聽到）的那一刻<b>正在進行</b>，用 <b>V-ing</b>：I saw him <b>running</b>.',
        ex: [['I felt the ground shaking.', '我感覺到地面在搖。'], ['Kai saw Mi swimming in the river.', '阿凱看到小米在河裡游泳。']],
        q: [['mc', 'I felt the ground ___.', ['shaking', 'to shake', 'shakes', 'shook'], '正在搖：feel＋O＋V-ing。'], ['mc', 'Kai saw Mi ___ in the river.', ['swimming', 'to swim', 'swims', 'swam'], '正在游：see＋O＋V-ing。'], ['order', 'I can hear someone singing.', 'hear＋人＋V-ing。']],
        r: ['mc', 'Did you see the dog ___ after the goose?', ['running', 'to run', 'runs', 'ran'], 'see＋O＋V-ing。'] }] },
    { id: 'g8b_must', ic: '📏', name: '戒律訣', sub: 'should / must / mustn\'t', forms: [
      { n: 'should＋原形＝應該', p: '<b>should</b>＋原形：應該（建議）。否定 <b>shouldn\'t</b>：不應該。',
        ex: [['We should prepare for the worst.', '我們應該做最壞的打算。', 4], ['You should rest.', '你應該休息。']],
        q: [['mc', 'You look tired. You should ___.', ['rest', 'to rest', 'resting', 'rests'], 'should＋原形。'], ['mc', 'You ___ eat so much candy.', ['shouldn\'t', 'don\'t should', 'not should', 'should not to'], '不應該：shouldn\'t。'], ['fix', 'He should goes to bed now.', 2, 'go', 'should＋原形。']],
        r: ['mc', 'We should ___ for the worst.', ['prepare', 'to prepare', 'preparing', 'prepares'], 'should＋原形。'] },
      { n: 'must＋原形＝一定要', p: '<b>must</b>＋原形：一定要、必須（規定、很重要）。不管主詞都用 must。',
        ex: [['Everyone must stay inside.', '所有人都必須待在室內。', 4], ['You must be home by nine.', '你九點前一定要回家。']],
        q: [['mc', 'Everyone must ___ inside.', ['stay', 'to stay', 'stays', 'staying'], 'must＋原形。'], ['order', 'Everyone must stay inside.', 'must＋原形。'], ['fix', 'She musts finish her homework.', 1, 'must', 'must 不加 s。']],
        r: ['mc', 'You must ___ quiet in the library.', ['be', 'are', 'to be', 'being'], 'must＋原形 be。'] },
      { n: 'mustn\'t＝不准', p: '<b>mustn\'t（must not）</b>＋原形：<b>絕對不可以</b>（禁止）。',
        ex: [['You mustn\'t swim in that river.', '你絕對不可以在那條河裡游泳。'], ['We mustn\'t be late.', '我們絕不能遲到。']],
        q: [['mc', 'You ___ swim in that river. It\'s dangerous.', ['mustn\'t', 'not must', 'must', 'don\'t must'], '禁止：mustn\'t。'], ['mc', 'We mustn\'t ___ late.', ['be', 'are', 'to be', 'being'], 'mustn\'t＋原形。'], ['order', 'You mustn\'t touch the box.', 'mustn\'t＋原形。']],
        r: ['mc', 'Students ___ run in the hall. It\'s a rule.', ['mustn\'t', 'doesn\'t', 'must', 'not must'], '規定不准：mustn\'t。'] }] },
    { id: 'g8b_if', ic: '🔀', name: '若然訣', sub: '連接詞 if（條件句）', forms: [
      { n: 'If＋現在式，主要句用 will', kw: ['If', 'is', 'will', 'fail'], p: '如果…（條件），就會…：<b>If＋現在式</b>，<b>will＋原形</b>。if 句子講未來也用<b>現在式</b>。',
        ex: [['If the typhoon is bad, there will be no clean water.', '如果颱風很強，就會沒有乾淨的水。', 4], ['If you fail, you will stay here and study.', '如果你們輸了，就要留下來念書。', 6]],
        q: [['mc', 'If it ___ tomorrow, we will stay home.', ['rains', 'will rain', 'rained', 'raining'], 'if 子句用現在式。'], ['mc', 'If you help me, I ___ give you a cake.', ['will', 'am', 'was', 'are'], '主要句用 will。'], ['fix', 'If you will come, I will be happy.', 2, '（拿掉 will）', 'if 子句不用 will。']],
        r: ['mc', 'If your group ___, you can go.', ['wins', 'will win', 'won', 'winning'], 'if 子句用現在式。'] },
      { n: 'If…，＋祈使句', p: 'if 子句後面也可以直接接命令：<b>If</b> you need help, <b>call</b> me.',
        ex: [['If you need a place to stay, go to her.', '如果需要地方住，就去找她。', 4], ['If you meet Mi, give her some.', '如果遇到小米，分她一點。', 1]],
        q: [['mc', 'If you need a place to stay, ___ to her.', ['go', 'goes', 'going', 'went'], '祈使句用原形。'], ['order', 'If you need help, call me.', 'If＋句子，原形動詞…'], ['mc', 'If you see Kai, ___ him to call me.', ['tell', 'tells', 'telling', 'told'], '祈使句用原形。']],
        r: ['mc', 'If you are tired, ___ a rest.', ['take', 'takes', 'taking', 'took'], '祈使句用原形。'] },
      { n: 'if 放前面加逗號，放後面不加', nogen: 1, p: '<b>If</b> 子句在前：中間加<b>逗號</b>。if 子句在後：<b>不用</b>逗號：We will go <b>if</b> it is sunny.',
        ex: [['He will be OK if we take care of it today.', '如果我們今天處理，他就會沒事。', 5], ['If Kai and Lan are in, count me in.', '如果阿凱和阿蘭參加，算我一個。', 6]],
        q: [['mc', '選出正確的句子', ['We will go if it is sunny.', 'We will go, if it will be sunny.', 'If it is sunny we go will.', 'If it will be sunny, we go.'], 'if 在後面不加逗號，也不用 will。'], ['order', 'We will go if it is sunny.', '主要句＋if＋句子。'], ['mc', 'He will be OK ___ we take care of it today.', ['if', 'so', 'but', 'or'], '條件：if。']],
        r: ['mc', '選出正確的句子', ['If it rains, we will stay home.', 'If it rains we will, stay home.', 'We will stay home, if it rains.', 'If it will rain, we stay home.'], 'if 在前加逗號；if 在後不加；if 子句用現在式。'] }] },
    { id: 'g8b_some', ic: '👥', name: '眾數訣', sub: '不定代名詞 some of / all of / each of / both of', forms: [
      { n: 'some of / all of＋the／代名詞', kw: ['some', 'all', 'of', 'the', 'them'], p: '一部分、全部：<b>some of</b>、<b>all of</b>、<b>most of</b>＋<b>the＋名詞</b> 或 <b>受格代名詞</b>（them、us）。',
        ex: [['He took out some of the dry meat.', '他拿出一些肉乾。', 1], ['Almost all of them came.', '他們差不多都來了。', 3]],
        q: [['mc', 'He took out some ___ the dry meat.', ['of', 'in', 'for', 'at'], 'some of the＋名詞。'], ['mc', 'All of ___ came to the party.', ['them', 'they', 'their', 'theirs'], 'of 後面用受格。'], ['fix', 'Most of students like music.', 2, 'the students', 'of 後面要有 the。']],
        r: ['mc', 'Some of ___ are from the city.', ['us', 'we', 'our', 'ours'], 'of 後面用受格。'] },
      { n: 'one of＋複數名詞＋單數動詞', p: '<b>one of</b>＋<b>複數</b>名詞（其中一個），動詞跟著 one 用<b>單數</b>：One of his teeth <b>was</b> black.',
        ex: [['One of his teeth was black.', '他有一顆牙是黑的。', 2], ['Li\'s family was one of them.', '小莉家就是其中之一。', 4]],
        q: [['mc', 'One of his teeth ___ black.', ['was', 'were', 'are', 'be'], 'one 是單數：was。'], ['mc', 'One of my ___ lives in Taipei.', ['friends', 'friend', 'friend\'s', 'friendes'], 'one of＋複數名詞。'], ['fix', 'One of the boys are my brother.', 4, 'is', 'one 是單數：is。']],
        r: ['mc', 'One of the eggs ___ broken.', ['is', 'are', 'were', 'be'], 'one 是單數。'] },
      { n: 'each of 用單數、both of 用複數', p: '<b>each of</b>（每一個）＋複數名詞，動詞用<b>單數</b>。<b>both of</b>（兩個都）動詞用<b>複數</b>。',
        ex: [['Each of the teams has a map.', '每一隊都有一張地圖。'], ['Both of them are my friends.', '他們兩個都是我的朋友。']],
        q: [['mc', 'Each of the teams ___ a map.', ['has', 'have', 'having', 'are'], 'each 是單數：has。'], ['mc', 'Both of them ___ my friends.', ['are', 'is', 'am', 'be'], 'both 是複數：are。'], ['fix', 'Each of the students have a book.', 4, 'has', 'each 用單數：has。']],
        r: ['mc', 'Both of the boxes ___ heavy.', ['are', 'is', 'was', 'be'], 'both 用複數。'] },
      { n: 'all of / some of 動詞看後面的名詞', p: '<b>all of、some of、most of</b> 的動詞，看 of 後面：可數複數用<b>複數</b>動詞，不可數用<b>單數</b>：All of the water <b>is</b> clean. All of the eggs <b>are</b> fresh.',
        ex: [['Some of it is below sea level.', '有些地方比海平面還低。', 2], ['All of the food stands look great.', '所有的小吃攤看起來都很棒。']],
        q: [['mc', 'Some of the land ___ below sea level.', ['is', 'are', 'were', 'be'], 'land 不可數：is。'], ['mc', 'All of the food stands ___ great.', ['look', 'looks', 'looking', 'is look'], 'stands 複數：look。'], ['mc', 'Most of the milk ___ gone.', ['is', 'are', 'were', 'be'], 'milk 不可數：is。']],
        r: ['mc', 'Some of the students ___ late.', ['are', 'is', 'was', 'be'], 'students 複數：are。'] }] },
    { id: 'g8b_though', ic: '🌗', name: '轉念訣', sub: 'although / though', forms: [
      { n: 'although / though＝雖然', nogen: 1, kw: ['Although', 'though'], p: '<b>although</b> 或 <b>though</b>＋句子：雖然…，（還是）…。兩個意思一樣。',
        ex: [['Although it was raining, they kept walking.', '雖然在下雨，他們還是繼續走。'], ['Though Bo was tired, he carried the box.', '雖然阿波很累，他還是搬著箱子。']],
        q: [['mc', '___ it was raining, they kept walking.', ['Although', 'Because', 'So', 'But'], '雖然：Although。'], ['mc', '___ Bo was tired, he carried the box.', ['Though', 'Because', 'So', 'And'], '雖然：Though。'], ['order', 'Although he was tired, he kept going.', 'Although＋句子，句子。']],
        r: ['mc', 'She went to school ___ she was very sick. She didn\'t want to miss the test.', ['although', 'because', 'so', 'if'], '雖然生病還是去：although。'] },
      { n: '有 although 就不能再加 but', p: '中文說「雖然…<b>但是</b>…」，英文<b>只能選一個</b>：用 although 就不加 but。',
        ex: [['Although Kai was small, he was strong.', '雖然阿凱個子小，卻很強壯。'], ['Kai was small, but he was strong.', '阿凱很小，但是他很強壯。']],
        q: [['mc', '選出正確的句子', ['Although Kai was small, he was strong.', 'Although Kai was small, but he was strong.', 'Kai although was small, but strong.', 'But Kai was small, although he was strong.'], 'although 和 but 只能用一個。'], ['fix', 'Though it was late, but she kept reading.', 4, '（拿掉 but）', '有 though 就不加 but。'], ['order', 'Although Kai was small, he was strong.', 'Although＋句子，句子（不加 but）。']],
        r: ['mc', '選出正確的句子', ['Although the box was heavy, Bo picked it up.', 'Although the box was heavy, but Bo picked it up.', 'Although the box was heavy, so Bo picked it up.', 'The box was heavy, although but Bo picked it up.'], '有 although 就不用 but、so。'] }] },
    { id: 'g8b_notonly', ic: '➕', name: '雙全訣', sub: 'not only…but also…', forms: [
      { n: 'not only A but also B＝不但…而且…', kw: ['not', 'only', 'but', 'also'], p: '<b>not only A but also B</b>：不但 A，而且 B。A、B 要是同一種詞（都是形容詞、都是名詞、都是動詞）。',
        ex: [['Music is not only for fighting, but also for friends.', '音樂不只是用來打鬥，也是為了朋友。', 4], ['Bo is not only strong but also kind.', '阿波不但強壯，而且善良。']],
        q: [['mc', 'Bo is not only strong ___ kind.', ['but also', 'and also', 'so also', 'or also'], 'not only…but also。'], ['mc', 'Lan is not ___ smart but also strong.', ['only', 'also', 'just so', 'even'], 'not only。'], ['order', 'Bo is not only strong but also kind.', 'not only A but also B。']],
        r: ['mc', 'She can not only sing ___ dance.', ['but also', 'and', 'or', 'so'], 'not only…but also。'] },
      { n: '連主詞時，動詞看 B', p: '<b>Not only A but also B</b> 當主詞，動詞跟著<b>靠近的 B</b>：Not only Kai but also <b>his friends are</b> happy.',
        ex: [['Not only Kai but also his friends are happy.', '不只阿凱，他的朋友們也很開心。'], ['Not only the boys but also Lan is here.', '不只男生們，阿蘭也在這裡。']],
        q: [['mc', 'Not only Kai but also his friends ___ happy.', ['are', 'is', 'am', 'be'], '看 B：friends → are。'], ['mc', 'Not only the boys but also Lan ___ here.', ['is', 'are', 'were', 'be'], '看 B：Lan → is。'], ['fix', 'Not only you but also I are late.', 6, 'am', '看 B：I → am。']],
        r: ['mc', 'Not only Bo but also his parents ___ farmers.', ['are', 'is', 'was', 'be'], '看 B：parents → are。'] }] },
    { id: 'g8b_tag', ic: '❓', name: '回問訣', sub: '附加問句 …, can\'t you?', forms: [
      { n: '前面肯定，後面否定', kw: ['can\'t', 'isn\'t'], p: '句子後面加小問句「…對吧？」：前面<b>肯定</b>，後面用<b>否定縮寫</b>＋<b>代名詞</b>：You can throw a ball, <b>can\'t you</b>?',
        ex: [['You can throw a ball, can\'t you?', '你會丟球，對吧？'], ['It\'s still in your ears, isn\'t it?', '那聲音還在你耳朵裡，對吧？', 3]],
        q: [['mc', 'You can throw a ball, ___ you?', ['can\'t', 'can', 'don\'t', 'aren\'t'], '肯定＋否定：can\'t you。'], ['mc', 'It\'s still in your ears, ___ it?', ['isn\'t', 'is', 'doesn\'t', 'wasn\'t'], 'It\'s → isn\'t it。'], ['fix', 'Bo is hungry, isn\'t Bo?', 4, 'he?', '附加問句用代名詞：he。']],
        r: ['mc', 'They are your friends, ___ they?', ['aren\'t', 'are', 'don\'t', 'isn\'t'], 'are → aren\'t they。'] },
      { n: '前面否定，後面肯定', p: '前面是<b>否定</b>，後面用<b>肯定</b>：You aren\'t tired, <b>are you</b>?',
        ex: [['You aren\'t tired, are you?', '你不累，對吧？'], ['Kai can\'t swim, can he?', '阿凱不會游泳，對吧？']],
        q: [['mc', 'You aren\'t tired, ___ you?', ['are', 'aren\'t', 'do', 'don\'t'], '否定＋肯定：are you。'], ['mc', 'Kai can\'t swim, ___ he?', ['can', 'can\'t', 'does', 'is'], '否定＋肯定：can he。'], ['fix', 'She isn\'t here, isn\'t she?', 3, 'is', '前面否定，後面肯定：is she。']],
        r: ['mc', 'It won\'t rain, ___ it?', ['will', 'won\'t', 'does', 'is'], 'won\'t → will it。'] },
      { n: '一般動詞用 do / does / did', p: '前面是一般動詞，附加問句用 <b>don\'t / doesn\'t / didn\'t</b>：You like it, <b>don\'t you</b>? He ate it, <b>didn\'t he</b>?',
        ex: [['You like fish, don\'t you?', '你喜歡魚，對吧？'], ['Mi ate the meat, didn\'t she?', '小米吃了肉，對吧？']],
        q: [['mc', 'You like fish, ___ you?', ['don\'t', 'aren\'t', 'doesn\'t', 'can\'t'], '現在式一般動詞：don\'t。'], ['mc', 'Mi ate the meat, ___ she?', ['didn\'t', 'doesn\'t', 'wasn\'t', 'don\'t'], '過去式：didn\'t。'], ['mc', 'Bo likes cake, ___ he?', ['doesn\'t', 'don\'t', 'isn\'t', 'didn\'t'], 'likes（第三人稱）：doesn\'t。']],
        r: ['mc', 'They went home, ___ they?', ['didn\'t', 'don\'t', 'weren\'t', 'aren\'t'], '過去式：didn\'t。'] },
      { n: '祈使句和 Let\'s', p: '祈使句後面加 <b>will you?</b>（請…好嗎，也可用 won\'t you?）；<b>Let\'s</b>… 後面加 <b>shall we?</b>',
        ex: [['Open the door, will you?', '請開門，好嗎？'], ['Let\'s go, shall we?', '我們走吧，好嗎？']],
        q: [['mc', 'Open the door, ___ you?', ['will', 'do', 'are', 'shall'], '祈使句：will you。'], ['mc', 'Let\'s go, ___ we?', ['shall', 'will', 'don\'t', 'do'], 'Let\'s：shall we。'], ['order', 'Let\'s go, shall we?', 'Let\'s…, shall we?']],
        r: ['mc', 'Let\'s eat lunch together, ___ we?', ['shall', 'will', 'do', 'don\'t'], 'Let\'s：shall we。'] }] },
    { id: 'g8b_that', ic: '💭', name: '心聲訣', sub: 'that 名詞子句', forms: [
      { n: 'think / know / hope＋that＋句子', kw: ['think', 'know', 'that'], p: '想、知道、希望「一件事」：<b>think / know / hope / say＋that＋句子</b>。that 後面是完整的句子（主詞＋動詞）。',
        ex: [['I think that she likes you.', '我覺得她喜歡你。', 1], ['I know that you are afraid.', '我知道你在害怕。', 2]],
        q: [['mc', 'I think ___ she likes you.', ['that', 'what', 'which', 'who'], '想一件事：think that＋句子。'], ['mc', 'I hope that you ___ the test.', ['pass', 'passing', 'to pass', 'passes'], 'that 後面是完整句子：you pass。'], ['order', 'I know that you are afraid.', 'know＋that＋句子。']],
        r: ['mc', 'Kai said ___ he heard a voice.', ['that', 'what', 'who', 'which'], 'said that＋句子。'] },
      { n: 'that 可以省略', p: '口語常把 <b>that</b> 省掉，意思不變：I think (that) animals are smarter than people.',
        ex: [['I think animals are smarter than people.', '我覺得動物比人聰明。', 5], ['I knew it was a mistake to eat so much.', '我就知道吃那麼多是個錯誤。', 1]],
        q: [['mc', '選出跟 I think that Bo is right. 意思一樣的句子', ['I think Bo is right.', 'I think Bo right.', 'I think is Bo right.', 'I think that Bo.'], 'that 可以省略。'], ['order', 'I think animals are smarter than people.', 'think＋（that）＋句子。'], ['mc', '選出正確的句子', ['I knew it was a mistake.', 'I knew it a mistake.', 'I knew was it a mistake.', 'I knew that a mistake.'], '省掉 that，後面還是要完整的句子。']],
        r: ['mc', 'I knew it ___ a mistake.', ['was', 'is being', 'were', 'be'], '句子：it was。'] },
      { n: 'sure / happy / true＋that＋句子', p: '對一件事的感覺：<b>I\'m sure / I\'m happy / It\'s true＋that＋句子</b>。',
        ex: [['I\'m sure that we can win.', '我確定我們能贏。'], ['I\'m happy that you are here.', '我很高興你在這裡。']],
        q: [['mc', 'I\'m sure ___ we can win.', ['that', 'what', 'which', 'how'], 'sure that＋句子。'], ['mc', 'I\'m happy that you ___ here.', ['are', 'be', 'being', 'is'], 'you are。'], ['order', 'I\'m happy that you are here.', 'happy＋that＋句子。']],
        r: ['mc', 'It\'s true ___ Mi can swim fast.', ['that', 'what', 'who', 'which'], 'It\'s true that＋句子。'] }] },
    // ===== 九上（2026-12-20：例句用翰林／康軒九上小說，第三格＝那一冊第幾課） =====
    { id: 'g9a_perf', ic: '⏳', name: '經歷訣', sub: '現在完成式（ever/never、for/since、already/yet）', forms: [
      { n: 'have / has＋過去分詞', kw: ['have', 'has', 'seen', 'lived'], p: '現在完成式＝<b>have / has＋過去分詞</b>：從以前到現在「做過、已經、一直」。I、you、we、they 用 <b>have</b>；he、she、it 用 <b>has</b>。',
        ex: [['I have seen several bad things this month.', '這個月我看過好幾件壞事。', 2], ['Nobody has lived here for a hundred years.', '一百年來都沒有人住在這裡。', 2]],
        q: [['mc', 'We ___ looked after her for twenty years.', ['have', 'has', 'are', 'is'], 'We 用 have。'], ['mc', 'She ___ lived here for ten years.', ['has', 'have', 'is', 'are'], 'She 用 has。'], ['fix', 'He have finished his homework.', 1, 'has', 'He 用 has。']],
        r: ['mc', 'They ___ seen that movie.', ['have', 'has', 'is', 'are'], 'They 用 have。'] },
      { n: '過去分詞怎麼變', p: '規則動詞和過去式一樣加 <b>-ed</b>（looked、lived）。不規則要背：see → <b>seen</b>、do → <b>done</b>、eat → <b>eaten</b>、be → <b>been</b>、have → <b>had</b>、write → <b>written</b>。',
        ex: [['It is the best thing I have done as an actress.', '這是我當演員以來做過最棒的事。', 2], ['That is the most fun I have had in twenty years.', '那是我二十年來最開心的一次。', 3]],
        q: [['mc', 'I have ___ that movie.', ['seen', 'saw', 'see', 'seeing'], 'see → seen。'], ['mc', 'Have you ___ lunch?', ['eaten', 'ate', 'eat', 'eating'], 'eat → eaten。'], ['fix', 'She has wrote a letter.', 2, 'written', 'write → written。']],
        r: ['mc', 'We have ___ our homework.', ['done', 'did', 'do', 'doing'], 'do → done。'] },
      { n: '否定和問句', kw: ['Have', 'never'], p: '否定：<b>haven\'t / hasn\'t</b>＋過去分詞。問句：把 <b>Have / Has</b> 放最前面：Have you eaten? — Yes, I <b>have</b>. / No, I <b>haven\'t</b>.',
        ex: [['Have you eaten yet?', '你吃過了嗎？', 1], ['I have never tried.', '我從來沒試過。', 1]],
        q: [['mc', '___ you eaten yet?', ['Have', 'Has', 'Are', 'Do'], 'you 用 Have 開頭。'], ['mc', 'Has Bo finished? — Yes, he ___.', ['has', 'have', 'is', 'does'], 'Has 問，has 答。'], ['fix', 'Kai hasn\'t finish his work.', 2, 'finished', 'hasn\'t＋過去分詞。']],
        r: ['mc', 'I ___ seen a ghost.', ['haven\'t', 'don\'t', 'am not', 'hasn\'t'], '否定：haven\'t＋過去分詞。'] },
      { n: 'ever、never、already、yet', nogen: 1, kw: ['ever', 'never'], p: '<b>ever</b>＝曾經（問句）、<b>never</b>＝從來沒有、<b>already</b>＝已經（肯定句）、<b>yet</b>＝還（沒）、已經（否定句、問句，放句尾）。',
        ex: [['Have you ever been to the old city?', '你去過舊城嗎？', 1], ['That has never happened before.', '那種事從來沒發生過。', 2]],
        q: [['mc', 'Have you ___ been to Japan?', ['ever', 'yet', 'ago', 'since'], '問「曾經」：ever。'], ['mc', 'I have ___ finished my homework. I can play now.', ['already', 'yet', 'ever', 'ago'], '肯定句「已經」：already。'], ['mc', 'I haven\'t eaten lunch ___.', ['yet', 'already', 'ever', 'ago'], '否定句句尾：yet。']],
        r: ['mc', 'That has ___ happened before.', ['never', 'ever', 'yet', 'ago'], '從來沒有：never。'] },
      { n: 'for＋一段時間、since＋起點', kw: ['for', 'since'], p: '<b>for</b>＋一段時間（for twenty years）；<b>since</b>＋開始的時間點（since 2020、since last week）。',
        ex: [['We have looked after her for twenty years.', '我們照顧她二十年了。', 2], ['I\'ve been bored for a year.', '我已經無聊一年了。', 3], ['We have lived here since 2020.', '我們從 2020 年就住在這裡。']],
        q: [['mc', 'We have lived here ___ 2020.', ['since', 'for', 'ago', 'in'], '起點：since 2020。'], ['mc', 'She has studied English ___ three years.', ['for', 'since', 'ago', 'in'], '一段時間：for three years。'], ['fix', 'I have known him since five years.', 4, 'for', '一段時間用 for。']],
        r: ['mc', 'Kai has been here ___ last week.', ['since', 'for', 'ago', 'in'], '起點：since last week。'] },
      { n: '有 yesterday、ago 就用過去式', nogen: 1, p: '說出<b>過去某個時間</b>（yesterday、last year、two days ago），用<b>過去式</b>，不能用現在完成式。',
        ex: [['I saw him yesterday.', '我昨天看到他。'], ['I have seen him three times this month.', '這個月我看過他三次。']],
        q: [['mc', 'Kai ___ to Taipei last year.', ['went', 'has gone', 'has been', 'goes'], 'last year：過去式。'], ['mc', '選出正確的句子', ['I saw it two days ago.', 'I have seen it two days ago.', 'I have see it two days ago.', 'I seen it two days ago.'], 'ago 用過去式。'], ['fix', 'I have bought it yesterday.', 1, '（拿掉 have）', 'yesterday 用過去式 bought。']],
        r: ['mc', 'We ___ here since May.', ['have lived', 'lived', 'live', 'are living'], 'since May：現在完成式。'] }] },
    { id: 'g9a_feel', ic: '🎭', name: '感受訣', sub: '現在分詞／過去分詞當形容詞（exciting / excited）', forms: [
      { n: '-ing：讓人覺得…', kw: ['boring', 'exciting'], p: '<b>-ing</b> 形容詞說「這件事、這東西<b>讓人</b>覺得…」：a <b>boring</b> class（讓人無聊的課）、an <b>exciting</b> game。人也可以用 -ing：He is <b>boring</b>.（他這個人很無聊，讓別人覺得無聊）',
        ex: [['People said plays were boring.', '人們說戲劇很無聊。', 2], ['They wanted something more exciting.', '他們想要更刺激的東西。', 2]],
        q: [['mc', 'The movie was very ___.', ['boring', 'bored', 'bore', 'bores'], '電影讓人無聊：boring。'], ['mc', 'This game is ___.', ['exciting', 'excited', 'excite', 'excites'], '遊戲讓人興奮：exciting。'], ['fix', 'The story is very interested.', 4, 'interesting.', '故事讓人覺得有趣：interesting。']],
        r: ['mc', 'The news was ___. We didn\'t believe it.', ['surprising', 'surprised', 'surprise', 'surprises'], '消息讓人驚訝：surprising。'] },
      { n: '-ed：人自己覺得…', kw: ['bored', 'excited'], p: '<b>-ed</b> 形容詞說「<b>人</b>自己覺得…」：I am <b>bored</b>（我覺得無聊）、Bo looked <b>excited</b>。',
        ex: [['They were bored with them.', '他們看膩了。', 2], ['Bo looked excited for the first time that day.', '那天阿波第一次看起來很興奮。', 2]],
        q: [['mc', 'I am ___ in music.', ['interested', 'interesting', 'interest', 'interests'], '人覺得有興趣：interested in。'], ['mc', 'Bo was ___ about the trip.', ['excited', 'exciting', 'excite', 'excites'], '人覺得興奮：excited。'], ['fix', 'Kai\'s friends were exciting for him.', 3, 'excited', '人覺得興奮：excited。']],
        r: ['mc', 'We were ___ to hear the news.', ['surprised', 'surprising', 'surprise', 'surprises'], '人覺得驚訝：surprised。'] },
      { n: '一起比一比', p: '先問：主詞是<b>人的感覺</b>（-ed），還是<b>東西給人的感覺</b>（-ing）？The walk was <b>tiring</b>, so I was <b>tired</b>.',
        ex: [['It was a surprising end to a scary night.', '可怕的一夜，結局卻出人意料。', 2], ['The driver looked surprised.', '司機看起來很驚訝。', 2]],
        q: [['mc', 'This walk is so ___. I want to sit down.', ['tiring', 'tired', 'tire', 'tires'], '這件事讓人累：tiring。'], ['mc', 'The driver was ___ to see us.', ['surprised', 'surprising', 'surprise', 'surprises'], '司機自己覺得驚訝：surprised。'], ['mc', '選出正確的句子', ['The class was boring, so I was bored.', 'The class was bored, so I was boring.', 'The class was boring, so I was boring.', 'The class was bored, so I was bored.'], '課讓人無聊 boring；我覺得無聊 bored。']],
        r: ['mc', '選出正確的句子', ['I am tired after the tiring walk.', 'I am tiring after the tired walk.', 'I am tired after the tired walk.', 'I am tiring after the tiring walk.'], '人覺得累 tired；路程讓人累 tiring。'] }] },
    { id: 'g9a_too', ic: '📐', name: '程度訣', sub: 'too…to / so…that / enough…to', forms: [
      { n: 'too＋形容詞＋to V＝太…而不能', kw: ['too', 'to'], p: '<b>too＋形容詞＋to＋原形</b>：太…所以<b>不能</b>…（句子裡沒有 not，意思卻是否定）。',
        ex: [['He was too old to care.', '他年紀太大，不在乎了。', 1], ['The box is too heavy to carry.', '箱子太重，搬不動。']],
        q: [['mc', 'The box is too heavy ___ carry.', ['to', 'for', 'that', 'so'], 'too…to＋原形。'], ['mc', 'Kai was ___ tired to walk.', ['too', 'very', 'so', 'enough'], 'too…to。'], ['fix', 'He is too young to driving.', 5, 'drive.', 'to 後面用原形：drive。']],
        r: ['mc', 'It\'s too late ___ go out.', ['to', 'for', 'that', 'so'], 'too…to＋原形。'] },
      { n: '形容詞＋enough to V＝夠…可以', kw: ['enough'], p: '<b>形容詞＋enough＋to＋原形</b>：夠…，可以…。enough 放在形容詞<b>後面</b>：old <b>enough</b>、tall <b>enough</b>。',
        ex: [['He is tall enough to reach the box.', '他夠高，拿得到箱子。'], ['She is old enough to go to school.', '她夠大，可以上學了。']],
        q: [['mc', 'She is old ___ to go to school.', ['enough', 'too', 'so', 'very'], '夠大：old enough。'], ['mc', 'He is ___ to reach the box.', ['tall enough', 'enough tall', 'very tall', 'so tall'], 'enough 放形容詞後面。'], ['order', 'She is old enough to go to school.', '形容詞＋enough＋to V。']],
        r: ['mc', 'Are you ___ to drive?', ['old enough', 'enough old', 'very old', 'so old'], 'old enough。'] },
      { n: 'so＋形容詞／副詞＋that＋句子＝如此…以致於', kw: ['so', 'that'], p: '<b>so＋形容詞／副詞＋that＋句子</b>：太…，所以（結果）…。that 後面是完整的句子。',
        ex: [['Bo clapped so hard that his chair fell over.', '阿波拍手拍得太用力，椅子都翻倒了。', 5], ['Grandfather Rice was so happy that he made Kai a chocolate cake.', '米爺爺高興得幫阿凱做了一個巧克力蛋糕。', 2]],
        q: [['mc', 'Bo clapped so hard ___ his chair fell over.', ['that', 'to', 'than', 'as'], 'so…that＋句子。'], ['mc', 'The soup was ___ hot that I couldn\'t eat it.', ['so', 'too', 'very', 'enough'], 'so…that。'], ['fix', 'It was too cold that we stayed home.', 2, 'so', '後面有 that＋句子，用 so。']],
        r: ['mc', 'He ran so fast ___ nobody could catch him.', ['that', 'to', 'than', 'as'], 'so…that＋句子。'] },
      { n: 'too…to 換成 so…that…not', nogen: 1, p: '<b>too…to</b> 可以改寫成 <b>so…that＋主詞＋can\'t / couldn\'t</b>：He was too tired to walk. ＝ He was so tired that he <b>couldn\'t</b> walk. 主詞是東西時，後面要補受詞：The box is too heavy to carry. ＝ The box is so heavy that I can\'t carry <b>it</b>.',
        ex: [['He was too tired to walk.', '他太累了，走不動。'], ['He was so tired that he couldn\'t walk.', '他累到走不動。']],
        q: [['mc', '選出跟 The box is too heavy to carry. 意思一樣的句子', ['The box is so heavy that I can\'t carry it.', 'The box is so heavy that I can carry it.', 'The box is heavy enough to carry.', 'The box is not heavy, so I can carry it.'], 'too…to ＝ so…that…can\'t。'], ['mc', 'He was so tired that he ___ walk.', ['couldn\'t', 'could', 'can', 'to'], '太累：走不動 couldn\'t。'], ['order', 'He was so tired that he couldn\'t walk.', 'so…that＋主詞＋couldn\'t＋原形。']],
        r: ['mc', 'Kai is too young ___ drive.', ['to', 'that', 'so', 'can'], 'too…to＋原形。'] }] },
    { id: 'g9a_pass', ic: '🧱', name: '被動訣', sub: '被動語態 be＋p.p.', forms: [
      { n: 'be＋過去分詞＝被…', kw: ['was', 'called', 'were', 'written'], p: '東西「被」做：<b>be 動詞＋過去分詞</b>。The cake <b>was made</b>.（蛋糕被做出來）。中文常常不說「被」。',
        ex: [['It was called the Test Board.', '它叫做「試煉板」。', 5], ['Old letters were written at her feet.', '她腳邊寫著古老的文字。', 2]],
        q: [['mc', 'English ___ spoken in many countries.', ['is', 'are', 'does', 'has'], '被說：is spoken。'], ['mc', 'The cake was ___ by my mom.', ['made', 'make', 'making', 'makes'], 'was＋過去分詞。'], ['fix', 'The window was break by Bo.', 3, 'broken', 'was＋過去分詞 broken。']],
        r: ['mc', 'This song is ___ by many people.', ['loved', 'love', 'loving', 'loves'], 'is＋過去分詞。'] },
      { n: 'by＋做的人', kw: ['by'], p: '要說<b>是誰做的</b>，後面加 <b>by＋人</b>：The tower was built <b>by</b> Ruo\'s grandfather.',
        ex: [['The Tower of Tests was built by Ruo\'s grandfather.', '試煉之塔是若的爺爺蓋的。', 4], ['I was made by people who were free.', '我是自由的人們做出來的。', 2]],
        q: [['mc', 'The tower was built ___ Ruo\'s grandfather.', ['by', 'of', 'for', 'with'], '誰做的：by。'], ['mc', 'The letter was ___ by Lan.', ['written', 'wrote', 'write', 'writing'], 'was＋過去分詞。'], ['order', 'The cake was made by my mom.', 'be＋p.p.＋by＋人。']],
        r: ['mc', 'The picture was drawn ___ Kai.', ['by', 'of', 'with', 'to'], '誰畫的：by。'] },
      { n: 'be 動詞決定時間', kw: ['were', 'be'], p: '現在：<b>am / is / are</b>＋p.p.；過去：<b>was / were</b>＋p.p.；未來：<b>will be</b>＋p.p.。be 動詞也要跟主詞（單數、複數）配。',
        ex: [['The benches were broken.', '長椅都壞了。', 3], ['The new library will be opened next month.', '新圖書館下個月會開放。']],
        q: [['mc', 'The house ___ built last year.', ['was', 'is', 'were', 'be'], 'last year：was built。'], ['mc', 'The new library will ___ opened next month.', ['be', 'is', 'being', 'been'], 'will be＋p.p.。'], ['fix', 'These shoes is made in Taiwan.', 2, 'are', '複數：are made。']],
        r: ['mc', 'Many trees ___ cut down last year.', ['were', 'was', 'are', 'is'], '複數、過去：were。'] },
      { n: '否定和問句', p: '否定：be 動詞後面加 <b>not</b>（was not made）。問句：<b>be 動詞放最前面</b>：<b>Was</b> it made by Bo?',
        ex: [['What belongs to everyone, but is owned by no one?', '什麼東西屬於每個人，卻沒有人擁有？', 5], ['Is English spoken here?', '這裡說英語嗎？']],
        q: [['mc', '___ this book written by Lan?', ['Was', 'Did', 'Does', 'Has'], '被動問句：Was 開頭。'], ['mc', 'The door was ___ locked.', ['not', 'no', 'don\'t', 'didn\'t'], 'was not＋p.p.。'], ['fix', 'The cake didn\'t made by Bo.', 2, 'wasn\'t', '被動否定：wasn\'t made。']],
        r: ['mc', 'Was the window broken by Bo? — Yes, it ___.', ['was', 'did', 'is', 'does'], 'Was 問，was 答。'] }] },
    { id: 'g9a_wh', ic: '🔍', name: '探問訣', sub: 'wh- 名詞子句、whether/if 子句、wh-＋to V', forms: [
      { n: '疑問詞＋主詞＋動詞（不倒裝）', kw: ['what', 'who', 'made'], p: '問句放進句子裡面當受詞，要改成<b>直述句的順序</b>：Do you know <b>what the first test is</b>?（不是 what is the first test）',
        ex: [['Do you know what the first test is?', '你知道第一關考什麼嗎？', 4], ['Nobody knows who made her.', '沒有人知道是誰做了她。', 2]],
        q: [['mc', 'Do you know where ___?', ['he lives', 'does he live', 'lives he', 'he live'], '疑問詞＋主詞＋動詞：where he lives。'], ['mc', 'I don\'t know what ___.', ['this is', 'is this', 'this', 'are this'], '直述句順序：what this is。'], ['order', 'Do you know what the first test is?', '疑問詞＋主詞＋動詞。']],
        r: ['mc', 'Tell me what ___.', ['you want', 'do you want', 'want you', 'you wants'], 'what＋主詞＋動詞。'] },
      { n: 'whether / if＝是否', kw: ['whether', 'if'], p: '沒有疑問詞的問句（Is he…? Will he…?）放進句子裡，用 <b>whether</b> 或 <b>if</b>（是否）：I want to know <b>if</b> he is coming. whether 後面也可以接 to V（whether to go），但 if 不行。',
        ex: [['Kai didn\'t know whether to be excited or afraid.', '阿凱不知道該興奮還是害怕。', 4], ['I want to know if he is coming.', '我想知道他會不會來。']],
        q: [['mc', 'I don\'t know ___ he will come.', ['whether', 'what', 'who', 'which'], '是否：whether。'], ['mc', 'Ask him ___ he likes fish.', ['if', 'what', 'who', 'which'], '是否：if。'], ['order', 'I want to know if he is coming.', 'if＋主詞＋動詞。']],
        r: ['mc', 'Do you know ___ Lan is at home?', ['if', 'what', 'who', 'which'], '是否：if。'] },
      { n: '疑問詞＋to V', kw: ['where', 'what', 'to'], p: '<b>what / where / how＋to＋原形</b>：該做什麼、該去哪裡、該怎麼做：I don\'t know <b>what to say</b>.',
        ex: [['Most students did not know where to begin.', '大部分的學生不知道從哪裡開始。', 5], ['Kai didn\'t know what to say.', '阿凱不知道該說什麼。', 5]],
        q: [['mc', 'Kai didn\'t know what ___ say.', ['to', 'for', 'he', 'that'], 'what to＋原形。'], ['mc', 'Can you show me how ___ this machine?', ['to use', 'use', 'using', 'uses'], 'how to＋原形。'], ['fix', 'She didn\'t know how to dealing with it.', 5, 'deal', 'to 後面用原形：deal。']],
        r: ['mc', 'Please tell me where ___.', ['to go', 'go', 'going', 'goes'], 'where to＋原形。'] }] },
    { id: 'g9a_post', ic: '📎', name: '後綴訣', sub: '介系詞片語後位修飾（the boy in the car）', forms: [
      { n: '名詞＋介系詞片語', kw: ['in', 'of', 'trees', 'castle'], p: '說「哪一個」：把<b>介系詞片語放在名詞後面</b>：the birds <b>in the trees</b>（樹上的鳥）。動詞跟著前面的名詞走。',
        ex: [['The birds in the trees were all quiet.', '樹上的鳥都安靜下來了。', 3], ['The door of the castle was open.', '城堡的門開著。', 2]],
        q: [['mc', '___ is my brother.', ['The boy in the car', 'The in the car boy', 'In the car the boy', 'The car in the boy'], '名詞＋介系詞片語。'], ['mc', 'The cat under the table ___ black.', ['is', 'are', 'were', 'be'], '主詞是 the cat：is。'], ['fix', 'The books on the desk is mine.', 5, 'are', '主詞是 the books：are。']],
        r: ['mc', 'The girl with long hair ___ Lan.', ['is', 'are', 'were', 'be'], '主詞是 the girl：is。'] },
      { n: '中文順序剛好相反', nogen: 1, p: '中文「<b>桌上的</b>書」，英文要說 the book <b>on the desk</b>：名詞先說，在哪裡、有什麼放後面。',
        ex: [['The man with a hat is my teacher.', '戴帽子的男人是我的老師。'], ['The apples in the basket are red.', '籃子裡的蘋果是紅的。']],
        q: [['mc', '「桌上的那本書」英文是？', ['the book on the desk', 'the on the desk book', 'the desk on the book', 'on the desk the book'], '名詞＋介系詞片語。'], ['mc', '「戴帽子的男人」英文是？', ['the man with a hat', 'the with a hat man', 'a hat with the man', 'the man a hat with'], '名詞＋with＋…。'], ['order', 'The man with a hat is my teacher.', '名詞＋介系詞片語＋動詞。']],
        r: ['mc', '「籃子裡的蘋果」英文是？', ['the apples in the basket', 'the in the basket apples', 'the basket in the apples', 'in the basket the apples'], '名詞＋介系詞片語。'] }] },
    { id: 'g9a_rel', ic: '🔗', name: '牽引訣', sub: '關係代名詞當主詞 who / which / that', forms: [
      { n: 'who＝指人', kw: ['who'], p: '用一個句子說明「<b>哪個人</b>」：人＋<b>who</b>＋動詞。who 在這裡當後面動詞的主詞。',
        ex: [['His family has people who can read the old language.', '他家有人看得懂古老的語言。', 4], ['For the boys who saved the village.', '獻給拯救了村子的男孩們。', 6]],
        q: [['mc', 'I have a friend ___ can sing well.', ['who', 'which', 'what', 'where'], '指人：who。'], ['mc', 'The boy who ___ next to me is Bo.', ['sits', 'sit', 'sitting', 'to sit'], 'the boy 單數：sits。'], ['fix', 'The girl which is singing is Lan.', 2, 'who', '指人用 who。']],
        r: ['mc', 'Do you know the man ___ is talking to Kai?', ['who', 'which', 'what', 'where'], '指人：who。'] },
      { n: 'which＝指東西、動物', kw: ['which'], p: '說明「<b>哪個東西</b>」：東西＋<b>which</b>（或 that）＋動詞。',
        ex: [['This is the bag which was on the desk.', '這就是放在桌上的那個袋子。'], ['You have half of a key which belongs to my family.', '你手上那半把鑰匙是我們家的。', 6]],
        q: [['mc', 'This is the bag ___ was on the desk.', ['which', 'who', 'what', 'where'], '指東西：which。'], ['mc', 'I like books which ___ funny.', ['are', 'is', 'be', 'being'], 'books 複數：are。'], ['fix', 'The bus who goes to Taipei is late.', 2, 'which', '指東西用 which。']],
        r: ['mc', 'This is the key ___ opens the box.', ['which', 'who', 'what', 'where'], '指東西：which。'] },
      { n: 'that 人、東西都可以', kw: ['that'], p: '<b>that</b> 可以代替 who 或 which。後面的動詞要跟<b>前面那個名詞</b>配：the students that <b>pass</b>、a man that <b>has</b>。',
        ex: [['He is the boy that saved the village.', '他就是救了村子的男孩。'], ['This is the key that opens the box.', '這就是打開盒子的鑰匙。']],
        q: [['mc', 'She is the girl ___ won the race.', ['that', 'what', 'where', 'when'], '人也可以用 that。'], ['mc', 'The students that ___ the test will get a prize.', ['pass', 'passes', 'passing', 'to pass'], 'students 複數：pass。'], ['fix', 'I know a man who have three cats.', 5, 'has', 'a man 單數：has。']],
        r: ['mc', 'A friend ___ helps you is a true friend.', ['that', 'what', 'where', 'whom'], '人也可以用 that。'] }] },
    { id: 'g9a_relo', ic: '🪢', name: '牽引訣・二', sub: '關係代名詞當受詞', forms: [
      { n: '關代＋主詞＋動詞', kw: ['that', 'who', 'bought', 'met'], p: '關係代名詞當<b>受詞</b>：後面接<b>主詞＋動詞</b>：the book <b>that I bought</b>。人用 who / whom / that，東西用 which / that。後面<b>不能再放受詞</b>（it、him）。',
        ex: [['This is the book that I bought yesterday.', '這是我昨天買的書。'], ['The girl who I met at school is Lan.', '我在學校遇到的女生是阿蘭。']],
        q: [['mc', 'This is the cake ___ my mom made.', ['which', 'who', 'where', 'what'], '指東西：which。'], ['mc', 'The boy whom you saw ___ my brother.', ['is', 'are', 'be', 'being'], '主詞是 the boy：is。'], ['fix', 'The cake that Bo made it was good.', 5, '（拿掉 it）', '關代已經是受詞，不能再加 it。']],
        r: ['mc', 'The man ___ we met yesterday is a doctor.', ['who', 'which', 'what', 'where'], '指人：who。'] },
      { n: '當受詞的關代可以省略', nogen: 1, kw: ['thing', 'bought'], p: '關代當<b>受詞</b>時常常<b>省略</b>：the best thing (that) I have done。（當主詞的 who、which 不能省）',
        ex: [['It is the best thing I have done as an actress.', '這是我當演員以來做過最棒的事。', 2], ['The book I bought is red.', '我買的書是紅色的。']],
        q: [['mc', '選出跟 This is the cake that Bo made. 意思一樣的句子', ['This is the cake Bo made.', 'This is the cake Bo made it.', 'This is cake the Bo made.', 'This the cake is Bo made.'], '當受詞的 that 可以省略。'], ['mc', 'The song ___ is beautiful.', ['you sang', 'you sang it', 'sang you', 'you singing'], '省略關代：the song you sang。'], ['order', 'The book I bought yesterday is good.', '名詞＋主詞＋動詞（省略 that）。']],
        r: ['mc', 'The man I saw ___ tall.', ['was', 'were', 'did', 'be'], '主詞是 the man：was。'] }] },
    { id: 'g9a_whose', ic: '🔑', name: '所屬訣', sub: '關係代名詞所有格 whose', forms: [
      { n: 'whose＋名詞＝他的／它的…', kw: ['whose'], p: '<b>whose＋名詞</b>：說明「誰的」：a friend <b>whose father</b> is a doctor（爸爸是醫生的朋友）。人、東西都可以用。',
        ex: [['The ones whose stones are shining can go on.', '石頭在發光的人可以繼續。'], ['I have a friend whose father is a doctor.', '我有個朋友，他爸爸是醫生。']],
        q: [['mc', 'I have a friend ___ father is a doctor.', ['whose', 'who', 'who\'s', 'which'], '誰的爸爸：whose。'], ['mc', 'The boy whose bike ___ red is Bo.', ['is', 'are', 'be', 'were'], 'bike 單數：is。'], ['fix', 'This is the girl who mother is a teacher.', 4, 'whose', '「她的」媽媽：whose。']],
        r: ['mc', 'That\'s the house ___ door is green.', ['whose', 'who', 'which', 'where'], '它的門：whose。'] },
      { n: 'who 還是 whose？', nogen: 1, p: '後面直接接<b>動詞</b> → <b>who</b>；後面接<b>名詞</b>（誰的什麼）→ <b>whose</b>。',
        ex: [['I know a girl who can speak French.', '我認識一個會說法語的女生。'], ['I know a girl whose brother can speak French.', '我認識一個女生，她哥哥會說法語。']],
        q: [['mc', 'I know a girl ___ can speak French.', ['who', 'whose', 'which', 'what'], '後面是動詞：who。'], ['mc', 'I know a girl ___ brother can speak French.', ['whose', 'who', 'which', 'what'], '後面是名詞：whose。'], ['order', 'I have a friend whose father is a doctor.', 'whose＋名詞＋動詞。']],
        r: ['mc', 'Lan is the girl ___ cat is white.', ['whose', 'who', 'which', 'what'], '後面是名詞：whose。'] }] },
    { id: 'g9a_other', ic: '🃏', name: '他物訣', sub: 'another / others / the other / the others', forms: [
      { n: 'another＝再一個、另一個', kw: ['another'], p: '<b>another</b>＋單數名詞：（不特定的）另一個、再一個：<b>another</b> boy、<b>another</b> cookie。',
        ex: [['He was laughing with another boy.', '他正和另一個男生一起笑。', 6], ['Then another step.', '然後又一步。', 4]],
        q: [['mc', 'This cup is dirty. Can I have ___ one?', ['another', 'other', 'others', 'the others'], '再一個：another。'], ['mc', 'I don\'t like this hat. Show me ___.', ['another', 'other', 'others', 'the others'], '另一頂：another。'], ['fix', 'Can I have other cookie?', 3, 'another', '再一個：another cookie。']],
        r: ['mc', 'He ate one cookie and then ___.', ['another', 'other', 'others', 'the others'], '再一個：another。'] },
      { n: 'the other＝兩個中的另一個', kw: ['other'], p: '只有<b>兩個</b>：一個是 <b>one</b>，另一個是 <b>the other</b>。the other＋名詞也可以：the other side、the other half。',
        ex: [['It said the other half is in the city.', '上面說另一半在城裡。', 2], ['Their factories are on the other side of this mountain.', '他們的工廠在這座山的另一邊。', 1]],
        q: [['mc', 'I have two pens. One is red, and ___ is blue.', ['the other', 'another', 'other', 'others'], '兩個中的另一個：the other。'], ['mc', 'He held the box with one hand and the book with ___ hand.', ['the other', 'another', 'others', 'the others'], '兩隻手的另一隻：the other。'], ['fix', 'I have two cats. One is white, and another is black.', 8, 'the other', '兩隻中的另一隻：the other。']],
        r: ['mc', 'There are two doors. One is open, and ___ is closed.', ['the other', 'another', 'other', 'others'], '兩個中的另一個：the other。'] },
      { n: 'others、the others', nogen: 1, p: '<b>others</b>＝（不特定的）其他人、其他的；<b>the others</b>＝<b>剩下的全部</b>。Some like tea; <b>others</b> like coffee. <b>the other＋複數名詞</b>＝剩下的那些：the other boys ＝ the others。',
        ex: [['Some like tea; others like coffee.', '有人喜歡茶，有人喜歡咖啡。'], ['The other heads of the halls laughed too.', '其他各堂的堂主也笑了。', 1]],
        q: [['mc', 'Some students like math; ___ like English.', ['others', 'other', 'another', 'the other'], '其他一些人：others。'], ['mc', 'Five boys came. Two stayed, and ___ all went home.', ['the others', 'others', 'another', 'other'], '剩下的全部：the others。'], ['order', 'Some like tea, and others like coffee.', 'Some…, others…。']],
        r: ['mc', 'I have three bags. One is red, and ___ are blue.', ['the others', 'another', 'the other', 'other'], '剩下的全部：the others。'] }] },
    // ===== 九下（2026-12-20：例句用翰林／康軒九下小說，第三格＝那一冊第幾課；語順類、看情境的放最後） =====
    { id: 'g9b_agree', ic: '🤝', name: '附和訣', sub: '附和句 so/too、either/neither', forms: [
      { n: 'So＋助動詞＋主詞＝…也是', kw: ['So', 'do', 'is'], p: '別人說了<b>肯定</b>的話，你「也是」：<b>So＋助動詞／be 動詞＋主詞</b>。助動詞跟著原句：like → <b>do</b>、is → <b>is</b>、can → <b>can</b>、went → <b>did</b>。',
        ex: [['I like dogs. — So do I.', '我喜歡狗。——我也是。'], ['Bo is tired. — So is Lan.', '阿波累了。——阿蘭也是。']],
        q: [['mc', 'I like dogs. — So ___ I.', ['do', 'am', 'does', 'did'], 'like 是現在式一般動詞：So do I。'], ['mc', 'Bo is tired. — So ___ Lan.', ['is', 'does', 'are', 'do'], '原句用 is：So is Lan。'], ['fix', 'Kai can swim, and so does Lan.', 5, 'can', '原句用 can：so can Lan。']],
        r: ['mc', 'I went to the zoo. — So ___ I.', ['did', 'do', 'was', 'went'], 'went 是過去式：So did I。'] },
      { n: '主詞＋助動詞＋too', kw: ['too'], p: '肯定的附和也可以說：<b>主詞＋助動詞／be 動詞, too</b>（too 放句尾）：I like fish. — I <b>do, too</b>.',
        ex: [['Hu stood up too.', '阿虎也站了起來。', 2], ['Your father said no to me, too.', '你爸爸也對我說不。', 2]],
        q: [['mc', 'I like fish. — I ___, too.', ['do', 'am', 'like', 'does'], 'like → do：I do, too。'], ['mc', 'She can sing. — He can, ___.', ['too', 'either', 'so', 'neither'], '肯定句：too。'], ['order', 'Bo is hungry, and I am, too.', '主詞＋be 動詞＋too。']],
        r: ['mc', 'Lan is a student. — Ruo is, ___.', ['too', 'either', 'so', 'neither'], '肯定句：too。'] },
      { n: '否定：Neither＋助動詞＋主詞、…either', kw: ['Neither', 'either'], p: '別人說<b>否定</b>的話，你「也不」：<b>Neither＋助動詞＋主詞</b>（Neither do I）或 <b>主詞＋否定助動詞, either</b>（I don\'t, either）。不能用 too。',
        ex: [['I don\'t like snakes. — Neither do I.', '我不喜歡蛇。——我也不喜歡。'], ['Bo can\'t swim. — Lan can\'t, either.', '阿波不會游泳。——阿蘭也不會。']],
        q: [['mc', 'I don\'t like snakes. — Neither ___ I.', ['do', 'don\'t', 'am', 'does'], 'Neither 已經是否定：Neither do I。'], ['mc', 'Bo can\'t swim. — Lan can\'t, ___.', ['either', 'too', 'neither', 'so'], '否定句句尾：either。'], ['fix', 'I\'m not hungry. — I\'m not, too.', 6, 'either.', '否定句用 either。']],
        r: ['mc', 'Kai didn\'t go. — ___ did Hu.', ['Neither', 'So', 'Either', 'Too'], '否定的附和：Neither did Hu。'] }] },
    { id: 'g9b_either', ic: '⚖️', name: '兩擇訣', sub: 'either…or / neither…nor', forms: [
      { n: 'either A or B＝不是 A 就是 B', kw: ['Either', 'either', 'or'], p: '<b>either A or B</b>：兩個選一個（不是 A 就是 B）。',
        ex: [['Either we all go, or nobody goes.', '要嘛我們全部去，要嘛誰都不去。', 2], ['You can have either tea or milk.', '你可以喝茶或牛奶（二選一）。']],
        q: [['mc', 'You can have either tea ___ milk.', ['or', 'nor', 'and', 'but'], 'either…or。'], ['mc', '___ Bo or Lan will help you.', ['Either', 'Neither', 'Both', 'Not'], 'either…or。'], ['fix', 'Kai doesn\'t like either cats nor dogs.', 5, 'or', 'either 配 or。']],
        r: ['mc', 'We can go either today ___ tomorrow.', ['or', 'nor', 'and', 'but'], 'either…or。'] },
      { n: 'neither A nor B＝既不 A 也不 B', kw: ['neither', 'nor'], p: '<b>neither A nor B</b>：兩個<b>都不</b>。句子裡不用再加 not。',
        ex: [['I am neither stupid nor a child anymore.', '我既不笨，也不再是小孩了。', 2], ['He had neither a father nor a mother.', '他沒有爸爸，也沒有媽媽。', 2]],
        q: [['mc', 'He had neither a father ___ a mother.', ['nor', 'or', 'and', 'but'], 'neither…nor。'], ['mc', 'I am ___ tired nor hungry.', ['neither', 'either', 'both', 'not'], 'neither…nor。'], ['fix', 'Neither Kai or Bo came, so I was alone.', 2, 'nor', 'neither 配 nor。']],
        r: ['mc', 'She likes neither cats ___ dogs.', ['nor', 'or', 'and', 'but'], 'neither…nor。'] },
      { n: '當主詞：動詞看 B', kw: ['has', 'are'], p: '<b>Either A or B</b>、<b>Neither A nor B</b> 當主詞，動詞跟著<b>靠近的 B</b>：Either you or Kai <b>has</b> to go.',
        ex: [['Either you or Kai has to go.', '不是你就是阿凱得去。'], ['Neither Bo nor his friends are here.', '阿波和他的朋友們都不在這裡。']],
        q: [['mc', 'Neither Bo nor his friends ___ here.', ['are', 'is', 'am', 'be'], '看 B：friends → are。'], ['mc', 'Either you or Kai ___ to go.', ['has', 'have', 'having', 'to have'], '看 B：Kai → has。'], ['fix', 'Either you or Kai have to go.', 4, 'has', '看 B：Kai → has。']],
        r: ['mc', 'Neither the boys nor Lan ___ hungry.', ['is', 'are', 'am', 'be'], '看 B：Lan → is。'] }] },
    { id: 'g9b_advcl', ic: '⏱️', name: '時機訣', sub: '副詞子句（as soon as、as long as、when、while、until）', forms: [
      { n: 'when、while＝當…的時候', kw: ['When', 'While'], p: '<b>when</b>＝當…的時候；<b>while</b>＝在…的那段時間（常和進行式一起用）。子句放前面要加逗號。',
        ex: [['When the river is sick, the people get sick.', '河生病了，人就會生病。', 3], ['While they waited, Kai saw Ruo.', '他們在等的時候，阿凱看到了若。', 3]],
        q: [['mc', '___ I was sleeping, the phone rang.', ['While', 'During', 'So', 'Until'], '在睡覺的那段時間：While。'], ['mc', 'Lan was cooking ___ Kai came home.', ['when', 'during', 'so', 'because of'], '當…的時候：when。'], ['fix', 'Kai was reading when the light go out.', 6, 'went', '過去的事：went out。']],
        r: ['mc', 'He fell asleep ___ he was watching TV.', ['while', 'during', 'so', 'because of'], '在…的時候：while。'] },
      { n: 'before、after、until', nogen: 1, kw: ['Before', 'until'], p: '<b>before</b>＝在…之前；<b>after</b>＝在…之後；<b>until</b>＝直到…（才）。',
        ex: [['Before she left, she put something into a box.', '她離開前，把東西放進一個盒子。', 1], ['Nobody knows until the people choose.', '要等大家選了才會知道。', 3]],
        q: [['mc', 'Wash your hands ___ you eat.', ['before', 'during', 'so', 'as long as'], '吃之前：before。'], ['mc', 'Wait here ___ I come back.', ['until', 'during', 'so', 'because of'], '等到我回來：until。'], ['mc', 'We went home ___ the game ended.', ['after', 'during', 'so', 'because of'], '比賽結束之後：after。']],
        r: ['mc', 'Don\'t go ___ I come back.', ['until', 'during', 'so', 'because of'], '直到我回來：until。'] },
      { n: '講未來，子句用現在式', kw: ['is', 'will', 'gets'], p: 'when、before、until、as soon as 這些子句講<b>未來</b>，子句用<b>現在式</b>，主要句才用 will：When I <b>get</b> home, I <b>will</b> call you.',
        ex: [['As soon as it is warm, it will show you what happened.', '它一變暖，就會讓你看到發生了什麼事。', 1], ['Come back before it gets dark.', '天黑前要回來。']],
        q: [['mc', 'I will call you when I ___ home.', ['get', 'will get', 'got', 'getting'], '子句用現在式：get。'], ['mc', 'As soon as he ___, we will start.', ['arrives', 'will arrive', 'arrive', 'arriving'], '子句用現在式：arrives。'], ['fix', 'I will wait until you will come back.', 5, '（拿掉 will）', 'until 子句用現在式。']],
        r: ['mc', 'Before you ___ to bed, brush your teeth.', ['go', 'will go', 'went', 'going'], '子句用現在式：go。'] },
      { n: 'as soon as＝一…就；as long as＝只要', nogen: 1, kw: ['As', 'as', 'soon', 'long'], p: '<b>as soon as</b>＝一…就…；<b>as long as</b>＝只要…（條件）。',
        ex: [['As long as you don\'t break them, you can use them.', '只要你不弄壞，就可以用。', 1], ['As soon as Kai saw her, he ran.', '阿凱一看到她就跑。']],
        q: [['mc', '___ you study hard, you will pass.', ['As long as', 'As soon as', 'Until', 'Before'], '只要（條件）：As long as。'], ['mc', 'Call me ___ you get there.', ['as soon as', 'as long as', 'until', 'so'], '一到就打：as soon as。'], ['order', 'As long as you try, you can do it.', 'As long as＋句子，句子。']],
        r: ['mc', 'I\'ll tell him ___ I see him.', ['as soon as', 'as long as', 'so', 'because of'], '一看到就說：as soon as。'] }] },
    { id: 'g9b_where', ic: '📍', name: '地方訣', sub: '關係副詞 where', forms: [
      { n: '地方＋where＋句子', kw: ['where'], p: '說明「在那個<b>地方</b>發生什麼事」：<b>地方＋where＋完整句子</b>：the house <b>where I was born</b>。',
        ex: [['This is the park where we met.', '這是我們相遇的公園。'], ['This is the house where I was born.', '這是我出生的房子。']],
        q: [['mc', 'This is the park ___ we play.', ['where', 'which', 'who', 'what'], '地方＋完整句子：where。'], ['mc', 'I remember the town ___ I lived as a child.', ['where', 'which', 'who', 'whose'], '地方＋完整句子：where。'], ['fix', 'This is the school which I study.', 4, 'where', 'I study 是完整句子：where。']],
        r: ['mc', 'Do you know a shop ___ I can buy rice?', ['where', 'which', 'who', 'what'], '地方＋完整句子：where。'] },
      { n: 'where 還是 which？', nogen: 1, kw: ['where', 'which'], p: '看後面：句子<b>完整</b>（I grew up）→ <b>where</b>；句子<b>少了受詞</b>（I love ___）→ <b>which</b>。',
        ex: [['This is the town where I grew up.', '這是我長大的小鎮。'], ['This is the town which I love.', '這是我愛的小鎮。']],
        q: [['mc', 'This is the town ___ I love.', ['which', 'where', 'who', 'whose'], 'love 少了受詞：which。'], ['mc', 'This is the town ___ I grew up.', ['where', 'which', 'who', 'whose'], 'I grew up 是完整句子：where。'], ['order', 'This is the house where I was born.', '地方＋where＋句子。']],
        r: ['mc', 'The hotel ___ we stayed was nice.', ['where', 'which', 'who', 'whose'], 'we stayed 是完整句子：where。'] }] },
    { id: 'g9b_phr', ic: '🧩', name: '合字訣', sub: '片語動詞（可分／不可分）', forms: [
      { n: '動詞＋副詞：put on、turn off…', nogen: 1, kw: ['put', 'down', 'Put', 'on'], p: '動詞加上 <b>on、off、up、down</b> 變成新意思：put on（穿上）、take off（脫下）、turn on / off（開／關）、pick up（撿起）、put down（放下）。',
        ex: [['Grandfather Rice put down his cup.', '米爺爺放下杯子。', 2], ['Put on your coat.', '穿上外套。']],
        q: [['mc', 'It\'s cold. Put ___ your coat.', ['on', 'off', 'in', 'at'], '穿上：put on。'], ['mc', 'It\'s dark. Please turn ___ the light.', ['on', 'off', 'in', 'at'], '打開燈：turn on。'], ['mc', 'Kai picked ___ the book from the floor.', ['up', 'on', 'off', 'at'], '撿起來：pick up。']],
        r: ['mc', 'Take ___ your shoes before you come in.', ['off', 'on', 'up', 'at'], '脫下：take off。'] },
      { n: '代名詞要夾在中間', kw: ['it'], p: '這種片語動詞的受詞是 <b>it、them</b> 時，一定放<b>中間</b>：put <b>it</b> on、pick <b>them</b> up（不能說 put on it）。',
        ex: [['Put it on.', '把它穿上。'], ['Grandfather Rice put it down.', '米爺爺把它放下。']],
        q: [['mc', '選出正確的句子', ['Please pick it up.', 'Please pick up it.', 'Please it pick up.', 'Please up pick it.'], 'it 放中間：pick it up。'], ['mc', '選出正確的句子', ['Put it on.', 'Put on it.', 'It put on.', 'On it put.'], 'it 放中間：put it on。'], ['order', 'Please turn it off.', 'it 夾在 turn 和 off 中間。']],
        r: ['mc', '選出正確的句子', ['Pick them up.', 'Pick up them.', 'Them pick up.', 'Up them pick.'], 'them 放中間：pick them up。'] },
      { n: '不能分開的：look at、look for…', nogen: 1, kw: ['looking', 'for', 'wait'], p: '動詞＋<b>介系詞</b>的片語不能拆開，受詞放在<b>最後面</b>：look <b>at</b> it、look <b>for</b> it（找）、look <b>after</b> him（照顧）、wait <b>for</b> me。',
        ex: [['Kai is looking for his book.', '阿凱在找他的書。'], ['Please wait for me.', '請等我。']],
        q: [['mc', 'I\'m looking ___ my key. Have you seen it?', ['for', 'at', 'after', 'up'], '找：look for。'], ['mc', 'Mom is going out. Who will look ___ the baby?', ['after', 'for', 'at', 'up'], '照顧：look after。'], ['mc', '選出正確的句子', ['I am looking for it.', 'I am looking it for.', 'I am it looking for.', 'I looking for it am.'], 'look for 不能拆開：look for it。']],
        r: ['mc', 'Look ___ the board, please.', ['at', 'for', 'after', 'up'], '看：look at。'] }] },
    { id: 'g9b_trans', ic: '🔄', name: '轉向訣', sub: '轉折語 however / on the other hand / instead', forms: [
      { n: 'however＝然而', nogen: 1, kw: ['However'], p: '<b>However</b>（然而、可是）放在<b>第二句的開頭</b>，後面加<b>逗號</b>：It was late. <b>However,</b> she kept reading.',
        ex: [['The test was hard. However, Kai passed.', '考試很難。然而，阿凱過了。'], ['I wanted to go. However, it was raining.', '我想去。可是在下雨。']],
        q: [['mc', 'The box was heavy. ___, Bo carried it.', ['However', 'Because', 'So that', 'Although'], '前後相反：However。'], ['mc', 'Kai is small. ___, he is very strong.', ['However', 'Also', 'For example', 'Because'], '前後相反：However。'], ['order', 'It was late. However, she kept reading.', 'However 放句首，後面加逗號。']],
        r: ['mc', 'I studied hard. ___, I didn\'t pass.', ['However', 'Also', 'Because', 'For example'], '前後相反：However。'] },
      { n: 'however 和 but 的標點', kw: ['but', 'However'], p: '<b>but</b> 用逗號連兩個句子：It was cold, <b>but</b> we went out. <b>however</b> 要<b>另起一句</b>（或用分號）：It was cold. <b>However,</b> we went out.',
        ex: [['It was cold, but we went out.', '天氣很冷，但我們還是出門了。'], ['It was cold. However, we went out.', '天氣很冷。然而，我們還是出門了。']],
        q: [['mc', '選出正確的句子', ['It was cold. However, we went out.', 'It was cold, however we went out.', 'It was cold. However we, went out.', 'However it was cold, we went out.'], 'However 另起一句，後面加逗號。'], ['mc', '選出正確的句子', ['It was cold, but we went out.', 'It was cold but, we went out.', 'It was cold, but, we went out.', 'It was cold, we went out but.'], 'but 前面加逗號。'], ['order', 'It was cold. However, we went out.', '句號＋However＋逗號。']],
        r: ['mc', '選出正確的句子', ['Bo was tired. However, he kept walking.', 'Bo was tired, however he kept walking.', 'Bo was tired. However he, kept walking.', 'However Bo was tired, he kept walking.'], 'However 另起一句。'] },
      { n: 'on the other hand＝另一方面', nogen: 1, kw: ['On', 'other', 'hand'], p: '比較同一件事的<b>兩面</b>：<b>On the other hand,</b>（另一方面）。常跟 <b>On the one hand,</b> 一起用。',
        ex: [['The city is exciting. On the other hand, it is noisy.', '城市很熱鬧。另一方面，它也很吵。'], ['The phone is cheap. On the other hand, it is slow.', '這支手機很便宜。另一方面，它很慢。']],
        q: [['mc', 'The car is fast. ___, it is expensive.', ['On the other hand', 'For example', 'Because', 'So that'], '另一面：On the other hand。'], ['mc', 'Living in the city is fun. On the other ___, it is noisy.', ['hand', 'side', 'way', 'part'], '固定說法：on the other hand。'], ['order', 'On the other hand, it is noisy.', 'On the other hand＋逗號＋句子。']],
        r: ['mc', 'The job pays well. ___, it is very tiring.', ['On the other hand', 'For example', 'Because', 'So that'], '另一面：On the other hand。'] },
      { n: 'instead＝改為、反而', nogen: 1, kw: ['Instead', 'instead'], p: '<b>instead</b>＝不做原本的，<b>改做</b>另一件：放句尾（I\'ll have milk <b>instead</b>.），或句首加逗號（<b>Instead,</b> he went to the library.）。',
        ex: [['Kai didn\'t go home. Instead, he went to the library.', '阿凱沒回家，反而去了圖書館。'], ['I don\'t want tea. I\'ll have milk instead.', '我不要茶，我改喝牛奶。']],
        q: [['mc', 'We didn\'t take the bus. We walked ___.', ['instead', 'however', 'also', 'so'], '改成走路：instead。'], ['mc', 'Kai didn\'t watch TV. ___, he read a book.', ['Instead', 'Also', 'For example', 'Because'], '改做別的：Instead。'], ['order', 'I\'ll have milk instead.', 'instead 放句尾。']],
        r: ['mc', 'There was no rice, so we ate noodles ___.', ['instead', 'however', 'also', 'either'], '改吃麵：instead。'] }] },
    // ===== 高三上（龍騰 B5）：2026-12-20 使用者「好 先做一些高三的」「要三類都包刮」；句型＝課本 Sentence Pattern；例句取材字訣少年龍騰版第 49–54 章 =====
    { id: 'g12a_whoever', ic: '🎯', name: '任誰訣', sub: '複合關係代名詞 whoever／whatever／whichever', forms: [
      { n: 'whoever＝anyone who（任何…的人）', kw: ['Whoever', 'whoever'], p: '<b>whoever</b>＝<b>anyone who</b>：「任何…的人」。它自己就當子句的主詞，後面直接接動詞（用單數）：<b>Whoever wants</b> it can have it.',
        ex: [['Whoever wants the gold watch can have it.', '誰想要這支金錶，都可以拿去。', 1], ['Give the money to whoever needs it.', '把錢給任何需要它的人。', 1]],
        q: [['mc', 'Give the money to ___ needs it.', ['whoever', 'who', 'whom', 'anyone'], '「任何需要的人」＝whoever（＝anyone who）。'], ['mc', '___ wants to enter the Hall must knock first.', ['Whoever', 'Who', 'Anyone', 'Whom'], 'Whoever＝Anyone who：任何想進來的人。'], ['fix', 'Anyone wants to see Kai must wait outside.', 0, 'Whoever', 'Anyone 後面少了 who；直接用 Whoever（＝Anyone who）。']],
        r: ['mc', '___ finishes first can go home.', ['Whoever', 'Who', 'Whom', 'Anyone'], 'Whoever＝Anyone who。'] },
      { n: 'whatever＝anything that（任何…的東西）', kw: ['whatever'], p: '<b>whatever</b>＝<b>anything that</b>：「任何…的東西／事」。You can eat <b>whatever</b> you like.',
        ex: [['People gave Kai whatever they had.', '人們把手上有的東西都給了凱。', 1], ['Do whatever you think is right.', '去做任何你認為對的事。', 1]],
        q: [['mc', 'You can take ___ you like.', ['whatever', 'that', 'it', 'whose'], '「任何你喜歡的東西」＝whatever（＝anything that）。'], ['mc', 'The farmer said, "Take ___ you need."', ['whatever', 'that', 'it', 'what that'], '任何你需要的東西：whatever。'], ['fix', 'Do whoever you think is right.', 1, 'whatever', '指「事情」用 whatever；whoever 指人。']],
        r: ['mc', 'Eat ___ is on the table.', ['whatever', 'that', 'it', 'who'], '桌上任何東西：whatever。'] },
      { n: 'whichever＝（幾個裡面）任何一個', kw: ['whichever'], nogen: 1, p: '<b>whichever</b>＝<b>any one (of them) that</b>：在<b>幾個選項裡</b>挑哪一個都行，後面可以接名詞：Take <b>whichever road</b> you like.',
        ex: [['Take whichever road you like. Both go to the Hall.', '走哪一條路都行，兩條都通到青石堂。', 1], ['Kai could choose whichever path he wanted.', '凱可以選擇他想走的任何一條路。', 1]],
        q: [['mc', 'There are two roads. Take ___ one you like.', ['whichever', 'whoever', 'who', 'whose'], '兩條裡挑一條：whichever one。'], ['fix', 'Pick whoever cup you like.', 1, 'whichever', '從幾個東西裡挑：whichever＋名詞。'], ['order', 'Take whichever seat you like.', 'whichever＋名詞＋主詞＋動詞。']],
        r: ['mc', 'Both answers are fine. Choose ___ one you like better.', ['whichever', 'whoever', 'whose', 'who'], '兩個裡挑一個：whichever。'] },
      { n: 'Whatever／Whoever, …＝不管什麼／不管誰', kw: ['Whatever', 'Whoever'], p: '放句首、後面有逗號時，<b>Whatever／Whoever</b> 也可以是「不管什麼／不管誰」＝<b>No matter what／who</b>：<b>Whatever</b> happens, I will help you.',
        ex: [['Whatever happens, I will stay with you.', '不管發生什麼事，我都會陪著你。', 1], ['Whoever comes, tell them the truth.', '不管誰來，都告訴他們真相。', 1]],
        q: [['mc', '___ happens, don\'t give up.', ['Whatever', 'What', 'Whoever', 'It'], '不管發生什麼：Whatever happens。'], ['mc', 'No matter ___ calls, tell them I am out.', ['who', 'that', 'whom', 'whoever'], 'No matter who calls＝Whoever calls：不管誰打來。'], ['fix', 'What happens, I will not leave you.', 0, 'Whatever', '「不管發生什麼」要用 Whatever（＝No matter what）。']],
        r: ['mc', '___ you do, do it well.', ['Whatever', 'Who', 'What', 'Whoever'], '不管你做什麼：Whatever。'] }] },
    { id: 'g12a_lest', ic: '🛡️', name: '防患訣', sub: 'lest／for fear that（以免、唯恐）', forms: [
      { n: 'lest＋S＋(should)＋原形動詞', kw: ['lest'], p: '<b>lest</b>＝「以免、唯恐」：<b>S＋V＋lest＋S＋(should)＋原形動詞</b>。should 可以省略，但動詞一定是<b>原形</b>（主詞是 he／she 也不加 s）。',
        ex: [['Li checked the dates again lest she make a mistake.', '阿莉又檢查了一次日期，以免出錯。', 2], ['Close the window lest the cold air get in.', '把窗戶關上，以免冷空氣跑進來。', 2]],
        q: [['mc', 'Wear a mask lest you ___ the cough.', ['catch', 'catches', 'caught', 'catching'], 'lest 後面用原形：catch。'], ['mc', 'He ran all the way lest he ___ late.', ['be', 'being', 'been', 'to be'], 'lest＋S＋(should)＋原形：be。'], ['fix', 'Hide the letter lest Varn finds it.', 5, 'find', 'lest 後面用（should＋）原形：find。']],
        r: ['mc', 'Speak quietly lest the baby ___ up.', ['wake', 'wakes', 'woke', 'waking'], 'lest 後面用原形：wake。'] },
      { n: 'lest 已經是「不要」→ 後面不加 not', kw: ['lest'], p: '<b>lest</b>＝<b>so that…not</b>，本身就有「不要、免得」的意思，後面<b>不能再加 not</b>：lest you <b>fall</b>（✗ lest you don\'t fall）。',
        ex: [['Hold the rope lest you fall.', '抓緊繩子，免得掉下去。', 2], ['Read every story twice lest you be fooled.', '每則報導都讀兩次，免得被騙。', 2]],
        q: [['mc', 'Read the news carefully lest you ___ fooled.', ['be', 'not be', 'don\'t be', 'are not'], 'lest 已經是否定，不加 not：lest you be fooled。'], ['mc', 'Hold the rope so that you ___ fall.', ['won\'t', 'not will', 'will', 'can'], 'lest you fall＝so that you won\'t fall。'], ['fix', 'Write it down lest you don\'t forget.', 5, '（拿掉 don\'t）', 'lest 本身就是「免得」，後面不能再加否定。']],
        r: ['mc', 'Run lest you ___ the bus.', ['miss', 'not miss', 'don\'t miss', 'missing'], 'lest＋原形，不加 not：miss。'] },
      { n: 'for fear that＋S＋would／might＋原形', kw: ['for', 'fear', 'that'], p: '<b>for fear that</b>＝「唯恐、怕…」，意思跟 lest 一樣：<b>S＋V＋for fear that＋S＋would／should／might＋原形</b>（過去的事常用 would／might）。',
        ex: [['People stayed home for fear that they might get sick.', '人們都待在家裡，唯恐生病。', 2], ['Lan spoke softly for fear that someone would hear.', '阿蘭小聲說話，怕被人聽到。', 2]],
        q: [['mc', 'She stayed by the door for fear that he ___ leave.', ['would', 'will be', 'to', 'should to'], 'for fear that＋S＋would＋原形。'], ['mc', 'They hid the map for fear ___ Varn would find it.', ['that', 'of', 'to', 'lest'], '後面是完整子句：for fear that。'], ['fix', 'Kai said nothing for fear that Lan would worried.', 8, 'worry.', 'would 後面接原形：worry。']],
        r: ['mc', 'He took an umbrella for fear that it ___ rain.', ['might', 'might to', 'can to', 'is'], 'for fear that＋S＋might＋原形。'] }] },
    { id: 'g12a_asif', ic: '🎭', name: '似真訣', sub: 'as if 假設語氣（彷彿、好像）', forms: [
      { n: 'as if＋S＋were（跟現在事實相反）', kw: ['as', 'if', 'were'], p: '「其實不是，但<b>好像</b>是」：<b>as if＋S＋were</b>。be 動詞一律用 <b>were</b>（I／he／she 也用 were）。',
        ex: [['The publisher looked at Kai as if he were a fool.', '出版商看著凱，好像他是個傻瓜。', 1], ['The river ran as if it were spring, not winter.', '河水奔流，好像現在是春天而不是冬天。', 5]],
        q: [['mc', 'Kai is only seventeen, but he talks as if he ___ a king.', ['were', 'be', 'being', 'been'], '其實不是國王：as if he were。'], ['mc', 'It is winter, but it feels as if it ___ summer.', ['were', 'be', 'being', 'been'], '其實不是夏天：as if it were。'], ['fix', 'She acts as if she be the boss.', 5, 'were', 'as if 的假設：be 動詞用 were。']],
        r: ['mc', 'He is not rich, but he spends money as if he ___ rich.', ['were', 'be', 'being', 'been'], '他其實沒有錢：as if he were rich。'] },
      { n: 'as if＋S＋過去式（一般動詞）', kw: ['as', 'if', 'knew'], p: '一般動詞也一樣，用<b>過去式</b>表示「現在其實不是那樣」：He talks <b>as if</b> he <b>knew</b> everything.（其實他不是什麼都知道）',
        ex: [['Varn talks as if he knew everything.', '瓦恩講話好像他什麼都知道。', 5], ['Lu sat in the corner as if he had no voice.', '阿陸坐在角落，好像他發不出聲音。', 5]],
        q: [['mc', 'He talks as if he ___ everything.', ['knew', 'know', 'knowing', 'known'], '其實不是：as if＋過去式 knew。'], ['mc', 'Nana smiles as if she ___ a secret.', ['had', 'have to', 'having', 'to have'], 'as if＋S＋過去式：had。'], ['fix', 'He acts as if he own the Hall.', 5, 'owned', '其實不是他的：as if＋過去式 owned。']],
        r: ['mc', 'You talk as if you ___ me.', ['hated', 'hate to', 'hating', 'to hate'], 'as if＋S＋過去式：hated。'] },
      { n: 'as if＋S＋had＋p.p.（好像之前已經…）', kw: ['as', 'if', 'had'], p: '「好像<b>之前已經</b>…過」，其實沒有：<b>as if＋S＋had＋p.p.</b>。as if 裡的事比主要動詞<b>更早</b>，就用 had＋p.p.。',
        ex: [['Lu looked as if he had not slept for days.', '阿陸看起來好像好幾天沒睡了。', 5], ['She pulled her hand back as if it had burned her.', '她把手縮回來，好像被燙到一樣。', 4]],
        q: [['mc', 'He didn\'t see the fight, but he talked as if he ___ it.', ['had seen', 'had see', 'has seen', 'seeing'], '比 talked 更早、其實沒看到：had seen。'], ['mc', 'Kai never met the King, but he spoke as if he ___ him.', ['had met', 'had meet', 'has met', 'meets'], '其實沒見過：as if he had met。'], ['fix', 'She looked as if she has cried all night.', 5, 'had', '比 looked 更早：had cried。']],
        r: ['mc', 'Tam looked as if he ___ a ghost.', ['had seen', 'had see', 'has seen', 'sees'], '好像之前見到了鬼：had seen。'] },
      { n: '看情境：were／過去式 還是 had＋p.p.？', kw: ['were', 'had'], nogen: 1, p: '看<b>時間</b>選：as if 裡的事跟主要動詞<b>同時</b> → <b>were／過去式</b>；比主要動詞<b>更早</b> → <b>had＋p.p.</b>。<br>He talks as if he <b>were</b> a king.（現在）／He talks as if he <b>had been</b> to the North.（之前去過）',
        ex: [['Kai acts as if he were nobody special.', '凱表現得好像自己沒什麼特別。', 1], ['Kai spoke as if he had seen the North Pole before.', '凱說得好像他以前見過北極。', 5]],
        q: [['mc', 'She wasn\'t at the party, but now she talks as if she ___ there.', ['had been', 'were', 'is', 'be'], '派對是之前的事，她其實沒去：had been。'], ['mc', 'He isn\'t a doctor, but he talks as if he ___ one.', ['were', 'had been', 'has been', 'be'], '現在其實不是醫生：were。'], ['order', 'She talks as if she were a queen.', 'as if＋S＋were。']],
        r: ['mc', 'Lan never saw the camp, but she talked about it as if she ___ it.', ['had seen', 'sees', 'see', 'has see'], '之前其實沒看過：had seen。'] }] },
    { id: 'g12a_time', ic: '⌛', name: '時標訣', sub: '時態與時間標記（完成式、進行式）', forms: [
      { n: 'by the time／before＋過去 → had＋p.p.', kw: ['had', 'By', 'before'], p: '兩件<b>過去</b>的事，<b>比較早</b>的那件用 <b>had＋p.p.</b>（過去完成式）。線索：<b>by the time／before／when＋過去式</b>、<b>already</b>。',
        ex: [['By the time Kai arrived, the snow had already melted.', '凱到的時候，雪已經融化了。', 5], ['Pim had left five days before they came.', '他們來的五天前，阿萍就已經出發了。', 5]],
        q: [['mc', 'By the time we got there, the train ___.', ['had left', 'has left', 'leaves', 'will leave'], '比 got 更早：had left。'], ['mc', 'When Lan arrived, Kai ___ already gone.', ['had', 'has', 'have', 'is'], '比 arrived 更早：had gone。'], ['fix', 'Before the King fell, Varn has made many plans.', 5, 'had', '比 fell 更早：had made。']],
        r: ['mc', 'The village was empty. Everyone ___ because of the flood.', ['had left', 'has left', 'leaves', 'will leave'], '比 was empty 更早：had left。'] },
      { n: 'by＋未來時間 → will have＋p.p.', kw: ['will', 'have', 'By', 'by'], p: '「到未來某個時間<b>以前</b>，事情<b>已經完成</b>」：<b>will have＋p.p.</b>（未來完成式）。線索：<b>by＋未來時間</b>（by noon、by next week）、<b>by the time＋現在式</b>。',
        ex: [['By next week, the ice will have melted.', '到了下週，冰就已經融化了。', 5], ['I am sure Li will have finished the map by noon.', '我確定阿莉中午以前就會畫完地圖。', 5]],
        q: [['mc', 'By next June, I ___ from high school.', ['will have graduated', 'have graduated', 'had graduated', 'graduated'], 'by＋未來時間：will have graduated。'], ['mc', 'By the time you come back, we ___ dinner.', ['will have cooked', 'had cooked', 'have cooked', 'cooked'], '到你回來以前已經完成：will have cooked。'], ['fix', 'By tomorrow, the ships had reached the North Pole.', 4, 'will have', 'by tomorrow 是未來：will have reached。']],
        r: ['mc', 'By the end of this year, Kai ___ the whole world.', ['will have seen', 'had seen', 'has seen', 'sees'], 'by＋未來時間：will have seen。'] },
      { n: 'since／for → have／has＋p.p.', kw: ['have', 'has', 'since', 'for'], p: '從過去<b>一直到現在</b>：<b>have／has＋p.p.</b>（現在完成式）。線索：<b>since＋過去時間點</b>、<b>for＋一段時間</b>、so far、lately。',
        ex: [['The Northerners have been in the camp for three weeks.', '北方人已經在營區裡待了三個禮拜。', 6], ['The temperature has gone up ten degrees since last month.', '從上個月到現在，氣溫已經上升了十度。', 5]],
        q: [['mc', 'I ___ here since 2020.', ['have lived', 'lived', 'had lived', 'will live'], 'since＋過去時間點，到現在：have lived。'], ['mc', 'Captain Reed ___ these skies for thirty years, and she still flies.', ['has sailed', 'sails', 'is sailing', 'will sail'], '一直到現在：has sailed。'], ['fix', 'Kai knows Lan since he was ten.', 1, 'has known', 'since＋過去時間點：has known。']],
        r: ['mc', 'It ___ for five days. The rivers are full.', ['has rained', 'rains', 'had rained', 'will rain'], 'for 五天、到現在：has rained。'] },
      { n: 'now／when＋過去 → 進行式', kw: ['is', 'were', 'Look'], p: '「<b>正在</b>做」：現在用 <b>am／is／are＋V-ing</b>（now、Look!、at the moment）；過去某一刻用 <b>was／were＋V-ing</b>（when＋過去式、at nine last night）。',
        ex: [['Look! The ice is melting.', '你看！冰正在融化。', 5], ['When the ships came, the Anuk people were watching the lake.', '船來的時候，阿努克人正在看著湖。', 5]],
        q: [['mc', 'Look! The boats ___ toward us.', ['are coming', 'is coming', 'came', 'have come'], 'Look! 現在正在：are coming。'], ['mc', 'When Kai called, Lan ___ a map.', ['was drawing', 'is drawing', 'draws', 'has drawn'], 'when＋過去式，那時正在：was drawing。'], ['fix', 'At nine last night, we are flying north.', 5, 'were', '過去某一刻正在：were flying。']],
        r: ['mc', 'Be quiet! The baby ___.', ['is sleeping', 'are sleeping', 'slept', 'has slept'], '現在正在睡：is sleeping。'] }] },
    { id: 'g12a_inv', ic: '🔄', name: '倒轉訣', sub: '假設語氣省略 if 的倒裝（Were I…／Had I…）', ord: 1, forms: [
      { n: 'If I were… → Were I…', kw: ['Were', 'would'], p: '跟<b>現在事實相反</b>的假設，可以<b>拿掉 if</b>，把 <b>were 搬到主詞前面</b>：If I were you → <b>Were I</b> you。後半句一樣是 <b>S＋would／could＋原形</b>。',
        ex: [['Were I you, I would tell Lan the truth.', '如果我是你，我會告訴阿蘭真相。', 6], ['Were Varn kind, the camp would not exist.', '如果瓦恩心地好，那個營區就不會存在。', 6]],
        q: [['mc', '___ I rich, I would help them all.', ['Were', 'If', 'Was', 'Am'], '拿掉 if、were 搬前面：Were I rich。'], ['mc', 'Were I you, I ___ go.', ['would', 'will', 'would to', 'am'], '與現在事實相反：would＋原形。'], ['order', 'Were I a bird, I would fly to you.', 'Were＋S…, S＋would＋原形。'], ['fix', 'Were I am you, I would stay.', 2, '（拿掉 am）', 'Were 已經是動詞，不用再加 am。']],
        r: ['mc', '___ he here, he would know what to do.', ['Were', 'If', 'Is', 'Was'], '拿掉 if：Were he here。'] },
      { n: 'If I had known… → Had I known…', kw: ['Had', 'have'], p: '跟<b>過去事實相反</b>：If I had known → <b>Had I known</b>（拿掉 if，had 搬到主詞前面）。後半句：<b>S＋would／could＋have＋p.p.</b>。',
        ex: [['Had Kai known, he would have come sooner.', '凱如果早知道，就會早點來了。', 6], ['Had they listened, the North would not have melted.', '如果他們當初肯聽，北方就不會融化了。', 6]],
        q: [['mc', '___ I known, I would have helped.', ['Had', 'If', 'Have', 'Did'], '拿掉 if、had 搬前面：Had I known。'], ['mc', 'Had she left early, she ___ the bus.', ['would have caught', 'will catch', 'would have catch', 'had caught'], '與過去事實相反：would have caught。'], ['order', 'Had I studied, I would have passed.', 'Had＋S＋p.p., S＋would have＋p.p.。'], ['fix', 'Had I know the answer, I would have told you.', 2, 'known', 'Had＋S＋p.p.：known。']],
        r: ['mc', '___ we left earlier, we would have been on time.', ['Had', 'Have', 'If', 'Did'], '拿掉 if：Had we left。'] },
      { n: '否定：Had I not…／Were it not for…', kw: ['not'], p: '否定時，<b>not 放在主詞後面</b>：<b>Had I not</b> seen it…（✗ Hadn\'t I seen it）。<b>Were it not for＋名詞</b>＝要不是有…。',
        ex: [['Had Kai not come, the people would have died.', '如果凱沒有來，人們早就死了。', 6], ['Were it not for Lan, we would be lost.', '要不是有阿蘭，我們就迷路了。', 6]],
        q: [['mc', '___ you not helped me, I would have failed.', ['Had', 'Hadn\'t', 'If had', 'Did'], '否定倒裝：Had you not helped。'], ['mc', 'Were it ___ for the rain, we would go out.', ['not', 'no', 'never', 'don\'t'], 'Were it not for＋名詞。'], ['order', 'Had he not run, he would have been caught.', 'Had＋S＋not＋p.p.。'], ['fix', 'Were it no for you, I would be lost.', 2, 'not', 'Were it not for＋名詞。']],
        r: ['mc', '___ she not called, I would have missed the ship.', ['Had', 'Hadn\'t', 'Did', 'If had'], '否定倒裝：Had she not called。'] }] },
    // ===== 高一上（龍騰 B1）：2026-12-21 使用者「直接把高中文法補完」；每課 Sentence Pattern＋Language in Use；例句取材字訣少年龍騰版第 1–11 章 =====
    { id: "g10a_that", ic: "💭", name: "心念訣", sub: "that 名詞子句（think／know／sure that…）", forms: [
      { n: "think／know／believe＋that＋S＋V", kw: ["that"], p: "<b>think／know／believe／realize＋that＋S＋V</b>：that 後面是一個完整的句子，說出「想的、知道的內容」。I know <b>that</b> he is right.",
        ex: [["Kai knew that he had been here before.", "凱知道自己以前來過這裡。", 1], ["Lan thought that the new students were strange.", "阿蘭覺得新來的學生很怪。", 1]],
        q: [["mc", "I never thought ___ I could fly.", ["that", "what", "which", "it"], "後面是完整句子：think that＋S＋V。"], ["mc", "Kai realized that the girl ___ angry.", ["was", "being", "be", "to be"], "that 後面要有完整的主詞＋動詞：was。"], ["fix", "Lan believes that Kai are crazy.", 4, "is", "Kai 是單數：is。"]],
        r: ["mc", "We all know ___ Master Shen is kind.", ["that", "what", "who", "it"], "know that＋S＋V。"] },
      { n: "be sure／surprised／worried＋that＋S＋V", kw: ["sure", "surprised", "that"], p: "<b>be＋感覺形容詞＋that＋S＋V</b>：I am <b>sure that</b>…、She was <b>surprised that</b>…、We are <b>worried that</b>…（that 子句說明為什麼有這種感覺）。",
        ex: [["Lan was surprised that Kai smiled.", "阿蘭很驚訝凱竟然在笑。", 1], ["I am sure that we will be friends.", "我確定我們會成為朋友。", 1]],
        q: [["mc", "I am sure ___ you will pass the test.", ["that", "what", "of", "which"], "be sure that＋S＋V。"], ["mc", "She was worried that she ___ late.", ["would be", "being", "be", "to be"], "that 後面要有完整的動詞：would be。"], ["fix", "We were surprise that he came.", 2, "surprised", "感到驚訝：be surprised。"]],
        r: ["mc", "Kai was glad ___ his friends were safe.", ["that", "what", "which", "of"], "be glad that＋S＋V。"] }] },
    { id: "g10a_link", ic: "👀", name: "感官訣", sub: "連綴動詞 look／sound／feel＋形容詞／like＋名詞", forms: [
      { n: "look／sound／taste／smell／feel＋形容詞", kw: ["looked", "sounds"], p: "<b>look、sound、taste、smell、feel</b> 後面接<b>形容詞</b>（不用副詞）：You <b>look happy</b>.、It <b>sounds great</b>.",
        ex: [["The new students looked tired.", "新來的學生看起來很累。", 1], ["Your idea sounds great.", "你的主意聽起來很棒。", 1]],
        q: [["mc", "The soup smells ___.", ["good", "nicely", "goodly", "greatly"], "smell 後面接形容詞：good。"], ["mc", "You look ___ today.", ["happy", "happily", "happiness", "with happy"], "look＋形容詞：happy。"], ["fix", "This cake tastes sweetly.", 3, "sweet.", "taste 後面接形容詞：sweet。"]],
        r: ["mc", "The music sounds ___.", ["beautiful", "beautifully", "beauty", "beautify"], "sound＋形容詞：beautiful。"] },
      { n: "look／sound／feel＋like＋名詞", kw: ["like"], p: "後面接<b>名詞</b>時要加 <b>like</b>：She <b>looked like an alien</b>.（✗ looked an alien）",
        ex: [["She looked like an alien in those clothes.", "穿那些衣服，她看起來像外星人。", 1], ["It sounds like a good plan.", "聽起來是個好計畫。", 1]],
        q: [["mc", "He looks ___ a movie star.", ["like", "as", "alike", "likes"], "接名詞：look like。"], ["mc", "This stone feels like ___.", ["ice", "icy", "cold", "iced"], "like 後面接名詞：ice。"], ["fix", "That cloud looks likes a dog.", 3, "like", "look like＋名詞，like 不加 s。"]],
        r: ["mc", "Your voice sounds ___ your father's.", ["like", "as", "to", "alike"], "sound like＋名詞。"] }] },
    { id: "g10a_itto", ic: "🪞", name: "虛位訣", sub: "虛主詞 It is＋形容詞（＋for 人）＋to＋原形", forms: [
      { n: "It is＋形容詞＋to＋原形", kw: ["It", "to"], p: "真正的主詞（to＋原形）太長，先用 <b>It</b> 佔位置，放到後面：<b>It is</b> easy <b>to</b> make friends.（＝To make friends is easy.）",
        ex: [["It is not easy to say goodbye.", "說再見並不容易。", 2], ["It is fun to talk with friends at night.", "晚上跟朋友聊天很好玩。", 2]],
        q: [["mc", "___ is hard to learn a new language.", ["It", "This", "That", "What"], "虛主詞用 It。"], ["mc", "It is important ___ enough.", ["to sleep", "sleep", "slept", "sleeps"], "It is＋形容詞＋to＋原形。"], ["fix", "It is easy to making friends here.", 4, "make", "to 後面接原形：make。"]],
        r: ["mc", "It is dangerous ___ alone at night.", ["to walk", "walk", "walked", "walks"], "It is＋形容詞＋to＋原形。"] },
      { n: "It is＋形容詞＋for＋人＋to＋原形", kw: ["for", "to"], p: "要說「對誰來說」，加 <b>for＋人</b>（受格）：It is difficult <b>for me</b> to focus.",
        ex: [["It is difficult for me to focus on school.", "我很難專心在學業上。", 2], ["It was hard for Kai to wait for the message.", "要凱等那個訊息很難熬。", 2]],
        q: [["mc", "It is difficult ___ me to sleep.", ["for", "to", "with", "at"], "對誰來說：for＋人。"], ["mc", "It was easy for ___ to find the way.", ["them", "they", "their", "theirs"], "for 後面用受格：them。"], ["fix", "It is hard for he to say no.", 4, "him", "for 後面用受格：him。"]],
        r: ["mc", "It is not easy ___ Nana to stay quiet.", ["for", "to", "with", "at"], "It is＋形容詞＋for＋人＋to。"] },
      { n: "說人的個性：It is kind of you to…", kw: ["of"], p: "形容詞在說<b>人的個性</b>（kind、nice、brave、careless、rude）時，用 <b>of＋人</b>：It is <b>kind of you</b> to help me.（✗ kind for you）",
        ex: [["It is kind of you to help me.", "你人真好，願意幫我。", 2], ["It was brave of Hu to go first.", "阿虎第一個去，真勇敢。", 2]],
        q: [["mc", "It is very kind ___ you to say that.", ["of", "for", "to", "with"], "kind 在說人的個性：of you。"], ["mc", "It is ___ of him to forget his keys again.", ["careless", "difficult", "important", "necessary"], "of＋人 前面要用說個性的形容詞：careless。"], ["fix", "It was kind for you to wait.", 3, "of", "kind 說人的個性：of you。"]],
        r: ["mc", "It was rude ___ him to leave without a word.", ["of", "for", "to", "by"], "rude 說人的個性：of him。"] }] },
    { id: "g10a_perf", ic: "✅", name: "已成訣", sub: "現在完成式 have／has＋p.p.", forms: [
      { n: "have／has＋p.p.：經驗（ever／never／before）", kw: ["Have", "has", "never"], p: "說「<b>到現在為止</b>做過、沒做過」：<b>have／has＋p.p.</b>。常跟 ever、never、before、twice 一起用。",
        ex: [["Have you ever used a message stone?", "你用過傳訊石嗎？", 2], ["Kai has never seen such a big city.", "凱從來沒見過這麼大的城市。", 2]],
        q: [["mc", "Have you ever ___ a message stone?", ["used", "use", "using", "uses"], "have＋p.p.：used。"], ["mc", "She ___ never been to the sea.", ["has", "have", "had been", "is"], "she 用 has。"], ["fix", "I have never saw a dragon.", 3, "seen", "have＋p.p.：seen。"]],
        r: ["mc", "We have ___ that movie twice.", ["seen", "saw", "see", "seeing"], "have＋p.p.：seen。"] },
      { n: "since／for：一直持續到現在", kw: ["since", "for"], p: "從過去<b>一直到現在</b>：have／has＋p.p.。<b>since＋時間點</b>（since Monday、since you came）、<b>for＋一段時間</b>（for two years）。",
        ex: [["Things have been different since you came.", "自從你來了以後，一切都不一樣了。", 2], ["They have known each other for years.", "他們認識好多年了。", 2]],
        q: [["mc", "I ___ here since last year.", ["have lived", "lived", "live", "am living"], "since＋時間點，到現在：have lived。"], ["mc", "We have waited ___ two hours.", ["for", "since", "ago", "in"], "一段時間：for。"], ["fix", "He has worked here since five years.", 4, "for", "一段時間用 for：for five years。"]],
        r: ["mc", "Nana has been sick ___ Monday.", ["since", "for", "ago", "from"], "時間點：since Monday。"] }] },
    { id: "g10a_wh", ic: "🔍", name: "探問訣", sub: "間接問句（wh-＋主詞＋動詞）", forms: [
      { n: "wh-＋主詞＋動詞（不倒裝）", kw: ["where", "how"], p: "問句放進句子裡變成<b>間接問句</b>：<b>疑問詞＋主詞＋動詞</b>，不倒裝、不加 do／does／did：Where is he? → I don't know <b>where he is</b>.",
        ex: [["Nobody knew where Kai was going.", "沒有人知道凱要去哪裡。", 3], ["Have you ever wondered how animals sleep?", "你有沒有想過動物是怎麼睡覺的？", 3]],
        q: [["mc", "I don't know where ___.", ["he is", "is he", "does he", "he does"], "間接問句不倒裝：where he is。"], ["mc", "Can you tell me what time ___?", ["it is", "is it", "does it", "it does"], "間接問句：what time it is。"], ["order", "I don't know where he lives.", "間接問句：疑問詞＋主詞＋動詞。"]],
        r: ["mc", "Do you know who ___?", ["that girl is", "is that girl", "does that girl", "that girl does"], "間接問句：who that girl is。"] },
      { n: "疑問詞就是主詞：who／what＋動詞", kw: ["who", "what"], p: "疑問詞本身就是<b>主詞</b>時，後面直接接動詞：I don't know <b>who took</b> my bag.、Tell me <b>what happened</b>.",
        ex: [["Nobody knew who had sent the message.", "沒人知道是誰傳的訊息。", 3], ["Tell me what happened.", "告訴我發生了什麼事。", 3]],
        q: [["mc", "I wonder who ___ the door.", ["opened", "opening", "to opened", "does opened"], "who 是主詞，直接接動詞：opened。"], ["mc", "Do you know what ___ last night?", ["happened", "happening", "to happened", "was happen"], "what 是主詞：what happened。"], ["order", "Tell me what happened.", "what 是主詞，後面直接接動詞。"]],
        r: ["mc", "I don't know who ___ this cake.", ["made", "making", "to made", "does made"], "who 是主詞：who made。"] }] },
    { id: "g10a_pass", ic: "🧲", name: "受動訣", sub: "被動語態 be＋p.p.", forms: [
      { n: "be＋p.p.＝被…", kw: ["was", "be"], p: "主詞是「被」做的：<b>be＋p.p.</b>（is／are／was／were＋p.p.）。做的人用 <b>by</b>：The box <b>was opened by</b> Kai.",
        ex: [["The box was opened by Kai.", "箱子被凱打開了。", 3], ["Birds may be caught by wild animals.", "鳥可能會被野生動物抓走。", 3]],
        q: [["mc", "The window was ___ by the wind.", ["broken", "broke", "break", "breaking"], "被動：was broken。"], ["mc", "English ___ in many countries.", ["is spoken", "speaks", "is speak", "spoken"], "英文「被說」：is spoken。"], ["fix", "The letter was write by Nana.", 3, "written", "被動：was written。"]],
        r: ["mc", "This bridge ___ in 1990.", ["was built", "built", "was build", "is building"], "被蓋：was built。"] },
      { n: "助動詞＋be＋p.p.", kw: ["be"], p: "有助動詞（can、must、should、will）時：<b>助動詞＋be＋p.p.</b>：It <b>can be used</b> at night.",
        ex: [["The stone can be used at night.", "這顆石頭晚上也能用。", 2], ["The door must be closed.", "門一定要關上。", 3]],
        q: [["mc", "The work must ___ today.", ["be done", "done", "be do", "doing"], "助動詞＋be＋p.p.：be done。"], ["mc", "This river can ___ from the hill.", ["be seen", "seen", "be saw", "see"], "被看到：can be seen。"], ["fix", "The box can be unlock with this key.", 4, "unlocked", "can be＋p.p.：unlocked。"]],
        r: ["mc", "Phones should ___ off in class.", ["be turned", "turned", "be turn", "turning"], "should be＋p.p.：be turned。"] }] },
    { id: "g10a_rel", ic: "👉", name: "指名訣", sub: "形容詞子句 who／which／that（限定、非限定）", forms: [
      { n: "名詞＋who／which／that＋…（限定）", kw: ["that", "who"], p: "用一個子句說明是「哪一個」：人用 <b>who</b>、東西用 <b>which</b>，兩者都能用 <b>that</b>：the doctor <b>who</b> saved Hu、things <b>that</b> we can't smell。",
        ex: [["Dogs can smell things that we can't.", "狗聞得到我們聞不到的東西。", 4], ["Ama is the doctor who saved Hu.", "阿瑪就是救了阿虎的醫生。", 4]],
        q: [["mc", "She is the girl ___ helped me.", ["who", "which", "what", "whose"], "說人：who。"], ["mc", "This is the dog ___ found the bone.", ["that", "what", "where", "whose"], "說動物、東西：that／which。"], ["fix", "I have a friend which lives in Tainan.", 4, "who", "說人用 who。"]],
        r: ["mc", "The book ___ I bought is great.", ["that", "who", "what", "whose"], "說東西：that。"] },
      { n: "逗號＋who／which（補充說明，不能用 that）", kw: ["who", "which"], p: "前面的人、東西本來就很清楚，只是<b>補充說明</b>：加<b>逗號</b>，用 <b>who／which</b>，<b>不能用 that</b>。",
        ex: [["Dou Dou, who has a great nose, found the path.", "豆豆鼻子很靈，牠找到了那條路。", 4], ["They went to Iron Gate, which was the biggest city.", "他們去了鐵門城，那是最大的城市。", 5]],
        q: [["mc", "My father, ___ is a doctor, works at night.", ["who", "that", "which", "what"], "逗號後補充說明人：who（不能用 that）。"], ["mc", "We visited Taipei, ___ is the capital.", ["which", "that", "who", "what"], "逗號後補充說明地方：which。"], ["fix", "Ama, that is very old, has no teeth.", 1, "who", "有逗號不能用 that：who。"]],
        r: ["mc", "Mi, ___ is an otter, loves bread.", ["who", "that", "what", "whom"], "逗號後補充說明：who（不能用 that）。"] },
      { n: "有逗號 vs 沒逗號：意思不一樣", kw: ["who"], nogen: 1, p: "<b>沒逗號</b>＝從好幾個裡挑出「那一個」；<b>有逗號</b>＝本來就只有一個，只是補充。My sister <b>who</b> lives in Taipei…（我有好幾個姊姊）／My mother<b>, who</b> loves dogs, …（媽媽只有一個）",
        ex: [["My sister who lives in Taipei is a nurse.", "我住台北的那個姊姊是護士。", 4], ["My mother, who loves dogs, cried.", "我媽媽很愛狗，她哭了。", 4]],
        q: [["mc", "I have only one father. My father, ___ is fifty, likes music.", ["who", "that", "which", "what"], "只有一個爸爸＝補充說明：逗號＋who。"], ["mc", "The sun, ___ is very hot, gives us light.", ["which", "that", "who", "what"], "太陽只有一個＝補充說明：逗號＋which。"], ["order", "Taipei, which is very big, never sleeps.", "逗號＋which 補充說明。"]],
        r: ["mc", "The moon, ___ goes around the earth, is bright tonight.", ["which", "that", "who", "what"], "月亮只有一個＝補充說明：which。"] }] },
    { id: "g10a_make", ic: "🕹️", name: "驅使訣", sub: "使役動詞 make／have／let＋O＋原形", forms: [
      { n: "make／have／let＋人＋原形", kw: ["let", "made"], p: "「叫、讓某人做」：<b>make／have／let＋人＋原形動詞</b>（不加 to）：They <b>let me stay</b>.、It <b>made us feel</b> sick.",
        ex: [["They let me stay there alone.", "他們讓我一個人留在那裡。", 5], ["The smell made Mi feel sick.", "那個味道讓小米覺得想吐。", 5]],
        q: [["mc", "My mom made me ___ my room.", ["clean", "to clean", "cleaning", "cleaned"], "make＋人＋原形：clean。"], ["mc", "Please let me ___ you.", ["help", "to help", "helping", "helps"], "let＋人＋原形：help。"], ["fix", "Tor let them to go into the river.", 3, "（拿掉 to）", "let＋人＋原形，不加 to。"]],
        r: ["mc", "The teacher had us ___ a story.", ["write", "to write", "writing", "wrote"], "have＋人＋原形：write。"] },
      { n: "⚠️ get＋人＋to＋原形", kw: ["got", "to", "made"], p: "<b>get</b> 也是「叫某人做」，但要加 <b>to</b>：I <b>got him to help</b> me.（make／have／let 不加 to）",
        ex: [["Kai got Mi to show them the way.", "凱找小米幫他們帶路。", 5], ["Hu made Nana laugh.", "阿虎把娜娜逗笑了。", 5]],
        q: [["mc", "I got my brother ___ me.", ["to help", "help", "helps", "helped"], "get＋人＋to＋原形：to help。"], ["mc", "She let her cat ___ on the bed.", ["sleep", "to sleep", "sleeps", "slept"], "let＋人＋原形：sleep。"], ["fix", "We got Li to helping us.", 4, "help", "get＋人＋to＋原形：help。"]],
        r: ["mc", "Can you get Bo ___ the door?", ["to open", "open", "opens", "opened"], "get＋人＋to＋原形：to open。"] }] },
    { id: "g10a_because", ic: "🔎", name: "因由訣", sub: "because＋子句 vs because of＋名詞", forms: [
      { n: "because＋句子／because of＋名詞", kw: ["because", "Because"], p: "後面是<b>句子</b>（主詞＋動詞）→ <b>because</b>；後面只是<b>名詞</b> → <b>because of</b>：<b>because</b> it rained／<b>because of</b> the rain。",
        ex: [["Because of the trash, the river was dirty.", "因為垃圾，河水很髒。", 5], ["Mi went because she wanted bread.", "小米去了，因為她想要麵包。", 5]],
        q: [["mc", "We stayed home ___ the rain.", ["because of", "because", "so", "but"], "後面是名詞：because of。"], ["mc", "She was late ___ she missed the bus.", ["because", "because of", "so of", "of"], "後面是句子：because。"], ["fix", "I was tired because of I worked late.", 4, "（拿掉 of）", "後面是句子：because（不加 of）。"]],
        r: ["mc", "___ the noise, I couldn't sleep.", ["Because of", "Because", "So", "Since of"], "後面是名詞：Because of。"] },
      { n: "because 和 so 不能一起用", kw: ["Because", "so"], p: "中文說「因為…所以…」，英文<b>只能選一個</b>：<b>Because</b> it was dark, they… ／ It was dark, <b>so</b> they…（✗ Because…, so…）",
        ex: [["Because it was dark, they used a fire stone.", "因為天黑了，他們用了火石。", 5], ["It was dark, so they used a fire stone.", "天黑了，所以他們用了火石。", 5]],
        q: [["mc", "___ it was cold, we stayed inside.", ["Because", "Because of", "So", "But"], "前面是原因句：Because。"], ["mc", "It was cold, ___ we stayed inside.", ["so", "because of", "so because", "and so because"], "後面是結果：so。"], ["fix", "Because it rained, so we stayed home.", 3, "（拿掉 so）", "because 和 so 只能用一個。"]],
        r: ["mc", "He was hungry, ___ he ate two bowls.", ["so", "because of", "so because", "but so"], "後面是結果：so。"] }] },
    { id: "g10a_cleft", ic: "🔦", name: "強調訣", sub: "強調句 It is／was…that…", forms: [
      { n: "It was＋要強調的部分＋that…", kw: ["It", "that"], p: "想強調句子裡的某個部分（人、地方、時間），把它放進 <b>It is／was ___ that…</b>：<b>It was</b> in the tunnel <b>that</b> they met Shen.（就是在隧道裡）",
        ex: [["It was Master Shen that Kai wanted to find.", "凱想找的就是沈師父。", 6], ["It was in the tunnel that they met Shen.", "他們就是在隧道裡遇到沈師父的。", 6]],
        q: [["mc", "It was in Paris ___ they met.", ["that", "which", "what", "who"], "強調句：It was…that。"], ["mc", "___ was Kai that found the box.", ["It", "He", "This", "There"], "強調句用 It。"], ["fix", "It is Nana which saved us.", 3, "that", "強調句用 It is…that（強調人也可用 who，但不能用 which）。"]],
        r: ["mc", "It was yesterday ___ I lost my key.", ["that", "which", "what", "who"], "強調時間：It was yesterday that…。"] },
      { n: "拿掉 It was…that 還是完整的句子", kw: ["It", "that"], p: "檢查方法：把 <b>It was</b> 和 <b>that</b> 拿掉，剩下的要是完整句子：<b>It was</b> Hu <b>that</b> broke the door. → Hu broke the door.",
        ex: [["It was Hu that broke the door.", "打破門的就是阿虎。", 6], ["It was the copper statue that everyone loved.", "大家愛的，就是那座銅像。", 6]],
        q: [["mc", "It was my mom ___ made this cake.", ["that", "which", "what", "whose"], "強調句：It was…that。"], ["mc", "It ___ last night that the box opened.", ["was", "is being", "were", "be"], "過去的事：It was。"], ["order", "It was Kai that heard the sound.", "It was＋強調部分＋that＋其他。"]],
        r: ["mc", "It was Li ___ took care of Hu.", ["that", "which", "what", "whose"], "強調句：It was…that。"] }] },
    { id: "g10a_suchthat", ic: "💥", name: "至極訣", sub: "so…that／such…that（太…以致於）", forms: [
      { n: "so＋形容詞／副詞＋that", kw: ["so", "that"], p: "「太…所以…」：<b>so＋形容詞／副詞＋that＋S＋V</b>：It was <b>so tall that</b> he couldn't see the top.",
        ex: [["The statue was so tall that Kai couldn't see the top.", "那座雕像高到凱看不到頂端。", 6], ["He ran so fast that nobody could catch him.", "他跑得快到沒人追得上。", 6]],
        q: [["mc", "The box was ___ heavy that I couldn't lift it.", ["so", "such", "too", "very"], "形容詞前面：so…that。"], ["mc", "She spoke so softly ___ nobody heard her.", ["that", "than", "what", "as"], "so…that。"], ["fix", "It was such cold that we stayed in.", 2, "so", "後面只有形容詞：so cold。"]],
        r: ["mc", "The test was ___ easy that everyone passed.", ["so", "such", "such an", "too"], "形容詞前面：so。"] },
      { n: "such＋(a/an)＋形容詞＋名詞＋that", kw: ["such", "that"], p: "後面有<b>名詞</b>時用 <b>such</b>：<b>such a famous statue that</b>…（a／an 放在 such 後面）。",
        ex: [["It is such a famous statue that everyone knows it.", "它是座很有名的雕像，大家都知道。", 6], ["They were such good friends that they never fought.", "他們感情好到從來不吵架。", 6]],
        q: [["mc", "It was ___ a nice day that we went out.", ["such", "so", "very", "too"], "後面有名詞：such a nice day。"], ["mc", "She is such ___ girl that everyone likes her.", ["a kind", "kind", "a kindness", "an kind"], "such＋a＋形容詞＋名詞。"], ["fix", "It was so a big city that we got lost.", 2, "such", "後面有名詞：such a big city。"]],
        r: ["mc", "He told ___ funny story that we all laughed.", ["such a", "so a", "so", "such"], "後面有名詞：such a funny story。"] }] },
    { id: "g10a_havepp", ic: "🛠️", name: "託成訣", sub: "使役 have＋物＋p.p.（請人把…做好）", forms: [
      { n: "have＋東西＋p.p.＝請人把…做好", kw: ["had", "cleaned", "built"], p: "東西是「被」處理的：<b>have＋東西＋p.p.</b>：I <b>had my hair cut</b>.（請人剪頭髮）、They <b>had houses built</b>.",
        ex: [["Kai had his coat cleaned.", "凱把外套送洗了。", 7], ["They had new houses built.", "他們請人蓋了新房子。", 7]],
        q: [["mc", "I had my hair ___ yesterday.", ["cut", "cutting", "to cut", "cuts"], "頭髮被剪：have＋物＋p.p.：cut。"], ["mc", "She will have her car ___.", ["fixed", "fix", "fixing", "to fix"], "車被修：fixed。"], ["fix", "We had the room paint last week.", 4, "painted", "房間被漆：painted。"]],
        r: ["mc", "Hu had his arm ___ by Ama.", ["checked", "check", "checking", "to check"], "手被檢查：checked。"] },
      { n: "have＋人＋原形 vs have＋物＋p.p.", kw: ["had", "carry", "carried"], nogen: 1, p: "後面是<b>做事的人</b> → have＋人＋<b>原形</b>：I had <b>Bo fix</b> it.；後面是<b>被處理的東西</b> → have＋物＋<b>p.p.</b>：I had <b>it fixed</b>.",
        ex: [["Kai had Bo carry the bag.", "凱叫阿波提那個袋子。", 7], ["Kai had the bag carried upstairs.", "凱請人把袋子搬上樓。", 7]],
        q: [["mc", "I had my brother ___ my bike.", ["fix", "fixed", "fixes", "to fixed"], "哥哥是做事的人：fix。"], ["mc", "I had my bike ___.", ["fixed", "fix", "fixes", "to fix"], "腳踏車被修：fixed。"], ["order", "She had her photo taken.", "have＋物＋p.p.。"]],
        r: ["mc", "The teacher had the students ___ the room.", ["clean", "cleaned", "cleans", "to cleaned"], "學生是做事的人：clean。"] }] },
    { id: "g10a_whto", ic: "🧭", name: "何去訣", sub: "疑問詞＋to＋原形（what to do、how to…）", forms: [
      { n: "what／how／where＋to＋原形", kw: ["what", "where", "to"], p: "<b>疑問詞＋to＋原形</b>＝「該…」：<b>what to do</b>（該做什麼）、<b>how to use</b>（怎麼用）、<b>where to go</b>（該去哪）。",
        ex: [["They didn't know what to do.", "他們不知道該怎麼辦。", 7], ["Mi showed them where to go.", "小米告訴他們該往哪裡走。", 7]],
        q: [["mc", "I don't know what ___.", ["to say", "say", "saying", "said"], "what＋to＋原形：to say。"], ["mc", "Can you show me how ___ this?", ["to use", "use", "using", "used"], "how＋to＋原形：to use。"], ["fix", "Tell me where to going.", 4, "go.", "to 後面接原形：go。"]],
        r: ["mc", "She asked me when ___.", ["to start", "start", "starting", "started"], "when＋to＋原形：to start。"] },
      { n: "whether／which＋to＋原形", kw: ["whether", "which", "to"], p: "<b>whether to</b>＝要不要…；<b>which＋名詞＋to</b>＝該選哪一個：I can't decide <b>whether to go</b>.、<b>which way to take</b>。",
        ex: [["Kai wasn't sure whether to trust Shen.", "凱不確定要不要相信沈師父。", 7], ["We must decide which way to take.", "我們得決定走哪一條路。", 7]],
        q: [["mc", "I can't decide whether ___ or stay.", ["to go", "go", "going", "went"], "whether＋to＋原形：to go。"], ["mc", "Do you know which bus ___?", ["to take", "take", "taking", "took"], "which＋名詞＋to＋原形。"], ["fix", "He wondered whether to telling her.", 4, "tell", "to 後面接原形：tell。"]],
        r: ["mc", "We talked about where ___ dinner.", ["to have", "have", "having", "had"], "where＋to＋原形：to have。"] }] },
    { id: "g10a_themore", ic: "📈", name: "愈加訣", sub: "The＋比較級…, the＋比較級…（越…越…）", forms: [
      { n: "The＋比較級＋S＋V, the＋比較級＋S＋V", kw: ["The", "the", "more", "better"], p: "「越…就越…」：<b>The＋比較級＋S＋V, the＋比較級＋S＋V</b>。兩邊都要有 <b>the</b>：<b>The more</b> you practice, <b>the better</b> you get.",
        ex: [["The more you practice, the better you get.", "你練得越多，就變得越好。", 8], ["The longer they stayed, the more knives they saw.", "他們待得越久，看到的刀就越多。", 8]],
        q: [["mc", "The harder you work, ___ you will be.", ["the happier", "happier", "the happy", "the happiest"], "兩邊都是 the＋比較級：the happier。"], ["mc", "___ more I read, the more I learn.", ["The", "A", "So", "Very"], "句首也要 The。"], ["fix", "The more you eat, the fat you get.", 5, "fatter", "要用比較級：fatter。"]],
        r: ["mc", "The older he gets, ___ he becomes.", ["the wiser", "wiser", "the wise", "the wisest"], "the＋比較級：the wiser。"] },
      { n: "The more＋名詞…, the more…", kw: ["more"], p: "比的是「數量」時：<b>The more＋名詞＋S＋V</b>：<b>The more money</b> you have, <b>the more</b> you want.",
        ex: [["The more money you have, the more you want.", "錢越多，就想要越多。", 8], ["The more people came, the louder it got.", "人來得越多，就越吵。", 8]],
        q: [["mc", "The more ___ you have, the busier you are.", ["friends", "friend", "friendly", "a friend"], "the more＋複數名詞：friends。"], ["mc", "The more you smile, ___ friends you make.", ["the more", "more", "the most", "the much"], "the more＋名詞。"], ["order", "The more friends you have, the happier you are.", "The more＋名詞＋S＋V, the＋比較級＋S＋V。"]],
        r: ["mc", "The more books you read, ___ you know.", ["the more", "more", "the most", "the much"], "the more。"] }] },
    { id: "g10a_sothat", ic: "🎯", name: "為了訣", sub: "so that＋S＋can／will（為了、好讓）", forms: [
      { n: "so that＋S＋can／will／could／would", kw: ["so", "that"], p: "<b>so that＋S＋can／will</b>（過去用 could／would）＝「為了、好讓…」：I left early <b>so that I could</b> catch the bus.",
        ex: [["The candy is on low shelves so that kids will see it.", "糖果放在低的架子上，好讓小孩看得到。", 8], ["Kai spoke softly so that the man couldn't hear.", "凱小聲說話，好讓那個人聽不到。", 8]],
        q: [["mc", "I got up early so ___ I could catch the bus.", ["that", "as", "than", "what"], "為了：so that。"], ["mc", "Speak louder so that everyone ___ hear you.", ["can", "could to", "to", "will to"], "so that＋S＋can＋原形。"], ["fix", "She saved money so that she could bought a bike.", 7, "buy", "could 後面接原形：buy。"]],
        r: ["mc", "He wrote it down so that he ___ forget.", ["wouldn't", "didn't to", "not would", "won't to"], "so that＋S＋wouldn't＋原形。"] },
      { n: "so that（為了）vs so＋形容詞＋that（太…以致於）", kw: ["so", "that"], nogen: 1, p: "<b>so that</b> 連在一起＝為了、好讓；<b>so＋形容詞＋that</b> 中間有字＝太…以致於：He ran <b>so that</b> he could win.／He ran <b>so fast that</b> he won.",
        ex: [["Bo ran so that he could catch the cart.", "阿波跑起來，好追上那台車。", 8], ["Bo ran so fast that he caught the cart.", "阿波跑得很快，追上了那台車。", 8]],
        q: [["mc", "She studied hard ___ she could pass.", ["so that", "so hard that", "such that", "too that"], "為了：so that。"], ["mc", "She studied ___ that she passed easily.", ["so hard", "so that", "such hard", "too hard"], "太…以致於：so hard that。"], ["order", "I wear a coat so that I stay warm.", "so that＋S＋V。"]],
        r: ["mc", "Turn on the light ___ we can see.", ["so that", "so much that", "such that", "too that"], "為了：so that。"] }] },
    { id: "g10a_ptc", ic: "🏃", name: "連動訣", sub: "分詞構句：S＋V…, V-ing／p.p.…", forms: [
      { n: "…, V-ing＝同時（主動）在做", kw: ["shouting", "spraying"], p: "一個句子後面加逗號＋<b>V-ing</b>，表示主詞<b>同時</b>在做另一件事（主動）：He sat on the bed, <b>reading</b> a book.",
        ex: [["The guards broke down the door, shouting his name.", "守衛破門而入，大喊他的名字。", 9], ["Someone climbed the statue, spraying black paint.", "有人爬上雕像，噴上黑色油漆。", 9]],
        q: [["mc", "He sat on the bed, ___ a book.", ["reading", "read to", "reads", "to reading"], "同時在做（主動）：reading。"], ["mc", "She ran out, ___ the door behind her.", ["closing", "closed to", "closes", "to closing"], "同時在做：closing。"], ["fix", "Lan walked away, shake her head.", 3, "shaking", "逗號後面接 V-ing：shaking。"]],
        r: ["mc", "The boy cried, ___ for his mom.", ["calling", "calls", "to calling", "called to"], "同時在做：calling。"] },
      { n: "…, p.p.＝（被）…的樣子", kw: ["covered", "followed"], p: "主詞是「<b>被</b>」怎樣的，用 <b>p.p.</b>：The statue stood there, <b>covered</b> in paint.",
        ex: [["The statue stood in the square, covered in paint.", "雕像立在廣場上，滿身是油漆。", 9], ["Kai was taken away, followed by twenty guards.", "凱被帶走了，後面跟著二十個守衛。", 9]],
        q: [["mc", "The cake was on the table, ___ with fruit.", ["covered", "covering", "covers", "to cover"], "蛋糕被水果蓋著：covered。"], ["mc", "The letter arrived, ___ in red ink.", ["written", "writing", "wrote", "writes"], "信被寫：written。"], ["fix", "The old man sat there, surround by kids.", 5, "surrounded", "被小孩圍著：surrounded。"]],
        r: ["mc", "The house stood alone, ___ by trees.", ["hidden", "hiding", "hid", "hides"], "被樹藏著：hidden。"] },
      { n: "看情境：V-ing 還是 p.p.？", kw: ["looking", "hurt"], nogen: 1, p: "主詞<b>自己做</b>那個動作 → <b>V-ing</b>；主詞<b>被</b>做 → <b>p.p.</b>：The dog ran away, <b>barking</b>.／The dog ran away, <b>scared</b> by the noise.",
        ex: [["Mi swam ahead, looking for the tunnel.", "小米游在前面，找著隧道。", 9], ["Hu lay in bed, hurt by the poison.", "阿虎躺在床上，被毒傷了。", 9]],
        q: [["mc", "The kids ran home, ___ by the storm.", ["frightened", "frightening", "frighten", "frightens"], "小孩被暴風雨嚇到：frightened。"], ["mc", "The kids ran home, ___ songs.", ["singing", "sung", "sang", "sings"], "小孩自己在唱：singing。"], ["order", "She left the room, crying.", "…, V-ing。"]],
        r: ["mc", "The city slept, ___ by the snow.", ["covered", "covering", "covers", "cover"], "城市被雪蓋住：covered。"] }] },
    { id: "g10a_while", ic: "⚖️", name: "對照訣", sub: "while／whereas（對比兩者）", forms: [
      { n: "A…, while／whereas B…＝A…，B 卻…", kw: ["while", "whereas"], nogen: 1, p: "比較兩件<b>不一樣</b>的事：<b>while／whereas</b>＝「而、卻」：Some love it, <b>while</b> others hate it.",
        ex: [["Some love the graffiti, while others hate it.", "有些人愛那些塗鴉，有些人卻討厭。", 9], ["Lan is fast, whereas Hu is strong.", "阿蘭速度快，阿虎則是力氣大。", 9]],
        q: [["mc", "I like tea, ___ my sister likes coffee.", ["while", "because", "so", "if"], "對比兩個人：while。"], ["mc", "Tom is tall, ___ his brother is short.", ["whereas", "so that", "because of", "unless"], "對比：whereas。"], ["fix", "Some people like summer, while other like winter.", 5, "others", "另一些人：others。"]],
        r: ["mc", "___ Kai is quiet, Bo talks all day.", ["While", "Because of", "So", "Despite"], "對比：While。"] },
      { n: "while 兩個意思：當…的時候／然而", kw: ["While", "while"], nogen: 1, p: "<b>while</b> 也可以是「<b>當…的時候</b>」（兩件事同時發生）：<b>While</b> Kai slept, someone came in.；要看前後文判斷是哪一種。",
        ex: [["While Kai slept, someone painted the statue.", "凱睡覺的時候，有人把雕像漆了。", 9], ["Kai slept, while Lan stayed awake.", "凱睡了，阿蘭卻一直醒著。", 9]],
        q: [["mc", "She called me ___ I was taking a shower.", ["while", "whereas", "so", "despite"], "同時發生：while（＝當…時）。"], ["mc", "My dad likes rock, ___ my mom likes jazz.", ["whereas", "during", "so", "despite"], "對比：whereas。"], ["order", "I read while he cooked.", "while＝當…的時候。"]],
        r: ["mc", "Someone came in ___ we were asleep.", ["while", "whereas", "during", "despite"], "當…的時候：while。"] }] },
    { id: 'g12a_times', ic: '📏', name: '倍數訣', sub: '倍數：half／twice／three times the N of', forms: [
      { n: 'twice／three times＋the＋名詞＋of', kw: ['twice', 'times', 'the', 'of'], p: '<b>倍數＋the＋名詞＋of</b>：A is <b>twice the size of</b> B（A 是 B 的兩倍大）。名詞常用 size、height、length、weight、price、number、amount。兩倍用 <b>twice</b>，三倍以上用 <b>three times</b>、<b>ten times</b>。',
        ex: [['The machines were twice the size of any house.', '那些機器比任何一棟房子都大上一倍。', 4], ['The new tower is three times the height of the old one.', '新塔的高度是舊塔的三倍。', 3]],
        q: [['mc', 'The lake is twice ___ size of the pond.', ['the', 'a', 'an', 'of'], '倍數＋the＋名詞＋of：twice the size of。'], ['mc', 'This bag is three ___ the price of that one.', ['times', 'time', 'timing', 'timed'], '三倍：three times。'], ['fix', 'Her room is three time the size of mine.', 4, 'times', '三倍以上的「倍」要用 times。']],
        r: ['mc', 'His dog is ___ the weight of mine.', ['twice', 'two', 'double of', 'second'], '兩倍：twice the weight of。'] },
      { n: 'half＋the＋名詞＋of＝…的一半', kw: ['half', 'the', 'of'], p: '<b>half the＋名詞＋of</b>＝是…的一半：My room is <b>half the size of</b> yours。⚠️ half 後面直接接 the，不加 a。',
        ex: [['The village was half the size of the city.', '那個村子只有那座城的一半大。', 3], ['The boat was half the length of the Sky Bird.', '那艘船只有天鳥號的一半長。', 3]],
        q: [['mc', 'My room is ___ the size of yours.', ['half', 'a half', 'halves', 'the half'], 'half the size of：half 後面直接接 the。'], ['mc', 'This road is half the ___ of that one.', ['length', 'long', 'longer', 'lengthen'], 'the 後面要接名詞：length。'], ['fix', 'The rope is half the long of the bridge.', 5, 'length', 'the 後面要接名詞：length。']],
        r: ['mc', 'The new phone is ___ the weight of the old one.', ['half', 'a half', 'halves', 'halving'], 'half the weight of。'] },
      { n: '換個說法：倍數＋as＋形容詞＋as', kw: ['twice', 'times', 'as'], p: '同樣的意思也可以說 <b>倍數＋as＋形容詞＋as</b>：twice the size of ＝ <b>twice as big as</b>；three times the length of ＝ <b>three times as long as</b>（as 中間用形容詞／副詞原級）。',
        ex: [['The Sky Bird flies twice as fast as the old ship.', '天鳥號飛得比舊船快一倍。', 3], ['This road is three times as long as that one.', '這條路是那條路的三倍長。', 3]],
        q: [['mc', 'This tree is three times as ___ as that one.', ['tall', 'taller', 'tallest', 'height'], 'as＋原級＋as：tall。'], ['mc', 'My bag is twice ___ heavy as yours.', ['as', 'so', 'more', 'than'], '倍數＋as＋形容詞＋as。'], ['fix', 'His house is twice as bigger as mine.', 5, 'big', 'as…as 中間用原級：big。']],
        r: ['mc', 'The river is ten times as ___ as the stream.', ['wide', 'wider', 'width', 'widest'], 'as＋原級＋as：wide。'] }] },
    { id: 'g12a_cadj', ic: '🔗', name: '合字訣', sub: '複合形容詞（ten-story、open-minded、time-saving…）', forms: [
      { n: '數字-名詞（名詞用單數）', kw: ['three-day', 'ten-year-old'], p: '<b>數字-名詞</b> 放在名詞前面當形容詞，中間加連字號，名詞用<b>單數</b>：a <b>ten-story</b> building、a <b>five-year-old</b> boy（✗ ten-stories）。',
        ex: [['It was a three-day walk to the laboratory.', '到實驗室要走三天的路。', 4], ['A ten-year-old girl led them through the grass.', '一個十歲的女孩帶他們穿過草原。', 3]],
        q: [['mc', 'He lives in a ___ building.', ['ten-story', 'ten-stories', 'ten stories', 'tenth-stories'], '數字-名詞當形容詞，名詞用單數：ten-story。'], ['mc', 'She has a ___ son.', ['five-year-old', 'five-years-old', 'five years old', 'five-year-olds'], '放在名詞前：five-year-old（單數、連字號）。'], ['fix', 'We took a two-hours trip.', 3, 'two-hour', '當形容詞時名詞用單數：two-hour。']],
        r: ['mc', 'It was a ___ walk.', ['three-day', 'three-days', 'three day\'s', 'third-days'], '數字-名詞，名詞用單數：three-day。'] },
      { n: '數字／形容詞-名詞ed＝有…的', kw: ['kind-hearted', 'one-eyed'], p: '<b>數字／形容詞-名詞-ed</b>＝「有…的」：a <b>three-legged</b> dog（有三條腿的狗）、an <b>open-minded</b> person（心胸開放的人）、a <b>kind-hearted</b> girl（好心的女孩）。',
        ex: [['The old man was kind-hearted and brave.', '那位老人心地善良又勇敢。', 3], ['A one-eyed bird sat on the roof.', '一隻獨眼的鳥停在屋頂上。', 4]],
        q: [['mc', 'We saw a ___ dog in the park.', ['three-legged', 'three-legs', 'three-leg', 'three-legging'], '有三條腿的：three-legged。'], ['mc', 'Lan is ___ and listens to every idea.', ['open-minded', 'open-mind', 'open-minding', 'opened-mind'], '心胸開放的：open-minded。'], ['fix', 'He is a kind-heart man.', 3, 'kind-hearted', '形容詞-名詞-ed：kind-hearted。']],
        r: ['mc', 'The ___ cat could see with only one eye.', ['one-eyed', 'one-eye', 'one-eyes', 'one-eying'], '只有一隻眼的：one-eyed。'] },
      { n: '名詞-形容詞（sugar-free、world-famous）', kw: ['sugar-free', 'world-famous'], p: '<b>名詞-形容詞</b>：a <b>sugar-free</b> soda（無糖的）、a <b>world-famous</b> singer（世界有名的）、a <b>smoke-free</b> area（禁菸的）。',
        ex: [['Li drank a cup of sugar-free tea.', '阿莉喝了一杯無糖茶。', 4], ['The laboratory became world-famous.', '那間實驗室變得世界有名。', 4]],
        q: [['mc', 'I want a ___ soda.', ['sugar-free', 'sugar-freely', 'sugars-free', 'free-sugar'], '無糖的：sugar-free。'], ['mc', 'She is a ___ singer.', ['world-famous', 'world-fame', 'worlds-famous', 'famous-world'], '世界有名的：world-famous。'], ['fix', 'This is a smoke-freely area.', 3, 'smoke-free', '名詞-形容詞：smoke-free。']],
        r: ['mc', 'This park is a ___ area.', ['smoke-free', 'smoke-freely', 'smokes-free', 'free-smoke'], '禁菸的：smoke-free。'] },
      { n: '…-V-ing（主動）／…-p.p.（被…）', kw: ['hard-working', 'hand-made'], p: '<b>…-V-ing</b>＝主動（名詞自己做這個動作）：a <b>time-saving</b> idea、a <b>hard-working</b> student。<b>…-p.p.</b>＝「被…的」：a <b>hand-made</b> cake、a <b>well-educated</b> person、<b>lab-grown</b> meat。',
        ex: [['Kai\'s father was a hard-working scientist.', '凱的爸爸是一位很努力的科學家。', 4], ['She gave him a hand-made map.', '她給了他一張手畫的地圖。', 4]],
        q: [['mc', 'He is a ___ student.', ['hard-working', 'hard-worked', 'hardly-working', 'work-hard'], '主動「努力工作的」：hard-working。'], ['mc', 'My grandma gave me a ___ scarf.', ['hand-made', 'hand-making', 'hands-make', 'made-hand'], '被手做出來的：hand-made。'], ['fix', 'This is a time-saved tool.', 3, 'time-saving', '「省時間的」是主動：time-saving。']],
        r: ['mc', 'Li is a ___ person who reads a lot.', ['well-educated', 'well-educating', 'good-educated', 'educated-well'], '受過良好教育的：well-educated。'] }] },
    // ===== 高一下（龍騰 B2）：2026-12-21 使用者「直接把高中文法補完」；每課 Sentence Pattern＋Language in Use；例句取材字訣少年龍騰版第 13–23 章 =====
    { id: "g10b_sense", ic: "👁️", name: "見聞訣", sub: "感官動詞 see／hear／feel＋O＋原形／V-ing／p.p.", forms: [
      { n: "see／hear／feel／watch＋O＋原形（看到整個過程）", kw: ["saw", "heard", "fall"], p: "感官動詞 <b>see、watch、hear、listen to、feel、notice</b>＋受詞＋<b>原形動詞</b>＝看到／聽到<b>整個動作從頭到尾</b>：I <b>saw him fall</b>.（不加 to）",
        ex: [["Everyone saw Kai fall to his knees.", "大家都看到凱跪倒在地上。", 1], ["Kai heard the old stone speak in a slow voice.", "凱聽到那顆老石頭用緩慢的聲音說話。", 1]],
        q: [["mc", "I saw him ___ the room.", ["leave", "to leave", "leaves", "left to"], "感官動詞＋O＋原形：leave。"], ["mc", "We heard the baby ___.", ["cry", "to cry", "cries", "cried to"], "hear＋O＋原形：cry。"], ["fix", "She felt the ground to shake.", 4, "（拿掉 to）", "感官動詞＋O＋原形，不加 to。"]],
        r: ["mc", "Nana watched Kai ___ the stone.", ["touch", "to touch", "touches", "touched to"], "watch＋O＋原形：touch。"] },
      { n: "see／hear＋O＋V-ing（看到正在進行）", kw: ["shaking", "talking"], p: "感官動詞＋受詞＋<b>V-ing</b>＝看到／聽到動作<b>正在進行</b>（只看到一部分）：I <b>saw him walking</b> to school.",
        ex: [["Shen saw Kai shaking on the grass.", "沈師父看到凱倒在草地上發抖。", 1], ["Kai heard students talking about him in the hall.", "凱聽到學生們在走廊上談論他。", 1]],
        q: [["mc", "I heard someone ___ at the door.", ["knocking", "to knock", "knocked", "knocks"], "正在敲：hear＋O＋V-ing。"], ["mc", "We saw the kids ___ in the river when we passed.", ["swimming", "swum", "to swim", "swims"], "經過時看到正在游：swimming。"], ["fix", "I could feel my heart beaten fast.", 5, "beating", "正在跳：feel＋O＋V-ing。"]],
        r: ["mc", "She noticed a man ___ her.", ["following", "to follow", "followed", "follows"], "正在跟著：following。"] },
      { n: "see／hear＋O＋p.p.（受詞是被…的）", kw: ["called"], nogen: 1, p: "受詞是「<b>被</b>」做的，用 <b>p.p.</b>：I <b>heard my name called</b>.（我的名字被叫）、She <b>saw the door opened</b>.",
        ex: [["Kai heard his name called in the hall.", "凱聽到有人在走廊上叫他的名字。", 1], ["Lan saw the stone lifted by Kai.", "阿蘭看到石頭被凱舉了起來。", 1]],
        q: [["mc", "I heard my name ___.", ["called", "calling", "to call", "calls"], "名字被叫：called。"], ["mc", "He saw his bike ___ away.", ["taken", "take", "to take", "takes"], "腳踏車被牽走：taken。"], ["fix", "She heard the song singing by a child.", 4, "sung", "歌被唱：sung。"]],
        r: ["mc", "We watched the old house ___ down.", ["pulled", "pull", "to pull", "pulls"], "房子被拆：pulled。"] }] },
    { id: "g10b_despite", ic: "🛡️", name: "縱然訣", sub: "despite／in spite of＋名詞 vs although＋子句", forms: [
      { n: "despite／in spite of＋名詞／V-ing", kw: ["Despite", "despite"], p: "<b>despite</b>＝<b>in spite of</b>＝「儘管」，後面接<b>名詞或 V-ing</b>：<b>Despite</b> the pain, he kept going.（✗ despite of）",
        ex: [["Despite the pain, Kai kept listening to the stone.", "儘管很痛，凱還是繼續聽那顆石頭。", 1], ["He was famous despite being the weakest boy.", "儘管他是最弱的男孩，他還是很有名。", 1]],
        q: [["mc", "___ the rain, we went out.", ["Despite", "Although", "Because", "Despite of"], "後面是名詞：Despite。"], ["mc", "In spite ___ the cold, she wore a T-shirt.", ["of", "for", "to", "that"], "in spite of＋名詞。"], ["fix", "Despite of the noise, I slept well.", 1, "（拿掉 of）", "despite 後面直接接名詞，不加 of。"]],
        r: ["mc", "He passed ___ being sick.", ["despite", "because", "even", "although"], "後面是 V-ing：despite。"] },
      { n: "although／though＋句子 vs despite＋名詞", kw: ["Although", "Despite"], nogen: 1, p: "後面是<b>句子</b>（主詞＋動詞）→ <b>although／though</b>；後面是<b>名詞／V-ing</b> → <b>despite／in spite of</b>。⚠️ although 不跟 but 一起用。",
        ex: [["Although he was famous, Kai still felt weak.", "雖然很有名，凱還是覺得自己很弱。", 1], ["Despite his fame, Kai still felt weak.", "儘管很有名，凱還是覺得自己很弱。", 1]],
        q: [["mc", "___ it was late, he kept working.", ["Although", "Despite", "In spite of", "But"], "後面是句子：Although。"], ["mc", "She smiled ___ her pain.", ["despite", "although", "though", "but"], "後面是名詞：despite。"], ["fix", "Although it was cold, but we swam.", 4, "（拿掉 but）", "although 和 but 只能用一個。"]],
        r: ["mc", "___ he was tired, he helped me.", ["Although", "Despite", "In spite", "But"], "後面是句子：Although。"] }] },
    { id: "g10b_where", ic: "🏠", name: "處時訣", sub: "關係副詞 where／when", forms: [
      { n: "地方＋where＋S＋V", kw: ["where"], p: "先行詞是<b>地方</b>，後面子句完整（不缺主詞、受詞）→ 用 <b>where</b>（＝in／at which）：the kitchen <b>where</b> Bo cooked。",
        ex: [["This is the kitchen where Bo cooked for everyone.", "這就是阿波替大家煮飯的廚房。", 2], ["They flew to the village where the mountain people lived.", "他們飛到山民住的村子。", 2]],
        q: [["mc", "This is the house ___ I grew up.", ["where", "which", "when", "what"], "地方＋完整子句：where。"], ["mc", "Do you know a shop ___ I can buy stamps?", ["where", "which", "who", "when"], "地方＋完整子句：where。"], ["fix", "That is the park which we met.", 4, "where", "後面子句完整（we met），用 where。"]],
        r: ["mc", "The town ___ she lives is small.", ["where", "which", "when", "who"], "地方：where。"] },
      { n: "時間＋when＋S＋V", kw: ["when"], p: "先行詞是<b>時間</b>（day、year、moment）→ 用 <b>when</b>（＝on／in which）：the day <b>when</b> we met。",
        ex: [["Kai remembered the day when he first saw a sky ship.", "凱記得他第一次看到飛天船的那一天。", 2], ["Night was the time when the air became very cold.", "晚上是空氣變得很冷的時候。", 2]],
        q: [["mc", "I'll never forget the day ___ we met.", ["when", "where", "which", "what"], "時間＋完整子句：when。"], ["mc", "Summer is the season ___ we go swimming.", ["when", "where", "who", "what"], "時間：when。"], ["fix", "I remember the year where he was born.", 4, "when", "先行詞是時間：when。"]],
        r: ["mc", "That was the moment ___ I knew the truth.", ["when", "where", "who", "what"], "時間：when。"] },
      { n: "看情境：子句缺不缺東西？which vs where", kw: ["which", "where"], nogen: 1, p: "後面子句<b>缺受詞／主詞</b> → <b>which／that</b>；子句<b>完整</b> → <b>where／when</b>：the city <b>which</b> I love（love 缺受詞）／the city <b>where</b> I live（完整）。",
        ex: [["The ship which they took was long and made of wood.", "他們搭的船又長又是木頭做的。", 2], ["The ship where Bo cooked had a small kitchen.", "阿波煮飯的那艘船有個小廚房。", 2]],
        q: [["mc", "This is the city ___ I visited last year.", ["which", "where", "when", "who"], "visited 缺受詞：which。"], ["mc", "This is the city ___ I was born.", ["where", "which", "what", "who"], "I was born 完整：where。"], ["order", "This is the room where we sleep.", "地方＋where＋完整子句。"]],
        r: ["mc", "Is this the hotel ___ you told me about?", ["which", "where", "when", "what"], "about 缺受詞：which。"] }] },
    { id: "g10b_asas", ic: "⚖️", name: "等同訣", sub: "as＋原級＋as（一樣…）", forms: [
      { n: "as＋形容詞／副詞原級＋as", kw: ["as"], p: "「跟…一樣」：<b>as＋原級＋as</b>：Bo's food was <b>as good as</b> ever.、He runs <b>as fast as</b> me.",
        ex: [["The ship was as long as a big house.", "那艘船跟一棟大房子一樣長。", 2], ["The food tasted as bland as water.", "那些食物吃起來像水一樣淡。", 2]],
        q: [["mc", "My bag is as ___ as yours.", ["heavy", "heavier", "heaviest", "heavily"], "as＋原級＋as：heavy。"], ["mc", "He can run as ___ as a horse.", ["fast", "faster", "fastest", "more fast"], "as＋原級＋as：fast。"], ["fix", "She is as taller as her mother.", 3, "tall", "as…as 中間用原級。"]],
        r: ["mc", "This test was as ___ as the last one.", ["easy", "easier", "easiest", "more easy"], "as＋原級＋as：easy。"] },
      { n: "not as／so…as＝不如", kw: ["not", "as"], p: "否定：<b>not as／so＋原級＋as</b>＝「沒有…那麼…」：The air was <b>not as warm as</b> below.",
        ex: [["The air up there was not as warm as at home.", "上面的空氣沒有家裡那麼暖。", 2], ["Kai was not as strong as Lan.", "凱沒有阿蘭那麼強。", 2]],
        q: [["mc", "This movie is not ___ good as the book.", ["as", "more", "than", "very"], "not as…as。"], ["mc", "Tom is not so tall ___ his brother.", ["as", "than", "so", "that"], "not so…as。"], ["fix", "It is not as cold than yesterday.", 5, "as", "not as…as，不用 than。"]],
        r: ["mc", "My phone is not as ___ as yours.", ["new", "newer", "newest", "newly"], "as＋原級＋as：new。"] },
      { n: "as many／much＋名詞＋as", kw: ["many", "much"], nogen: 1, p: "比「數量」：可數 <b>as many＋複數名詞＋as</b>、不可數 <b>as much＋名詞＋as</b>：Bo cooked <b>as much food as</b> he could.",
        ex: [["Bo cooked as much food as he could.", "阿波盡可能煮了很多食物。", 2], ["The ship had as many workers as a small village.", "那艘船上的工人跟一個小村子一樣多。", 2]],
        q: [["mc", "I have as ___ books as you.", ["many", "much", "more", "lot"], "books 可數：as many。"], ["mc", "She drinks as ___ water as I do.", ["much", "many", "more", "few"], "water 不可數：as much。"], ["fix", "He has as much friends as me.", 3, "many", "friends 可數：as many。"]],
        r: ["mc", "Take as ___ apples as you want.", ["many", "much", "more", "lot"], "apples 可數：as many。"] }] },
    { id: "g10b_hadpp", ic: "⏪", name: "先過訣", sub: "過去完成式 had＋p.p.", forms: [
      { n: "had＋p.p.＝過去某時之前就已經…", kw: ["had"], p: "兩件過去的事，<b>比較早</b>發生的用 <b>had＋p.p.</b>：When they arrived, Ama <b>had</b> already <b>left</b>.（Ama 先走）",
        ex: [["Lan had had the same dream all her life.", "阿蘭一直以來都做著同一個夢。", 3], ["When Ama came, Hu had already fallen asleep.", "阿瑪來的時候，阿虎已經睡著了。", 3]],
        q: [["mc", "When I got to the station, the train ___.", ["had left", "has left", "leaves", "was leave"], "火車比我先走：had left。"], ["mc", "She ___ never seen snow before she went to Japan.", ["had", "has", "was", "did"], "去日本之前：had seen。"], ["fix", "He was hungry because he has not eaten all day.", 5, "had", "比過去更早：had not eaten。"]],
        r: ["mc", "By the time we came, the movie ___.", ["had started", "has started", "starts", "is starting"], "我們來之前就開始：had started。"] },
      { n: "看情境：先發生用 had p.p.，後發生用過去式", kw: ["had", "After"], nogen: 1, p: "<b>先</b>發生 → <b>had＋p.p.</b>；<b>後</b>發生 → <b>過去式</b>：After Kai <b>had learned</b> the song, he <b>sang</b> it to Tor.",
        ex: [["After Kai had learned the first song, he sang it to Tor.", "凱學會第一首歌之後，唱給托爾聽。", 3], ["Lan told Kai what she had seen in her dream.", "阿蘭告訴凱她在夢裡看到了什麼。", 3]],
        q: [["mc", "She ___ the letter right after she read it twice.", ["burned", "had burned", "has burned", "burns"], "後發生：過去式 burned。"], ["mc", "I knew him because we ___ before.", ["had met", "meet", "have met", "are meeting"], "先發生：had met。"], ["order", "He said that he had lost his key.", "先發生的用 had＋p.p.。"]],
        r: ["mc", "After he ___ dinner, he went to bed.", ["had eaten", "has eaten", "eats", "is eating"], "先發生：had eaten。"] }] },
    { id: "g10b_whether", ic: "❓", name: "或否訣", sub: "whether／if＝是否", forms: [
      { n: "whether／if＋S＋V＝是否", kw: ["whether", "if"], p: "「是否、要不要」：<b>whether／if＋S＋V</b>（間接問句，不倒裝）：I don't know <b>if</b> it's true.",
        ex: [["Kai didn't know whether he could learn the songs.", "凱不知道自己能不能學會那些歌。", 3], ["Lan asked if the dream would ever stop.", "阿蘭問那個夢會不會停下來。", 3]],
        q: [["mc", "I wonder ___ she will come.", ["if", "what", "that", "which"], "是否：if／whether。"], ["mc", "Ask him whether ___ hungry.", ["he is", "is he", "does he", "he does"], "whether＋S＋V，不倒裝。"], ["fix", "I'm not sure that he likes it or not.", 3, "whether", "「是否…或不」：whether。"]],
        r: ["mc", "Do you know ___ the shop is open?", ["if", "who", "what", "which"], "是否：if。"] },
      { n: "只能用 whether：句首、介系詞後、or not 緊跟、to＋原形", kw: ["Whether", "whether"], nogen: 1, p: "這些情況<b>只能用 whether</b>：放<b>句首</b>當主詞、<b>介系詞後面</b>（about whether）、<b>whether or not</b>、<b>whether to＋原形</b>。",
        ex: [["Whether the songs would help, nobody knew.", "這些歌到底有沒有用，沒有人知道。", 3], ["They talked about whether to stay in the village.", "他們討論要不要留在村子裡。", 3]],
        q: [["mc", "___ he comes or not doesn't matter.", ["Whether", "If", "That", "What"], "句首當主詞：Whether。"], ["mc", "We talked about ___ we should go.", ["whether", "if", "that", "what"], "介系詞後面：whether。"], ["fix", "I can't decide if to go.", 3, "whether", "whether to＋原形，不能用 if。"]],
        r: ["mc", "She hasn't decided ___ or not to join.", ["whether", "if", "that", "what"], "whether or not。"] }] },
    { id: "g10b_reduced", ic: "✂️", name: "簡附訣", sub: "名詞＋V-ing／p.p.（省略的形容詞子句）", forms: [
      { n: "名詞＋V-ing＝正在做…的（主動）", kw: ["standing", "sitting"], p: "<b>名詞＋V-ing</b>＝who／which＋be＋V-ing 的省略，表示<b>主動</b>：the man <b>standing</b> there（＝the man who is standing there）。",
        ex: [["The old man sitting under the tree was Shen.", "坐在樹下的老人就是沈師父。", 4], ["The students standing in the hall were silent.", "站在大廳裡的學生都很安靜。", 4]],
        q: [["mc", "The girl ___ by the window is my sister.", ["standing", "stood", "stands", "to stood"], "主動、正在站：standing。"], ["mc", "Who is the boy ___ to Lan?", ["talking", "talked", "talks", "to talked"], "主動、正在說話：talking。"], ["fix", "The dog sleep on the sofa is Dou Dou.", 2, "sleeping", "名詞＋V-ing：sleeping。"]],
        r: ["mc", "People ___ near the sea love fish.", ["living", "lived", "lives", "to lived"], "主動、住：living。"] },
      { n: "名詞＋p.p.＝被…的", kw: ["called", "written"], p: "<b>名詞＋p.p.</b>＝who／which＋be＋p.p. 的省略，表示<b>被動</b>：a letter <b>written</b> by Lu（被 Lu 寫的信）。",
        ex: [["Master Gu read a letter written by Lu.", "顧院長唸了一封 Lu 寫的信。", 4], ["The man called Master Gu almost never left his office.", "那位叫顧院長的人幾乎從不離開辦公室。", 4]],
        q: [["mc", "I have a book ___ in English.", ["written", "writing", "writes", "to writing"], "書被寫：written。"], ["mc", "The car ___ by my dad is old.", ["driven", "driving", "drives", "to drive"], "車被開：driven。"], ["fix", "This is a song singing by kids.", 4, "sung", "歌被唱：sung。"]],
        r: ["mc", "The window ___ last night is fixed now.", ["broken", "breaking", "breaks", "broke"], "窗戶被打破：broken。"] },
      { n: "看情境：主動 V-ing 還是被動 p.p.？", kw: ["holding", "held"], nogen: 1, p: "名詞<b>自己做</b> → <b>V-ing</b>；名詞<b>被</b>做 → <b>p.p.</b>：the man <b>holding</b> a letter／the letter <b>held</b> by the man。",
        ex: [["The man holding the letter looked worried.", "拿著信的那個人看起來很擔心。", 4], ["The letter held in his hand was from Lu.", "他手上拿的那封信是 Lu 寄來的。", 4]],
        q: [["mc", "The boy ___ the ball is Hu.", ["kicking", "kicked", "kicks", "to kicked"], "男孩自己踢：kicking。"], ["mc", "The ball ___ by Hu went over the wall.", ["kicked", "kicking", "kicks", "to kick"], "球被踢：kicked。"], ["order", "The cake made by Bo was great.", "名詞＋p.p.（被做）。"]],
        r: ["mc", "The dog ___ at the door wants food.", ["barking", "barked", "barks", "to barked"], "狗自己叫：barking。"] }] },
    { id: "g10b_trouble", ic: "🧗", name: "艱難訣", sub: "have difficulty／trouble＋V-ing", forms: [
      { n: "have difficulty／trouble (in)＋V-ing", kw: ["trouble", "difficulty"], p: "「做…有困難」：<b>have difficulty／trouble／a hard time (in)＋V-ing</b>（不接 to＋原形）：I <b>have trouble sleeping</b>.",
        ex: [["Kai had trouble sleeping that night.", "凱那晚很難睡著。", 4], ["Lan had difficulty listening to the rest.", "阿蘭很難聽下去。", 4]],
        q: [["mc", "I have trouble ___ up early.", ["getting", "to get", "get", "got"], "have trouble＋V-ing：getting。"], ["mc", "She had difficulty ___ the answer.", ["finding", "to find", "find", "found"], "have difficulty＋V-ing：finding。"], ["fix", "He has trouble remember names.", 3, "remembering", "have trouble＋V-ing。"]],
        r: ["mc", "We had a hard time ___ the bus.", ["catching", "to catch", "catch", "caught"], "have a hard time＋V-ing。"] },
      { n: "have trouble with＋名詞", kw: ["with"], nogen: 1, p: "後面是<b>名詞</b>時用 <b>with</b>：I <b>have trouble with</b> math.、She <b>had difficulty with</b> the song.",
        ex: [["Kai had trouble with the long songs.", "凱學那些長長的歌很吃力。", 4], ["Hu had trouble with his leg.", "阿虎的腿出了問題。", 4]],
        q: [["mc", "I have trouble ___ English grammar.", ["with", "to", "for", "at"], "後面是名詞：with。"], ["mc", "She had difficulty ___ the door.", ["opening", "with open", "to open", "opened"], "後面是動作：V-ing。"], ["fix", "He has trouble in his homework.", 3, "with", "後面是名詞：have trouble with。"]],
        r: ["mc", "Are you having trouble ___ your phone?", ["with", "to", "for", "of"], "後面是名詞：with。"] }] },
    { id: "g10b_allwhat", ic: "☝️", name: "唯一訣", sub: "All／What＋S＋do is (to)＋原形", forms: [
      { n: "All＋S＋have to do is (to)＋原形＝只要…就好", kw: ["All", "is"], p: "「你<b>只要</b>…就好」：<b>All (that)＋S＋do／have to do＋is (to)＋原形</b>（to 可省略）：<b>All you have to do is</b> wait.",
        ex: [["All you have to do is stay close to me.", "你只要待在我身邊就好。", 5], ["All Lan wanted to do was see her father's face.", "阿蘭只想看看她父親的臉。", 5]],
        q: [["mc", "All you have to do ___ press the button.", ["is", "are", "do", "be"], "All＋S＋do＋is：is。"], ["mc", "All I did was ___ the door.", ["close", "closed", "closing", "closes"], "is／was 後面接（to）原形：close。"], ["fix", "All you need to do are wait.", 5, "is", "All 在這裡當單數：is。"]],
        r: ["mc", "All he wants to do is ___.", ["sleep", "sleeps", "slept", "sleeping"], "is 後面接（to）原形：sleep。"] },
      { n: "What＋S＋V＋is／was＋…＝…的就是…", kw: ["What", "was"], p: "<b>What＋S＋V</b> 當主詞＝「…的東西」：<b>What I need is</b> time.；動作也可以：<b>What she did was (to) leave</b>.",
        ex: [["What Lan needed was a little time.", "阿蘭需要的就是一點時間。", 5], ["What Kai heard was her fast heartbeat.", "凱聽到的就是她快速的心跳聲。", 5]],
        q: [["mc", "___ I want is a cup of tea.", ["What", "That", "Which", "All what"], "…的東西：What。"], ["mc", "What she needs ___ more sleep.", ["is", "are", "do", "be"], "What 子句當主詞，單數：is。"], ["fix", "That I said was true.", 0, "What", "「我說的話」：What I said。"]],
        r: ["mc", "___ he did was run away.", ["What", "That", "Which", "Who"], "他做的事：What。"] }] },
    { id: "g10b_whichcl", ic: "🧺", name: "總括訣", sub: "逗號＋which 指前面整件事", forms: [
      { n: "…, which＋V＝而這件事…", kw: ["which"], p: "<b>, which</b> 也可以指<b>前面整句話的事情</b>，動詞用單數：Lan said she was going, <b>which</b> surprised everyone.",
        ex: [["Lan said she would go, which scared Shen.", "阿蘭說她要去，這讓沈師父很害怕。", 5], ["The parade had music and food, which made everyone happy.", "遊行有音樂和食物，這讓大家都很開心。", 5]],
        q: [["mc", "He passed the test, ___ made his mom happy.", ["which", "that", "what", "it"], "指前面整件事：, which。"], ["mc", "She was late again, which ___ the teacher angry.", ["made", "make", "were made", "making"], "which 指一件事，用單數過去式：made。"], ["fix", "It rained all day, that ruined our trip.", 4, "which", "逗號後不能用 that：which。"]],
        r: ["mc", "Bo cooked for everyone, ___ was very kind.", ["which", "that", "what", "who"], "指前面整件事：which。"] },
      { n: "看情境：, which 指一個東西還是整件事？", kw: ["which"], nogen: 1, p: "<b>, which</b> 可能指<b>前面一個名詞</b>，也可能指<b>整件事</b>，要看意思：I lost my key<b>, which</b> was new.（key）／I lost my key<b>, which</b> was bad.（弄丟這件事）。",
        ex: [["Kai saw the paper dragon, which moved like a real one.", "凱看到紙龍，牠動起來像真的一樣。", 5], ["Nobody tried to stop Lan, which worried Kai.", "沒人想阻止阿蘭，這讓凱很擔心。", 5]],
        q: [["mc", "I failed the test, ___ made me sad.", ["which", "that", "who", "what"], "指整件事：which。"], ["mc", "He bought a car, ___ is red.", ["which", "what", "who", "that it"], "指 car：which。"], ["order", "She smiled at me, which made me happy.", "逗號＋which 指前面整件事。"]],
        r: ["mc", "We won the game, ___ was a surprise.", ["which", "that", "what", "who"], "指整件事：which。"] }] },
    { id: "g10b_with", ic: "🎒", name: "伴隨訣", sub: "with＋O＋V-ing／p.p.／形容詞／介系詞片語", forms: [
      { n: "with＋O＋V-ing（主動）／p.p.（被動）", kw: ["with"], p: "<b>with＋受詞＋…</b>說明「一邊…的狀態」。受詞<b>自己做</b> → <b>V-ing</b>；受詞<b>被</b>做 → <b>p.p.</b>：<b>with</b> his heart <b>beating</b> fast／<b>with</b> his eyes <b>closed</b>。",
        ex: [["Jin stood there with his heart beating fast.", "阿金站在那裡，心跳得很快。", 6], ["Hu listened with his arms crossed.", "阿虎雙手交叉聽著。", 6]],
        q: [["mc", "He sat there with his eyes ___.", ["closed", "to close", "closing", "close"], "眼睛被閉上：closed。"], ["mc", "She walked in with her dog ___ behind her.", ["running", "run", "ran", "to run"], "狗自己跑：running。"], ["fix", "He fell asleep with the TV turning on.", 6, "turned", "電視被打開：turned on。"]],
        r: ["mc", "He ran out with his dog ___ after him.", ["running", "run", "ran", "to run"], "狗自己跑：running。"] },
      { n: "with＋O＋形容詞／介系詞片語", kw: ["with", "open", "in"], p: "<b>with＋受詞＋形容詞</b>：with the door <b>open</b>；<b>with＋受詞＋介系詞片語</b>：with a stick <b>in his hand</b>。",
        ex: [["Shen walked in with a stick in his hand.", "沈師父手拿拐杖走進來。", 6], ["Kai slept with the window open.", "凱開著窗戶睡覺。", 6]],
        q: [["mc", "She left with tears ___ her eyes.", ["in", "on", "at", "of"], "with＋O＋介系詞片語：in her eyes。"], ["mc", "Don't sleep with the light ___.", ["on", "in", "at", "of"], "with the light on。"], ["fix", "He spoke with his hands on his pockets.", 5, "in", "手插在口袋裡：in his pockets。"]],
        r: ["mc", "The boy came in with a cat ___ his arms.", ["in", "on", "at", "of"], "with＋O＋介系詞片語：in his arms。"] }] },
    { id: "g10b_other", ic: "🃏", name: "餘者訣", sub: "one／another／the other(s)／others", forms: [
      { n: "兩個：one…the other", kw: ["One", "the", "other"], p: "只有<b>兩個</b>：一個是 <b>one</b>，另一個是 <b>the other</b>：I have two birds. <b>One</b> is gray, and <b>the other</b> is white.",
        ex: [["Jin had two great birds. One was gray, and the other was white.", "阿金有兩隻大鳥，一隻是灰色，另一隻是白色。", 6], ["One of the twins smiled, but the other didn't.", "雙胞胎中一個笑了，另一個沒笑。", 6]],
        q: [["mc", "I have two pens. One is red, and ___ is blue.", ["the other", "another", "other", "others"], "兩個中的另一個：the other。"], ["mc", "She has two sons. One is a doctor, and the ___ is a teacher.", ["other", "another", "others", "one"], "the other。"], ["fix", "He has two cats. One is black, and another is white.", 8, "the other", "兩個中的另一個：the other。"]],
        r: ["mc", "There are two doors. One is open, and ___ is closed.", ["the other", "another", "other", "others"], "the other。"] },
      { n: "三個以上：another／the others／others", kw: ["another", "others"], nogen: 1, p: "<b>another</b>＝（很多中）再一個；<b>the others</b>＝<b>剩下的全部</b>；<b>others</b>＝（不特定的）其他一些：<b>Some</b> like it; <b>others</b> don't.",
        ex: [["One bird carried Kai, another carried Lan, and the others carried the rest.", "一隻鳥載凱，另一隻載阿蘭，其他的載剩下的人。", 6], ["Some students cried, while others kept quiet.", "有些學生哭了，其他人則保持安靜。", 6]],
        q: [["mc", "There's lots of cake left. Can I have ___ piece?", ["another", "the other", "others", "other"], "再一個：another。"], ["mc", "Three of the kids went home. ___ stayed at school.", ["The others", "Another", "Other", "The other"], "剩下的全部：The others。"], ["fix", "Some people like tea, and other like coffee.", 5, "others", "其他一些人：others。"]],
        r: ["mc", "This store has many shirts. I don't like this one. Show me ___.", ["another", "the other", "others", "other"], "再一件：another。"] }] },
    { id: "g10b_keep", ic: "📌", name: "保持訣", sub: "keep／leave／find＋O＋V-ing／p.p.／形容詞", forms: [
      { n: "keep／leave＋O＋形容詞／V-ing", kw: ["kept"], p: "<b>keep／leave＋受詞＋形容詞</b>＝讓…保持某狀態：<b>keep</b> the room <b>warm</b>；受詞<b>自己在做</b> → <b>V-ing</b>：<b>Don't keep</b> me <b>waiting</b>.",
        ex: [["Lu kept everyone waiting in the dark.", "Lu 讓大家在黑暗中一直等。", 7], ["The lights from the ships kept the garden bright.", "船上的燈讓花園一直很亮。", 7]],
        q: [["mc", "Please keep the door ___.", ["closed", "close", "closing", "to close"], "門被關著：closed。"], ["mc", "Sorry to keep you ___.", ["waiting", "wait", "waited", "to wait"], "你一直在等：waiting。"], ["fix", "Leave the window openly, please.", 3, "open,", "leave＋O＋形容詞：open。"]],
        r: ["mc", "The cold kept us ___ all night.", ["awake", "awaken", "awaking", "to wake"], "keep＋O＋形容詞：awake。"] },
      { n: "find＋O＋形容詞／V-ing／p.p.", kw: ["found"], p: "<b>find＋受詞＋…</b>＝發現／覺得某人或某物處在某種狀態：I <b>found</b> the book <b>interesting</b>.、She <b>found</b> him <b>sleeping</b>.、They <b>found</b> the door <b>locked</b>.",
        ex: [["Everyone found the voice calm and friendly.", "大家覺得那個聲音很冷靜友善。", 7], ["Kai found the message stone shining in his pocket.", "凱發現口袋裡的傳訊石在發光。", 7]],
        q: [["mc", "I found the movie very ___.", ["boring", "bored", "bore", "boringly"], "電影讓人覺得無聊：boring。"], ["mc", "We found the door ___.", ["locked", "locking", "lock", "to lock"], "門被鎖：locked。"], ["fix", "She found her son sleep on the sofa.", 4, "sleeping", "發現他正在睡：sleeping。"]],
        r: ["mc", "He found the shop ___ when he got there.", ["closed", "to close", "closing", "close"], "店被關：closed。"] }] },
    { id: "g10b_itthat", ic: "📢", name: "斷言訣", sub: "It is＋形容詞＋that＋S＋V", forms: [
      { n: "It is clear／true／strange＋that＋S＋V", kw: ["It", "that"], p: "that 子句太長，用 <b>It</b> 佔主詞位置：<b>It is clear that</b> Lu has a plan.（＝That Lu has a plan is clear.）常見形容詞：clear、true、strange、possible、lucky。",
        ex: [["It was clear that Lu had a plan.", "很明顯 Lu 有一個計畫。", 7], ["It is strange that every stone shines at once.", "每顆石頭同時發光，真奇怪。", 7]],
        q: [["mc", "___ is true that he lied.", ["It", "That", "This", "What"], "虛主詞：It。"], ["mc", "It is lucky ___ nobody was hurt.", ["that", "what", "which", "to"], "It is＋形容詞＋that＋S＋V。"], ["fix", "It is possible what she is right.", 3, "that", "It is＋形容詞＋that。"]],
        r: ["mc", "It is strange ___ he didn't call.", ["that", "what", "which", "for"], "It is＋形容詞＋that。"] },
      { n: "看情境：that＋句子 vs to＋原形", kw: ["that", "to"], nogen: 1, p: "後面是<b>完整句子</b> → <b>It is＋adj＋that＋S＋V</b>；後面只是<b>動作</b> → <b>It is＋adj＋(for 人)＋to＋原形</b>：It is clear <b>that he is tired</b>／It is hard <b>to sleep</b>.",
        ex: [["It is clear that we need to leave.", "很明顯我們得離開。", 7], ["It is not easy to trust a voice from a stone.", "要相信石頭傳來的聲音並不容易。", 7]],
        q: [["mc", "It is important ___ enough water.", ["to drink", "that drink", "drinking that", "drink"], "後面只是動作：to drink。"], ["mc", "It is clear ___ she is angry.", ["that", "to", "for", "what"], "後面是句子：that。"], ["order", "It is true that he won the game.", "It is＋形容詞＋that＋S＋V。"]],
        r: ["mc", "It is surprising ___ he passed.", ["that", "to", "for", "what"], "後面是句子：that。"] }] },
    { id: "g10b_ptcfront", ic: "🌀", name: "先行訣", sub: "分詞構句（放句首）：V-ing／p.p.…, S＋V", forms: [
      { n: "V-ing…, S＋V（主詞自己做）", kw: ["Looking", "Hearing"], p: "兩個句子主詞一樣時，前面那句可以省略主詞和連接詞，動詞改成 <b>V-ing</b>（主動）：When Kai heard the noise, he ran. → <b>Hearing</b> the noise, Kai ran.",
        ex: [["Looking up at Lu, Lan stood very still.", "阿蘭抬頭看著 Lu，一動也不動。", 8], ["Hearing the wall fall, the children started crying.", "聽到牆倒下的聲音，孩子們開始哭。", 8]],
        q: [["mc", "___ the news, she started to cry.", ["Hearing", "Heard", "Hear", "To hearing"], "她自己聽到：Hearing。"], ["mc", "___ home, I met an old friend.", ["Walking", "Walked", "Walk", "To walked"], "我自己走路：Walking。"], ["fix", "Open the box, he found a letter.", 0, "Opening", "主詞自己打開：Opening。"]],
        r: ["mc", "___ tired, Kai sat down.", ["Feeling", "Felt", "Feel", "To felt"], "凱自己覺得：Feeling。"] },
      { n: "p.p.…, S＋V（主詞是被…的）", kw: ["Shaken", "Left"], p: "主詞是「<b>被</b>」做的，用 <b>p.p.</b> 開頭：<b>Left</b> alone, the kids were scared.（孩子們被留下）、<b>Written</b> in English, the book is easy to read.",
        ex: [["Shaken by the news, the students didn't move.", "被消息嚇到，學生們都不敢動。", 8], ["Left alone in the dark, the kids held hands.", "被留在黑暗中，孩子們手牽著手。", 8]],
        q: [["mc", "___ in 1900, the house is very old.", ["Built", "Building", "Build", "To build"], "房子被蓋：Built。"], ["mc", "___ by his friends, he felt happy.", ["Loved", "Loving", "Love", "To love"], "他被愛：Loved。"], ["fix", "Writing in easy English, the book sells well.", 0, "Written", "書被寫：Written。"]],
        r: ["mc", "___ by the noise, the dog ran away.", ["Scared", "Scaring", "Scare", "To scare"], "狗被嚇到：Scared。"] },
      { n: "When／After／While＋V-ing, S＋V（保留連接詞）", kw: ["After", "While"], p: "要讓意思更清楚時，可以<b>保留連接詞</b>：<b>After finishing</b> dinner, we went out.、<b>While walking</b> home, I saw Kai.",
        ex: [["After hearing Lu's offer, nobody said anything.", "聽完 Lu 的提議後，沒有人說話。", 8], ["While waiting for the moon, Lan thought about her mother.", "等月亮升起時，阿蘭想起了她的母親。", 8]],
        q: [["mc", "After ___ his homework, he played games.", ["finishing", "finished", "finish", "to finish"], "After＋V-ing。"], ["mc", "While ___ TV, she fell asleep.", ["watching", "watched", "watch", "to watch"], "While＋V-ing。"], ["fix", "Before leave the house, turn off the lights.", 1, "leaving", "Before＋V-ing。"]],
        r: ["mc", "When ___ the street, be careful.", ["crossing", "crossed", "cross", "to cross"], "When＋V-ing。"] }] },
    { id: "g10b_upon", ic: "⚡", name: "一即訣", sub: "On／Upon＋V-ing＝一…就…", forms: [
      { n: "On／Upon＋V-ing, S＋V", kw: ["Upon", "On"], p: "「<b>一…就…</b>」：<b>On／Upon＋V-ing</b>（＝As soon as＋S＋V）：<b>Upon hearing</b> the news, she cried.",
        ex: [["Upon hearing Lu's voice, Lan closed her hands.", "一聽到 Lu 的聲音，阿蘭就握緊了拳頭。", 8], ["On seeing the fallen wall, the children screamed.", "一看到倒下的牆，孩子們就尖叫起來。", 8]],
        q: [["mc", "Upon ___ home, he called his mom.", ["arriving", "arrive", "arrived", "to arrive"], "Upon＋V-ing：arriving。"], ["mc", "___ seeing the dog, the cat ran away.", ["On", "For", "In", "At"], "一…就：On＋V-ing。"], ["fix", "On hear the bell, the kids ran out.", 1, "hearing", "On＋V-ing。"]],
        r: ["mc", "Upon ___ the letter, she smiled.", ["reading", "read", "reads", "to read"], "Upon＋V-ing：reading。"] },
      { n: "On／Upon＋V-ing ＝ As soon as＋S＋V", kw: ["As", "soon"], nogen: 1, p: "同一個意思也可以說 <b>As soon as＋S＋V</b>：<b>Upon seeing</b> me, he smiled. ＝ <b>As soon as</b> he saw me, he smiled.",
        ex: [["As soon as the platform went up, the ground shook.", "平台一升上去，地面就開始震動。", 8], ["Upon getting the offer, Lan looked at Shen.", "一聽到這個提議，阿蘭就看向沈師父。", 8]],
        q: [["mc", "As soon as he ___ me, he smiled.", ["saw", "seeing", "to see", "seen"], "As soon as＋S＋V（過去式）：saw。"], ["mc", "___ hearing the news, she called me.", ["Upon", "As soon as", "As soon", "Soon"], "介系詞＋V-ing：Upon。"], ["fix", "As soon as arriving, he went to bed.", 3, "he arrived,", "As soon as 後面接 S＋V：he arrived。"]],
        r: ["mc", "As soon as the bell ___, we ran out.", ["rang", "ringing", "to ring", "rung"], "As soon as＋S＋V：rang。"] }] },
    { id: "g10b_said", ic: "🗣️", name: "傳聞訣", sub: "It is said／believed that…＝S is said to…", forms: [
      { n: "It is said／believed／thought＋that＋S＋V", kw: ["It", "said", "that"], p: "「據說、大家相信」：<b>It is said／believed／thought that＋S＋V</b>：<b>It is said that</b> the ship is white inside.",
        ex: [["It is said that Lu's ship is all white inside.", "據說 Lu 的船裡面全是白色的。", 9], ["It was believed that Sela had died long ago.", "大家都以為賽拉很久以前就死了。", 9]],
        q: [["mc", "It is said ___ he is very rich.", ["that", "what", "which", "to"], "It is said that＋S＋V。"], ["mc", "It ___ believed that the house is haunted.", ["is", "has", "does", "was been"], "It is believed that。"], ["fix", "It is say that she can speak five languages.", 2, "said", "It is said（被動）。"]],
        r: ["mc", "It is thought ___ the fire started at night.", ["that", "what", "to", "which"], "It is thought that＋S＋V。"] },
      { n: "S＋is said／believed＋to＋原形", kw: ["is", "said", "to"], nogen: 1, p: "把 that 子句的主詞移到句首：<b>S＋is said to＋原形</b>：It is said that he is rich. → <b>He is said to be</b> rich.",
        ex: [["Lu is said to be the smartest man in the High Land.", "據說 Lu 是高地最聰明的人。", 9], ["The image is believed to talk like Sela.", "大家相信那個影像說話就像賽拉。", 9]],
        q: [["mc", "He is said ___ very rich.", ["to be", "being", "be", "that is"], "S is said to＋原形：to be。"], ["mc", "The lake is believed ___ deep.", ["to be", "is", "being", "be"], "S is believed to＋原形。"], ["fix", "She is said be kind.", 3, "to be", "S is said to＋原形：to be。"]],
        r: ["mc", "This tree is thought ___ 500 years old.", ["to be", "be", "being", "that"], "S is thought to＋原形。"] }] },
    { id: "g10b_nomatter", ic: "🌊", name: "無論訣", sub: "no matter who／what／how…＝無論", forms: [
      { n: "no matter who／what／where＋S＋V", kw: ["matter", "what"], p: "「<b>無論</b>…」：<b>no matter who／what／where／when＋S＋V</b>：<b>No matter what</b> you say, I won't go.（＝Whatever you say…）",
        ex: [["No matter what Lu said, Lan didn't trust him.", "不管 Lu 說什麼，阿蘭都不相信他。", 9], ["No matter where she went, the image followed her.", "不管她走到哪裡，那個影像都跟著她。", 9]],
        q: [["mc", "No matter ___ you do, don't give up.", ["what", "that", "which", "it"], "無論做什麼：no matter what。"], ["mc", "No matter ___ you go, I'll find you.", ["where", "what", "who", "which"], "無論去哪裡：no matter where。"], ["fix", "No matter what he say, I believe you.", 4, "says,", "he 是第三人稱單數：says。"]],
        r: ["mc", "No matter ___ calls, don't open the door.", ["who", "where", "what", "how"], "無論是誰：no matter who。"] },
      { n: "no matter how＋形容詞／副詞＋S＋V", kw: ["how", "hard"], nogen: 1, p: "「無論多麼…」：<b>no matter how＋形容詞／副詞＋S＋V</b>：<b>No matter how hard</b> he tried, he couldn't open it.（形容詞要緊跟在 how 後面）",
        ex: [["No matter how hard Lu tried, the image said only one thing.", "不管 Lu 多努力，那個影像只會說一句話。", 9], ["No matter how kind he looked, Lan felt sick.", "不管他看起來多和善，阿蘭都覺得想吐。", 9]],
        q: [["mc", "No matter how ___ you are, you must eat.", ["busy", "busily", "business", "busier than"], "no matter how＋形容詞：busy。"], ["mc", "No matter ___ hard it is, I'll finish it.", ["how", "what", "who", "which"], "無論多難：no matter how。"], ["fix", "No matter how hardly you try, you can't open it.", 3, "hard", "no matter how＋副詞：hard（hardly 是「幾乎不」）。"]],
        r: ["mc", "No matter how ___ he runs, he can't catch the bus.", ["fast", "faster than", "fastest", "speed"], "no matter how＋副詞：fast。"] }] },
    // ===== 高二上（龍騰 B3）：2026-12-21 使用者「直接把高中文法補完」；每課 Sentence Pattern＋Language in Use；例句取材字訣少年龍騰版第 25–35 章 =====
    { id: "g11a_findit", ic: "🔎", name: "斷定訣", sub: "find／consider／think＋it＋形容詞＋to＋原形", forms: [
      { n: "find／think／consider＋it＋形容詞＋to＋原形", kw: ["found", "it", "to"], p: "真正的受詞（to＋原形）太長，先用 <b>it</b> 佔受詞位置：Kai <b>found it hard to</b> climb.（＝覺得爬很難）。常見動詞：find、think、consider、make。",
        ex: [["Kai found it hard to climb nine thousand steps.", "凱覺得爬九千階很難。", 1], ["Nana thought it strange to see towers made of glass.", "娜娜覺得看到玻璃做的塔很奇怪。", 1]],
        q: [["mc", "I find ___ difficult to sleep on planes.", ["it", "that", "this", "its"], "虛受詞：it。"], ["mc", "She thinks it important ___ every day.", ["to exercise", "exercise", "exercised", "exercises"], "it＋形容詞＋to＋原形。"], ["fix", "We found that easy to use the new phone.", 2, "it", "虛受詞要用 it。"]],
        r: ["mc", "He considered ___ his duty to help.", ["it", "its", "that", "what"], "虛受詞：it。"] },
      { n: "make＋it＋形容詞＋for 人＋to＋原形", kw: ["made", "it", "for"], p: "<b>make it＋形容詞＋(for 人)＋to＋原形</b>＝讓（某人）做…變得…：The letter <b>made it possible for</b> Kai <b>to</b> enter.",
        ex: [["The letter made it possible for Kai to enter.", "那封信讓凱能夠進去。", 1], ["The rule made it hard for his friends to stay.", "那條規定讓他的朋友很難留下來。", 1]],
        q: [["mc", "The rain made ___ hard to see the road.", ["it", "that", "its", "this"], "make it＋形容詞＋to。"], ["mc", "The map made it easy ___ us to find the way.", ["for", "of", "to", "with"], "for＋人＋to＋原形。"], ["fix", "His help made it possible for me finish.", 7, "to finish.", "for 人＋to＋原形。"]],
        r: ["mc", "The noise made it impossible ___.", ["to sleep", "sleep", "sleeping", "slept"], "make it＋形容詞＋to＋原形。"] }] },
    { id: "g11a_seems", ic: "🌫️", name: "似乎訣", sub: "It seems that…＝S seems to…", forms: [
      { n: "It seems／appears that＋S＋V", kw: ["It", "seems", "that"], p: "「看起來、似乎」：<b>It seems (that)＋S＋V</b>，也可以用 <b>appears</b>：<b>It seems that</b> the woman doesn't like us.",
        ex: [["It seems that the woman doesn't like Kai's friends.", "那個女人似乎不喜歡凱的朋友。", 1], ["It seemed that the towers touched the stars.", "那些塔看起來好像碰到了星星。", 1]],
        q: [["mc", "___ seems that he is busy.", ["It", "He", "This", "That"], "It seems that＋S＋V。"], ["mc", "It ___ that nobody is home.", ["seems", "seem", "is seem", "seeming"], "It 是單數：seems。"], ["fix", "It is seems that she knows the answer.", 1, "（拿掉 is）", "It seems that，不加 is。"]],
        r: ["mc", "It appears ___ the bridge is safe.", ["that", "what", "which", "to"], "It appears that＋S＋V。"] },
      { n: "S＋seems＋to＋原形（主詞往前移）", kw: ["seems", "seemed", "to"], p: "把 that 子句的主詞移到前面：It seems that he is tired. → <b>He seems to be</b> tired.（seem 後面接 to＋原形）",
        ex: [["The woman seemed to smile, but her eyes didn't.", "那個女人好像在笑，但她的眼睛沒有笑。", 1], ["Dou Dou seems to be tired after the long climb.", "爬了那麼久，豆豆好像累了。", 1]],
        q: [["mc", "She seems ___ happy today.", ["to be", "being", "be", "is"], "seem＋to＋原形：to be。"], ["mc", "It seems that he knows her. ＝ He seems ___ her.", ["to know", "knowing", "know", "knows"], "S seems to＋原形。"], ["fix", "They seem knowing the way.", 2, "to know", "seem＋to＋原形。"]],
        r: ["mc", "The dog seems ___ hungry.", ["to be", "being", "be", "been"], "seem＋to be。"] }] },
    { id: "g11a_until", ic: "⏳", name: "直到訣", sub: "not…until…（直到…才…）", forms: [
      { n: "S＋not＋V＋until＋時間／子句", kw: ["until", "didn't"], p: "「<b>直到…才…</b>」：<b>not＋V＋until</b>：Sora <b>didn't</b> look up <b>until</b> Kai spoke.（直到凱開口，Sora 才抬頭）",
        ex: [["Sora didn't look up until Kai spoke.", "直到凱開口，Sora 才抬起頭。", 2], ["Kai didn't understand the wind until he listened to it.", "直到凱聽了風的聲音，他才懂了風。", 2]],
        q: [["mc", "I didn't go to bed ___ midnight.", ["until", "for", "by", "since"], "直到…才：not…until。"], ["mc", "She ___ know the truth until last week.", ["didn't", "doesn't", "hasn't", "wasn't"], "過去的事：didn't know…until。"], ["fix", "He didn't come home since ten o'clock.", 4, "until", "直到十點才回家：didn't…until。"]],
        r: ["mc", "We didn't leave ___ the rain stopped.", ["until", "by", "for", "during"], "not…until。"] },
      { n: "看情境：until（一直到）vs not…until（直到…才）", kw: ["until"], nogen: 1, p: "<b>until</b> 用在持續的動作＝「一直…到」：I waited <b>until</b> ten.；<b>not…until</b>＝「直到…才」：I <b>didn't</b> leave <b>until</b> ten.",
        ex: [["Sora worked on the numbers until midnight.", "Sora 一直算數字算到半夜。", 2], ["Sora didn't agree until he heard Kai's idea.", "直到聽了凱的想法，Sora 才同意。", 2]],
        q: [["mc", "I waited for you ___ six o'clock.", ["until", "by", "since", "during"], "一直等到六點：until。"], ["mc", "He didn't call me ___ he got home.", ["until", "by", "since", "while"], "直到回家才打：not…until。"], ["order", "She didn't sleep until her mom came home.", "not＋V＋until＋子句。"]],
        r: ["mc", "Let's stay here ___ the rain stops.", ["until", "by", "since", "for"], "一直待到雨停：until。"] }] },
    { id: "g11a_thatof", ic: "🪞", name: "代稱訣", sub: "that of／those of（避免重複名詞）", forms: [
      { n: "that of＋名詞（代替單數／不可數名詞）", kw: ["that", "of"], p: "比較時為了不重複前面的名詞，<b>單數或不可數</b>用 <b>that of</b>：The wind here is stronger than <b>that of</b> the land.（that＝the wind）",
        ex: [["The wind on the cloud is stronger than that of the land.", "雲上的風比地面上的風強。", 2], ["Sora's design was more beautiful than that of any other student.", "Sora 的設計比其他任何學生的都漂亮。", 2]],
        q: [["mc", "The weather here is better than ___ of Taipei.", ["that", "those", "it", "this"], "weather 不可數：that of。"], ["mc", "His voice is like ___ of his father.", ["that", "those", "it", "them"], "voice 單數：that of。"], ["fix", "The price of this bag is higher than those of the red one.", 8, "that", "price 單數：that of。"]],
        r: ["mc", "The population of Tokyo is larger than ___ of Taipei.", ["that", "those", "it", "this"], "population 單數：that of。"] },
      { n: "those of＋名詞（代替複數名詞）", kw: ["those", "of"], p: "前面的名詞是<b>複數</b>，就用 <b>those of</b>：Kai's ideas were different from <b>those of</b> the other students.（those＝the ideas）",
        ex: [["Kai's ideas were different from those of the other students.", "凱的想法跟其他學生的不一樣。", 2], ["The towers of the Academy were taller than those of the capital.", "學院的塔比首都的塔還高。", 2]],
        q: [["mc", "Her eyes are like ___ of a cat.", ["those", "that", "it", "this"], "eyes 複數：those of。"], ["mc", "The houses here are bigger than ___ in the city.", ["those", "that", "it", "this"], "houses 複數：those。"], ["fix", "His grades are better than that of his brother.", 5, "those", "grades 複數：those of。"]],
        r: ["mc", "The rules of this game are easier than ___ of chess.", ["those", "that", "it", "this"], "rules 複數：those of。"] }] },
    { id: "g11a_notonly", ic: "➕", name: "並舉訣", sub: "not only A but (also) B", forms: [
      { n: "not only A but (also) B（A 和 B 詞性要對稱）", kw: ["not", "only", "but"], p: "「<b>不但…而且…</b>」：<b>not only A but (also) B</b>，A、B 的詞性要一樣（名詞對名詞、動詞對動詞）：Kai was <b>not only</b> tired <b>but also</b> hungry.",
        ex: [["The Dean was not only powerful but also clever.", "院長不但有權力，而且很聰明。", 3], ["Kai not only lost his place but also lost his friends' help.", "凱不但失去了位子，還失去了朋友的幫助。", 3]],
        q: [["mc", "She is not only smart ___ kind.", ["but also", "and also", "or also", "so also"], "not only…but also。"], ["mc", "He not only sings but also ___.", ["dances", "dancing", "to dance", "danced to"], "對稱：sings／dances。"], ["fix", "She speaks not only English but also speaking French.", 7, "（拿掉 speaking）", "A、B 要對稱：not only English but also French。"]],
        r: ["mc", "This bag is not only cheap ___ strong.", ["but also", "and also", "or", "so"], "not only…but also。"] },
      { n: "not only A but also B 當主詞：動詞跟 B", kw: ["only", "also"], nogen: 1, p: "<b>not only A but also B</b> 當主詞時，動詞跟<b>靠近的 B</b> 一致：Not only Kai but also his friends <b>were</b> there.",
        ex: [["Not only Kai but also his friends were in danger.", "不只凱，他的朋友們也有危險。", 3], ["Not only the students but also the Dean was at the hearing.", "不只學生，院長也出席了聽證會。", 3]],
        q: [["mc", "Not only my parents but also my sister ___ coming.", ["is", "are", "were", "be"], "動詞跟 my sister：is。"], ["mc", "Not only he but also his friends ___ the game.", ["love", "loves", "is loving", "has loved"], "動詞跟 friends：love。"], ["order", "Not only Tom but also his sisters are here.", "動詞跟靠近的主詞。"]],
        r: ["mc", "Not only the teacher but also the students ___ happy.", ["were", "was", "is", "has"], "動詞跟 students：were。"] }] },
    { id: "g11a_bytime", ic: "🕰️", name: "屆時訣", sub: "by the time＋子句（搭配完成式）", forms: [
      { n: "By the time＋過去式, S＋had＋p.p.", kw: ["By", "time", "had"], p: "「<b>等到…的時候，已經…</b>」：<b>By the time＋S＋過去式</b>，主要子句用 <b>had＋p.p.</b>：<b>By the time</b> Kai spoke, the Dean <b>had</b> already <b>decided</b>.",
        ex: [["By the time Kai spoke, the Dean had already decided.", "等到凱開口時，院長早就決定了。", 3], ["By the time the doctor came, the girl had fallen.", "等到醫生來時，女孩已經倒下了。", 3]],
        q: [["mc", "By the time we arrived, the show ___.", ["had started", "has started", "starts", "will start"], "過去的過去：had started。"], ["mc", "By the time she ___ home, her kids had eaten.", ["got", "gets", "has got", "will get"], "By the time＋過去式：got。"], ["fix", "By the time I woke up, he has left.", 7, "had", "by the time＋過去式 → had＋p.p.。"]],
        r: ["mc", "By the time the police came, the thief ___.", ["had run away", "has run away", "runs away", "will run away"], "had＋p.p.。"] },
      { n: "By the time＋現在式, S＋will have＋p.p.", kw: ["will", "have"], nogen: 1, p: "說<b>未來</b>：<b>By the time＋S＋現在式</b>（不用 will），主要子句用 <b>will have＋p.p.</b>：<b>By the time</b> you come back, I <b>will have finished</b>.",
        ex: [["By the time the guards come, Kai will have left.", "等守衛來的時候，凱已經離開了。", 3], ["By the time you read this, I will have gone underneath.", "等你讀到這封信時，我已經到下面去了。", 3]],
        q: [["mc", "By the time you come back, I ___ the work.", ["will have finished", "had finished", "finish", "have finished"], "未來：will have finished。"], ["mc", "By the time he ___ here, we will have left.", ["gets", "will get", "got", "has got"], "By the time 子句用現在式：gets。"], ["fix", "By the time they will arrive, we will have eaten.", 4, "（拿掉 will）", "by the time 子句用現在式，不用 will：they arrive。"]],
        r: ["mc", "By the time you wake up, I ___ for school.", ["will have left", "had left", "leave", "left"], "will have＋p.p.。"] }] },
    { id: "g11a_saidto", ic: "📜", name: "傳言訣", sub: "be thought／said to＋原形／to have＋p.p.", forms: [
      { n: "S＋be said／thought＋to＋原形（同時）", kw: ["said", "to"], p: "「據說、大家認為」（說的時候<b>同時</b>如此）：<b>S＋be said／thought＋to＋原形</b>：The Seed <b>is said to be</b> a thousand years old.",
        ex: [["The Star Seed is said to be the heart of the Academy.", "據說星種是學院的心臟。", 4], ["Sora is thought to be the best student.", "大家認為 Sora 是最好的學生。", 4]],
        q: [["mc", "He is said ___ very rich.", ["to be", "be", "being", "that is"], "be said＋to＋原形：to be。"], ["mc", "The lake ___ thought to be very deep.", ["is", "has", "does", "being"], "被動：is thought。"], ["fix", "She is thought being the best singer.", 3, "to be", "be thought＋to＋原形。"]],
        r: ["mc", "This house is believed ___ haunted.", ["to be", "be", "being", "is"], "be believed to be。"] },
      { n: "S＋be said／thought＋to have＋p.p.（更早發生）", kw: ["to", "have"], nogen: 1, p: "說的是<b>更早以前</b>的事：<b>to have＋p.p.</b>：The Seed <b>is said to have been found</b> a thousand years ago.（＝It is said that it was found…）",
        ex: [["The Seed is said to have been found a thousand years ago.", "據說星種是一千年前被發現的。", 4], ["Sora's father is thought to have cut the rope.", "大家認為是 Sora 的父親割斷了繩子。", 4]],
        q: [["mc", "He is said ___ in Japan when he was young.", ["to have lived", "to live", "living", "lived"], "年輕時（更早）：to have lived。"], ["mc", "The castle is thought ___ 500 years ago.", ["to have been built", "to be built", "being built", "to build"], "更早、被蓋：to have been built。"], ["order", "She is said to have won the prize.", "更早發生：to have＋p.p.。"]],
        r: ["mc", "The man is believed ___ the money last year.", ["to have stolen", "to steal", "stealing", "stolen"], "去年（更早）：to have stolen。"] }] },
    { id: "g11a_rather", ic: "🤲", name: "寧可訣", sub: "would rather A than B（寧願…也不…）", forms: [
      { n: "would rather＋原形＋than＋原形", kw: ["rather", "than"], p: "「<b>寧願 A 也不要 B</b>」：<b>would rather＋原形＋than＋原形</b>（兩邊都是原形）：I <b>would rather</b> walk <b>than</b> take the bus.",
        ex: [["Kai would rather stay with his friends than enter alone.", "凱寧願跟朋友在一起，也不要一個人進去。", 4], ["Hu would rather fight than wait.", "阿虎寧願打一場，也不要乾等。", 4]],
        q: [["mc", "I would rather ___ at home than go out.", ["stay", "staying", "to stay", "stayed"], "would rather＋原形：stay。"], ["mc", "She would rather walk ___ take a taxi.", ["than", "to", "and", "or"], "would rather A than B。"], ["fix", "I'd rather to sleep than watch TV.", 2, "（拿掉 to）", "would rather＋原形，不加 to。"]],
        r: ["mc", "He would rather die ___ give up.", ["than", "to", "and", "but"], "would rather A than B。"] },
      { n: "would rather not＋原形", kw: ["rather", "not"], p: "否定：<b>would rather not＋原形</b>＝寧願不要…：I'<b>d rather not</b> talk about it.（not 放在 rather 後面）",
        ex: [["Sora would rather not talk about his father.", "Sora 寧願不談他的父親。", 4], ["I'd rather not go underneath.", "我寧願不要去下面。", 4]],
        q: [["mc", "I'd rather ___ tell him.", ["not", "don't", "not to", "no"], "would rather not＋原形。"], ["mc", "She would rather not ___ alone.", ["go", "going", "to go", "goes"], "would rather not＋原形：go。"], ["fix", "I would rather don't eat now.", 3, "not", "would rather not＋原形。"]],
        r: ["mc", "We'd rather ___ wait here.", ["not", "don't", "no", "not to"], "would rather not。"] }] },
    { id: "g11a_seenV", ic: "👁️‍🗨️", name: "被見訣", sub: "be seen／heard＋V-ing／to＋原形（感官動詞被動）", forms: [
      { n: "be seen／heard＋to＋原形（主動的原形要加 to）", kw: ["seen", "to"], p: "感官動詞改成被動時，主動句的<b>原形</b>要變成 <b>to＋原形</b>：They saw her <b>enter</b>. → She <b>was seen to enter</b>.",
        ex: [["Rue was seen to enter the Dean's office.", "有人看到露走進院長的辦公室。", 5], ["The Dean was heard to laugh behind the door.", "有人聽到院長在門後笑。", 5]],
        q: [["mc", "He was seen ___ the house.", ["to leave", "leave", "left", "leaves"], "被動要加 to：to leave。"], ["mc", "She was heard ___ a song.", ["to sing", "sing", "sang", "sings"], "被動：to sing。"], ["fix", "The boy was seen take the money.", 4, "to take", "感官動詞被動：to＋原形。"]],
        r: ["mc", "The thief was seen ___ over the wall.", ["to climb", "climb", "climbs", "climbed"], "被動：to climb。"] },
      { n: "be seen／heard＋V-ing（正在做）", kw: ["seen", "talking"], p: "看到的是<b>正在進行</b>的動作，被動時 V-ing 不變：They saw him <b>talking</b>. → He <b>was seen talking</b> to Rue.",
        ex: [["Kai was seen talking to Rue at the festival.", "有人看到凱在祭典上跟露說話。", 5], ["The guards were heard walking in the hall.", "有人聽到守衛在走廊上走動。", 5]],
        q: [["mc", "She was seen ___ in the park.", ["running", "run", "ran", "runs"], "正在跑：running。"], ["mc", "The kids were heard ___ loudly.", ["laughing", "laugh", "laughed", "laughs"], "正在笑：laughing。"], ["fix", "He was seen walked home.", 3, "walking", "正在走：walking。"]],
        r: ["mc", "Two men were seen ___ near the bank.", ["standing", "stand", "stood", "stands"], "正在站：standing。"] }] },
    { id: "g11a_nowithout", ic: "🔁", name: "必然訣", sub: "never／no…without＋V-ing（每…必…）", forms: [
      { n: "never＋V＋without＋V-ing＝每…就一定…", kw: ["never", "without"], p: "雙重否定＝肯定：<b>never A without B-ing</b>＝每次 A 就一定 B：They <b>never</b> meet <b>without</b> laughing.（每次見面都會笑）",
        ex: [["Bo never saw Kai without hugging him.", "阿波每次看到凱都會抱他。", 5], ["Pell never passed the kitchen without eating some bread.", "裴爾每次經過廚房都會吃點麵包。", 5]],
        q: [["mc", "He never goes out without ___ his phone.", ["taking", "take", "to take", "took"], "without＋V-ing：taking。"], ["mc", "They never meet ___ fighting.", ["without", "and", "with", "or"], "never…without＋V-ing。"], ["fix", "She never reads without take notes.", 4, "taking", "without＋V-ing。"]],
        r: ["mc", "I never hear this song without ___ of you.", ["thinking", "think", "to think", "thought"], "without＋V-ing：thinking。"] },
      { n: "There is no…without…／No…without…", kw: ["No", "without"], nogen: 1, p: "名詞版：<b>There is no A without B</b>＝沒有 B 就沒有 A：<b>No</b> pain, no gain.、There is <b>no</b> smoke <b>without</b> fire.（無風不起浪）",
        ex: [["There is no festival without masks in the Academy.", "學院裡的節慶一定有面具。", 5], ["No one left without saying goodbye to Rue.", "每個人離開前都跟露道別。", 5]],
        q: [["mc", "There is no smoke ___ fire.", ["without", "with", "and", "or"], "There is no A without B。"], ["mc", "No day passes without ___ from him.", ["hearing", "hear", "to hear", "heard"], "without＋V-ing：每天都有他的消息。"], ["order", "There is no rose without a thorn.", "There is no A without B。"]],
        r: ["mc", "No one can succeed ___ working hard.", ["without", "with", "by", "for"], "No…without。"] }] },
    { id: "g11a_wasntuntil", ic: "🌅", name: "遲至訣", sub: "It was not until…that…（直到…才…）", forms: [
      { n: "It was not until＋時間／子句＋that＋S＋V", kw: ["It", "until", "that"], p: "強調「<b>直到…才…</b>」：<b>It was not until＋時間／子句＋that＋S＋過去式</b>（that 後面用肯定）：<b>It was not until</b> midnight <b>that</b> Kai used the stone.",
        ex: [["It was not until that night that Kai used Lan's stone.", "直到那天晚上，凱才用了阿蘭的石頭。", 6], ["It was not until Lan spoke that Kai felt warm.", "直到阿蘭開口，凱才覺得溫暖。", 6]],
        q: [["mc", "It was not until ten ___ he came home.", ["that", "when", "which", "then"], "It was not until…that。"], ["mc", "It was not until I saw her ___ I believed it.", ["that", "then", "so", "which"], "It was not until…that。"], ["fix", "It was not until ten when he came home.", 5, "that", "It was not until…that（不用 when）。"]],
        r: ["mc", "It was not until he lost his job ___ he worked hard.", ["that", "then", "when", "so"], "It was not until…that。"] },
      { n: "not…until 改寫成 It was not until…that", kw: ["didn't", "until"], nogen: 1, p: "改寫：He <b>didn't</b> sleep <b>until</b> two. → <b>It was not until</b> two <b>that</b> he slept.（否定的 didn't 移到 It was not，後面改成肯定的過去式）",
        ex: [["Kai didn't use the stone until that night.", "凱直到那天晚上才用那顆石頭。", 6], ["It was not until that night that Kai used the stone.", "直到那天晚上，凱才用了那顆石頭。", 6]],
        q: [["mc", "She didn't come until noon. ＝ It was not until noon that she ___.", ["came", "didn't come", "comes", "come"], "that 後面用肯定過去式：came。"], ["mc", "It was not until 2020 that I ___ Tom.", ["met", "didn't meet", "meet", "meets"], "肯定過去式：met。"], ["order", "It was not until dark that we went home.", "It was not until＋時間＋that＋S＋V。"]],
        r: ["mc", "It ___ not until Monday that the news came.", ["was", "is", "did", "does"], "過去的事：It was not until。"] }] },
    { id: "g11a_neither", ic: "🔀", name: "兩否訣", sub: "either…or／neither…nor", forms: [
      { n: "either A or B（二選一）／neither A nor B（兩者都不）", kw: ["Either", "neither", "nor"], p: "<b>either A or B</b>＝不是 A 就是 B；<b>neither A nor B</b>＝A 和 B 都不（本身就是否定，不再加 not）。",
        ex: [["Either Kai goes to the cliff, or Hong wins.", "要不是凱去懸崖，就是洪院長贏了。", 6], ["Kai had neither a map nor a guide.", "凱既沒有地圖，也沒有嚮導。", 6]],
        q: [["mc", "You can have either tea ___ coffee.", ["or", "nor", "and", "but"], "either…or。"], ["mc", "She likes neither cats ___ dogs.", ["nor", "or", "and", "but"], "neither…nor。"], ["fix", "He likes neither fish or meat.", 4, "nor", "neither 要配 nor。"]],
        r: ["mc", "We can go either today ___ tomorrow.", ["or", "nor", "and", "but"], "either…or。"] },
      { n: "當主詞：動詞跟靠近的那一個", kw: ["Neither", "nor"], nogen: 1, p: "<b>either A or B／neither A nor B</b> 當主詞時，動詞跟<b>靠近的 B</b>：Neither the guards nor <b>the Dean was</b> there.",
        ex: [["Neither the guards nor the Dean was at the cliff.", "守衛和院長都不在懸崖那裡。", 6], ["Either Lan or her friends were going to help.", "不是阿蘭就是她的朋友會來幫忙。", 6]],
        q: [["mc", "Either you or he ___ wrong.", ["is", "are", "am", "were"], "動詞跟 he：is。"], ["mc", "Neither my brother nor my parents ___ at home.", ["are", "is", "was", "has"], "動詞跟 parents：are。"], ["order", "Neither Tom nor his friends were late.", "動詞跟靠近的主詞。"]],
        r: ["mc", "Neither the students nor the teacher ___ the answer.", ["knows", "know", "are knowing", "have known"], "動詞跟 teacher：knows。"] }] },
    { id: "g11a_factthat", ic: "📰", name: "同位訣", sub: "同位語 the fact／news／idea＋that＋S＋V", forms: [
      { n: "the fact／news／idea＋that＋完整句子", kw: ["fact", "that"], p: "<b>the fact／news／idea／belief＋that＋S＋V</b>：that 子句說明那個名詞的<b>內容</b>，子句<b>完整</b>：<b>The fact that</b> Sora could read faces surprised Kai.",
        ex: [["The fact that Sora studied psychology surprised Kai.", "Sora 讀心理學這件事讓凱很驚訝。", 7], ["Kai liked the idea that a body can't lie.", "凱很喜歡「身體不會說謊」這個想法。", 7]],
        q: [["mc", "The news ___ he won made us happy.", ["that", "what", "which", "who"], "說明 news 的內容：that。"], ["mc", "I agree with the idea ___ we should save water.", ["that", "what", "which", "of"], "同位語：that。"], ["fix", "The fact what he lied made her sad.", 2, "that", "同位語用 that。"]],
        r: ["mc", "There is no proof ___ he took the money.", ["that", "what", "which", "who"], "說明 proof 的內容：that。"] },
      { n: "看情境：同位語 that（完整）vs 形容詞子句 that／which（缺東西）", kw: ["that", "which"], nogen: 1, p: "that 後面子句<b>完整</b> → 同位語（說內容，不能換 which）；子句<b>缺主詞／受詞</b> → 形容詞子句（可換 which）：the news <b>that</b> he won（完整）／the news <b>which</b> he told me（told 缺受詞）。",
        ex: [["The news that the Dean lied spread fast.", "院長說謊的消息很快就傳開了。", 7], ["The news which Sora told Kai was shocking.", "Sora 告訴凱的消息很驚人。", 7]],
        q: [["mc", "The news ___ she sent me was good.", ["which", "what", "who", "whose"], "sent 缺受詞：which。"], ["mc", "The news ___ she had passed the exam made me happy.", ["that", "which", "what", "who"], "she passed 完整＝內容：that。"], ["order", "The fact that he is rich doesn't matter.", "同位語 that＋完整句子。"]],
        r: ["mc", "I heard a rumor ___ the school will close.", ["that", "which", "what", "who"], "子句完整＝內容：that。"] }] },
    { id: "g11a_canthelp", ic: "😂", name: "不禁訣", sub: "can't help＋V-ing／can't help but＋原形", forms: [
      { n: "can't help＋V-ing＝忍不住…", kw: ["help", "smiling"], p: "「<b>忍不住、不禁</b>」：<b>can't／couldn't help＋V-ing</b>：Sora <b>couldn't help smiling</b>.",
        ex: [["Sora couldn't help smiling.", "Sora 忍不住笑了。", 7], ["Kai couldn't help watching the Dean's hands.", "凱忍不住一直看院長的手。", 7]],
        q: [["mc", "I couldn't help ___ when I saw his face.", ["laughing", "laugh", "to laugh", "laughed"], "can't help＋V-ing：laughing。"], ["mc", "She can't help ___ about it.", ["worrying", "worry", "to worry", "worried"], "can't help＋V-ing。"], ["fix", "He couldn't help cry at the end of the movie.", 3, "crying", "can't help＋V-ing。"]],
        r: ["mc", "We couldn't help ___ the cake.", ["eating", "eat", "to eat", "ate"], "can't help＋V-ing。"] },
      { n: "can't help but＋原形＝不得不、忍不住", kw: ["but"], p: "同樣意思：<b>can't help but＋原形</b>（but 後面接<b>原形</b>）：Kai <b>couldn't help but</b> listen.",
        ex: [["Kai couldn't help but listen to his heart.", "凱忍不住去聽他的心跳。", 7], ["The students couldn't help but look at the Seed.", "學生們都忍不住看向星種。", 7]],
        q: [["mc", "I couldn't help but ___.", ["laugh", "laughing", "to laugh", "laughed"], "can't help but＋原形：laugh。"], ["mc", "She couldn't help ___ cry.", ["but", "and", "to", "for"], "can't help but＋原形。"], ["fix", "He couldn't help but smiling.", 4, "smile.", "can't help but＋原形。"]],
        r: ["mc", "We can't help but ___ him.", ["love", "loving", "to love", "loved"], "can't help but＋原形：love。"] }] },
    { id: "g11a_ofwhich", ic: "🧮", name: "部分訣", sub: "數量詞＋of which／whom（非限定）", forms: [
      { n: "…, 數量詞＋of whom（人）／of which（物）", kw: ["of", "whom"], p: "補充說明「其中幾個」：<b>, some／most／all／none／two＋of whom（人）／of which（物）</b>：There were twelve giants, <b>all of which</b> were in chains.",
        ex: [["There were twelve giants, all of which were in chains.", "那裡有十二隻巨獸，全都被鐵鍊鎖著。", 8], ["Kai had many friends, most of whom came down with him.", "凱有很多朋友，大部分都跟他一起下去了。", 8]],
        q: [["mc", "I have two sisters, both of ___ are doctors.", ["whom", "them", "who", "which"], "人＋of 後面：whom。"], ["mc", "He bought ten books, some of ___ are in English.", ["which", "them", "whom", "that"], "物：of which。"], ["fix", "She has three sons, all of them are tall.", 6, "whom", "連接兩個句子要用關係代名詞：of whom。"]],
        r: ["mc", "There are many students here, most of ___ live nearby.", ["whom", "them", "who", "which"], "人：of whom。"] },
      { n: "看情境：of them（兩句）vs of whom／which（一句）", kw: ["them", "which"], nogen: 1, p: "<b>兩個句子</b>（中間有句號、分號或 and）→ <b>of them</b>；<b>逗號連成一句</b> → <b>of whom／which</b>：I have two cats<b>, both of which</b> are black.／I have two cats<b>. Both of them</b> are black.",
        ex: [["Kai saw the giants. All of them were crying.", "凱看到那些巨獸，牠們全都在哭。", 8], ["Kai saw the giants, all of which were crying.", "凱看到那些巨獸，牠們全都在哭。", 8]],
        q: [["mc", "I met five students, three of ___ were from Japan.", ["whom", "them", "who", "they"], "逗號連成一句：of whom。"], ["mc", "I met five students. Three of ___ were from Japan.", ["them", "whom", "who", "they"], "兩個句子：of them。"], ["order", "He has two dogs, both of which are white.", "逗號＋數量詞＋of which。"]],
        r: ["mc", "She wrote many songs, and most of ___ are about love.", ["them", "which", "whom", "it"], "有 and 連接兩句：of them。"] }] },
    { id: "g11a_hightime", ic: "⏰", name: "該是訣", sub: "It's (high) time＋S＋過去式／to＋原形", forms: [
      { n: "It's (high) time＋S＋過去式＝早該…了", kw: ["time"], p: "「<b>早就該…了</b>」：<b>It's (high／about) time＋S＋過去式</b>（用過去式表示「現在還沒做」）：<b>It's high time</b> we stopped them.",
        ex: [["It's high time we stopped the operators.", "我們早就該阻止那些操作員了。", 8], ["It's time somebody told the truth.", "早該有人說出真相了。", 8]],
        q: [["mc", "It's time you ___ to bed.", ["went", "go", "going", "gone"], "It's time＋S＋過去式：went。"], ["mc", "It's high time we ___ something.", ["did", "do", "doing", "done"], "過去式：did。"], ["fix", "It's high time he finds a job.", 4, "found", "It's high time＋過去式。"]],
        r: ["mc", "It's about time you ___ your room.", ["cleaned", "clean", "cleaning", "cleans"], "過去式：cleaned。"] },
      { n: "It's time (for 人)＋to＋原形", kw: ["time", "to"], nogen: 1, p: "也可以說 <b>It's time (for 人)＋to＋原形</b>＝該…的時候了：<b>It's time for us to</b> go down.",
        ex: [["It's time for us to go down.", "該是我們下去的時候了。", 8], ["It's time to free the giants.", "該放那些巨獸自由了。", 8]],
        q: [["mc", "It's time ___ lunch.", ["for", "to", "of", "at"], "It's time for＋名詞。"], ["mc", "It's time for you ___ home.", ["to go", "go", "going", "went to"], "It's time for 人＋to＋原形。"], ["fix", "It's time for us leave.", 4, "to leave.", "for 人＋to＋原形。"]],
        r: ["mc", "It's time ___ say goodbye.", ["to", "for", "of", "that"], "It's time to＋原形。"] }] },
    { id: "g11a_neverinv", ic: "🙃", name: "否首訣", sub: "否定副詞放句首倒裝（Never／Seldom／Rarely／Little…）", forms: [
      { n: "Never／Seldom／Rarely＋助動詞／be＋S＋…", kw: ["Never", "had"], p: "<b>Never、Seldom、Rarely、Hardly、Little</b> 放在句首時，後面要<b>倒裝</b>（助動詞或 be 放到主詞前面）：<b>Never had</b> Kai <b>seen</b> so many people.",
        ex: [["Never had Kai seen so many people.", "凱從來沒看過這麼多人。", 9], ["Rarely do pilgrims walk for less than a month.", "朝聖者很少走不到一個月的。", 9]],
        q: [["mc", "Never ___ such a big stone.", ["have I seen", "I have seen", "I saw", "seen I have"], "Never 放句首要倒裝：have I seen。"], ["mc", "Seldom ___ late for school.", ["is he", "he is", "he was", "does he be"], "倒裝：is he。"], ["fix", "Never have I hear such sweet music.", 3, "heard", "Never have I＋p.p.：heard。"]],
        r: ["mc", "Never ___ so happy.", ["have I been", "I have been", "I was", "been I"], "倒裝：have I been。"] },
      { n: "沒有助動詞時：加 do／does／did", kw: ["did", "Little"], p: "句子原本沒有助動詞，倒裝時要<b>加 do／does／did</b>，動詞變<b>原形</b>：He seldom smiles. → <b>Seldom does</b> he <b>smile</b>.、<b>Little did</b> they <b>know</b>…",
        ex: [["Little did they know the Dean was already there.", "他們一點都不知道院長已經在那裡了。", 9], ["Seldom does it stop snowing in the city.", "那座城市的雪幾乎從來沒停過。", 9]],
        q: [["mc", "Seldom ___ he eat breakfast.", ["does", "is", "has", "do"], "沒有助動詞，加 does。"], ["mc", "Little ___ I know that he was lying.", ["did", "do", "was", "had"], "過去：did。"], ["fix", "Rarely does she goes out at night.", 3, "go", "加 does 後動詞用原形：go。"]],
        r: ["mc", "Never ___ he say sorry.", ["did", "was", "do", "had"], "過去、沒有助動詞：did。"] }] },
    { id: "g11a_noexag", ic: "💯", name: "至言訣", sub: "It is no exaggeration to say that…", forms: [
      { n: "It is no exaggeration to say that＋S＋V", kw: ["exaggeration", "say"], p: "「<b>說…一點也不誇張</b>」：<b>It is no exaggeration to say that＋S＋V</b>：<b>It is no exaggeration to say that</b> the festival is the greatest in the world.",
        ex: [["It is no exaggeration to say that the festival is the greatest in the world.", "說這個祭典是全世界最盛大的，一點也不誇張。", 9], ["It is no exaggeration to say that the stone could change everything.", "說那塊石頭能改變一切，一點也不誇張。", 9]],
        q: [["mc", "It is no exaggeration ___ that she saved my life.", ["to say", "saying", "say", "said"], "no exaggeration to say。"], ["mc", "It is no exaggeration to say ___ he is a hero.", ["that", "what", "which", "if"], "to say that＋S＋V。"], ["fix", "It is no exaggerate to say that he is the best.", 3, "exaggeration", "no＋名詞：exaggeration。"]],
        r: ["mc", "It is ___ exaggeration to say that this book changed me.", ["no", "none", "not", "nothing"], "no＋名詞：no exaggeration。"] },
      { n: "It is no wonder that＋S＋V＝難怪", kw: ["wonder"], p: "同類句型：<b>It is no wonder (that)＋S＋V</b>＝難怪…：<b>It's no wonder</b> the pilgrims walk for months.（No wonder…也可以）",
        ex: [["It is no wonder that the pilgrims walk for months.", "難怪朝聖者會走好幾個月。", 9], ["No wonder the old woman was so proud of her city.", "難怪那位老婆婆那麼以她的城市為傲。", 9]],
        q: [["mc", "He didn't sleep. It's no ___ he is tired.", ["wonder", "wonderful", "wondering", "wonders"], "It's no wonder＝難怪。"], ["mc", "It is no wonder ___ she is angry.", ["that", "what", "which", "if"], "It is no wonder that＋S＋V。"], ["fix", "It is not wonder that he passed.", 2, "no", "It is no wonder＝難怪。"]],
        r: ["mc", "She practices every day. No ___ she plays so well.", ["wonder", "wonders", "wondering", "wonderful"], "No wonder＝難怪。"] }] },
    // ===== 高二下（龍騰 B4）：2026-12-21 使用者「直接把高中文法補完」；每課 Sentence Pattern（Language in Use 多為複習，只收 L1、L8）；例句取材字訣少年龍騰版第 37–47 章 =====
    { id: "g11b_suggest", ic: "📣", name: "建言訣", sub: "suggest／insist／demand＋that＋S＋(should)＋原形", forms: [
      { n: "suggest／insist／demand＋that＋S＋(should)＋原形", kw: ["suggested", "demanded"], p: "表示「<b>建議、堅持要、要求</b>」的動詞（suggest、insist、demand、recommend、order）後面的 that 子句用 <b>(should)＋原形</b>，should 常省略，所以動詞<b>不加 s、不用過去式</b>：Gao <b>suggested that</b> they <b>(should) rest</b>.",
        ex: [["Gao suggested that they rest before the wall.", "高建議他們在城牆前先休息。", 1], ["The captain demanded that Kai give him the stick.", "隊長要求凱把拐杖交給他。", 1]],
        q: [["mc", "The doctor suggested that he ___ more water.", ["drink", "drinking", "drinks", "drank"], "(should)＋原形：drink。"], ["mc", "She insisted that we ___ for dinner.", ["stay", "stays", "stayed", "staying"], "(should)＋原形：stay。"], ["fix", "The teacher demanded that he finishes the work today.", 5, "finish", "demand that＋S＋(should)＋原形。"]],
        r: ["mc", "I recommend that she ___ a doctor.", ["see", "seeing", "sees", "saw"], "(should)＋原形：see。"] },
      { n: "看情境：insist＝堅稱、suggest＝暗示 → 照一般時態", kw: ["insisted"], nogen: 1, p: "注意：<b>insist</b> 當「<b>堅稱（某事是事實）</b>」、<b>suggest</b> 當「<b>暗示、表示</b>」時，不是要求別人做事，that 子句<b>照一般時態</b>：He <b>insisted</b> that he <b>was</b> innocent.",
        ex: [["Kai insisted that he was not a spy.", "凱堅稱他不是間諜。", 1], ["Kai insisted that the guard open the gate.", "凱堅持要守衛打開大門。", 1]],
        q: [["mc", "He insisted that he ___ the money. (他堅稱自己沒拿錢)", ["hadn't taken", "not take", "not taking", "don't take"], "堅稱事實：照一般時態。"], ["mc", "She insisted that he ___ home at once. (她堅持要他馬上回家)", ["go", "went", "goes", "gone"], "堅持要求：(should)＋原形。"], ["order", "His face suggested that he was tired.", "suggest＝暗示：照一般時態。"]],
        r: ["mc", "Her smile suggested that she ___ happy. (她的笑容顯示她很開心)", ["was", "be", "should be", "being"], "suggest＝暗示：照一般時態 was。"] }] },
    { id: "g11b_asconc", ic: "🧊", name: "雖然訣", sub: "讓步倒裝：形容詞／副詞＋as＋S＋V", forms: [
      { n: "形容詞＋as＋S＋be＝雖然…", kw: ["as"], p: "把<b>形容詞</b>放句首＋<b>as＋S＋V</b>＝「<b>雖然…</b>」（＝Though S is adj）：<b>Cold as</b> it was, they kept walking.",
        ex: [["Cold as it was, they kept walking.", "雖然很冷，他們還是繼續走。", 1], ["Tired as he was, Kai's father didn't stop.", "雖然很累，凱的爸爸還是沒有停下來。", 1]],
        q: [["mc", "___ as he was, he helped me.", ["Tired", "Tiredly", "Tire", "Tiring of"], "形容詞＋as＋S＋V：Tired。"], ["mc", "Young ___ she is, she knows a lot.", ["as", "so", "than", "for"], "形容詞＋as＋S＋V。"], ["fix", "Poor as he was, but he was happy.", 4, "（拿掉 but）", "Poor as he was 已經是「雖然」，不再加 but。"]],
        r: ["mc", "Small ___ it is, the room is clean.", ["as", "so", "than", "that"], "形容詞＋as＋S＋V。"] },
      { n: "名詞／副詞＋as＋S＋V；Much as I like…", kw: ["Much", "as"], nogen: 1, p: "名詞放句首<b>不加 a／an</b>：<b>Child as</b> he was, he was brave.；副詞：<b>Much as</b> I like it, I can't buy it.（雖然很喜歡）",
        ex: [["Child as she was, Pim was very brave.", "雖然只是個孩子，小皮非常勇敢。", 1], ["Much as Kai wanted to help, his power didn't work.", "雖然凱很想幫忙，但他的能力不管用。", 1]],
        q: [["mc", "___ as he was, he didn't cry.", ["Child", "A child", "The child", "Children"], "名詞放句首不加 a：Child as…。"], ["mc", "Much ___ I love you, I can't stay.", ["as", "so", "than", "that"], "Much as＝雖然很…。"], ["order", "Strange as it may sound, it is true.", "形容詞＋as＋S＋V。"]],
        r: ["mc", "___ as I like him, I don't trust him.", ["Much", "Many", "Very", "So"], "Much as＝雖然很…。"] }] },
    { id: "g11b_if2", ic: "💭", name: "假若訣", sub: "與現在事實相反：If＋過去式／were, S＋would＋原形", forms: [
      { n: "If＋S＋過去式, S＋would／could＋原形", kw: ["If", "would"], p: "說<b>現在不是真的</b>事：<b>If＋S＋過去式, S＋would／could／might＋原形</b>：<b>If</b> Kai <b>had</b> his power, he <b>would stop</b> the water.（其實他沒有）",
        ex: [["If Kai had his power, he would stop the water.", "如果凱有他的能力，他就能擋住洪水。", 2], ["If the wall broke, the city would be gone.", "如果城牆破了，城市就沒了。", 2]],
        q: [["mc", "If I ___ a bird, I would fly to you.", ["were", "am", "be", "will be"], "與現在事實相反：were。"], ["mc", "If he had money, he ___ a car.", ["would buy", "will buy", "buys", "bought to"], "主要子句：would＋原形。"], ["fix", "If I knew her number, I will call her.", 6, "would", "與現在事實相反：would call。"]],
        r: ["mc", "If it ___ warm today, we would go swimming.", ["were", "is", "will be", "be"], "與現在事實相反：were。"] },
      { n: "If I were you…（be 動詞一律用 were）", kw: ["were"], p: "與現在事實相反時，<b>be 動詞</b>不管主詞是誰都用 <b>were</b>：<b>If I were</b> you, I would leave.、If he <b>were</b> here…",
        ex: [["If I were you, I wouldn't speak.", "如果我是你，我就不會開口。", 2], ["If Oren were young, he would run away.", "如果歐倫還年輕，他就會逃走。", 2]],
        q: [["mc", "If I ___ you, I would say sorry.", ["were", "am", "will be", "be"], "If I were you。"], ["mc", "If she were here, she ___ us.", ["would help", "will help", "helps", "helped to"], "would＋原形。"], ["fix", "If he is rich, he would travel the world.", 2, "were", "與現在事實相反：were。"]],
        r: ["mc", "What would you do if you ___ me?", ["were", "are", "will be", "be"], "與現在事實相反：were。"] }] },
    { id: "g11b_essential", ic: "❗", name: "要務訣", sub: "It is necessary／essential／important that＋S＋(should)＋原形", forms: [
      { n: "It is necessary／essential＋that＋S＋(should)＋原形", kw: ["essential", "that"], p: "<b>necessary、essential、important、vital、urgent</b> 等「必要、重要」的形容詞，後面的 that 子句用 <b>(should)＋原形</b>：<b>It is essential that</b> nobody <b>speak</b>.",
        ex: [["It is essential that nobody speak in the city.", "在城裡誰都不能開口，這很重要。", 3], ["It is necessary that every child leave tonight.", "每個孩子今晚都必須離開。", 3]],
        q: [["mc", "It is necessary that he ___ here on time.", ["be", "is", "was", "being"], "(should)＋原形：be。"], ["mc", "It is important that she ___ the rules.", ["follow", "follows", "followed", "following"], "(should)＋原形：follow。"], ["fix", "It is essential that everyone wears a mask.", 5, "wear", "(should)＋原形：wear。"]],
        r: ["mc", "It is vital that the baby ___ enough sleep.", ["get", "gets", "got", "getting"], "(should)＋原形：get。"] },
      { n: "看情境：that＋(should) 原形 vs for 人＋to＋原形", kw: ["for", "to"], nogen: 1, p: "同樣意思也能說 <b>It is necessary for 人 to＋原形</b>：It is necessary <b>that you be</b> quiet. ＝ It is necessary <b>for you to be</b> quiet.",
        ex: [["It is important for us to look at the ground.", "我們看著地面是很重要的。", 3], ["It is important that we look at the ground.", "我們看著地面是很重要的。", 3]],
        q: [["mc", "It is necessary for you ___ quiet.", ["to be", "be", "being", "are"], "for 人＋to＋原形。"], ["mc", "It is necessary that you ___ quiet.", ["be", "to be", "being", "are being"], "that＋(should)＋原形。"], ["order", "It is important that he be on time.", "It is important that＋S＋原形。"]],
        r: ["mc", "It is essential ___ him to rest.", ["for", "that", "of", "to"], "for 人＋to＋原形。"] }] },
    { id: "g11b_seemhave", ic: "🕵️", name: "似曾訣", sub: "seem／appear＋to＋原形／to have＋p.p.", forms: [
      { n: "seem to＋原形（現在似乎）", kw: ["seems", "to"], p: "<b>seem／appear to＋原形</b>：說<b>現在</b>的狀況看起來如何：Kai's father <b>seems to be</b> tired.（＝It seems that he is tired.）",
        ex: [["Kai's father seems to be himself during the day.", "白天時，凱的爸爸看起來很正常。", 4], ["The Anuk seem to dislike visitors.", "阿努克人似乎不喜歡訪客。", 4]],
        q: [["mc", "She seems ___ a good cook.", ["to be", "be", "being", "is"], "seem to＋原形：to be。"], ["mc", "The baby appears ___.", ["to be sleeping", "sleep", "sleeping to", "slept"], "appear to＋原形。"], ["fix", "He seems know everything.", 2, "to know", "seem to＋原形。"]],
        r: ["mc", "They seem ___ happy together.", ["to be", "be", "being", "are"], "seem to be。"] },
      { n: "seem to have＋p.p.（過去似乎已經…）", kw: ["to", "have"], nogen: 1, p: "說<b>過去</b>發生的事，或比 seem 更早的事：<b>seem／appear to have＋p.p.</b>：He <b>seems to have lost</b> his way.（＝It seems that he lost／has lost his way.）",
        ex: [["Kai's father seems to have walked north-east again.", "凱的爸爸好像又往東北走了。", 4], ["The Anuk seem to have lived here for three thousand years.", "阿努克人似乎已經在這裡住了三千年。", 4]],
        q: [["mc", "He seems ___ his key yesterday.", ["to have lost", "to lose", "losing", "lost"], "昨天的事：to have lost。"], ["mc", "It seems that she was sick. ＝ She seems ___ sick.", ["to have been", "to be", "being", "been"], "過去：to have been。"], ["fix", "The thief appears to have break the window.", 5, "broken", "to have＋p.p.：broken。"]],
        r: ["mc", "You seem ___ a lot since last year.", ["to have grown", "to grow", "growing", "grown"], "到現在已經：to have grown。"] }] },
    { id: "g11b_if3", ic: "🥀", name: "憾往訣", sub: "與過去事實相反：If＋had p.p., S＋would have＋p.p.", forms: [
      { n: "If＋S＋had＋p.p., S＋would have＋p.p.", kw: ["had", "would", "have"], p: "說<b>過去沒發生</b>的事（後悔、假設）：<b>If＋S＋had＋p.p., S＋would／could have＋p.p.</b>：<b>If</b> we <b>had left</b> earlier, we <b>would have escaped</b>.",
        ex: [["If Lan had told them earlier, they would have come sooner.", "如果阿蘭早點告訴他們，他們就會早點來了。", 5], ["If the gate had been open, the children could have run away.", "如果門是開著的，孩子們就能逃走了。", 5]],
        q: [["mc", "If I had studied harder, I ___ the test.", ["would have passed", "would pass", "will pass", "passed"], "與過去相反：would have passed。"], ["mc", "If she ___ the bus, she wouldn't have been late.", ["hadn't missed", "didn't miss", "doesn't miss", "won't miss"], "If＋had＋p.p.：hadn't missed。"], ["fix", "If he had asked me, I would help him.", 7, "have helped", "與過去相反：would have helped。"]],
        r: ["mc", "If you had called me, I ___ you up.", ["would have picked", "will pick", "picked", "would pick to"], "would have＋p.p.。"] },
      { n: "看情境：與現在相反 vs 與過去相反", kw: ["were", "had"], nogen: 1, p: "<b>現在</b>不是真的 → If＋<b>過去式</b>, would＋<b>原形</b>；<b>過去</b>沒發生 → If＋<b>had p.p.</b>, would <b>have p.p.</b>。看句子裡的時間詞（now、yesterday、last year）判斷。",
        ex: [["If Kai were here now, he would help the children.", "如果凱現在在這裡，他會幫助孩子們。", 5], ["If Kai had been there last night, he would have helped.", "如果凱昨晚在那裡，他就會幫忙了。", 5]],
        q: [["mc", "If I ___ rich now, I would buy a house.", ["were", "had been", "am", "will be"], "現在：were。"], ["mc", "If I ___ rich last year, I would have bought a house.", ["had been", "were", "am", "was being"], "過去：had been。"], ["order", "If he had run, he would have caught the bus.", "If＋had p.p., would have p.p.。"]],
        r: ["mc", "If it ___ yesterday, we would have stayed home.", ["had rained", "rained", "rains", "would rain"], "過去：had rained。"] }] },
    { id: "g11b_notuntilinv", ic: "🔃", name: "遲倒訣", sub: "Not until＋時間／子句＋助動詞＋S＋V（倒裝）", forms: [
      { n: "Not until…＋did／had＋S＋原形", kw: ["Not", "until", "did"], p: "把 <b>Not until…</b> 放句首強調，<b>後面的主要子句要倒裝</b>（加 did／does 或把助動詞提前）：<b>Not until</b> midnight <b>did</b> the boat <b>come</b>.（＝The boat didn't come until midnight.）",
        ex: [["Not until midnight did the ice boat come.", "直到半夜，冰船才來。", 6], ["Not until Pim spoke did Kai understand the codes.", "直到小皮開口，凱才懂那些暗號。", 6]],
        q: [["mc", "Not until ten ___ home.", ["did he come", "he came", "he did come", "came he"], "Not until 放句首：did he come。"], ["mc", "Not until I met her ___ what love was.", ["did I know", "I knew", "I did know", "knew I"], "倒裝：did I know。"], ["fix", "Not until he left did I noticed the letter.", 6, "notice", "did 後面接原形：notice。"]],
        r: ["mc", "Not until the rain stopped ___ outside.", ["did we go", "we went", "went we", "we did go"], "倒裝：did we go。"] },
      { n: "只有主要子句倒裝，until 那段不倒裝", kw: ["until"], nogen: 1, p: "注意：倒裝的是<b>後面的主要子句</b>，Not until <b>子句本身照常</b>：Not until <b>the sun came up</b> <b>did</b> they <b>stop</b>.（✗ Not until did the sun come up）",
        ex: [["Not until the sun came up did they stop running.", "直到太陽升起，他們才停下腳步。", 6], ["Not until Brick smiled did the children trust him.", "直到布瑞克笑了，孩子們才相信他。", 6]],
        q: [["mc", "Not until the bell rang ___ the classroom.", ["did they leave", "they left", "did they left", "they did leave"], "主要子句倒裝＋原形：did they leave。"], ["mc", "Not until she ___ home did she feel safe.", ["got", "did get", "did she get", "gets"], "until 子句照常：she got。"], ["order", "Not until he called did I go to sleep.", "Not until＋子句＋did＋S＋原形。"]],
        r: ["mc", "Not until the war ended ___ home.", ["did he return", "he returned", "did he returned", "returned he"], "倒裝：did he return。"] }] },
    { id: "g11b_butfor", ic: "🛟", name: "若非訣", sub: "If it were not for／Had it not been for／But for／Without", forms: [
      { n: "If it were not for＋N＝要不是（現在）", kw: ["were", "not", "for"], p: "「<b>要不是有…</b>」（現在）：<b>If it were not for＋名詞, S＋would＋原形</b>：<b>If it were not for</b> Pim, we <b>would be</b> lost.（＝But for／Without Pim…）",
        ex: [["If it were not for the couriers, we would know nothing.", "要不是有那些信差，我們什麼都不會知道。", 7], ["Without Pim, the plan would fail.", "沒有小皮，這個計畫就會失敗。", 7]],
        q: [["mc", "If it ___ not for water, nothing could live.", ["were", "is", "had", "will be"], "If it were not for。"], ["mc", "If it were not for your help, I ___ the work.", ["couldn't finish", "can't finish", "won't finish", "didn't finish"], "與現在相反：couldn't＋原形。"], ["fix", "If it is not for you, I would be lonely.", 2, "were", "If it were not for＝要不是。"]],
        r: ["mc", "___ the sun, we could not live.", ["Without", "With", "If", "Unless of"], "Without＝要不是有。"] },
      { n: "Had it not been for＋N＝要不是（過去）", kw: ["Had", "been", "for"], nogen: 1, p: "過去：<b>If it had not been for＋N</b>，也可以省略 if 倒裝成 <b>Had it not been for＋N</b>，主要子句 <b>would have＋p.p.</b>：<b>Had it not been for</b> Lan, the children <b>would have died</b>.",
        ex: [["Had it not been for Lan, the children would have died.", "要不是有阿蘭，那些孩子早就死了。", 7], ["But for the old map, they would have gotten lost.", "要不是有那張舊地圖，他們早就迷路了。", 7]],
        q: [["mc", "___ it not been for the rain, we would have gone out.", ["Had", "Has", "Were", "If"], "省略 if 倒裝：Had it not been for。"], ["mc", "Had it not been for his help, I ___.", ["would have failed", "would fail", "will fail", "failed"], "過去：would have failed。"], ["fix", "If it had not be for you, I would have failed.", 4, "been", "had not been for。"]],
        r: ["mc", "But for the doctor, she ___ last year.", ["would have died", "would die", "will die", "died"], "過去：would have died。"] }] },
    { id: "g11b_onlyinv", ic: "☝️", name: "唯倒訣", sub: "Only＋副詞片語／子句＋助動詞＋S＋V（倒裝）", forms: [
      { n: "Only＋then／in this way／by…＋助動詞＋S", kw: ["Only", "could"], p: "<b>Only＋副詞（片語）</b>放句首時，<b>後面要倒裝</b>：<b>Only then did</b> Kai <b>understand</b>.、<b>Only in this way can</b> we win.",
        ex: [["Only then did Kai see the gray birds.", "直到那時，凱才看見那些灰色的鳥。", 8], ["Only in this way could the city be saved.", "只有用這個方法，城市才能得救。", 8]],
        q: [["mc", "Only then ___ the truth.", ["did I learn", "I learned", "I did learn", "learned I"], "Only 放句首要倒裝：did I learn。"], ["mc", "Only by working hard ___ succeed.", ["can you", "you can", "you", "do you can"], "倒裝：can you。"], ["fix", "Only then did I understood.", 4, "understand.", "did 後面接原形：understand。"]],
        r: ["mc", "Only at night ___ the stars.", ["can we see", "we can see", "we see", "see we"], "倒裝：can we see。"] },
      { n: "Only when／after＋子句＋助動詞＋S（子句本身不倒裝）", kw: ["Only", "when"], nogen: 1, p: "<b>Only when／after／if＋子句</b>放句首：<b>只有主要子句倒裝</b>，when 子句照常：<b>Only when</b> the birds came <b>did</b> they <b>run</b>.",
        ex: [["Only when the birds came did the people run.", "直到那些鳥飛來，人們才開始逃。", 8], ["Only after the sun came up could Kai see the ice army.", "直到太陽升起，凱才看得見那支冰軍。", 8]],
        q: [["mc", "Only when I lost it ___ how important it was.", ["did I know", "I knew", "I did know", "knew I"], "主要子句倒裝：did I know。"], ["mc", "Only after she ___ did she feel better.", ["rested", "did she rest", "she did rest", "rests"], "after 子句照常：rested。"], ["order", "Only when he left did I cry.", "Only when＋子句＋did＋S＋原形。"]],
        r: ["mc", "Only if you study ___ pass the test.", ["will you", "you will", "you", "do you will"], "倒裝：will you pass。"] }] },
    { id: "g11b_xtimes", ic: "✖️", name: "倍比訣", sub: "X times as…as／X times＋比較級＋than", forms: [
      { n: "X times as＋原級＋as", kw: ["times", "as"], p: "「…的 X 倍」：<b>X times as＋原級＋as</b>：The ice army was <b>ten times as big as</b> the city's army.",
        ex: [["The ice army was ten times as big as the city's army.", "冰軍的規模是城裡軍隊的十倍。", 8], ["The birds flew three times as fast as a horse.", "那些鳥飛的速度是馬的三倍。", 8]],
        q: [["mc", "This room is three times as ___ as mine.", ["big", "bigger", "biggest", "bigly"], "as＋原級＋as：big。"], ["mc", "He has twice ___ many books as I do.", ["as", "so", "more", "than"], "twice as many…as。"], ["fix", "This box is four times as heavier as that one.", 6, "heavy", "as…as 中間用原級。"]],
        r: ["mc", "Her bag cost five times as ___ as mine.", ["much", "more", "many", "most"], "cost 比金額：as much as。"] },
      { n: "X times＋比較級＋than", kw: ["times", "than"], nogen: 1, p: "另一種說法：<b>X times＋比較級＋than</b>：three times <b>bigger than</b>（常見於口語和書面）；<b>twice</b> 一般用 twice as…as。",
        ex: [["The city wall was three times higher than a house.", "城牆的高度是一棟房子的三倍。", 8], ["The King's roots were ten times longer than a normal tree's.", "國王的根是一般樹根的十倍長。", 8]],
        q: [["mc", "This bridge is three times ___ than that one.", ["longer", "long", "longest", "as long"], "times＋比較級＋than：longer。"], ["mc", "Gold is many times more expensive ___ silver.", ["than", "as", "to", "of"], "比較級＋than。"], ["order", "This car is three times faster than mine.", "X times＋比較級＋than。"]],
        r: ["mc", "The new tower is five times ___ than the old one.", ["taller", "tall", "tallest", "as tall"], "times＋比較級＋than：taller。"] }] },
    { id: "g11b_musthave", ic: "🔍", name: "推測訣", sub: "must／may／might／could＋原形／have＋p.p.（推測）", forms: [
      { n: "must／may／might＋原形（推測現在）", kw: ["must", "might"], p: "推測<b>現在</b>：<b>must＋原形</b>＝一定是（很有把握）；<b>may／might／could＋原形</b>＝可能是；<b>can't＋原形</b>＝不可能是：He <b>must be</b> hungry.",
        ex: [["The King must be very hungry.", "國王一定很餓。", 9], ["The voice might be his father's.", "那個聲音可能是他父親的。", 9]],
        q: [["mc", "He has eaten nothing all day. He ___ be hungry.", ["must", "can't", "mustn't", "needn't"], "很有把握：must。"], ["mc", "She is in Japan now. That ___ be her.", ["can't", "must", "may", "should"], "不可能：can't。"], ["fix", "The light is on. Mom musts be home.", 5, "must", "助動詞不加 s：must。"]],
        r: ["mc", "I'm not sure. It ___ rain tonight.", ["might", "must", "can't", "has to"], "不確定：might。"] },
      { n: "must／may／might／can't＋have＋p.p.（推測過去）", kw: ["must", "have"], p: "推測<b>過去</b>：<b>must have＋p.p.</b>＝當時一定…；<b>may／might have＋p.p.</b>＝當時可能…；<b>can't／couldn't have＋p.p.</b>＝當時不可能…：The King <b>must have chosen</b> the jury.",
        ex: [["The King must have chosen the jury himself.", "陪審團一定是國王自己挑的。", 9], ["Kai's father can't have said those words.", "凱的爸爸不可能說過那些話。", 9]],
        q: [["mc", "The ground is wet. It ___ last night.", ["must have rained", "must rain", "can't have rained", "must be raining"], "推測過去：must have rained。"], ["mc", "He was in Japan all week. He ___ the money from my desk.", ["can't have stolen", "must have stolen", "must steal", "may steal"], "過去不可能：can't have stolen。"], ["fix", "She must have forget her phone.", 3, "forgotten", "must have＋p.p.。"]],
        r: ["mc", "I can't find my key. I ___ it on the bus.", ["might have left", "might leave", "must leave", "can't leave"], "過去可能：might have left。"] },
      { n: "看情境：推測現在 vs 推測過去", kw: ["must", "have"], nogen: 1, p: "看時間：<b>現在</b>的狀況 → must／may＋<b>原形</b>；<b>過去</b>的事 → must／may＋<b>have p.p.</b>：He <b>must be</b> tired now.／He <b>must have been</b> tired yesterday.",
        ex: [["Kai must be afraid now.", "凱現在一定很害怕。", 9], ["Kai must have been afraid last night.", "凱昨晚一定很害怕。", 9]],
        q: [["mc", "He ___ tired now. He worked all day.", ["must be", "must have been", "can't have been", "must being"], "現在：must be。"], ["mc", "He ___ tired yesterday. He went to bed at eight.", ["must have been", "must be", "can't be", "must being"], "過去：must have been。"], ["order", "She must have missed the train.", "推測過去：must have＋p.p.。"]],
        r: ["mc", "Look at his smile. He ___ the good news.", ["must have heard", "must hear", "can't hear", "must hearing"], "已經聽到（過去）：must have heard。"] }] },
  ];
  // 2026-12-21 使用者「文法的選擇題能多做一點，複習時避免一樣的題目」：每式多 4 題（照招 id／式序號），併進 f.q
  const QX = {"g7a_be":{"0":[["mc","I ___ in Class 3.",["am","is","are","be"],"I 配 am。"],["mc","I ___ Hu's friend.",["am","is","are","be"],"I 配 am。"],["mc","I ___ very hungry now.",["am","is","are","be"],"I 配 am。"],["fix","I are a new student.",1,"am","I 配 am，不配 are。"]],"1":[["mc","Kai and Bo ___ in the kitchen.",["are","is","am","be"],"兩個人配 are。"],["mc","They ___ farmers.",["are","is","am","be"],"they 配 are。"],["mc","You ___ very tall, Hu.",["are","is","am","be"],"you 配 are。"],["fix","We is good friends.",1,"are","we 配 are。"]],"2":[["mc","Kai ___ my classmate.",["is","are","am","be"],"一個人配 is。"],["mc","She ___ very nice.",["is","are","am","be"],"she 配 is。"],["mc","The cake ___ hot.",["is","are","am","be"],"一個東西配 is。"],["fix","Nana are my friend.",1,"is","一個人配 is。"]],"3":[["mc","Wei ___ fat. He is thin.",["is not","not is","does not","are not"],"not 放在 be 後面。"],["mc","We ___ tired.",["are not","not are","is not","do not"],"we 配 are，再加 not。"],["mc","She ___ at home now.",["is not","not is","does not","am not"],"she 配 is，再加 not。"],["fix","Nana does not hungry.",1,"is","形容詞前面用 be，不是 does。"]],"4":[["mc","Kai ___ tall.",["isn't","aren't","not","don't"],"is not 縮寫成 isn't。"],["mc","Bo and Mi ___ my friends.",["aren't","isn't","not","don't"],"兩個人配 aren't。"],["mc","The cookies ___ hot.",["aren't","isn't","not","doesn't"],"cookies 是複數，配 aren't。"],["fix","We isn't at school.",1,"aren't","we 配 aren't。"]],"5":[["mc","I ___ a farmer.",["am not","isn't","aren't","not am"],"I 配 am not。"],["mc","___ tired.",["I'm not","I isn't","I aren't","I not"],"I 的否定是 I'm not（am not）。"],["mc","I ___ late today.",["am not","not am","isn't","don't"],"I 配 am not，not 放在 am 後面。"],["fix","I isn't hungry now.",1,"am not","I 配 am not，不能用 isn't。"]],"6":[["mc","___ Nana your friend?",["Is","Are","Am","Does"],"Nana 配 is，放最前面。"],["mc","___ they farmers?",["Are","Is","Am","Do"],"they 配 are，放最前面。"],["mc","___ I late?",["Am","Is","Are","Do"],"I 配 am，放最前面。"],["fix","Is you Kai?",0,"Are","you 配 are。"]],"7":[["mc","Is Nana tired? — Yes, she ___.",["is","are","am","'s"],"肯定簡答不能縮寫。"],["mc","Are you hungry? — Yes, I ___.",["am","is","are","do"],"I 配 am，簡答不縮寫。"],["mc","Are Hu and Wei tall? — Yes, ___.",["they are","they're","he is","we are"],"兩個人用 they are，不縮寫。"],["mc","Is your father a farmer? — Yes, ___.",["he is","he's","she is","it is"],"father 用 he，簡答不縮寫。"]],"8":[["mc","Is Wei fat? — No, he ___.",["isn't","is","aren't","doesn't"],"he 配 isn't。"],["mc","Are you tired? — No, I ___.",["am not","isn't","aren't","don't"],"I 配 am not。"],["mc","Are Bo and Mi at school? — No, they ___.",["aren't","isn't","don't","not"],"they 配 aren't。"],["mc","Is the cake hot? — No, it ___.",["isn't","aren't","doesn't","not"],"it 配 isn't。"]],"9":[["mc","___ is that girl? — She is Mi.",["Who","What","Where","How"],"問人是誰用 Who。"],["mc","Who ___ the new student?",["is","are","am","do"],"一個人用 Who is。"],["mc","Who is that boy? — ___ is Bo.",["He","She","They","We"],"男生用 he。"],["fix","Who are that man?",1,"is","一個人用 Who is。"]],"10":[["mc","Who ___ those girls?",["are","is","am","do"],"兩個以上用 Who are。"],["mc","Who ___ Bo and Mi?",["are","is","am","does"],"兩個人用 Who are。"],["mc","Who are they? — ___ my parents.",["They are","They is","He is","She is"],"they 配 are。"],["fix","Who is the two men?",1,"are","兩個以上用 Who are。"]]},"g7a_imp":{"0":[["mc","___ at the board, everyone.",["Look","Looks","Looking","To look"],"祈使句用動詞原形開頭。"],["mc","___ your notebook, Bo.",["Open","Opens","Opening","Opened"],"祈使句用動詞原形開頭。"],["mc","___ your hands.",["Wash","Washes","Washing","To wash"],"祈使句用動詞原形開頭。"],["fix","Eats your dinner, Kai.",0,"Eat","祈使句用動詞原形。"]],"1":[["mc","Please ___ down.",["sit","sits","sitting","to sit"],"Please 後面接動詞原形。"],["mc","Please ___ here, Nana.",["come","comes","coming","to come"],"Please 後面接動詞原形。"],["mc","Please ___ to me.",["listen","listens","listening","to listen"],"Please 後面接動詞原形。"],["fix","Please helps my mother.",1,"help","Please 後面接動詞原形。"]],"2":[["mc","哪一句是對的？",["Help me, please.","Help me please,","Helps me, please.","Help, me please."],"please 放後面，前面加逗號。"],["mc","請在這裡等：",["Wait here, please.","Wait here please,","Waits here, please.","Wait, here please."],"please 放句尾，前面加逗號。"],["mc","___ me the pen, please.",["Pass","Passes","Passing","To pass"],"動詞原形開頭，please 放後面。"],["fix","Cleans your desk, please.",0,"Clean","句首用動詞原形。"]],"3":[["mc","___ nice to your friends.",["Be","Is","Are","Being"],"形容詞前面要加 Be。"],["mc","Please ___ careful, Mi.",["be","is","are","being"],"Please 後面接 be＋形容詞。"],["mc","Kai, ___ ready!",["be","is","are","am"],"叫人怎樣用 be＋形容詞。"],["fix","Is careful, Nana!",0,"Be","祈使句用 Be＋形容詞。"]],"4":[["mc","Don't ___ in the classroom.",["run","runs","running","to run"],"Don't 後面接動詞原形。"],["mc","___ open the door, please.",["Don't","Doesn't","Not","Isn't"],"叫人不要用 Don't。"],["mc","Don't ___ the cookies, Bo.",["eat","eats","eating","ate"],"Don't 後面接動詞原形。"],["fix","Not sit on the desk.",0,"Don't","叫人不要用 Don't 開頭。"]],"5":[["mc","___ nervous, Hu.",["Don't be","Don't","Not be","Isn't"],"形容詞前面要用 Don't be。"],["mc","Please ___ rude.",["don't be","not be","don't","aren't"],"不要＋形容詞用 don't be。"],["mc","Don't ___ noisy in class.",["be","is","are","being"],"Don't 後面用 be。"],["fix","Don't is late.",1,"be","Don't 後面用 be。"]],"6":[["mc","Let's ___ to the zoo.",["go","goes","going","to go"],"Let's 後面接動詞原形。"],["mc","___ play basketball.",["Let's","Lets","Let we","Let's to"],"一起做吧用 Let's＋動詞原形。"],["mc","Let's ___ Kai.",["help","helps","helping","to help"],"Let's 後面接動詞原形。"],["fix","Let's to sing a song.",1,"（拿掉 to）","Let's 後面直接接動詞原形。"]],"7":[["mc","Let's ___ talk now.",["not","don't","no","not to"],"一起不要用 Let's not。"],["mc","It's late. Let's ___ TV.",["not watch","don't watch","no watch","not watches"],"Let's not＋動詞原形。"],["mc","Let's ___ the cookies now.",["not eat","don't eat","not eating","no eat"],"Let's not＋動詞原形。"],["fix","Let's not plays here.",2,"play","Let's not 後面接動詞原形。"]]},"g7a_can":{"0":[["mc","Nana can ___ dinner.",["cook","cooks","cooking","to cook"],"can 後面接動詞原形。"],["mc","I can ___ English.",["write","writes","writing","to write"],"can 後面接動詞原形。"],["mc","They can ___ together.",["sing","sings","singing","to sing"],"can 後面接動詞原形。"],["fix","Bo can jumps high.",2,"jump","can 後面接動詞原形。"]],"1":[["mc","Kai ___ run fast.",["can","cans","can to","is can"],"can 不加 s。"],["mc","Mi ___ songs.",["can sing","cans sing","can sings","can singing"],"can 不加 s，後面接原形。"],["mc","The baby ___.",["can walk","cans walk","can walks","can to walk"],"can 不加 s，後面接原形。"],["fix","Wei cans play basketball.",1,"can","can 不加 s。"]],"2":[["mc","I ___ find my bag.",["can't","don't can","not can","am not"],"不會、不能用 can't。"],["mc","Bo ___ dance.",["can't","isn't","doesn't can","not can"],"不會用 can't＋動詞原形。"],["mc","We can't ___ the door.",["open","opens","opening","to open"],"can't 後面接動詞原形。"],["fix","Hu can't sees it.",2,"see","can't 後面接動詞原形。"]],"3":[["mc","___ Nana sing?",["Can","Does can","Is","Cans"],"問會不會，Can 放最前面。"],["mc","Can you ___ the door?",["open","opens","opening","to open"],"Can 問句裡動詞用原形。"],["mc","___ they dance?",["Can","Are","Is","Do can"],"問會不會，Can 放最前面。"],["fix","Can Hu lifts the stone?",2,"lift","Can 問句裡動詞用原形。"]],"4":[["mc","Can Bo sing? — Yes, he ___.",["can","does","is","sings"],"Can 問就用 can 答。"],["mc","Can you see it? — Yes, I ___.",["can","do","am","see"],"Can 問就用 can 答。"],["mc","Can Mi and Lan dance? — Yes, ___.",["they can","they do","they are","can they"],"兩個人用 they can。"],["mc","Can your sister cook? — Yes, she ___.",["can","does","is","cooks"],"Can 問就用 can 答。"]],"5":[["mc","Can Bo cook? — No, he ___.",["can't","doesn't","isn't","not"],"不會就答 can't。"],["mc","Can you see me? — No, I ___.",["can't","don't","am not","not"],"不會就答 can't。"],["mc","Can the dog sing? — No, it ___.",["can't","doesn't","isn't","not"],"不會就答 can't。"],["mc","Can Hu and Wei dance? — No, ___.",["they can't","they don't","they aren't","can't they"],"兩個人用 they can't。"]]},"g7a_ing":{"0":[["mc","Listen! Nana ___ a song.",["is singing","sings","singing","is sing"],"正在做：be＋V-ing。"],["mc","Hu and Bo ___ basketball now.",["are playing","is playing","playing","play"],"兩個人用 are＋V-ing。"],["mc","Look! Kai ___ the stone.",["is lifting","lifts","lifting","is lift"],"Look! 表示正在做，用 is＋V-ing。"],["fix","We are eat dinner now.",2,"eating","be 後面要用 V-ing。"]],"1":[["mc","Mi is ___ for the bus.",["waiting","waitting","waits","wait"],"wait 直接加 ing。"],["mc","Kai is ___ his mother.",["helping","helpping","helps","help"],"help 直接加 ing。"],["mc","They are ___ to music.",["listening","listenning","listens","listen"],"listen 直接加 ing。"],["fix","Bo is clean his room.",2,"cleaning","be 後面用 V-ing，clean 直接加 ing。"]],"2":[["mc","Nana is ___ a cake.",["making","makeing","makes","make"],"make 去 e 加 ing。"],["mc","We are ___ in the gym.",["dancing","danceing","dances","dance"],"dance 去 e 加 ing。"],["mc","Hu is ___ a photo.",["taking","takeing","takes","take"],"take 去 e 加 ing。"],["fix","Lan is useing my pen.",2,"using","use 去 e 加 ing。"]],"3":[["mc","It is ___ late.",["getting","geting","gets","get"],"get 要重複 t 再加 ing。"],["mc","Mi is ___ the cookies on the table.",["putting","puting","puts","put"],"put 要重複 t 再加 ing。"],["mc","The girls are ___ in class.",["chatting","chating","chats","chat"],"chat 要重複 t 再加 ing。"],["fix","Hu is runing to school.",2,"running","run 要重複 n 再加 ing。"]],"4":[["mc","Nana ___ sleeping. She is reading.",["isn't","doesn't","aren't","not"],"否定：is＋not＋V-ing。"],["mc","We ___ eating now.",["aren't","don't","isn't","not"],"we 配 aren't＋V-ing。"],["mc","Kai is ___ TV now.",["not watching","not watch","don't watching","no watching"],"be 後面加 not，再接 V-ing。"],["fix","They don't playing now.",1,"aren't","進行式的否定用 be＋not。"]],"5":[["mc","___ Bo eating?",["Is","Does","Are","Do"],"問是不是正在做，be 放前面。"],["mc","Are you sleeping? — No, I ___.",["am not","don't","isn't","not am"],"用 be 問就用 be 答。"],["mc","___ Hu and Wei running?",["Are","Is","Do","Does"],"兩個人用 Are 放前面。"],["fix","Does Mi singing now?",0,"Is","進行式問句用 be 放前面。"]],"6":[["mc","What ___ Nana doing?",["is","are","does","do"],"Nana 一個人配 is。"],["mc","What are they ___?",["doing","do","does","to do"],"問在做什麼用 doing。"],["mc","What is Bo doing? — He ___.",["is eating","eating","eats","is eat"],"回答也用 be＋V-ing。"],["fix","What are Kai doing?",1,"is","Kai 一個人配 is。"]]},"g7a_pron":{"0":[["mc","___ name is Kai.",["My","I","Me","I'm"],"「我的」用 my。"],["mc","___ am a student.",["I","My","Me","I'm"],"主詞「我」用 I。"],["mc","That is ___ cat.",["my","I","me","I'm"],"名詞前面用 my。"],["fix","This is I bag.",2,"my","名詞前面用 my。"]],"1":[["mc","___ are my friend, Hu.",["You","Your","Yours","You're"],"主詞「你」用 you。"],["mc","Is this ___ pen?",["your","you","yours","you're"],"名詞前面用 your。"],["mc","Hi, Nana. ___ cookies are good.",["Your","You","Yours","You're"],"「你的」用 your。"],["fix","Is this you bag?",2,"your","名詞前面用 your。"]],"2":[["mc","This is Bo. ___ is my classmate.",["He","His","Him","She"],"主詞「他」用 he。"],["mc","Kai is here. ___ bag is on the desk.",["His","He","Him","He's"],"「他的」用 his。"],["mc","Wei has a dog. ___ dog is big.",["His","He","Him","Her"],"「他的」用 his。"],["fix","Hu is tall. His is my friend.",3,"He","主詞「他」用 he。"]],"3":[["mc","My sister is ten. ___ is cute.",["She","Her","He","It"],"主詞「她」用 she。"],["mc","My mother is a cook. ___ food is good.",["Her","She","His","Hers"],"「她的」用 her。"],["mc","Look at that girl. ___ bag is red.",["Her","She","His","Hers"],"「她的」用 her。"],["fix","My aunt is a nurse. She name is Lin.",5,"Her","「她的」用 her。"]],"4":[["mc","Look at the box. ___ is big.",["It","Its","It's","They"],"主詞「它」用 it。"],["mc","The dog is hungry. ___ food is in the kitchen.",["Its","It","It's","Their"],"「牠的」用 its。"],["mc","The bird is in ___ nest.",["its","it","it's","it is"],"「牠的」用 its，不是 it's。"],["fix","The cat is in it's box.",4,"its","「牠的」是 its，it's 是 it is。"]],"5":[["mc","___ are in Class 7.",["We","Our","Us","Ours"],"主詞「我們」用 we。"],["mc","This is ___ classroom.",["our","we","us","ours"],"名詞前面用 our。"],["mc","___ teacher is very nice.",["Our","We","Us","Ours"],"「我們的」用 our。"],["fix","We house is near the school.",0,"Our","名詞前面用 our。"]],"6":[["mc","Bo and Mi are here. ___ are hungry.",["They","Their","Them","There"],"主詞「他們」用 they。"],["mc","Look at the boys. ___ shoes are new.",["Their","They","Them","There"],"「他們的」用 their。"],["mc","My parents are farmers. ___ house is old.",["Their","They","Them","There"],"「他們的」用 their。"],["fix","They mother is a nurse.",0,"Their","名詞前面用 their。"]],"7":[["mc","This is ___ bike.",["Hu's","Hu","Hu is","Hu his"],"名字的「的」加 's。"],["mc","___ mother is a cook.",["Bo's","Bo","Bo is","Bo his"],"名字的「的」加 's。"],["mc","That is ___ dog.",["Wei's","Wei","Wei is","Wei his"],"名字的「的」加 's。"],["fix","Nana bag is red.",0,"Nana's","名字的「的」加 's。"]]},"g7a_adj":{"0":[["mc","Nana ___ happy today.",["is","are","am","be"],"形容詞前面要有 be，Nana 配 is。"],["mc","The cookies ___ good.",["are","is","am","be"],"cookies 配 are。"],["mc","My room ___ small.",["is","are","am","be"],"一個東西配 is。"],["fix","Bo very tall.",1,"is very","形容詞前面要有 be。"]],"1":[["mc","Bo has a ___.",["new bike","bike new","new a bike","bike a new"],"形容詞放在名詞前面。"],["mc","哪一句是對的？",["This is a big house.","This is a house big.","This is big a house.","This a big house."],"a＋形容詞＋名詞。"],["mc","Lan is a ___.",["smart girl","girl smart","smart a girl","girl a smart"],"形容詞放在名詞前面。"],["order","Wei has a new phone.","形容詞放在名詞前面。"]],"2":[["mc","Bo and Kai are ___ students.",["new","news","a new","newes"],"形容詞不加 s。"],["mc","I have two ___ dogs.",["small","smalls","a small","smalles"],"形容詞不加 s。"],["mc","They are ___ girls.",["smart","smarts","a smart","smartes"],"形容詞不加 s。"],["fix","We have three reds pens.",3,"red","形容詞不加 s。"]],"3":[["mc","The cake is ___ good.",["very","a very","very a","too very"],"very＋形容詞。"],["mc","The stone is ___ big. I can't lift it.",["too","two","to","very too"],"太～用 too。"],["mc","Hu is ___.",["so tall","tall so","so a tall","a so tall"],"so 放在形容詞前面。"],["fix","The box is to big.",3,"too","太～用 too，不是 to。"]],"4":[["mc","Lan is smart ___ nice.",["and","is","very","a"],"兩個形容詞用 and 連接。"],["mc","The dog is small ___ cute.",["and","is","too","a"],"兩個形容詞用 and 連接。"],["mc","My room is ___.",["clean and quiet","clean quiet","clean is quiet","and clean quiet"],"兩個形容詞中間加 and。"],["fix","The house is old small.",3,"old and","兩個形容詞中間要加 and。"]]},"g7a_what":{"0":[["mc","___ is my pen.",["This","These","Those","They"],"一個用 this。"],["mc","This ___ my classroom.",["is","are","am","be"],"this 配 is。"],["mc","___ is my friend, Hu.",["This","These","Those","They"],"介紹一個人用 This is。"],["fix","This am my dog.",1,"is","this 配 is。"]],"1":[["mc","Look over there. ___ is my house.",["That","These","Those","They"],"遠的一個用 that。"],["mc","That ___ my teacher.",["is","are","am","be"],"that 配 is。"],["mc","___ is a big tree over there.",["That","Those","These","They"],"遠的一個用 that。"],["fix","That are Bo's bike.",1,"is","that 配 is。"]],"2":[["mc","___ are my pens.",["These","This","That","It"],"近的兩個以上用 these。"],["mc","These ___ my cookies.",["are","is","am","be"],"these 配 are。"],["mc","___ are my new socks.",["These","This","That","It"],"兩個以上用 these。"],["fix","These is Kai's cookies.",1,"are","these 配 are。"]],"3":[["mc","Look over there. ___ are big trees.",["Those","That","This","It"],"遠的兩個以上用 those。"],["mc","Those ___ my classmates.",["are","is","am","be"],"those 配 are。"],["mc","___ are Wei's cars over there.",["Those","That","This","It"],"遠的兩個以上用 those。"],["fix","Those girls is my friends.",2,"are","those girls 配 are。"]],"4":[["mc","Look at ___ cat.",["this","these","those","they"],"cat 是一個，用 this。"],["mc","Look at those ___.",["birds","bird","a bird","birdes"],"those 後面接複數。"],["mc","___ girl is my sister.",["That","Those","These","They"],"girl 是一個，用 that。"],["fix","Those dog is cute.",0,"That","dog 是一個，用 that。"]],"5":[["mc","___ is that? — It's a tree.",["What","Who","Where","How"],"問東西是什麼用 What。"],["mc","What ___ this?",["is","are","am","do"],"this 配 is。"],["mc","What is that? — ___ is a bird.",["It","They","Its","That's"],"回答一個東西用 it。"],["fix","What are that?",1,"is","that 配 is。"]],"6":[["mc","What ___ those?",["are","is","am","do"],"those 配 are。"],["mc","What are these? — They ___ pens.",["are","is","am","be"],"they 配 are。"],["mc","What are those? — ___ are trees.",["They","It","Its","Their"],"回答兩個以上用 they。"],["fix","What is those?",1,"are","those 配 are。"]],"7":[["mc","Is that your bike? — Yes, ___ is.",["it","they","its","he"],"回答 this／that 用 it。"],["mc","___ this your pen?",["Is","Are","Do","Am"],"this 配 is。"],["mc","Is this a cake? — No, ___ isn't.",["it","they","its","she"],"回答 this／that 用 it。"],["fix","Is this your bag? — Yes, this is.",6,"it","回答時 this 要改成 it。"]]},"g7a_pl":{"0":[["mc","Bo has ___ dog.",["a","an","two","many"],"dog 是子音開頭，用 a。"],["mc","My mother is ___ nurse.",["a","an","two","the a"],"nurse 是子音開頭，用 a。"],["mc","There is ___ big tree near my house.",["a","an","two","many"],"big 是子音開頭，用 a。"],["fix","Hu has an bike.",2,"a","bike 是子音開頭，用 a。"]],"1":[["mc","I have ___ egg.",["an","a","two","many"],"egg 是母音開頭，用 an。"],["mc","Kai has ___ apple.",["an","a","two","many"],"apple 是母音開頭，用 an。"],["mc","My uncle is ___ artist.",["an","a","two","many"],"artist 是母音開頭，用 an。"],["fix","This is a orange.",2,"an","orange 是母音開頭，用 an。"]],"2":[["mc","Nana has two ___.",["dogs","dog","doges","a dog"],"兩個以上加 s。"],["mc","There are five ___ in the room.",["chairs","chair","chaires","a chair"],"兩個以上加 s。"],["mc","There are ten ___ in the class.",["students","student","studentes","a student"],"兩個以上加 s。"],["fix","I have three pencil.",3,"pencils.","兩個以上加 s。"]],"3":[["mc","There are two ___ on the road.",["buses","buss","bus","a bus"],"s 結尾加 es。"],["mc","I see three ___.",["foxes","foxs","fox","a fox"],"x 結尾加 es。"],["mc","There are two ___ in the bathroom.",["brushes","brushs","brush","a brush"],"sh 結尾加 es。"],["fix","There are three sandwichs.",3,"sandwiches.","ch 結尾加 es。"]],"4":[["mc","There are many ___ in Taiwan.",["cities","citys","cityes","city"],"子音＋y，去 y 加 ies。"],["mc","The two ___ are my aunts.",["ladies","ladys","ladyes","lady"],"子音＋y，去 y 加 ies。"],["mc","Those ___ are my classmates.",["boys","boies","boyes","boy"],"母音＋y，直接加 s。"],["fix","There are two partys today.",3,"parties","子音＋y，去 y 加 ies。"]],"5":[["mc","The ___ on the tree are green.",["leaves","leafs","leaf","leafes"],"leaf 變 leaves。"],["mc","There are two ___ in the kitchen.",["shelves","shelfs","shelf","shelfes"],"shelf 變 shelves。"],["mc","Two ___ are near the village.",["wolves","wolfs","wolf","wolfes"],"wolf 變 wolves。"],["fix","The leafs are yellow.",1,"leaves","leaf 變 leaves。"]],"6":[["mc","Two ___ are at the door.",["men","mans","man","a man"],"man 的複數是 men。"],["mc","Brush your ___.",["teeth","tooths","tooth","a tooth"],"tooth 的複數是 teeth。"],["mc","The ___ are in the kitchen.",["women","womans","woman","a woman"],"woman 的複數是 women。"],["fix","The childs are playing.",1,"children","child 的複數是 children。"]],"7":[["mc","I see three ___.",["deer","deers","deeres","a deer"],"deer 單複數一樣。"],["mc","Kai has five ___.",["fish","fishs","a fishes","a fish"],"fish 單複數一樣。"],["mc","There are many ___ near the village.",["sheep","sheeps","sheepes","a sheep"],"sheep 單複數一樣。"],["fix","Two deers are in the woods.",1,"deer","deer 單複數一樣。"]],"8":[["mc","We are ___.",["classmates","a classmates","a classmate","an classmates"],"兩個以上不加 a。"],["mc","These are ___.",["apples","a apples","an apples","an apple"],"兩個以上不加 a／an。"],["mc","Bo and Kai are ___.",["good boys","a good boys","a good boy","an good boys"],"兩個以上不加 a。"],["fix","Those are a pens.",2,"（拿掉 a）","兩個以上不加 a。"]]},"g7a_where":{"0":[["mc","___ is my pen? — It's on the desk.",["Where","What","Who","How"],"問在哪裡用 Where。"],["mc","Where ___ the dog?",["is","are","am","do"],"一個用 Where is。"],["mc","Where is Nana? — ___ in the kitchen.",["She's","They're","It's","Her"],"Nana 用 she。"],["fix","Where are the cat?",1,"is","一個用 Where is。"]],"1":[["mc","Where ___ my shoes?",["are","is","am","do"],"兩個以上用 Where are。"],["mc","Where are Bo and Kai? — ___ in the gym.",["They're","He's","It's","There"],"兩個人用 they。"],["mc","Where ___ your parents?",["are","is","am","does"],"兩個以上用 Where are。"],["fix","Where is the boys?",1,"are","兩個以上用 Where are。"]],"2":[["mc","My father is ___ the kitchen.",["in","next","front","between"],"在裡面用 in。"],["mc","Kai is ___ the classroom.",["in","next","front","between"],"在裡面用 in。"],["mc","The pen is ___ my bag.",["in","next","front","between"],"在裡面用 in。"],["mc","We are ___ Taiwan.",["in","next","front","between"],"在某個地方裡面用 in。"]],"3":[["mc","The cat is ___ the bed.",["on","next","front","between"],"在上面用 on。"],["mc","My bag is ___ the chair.",["on","next","front","between"],"在上面用 on。"],["mc","The photo is ___ the wall.",["on","next","front","between"],"貼在牆上用 on。"],["mc","The cake is ___ the table.",["on","next","front","between"],"在上面用 on。"]],"4":[["mc","The dog is ___ the table.",["under","next","front","between"],"在下面用 under。"],["mc","My shoes are ___ the desk.",["under","between","next","front"],"在下面用 under。"],["mc","Kai's ball is ___ the car.",["under","between","next","front"],"在下面用 under。"],["mc","The cat is sleeping ___ the chair.",["under","between","next","front"],"在下面用 under。"]],"5":[["mc","My house is ___ to the zoo.",["next","front","behind","under"],"在旁邊用 next to。"],["mc","Lan sits next ___ Nana.",["to","of","in","on"],"next 後面要加 to。"],["mc","The cat is ___ the dog.",["next to","next","front","next of"],"在旁邊用 next to。"],["mc","Bo's desk is ___ to the door.",["next","front","behind","between"],"在旁邊用 next to。"]],"6":[["mc","The ball is ___ the sofa.",["behind","between","next","front"],"在後面用 behind。"],["mc","Wei sits ___ Kai.",["behind","between","next","front"],"在後面用 behind。"],["mc","The garden is ___ the house.",["behind","between","next","front"],"在後面用 behind。"],["mc","The tree is ___ my school.",["behind","between","next","front"],"在後面用 behind。"]],"7":[["mc","The bus is in ___ of the school.",["front","next","behind","under"],"在前面用 in front of。"],["mc","Nana sits in front ___ Kai.",["of","to","in","on"],"in front 後面要加 of。"],["mc","The dog is ___ the door.",["in front of","in front","front of","in the front to"],"在前面用 in front of。"],["mc","Many students are in ___ of the gym.",["front","next","behind","under"],"在前面用 in front of。"]],"8":[["mc","Lan sits ___ Bo and Mi.",["between","next","front","of"],"在兩者中間用 between。"],["mc","The bed is between the desk ___ the door.",["and","or","to","of"],"between A and B，中間用 and。"],["mc","My house is ___ the zoo and the school.",["between","next","in","on"],"在兩者中間用 between。"],["mc","The cat is between Kai ___ Hu.",["and","or","to","of"],"between A and B，中間用 and。"]],"9":[["mc","The zoo is ___ my house.",["near","between","of","front"],"在附近用 near。"],["mc","Nana's house is ___ the school.",["near","between","of","front"],"在附近用 near。"],["mc","Is the station ___ here?",["near","between","of","front"],"在附近用 near。"],["mc","The cat is ___ the box.",["near","between","of","front"],"在附近用 near。"]]},"g7a_obj":{"0":[["mc","Nana, please wait for ___.",["me","I","my","I'm"],"for 後面用受格 me。"],["mc","Look at ___!",["me","I","my","I'm"],"at 後面用受格 me。"],["mc","Hu can see ___.",["me","I","my","I'm"],"動詞後面用 me。"],["fix","Please help I.",2,"me.","動詞後面用 me。"]],"1":[["mc","Kai is my friend. I help ___.",["him","he","his","he's"],"動詞後面用 him。"],["mc","Nana is here. Talk to ___.",["her","she","hers","she's"],"to 後面用 her。"],["mc","Where is Bo? I can't see ___.",["him","he","his","he's"],"動詞後面用 him。"],["fix","Lan is sad. Help she.",4,"her.","動詞後面用 her。"]],"2":[["mc","Bo and Mi are hungry. Help ___.",["them","they","their","there"],"動詞後面用 them。"],["mc","Can you see ___? We are here!",["us","we","our","we're"],"動詞後面用 us。"],["mc","The cookies are good. Eat ___.",["them","they","their","it's"],"cookies 是複數，用 them。"],["fix","Please wait for we.",3,"us.","for 後面用 us。"]],"3":[["mc","Sit with ___, Nana.",["me","I","my","I'm"],"with 後面用 me。"],["mc","Kai is next to ___.",["her","she","he","she's"],"to 後面用 her。"],["mc","This cake is for ___.",["them","they","their","there"],"for 後面用 them。"],["fix","Hu is behind I.",3,"me.","behind 後面用 me。"]],"4":[["mc","I can see ___, Nana.",["you","your","I","you're"],"you 前後都一樣。"],["mc","Look at the stone. Can you lift ___?",["it","its","it's","they"],"it 前後都一樣。"],["mc","Kai, Nana is looking for ___.",["you","your","I","you're"],"for 後面用 you。"],["fix","This is my pen. Don't take its.",6,"it.","受格還是 it，不是 its。"]]},"g7a_time":{"0":[["mc","What time ___ it? — It's ten o'clock.",["is","are","does","am"],"What time is it? 用 is。"],["mc","What ___ is it now? — It's two o'clock.",["time","day","date","clock"],"問幾點用 What time。"],["mc","What time is it? — It's ___.",["nine o'clock","nine clock","o'clock nine","nine time"],"幾點整：數字＋o'clock。"],["fix","What time are it?",2,"is","What time is it? 用 is。"]],"1":[["mc","The movie is ___ eight o'clock.",["at","in","on","to"],"在幾點用 at。"],["mc","We eat dinner ___ seven.",["at","in","on","to"],"在幾點用 at。"],["mc","Kai goes to bed ___ ten o'clock.",["at","in","on","to"],"在幾點用 at。"],["fix","I get up in six o'clock.",3,"at","在幾點用 at。"]],"2":[["mc","早上六點：six ___",["a.m.","p.m.","noon","night"],"早上（中午以前）用 a.m.。"],["mc","晚上十點：ten ___",["p.m.","a.m.","noon","morning"],"下午和晚上用 p.m.。"],["mc","I get up at ___.",["six a.m.","a.m. six","six o'clock a.m.","a.m. o'clock six"],"a.m. 放在數字後面，不和 o'clock 一起用。"],["mc","下午兩點：two ___",["p.m.","a.m.","noon","night"],"中午以後用 p.m.。"]],"3":[["mc","What ___ is it today? — It's Tuesday.",["day","time","date","clock"],"問星期幾用 What day。"],["mc","What day is it? — It's ___.",["Saturday","saturday","seven o'clock","July"],"星期幾要大寫。"],["mc","___ day is it today?",["What","Who","Where","How"],"問星期幾用 What day。"],["fix","What time is it today? — It's Sunday.",1,"day","問星期幾用 What day。"]],"4":[["mc","We have music ___ Friday.",["on","at","in","to"],"在星期幾用 on。"],["mc","Kai plays basketball ___ Sundays.",["on","at","in","to"],"在星期幾用 on。"],["mc","Is the party ___ Saturday?",["on","at","in","to"],"在星期幾用 on。"],["fix","We go to the zoo in Sunday.",5,"on","在星期幾用 on。"]],"5":[["mc","星期一",["Monday","monday","Sunday","sunday"],"星期一是 Monday，第一個字母大寫。"],["mc","星期六",["Saturday","saturday","Sunday","sunday"],"星期六是 Saturday，第一個字母大寫。"],["mc","Today is ___.",["Wednesday","wednesday","Wednesdays","wednesdays"],"星期第一個字母大寫，今天只有一天不加 s。"],["fix","We have English on monday.",4,"Monday.","星期第一個字母大寫。"]]},"g7a_there":{"0":[["mc","There ___ a dog under the table.",["is","are","am","has"],"一個用 There is。"],["mc","There ___ a big tree in the garden.",["is","are","am","has"],"一個用 There is。"],["mc","There is ___ in the box.",["a cake","cakes","two cakes","many cakes"],"There is 後面接一個。"],["fix","There are a pen on the desk.",1,"is","一個用 There is。"]],"1":[["mc","There ___ ten students in the room.",["are","is","am","has"],"兩個以上用 There are。"],["mc","There are three ___ on the desk.",["pens","pen","a pen","an pen"],"There are 後面接複數。"],["mc","There ___ many people at the party.",["are","is","am","has"],"people 是複數，用 There are。"],["fix","There is two dogs in the garden.",1,"are","兩個以上用 There are。"]],"2":[["mc","There ___ a dog in my house.",["isn't","aren't","don't","not"],"一個的否定用 There isn't。"],["mc","There ___ any students in the classroom.",["aren't","isn't","don't","not"],"複數的否定用 There aren't。"],["mc","There ___ a zoo near my house.",["isn't","aren't","doesn't","not"],"一個的否定用 There isn't。"],["fix","There don't any chairs here.",1,"aren't","There 的否定用 aren't，不用 don't。"]],"3":[["mc","___ there a dog in the garden?",["Is","Are","Do","Has"],"一個的問句用 Is there。"],["mc","Is there a pen on the desk? — Yes, there ___.",["is","are","has","isn't"],"Is there 就用 there is 回答。"],["mc","Is there a zoo near here? — No, there ___.",["isn't","aren't","doesn't","not"],"Is there 就用 there isn't 回答。"],["fix","Are there a cake on the table?",0,"Is","一個的問句用 Is there。"]],"4":[["mc","___ there any students in the gym?",["Are","Is","Do","Has"],"複數的問句用 Are there。"],["mc","Are there two beds in the room? — Yes, there ___.",["are","is","have","aren't"],"Are there 就用 there are 回答。"],["mc","Are there any trees near your house? — No, there ___.",["aren't","isn't","don't","not"],"Are there 就用 there aren't 回答。"],["fix","Is there many people in the gym?",0,"Are","people 是複數，用 Are there。"]],"5":[["mc","There ___ a cat in the box.",["is","has","have","are"],"「有」用 There is，不說 There has。"],["mc","Kai ___ two dogs.",["has","there are","there is","is"],"某人「擁有」用 has。"],["mc","There ___ many students in the gym.",["are","have","has","is"],"「有」用 There are，不說 There have。"],["fix","There has a big tree near my house.",1,"is","「有」用 There is，不說 There has。"]]},"g7a_date":{"0":[["mc","It is my ___ day at the new school.",["first","one","onest","firsts"],"第一 是 first。"],["mc","Lan is in the ___ room.",["second","two","twost","seconds"],"第二 是 second。"],["mc","Bo is the ___ boy at the door.",["third","three","threest","threed"],"第三 是 third。"],["fix","Today is the two day of the semester.",3,"second","第二要用序數 second。"]],"1":[["mc","The party is on May the ___.",["tenth","ten","tenst","tened"],"第十：ten 加 th。"],["mc","Hu's birthday is March the ___.",["fourth","four","fourst","fourd"],"第四：four 加 th。"],["mc","The exam is on June the ___.",["fourth","four","forth","fours"],"第四：four 加 th。"],["fix","The party is on April the ten.",6,"tenth.","日期要用序數 tenth。"]],"2":[["mc","第十",["tenth","tenst","tened","tens"],"ten 加 th。"],["mc","第三",["third","threest","threed","threes"],"第三 拼成 third。"],["mc","第一",["first","onest","oned","ones"],"第一 拼成 first。"],["fix","My birthday is May the forth.",5,"fourth.","第四 拼成 fourth，有 u。"]],"3":[["mc","What ___ is it today? — It's May the first.",["date","day","time","week"],"問日期用 date。"],["mc","What's the date today, Mom? — It's ___.",["April the tenth","Friday","ten o'clock","April the ten"],"日期：月份＋序數。"],["mc","___ the date today? — It's July the fourth.",["What's","When's","Where's","Who's"],"問日期：What's the date…?"],["fix","What's the date today? — It's May the two.",8,"second.","日期要用序數 second。"]],"4":[["mc","___ is the party? — It's on Friday.",["When","Where","Who","What"],"問什麼時候用 When。"],["mc","When ___ your mother's birthday?",["is","are","do","does"],"birthday 單數配 is。"],["mc","When ___ the exams?",["are","is","do","am"],"exams 複數配 are。"],["fix","When are your birthday?",1,"is","birthday 單數配 is。"]],"5":[["mc","Kai's birthday is ___ April.",["in","on","at","to"],"月份前面用 in。"],["mc","We have an exam ___ June.",["in","on","at","to"],"月份前面用 in。"],["mc","It is hot ___ July.",["in","on","at","to"],"月份前面用 in。"],["fix","The holiday is at July.",3,"in","月份前面用 in。"]],"6":[["mc","Nana's birthday is ___ March the third.",["on","in","at","to"],"有日期用 on。"],["mc","The holiday is ___ April the fourth.",["on","in","at","to"],"有日期用 on。"],["mc","We have a party ___ May the first.",["on","in","at","to"],"有日期用 on。"],["fix","The exam is at June the tenth.",3,"on","有日期用 on。"]],"7":[["mc","四月",["April","april","August","august"],"四月是 April，第一個字母大寫。"],["mc","一月",["January","january","June","june"],"一月是 January，第一個字母大寫。"],["mc","十二月",["December","december","November","november"],"十二月是 December，第一個字母大寫。"],["fix","The exam is in june.",4,"June.","月份第一個字母大寫。"]]},"g7b_pres":{"0":[["mc","I ___ my teeth at five.",["brush","brushes","brushing","am brush"],"I 配動詞原形。"],["mc","Hu and I ___ to school together.",["run","runs","running","are run"],"複數主詞配原形。"],["mc","They ___ rice every day.",["eat","eats","eating","are eat"],"they 配動詞原形。"],["fix","We gets up at five.",1,"get","we 配動詞原形。"]],"1":[["mc","Hu ___ a big lunch every day.",["eats","eat","eating","is eat"],"Hu 是他，動詞加 s。"],["mc","The PE teacher ___ in her notebook.",["writes","write","writing","is write"],"單數主詞，動詞加 s。"],["mc","Lan ___ her room every Sunday.",["cleans","clean","cleaning","is clean"],"Lan 是她，動詞加 s。"],["fix","Nana like tea.",1,"likes","Nana 是她，動詞加 s。"]],"2":[["mc","Hu ___ the dishes after dinner.",["washes","washs","wash","washing"],"sh 結尾加 es。"],["mc","Mi ___ TV every night.",["watches","watchs","watch","watching"],"ch 結尾加 es。"],["mc","Kai ___ his teeth at five.",["brushes","brushs","brush","brushing"],"sh 結尾加 es。"],["fix","Nana gos to the market on Sunday.",1,"goes","o 結尾加 es。"]],"3":[["mc","Nana ___ English every night.",["studies","studys","study","studyes"],"子音＋y：去 y 加 ies。"],["mc","Mi ___ to help her mother.",["tries","trys","try","tryes"],"子音＋y：去 y 加 ies。"],["mc","Kai ___ tennis on Sunday.",["plays","plaies","play","playes"],"母音＋y：直接加 s。"],["fix","Hu's mother worrys about him.",2,"worries","子音＋y：去 y 加 ies。"]],"4":[["mc","Wei ___ a fire stone.",["has","have","haves","is have"],"he 配 has。"],["mc","Kai and Hu ___ PE class today.",["have","has","haves","are have"],"複數主詞配 have。"],["mc","I ___ a cellphone.",["have","has","haves","am have"],"I 配 have。"],["fix","My mother have a red bag.",2,"has","單數主詞配 has。"]],"5":[["mc","We ___ have time for video games.",["don't","doesn't","aren't","not"],"we 用 don't。"],["mc","Nana ___ eat fish.",["doesn't","don't","isn't","not"],"she 用 doesn't。"],["mc","Hu doesn't ___ fast.",["run","runs","running","to run"],"doesn't 後面用原形。"],["fix","Kai don't have free time.",1,"doesn't","he 用 doesn't。"]],"6":[["mc","___ you play tennis?",["Do","Does","Are","Is"],"you 用 Do 問。"],["mc","___ Hu eat a lot?",["Does","Do","Is","Are"],"he 用 Does 問。"],["mc","Does Nana ___ a cellphone?",["have","has","having","to have"],"Does 後面用原形。"],["fix","Do Kai get up at five?",0,"Does","Kai 是他，用 Does 問。"]],"7":[["mc","Does Hu like soccer? — Yes, he ___.",["does","do","is","likes"],"Does 問，does 答。"],["mc","Do you have a dog? — No, I ___.",["don't","doesn't","am not","not"],"Do 問，don't 答。"],["mc","Does Mi play the piano? — No, she ___.",["doesn't","don't","isn't","not"],"Does 問，doesn't 答。"],["mc","Do Kai and Hu go to school together? — Yes, they ___.",["do","does","are","go"],"Do 問，do 答。"]]},"g7b_freq":{"0":[["mc","「常常」是哪一個？",["often","seldom","never","always"],"often＝常常。"],["mc","「有時候」是哪一個？",["sometimes","always","never","usually"],"sometimes＝有時候。"],["mc","「總是」是哪一個？",["always","never","seldom","sometimes"],"always＝總是。"],["mc","「從不」是哪一個？",["never","often","usually","sometimes"],"never＝從不。"]],"1":[["mc","Hu ___ breakfast at six.",["usually has","has usually","usually have","have usually"],"頻率副詞放一般動詞前。"],["mc","哪一句正確？",["Nana sometimes eats fish.","Nana eats sometimes fish.","Sometimes Nana fish eats.","Nana sometimes eat fish."],"頻率副詞放一般動詞前。"],["mc","We ___ to school.",["often walk","walk often","often walks","walks often"],"頻率副詞放一般動詞前。"],["order","Hu usually plays soccer after school.","頻率副詞放一般動詞前。"]],"2":[["mc","Kai ___ the last one.",["is always","always is","always are","are always"],"頻率副詞放 be 動詞後。"],["mc","哪一句是對的？",["Hu is usually hungry.","Hu usually is hungry.","Usually Hu hungry is.","Hu is hungry usually is."],"頻率副詞放 be 動詞後。"],["mc","They ___ late for school.",["are never","never are","is never","never is"],"頻率副詞放 be 動詞後。"],["order","Nana is sometimes tired.","頻率副詞放 be 動詞後。"]],"3":[["mc","How ___ does Kai clean the gym? — Every day.",["often","old","many","long"],"問多常：How often。"],["mc","How often ___ you play tennis?",["do","does","are","is"],"you 用 do。"],["mc","How often does Hu play soccer? — ___ a day.",["Twice","Two","Second","Both"],"兩次＝twice。"],["fix","How often do Hu go to the gym?",2,"does","Hu 是他，用 does。"]],"4":[["mc","一天一次：___ a day",["once","one","first","twice"],"一次＝once。"],["mc","一年兩次：___ a year",["twice","two","second","once"],"兩次＝twice。"],["mc","一週四次：four ___ a week",["times","time","once","twice"],"三次以上用「數字＋times」。"],["fix","Kai cleans the gym two a week.",4,"twice","兩次＝twice。"]]},"g7b_which":{"0":[["mc","___ girl is Nana?",["Which","Who","Where","How"],"哪一個用 Which＋名詞。"],["mc","Which ___ do you want?",["cake","a cake","the cake","an cake"],"Which 後面直接接名詞。"],["mc","___ team is Hu on?",["Which","Who","Where","How"],"哪一隊用 Which。"],["fix","Which rooms is your favorite?",1,"room","配 is 要用單數 room。"]],"1":[["mc","Which is better, the cake ___ the bread?",["or","and","but","so"],"二選一用 or。"],["mc","___ do you want, juice or tea?",["Which","Where","How","When"],"A 或 B 用 Which 問。"],["mc","Which sport do you like, tennis ___ soccer?",["or","and","but","so"],"二選一用 or。"],["fix","Which is taller, Hu and Kai?",4,"or","二選一用 or。"]],"2":[["mc","Which glove is yours? — The blue ___.",["one","ones","it","glove one"],"單數用 one 代替。"],["mc","Which do you want, juice or tea? — ___",["Tea, please.","Yes, I do.","No, I don't.","Yes, please."],"Which 不用 Yes/No 答。"],["mc","Which pens are Kai's? — The long ___.",["ones","one","it","pen"],"複數用 ones 代替。"],["mc","Which is taller, Hu or Kai? — ___",["Hu is.","Yes, he is.","No, he isn't.","Yes, Hu."],"直接說選哪個。"]]},"g7b_count":{"0":[["mc","Kai has two ___.",["dogs","dog","a dog","doges"],"two 後面名詞加 s。"],["mc","Nana eats ___ apple.",["an","a","some a","two"],"母音開頭用 an。"],["mc","There are three ___ in the box.",["eggs","egg","an egg","egges"],"three 後面名詞加 s。"],["fix","Hu has four pen.",3,"pens.","four 後面名詞加 s。"]],"1":[["mc","Hu wants some ___.",["water","waters","a water","an water"],"water 不可數，不加 s。"],["mc","There is ___ bread on the table.",["some","a","an","two"],"bread 不可數，不加 a。"],["mc","Kai drinks ___ every morning.",["milk","milks","a milk","an milk"],"milk 不可數，不加 a、不加 s。"],["fix","We need some rices.",3,"rice.","rice 不可數，不加 s。"]],"2":[["mc","How ___ students are in the class?",["many","much","often","old"],"可數名詞用 How many。"],["mc","How many ___ does Hu have?",["dogs","dog","a dog","doges"],"How many 後面接複數。"],["mc","How many ___ do you want?",["apples","apple","an apple","applees"],"How many 後面接複數。"],["fix","How much pens do you have?",1,"many","可數名詞用 How many。"]],"3":[["mc","How ___ water do you drink?",["much","many","often","old"],"不可數名詞用 How much。"],["mc","How much ___ is in the box?",["rice","rices","a rice","eggs"],"How much 接不可數名詞。"],["mc","How ___ juice do we have?",["much","many","often","long"],"不可數名詞用 How much。"],["fix","How many bread do you want?",1,"much","不可數名詞用 How much。"]],"4":[["mc","I want a ___ of water.",["glass","piece","glasses","pieces"],"一杯水：a glass of water。"],["mc","Kai eats two ___ of cake.",["pieces","piece","pieces of","glasses"],"兩塊：two pieces of。"],["mc","Nana drinks two ___ of milk.",["glasses","glass","pieces","piece"],"兩杯：two glasses of。"],["fix","I want three piece of cake.",3,"pieces","三塊要用 pieces。"]],"5":[["mc","There are a ___ apples on the table.",["few","little","much","lot"],"可數用 a few。"],["mc","We need a ___ water.",["little","few","many","lot"],"不可數用 a little。"],["mc","Hu eats a lot ___ bread.",["of","many","much","a"],"a lot of 兩種都能用。"],["fix","Nana has a little friends.",3,"few","friends 可數，用 a few。"]]},"g7b_whose":{"0":[["mc","___ cellphone is this?",["Whose","Who","Who's","Where"],"問誰的用 Whose。"],["mc","Whose dog ___ that?",["is","are","am","do"],"dog 單數配 is。"],["mc","___ gloves are these? — They're Wei's.",["Whose","Who","Who's","What"],"問誰的用 Whose。"],["fix","Who cake is this?",0,"Whose","問誰的用 Whose。"]],"1":[["mc","___ that girl? — She's Nana.",["Who's","Whose","Who","Which"],"Who's 就是 Who is。"],["mc","___ cat is that? — It's Mi's.",["Whose","Who's","Who","How"],"誰的貓：Whose。"],["mc","___ at the door?",["Who's","Whose","Which","What"],"Who's 就是 Who is。"],["fix","Whose your friend?",0,"Who's","這裡是 Who is，要寫 Who's。"]],"2":[["mc","Whose cellphone is this? — It's ___.",["mine","my","me","I"],"我的東西：mine。"],["mc","That is ___ dog.",["my","mine","me","I"],"後面有名詞用 my。"],["mc","The blue pen is ___.",["mine","my","me","I"],"後面沒有名詞用 mine。"],["fix","This cake is my.",3,"mine.","後面沒有名詞用 mine。"]],"3":[["mc","Is this cellphone ___, Kai?",["yours","your","you","you's"],"你的東西：yours。"],["mc","Mi has a cat. The cat is ___.",["hers","her","she","her's"],"她的東西：hers。"],["mc","Hu has a ball. The ball is ___.",["his","he","him","he's"],"他的東西：his。"],["fix","The red bag is her.",4,"hers.","她的東西：hers。"]],"4":[["mc","This classroom is ___.",["ours","our","us","we"],"我們的東西：ours。"],["mc","Kai and Hu have a ball. The ball is ___.",["theirs","their","them","they"],"他們的東西：theirs。"],["mc","Those dogs are ___.",["theirs","their","them","there"],"他們的東西：theirs。"],["fix","The black cats are their.",4,"theirs.","他們的東西：theirs。"]]},"g7b_past":{"0":[["mc","Nana ___ tired last night.",["was","were","is","are"],"she 的過去式用 was。"],["mc","The room ___ dirty yesterday.",["was","were","is","be"],"單數過去用 was。"],["mc","Kai ___ in the gym an hour ago.",["was","were","is","are"],"he 的過去式用 was。"],["fix","Hu were late yesterday.",1,"was","he 的過去式用 was。"]],"1":[["mc","Kai and Hu ___ in the rain yesterday.",["were","was","are","is"],"複數過去用 were。"],["mc","The toilet seats ___ very dirty last week.",["were","was","are","is"],"複數過去用 were。"],["mc","___ you at home last night?",["Were","Was","Are","Did"],"you 的過去式用 were。"],["fix","They was in the kitchen last night.",1,"were","they 的過去式用 were。"]],"2":[["mc","Hu ___ up at the sky an hour ago.",["looked","look","looks","looking"],"過去的事加 ed。"],["mc","Kai ___ the gym yesterday.",["cleaned","clean","cleans","cleaning"],"過去的事加 ed。"],["mc","The students ___ baseball last week.",["played","play","plays","playing"],"過去的事加 ed。"],["fix","Nana want a cake yesterday.",1,"wanted","過去的事加 ed。"]],"3":[["mc","Nana ___ the cake last week.",["liked","likeed","like","likes"],"e 結尾只加 d。"],["mc","We ___ in Rain Town last year.",["lived","liveed","live","lives"],"e 結尾只加 d。"],["mc","We ___ the kitchen yesterday.",["used","useed","use","uses"],"e 結尾只加 d。"],["fix","The teacher moveed the desk.",2,"moved","e 結尾只加 d。"]],"4":[["mc","Kai ___ English last night.",["studied","studyed","study","studies"],"子音＋y：去 y 加 ied。"],["mc","Nana ___ again yesterday.",["tried","tryed","try","tries"],"子音＋y：去 y 加 ied。"],["mc","Hu ___ soccer last week.",["played","plaied","play","plays"],"母音＋y：直接加 ed。"],["fix","Mi's mother worryed about her.",2,"worried","子音＋y：去 y 加 ied。"]],"5":[["mc","Nana ___ the ball yesterday.",["stopped","stoped","stop","stops"],"短音＋子音：重複字尾再加 ed。"],["mc","We ___ in the market yesterday.",["shopped","shoped","shop","shops"],"短音＋子音：重複字尾再加 ed。"],["mc","Hu ___ on a stone yesterday.",["stepped","steped","step","steps"],"短音＋子音：重複字尾再加 ed。"],["fix","The bus stoped at the school.",2,"stopped","短音＋子音：重複字尾再加 ed。"]],"6":[["mc","Kai ___ hit the ball yesterday.",["didn't","wasn't","doesn't","don't"],"過去否定用 didn't。"],["mc","Nana didn't ___ fish last night.",["eat","ate","eats","eating"],"didn't 後面用原形。"],["mc","We ___ go to school last Sunday.",["didn't","weren't","don't","doesn't"],"過去否定用 didn't。"],["fix","Hu didn't went home.",2,"go","didn't 後面用原形。"]],"7":[["mc","___ Nana phone you last night?",["Did","Was","Does","Is"],"問過去的事用 Did。"],["mc","Did Kai ___ the gym yesterday?",["clean","cleaned","cleans","cleaning"],"Did 後面用原形。"],["mc","Did you see Wei? — Yes, I ___.",["did","do","was","saw"],"Did 問，did 答。"],["fix","Did Hu played soccer?",2,"play","Did 後面用原形。"]]},"g7b_irr":{"0":[["mc","Nana ___ to the market yesterday.",["went","goed","go","goes"],"go 的過去式是 went。"],["mc","Hu ___ to Kai's house last night.",["came","comed","come","comes"],"come 的過去式是 came。"],["mc","My father ___ home late last night.",["came","comed","come","comes"],"come 的過去式是 came。"],["fix","Lan comed to school early.",1,"came","come 的過去式是 came。"]],"1":[["mc","Nana ___ Kai at the market yesterday.",["saw","seed","see","sees"],"see 的過去式是 saw。"],["mc","We ___ a black cat last night.",["saw","seed","see","seen"],"see 的過去式是 saw。"],["mc","I ___ Wei in the gym an hour ago.",["saw","seed","see","sees"],"see 的過去式是 saw。"],["fix","Hu see a big fish yesterday.",1,"saw","過去的事，see 要改成 saw。"]],"2":[["mc","Nana ___ a bath last night.",["took","taked","take","takes"],"take 的過去式是 took。"],["mc","Hu ___ a new ball last week.",["got","getted","get","gets"],"get 的過去式是 got。"],["mc","I ___ home late yesterday.",["got","getted","get","gets"],"get 的過去式是 got。"],["fix","Kai getted up at five.",1,"got","get 的過去式是 got。"]],"3":[["mc","Hu ___ Kai a story last night.",["told","said","talked","spoke"],"告訴某人用 told，後面直接接人。"],["mc","Kai ___ goodbye and left.",["said","sayed","say","says"],"say 的過去式是 said。"],["mc","Hu ___ sorry to Nana yesterday.",["said","sayed","say","says"],"say 的過去式是 said。"],["fix","Nana sayed yes.",1,"said","say 的過去式是 said。"]],"4":[["mc","Kai ___ to school this morning.",["ran","runned","run","runs"],"run 的過去式是 ran。"],["mc","Hu ___ next to Nana yesterday.",["sat","sitted","sit","sits"],"sit 的過去式是 sat。"],["mc","We ___ on the floor last night.",["sat","sitted","sit","sits"],"sit 的過去式是 sat。"],["fix","The dog runned after the ball.",2,"ran","run 的過去式是 ran。"]],"5":[["mc","Nana ___ Kai a cake yesterday.",["gave","gived","give","gives"],"give 的過去式是 gave。"],["mc","Hu ___ his ball to school last week.",["brought","bringed","bring","brings"],"bring 的過去式是 brought。"],["mc","My mother ___ a cake to the party yesterday.",["brought","bringed","bring","brings"],"bring 的過去式是 brought。"],["fix","Kai gived the stone to the teacher.",1,"gave","give 的過去式是 gave。"]],"6":[["mc","Kai ___ a red stone yesterday.",["found","finded","find","finds"],"find 的過去式是 found。"],["mc","Kai ___ every fight last month.",["lost","losed","lose","loses"],"lose 的過去式是 lost。"],["mc","Nana ___ her cellphone last week.",["lost","losed","lose","loses"],"lose 的過去式是 lost。"],["fix","Hu finded his dog.",1,"found","find 的過去式是 found。"]],"7":[["mc","Kai ___ his homework last night.",["did","doed","do","does"],"do 的過去式是 did。"],["mc","We ___ breakfast at six yesterday.",["had","haved","have","has"],"have 的過去式是 had。"],["mc","Nana ___ a cake last week.",["made","maked","make","makes"],"make 的過去式是 made。"],["fix","Hu doed the dishes.",1,"did","do 的過去式是 did。"]]},"g7b_why":{"0":[["mc","___ is Nana crying?",["Why","Who","What","Which"],"問原因用 Why。"],["mc","Why ___ Hu running so fast?",["is","are","does","do"],"Hu 是單數，進行式配 is。"],["mc","___ did Kai go home early?",["Why","Who","Which","What"],"問為什麼用 Why。"],["fix","Why does Li likes tea?",3,"like","does 後面動詞用原形。"]],"1":[["mc","Why is Nana late? — ___ she missed the bus.",["Because","So","But","Or"],"回答 Why 用 Because。"],["mc","Why are you so hot? — Because it ___ very hot today.",["is","are","am","be"],"it 配 is。"],["mc","Why do you like Li? — Because she ___ kind.",["is","are","am","be"],"she 配 is。"],["mc","Why did Bo run? — ___ he was late.",["Because","So","Why","And"],"回答 Why 用 Because。"]],"2":[["mc","Kai can't sleep ___ he is sick.",["because","so","or","but"],"because 後面接原因。"],["mc","I like Li ___ she is kind.",["because","so","or","but"],"because 後面接原因。"],["mc","We didn't go out ___ it was cold.",["because","so","or","but"],"because 後面接原因。"],["mc","Hu ate three pancakes ___ he was very hungry.",["because","so","or","but"],"because 後面接原因。"]],"3":[["mc","Kai was sick, ___ he went to bed.",["so","because","or","but"],"so 後面接結果。"],["mc","Li was tired, ___ she went to bed early.",["so","because","or","why"],"so 後面接結果。"],["mc","It was cold, ___ Nana went back to bed.",["so","because","or","why"],"so 後面接結果。"],["mc","選出正確的句子",["Kai was tired, so he slept.","Because Kai was tired, so he slept.","So Kai was tired, he slept.","Kai was tired, so because he slept."],"because 和 so 不能一起用。"]]},"g8a_wthr":{"0":[["mc","___ the weather like in Taipei?",["What's","How's","Who's","Where's"],"What's the weather like? 不能用 How's 配 like。"],["mc","How ___ the weather yesterday?",["was","is","were","did"],"yesterday 用過去式 was。"],["mc","___ is the weather today? — It's sunny.",["How","Who","Where","Which"],"問天氣用 How is the weather?"],["mc","What will the weather be ___ tomorrow?",["like","how","is","it"],"What…like? 問天氣怎樣。"]],"1":[["mc","How was the weather? — It ___ windy.",["was","were","is it","had"],"天氣用 It＋be 動詞，過去用 was。"],["mc","It's very ___ today. Put on your coat.",["cold","cloud","wind","rain"],"It's 後面接形容詞。"],["mc","It was ___ and hot in the summer.",["sunny","sun","suns","a sun"],"It was 後面接形容詞 sunny。"],["fix","Yesterday it was very wind.",4,"windy.","be 動詞後面要用形容詞 windy。"]],"2":[["mc","It's ___ today. I can't see the sun.",["cloudy","cloud","cloudly","clouds"],"cloud 加 y 變 cloudy。"],["mc","It's ___. Hold your hat!",["windy","wind","windly","winds"],"wind 加 y 變 windy。"],["mc","It was ___ in the morning. The sky was blue.",["sunny","sun","suns","sunly"],"sun 要重複 n 再加 y：sunny。"],["fix","It's very cloudly today.",2,"cloudy","cloud 直接加 y：cloudy。"]]},"g8a_give":{"0":[["mc","Li gave ___ a bottle of tea.",["Kai","to Kai","for Kai","at Kai"],"give＋人＋東西，人前面不加 to。"],["mc","Nana gave ___ a cake.",["us","we","our","to we"],"give 後面的人用受格 us。"],["mc","Hu gave ___ his coat.",["me","I","my","to I"],"give 後面的人用受格 me。"],["fix","He gave I a gift.",2,"me","give 後面的人用受格 me。"]],"1":[["mc","Kai gave the box ___ Nana.",["to","for","at","with"],"give＋東西＋to＋人。"],["mc","Hu sent a message ___ Li.",["to","for","at","of"],"send＋東西＋to＋人。"],["mc","Please give this card ___ your teacher.",["to","for","at","with"],"give＋東西＋to＋人。"],["fix","Nana gave her cake for Bo.",4,"to","give＋東西＋to＋人。"]],"2":[["mc","Li made tea ___ Kai.",["for","to","at","of"],"make＋東西＋for＋人。"],["mc","Dad bought a new coat ___ me.",["for","to","at","with"],"buy＋東西＋for＋人。"],["mc","Hu cooked noodles ___ his friends.",["for","to","at","of"],"cook＋東西＋for＋人。"],["fix","Nana made a cake to Mi.",4,"for","make＋東西＋for＋人。"]],"3":[["mc","This is Kai's bag. Please give ___.",["it to him","him it","to him it","it him"],"it 不能放中間，要說 give it to him。"],["mc","I have your toys. I'll send ___.",["them to you","you them","to you them","them you"],"them 不能放中間，要說 send them to you。"],["mc","選出正確的句子（it 放哪裡？）",["Nana gave it to Bo.","Nana gave Bo it.","Nana gave to Bo it.","Nana gave it Bo."],"it 要放前面，再接 to＋人。"],["order","Please give them to me.","them 放 give 後面，再接 to me。"]]},"g8a_when":{"0":[["mc","Nana laughed ___ she saw the cake.",["when","so","but","or"],"when＝當…的時候。"],["mc","___ Kai woke up, his fever was gone.",["When","So","But","Or"],"When 放句首，後面加逗號。"],["mc","I was happy ___ I got the coins.",["when","so","or","but"],"when＝當…的時候。"],["mc","Hu was ten ___ he came to the Center.",["when","so","or","but"],"when＝當…的時候。"]],"1":[["mc","Read the question ___ you answer it.",["before","after","so","but"],"先看題目再回答：before。"],["mc","Put on your shoes ___ you go out.",["before","after","so","but"],"出門之前先穿鞋：before。"],["mc","___ Kai left, he said goodbye to Li.",["Before","So","But","Or"],"離開之前道別：Before。"],["mc","Think ___ you speak.",["before","after","so","or"],"說話之前先想：before。"]],"2":[["mc","Kai felt better ___ he had the tea.",["after","before","so","or"],"喝了茶之後才好一點：after。"],["mc","Kai's fever was gone ___ he slept for twelve hours.",["after","before","so","or"],"睡了之後燒才退：after。"],["mc","We were all tired ___ the long walk.",["after","before","so","or"],"走完之後很累：after。"],["mc","___ the test, Kai got ten coins.",["After","Before","So","Or"],"考完之後才拿到錢：After。"]],"3":[["mc","I'll call you after I ___ dinner.",["eat","will eat","ate","eating"],"after 子句用現在式代替未來。"],["mc","When Li ___ here, we will start.",["comes","will come","came","come"],"when 子句用現在式，Li 配 comes。"],["mc","Kai will sleep before Hu ___ back.",["comes","will come","came","coming"],"before 子句用現在式，不用 will。"],["fix","We will go home after the rain will stop.",7,"（拿掉 will）","after 子句用現在式，不用 will。"]]},"g8a_pastprog":{"0":[["mc","Nana ___ making a cake at five yesterday.",["was","were","is","did"],"Nana 單數，過去進行式用 was。"],["mc","Hu was ___ in the river.",["swimming","swim","swam","swims"],"was 後面接 V-ing。"],["mc","I ___ reading then.",["was","were","am","did"],"I 配 was，then 指那時候。"],["fix","Li was drink tea in the kitchen.",2,"drinking","was 後面要接 V-ing。"]],"1":[["mc","Kai and Hu ___ running at six yesterday.",["were","was","are","did"],"兩個人用 were。"],["mc","The students were ___ for the test.",["studying","study","studied","studies"],"were 後面接 V-ing。"],["mc","We ___ waiting for the bus then.",["were","was","are","did"],"we 配 were。"],["fix","You was sleeping at nine.",1,"were","you 配 were。"]],"2":[["mc","___ Kai studying at eight last night?",["Was","Were","Did","Does"],"Kai 單數，問句把 Was 放前面。"],["mc","They ___ playing. They were reading.",["weren't","wasn't","didn't","don't"],"they 的否定用 weren't。"],["mc","Was Li cooking? — Yes, she ___.",["was","were","did","is"],"用 Was 問，就用 was 回答。"],["fix","Was they talking about the test?",0,"Were","they 配 were。"]],"3":[["mc","Hu ___ swimming when it started to rain.",["was","is","did","were"],"正在做的事用 was＋V-ing。"],["mc","We were eating dinner when Li ___ in.",["came","comes","was come","come"],"突然發生的事用過去式。"],["mc","Kai was sleeping when Hu ___ him.",["called","calls","was call","call"],"突然發生的事用過去式。"],["fix","Nana was cook when Hu came home.",2,"cooking","was 後面要接 V-ing。"]]},"g8a_clock":{"0":[["mc","8:30 ＝ half ___ eight",["past","to","of","at"],"half past＝…點半。"],["mc","4:30 ＝ ___",["half past four","half to four","half past five","four half"],"4:30 是 half past four。"],["mc","11:30 ＝ half past ___",["eleven","twelve","ten","thirty"],"half past 後面接現在的鐘點。"],["fix","The class starts at half to nine.",5,"past","…點半用 half past。"]],"1":[["mc","3:15 ＝ a quarter ___ three",["past","to","of","half"],"過十五分用 a quarter past。"],["mc","6:15 ＝ ___",["a quarter past six","a quarter to six","half past six","a quarter past seven"],"6:15 是 a quarter past six。"],["mc","12:15 ＝ a quarter past ___",["twelve","one","eleven","fifteen"],"past 後面接現在的鐘點。"],["fix","It's 9:15. It's a quarter to nine.",5,"past","過十五分用 past。"]],"2":[["mc","2:45 ＝ a quarter ___ three",["to","past","of","half"],"差十五分用 a quarter to。"],["mc","9:45 ＝ a quarter to ___",["ten","nine","eleven","eight"],"to 後面接下一個鐘點。"],["mc","6:45 ＝ ___",["a quarter to seven","a quarter past six","a quarter to six","half past seven"],"6:45 差十五分到七點。"],["fix","It's 4:45. It's a quarter to four.",6,"five.","to 後面接下一個鐘點 five。"]]},"g8a_toing":{"0":[["mc","Kai needs ___ in bed.",["to stay","staying","stay","stayed"],"need 後面接 to V。"],["mc","Li decided ___ Kai.",["to help","helping","help","helped"],"decide 後面接 to V。"],["mc","We want ___ the tower.",["to see","seeing","see","saw"],"want 後面接 to V。"],["fix","Hu wants eat noodles.",2,"to eat","want 後面接 to V。"]],"1":[["mc","Hu enjoys ___ in the river.",["swimming","to swim","swim","swam"],"enjoy 後面接 V-ing。"],["mc","Kai finished ___ the tea.",["drinking","to drink","drink","drinks"],"finish 後面接 V-ing。"],["mc","Li enjoys ___ tea with Kai.",["drinking","to drink","drink","drinks"],"enjoy 後面接 V-ing。"],["fix","Nana enjoys cook for her friends.",2,"cooking","enjoy 後面接 V-ing。"]],"2":[["mc","It began ___.",["to rain","rain","rains","rained"],"begin＋to V 或 V-ing 都可以。"],["mc","Kai started ___ the box.",["opening","open","opens","opened to"],"start＋V-ing 或 to V 都可以。"],["mc","Hu likes ___ in the morning.",["running","run","runs","ran"],"like＋V-ing 或 to V 都可以。"],["fix","Nana began make a cake.",2,"to make","begin＋to V 或 V-ing，不能接原形。"]],"3":[["mc","Nana is good at ___ cakes.",["making","make","to make","made"],"介系詞 at 後面接 V-ing。"],["mc","Thanks for ___ me tea.",["giving","give","to give","gave"],"介系詞 for 後面接 V-ing。"],["mc","Kai went to bed after ___ the tea.",["drinking","drink","to drink","drinks"],"介系詞 after 後面接 V-ing。"],["fix","Hu is good at swim.",4,"swimming.","介系詞 at 後面接 V-ing。"]]},"g8a_itto":{"0":[["mc","___ pancakes is easy.",["Making","Make","Makes","Made"],"動詞當主詞要改成 V-ing。"],["mc","Running every morning ___ good for you.",["is","are","am","be"],"V-ing 當主詞算單數，用 is。"],["mc","___ too much candy is bad for your teeth.",["Eating","Eat","Eats","Ate"],"動詞當主詞要改成 V-ing。"],["fix","Learning English are fun.",2,"is","V-ing 當主詞算單數，用 is。"]],"1":[["mc","It is good ___ tea when you are sick.",["to drink","drink","drinks","to drinks"],"It is＋形容詞＋to V。"],["mc","___ is hard to find the box.",["It","This","That","He"],"虛主詞用 It。"],["mc","It is not easy ___ up early.",["to get","get","gets","got"],"It is＋形容詞＋to V。"],["fix","It is fun swim in the river.",3,"to swim","It is＋形容詞＋to V。"]],"2":[["mc","It is easy ___ Nana to make a cake.",["for","to","of","at"],"It is＋形容詞＋for＋人＋to V。"],["mc","It is hard for ___ to get up early.",["me","I","my","mine"],"for 後面用受格 me。"],["mc","It is important for Kai ___ in bed.",["to stay","staying","stay","stays"],"for＋人＋to V。"],["fix","It is hard for he to run fast.",4,"him","for 後面用受格 him。"]]},"g8a_trans":{"0":[["mc","Li goes home ___ train.",["by","on","take","in"],"by＋交通工具，不加 a / the。"],["mc","We came here ___ foot.",["on","by","with","in"],"走路是 on foot。"],["mc","Hu went to the city ___ bus.",["by","on","take","at"],"by＋交通工具。"],["fix","Nana goes to school by the bus.",5,"（拿掉 the）","by 後面直接接交通工具，不加 the。"]],"1":[["mc","Hu ___ a bike to the Center.",["rides","drives","takes by","by"],"騎腳踏車用 ride。"],["mc","Can you ___ a car?",["drive","ride","take by","by"],"開車用 drive。"],["mc","Li ___ the bus to school every day.",["takes","take","by","goes"],"搭公車用 take，Li 單數加 s。"],["fix","Kai drives a bike to school.",1,"rides","騎腳踏車用 ride。"]],"2":[["mc","___ does Li go to the market? — On foot.",["How","What","Where","When"],"問怎麼去用 How。"],["mc","How do you go home? — I ___ the bus.",["take","by","ride by","go"],"搭公車用 take the bus。"],["mc","How did Kai go to River City? — ___ train.",["By","On","Take","With"],"回答用 By＋交通工具。"],["fix","How do Nana go to school?",1,"does","Nana 單數，用 does。"]],"3":[["mc","Excuse me. How can I ___ to the market?",["get","go to","reach","take"],"How can I get to…? 問路。"],["mc","Go straight and ___ left.",["turn","turns","turning","to turn"],"祈使句用原形 turn。"],["mc","The station is ___ your left.",["on","in","at","by"],"在你的左邊：on your left。"],["mc","Excuse me. ___ is the station?",["Where","How","What","Who"],"問地點用 Where。"]]},"g8a_going":{"0":[["mc","Let's go ___ this weekend.",["shopping","shop","shops","shopped"],"go＋V-ing 去做某活動。"],["mc","Hu likes to go ___ in the river.",["swimming","swim","swims","swam"],"go＋V-ing 去做某活動。"],["mc","Do you want to go ___ with us?",["hiking","hike","hikes","hiked"],"go＋V-ing 去做某活動。"],["fix","Kai and Hu went fish last Sunday.",4,"fishing","go＋V-ing，要用 fishing。"]],"1":[["mc","Nana ___ shopping yesterday.",["went","go","goes","going"],"yesterday 用過去式 went。"],["mc","They ___ swimming every Sunday.",["go","goes","went to","going"],"they 現在式用 go。"],["mc","Will you ___ hiking tomorrow?",["go","went","going","goes"],"will 後面用原形 go。"],["fix","Hu go fishing every weekend.",1,"goes","Hu 單數，現在式用 goes。"]]},"g8a_will":{"0":[["mc","I will ___ you tomorrow.",["call","calls","called","calling"],"will 後面用原形。"],["mc","Don't worry. Kai ___ be fine.",["will","is","are","am"],"will＋原形 be。"],["mc","Li will ___ the tea for Kai.",["bring","brings","brought","bringing"],"will 後面用原形。"],["fix","Hu will helps you.",2,"help","will 後面用原形。"]],"1":[["mc","___ Nana make a cake tomorrow?",["Will","Does","Is","Did"],"tomorrow 用 Will 問。"],["mc","Don't worry. I ___ be late.",["won't","don't will","not will","isn't"],"will not 縮寫是 won't。"],["mc","Will Kai come? — Yes, he ___.",["will","does","is","did"],"用 Will 問，就用 will 回答。"],["mc","Will you go to the market tomorrow? — No, I ___.",["won't","don't","didn't","am not"],"用 Will 問，否定回答用 won't。"]],"2":[["mc","We're going to ___ the tower.",["visit","visiting","visited","visits"],"be going to 後面用原形。"],["mc","Nana ___ going to make a cake.",["is","are","am","will"],"Nana 配 is。"],["mc","I ___ going to call Li.",["am","is","are","will"],"I 配 am。"],["fix","Kai is going to studies tonight.",4,"study","be going to 後面用原形。"]],"3":[["mc","___ Hu going to swim?",["Is","Does","Will","Are"],"Hu 配 is，問句把 Is 放前面。"],["mc","They ___ going to play today.",["aren't","don't","won't","isn't"],"they 的否定用 aren't。"],["mc","Are you going to help Kai? — Yes, I ___.",["am","do","are","going"],"用 Are you 問，回答 I am。"],["fix","Are Nana going to come?",0,"Is","Nana 單數，用 Is。"]]},"g8a_spend":{"0":[["mc","Kai spends ten coins ___ tea every week.",["on","to","at","in"],"spend 錢 on 東西。"],["mc","Li spends a lot of time ___ letters.",["writing","to write","write","writes"],"spend 時間＋V-ing。"],["mc","I ___ two hours on my homework every day.",["spend","cost","take","pay on"],"人花時間用 spend。"],["fix","Hu spends an hour play basketball every day.",4,"playing","spend 時間＋V-ing。"]],"1":[["mc","This cake ___ one hundred dollars.",["costs","spends","pays","takes"],"東西花多少錢用 cost。"],["mc","The tea cost ___ ten dollars.",["me","I","my","mine"],"cost＋人（受格）＋錢。"],["mc","How much ___ the bike cost?",["did","was","were","is"],"問句用 did，cost 用原形。"],["fix","The bag spends me fifty dollars.",2,"cost","東西花多少錢用 cost。"]],"2":[["mc","Nana paid ___ the cake.",["for","on","to","at"],"pay for 東西。"],["mc","Kai ___ twenty dollars for the box.",["paid","payed","cost","spends for"],"pay 的過去式是 paid。"],["mc","Who will ___ for dinner?",["pay","cost","spend","take"],"付錢用 pay for。"],["fix","I paid ten coins on the tea.",4,"for","pay 錢 for 東西。"]],"3":[["mc","It ___ Nana two hours to make a cake.",["takes","spends","costs","pays"],"It takes＋人＋時間＋to V。"],["mc","It took me a week ___ the letter.",["to write","writing","write","writes"],"It takes＋人＋時間＋to V。"],["mc","It will ___ an hour to get there.",["take","spend","cost","pay"],"花時間用 It takes。"],["fix","It spends me ten minutes to walk home.",1,"takes","It takes＋人＋時間＋to V。"]],"4":[["mc","How ___ did you stay in River City?",["long","much","many","often"],"問多久用 How long。"],["mc","How long did Kai sleep? — ___ twelve hours.",["For","In","At","On"],"一段時間用 for。"],["mc","How long ___ it take to get to the Center?",["does","is","do","are"],"it 配 does。"],["mc","___ does it take to walk there? — Ten minutes.",["How long","How much","How many","How often"],"問多久用 How long。"]]},"g7b_cost":{"0":[["mc","How much ___ this kite?",["is","are","do","does"],"一個風箏（單數）用 is。"],["mc","How ___ is the milk tea? — It's fifty dollars.",["much","many","long","old"],"問價錢用 How much。"],["mc","How much is the bike? — ___ three hundred dollars.",["It's","They're","This","Its"],"一台腳踏車，回答用 It's。"],["fix","How many is this watch?",1,"much","問價錢用 How much，不是 How many。"]],"1":[["mc","How much ___ the apples?",["are","is","do","does"],"apples 是複數，用 are。"],["mc","How much are the socks? — ___ one hundred dollars.",["They're","It's","This","Its"],"socks 是複數，回答用 They're。"],["mc","How much ___ those pens?",["are","is","does","do"],"those pens 是複數，用 are。"],["fix","How much is the glasses?",2,"are","glasses 是複數，用 are。"]],"2":[["mc","How much ___ these shoes cost?",["do","does","is","are"],"these shoes 是複數，助動詞用 do。"],["mc","The bag ___ five hundred dollars.",["costs","is cost","costing","are cost"],"the bag 是單數，cost 加 s。"],["mc","How much did the bike ___?",["cost","costs","is cost","costing"],"did 後面接原形 cost。"],["fix","How much does the cake costs?",5,"cost?","does 後面接原形 cost。"]],"3":[["mc","This cup is too small. Can I have a big ___?",["one","ones","it","them"],"one 代替前面說的一個杯子。"],["mc","I lost my pencil. I need to buy a new ___.",["one","ones","it","them"],"買一枝新的，用 one。"],["mc","Which bike is yours? — The blue ___.",["one","ones","it","they"],"一台腳踏車，用 one。"],["fix","My bag is old. I want a new ones.",8,"one.","一個包包，用 one。"]],"4":[["mc","Those apples are small. I want the big ___.",["ones","one","it","them"],"ones 代替前面說的那些蘋果。"],["mc","My socks are dirty. Can I wear your clean ___?",["ones","one","it","them"],"socks 是複數，用 ones。"],["mc","Which pens are Kai's? — The black ___.",["ones","one","it","pen"],"pens 是複數，用 ones。"],["fix","These socks are dirty. I want clean one.",7,"ones.","socks 是複數，用 ones。"]]},"g8b_comp":{"0":[["mc","Kai is ___ than Mi.",["older","old","oldest","more old"],"比較兩個人，用 older than。"],["mc","The river is longer ___ the road.",["than","then","as","of"],"比較級後面接 than。"],["mc","My room is ___ than yours.",["cleaner","clean","cleanest","more clean"],"短的形容詞加 er。"],["fix","Hu is strong than Bo.",2,"stronger","比較要用比較級 stronger。"]],"1":[["mc","The cat is ___ than the dog.",["fatter","fater","fattest","more fat"],"短母音加子音，要重複字尾再加 er。"],["mc","This box is ___ than that one.",["heavier","heavyer","heaviest","more heavy"],"子音＋y，改 y 為 i 再加 er。"],["mc","Bo's bag is ___ than Kai's.",["larger","largeer","largest","more large"],"字尾有 e，只加 r。"],["fix","Today is hoter than yesterday.",2,"hotter","hot 要重複 t 再加 er。"]],"2":[["mc","This game is ___ than that one.",["more interesting","interestinger","most interesting","interesting"],"長的形容詞前面加 more。"],["mc","Math is more ___ than music for me.",["difficult","difficulter","difficulty","difficultly"],"more 後面接形容詞原級。"],["mc","Lan is ___ than her sister.",["more careful","carefuler","most careful","careful"],"careful 是長的字，用 more careful。"],["fix","This dress is expensiver than that one.",3,"more expensive","長的形容詞要用 more expensive。"]],"3":[["mc","My English is ___ than before.",["better","gooder","best","more good"],"good 的比較級是 better。"],["mc","His cold is ___ today than yesterday.",["worse","badder","worst","more bad"],"bad 的比較級是 worse。"],["mc","Bo has ___ friends than Kai.",["more","many","most","much"],"many 的比較級是 more。"],["fix","My cake is gooder than yours.",3,"better","good 的比較級是 better。"]],"4":[["mc","Mi is as ___ as a cat.",["quiet","quieter","quietest","more quiet"],"as 和 as 中間用原級。"],["mc","Bo is as strong ___ a bear.",["as","than","like","so"],"as…as 前後都用 as。"],["mc","This room is not as ___ as that one.",["big","bigger","biggest","more big"],"not as…as 中間用原級。"],["fix","Kai runs as faster as Nana.",3,"fast","as…as 中間要用原級 fast。"]]},"g8b_link":{"0":[["mc","The soup smells ___.",["good","well","is good","to good"],"smell 後面接形容詞。"],["mc","You look ___ today. Are you OK?",["tired","tiredly","is tired","to tired"],"look 後面接形容詞。"],["mc","The music sounds ___.",["beautiful","beautifully","is beautiful","to beautiful"],"sound 後面接形容詞。"],["fix","This bread tastes badly.",3,"bad.","taste 後面接形容詞 bad。"]],"1":[["mc","That cloud looks ___ a rabbit.",["like","as","to","for"],"看起來像＋名詞，用 look like。"],["mc","The water feels ___ ice.",["like","as","of","with"],"摸起來像＋名詞，用 feel like。"],["mc","His voice sounds ___ his father's.",["like","as","to","for"],"聽起來像＋名詞，用 sound like。"],["fix","Bo looks a bear in that coat.",1,"looks like","後面接名詞要用 look like。"]],"2":[["mc","The sky ___ dark last night.",["became","become","becomes","becoming"],"last night 是過去，用 became。"],["mc","The leaves turn ___ in fall.",["yellow","yellowly","yellows","to yellow"],"turn 後面接形容詞。"],["mc","Mi got ___ after the long day.",["hungry","hungrily","hunger","to hungry"],"get 後面接形容詞。"],["fix","The weather is getting warmly.",4,"warm.","get 後面接形容詞 warm。"]]},"g8b_sup":{"0":[["mc","Kai is the ___ of the three boys.",["youngest","younger","most young","young"],"三個以上比，用最高級 the youngest。"],["mc","This is the ___ river in Taiwan.",["longest","longer","most long","long"],"短的形容詞加 est。"],["mc","Hu is ___ boy in the village.",["the tallest","tallest the","the taller","the most tall"],"最高級前面要加 the。"],["fix","Today is the hotest day of the year.",3,"hottest","hot 要重複 t 再加 est。"]],"1":[["mc","This is the ___ game of all.",["most interesting","interestingest","more interesting","much interesting"],"長的形容詞用 the most。"],["mc","Lan is the most ___ student in her class.",["careful","carefulest","more careful","carefully"],"the most 後面接形容詞原級。"],["mc","That was the ___ test this year.",["most difficult","difficultest","more difficult","much difficult"],"difficult 是長的字，用 the most。"],["fix","Wei is the famousest boy in town.",3,"most famous","famous 的最高級是 the most famous。"]],"2":[["mc","Mom makes the ___ noodles in the world.",["best","goodest","better","most good"],"good 的最高級是 best。"],["mc","This is the ___ weather of the week.",["worst","baddest","worse","most bad"],"bad 的最高級是 worst。"],["mc","Kai is the ___ player on the team.",["best","better","goodest","most good"],"全隊裡最好，用 the best。"],["fix","That was the baddest movie of all.",3,"worst","bad 的最高級是 worst。"]],"3":[["mc","Nana is the fastest runner ___ the school.",["in","of","with","on"],"在一個地方或團體裡，用 in。"],["mc","This is the biggest box ___ the four.",["of","in","at","on"],"在幾個東西之中，用 of。"],["mc","Bo is the strongest ___ all the boys.",["of","in","at","on"],"all the boys 是一群人，用 of。"],["mc","Taipei 101 is the tallest building ___ Taipei.",["in","of","at","for"],"在一個地方裡，用 in。"]]},"g8b_self":{"0":[["mc","She made the dress ___.",["herself","himself","her","hers"],"she 的反身代名詞是 herself。"],["mc","You two can do it ___.",["yourselves","yourself","yourselfs","you"],"兩個人以上用 yourselves。"],["mc","The cat washed ___.",["itself","itselfs","it","its"],"it 的反身代名詞是 itself。"],["fix","He cooked the meal him.",4,"himself.","he 的反身代名詞是 himself。"]],"1":[["mc","I saw ___ in the water.",["myself","me","I","my"],"主詞和受詞同一人，用 myself。"],["mc","We were careful, but we hurt ___.",["ourselves","us","our","ours"],"主詞 we 和受詞同一人，用 ourselves。"],["mc","Can you see ___ in the window?",["yourself","you","your","yours"],"主詞和受詞同一人，用 yourself。"],["fix","We taught us to cook.",2,"ourselves","主詞和受詞同一群人，用 ourselves。"]],"2":[["mc","Bo carried the big box by ___.",["himself","him","his","he"],"by oneself＝自己一個人。"],["mc","The children enjoyed ___ at the beach.",["themselves","them","their","theirs"],"enjoy oneself＝玩得開心。"],["mc","Mi stayed at home by ___.",["herself","her","hers","she"],"by herself＝獨自。"],["fix","We enjoyed us at the party.",2,"ourselves","enjoy oneself，we 用 ourselves。"]]},"g8b_used":{"0":[["mc","Bo used to ___ in the mountains.",["live","living","lives","lived"],"used to 後面接原形。"],["mc","There ___ to be a big tree here.",["used","uses","use","using"],"以前常有，用 used to。"],["mc","Kai used to ___ afraid of dogs.",["be","being","is","was"],"used to 後面接原形 be。"],["fix","Lan used to walking to school.",3,"walk","used to 後面接原形 walk。"]],"1":[["mc","Did Nana ___ to play the piano?",["use","used","using","uses"],"Did 問句裡用 use to。"],["mc","Hu ___ use to eat vegetables.",["didn't","doesn't","wasn't","isn't"],"used to 的否定用 didn't use to。"],["mc","We didn't ___ to have a car.",["use","used","using","uses"],"didn't 後面用 use to。"],["fix","Did they used to play here?",2,"use","Did 問句裡用 use to。"]]},"g8b_adv":{"0":[["mc","The girl smiled ___.",["happily","happy","happier","is happy"],"修飾動詞用副詞 happily。"],["mc","Please read the story ___.",["carefully","careful","more careful","is careful"],"修飾動詞用副詞 carefully。"],["mc","Lan sang ___.",["beautifully","beautiful","more beautiful","is beautiful"],"修飾動詞用副詞 beautifully。"],["fix","Lan closed the door quiet.",4,"quietly.","修飾動詞要用副詞 quietly。"]],"1":[["mc","Kai plays basketball very ___.",["well","good","goodly","wellly"],"good 的副詞是 well。"],["mc","The students study ___ every day.",["hard","hardly","harding","hards"],"努力地用 hard，hardly 是幾乎不。"],["mc","Mi ate her lunch ___.",["happily","happyly","happy","happier"],"子音＋y，改 y 為 i 再加 ly。"],["fix","Bo can swim very fastly.",4,"fast.","fast 的副詞還是 fast。"]],"2":[["mc","Bo runs ___ than Kai.",["faster","more fast","fastly","fastest"],"fast 的比較級是 faster。"],["mc","Lan works ___ carefully than her brother.",["more","most","much","very"],"ly 的副詞比較用 more。"],["mc","Nana sings ___ of all the girls.",["the best","the most good","better","the goodest"],"well 的最高級是 the best。"],["fix","Mi speaks slowlier than Kai.",2,"more slowly","slowly 的比較級是 more slowly。"]]},"g8b_cause":{"0":[["mc","Dad let us ___ TV.",["watch","to watch","watching","watches"],"let＋人＋原形。"],["mc","Please let ___ go home.",["us","we","our","ours"],"let 後面接受詞 us。"],["mc","Let the dog ___ in the house.",["sleep","to sleep","sleeping","sleeps"],"let＋受詞＋原形。"],["fix","Mom lets me playing outside.",3,"play","let＋人＋原形 play。"]],"1":[["mc","Zhou made the class ___ the room.",["clean","to clean","cleaning","cleaned"],"make＋人＋原形。"],["mc","The rain made ___ stay inside.",["us","we","our","ours"],"make 後面接受詞 us。"],["mc","Dad made Bo ___ his homework.",["finish","to finish","finishing","finishes"],"make＋人＋原形。"],["fix","Mom made Kai washing the dishes.",3,"wash","make＋人＋原形 wash。"]],"2":[["mc","I'll have Kai ___ you the way.",["show","to show","showing","shows"],"have＋人＋原形。"],["mc","Mom had me ___ some eggs.",["buy","to buy","buying","buys"],"have＋人＋原形。"],["mc","Zhou had ___ read the story.",["us","we","our","ours"],"have 後面接受詞 us。"],["fix","Please have Bo to call me.",3,"（拿掉 to）","have＋人＋原形，不加 to。"]],"3":[["mc","The long walk made Kai ___.",["tired","tiredly","is tired","to tired"],"make＋人＋形容詞。"],["mc","His story made us ___.",["happy","happily","is happy","to happy"],"make＋人＋形容詞。"],["mc","The sun made the room ___.",["hot","hotly","is hot","to hot"],"make＋受詞＋形容詞。"],["fix","The music made her sadly.",4,"sad.","make＋人＋形容詞 sad。"]]},"g8b_sense":{"0":[["mc","I saw Bo ___ the box.",["open","to open","opens","opened"],"see＋人＋原形，看到整件事。"],["mc","We heard ___ laugh.",["them","they","their","theirs"],"hear 後面接受詞 them。"],["mc","We watched the sun ___.",["go down","to go down","goes down","went down"],"watch＋受詞＋原形。"],["fix","Mi heard Lan to close the door.",3,"（拿掉 to）","感官動詞＋人＋原形，不加 to。"]],"1":[["mc","I heard Nana ___ in her room.",["singing","to sing","sings","sang"],"正在做，用 V-ing。"],["mc","Bo saw the birds ___ over the lake.",["flying","to fly","flies","flew"],"看到正在飛，用 V-ing。"],["mc","Can you hear the baby ___?",["crying","to cry","cries","cried"],"聽到正在哭，用 V-ing。"],["fix","Kai saw Mi to play in the garden.",3,"playing","感官動詞＋人＋V-ing，不加 to。"]]},"g8b_must":{"0":[["mc","It's late. You should ___ to bed.",["go","to go","going","goes"],"should 後面接原形。"],["mc","You ___ watch so much TV.",["shouldn't","don't should","not should","should not to"],"不應該用 shouldn't＋原形。"],["mc","Kai should ___ more water.",["drink","drinks","to drink","drinking"],"should 後面接原形。"],["fix","She should to see a doctor.",2,"（拿掉 to）","should 後面直接接原形。"]],"1":[["mc","We must ___ our hands before lunch.",["wash","to wash","washing","washes"],"must 後面接原形。"],["mc","Bo ___ finish his work today.",["must","musts","must to","is must"],"must 不加 s，後面接原形。"],["mc","You must ___ careful on the road.",["be","are","to be","being"],"must 後面接原形 be。"],["fix","Lan must goes home now.",2,"go","must 後面接原形 go。"]],"2":[["mc","You ___ eat in class. It's a rule.",["mustn't","not must","don't must","must not to"],"不准用 mustn't＋原形。"],["mc","We mustn't ___ in the library.",["talk","to talk","talking","talks"],"mustn't 後面接原形。"],["mc","Kai ___ play with fire. It's dangerous.",["mustn't","doesn't must","must","not must"],"不准用 mustn't。"],["fix","You mustn't to open that box.",2,"（拿掉 to）","mustn't 後面直接接原形。"]]},"g8b_if":{"0":[["mc","If Kai ___ early, he will catch the bus.",["gets up","will get up","got up","getting up"],"if 子句用現在式代替未來。"],["mc","If it is sunny, we ___ go to the beach.",["will","are","were","did"],"主要句用 will。"],["mc","If you ___ hard, you will pass the test.",["study","will study","studied","studying"],"if 子句用現在式。"],["fix","If Kai studied hard, he will pass.",2,"studies","if 子句用現在式 studies。"]],"1":[["mc","If you are hungry, ___ some bread.",["eat","eats","eating","ate"],"祈使句用原形開頭。"],["mc","If it rains, ___ your umbrella.",["take","takes","taking","took"],"祈使句用原形開頭。"],["mc","If you see Bo, ___ hello for me.",["say","says","saying","said"],"祈使句用原形開頭。"],["fix","If you are cold, puts on a coat.",4,"put","祈使句用原形 put。"]],"2":[["mc","哪一句是對的？",["If you are late, Zhou will be angry.","If you are late Zhou, will be angry.","Zhou will be angry, if you are late.","If you will be late, Zhou is angry."],"if 放前面，後面加逗號。"],["mc","哪一句的逗號用得對？",["Kai will help you if you ask him.","Kai will help you, if you ask him.","Kai will help you if you will ask him.","If you ask him Kai, will help you."],"if 放後面，不用加逗號。"],["mc","I will call you ___ I have time.",["if","so","but","or"],"如果有空，用 if。"],["mc","哪一句沒有錯？",["If Bo comes, we will play ball.","If Bo comes we will, play ball.","We will play ball, if Bo comes.","If Bo will come, we play ball."],"if 放前面，後面加逗號。"]]},"g8b_some":{"0":[["mc","Some ___ the students are in the gym.",["of","in","for","at"],"some of＋the＋名詞。"],["mc","All of ___ like the new teacher.",["us","we","our","ours"],"of 後面用受詞 us。"],["mc","I know all of ___.",["them","they","their","theirs"],"of 後面用受詞 them。"],["fix","Some of they are my friends.",2,"them","of 後面用受詞 them。"]],"1":[["mc","One of the girls ___ Lan's sister.",["is","are","were","be"],"one of 主詞是 one，用單數。"],["mc","One of my ___ is broken.",["pens","pen","pen's","a pen"],"one of 後面接複數名詞。"],["mc","One of the dogs ___ black.",["is","are","were","be"],"one of 主詞是 one，用單數。"],["fix","One of my friend lives here.",3,"friends","one of 後面接複數名詞 friends。"]],"2":[["mc","Each of the boys ___ a ball.",["has","have","having","are"],"each of 用單數動詞。"],["mc","Both of my sisters ___ tall.",["are","is","am","be"],"both of 用複數動詞。"],["mc","Each of us ___ a seat.",["has","have","having","are"],"each of 用單數動詞。"],["fix","Both of the girls is here.",4,"are","both of 用複數動詞 are。"]],"3":[["mc","All of the water ___ gone.",["is","are","were","be"],"water 不可數，用 is。"],["mc","Some of the apples ___ red.",["are","is","was","be"],"apples 是複數，用 are。"],["mc","Most of the cake ___ eaten.",["was","were","are","be"],"cake 這裡不可數，用單數 was。"],["mc","All of my friends ___ here.",["are","is","was","be"],"friends 是複數，用 are。"]]},"g8b_though":{"0":[["mc","___ Kai was hungry, he gave his bread to Mi.",["Although","Because","So","But"],"雖然…，用 Although。"],["mc","___ it was cold, Bo went swimming.",["Though","Because","So","And"],"雖然…，用 Though。"],["mc","Lan went to school ___ she was sick.",["although","because","so","if"],"雖然生病還是去，用 although。"],["mc","Hu kept running ___ his legs hurt.",["though","because","so","if"],"雖然腳痛還是跑，用 though。"]],"1":[["mc","哪一句是對的？",["Although it was late, Mi kept working.","Although it was late, but Mi kept working.","Although it was late, so Mi kept working.","It was late, although but Mi kept working."],"有 although 就不加 but。"],["mc","哪一句沒有錯？",["Though Bo was tired, he helped us.","Though Bo was tired, but he helped us.","Though Bo was tired, so he helped us.","But Bo was tired, though he helped us."],"有 though 就不加 but。"],["mc","哪一句的連接詞用得對？",["It was raining, but we went out.","Although it was raining, but we went out.","Although it was raining, so we went out.","But it was raining, although we went out."],"只用 but，前面就不加 although。"],["fix","Although he was sick, but he came.",4,"（拿掉 but）","有 although 就不加 but。"]]},"g8b_notonly":{"0":[["mc","Kai is not only kind ___ smart.",["but also","and also","so also","or also"],"not only 要配 but also。"],["mc","Mi can not ___ swim but also dance.",["only","also","just so","even"],"不但…而且…，用 not only…but also。"],["mc","Nana likes not only dogs ___ cats.",["but also","and","or","so"],"not only 要配 but also。"],["fix","Bo is not only tall and also strong.",5,"but","not only 要配 but also。"]],"1":[["mc","Not only Mi but also Kai ___ hungry.",["is","are","am","be"],"動詞看 B（Kai），用 is。"],["mc","Not only Lan but also her parents ___ at home.",["are","is","was","be"],"動詞看 B（her parents），用 are。"],["mc","Not only you but also he ___ right.",["is","are","am","be"],"動詞看 B（he），用 is。"],["fix","Not only Bo but also I is ready.",6,"am","動詞看 B（I），用 am。"]]},"g8b_tag":{"0":[["mc","Hu is strong, ___ he?",["isn't","is","doesn't","wasn't"],"前面 is，後面用 isn't。"],["mc","You can see the mountain, ___ you?",["can't","can","don't","aren't"],"前面 can，後面用 can't。"],["mc","Nana was cold, ___ she?",["wasn't","was","isn't","didn't"],"前面 was，後面用 wasn't。"],["fix","We are late, aren't they?",4,"we?","主詞是 we，問句也要用 we。"]],"1":[["mc","Hu isn't afraid, ___ he?",["is","isn't","does","was"],"前面否定 isn't，後面用肯定 is。"],["mc","You didn't see the mask, ___ you?",["did","didn't","do","were"],"前面 didn't，後面用 did。"],["mc","They can't climb the wall, ___ they?",["can","can't","do","are"],"前面 can't，後面用 can。"],["fix","Kai doesn't like snakes, doesn't he?",4,"does","前面否定，後面要用肯定 does。"]],"2":[["mc","Nana plays the piano, ___ she?",["doesn't","isn't","don't","didn't"],"plays 是現在式、主詞 she，用 doesn't。"],["mc","You saw the gray mask, ___ you?",["didn't","don't","weren't","aren't"],"saw 是過去式，用 didn't。"],["mc","Wei made a fire, ___ he?",["didn't","doesn't","wasn't","isn't"],"made 是過去式，用 didn't。"],["fix","The students run fast, aren't they?",4,"don't","run 是一般動詞，要用 don't。"]],"3":[["mc","Close the window, ___ you?",["will","do","are","shall"],"祈使句後面用 will you。"],["mc","Let's climb the mountain, ___ we?",["shall","will","do","don't"],"Let's 後面用 shall we。"],["mc","Sit down, ___ you?",["will","do","shall","are"],"祈使句後面用 will you。"],["fix","Let's take a rest, will we?",4,"shall","Let's 的附加問句用 shall we。"]]},"g8b_that":{"0":[["mc","Hu hopes ___ his mother is fine.",["that","what","which","who"],"hope 後面接 that＋句子。"],["mc","I know that Kai ___ strong.",["is","be","being","are"],"that 後面是完整句子，Kai 配 is。"],["mc","Nana thinks that the road ___ dangerous.",["is","be","are","being"],"that 後面要有動詞，the road 配 is。"],["fix","I think what Wei is useful.",2,"that","think 後面接 that＋句子。"]],"1":[["mc","選出跟 Hu knows that Kai is strong. 意思一樣的句子",["Hu knows Kai is strong.","Hu knows Kai strong.","Hu knows is Kai strong.","Hu knows that strong."],"that 可以省略，後面句子不變。"],["mc","I hope you ___ well soon.",["get","getting","to get","gets"],"省略 that，後面還是完整句子，you 配 get。"],["mc","選出文法正確的一句",["I think the test is easy.","I think the test easy.","I think is the test easy.","I think that easy test."],"省略 that，後面還是主詞＋動詞。"],["fix","We know the tower very tall.",3,"tower is","省略 that 後還是要完整句子，要有 is。"]],"2":[["mc","Kai was sure ___ someone was at the door.",["that","what","which","who"],"sure 後面接 that＋句子。"],["mc","We are happy that Hu ___ us.",["helped","help","helping","to help"],"that 後面是完整句子，要有動詞。"],["mc","It's true that the mountain ___ very cold.",["is","be","are","being"],"that 後面是完整句子，the mountain 配 is。"],["fix","I'm sure what Nana will win.",2,"that","sure 後面接 that＋句子。"]]},"g9a_perf":{"0":[["mc","Hu ___ climbed the mountain three times.",["has","have","is","does"],"Hu 是第三人稱單數，用 has。"],["mc","We ___ walked a long way.",["have","has","are","is"],"we 配 have。"],["mc","Kai ___ found the old book.",["has","have","is","does"],"Kai 配 has＋過去分詞。"],["fix","Nana have seen the castle.",1,"has","Nana 是第三人稱單數，用 has。"]],"1":[["mc","Hu has ___ a big fish.",["caught","catched","catch","catching"],"catch 的過去分詞是 caught。"],["mc","Wei has ___ a fire.",["made","make","making","maked"],"make 的過去分詞是 made。"],["mc","Kai has ___ his coat to Hu.",["given","gave","give","giving"],"give 的過去分詞是 given。"],["fix","We have took many pictures.",2,"taken","take 的過去分詞是 taken。"]],"2":[["mc","___ Hu finished his lunch?",["Has","Have","Is","Does"],"問句把 has 放前面，Hu 配 has。"],["mc","Have you seen Bo? — No, I ___.",["haven't","don't","hasn't","didn't"],"用 have 問，就用 haven't 答。"],["mc","Nana ___ found the key.",["hasn't","haven't","doesn't","isn't"],"否定用 hasn't＋過去分詞。"],["fix","Have Wei made a fire?",0,"Has","Wei 是第三人稱單數，用 Has。"]],"3":[["mc","Has Hu ___ seen snow?",["ever","ago","for","last"],"問「曾經」用 ever。"],["mc","Kai has ___ eaten. He isn't hungry now.",["already","yet","ever","ago"],"肯定句的「已經」用 already。"],["mc","Nana hasn't found the key ___.",["yet","already","ever","ago"],"否定句的「還沒」用 yet，放句尾。"],["mc","I have ___ seen a mountain so tall.",["never","ever","yet","ago"],"「從來沒有」用 never。"]],"4":[["mc","They have walked ___ three days.",["for","since","ago","in"],"three days 是一段時間，用 for。"],["mc","Hu has been cold ___ this morning.",["since","for","ago","in"],"this morning 是起點，用 since。"],["mc","Kai has known Nana ___ a long time.",["for","since","ago","in"],"a long time 是一段時間，用 for。"],["fix","We have been here for Monday.",4,"since","Monday 是起點，用 since。"]],"5":[["mc","Hu ___ the castle three days ago.",["saw","has seen","have seen","sees"],"有 ago 就用過去式。"],["mc","Kai ___ a letter yesterday.",["sent","has sent","have sent","sends"],"有 yesterday 就用過去式。"],["mc","選出文法正確的一句",["We climbed the mountain last week.","We have climbed the mountain last week.","We have climb the mountain last week.","We climb the mountain last week."],"有 last week 就用過去式。"],["mc","Nana ___ in River City since 2019.",["has lived","lived","lives","is living"],"有 since 就用現在完成式。"]]},"g9a_feel":{"0":[["mc","The trip to Cloud Mountain was ___.",["exciting","excited","excite","excites"],"事情讓人興奮用 exciting。"],["mc","This old book is very ___.",["interesting","interested","interest","interests"],"東西讓人覺得有趣用 interesting。"],["mc","The long road was ___.",["tiring","tired","tire","tires"],"路讓人覺得累用 tiring。"],["fix","The test was very bored.",4,"boring.","東西讓人覺得無聊用 boring。"]],"1":[["mc","Hu was ___ after the long walk.",["tired","tiring","tire","tires"],"人自己覺得累用 tired。"],["mc","Kai was ___ to see the gray mask.",["surprised","surprising","surprise","surprises"],"人自己覺得驚訝用 surprised。"],["mc","Nana is ___ in old stories.",["interested","interesting","interest","interests"],"人對…有興趣用 interested in。"],["fix","I am boring with this game.",2,"bored","人自己覺得無聊用 bored。"]],"2":[["mc","The game was ___, so everyone was excited.",["exciting","excited","excite","excites"],"比賽讓人興奮用 exciting。"],["mc","The news was surprising, so Hu was ___.",["surprised","surprising","surprise","surprises"],"人覺得驚訝用 surprised。"],["mc","選出文法正確的一句",["The story was interesting, so Nana was interested.","The story was interested, so Nana was interesting.","The story was interesting, so Nana was interesting.","The story was interested, so Nana was interested."],"東西用 -ing，人的感覺用 -ed。"],["fix","The game was boring, so Wei was boring.",7,"bored.","Wei 自己覺得無聊用 bored。"]]},"g9a_pass":{"0":[["mc","The fire was ___ by Wei.",["made","make","making","makes"],"被動是 be＋過去分詞 made。"],["mc","The old book ___ found under the bed.",["was","did","were","does"],"被動要用 be 動詞，book 配 was。"],["mc","Rice ___ eaten in many countries.",["is","are","does","has"],"被動用 be＋過去分詞，rice 配 is。"],["fix","The castle was build long ago.",3,"built","被動要用過去分詞 built。"]],"1":[["mc","The small book was taken ___ the Gray Mask.",["by","of","for","with"],"被誰做的用 by。"],["mc","The cake was ___ by Hu.",["eaten","ate","eat","eating"],"eat 的過去分詞是 eaten。"],["mc","The fish was caught ___ Hu.",["by","of","to","with"],"被誰做的用 by。"],["fix","The fish was cooked of Kai.",4,"by","被誰做的用 by。"]],"2":[["mc","The castle ___ built five hundred years ago.",["was","is","were","be"],"過去的事用 was，castle 是單數。"],["mc","The test will ___ given next week.",["be","is","being","been"],"未來被動是 will be＋過去分詞。"],["mc","These pictures ___ taken last year.",["were","was","are","is"],"過去、複數用 were。"],["fix","The key were found under the bed.",2,"was","key 是單數，用 was。"]],"3":[["mc","___ the fire made by Wei?",["Was","Did","Does","Has"],"被動問句把 be 動詞放前面。"],["mc","The old book was ___ found.",["not","no","don't","didn't"],"被動否定在 be 後面加 not。"],["mc","Was the door opened by Hu? — No, it ___.",["wasn't","didn't","isn't","doesn't"],"用 was 問，就用 wasn't 答。"],["fix","Did the fish cooked by Nana?",0,"Was","被動問句要用 be 動詞 Was。"]]},"g9a_wh":{"0":[["mc","Do you know who ___?",["he is","is he","he","are he"],"句子裡的疑問詞後面用主詞＋動詞。"],["mc","Can you tell me where ___?",["the key is","is the key","the key","are the key"],"不倒裝：the key is。"],["mc","Nana asked me what time ___.",["it was","was it","it","is it"],"不倒裝：it was。"],["fix","I know what do they like.",3,"（拿掉 do）","句子裡的疑問詞後面不用 do。"]],"1":[["mc","Hu asked ___ the road was safe.",["if","what","who","which"],"「是否」用 if。"],["mc","I don't know ___ Wei can come or not.",["whether","what","who","which"],"「是否」用 whether。"],["mc","Ask Nana ___ she is cold.",["if","what","who","that"],"問「是否」用 if。"],["fix","I don't know that he will come or not.",3,"whether","「是否」要用 whether。"]],"2":[["mc","Nana didn't know what ___.",["to do","do","doing","does"],"疑問詞後面接 to＋原形動詞。"],["mc","Can you tell me how ___ a fire?",["to make","make","making","makes"],"how 後面接 to＋原形動詞。"],["mc","Kai didn't know which way ___.",["to go","go","going","goes"],"which way 後面接 to＋原形動詞。"],["fix","I don't know what to saying.",5,"say.","to 後面用原形動詞。"]]},"g9a_post":{"0":[["mc","The castle on the mountain ___ very old.",["is","are","were","be"],"主詞是 castle，用 is。"],["mc","The students in the hall ___ quiet.",["are","is","was","be"],"主詞是 students，用 are。"],["mc","___ is Wei.",["The boy by the fire","The by the fire boy","By the fire the boy","The fire by the boy"],"介系詞片語放在名詞後面。"],["fix","The mouse on his shoulder have silver teeth.",5,"has","主詞是 mouse，用 has。"]],"1":[["mc","「山上的那座城堡」英文是？",["the castle on the mountain","the on the mountain castle","the mountain on the castle","on the mountain the castle"],"名詞在前，on the mountain 在後。"],["mc","「床底下的那本書」英文是？",["the book under the bed","the under the bed book","the bed under the book","under the bed the book"],"名詞在前，under the bed 在後。"],["mc","「戴面具的男人」英文是？",["the man in the mask","the in the mask man","the mask in the man","in the mask the man"],"名詞在前，in the mask 在後。"],["mc","「窗邊的女孩」英文是？",["the girl by the window","the by the window girl","the window by the girl","by the window the girl"],"名詞在前，by the window 在後。"]]},"g9a_rel":{"0":[["mc","Hu is the boy ___ is always hungry.",["who","which","what","where"],"指人用 who。"],["mc","The girl who ___ the piano is Nana.",["plays","play","playing","to play"],"who 指 the girl，單數用 plays。"],["mc","I met a man ___ lives on the mountain.",["who","which","what","where"],"指人用 who。"],["fix","The man which lives here is kind.",2,"who","指人要用 who。"]],"1":[["mc","This is the road ___ goes to Cloud Mountain.",["which","who","what","where"],"指東西用 which。"],["mc","I have a cat which ___ fish.",["likes","like","liking","to like"],"which 指 a cat，單數用 likes。"],["mc","Kai found the book ___ was under the bed.",["which","who","what","where"],"指東西用 which。"],["fix","The bus who goes to Cloud Mountain is late.",2,"which","指東西要用 which。"]],"2":[["mc","Wei is the boy ___ made the fire.",["that","what","where","when"],"that 可以指人。"],["mc","The bag that ___ on the floor is mine.",["is","are","be","being"],"that 指 the bag，單數用 is。"],["mc","This is the cake ___ won the prize.",["that","what","where","who"],"that 可以指東西。"],["fix","The students that lives here are kind.",3,"live","that 指 students，複數用 live。"]]},"g9a_relo":{"0":[["mc","This is the book ___ Kai found.",["which","who","where","what"],"指東西、當受詞用 which。"],["mc","The girl whom Hu likes ___ Nana.",["is","are","be","being"],"主詞是 the girl，用 is。"],["mc","The fish ___ Hu caught was big.",["that","who","what","where"],"指東西、當受詞用 that。"],["fix","The letter that Nana wrote it was long.",5,"（拿掉 it）","that 已經代替 letter，不用再加 it。"]],"1":[["mc","選出跟 This is the book that Kai found. 意思一樣的句子",["This is the book Kai found.","This is the book Kai found it.","This is book the Kai found.","This the book is Kai found."],"當受詞的 that 可以省略。"],["mc","The fire ___ was warm.",["Wei made","Wei made it","made Wei","Wei making"],"省略關代，後面接主詞＋動詞。"],["mc","The boy I met ___ kind.",["was","were","did","be"],"主詞是 the boy，用 was。"],["mc","選出文法正確的一句",["The song Nana sang was beautiful.","The song Nana sang it was beautiful.","The song sang Nana was beautiful.","The song Nana singing was beautiful."],"省略關代，後面不用再加 it。"]]},"g9a_whose":{"0":[["mc","I know a boy ___ hands can make fire.",["whose","who","who's","which"],"「他的手」用 whose＋名詞。"],["mc","The girl whose cat ___ white is Lan.",["is","are","be","were"],"whose cat 是單數，用 is。"],["mc","This is the man ___ mask is gray.",["whose","who","which","where"],"「他的面具」用 whose＋名詞。"],["fix","I have a friend who dog is very big.",4,"whose","「他的狗」要用 whose。"]],"1":[["mc","I know a man ___ lives on the mountain.",["who","whose","which","what"],"後面直接接動詞，用 who。"],["mc","I know a man ___ house is on the mountain.",["whose","who","which","what"],"後面接名詞 house，用 whose。"],["mc","Nana is the girl ___ plays the piano.",["who","whose","which","what"],"後面直接接動詞，用 who。"],["mc","Kai is the boy ___ ears are very good.",["whose","who","which","what"],"後面接名詞 ears，用 whose。"]]},"g9a_other":{"0":[["mc","This apple is bad. Can I have ___ one?",["another","other","others","the others"],"再一個用 another。"],["mc","Hu ate a fish and then ___ one.",["another","other","others","the others"],"再一個用 another。"],["mc","Let's try ___ way.",["another","other","others","the others"],"另一個（不特定）用 another。"],["fix","Can you give me other chance?",4,"another","「再一次機會」用 another。"]],"1":[["mc","Kai has two books. One is old, and ___ is new.",["the other","another","other","others"],"兩個中的另一個用 the other。"],["mc","Wei held a fire in one hand and a cup in ___ hand.",["the other","another","others","the others"],"兩隻手中的另一隻用 the other。"],["mc","There are two roads. One goes up, and ___ goes down.",["the other","another","other","others"],"兩條中的另一條用 the other。"],["fix","I have two hands. One is cold, and another is warm.",8,"the other","兩個中的另一個用 the other。"]],"2":[["mc","Some students like sports; ___ like reading.",["others","other","another","the other"],"Some…，others…＝有些…有些…。"],["mc","There are four boys. One is Kai, and ___ are his friends.",["the others","others","another","the other"],"剩下的全部用 the others。"],["mc","Ten students came. Five stayed, and ___ went home.",["the others","another","the other","other"],"剩下的全部用 the others。"],["mc","Some people like the city, and ___ like the mountain.",["others","other","another","the other"],"Some…，others…＝有些…有些…。"]]},"g9a_too":{"0":[["mc","The mountain is too high ___ climb.",["to","for","that","so"],"too＋形容詞＋to＋原形動詞。"],["mc","Hu was ___ cold to sleep.",["too","very","so","enough"],"太…而不能用 too…to。"],["mc","The water was too cold ___ drink.",["to","for","that","so"],"too＋形容詞＋to＋原形動詞。"],["fix","Nana is too tired to walking.",5,"walk.","to 後面用原形動詞。"]],"1":[["mc","Kai is strong ___ to carry the box.",["enough","too","so","very"],"形容詞＋enough to＝夠…可以。"],["mc","Wei is ___ to cook dinner.",["old enough","enough old","very old","so old"],"enough 放在形容詞後面。"],["mc","Is Hu ___ to climb the wall?",["strong enough","enough strong","very strong","so strong"],"enough 放在形容詞後面。"],["fix","Hu is brave enough go in.",4,"to go","enough 後面要接 to＋原形動詞。"]],"2":[["mc","The wind was so strong ___ the door opened.",["that","to","than","as"],"so…that＋句子。"],["mc","Hu was ___ hungry that he ate three bowls of rice.",["so","too","very","enough"],"so＋形容詞＋that＋句子。"],["mc","Kai listened so carefully ___ he heard every sound.",["that","to","than","as"],"so＋副詞＋that＋句子。"],["fix","The road was very narrow that Hu was afraid.",3,"so","後面有 that＋句子，要用 so。"]],"3":[["mc","選出跟 Hu is too tired to walk. 意思一樣的句子",["Hu is so tired that he can't walk.","Hu is so tired that he can walk.","Hu is tired enough to walk.","Hu is not tired, so he can walk."],"too…to 等於 so…that…can't。"],["mc","The water was so cold that we ___ drink it.",["couldn't","not","no","to"],"so…that 後面用否定 couldn't。"],["mc","Wei is too young ___ go alone.",["to","that","so","can"],"too＋形容詞＋to＋原形動詞。"],["mc","The tea is so hot that I can't ___ it.",["drink","to drink","drinking","drinks"],"can't 後面接原形動詞。"]]},"g9b_agree":{"0":[["mc","Nana can play the piano. — So ___ Lan.",["can","does","is","do"],"前面用 can，附和也用 can。"],["mc","Hu likes rice. — So ___ Wei.",["does","do","is","likes"],"likes 是一般動詞，Wei 配 does。"],["mc","We were cold. — So ___ they.",["were","did","was","are"],"前面用 were，they 配 were。"],["fix","I am hungry, and so does Hu.",5,"is","前面是 be 動詞，Hu 配 is。"]],"1":[["mc","Hu likes cake. — Nana ___, too.",["does","is","likes","do"],"一般動詞用 does 代替。"],["mc","Kai was tired. — I ___, too.",["was","did","am","were"],"前面用 was，I 也用 was。"],["mc","We can swim. — They can, ___.",["too","either","so","neither"],"肯定句的「也」用 too。"],["fix","Wei is strong, and Kai does, too.",5,"is,","前面是 be 動詞，要用 is。"]],"2":[["mc","Hu can't climb the wall. — Neither ___ Nana.",["can","can't","does","is"],"Neither 後面用肯定的 can。"],["mc","I didn't see the mask. — I didn't, ___.",["either","too","neither","so"],"否定句的「也」用 either。"],["mc","Wei isn't hungry. — ___ is Kai.",["Neither","So","Either","Too"],"否定的附和用 Neither＋is＋主詞。"],["fix","Bo doesn't like snakes. — Neither don't I.",6,"do","Neither 已經是否定，後面用 do。"]]},"g9b_either":{"0":[["mc","We can go ___ by bus or on foot.",["either","neither","both","not"],"either…or＝不是…就是…。"],["mc","You can ask either Nana ___ Wei.",["or","nor","and","but"],"either 配 or。"],["mc","Hu wants either rice ___ noodles for dinner.",["or","nor","and","but"],"either 配 or。"],["fix","You can either stay here and come with us.",5,"or","either 要配 or。"]],"1":[["mc","Kai is neither tall ___ short.",["nor","or","and","but"],"neither 配 nor。"],["mc","___ Hu nor Wei can read the old book.",["Neither","Either","Both","Not"],"nor 前面配 neither。"],["mc","The old man said neither yes ___ no.",["nor","or","and","but"],"neither 配 nor。"],["fix","Nana neither ate or slept.",3,"nor","neither 要配 nor。"]],"2":[["mc","Either Hu or his friends ___ coming.",["are","is","am","be"],"動詞看 B：his friends 用 are。"],["mc","Neither the students nor Kai ___ the answer.",["knows","know","knowing","to know"],"動詞看 B：Kai 用 knows。"],["mc","Either you or I ___ wrong.",["am","are","is","be"],"動詞看 B：I 用 am。"],["fix","Neither Nana nor her friends was late.",5,"were","動詞看 B：her friends 用 were。"]]},"g9b_advcl":{"0":[["mc","___ Kai was sleeping, the door opened.",["While","During","So","Until"],"正在…的時候用 while。"],["mc","Hu was eating ___ the Gray Mask came in.",["when","during","so","because of"],"正在做事時，另一件事發生用 when。"],["mc","Nana sang ___ she was walking.",["while","during","because of","between"],"一邊…一邊…用 while＋句子。"],["fix","Wei was cooking when Hu come in.",5,"came","過去的事，用過去式 came。"]],"1":[["mc","Brush your teeth ___ you go to bed.",["before","during","so","because of"],"在…之前用 before。"],["mc","Hu waited ___ the rain stopped.",["until","during","so","because of"],"一直等到…用 until。"],["mc","We had dinner ___ we came home.",["after","during","because of","between"],"在…之後用 after。"],["mc","Kai didn't sleep ___ his friends came back.",["until","during","because of","between"],"直到…才用 not…until。"]],"2":[["mc","When Nana ___ here, we will eat.",["comes","will come","came","coming"],"講未來，when 子句用現在式。"],["mc","I will call Hu after I ___ my homework.",["finish","will finish","finished","finishing"],"講未來，after 子句用現在式。"],["mc","We will wait until the rain ___.",["stops","will stop","stopped","stop"],"講未來，until 子句用現在式。"],["fix","When Kai will get home, he will call you.",2,"（拿掉 will）","講未來，when 子句用現在式。"]],"3":[["mc","You can stay here ___ you are quiet.",["as long as","as soon as","because of","so"],"只要…就可以用 as long as。"],["mc","Hu ate the cake ___ he got home.",["as soon as","as long as","because of","so"],"一…就…用 as soon as。"],["mc","We can win ___ we work together.",["as long as","as soon as","because of","so"],"只要…就能用 as long as。"],["mc","Please call me ___ the test ends.",["as soon as","as long as","because of","so"],"一…就…用 as soon as。"]]},"g9b_where":{"0":[["mc","This is the mountain ___ the Center stands.",["where","which","who","what"],"地方後面接完整句子用 where。"],["mc","River City is the city ___ Kai lives.",["where","which","who","whose"],"地方後面接完整句子用 where。"],["mc","I know a place ___ we can swim.",["where","which","who","what"],"地方後面接完整句子用 where。"],["fix","This is the room which Kai sleeps.",4,"where","Kai sleeps 已經是完整的句子，地方後面要用 where。"]],"1":[["mc","This is the hall ___ we eat lunch.",["where","which","who","whose"],"eat lunch 已經完整，用 where。"],["mc","This is the hall ___ I like best.",["which","where","who","whose"],"like 後面少了受詞，用 which。"],["mc","The tower ___ we saw was very tall.",["which","where","who","whose"],"saw 後面少了受詞，用 which。"],["mc","Is this the shop ___ you bought the coat?",["where","which","who","whose"],"bought the coat 已經完整，用 where。"]]},"g9b_phr":{"0":[["mc","It's hot. Take ___ your coat.",["off","on","up","at"],"脫掉用 take off。"],["mc","Please turn ___ the TV. I want to sleep.",["off","on","in","at"],"關掉用 turn off。"],["mc","Kai put ___ his coat and went out.",["on","off","in","at"],"穿上用 put on。"],["mc","Hu picked ___ the rock with one hand.",["up","on","off","at"],"撿起、拿起用 pick up。"]],"1":[["mc","選出文法正確的一句",["Take it off.","Take off it.","It take off.","Off it take."],"代名詞 it 要放在中間。"],["mc","選出用法正確的一句",["Please turn them on.","Please turn on them.","Please them turn on.","Please on turn them."],"代名詞 them 要放在中間。"],["mc","The light is on. Please turn ___.",["it off","off it","it","them off"],"代名詞 it 要夾在 turn 和 off 中間。"],["mc","哪一句是正確的？",["Hu put it down.","Hu put down it.","Hu it put down.","Hu down put it."],"代名詞 it 要放在中間。"]],"2":[["mc","Kai can't find his notebook. He is looking ___ it.",["for","at","after","up"],"找東西用 look for。"],["mc","Who will look ___ the cat when we are away?",["after","for","at","up"],"照顧用 look after。"],["mc","選出文法正確的一句",["Look at them.","Look them at.","Them look at.","At them look."],"look at 不能分開。"],["mc","Hu, wait ___ me!",["for","at","after","up"],"等某人用 wait for。"]]},"g9b_trans":{"0":[["mc","The road was dangerous. ___, they kept walking.",["However","Because","So that","For example"],"前後意思相反用 However。"],["mc","Hu was afraid. ___, he didn't stop.",["However","Because","For example","So that"],"前後意思相反用 However。"],["mc","The test was hard. ___, Nana got a high score.",["However","Also","Because","For example"],"前後意思相反用 However。"],["mc","Wei is not big. ___, he is very strong.",["However","Because","So that","For example"],"前後意思相反用 However。"]],"1":[["mc","選出文法正確的一句",["The mountain was high. However, we climbed it.","The mountain was high, however we climbed it.","The mountain was high. However we, climbed it.","However the mountain was high, we climbed it."],"However 放句首，後面加逗號。"],["mc","選出用法正確的一句",["Hu was tired, but he kept going.","Hu was tired but, he kept going.","Hu was tired, but, he kept going.","Hu was tired, he kept going but."],"逗號放在 but 前面。"],["mc","哪一句是正確的？",["Kai was small. However, he was brave.","Kai was small, however he was brave.","Kai was small. However he, was brave.","However Kai was small, he was brave."],"However 放句首，後面加逗號。"],["fix","It was late. However we kept reading.",3,"However,","However 後面要加逗號。"]],"2":[["mc","Cloud Mountain is beautiful. ___, it is very cold.",["On the other hand","For example","Because","So that"],"另一方面用 On the other hand。"],["mc","Hu is not fast. On the other ___, he is very strong.",["hand","side","way","part"],"固定說法 on the other hand。"],["mc","The old book is useful. ___, it is hard to read.",["On the other hand","For example","Because","So that"],"另一方面用 On the other hand。"],["mc","Kai can hear well. ___, he can't see well at night.",["On the other hand","For example","Because","So that"],"另一方面用 On the other hand。"]],"3":[["mc","Hu didn't eat rice. He ate noodles ___.",["instead","however","because","either"],"改為、反而用 instead，放句尾。"],["mc","Nana didn't go out. ___, she stayed home.",["Instead","Although","For example","Because"],"反而用 Instead。"],["mc","There was no tea, so we had water ___.",["instead","however","because","either"],"改為用 instead。"],["mc","Let's not take the bus. Let's walk ___.",["instead","however","because","either"],"改為用 instead。"]]}};
  for (const m of MOVES) { const a = QX[m.id]; if (a) m.forms.forEach((f, i) => { if (a[i]) f.q.push(...a[i]); }); }
  // 課程順序（2026-12-20 使用者「照課程順序排，先選版本，再照那個版本的冊、課順序」；對照表＝國中英文文法總表）
  // h＝翰林、k＝康軒：[年級, 學期 0 上 1 下, 課（Starter／Get Ready＝0）]；null＝那個版本沒有單獨教；id＝已經做好的招式
  const LIST = [
    { t: '人稱代名詞主格／所有格、be 動詞 am/is/are', h: [7, 0, 0], k: [7, 0, 0], id: 'g7a_pron' },
    { t: 'be 動詞的否定句、Yes/No 問句、Who…?', h: [7, 0, 1], k: [7, 0, 1], id: 'g7a_be' },
    { t: '形容詞描述人事物、形容詞＋名詞', h: [7, 0, 1], k: [7, 0, 1], id: 'g7a_adj' },
    { t: 'What is/are…?、this/that/these/those', h: [7, 0, 2], k: [7, 0, 2], id: 'g7a_what' },
    { t: '名詞單數變複數、a/an', h: [7, 0, 2], k: [7, 0, 2], id: 'g7a_pl' },
    { t: 'Where is/are…? 與地方介系詞', h: [7, 0, 2], k: [7, 0, 3], id: 'g7a_where' },
    { t: '祈使句、please、Let\'s (not)…', h: [7, 0, 3], k: [7, 0, 3], id: 'g7a_imp' },
    { t: '助動詞 can（肯定、否定、問句）', h: [7, 0, 3], k: [7, 0, 4], id: 'g7a_can' },
    { t: '人稱代名詞受格 me/him/them…', h: [7, 0, 3], k: null, id: 'g7a_obj' },
    { t: '現在進行式 be＋V-ing', h: [7, 0, 4], k: [7, 0, 5], id: 'g7a_ing' },
    { t: 'What time…? / What day…?', h: [7, 0, 4], k: [7, 0, 5], id: 'g7a_time' },
    { t: '日期、序數、When…?、in/on＋月份日期', h: [7, 0, 5], k: [7, 1, 3], id: 'g7a_date' },
    { t: 'There is/are（肯定、否定、問句）', h: [7, 0, 6], k: [7, 0, 6], id: 'g7a_there' },
    { t: '現在簡單式（第三人稱單數 -s、has/have）', h: [7, 1, 1], k: [7, 1, 1], id: 'g7b_pres' },
    { t: '頻率副詞、How often…?', h: [7, 1, 2], k: [7, 1, 2], id: 'g7b_freq' },
    { t: 'Which…? 問句', h: [7, 1, 3], k: [7, 1, 4], id: 'g7b_which' },
    { t: 'How much（問價錢）、代名詞 one/ones', h: [7, 1, 3], k: [8, 1, 1], id: 'g7b_cost' },
    { t: '可數／不可數名詞、How many / How much、量詞', h: [7, 1, 3], k: [7, 1, 4], id: 'g7b_count' },
    { t: 'Why…? / because（康軒另教 so）', h: [7, 1, 4], k: [8, 0, 2], id: 'g7b_why' },
    { t: 'Whose…?、所有格代名詞 mine/yours…', h: [8, 0, 1], k: [7, 1, 3], id: 'g7b_whose' },
    { t: '過去式：be 動詞、規則動詞、Did…?', h: [7, 1, 5], k: [7, 1, 5], id: 'g7b_past' },
    { t: '不規則動詞過去式', h: [7, 1, 6], k: [7, 1, 6], id: 'g7b_irr' },
    { t: '天氣問句 How\'s the weather / What\'s the weather like', h: [8, 0, 1], k: [8, 0, 1], id: 'g8a_wthr' },
    { t: '授與動詞 give A B / give B to A', h: [8, 0, 1], k: [8, 0, 2], id: 'g8a_give' },
    { t: '連接詞 when / before / after', h: [8, 0, 2], k: [8, 0, 3], id: 'g8a_when' },
    { t: '過去進行式 was/were＋V-ing（＋when）', h: [8, 0, 3], k: [8, 0, 3], id: 'g8a_pastprog' },
    { t: '時間說法 half past / quarter to', h: [8, 0, 3], k: null, id: 'g8a_clock' },
    { t: '不定詞與動名詞當受詞、介系詞＋V-ing', h: [8, 0, 4], k: [8, 0, 4], id: 'g8a_toing' },
    { t: '動名詞當主詞、虛主詞 It is…to V', h: [8, 0, 4], k: [8, 0, 4], id: 'g8a_itto' },
    { t: '交通工具 by / take / ride / drive、問路', h: [8, 0, 5], k: [8, 0, 6], id: 'g8a_trans' },
    { t: 'go＋V-ing（go swimming）', h: [8, 0, 5], k: null, id: 'g8a_going' },
    { t: '未來式 will / be going to', h: [8, 0, 6], k: [8, 0, 5], id: 'g8a_will' },
    { t: '花費 spend / cost / pay / take、How long', h: [8, 0, 6], k: [8, 0, 5], id: 'g8a_spend' },
    { t: '形容詞比較級、as…as', h: [8, 1, 1], k: [8, 1, 1], id: 'g8b_comp' },
    { t: '連綴動詞 look / smell / become / get', h: [8, 1, 1], k: [8, 1, 3], id: 'g8b_link' },
    { t: '形容詞最高級', h: [8, 1, 2], k: [8, 1, 2], id: 'g8b_sup' },
    { t: '反身代名詞 myself、by oneself', h: [8, 1, 2], k: [8, 1, 5], id: 'g8b_self' },
    { t: 'used to＋原形動詞', h: null, k: [8, 1, 2], id: 'g8b_used' },
    { t: '情態副詞（slowly）及其比較級、最高級', h: [8, 1, 3], k: [8, 1, 4], id: 'g8b_adv' },
    { t: '使役動詞 make / let / have＋O＋V', h: [8, 1, 3], k: [8, 1, 3], id: 'g8b_cause' },
    { t: '感官動詞 see / hear / watch＋O＋V/V-ing', h: [8, 1, 4], k: [8, 1, 5], id: 'g8b_sense' },
    { t: 'should / must / mustn\'t', h: [8, 1, 4], k: null, id: 'g8b_must' },
    { t: '連接詞 if（條件句）', h: [8, 1, 4], k: [8, 1, 6], id: 'g8b_if' },
    { t: '不定代名詞 some of / all of / each of / both of', h: [8, 1, 5], k: [8, 1, 6], id: 'g8b_some' },
    { t: 'although / though', h: [8, 1, 5], k: [8, 1, 6], id: 'g8b_though' },
    { t: 'not only…but also…', h: [9, 1, 2], k: [8, 1, 5], id: 'g8b_notonly' },
    { t: '附加問句 …, can\'t you?', h: [8, 1, 6], k: [9, 0, 3], id: 'g8b_tag' },
    { t: 'that 名詞子句', h: [8, 1, 6], k: [9, 0, 2], id: 'g8b_that' },
    { t: '現在完成式（ever/never、for/since、already/yet）', h: [9, 0, 1], k: [9, 0, 1], id: 'g9a_perf' },
    { t: '現在分詞／過去分詞當形容詞（exciting / excited）', h: [9, 0, 2], k: [9, 0, 2], id: 'g9a_feel' },
    { t: 'too…to / so…that / enough…to', h: [9, 0, 2], k: [9, 1, 2], id: 'g9a_too' },
    { t: '被動語態 be＋p.p.', h: [9, 0, 3], k: [9, 0, 3], id: 'g9a_pass' },
    { t: 'wh- 名詞子句、whether/if 子句、wh-＋to V', h: [9, 0, 4], k: [9, 0, 4], id: 'g9a_wh' },
    { t: '介系詞片語後位修飾（the boy in the car）', h: [9, 0, 5], k: [9, 0, 5], id: 'g9a_post' },
    { t: '關係代名詞當主詞 who / which / that', h: [9, 0, 5], k: [9, 0, 5], id: 'g9a_rel' },
    { t: '關係代名詞當受詞', h: [9, 0, 6], k: [9, 0, 6], id: 'g9a_relo' },
    { t: '關係代名詞所有格 whose', h: [9, 1, 4], k: [9, 0, 6], id: 'g9a_whose' },
    { t: 'another / others / the other / the others', h: [9, 0, 6], k: null, id: 'g9a_other' },
    { t: '附和句 so/too、either/neither', h: [9, 1, 1], k: [9, 1, 2], id: 'g9b_agree' },
    { t: 'either…or / neither…nor', h: [9, 1, 2], k: [9, 1, 2], id: 'g9b_either' },
    { t: '副詞子句（as soon as、as long as、when、while、until）', h: [9, 1, 3], k: [9, 1, 1], id: 'g9b_advcl' },
    { t: '片語動詞（可分／不可分）', h: [9, 1, 3], k: [9, 1, 3], id: 'g9b_phr' },
    { t: '關係副詞 where', h: [9, 1, 4], k: null, id: 'g9b_where' },
    { t: '轉折語 however / on the other hand / instead', h: [9, 1, 2], k: null, id: 'g9b_trans' },
    // 高中（l＝龍騰）：[年級 10～12, 學期, 課]；2026-12-20 先做高三上（B5）一批，句型照課本 Sentence Pattern
    { t: '複合關係代名詞 whoever／whatever／whichever', l: [12, 0, 1], id: 'g12a_whoever' },
    { t: 'lest／for fear that（以免、唯恐）', l: [12, 0, 2], id: 'g12a_lest' },
    { t: '倍數：half／twice／three times the N of', l: [12, 0, 3], id: 'g12a_times' },
    { t: '複合形容詞（ten-story、open-minded、time-saving…）', l: [12, 0, 4], id: 'g12a_cadj' },
    { t: 'as if 假設語氣', l: [12, 0, 5], id: 'g12a_asif' },
    { t: '時態與時間標記（完成式、進行式）', l: [12, 0, 5], id: 'g12a_time' },
    { t: '假設語氣省略 if 的倒裝（Were I…／Had I…）', l: [12, 0, 6], id: 'g12a_inv' },
    { t: "that 名詞子句（think／know／sure that…）", l: [10, 0, 1], id: 'g10a_that' },
    { t: "連綴動詞 look／sound／feel＋形容詞／like＋名詞", l: [10, 0, 1], id: 'g10a_link' },
    { t: "虛主詞 It is＋形容詞（＋for 人）＋to＋原形", l: [10, 0, 2], id: 'g10a_itto' },
    { t: "現在完成式 have／has＋p.p.", l: [10, 0, 2], id: 'g10a_perf' },
    { t: "間接問句（wh-＋主詞＋動詞）", l: [10, 0, 3], id: 'g10a_wh' },
    { t: "被動語態 be＋p.p.", l: [10, 0, 3], id: 'g10a_pass' },
    { t: "形容詞子句 who／which／that（限定、非限定）", l: [10, 0, 4], id: 'g10a_rel' },
    { t: "使役動詞 make／have／let＋O＋原形", l: [10, 0, 5], id: 'g10a_make' },
    { t: "because＋子句 vs because of＋名詞", l: [10, 0, 5], id: 'g10a_because' },
    { t: "強調句 It is／was…that…", l: [10, 0, 6], id: 'g10a_cleft' },
    { t: "so…that／such…that（太…以致於）", l: [10, 0, 6], id: 'g10a_suchthat' },
    { t: "使役 have＋物＋p.p.（請人把…做好）", l: [10, 0, 7], id: 'g10a_havepp' },
    { t: "疑問詞＋to＋原形（what to do、how to…）", l: [10, 0, 7], id: 'g10a_whto' },
    { t: "The＋比較級…, the＋比較級…（越…越…）", l: [10, 0, 8], id: 'g10a_themore' },
    { t: "so that＋S＋can／will（為了、好讓）", l: [10, 0, 8], id: 'g10a_sothat' },
    { t: "分詞構句：S＋V…, V-ing／p.p.…", l: [10, 0, 9], id: 'g10a_ptc' },
    { t: "while／whereas（對比兩者）", l: [10, 0, 9], id: 'g10a_while' },
    { t: "感官動詞 see／hear／feel＋O＋原形／V-ing／p.p.", l: [10, 1, 1], id: 'g10b_sense' },
    { t: "despite／in spite of＋名詞 vs although＋子句", l: [10, 1, 1], id: 'g10b_despite' },
    { t: "關係副詞 where／when", l: [10, 1, 2], id: 'g10b_where' },
    { t: "as＋原級＋as（一樣…）", l: [10, 1, 2], id: 'g10b_asas' },
    { t: "過去完成式 had＋p.p.", l: [10, 1, 3], id: 'g10b_hadpp' },
    { t: "whether／if＝是否", l: [10, 1, 3], id: 'g10b_whether' },
    { t: "名詞＋V-ing／p.p.（省略的形容詞子句）", l: [10, 1, 4], id: 'g10b_reduced' },
    { t: "have difficulty／trouble＋V-ing", l: [10, 1, 4], id: 'g10b_trouble' },
    { t: "All／What＋S＋do is (to)＋原形", l: [10, 1, 5], id: 'g10b_allwhat' },
    { t: "逗號＋which 指前面整件事", l: [10, 1, 5], id: 'g10b_whichcl' },
    { t: "with＋O＋V-ing／p.p.／形容詞／介系詞片語", l: [10, 1, 6], id: 'g10b_with' },
    { t: "one／another／the other(s)／others", l: [10, 1, 6], id: 'g10b_other' },
    { t: "keep／leave／find＋O＋V-ing／p.p.／形容詞", l: [10, 1, 7], id: 'g10b_keep' },
    { t: "It is＋形容詞＋that＋S＋V", l: [10, 1, 7], id: 'g10b_itthat' },
    { t: "分詞構句（放句首）：V-ing／p.p.…, S＋V", l: [10, 1, 8], id: 'g10b_ptcfront' },
    { t: "On／Upon＋V-ing＝一…就…", l: [10, 1, 8], id: 'g10b_upon' },
    { t: "It is said／believed that…＝S is said to…", l: [10, 1, 9], id: 'g10b_said' },
    { t: "no matter who／what／how…＝無論", l: [10, 1, 9], id: 'g10b_nomatter' },
    { t: "find／consider／think＋it＋形容詞＋to＋原形", l: [11, 0, 1], id: 'g11a_findit' },
    { t: "It seems that…＝S seems to…", l: [11, 0, 1], id: 'g11a_seems' },
    { t: "not…until…（直到…才…）", l: [11, 0, 2], id: 'g11a_until' },
    { t: "that of／those of（避免重複名詞）", l: [11, 0, 2], id: 'g11a_thatof' },
    { t: "not only A but (also) B", l: [11, 0, 3], id: 'g11a_notonly' },
    { t: "by the time＋子句（搭配完成式）", l: [11, 0, 3], id: 'g11a_bytime' },
    { t: "be thought／said to＋原形／to have＋p.p.", l: [11, 0, 4], id: 'g11a_saidto' },
    { t: "would rather A than B（寧願…也不…）", l: [11, 0, 4], id: 'g11a_rather' },
    { t: "be seen／heard＋V-ing／to＋原形（感官動詞被動）", l: [11, 0, 5], id: 'g11a_seenV' },
    { t: "never／no…without＋V-ing（每…必…）", l: [11, 0, 5], id: 'g11a_nowithout' },
    { t: "It was not until…that…（直到…才…）", l: [11, 0, 6], id: 'g11a_wasntuntil' },
    { t: "either…or／neither…nor", l: [11, 0, 6], id: 'g11a_neither' },
    { t: "同位語 the fact／news／idea＋that＋S＋V", l: [11, 0, 7], id: 'g11a_factthat' },
    { t: "can't help＋V-ing／can't help but＋原形", l: [11, 0, 7], id: 'g11a_canthelp' },
    { t: "數量詞＋of which／whom（非限定）", l: [11, 0, 8], id: 'g11a_ofwhich' },
    { t: "It's (high) time＋S＋過去式／to＋原形", l: [11, 0, 8], id: 'g11a_hightime' },
    { t: "否定副詞放句首倒裝（Never／Seldom／Rarely／Little…）", l: [11, 0, 9], id: 'g11a_neverinv' },
    { t: "It is no exaggeration to say that…", l: [11, 0, 9], id: 'g11a_noexag' },
    { t: "suggest／insist／demand＋that＋S＋(should)＋原形", l: [11, 1, 1], id: 'g11b_suggest' },
    { t: "讓步倒裝：形容詞／副詞＋as＋S＋V", l: [11, 1, 1], id: 'g11b_asconc' },
    { t: "與現在事實相反：If＋過去式／were, S＋would＋原形", l: [11, 1, 2], id: 'g11b_if2' },
    { t: "It is necessary／essential／important that＋S＋(should)＋原形", l: [11, 1, 3], id: 'g11b_essential' },
    { t: "seem／appear＋to＋原形／to have＋p.p.", l: [11, 1, 4], id: 'g11b_seemhave' },
    { t: "與過去事實相反：If＋had p.p., S＋would have＋p.p.", l: [11, 1, 5], id: 'g11b_if3' },
    { t: "Not until＋時間／子句＋助動詞＋S＋V（倒裝）", l: [11, 1, 6], id: 'g11b_notuntilinv' },
    { t: "If it were not for／Had it not been for／But for／Without", l: [11, 1, 7], id: 'g11b_butfor' },
    { t: "Only＋副詞片語／子句＋助動詞＋S＋V（倒裝）", l: [11, 1, 8], id: 'g11b_onlyinv' },
    { t: "X times as…as／X times＋比較級＋than", l: [11, 1, 8], id: 'g11b_xtimes' },
    { t: "must／may／might／could＋原形／have＋p.p.（推測）", l: [11, 1, 9], id: 'g11b_musthave' }
  ];
  const VERS = { k: '康軒', h: '翰林', l: '龍騰（高中）' };
  const lesName = (v, a) => v === 'l' ? `高${'一二三'[a[0] - 10]}${'上下'[a[1]]} L${a[2]}` : `${a[0]}${'上下'[a[1]]} ${a[2] ? (v === 'h' ? 'U' : 'L') + a[2] : v === 'h' ? 'Starter' : 'Get Ready'}`;
  const DAY = 864e5, today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const GAP = [1, 3, 7, 15, 30];   // 練熟以後隔幾天複習
  let O = null, root = null;
  const st = () => { const g = O.get() || {}; g.m = g.m || {}; return g; };
  // 御字術層數（2026-12-21 使用者定案，取代「練成幾課」）：累計練熟的招數（國中＋高中、所有課本版本合計，不同招各算一次）
  // 門檻 5/12/22/35/50/64（第 1～6 層，國中 64 招）、95/130/165/199（第 7～10 層，高中）；第 10 層＝御字術・圓滿。每次即時算，不另外存
  const LV_NEED = [5, 12, 22, 35, 50, 64, 95, 130, 165, 199];
  const movesDone = () => { const g = st(); return MOVES.filter(m => (g.m[m.id] || {}).ok).length; };
  const lvl = () => { const n = movesDone(); return LV_NEED.filter(t => n >= t).length; };
  const nextNeed = () => { const n = movesDone(), t = LV_NEED.find(t => n < t); return t ? t - n : 0; };
  const lvName = L => (L >= 10 ? '御字術・圓滿' : `御字術第 ${L} 層`);
  const due = m => m && m.ok && m.next && today() >= m.next;
  const say = t => { try { if (O.say) O.say(t); } catch (e) { /* */ } };
  // 整張卡念出來（2026-12-20 使用者「上面才是最重要的反而更需要念」）：標題＋說明用中文（台灣）語音念（中英混合照念），再用英文念例句
  const NUM = '①②③④⑤⑥⑦⑧⑨';   // 2026-12-20 使用者：答案要有 1234，可以用鍵盤選
  const SP = () => (typeof Speech !== 'undefined' ? Speech : null);
  const zhTxt = h => String(h).replace(/<br\s*\/?>/g, '。').replace(/<[^>]+>/g, '').replace(/⚠️/g, '注意，').replace(/→/g, '，變成，').replace(/＋/g, '加').replace(/ \/ /g, '、').replace(/…/g, '').replace(/[（(]/g, '，').replace(/[）)]/g, '，').replace(/，+/g, '，').replace(/，([。：])/g, '$1');
  async function sayCard(f, what) {
    const S = SP(); if (!S) return say(f.ex.map(e => e[0]).join(' '));
    try { S.stop(); } catch (e) { /* */ }
    const glow = on => root && root.classList.toggle('gr-glow', on);   // 2026-12-20 使用者：念上面時，例句裡的主角先亮起來
    // 2026-12-21 使用者「主要重點念兩次＋說明再念兩次 下面例句不念 等一兩秒後 直接跑問題」（例句只有按 🔊 才念）
    if (what !== 'ex') { glow(true); for (let n = 0; n < 2; n++) { if (!(await S.say(zhTxt(f.n), 1, null, true))) return; if (!(await S.wait(300))) return; }
      if (!(await S.say(zhTxt(f.p), 1, null, true))) return;   // 2026-12-21 使用者：說明念一次
      glow(false); return what === 'p' ? undefined : true; }
    glow(false);
    const hl = k => root && root.querySelectorAll('[data-exk]').forEach(el => el.classList.toggle('gr-on', +el.dataset.exk === k));
    try { for (let k = 0; k < f.ex.length; k++) { hl(k); if (!(await S.say(f.ex[k][0], 0.85))) return; if (!(await S.wait(900))) return; } } finally { hl(-1); }
    return true;
  }
  // 例句裡的關鍵字（說明裡粗體的英文）標出來
  function kwHtml(f, en) {
    const kws = (f.kw || [String(f.p).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, ''), String(f.n)]).flatMap(t => t.split(/[\s\/、，（）()…＋]+/)).map(w => w.replace(/^-/, '').replace(/[^A-Za-z']/g, '')).filter(w => (w.length > 1 || w === 'I') && /[a-z]/i.test(w) && !/^(the|ing|ed|es|ies|V)$/i.test(w));
    let h = esc(en); if (!kws.length) return h;
    const re = new RegExp(`\\b(${[...new Set(kws)].sort((a, b) => b.length - a.length).map(w => w.replace(/'/g, "(?:'|&#39;)")).join('|')})\\b`, 'gi');
    return h.replace(re, '<b class="gr-kw">$1</b>');
  }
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
.gr-n{display:inline-block;min-width:1.1em;margin-right:6px;color:#3446a8;font-weight:700;font-size:.85em}
.gr-qm button{white-space:nowrap;padding:6px 10px;margin:4px 6px 0 0;font-size:15px}
.gr-mk{background:#ffe066;border-radius:4px;padding:0 3px;font-weight:800}.gr-cor{margin-top:8px;font-size:1.15em;font-weight:600}
.gr-peek{margin:6px 0 2px;background:#fffbea;border:1px solid #f2c94c;border-radius:12px;padding:6px 12px}.gr-peek summary{cursor:pointer;font-weight:700;color:#8a6d00}.gr-peek[open]{padding-bottom:10px}
.gr-kw{color:#b42318}.gr-glow .gr-kw{background:#ffe066;border-radius:4px;padding:0 3px;animation:grGl 1.2s ease-in-out infinite alternate}@keyframes grGl{from{box-shadow:0 0 0 0 #ffd43b}to{box-shadow:0 0 0 4px #ffd43b88}}.gr-on{background:#fff1b8;border-radius:10px;box-shadow:0 0 0 4px #fff1b8;transition:background .2s}
.gr-qt{font-size:1.6em;font-weight:800;margin:8px 0 2px}.gr-ins{font-size:1.1em;color:#4b5563;margin:4px 0 10px}
#gramRoot .gr-q{font-size:1.55em;line-height:1.5}#gramRoot .gr-opts button{font-size:1.35em;padding:12px 14px}#gramRoot .gr-chip{font-size:1.5em;padding:8px 14px}#gramRoot .gr-chip:disabled,#gramRoot .gr-opts button:disabled{opacity:1;color:#1f2937}
#gramRoot .gr-why{font-size:1.15em;line-height:1.55}#gramRoot .gr-bar+p{font-size:.95em}#gramRoot .gr-mv{font-size:1.08em}#gramRoot .gr-fm{font-size:1.3em;padding:16px 14px;min-height:64px}#gramRoot .gr-fm .gr-cn{white-space:nowrap}
.gr-why{margin-top:10px;padding:8px 10px;border-radius:10px;background:#f4f6fa}.gr-bar{height:6px;border-radius:3px;background:#e6e9ef;overflow:hidden}.gr-bar i{display:block;height:100%;background:#f2c94c}`;
    document.head.appendChild(s);
  }
  /* 御時碎片（2026-12-21 使用者定案，取代「每練熟一招時態送 1 片」）：8 個時態招（TENSE）裡，每一「式」第一次真正練完（跳過的不算）＝1 片，約 47 片。
     就是 g.fd["招:式"] 的第一次完成紀錄，片數由 cnnread.js 的 CnnRead.yushi() 即時算（舊的 g.ys／冒險版 G.ys 取大的，不扣）；碎片不會被用掉。
     舊的 g.ys、g.ysm 欄位留著不刪，也不再加。御時術（要先有龜石）在 cnnread.js */
  const TENSE = ['g7a_ing', 'g7b_pres', 'g7b_past', 'g7b_irr', 'g8a_pastprog', 'g8a_will', 'g8b_used', 'g9a_perf'];   // g9a_perf＝現在完成式（九上）；被動不算
  const YI = () => { try { return window.CnnRead && CnnRead.yushi ? CnnRead.yushi() : null; } catch (e) { return null; } };
  function ysPop(f0) {   // 不擋畫面的小提示：「獲得御時碎片 ×1」（舊存檔片數比較多、這一式沒讓總數變多就不跳）
    const Y = YI(); if (Y && f0 != null && Y.frag <= f0) return;
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:9997;background:linear-gradient(135deg,#1c3f8a,#4dabf7);color:#fff;border-radius:16px;padding:12px 18px;box-shadow:0 8px 28px rgba(28,63,138,.45);font-weight:800;font-size:18px;text-align:center;pointer-events:none;transition:opacity .4s,transform .4s;opacity:0';
    el.innerHTML = `⏳ 獲得御時碎片 ×1${Y ? `<div style="font-size:13px;font-weight:600;opacity:.9;margin-top:2px">共 ${Y.frag} 片${Y.stone ? '' : '・似乎還缺一個契機……'}</div>` : ''}`;
    document.body.appendChild(el);
    requestAnimationFrame(() => { el.style.opacity = '1'; el.style.transform = 'translateX(-50%) translateY(-6px)'; });
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 450); }, 2200);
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
      const tag = r && r.at > 0 ? `<span class="gr-tag gr-due">${r.at >= m.forms.length ? '接著做總複習' : `接著練第 ${r.at + 1} 式`}</span>` : due(r) ? '<span class="gr-tag gr-due">該複習了</span>' : r && r.ok ? '<span class="gr-tag gr-ok">✓ 練熟</span>' : r ? `<span class="gr-tag gr-new">總複習最好 ${r.best}/${r.of || m.forms.length}</span>` : '<span class="gr-tag gr-new">新招式</span>';
      html += `<button class="gr-mv" data-i="${i}"><span class="gr-ic">${m.ic || ['🗣️', '📯', '💪', '⏳'][i] || '📜'}</span><span><b>${m.name}</b>${tag}<br><span class="small">${esc(m.sub)}</span></span></button>`;
    }
    root.innerHTML = `<h3 class="gr-h">📜 文法・修練御字術</h3>
      <div class="gr-yu small">每個文法點是一招。看懂招式、練到幾乎全對，就算<b>練熟</b>。練熟的招越多，<b>御字術</b>層數越高（國中 64 招到第 6 層，高中練完才走完 10 層）。練熟的招式隔幾天會提醒你複習。<br>現在：<b>${lvName(L)}</b>（已練熟 ${movesDone()} 招${L < 10 ? `，下一層需 ${LV_NEED[L]} 招，還差 ${nextNeed()} 招` : ''}）</div>
      ${(() => { const Y = YI(), t = Y && window.CnnRead && CnnRead.ysLine ? CnnRead.ysLine() : ''; return t ? `<div class="small" style="margin:4px 0;color:#1c3f8a">⏳ ${t}</div>` : ''; })()}
      <div class="gr-ver"><span class="small muted">課本版本：</span>${Object.entries(VERS).map(([k, n]) => `<button class="btn ${k === v ? 'primary' : ''}" data-v="${k}">${n}</button>`).join('')}</div>
      <div class="gr-qm"><span class="small muted">練習模式</span><br>${MODES.map(([k, n]) => `<button class="btn ${qm()[k] ? 'primary' : ''}" data-qm="${k}">${n}</button>`).join('')}</div>
      <div class="stack" style="gap:8px">${html}</div>
      <p class="muted small" style="margin:0">照${VERS[v]}的課次排。</p>`;
    // 2026-12-20 使用者：第一次練直接進第 1 式的字卡；練完一次以後才出現總覽（複習、選式）
    root.querySelectorAll('.gr-mv[data-i]').forEach(b => (b.onclick = () => openMove(MOVES[+b.dataset.i])));   // 2026-12-20：中途離開，下次從那一式接著練
    root.querySelectorAll('[data-qm]').forEach(b => (b.onclick = () => { const g2 = st(), q = qm(); q[b.dataset.qm] = q[b.dataset.qm] ? 0 : 1; if (!Object.values(q).some(Boolean)) return; g2.qm = q; g2.qmv = 2; O.set(g2); home(); }));
    root.querySelectorAll('.gr-ver [data-v]').forEach(b => (b.onclick = () => { const g2 = st(); g2.ver = b.dataset.v; O.set(g2); home(); }));
  }
  function openMove(m) { const r = st().m[m.id] || {}; r.at > 0 ? (r.at >= m.forms.length ? review(m) : form(m, r.at)) : learn(m); }   // 2026-12-20 使用者：點進一招先列出所有式（大字、一式一條）
  // 2026-12-20 使用者「一個訣做完也要直接自動跳下一個訣」：照目前版本的課次順序，找下一個還沒練熟的招式
  function nextMove(m) {
    const g = st(), v = g.ver || 'k';
    const ids = LIST.filter(x => x[v] && x.id).sort((a, b) => a[v][0] - b[v][0] || a[v][1] - b[v][1] || a[v][2] - b[v][2] || LIST.indexOf(a) - LIST.indexOf(b)).map(x => x.id);
    const i = ids.indexOf(m.id), rest = ids.slice(i + 1).concat(ids.slice(0, Math.max(0, i)));
    const id = rest.find(d => !(g.m[d] || {}).ok); return id ? MOVES.find(x => x.id === id) : null;
  }
  function learn(m) {   // 招式總覽：列出所有式（一式一條大按鈕），點哪一式就練哪一式；或從第 1 式整招練、直接總複習
    const g = st(), fd = g.fd || {}, sk = ((g.m[m.id] || {}).sk) || {}, gm = hasGame();
    root.innerHTML = `<button class="btn" id="grBack">← 招式列表</button>
      <h3 class="gr-h">${m.name}<span class="muted small" style="font-weight:400">　${esc(m.sub)}</span></h3>
      ${gm ? `<p class="small" style="margin:0 0 8px;color:#6b5bd6">📜 累積練完 ${g.fc || 0} / ${FGRP} 式（哪一招的式都算，每一式第一次練完才算），滿 ${FGRP} 式＝練完一組的獎勵</p>` : ''}
      <button class="btn primary big" id="grStart" style="width:100%;margin-bottom:10px">▶ 從第 1 式開始練（共 ${m.forms.length} 式）</button>
      <div class="stack" style="gap:8px">${m.forms.map((f, i) => `<button class="gr-mv gr-fm" data-f="${i}"><span class="gr-cn">第 ${i + 1} 式</span><span>${esc(f.n)}${sk[i] ? ' <span class="gr-tag gr-due">略過</span>' : fd[m.id + ':' + i] ? ' <span class="gr-tag gr-ok">✓ 練過</span>' : ''}</span></button>`).join('')}</div>
      <button class="btn big" id="grRev" style="width:100%;margin-top:10px">🌀 直接總複習</button>`;
    root.querySelector('#grBack').onclick = home;
    root.querySelector('#grStart').onclick = () => { queue = null; form(m, 0); };
    root.querySelectorAll('[data-f]').forEach(b => (b.onclick = () => { queue = null; form(m, +b.dataset.f); }));   // 2026-12-21 使用者「練完一式自動滾下一式 不要停」：從列表點哪一式，就從那一式一路往下練到總複習
    root.querySelector('#grRev').onclick = () => { solo = false; review(m); };
    window.scrollTo(0, 0);
  }
  // 2026-12-20 使用者：每一式「選對、選錯、是非」各 2 題（預設），排句子在練習模式裡勾；答對自動下一題、+800 金幣
  const MODES = [['mc', '✅ 選對'], ['tf', '⭕ 是非'], ['order', '🧩 排句子'], ['fix', '🔍 選錯']];   // 2026-12-21 使用者：預設選對 2 題＋是非 1 題；選錯移到後面，要自己打開
  const qm = () => { const g = st(); if (g.qm && g.qmv !== 2) { g.qm.fix = 0; if (!Object.values(g.qm).some(Boolean)) g.qm.mc = 1; g.qmv = 2; O.set(g); } return Object.assign({ mc: 1, fix: 0, tf: 1, order: 0 }, g.qm || {}); };   // 舊的設定：選錯一律先關掉一次（使用者 12-21）
  const fill = (q, o) => (o[0] === "'" ? q.replace(' ___', o) : q.replace('___', o));
  const CJK = /[\u3400-\u9fff]/;
  const wrong1 = opts => opts.slice(1).find(o => o[0] !== "'");
  function pools(m, f) {
    const all = [...f.q, f.r], mcs = all.filter(x => x[0] === 'mc'), fixs = all.filter(x => x[0] === 'fix'), ords = all.filter(x => x[0] === 'order');
    const mAll = m.forms.flatMap(g => [...g.q, g.r]).filter(x => x[0] === 'mc'), rightA = new Set(mAll.map(x => x[2][0].toLowerCase()));
    // 干擾選項：只拿同一組選項裡的、而且不是任何一題的正確答案（免得出現其實也對的選項）
    const famOf = (cor, bw) => [...new Set(mAll.filter(x => x[2].includes(cor) || x[2].includes(bw)).flatMap(x => x[2]))].filter(o => !rightA.has(o.toLowerCase()) && o.toLowerCase() !== bw.toLowerCase() && o.toLowerCase() !== cor.toLowerCase() && o[0] !== "'");
    const P = { mc: mcs.slice(), fix: fixs.slice(), order: ords.slice(), tf: [] };
    // 從抓錯字題做選對題（改正是好幾個字的不做）；nogen：錯的選項只是意思不對（例如介系詞），不拿來當錯句
    for (const x of fixs) { const [, sent, bad, cor0, why] = x, cor = cor0.replace(/[.?!]$/, ''); if (cor[0] === '（' || / /.test(cor)) continue; const ws = sent.split(' '), w = ws[bad], pu = (w.match(/[.?!,]$/) || [''])[0], bw = w.replace(/[.?!,]$/, '');
      const ds = shuf(famOf(cor, bw)).slice(0, 2);
      P.mc.push(['mc', ws.map((t, j) => (j === bad ? '___' + pu : t)).join(' '), [cor, bw, ...ds], why]); }
    // 從選選看做抓錯字題（放最主要的錯答案）
    for (const x of mcs) { const [, q, opts, why] = x, wr = wrong1(opts); if (f.nogen || CJK.test(q) || !q.includes('___') || !wr || opts[0][0] === "'") continue;
      const ws = q.split(' '), j = ws.findIndex(t => t.includes('___')); if (j < 0) continue; const w2 = ws.slice(); w2[j] = ws[j].replace('___', wr);
      P.fix.push(['fix', w2.join(' '), j, opts[0], why, w2]); }
    // 是非：對的句子、錯的句子
    const T = [], F = [];
    for (const x of mcs) { const [, q, opts, why] = x; if (CJK.test(q)) continue; if (q.includes('___')) { T.push([fill(q, opts[0]), why]); const wr = wrong1(opts); if (wr && !f.nogen) F.push([fill(q, wr), why, fill(q, opts[0])]); } else { T.push([opts[0], why]); F.push([opts[1], why, opts[0]]); } }
    for (const x of fixs) { const [, sent, bad, cor0, why] = x, cor = cor0.replace(/[.?!]$/, ''), ws = sent.split(' '); const fx = cor[0] === '（' ? ws.filter((_, j) => j !== bad).join(' ') : ws.map((w, j) => (j === bad ? cor + ((w.match(/[.?!]$/) || [''])[0]) : w)).join(' '); F.push([sent, why, fx]); T.push([fx, why]); }
    for (const x of ords) T.push([x[1], x[2]]);
    // 2026-12-21 使用者「複習的時候避免用一樣的題目」：是非題把所有對句、錯句都放進題庫，再挑沒做過的
    for (const z of T) P.tf.push(['tf', z[0], true, z[1], '']); for (const z of F) P.tf.push(['tf', z[0], false, z[1], z[2]]);
    if (!P.order.length && f.ex[0]) P.order.push(['order', f.ex[0][0].split(/(?<=[.?!]) /)[0], '照英文的順序排。']);
    return P;
  }
  let autoT = 0, lastSay = Promise.resolve();
  let run = { q: 0, ok: 0, coins: 0 };   // 這一招這一輪答了幾題、答對幾題、賺多少（練完一招算獎勵用）
  // 念出來並回傳念完的時間點（沒有語音就當 1.5 秒）
  const sayP = t => { try { const S = SP(); if (S) { S.stop(); return Promise.resolve(S.say(t, 0.85)); } } catch (e) { /* */ } say(t); return new Promise(r => setTimeout(r, 1500)); };
  // 錯句 → 改正句：改過的字標出來
  function diffHtml(bad, good) {
    const a = bad.split(' '), b = good.split(' '); let i = 0, j = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    return b.map((w, k) => (k >= i && k < b.length - j ? `<mark class="gr-mk">${esc(w)}</mark>` : esc(w))).join(' ');
  }
  /* 2026-12-21 使用者「複習的時候避免用一樣的題目」：記住每一式做過哪些題（g.sn["招:式"]＝題目代碼，舊→新），
     出題先挑沒做過的（隨機），都做過了就從最久以前做的開始輪 */
  const qh = x => { const t = x[0] + '|' + x[1] + '|' + (x[0] === 'mc' ? x[2][0] : x[0] === 'tf' ? x[2] : ''); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
  const seenOf = (mid, fi) => ((st().sn || {})[mid + ':' + fi] || '').split(' ').filter(Boolean);
  function markSeen(mid, fi, x) { try { const g = st(), k = mid + ':' + fi, h = qh(x); g.sn = g.sn || {}; const a = (g.sn[k] || '').split(' ').filter(z => z && z !== h); a.push(h); g.sn[k] = a.slice(-40).join(' '); O.set(g); } catch (e) { /* */ } }
  const fresh = (arr, seen, n) => shuf(arr).map(x => [x, seen.indexOf(qh(x))]).sort((a, b) => a[1] - b[1]).map(z => z[0]).slice(0, n);   // 沒做過的（-1）排前面，再來最久以前做的
  function buildQs(m, f, fi) {   // 一式的練習：照題型順序，每種 2 題（沒做過的優先）
    const P = pools(m, f), on = m.ord ? Object.assign({}, qm(), { order: 1 }) : qm(), out = [], seen = seenOf(m.id, fi);
    P.fix = P.fix.filter(x => x[2] < 9);   // 一鍵作答：錯字要在 1～9 之內
    // 2026-12-20 使用者「連對 3 題才跳過」：題型輪流排（選對、選錯、是非、選對、選錯、是非…），前 3 題剛好各一種
    const per = MODES.filter(([k]) => on[k]).map(([k]) => fresh(P[k], seen, (k === 'order' && !m.ord) || k === 'tf' ? 1 : 2));   // 是非每式 1 題
    for (let i = 0; i < 2; i++) per.forEach(a => { if (a[i]) out.push(a[i]); });
    return out.length ? out : fresh(P.mc, seen, 2);
  }
  function reviewQ(m, f, fi) {   // 總複習每式 1 題：從勾了的題型裡挑最沒做過的（留下來的那題優先）
    const on = m.ord ? Object.assign({}, qm(), { order: 1 }) : qm(), seen = seenOf(m.id, fi);
    if (on[f.r[0]] && !seen.includes(qh(f.r))) return f.r;
    const P = pools(m, f); P.fix = P.fix.filter(x => x[2] < 9);
    const all = MODES.map(x => x[0]).filter(k => on[k] && (k !== 'order' || m.ord)).flatMap(k => P[k]);
    return fresh(all.length ? all : [f.r], seen, 1)[0] || f.r;
  }
  function bar(m, frac, label) { return `<div style="text-align:right;margin:-4px 0 4px"><button class="cnr-ib2" onclick="Gram.home()">✕ 回招式列表</button></div><div class="gr-bar"><i style="width:${Math.round(frac * 100)}%"></i></div><p class="muted small" style="margin:6px 0 0">${m.name}・${label}</p>`; }
  // 每一式的大卡片：重點＋例句，一進來就念例句
  /* 2026-12-20 使用者「這組文法太簡單可以在字卡那裡按跳過…有跳的話要答對9成」：法卡上可以按「跳過」；跳過的式記在 r.sk（標「略過」，總複習那題不給金幣）；
     有跳過任何一式，總複習要 9 成（沒跳過 8 成）；整招的獎勵（活動券、練熟加碼、御時碎片）只在總複習過關時給；
     沒過：回去練總複習答錯的那幾式（queue），練完再總複習 */
  let queue = null, revWrong = new Set(), partCb = null, partEnd = false;   // partCb：學習地圖只練幾式，練完呼叫（不進總複習）
  const skips = m => Object.keys(((st().m[m.id] || {}).sk) || {}).length;
  const needOf = m => Math.ceil(m.forms.length * (skips(m) ? 0.9 : 0.8));
  let solo = false, remDone = new Set();   // remDone：這一輪已經補練過的式（同一式只補一次）
  function saveAt(m, n) { const g = st(), r = g.m[m.id] = g.m[m.id] || { best: 0 }; r.at = n; O.set(g); }   // 每一式做完就存（跟著代號同步）
  /* 2026-12-20 使用者「六個式練完也可以算練了一組絕 不用同一組絕下面的」「獎品就是跟一組絕一樣」：
     任何招的式，第一次練完（不是跳過）就算 1 式，累積 6 式＝練完一組的獎勵（Game.groupDone＋第一次活動券）；同一式重練不再算（防刷）。
     算進這 6 式的題數、金幣從這一招的 run 扣掉，總複習過關的整招獎勵不會重複算。一般版沒有 Game：不算。 */
  const FGRP = 6;
  const hasGame = () => typeof Game !== 'undefined' && Game.groupDone && Game.resultHtml && !(Game.on && !Game.on());
  function formCount(m, i, q0, ok0, c0, cb) {
    const g = st(), key = m.id + ':' + i; g.fd = g.fd || {};
    if (g.fd[key]) return cb();
    try { if (window.CnnRead && CnnRead.ptAdd) CnnRead.ptAdd('gf', 1); } catch (e) { /* */ }   // 練習點：每式第一次練完 2 點（PTS20261221）
    if (TENSE.includes(m.id)) { const f0 = (YI() || {}).frag; setTimeout(() => ysPop(f0), 300); }   // 御時碎片 ×1（2026-12-21：時態的每一式第一次練完）
    if (!hasGame()) { g.fd[key] = 1; O.set(g); return cb(); }   // 一般版：只記「練過這一式」（御時碎片用），沒有一組的獎勵
    const dq = Math.max(0, run.q - q0), dok = Math.max(0, run.ok - ok0), dc = Math.max(0, run.coins - c0);
    run.q -= dq; run.ok -= dok; run.coins -= dc;
    g.fd[key] = 1; g.fc = (g.fc || 0) + 1; g.fq = (g.fq || 0) + dq; g.fok = (g.fok || 0) + dok; g.fcn = (g.fcn || 0) + dc;
    if (g.fc < FGRP) { O.set(g); return cb(); }
    const R = { q: g.fq, ok: g.fok, coins: g.fcn }; g.fc = 0; g.fq = 0; g.fok = 0; g.fcn = 0; O.set(g);
    clearTimeout(autoT); try { SP() && SP().stop(); } catch (e) { /* */ }
    const res = { coins: R.coins, acc: R.q ? R.ok / R.q : 0, q: R.q, ok: R.ok };
    try { Object.assign(res, Game.groupDone(R.q, true) || {}); } catch (e) { /* */ }
    try { if (!res.ticket && Game.addTk) { Game.addTk(); res.ticket = 1; } } catch (e) { /* */ }
    let html = '';
    try { html = Game.resultHtml(res) || ''; } catch (e) { return cb(); }
    html = html.replace(/(學|練)完一組新單字，/g, '累積練完 6 式，').replace('練下一組新單字會接著算', '練下一招或下一組單字會接著算').replace(/組新單字，再/g, '組（招），再')
      .replace('這一回合賺到', '這 6 式賺到').replace('這一組賺到', '這 6 式賺到');
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto';
    el.innerHTML = `<div class="card" style="max-width:420px;width:100%;max-height:90vh;overflow:auto;text-align:center"><div style="font-size:48px">📜</div><h3 class="gr-h">累積練完 ${FGRP} 式＝練完一組！</h3><div>${html}</div><button class="btn primary big" id="grFgOk" style="width:100%;margin-top:10px">收下，繼續練 →</button></div>`;
    document.body.appendChild(el);
    let gone = false; const close = () => { if (gone) return; gone = true; el.remove(); cb(); };
    el.querySelector('#grFgOk').onclick = close;
    try { if (Game.bindResult) Game.bindResult(() => { if (!gone) { gone = true; el.remove(); } if (window.CnnRead && CnnRead.open) CnnRead.open('', 'gram'); else if (root && root.isConnected) home(); }); } catch (e) { /* */ }
  }
  function form(m, i, one) {
    // 法卡念到一半就按「練習這一式」（或 Enter）：先停掉念的聲音，再出題（2026-12-21 使用者）
    if (!root._grStop) { root._grStop = 1; root.addEventListener('click', e => { if (e.target && e.target.closest && e.target.closest('#grGo')) { clearTimeout(autoT); try { SP() && SP().stop(); } catch (er) { /* */ } } }, true); }
    solo = !!one; remDone = new Set();
    const q0 = run.q, ok0 = run.ok, c0 = run.coins;
    const f = m.forms[i];
    const qs = buildQs(m, f, i);
    root.innerHTML = `${bar(m, i / (m.forms.length + 1), `第 ${i + 1} / ${m.forms.length} 式`)}
      <div class="gr-card"><div class="gr-cn">第 ${i + 1} 式</div><div class="gr-ct">${esc(f.n)} <button class="gr-say" id="grSayP" aria-label="念這一式的重點">🔊</button></div><div class="gr-cp">${f.p}</div>
      ${f.ex.map((e, k) => `<div class="gr-ce" data-exk="${k}"><button class="gr-say" data-k="${k}" aria-label="念出來">🔊</button><div><div class="gr-cen">${kwHtml(f, e[0])}</div><div class="gr-cez">${esc(e[1])}${e[2] ? `　<span class="gr-tag gr-new">小說・第 ${e[2]} 課</span>` : ''}</div></div></div>`).join('')}</div>
      <button class="btn primary big" id="grGo" style="width:100%">✍️ 練習這一式（${qs.length} 題）</button>
      ${solo || queue ? '' : `<button class="btn" id="grSkip" style="width:100%;margin-top:8px">⏭ 太簡單，跳過這一式<br><span class="small muted">跳過的式不算金幣；有跳過，總複習要答對 9 成</span></button>`}`;
    root.querySelectorAll('.gr-say[data-k]').forEach(b => (b.onclick = () => say(f.ex[+b.dataset.k][0])));
    root.querySelector('#grSayP').onclick = () => sayCard(f, 'p');
    const next = () => { if (partEnd) return; if (queue && !queue.length && partCb) { const c = partCb; queue = null; partCb = null; partEnd = true; return c(); } return (queue ? (queue.length ? form(m, queue.shift()) : (queue = null, review(m))) : i + 1 < m.forms.length ? form(m, i + 1) : review(m)); };
    const unskip = () => { const g = st(), r = g.m[m.id]; if (r && r.sk && r.sk[i]) { delete r.sk[i]; O.set(g); } };   // 真的練過了：拿掉「略過」
    root.querySelector('#grGo').onclick = () => quiz(m, qs, 0, i, () => (unskip(), (O.lmForm && O.lmForm(m.id, i)), solo || queue ? 0 : saveAt(m, i + 1), formCount(m, i, q0, ok0, c0, () => (solo ? learn(m) : next()))));
    const sk = root.querySelector('#grSkip');
    if (sk) sk.onclick = () => { clearTimeout(autoT); try { SP() && SP().stop(); } catch (e) { /* */ }
      const g = st(), r = g.m[m.id] = g.m[m.id] || { best: 0 }; r.sk = r.sk || {}; r.sk[i] = 1; O.set(g); saveAt(m, i + 1); next(); };
    window.scrollTo(0, 0);
    clearTimeout(autoT);
    // 2026-12-20 使用者「不要等按」：字卡念完就自動開始練習（按 🔊 重聽不會自動跳）
    setTimeout(async () => { const go = root.querySelector('#grGo'); if (!go) return; const done = await sayCard(f); if (go.isConnected) autoT = setTimeout(() => { if (go.isConnected) go.click(); }, done ? 1500 : 6000); }, 400);
  }
  // 一串題目：一題一題做，做完呼叫 onEnd(答對數)
  function quiz(m, qs, k, fi, onEnd, ok = 0, review) {
    if (k >= qs.length) return onEnd(ok);
    const x = qs[k], label = x.extra ? `第 ${fi + 1} 式・補練 ${k + 1} / ${qs.length}` : review ? `總複習 第 ${k + 1} / ${qs.length} 題` : `第 ${fi + 1} 式・練習 ${k + 1} / ${qs.length}`;
    const nf = m.forms.length + 1, doneN = review ? (nf - 1 + k / qs.length) / nf : (fi + k / qs.length) / nf;
    const pf = m.forms[review ? x.fi || 0 : fi];   // 2026-12-20 使用者：作答時要能回去看法卡（展開看，不影響進度）
    const peek = pf ? `<details class="gr-peek"><summary>📖 看法訣（第 ${(review ? x.fi || 0 : fi) + 1} 式）</summary><div class="gr-ct">${esc(pf.n)}</div><div class="gr-cp">${pf.p}</div></details>` : '';
    const shell = (t, body) => { root.innerHTML = `${bar(m, doneN, label)}<div class="gr-qt">${{ '選選看': '✅ 選對', '排句子': '🧩 排句子', '抓錯字': '🔍 選錯', '是非': '⭕ 是非' }[t] || t}</div>${body}${peek}<div id="grFb"></div>`; window.scrollTo(0, 0);
      const pk = root.querySelector('.gr-peek'); if (pk) pk.ontoggle = () => { if (pk.open) sayCard(pf); else try { SP() && SP().stop(); } catch (e) { /* */ } };   // 打開就照字卡的方式再念一次
    };   // 2026-12-20 使用者：題型大字、整頁字放大
    const fb = (right, why, ans) => {
      root.querySelector('#grFb').innerHTML = `<div class="gr-why">${right ? '✅ 答對了！' : `❌ ${ans ? `正確是：<b>${esc(ans)}</b>` : '再看一次'}`}<br><span>${esc(why)}</span></div><button class="btn primary big" id="grNext" style="margin-top:10px;width:100%">${x.extra ? '繼續 →' : k + 1 >= qs.length ? (review ? '看結果' : solo ? '回總覽' : fi + 1 < m.forms.length ? `下一式 →` : '進入總複習 →') : '下一題'}</button>`;
      const nx = root.querySelector('#grNext'); const skip = !review && k === 2 && ok + (right ? 1 : 0) === 3 && qs.length > 3;   // 2026-12-20 使用者：連對 3 題（選對、選錯、是非各一）才跳過這一式剩下的題（原本前兩題對就跳）
      if (skip) nx.textContent = solo ? '連對 3 題！回總覽' : fi + 1 < m.forms.length ? '連對 3 題！下一式 →' : '連對 3 題！進入總複習 →';
      const go = () => (skip ? onEnd(2) : quiz(m, qs, k + 1, fi, onEnd, ok + (right ? 1 : 0), review));
      // 2026-12-20 使用者：答錯就回法卡只念重點和說明（不念例句），再補答 2 題；同一式只補一次，補答又錯就給正確答案往下
      const cfi = review ? x.fi || 0 : fi, need = !right && !x.extra && !remDone.has(cfi);
      markSeen(m.id, x.extra ? x.fi : cfi, x);   // 記住做過這題（下次先出沒做過的）
      if (need) { remDone.add(cfi); nx.textContent = '📖 回法卡再看一次'; }
      nx.onclick = () => { clearTimeout(autoT); need ? remedy(m, cfi, x, go) : go(); };
      run.q++; if (right) run.ok++;
      if (review && !right) revWrong.add(x.fi || 0);
      const skd = review && (((st().m[m.id] || {}).sk) || {})[x.fi || 0];   // 跳過的式：總複習那題不給金幣
      if (right && !skd) try { if (typeof Game !== 'undefined' && Game.earn) run.coins += Game.earn('gram:' + x[0] + ':' + x[1], !review && (st().fd || {})[m.id + ':' + fi] ? 200 : 800) || 0; } catch (e) { /* */ }   // 答對：金幣 +800（同一題每天算一次）
      // 2026-12-20 使用者「滾動要快一點，不要等按」：念完就自動往下（答對馬上走；答錯多停 2 秒讓他看）
      clearTimeout(autoT);
      Promise.race([lastSay, new Promise(r => setTimeout(r, right ? 2500 : 6000))]).then(() => { if (nx.isConnected) autoT = setTimeout(() => { if (nx.isConnected) nx.click(); }, right ? 250 : 2000); });
    };
    if (x[0] === 'mc') {
      const [, q, opts, why] = x, sh = shuf(opts);
      shell('選選看', `<p class="gr-ins">選出正確的答案</p><div class="gr-q">${esc(q).replace('___', '<u>　　　</u>')}</div><div class="gr-opts">${sh.map((o, j) => `<button class="btn" data-o="${esc(o)}"><span class="gr-n">${NUM[j]}</span>${esc(o)}</button>`).join('')}</div>`);
      root.querySelectorAll('.gr-opts button').forEach(b => (b.onclick = () => {
        const right = b.dataset.o === opts[0];
        root.querySelectorAll('.gr-opts button').forEach(c => { c.disabled = true; if (c.dataset.o === opts[0]) c.classList.add('right'); });
        if (!right) b.classList.add('wrong');
        lastSay = sayP(q.includes('___') ? q.replace(/___/, opts[0]).replace(/ — /, '. ') : opts[0]);
        fb(right, why, right ? '' : opts[0]);
      }));
    } else if (x[0] === 'order') {
      const [, sent, why] = x, words = sent.split(' '), pick = [];
      const sh = (() => { let s; do s = shuf(words); while (words.length > 2 && s.join(' ') === sent); return s; })();
      shell('排句子', `<p class="gr-ins">照順序點字，排出正確的句子（點上面的字可以拿回來）</p><div class="gr-chips gr-ans" id="grAns"></div><div class="gr-chips" id="grPool" style="border:0;margin-top:8px">${sh.map((w, j) => `<button class="gr-chip" data-k="${j}"><span class="gr-n">${NUM[j] || ''}</span>${esc(w)}</button>`).join('')}</div>`);
      const ans = root.querySelector('#grAns'), pool = root.querySelectorAll('#grPool .gr-chip');
      const redraw = () => {
        ans.innerHTML = pick.map((j, n) => `<button class="gr-chip" data-j="${n}">${esc(sh[j])}</button>`).join('');
        pool.forEach(b => b.classList.toggle('used', pick.includes(+b.dataset.k)));
        ans.querySelectorAll('.gr-chip').forEach(b => (b.onclick = () => { pick.splice(+b.dataset.j, 1); redraw(); }));
        if (pick.length === words.length) {
          const right = pick.map(j => sh[j]).join(' ') === sent;
          pool.forEach(b => (b.disabled = true)); ans.querySelectorAll('.gr-chip').forEach(b => (b.disabled = true)); lastSay = sayP(sent);
          fb(right, right ? why : why, right ? '' : sent);
        }
      };
      pool.forEach(b => (b.onclick = () => { pick.push(+b.dataset.k); redraw(); }));
      redraw();
    } else if (x[0] === 'tf') {
      const [, sent, isT, why, fx] = x;
      shell('是非', `<p class="gr-ins">這句英文對不對？</p><div class="gr-q">${esc(sent)}</div><div class="gr-opts"><button class="btn" data-o="1"><span class="gr-n">①</span>⭕ 對</button><button class="btn" data-o="0"><span class="gr-n">②</span>❌ 錯</button></div>`);
      root.querySelectorAll('.gr-opts button').forEach(b => (b.onclick = () => {
        const right = (b.dataset.o === '1') === isT;
        root.querySelectorAll('.gr-opts button').forEach(c => { c.disabled = true; if ((c.dataset.o === '1') === isT) c.classList.add('right'); });
        if (!right) b.classList.add('wrong');
        lastSay = sayP(isT ? sent : fx); fb(right, (isT ? '這句是對的。' : '這句是錯的。') + ' ' + why, right ? '' : (isT ? '對' : '錯'));
        if (!isT) root.querySelector('.gr-why').insertAdjacentHTML('beforeend', `<div class="gr-cor">✏️ 改正：${diffHtml(sent, fx)}</div>`);   // 2026-12-20 使用者：是非題錯的句子要校正
      }));
    } else {
      const [, sent, bad, cor0, why] = x, cor = cor0.replace(/[.?!]$/, ''), ws = x[5] || sent.split(' ');
      shell('抓錯字', `<p class="gr-ins">這句有一個地方錯了，點出錯的那個字</p><div class="gr-chips gr-fix" style="border:0">${ws.map((w, j) => `<button class="gr-chip" data-k="${j}"><span class="gr-n">${NUM[j] || ''}</span>${esc(w)}</button>`).join('')}</div>`);
      root.querySelectorAll('.gr-fix .gr-chip').forEach(b => (b.onclick = () => {
        const right = +b.dataset.k === bad;
        root.querySelectorAll('.gr-fix .gr-chip').forEach(c => { c.disabled = true; if (+c.dataset.k === bad) c.classList.add('bad'); });
        const fixed = cor.startsWith('（') ? ws.filter((_, j) => j !== bad).join(' ') : ws.map((w, j) => (j === bad ? cor + (/[.?!]$/.test(w) ? w.slice(-1) : '') : w)).join(' ');
        lastSay = sayP(fixed); fb(right, why, `${ws[bad]} → ${cor}（${fixed}）`);
        if (right) root.querySelector('.gr-why').insertAdjacentHTML('afterbegin', `<b>${esc(fixed)}</b><br>`);
      }));
    }
  }
  function remedy(m, i, wrongQ, cont) {
    const f = m.forms[i];
    const P = pools(m, f); P.fix = P.fix.filter(q => q[2] < 9);
    const on = qm(), all = MODES.map(z => z[0]).filter(t => on[t] && t !== 'order').flatMap(t => P[t]).filter(q => q[1] !== wrongQ[1]);
    const extra = fresh(all.length ? all : P.mc, seenOf(m.id, i), 2).map(q => Object.assign(q.slice(), { extra: 1, fi: i }));
    root.innerHTML = `${bar(m, i / (m.forms.length + 1), `第 ${i + 1} 式・再看一次法卡`)}
      <div class="gr-card"><div class="gr-cn">答錯了，再看一次第 ${i + 1} 式</div><div class="gr-ct">${esc(f.n)}</div><div class="gr-cp">${f.p}</div>
      ${f.ex.map(e => `<div class="gr-ce"><div><div class="gr-cen">${kwHtml(f, e[0])}</div><div class="gr-cez">${esc(e[1])}</div></div></div>`).join('')}</div>
      <button class="btn primary big" id="grGo" style="width:100%">✍️ 再答 ${extra.length} 題</button>`;
    root.querySelector('#grGo').onclick = () => { clearTimeout(autoT); quiz(m, extra, 0, i, cont, 0, false); };
    window.scrollTo(0, 0); clearTimeout(autoT);
    setTimeout(async () => { const go = root.querySelector('#grGo'); if (!go) return; const S = SP(); await sayCard(f, 'p'); if (go.isConnected) autoT = setTimeout(() => { if (go.isConnected) go.click(); }, S ? 900 : 6000); }, 300);
  }
  // 總複習：每一式留下來的那一題（沒練過），打亂；答對 8 成算練熟
  function review(m) {
    root.innerHTML = `${bar(m, m.forms.length / (m.forms.length + 1), '總複習')}<div class="gr-card" style="text-align:center"><div class="gr-ct">🌀 總複習</div><div class="gr-cp">${m.forms.length} 式全部混在一起，每式 1 題（跳過的式也會考）。<br>答對 ${needOf(m)} 題以上就算<b>練熟</b>${skips(m) ? '（有跳過，要 9 成）' : ''}！</div></div><button class="btn primary big" id="grGo" style="width:100%">開始總複習</button>`;
    root.querySelector('#grGo').onclick = () => { clearTimeout(autoT); remDone = new Set(); revWrong = new Set(); quiz(m, shuf(m.forms.map((f, i) => Object.assign(reviewQ(m, f, i).slice(), { fi: i }))), 0, 0, ok => done(m, ok), 0, true); };
    window.scrollTo(0, 0); clearTimeout(autoT); autoT = setTimeout(() => { const go = root.querySelector('#grGo'); if (go) go.click(); }, 2500);   // 不用按，自動開始
  }
  /* 每一招練完＝練完一組單字的獎勵（2026-12-20 使用者「獎勵比照單字組練完一組」）：
     照各版本 Game.groupDone 的規則：題數累計天機寶鼎（滿 20 題送 1 次）、連續 3 組（招）送超高級天機寶鼎、發現寶箱的組數；
     第一次練完這一招送 1 張活動券（可以打小怪、參加靈魚池活動或拉天機寶鼎）；第一次練熟（總複習過關）再加 2,000 金幣。
     一般版沒有 Game：什麼都不給（跟單字組一樣） */
  const MASTER_BONUS = 2000;
  function reward(m, first, mastered) {
    const R = run; run = { q: 0, ok: 0, coins: 0 };
    if (typeof Game === 'undefined' || !Game.groupDone || !Game.resultHtml || (Game.on && !Game.on())) return {};
    const res = { coins: R.coins, acc: R.q ? R.ok / R.q : 0, q: R.q, ok: R.ok };
    let bonus = 0;
    try { if (mastered && Game.earn) { bonus = Game.earn('gramok:' + m.id, MASTER_BONUS) || 0; res.coins += bonus; } } catch (e) { /* */ }
    if (!bonus) return {};   // 2026-12-20 使用者：一組的獎勵改成「累積 6 式」給；整招總複習過關只給第一次練熟加碼
    const html = `<div class="g-result"><p class="g-spin-note">📜 第一次練熟「${esc(m.name)}」，加碼 ${bonus.toLocaleString()} 金幣！</p></div>`;
    const box = document.createElement('div'); box.id = 'grRw'; box.style.marginTop = '12px'; box.innerHTML = html;
    root.appendChild(box);
    box.addEventListener('click', () => clearTimeout(autoT), true);   // 按了商店、天機寶鼎等：不要自動跳下一招
    const back = () => { if (window.CnnRead && CnnRead.open) CnnRead.open('', 'gram'); else if (root && root.isConnected) home(); };
    return {};   // 有天機寶鼎、寶箱：停下來讓他拉
  }
  function done(m, ok) {
    const n = m.forms.length, need = needOf(m), skipped = skips(m);
    const g = st(), r = g.m[m.id] = g.m[m.id] || { best: 0 }, was = !!r.ok, first = !r.done, L0 = lvl(), ptDue = was && r.next && today() >= r.next;
    r.best = Math.max(r.best || 0, ok); r.of = n; r.done = 1; delete r.at; r.last = today();
    const pass = ok >= need;
    if (pass) { delete r.sk; r.ok = 1; r.n = Math.min(GAP.length - 1, was ? (r.n || 0) + 1 : 0); r.next = today() + GAP[r.n] * DAY; }
    else if (was) { r.n = 0; r.next = today() + DAY; }
    if (pass && ptDue) { try { if (window.CnnRead && CnnRead.ptAdd) CnnRead.ptAdd('gr', n); } catch (e) { /* */ } }   // 練習點：到期複習過關，每式 1 點（PTS20261221）   // 複習沒過：明天再複習一次（練熟不會被拿掉）
    O.set(g);
    const L = lvl();
    root.innerHTML = `<div class="card" style="text-align:center"><div style="font-size:48px">${pass ? '🎉' : '💪'}</div>
      <h3 class="gr-h">${m.name}・總複習：答對 ${ok} / ${n}</h3>
      <p>${pass ? (was ? `複習過關！下次 ${GAP[r.n]} 天後再複習。` : (L > L0 ? `練熟了！<b>${lvName(L)}</b>！` : `練熟了！${L < 10 ? `再練熟 ${nextNeed()} 招，御字術升第 ${L + 1} 層。` : ''}`)) : `要答對 ${need} 題才算練熟${skipped ? '（有跳過的式，要 9 成）' : ''}。${revWrong.size ? `先回去練答錯的 ${revWrong.size} 式，再做一次總複習！` : '再練一次吧！'}`}</p>
      <div class="stack" style="gap:8px">${!pass && revWrong.size ? `<button class="btn primary big" id="grWrong">📖 練答錯的 ${revWrong.size} 式 → 重考</button>` : ''}<button class="btn ${!pass && revWrong.size ? '' : 'primary big'}" id="grAgain" ${!pass && revWrong.size ? 'hidden' : ''}>${pass ? '再練一次' : '從第 1 式再練一次'}</button>${pass || revWrong.size ? '' : '<button class="btn" id="grRev">直接再做一次總複習</button>'}<button class="btn" id="grHome">回招式列表</button></div></div>`;
    root.querySelector('#grAgain').onclick = () => form(m, 0);
    const rv = root.querySelector('#grRev'); if (rv) rv.onclick = () => review(m);
    root.querySelector('#grHome').onclick = () => { clearTimeout(autoT); home(); };
    root.querySelector('#grAgain').onclick = () => { clearTimeout(autoT); queue = null; form(m, 0); };
    const wb = root.querySelector('#grWrong'); if (wb) wb.onclick = () => { clearTimeout(autoT); const L2 = [...revWrong].sort((a, b) => a - b); queue = L2.slice(1); form(m, L2[0]); }; if (rv) rv.onclick = () => { clearTimeout(autoT); review(m); };
    if (pass && !was && L > L0 && O.levelUp) O.levelUp(L);
    const rw = pass ? reward(m, !was, !was) : (run = { q: 0, ok: 0, coins: 0 }, {});   // 整招獎勵只在總複習過關時給（2026-12-20 使用者）
    if (O.lm) { clearTimeout(autoT); O.lm(m, pass, root); return; }   // 學習地圖：這課還有下一招就接，沒有就回地圖（cnnread.js lmRun）
    const nm = nextMove(m); clearTimeout(autoT);
    // 2026-12-20 使用者「可以讓他選要不要去重考 不然有些人只想趕進度」：沒過也可以先往下一招（這招保持沒練熟、沒獎勵，之後再回來考）
    if (!pass && nm) { root.querySelector('#grHome').insertAdjacentHTML('beforebegin', `<button class="btn" id="grNxMv">⏩ 先往下一招（不拿過關獎勵）：${nm.ic || ''} ${esc(nm.name)}<br><span class="small muted">這招還沒練熟，之後可以回來再考</span></button>`);
      root.querySelector('#grNxMv').onclick = () => { clearTimeout(autoT); queue = null; openMove(nm); }; }
    if (pass && nm && !rw.stop) { const p2 = root.querySelector('.card p'); p2.insertAdjacentHTML('afterend', `<p class="gr-cor" id="grNx">⏩ 5 秒後自動進入下一招：${nm.ic || ''} ${esc(nm.name)}</p>`);
      let t = 5; const tick = () => { const el = document.getElementById('grNx'); if (!el) return; if (--t <= 0) return openMove(nm); el.textContent = `⏩ ${t} 秒後自動進入下一招：${nm.ic || ''} ${nm.name}`; autoT = setTimeout(tick, 1000); }; autoT = setTimeout(tick, 1000); }
  }
  // 鍵盤：1～9 選第幾個答案／字，Enter 或空白鍵＝下一題、開始
  document.addEventListener('keydown', e => {
    if (!root || !root.isConnected || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
    const n = '123456789'.indexOf(e.key);
    if (n >= 0) { const b = [...root.querySelectorAll('.gr-opts button, #grPool .gr-chip, .gr-fix .gr-chip')][n];
      if (b && !b.disabled && !b.classList.contains('used')) { e.preventDefault(); b.click(); } return; }
    if (e.key === 'Enter' || e.key === ' ') { const b = root.querySelector('#grNext') || root.querySelector('#grGo'); if (b) { e.preventDefault(); b.click(); } }
  });
  return { MOVES, LIST, home: () => home(), level: lvl, render(el, opts) { O = opts; root = el; css(); partCb = null; partEnd = false; queue = null; home(); },
    open(el, opts, id) { O = opts; root = el; css(); partCb = null; partEnd = false; queue = null; const m = MOVES.find(x => x.id === id); if (m) openMove(m); else home(); }, _O: () => O,
    // 學習地圖每天幾式：照 fs 的順序練這幾式；rev＝這招最後一式在今天 → 接著總複習（結果走 O.lm），不然練完呼叫 cb
    part(el, opts, id, fs, rev, cb) { O = opts; root = el; css(); const m = MOVES.find(x => x.id === id); queue = null; partCb = null; partEnd = false; solo = false;
      if (!m) return cb();
      if (!fs.length) return rev ? review(m) : cb();
      partCb = rev ? null : cb; queue = fs.slice(1); form(m, fs[0]); } };   // 學習地圖：直接打開某一招
})();
