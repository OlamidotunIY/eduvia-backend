export class GetAiToolsCatalogQuery {
  constructor(
    public readonly livePermissions: string[],
    public readonly includeWriteTools = true,
    public readonly orgId?: string,
    public readonly teacherId?: string,
  ) {}
}
