import { BaseRepository } from '@modules/shared/domain';
import {
  AiKnowledgeDocumentId,
  AiKnowledgeDocumentStatus,
} from '../value-objects';
import { AiKnowledgeDocument } from '../model/AiKnowledgeDocument';

export interface FindKnowledgeDocumentsOptions {
  includeGlobal?: boolean;
  status?: AiKnowledgeDocumentStatus;
  limit?: number;
  offset?: number;
}

export abstract class IAiKnowledgeDocumentRepository extends BaseRepository<
  AiKnowledgeDocument,
  AiKnowledgeDocumentId
> {
  public abstract findAccessibleByOrg(
    orgId: string,
    options?: FindKnowledgeDocumentsOptions,
  ): Promise<AiKnowledgeDocument[]>;

  public abstract findBySourceUri(
    orgId: string | null,
    sourceUri: string,
  ): Promise<AiKnowledgeDocument | null>;
}
