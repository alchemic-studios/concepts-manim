export {
  ManimScene,
  type ManimPlaybackMode,
  type ManimSceneProps,
} from "./ManimScene";
export { MathBlock, InlineMath } from "./MathEquation";

import { ManimScene } from "./ManimScene";
import { InlineMath, MathBlock } from "./MathEquation";

/**
 * Ready-to-spread MDX component map for any Concepts site (`mdx-components.tsx`).
 * Usage:
 *   export const mdxComponents = { ...conceptsMdxComponents, ...manimMdxComponents };
 */
export const manimMdxComponents = {
  ManimScene,
  MathBlock,
  InlineMath,
};
