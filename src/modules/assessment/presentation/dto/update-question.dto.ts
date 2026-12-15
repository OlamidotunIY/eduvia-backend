import { QuestionOptionDto } from './create-question.dto';

export class UpdateQuestionDto {
  stem?: string;
  options?: QuestionOptionDto[];
  correctOptionKey?: string | null;
  markScheme?: string | null;
  boardPayload?: Record<string, unknown> | null;
  maxMarks?: number;
}
