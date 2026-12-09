import { ontarioCurricula } from './ca/on';
import type { OfficialCurriculumProfileSeed } from './types';

export type {
  CurriculumSeedNodeType,
  OfficialCurriculumNodeSeed,
  OfficialCurriculumProfileSeed,
} from './types';
export { ontarioCurricula, ontarioMathematicsCurriculum, ontarioScienceCurriculum } from './ca/on';

export const canadaCurricula: OfficialCurriculumProfileSeed[] = [
  ...ontarioCurricula,
];
