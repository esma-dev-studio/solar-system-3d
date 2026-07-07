import type { OrbitalElements } from "../types/solar";

/**
 * ケプラー軌道の位置計算。
 * J2000近似の軌道要素から日心黄道座標 [AU] を求める。
 * 惑星の可視化には十分な精度(数十年で1°未満のずれは表示上無視できる)。
 */

const DEG = Math.PI / 180;

/** J2000.0 エポック(2000-01-01 12:00 UTC)からの経過日数 */
export function daysSinceJ2000(dateMs: number): number {
  return (dateMs - Date.UTC(2000, 0, 1, 12)) / 86400000;
}

/** ケプラー方程式 M = E - e sinE をニュートン法で解く */
function solveEccentricAnomaly(M: number, e: number): number {
  let E = M;
  for (let i = 0; i < 8; i++) {
    E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  return E;
}

export interface Ecliptic {
  x: number;
  y: number;
  z: number; // z=黄道北
}

/** 平均近点角 M [rad] を直接指定して位置を求める(軌道線の描画用) */
export function positionFromMeanAnomaly(el: OrbitalElements, M: number): Ecliptic {
  const E = solveEccentricAnomaly(M, el.e);
  // 真近点角と動径
  const nu =
    2 *
    Math.atan2(
      Math.sqrt(1 + el.e) * Math.sin(E / 2),
      Math.sqrt(1 - el.e) * Math.cos(E / 2)
    );
  const r = el.a * (1 - el.e * Math.cos(E));
  // 軌道面内座標(近日点方向がx)
  const xp = r * Math.cos(nu);
  const yp = r * Math.sin(nu);
  // 近日点引数 ω = ϖ - Ω
  const w = (el.periDeg - el.nodeDeg) * DEG;
  const O = el.nodeDeg * DEG;
  const i = el.iDeg * DEG;
  const cosw = Math.cos(w);
  const sinw = Math.sin(w);
  const cosO = Math.cos(O);
  const sinO = Math.sin(O);
  const cosi = Math.cos(i);
  const sini = Math.sin(i);
  return {
    x: (cosw * cosO - sinw * sinO * cosi) * xp + (-sinw * cosO - cosw * sinO * cosi) * yp,
    y: (cosw * sinO + sinw * cosO * cosi) * xp + (-sinw * sinO + cosw * cosO * cosi) * yp,
    z: sinw * sini * xp + cosw * sini * yp,
  };
}

/** 指定日時の日心黄道座標 [AU] */
export function heliocentricPosition(el: OrbitalElements, dateMs: number): Ecliptic {
  const t = daysSinceJ2000(dateMs);
  const Mdeg = el.L0Deg - el.periDeg + (360 / el.periodDays) * t;
  const M = ((Mdeg % 360) + 360) * DEG; // 正の値に正規化
  return positionFromMeanAnomaly(el, M);
}
