import { DATA_CREDIT } from "../data/bodies";

/** 画面上部のタイトルヘッダー */
export function TitleHeader() {
  return (
    <header className="app-header">
      <div className="app-title">
        <div className="eyebrow">OUR PLANETARY NEIGHBORHOOD</div>
        <h1>
          SOLAR <span className="thin">SYSTEM 3D</span>
        </h1>
        <div className="sub">
          太陽系 立体マップ — 実軌道要素にもとづく配置(距離・サイズは視認性優先の圧縮表示)
        </div>
      </div>
      <div className="header-meta">
        <div>
          SCALE <span className="em">距離: 対数風圧縮</span> /{" "}
          <span className="em">サイズ: 強調表示</span>
        </div>
        <div>{DATA_CREDIT}</div>
      </div>
    </header>
  );
}
