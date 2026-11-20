export class GetTeacherAiPreferencesQuery {
  constructor(
    public readonly orgId: string,
    public readonly teacherId: string,
  ) {}
}
