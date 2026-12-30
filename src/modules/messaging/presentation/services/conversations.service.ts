import { Injectable, Optional } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { PrismaService } from '@modules/shared';
import {
  CreateConversationCommand,
  SendMessageCommand,
  ToggleMessageReactionCommand,
  MarkMessagesStatusCommand,
  CloseConversationCommand,
  ReopenConversationCommand,
} from '../../application/commands';
import {
  GetUserConversationsQuery,
  GetConversationDetailQuery,
  ConversationSummaryDto,
  ConversationDetailDto,
} from '../../application/queries';
import {
  CreateConversationDto,
  SendMessageDto,
  ToggleMessageReactionDto,
} from '../dto';

@Injectable()
export class ConversationsService {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  async createConversation(
    userId: string,
    dto: CreateConversationDto,
  ): Promise<{ id: string }> {
    const participants = dto.participants.includes(userId)
      ? dto.participants
      : [userId, ...dto.participants];

    const id = await this.commandBus.execute(
      new CreateConversationCommand(
        dto.orgId,
        dto.type,
        participants,
        dto.studentId,
        dto.parentId,
        dto.classroomId,
        dto.subject,
      ),
    );

    return { id };
  }

  async getUserConversations(
    userId: string,
    orgId?: string,
  ): Promise<ConversationSummaryDto[]> {
    return this.queryBus.execute(new GetUserConversationsQuery(userId, orgId));
  }

  async listContacts(
    userId: string,
    userType: string,
    orgId?: string,
  ): Promise<
    Array<{
      id: string;
      userId?: string;
      classroomId?: string;
      name: string;
      role: string;
      group: string;
      type: 'direct' | 'group';
      conversationType: string;
      avatar?: string;
    }>
  > {
    if (!this.prisma || !orgId) return [];

    const contacts: Array<{
      id: string;
      userId?: string;
      classroomId?: string;
      name: string;
      role: string;
      group: string;
      type: 'direct' | 'group';
      conversationType: string;
      avatar?: string;
    }> = [];
    const seen = new Set<string>();
    const addDirect = (
      u: { id: string; firstName: string; lastName: string; email: string; image: string | null },
      role: string,
      group: string,
      conversationType: string,
    ) => {
      if (u.id === userId || seen.has(`d:${u.id}`)) return;
      seen.add(`d:${u.id}`);
      const fullName = `${u.firstName} ${u.lastName}`.trim();
      contacts.push({
        id: u.id,
        userId: u.id,
        name: fullName || u.email,
        role,
        group,
        type: 'direct',
        conversationType,
        avatar: u.image ?? undefined,
      });
    };

    const staffMemberships = await this.prisma.organizationMembership.findMany({
      where: { orgId, status: 'active' },
      select: { userId: true, role: true },
    });
    const callerMembership = staffMemberships.find((m) => m.userId === userId);
    const isAdmin =
      userType === 'admin' ||
      callerMembership?.role === 'OrgOwner' ||
      callerMembership?.role === 'OrgAdmin' ||
      callerMembership?.role === 'AcademicCoordinator';
    const isTeacher = Boolean(callerMembership) && !isAdmin;

    const staffUserIds = staffMemberships
      .map((m) => m.userId)
      .filter((id) => id !== userId);
    const staffUsers =
      staffUserIds.length > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: staffUserIds } },
            select: { id: true, firstName: true, lastName: true, email: true, image: true },
          })
        : [];
    const staffUserMap = new Map(staffUsers.map((u) => [u.id, u]));

    if (isAdmin || isTeacher) {
      for (const m of staffMemberships) {
        const u = staffUserMap.get(m.userId);
        if (!u) continue;
        const convType =
          m.role === 'OrgOwner' || m.role === 'OrgAdmin'
            ? 'teacher_admin'
            : 'teacher_teacher';
        addDirect(u, m.role, 'Team', convType);
      }

      const classrooms = await this.prisma.classroom.findMany({
        where: {
          orgId,
          ...(isTeacher ? { primaryTeacherId: userId } : {}),
        },
        select: { id: true, name: true },
      });
      for (const c of classrooms) {
        contacts.push({
          id: `classroom:${c.id}`,
          classroomId: c.id,
          name: c.name,
          role: 'Classroom Group',
          group: 'Groups',
          type: 'group',
          conversationType: 'classroom_group',
        });
      }

      const enrollments = await this.prisma.studentEnrollment.findMany({
        where: {
          orgId,
          status: 'active',
          ...(isTeacher
            ? { classroomId: { in: classrooms.map((c) => c.id) } }
            : {}),
        },
        select: { studentId: true },
      });
      const studentIds = Array.from(new Set(enrollments.map((e) => e.studentId)));
      if (studentIds.length > 0) {
        const students = await this.prisma.user.findMany({
          where: { id: { in: studentIds }, userType: 'student' },
          select: { id: true, firstName: true, lastName: true, email: true, image: true },
        });
        for (const s of students) {
          addDirect(s, 'Student', 'Students', 'student_teacher');
        }
      }

      // Only Admins can message parents directly
      if (isAdmin) {
        const parentLinks = await this.prisma.parentOrganizationLink.findMany({
          where: { orgId, status: 'active' },
          select: { parentProfileId: true },
        });
        if (parentLinks.length > 0) {
          const pProfiles = await this.prisma.parentProfile.findMany({
            where: { id: { in: parentLinks.map((l) => l.parentProfileId) } },
            select: { userId: true },
          });
          const pUsers = await this.prisma.user.findMany({
            where: { id: { in: pProfiles.map((p) => p.userId) } },
            select: { id: true, firstName: true, lastName: true, email: true, image: true },
          });
          for (const p of pUsers) {
            addDirect(p, 'Parent', 'Parents', 'parent_admin');
          }
        }
      }
      return contacts;
    }

    if (userType === 'parent') {
      // Parents can message academy admins (never teachers directly) and their own children
      for (const m of staffMemberships) {
        if (m.role !== 'OrgOwner' && m.role !== 'OrgAdmin') continue;
        const u = staffUserMap.get(m.userId);
        if (u) addDirect(u, m.role, 'Academy Admins', 'parent_admin');
      }
      const parentProfile = await this.prisma.parentProfile.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (parentProfile) {
        const childProfiles = await this.prisma.studentProfile.findMany({
          where: { parentId: parentProfile.id },
          select: { id: true },
        });
        if (childProfiles.length > 0) {
          const childUsers = await this.prisma.user.findMany({
            where: { id: { in: childProfiles.map((c) => c.id) } },
            select: { id: true, firstName: true, lastName: true, email: true, image: true },
          });
          for (const c of childUsers) {
            addDirect(c, 'Child', 'My Children', 'parent_student');
          }
        }
      }
      return contacts;
    }

    if (userType === 'student') {
      const enrollments = await this.prisma.studentEnrollment.findMany({
        where: { orgId, studentId: userId, status: 'active' },
        select: { classroomId: true },
      });
      const classIds = enrollments.map((e) => e.classroomId);
      if (classIds.length > 0) {
        const classrooms = await this.prisma.classroom.findMany({
          where: { id: { in: classIds } },
          select: { id: true, name: true, primaryTeacherId: true },
        });
        for (const c of classrooms) {
          contacts.push({
            id: `classroom:${c.id}`,
            classroomId: c.id,
            name: c.name,
            role: 'Classroom Group',
            group: 'Groups',
            type: 'group',
            conversationType: 'classroom_group',
          });
          const teacher = staffUserMap.get(c.primaryTeacherId);
          if (teacher) {
            addDirect(teacher, 'Teacher', 'Teachers', 'student_teacher');
          }
        }
      }
    }

    return contacts;
  }

  async getConversationDetail(
    conversationId: string,
    userId: string,
  ): Promise<ConversationDetailDto> {
    return this.queryBus.execute(
      new GetConversationDetailQuery(conversationId, userId),
    );
  }

  async sendMessage(
    conversationId: string,
    senderId: string,
    dto: SendMessageDto,
  ): Promise<{ messageId: string }> {
    const messageId = await this.commandBus.execute(
      new SendMessageCommand(
        conversationId,
        senderId,
        dto.content,
        dto.attachmentUrl,
        dto.attachments ?? [],
      ),
    );
    return { messageId };
  }

  async toggleMessageReaction(
    conversationId: string,
    messageId: string,
    userId: string,
    dto: ToggleMessageReactionDto,
  ): Promise<{ reactions: Record<string, string[]> }> {
    const reactions = await this.commandBus.execute(
      new ToggleMessageReactionCommand(
        conversationId,
        messageId,
        userId,
        dto.emoji,
      ),
    );
    return { reactions };
  }

  async markMessagesStatus(
    conversationId: string,
    userId: string,
    status: 'delivered' | 'read',
  ): Promise<{ updatedIds: string[] }> {
    const updatedIds = await this.commandBus.execute(
      new MarkMessagesStatusCommand(conversationId, userId, status),
    );
    return { updatedIds };
  }

  async closeConversation(
    conversationId: string,
    adminId: string,
  ): Promise<{ success: boolean }> {
    await this.commandBus.execute(
      new CloseConversationCommand(conversationId, adminId),
    );
    return { success: true };
  }

  async reopenConversation(
    conversationId: string,
    adminId: string,
  ): Promise<{ success: boolean }> {
    await this.commandBus.execute(
      new ReopenConversationCommand(conversationId, adminId),
    );
    return { success: true };
  }
}
