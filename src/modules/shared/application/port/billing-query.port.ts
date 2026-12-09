export type AiModelTierLevel = 'low' | 'medium' | 'high';

export interface OrgPlanEntitlementsDto {
  planTier: string;
  aiFeaturesEnabled: boolean;
  aiOrchestrationEnabled: boolean;
  aiAssistedTeachingEnabled: boolean;
  aiLessonPlansEnabled: boolean;
  advancedBoardEnabled: boolean;
  advancedBoardFeatures: string[];
  monthlyAiTokenLimit: number;
  maxAiModelTier: AiModelTierLevel;
  maxTeachers: number | null;
  maxEnrolledStudents: number | null;
  maxClassrooms: number | null;
  maxStudentsPerClassroom: number | null;
  maxSubjects: number | null;
  maxSupportedCountries: number | null;
  analyticsEnabled: boolean;
  customBrandingEnabled: boolean;
  directParentInviteEnabled: boolean;
  marketplaceFeePercent: number;
  directInviteFeePercent: number;
}

export interface SharedOrgBillingStatusDto {
  orgId: string;
  billingModel: string;
  planTier: string;
  status: string;
  canAccessAiFeatures: boolean;
  isSuspended: boolean;
  seatCount: number;
  monthlyAiTokenLimit?: number;
  monthlyAiTokensUsed?: number;
  purchasedAiTokensBalance?: number;
  aiTokensRemaining?: number;
  maxAiModelTier?: AiModelTierLevel;
  entitlements?: OrgPlanEntitlementsDto;
}

export interface ConsumeAiTokensResultDto {
  orgId: string;
  tokensConsumed: number;
  monthlyTokensUsed: number;
  monthlyTokenLimit: number;
  purchasedTokensBalance: number;
  tokensRemaining: number;
}

export interface SharedParentSubscriptionDto {
  id: string;
  orgId: string;
  planId: string;
  parentId: string;
  studentId: string;
  subjectId: string;
  status: string;
  currentPeriodEnd: Date;
  isActive: boolean;
}

export abstract class IBillingQueryPort {
  public abstract getOrgBillingStatus(
    orgId: string,
  ): Promise<SharedOrgBillingStatusDto | null>;

  public abstract consumeAiTokens?(
    orgId: string,
    tokens: number,
    correlationId?: string,
    metadata?: Record<string, any>,
  ): Promise<ConsumeAiTokensResultDto>;

  public abstract isStudentSubscribedToSubject(
    studentId: string,
    subjectId: string,
    orgId: string,
  ): Promise<boolean>;

  public abstract getActiveSubscription(
    parentId: string,
    studentId: string,
    subjectId: string,
    orgId: string,
  ): Promise<SharedParentSubscriptionDto | null>;
}
