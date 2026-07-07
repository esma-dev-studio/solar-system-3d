/** 天体データの型定義 */

/** 分類 */
export type BodyCategory = "star" | "rock" | "gas" | "ice" | "dwarf" | "moon";

/** 太陽中心のケプラー軌道要素(J2000近似) */
export interface OrbitalElements {
  /** 軌道長半径 [AU] */
  a: number;
  /** 離心率 */
  e: number;
  /** 軌道傾斜角 [deg] */
  iDeg: number;
  /** 近日点黄経 ϖ [deg] */
  periDeg: number;
  /** 昇交点黄経 Ω [deg] */
  nodeDeg: number;
  /** J2000時点の平均黄経 L0 [deg] */
  L0Deg: number;
  /** 公転周期 [日] */
  periodDays: number;
}

/** 衛星の簡易円軌道(母天体中心・黄道面近似) */
export interface MoonOrbit {
  /** 実軌道半径 [km](表示は圧縮) */
  aKm: number;
  periodDays: number;
  /** 初期位相 [deg](見た目が重ならないように分散) */
  phaseDeg: number;
}

export interface Body {
  id: string;
  name: string;
  nameEn: string;
  category: BodyCategory;
  /** 実半径 [km] */
  radiusKm: number;
  /** public/textures/ 内のテクスチャファイル名(なければ単色) */
  textureFile?: string;
  /** 軌道線・チップ・フォールバック球の色 */
  color: string;
  /** 惑星・準惑星: 太陽中心軌道 */
  orbit?: OrbitalElements;
  /** 衛星: 母天体IDと円軌道 */
  parentId?: string;
  moonOrbit?: MoonOrbit;
  /** 自転周期 [時間](負=逆行) */
  rotationHours: number;
  /** 赤道傾斜角 [deg] */
  axialTiltDeg: number;
  /** 環(単位球比のスケールで指定) */
  ring?: {
    innerScale: number;
    outerScale: number;
    textureFile?: string;
    opacity: number;
  };
  /** 既知の衛星数 */
  satellites: number;
  /** ポップアップ用: 距離の説明文 */
  distanceLabel: string;
  /** 豆知識(1行) */
  fact: string;
  /** 太陽(自発光・ブルーム強) */
  emissive?: boolean;
}

export type LabelMode = "none" | "planets" | "all";
export type ViewMode = "tilt" | "top";

/** 天体クリック時の選択情報 */
export interface BodySelection {
  bodyId: string;
  screenX: number;
  screenY: number;
}
