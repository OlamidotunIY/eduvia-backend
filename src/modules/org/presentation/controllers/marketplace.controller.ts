import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import {
  AuthGuard,
  CurrentUser,
  type CurrentUserPayload,
} from '@modules/shared';
import {
  MarketplaceOrganizationDetailDTO,
  MarketplaceOrganizationDTO,
  MarketplaceSubjectDTO,
  MarketplaceTeacherProfileDTO,
  MyTeacherApplicationDTO,
} from '../../application/queries';
import { SupportedCountryDTO } from '../dto';
import { OrganizationService } from '../services';

@ApiTags('Marketplace')
@Controller('marketplace')
export class MarketplaceController {
  constructor(private readonly organizationService: OrganizationService) {}

  @Get('countries')
  @ApiOperation({
    summary: 'List supported countries for Eduvia organizations and marketplace listings',
  })
  @ApiOkResponse({ type: SupportedCountryDTO, isArray: true })
  async listSupportedCountries(): Promise<SupportedCountryDTO[]> {
    return this.organizationService.getSupportedCountries();
  }

  @Get('organizations')
  @ApiOperation({
    summary: 'List active organizations available in the marketplace',
  })
  @ApiQuery({
    name: 'country',
    required: false,
    type: String,
    description: 'Optional ISO alpha-2 country code to filter organizations accepting students from that country',
  })
  @ApiOkResponse({ type: MarketplaceOrganizationDTO, isArray: true })
  async listOrganizations(
    @Query('country') country?: string,
  ): Promise<MarketplaceOrganizationDTO[]> {
    return this.organizationService.listMarketplaceOrganizations(country);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('bearer')
  @Get('my-applications')
  @ApiOperation({
    summary: 'List teacher applications submitted by the signed-in user',
  })
  @ApiOkResponse({ type: MyTeacherApplicationDTO, isArray: true })
  async listMyApplications(
    @CurrentUser() currentUser: CurrentUserPayload,
  ): Promise<MyTeacherApplicationDTO[]> {
    return this.organizationService.getMyTeacherApplications(currentUser.userId);
  }

  @Get('organizations/:slugOrId')
  @ApiOperation({
    summary: 'Get public marketplace profile, subjects, and plans for an organization',
  })
  @ApiOkResponse({ type: MarketplaceOrganizationDetailDTO })
  async getOrganizationDetail(
    @Param('slugOrId') slugOrId: string,
  ): Promise<MarketplaceOrganizationDetailDTO> {
    return this.organizationService.getMarketplaceOrganizationDetail(slugOrId);
  }

  @Get('organizations/:organizationId/subjects')
  @ApiOperation({
    summary: 'List active subjects offered by an organization for teacher applications',
  })
  @ApiOkResponse({ type: MarketplaceSubjectDTO, isArray: true })
  async listOrganizationSubjects(
    @Param('organizationId') organizationId: string,
  ): Promise<MarketplaceSubjectDTO[]> {
    return this.organizationService.listMarketplaceOrganizationSubjects(organizationId);
  }

  @Get('teachers/:userId')
  @ApiOperation({
    summary: 'Get public educator portfolio, verified career stats, and affiliated academies',
  })
  @ApiOkResponse({ type: MarketplaceTeacherProfileDTO })
  async getTeacherProfile(
    @Param('userId') userId: string,
  ): Promise<MarketplaceTeacherProfileDTO> {
    return this.organizationService.getMarketplaceTeacherProfile(userId);
  }
}
