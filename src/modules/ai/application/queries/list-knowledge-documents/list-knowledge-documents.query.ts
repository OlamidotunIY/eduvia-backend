import { AiKnowledgeDocumentStatus } from '../../../domain';

export class ListKnowledgeDocumentsQuery {
  constructor(
    public readonly orgId: string,
    public readonly includeGlobal = true,
    public readonly status?: AiKnowledgeDocumentStatus,
    public readonly limit = 50,
    public readonly offset = 0,
  ) {}
}
