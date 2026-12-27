import { IQuery, IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  IOrganizationRepository,
  OrganizationId,
  OrganizationNotFound,
} from '../../../domain';
import {
  OrganizationSettingsCatalogDTO,
  OrganizationSettingsResponseDTO,
} from '../../../presentation/dto';

export const ORG_SETTINGS_CATALOG: OrganizationSettingsCatalogDTO = {
  lessonDurations: [
    { value: '30', label: '30 minutes' },
    { value: '45', label: '45 minutes' },
    { value: '60', label: '1 hour (60 mins)' },
    { value: '90', label: '1.5 hours (90 mins)' },
    { value: '120', label: '2 hours (120 mins)' },
  ],
  bufferTimes: [
    { value: '0', label: 'No buffer' },
    { value: '5', label: '5 minutes' },
    { value: '10', label: '10 minutes' },
    { value: '15', label: '15 minutes' },
    { value: '30', label: '30 minutes' },
  ],
};

export class GetOrganizationSettingsQuery implements IQuery {
  constructor(public readonly orgId: string) {}
}

@QueryHandler(GetOrganizationSettingsQuery)
export class GetOrganizationSettingsHandler
  implements IQueryHandler<GetOrganizationSettingsQuery, OrganizationSettingsResponseDTO>
{
  constructor(private readonly orgRepository: IOrganizationRepository) {}

  async execute(
    query: GetOrganizationSettingsQuery,
  ): Promise<OrganizationSettingsResponseDTO> {
    const org = await this.orgRepository.findById(
      OrganizationId.from(query.orgId),
    );
    if (!org) {
      throw new OrganizationNotFound();
    }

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
