import { Fragment, useMemo } from "react";
import { CATEGORY_LABEL } from "../data/bodies";
import type { Body, LabelMode, ViewMode } from "../types/solar";
import {
  SIZE_SCALE_MAX,
  SIZE_SCALE_MIN,
} from "../utils/scale";

/** 左側の操作パネル */

const LABEL_OPTIONS: { value: LabelMode; label: string }[] = [
  { value: "none", label: "なし" },
  { value: "planets", label: "惑星のみ" },
  { value: "all", label: "全て" },
];

export interface ControlPanelProps {
  bodies: Body[];
  bodyOn: Record<string, boolean>;
  onToggleBody(id: string): void;
  labelMode: LabelMode;
  onLabelMode(m: LabelMode): void;
  sizeScale: number;
  onSizeScale(v: number): void;
  orbitOpacity: number; // 0..100
  onOrbitOpacity(v: number): void;
  viewMode: ViewMode;
  onViewMode(v: ViewMode): void;
}

export function ControlPanel(p: ControlPanelProps) {
  // 表示順: 恒星 → 惑星 → 準惑星 → 衛星(グループ見出し付き)
  const ordered = useMemo(() => {
    const groups: { caption: string; items: Body[] }[] = [
      { caption: "STAR 恒星", items: p.bodies.filter((b) => b.category === "star") },
      {
        caption: "PLANETS 惑星",
        items: p.bodies.filter((b) =>
          ["rock", "gas", "ice"].includes(b.category)
        ),
      },
      { caption: "DWARF 準惑星", items: p.bodies.filter((b) => b.category === "dwarf") },
      { caption: "MOONS 主な衛星", items: p.bodies.filter((b) => b.category === "moon") },
    ];
    return groups.filter((g) => g.items.length > 0);
  }, [p.bodies]);

  const nameOf = (id?: string) => p.bodies.find((b) => b.id === id)?.name ?? "";

  return (
    <div className="control-panel ui-card">
      <section>
        <div className="sec-title">
          BODIES <span className="jp">天体</span>
        </div>
        {ordered.map((group) => (
          <Fragment key={group.caption}>
            <div className="line-group-caption">{group.caption}</div>
            {group.items.map((b) => (
              <div key={b.id} className="line-row">
                <span
                  className="line-chip"
                  style={{
                    background: b.color,
                    boxShadow: `0 0 8px ${b.color}66`,
                    borderRadius: "50%",
                  }}
                />
                <span className="name">{b.name}</span>
                <span className="meta">
                  {b.category === "moon"
                    ? `${nameOf(b.parentId)}の衛星`
                    : CATEGORY_LABEL[b.category]}
                </span>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={p.bodyOn[b.id] ?? true}
                    onChange={() => p.onToggleBody(b.id)}
                  />
                  <span className="track" />
                </label>
              </div>
            ))}
          </Fragment>
        ))}
      </section>

      <section>
        <div className="sec-title">
          LABELS <span className="jp">名前表示</span>
        </div>
        <div className="segmented">
          {LABEL_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              className={p.labelMode === opt.value ? "active" : ""}
              onClick={() => p.onLabelMode(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="sec-title">
          SCALE <span className="jp">惑星サイズ</span>
        </div>
        <div className="slider-row">
          <span>サイズ強調倍率</span>
          <span className="value">×{p.sizeScale.toFixed(1)}</span>
        </div>
        <input
          type="range"
          min={SIZE_SCALE_MIN}
          max={SIZE_SCALE_MAX}
          step={0.1}
          value={p.sizeScale}
          onChange={(e) => p.onSizeScale(Number(e.target.value))}
        />
      </section>

      <section>
        <div className="sec-title">
          ORBITS <span className="jp">軌道・目盛り</span>
        </div>
        <div className="slider-row">
          <span>軌道線とAUグリッド</span>
          <span className="value">{p.orbitOpacity}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={p.orbitOpacity}
          onChange={(e) => p.onOrbitOpacity(Number(e.target.value))}
        />
      </section>

      <section>
        <div className="sec-title">
          VIEW <span className="jp">視点</span>
        </div>
        <div className="segmented">
          <button
            className={p.viewMode === "tilt" ? "active" : ""}
            onClick={() => p.onViewMode("tilt")}
          >
            チルト
          </button>
          <button
            className={p.viewMode === "top" ? "active" : ""}
            onClick={() => p.onViewMode("top")}
          >
            真上(黄道北極)
          </button>
        </div>
      </section>

      <div className="panel-note">
        <div className="warn">距離・サイズは視認性優先の圧縮/強調表示です。</div>
        <div>位置は軌道要素(J2000近似)から日付連動で計算</div>
        <div>ドラッグ: 回転 / 右ドラッグ・Shift+ドラッグ: 移動</div>
        <div>ホイール: 拡大縮小 / 天体クリック: 詳細+追跡</div>
      </div>
    </div>
  );
}
