import { NotFoundException, Optional } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PrismaService } from '@modules/shared';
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

    const [plans, teacherCount, activeClassroomCount, studentRows] = this.prisma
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
        ])
      : [[], 0, 0, []];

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
      plans: plans.map((plan) => ({
        id: plan.id,
        subjectId: plan.subjectId,
        subjectName: subjectNameById.get(plan.subjectId) ?? 'Subject Tuition',
        name: plan.name,
        description: plan.description,
        priceAmount: plan.priceAmount,
        currency: plan.currency,
        billingInterval: plan.billingInterval,
        lessonsPerInterval: plan.lessonsPerInterval,
      })),
      teacherCount,
      studentCount: studentRows.length,
      activeClassroomCount,
    };
  }
}
