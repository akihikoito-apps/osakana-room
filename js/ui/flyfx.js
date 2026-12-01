// v0.10.2 とぶコイン係：もらった コイン・ハートが 上の 集計（#hud-coins・#hud-hearts）へ とんで いき、
// とどく たびに 数が ふえる（カウントアップ）。
//
// 数の 正しさ（いちばん 大事）
// - セーブの 値（state.coins・state.hearts）は もらった ときに すぐ ふやす（ここでは さわらない）。
// - ここは「まだ とんでいる ぶん（pending）」だけを もち、上の 集計には「本当の 数 − pending」を 出す。
// - とどく たびに pending を へらす。まとめ（batch）ごとの タイマーで のこりを かならず 0 に する。
// - 本当の 数が へった（買いもの・ハートを つかう）ら、その しゅるいの pending を すぐ 0 に。
// - タブが かくれたら ぜんぶ 0 に。だから どこで なにを しても さいごは かならず 本当の 数。
import { el, onBumpCoins } from './common.js';

export const FLY = {
  maxMarks: 8,      // 1かいに とばす マークの 数の 上限
  maxLive: 16,      // 画面に いっしょに とんでいる マークの 上限（これより 多いと とばさず すぐ 数を かえる。スマホで 重く しない）
  stagger: 70,      // マークを ずらす ms
  dur: { coin: 600, heart: 420 },   // 1つが とぶ ms（ハートは なでる たびに 出るので みじかく）
  safety: 350,      // とぶ じかんの あとの よゆう。これを すぎたら のこりを かならず 0 に
  pillHold: { coin: 420, heart: 260 },   // 数の ピルが はじめに とまって 読める じかん（Codex：＋1 も 読める ように）
  trailGap: 40,     // ピルが はなれ はじめて から 小さな マークが 出る まで（数の 字を かくさない）
  smallMarks: 4,    // よこ 500px より ひくい 画面では マークを へらす（Codex）
};

/** n を k こに わける（あまりは さいごへ）。たすと かならず n。 */
export function split(n, k) {
  n = Math.max(0, Math.floor(n)); k = Math.max(1, Math.min(Math.floor(k) || 1, n || 1));
  const base = Math.floor(n / k);
  const out = Array.from({ length: k }, () => base);
  out[k - 1] += n - base * k;
  return out;
}

/** マークの 数：n ≤ 8 なら n こ、多いときは 8 こ */
export const marksFor = (n) => Math.max(1, Math.min(FLY.maxMarks, Math.floor(n) || 1));

/** とんでいる ぶんの 帳簿（DOM なし。テストでも つかう） */
export function makeLedger() {
  const batches = new Set();
  const lastReal = {};
  const pending = (kind) => { let s = 0; for (const b of batches) if (b.kind === kind) s += b.left; return s; };
  const finish = (b) => { b.left = 0; batches.delete(b); };
  const flush = (kind) => { for (const b of [...batches]) if (!kind || b.kind === kind) finish(b); };
  return {
    /** もらった ぶんを「とんでいる」に する */
    add(kind, n) { const b = { kind, left: Math.max(0, Math.floor(n)) }; if (b.left) batches.add(b); return b; },
    /** マークが 1つ とどいた（とどいた 数を かえす。のこりより 多くは へらない） */
    arrive(b, k) { const d = Math.max(0, Math.min(b.left, Math.floor(k))); b.left -= d; if (b.left <= 0) finish(b); return d; },
    finish, flush, pending,
    get size() { return batches.size; },
    /** 上の 集計に 出す 数。本当の 数が へって いたら pending を すてて 本当の 数に もどす */
    shown(kind, real) {
      real = Math.max(0, Math.floor(Number(real) || 0));
      if (lastReal[kind] != null && real < lastReal[kind]) flush(kind);
      lastReal[kind] = real;
      const p = pending(kind);
      if (p > real) { flush(kind); return real; }   // ありえない はずだが、マイナスや へんな 数は 出さない
      return real - p;
    },
  };
}

const L = makeLedger();
let G = null, live = 0, wired = false;
const liveMarks = { coin: new Set(), heart: new Set() };   // いま とんでいる マーク
export const ledger = L;   // 確認用

const HUD = { coin: { pill: 'hud-coins', num: 'hud-coin-n', ic: '.coin-ic' }, heart: { pill: 'hud-hearts', num: 'hud-heart-n', ic: '.heart-ic' } };
const heartText = (n) => (n > 9999 ? '9999＋' : String(n));

export function initFly(g) {
  G = g;
  if (wired || typeof document === 'undefined') return;
  wired = true;
  // タブが かくれたら（アプリを とじかけ など）とんでいる ぶんは すぐ たす
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushAll(); });
  // コインを つかった（買いもの など：bumpCoins）ら、とんでいる コインは すぐ たして 本当の 数に
  onBumpCoins(() => { if (L.pending('coin')) { L.flush('coin'); clearMarks('coin'); } renderHud(); });
  // とちゅうで 上の 集計が かくれた（しゃしん・おえかき・しばらく さわらない）ら、とばすのを やめて すぐ たす
  try {
    new MutationObserver(() => {
      if (!L.size) return;
      for (const k of Object.keys(HUD)) if (L.pending(k) && !visibleTarget(document.getElementById(HUD[k].pill))) { L.flush(k); clearMarks(k); }
      full();
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  } catch { /* なくても タイマーで もどる */ }
  // 画面を かえたら すぐ たす（おみせ・プレイヤーなど 画面の 中の 数と 上の 数が ずれない ように。agy）
  g.on?.('screen', () => { if (L.size) flushAll(); });
}

/** とんでいる マークを けす（数は よぶ がわで たす） */
function clearMarks(kind) {
  for (const k of kind ? [kind] : Object.keys(liveMarks)) {
    for (const m of [...liveMarks[k]]) { m.getAnimations?.().forEach((x) => x.cancel()); m.flyLand?.(); m.remove(); }
  }
}

/** 上の 集計の 数の 文字（main.js の refreshHud から） */
export function hudText(kind, real) {
  const n = L.shown(kind, real);
  // へった（買いもの・ハートを つかった）ので たし おわった：のこった マークは けす（からっぽの マークが とばない ように。agy）
  if (!L.pending(kind) && liveMarks[kind]?.size) clearMarks(kind);
  return kind === 'heart' ? heartText(n) : String(n);
}

/** 上の 集計の 数だけ かきなおす */
export function renderHud() {
  if (!G || typeof document === 'undefined') return;
  const c = document.getElementById(HUD.coin.num), h = document.getElementById(HUD.heart.num);
  if (c) c.textContent = hudText('coin', G.state.coins);
  if (h) h.textContent = hudText('heart', G.state.hearts || 0);
}

/** 集計が ぴょこっと はねる（とどく たびに よぶ ので、レイアウトを よみなおさない Web Animations で） */
/** 上の 帯 ぜんぶ（「きょう ○／20」なども）を かきなおす */
const full = () => (G?.refreshHud ? G.refreshHud() : renderHud());
const lastBump = {};
export function bump(kind, big = false) {
  const c = document.getElementById(HUD[kind]?.pill);
  if (!c || reduced()) return;
  if (!c.animate) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); return; }
  const now = performance.now();
  if (!big && now - (lastBump[kind] || 0) < 110) return;   // つづけて とどく ときは 間引く（スマホで 重く しない）
  lastBump[kind] = now;
  c.animate(big
    ? [{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(1.22)', filter: 'brightness(1.15)', offset: 0.35 }, { transform: 'scale(1)', filter: 'brightness(1)' }]
    : [{ transform: 'scale(1)' }, { transform: 'scale(1.12)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: big ? 420 : 280, easing: 'ease-out' });
}

/** とばさない ときの しらせ：集計の すぐ 下に「＋N」を すこし 出して きえる（うごかさず うすく なるだけ） */
function noteAt(kind, n) {
  const pill = document.getElementById(HUD[kind]?.pill);
  if (!pill || typeof innerWidth === 'undefined') return;
  const r = pill.getBoundingClientRect();
  if (!(r.width > 0) || r.bottom <= 0) return;
  // まだ 出ている ときは 数を たして 出しなおす（レースの ＋6 と ＋20 → ＋26。agy）
  for (const o of document.querySelectorAll('.fly-note.' + kind)) { n += Number(o.dataset?.n) || 0; o.remove(); }
  const m = el('div', { class: `fly-note ${kind}`, 'aria-hidden': 'true', 'data-n': String(n), text: `＋${n}` });
  m.style.left = (r.left + r.width / 2) + 'px'; m.style.top = (r.bottom + 4) + 'px';
  document.body.append(m);
  setTimeout(() => m.remove(), 1300);
}

const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

/** 上の 集計が 見えているか（しゃしん・おえかき・しばらく さわらず 上に かくれた とき などは 見えない） */
const HIDE_HUD = ['idle', 'photo', 'on-draw', 'zooming', 'race-play'];   // #hud が かくれる（かくれかけ）body の しるし
function visibleTarget(pill) {
  if (!pill) return null;
  if (HIDE_HUD.some((c) => document.body.classList.contains(c))) return null;
  try {
    if (pill.checkVisibility && !pill.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
    let e = pill;
    while (e && e !== document.body) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.3) return null; e = e.parentElement; }
  } catch { /* ふるい ブラウザ */ }
  const icon = pill.querySelector(HUD.coin.ic + ',' + HUD.heart.ic) || pill;
  const r = icon.getBoundingClientRect();
  if (!(r.width > 0) || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** from：要素・{x,y}（画面の CSS px）・null（画面の まんなか） */
function pointOf(from) {
  if (from && from.nodeType === 1) {
    const r = from.getBoundingClientRect();
    if (r.width > 0 && r.bottom > 0 && r.top < innerHeight) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  } else if (from && Number.isFinite(from.x) && Number.isFinite(from.y)) return { x: from.x, y: from.y };
  return { x: innerWidth / 2, y: innerHeight * 0.45 };
}

function markEl(kind, label) {
  const ic = el('span', { class: kind === 'coin' ? 'coin-ic' : 'heart-ic', 'aria-hidden': 'true' });
  return label != null
    ? el('div', { class: `fly-mark fly-pill ${kind}`, 'aria-hidden': 'true' }, el('b', { text: `＋${label}` }), ic)
    : el('div', { class: `fly-mark ${kind}`, 'aria-hidden': 'true' }, ic);
}

/**
 * もらった コイン・ハートを とばす。セーブの 値は よぶ まえに もう ふえて いる こと。
 * kind：'coin'｜'heart'、n：ふえた 数、from：出る ところ。opts.label=false で 数の ピルを つけない。
 */
export function fly(kind, n, from = null, { label = true, delay = 0 } = {}) {
  n = Math.floor(n);
  if (!(n > 0) || !HUD[kind] || typeof document === 'undefined') { renderHud(); return; }
  const dst = visibleTarget(document.getElementById(HUD[kind].pill));
  // とばさない：うごきを へらす せってい・上の 集計が 見えない・タブが かくれた・いっぱい とんでいる
  const k = Math.min(marksFor(n), typeof innerHeight !== 'undefined' && innerHeight < 500 ? FLY.smallMarks : FLY.maxMarks);
  if (!dst || reduced() || document.hidden || live + k > FLY.maxLive || typeof Element === 'undefined' || !Element.prototype.animate) {
    if (dst && live + k > FLY.maxLive) { L.flush(kind); clearMarks(kind); }   // じゅんばんが さかさに ならない ように さきの ぶんも たす
    full(); bump(kind);
    if (dst && !document.hidden) noteAt(kind, n);   // 集計が 見えない ときは 出さない
    return;
  }
  // 出る ところは 画面の 中・上の 帯より 下に おさめる（ピルが とけいや 画面の はしに かからない。agy）
  const p0 = pointOf(from), hb = document.getElementById('hud')?.getBoundingClientRect?.();
  const src = { x: Math.max(48, Math.min(innerWidth - 48, p0.x)), y: Math.max((hb && hb.bottom > 0 ? hb.bottom : 0) + 22, Math.min(innerHeight - 24, p0.y)) };
  const shares = split(n, k);
  const b = L.add(kind, n);
  renderHud();
  const dur = FLY.dur[kind], marks = [];
  const extra = FLY.pillHold[kind] ?? 0, gap = label ? extra + 60 + FLY.trailGap : 0;
  const host = document.body;
  shares.forEach((share, i) => {
    const pill = i === 0 && label;
    const m = markEl(kind, pill ? n : null);
    // 2こ目 から は 出る ところを すこし ちらす
    const a = i * 2.39996, r = i ? 16 + 5 * Math.min(i, 4) : 0;
    const sx = src.x + Math.cos(a) * r, sy = src.y + Math.sin(a) * r * 0.6;
    const dx = dst.x - sx, dy = dst.y - sy;
    // ゆるい カーブ（とちゅうで すこし 下へ ふくらむ）
    const bx = sx + dx * 0.45 - Math.sign(dx || 1) * Math.min(60, Math.abs(dy) * 0.25), by = sy + dy * 0.35 + Math.min(24, Math.abs(dy) * 0.15);
    const T = (x, y, s) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s})`;
    const hold = pill ? Math.min(0.55, (extra + 60) / (dur + extra)) : 0.14;   // 数の ピルは まず 読める ように とまる（ちぢまない）
    m.style.transform = T(sx, sy, 0.4);
    host.append(m);
    marks.push(m);
    liveMarks[kind].add(m);
    live++;
    let done = false;
    const land = () => {
      if (done) return; done = true;
      live--; m.remove(); liveMarks[kind].delete(m);
      // とどいた ぶんだけ ふやす（もう たし おわって いたら なにも しない）。さいごの 1こは すこし 大きく はねる
      if (L.arrive(b, share)) { if (b.left) renderHud(); else full(); bump(kind, !b.left); }   // さいごは「きょう ○／20」なども かきなおす
    };
    m.flyLand = land;
    const anim = m.animate([
      { offset: 0, transform: T(sx, sy, 0.4), opacity: 0 },
      { offset: 0.1, transform: T(sx, sy - 10, pill ? 1.15 : 1.05), opacity: 1, easing: 'ease-out' },
      { offset: hold, transform: T(sx, sy - 12, 1), opacity: 1, easing: 'ease-in' },
      { offset: hold + (1 - hold) * 0.5, transform: T(bx, by, pill ? 0.85 : 0.9), opacity: 1, easing: 'ease-in' },
      { offset: 1, transform: T(dst.x, dst.y, pill ? 0.5 : 0.6), opacity: 0.85 },
    ], { duration: pill ? dur + extra : dur, delay: delay + i * FLY.stagger + (i ? gap : 0), fill: 'both' });
    anim.onfinish = land;
    anim.oncancel = land;
  });
  // あんぜん：なにが あっても この じかんで のこりを 0 に（マークも けす）
  const total = delay + (shares.length - 1) * FLY.stagger + dur + extra + gap + FLY.safety;
  setTimeout(() => {
    for (const m of marks) { m.getAnimations?.().forEach((x) => x.cancel()); m.flyLand?.(); m.remove(); }
    if (b.left > 0) { L.finish(b); full(); bump(kind); }
  }, total);
}

/** いま とんでいる ぶん（確認用・テスト用） */
export const pendingOf = (kind) => L.pending(kind);
/** ぜんぶ すぐ たす（確認用） */
export function flushAll() { L.flush(); if (typeof document !== 'undefined') clearMarks(); full(); }
