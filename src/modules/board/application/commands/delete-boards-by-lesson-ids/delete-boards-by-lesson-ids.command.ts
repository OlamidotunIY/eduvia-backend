export class DeleteBoardsByLessonIdsCommand {
  constructor(
    public readonly payload: {
      lessonIds: string[];
    },
  ) {}
}
