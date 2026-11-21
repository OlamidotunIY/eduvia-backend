import { GenerateQuestionsHandler } from './generate-questions/generate-questions.handler';
import { GenerateNextLessonSuggestionHandler } from './generate-next-lesson-suggestion/generate-next-lesson-suggestion.handler';
import { GenerateReportSummaryHandler } from './generate-report-summary/generate-report-summary.handler';
import { CreatePromptTemplateHandler } from './create-prompt-template/create-prompt-template.handler';
import { UpdatePromptTemplateHandler } from './update-prompt-template/update-prompt-template.handler';
import { DeprecatePromptTemplateHandler } from './deprecate-prompt-template/deprecate-prompt-template.handler';
import { CancelAiJobHandler } from './cancel-ai-job/cancel-ai-job.handler';
import { CreateAiConversationHandler } from './create-ai-conversation/create-ai-conversation.handler';
import { ArchiveAiConversationHandler } from './archive-ai-conversation/archive-ai-conversation.handler';
import { AppendAiMessageHandler } from './append-ai-message/append-ai-message.handler';
import { UpsertTeacherAiPreferenceHandler } from './upsert-teacher-ai-preference/upsert-teacher-ai-preference.handler';
import { SendTeacherAiTurnHandler } from './send-teacher-ai-turn/send-teacher-ai-turn.handler';
import { PrepareTeacherAiStreamHandler } from './prepare-teacher-ai-stream/prepare-teacher-ai-stream.handler';
import { RecordAiTurnAuditHandler } from './record-ai-turn-audit/record-ai-turn-audit.handler';
import { ExecuteAiReadToolHandler } from './execute-ai-read-tool/execute-ai-read-tool.handler';
import { SyncAiEventHandler } from './sync-ai-event/sync-ai-event.handler';
import { ProposeAiActionHandler } from './propose-ai-action/propose-ai-action.handler';
import { ApproveAiActionProposalHandler } from './approve-ai-action-proposal/approve-ai-action-proposal.handler';
import { RejectAiActionProposalHandler } from './reject-ai-action-proposal/reject-ai-action-proposal.handler';
import { UpsertAiDelegationPolicyHandler } from './upsert-ai-delegation-policy/upsert-ai-delegation-policy.handler';
import { IngestKnowledgeDocumentHandler } from './ingest-knowledge-document/ingest-knowledge-document.handler';
import { DeleteKnowledgeDocumentHandler } from './delete-knowledge-document/delete-knowledge-document.handler';
import { SendTeacherVoiceTurnHandler } from './send-teacher-voice-turn/send-teacher-voice-turn.handler';

export * from './generate-questions/generate-questions.command';
export * from './generate-questions/generate-questions.handler';
export * from './generate-next-lesson-suggestion/generate-next-lesson-suggestion.command';
export * from './generate-next-lesson-suggestion/generate-next-lesson-suggestion.handler';
export * from './generate-report-summary/generate-report-summary.command';
export * from './generate-report-summary/generate-report-summary.handler';
export * from './create-prompt-template/create-prompt-template.command';
export * from './create-prompt-template/create-prompt-template.handler';
export * from './update-prompt-template/update-prompt-template.command';
export * from './update-prompt-template/update-prompt-template.handler';
export * from './deprecate-prompt-template/deprecate-prompt-template.command';
export * from './deprecate-prompt-template/deprecate-prompt-template.handler';
export * from './cancel-ai-job/cancel-ai-job.command';
export * from './cancel-ai-job/cancel-ai-job.handler';
export * from './create-ai-conversation/create-ai-conversation.command';
export * from './create-ai-conversation/create-ai-conversation.handler';
export * from './archive-ai-conversation/archive-ai-conversation.command';
export * from './archive-ai-conversation/archive-ai-conversation.handler';
export * from './append-ai-message/append-ai-message.command';
export * from './append-ai-message/append-ai-message.handler';
export * from './upsert-teacher-ai-preference/upsert-teacher-ai-preference.command';
export * from './upsert-teacher-ai-preference/upsert-teacher-ai-preference.handler';
export * from './send-teacher-ai-turn/send-teacher-ai-turn.command';
export * from './send-teacher-ai-turn/send-teacher-ai-turn.handler';
export * from './prepare-teacher-ai-stream/prepare-teacher-ai-stream.command';
export * from './prepare-teacher-ai-stream/prepare-teacher-ai-stream.handler';
export * from './record-ai-turn-audit/record-ai-turn-audit.command';
export * from './record-ai-turn-audit/record-ai-turn-audit.handler';
export * from './execute-ai-read-tool/execute-ai-read-tool.command';
export * from './execute-ai-read-tool/execute-ai-read-tool.handler';
export * from './sync-ai-event/sync-ai-event.command';
export * from './sync-ai-event/sync-ai-event.handler';
export * from './propose-ai-action/propose-ai-action.command';
export * from './propose-ai-action/propose-ai-action.handler';
export * from './approve-ai-action-proposal/approve-ai-action-proposal.command';
export * from './approve-ai-action-proposal/approve-ai-action-proposal.handler';
export * from './reject-ai-action-proposal/reject-ai-action-proposal.command';
export * from './reject-ai-action-proposal/reject-ai-action-proposal.handler';
export * from './upsert-ai-delegation-policy/upsert-ai-delegation-policy.command';
export * from './upsert-ai-delegation-policy/upsert-ai-delegation-policy.handler';
export * from './ingest-knowledge-document/ingest-knowledge-document.command';
export * from './ingest-knowledge-document/ingest-knowledge-document.handler';
export * from './delete-knowledge-document/delete-knowledge-document.command';
export * from './delete-knowledge-document/delete-knowledge-document.handler';
export * from './send-teacher-voice-turn/send-teacher-voice-turn.command';
export * from './send-teacher-voice-turn/send-teacher-voice-turn.handler';

export const COMMAND_HANDLERS = [
  GenerateQuestionsHandler,
  GenerateNextLessonSuggestionHandler,
  GenerateReportSummaryHandler,
  CreatePromptTemplateHandler,
  UpdatePromptTemplateHandler,
  DeprecatePromptTemplateHandler,
  CancelAiJobHandler,
  CreateAiConversationHandler,
  ArchiveAiConversationHandler,
  AppendAiMessageHandler,
  UpsertTeacherAiPreferenceHandler,
  SendTeacherAiTurnHandler,
  PrepareTeacherAiStreamHandler,
  RecordAiTurnAuditHandler,
  ExecuteAiReadToolHandler,
  SyncAiEventHandler,
  ProposeAiActionHandler,
  ApproveAiActionProposalHandler,
  RejectAiActionProposalHandler,
  UpsertAiDelegationPolicyHandler,
  IngestKnowledgeDocumentHandler,
  DeleteKnowledgeDocumentHandler,
  SendTeacherVoiceTurnHandler,
];
