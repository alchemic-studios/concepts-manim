import {
  BLUE,
  DEFAULT_STROKE_WIDTH,
  ORIGIN,
  RED,
  TAU,
  WHITE,
  YELLOW,
  type ManimColor,
  type Vec3,
} from "../core/constants";
import { add, normalize, scaleVec, sub } from "../core/math";
import { Mobject, VGroup, VMobject, type StyleProps } from "../core/mobject";

export interface ShapeOptions extends Partial<StyleProps> {
  color?: ManimColor;
}

function resolveStyle(
  opts: ShapeOptions | undefined,
  defaults: Partial<StyleProps>,
): Partial<StyleProps> {
  const color = opts?.color;
  return {
    ...defaults,
    ...opts,
    strokeColor: opts?.strokeColor ?? color ?? defaults.strokeColor ?? WHITE,
    fillColor: opts?.fillColor ?? color ?? defaults.fillColor ?? WHITE,
  };
}

/**
 * Circular arc approximated with exact cubic Bezier segments (4 segments per full circle).
 */
export class Arc extends VMobject {
  constructor(options: ShapeOptions & {
    radius?: number;
    startAngle?: number;
    angle?: number;
    numComponents?: number;
    arcCenter?: Vec3;
  } = {}) {
    super(resolveStyle(options, { strokeColor: BLUE, fillOpacity: 0 }));
    const radius = options.radius ?? 1;
    const startAngle = options.startAngle ?? 0;
    const angle = options.angle ?? TAU / 4;
    const numComponents =
      options.numComponents ?? Math.max(2, Math.ceil((Math.abs(angle) / TAU) * 8));
    const center = options.arcCenter ?? ORIGIN;

    const dTheta = angle / numComponents;
    const k = (4 / 3) * Math.tan(dTheta / 4);

    const pt = (a: number): Vec3 => [
      center[0] + radius * Math.cos(a),
      center[1] + radius * Math.sin(a),
      center[2],
    ];

    this.startNewPath(pt(startAngle));
    for (let i = 0; i < numComponents; i++) {
      const a0 = startAngle + i * dTheta;
      const a1 = a0 + dTheta;
      const p0 = pt(a0);
      const p3 = pt(a1);
      const h1: Vec3 = [
        p0[0] - k * radius * Math.sin(a0),
        p0[1] + k * radius * Math.cos(a0),
        center[2],
      ];
      const h2: Vec3 = [
        p3[0] + k * radius * Math.sin(a1),
        p3[1] - k * radius * Math.cos(a1),
        center[2],
      ];
      this.addCubicBezierCurveTo(h1, h2, p3);
    }
    if (Math.abs(Math.abs(angle) - TAU) < 1e-4) {
      this.closePath();
    }
  }
}

export class Circle extends Arc {
  constructor(options: ShapeOptions & { radius?: number; center?: Vec3 } = {}) {
    super({
      ...options,
      strokeColor: options.strokeColor ?? options.color ?? RED,
      fillColor: options.fillColor ?? options.color ?? RED,
      radius: options.radius ?? 1,
      startAngle: 0,
      angle: TAU,
      numComponents: 8,
      arcCenter: options.center ?? ORIGIN,
    });
  }
}

export class Dot extends Circle {
  constructor(options: ShapeOptions & { point?: Vec3; radius?: number } = {}) {
    super({
      ...options,
      color: options.color ?? WHITE,
      radius: options.radius ?? 0.08,
      fillOpacity: options.fillOpacity ?? 1,
      strokeWidth: options.strokeWidth ?? 0,
      center: options.point ?? ORIGIN,
    });
  }
}

export class Annulus extends VGroup {
  constructor(options: ShapeOptions & {
    innerRadius?: number;
    outerRadius?: number;
  } = {}) {
    super();
    const outer = new Circle({
      ...options,
      radius: options.outerRadius ?? 1.5,
      fillOpacity: options.fillOpacity ?? 0.35,
    });
    const inner = new Circle({
      ...options,
      radius: options.innerRadius ?? 0.8,
      fillOpacity: 0,
    });
    this.add(outer, inner);
  }
}

export class Line extends VMobject {
  start: Vec3;
  end: Vec3;

  constructor(
    start: Vec3 = [-1, 0, 0],
    end: Vec3 = [1, 0, 0],
    options: ShapeOptions & { buff?: number } = {},
  ) {
    super(resolveStyle(options, { strokeColor: WHITE, fillOpacity: 0 }));
    const buff = options.buff ?? 0;
    const dir = normalize(sub(end, start));
    this.start = buff > 0 ? add(start, scaleVec(dir, buff)) : [...start];
    this.end = buff > 0 ? sub(end, scaleVec(dir, buff)) : [...end];
    this.setPointsAsCorners([this.start, this.end], false);
  }

  getUnitVector(): Vec3 {
    return normalize(sub(this.end, this.start));
  }
}

export class DashedLine extends Line {
  constructor(
    start: Vec3 = [-1, 0, 0],
    end: Vec3 = [1, 0, 0],
    options: ShapeOptions & { dashLength?: number; buff?: number } = {},
  ) {
    const dash = options.dashLength ?? 8;
    super(start, end, {
      strokeDasharray: `${dash} ${dash * 0.75}`,
      ...options,
    });
  }
}

export class Arrow extends VGroup {
  shaft: Line;
  tip: Polygon;

  constructor(
    start: Vec3 = [-1, 0, 0],
    end: Vec3 = [1, 0, 0],
    options: ShapeOptions & {
      buff?: number;
      tipLength?: number;
      tipWidth?: number;
    } = {},
  ) {
    super();
    const color = options.color ?? options.strokeColor ?? WHITE;
    const tipLength = options.tipLength ?? 0.28;
    const tipWidth = options.tipWidth ?? 0.18;
    const buff = options.buff ?? 0;
    const dir = normalize(sub(end, start));
    const s = buff > 0 ? add(start, scaleVec(dir, buff)) : start;
    const e = buff > 0 ? sub(end, scaleVec(dir, buff)) : end;
    const shaftEnd = sub(e, scaleVec(dir, tipLength * 0.75));

    // Perpendicular in XY plane
    const perp: Vec3 = [-dir[1], dir[0], 0];
    const base = sub(e, scaleVec(dir, tipLength));
    const leftPt = add(base, scaleVec(perp, tipWidth / 2));
    const rightPt = sub(base, scaleVec(perp, tipWidth / 2));

    this.shaft = new Line(s, shaftEnd, {
      ...options,
      strokeColor: color,
      strokeWidth: options.strokeWidth ?? DEFAULT_STROKE_WIDTH,
    });
    this.tip = new Polygon([e, leftPt, rightPt], {
      strokeColor: color,
      fillColor: color,
      fillOpacity: 1,
      strokeWidth: 1,
      opacity: options.opacity ?? 1,
    });
    this.add(this.shaft, this.tip);
  }
}

export class Vector extends Arrow {
  constructor(
    direction: Vec3 = [1, 0, 0],
    options: ShapeOptions & {
      origin?: Vec3;
      tipLength?: number;
      tipWidth?: number;
    } = {},
  ) {
    const origin = options.origin ?? ORIGIN;
    super(origin, add(origin, direction), {
      color: options.color ?? YELLOW,
      ...options,
    });
  }
}

export class Polygon extends VMobject {
  constructor(vertices: Vec3[], options: ShapeOptions = {}) {
    super(resolveStyle(options, { strokeColor: BLUE, fillOpacity: 0 }));
    this.setPointsAsCorners(vertices, true);
  }
}

export class RegularPolygon extends Polygon {
  constructor(
    n = 6,
    options: ShapeOptions & { radius?: number; startAngle?: number } = {},
  ) {
    const r = options.radius ?? 1;
    const start = options.startAngle ?? Math.PI / 2;
    const verts: Vec3[] = [];
    for (let i = 0; i < n; i++) {
      const a = start + (i * TAU) / n;
      verts.push([r * Math.cos(a), r * Math.sin(a), 0]);
    }
    super(verts, options);
  }
}

export class Triangle extends RegularPolygon {
  constructor(options: ShapeOptions & { radius?: number } = {}) {
    super(3, options);
  }
}

export class Rectangle extends Polygon {
  constructor(options: ShapeOptions & { width?: number; height?: number } = {}) {
    const w = (options.width ?? 4) / 2;
    const h = (options.height ?? 2) / 2;
    super(
      [
        [-w, -h, 0],
        [w, -h, 0],
        [w, h, 0],
        [-w, h, 0],
      ],
      options,
    );
  }
}

export class Square extends Rectangle {
  constructor(options: ShapeOptions & { sideLength?: number } = {}) {
    const s = options.sideLength ?? 2;
    super({ ...options, width: s, height: s });
  }
}

export class RoundedRectangle extends VMobject {
  constructor(options: ShapeOptions & {
    width?: number;
    height?: number;
    cornerRadius?: number;
  } = {}) {
    super(resolveStyle(options, { strokeColor: BLUE, fillOpacity: 0 }));
    const w = (options.width ?? 4) / 2;
    const h = (options.height ?? 2) / 2;
    const r = Math.min(options.cornerRadius ?? 0.25, w, h);
    const k = 0.5522847498 * r;

    this.startNewPath([-w + r, -h, 0]);
    this.addLineTo([w - r, -h, 0]);
    this.addCubicBezierCurveTo([w - r + k, -h, 0], [w, -h + r - k, 0], [w, -h + r, 0]);
    this.addLineTo([w, h - r, 0]);
    this.addCubicBezierCurveTo([w, h - r + k, 0], [w - r + k, h, 0], [w - r, h, 0]);
    this.addLineTo([-w + r, h, 0]);
    this.addCubicBezierCurveTo([-w + r - k, h, 0], [-w, h - r + k, 0], [-w, h - r, 0]);
    this.addLineTo([-w, -h + r, 0]);
    this.addCubicBezierCurveTo([-w, -h + r - k, 0], [-w + r - k, -h, 0], [-w + r, -h, 0]);
    this.closePath();
  }
}

export class SurroundingRectangle extends RoundedRectangle {
  constructor(
    mobject: Mobject,
    options: ShapeOptions & { buff?: number; cornerRadius?: number } = {},
  ) {
    const bb = mobject.getBoundingBox();
    const buff = options.buff ?? 0.18;
    super({
      strokeColor: options.strokeColor ?? options.color ?? YELLOW,
      fillOpacity: options.fillOpacity ?? 0,
      cornerRadius: options.cornerRadius ?? 0.12,
      ...options,
      width: Math.max(0.4, bb.width + buff * 2),
      height: Math.max(0.4, bb.height + buff * 2),
    });
    this.moveTo(bb.center);
  }
}

export class Cross extends VGroup {
  constructor(
    mobject?: Mobject,
    options: ShapeOptions & { scaleFactor?: number } = {},
  ) {
    super();
    const bb = mobject
      ? mobject.getBoundingBox()
      : { center: ORIGIN, width: 1, height: 1 };
    const s = options.scaleFactor ?? 1;
    const hw = (Math.max(0.4, bb.width) / 2) * s;
    const hh = (Math.max(0.4, bb.height) / 2) * s;
    const [cx, cy, cz] = bb.center;
    const style: ShapeOptions = {
      color: RED,
      strokeWidth: 4,
      ...options,
    };
    this.add(
      new Line([cx - hw, cy - hh, cz], [cx + hw, cy + hh, cz], style),
      new Line([cx - hw, cy + hh, cz], [cx + hw, cy - hh, cz], style),
    );
  }
}

export class Brace extends VMobject {
  constructor(
    mobject: Mobject,
    direction: Vec3 = [0, -1, 0],
    options: ShapeOptions & { buff?: number } = {},
  ) {
    super(resolveStyle(options, { strokeColor: WHITE, strokeWidth: 2.5, fillOpacity: 0 }));
    const bb = mobject.getBoundingBox();
    const buff = options.buff ?? 0.15;
    const horiz = Math.abs(direction[1]) >= Math.abs(direction[0]);

    if (horiz) {
      const sign = direction[1] >= 0 ? 1 : -1;
      const yBase = (sign > 0 ? bb.max[1] : bb.min[1]) + sign * buff;
      const yTip = yBase + sign * 0.25;
      const yMid = yBase + sign * 0.12;
      const x0 = bb.min[0];
      const x1 = bb.max[0];
      const xm = (x0 + x1) / 2;
      this.startNewPath([x0, yBase, 0]);
      this.addCubicBezierCurveTo([x0, yMid, 0], [xm - 0.1, yMid, 0], [xm, yTip, 0]);
      this.addCubicBezierCurveTo([xm + 0.1, yMid, 0], [x1, yMid, 0], [x1, yBase, 0]);
    } else {
      const sign = direction[0] >= 0 ? 1 : -1;
      const xBase = (sign > 0 ? bb.max[0] : bb.min[0]) + sign * buff;
      const xTip = xBase + sign * 0.25;
      const xMid = xBase + sign * 0.12;
      const y0 = bb.min[1];
      const y1 = bb.max[1];
      const ym = (y0 + y1) / 2;
      this.startNewPath([xBase, y0, 0]);
      this.addCubicBezierCurveTo([xMid, y0, 0], [xMid, ym - 0.1, 0], [xTip, ym, 0]);
      this.addCubicBezierCurveTo([xMid, ym + 0.1, 0], [xMid, y1, 0], [xBase, y1, 0]);
    }
  }
}
