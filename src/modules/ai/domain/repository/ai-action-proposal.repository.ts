import { BaseRepository } from '@modules/shared/domain';
import {
  AiActionProposalId,
  AiActionProposalStatus,
} from '../value-objects';
import { AiActionProposal } from '../model/AiActionProposal';

export interface FindAiActionProposalsOptions {
  status?: AiActionProposalStatus;
  conversationId?: string;
  limit?: number;
  offset?: number;
}

export abstract class IAiActionProposalRepository extends BaseRepository<
  AiActionProposal,
  AiActionProposalId
> {
  public abstract findByOrgTeacherIdempotencyKey(
    orgId: string,
    teacherId: string,
    idempotencyKey: string,
  ): Promise<AiActionProposal | null>;

  public abstract findByTeacherAndOrg(
    orgId: string,
    teacherId: string,
    options?: FindAiActionProposalsOptions,
  ): Promise<AiActionProposal[]>;

  public abstract findPendingByTeacherAndOrg(
    orgId: string,
    teacherId: string,
    limit?: number,
  ): Promise<AiActionProposal[]>;

  public abstract countByTeacherAndOrg(
    orgId: string,
    teacherId: string,
    status?: AiActionProposalStatus,
  ): Promise<number>;
}
