// v0.11 しんかい たんけん係：すいそう 6つで「しんかい」と「さかな レース」が ひらく しくみ。画面（DOM）には さわらない。
// - ひらく：もっている すいそう（へや＋そうこ。ゆめのすいそうも かぞえる＝v0.9 じどう おせわきと おなじ autocare.tankCount）が
//   ADVENTURE.deep.openTanks（6）こ いじょう。チュートリアル中は まつ。いちど ひらいたら もどさない。
//   state.unlocks.deep ＝ ひらいた ゲームの 日（tank_deep の unlock にも つかう）。
//   レースが まだ なら state.unlocks.race も おなじ日に ひらく（どうじ）。
//   state.notices.deep = { race: true|false }（画面が 大きな アナウンスを 出したら けす。race＝レースも いっしょに ひらいた）。
//   events に { type: 'deepOpen', race }。
// - レース：state.unlocks.race か stats.raceRun > 0（v0.10.3 まえに 1かいでも はしった 人は そのまま）。
//   はしった ことが ある 人は ここで unlocks.race を うめる（おしらせ なし）。
// - プレゼント：ひらいたら しんかいの すいそうを 1つ（sim.addTank(state,'deep')。へやが いっぱいなら そうこ。いけの すいそうと おなじ）。
//   すいそうの 上限で おけない ときは あとで もういちど（state.unlocks.deepTank が まだ 0）。わたせたら unlocks.deepTank ＝ その日。
//   events に { type: 'gift', key: 'deepTank', tankId, stored }。notices.deep が あれば tankId・stored も そこへ。
// - いま すでに 6つ ある 人は つぎに ひらいた とき（sim.normalize）に ひらく → アナウンスは 1かいだけ。
// sim.js が `export * as deep from './deep.js'` で 再輸出する（sim.deep.checkOpen …）。
import { balance, gameDay, addTank } from './sim.js';
import { tankCount } from './autocare.js';

const DEF = { openTanks: 6, tankIncludes: ['air_pump'] };   // ヒーター なし（しんかいの いきものは つめたい みずが すき。いきもの係）
/** いまの 数（balance.js ADVENTURE.deep ＞ DEF） */
export const rule = () => ({ ...DEF, ...(balance()?.ADVENTURE?.deep || {}) });

/** しんかいが ひらいて いるか */
export const isOpen = (state) => !!state.unlocks?.deep;
/** レースで あそべるか（ひらいた・または まえに はしった ことが ある） */
export const raceOpen = (state) => !!state.unlocks?.race || (state.stats?.raceRun || 0) > 0;
/** ロックの マスに 出す：{ now, need, left } */
export function progress(state) {
  const need = rule().openTanks;
  const now = tankCount(state);
  return { now: Math.min(now, need), need, left: Math.max(0, need - now) };
}

/** しらべて ひらく・プレゼントを わたす。なんど よんでも よい。events を かえす */
export function checkOpen(state, events = []) {
  state.unlocks ||= {};
  state.notices ||= {};
  state.owned ||= {};
  const day = state.daily?.day || gameDay(state.clock?.min || 0);
  // まえに はしった ことが ある 人は そのまま あそべる（おしらせ なし）
  if (!state.unlocks.race && (state.stats?.raceRun || 0) > 0) state.unlocks = { ...state.unlocks, race: day };
  if (!state.tutorial?.done) return events;
  if (!isOpen(state)) {
    if (tankCount(state) < rule().openTanks) return events;
    const race = !state.unlocks.race;
    state.unlocks = { ...state.unlocks, deep: day, ...(race ? { race: day } : {}) };
    state.notices = { ...state.notices, deep: { race } };
    events.push({ type: 'deepOpen', race });
  }
  if (!state.unlocks.deepTank) {
    const t = addTank(state, 'deep', rule().tankIncludes || []);
    if (t) {
      state.unlocks = { ...state.unlocks, deepTank: day };
      state.owned.tank_deep = true;
      const nt = state.notices.deep;
      if (nt && typeof nt === 'object') state.notices.deep = { ...nt, tankId: t.id, stored: !!t.stored };
      events.push({ type: 'gift', key: 'deepTank', tankId: t.id, stored: !!t.stored });
    }
  }
  return events;
}
