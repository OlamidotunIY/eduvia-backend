/**
 * Lean, token-efficient projection helpers for Eduvia AI read tools.
 *
 * Strips UI/internal metadata (`orgId`, `createdAt`, `updatedAt`, `avatarUrl`,
 * `canvasState`, null/undefined keys, etc.) so only the exact fields the AI
 * needs to reason and invoke write tools enter the LLM context window.
 */

export function truncateText(value: unknown, maxChars: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, maxChars - 1)}…`;
}

export function toIsoOrUndefined(value: unknown): string | undefined {
  if (!value) return undefined;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' && value.trim()) return value;
  return undefined;
}

export function compactObject<T extends Record<string, any>>(obj: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined || val === null || val === '') continue;
    if (Array.isArray(val) && val.length === 0) continue;
    out[key] = val;
  }
  return out;
}

export function projectClassroomListItem(c: any): Record<string, any> {
  const rec = c?.recurrence ?? {};
  return compactObject({
    id: c?.id,
    name: c?.name,
    subjectName: c?.subjectName ?? c?.subject?.name,
    status: c?.status,
    durationMins: c?.lessonDurationMins ?? c?.durationMins,
    days: rec.daysOfWeek ?? c?.recurrenceDaysOfWeek,
    startTime: rec.startTime ?? c?.recurrenceStartTime,
    timezone: rec.timezone ?? c?.recurrenceTimezone,
    studentCount:
      typeof c?.studentCount === 'number'
        ? c.studentCount
        : typeof c?.enrolledCount === 'number'
          ? c.enrolledCount
          : undefined,
  });
}

export function projectClassroomDetails(c: any): Record<string, any> {
  const rec = c?.recurrence ?? {};
  const recurrence = compactObject({
    days: rec.daysOfWeek ?? c?.recurrenceDaysOfWeek,
    startTime: rec.startTime ?? c?.recurrenceStartTime,
    timezone: rec.timezone ?? c?.recurrenceTimezone,
    intervalWeeks: rec.intervalWeeks ?? c?.recurrenceIntervalWeeks,
    effectiveFrom: toIsoOrUndefined(
      rec.effectiveFrom ?? c?.recurrenceEffectiveFrom,
    ),
    effectiveUntil: toIsoOrUndefined(
      rec.effectiveUntil ?? c?.recurrenceEffectiveUntil,
    ),
  });

  return compactObject({
    id: c?.id,
    name: c?.name,
    subjectId: c?.subjectId,
    subjectName: c?.subjectName ?? c?.subject?.name,
    status: c?.status,
    durationMins: c?.lessonDurationMins ?? c?.durationMins,
    maxStudents: c?.maxStudents,
    studentCount:
      typeof c?.studentCount === 'number'
        ? c.studentCount
        : typeof c?.enrolledCount === 'number'
          ? c.enrolledCount
          : undefined,
    recurrence: Object.keys(recurrence).length > 0 ? recurrence : undefined,
  });
}

export function projectClassroomStudent(s: any): Record<string, any> {
  const name =
    s?.fullName ||
    s?.name ||
    s?.student?.fullName ||
    `${s?.firstName ?? s?.student?.firstName ?? ''} ${s?.lastName ?? s?.student?.lastName ?? ''}`.trim();
  return compactObject({
    studentId: s?.studentId ?? s?.userId ?? s?.id,
    name: name || undefined,
    email: s?.email ?? s?.student?.email,
    status: s?.status,
  });
}

export function projectLessonListItem(
  l: any,
  opts?: { omitClassroomId?: boolean },
): Record<string, any> {
  return compactObject({
    id: l?.id,
    classroomId: opts?.omitClassroomId ? undefined : l?.classroomId,
    classroomName: opts?.omitClassroomId
      ? undefined
      : (l?.classroomName ?? l?.classroom?.name),
    scheduledAt: toIsoOrUndefined(l?.scheduledAt),
    durationMins: l?.durationMins,
    status: l?.status,
  });
}

export function projectLessonDetails(l: any): Record<string, any> {
  return compactObject({
    id: l?.id,
    classroomId: l?.classroomId,
    classroomName: l?.classroomName ?? l?.classroom?.name,
    scheduledAt: toIsoOrUndefined(l?.scheduledAt),
    durationMins: l?.durationMins,
    status: l?.status,
    teacherId: l?.teacherId,
    coverTeacherId: l?.coverTeacherId,
    boardId: l?.boardId ?? l?.board?.id,
    cancelReason: truncateText(l?.cancelledReason ?? l?.cancelReason, 200),
  });
}

export function projectBoardSummary(b: any): Record<string, any> {
  return compactObject({
    id: b?.id,
    mode: b?.mode,
    learningObjectives: b?.learningObjectives ?? b?.planObjectives,
    topicsCovered: b?.topicsCovered ?? b?.planTopicNodeIds,
    teachingNotes: truncateText(b?.teachingNotes ?? b?.planNotes, 600),
    homeworkDescription: truncateText(
      b?.homeworkDescription ?? b?.planHomework,
      400,
    ),
  });
}

export function projectBoardQuestion(q: any): Record<string, any> {
  return compactObject({
    id: q?.id,
    questionId: q?.questionId,
    stem: truncateText(q?.stem ?? q?.question?.stem, 300),
    type: q?.type ?? q?.question?.type,
    maxMarks: q?.maxMarks ?? q?.question?.maxMarks,
    mode: q?.mode,
    position: q?.position,
    dueAt: toIsoOrUndefined(q?.dueAt),
  });
}

export function projectStudentResponse(r: any): Record<string, any> {
  return compactObject({
    studentId: r?.studentId,
    status: r?.status ?? (r?.gradedAt ? 'graded' : 'submitted'),
    score: r?.score ?? r?.marksAwarded,
    maxMarks: r?.maxMarks,
    answerPreview: truncateText(
      r?.textAnswer ?? r?.selectedOptionKey ?? r?.answer ?? r?.content,
      200,
    ),
  });
}

export function projectStudentProgressItem(p: any): Record<string, any> {
  return compactObject({
    subjectId: p?.subjectId,
    subjectName: p?.subjectName ?? p?.subject?.name,
    avgScore: p?.averageScore ?? p?.avgScore,
    attendanceRate: p?.attendanceRate,
    lessonsCompleted: p?.lessonsCompleted ?? p?.completedLessons,
  });
}

export function projectMasteryRecord(m: any): Record<string, any> {
  return compactObject({
    topic: m?.topicName ?? m?.topic ?? m?.curriculumNodeTitle ?? m?.nodeId,
    level: m?.masteryLevel ?? m?.level,
    score: m?.score ?? m?.masteryScore,
  });
}

export function projectLessonReport(r: any): Record<string, any> | null {
  if (!r) return null;
  return compactObject({
    id: r?.id,
    lessonId: r?.lessonId,
    studentId: r?.studentId,
    status: r?.status,
    parentCanView: r?.parentCanView,
    summary: truncateText(
      r?.finalSummary ?? r?.teacherSummary ?? r?.aiGeneratedSummary ?? r?.summary,
      1200,
    ),
    submittedAt: toIsoOrUndefined(r?.submittedAt),
  });
}

export function projectConversationListItem(c: any): Record<string, any> {
  return compactObject({
    id: c?.id,
    classroomId: c?.classroomId,
    title: c?.title ?? c?.name,
    lastMessagePreview: truncateText(
      c?.lastMessage?.content ?? c?.lastMessagePreview,
      120,
    ),
    lastMessageAt: toIsoOrUndefined(
      c?.lastMessageAt ?? c?.lastMessage?.createdAt,
    ),
  });
}

export function projectConversationDetail(c: any, maxMessages = 10): Record<string, any> {
  const rawMessages = Array.isArray(c?.messages) ? c.messages : [];
  return compactObject({
    id: c?.id,
    classroomId: c?.classroomId,
    title: c?.title ?? c?.name,
    messages: rawMessages.slice(-maxMessages).map((m: any) =>
      compactObject({
        senderRole: m?.senderRole ?? m?.sender?.role,
        senderName: m?.senderName ?? m?.sender?.fullName,
        content: truncateText(m?.content, 300),
        sentAt: toIsoOrUndefined(m?.createdAt ?? m?.sentAt),
      }),
    ),
  });
}

export function projectPerformanceSummary(p: any): Record<string, any> {
  if (!p || typeof p !== 'object') return {};
  const students = Array.isArray(p.students ?? p.perStudentStats)
    ? (p.students ?? p.perStudentStats).slice(0, 25).map((s: any) =>
        compactObject({
          studentId: s?.studentId,
          name: s?.studentName ?? s?.name,
          avgScore: s?.averageScore ?? s?.avgScore,
          attendanceRate: s?.attendanceRate,
        }),
      )
    : undefined;
  return compactObject({
    classroomId: p.classroomId,
    completionRate: p.completionRate,
    avgScore: p.averageScore ?? p.avgScore,
    attendanceRate: p.attendanceRate,
    missingReportCount: p.missingReportCount ?? p.missingReportsCount,
    students,
    notes: Array.isArray(p.missingDataNotes)
      ? p.missingDataNotes.slice(0, 5)
      : undefined,
  });
}

export function projectLearningTrends(t: any): Record<string, any> {
  if (!t || typeof t !== 'object') return {};
  const rawWeeks = Array.isArray(t.weeks ?? t.trends) ? (t.weeks ?? t.trends) : [];
  return compactObject({
    weeks: rawWeeks.slice(-12).map((w: any) =>
      compactObject({
        weekStart: toIsoOrUndefined(w?.weekStart ?? w?.periodStart),
        scheduled: w?.scheduledLessons ?? w?.scheduled,
        completed: w?.completedLessons ?? w?.completed,
        reportsSubmitted: w?.reportsSubmitted,
        avgScore: w?.averageScore ?? w?.avgScore,
        attendanceRate: w?.attendanceRate,
      }),
    ),
  });
}
