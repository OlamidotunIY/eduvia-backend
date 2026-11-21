import { BaseRepository } from '@modules/shared/domain';
import { AiActionExecutionId } from '../value-objects';
import { AiActionExecution } from '../model/AiActionExecution';

export abstract class IAiActionExecutionRepository extends BaseRepository<
  AiActionExecution,
  AiActionExecutionId
> {
  public abstract findByProposalId(
    proposalId: string,
  ): Promise<AiActionExecution[]>;

  public abstract countRecentAutoExecutions(
    orgId: string,
    teacherId: string,
    since: Date,
  ): Promise<number>;
}
