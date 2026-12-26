import {
  ApplyMatrix,
  Create,
  FadeIn,
  GrowFromCenter,
  Indicate,
  LaggedStart,
  MoveTo,
  ShowPassingFlash,
  Transform,
  UpdateFromAlphaFunc,
} from "../core/animation";
import { linear } from "../core/rateFunctions";
import {
  BLUE,
  DEG,
  GOLD,
  GREEN,
  GREY_B,
  GREY_C,
  GREY_D,
  ORANGE,
  PURPLE,
  RED,
  TEAL,
  WHITE,
  YELLOW,
  type Vec3,
} from "../core/constants";
import { Scene, ThreeDScene } from "../core/scene";
import { Axes, Matrix, NumberPlane } from "../mobjects/coordinate";
import {
  AgentFlowGraph,
  AttentionHeatmap,
  KinematicChain,
  NeuralNetwork,
} from "../mobjects/domains";
import {
  Arrow,
  Circle,
  Dot,
  Line,
  Rectangle,
  RoundedRectangle,
  Square,
} from "../mobjects/geometry";
import { MathTex, Text } from "../mobjects/text";
import { Dot3D, Surface, ThreeDAxes } from "../mobjects/threeD";

export interface ManimParamSpec {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit?: string;
}

export interface ManimPointerTarget {
  /** World-space origin of the interactive pad */
  origin: Vec3;
  /** World-space hit radius around origin */
  radius: number;
  /** Parameter key updated with pointer angle in degrees */
  angleParamKey: string;
  /** Optional parameter key updated with normalized magnitude */
  magnitudeParamKey?: string;
  minMagnitude?: number;
  maxMagnitude?: number;
  /** Short hint displayed in the figure header */
  hint?: string;
}

export interface ManimPresetDefinition {
  id: string;
  title: string;
  caption?: string;
  is3D?: boolean;
  /** Seamless closed-cycle loops can set loopHold: 0 so rotation never pauses/stutters */
  loopHold?: number;
  /** Optional direct canvas drag target (e.g. dragging an embedding vector inside its box) */
  pointerTarget?: ManimPointerTarget;
  params?: ManimParamSpec[];
  build: (params: Record<string, number>) => Scene;
}

export const linearTransformationPreset: ManimPresetDefinition = {
  id: "linear-transformation",
  title: "Linear Transformation of Space",
  caption: "Watch how a 2×2 matrix warps the coordinate grid and basis vectors î and ĵ.",
  params: [
    { key: "a", label: "m₁₁ (î_x)", min: -2, max: 2, step: 0.25, defaultValue: 1.5 },
    { key: "b", label: "m₁₂ (ĵ_x)", min: -2, max: 2, step: 0.25, defaultValue: 0.75 },
    { key: "c", label: "m₂₁ (î_y)", min: -2, max: 2, step: 0.25, defaultValue: 0.25 },
    { key: "d", label: "m₂₂ (ĵ_y)", min: -2, max: 2, step: 0.25, defaultValue: 1.25 },
  ],
  build: (p) => {
    const a = p.a ?? 1.5;
    const b = p.b ?? 0.75;
    const c = p.c ?? 0.25;
    const d = p.d ?? 1.25;
    const scene = new Scene();
    const plane = new NumberPlane({ xRange: [-5, 5, 1], yRange: [-3, 3, 1] });
    const iHat = new Arrow([0, 0, 0], [1, 0, 0], { color: GREEN, strokeWidth: 4 });
    const jHat = new Arrow([0, 0, 0], [0, 1, 0], { color: RED, strokeWidth: 4 });
    const unitSq = new Square({
      sideLength: 1,
      fillColor: YELLOW,
      fillOpacity: 0.22,
      strokeColor: YELLOW,
      strokeWidth: 2,
    }).moveTo([0.5, 0.5, 0]);

    const matTex = new Matrix(
      [
        [a.toFixed(2), b.toFixed(2)],
        [c.toFixed(2), d.toFixed(2)],
      ],
      { position: [-4.8, 2.7, 0], scale: 0.95, color: WHITE },
    );

    const det = a * d - b * c;
    const detTex = new MathTex(`\\det(A) = ${det.toFixed(2)}`, {
      position: [-4.8, 1.35, 0],
      scale: 0.85,
      color: YELLOW,
    });

    scene.step("Basis & Unit Square");
    scene.play(new Create(plane, { runTime: 1.0 }), new FadeIn(matTex, { runTime: 0.8 }));
    scene.play(
      new Create(iHat, { runTime: 0.7 }),
      new Create(jHat, { runTime: 0.7 }),
      new FadeIn(unitSq, { runTime: 0.7 }),
    );
    scene.wait(0.4);

    scene.step("Apply Matrix A");
    const mat: [[number, number], [number, number]] = [
      [a, b],
      [c, d],
    ];
    scene.play(
      new ApplyMatrix(plane, mat, { runTime: 1.8 }),
      new ApplyMatrix(iHat, mat, { runTime: 1.8 }),
      new ApplyMatrix(jHat, mat, { runTime: 1.8 }),
      new ApplyMatrix(unitSq, mat, { runTime: 1.8 }),
      new FadeIn(detTex, { runTime: 1.0 }),
    );
    scene.wait(0.8);
    return scene;
  },
};

export const fourierWavePreset: ManimPresetDefinition = {
  id: "fourier-wave",
  title: "Fourier Series Approximation",
  caption: "Adding odd sine harmonics progressively reconstructs a square wave.",
  params: [
    { key: "harmonics", label: "Harmonics (N)", min: 1, max: 9, step: 1, defaultValue: 5 },
    { key: "freq", label: "Frequency", min: 0.5, max: 2, step: 0.25, defaultValue: 1 },
  ],
  build: (p) => {
    const N = Math.max(1, Math.round(p.harmonics ?? 5));
    const freq = p.freq ?? 1;
    const scene = new Scene();
    const axes = new Axes({
      xRange: [-Math.PI, Math.PI, Math.PI / 2],
      yRange: [-1.8, 1.8, 0.5],
      xLength: 10.5,
      yLength: 4.8,
      includeNumbers: false,
    }).shift([0, -0.4, 0]);

    const fourierSum = (kMax: number) => (x: number) => {
      let sum = 0;
      for (let k = 0; k < kMax; k++) {
        const n = 2 * k + 1;
        sum += (4 / (Math.PI * n)) * Math.sin(n * freq * x);
      }
      return sum;
    };

    const titleTex = new MathTex(
      `f_N(x) = \\sum_{k=0}^{${N - 1}} \\frac{4}{(2k+1)\\pi} \\sin((2k+1)x)`,
      { position: [0, 3.0, 0], scale: 0.85, color: BLUE },
    );

    const wave1 = axes.plot(fourierSum(1), { color: TEAL, strokeWidth: 3 });
    const waveN = axes.plot(fourierSum(N), { color: YELLOW, strokeWidth: 3.2 });

    scene.step("Fundamental Harmonic");
    scene.play(new Create(axes, { runTime: 0.9 }), new FadeIn(titleTex, { runTime: 0.8 }));
    scene.play(new Create(wave1, { runTime: 1.1 }));
    scene.wait(0.4);

    scene.step(`Sum of ${N} Odd Harmonics`);
    scene.play(new Transform(wave1, waveN, { runTime: 1.5 }));
    scene.wait(0.8);
    return scene;
  },
};

export const gradientDescent3DPreset: ManimPresetDefinition = {
  id: "gradient-descent-3d",
  title: "3D Gradient Descent Landscape",
  caption: "Drag to orbit the 3D loss surface. Watch a parameter point descend toward the minimum.",
  is3D: true,
  params: [
    { key: "lr", label: "Learning Rate (η)", min: 0.08, max: 0.45, step: 0.02, defaultValue: 0.22 },
  ],
  build: (p) => {
    const lr = p.lr ?? 0.22;
    const scene = new ThreeDScene();
    scene.setCameraOrientation({ phi: 62 * DEG, theta: -45 * DEG, zoom: 1.05 });

    const axes = new ThreeDAxes({ xRange: [-2.5, 2.5, 1], yRange: [-2.5, 2.5, 1], zRange: [0, 2.5, 1] });
    const loss = (x: number, y: number) => 0.22 * (x * x + 1.4 * y * y) + 0.15 * Math.sin(x * 1.6) * Math.cos(y * 1.4);
    const surface = new Surface((u, v) => [u, v, loss(u, v)], {
      uRange: [-2.2, 2.2],
      vRange: [-2.2, 2.2],
      resolution: [14, 14],
      fillOpacity: 0.68,
    });

    let px = 1.9;
    let py = 1.6;
    const ball = new Dot3D([px, py, loss(px, py) + 0.12], { color: YELLOW, radius: 0.14 });
    ball.setZIndex(10);

    scene.step("Loss Surface");
    scene.play(new Create(axes, { runTime: 0.8 }), new FadeIn(surface, { runTime: 1.0 }));
    scene.play(new FadeIn(ball, { runTime: 0.5 }));

    scene.step("Gradient Steps");
    for (let step = 0; step < 5; step++) {
      const gx = 0.44 * px + 0.24 * Math.cos(px * 1.6) * Math.cos(py * 1.4);
      const gy = 0.616 * py - 0.21 * Math.sin(px * 1.6) * Math.sin(py * 1.4);
      px -= lr * gx;
      py -= lr * gy;
      scene.play(new MoveTo(ball, [px, py, loss(px, py) + 0.12], { runTime: 0.45 }));
    }

    scene.step("Orbit Camera");
    scene.moveCamera({ theta: 25 * DEG, phi: 55 * DEG }, { runTime: 1.8 });
    scene.wait(0.5);
    return scene;
  },
};

/**
 * Q, K, V Linear Projections preset for Attention Is All You Need explainers.
 */
export const qkvProjectionPreset: ManimPresetDefinition = {
  id: "qkv-projection",
  title: "Projecting One Embedding into Q, K, and V",
  caption:
    "Drag the blue vector x inside the left box (or watch it orbit) to see how W_Q, W_K, and W_V map the exact same input into three different subspaces.",
  loopHold: 0,
  pointerTarget: {
    origin: [-4.6, -0.35, 0],
    radius: 1.55,
    angleParamKey: "angle",
    magnitudeParamKey: "mag",
    minMagnitude: 0.3,
    maxMagnitude: 1.15,
    hint: "Drag vector x in box",
  },
  params: [
    {
      key: "angle",
      label: "Embedding Angle",
      min: -180,
      max: 180,
      step: 5,
      defaultValue: 28,
      unit: "°",
    },
    {
      key: "mag",
      label: "Embedding Norm",
      min: 0.3,
      max: 1.15,
      step: 0.05,
      defaultValue: 1.0,
    },
  ],
  build: (p) => {
    const baseTheta = (p.angle ?? 28) * DEG;
    const mag = p.mag ?? 1.0;
    const scene = new Scene();

    // Static Left panel: Input embedding x (added immediately so it NEVER flashes on loop)
    const inOrigin: Vec3 = [-4.6, -0.35, 0];
    const inBox = new RoundedRectangle({
      width: 2.9,
      height: 3.15,
      cornerRadius: 0.2,
      strokeColor: BLUE,
      strokeOpacity: 0.55,
      fillColor: GREY_D,
      fillOpacity: 0.22,
      strokeWidth: 1.6,
    }).moveTo([-4.6, -0.15, 0]);
    const inTitle = new Text('Token x ("cup")', {
      position: [-4.6, 1.85, 0],
      fontSize: 16,
      color: BLUE,
      fontWeight: 600,
    });
    const inGuideCircle = new Circle({
      center: inOrigin,
      radius: 1.05,
      strokeColor: GREY_C,
      strokeOpacity: 0.28,
      strokeWidth: 1.2,
      strokeDasharray: "4 4",
    });
    const inOriginDot = new Dot({
      point: inOrigin,
      radius: 0.05,
      color: GREY_B,
    });

    // Static Right panels: Three projected subspaces
    const roles = [
      {
        name: "Query  q = x W_Q",
        subtitle: '"What am I looking for?"',
        color: PURPLE,
        center: [2.3, 2.1, 0] as Vec3,
        mat: [
          [0.95, -0.45],
          [0.5, 0.85],
        ],
      },
      {
        name: "Key  k = x W_K",
        subtitle: '"What label do I advertise?"',
        color: TEAL,
        center: [2.3, -0.1, 0] as Vec3,
        mat: [
          [0.7, 0.65],
          [-0.65, 0.7],
        ],
      },
      {
        name: "Value  v = x W_V",
        subtitle: '"What payload do I pass on?"',
        color: GREEN,
        center: [2.3, -2.3, 0] as Vec3,
        mat: [
          [1.05, 0.25],
          [-0.2, 0.9],
        ],
      },
    ];

    scene.add(inBox, inTitle, inGuideCircle, inOriginDot);

    const vecOrigins: Vec3[] = [];
    for (const r of roles) {
      const card = new RoundedRectangle({
        width: 5.8,
        height: 1.7,
        cornerRadius: 0.18,
        strokeColor: r.color,
        fillColor: r.color,
        fillOpacity: 0.11,
        strokeWidth: 1.7,
      }).moveTo(r.center);

      const conn = new Arrow(
        [-3.05, -0.15, 0],
        [r.center[0] - 2.95, r.center[1], 0],
        {
          color: r.color,
          strokeWidth: 1.8,
          strokeOpacity: 0.65,
          tipLength: 0.18,
          tipWidth: 0.11,
        },
      );

      const vOrig: Vec3 = [r.center[0] + 1.75, r.center[1], 0];
      vecOrigins.push(vOrig);

      const subCircle = new Circle({
        center: vOrig,
        radius: 0.65,
        strokeColor: r.color,
        strokeOpacity: 0.22,
        strokeWidth: 1,
      });

      const title = new Text(r.name, {
        position: [r.center[0] - 2.6, r.center[1] + 0.26, 0],
        fontSize: 15,
        color: r.color,
        fontWeight: 600,
        textAnchor: "start",
      });
      const sub = new Text(r.subtitle, {
        position: [r.center[0] - 2.6, r.center[1] - 0.28, 0],
        fontSize: 13,
        color: GREY_B,
        textAnchor: "start",
      });

      scene.add(card, conn, subCircle, title, sub);
    }

    // Dynamic vector group (updated seamlessly from 0 -> 2π over 9 seconds with linear rateFunc)
    const buildVectorsAtAngle = (theta: number) => {
      const xVec: Vec3 = [
        1.05 * mag * Math.cos(theta),
        1.05 * mag * Math.sin(theta),
        0,
      ];
      const xTip: Vec3 = [inOrigin[0] + xVec[0], inOrigin[1] + xVec[1], 0];
      const xArrow = new Arrow(inOrigin, xTip, {
        color: BLUE,
        strokeWidth: 4,
        tipLength: 0.22,
        tipWidth: 0.14,
      });
      const xHandle = new Dot({
        point: xTip,
        radius: 0.1,
        color: WHITE,
        strokeColor: BLUE,
        strokeWidth: 2.5,
      });

      const pArrows = roles.map((r, idx) => {
        const vOrig = vecOrigins[idx];
        const px = (r.mat[0][0] * xVec[0] + r.mat[0][1] * xVec[1]) * 0.6;
        const py = (r.mat[1][0] * xVec[0] + r.mat[1][1] * xVec[1]) * 0.6;
        return new Arrow(vOrig, [vOrig[0] + px, vOrig[1] + py, 0], {
          color: r.color,
          strokeWidth: 3.6,
          tipLength: 0.2,
          tipWidth: 0.13,
        });
      });

      return { xArrow, xHandle, pArrows };
    };

    const liveVectors = buildVectorsAtAngle(baseTheta);
    scene.add(
      liveVectors.xArrow,
      liveVectors.xHandle,
      ...liveVectors.pArrows,
    );

    scene.step("Continuous Subspace Projection");
    scene.play(
      new UpdateFromAlphaFunc(
        liveVectors.xArrow,
        (_mob, alpha) => {
          const theta = baseTheta + alpha * Math.PI * 2;
          const next = buildVectorsAtAngle(theta);
          liveVectors.xArrow.interpolate(next.xArrow, next.xArrow, 1);
          liveVectors.xHandle.interpolate(next.xHandle, next.xHandle, 1);
          for (let i = 0; i < liveVectors.pArrows.length; i++) {
            liveVectors.pArrows[i].interpolate(next.pArrows[i], next.pArrows[i], 1);
          }
        },
        { runTime: 9.0, rateFunc: linear },
      ),
    );

    return scene;
  },
};

/**
 * Scaled Dot-Product & Why √d_k Matters preset.
 */
export const scaledDotProductPreset: ManimPresetDefinition = {
  id: "scaled-dot-product",
  title: "Why Divide by √d_k? Softmax Saturation",
  caption:
    "Click between Stage 2 (Unscaled) and Stage 3 (Scaled by 1/√d_k), and drag Head Dim (d_k) to see unscaled logits blow up while scaled weights stay balanced.",
  params: [
    { key: "dk", label: "Head Dim (d_k)", min: 4, max: 512, step: 12, defaultValue: 64 },
  ],
  build: (p) => {
    const dk = Math.max(1, p.dk ?? 64);
    const scene = new Scene();

    const cosines = [0.82, 0.55, 0.18, -0.25];
    const keyLabels = ['k₁ ("cup")', 'k₂ ("robot")', 'k₃ ("heavy")', 'k₄ ("The")'];
    const rawDots = cosines.map((c) => c * Math.sqrt(dk));

    const computeSoftmax = (scaled: boolean) => {
      const factor = scaled ? 1 / Math.sqrt(dk) : 1;
      const logits = rawDots.map((d) => d * factor);
      const maxL = Math.max(...logits);
      const exps = logits.map((l) => Math.exp(l - maxL));
      const sumExp = exps.reduce((a, b) => a + b, 0);
      return { logits, probs: exps.map((e) => e / sumExp) };
    };

    const unscaledData = computeSoftmax(false);
    const scaledData = computeSoftmax(true);

    const unscaledEq = new MathTex(
      `\\text{Unscaled } (d_k=${dk}): \\; q \\cdot k_j \\;\\longrightarrow\\; \\text{saturated softmax}`,
      { position: [0, 3.1, 0], scale: 0.78, color: ORANGE },
    );
    const scaledEq = new MathTex(
      `\\text{Scaled } (d_k=${dk}): \\; \\frac{q \\cdot k_j}{\\sqrt{${dk}}} \\;\\longrightarrow\\; \\text{healthy softmax}`,
      { position: [0, 3.1, 0], scale: 0.78, color: TEAL },
    );

    const origin: Vec3 = [-4.1, -0.6, 0];
    const circle = new Circle({
      center: origin,
      radius: 1.75,
      strokeColor: GREY_D,
      strokeWidth: 1.5,
    });
    const qAngle = 40 * DEG;
    const qArrow = new Arrow(
      origin,
      [origin[0] + 1.75 * Math.cos(qAngle), origin[1] + 1.75 * Math.sin(qAngle), 0],
      { color: YELLOW, strokeWidth: 4 },
    );
    const qLabel = new Text('Query q ("it")', {
      position: [origin[0] + 1.45, origin[1] + 1.65, 0],
      fontSize: 14,
      color: YELLOW,
      fontWeight: 600,
    });

    const kAngles = [32 * DEG, 72 * DEG, 110 * DEG, 165 * DEG];
    const kColors = [TEAL, BLUE, PURPLE, GREY_B];
    const kArrows = kAngles.map(
      (ang, idx) =>
        new Arrow(
          origin,
          [origin[0] + 1.5 * Math.cos(ang), origin[1] + 1.5 * Math.sin(ang), 0],
          { color: kColors[idx], strokeWidth: 2.6, tipLength: 0.2, tipWidth: 0.12 },
        ),
    );

    const chartLeft = -0.35;
    const barMaxW = 3.1;
    const buildBars = (data: { logits: number[]; probs: number[] }, isScaled: boolean) => {
      const bars: Rectangle[] = [];
      const pctTexts: Text[] = [];
      const keyTexts: Text[] = [];
      for (let i = 0; i < data.probs.length; i++) {
        const y = 1.35 - i * 1.05;
        const prob = data.probs[i];
        const w = Math.max(0.06, prob * barMaxW);
        const barColor = !isScaled && prob > 0.85 ? ORANGE : kColors[i];
        bars.push(
          new Rectangle({
            width: w,
            height: 0.52,
            fillColor: barColor,
            fillOpacity: 0.84,
            strokeColor: barColor,
            strokeWidth: 1.5,
          }).moveTo([chartLeft + 1.3 + w / 2, y, 0]),
        );
        keyTexts.push(
          new Text(keyLabels[i], {
            position: [chartLeft + 1.1, y, 0],
            fontSize: 14,
            color: WHITE,
            textAnchor: "end",
          }),
        );
        pctTexts.push(
          new Text(
            `${(prob * 100).toFixed(1)}%  (logit ${data.logits[i].toFixed(2)})`,
            {
              position: [chartLeft + 1.45 + w, y, 0],
              fontSize: 13,
              color: !isScaled && prob > 0.85 ? ORANGE : GREY_B,
              textAnchor: "start",
            },
          ),
        );
      }
      return { bars, keyTexts, pctTexts };
    };

    const startChart = buildBars(unscaledData, false);
    const endChart = buildBars(scaledData, true);

    const baseLine = new Line(
      [chartLeft + 1.3, -2.3, 0],
      [chartLeft + 1.3, 1.9, 0],
      { color: GREY_C, strokeWidth: 1.5 },
    );

    scene.step("Query & Keys");
    scene.play(
      new Create(circle, { runTime: 0.45 }),
      new Create(qArrow, { runTime: 0.55 }),
      new FadeIn(qLabel, { runTime: 0.45 }),
      new LaggedStart(
        kArrows.map((a) => new Create(a, { runTime: 0.4 })),
        { lagRatio: 0.1 },
      ),
    );

    scene.step("Unscaled (q · k)");
    scene.play(
      new FadeIn(unscaledEq, { runTime: 0.4 }),
      new Create(baseLine, { runTime: 0.35 }),
      new LaggedStart(
        startChart.bars.map((b) => new GrowFromCenter(b, { runTime: 0.55 })),
        { lagRatio: 0.1 },
      ),
      new LaggedStart(
        [...startChart.keyTexts, ...startChart.pctTexts].map((t) =>
          new FadeIn(t, { runTime: 0.35 }),
        ),
        { lagRatio: 0.04 },
      ),
    );

    scene.step("Scaled (÷ √d_k)");
    scene.play(
      new Transform(unscaledEq, scaledEq, { runTime: 0.9 }),
      ...startChart.bars.map(
        (b, idx) => new Transform(b, endChart.bars[idx], { runTime: 0.9 }),
      ),
      ...startChart.pctTexts.map(
        (t, idx) => new Transform(t, endChart.pctTexts[idx], { runTime: 0.9 }),
      ),
    );
    return scene;
  },
};

export const selfAttentionPreset: ManimPresetDefinition = {
  id: "self-attention",
  title: "Token-by-Token Self-Attention Matrix",
  caption:
    "Step through the stages or tweak Active Query Row and Temperature (τ) to inspect how each word distributes its attention budget.",
  params: [
    { key: "queryRow", label: "Active Query Row (0–4)", min: 0, max: 4, step: 1, defaultValue: 4 },
    { key: "temp", label: "Temperature (τ)", min: 0.3, max: 2.5, step: 0.1, defaultValue: 0.8 },
  ],
  build: (p) => {
    const queryRow = Math.max(0, Math.min(4, Math.round(p.queryRow ?? 4)));
    const temp = p.temp ?? 0.8;
    const tokens = ["robot", "grasped", "the", "cup", "it"];
    const rawLogits = [
      [2.0, 1.3, 0.2, 0.8, 0.3],
      [1.6, 1.9, 0.3, 1.7, 0.4],
      [0.2, 0.3, 1.4, 1.5, 0.2],
      [0.7, 1.4, 0.8, 2.1, 0.6],
      [1.1, 0.8, 0.2, 2.4, 1.3],
    ];
    const weights = rawLogits.map((row) => {
      const exps = row.map((v) => Math.exp(v / temp));
      const sum = exps.reduce((a, b) => a + b, 0);
      return exps.map((e) => e / sum);
    });

    const scene = new Scene();
    const formula = new MathTex(
      `\\text{Attention}(Q,K,V) = \\text{softmax}\\!\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V`,
      { position: [0, 3.05, 0], scale: 0.85, color: WHITE },
    );
    const heatmapBase = new AttentionHeatmap(tokens, weights, {
      cellSize: 0.82,
    }).shift([0.4, -0.45, 0]);
    const heatmapVerb = new AttentionHeatmap(tokens, weights, {
      cellSize: 0.82,
      highlightRow: 1,
    }).shift([0.4, -0.45, 0]);
    const heatmapTarget = new AttentionHeatmap(tokens, weights, {
      cellSize: 0.82,
      highlightRow: queryRow,
    }).shift([0.4, -0.45, 0]);

    let bestCol = 0;
    for (let c = 1; c < weights[queryRow].length; c++) {
      if (weights[queryRow][c] > weights[queryRow][bestCol]) bestCol = c;
    }

    scene.step("Attention Grid");
    scene.play(
      new FadeIn(formula, { runTime: 0.5 }),
      new FadeIn(heatmapBase, { runTime: 0.7 }),
    );

    scene.step('Verb ("grasped")');
    scene.play(new Transform(heatmapBase, heatmapVerb, { runTime: 0.5 }));
    scene.play(
      new Indicate(heatmapBase.cells[1][0], { color: YELLOW, runTime: 0.6 }),
      new Indicate(heatmapBase.cells[1][3], { color: YELLOW, runTime: 0.6 }),
    );

    scene.step(`Focus ("${tokens[queryRow]}" → "${tokens[bestCol]}")`);
    scene.play(new Transform(heatmapBase, heatmapTarget, { runTime: 0.55 }));
    scene.play(
      new Indicate(heatmapBase.cells[queryRow][bestCol], {
        color: YELLOW,
        runTime: 0.7,
      }),
    );
    return scene;
  },
};

/**
 * Multi-Head Attention parallel subspaces -> Concat -> W_O preset.
 */
export const multiHeadAttentionPreset: ManimPresetDefinition = {
  id: "multi-head-attention",
  title: "Multi-Head Attention: Parallel Subspaces",
  caption:
    "Instead of one big attention pass, h heads attend to different linguistic patterns in parallel (d_k = d_model / h), then concatenate and mix through W_O.",
  build: () => {
    const scene = new Scene();
    const graph = new AgentFlowGraph(
      [
        {
          id: "in",
          label: "Sequence X (d_model)",
          position: [-5.1, 0, 0],
          color: BLUE,
          width: 2.5,
          height: 0.95,
        },
        {
          id: "h1",
          label: "Head 1: Syntax",
          position: [-1.1, 1.9, 0],
          color: PURPLE,
          width: 2.6,
          height: 0.85,
        },
        {
          id: "h2",
          label: "Head 2: Coreference",
          position: [-1.1, 0, 0],
          color: TEAL,
          width: 2.6,
          height: 0.85,
        },
        {
          id: "h3",
          label: "Head 3: Local Context",
          position: [-1.1, -1.9, 0],
          color: GOLD,
          width: 2.6,
          height: 0.85,
        },
        {
          id: "concat",
          label: "Concat [h₁ ; h₂ ; h₃]",
          position: [2.5, 0, 0],
          color: ORANGE,
          width: 2.5,
          height: 0.95,
        },
        {
          id: "out",
          label: "Linear W_O",
          position: [5.4, 0, 0],
          color: GREEN,
          width: 1.9,
          height: 0.95,
        },
      ],
      [
        { from: "in", to: "h1", color: PURPLE },
        { from: "in", to: "h2", color: TEAL },
        { from: "in", to: "h3", color: GOLD },
        { from: "h1", to: "concat", color: PURPLE },
        { from: "h2", to: "concat", color: TEAL },
        { from: "h3", to: "concat", color: GOLD },
        { from: "concat", to: "out", color: GREEN },
      ],
    );

    const eq = new MathTex(
      `\\text{MultiHead}(Q,K,V) = \\text{Concat}(\\text{head}_1,\\dots,\\text{head}_h)W^O`,
      { position: [0, 3.15, 0], scale: 0.78, color: WHITE },
    );

    // Keep diagram & equation permanently visible so looping never flashes boxes to black
    scene.add(eq, graph);
    scene.step("Parallel Subspace Routing");
    scene.play(
      new LaggedStart(
        graph.edgePaths.map(
          (edge) =>
            new ShowPassingFlash(edge.copy().setStroke(YELLOW, 5), {
              runTime: 1.2,
            }),
        ),
        { lagRatio: 0.18 },
      ),
    );
    const outNode = graph.nodeMap.get("out");
    if (outNode) {
      scene.step("Concatenate & Project (W_O)");
      scene.play(new Indicate(outNode, { color: GREEN, runTime: 0.9, scaleFactor: 1.08 }));
    }
    return scene;
  },
};

export const planarKinematicsPreset: ManimPresetDefinition = {
  id: "planar-kinematics",
  title: "Planar 2-Link Forward Kinematics",
  caption: "Scrub joint angles θ₁ and θ₂ to inspect end-effector pose and local coordinate frame.",
  params: [
    { key: "theta1", label: "Joint θ₁", min: -90, max: 135, step: 5, defaultValue: 35, unit: "°" },
    { key: "theta2", label: "Joint θ₂", min: -135, max: 135, step: 5, defaultValue: 45, unit: "°" },
  ],
  build: (p) => {
    const t1 = (p.theta1 ?? 35) * DEG;
    const t2 = (p.theta2 ?? 45) * DEG;
    const L1 = 2.4;
    const L2 = 1.9;
    const scene = new Scene();

    const chainStart = new KinematicChain([L1, L2], [0.15, 0.15], {
      basePosition: [-2.2, -1.6, 0],
    });
    const chainEnd = new KinematicChain([L1, L2], [t1, t2], {
      basePosition: [-2.2, -1.6, 0],
    });

    const x = L1 * Math.cos(t1) + L2 * Math.cos(t1 + t2);
    const y = L1 * Math.sin(t1) + L2 * Math.sin(t1 + t2);

    const fkTex = new MathTex(
      `\\begin{aligned} x &= L_1\\cos\\theta_1 + L_2\\cos(\\theta_1+\\theta_2) = ${x.toFixed(2)} \\\\ y &= L_1\\sin\\theta_1 + L_2\\sin(\\theta_1+\\theta_2) = ${y.toFixed(2)} \\end{aligned}`,
      { position: [2.6, 2.3, 0], scale: 0.72, color: WHITE },
    );

    scene.step("Initial Pose");
    scene.play(new FadeIn(chainStart, { runTime: 0.7 }), new FadeIn(fkTex, { runTime: 0.8 }));
    scene.step("Actuate Joints");
    scene.play(new Transform(chainStart, chainEnd, { runTime: 1.4 }));
    scene.wait(0.7);
    return scene;
  },
};

export const agentLoopPreset: ManimPresetDefinition = {
  id: "agent-loop",
  title: "ReAct Agent Reasoning Loop",
  caption: "Observe how an AI agent plans, invokes tools, observes results, and iterates.",
  build: () => {
    const scene = new Scene();
    const graph = new AgentFlowGraph(
      [
        { id: "user", label: "User Goal", position: [-4.6, 1.2, 0], color: BLUE },
        { id: "plan", label: "LLM Planner", position: [-1.2, 1.2, 0], color: PURPLE },
        { id: "tool", label: "Tool Execution", position: [2.4, 1.2, 0], color: TEAL },
        { id: "obs", label: "Observation", position: [2.4, -1.5, 0], color: ORANGE },
        { id: "out", label: "Final Answer", position: [-4.6, -1.5, 0], color: GREEN },
      ],
      [
        { from: "user", to: "plan", label: "prompt" },
        { from: "plan", to: "tool", label: "tool_call", color: TEAL },
        { from: "tool", to: "obs", label: "result", color: ORANGE },
        { from: "obs", to: "plan", label: "context update", color: YELLOW, curve: -0.6 },
        { from: "plan", to: "out", label: "done", color: GREEN },
      ],
    );

    const heading = new Text("Agentic Control Loop", {
      position: [0, 3.1, 0],
      fontSize: 22,
      color: WHITE,
      fontWeight: 600,
    });

    scene.step("Architecture");
    scene.play(new FadeIn(heading, { runTime: 0.5 }), new FadeIn(graph, { runTime: 1.0 }));
    scene.step("Tool Call & Observation Cycle");
    scene.play(
      new LaggedStart(
        graph.edgePaths.map(
          (edge) =>
            new ShowPassingFlash(edge.copy().setStroke(YELLOW, 5), {
              runTime: 0.9,
            }),
        ),
        { lagRatio: 0.35 },
      ),
    );
    const outBox = graph.nodeMap.get("out");
    if (outBox) {
      scene.step("Final Output");
      scene.play(new Indicate(outBox, { color: GREEN, runTime: 0.8 }));
    }
    scene.wait(0.6);
    return scene;
  },
};

export const neuralNetForwardPreset: ManimPresetDefinition = {
  id: "neural-network",
  title: "Feedforward Neural Network",
  caption: "Activations propagate layer-by-layer from inputs through hidden representations.",
  build: () => {
    const scene = new Scene();
    const nn = new NeuralNetwork([3, 5, 4, 2], {
      layerLabels: ["Input", "Hidden 1", "Hidden 2", "Output"],
      activations: [
        [0.9, 0.3, 0.7],
        [0.8, 0.2, 0.9, 0.5, 0.4],
        [0.3, 0.85, 0.6, 0.95],
        [0.15, 0.92],
      ],
    });

    scene.step("Network Topology");
    scene.play(new FadeIn(nn, { runTime: 1.0 }));
    scene.step("Forward Pass");
    scene.play(
      new LaggedStart(
        nn.layers.flat().map((node) => new Indicate(node, { color: YELLOW, runTime: 0.5 })),
        { lagRatio: 0.08 },
      ),
    );
    scene.wait(0.6);
    return scene;
  },
};

export const MANIM_PRESETS: Record<string, ManimPresetDefinition> = {
  [linearTransformationPreset.id]: linearTransformationPreset,
  [fourierWavePreset.id]: fourierWavePreset,
  [gradientDescent3DPreset.id]: gradientDescent3DPreset,
  [qkvProjectionPreset.id]: qkvProjectionPreset,
  [scaledDotProductPreset.id]: scaledDotProductPreset,
  [selfAttentionPreset.id]: selfAttentionPreset,
  [multiHeadAttentionPreset.id]: multiHeadAttentionPreset,
  [planarKinematicsPreset.id]: planarKinematicsPreset,
  [agentLoopPreset.id]: agentLoopPreset,
  [neuralNetForwardPreset.id]: neuralNetForwardPreset,
};

export { Circle, Dot, GREY_B };
