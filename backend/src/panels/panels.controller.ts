import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Permissions } from '../common/auth';
import { CreatePanelDto, UpdatePanelDto } from './dto';
import { PanelsService } from './panels.service';

@ApiTags('panels')
@ApiBearerAuth()
@Controller('projects/:projectId/panels')
@Permissions('projects:read')
export class PanelsController {
  constructor(private panels: PanelsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.panels.list(user, projectId);
  }

  @Post() @Permissions('projects:write')
  create(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreatePanelDto,
  ) {
    return this.panels.create(user, projectId, dto);
  }

  @Patch(':id') @Permissions('projects:write')
  update(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePanelDto,
  ) {
    return this.panels.update(user, projectId, id, dto);
  }

  @Delete(':id') @Permissions('projects:write')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.panels.remove(user, projectId, id);
  }
}
