export enum ConversationType {
  student_teacher = 'student_teacher',
  parent_admin = 'parent_admin',
  classroom_group = 'classroom_group',
  teacher_teacher = 'teacher_teacher',
  teacher_admin = 'teacher_admin',
  parent_student = 'parent_student',
  parent_group = 'parent_group',
}

export enum ConversationStatus {
  active = 'active',
  closed = 'closed',
}

export enum MessageStatus {
  sent = 'sent',
  delivered = 'delivered',
  read = 'read',
}
