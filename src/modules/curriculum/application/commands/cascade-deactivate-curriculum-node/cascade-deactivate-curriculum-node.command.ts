export class CascadeDeactivateCurriculumNodeCommand {
  constructor(
    public readonly payload: {
      nodeId: string;
      correlationId?: string;
    },
  ) {}
}
