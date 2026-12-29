/**
 * Purpose: Command payload to reconcile a single lesson's time-driven lifecycle via the Lesson aggregate.
 * Responsibilities: Carries snapshot context from the scheduler to ReconcileLessonLifecycleHandler.
 * Non-responsibilities: Contains no transition logic or persistence code.
 * Collaborators: LessonLifecycleScheduler, ReconcileLessonLifecycleHandler.
 */
export interface ReconcileLessonLifecyclePayload {
  lessonId: string;
  now?: Date;
  correlationId?: string;
}

export class ReconcileLessonLifecycleCommand {
  constructor(public readonly payload: ReconcileLessonLifecyclePayload) {}
}
