import { NotFoundError } from '@modules/shared/domain';

export class AiKnowledgeDocumentNotFoundError extends NotFoundError {
  constructor(documentId: string) {
    super(`AIKnowledgeDocument '${documentId}' was not found.`);
  }
}
