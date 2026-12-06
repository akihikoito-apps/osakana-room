// v0.11 の テスト（しんかい たんけん係）：すいそう 6つで しんかい・レースが ひらく／しんかいの すいそうの プレゼント／
// せんすいかん（さいしょ むりょう・3000コイン・たりない とき）／出やすさ／レースを はしった 人／アナウンスは 1かいだけ／画面の 文字
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sim, S, freshState, seeded, read, exists, uiStrings, KANJI, ITEMS, FISH, balance } from './_lib.js';
import * as A from '../js/adventure.js';

const R = balance.ADVENTURE.deep;
const DP = () => sim.deep;
const deepFish = () => FISH.filter((f) => f.obtain === 'deep');

/** すいそうを n こに する（へやが いっぱいなら そうこへ） */
function tanksTo(st, n, water = 'fresh') {
  while (st.tanks.length + st.storage.length < n) assert.ok(sim.addTank(st, water, ['heater', 'air_pump']));
}
/** しんかいが ひらいた セーブ */
function opened(coins = 0) {
  const st = freshState({ coins });
  tanksTo(st, 6);
  sim.tick(st, 1);
  assert.ok(DP().isOpen(st));
  A.norm(st);
  return st;
}
/** まっている 子を おやすみすいそうへ（つぎを ひけるように） */
const clear = (st) => { st.adventure.catch = null; };

// ---------------- データ ----------------
test('しんかいの 数（3000・むりょう 1かい・6つ・★1なし・★5 は すくない・てんじょう）と データの 形', () => {
  assert.equal(R.price, 3000);
  assert.equal(R.freeFirst, 1);
  assert.equal(R.openTanks, 6);
  assert.equal(R.obtain, 'deep');
  const w = R.weights;
  assert.equal([1, 2, 3, 4, 5].reduce((a, r) => a + w[r], 0), 100);
  assert.equal(w[1], 0);
  assert.ok(w[5] < w[4] && w[4] < w[3] && w[5] <= 8, '★5 は なかなか 出ない');
  assert.equal(R.pity.minRarity, 4);
  assert.ok(R.pity.every >= 4);
  assert.equal(R.firstWeights[1] + R.firstWeights[2], 0, 'むりょうの 1かいは ★3いじょう');
  assert.ok(balance.ADVENTURE.places.some((p) => p.id === 'deep' && p.mode === 'deep'));
  assert.ok(balance.UNLOCK.deep && balance.UNLOCK.race);
  const it = ITEMS.find((i) => i.id === 'tank_deep');
  assert.ok(it);
  assert.equal(it.type, 'tank'); assert.equal(it.water, 'deep'); assert.equal(it.unlock, 'deep'); assert.equal(it.price, 1500);
  assert.deepEqual(it.includes, ['air_pump']);
  assert.ok(balance.WATERS.deep);
  assert.ok(deepFish().length >= 1, 'しんかいの いきもの（いきもの係）');
  for (const f of deepFish()) { assert.equal(f.water, 'deep'); assert.equal(f.price, null); assert.ok(f.rarity >= 2 && f.rarity <= 5, `${f.id} ★${f.rarity}`); }
  const sw = read('sw.js');
  for (const f of ['js/deep.js', 'js/ui/dive.js', 'css/dive.css']) { assert.ok(exists(f), f); assert.ok(sw.includes(`'${f}'`), f); }
  assert.match(read('index.html'), /<link rel="stylesheet" href="css\/dive\.css">/);
});

// ---------------- ひらく ----------------
test('すいそうが 6つで しんかい と レースが どうじに ひらく（5つ では ひらかない）。しんかいの すいそうを 1つ もらう', () => {
  const st = freshState();
  tanksTo(st, 5);
  assert.ok(!sim.tick(st, 1).some((e) => e.type === 'deepOpen'));
  assert.ok(!DP().isOpen(st)); assert.ok(!DP().raceOpen(st));
  assert.deepEqual(DP().progress(st), { now: 5, need: 6, left: 1 });
  tanksTo(st, 6);
  const ev = sim.tick(st, 1);
  assert.equal(ev.filter((e) => e.type === 'deepOpen').length, 1);
  assert.equal(ev.find((e) => e.type === 'deepOpen').race, true);
  assert.ok(st.unlocks.deep >= 1 && st.unlocks.race >= 1);
  assert.ok(sim.isUnlocked(st, 'race') && sim.isUnlocked(st, 'deep'));
  const g = ev.find((e) => e.type === 'gift' && e.key === 'deepTank');
  assert.ok(g);
  const all = st.tanks.concat(st.storage);
  assert.equal(all.filter((t) => t.water === 'deep').length, 1);
  assert.ok(g.stored, 'へやが いっぱい（6つ）なので そうこ');
  assert.equal(st.storage.find((t) => t.id === g.tankId)?.water, 'deep');
  assert.deepEqual(st.storage.find((t) => t.id === g.tankId).decor, ['air_pump']);
  assert.equal(st.notices.deep.race, true);
  assert.equal(st.notices.deep.tankId, g.tankId);
  assert.equal(sim.tankName(st, st.storage.find((t) => t.id === g.tankId)), 'しんかいの すいそう');
  // もう いちど しらべても ふえない
  for (let i = 0; i < 5; i++) { const e2 = sim.tick(st, 1); assert.ok(!e2.some((e) => e.type === 'deepOpen' || e.key === 'deepTank')); }
  assert.equal(st.tanks.concat(st.storage).filter((t) => t.water === 'deep').length, 1);
  // おみせで 2つめが かえる
  st.coins = 5000;
  assert.ok(sim.canBuyItem(st, 'tank_deep', st.tanks[0]).ok);
});

test('ゆめのすいそう・そうこ も かぞえる。へやに あきが あれば へやに おく。チュートリアル中は まつ', () => {
  const st = freshState({ tutorialDone: false });
  tanksTo(st, 4);
  assert.ok(sim.addTank(st, 'dream', []));
  tanksTo(st, 6);
  assert.ok(!sim.tick(st, 1).some((e) => e.type === 'deepOpen'), 'チュートリアル中は ひらかない');
  st.tutorial.done = true;
  // へやに 1つ あきを つくる（そうこへ）
  const t = st.tanks.find((x) => x.slot === 5);
  st.tanks = st.tanks.filter((x) => x !== t); t.slot = -1; st.storage.push(t);
  const ev = sim.tick(st, 1);
  assert.ok(ev.some((e) => e.type === 'deepOpen'));
  const g = ev.find((e) => e.key === 'deepTank');
  assert.equal(g.stored, false);
  assert.ok(st.tanks.some((x) => x.id === g.tankId && x.water === 'deep'));
});

test('すいそうの 上限で おけない ときは あとで もらう（ひらく のは さき）', () => {
  const st = freshState();
  tanksTo(st, sim.tankLimit());
  const ev = sim.tick(st, 1);
  assert.ok(ev.some((e) => e.type === 'deepOpen'));
  assert.ok(!ev.some((e) => e.key === 'deepTank'));
  assert.ok(!st.unlocks.deepTank);
  st.storage.pop();
  const ev2 = sim.tick(st, 1);
  assert.ok(ev2.some((e) => e.key === 'deepTank'));
  assert.ok(st.unlocks.deepTank);
});

test('レースを まえに はしった 人（stats.raceRun>0）は 6つ まえでも そのまま あそべる。アナウンスは しんかい だけ', () => {
  const st = freshState();
  st.stats.raceRun = 2;
  assert.ok(DP().raceOpen(st));
  sim.tick(st, 1);
  assert.ok(st.unlocks.race, 'unlocks.race を うめる');
  assert.ok(!st.notices.deep, 'おしらせ なし');
  tanksTo(st, 6);
  const ev = sim.tick(st, 1);
  assert.equal(ev.find((e) => e.type === 'deepOpen').race, false);
  assert.equal(st.notices.deep.race, false);
  // チュートリアル直後の あたらしい 人は まだ あそべない
  const nw = freshState();
  assert.ok(!DP().raceOpen(nw));
});

test('いま すでに 6つ ある 人：つぎに ひらいた とき（normalize）1かいだけ アナウンス。けしたら もう でない', () => {
  const st = freshState();
  tanksTo(st, 7);
  delete st.unlocks.deep; delete st.notices.deep;
  const init = sim.initialValues();
  const back = S.migrate(JSON.parse(JSON.stringify(st)), init);
  sim.normalize(back);
  assert.ok(back.unlocks.deep && back.unlocks.race && back.unlocks.deepTank);
  assert.ok(back.notices.deep);
  // 画面が けした あと（main.js の celebrateDeep）
  delete back.notices.deep;
  const again = S.migrate(JSON.parse(JSON.stringify(back)), init);
  sim.normalize(again);
  for (let i = 0; i < 3; i++) sim.tick(again, 1);
  assert.ok(!again.notices.deep, 'もう いちど でない');
  assert.equal(again.tanks.concat(again.storage).filter((t) => t.water === 'deep').length, 1);
});

// ---------------- せんすいかん ----------------
test('さいしょの 1かいは むりょう（★3いじょう）→ つぎは 3000コイン へる', () => {
  const st = opened(0);
  assert.equal(A.deepFreeLeft(st), 1);
  assert.equal(A.diveCost(st), 0);
  assert.equal(A.badge(st) === 'new' || A.badge(st) === 'deepFree', true);
  let c = A.canDive(st);
  assert.ok(c.ok && c.free);
  const r = A.dive(st, seeded(5));
  assert.ok(r.ok); assert.equal(r.free, true); assert.equal(r.price, 0);
  assert.ok(r.rarity >= 3, 'むりょうは ★3いじょう');
  assert.equal(r.spec.obtain, 'deep');
  assert.equal(st.coins, 0);
  assert.ok(st.unlocks.deepFree);
  assert.equal(st.adventure.catch.mode, 'deep');
  assert.ok(st.dex[r.spec.id], 'ずかんに のる');
  assert.equal(st.stats.deepDive, 1);
  // まっている 子が いる あいだは もぐれない
  assert.equal(A.canDive(st).reason, 'pending');
  clear(st);
  assert.equal(A.deepFreeLeft(st), 0);
  assert.equal(A.diveCost(st), 3000);
  st.coins = 3500;
  c = A.canDive(st);
  assert.ok(c.ok && !c.free && c.price === 3000);
  const r2 = A.dive(st, seeded(9));
  assert.ok(r2.ok); assert.equal(r2.price, 3000);
  assert.equal(st.coins, 500);
  assert.equal(st.stats.deepDive, 2);
});

test('コインが たりない ときは もぐれない（へらない・あと いくら）。ひらく まえも だめ', () => {
  const st = opened(0);
  st.unlocks.deepFree = 1;
  st.coins = 2999;
  const c = A.canDive(st);
  assert.equal(c.ok, false); assert.equal(c.reason, 'coins'); assert.equal(c.need, 1);
  const r = A.dive(st, seeded(1));
  assert.equal(r.ok, false);
  assert.equal(st.coins, 2999);
  assert.equal(st.adventure.catch, null);
  const nw = freshState({ coins: 99999 });
  assert.equal(A.canDive(nw).reason, 'closed');
  assert.ok(!A.canEnter(nw));
});

test('しんかいは ぼうけん（ハート 300）が まだでも あそべる・ぼうけん画面に はいれる', () => {
  const st = opened(0);
  assert.ok(!A.isOpen(st));
  assert.ok(A.canEnter(st));
  assert.ok(A.badge(st));
  assert.ok(A.canDive(st).ok);
  // つり・ガサガサは まだ
  assert.equal(A.canFish(st).reason, 'closed');
});

test('出やすさ：たくさん もぐると だいたい 重みの とおり（★1 なし・★5 は すくない）。5かいめは ★4いじょう', () => {
  const st = opened(0);
  st.unlocks.deepFree = 1;
  const rnd = seeded(2026);
  const cnt = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const N = 6000;
  let streak = 0, maxStreak = 0;
  for (let i = 0; i < N; i++) {
    st.coins = 3000;
    const r = A.dive(st, rnd);
    assert.ok(r.ok);
    cnt[r.rarity]++;
    streak = r.rarity >= 4 ? 0 : streak + 1;
    maxStreak = Math.max(maxStreak, streak);
    clear(st);
  }
  assert.equal(cnt[1], 0);
  // てんじょう こみ なので ★4・★5 は 重みより すこし おおい
  const pct = (r) => (cnt[r] / N) * 100;
  assert.ok(pct(5) > 4 && pct(5) < 10, `★5 ${pct(5)}%`);
  assert.ok(pct(4) > 20 && pct(4) < 35, `★4 ${pct(4)}%`);
  assert.ok(pct(2) > 25 && pct(2) < 40, `★2 ${pct(2)}%`);
  assert.ok(pct(3) > 25 && pct(3) < 40, `★3 ${pct(3)}%`);
  assert.ok(maxStreak <= R.pity.every - 1, `★4いじょうが ${maxStreak}かい つづけて 出なかった`);
  // キラキラ（1%）と おおきさ：いまの 入手と おなじ しくみ（sim.createFish → js/size.js）
  const st2 = opened(0);
  st2.unlocks.deepFree = 1;
  let shiny = 0;
  const sizes = new Set();
  for (let i = 0; i < 3000; i++) {
    st2.coins = 3000;
    const r = A.dive(st2, rnd);
    if (r.fish.shiny) shiny++;
    if (Number.isFinite(r.fish.sizeZ)) sizes.add(r.fish.sizeZ);
    clear(st2);
  }
  assert.ok(shiny > 5 && shiny < 70, `キラキラ ${shiny}/3000`);
  assert.ok(sizes.size > 10, 'おおきさに こたいさ');
});

test('手に入れた 子は つり・ガサガサと おなじ placeCatch：しんかいの すいそうへ・なければ おやすみすいそう', () => {
  const st = opened(0);
  const r = A.dive(st, seeded(3));
  const deepT = st.tanks.concat(st.storage).find((t) => t.water === 'deep');
  // そうこに ある ときは へやの すいそうが ない → おやすみ
  assert.equal(A.catchTargets(st).length, st.tanks.filter((t) => t.water === 'deep').length);
  if (st.storage.includes(deepT)) {
    st.storage = st.storage.filter((t) => t !== deepT);
    const k = st.tanks.findIndex((t) => t.slot === 5);
    const old = st.tanks[k]; old.slot = -1; st.storage.push(old);
    deepT.slot = 5; st.tanks.push(deepT);
  }
  const tg = A.catchTargets(st);
  assert.equal(tg.length, 1);
  assert.ok(tg[0].ok, JSON.stringify(tg[0]));
  const p = A.placeCatch(st, deepT.id);
  assert.ok(p.ok); assert.equal(p.where, 'tank');
  assert.ok(deepT.fish.some((f) => f.uid === r.fish.uid));
  // つぎは おやすみすいそうへ
  st.coins = 3000;
  A.dive(st, seeded(4));
  const p2 = A.placeCatch(st, 'box');
  assert.ok(p2.ok); assert.equal(p2.where, 'box');
});

// ---------------- 画面 ----------------
test('画面：ひらがな・カタカナ だけ・レースの かぎ・アナウンスの じゅんばん', () => {
  for (const f of ['js/deep.js', 'js/ui/dive.js']) for (const s of uiStrings(read(f))) assert.ok(!KANJI.test(s.text), `${f}:${s.line} ${s.text}`);
  const adv = read('js/ui/adventure.js');
  for (const s of uiStrings(adv)) assert.ok(!KANJI.test(s.text), `adventure:${s.line} ${s.text}`);
  const race = read('js/ui/race.js');
  assert.match(race, /すいそう \$\{p\.now\}／\$\{p\.need\}/, 'かぎの マスに「すいそう ○／6」');
  assert.match(race, /raceOpen\(\)/);
  const main = read('js/main.js');
  assert.match(main, /function celebrateDeep\(\)/);
  assert.match(main, /state\.notices\?\.autoCare \|\| G\.screen !== 'room'/, 'おせわきの あんないが さき');
  assert.match(main, /しんかい たんけん と\\nさかな レースが\\nあそべるように なったよ！/);
  assert.match(main, /delete state\.notices\.deep/);
  for (const s of uiStrings(main)) assert.ok(!KANJI.test(s.text), `main:${s.line} ${s.text}`);
  const dive = read('js/ui/dive.js');
  for (const w of ['まっくらな うみの そこを', 'サーチライトで てらすと…', 'あれ？ なにかが ひかった…！']) assert.ok(dive.includes(w), w);
});
