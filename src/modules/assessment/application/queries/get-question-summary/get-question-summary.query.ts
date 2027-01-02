import { QuestionFilter } from '../../../domain';

export class GetQuestionSummaryQuery {
  constructor(
    public readonly orgId: string,
    public readonly teacherId?: string,
    public readonly filter?: QuestionFilter,
  ) {}
}
