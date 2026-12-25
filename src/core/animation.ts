import {
  ORIGIN,
  YELLOW,
  Z_AXIS,
  type ManimColor,
  type Mat3,
  type Vec3,
} from "./constants";
import { clamp, lerp, scaleVec } from "./math";
import { Mobject, ValueTracker, VMobject } from "./mobject";
import {
  smooth,
  thereAndBack,
  wiggle as wiggleRate,
  type RateFunc,
} from "./rateFunctions";

export interface AnimationConfig {
  runTime?: number;
  rateFunc?: RateFunc;
  lagRatio?: number;
}

/**
 * Base Animation class (ported from `manimlib.animation.animation.Animation`).
 */
export abstract class Animation {
  mobject: Mobject;
  runTime: number;
  rateFunc: RateFunc;
  lagRatio: number;
  /** Whether the scene should auto-add this mobject when the animation starts */
  introducer = false;
  /** Whether the scene should remove this mobject when the animation finishes */
  remover = false;

  protected startingMobject?: Mobject;

  constructor(mobject: Mobject, config: AnimationConfig = {}) {
    this.mobject = mobject;
    this.runTime = config.runTime ?? 1.0;
    this.rateFunc = config.rateFunc ?? smooth;
    this.lagRatio = config.lagRatio ?? 0;
  }

  begin(): void {
    this.startingMobject = this.mobject.copy();
  }

  interpolate(alpha: number): void {
    const t = this.rateFunc(clamp(alpha, 0, 1));
    this.interpolateMobject(t);
  }

  abstract interpolateMobject(alpha: number): void;

  finish(): void {
    this.interpolate(1);
  }
}

/**
 * Progressively draws a VMobject's Bezier paths from 0 -> 1.
 */
export class Create extends Animation {
  override introducer = true;

  override begin(): void {
    super.begin();
    this.mobject.setTrim(0, 0);
  }

  override interpolateMobject(alpha: number): void {
    this.mobject.setTrim(0, alpha);
  }
}

export const ShowCreation = Create;
export const Write = Create;

export class Uncreate extends Animation {
  override remover = true;

  override interpolateMobject(alpha: number): void {
    this.mobject.setTrim(alpha, 1);
  }
}

export class FadeIn extends Animation {
  override introducer = true;
  private shiftVec: Vec3;
  private scaleFactor: number;

  constructor(
    mobject: Mobject,
    config: AnimationConfig & { shift?: Vec3; scale?: number } = {},
  ) {
    super(mobject, config);
    this.shiftVec = config.shift ?? ORIGIN;
    this.scaleFactor = config.scale ?? 1;
  }

  override begin(): void {
    super.begin();
    this.mobject.setOpacity(0);
  }

  override interpolateMobject(alpha: number): void {
    if (!this.startingMobject) return;
    const base = this.startingMobject.copy();
    if (this.scaleFactor !== 1) {
      base.scale(lerp(this.scaleFactor, 1, alpha));
    }
    if (
      this.shiftVec[0] !== 0 ||
      this.shiftVec[1] !== 0 ||
      this.shiftVec[2] !== 0
    ) {
      base.shift(scaleVec(this.shiftVec, -(1 - alpha)));
    }
    this.mobject.interpolate(base, base, 1);
    this.mobject.setOpacity(this.startingMobject.style.opacity * alpha);
  }
}

export class FadeOut extends Animation {
  override remover = true;
  private shiftVec: Vec3;

  constructor(
    mobject: Mobject,
    config: AnimationConfig & { shift?: Vec3 } = {},
  ) {
    super(mobject, config);
    this.shiftVec = config.shift ?? ORIGIN;
  }

  override interpolateMobject(alpha: number): void {
    if (!this.startingMobject) return;
    const base = this.startingMobject.copy();
    if (
      this.shiftVec[0] !== 0 ||
      this.shiftVec[1] !== 0 ||
      this.shiftVec[2] !== 0
    ) {
      base.shift(scaleVec(this.shiftVec, alpha));
    }
    this.mobject.interpolate(base, base, 1);
    this.mobject.setOpacity(this.startingMobject.style.opacity * (1 - alpha));
  }
}

export class GrowFromCenter extends Animation {
  override introducer = true;
  private point: Vec3 | undefined;

  constructor(
    mobject: Mobject,
    config: AnimationConfig & { point?: Vec3 } = {},
  ) {
    super(mobject, config);
    this.point = config.point;
  }

  override interpolateMobject(alpha: number): void {
    if (!this.startingMobject) return;
    const anchor = this.point ?? this.startingMobject.getCenter();
    const scaled = this.startingMobject.copy();
    scaled.scale(Math.max(0.001, alpha), anchor);
    this.mobject.interpolate(scaled, scaled, 1);
    this.mobject.setOpacity(this.startingMobject.style.opacity * alpha);
  }
}

export const GrowArrow = Create;

export class SpinInFromNothing extends Animation {
  override introducer = true;
  private angle: number;

  constructor(
    mobject: Mobject,
    config: AnimationConfig & { angle?: number } = {},
  ) {
    super(mobject, config);
    this.angle = config.angle ?? Math.PI / 2;
  }

  override interpolateMobject(alpha: number): void {
    if (!this.startingMobject) return;
    const m = this.startingMobject.copy();
    const center = m.getCenter();
    m.scale(Math.max(0.001, alpha), center);
    m.rotate(-this.angle * (1 - alpha), Z_AXIS, center);
    this.mobject.interpolate(m, m, 1);
    this.mobject.setOpacity(this.startingMobject.style.opacity * alpha);
  }
}

/**
 * Morphs `mobject` smoothly into `targetMobject`.
 */
export class Transform extends Animation {
  targetMobject: Mobject;
  protected targetCopy?: Mobject;

  constructor(
    mobject: Mobject,
    targetMobject: Mobject,
    config: AnimationConfig = {},
  ) {
    super(mobject, config);
    this.targetMobject = targetMobject;
  }

  override begin(): void {
    super.begin();
    this.targetCopy = this.targetMobject.copy();
  }

  override interpolateMobject(alpha: number): void {
    if (!this.startingMobject || !this.targetCopy) return;
    this.mobject.interpolate(this.startingMobject, this.targetCopy, alpha);
  }
}

export class ReplacementTransform extends Transform {
  // Handled identically in deterministic timeline with swap semantics
}

/**
 * Smooth cross-fade + scale/position transition between two MathTex equations.
 */
export class TransformMatchingTex extends Transform {
  override interpolateMobject(alpha: number): void {
    if (!this.startingMobject || !this.targetCopy) return;
    // Smoothly shift position & cross-fade LaTeX content at midpoint
    const startCenter = this.startingMobject.getCenter();
    const targetCenter = this.targetCopy.getCenter();
    const curCenter: Vec3 = [
      lerp(startCenter[0], targetCenter[0], alpha),
      lerp(startCenter[1], targetCenter[1], alpha),
      lerp(startCenter[2], targetCenter[2], alpha),
    ];
    if (alpha < 0.5) {
      const m = this.startingMobject.copy();
      m.moveTo(curCenter);
      this.mobject.interpolate(m, m, 1);
      this.mobject.setOpacity(1 - alpha * 2);
    } else {
      const m = this.targetCopy.copy();
      m.moveTo(curCenter);
      this.mobject.interpolate(m, m, 1);
      this.mobject.setOpacity((alpha - 0.5) * 2);
    }
  }
}

export class Shift extends Animation {
  private delta: Vec3;

  constructor(mobject: Mobject, delta: Vec3, config: AnimationConfig = {}) {
    super(mobject, config);
    this.delta = delta;
  }

  override interpolateMobject(alpha: number): void {
    if (!this.startingMobject) return;
    const m = this.startingMobject.copy().shift(scaleVec(this.delta, alpha));
    this.mobject.interpolate(m, m, 1);
  }
}

export class MoveTo extends Animation {
  private target: Vec3;

  constructor(
    mobject: Mobject,
    target: Vec3 | Mobject,
    config: AnimationConfig = {},
  ) {
    super(mobject, config);
    this.target = target instanceof Mobject ? target.getCenter() : target;
  }

  override interpolateMobject(alpha: number): void {
    if (!this.startingMobject) return;
    const start = this.startingMobject.getCenter();
    const pos: Vec3 = [
      lerp(start[0], this.target[0], alpha),
      lerp(start[1], this.target[1], alpha),
      lerp(start[2], this.target[2], alpha),
    ];
    const m = this.startingMobject.copy().moveTo(pos);
    this.mobject.interpolate(m, m, 1);
  }
}

export class Scale extends Animation {
  private factor: number;
  private aboutPoint?: Vec3;

  constructor(
    mobject: Mobject,
    factor: number,
    config: AnimationConfig & { aboutPoint?: Vec3 } = {},
  ) {
    super(mobject, config);
    this.factor = factor;
    this.aboutPoint = config.aboutPoint;
  }

  override interpolateMobject(alpha: number): void {
    if (!this.startingMobject) return;
    const f = lerp(1, this.factor, alpha);
    const m = this.startingMobject.copy().scale(f, this.aboutPoint);
    this.mobject.interpolate(m, m, 1);
  }
}

export class Rotate extends Animation {
  private angle: number;
  private axis: Vec3;
  private aboutPoint?: Vec3;

  constructor(
    mobject: Mobject,
    angle: number,
    config: AnimationConfig & { axis?: Vec3; aboutPoint?: Vec3 } = {},
  ) {
    super(mobject, config);
    this.angle = angle;
    this.axis = config.axis ?? Z_AXIS;
    this.aboutPoint = config.aboutPoint;
  }

  override interpolateMobject(alpha: number): void {
    if (!this.startingMobject) return;
    const m = this.startingMobject
      .copy()
      .rotate(this.angle * alpha, this.axis, this.aboutPoint);
    this.mobject.interpolate(m, m, 1);
  }
}

export class ApplyMatrix extends Animation {
  private matrix: [[number, number], [number, number]] | Mat3;
  private aboutPoint: Vec3;

  constructor(
    mobject: Mobject,
    matrix: [[number, number], [number, number]] | Mat3,
    config: AnimationConfig & { aboutPoint?: Vec3 } = {},
  ) {
    super(mobject, config);
    this.matrix = matrix;
    this.aboutPoint = config.aboutPoint ?? ORIGIN;
  }

  override interpolateMobject(alpha: number): void {
    if (!this.startingMobject) return;
    const target = this.startingMobject
      .copy()
      .applyMatrix(this.matrix, this.aboutPoint);
    this.mobject.interpolate(this.startingMobject, target, alpha);
  }
}

export class ApplyFunction extends Animation {
  private fn: (p: Vec3) => Vec3;

  constructor(
    mobject: Mobject,
    fn: (p: Vec3) => Vec3,
    config: AnimationConfig = {},
  ) {
    super(mobject, config);
    this.fn = fn;
  }

  override interpolateMobject(alpha: number): void {
    if (!this.startingMobject) return;
    const target = this.startingMobject.copy().applyPointsFunction(this.fn);
    this.mobject.interpolate(this.startingMobject, target, alpha);
  }
}

export class Indicate extends Animation {
  private scaleFactor: number;
  private color: ManimColor;

  constructor(
    mobject: Mobject,
    config: AnimationConfig & { scaleFactor?: number; color?: ManimColor } = {},
  ) {
    super(mobject, { rateFunc: thereAndBack, ...config });
    this.scaleFactor = config.scaleFactor ?? 1.2;
    this.color = config.color ?? YELLOW;
  }

  override interpolateMobject(alpha: number): void {
    if (!this.startingMobject) return;
    const target = this.startingMobject
      .copy()
      .scale(this.scaleFactor)
      .setColor(this.color);
    this.mobject.interpolate(this.startingMobject, target, alpha);
  }
}

export class Wiggle extends Animation {
  private scaleValue: number;
  private rotationAngle: number;

  constructor(
    mobject: Mobject,
    config: AnimationConfig & {
      scaleValue?: number;
      rotationAngle?: number;
      nWiggles?: number;
    } = {},
  ) {
    super(mobject, {
      rateFunc: wiggleRate(config.nWiggles ?? 3),
      ...config,
    });
    this.scaleValue = config.scaleValue ?? 1.1;
    this.rotationAngle = config.rotationAngle ?? 0.08 * Math.PI;
  }

  override interpolateMobject(alpha: number): void {
    if (!this.startingMobject) return;
    const m = this.startingMobject.copy();
    const center = m.getCenter();
    m.scale(1 + (this.scaleValue - 1) * Math.abs(alpha), center);
    m.rotate(this.rotationAngle * alpha, Z_AXIS, center);
    this.mobject.interpolate(m, m, 1);
  }
}

export class ShowPassingFlash extends Animation {
  override introducer = true;
  override remover = true;
  private timeWidth: number;

  constructor(
    mobject: VMobject,
    config: AnimationConfig & { timeWidth?: number } = {},
  ) {
    super(mobject, config);
    this.timeWidth = config.timeWidth ?? 0.25;
  }

  override interpolateMobject(alpha: number): void {
    const start = clamp(alpha * (1 + this.timeWidth) - this.timeWidth, 0, 1);
    const end = clamp(alpha * (1 + this.timeWidth), 0, 1);
    this.mobject.setTrim(start, end);
  }
}

export class UpdateFromAlphaFunc extends Animation {
  private fn: (mob: Mobject, alpha: number) => void;

  constructor(
    mobject: Mobject,
    fn: (mob: Mobject, alpha: number) => void,
    config: AnimationConfig = {},
  ) {
    super(mobject, config);
    this.fn = fn;
  }

  override interpolateMobject(alpha: number): void {
    this.fn(this.mobject, alpha);
  }
}

/**
 * Animate a ValueTracker from its current value to `targetValue`.
 */
export class AnimateValue extends Animation {
  private tracker: ValueTracker;
  private startValue = 0;
  private targetValue: number;

  constructor(
    tracker: ValueTracker,
    targetValue: number,
    config: AnimationConfig = {},
  ) {
    super(new Mobject(), config);
    this.tracker = tracker;
    this.targetValue = targetValue;
  }

  override begin(): void {
    super.begin();
    this.startValue = this.tracker.getValue();
  }

  override interpolateMobject(alpha: number): void {
    this.tracker.setValue(lerp(this.startValue, this.targetValue, alpha));
  }
}

/**
 * Composite animation group with optional lagRatio (ported from `AnimationGroup` / `LaggedStart`).
 */
export class AnimationGroup extends Animation {
  animations: Animation[];

  constructor(animations: Animation[], config: AnimationConfig = {}) {
    super(new Mobject(), {
      runTime:
        config.runTime ??
        Math.max(...animations.map((a) => a.runTime), 1.0),
      lagRatio: config.lagRatio ?? 0,
      rateFunc: config.rateFunc ?? ((t) => t),
    });
    this.animations = animations;
  }

  override begin(): void {
    for (const a of this.animations) a.begin();
  }

  override interpolateMobject(alpha: number): void {
    const n = this.animations.length;
    if (n === 0) return;
    const lag = this.lagRatio;
    const fullSpan = 1 + lag * (n - 1);
    for (let i = 0; i < n; i++) {
      const start = (i * lag) / fullSpan;
      const end = (i * lag + 1) / fullSpan;
      const subAlpha = clamp((alpha - start) / (end - start), 0, 1);
      this.animations[i].interpolate(subAlpha);
    }
  }

  override finish(): void {
    for (const a of this.animations) a.finish();
  }
}

export class LaggedStart extends AnimationGroup {
  constructor(animations: Animation[], config: AnimationConfig = {}) {
    super(animations, { lagRatio: 0.15, ...config });
  }
}

export class Succession extends AnimationGroup {
  constructor(animations: Animation[], config: AnimationConfig = {}) {
    super(animations, {
      lagRatio: 1.0,
      runTime:
        config.runTime ??
        animations.reduce((sum, a) => sum + a.runTime, 0),
      ...config,
    });
  }
}
