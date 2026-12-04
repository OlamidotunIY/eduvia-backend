import { ICommand } from '@nestjs/cqrs';
import { BillingInterval, TuitionClassFormat } from '../../../domain';

export class UpdateSubscriptionPlanCommand implements ICommand {
  constructor(
    public readonly orgId: string,
    public readonly planId: string,
    public readonly updates: {
      name?: string;
      description?: string | null;
      priceAmount?: number;
      currency?: string;
      billingInterval?: BillingInterval;
      lessonsPerWeek?: number;
      appliesToAllSubjects?: boolean;
      subjectIds?: string[];
      defaultFormat?: TuitionClassFormat;
      allowOneOnOneUpgrade?: boolean;
      oneOnOneUpgradeAmount?: number;
      allowExtraLessons?: boolean;
      maxExtraLessonsPerWeek?: number;
      isActive?: boolean;
    },
  ) {}
}
