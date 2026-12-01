// v0.10.2 の テスト（とぶコイン係）：もらった コイン・ハートが 上の 集計へ とぶ。
// いちばん 大事なのは 数の 正しさ：セーブの 値は すぐ ふえる・とんでいる あいだ 表示だけ おくれる・さいごは かならず 本当の 数。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KANJI, read, exists, uiStrings } from './_lib.js';
import { makeLedger, split, marksFor, FLY } from '../js/ui/flyfx.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------- 帳簿（DOM なし） ----------------
test('わけかた：たすと かならず もとの 数・マークは 8こ まで', () => {
  for (const n of [1, 2, 3, 7, 8, 9, 10, 15, 37, 100, 999, 12345]) {
    const k = marksFor(n);
    assert.ok(k >= 1 && k <= FLY.maxMarks, `${n} → ${k}`);
    assert.equal(k, Math.min(8, n));
    const s = split(n, k);
    assert.equal(s.length, k);
    assert.equal(s.reduce((a, b) => a + b, 0), n, `${n}`);
    assert.ok(s.every((x) => x >= 1));
  }
});

test('帳簿：とんでいる あいだ 表示が おくれ、とどく たびに ふえ、さいごは 本当の 数', () => {
  const L = makeLedger();
  let real = 100;
  assert.equal(L.shown('coin', real), 100);
  real += 10;                       // セーブの 値は すぐ ふえる
  const b = L.add('coin', 10);
  assert.equal(L.shown('coin', real), 100);   // まだ とんでいる
  const seen = [];
  for (const s of split(10, marksFor(10))) { L.arrive(b, s); seen.push(L.shown('coin', real)); }
  assert.deepEqual(seen, [101, 102, 103, 104, 105, 106, 107, 110]);   // 1つずつ ふえて さいごは ぴったり
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] > seen[i - 1]);
  assert.equal(L.pending('coin'), 0);
  assert.equal(L.size, 0);
});

test('帳簿：れんぞくで もらっても・おそく とどいても 本当の 数を こえない', () => {
  const L = makeLedger();
  let real = 0;
  L.shown('coin', real);
  const bs = [];
  for (let i = 0; i < 5; i++) { real += 7; bs.push(L.add('coin', 7)); }
  assert.equal(L.shown('coin', real), 0);
  // じゅんばんが ばらばらに とどく
  L.arrive(bs[3], 7); L.arrive(bs[0], 3); L.arrive(bs[4], 100);   // 多すぎても のこり だけ
  assert.equal(L.shown('coin', real), 7 + 3 + 7);
  L.arrive(bs[3], 7);   // もう たし おわった まとめに 2かい とどいても ふえない
  assert.equal(L.shown('coin', real), 17);
  for (const b of bs) L.finish(b);   // タイマーで のこりを 0 に
  assert.equal(L.shown('coin', real), real);
});

test('帳簿：とんでいる とちゅうで 買いもの（へった）→ すぐ 本当の 数・マイナスに ならない', () => {
  const L = makeLedger();
  let real = 100;
  L.shown('coin', real);
  real += 50; const b = L.add('coin', 50);
  assert.equal(L.shown('coin', real), 100);
  real -= 120;                      // 150 → 30（買いもの）
  assert.equal(L.shown('coin', real), 30);
  assert.equal(L.pending('coin'), 0);
  L.arrive(b, 25);                  // あとから とどいても ふえない
  assert.equal(L.shown('coin', real), 30);
});

test('帳簿：ハートと コインは べつべつ・flush で ぜんぶ もどる', () => {
  const L = makeLedger();
  let c = 10, h = 3;
  L.shown('coin', c); L.shown('heart', h);
  c += 5; h += 1;
  L.add('coin', 5); L.add('heart', 1);
  assert.equal(L.shown('coin', c), 10);
  assert.equal(L.shown('heart', h), 3);
  h -= 2;                           // ハートを つかった（クイズ）→ ハートだけ もどる
  assert.equal(L.shown('heart', h), 2);
  assert.equal(L.shown('coin', c), 10);
  L.flush();
  assert.equal(L.shown('coin', c), 15);
});

test('帳簿：へんな 数でも こわれない', () => {
  const L = makeLedger();
  assert.equal(L.shown('coin', NaN), 0);
  assert.equal(L.shown('coin', undefined), 0);
  const b = L.add('coin', -5);
  assert.equal(b.left, 0);
  assert.equal(L.size, 0);
  L.add('coin', 999);
  assert.equal(L.shown('coin', 10), 10);   // pending の ほうが 大きい → 本当の 数
});

// ---------------- 小さな にせ DOM で fly() を うごかす ----------------
function fakeDom() {
  const byId = {};
  const all = new Set();
  const mk = (tag) => {
    const e = {
      nodeType: 1, tag, id: '', className: '', style: {}, children: [], parentElement: null, textContent: '', attrs: {}, isConnected: false, anims: [],
      classList: {
        set: new Set(),
        add(c) { this.set.add(c); }, remove(c) { this.set.delete(c); }, contains(c) { return this.set.has(c); },
      },
      setAttribute(k, v) { this.attrs[k] = v; },
      addEventListener() {},
      append(...kids) { for (const k of kids) { if (k && typeof k === 'object') { k.parentElement = e; k.isConnected = true; e.children.push(k); all.add(k); } } },
      remove() { e.isConnected = false; all.delete(e); },
      rect: { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 },
      getBoundingClientRect() { return e.rect; },
      querySelector() { return null; },
      animate(frames, opts) {
        const a = { onfinish: null, oncancel: null, cancelled: false, cancel() { if (!this.cancelled) { this.cancelled = true; this.oncancel?.(); } } };
        e.anims.push(a);
        setTimeout(() => { if (!a.cancelled) a.onfinish?.(); }, (opts.delay || 0) + opts.duration);
        return a;
      },
      getAnimations() { return e.anims; },
      get offsetWidth() { return 10; },
    };
    Object.defineProperty(e, 'class', { get() { return e.className; } });
    return e;
  };
  const body = mk('body');
  const hudCoins = mk('div'); hudCoins.rect = { left: 600, top: 10, width: 90, height: 40, right: 690, bottom: 50 };
  const hudHearts = mk('div'); hudHearts.rect = { left: 480, top: 10, width: 90, height: 40, right: 570, bottom: 50 };
  const coinN = mk('span'), heartN = mk('span'), toasts = mk('div');
  Object.assign(byId, { 'hud-coins': hudCoins, 'hud-hearts': hudHearts, 'hud-coin-n': coinN, 'hud-heart-n': heartN, toasts });
  const doc = {
    body, hidden: false,
    getElementById: (id) => byId[id] || null,
    createElement: mk,
    createTextNode: (t) => ({ nodeType: 3, text: t }),
    querySelectorAll: (sel) => [...all].filter((x) => (sel.startsWith('.fly-mark') && String(x.className).includes('fly-mark') && (sel === '.fly-mark' || String(x.className).includes(sel.split('.')[2]))) || (sel.startsWith('.fly-note') && String(x.className).includes('fly-note'))),
    addEventListener() {},
  };
  return { doc, coinN, heartN, all };
}

test('fly()：コインが とどく たびに 上の 数が ふえ、さいごは ぴったり・とちゅうの 買いもの・れんぞくも だいじょうぶ', async () => {
  const dom = fakeDom();
  Object.assign(globalThis, {
    document: dom.doc, innerWidth: 1024, innerHeight: 768,
    matchMedia: () => ({ matches: false }), getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
    Element: function Element() {},
  });
  globalThis.Element.prototype.animate = () => {};
  const old = { ...FLY, dur: { ...FLY.dur }, pillHold: { ...FLY.pillHold } };
  FLY.stagger = 5; FLY.dur.coin = 20; FLY.dur.heart = 15; FLY.safety = 40; FLY.pillHold = { coin: 30, heart: 10 }; FLY.trailGap = 10;
  try {
    const fx = await import('../js/ui/flyfx.js?dom');
    const listeners = {};
    const G = { state: { coins: 100, hearts: 5 }, on: (n, f) => { (listeners[n] ||= []).push(f); } };
    Object.assign(fx.FLY, FLY, { dur: { ...FLY.dur }, pillHold: { ...FLY.pillHold } });
    fx.initFly(G);
    fx.renderHud();
    assert.equal(dom.coinN.textContent, '100');

    // 1) ふつうに もらう：すぐ セーブの 値は ふえる・表示は まだ
    G.state.coins += 10; fx.fly('coin', 10, { x: 300, y: 400 });
    assert.equal(G.state.coins, 110);
    assert.equal(dom.coinN.textContent, '100');
    const seen = new Set();
    for (let t = 0; t < 30; t++) { await wait(4); seen.add(Number(dom.coinN.textContent)); }
    await wait(150);
    assert.equal(dom.coinN.textContent, '110');
    assert.ok(seen.size >= 3, 'とちゅうの 数が いくつか 見える ' + [...seen]);
    assert.ok([...seen].every((n) => n >= 100 && n <= 110));

    // 2) れんぞくで もらう（ハートも）
    for (let i = 0; i < 4; i++) { G.state.coins += 3; fx.fly('coin', 3, null); }
    G.state.hearts += 1; fx.fly('heart', 1, { x: 200, y: 300 });
    assert.equal(dom.coinN.textContent, '110');
    assert.equal(dom.heartN.textContent, '5');
    await wait(250);
    assert.equal(dom.coinN.textContent, String(G.state.coins));
    assert.equal(dom.heartN.textContent, '6');
    // いっぱい とんでいる（上限 maxLive）ときは とばさず すぐ たす → それでも さいごは ぴったり
    for (let i = 0; i < 12; i++) { G.state.coins += 8; fx.fly('coin', 8, null); }
    assert.ok(Number(dom.coinN.textContent) <= G.state.coins);   // あふれた ときは さきの ぶんも すぐ たす
    await wait(300);
    assert.equal(dom.coinN.textContent, String(G.state.coins));
    assert.equal(fx.pendingOf('coin'), 0);

    // 3) とんでいる とちゅうで 買いもの（bumpCoins）→ すぐ 本当の 数・マークは きえる
    G.state.coins += 50; fx.fly('coin', 50, null);
    assert.equal(dom.coinN.textContent, String(G.state.coins - 50));
    G.state.coins -= 120;
    const { bumpCoins } = await import('../js/ui/common.js');
    // bumpCoins は #hud-coins の classList を さわる（にせ DOM の $ は document.querySelector）
    dom.doc.querySelector = (sel) => (sel === '#hud-coins' ? dom.doc.getElementById('hud-coins') : null);
    bumpCoins();
    assert.equal(dom.coinN.textContent, String(G.state.coins));
    assert.equal(fx.pendingOf('coin'), 0);
    await wait(250);
    assert.equal(dom.coinN.textContent, String(G.state.coins));

    // 4) 画面を かえたら すぐ たす
    G.state.coins += 20; fx.fly('coin', 20, null);
    assert.equal(fx.pendingOf('coin'), 20);
    for (const f of listeners.screen || []) f('shop');
    assert.equal(fx.pendingOf('coin'), 0);
    assert.equal(dom.coinN.textContent, String(G.state.coins));

    // 5) 上の 集計が かくれている（しゃしん など）→ とばさず すぐ
    dom.doc.body.classList.add('photo');
    G.state.coins += 5; fx.fly('coin', 5, null);
    assert.equal(dom.coinN.textContent, String(G.state.coins));
    assert.equal(fx.pendingOf('coin'), 0);
    dom.doc.body.classList.remove('photo');

    // 6) うごきを へらす せってい → とばさず すぐ
    globalThis.matchMedia = () => ({ matches: true });
    G.state.hearts += 1; fx.fly('heart', 1, null);
    assert.equal(dom.heartN.textContent, String(G.state.hearts));
    globalThis.matchMedia = () => ({ matches: false });

    // 7) アニメが こない（とまった）ときも タイマーで かならず 本当の 数
    globalThis.Element.prototype.animate = () => {};
    const realAnimate = dom.doc.createElement('x').animate;
    const mk0 = dom.doc.createElement;
    dom.doc.createElement = (tag) => { const e = mk0(tag); e.animate = () => ({ cancel() {} }); return e; };
    G.state.coins += 30; fx.fly('coin', 30, null);
    assert.equal(fx.pendingOf('coin'), 30);
    await wait(300);
    assert.equal(fx.pendingOf('coin'), 0);
    assert.equal(dom.coinN.textContent, String(G.state.coins));
    dom.doc.createElement = mk0; void realAnimate;

    // 8) ハートの 9999＋
    G.state.hearts = 12000; fx.renderHud();
    assert.equal(dom.heartN.textContent, '9999＋');
    // のこった マークが ない
    await wait(100);
    assert.equal([...dom.all].filter((x) => String(x.className).includes('fly-mark')).length, 0);
  } finally {
    Object.assign(FLY, old);
  }
});

// ---------------- つなぎこみ（ソースの しらべ） ----------------
test('もらう 場所は ぜんぶ G.fly で とばす（bumpCoins・数だけの toast は のこさない）', () => {
  const tank = read('js/ui/tank.js');
  assert.match(tank, /G\.fly\('coin', r\.coin, fishAt\(uid/);          // えさ
  assert.match(tank, /G\.fly\('heart',/);                               // なでる ハート
  assert.match(tank, /G\.fly\('coin', coin, b\)/);                      // みずかえ（ボタン）
  assert.match(tank, /G\.fly\('coin', ev\.coin/);                       // ありがとう
  assert.ok(!/flyHeart|bumpCoins\(\)/.test(tank), 'tank.js に ふるい とばしかたが のこっている');
  assert.ok(!/toast\(`\+\$\{r\.coin\} コイン/.test(tank));
  const ms = read('js/ui/missions.js');
  assert.match(ms, /G\.fly\('coin', r\.coin, from\)/);
  assert.ok(!/コイン ゲット/.test(ms));
  // ミッションの いちは かきなおす まえに とる
  assert.ok(ms.indexOf('getBoundingClientRect') < ms.indexOf('render();\n}'));
  const mg = read('js/ui/minigame.js');
  assert.match(mg, /G\.fly\?\.\('coin', r\.coin, body\.querySelector\('\.qr-coin'\)\)/);
  const tu = read('js/ui/tutorial.js');
  assert.match(tu, /G\.fly\('coin', c,/);
  const rc = read('js/ui/race.js');
  assert.match(rc, /G\.fly\('heart', \(G\.state\.hearts \|\| 0\) - h0/);
  assert.match(rc, /res\.first : res\.coins/);
  assert.ok(!/bumpCoins\(\)/.test(rc));
  // のこる bumpCoins は へった（買いもの）だけ
  const users = ['js/ui/shop.js', 'js/ui/adventure.js'];
  for (const p of users) assert.match(read(p), /bumpCoins\(\)/);
  const main = read('js/main.js');
  assert.match(main, /hudText\('coin', state\.coins\)/);
  assert.match(main, /hudText\('heart', state\.hearts \|\| 0\)/);
  assert.match(main, /initFly\(G\)/);
  assert.match(read('js/ui/common.js'), /bumpHook\?\.\(\)/);
});

test('うごきを へらす せってい・スマホの 重さ・かくれた 集計', () => {
  const src = read('js/ui/flyfx.js');
  assert.match(src, /prefers-reduced-motion: reduce/);
  assert.ok(FLY.maxMarks <= 8 && FLY.maxLive <= 16);
  assert.match(src, /visibilitychange/);
  for (const c of ['idle', 'photo', 'on-draw', 'race-play']) assert.ok(src.includes(`'${c}'`), c);
  // うごかすのは transform と opacity だけ（レイアウトを うごかさない）
  const css = read('css/flyfx.css');
  assert.match(css, /pointer-events: none/);
  assert.ok(!/transition:\s*(left|top|width|height)/.test(css));
});

test('ファイル：sw.js の キャッシュ・index.html の css・画面の 文字は ひらがな カタカナ', () => {
  for (const p of ['js/ui/flyfx.js', 'css/flyfx.css']) {
    assert.ok(exists(p), p);
    assert.ok(read('sw.js').includes(`'${p}'`), `sw.js に ${p}`);
  }
  assert.match(read('index.html'), /href="css\/flyfx\.css"/);
  for (const p of ['js/ui/flyfx.js', 'js/ui/tank.js', 'js/ui/missions.js', 'js/ui/tutorial.js']) {
    for (const s of uiStrings(read(p))) {
      if (/^[\s\w.#,:>()'"-]*$/.test(s.text)) continue;   // セレクタ など
      if (/fly|ありがとう|コイン|なでて|おいわい/.test(s.text)) assert.ok(!KANJI.test(s.text), `${p}:${s.line} ${s.text}`);
    }
  }
  for (const s of uiStrings(read('js/ui/flyfx.js'))) assert.ok(!KANJI.test(s.text), `flyfx.js:${s.line} ${s.text}`);
});
