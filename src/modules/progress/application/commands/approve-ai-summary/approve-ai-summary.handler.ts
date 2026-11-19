import { ForbiddenException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ApproveAiSummaryCommand } from './approve-ai-summary.command';
import { ApproveAiSummaryResult } from './approve-ai-summary.result';
import {
  ILessonReportRepository,
  LessonReportId,
  LessonReportNotFoundError,
} from '../../../domain';

@CommandHandler(ApproveAiSummaryCommand)
export class ApproveAiSummaryHandler
  implements ICommandHandler<ApproveAiSummaryCommand, ApproveAiSummaryResult>
{
  constructor(private readonly reportRepository: ILessonReportRepository) {}

  async execute(command: ApproveAiSummaryCommand): Promise<ApproveAiSummaryResult> {
    const { payload } = command;

    const report = await this.reportRepository.findById(
      LessonReportId.from(payload.reportId),
    );
    if (!report || (payload.orgId && report.orgId !== payload.orgId)) {
      throw new LessonReportNotFoundError(payload.reportId);
    }
    if (
      payload.enforceTeacherOwnership &&
      (!payload.actorUserId || report.teacherId !== payload.actorUserId)
    ) {
      throw new ForbiddenException(
        'You do not have permission to approve another teacher lesson report',
      );
    }

    report.approveAiSummary(payload.editedSummary);
    await this.reportRepository.save(report);

    return {
      reportId: report.id.unpack(),
      teacherApprovedAiSummary: report.teacherApprovedAiSummary || '',
      status: report.status,
    };
  }
}
