import { Optional } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PrismaService } from '@modules/shared';
import { GetMyTeacherApplicationsQuery } from './get-my-teacher-applications.query';
import { MyTeacherApplicationDTO } from './get-my-teacher-applications.dto';
import { ITeacherApplicationRepository } from '../../../domain/repository';
import { ApplicationSubjectDTO } from '../get-teacher-applications/get-teacher-applications.dto';

@QueryHandler(GetMyTeacherApplicationsQuery)
export class GetMyTeacherApplicationsHandler
  implements
    IQueryHandler<GetMyTeacherApplicationsQuery, MyTeacherApplicationDTO[]>
{
  constructor(
    private readonly teacherApplicationRepository: ITeacherApplicationRepository,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  async execute(
    query: GetMyTeacherApplicationsQuery,
  ): Promise<MyTeacherApplicationDTO[]> {
    const applications =
      await this.teacherApplicationRepository.findAllByApplicantUserId(
        query.applicantUserId,
      );

    if (applications.length === 0) return [];

    const orgIds = Array.from(
      new Set(applications.map((app) => app.orgId.toString())),
    );

    const [orgs, subjects] = this.prisma
      ? await Promise.all([
          this.prisma.organization.findMany({
            where: { id: { in: orgIds } },
            select: {
              id: true,
              name: true,
              slug: true,
              logoUrl: true,
              country: true,
            },
          }),
          this.prisma.organizationSubject.findMany({
            where: { orgId: { in: orgIds } },
            select: { id: true, orgId: true, name: true },
          }),
        ])
      : [[], []];

    const orgById = new Map(orgs.map((org) => [org.id, org]));
    const subjectsByOrg = new Map<string, Map<string, ApplicationSubjectDTO>>();

    for (const subject of subjects) {
      let map = subjectsByOrg.get(subject.orgId);
      if (!map) {
        map = new Map<string, ApplicationSubjectDTO>();
        subjectsByOrg.set(subject.orgId, map);
      }
      const item: ApplicationSubjectDTO = { id: subject.id, name: subject.name };
      map.set(subject.id, item);
      map.set(subject.name.trim().toLowerCase(), item);
    }

    return applications.map((app) => {
      const orgId = app.orgId.toString();
      const org = orgById.get(orgId);
      const subjectLookup = subjectsByOrg.get(orgId);

      const appliedSubjectDetails: ApplicationSubjectDTO[] =
        app.appliedSubjects.map((raw) => {
          const trimmed = String(raw).trim();
          return (
            subjectLookup?.get(trimmed) ??
            subjectLookup?.get(trimmed.toLowerCase()) ?? {
              id: trimmed,
              name: trimmed,
            }
          );
        });

      return {
        id: app.getId(),
        orgId,
        orgName: org?.name ?? 'Organization',
        orgSlug: org?.slug ?? orgId,
        orgLogoUrl: org?.logoUrl ?? null,
        orgCountry: org?.country ?? null,
        appliedSubjects: app.appliedSubjects,
        appliedSubjectDetails,
        status: app.status,
        rejectionReason: app.rejectionReason,
        coverLetter: app.coverLetter,
        qualifications: app.qualifications,
        reviewedAt: app.reviewedAt,
        createdAt: app.createdAt,
        updatedAt: app.updatedAt,
      };
    });
  }
}
