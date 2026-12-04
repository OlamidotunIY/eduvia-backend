import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiQuery } from '@nestjs/swagger';
import { AuthGuard, CorrelationId } from '@modules/shared';
import {
  CurriculumNodeDto,
  CurriculumProfileDetailDto,
  CurriculumSummaryDto,
  CurriculumTreeNodeDto,
} from '../../application/queries';
import { CurriculumService } from '../services/curriculum.service';
import { CurriculumEditorGuard } from '../guards';
import {
  CreateCurriculumProfileDto,
  UpdateCurriculumProfileDto,
  CreateCurriculumNodeDto,
} from '../dto';

@Controller('curricula')
@ApiBearerAuth('bearer')
@UseGuards(AuthGuard, CurriculumEditorGuard)
export class CurriculumController {
  constructor(private readonly curriculumService: CurriculumService) {}

  @Get()
  @ApiQuery({ name: 'countryCode', required: false, type: String })
  @ApiQuery({ name: 'isActive', required: false, type: String })
  @ApiOkResponse({ type: CurriculumSummaryDto, isArray: true })
  async listCurricula(
    @Query('countryCode') countryCode?: string,
    @Query('isActive') isActive?: string,
  ) {
    const activeBool = isActive !== undefined ? isActive === 'true' : undefined;
    return this.curriculumService.listCurricula({
      countryCode,
      isActive: activeBool,
    });
  }

  @Post()
  async createCurriculum(
    @Body() dto: CreateCurriculumProfileDto,
    @CorrelationId() correlationId?: string,
  ) {
    return this.curriculumService.createCurriculum(dto, correlationId);
  }

  @Get(':id')
  @ApiOkResponse({ type: CurriculumProfileDetailDto })
  async getCurriculum(@Param('id') id: string) {
    return this.curriculumService.getCurriculum(id);
  }

  @Patch(':id')
  async updateCurriculum(
    @Param('id') id: string,
    @Body() dto: UpdateCurriculumProfileDto,
  ) {
    return this.curriculumService.updateCurriculum(id, dto);
  }

  @Post(':id/activate')
  async activateCurriculum(@Param('id') id: string) {
    return this.curriculumService.activateCurriculum(id);
  }

  @Post(':id/deactivate')
  async deactivateCurriculum(@Param('id') id: string) {
    return this.curriculumService.deactivateCurriculum(id);
  }

  @Get(':id/tree')
  @ApiOkResponse({ type: CurriculumTreeNodeDto, isArray: true })
  async getCurriculumTree(@Param('id') id: string) {
    return this.curriculumService.getCurriculumTree(id);
  }

  @Get(':id/nodes')
  @ApiQuery({ name: 'depth', required: false, type: String })
  @ApiQuery({ name: 'gradeNumber', required: false, type: Number })
  @ApiQuery({ name: 'courseCode', required: false, type: String })
  @ApiOkResponse({ type: CurriculumNodeDto, isArray: true })
  async listNodes(
    @Param('id') id: string,
    @Query('depth') depth?: string,
    @Query('gradeNumber') gradeNumber?: string,
    @Query('courseCode') courseCode?: string,
  ) {
    const depthNum = depth !== undefined ? parseInt(depth, 10) : undefined;
    const gradeNum = gradeNumber !== undefined ? parseInt(gradeNumber, 10) : undefined;
    return this.curriculumService.listNodes(
      id,
      depthNum,
      Number.isNaN(gradeNum) ? undefined : gradeNum,
      courseCode,
    );
  }

  @Post(':id/nodes')
  async createNode(
    @Param('id') id: string,
    @Body() dto: CreateCurriculumNodeDto,
    @CorrelationId() correlationId?: string,
  ) {
    return this.curriculumService.createNode(id, dto, correlationId);
  }
}
