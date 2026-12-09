export enum AiJobType {
  REPORT_SUMMARY = 'report_summary',
  QUESTION_GENERATION = 'question_generation',
  NEXT_LESSON_SUGGESTION = 'next_lesson_suggestion',
}

export enum AiJobStatus {
  QUEUED = 'queued',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

export enum AiProvider {
  OPENAI = 'openai',
  GEMINI = 'gemini',
}

export enum AiEntityType {
  LESSON = 'lesson',
  CURRICULUM_NODE = 'curriculum_node',
  STUDENT = 'student',
}

export enum AiConversationStatus {
  ACTIVE = 'active',
  ARCHIVED = 'archived',
}

export enum AiMessageRole {
  TEACHER = 'teacher',
  ASSISTANT = 'assistant',
  SYSTEM = 'system',
  TOOL_SUMMARY = 'tool_summary',
}

export enum AiInputMode {
  TEXT = 'text',
  VOICE = 'voice',
}

export enum AiAuditEventType {
  TURN_COMPLETED = 'turn_completed',
  TURN_REFUSED = 'turn_refused',
  TURN_FAILED = 'turn_failed',
  TOOL_EXECUTED = 'tool_executed',
  PROPOSAL_CREATED = 'proposal_created',
  PROPOSAL_APPROVED = 'proposal_approved',
  PROPOSAL_REJECTED = 'proposal_rejected',
  PROPOSAL_EXECUTED = 'proposal_executed',
  PROPOSAL_FAILED = 'proposal_failed',
  DELEGATION_POLICY_UPDATED = 'delegation_policy_updated',
  CONTEXT_FETCHED = 'context_fetched',
}

export enum AiAuditOutcome {
  SUCCESS = 'success',
  DENIED = 'denied',
  FAILED = 'failed',
}

export enum AiDelegationMode {
  ALWAYS_ASK = 'always_ask',
  PRE_AUTHORIZED = 'pre_authorized',
  RESTRICTED_AUTONOMOUS = 'restricted_autonomous',
}

export enum AiDelegationCategory {
  CLASSROOM_MANAGEMENT = 'classroom_management',
  LESSON_SCHEDULING = 'lesson_scheduling',
  STUDENT_ENROLLMENT = 'student_enrollment',
  LESSON_PLANNING = 'lesson_planning',
  MESSAGING = 'messaging',
  REPORTS_AND_ASSESSMENTS = 'reports_and_assessments',
}

export enum AiActionRiskLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  IRREVERSIBLE = 'irreversible',
}

export enum AiActionProposalStatus {
  PENDING_APPROVAL = 'pending_approval',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  EXECUTED = 'executed',
  FAILED = 'failed',
  EXPIRED = 'expired',
}

export enum AiActionExecutionStatus {
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
}

export enum AiKnowledgeScope {
  GLOBAL = 'global',
  ORGANIZATION = 'organization',
}

export enum AiKnowledgeDocType {
  PLATFORM_GUIDE = 'platform_guide',
  BUSINESS_RULE = 'business_rule',
  ORG_POLICY = 'org_policy',
  CURRICULUM_REF = 'curriculum_ref',
}

export enum AiKnowledgeDocumentStatus {
  PENDING = 'pending',
  INDEXED = 'indexed',
  FAILED = 'failed',
  DELETED = 'deleted',
}
