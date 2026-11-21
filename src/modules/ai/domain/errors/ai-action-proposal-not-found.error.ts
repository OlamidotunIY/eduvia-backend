import { NotFoundError } from '@modules/shared/domain';

export class AiActionProposalNotFoundError extends NotFoundError {
  constructor(proposalId: string) {
    super(`AIActionProposal '${proposalId}' was not found.`);
  }
}
