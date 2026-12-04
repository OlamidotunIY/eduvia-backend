import { NotFoundException, Optional } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PrismaService } from '@modules/shared';
import { TeacherPortfolioService } from '../../../../user/presentation/services';
import { GetMarketplaceOrganizationDetailQuery } from './get-marketplace-organization-detail.query';
import { MarketplaceOrganizationDetailDTO } from '../list-marketplace-organizations/list-marketplace-organizations.payload';
import {
  IOrganizationRepository,
  IOrganizationSubjectRepository,
} from '../../../domain/repository';
import { OrganizationId } from '../../../domain';

@QueryHandler(GetMarketplaceOrganizationDetailQuery)
export class GetMarketplaceOrganizationDetailHandler
  implements
    IQueryHandler<GetMarketplaceOrganizationDetailQuery, MarketplaceOrganizationDetailDTO>
{
  constructor(
    private readonly organizationRepository: IOrganizationRepository,
    @Optional()
    private readonly orgSubjectRepository?: IOrganizationSubjectRepository,
    @Optional()
    private readonly prisma?: PrismaService,
    @Optional()
    private readonly teacherPortfolioService?: TeacherPortfolioService,
  ) {}

  async execute(
    query: GetMarketplaceOrganizationDetailQuery,
  ): Promise<MarketplaceOrganizationDetailDTO> {
    const key = query.slugOrId.trim();
    let organization = await this.organizationRepository.findBySlug(key);
    if (!organization) {
      try {
        organization = await this.organizationRepository.findById(
          OrganizationId.from(key),
        );
      } catch {
        organization = null;
      }
    }

    if (!organization || !organization.isActive() || !organization.marketplaceListed) {
      throw new NotFoundException('Organization not found on marketplace');
    }

    const orgId = organization.getId();

    const subjects = this.orgSubjectRepository
      ? await this.orgSubjectRepository.findActiveSubjectsByOrganizationId(orgId)
      : [];

    const subjectNameById = new Map(
      subjects.map((subject) => [subject.getId(), subject.name]),
    );

    const [
      plans,
      teacherCount,
      activeClassroomCount,
      studentRows,
      memberRows,
    ] = this.prisma
      ? await Promise.all([
          this.prisma.subscriptionPlan.findMany({
            where: { orgId, isActive: true },
            orderBy: { priceAmount: 'asc' },
          }),
          this.prisma.organizationMembership.count({
            where: { orgId, status: 'active' },
          }),
          this.prisma.classroom.count({
            where: { orgId, status: 'active' },
          }),
          this.prisma.studentEnrollment.findMany({
            where: { orgId, status: 'active' },
            select: { studentId: true },
            distinct: ['studentId'],
          }),
          this.prisma.organizationMembership?.findMany
            ? this.prisma.organizationMembership.findMany({
                where: { orgId, status: 'active' },
                select: { userId: true },
                take: 12,
              })
            : Promise.resolve([]),
        ])
      : [[], 0, 0, [], []];

    const ownerId =
      typeof organization.ownerId === 'string' && organization.ownerId.trim()
        ? organization.ownerId.trim()
        : null;
    const memberUserIds = memberRows
      .map((row) => row.userId)
      .filter((id): id is string => typeof id === 'string' && id.trim().length > 0);
    const portfolioIds = Array.from(
      new Set([...(ownerId ? [ownerId] : []), ...memberUserIds]),
    );

    const portfolioMap =
      this.teacherPortfolioService && portfolioIds.length > 0
        ? await this.teacherPortfolioService.getTeacherProfilesMap(portfolioIds)
        : new Map();

    const founder = ownerId ? (portfolioMap.get(ownerId) ?? null) : null;
    const teachers = memberUserIds
      .map((uid) => portfolioMap.get(uid))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    return {
      id: orgId,
      name: organization.name,
      slug: organization.slug,
      description: organization.description,
      logoUrl: organization.logoUrl,
      coverImageUrl: organization.coverImageUrl,
      marketplaceFaqs: organization.marketplaceFaqs,
      websiteUrl: organization.websiteUrl,
      country: organization.country,
      supportedCountries: organization.supportedCountries,
      timezone: organization.timezone,
      status: organization.status,
      marketplaceListed: organization.marketplaceListed,
      acceptingTeachers: organization.acceptingTeachers,
      acceptingTeachersFor: organization.acceptingTeachersFor.map((id) =>
        id.toString(),
      ),
      subjects: subjects.map((subject) => ({
        id: subject.getId(),
        name: subject.name,
        description: subject.description,
      })),
      plans: plans.map((plan) => {
        const parsedSubjectIds = Array.isArray(plan.subjectIds)
          ? (plan.subjectIds as unknown[]).filter(
              (x): x is string => typeof x === 'string',
            )
          : plan.subjectId
            ? [plan.subjectId]
            : [];
        const subjectName = plan.appliesToAllSubjects
          ? 'All Subjects'
          : (plan.subjectId ? subjectNameById.get(plan.subjectId) : undefined) ??
            (parsedSubjectIds
              .map((sid) => subjectNameById.get(sid))
              .filter(Boolean)
              .join(', ') ||
              'Subject Tuition');

        return {
          id: plan.id,
          subjectId: plan.subjectId,
          appliesToAllSubjects: plan.appliesToAllSubjects,
          subjectIds: parsedSubjectIds,
          subjectName,
          name: plan.name,
          description: plan.description,
          priceAmount: plan.priceAmount,
          currency: plan.currency,
          billingInterval: plan.billingInterval,
          lessonsPerWeek: plan.lessonsPerWeek,
          lessonsPerInterval: plan.lessonsPerInterval,
          pricePerLesson:
            plan.lessonsPerInterval > 0
              ? Math.round(plan.priceAmount / plan.lessonsPerInterval)
              : plan.priceAmount,
          defaultFormat: plan.defaultFormat,
          allowOneOnOneUpgrade: plan.allowOneOnOneUpgrade,
          oneOnOneUpgradeAmount: plan.oneOnOneUpgradeAmount,
          allowExtraLessons: plan.allowExtraLessons,
          maxExtraLessonsPerWeek: plan.maxExtraLessonsPerWeek,
        };
      }),
      teacherCount,
      studentCount: studentRows.length,
      activeClassroomCount,
      founder,
      teachers,
    };
  }
}
