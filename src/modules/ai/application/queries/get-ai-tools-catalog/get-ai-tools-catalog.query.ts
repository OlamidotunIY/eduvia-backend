export class GetAiToolsCatalogQuery {
  constructor(
    public readonly livePermissions: string[],
    public readonly includeWriteTools = true,
  ) {}
}
