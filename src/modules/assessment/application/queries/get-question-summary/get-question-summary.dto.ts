export interface QuestionSummaryResultDto {
  totalAccessible: number;
  platformQuestions: number;
  orgQuestions: number;
  publishedOrgQuestions: number;
  subjects?: string[];
}
