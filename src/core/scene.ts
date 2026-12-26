import { Animation, AnimationGroup } from "./animation";
import { Camera, type CameraState } from "./camera";
import { DEFAULT_BACKGROUND_3B1B, type ManimColor } from "./constants";
import { clamp, lerp, lerpVec3 } from "./math";
import type { Mobject, Renderable } from "./mobject";
import { smooth, type RateFunc } from "./rateFunctions";

export interface StepMarker {
  label: string;
  time: number;
}

export interface StageRange {
  index: number;
  label: string;
  startTime: number;
  endTime: number;
}

interface TimelineAction {
  kind: "play" | "wait" | "camera";
  startTime: number;
  endTime: number;
  label?: string;
  animations?: Animation[];
  cameraTarget?: Partial<CameraState>;
  cameraRateFunc?: RateFunc;
}

export interface SceneSnapshot {
  mobjects: Mobject[];
  camera: Camera;
  time: number;
}

export interface SceneFrame {
  renderables: Renderable[];
  camera: Camera;
  time: number;
  totalDuration: number;
  activeStepIndex: number;
}

/**
 * Deterministic Manim Scene & Timeline Engine.
 * Supports `add`, `remove`, `play`, `wait`, `step`, and `moveCamera`.
 * Records keyframe snapshots so evaluating any `t` in [0, totalDuration] is instant and exact.
 */
export class Scene {
  backgroundColor: ManimColor = DEFAULT_BACKGROUND_3B1B;
  camera: Camera;
  private liveMobjects: Mobject[] = [];
  private actions: TimelineAction[] = [];
  private steps: StepMarker[] = [];
  private currentTime = 0;

  private initialMobjects: Mobject[] = [];
  private initialCamera: Camera;
  private finalized = false;

  constructor(options?: {
    backgroundColor?: ManimColor;
    camera?: Partial<CameraState>;
    is3D?: boolean;
  }) {
    if (options?.backgroundColor) {
      this.backgroundColor = options.backgroundColor;
    }
    this.camera = new Camera({
      ...options?.camera,
      is3D: options?.is3D ?? options?.camera?.is3D ?? false,
    });
    this.initialCamera = this.camera.clone();
  }

  /**
   * Set initial camera orientation (for 3D scenes, matches `ThreeDScene.set_camera_orientation`).
   */
  setCameraOrientation(state: Partial<CameraState>): this {
    if (state.phi !== undefined) this.camera.phi = state.phi;
    if (state.theta !== undefined) this.camera.theta = state.theta;
    if (state.gamma !== undefined) this.camera.gamma = state.gamma;
    if (state.zoom !== undefined) this.camera.zoom = state.zoom;
    if (state.center !== undefined) this.camera.center = [...state.center];
    if (state.focalDistance !== undefined)
      this.camera.focalDistance = state.focalDistance;
    this.camera.is3D = true;
    if (this.actions.length === 0) {
      this.initialCamera = this.camera.clone();
    }
    return this;
  }

  add(...mobjects: Mobject[]): this {
    for (const m of mobjects) {
      if (!this.liveMobjects.includes(m)) {
        this.liveMobjects.push(m);
        if (this.actions.length === 0) {
          this.initialMobjects.push(m);
        }
      }
    }
    return this;
  }

  remove(...mobjects: Mobject[]): this {
    this.liveMobjects = this.liveMobjects.filter((m) => !mobjects.includes(m));
    return this;
  }

  /**
   * Define a named stage marker at the current timeline position.
   */
  step(label: string): this {
    this.steps.push({ label, time: this.currentTime });
    return this;
  }

  /**
   * Play one or more animations simultaneously.
   */
  play(
    ...args:
      | [...Animation[]]
      | [...Animation[], { runTime?: number; label?: string }]
  ): this {
    let runTimeOverride: number | undefined;
    let label: string | undefined;
    const animations: Animation[] = [];

    for (const arg of args) {
      if (arg instanceof Animation) {
        animations.push(arg);
      } else if (arg && typeof arg === "object") {
        runTimeOverride = arg.runTime;
        label = arg.label;
      }
    }

    if (animations.length === 0) return this;
    if (label) this.step(label);

    const duration =
      runTimeOverride ?? Math.max(...animations.map((a) => a.runTime), 0.5);
    if (runTimeOverride !== undefined) {
      for (const a of animations) a.runTime = runTimeOverride;
    }

    const startTime = this.currentTime;
    const endTime = startTime + duration;

    this.actions.push({
      kind: "play",
      startTime,
      endTime,
      label,
      animations,
    });
    this.currentTime = endTime;
    this.finalized = false;
    return this;
  }

  wait(duration = 0.6, label?: string): this {
    if (label) this.step(label);
    const startTime = this.currentTime;
    const endTime = startTime + Math.max(0.05, duration);
    this.actions.push({
      kind: "wait",
      startTime,
      endTime,
      label,
    });
    this.currentTime = endTime;
    this.finalized = false;
    return this;
  }

  moveCamera(
    target: Partial<CameraState>,
    options: { runTime?: number; rateFunc?: RateFunc; label?: string } = {},
  ): this {
    if (options.label) this.step(options.label);
    const duration = options.runTime ?? 1.2;
    const startTime = this.currentTime;
    const endTime = startTime + duration;
    this.actions.push({
      kind: "camera",
      startTime,
      endTime,
      label: options.label,
      cameraTarget: target,
      cameraRateFunc: options.rateFunc ?? smooth,
    });
    this.currentTime = endTime;
    this.finalized = false;
    return this;
  }

  getTotalDuration(): number {
    return Math.max(0.01, Math.round(this.currentTime * 100) / 100);
  }

  getSteps(): StepMarker[] {
    if (this.steps.length > 0) return this.steps;
    return this.actions
      .filter((a) => a.kind !== "wait")
      .map((a, idx) => ({
        label: a.label ?? `Stage ${idx + 1}`,
        time: a.startTime,
      }));
  }

  /**
   * Compute discrete `[startTime, endTime]` ranges for interactive stage-by-stage walkthroughs.
   */
  getStages(): StageRange[] {
    const rawSteps = this.getSteps();
    const total = this.getTotalDuration();
    if (rawSteps.length === 0) {
      return [{ index: 0, label: "Stage 1", startTime: 0, endTime: total }];
    }
    return rawSteps.map((s, idx) => {
      const nextTime =
        idx + 1 < rawSteps.length ? rawSteps[idx + 1].time : total;
      return {
        index: idx,
        label: s.label,
        startTime: Math.round(s.time * 100) / 100,
        endTime: Math.max(
          Math.round(s.time * 100) / 100,
          Math.round(nextTime * 100) / 100,
        ),
      };
    });
  }

  private originalStates = new Map<Mobject, Mobject>();

  private captureOriginalStates(): void {
    if (this.finalized) return;
    this.originalStates.clear();
    const collect = (m: Mobject) => {
      if (!this.originalStates.has(m)) {
        this.originalStates.set(m, m.copy());
      }
    };
    for (const m of this.initialMobjects) collect(m);
    const collectAnim = (a: Animation) => {
      collect(a.mobject);
      if (a instanceof AnimationGroup) {
        for (const sub of a.animations) collectAnim(sub);
      }
    };
    for (const action of this.actions) {
      if (action.animations) {
        for (const a of action.animations) collectAnim(a);
      }
    }
    this.finalized = true;
  }

  private restoreOriginalStates(): void {
    for (const [mob, snap] of this.originalStates.entries()) {
      mob.interpolate(snap, snap, 1);
      mob.trimStart = snap.trimStart;
      mob.trimEnd = snap.trimEnd;
    }
  }

  private collectIntroducers(a: Animation, list: Mobject[]): void {
    if (a instanceof AnimationGroup) {
      for (const sub of a.animations) this.collectIntroducers(sub, list);
    } else if (a.introducer && !list.includes(a.mobject)) {
      list.push(a.mobject);
    }
  }

  private collectRemovers(a: Animation, list: Mobject[]): void {
    if (a instanceof AnimationGroup) {
      for (const sub of a.animations) this.collectRemovers(sub, list);
    } else if (a.remover) {
      const idx = list.indexOf(a.mobject);
      if (idx >= 0) list.splice(idx, 1);
    }
  }

  /**
   * Evaluate the entire scene deterministically at time `t` (in seconds),
   * optionally applying user interactive camera orbit overrides.
   */
  evaluateAt(
    t: number,
    cameraOverride?: Partial<Pick<CameraState, "phi" | "theta" | "zoom">>,
  ): SceneFrame {
    this.captureOriginalStates();
    this.restoreOriginalStates();

    const clampedT = clamp(t, 0, this.getTotalDuration());
    const activeMobjects: Mobject[] = [...this.initialMobjects];
    const cam = this.initialCamera.clone();

    for (const action of this.actions) {
      // Stop strictly before actions starting at a later stage boundary so stage endTimes rest cleanly
      if (
        clampedT < action.startTime ||
        (clampedT === action.startTime && action.startTime > 0)
      ) {
        break;
      }

      if (action.kind === "play" && action.animations) {
        for (const anim of action.animations) {
          this.collectIntroducers(anim, activeMobjects);
          anim.begin();
        }
        const span = Math.max(1e-6, action.endTime - action.startTime);
        const alpha = clamp((clampedT - action.startTime) / span, 0, 1);
        for (const anim of action.animations) {
          anim.interpolate(alpha);
        }
        if (clampedT >= action.endTime) {
          for (const anim of action.animations) {
            anim.finish();
            this.collectRemovers(anim, activeMobjects);
          }
        }
      } else if (action.kind === "camera" && action.cameraTarget) {
        const span = Math.max(1e-6, action.endTime - action.startTime);
        const rawAlpha = clamp((clampedT - action.startTime) / span, 0, 1);
        const alpha = (action.cameraRateFunc ?? smooth)(rawAlpha);
        const target = action.cameraTarget;
        if (target.phi !== undefined) cam.phi = lerp(cam.phi, target.phi, alpha);
        if (target.theta !== undefined)
          cam.theta = lerp(cam.theta, target.theta, alpha);
        if (target.gamma !== undefined)
          cam.gamma = lerp(cam.gamma, target.gamma, alpha);
        if (target.zoom !== undefined)
          cam.zoom = lerp(cam.zoom, target.zoom, alpha);
        if (target.center !== undefined)
          cam.center = lerpVec3(cam.center, target.center, alpha);
      }

      for (const m of activeMobjects) {
        m.runUpdaters(1 / 60, clampedT);
      }
    }

    if (cameraOverride) {
      if (cameraOverride.phi !== undefined) cam.phi = cameraOverride.phi;
      if (cameraOverride.theta !== undefined) cam.theta = cameraOverride.theta;
      if (cameraOverride.zoom !== undefined) cam.zoom = cameraOverride.zoom;
    }

    const renderables: Renderable[] = [];
    for (const m of activeMobjects) {
      renderables.push(...m.toRenderables(cam));
    }
    renderables.sort((a, b) => {
      if (a.zIndex !== b.zIndex) return a.zIndex - b.zIndex;
      return a.depth - b.depth;
    });

    const steps = this.getSteps();
    let activeStepIndex = 0;
    for (let i = 0; i < steps.length; i++) {
      if (clampedT > steps[i].time + 1e-4 || i === 0) activeStepIndex = i;
    }

    return {
      renderables,
      camera: cam,
      time: clampedT,
      totalDuration: this.getTotalDuration(),
      activeStepIndex,
    };
  }
}

export class ThreeDScene extends Scene {
  constructor(options?: {
    backgroundColor?: ManimColor;
    camera?: Partial<CameraState>;
  }) {
    super({ ...options, is3D: true });
  }
}
