import { canadaCurricula, type OfficialCurriculumProfileSeed } from './catalog';

export type {
  CurriculumSeedNodeType,
  OfficialCurriculumNodeSeed,
  OfficialCurriculumProfileSeed,
} from './catalog';

/**
 * Platform-owned official curriculum catalog.
 * Canada (starting with Ontario Grade 10 Mathematics and Science) lives under
 * `./catalog/ca/...` so provinces, grades, subjects, and countries expand cleanly.
 */
export const officialCurriculumCatalog: OfficialCurriculumProfileSeed[] = [
  ...canadaCurricula,
  {
    shortCode: 'GB-ENG-NC-MATH',
    name: 'National Curriculum in England: Mathematics',
    countryCode: 'GB',
    jurisdictionCode: 'GB-ENG',
    authority: 'Department for Education',
    description:
      'Platform-owned National Curriculum in England: Mathematics catalogue. Source-backed headings only.',
    version: '2013 (updated 2021)',
    sourceUrl:
      'https://www.gov.uk/government/publications/national-curriculum-in-england-mathematics-programmes-of-study',
    nodes: [
      { code: 'GB-ENG-KS3', name: 'Key Stage 3', nodeType: 'keystage', gradeLevel: 'Years 7-9' },
      { code: 'GB-ENG-KS3-MAT', name: 'Mathematics', nodeType: 'discipline', parentCode: 'GB-ENG-KS3', platformSubjectCode: 'MAT' },
      { code: 'GB-ENG-KS3-MAT-COURSE', name: 'Mathematics', nodeType: 'course', gradeLevel: 'Years 7-9', parentCode: 'GB-ENG-KS3-MAT' },
      { code: 'GB-ENG-KS3-NUM', name: 'Number', nodeType: 'strand', parentCode: 'GB-ENG-KS3-MAT-COURSE' },
      { code: 'GB-ENG-KS3-ALG', name: 'Algebra', nodeType: 'strand', parentCode: 'GB-ENG-KS3-MAT-COURSE' },
      { code: 'GB-ENG-KS3-RATIO', name: 'Ratio, proportion and rates of change', nodeType: 'strand', parentCode: 'GB-ENG-KS3-MAT-COURSE' },
      { code: 'GB-ENG-KS3-GEO', name: 'Geometry and measures', nodeType: 'strand', parentCode: 'GB-ENG-KS3-MAT-COURSE' },
      { code: 'GB-ENG-KS3-PROB', name: 'Probability', nodeType: 'strand', parentCode: 'GB-ENG-KS3-MAT-COURSE' },
      { code: 'GB-ENG-KS3-STAT', name: 'Statistics', nodeType: 'strand', parentCode: 'GB-ENG-KS3-MAT-COURSE' },
      { code: 'GB-ENG-KS4', name: 'Key Stage 4', nodeType: 'keystage', gradeLevel: 'Years 10-11' },
      { code: 'GB-ENG-KS4-MAT', name: 'Mathematics', nodeType: 'discipline', parentCode: 'GB-ENG-KS4', platformSubjectCode: 'MAT' },
      { code: 'GB-ENG-KS4-MAT-COURSE', name: 'Mathematics', nodeType: 'course', gradeLevel: 'Years 10-11', parentCode: 'GB-ENG-KS4-MAT' },
      { code: 'GB-ENG-KS4-NUM', name: 'Number', nodeType: 'strand', parentCode: 'GB-ENG-KS4-MAT-COURSE' },
      { code: 'GB-ENG-KS4-ALG', name: 'Algebra', nodeType: 'strand', parentCode: 'GB-ENG-KS4-MAT-COURSE' },
      { code: 'GB-ENG-KS4-RATIO', name: 'Ratio, proportion and rates of change', nodeType: 'strand', parentCode: 'GB-ENG-KS4-MAT-COURSE' },
      { code: 'GB-ENG-KS4-GEO', name: 'Geometry and measures', nodeType: 'strand', parentCode: 'GB-ENG-KS4-MAT-COURSE' },
      { code: 'GB-ENG-KS4-PROB', name: 'Probability', nodeType: 'strand', parentCode: 'GB-ENG-KS4-MAT-COURSE' },
      { code: 'GB-ENG-KS4-STAT', name: 'Statistics', nodeType: 'strand', parentCode: 'GB-ENG-KS4-MAT-COURSE' },
    ],
  },
  {
    shortCode: 'NG-NERDC-MATH',
    name: 'Nigeria Mathematics Curriculum',
    countryCode: 'NG',
    jurisdictionCode: 'NG',
    authority: 'Nigerian Educational Research and Development Council',
    description:
      'Platform-owned Nigeria Mathematics Curriculum catalogue. Source-backed headings only.',
    version: 'New Revised Senior Secondary Education Curriculum',
    sourceUrl:
      'https://nerdc.gov.ng/content_manager/new_senior_curriculum_home.html',
    nodes: [
      { code: 'NG-SSEC', name: 'Senior Secondary Education', nodeType: 'keystage', gradeLevel: 'SSS 1-3' },
      { code: 'NG-SSEC-MAT', name: 'Mathematics', nodeType: 'discipline', parentCode: 'NG-SSEC', platformSubjectCode: 'MAT' },
      { code: 'NG-SSEC-MAT-SS1', name: 'Mathematics', nodeType: 'course', gradeLevel: 'SSS 1', parentCode: 'NG-SSEC-MAT' },
    ],
  },
];

export const officialMathematicsCatalog = officialCurriculumCatalog;
