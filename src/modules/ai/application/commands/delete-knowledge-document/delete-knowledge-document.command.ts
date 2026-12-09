export class DeleteKnowledgeDocumentCommand {
  constructor(
    public readonly documentId: string,
    public readonly orgId: string | null,
    public readonly allowGlobal = false,
    public readonly correlationId?: string,
  ) {}
}
