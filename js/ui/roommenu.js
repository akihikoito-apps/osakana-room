// v0.10.3 メニュー係：へやの 右下の「メニュー」。おすと まんなかに 4×2 の いきさき（#room-nav）が ひらく。
// - なかの ボタンは もとの #room-nav の まま（hidden は 各係、ミッションの バッジは main.js、クリックは room.js）。
//   レース（race.js）・ぼうけん（adventure.js）も #room-nav の わく（.rm-slot）に はいる。
// - とじる：「✕ とじる」・うしろの くらい ところ・Esc・ほかの 画面へ いったとき。もどってきたら とじている。
// - メニューボタンの あかい てん：ミッションに もらえる ものが ある か、ぼうけんに しらせ（まってるよ など）が ある とき。
// - チュートリアル：tutorial.js が「とじている → メニュー」「ひらいている → おみせ」を ゆびさす（G.roomMenu.isOpen）。
import { $ } from './common.js';

let G = null;

export function init(g) {
  G = g;
  const btn = $('#btn-room-menu'), box = $('#room-menu');
  if (!btn || !box) return;
  btn.addEventListener('click', () => (isOpen() ? close() : open()));
  box.querySelector('.rm-close').addEventListener('click', close);
  // うしろの くらい ところ（.rm-box の そと）を おしたら とじる。したの 水槽には とおさない
  box.addEventListener('click', (e) => { if (e.target === box) { e.stopPropagation(); close(); } });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) close(); });
  G.on('screen', () => { if (isOpen()) close(); });
  // あかい てん：なかの バッジ（hidden）が かわったら すぐ うつす
  new MutationObserver(syncBadge).observe($('#room-nav'), { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
  syncBadge();
  G.roomMenu = { open, close, isOpen };
}

export function isOpen() { const box = $('#room-menu'); return !!box && !box.hidden; }

export function open() {
  const box = $('#room-menu');
  if (!box || !box.hidden) return;
  box.hidden = false;
  $('#btn-room-menu').setAttribute('aria-expanded', 'true');
  document.body.classList.add('room-menu-open');
  G.emit('roomMenu', true);
}

export function close() {
  const box = $('#room-menu');
  if (!box || box.hidden) return;
  box.hidden = true;
  $('#btn-room-menu').setAttribute('aria-expanded', 'false');
  document.body.classList.remove('room-menu-open');
  G.emit('roomMenu', false);
}

function syncBadge() {
  const dot = $('#btn-room-menu .badge');
  if (!dot) return;
  const shown = (sel) => { const e = $(sel); return !!e && !e.hidden && !e.closest('[hidden]:not(#room-menu)'); };
  dot.hidden = !(shown('#room-nav [data-go="missions"] .badge') || shown('#btn-adventure .arb-badge'));
}
