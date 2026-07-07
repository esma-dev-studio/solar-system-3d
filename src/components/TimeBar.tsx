/** 下部のタイムコントロールバー */

const SPEED_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: "1日/秒" },
  { value: 7, label: "1週/秒" },
  { value: 30, label: "1月/秒" },
  { value: 365, label: "1年/秒" },
];

function fmtDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}/${m}/${day}`;
}

export function TimeBar(props: {
  playing: boolean;
  onPlaying(v: boolean): void;
  speed: number;
  onSpeed(v: number): void;
  dateMs: number;
  onToday(): void;
  focusName: string | null;
  onClearFocus(): void;
}) {
  return (
    <div className="status-bar ui-card">
      <button
        className="play-btn"
        onClick={() => props.onPlaying(!props.playing)}
        aria-label={props.playing ? "一時停止" : "再生"}
      >
        {props.playing ? "❚❚" : "▶"}
      </button>
      <div className="segmented time-speed">
        {SPEED_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            className={props.speed === opt.value ? "active" : ""}
            onClick={() => props.onSpeed(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <div className="sep" />
      <div className="item">
        <span>日付</span>
        <span className="value accent">{fmtDate(props.dateMs)}</span>
      </div>
      <button className="today-btn" onClick={props.onToday}>
        今日
      </button>
      <div className="sep" />
      <div className="item">
        <span>追跡</span>
        {props.focusName ? (
          <span className="value">
            {props.focusName}
            <button
              className="chip-clear"
              onClick={props.onClearFocus}
              aria-label="追跡解除"
            >
              ✕
            </button>
          </span>
        ) : (
          <span className="value dim">なし</span>
        )}
      </div>
    </div>
  );
}
