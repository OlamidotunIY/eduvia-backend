import { NodeType } from '../../domain';

export class CreateCurriculumNodeDto {
  parentNodeId?: string | null;
  nodeType!: NodeType;
  name!: string;
  code?: string | null;
  description?: string | null;
  gradeLevel?: string | null;
  gradeNumber?: number | null;
  courseCode?: string | null;
  educationStage?: string | null;
  isActive?: boolean;
}
