import { AiKnowledgeDocType, AiKnowledgeScope } from '../../../domain';

export class IngestKnowledgeDocumentCommand {
  constructor(
    public readonly orgId: string | null,
    public readonly scope: AiKnowledgeScope,
    public readonly docType: AiKnowledgeDocType,
    public readonly title: string,
    public readonly sourceUri: string,
    public readonly content: string,
    public readonly createdBy: string,
    public readonly correlationId?: string,
  ) {}
}
