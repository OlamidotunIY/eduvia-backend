export interface InkPoint {
  x: number;
  y: number;
  t: number;
  pressure?: number;
  tiltX?: number;
  tiltY?: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface Dimensions2D {
  width: number;
  height: number;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StrokeObject {
  id: string;
  type: 'stroke';
  points: InkPoint[];
  color: string;
  width: number;
  authorType: 'teacher' | 'ai' | 'student';
  authorId: string;
  inkMode: 'original' | 'smart';
  groupId?: string;
  createdAt: string;
}

export interface TextObject {
  id: string;
  type: 'text';
  content: string;
  position: Point2D;
  dimensions: Dimensions2D;
  color?: string;
  fontSize?: number;
  createdAt: string;
}

export interface MathSolutionStep {
  stepNumber: number;
  expressionLatex: string;
  ruleApplied?: string;
  explanation?: string;
}

export interface MathExpressionObject {
  id: string;
  type: 'math_expression';
  sourceStrokeIds: string[];
  latex: string;
  verifiedByTeacher: boolean;
  boundingBox: BoundingBox;
  displayMode: 'answer_only' | 'full_working' | 'step_reveal';
  solutionSteps?: MathSolutionStep[];
  finalAnswerLatex?: string;
  revealedStepCount?: number;
  createdAt: string;
}

export interface GraphSlider {
  min: number;
  max: number;
  step: number;
  value: number;
}

export interface GraphObject {
  id: string;
  type: 'graph';
  sourceExpressionId?: string;
  equations: string[];
  viewport: {
    xMin: number;
    xMax: number;
    yMin: number;
    yMax: number;
  };
  keyPoints?: {
    xIntercepts?: Point2D[];
    yIntercept?: Point2D | null;
    vertices?: Point2D[];
    asymptotes?: string[];
  };
  sliders?: Record<string, GraphSlider>;
  showGrid: boolean;
  showTangentAtX?: number;
  position: Point2D;
  dimensions: Dimensions2D;
  createdAt: string;
}

export type WhiteboardObject =
  | StrokeObject
  | TextObject
  | MathExpressionObject
  | GraphObject;

export interface StructuredCanvasState {
  schemaVersion: 1;
  objects: Record<string, WhiteboardObject>;
  objectOrder: string[];
  legacyStrokes?: unknown[];
}

export function normalizeStructuredCanvasState(
  raw?: Record<string, any> | null,
): StructuredCanvasState {
  if (
    raw &&
    raw.schemaVersion === 1 &&
    raw.objects &&
    typeof raw.objects === 'object' &&
    Array.isArray(raw.objectOrder)
  ) {
    return {
      schemaVersion: 1,
      objects: { ...(raw.objects as Record<string, WhiteboardObject>) },
      objectOrder: [...(raw.objectOrder as string[])],
      ...(Array.isArray(raw.legacyStrokes)
        ? { legacyStrokes: raw.legacyStrokes }
        : {}),
    };
  }

  return {
    schemaVersion: 1,
    objects: {},
    objectOrder: [],
    ...(raw && Array.isArray(raw.strokes) ? { legacyStrokes: raw.strokes } : {}),
  };
}

export function upsertWhiteboardObject(
  state: StructuredCanvasState,
  obj: WhiteboardObject,
): StructuredCanvasState {
  const exists = Object.prototype.hasOwnProperty.call(state.objects, obj.id);
  return {
    ...state,
    objects: {
      ...state.objects,
      [obj.id]: obj,
    },
    objectOrder: exists ? state.objectOrder : [...state.objectOrder, obj.id],
  };
}

export function removeWhiteboardObject(
  state: StructuredCanvasState,
  objectId: string,
): StructuredCanvasState {
  if (!Object.prototype.hasOwnProperty.call(state.objects, objectId)) {
    return state;
  }
  const restObjects = { ...state.objects };
  delete restObjects[objectId];
  return {
    ...state,
    objects: restObjects,
    objectOrder: state.objectOrder.filter((id) => id !== objectId),
  };
}

export function updateGraphSliderValue(
  state: StructuredCanvasState,
  objectId: string,
  param: string,
  value: number,
): StructuredCanvasState {
  const target = state.objects[objectId];
  if (!target || target.type !== 'graph') {
    return state;
  }
  const existingSlider = target.sliders?.[param];
  if (!existingSlider) {
    return state;
  }
  const clamped = Math.min(existingSlider.max, Math.max(existingSlider.min, value));
  return upsertWhiteboardObject(state, {
    ...target,
    sliders: {
      ...target.sliders,
      [param]: {
        ...existingSlider,
        value: clamped,
      },
    },
  });
}
