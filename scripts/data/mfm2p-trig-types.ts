export interface QuestionBoardDiagramSpec {
  diagramType: 'right_triangle';
  defaultUnit?: 'cm' | 'm' | 'km' | 'mm' | 'ft' | 'units';
  rightAngleVertexIndex?: 0 | 1 | 2;
  showLabels?: boolean;
  showTrigRoles?: boolean;
  variables: Record<string, string>;
  angleSymbols?: [string, string];
  aspectRatio?: number;
}

export interface QuestionBoardSolutionGraphSpec {
  equations: string[];
  xMin?: number;
  xMax?: number;
  yMin?: number;
  yMax?: number;
}

export interface QuestionBoardPayload {
  sourceRef: string;
  solutionSteps: string[];
  finalAnswer: string;
  diagram?: QuestionBoardDiagramSpec | null;
  solutionGraph?: QuestionBoardSolutionGraphSpec | null;
}

export interface SeedTrigQuestion {
  slug: string;
  curriculumCode:
    | 'CA-ON-MFM2P.MT.2.1'
    | 'CA-ON-MFM2P.MT.2.2'
    | 'CA-ON-MFM2P.MT.2.3'
    | 'CA-ON-MFM2P.MT.2.4';
  type: 'short_answer' | 'long_answer';
  difficultyLevel: 1 | 2 | 3 | 4 | 5;
  maxMarks: number;
  stem: string;
  tags: string[];
  boardPayload: QuestionBoardPayload;
}
