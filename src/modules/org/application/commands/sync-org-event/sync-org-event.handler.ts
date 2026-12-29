import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import { SyncOrgEventCommand } from './sync-org-event.command';
import {
  InvitationRole,
  legacyRoleToRoleKey,
  OrganizationId,
  OrganizationRole,
  OrganizationRoleId,
  OrganizationRoleKey,
} from '../../../domain';
import { IOrganizationRoleRepository } from '../../../domain/repository';
import { ProvisionDefaultOrganizationRolesCommand } from '../provision-default-organization-roles';
import { CreateOrganizationMembershipCommand } from '../create-organization-membership';

@CommandHandler(SyncOrgEventCommand)
export class SyncOrgEventHandler
  implements ICommandHandler<SyncOrgEventCommand, void>
{
  private readonly logger = new Logger(SyncOrgEventHandler.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly roleRepository: IOrganizationRoleRepository,
  ) {}

  async execute(command: SyncOrgEventCommand): Promise<void> {
    const { payload } = command;
    try {
      switch (payload.type) {
        case 'org-created': {
          const orgId = payload.data.organizationId ?? payload.data.orgId;
          const ownerId = payload.data.ownerId;
          if (!orgId || !ownerId) return;

          await this.commandBus.execute(
            new ProvisionDefaultOrganizationRolesCommand({
              orgId,
              correlationId: payload.correlationId,
            }),
          );

          const ownerRole = await this.roleRepository.findByOrgIdAndKey(
            orgId,
            OrganizationRoleKey.ORG_OWNER,
          );
          if (!ownerRole) {
            throw new Error('Organization default roles were not provisioned');
          }

          await this.commandBus.execute(
            new CreateOrganizationMembershipCommand({
              orgId: OrganizationId.from(orgId),
              userId: ownerId,
              role: OrganizationRole.OWNER,
              roleId: ownerRole.id,
              activateForUserIfUnset: true,
              correlationId: payload.correlationId,
            }),
          );
          break;
        }

        case 'invitation-accepted': {
          const data = payload.data;
          let role = OrganizationRole.TEACHER;
          let roleKey = OrganizationRoleKey.TEACHER;
          if (data.role === InvitationRole.ORG_ADMIN) {
            role = OrganizationRole.ADMIN;
            roleKey = OrganizationRoleKey.ORG_ADMIN;
          } else if (data.role === InvitationRole.LEAD_TEACHER) {
            role = OrganizationRole.LEAD_TEACHER;
            roleKey = OrganizationRoleKey.LEAD_TEACHER;
          } else if (data.role === InvitationRole.TEACHING_ASSISTANT) {
            role = OrganizationRole.TEACHING_ASSISTANT;
            roleKey = OrganizationRoleKey.TEACHING_ASSISTANT;
          }
          const accessRole = await this.roleRepository.findByOrgIdAndKey(
            data.orgId,
            roleKey,
          );

          await this.commandBus.execute(
            new CreateOrganizationMembershipCommand({
              orgId: OrganizationId.from(data.orgId),
              userId: data.acceptedByUserId,
              role,
              roleId: accessRole?.id,
              subjects: data.subjects,
              correlationId: payload.correlationId,
            }),
          );
          break;
        }

        case 'teacher-application-approved': {
          const data = payload.data;
          const orgIdStr =
            typeof data.orgId === 'string'
              ? data.orgId
              : ((data.orgId as { value?: string })?.value ?? String(data.orgId));
          const assignedRole = data.role ?? OrganizationRole.TEACHER;
          let resolvedRoleId: OrganizationRoleId | undefined;
          if (data.roleId) {
            resolvedRoleId = OrganizationRoleId.from(data.roleId);
          } else {
            const matchedRole = await this.roleRepository.findByOrgIdAndKey(
              orgIdStr,
              legacyRoleToRoleKey(assignedRole),
            );
            resolvedRoleId = matchedRole?.id;
          }

          await this.commandBus.execute(
            new CreateOrganizationMembershipCommand({
              orgId: OrganizationId.from(orgIdStr),
              userId: data.applicantUserId,
              role: assignedRole,
              roleId: resolvedRoleId,
              subjects: data.approvedSubjects ?? [],
              activateForUserIfUnset: true,
              correlationId: payload.correlationId,
            }),
          );
          break;
        }
      }
    } catch (error) {
      this.logger.error(
        `Failed to process org event ${payload.type}: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }
}
