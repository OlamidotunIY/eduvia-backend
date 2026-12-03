export type CurriculumSeedNodeType =
  | 'keystage'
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
