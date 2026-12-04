export class SearchCurriculumNodesQuery {
  constructor(
    public readonly query: string,
    public readonly curriculumId?: string,
    public readonly gradeNumber?: number,
    public readonly courseCode?: string,
  ) {}
}
