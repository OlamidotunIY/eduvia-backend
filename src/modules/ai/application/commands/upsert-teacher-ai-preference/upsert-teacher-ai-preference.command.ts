export class UpsertTeacherAiPreferenceCommand {
  constructor(
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly tone?: string,
    public readonly defaultModel?: string | null,
    public readonly voiceEnabled?: boolean,
    public readonly customNotes?: string | null,
  ) {}
}
