import { useEffect, useRef } from "react";
import { BODIES } from "../data/bodies";
import { SolarScene } from "../scenes/SolarScene";
import type { BodySelection } from "../types/solar";

/** SolarScene のライフサイクルを React に接続するフック */
export function useSolarScene(
  onBodyClick: (selection: BodySelection | null) => void,
  onSimDate: (dateMs: number) => void
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SolarScene | null>(null);
  const clickRef = useRef(onBodyClick);
  const dateRef = useRef(onSimDate);
  clickRef.current = onBodyClick;
  dateRef.current = onSimDate;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const scene = new SolarScene(container, BODIES, {
      onBodyClick: (s) => clickRef.current(s),
      onSimDate: (d) => dateRef.current(d),
    });
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  return { containerRef, sceneRef };
}
