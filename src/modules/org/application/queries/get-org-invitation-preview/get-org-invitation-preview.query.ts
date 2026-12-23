import { Query } from '@nestjs/cqrs';
import { OrganizationInvitationPreviewDTO } from './get-org-invitation-preview.dto';

export class GetOrganizationInvitationPreviewQuery extends Query<OrganizationInvitationPreviewDTO> {
  constructor(public readonly rawToken: string) {
    super();
  }
}
