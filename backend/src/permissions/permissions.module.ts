import { Controller, Get, Module } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../common/auth';
import { PermissionsService } from './permissions.service';

@ApiTags('permissions')
@ApiBearerAuth()
@Controller('permissions')
@Permissions('users:manage')
export class PermissionsController {
  constructor(private permissions: PermissionsService) {}

  @Get()
  list() {
    return this.permissions.list();
  }
}

@Module({ controllers: [PermissionsController], providers: [PermissionsService] })
export class PermissionsModule {}
