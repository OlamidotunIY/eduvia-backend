import { BusinessRuleViolationError } from '@modules/shared/domain';
import {
  AiConversation,
  AiConversationStatus,
  AiInputMode,
  AiMessageRole,
} from '../domain';

describe('AiConversation Aggregate', () => {
  it('enforces ownership checks across org and teacher', () => {
    const conversation = AiConversation.create({
      orgId: 'org-1',
      teacherId: 'teacher-1',
    });

    expect(conversation.isOwnedBy('org-1', 'teacher-1')).toBe(true);
    expect(conversation.isOwnedBy('org-2', 'teacher-1')).toBe(false);
    expect(conversation.isOwnedBy('org-1', 'teacher-2')).toBe(false);
  });

  it('auto-derives title from first teacher message and blocks writes after archive', () => {
    const conversation = AiConversation.create({
      orgId: 'org-1',
      teacherId: 'teacher-1',
    });

    const msg = conversation.appendMessage({
      role: AiMessageRole.TEACHER,
      content: 'Summarize Algebra class performance from last week',
      inputMode: AiInputMode.TEXT,
    });

    expect(msg.conversationId).toBe(conversation.id.unpack());
    expect(conversation.title).toBe(
      'Summarize Algebra class performance from last week',
    );
    expect(conversation.lastMessageAt).not.toBeNull();

    conversation.updateSummary('Discussed Algebra class performance.');
    expect(conversation.summary).toBe('Discussed Algebra class performance.');

    conversation.archive();
    expect(conversation.status).toBe(AiConversationStatus.ARCHIVED);

    expect(() =>
      conversation.appendMessage({
        role: AiMessageRole.TEACHER,
        content: 'One more question',
      }),
    ).toThrow(BusinessRuleViolationError);
  });
});
