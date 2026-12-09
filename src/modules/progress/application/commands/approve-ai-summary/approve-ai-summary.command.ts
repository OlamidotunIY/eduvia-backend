export interface ApproveAiSummaryPayload {
  reportId: string;
  editedSummary?: string;
  orgId?: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class ApproveAiSummaryCommand {
  constructor(public readonly payload: ApproveAiSummaryPayload) {}
}
