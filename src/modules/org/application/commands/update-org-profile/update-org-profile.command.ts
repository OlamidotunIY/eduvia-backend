import { Command } from '@nestjs/cqrs';
import { UpdateOrganizationProfileResult } from './update-org-profile.result';

export class UpdateOrganizationProfileCommand extends Command<UpdateOrganizationProfileResult> {
  constructor(
    public readonly payload: {
      orgId: string;
      callerUserId: string;
      name?: string;
      description?: string | null;
      logoUrl?: string | null;
      coverImageUrl?: string | null;
      marketplaceFaqs?: Array<{ question: string; answer: string }>;
      websiteUrl?: string | null;
      contactEmail?: string;
      publicContactEmail?: string | null;
      contactPhone?: string | null;
      country?: string;
      supportedCountries?: string[];
      supportedJurisdictions?: string[];
      timezone?: string;
      correlationId: string;
    },
  ) {
    super();
  }
}
