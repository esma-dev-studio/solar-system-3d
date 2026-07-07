import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { Body, BodySelection, LabelMode, ViewMode } from "../types/solar";
import { daysSinceJ2000, heliocentricPosition } from "../utils/kepler";
import {
  bodyDisplayRadius,
  eclipticToScene,
  moonDisplayDistance,
  SIZE_SCALE_DEFAULT,
  SUN_DISPLAY_RADIUS,
} from "../utils/scale";
import { createStarfield, type Starfield } from "./starfield";
import {
  buildBodyObject,
  updateMoonOrbitGeometry,
  type BodyObject,
} from "./bodyObjects";

/**
 * 太陽系シーンの統括クラス。
 * React とは独立して動作し、React 側からはメソッド呼び出しで状態を渡す。
 * シミュレーション時刻(simDateMs)を進めながら、毎フレーム
 * ケプラー軌道上の位置・自転・カメラ追従(フォーカス)を更新する。
 */

export interface SolarSceneCallbacks {
  onBodyClick(selection: BodySelection | null): void;
  /** シミュレーション日時の通知(再生中に間引いて呼ばれる) */
  onSimDate(dateMs: number): void;
}

const ORBIT_BASE_OPACITY = 0.55;
const MOON_ORBIT_BASE_OPACITY = 0.3;

export class SolarScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private labelRenderer: CSS2DRenderer;
  private composer: EffectComposer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private starfield: Starfield;
  private objects = new Map<string, BodyObject>();
  private resizeObserver: ResizeObserver;
  private clock = new THREE.Clock();
  private rafId = 0;
  private frame = 0;
  private disposed = false;

  // 表示状態
  private visibleIds: Set<string>;
  private labelMode: LabelMode = "planets";
  private sizeScale = SIZE_SCALE_DEFAULT;
  private orbitOpacity = 0.6;

  // 時間
  private simDateMs = Date.now();
  private playing = true;
  private speedDaysPerSec = 7;

  // フォーカス(カメラ追従対象)
  private focusId: string | null = null;

  // 視点アニメーション
  private viewAnim: {
    fromPhi: number;
    toPhi: number;
    fromTheta: number;
    toTheta: number;
    start: number;
  } | null = null;

  private raycaster = new THREE.Raycaster();
  private pointerDown = { x: 0, y: 0, button: -1 };
  private callbacks: SolarSceneCallbacks;

  constructor(
    container: HTMLElement,
    bodies: Body[],
    callbacks: SolarSceneCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.visibleIds = new Set(bodies.map((b) => b.id));

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 600;

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.setSize(w, h);
    this.labelRenderer.domElement.className = "label-layer";
    container.appendChild(this.labelRenderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x01020a);

    this.camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 1500);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 350;
    this.controls.minPolarAngle = 0.02;
    this.controls.maxPolarAngle = Math.PI - 0.02;
    this.controls.target.set(0, 0, 0);
    this.setCameraSpherical(62, 1.02, 0.55);
    this.controls.update();

    window.addEventListener("keydown", this.onKeyChange);
    window.addEventListener("keyup", this.onKeyChange);

    // ---- ライティング(太陽が唯一の光源 + 弱い環境光) ----
    const sunLight = new THREE.PointLight(0xfff3e0, 3.2, 0, 0);
    this.scene.add(sunLight);
    this.scene.add(new THREE.AmbientLight(0x9aa4c0, 0.45));

    // ---- 背景・天体 ----
    const textureLoader = new THREE.TextureLoader();
    this.starfield = createStarfield(textureLoader);
    this.scene.add(this.starfield.group);

    for (const body of bodies) {
      const obj = buildBodyObject(body, textureLoader, this.sizeScale);
      this.objects.set(body.id, obj);
    }
    // 惑星はシーン直下、衛星は母天体グループ配下(母天体の移動に追従)
    for (const obj of this.objects.values()) {
      if (obj.body.parentId) {
        const parent = this.objects.get(obj.body.parentId);
        parent?.group.add(obj.group);
        if (obj.moonOrbitLine) parent?.group.add(obj.moonOrbitLine);
      } else {
        this.scene.add(obj.group);
        if (obj.orbitLine) this.scene.add(obj.orbitLine);
      }
    }
    this.applyMoonOrbitRadii();

    // ---- ポストプロセス(太陽と星のブルーム) ----
    const rt = new THREE.WebGLRenderTarget(w, h, {
      samples: 4,
      type: THREE.HalfFloatType,
    });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(
      new UnrealBloomPass(new THREE.Vector2(w, h), 0.75, 0.55, 0.32)
    );
    this.composer.addPass(new OutputPass());

    this.applyResolution(w, h);
    this.setOrbitOpacity(this.orbitOpacity);

    this.renderer.domElement.addEventListener("pointerdown", this.onPointerDown);
    this.renderer.domElement.addEventListener("pointerup", this.onPointerUp);
    this.renderer.domElement.addEventListener("pointermove", this.onPointerMove);

    this.resizeObserver = new ResizeObserver(() => this.onResize());
    this.resizeObserver.observe(container);

    this.tick();

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__solarScene = this;
    }
  }

  // ------------------------------------------------------------ 公開 API

  setVisible(ids: ReadonlySet<string>): void {
    this.visibleIds = new Set(ids);
    for (const obj of this.objects.values()) {
      const visible = this.visibleIds.has(obj.body.id);
      obj.group.visible = visible;
      if (obj.orbitLine) obj.orbitLine.visible = visible;
      if (obj.moonOrbitLine) obj.moonOrbitLine.visible = visible;
    }
    if (this.focusId && !this.visibleIds.has(this.focusId)) {
      this.focusId = null;
    }
  }

  setLabelMode(mode: LabelMode): void {
    this.labelMode = mode;
  }

  setSizeScale(scale: number): void {
    this.sizeScale = scale;
    for (const obj of this.objects.values()) obj.applySize(scale);
    this.applyMoonOrbitRadii();
  }

  setOrbitOpacity(opacity01: number): void {
    this.orbitOpacity = opacity01;
    for (const obj of this.objects.values()) {
      if (obj.orbitMaterial) {
        obj.orbitMaterial.opacity = ORBIT_BASE_OPACITY * opacity01;
      }
      if (obj.moonOrbitMaterial) {
        obj.moonOrbitMaterial.opacity = MOON_ORBIT_BASE_OPACITY * opacity01;
      }
    }
    this.starfield.setGridOpacity(opacity01);
  }

  setPlaying(playing: boolean): void {
    this.playing = playing;
  }

  setSpeed(daysPerSec: number): void {
    this.speedDaysPerSec = daysPerSec;
  }

  setDate(dateMs: number): void {
    this.simDateMs = dateMs;
    this.callbacks.onSimDate(dateMs);
  }

  getDate(): number {
    return this.simDateMs;
  }

  /** クリックした天体へカメラを追従させる(null で解除) */
  focusBody(bodyId: string | null): void {
    this.focusId = bodyId;
  }

  getFocusedBodyId(): string | null {
    return this.focusId;
  }

  /** 俯瞰(黄道北極)⇔チルトの切替 */
  setViewMode(mode: ViewMode): void {
    const sph = this.currentSpherical();
    this.viewAnim = {
      fromPhi: sph.phi,
      toPhi: mode === "top" ? 0.08 : 1.02,
      fromTheta: sph.theta,
      toTheta: sph.theta,
      start: performance.now(),
    };
  }

  /** 視点を初期状態へ戻す(フォーカスも解除) */
  resetView(): void {
    this.focusId = null;
    this.controls.target.set(0, 0, 0);
    this.setCameraSpherical(62, 1.02, 0.55);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    window.removeEventListener("keydown", this.onKeyChange);
    window.removeEventListener("keyup", this.onKeyChange);
    this.renderer.domElement.removeEventListener("pointerdown", this.onPointerDown);
    this.renderer.domElement.removeEventListener("pointerup", this.onPointerUp);
    this.renderer.domElement.removeEventListener("pointermove", this.onPointerMove);
    this.controls.dispose();
    for (const obj of this.objects.values()) obj.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.container.innerHTML = "";
  }

  // ------------------------------------------------------------ 内部処理

  private setCameraSpherical(radius: number, phi: number, theta: number): void {
    const offset = new THREE.Vector3().setFromSphericalCoords(radius, phi, theta);
    this.camera.position.copy(this.controls.target).add(offset);
    this.camera.lookAt(this.controls.target);
  }

  private currentSpherical(): THREE.Spherical {
    const offset = this.camera.position.clone().sub(this.controls.target);
    return new THREE.Spherical().setFromVector3(offset);
  }

  /** 衛星の表示軌道半径を(母天体サイズに合わせて)張り直す */
  private applyMoonOrbitRadii(): void {
    for (const obj of this.objects.values()) {
      const mo = obj.body.moonOrbit;
      if (!mo || !obj.moonOrbitLine) continue;
      const parent = this.objects.get(obj.body.parentId!);
      if (!parent) continue;
      const parentR = parent.body.emissive
        ? SUN_DISPLAY_RADIUS
        : bodyDisplayRadius(parent.body.radiusKm, this.sizeScale);
      updateMoonOrbitGeometry(
        obj.moonOrbitLine,
        moonDisplayDistance(parentR, mo.aKm)
      );
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);
    this.frame++;
    const dt = this.clock.getDelta();

    // ---- シミュレーション時刻 ----
    if (this.playing) {
      this.simDateMs += this.speedDaysPerSec * dt * 86400000;
      if (this.frame % 15 === 0) this.callbacks.onSimDate(this.simDateMs);
    }
    const tDays = daysSinceJ2000(this.simDateMs);

    // ---- 天体位置・自転 ----
    const v = new THREE.Vector3();
    for (const obj of this.objects.values()) {
      const { body } = obj;
      if (body.orbit) {
        eclipticToScene(heliocentricPosition(body.orbit, this.simDateMs), v);
        obj.group.position.copy(v);
      } else if (body.moonOrbit && body.parentId) {
        const parent = this.objects.get(body.parentId)!;
        const parentR = bodyDisplayRadius(parent.body.radiusKm, this.sizeScale);
        const r = moonDisplayDistance(parentR, body.moonOrbit.aKm);
        const angle =
          (tDays / body.moonOrbit.periodDays) * Math.PI * 2 +
          THREE.MathUtils.degToRad(body.moonOrbit.phaseDeg);
        obj.group.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
      }
      // 自転(シミュレーション時刻基準。負の周期は自動的に逆回転)
      obj.spinMesh.rotation.y = (tDays * 24 / body.rotationHours) * Math.PI * 2;
    }

    // ---- 視点アニメーション ----
    if (this.viewAnim) {
      const a = this.viewAnim;
      const t = Math.min((performance.now() - a.start) / 700, 1);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const sph = this.currentSpherical();
      sph.phi = a.fromPhi + (a.toPhi - a.fromPhi) * e;
      sph.theta = a.fromTheta + (a.toTheta - a.fromTheta) * e;
      sph.makeSafe();
      this.camera.position
        .copy(this.controls.target)
        .add(new THREE.Vector3().setFromSpherical(sph));
      if (t >= 1) this.viewAnim = null;
    }

    // ---- フォーカス追従 ----
    if (this.focusId) {
      const obj = this.objects.get(this.focusId);
      if (obj) {
        obj.group.getWorldPosition(v);
        const offset = this.camera.position.clone().sub(this.controls.target);
        this.controls.target.lerp(v, 0.16);
        this.camera.position.copy(this.controls.target).add(offset);
      }
    }

    this.controls.update();

    if (this.frame % 3 === 0) this.updateLabels();

    this.composer.render();
    this.labelRenderer.render(this.scene, this.camera);
  };

  /** ラベル表示制御(惑星は常時、衛星は近距離のみ) */
  private updateLabels(): void {
    const camPos = this.camera.position;
    const v = new THREE.Vector3();
    for (const obj of this.objects.values()) {
      if (!this.visibleIds.has(obj.body.id)) {
        obj.labelObject.visible = false;
        continue;
      }
      const isMoon = obj.body.category === "moon";
      if (this.labelMode === "none") {
        obj.labelObject.visible = false;
      } else if (isMoon) {
        if (this.labelMode !== "all") {
          obj.labelObject.visible = false;
        } else {
          obj.group.getWorldPosition(v);
          obj.labelObject.visible = camPos.distanceTo(v) < 22;
        }
      } else {
        obj.labelObject.visible = true;
      }
    }
  }

  private onResize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.labelRenderer.setSize(w, h);
    this.applyResolution(w, h);
  }

  private applyResolution(w: number, h: number): void {
    for (const obj of this.objects.values()) {
      obj.orbitMaterial?.resolution.set(w, h);
    }
  }

  private onKeyChange = (e: KeyboardEvent): void => {
    this.controls.mouseButtons.LEFT = e.shiftKey
      ? THREE.MOUSE.PAN
      : THREE.MOUSE.ROTATE;
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDown = { x: e.clientX, y: e.clientY, button: e.button };
  };

  private onPointerUp = (e: PointerEvent): void => {
    const moved =
      Math.abs(e.clientX - this.pointerDown.x) +
      Math.abs(e.clientY - this.pointerDown.y);
    if (this.pointerDown.button !== 0 || moved > 6) return;

    const bodyId = this.raycastBodies(e);
    this.callbacks.onBodyClick(
      bodyId ? { bodyId, screenX: e.clientX, screenY: e.clientY } : null
    );
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.frame % 4 !== 0) return;
    const hit = this.raycastBodies(e);
    this.renderer.domElement.style.cursor = hit ? "pointer" : "grab";
  };

  private raycastBodies(e: PointerEvent): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const candidates: THREE.Object3D[] = [];
    for (const obj of this.objects.values()) {
      if (!this.visibleIds.has(obj.body.id)) continue;
      // 親が非表示なら子も対象外
      const parentVisible =
        !obj.body.parentId || this.visibleIds.has(obj.body.parentId);
      if (parentVisible) candidates.push(obj.hitMesh);
    }
    const hits = this.raycaster.intersectObjects(candidates, false);
    if (hits.length === 0) return null;
    return (hits[0].object.userData as { bodyId: string }).bodyId;
  }
}
