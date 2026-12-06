// オフラインで動くようにする サービスワーカー（部屋・ゲーム係）。
// VERSION は js/version.js と かならず そろえる（ここが かわると 新しい版として 入れなおす）。
const VERSION = '0.11.0';
const CACHE = 'osakana-room-' + VERSION;

const FILES = [
  './', 'index.html', 'manifest.json', 'css/style.css', 'css/help.css', 'css/play.css',
  'icon-180.png', 'icon-192.png', 'icon-512.png', 'stay-awake.mp4',
  'js/main.js', 'js/state.js', 'js/sim.js', 'js/version.js', 'js/bgm.js',
  'js/dream.js', 'css/dream.css', 'js/ui/clock.js',   // v0.8 ゆめ係：ゆめのすいそう・とけい
  'js/ui/common.js', 'js/ui/room.js', 'js/ui/tank.js', 'js/ui/shop.js', 'js/ui/dex.js', 'js/ui/missions.js', 'js/ui/photo.js', 'js/ui/tutorial.js', 'js/ui/awake.js', 'js/ui/bgm-ui.js', 'js/ui/minigame.js', 'js/ui/box.js', 'js/ui/player.js', 'js/ui/storage.js', 'js/storage.js', 'js/adventure.js', 'js/ui/adventure.js', 'css/adventure.css', 'assets/adventure/bg_sea.jpg', 'assets/adventure/bg_pond.jpg', 'assets/adventure/rod_scene.png', 'assets/items/adventure.png', 'assets/items/fishing_rod.png', 'assets/items/bait.png', 'assets/items/gasa_net.png', 'assets/items/tank_pond.png', 'js/ui/help.js', 'js/ui/changelog.js', 'js/data/help.js', 'js/data/changelog.js', 'assets/ui/help_bg.jpg',
  'js/data/fish.js', 'js/data/items.js', 'js/data/compat.js', 'js/data/balance.js', 'js/data/missions.js', 'js/data/hints.js', 'js/data/tutorial.js',
  'css/size.css', 'js/size.js', 'js/data/sizes.js', 'assets/items/food_bloodworm.png', 'assets/items/food_brine.png', 'assets/items/food_veggie.png', 'assets/items/food_krill.png',   // v0.6 個体差係
  'js/aquarium/index.js', 'js/aquarium/tank.js', 'js/aquarium/swim.js', 'js/aquarium/fishModel.js', 'js/aquarium/fx.js', 'js/aquarium/fallbackArt.js', 'js/aquarium/speciesDefaults.js', 'js/aquarium/clean.js', 'js/aquarium/waterchange.js', 'js/aquarium/tweezers.js',   // v0.7 みずかえ・ピンセット
  'js/aquarium/dreamSpec.js',   // v0.8 3D係：ゆめの いきもの
  'js/autocare.js', 'js/ui/autocare.js', 'css/autocare.css', 'assets/items/auto_care.png',   // v0.9 おせわき係：じどう おせわき
  'assets/items/bait_gold.png',   // v0.10 つり係：キラキラ えさ
  'js/race/stats.js', 'js/data/raceStats.js', 'js/ui/raceCard.js', 'css/stats.css',   // v0.10 のうりょく係
  'js/race/course.js', 'js/race/physics.js', 'js/race/ai.js', 'js/race/race.js', 'js/race/reward.js', 'js/race/scene.js', 'js/ui/race.js', 'css/race.css',   // v0.10 レース係
  'js/ui/flyfx.js', 'css/flyfx.css',   // v0.10.2 とぶコイン係：もらった コイン・ハートが 上へ とぶ
  'js/ui/roommenu.js', 'css/roommenu.css',   // v0.10.3 メニュー係：へやの「メニュー」
  'js/deep.js', 'js/ui/dive.js', 'css/dive.css',   // v0.11 しんかい たんけん係：しんかい・レースの ひらき方・せんすいかんの アニメ
  'css/deep.css', 'js/aquarium/deepGlow.js', 'assets/items/tank_deep.png', 'assets/fish/hourai_eso.png', 'assets/fish/daiou_gusokumushi.png', 'assets/fish/sakebikunin.png', 'assets/fish/daiou_ika.png', 'assets/fish/mendako.png', 'assets/fish/demenigisu.png', 'assets/fish/ryuuguu_no_tsukai.png', 'assets/fish/takaashigani.png', 'assets/fish/chouchin_ankou.png', 'assets/fish/mitsukurizame.png', 'assets/fish/senju_namako.png', 'assets/fish/rabuka.png', 'assets/fish/fukurou_nagi.png', 'assets/fish/ginzame.png', 'assets/fish/shiirakansu.png',   // v0.11 しんかい いきもの係：くらい わく・ひかる いきもの・しんかいの 15しゅ
  'js/race/backdrop.js', 'assets/race/far_reef.png', 'assets/race/far_kelp.png', 'assets/race/far_cave.png',   // v0.10.1 レース景色係：海の 中の 景色
  'assets/race/props_reef.png', 'assets/race/props_kelp.png', 'assets/race/props_cave.png',
  'assets/race/school.png', 'assets/race/manta.png', 'assets/race/turtle.png', 'assets/race/whale.png',
  'vendor/three.module.min.js',
  'assets/bgm/pokapoka.m4a', 'assets/bgm/hidamari.m4a', 'assets/bgm/yurayura.m4a', 'assets/bgm/suichu.m4a', 'assets/bgm/ohirune.m4a',
  'assets/bgm/parade.m4a', 'assets/bgm/matsuri.m4a', 'assets/bgm/skip.m4a', // v0.7 たのしい 3曲（音楽係）
  'assets/room/room_base.jpg', 'assets/room/room_v2.jpg', 'assets/room/room_v2_night.jpg', 'assets/room/sand.png', 'assets/room/tank_bg.png', 'assets/room/driftwood.png',
  'assets/room/plant1.png', 'assets/room/plant2.png', 'assets/room/plant3.png',
  'assets/room/stone1.png', 'assets/room/stone2.png', 'assets/room/stone3.png',
  'assets/fish/albino_corydoras.png', 'assets/fish/angelfish.png', 'assets/fish/betta.png', 'assets/fish/blue_damsel.png', 'assets/fish/blue_tang.png',
  'assets/fish/cherry_barb.png', 'assets/fish/clownfish.png', 'assets/fish/corydoras.png', 'assets/fish/dwarf_gourami.png', 'assets/fish/firefish.png',
  'assets/fish/goldfish.png', 'assets/fish/guppy.png', 'assets/fish/ishimaki.png', 'assets/fish/mandarin.png', 'assets/fish/medaka.png',
  'assets/fish/minami_shrimp.png', 'assets/fish/neon_tetra.png', 'assets/fish/otocinclus.png', 'assets/fish/platy.png', 'assets/fish/ramshorn.png',
  'assets/fish/red_bee_shrimp.png', 'assets/fish/rummy_nose.png', 'assets/fish/shittaka.png', 'assets/fish/skunk_shrimp.png', 'assets/fish/yellow_tang.png',
  'assets/fish/yamato_shrimp.png', 'assets/fish/kanoko.png', 'assets/fish/green_chromis.png', 'assets/fish/tomato_clown.png', 'assets/fish/pajama_cardinal.png',
  'assets/fish/banggai_cardinal.png', 'assets/fish/royal_gramma.png', 'assets/fish/vagabond_butterfly.png', 'assets/fish/flame_angel.png', 'assets/fish/boxfish.png',
  'assets/fish/moorish_idol.png', 'assets/fish/peppermint_shrimp.png', 'assets/fish/white_socks.png', 'assets/fish/magaki.png',
  // v0.6 図鑑係：うみの つり 17・いけの ガサガサ 22
  'assets/fish/mahaze.png', 'assets/fish/aji.png', 'assets/fish/nenbutsudai.png', 'assets/fish/yadokari.png', 'assets/fish/kusafugu.png',
  'assets/fish/kisu.png', 'assets/fish/kasago.png', 'assets/fish/mebaru.png', 'assets/fish/kyusen.png', 'assets/fish/umitanago.png',
  'assets/fish/mejina.png', 'assets/fish/kawahagi.png', 'assets/fish/kurodai.png', 'assets/fish/ishidai.png', 'assets/fish/madai.png',
  'assets/fish/aoriika.png', 'assets/fish/madako.png',
  'assets/fish/tanishi.png', 'assets/fish/sujiebi.png', 'assets/fish/zarigani.png', 'assets/fish/otamajakushi.png', 'assets/fish/motsugo.png',
  'assets/fish/dojou.png', 'assets/fish/funa.png', 'assets/fish/oikawa.png', 'assets/fish/tonosamagaeru.png', 'assets/fish/amagaeru.png',
  'assets/fish/yago.png', 'assets/fish/yoshinobori.png', 'assets/fish/sawagani.png', 'assets/fish/tanago.png', 'assets/fish/donko.png',
  'assets/fish/mizukamakiri.png', 'assets/fish/hotokedojou.png', 'assets/fish/namazu.png', 'assets/fish/gengorou.png', 'assets/fish/tagame.png', 'assets/fish/kusagame.png', 'assets/fish/ishigame.png',
  'assets/items/seaweed.png', 'assets/items/anemone.png', 'assets/items/shell.png', 'assets/items/coral_stone.png', 'assets/items/color_stone.png', 'assets/items/pot.png',
  'assets/items/ukikusa.png', 'assets/items/sponge_filter.png', 'assets/items/coral_tree.png', 'assets/items/filter_tower.png',
  'assets/items/clean_robot.png',
  'assets/items/air_pump.png', 'assets/items/auto_feeder.png', 'assets/items/bgm.png', 'assets/items/co2_kit.png', 'assets/items/coral.png',
  'assets/items/dirt_bits.png', 'assets/items/driftwood.png', 'assets/items/fan.png', 'assets/items/filter.png', 'assets/items/food_flake.png',
  'assets/items/food_sinking.png', 'assets/items/food_vitamin.png', 'assets/items/food_vitamin_set.png', 'assets/items/heart.png', 'assets/items/heater.png', 'assets/items/light.png',
  'assets/items/liverock.png', 'assets/items/net.png', 'assets/items/plant.png', 'assets/items/skimmer.png', 'assets/items/stone.png',
  'assets/items/tank_fresh.png', 'assets/items/tank_salt.png', 'assets/items/water_change.png',
  'js/iap.js', 'js/ui/premium.js', 'css/premium.css', 'assets/fish/gold_goldfish.png', 'assets/fish/albino_suppon.png', 'assets/fish/blue_zarigani.png',   // v0.7 課金係：とくべつ コーナー
  'js/ui/draw.js', 'js/draw/raster.js', 'js/draw/tools.js', 'css/draw.css',   // v0.8 おえかき係
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // 1つ 足りなくても ほかは 入れる（版の 途中で 絵が ふえても こわれない）
    await Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'reload' })).catch(() => console.warn('sw: なし', f))));
    // はじめての インストールなら すぐ 使う。新しい版は「あたらしく する」を おすまで まつ
    if (!self.registration.active) self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('osakana-room-') && k !== CACHE) await caches.delete(k);
  })());
});

self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    // ページは いつも index.html（?debug=1 などが ついていても）
    if (req.mode === 'navigate') {
      const hit = await c.match('index.html');
      if (hit) return hit;
    }
    const hit = await c.match(req, { ignoreSearch: true });
    // 動画（stay-awake.mp4）は Safari が Range で とりに くるので、206 で かえす
    const range = req.headers.get('range');
    if (hit && range) {
      const buf = await hit.arrayBuffer();
      const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
      const start = Number(m[1] || 0), end = m[2] ? Math.min(Number(m[2]), buf.byteLength - 1) : buf.byteLength - 1;
      return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': hit.headers.get('Content-Type') || 'video/mp4', 'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
    }
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic') c.put(req, res.clone());
      return res;
    } catch (err) {
      return new Response('', { status: 504 });
    }
  })());
});
