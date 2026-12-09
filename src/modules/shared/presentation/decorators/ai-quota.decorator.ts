import { SetMetadata } from '@nestjs/common';

export const ALLOW_WITHOUT_AI_QUOTA_KEY = 'allow_without_ai_quota';

/**
 * Marks a controller or handler inside an AI-quota-guarded surface as exempt
 * from organization AI token balance checks (e.g., lightweight or non-metered features).
 */
export const AllowWithoutAiQuota = () =>
  SetMetadata(ALLOW_WITHOUT_AI_QUOTA_KEY, true);
