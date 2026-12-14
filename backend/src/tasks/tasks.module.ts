import { Body, Controller, Delete, Get, Module, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Permissions } from '../common/auth';
import { CreateDependencyDto } from './dto';
import { TasksService } from './tasks.service';

@ApiTags('tasks')
@ApiBearerAuth()
@Controller('projects/:projectId')
@Permissions('projects:read')
export class TasksController {
  constructor(private tasks: TasksService) {}

  @Get('tasks')
  list(@CurrentUser() user: AuthUser, @Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.tasks.list(user, projectId);
  }

  @Post('dependencies') @Permissions('projects:write')
  add(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateDependencyDto,
  ) {
    return this.tasks.add(user, projectId, dto);
  }

  @Patch('dependencies/:id') @Permissions('projects:write')
  update(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateDependencyDto,
  ) {
    return this.tasks.update(user, projectId, id, dto);
  }

  @Delete('dependencies/:id') @Permissions('projects:write')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.tasks.remove(user, projectId, id);
  }
}

@Module({ controllers: [TasksController], providers: [TasksService] })
export class TasksModule {}
