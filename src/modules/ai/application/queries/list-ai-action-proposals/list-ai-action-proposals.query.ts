import { AiActionProposalStatus } from '../../../domain';

export class ListAiActionProposalsQuery {
  constructor(
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly status?: AiActionProposalStatus,
    public readonly conversationId?: string,
    public readonly limit = 20,
    public readonly offset = 0,
  ) {}
}
