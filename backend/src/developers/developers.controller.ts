import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Permissions } from '../common/auth';
import { DevelopersService } from './developers.service';
import { CreateDeveloperDto, DeveloperQuery, UpdateDeveloperDto } from './dto';

@ApiTags('developers')
@ApiBearerAuth()
@Controller('developers')
export class DevelopersController {
  constructor(private developers: DevelopersService) {}

  @Get() @Permissions('developers:read')
  list(@CurrentUser() user: AuthUser, @Query() q: DeveloperQuery) {
    return this.developers.list(user, q);
  }

  @Get('workload') @Permissions('developers:read')
  workload(@Query('from') from?: string, @Query('to') to?: string) {
    const valid = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
    const start = valid(from) ?? new Date().toISOString().slice(0, 10);
    return this.developers.workload(start, valid(to) ?? start);
  }

  @Get(':id') @Permissions('developers:read')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.developers.get(user, id);
  }

  @Post() @Permissions('developers:write', 'salary:read')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateDeveloperDto) {
    return this.developers.create(user, dto);
  }

  @Patch(':id') @Permissions('developers:write', 'salary:read')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateDeveloperDto) {
    return this.developers.update(user, id, dto);
  }

  @Delete(':id') @Permissions('developers:write')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.developers.remove(id);
  }
}
