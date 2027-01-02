export type DiagramUnit = 'cm' | 'm' | 'km' | 'mm' | 'ft' | 'in' | 'units';

export interface RightTriangleDiagramSpec {
  diagramType: 'right_triangle';
  defaultUnit?: DiagramUnit;
  rightAngleVertexIndex?: 0 | 1 | 2;
  showLabels?: boolean;
  showTrigRoles?: boolean;
  variables: Record<string, string>;
  angleSymbols?: [string, string];
  aspectRatio?: number;
}

export type TriangleKind = 'isosceles' | 'equilateral' | 'scalene' | 'acute' | 'obtuse';

export interface TriangleDiagramSpec {
  diagramType: 'triangle';
  triangleKind: TriangleKind;
  defaultUnit?: DiagramUnit;
  vertices: [string, string, string];
  sides?: { ab?: string; bc?: string; ac?: string };
  angles?: { a?: string; b?: string; c?: string };
  equalSideMarks?: Array<'ab' | 'bc' | 'ac'>;
  altitude?: {
    fromVertex: 0 | 1 | 2;
    label?: string;
    footLabel?: string;
  };
  parallelMarks?: Array<'ab' | 'bc' | 'ac'>;
  showLabels?: boolean;
}

export interface SimilarTrianglesDiagramSpec {
  diagramType: 'similar_triangles';
  triangles: [TriangleDiagramSpec | RightTriangleDiagramSpec, TriangleDiagramSpec | RightTriangleDiagramSpec];
  scaleFactor?: string;
  correspondingLabels?: Array<[string, string]>;
}

export type QuadrilateralShape =
  | 'square'
  | 'rectangle'
  | 'parallelogram'
  | 'trapezoid'
  | 'rhombus'
  | 'kite'
  | 'regular_ngon';

export interface PolygonDiagramSpec {
  diagramType: 'quadrilateral' | 'polygon';
  shape: QuadrilateralShape;
  sideCount?: number;
  defaultUnit?: DiagramUnit;
  vertices?: string[];
  sides?: Record<string, string>;
  angles?: Record<string, string>;
  diagonals?: Array<{ from: number; to: number; label?: string }>;
  equalSideMarks?: number[][];
  parallelMarks?: number[][];
  rightAngleIndices?: number[];
  heightLabel?: string;
}

export interface CircleDiagramSpec {
  diagramType: 'circle';
  defaultUnit?: DiagramUnit;
  centerLabel?: string;
  radiusLabel?: string;
  diameterLabel?: string;
  chords?: Array<{ label?: string; length?: string }>;
  tangents?: Array<{ label?: string }>;
  sectors?: Array<{ angleDeg: number; label?: string; shaded?: boolean }>;
  arcAngles?: Array<{ label: string; kind: 'central' | 'inscribed' }>;
}

export interface ParallelLinesDiagramSpec {
  diagramType: 'parallel_lines';
  lineCount?: 2 | 3;
  transversalAngleDeg: number;
  angleLabels: Record<string, string>;
  knownAngles?: Record<string, number>;
}

export interface NumberLineInterval {
  from?: number;
  to?: number;
  openStart?: boolean;
  openEnd?: boolean;
  arrowLeft?: boolean;
  arrowRight?: boolean;
  label?: string;
}

export interface NumberLineDiagramSpec {
  diagramType: 'number_line';
  min: number;
  max: number;
  step?: number;
  intervals?: NumberLineInterval[];
  points?: Array<{ value: number; label?: string; open?: boolean }>;
}

export interface VectorDiagramSpec {
  diagramType: 'vector_diagram';
  vectors: Array<{
    label: string;
    magnitude?: string;
    angleDeg: number;
    origin?: [number, number];
    color?: string;
  }>;
  showAxes?: boolean;
  showBearing?: boolean;
  defaultUnit?: string;
}

export type Solid3DKind =
  | 'cuboid'
  | 'cube'
  | 'cylinder'
  | 'cone'
  | 'sphere'
  | 'triangular_prism'
  | 'pyramid';

export interface Solid3DDiagramSpec {
  diagramType: 'solid_3d';
  solid: Solid3DKind;
  defaultUnit?: DiagramUnit;
  dimensions: Record<string, string>;
  showHiddenEdges?: boolean;
}

export interface CoordinatePlaneDiagramSpec {
  diagramType: 'coordinate_plane';
  equations: string[];
  xMin?: number;
  xMax?: number;
  yMin?: number;
  yMax?: number;
  points?: Array<{ x: number; y: number; label?: string }>;
  segments?: Array<{ from: [number, number]; to: [number, number]; label?: string; dashed?: boolean }>;
  shadedRegions?: Array<{ description: string; color?: string }>;
}

// ── Tier 2: Structured Data & Science Diagrams ──────────────────────────────
export interface BarChartDiagramSpec {
  diagramType: 'bar_chart' | 'histogram';
  title?: string;
  xLabel?: string;
  yLabel?: string;
  bars: Array<{ label: string; value: number }>;
}

export interface PieChartDiagramSpec {
  diagramType: 'pie_chart';
  title?: string;
  slices: Array<{ label: string; value: number; color?: string }>;
}

export interface BoxPlotDiagramSpec {
  diagramType: 'box_plot';
  axisLabel?: string;
  groups: Array<{
    label?: string;
    min: number;
    q1: number;
    median: number;
    q3: number;
    max: number;
  }>;
}

export interface VennDiagramSpec {
  diagramType: 'venn_diagram';
  sets: 2 | 3;
  labels: string[];
  regionCounts: Record<string, number | string>;
  universalLabel?: string;
}

export interface CircuitDiagramSpec {
  diagramType: 'circuit';
  layout: 'series' | 'parallel' | 'mixed';
  components: Array<{
    kind: 'battery' | 'resistor' | 'bulb' | 'switch' | 'ammeter' | 'voltmeter';
    label?: string;
    value?: string;
    branch?: number;
  }>;
}

export interface RayOpticsDiagramSpec {
  diagramType: 'ray_optics';
  element: 'convex_lens' | 'concave_lens' | 'plane_mirror' | 'concave_mirror' | 'convex_mirror';
  focalLength?: string;
  objectDistance?: string;
  objectHeight?: string;
  defaultUnit?: DiagramUnit;
}

// ── Tier 3: Cropped Textbook Figure Asset ───────────────────────────────────
export interface ImageAssetDiagramSpec {
  diagramType: 'image_asset';
  url: string;
  width: number;
  height: number;
  altText: string;
  caption?: string;
  sourceRef: string;
  pageNumber: number;
  bbox?: [number, number, number, number];
}

export type QuestionBoardDiagramSpec =
  | RightTriangleDiagramSpec
  | TriangleDiagramSpec
  | SimilarTrianglesDiagramSpec
  | PolygonDiagramSpec
  | CircleDiagramSpec
  | ParallelLinesDiagramSpec
  | NumberLineDiagramSpec
  | VectorDiagramSpec
  | Solid3DDiagramSpec
  | CoordinatePlaneDiagramSpec
  | BarChartDiagramSpec
  | PieChartDiagramSpec
  | BoxPlotDiagramSpec
  | VennDiagramSpec
  | CircuitDiagramSpec
  | RayOpticsDiagramSpec
  | ImageAssetDiagramSpec;

export interface QuestionBoardSolutionGraphSpec {
  equations: string[];
  xMin?: number;
  xMax?: number;
  yMin?: number;
  yMax?: number;
}

export interface StructuredSolutionStep {
  equation: string;
  reason?: string;
  label?: string;
}

export type QuestionSolutionStep = string | StructuredSolutionStep;

export type QuestionAnswerOrigin = 'textbook' | 'solved_from_example_method';

export interface QuestionBoardPayload {
  sourceRef: string;
  solutionSteps: QuestionSolutionStep[];
  finalAnswer: string;
  answerOrigin?: QuestionAnswerOrigin;
  exampleMethodRef?: string;
  diagram?: QuestionBoardDiagramSpec | null;
  diagrams?: QuestionBoardDiagramSpec[];
  solutionGraph?: QuestionBoardSolutionGraphSpec | null;
}

function parseNumericMeasure(value?: string): number | null {
  if (!value) return null;
  const match = value.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

/** Validates basic geometric/asset invariants before seeding a diagram payload. */
export function validateDiagramSpec(spec: QuestionBoardDiagramSpec): string[] {
  const errors: string[] = [];

  if (spec.diagramType === 'triangle') {
    const ab = parseNumericMeasure(spec.sides?.ab);
    const bc = parseNumericMeasure(spec.sides?.bc);
    const ac = parseNumericMeasure(spec.sides?.ac);
    if (ab !== null && bc !== null && ac !== null) {
      if (ab <= 0 || bc <= 0 || ac <= 0) {
        errors.push('Triangle side lengths must be positive.');
      } else if (ab + bc <= ac || ab + ac <= bc || bc + ac <= ab) {
        errors.push(`Triangle inequality violated: (${ab}, ${bc}, ${ac}).`);
      }
    }
    const a = parseNumericMeasure(spec.angles?.a);
    const b = parseNumericMeasure(spec.angles?.b);
    const c = parseNumericMeasure(spec.angles?.c);
    if (a !== null && b !== null && c !== null) {
      const sum = a + b + c;
      if (Math.abs(sum - 180) > 1) {
        errors.push(`Triangle interior angles must sum to 180° (got ${sum}°).`);
      }
    }
  } else if (spec.diagramType === 'image_asset') {
    if (!spec.url?.trim()) errors.push('image_asset requires a non-empty url.');
    if (!spec.altText?.trim()) errors.push('image_asset requires non-empty altText.');
    if (spec.width < 50 || spec.height < 50) {
      errors.push(`image_asset dimensions too small (${spec.width}x${spec.height}).`);
    }
  } else if (spec.diagramType === 'box_plot') {
    for (const g of spec.groups) {
      if (!(g.min <= g.q1 && g.q1 <= g.median && g.median <= g.q3 && g.q3 <= g.max)) {
        errors.push(`box_plot ordering invalid: ${JSON.stringify(g)}`);
      }
    }
  } else if (spec.diagramType === 'number_line') {
    if (spec.min >= spec.max) {
      errors.push(`number_line min (${spec.min}) must be < max (${spec.max}).`);
    }
  }

  return errors;
}
