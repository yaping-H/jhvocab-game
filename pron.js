/* 基礎發音練習（會員限定）
   每一組：先教怎麼發這個音 → 15 個常用單字：App 唸一次 → 你錄一次 → 只看「正在練的那個音」發得對不對。
   評分：Microsoft Azure 發音評估。金鑰不放在網站上：先用密碼向小後端（Cloudflare Worker）換一張 10 分鐘的通行證。
   兩個網站共用這個檔案；只會用到 app.js 裡的 $、esc、screen、Speech、WORDS、chime、showHome、toast。 */
(function () {
  // ↓↓ 後端網址（Cloudflare Worker）。空白 = 還沒開通
  const API = 'https://jhvocab-pron.s41335.workers.dev';
  const SDK_URL = 'https://cdn.jsdelivr.net/npm/microsoft-cognitiveservices-speech-sdk@1.53.0/distrib/browser/microsoft.cognitiveservices.speech.sdk.bundle-min.js';
  const STORE_KEY = location.pathname.includes('jhvocab-game') ? 'jhvocab-game:pron' : 'jhvocab:pron';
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
      pairs: [['bad', 'bed'], ['man', 'men'], ['sad', 'said'], ['pan', 'pen']],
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
      pairs: [['sheep', 'ship'], ['seat', 'sit'], ['feet', 'fit'], ['leave', 'live']],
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
      pairs: [['think', 'sink'], ['thing', 'sing'], ['thick', 'sick']],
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
      pairs: [['this', 'that'], ['mother', 'brother']],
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
      pairs: [['light', 'night'], ['line', 'nine'], ['low', 'no'], ['life', 'knife']],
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
      pairs: [['van', 'fan'], ['very', 'ferry'], ['five', 'four']],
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
      pairs: [['bed', 'bet'], ['bag', 'back'], ['dog', 'dock']],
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
  let tok = null; // { token, region, t }
  async function getToken(pw) {
    if (tok && Date.now() - tok.t < 8 * 60 * 1000) return tok;
    pw = pw || St.get().pw;
    if (!API) throw Object.assign(new Error('off'), { code: 'off' });
    let r;
    try {
      r = await fetch(API.replace(/\/$/, '') + '/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pw }) });
    } catch (e) { throw Object.assign(new Error('net'), { code: 'net' }); }
    if (r.status === 401) throw Object.assign(new Error('pw'), { code: 'pw' });
    if (!r.ok) throw Object.assign(new Error('srv'), { code: 'srv' });
    const j = await r.json();
    tok = { token: j.token, region: j.region, t: Date.now() };
    return tok;
  }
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

  /* ---------------- Azure 發音評估 ---------------- */
  async function assess(wav, ref) {
    const [sdk, t] = await Promise.all([loadSdk(), getToken()]);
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
    const inp = $('#prPw'), go = $('#prGo');
    setTimeout(() => inp.focus(), 50);
    const submit = async () => {
      const pw = inp.value.trim();
      if (!pw) { $('#prErr').textContent = '請輸入密碼'; return; }
      go.disabled = true; go.textContent = '檢查中…'; $('#prErr').textContent = '';
      try {
        tok = null;
        await getToken(pw);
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
      : e.code === 'net' ? '連不上網路。發音評分需要網路，請連網後再試。'
      : e.code === 'off' ? '發音評分還沒開通，請稍後再來。'
      : '評分服務暫時有問題（可能本月免費額度用完了），請稍後再試。';
  }
  function showSets() {
    const d = St.get();
    screen(`<div class="stack">
      <div class="card pr-head"><h2 style="margin:0">👄 基礎發音練習</h2>
        <p class="muted" style="margin:6px 0 0">每一組先教怎麼發音，再練 15 個常用單字：聽 App 唸 → 你唸一次 → AI 只檢查這一組的音。</p></div>
      <div class="pr-sets">${SETS.map((s, i) => {
        const r = d.sets[s.id];
        return `<button class="pr-set" data-i="${i}">
          <span class="pr-n">${i + 1}</span>
          <span class="pr-st"><b>${esc(s.title)}</b><small>${esc(s.sub)}</small></span>
          <span class="pr-best">${r ? `${r.best >= 13 ? '⭐' : ''} ${r.best}/15` : ''}</span></button>`;
      }).join('')}</div>
      <p class="muted small">建議用耳機或安靜的地方練習。錄音只拿來評分，不會被保存。</p>
    </div>`, { crumb: '基礎發音練習' });
    $$('.pr-set').forEach(b => (b.onclick = () => showTeach(SETS[+b.dataset.i])));
  }
  function showTeach(set) {
    screen(`<div class="stack pr-teach">
      <div class="card stack">
        <h2 style="margin:0">${esc(set.title)} <span class="muted" style="font-size:18px">${esc(set.sub)}</span></h2>
        ${set.teach.map(([s, t]) => `<div class="pr-how">${set.sym.includes(s) ? symHtml(s) : `<span class="pr-sym pr-sym-t">${esc(s)}</span>`}<p>${esc(t)}</p></div>`).join('')}
        <div class="pr-tip">💡 ${esc(set.tip)}</div>
      </div>
      <div class="card stack">
        <h3 style="margin:0">🔊 聽聽看差別（點單字聽示範）</h3>
        <div class="pr-pairs">${set.pairs.map(p => `<div class="pr-pair">${p.map(w => `<button class="btn ghost pr-say" data-w="${esc(w)}">${esc(w)}</button>`).join('<span class="muted">↔</span>')}</div>`).join('')}</div>
      </div>
      <div class="row" style="justify-content:center">
        <button class="btn" id="prBack">← 選別組</button>
        <button class="btn primary big" id="prStart">開始練習 15 個字 →</button>
      </div>
    </div>`, { crumb: '基礎發音練習・' + set.title });
    $$('.pr-say').forEach(b => (b.onclick = () => { Speech.stop(); sayWord(b.dataset.w); }));
    $('#prBack').onclick = showSets;
    $('#prStart').onclick = () => startRun(set, set.items.map((x, i) => i));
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
    </div>`, { crumb: run.set.title });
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
      const r = d.sets[set.id] || { best: 0, times: 0 };
      r.best = Math.max(r.best, good); r.times++; d.sets[set.id] = r; St.save();
    }
    screen(`<div class="card center stack">
      <div class="stars">${good >= run.idx.length * 0.85 ? '🎉' : good >= run.idx.length / 2 ? '💪' : '🌱'}</div>
      <h2 style="margin:0">${esc(set.title)}：${good} / ${run.idx.length} 個發得好</h2>
      ${weak.length ? `<p class="muted">還要加油的字：</p>
        <div class="pr-weak">${weak.map(k => { const it = itemAt(k); return `<span>${markHtml(it.m)}${run.res[k] != null ? ` <small>${run.res[k]}</small>` : ''}</span>`; }).join('')}</div>` : '<p>全部都發得很好，太厲害了！</p>'}
      <div class="row" style="justify-content:center;margin-top:10px">
        <button class="btn" id="prSets">選別組</button>
        <button class="btn" id="prTeach">再看一次教學</button>
        ${weak.length ? `<button class="btn primary big" id="prWeak">重練這 ${weak.length} 個字</button>` : `<button class="btn primary big" id="prAgain">整組再練一次</button>`}
      </div>
    </div>`, { crumb: set.title });
    $('#prSets').onclick = showSets;
    $('#prTeach').onclick = () => showTeach(set);
    if ($('#prWeak')) $('#prWeak').onclick = () => startRun(set, weak);
    if ($('#prAgain')) $('#prAgain').onclick = () => startRun(set, set.items.map((x, i) => i));
  }

  window.Pron = { entryHtml, bindEntry, open, SETS, _judge: judge };
})();
