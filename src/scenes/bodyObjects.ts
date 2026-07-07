import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import type { Body } from "../types/solar";
import { positionFromMeanAnomaly } from "../utils/kepler";
import {
  bodyDisplayRadius,
  eclipticToScene,
  SUN_DISPLAY_RADIUS,
} from "../utils/scale";

/**
 * 天体1つ分の3Dオブジェクト群の生成。
 * - 本体球(テクスチャ or 単色)+ 自転軸の傾き
 * - 環(土星・天王星)
 * - クリック判定用の不可視ヒット球(小さい天体でも押しやすい大きさ)
 * - 軌道線(惑星: 実軌道要素から生成した楕円 / 衛星: 母天体まわりの円)
 * - 名前ラベル(CSS2D)
 */

const UNIT_SPHERE = new THREE.SphereGeometry(1, 48, 32);
const HIT_MAT = new THREE.MeshBasicMaterial();

export interface BodyObject {
  body: Body;
  /** シーン直下(惑星)or 母天体グループ配下(衛星)に置くルート */
  group: THREE.Group;
  /** 自転用(Y回転) */
  spinMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  labelObject: CSS2DObject;
  labelElement: HTMLDivElement;
  /** 惑星の楕円軌道線(シーン直下に置く) */
  orbitLine?: Line2;
  orbitMaterial?: LineMaterial;
  /** 衛星の円軌道線(母天体グループ配下) */
  moonOrbitLine?: THREE.Line;
  moonOrbitMaterial?: THREE.LineBasicMaterial;
  /** 表示半径を更新(サイズ倍率変更時) */
  applySize(sizeScale: number): void;
  dispose(): void;
}

/** RingGeometry のUVを半径方向に張り直す(環テクスチャ用) */
function makeRingGeometry(inner: number, outer: number): THREE.RingGeometry {
  const geo = new THREE.RingGeometry(inner, outer, 96, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = (v.length() - inner) / (outer - inner);
    uv.setXY(i, t, 0.5);
  }
  return geo;
}

export function buildBodyObject(
  body: Body,
  textureLoader: THREE.TextureLoader,
  sizeScale: number
): BodyObject {
  const group = new THREE.Group();

  // ---- 本体球 ----
  let material: THREE.Material;
  if (body.textureFile) {
    const tex = textureLoader.load(`textures/${body.textureFile}`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    material = body.emissive
      ? new THREE.MeshBasicMaterial({ map: tex })
      : new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0 });
  } else {
    material = body.emissive
      ? new THREE.MeshBasicMaterial({ color: body.color })
      : new THREE.MeshStandardMaterial({ color: body.color, roughness: 1, metalness: 0 });
  }

  // 傾き用の親(Z回転) > 自転用メッシュ(Y回転)
  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.z = THREE.MathUtils.degToRad(body.axialTiltDeg);
  const spinMesh = new THREE.Mesh(UNIT_SPHERE, material);
  tiltGroup.add(spinMesh);
  group.add(tiltGroup);

  // ---- 環 ----
  if (body.ring) {
    let ringMat: THREE.MeshBasicMaterial;
    if (body.ring.textureFile) {
      const ringTex = textureLoader.load(`textures/${body.ring.textureFile}`);
      ringTex.colorSpace = THREE.SRGBColorSpace;
      ringMat = new THREE.MeshBasicMaterial({
        map: ringTex,
        transparent: true,
        opacity: body.ring.opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
    } else {
      ringMat = new THREE.MeshBasicMaterial({
        color: 0xaacfdf,
        transparent: true,
        opacity: body.ring.opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
    }
    const ring = new THREE.Mesh(
      makeRingGeometry(body.ring.innerScale, body.ring.outerScale),
      ringMat
    );
    ring.rotation.x = -Math.PI / 2; // 赤道面へ
    tiltGroup.add(ring);
  }

  // ---- ヒット球(不可視・レイキャスト用) ----
  const hitMesh = new THREE.Mesh(UNIT_SPHERE, HIT_MAT);
  hitMesh.visible = false;
  hitMesh.userData = { bodyId: body.id };
  group.add(hitMesh);

  // ---- ラベル ----
  const isPlanetLike = body.category !== "moon";
  const wrapper = document.createElement("div");
  const labelElement = document.createElement("div");
  labelElement.className =
    "sta-label" + (isPlanetLike ? " sta-label--major" : "");
  labelElement.textContent = body.name;
  wrapper.appendChild(labelElement);
  const labelObject = new CSS2DObject(wrapper);
  group.add(labelObject);

  // ---- 軌道線 ----
  let orbitLine: Line2 | undefined;
  let orbitMaterial: LineMaterial | undefined;
  if (body.orbit) {
    // 平均近点角を一周サンプリングし、表示圧縮を通した楕円を描く
    const positions: number[] = [];
    const v = new THREE.Vector3();
    const N = 256;
    for (let i = 0; i <= N; i++) {
      const M = (i / N) * Math.PI * 2;
      eclipticToScene(positionFromMeanAnomaly(body.orbit, M), v);
      positions.push(v.x, v.y, v.z);
    }
    const geo = new LineGeometry();
    geo.setPositions(positions);
    orbitMaterial = new LineMaterial({
      color: new THREE.Color(body.color).getHex(),
      linewidth: 1.6,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
    orbitLine = new Line2(geo, orbitMaterial);
    orbitLine.renderOrder = -2;
  }

  // 衛星の円軌道線(母天体グループ配下に置く。半径は毎フレーム側で調整不要な
  // 表示距離固定値のため、applySize で作り直す)
  let moonOrbitLine: THREE.Line | undefined;
  let moonOrbitMaterial: THREE.LineBasicMaterial | undefined;
  if (body.moonOrbit) {
    moonOrbitMaterial = new THREE.LineBasicMaterial({
      color: new THREE.Color(body.color),
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    });
    moonOrbitLine = new THREE.Line(new THREE.BufferGeometry(), moonOrbitMaterial);
    moonOrbitLine.renderOrder = -2;
  }

  const applySize = (s: number) => {
    const r = body.emissive
      ? SUN_DISPLAY_RADIUS
      : bodyDisplayRadius(body.radiusKm, s);
    tiltGroup.scale.setScalar(r);
    hitMesh.scale.setScalar(Math.max(r * 1.7, 0.55));
    labelObject.position.set(0, r + 0.25, 0);
  };
  applySize(sizeScale);

  return {
    body,
    group,
    spinMesh,
    hitMesh,
    labelObject,
    labelElement,
    orbitLine,
    orbitMaterial,
    moonOrbitLine,
    moonOrbitMaterial,
    applySize,
    dispose() {
      material.dispose();
      orbitLine?.geometry.dispose();
      orbitMaterial?.dispose();
      moonOrbitLine?.geometry.dispose();
      moonOrbitMaterial?.dispose();
    },
  };
}

/** 衛星の円軌道線ジオメトリを表示半径で張り直す */
export function updateMoonOrbitGeometry(line: THREE.Line, radius: number): void {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  line.geometry.dispose();
  line.geometry = new THREE.BufferGeometry().setFromPoints(pts);
}
