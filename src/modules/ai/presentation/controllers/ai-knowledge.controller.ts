import {
  Body,
  Controller,
  Delete,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  AuthGuard,
  CurrentUser,
  type CurrentUserPayload,
} from '@modules/shared';
import { AiKnowledgeScope } from '../../domain';
import {
  DeleteKnowledgeDocumentCommand,
  IngestKnowledgeDocumentCommand,
} from '../../application/commands';
import { AiKnowledgeDocumentDto } from '../../application/queries';
import { IngestKnowledgeDocumentRequestDto } from '../dto';
import { PlatformSuperAdminGuard } from '../guards/platform-super-admin.guard';

@ApiTags('AI Platform Knowledge')
@ApiBearerAuth()
@Controller('ai/knowledge')
@UseGuards(AuthGuard, PlatformSuperAdminGuard)
export class AiKnowledgeController {
  constructor(private readonly commandBus: CommandBus) {}

  @Post('global')
  public async ingestGlobalDocument(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: IngestKnowledgeDocumentRequestDto,
  ): Promise<AiKnowledgeDocumentDto> {
    const actorId = user.userId || user.sub;
    return this.commandBus.execute(
      new IngestKnowledgeDocumentCommand(
        null,
        AiKnowledgeScope.GLOBAL,
        dto.docType,
        dto.title,
        dto.sourceUri,
        dto.content,
        actorId,
      ),
    );
  }

  @Delete('global/:documentId')
  public async deleteGlobalDocument(
    @Param('documentId') documentId: string,
  ): Promise<{ deleted: boolean }> {
    return this.commandBus.execute(
      new DeleteKnowledgeDocumentCommand(documentId, null, true),
    );
  }
}
