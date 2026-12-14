import { OrganizationPermission } from '../../../org/domain';
import {
  AiActionRiskLevel,
  AiDelegationCategory,
} from '../value-objects/ai-enums.vo';

export type AiToolMode = 'read' | 'write';

export interface AiToolDescriptor {
  name: string;
  description: string;
  mode: AiToolMode;
  requiredPermission: OrganizationPermission;
  parametersSchema: Record<string, any>;
  category?: AiDelegationCategory;
  riskLevel?: AiActionRiskLevel;
  alwaysRequireApproval?: boolean;
  requiresApproval?: boolean;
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
      'Bulk-list lean lesson rows (id, scheduledAt, durationMins, status) for the teacher, filterable by classroomId, status, and date range (up to 100 in one call).',
    mode: 'read',
    requiredPermission: OrganizationPermission.LESSONS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        classroomId: { type: 'string' },
        status: { type: 'string' },
        fromDate: { type: 'string', description: 'ISO 8601 start timestamp' },
        toDate: { type: 'string', description: 'ISO 8601 end timestamp' },
        limit: { type: 'integer', minimum: 1, maximum: 100 },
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
  {
    name: 'get_classroom_performance_summary',
    description:
      'Compute deterministic classroom performance metrics (completion, average score, attendance, mastery, missing reports, per-student stats, and missingDataNotes) for a classroom.',
    mode: 'read',
    requiredPermission: OrganizationPermission.PROGRESS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        classroomId: { type: 'string', minLength: 1 },
        fromDate: { type: 'string', format: 'date-time' },
        toDate: { type: 'string', format: 'date-time' },
      },
      required: ['classroomId'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_learning_trends',
    description:
      'Retrieve weekly chronological learning trends (scheduled/completed lessons, reports submitted, score delta, and attendance rate) for the organization, classroom, or student.',
    mode: 'read',
    requiredPermission: OrganizationPermission.PROGRESS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        classroomId: { type: 'string' },
        studentId: { type: 'string' },
        weeks: { type: 'integer', minimum: 1, maximum: 26 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'draft_lesson_report',
    description:
      'Create or update an unpublished AI draft narrative (status ai_draft, parentCanView=false) for a lesson report grounded strictly in recorded classroom data.',
    mode: 'read',
    requiredPermission: OrganizationPermission.REPORTS_CREATE,
    parametersSchema: {
      type: 'object',
      properties: {
        reportId: { type: 'string' },
        lessonId: { type: 'string', minLength: 1 },
        studentId: { type: 'string' },
        aiGeneratedSummary: { type: 'string', minLength: 10, maxLength: 6000 },
      },
      required: ['lessonId', 'aiGeneratedSummary'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_subjects',
    description:
      'Look up active organization subjects by course/subject code or name. Only call this when the user asks what subjects exist; for create_classroom, pass subjectCode or subjectName directly without listing all subjects first.',
    mode: 'read',
    category: AiDelegationCategory.CLASSROOM_MANAGEMENT,
    riskLevel: AiActionRiskLevel.LOW,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.CLASSROOMS_READ,
    parametersSchema: {
      type: 'object',
      properties: {
        code: { type: 'string', description: 'Optional exact course/subject shortCode (e.g. MATH, MFM2P).' },
        search: { type: 'string', description: 'Optional subject name or code filter (e.g. Mathematics).' },
      },
      additionalProperties: false,
    },
  },
];

export const AI_WRITE_TOOL_CATALOG: readonly AiToolDescriptor[] = [
  {
    name: 'create_classroom',
    description:
      'Propose creating a new classroom in the organization for the authenticated teacher. Pass subjectCode (preferred when a course/subject code is given, e.g. MATH or MFM2P) or subjectName (e.g. "Mathematics") directly — the backend resolves subjectId automatically. Do NOT call list_subjects first when the user already gave a subject name or code, and NEVER ask the user for an internal subjectId.',
    mode: 'write',
    category: AiDelegationCategory.CLASSROOM_MANAGEMENT,
    riskLevel: AiActionRiskLevel.MEDIUM,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.CLASSROOMS_CREATE,
    parametersSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', minLength: 1, maxLength: 120 },
        subjectCode: {
          type: 'string',
          minLength: 1,
          description: 'Course or subject short code (e.g. MATH, MFM2P). Preferred when provided by the teacher.',
        },
        subjectName: {
          type: 'string',
          minLength: 1,
          description: 'Human-readable subject name (e.g. Mathematics, Physics). Automatically resolved to subjectId.',
        },
        subjectId: {
          type: 'string',
          minLength: 1,
          description: 'Optional internal subject ID. Omit if passing subjectCode or subjectName.',
        },
        lessonDurationMins: { type: 'integer', minimum: 15, maximum: 300 },
        maxStudents: { type: 'integer', minimum: 1, maximum: 500 },
        recurrenceDaysOfWeek: {
          type: 'array',
          items: { type: 'integer', minimum: 0, maximum: 6 },
          minItems: 1,
        },
        recurrenceStartTime: { type: 'string', pattern: '^\\d{2}:\\d{2}$' },
        recurrenceTimezone: { type: 'string', minLength: 1 },
        recurrenceIntervalWeeks: { type: 'integer', minimum: 1, maximum: 12 },
        recurrenceEffectiveFrom: { type: 'string', format: 'date-time' },
        recurrenceEffectiveUntil: {
          type: ['string', 'null'],
          format: 'date-time',
        },
      },
      required: [
        'name',
        'lessonDurationMins',
        'recurrenceDaysOfWeek',
        'recurrenceStartTime',
        'recurrenceTimezone',
        'recurrenceEffectiveFrom',
      ],
      additionalProperties: false,
    },
  },
  {
    name: 'update_classroom',
    description:
      'Propose updating settings or schedule recurrence of an existing classroom taught by the teacher.',
    mode: 'write',
    category: AiDelegationCategory.CLASSROOM_MANAGEMENT,
    riskLevel: AiActionRiskLevel.LOW,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.CLASSROOMS_UPDATE,
    parametersSchema: {
      type: 'object',
      properties: {
        classroomId: { type: 'string', minLength: 1 },
        name: { type: 'string', minLength: 1, maxLength: 120 },
        lessonDurationMins: { type: 'integer', minimum: 15, maximum: 300 },
        maxStudents: { type: 'integer', minimum: 1, maximum: 500 },
        recurrenceDaysOfWeek: {
          type: 'array',
          items: { type: 'integer', minimum: 0, maximum: 6 },
        },
        recurrenceStartTime: { type: 'string', pattern: '^\\d{2}:\\d{2}$' },
        recurrenceTimezone: { type: 'string', minLength: 1 },
        recurrenceIntervalWeeks: { type: 'integer', minimum: 1, maximum: 12 },
        recurrenceEffectiveFrom: { type: 'string', format: 'date-time' },
        recurrenceEffectiveUntil: {
          type: ['string', 'null'],
          format: 'date-time',
        },
      },
      required: ['classroomId'],
      additionalProperties: false,
    },
  },
  {
    name: 'pause_classroom',
    description: 'Propose pausing an active classroom taught by the teacher.',
    mode: 'write',
    category: AiDelegationCategory.CLASSROOM_MANAGEMENT,
    riskLevel: AiActionRiskLevel.MEDIUM,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.CLASSROOMS_UPDATE,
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
    name: 'close_classroom',
    description:
      'Propose permanently closing a classroom. High-risk: always requires explicit teacher confirmation.',
    mode: 'write',
    category: AiDelegationCategory.CLASSROOM_MANAGEMENT,
    riskLevel: AiActionRiskLevel.IRREVERSIBLE,
    alwaysRequireApproval: true,
    requiredPermission: OrganizationPermission.CLASSROOMS_UPDATE,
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
    name: 'enroll_student',
    description:
      'Propose enrolling a student in one of the teacher’s classrooms.',
    mode: 'write',
    category: AiDelegationCategory.STUDENT_ENROLLMENT,
    riskLevel: AiActionRiskLevel.MEDIUM,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.CLASSROOMS_MANAGE_STUDENTS,
    parametersSchema: {
      type: 'object',
      properties: {
        classroomId: { type: 'string', minLength: 1 },
        studentId: { type: 'string', minLength: 1 },
      },
      required: ['classroomId', 'studentId'],
      additionalProperties: false,
    },
  },
  {
    name: 'remove_student',
    description:
      'Propose removing a student from a classroom. High-risk: always requires explicit teacher confirmation.',
    mode: 'write',
    category: AiDelegationCategory.STUDENT_ENROLLMENT,
    riskLevel: AiActionRiskLevel.HIGH,
    alwaysRequireApproval: true,
    requiredPermission: OrganizationPermission.CLASSROOMS_MANAGE_STUDENTS,
    parametersSchema: {
      type: 'object',
      properties: {
        classroomId: { type: 'string', minLength: 1 },
        studentId: { type: 'string', minLength: 1 },
      },
      required: ['classroomId', 'studentId'],
      additionalProperties: false,
    },
  },
  {
    name: 'schedule_lesson',
    description: 'Propose scheduling a lesson in one of the teacher’s classrooms.',
    mode: 'write',
    category: AiDelegationCategory.LESSON_SCHEDULING,
    riskLevel: AiActionRiskLevel.LOW,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.LESSONS_SCHEDULE,
    parametersSchema: {
      type: 'object',
      properties: {
        classroomId: { type: 'string', minLength: 1 },
        scheduledAt: { type: 'string', format: 'date-time' },
        durationMins: { type: 'integer', minimum: 15, maximum: 300 },
        isRecurring: { type: 'boolean' },
      },
      required: ['classroomId', 'scheduledAt'],
      additionalProperties: false,
    },
  },
  {
    name: 'reschedule_lesson',
    description: 'Propose rescheduling an existing scheduled lesson.',
    mode: 'write',
    category: AiDelegationCategory.LESSON_SCHEDULING,
    riskLevel: AiActionRiskLevel.LOW,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.LESSONS_SCHEDULE,
    parametersSchema: {
      type: 'object',
      properties: {
        lessonId: { type: 'string', minLength: 1 },
        scheduledAt: { type: 'string', format: 'date-time' },
        durationMins: { type: 'integer', minimum: 15, maximum: 300 },
      },
      required: ['lessonId', 'scheduledAt'],
      additionalProperties: false,
    },
  },
  {
    name: 'bulk_update_lessons',
    description:
      'Propose updating durationMins and/or startTime+timezone across multiple scheduled lessons in a classroom in one batch.',
    mode: 'write',
    category: AiDelegationCategory.LESSON_SCHEDULING,
    riskLevel: AiActionRiskLevel.MEDIUM,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.LESSONS_SCHEDULE,
    parametersSchema: {
      type: 'object',
      properties: {
        classroomId: { type: 'string', minLength: 1 },
        lessonIds: {
          type: 'array',
          items: { type: 'string', minLength: 1 },
          description:
            'Optional explicit lesson IDs; omit to update all scheduled lessons in classroomId matching date range.',
        },
        fromDate: { type: 'string', format: 'date-time' },
        toDate: { type: 'string', format: 'date-time' },
        durationMins: { type: 'integer', minimum: 15, maximum: 300 },
        startTime: {
          type: 'string',
          pattern: '^\\d{2}:\\d{2}$',
          description: 'Optional new HH:mm local start time',
        },
        timezone: {
          type: 'string',
          description: 'IANA timezone (e.g. Africa/Lagos) used with startTime',
        },
      },
      required: ['classroomId'],
      additionalProperties: false,
    },
  },
  {
    name: 'start_lesson',
    description: 'Propose marking a scheduled lesson as in-progress/started.',
    mode: 'write',
    category: AiDelegationCategory.LESSON_SCHEDULING,
    riskLevel: AiActionRiskLevel.LOW,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.LESSONS_MANAGE,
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
    name: 'complete_lesson',
    description: 'Propose marking an active lesson as completed.',
    mode: 'write',
    category: AiDelegationCategory.LESSON_SCHEDULING,
    riskLevel: AiActionRiskLevel.MEDIUM,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.LESSONS_MANAGE,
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
    name: 'cancel_lesson',
    description:
      'Propose cancelling a scheduled lesson. High-risk: always requires explicit teacher confirmation.',
    mode: 'write',
    category: AiDelegationCategory.LESSON_SCHEDULING,
    riskLevel: AiActionRiskLevel.HIGH,
    alwaysRequireApproval: true,
    requiredPermission: OrganizationPermission.LESSONS_MANAGE,
    parametersSchema: {
      type: 'object',
      properties: {
        lessonId: { type: 'string', minLength: 1 },
        reason: { type: 'string', minLength: 3, maxLength: 500 },
      },
      required: ['lessonId', 'reason'],
      additionalProperties: false,
    },
  },
  {
    name: 'assign_cover_teacher',
    description: 'Propose assigning a cover teacher to an existing lesson.',
    mode: 'write',
    category: AiDelegationCategory.LESSON_SCHEDULING,
    riskLevel: AiActionRiskLevel.MEDIUM,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.LESSONS_MANAGE,
    parametersSchema: {
      type: 'object',
      properties: {
        lessonId: { type: 'string', minLength: 1 },
        coverTeacherId: { type: 'string', minLength: 1 },
      },
      required: ['lessonId', 'coverTeacherId'],
      additionalProperties: false,
    },
  },
  {
    name: 'save_lesson_plan',
    description:
      'Propose saving learning objectives, topics covered, teaching notes, and homework on a lesson board.',
    mode: 'write',
    category: AiDelegationCategory.LESSON_PLANNING,
    riskLevel: AiActionRiskLevel.LOW,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.LESSONS_MANAGE,
    parametersSchema: {
      type: 'object',
      properties: {
        boardId: { type: 'string', minLength: 1 },
        lessonId: { type: 'string', minLength: 1 },
        learningObjectives: { type: 'string' },
        topicsCovered: { type: 'string' },
        teachingNotes: { type: 'string' },
        homeworkDescription: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'send_classroom_message',
    description:
      'Propose posting a message or announcement to an existing classroom group messaging thread.',
    mode: 'write',
    category: AiDelegationCategory.MESSAGING,
    riskLevel: AiActionRiskLevel.MEDIUM,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.CONVERSATIONS_MANAGE,
    parametersSchema: {
      type: 'object',
      properties: {
        conversationId: { type: 'string', minLength: 1 },
        classroomId: { type: 'string', minLength: 1 },
        content: { type: 'string', minLength: 1, maxLength: 4000 },
        attachmentUrl: { type: ['string', 'null'] },
      },
      required: ['content'],
      additionalProperties: false,
    },
  },
  {
    name: 'send_student_message',
    description:
      'Propose sending a direct message to an enrolled student (parent direct messaging is strictly prohibited).',
    mode: 'write',
    category: AiDelegationCategory.MESSAGING,
    riskLevel: AiActionRiskLevel.MEDIUM,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.CONVERSATIONS_MANAGE,
    parametersSchema: {
      type: 'object',
      properties: {
        studentId: { type: 'string', minLength: 1 },
        classroomId: { type: 'string', minLength: 1 },
        subject: { type: 'string', maxLength: 200 },
        content: { type: 'string', minLength: 1, maxLength: 4000 },
        attachmentUrl: { type: ['string', 'null'] },
      },
      required: ['studentId', 'content'],
      additionalProperties: false,
    },
  },
  {
    name: 'create_assignment',
    description:
      'Propose creating a draft assignment question and attaching it to a lesson learning board.',
    mode: 'write',
    category: AiDelegationCategory.LESSON_PLANNING,
    riskLevel: AiActionRiskLevel.LOW,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.QUESTIONS_CREATE,
    parametersSchema: {
      type: 'object',
      properties: {
        boardId: { type: 'string', minLength: 1 },
        lessonId: { type: 'string', minLength: 1 },
        questionId: { type: 'string', minLength: 1 },
        stem: { type: 'string', minLength: 3 },
        subject: { type: 'string', minLength: 1 },
        type: {
          type: 'string',
          enum: ['mcq', 'short_answer', 'long_answer', 'image_upload'],
        },
        options: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              key: { type: 'string' },
              text: { type: 'string' },
            },
            required: ['key', 'text'],
          },
        },
        correctOptionKey: { type: ['string', 'null'] },
        markScheme: { type: ['string', 'null'] },
        maxMarks: { type: 'integer', minimum: 1, maximum: 500 },
        difficultyLevel: { type: 'integer', minimum: 1, maximum: 5 },
        mode: { type: 'string', enum: ['classwork', 'assignment'] },
        position: { type: 'integer', minimum: 0 },
        showOptions: { type: 'boolean' },
        dueAt: { type: ['string', 'null'], format: 'date-time' },
      },
      required: ['maxMarks'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_assignment',
    description:
      'Propose updating the content, mark scheme, or max marks of a teacher-owned assignment question.',
    mode: 'write',
    category: AiDelegationCategory.LESSON_PLANNING,
    riskLevel: AiActionRiskLevel.LOW,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.QUESTIONS_UPDATE,
    parametersSchema: {
      type: 'object',
      properties: {
        questionId: { type: 'string', minLength: 1 },
        stem: { type: 'string', minLength: 3 },
        options: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              key: { type: 'string' },
              text: { type: 'string' },
            },
            required: ['key', 'text'],
          },
        },
        correctOptionKey: { type: ['string', 'null'] },
        markScheme: { type: ['string', 'null'] },
        maxMarks: { type: 'integer', minimum: 1, maximum: 500 },
      },
      required: ['questionId'],
      additionalProperties: false,
    },
  },
  {
    name: 'publish_assignment',
    description:
      'Propose publishing assignment question(s) and switching the lesson board into live assignment mode. Always requires explicit teacher confirmation.',
    mode: 'write',
    category: AiDelegationCategory.REPORTS_AND_ASSESSMENTS,
    riskLevel: AiActionRiskLevel.HIGH,
    alwaysRequireApproval: true,
    requiredPermission: OrganizationPermission.QUESTIONS_PUBLISH,
    parametersSchema: {
      type: 'object',
      properties: {
        boardId: { type: 'string', minLength: 1 },
        lessonId: { type: 'string', minLength: 1 },
        questionId: { type: 'string', minLength: 1 },
        questionIds: {
          type: 'array',
          items: { type: 'string', minLength: 1 },
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'submit_lesson_report',
    description:
      'Propose approving a reviewed AI report summary and submitting the lesson report (sets parentCanView=true). High-risk: always requires explicit teacher confirmation.',
    mode: 'write',
    category: AiDelegationCategory.REPORTS_AND_ASSESSMENTS,
    riskLevel: AiActionRiskLevel.HIGH,
    alwaysRequireApproval: true,
    requiredPermission: OrganizationPermission.REPORTS_SUBMIT,
    parametersSchema: {
      type: 'object',
      properties: {
        reportId: { type: 'string', minLength: 1 },
        editedSummary: { type: 'string', minLength: 1, maxLength: 6000 },
      },
      required: ['reportId'],
      additionalProperties: false,
    },
  },
  {
    name: 'upsert_board_math_object',
    description:
      'Insert or update a structured math_expression object (recognized LaTeX + SymPy solution steps) on a LearningBoard.',
    mode: 'write',
    category: AiDelegationCategory.LESSON_PLANNING,
    riskLevel: AiActionRiskLevel.LOW,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.LESSONS_MANAGE,
    parametersSchema: {
      type: 'object',
      properties: {
        boardId: { type: 'string', minLength: 1 },
        objectId: { type: 'string', minLength: 1 },
        latex: { type: 'string', minLength: 1 },
        finalAnswerLatex: { type: 'string' },
        displayMode: {
          type: 'string',
          enum: ['answer_only', 'full_working', 'step_reveal'],
        },
        solutionSteps: { type: 'array' },
        boundingBox: { type: 'object' },
      },
      required: ['boardId', 'objectId', 'latex'],
      additionalProperties: false,
    },
  },
  {
    name: 'upsert_board_graph_object',
    description:
      'Insert or update an interactive JSXGraph coordinate graph object on a LearningBoard.',
    mode: 'write',
    category: AiDelegationCategory.LESSON_PLANNING,
    riskLevel: AiActionRiskLevel.LOW,
    alwaysRequireApproval: false,
    requiredPermission: OrganizationPermission.LESSONS_MANAGE,
    parametersSchema: {
      type: 'object',
      properties: {
        boardId: { type: 'string', minLength: 1 },
        objectId: { type: 'string', minLength: 1 },
        equations: { type: 'array', items: { type: 'string' } },
        viewport: { type: 'object' },
        keyPoints: { type: 'object' },
        sliders: { type: 'object' },
        position: { type: 'object' },
        dimensions: { type: 'object' },
      },
      required: ['boardId', 'objectId', 'equations'],
      additionalProperties: false,
    },
  },
];

export const AI_ALL_TOOL_CATALOG: readonly AiToolDescriptor[] = [
  ...AI_READ_TOOL_CATALOG,
  ...AI_WRITE_TOOL_CATALOG,
];

export function findAiToolDescriptor(
  toolName: string,
): AiToolDescriptor | undefined {
  return AI_ALL_TOOL_CATALOG.find((tool) => tool.name === toolName);
}

export function findAiWriteToolDescriptor(
  toolName: string,
): AiToolDescriptor | undefined {
  return AI_WRITE_TOOL_CATALOG.find((tool) => tool.name === toolName);
}
