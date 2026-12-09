import { BadRequestError } from '@modules/shared/domain';

export class InvalidAiProposalStateError extends BadRequestError {
  constructor(action: string, currentState: string) {
    super(
      `Cannot perform '${action}' on AIActionProposal with status '${currentState}'.`,
    );
  }
}
