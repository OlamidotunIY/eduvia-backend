import {
  AiConversation,
  AiConversationStatus,
  AiInputMode,
  AiMessage,
  AiMessageRole,
  AiTeacherPreference,
} from '../../../domain';
import { AiActionProposalDto } from './ai-action.dto';

export interface AiMessageDto {
  id: string;
  conversationId: string;
  role: AiMessageRole;
  content: string;
  inputMode: AiInputMode;
  metadata: Record<string, any> | null;
  createdAt: Date;
}

export interface AiConversationSummaryDto {
  id: string;
  orgId: string;
  teacherId: string;
  title: string | null;
  status: AiConversationStatus;
  summary: string | null;
  lastMessageAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AiConversationDetailDto extends AiConversationSummaryDto {
  messages: AiMessageDto[];
  pendingProposals?: AiActionProposalDto[];
}

export interface AiTeacherPreferenceDto {
  id: string;
  orgId: string;
  teacherId: string;
  tone: string;
  voiceEnabled: boolean;
  customNotes: string | null;
  updatedAt: Date;
}

export interface InternalAiContextDto {
  teacher: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    timezone: string;
  };
  organization: {
    id: string;
    name: string;
    slug: string;
    country: string;
    status: string;
    billingTier: string;
  };
  membership: {
    role: string;
    subjects: string[];
  } | null;
  permissions: string[];
  preferences: {
    tone: string;
    voiceEnabled: boolean;
    customNotes: string | null;
  };
  conversation: {
    id: string;
    title: string | null;
    status: AiConversationStatus;
    summary: string | null;
  };
  recentMessages: Array<{
    role: AiMessageRole;
    content: string;
    inputMode: AiInputMode;
    createdAt: string;
  }>;
  workspaceSummary: {
    subjects: Array<{ id: string; name: string }>;
    totalSubjects: number;
  };
  pendingProposals?: Array<{
    proposalId: string;
    toolName: string;
    humanSummary: string;
    riskLevel: string;
    expiresAt: string;
  }>;
  navigationCatalog?: Array<{
    viewId: string;
    label: string;
    routeTemplate: string;
    entityParams: string[];
  }>;
}

export function mapAiMessageToDto(msg: AiMessage): AiMessageDto {
  return {
    id: msg.id.unpack(),
    conversationId: msg.conversationId,
    role: msg.role,
    content: msg.content,
    inputMode: msg.inputMode,
    metadata: msg.metadata,
    createdAt: msg.createdAt,
  };
}

export function mapAiConversationSummaryToDto(
  conversation: AiConversation,
): AiConversationSummaryDto {
  return {
    id: conversation.id.unpack(),
    orgId: conversation.orgId,
    teacherId: conversation.teacherId,
    title: conversation.title,
    status: conversation.status,
    summary: conversation.summary,
    lastMessageAt: conversation.lastMessageAt,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
  };
}

export function mapAiConversationDetailToDto(
  conversation: AiConversation,
  pendingProposals?: AiActionProposalDto[],
): AiConversationDetailDto {
  return {
    ...mapAiConversationSummaryToDto(conversation),
    messages: conversation.messages.map(mapAiMessageToDto),
    ...(pendingProposals !== undefined ? { pendingProposals } : {}),
  };
}

export function mapAiTeacherPreferenceToDto(
  preference: AiTeacherPreference,
): AiTeacherPreferenceDto {
  return {
    id: preference.id.unpack(),
    orgId: preference.orgId,
    teacherId: preference.teacherId,
    tone: preference.tone,
    voiceEnabled: preference.voiceEnabled,
    customNotes: preference.customNotes,
    updatedAt: preference.updatedAt,
  };
}
