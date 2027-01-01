import { ForbiddenException, Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PrismaService } from '@modules/shared';
import { SelectActiveOrganizationCommand } from './select-active-organization.command';
import { SelectActiveOrganizationResult } from './select-active-organization.result';
import { IOrganizationMembershipRepository } from '../../../domain/repository';

@CommandHandler(SelectActiveOrganizationCommand)
export class SelectActiveOrganizationHandler implements ICommandHandler<SelectActiveOrganizationCommand, SelectActiveOrganizationResult> {
  constructor(
    private readonly organizationMembershipRepository: IOrganizationMembershipRepository,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  async execute(command: SelectActiveOrganizationCommand): Promise<SelectActiveOrganizationResult> {
    const { payload } = command;

    const membership = await this.organizationMembershipRepository.findByOrgIdAndUserId(
      payload.organizationId,
      payload.userId,
    );
    if (membership && membership.isActive()) {
      membership.selectAsActive(payload.correlationId);
      await this.organizationMembershipRepository.save(membership);
      if (this.prisma) {
        // Persist synchronously so an immediate GET /me after switching
        // organizations always reflects the newly selected organization
        // without racing the async outbox/BullMQ worker.
        await this.prisma.user.update({
          where: { id: payload.userId },
          data: { activeOrganizationId: payload.organizationId },
        });
      }
      return {
        organizationId: payload.organizationId,
      };
    }

    if (this.prisma) {
      const parent = await this.prisma.parentProfile.findUnique({
        where: { userId: payload.userId },
        select: { id: true },
      });
      if (parent) {
        const link = await this.prisma.parentOrganizationLink.findUnique({
          where: {
            parentProfileId_orgId: {
              parentProfileId: parent.id,
              orgId: payload.organizationId,
            },
          },
          select: { status: true },
        });
        if (link && link.status === 'active') {
          await this.prisma.user.update({
            where: { id: payload.userId },
            data: { activeOrganizationId: payload.organizationId },
          });
          return {
            organizationId: payload.organizationId,
          };
        }
      }
    }

    throw new ForbiddenException(
      'You are not an active member or linked parent of this organization',
    );
  }
}
