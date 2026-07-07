import * as THREE from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { compressAU } from "../utils/scale";

/**
 * 背景環境: 天の川スカイスフィア + ランダム星 + AU距離グリッド。
 * グリッドは黄道面(XZ)上の同心円で、圧縮スケール上の実距離目盛りを示す。
 */

export interface Starfield {
  group: THREE.Group;
  /** 軌道・グリッドの濃さ 0..1(グリッドとAUラベルに適用) */
  setGridOpacity(opacity: number): void;
}

const GRID_RINGS: { au: number; major: boolean }[] = [
  { au: 0.5, major: false },
  { au: 1, major: true },
  { au: 2, major: false },
  { au: 5, major: false },
  { au: 10, major: true },
  { au: 20, major: false },
  { au: 30, major: false },
  { au: 40, major: true },
];

const RING_BASE_OPACITY = 0.22;
const RING_MAJOR_OPACITY = 0.34;

export function createStarfield(textureLoader: THREE.TextureLoader): Starfield {
  const group = new THREE.Group();

  // 天の川背景(内側から見る巨大スフィア。控えめに減光)
  const skyTex = textureLoader.load("textures/2k_stars_milky_way.jpg");
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(600, 48, 32),
    new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      color: 0x8a8f9c, // 暗めに乗算して主役(惑星)を引き立てる
      depthWrite: false,
    })
  );
  sky.rotation.x = Math.PI / 3; // 天の川の帯を斜めに
  sky.renderOrder = -10;
  group.add(sky);

  // ランダムな星(2層: 白・青白)
  for (const [color, count, size] of [
    [0xffffff, 900, 1.3],
    [0xaac8ff, 400, 1.8],
  ] as const) {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // 半径450〜560の球殻上に一様分布
      const r = 450 + Math.random() * 110;
      const u = Math.random() * 2 - 1;
      const th = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      positions.set([r * s * Math.cos(th), r * u, r * s * Math.sin(th)], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color,
      size,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    group.add(new THREE.Points(geo, mat));
  }

  // AUグリッド(黄道面の同心円 + 目盛りラベル)
  const ringMats: { mat: THREE.LineBasicMaterial; base: number }[] = [];
  const labelEls: HTMLElement[] = [];
  for (const ring of GRID_RINGS) {
    const r = compressAU(ring.au);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const base = ring.major ? RING_MAJOR_OPACITY : RING_BASE_OPACITY;
    const mat = new THREE.LineBasicMaterial({
      color: 0x3a4d7a,
      transparent: true,
      opacity: base,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    line.renderOrder = -5;
    group.add(line);
    ringMats.push({ mat, base });

    // 目盛りラベル(+X方向)
    const wrapper = document.createElement("div");
    const el = document.createElement("div");
    el.className = "au-label";
    el.textContent = `${ring.au} AU`;
    wrapper.appendChild(el);
    const obj = new CSS2DObject(wrapper);
    obj.position.set(r, 0, 0);
    group.add(obj);
    labelEls.push(el);
  }

  return {
    group,
    setGridOpacity(opacity: number) {
      for (const { mat, base } of ringMats) mat.opacity = base * opacity;
      for (const el of labelEls) el.style.opacity = String(0.9 * opacity);
    },
  };
}
