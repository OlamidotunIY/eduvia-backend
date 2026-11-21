import { PrismaBaseRepository, PrismaService } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import {
  AIKnowledgeDocument as PrismaAIKnowledgeDocument,
  Prisma,
} from '@generated/prisma/client';
import {
  AiKnowledgeDocument,
  AiKnowledgeDocumentId,
  AiKnowledgeDocumentStatus,
  AiKnowledgeScope,
  FindKnowledgeDocumentsOptions,
  IAiKnowledgeDocumentRepository,
} from '../../../domain';
import { AiKnowledgeDocumentMapper } from '../mappers/ai-knowledge-document.mapper';

@Injectable()
export class PrismaAiKnowledgeDocumentRepository
  extends PrismaBaseRepository<
    AiKnowledgeDocumentId,
    AiKnowledgeDocument,
    PrismaAIKnowledgeDocument
  >
  implements IAiKnowledgeDocumentRepository
{
  constructor(
    protected readonly prisma: PrismaService,
    protected readonly docMapper: AiKnowledgeDocumentMapper,
  ) {
    super(prisma, docMapper);
  }

  protected get delegate(): any {
    return this.prisma.aIKnowledgeDocument;
  }

  public override async save(entity: AiKnowledgeDocument): Promise<void> {
    const data = this.docMapper.toPersistence(entity);
    await this.prisma.aIKnowledgeDocument.upsert({
      where: { id: data.id },
      create: {
        id: data.id,
        orgId: data.orgId,
        scope: data.scope as any,
        docType: data.docType as any,
        title: data.title,
        sourceUri: data.sourceUri,
        content: data.content,
        contentHash: data.contentHash,
        version: data.version,
        status: data.status as any,
        chunkCount: data.chunkCount,
        errorMessage: data.errorMessage,
        createdBy: data.createdBy,
        indexedAt: data.indexedAt,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      },
      update: {
        title: data.title,
        sourceUri: data.sourceUri,
        content: data.content,
        contentHash: data.contentHash,
        version: data.version,
        status: data.status as any,
        chunkCount: data.chunkCount,
        errorMessage: data.errorMessage,
        indexedAt: data.indexedAt,
        updatedAt: data.updatedAt,
      },
    });
  }

  public async findAccessibleByOrg(
    orgId: string,
    options?: FindKnowledgeDocumentsOptions,
  ): Promise<AiKnowledgeDocument[]> {
    const includeGlobal = options?.includeGlobal ?? true;
    const scopeFilter: Prisma.AIKnowledgeDocumentWhereInput = includeGlobal
      ? {
          OR: [{ orgId }, { scope: AiKnowledgeScope.GLOBAL as any }],
        }
      : { orgId };

    const where: Prisma.AIKnowledgeDocumentWhereInput = {
      ...scopeFilter,
      status: options?.status
        ? (options.status as any)
        : { not: AiKnowledgeDocumentStatus.DELETED as any },
    };

    const records = await this.prisma.aIKnowledgeDocument.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: options?.limit ?? 50,
      skip: options?.offset ?? 0,
    });
    return records.map((record) => this.docMapper.toDomain(record));
  }

  public async findBySourceUri(
    orgId: string | null,
    sourceUri: string,
  ): Promise<AiKnowledgeDocument | null> {
    const record = await this.prisma.aIKnowledgeDocument.findFirst({
      where: {
        orgId: orgId ?? null,
        sourceUri,
        status: { not: AiKnowledgeDocumentStatus.DELETED as any },
      },
    });
    return record ? this.docMapper.toDomain(record) : null;
  }
}
