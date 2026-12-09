import { ForbiddenException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { v4 as uuidv4 } from 'uuid';
import {
  AiKnowledgeDocumentNotFoundError,
  AiKnowledgeScope,
  IAiKnowledgeDocumentRepository,
} from '../../../domain';
import { EduviaAiClientService } from '../../../infrastructure/services';
import { DeleteKnowledgeDocumentCommand } from './delete-knowledge-document.command';

@CommandHandler(DeleteKnowledgeDocumentCommand)
export class DeleteKnowledgeDocumentHandler
  implements ICommandHandler<DeleteKnowledgeDocumentCommand, { deleted: boolean }>
{
  constructor(
    private readonly knowledgeRepository: IAiKnowledgeDocumentRepository,
    private readonly aiClient: EduviaAiClientService,
  ) {}

  public async execute(
    command: DeleteKnowledgeDocumentCommand,
  ): Promise<{ deleted: boolean }> {
    const doc = await this.knowledgeRepository.findById(command.documentId);
    if (!doc) {
      throw new AiKnowledgeDocumentNotFoundError(command.documentId);
    }

    if (doc.scope === AiKnowledgeScope.GLOBAL) {
      if (!command.allowGlobal) {
        throw new ForbiddenException(
          'Only platform administrators may delete global knowledge documents.',
        );
      }
    } else if (!command.orgId || doc.orgId !== command.orgId) {
      throw new ForbiddenException(
        'Knowledge document does not belong to the active organization.',
      );
    }

    await this.aiClient.deleteKnowledgeDocument({
      documentId: doc.id.unpack(),
      orgId: doc.orgId,
      correlationId: command.correlationId || uuidv4(),
    });

    doc.markDeleted();
    await this.knowledgeRepository.save(doc);

    return { deleted: true };
  }
}
