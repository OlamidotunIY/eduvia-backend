export class GetLearningTrendsQuery {
  constructor(
    public readonly orgId: string,
    public readonly options?: {
      classroomId?: string;
      studentId?: string;
      teacherId?: string;
      weeks?: number;
    },
  ) {}
}
