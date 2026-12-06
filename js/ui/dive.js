// v0.11 しんかい たんけん係：せんすいかんの アニメ（数びょう。タップで とばせる）。しくみ（コイン・くじ）は js/adventure.js。
// ながれ：のりこむ（うみの うえ）→ ぶくぶく もぐる（ふかさが ふえる）→ まっくらな 中を サーチライトで さがす（ナレーション）
//        → ぽわーっと まっしろ → onDone（けっかの 画面は js/ui/adventure.js の showResult）。
// 絵は ぜんぶ CSS と SVG（Codex の 作画は つかわない）。見た目は css/dive.css。
// playDive({ rare, shiny, first, timing, onDone }) → { skip() }。rare（★4いじょう）・shiny は さいごの ひかりが 金いろに なる。
// first（はじめての 1かい）は さいしょの すこし だけ とばせない（だいじな 1かいめを 見のがさない。agy）。
import { el } from './common.js';

const NARR = ['まっくらな うみの そこを', 'サーチライトで てらすと…', 'あれ？ なにかが ひかった…！'];
const DEF_T = { board: 1100, dive: 1900, search: 3400, white: 900, noSkipFirst: 1500 };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** せんすいかん（きいろ・まるい まど・プロペラ・まえに ライト） */
export function subSvg() {
  return '<svg class="dv-sub-svg" viewBox="0 0 220 130" aria-hidden="true">'
    + '<g class="dv-prop"><ellipse cx="18" cy="72" rx="6" ry="22" fill="#e0a43a"/><ellipse cx="18" cy="72" rx="6" ry="22" fill="#c98b25" transform="rotate(90 18 72)" opacity=".6"/></g>'
    + '<rect x="22" y="66" width="18" height="12" rx="4" fill="#d9952c"/>'
    + '<path d="M86 34 h44 a8 8 0 0 1 8 8 v16 h-60 v-16 a8 8 0 0 1 8 -8z" fill="#f7c443"/>'
    + '<rect x="104" y="14" width="6" height="22" rx="3" fill="#8a9aa3"/><rect x="104" y="12" width="20" height="6" rx="3" fill="#8a9aa3"/>'
    + '<ellipse cx="112" cy="76" rx="78" ry="38" fill="#ffd34d"/>'
    + '<ellipse cx="112" cy="90" rx="70" ry="20" fill="#f2b632" opacity=".55"/>'
    + '<circle cx="84" cy="72" r="15" fill="#5c7f8f"/><circle cx="84" cy="72" r="11" fill="#a9e3f2"/><circle cx="80" cy="68" r="3.5" fill="#fff" opacity=".9"/>'
    + '<circle cx="124" cy="72" r="15" fill="#5c7f8f"/><circle cx="124" cy="72" r="11" fill="#a9e3f2"/><circle cx="120" cy="68" r="3.5" fill="#fff" opacity=".9"/>'
    + '<circle cx="160" cy="76" r="9" fill="#5c7f8f"/><circle cx="160" cy="76" r="6" fill="#a9e3f2"/>'
    + '<path d="M188 70 l14 -6 v24 l-14 -6z" fill="#8a9aa3"/><circle class="dv-lamp" cx="204" cy="76" r="7" fill="#fff6c2"/>'
    + '</svg>';
}

let cur = null;

export function playDive({ rare = false, shiny = false, first = false, timing = {}, onDone = () => {} } = {}) {
  if (cur) cur.finish(true);
  const T = { ...DEF_T, ...timing };
  const fast = reduced();
  const k = fast ? 0.35 : 1;
  const tB = T.board * k, tD = T.dive * k, tS = T.search * k, tW = T.white * k;
  const timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  let raf = 0, done = false, stage = '';
  const t0 = performance.now();
  const noSkipUntil = t0 + (first && !fast ? T.noSkipFirst : 0);

  const bubbles = el('div', { class: 'dv-bubbles' });
  for (let i = 0; i < 18; i++) {
    const b = el('i');
    b.style.left = ((i * 41) % 96) + 2 + '%';
    b.style.setProperty('--s', (6 + (i * 7) % 14) + 'px');
    b.style.animationDelay = ((i * 0.13) % 1.4) + 's';
    b.style.animationDuration = (1.2 + (i % 5) * 0.25) + 's';
    bubbles.append(b);
  }
  const snow = el('div', { class: 'dv-snow' });
  for (let i = 0; i < 26; i++) {
    const s = el('i');
    s.style.left = ((i * 37) % 100) + '%';
    s.style.top = ((i * 53) % 100) + '%';
    s.style.animationDelay = ((i * 0.31) % 3) + 's';
    snow.append(s);
  }
  // くらい 中に かくれている もの（ひかる てん・いわ）。サーチライトが あたると 見える
  const hidden = el('div', { class: 'dv-hide' },
    el('i', { class: 'dv-rock r1' }), el('i', { class: 'dv-rock r2' }), el('i', { class: 'dv-rock r3' }),
    el('i', { class: 'dv-glow g1' }), el('i', { class: 'dv-glow g2' }), el('i', { class: 'dv-glow g3' }),
    el('i', { class: 'dv-find' }));
  // ひかりの みち：ライトの 近くが あかるく、さきは ふんわり きえる（さきが 四角く 見えない ように。agy）
  const beam = el('div', { class: 'dv-beam', html: '<svg aria-hidden="true"><defs><linearGradient id="dv-beam-g" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff6c2" stop-opacity="0.32"/><stop offset="0.75" stop-color="#fff6c2" stop-opacity="0.12"/><stop offset="1" stop-color="#fff6c2" stop-opacity="0"/></linearGradient></defs><polygon points="0,0 0,0 0,0" fill="url(#dv-beam-g)"/></svg>' });
  const depthN = el('b', { text: '0' });
  const root = el('div', { id: 'dive-fx', class: 'dv-board' + (rare ? ' rare' : '') + (shiny ? ' shiny' : ''), role: 'dialog', 'aria-label': 'しんかいへ もぐる' },
    el('div', { class: 'dv-sea' }),
    el('div', { class: 'dv-waves' }),
    hidden, snow, bubbles, beam,
    el('div', { class: 'dv-sub', html: subSvg() }),
    el('div', { class: 'dv-dark' }),
    el('div', { class: 'dv-depth' }, 'ふかさ ', depthN, ' メートル'),
    el('div', { class: 'dv-title', text: 'せんすいかん しゅっぱつ！' }),
    el('div', { class: 'dv-narr' }, ...NARR.map((t) => el('span', { text: t }))),
    el('div', { class: 'dv-white' }),
    el('div', { class: 'dv-skip', text: 'タップで とばす' }));
  (document.getElementById('app') || document.body).append(root);
  const set = (s) => { stage = s; root.className = 'dv-' + s + (rare ? ' rare' : '') + (shiny ? ' shiny' : ''); };

  // ふかさの メーター（もぐる あいだ 0 → 1000）・サーチライトの うごき
  const DEPTH = 1000;
  const loop = (now) => {
    if (done) return;
    const tt = now - t0;
    if (stage === 'dive' || stage === 'board') {
      const p = Math.max(0, Math.min(1, (tt - tB) / tD));
      depthN.textContent = String(Math.round(p * p * DEPTH / 10) * 10);
    }
    if (stage === 'search' || stage === 'white') {
      const p = Math.max(0, Math.min(1, (tt - tB - tD) / tS));
      const r = root.getBoundingClientRect();
      // よこに ゆっくり さがして、さいごは まんなかの「なにか」に とまる
      const ease = p < 0.5 ? 0 : Math.min(1, (p - 0.5) / 0.2);   // 0.7 で まんなかに とまる（そこで「なにか」が ひかる）
      const wx = 0.5 + Math.sin(p * Math.PI * 2.2) * 0.32 * (1 - ease);
      const wy = 0.46 + Math.sin(p * Math.PI * 3.3 + 0.6) * 0.14 * (1 - ease);
      const lx = r.width * wx, ly = r.height * wy;
      root.style.setProperty('--lx', lx + 'px');
      root.style.setProperty('--ly', ly + 'px');
      const sub = root.querySelector('.dv-sub');
      const sr = sub.getBoundingClientRect();
      const nx = sr.right - r.left - sr.width * 0.04, ny = sr.top - r.top + sr.height * 0.58;
      const rad = Math.min(r.width, r.height) * 0.2;
      const svg = beam.querySelector('svg');
      svg.setAttribute('width', r.width); svg.setAttribute('height', r.height);
      // ライトから 光の わの 上と 下へ（三角の ひかり）
      const dir = Math.atan2(ly - ny, lx - nx), ang = dir + Math.PI / 2;
      const ox = Math.cos(ang) * rad * 0.62, oy = Math.sin(ang) * rad * 0.62;
      const fx = lx + Math.cos(dir) * rad * 0.35, fy = ly + Math.sin(dir) * rad * 0.35;   // 光の わの おくまで とどく
      beam.querySelector('polygon').setAttribute('points', `${nx},${ny} ${fx + ox},${fy + oy} ${fx - ox},${fy - oy}`);
      const g = beam.querySelector('linearGradient');
      g.setAttribute('x1', nx); g.setAttribute('y1', ny); g.setAttribute('x2', fx); g.setAttribute('y2', fy);
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  set('board');
  later(tB, () => set('dive'));
  later(tB + tD, () => set('search'));
  later(tB + tD + tS * 0.7, () => root.classList.add('found'));
  later(tB + tD + tS, () => set('white'));
  later(tB + tD + tS + tW, () => finish(false));

  function finish(silent) {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    for (const id of timers) clearTimeout(id);
    cur = null;
    // まっしろ から ふわっと けす（したに けっかの 画面が 出る）
    root.className = 'dv-white dv-out' + (rare ? ' rare' : '') + (shiny ? ' shiny' : '');
    setTimeout(() => root.remove(), fast ? 150 : 600);
    if (!silent) onDone();
  }
  // タップで とばす：まっしろ へ すぐ → けっか
  function skip() {
    if (done || performance.now() < noSkipUntil) return;
    if (stage === 'white') return finish(false);
    for (const id of timers) clearTimeout(id);
    timers.length = 0;
    set('white');
    later(fast ? 120 : 380, () => finish(false));
  }
  root.addEventListener('click', (e) => { e.stopPropagation(); skip(); });
  cur = { skip, finish };
  return cur;
}

/** いま うごいて いるか（playtest・ほかの 画面が まつ） */
export const playing = () => !!cur;
