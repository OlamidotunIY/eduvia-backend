import { PrismaService } from '@modules/shared';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PlatformSubjectTaxonomyDto } from './get-platform-subjects-taxonomy.dto';
import { GetPlatformSubjectsTaxonomyQuery } from './get-platform-subjects-taxonomy.query';

@QueryHandler(GetPlatformSubjectsTaxonomyQuery)
export class GetPlatformSubjectsTaxonomyHandler
  implements
    IQueryHandler<GetPlatformSubjectsTaxonomyQuery, PlatformSubjectTaxonomyDto[]>
{
  constructor(private readonly prisma: PrismaService) {}

  async execute(
    query: GetPlatformSubjectsTaxonomyQuery,
  ): Promise<PlatformSubjectTaxonomyDto[]> {
    const subjects = await this.prisma.platformSubject.findMany({
      where: {
        isActive: true,
        ...(query.category ? { category: query.category } : {}),
      },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        topics: {
          where: { isActive: true },
          orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
          include: {
            subtopics: {
              where: { isActive: true },
              orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
              include: {
                objectives: {
                  where: { isActive: true },
                  orderBy: [{ displayOrder: 'asc' }],
                },
              },
            },
          },
        },
      },
    });

    return subjects.map((subject) => ({
      id: subject.id,
      name: subject.name,
      shortCode: subject.shortCode,
      slug: subject.slug,
      category: subject.category,
      description: subject.description,
      displayOrder: subject.displayOrder,
      featured: subject.featured,
      topics: subject.topics.map((topic) => ({
        id: topic.id,
        code: topic.code,
        name: topic.name,
        slug: topic.slug,
        description: topic.description,
        displayOrder: topic.displayOrder,
        subtopics: topic.subtopics.map((subtopic) => ({
          id: subtopic.id,
          code: subtopic.code,
          name: subtopic.name,
          slug: subtopic.slug,
          description: subtopic.description,
          levelBand: subtopic.levelBand,
          displayOrder: subtopic.displayOrder,
          objectives: subtopic.objectives.map((obj) => ({
            id: obj.id,
            code: obj.code,
            statement: obj.statement,
            bloomLevel: obj.bloomLevel,
            displayOrder: obj.displayOrder,
          })),
        })),
      })),
    }));
  }
}
