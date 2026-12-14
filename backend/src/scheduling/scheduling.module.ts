import { Controller, Get, Module, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/auth';
import { PreviewQuery } from '../estimation/dto';
import { SchedulingService } from './scheduling.service';

@ApiTags('scheduling')
@ApiBearerAuth()
@Controller('projects/:projectId/schedule')
export class SchedulingController {
  constructor(private scheduling: SchedulingService) {}

  /** Dates and people only, so every role that can see the project can see its timeline. */
  @Get()
  schedule(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Query() q: PreviewQuery,
  ) {
    return this.scheduling.schedule(user, projectId, q.startDate);
  }
}

@Module({ controllers: [SchedulingController], providers: [SchedulingService] })
export class SchedulingModule {}
