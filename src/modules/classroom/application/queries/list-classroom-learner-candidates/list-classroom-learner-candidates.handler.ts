import { Optional } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  IOrganizationQueryPort,
  IUserQueryPort,
  PrismaService,
  UserType,
} from '@modules/shared';
import {
  ClassroomNotFoundError,
  IClassroomRepository,
  IStudentEnrollmentRepository,
} from '../../../domain';
import { ClassroomLearnerCandidateDTO } from './list-classroom-learner-candidates.dto';
import { ListClassroomLearnerCandidatesQuery } from './list-classroom-learner-candidates.query';

@QueryHandler(ListClassroomLearnerCandidatesQuery)
export class ListClassroomLearnerCandidatesHandler implements IQueryHandler<
  ListClassroomLearnerCandidatesQuery,
  ClassroomLearnerCandidateDTO[]
> {
  constructor(
    private readonly classroomRepository: IClassroomRepository,
    private readonly enrollmentRepository: IStudentEnrollmentRepository,
    private readonly organizationQueryPort: IOrganizationQueryPort,
    private readonly userQueryPort: IUserQueryPort,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  async execute(
    query: ListClassroomLearnerCandidatesQuery,
  ): Promise<ClassroomLearnerCandidateDTO[]> {
    const classroom = await this.classroomRepository.findById(
      query.classroomId,
    );
    if (!classroom || classroom.orgId !== query.orgId)
      throw new ClassroomNotFoundError();

    const [memberIds, enrollments] = await Promise.all([
      this.organizationQueryPort.getActiveMemberUserIds(query.orgId),
      this.enrollmentRepository.findByClassroomId(query.classroomId),
    ]);
    const enrolledIds = new Set(
      enrollments
        .filter((enrollment) => enrollment.status === 'active')
        .map((enrollment) => enrollment.studentId),
    );

    const candidateIds = new Set<string>(memberIds);
    if (this.prisma) {
      const [parentLinks, orgSubscriptions, orgEnrollments, acceptedInvites] =
        await Promise.all([
          this.prisma.parentOrganizationLink.findMany({
            where: { orgId: query.orgId, status: 'active' },
            select: { parentProfileId: true },
          }),
          this.prisma.parentSubscription.findMany({
            where: { orgId: query.orgId },
            select: { studentId: true },
          }),
          this.prisma.studentEnrollment.findMany({
            where: { orgId: query.orgId },
            select: { studentId: true },
          }),
          this.prisma.parentEnrollmentInvitation.findMany({
            where: {
              orgId: query.orgId,
              status: 'accepted',
              enrolledStudentId: { not: null },
            },
            select: { enrolledStudentId: true },
          }),
        ]);

      const parentProfileIds = parentLinks.map((link) => link.parentProfileId);
      if (parentProfileIds.length > 0) {
        const linkedChildren = await this.prisma.studentProfile.findMany({
          where: { parentId: { in: parentProfileIds } },
          select: { id: true },
        });
        for (const child of linkedChildren) candidateIds.add(child.id);
      }
      for (const sub of orgSubscriptions) candidateIds.add(sub.studentId);
      for (const enr of orgEnrollments) candidateIds.add(enr.studentId);
      for (const inv of acceptedInvites) {
        if (inv.enrolledStudentId) candidateIds.add(inv.enrolledStudentId);
      }
    }

    const users = await Promise.all(
      Array.from(candidateIds)
        .filter((id) => !enrolledIds.has(id))
        .map((id) => this.userQueryPort.getUserById(id)),
    );
    return users
      .filter(
        (user): user is NonNullable<typeof user> =>
          user?.userType === UserType.STUDENT && user.status === 'active',
      )
      .map((user) => ({
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        image: user.image,
      }));
  }
}
