import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { IOrganizationAuthorizationQueryPort } from '@modules/shared';
import {
  IOrganizationRepository,
  OrganizationId,
  OrganizationInvariantError,
  OrganizationNotFound,
  OrganizationPermission,
} from '../../../domain';
import { OrganizationSettingsResponseDTO } from '../../../presentation/dto';
import { ORG_SETTINGS_CATALOG } from '../../queries/get-org-settings';

export class UpdateOrganizationSettingsCommand implements ICommand {
  constructor(
    public readonly payload: {
      orgId: string;
      callerUserId: string;
      defaultLessonDurationMins?: number;
      lessonBufferMins?: number;
      aiLessonNoteDrafting?: boolean;
      autoRecordLiveLessons?: boolean;
      instantStudentBooking?: boolean;
    },
  ) {}
}

@CommandHandler(UpdateOrganizationSettingsCommand)
export class UpdateOrganizationSettingsHandler
  implements
    ICommandHandler<
      UpdateOrganizationSettingsCommand,
      OrganizationSettingsResponseDTO
    >
{
  constructor(
    private readonly orgRepository: IOrganizationRepository,
    private readonly authorizationQuery: IOrganizationAuthorizationQueryPort,
  ) {}

  async execute(
    command: UpdateOrganizationSettingsCommand,
  ): Promise<OrganizationSettingsResponseDTO> {
    const { payload } = command;

    const authorization =
      await this.authorizationQuery.getEffectiveAuthorization(
        payload.orgId,
        payload.callerUserId,
      );
    const canManage =
      authorization?.isActive &&
      (authorization.permissions.includes(
        OrganizationPermission.ORGANIZATION_SCHEDULING_MANAGE,
      ) ||
        authorization.permissions.includes(
          OrganizationPermission.ORGANIZATION_UPDATE,
        ));
    if (!canManage) {
      throw new OrganizationInvariantError(
        'Caller cannot update organization scheduling settings',
      );
    }

    const org = await this.orgRepository.findById(
      OrganizationId.from(payload.orgId),
    );
    if (!org) {
      throw new OrganizationNotFound();
    }

    org.updateSchedulingSettings({
      defaultLessonDurationMins: payload.defaultLessonDurationMins,
      lessonBufferMins: payload.lessonBufferMins,
      aiLessonNoteDrafting: payload.aiLessonNoteDrafting,
      autoRecordLiveLessons: payload.autoRecordLiveLessons,
      instantStudentBooking: payload.instantStudentBooking,
    });

    await this.orgRepository.save(org);

    return {
      orgId: org.getId(),
      defaultLessonDurationMins: org.defaultLessonDurationMins,
      lessonBufferMins: org.lessonBufferMins,
      aiLessonNoteDrafting: org.aiLessonNoteDrafting,
      autoRecordLiveLessons: org.autoRecordLiveLessons,
      instantStudentBooking: org.instantStudentBooking,
      catalog: ORG_SETTINGS_CATALOG,
    };
  }
}
