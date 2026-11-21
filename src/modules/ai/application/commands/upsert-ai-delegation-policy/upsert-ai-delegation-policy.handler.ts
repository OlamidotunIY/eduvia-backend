import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { v4 as uuidv4 } from 'uuid';
import {
  AiAuditEventType,
  AiAuditLog,
  AiAuditOutcome,
  AiTeacherDelegationPolicy,
  IAiAuditLogRepository,
  IAiTeacherDelegationPolicyRepository,
} from '../../../domain';
import {
  AiTeacherDelegationPolicyDto,
  mapAiTeacherDelegationPolicyToDto,
} from '../../queries/dto';
import { UpsertAiDelegationPolicyCommand } from './upsert-ai-delegation-policy.command';

@CommandHandler(UpsertAiDelegationPolicyCommand)
export class UpsertAiDelegationPolicyHandler
  implements
    ICommandHandler<
      UpsertAiDelegationPolicyCommand,
      AiTeacherDelegationPolicyDto
    >
{
  constructor(
    private readonly policyRepository: IAiTeacherDelegationPolicyRepository,
    private readonly auditLogRepository: IAiAuditLogRepository,
  ) {}

  public async execute(
    command: UpsertAiDelegationPolicyCommand,
  ): Promise<AiTeacherDelegationPolicyDto> {
    let policy = await this.policyRepository.findByOrgTeacherCategory(
      command.orgId,
      command.teacherId,
      command.category,
    );
    if (policy) {
      policy.updatePolicy(command.mode, command.constraints);
    } else {
      policy = AiTeacherDelegationPolicy.create({
        orgId: command.orgId,
        teacherId: command.teacherId,
        category: command.category,
        mode: command.mode,
        constraints: command.constraints ?? null,
      });
    }

    await this.policyRepository.save(policy);
    await this.auditLogRepository.save(
      AiAuditLog.record({
        orgId: command.orgId,
        teacherId: command.teacherId,
        correlationId: command.correlationId || uuidv4(),
        eventType: AiAuditEventType.DELEGATION_POLICY_UPDATED,
        outcome: AiAuditOutcome.SUCCESS,
        metadata: {
          category: policy.category,
          mode: policy.mode,
          constraints: policy.constraints,
        },
      }),
    );

    return mapAiTeacherDelegationPolicyToDto(policy);
  }
}
