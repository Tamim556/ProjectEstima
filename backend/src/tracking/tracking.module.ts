import { Body, Controller, Delete, Get, Module, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Permissions } from '../common/auth';
import { CreateActualDto, ProgressDto } from './dto';
import { TrackingService } from './tracking.service';

@ApiTags('tracking')
@ApiBearerAuth()
@Controller('projects/:projectId')
@Permissions('projects:read')
export class TrackingController {
  constructor(private tracking: TrackingService) {}

  @Get('tracking')
  summary(@CurrentUser() user: AuthUser, @Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.tracking.summary(user, projectId);
  }

  @Post('actuals') @Permissions('actuals:write')
  add(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateActualDto,
  ) {
    return this.tracking.add(user, projectId, dto);
  }

  @Patch('actuals/:id') @Permissions('actuals:write')
  update(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateActualDto,
  ) {
    return this.tracking.update(user, projectId, id, dto);
  }

  @Delete('actuals/:id') @Permissions('actuals:write')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.tracking.remove(user, projectId, id);
  }

  @Patch('progress/:panelId') @Permissions('actuals:write')
  progress(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('panelId', ParseUUIDPipe) panelId: string,
    @Body() dto: ProgressDto,
  ) {
    return this.tracking.progress(user, projectId, panelId, dto.progressPct);
  }
}

@Module({ controllers: [TrackingController], providers: [TrackingService] })
export class TrackingModule {}
