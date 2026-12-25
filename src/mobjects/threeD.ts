import {
  BLUE,
  BLUE_D,
  COLORMAP_3B1B,
  GREEN,
  GREY_B,
  ORIGIN,
  RED,
  TAU,
  WHITE,
  YELLOW,
  type ManimColor,
  type Vec3,
} from "../core/constants";
import { add, lerp, sampleColormap } from "../core/math";
import { VGroup } from "../core/mobject";
import { Arrow, Dot, Line, Polygon, type ShapeOptions } from "./geometry";
import { Text } from "./text";

export class Line3D extends Line {
  constructor(start: Vec3, end: Vec3, options: ShapeOptions = {}) {
    super(start, end, { strokeWidth: 2.5, ...options });
  }
}

export class Arrow3D extends Arrow {
  constructor(start: Vec3, end: Vec3, options: ShapeOptions = {}) {
    super(start, end, { strokeWidth: 2.5, tipLength: 0.25, tipWidth: 0.16, ...options });
  }
}

export class Dot3D extends Dot {
  constructor(point: Vec3 = ORIGIN, options: ShapeOptions & { radius?: number } = {}) {
    super({ point, radius: options.radius ?? 0.1, color: options.color ?? YELLOW, ...options });
  }
}

/**
 * 3D Cartesian axes (X = Red, Y = Green, Z = Blue, matching robotics/3b1b conventions).
 */
export class ThreeDAxes extends VGroup {
  xRange: [number, number, number];
  yRange: [number, number, number];
  zRange: [number, number, number];

  constructor(options: {
    xRange?: [number, number, number];
    yRange?: [number, number, number];
    zRange?: [number, number, number];
    includeLabels?: boolean;
  } = {}) {
    super();
    this.xRange = options.xRange ?? [-3, 3, 1];
    this.yRange = options.yRange ?? [-3, 3, 1];
    this.zRange = options.zRange ?? [-2, 2, 1];

    this.add(
      new Line3D([this.xRange[0], 0, 0], [this.xRange[1], 0, 0], { color: RED, strokeWidth: 2.2 }),
      new Line3D([0, this.yRange[0], 0], [0, this.yRange[1], 0], { color: GREEN, strokeWidth: 2.2 }),
      new Line3D([0, 0, this.zRange[0]], [0, 0, this.zRange[1]], { color: BLUE, strokeWidth: 2.2 }),
    );

    // Subtle XY ground grid
    for (let x = this.xRange[0]; x <= this.xRange[1]; x += this.xRange[2]) {
      if (x === 0) continue;
      this.add(
        new Line3D([x, this.yRange[0], 0], [x, this.yRange[1], 0], {
          strokeColor: GREY_B,
          strokeWidth: 0.7,
          strokeOpacity: 0.25,
        }),
      );
    }
    for (let y = this.yRange[0]; y <= this.yRange[1]; y += this.yRange[2]) {
      if (y === 0) continue;
      this.add(
        new Line3D([this.xRange[0], y, 0], [this.xRange[1], y, 0], {
          strokeColor: GREY_B,
          strokeWidth: 0.7,
          strokeOpacity: 0.25,
        }),
      );
    }

    if (options.includeLabels ?? true) {
      this.add(
        new Text("x", { position: [this.xRange[1] + 0.35, 0, 0], color: RED, fontSize: 16 }),
        new Text("y", { position: [0, this.yRange[1] + 0.35, 0], color: GREEN, fontSize: 16 }),
        new Text("z", { position: [0, 0, this.zRange[1] + 0.35], color: BLUE, fontSize: 16 }),
      );
    }
  }

  c2p(x: number, y: number, z: number): Vec3 {
    return [x, y, z];
  }
}

/**
 * 3D Parametric Surface (depth-sorted quad patches with 3b1b colormap shading).
 */
export class Surface extends VGroup {
  constructor(
    fn: (u: number, v: number) => Vec3,
    options: {
      uRange?: [number, number];
      vRange?: [number, number];
      resolution?: [number, number];
      colormap?: ManimColor[];
      fillOpacity?: number;
      strokeColor?: ManimColor;
      strokeWidth?: number;
      strokeOpacity?: number;
    } = {},
  ) {
    super();
    const [uMin, uMax] = options.uRange ?? [-2.5, 2.5];
    const [vMin, vMax] = options.vRange ?? [-2.5, 2.5];
    const [nu, nv] = options.resolution ?? [18, 18];
    const colormap = options.colormap ?? COLORMAP_3B1B;
    const fillOpacity = options.fillOpacity ?? 0.72;

    const grid: Vec3[][] = [];
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let i = 0; i <= nu; i++) {
      const row: Vec3[] = [];
      const u = lerp(uMin, uMax, i / nu);
      for (let j = 0; j <= nv; j++) {
        const v = lerp(vMin, vMax, j / nv);
        const p = fn(u, v);
        row.push(p);
        if (p[2] < minZ) minZ = p[2];
        if (p[2] > maxZ) maxZ = p[2];
      }
      grid.push(row);
    }

    const zSpan = Math.max(1e-5, maxZ - minZ);
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const p00 = grid[i][j];
        const p10 = grid[i + 1][j];
        const p11 = grid[i + 1][j + 1];
        const p01 = grid[i][j + 1];
        const avgZ = (p00[2] + p10[2] + p11[2] + p01[2]) * 0.25;
        const color = sampleColormap(colormap, (avgZ - minZ) / zSpan);
        this.add(
          new Polygon([p00, p10, p11, p01], {
            fillColor: color,
            fillOpacity,
            strokeColor: options.strokeColor ?? WHITE,
            strokeWidth: options.strokeWidth ?? 0.6,
            strokeOpacity: options.strokeOpacity ?? 0.35,
          }),
        );
      }
    }
  }
}

export class Prism extends VGroup {
  constructor(options: ShapeOptions & {
    dimensions?: Vec3;
    center?: Vec3;
  } = {}) {
    super();
    const [dx, dy, dz] = options.dimensions ?? [2, 2, 2];
    const c = options.center ?? ORIGIN;
    const hx = dx / 2;
    const hy = dy / 2;
    const hz = dz / 2;

    const v = (x: number, y: number, z: number): Vec3 => add(c, [x, y, z]);
    const faces: Vec3[][] = [
      [v(-hx, -hy, hz), v(hx, -hy, hz), v(hx, hy, hz), v(-hx, hy, hz)], // top
      [v(-hx, -hy, -hz), v(hx, -hy, -hz), v(hx, hy, -hz), v(-hx, hy, -hz)], // bottom
      [v(-hx, -hy, -hz), v(hx, -hy, -hz), v(hx, -hy, hz), v(-hx, -hy, hz)], // front
      [v(-hx, hy, -hz), v(hx, hy, -hz), v(hx, hy, hz), v(-hx, hy, hz)], // back
      [v(-hx, -hy, -hz), v(-hx, hy, -hz), v(-hx, hy, hz), v(-hx, -hy, hz)], // left
      [v(hx, -hy, -hz), v(hx, hy, -hz), v(hx, hy, hz), v(hx, -hy, hz)], // right
    ];

    for (const face of faces) {
      this.add(
        new Polygon(face, {
          fillColor: options.fillColor ?? options.color ?? BLUE_D,
          fillOpacity: options.fillOpacity ?? 0.55,
          strokeColor: options.strokeColor ?? WHITE,
          strokeWidth: options.strokeWidth ?? 1.4,
          strokeOpacity: options.strokeOpacity ?? 0.85,
        }),
      );
    }
  }
}

export class Cube extends Prism {
  constructor(options: ShapeOptions & { sideLength?: number; center?: Vec3 } = {}) {
    const s = options.sideLength ?? 2;
    super({ ...options, dimensions: [s, s, s] });
  }
}

export class Sphere extends Surface {
  constructor(options: {
    radius?: number;
    center?: Vec3;
    resolution?: [number, number];
    colormap?: ManimColor[];
    fillOpacity?: number;
  } = {}) {
    const r = options.radius ?? 1.4;
    const [cx, cy, cz] = options.center ?? ORIGIN;
    super(
      (u, v) => [
        cx + r * Math.sin(v) * Math.cos(u),
        cy + r * Math.sin(v) * Math.sin(u),
        cz + r * Math.cos(v),
      ],
      {
        uRange: [0, TAU],
        vRange: [0, Math.PI],
        resolution: options.resolution ?? [16, 12],
        colormap: options.colormap ?? [BLUE_D, BLUE, WHITE],
        fillOpacity: options.fillOpacity ?? 0.65,
      },
    );
  }
}
