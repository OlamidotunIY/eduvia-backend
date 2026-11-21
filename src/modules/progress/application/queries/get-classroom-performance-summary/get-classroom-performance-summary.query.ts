export class GetClassroomPerformanceSummaryQuery {
  constructor(
    public readonly orgId: string,
    public readonly classroomId: string,
    public readonly options?: {
      teacherId?: string;
      enforceTeacherOwnership?: boolean;
      fromDate?: Date;
      toDate?: Date;
    },
  ) {}
}
