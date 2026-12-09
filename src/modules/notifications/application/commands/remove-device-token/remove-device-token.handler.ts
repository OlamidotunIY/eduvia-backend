import { ForbiddenException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RemoveDeviceTokenCommand } from './remove-device-token.command';
import { IDeviceTokenRepository } from '../../../domain';

@CommandHandler(RemoveDeviceTokenCommand)
export class RemoveDeviceTokenHandler implements ICommandHandler<RemoveDeviceTokenCommand, void> {
  constructor(private readonly deviceTokenRepository: IDeviceTokenRepository) {}

  async execute(command: RemoveDeviceTokenCommand): Promise<void> {
    if (command.userId) {
      const existing = await this.deviceTokenRepository.findByToken(command.token);
      if (!existing) {
        return;
      }
      if (existing.userId !== command.userId) {
        throw new ForbiddenException(
          'You do not have permission to remove another user device token',
        );
      }
    }

    await this.deviceTokenRepository.deactivateToken(command.token);
  }
}
