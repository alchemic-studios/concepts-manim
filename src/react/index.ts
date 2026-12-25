export { ManimScene, type ManimSceneProps } from "./ManimScene";

import { ManimScene } from "./ManimScene";

/**
 * Ready-to-spread MDX component map for any Concepts site (`mdx-components.tsx`).
 * Usage:
 *   export const mdxComponents = { ...conceptsMdxComponents, ...manimMdxComponents };
 */
export const manimMdxComponents = {
  ManimScene,
};
