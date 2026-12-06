// おさかなルーム 本体（画面の切り替え・時計・セーブ）。
import { VERSION } from './version.js';
import { FISH } from './data/fish.js';
import { ITEMS } from './data/items.js';
import { compatOf } from './data/compat.js';
import * as S from './state.js';
import * as sim from './sim.js';
import * as IAP from './iap.js';   // v0.7 課金係
import { $, $$, toast, bumpCoins, dialog, el } from './ui/common.js';
import * as room from './ui/room.js';
import * as roomMenu from './ui/roommenu.js';   // v0.10.3 メニュー係：へやの「メニュー」
import * as tankUi from './ui/tank.js';
import * as shop from './ui/shop.js';
import * as dex from './ui/dex.js';
import * as missions from './ui/missions.js';
import * as photo from './ui/photo.js';
import * as tutorial from './ui/tutorial.js';
import { initAwake, awakeState } from './ui/awake.js';
import { initBgmUi, wirePicker, bgmNow } from './ui/bgm-ui.js';
import { makeClock, clockOf } from './ui/clock.js';   // v0.8 ゆめ係：HUD の とけい
import { initFly, fly, hudText } from './ui/flyfx.js';
import { subSvg } from './ui/dive.js';   // v0.11 しんかい たんけん係：アナウンスの せんすいかんの 絵   // v0.10.2 とぶコイン係：もらった コイン・ハートが 上へ とぶ

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');

// まだ届いていないかもしれないデータは、無くても動くように読む
async function optional(path) {
  try { return await import(path); } catch (e) { if (DEBUG) console.info('なし', path, e.message); return {}; }
}

async function boot() {
  const [balance, missionData, hintData, tutorialData] = await Promise.all([
    optional('./data/balance.js'), optional('./data/missions.js'), optional('./data/hints.js'), optional('./data/tutorial.js'),
  ]);
  const data = sim.setup({ FISH, ITEMS, compatOf, balance, missions: missionData, hints: hintData, tutorial: tutorialData });
  // v0.7 課金係：とくべつ コーナー。公開版は 'none'（買えない）。?iaptest の ときだけ にせの 購入で、セーブも べつ
  IAP.initIap({ search: location.search, host: location.hostname });   // テストは localhost だけ
  if (IAP.isTest()) S.useSaveKey(S.SAVE_KEY + '-iaptest', { copyFrom: S.SAVE_KEY });

  if (params.has('reset')) {
    S.resetSave();
    // もういちど よみこんでも 消えないように、URL から reset を とる
    params.delete('reset');
    history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : ''));
  }
  const state = S.load(sim.initialValues());
  sim.normalize(state);
  IAP.norm(state);
  const healed = IAP.heal(state);   // 買ったのに いない 子（セーブの まえに とじた など）を おやすみすいそうへ

  /** みんなで使う入れもの */
  const G = {
    version: VERSION, debug: DEBUG, data, state, sim, S,
    screen: null, prevScreen: 'room', aq: null,
    listeners: {},
    on(name, fn) { (this.listeners[name] ||= []).push(fn); },
    emit(name, payload) { for (const fn of this.listeners[name] || []) { try { fn(payload); } catch (e) { console.error(e); } } },
    /** いま 見ている 水槽 */
    tank() { return state.tanks.find((t) => t.id === state.ui.tankId) || state.tanks[0]; },
    setTank(id) { if (state.tanks.some((t) => t.id === id)) { state.ui.tankId = id; this.markDirty(); } },
    dirty: false,
    markDirty() { this.dirty = true; },
    saveNow() { this.dirty = false; S.save(state); },
    go, refreshHud,
    /** コインを足して数字を跳ねさせる */
    coins(n, why, from = null) { const c0 = state.coins; const got = S.addCoins(state, n); if (got) { fly('coin', state.coins - c0, from);   /* 上限で へった ときも ほんとうに ふえた ぶん だけ */ if (why) toast(why, 'gold'); refreshHud(); this.markDirty(); } return got; },
    /** v0.10.2：もらった コイン（'coin'）・ハート（'heart'）を from（要素・{x,y}・null）から 上の 集計へ とばす。セーブの 値は さきに ふやして おく */
    fly,
    /** sim のできごとを画面に出す */
    handleEvents(events) { for (const ev of events || []) this.emit('sim', ev); },
  };
  window.G = G;   // 確認用
  initFly(G);
  G.iap = IAP; G.iapHealed = healed;   // v0.7 課金係（画面は js/ui/premium.js）

  // ---------- 画面の切り替え ----------
  const SHEETS = ['shop', 'dex', 'missions'];
  // v0.5：あとから 足す 画面（js/ui/help.js など）。G.addScreen('help', { show(G, opts), hide(G) }) で とうろく
  const EXTRA = {};
  G.addScreen = (name, mod, { sheet = true } = {}) => { EXTRA[name] = mod; if (sheet && !SHEETS.includes(name)) SHEETS.push(name); };
  G.hasScreen = (name) => !!EXTRA[name];   // v0.8 ゆめ係：おえかき（'draw'）が とうろく されているか
  function go(name, opts = {}) {
    if (name === G.screen) {
      // おなじ 画面でも タブや 水槽が かわったら かきなおす
      if (name === 'shop') shop.show(G, opts);
      return;
    }
    const from = G.screen;
    if (from && !SHEETS.includes(from)) G.prevScreen = from;
    G.screen = name;
    for (const s of $$('.screen')) s.hidden = s.dataset.screen !== name;
    // すいそうの3Dは すいそう画面のときだけ動かす（シートの後ろでは止める）
    if (name === 'tank') tankUi.show(G); else tankUi.hide(G);
    if (name === 'room') room.show(G, { from });
    if (name === 'shop') shop.show(G, opts);
    if (name === 'dex') dex.show(G);
    if (name === 'missions') missions.show(G);
    if (from && EXTRA[from]) EXTRA[from].hide?.(G);
    if (EXTRA[name]) EXTRA[name].show?.(G, opts);
    $('#btn-back').hidden = name === 'room';
    $('#btn-back .lb').textContent = SHEETS.includes(name) ? 'もどる' : 'へや';
    $('#btn-menu').hidden = name !== 'tank';
    state.ui.lastScreen = SHEETS.includes(name) ? G.prevScreen : name;
    document.body.classList.toggle('on-sheet', SHEETS.includes(name));
    document.body.classList.toggle('on-room', name === 'room');
    G.emit('screen', name);
  }
  G.on('action', (a) => { if (a.type === 'openTank') state.stats.openTank = (state.stats.openTank || 0) + 1; });
  $('#btn-back').addEventListener('click', () => {
    if (SHEETS.includes(G.screen)) go(G.prevScreen || 'room'); else go('room');
  });
  $('#btn-menu').addEventListener('click', async () => {
    const v = await dialog([el('div', { class: 'big', text: 'どこへ いく？' })], [
      { label: '🛒 おみせ', value: 'shop' }, { label: '📖 ずかん', value: 'dex' }, { label: '⭐ ミッション', value: 'missions' },
    ]);
    if (v) go(v);
  });

  // ---------- 上の帯 ----------
  let lastPhase = null, hudClock = null;
  function refreshHud() {
    const m = state.clock.min;
    $('#hud-day').textContent = `${sim.gameDay(m)}にちめ`;
    const ph = S.phaseOf(m);
    $('#hud-phase').textContent = S.PHASE_LABEL[ph];
    $('#hud-phase-ic').textContent = { morning: '🌅', noon: '☀️', evening: '🌇', night: '🌙' }[ph];
    // v0.8 ゆめ係：小さな まるい とけい＋「6:30」（5ふん きざみ・12じかんせい。js/ui/clock.js）
    if (!hudClock) {
      hudClock = makeClock({ className: 'hud-ck', ticks: 4 });
      $('#hud-time').append(el('span', { id: 'hud-clock' }, hudClock, el('b', { id: 'hud-clock-t' })));
    }
    hudClock.update(m);
    $('#hud-clock-t').textContent = clockOf(m).text;
    // v0.10.2：とんでいる とちゅうの ぶんだけ おくらせて 出す（とどく たびに ふえる。さいごは かならず 本当の 数）
    $('#hud-coin-n').textContent = hudText('coin', state.coins);
    $('#hud-heart-n').textContent = hudText('heart', state.hearts || 0);
    $('#hud-heart-day').textContent = `きょう ${Math.min(state.daily.hearts || 0, sim.balance().HEART.perDay ?? 20)}／${sim.balance().HEART.perDay ?? 20}`;
    document.body.classList.toggle('night', ph === 'night');
    if (ph !== lastPhase) { lastPhase = ph; G.emit('phase', ph); }
    const n = missions.claimableCount(G);
    const b = $('#room-nav .badge');
    b.hidden = !n; b.textContent = n;
    $('#btn-menu').classList.toggle('has-badge', n > 0);
  }

  // ---------- 時計 ----------
  let saveAcc = 0;
  const clock = S.createClock((gameMin) => {
    if (tutorial.pausesClock(G) || celebrating) return;   // チュートリアル・大きな お知らせの あいだは とめる
    const events = sim.tick(state, gameMin);
    G.handleEvents(events);
    refreshHud();
    G.emit('tick', gameMin);
    G.markDirty();
    saveAcc += gameMin;
    if (saveAcc >= 10) { saveAcc = 0; G.saveNow(); }   // ゲーム10分（4びょう）ごと
  });
  G.clock = clock;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') G.saveNow(); });
  window.addEventListener('pagehide', () => G.saveNow());

  // ---------- かいほうの おいわい ----------
  // balance.js UNLOCK.tank6.banner を 1まいずつ（タップで つぎへ）。出ている あいだは 時計を とめる。
  let celebrating = false;
  function celebrate() {
    if (!state.notices?.tank6 || celebrating) return;
    if (!state.tutorial.done) return;              // チュートリアルが おわってから
    const box = $('#celebrate');
    const pages = sim.balance().UNLOCK?.tank6?.banner || ['うみの すいそうが かえるように なったよ！'];
    let page = 0;
    celebrating = true;
    const showPage = () => {
      box.querySelector('.cel-ic').textContent = page === 0 ? '🌊' : '🐠';
      box.querySelector('.cel-text').textContent = pages[page];
      const last = page >= pages.length - 1;
      box.querySelector('.cel-sub').textContent = '';
      box.querySelector('.cel-ok').textContent = last ? 'やったー！' : 'つぎへ';
      box.querySelector('.cel-shop').hidden = !last;
      box.querySelector('.cel-shop').textContent = '🛒 おみせへ';   // v0.8：ゆめのすいそうの おしらせと おなじ はこ なので もどす
      box.classList.remove('dream');
      const cf = box.querySelector('.confetti');
      cf.replaceChildren();
      const colors = ['#b8e4f5', '#a8dcc3', '#ffe08a', '#f5b7a9'];
      for (let i = 0; i < 24; i++) {
        const p = el('i');
        p.style.left = ((i * 37 + page * 11) % 100) + '%';
        p.style.background = colors[i % 4];
        p.style.animationDelay = ((i * 0.07) % 0.6) + 's';
        p.style.setProperty('--rx', ((i * 53) % 360) + 'deg');
        cf.append(p);
      }
    };
    const close = (toShop) => {
      box.hidden = true;
      celebrating = false;
      delete state.notices.tank6;
      G.saveNow();
      if (toShop) go('shop', { tab: 'tanks' });      // 水槽の 売り場へ ちょくせつ
      G.emit('changed');
      setTimeout(celebrateDream, 700);               // v0.8 ゆめのすいそうの おしらせが まって いれば つぎに
    };
    box.querySelector('.cel-ok').onclick = () => { if (page < pages.length - 1) { page++; showPage(); } else close(false); };
    box.querySelector('.cel-shop').onclick = () => close(true);
    showPage();
    box.hidden = false;
  }
  // v0.8 ゆめ係：ゆめのすいそうの プレゼント（state.notices.dream = { tankId, stored }）。おなじ はこを つかう・あいだは 時計を とめる
  function celebrateDream() {
    const nt = state.notices?.dream;
    if (!nt || celebrating || !state.tutorial.done) return;
    const box = $('#celebrate');
    const t = state.tanks.find((x) => x.id === nt.tankId);
    const inStorage = !t && (state.storage || []).some((x) => x.id === nt.tankId);
    celebrating = true;
    box.classList.add('dream');
    box.querySelector('.cel-ic').textContent = '🌙';
    box.querySelector('.cel-text').textContent = 'ゆめのすいそうを もらったよ！';
    box.querySelector('.cel-sub').textContent = inStorage ? 'へやが いっぱい だったので そうこに いれたよ。そうこから だして、いきものを かいて みよう' : 'タップして いきものを かいて みよう';
    const ok = box.querySelector('.cel-ok'), go2 = box.querySelector('.cel-shop');
    ok.textContent = 'あとで';
    go2.textContent = inStorage ? '📦 そうこへ' : '✨ みに いく';
    go2.hidden = !t && !inStorage;
    const cf = box.querySelector('.confetti');
    cf.replaceChildren();
    const colors = ['#d9c8ff', '#b8e4f5', '#fff3b0', '#f7c8e8'];
    for (let i = 0; i < 28; i++) {
      const p = el('i');
      p.style.left = ((i * 37) % 100) + '%';
      p.style.background = colors[i % 4];
      p.style.animationDelay = ((i * 0.07) % 0.6) + 's';
      p.style.setProperty('--rx', ((i * 53) % 360) + 'deg');
      cf.append(p);
    }
    const close = (goTo) => {
      box.hidden = true;
      box.classList.remove('dream');
      celebrating = false;
      delete state.notices.dream;
      G.saveNow();
      if (goTo && inStorage) go('storage');
      else if (goTo && t) {
        G.setTank(t.id);
        if (G.screen === 'tank') { tankUi.hide(G); tankUi.show(G); } else go('tank');
        G.emit('action', { type: 'openTank', tankId: t.id });
      }
      G.emit('changed');
    };
    ok.onclick = () => close(false);
    go2.onclick = () => close(true);
    box.hidden = false;
  }
  G.celebrating = () => celebrating;
  G.celebrate = celebrate;
  G.celebrateDream = celebrateDream;
  // v0.9 おせわき係：じどう おせわきを もらった あんない（state.notices.autoCare）。3まいの かみしばい → つけに いく。
  // おなじ はこ（#celebrate）を つかい、あいだは 時計を とめる。チュートリアル中・ほかの おしらせ中は まつ（おわって 'changed' の あとに 出る）
  function celebrateAutoCare() {
    if (!state.notices?.autoCare || celebrating || !state.tutorial.done || G.tutorialBusy?.()) return;
    if (!sim.autocare?.unlocked(state)) { delete state.notices.autoCare; return; }
    const box = $('#celebrate');
    const n = sim.balance().AUTOCARE?.count ?? 3;
    const pic = () => el('img', { src: 'assets/items/auto_care.png', alt: '' });
    const pages = [
      { ic: '🎉', text: 'すいそうが 6つに なったね！', sub: `おいわいに じどう おせわきを ${n}つ プレゼント！` },
      { ic: pic, text: 'おせわが たいへんな ときは\nじどう おせわきを つけてね', sub: 'おなかが すいたら ごはん、よごれたら みずかえと おそうじを して くれるよ' },
      { ic: pic, text: 'すいそうを ひらいて\n「じどう おせわき」の ボタンで つけられるよ', sub: 'コインや ハートは じぶんで おせわ した ときに ふえるよ。はずして つけかえも できるよ' },
    ];
    let page = 0;
    celebrating = true;
    box.classList.add('autocare');
    const dots = el('div', { class: 'cel-page' });
    box.querySelector('.cel-sub').after(dots);
    const ok = box.querySelector('.cel-ok'), go2 = box.querySelector('.cel-shop');
    const showPage = () => {
      const p = pages[page];
      const ic = box.querySelector('.cel-ic');
      if (typeof p.ic === 'function') ic.replaceChildren(p.ic()); else ic.textContent = p.ic;
      box.querySelector('.cel-text').textContent = p.text;
      box.querySelector('.cel-sub').textContent = p.sub;
      dots.textContent = pages.map((_, i) => (i === page ? '●' : '○')).join('');
      const last = page >= pages.length - 1;
      ok.textContent = last ? 'あとで' : 'つぎへ';
      go2.hidden = !last;
      go2.textContent = '🤖 つけに いく';
      const cf = box.querySelector('.confetti');
      cf.replaceChildren();
      if (page === 0) {
        const colors = ['#a8dcc3', '#b8e4f5', '#ffe08a', '#d9f2e6'];
        for (let i = 0; i < 24; i++) {
          const q = el('i');
          q.style.left = ((i * 37) % 100) + '%';
          q.style.background = colors[i % 4];
          q.style.animationDelay = ((i * 0.07) % 0.6) + 's';
          q.style.setProperty('--rx', ((i * 53) % 360) + 'deg');
          cf.append(q);
        }
      }
    };
    const close = (goTo) => {
      box.hidden = true;
      box.classList.remove('autocare');
      dots.remove();
      go2.textContent = '🛒 おみせへ';
      celebrating = false;
      delete state.notices.autoCare;
      G.saveNow();
      toast(`じどう おせわきを ${n}こ もらったよ`, 'gold');
      if (goTo) {
        // いま 見ている すいそう → へやの わくの じゅんで、まだ ついて いない ふつうの すいそう
        const cand = [G.tank()].concat(state.tanks.slice().sort((a, b) => a.slot - b.slot)).find((t) => sim.autocare.canHold(t) && t.autoCare !== true);
        if (cand) {
          G.setTank(cand.id);
          if (G.screen === 'tank') { tankUi.hide(G); tankUi.show(G); } else go('tank');
          G.emit('action', { type: 'openTank', tankId: cand.id });
          setTimeout(() => { const b = $('#ac-sw'); if (b) { b.classList.add('hint-glow'); setTimeout(() => b.classList.remove('hint-glow'), 6000); } }, 300);
        }
      }
      G.emit('changed');
    };
    ok.onclick = () => { if (page < pages.length - 1) { page++; showPage(); } else close(false); };
    go2.onclick = () => close(true);
    showPage();
    box.hidden = false;
  }
  G.celebrateAutoCare = celebrateAutoCare;
  // v0.11 しんかい たんけん係：すいそう 6つで しんかい と さかな レースが ひらいた アナウンス（state.notices.deep = { race, tankId, stored }）。
  // おなじ はこ（#celebrate）・大きな 字・タップで つぎへ（3まい）。あいだは 時計を とめる。
  // じゅんばん：じどう おせわきの あんない（おなじ 6つ）が さき。それが おわって へやに もどった とき に 出す
  // （おせわきを つけに いった とちゅうで じゃま しない）。チュートリアル中・ほかの おしらせ中も まつ。1かい 見たら notices.deep を けす。
  function celebrateDeep() {
    const nt = state.notices?.deep;
    if (!nt || celebrating || !state.tutorial.done || G.tutorialBusy?.()) return;
    if (!sim.deep?.isOpen(state)) { delete state.notices.deep; return; }
    if (state.notices?.autoCare || G.screen !== 'room') return;   // おせわきが さき・へやで 出す
    if (!$('#adv-cel')?.hidden || !$('#dialog')?.hidden || $('#dive-fx')) { setTimeout(celebrateDeep, 1500); return; }
    const box = $('#celebrate');
    const race = !!nt.race;
    const t = nt.tankId ? state.tanks.concat(state.storage || []).find((x) => x.id === nt.tankId) : null;
    const stored = !!t && (state.storage || []).includes(t);
    const sub = () => el('span', { class: 'cel-sub-art', html: subSvg() });
    const tankPic = () => el('img', { src: data.itemById.tank_deep?.icon || 'assets/items/tank_deep.png', alt: '', onerror: (e) => { e.target.replaceWith(el('span', { text: '🫙' })); } });
    const pages = [
      { ic: () => [sub(), race ? el('span', { text: '🏁' }) : null], text: race ? 'しんかい たんけん と\nさかな レースが\nあそべるように なったよ！' : 'しんかい たんけんが\nあそべるように なったよ！', sub: 'すいそうが 6つに なったね！ すごい！' },
      { ic: () => [tankPic()], text: 'プレゼント！\nしんかいの すいそう', sub: !t ? 'すいそうが いっぱい なので、あきが できたら とどくよ' : stored ? 'へやが いっぱい なので、そうこに いれたよ' : 'へやに おいたよ。くらい みずの すいそう だよ' },
      { ic: () => [el('span', { text: '🧭' }), race ? el('span', { text: '🏁' }) : null], text: race ? 'しんかいは メニューの「ぼうけん」から\nレースは メニューの「レース」から' : 'しんかいは メニューの\n「ぼうけん」から いけるよ',
        sub: 'はじめての たんけんは むりょう だよ！' },   // やじるしの あんないは 本文と かぶるので なし（Codex）
    ];
    let page = 0;
    celebrating = true;
    box.classList.add('deep');
    const dots = el('div', { class: 'cel-page' });
    const where = el('div', { class: 'cel-where' });
    box.querySelector('.cel-sub').after(where, dots);
    const ok = box.querySelector('.cel-ok'), go2 = box.querySelector('.cel-shop');
    const showPage = () => {
      const p = pages[page];
      box.querySelector('.cel-ic').replaceChildren(...p.ic().filter(Boolean));
      box.querySelector('.cel-text').textContent = p.text;
      box.querySelector('.cel-sub').textContent = p.sub;
      where.replaceChildren(...(p.where || []).map((w) => el('span', { text: w })));
      dots.textContent = pages.map((_, i) => (i === page ? '●' : '○')).join('');
      const last = page >= pages.length - 1;
      ok.textContent = last ? 'あとで' : 'つぎへ';
      go2.hidden = !last;
      go2.textContent = 'しんかいへ いく';
      const cf = box.querySelector('.confetti');
      cf.replaceChildren();
      if (page < 2) {
        const colors = ['#7fe8ff', '#b8e4f5', '#ffe08a', '#c8a7ff'];
        for (let i = 0; i < 28; i++) {
          const q = el('i');
          q.style.left = ((i * 37 + page * 13) % 100) + '%';
          q.style.background = colors[i % 4];
          q.style.animationDelay = ((i * 0.07) % 0.6) + 's';
          q.style.setProperty('--rx', ((i * 53) % 360) + 'deg');
          cf.append(q);
        }
      }
    };
    const close = (goTo) => {
      box.hidden = true;
      box.classList.remove('deep');
      where.remove(); dots.remove();
      go2.textContent = '🛒 おみせへ';
      celebrating = false;
      delete state.notices.deep;
      G.saveNow();
      if (goTo) go('adventure', { place: 'deep' });
      G.emit('changed');
    };
    ok.onclick = () => { if (page < pages.length - 1) { page++; showPage(); } else close(false); };
    go2.onclick = () => close(true);
    showPage();
    box.hidden = false;
  }
  G.celebrateDeep = celebrateDeep;
  G.on('sim', (ev) => { if (ev.type === 'deepOpen') setTimeout(celebrateDeep, 1000); });
  G.on('changed', () => { if (state.notices?.deep && !celebrating) setTimeout(celebrateDeep, 1200); });   // おせわきの あんないが おわった あと
  G.on('screen', (name) => { if (name === 'room' && state.notices?.deep) setTimeout(celebrateDeep, 900); });   // へやに もどった とき
  G.on('sim', (ev) => { if (ev.type === 'unlock') setTimeout(celebrate, 400); if (ev.type === 'dreamGift') setTimeout(celebrateDream, 400); if (ev.type === 'autoCareGift') setTimeout(celebrateAutoCare, 600); });
  G.on('changed', () => { if (state.notices?.autoCare && !celebrating) setTimeout(celebrateAutoCare, 900); });   // ほかの おしらせが おわった あと
  $('#hud-hearts').addEventListener('click', () => toast('さかなを なでると ハートが たまるよ'));

  // ---------- 各画面 ----------
  room.init(G); roomMenu.init(G); tankUi.init(G); shop.init(G); dex.init(G); missions.init(G); photo.init(G); tutorial.init(G);
  // v0.5：ヘルプ・こうしん りれき（案内係）／ミニゲーム・かりすいそう・プレイヤー（ゲーム係）。無くても うごく
  for (const m of await Promise.all(['./ui/help.js', './ui/changelog.js', './ui/minigame.js', './ui/box.js', './ui/player.js', './ui/storage.js', './ui/adventure.js', './ui/premium.js', './ui/draw.js', './ui/autocare.js', './ui/race.js'].map(optional))) m.init?.(G);   // v0.7 premium：課金係・v0.8 draw：おえかき係・v0.9 autocare：おせわき係・v0.10 race：レース係

  // ずっと押していると出るメニューや、ダブルタップの拡大を止める
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  let lastTouch = 0;
  document.addEventListener('touchend', (e) => { const now = Date.now(); if (now - lastTouch < 320 && !e.target.closest('.grid, .list')) e.preventDefault(); lastTouch = now; }, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || !e.target.closest('.grid, .list')) e.preventDefault(); }, { passive: false });

  refreshHud();
  const start = state.tutorial.done ? (state.ui.lastScreen === 'tank' ? 'tank' : 'room') : 'room';
  go(start);
  clock.start();
  tutorial.resume(G);
  // v0.1 の セーブで もう 6ぴき いた・まえに 見のがした ときも ここで おいわい
  setTimeout(celebrate, 900);
  setTimeout(celebrateDream, 1100);   // v0.8：まえに ひらいた ときに もらって まだ 見て いない・ひらいた とき もらった
  setTimeout(celebrateAutoCare, 1300);   // v0.9：もう すいそうが 6つ ある 人・まえに 見のがした 人
  setTimeout(celebrateDeep, 1700);   // v0.11：もう すいそうが 6つ ある 人（つぎに ひらいた とき 1かいだけ）・まえに 見のがした 人
  G.on('tutorialDone', () => setTimeout(celebrate, 1200));
  G.on('tutorialDone', () => setTimeout(celebrateAutoCare, 1600));
  G.on('tutorialDone', () => setTimeout(celebrateDeep, 2200));

  // あそんでいる あいだは 画面を くらく しない（Wake Lock、だめなら 無音の 小さな 動画）
  initAwake();
  G.awake = awakeState;
  // おんがく（js/bgm.js が とどいていれば ボタンを 出す）
  wirePicker();
  initBgmUi(G);
  G.bgmNow = bgmNow;
  if (DEBUG) setupDebug(G);
  registerSW();
}

// ---------- デバッグ（?debug=1）----------
function setupDebug(G) {
  const box = $('#debug');
  box.hidden = false;
  const btn = (label, fn) => box.append(el('button', { text: label, onclick: fn }));
  const spd = el('span', { text: ' x1 ' });
  box.append(spd);
  for (const v of [1, 10, 60, 300]) btn('x' + v, () => { G.clock.speed = v; spd.textContent = ` x${v} `; });
  btn('+1h', () => { G.handleEvents(G.sim.tick(G.state, 60)); G.refreshHud(); });
  btn('+1d', () => { for (let i = 0; i < 24; i++) G.handleEvents(G.sim.tick(G.state, 60)); G.refreshHud(); });
  btn('+500', () => G.coins(500));
  btn('reset', () => { G.S.resetSave(); window.removeEventListener('pagehide', G.saveNow); G.saveNow = () => {}; location.href = location.pathname + '?debug=1'; });
}

// ---------- オフライン（サービスワーカー）----------
function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  if (params.has('nosw')) return;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const ask = (w) => {
      const bar = $('#update-bar');
      bar.hidden = false;
      $('#update-go').onclick = () => { window.G?.saveNow(); w.postMessage('skipWaiting'); };
    };
    if (reg.waiting && navigator.serviceWorker.controller) ask(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ask(w); });
    });
    // ときどき 新しい版を見にいく（開いている間だけ）
    setInterval(() => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); }, 30 * 60 * 1000);
  }).catch((e) => console.warn('sw', e));
  // はじめて入ったとき（もともと コントローラーが いない）は リロードしない
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading || !hadController) return; reloading = true; location.reload(); });
}

boot().catch((e) => {
  console.error(e);
  document.body.append(el('div', { style: { position: 'fixed', inset: '0', display: 'grid', placeItems: 'center', background: '#f4faf7', fontSize: '20px', zIndex: 200 }, text: 'ごめんね、うまく ひらけなかったよ。もういちど ひらいてみてね。' }));
});
