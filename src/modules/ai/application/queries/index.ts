import { GetAiJobByIdHandler } from './get-ai-job-by-id/get-ai-job-by-id.handler';
import { ListAiJobsByOrgHandler } from './list-ai-jobs-by-org/list-ai-jobs-by-org.handler';
import { ListPromptTemplatesHandler } from './list-prompt-templates/list-prompt-templates.handler';
import { GetActivePromptTemplateHandler } from './get-active-prompt-template/get-active-prompt-template.handler';
import { GetAiCostSummaryHandler } from './get-ai-cost-summary/get-ai-cost-summary.handler';
import { ListAiConversationsHandler } from './list-ai-conversations/list-ai-conversations.handler';
import { GetAiConversationDetailHandler } from './get-ai-conversation-detail/get-ai-conversation-detail.handler';
import { GetTeacherAiPreferencesHandler } from './get-teacher-ai-preferences/get-teacher-ai-preferences.handler';
import { GetInternalAiContextHandler } from './get-internal-ai-context/get-internal-ai-context.handler';
import { GetAiToolsCatalogHandler } from './get-ai-tools-catalog/get-ai-tools-catalog.handler';
import { ListAiActionProposalsHandler } from './list-ai-action-proposals/list-ai-action-proposals.handler';
import { GetAiActionProposalByIdHandler } from './get-ai-action-proposal-by-id/get-ai-action-proposal-by-id.handler';
import { ListAiDelegationPoliciesHandler } from './list-ai-delegation-policies/list-ai-delegation-policies.handler';
import { ListKnowledgeDocumentsHandler } from './list-knowledge-documents/list-knowledge-documents.handler';

export * from './dto';
export * from './get-ai-job-by-id/get-ai-job-by-id.query';
export * from './get-ai-job-by-id/get-ai-job-by-id.handler';
export * from './list-ai-jobs-by-org/list-ai-jobs-by-org.query';
export * from './list-ai-jobs-by-org/list-ai-jobs-by-org.handler';
export * from './list-prompt-templates/list-prompt-templates.query';
export * from './list-prompt-templates/list-prompt-templates.handler';
export * from './get-active-prompt-template/get-active-prompt-template.query';
export * from './get-active-prompt-template/get-active-prompt-template.handler';
export * from './get-ai-cost-summary/get-ai-cost-summary.query';
export * from './get-ai-cost-summary/get-ai-cost-summary.handler';
export * from './list-ai-conversations/list-ai-conversations.query';
export * from './list-ai-conversations/list-ai-conversations.handler';
export * from './get-ai-conversation-detail/get-ai-conversation-detail.query';
export * from './get-ai-conversation-detail/get-ai-conversation-detail.handler';
export * from './get-teacher-ai-preferences/get-teacher-ai-preferences.query';
export * from './get-teacher-ai-preferences/get-teacher-ai-preferences.handler';
export * from './get-internal-ai-context/get-internal-ai-context.query';
export * from './get-internal-ai-context/get-internal-ai-context.handler';
export * from './get-ai-tools-catalog/get-ai-tools-catalog.query';
export * from './get-ai-tools-catalog/get-ai-tools-catalog.handler';
export * from './list-ai-action-proposals/list-ai-action-proposals.query';
export * from './list-ai-action-proposals/list-ai-action-proposals.handler';
export * from './get-ai-action-proposal-by-id/get-ai-action-proposal-by-id.query';
export * from './get-ai-action-proposal-by-id/get-ai-action-proposal-by-id.handler';
export * from './list-ai-delegation-policies/list-ai-delegation-policies.query';
export * from './list-ai-delegation-policies/list-ai-delegation-policies.handler';
export * from './list-knowledge-documents/list-knowledge-documents.query';
export * from './list-knowledge-documents/list-knowledge-documents.handler';

export const QUERY_HANDLERS = [
  GetAiJobByIdHandler,
  ListAiJobsByOrgHandler,
  ListPromptTemplatesHandler,
  GetActivePromptTemplateHandler,
  GetAiCostSummaryHandler,
  ListAiConversationsHandler,
  GetAiConversationDetailHandler,
  GetTeacherAiPreferencesHandler,
  GetInternalAiContextHandler,
  GetAiToolsCatalogHandler,
  ListAiActionProposalsHandler,
  GetAiActionProposalByIdHandler,
  ListAiDelegationPoliciesHandler,
  ListKnowledgeDocumentsHandler,
];
