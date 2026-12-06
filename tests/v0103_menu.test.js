// v0.10.3 の テスト（メニュー係）：へやの いきさき 8つを 右下の「メニュー」に まとめる。
// - ならび・しくみ（hidden・バッジ・ぼうけんの ロック）は もとの まま メニューの なかで いきる
// - チュートリアルは「メニュー」→「おみせ」の じゅんに さす。playtest も メニューを ひらいてから おす
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, exists, htmlTexts, KANJI, tutorial } from './_lib.js';

const html = read('index.html');
const css = read('css/roommenu.css');
const js = read('js/ui/roommenu.js');
const room = html.slice(html.indexOf('<section id="scr-room"'), html.indexOf('</section>', html.indexOf('<section id="scr-room"')));
const menu = room.slice(room.indexOf('<div id="room-menu"'), room.indexOf('</nav>', room.indexOf('<div id="room-menu"')));

test('へやに「メニュー」ボタンが 1つ。いきさきは ぜんぶ メニューの なか', () => {
  assert.match(room, /<button id="btn-room-menu"[^>]*aria-expanded="false"/);
  assert.match(room, /id="btn-room-menu"[^]*?<span class="lb">メニュー<\/span><span class="badge" hidden><\/span>/);
  assert.match(room, /<div id="room-menu" hidden>/);
  assert.equal((room.match(/class="nav-btn"/g) || []).length, 6);
  assert.equal((menu.match(/class="nav-btn"/g) || []).length, 6, 'nav-btn は みな メニューの なか');
  assert.match(menu, /<nav id="room-nav">/, '#room-nav の なまえは そのまま（各係の hidden・バッジが つかう）');
  assert.doesNotMatch(menu, /id="room-nav" class="dock"/, 'もう 右下に ならべない');
  assert.match(menu, /class="rm-close"[^>]*aria-label="とじる"/);
});

test('ならび：おみせ・ずかん・ミッション・ぼうけん ／ ミニゲーム・レース・おやすみすいそう・そうこ', () => {
  const order = [...menu.matchAll(/data-(?:go|for)="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(order, ['shop', 'dex', 'missions', 'adventure', 'minigame', 'race', 'box', 'storage']);
  // チュートリアルまえに 出ない 4つ（ミニゲーム・おやすみすいそう・そうこ は html で hidden、レースは race.js）
  for (const k of ['minigame', 'box', 'storage']) assert.match(menu, new RegExp(`data-go="${k}" hidden`), k);
});

test('レース・ぼうけんは メニューの わくに はいる（わくが なければ まえの とおり へやに）', () => {
  const race = read('js/ui/race.js'), adv = read('js/ui/adventure.js');
  assert.match(race, /\$\('#room-nav \[data-for="race"\]'\)[^]{0,80}slot\.replaceWith\(b\); else \$\('#scr-room'\)\.append\(b\)/);
  assert.match(adv, /\$\('#room-nav \[data-for="adventure"\]'\)[^]{0,80}slot\.replaceWith\(b\); else \$\('#scr-room'\)\.append\(b\)/);
  assert.match(race, /b\.hidden = !G\.state\.tutorial\.done/, 'レースは チュートリアルの あと');
});

test('ぼうけんの ロック：かぎ と「ハート ○／300」。バッジは ひらがな・カタカナ だけ', () => {
  const adv = read('js/ui/adventure.js');
  assert.match(adv, /bar\.dataset\.n = `ハート \$\{p\.now\}／\$\{p\.need\}`/);
  assert.match(adv, /querySelector\('\.arb-lock'\)\.hidden = open/);
  const line = adv.split('\n').find((l) => l.includes("bd.textContent = badge === 'gasa'"));
  const words = [...line.matchAll(/'([^']*)'/g)].map((m) => m[1]).filter((w) => !/^(gasa|catch|new|deepFree)$/.test(w));   // v0.11 deepFree：むりょうの せんすいかん
  for (const w of words) assert.doesNotMatch(w, /[A-Za-z]/, w);
  assert.match(css, /#room-menu #btn-adventure \.arb-sub \{ display: none; \}/, 'マスでは バーの 文字で わかる');
});

test('main.js：roommenu を よみこむ。ミッションの バッジは #room-nav の なか の まま', () => {
  const main = read('js/main.js');
  assert.match(main, /import \* as roomMenu from '\.\/ui\/roommenu\.js'/);
  assert.match(main, /room\.init\(G\); roomMenu\.init\(G\);/);
  assert.match(main, /\$\('#room-nav \.badge'\)/);
});

test('sw.js の キャッシュ と index.html の css', () => {
  const sw = read('sw.js');
  for (const f of ['js/ui/roommenu.js', 'css/roommenu.css']) { assert.ok(exists(f), f); assert.ok(sw.includes(`'${f}'`), f); }
  assert.match(html, /<link rel="stylesheet" href="css\/roommenu\.css">/);
});

test('チュートリアル：とじて いたら「メニュー」、ひらいたら「おみせ」を さす', () => {
  const tu = read('js/ui/tutorial.js');
  assert.match(tu, /const mb = \$\('#btn-room-menu'\);\s*return mb && !G\.roomMenu\?\.isOpen\(\) \? mb : \$\('#room-nav \[data-go="shop"\]'\);/);
  assert.match(tu, /G\.on\('roomMenu', \(\) => render\(\)\)/);
  assert.match(tu, /g\.classList\.toggle\('menu', G\.screen === 'room' && !!G\.roomMenu\?\.isOpen\(\)\)/);
  assert.match(css, /#guide\.menu \{ top: auto; bottom:/, 'ひらいて いる ときの ふきだしは はこの 下');
  assert.match(tu, /document\.body\.classList\.toggle\('tut-menu', !!st\.lockOthers\)/);
  assert.match(tu, /classList\.remove\('tut-shop', 'tut-menu'\)/);
  assert.match(css, /body\.tut-menu #room-menu \.rm-close \{ visibility: hidden; \}/, 'おせない「とじる」は 見せない');
  const hello = tutorial.TUTORIAL.steps[0];
  assert.equal(hello.target, 'shopButton');
  assert.match(hello.say, /「メニュー」の「おみせ」/);
  assert.ok(!KANJI.test(hello.say));
});

test('playtest：へやの いきさきは メニューを ひらいてから おす・チュートリアルの ゆびさしを たしかめる', () => {
  const pt = read('tools/playtest.mjs');
  assert.match(pt, /\/#room-nav\|#btn-race\|#btn-adventure\/\.test\(sel\)/);
  assert.match(pt, /await rawClick\('#btn-room-menu'\)/);
  assert.match(pt, /shot\('01b_tut_menu_open'\)/);
  assert.match(pt, /shot\('18b_room_menu'\)/);
});

test('おしやすい 大きさ：メニューボタン・マス・とじる', () => {
  const num = (re, src = css) => { const m = src.match(re); assert.ok(m, String(re)); return Number(m[1]); };
  assert.ok(num(/#btn-room-menu \{[^}]*height: (\d+)px/) >= 56);
  const small = css.slice(css.indexOf('@media (max-height: 500px)'), css.indexOf('\n}', css.indexOf('@media (max-height: 500px)')));
  assert.ok(num(/#btn-room-menu \{[^}]*height: (\d+)px/, small) >= 48);
  assert.ok(num(/> #btn-adventure \{[^}]*height: (\d+)px/) >= 96);
  const small2 = css.slice(css.lastIndexOf('@media (max-height: 500px)'));
  assert.ok(num(/> #btn-adventure \{[^}]*height: (\d+)px/, small2) >= 88, 'スマホ横の マス');
  assert.ok(num(/\.rm-close \{[^}]*min-height: (\d+)px/) >= 44);
  assert.match(css, /grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /#room-menu \{[^}]*z-index: 35/, 'HUD（30）より 上、ふきだし（40）・おしらせ（45）より 下');
  assert.match(css, /body\.room-menu-open #btn-room-menu \{ visibility: hidden; \}/);
  assert.match(css, /body\.room-menu-open #toasts \{ top: calc\(var\(--safe-t\) \+ 6px\); bottom: auto; \}/, 'おしらせは マスに かさねない');
});

test('あたらしい 画面の 文字は ひらがな・カタカナ だけ', () => {
  const part = room.slice(room.indexOf('<button id="btn-room-menu"'), room.indexOf('</nav>') + 6);
  for (const t of htmlTexts(part)) { assert.ok(!KANJI.test(t), t); assert.doesNotMatch(t.replace(/[☰✕]/g, ''), /[A-Za-z]/, t); }
});

// ---------------- うごき（ちいさな にせの DOM で roommenu.js を うごかす） ----------------
function fakeDom() {
  const mk = (hidden = false) => {
    const e = { hidden, attrs: {}, on: {}, kids: {} };
    e.addEventListener = (t, f) => { (e.on[t] ||= []).push(f); };
    e.setAttribute = (k, v) => { e.attrs[k] = v; };
    e.querySelector = (s) => e.kids[s] || null;
    e.closest = () => null;
    e.fire = (t, ev = {}) => { for (const f of e.on[t] || []) f({ target: e, stopPropagation() {}, ...ev }); };
    return e;
  };
  const btn = mk(), box = mk(true), close = mk(), nav = mk(), dot = mk(true), mBadge = mk(true), aBadge = mk(true);
  box.kids['.rm-close'] = close;
  const map = { '#btn-room-menu': btn, '#room-menu': box, '#room-nav': nav, '#btn-room-menu .badge': dot, '#room-nav [data-go="missions"] .badge': mBadge, '#btn-adventure .arb-badge': aBadge };
  const cls = new Set();
  const win = { on: {}, addEventListener(t, f) { (this.on[t] ||= []).push(f); } };
  let observer = null;
  globalThis.document = { querySelector: (s) => map[s] || null, querySelectorAll: () => [], body: { classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c) } } };
  globalThis.window = win;
  globalThis.MutationObserver = class { constructor(f) { observer = f; } observe() {} };
  return { btn, box, close, dot, mBadge, aBadge, cls, win, mutate: () => observer() };
}

test('うごき：ひらく・とじる（✕・うしろ・Esc・画面が かわる）、あかい てん', async () => {
  const d = fakeDom();
  const ev = {};
  const G = { on(n, f) { (ev[n] ||= []).push(f); }, emitted: [], emit(n, v) { this.emitted.push([n, v]); } };
  const M = await import('../js/ui/roommenu.js');
  M.init(G);
  assert.equal(typeof G.roomMenu.isOpen, 'function');
  assert.equal(G.roomMenu.isOpen(), false);
  d.btn.fire('click');
  assert.equal(d.box.hidden, false); assert.equal(d.btn.attrs['aria-expanded'], 'true'); assert.ok(d.cls.has('room-menu-open'));
  assert.deepEqual(G.emitted.at(-1), ['roomMenu', true]);
  d.close.fire('click');
  assert.equal(d.box.hidden, true); assert.equal(d.btn.attrs['aria-expanded'], 'false');
  assert.deepEqual(G.emitted.at(-1), ['roomMenu', false]);
  // うしろ（はこ そのもの）を おすと とじる。なかの マスを おしても とじない（いきさきへ いけば 画面が かわって とじる）
  d.btn.fire('click');
  d.box.on.click[0]({ target: {}, stopPropagation() {} });
  assert.equal(d.box.hidden, false);
  d.box.fire('click');
  assert.equal(d.box.hidden, true);
  // Esc
  d.btn.fire('click');
  d.win.on.keydown[0]({ key: 'Escape' });
  assert.equal(d.box.hidden, true);
  // ほかの 画面へ いったら とじる（もどって きても とじて いる）
  d.btn.fire('click');
  ev.screen.forEach((f) => f('shop'));
  assert.equal(d.box.hidden, true);
  // もう いちど おすと とじる（トグル）
  d.btn.fire('click'); d.btn.fire('click');
  assert.equal(d.box.hidden, true);
  // あかい てん：ミッション か ぼうけんの しらせ
  assert.equal(d.dot.hidden, true);
  d.mBadge.hidden = false; d.mutate();
  assert.equal(d.dot.hidden, false, 'ミッションに もらえる もの');
  d.mBadge.hidden = true; d.mutate();
  assert.equal(d.dot.hidden, true);
  d.aBadge.hidden = false; d.mutate();
  assert.equal(d.dot.hidden, false, 'ぼうけんの まってるよ など');
});
