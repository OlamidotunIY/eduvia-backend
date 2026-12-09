export class ListCurriculumNodesQuery {
  constructor(
    public readonly curriculumId: string,
    public readonly depth?: number,
    public readonly gradeNumber?: number,
    public readonly courseCode?: string,
  ) {}
}
