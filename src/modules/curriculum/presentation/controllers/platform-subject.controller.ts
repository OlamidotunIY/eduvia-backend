import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { AuthGuard } from '@modules/shared';
import {
  PlatformSubjectDto,
  PlatformSubjectTaxonomyDto,
} from '../../application/queries';
import { CurriculumService } from '../services/curriculum.service';
import { CurriculumEditorGuard } from '../guards';
import {
  CreatePlatformSubjectDto,
  CreateSubjectCurriculumMappingDto,
} from '../dto';

@Controller('platform-subjects')
export class PlatformSubjectController {
  constructor(private readonly curriculumService: CurriculumService) {}

  @Get()
  @ApiOkResponse({ type: PlatformSubjectDto, isArray: true })
  async listPlatformSubjects(@Query('activeOnly') activeOnly?: string) {
    const isBool = activeOnly !== undefined ? activeOnly === 'true' : undefined;
    return this.curriculumService.listPlatformSubjects(isBool);
  }

  @Get('taxonomy')
  @ApiOkResponse({ type: PlatformSubjectTaxonomyDto, isArray: true })
  async getPlatformSubjectsTaxonomy(@Query('category') category?: string) {
    return this.curriculumService.getPlatformSubjectsTaxonomy(category);
  }

  @Post()
  @UseGuards(AuthGuard, CurriculumEditorGuard)
  async createPlatformSubject(@Body() dto: CreatePlatformSubjectDto) {
    return this.curriculumService.createPlatformSubject(dto);
  }

  @Post(':id/curriculum-mapping')
  @UseGuards(AuthGuard, CurriculumEditorGuard)
  async createSubjectCurriculumMapping(
    @Param('id') id: string,
    @Body() dto: CreateSubjectCurriculumMappingDto,
  ) {
    return this.curriculumService.createSubjectCurriculumMapping(id, dto);
  }
}
