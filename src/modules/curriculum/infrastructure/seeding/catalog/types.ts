export type CurriculumSeedNodeType =
  | 'keystage'
  | 'grade'
  | 'discipline'
  | 'course'
  | 'subject'
  | 'strand'
  | 'topic'
  | 'learning_objective';

export interface OfficialCurriculumNodeSeed {
  code: string;
  name: string;
  nodeType: CurriculumSeedNodeType;
  gradeLevel?: string;
  gradeNumber?: number;
  courseCode?: string;
  educationStage?: string;
  description?: string;
  parentCode?: string;
  platformSubjectCode?: string;
}

export interface OfficialCurriculumProfileSeed {
  shortCode: string;
  name: string;
  countryCode: string;
  jurisdictionCode: string;
  authority: string;
  description: string;
  version: string;
  sourceUrl: string;
  nodes: OfficialCurriculumNodeSeed[];
}
