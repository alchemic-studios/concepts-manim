import katex from "katex";
import type { Camera } from "../core/camera";
import {
  ORIGIN,
  WHITE,
  type ManimColor,
  type Vec3,
} from "../core/constants";
import { add, cloneVec3, lerp, lerpVec3 } from "../core/math";
import { Mobject, type Renderable } from "../core/mobject";

/**
 * Crisp SVG text mobject (ported from `manimlib.mobject.svg.text_mobject.Text`).
 */
export class Text extends Mobject {
  content: string;
  position: Vec3;
  fontSize: number;
  fontFamily: string;
  fontWeight: string | number;
  textAnchor: "start" | "middle" | "end";

  constructor(
    content: string,
    options: {
      color?: ManimColor;
      fontSize?: number;
      fontFamily?: string;
      fontWeight?: string | number;
      position?: Vec3;
      textAnchor?: "start" | "middle" | "end";
      opacity?: number;
    } = {},
  ) {
    super({
      strokeColor: options.color ?? WHITE,
      fillColor: options.color ?? WHITE,
      opacity: options.opacity ?? 1,
    });
    this.content = content;
    this.position = options.position ? cloneVec3(options.position) : [...ORIGIN];
    this.fontSize = options.fontSize ?? 28;
    this.fontFamily =
      options.fontFamily ??
      "var(--font-geist-sans, system-ui, -apple-system, sans-serif)";
    this.fontWeight = options.fontWeight ?? 500;
    this.textAnchor = options.textAnchor ?? "middle";
  }

  override getAllPoints(): Vec3[] {
    const approxW = Math.max(0.4, (this.content.length * this.fontSize * 0.55) / 67);
    const approxH = Math.max(0.3, (this.fontSize * 1.2) / 67);
    const [x, y, z] = this.position;
    return [
      [x - approxW / 2, y - approxH / 2, z],
      [x + approxW / 2, y + approxH / 2, z],
    ];
  }

  override applyPointsFunction(fn: (p: Vec3) => Vec3): this {
    this.position = fn(this.position);
    return super.applyPointsFunction(fn);
  }

  override copy(): this {
    const c = super.copy();
    c.position = cloneVec3(this.position);
    return c;
  }

  override interpolate(start: Mobject, target: Mobject, alpha: number): void {
    super.interpolate(start, target, alpha);
    if (start instanceof Text && target instanceof Text) {
      this.position = lerpVec3(start.position, target.position, alpha);
      this.fontSize = lerp(start.fontSize, target.fontSize, alpha);
      this.content = alpha < 0.5 ? start.content : target.content;
    }
  }

  override toRenderables(camera: Camera): Renderable[] {
    if (this.style.opacity <= 0.001) return [];
    const proj = camera.project(this.position);
    return [
      {
        kind: "text",
        id: this.id,
        x: proj.x,
        y: proj.y,
        text: this.content,
        fontSize: this.fontSize * camera.zoom * proj.scale,
        fontFamily: this.fontFamily,
        fontWeight: this.fontWeight,
        color: this.style.fillColor,
        opacity: this.style.opacity * this.trimEnd,
        textAnchor: this.textAnchor,
        depth: proj.depth,
        zIndex: this.style.zIndex,
      },
    ];
  }
}

/**
 * KaTeX-powered mathematical LaTeX mobject (ported from `manimlib.mobject.svg.tex_mobject.Tex`).
 * Supports `setColorByTex(substring, color)` for 3Blue1Brown-style color-coded equations!
 */
export class MathTex extends Mobject {
  latex: string;
  position: Vec3;
  texScale: number;
  colorMap: Record<string, ManimColor>;

  constructor(
    latex: string,
    options: {
      color?: ManimColor;
      scale?: number;
      position?: Vec3;
      texToColorMap?: Record<string, ManimColor>;
      opacity?: number;
    } = {},
  ) {
    super({
      strokeColor: options.color ?? WHITE,
      fillColor: options.color ?? WHITE,
      opacity: options.opacity ?? 1,
    });
    this.latex = latex;
    this.position = options.position ? cloneVec3(options.position) : [...ORIGIN];
    this.texScale = options.scale ?? 1.0;
    this.colorMap = { ...(options.texToColorMap ?? {}) };
  }

  setColorByTex(substring: string, color: ManimColor): this {
    this.colorMap[substring] = color;
    return this;
  }

  private renderHtml(): string {
    let source = this.latex;
    for (const [token, color] of Object.entries(this.colorMap)) {
      if (!token) continue;
      // Wrap matched tokens with KaTeX \textcolor
      source = source.split(token).join(`\\textcolor{${color}}{${token}}`);
    }
    try {
      return katex.renderToString(source, {
        throwOnError: false,
        displayMode: true,
        trust: true,
        strict: false,
      });
    } catch {
      return `<span>${this.latex}</span>`;
    }
  }

  override getAllPoints(): Vec3[] {
    const cleanLen = Math.max(2, this.latex.replace(/\\[a-zA-Z]+/g, "x").length);
    const approxW = Math.min(10, cleanLen * 0.24 * this.texScale);
    const approxH = 0.75 * this.texScale;
    const [x, y, z] = this.position;
    return [
      [x - approxW / 2, y - approxH / 2, z],
      [x + approxW / 2, y + approxH / 2, z],
    ];
  }

  override applyPointsFunction(fn: (p: Vec3) => Vec3): this {
    this.position = fn(this.position);
    return super.applyPointsFunction(fn);
  }

  override scale(factor: number, aboutPoint?: Vec3): this {
    this.texScale *= factor;
    return super.scale(factor, aboutPoint);
  }

  override copy(): this {
    const c = super.copy();
    c.position = cloneVec3(this.position);
    c.colorMap = { ...this.colorMap };
    return c;
  }

  override interpolate(start: Mobject, target: Mobject, alpha: number): void {
    super.interpolate(start, target, alpha);
    if (start instanceof MathTex && target instanceof MathTex) {
      this.position = lerpVec3(start.position, target.position, alpha);
      this.texScale = lerp(start.texScale, target.texScale, alpha);
      if (alpha < 0.5) {
        this.latex = start.latex;
        this.colorMap = { ...start.colorMap };
      } else {
        this.latex = target.latex;
        this.colorMap = { ...target.colorMap };
      }
    }
  }

  override toRenderables(camera: Camera): Renderable[] {
    if (this.style.opacity <= 0.001) return [];
    const proj = camera.project(this.position);
    const visibleOpacity = this.style.opacity * this.trimEnd;
    if (visibleOpacity <= 0.001) return [];

    return [
      {
        kind: "tex",
        id: this.id,
        x: proj.x,
        y: proj.y,
        latex: this.latex,
        html: this.renderHtml(),
        scale: this.texScale * camera.zoom * proj.scale,
        color: this.style.fillColor,
        opacity: visibleOpacity,
        depth: proj.depth,
        zIndex: this.style.zIndex,
      },
    ];
  }
}

export const Tex = MathTex;
