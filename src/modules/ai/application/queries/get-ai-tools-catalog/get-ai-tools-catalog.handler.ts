import { Optional } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  AiDelegationMode,
  AiToolDescriptor,
  IAiTeacherDelegationPolicyRepository,
} from '../../../domain';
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
  constructor(
    private readonly toolGateway: AiToolGatewayService,
    @Optional()
    private readonly policyRepository?: IAiTeacherDelegationPolicyRepository,
  ) {}

  public async execute(
    query: GetAiToolsCatalogQuery,
  ): Promise<GetAiToolsCatalogResult> {
    const rawTools = this.toolGateway.listPermittedTools(
      query.livePermissions,
      query.includeWriteTools,
    );

    const policies =
      this.policyRepository && query.orgId && query.teacherId
        ? await this.policyRepository.findAllByTeacherAndOrg(
            query.orgId,
            query.teacherId,
          )
        : [];
    const policyByCategory = new Map(policies.map((p) => [p.category, p]));

    const tools: AiToolDescriptor[] = rawTools.map((tool) => {
      if (tool.mode === 'read') {
        return { ...tool, requiresApproval: false };
      }
      // Write tools require human approval by default unless the org/teacher
      // explicitly enabled autonomous delegation for that category and the
      // tool is not marked alwaysRequireApproval.
      const policy = tool.category
        ? policyByCategory.get(tool.category)
        : undefined;
      const autoAllowed =
        !tool.alwaysRequireApproval &&
        policy?.mode === AiDelegationMode.RESTRICTED_AUTONOMOUS;
      return {
        ...tool,
        requiresApproval: !autoAllowed,
      };
    });

    return {
      phase: query.includeWriteTools ? 5 : 4,
      readOnlyMode: !query.includeWriteTools,
      tools,
    };
  }
}
