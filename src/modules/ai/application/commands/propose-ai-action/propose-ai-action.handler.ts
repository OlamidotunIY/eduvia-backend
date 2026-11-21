import { ForbiddenException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  AiActionExecution,
  AiActionProposal,
  AiAuditEventType,
  AiAuditLog,
  AiAuditOutcome,
  AiDelegationMode,
  IAiActionExecutionRepository,
  IAiActionProposalRepository,
  IAiAuditLogRepository,
  IAiTeacherDelegationPolicyRepository,
} from '../../../domain';
import {
  ProposeAiActionResultDto,
  mapAiActionExecutionToDto,
  mapAiActionProposalToDto,
} from '../../queries/dto';
import { AiActionExecutorService } from '../../services';
import { ProposeAiActionCommand } from './propose-ai-action.command';

@CommandHandler(ProposeAiActionCommand)
export class ProposeAiActionHandler
  implements ICommandHandler<ProposeAiActionCommand, ProposeAiActionResultDto>
{
  constructor(
    private readonly proposalRepository: IAiActionProposalRepository,
    private readonly executionRepository: IAiActionExecutionRepository,
    private readonly policyRepository: IAiTeacherDelegationPolicyRepository,
    private readonly auditLogRepository: IAiAuditLogRepository,
    private readonly actionExecutor: AiActionExecutorService,
  ) {}

  public async execute(
    command: ProposeAiActionCommand,
  ): Promise<ProposeAiActionResultDto> {
    const existing =
      await this.proposalRepository.findByOrgTeacherIdempotencyKey(
        command.orgId,
        command.teacherId,
        command.idempotencyKey,
      );
    if (existing) {
      const latestExec = existing.executions[0] ?? null;
      return {
        proposal: mapAiActionProposalToDto(existing),
        autoExecuted: Boolean(latestExec?.autoExecuted),
        execution: latestExec ? mapAiActionExecutionToDto(latestExec) : null,
      };
    }

    let descriptor;
    let sanitizedArguments: Record<string, any>;
    try {
      const validated = this.actionExecutor.sanitizeAndValidateProposal(
        command.livePermissions,
        command.toolName,
        command.rawArguments,
      );
      descriptor = validated.descriptor;
      sanitizedArguments = validated.sanitizedArguments;
    } catch (error) {
      await this.recordAudit({
        command,
        eventType: AiAuditEventType.PROPOSAL_FAILED,
        outcome:
          error instanceof ForbiddenException
            ? AiAuditOutcome.DENIED
            : AiAuditOutcome.FAILED,
        metadata: {
          stage: 'propose_validation',
          error: error instanceof Error ? error.message : String(error),
        },
      });
      throw error;
    }

    const proposal = AiActionProposal.create({
      orgId: command.orgId,
      teacherId: command.teacherId,
      conversationId: command.conversationId,
      correlationId: command.correlationId,
      idempotencyKey: command.idempotencyKey,
      toolName: descriptor.name,
      category: descriptor.category!,
      riskLevel: descriptor.riskLevel!,
      requiredPermission: descriptor.requiredPermission,
      arguments: sanitizedArguments,
      humanSummary: command.humanSummary,
    });

    await this.proposalRepository.save(proposal);
    await this.recordAudit({
      command,
      eventType: AiAuditEventType.PROPOSAL_CREATED,
      outcome: AiAuditOutcome.SUCCESS,
      metadata: {
        proposalId: proposal.id.unpack(),
        category: proposal.category,
        riskLevel: proposal.riskLevel,
      },
    });

    // Dual-Gate check: even with a permissive policy, high-risk / irreversible tools require explicit confirmation.
    const policy = await this.policyRepository.findByOrgTeacherCategory(
      command.orgId,
      command.teacherId,
      proposal.category,
    );
    let recentAutoExecutions = 0;
    if (
      policy &&
      policy.mode === AiDelegationMode.RESTRICTED_AUTONOMOUS &&
      typeof policy.constraints?.maxActionsPerHour === 'number'
    ) {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      recentAutoExecutions =
        await this.executionRepository.countRecentAutoExecutions(
          command.orgId,
          command.teacherId,
          oneHourAgo,
        );
    }

    const shouldAutoExecute =
      policy?.canAutoExecute({
        toolName: proposal.toolName,
        alwaysRequireApproval: Boolean(descriptor.alwaysRequireApproval),
        args: proposal.arguments,
        recentAutoExecutionsLastHour: recentAutoExecutions,
      }) ?? false;

    if (!shouldAutoExecute) {
      return {
        proposal: mapAiActionProposalToDto(proposal),
        autoExecuted: false,
        execution: null,
      };
    }

    try {
      const result = await this.actionExecutor.executeApprovedAction({
        scope: {
          orgId: command.orgId,
          teacherId: command.teacherId,
          livePermissions: command.livePermissions,
        },
        toolName: proposal.toolName,
        arguments: proposal.arguments,
        correlationId: command.correlationId,
      });

      proposal.markExecuted();
      const execution = AiActionExecution.createSucceeded({
        proposalId: proposal.id.unpack(),
        orgId: command.orgId,
        teacherId: command.teacherId,
        toolName: proposal.toolName,
        autoExecuted: true,
        result,
      });

      await this.proposalRepository.save(proposal);
      await this.executionRepository.save(execution);
      await this.recordAudit({
        command,
        eventType: AiAuditEventType.PROPOSAL_EXECUTED,
        outcome: AiAuditOutcome.SUCCESS,
        metadata: {
          proposalId: proposal.id.unpack(),
          executionId: execution.id.unpack(),
          autoExecuted: true,
        },
      });

      return {
        proposal: mapAiActionProposalToDto(proposal),
        autoExecuted: true,
        execution: mapAiActionExecutionToDto(execution),
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      proposal.markFailed();
      const failedExec = AiActionExecution.createFailed({
        proposalId: proposal.id.unpack(),
        orgId: command.orgId,
        teacherId: command.teacherId,
        toolName: proposal.toolName,
        autoExecuted: true,
        errorMessage: message,
      });
      await this.proposalRepository.save(proposal);
      await this.executionRepository.save(failedExec);
      await this.recordAudit({
        command,
        eventType: AiAuditEventType.PROPOSAL_FAILED,
        outcome: AiAuditOutcome.FAILED,
        metadata: {
          proposalId: proposal.id.unpack(),
          executionId: failedExec.id.unpack(),
          autoExecuted: true,
          error: message,
        },
      });
      throw error;
    }
  }

  private async recordAudit(params: {
    command: ProposeAiActionCommand;
    eventType: AiAuditEventType;
    outcome: AiAuditOutcome;
    metadata: Record<string, any>;
  }): Promise<void> {
    await this.auditLogRepository.save(
      AiAuditLog.record({
        orgId: params.command.orgId,
        teacherId: params.command.teacherId,
        conversationId: params.command.conversationId,
        correlationId: params.command.correlationId,
        eventType: params.eventType,
        toolName: params.command.toolName,
        outcome: params.outcome,
        metadata: params.metadata,
      }),
    );
  }
}
