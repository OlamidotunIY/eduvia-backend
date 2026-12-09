import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { IAiKnowledgeDocumentRepository } from '../../../domain';
import {
  AiKnowledgeDocumentDto,
  mapAiKnowledgeDocumentToDto,
} from '../dto';
import { ListKnowledgeDocumentsQuery } from './list-knowledge-documents.query';

@QueryHandler(ListKnowledgeDocumentsQuery)
export class ListKnowledgeDocumentsHandler
  implements
    IQueryHandler<ListKnowledgeDocumentsQuery, AiKnowledgeDocumentDto[]>
{
  constructor(
    private readonly knowledgeRepository: IAiKnowledgeDocumentRepository,
  ) {}

  public async execute(
    query: ListKnowledgeDocumentsQuery,
  ): Promise<AiKnowledgeDocumentDto[]> {
    const docs = await this.knowledgeRepository.findAccessibleByOrg(
      query.orgId,
      {
        includeGlobal: query.includeGlobal,
        status: query.status,
        limit: query.limit,
        offset: query.offset,
      },
    );
    return docs.map(mapAiKnowledgeDocumentToDto);
  }
}
