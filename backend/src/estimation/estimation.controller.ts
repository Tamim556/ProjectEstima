import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Permissions } from '../common/auth';
import { PageQuery } from '../common/dto';
import { CreateEstimateDto, PreviewQuery } from './dto';
import { EstimationService } from './estimation.service';

@ApiTags('estimation')
@ApiBearerAuth()
@Controller()
@Permissions('estimates:read')
export class EstimationController {
  constructor(private estimation: EstimationService) {}

  @Get('projects/:projectId/estimate/preview')
  preview(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Query() q: PreviewQuery,
  ) {
    return this.estimation.preview(user, projectId, q.startDate);
  }

  @Get('projects/:projectId/estimates')
  forProject(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Query() q: PageQuery,
  ) {
    return this.estimation.list(user, q, projectId);
  }

  @Post('projects/:projectId/estimates') @Permissions('estimates:write')
  create(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateEstimateDto,
  ) {
    return this.estimation.create(user, projectId, dto.label);
  }

  @Get('estimates')
  list(@CurrentUser() user: AuthUser, @Query() q: PageQuery) {
    return this.estimation.list(user, q);
  }

  @Get('estimates/:id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.estimation.get(user, id);
  }

  @Get('estimates/:id/verify')
  verify(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.estimation.verify(user, id);
  }

  @Post('estimates/:id/approve') @HttpCode(200) @Permissions('estimates:approve')
  approve(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.estimation.approve(user, id);
  }
}
