import {
  AiKnowledgeDocType,
  AiKnowledgeDocument,
  AiKnowledgeDocumentStatus,
  AiKnowledgeScope,
} from '../../../domain';

export interface AiKnowledgeDocumentDto {
  id: string;
  orgId: string | null;
  scope: AiKnowledgeScope;
  docType: AiKnowledgeDocType;
  title: string;
  sourceUri: string;
  contentHash: string;
  version: number;
  status: AiKnowledgeDocumentStatus;
  chunkCount: number;
  errorMessage: string | null;
  createdBy: string;
  indexedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export function mapAiKnowledgeDocumentToDto(
  doc: AiKnowledgeDocument,
): AiKnowledgeDocumentDto {
  return {
    id: doc.id.unpack(),
    orgId: doc.orgId,
    scope: doc.scope,
    docType: doc.docType,
    title: doc.title,
    sourceUri: doc.sourceUri,
    contentHash: doc.contentHash,
    version: doc.version,
    status: doc.status,
    chunkCount: doc.chunkCount,
    errorMessage: doc.errorMessage,
    createdBy: doc.createdBy,
    indexedAt: doc.indexedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}
