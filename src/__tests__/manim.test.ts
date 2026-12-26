import { describe, expect, it } from "vitest";
import {
  ApplyMatrix,
  Axes,
  BLUE,
  Circle,
  Create,
  Cube,
  FadeIn,
  KinematicChain,
  MANIM_PRESETS,
  MathTex,
  NeuralNetwork,
  NumberPlane,
  RED,
  Scene,
  Square,
  ThreeDScene,
  Transform,
  smooth,
  thereAndBack,
} from "../index";

describe("@concepts-run/manim core engine", () => {
  it("evaluates 3b1b rate functions accurately", () => {
    expect(smooth(0)).toBeCloseTo(0, 6);
    expect(smooth(0.5)).toBeCloseTo(0.5, 6);
    expect(smooth(1)).toBeCloseTo(1, 6);
    expect(thereAndBack(0)).toBeCloseTo(0, 6);
    expect(thereAndBack(0.5)).toBeCloseTo(1, 6);
    expect(thereAndBack(1)).toBeCloseTo(0, 6);
  });

  it("morphs a Circle into a Square deterministically across scrubbing", () => {
    const scene = new Scene();
    const circle = new Circle({ radius: 1.5, color: BLUE });
    const square = new Square({ sideLength: 2.5, color: RED });

    scene.step("Create Circle");
    scene.play(new Create(circle, { runTime: 1.0 }));
    scene.step("Morph to Square");
    scene.play(new Transform(circle, square, { runTime: 1.0 }));

    const fStart = scene.evaluateAt(0.05);
    const fMid = scene.evaluateAt(1.5);
    const fEnd = scene.evaluateAt(2.0);
    const fStartAgain = scene.evaluateAt(0.05);

    expect(fStart.renderables.length).toBe(1);
    expect(fMid.renderables.length).toBe(1);
    expect(fEnd.renderables.length).toBe(1);
    expect(fStartAgain.renderables[0]).toEqual(fStart.renderables[0]);
    expect(scene.getSteps().map((s) => s.label)).toEqual([
      "Create Circle",
      "Morph to Square",
    ]);
  });

  it("isolates discrete stage boundaries cleanly for stages mode", () => {
    const scene = new Scene();
    const c1 = new Circle({ radius: 1, color: BLUE });
    const c2 = new Square({ sideLength: 2, color: RED });

    scene.step("First Stage");
    scene.play(new Create(c1, { runTime: 1.0 }));
    scene.step("Second Stage");
    scene.play(new Create(c2, { runTime: 1.0 }));

    const stages = scene.getStages();
    expect(stages).toHaveLength(2);
    expect(stages[0]).toEqual({
      index: 0,
      label: "First Stage",
      startTime: 0,
      endTime: 1,
    });
    // At stages[0].endTime (t = 1.0), c1 is finished and c2 has NOT been introduced yet
    const endStage0 = scene.evaluateAt(stages[0].endTime);
    expect(endStage0.renderables).toHaveLength(1);

    const endStage1 = scene.evaluateAt(stages[1].endTime);
    expect(endStage1.renderables).toHaveLength(2);
  });

  it("renders KaTeX MathTex with color-coded tokens", () => {
    const scene = new Scene();
    const eq = new MathTex("E = mc^2").setColorByTex("c^2", "#FFFF00");
    scene.play(new FadeIn(eq, { runTime: 0.5 }));

    const frame = scene.evaluateAt(0.5);
    expect(frame.renderables.length).toBe(1);
    expect(frame.renderables[0].kind).toBe("tex");
    if (frame.renderables[0].kind === "tex") {
      expect(frame.renderables[0].html).toContain("katex");
    }
  });

  it("projects 3D scenes with depth sorting and camera orbit overrides", () => {
    const scene = new ThreeDScene();
    const cube = new Cube({ sideLength: 2 });
    scene.add(cube);
    scene.moveCamera({ theta: 1.0 }, { runTime: 1.0 });

    const frameA = scene.evaluateAt(0);
    const frameB = scene.evaluateAt(0.5, { phi: 1.2, theta: 0.4, zoom: 1.2 });

    expect(frameA.renderables.length).toBe(6);
    expect(frameB.renderables.length).toBe(6);
    expect(frameB.camera.phi).toBeCloseTo(1.2, 5);
  });

  it("computes forward kinematics for KinematicChain and builds NeuralNetwork", () => {
    const arm = new KinematicChain([2, 1], [0, Math.PI / 2], {
      basePosition: [0, 0, 0],
    });
    expect(arm.endEffector[0]).toBeCloseTo(2, 5);
    expect(arm.endEffector[1]).toBeCloseTo(1, 5);

    const nn = new NeuralNetwork([2, 3, 1]);
    expect(nn.layers.length).toBe(3);
    expect(nn.edges.length).toBe(2 * 3 + 3 * 1);
  });

  it("evaluates all built-in MDX presets without throwing", () => {
    for (const [id, preset] of Object.entries(MANIM_PRESETS)) {
      const defaults: Record<string, number> = {};
      for (const p of preset.params ?? []) defaults[p.key] = p.defaultValue;
      const scene = preset.build(defaults);
      const mid = scene.evaluateAt(scene.getTotalDuration() * 0.5);
      expect(mid.renderables.length, `preset ${id} rendered empty`).toBeGreaterThan(0);
    }
  });

  it("supports Axes plotting and NumberPlane matrix transforms", () => {
    const scene = new Scene();
    const axes = new Axes();
    const curve = axes.plot((x) => Math.sin(x));
    const plane = new NumberPlane();
    scene.add(axes, curve, plane);
    scene.play(new ApplyMatrix(plane, [[1, 1], [0, 1]], { runTime: 1.0 }));
    const frame = scene.evaluateAt(1.0);
    expect(frame.renderables.length).toBeGreaterThan(10);
  });
});
