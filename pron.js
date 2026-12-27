/* 基礎發音練習（會員限定）
   每一組：先教怎麼發這個音 → 15 個常用單字：App 唸一次 → 你錄一次 → 只看「正在練的那個音」發得對不對。
   評分：Microsoft Azure 發音評估。金鑰不放在網站上：先用密碼向小後端（Cloudflare Worker）換一張 10 分鐘的通行證。
   兩個網站共用這個檔案；只會用到 app.js 裡的 $、esc、screen、Speech、WORDS、chime、showHome、toast。 */
(function () {
  // ↓↓ 後端網址（Cloudflare Worker）。空白 = 還沒開通
  const API = 'https://jhvocab-pron.s41335.workers.dev';
  const SDK_URL = 'https://cdn.jsdelivr.net/npm/microsoft-cognitiveservices-speech-sdk@1.53.0/distrib/browser/microsoft.cognitiveservices.speech.sdk.bundle-min.js';
  const STORE_KEY = (((document.querySelector('script[data-ver]') || {}).dataset || {}).ver || (location.pathname.includes('jhvocab-game') ? 'jhvocab-game' : 'jhvocab')) + ':pron';   // 跟 sync.js 的 data-ver（單字術 /play/ 網址沒有 jhvocab-game）
  const GOOD = 80, CLOSE = 60;

  /* ---------------- 課程內容 ---------------- */
  // 單字寫法："b[a]d" → 方括號是正在練的字母；p = Azure 的音標（IPA），'last' = 最後一個音
  const SETS = [
    {
      id: 'ae', title: '/æ/ 和 /ɛ/', sub: 'bad 還是 bed？', sym: ['æ', 'ɛ'],
      teach: [
        ['æ', '嘴巴張大、嘴角往兩邊拉，下巴往下掉，像在笑著說「ㄝ～」但嘴巴開得更大。聲音比較長，介於「ㄝ」和「ㄚ」之間。'],
        ['ɛ', '嘴巴只開一半，放鬆，就像注音「ㄝ」，短短的。'],
      ],
      tip: '把手背放在下巴下面：唸 bad 的 /æ/ 時，下巴要明顯往下碰到手；唸 bed 的 /ɛ/ 時幾乎不動。',
      lab: ['/æ/', '/ɛ/'],
      pairs: [['bad', '壞的', 'bed', '床'], ['man', '男人', 'men', '男人們'], ['sad', '難過的', 'said', '說（過去式）'], ['pan', '平底鍋', 'pen', '筆'], ['bag', '袋子', 'beg', '乞求'], ['had', '有（過去式）', 'head', '頭'], ['dad', '爸爸', 'dead', '死的'], ['sat', '坐（過去式）', 'set', '設定'], ['land', '陸地', 'lend', '借出'], ['bat', '球棒', 'bet', '打賭'], ['tan', '曬黑', 'ten', '十'], ['mat', '墊子', 'met', '遇見（過去式）'], ['pack', '打包', 'peck', '啄'], ['flash', '閃光', 'flesh', '肉'], ['sand', '沙子', 'send', '寄送']],
      items: [['b[a]d', 'æ', '壞的'], ['b[e]d', 'ɛ', '床'], ['m[a]n', 'æ', '男人'], ['m[e]n', 'ɛ', '男人們'], ['s[a]d', 'æ', '難過的'],
        ['s[ai]d', 'ɛ', '說（過去式）'], ['p[a]n', 'æ', '平底鍋'], ['p[e]n', 'ɛ', '筆'], ['b[a]g', 'æ', '袋子'], ['b[e]g', 'ɛ', '乞求'],
        ['h[a]d', 'æ', '有（過去式）'], ['h[ea]d', 'ɛ', '頭'], ['[a]pple', 'æ', '蘋果'], ['bl[a]ck', 'æ', '黑色'], ['r[e]d', 'ɛ', '紅色']],
    },
    {
      id: 'ii', title: '/i/ 和 /ɪ/', sub: 'sheep 還是 ship？', sym: ['i', 'ɪ'],
      teach: [
        ['i', '嘴角往兩邊拉開（像在笑），舌頭抬高、用點力，聲音拉長，像「一～～」。'],
        ['ɪ', '嘴巴放鬆、微微張開，聲音短短的，介於「一」和「ㄝ」之間。不要用力拉長。'],
      ],
      tip: '/i/ 是「用力、長」，/ɪ/ 是「放鬆、短」。sit 不要唸成 seat，ship 不要唸成 sheep。',
      lab: ['/i/', '/ɪ/'],
      pairs: [['sheep', '綿羊', 'ship', '船'], ['seat', '座位', 'sit', '坐'], ['feet', '腳（複數）', 'fit', '合身'], ['leave', '離開', 'live', '住'], ['eat', '吃', 'it', '它'], ['heat', '熱', 'hit', '打'], ['beat', '打敗', 'bit', '一點點'], ['cheap', '便宜的', 'chip', '洋芋片'], ['steal', '偷', 'still', '仍然'], ['peel', '剝皮', 'pill', '藥丸'], ['deep', '深的', 'dip', '沾'], ['feel', '感覺', 'fill', '裝滿'], ['sleep', '睡覺', 'slip', '滑倒'], ['green', '綠色', 'grin', '咧嘴笑'], ['wheel', '輪子', 'will', '將會']],
      items: [['sh[ee]p', 'i', '綿羊'], ['sh[i]p', 'ɪ', '船'], ['s[ea]t', 'i', '座位'], ['s[i]t', 'ɪ', '坐'], ['f[ee]t', 'i', '腳（複數）'],
        ['f[i]t', 'ɪ', '合身'], ['l[ea]ve', 'i', '離開'], ['l[i]ve', 'ɪ', '住'], ['[ea]t', 'i', '吃'], ['[i]t', 'ɪ', '它'],
        ['h[ea]t', 'i', '熱'], ['h[i]t', 'ɪ', '打'], ['gr[ee]n', 'i', '綠色'], ['b[i]g', 'ɪ', '大的'], ['m[i]lk', 'ɪ', '牛奶']],
    },
    {
      id: 'th', title: '/θ/ 和 /s/', sub: 'think 還是 sink？', sym: ['θ', 's'],
      teach: [
        ['θ', '舌尖輕輕放在上下牙齒中間（舌頭微微伸出來一點點），然後吹氣。喉嚨不震動。'],
        ['s', '舌頭藏在牙齒後面，不伸出來，像注音「ㄙ」。'],
      ],
      tip: '照鏡子練：唸 /θ/ 的時候，鏡子裡要看得到舌尖；看不到就是唸成 /s/ 了。',
      lab: ['/θ/', '/s/'],
      pairs: [['think', '想', 'sink', '水槽'], ['thing', '東西', 'sing', '唱歌'], ['thick', '厚的', 'sick', '生病的'], ['thank', '謝謝', 'sank', '沉沒（過去式）'], ['thin', '瘦的', 'sin', '罪'], ['mouth', '嘴巴', 'mouse', '老鼠'], ['path', '小路', 'pass', '通過'], ['math', '數學', 'mass', '大量'], ['faith', '信心', 'face', '臉'], ['thought', '想（過去式）', 'sought', '尋找（過去式）'], ['theme', '主題', 'seem', '似乎'], ['myth', '神話', 'miss', '錯過'], ['forth', '向前', 'force', '力量'], ['thumb', '拇指', 'sum', '總和']],
      items: [['[th]ink', 'θ', '想'], ['[s]ink', 's', '水槽'], ['[th]ank', 'θ', '謝謝'], ['[th]ree', 'θ', '三'], ['[th]in', 'θ', '瘦的'],
        ['mou[th]', 'θ', '嘴巴'], ['ba[th]', 'θ', '洗澡'], ['ma[th]', 'θ', '數學'], ['too[th]', 'θ', '牙齒'], ['nor[th]', 'θ', '北方'],
        ['bir[th]day', 'θ', '生日'], ['[th]ing', 'θ', '東西'], ['[s]ing', 's', '唱歌'], ['[th]ick', 'θ', '厚的'], ['[s]ick', 's', '生病的']],
    },
    {
      id: 'dh', title: '/ð/', sub: 'this、mother 的 th', sym: ['ð'],
      teach: [
        ['ð', '舌頭的位置跟 /θ/ 一樣（舌尖在上下牙齒中間），但這次喉嚨要震動、要出聲。'],
      ],
      tip: '手指摸著喉嚨：唸 /ð/ 時會感覺麻麻的在震動。不要唸成「ㄉ」（dis）或「ㄗ」（zis）。',
      lab: ['/ð/', '/d/ 或 /z/'],
      pairs: [['they', '他們', 'day', '天'], ['then', '然後', 'den', '獸穴'], ['those', '那些', 'doze', '打瞌睡'], ['though', '雖然', 'dough', '麵團'], ['there', '那裡', 'dare', '敢'], ['breathe', '呼吸', 'breed', '繁殖'], ['worthy', '值得的', 'wordy', '囉嗦的'], ['lather', '泡沫', 'ladder', '梯子'], ['breathe', '呼吸', 'breeze', '微風'], ['then', '然後', 'Zen', '禪']],
      items: [['[th]is', 'ð', '這個'], ['[th]at', 'ð', '那個'], ['[th]ey', 'ð', '他們'], ['[th]em', 'ð', '他們（受格）'], ['[th]ere', 'ð', '那裡'],
        ['mo[th]er', 'ð', '媽媽'], ['fa[th]er', 'ð', '爸爸'], ['bro[th]er', 'ð', '兄弟'], ['wea[th]er', 'ð', '天氣'], ['[th]ose', 'ð', '那些'],
        ['[th]ese', 'ð', '這些'], ['[th]en', 'ð', '然後'], ['o[th]er', 'ð', '其他的'], ['toge[th]er', 'ð', '一起'], ['smoo[th]', 'ð', '光滑的']],
    },
    {
      id: 'ln', title: '/l/ 和 /n/', sub: 'light 還是 night？', sym: ['l', 'n'],
      teach: [
        ['l', '舌尖頂住上排牙齒後面的牙肉，聲音從舌頭兩邊出來，鼻子不出氣。'],
        ['n', '舌尖一樣頂住那裡，但聲音從鼻子出來。'],
      ],
      tip: '捏住鼻子試試看：/l/ 還是唸得出來，/n/ 就唸不出來了。',
      lab: ['/l/', '/n/'],
      pairs: [['light', '燈', 'night', '晚上'], ['line', '線', 'nine', '九'], ['low', '低的', 'no', '不'], ['lot', '很多', 'not', '不'], ['let', '讓', 'net', '網子'], ['life', '生命', 'knife', '刀子'], ['lead', '帶領', 'need', '需要'], ['lame', '跛的', 'name', '名字'], ['lock', '鎖', 'knock', '敲門'], ['lap', '膝上', 'nap', '小睡'], ['lever', '槓桿', 'never', '從不'], ['lit', '點燃（過去式）', 'knit', '編織']],
      items: [['[l]ight', 'l', '燈'], ['[n]ight', 'n', '晚上'], ['[l]ine', 'l', '線'], ['[n]ine', 'n', '九'], ['[l]ow', 'l', '低的'],
        ['[n]o', 'n', '不'], ['[l]ot', 'l', '很多'], ['[n]ot', 'n', '不'], ['[l]et', 'l', '讓'], ['[n]et', 'n', '網子'],
        ['[l]ife', 'l', '生命'], ['[kn]ife', 'n', '刀子'], ['[l]ake', 'l', '湖'], ['[n]ame', 'n', '名字'], ['[l]ong', 'l', '長的']],
    },
    {
      id: 'vf', title: '/v/ 和 /f/', sub: 'van 還是 fan？', sym: ['v', 'f'],
      teach: [
        ['v', '上排牙齒輕輕咬住下嘴唇，喉嚨震動出聲（嗡嗡的）。'],
        ['f', '姿勢一樣，上排牙齒輕咬下嘴唇，但只吹氣，喉嚨不震動。'],
      ],
      tip: '/v/ 不要唸成「ㄨ」（very 不是 wery）或 /b/。一定要看到上牙碰下唇。',
      lab: ['/v/', '/f/'],
      pairs: [['van', '廂型車', 'fan', '電風扇'], ['very', '非常', 'ferry', '渡輪'], ['vine', '葡萄藤', 'fine', '好的'], ['vast', '廣大的', 'fast', '快的'], ['veil', '面紗', 'fail', '失敗'], ['view', '景色', 'few', '很少'], ['leave', '離開', 'leaf', '葉子'], ['save', '救', 'safe', '安全的'], ['have', '有', 'half', '一半'], ['prove', '證明', 'proof', '證據'], ['believe', '相信', 'belief', '信念'], ['vary', '變化', 'fairy', '仙女'], ['vile', '卑鄙的', 'file', '檔案'], ['vault', '拱形屋頂', 'fault', '錯誤']],
      items: [['[v]ery', 'v', '非常'], ['[v]an', 'v', '廂型車'], ['[f]an', 'f', '電風扇'], ['fi[v]e', 'v', '五'], ['lo[v]e', 'v', '愛'],
        ['ha[v]e', 'v', '有'], ['gi[v]e', 'v', '給'], ['[v]oice', 'v', '聲音'], ['[v]isit', 'v', '拜訪'], ['se[v]en', 'v', '七'],
        ['ne[v]er', 'v', '從不'], ['[f]ine', 'f', '好的'], ['[f]our', 'f', '四'], ['[f]ace', 'f', '臉'], ['mo[v]e', 'v', '移動']],
    },
    {
      id: 'end', title: '字尾子音', sub: 'bed 的 d、book 的 k', sym: [],
      teach: [
        ['尾音', '最後一個子音（d、g、k、p、t…）一定要唸出來，但要輕輕的、短短的。'],
        ['不要加音', '不要在後面多加「ㄜ」：bed 不是「bed-ㄜ」，book 不是「book-ㄜ」。'],
        ['不要吞掉', '也不要整個吞掉：good 不是「goo」，desk 不是「des」。'],
      ],
      tip: 'd、g、b 是「有聲」的，前面的母音會稍微拉長一點（bag 比 back 長一點點）。',
      lab: ['d g b 結尾（有聲）', 't k p 結尾（無聲）'],
      pairs: [['bed', '床', 'bet', '打賭'], ['bag', '袋子', 'back', '背'], ['dog', '狗', 'dock', '碼頭'], ['cab', '計程車', 'cap', '帽子'], ['need', '需要', 'neat', '整潔的'], ['card', '卡片', 'cart', '推車'], ['ride', '騎', 'right', '右邊'], ['pig', '豬', 'pick', '挑選'], ['robe', '長袍', 'rope', '繩子'], ['seed', '種子', 'seat', '座位'], ['had', '有（過去式）', 'hat', '帽子'], ['mad', '生氣的', 'mat', '墊子'], ['log', '木頭', 'lock', '鎖'], ['feed', '餵', 'feet', '腳（複數）'], ['bad', '壞的', 'bat', '球棒']],
      items: [['be[d]', 'last', '床'], ['do[g]', 'last', '狗'], ['boo[k]', 'last', '書'], ['cu[p]', 'last', '杯子'], ['ca[t]', 'last', '貓'],
        ['bi[g]', 'last', '大的'], ['goo[d]', 'last', '好的'], ['mil[k]', 'last', '牛奶'], ['des[k]', 'last', '書桌'], ['hel[p]', 'last', '幫忙'],
        ['han[d]', 'last', '手'], ['ma[p]', 'last', '地圖'], ['ba[g]', 'last', '袋子'], ['sto[p]', 'last', '停止'], ['ni[ce]', 'last', '好的；親切的']],
    },
  ];
  // 「聽起來像…」用的例字
  const LIKE = { 'æ': 'bad', 'ɛ': 'bed', 'i': 'see', 'ɪ': 'sit', 'eɪ': 'say', 'ɑ': 'hot', 'ʌ': 'cup', 'ə': 'about', 'θ': 'think', 's': 'sun',
    'ð': 'this', 'z': 'zoo', 'd': 'dog', 't': 'top', 'l': 'light', 'n': 'night', 'ɹ': 'red', 'v': 'very', 'f': 'fan', 'b': 'boy', 'w': 'we',
    'p': 'pen', 'k': 'key', 'g': 'go', 'ʃ': 'she', 'tʃ': 'chair', 'oʊ': 'go', 'u': 'too', 'ʊ': 'book', 'aɪ': 'five', 'ɔ': 'dog', 'ŋ': 'sing', 'm': 'man' };
  const norm = p => String(p || '').replace('ɡ', 'g').replace(/^r$/, 'ɹ').replace('ː', '');
  const plain = m => m.replace(/[[\]]/g, '');

  /* ---------------- 存檔 ---------------- */
  const St = {
    d: null,
    get() { if (!this.d) { try { this.d = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { this.d = {}; } this.d.sets = this.d.sets || {}; } return this.d; },
    save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(this.d)); } catch (e) { /* ignore */ } },
  };

  /* ---------------- 後端：密碼換通行證 ---------------- */
  // 每次錄音評分都要向後端拿一張新的通行證，並算進這段錄音的秒數。要登入雲端同步的代號，
  // 每個代號每月有秒數上限、全部人合計也有上限（台灣時間每月 1 號歸零）
  let quota = null; // { used, limit, per, mine, login }（單位：秒）
  function acct() { try { const a = JSON.parse(localStorage.getItem('jhvocab-sync')); return a && a.id && a.pw ? { id: a.id, spw: a.pw } : {}; } catch (e) { return {}; } }
  async function callToken(body) {
    if (!API) throw Object.assign(new Error('off'), { code: 'off' });
    let r;
    try {
      r = await fetch(API.replace(/\/$/, '') + '/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, ...acct() }) });
    } catch (e) { throw Object.assign(new Error('net'), { code: 'net' }); }
    if (r.status === 401) throw Object.assign(new Error('pw'), { code: 'pw' });
    let j = {}; try { j = await r.json(); } catch (e) { /* ignore */ }
    if (j.limit) quota = { used: j.used, limit: j.limit, per: j.per, mine: j.mine, login: !!j.login };
    if (r.status === 403 && j.error === 'login') throw Object.assign(new Error('login'), { code: 'login' });
    if (r.status === 429) throw Object.assign(new Error('quota'), { code: j.error === 'quota_me' ? 'quota_me' : 'quota' });
    if (!r.ok) throw Object.assign(new Error('srv'), { code: 'srv' });
    return j;
  }
  // 只檢查密碼、查本月還剩幾次（不算次數）
  const checkQuota = pw => callToken({ pw: pw || St.get().pw, act: 'check' });
  async function getToken(secs) {
    const j = await callToken({ pw: St.get().pw, secs });
    return { token: j.token, region: j.region };
  }
  // 現在不能評分的原因：'login'、'quota'（大家合計用完）、'quota_me'（自己用完）；可以評分 = ''
  const blocked = () => !quota ? '' : !quota.login ? 'login' : quota.used >= quota.limit ? 'quota' : quota.mine >= quota.per ? 'quota_me' : '';
  const ALSO = '① 學會辨識、② 聽聲選字還是可以練喔！';
  const quotaMsg = code => code === 'login'
    ? `③ 錄音校正要先登入「雲端同步」的代號才能用（每人每月 ${quota ? quota.per : 1000} 秒）。請回開始畫面 →「設定」→ 按「開啟雲端同步」登入後再回來。${ALSO}`
    : code === 'quota_me' ? `你這個月的 AI 錄音評分時間（${quota ? quota.per : 1000} 秒）已經用完了，下個月 1 號會重新開放。${ALSO}`
    : `這個月大家的 AI 錄音評分總時間已經用完了，下個月 1 號會重新開放。${ALSO}`;
  // 剩幾秒只顯示在開始畫面入口右上角；練習頁裡只在「不能評分」時才出現提示
  const quotaHtml = () => quota && blocked() ? '🎤 ' + esc(quotaMsg(blocked())) : '';
  function showQuota() {
    document.querySelectorAll('.pr-quota').forEach(el => { el.innerHTML = quotaHtml(); el.classList.toggle('out', !!blocked()); });
    // 發音首頁「基礎發音練習」標題同一行右邊：這個月自己還剩幾秒
    const bd = document.getElementById('prBadge');
    if (bd) {
      const l = quota && quota.login ? Math.max(0, Math.min(quota.per - quota.mine, quota.limit - quota.used)) : null;
      bd.hidden = l == null;
      bd.textContent = l > 0 ? `🎤 本月剩 ${l} 秒` : '🎤 本月已用完';
      bd.classList.toggle('out', l === 0);
    }
  }
  function refreshQuota() { checkQuota().then(showQuota, () => {}); }
  let sdkP = null;
  function loadSdk() {
    if (window.SpeechSDK) return Promise.resolve(window.SpeechSDK);
    if (!sdkP) sdkP = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = SDK_URL; s.crossOrigin = 'anonymous';
      s.onload = () => (window.SpeechSDK ? res(window.SpeechSDK) : rej(new Error('sdk')));
      s.onerror = () => { sdkP = null; rej(Object.assign(new Error('net'), { code: 'net' })); };
      document.head.appendChild(s);
    });
    return sdkP;
  }

  /* ---------------- 錄音（自己錄成 16kHz WAV，可以回放，也拿去評分） ---------------- */
  const Mic = {
    rec: null,
    async start(onLevel, onAutoStop) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) { /* ignore */ }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state !== 'running') await ac.resume();
      const src = ac.createMediaStreamSource(stream);
      const node = ac.createScriptProcessor(4096, 1, 1);
      const chunks = []; const t0 = Date.now();
      let voiced = 0, lastVoice = 0;
      node.onaudioprocess = e => {
        const d = e.inputBuffer.getChannelData(0);
        chunks.push(new Float32Array(d));
        let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * d[i];
        const rms = Math.sqrt(s / (d.length / 4));
        onLevel && onLevel(Math.min(1, rms * 8));
        const now = Date.now();
        if (rms > 0.03) { voiced++; lastVoice = now; }
        // 說完話後安靜 0.7 秒、或錄滿 4 秒，自動停止
        if ((voiced > 2 && now - lastVoice > 700) || now - t0 > 4000) onAutoStop && onAutoStop();
      };
      src.connect(node); node.connect(ac.destination);
      this.rec = { stream, ac, node, src, chunks, rate: ac.sampleRate };
    },
    async stop() {
      const r = this.rec; if (!r) return null;
      this.rec = null;
      try { r.node.disconnect(); r.src.disconnect(); } catch (e) { /* ignore */ }
      r.stream.getTracks().forEach(t => t.stop());
      try { await r.ac.close(); } catch (e) { /* ignore */ }
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* ignore */ }
      return toWav(r.chunks, r.rate);
    },
    cancel() { if (this.rec) this.stop(); },
  };
  function toWav(chunks, rate) {
    const len = chunks.reduce((a, c) => a + c.length, 0);
    const all = new Float32Array(len); let o = 0;
    for (const c of chunks) { all.set(c, o); o += c.length; }
    const ratio = rate / 16000, n = Math.floor(len / ratio);
    const pad = 4800; // 前後各 0.3 秒安靜，讓很短的單字也比較好辨識
    const total = n + pad * 2;
    const buf = new ArrayBuffer(44 + total * 2), v = new DataView(buf);
    const ws = (p, s) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + total * 2, true); ws(8, 'WAVE'); ws(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    ws(36, 'data'); v.setUint32(40, total * 2, true);
    let peak = 0.0001; for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(all[i]));
    const gain = Math.min(8, 0.8 / peak); // 太小聲就自動放大
    for (let i = 0; i < n; i++) {
      // 簡單平均降取樣
      const a = Math.floor(i * ratio), b = Math.min(len, Math.floor((i + 1) * ratio));
      let s = 0; for (let k = a; k < b; k++) s += all[k];
      const x = Math.max(-1, Math.min(1, (s / Math.max(1, b - a)) * gain));
      v.setInt16(44 + (pad + i) * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  /* ---------------- 本月用量：每評一次，把錄音秒數記到後端（Azure 免費額度每月 5 小時＝18,000 秒） ---------------- */
  function reportUse(wav) {
    const secs = Math.max(1, Math.ceil((wav.size - 44) / 32000));   // 16kHz 16-bit 單聲道
    try { fetch(API.replace(/\/$/, '') + '/pron-usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pw: St.get().pw, secs }) }).catch(() => {}); } catch (e) { /* ignore */ }
  }
  // 管理者（後端名單裡的代號）才看得到；後端還沒加這個功能（404）或不是管理者（403）就不顯示
  async function showUse(el) {
    let a = null; try { a = JSON.parse(localStorage.getItem('jhvocab-sync') || '{}'); } catch (e) { /* ignore */ }
    if (!el || !a || !a.id || !a.pw) return;
    try {
      const r = await fetch(API.replace(/\/$/, '') + '/pron-usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ act: 'get', id: a.id, pw: a.pw }) });
      if (!r.ok) return;
      const j = await r.json(), lim = j.limit || 18000, left = Math.max(0, lim - (j.seconds || 0));
      el.textContent = `本月發音評分已用 ${(j.seconds || 0).toLocaleString()} 秒 / ${lim.toLocaleString()}（約剩 ${Math.floor(left / 3).toLocaleString()} 次）`;
      el.hidden = false;
    } catch (e) { /* ignore */ }
  }

  /* ---------------- Azure 發音評估 ---------------- */
  async function assess(wav, ref) {
    const secs = Math.max(1, Math.ceil((wav.size - 44) / 32000));   // 16kHz 16-bit 單聲道
    const [sdk, t] = await Promise.all([loadSdk(), getToken(secs)]);
    const cfg = sdk.SpeechConfig.fromAuthorizationToken(t.token, t.region);
    cfg.speechRecognitionLanguage = 'en-US';
    const audio = sdk.AudioConfig.fromWavFileInput(new File([wav], 'say.wav', { type: 'audio/wav' }));
    const rec = new sdk.SpeechRecognizer(cfg, audio);
    const pa = new sdk.PronunciationAssessmentConfig(ref, sdk.PronunciationAssessmentGradingSystem.HundredMark, sdk.PronunciationAssessmentGranularity.Phoneme, false);
    pa.phonemeAlphabet = 'IPA';
    pa.nbestPhonemeCount = 5;
    pa.applyTo(rec);
    const res = await new Promise((ok, bad) => rec.recognizeOnceAsync(ok, bad));
    rec.close();
    reportUse(wav);
    if (res.reason !== sdk.ResultReason.RecognizedSpeech) return { nomatch: true };
    return JSON.parse(res.properties.getProperty(sdk.PropertyId.SpeechServiceResponse_JsonResult));
  }
  // 從結果裡找出「正在練的那個音」的分數，以及實際聽起來像什麼
  function judge(json, item) {
    const nb = json && json.NBest && json.NBest[0];
    const words = (nb && nb.Words) || [];
    const ph = [].concat(...words.map(w => w.Phonemes || []));
    if (!ph.length) return null;
    let hits;
    if (item.p === 'last') hits = [ph[ph.length - 1]];
    else hits = ph.filter(x => norm(x.Phoneme) === norm(item.p));
    if (!hits.length) hits = ph; // 找不到就看整個字
    const scoreOf = x => (x.PronunciationAssessment || {}).AccuracyScore || 0;
    const worst = hits.reduce((a, b) => (scoreOf(b) < scoreOf(a) ? b : a));
    const score = Math.round(scoreOf(worst));
    const target = norm(worst.Phoneme);
    const cands = ((worst.PronunciationAssessment || {}).NBestPhonemes || []).map(c => norm(c.Phoneme));
    const heard = cands[0] && cands[0] !== target ? cands[0] : null;
    return { score, target, heard, word: Math.round((nb.PronunciationAssessment || nb).AccuracyScore || 0) };
  }

  /* ---------------- 畫面 ---------------- */
  const markHtml = m => esc(m).replace(/\[(.+?)\]/g, '<b class="pr-t">$1</b>');
  const findWord = w => (window.WORDS || []).find(x => x.w.toLowerCase() === w);
  async function sayWord(w) {
    const hit = findWord(w);
    if (hit) return Speech.word(hit);
    return Speech.say(w, 0.8);
  }
  const symHtml = s => `<span class="pr-sym">/${esc(s)}/</span>`;

  /* ---------- 上方導覽：在發音練習裡，左上角回「開始畫面」，右上角回「發音首頁」 ---------- */
  let origHome = null;
  function nav(level, up) {
    const hb = document.getElementById('homeBtn');
    if (hb) {
      if (!hb.dataset.pron) { origHome = hb.onclick; hb.dataset.pron = '1'; }
      hb.hidden = false;
      hb.textContent = '← 返回';
      hb.onclick = () => { leave(); showStart(); };
    }
    const bar = document.getElementById('topbar');
    const mk = (id, txt) => {
      let el = document.getElementById(id);
      if (!el) { el = document.createElement('button'); el.id = id; el.className = 'pr-topback'; el.innerHTML = txt; bar.appendChild(el); }
      return el;
    };
    // 右上角：「回上一層」（第三層以下才有）＋「發音首頁」
    const ub = mk('prTopUp', '↩ <span class="pr-tl">回</span>上一層');
    const tb = mk('prTopBack', '🏠 發音首頁');
    ub.hidden = !(level === 'sub' && up && up !== showSets);
    tb.hidden = level !== 'sub';
    ub.onclick = () => { Mic.cancel(); up(); };
    tb.onclick = () => { Mic.cancel(); showSets(); };
  }
  // 離開發音練習：把左上角按鈕還原成單字區原本的「首頁」
  function leave() {
    Mic.cancel(); Speech.stop();
    const hb = document.getElementById('homeBtn');
    if (hb && hb.dataset.pron) { hb.textContent = '← 首頁'; hb.onclick = origHome; delete hb.dataset.pron; }
    for (const id of ['prTopBack', 'prTopUp']) { const el = document.getElementById(id); if (el) el.hidden = true; }
  }

  function entryHtml() {
    return `<button class="pr-entry" id="prEntry">
      <span class="pr-e-icon">👄</span>
      <span class="pr-e-txt"><b>基礎發音練習 <span class="pr-lock">🔒 會員限定</span></b>
      <small>台灣人最容易搞混的 7 組音：先學怎麼發，再錄音讓 AI 檢查</small></span>
    </button>`;
  }
  function bindEntry() {
    const b = document.getElementById('prEntry');
    if (b) b.onclick = () => { Speech.unlock(); open(); };
    if (b) adminBtn(b);
  }

  /* ---------------- 管理員：只有後端 ADMIN_IDS 裡的代號登入時才出現 ---------------- */
  async function adminStats() {
    const a = acct();
    if (!a.id || !API) return null;
    try {
      const r = await fetch(API.replace(/\/$/, '') + '/pron-usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ act: 'stats', id: a.id, pw: a.spw }) });
      return r.ok ? await r.json() : null;
    } catch (e) { return null; }
  }
  async function adminBtn(entry) {
    const j = await adminStats();
    if (!j || !document.body.contains(entry) || document.getElementById('prAdmin')) return;
    const btn = document.createElement('button');
    btn.id = 'prAdmin'; btn.className = 'pr-admin-btn';
    btn.textContent = `🔧 後台（會員・使用人數・英雄榜・發音用量 ${j.used} / ${j.limit} 秒）`;
    btn.onclick = () => showAdmin(j);
    entry.insertAdjacentElement('afterend', btn);
  }
  /* ---------- 後台（2026-12-15）：會員總覽、每天使用人數、每個人的進度、英雄榜管理、發音評分用量 ----------
     資料來自 worker 的 /admin/*（後台API說明.md）。用這台已經登入雲端同步的代號＋密碼（存在 jhvocab-sync），網頁裡不寫任何帳密 */
  const admAuth = () => { const a = acct(); return a.id ? 'Basic ' + btoa(unescape(encodeURIComponent(a.id + ':' + a.spw))) : ''; };
  const admErr = (e) => ({ 'bad password': '代號或密碼不對，請重新登入雲端同步。', 'not admin': '這個代號不是管理員。', forbidden: '這個網站不能用後台。' }[e] || ('讀取失敗：' + e));
  async function admGet(path) {
    for (let k = 0; k < 30; k++) {   // pending > 0：存檔還在分析，隔 1 秒再問一次
      const r = await fetch(API + path, { headers: { Authorization: admAuth() } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(admErr(j.error || r.status));
      if (!(j.pending > 0)) return j;
      const st = document.getElementById('admPend'); if (st) st.textContent = `還有 ${j.pending} 份存檔在分析…`;
      await new Promise(z => setTimeout(z, 1000));
    }
    throw new Error('存檔分析太久，請稍後按「重新整理」');
  }
  const admDay = x => x ? new Date(x).toLocaleDateString('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: 'numeric', day: 'numeric' }) : '—';
  const admTime = x => x ? new Date(x).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
  function admCss() {
    if (document.getElementById('admCss')) return;
    const st = document.createElement('style'); st.id = 'admCss';
    st.textContent = `.adm-sec{border-top:1px solid #e3e6ef;padding-top:10px;margin-top:6px}
      .adm-sec h3{margin:0 0 8px}
      .adm-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}
      .adm-k div{background:#f3f5fb;border-radius:10px;padding:8px 10px;text-align:center}
      .adm-k b{display:block;font-size:24px}
      .adm-k small{color:#6b7280}
      .adm-ch{display:flex;align-items:flex-end;gap:3px;height:150px;padding:6px 0;overflow-x:auto}
      .adm-ch .c{flex:1 0 22px;max-width:60px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;font-size:11px;color:#6b7280}
      /*AC1_20261226 不准壓縮，不然高的會變一樣高*/.adm-ch .b{flex:none;width:100%;background:#4c6ef5;border-radius:4px 4px 0 0;position:relative;min-height:1px}
      .adm-ch .b i{position:absolute;left:0;right:0;bottom:0;background:#82c91e;border-radius:4px 4px 0 0}
      .adm-ch .n{font-weight:700;color:#333}
      .adm-tw{overflow-x:auto;max-height:420px;overflow-y:auto}
      .adm-t{border-collapse:collapse;width:100%;font-size:14px}
      .adm-t th,.adm-t td{border-bottom:1px solid #eceef4;padding:5px 6px;text-align:left;white-space:nowrap}
      .adm-t th{background:#f3f5fb;position:sticky;top:0}
      .adm-del{border:1px solid #e03131;color:#e03131;background:#fff;border-radius:8px;padding:2px 10px;cursor:pointer;font:inherit;font-size:13px}
      .adm-tag{font-size:12px;border-radius:6px;padding:1px 6px;background:#fff3bf}
      .adm-lg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin:0 3px 0 10px;vertical-align:middle}
      .adm-cf{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}
      .adm-cf>div{background:#f3f5fb;border-radius:12px;padding:10px 12px}
      .adm-cf h4{margin:0 0 6px}
      .adm-q{margin:6px 0 10px;font-size:14px}
      .adm-q .t{display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap}
      .adm-q .bar{height:10px;background:#e3e6ef;border-radius:6px;overflow:hidden;margin:3px 0}
      .adm-q .bar i{display:block;height:100%;border-radius:6px;min-width:2px}
      .adm-cf .adm-ch{height:90px;overflow:hidden;gap:2px}
      .adm-cf .adm-ch .c{flex:1 1 0;min-width:0;font-size:10px;overflow:visible}`;
    document.head.appendChild(st);
  }
  // 📈 大家的學習統計（PTS2_20261222，2026-12-22 使用者「看得出每個人是不是文法做第一天就沒繼續」）：wordshu-stats worker
  const STATS_API = 'https://wordshu-stats.s41335.workers.dev';
  const LK0 = [['w', '📘 單字', '#36b37e'], ['s', '🎤 跟讀', '#f08c00'], ['g', '📐 文法', '#7048e8'], ['r', '📖 閱讀', '#1c7ed6'], ['e', '📝 段考', '#e64980']];   // 段考 EXPT20261226
  const TEST_IDS = /^(testcloud|qa\d{4}[a-z]?)$/i;   // 測試帳號（testcloud、我們測試用的 qa1222a…）：不算進人數
  // STOP1_20261227（使用者「好啊」：看讀者停在哪一課）：只有人數。停下來＝3 天以上沒再念這個故事（也沒換去念別的）
  const STP_FROM = '2026-12-28', STP_GAP = 3, STP_K = { s: '跟讀', w: '單字', v: '複習', g: '文法', q: '閱讀測驗' };
  function admStopHtml(k) {
    const from = k.stopFrom || STP_FROM, tw = new Date(Date.now() + 288e5).toISOString().slice(0, 10), gap = d => Math.round((new Date(tw) - new Date(d)) / 864e5);
    const us = (k.list || []).filter(u => u.ver !== 'jhvocab' && !TEST_IDS.test(u.id || '')), has = us.filter(u => u.map), G = {};
    has.forEach(u => {
      const E = Object.entries(u.map).filter(([, o]) => (o.L || []).length).map(([d, o]) => ({ d, o, x: o.L.reduce((a, b) => (b[8] > a[8] ? b : a)) }));   // L 照時間排，同一天取前面（最近）那一課
      E.forEach(({ d, o, x }) => {
        if (o.f < from) return;
        const g = G[d] = G[d] || { nm: o.nm || d, n: 0, on: 0, sw: 0, st: 0, fin: 0, at: {} }; g.n++; g.nm = o.nm || g.nm;
        const end = x[6] && x[1] && x[1] === o.n;
        if (end) g.fin++;
        else if (gap(x[8]) < STP_GAP) g.on++;
        else if (E.some(y => y.d !== d && y.x[8] > x[8])) g.sw++;
        else { g.st++; const key = x[0] + '|' + (x[6] ? 'f' : x[2]), p = g.at[key] = g.at[key] || { l: x[0], i: x[1] || 999, day: x[2], fin: x[6], n: 0, w: {} }; p.n++; if (!x[6]) { const w = x[3] ? '那天做完了' : (STP_K[x[4]] || '') + (x[5] ? '做到一半' : '做完'); p.w[w] = (p.w[w] || 0) + 1; } }
      });
    });
    const rows = Object.values(G).sort((a, b) => b.n - a.n).map(g => {
      const P = Object.values(g.at), mx = Math.max(1, ...P.map(p => p.n));
      const at = P.sort((a, b) => a.i - b.i || (a.l < b.l ? -1 : a.l > b.l ? 1 : 0) || (a.fin - b.fin) || a.day - b.day).map(p => `<div class="stp-r"><span>${esc(p.l)}・${p.fin ? '整課念完' : `第 ${p.day} 天`}</span><i style="width:${Math.max(6, p.n / mx * 90)}px"></i><b>${p.n} 人</b>${p.fin ? '' : `<small>${Object.entries(p.w).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${esc(w)} ${n}`).join('、')}</small>`}</div>`).join('');
      return `<div class="stp-d"><div><b>${esc(g.nm)}</b>　開始 <b>${g.n}</b> 人・還在念 <b>${g.on}</b>・停下來 <b>${g.st}</b>${g.sw ? `・換去念別的 ${g.sw}` : ''}${g.fin ? `・整本念完 ${g.fin}` : ''}</div>${at ? `<div class="muted small">停在哪裡：</div>${at}` : ''}</div>`;
    }).join('');
    const none = us.length - has.length;
    return `<style>.stp{margin:0 0 10px;padding:8px 10px;border:1px solid #d8dee9;border-radius:10px;line-height:1.5}.stp-d{padding:8px 0;border-top:1px solid #e8ebf2}.stp-r{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:2px 0;font-size:14px}.stp-r i{height:10px;border-radius:5px;background:#f08c00}.stp-r small{color:#6b7385}.stp input{font:inherit;padding:2px 6px;border:1px solid #c9d3e3;border-radius:8px}</style>
      <div class="stp"><b>📍 停在哪一課</b><div style="margin:4px 0"><label>只看這天以後才開始的人：<input type="date" data-stp value="${esc(from)}"></label></div>
      ${rows || `<p class="muted" style="margin:4px 0">${has.length ? '這天以後還沒有人開始' : '還沒有資料，有人練習以後就會出現'}</p>`}
      <p class="muted small" style="margin:4px 0 0">只算有登入的人，不算測試帳號。${STP_GAP} 天以上沒再念，才算停下來。一個人念兩個故事，兩邊都算。只看「地圖」裡的進度，在「閱讀」分頁自己讀的不算。${none ? `另外 ${none} 人還沒有這項資料。` : ''}</p></div>`;
  }
  function admLearnHtml(k) {
    admCss();
    if (!document.getElementById('admLearnCss')) {
      const st = document.createElement('style'); st.id = 'admLearnCss';
      st.textContent = `.al-t td,.al-t th{vertical-align:top}.al-t td small{display:block;color:#6b7385;font-size:11.5px;line-height:1.35}.al-t .al-u{cursor:pointer}.al-t .al-u:hover td{background:#f7f9ff}
        .al-old{background:#fff1e0!important}.al-old small{color:#b35c00!important}.al-tag{display:inline-block;font-size:11px;border-radius:6px;padding:0 5px;background:#eef2ff;color:#3446a8;margin-left:4px}
        .al-x td{background:#fafbff}.al-bars{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}.al-bars h5{margin:0 0 4px;font-size:13px}
        .al-ch{display:flex;align-items:flex-end;gap:1px;height:48px;border-bottom:1px solid #d8dee9}.al-ch i{flex:1;min-width:2px;border-radius:2px 2px 0 0}
        .al-sum{margin:0 0 6px;padding:8px 10px;border-radius:10px;background:#f3f5fb;line-height:1.5}.al-sum b{font-size:20px}.al-so{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:0 0 8px;font-size:14px}.al-so button{font:inherit;padding:4px 10px;border:1px solid #c9d3e3;border-radius:8px;background:#fff;color:#334;cursor:pointer}.al-so button.on{background:#2f6fde;border-color:#2f6fde;color:#fff;font-weight:700}
        .al-t .al-id{position:sticky;left:0;z-index:1;background:#fff;white-space:normal;overflow-wrap:anywhere;min-width:96px;max-width:150px}.al-t th.al-id{z-index:3;background:#f3f5fb}.al-7{display:flex;gap:2px;margin-top:4px}.al-7 i{width:7px;height:7px;border-radius:2px;background:#dfe3ec}.al-7 i.y{background:#36b37e}
        @media (max-width:600px){.al-t .al-id{max-width:112px}.al-x .al-bars{position:sticky;left:8px;width:calc(100vw - 84px);grid-template-columns:1fr}}`;
      document.head.appendChild(st);
    }
    // LS1_20261227（使用者「我介意的是多少人有持續用」）：最近 7 天（台灣時間，含今天）練了幾天；有點數或練滿 1 分鐘就算那天有練
    const w7 = [6, 5, 4, 3, 2, 1, 0].map(i => new Date(Date.now() + 288e5 - i * 864e5).toISOString().slice(0, 10));
    const did = (u, d) => { const v = (u.days || {})[d] || [], n = i => +v[i] || 0; return n(0) + n(1) + n(2) + n(3) + n(8) > 0 || n(4) + n(5) + n(6) + n(7) + n(9) >= 60; };
    const n7 = u => w7.filter(d => did(u, d)).length, isTest = u => TEST_IDS.test(u.id || '');
    const byPts = k.sort === 'pts';
    const L = (k.list || []).filter(u => u.ver !== 'jhvocab').sort((a, b) => (byPts ? 0 : n7(b) - n7(a)) || (b.pts || 0) - (a.pts || 0) || (b.t || 0) - (a.t || 0));
    if (!L.length) return '<p class="muted" style="margin:0">還沒有人送統計上來（登入的人打開網站，每小時送一次）</p>';
    const LK = L.some(u => { const e = (u.tot || {}).e || {}; return e.p > 0 || e.t > 0; }) ? LK0 : LK0.slice(0, 4);   // 統計那邊還沒有段考的資料就先不列這一欄
    const ago = (d, t) => { if (!d) return 999; return Math.round((new Date(t + 'T12:00:00') - new Date(d + 'T12:00:00')) / 864e5); };
    const hmS = s => { const m = Math.floor((+s || 0) / 60); return m < 60 ? m + ' 分' : Math.floor(m / 60) + ' 小時 ' + (m % 60) + ' 分'; };
    const md = d => d ? (+d.slice(5, 7)) + '/' + (+d.slice(8, 10)) : '—';
    const f1 = v => (Math.round((+v || 0) * 10) / 10).toLocaleString();
    // ADMVER_20261225（使用者）：一般版的紀錄不列、也不標版本；伺服器資料還在，只是不顯示
    const rows = L.map((u, ui) => {
      const T = u.tot || {}, today = u.today || '', lastAny = LK.map(([c]) => (T[c] || {}).last || '').sort().pop() || '';
      const cell = c => {
        const o = T[c] || {};
        if (!(o.p > 0) && !(o.t > 0)) return '<td class="muted">—</td>';
        const old = o.last && ago(o.last, today) > 7 && ago(lastAny, today) <= 7;   // 這項很久沒做了，別的最近有在做
        return `<td class="${old ? 'al-old' : ''}"><b>${f1(o.p)}</b> 點<small>${o.days || 0} 天・${hmS(o.t)}</small><small>最後 ${md(o.last)}${old ? '（' + ago(o.last, today) + ' 天沒做）' : ''}</small></td>`;
      };
      const warn = LK.filter(([c]) => { const o = T[c] || {}; return o.p > 0 && o.last && ago(o.last, today) > 7 && ago(lastAny, today) <= 7; }).map(([c, nm]) => `${nm.split(' ')[1]} ${ago(T[c].last, today)} 天沒做`);   // 手機上表格要往右滑，先在代號下面寫出來
      const D = u.days || {}, dl = []; for (let i = 29; i >= 0; i--) { const t = new Date((today || '2026-01-01') + 'T12:00:00'); t.setDate(t.getDate() - i); dl.push(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`); }
      const bars = LK.map(([c, nm, col], i) => {
        const v = dl.map(d => +(D[d] || [])[i < 4 ? i : 8] || 0), tv = dl.map(d => +(D[d] || [])[i < 4 ? 4 + i : 9] || 0), mx = Math.max(1, ...v);
        return `<div><h5 style="color:${col}">${nm}　<small class="muted">30 天：${v.filter(x => x > 0).length} 天有點數・${hmS(tv.reduce((a, b) => a + b, 0))}</small></h5><div class="al-ch">${v.map((x, j) => `<i title="${dl[j]}：${f1(x)} 點、${hmS(tv[j])}" style="height:${x ? Math.max(4, x / mx * 100) : 0}%;background:${col}"></i>`).join('')}</div>
          <div class="muted small" style="display:flex;justify-content:space-between"><span>${md(dl[0])}</span><span>${md(dl[29])}</span></div></div>`;
      }).join('');
      return `<tr class="al-u" data-i="${ui}"><td class="al-id"><b>${esc(u.id)}</b>${isTest(u) ? '<small>（測試帳號）</small>' : ''}<small>送出 ${admTime(u.t)}</small>${warn.length ? `<small style="color:#b35c00;font-weight:600">⚠ ${warn.join('、')}</small>` : ''}</td><td><b>${n7(u)}</b> 天<div class="al-7">${w7.map(d => `<i class="${did(u, d) ? 'y' : ''}" title="${md(d)}"></i>`).join('')}</div></td><td><b>${f1(u.pts)}</b><small>本週 ${f1(u.week)}</small></td>${LK.map(([c]) => cell(c)).join('')}</tr>
        <tr class="al-x" data-x="${ui}" hidden><td colspan="${LK.length + 3}"><div class="al-bars">${bars}</div></td></tr>`;
    }).join('');
    // LS2_20261227（使用者「大部分人都來2天而以」）：總共練過幾天＋註冊滿 3 天的還有多少人在練
    const real = L.filter(u => !isTest(u));
    // LS3_20261227 統計以前會漏（一小時才送一次），所以也看雲端存檔的學習天數，取多的
    const key = x => String(x.id || '').toLowerCase(), SV = new Map((k.users || []).map(x => [key(x), Object.values(x.saves || {}).reduce((m, v) => ({ d: Math.max(m.d, +v.days || 0), w: Math.max(m.w, +v.words || 0) }), { d: 0, w: 0 })]));
    const svD = x => { const v = SV.get(key(x)); return v ? Math.max(v.d, v.w > 0 ? 1 : 0) : 0; };
    const nAll = u => Math.max(svD(u), +u.pts > 0 ? 1 : 0, Object.keys(u.days || {}).filter(d => did(u, d)).length, ...LK0.map(([c]) => +((u.tot || {})[c] || {}).days || 0));   // 每天的紀錄只留 60 天，跟各項自己記的天數比，取多的
    const inReal = new Set(real.map(key)), all = real.concat((k.users || []).filter(x => !TEST_IDS.test(x.id || '') && !inReal.has(key(x))).map(x => ({ id: x.id })));   // 註冊了但沒送過統計的也算進來
    const estOf = new Map((k.users || []).map(x => [key(x), x.est != null])), zero = all.filter(u => !nAll(u)), zT = zero.filter(u => estOf.get(key(u))).length;
    const cA = all.map(nAll), cnt = f => cA.filter(f).length;
    // 照註冊日分組（使用者「我是說新住測集中兩天前」）：每個註冊日幾人註冊、之後幾人又回來練、最近 2 天幾人有練
    const twD = t => new Date(+new Date(t) + 288e5).toISOString().slice(0, 10);
    const reg = k.users && k.users.filter(x => !TEST_IDS.test(x.id || '') && x.created && !isNaN(+new Date(x.created)));
    let regHtml = '<p class="muted small" style="margin:0 0 8px">讀不到註冊日期，按最下面的「重新整理」再試。</p>';
    if (reg) {
      const S = new Map(real.map(u => [key(u), u])), G = {}, cut = twD(Date.now() - 13 * 864e5);   // 最近 14 天一天一列，更早的合成一列
      reg.forEach(x => {
        const d0 = twD(x.created), g = G[d0 < cut ? '0' : d0] = G[d0 < cut ? '0' : d0] || { n: 0, back: 0, now: 0 }, u = S.get(key(x)) || {}; g.n++;
        if (svD(x) >= 2 || Object.keys(u.days || {}).some(d => d > d0 && did(u, d)) || LK0.some(([c]) => ((u.tot || {})[c] || {}).last > d0)) g.back++;
        const on = x.last_sync || x.last_save; if ((on && twD(on) >= w7[5]) || did(u, w7[5]) || did(u, w7[6])) g.now++;
      });
      const ids = new Set(reg.map(key)), noStat = reg.filter(x => !S.has(key(x))).length, noReg = real.filter(u => !ids.has(key(u))).length;
      const wk = d => ['今天', '昨天', '前天'][Math.round((new Date(w7[6]) - new Date(d)) / 864e5)];
      regHtml = `<div class="adm-tw" style="margin:0 0 8px"><table class="adm-t al-reg"><tr><th>註冊日</th><th>註冊</th><th>之後又<br>回來練</th><th>最近 2 天<br>有上線</th></tr>
        ${Object.keys(G).sort().reverse().map(d => `<tr><td>${d === '0' ? '更早' : md(d) + (wk(d) ? `（${wk(d)}）` : '')}</td><td><b>${G[d].n}</b> 人</td><td>${d === w7[6] ? '—' : `<b>${G[d].back}</b> 人`}</td><td><b>${G[d].now}</b> 人</td></tr>`).join('')}</table></div>
        <p class="muted small" style="margin:0 0 8px">不算測試帳號。${noStat ? `有 ${noStat} 人沒送過學習統計，只看得到存檔裡的學習天數。` : ''}${noReg ? `有 ${noReg} 人有統計但找不到註冊日，沒列進這張表。` : ''}</p>`;
    }
    return `<div class="al-sum">總共練過幾天：<br>1 天 <b>${cnt(n => n === 1)}</b> 人・2 天 <b>${cnt(n => n === 2)}</b> 人・3～6 天 <b>${cnt(n => n >= 3 && n <= 6)}</b> 人・7 天以上 <b>${cnt(n => n >= 7)}</b> 人
      <div style="margin-top:6px">練過的 ${cnt(n => n >= 1)} 人裡，練過 2 天以上的 <b>${cnt(n => n >= 2)}</b> 人（<b>${Math.round(cnt(n => n >= 2) / Math.max(1, cnt(n => n >= 1)) * 100)}%</b>）</div>
      <div style="margin-top:6px">登入過但沒有練習紀錄：<b>${zero.length}</b> 人${k.users ? `，其中 <b>${zT}</b> 人做過實力測驗` : ''}</div>
      <div class="muted small">不算測試帳號。實力測驗、遊戲、逛商店，還有 12/26 以前寫的段考卷，都不算練習。</div></div>
      ${regHtml}
      ${admStopHtml(k)}
      <div class="al-so"><span>排序</span><button type="button" data-so="d" class="${byPts ? '' : 'on'}">最近 7 天練幾天</button><button type="button" data-so="pts" class="${byPts ? 'on' : ''}">修練點</button></div>
      <p class="muted small" style="margin:0 0 6px">綠色小格＝那天有練（最右邊是今天）。每格：修練點・練了幾天・練習時間・最後一天。<span class="al-old" style="padding:0 4px">橘色</span>＝這項超過 7 天沒做、但別的最近有在做。點一列看最近 30 天每天的點數。練習時間 12/22 才開始記。</p>
      <div class="adm-tw"><table class="adm-t al-t"><tr><th class="al-id">代號</th><th>最近<br>7 天</th><th>修練點<br>累積</th>${LK.map(([, nm]) => `<th>${nm}</th>`).join('')}</tr>${rows}</table></div>`;
  }
  function bindLearn(root, k) {
    if (root && k) root.querySelectorAll('[data-stp]').forEach(e => (e.onchange = () => { if (!e.value) return; k.stopFrom = e.value; root.innerHTML = admLearnHtml(k); bindLearn(root, k); }));
    if (root && k) root.querySelectorAll('[data-so]').forEach(b => (b.onclick = () => { k.sort = b.dataset.so; root.innerHTML = admLearnHtml(k); bindLearn(root, k); }));
    (root || document).querySelectorAll('.al-u').forEach(tr => (tr.onclick = () => { const x = tr.parentElement.querySelector(`[data-x="${tr.dataset.i}"]`); if (x) x.hidden = !x.hidden; }));
  }
  function showAdmin(j) {
    admCss();
    const pct = Math.min(100, Math.round(j.used / j.limit * 100));
    screen(`<div class="card stack pr-admin">
      <h2 style="margin:0">🔧 後台</h2>
      <p class="muted small" style="margin:0" id="admPend"></p>
      <div class="adm-sec"><h3>🟢 現在線上</h3><div id="admOnline" class="muted">讀取中…</div></div>
      <div class="adm-sec"><h3>👥 會員總覽</h3><div id="admStats" class="muted">讀取中…</div></div>
      <div class="adm-sec"><h3>📈 每天使用人數</h3><div id="admAct" class="muted">讀取中…</div></div>
      <div class="adm-sec"><h3>📈 大家的學習統計</h3><div id="admLearn" class="muted">讀取中…</div></div>
      <div class="adm-sec"><h3>📋 每個人的進度</h3><div id="admUsers" class="muted">讀取中…</div></div>
      <div class="adm-sec"><h3>🏆 英雄榜管理</h3><div id="admHero" class="muted">讀取中…</div></div>
      <div class="adm-sec"><h3>☁️ Cloudflare 用量</h3><div id="admCf" class="muted">讀取中…</div></div>
      <div class="adm-sec"><h3>🎤 發音評分用量</h3>
      <p class="muted" style="margin:0">${esc(j.month)}（台灣時間每月 1 號歸零）・Azure 免費額度每月 18000 秒</p>
      <div class="pr-adm-big">${j.used} / ${j.limit} 秒</div>
      <div class="pr-bar"><i style="width:${pct}%"></i></div>
      <p style="margin:0">還剩 <b>${Math.max(0, j.limit - j.used)}</b> 秒・本月共評分 ${j.times} 次・每人每月上限 ${j.per} 秒</p>
      <h4 style="margin:8px 0 0">每個代號</h4>
      <table class="pr-adm-t"><tr><th>代號</th><th>秒數</th><th>次數</th><th>最後一次</th></tr>
      ${j.list.length ? j.list.map(x => `<tr><td>${esc(x.who || '（未登入）')}</td><td>${x.secs} / ${j.per}</td><td>${x.n}</td><td class="muted">${admTime(x.last)}</td></tr>`).join('') : '<tr><td colspan="4" class="muted">這個月還沒有人用</td></tr>'}
      </table>
      <h4 style="margin:8px 0 0">每月合計</h4>
      <table class="pr-adm-t">${j.hist.map(x => `<tr><td>${esc(x.month)}</td><td>${x.secs} 秒</td><td>${x.n} 次</td></tr>`).join('')}</table></div>
      <div class="row" style="justify-content:center"><button class="btn" id="prAdmRe">重新整理</button><button class="btn" id="prAdmBack">← 開始畫面</button></div>
    </div>`, { crumb: '後台' });
    nav('top');
    $('#prAdmBack').onclick = () => { leave(); showStart(); };
    $('#prAdmRe').onclick = async () => { const k = await adminStats(); if (k) showAdmin(k); };
    const put = (id, h) => { const el = document.getElementById(id); if (el) { el.classList.remove('muted'); el.innerHTML = h; } };
    // OL1_20261226 現在線上（wordshu-online）：開著後台時每分鐘更新一次
    const olBox = document.getElementById('admOnline');
    const onlineNow = async () => {
      try {
        const oa = acct(), r = await fetch('https://wordshu-online.s41335.workers.dev/admin/online', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: oa.id, pw: oa.spw }) });
        const o = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(admErr(o.error || r.status));
        if (olBox) { olBox.classList.remove('muted'); olBox.innerHTML = `<div class="pr-adm-big">${+o.n} 人</div><p style="margin:0">登入的 <b>${+o.member}</b> 人・訪客 <b>${+o.guest}</b> 人</p><p class="muted small" style="margin:0">最近約 5 分鐘內開著畫面的人（三個站合計，包含你自己）・${new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })} 更新${o.full ? '<br>今天的計算次數用完了，明天早上 8 點恢復。' : ''}</p>`; }
      } catch (e) { if (olBox) olBox.innerHTML = '<span style="color:#e03131">讀不到線上人數，一分鐘後再試。</span>'; }
    };
    onlineNow();
    const olT = setInterval(() => { if (!olBox || !document.body.contains(olBox)) return clearInterval(olT); if (document.visibilityState === 'visible') onlineNow(); }, 60000);
    const fail = (id, e) => put(id, `<span style="color:#e03131">${esc(e.message || e)}</span>`);
    let regUsers = null;
    const maxOf = a => a.reduce((m, v) => Math.max(m, v || 0), 0);
    (async () => {
      try {
        const s = await admGet('/admin/stats');
        put('admStats', `<div class="adm-k">
          <div><b>${s.total}</b><small>總會員</small></div><div><b>${s.new_today}</b><small>今天新註冊</small></div>
          <div><b>${s.new_7days}</b><small>7 天內新註冊</small></div><div><b>${s.active_today}</b><small>今天有用</small></div>
          <div><b>${s.kids}</b><small>小孩帳號</small></div></div><p class="muted small" style="margin:6px 0 0">今天＝台灣時間 ${esc(s.today)}・總數包含小孩和測試帳號</p>`);
      } catch (e) { fail('admStats', e); }
      try {
        const a = await admGet('/admin/activity?days=60');
        const L = (a.list || []).filter(x => !a.since || x.day >= a.since), mx = Math.max(1, maxOf(L.map(x => x.active)));
        put('admAct', `<div class="adm-ch" style="height:auto">${L.map(x => `<div class="c" title="${esc(x.day)}：${x.active} 人有用、${x.saved} 人存進度"><span class="n">${x.active}</span><div class="b" style="height:${(x.active / mx * 100).toFixed(1)}px"><i style="height:${x.active ? x.saved / x.active * 100 : 0}%"></i></div>${esc(x.day.slice(5))}</div>`).join('')}</div>
          <p class="muted small adm-lg" style="margin:0"><i style="background:#4c6ef5"></i>當天有用的人<i style="background:#82c91e"></i>其中有存進度的人・${esc(a.since || '')} 才開始記錄，之前沒有資料</p>`);
      } catch (e) { fail('admAct', e); }
      try {
        const u = await admGet('/admin/users'); regUsers = u.list || null;   // LS2：學習統計要用註冊日期
        const sv = x => Object.values(x.saves || {});
        const who = x => x.is_kid ? `<span class="adm-tag">小孩</span> ${esc(x.kid_name || '')}（家長 ${esc(x.parent || '')}）` : (x.kids || []).length ? `家長（${x.kids.length} 個小孩）` : '';
        put('admUsers', `<p class="muted small" style="margin:0 0 6px">共 ${u.total} 人，新註冊的在上面。最後上線＝最後一次連雲端同步的時間（12/15 起才記），沒有就用最後存檔時間。背過字數、學習天數取一般版和冒險版裡比較多的。</p>
          <div class="adm-tw"><table class="adm-t"><tr><th>代號</th><th>註冊日</th><th>最後上線</th><th>單字量</th><th>境界</th><th>背過字數</th><th>學習天數</th><th>小孩／家長</th></tr>
          ${(u.list || []).map(x => `<tr><td>${esc(x.id)}</td><td>${admDay(x.created)}</td><td>${admTime(x.last_sync || x.last_save)}</td><td>${x.est != null ? x.est.toLocaleString() : '—'}</td><td>${esc(x.realm || '—')}</td><td>${maxOf(sv(x).map(v => v.words)) || '—'}</td><td>${maxOf(sv(x).map(v => v.days)) || '—'}</td><td>${who(x)}</td></tr>`).join('')}</table></div>`);
      } catch (e) { fail('admUsers', e); }
      try {   // 📈 大家的學習統計（PTS2_20261222）
        let sa = {}; try { sa = JSON.parse(localStorage.getItem('jhvocab-sync') || '{}'); } catch (e) { /* */ }
        const r = await fetch(STATS_API + '/admin/stats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: sa.id, pw: sa.pw }) });
        const k = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(r.status === 403 ? '只有管理員看得到' : '讀不到統計（' + (k.error || r.status) + '）');
        k.users = regUsers;
        put('admLearn', admLearnHtml(k)); bindLearn(document.getElementById('admLearn'), k);
      } catch (e) { fail('admLearn', e); }
      const hero = async () => {
        try {
          const h = await admGet('/admin/hero');
          put('admHero', `<p class="muted small" style="margin:0 0 6px">在榜上 ${h.listed} 人／共 ${h.total} 人。刪除暱稱＝從榜上下架、那個暱稱不能再用；他的帳號和進度不受影響，換別的暱稱可以重新上榜。</p>
            <div class="adm-tw"><table class="adm-t"><tr><th>暱稱</th><th>代號</th><th>單字量</th><th>境界</th><th>測驗起點</th><th>在榜上</th><th>最後更新</th><th></th></tr>
            ${(h.list || []).map(x => `<tr><td>${x.nick ? esc(x.nick) : `<span class="muted">${x.blocked_nick ? '已刪：' + esc(x.blocked_nick) : '—'}</span>`}</td><td>${esc(x.id)}</td><td>${(x.est || 0).toLocaleString()}</td><td>${esc(x.realm || '')}</td><td>${(x.hb || 0).toLocaleString()}</td><td>${x.listed ? '✅' : ''}</td><td>${admTime(x.updated)}</td>
              <td>${x.nick ? `<button class="adm-del" data-id="${esc(x.id)}" data-n="${esc(x.nick)}">刪除暱稱</button>` : ''}</td></tr>`).join('')}</table></div>`);
          document.querySelectorAll('#admHero .adm-del').forEach(b => (b.onclick = async () => {
            if (!confirm(`確定要刪除暱稱「${b.dataset.n}」嗎？\n\n他會從英雄榜下架，之後不能再用這個暱稱上榜。帳號和學習進度不受影響。`)) return;
            b.disabled = true; b.textContent = '刪除中…';
            try {
              const a = acct();
              const r = await fetch(API + '/admin/hero/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: a.id, pw: a.spw, target: b.dataset.id }) });
              const k = await r.json().catch(() => ({}));
              if (!r.ok) throw new Error(admErr(k.error || r.status));
              hero();
            } catch (e) { alert(e.message); b.disabled = false; b.textContent = '刪除暱稱'; }
          }));
        } catch (e) { fail('admHero', e); }
      };
      /* Cloudflare 用量（/admin/cf-usage，2026-12-19）：R2、D1、Worker 三張卡片，已用／免費額度，80% 橘、95% 紅 */
      const cf = async (fresh) => {
        try {
          const r = await fetch(API + '/admin/cf-usage' + (fresh ? '?fresh=1' : ''), { headers: { Authorization: admAuth() } });
          const c = await r.json().catch(() => ({}));
          if (!r.ok) {
            if (r.status === 401 || r.status === 403) throw new Error(admErr(c.error || r.status));
            throw new Error('暫時查不到用量' + (c.error ? '（' + c.error + '）' : ''));
          }
          const num = v => (v || 0).toLocaleString();
          const gbs = v => (v || 0) < 1 ? Math.round((v || 0) * 1000 * 10) / 10 + ' MB' : Math.round(v * 1000) / 1000 + ' GB';
          const q = (name, used, free, uTxt, fTxt, lTxt) => {
            const p = free ? used / free * 100 : 0;
            const col = p >= 95 ? '#e03131' : p >= 80 ? '#f08c00' : '#2b9e5a';
            return `<div class="adm-q"><div class="t"><span>${name}</span><span><b style="color:${col}">${uTxt}</b> / ${fTxt}</span></div>
              <div class="bar"><i style="width:${Math.min(100, p)}%;background:${col}"></i></div>
              <div class="muted small">已用 ${p < 0.1 && used > 0 ? '不到 0.1' : Math.round(p * 10) / 10}%・還剩 ${p >= 100 ? '<b style="color:#e03131">0（超過免費額度）</b>' : lTxt}</div></div>`;
          };
          const R = c.r2 || {}, D = c.d1 || {}, W = c.worker || {};
          const BD = W.by_day || [], bm = Math.max(1, maxOf(BD.map(x => x.requests)));
          let h = `<div class="adm-cf">
            <div><h4>🎵 R2 音檔（${esc(R.bucket || '')}）</h4>
              ${q('容量', R.account_gb, R.free_gb, gbs(R.account_gb), (R.free_gb || 0) + ' GB', gbs(R.left_gb))}
              ${q('本月寫入類（上傳、列清單）', R.account_class_a, R.free_class_a, num(R.account_class_a), num(R.free_class_a) + ' 次', num(R.left_class_a) + ' 次')}
              ${q('本月讀取類（下載音檔）', R.account_class_b, R.free_class_b, num(R.account_class_b), num(R.free_class_b) + ' 次', num(R.left_class_b) + ' 次')}
              <div class="muted small">檔案數 ${num(R.objects)}</div></div>
            <div><h4>🗄️ D1 資料庫（${esc(D.database || '')}）</h4>
              ${q('容量', (D.bytes || 0) / 1e9, D.free_gb, (D.mb != null ? D.mb + ' MB' : gbs(D.account_gb)), (D.free_gb || 0) + ' GB', gbs(D.left_gb))}
              <div class="muted small">資料日期 ${esc(D.as_of || '—')}（每天一筆）</div></div>
            <div><h4>⚙️ Worker（${esc(W.script || '')}）</h4>
              ${q('今天請求數（UTC）', W.account_today_requests, W.free_per_day, num(W.account_today_requests), num(W.free_per_day) + ' 次／天', num(W.left_today) + ' 次')}
              <div class="muted small">本月共 ${num(W.month_requests)} 次</div>
              ${BD.length ? `<div class="adm-ch">${BD.map((x, i) => `<div class="c" title="${esc(x.date)}：${num(x.requests)} 次${x.errors ? '、錯誤 ' + x.errors : ''}"><div class="b" style="height:${x.requests / bm * 80}%;${x.errors ? 'background:#e03131' : ''}"></div><span style="height:13px">${(i % 5 === 0 || i === BD.length - 1) ? esc((x.date || '').slice(8)) : ''}</span></div>`).join('')}</div><div class="muted small">本月每天請求數（滑鼠移上去看數字）</div>` : ''}</div>
          </div>`;
          if ((c.warnings || []).length) h += `<p style="color:#f08c00;margin:6px 0 0">⚠️ Cloudflare 警告：${c.warnings.map(w => esc(typeof w === 'string' ? w : JSON.stringify(w))).join('；')}</p>`;
          h += `<p class="muted small" style="margin:6px 0 0">${esc(c.month || '')}・本月、今天都以 UTC 計（台灣早上 8 點換日），免費額度是整個 Cloudflare 帳號合計・Cloudflare 統計會晚幾分鐘到幾小時・查詢時間 ${admTime(c.at)}${c.cached ? '（5 分鐘內的快取）' : ''}
            <button class="adm-del" id="admCfRe" style="border-color:#4c6ef5;color:#4c6ef5;margin-left:6px">重查用量</button></p>`;
          put('admCf', h);
        } catch (e) { fail('admCf', e); }
        const b = document.getElementById('admCfRe');
        if (b) b.onclick = () => { b.disabled = true; b.textContent = '查詢中…'; cf(true); };
      };
      cf(false);
      await hero();
      const st = document.getElementById('admPend'); if (st) st.textContent = '';
    })();
  }
  function open() {
    if (St.get().pw) return showSets();
    showLogin();
  }
  function showLogin(msg) {
    screen(`<div class="card stack pr-login">
      <div class="pr-big-icon">🔒</div>
      <h2 style="margin:0">基礎發音練習（會員限定）</h2>
      <p class="muted">這個練習會用 AI 聽你的發音，需要會員密碼。</p>
      <input id="prPw" type="password" autocomplete="current-password" placeholder="請輸入密碼" class="pr-pw">
      <p class="pr-err" id="prErr">${msg ? esc(msg) : ''}</p>
      <button class="btn primary big" id="prGo">進入</button>
    </div>`, { crumb: '基礎發音練習' });
    nav('top');
    const inp = $('#prPw'), go = $('#prGo');
    setTimeout(() => inp.focus(), 50);
    const submit = async () => {
      const pw = inp.value.trim();
      if (!pw) { $('#prErr').textContent = '請輸入密碼'; return; }
      go.disabled = true; go.textContent = '檢查中…'; $('#prErr').textContent = '';
      try {
        await checkQuota(pw);
        St.get().pw = pw; St.save();
        showSets();
      } catch (e) {
        go.disabled = false; go.textContent = '進入';
        $('#prErr').textContent = errText(e);
      }
    };
    go.onclick = submit;
    inp.onkeydown = e => { if (e.key === 'Enter') submit(); };
  }
  function errText(e) {
    return e.code === 'pw' ? '密碼不對，請再試一次。'
      : ['login', 'quota', 'quota_me'].includes(e.code) ? quotaMsg(e.code)
      : e.code === 'net' ? '連不上網路。發音評分需要網路，請連網後再試。'
      : e.code === 'off' ? '發音評分還沒開通，請稍後再來。'
      : '評分服務暫時有問題（可能本月免費額度用完了），請稍後再試。';
  }
  function showSets() {
    const d = St.get();
    screen(`<div class="stack">
      <div class="card pr-head"><div class="pr-title"><h2 style="margin:0">👄 基礎發音練習</h2><span class="pr-e-badge" id="prBadge" hidden></span></div>
        <p class="muted" style="margin:6px 0 0">每一組有三個模式：① 學會辨識（耳朵先聽出差別）→ ② 聽聲選字（測測看聽不聽得出來）→ ③ 錄音校正（自己唸，AI 檢查）。</p></div>
      <div class="pr-sets">${SETS.map((s, i) => {
        const r = d.sets[s.id];
        return `<button class="pr-set" data-i="${i}">
          <span class="pr-n">${i + 1}</span>
          <span class="pr-st"><b>${esc(s.title)}</b><small>${esc(s.sub)}</small></span>
          <span class="pr-best">${r && r.quiz != null ? `<span>🎧 ${r.quiz}</span>` : ''}${r && r.best != null ? `<span>🎤 ${r.best}</span>` : ''}</span></button>`;
      }).join('')}</div>
      <p class="pr-quota">${quotaHtml()}</p>
      <p class="muted small">建議用耳機或安靜的地方練習。錄音只拿來評分，不會被保存。</p>
      <p class="muted small" id="prUse" hidden></p>
    </div>`, { crumb: '基礎發音練習' });
    showUse(document.getElementById('prUse'));
    nav('top');
    showQuota(); refreshQuota();
    $$('.pr-set').forEach(b => (b.onclick = () => showTeach(SETS[+b.dataset.i])));
  }
  function showTeach(set) {
    const r = St.get().sets[set.id] || {};
    const np = set.pairs.length;
    screen(`<div class="stack pr-teach">
      <div class="card stack">
        <h2 style="margin:0">${esc(set.title)} <span class="muted" style="font-size:18px">${esc(set.sub)}</span></h2>
        ${set.teach.map(([s, t]) => `<div class="pr-how">${set.sym.includes(s) ? symHtml(s) : `<span class="pr-sym pr-sym-t">${esc(s)}</span>`}<p>${esc(t)}</p></div>`).join('')}
        <div class="pr-tip">💡 ${esc(set.tip)}</div>
      </div>
      <div class="pr-modes">
        <button class="pr-mode" id="prM1"><span class="pr-mi">👂</span><b>① 學會辨識</b><small>字卡快速輪播 ${np} 組對比字，先讓耳朵聽出差別</small></button>
        <button class="pr-mode" id="prM2"><span class="pr-mi">🎧</span><b>② 聽聲選字</b><small>隨機播一個字，選出它的中文</small>${r.quiz != null ? `<em>最佳 ${r.quiz}/${QUIZ_N}</em>` : ''}</button>
        <button class="pr-mode" id="prM3"><span class="pr-mi">🎤</span><b>③ 錄音校正</b><small>唸 15 個字，AI 檢查這組的音</small>${r.best != null ? `<em>最佳 ${r.best}/15</em>` : ''}</button>
      </div>
      <p class="pr-quota">${quotaHtml()}</p>
      <div class="row" style="justify-content:center"><button class="btn" id="prBack">← 選別組</button></div>
    </div>`, { crumb: '基礎發音練習・' + set.title });
    showQuota();
    nav('sub', showSets);
    $('#prBack').onclick = showSets;
    $('#prM1').onclick = () => showCards(set);
    $('#prM2').onclick = () => startQuiz(set);
    $('#prM3').onclick = () => startRun(set, set.items.map((x, i) => i));
  }

  /* ---------- ① 學會辨識：字卡快速輪播 A、B、A、B ---------- */
  const pairHtml = (set, p, on) => `<div class="pr-cards">
      ${[0, 1].map(k => `<div class="pr-card ${on === k ? 'on' : ''} pr-c${k}" data-k="${k}">
        <small>${esc(set.lab[k])}</small><b>${esc(p[k * 2])}</b><span>${esc(p[k * 2 + 1])}</span></div>`).join('')}
    </div>`;
  function showCards(set) {
    let i = 0, playing = true, fast = false, tok = 0;
    screen(`<div class="card stack center pr-flash">
      <div class="counter" id="prCnt"></div>
      <div id="prPair"></div>
      <p class="muted small">注意聽兩個字中間「不一樣的那個音」。點字卡可以單獨再聽一次。</p>
      <div class="row" style="justify-content:center">
        <button class="btn ghost" id="prPrev">◀ 上一組</button>
        <button class="btn primary" id="prPlayP">⏸ 暫停</button>
        <button class="btn ghost" id="prNextP">下一組 ▶</button>
      </div>
      <div class="row" style="justify-content:center">
        <button class="btn ghost" id="prSpeed">🐢 正常速度</button>
        <button class="btn" id="prToQuiz">去 ② 聽聲選字 →</button>
      </div>
    </div>`, { crumb: set.title + '・學會辨識' });
    nav('sub', () => showTeach(set));
    const paint = on => {
      const el = $('#prPair'); if (!el) return false;
      el.innerHTML = pairHtml(set, set.pairs[i], on);
      $('#prCnt').textContent = `${i + 1} / ${set.pairs.length}`;
      $$('.pr-card').forEach(c => (c.onclick = () => { stop(); paint(+c.dataset.k); sayWord(set.pairs[i][c.dataset.k * 2]); }));
      return true;
    };
    const stop = () => { tok++; playing = false; Speech.stop(); const b = $('#prPlayP'); if (b) b.textContent = '▶ 播放'; };
    async function loop() {
      const my = ++tok;
      playing = true; $('#prPlayP').textContent = '⏸ 暫停';
      while (my === tok && i < set.pairs.length) {
        const p = set.pairs[i];
        // A、B、A、B，最後再停一下
        for (const k of [0, 1, 0, 1]) {
          if (my !== tok || !paint(k)) return;
          const ok = await sayWord(p[k * 2]);
          if (my !== tok || ok === false) return;
          await sleep(fast ? 250 : 600);
        }
        if (my !== tok) return;
        paint(null);
        await sleep(fast ? 400 : 900);
        if (my !== tok) return;
        if (i + 1 >= set.pairs.length) { stop(); i = 0; paint(null); toast('全部聽完一輪了！可以再聽一次，或去 ② 聽聲選字'); return; }
        i++;
      }
    }
    paint(null);
    $('#prPlayP').onclick = () => (playing ? stop() : loop());
    $('#prPrev').onclick = () => { stop(); i = Math.max(0, i - 1); loop(); };
    $('#prNextP').onclick = () => { stop(); i = Math.min(set.pairs.length - 1, i + 1); loop(); };
    $('#prSpeed').onclick = () => { fast = !fast; $('#prSpeed').textContent = fast ? '🐇 快速' : '🐢 正常速度'; };
    $('#prToQuiz').onclick = () => { stop(); startQuiz(set); };
    loop();
  }

  /* ---------- ② 聽聲選字：播一個字，從兩個中文裡選 ---------- */
  const QUIZ_N = 15;
  let quiz = null;
  function startQuiz(set, only) {
    // 每一題：隨機一組對比字、隨機播其中一個
    const pool = only || set.pairs.map((p, i) => i);
    const n = only ? Math.max(only.length * 2, 6) : QUIZ_N;
    const qs = [];
    while (qs.length < n) {
      for (const pi of shuffle(pool)) { if (qs.length >= n) break; qs.push({ pi, k: Math.random() < 0.5 ? 0 : 1 }); }
    }
    quiz = { set, qs, i: 0, right: 0, wrong: [], full: !only };
    showQ();
  }
  function showQ() {
    const { set, qs, i } = quiz;
    if (i >= qs.length) return showQuizDone();
    const q = qs[i], p = set.pairs[q.pi];
    const order = Math.random() < 0.5 ? [0, 1] : [1, 0];
    screen(`<div class="card stack center pr-quiz">
      <div class="counter">${i + 1} / ${qs.length}</div>
      <button class="pr-big-speaker" id="prQPlay">🔊</button>
      <p class="muted" style="margin:0">聽到的是哪一個？（可以按喇叭再聽）</p>
      <div class="pr-qopts">${order.map(k => `<button class="choice pr-qopt" data-k="${k}">${esc(p[k * 2 + 1])}</button>`).join('')}</div>
      <div id="prQOut" class="pr-out"></div>
    </div>`, { crumb: set.title + '・聽聲選字' });
    nav('sub', () => showTeach(set));
    const play = () => { Speech.stop(); sayWord(p[q.k * 2]); };
    $('#prQPlay').onclick = play;
    play();
    let done = false;
    $$('.pr-qopt').forEach(b => (b.onclick = () => {
      if (done) return;
      done = true;
      const ok = +b.dataset.k === q.k;
      $$('.pr-qopt').forEach(x => { x.disabled = true; if (+x.dataset.k === q.k) x.classList.add('right'); });
      if (ok) { quiz.right++; try { chime(); } catch (e) { /* ignore */ } } else { b.classList.add('wrong'); quiz.wrong.push(q.pi); }
      $('#prQOut').innerHTML = `<p class="${ok ? 'pr-good' : 'pr-bad'}">${ok ? '👍 答對了！' : '再仔細聽聽看差別：'}</p>
        ${pairHtml(set, p, q.k)}
        <div class="row" style="justify-content:center">
          <button class="btn ghost" id="prQBoth">🔊 兩個都聽</button>
          <button class="btn primary" id="prQNext">${i + 1 < qs.length ? '下一題 →' : '看結果 →'}</button>
        </div>`;
      $$('#prQOut .pr-card').forEach(c => (c.onclick = () => { Speech.stop(); sayWord(p[c.dataset.k * 2]); }));
      $('#prQBoth').onclick = async () => { Speech.stop(); if (await sayWord(p[0]) !== false) { await sleep(400); sayWord(p[2]); } };
      $('#prQNext').onclick = () => { quiz.i++; showQ(); };
      setKeys(e => { if (e.key === 'Enter') $('#prQNext').click(); });
      if (!ok) setTimeout(() => { if ($('#prQBoth')) $('#prQBoth').click(); }, 500);
    }));
    setKeys(e => { if (e.key === ' ') { e.preventDefault(); play(); } });
  }
  function showQuizDone() {
    const { set, qs, right, wrong, full } = quiz;
    const d = St.get();
    if (full) { const r = d.sets[set.id] || {}; r.quiz = Math.max(r.quiz || 0, right); d.sets[set.id] = r; St.save(); }
    const miss = [...new Set(wrong)];
    const great = right >= qs.length * 0.9;
    screen(`<div class="card center stack">
      <div class="stars">${great ? '🎉' : right >= qs.length * 0.7 ? '💪' : '🌱'}</div>
      <h2 style="margin:0">聽聲選字：${right} / ${qs.length} 題答對</h2>
      <p class="muted">${great ? '耳朵已經聽得出差別了！可以去 ③ 錄音校正，練習自己唸出來。' : '還有些容易混淆，回 ① 學會辨識多聽幾次會更清楚。'}</p>
      ${miss.length ? `<p class="muted" style="margin:0">聽錯的對比字：</p><div class="pr-weak">${miss.map(pi => { const p = set.pairs[pi]; return `<span>${esc(p[0])} ↔ ${esc(p[2])}</span>`; }).join('')}</div>` : ''}
      <div class="row" style="justify-content:center;margin-top:10px">
        <button class="btn" id="prBackSet">回這一組</button>
        ${miss.length ? `<button class="btn" id="prMissQ">只練聽錯的</button>` : ''}
        <button class="btn primary big" id="prAgainQ">${great ? '再測一次' : '再測一次'}</button>
      </div>
    </div>`, { crumb: set.title + '・聽聲選字' });
    nav('sub', () => showTeach(set));
    $('#prBackSet').onclick = () => showTeach(set);
    $('#prAgainQ').onclick = () => startQuiz(set);
    if ($('#prMissQ')) $('#prMissQ').onclick = () => startQuiz(set, miss);
  }

  let run = null;
  function startRun(set, idx) {
    run = { set, idx, i: 0, res: {} };
    showItem();
  }
  function itemAt(k) { const [m, p, zh] = run.set.items[k]; return { m, w: plain(m), p, zh }; }
  function showItem() {
    if (run.i >= run.idx.length) return showDone();
    const k = run.idx[run.i], it = itemAt(k), hit = findWord(it.w);
    const tgt = it.p === 'last' ? '最後的子音' : `/${it.p}/`;
    screen(`<div class="card stack center pr-item">
      <div class="counter">${run.i + 1} / ${run.idx.length}</div>
      <div class="pr-word">${markHtml(it.m)}</div>
      ${hit && hit.kk ? `<div class="kk">[${esc(hit.kk)}]</div>` : ''}
      <div class="muted">${esc(it.zh)}</div>
      <div class="pr-focus">這題只看：<b>${esc(tgt)}</b></div>
      <div class="row" style="justify-content:center">
        <button class="btn ghost" id="prPlay">🔊 再聽一次</button>
      </div>
      <button class="pr-mic" id="prMic"><span class="pr-lvl" id="prLvl"></span><span class="pr-mic-i">🎤</span><span id="prMicT">按一下，開始唸</span></button>
      <div id="prOut" class="pr-out"></div>
      <div class="row" style="justify-content:center">
        <button class="btn" id="prSkip">略過</button>
      </div>
      <p class="pr-quota">${quotaHtml()}</p>
    </div>`, { crumb: run.set.title });
    showQuota();
    nav('sub', () => showTeach(run.set));
    $('#prPlay').onclick = () => { Speech.stop(); sayWord(it.w); };
    $('#prSkip').onclick = () => { Mic.cancel(); run.i++; showItem(); };
    $('#prMic').onclick = () => toggleRec(it);
    sayWord(it.w);
  }
  // 麥克風打不開時，依情況給看得懂的說明
  function micHelp(e) {
    const ua = navigator.userAgent;
    const inApp = /Line\/|FBAN|FBAV|Instagram|MicroMessenger/i.test(ua);
    const android = /Android/i.test(ua), ios = IS_IOS;
    const name = (e && e.name) || '';
    let tip;
    if (inApp || !navigator.mediaDevices) {
      tip = '你現在是在 LINE、Facebook 等 App 裡面開網頁，這種情況不能用麥克風。請點右上角「⋯」選「用瀏覽器開啟」（Chrome 或 Safari）再試。';
    } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      tip = '找不到麥克風。請確認裝置有麥克風（電腦要插耳麥），再試一次。';
    } else if (name === 'NotReadableError') {
      tip = '麥克風正被別的 App 使用中（例如通話、錄音、視訊）。請先關掉那個 App 再試。';
    } else if (android) {
      tip = '請允許麥克風：<br>① 點網址列左邊的「🔒」或「⚙」圖示 →「權限」→「麥克風」→ 選「允許」，然後重新整理網頁。<br>'
        + '② 如果還是不行：手機「設定」→「應用程式」→「Chrome」→「權限」→「麥克風」→ 選「僅在使用時允許」。<br>'
        + '③ 如果是從主畫面圖示打開的，也可以改用 Chrome 直接打開網站試試。';
    } else if (ios) {
      tip = '請允許麥克風：iPhone「設定」→「Safari」→「麥克風」→ 選「允許」或「詢問」，然後重新打開網站。';
    } else {
      tip = '請點網址列左邊的鎖頭圖示，把「麥克風」改成「允許」，然後重新整理網頁。';
    }
    return `<p class="pr-bad">🎤 沒辦法使用麥克風</p><p class="pr-help">${tip}</p>`;
  }
  let busy = false;
  async function toggleRec(it) {
    const btn = $('#prMic');
    if (busy) return;
    if (Mic.rec) return finishRec(it);
    Speech.stop();
    if (blocked()) { $('#prOut').innerHTML = `<p class="pr-bad">${esc(quotaMsg(blocked()))}</p>`; return; }
    try {
      await Mic.start(l => { const el = $('#prLvl'); if (el) el.style.transform = `scale(${1 + l * 0.35})`; }, () => finishRec(it));
    } catch (e) {
      $('#prOut').innerHTML = micHelp(e);
      return;
    }
    btn.classList.add('on'); $('#prMicT').textContent = '錄音中…唸完會自動停';
  }
  async function finishRec(it) {
    if (busy || !Mic.rec) return;
    busy = true;
    const wav = await Mic.stop();
    const btn = $('#prMic'); if (!btn) { busy = false; return; }
    btn.classList.remove('on'); btn.disabled = true; $('#prLvl').style.transform = ''; $('#prMicT').textContent = 'AI 評分中…';
    const url = URL.createObjectURL(wav);
    let out;
    try {
      const json = await assess(wav, it.w);
      out = json.nomatch ? { none: true } : (judge(json, it) || { none: true });
    } catch (e) {
      if (e.code === 'pw') { busy = false; St.get().pw = ''; St.save(); return showLogin('密碼已更改，請重新輸入。'); }
      out = { err: errText(e) };
    }
    busy = false;
    showQuota();
    if (!$('#prMic')) return;
    btn.disabled = false; $('#prMicT').textContent = '再唸一次';
    showResult(it, out, url);
  }
  function showResult(it, r, url) {
    const k = run.idx[run.i];
    const set = run.set;
    let html;
    const tgtName = it.p === 'last' ? '尾音' : `/${it.p}/`;
    if (r.err) html = `<p class="pr-bad">${esc(r.err)}</p>`;
    else if (r.none) html = `<p class="pr-mid">😶 沒聽清楚，靠近麥克風、大聲一點再唸一次。</p>`;
    else {
      const prev = run.res[k];
      run.res[k] = Math.max(prev || 0, r.score);
      const cls = r.score >= GOOD ? 'good' : r.score >= CLOSE ? 'mid' : 'bad';
      let msg;
      if (cls === 'good') { msg = `👍 ${tgtName} 發得很好！`; try { chime(); } catch (e) { /* ignore */ } }
      else {
        const like = r.heard && r.heard !== r.target ? `聽起來比較像 /${r.heard}/${LIKE[r.heard] ? `（${LIKE[r.heard]} 的音）` : ''}。` : '';
        msg = (cls === 'mid' ? `差一點！${tgtName} ${like}` : `${tgtName} 還不太對。${like}`) + `<br><small>💡 ${esc(set.tip)}</small>`;
      }
      html = `<div class="pr-score ${cls}"><div class="pr-bar"><i style="width:${r.score}%"></i></div><b>${r.score}</b></div>
        <p class="pr-${cls}">${msg}</p>`;
    }
    $('#prOut').innerHTML = html + `<div class="row" style="justify-content:center">
      <button class="btn ghost" id="prMine">▶ 聽我的錄音</button>
      ${r.score != null ? `<button class="btn primary" id="prNext">${run.i + 1 < run.idx.length ? '下一個 →' : '看結果 →'}</button>` : ''}
    </div>`;
    $('#prMine').onclick = () => { Speech.stop(); const a = new Audio(url); a.play().catch(() => {}); };
    if ($('#prNext')) $('#prNext').onclick = () => { URL.revokeObjectURL(url); run.i++; showItem(); };
    $('#prSkip').hidden = r.score != null;
  }
  function showDone() {
    const set = run.set, d = St.get();
    const done = run.idx.map(k => [k, run.res[k]]);
    const good = done.filter(([, s]) => s >= GOOD).length;
    const weak = done.filter(([, s]) => !(s >= GOOD)).map(([k]) => k);
    if (run.idx.length === set.items.length) {
      const r = d.sets[set.id] || {};
      r.best = Math.max(r.best || 0, good); r.times = (r.times || 0) + 1; d.sets[set.id] = r; St.save();
    }
    screen(`<div class="card center stack">
      <div class="stars">${good >= run.idx.length * 0.85 ? '🎉' : good >= run.idx.length / 2 ? '💪' : '🌱'}</div>
      <h2 style="margin:0">${esc(set.title)}：${good} / ${run.idx.length} 個發得好</h2>
      ${weak.length ? `<p class="muted">還要加油的字：</p>
        <div class="pr-weak">${weak.map(k => { const it = itemAt(k); return `<span>${markHtml(it.m)}${run.res[k] != null ? ` <small>${run.res[k]}</small>` : ''}</span>`; }).join('')}</div>` : '<p>全部都發得很好，太厲害了！</p>'}
      <div class="row" style="justify-content:center;margin-top:10px">
        <button class="btn" id="prSets">選別組</button>
        <button class="btn" id="prTeach">回這一組</button>
        ${weak.length ? `<button class="btn primary big" id="prWeak">重練這 ${weak.length} 個字</button>` : `<button class="btn primary big" id="prAgain">整組再練一次</button>`}
      </div>
    </div>`, { crumb: set.title });
    nav('sub', () => showTeach(set));
    $('#prSets').onclick = showSets;
    $('#prTeach').onclick = () => showTeach(set);
    if ($('#prWeak')) $('#prWeak').onclick = () => startRun(set, weak);
    if ($('#prAgain')) $('#prAgain').onclick = () => startRun(set, set.items.map((x, i) => i));
  }

  window.Pron = { entryHtml, bindEntry, open, SETS, _judge: judge, _learn: { html: admLearnHtml, bind: bindLearn } };   // _learn：預覽／測試用
})();
