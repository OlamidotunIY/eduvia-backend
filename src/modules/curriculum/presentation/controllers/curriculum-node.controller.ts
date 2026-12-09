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
  CurriculumNodeDetailDto,
  CurriculumSearchResultDto,
} from '../../application/queries';
import { CurriculumService } from '../services/curriculum.service';
import { CurriculumEditorGuard } from '../guards';
import { UpdateCurriculumNodeDto } from '../dto';

@Controller('curriculum-nodes')
@ApiBearerAuth('bearer')
@UseGuards(AuthGuard, CurriculumEditorGuard)
export class CurriculumNodeController {
  constructor(private readonly curriculumService: CurriculumService) {}

  @Get('search')
  @ApiQuery({ name: 'q', required: true, type: String })
  @ApiQuery({ name: 'curriculumId', required: false, type: String })
  @ApiQuery({ name: 'gradeNumber', required: false, type: Number })
  @ApiQuery({ name: 'courseCode', required: false, type: String })
  @ApiOkResponse({ type: CurriculumSearchResultDto, isArray: true })
  async searchNodes(
    @Query('q') query: string,
    @Query('curriculumId') curriculumId?: string,
    @Query('gradeNumber') gradeNumber?: string,
    @Query('courseCode') courseCode?: string,
  ) {
    const gradeNum = gradeNumber !== undefined ? parseInt(gradeNumber, 10) : undefined;
    return this.curriculumService.searchNodes(
      query ?? '',
      curriculumId,
      Number.isNaN(gradeNum) ? undefined : gradeNum,
      courseCode,
    );
  }

  @Get(':nodeId')
  @ApiOkResponse({ type: CurriculumNodeDetailDto })
  async getNode(@Param('nodeId') nodeId: string) {
    return this.curriculumService.getNode(nodeId);
  }

  @Patch(':nodeId')
  async updateNode(
    @Param('nodeId') nodeId: string,
    @Body() dto: UpdateCurriculumNodeDto,
    @CorrelationId() correlationId?: string,
  ) {
    return this.curriculumService.updateNode(nodeId, dto, correlationId);
  }

  @Post(':nodeId/deactivate')
  async deactivateNode(
    @Param('nodeId') nodeId: string,
    @CorrelationId() correlationId?: string,
  ) {
    return this.curriculumService.deactivateNode(nodeId, correlationId);
  }
}
