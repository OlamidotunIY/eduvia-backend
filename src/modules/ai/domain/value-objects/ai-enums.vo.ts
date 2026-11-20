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
  CONTEXT_FETCHED = 'context_fetched',
}

export enum AiAuditOutcome {
  SUCCESS = 'success',
  DENIED = 'denied',
  FAILED = 'failed',
}
