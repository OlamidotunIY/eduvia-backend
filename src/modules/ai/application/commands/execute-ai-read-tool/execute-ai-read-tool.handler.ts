import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ForbiddenException, Optional } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import {
  AiAuditEventType,
  AiAuditLog,
  AiAuditOutcome,
  findAiToolDescriptor,
  IAiAuditLogRepository,
} from '../../../domain';
import { AiActionExecutorService, AiToolGatewayService } from '../../services';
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
    @Optional()
    private readonly actionExecutor?: AiActionExecutorService,
  ) {}

  public async execute(
    command: ExecuteAiReadToolCommand,
  ): Promise<ExecuteAiReadToolResult> {
    const executionId = command.idempotencyKey || uuidv4();
    const scope = {
      orgId: command.orgId,
      teacherId: command.teacherId,
      livePermissions: command.livePermissions,
    };

    try {
      const descriptor = findAiToolDescriptor(command.toolName);
      const data =
        descriptor?.mode === 'write' && this.actionExecutor
          ? await this.actionExecutor.executeApprovedAction({
              scope,
              toolName: command.toolName,
              arguments: command.argumentsPayload,
              correlationId: command.correlationId,
            })
          : await this.toolGateway.executeReadTool(
              scope,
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
