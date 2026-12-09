import { Optional } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PrismaService } from '@modules/shared';
import { ListMarketplaceOrganizationsQuery } from './list-marketplace-organizations.query';
import {
  MarketplaceOrganizationDTO,
  MarketplaceStartingPriceDTO,
} from './list-marketplace-organizations.payload';
import {
  IOrganizationRepository,
  IOrganizationSubjectRepository,
} from '../../../domain/repository';

@QueryHandler(ListMarketplaceOrganizationsQuery)
export class ListMarketplaceOrganizationsHandler
  implements IQueryHandler<ListMarketplaceOrganizationsQuery, MarketplaceOrganizationDTO[]>
{
  constructor(
    private readonly organizationRepository: IOrganizationRepository,
    @Optional()
    private readonly orgSubjectRepository?: IOrganizationSubjectRepository,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  async execute(
    query: ListMarketplaceOrganizationsQuery,
  ): Promise<MarketplaceOrganizationDTO[]> {
    const allOrganizations = await this.organizationRepository.findMarketplaceListings();
    const filterCountry = query.country?.trim().toUpperCase();
    const organizations = filterCountry
      ? allOrganizations.filter((org) =>
          org.supportedCountries.length > 0
            ? org.supportedCountries.includes(filterCountry)
            : org.country.trim().toUpperCase() === filterCountry,
        )
      : allOrganizations;
    if (organizations.length === 0) return [];

    const orgIds = organizations.map((org) => org.getId());

    const [plans, memberCounts, activeEnrollments] = this.prisma
      ? await Promise.all([
          this.prisma.subscriptionPlan.findMany({
            where: { orgId: { in: orgIds }, isActive: true },
            select: {
              orgId: true,
              priceAmount: true,
              currency: true,
              billingInterval: true,
              lessonsPerInterval: true,
            },
            orderBy: { priceAmount: 'asc' },
          }),
          this.prisma.organizationMembership.groupBy({
            by: ['orgId'],
            where: { orgId: { in: orgIds }, status: 'active' },
            _count: { _all: true },
          }),
          this.prisma.studentEnrollment.findMany({
            where: { orgId: { in: orgIds }, status: 'active' },
            select: { orgId: true, studentId: true },
            distinct: ['orgId', 'studentId'],
          }),
        ])
      : [[], [], []];

    const plansByOrg = new Map<
      string,
      { count: number; startingPrice: MarketplaceStartingPriceDTO | null }
    >();
    for (const plan of plans) {
      const current = plansByOrg.get(plan.orgId);
      if (!current) {
        plansByOrg.set(plan.orgId, {
          count: 1,
          startingPrice: {
            amount: plan.priceAmount,
            currency: plan.currency,
            billingInterval: plan.billingInterval,
            lessonsPerInterval: plan.lessonsPerInterval,
          },
        });
      } else {
        current.count += 1;
      }
    }

    const teacherCountByOrg = new Map<string, number>(
      memberCounts.map((row) => [row.orgId, row._count._all]),
    );

    const studentCountByOrg = new Map<string, number>();
    for (const enrollment of activeEnrollments) {
      studentCountByOrg.set(
        enrollment.orgId,
        (studentCountByOrg.get(enrollment.orgId) ?? 0) + 1,
      );
    }

    return Promise.all(
      organizations.map(async (organization) => {
        const orgId = organization.getId();
        const subjects = this.orgSubjectRepository
          ? (
              await this.orgSubjectRepository.findActiveSubjectsByOrganizationId(orgId)
            ).map((subject) => ({
              id: subject.getId(),
              name: subject.name,
              description: subject.description,
            }))
          : undefined;

        const planMeta = plansByOrg.get(orgId);
        const acceptingFor = Array.isArray(organization.acceptingTeachersFor)
          ? organization.acceptingTeachersFor.map((id) => id.toString())
          : undefined;

        return {
          id: orgId,
          name: organization.name,
          slug: organization.slug,
          description: organization.description,
          logoUrl: organization.logoUrl,
          coverImageUrl: organization.coverImageUrl,
          websiteUrl: organization.websiteUrl,
          country: organization.country,
          supportedCountries: organization.supportedCountries,
          timezone: organization.timezone,
          acceptingTeachers: organization.acceptingTeachers,
          ...(subjects !== undefined ? { subjects } : {}),
          ...(this.prisma
            ? {
                acceptingTeachersFor: acceptingFor ?? [],
                teacherCount: teacherCountByOrg.get(orgId) ?? 0,
                studentCount: studentCountByOrg.get(orgId) ?? 0,
                activePlansCount: planMeta?.count ?? 0,
                startingPrice: planMeta?.startingPrice ?? null,
              }
            : {}),
        };
      }),
    );
  }
}
