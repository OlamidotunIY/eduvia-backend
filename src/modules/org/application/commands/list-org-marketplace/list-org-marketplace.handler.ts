import { Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IOrganizationAuthorizationQueryPort, PrismaService } from '@modules/shared';
import { ListOrganizationOnMarketplaceCommand } from './list-org-marketplace.command';
import { ListOrganizationOnMarketplaceResult } from './list-org-marketplace.result';
import { IOrganizationRepository } from '../../../domain/repository';
import {
  OrganizationId,
  OrganizationInvariantError,
  OrganizationNotFound,
  OrganizationPermission,
} from '../../../domain';
import { buildMarketplaceSetupStatus } from '../update-teacher-application-settings/update-teacher-application-settings.handler';

@CommandHandler(ListOrganizationOnMarketplaceCommand)
export class ListOrganizationOnMarketplaceHandler
  implements ICommandHandler<ListOrganizationOnMarketplaceCommand, ListOrganizationOnMarketplaceResult>
{
  constructor(
    private readonly orgRepository: IOrganizationRepository,
    private readonly authorizationQuery: IOrganizationAuthorizationQueryPort,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  async execute(
    command: ListOrganizationOnMarketplaceCommand,
  ): Promise<ListOrganizationOnMarketplaceResult> {
    const { payload } = command;

    const authorization = await this.authorizationQuery.getEffectiveAuthorization(
      payload.orgId,
      payload.callerUserId,
    );

    if (
      !authorization?.isActive ||
      !authorization.permissions.includes(
        OrganizationPermission.ORGANIZATION_MARKETPLACE_MANAGE,
      )
    ) {
      throw new OrganizationInvariantError(
        'Caller cannot manage organization marketplace listing',
      );
    }

    const org = await this.orgRepository.findById(
      OrganizationId.from(payload.orgId),
    );
    if (!org) {
      throw new OrganizationNotFound();
    }

    const [activePlansCount, activeSubjectsCount] = this.prisma
      ? await Promise.all([
          this.prisma.subscriptionPlan.count({
            where: { orgId: payload.orgId, isActive: true },
          }),
          this.prisma.organizationSubject.count({
            where: { orgId: payload.orgId, isActive: true },
          }),
        ])
      : [0, 0];

    const status = buildMarketplaceSetupStatus({
      org,
      activePlansCount,
      activeSubjectsCount,
    });

    if (this.prisma && !status.readyForStudentEnrollment) {
      const missing: string[] = [];
      if (!status.hasName) missing.push('academy name');
      if (!status.hasDescription)
        missing.push('academy description (at least 20 characters)');
      if (!status.hasCoverImage) missing.push('academy showcase image');
      if (status.activePlansCount < 1)
        missing.push('at least one active tuition plan');

      throw new OrganizationInvariantError(
        `Complete the Marketplace enrollment setup before publishing: missing ${missing.join(', ')}.`,
      );
    }

    org.listOnMarketPlace(payload.correlationId);

    await this.orgRepository.save(org);

    return {
      id: org.getId(),
      marketplaceListed: org.marketplaceListed,
    };
  }
}
