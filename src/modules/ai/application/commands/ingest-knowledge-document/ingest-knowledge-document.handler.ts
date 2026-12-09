import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { v4 as uuidv4 } from 'uuid';
import {
  AiKnowledgeDocument,
  IAiKnowledgeDocumentRepository,
} from '../../../domain';
import { EduviaAiClientService } from '../../../infrastructure/services';
import {
  AiKnowledgeDocumentDto,
  mapAiKnowledgeDocumentToDto,
} from '../../queries/dto';
import { IngestKnowledgeDocumentCommand } from './ingest-knowledge-document.command';

@CommandHandler(IngestKnowledgeDocumentCommand)
export class IngestKnowledgeDocumentHandler
  implements
    ICommandHandler<IngestKnowledgeDocumentCommand, AiKnowledgeDocumentDto>
{
  constructor(
    private readonly knowledgeRepository: IAiKnowledgeDocumentRepository,
    private readonly aiClient: EduviaAiClientService,
  ) {}

  public async execute(
    command: IngestKnowledgeDocumentCommand,
  ): Promise<AiKnowledgeDocumentDto> {
    let doc = await this.knowledgeRepository.findBySourceUri(
      command.orgId,
      command.sourceUri.trim(),
    );

    if (doc) {
      doc.updateContent({
        title: command.title,
        sourceUri: command.sourceUri,
        content: command.content,
      });
    } else {
      doc = AiKnowledgeDocument.create({
        orgId: command.orgId,
        scope: command.scope,
        docType: command.docType,
        title: command.title,
        sourceUri: command.sourceUri,
        content: command.content,
        createdBy: command.createdBy,
      });
    }

    await this.knowledgeRepository.save(doc);

    try {
      const remote = await this.aiClient.ingestKnowledgeDocument({
        documentId: doc.id.unpack(),
        orgId: doc.orgId,
        scope: doc.scope,
        docType: doc.docType,
        title: doc.title,
        sourceUri: doc.sourceUri,
        content: doc.content,
        contentHash: doc.contentHash,
        version: doc.version,
        correlationId: command.correlationId || uuidv4(),
      });
      doc.markIndexed(remote.chunkCount);
      await this.knowledgeRepository.save(doc);
    } catch (error) {
      doc.markFailed(error instanceof Error ? error.message : String(error));
      await this.knowledgeRepository.save(doc);
      throw error;
    }

    return mapAiKnowledgeDocumentToDto(doc);
  }
}
