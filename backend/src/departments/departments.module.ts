import { Body, Controller, Delete, Get, Module, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../common/auth';
import { NameDto } from './dto';
import { DepartmentsService } from './departments.service';

@ApiTags('departments')
@ApiBearerAuth()
@Controller()
export class DepartmentsController {
  constructor(private departments: DepartmentsService) {}

  @Get('departments') @Permissions('developers:read')
  list() {
    return this.departments.list();
  }

  @Post('departments') @Permissions('developers:write')
  create(@Body() dto: NameDto) {
    return this.departments.create(dto.name);
  }

  @Patch('departments/:id') @Permissions('developers:write')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: NameDto) {
    return this.departments.update(id, dto.name);
  }

  @Delete('departments/:id') @Permissions('developers:write')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.departments.remove(id);
  }

  @Get('skills') @Permissions('developers:read')
  skills() {
    return this.departments.skills();
  }
}

@Module({ controllers: [DepartmentsController], providers: [DepartmentsService] })
export class DepartmentsModule {}
