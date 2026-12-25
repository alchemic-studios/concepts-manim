import type { ManimColor, Mat3, Vec3 } from "./constants";

export function vec3(x = 0, y = 0, z = 0): Vec3 {
  return [x, y, z];
}

export function cloneVec3(v: Vec3): Vec3 {
  return [v[0], v[1], v[2]];
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function scaleVec(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function norm(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

export function normalize(v: Vec3): Vec3 {
  const n = norm(v);
  if (n < 1e-9) return [0, 0, 0];
  return [v[0] / n, v[1] / n, v[2] / n];
}

export function distance(a: Vec3, b: Vec3): number {
  return norm(sub(a, b));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/**
 * Rodrigues' rotation formula: rotate `v` around unit `axis` by `angle` radians.
 */
export function rotateVec3(v: Vec3, angle: number, axis: Vec3 = [0, 0, 1]): Vec3 {
  const k = normalize(axis);
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const kCrossV = cross(k, v);
  const kDotV = dot(k, v);
  return [
    v[0] * cosA + kCrossV[0] * sinA + k[0] * kDotV * (1 - cosA),
    v[1] * cosA + kCrossV[1] * sinA + k[1] * kDotV * (1 - cosA),
    v[2] * cosA + kCrossV[2] * sinA + k[2] * kDotV * (1 - cosA),
  ];
}

export function applyMat3(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ];
}

export function applyMat2ToVec3(
  m: [[number, number], [number, number]],
  v: Vec3,
): Vec3 {
  return [
    m[0][0] * v[0] + m[0][1] * v[1],
    m[1][0] * v[0] + m[1][1] * v[1],
    v[2],
  ];
}

/**
 * Evaluate a 1D Bernstein / Bezier curve for scalar control points at parameter t in [0, 1].
 * Matches `manimlib.utils.bezier.bezier`.
 */
export function bezierScalar(points: number[], t: number): number {
  let curr = points.slice();
  while (curr.length > 1) {
    const next: number[] = [];
    for (let i = 0; i < curr.length - 1; i++) {
      next.push(lerp(curr[i], curr[i + 1], t));
    }
    curr = next;
  }
  return curr[0] ?? 0;
}

/**
 * Evaluate a cubic Bezier curve in 3D at parameter t in [0, 1].
 */
export function cubicBezier(
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  t: number,
): Vec3 {
  const s = 1 - t;
  const s2 = s * s;
  const s3 = s2 * s;
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    s3 * p0[0] + 3 * s2 * t * p1[0] + 3 * s * t2 * p2[0] + t3 * p3[0],
    s3 * p0[1] + 3 * s2 * t * p1[1] + 3 * s * t2 * p2[1] + t3 * p3[1],
    s3 * p0[2] + 3 * s2 * t * p1[2] + 3 * s * t2 * p2[2] + t3 * p3[2],
  ];
}

/**
 * Subdivide a cubic Bezier curve into the sub-segment [a, b] via de Casteljau.
 */
export function partialCubicBezier(
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  a: number,
  b: number,
): [Vec3, Vec3, Vec3, Vec3] {
  const split = (
    c0: Vec3,
    c1: Vec3,
    c2: Vec3,
    c3: Vec3,
    t: number,
  ): [[Vec3, Vec3, Vec3, Vec3], [Vec3, Vec3, Vec3, Vec3]] => {
    const q0 = lerpVec3(c0, c1, t);
    const q1 = lerpVec3(c1, c2, t);
    const q2 = lerpVec3(c2, c3, t);
    const r0 = lerpVec3(q0, q1, t);
    const r1 = lerpVec3(q1, q2, t);
    const s = lerpVec3(r0, r1, t);
    return [
      [c0, q0, r0, s],
      [s, r1, q2, c3],
    ];
  };

  if (a <= 0 && b >= 1) return [p0, p1, p2, p3];
  const [, right] = split(p0, p1, p2, p3, clamp(a, 0, 1));
  const denom = 1 - clamp(a, 0, 1);
  if (denom < 1e-9) return [right[0], right[0], right[0], right[0]];
  const mappedB = clamp((b - a) / denom, 0, 1);
  const [segment] = split(right[0], right[1], right[2], right[3], mappedB);
  return segment;
}

/**
 * Parse a hex color (#RGB or #RRGGBB) to [r, g, b] in 0..255.
 * Returns null for CSS variables or non-hex colors.
 */
export function hexToRgb(color: string): [number, number, number] | null {
  const trimmed = color.trim();
  if (!trimmed.startsWith("#")) return null;
  const hex = trimmed.slice(1);
  if (hex.length === 3) {
    return [
      parseInt(hex[0] + hex[0], 16),
      parseInt(hex[1] + hex[1], 16),
      parseInt(hex[2] + hex[2], 16),
    ];
  }
  if (hex.length === 6) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  return null;
}

export function rgbToHex(r: number, g: number, b: number): ManimColor {
  const toHex = (n: number) =>
    clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function interpolateColor(
  c1: ManimColor,
  c2: ManimColor,
  t: number,
): ManimColor {
  const rgb1 = hexToRgb(c1);
  const rgb2 = hexToRgb(c2);
  if (!rgb1 || !rgb2) return t < 0.5 ? c1 : c2;
  return rgbToHex(
    lerp(rgb1[0], rgb2[0], t),
    lerp(rgb1[1], rgb2[1], t),
    lerp(rgb1[2], rgb2[2], t),
  );
}

/**
 * Sample a color from a multi-stop gradient palette at t in [0, 1].
 */
export function sampleColormap(colors: ManimColor[], t: number): ManimColor {
  if (colors.length === 0) return "#FFFFFF";
  if (colors.length === 1) return colors[0];
  const clamped = clamp(t, 0, 1);
  const scaled = clamped * (colors.length - 1);
  const idx = Math.min(Math.floor(scaled), colors.length - 2);
  const localT = scaled - idx;
  return interpolateColor(colors[idx], colors[idx + 1], localT);
}

export function computeBoundingBox(points: Vec3[]): {
  min: Vec3;
  max: Vec3;
  center: Vec3;
  width: number;
  height: number;
  depth: number;
} {
  if (points.length === 0) {
    return {
      min: [0, 0, 0],
      max: [0, 0, 0],
      center: [0, 0, 0],
      width: 0,
      height: 0,
      depth: 0,
    };
  }
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity;
  let maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity;
  for (const [x, y, z] of points) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }
  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
    center: [(minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2],
    width: maxX - minX,
    height: maxY - minY,
    depth: maxZ - minZ,
  };
}
