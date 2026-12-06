// v0.11 しんかい（いきもの係）：ひかる いきものの「ぼんやりした ひかり」。
// からだの 上の ひかり（fish.js の glow.spots）は fishModel.js の シェーダーが 絵に のせる。
// ここでは その 点に かさねがき（加算）の スプライトを おいて、まわりの 水に ひかりが にじむ ように 見せる。
// スプライトは 1つの 点に 1まい・テクスチャは みんなで 1まい（スマホでも かるい）。
import * as THREE from '../../vendor/three.module.min.js';

/**
 * ひかりの 大きさ・こさ。size＝スプライトの 直径（点の 半径 r × 全長 × size）、min＝いちばん 小さい 直径（ワールド）、
 * alpha＝こさ、pulse＝glow.pulse の 子の ゆっくりした 明滅（びょう）。深海の すいそう いがいでは deepless 倍に うすく。
 */
export const GLOW_HALO = { size: 6, min: 0.16, max: 1.2, alpha: 0.7, pulse: [2.6, 4.2], deepless: 0.45 };

let haloTex = null;
function haloTexture() {
  if (haloTex) return haloTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.18, 'rgba(255,255,255,0.75)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.18)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  haloTex = new THREE.CanvasTexture(cv);
  haloTex.userData = { shared: true };
  return haloTex;
}

/**
 * 絵の 上の 位置（u, v：左上 0,0〜右下 1,1）→ からだの ローカル 座標（全長 1・頭が +x・まんなかが 原点）。
 * 絵は 外接矩形＋長辺の 3% の 余白で 切りだして あるので、その ぶんを もどす（heightRatio＝からだの 高さ÷全長）。
 */
export function spotLocal(u, v, heightRatio, out = new THREE.Vector3()) {
  const m = 0.03;
  const asp = Math.max(0.05, heightRatio);
  const x = (u - 0.5) / (1 - 2 * m);
  const imgH = asp * (1 - 2 * m) + 2 * m;   // 絵の 高さ（横はば 1 あたり）。上下の 余白 m は 横はばに たいして
  const y = (0.5 - v) * imgH / (1 - 2 * m);
  return out.set(x, y, 0);
}

/** 1ぴきぶんの ひかり。spec.glow が ない 子は null */
export function makeGlowHalo(scene, spec, deep) {
  const G = spec && spec.glow;
  if (!G || !Array.isArray(G.spots) || !G.spots.length) return null;
  const col = new THREE.Color(G.color || '#8fe9ff');
  const sprites = G.spots.map(() => {
    const m = new THREE.SpriteMaterial({ map: haloTexture(), color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 });
    const s = new THREE.Sprite(m);
    s.renderOrder = 5;
    s.frustumCulled = false;
    scene.add(s);
    return s;
  });
  const ph = Math.random() * 6.283, per = GLOW_HALO.pulse[0] + Math.random() * (GLOW_HALO.pulse[1] - GLOW_HALO.pulse[0]);
  const v = new THREE.Vector3();
  return {
    /** 毎フレーム：mesh の いまの 形で 点を おく。amt＝ひかりの つよさ（0〜1。体が くすむ・びっくり など） */
    update(mesh, agent, time, amt = 1) {
      mesh.updateMatrixWorld();
      const pulse = G.pulse ? 0.65 + 0.35 * Math.sin(time * 6.283 / per + ph) : 1;
      const k = amt * pulse * (deep ? 1 : GLOW_HALO.deepless) / Math.sqrt(sprites.length);   // 点が おおい 子（ホウライエソ）は 1つ ずつ うすく
      for (let i = 0; i < sprites.length; i++) {
        const [u, vv, r] = G.spots[i];
        spotLocal(u, vv, agent.heightRatio || 0.3, v);
        mesh.localToWorld(v);
        const s = sprites[i];
        s.position.copy(v);
        const d = Math.min(GLOW_HALO.max, Math.max(GLOW_HALO.min, (r || 0.02) * agent.len * GLOW_HALO.size * (Number.isFinite(G.halo) ? G.halo : 1))) * (0.92 + 0.08 * pulse);
        s.scale.set(d, d, 1);
        s.material.opacity = GLOW_HALO.alpha * k;
        s.visible = mesh.visible && k > 0.01;
      }
      // シェーダーの ひかりも おなじ リズムで
      const u2 = mesh.material?.userData?.u;
      if (u2?.uGlowAmt) u2.uGlowAmt.value = (0.55 + 0.45 * pulse) * amt * (Number.isFinite(G.power) ? G.power : 1);   // power＝からだの ひかりの つよさ
    },
    dispose() { for (const s of sprites) { scene.remove(s); s.material.dispose(); } },
  };
}
