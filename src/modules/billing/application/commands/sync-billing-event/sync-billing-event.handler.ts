import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import { SyncBillingEventCommand } from './sync-billing-event.command';
import {
  IPaymentGatewayPort,
  ISubscriptionPlanRepository,
  IOrgBillingAccountRepository,
} from '../../../domain';

@CommandHandler(SyncBillingEventCommand)
export class SyncBillingEventHandler
  implements ICommandHandler<SyncBillingEventCommand, void>
{
  private readonly logger = new Logger(SyncBillingEventHandler.name);

  constructor(
    private readonly paymentGateway: IPaymentGatewayPort,
    private readonly planRepository: ISubscriptionPlanRepository,
    private readonly orgBillingRepository: IOrgBillingAccountRepository,
  ) {}

  async execute(command: SyncBillingEventCommand): Promise<void> {
    const { payload } = command;
    try {
      if (payload.type === 'plan-created') {
        const { planId, name, priceAmount, currency, billingInterval } = payload.data;
        if (planId && priceAmount > 0) {
          const plan = await this.planRepository.findById(planId);
          if (plan && !plan.stripePriceId) {
            try {
              const stripePriceId = await this.paymentGateway.createPlanPrice({
                name,
                amount: priceAmount,
                currency: currency || 'USD',
                interval: billingInterval,
              });
              plan.updatePricing(priceAmount, stripePriceId, payload.correlationId);
              await this.planRepository.save(plan);
              this.logger.log(`Synced plan ${planId} to Stripe price ${stripePriceId}`);
            } catch (err) {
              this.logger.warn(`Stripe price sync skipped/failed for plan ${planId}: ${(err as Error).message}`);
            }
          }
        }
      } else if (payload.type === 'account-created') {
        const { orgId } = payload.data;
        this.logger.log(`Org billing account created event processed for org ${orgId}`);
      }
    } catch (error) {
      this.logger.error(
        `Error executing SyncBillingEventHandler: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }
}
