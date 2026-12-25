import {
  ApplyMatrix,
  Create,
  FadeIn,
  Indicate,
  LaggedStart,
  MoveTo,
  ShowPassingFlash,
  Transform,
} from "../core/animation";
import {
  BLUE,
  DEG,
  GREEN,
  GREY_B,
  ORANGE,
  PURPLE,
  RED,
  TEAL,
  WHITE,
  YELLOW,
} from "../core/constants";
import { Scene, ThreeDScene } from "../core/scene";
import { Axes, Matrix, NumberPlane } from "../mobjects/coordinate";
import {
  AgentFlowGraph,
  AttentionHeatmap,
  KinematicChain,
  NeuralNetwork,
} from "../mobjects/domains";
import { Arrow, Circle, Dot, Square } from "../mobjects/geometry";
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

export interface ManimPresetDefinition {
  id: string;
  title: string;
  caption?: string;
  is3D?: boolean;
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

export const selfAttentionPreset: ManimPresetDefinition = {
  id: "self-attention",
  title: "Scaled Dot-Product Self-Attention",
  caption: "Adjust softmax temperature to see attention sharpen or spread across tokens.",
  params: [
    { key: "temp", label: "Temperature (τ)", min: 0.3, max: 2.5, step: 0.1, defaultValue: 1.0 },
  ],
  build: (p) => {
    const temp = p.temp ?? 1.0;
    const tokens = ["The", "robot", "grasped", "the", "cup"];
    const rawLogits = [
      [1.8, 0.4, 0.2, 0.6, 0.1],
      [0.3, 2.0, 1.4, 0.1, 0.9],
      [0.1, 1.7, 1.9, 0.2, 1.8],
      [0.7, 0.2, 0.3, 1.6, 1.1],
      [0.1, 1.2, 1.9, 0.5, 2.1],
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
    const heatmap = new AttentionHeatmap(tokens, weights, {
      cellSize: 0.82,
      highlightRow: 2,
    }).shift([0.4, -0.45, 0]);

    scene.step("Attention Equation");
    scene.play(new FadeIn(formula, { runTime: 0.8 }));
    scene.step("Token-to-Token Weights");
    scene.play(new FadeIn(heatmap, { runTime: 1.1 }));
    scene.play(new Indicate(heatmap.cells[2][4], { color: YELLOW, runTime: 0.9 }));
    scene.wait(0.6);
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
  [selfAttentionPreset.id]: selfAttentionPreset,
  [planarKinematicsPreset.id]: planarKinematicsPreset,
  [agentLoopPreset.id]: agentLoopPreset,
  [neuralNetForwardPreset.id]: neuralNetForwardPreset,
};

export { Circle, Dot, GREY_B };
