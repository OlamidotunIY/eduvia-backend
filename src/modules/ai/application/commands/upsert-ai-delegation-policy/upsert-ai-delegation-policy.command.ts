import {
  AiDelegationCategory,
  AiDelegationConstraints,
  AiDelegationMode,
} from '../../../domain';

export class UpsertAiDelegationPolicyCommand {
  constructor(
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly category: AiDelegationCategory,
    public readonly mode: AiDelegationMode,
    public readonly constraints?: AiDelegationConstraints | null,
    public readonly correlationId?: string,
  ) {}
}
