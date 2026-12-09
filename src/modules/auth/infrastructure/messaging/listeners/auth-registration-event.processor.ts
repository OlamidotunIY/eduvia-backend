import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  CreateCredentialsAccountCommand,
  FinalizeRegistrationCommand,
} from '../../../application';
import {
  StudentCredentialsAccountRequestedEvent,
  UserRegistrationCreatedEvent,
} from '../events';
import { RegistrationGateway } from '../../../presentation/gateways';

@Processor('auth-events')
@Injectable()
export class AuthRegistrationEventProcessor extends WorkerHost {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly registrationGateway: RegistrationGateway,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    if (job.name === UserRegistrationCreatedEvent.eventName) {
      const payload = job.data.payload as UserRegistrationCreatedEvent['payload'];
      await this.commandBus.execute(
        new FinalizeRegistrationCommand({
          ...payload,
          correlationId: job.data.correlationId,
        }),
      );
      this.registrationGateway.registrationReady(payload.registrationRequestId);
      return;
    }

    if (job.name === StudentCredentialsAccountRequestedEvent.eventName) {
      const payload = job.data.payload as StudentCredentialsAccountRequestedEvent['payload'];
      await this.commandBus.execute(
        new CreateCredentialsAccountCommand({
          userId: payload.userId,
          email: payload.email,
          passwordHash: payload.passwordHash,
          scope: payload.scope ?? 'student',
        }),
      );
      return;
    }
  }
}
