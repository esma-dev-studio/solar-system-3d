import { CATEGORY_LABEL } from "../data/bodies";
import type { Body, BodySelection } from "../types/solar";

/** 天体クリック時の詳細ポップアップ */

const POPUP_WIDTH = 300;

function fmtRotation(hours: number): string {
  const abs = Math.abs(hours);
  const text = abs >= 48 ? `${(abs / 24).toFixed(1)}日` : `${abs.toFixed(1)}時間`;
  return hours < 0 ? `${text}(逆行)` : text;
}

function fmtPeriod(days?: number): string {
  if (!days) return "—";
  if (days >= 365 * 2) return `${(days / 365.25).toFixed(1)}年`;
  return `${days.toFixed(1)}日`;
}

export function BodyPopup(props: {
  body: Body;
  selection: BodySelection;
  focused: boolean;
  onFocus(): void;
  onClose(): void;
}) {
  const { body, selection } = props;
  const estHeight = 320;
  const left = Math.min(
    Math.max(selection.screenX + 14, 8),
    window.innerWidth - POPUP_WIDTH - 8
  );
  const top = Math.min(
    Math.max(selection.screenY - 20, 66),
    window.innerHeight - estHeight - 12
  );

  const rows: [string, string][] = [
    ["分類", CATEGORY_LABEL[body.category]],
    ["直径", `約${(body.radiusKm * 2).toLocaleString()} km`],
    ["距離", body.distanceLabel],
    [
      "公転周期",
      fmtPeriod(body.orbit?.periodDays ?? body.moonOrbit?.periodDays),
    ],
    ["自転周期", fmtRotation(body.rotationHours)],
    ["衛星の数", body.category === "moon" ? "—" : `${body.satellites}`],
  ];

  return (
    <div className="station-popup ui-card" style={{ left, top }}>
      <div className="popup-head">
        <h2>
          <span className="dot" style={{ background: body.color }} />
          {body.name}
          <span className="en">{body.nameEn}</span>
        </h2>
        <button className="close-btn" onClick={props.onClose} aria-label="閉じる">
          ✕
        </button>
      </div>
      {rows.map(([k, v]) => (
        <div className="spec-row" key={k}>
          <span className="k">{k}</span>
          <span className="v">{v}</span>
        </div>
      ))}
      <p className="fact">{body.fact}</p>
      <button
        className={"focus-btn" + (props.focused ? " active" : "")}
        onClick={props.onFocus}
      >
        {props.focused ? "追跡中(クリックで解除)" : "この天体を追跡する"}
      </button>
    </div>
  );
}
