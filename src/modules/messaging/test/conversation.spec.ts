import {
  Conversation,
  ConversationType,
  ConversationStatus,
  MessageStatus,
  ConversationCreatedEvent,
  MessageSentEvent,
  MessageReactionUpdatedEvent,
  MessagesStatusUpdatedEvent,
  ConversationClosedEvent,
  ConversationReopenedEvent,
  ConversationClosedError,
  UnauthorizedConversationParticipantError,
  InvalidConversationParticipantsError,
} from '../domain';

describe('Conversation Aggregate Root', () => {
  const orgId = '018f9210-9c24-7123-8345-abcdef123457';
  const studentId = '018f9210-9c24-7123-8345-abcdef123458';
  const teacherId = '018f9210-9c24-7123-8345-abcdef123459';
  const parentId = '018f9210-9c24-7123-8345-abcdef123460';
  const adminId = '018f9210-9c24-7123-8345-abcdef123461';

  it('should successfully create a student_teacher conversation and emit ConversationCreatedEvent', () => {
    const conversation = Conversation.create({
      orgId,
      type: ConversationType.student_teacher,
      participants: [studentId, teacherId],
      studentId,
      subject: 'Question on Algebra',
    });

    expect(conversation).toBeDefined();
    expect(conversation.type).toBe(ConversationType.student_teacher);
    expect(conversation.status).toBe(ConversationStatus.active);
    expect(conversation.participants).toEqual([studentId, teacherId]);
    expect(conversation.studentId).toBe(studentId);
    expect(conversation.subject).toBe('Question on Algebra');

    const events = conversation.pullDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(ConversationCreatedEvent);
  });

  it('should throw error when participants count is not exactly 2 or missing studentId', () => {
    expect(() =>
      Conversation.create({
        orgId,
        type: ConversationType.student_teacher,
        participants: [studentId],
        studentId,
      }),
    ).toThrow(InvalidConversationParticipantsError);

    expect(() =>
      Conversation.create({
        orgId,
        type: ConversationType.student_teacher,
        participants: [studentId, teacherId],
        studentId: null,
      }),
    ).toThrow(InvalidConversationParticipantsError);
  });

  it('should throw error when parent_admin conversation is missing parentId', () => {
    expect(() =>
      Conversation.create({
        orgId,
        type: ConversationType.parent_admin,
        participants: [parentId, adminId],
        parentId: null,
      }),
    ).toThrow(InvalidConversationParticipantsError);
  });

  it('should post message from participant, update lastMessageAt, and emit MessageSentEvent', () => {
    const conversation = Conversation.create({
      orgId,
      type: ConversationType.student_teacher,
      participants: [studentId, teacherId],
      studentId,
    });
    conversation.pullDomainEvents();

    const message = conversation.postMessage(
      studentId,
      'Could you explain question #3?',
      'https://cdn.eduvia.com/attachment.png',
    );

    expect(message).toBeDefined();
    expect(message.content).toBe('Could you explain question #3?');
    expect(message.attachmentUrl).toBe('https://cdn.eduvia.com/attachment.png');
    expect(message.status).toBe(MessageStatus.sent);
    expect(conversation.messages).toHaveLength(1);
    expect(conversation.lastMessageAt).toBeInstanceOf(Date);

    const events = conversation.pullDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(MessageSentEvent);
  });

  it('should reject message posting from a non-participant', () => {
    const conversation = Conversation.create({
      orgId,
      type: ConversationType.student_teacher,
      participants: [studentId, teacherId],
      studentId,
    });

    expect(() =>
      conversation.postMessage('unrelated-user-id', 'Hello there!'),
    ).toThrow(UnauthorizedConversationParticipantError);
  });

  it('should allow closing conversation and reject posting messages while closed', () => {
    const conversation = Conversation.create({
      orgId,
      type: ConversationType.parent_admin,
      participants: [parentId, adminId],
      parentId,
    });
    conversation.pullDomainEvents();

    conversation.close(adminId);
    expect(conversation.status).toBe(ConversationStatus.closed);

    const events = conversation.pullDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(ConversationClosedEvent);

    expect(() =>
      conversation.postMessage(parentId, 'Still want to ask something!'),
    ).toThrow(ConversationClosedError);
  });

  it('should allow reopening closed conversation and emit ConversationReopenedEvent', () => {
    const conversation = Conversation.create({
      orgId,
      type: ConversationType.parent_admin,
      participants: [parentId, adminId],
      parentId,
    });
    conversation.close(adminId);
    conversation.pullDomainEvents();

    conversation.reopen(adminId);
    expect(conversation.status).toBe(ConversationStatus.active);

    const events = conversation.pullDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(ConversationReopenedEvent);
  });

  it('should successfully create a classroom_group conversation with single teacher participant and allow adding students', () => {
    const classroomId = '018f9210-9c24-7123-8345-abcdef123470';
    const conversation = Conversation.create({
      orgId,
      type: ConversationType.classroom_group,
      participants: [teacherId],
      classroomId,
      subject: 'Grade 5 Mathematics Classroom',
    });

    expect(conversation).toBeDefined();
    expect(conversation.type).toBe(ConversationType.classroom_group);
    expect(conversation.classroomId).toBe(classroomId);
    expect(conversation.participants).toEqual([teacherId]);

    // Add student
    conversation.addParticipant(studentId);
    expect(conversation.participants).toEqual([teacherId, studentId]);

    // Adding same participant should not duplicate
    conversation.addParticipant(studentId);
    expect(conversation.participants).toEqual([teacherId, studentId]);
  });

  it('should toggle message reactions and emit MessageReactionUpdatedEvent', () => {
    const conversation = Conversation.create({
      orgId,
      type: ConversationType.student_teacher,
      participants: [studentId, teacherId],
      studentId,
    });
    const msg = conversation.postMessage(studentId, 'Hello teacher');
    conversation.pullDomainEvents();

    const added = conversation.toggleMessageReaction(
      msg.id.toString(),
      teacherId,
      '👍',
    );
    expect(added).toEqual({ '👍': [teacherId] });

    const toggledOff = conversation.toggleMessageReaction(
      msg.id.toString(),
      teacherId,
      '👍',
    );
    expect(toggledOff).toEqual({});

    const events = conversation.pullDomainEvents();
    expect(events).toHaveLength(2);
    expect(events[0]).toBeInstanceOf(MessageReactionUpdatedEvent);
  });

  it('should transition sent -> delivered -> read and emit MessagesStatusUpdatedEvent', () => {
    const conversation = Conversation.create({
      orgId,
      type: ConversationType.student_teacher,
      participants: [studentId, teacherId],
      studentId,
    });
    const msg = conversation.postMessage(studentId, 'Status check');
    expect(msg.status).toBe(MessageStatus.sent);
    conversation.pullDomainEvents();

    const deliveredIds = conversation.markMessagesDelivered(teacherId);
    expect(deliveredIds).toEqual([msg.id.toString()]);
    expect(msg.status).toBe(MessageStatus.delivered);

    const readIds = conversation.markMessagesRead(teacherId);
    expect(readIds).toEqual([msg.id.toString()]);
    expect(msg.status).toBe(MessageStatus.read);

    const events = conversation.pullDomainEvents();
    expect(events).toHaveLength(2);
    expect(events[0]).toBeInstanceOf(MessagesStatusUpdatedEvent);
    expect(events[1]).toBeInstanceOf(MessagesStatusUpdatedEvent);
  });
});
