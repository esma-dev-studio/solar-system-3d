import * as THREE from "three";
import type { Ecliptic } from "./kepler";

/**
 * 表示スケールの変換。
 * 実寸のままだと惑星は見えない(海王星軌道は太陽直径の3000倍以上)ため、
 * - 距離: べき乗圧縮(順序と楕円の形の印象は保ちつつ全体を1画面に収める)
 * - 半径: べき乗強調 + ユーザー調整倍率
 * という「視認性優先の変換」を行う。鉄道版の深さ強調と同じ思想。
 */

const DIST_SCALE = 6.0;
const DIST_POW = 0.55;

/** 距離 [AU] → シーン単位 */
export function compressAU(rAU: number): number {
  return DIST_SCALE * Math.pow(rAU, DIST_POW);
}

/** 日心黄道座標 [AU] → シーン座標(方向は保存し、動径のみ圧縮。黄道北=+Y) */
export function eclipticToScene(p: Ecliptic, out: THREE.Vector3): THREE.Vector3 {
  const r = Math.hypot(p.x, p.y, p.z);
  if (r === 0) return out.set(0, 0, 0);
  const s = compressAU(r) / r;
  // 黄道面をXZ平面へ(北から見て反時計回りの公転になる向き)
  return out.set(p.x * s, p.z * s, -p.y * s);
}

/** 惑星サイズ倍率スライダーのレンジ */
export const SIZE_SCALE_MIN = 0.3;
export const SIZE_SCALE_MAX = 3;
export const SIZE_SCALE_DEFAULT = 1;

/** 実半径 [km] → 表示半径(地球=0.22を基準にべき乗で圧縮強調) */
export function bodyDisplayRadius(radiusKm: number, sizeScale: number): number {
  return 0.22 * Math.pow(radiusKm / 6371, 0.45) * sizeScale;
}

/** 太陽の表示半径(サイズ倍率の影響を受けない固定値) */
export const SUN_DISPLAY_RADIUS = 1.9;

/** 衛星の表示軌道半径(母天体の表示半径に応じて外側へ) */
export function moonDisplayDistance(
  parentDisplayRadius: number,
  aKm: number
): number {
  return parentDisplayRadius + 0.55 + Math.pow(aKm / 384400, 0.5) * 1.05;
}
