# `@concepts-run/manim`

Browser-native TypeScript & React port of [`3b1b/manim`](https://github.com/3b1b/manim) designed for interactive MDX articles across the **Concepts Network** (`concepts.run`, `aiconcepts.dev`, `agenticconcepts.dev`, `roboticsconcepts.dev`).

## Highlights

- **Authentic Manim API in TypeScript**: `Scene`, `ThreeDScene`, `Mobject`, `VMobject`, `VGroup`, `ValueTracker`, cubic Bezier morphing (`Transform`), all 15 `3b1b/manim` rate functions, and the full 3Blue1Brown color palette.
- **2D Math & Coordinate Systems**: `Axes`, `NumberPlane`, `NumberLine`, `FunctionGraph`, `ParametricCurve`, `Matrix`, `Vector`, `Arrow`, `Circle`, `Polygon`, `Brace`, `SurroundingRectangle`, `ApplyMatrix`.
- **KaTeX LaTeX Equations**: `MathTex` with `setColorByTex()` and `TransformMatchingTex` step-by-step equation transitions.
- **Interactive 3D Scenes**: Built-in perspective `Camera` with painter's-algorithm depth sorting, `ThreeDAxes`, parametric `Surface` with 3b1b colormaps, `Cube`, `Sphere`, `Prism`, animated `moveCamera()`, and mouse-drag 3D orbit.
- **Concepts Domain Primitives**: `NeuralNetwork`, `AttentionHeatmap`, `KinematicChain` (planar forward kinematics + end-effector frames), and `AgentFlowGraph`.
- **MDX-Ready `<ManimScene />` Player**: Deterministic O(1) timeline scrubbing, chapter step-through, playback speed control, and reactive parameter sliders.

## Installation in a Concepts Site

Add to `package.json`:

```json
{
  "dependencies": {
    "@concepts-run/manim": "file:../concepts-manim"
  }
}
```

Import the stylesheet (plus KaTeX CSS) in `app/layout.tsx` or `globals.css`:

```css
@import "katex/dist/katex.min.css";
@import "@concepts-run/manim/styles.css";
```

Register in `src/components/mdx-components.tsx`:

```tsx
import { conceptsMdxComponents } from "@concepts-run/kit/ui";
import { manimMdxComponents } from "@concepts-run/manim/react";

export const mdxComponents = {
  ...conceptsMdxComponents,
  ...manimMdxComponents,
};
```

## Usage in MDX Articles

Drop any built-in preset directly in `.mdx`:

```mdx
<ManimScene scene="linear-transformation" />
<ManimScene scene="fourier-wave" />
<ManimScene scene="gradient-descent-3d" />
<ManimScene scene="self-attention" />
<ManimScene scene="planar-kinematics" />
<ManimScene scene="agent-loop" />
<ManimScene scene="neural-network" />
```

Or author custom TypeScript scenes:

```tsx
import { Scene, Axes, Create, Transform, BLUE, YELLOW } from "@concepts-run/manim";
import { ManimScene } from "@concepts-run/manim/react";

export function MyCustomExplainer() {
  return (
    <ManimScene
      title="Sine to Cosine"
      setup={() => {
        const scene = new Scene();
        const axes = new Axes();
        const sinCurve = axes.plot(Math.sin, { color: BLUE });
        const cosCurve = axes.plot(Math.cos, { color: YELLOW });
        scene.play(new Create(axes), new Create(sinCurve));
        scene.play(new Transform(sinCurve, cosCurve, { runTime: 1.5 }));
        return scene;
      }}
    />
  );
}
```

## Scripts

```bash
npm run build      # Compile TypeScript declarations & ESM output to dist/
npm run typecheck  # Strict TypeScript check
npm test           # Run Vitest suite
```

## License

MIT — includes attribution to `3b1b/manim` (Copyright 3Blue1Brown LLC).
