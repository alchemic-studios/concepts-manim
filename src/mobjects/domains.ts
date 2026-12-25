import {
  BLUE,
  COLORMAP_3B1B,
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
  type ManimColor,
  type Vec3,
} from "../core/constants";
import { clamp, sampleColormap } from "../core/math";
import { VGroup, VMobject } from "../core/mobject";
import { Arrow, Circle, Dot, Line, RoundedRectangle, Square } from "./geometry";
import { Text } from "./text";

/**
 * Multi-layer Neural Network diagram for AI Concepts explainers.
 */
export class NeuralNetwork extends VGroup {
  layers: Circle[][] = [];
  edges: Line[] = [];

  constructor(
    layerSizes: number[],
    options: {
      layerSpacing?: number;
      neuronSpacing?: number;
      neuronRadius?: number;
      layerColors?: ManimColor[];
      activations?: number[][];
      edgeOpacity?: number;
      layerLabels?: string[];
    } = {},
  ) {
    super();
    const layerSpacing = options.layerSpacing ?? 2.4;
    const neuronSpacing = options.neuronSpacing ?? 0.95;
    const radius = options.neuronRadius ?? 0.24;
    const defaultColors = [BLUE, PURPLE, TEAL, GREEN, GOLD_OR_YELLOW];
    const colors = options.layerColors ?? defaultColors;

    const totalW = (layerSizes.length - 1) * layerSpacing;
    const positions: Vec3[][] = [];

    for (let l = 0; l < layerSizes.length; l++) {
      const count = layerSizes[l];
      const x = -totalW / 2 + l * layerSpacing;
      const totalH = (count - 1) * neuronSpacing;
      const colPos: Vec3[] = [];
      for (let i = 0; i < count; i++) {
        const y = totalH / 2 - i * neuronSpacing;
        colPos.push([x, y, 0]);
      }
      positions.push(colPos);
    }

    // Draw edges first (behind nodes)
    for (let l = 0; l < layerSizes.length - 1; l++) {
      for (let i = 0; i < positions[l].length; i++) {
        for (let j = 0; j < positions[l + 1].length; j++) {
          const edge = new Line(positions[l][i], positions[l + 1][j], {
            strokeColor: GREY_C,
            strokeWidth: 1.2,
            strokeOpacity: options.edgeOpacity ?? 0.4,
            zIndex: 0,
          });
          this.edges.push(edge);
          this.add(edge);
        }
      }
    }

    // Draw neurons
    for (let l = 0; l < layerSizes.length; l++) {
      const layerMobs: Circle[] = [];
      const color = colors[l % colors.length];
      for (let i = 0; i < positions[l].length; i++) {
        const act = options.activations?.[l]?.[i];
        const fillOpacity = act !== undefined ? clamp(act, 0.08, 0.95) : 0.28;
        const node = new Circle({
          center: positions[l][i],
          radius,
          strokeColor: color,
          fillColor: color,
          fillOpacity,
          strokeWidth: 2.2,
          zIndex: 2,
        });
        layerMobs.push(node);
        this.add(node);
      }
      this.layers.push(layerMobs);

      if (options.layerLabels?.[l]) {
        const bottomY =
          -((layerSizes[l] - 1) * neuronSpacing) / 2 - radius - 0.45;
        this.add(
          new Text(options.layerLabels[l], {
            position: [positions[l][0][0], bottomY, 0],
            fontSize: 14,
            color: GREY_B,
          }),
        );
      }
    }
  }
}

const GOLD_OR_YELLOW = YELLOW;

/**
 * Token-by-token Self-Attention Heatmap for Transformer / AI Concepts explainers.
 */
export class AttentionHeatmap extends VGroup {
  cells: Square[][] = [];

  constructor(
    tokens: string[],
    weights: number[][],
    options: {
      cellSize?: number;
      colormap?: ManimColor[];
      showValues?: boolean;
      highlightRow?: number;
    } = {},
  ) {
    super();
    const n = tokens.length;
    const cellSize = options.cellSize ?? Math.min(0.85, 4.8 / Math.max(1, n));
    const colormap = options.colormap ?? [GREY_D, BLUE, TEAL, YELLOW];
    const showValues = options.showValues ?? n <= 6;
    const halfSpan = ((n - 1) * cellSize) / 2;

    for (let r = 0; r < n; r++) {
      const rowMobs: Square[] = [];
      const y = halfSpan - r * cellSize;
      // Row token label (Query)
      this.add(
        new Text(tokens[r], {
          position: [-halfSpan - cellSize * 0.85, y, 0],
          fontSize: 14,
          color: options.highlightRow === r ? YELLOW : GREY_B,
          textAnchor: "end",
        }),
      );

      for (let c = 0; c < n; c++) {
        const x = -halfSpan + c * cellSize;
        if (r === 0) {
          // Column token label (Key)
          this.add(
            new Text(tokens[c], {
              position: [x, halfSpan + cellSize * 0.82, 0],
              fontSize: 14,
              color: GREY_B,
            }),
          );
        }

        const w = clamp(weights[r]?.[c] ?? 0, 0, 1);
        const color = sampleColormap(colormap, w);
        const isHighlighted = options.highlightRow === r;
        const sq = new Square({
          sideLength: cellSize * 0.92,
          fillColor: color,
          fillOpacity: 0.25 + w * 0.72,
          strokeColor: isHighlighted ? YELLOW : GREY_D,
          strokeWidth: isHighlighted ? 2 : 1,
        }).moveTo([x, y, 0]);
        rowMobs.push(sq);
        this.add(sq);

        if (showValues) {
          this.add(
            new Text(w.toFixed(2), {
              position: [x, y, 0],
              fontSize: 12,
              color: w > 0.6 ? "#0d1117" : WHITE,
              fontWeight: 600,
              zIndex: 2,
            } as never),
          );
        }
      }
      this.cells.push(rowMobs);
    }
  }
}

/**
 * 2D Planar Robotic Kinematic Chain (Forward Kinematics visualizer for Robotics Concepts).
 */
export class KinematicChain extends VGroup {
  jointPositions: Vec3[] = [];
  endEffector: Vec3 = [0, 0, 0];

  constructor(
    linkLengths: number[],
    jointAngles: number[],
    options: {
      basePosition?: Vec3;
      linkColors?: ManimColor[];
      showFrames?: boolean;
      showAngles?: boolean;
    } = {},
  ) {
    super();
    const base = options.basePosition ?? [-2.5, -1.5, 0];
    const colors = options.linkColors ?? [BLUE, TEAL, GREEN, ORANGE];
    const showFrames = options.showFrames ?? true;

    let curX = base[0];
    let curY = base[1];
    let cumAngle = 0;
    this.jointPositions = [[curX, curY, 0]];

    // Base pedestal
    this.add(
      new RoundedRectangle({
        width: 0.7,
        height: 0.35,
        cornerRadius: 0.08,
        fillColor: GREY_D,
        fillOpacity: 0.9,
        strokeColor: GREY_B,
        strokeWidth: 2,
      }).moveTo([curX, curY - 0.18, 0]),
    );

    for (let i = 0; i < linkLengths.length; i++) {
      cumAngle += jointAngles[i] ?? 0;
      const len = linkLengths[i];
      const nextX = curX + len * Math.cos(cumAngle);
      const nextY = curY + len * Math.sin(cumAngle);
      const start: Vec3 = [curX, curY, 0];
      const end: Vec3 = [nextX, nextY, 0];

      // Link bar
      this.add(
        new Line(start, end, {
          strokeColor: colors[i % colors.length],
          strokeWidth: 8,
          zIndex: 1,
        }),
      );

      // Joint pivot
      this.add(
        new Dot({
          point: start,
          radius: 0.14,
          color: WHITE,
          strokeColor: GREY_D,
          strokeWidth: 2,
          zIndex: 3,
        }),
      );

      curX = nextX;
      curY = nextY;
      this.jointPositions.push([curX, curY, 0]);
    }

    this.endEffector = [curX, curY, 0];

    // End effector marker + local coordinate frame
    this.add(
      new Dot({
        point: this.endEffector,
        radius: 0.15,
        color: YELLOW,
        zIndex: 4,
      }),
    );

    if (showFrames) {
      const fLen = 0.65;
      const xTip: Vec3 = [
        curX + fLen * Math.cos(cumAngle),
        curY + fLen * Math.sin(cumAngle),
        0,
      ];
      const yTip: Vec3 = [
        curX - fLen * Math.sin(cumAngle),
        curY + fLen * Math.cos(cumAngle),
        0,
      ];
      this.add(
        new Arrow(this.endEffector, xTip, {
          color: RED,
          strokeWidth: 2,
          tipLength: 0.18,
          tipWidth: 0.11,
          zIndex: 5,
        }),
        new Arrow(this.endEffector, yTip, {
          color: GREEN,
          strokeWidth: 2,
          tipLength: 0.18,
          tipWidth: 0.11,
          zIndex: 5,
        }),
      );
    }
  }
}

export interface AgentFlowNode {
  id: string;
  label: string;
  position: Vec3;
  color?: ManimColor;
  width?: number;
  height?: number;
}

export interface AgentFlowEdge {
  from: string;
  to: string;
  label?: string;
  color?: ManimColor;
  curve?: number;
}

/**
 * Directed Agent / Tool / Reasoning Flow Graph for Agentic Concepts explainers.
 */
export class AgentFlowGraph extends VGroup {
  nodeMap = new Map<string, RoundedRectangle>();
  edgePaths: VMobject[] = [];

  constructor(nodes: AgentFlowNode[], edges: AgentFlowEdge[]) {
    super();
    const posMap = new Map<string, AgentFlowNode>();

    for (const node of nodes) {
      posMap.set(node.id, node);
      const color = node.color ?? TEAL;
      const box = new RoundedRectangle({
        width: node.width ?? 2.3,
        height: node.height ?? 0.9,
        cornerRadius: 0.18,
        strokeColor: color,
        fillColor: color,
        fillOpacity: 0.18,
        strokeWidth: 2.2,
        zIndex: 2,
      }).moveTo(node.position);
      const label = new Text(node.label, {
        position: node.position,
        fontSize: 16,
        color: WHITE,
        fontWeight: 600,
      });
      label.setZIndex(3);
      this.nodeMap.set(node.id, box);
      this.add(box, label);
    }

    for (const edge of edges) {
      const fromNode = posMap.get(edge.from);
      const toNode = posMap.get(edge.to);
      if (!fromNode || !toNode) continue;

      const p0 = fromNode.position;
      const p3 = toNode.position;
      const dx = p3[0] - p0[0];
      const dy = p3[1] - p0[1];
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist;
      const uy = dy / dist;

      // Trim to node boundaries
      const padA = (fromNode.width ?? 2.3) * 0.42;
      const padB = (toNode.width ?? 2.3) * 0.42;
      const start: Vec3 = [p0[0] + ux * padA, p0[1] + uy * padA, 0];
      const end: Vec3 = [p3[0] - ux * padB, p3[1] - uy * padB, 0];

      const curve = edge.curve ?? 0;
      const midX = (start[0] + end[0]) / 2 - uy * curve;
      const midY = (start[1] + end[1]) / 2 + ux * curve;

      if (Math.abs(curve) < 0.05) {
        const arr = new Arrow(start, end, {
          color: edge.color ?? GREY_B,
          strokeWidth: 2,
          tipLength: 0.22,
          tipWidth: 0.14,
          zIndex: 1,
        });
        this.edgePaths.push(arr.shaft);
        this.add(arr);
      } else {
        const path = new VMobject({
          strokeColor: edge.color ?? GREY_B,
          strokeWidth: 2,
          fillOpacity: 0,
          zIndex: 1,
        });
        path.startNewPath(start);
        path.addCubicBezierCurveTo([midX, midY, 0], [midX, midY, 0], end);
        this.edgePaths.push(path);
        this.add(path);
      }

      if (edge.label) {
        this.add(
          new Text(edge.label, {
            position: [midX, midY + (curve >= 0 ? 0.26 : -0.26), 0],
            fontSize: 13,
            color: edge.color ?? GREY_B,
          }),
        );
      }
    }
  }
}

export { COLORMAP_3B1B };
