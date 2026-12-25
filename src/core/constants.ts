/**
 * Core constants ported from 3b1b/manim (`manimlib/constants.py` & `default_config.yml`).
 * Coordinate system: center is ORIGIN [0, 0, 0], height is 8 units (y in [-4, 4]),
 * width is 14.222... units at 16:9 (x in [-7.111, 7.111]).
 */

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];
export type Mat3 = [
  [number, number, number],
  [number, number, number],
  [number, number, number],
];
export type ManimColor = string;

// Frame geometry (16:9 default, matching 3b1b/manim)
export const ASPECT_RATIO = 16 / 9;
export const FRAME_HEIGHT = 8.0;
export const FRAME_WIDTH = FRAME_HEIGHT * ASPECT_RATIO;
export const FRAME_Y_RADIUS = FRAME_HEIGHT / 2;
export const FRAME_X_RADIUS = FRAME_WIDTH / 2;

// Buffers
export const SMALL_BUFF = 0.1;
export const MED_SMALL_BUFF = 0.25;
export const MED_LARGE_BUFF = 0.5;
export const LARGE_BUFF = 1.0;
export const DEFAULT_MOBJECT_TO_EDGE_BUFF = 0.5;
export const DEFAULT_MOBJECT_TO_MOBJECT_BUFF = 0.25;

// Standard 3D unit vectors
export const ORIGIN: Vec3 = [0, 0, 0];
export const UP: Vec3 = [0, 1, 0];
export const DOWN: Vec3 = [0, -1, 0];
export const RIGHT: Vec3 = [1, 0, 0];
export const LEFT: Vec3 = [-1, 0, 0];
export const IN: Vec3 = [0, 0, -1];
export const OUT: Vec3 = [0, 0, 1];
export const X_AXIS: Vec3 = [1, 0, 0];
export const Y_AXIS: Vec3 = [0, 1, 0];
export const Z_AXIS: Vec3 = [0, 0, 1];

// Diagonals
export const UL: Vec3 = [-1, 1, 0];
export const UR: Vec3 = [1, 1, 0];
export const DL: Vec3 = [-1, -1, 0];
export const DR: Vec3 = [1, -1, 0];

// Frame edges
export const TOP: Vec3 = [0, FRAME_Y_RADIUS, 0];
export const BOTTOM: Vec3 = [0, -FRAME_Y_RADIUS, 0];
export const LEFT_SIDE: Vec3 = [-FRAME_X_RADIUS, 0, 0];
export const RIGHT_SIDE: Vec3 = [FRAME_X_RADIUS, 0, 0];

// Angles
export const PI = Math.PI;
export const TAU = 2 * Math.PI;
export const DEG = TAU / 360;
export const DEGREES = DEG;
export const RADIANS = 1;

// Stroke defaults
export const DEFAULT_STROKE_WIDTH = 3.0;

// Classic 3Blue1Brown / ManimGL color palette
export const BLUE_E: ManimColor = "#1C758A";
export const BLUE_D: ManimColor = "#29ABCA";
export const BLUE_C: ManimColor = "#58C4DD";
export const BLUE_B: ManimColor = "#9CDCEB";
export const BLUE_A: ManimColor = "#C7E9F1";

export const TEAL_E: ManimColor = "#49A88F";
export const TEAL_D: ManimColor = "#55C1A7";
export const TEAL_C: ManimColor = "#5CD0B3";
export const TEAL_B: ManimColor = "#76DDC0";
export const TEAL_A: ManimColor = "#ACEAD7";

export const GREEN_E: ManimColor = "#699C52";
export const GREEN_D: ManimColor = "#77B05D";
export const GREEN_C: ManimColor = "#83C167";
export const GREEN_B: ManimColor = "#A6CF8C";
export const GREEN_A: ManimColor = "#C9E2AE";

export const YELLOW_E: ManimColor = "#E8C11C";
export const YELLOW_D: ManimColor = "#F4D345";
export const YELLOW_C: ManimColor = "#FFFF00";
export const YELLOW_B: ManimColor = "#FFEA94";
export const YELLOW_A: ManimColor = "#FFF1B6";

export const GOLD_E: ManimColor = "#C78D46";
export const GOLD_D: ManimColor = "#E1A158";
export const GOLD_C: ManimColor = "#F0AC5F";
export const GOLD_B: ManimColor = "#F9B775";
export const GOLD_A: ManimColor = "#F7C797";

export const RED_E: ManimColor = "#CF5044";
export const RED_D: ManimColor = "#E65A4C";
export const RED_C: ManimColor = "#FC6255";
export const RED_B: ManimColor = "#FF8080";
export const RED_A: ManimColor = "#F7A1A3";

export const MAROON_E: ManimColor = "#94424F";
export const MAROON_D: ManimColor = "#A24D61";
export const MAROON_C: ManimColor = "#C55F73";
export const MAROON_B: ManimColor = "#EC92AB";
export const MAROON_A: ManimColor = "#ECABC1";

export const PURPLE_E: ManimColor = "#644172";
export const PURPLE_D: ManimColor = "#715582";
export const PURPLE_C: ManimColor = "#9A72AC";
export const PURPLE_B: ManimColor = "#B189C6";
export const PURPLE_A: ManimColor = "#CAA3E8";

export const GREY_E: ManimColor = "#222222";
export const GREY_D: ManimColor = "#444444";
export const GREY_C: ManimColor = "#888888";
export const GREY_B: ManimColor = "#BBBBBB";
export const GREY_A: ManimColor = "#DDDDDD";

export const WHITE: ManimColor = "#FFFFFF";
export const BLACK: ManimColor = "#000000";
export const GREY_BROWN: ManimColor = "#736357";
export const DARK_BROWN: ManimColor = "#8B4513";
export const LIGHT_BROWN: ManimColor = "#CD853F";
export const PINK: ManimColor = "#D147BD";
export const LIGHT_PINK: ManimColor = "#DC75CD";
export const GREEN_SCREEN: ManimColor = "#00FF00";
export const ORANGE: ManimColor = "#FF862F";
export const PURE_RED: ManimColor = "#FF0000";
export const PURE_GREEN: ManimColor = "#00FF00";
export const PURE_BLUE: ManimColor = "#0000FF";

// Median color aliases
export const BLUE = BLUE_C;
export const TEAL = TEAL_C;
export const GREEN = GREEN_C;
export const YELLOW = YELLOW_C;
export const GOLD = GOLD_C;
export const RED = RED_C;
export const MAROON = MAROON_C;
export const PURPLE = PURPLE_C;
export const GREY = GREY_C;

export const COLORMAP_3B1B: ManimColor[] = [BLUE_E, GREEN, YELLOW, RED];
export const DEFAULT_MOBJECT_COLOR: ManimColor = WHITE;
export const DEFAULT_LIGHT_COLOR: ManimColor = GREY_B;
export const DEFAULT_BACKGROUND_3B1B: ManimColor = "#0d1117";

/**
 * Semantic Concepts Network tokens (resolve against `@concepts-run/kit/styles/base.css`).
 */
export const CONCEPTS_COLORS = {
  accent: "var(--brand-accent, #58C4DD)",
  accentSoft: "var(--brand-accent-soft, #1e1f44)",
  ink: "var(--ink-primary, #eef1f6)",
  inkSecondary: "var(--ink-secondary, #9aa4b5)",
  inkMuted: "var(--ink-muted, #7d889b)",
  surface: "var(--surface-card, #141922)",
  border: "var(--border-subtle, #242d3d)",
  axisX: "var(--axis-x, #FC6255)",
  axisY: "var(--axis-y, #83C167)",
  axisZ: "var(--axis-z, #58C4DD)",
} as const;
