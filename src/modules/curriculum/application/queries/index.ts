export * from './list-curricula';
export * from './get-curriculum-by-id';
export * from './get-curriculum-tree';
export * from './list-curriculum-nodes';
export * from './get-curriculum-node-by-id';
export * from './search-curriculum-nodes';
export * from './list-platform-subjects';
export * from './get-platform-subjects-taxonomy';
export * from './resolve-student-curriculum';
export * from './get-org-curriculum-overview';
export * from './get-org-curriculum-tree';
export * from './search-org-curriculum-nodes';

import { ListCurriculaHandler } from './list-curricula';
import { GetCurriculumByIdHandler } from './get-curriculum-by-id';
import { GetCurriculumTreeHandler } from './get-curriculum-tree';
import { ListCurriculumNodesHandler } from './list-curriculum-nodes';
import { GetCurriculumNodeByIdHandler } from './get-curriculum-node-by-id';
import { SearchCurriculumNodesHandler } from './search-curriculum-nodes';
import { ListPlatformSubjectsHandler } from './list-platform-subjects';
import { GetPlatformSubjectsTaxonomyHandler } from './get-platform-subjects-taxonomy';
import { ResolveStudentCurriculumHandler } from './resolve-student-curriculum';
import { GetOrganizationCurriculumOverviewHandler } from './get-org-curriculum-overview';
import { GetOrganizationCurriculumTreeHandler } from './get-org-curriculum-tree';
import { SearchOrganizationCurriculumNodesHandler } from './search-org-curriculum-nodes';

export const CURRICULUM_QUERY_HANDLERS = [
  ListCurriculaHandler,
  GetCurriculumByIdHandler,
  GetCurriculumTreeHandler,
  ListCurriculumNodesHandler,
  GetCurriculumNodeByIdHandler,
  SearchCurriculumNodesHandler,
  ListPlatformSubjectsHandler,
  GetPlatformSubjectsTaxonomyHandler,
  ResolveStudentCurriculumHandler,
  GetOrganizationCurriculumOverviewHandler,
  GetOrganizationCurriculumTreeHandler,
  SearchOrganizationCurriculumNodesHandler,
];
