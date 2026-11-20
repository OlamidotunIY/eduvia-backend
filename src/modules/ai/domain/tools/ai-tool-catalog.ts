import { OrganizationPermission } from '../../../org/domain';

export type AiToolMode = 'read' | 'write';

export interface AiToolDescriptor {
  name: string;
  description: string;
  mode: AiToolMode;
  requiredPermission: OrganizationPermission;
  parametersSchema: Record<string, any>;
}

const FORBIDDEN_IDENTITY_KEYS = new Set([
  'orgid',
  'org_id',
  'organizationid',
  'organization_id',
  'teacherid',
  'teacher_id',
  'userid',
  'user_id',
  'actorid',
  'actor_id',
  'permissions',
  'permissions_snapshot',
  'billingtier',
  'billing_tier',
  'role',
]);

export function stripToolIdentityOverrides(
  value: Record<string, any>,
): Record<string, any> {
  const sanitized: Record<string, any> = {};
  for (const [key, entry] of Object.entries(value ?? {})) {
    const normalized = key.replace(/-/g, '_').toLowerCase();
    if (FORBIDDEN_IDENTITY_KEYS.has(normalized)) {
      continue;
    }
    if (Array.isArray(entry)) {
      sanitized[key] = entry.map((item) =>
        item && typeof item === 'object' && !Array.isArray(item)
          ? stripToolIdentityOverrides(item)
          : item,
      );
    } else if (entry && typeof entry === 'object' && !(entry instanceof Date)) {
      sanitized[key] = stripToolIdentityOverrides(entry);
    } else {
      sanitized[key] = entry;
    }
  }
  return sanitized;
}

export const AI_READ_TOOL_CATALOG: readonly AiToolDescriptor[] = [
  {
    name: 'get_my_classrooms',
    description:
      'List classrooms taught by the authenticated teacher inside the active organization.',
    mode: 'read',
    requiredPermission: OrganizationPermission.CLASSROOMS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: ['active', 'paused', 'closed'],
          description: 'Optional status filter',
        },
        limit: { type: 'integer', minimum: 1, maximum: 50 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_classroom_details',
    description: 'Get details for a specific classroom by classroomId.',
    mode: 'read',
    requiredPermission: OrganizationPermission.CLASSROOMS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        classroomId: { type: 'string', minLength: 1 },
      },
      required: ['classroomId'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_classroom_students',
    description: 'List students currently enrolled in a classroom.',
    mode: 'read',
    requiredPermission: OrganizationPermission.CLASSROOMS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        classroomId: { type: 'string', minLength: 1 },
      },
      required: ['classroomId'],
      additionalProperties: false,
    },
  },
  {
    name: 'search_organization_students',
    description:
      'Search student members in the active organization by name or email substring.',
    mode: 'read',
    requiredPermission: OrganizationPermission.MEMBERS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', maxLength: 120 },
        limit: { type: 'integer', minimum: 1, maximum: 50 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_student_academic_profile',
    description:
      'Get a combined academic overview for a student inside this organization: profile, enrolled classrooms, progress summaries, mastery records, and recent lessons.',
    mode: 'read',
    requiredPermission: OrganizationPermission.PROGRESS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        studentId: { type: 'string', minLength: 1 },
      },
      required: ['studentId'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_my_lessons',
    description:
      'List lessons taught by the teacher in the active organization with optional status, classroomId, and date range filters.',
    mode: 'read',
    requiredPermission: OrganizationPermission.LESSONS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        classroomId: { type: 'string' },
        status: { type: 'string' },
        fromDate: { type: 'string', description: 'ISO 8601 start timestamp' },
        toDate: { type: 'string', description: 'ISO 8601 end timestamp' },
        limit: { type: 'integer', minimum: 1, maximum: 50 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_lesson_details',
    description: 'Get detailed information for a specific lesson by lessonId.',
    mode: 'read',
    requiredPermission: OrganizationPermission.LESSONS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        lessonId: { type: 'string', minLength: 1 },
      },
      required: ['lessonId'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_assignment_details',
    description:
      'Get the learning board and attached assignment/board questions for a lesson.',
    mode: 'read',
    requiredPermission: OrganizationPermission.LESSONS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        lessonId: { type: 'string', minLength: 1 },
      },
      required: ['lessonId'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_assignment_submissions',
    description:
      'Retrieve student responses/submissions for a lesson board or a specific boardQuestionId within that lesson.',
    mode: 'read',
    requiredPermission: OrganizationPermission.ASSESSMENTS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        lessonId: { type: 'string', minLength: 1 },
        boardQuestionId: { type: 'string' },
      },
      required: ['lessonId'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_student_progress',
    description:
      'Retrieve subject progress summaries and curriculum mastery records for a student in the organization.',
    mode: 'read',
    requiredPermission: OrganizationPermission.PROGRESS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        studentId: { type: 'string', minLength: 1 },
        subjectId: { type: 'string' },
      },
      required: ['studentId'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_lesson_report',
    description: 'Retrieve the lesson report for a specific lessonId.',
    mode: 'read',
    requiredPermission: OrganizationPermission.REPORTS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        lessonId: { type: 'string', minLength: 1 },
      },
      required: ['lessonId'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_organization_analytics',
    description:
      'Get organization analytics snapshot and lessons missing reports for the teacher.',
    mode: 'read',
    requiredPermission: OrganizationPermission.ANALYTICS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        includeMissingReports: { type: 'boolean' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_classroom_messages',
    description:
      'Read messaging rooms and recent messages for the teacher (including classroom group rooms), optionally filtered by classroomId or conversationId.',
    mode: 'read',
    requiredPermission: OrganizationPermission.CONVERSATIONS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        classroomId: { type: 'string' },
        conversationId: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: 20 },
      },
      additionalProperties: false,
    },
  },
];

export function findAiToolDescriptor(
  toolName: string,
): AiToolDescriptor | undefined {
  return AI_READ_TOOL_CATALOG.find((tool) => tool.name === toolName);
}
