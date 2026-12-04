import { validate as validateUuid, version as uuidVersion } from 'uuid';
import {
  collectPlatformSubjectCodes,
  deterministicNodeId,
  deterministicProfileId,
  isLeafNodeType,
} from './catalog/seed-helpers';
import { officialCurriculumCatalog } from './official-mathematics-catalog.seed.data';

describe('Official curriculum catalog integrity', () => {
  it('contains Ontario Grade 10 Mathematics and Science profiles with valid tree hierarchies', () => {
    const shortCodes = officialCurriculumCatalog.map((p) => p.shortCode);
    expect(shortCodes).toContain('CA-ON-MATH');
    expect(shortCodes).toContain('CA-ON-SCI');

    for (const profile of officialCurriculumCatalog) {
      expect(profile.countryCode).toMatch(/^[A-Z]{2,3}$/);
      expect(profile.jurisdictionCode.length).toBeGreaterThanOrEqual(2);
      const profileId = deterministicProfileId(profile.shortCode);
      expect(profileId).toBe(deterministicProfileId(profile.shortCode));
      expect(validateUuid(profileId)).toBe(true);
      expect(uuidVersion(profileId)).toBe(7);

      const seenCodes = new Set<string>();
      const pathsByCode = new Map<string, string>();

      for (const node of profile.nodes) {
        expect(seenCodes.has(node.code)).toBe(false);
        seenCodes.add(node.code);

        expect(node.name.trim().length).toBeGreaterThan(0);
        expect(node.name.length).toBeLessThanOrEqual(300);

        const nodeId = deterministicNodeId(profile.shortCode, node.code);
        expect(validateUuid(nodeId)).toBe(true);
        expect(uuidVersion(nodeId)).toBe(7);
        let path: string;
        if (node.parentCode) {
          const parentPath = pathsByCode.get(node.parentCode);
          expect(parentPath).toBeDefined();
          path = `${parentPath}${nodeId}/`;
        } else {
          path = `/${nodeId}/`;
        }
        expect(path.length).toBeLessThanOrEqual(512);
        pathsByCode.set(node.code, path);
      }

      const subjectCodes = collectPlatformSubjectCodes(profile.nodes);
      expect(subjectCodes.length).toBeGreaterThan(0);
    }
  });

  it('includes Grade 10 learning objectives with descriptions and structured grade/courseCode fields for MPM2D, MFM2P, and SNC2D', () => {
    const onMath = officialCurriculumCatalog.find((p) => p.shortCode === 'CA-ON-MATH')!;
    const onSci = officialCurriculumCatalog.find((p) => p.shortCode === 'CA-ON-SCI')!;

    expect(onMath.nodes.some((n) => n.nodeType === 'discipline')).toBe(false);
    expect(onSci.nodes.some((n) => n.nodeType === 'discipline')).toBe(false);

    const mathGrade10 = onMath.nodes.find((n) => n.nodeType === 'grade');
    expect(mathGrade10).toMatchObject({ code: 'CA-ON-MATH-GR10', gradeNumber: 10, educationStage: 'secondary' });

    const sciGrade10 = onSci.nodes.find((n) => n.nodeType === 'grade');
    expect(sciGrade10).toMatchObject({ code: 'CA-ON-SCI-GR10', gradeNumber: 10, educationStage: 'secondary' });

    const mathCourses = onMath.nodes.filter((n) => n.nodeType === 'course');
    expect(mathCourses.map((n) => n.code)).toEqual(['CA-ON-MPM2D', 'CA-ON-MFM2P']);
    expect(mathCourses.map((n) => n.courseCode)).toEqual(['MPM2D', 'MFM2P']);
    expect(mathCourses.every((n) => n.parentCode === 'CA-ON-MATH-GR10' && n.gradeNumber === 10)).toBe(true);

    const sciCourses = onSci.nodes.filter((n) => n.nodeType === 'course');
    expect(sciCourses.map((n) => n.code)).toEqual(['CA-ON-SNC2D']);
    expect(sciCourses.map((n) => n.courseCode)).toEqual(['SNC2D']);
    expect(sciCourses.every((n) => n.parentCode === 'CA-ON-SCI-GR10' && n.gradeNumber === 10)).toBe(true);

    for (const profile of [onMath, onSci]) {
      const leaves = profile.nodes.filter((n) => isLeafNodeType(n.nodeType));
      expect(leaves.length).toBeGreaterThan(40);
      for (const leaf of leaves) {
        expect(leaf.description?.trim().length).toBeGreaterThan(10);
      }
    }
  });
});
