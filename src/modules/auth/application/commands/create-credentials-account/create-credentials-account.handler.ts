import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  AuthAccount,
  AuthAccountId,
  IAuthAccountRepository,
} from '../../../domain';
import { CreateCredentialsAccountCommand } from './create-credentials-account.command';

@CommandHandler(CreateCredentialsAccountCommand)
export class CreateCredentialsAccountHandler
  implements ICommandHandler<CreateCredentialsAccountCommand, { authAccountId: string }>
{
  constructor(private readonly authAccountRepository: IAuthAccountRepository) {}

  async execute(
    command: CreateCredentialsAccountCommand,
  ): Promise<{ authAccountId: string }> {
    const { payload } = command;
    const existing = await this.authAccountRepository.findByUserId(payload.userId);
    if (existing) {
      return { authAccountId: existing.getId() };
    }

    const account = AuthAccount.createCredentialsAccount({
      id: AuthAccountId.create(),
      userId: payload.userId,
      email: payload.email,
      passwordHash: payload.passwordHash,
      scope: payload.scope ?? 'student',
    });
    await this.authAccountRepository.save(account);

    return { authAccountId: account.getId() };
  }
}
