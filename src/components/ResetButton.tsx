/** 右下の視点リセットボタン */
export function ResetButton(props: { onReset(): void }) {
  return (
    <button
      className="reset-btn ui-card"
      onClick={props.onReset}
      title="視点を初期状態に戻す(追跡も解除)"
      aria-label="視点リセット"
    >
      ⟲
      <span className="reset-label">RESET</span>
    </button>
  );
}
