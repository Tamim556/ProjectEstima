import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Permissions } from '../common/auth';
import { AssignmentsService } from './assignments.service';
import { CreateAssignmentDto, UpdateAssignmentDto } from './dto';

@ApiTags('assignments')
@ApiBearerAuth()
@Controller('projects/:projectId/assignments')
@Permissions('projects:read')
export class AssignmentsController {
  constructor(private assignments: AssignmentsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.assignments.list(user, projectId);
  }

  @Post() @Permissions('assignments:write')
  create(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateAssignmentDto,
  ) {
    return this.hideCost(user, this.assignments.create(user, projectId, dto));
  }

  @Patch(':id') @Permissions('assignments:write')
  update(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAssignmentDto,
  ) {
    return this.hideCost(user, this.assignments.update(user, projectId, id, dto));
  }

  @Delete(':id') @Permissions('assignments:write')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.hideCost(user, this.assignments.remove(user, projectId, id));
  }

  private async hideCost(user: AuthUser, result: Promise<{ id: string; forecast: { quotation?: number } }>) {
    const value = await result;
    if (!user.permissions.includes('estimates:read')) delete value.forecast.quotation;
    return value;
  }
}
