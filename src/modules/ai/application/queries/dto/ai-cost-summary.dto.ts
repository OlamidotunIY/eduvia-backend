export interface AiCostSummaryDto {
  orgId: string;
  totalTokens: number;
  totalJobs: number;
  estimatedCostUsd: number;
}
