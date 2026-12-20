// 文法・修練御字術（2026-12-20 使用者：上排「說明」換成「文法」；每個文法點是一招，練熟一招御字術升一層）
// 樣品：七上 4 招（一張卡只講一個重點，每招 6～11 式）。例句盡量用小說（康軒七上）的句子。三個網站共用這個檔案（cnnread.js 按「文法」時才載入）
window.Gram = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* 2026-12-20 使用者「是非訣要盡量分細一點練」「這個就要分三張卡片了」：一招拆成好幾「式」，一張卡只講一個重點
     每式一張大卡片（念給他聽）→ 練 3 題 → 下一式；全部練完再一輪總複習（每式留 1 題沒練過的）
     題目格式：['mc', 題目（___ 是空格；沒有 ___ 就是選句子）, [正解, 錯1, 錯2, 錯3], 說明]｜['order', 句子, 說明]｜['fix', 句子, 錯字位置, 改成, 說明]
     例句第三格＝小說第幾章（康軒七上） */
  const MOVES = [
    { id: 'g7a_be', name: '是非訣', sub: 'be 動詞的否定句、Yes/No 問句、Who…?', forms: [
      { n: 'I 配 am', p: '主詞是 <b>I</b>（我），be 動詞一定用 <b>am</b>。I am 可以縮寫成 I\'m。',
        ex: [['I am Kai.', '我是阿凱。'], ['I am a new student.', '我是新生。']],
        q: [['mc', 'I ___ Kai.', ['am', 'is', 'are', 'be'], 'I 配 am。'], ['fix', 'I is a student.', 1, 'am', 'I 一定配 am。'], ['order', 'I am a new student.', 'I＋am＋…']],
        r: ['mc', 'I ___ thirteen.', ['am', 'is', 'are', 'be'], 'I 配 am。'] },
      { n: 'you、we、they 和兩個以上配 are', p: '<b>you</b>（你、你們）、<b>we</b>（我們）、<b>they</b>（他們），還有<b>兩個人、兩樣東西以上</b>，be 動詞用 <b>are</b>。',
        ex: [['You are a nice boy.', '你是個好孩子。', 1], ['Hu and Nana are my friends.', '阿虎和娜娜是我的朋友。'], ['We are in the same class.', '我們同班。']],
        q: [['mc', 'Hu and Nana ___ my friends.', ['are', 'is', 'am', 'be'], '兩個人以上用 are。'], ['mc', 'We ___ in Class 3.', ['are', 'is', 'am', 'be'], 'we 配 are。'], ['fix', 'They is my friends.', 1, 'are', 'they 配 are。']],
        r: ['mc', 'You ___ a nice boy.', ['are', 'is', 'am', 'be'], 'you 配 are。'] },
      { n: 'he、she、it 和一個配 is', p: '<b>he</b>（他）、<b>she</b>（她）、<b>it</b>（它、牠），還有<b>一個人、一樣東西</b>，be 動詞用 <b>is</b>。',
        ex: [['Nana is fast.', '娜娜很快。'], ['It is a big stone.', '那是一顆大石頭。']],
        q: [['mc', 'Nana ___ fast.', ['is', 'am', 'are', 'be'], 'Nana 是一個人，用 is。'], ['mc', 'The stone ___ heavy.', ['is', 'are', 'am', 'be'], '一顆石頭用 is。'], ['fix', 'He are my brother.', 1, 'is', 'he 配 is。']],
        r: ['mc', 'It ___ my cat.', ['is', 'are', 'am', 'be'], 'it 配 is。'] },
      { n: '否定：be 後面加 not', p: '說「不是」：在 am / is / are 的<b>後面</b>加 <b>not</b>。not 不能放在 be 前面。',
        ex: [['Our family is not rich.', '我們家不有錢。', 1], ['I am not a teacher.', '我不是老師。']],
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
        ex: [['Are you two in the same class with me?', '你們兩個跟我同班嗎？', 1], ['Is that really a problem?', '那真的是個問題嗎？', 1]],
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
      { n: '動詞原形開頭', p: '叫別人做事：不用主詞，直接用<b>動詞原形</b>開頭。',
        ex: [['Eat this.', '吃下去。', 4], ['Open the door.', '打開門。'], ['Look at the stone.', '看那顆石頭。']],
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
        q: [['order', 'Can you walk?', 'Can 放最前面。'], ['mc', '___ you help me?', ['Can', 'Are', 'Do', 'Is'], '能不能：Can。'], ['fix', 'Can you to help me?', 2, '（拿掉 to）', 'Can you help me?']],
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
      { n: '正在做：be＋V-ing', p: '「現在正在做」：<b>am / is / are ＋ 動詞-ing</b>。be 動詞不能少。',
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
      { n: '加 ing：重複字尾', p: '短母音＋一個子音結尾，<b>重複最後一個字母</b>再加 ing：run → running、sit → sitting、swim → swimming。',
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
        r: ['mc', 'What ___ Hu doing?', ['is', 'are', 'does', 'do'], 'Hu 配 is。'] }] }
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
  // 整張卡念出來（2026-12-20 使用者「上面才是最重要的反而更需要念」）：標題＋說明用中文（台灣）語音念（中英混合照念），再用英文念例句
  const NUM = '①②③④⑤⑥⑦⑧⑨';   // 2026-12-20 使用者：答案要有 1234，可以用鍵盤選
  const SP = () => (typeof Speech !== 'undefined' ? Speech : null);
  const zhTxt = h => String(h).replace(/<br\s*\/?>/g, '。').replace(/<[^>]+>/g, '').replace(/⚠️/g, '注意，').replace(/→/g, '，變成，').replace(/＋/g, '加').replace(/ \/ /g, '、').replace(/…/g, '').replace(/[（(]/g, '，').replace(/[）)]/g, '，').replace(/，+/g, '，').replace(/，([。：])/g, '$1');
  async function sayCard(f, what) {
    const S = SP(); if (!S) return say(f.ex.map(e => e[0]).join(' '));
    try { S.stop(); } catch (e) { /* */ }
    if (what !== 'ex') { if (!(await S.say(zhTxt(f.n) + '。' + zhTxt(f.p), 1, null, true))) return; if (what === 'p') return; if (!(await S.wait(350))) return; }
    for (const e of f.ex) { if (!(await S.say(e[0], 0.85))) return; if (!(await S.wait(400))) return; }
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
.gr-qt{font-size:1.6em;font-weight:800;margin:8px 0 2px}.gr-ins{font-size:1.1em;color:#4b5563;margin:4px 0 10px}
#gramRoot .gr-q{font-size:1.55em;line-height:1.5}#gramRoot .gr-opts button{font-size:1.35em;padding:12px 14px}#gramRoot .gr-chip{font-size:1.5em;padding:8px 14px}#gramRoot .gr-chip:disabled,#gramRoot .gr-opts button:disabled{opacity:1;color:#1f2937}
#gramRoot .gr-why{font-size:1.15em;line-height:1.55}#gramRoot .gr-bar+p{font-size:.95em}#gramRoot .gr-mv{font-size:1.08em}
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
      const tag = r && r.at > 0 ? `<span class="gr-tag gr-due">${r.at >= m.forms.length ? '接著做總複習' : `接著練第 ${r.at + 1} 式`}</span>` : due(r) ? '<span class="gr-tag gr-due">該複習了</span>' : r && r.ok ? '<span class="gr-tag gr-ok">✓ 練熟</span>' : r ? `<span class="gr-tag gr-new">總複習最好 ${r.best}/${r.of || m.forms.length}</span>` : '<span class="gr-tag gr-new">新招式</span>';
      html += `<button class="gr-mv" data-i="${i}"><span class="gr-ic">${['🗣️', '📯', '💪', '⏳'][i]}</span><span><b>${m.name}</b>${tag}<br><span class="small">${esc(m.sub)}</span></span></button>`;
    }
    root.innerHTML = `<h3 class="gr-h">📜 文法・修練御字術</h3>
      <div class="gr-yu small">每個文法點是一招。看懂招式、練到幾乎全對，就算<b>練熟</b>；每練熟一招，<b>御字術</b>升一層（效果之後開放）。練熟的招式隔幾天會提醒你複習。<br>現在：<b>御字術第 ${L} 層</b>（已練熟 ${L} 招）</div>
      <div class="gr-ver"><span class="small muted">課本版本：</span>${Object.entries(VERS).map(([k, n]) => `<button class="btn ${k === v ? 'primary' : ''}" data-v="${k}">${n}</button>`).join('')}</div>
      <div class="gr-ver"><span class="small muted">練習模式：</span>${MODES.map(([k, n]) => `<button class="btn ${qm()[k] ? 'primary' : ''}" data-qm="${k}">${n}</button>`).join('')}</div>
      <div class="stack" style="gap:8px">${html}</div>
      <p class="muted small" style="margin:0">這是樣品：先放七上，照${VERS[v]}的課次排；🔒 的招式之後一課一課開放。</p>`;
    // 2026-12-20 使用者：第一次練直接進第 1 式的字卡；練完一次以後才出現總覽（複習、選式）
    root.querySelectorAll('.gr-mv[data-i]').forEach(b => (b.onclick = () => { const m = MOVES[+b.dataset.i]; const r = st().m[m.id] || {}; r.at > 0 ? (r.at >= m.forms.length ? review(m) : form(m, r.at)) : r.done ? learn(m) : form(m, 0); }));   // 2026-12-20：中途離開，下次從那一式接著練
    root.querySelectorAll('[data-qm]').forEach(b => (b.onclick = () => { const g2 = st(), q = qm(); q[b.dataset.qm] = q[b.dataset.qm] ? 0 : 1; if (!Object.values(q).some(Boolean)) return; g2.qm = q; O.set(g2); home(); }));
    root.querySelectorAll('.gr-ver [data-v]').forEach(b => (b.onclick = () => { const g2 = st(); g2.ver = b.dataset.v; O.set(g2); home(); }));
  }
  function learn(m) {   // 練完一次以後的總覽：點哪一式就從哪一式練，或直接總複習
    root.innerHTML = `<button class="btn" id="grBack">← 招式列表</button>
      <h3 class="gr-h">${m.name}<span class="muted small" style="font-weight:400">　${esc(m.sub)}</span></h3>
      <div class="stack" style="gap:6px">${m.forms.map((f, i) => `<button class="gr-mv" data-f="${i}"><span class="gr-cn">第 ${i + 1} 式</span><span>${esc(f.n)}</span></button>`).join('')}</div>
      <button class="btn primary big" id="grRev" style="width:100%">🌀 直接總複習</button>`;
    root.querySelector('#grBack').onclick = home;
    root.querySelectorAll('[data-f]').forEach(b => (b.onclick = () => form(m, +b.dataset.f, true)));   // 總覽點一式：練完那一式就回總覽
    root.querySelector('#grRev').onclick = () => { solo = false; review(m); };
    window.scrollTo(0, 0);
  }
  // 2026-12-20 使用者：每一式「選對、選錯、是非」各 2 題（預設），排句子在練習模式裡勾；答對自動下一題、+800 金幣
  const MODES = [['mc', '✅ 選對'], ['fix', '🔍 選錯'], ['tf', '⭕ 是非'], ['order', '🧩 排句子']];
  const qm = () => Object.assign({ mc: 1, fix: 1, tf: 1, order: 0 }, st().qm || {});
  const fill = (q, o) => (o[0] === "'" ? q.replace(' ___', o) : q.replace('___', o));
  const wrong1 = opts => opts.slice(1).find(o => o[0] !== "'");
  function pools(m, f) {
    const all = [...f.q, f.r], mcs = all.filter(x => x[0] === 'mc'), fixs = all.filter(x => x[0] === 'fix'), ords = all.filter(x => x[0] === 'order');
    const mAll = m.forms.flatMap(g => [...g.q, g.r]).filter(x => x[0] === 'mc'), rightA = new Set(mAll.map(x => x[2][0].toLowerCase()));
    // 干擾選項：只拿同一組選項裡的、而且不是任何一題的正確答案（免得出現其實也對的選項）
    const famOf = (cor, bw) => [...new Set(mAll.filter(x => x[2].includes(cor) || x[2].includes(bw)).flatMap(x => x[2]))].filter(o => !rightA.has(o.toLowerCase()) && o.toLowerCase() !== bw.toLowerCase() && o.toLowerCase() !== cor.toLowerCase() && o[0] !== "'");
    const P = { mc: mcs.slice(), fix: fixs.slice(), order: ords.slice(), tf: [] };
    // 從抓錯字題做選對題
    for (const x of fixs) { const [, sent, bad, cor, why] = x; if (cor[0] === '（') continue; const ws = sent.split(' '), w = ws[bad], pu = (w.match(/[.?!,]$/) || [''])[0], bw = w.replace(/[.?!,]$/, '');
      const ds = shuf(famOf(cor, bw)).slice(0, 2);
      P.mc.push(['mc', ws.map((t, j) => (j === bad ? '___' + pu : t)).join(' '), [cor, bw, ...ds], why]); }
    // 從選選看做抓錯字題（放最主要的錯答案）
    for (const x of mcs) { const [, q, opts, why] = x, wr = wrong1(opts); if (!q.includes('___') || !wr || opts[0][0] === "'") continue;
      const ws = q.split(' '), j = ws.findIndex(t => t.includes('___')); if (j < 0) continue; const w2 = ws.slice(); w2[j] = ws[j].replace('___', wr);
      P.fix.push(['fix', w2.join(' '), j, opts[0], why, w2]); }
    // 是非：對的句子、錯的句子
    const T = [], F = [];
    for (const x of mcs) { const [, q, opts, why] = x; if (q.includes('___')) { T.push([fill(q, opts[0]), why]); const wr = wrong1(opts); if (wr) F.push([fill(q, wr), why, fill(q, opts[0])]); } else { T.push([opts[0], why]); F.push([opts[1], why, opts[0]]); } }
    for (const x of fixs) { const [, sent, bad, cor, why] = x, ws = sent.split(' '); const fx = cor[0] === '（' ? ws.filter((_, j) => j !== bad).join(' ') : ws.map((w, j) => (j === bad ? cor + ((w.match(/[.?!]$/) || [''])[0]) : w)).join(' '); F.push([sent, why, fx]); T.push([fx, why]); }
    for (const x of ords) T.push([x[1], x[2]]);
    const t = shuf(T), fl = shuf(F);
    if (t[0]) P.tf.push(['tf', t[0][0], true, t[0][1], '']); if (fl[0]) P.tf.push(['tf', fl[0][0], false, fl[0][1], fl[0][2]]);
    if (!P.order.length && f.ex[0]) P.order.push(['order', f.ex[0][0].split(/(?<=[.?!]) /)[0], '照英文的順序排。']);
    return P;
  }
  let autoT = 0;
  function buildQs(m, f) {   // 一式的練習：照題型順序，每種 2 題（自己寫的題目優先）
    const P = pools(m, f), on = qm(), out = [];
    for (const [k] of MODES) if (on[k]) out.push(...(k === 'tf' ? shuf(P.tf) : P[k]).slice(0, k === 'order' ? 1 : 2));
    return out.length ? out : P.mc.slice(0, 2);
  }
  function reviewQ(m, f) {   // 總複習每式 1 題：留下來的那題，題型沒勾就換一題勾了的
    const on = qm(); if (on[f.r[0]]) return f.r;
    const P = pools(m, f), ks = MODES.map(x => x[0]).filter(k => on[k] && P[k].length); return ks.length ? P[ks[0]][P[ks[0]].length - 1] : f.r;
  }
  function bar(m, frac, label) { return `<div style="text-align:right;margin:-4px 0 4px"><button class="cnr-ib2" onclick="Gram.home()">✕ 回招式列表</button></div><div class="gr-bar"><i style="width:${Math.round(frac * 100)}%"></i></div><p class="muted small" style="margin:6px 0 0">${m.name}・${label}</p>`; }
  // 每一式的大卡片：重點＋例句，一進來就念例句
  let solo = false;
  function saveAt(m, n) { const g = st(), r = g.m[m.id] = g.m[m.id] || { best: 0 }; r.at = n; O.set(g); }   // 每一式做完就存（跟著代號同步）
  function form(m, i, one) {
    solo = !!one;
    const f = m.forms[i];
    const qs = buildQs(m, f);
    root.innerHTML = `${bar(m, i / (m.forms.length + 1), `第 ${i + 1} / ${m.forms.length} 式`)}
      <div class="gr-card"><div class="gr-cn">第 ${i + 1} 式</div><div class="gr-ct">${esc(f.n)} <button class="gr-say" id="grSayP" aria-label="念這一式的重點">🔊</button></div><div class="gr-cp">${f.p}</div>
      ${f.ex.map((e, k) => `<div class="gr-ce"><button class="gr-say" data-k="${k}" aria-label="念出來">🔊</button><div><div class="gr-cen">${esc(e[0])}</div><div class="gr-cez">${esc(e[1])}${e[2] ? `　<span class="gr-tag gr-new">小說第 ${e[2]} 章</span>` : ''}</div></div></div>`).join('')}</div>
      <button class="btn primary big" id="grGo" style="width:100%">✍️ 練習這一式（${qs.length} 題）</button>`;
    root.querySelectorAll('.gr-say[data-k]').forEach(b => (b.onclick = () => say(f.ex[+b.dataset.k][0])));
    root.querySelector('#grSayP').onclick = () => sayCard(f, 'p');
    root.querySelector('#grGo').onclick = () => quiz(m, qs, 0, i, () => (solo ? 0 : saveAt(m, i + 1), solo ? learn(m) : i + 1 < m.forms.length ? form(m, i + 1) : review(m)));
    window.scrollTo(0, 0);
    setTimeout(() => { if (root.querySelector('.gr-card')) sayCard(f); }, 400);
  }
  // 一串題目：一題一題做，做完呼叫 onEnd(答對數)
  function quiz(m, qs, k, fi, onEnd, ok = 0, review) {
    if (k >= qs.length) return onEnd(ok);
    const x = qs[k], label = review ? `總複習 第 ${k + 1} / ${qs.length} 題` : `第 ${fi + 1} 式・練習 ${k + 1} / ${qs.length}`;
    const nf = m.forms.length + 1, doneN = review ? (nf - 1 + k / qs.length) / nf : (fi + k / qs.length) / nf;
    const shell = (t, body) => { root.innerHTML = `${bar(m, doneN, label)}<div class="gr-qt">${{ '選選看': '✅ 選對', '排句子': '🧩 排句子', '抓錯字': '🔍 選錯', '是非': '⭕ 是非' }[t] || t}</div>${body}<div id="grFb"></div>`; window.scrollTo(0, 0); };   // 2026-12-20 使用者：題型大字、整頁字放大
    const fb = (right, why, ans) => {
      root.querySelector('#grFb').innerHTML = `<div class="gr-why">${right ? '✅ 答對了！' : `❌ ${ans ? `正確是：<b>${esc(ans)}</b>` : '再看一次'}`}<br><span>${esc(why)}</span></div><button class="btn primary big" id="grNext" style="margin-top:10px;width:100%">${k + 1 >= qs.length ? (review ? '看結果' : solo ? '回總覽' : fi + 1 < m.forms.length ? `下一式 →` : '進入總複習 →') : '下一題'}</button>`;
      const nx = root.querySelector('#grNext'); const skip = !review && k === 1 && ok + (right ? 1 : 0) === 2 && qs.length > 2;   // 前兩題都對：這一式剩下的題跳過
      if (skip) nx.textContent = solo ? '兩題都對！回總覽' : fi + 1 < m.forms.length ? '兩題都對！下一式 →' : '兩題都對！進入總複習 →';
      nx.onclick = () => { clearTimeout(autoT); skip ? onEnd(2) : quiz(m, qs, k + 1, fi, onEnd, ok + (right ? 1 : 0), review); };
      if (right) {   // 答對：金幣 +800（冒險版、單字術；同一題每天算一次），1.2 秒後自動下一題
        try { if (typeof Game !== 'undefined' && Game.earn) Game.earn('gram:' + x[0] + ':' + x[1], 800); } catch (e) { /* */ }
        autoT = setTimeout(() => { if (nx.isConnected) nx.click(); }, 1200);
      }
    };
    if (x[0] === 'mc') {
      const [, q, opts, why] = x, sh = shuf(opts);
      shell('選選看', `<p class="gr-ins">選出正確的答案</p><div class="gr-q">${esc(q).replace('___', '<u>　　　</u>')}</div><div class="gr-opts">${sh.map((o, j) => `<button class="btn" data-o="${esc(o)}"><span class="gr-n">${NUM[j]}</span>${esc(o)}</button>`).join('')}</div>`);
      root.querySelectorAll('.gr-opts button').forEach(b => (b.onclick = () => {
        const right = b.dataset.o === opts[0];
        root.querySelectorAll('.gr-opts button').forEach(c => { c.disabled = true; if (c.dataset.o === opts[0]) c.classList.add('right'); });
        if (!right) b.classList.add('wrong');
        say(q.includes('___') ? q.replace(/___/, opts[0]).replace(/ — /, '. ') : opts[0]);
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
          pool.forEach(b => (b.disabled = true)); ans.querySelectorAll('.gr-chip').forEach(b => (b.disabled = true)); say(sent);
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
        say(isT ? sent : fx); fb(right, (isT ? '這句是對的。' : `這句錯了，要說：${fx}`) + ' ' + why, right ? '' : (isT ? '對' : fx));
      }));
    } else {
      const [, sent, bad, cor, why] = x, ws = x[5] || sent.split(' ');
      shell('抓錯字', `<p class="gr-ins">這句有一個地方錯了，點出錯的那個字</p><div class="gr-chips gr-fix" style="border:0">${ws.map((w, j) => `<button class="gr-chip" data-k="${j}"><span class="gr-n">${NUM[j] || ''}</span>${esc(w)}</button>`).join('')}</div>`);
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
    root.innerHTML = `${bar(m, m.forms.length / (m.forms.length + 1), '總複習')}<div class="gr-card" style="text-align:center"><div class="gr-ct">🌀 總複習</div><div class="gr-cp">${m.forms.length} 式全部混在一起，每式 1 題。<br>答對 ${Math.ceil(m.forms.length * 0.8)} 題以上就算<b>練熟</b>！</div></div><button class="btn primary big" id="grGo" style="width:100%">開始總複習</button>`;
    root.querySelector('#grGo').onclick = () => quiz(m, shuf(m.forms.map(f => reviewQ(m, f))), 0, 0, ok => done(m, ok), 0, true);
    window.scrollTo(0, 0);
  }
  function done(m, ok) {
    const n = m.forms.length, need = Math.ceil(n * 0.8);
    const g = st(), r = g.m[m.id] = g.m[m.id] || { best: 0 }, was = !!r.ok, L0 = lvl();
    r.best = Math.max(r.best || 0, ok); r.of = n; r.done = 1; delete r.at; r.last = today();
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
  // 鍵盤：1～9 選第幾個答案／字，Enter 或空白鍵＝下一題、開始
  document.addEventListener('keydown', e => {
    if (!root || !root.isConnected || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
    const n = '123456789'.indexOf(e.key);
    if (n >= 0) { const b = [...root.querySelectorAll('.gr-opts button, #grPool .gr-chip, .gr-fix .gr-chip')][n];
      if (b && !b.disabled && !b.classList.contains('used')) { e.preventDefault(); b.click(); } return; }
    if (e.key === 'Enter' || e.key === ' ') { const b = root.querySelector('#grNext') || root.querySelector('#grGo'); if (b) { e.preventDefault(); b.click(); } }
  });
  return { MOVES, home: () => home(), level: lvl, render(el, opts) { O = opts; root = el; css(); home(); } };
})();
