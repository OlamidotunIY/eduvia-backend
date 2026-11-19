import { Inject, Optional } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { IAssessmentQueryPort } from '@modules/shared';
import { ListBoardQuestionsQuery } from './list-board-questions.query';
import { BoardQuestionDto } from './list-board-questions.dto';
import { enrichBoardQuestions } from '../enrich-board-questions';
import { IBoardQuestionRepository } from '../../../domain';

@QueryHandler(ListBoardQuestionsQuery)
export class ListBoardQuestionsHandler
  implements IQueryHandler<ListBoardQuestionsQuery, BoardQuestionDto[]>
{
  constructor(
    private readonly questionRepository: IBoardQuestionRepository,
    @Optional()
    @Inject(IAssessmentQueryPort)
    private readonly assessmentQueryPort?: IAssessmentQueryPort,
  ) {}

  async execute(query: ListBoardQuestionsQuery): Promise<BoardQuestionDto[]> {
    const questions = await this.questionRepository.findByBoardId(query.boardId);
    return enrichBoardQuestions(questions, this.assessmentQueryPort);
  }
}
