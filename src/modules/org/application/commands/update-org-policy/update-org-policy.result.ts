export interface UpdateOrganizationPolicyResult {
  id: string;
  orgId: string;
  minimumBookingNoticeHours: number;
  cancellationWindowHours: number;
  noShowWaitMinutes: number;
  autoRescheduleOnNoShow: boolean;
  lessonPlanRequired: boolean;
  reportRequiredWithinHours: number;
}
