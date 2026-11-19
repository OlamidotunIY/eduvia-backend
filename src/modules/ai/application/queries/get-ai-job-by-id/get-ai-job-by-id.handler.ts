import { ForbiddenException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetAiJobByIdQuery } from './get-ai-job-by-id.query';
import { IAiJobRepository, AiJobNotFoundError } from '../../../domain';
import { AiJobDto } from '../dto/ai-job.dto';
import { toAiJobDto } from '../../utils/map-ai-job-dto.util';

@QueryHandler(GetAiJobByIdQuery)
export class GetAiJobByIdHandler
  implements IQueryHandler<GetAiJobByIdQuery, AiJobDto>
{
  constructor(private readonly jobRepository: IAiJobRepository) {}

  public async execute(query: GetAiJobByIdQuery): Promise<AiJobDto> {
    const job = await this.jobRepository.findById(query.id);
    if (!job || (query.orgId && job.orgId !== query.orgId)) {
      throw new AiJobNotFoundError(query.id);
    }

    if (
      query.enforceOwnership &&
      (!query.actorUserId || job.requestedBy !== query.actorUserId)
    ) {
      throw new ForbiddenException(
        'You do not have permission to view another teacher AI job',
      );
    }

    return toAiJobDto(job);
  }
}
