// ずかん：持ったことのある魚は絵、まだの魚はシルエット。コンプリート率。
// v0.11 おやすみ・ずかん係：エリア（かわ・うみ・いけ・しんかい …）の タブ。おみせ・つり・ガサガサ・とくべつ・しんかい の ぜんぶを のせる
// （まえは price のある おみせの 子だけ だった）。いちど 手に入れたら ゆずっても きろくは のこる。
// キラキラの 子を 手に入れた ことの ある しゅるいは ✨（いちらん・くわしい 画面）。
import { $, el, dialog, stars, RARITY_LABEL } from './common.js';
import { sizeParams } from '../size.js';   // v0.6 個体差（個体差係）

let G = null;
let area = 'all';            // 'all' か 水の しゅるい（sim.dexAreas）
export function init(g) { G = g; }

const WATER_IC = { fresh: '🌿', salt: '🌊', pond: '🪷', deep: '🔦' };
const wname = (w) => G.sim.balance().WATERS?.[w]?.name || w;
/** ずかんに のせる 魚（ゆめ用 いがい ぜんぶ。area を わたすと その エリア） */
function dexList(w = null) {
  if (G.sim.dexList) return G.sim.dexList(w === 'all' ? null : w);
  return G.data.FISH.filter((f) => !f.hidden && f.obtain !== 'dream' && (!w || w === 'all' || f.water === w));
}
/** まだ の この ヒント：どこで あえるか */
function whereHint(f) {
  switch (f.obtain) {
    case 'fishing': return 'ぼうけんの うみで つって みよう';
    case 'gasagasa': return 'ぼうけんの いけで ガサガサ してみよう';
    case 'premium': return 'おみせの とくべつ コーナーで あえるよ';
    case 'deep': return 'ぼうけんの しんかいで さがして みよう';
    default: return 'おみせで みつけてみよう';
  }
}

const GOT = { shop: 'おみせで かえるよ', fishing: 'うみで つれるよ', gasagasa: 'いけで ガサガサ', premium: 'とくべつ コーナー', deep: 'しんかいで みつかるよ' };

/** みつけた かず／ぜんぶ。とくべつ（課金）の こは もって いる ときだけ かぞえる（かわなくても ぜんぶ そろう。agy） */
function rate(list) {
  const all = list.filter((f) => f.obtain !== 'premium' || G.state.dex[f.id]);
  return { got: all.filter((f) => G.state.dex[f.id]).length, all: all.length };
}

/** エリアの タブ（ずかんの 見出しに つくる。index.html は さわらない） */
function renderTabs() {
  const head = $('#scr-dex .sheet-head');
  let tabs = $('#dex-tabs');
  if (!tabs && head) { tabs = el('div', { id: 'dex-tabs', class: 'tabs' }); head.append(tabs); }
  if (!tabs) return;
  const areas = G.sim.dexAreas ? G.sim.dexAreas() : ['fresh', 'salt', 'pond'];
  if (area !== 'all' && !areas.includes(area)) area = 'all';
  tabs.replaceChildren(...[['all', 'ぜんぶ'], ...areas.map((w) => [w, `${WATER_IC[w] || '💧'} ${wname(w)}`])].map(([k, lb]) => {
    const { got, all } = rate(dexList(k));
    return el('button', { class: 'tab' + (area === k ? ' on' : '') + (all && got === all ? ' done' : ''), 'data-area': k, onclick: () => { area = k; show(G); } },
      lb, el('span', { class: 'dex-tab-n', text: `${got}/${all}` }));
  }));
}

export function show(g) {
  G = g;
  renderTabs();
  const list = dexList(area);
  const { got, all } = rate(list);
  const pct = all ? Math.floor((got / all) * 100) : 0;
  $('#dex-rate').replaceChildren(`みつけた ${got}／${all}`, el('span', { class: 'rate-bar', title: pct + '%' }, el('i', { style: { width: pct + '%' } })));
  const grid = $('#dex-list');
  grid.replaceChildren(...list.map((f) => {
    const have = !!G.state.dex[f.id];
    return el('button', { class: 'dex-item' + (have ? '' : ' unknown') + (G.state.dex[f.id]?.shiny > 0 ? ' has-shiny' : ''), 'data-id': f.id, onclick: () => detail(f, have) },
      el('div', { class: 'pic' }, el('img', { src: f.texture, alt: '', onerror: (e) => { e.target.replaceWith(el('span', { class: 'pic-alt', text: '🐟' })); } }), ...badges(f.id)),
      el('div', { class: 'nm', text: have ? f.name : '？？？' }),
      f.obtain === 'premium' && !have ? el('span', { class: 'dex-special', text: 'とくべつ' }) : null,
      el('div', { class: 'stars', text: stars(f.rarity || 1) }));
  }));
  grid.scrollTop = 0;
}

async function detail(f, have) {
  const body = [el('div', { class: 'dex-pic' }, el('img', { src: f.texture, alt: '', style: have ? {} : { filter: 'brightness(0) opacity(0.25)' } }), ...(have ? badges(f.id) : []))];
  if (!have) {
    body.push(el('div', { class: 'big', text: '？？？' }), el('div', { class: 'small', text: `${RARITY_LABEL[f.rarity] || ''}　${whereHint(f)}` }));
  } else {
    const all = dexList();
    const likes = (f.likes || []).map((tag) => G.data.ITEMS.find((i) => i.tag === tag && i.price != null)?.name).filter(Boolean);
    const friends = all.filter((o) => o.id !== f.id && G.data.compatOf(f.id, o.id) === 2).map((o) => o.name);
    const nigate = all.filter((o) => G.data.compatOf(f.id, o.id) === 0).map((o) => o.name);
    body.push(
      el('div', { class: 'big', text: f.name }),
      el('div', { class: 'stars', text: stars(f.rarity || 1) + '　' + (RARITY_LABEL[f.rarity] || '') }),
      el('div', { class: 'small', text: `すむ ところ：${wname(f.water)}（${GOT[f.obtain] || GOT.shop}）` }),
      el('div', { class: 'small', text: f.intro || '' }),
      f.temp ? el('div', { class: 'small', text: `みずの あたたかさ：${f.temp.min}〜${f.temp.max}ど（${f.temp.best}どが すき）` }) : null,
      ...sizeLines(f),
      likes.length ? el('div', { class: 'small', text: `すきな もの：${likes.join('、')}` }) : null,
      friends.length ? el('div', { class: 'small', text: `なかよし：${friends.slice(0, 4).join('、')}${friends.length > 4 ? ` ほか ${friends.length - 4}しゅるい` : ''}` }) : null,
      nigate.length ? el('div', { class: 'small', text: `にがて：${nigate.slice(0, 4).join('、')}${nigate.length > 4 ? ` ほか ${nigate.length - 4}しゅるい` : ''}` }) : null,   // ながく なりすぎない ように 4つまで
      el('div', { class: 'small', text: `ビタミン：${(G.state.dex[f.id]?.vitaminTried || G.state.vitaminSeen?.[f.id]) ? (G.sim.data().VITAMIN_DEX?.[f.vitamin || 'ok'] || '') : '？'}` }),
      f.hint ? el('div', { class: 'small', text: '💡 ' + f.hint }) : null,
    );
  }
  document.body.classList.add('dex-dlg');   // v0.11：ながい ときは 本文だけ スクロール・とじる は いつも 見える（Codex・agy）
  try { await dialog(body.filter(Boolean), [{ label: 'とじる', value: true, kind: 'soft' }]); } finally { document.body.classList.remove('dex-dlg'); }
}

// ---------- v0.6 個体差：おうかん・キラキラ・おおきさの きろく（個体差係）----------
/** えの すみの しるし：👑（上位10% の おおきさの こを ビッグまで そだてた／手に入れた）・✨（キラキラ。2ひき いじょうは かず） */
function badges(id) {
  const d = G.state.dex[id];
  if (!d) return [];
  const out = [];
  if (d.crown) out.push(el('span', { class: 'dex-crown', title: 'おうかん', text: '👑' }));
  if (d.shiny > 0) out.push(el('span', { class: 'dex-shiny', title: 'キラキラ', text: d.shiny > 1 ? '✨' + d.shiny : '✨' }));
  return out;
}
const cm = (x) => String(Math.round(x * 10) / 10);   // カードと おなじ 0.1 きざみ
/** しょうさい：おおきさの めやす・きろく・おうかん・キラキラ */
function sizeLines(f) {
  const d = G.state.dex[f.id] || {};
  const P = sizeParams(f);
  const r = (x) => String(Math.round(x));
  const lines = [el('div', { class: 'small', text: `おおきさ：ちびっこ ${cm(P.stages[0])} → おとな ${cm(P.stages[1])} → ビッグ ${r(P.min)}〜${r(P.max)} センチ` })];
  if (Number.isFinite(d.maxCm)) {
    if (d.minCm === d.maxCm) lines.push(el('div', { class: 'small dex-rec', text: `📏 ビッグに そだった こ：${cm(d.maxCm)}cm` }));
    else lines.push(el('div', { class: 'small dex-rec' }, el('span', { class: 'nw', text: `📏 いちばん おおきい ${cm(d.maxCm)}cm` }), ' ', el('span', { class: 'nw', text: `いちばん ちいさい ${cm(d.minCm)}cm` })));
  } else lines.push(el('div', { class: 'small dex-rec', text: '📏 ビッグに そだてると おおきさが きろく されるよ' }));
  if (d.crown) lines.push(el('div', { class: 'small dex-rec', text: '👑 おうかん サイズを そだてたよ！' }));
  if (d.shiny > 0) lines.push(el('div', { class: 'small dex-rec dex-rec-shiny', text: `✨ キラキラの こを てに いれたよ（${d.shiny}ひき）` }));
  return lines;
}
