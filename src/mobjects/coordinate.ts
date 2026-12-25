import {
  BLUE,
  BLUE_D,
  GREY_B,
  GREY_C,
  GREY_D,
  WHITE,
  YELLOW,
  type ManimColor,
  type Vec3,
} from "../core/constants";
import { lerp } from "../core/math";
import { VGroup, VMobject } from "../core/mobject";
import { Arrow, Dot, Line, Polygon, type ShapeOptions } from "./geometry";
import { MathTex, Text } from "./text";

export class ParametricCurve extends VMobject {
  constructor(
    fn: (t: number) => Vec3,
    options: ShapeOptions & {
      tRange?: [number, number, number];
      samples?: number;
    } = {},
  ) {
    super({
      strokeColor: options.strokeColor ?? options.color ?? BLUE,
      strokeWidth: options.strokeWidth ?? 3,
      fillOpacity: options.fillOpacity ?? 0,
      ...options,
    });
    const [tMin, tMax] = options.tRange ?? [0, 1, 0.02];
    const samples = options.samples ?? 80;
    const pts: Vec3[] = [];
    for (let i = 0; i <= samples; i++) {
      const t = lerp(tMin, tMax, i / samples);
      const p = fn(t);
      if (Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2])) {
        pts.push(p);
      }
    }
    this.setPointsSmoothly(pts, false);
  }
}

export class FunctionGraph extends ParametricCurve {
  constructor(
    fn: (x: number) => number,
    options: ShapeOptions & { xRange?: [number, number]; samples?: number } = {},
  ) {
    const [xMin, xMax] = options.xRange ?? [-5, 5];
    super((x) => [x, fn(x), 0], {
      ...options,
      tRange: [xMin, xMax, 0.05],
      samples: options.samples ?? 90,
    });
  }
}

export class NumberLine extends VGroup {
  xMin: number;
  xMax: number;
  step: number;
  length: number;

  constructor(options: {
    xRange?: [number, number, number];
    length?: number;
    color?: ManimColor;
    includeNumbers?: boolean;
    includeTip?: boolean;
  } = {}) {
    super();
    const [xMin, xMax, step] = options.xRange ?? [-4, 4, 1];
    this.xMin = xMin;
    this.xMax = xMax;
    this.step = step;
    this.length = options.length ?? 8;
    const color = options.color ?? GREY_B;

    const left: Vec3 = [-this.length / 2, 0, 0];
    const right: Vec3 = [this.length / 2, 0, 0];
    this.add(
      options.includeTip
        ? new Arrow(left, right, { color, strokeWidth: 2 })
        : new Line(left, right, { color, strokeWidth: 2 }),
    );

    for (let x = xMin; x <= xMax + 1e-6; x += step) {
      const pos = this.n2p(x);
      this.add(
        new Line([pos[0], -0.1, 0], [pos[0], 0.1, 0], {
          color,
          strokeWidth: 1.5,
        }),
      );
      if (options.includeNumbers) {
        this.add(
          new Text(Number.isInteger(x) ? String(x) : x.toFixed(1), {
            position: [pos[0], -0.35, 0],
            fontSize: 14,
            color: GREY_B,
          }),
        );
      }
    }
  }

  n2p(x: number): Vec3 {
    const t = (x - this.xMin) / (this.xMax - this.xMin);
    return [lerp(-this.length / 2, this.length / 2, t), 0, 0];
  }
}

export interface AxesOptions {
  xRange?: [number, number, number];
  yRange?: [number, number, number];
  xLength?: number;
  yLength?: number;
  axisColor?: ManimColor;
  includeNumbers?: boolean;
  includeTicks?: boolean;
  includeTips?: boolean;
}

/**
 * 2D Cartesian coordinate system (ported from `manimlib.mobject.coordinate_systems.Axes`).
 */
export class Axes extends VGroup {
  xRange: [number, number, number];
  yRange: [number, number, number];
  xLength: number;
  yLength: number;

  constructor(options: AxesOptions = {}) {
    super();
    this.xRange = options.xRange ?? [-5, 5, 1];
    this.yRange = options.yRange ?? [-3, 3, 1];
    this.xLength = options.xLength ?? 10;
    this.yLength = options.yLength ?? 6;
    const color = options.axisColor ?? GREY_B;
    const includeTicks = options.includeTicks ?? true;
    const includeNumbers = options.includeNumbers ?? true;
    const includeTips = options.includeTips ?? true;

    const xLeft = this.c2p(this.xRange[0], 0);
    const xRight = this.c2p(this.xRange[1], 0);
    const yBottom = this.c2p(0, this.yRange[0]);
    const yTop = this.c2p(0, this.yRange[1]);

    this.add(
      includeTips
        ? new Arrow(xLeft, xRight, { color, strokeWidth: 2, tipLength: 0.22, tipWidth: 0.14 })
        : new Line(xLeft, xRight, { color, strokeWidth: 2 }),
      includeTips
        ? new Arrow(yBottom, yTop, { color, strokeWidth: 2, tipLength: 0.22, tipWidth: 0.14 })
        : new Line(yBottom, yTop, { color, strokeWidth: 2 }),
    );

    if (includeTicks) {
      for (let x = this.xRange[0]; x <= this.xRange[1] + 1e-6; x += this.xRange[2]) {
        if (Math.abs(x) < 1e-6) continue;
        const p = this.c2p(x, 0);
        this.add(new Line([p[0], p[1] - 0.08, 0], [p[0], p[1] + 0.08, 0], { color, strokeWidth: 1.5 }));
        if (includeNumbers) {
          this.add(
            new Text(Number.isInteger(x) ? String(x) : x.toFixed(1), {
              position: [p[0], p[1] - 0.3, 0],
              fontSize: 13,
              color: GREY_C,
            }),
          );
        }
      }
      for (let y = this.yRange[0]; y <= this.yRange[1] + 1e-6; y += this.yRange[2]) {
        if (Math.abs(y) < 1e-6) continue;
        const p = this.c2p(0, y);
        this.add(new Line([p[0] - 0.08, p[1], 0], [p[0] + 0.08, p[1], 0], { color, strokeWidth: 1.5 }));
        if (includeNumbers) {
          this.add(
            new Text(Number.isInteger(y) ? String(y) : y.toFixed(1), {
              position: [p[0] - 0.32, p[1], 0],
              fontSize: 13,
              color: GREY_C,
              textAnchor: "end",
            }),
          );
        }
      }
    }
  }

  /**
   * Coordinates to world point (`c2p`).
   */
  c2p(x: number, y: number): Vec3 {
    const tx = (x - this.xRange[0]) / (this.xRange[1] - this.xRange[0]);
    const ty = (y - this.yRange[0]) / (this.yRange[1] - this.yRange[0]);
    return [
      lerp(-this.xLength / 2, this.xLength / 2, tx),
      lerp(-this.yLength / 2, this.yLength / 2, ty),
      0,
    ];
  }

  plot(
    fn: (x: number) => number,
    options: ShapeOptions & { xRange?: [number, number]; samples?: number } = {},
  ): ParametricCurve {
    const [x0, x1] = options.xRange ?? [this.xRange[0], this.xRange[1]];
    return new ParametricCurve((x) => this.c2p(x, fn(x)), {
      color: BLUE,
      strokeWidth: 3,
      ...options,
      tRange: [x0, x1, 0.05],
      samples: options.samples ?? 100,
    });
  }

  getArea(
    fn: (x: number) => number,
    xRange: [number, number],
    options: ShapeOptions & { samples?: number } = {},
  ): Polygon {
    const [x0, x1] = xRange;
    const n = options.samples ?? 48;
    const pts: Vec3[] = [this.c2p(x0, 0)];
    for (let i = 0; i <= n; i++) {
      const x = lerp(x0, x1, i / n);
      pts.push(this.c2p(x, fn(x)));
    }
    pts.push(this.c2p(x1, 0));
    return new Polygon(pts, {
      color: BLUE,
      fillOpacity: 0.3,
      strokeWidth: 0,
      ...options,
    });
  }

  getDot(x: number, y: number, options?: ShapeOptions & { radius?: number }): Dot {
    return new Dot({
      color: YELLOW,
      ...options,
      point: this.c2p(x, y),
    });
  }

  getVector(
    coords: [number, number],
    options?: ShapeOptions & { origin?: [number, number] },
  ): Arrow {
    const [ox, oy] = options?.origin ?? [0, 0];
    return new Arrow(this.c2p(ox, oy), this.c2p(ox + coords[0], oy + coords[1]), {
      color: YELLOW,
      ...options,
    });
  }
}

/**
 * Full 2D grid plane ideal for linear transformations (`ApplyMatrix`).
 */
export class NumberPlane extends Axes {
  gridLines: VGroup;

  constructor(options: AxesOptions & {
    gridColor?: ManimColor;
    fadedGridColor?: ManimColor;
  } = {}) {
    super({
      xRange: options.xRange ?? [-6, 6, 1],
      yRange: options.yRange ?? [-4, 4, 1],
      xLength: options.xLength ?? 12,
      yLength: options.yLength ?? 8,
      includeNumbers: options.includeNumbers ?? false,
      includeTicks: options.includeTicks ?? false,
      includeTips: options.includeTips ?? false,
      axisColor: options.axisColor ?? WHITE,
    });

    const gridColor = options.gridColor ?? BLUE_D;
    const fadedColor = options.fadedGridColor ?? GREY_D;
    this.gridLines = new VGroup();

    const [xMin, xMax, xStep] = this.xRange;
    const [yMin, yMax, yStep] = this.yRange;

    for (let x = xMin; x <= xMax + 1e-6; x += xStep) {
      if (Math.abs(x) < 1e-6) continue;
      this.gridLines.add(
        new Line(this.c2p(x, yMin), this.c2p(x, yMax), {
          strokeColor: gridColor,
          strokeWidth: 1.2,
          strokeOpacity: 0.55,
        }),
      );
      if (x + xStep / 2 <= xMax) {
        this.gridLines.add(
          new Line(
            this.c2p(x + xStep / 2, yMin),
            this.c2p(x + xStep / 2, yMax),
            {
              strokeColor: fadedColor,
              strokeWidth: 0.7,
              strokeOpacity: 0.35,
            },
          ),
        );
      }
    }

    for (let y = yMin; y <= yMax + 1e-6; y += yStep) {
      if (Math.abs(y) < 1e-6) continue;
      this.gridLines.add(
        new Line(this.c2p(xMin, y), this.c2p(xMax, y), {
          strokeColor: gridColor,
          strokeWidth: 1.2,
          strokeOpacity: 0.55,
        }),
      );
      if (y + yStep / 2 <= yMax) {
        this.gridLines.add(
          new Line(
            this.c2p(xMin, y + yStep / 2),
            this.c2p(xMax, y + yStep / 2),
            {
              strokeColor: fadedColor,
              strokeWidth: 0.7,
              strokeOpacity: 0.35,
            },
          ),
        );
      }
    }

    // Place grid behind axes
    this.submobjects.unshift(this.gridLines);
  }
}

/**
 * Bracketed Matrix mobject rendered via KaTeX `bmatrix`.
 */
export class Matrix extends MathTex {
  constructor(
    entries: (number | string)[][],
    options: {
      color?: ManimColor;
      scale?: number;
      position?: Vec3;
      brackets?: "bmatrix" | "pmatrix" | "vmatrix";
    } = {},
  ) {
    const env = options.brackets ?? "bmatrix";
    const body = entries.map((row) => row.join(" & ")).join(" \\\\ ");
    super(`\\begin{${env}}${body}\\end{${env}}`, options);
  }
}
