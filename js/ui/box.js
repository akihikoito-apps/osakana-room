// おやすみすいそう（v0.5 ゲーム係）：ポケモンの ボックスの ように 生きものを そのまま あずけておく ところ。
// - 入口：へやの「💤 おやすみすいそう」・すいそう画面の 魚カードの「おやすみすいそうへ」（G.toBoxAsk）
// - 中では 時間が すすまない（sim.tick は 水槽しか 見ない）。もどすのは 水が あって あきの ある 水槽だけ。
// v0.11 おやすみ・ずかん係：エリア（かわ・うみ・いけ・ゆめ・しんかい）ごとに 20ぴき まで（sim.boxLimit）。
// - いっぱいの とき：G.boxSellAsk(f, { from }) →「いっぱいだよ…」→ あたらしい 子も ふくめた 21ぴきから 1ぴき えらぶ →
//   たしかめる（キラキラ・おうかん・★4いじょう・なつき ハート4いじょう は もう いちど）。えらんだ uid か null（やめる）を かえす。
//   state は さわらない。よぶ がわが sim.toBox / A.placeCatch / sim.giveCreature に { sellUid } で わたす。
// - ゆずった あとの ことば：G.boxSoldToast(sold)。画面の ことばは「うる」を つかわず「おみせやさんに おねがい する」。
// - ゆめの 子は コイン なしで「えに もどす」。とくべつ（課金）の 子は かずに 入れない・えらべない。
import { $, el, toast, dialog, STAGE_LABEL } from './common.js';

let G = null;
let filter = 'all';          // all か 水の しゅるい（fresh・salt・pond … WATERS）

// 水の なまえは balance の WATERS（かわ・うみ・いけ … これから ふえる）
const wname = (w) => G.sim.balance().WATERS?.[w]?.name || { fresh: 'かわ', salt: 'うみ' }[w] || 'みず';
const WATER_IC = { fresh: '🌿', salt: '🌊', pond: '🪷', dream: '🌙', deep: '🔦' };
const KIND_IC = { fish: '🐟', shrimp: '🦐', snail: '🐚' };
const WATER_ORDER = ['fresh', 'salt', 'pond', 'deep', 'dream'];

export function init(g) {
  G = g;
  G.addScreen('box', { show, hide() {} });
  G.toBoxAsk = toBoxAsk;
  G.boxSellAsk = boxSellAsk;
  G.boxSoldToast = soldToast;
  const nav = () => { const b = $('#room-nav [data-go="box"]'); if (b) b.hidden = !G.state.tutorial.done; };
  nav();
  G.on('screen', nav);
  G.on('tutorialDone', nav);
  G.on('changed', () => { if (G.screen === 'box') render(); });
}

function show() { $('#toasts').replaceChildren(); render(); }   // まえの 画面の おしらせは けす

const spOf = (f) => G.data.fishById[f.speciesId] || {};
// v0.8 ゆめ係：ゆめの いきものは かいた 絵と なまえ（ゆめのすいそう にだけ もどせる。sim の canFromBox が 水で はじく）
const picOf = (f) => f.dream?.art || spOf(f).texture;
const nameOf = (f) => (G.sim.nameOf ? G.sim.nameOf(f) : spOf(f).name) || '';
const areaOf = (f) => (G.sim.boxWaterOf ? G.sim.boxWaterOf(f) : spOf(f).water);
const isDreamFish = (f) => areaOf(f) === 'dream';
const heartN = (f) => Math.max(0, Math.min(5, Math.floor((f.natsuki || 0) / (G.sim.balance().BOND?.heartStep || 20))));

/** もどせない わけ（やさしい ことば） */
function reasonText(r, f) {
  const sp = spOf(f);
  switch (r.reason) {
    case 'water': return `${wname(sp.water)}の いきもの だよ`;
    case 'full': return 'いっぱい だよ';
    case 'snailFull': return 'かいが いっぱい だよ';
    case 'needs': return `${G.sim.data().itemById[r.item]?.name || ''}が いるよ`;
    default: return 'もどせないよ';
  }
}

/** えの すみの しるし（キラキラ・おうかん） */
function marks(f) {
  const out = [];
  if (f.shiny) out.push(el('span', { class: 'bx-mk shiny', title: 'キラキラ', text: '✨' }));
  if (G.sim.sizeOf?.(f)?.crown) out.push(el('span', { class: 'bx-mk crown', title: 'おうかん', text: '👑' }));
  return out;
}
const picEl = (f, cls = 'pic') => el('div', { class: cls + (f.dream ? ' dream' : '') },
  el('img', { src: picOf(f), alt: '', onerror: (e) => { e.target.replaceWith(el('span', { class: 'pic-alt', text: KIND_IC[spOf(f).kind] || '🐟' })); } }), ...marks(f));

function render() {
  const s = G.state, sim = G.sim;
  const box = s.box || [];
  const max = sim.boxLimit();
  // タブ（ぜんぶ・かわ・うみ … あずけている エリアは かならず 出す）
  const tabs = $('#box-tabs');
  const all = Object.keys(sim.balance().WATERS || { fresh: 1, salt: 1 });
  const waters = WATER_ORDER.filter((w) => all.includes(w)).concat(all.filter((w) => !WATER_ORDER.includes(w)))
    .filter((w) => w === 'fresh' || w === 'salt' || box.some((f) => areaOf(f) === w));
  if (filter !== 'all' && !waters.includes(filter)) filter = 'all';
  tabs.replaceChildren(...[['all', 'ぜんぶ'], ...waters.map((w) => [w, `${WATER_IC[w] || '💧'} ${wname(w)}`])].map(([k, lb]) =>
    el('button', { class: 'tab' + (filter === k ? ' on' : ''), text: lb, onclick: () => { filter = k; render(); } })));
  // かず：ぜんぶ＝あずかって いる かず、エリア＝その エリアの かず／20（とくべつは べつに）
  const cnt = $('#box-count');
  if (filter === 'all') cnt.replaceChildren(`${box.length}ひき あずかって いるよ`, el('span', { class: 'bx-rule', text: `（1つの エリア ${max}ぴき まで）` }));
  else {
    const n = sim.boxCount(s, filter);
    const special = box.filter((f) => areaOf(f) === filter && sim.boxExempt(f)).length;
    const tail = special ? `（＋とくべつ ${special}）` : '';
    cnt.className = 'rate' + (n > max ? ' bx-over' : n >= max ? ' bx-full' : '');
    cnt.textContent = n > max ? `ぎゅうぎゅうだよ ${n}／${max}${tail}`
      : n >= max ? `いっぱい ${n}／${max}${tail}` : `${n}／${max}ひき${tail}`;
  }
  if (filter === 'all') cnt.className = 'rate';
  // あたらしく あずけた じゅん
  const list = box.slice().reverse().filter((f) => filter === 'all' || areaOf(f) === filter);
  const grid = $('#box-list');
  if (!box.length) {
    grid.replaceChildren(el('div', { class: 'box-empty' },
      el('div', { class: 'be-ic', text: '💤' }),
      el('div', { text: 'まだ だれも いないよ' }),
      el('div', { class: 'small', text: 'すいそうで さかなを タップして「おやすみすいそうへ」を おすと あずけられるよ。そのままの すがたで まっていてくれるよ。' })));
    return;
  }
  if (!list.length) { grid.replaceChildren(el('div', { class: 'box-empty' }, el('div', { text: `${wname(filter)}の いきものは いないよ` }))); return; }
  const over = filter !== 'all' && sim.boxCount(s, filter) > max;
  grid.replaceChildren(...(over ? [el('div', { class: 'bx-over-note', text: `いまは ${max}ぴきより おおいよ。いまいる こは このままで だいじょうぶ。あたらしい こを いれる ときだけ、1ぴき おみせやさんに おねがい して いれかえてね。さかなを タップしても おねがい できるよ` })] : []), ...list.map((f) => {
    const sp = spOf(f);
    const canAny = sim.boxTargets(s, f.uid).some((x) => x.ok);
    return el('button', { class: 'box-item' + (canAny ? '' : ' no-room'), 'data-uid': f.uid, onclick: () => pick(f) },
      picEl(f),
      el('div', { class: 'nm', text: nameOf(f) }),
      el('div', { class: 'bx-tags' },
        el('span', { class: 'bx-stage s' + f.stage, text: STAGE_LABEL[f.stage] }),
        el('span', { class: 'water-tag ' + sp.water, text: wname(areaOf(f)) }),
        sim.boxExempt(f) ? el('span', { class: 'bx-special', text: 'とくべつ' }) : null));
  }));
}

/** なつきの ハート（0〜5） */
function heartsOf(f) {
  const n = heartN(f);
  return el('span', { class: 'c-hearts bx-hearts' }, ...Array.from({ length: 5 }, (_, i) => el('i', { class: i < n ? 'on' : '' })));
}

async function pick(f) {
  const s = G.state, sim = G.sim, sp = spOf(f);
  const targets = sim.boxTargets(s, f.uid);
  const ok = targets.filter((x) => x.ok);
  const ng = targets.filter((x) => !x.ok);
  const body = [
    el('img', { src: picOf(f), alt: '' }),
    el('div', { class: 'big', text: nameOf(f) }),
    el('div', { class: 'bx-line' }, el('span', { class: 'bx-stage s' + f.stage, text: STAGE_LABEL[f.stage] }), ' ', el('span', { class: 'water-tag ' + sp.water, text: wname(areaOf(f)) }), ' ', heartsOf(f)),
  ];
  if (ok.length) body.push(el('div', { class: 'small', text: 'どの すいそうに もどす？' }));
  else body.push(el('div', { class: 'small bx-warn', text: !s.tanks.some((t) => t.water === sp.water) ? `へやに ${wname(sp.water)}の すいそうが ないよ` : 'いまは もどせる すいそうが ないよ' }));
  if (ng.length) body.push(el('div', { class: 'bx-ng' }, ...ng.map((x) => el('div', { class: 'bx-ng-row' }, `${sim.tankName(s, x.tank)}には もどせないよ（${reasonText(x, f)}）`))));
  // v0.11：ぎゅうぎゅうの エリア（古い セーブ）は じぶんで おみせやさんに おねがい できる
  const canSell = !sim.boxExempt(f) && sim.boxCount(s, areaOf(f)) > sim.boxLimit();
  const v = await dialog(body, [
    ...ok.map((x) => ({ label: `${sim.tankName(s, x.tank)}へ もどす`, value: x.tank.id, kind: 'primary go-tank' })),
    ...(canSell ? [{ label: isDreamFish(f) ? '🎨 えに もどす' : '🏪 おみせやさんに おねがい', value: '__sell', kind: 'soft bx-sell-btn' }] : []),
    { label: ok.length ? 'やめる' : 'とじる', value: null, kind: 'soft' },
  ]);
  if (!v) return;
  if (v === '__sell') {
    if (!(await confirmSell(f))) return;
    const r = sim.boxSell(s, f.uid);
    if (!r.ok) return;
    afterSold(r.sold);
    G.handleEvents(r.events);
    return;
  }
  const t = s.tanks.find((x) => x.id === v);
  const r = sim.fromBox(s, f.uid, t);
  if (!r.ok) { toast(reasonText(r, f)); return; }
  toast(`${nameOf(f)}が ${sim.tankName(s, t)}に もどったよ！`, 'gold');
  G.queueReact?.(f.uid, 'happy', 300);
  G.markDirty(); G.saveNow();
  G.emit('changed');
  G.emit('action', { type: 'fromBox', uid: f.uid });
  G.handleEvents(r.events);
}

/** すいそうの 魚カードから：おやすみすいそうへ うつす（たしかめて から） */
async function toBoxAsk(uid) {
  const s = G.state, sim = G.sim, t = G.tank();
  const f = t.fish.find((x) => x.uid === uid);
  if (!f) return false;
  const c = sim.canToBox(s, t, uid);
  let sellUid = null;
  if (!c.ok && c.reason === 'boxFull') {
    // いっぱい：うつす 子も ふくめて 1ぴき えらぶ（やめたら うつさない）
    sellUid = await boxSellAsk(f, { from: 'toBox' });
    if (!sellUid) return false;
  } else if (!c.ok) { toast('いまは うつせないよ'); return false; }
  else {
    const yes = await dialog([
      el('img', { src: picOf(f), alt: '' }),
      el('div', { class: 'big', text: `${nameOf(f)}を おやすみすいそうへ うつす？` }),
      el('div', { class: 'small', text: 'そのままの すがたで まっていて くれるよ。いつでも すいそうに もどせるよ。' }),
    ], [{ label: 'やめる', value: false, kind: 'soft' }, { label: '💤 うつす', value: true, kind: 'primary' }], { cancelValue: false });
    if (!yes) return false;
  }
  const r = sim.toBox(s, t, uid, { sellUid });
  if (!r.ok) return false;
  if (r.where === 'box') toast(`${nameOf(f)}を おやすみすいそうに あずけたよ`, 'gold');
  if (r.sold) afterSold(r.sold, false);
  G.markDirty(); G.saveNow();
  G.emit('changed');
  G.emit('action', { type: 'toBox', uid });
  G.handleEvents(r.events);
  return true;
}

// ---------------- v0.11 いっぱいの とき：ペットショップの おみせやさんに おねがい ----------------
/** たしかめる 理由（もう いちど きく） */
function precious(f) {
  const out = [];
  if (f.shiny) out.push('✨ キラキラの こ だよ');
  if (G.sim.sizeOf?.(f)?.crown) out.push('👑 おうかんの おおきさの こ だよ');
  if (!isDreamFish(f) && (spOf(f).rarity || 1) >= 4) out.push('⭐ とても めずらしい こ だよ');
  if (heartN(f) >= 4) out.push('💗 すごく なついて いるよ');
  return out;
}
const coinsOf = (f) => G.sim.sellCoins(f) || 0;

/** いっぱいの おしらせ → 21ぴきから えらぶ → たしかめる。えらんだ uid か null */
async function boxSellAsk(f, { from = '' } = {}) {
  const s = G.state, sim = G.sim;
  const w = areaOf(f);
  const choices = sim.boxSellChoices(s, f);
  const dream = w === 'dream';
  const go = await dialog([
    el('div', { class: 'bx-full-ic', text: '💤' }),
    el('div', { class: 'big bx-full-t', text: `${wname(w)}の おやすみすいそうは いっぱいだよ…` }),
    el('div', { class: 'small', text: dream
      ? `${from === 'toBox' ? 'うつす こ' : 'あたらしい こ'}も いれて ${choices.length}ぴきの なかから 1ぴき、えに もどす こを えらぼう。`
      : `${from === 'toBox' ? 'うつす こ' : 'あたらしい こ'}も いれて ${choices.length}ぴきの なかから 1ぴき、ペットショップの おみせやさんに おねがい しよう。` }),
    el('div', { class: 'small', text: from === 'toBox' ? 'あとでも だいじょうぶだよ。' : 'あとでも だいじょうぶだよ。あたらしい こは まっていて くれるよ。' }),
  ], [{ label: 'あとで', value: false, kind: 'soft' }, { label: 'えらぶ', value: true, kind: 'primary' }], { cancelValue: false });
  if (!go) return null;
  for (;;) {
    const uid = await choose(f, choices, w, from);
    if (!uid) return null;
    const g = choices.find((x) => x.uid === uid);
    if (g && await confirmSell(g, g.uid === f.uid)) return uid;
  }
}

/** 21ぴきの いちらん（ダイアログを ひろげて グリッド）。えらんだ uid か null */
async function choose(f, choices, w, from = '') {
  let chosen = null;
  const dream = w === 'dream';
  const grid = el('div', { class: 'bx-sell-grid' }, ...choices.map((g) => el('button', {
    class: 'bx-sell-item' + (g.uid === f.uid ? ' new' : '') + (precious(g).length ? ' precious' : ''), 'data-uid': g.uid,
    onclick: () => { chosen = g.uid; $('#dialog [data-v="__pick"]')?.click(); },
  },
  g.uid === f.uid ? el('span', { class: 'bx-new', text: from === 'toBox' ? 'うつす こ' : 'あたらしい こ' }) : null,
  picEl(g),
  el('div', { class: 'nm', text: nameOf(g) }),
  el('div', { class: 'bx-tags' }, el('span', { class: 'bx-stage s' + g.stage, text: STAGE_LABEL[g.stage] }),
    precious(g).length ? el('span', { class: 'bx-prec', text: 'だいじ ' + precious(g).map((t) => [...t][0]).join('') }) : null),
  el('div', { class: 'bx-coin', text: dream ? '🎨 えに もどす' : `おれい ${coinsOf(g)}コイン` }))));
  document.body.classList.add('bx-dlg');
  try {
    const v = await dialog([
      el('div', { class: 'bx-sell-head', text: dream ? `${choices.length}ぴきから えに もどす こを 1ぴき えらんでね` : `${choices.length}ぴきから おみせやさんに おねがい する こを 1ぴき えらんでね` }),
      el('div', { class: 'small', text: 'ずかんの きろくは ずっと のこるよ　（したに すすむと ぜんぶ みられるよ）' }),
      grid,
    ], [{ label: 'やめる（あとで きめる）', value: null, kind: 'soft' }, { label: 'えらぶ', value: '__pick', kind: 'bx-hidden' }]);
    return v === '__pick' ? chosen : null;
  } finally { document.body.classList.remove('bx-dlg'); }
}

/** ほんとうに いい？（だいじな こは もう いちど・ボタンは すこし まってから おせる） */
async function confirmSell(g, isNew = false) {
  const dream = isDreamFish(g);
  const n = coinsOf(g);
  const yes = await dialog([
    el('img', { src: picOf(g), alt: '' }),
    el('div', { class: 'bx-line' }, el('span', { class: 'bx-stage s' + g.stage, text: STAGE_LABEL[g.stage] }), ...(g.shiny ? [el('span', { class: 'bx-prec', text: '✨ キラキラ' })] : []), ...(G.sim.sizeOf?.(g)?.crown ? [el('span', { class: 'bx-prec', text: '👑 おうかん' })] : [])),
    el('div', { class: 'big', text: dream ? `${nameOf(g)}を えに もどす？` : `${nameOf(g)}を ペットショップの おみせやさんに おねがい する？` }),
    el('div', { class: 'small', text: dream ? 'えに もどすと コインは もらえないけど、また いつでも かけるよ。'
      : 'おみせやさんが だいじに して、やさしい かいぬしさんを さがして くれるよ。' }),
    el('div', { class: 'small', text: isNew ? 'すいそうには こないけど、ずかんの きろくは ずっと のこるよ。' : 'もう すいそうには もどせないけど、ずかんの きろくは ずっと のこるよ。' }),
  ], [{ label: 'やめる', value: false, kind: 'soft' }, { label: dream ? '🎨 えに もどす' : `おねがい する（おれい ${n}コイン）`, value: true, kind: 'primary bx-yes' }], { cancelValue: false });
  if (!yes) return false;
  const why = precious(g);
  if (!why.length) return true;
  const p = dialog([
    el('img', { src: picOf(g), alt: '' }),
    el('div', { class: 'big bx-wait', text: 'ちょっと まって！' }),
    ...why.map((t) => el('div', { class: 'bx-why', text: `${nameOf(g)}は ${t}` })),
    el('div', { class: 'small', text: 'だいじな こ だね。もう いちど たしかめよう。ほんとうに おねがい して いい？' }),
  ], [{ label: 'やっぱり やめる', value: false, kind: 'primary' }, { label: 'それでも おねがい する', value: true, kind: 'soft bx-yes2' }], { cancelValue: false });
  const b = $('#dialog .bx-yes2');
  if (b) { b.disabled = true; setTimeout(() => { b.disabled = false; }, 700); }   // おしまちがい ふせぎ
  return p;
}

/** ゆずった あとの ことば・コイン */
function soldToast(sold) {
  if (!sold) return;
  const nm = nameOf(sold.fish);
  if (sold.dream) toast(`${nm}は えに もどったよ`, 'gold');
  else toast(`${nm}、あたらしい おうちで げんきでね！ おれいに ${sold.coins}コイン もらったよ`, 'gold');
}
function afterSold(sold, save = true) {
  soldToast(sold);
  if (sold?.coins) G.fly?.('coin', sold.coins, null);
  if (save) { G.markDirty(); G.saveNow(); G.emit('changed'); }
}
