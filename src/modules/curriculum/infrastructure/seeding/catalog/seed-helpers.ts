import { v5 as uuidv5 } from 'uuid';
import type { OfficialCurriculumNodeSeed } from './types';

export const CURRICULUM_UUID_NAMESPACE = '8b51d7e0-2a6e-4f0b-9d1a-5d22e90f8d01';

export const PLATFORM_SUBJECT_DEFAULTS: Record<
  string,
  { name: string; slug: string; category: string; description: string }
> = {
  MAT: {
    name: 'Mathematics',
    slug: 'mathematics',
    category: 'Mathematics & Quantitative',
    description:
      'Number systems, arithmetic, algebra, geometry, trigonometry, probability, statistics, calculus, and quantitative problem solving.',
  },
  GSCI: {
    name: 'General & Integrated Science',
    slug: 'general-science',
    category: 'Sciences',
    description:
      'Scientific inquiry, matter, energy, living organisms, earth systems, and foundational laboratory investigation skills.',
  },
  PHY: {
    name: 'Physics',
    slug: 'physics',
    category: 'Sciences',
    description:
      'Classical mechanics, waves, optics, thermodynamics, electricity, magnetism, electronics, atomic, and nuclear physics.',
  },
  CHEM: {
    name: 'Chemistry',
    slug: 'chemistry',
    category: 'Sciences',
    description:
      'Atomic structure, stoichiometry, chemical bonding, thermodynamics, kinetics, equilibrium, organic, and analytical chemistry.',
  },
  BIO: {
    name: 'Biology',
    slug: 'biology',
    category: 'Sciences',
    description:
      'Cell biology, genetics, evolution, plant and human physiology, microbiology, biotechnology, and ecology.',
  },
  EASC: {
    name: 'Earth & Environmental Science',
    slug: 'environmental-science',
    category: 'Sciences',
    description:
      'Ecosystems, climate systems, geology, oceanography, renewable energy, conservation, and sustainability science.',
  },
  ENG: {
    name: 'English Language',
    slug: 'english-language',
    category: 'Languages & Literature',
    description:
      'Reading comprehension, grammar, vocabulary, essay composition, rhetoric, summary skills, and oral communication.',
  },
  CSC: {
    name: 'Computer Science',
    slug: 'computer-science',
    category: 'Computing & Programming',
    description:
      'Computational thinking, binary systems, computer architecture, operating systems, algorithms, networks, and software design.',
  },
};

export function deterministicProfileId(shortCode: string): string {
  return uuidv5(`profile:${shortCode.trim().toUpperCase()}`, CURRICULUM_UUID_NAMESPACE);
}

export function deterministicNodeId(shortCode: string, nodeCode: string): string {
  return uuidv5(
    `node:${shortCode.trim().toUpperCase()}:${nodeCode.trim()}`,
    CURRICULUM_UUID_NAMESPACE,
  );
}

export function isLeafNodeType(nodeType: OfficialCurriculumNodeSeed['nodeType']): boolean {
  return nodeType === 'learning_objective';
}

export function collectPlatformSubjectCodes(
  nodes: readonly OfficialCurriculumNodeSeed[],
): string[] {
  const codes = new Set<string>();
  for (const node of nodes) {
    if (node.platformSubjectCode) {
      codes.add(node.platformSubjectCode);
    }
  }
  return Array.from(codes);
}
