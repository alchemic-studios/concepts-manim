import {
  DEFAULT_MOBJECT_TO_EDGE_BUFF,
  DEFAULT_MOBJECT_TO_MOBJECT_BUFF,
  DEFAULT_STROKE_WIDTH,
  FRAME_X_RADIUS,
  FRAME_Y_RADIUS,
  ORIGIN,
  WHITE,
  Z_AXIS,
  type ManimColor,
  type Mat3,
  type Vec3,
} from "./constants";
import {
  add,
  applyMat2ToVec3,
  applyMat3,
  clamp,
  cloneVec3,
  computeBoundingBox,
  interpolateColor,
  lerp,
  lerpVec3,
  partialCubicBezier,
  rotateVec3,
  scaleVec,
  sub,
} from "./math";
import type { Camera } from "./camera";

let nextMobjectId = 1;

export interface StyleProps {
  strokeColor: ManimColor;
  strokeWidth: number;
  strokeOpacity: number;
  fillColor: ManimColor;
  fillOpacity: number;
  opacity: number;
  strokeDasharray?: string;
  zIndex: number;
}

export type UpdaterFn = (mob: Mobject, dt: number, t: number) => void;

export interface PathRenderable {
  kind: "path";
  id: string;
  d: string;
  stroke: string;
  strokeWidth: number;
  strokeOpacity: number;
  fill: string;
  fillOpacity: number;
  strokeDasharray?: string;
  opacity: number;
  depth: number;
  zIndex: number;
}

export interface TextRenderable {
  kind: "text";
  id: string;
  x: number;
  y: number;
  text: string;
  fontSize: number;
  fontFamily: string;
  fontWeight: string | number;
  color: string;
  opacity: number;
  textAnchor: "start" | "middle" | "end";
  depth: number;
  zIndex: number;
}

export interface TexRenderable {
  kind: "tex";
  id: string;
  x: number;
  y: number;
  latex: string;
  html: string;
  scale: number;
  color: string;
  opacity: number;
  depth: number;
  zIndex: number;
}

export type Renderable = PathRenderable | TextRenderable | TexRenderable;

export interface BezierSegment {
  p0: Vec3;
  p1: Vec3;
  p2: Vec3;
  p3: Vec3;
}

export interface Subpath {
  segments: BezierSegment[];
  closed: boolean;
}

/**
 * Base Mathematical Object (ported from `manimlib.mobject.mobject.Mobject`).
 */
export class Mobject {
  id: string;
  name?: string;
  submobjects: Mobject[] = [];
  style: StyleProps;
  updaters: UpdaterFn[] = [];
  /** Visible creation fraction [trimStart, trimEnd] in [0, 1] for Create/Uncreate */
  trimStart = 0;
  trimEnd = 1;
  /** Optional metadata for custom highlight/matching */
  meta: Record<string, unknown> = {};

  constructor(style?: Partial<StyleProps>) {
    this.id = `mob_${nextMobjectId++}`;
    this.style = {
      strokeColor: style?.strokeColor ?? WHITE,
      strokeWidth: style?.strokeWidth ?? DEFAULT_STROKE_WIDTH,
      strokeOpacity: style?.strokeOpacity ?? 1,
      fillColor: style?.fillColor ?? WHITE,
      fillOpacity: style?.fillOpacity ?? 0,
      opacity: style?.opacity ?? 1,
      strokeDasharray: style?.strokeDasharray,
      zIndex: style?.zIndex ?? 0,
    };
  }

  add(...mobjects: Mobject[]): this {
    for (const m of mobjects) {
      if (m !== this && !this.submobjects.includes(m)) {
        this.submobjects.push(m);
      }
    }
    return this;
  }

  remove(...mobjects: Mobject[]): this {
    this.submobjects = this.submobjects.filter((m) => !mobjects.includes(m));
    return this;
  }

  addUpdater(fn: UpdaterFn): this {
    this.updaters.push(fn);
    return this;
  }

  clearUpdaters(): this {
    this.updaters = [];
    return this;
  }

  runUpdaters(dt: number, t: number): void {
    for (const fn of this.updaters) {
      fn(this, dt, t);
    }
    for (const subMob of this.submobjects) {
      subMob.runUpdaters(dt, t);
    }
  }

  getAllPoints(): Vec3[] {
    const pts: Vec3[] = [];
    for (const subMob of this.submobjects) {
      pts.push(...subMob.getAllPoints());
    }
    return pts;
  }

  getBoundingBox() {
    return computeBoundingBox(this.getAllPoints());
  }

  getCenter(): Vec3 {
    return this.getBoundingBox().center;
  }

  getWidth(): number {
    return this.getBoundingBox().width;
  }

  getHeight(): number {
    return this.getBoundingBox().height;
  }

  getEdge(direction: Vec3): Vec3 {
    const bb = this.getBoundingBox();
    return [
      direction[0] > 0 ? bb.max[0] : direction[0] < 0 ? bb.min[0] : bb.center[0],
      direction[1] > 0 ? bb.max[1] : direction[1] < 0 ? bb.min[1] : bb.center[1],
      direction[2] > 0 ? bb.max[2] : direction[2] < 0 ? bb.min[2] : bb.center[2],
    ];
  }

  applyPointsFunction(fn: (p: Vec3) => Vec3): this {
    for (const subMob of this.submobjects) {
      subMob.applyPointsFunction(fn);
    }
    return this;
  }

  shift(delta: Vec3): this {
    return this.applyPointsFunction((p) => add(p, delta));
  }

  moveTo(target: Vec3 | Mobject): this {
    const targetPoint = target instanceof Mobject ? target.getCenter() : target;
    const delta = sub(targetPoint, this.getCenter());
    return this.shift(delta);
  }

  nextTo(
    other: Mobject | Vec3,
    direction: Vec3 = [1, 0, 0],
    buff = DEFAULT_MOBJECT_TO_MOBJECT_BUFF,
  ): this {
    const targetEdge =
      other instanceof Mobject ? other.getEdge(direction) : other;
    const negDir: Vec3 = [-direction[0], -direction[1], -direction[2]];
    const myEdge = this.getEdge(negDir);
    const dirNorm = Math.hypot(direction[0], direction[1], direction[2]) || 1;
    const offset = scaleVec(direction, buff / dirNorm);
    return this.shift(add(sub(targetEdge, myEdge), offset));
  }

  toEdge(
    edge: Vec3,
    buff = DEFAULT_MOBJECT_TO_EDGE_BUFF,
  ): this {
    const bb = this.getBoundingBox();
    const dx =
      edge[0] > 0
        ? FRAME_X_RADIUS - buff - bb.max[0]
        : edge[0] < 0
          ? -FRAME_X_RADIUS + buff - bb.min[0]
          : 0;
    const dy =
      edge[1] > 0
        ? FRAME_Y_RADIUS - buff - bb.max[1]
        : edge[1] < 0
          ? -FRAME_Y_RADIUS + buff - bb.min[1]
          : 0;
    return this.shift([dx, dy, 0]);
  }

  toCorner(corner: Vec3, buff = DEFAULT_MOBJECT_TO_EDGE_BUFF): this {
    return this.toEdge([corner[0], 0, 0], buff).toEdge([0, corner[1], 0], buff);
  }

  scale(factor: number, aboutPoint?: Vec3): this {
    const anchor = aboutPoint ?? this.getCenter();
    return this.applyPointsFunction((p) =>
      add(anchor, scaleVec(sub(p, anchor), factor)),
    );
  }

  rotate(angle: number, axis: Vec3 = Z_AXIS, aboutPoint?: Vec3): this {
    const anchor = aboutPoint ?? this.getCenter();
    return this.applyPointsFunction((p) =>
      add(anchor, rotateVec3(sub(p, anchor), angle, axis)),
    );
  }

  applyMatrix(
    matrix: [[number, number], [number, number]] | Mat3,
    aboutPoint: Vec3 = ORIGIN,
  ): this {
    return this.applyPointsFunction((p) => {
      const rel = sub(p, aboutPoint);
      const transformed =
        matrix.length === 2
          ? applyMat2ToVec3(matrix as [[number, number], [number, number]], rel)
          : applyMat3(matrix as Mat3, rel);
      return add(aboutPoint, transformed);
    });
  }

  setColor(color: ManimColor, family = true): this {
    this.style.strokeColor = color;
    this.style.fillColor = color;
    if (family) {
      for (const s of this.submobjects) s.setColor(color, true);
    }
    return this;
  }

  setStroke(
    color?: ManimColor,
    width?: number,
    opacity?: number,
    family = true,
  ): this {
    if (color !== undefined) this.style.strokeColor = color;
    if (width !== undefined) this.style.strokeWidth = width;
    if (opacity !== undefined) this.style.strokeOpacity = opacity;
    if (family) {
      for (const s of this.submobjects) s.setStroke(color, width, opacity, true);
    }
    return this;
  }

  setFill(color?: ManimColor, opacity?: number, family = true): this {
    if (color !== undefined) this.style.fillColor = color;
    if (opacity !== undefined) this.style.fillOpacity = opacity;
    if (family) {
      for (const s of this.submobjects) s.setFill(color, opacity, true);
    }
    return this;
  }

  setOpacity(opacity: number, family = true): this {
    this.style.opacity = clamp(opacity, 0, 1);
    if (family) {
      for (const s of this.submobjects) s.setOpacity(opacity, true);
    }
    return this;
  }

  setZIndex(z: number, family = true): this {
    this.style.zIndex = z;
    if (family) {
      for (const s of this.submobjects) s.setZIndex(z, true);
    }
    return this;
  }

  setTrim(start: number, end: number, family = true): this {
    this.trimStart = clamp(start, 0, 1);
    this.trimEnd = clamp(end, 0, 1);
    if (family) {
      for (const s of this.submobjects) s.setTrim(start, end, true);
    }
    return this;
  }

  copy(): this {
    const clone = Object.assign(Object.create(Object.getPrototypeOf(this)), this);
    clone.id = this.id;
    clone.style = { ...this.style };
    clone.meta = { ...this.meta };
    clone.updaters = [...this.updaters];
    clone.submobjects = this.submobjects.map((s) => s.copy());
    return clone;
  }

  /**
   * Interpolate `this` between `start` and `target` at alpha in [0, 1].
   */
  interpolate(start: Mobject, target: Mobject, alpha: number): void {
    this.style.strokeColor = interpolateColor(
      start.style.strokeColor,
      target.style.strokeColor,
      alpha,
    );
    this.style.fillColor = interpolateColor(
      start.style.fillColor,
      target.style.fillColor,
      alpha,
    );
    this.style.strokeWidth = lerp(
      start.style.strokeWidth,
      target.style.strokeWidth,
      alpha,
    );
    this.style.strokeOpacity = lerp(
      start.style.strokeOpacity,
      target.style.strokeOpacity,
      alpha,
    );
    this.style.fillOpacity = lerp(
      start.style.fillOpacity,
      target.style.fillOpacity,
      alpha,
    );
    this.style.opacity = lerp(start.style.opacity, target.style.opacity, alpha);
    this.trimStart = lerp(start.trimStart, target.trimStart, alpha);
    this.trimEnd = lerp(start.trimEnd, target.trimEnd, alpha);

    const len = Math.min(
      this.submobjects.length,
      start.submobjects.length,
      target.submobjects.length,
    );
    for (let i = 0; i < len; i++) {
      this.submobjects[i].interpolate(
        start.submobjects[i],
        target.submobjects[i],
        alpha,
      );
    }
  }

  toRenderables(camera: Camera): Renderable[] {
    if (this.style.opacity <= 0.001) return [];
    const out: Renderable[] = [];
    for (const s of this.submobjects) {
      out.push(...s.toRenderables(camera));
    }
    return out;
  }
}

/**
 * Vectorized Mobject (cubic Bezier subpaths, ported from `manimlib.mobject.types.vectorized_mobject.VMobject`).
 */
export class VMobject extends Mobject {
  subpaths: Subpath[] = [];

  constructor(style?: Partial<StyleProps>) {
    super(style);
  }

  clearPoints(): this {
    this.subpaths = [];
    return this;
  }

  startNewPath(point: Vec3): this {
    this.subpaths.push({ segments: [], closed: false });
    this._currentPoint = cloneVec3(point);
    return this;
  }

  private _currentPoint: Vec3 = [0, 0, 0];

  addLineTo(point: Vec3): this {
    if (this.subpaths.length === 0) {
      this.startNewPath([0, 0, 0]);
    }
    const p0 = cloneVec3(this._currentPoint);
    const p3 = cloneVec3(point);
    const p1 = lerpVec3(p0, p3, 1 / 3);
    const p2 = lerpVec3(p0, p3, 2 / 3);
    this.subpaths[this.subpaths.length - 1].segments.push({ p0, p1, p2, p3 });
    this._currentPoint = p3;
    return this;
  }

  addCubicBezierCurveTo(handle1: Vec3, handle2: Vec3, anchor: Vec3): this {
    if (this.subpaths.length === 0) {
      this.startNewPath([0, 0, 0]);
    }
    const p0 = cloneVec3(this._currentPoint);
    const p1 = cloneVec3(handle1);
    const p2 = cloneVec3(handle2);
    const p3 = cloneVec3(anchor);
    this.subpaths[this.subpaths.length - 1].segments.push({ p0, p1, p2, p3 });
    this._currentPoint = p3;
    return this;
  }

  closePath(): this {
    const sp = this.subpaths[this.subpaths.length - 1];
    if (sp && sp.segments.length > 0) {
      const first = sp.segments[0].p0;
      const last = sp.segments[sp.segments.length - 1].p3;
      if (
        Math.hypot(first[0] - last[0], first[1] - last[1], first[2] - last[2]) >
        1e-6
      ) {
        this.addLineTo(first);
      }
      sp.closed = true;
    }
    return this;
  }

  setPointsAsCorners(points: Vec3[], closed = false): this {
    this.clearPoints();
    if (points.length === 0) return this;
    this.startNewPath(points[0]);
    for (let i = 1; i < points.length; i++) {
      this.addLineTo(points[i]);
    }
    if (closed) this.closePath();
    return this;
  }

  setPointsSmoothly(points: Vec3[], closed = false): this {
    this.clearPoints();
    if (points.length < 2) return this;
    if (points.length === 2) {
      return this.setPointsAsCorners(points, closed);
    }
    // Catmull-Rom to cubic Bezier conversion
    this.startNewPath(points[0]);
    const n = points.length;
    const getPt = (i: number): Vec3 => {
      if (closed) return points[((i % n) + n) % n];
      return points[clamp(i, 0, n - 1)];
    };
    const count = closed ? n : n - 1;
    for (let i = 0; i < count; i++) {
      const p0 = getPt(i - 1);
      const p1 = getPt(i);
      const p2 = getPt(i + 1);
      const p3 = getPt(i + 2);
      const h1: Vec3 = [
        p1[0] + (p2[0] - p0[0]) / 6,
        p1[1] + (p2[1] - p0[1]) / 6,
        p1[2] + (p2[2] - p0[2]) / 6,
      ];
      const h2: Vec3 = [
        p2[0] - (p3[0] - p1[0]) / 6,
        p2[1] - (p3[1] - p1[1]) / 6,
        p2[2] - (p3[2] - p1[2]) / 6,
      ];
      this.addCubicBezierCurveTo(h1, h2, p2);
    }
    if (closed && this.subpaths.length > 0) {
      this.subpaths[this.subpaths.length - 1].closed = true;
    }
    return this;
  }

  override getAllPoints(): Vec3[] {
    const pts: Vec3[] = [];
    for (const sp of this.subpaths) {
      for (const seg of sp.segments) {
        pts.push(seg.p0, seg.p1, seg.p2, seg.p3);
      }
    }
    for (const s of this.submobjects) {
      pts.push(...s.getAllPoints());
    }
    return pts;
  }

  override applyPointsFunction(fn: (p: Vec3) => Vec3): this {
    for (const sp of this.subpaths) {
      for (const seg of sp.segments) {
        seg.p0 = fn(seg.p0);
        seg.p1 = fn(seg.p1);
        seg.p2 = fn(seg.p2);
        seg.p3 = fn(seg.p3);
      }
    }
    this._currentPoint = fn(this._currentPoint);
    return super.applyPointsFunction(fn);
  }

  override copy(): this {
    const clone = super.copy();
    clone.subpaths = this.subpaths.map((sp) => ({
      closed: sp.closed,
      segments: sp.segments.map((seg) => ({
        p0: cloneVec3(seg.p0),
        p1: cloneVec3(seg.p1),
        p2: cloneVec3(seg.p2),
        p3: cloneVec3(seg.p3),
      })),
    }));
    clone._currentPoint = cloneVec3(this._currentPoint);
    return clone;
  }

  /**
   * Align Bezier segment counts between two VMobjects so `Transform` can morph any shape into any other!
   */
  private static flattenSegments(vm: VMobject): BezierSegment[] {
    const out: BezierSegment[] = [];
    for (const sp of vm.subpaths) {
      for (const seg of sp.segments) out.push(seg);
    }
    return out;
  }

  private static resampleSegments(
    segs: BezierSegment[],
    count: number,
  ): BezierSegment[] {
    if (count <= 0) return [];
    if (segs.length === 0) {
      const zero: Vec3 = [0, 0, 0];
      return Array.from({ length: count }, () => ({
        p0: zero,
        p1: zero,
        p2: zero,
        p3: zero,
      }));
    }
    if (segs.length === count) return segs;
    const out: BezierSegment[] = [];
    for (let i = 0; i < count; i++) {
      const u0 = (i / count) * segs.length;
      const u1 = ((i + 1) / count) * segs.length;
      const idx = Math.min(Math.floor(u0), segs.length - 1);
      const localA = clamp(u0 - idx, 0, 1);
      const localB = clamp(u1 - idx, localA, 1);
      const s = segs[idx];
      const [p0, p1, p2, p3] = partialCubicBezier(
        s.p0,
        s.p1,
        s.p2,
        s.p3,
        localA,
        localB,
      );
      out.push({ p0, p1, p2, p3 });
    }
    return out;
  }

  override interpolate(start: Mobject, target: Mobject, alpha: number): void {
    super.interpolate(start, target, alpha);
    if (start instanceof VMobject && target instanceof VMobject) {
      const sSegs = VMobject.flattenSegments(start);
      const tSegs = VMobject.flattenSegments(target);
      const maxCount = Math.max(sSegs.length, tSegs.length);
      if (maxCount > 0) {
        const aSegs = VMobject.resampleSegments(sSegs, maxCount);
        const bSegs = VMobject.resampleSegments(tSegs, maxCount);
        const closed =
          (start.subpaths[0]?.closed && target.subpaths[0]?.closed) ?? false;
        this.subpaths = [
          {
            closed,
            segments: aSegs.map((a, i) => ({
              p0: lerpVec3(a.p0, bSegs[i].p0, alpha),
              p1: lerpVec3(a.p1, bSegs[i].p1, alpha),
              p2: lerpVec3(a.p2, bSegs[i].p2, alpha),
              p3: lerpVec3(a.p3, bSegs[i].p3, alpha),
            })),
          },
        ];
      }
    }
  }

  override toRenderables(camera: Camera): Renderable[] {
    if (this.style.opacity <= 0.001) return [];
    const results: Renderable[] = [];

    if (this.subpaths.length > 0 && this.trimEnd > this.trimStart + 1e-5) {
      const totalSegs = this.subpaths.reduce(
        (acc, sp) => acc + sp.segments.length,
        0,
      );
      if (totalSegs > 0) {
        const startCursor = this.trimStart * totalSegs;
        const endCursor = this.trimEnd * totalSegs;
        let cursor = 0;
        let d = "";
        let depthSum = 0;
        let depthCount = 0;

        for (const sp of this.subpaths) {
          let subpathStarted = false;
          for (const seg of sp.segments) {
            const segStart = cursor;
            const segEnd = cursor + 1;
            cursor = segEnd;

            if (segEnd <= startCursor || segStart >= endCursor) continue;
            const a = clamp(startCursor - segStart, 0, 1);
            const b = clamp(endCursor - segStart, 0, 1);
            const [p0, p1, p2, p3] = partialCubicBezier(
              seg.p0,
              seg.p1,
              seg.p2,
              seg.p3,
              a,
              b,
            );
            const q0 = camera.project(p0);
            const q1 = camera.project(p1);
            const q2 = camera.project(p2);
            const q3 = camera.project(p3);
            depthSum += (q0.depth + q3.depth) * 0.5;
            depthCount++;

            if (!subpathStarted) {
              d += `M ${q0.x.toFixed(2)} ${q0.y.toFixed(2)} `;
              subpathStarted = true;
            }
            d += `C ${q1.x.toFixed(2)} ${q1.y.toFixed(2)}, ${q2.x.toFixed(2)} ${q2.y.toFixed(2)}, ${q3.x.toFixed(2)} ${q3.y.toFixed(2)} `;
          }
          if (
            subpathStarted &&
            sp.closed &&
            this.trimStart <= 0.001 &&
            this.trimEnd >= 0.999
          ) {
            d += "Z ";
          }
        }

        if (d.length > 0) {
          const fillAlphaFactor =
            this.trimStart <= 0.001 && this.trimEnd < 1
              ? clamp((this.trimEnd - 0.5) * 2, 0, 1)
              : 1;
          results.push({
            kind: "path",
            id: this.id,
            d: d.trim(),
            stroke: this.style.strokeColor,
            strokeWidth: this.style.strokeWidth,
            strokeOpacity: this.style.strokeOpacity,
            fill: this.style.fillOpacity > 0 ? this.style.fillColor : "none",
            fillOpacity: this.style.fillOpacity * fillAlphaFactor,
            strokeDasharray: this.style.strokeDasharray,
            opacity: this.style.opacity,
            depth: depthCount > 0 ? depthSum / depthCount : 0,
            zIndex: this.style.zIndex,
          });
        }
      }
    }

    for (const s of this.submobjects) {
      results.push(...s.toRenderables(camera));
    }
    return results;
  }
}

/**
 * Group of Mobjects (ported from `manimlib.mobject.types.vectorized_mobject.VGroup`).
 */
export class VGroup extends Mobject {
  constructor(...mobjects: Mobject[]) {
    super();
    this.add(...mobjects);
  }

  arrange(
    direction: Vec3 = [1, 0, 0],
    buff = DEFAULT_MOBJECT_TO_MOBJECT_BUFF,
  ): this {
    for (let i = 1; i < this.submobjects.length; i++) {
      this.submobjects[i].nextTo(this.submobjects[i - 1], direction, buff);
    }
    return this;
  }

  arrangeInGrid(
    rows: number,
    cols: number,
    buffX = 0.5,
    buffY = 0.5,
  ): this {
    const maxW = Math.max(...this.submobjects.map((m) => m.getWidth()), 0.5);
    const maxH = Math.max(...this.submobjects.map((m) => m.getHeight()), 0.5);
    for (let i = 0; i < this.submobjects.length; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const x = (c - (cols - 1) / 2) * (maxW + buffX);
      const y = ((rows - 1) / 2 - r) * (maxH + buffY);
      this.submobjects[i].moveTo([x, y, 0]);
    }
    return this;
  }
}

/**
 * Reactive scalar value tracker (ported from `manimlib.mobject.value_tracker.ValueTracker`).
 */
export class ValueTracker {
  private _value: number;

  constructor(initialValue = 0) {
    this._value = initialValue;
  }

  getValue(): number {
    return this._value;
  }

  setValue(v: number): this {
    this._value = v;
    return this;
  }

  incrementValue(dv: number): this {
    this._value += dv;
    return this;
  }
}
