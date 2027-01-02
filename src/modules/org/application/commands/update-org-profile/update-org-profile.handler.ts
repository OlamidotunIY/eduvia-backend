import { Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IOrganizationAuthorizationQueryPort, PrismaService } from '@modules/shared';
import { UpdateOrganizationProfileCommand } from './update-org-profile.command';
import { UpdateOrganizationProfileResult } from './update-org-profile.result';
import {
  IOrganizationRepository,
} from '../../../domain/repository';
import {
  OrganizationId,
  OrganizationInvariantError,
  OrganizationNotFound,
  OrganizationPermission,
} from '../../../domain';
import { loadPlatformSupportedCountries } from '../../../presentation/services/supported-jurisdictions.catalog';

@CommandHandler(UpdateOrganizationProfileCommand)
export class UpdateOrganizationProfileHandler
  implements ICommandHandler<UpdateOrganizationProfileCommand, UpdateOrganizationProfileResult>
{
  constructor(
    private readonly orgRepository: IOrganizationRepository,
    private readonly authorizationQuery: IOrganizationAuthorizationQueryPort,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  async execute(
    command: UpdateOrganizationProfileCommand,
  ): Promise<UpdateOrganizationProfileResult> {
    const { payload } = command;

    const authorization = await this.authorizationQuery.getEffectiveAuthorization(
      payload.orgId,
      payload.callerUserId,
    );

    if (!authorization?.isActive || !authorization.permissions.includes(OrganizationPermission.ORGANIZATION_UPDATE)) {
      throw new OrganizationInvariantError('Caller cannot update this organization');
    }

    const org = await this.orgRepository.findById(
      OrganizationId.from(payload.orgId),
    );
    if (!org) {
      throw new OrganizationNotFound();
    }

    let nextSupportedCountries = payload.supportedCountries;
    let nextSupportedJurisdictions = payload.supportedJurisdictions;

    if (
      this.prisma &&
      (payload.supportedJurisdictions !== undefined || payload.supportedCountries !== undefined)
    ) {
      const catalog = await loadPlatformSupportedCountries(this.prisma);
      const countryByCode = new Map(catalog.map((c) => [c.code, c]));
      const countryByJurisdiction = new Map<string, string>();
      for (const c of catalog) {
        for (const j of c.jurisdictions) {
          countryByJurisdiction.set(j.code, c.code);
        }
      }

      if (payload.supportedJurisdictions !== undefined) {
        const normalizedJ = Array.from(
          new Set(
            payload.supportedJurisdictions
              .map((j) => j.trim().toUpperCase())
              .filter(Boolean),
          ),
        );
        const unsupported = normalizedJ.filter((j) => !countryByJurisdiction.has(j));
        if (unsupported.length > 0) {
          throw new OrganizationInvariantError(
            `Unsupported curriculum jurisdiction(s): ${unsupported.join(', ')}`,
          );
        }
        nextSupportedJurisdictions = normalizedJ;
        nextSupportedCountries = Array.from(
          new Set(normalizedJ.map((j) => countryByJurisdiction.get(j)!)),
        ).sort();
      } else if (payload.supportedCountries !== undefined) {
        const normalizedC = Array.from(
          new Set(
            payload.supportedCountries
              .map((c) => c.trim().toUpperCase())
              .filter(Boolean),
          ),
        );
        const unsupported = normalizedC.filter((c) => !countryByCode.has(c));
        if (unsupported.length > 0) {
          throw new OrganizationInvariantError(
            `Unsupported country code(s): ${unsupported.join(', ')}`,
          );
        }
        const autoJurisdictions = new Set<string>();
        for (const c of normalizedC) {
          const entry = countryByCode.get(c)!;
          if (entry.singleRegion && entry.jurisdictions[0]) {
            autoJurisdictions.add(entry.jurisdictions[0].code);
          } else {
            const existingValid = org.supportedJurisdictions.filter(
              (j) => countryByJurisdiction.get(j) === c,
            );
            if (existingValid.length === 0) {
              throw new OrganizationInvariantError(
                `Country ${c} has multiple curriculum regions (${entry.jurisdictions.map((j) => j.code).join(', ')}). Select specific supportedJurisdictions.`,
              );
            }
            for (const j of existingValid) autoJurisdictions.add(j);
          }
        }
        nextSupportedCountries = normalizedC;
        nextSupportedJurisdictions = Array.from(autoJurisdictions).sort();
      }
    }

    org.updateProfile({
      name: payload.name,
      description: payload.description,
      logoUrl: payload.logoUrl,
      coverImageUrl: payload.coverImageUrl,
      marketplaceFaqs: payload.marketplaceFaqs,
      websiteUrl: payload.websiteUrl,
      contactEmail: payload.contactEmail,
      publicContactEmail: payload.publicContactEmail,
      contactPhone: payload.contactPhone,
      country: payload.country,
      supportedCountries: nextSupportedCountries,
      supportedJurisdictions: nextSupportedJurisdictions,
      timezone: payload.timezone,
      correlationId: payload.correlationId,
    });

    await this.orgRepository.save(org);

    return {
      id: org.getId(),
    };
  }
}
