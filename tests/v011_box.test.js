// v0.11 おやすみ・ずかん係：おやすみすいそうの 上限（エリアごと 20）・21ぴき目で ペットショップへ・ぜんぶの 入り口・
// ずかんの きろくは のこる・こえている 古い セーブ・ずかんに ぜんぶの しゅるい・キラキラ マーク
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState, sim, S, FISH, balance, read, walk, rel, uiStrings, KANJI, addFish } from './_lib.js';
import * as A from '../js/adventure.js';
import * as IAP from '../js/iap.js';

const byId = Object.fromEntries(FISH.map((f) => [f.id, f]));
const LIMIT = balance.BOX.perWater;
/** おやすみに その しゅるいを n ひき（ちょくせつ。古い セーブの かわり にも） */
function fill(st, id, n, extra = {}) {
  for (let i = 0; i < n; i++) {
    const f = sim.createFish(st, id, { source: 'shop', rnd: () => 0.5 });
    Object.assign(f, { shiny: false }, extra);
    f.boxedAt = 0;
    sim.addDex(st, f);
    st.box.push(f);
  }
  return st.box;
}
/** つり・ガサガサ・しんかいの まっている こ */
function catchOf(st, id, mode = 'fishing', extra = {}) {
  const f = sim.createFish(st, id, { source: mode, rnd: () => 0.5 });
  Object.assign(f, { shiny: false }, extra);
  const first = sim.addDex(st, f);
  st.adventure = { ...(st.adventure || {}), catch: { mode, fish: f, first, day: 1 } };
  return f;
}
const seaId = FISH.find((f) => f.obtain === 'fishing').id;
const pondId = FISH.find((f) => f.obtain === 'gasagasa').id;

test('上限：balance.js BOX.perWater＝20・エリアは その こ の water（ゆめは dream）・とくべつは かぞえない', () => {
  const st = freshState();
  assert.equal(LIMIT, 20);
  assert.equal(sim.boxLimit(), 20);
  for (const r of [1, 2, 3, 4, 5]) assert.ok(balance.BOX.sell[r] > 0);
  fill(st, 'medaka', 20);
  fill(st, seaId, 3);
  assert.equal(sim.boxCount(st, 'fresh'), 20);
  assert.equal(sim.boxCount(st, 'salt'), 3);
  assert.equal(sim.boxFits(st, sim.createFish(st, 'medaka')), false);
  assert.equal(sim.boxFits(st, sim.createFish(st, seaId)), true, 'エリアが ちがえば はいる');
  assert.equal(sim.boxWaterOf(sim.createFish(st, 'dream_fish')), 'dream');
  const p = sim.createFish(st, 'gold_goldfish', { source: 'premium' });
  assert.equal(sim.boxFits(st, p), true, 'とくべつは いっぱいでも はいる');
  assert.equal(sim.boxAdmit(st, p).where, 'box');
  assert.equal(sim.boxCount(st, 'fresh'), 20, 'とくべつは かぞえない');
  assert.ok(!sim.boxSellChoices(st, sim.createFish(st, 'medaka')).includes(p), 'とくべつは えらべない');
  assert.equal(sim.sellCoins(p), null);
});

test('21ぴき目：いっぱいなら boxFull（なにも かわらない）→ えらんだ こが ペットショップへ・コイン・ずかんは のこる', () => {
  const st = freshState();
  fill(st, 'medaka', 20);
  const t = st.tanks[0];
  const f = addFish(st, 'guppy', t);
  const coins0 = st.coins, n0 = st.box.length;
  const c = sim.toBox(st, t, f.uid);
  assert.equal(c.ok, false);
  assert.equal(c.reason, 'boxFull');
  assert.equal(c.count, 20); assert.equal(c.max, 20);
  assert.ok(t.fish.includes(f), 'いっぱいの ときは うつさない');
  assert.equal(st.box.length, n0);
  assert.equal(sim.boxSellChoices(st, f).length, 21, 'あたらしい こも ふくめて 21ぴき');
  assert.equal(sim.boxSellChoices(st, f)[0], f, 'あたらしい こが さいしょ');
  // ちがう エリアの こは えらべない
  fill(st, seaId, 1);
  assert.equal(sim.toBox(st, t, f.uid, { sellUid: st.box[st.box.length - 1].uid }).reason, 'badSell');
  st.box.pop();
  // おやすみの こを 1ぴき えらぶ → その こが おみせへ・f が はいる
  const g = st.box[3];
  const want = sim.sellCoins(g);
  const r = sim.toBox(st, t, f.uid, { sellUid: g.uid });
  assert.ok(r.ok);
  assert.equal(r.where, 'box');
  assert.equal(r.sold.fish, g);
  assert.equal(st.coins - coins0, want);
  assert.ok(!st.box.includes(g) && st.box.includes(f));
  assert.equal(sim.boxCount(st, 'fresh'), 20, '上限は こえない');
  assert.ok(st.dex.medaka, 'ゆずっても ずかんの きろくは のこる');
  assert.equal(st.stats.boxSell, 1);
  // あたらしい こ じしんを えらぶ → すいそうから おみせへ（おやすみは かわらない）
  const h = addFish(st, 'neon_tetra', t);
  const r2 = sim.toBox(st, t, h.uid, { sellUid: h.uid });
  assert.equal(r2.where, 'shop');
  assert.ok(!t.fish.includes(h) && !st.box.includes(h));
  assert.equal(sim.boxCount(st, 'fresh'), 20);
  assert.ok(st.dex.neon_tetra, 'おみせへ いっても ずかんは のこる');
});

test('コイン：レア度 × キラキラ ×3 × おうかん ×1.5・おみせの しゅるいは ねだんの はんぶん まで・ゆめは 0', () => {
  const st = freshState();
  const mk = (id, extra = {}) => Object.assign(sim.createFish(st, id, { rnd: () => 0.5 }), { shiny: false, sizeZ: 0 }, extra);
  const sea5 = FISH.find((f) => f.obtain === 'fishing' && f.rarity === 5);
  if (sea5) {
    assert.equal(sim.sellCoins(mk(sea5.id)), balance.BOX.sell[5]);
    assert.equal(sim.sellCoins(mk(sea5.id, { shiny: true })), balance.BOX.sell[5] * 3);
  }
  // おみせで かって ゆずっても もうからない（キラキラ・おうかんでも）
  for (const sp of FISH.filter((f) => f.price != null)) {
    const c = sim.sellCoins(mk(sp.id, { shiny: true, sizeZ: 3, stage: 2 }));
    assert.ok(c <= sp.price / 2 + 1e-9, `${sp.id} ${c} ≦ ${sp.price}/2`);
  }
  // つりの きたいち（えさ 1こ 100）を こえない
  const W = balance.ADVENTURE.fishing.weights;
  const ev = [1, 2, 3, 4, 5].reduce((a, r) => a + (W[r] / 100) * balance.BOX.sell[r], 0);
  assert.ok(ev < balance.ADVENTURE.fishing.baitPrice / 2, `つりの きたいち ${ev}`);
  assert.equal(sim.sellCoins(mk('dream_fish')), 0);
});

test('入り口：つり・ガサガサ・しんかい（placeCatch）は いっぱいなら まって いる まま → えらぶと はいる／おみせへ', () => {
  for (const [id, mode] of [[seaId, 'fishing'], [pondId, 'gasagasa']]) {
    const st = freshState();
    const w = byId[id].water;
    fill(st, id, 20);
    const f = catchOf(st, id, mode);
    const r = A.placeCatch(st, 'box');
    assert.equal(r.ok, false, mode);
    assert.equal(r.reason, 'boxFull');
    assert.equal(r.water, w);
    assert.equal(st.adventure.catch.fish, f, 'やめたら まって いる まま（きえない）');
    assert.equal(sim.boxCount(st, w), 20);
    // あたらしい こを えらぶ → おみせへ・catch は おわり・ずかんは のこる
    const coins0 = st.coins;
    const r2 = A.placeCatch(st, 'box', { sellUid: f.uid });
    assert.ok(r2.ok);
    assert.equal(r2.where, 'shop');
    assert.equal(st.adventure.catch, null);
    assert.ok(st.coins > coins0);
    assert.ok(st.dex[id]);
    assert.equal(sim.boxCount(st, w), 20);
    // おやすみの こを えらぶ → あたらしい こが はいる
    const f2 = catchOf(st, id, mode);
    const old = st.box[0];
    const r3 = A.placeCatch(st, 'box', { sellUid: old.uid });
    assert.equal(r3.where, 'box');
    assert.ok(st.box.includes(f2) && !st.box.includes(old));
    assert.equal(sim.boxCount(st, w), 20);
  }
  // しんかい（mode 'deep'）も おなじ placeCatch を とおる
  const deep = FISH.find((f) => f.water === 'deep');
  if (deep) {
    const st = freshState();
    fill(st, deep.id, 20);
    catchOf(st, deep.id, 'deep');
    assert.equal(A.placeCatch(st, 'box').reason, 'boxFull');
  }
});

test('入り口：sim.giveCreature（へやの すいそう → おやすみ）・おみせ（へやに いれる だけ）・とくべつ（iap）・ゆめ', () => {
  const st = freshState();
  const t = st.tanks[0];
  // へやに あきが あれば すいそう
  const a = sim.createFish(st, 'medaka');
  assert.equal(sim.giveCreature(st, a, { tankId: t.id }).where, 'tank');
  // へやが いっぱい・おやすみも いっぱい → boxFull
  while (sim.canBuyFish(st, 'medaka', t).ok || sim.canBuyFish(st, 'medaka', t).reason === 'coins') { st.coins = 99999; if (!sim.buyFish(st, 'medaka', t).ok) break; }
  fill(st, 'medaka', 20);
  const b = sim.createFish(st, 'medaka');
  const r = sim.giveCreature(st, b);
  assert.equal(r.reason, 'boxFull');
  assert.ok(!st.box.includes(b));
  assert.equal(sim.giveCreature(st, b, { sellUid: st.box[0].uid }).where, 'box');
  assert.equal(sim.boxCount(st, 'fresh'), 20);
  // おみせ：へやの すいそうに いれるだけ（いっぱいなら かえない）。おやすみは ふえない
  const n = st.box.length;
  assert.equal(sim.buyFish(st, 'medaka', t).ok, false);
  assert.equal(st.box.length, n);
  // とくべつ（お金を はらった こ）：おやすみが いっぱいでも はいる・かずに いれない
  IAP.setProvider(IAP.createTestProvider({ store: { get: () => [], set() {} }, delayMs: 0 }));
  const p = IAP.PRODUCTS.find((x) => byId[x.speciesId]?.water === 'fresh');
  if (p) {
    const g = IAP.grant(st, p.id, 'tx-box-1');
    assert.ok(g.ok);
    assert.ok(sim.allCreatures(st).includes(g.fish));
    assert.equal(sim.boxCount(st, 'fresh'), 20);
  }
});

test('入り口：おやすみへ いれる コードは sim.boxAdmit だけ（ほかで state.box に push しない）', () => {
  const bad = [];
  for (const abs of walk('js', (p) => p.endsWith('.js'))) {
    const p = rel(abs);
    const src = read(p);
    src.split('\n').forEach((line, i) => {
      if (/^\s*\/\//.test(line)) return;
      if (/(state|st|s)\.box(\s*\|\|=\s*\[\]\))?\.push\(|\(state\.box \|\|= \[\]\)\.push\(/.test(line) && !(p === 'js/sim.js' && /state\.box\.push\(f\)/.test(line))) bad.push(`${p}:${i + 1}`);
    });
  }
  assert.deepEqual(bad, []);
  assert.match(read('js/ui/adventure.js'), /boxSellAsk/);
  assert.match(read('js/ui/box.js'), /G\.boxSellAsk = boxSellAsk/);
});

test('ゆめ：おやすみの ゆめも 20ぴき・えらんだ こは えに もどる（コイン なし）', () => {
  const st = freshState();
  const t = sim.addTank(st, 'dream', []);
  const art = 'data:image/png;base64,' + 'A'.repeat(100);
  const info = { art, kind: 'fish', name: 'ゆめ' };
  const made = [];
  for (let i = 0; i < 6; i++) made.push(sim.dream.addCreature(st, t, info));
  for (let i = 0; i < 20; i++) { const f = sim.createFish(st, 'dream_fish'); f.dream = { art, kind: 'fish', base: null, speed: 'normal', size: 'm', name: '', made: 1 }; st.box.push(f); }
  const f = t.fish[0];
  assert.equal(sim.toBox(st, t, f.uid).reason, 'boxFull');
  const coins = st.coins;
  const r = sim.toBox(st, t, f.uid, { sellUid: st.box[0].uid });
  assert.ok(r.ok && r.sold.dream);
  assert.equal(st.coins, coins);
  assert.equal(sim.boxCount(st, 'dream'), 20);
});

test('古い セーブ：20ぴきを こえて いても けさない（migrate・normalize）・いれる たびに 1ぴき ゆずる（ふえない）', () => {
  const st = freshState();
  fill(st, 'medaka', 25);
  const init = sim.initialValues();
  const back = S.migrate(JSON.parse(JSON.stringify(st)), init);
  sim.normalize(back);
  assert.equal(back.box.length, 25, 'けさない');
  assert.deepEqual(sim.boxOver(back), [{ water: 'fresh', count: 25, max: 20 }]);
  const t = back.tanks[0];
  const f = addFish(back, 'guppy', t);
  assert.equal(sim.toBox(back, t, f.uid).reason, 'boxFull');
  assert.equal(sim.boxSellChoices(back, f).length, 26);
  assert.ok(sim.toBox(back, t, f.uid, { sellUid: back.box[0].uid }).ok);
  assert.equal(sim.boxCount(back, 'fresh'), 25, 'いれる 1 ＝ ゆずる 1 で ふえない');
  // じぶんで へらせる（boxSell）
  assert.ok(sim.boxSell(back, back.box[0].uid).ok);
  assert.equal(sim.boxCount(back, 'fresh'), 24);
  // うみの エリアは ふつうに はいる
  assert.equal(sim.boxFits(back, sim.createFish(back, seaId)), true);
});

test('ずかん：fish.js の ゆめ用 いがいの ぜんぶが どこかの エリアに のる（つり・ガサガサ・とくべつ・しんかい も）', () => {
  freshState();
  const list = sim.dexList();
  const ids = new Set(list.map((f) => f.id));
  for (const sp of FISH) {
    if (sp.hidden || sp.obtain === 'dream') { assert.ok(!ids.has(sp.id), `${sp.id} は のせない`); continue; }
    assert.ok(ids.has(sp.id), `${sp.id}（${sp.obtain || 'shop'}）が ずかんに ない`);
    assert.ok(sim.dexAreas().includes(sp.water), `${sp.id} の エリア ${sp.water}`);
    assert.ok(sim.dexList(sp.water).some((f) => f.id === sp.id));
  }
  for (const o of ['fishing', 'gasagasa', 'premium']) assert.ok(list.some((f) => f.obtain === o), o);
  assert.deepEqual(sim.dexAreas().slice(0, 3), ['fresh', 'salt', 'pond']);
  if (FISH.some((f) => f.water === 'deep')) assert.ok(sim.dexAreas().includes('deep'), 'しんかいの タブ');
  // 画面も sim.dexList と sim.dexAreas を つかう（price で しぼらない）
  const ui = read('js/ui/dex.js');
  assert.match(ui, /sim\.dexList/);
  assert.match(ui, /sim\.dexAreas/);
  assert.doesNotMatch(ui, /FISH\.filter\(\(f\) => f\.price != null\)/);
});

test('ずかん：いちど 手に入れたら きろくは ずっと のこる・古い セーブで いま いる こ・キラキラも うめる', () => {
  const st = freshState();
  const f = catchOf(st, seaId, 'fishing', { shiny: true });
  assert.equal(st.dex[seaId].shiny, 1);
  fill(st, seaId, 19);
  A.placeCatch(st, 'box');
  const g = catchOf(st, seaId);
  A.placeCatch(st, 'box', { sellUid: f.uid });
  assert.ok(!sim.allCreatures(st).includes(f));
  assert.equal(st.dex[seaId].shiny, 1, 'キラキラの こを ゆずっても マークは のこる');
  assert.ok(g);
  // 古い セーブ：ずかんに ない のに いる こ → うめる（へらさない）
  const old = JSON.parse(JSON.stringify(st));
  delete old.dex[pondId];
  const p = sim.createFish(st, pondId); p.shiny = true; old.box.push(JSON.parse(JSON.stringify(p)));
  old.dex[seaId].shiny = 0;
  const back = S.migrate(old, sim.initialValues());
  sim.normalize(back);
  assert.ok(back.dex[pondId], 'いる こ の しゅるいは ずかんに')
  assert.equal(back.dex[pondId].shiny, 1);
  assert.ok(back.dex[seaId].shiny >= 0);
});

test('キラキラ マーク：dex[id].shiny > 0 で いちらん・くわしい 画面の 両方に ✨', () => {
  const ui = read('js/ui/dex.js');
  assert.match(ui, /d\.shiny > 0/);
  assert.match(ui, /dex-shiny/);
  assert.match(ui, /detail[\s\S]*badges\(f\.id\)/, 'くわしい 画面にも しるし');
  assert.match(ui, /キラキラの こを てに いれたよ/);
  assert.match(read('css/size.css'), /\.dex-item \.dex-shiny/);
  assert.match(read('css/play.css'), /\.dex-pic \.dex-shiny/);
});

test('画面の 文字（box.js・dex.js）は ひらがな・カタカナ だけ・「うる」は つかわない', () => {
  for (const p of ['js/ui/box.js', 'js/ui/dex.js']) {
    const bad = uiStrings(read(p)).filter((s) => KANJI.test(s.text)).map((s) => `${p}:${s.line} ${s.text}`);
    assert.deepEqual(bad, []);
    assert.ok(!uiStrings(read(p)).some((s) => /うる[？。よ]|うります|うった/.test(s.text)), `${p} に「うる」`);
  }
  const box = read('js/ui/box.js');
  for (const w of ['いっぱいだよ', 'おみせやさんに おねがい', 'ずかんの きろくは ずっと のこるよ', 'ちょっと まって！', 'えに もどす', 'ほんとうに']) assert.ok(box.includes(w), w);
});
