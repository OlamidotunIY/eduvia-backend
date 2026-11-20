import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ForbiddenException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import {
  AiAuditEventType,
  AiAuditLog,
  AiAuditOutcome,
  IAiAuditLogRepository,
} from '../../../domain';
import { AiToolGatewayService } from '../../services';
import { ExecuteAiReadToolCommand } from './execute-ai-read-tool.command';

export interface ExecuteAiReadToolResult {
  executionId: string;
  toolName: string;
  status: 'succeeded';
  data: Record<string, any>;
}

@CommandHandler(ExecuteAiReadToolCommand)
export class ExecuteAiReadToolHandler
  implements
    ICommandHandler<ExecuteAiReadToolCommand, ExecuteAiReadToolResult>
{
  constructor(
    private readonly toolGateway: AiToolGatewayService,
    private readonly auditLogRepository: IAiAuditLogRepository,
  ) {}

  public async execute(
    command: ExecuteAiReadToolCommand,
  ): Promise<ExecuteAiReadToolResult> {
    const executionId = command.idempotencyKey || uuidv4();

    try {
      const data = await this.toolGateway.executeReadTool(
        {
          orgId: command.orgId,
          teacherId: command.teacherId,
          livePermissions: command.livePermissions,
        },
        command.toolName,
        command.argumentsPayload,
      );

      await this.auditLogRepository.save(
        AiAuditLog.record({
          orgId: command.orgId,
          teacherId: command.teacherId,
          conversationId: command.conversationId,
          correlationId: command.correlationId,
          eventType: AiAuditEventType.TOOL_EXECUTED,
          toolName: command.toolName,
          outcome: AiAuditOutcome.SUCCESS,
          metadata: { executionId },
        }),
      );

      return {
        executionId,
        toolName: command.toolName,
        status: 'succeeded',
        data,
      };
    } catch (error) {
      const isDenied = error instanceof ForbiddenException;
      await this.auditLogRepository.save(
        AiAuditLog.record({
          orgId: command.orgId,
          teacherId: command.teacherId,
          conversationId: command.conversationId,
          correlationId: command.correlationId,
          eventType: AiAuditEventType.TOOL_EXECUTED,
          toolName: command.toolName,
          outcome: isDenied ? AiAuditOutcome.DENIED : AiAuditOutcome.FAILED,
          metadata: {
            executionId,
            error: (error as Error).message,
          },
        }),
      );
      throw error;
    }
  }
}
