import { Controller, Get, Module } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Permissions } from '../common/auth';
import { DevelopersModule } from '../developers/developers.module';
import { DashboardService } from './dashboard.service';

@ApiTags('dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private dashboard: DashboardService) {}

  @Get() @Permissions('dashboard:read')
  get(@CurrentUser() user: AuthUser) {
    return this.dashboard.get(user);
  }
}

@Module({ imports: [DevelopersModule], controllers: [DashboardController], providers: [DashboardService] })
export class DashboardModule {}
