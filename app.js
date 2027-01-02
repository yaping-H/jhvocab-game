'use strict';
/* 國中英文單字王 — 單頁 App（無框架、離線） */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const BASE = window.WORDS;                                   // 會考 2000（總複習）
const WORDS = BASE.concat(window.EXTRA_WORDS || []);          // ＋課本才有的字
const TEXTBOOKS = window.TEXTBOOKS || {};                     // 康軒 K、翰林 H
// CNN：影片跟讀收集的字（cnn.js，編號 10001 起），另外放，不算進會考／課本的字數
const CNN_WORDS = (window.CNN && window.CNN.words) || [];
const isCnn = id => id >= 10001 && id < 1000000;
if (window.CNN && window.CNN.lessons && window.CNN.lessons.length) TEXTBOOKS.C = { name: 'CNN', books: [{ b: 1, name: 'CNN', lessons: window.CNN.lessons }] };
// 托福 T、雅思 I：cnn.js 裡的內建字庫（同一份資料也用在看影片學單字），編號另外加 100 萬／200 萬，進度跟 CNN 分開算
const EXAMS = { O: ['toeic', '多益', 3000000], T: ['toefl', '托福', 1000000], I: ['ielts', '雅思', 2000000], G: ['gre', 'GRE', 4000000] };   // 多益 O、GRE G：2026-12-15；分頁順序＝由簡單到難
const EXAM_WORDS = {};
const EXAM_PER = 50;   // 每個範圍 50 字（5 組）
// 大字庫可能晚一點才載好（sync.js 背景載）：載好時（cnn-decks）再補建那個分頁
function buildExam(m) {
  const [did, name, base] = EXAMS[m];
  if (TEXTBOOKS[m]) return null;
  const d = window.CNN && window.CNN.decks && window.CNN.decks[did];
  const dws = (window.CNN_DECKS && window.CNN_DECKS[did]) || (d && d.words) || [];   // 大字庫的字在 audio/deck_*.js
  if (!d || !dws.length) return null;
  const ws = dws.filter(w => w.zh).map(w => {
    const pm = w.zh.match(/^((?:[a-z]+\.\s*(?:&\s*|\/\s*)?)+)\s*/i);
    return { id: base + w.id, w: w.w, kk: w.kk || '', pos: pm ? pm[1].trim() : '', zh: pm ? w.zh.slice(pm[0].length) : w.zh,
             ex: w.ex, exzh: w.exzh, form: w.form, au: /^https?:/.test(w.a || '') ? w.a : d.audio + (w.a || w.w + '.mp3'), les: w.les || '' };
  });
  EXAM_WORDS[m] = ws;
  const lessons = [];
  // 有段名（第 N 包・a–b）就照段名分，沒有就每 50 字一段
  for (let i = 0; i < ws.length;) {
    let j = i + 1;
    if (ws[i].les) while (j < ws.length && ws[j].les === ws[i].les) j++; else j = Math.min(i + EXAM_PER, ws.length);
    lessons.push({ n: lessons.length + 1, raw: ws[i].les || '', pk: +((/^第 (\d+) 包/.exec(ws[i].les || '') || [])[1] || 0), title: (ws[i].les || `第 ${i + 1}–${j} 字`).replace(/^第 (\d+) 包/, (_, n) => `第 ${n} 卷`).replace(/^基礎字(?!（)/, '基礎字（國中小）'), ids: ws.slice(i, j).map(w => w.id) });
    i = j;
  }
  TEXTBOOKS[m] = { name, books: [{ b: 1, name, lessons }] };
  return ws;
}
for (const m of Object.keys(EXAMS)) buildExam(m);
const isExam = m => !!EXAMS[m];
// 每個字屬於哪一個分頁：會考／康軒／翰林共用 X，CNN C，托福 T，雅思 I
const scopeOf = id => (id >= 4000000 ? 'G' : id >= 3000000 ? 'O' : id >= 2000000 ? 'I' : id >= 1000000 ? 'T' : id >= 10001 ? 'C' : 'X');
const modeScope = m => (m === 'C' || isExam(m) ? m : 'X');
const scopeWords = m => (m === 'C' ? CNN_WORDS : isExam(m) ? EXAM_WORDS[m] : WORDS);
const BY_ID = new Map(WORDS.concat(CNN_WORDS, ...Object.values(EXAM_WORDS)).map(w => [w.id, w]));
window.addEventListener('cnn-decks', () => { for (const m of Object.keys(EXAMS)) { const ws = buildExam(m); if (ws) for (const w of ws) BY_ID.set(w.id, w); } });
const tbLabel = m => (m === 'C' ? 'CNN 影片單字' : isExam(m) ? TEXTBOOKS[m].name + '單字' : '課本（' + TEXTBOOKS[m].name + '）');
const GROUP_SIZE = 10;
const GROUPS = Math.ceil(BASE.length / GROUP_SIZE);
const REVIEW_BATCH = 10;
// 間隔複習：盒子編號 → 下次複習間隔（天）
const INTERVALS = [1, 1, 2, 4, 7, 15, 30, 60];
const MASTER_BOX = 6; // 連續答對到第 6 盒（已通過 15 天後的複習）視為熟練

function today() {
  const d = new Date();
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
}
const groupWords = g => BASE.slice(g * GROUP_SIZE, g * GROUP_SIZE + GROUP_SIZE);

/* ---- 課本模式：每課的字依原順序每 10 個一組（最後不足 4 個就併入前一組） ---- */
function chunkIds(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += GROUP_SIZE) out.push(ids.slice(i, i + GROUP_SIZE));
  if (out.length > 1 && out[out.length - 1].length < 4) out[out.length - 2].push(...out.pop());
  return out;
}
function lessonOf(pub, b, n) {
  const book = (TEXTBOOKS[pub]?.books || []).find(x => x.b === b);
  return book && book.lessons.find(l => l.n === n);
}
// 組別代號：總複習用數字（例 "12"），課本用 "K-1-3-0"（版本-冊-課-組）
function groupInfo(key) {
  key = String(key);
  if (/^\d+$/.test(key)) {
    const g = +key;
    return { key, ids: groupWords(g).map(w => w.id), title: `第 ${g + 1} 組`, short: `第 ${g + 1} 組` };
  }
  const [pub, b, n, gi] = key.split('-');
  const book = TEXTBOOKS[pub].books.find(x => x.b === +b);
  const les = book.lessons.find(l => l.n === +n);
  const chunks = chunkIds(les.ids);
  if (isExam(pub)) return { key, ids: chunks[+gi], title: `${TEXTBOOKS[pub].name} ${les.title}（${+gi + 1}/${chunks.length}）`, short: `${TEXTBOOKS[pub].name} ${les.title}（${+gi + 1}/${chunks.length}）` };
  if (pub === 'C') return { key, ids: chunks[+gi], title: `CNN ${les.title}${chunks.length > 1 ? `（${+gi + 1}/${chunks.length}）` : ''}`, short: `CNN 第 ${les.n} 部${chunks.length > 1 ? `（${+gi + 1}/${chunks.length}）` : ''}` };
  return { key, ids: chunks[+gi], title: `${TEXTBOOKS[pub].name} ${book.name} ${les.title}（${+gi + 1}/${chunks.length}）`, short: `${book.name} ${les.title}${chunks.length > 1 ? `（${+gi + 1}/${chunks.length}）` : ''}` };
}
function lessonGroupKeys(pub, b, les) { return chunkIds(les.ids).map((_, i) => `${pub}-${b}-${les.n}-${i}`); }
// 上一組／下一組的代號（沒有就回傳 null）；課本模式會跨課、跨冊
function neighborGroup(key, dir) {
  key = String(key);
  if (/^\d+$/.test(key)) { const g = +key + dir; return g >= 0 && g < GROUPS ? String(g) : null; }
  const pub = key.split('-')[0];
  const keys = allLessons(pub).flatMap(x => lessonGroupKeys(pub, x.book.b, x.les));
  const i = keys.indexOf(key);
  return i >= 0 && keys[i + dir] ? keys[i + dir] : null;
}
function allLessons(pub) {
  const out = [];
  for (const book of TEXTBOOKS[pub]?.books || []) for (const les of book.lessons) out.push({ book, les });
  return out;
}

/* ---------------- 儲存 ---------------- */
const DEFAULT_DATA = () => ({
  v: 1,
  words: {},   // id -> { b: 盒子, d: 下次複習日, n: 複習次數, e: 錯誤次數 }
  groups: {},  // 組別 -> { d: 完成日 }
  zh: {},      // 自己改過的中文意思 id -> 中文
  days: {},    // 日期 -> { learn: 新字數, review: 複習字數 }
  settings: { mode: 'M', lessons: {}, voice: 'ai', speed: 1, letterRate: 1.2, chunk: true, spellLetters: false },
});

const Store = {
  data: null,
  backend: null,
  async init() {
    let raw = null;
    this.backend = 'ls';
    // 冒險版用自己的存檔（jhvocab-game），不會動到原本單字王的存檔；第一次打開時「複製」一份原本的學習進度過來（只讀不寫）
    try { raw = JSON.parse(localStorage.getItem('jhvocab-game') || 'null'); } catch (e) { raw = null; }
    if (!raw) { try { raw = JSON.parse(localStorage.getItem('jhvocab') || 'null'); } catch (e) { raw = null; } }
    this.data = this.merge(raw);
    // 請瀏覽器不要自動清掉資料（加到主畫面的 App 本來就不會被清）
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { /* ignore */ }
  },
  merge(raw) {
    const d = DEFAULT_DATA();
    return raw && raw.v ? { ...d, ...raw, settings: { ...d.settings, ...(raw.settings || {}) } } : d;
  },
  _t: null,
  save(now) {
    clearTimeout(this._t);
    const run = () => {
      try { localStorage.setItem('jhvocab-game', JSON.stringify(this.data)); } catch (e) { toast('存檔失敗：' + e.message); }
    };
    if (now) run(); else this._t = setTimeout(run, 300);
  },
  day() {
    const k = today();
    return (this.data.days[k] = this.data.days[k] || { learn: 0, review: 0 });
  },
};
const S = () => Store.data.settings;

function wordStatus(id) {
  const r = Store.data.words[id];
  if (!r) return 'new';
  return r.b >= MASTER_BOX ? 'master' : 'learn';
}
function dueIds() {
  const t = today();
  return Object.entries(Store.data.words)
    // 只算目前分頁的字：CNN 分頁複習 CNN 的字，其他分頁複習會考／課本的字
    .filter(([id, r]) => r.d <= t && BY_ID.has(+id) && scopeOf(+id) === modeScope(mode()))
    .sort((a, b) => a[1].d - b[1].d || a[1].b - b[1].b)
    .map(([id]) => +id);
}
function mode() { const m = S().mode; return TEXTBOOKS[m] ? m : 'M'; }
// 下一個還沒學的組別代號；課本模式從「目前選的課」開始往後找
function nextGroup() {
  const m = mode();
  if (m === 'M') {
    for (let g = 0; g < GROUPS; g++) if (!Store.data.groups[g]) return String(g);
    return null;
  }
  const list = allLessons(m);
  let start = list.findIndex(x => `${x.book.b}-${x.les.n}` === (S().lessons || {})[m]);
  // 托福、雅思…還沒選過範圍：跟看影片學單字一樣，從建議的那一重開始（2026-12-15 使用者）
  if (start < 0 && isExam(m) && window.CnnRead && CnnRead.recNo) {
    try { start = CnnRead.recIdx ? CnnRead.recIdx(EXAMS[m][0], list.map(x => x.les.raw || '')) : -1; } catch (e) { /* */ }
  }
  if (start < 0) start = 0;
  for (let i = start; i < list.length; i++) {
    for (const k of lessonGroupKeys(m, list[i].book.b, list[i].les)) if (!Store.data.groups[k]) return k;
  }
  return null;
}
function lessonProgress(les) {
  return { learned: les.ids.filter(id => Store.data.words[id]).length, total: les.ids.length };
}

/* 托福／雅思的發音放在雲端（R2）：第一次播放時下載，存進 deck-audio 快取，之後離線也能播 */
const DeckAudio = {
  async url(u) {
    let blob = null;
    try {
      const c = await caches.open('deck-audio');
      let res = await c.match(u);
      if (!res) { res = await fetch(u, { mode: 'cors' }); if (res.ok) await c.put(u, res.clone()); }
      if (res.ok) blob = await res.blob();
    } catch (e) {}
    return blob ? URL.createObjectURL(blob) : u;
  },
};

/* ---------------- 音檔包（英文 AI 語音，打包成十幾個檔，離線快取） ---------------- */
const Packs = {
  blobs: new Map(),     // pack 編號 -> Promise<Blob>
  get(pi) {
    if (!this.blobs.has(pi)) {
      const p = fetch(window.AUDIO_PACKS[pi]).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); });
      p.catch(() => this.blobs.delete(pi)); // 失敗下次再試
      this.blobs.set(pi, p);
    }
    return this.blobs.get(pi);
  },
  // 回傳可播放的網址；沒有這個音檔回傳 null
  async url(key) {
    const ix = (window.AUDIO_INDEX || {})[key];
    if (!ix) return null;
    const blob = await this.get(ix[0]);
    return URL.createObjectURL(new Blob([blob.slice(ix[1], ix[1] + ix[2])], { type: 'audio/mpeg' }));
  },
};
// 背景把全部音檔下載進快取，之後沒網路也能用
const Offline = {
  done: 0, total: 0, ok: false, running: false,
  async prepare() {
    if (this.running || !window.AUDIO_PACKS) return;
    this.running = true;
    const list = window.AUDIO_PACKS;
    this.total = list.length; this.done = 0;
    for (let i = 0; i < list.length; i++) {
      let ok = false;
      for (let k = 0; k < 3 && !ok; k++) {
        try { await Packs.get(i); ok = true; } catch (e) { await sleep(3000); }
      }
      if (ok) this.done++;
      this.paint();
    }
    this.ok = this.done === this.total;
    this.running = false;
    this.paint();
  },
  paint() {
    const el = $('#offline');
    if (!el || !this.total) return;
    el.innerHTML = this.ok ? '✓ 已可離線使用（沒網路也能練）'
      : !this.running ? '語音還沒下載完（可能沒網路），下次連網打開會繼續下載'
      : `下載語音中，請保持連網… ${Math.round(this.done / Math.max(1, this.total) * 100)}%`;
    el.className = 'offline ' + (this.ok ? 'ok' : '');
  },
};

/* ---------------- 語音 ---------------- */
// iOS：聲音必須在使用者「點一下」之後才能開始，所以只用一個 <audio> 元件，第一次點擊時解鎖，之後重複使用
const SILENT = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYzLjE2LjEwMAAAAAAAAAAAAAAA//OExAAAAAAAAAAAAEluZm8AAAAPAAAABwAAA2AAVVVVVVVVVVVVVVVVVVVxcXFxcXFxcXFxcXFxcY6Ojo6Ojo6Ojo6Ojo6Oqqqqqqqqqqqqqqqqqqqqx8fHx8fHx8fHx8fHx8fj4+Pj4+Pj4+Pj4+Pj4///////////////////AAAAAExhdmM2My4yNAAAAAAAAAAAAAAAAAL0IAAAAAAAAANgUS+92wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//NExAAAAANIAAAAAExBTUU0LjBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExFMAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKYAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';
const Speech = {
  voices: [],
  voice: null,
  token: 0,
  unlocked: false,
  init() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 舊版 iOS 沒有 */ }
    this.el = new Audio();
    this.el.preload = 'auto';
    this.el.setAttribute('playsinline', '');
    const load = () => {
      const all = speechSynthesis.getVoices();
      this.voices = all.filter(v => /^en/i.test(v.lang));
      // 中文語音（台灣）：第四次唸中文用。iPhone 內建「美佳」
      this.zhVoice = all.find(v => /zh[-_]TW/i.test(v.lang) && /mei-?jia|美佳/i.test(v.name))
        || all.find(v => /zh[-_]TW/i.test(v.lang) && /yating/i.test(v.name))
        || all.find(v => /zh[-_]TW/i.test(v.lang) && v.localService)
        || all.find(v => /zh[-_]TW/i.test(v.lang))
        || all.find(v => /zh[-_](HK|Hant)/i.test(v.lang)) || all.find(v => /^zh/i.test(v.lang)) || null;
      this.pick();
    };
    if (window.speechSynthesis) { load(); speechSynthesis.onvoiceschanged = load; }
  },
  // 在使用者點擊的當下呼叫：解鎖 iOS 的聲音
  unlock() {
    if (this.unlocked) return;
    if (!this.el.paused) return;
    try {
      this.el.src = SILENT;
      const p = this.el.play();
      if (p) p.then(() => { this.unlocked = true; }).catch(() => {}); else this.unlocked = true;
    } catch (e) { /* ignore */ }
    if (!this._ttsOk && window.speechSynthesis) {
      try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); this._ttsOk = true; } catch (e) { /* ignore */ }
    }
    try { _ac = _ac || new (window.AudioContext || window.webkitAudioContext)(); if (_ac.state !== 'running') _ac.resume(); } catch (e) { /* ignore */ }
  },
  // 'ai' = 內建的 Kokoro 預錄音檔；其他值 = 系統語音名稱
  useAI() { return !S().voice || S().voice === 'ai'; },
  pick() {
    const want = S().voice;
    this.voice = this.voices.find(v => v.name === want)
      || this.voices.find(v => v.localService && v.lang === 'en-US' && /samantha|zira/i.test(v.name))
      || this.voices.find(v => v.localService && v.lang === 'en-US')
      || this.voices.find(v => v.localService)
      || this.voices[0] || null;
  },
  stop() {
    this.token++;
    if (window.speechSynthesis) speechSynthesis.cancel();
    if (this.el) this.el.pause();
    if (this._fin) { const f = this._fin; this._fin = null; f(true); } // 讓被中斷的播放立刻回報「已中斷」
  },
  // 播放音檔；回傳 true/false（被中斷），檔案壞掉或不存在回傳 'err'
  async clip(key, rate) {
    const tok = this.token;
    let url;
    try { url = /^https:/.test(key) ? await DeckAudio.url(key) : await Packs.url(key); } catch (e) { return 'err'; }
    if (!url) return 'err';
    if (tok !== this.token) { URL.revokeObjectURL(url); return false; }
    return new Promise(res => {
      const a = this.el;
      let done = false;
      const fin = v => {
        if (done) return;
        done = true; clearTimeout(t);
        a.onended = a.onerror = null;
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        res(v === 'err' ? 'err' : tok === this.token);
      };
      this._fin = fin;
      a.onended = () => fin(true);
      a.onerror = () => fin('err');
      const t = setTimeout(() => fin(true), 8000);
      a.src = url;
      const r = Math.min(2, Math.max(0.5, rate || 1));
      a.preservesPitch = true; a.webkitPreservesPitch = true;
      a.defaultPlaybackRate = r; a.playbackRate = r;
      const p = a.play();
      if (p) p.then(() => { a.playbackRate = r; }).catch(() => fin('err'));
    });
  },
  // 唸英文單字：優先用 AI 預錄音檔，沒有就退回系統語音
  // mult：速度倍率（拼字題第二次起用 0.8 放慢）
  async word(w, mult = 1) {
    if (this.useAI()) {
      const r = await this.clip(w.au || 'w' + w.id, S().speed * mult);
      if (r !== 'err') return r;
    }
    return this.say(w.w, 0.85 * S().speed * mult);
  },
  async letter(c, rate) {
    rate = rate || S().letterRate;
    if (this.useAI()) {
      const r = await this.clip('l_' + c.toLowerCase(), rate);
      if (r !== 'err') return r;
    }
    return this.say(letterName(c), rate);
  },
  // 唸一段文字；回傳 false 代表已被中斷（換頁或重播）
  say(text, rate, onWord, zh) {
    const tok = this.token;
    return new Promise(res => {
      if (tok !== this.token) return res(false);
      if (!window.speechSynthesis) return res(true);
      const u = new SpeechSynthesisUtterance(text);
      const v = zh ? this.zhVoice : this.voice;
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = zh ? 'zh-TW' : 'en-US';
      u.rate = rate || (zh ? 1 : 0.85 * S().speed);
      let done = false;
      const fin = () => { if (!done) { done = true; clearTimeout(t); res(tok === this.token); } };
      u.onend = fin; u.onerror = fin;
      if (onWord) u.onboundary = e => { if (e.name === 'word' && tok === this.token) onWord(e.charIndex); };
      const t = setTimeout(fin, 2500 + text.length * 250);
      speechSynthesis.speak(u);
    });
  },
  // 唸中文意思（把「…」「；」等符號換成好唸的停頓）
  // 先用預錄的中文音檔（iPhone 的瀏覽器中文語音常常沒聲音，例如靜音開關打開時）；沒有才用系統語音
  async sayZh(text, rate = 1) {
    const t = text.replace(/…/g, '').replace(/[；;／/]/g, '，').replace(/[（(]/g, '，').replace(/[）)]/g, '').trim();
    if ((window.AUDIO_INDEX || {})['z:' + t]) {
      const r = await this.clip('z:' + t, rate);
      if (r !== 'err') return r;
    }
    return this.say(t, rate, null, true);
  },
  wait(ms) { const tok = this.token; return sleep(ms).then(() => tok === this.token); },
};

// 字母名稱：單獨的 "A" 有些語音會唸成 "uh"，改用 "ay"
// 答對的鼓勵音效（用 Web Audio 即時合成，不需要音檔）
let _ac = null;
function chime() {
  try {
    _ac = _ac || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = _ac.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const o = _ac.createOscillator(), g = _ac.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      const t = t0 + i * 0.07;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.connect(g).connect(_ac.destination);
      o.start(t); o.stop(t + 0.4);
    });
  } catch (e) { /* 沒有音效也沒關係 */ }
}
const letterName = c => (c.toLowerCase() === 'a' ? 'ay' : c.toUpperCase());
const isLetter = c => /[a-z]/i.test(c);

/* 長單字依音節分段拼讀（啟發式，給學生「一段一段」記） */
const BLENDS = new Set(['bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'sl', 'sw', 'tr', 'tw', 'wr', 'ch', 'sh', 'th', 'ph', 'wh', 'kn']);
function syllabify(s) {
  const low = s.toLowerCase();
  if (low.length < 7) return [s];
  const isV = i => {
    const c = low[i];
    if ('aeiou'.includes(c)) return !(c === 'u' && low[i - 1] === 'q');
    if (c === 'y') return i > 0 && !'aeiou'.includes(low[i - 1]);
    return false;
  };
  const groups = [];
  for (let i = 0; i < low.length;) {
    if (isV(i)) { let j = i; while (j < low.length && isV(j)) j++; groups.push([i, j]); i = j; } else i++;
  }
  // 字尾不發音的 e（但保留 -ble、-tle 這類音節）
  if (groups.length > 1) {
    const g = groups[groups.length - 1];
    const n = low.length;
    if (g[0] === n - 1 && low[n - 1] === 'e' && !(low[n - 2] === 'l' && !isV(n - 3))) groups.pop();
  }
  const cuts = [];
  for (let k = 0; k < groups.length - 1; k++) {
    const a = groups[k][1], b = groups[k + 1][0], n = b - a;
    let cut;
    if (n <= 1) cut = a;
    else if (BLENDS.has(low.slice(b - 2, b))) cut = b - 2;
    else cut = b - 1;
    if (n >= 2 && low.slice(a, a + 2) === 'ck') cut = a + 2;
    if (n >= 2 && low.slice(a, a + 2) === 'ng' && n > 2) cut = a + 2;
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
// 把整個單字（可能含空白、連字號）切成拼讀段落，每段是字元索引陣列
function spellChunks(word) {
  const chunks = [];
  const re = /[a-z]+/gi; let m;
  while ((m = re.exec(word))) {
    const segs = S().chunk ? syllabify(m[0]) : [m[0]];
    let off = m.index;
    for (const sg of segs) { chunks.push([...sg].map((_, i) => off + i)); off += sg.length; }
  }
  return chunks;
}
// 單字一律整個字連在一起顯示；閃卡（colored）用兩種顏色交替標出音節，例：beau·ti·ful
function wordHtml(word, colored) {
  const syl = {};
  if (colored) {
    const re = /[a-z]+/gi; let m, k = 0;
    while ((m = re.exec(word))) {
      let off = m.index;
      for (const sg of syllabify(m[0])) { for (let i = 0; i < sg.length; i++) syl[off + i] = k % 2; off += sg.length; k++; }
    }
  }
  return [...word].map((c, i) => (c === ' ' ? '<span class="ch sp"> </span>'
    : `<span class="ch${syl[i] === 1 ? ' s1' : syl[i] === 0 ? ' s0' : ''}" data-i="${i}">${esc(c)}</span>`)).join('');
}

// 閃卡播放：英文 → 中文 → 快速拼字母，共 3 次。練習：英文 0.8 倍、中文正常；複習：英文正常、中文 1.5 倍
async function playFlash(w, root) {
  Speech.stop();
  const dots = $$('.dots i', root);
  const chars = $$('.ch[data-i]', root);
  const setDot = (k, cls) => dots[k] && (dots[k].className = cls);
  dots.forEach(d => (d.className = ''));
  chars.forEach(c => c.classList.remove('on', 'done'));
  const review = session && session.kind === 'review';
  const en = async rate => {
    chars.forEach(c => c.classList.add('on'));
    const ok = await Speech.word(w, rate);
    chars.forEach(c => c.classList.remove('on'));
    return ok && Speech.wait(250);
  };
  const zh = async rate => (await Speech.sayZh(w.zh, rate)) && Speech.wait(250);
  // 快速拼出每個字母（播到哪個字母就亮哪個）
  const spell = async rate => {
    for (const chunk of spellChunks(w.w)) {
      for (const i of chunk) {
        chars.forEach(c => c.classList.remove('on'));
        const el = root.querySelector(`.ch[data-i="${i}"]`);
        if (el) el.classList.add('on');
        if (!await Speech.letter(w.w[i], rate)) return false;
      }
      if (!await Speech.wait(S().chunk ? 80 : 20)) return false;
    }
    chars.forEach(c => c.classList.remove('on'));
    return Speech.wait(300);
  };
  const lr = S().letterRate * (review ? 1 : 1.5);   // 字母音檔本身就很短（Zira）；練習再快 1.5 倍
  // 練習：英文(慢)→中文、英文→中文、英文→拼字→拼字；複習：英文→中文→拼字 ×2
  const rounds = review
    ? [[() => en(1), () => zh(1.5), () => spell(lr)], [() => en(1), () => zh(1.5), () => spell(lr)]]
    : [[() => en(0.8), () => zh(1.5)], [() => en(0.8), () => zh(1.5)], [() => en(0.8), () => spell(lr), () => spell(lr)]];
  for (let k = 0; k < rounds.length; k++) {
    setDot(k, 'on');
    for (const step of rounds[k]) if (!await step()) return false;
    setDot(k, 'done');
    if (!await Speech.wait(400)) return false;
  }
  return true;
}

/* ---------------- 畫面框架 ---------------- */
const app = $('#app');
let session = null;
let keyHandler = null;

function setKeys(fn) { keyHandler = fn; }
document.addEventListener('keydown', e => { if (keyHandler) keyHandler(e); });

function toast(msg, ms = 2200) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms);
}
function screen(html, { crumb = '', home = true, top = false } = {}) {
  Speech.stop();
  setKeys(null);
  app.onclick = null;
  app.innerHTML = html;
  $('#crumb').textContent = crumb;
  // 單字王首頁：左上角改成「← 開始畫面」（回到有 CNN、發音練習的那一頁）
  const hb = $('#homeBtn');
  if (top) { hb.textContent = '← 返回'; hb.dataset.top = '1'; }
  else if (hb.dataset.top) { hb.textContent = '← 首頁'; delete hb.dataset.top; }
  hb.hidden = !(home || top);
  window.scrollTo(0, 0);
  Game.dock();
}
$('#homeBtn').onclick = () => {
  if ($('#homeBtn').dataset.top) { showStart(); return; }
  if (session && !session.finished && !confirm('要離開嗎？這一回合還沒完成，進度不會記錄。')) return;
  session = null;
  showHome();
};

/* ---------------- 首頁 ---------------- */
// 課本／CNN 模式：首頁最上面的「目前課次＋選擇年級和課次」大按鈕
function pickBar(m) {
  const cur = (S().lessons || {})[m];
  let label = '';
  if (cur) {
    const [b, n] = cur.split('-').map(Number);
    const book = (TEXTBOOKS[m].books || []).find(x => x.b === b), les = lessonOf(m, b, n);
    if (les) label = m === 'C' || isExam(m) ? les.title : `${book.name} ${les.title}`;
  }
  const what = m === 'C' ? '選擇影片' : isExam(m) ? '選擇範圍' : '選擇年級和課次';
  return `<button class="pickbar ${label ? '' : 'empty'}" id="goPick">
    <span class="pb-cur">${label ? `📚 目前：<b>${esc(label)}</b>` : `📚 還沒選${m === 'C' ? '影片' : isExam(m) ? '範圍' : '學校上到哪一課'}`}</span>
    <span class="pb-go">${what} ›</span></button>`;
}
function showHome() {
  if (window.WS_PLAY && window.RET_BACK) return RET_BACK();   // SPB1_20261227 單字術的遊戲頁沒有舊的單字首頁：回單字術
  const m0 = mode();
  // 字數統計：CNN 分頁只算 CNN 的字，其他分頁不算 CNN 的字
  const inScope = id => scopeOf(+id) === modeScope(m0);
  const words = Object.fromEntries(Object.entries(Store.data.words).filter(([id]) => inScope(id)));
  const learned = Object.keys(words).length;
  const mastered = Object.values(words).filter(r => r.b >= MASTER_BOX).length;
  const due = dueIds().length;
  const TOTAL = scopeWords(m0).length;
  const g = nextGroup();
  const day = Store.data.days[today()] || { learn: 0, review: 0 };
  const gi = g !== null ? groupInfo(g) : null;
  const gw = gi ? gi.ids.map(id => BY_ID.get(id)) : [];
  const ptNew = gi ? gi.ids.filter(id => !Store.data.words[id]).length : 0;   // OWP1_20270102 還沒學過的字才有點
  const m = mode();
  const tabs = [['M', '會考 2000 字'], ...Object.keys(TEXTBOOKS).map(k => [k, k === 'C' ? 'CNN' : isExam(k) ? TEXTBOOKS[k].name : '課本（' + TEXTBOOKS[k].name + '）'])];
  screen(`
  <div class="stack">
    ${Game.homeHtml()}
    <div class="modes">${tabs.map(([k, label]) => `<button class="mode ${k === m ? 'on' : ''}" data-m="${k}">${label}</button>`).join('')}</div>
    ${m === 'M' ? '' : pickBar(m)}
    <button class="action learn-main" id="goLearn" ${gi ? '' : 'disabled'}>
      <h3>▶ ${learned ? '繼續學習' : '開始學習'}${gi ? `：${esc(gi.title)}` : ''}</h3>
      <p>${gi ? esc(gw.map(w => w.w).slice(0, 5).join('、')) + ` …（${gw.length} 字）` : '這個範圍都學完了！'}</p>${ptNew ? `<p><b>📝 學完 +${ptNew} 修練點</b></p>` : ''}
    </button>
    <button class="action ${due ? 'hot' : ''}" id="goReview" ${due ? '' : 'disabled'}>
      <h3>🔁 複習 ${due ? `（${Math.min(due, REVIEW_BATCH)} 字）` : ''}</h3>
      <p>${due ? `看閃卡、選中文、母音填空。今天還有 ${due} 個字到期。` : '今天沒有要複習的字，太棒了！'}</p>${due ? `<p><b>📝 複習完 +${Math.min(due, REVIEW_BATCH)} 修練點</b></p>` : ''}
    </button>
    <div class="stats">
      <div class="stat"><b>${learned}</b><span>已學過 / 共 ${TOTAL} 字</span><div class="bar"><i style="width:${(learned / TOTAL * 100).toFixed(1)}%"></i></div></div>
      <div class="stat"><b>${mastered}</b><span>已熟練（拼得出來，而且記得住）</span><div class="bar"><i style="width:${(mastered / TOTAL * 100).toFixed(1)}%"></i></div></div>
      <div class="stat"><b>${due}</b><span>今天要複習的字</span></div>
    </div>
    <div class="row">
      ${m === 'M' ? '<button class="btn ghost" id="goGroups">📚 選擇組別</button>' : ''}
      <button class="btn ghost" id="goList">🔍 單字表</button>
      <button class="btn ghost" id="goSettings">⚙️ 設定</button>
      <span class="muted small" style="margin-left:auto">今天：新學 ${day.learn} 字、複習 ${day.review} 字</span>
    </div>
    <p class="muted small">建議每天約 15 分鐘：先把「複習」做完，再學 1～2 組新單字。不用趕，拼得出來才算真的學會。</p>
    <div id="offline" class="offline"></div>
    ${installHint()}
  </div>`, { crumb: '', home: false, top: true });
  Offline.paint();
  Game.bindHome(showHome); Game.hud();
  $('#goReview').onclick = () => startReview();
  $('#goLearn').onclick = () => startLearn(g);
  if ($('#goGroups')) $('#goGroups').onclick = showGroups;
  if ($('#goPick')) $('#goPick').onclick = showLessons;
  $('#goList').onclick = showList;
  $('#goSettings').onclick = showSettings;
  $$('.mode').forEach(b => (b.onclick = () => { S().mode = b.dataset.m; Store.save(); showHome(); }));
}

/* 課本模式：選冊、選課 */
function showLessons() {
  const m = mode(), tb = TEXTBOOKS[m];
  const html = tb.books.map(book => `<div class="card" style="padding:18px 22px">
      <h3 style="margin:0 0 10px">${esc(book.name)}</h3>
      <div class="grid-groups">${book.lessons.map(les => {
        const p = lessonProgress(les);
        const done = lessonGroupKeys(m, book.b, les).every(k => Store.data.groups[k]);
        const cur = (S().lessons || {})[m] === `${book.b}-${les.n}`;
        return `<button class="grp ${done ? 'done' : ''} ${cur ? 'next' : ''}" data-b="${book.b}" data-n="${les.n}"><b>${esc(les.title)} ${done ? '✓' : ''}</b>${p.total} 字・已學 ${p.learned}</button>`;
      }).join('')}</div></div>`).join('');
  const head = isExam(m) ? `<h2>${esc(tb.name)}單字：選擇範圍</h2><p class="muted small">${esc(tb.name)}試用包：每 ${EXAM_PER} 個字一個範圍，每 10 個字一組，練法跟會考一樣。選一個範圍，之後「學新單字」就從這裡開始，學完自動接下一個。發音第一次播要有網路，播過的會存起來。</p>`
    : m === 'C' ? '<h2>CNN 影片單字：選擇影片</h2><p class="muted small">每部影片收集的字放在一起。選一部影片，之後「學新單字」就從這裡開始，學完自動接下一部。</p>'
    : `<h2>課本（${esc(tb.name)}）：選擇年級和課次</h2><p class="muted small">本站與各出版社無關，版本只用來對照課次。選學校現在上到的那一課，之後「學新單字」就會從這一課開始，學完自動接下一課。</p>`;
  screen(`<div class="stack">${head}${m === 'C' || isExam(m) ? html.replace(/<h3[^>]*>[^<]*<\/h3>/, '') : html}</div>`, { crumb: tbLabel(m) });
  $$('.grp').forEach(b => (b.onclick = () => showLesson(m, +b.dataset.b, +b.dataset.n)));
  const cur = $('.grp.next'); if (cur) cur.scrollIntoView({ block: 'center' });
}
/* 字訣少年 故事影片（YouTube 嵌入，點了才載入；2026-12-19）
   以後每課加一行：'課本-冊-課': 'YouTube 影片 ID' */
//   兩個鍵：舊課本畫面用 '課本-冊-課'（K-1-1），單字庫畫面用 '字庫|課名'（jhk|七上 第 1 課）
const STORY_VIDS = [
  { keys: ['K-1-1', 'jhk|七上 第 1 課'], id: '7Wwz1m5un0w', title: '字訣少年・第1課 故事影片', sub: '最弱的新生｜全文英文朗讀＋逐字字幕＋單字卡（6 分鐘）' },
];
const storyVidOf = k => STORY_VIDS.find(v => v.keys.includes(k));
function storyVidHtml(k) {
  const v = storyVidOf(k);
  if (!v) return '';
  return `<style>
    .zj-card{padding:14px 16px}.zj-card h3{margin:0 0 4px}.zj-card .zj-sub{margin:0 0 10px}
    .zj-box{position:relative;width:100%;max-width:720px;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#000}
    .zj-box button{all:unset;cursor:pointer;position:absolute;inset:0;display:block}
    .zj-box img{width:100%;height:100%;object-fit:cover;display:block}
    .zj-play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:72px;height:50px;border-radius:14px;background:rgba(220,0,0,.9);display:flex;align-items:center;justify-content:center}
    .zj-play:after{content:'';border-style:solid;border-width:11px 0 11px 19px;border-color:transparent transparent transparent #fff;margin-left:4px}
    .zj-box iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
    .zj-yt{display:inline-block;margin-top:8px}
  </style>
  <div class="card zj-card" id="zjCard">
    <h3>📖 ${esc(v.title)}</h3>
    <p class="muted small zj-sub">${esc(v.sub)}。先看故事，再來學這課的單字。</p>
    <div class="zj-box" id="zjBox"><button type="button" id="zjPlay" aria-label="播放 ${esc(v.title)}"><img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="" loading="lazy"><span class="zj-play"></span></button></div>
    <a class="zj-yt muted small" href="https://youtu.be/${v.id}" target="_blank" rel="noopener">在 YouTube 開啟 ↗</a>
  </div>`;
}
function bindStoryVid(k) {
  const v = storyVidOf(k), p = document.getElementById('zjPlay');
  if (!v || !p) return;
  p.onclick = () => {
    if (window.Speech && Speech.stop) Speech.stop();
    document.getElementById('zjBox').innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0&playsinline=1" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  };
}
function showLesson(m, b, n) {
  const tb = TEXTBOOKS[m], book = tb.books.find(x => x.b === b), les = lessonOf(m, b, n);
  S().lessons = { ...(S().lessons || {}), [m]: `${b}-${n}` }; Store.save();
  const keys = lessonGroupKeys(m, b, les);
  const groupsHtml = keys.map((k, i) => {
    const ws = groupInfo(k).ids.map(id => BY_ID.get(id));
    return `<button class="grp ${Store.data.groups[k] ? 'done' : ''}" data-k="${k}"><b>第 ${i + 1} 組 ${Store.data.groups[k] ? '✓' : ''}</b>${esc(ws.map(w => w.w).join('、'))}</button>`;
  }).join('');
  const st = { new: '未學', learn: '學習中', master: '已熟練' };
  screen(`<div class="stack">
    ${m === 'C' ? `<div class="cnn-head">
      <div class="cnn-title">📺 ${esc(les.title)}</div>
      <div class="row"><button class="btn ghost" id="back">← 其他影片</button>${les.url ? '<button class="btn yt" id="yt">▶ YouTube 原片</button>' : ''}</div>
    </div>` : `<div class="row"><h2 style="margin:0">${isExam(m) ? esc(tb.name) : `${esc(tb.name)} ${esc(book.name)}`} ${esc(les.title)}</h2><button class="btn ghost" id="back" style="margin-left:auto">← 其他課次</button></div>`}
    ${storyVidHtml(`${m}-${b}-${n}`)}
    <p class="muted small">已設為目前進度。這一課共 ${les.ids.length} 個字，分成 ${keys.length} 組；點一組開始學。</p>
    <div class="grid-groups" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">${groupsHtml}</div>
    <div class="card" style="padding:0"><table class="words"><tbody id="lw">${les.ids.map(id => { const w = BY_ID.get(id), s2 = wordStatus(id); return `<tr data-id="${id}" style="cursor:pointer"><td class="wcell"><b>${esc(w.w)}</b> 🔊${w.kk ? `<div class="kk-inline kk-under">${esc(kkS(w.w, w.kk))}</div>` : ''}</td><td class="muted pos-cell">${esc(w.pos)}</td><td class="zh-cell">${esc(w.zh)}</td><td><span class="st ${s2}">${st[s2]}</span></td></tr>`; }).join('')}</tbody></table></div>
  </div>`, { crumb: tbLabel(m) });
  $('#back').onclick = showLessons;
  bindStoryVid(`${m}-${b}-${n}`);
  // 看原片：先確認，避免不小心按到；用新視窗開，看完關掉就回到單字王
  if ($('#yt')) $('#yt').onclick = () => {
    if (!confirm('要離開單字王，去 YouTube 看這部原片嗎？\n\n看完後：關掉 YouTube 的頁面，或從左上角切回「單字王」，就會回到這裡。')) return;
    Speech.stop();
    window.open(les.url, '_blank', 'noopener');
  };
  $$('.grp').forEach(x => (x.onclick = () => startLearn(x.dataset.k)));
  $('#lw').onclick = e => { const tr = e.target.closest('tr'); if (tr) { Speech.stop(); Speech.word(BY_ID.get(+tr.dataset.id)); } };
}

function showGroups() {
  const ng = nextGroup();
  let html = '';
  for (let g = 0; g < GROUPS; g++) {
    const ws = groupWords(g);
    const cls = Store.data.groups[g] ? 'done' : String(g) === ng ? 'next' : '';
    html += `<button class="grp ${cls}" data-g="${g}"><b>第 ${g + 1} 組 ${Store.data.groups[g] ? '✓' : ''}</b>${esc(ws[0].w)} ～ ${esc(ws[ws.length - 1].w)}</button>`;
  }
  screen(`<div class="stack"><h2>選擇組別</h2><p class="muted small">綠色是學過的組別，也可以點進去重新學一次。</p><div class="grid-groups">${html}</div></div>`, { crumb: '選擇組別' });
  $$('.grp').forEach(b => (b.onclick = () => startLearn(+b.dataset.g)));
  const nx = $('.grp.next'); if (nx) nx.scrollIntoView({ block: 'center' });
}

function showList() {
  screen(`<div class="stack">
    <div class="row"><h2 style="margin:0">單字表</h2>
      <input type="search" id="q" placeholder="搜尋英文或中文" style="margin-left:auto;width:260px">
      <select id="f"><option value="">全部</option><option value="new">未學</option><option value="learn">學習中</option><option value="master">已熟練</option></select></div>
    <div class="card" style="padding:0;max-height:calc(100vh - 210px);overflow:auto"><table class="words"><thead><tr><th>#</th><th>單字</th><th>KK 音標</th><th>詞性</th><th>中文</th><th>狀態</th></tr></thead><tbody id="tb"></tbody></table></div>
  </div>`, { crumb: '單字表' });
  const label = { new: '未學', learn: '學習中', master: '已熟練' };
  const render = () => {
    const q = $('#q').value.trim().toLowerCase(), f = $('#f').value;
    const rows = scopeWords(mode()).filter(w => (!q || w.w.toLowerCase().includes(q) || w.zh.includes(q)) && (!f || wordStatus(w.id) === f));
    $('#tb').innerHTML = rows.map(w => { const st = wordStatus(w.id); return `<tr data-id="${w.id}" style="cursor:pointer"><td class="muted">${w.id}</td><td><b>${esc(w.w)}</b> 🔊</td><td class="kk-inline">${w.kk ? esc(kkS(w.w, w.kk)) : ''}</td><td class="muted">${esc(w.pos)}</td><td>${esc(w.zh)}</td><td><span class="st ${st}">${label[st]}</span></td></tr>`; }).join('');
  };
  $('#q').oninput = render; $('#f').onchange = render;
  $('#tb').onclick = e => { const tr = e.target.closest('tr'); if (tr) { Speech.stop(); Speech.word(BY_ID.get(+tr.dataset.id)); } };
  render();
}

function showSettings() {
  const s = S();
  const opts = Speech.voices.map(v => `<option value="${esc(v.name)}" ${!Speech.useAI() && Speech.voice && v.name === Speech.voice.name ? 'selected' : ''}>系統語音：${esc(v.name)}${v.localService ? '' : '（需要網路）'}</option>`).join('');
  screen(`<div class="card">
    <h2 style="margin-top:0">設定</h2>
    ${Game.settingsHtml()}
    <div class="setting"><label>英文語音</label><div class="row"><select id="voice"><option value="ai" ${Speech.useAI() ? 'selected' : ''}>AI 語音（內建，推薦）</option>${opts}</select><button class="btn" id="tv">試聽</button></div></div>
    <div class="setting"><label>單字速度</label><div class="row"><input type="range" id="rate" min="0.6" max="1.4" step="0.05" value="${s.speed}"><span id="rateV">${s.speed}</span></div></div>
    <div class="setting"><label>拼字母速度</label><div class="row"><input type="range" id="lrate" min="0.8" max="2" step="0.1" value="${s.letterRate}"><span id="lrateV">${s.letterRate}</span><button class="btn" id="tl">試聽</button></div></div>
    <div class="setting"><label>中文語音</label><div class="row"><button class="btn" id="tz">試聽中文</button></div></div>
    <div class="setting"><label>長單字分段拼</label><label class="row"><input type="checkbox" id="chunk" ${s.chunk ? 'checked' : ''}> 7 個字母以上的字，依音節分段拼讀（例：<b>${esc(syllabify('basketball').join(' · '))}</b>）</label></div>
    ${window.Sync ? Sync.settingsHtml() : ''}
    <div class="setting"><label>學習紀錄</label><div class="row"><span class="muted small">${window.Sync && Sync.on ? '已開啟雲端同步，換裝置時登入同一個代號就好。也可以「備份」成檔案留著。' : '存在這台裝置裡。換手機或平板前，先「備份」，到新裝置再「還原」（或開啟上面的雲端同步）。'}</span></div></div>
    <div class="setting"><label></label><div class="row"><button class="btn" id="exp">⬇️ 備份進度</button><button class="btn" id="imp">⬆️ 還原進度</button><input type="file" id="impf" accept=".json,application/json" hidden><button class="btn danger" id="reset" style="margin-left:auto">清除全部進度</button></div></div>
    <p class="muted small">沒有聲音時：檢查音量，以及 iPhone 側邊的靜音開關。中文意思是預錄好的語音（自己改過的中文才會用手機內建的中文語音唸）。</p>
  </div>`, { crumb: '設定' });
  $('#exp').onclick = () => {
    Store.save(true);
    const d = new Date(), name = `單字王進度_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
    const file = new File([JSON.stringify(Store.data)], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: '單字王進度' }).catch(() => {});
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
  };
  if (window.Sync) Sync.bindSettings(showSettings);
  $('#imp').onclick = () => $('#impf').click();
  $('#impf').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const raw = JSON.parse(await f.text());
      if (!raw || !raw.v || !raw.words) throw new Error('格式不對');
      if (!confirm(`要用這個備份取代目前的進度嗎？（備份裡學過 ${Object.keys(raw.words).length} 個字）`)) return;
      Store.data = Store.merge(raw); Store.data.rid = Date.now(); Store.save(true); Speech.pick(); applyZh();
      toast('已還原進度'); showHome();
    } catch (err) { toast('這個檔案不能還原：' + err.message); }
  };
  Game.bindSettings(showSettings);
  $('#voice').onchange = e => { s.voice = e.target.value; Speech.pick(); Store.save(); };
  $('#rate').oninput = e => { s.speed = +e.target.value; $('#rateV').textContent = s.speed; Store.save(); };
  $('#lrate').oninput = e => { s.letterRate = +e.target.value; $('#lrateV').textContent = s.letterRate; Store.save(); };
  $('#tz').onclick = () => { Speech.stop(); Speech.sayZh('美麗的；漂亮的'); };
  $('#chunk').onchange = e => { s.chunk = e.target.checked; Store.save(); };
  $('#tv').onclick = () => { Speech.stop(); Speech.word(WORDS.find(x => x.w === 'beautiful') || WORDS[0]); };
  $('#tl').onclick = async () => { Speech.stop(); for (const c of 'apple') if (!await Speech.letter(c)) break; };
  $('#reset').onclick = () => {
    if (!confirm('確定要清除全部學習進度嗎？')) return;
    if (!confirm('再確認一次：清除後無法復原。')) return;
    const keep = Store.data.settings;
    Store.data = DEFAULT_DATA(); Store.data.settings = keep; Store.data.rid = Date.now(); Store.save(true); applyZh();
    toast('已清除進度'); showHome();
  };
}

/* ---------------- 學習流程 ---------------- */
// 每一個「關卡」：flash 閃卡、zh 英選中、listen 聽音選字、spell 拼字
const STEP_NAMES = { flash: '① 閃卡', listen: '② 聽音選單字', zh: '③ 看英文選中文', fill: '④ 母音填空', cons: '⑤ 子音填空', spell: '⑥ 聽寫拼字', retry: '⑦ 錯題再練' };
const REVIEW_STEPS = { flash: '① 閃卡', zh: '② 看英文選中文', fill: '③ 母音填空' };

function startLearn(key) {
  const info = groupInfo(key);
  const ids = info.ids;
  session = {
    kind: 'learn', group: info.key, title: info.title, ids,
    phases: ['flash', 'listen', 'zh', 'fill', 'cons'],   // ①～⑤ 必做；⑥ 拼字、⑦ 錯題是完成後可選的「繼續熟練」
    pi: 0, queue: [], qi: 0,
    mistakes: new Map(), // id -> Set(錯過的題型)
    spellClean: new Map(), // id -> 第一次拼字是否全對
    retryRounds: 0, finished: false,
    known: [],             // 開始前勾掉的「已經會了」的字
  };
  showPick();
}

// 已經會的字：不用跑六步驟，但一樣排進記憶曲線，明天用「聽寫拼字」抽考，答不出來就會回到學習中
function markKnown(ids) {
  const t = today(), words = Store.data.words, day = Store.day();
  for (const id of ids) {
    if (!words[id]) { words[id] = { b: 1, d: t + 1, n: 0, e: 0 }; day.learn++; }
  }
}

/* 開始前快速篩選：把已經很熟的字點掉，只練剩下的 */
function showPick() {
  const all = session.ids.slice();
  const known = new Set();
  const label = { new: '', learn: '學習中', master: '已熟練' };
  const render = () => {
    const left = all.length - known.size;
    $('#pk').innerHTML = all.map(id => {
      const w = BY_ID.get(id), k = known.has(id), st = wordStatus(id);
      return `<button class="pick ${k ? 'known' : ''}" data-id="${id}">
        <span class="pk-mark">${k ? '✕' : ''}</span>
        <span class="pk-w"><b>${esc(w.w)}</b>${w.kk ? ` <span class="kk-inline">${esc(kkS(w.w, w.kk))}</span>` : ''}<br><span class="muted">${esc(w.zh)}</span></span>
        ${st !== 'new' ? `<span class="st ${st}">${label[st]}</span>` : ''}
      </button>`;
    }).join('');
    $('#pkGo').textContent = left ? `開始練習這 ${left} 個字 →` : '全部都會了，下一組 →';
    $('#pkInfo').textContent = known.size ? `已打 ✕ ${known.size} 個會的字` : '';
  };
  screen(`${stepsBar(true)}
  <div class="card">
    <h3 style="margin:0 0 4px">先看看這 ${all.length} 個字</h3>
    <p class="muted small" style="margin:0 0 10px">很熟的字點一下打 ✕（變灰色），只練有顏色的字。打 ✕ 的字明天會抽考拼字。</p>
    <div class="picks" id="pk"></div>
    <div class="row pk-go" style="justify-content:space-between;margin-top:12px">
      <span class="muted small" id="pkInfo"></span>
      <button class="btn primary" id="pkGo"></button>
    </div>
  </div>`, { crumb: crumb() });
  render();
  $('#pk').onclick = e => {
    const b = e.target.closest('.pick'); if (!b) return;
    const id = +b.dataset.id;
    if (known.has(id)) known.delete(id); else { known.add(id); }
    Speech.stop(); Speech.word(BY_ID.get(id));
    render();
  };
  $('#pkGo').onclick = () => {
    Speech.stop();
    const rest = all.filter(id => !known.has(id));
    session.known = [...known];
    if (!rest.length) {
      // 全部都會：直接算通過，換下一組
      markKnown(session.known);
      Store.data.groups[session.group] = { d: today() };
      Store.save(true);
      const nx = neighborGroup(session.group, 1);
      toast('這組全部都會，太棒了！直接跳下一組', 2000);
      session = null;
      if (nx !== null) {
        if (!/^\d+$/.test(nx)) { const [pub, bk, n] = nx.split('-'); S().lessons = { ...(S().lessons || {}), [pub]: `${bk}-${n}` }; Store.save(); }
        startLearn(nx);
      } else showHome();
      return;
    }
    session.ids = rest;
    enterPhase();
  };
  setKeys(e => { if (e.key === 'Enter') $('#pkGo').click(); });
}

// 複習前先列出到期的字：太簡單的打 ✕，直接算熟練（之後很久才會再出現）
function startReview() {
  const all = dueIds();
  if (!all.length) return showHome();
  const easy = new Set();
  const render = () => {
    const left = all.filter(id => !easy.has(id));
    $('#pk').innerHTML = all.map(id => {
      const w = BY_ID.get(id), k = easy.has(id);
      return `<button class="pick ${k ? 'known' : ''}" data-id="${id}">
        <span class="pk-mark">${k ? '✕' : ''}</span>
        <span class="pk-w"><b>${esc(w.w)}</b>${w.kk ? ` <span class="kk-inline">${esc(kkS(w.w, w.kk))}</span>` : ''}<br><span class="muted">${esc(w.zh)}</span></span>
      </button>`;
    }).join('');
    $('#pkGo').textContent = left.length ? `開始複習 ${Math.min(left.length, REVIEW_BATCH)} 個字 →` : '全部都很熟，完成 ✓';
    $('#pkInfo').textContent = easy.size ? `已打 ✕ ${easy.size} 個太簡單的字` : '';
  };
  screen(`<div class="card">
    <h3 style="margin:0 0 4px">今天要複習的 ${all.length} 個字</h3>
    <p class="muted small" style="margin:0 0 10px">太簡單、不用再複習的字點一下打 ✕（變灰色），就算已熟練，很久以後才會再出現。${all.length > REVIEW_BATCH ? `一次複習 ${REVIEW_BATCH} 個字，剩下的下一輪再複習。` : ''}</p>
    <div class="row pk-go pk-top" style="justify-content:space-between;margin:0 0 12px">
      <span class="muted small" id="pkInfo"></span>
      <button class="btn primary" id="pkGo"></button>
    </div>
    <div class="picks" id="pk"></div>
  </div>`, { crumb: '複習' });
  render();
  $('#pk').onclick = e => {
    const b = e.target.closest('.pick'); if (!b) return;
    const id = +b.dataset.id;
    if (easy.has(id)) easy.delete(id); else easy.add(id);
    Speech.stop(); Speech.word(BY_ID.get(id));
    render();
  };
  $('#pkGo').onclick = () => {
    Speech.stop();
    if (easy.size) {
      const t = today(), top = INTERVALS.length - 1;
      for (const id of easy) { const r = Store.data.words[id]; if (r) { r.b = top; r.d = t + INTERVALS[top]; } }
      Store.save(true);
    }
    const ids = all.filter(id => !easy.has(id)).slice(0, REVIEW_BATCH);
    if (!ids.length) { toast(`${easy.size} 個字都算熟練了！`, 2000); return showHome(); }
    runReview(ids);
  };
  setKeys(e => { if (e.key === 'Enter') $('#pkGo').click(); });
}
function runReview(ids) {
  session = {
    kind: 'review', ids,
    phases: ['flash', 'zh', 'fill'],   // 複習：閃卡 → 選中文 → 母音填空（不拼字）
    pi: 0, queue: [], qi: 0,
    mistakes: new Map(), spellClean: new Map(), retryRounds: 0, finished: false,
  };
  enterPhase();
}

// 「① 閃卡」→ 編號和名稱分開；手機上只有目前這一步顯示名稱，其他只顯示編號，省空間
const stepLabel = t => { const i = t.indexOf(' '); return `<span class="sn">${t.slice(0, i)}</span><span class="sl">${t.slice(i)}</span>`; };
function stepsBar(navOnly) {
  const names = session.kind === 'review' ? REVIEW_STEPS : STEP_NAMES;
  let nav = '';
  if (session.kind === 'learn') {
    const prev = neighborGroup(session.group, -1), next = neighborGroup(session.group, 1);
    nav = `<div class="gnav"><button class="btn ghost" data-go="${prev ?? ''}" ${prev === null ? 'disabled' : ''}>◀ 上一組</button><b>${esc(groupInfo(session.group).short)}</b><button class="btn ghost" data-go="${next ?? ''}" ${next === null ? 'disabled' : ''}>下一組 ▶</button></div>`;
  }
  if (navOnly) return nav;
  return `${nav}<div class="steps">${session.phases.map((p, i) => `<button class="${i < session.pi ? 'done' : i === session.pi ? 'on' : ''}" data-pi="${i}" title="${names[p]}">${stepLabel(names[p])}</button>`).join('')}</div>`;
}
// 上方關卡列可以點：直接跳到那一關（例如閃卡看完想直接拼字）
document.addEventListener('click', e => {
  const b = e.target.closest('.steps button');
  if (!b || !session || session.finished) return;
  const i = +b.dataset.pi;
  if (i === session.pi) return;
  e.stopPropagation();
  const p = session.phases[i];
  if ((p === 'retry' || p === 'reflash') && !session.mistakes.size) { toast('目前沒有錯題，不用再練！'); return; }
  Speech.stop();
  session.pi = i;
  enterPhase();
}, true);
// 上一組／下一組：直接換一組開始（目前這組沒做完就不記錄，不會算學會）
document.addEventListener('click', e => {
  const b = e.target.closest('.gnav button');
  if (!b || b.disabled || !session || session.kind !== 'learn') return;
  e.stopPropagation();
  const k = b.dataset.go;
  if (!k) return;
  if (!/^\d+$/.test(k)) { const [pub, bk, n] = k.split('-'); S().lessons = { ...(S().lessons || {}), [pub]: `${bk}-${n}` }; Store.save(); }
  Speech.stop();
  startLearn(k);
  toast(`換到${groupInfo(k).short}`, 1500);
}, true);
function crumb() {
  if (session.kind === 'fixup') return `${session.title}・繼續熟練`;
  return session.kind === 'learn' ? `${session.title}・新單字` : '複習';
}
function addMistake(id, type) {
  if (!session.mistakes.has(id)) session.mistakes.set(id, new Set());
  session.mistakes.get(id).add(type);
}

function enterPhase() {
  const p = session.phases[session.pi];
  if (!p) return finishSession();
  session.qi = 0;
  const ids = shuffle(session.ids);
  if (p === 'flash') session.queue = session.ids.map(id => ({ id, type: 'flash' }));
  else if (p === 'zh' || p === 'listen' || p === 'fill' || p === 'cons' || p === 'spell') session.queue = ids.map(id => ({ id, type: p }));
  else if (p === 'reflash') session.queue = [...session.mistakes.keys()].map(id => ({ id, type: 'flash' }));
  else if (p === 'retry') {
    const q = [];
    for (const [id, types] of session.mistakes) {
      // 錯過的題型都再做一次；拼字放最後
      for (const t of ['listen', 'zh', 'fill', 'cons', 'spell']) if (types.has(t)) q.push({ id, type: t });
    }
    const ord = t => ({ zh: 0.5, fill: 1, cons: 2, spell: 3 }[t] || 0);
    session.queue = shuffle(q).sort((a, b) => ord(a.type) - ord(b.type));
    session.retryMiss = new Map();
  }
  if (!session.queue.length) { session.pi++; return enterPhase(); }
  showItem();
}

function nextItem() {
  session.qi++;
  if (session.qi >= session.queue.length) {
    const p = session.phases[session.pi];
    // 再練關卡：又錯的字重新排到後面（最多再來 2 輪）
    if (p === 'retry' && session.retryMiss && session.retryMiss.size && session.retryRounds < 2) {
      session.retryRounds++;
      session.queue = shuffle([...session.retryMiss.values()]);
      session.retryMiss = new Map();
      session.qi = 0;
      toast('還有幾題要再練一次，加油！');
      return showItem();
    }
    session.pi++;
    return enterPhase();
  }
  showItem();
}

function showItem() {
  const item = session.queue[session.qi];
  const w = BY_ID.get(item.id);
  if (item.type === 'flash') showFlash(w);
  else if (item.type === 'zh') showChoice(w, 'zh');
  else if (item.type === 'listen') showChoice(w, 'listen');
  else if (item.type === 'fill') showSpell(w, 'fill');
  else if (item.type === 'cons') showSpell(w, 'cons');
  else showSpell(w);
}
const kkS = (w, k) => (window.kkShow ? window.kkShow(w, k) : (k ? '[' + k + ']' : ''));   // 兩種念法：[A] / [B]（words.js 的 KK_ALT）
const kkHtml = w => (w.kk ? `<div class="kk">${esc(kkS(w.w, w.kk))}</div>` : '');
// CNN 例句（影片原句＋中文翻譯），單字本身標粗體；只在看得到答案的時候顯示
function exHtml(w) {
  if (!w.ex) return '';
  const f = (w.form || w.w).replace(/[^a-z]/gi, '');
  const en = f ? esc(w.ex).replace(new RegExp(`\\b(${f})\\b`, 'i'), '<b>$1</b>') : esc(w.ex);
  return `<div class="ex"><div class="ex-en">${en}</div>${w.exzh ? `<div class="ex-zh">${esc(w.exzh)}</div>` : ''}</div>`;
}
// 一直重複唸單字直到答題（被 Speech.stop 中斷就停）；slowAfterFirst：第二次起用 0.8 倍速
async function loopWord(w, slowAfterFirst) {
  Speech.stop();
  for (let k = 0; k < 10; k++) {
    if (!await Speech.word(w, slowAfterFirst && k > 0 ? 0.8 : 1)) return;
    if (!await Speech.wait(900)) return;
  }
}
const counter = () => `<div class="counter">${session.qi + 1} / ${session.queue.length}</div>`;

/* 閃卡 */
/* 自己改中文意思：存在 Store.data.zh（id -> 中文），只存在這台裝置；備份進度時會一起帶走。
   改的是字本身，所以之後每一步、複習、選擇題選項、單字表都會用新的中文 */
function applyZh() {
  for (const w of WORDS) {
    if (w._zh0 === undefined) w._zh0 = w.zh;
    const v = (Store.data.zh || {})[w.id];
    w.zh = v || w._zh0;
  }
}
function editZh(w) {
  Speech.stop();
  const v = prompt(`修改「${w.w}」的中文意思
（全部刪掉再按確定 = 恢復原本的中文）`, w.zh);
  if (v === null) { showItem(); return; }
  const t = v.trim();
  Store.data.zh = Store.data.zh || {};
  if (!t || t === w._zh0) delete Store.data.zh[w.id]; else Store.data.zh[w.id] = t;
  applyZh(); Store.save(true);
  toast(t && t !== w._zh0 ? '已修改中文（只存在這台裝置）' : '已恢復原本的中文');
  showItem();
}
function showFlash(w) {
  screen(`${stepsBar()}${counter()}
  <div class="card center" id="fc">
    <div class="word">${wordHtml(w.w, true)}</div>
    ${kkHtml(w)}
    <span class="pos">${esc(w.pos)}</span>
    <div class="zh">${esc(w.zh)}<button class="zh-edit" id="zhEdit" title="修改中文意思" aria-label="修改中文意思">✏️</button></div>
    <div class="dots"><i></i><i></i>${session && session.kind === 'review' ? '' : '<i></i>'}</div>
    <div class="row flash-btns" style="justify-content:center;margin-top:26px">
      <button class="btn ghost" id="prev" ${session.qi === 0 ? 'disabled' : ''}>← 上一個</button>
      <button class="btn" id="again">⏸ 暫停</button>
      <button class="btn primary" id="next">下一個 →</button>
    </div>
    ${exHtml(w)}
    <p class="muted small flash-tip" style="margin-top:14px">${session && session.kind === 'review' ? '英文、中文、再快速拼出字母，共兩次。' : '英文、中文念兩次，最後英文再拼兩次字母。'}可以跟著唸！</p>
  </div>`, { crumb: crumb() });
  const fc = $('#fc');
  // 四次念完自動跳下一個字
  // 中間的按鈕：播放中是「⏸ 暫停」（停止唸、不會自動跳下一個），暫停後變「▶ 繼續」（從頭再唸一輪）
  let playing = false;
  const btn = () => { $('#again').textContent = playing ? '⏸ 暫停' : '▶ 繼續'; $('#again').classList.toggle('primary-soft', !playing); };
  const play = () => {
    playing = true; btn();
    const me = playFlash(w, fc).then(ok => ok && Speech.wait(500)).then(ok => { if (ok) nextItem(); });
    return me;
  };
  const pause = () => { Speech.stop(); playing = false; btn(); };
  $('#again').onclick = () => (playing ? pause() : play());
  $('#next').onclick = () => nextItem();
  $('#zhEdit').onclick = () => editZh(w);
  // 回上一個字（閃卡才有）
  const prev = () => { if (session.qi > 0) { session.qi--; showItem(); } };
  $('#prev').onclick = prev;
  setKeys(e => { if (e.key === 'Enter' || e.key === 'ArrowRight') nextItem(); else if (e.key === 'ArrowLeft') prev(); else if (e.key === ' ') { e.preventDefault(); playing ? pause() : play(); } });
  play();
}

/* 選擇題：zh = 看英文選中文；listen = 聽發音選英文 */
function distractors(w, n, mode) {
  const parts = new Set(w.zh.split('；'));
  const pool = shuffle((scopeOf(w.id) === 'X' ? WORDS : scopeWords(scopeOf(w.id)).concat(WORDS)).filter(x => x.id !== w.id && x.w.toLowerCase() !== w.w.toLowerCase() && !x.zh.split('；').some(z => parts.has(z))));
  const pref = mode === 'zh'
    ? pool.filter(x => x.pos === w.pos)
    : pool.filter(x => x.w[0].toLowerCase() === w.w[0].toLowerCase() && Math.abs(x.w.length - w.w.length) <= 3);
  const out = [], seen = new Set([mode === 'zh' ? w.zh : w.w.toLowerCase()]);
  for (const x of [...pref, ...pool]) {
    const key = mode === 'zh' ? x.zh : x.w.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key); out.push(x);
    if (out.length >= n) break;
  }
  return out;
}

function showChoice(w, mode) {
  const opts = shuffle([w, ...distractors(w, 3, mode)]);
  const label = x => (mode === 'zh' ? x.zh : x.w);
  const prompt = mode === 'zh'
    ? `<div class="prompt-word">${esc(w.w)}</div>${kkHtml(w)}<div class="center"><button class="btn ghost" id="sp">🔊</button></div><p class="center muted qhint">選出正確的中文意思</p>`
    : `<div class="zh big-zh">${esc(w.zh)}</div><div class="center" style="margin-top:4px"><span class="pos">${esc(w.pos)}</span></div><button class="speaker" id="sp" title="再聽一次">🔊</button><p class="center muted qhint">聽發音，選出正確的英文單字</p>`;
  screen(`${stepsBar()}${counter()}
  <div class="card">
    ${prompt}
    <div class="choices">${opts.map((x, i) => `<button class="choice" data-id="${x.id}"><span class="k">${i + 1}</span><span>${esc(label(x))}</span></button>`).join('')}</div>
    <div class="reveal" id="rv"></div>
    <div class="row skip-row" style="justify-content:flex-end"><button class="btn ghost" id="skip">跳過，下一個 →</button></div>
  </div>`, { crumb: crumb() });
  let missed = false, done = false;
  $('#skip').onclick = () => { if (done) return; done = true; Game.answer(session, w.id, mode, false); recordMiss(w.id, mode); Speech.stop(); nextItem(); };
  const say = () => { if (done) return; loopWord(w, false); };
  $('#sp').onclick = say;
  say();
  const pick = btn => {
    if (done || btn.disabled) return;
    if (+btn.dataset.id === w.id) {
      done = true;
      btn.classList.add('right');
      $$('.choice').forEach(b => (b.disabled = true));
      $('#rv').innerHTML = `${esc(w.w)}　${w.kk ? `<span class="kk-inline">${esc(kkS(w.w, w.kk))}</span>　` : ''}${esc(w.pos)}　${esc(w.zh)}`;
      Game.answer(session, w.id, mode, !missed);
      if (missed) recordMiss(w.id, mode);
      else chime();
      Speech.stop();
      Speech.word(w).then(ok => ok && Speech.wait(missed ? 900 : 350)).then(ok => ok && nextItem());
    } else {
      missed = true;
      btn.classList.add('wrong', 'shake');
      btn.disabled = true;
      const x = BY_ID.get(+btn.dataset.id);
      if (mode === 'listen') btn.querySelector('span:last-child').textContent = `${x.w}（${x.zh}）`;
      else btn.querySelector('span:last-child').textContent = `${x.zh}（${x.w}）`;
    }
  };
  $$('.choice').forEach(b => (b.onclick = () => pick(b)));
  setKeys(e => {
    const n = +e.key;
    if (n >= 1 && n <= 4) pick($$('.choice')[n - 1]);
    else if (e.key === ' ') { e.preventDefault(); say(); }
  });
}

function recordMiss(id, type) {
  const p = session.phases[session.pi];
  if (p === 'retry') session.retryMiss.set(id + ':' + type, { id, type });
  else addMistake(id, type);
}

const TOUCH = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
const keyboardHtml = () => `<div class="kbd">${['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map(r => `<div>${[...r].map(c => `<button type="button" data-k="${c}">${c}</button>`).join('')}</div>`).join('')}</div>`;

/* 拼字：聽英文＋看中文 → 打出拼字，每個字母即時對錯 */
// fill = 母音填空：只空出母音 a e i o u（沒有母音的字空 y；都沒有就空第一個字母），其他字母直接給
function blankIdx(word, max = 0) {
  const all = [...word].map((c, i) => (isLetter(c) ? i : -1)).filter(i => i >= 0);
  let b = all.filter(i => /[aeiou]/i.test(word[i]));
  // max：最多挖幾格（CNN 的字比較長，最多 4 格，平均分散在整個字裡）
  if (max && b.length > max) b = Array.from({ length: max }, (_, k) => b[Math.round(k * (b.length - 1) / (max - 1))]);
  if (!b.length) b = all.filter(i => /y/i.test(word[i]));
  if (!b.length) b = all.slice(0, 1);
  return b;
}
// 子音填空：母音直接給，挖掉子音（含 y），最多 4 格、平均分散在整個字裡
function consBlankIdx(word, max = 4) {
  const all = [...word].map((c, i) => (isLetter(c) ? i : -1)).filter(i => i >= 0);
  let b = all.filter(i => !/[aeiou]/i.test(word[i]));
  if (b.length > max) b = Array.from({ length: max }, (_, k) => b[Math.round(k * (b.length - 1) / (max - 1))]);
  if (!b.length) b = all.slice(0, 1);
  return b;
}
// kind：'fill' 母音填空（5 個母音按鈕）、'cons' 子音填空（字母鍵盤）、'spell' 整個字拼
function showSpell(w, kind = 'spell') {
  const fill = kind === 'fill', cons = kind === 'cons';
  const target = w.w;
  const qtype = kind;
  const letters = fill ? blankIdx(target, scopeOf(w.id) !== 'X' ? 4 : 0) : cons ? consBlankIdx(target) : [...target].map((c, i) => (isLetter(c) ? i : -1)).filter(i => i >= 0);
  const blank = new Set(letters);
  let pos = 0;                 // letters 的索引
  let missed = false, done = false;
  const wrongAt = {};
  const state = {};            // 字元索引 -> 'ok' | 'hint'
  screen(`${stepsBar()}${counter()}
  <div class="card">
    <div class="zh">${esc(w.zh)}</div>
    <div class="center" style="margin-top:6px"><span class="pos">${esc(w.pos)}</span></div>
    <div class="boxes" id="bx"></div>
    <div class="typed-hint" id="th">${fill ? '選出空格裡的母音' : cons ? (TOUCH ? '點下面的字母，補上空格的子音' : '用鍵盤打出空格的子音') : TOUCH ? '點下面的字母，拼出這個單字' : '直接用鍵盤打出英文字母'}</div>
    <div class="reveal" id="rv"></div>
    ${fill ? '<div class="vopts" id="opts"></div>' : TOUCH ? keyboardHtml() : ''}
    <div class="row spell-btns" style="justify-content:center;margin-top:16px">
      <button class="btn" id="sp">🔊 再聽</button>
      <button class="btn ghost" id="hint">💡 提示</button>
      <button class="btn ghost" id="skip">跳過 →</button>
    </div>
  </div>
  ${TOUCH ? '' : '<input type="password" id="keytrap" autocomplete="off" aria-hidden="true">'}`, { crumb: crumb() });

  const render = () => {
    const cur = letters[pos];
    $('#bx').style.setProperty('--n', target.length);
    $('#bx').innerHTML = [...target].map((c, i) => {
      if (c === ' ') return '<div class="box gap"></div>';
      if (!isLetter(c)) return `<div class="box fixed">${esc(c)}</div>`;
      if (!blank.has(i)) return `<div class="box given">${esc(c)}</div>`;
      const st = state[i];
      const ghost = !st && i === cur && wrongAt[i] >= 2 ? `<span class="ghost">${esc(c.toLowerCase())}</span>` : '';
      return `<div class="box ${st || ''} ${i === cur && !done ? 'cur' : ''}" data-i="${i}">${st ? esc(c) : ghost}</div>`;
    }).join('');
    if (fill) {
      // 母音填空：每一格只給 4 個字母選（正確的＋3 個其他母音）
      const el = $('#opts');
      if (done || cur === undefined) { el.innerHTML = ''; return; }
      const opts = optsFor(), tried = wrongTried[cur] || new Set();
      el.innerHTML = opts.map(c => `<button type="button" data-k="${c}" ${tried.has(c) ? 'disabled class="no"' : ''}>${c}</button>`).join('');
    }
  };
  const optCache = {}, wrongTried = {};
  // 母音填空：按鈕固定是 a e i o u（位置永遠不變，連續點也不會點錯）；
  // 少數沒有母音的字（要填 y 或其他字母）才把那個字母加在最後
  const extra = [...new Set(letters.map(i => target[i].toLowerCase()).filter(c => !'aeiou'.includes(c)))];
  const optsFor = () => [...'aeiou', ...extra];
  render();
  if (fill) $('#opts').addEventListener('pointerdown', e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    e.preventDefault();
    typeChar(b.dataset.k);
  });
  const trap = $('#keytrap');
  const focusTrap = () => { if (trap) trap.focus(); };
  focusTrap();
  app.onclick = () => { if (!done) focusTrap(); };
  // 一直重複唸直到拼完：第一次正常速度，之後 0.8 倍
  const say = () => { if (done) return; loopWord(w, true); focusTrap(); };
  $('#sp').onclick = say;
  say();
  $('#skip').onclick = () => {
    if (done) return;
    done = true;
    if (session.phases[session.pi] === 'spell') session.spellClean.set(w.id, false);
    Game.answer(session, w.id, qtype, false);
    recordMiss(w.id, qtype);
    Speech.stop();
    nextItem();
  };

  const complete = () => {
    done = true;
    render();
    const first = session.phases[session.pi] === 'spell';
    if (first) session.spellClean.set(w.id, !missed);
    Game.answer(session, w.id, qtype, !missed);
    if (missed) recordMiss(w.id, qtype);
    $('#rv').innerHTML = missed ? `<span style="color:var(--warn)">完成！這個字等一下再練一次。</span>` : '✓ 全部拼對！';
    $('#hint').disabled = true;
    Speech.stop();
    Speech.word(w).then(ok => ok && Speech.wait(missed ? 900 : 500)).then(ok => ok && nextItem());
  };
  const accept = (how) => {
    state[letters[pos]] = how;
    pos++;
    if (pos >= letters.length) complete(); else render();
  };
  const typeChar = ch => {
    if (done) return;
    const i = letters[pos];
    if (ch.toLowerCase() === target[i].toLowerCase()) { accept('ok'); return; }
    missed = true;
    wrongAt[i] = (wrongAt[i] || 0) + 1;
    (wrongTried[i] = wrongTried[i] || new Set()).add(ch.toLowerCase());
    render();
    const box = $(`.box[data-i="${i}"]`);
    if (box) { box.classList.add('bad', 'shake'); }
    $('#th').textContent = fill ? '不對喔，再選一次' : wrongAt[i] >= 2 ? '看一下淡淡的提示字母，再打一次' : '這個字母不對，再想想看';
  };
  $('#hint').onclick = () => { if (done) return; missed = true; accept('hint'); focusTrap(); };
  if (trap) trap.addEventListener('input', () => {
    const v = trap.value; trap.value = '';
    for (const c of v) if (isLetter(c)) typeChar(c);
  });
  $$('.kbd button').forEach(b => b.addEventListener('pointerdown', e => {
    e.preventDefault();
    b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 120);
    typeChar(b.dataset.k);
  }));
  setKeys(e => {
    if (e.isComposing || e.key === 'Process') {
      $('#th').innerHTML = '<span class="ime-warn">請先切換成英文輸入（按 Shift 或 Ctrl+空白鍵）</span>';
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key.length === 1 && isLetter(e.key)) { e.preventDefault(); if (trap) trap.value = ''; typeChar(e.key); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!done) say(); }
  });
}

/* ---------------- 結算＋間隔複習排程 ---------------- */
function finishSession() {
  if (session.kind === 'fixup') return finishFixup();
  session.finished = true;
  const firstTime = session.kind === 'learn' && !Store.data.groups[session.group];
  const t = today();
  const words = Store.data.words;
  const day = Store.day();
  const results = [];
  // OWP1_20270102 修練點：這次練的新字、到期複習的字，每字 1 點（打 ✕ 說已經會的不算；同一回合只給一次）
  let pts = 0;
  for (const id of session.ids) {
    // 有做拼字就看拼字；沒拼字（練習①～⑤、複習）就看答題有沒有錯
    const spelled = session.spellClean.has(id);
    const clean = (spelled ? session.spellClean.get(id) === true : true) && !session.mistakes.has(id);
    const spellOk = spelled ? session.spellClean.get(id) === true : !session.mistakes.has(id);
    let r = words[id];
    if (session.kind === 'learn') {
      if (!r) { r = words[id] = { b: 0, d: t + 1, n: 0, e: 0 }; day.learn++; pts++; }
      // 新學：拼字一次就對 → 盒子 1；否則盒子 0。兩者都是明天複習
      r.b = Math.max(r.b, spellOk ? 1 : 0);
      r.d = t + 1;
    } else {
      if (r.d <= t) pts++; r.n++; day.review++;
      if (spellOk) r.b = Math.min(r.b + 1, INTERVALS.length - 1);
      else r.b = Math.max(0, r.b - 2);
      r.d = t + INTERVALS[r.b];
    }
    if (!clean) r.e++;
    results.push({ w: BY_ID.get(id), ok: clean, r });
  }
  if (session.kind === 'learn') { markKnown(session.known || []); Store.data.groups[session.group] = { d: t }; }
  Store.save(true);
  const gameRes = Game.finish(session, firstTime);

  try { pts = pts && window.CnnRead && CnnRead.owPts ? CnnRead.owPts(pts) : 0; } catch (e) { pts = 0; }
  const good = results.filter(x => x.ok).length;
  const stars = good === results.length ? 3 : good >= results.length * 0.7 ? 2 : 1;
  const due = dueIds().length;
  const ng = nextGroup();
  const next = session.kind === 'learn'
    ? (due ? { id: 'nReview', text: `去複習（${due} 字）` } : ng !== null ? { id: 'nLearn', text: `學下一組（${groupInfo(ng).title}）` } : null)
    : (due ? { id: 'nReview', text: `繼續複習（還有 ${due} 字）` } : ng !== null ? { id: 'nLearn', text: `學新單字（${groupInfo(ng).title}）` } : null);
  // 複習完：「繼續複習」最常按，放在成績正下方
  const top = session.kind === 'review';
  const navRow = `<div class="row" style="justify-content:center;margin-top:10px">
      <button class="btn" id="nHome">回首頁</button>
      ${next ? `<button class="btn primary big${session.kind === 'review' && next.id === 'nReview' ? ' attn' : ''}" id="${next.id}">${next.text}</button>` : ''}
    </div>`;
  screen(`<div class="card center stack">
    <div class="stars">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
    ${top ? '' : `<div class="fin-sub">${esc(session.title)}</div>`}
    <h2 style="margin:0">${top ? '複習完成！' : '這一組練習完成！'}</h2>
    <p class="muted">${good} / ${results.length} 個字一次就全對${good < results.length ? '，有錯的字明天會再出現。' : '，太厲害了！'}</p>
    ${pts ? `<p><b>📝 修練點 +${pts}</b></p>` : ''}
    ${top ? navRow : `<div class="fin-actions">
      ${ng !== null ? `<button class="btn primary big" id="nLearn">▶ 練習下一組</button>` : ''}
      ${due ? `<button class="btn big fin-rev" id="nReview">🔁 複習今天的任務（${due} 字）</button>` : `<button class="btn big fin-rev done" disabled>✓ 今天的複習任務都完成了</button>`}
      <div class="row fin-more">
        <button class="btn" id="nFix">💪 繼續熟練（⑥ 拼字＋⑦ 錯題）</button>
        <button class="btn" id="nHome">回首頁</button>
      </div>
    </div>`}
    ${Game.resultHtml(gameRes)}
    <div class="result-list" style="text-align:left">${results.map(x => `<div><span class="${x.ok ? 'tag-ok' : 'tag-bad'}">${x.ok ? '✓' : '✗'}</span><b>${esc(x.w.w)}</b><span class="muted">${esc(x.w.zh)}</span></div>`).join('')}</div>
    <p class="muted small">今天已新學 ${day.learn} 字、複習 ${day.review} 字。${day.learn + day.review >= 40 ? '今天份量很夠了，休息一下吧！' : ''}</p>
  </div>`, { crumb: '完成' });
  $('#nHome').onclick = () => { session = null; showHome(); };
  Game.bindResult(Object.assign(() => { session = null; showHome(); }, { old: 1 }));   // SPB1_20261227 舊單字練習的結算
  if ($('#nFix')) $('#nFix').onclick = () => startFixup(session);
  if ($('#nReview')) $('#nReview').onclick = startReview;
  if ($('#nLearn')) $('#nLearn').onclick = () => startLearn(ng);
  setKeys(e => { if (e.key !== 'Enter') return; const b = top ? next && $('#' + next.id) : ($('#nLearn') || $('#nReview')); if (b) b.click(); });
}

/* 錯題再複習（選擇性）：就是原本的⑦錯題再練，一組結算後想練再按。不影響已經算好的成績和複習排程 */
function startFixup(prev) {
  session = {
    kind: 'fixup', group: prev.group, title: prev.title, ids: prev.ids.slice(),
    phases: ['spell', 'retry'], pi: 0, queue: [], qi: 0,
    mistakes: new Map([...prev.mistakes].map(([id, t]) => [id, new Set(t)])),
    spellClean: new Map(), retryRounds: 0, finished: false,
  };
  enterPhase();
}
function finishFixup() {
  session.finished = true;
  const n = session.ids.length;
  // 照⑥拼字的結果調整記憶排程（拼對 → 盒子 1，拼錯 → 盒子 0，一樣明天複習）
  for (const [id, ok] of session.spellClean) {
    const r = Store.data.words[id];
    if (r) r.b = ok ? Math.max(r.b, 1) : 0;
  }
  Store.save(true);
  const good = [...session.spellClean.values()].filter(Boolean).length;
  const ng = nextGroup(), due = dueIds().length;
  screen(`<div class="card center stack">
    <div class="stars">💪</div>
    <div class="fin-sub">${esc(session.title)}</div>
    <h2 style="margin:0">繼續熟練完成！</h2>
    <p class="muted">拼字一次就對 ${good} / ${n} 個字。明天的「複習」還會再考這些字。</p>
    <div class="fin-actions">
      ${ng !== null ? `<button class="btn primary big" id="nLearn">▶ 練習下一組</button>` : ''}
      ${due ? `<button class="btn big fin-rev" id="nReview">🔁 複習今天的任務（${due} 字）</button>` : `<button class="btn big fin-rev done" disabled>✓ 今天的複習任務都完成了</button>`}
      <div class="row fin-more"><button class="btn" id="nHome">回首頁</button></div>
    </div>
    ${Game.choiceHtml()}
  </div>`, { crumb: '完成' });
  $('#nHome').onclick = () => { session = null; showHome(); };
  if ($('#nLearn')) $('#nLearn').onclick = () => startLearn(ng);
  if ($('#nReview')) $('#nReview').onclick = startReview;
  Game.bindResult(Object.assign(() => { session = null; showHome(); }, { old: 1 }));   // SPB1_20261227 舊單字練習的結算
}

/* ---------------- 啟動 ---------------- */
const STANDALONE = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const IS_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installHint() {
  if (STANDALONE || !IS_IOS) return '';
  return `<div class="install">📲 <b>加到主畫面，像 App 一樣用：</b>按 Safari 的「分享」按鈕（方框加向上箭頭；若沒看到，先按右下角「⋯」），選「加入主畫面」。之後從主畫面的「單字王」圖示打開，沒網路也能練。</div>`;
}
// iOS 規定聲音要等使用者點一下才能播：先顯示「開始」畫面
function showStart() {
  if (window.WS_PLAY && window.RET_BACK) return RET_BACK();   // 單字術裡的遊戲頁（wordshu.pages.dev/play/）：沒有冒險版首頁，回單字術（2026-12-16 使用者）
  screen(`<button class="action pt-home" id="goTest"><h3>🎯 實力測驗</h3><p>3～5 分鐘測出你的單字量，測出你是什麼靈根，也告訴你該從哪一包開始背。</p></button>
  <button class="cnr-entry g-start-entry" id="startBtn"><span class="start-icon g-start-icon">Aa</span>
    <span><b>國中英文單字王・冒險版</b><small>會考 2000 字・康練／翰練課本單字・請打開聲音（iPhone 靜音開關也要關掉）</small></span></button>
  ${window.Pron ? Pron.entryHtml() : ''}
  ${window.CnnRead ? CnnRead.entryHtml() : ''}`, { home: false });
  if (window.Pron) Pron.bindEntry();
  if (window.CnnRead) CnnRead.bindEntry();
  if (window.CnnRead && CnnRead.bindHomeCard) CnnRead.bindHomeCard($('#goTest'));   // 做過實力測驗後變成「我的單字量＋境界」
  $('#startBtn').onclick = () => { Speech.unlock(); if (Game.needIntro()) Game.showIntro(showHome); else showHome(); };
}
async function boot() {
  await Store.init();
  applyZh();
  Speech.init();
  // 任何一次點擊都順便解鎖聲音（保險）
  for (const ev of ['click', 'touchend', 'keydown']) document.addEventListener(ev, () => Speech.unlock(), { capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) Store.save(true); });
  window.addEventListener('pagehide', () => Store.save(true));
  if (window.CnnRead && CnnRead.bindGrowth) CnnRead.bindGrowth($('#hdGrowth'));
  Game.hud();
  showStart();
  // 從單字術點 💰 過來（網址後面 #mine）：直接打開「我的角色和魚缸」
  // 從單字術過來（?ret=單字術網址）：按「返回」回單字術原本的地方（2026-12-14 使用者）
  const ret = new URLSearchParams(location.search).get('ret') || (window.WS_PLAY ? WS_PLAY.home + '#cnr' : '');
  const okRet = /^(https:\/\/wordshu\.pages\.dev\/|http:\/\/127\.0\.0\.1:\d+\/)/.test(ret);
  // 回單字術：能「上一頁」就用上一頁，瀏覽器會把單字術原本的畫面（練到哪裡）直接還原（2026-12-15 使用者）
  const goBack = okRet ? () => { if (history.length > 1 && document.referrer && document.referrer.startsWith(new URL(ret).origin) && !document.referrer.includes('/bossdemo/')) { try { sessionStorage.setItem('cnrBack', String(Date.now())); } catch (e) { /* */ } history.back(); }   /* 2026-12-22 實測：從魔王頁回來的不能 history.back（會回到魔王頁） */ else location.href = ret; } : () => showStart();
  if (okRet) {
    window.RET_LABEL = '← 回單字術'; window.RET_BACK = goBack;
    // 上方的返回鈕也回單字術（從單字術來的，就回單字術）
    const hb = $('#homeBtn');
    hb.addEventListener('click', e => { e.stopImmediatePropagation(); e.preventDefault(); goBack(); }, true);
    const lab = () => { if (!hb.hidden && hb.textContent !== '← 單字術') hb.textContent = '← 單字術'; };
    new MutationObserver(lab).observe(hb, { childList: true, attributes: true }); lab();
  }
  // 單字術裡的遊戲頁（2026-12-16 使用者：單字術的人要一直留在單字術）：網址留著 #mine 這些，重新整理還是同一頁；沒帶就開「我的角色和靈魚池」
  if (window.WS_PLAY) {
    document.title = '單字術-影音互動';
    const t = document.getElementById('title'); if (t) t.textContent = '單字術';
    // 網址：history 的 replaceState／pushState 在 play/index.html 一開始就換掉了（<base> 指到冒險版，網址要用這一頁自己的）
    if (!/^#(tank|char|mine|chest|shop|spin|gift)$/.test(location.hash)) location.hash = 'mine';
  }
  if (location.hash === '#tank' && typeof Tank !== 'undefined') { history.replaceState(null, '', location.pathname); Tank.show(goBack); }
  else if (location.hash === '#char' && Game.showChar) { history.replaceState(null, '', location.pathname); Game.showChar(goBack); }
  else if (location.hash === '#mine' && Game.showMine) { history.replaceState(null, '', location.pathname); Game.showMine(goBack); }
  else if (location.hash === '#chest' && Game.showChest) { history.replaceState(null, '', location.pathname); Game.showChest(goBack); }   // 單字術「去開寶箱」
  else if (location.hash === '#spin' && Game.showSpin) { history.replaceState(null, '', location.pathname); Game.showSpin(goBack, false, true); }   // 單字術：用活動券／靈石拉天機寶鼎（2026-12-17）
  else if (location.hash === '#shopnew' && typeof Tank !== 'undefined') { history.replaceState(null, '', location.pathname); Tank.showShop(goBack, 'tank'); }   // 「商店有新商品」（2026-12-18）
  else if (location.hash === '#pvp' && window.PvP) { history.replaceState(null, '', location.pathname); PvP.show(() => Game.showChar(goBack)); }   // 有人向你約戰（2027-01-02）
  else if (location.hash === '#gift' && window.Gift) { history.replaceState(null, '', location.pathname); Gift.show(goBack); }   // 「🎁 有人送你禮物」→ 到遊戲頁收下（2026-12-18）
  else if (location.hash === '#shop' && Game.showShop) { history.replaceState(null, '', location.pathname); Game.showShop(goBack); }   // 單字術結算畫面的「去商店」（2026-12-15）
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW', e));
    // 網站更新了：新版接手後，畫面還是舊的程式和舊的資料（例如舊的發音、沒有中文的例句）。
    // 剛打開（20 秒內）就直接重新整理；已經在用的話，上面出現一條「有新版本」讓使用者自己點。
    const hadCtl = !!navigator.serviceWorker.controller, t0 = Date.now();
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadCtl || window.__swReload) return;
      window.__swReload = true;
      if (Date.now() - t0 < 20000) { Store.save(true); if (window.Sync && Sync.quick) Sync.quick(15000); return location.reload(); }   // LD1
      const bar = document.createElement('button');
      bar.textContent = '🔄 單字王有新版本，點這裡更新';
      bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9999;border:none;padding:10px;font:inherit;font-weight:600;background:#2f6fde;color:#fff;cursor:pointer';
      bar.onclick = () => { Store.save(true); location.reload(); };
      document.body.appendChild(bar);
    });
    // 手機切回來時檢查有沒有新版；新版已經裝好、而且離開了一段時間，就自動換新版，不用自己重新整理（2026-12-15）
    let hidAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') { hidAt = Date.now(); return; }
      if (window.__swReload && hidAt && Date.now() - hidAt > 10 * 60 * 1000 && !(session && !session.finished)) { Store.save(true); return location.reload(); }
      navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => { /* */ });
    });
  }
  setTimeout(() => Offline.prepare(), 1500);
}
boot();
