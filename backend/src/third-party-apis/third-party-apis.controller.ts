import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Permissions } from '../common/auth';
import { PageQuery } from '../common/dto';
import { AddIntegrationDto, CreateApiDto, UpdateApiDto, UpdateIntegrationDto } from './dto';
import { ThirdPartyApisService } from './third-party-apis.service';

@ApiTags('third-party-apis')
@ApiBearerAuth()
@Controller()
@Permissions('projects:read')
export class ThirdPartyApisController {
  constructor(private apis: ThirdPartyApisService) {}

  @Get('third-party-apis') @Permissions('estimates:read')
  catalog(@Query() q: PageQuery) {
    return this.apis.catalog(q);
  }

  @Post('third-party-apis') @Permissions('projects:write', 'estimates:read')
  createApi(@Body() dto: CreateApiDto) {
    return this.apis.createApi(dto);
  }

  @Patch('third-party-apis/:id') @Permissions('projects:write', 'estimates:read')
  updateApi(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateApiDto) {
    return this.apis.updateApi(id, dto);
  }

  @Delete('third-party-apis/:id') @Permissions('projects:write', 'estimates:read')
  removeApi(@Param('id', ParseUUIDPipe) id: string) {
    return this.apis.removeApi(id);
  }

  @Get('projects/:projectId/apis')
  list(@CurrentUser() user: AuthUser, @Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.apis.list(user, projectId);
  }

  @Post('projects/:projectId/apis') @Permissions('projects:write', 'estimates:read')
  add(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: AddIntegrationDto,
  ) {
    return this.apis.add(user, projectId, dto);
  }

  @Patch('projects/:projectId/apis/:id') @Permissions('projects:write', 'estimates:read')
  update(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateIntegrationDto,
  ) {
    return this.apis.update(user, projectId, id, dto);
  }

  @Delete('projects/:projectId/apis/:id') @Permissions('projects:write', 'estimates:read')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.apis.remove(user, projectId, id);
  }
}
