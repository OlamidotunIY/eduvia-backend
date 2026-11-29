import { PrismaService } from '@modules/shared';
import { GetPlatformSubjectsTaxonomyHandler } from './get-platform-subjects-taxonomy.handler';
import { GetPlatformSubjectsTaxonomyQuery } from './get-platform-subjects-taxonomy.query';

describe('GetPlatformSubjectsTaxonomyHandler', () => {
  it('maps active subjects with nested topics, subtopics, and objectives in display order', async () => {
    const prisma = {
      platformSubject: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'sub-1',
            name: 'Mathematics',
            shortCode: 'MAT',
            slug: 'mathematics',
            category: 'Mathematics & Quantitative',
            description: 'Core math.',
            displayOrder: 10,
            featured: true,
            topics: [
              {
                id: 'top-1',
                code: 'ALG',
                name: 'Algebra',
                slug: 'algebra',
                description: 'Equations and expressions.',
                displayOrder: 1,
                subtopics: [
                  {
                    id: 'subt-1',
                    code: 'LIN_EQ',
                    name: 'Linear Equations',
                    slug: 'linear-equations',
                    description: 'One-variable equations.',
                    levelBand: 'Lower Secondary',
                    displayOrder: 1,
                    objectives: [
                      {
                        id: 'obj-1',
                        code: 'OBJ_01',
                        statement: 'Solve linear equations in one variable.',
                        bloomLevel: 'Apply',
                        displayOrder: 1,
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ]),
      },
    } as unknown as PrismaService;

    const handler = new GetPlatformSubjectsTaxonomyHandler(prisma);
    const result = await handler.execute(new GetPlatformSubjectsTaxonomyQuery());

    expect(result).toHaveLength(1);
    expect(result[0]?.shortCode).toBe('MAT');
    expect(result[0]?.topics[0]?.name).toBe('Algebra');
    expect(result[0]?.topics[0]?.subtopics[0]?.name).toBe('Linear Equations');
    expect(result[0]?.topics[0]?.subtopics[0]?.objectives[0]?.code).toBe('OBJ_01');
  });
});
