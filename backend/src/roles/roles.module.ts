import { Body, Controller, Get, Module, Param, ParseEnumPipe, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleName } from '@prisma/client';
import { Permissions } from '../common/auth';
import { RolePermissionsDto } from './dto';
import { RolesService } from './roles.service';

@ApiTags('roles')
@ApiBearerAuth()
@Controller('roles')
@Permissions('users:manage')
export class RolesController {
  constructor(private roles: RolesService) {}

  @Get()
  list() {
    return this.roles.list();
  }

  @Put(':name/permissions')
  set(@Param('name', new ParseEnumPipe(RoleName)) name: RoleName, @Body() dto: RolePermissionsDto) {
    return this.roles.setPermissions(name, dto.permissions);
  }
}

@Module({ controllers: [RolesController], providers: [RolesService] })
export class RolesModule {}
