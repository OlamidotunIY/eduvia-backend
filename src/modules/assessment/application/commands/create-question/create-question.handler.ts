import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { CreateQuestionCommand } from './create-question.command';
import { CreateQuestionResult } from './create-question.result';
import {
  Question,
  QuestionProvenance,
  IQuestionRepository,
  InsufficientQuestionPermissionError,
  QuestionOwnerType,
} from '../../../domain';

@CommandHandler(CreateQuestionCommand)
export class CreateQuestionHandler
  implements ICommandHandler<CreateQuestionCommand, CreateQuestionResult>
{
  constructor(private readonly questionRepository: IQuestionRepository) {}

  async execute(command: CreateQuestionCommand): Promise<CreateQuestionResult> {
    const { payload } = command;
    const correlationId = payload.correlationId ?? crypto.randomUUID();

    if (payload.ownerType === QuestionOwnerType.platform && payload.orgId) {
      throw new InsufficientQuestionPermissionError(
        'Platform questions cannot be associated with an organization ID.',
      );
    }
    if (payload.ownerType === QuestionOwnerType.org && !payload.orgId) {
      throw new InsufficientQuestionPermissionError(
        'Organization questions must have an organization ID.',
      );
    }

    const provenance = QuestionProvenance.create({
      source: payload.provenance.source,
      createdBy: payload.provenance.createdBy,
      aiModel: payload.provenance.aiModel,
      licenseRef: payload.provenance.licenseRef,
      paperRef: payload.provenance.paperRef,
    });

    const question = Question.create(
      {
        ownerType: payload.ownerType,
        ownerId: payload.ownerId,
        orgId: payload.orgId,
        type: payload.type,
        stem: payload.stem,
        options: payload.options,
        correctOptionKey: payload.correctOptionKey,
        markScheme: payload.markScheme,
        boardPayload: payload.boardPayload,
        maxMarks: payload.maxMarks,
        difficultyLevel: payload.difficultyLevel,
        subject: payload.subject,
        curriculumNodeId: payload.curriculumNodeId,
        examBoard: payload.examBoard,
        yearGroup: payload.yearGroup,
        tags: payload.tags,
        provenance,
        isPublished: payload.isPublished,
      },
      correlationId,
    );

    await this.questionRepository.save(question);

    return {
      id: question.id.unpack(),
    };
  }
}
