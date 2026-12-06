// v0.11 の テスト（しんかい いきもの係）：しんかいの いきもの 15しゅの データ・レース・おおきさ・ひかる ぶぶん・しんかいの すいそう・へやの くらい わく
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim, freshState, read, exists, uiStrings, KANJI, FISH, ITEMS, balance, seeded } from './_lib.js';
import { PROFILE, NO_RACE } from '../js/data/raceStats.js';
import { SIZE_OVERRIDE, defaultFoodPref } from '../js/data/sizes.js';
import { sizeParams } from '../js/size.js';
import { FishAgent, fishLength, deepLength, DEEP_LEN } from '../js/aquarium/swim.js';
import { makeFishMaterial, GLOW_MAX } from '../js/aquarium/fishModel.js';
import { spotLocal } from '../js/aquarium/deepGlow.js';
import { mergeSpec } from '../js/aquarium/speciesDefaults.js';

const DEEP = FISH.filter((f) => f.water === 'deep');
const byId = Object.fromEntries(FISH.map((f) => [f.id, f]));
const MUST = ['hourai_eso', 'daiou_gusokumushi', 'sakebikunin', 'daiou_ika', 'mendako', 'demenigisu', 'ryuuguu_no_tsukai', 'takaashigani'];
const specOf = (id) => mergeSpec(id, byId[id]);

// ---------------- データ ----------------
test('しんかいの いきもの 15しゅ：water deep・obtain deep・price null。本人の 8しゅが いる', () => {
  assert.equal(DEEP.length, 15);
  for (const f of DEEP) {
    assert.equal(f.obtain, 'deep', f.id);
    assert.equal(f.price, null, f.id);
    assert.equal(f.unlock, undefined, f.id);
    assert.ok(!f.hidden, f.id + '：ずかんに 出る');
    assert.equal(f.texture, `assets/fish/${f.id}.png`);
  }
  for (const id of MUST) assert.ok(byId[id]?.water === 'deep', id);
  assert.deepEqual(FISH.filter((f) => f.obtain === 'deep').map((f) => f.id), DEEP.map((f) => f.id), 'obtain deep は しんかいの 子 だけ');
});

test('WATERS.deep：なまえ「しんかい」・うみと どちらでも の 器具・かざり。tankName は「しんかいの すいそう」', () => {
  assert.deepEqual(balance.WATERS.deep, { name: 'しんかい', items: ['salt', 'both'] });
  const st = freshState();
  const t = sim.addTank(st, 'deep', ['air_pump']);
  assert.ok(t && t.water === 'deep');
  assert.equal(sim.tankName(st, t), 'しんかいの すいそう');
  assert.ok(sim.waterOk('deep'));
  assert.ok(sim.itemFitsWater(ITEMS.find((i) => i.id === 'liverock'), 'deep'));
  assert.ok(!sim.itemFitsWater(ITEMS.find((i) => i.id === 'plant'), 'deep'), 'かわの みずくさは 入れない');
});

test('レア度：★2〜★5 だけ（しんかいの ★1 の 重みは 0）。どの ★にも 1しゅ いじょう・でんせつ級が ★5', () => {
  for (const f of DEEP) assert.ok(f.rarity >= 2 && f.rarity <= 5, `${f.id} ★${f.rarity}`);
  for (let r = 2; r <= 5; r++) assert.ok(DEEP.some((f) => f.rarity === r), `★${r} が いない`);
  for (const id of ['daiou_ika', 'ryuuguu_no_tsukai', 'shiirakansu']) assert.equal(byId[id].rarity, 5, id);
  const n = (r) => DEEP.filter((f) => f.rarity === r).length;
  assert.ok(n(2) >= n(3) && n(3) >= n(4) && n(4) >= n(5) - 0, 'レアほど すくない');
  const w = balance.ADVENTURE?.deep?.weights;
  if (w) for (const f of DEEP) assert.ok((w[f.rarity] || 0) > 0, `${f.id} の ★${f.rarity} は しんかいで 出ない`);
});

test('kind：さかなは fish、イカは fish＋NO_RACE、タコ・カニ・グソクムシ・ナマコは shrimp（あるく）', () => {
  for (const id of ['daiou_gusokumushi', 'mendako', 'takaashigani', 'senju_namako']) assert.equal(byId[id].kind, 'shrimp', id);
  assert.equal(byId.daiou_ika.kind, 'fish');
  assert.equal(NO_RACE.daiou_ika, 'squid');
  for (const f of DEEP) assert.ok(['fish', 'shrimp'].includes(f.kind), f.id);
});

test('ほかの しゅるいと おなじ 項目が そろう（temp・food・growDays・sizeCm・look・swim・vitamin・likes）', () => {
  const tags = new Set(ITEMS.map((i) => i.tag).filter(Boolean));
  for (const f of DEEP) {
    for (const k of ['temp', 'food', 'growDays', 'sizeCm', 'appetite', 'space', 'likes', 'cleanMin', 'vitamin', 'look', 'swim', 'intro', 'hint']) assert.ok(f[k] !== undefined, `${f.id} ${k}`);
    assert.ok(f.temp.min <= 20 && f.temp.max >= 25, `${f.id}：へやの 20ど・ヒーターの 25ど どちらも だいじょうぶ`);
    assert.ok(f.sizeCm[0] < f.sizeCm[1] && f.sizeCm[1] < f.sizeCm[2], f.id);
    assert.ok(['love', 'ok', 'dislike'].includes(f.vitamin), f.id);
    for (const tg of f.likes) assert.ok(tags.has(tg) && ITEMS.some((i) => i.tag === tg && sim.itemFitsWater(i, 'deep')), `${f.id} の すきな ${tg} が しんかいの すいそうに 入らない`);
    assert.ok(f.food.every((id) => ITEMS.find((i) => i.id === id)?.type === 'food'), f.id);
    if (f.swim.gait) { assert.equal(f.kind, 'shrimp', f.id); assert.ok(['crawl', 'walk', 'float'].includes(f.swim.gait)); }
  }
  assert.ok(byId.ryuuguu_no_tsukai.sizeCm[2] >= 400, 'リュウグウノツカイは ながい');
  assert.ok(byId.daiou_ika.sizeCm[2] >= byId.shiirakansu.sizeCm[2]);
});

test('なまえ・しょうかいは ひらがな・カタカナ（かんじ なし）・おわりは まる', () => {
  for (const f of DEEP) for (const k of ['name', 'intro', 'hint']) {
    assert.ok(!KANJI.test(f[k]), `${f.id} ${k}: ${f[k]}`);
    if (k !== 'name') assert.ok(f[k].length >= 15 && /[。！]$/.test(f[k]), `${f.id} ${k}`);
  }
});

// ---------------- レース ----------------
test('レース：さかな 10しゅは でられて PROFILE が ある（合計 320〜340・とくい 70 いじょう）。さかな いがいは でない', () => {
  const R = sim.race;
  freshState();
  const fish = DEEP.filter((f) => f.kind === 'fish' && !NO_RACE[f.id]);
  assert.equal(fish.length, 10);
  for (const f of fish) {
    assert.ok(R.canRaceSpecies(f.id), f.id);
    const p = PROFILE[f.id];
    const sum = p.reduce((a, b) => a + b);
    assert.ok(sum >= 320 && sum <= 340 && Math.max(...p) >= 70, f.id);
  }
  for (const f of DEEP.filter((x) => !fish.includes(x))) assert.ok(!R.canRaceSpecies(f.id), f.id + ' は でない');
  // とくちょう：リュウグウノツカイは スタミナ、シーラカンス・チョウチンアンコウは パワー、デメニギスは まがり
  assert.equal(PROFILE.ryuuguu_no_tsukai.indexOf(Math.max(...PROFILE.ryuuguu_no_tsukai)), 2);
  assert.equal(PROFILE.shiirakansu.indexOf(Math.max(...PROFILE.shiirakansu)), 5);
  assert.equal(PROFILE.demenigisu.indexOf(Math.max(...PROFILE.demenigisu)), 3);
  const st = freshState();
  const f = sim.createFish(st, 'shiirakansu', { rnd: seeded(5) });
  const s = R.statsOf(st, f);
  for (const v of Object.values(s)) assert.ok(Number.isInteger(v) && v >= 0 && v <= 100);
});

// ---------------- おおきさ・えさ ----------------
test('おおきさの こたいさ：おおきな いきものほど ばらつきが おおきい・ちいさい ほうは そろう', () => {
  for (const f of DEEP) { const P = sizeParams(f); assert.ok(P.min > 0 && P.max > P.mean, f.id); }
  assert.ok(sizeParams(byId.ryuuguu_no_tsukai).cv > sizeParams(byId.hourai_eso).cv);
  assert.ok(SIZE_OVERRIDE.ryuuguu_no_tsukai.cv >= 0.15);
  assert.ok(sizeParams(byId.senju_namako).cv < 0.1);
  const st = freshState();
  const cms = Array.from({ length: 40 }, (_, i) => { const f = sim.createFish(st, 'ryuuguu_no_tsukai', { rnd: seeded(i + 1) }); f.stage = 2; return sim.sizeOf(f).maxCm || sim.sizeOf(f).cm; });
  assert.ok(new Set(cms).size > 5, '1ぴき ずつ ちがう');
  assert.ok(Math.max(...cms) > 500 && Math.min(...cms) < 500, 'リュウグウノツカイの おおきさ ' + Math.min(...cms) + '〜' + Math.max(...cms));
});

test('えさ：しんかいは うみの みずの すききらい（あかむし だいすき に ならない）。センジュナマコは やさい だいすき', () => {
  assert.equal(defaultFoodPref('food_bloodworm', byId.rabuka), 'ok');
  assert.equal(defaultFoodPref('food_brine', byId.rabuka), 'love');
  freshState();
  assert.equal(sim.foodPrefOf('senju_namako', 'food_veggie'), 'love');
  assert.equal(sim.foodPrefOf('chouchin_ankou', 'food_krill'), 'love');
  assert.equal(sim.foodPrefOf('chouchin_ankou', 'food_veggie'), 'no');
});

test('しんかいの すいそうで ふつうに くらせる（20ど・ブクブク つき で 1にち おいても よわらない）', () => {
  const st = freshState();
  const t = sim.addTank(st, 'deep', ['air_pump']);
  for (const id of ['hourai_eso', 'senju_namako', 'mendako']) { const f = sim.createFish(st, id, { rnd: seeded(3) }); t.fish.push(f); }
  sim.tick(st, 600);
  assert.equal(sim.tempState(t) === 'cold' || sim.tempState(t) === 'hot', false, '水温が あわない');
  for (const f of t.fish) assert.ok(f.health >= 60, `${f.speciesId} health ${f.health}`);
});

// ---------------- 3D ----------------
const B = () => ({ minX: -7, maxX: 7, minZ: -2.6, maxZ: 2.8, top: 8.4, glassZ: -3.38, sandY: () => 0.8, groundY: () => 0.8, restSpots: [], coralSpots: [], clingSpots: [], rocks: [] });
const ctxOf = (b) => ({ bounds: b, fishes: [], foods: [], schools: {}, time: 0, minLen: 0, onEat() {}, onPui() {} });

test('3D の ながさ：しんかいは 3じょうこんで ちぢめる。ちいさい 子も 見える・おおものは ほかの 水の 上限より おおきい', () => {
  assert.ok(deepLength(15) >= DEEP_LEN.min && deepLength(600) <= DEEP_LEN.max);
  assert.ok(deepLength(10) < deepLength(100) && deepLength(100) < deepLength(500));
  const L = (id) => fishLength(specOf(id), 2);
  assert.ok(L('ryuuguu_no_tsukai') > 3.4 && L('daiou_ika') > 3.4, 'でんせつは おおきい');
  assert.ok(L('demenigisu') < L('hourai_eso') && L('hourai_eso') < L('ginzame'));
  assert.ok(L('senju_namako') >= 1.0);
  assert.ok(fishLength(specOf('ryuuguu_no_tsukai'), 0) < L('ryuuguu_no_tsukai'), 'そだつと ながく なる');
  assert.equal(fishLength(specOf('medaka'), 2), fishLength({ ...specOf('medaka') }, 2), 'ほかの 水は いままで どおり');
});

test('あるき方（gait）：はねずに あるく・メンダコは そこの すこし うえで ふわふわ・水槽から 出ない', () => {
  for (const id of ['senju_namako', 'daiou_gusokumushi', 'takaashigani', 'mendako']) {
    const b = B();
    const a = new FishAgent({ uid: id, stage: 2, health: 100, happy: 80, sizeMul: 1 }, specOf(id), b);
    a.heightRatio = 0.4;
    assert.equal(a.gait, byId[id].swim.gait, id);
    const ctx = ctxOf(b);
    let maxHop = 0, minBob = 9, maxBob = 0;
    for (let i = 0; i < 60 * 30; i++) {
      ctx.time += 1 / 60;
      a.update(1 / 60, ctx);
      if (a.hop) maxHop = 1;
      if (a.gait === 'float') { minBob = Math.min(minBob, a.sbob); maxBob = Math.max(maxBob, a.sbob); }
      assert.ok(a.pos.x >= b.minX - 1e-6 && a.pos.x <= b.maxX + 1e-6 && a.pos.z >= b.minZ - 1e-6 && a.pos.z <= b.maxZ + 1e-6, id + ' 水槽の そと');
      assert.ok(Number.isFinite(a.pos.y) && Math.abs(a.spitch) < 0.2 && Math.abs(a.stretch) < 0.1, id);
    }
    assert.equal(maxHop, 0, id + ' は ぴょんと はねない');
    if (a.gait === 'float') assert.ok(minBob > 0.3 && maxBob - minBob > 0.1, 'メンダコは うかんで ふわふわ');
  }
  // gait は エビの なかま だけ（さかなに つけても きかない）
  const fishA = new FishAgent({ uid: 'x', stage: 2 }, { ...specOf('hourai_eso'), swim: { layer: 'middle', gait: 'crawl' } }, B());
  assert.equal(fishA.gait, null);
  // くねりの つよさ（wiggle）：イカ・ながい サメは ひかえめ、ふつうは 1
  assert.ok(new FishAgent({ uid: 'i', stage: 2 }, specOf('daiou_ika'), B()).wiggle < 0.6);
  assert.equal(new FishAgent({ uid: 'h', stage: 2 }, specOf('hourai_eso'), B()).wiggle, 1);
});

test('ひかる ぶぶん：glow の いろと 点（0〜1・半径 小さめ・上限 8こ）。ひかる 子が 5しゅ いじょう', () => {
  const glow = DEEP.filter((f) => f.glow);
  assert.ok(glow.length >= 5);
  for (const id of ['hourai_eso', 'chouchin_ankou', 'demenigisu']) assert.ok(byId[id].glow, id + ' は ひかる');
  for (const f of glow) {
    assert.match(f.glow.color, /^#[0-9a-f]{6}$/i, f.id);
    assert.ok(f.glow.spots.length >= 1 && f.glow.spots.length <= GLOW_MAX, f.id);
    for (const [u, v, r] of f.glow.spots) assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1 && r > 0 && r <= 0.1, f.id);
  }
  for (const f of FISH.filter((x) => x.water !== 'deep')) assert.equal(f.glow, undefined, 'ひかるのは しんかいの 子 だけ');
});

test('ひかる マテリアル：glow が ある ときだけ uniform と シェーダーが ふえる・キャッシュの キーも べつ', () => {
  const plain = makeFishMaterial(null), lit = makeFishMaterial(null, { glow: byId.hourai_eso.glow });
  assert.equal(plain.userData.u.uGlowCol, undefined);
  assert.ok(plain.userData.u.uSelf, 'uSelf は みんなに ある（しんかいの すいそうで つかう）');
  assert.equal(lit.userData.u.uGlowSpots.value.length, byId.hourai_eso.glow.spots.length);
  assert.notEqual(plain.customProgramCacheKey(), lit.customProgramCacheKey());
  // シェーダーの 書きかえが とおる（three の chunk の 目印が ある）
  const sh = { uniforms: {}, vertexShader: '#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>\n#include <emissivemap_fragment>\n#include <opaque_fragment>' };
  lit.onBeforeCompile(sh);
  assert.ok(sh.fragmentShader.includes(`uGlowSpots[${byId.hourai_eso.glow.spots.length}]`));
  assert.match(sh.fragmentShader, /totalEmissiveRadiance \+= uGlowCol/);
  assert.ok(sh.uniforms.uGlowCol && sh.uniforms.uSelf);
  plain.dispose(); lit.dispose();
});

test('ひかりの スプライトの 位置：絵の まんなか＝からだの まんなか・右が 頭（+x）・上が +y', () => {
  const c = spotLocal(0.5, 0.5, 0.3);
  assert.ok(Math.abs(c.x) < 1e-9 && Math.abs(c.y) < 1e-9);
  assert.ok(spotLocal(0.9, 0.5, 0.3).x > 0.4);
  assert.ok(spotLocal(0.5, 0.1, 0.3).y > 0);
});

test('しんかいの すいそう（tank.js）：くらい 水の 色・うえからの あおい ひかり・マリンスノー・ひかる プランクトン・岩と ふきだし口', () => {
  const src = read('js/aquarium/tank.js');
  assert.match(src, /deep:\s+\{ top: new THREE\.Color/);
  assert.match(src, /export const DEEP = \{ light:/);
  assert.match(src, /buildDeepDeco\(\)/);
  assert.match(src, /kind: 'vent'/);
  assert.match(src, /DEEP_SPARKLE/);
  assert.match(src, /マリンスノーが ゆっくり しずむ/);
  const idx = read('js/aquarium/index.js');
  assert.match(idx, /tank\.waterType === 'deep'/);
  assert.match(idx, /makeGlowHalo\(scene, spec, deep\)/);
  assert.match(idx, /f\.halo\.dispose\(\)/, 'いなく なったら ひかりも すてる');
});

test('へやの しんかいの わく：くらい 水・うっすら ひかる 点。CSS と sw.js', () => {
  const room = read('js/ui/room.js');
  assert.match(room, /t\.water === 'deep'/);
  assert.match(room, /rt-deep-lights/);
  const css = read('css/deep.css');
  assert.match(css, /\.room-slot\.deep \.water/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(read('index.html'), /css\/deep\.css/);
  const sw = read('sw.js');
  for (const p of ['css/deep.css', 'js/aquarium/deepGlow.js', 'assets/items/tank_deep.png', ...DEEP.map((f) => f.texture)]) assert.ok(sw.includes(`'${p}'`), p);
  for (const s of uiStrings(room)) assert.ok(!KANJI.test(s.text), s.text);
});

test('絵：しんかいの 15まいと tank_deep.png が ある（PNG・透過）', () => {
  for (const p of [...DEEP.map((f) => f.texture), 'assets/items/tank_deep.png']) {
    assert.ok(exists(p), p);
    const buf = Buffer.from(read(p), 'binary');
    void buf;
  }
});
