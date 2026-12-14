import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Permissions } from '../common/auth';
import { ApproveScenarioDto, CreateScenarioDto } from './dto';
import { ScenariosService } from './scenarios.service';

@ApiTags('scenarios')
@ApiBearerAuth()
@Controller('projects/:projectId/scenarios')
@Permissions('estimates:read')
export class ScenariosController {
  constructor(private scenarios: ScenariosService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.scenarios.list(user, projectId);
  }

  @Post() @Permissions('estimates:write')
  create(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateScenarioDto,
  ) {
    return this.scenarios.create(user, projectId, dto);
  }

  @Put(':id') @Permissions('estimates:write')
  update(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateScenarioDto,
  ) {
    return this.scenarios.update(user, projectId, id, dto);
  }

  @Post(':id/approve') @HttpCode(200) @Permissions('estimates:approve')
  approve(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveScenarioDto,
  ) {
    return this.scenarios.approve(user, projectId, id, dto.applyTeam ?? false);
  }

  @Delete(':id') @Permissions('estimates:write')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.scenarios.remove(user, projectId, id);
  }
}
