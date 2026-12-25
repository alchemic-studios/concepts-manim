import {
  FRAME_HEIGHT,
  FRAME_WIDTH,
  type Vec2,
  type Vec3,
} from "./constants";
import { sub } from "./math";

export interface CameraState {
  /** Elevation angle from +Z axis in radians (0 = top-down 2D view, ~1.1 = isometric 3D) */
  phi: number;
  /** Azimuth angle in XY plane in radians (-PI/2 = standard 2D front view) */
  theta: number;
  /** Roll angle around view axis in radians */
  gamma: number;
  /** Camera target center in world space */
  center: Vec3;
  /** Zoom factor (1.0 = standard Manim 14.22 x 8 frame) */
  zoom: number;
  /** Perspective focal distance (Infinity = pure orthographic 2D) */
  focalDistance: number;
  /** Whether 3D perspective & orbit interactions are enabled */
  is3D: boolean;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  depth: number;
  scale: number;
}

/**
 * Lightweight 2D/3D camera matching ManimGL's coordinate space and ThreeDScene orientation.
 * Maps world coordinates into SVG viewport coordinates (0..viewWidth, 0..viewHeight).
 */
export class Camera {
  phi: number;
  theta: number;
  gamma: number;
  center: Vec3;
  zoom: number;
  focalDistance: number;
  is3D: boolean;
  frameWidth: number;
  frameHeight: number;
  viewWidth: number;
  viewHeight: number;

  constructor(options: Partial<CameraState> & {
    viewWidth?: number;
    viewHeight?: number;
  } = {}) {
    this.is3D = options.is3D ?? false;
    this.phi = options.phi ?? (this.is3D ? 1.15 : 0);
    this.theta = options.theta ?? (this.is3D ? -Math.PI / 4 : -Math.PI / 2);
    this.gamma = options.gamma ?? 0;
    this.center = options.center ? [...options.center] : [0, 0, 0];
    this.zoom = options.zoom ?? 1;
    this.focalDistance = options.focalDistance ?? (this.is3D ? 16 : Infinity);
    this.viewWidth = options.viewWidth ?? 960;
    this.viewHeight = options.viewHeight ?? 540;
    this.frameHeight = FRAME_HEIGHT;
    this.frameWidth = (this.viewWidth / this.viewHeight) * FRAME_HEIGHT || FRAME_WIDTH;
  }

  clone(): Camera {
    return new Camera({
      phi: this.phi,
      theta: this.theta,
      gamma: this.gamma,
      center: [...this.center],
      zoom: this.zoom,
      focalDistance: this.focalDistance,
      is3D: this.is3D,
      viewWidth: this.viewWidth,
      viewHeight: this.viewHeight,
    });
  }

  /**
   * Transform a world-space 3D point into camera space (x right, y up, z toward viewer).
   */
  worldToCamera(point: Vec3): Vec3 {
    const p = sub(point, this.center);
    if (!this.is3D && this.phi === 0 && this.gamma === 0) {
      return p;
    }

    // Rotate by -(theta + PI/2) around Z so theta = -PI/2 aligns +X right, +Y up
    const az = -(this.theta + Math.PI / 2);
    const cosAz = Math.cos(az);
    const sinAz = Math.sin(az);
    const x1 = p[0] * cosAz - p[1] * sinAz;
    const y1 = p[0] * sinAz + p[1] * cosAz;
    const z1 = p[2];

    // Tilt by -phi around X
    const cosPhi = Math.cos(-this.phi);
    const sinPhi = Math.sin(-this.phi);
    const x2 = x1;
    const y2 = y1 * cosPhi - z1 * sinPhi;
    const z2 = y1 * sinPhi + z1 * cosPhi;

    // Roll by gamma around Z
    if (this.gamma !== 0) {
      const cosG = Math.cos(this.gamma);
      const sinG = Math.sin(this.gamma);
      return [x2 * cosG - y2 * sinG, x2 * sinG + y2 * cosG, z2];
    }

    return [x2, y2, z2];
  }

  /**
   * Project a 3D world point to 2D SVG pixel coordinates + depth for painter's algorithm.
   */
  project(point: Vec3): ProjectedPoint {
    const [cx, cy, cz] = this.worldToCamera(point);
    const ppu = (this.viewHeight / this.frameHeight) * this.zoom;

    let perspScale = 1;
    if (Number.isFinite(this.focalDistance)) {
      const denom = Math.max(0.5, this.focalDistance - cz);
      perspScale = this.focalDistance / denom;
    }

    const sx = this.viewWidth / 2 + cx * ppu * perspScale;
    const sy = this.viewHeight / 2 - cy * ppu * perspScale;

    return {
      x: sx,
      y: sy,
      depth: cz,
      scale: perspScale,
    };
  }

  /**
   * Convert a scalar world length to SVG pixels at the origin plane.
   */
  worldToPixels(units: number): number {
    return units * (this.viewHeight / this.frameHeight) * this.zoom;
  }

  /**
   * Project a 2D point directly to [x, y] SVG coordinates.
   */
  project2D(point: Vec3): Vec2 {
    const p = this.project(point);
    return [p.x, p.y];
  }
}
