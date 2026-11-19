import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { ListAiJobsByOrgQuery } from './list-ai-jobs-by-org.query';
import { IAiJobRepository } from '../../../domain';
import { AiJobDto } from '../dto/ai-job.dto';
import { toAiJobDto } from '../../utils/map-ai-job-dto.util';

export interface ListAiJobsResult {
  jobs: AiJobDto[];
  total: number;
}

@QueryHandler(ListAiJobsByOrgQuery)
export class ListAiJobsByOrgHandler
  implements IQueryHandler<ListAiJobsByOrgQuery, ListAiJobsResult>
{
  constructor(private readonly jobRepository: IAiJobRepository) {}

  public async execute(query: ListAiJobsByOrgQuery): Promise<ListAiJobsResult> {
    const [jobs, total] = await Promise.all([
      this.jobRepository.findByOrg(query.orgId, query.options),
      this.jobRepository.countByOrg(query.orgId, query.options),
    ]);

    return {
      jobs: jobs.map(toAiJobDto),
      total,
    };
  }
}
