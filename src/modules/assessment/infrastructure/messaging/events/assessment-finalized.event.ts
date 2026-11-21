export class AssessmentFinalizedEvent {
  static readonly eventName = 'AssessmentFinalizedEvent';

  constructor(
    public readonly payload: {
      studentId: string;
      scorePercent: number;
      curriculumNodeId?: string;
      orgId?: string;
      lessonId?: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
