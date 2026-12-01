// v0.10.2 の テスト（レース文字係）：レース中の 上の 文字が ゲームらしい 大きさ・セーフエリア・こえの ながさ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read } from './_lib.js';

const css = read('css/race.css');
const js = read('js/ui/race.js');
const px = (src, re) => { const m = src.match(re); assert.ok(m, String(re)); return Number(m[1]); };
// max-height:500px（スマホ横）の ブロックを とりだす：レース中の そうさ・HUD が はいって いる ほう
const small = (() => {
  const i = css.indexOf('@media (max-height: 500px)', css.indexOf('/* そうさ */'));
  assert.ok(i > 0);
  return css.slice(i, css.indexOf('\n}', i));
})();

test('順位：ふつう 58px・スマホ横 46px 以上、ふちどり つき', () => {
  assert.ok(px(css, /\.rc-rank b \{[^}]*font-size: (\d+)px/) >= 56);
  assert.ok(px(small, /\.rc-rank b \{[^}]*font-size: (\d+)px/) >= 44);
  assert.match(css, /\.rc-rank \{[^}]*text-shadow: var\(--ring\)/);
  for (const n of [1, 2, 3]) assert.match(css, new RegExp(`\\.rc-rank\\[data-rank="${n}"\\] b \\{ color`));
});

test('周回・やめる・こえ：まえより 大きい', () => {
  assert.ok(px(css, /\.rc-lap b \{[^}]*font-size: (\d+)px/) >= 34);      // まえは 26
  assert.ok(px(small, /\.rc-lap b \{[^}]*font-size: (\d+)px/) >= 30);
  assert.ok(px(css, /\.rc-quit \{[^}]*font-size: (\d+)px/) >= 17);       // まえは 15
  assert.ok(px(css, /\.rc-quit \{[^}]*min-height: (\d+)px/) >= 48);
  assert.ok(px(css, /\.rc-pop \{[^}]*font-size: (\d+)px/) >= 26);        // まえは 22
  assert.ok(px(small, /\.rc-pop \{[^}]*font-size: (\d+)px/) >= 21);      // まえは 18
  assert.ok(px(css, /\.rc-pop\.pk-last \{[^}]*font-size: (\d+)px/) >= 40);
  assert.ok(px(css, /\.rc-prog \{[^}]*height: (\d+)px/) >= 10);          // まえは 8
});

test('セーフエリア：上の ものは みな --safe-* を たす。こえは セーフエリアの なかで おりかえす', () => {
  for (const c of ['rc-lap', 'rc-rank', 'rc-prog', 'rc-quit', 'rc-pop']) assert.match(css, new RegExp(`\\.${c} \\{[^}]*top: calc\\(var\\(--safe-t\\)`), c);
  assert.match(css, /\.rc-pop \{[^}]*left: calc\(var\(--safe-l\)[^}]*right: calc\(var\(--safe-r\)/);
  assert.doesNotMatch(css.match(/\.rc-pop \{[^}]*\}/)[0], /nowrap/);
  assert.match(css, /--cx: calc\(50% \+ \(var\(--safe-l\) - var\(--safe-r\)\) \/ 2\)/);
});

test('ゆびを じゃま しない・うごきを へらす せってい', () => {
  assert.doesNotMatch(css, /\.rc-hud > \* \{ pointer-events: auto/);
  assert.match(css, /\.rc-hud > \.rc-quit \{ pointer-events: auto/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.rc-pop/);
});

test('race.js：さいごの しゅうは べつの こえ・こえは こどもが よめる ながさ・HUD は まいかい かきなおす', () => {
  assert.match(js, /pop\('さいごの 1しゅう！', 'last'\)/);
  assert.match(js, /kind === 'lap' \|\| kind === 'last' \? 2000/);
  assert.match(js, /function hud\(\) \{\n  hudKey = ''; lastRank = 0;/);
  assert.match(js, /classList\.toggle\('last'/);
  const stop = js.slice(js.indexOf('function stopRace()'), js.indexOf('\n}', js.indexOf('function stopRace()')));
  assert.match(stop, /clearTimeout\(popTimer\)/);
});

test('ジャンプの おしらせは 水槽ヒントの .hint と ぶつからない クラス名', () => {
  assert.doesNotMatch(js, /classList\.(toggle|add|remove)\('hint'/);
  assert.match(js, /\.rc-jump'\)\?\.classList\.remove\('rc-jhint'\)/);
  assert.match(css, /\.rc-jump\.rc-jhint \{ animation: rcHint/);
  assert.doesNotMatch(css, /\.rc-jump\.hint\b/);
});
