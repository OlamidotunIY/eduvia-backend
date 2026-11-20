import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { AiToolDescriptor } from '../../../domain';
import { AiToolGatewayService } from '../../services';
import { GetAiToolsCatalogQuery } from './get-ai-tools-catalog.query';

export interface GetAiToolsCatalogResult {
  phase: number;
  readOnlyMode: boolean;
  tools: AiToolDescriptor[];
}

@QueryHandler(GetAiToolsCatalogQuery)
export class GetAiToolsCatalogHandler
  implements
    IQueryHandler<GetAiToolsCatalogQuery, GetAiToolsCatalogResult>
{
  constructor(private readonly toolGateway: AiToolGatewayService) {}

  public async execute(
    query: GetAiToolsCatalogQuery,
  ): Promise<GetAiToolsCatalogResult> {
    const tools = this.toolGateway.listPermittedReadTools(
      query.livePermissions,
    );
    return {
      phase: 4,
      readOnlyMode: true,
      tools,
    };
  }
}
