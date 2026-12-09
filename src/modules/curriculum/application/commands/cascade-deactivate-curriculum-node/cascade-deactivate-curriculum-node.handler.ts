import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import { CascadeDeactivateCurriculumNodeCommand } from './cascade-deactivate-curriculum-node.command';
import { CurriculumNodeId, ICurriculumNodeRepository } from '../../../domain';
import { DeactivateCurriculumNodeCommand } from '../deactivate-curriculum-node';

@CommandHandler(CascadeDeactivateCurriculumNodeCommand)
export class CascadeDeactivateCurriculumNodeHandler
  implements ICommandHandler<CascadeDeactivateCurriculumNodeCommand, void>
{
  private readonly logger = new Logger(CascadeDeactivateCurriculumNodeHandler.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly nodeRepository: ICurriculumNodeRepository,
  ) {}

  async execute(command: CascadeDeactivateCurriculumNodeCommand): Promise<void> {
    const { nodeId, correlationId } = command.payload;
    this.logger.log(`Executing cascade deactivation for node ${nodeId}`);

    const children = await this.nodeRepository.findByParentId(CurriculumNodeId.from(nodeId));
    for (const child of children) {
      if (child.isActive) {
        await this.commandBus.execute(
          new DeactivateCurriculumNodeCommand({
            id: child.id.unpack(),
            correlationId,
          }),
        );
      }
    }
  }
}
