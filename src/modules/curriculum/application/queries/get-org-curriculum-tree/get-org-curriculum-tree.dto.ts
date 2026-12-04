export interface OrganizationCurriculumTreeNodeDto {
  id: string;
  curriculumId: string;
  parentNodeId: string | null;
  nodeType: string;
  name: string;
  code: string | null;
  description: string | null;
  gradeLevel: string | null;
  gradeNumber: number | null;
  courseCode: string | null;
  educationStage: string | null;
  depth: number;
  path: string;
  isLeaf: boolean;
  isActive: boolean;
  children: OrganizationCurriculumTreeNodeDto[];
}
