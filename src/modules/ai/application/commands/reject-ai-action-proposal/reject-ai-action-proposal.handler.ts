import { ForbiddenException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { v4 as uuidv4 } from 'uuid';
import {
  AiActionProposalNotFoundError,
  AiAuditEventType,
  AiAuditLog,
  AiAuditOutcome,
  IAiActionProposalRepository,
  IAiAuditLogRepository,
} from '../../../domain';
import {
  AiActionProposalDto,
  mapAiActionProposalToDto,
} from '../../queries/dto';
import { RejectAiActionProposalCommand } from './reject-ai-action-proposal.command';

@CommandHandler(RejectAiActionProposalCommand)
export class RejectAiActionProposalHandler
  implements
    ICommandHandler<RejectAiActionProposalCommand, AiActionProposalDto>
{
  constructor(
    private readonly proposalRepository: IAiActionProposalRepository,
    private readonly auditLogRepository: IAiAuditLogRepository,
  ) {}

  public async execute(
    command: RejectAiActionProposalCommand,
  ): Promise<AiActionProposalDto> {
    const proposal = await this.proposalRepository.findById(command.proposalId);
    if (!proposal) {
      throw new AiActionProposalNotFoundError(command.proposalId);
    }
    if (!proposal.isOwnedBy(command.orgId, command.teacherId)) {
      throw new ForbiddenException(
        'Only the proposing teacher inside the active organization can reject this action.',
      );
    }

    proposal.reject(command.reason ?? null);
    await this.proposalRepository.save(proposal);
    await this.auditLogRepository.save(
      AiAuditLog.record({
        orgId: command.orgId,
        teacherId: command.teacherId,
        conversationId: proposal.conversationId,
        correlationId: command.correlationId || uuidv4(),
        eventType: AiAuditEventType.PROPOSAL_REJECTED,
        toolName: proposal.toolName,
        outcome: AiAuditOutcome.SUCCESS,
        metadata: {
          proposalId: proposal.id.unpack(),
          reason: proposal.rejectionReason,
        },
      }),
    );

    return mapAiActionProposalToDto(proposal);
  }
}
