import { IMapper } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import { AIKnowledgeDocument as PrismaAIKnowledgeDocument } from '@generated/prisma/client';
import {
  AiKnowledgeDocType,
  AiKnowledgeDocument,
  AiKnowledgeDocumentId,
  AiKnowledgeDocumentStatus,
  AiKnowledgeScope,
} from '../../../domain';

@Injectable()
export class AiKnowledgeDocumentMapper
  implements IMapper<AiKnowledgeDocument, PrismaAIKnowledgeDocument>
{
  public toDomain(record: PrismaAIKnowledgeDocument): AiKnowledgeDocument {
    return AiKnowledgeDocument.reconstitute({
      id: AiKnowledgeDocumentId.from(record.id),
      orgId: record.orgId,
      scope: record.scope as AiKnowledgeScope,
      docType: record.docType as AiKnowledgeDocType,
      title: record.title,
      sourceUri: record.sourceUri,
      content: record.content,
      contentHash: record.contentHash,
      version: record.version,
      status: record.status as AiKnowledgeDocumentStatus,
      chunkCount: record.chunkCount,
      errorMessage: record.errorMessage,
      createdBy: record.createdBy,
      indexedAt: record.indexedAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  public toPersistence(entity: AiKnowledgeDocument): PrismaAIKnowledgeDocument {
    return {
      id: entity.id.unpack(),
      orgId: entity.orgId,
      scope: entity.scope as any,
      docType: entity.docType as any,
      title: entity.title,
      sourceUri: entity.sourceUri,
      content: entity.content,
      contentHash: entity.contentHash,
      version: entity.version,
      status: entity.status as any,
      chunkCount: entity.chunkCount,
      errorMessage: entity.errorMessage,
      createdBy: entity.createdBy,
      indexedAt: entity.indexedAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
