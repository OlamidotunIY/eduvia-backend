import { ICommand } from '@nestjs/cqrs';
import { BillingInterval, TuitionClassFormat } from '../../../domain';

export class CreateSubscriptionPlanCommand implements ICommand {
  constructor(
    public readonly orgId: string,
    public readonly subjectId: string | null | undefined,
    public readonly name: string,
    public readonly priceAmount: number,
    public readonly currency: string,
    public readonly billingInterval: BillingInterval,
    public readonly lessonsPerInterval?: number,
    public readonly description?: string,
    public readonly options?: {
      appliesToAllSubjects?: boolean;
      subjectIds?: string[];
      lessonsPerWeek?: number;
      defaultFormat?: TuitionClassFormat;
      allowOneOnOneUpgrade?: boolean;
      oneOnOneUpgradeAmount?: number;
      allowExtraLessons?: boolean;
      maxExtraLessonsPerWeek?: number;
    },
  ) {}
}
