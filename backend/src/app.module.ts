import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AssignmentsModule } from './assignments/assignments.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard, PermissionsGuard, Public } from './common/auth';
import { AllExceptionsFilter, AuditInterceptor, ResponseInterceptor } from './common/http';
import { DashboardModule } from './dashboard/dashboard.module';
import { ClientsModule } from './clients/clients.module';
import { DepartmentsModule } from './departments/departments.module';
import { DevelopersModule } from './developers/developers.module';
import { EstimationModule } from './estimation/estimation.module';
import { ExpensesModule } from './expenses/expenses.module';
import { PanelsModule } from './panels/panels.module';
import { PermissionsModule } from './permissions/permissions.module';
import { PrismaModule, PrismaService } from './prisma/prisma.module';
import { ProjectsModule } from './projects/projects.module';
import { ReportsModule } from './reports/reports.module';
import { RolesModule } from './roles/roles.module';
import { ScenariosModule } from './scenarios/scenarios.module';
import { SchedulingModule } from './scheduling/scheduling.module';
import { SettingsModule } from './settings/settings.module';
import { TasksModule } from './tasks/tasks.module';
import { ThirdPartyApisModule } from './third-party-apis/third-party-apis.module';
import { TrackingModule } from './tracking/tracking.module';
import { UsersModule } from './users/users.module';

@Controller('health')
class HealthController {
  constructor(private prisma: PrismaService) {}

  @Public() @Get()
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.getOrThrow<string>('JWT_ACCESS_SECRET');
        if (secret.length < 32) throw new Error('JWT_ACCESS_SECRET must be at least 32 characters');
        return { secret, signOptions: { expiresIn: config.get('JWT_ACCESS_TTL') ?? '15m', algorithm: 'HS256' } };
      },
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 600 }]),
    PrismaModule,
    SettingsModule,
    EstimationModule,
    AuthModule,
    UsersModule,
    RolesModule,
    PermissionsModule,
    ClientsModule,
    DepartmentsModule,
    DevelopersModule,
    ProjectsModule,
    PanelsModule,
    TasksModule,
    AssignmentsModule,
    ThirdPartyApisModule,
    ExpensesModule,
    SchedulingModule,
    ScenariosModule,
    ReportsModule,
    TrackingModule,
    DashboardModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
