// 單字王 冒險版：離線快取（快取名稱都用 game- 開頭，跟原本的單字王完全分開，不會互相清掉）
const VERSION = 'ad4f08b0d7-565c222dfa-gm2-ex1-zj1-tb1-f1-tfn3b-ex2-cap4-rpr4edbf9-cg1-arc1-rd11-tm4-clz1-sgn1-pl5-spke1-mq1-ios2-g6-ng1-lg1-ex3-b1-xt1-hr1-gq1-jm1-zk1-jm2-pil1-fx1-fg1-ps1-ex4-nt1-hm1-qx1-st5-nb1-av1-ms1-gs1-wc1-wc2-sp1-rq1-gx1-rq2-msg1-tk1-rdl1-mc1-gm1-gmz-rdl2-gmr-gmt-own1-nbk1-rg1-nv1-ngp1-h9m1-lp1-out1-lp2-kd1-hgs1-fx1b-qf1-sf1-rec1-zt1-rsm1-ol1-tk2-fx7-tk3-ac1-xpt1-xpt2-kk1-sg1-rds1-kk2-vhafa2d-vfs1-fsh1-crd1-czr1-tkb1-nick1-tfb1-crd2-tfb4-pub1-ls1-ls2-pub2-ls3-lk1-lk2-zh1-hb1-rpf1-lk3-rpk1-rpu1-wkp1-rps1-vv1-wkp2-lk4-rpb1-lk5-fgt1-ele5-lap1-sim1-hk1-toe1-s2t1-toe2-ui1-bly1-lk6-fgt2-ui2-elp1-nkd1-spd1-spd2-eld1-hm2-tap1-hm3-rpl1-slow1-mic1-auh1-elz1-uien1-seg1-eld2-wdh1-uisw1-wdh2-tone1-sty1-gap1-sty2-gap2-elz2-tone2-car1-jk1-en2-land1-nkb1-cz4-jkf1-pin1-spc1-spb1-rst1-jkg1-lay1-st2-elz3-cap1w-lp3-nxs1-st3-pc1-full1-pc2-tb2-jk2-jkg2-xw1-stop1-nxt1-ddn1-ddn2-fsh2-fsh3-shk1-nvfs1-nvfs2-end1-wsp1-key1-one1-pick1-gno1-chb1-rbf1-wtb1-pm1-jh3-sm1-plc1-bp1-zhp1-ty1-gd1-try1-bp2-nod1-min30-psg1-gms1-cut1-uie4-npb1-elz4-bp3-bp4-rs1-own1-wsp2-wtb2-kk1-own2-wtp1-bk1-bk2-cfl1-bk3-exdl2-lz1-bk4-lz2-bk5-st4-mpt1-elj1-wtp2-cut2-stt2-stt3-rva1-rva2-rva3-rva4-gfh1-rva5-rva6-lkd1-owp1-ld1-rva7-lis1-fsh4-rva8-pvp1-abg1';
const CORE = ["./", "index.html", "deckidx.js", "app.js", "sync.js", "game.js", "fish.js", "pron.js", "pron.css", "compass.js", "manual.js", "cnnread.js", "arcade.js", "practice.js", "battle.js", "gift.js", "pvp.js", "report.js", "growth.js", "placement_bank.js", "placement.js", "style.css", "game.css", "words.js", "textbooks.js", "audio_index.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png", "bossdemo/", "bossdemo/index.html", "bossdemo/boss.js", "bossdemo/boss.css", "bossdemo/n2.svg", "bossdemo/n3.svg", "bossdemo/n4.svg", "cnn.js", "catch.js"];
const PACKS = ["audio/cnn_1842c76d.bin", "audio/deck_cap_04dc2d7b.js", "audio/deck_ceec_aa51afb4.js", "audio/deck_ele_e489682f.js", "audio/deck_gre_3d9a1450.js", "audio/deck_hsa_ee43b107.js", "audio/deck_hsb_3f2cbfae.js", "audio/deck_hsc_df760ac3.js", "audio/deck_hsg_68a17869.js", "audio/deck_hsj_1d0f7bdb.js", "audio/deck_hst_75adda60.js", "audio/deck_hsv_9fe4a7ab.js", "audio/deck_hsw_74b77e3f.js", "audio/deck_ielts_a9ba075e.js", "audio/deck_jhn_9996a153.js", "audio/deck_sti_d2205d3a.js", "audio/deck_sto_3389cb26.js", "audio/deck_stt_e45751f7.js", "audio/deck_tfb_39d7701e.js", "audio/deck_toefl_905fcef6.js", "audio/deck_toeic_251244c2.js", "audio/p0_833a17ab.bin", "audio/p10_5d69ad6e.bin", "audio/p11_f72f31c9.bin", "audio/p12_72c3401d.bin", "audio/p13_542a14e2.bin", "audio/p14_e2c7cea0.bin", "audio/p15_62308969.bin", "audio/p16_7f548f13.bin", "audio/p17_73f38c48.bin", "audio/p1_899a0913.bin", "audio/p2_3e3a72bf.bin", "audio/p3_4319467b.bin", "audio/p4_a3265d58.bin", "audio/p5_e39512b4.bin", "audio/p6_38ffcf56.bin", "audio/p7_371acd6e.bin", "audio/p8_e55660bf.bin", "audio/p9_e54174d4.bin", "audio/p18_5c30cefd.bin", "audio/deck_elj_ec58add9.js", "audio/deck_elz_64ea3f47.js", "audio/deck_eld_d660fa02.js", "audio/deck_stc_390a59f0.js"];
const CORE_CACHE = 'game-core-' + VERSION;
const AUDIO_CACHE = 'game-audio';

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CORE_CACHE);
    await Promise.all(CORE.map(async u => {
      const res = await fetch(new Request(u + (u.includes('?') ? '&' : '?') + 'v=' + VERSION, { cache: 'reload' }));
      if (!res.ok) throw new Error(u + ' ' + res.status);
      await c.put(u, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    let old = false;   // SAVEGUARD20261225 從還沒有存檔保護的版本換上來
    for (const k of await caches.keys()) if (k.startsWith('game-core-') && k !== CORE_CACHE) { if (!k.includes('-own1')) old = true; await caches.delete(k); }
    const ac = await caches.open(AUDIO_CACHE);
    const keep = new Set(PACKS.map(p => new URL(p, self.registration.scope).href));
    for (const req of await ac.keys()) if (!keep.has(req.url)) await ac.delete(req);
    await self.clients.claim();
    if (old) for (const c of await self.clients.matchAll({ type: 'window' })) {   // 背景的舊分頁會把前一個人的紀錄寫給下一個人：重新載入一次；正在看的那一頁照舊由畫面自己處理
      if (c.frameType === 'nested' || c.visibilityState !== 'hidden' || /\/(exam|duel|bossdemo|catch)\//.test(c.url)) continue;
      c.navigate(c.url).catch(() => { /* 有的瀏覽器不支援 */ });
    }
  })());
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/duel/')) return;   // 聽寫遊戲（iframe）：不經過快取，不然會被換成首頁而打不開（2026-12-18）
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  if (url.pathname.includes('/audio/')) {
    e.respondWith((async () => {
      const ac = await caches.open(AUDIO_CACHE);
      const hit = await ac.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) await ac.put(e.request, res.clone());
      return res;
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(CORE_CACHE);
    const hit = await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? await c.match('index.html') : null);
    return hit || fetch(e.request);
  })());
});
// TONE_20261227
// TONELG_20261227
