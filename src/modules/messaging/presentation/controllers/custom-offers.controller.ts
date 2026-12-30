/**
 * Purpose:
 *   REST endpoints for admin-authored Custom Tuition/Enrollment Offers embedded
 *   inside messaging conversations.
 *
 * Responsibilities:
 *   - `POST /custom-offers`: org admins create offers and optionally drop an
 *     inline offer message into the target conversation.
 *   - `GET /custom-offers`: list offers visible to the caller (scoped by org or conversation).
 *   - `GET /custom-offers/:id`: fetch offer details with classroom/org/student metadata.
 *   - `POST /custom-offers/:id/accept`: target parent accepts, links to org, and enrolls students.
 *   - `POST /custom-offers/:id/decline`: target parent declines the offer.
 *   - `POST /custom-offers/:id/cancel`: org admin cancels a pending offer.
 *
 * Non-responsibilities:
 *   - Does not bypass Stripe checkout for paid offers (payments integrate via billing).
 */

import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { randomUUID } from 'node:crypto';
import {
  AuthGuard,
  CurrentUser,
  PrismaService,
  type CurrentUserPayload,
} from '@modules/shared';
import { EnrollStudentCommand } from '../../../classroom/application/commands/enroll-student/enroll-student.command';

class CreateCustomOfferDto {
  orgId!: string;
  conversationId?: string;
  parentUserId!: string;
  classroomId!: string;
  studentIds?: string[];
  title!: string;
  description?: string;
  priceAmount!: number;
  currency!: string;
  billingInterval!: string;
  lessonsPerWeek?: number;
  isWaived?: boolean;
  expiresAt?: string;
}

const ADMIN_ROLES = new Set([
  'OrgOwner',
  'OrgAdmin',
  'AcademicCoordinator',
]);

@Controller('custom-offers')
@UseGuards(AuthGuard)
export class CustomOffersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly commandBus: CommandBus,
  ) {}

  private async isOrgAdmin(orgId: string, userId: string): Promise<boolean> {
    const membership = await this.prisma.organizationMembership.findFirst({
      where: { orgId, userId, status: 'active' },
      select: { role: true },
    });
    return Boolean(membership && ADMIN_ROLES.has(membership.role));
  }

  @Post()
  async createOffer(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateCustomOfferDto,
  ) {
    const userId = user.userId ?? (user as { id?: string }).id ?? '';
    if (!dto.orgId || !dto.parentUserId || !dto.classroomId || !dto.title?.trim()) {
      throw new BadRequestException(
        'orgId, parentUserId, classroomId, and title are required.',
      );
    }
    if (!dto.currency?.trim()) {
      throw new BadRequestException('currency is required.');
    }
    if (!dto.billingInterval?.trim()) {
      throw new BadRequestException('billingInterval is required.');
    }
    if (!(await this.isOrgAdmin(dto.orgId, userId))) {
      throw new ForbiddenException(
        'Only organization admins can create custom offers.',
      );
    }

    const classroom = await this.prisma.classroom.findFirst({
      where: { id: dto.classroomId, orgId: dto.orgId },
      select: { id: true, name: true },
    });
    if (!classroom) {
      throw new NotFoundException('Classroom not found in this organization.');
    }

    const offerId = randomUUID();
    const isWaived = Boolean(dto.isWaived);
    const priceAmount = isWaived ? 0 : Math.max(0, Math.round(Number(dto.priceAmount) || 0));
    const lessonsPerWeek = Math.max(1, Math.round(Number(dto.lessonsPerWeek) || 1));
    const currency = dto.currency.trim().toUpperCase();
    const billingInterval = dto.billingInterval.trim().toLowerCase();
    const studentIds = Array.isArray(dto.studentIds) ? dto.studentIds : [];
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;

    let messageId: string | null = null;
    if (dto.conversationId) {
      messageId = randomUUID();
      await this.prisma.message.create({
        data: {
          id: messageId,
          conversationId: dto.conversationId,
          senderId: userId,
          content: `<p>Sent a custom enrollment offer: <strong>${dto.title.trim()}</strong></p>`,
          attachments: [
            {
              type: 'custom_offer',
              offerId,
              title: dto.title.trim(),
              classroomName: classroom.name,
              priceAmount,
              currency,
              billingInterval,
              lessonsPerWeek,
              isWaived,
              status: 'pending',
            },
          ],
          status: 'sent',
        },
      });
      await this.prisma.conversation.update({
        where: { id: dto.conversationId },
        data: { lastMessageAt: new Date() },
      });
    }

    const created = await this.prisma.customOffer.create({
      data: {
        id: offerId,
        orgId: dto.orgId,
        conversationId: dto.conversationId ?? null,
        messageId,
        createdByUserId: userId,
        parentUserId: dto.parentUserId,
        classroomId: dto.classroomId,
        studentIds,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        priceAmount,
        currency,
        billingInterval,
        lessonsPerWeek,
        isWaived,
        status: 'pending',
        expiresAt,
      },
    });

    return { ...created, classroomName: classroom.name };
  }

  @Get()
  async listOffers(
    @CurrentUser() user: CurrentUserPayload,
    @Query('orgId') orgId?: string,
    @Query('conversationId') conversationId?: string,
  ) {
    const userId = user.userId ?? (user as { id?: string }).id ?? '';
    const adminInOrg = orgId ? await this.isOrgAdmin(orgId, userId) : false;

    const offers = await this.prisma.customOffer.findMany({
      where: {
        ...(conversationId ? { conversationId } : {}),
        ...(orgId ? { orgId } : {}),
        ...(adminInOrg ? {} : { parentUserId: userId }),
      },
      orderBy: { createdAt: 'desc' },
    });

    const classIds = Array.from(new Set(offers.map((o) => o.classroomId)));
    const classrooms =
      classIds.length > 0
        ? await this.prisma.classroom.findMany({
            where: { id: { in: classIds } },
            select: { id: true, name: true },
          })
        : [];
    const classNameMap = new Map(classrooms.map((c) => [c.id, c.name]));

    return offers.map((o) => ({
      ...o,
      classroomName: classNameMap.get(o.classroomId) ?? null,
    }));
  }

  @Get(':id')
  async getOffer(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const userId = user.userId ?? (user as { id?: string }).id ?? '';
    const offer = await this.prisma.customOffer.findUnique({ where: { id } });
    if (!offer) throw new NotFoundException('Custom offer not found.');

    const canView =
      offer.parentUserId === userId ||
      (await this.isOrgAdmin(offer.orgId, userId));
    if (!canView) {
      throw new ForbiddenException('You do not have access to this offer.');
    }

    const [classroom, org] = await Promise.all([
      this.prisma.classroom.findUnique({
        where: { id: offer.classroomId },
        select: { name: true },
      }),
      this.prisma.organization.findUnique({
        where: { id: offer.orgId },
        select: { name: true },
      }),
    ]);

    return {
      ...offer,
      classroomName: classroom?.name ?? null,
      orgName: org?.name ?? null,
    };
  }

  @Post(':id/accept')
  async acceptOffer(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() body: { studentIds?: string[] },
  ) {
    const userId = user.userId ?? (user as { id?: string }).id ?? '';
    const offer = await this.prisma.customOffer.findUnique({ where: { id } });
    if (!offer) throw new NotFoundException('Custom offer not found.');
    if (offer.parentUserId !== userId) {
      throw new ForbiddenException('Only the recipient parent can accept this offer.');
    }
    if (offer.status !== 'pending') {
      throw new BadRequestException(`Offer is already ${offer.status}.`);
    }
    if (offer.expiresAt && offer.expiresAt.getTime() < Date.now()) {
      await this.prisma.customOffer.update({
        where: { id },
        data: { status: 'expired' },
      });
      throw new BadRequestException('This offer has expired.');
    }

    let parent = await this.prisma.parentProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!parent) {
      parent = await this.prisma.parentProfile.create({
        data: { id: randomUUID(), userId },
        select: { id: true },
      });
    }
    await this.prisma.parentOrganizationLink.upsert({
      where: {
        parentProfileId_orgId: { parentProfileId: parent.id, orgId: offer.orgId },
      },
      create: {
        id: randomUUID(),
        parentProfileId: parent.id,
        orgId: offer.orgId,
        status: 'active',
        source: 'custom_offer',
      },
      update: { status: 'active' },
    });
    await this.prisma.user.updateMany({
      where: { id: userId, activeOrganizationId: null },
      data: { activeOrganizationId: offer.orgId },
    });

    const targetStudentIds = Array.isArray(body?.studentIds) && body.studentIds.length > 0
      ? body.studentIds
      : Array.isArray(offer.studentIds)
        ? (offer.studentIds as string[])
        : [];
    for (const studentId of targetStudentIds) {
      if (typeof studentId === 'string' && studentId.trim()) {
        await this.commandBus.execute(
          new EnrollStudentCommand({
            classroomId: offer.classroomId,
            studentId: studentId.trim(),
            orgId: offer.orgId,
            actorUserId: userId,
            enforceTeacherOwnership: false,
          }),
        );
      }
    }

    const updated = await this.prisma.customOffer.update({
      where: { id },
      data: { status: 'accepted', respondedAt: new Date() },
    });
    return updated;
  }

  @Post(':id/decline')
  async declineOffer(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const userId = user.userId ?? (user as { id?: string }).id ?? '';
    const offer = await this.prisma.customOffer.findUnique({ where: { id } });
    if (!offer) throw new NotFoundException('Custom offer not found.');
    if (offer.parentUserId !== userId) {
      throw new ForbiddenException('Only the recipient parent can decline this offer.');
    }
    if (offer.status !== 'pending') {
      throw new BadRequestException(`Offer is already ${offer.status}.`);
    }
    return this.prisma.customOffer.update({
      where: { id },
      data: { status: 'declined', respondedAt: new Date() },
    });
  }

  @Post(':id/cancel')
  async cancelOffer(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const userId = user.userId ?? (user as { id?: string }).id ?? '';
    const offer = await this.prisma.customOffer.findUnique({ where: { id } });
    if (!offer) throw new NotFoundException('Custom offer not found.');
    if (!(await this.isOrgAdmin(offer.orgId, userId))) {
      throw new ForbiddenException('Only organization admins can cancel this offer.');
    }
    if (offer.status !== 'pending') {
      throw new BadRequestException(`Offer is already ${offer.status}.`);
    }
    return this.prisma.customOffer.update({
      where: { id },
      data: { status: 'cancelled' },
    });
  }
}
