import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import type { LessonStatus, ReportStatus } from '@generated/prisma/client';
import { PrismaService } from '@modules/shared';
import {
  TeacherAccomplishment,
  TeacherProfile,
  UserId,
} from '../../domain';
import { ITeacherProfileRepository } from '../../domain/repository';
import { UpdateTeacherProfileDto } from '../dto';

export interface TeacherCareerStatsView {
  completedLessonsCount: number;
  teachingHours: number;
  studentsTaughtCount: number;
  academiesCount: number;
  reportsSubmittedCount: number;
  averageRating: number | null;
}

export interface TeacherAffiliatedAcademyView {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  country: string;
  role: string;
}

export interface TeacherPublicProfileView {
  userId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  avatarUrl: string | null;
  headline: string | null;
  bio: string | null;
  qualification: string;
  yearOfExperience: number;
  subjects: string[];
  accomplishments: TeacherAccomplishment[];
  careerStats: TeacherCareerStatsView;
  affiliations: TeacherAffiliatedAcademyView[];
  memberSince: string;
}

const COMPLETED_LESSON_STATUSES: LessonStatus[] = [
  'COMPLETED',
  'MARKING',
  'REPORTED',
  'ARCHIVED',
];

const SUBMITTED_REPORT_STATUSES: ReportStatus[] = [
  'submitted',
  'archived',
];

function parseSubjects(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseAccomplishments(raw: unknown): TeacherAccomplishment[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object',
    )
    .map((item) => ({
      title: typeof item.title === 'string' ? item.title.trim() : '',
      issuer: typeof item.issuer === 'string' ? item.issuer.trim() || null : null,
      year: typeof item.year === 'string' ? item.year.trim() || null : null,
    }))
    .filter((item) => item.title.length > 0);
}

@Injectable()
export class TeacherPortfolioService {
  constructor(
    @Optional() private readonly prisma?: PrismaService,
    @Optional() private readonly teacherProfileRepository?: ITeacherProfileRepository,
  ) {}

  async getMyTeacherProfile(userId: string): Promise<TeacherPublicProfileView> {
    const profile = await this.buildProfileView(userId, false);
    if (!profile) {
      throw new NotFoundException('User account not found');
    }
    return profile;
  }

  async updateMyTeacherProfile(
    userId: string,
    dto: UpdateTeacherProfileDto,
  ): Promise<TeacherPublicProfileView> {
    const user = await this.prisma?.user?.findUnique?.({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) {
      throw new NotFoundException('User account not found');
    }

    if (this.teacherProfileRepository) {
      let profile = await this.teacherProfileRepository.findByUserId(
        UserId.from(userId),
      );
      if (!profile) {
        profile = TeacherProfile.create({
          userId: UserId.from(userId),
          headline: dto.headline ?? null,
          bio: dto.bio ?? null,
          qualification: dto.qualification?.trim() ?? '',
          yearOfExperience: dto.yearOfExperience ?? 0,
          subjects: dto.subjects ?? [],
          accomplishments: dto.accomplishments ?? [],
        });
      } else {
        profile.updatePortfolio({
          headline: dto.headline,
          bio: dto.bio,
          qualification: dto.qualification,
          yearOfExperience: dto.yearOfExperience,
          subjects: dto.subjects,
          accomplishments: dto.accomplishments,
        });
      }
      await this.teacherProfileRepository.save(profile);
    }

    return this.getMyTeacherProfile(userId);
  }

  async getPublicTeacherProfile(userId: string): Promise<TeacherPublicProfileView> {
    const profile = await this.buildProfileView(userId, true);
    if (!profile) {
      throw new NotFoundException('Educator profile not found');
    }
    return profile;
  }

  async getTeacherProfilesMap(
    userIds: string[],
  ): Promise<Map<string, TeacherPublicProfileView>> {
    const uniqueIds = Array.from(
      new Set(userIds.map((id) => id.trim()).filter(Boolean)),
    );
    const result = new Map<string, TeacherPublicProfileView>();
    if (uniqueIds.length === 0 || !this.prisma) {
      return result;
    }

    const [users, teacherProfiles, statsMap, affiliationsMap] = await Promise.all([
      this.prisma.user?.findMany
        ? this.prisma.user.findMany({
            where: { id: { in: uniqueIds } },
            select: {
              id: true,
              firstName: true,
              lastName: true,
              image: true,
              createdAt: true,
            },
          })
        : Promise.resolve([]),
      this.prisma.teacherProfile?.findMany
        ? this.prisma.teacherProfile.findMany({
            where: { userId: { in: uniqueIds } },
          })
        : Promise.resolve([]),
      this.getCareerStatsMap(uniqueIds),
      this.getPublicAffiliationsMap(uniqueIds),
    ]);

    const profileByUserId = new Map(
      teacherProfiles.map((profile) => [profile.userId, profile]),
    );

    for (const user of users) {
      const tp = profileByUserId.get(user.id);
      const fullName = `${user.firstName} ${user.lastName}`.trim() || 'Educator';
      result.set(user.id, {
        userId: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName,
        avatarUrl: tp?.avatarUrl ?? user.image ?? null,
        headline: tp?.headline ?? null,
        bio: tp?.bio ?? null,
        qualification: tp?.qualification ?? '',
        yearOfExperience: tp?.yearOfExperience ?? 0,
        subjects: parseSubjects(tp?.subjects),
        accomplishments: parseAccomplishments(tp?.accomplishments),
        careerStats: statsMap.get(user.id) ?? {
          completedLessonsCount: 0,
          teachingHours: 0,
          studentsTaughtCount: 0,
          academiesCount: 0,
          reportsSubmittedCount: 0,
          averageRating: null,
        },
        affiliations: affiliationsMap.get(user.id) ?? [],
        memberSince: user.createdAt.toISOString(),
      });
    }

    return result;
  }

  async getCareerStatsMap(
    userIds: string[],
  ): Promise<Map<string, TeacherCareerStatsView>> {
    const uniqueIds = Array.from(
      new Set(userIds.map((id) => id.trim()).filter(Boolean)),
    );
    const statsMap = new Map<string, TeacherCareerStatsView>();
    for (const id of uniqueIds) {
      statsMap.set(id, {
        completedLessonsCount: 0,
        teachingHours: 0,
        studentsTaughtCount: 0,
        academiesCount: 0,
        reportsSubmittedCount: 0,
        averageRating: null,
      });
    }
    if (uniqueIds.length === 0 || !this.prisma) {
      return statsMap;
    }

    const [lessons, reports, memberships, ownedOrgs, classrooms] =
      await Promise.all([
        this.prisma.lesson?.findMany
          ? this.prisma.lesson.findMany({
              where: {
                status: { in: COMPLETED_LESSON_STATUSES },
                OR: [
                  { teacherId: { in: uniqueIds } },
                  { coverTeacherId: { in: uniqueIds } },
                ],
              },
              select: {
                teacherId: true,
                coverTeacherId: true,
                classroomId: true,
                orgId: true,
                durationMins: true,
              },
            })
          : Promise.resolve([]),
        this.prisma.lessonReport?.findMany
          ? this.prisma.lessonReport.findMany({
              where: {
                teacherId: { in: uniqueIds },
                status: { in: SUBMITTED_REPORT_STATUSES },
              },
              select: {
                teacherId: true,
                studentId: true,
                overallRating: true,
                orgId: true,
              },
            })
          : Promise.resolve([]),
        this.prisma.organizationMembership?.findMany
          ? this.prisma.organizationMembership.findMany({
              where: {
                userId: { in: uniqueIds },
                status: 'active',
              },
              select: { userId: true, orgId: true },
            })
          : Promise.resolve([]),
        this.prisma.organization?.findMany
          ? this.prisma.organization.findMany({
              where: {
                ownerId: { in: uniqueIds },
                status: 'active',
              },
              select: { id: true, ownerId: true },
            })
          : Promise.resolve([]),
        this.prisma.classroom?.findMany
          ? this.prisma.classroom.findMany({
              where: { primaryTeacherId: { in: uniqueIds } },
              select: { id: true, primaryTeacherId: true },
            })
          : Promise.resolve([]),
      ]);

    const classroomIds = new Set<string>();
    const classroomIdsByTeacher = new Map<string, Set<string>>();
    const ensureClassroomSet = (uid: string) => {
      let set = classroomIdsByTeacher.get(uid);
      if (!set) {
        set = new Set<string>();
        classroomIdsByTeacher.set(uid, set);
      }
      return set;
    };

    for (const c of classrooms) {
      classroomIds.add(c.id);
      if (uniqueIds.includes(c.primaryTeacherId)) {
        ensureClassroomSet(c.primaryTeacherId).add(c.id);
      }
    }

    const lessonStatsByTeacher = new Map<
      string,
      { count: number; totalMins: number; orgIds: Set<string> }
    >();
    const ensureLessonStats = (uid: string) => {
      let entry = lessonStatsByTeacher.get(uid);
      if (!entry) {
        entry = { count: 0, totalMins: 0, orgIds: new Set<string>() };
        lessonStatsByTeacher.set(uid, entry);
      }
      return entry;
    };

    for (const lesson of lessons) {
      const assignedTeacher =
        lesson.coverTeacherId && uniqueIds.includes(lesson.coverTeacherId)
          ? lesson.coverTeacherId
          : lesson.teacherId;
      if (!uniqueIds.includes(assignedTeacher)) continue;

      const entry = ensureLessonStats(assignedTeacher);
      entry.count += 1;
      entry.totalMins += lesson.durationMins ?? 0;
      if (lesson.orgId) entry.orgIds.add(lesson.orgId);
      if (lesson.classroomId) {
        classroomIds.add(lesson.classroomId);
        ensureClassroomSet(assignedTeacher).add(lesson.classroomId);
      }
    }

    const enrollments =
      classroomIds.size > 0 && this.prisma.studentEnrollment?.findMany
        ? await this.prisma.studentEnrollment.findMany({
            where: {
              classroomId: { in: Array.from(classroomIds) },
            },
            select: { classroomId: true, studentId: true },
          })
        : [];

    const studentsByClassroom = new Map<string, string[]>();
    for (const enrollment of enrollments) {
      const list = studentsByClassroom.get(enrollment.classroomId) ?? [];
      list.push(enrollment.studentId);
      studentsByClassroom.set(enrollment.classroomId, list);
    }

    for (const uid of uniqueIds) {
      const lessonData = lessonStatsByTeacher.get(uid);
      const completedLessonsCount = lessonData?.count ?? 0;
      const teachingHours =
        Math.round((((lessonData?.totalMins ?? 0) / 60) + Number.EPSILON) * 10) / 10;

      const studentIds = new Set<string>();
      for (const cid of classroomIdsByTeacher.get(uid) ?? []) {
        for (const sid of studentsByClassroom.get(cid) ?? []) {
          studentIds.add(sid);
        }
      }

      let reportsSubmittedCount = 0;
      let ratingSum = 0;
      let ratingCount = 0;
      const orgIds = new Set<string>(lessonData?.orgIds ?? []);

      for (const report of reports) {
        if (report.teacherId !== uid) continue;
        reportsSubmittedCount += 1;
        if (report.studentId) studentIds.add(report.studentId);
        if (report.orgId) orgIds.add(report.orgId);
        if (typeof report.overallRating === 'number') {
          ratingSum += report.overallRating;
          ratingCount += 1;
        }
      }

      for (const m of memberships) {
        if (m.userId === uid) orgIds.add(m.orgId);
      }
      for (const org of ownedOrgs) {
        if (org.ownerId === uid) orgIds.add(org.id);
      }

      statsMap.set(uid, {
        completedLessonsCount,
        teachingHours,
        studentsTaughtCount: studentIds.size,
        academiesCount: orgIds.size,
        reportsSubmittedCount,
        averageRating:
          ratingCount > 0
            ? Math.round(((ratingSum / ratingCount) + Number.EPSILON) * 10) / 10
            : null,
      });
    }

    return statsMap;
  }

  private async getPublicAffiliationsMap(
    userIds: string[],
  ): Promise<Map<string, TeacherAffiliatedAcademyView[]>> {
    const map = new Map<string, TeacherAffiliatedAcademyView[]>();
    for (const id of userIds) map.set(id, []);
    if (!this.prisma) return map;

    const [memberships, ownedOrgs] = await Promise.all([
      this.prisma.organizationMembership?.findMany
        ? this.prisma.organizationMembership.findMany({
            where: { userId: { in: userIds }, status: 'active' },
            select: { userId: true, orgId: true, role: true },
          })
        : Promise.resolve([]),
      this.prisma.organization?.findMany
        ? this.prisma.organization.findMany({
            where: {
              ownerId: { in: userIds },
              status: 'active',
              marketplaceListed: true,
            },
            select: {
              id: true,
              ownerId: true,
              name: true,
              slug: true,
              logoUrl: true,
              country: true,
            },
          })
        : Promise.resolve([]),
    ]);

    const membershipOrgIds = Array.from(
      new Set(memberships.map((m) => m.orgId).filter(Boolean)),
    );
    const listedOrgs =
      membershipOrgIds.length > 0 && this.prisma.organization?.findMany
        ? await this.prisma.organization.findMany({
            where: {
              id: { in: membershipOrgIds },
              status: 'active',
              marketplaceListed: true,
            },
            select: {
              id: true,
              name: true,
              slug: true,
              logoUrl: true,
              country: true,
            },
          })
        : [];
    const orgById = new Map(listedOrgs.map((org) => [org.id, org]));

    const seenByUser = new Map<string, Set<string>>();
    const pushOrg = (
      uid: string,
      org: TeacherAffiliatedAcademyView,
    ) => {
      const seen = seenByUser.get(uid) ?? new Set<string>();
      if (seen.has(org.id)) return;
      seen.add(org.id);
      seenByUser.set(uid, seen);
      const list = map.get(uid) ?? [];
      list.push(org);
      map.set(uid, list);
    };

    for (const org of ownedOrgs) {
      pushOrg(org.ownerId, {
        id: org.id,
        name: org.name,
        slug: org.slug,
        logoUrl: org.logoUrl,
        country: org.country,
        role: 'Founder & Lead Educator',
      });
    }

    for (const membership of memberships) {
      const org = orgById.get(membership.orgId);
      if (!org) continue;
      const roleLabel =
        membership.role === 'OrgOwner'
          ? 'Founder & Lead Educator'
          : membership.role === 'OrgAdmin' || membership.role === 'LeadTeacher'
            ? 'Lead Educator'
            : membership.role === 'TeachingAssistant'
              ? 'Teaching Assistant'
              : 'Educator';
      pushOrg(membership.userId, {
        id: org.id,
        name: org.name,
        slug: org.slug,
        logoUrl: org.logoUrl,
        country: org.country,
        role: roleLabel,
      });
    }

    return map;
  }

  private async buildProfileView(
    userId: string,
    requirePublicEducator: boolean,
  ): Promise<TeacherPublicProfileView | null> {
    if (!this.prisma?.user?.findUnique) return null;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        userType: true,
        firstName: true,
        lastName: true,
        image: true,
        createdAt: true,
      },
    });
    if (!user) return null;

    const map = await this.getTeacherProfilesMap([userId]);
    const view = map.get(userId) ?? null;
    if (!view) return null;

    if (requirePublicEducator) {
      const isEducator =
        user.userType === 'teacher' ||
        user.userType === 'admin' ||
        view.qualification.length > 0 ||
        view.affiliations.length > 0 ||
        view.careerStats.completedLessonsCount > 0;
      if (!isEducator) return null;
    }

    return view;
  }
}
