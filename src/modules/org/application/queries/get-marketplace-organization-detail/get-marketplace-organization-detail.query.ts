import { Query } from '@nestjs/cqrs';
import { MarketplaceOrganizationDetailDTO } from '../list-marketplace-organizations/list-marketplace-organizations.payload';

export class GetMarketplaceOrganizationDetailQuery extends Query<MarketplaceOrganizationDetailDTO> {
  constructor(public readonly slugOrId: string) {
    super();
  }
}
