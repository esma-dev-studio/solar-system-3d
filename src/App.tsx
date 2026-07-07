import { useCallback, useEffect, useMemo, useState } from "react";
import { BodyPopup } from "./components/BodyPopup";
import { ControlPanel } from "./components/ControlPanel";
import { ResetButton } from "./components/ResetButton";
import { TimeBar } from "./components/TimeBar";
import { TitleHeader } from "./components/TitleHeader";
import { BODIES } from "./data/bodies";
import { useSolarScene } from "./hooks/useSolarScene";
import type { BodySelection, LabelMode, ViewMode } from "./types/solar";
import { SIZE_SCALE_DEFAULT } from "./utils/scale";

export default function App() {
  // ---- UI 状態 ----
  const [bodyOn, setBodyOn] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(BODIES.map((b) => [b.id, true]))
  );
  const [labelMode, setLabelMode] = useState<LabelMode>("planets");
  const [sizeScale, setSizeScale] = useState(SIZE_SCALE_DEFAULT);
  const [orbitOpacity, setOrbitOpacity] = useState(60); // %
  const [viewMode, setViewMode] = useState<ViewMode>("tilt");
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(7);
  const [dateMs, setDateMs] = useState(() => Date.now());
  const [selection, setSelection] = useState<BodySelection | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);

  const onBodyClick = useCallback(
    (s: BodySelection | null) => setSelection(s),
    []
  );
  const onSimDate = useCallback((d: number) => setDateMs(d), []);
  const { containerRef, sceneRef } = useSolarScene(onBodyClick, onSimDate);

  const visibleIds = useMemo(
    () => new Set(BODIES.filter((b) => bodyOn[b.id] ?? true).map((b) => b.id)),
    [bodyOn]
  );

  // ---- UI 状態をシーンへ反映 ----
  useEffect(() => {
    sceneRef.current?.setVisible(visibleIds);
    if (focusId && !visibleIds.has(focusId)) setFocusId(null);
  }, [visibleIds, focusId, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setLabelMode(labelMode);
  }, [labelMode, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setSizeScale(sizeScale);
  }, [sizeScale, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setOrbitOpacity(orbitOpacity / 100);
  }, [orbitOpacity, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setPlaying(playing);
  }, [playing, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setSpeed(speed);
  }, [speed, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setViewMode(viewMode);
  }, [viewMode, sceneRef]);

  useEffect(() => {
    sceneRef.current?.focusBody(focusId);
  }, [focusId, sceneRef]);

  // ESC: ポップアップを閉じ、追跡も解除
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelection(null);
        setFocusId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const selectedBody = selection
    ? BODIES.find((b) => b.id === selection.bodyId) ?? null
    : null;
  const focusName = focusId
    ? BODIES.find((b) => b.id === focusId)?.name ?? null
    : null;

  return (
    <>
      <div className="canvas-root" ref={containerRef} />
      <div className="vignette" />

      <TitleHeader />

      <button className="panel-toggle" onClick={() => setPanelOpen((v) => !v)}>
        {panelOpen ? "PANEL ◂" : "PANEL ▸"}
      </button>

      {panelOpen && (
        <ControlPanel
          bodies={BODIES}
          bodyOn={bodyOn}
          onToggleBody={(id) =>
            setBodyOn((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }))
          }
          labelMode={labelMode}
          onLabelMode={setLabelMode}
          sizeScale={sizeScale}
          onSizeScale={setSizeScale}
          orbitOpacity={orbitOpacity}
          onOrbitOpacity={setOrbitOpacity}
          viewMode={viewMode}
          onViewMode={setViewMode}
        />
      )}

      <ResetButton
        onReset={() => {
          setFocusId(null);
          sceneRef.current?.resetView();
        }}
      />

      <TimeBar
        playing={playing}
        onPlaying={setPlaying}
        speed={speed}
        onSpeed={setSpeed}
        dateMs={dateMs}
        onToday={() => {
          const now = Date.now();
          sceneRef.current?.setDate(now);
          setDateMs(now);
        }}
        focusName={focusName}
        onClearFocus={() => setFocusId(null)}
      />

      {selection && selectedBody && (
        <BodyPopup
          body={selectedBody}
          selection={selection}
          focused={focusId === selectedBody.id}
          onFocus={() => {
            setFocusId((cur) =>
              cur === selectedBody.id ? null : selectedBody.id
            );
            setSelection(null);
          }}
          onClose={() => setSelection(null)}
        />
      )}
    </>
  );
}
