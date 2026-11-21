import { ForbiddenException, Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IOrganizationAuthorizationQueryPort } from '@modules/shared';
import { BusinessRuleViolationError } from '@modules/shared/domain';
import { v4 as uuidv4 } from 'uuid';
import {
  AiActionExecution,
  AiActionProposalNotFoundError,
  AiAuditEventType,
  AiAuditLog,
  AiAuditOutcome,
  IAiActionExecutionRepository,
  IAiActionProposalRepository,
  IAiAuditLogRepository,
} from '../../../domain';
import {
  AiActionProposalDto,
  mapAiActionProposalToDto,
} from '../../queries/dto';
import { AiActionExecutorService } from '../../services';
import { ApproveAiActionProposalCommand } from './approve-ai-action-proposal.command';

@CommandHandler(ApproveAiActionProposalCommand)
export class ApproveAiActionProposalHandler
  implements
    ICommandHandler<ApproveAiActionProposalCommand, AiActionProposalDto>
{
  constructor(
    private readonly proposalRepository: IAiActionProposalRepository,
    private readonly executionRepository: IAiActionExecutionRepository,
    private readonly auditLogRepository: IAiAuditLogRepository,
    private readonly actionExecutor: AiActionExecutorService,
    @Optional()
    private readonly orgAuthorizationQuery?: IOrganizationAuthorizationQueryPort,
  ) {}

  public async execute(
    command: ApproveAiActionProposalCommand,
  ): Promise<AiActionProposalDto> {
    const proposal = await this.proposalRepository.findById(command.proposalId);
    if (!proposal) {
      throw new AiActionProposalNotFoundError(command.proposalId);
    }
    if (!proposal.isOwnedBy(command.orgId, command.teacherId)) {
      throw new ForbiddenException(
        'Only the proposing teacher inside the active organization can approve this action.',
      );
    }

    const correlationId = command.correlationId || uuidv4();
    if (proposal.isExpired()) {
      proposal.markExpired();
      await this.proposalRepository.save(proposal);
      throw new BusinessRuleViolationError(
        'This AI action proposal has expired after 15 minutes. Please ask the assistant to propose it again.',
      );
    }

    let livePermissions = command.fallbackPermissions;
    if (this.orgAuthorizationQuery) {
      const auth =
        await this.orgAuthorizationQuery.getEffectiveAuthorization(
          command.orgId,
          command.teacherId,
        );
      if (!auth || !auth.isActive) {
        throw new ForbiddenException(
          'Teacher is no longer an active member of this organization.',
        );
      }
      livePermissions = auth.permissions;
    }

    if (!livePermissions.includes(proposal.requiredPermission)) {
      await this.auditLogRepository.save(
        AiAuditLog.record({
          orgId: command.orgId,
          teacherId: command.teacherId,
          conversationId: proposal.conversationId,
          correlationId,
          eventType: AiAuditEventType.PROPOSAL_FAILED,
          toolName: proposal.toolName,
          outcome: AiAuditOutcome.DENIED,
          metadata: {
            proposalId: proposal.id.unpack(),
            reason: `Missing permission ${proposal.requiredPermission}`,
          },
        }),
      );
      throw new ForbiddenException(
        `Missing required permission '${proposal.requiredPermission}' to approve '${proposal.toolName}'.`,
      );
    }

    proposal.approve();
    await this.auditLogRepository.save(
      AiAuditLog.record({
        orgId: command.orgId,
        teacherId: command.teacherId,
        conversationId: proposal.conversationId,
        correlationId,
        eventType: AiAuditEventType.PROPOSAL_APPROVED,
        toolName: proposal.toolName,
        outcome: AiAuditOutcome.SUCCESS,
        metadata: { proposalId: proposal.id.unpack() },
      }),
    );

    try {
      const result = await this.actionExecutor.executeApprovedAction({
        scope: {
          orgId: command.orgId,
          teacherId: command.teacherId,
          livePermissions,
        },
        toolName: proposal.toolName,
        arguments: proposal.arguments,
        correlationId,
      });

      proposal.markExecuted();
      const execution = AiActionExecution.createSucceeded({
        proposalId: proposal.id.unpack(),
        orgId: command.orgId,
        teacherId: command.teacherId,
        toolName: proposal.toolName,
        autoExecuted: false,
        result,
      });

      await this.proposalRepository.save(proposal);
      await this.executionRepository.save(execution);
      await this.auditLogRepository.save(
        AiAuditLog.record({
          orgId: command.orgId,
          teacherId: command.teacherId,
          conversationId: proposal.conversationId,
          correlationId,
          eventType: AiAuditEventType.PROPOSAL_EXECUTED,
          toolName: proposal.toolName,
          outcome: AiAuditOutcome.SUCCESS,
          metadata: {
            proposalId: proposal.id.unpack(),
            executionId: execution.id.unpack(),
            autoExecuted: false,
          },
        }),
      );

      const reloaded = await this.proposalRepository.findById(
        proposal.id.unpack(),
      );
      return mapAiActionProposalToDto(reloaded ?? proposal);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      proposal.markFailed();
      const failedExecution = AiActionExecution.createFailed({
        proposalId: proposal.id.unpack(),
        orgId: command.orgId,
        teacherId: command.teacherId,
        toolName: proposal.toolName,
        autoExecuted: false,
        errorMessage: message,
      });
      await this.proposalRepository.save(proposal);
      await this.executionRepository.save(failedExecution);
      await this.auditLogRepository.save(
        AiAuditLog.record({
          orgId: command.orgId,
          teacherId: command.teacherId,
          conversationId: proposal.conversationId,
          correlationId,
          eventType: AiAuditEventType.PROPOSAL_FAILED,
          toolName: proposal.toolName,
          outcome: AiAuditOutcome.FAILED,
          metadata: {
            proposalId: proposal.id.unpack(),
            executionId: failedExecution.id.unpack(),
            error: message,
          },
        }),
      );
      throw error;
    }
  }
}
