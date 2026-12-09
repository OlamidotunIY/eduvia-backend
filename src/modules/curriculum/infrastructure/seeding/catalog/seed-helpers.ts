import { createHash } from 'node:crypto';
import type { OfficialCurriculumNodeSeed } from './types';

function deterministicUuidV7(name: string, namespace: string): string {
  const namespaceBytes = Buffer.from(namespace.replace(/-/g, ''), 'hex');
  const hash = createHash('sha256')
    .update(namespaceBytes)
    .update(name, 'utf8')
    .digest();
  // Set RFC 9562 UUIDv7 version nibble (7) and variant bits (10xx) so
  // BaseEntityId / uuid.version(id) === 7 passes across domain reconstitution.
  hash[6] = (hash[6] & 0x0f) | 0x70;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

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
  return deterministicUuidV7(
    `profile:${shortCode.trim().toUpperCase()}`,
    CURRICULUM_UUID_NAMESPACE,
  );
}

export function deterministicNodeId(shortCode: string, nodeCode: string): string {
  return deterministicUuidV7(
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
