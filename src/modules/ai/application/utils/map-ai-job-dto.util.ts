import { AiJob } from '../../domain';
import { AiJobDto } from '../queries/dto/ai-job.dto';

export function toAiJobDto(job: AiJob): AiJobDto {
  return {
    id: job.id.unpack(),
    type: job.type,
    status: job.status,
    inputPayload: job.inputPayload,
    outputPayload: job.outputPayload,
    provider: job.provider,
    model: job.model,
    promptVersion: job.promptVersion,
    tokensUsed: job.tokensUsed,
    errorMessage: job.errorMessage,
    relatedEntityId: job.relatedEntityId,
    relatedEntityType: job.relatedEntityType,
    orgId: job.orgId,
    requestedBy: job.requestedBy,
    createdAt: job.createdAt,
    completedAt: job.completedAt,
    updatedAt: job.updatedAt,
  };
}
