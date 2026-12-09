import { ForbiddenException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { CancelAiJobCommand } from './cancel-ai-job.command';
import { IAiJobRepository, AiJobNotFoundError } from '../../../domain';
import { AiJobDto } from '../../queries/dto/ai-job.dto';
import { toAiJobDto } from '../../utils/map-ai-job-dto.util';

@CommandHandler(CancelAiJobCommand)
export class CancelAiJobHandler
  implements ICommandHandler<CancelAiJobCommand, AiJobDto>
{
  constructor(private readonly jobRepository: IAiJobRepository) {}

  public async execute(command: CancelAiJobCommand): Promise<AiJobDto> {
    const job = await this.jobRepository.findById(command.id);
    if (!job || (command.orgId && job.orgId !== command.orgId)) {
      throw new AiJobNotFoundError(command.id);
    }

    if (
      command.enforceOwnership &&
      (!command.actorUserId || job.requestedBy !== command.actorUserId)
    ) {
      throw new ForbiddenException(
        'You do not have permission to cancel another teacher AI job',
      );
    }

    job.cancel();
    await this.jobRepository.save(job);

    return toAiJobDto(job);
  }
}
